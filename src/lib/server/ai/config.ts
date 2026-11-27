import "server-only";
import { AI_DEFAULT_LIMITS, type AiFeature } from "@/lib/shared/ai/features";

/**
 * AI configuration — resolved ONCE per server process (cold start).
 *
 * Environment variables can only change with a redeploy (Vercel) or a
 * container restart (VPS), so reading them once is always correct and costs
 * nothing per request. When no key exists, `aiConfig.mode === "fallback"`
 * and every AI call short-circuits to its fallback with no network I/O.
 *
 * Provider order: Claude first, then OpenAI, then fallback.
 */

export type ProviderId = "claude" | "openai";

export interface ProviderConfig {
  id: ProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface AiConfig {
  mode: "auto" | "fallback";
  providers: ProviderConfig[];
  timeoutMs: number;
  /** Max provider calls per UTC day across the whole site. */
  dailyBudget: number;
  maxOutputTokens: number;
  cacheTtlHours: number;
  limits: Record<AiFeature, { limit: number; windowSec: number }>;
}

const clean = (v: string | undefined) => (v && v.trim() !== "" ? v.trim() : undefined);
const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

function resolve(): AiConfig {
  const e = process.env;
  const off = (clean(e.AI_MODE) || "auto").toLowerCase() === "off";
  const providers: ProviderConfig[] = [];
  const claudeKey = clean(e.ANTHROPIC_API_KEY) || clean(e.CLAUDE_API_KEY);
  const openaiKey = clean(e.OPENAI_API_KEY);
  if (!off && claudeKey) {
    providers.push({
      id: "claude",
      apiKey: claudeKey,
      model: clean(e.ANTHROPIC_MODEL) || "claude-haiku-5-5",
      baseUrl: (clean(e.ANTHROPIC_BASE_URL) || "https://api.anthropic.com").replace(/\/+$/, ""),
    });
  }
  if (!off && openaiKey) {
    providers.push({
      id: "openai",
      apiKey: openaiKey,
      model: clean(e.OPENAI_MODEL) || "gpt-4.1-mini",
      baseUrl: (clean(e.OPENAI_BASE_URL) || "https://api.openai.com").replace(/\/+$/, ""),
    });
  }
  const limits = {} as AiConfig["limits"];
  for (const [f, d] of Object.entries(AI_DEFAULT_LIMITS) as [AiFeature, (typeof AI_DEFAULT_LIMITS)[AiFeature]][]) {
    const envKey = `AI_RATE_${f.toUpperCase().replace(/-/g, "_")}`;
    limits[f] = { limit: num(e[envKey], d.limit), windowSec: d.windowSec };
  }
  return {
    mode: providers.length ? "auto" : "fallback",
    providers,
    timeoutMs: num(e.AI_TIMEOUT_MS, 8000),
    dailyBudget: num(e.AI_DAILY_BUDGET, 300),
    maxOutputTokens: num(e.AI_MAX_OUTPUT_TOKENS, 900),
    cacheTtlHours: num(e.AI_CACHE_TTL_HOURS, 72),
    limits,
  };
}

/** Frozen at module load — never re-read per request. */
export const aiConfig: Readonly<AiConfig> = Object.freeze(resolve());

/** Cheap check used everywhere: true only if at least one provider key exists. */
export const aiEnabled = (): boolean => aiConfig.mode !== "fallback";
