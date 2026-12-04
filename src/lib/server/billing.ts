import "server-only";
import type Stripe from "stripe";
import { features } from "@/config/site";
import { env } from "./env";
import { HttpError } from "./http";
import { subscriptionIsPro } from "@/lib/shared/pricing";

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

/** Plan names and the Free list. Prices and the Pro list are admin-managed: src/lib/server/pricing.ts (v2.7.0). */
export const PLAN_NAMES = { free: "Free", pro: "Pro" } as const;

/** Active Pro subscription? Used to gate Pro-only features server-side. */
export function isPro(u: { subscription?: { plan?: string; status?: string; currentPeriodEnd?: Date | null } }) {
  if (!features.paidPlans) return true; // while plans are off, everyone gets everything
  return subscriptionIsPro(u.subscription);
}
