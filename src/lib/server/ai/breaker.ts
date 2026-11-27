import "server-only";
import { connectDB } from "@/lib/server/db";
import { AiState } from "@/models/AiState";
import type { ProviderId } from "./config";
import type { ProviderError } from "./providers";

/**
 * Circuit breaker per provider.
 *
 * When a key exists but stops working (invalid, out of credit, rate limited,
 * timing out) the provider is marked DOWN for a cooldown and every request
 * skips straight to the next provider / fallback — users never wait on a
 * dead key. State lives in memory (instant) and is mirrored to Mongo so other
 * serverless instances learn about it within `SYNC_MS`.
 */

const COOLDOWN_MIN: Record<ProviderError["kind"], number> = {
  auth: 24 * 60, // wrong key won't fix itself — retry once a day
  quota: 6 * 60, // out of funds — retry every 6 h (exponential up to 24 h)
  rate: 5,
  server: 3,
  timeout: 3,
  network: 3,
  "bad-output": 1,
};
const MAX_COOLDOWN_MIN = 24 * 60;
const SYNC_MS = 60_000;

interface Local {
  downUntil: number;
  failures: number;
  reason?: string;
  syncedAt: number;
}
const local = new Map<ProviderId, Local>();

const get = (id: ProviderId): Local => local.get(id) || { downUntil: 0, failures: 0, syncedAt: 0 };

/** Is the provider usable right now? Reads Mongo at most once a minute per instance. */
export async function isUp(id: ProviderId): Promise<boolean> {
  const s = get(id);
  const now = Date.now();
  if (now - s.syncedAt > SYNC_MS) {
    s.syncedAt = now;
    local.set(id, s);
    try {
      await connectDB();
      const doc = await AiState().findOne({ key: `provider:${id}` }).lean();
      if (doc && doc.expiresAt.getTime() > now) {
        s.downUntil = Math.max(s.downUntil, doc.expiresAt.getTime());
        s.failures = Math.max(s.failures, doc.count);
        s.reason = doc.reason;
      }
    } catch {
      /* DB down → rely on memory only */
    }
  }
  return s.downUntil <= now;
}

export async function reportFailure(id: ProviderId, err: ProviderError) {
  const s = get(id);
  s.failures += 1;
  const base = COOLDOWN_MIN[err.kind] ?? 3;
  const minutes = Math.min(MAX_COOLDOWN_MIN, base * 2 ** Math.min(4, Math.max(0, s.failures - 1)));
  s.downUntil = Date.now() + minutes * 60_000;
  s.reason = `${err.kind}: ${err.message}`;
  local.set(id, s);
  try {
    await connectDB();
    await AiState().updateOne(
      { key: `provider:${id}` },
      { $set: { kind: "provider", count: s.failures, reason: s.reason, expiresAt: new Date(s.downUntil) } },
      { upsert: true },
    );
  } catch {
    /* ignore */
  }
}

export async function reportSuccess(id: ProviderId) {
  const s = get(id);
  if (s.failures === 0 && s.downUntil === 0) return;
  local.set(id, { downUntil: 0, failures: 0, syncedAt: s.syncedAt });
  try {
    await connectDB();
    await AiState().deleteOne({ key: `provider:${id}` });
  } catch {
    /* ignore */
  }
}

export function breakerSnapshot() {
  const now = Date.now();
  return (["claude", "openai"] as ProviderId[]).map((id) => {
    const s = get(id);
    return { id, up: s.downUntil <= now, downUntil: s.downUntil > now ? new Date(s.downUntil).toISOString() : null, failures: s.failures, reason: s.reason || null };
  });
}

/** Admin: clear all breakers (e.g. after topping up credit). */
export async function resetBreakers() {
  local.clear();
  try {
    await connectDB();
    await AiState().deleteMany({ kind: "provider" });
  } catch {
    /* ignore */
  }
}
