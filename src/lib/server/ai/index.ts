import "server-only";
import { createHash } from "node:crypto";
import type { ZodType } from "zod";
import { connectDB } from "@/lib/server/db";
import { hit } from "@/lib/server/rateLimit";
import { AiState } from "@/models/AiState";
import { RateLimit } from "@/models/RateLimit";
import type { AiFeature, AiSource } from "@/lib/shared/ai/features";
import { aiConfig, aiEnabled } from "./config";
import { callProvider, extractJson, ProviderError } from "./providers";
import { isUp, reportFailure, reportSuccess } from "./breaker";

/**
 * runAI — THE single entry point for every AI call in the app.
 *
 *   1. No key configured        → fallback immediately (no I/O at all)
 *   2. Cached answer            → return it
 *   3. Per-user rate limit hit  → fallback
 *   4. Daily site budget spent  → fallback
 *   5. Claude (if up) → OpenAI (if up) → fallback
 *      Each call has a hard timeout; bad/invalid JSON → next provider.
 *
 * It ALWAYS resolves with a usable result. Fallbacks are deterministic,
 * written to be good enough to be the main experience.
 */

export interface RunAIOptions<I, O> {
  feature: AiFeature;
  input: I;
  /** Who is asking (user id or IP) — used for per-user rate limits. */
  actor: string;
  system: string;
  /** Builds the user prompt from the input. */
  prompt: (input: I) => string;
  schema: ZodType<O>;
  fallback: (input: I) => O | Promise<O>;
  /** Optional post-check: return false to reject AI output (→ fallback). */
  accept?: (out: O, input: I) => boolean;
  cache?: boolean;
  maxTokens?: number;
  temperature?: number;
}

export interface RunAIResult<O> {
  data: O;
  source: AiSource;
  reason?: string;
}

const cacheKey = (feature: string, input: unknown) =>
  `cache:${feature}:${createHash("sha256").update(JSON.stringify(input)).digest("base64url").slice(0, 32)}`;

const dayWindow = 24 * 60 * 60;

export async function runAI<I, O>(o: RunAIOptions<I, O>): Promise<RunAIResult<O>> {
  const fb = async (reason: string): Promise<RunAIResult<O>> => ({ data: await o.fallback(o.input), source: "fallback", reason });

  if (!aiEnabled()) return fb("no-key");

  const useCache = o.cache !== false;
  const key = cacheKey(o.feature, o.input);
  if (useCache) {
    try {
      await connectDB();
      const c = await AiState().findOne({ key }).lean();
      if (c && c.expiresAt.getTime() > Date.now()) {
        const parsed = o.schema.safeParse(c.value);
        if (parsed.success) return { data: parsed.data, source: "cache" };
      }
    } catch {
      /* cache miss */
    }
  }

  const lim = aiConfig.limits[o.feature];
  const userHit = await hit({ name: `ai-${o.feature}`, limit: lim.limit, windowSec: lim.windowSec }, o.actor);
  if (!userHit.allowed) return fb("user-rate-limit");

  const budget = await hit({ name: "ai-budget", limit: aiConfig.dailyBudget, windowSec: dayWindow }, "site");
  if (!budget.allowed) return fb("daily-budget");

  for (const p of aiConfig.providers) {
    if (!(await isUp(p.id))) continue;
    try {
      const text = await callProvider(p, {
        system: `${o.system}\nReply with JSON only. No prose, no markdown fences.`,
        user: o.prompt(o.input),
        maxTokens: o.maxTokens ?? aiConfig.maxOutputTokens,
        timeoutMs: aiConfig.timeoutMs,
        temperature: o.temperature,
      });
      let json: unknown;
      try {
        json = extractJson(text);
      } catch {
        throw new ProviderError(p.id, "bad-output", "Reply was not JSON");
      }
      const parsed = o.schema.safeParse(json);
      if (!parsed.success) throw new ProviderError(p.id, "bad-output", "Reply did not match schema");
      if (o.accept && !o.accept(parsed.data, o.input)) throw new ProviderError(p.id, "bad-output", "Reply failed quality check");
      await reportSuccess(p.id);
      if (useCache) {
        AiState()
          .updateOne(
            { key },
            { $set: { kind: "cache", value: parsed.data, source: p.id, expiresAt: new Date(Date.now() + aiConfig.cacheTtlHours * 3600_000) }, $inc: { count: 1 } },
            { upsert: true },
          )
          .catch(() => undefined);
      }
      return { data: parsed.data, source: p.id };
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(p.id, "network", String(e));
      // Bad output is the model's fault for this prompt, not a dead provider — short cooldown only after repeats.
      if (err.kind !== "bad-output") await reportFailure(p.id, err);
    }
  }
  return fb("providers-unavailable");
}

/** Today's provider-call count (for the admin card) without consuming budget. */
export async function budgetUsedToday(): Promise<number> {
  try {
    await connectDB();
    const windowStart = Math.floor(Date.now() / (dayWindow * 1000)) * dayWindow * 1000;
    const doc = await RateLimit().findOne({ key: `ai-budget:site:${windowStart}` }).lean();
    return doc?.count ?? 0;
  } catch {
    return 0;
  }
}

export async function cacheStats(): Promise<{ entries: number; hits: number }> {
  try {
    await connectDB();
    const [agg] = await AiState().aggregate<{ entries: number; hits: number }>([
      { $match: { kind: "cache" } },
      { $group: { _id: null, entries: { $sum: 1 }, hits: { $sum: "$count" } } },
    ]);
    return { entries: agg?.entries ?? 0, hits: agg?.hits ?? 0 };
  } catch {
    return { entries: 0, hits: 0 };
  }
}

export { aiConfig, aiEnabled };
