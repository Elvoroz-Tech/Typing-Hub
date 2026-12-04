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
  /** unix seconds; in the future for a free-trial subscription (v2.8.0) */
  start_at?: number | null;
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

/**
 * Billed for up to 10 years unless cancelled (120 monthly or 10 yearly charges).
 * `trialDays` (v2.8.0): the first charge happens after the trial (Razorpay `start_at`); the member only approves the
 * payment method now. `coupon` is stored in notes so activation can finish the coupon's redemption.
 */
export function createSubscription(
  planId: string,
  userId: string,
  email: string,
  interval: "monthly" | "yearly" = "monthly",
  extra: { trialDays?: number; coupon?: string } = {},
) {
  const notes: Record<string, string> = { userId, email, interval };
  if (extra.coupon) notes.coupon = extra.coupon;
  if (extra.trialDays) notes.trialDays = String(extra.trialDays);
  return call<RzpSubscription>("/subscriptions", {
    plan_id: planId,
    total_count: interval === "yearly" ? 10 : 120,
    customer_notify: true,
    ...(extra.trialDays ? { start_at: Math.floor(Date.now() / 1000) + extra.trialDays * 86400 } : {}),
    notes,
  });
}

/** Cancel right away (admin action) — the member loses Pro now. */
export function cancelSubscriptionNow(id: string) {
  return call<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, { cancel_at_cycle_end: 0 });
}

export interface RzpInvoice {
  id: string;
  status: string;
  payment_id?: string | null;
  amount_paid?: number;
  amount?: number;
  currency?: string;
  paid_at?: number | null;
  subscription_id?: string | null;
}
/** Invoices (one per charge) of a subscription — how we learn about payments without the webhook. */
export function fetchInvoices(subscriptionId: string) {
  return call<{ items: RzpInvoice[] }>(`/invoices?subscription_id=${encodeURIComponent(subscriptionId)}&count=100`);
}

export interface RzpPayment { id: string; amount: number; currency: string; status: string; method?: string; email?: string; amount_refunded?: number; created_at?: number }
export function fetchPayment(id: string) {
  return call<RzpPayment>(`/payments/${encodeURIComponent(id)}`);
}

export interface RzpRefund { id: string; amount: number; payment_id: string; status: string }
/** Full refund when `amountMinor` is omitted, partial otherwise. */
export function refundPayment(paymentId: string, amountMinor?: number, notes: Record<string, string> = {}) {
  return call<RzpRefund>(`/payments/${encodeURIComponent(paymentId)}/refund`, { ...(amountMinor ? { amount: amountMinor } : {}), speed: "normal", notes });
}

export interface RzpPaymentLink {
  id: string;
  short_url: string;
  status: "created" | "partially_paid" | "expired" | "cancelled" | "paid";
  amount: number;
  currency: string;
  notes?: Record<string, string>;
  payments?: { payment_id: string; amount: number; status: string; method?: string; created_at?: number }[] | null;
}
/** One-time hosted payment (add-ons). Like subscriptions: no Razorpay script on our pages, so the CSP is unchanged. */
export function createPaymentLink(opts: { amountMinor: number; currency: "INR" | "USD"; description: string; email: string; name: string; callbackUrl: string; notes: Record<string, string> }) {
  return call<RzpPaymentLink>("/payment_links", {
    amount: opts.amountMinor,
    currency: opts.currency,
    accept_partial: false,
    description: opts.description.slice(0, 200),
    customer: { email: opts.email, name: opts.name.slice(0, 80) },
    notify: { email: true, sms: false },
    reminder_enable: false,
    callback_url: opts.callbackUrl,
    callback_method: "get",
    expire_by: Math.floor(Date.now() / 1000) + 2 * 86400,
    notes: opts.notes,
  });
}
export function fetchPaymentLink(id: string) {
  return call<RzpPaymentLink>(`/payment_links/${encodeURIComponent(id)}`);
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
