/**
 * AI feature registry — shared by browser and server.
 *
 * Every AI feature has a deterministic, non-AI fallback that is the PRIMARY
 * path while no API key is configured. AI only polishes or varies output;
 * a feature must never be "broken" without it.
 */

export const AI_FEATURES = ["weak-passage", "coach", "explain", "plan", "passage-batch"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

/** Default per-user limits (requests per window). Overridable with AI_RATE_<FEATURE> env vars. */
export const AI_DEFAULT_LIMITS: Record<AiFeature, { limit: number; windowSec: number; label: string }> = {
  "weak-passage": { limit: 6, windowSec: 60 * 60, label: "Weak-key passages" },
  coach: { limit: 15, windowSec: 60 * 60, label: "Coach summary" },
  explain: { limit: 20, windowSec: 60 * 60, label: "Mistake explainer" },
  plan: { limit: 3, windowSec: 24 * 60 * 60, label: "Study plan" },
  "passage-batch": { limit: 10, windowSec: 24 * 60 * 60, label: "Admin passage batches" },
};

export type AiSource = "claude" | "openai" | "fallback" | "cache";

/**
 * Public, build-time flag. `next.config.ts` sets NEXT_PUBLIC_AI_AVAILABLE=1
 * only when a key exists at build time and AI_MODE is not "off".
 * When it is 0 the browser never even calls the AI endpoints — it runs the
 * fallback locally (zero network, zero wait).
 */
export const AI_PUBLIC_AVAILABLE = process.env.NEXT_PUBLIC_AI_AVAILABLE === "1";
