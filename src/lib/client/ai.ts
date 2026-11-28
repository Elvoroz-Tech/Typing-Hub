"use client";

import { AI_PUBLIC_AVAILABLE, type AiFeature, type AiSource } from "@/lib/shared/ai/features";

/**
 * Browser side of the AI system.
 *
 * - When the build has no AI key (NEXT_PUBLIC_AI_AVAILABLE=0) the fallback
 *   runs locally and instantly: no request is ever sent.
 * - Otherwise the server endpoint is called with a short timeout; ANY error
 *   (network, 4xx, 5xx, timeout) silently falls back to the local function.
 * - If the server itself reports it fell back (e.g. key out of credit), the
 *   browser remembers that for this tab session and stops calling it, so
 *   users without AI get fallback-speed results from then on.
 */

const SESSION_KEY = "th.ai.off";
/** Fallback reasons after which this tab stops calling AI (limits, bans, not signed in …). */
const STOP_REASONS = new Set([
  "no-key", "providers-unavailable", "daily-budget", "token-budget", "sign-in-required", "verify-email", "new-account",
  "banned", "disabled", "user-daily-limit", "ip-daily-limit", "guard-unavailable", "output-guard",
]);
let sessionOff: boolean | null = null;

function aiOffThisSession(): boolean {
  if (!AI_PUBLIC_AVAILABLE) return true;
  if (sessionOff === null) {
    try {
      sessionOff = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      sessionOff = false;
    }
  }
  return sessionOff;
}
function markOff() {
  sessionOff = true;
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* ignore */
  }
}

export interface AiResult<O> {
  data: O;
  source: AiSource;
}

export async function withAI<I, O>(feature: AiFeature, input: I, fallback: (input: I) => O, timeoutMs = 9000): Promise<AiResult<O>> {
  const local = (): AiResult<O> => ({ data: fallback(input), source: "fallback" });
  if (aiOffThisSession()) return local();
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/ai/${feature}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(input),
      signal: ctrl.signal,
    });
    if (!res.ok) return local();
    const json = (await res.json()) as { success?: boolean; data?: O; source?: AiSource; reason?: string };
    if (!json.success || json.data === undefined) return local();
    // Server had no working provider: stop asking for the rest of this session.
    // Server said AI is not available for this visitor right now → don't keep asking this session.
    if (json.source === "fallback" && json.reason && STOP_REASONS.has(json.reason)) markOff();
    return { data: json.data, source: json.source || "fallback" };
  } catch {
    return local();
  } finally {
    window.clearTimeout(timer);
  }
}

/** True when the UI may show an "AI" badge at all. */
export const aiBadgeAllowed = () => !aiOffThisSession();
