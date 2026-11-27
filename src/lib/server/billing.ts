import "server-only";
import type Stripe from "stripe";
import { features } from "@/config/site";
import { env } from "./env";
import { HttpError } from "./http";

/**
 * Paid plans are OFF unless NEXT_PUBLIC_ENABLE_PAID_PLANS=true. When off,
 * every billing endpoint answers 404 as if it didn't exist.
 */
export function assertPaidPlans() {
  if (!features.paidPlans) throw new HttpError(404, "Not found");
}

/** Active payment provider: Razorpay by default, Stripe as the alternative. */
export const paymentProvider = () => env().PAYMENT_PROVIDER;

let stripe: Stripe | null = null;
export async function getStripe(): Promise<Stripe> {
  assertPaidPlans();
  if (paymentProvider() !== "stripe") throw new HttpError(404, "Not found");
  const key = env().STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Payments are not configured yet.");
  if (!stripe) {
    const S = (await import("stripe")).default;
    stripe = new S(key);
  }
  return stripe;
}

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    price: { usd: 0, inr: 0 },
    features: [
      "Unlimited typing tests and every exam preset",
      "Finger guide, drills, daily challenge and all games",
      "Progress tracking, streaks and leaderboards",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    // Display only — the real charge lives in the Stripe Price objects.
    price: { usd: 2.99, inr: 149 },
    features: [
      "Ad-free experience",
      "Deep analytics: per-finger heatmaps, 365-day history, exports",
      "Personal training plan built from your weak keys",
      "Unlimited exam mock history and detailed mistake review",
      "Priority exam-calendar alerts",
    ],
  },
} as const;

/** Active Pro subscription? Used to gate Pro-only features server-side. */
export function isPro(u: { subscription?: { plan?: string; status?: string; currentPeriodEnd?: Date | null } }) {
  if (!features.paidPlans) return true; // while plans are off, everyone gets everything
  const s = u.subscription;
  if (!s || s.plan !== "pro") return false;
  if (!["active", "trialing", "past_due"].includes(s.status || "")) return false;
  return !s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() > Date.now() - 3 * 86400000;
}
