import "server-only";
import { createHmac } from "node:crypto";
import { env } from "./env";
import { HttpError } from "./http";
import { safeEqual } from "./crypto";

/**
 * Minimal Razorpay Subscriptions client (plain fetch — no SDK dependency).
 * Flow: create a subscription for a dashboard Plan → redirect the user to its
 * hosted `short_url` to authorise the mandate → Razorpay webhooks update status.
 */
const API = "https://api.razorpay.com/v1";

function auth() {
  const e = env();
  if (!e.RAZORPAY_KEY_ID || !e.RAZORPAY_KEY_SECRET) throw new HttpError(503, "Payments are not configured yet.");
  return "Basic " + Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64");
}

/** Razorpay's own error text (no secrets in it) — shown to admins only, e.g. why a USD plan was refused. */
export class RazorpayError extends HttpError {
  constructor(public description: string) {
    super(502, "The payment provider rejected the request. Please try again later.");
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    const description = String(data?.error?.description || `HTTP ${res.status}`).slice(0, 280);
    console.error("[razorpay]", path.replace(/\/[a-z]+_[A-Za-z0-9]+/g, "/…"), res.status, description);
    throw new RazorpayError(description);
  }
  return data;
}

export interface RzpSubscription {
  id: string;
  plan_id?: string;
  status: "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | "paused";
  short_url?: string;
  current_end?: number | null;
  notes?: Record<string, string>;
}

export interface RzpPlan { id: string; period: string; interval: number; item: { amount: number; currency: string } }

/** A new plan (Razorpay plans can never be edited — a price change always means a new plan). */
export function createPlan(opts: { interval: "monthly" | "yearly"; currency: "INR" | "USD"; amountMinor: number; name: string; description?: string }) {
  return call<RzpPlan>("/plans", {
    period: opts.interval,
    interval: 1,
    item: { name: opts.name.slice(0, 80), amount: opts.amountMinor, currency: opts.currency, description: opts.description?.slice(0, 200) },
    notes: { createdBy: "typingyatra-admin-pricing" },
  });
}

/** Billed for up to 10 years unless cancelled (120 monthly or 10 yearly charges). */
export function createSubscription(planId: string, userId: string, email: string, interval: "monthly" | "yearly" = "monthly") {
  return call<RzpSubscription>("/subscriptions", {
    plan_id: planId,
    total_count: interval === "yearly" ? 10 : 120,
    customer_notify: true,
    notes: { userId, email, interval },
  });
}

/** Cancel at the end of the current billing cycle (user keeps Pro until then). */
export function cancelSubscription(id: string) {
  return call<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, { cancel_at_cycle_end: 1 });
}

export function fetchSubscription(id: string) {
  return call<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

/** Webhook signature: HMAC-SHA256 of the RAW body with the webhook secret (hex). */
export function verifyWebhook(rawBody: string, signature: string | null): boolean {
  const secret = env().RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

/** Map Razorpay status → our subscription status. */
export function mapRzpStatus(s: RzpSubscription["status"]): "active" | "past_due" | "canceled" | "incomplete" {
  switch (s) {
    case "active":
      return "active";
    case "authenticated": // mandate approved, first charge not captured yet
      return "incomplete";
    case "pending":
    case "halted":
      return "past_due";
    case "created":
      return "incomplete";
    default:
      return "canceled"; // cancelled, completed, expired, paused
  }
}
