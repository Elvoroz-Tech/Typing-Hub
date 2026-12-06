import "server-only";
import { connectDB } from "./db";
import { RateLimit } from "@/models/RateLimit";
import { HttpError } from "./http";

/**
 * Fixed-window rate limiter backed by MongoDB (TTL index cleans up).
 * Works across every serverless instance — an in-memory limiter would not,
 * because each Vercel container has its own memory.
 * If the DB is unreachable it falls back to a per-instance memory window
 * (fail-soft: never takes the site down, still slows brute force).
 */
const memory = new Map<string, { count: number; reset: number }>();

export interface LimitRule {
  /** Logical bucket name, e.g. "login". */
  name: string;
  /** Max requests per window. */
  limit: number;
  /** Window length in seconds. */
  windowSec: number;
}

export async function hit(rule: LimitRule, id: string): Promise<{ allowed: boolean; remaining: number; retryAfter: number }> {
  const now = Date.now();
  const windowStart = Math.floor(now / (rule.windowSec * 1000)) * rule.windowSec * 1000;
  const reset = windowStart + rule.windowSec * 1000;
  const key = `${rule.name}:${id}:${windowStart}`;
  try {
    await connectDB();
    const doc = await RateLimit().findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(reset + 1000) } },
      { upsert: true, new: true, lean: true },
    );
    const count = doc?.count ?? 1;
    return { allowed: count <= rule.limit, remaining: Math.max(0, rule.limit - count), retryAfter: Math.ceil((reset - now) / 1000) };
  } catch {
    const m = memory.get(key) || { count: 0, reset };
    m.count += 1;
    memory.set(key, m);
    if (memory.size > 5000) for (const [k, v] of memory) if (v.reset < now) memory.delete(k);
    return { allowed: m.count <= rule.limit, remaining: Math.max(0, rule.limit - m.count), retryAfter: Math.ceil((reset - now) / 1000) };
  }
}

/** Throws 429 when the limit is exceeded. */
export async function enforce(rule: LimitRule, id: string) {
  const r = await hit(rule, id);
  if (!r.allowed) {
    throw new HttpError(429, "Too many requests. Please wait a moment and try again.", { retryAfter: r.retryAfter });
  }
}

export const LIMITS = {
  global: { name: "api", limit: 300, windowSec: 60 },
  signup: { name: "signup", limit: 5, windowSec: 15 * 60 },
  login: { name: "login", limit: 10, windowSec: 15 * 60 },
  loginEmail: { name: "login-email", limit: 8, windowSec: 15 * 60 },
  otpSend: { name: "otp-send", limit: 3, windowSec: 5 * 60 },
  otpVerify: { name: "otp-verify", limit: 10, windowSec: 15 * 60 },
  passwordReset: { name: "pw-reset", limit: 3, windowSec: 60 * 60 },
  refresh: { name: "refresh", limit: 60, windowSec: 15 * 60 },
  saveResult: { name: "save-result", limit: 60, windowSec: 10 * 60 },
  contact: { name: "contact", limit: 3, windowSec: 60 * 60 },
  upload: { name: "upload", limit: 5, windowSec: 60 * 60 },
  admin: { name: "admin", limit: 120, windowSec: 60 },
  adminLogin: { name: "admin-login", limit: 5, windowSec: 15 * 60 },
  checkout: { name: "checkout", limit: 10, windowSec: 60 * 60 },
  /** Ad impression/click beacons (v2.10.0), per IP. */
  adTrack: { name: "ad-track", limit: 240, windowSec: 60 },
  /** Ad image/video uploads by admins (v2.10.0). */
  adUpload: { name: "ad-upload", limit: 30, windowSec: 60 * 60 },
  /** Visitor analytics page views (v2.10.0), per IP. */
  presence: { name: "presence", limit: 120, windowSec: 60 },
} satisfies Record<string, LimitRule>;
