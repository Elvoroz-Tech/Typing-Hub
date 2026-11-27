import "server-only";
import type { ProviderConfig } from "./config";

/**
 * Thin fetch clients for the two providers — no SDK dependencies.
 * Both return plain text; callers parse/validate JSON themselves.
 */

export class ProviderError extends Error {
  constructor(
    public provider: string,
    public kind: "auth" | "quota" | "rate" | "server" | "timeout" | "bad-output" | "network",
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export interface ChatRequest {
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs: number;
  temperature?: number;
}

function classify(provider: string, status: number, body: string): ProviderError {
  const lower = body.toLowerCase();
  if (status === 401 || status === 403) return new ProviderError(provider, "auth", "API key rejected", status);
  if (status === 402 || lower.includes("credit") || lower.includes("insufficient_quota") || lower.includes("billing"))
    return new ProviderError(provider, "quota", "Out of credit / quota", status);
  if (status === 429) return new ProviderError(provider, "rate", "Provider rate limit", status);
  return new ProviderError(provider, "server", `Provider error ${status}`, status);
}

async function post(provider: string, url: string, headers: Record<string, string>, body: unknown, timeoutMs: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) throw classify(provider, res.status, text.slice(0, 500));
    return JSON.parse(text) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    if ((e as Error)?.name === "AbortError") throw new ProviderError(provider, "timeout", "Timed out");
    throw new ProviderError(provider, "network", String((e as Error)?.message || e));
  } finally {
    clearTimeout(timer);
  }
}

async function claude(p: ProviderConfig, r: ChatRequest): Promise<string> {
  const data = await post(
    "claude",
    `${p.baseUrl}/v1/messages`,
    { "x-api-key": p.apiKey, "anthropic-version": "2023-06-01" },
    {
      model: p.model,
      max_tokens: r.maxTokens,
      temperature: r.temperature ?? 0.7,
      system: r.system,
      messages: [{ role: "user", content: r.user }],
    },
    r.timeoutMs,
  );
  const content = data.content as { type: string; text?: string }[] | undefined;
  const text = content?.filter((c) => c.type === "text").map((c) => c.text || "").join("") || "";
  if (!text) throw new ProviderError("claude", "bad-output", "Empty response");
  return text;
}

async function openai(p: ProviderConfig, r: ChatRequest): Promise<string> {
  const data = await post(
    "openai",
    `${p.baseUrl}/v1/chat/completions`,
    { authorization: `Bearer ${p.apiKey}` },
    {
      model: p.model,
      max_tokens: r.maxTokens,
      temperature: r.temperature ?? 0.7,
      messages: [
        { role: "system", content: r.system },
        { role: "user", content: r.user },
      ],
    },
    r.timeoutMs,
  );
  const choices = data.choices as { message?: { content?: string } }[] | undefined;
  const text = choices?.[0]?.message?.content || "";
  if (!text) throw new ProviderError("openai", "bad-output", "Empty response");
  return text;
}

export function callProvider(p: ProviderConfig, r: ChatRequest): Promise<string> {
  return p.id === "claude" ? claude(p, r) : openai(p, r);
}

/** Pull the first JSON object/array out of a model reply (models sometimes wrap it in prose or fences). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const src = fenced ? fenced[1] : text;
  const start = src.search(/[[{]/);
  if (start < 0) throw new Error("No JSON in reply");
  const open = src[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inStr = false;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return JSON.parse(src.slice(start, i + 1));
  }
  throw new Error("Unterminated JSON in reply");
}
