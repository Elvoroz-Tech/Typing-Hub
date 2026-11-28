import "server-only";
import { createHash } from "node:crypto";
import type { ZodType } from "zod";
import { connectDB } from "@/lib/server/db";
import { AiState } from "@/models/AiState";
import { RateLimit } from "@/models/RateLimit";
import type { AiFeature, AiSource } from "@/lib/shared/ai/features";
import { aiConfig, aiEnabled } from "./config";
import { callProvider, extractJson, ProviderError } from "./providers";
import { isUp, reportFailure, reportSuccess } from "./breaker";
import { admit, guardConfig, INJECTION_SHIELD, outputViolation, reserveTokens, strike, type AiActor } from "./guard";

/**
 * runAI — THE single entry point for every AI call in the app.
 *
 *   1. No key configured / feature disabled → fallback (no I/O at all)
 *   2. Cached answer for this exact prompt  → return it (free)
 *   3. Abuse guard (guard.ts): bans, per-feature / per-minute / per-day /
 *      per-IP / site-wide limits, one call at a time per actor  → else fallback
 *   4. Claude (if up) → OpenAI (if up), at most AI_MAX_ATTEMPTS provider calls;
 *      each attempt first reserves its tokens from the daily + monthly budget
 *   5. Output must parse, match the schema, pass the feature's quality check
 *      AND the output guard (no code / links / markup / "as an AI")
 *
 * Prompts are built ONLY on the server from validated, structured input —
 * no text typed by a visitor is ever forwarded to a model.
 * It ALWAYS resolves with a usable result.
 */

export interface RunAIOptions<I, O> {
  feature: AiFeature;
  input: I;
  /** Who is asking — signed-in user or admin, plus their trusted IP. */
  actor: AiActor;
  system: string;
  /** Builds the user prompt (data only) from the validated input. */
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

const hash = (s: string) => createHash("sha256").update(s).digest("base64url").slice(0, 32);

const dayWindow = 24 * 60 * 60;

export async function runAI<I, O>(o: RunAIOptions<I, O>): Promise<RunAIResult<O>> {
  const fb = async (reason: string): Promise<RunAIResult<O>> => ({ data: await o.fallback(o.input), source: "fallback", reason });

  if (!aiEnabled()) return fb("no-key");

  const system = `${o.system}\n${INJECTION_SHIELD}\nReply with JSON only. No prose, no markdown fences.`;
  const user = `<data>\n${o.prompt(o.input)}\n</data>`;
  const maxTokens = Math.min(o.maxTokens ?? aiConfig.maxOutputTokens, 2500);

  const useCache = o.cache !== false;
  const key = `cache:${o.feature}:${hash(system + "\u0000" + user)}`;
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

  const admission = await admit(o.feature, o.actor);
  if (typeof admission === "string") return fb(admission);

  try {
    let attempts = 0;
    for (const p of aiConfig.providers) {
      if (attempts >= guardConfig.maxAttempts) break;
      if (!(await isUp(p.id))) continue;
      if (!(await reserveTokens(system + user, maxTokens))) return fb("token-budget");
      attempts++;
      try {
        const text = await callProvider(p, { system, user, maxTokens, timeoutMs: aiConfig.timeoutMs, temperature: o.temperature });
        let json: unknown;
        try {
          json = extractJson(text);
        } catch {
          throw new ProviderError(p.id, "bad-output", "Reply was not JSON");
        }
        const parsed = o.schema.safeParse(json);
        if (!parsed.success) throw new ProviderError(p.id, "bad-output", "Reply did not match schema");
        const violation = outputViolation(parsed.data);
        if (violation) {
          // The model was steered off-task (or misbehaved): never show it, count it against the asker.
          await strike(o.actor, 3, `output-${violation}`);
          return fb("output-guard");
        }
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
        // Bad output is the model's fault for this prompt, not a dead provider.
        if (err.kind !== "bad-output") await reportFailure(p.id, err);
      }
    }
    return fb("providers-unavailable");
  } finally {
    await admission.release();
  }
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
export type { AiActor };
