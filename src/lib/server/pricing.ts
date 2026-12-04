import "server-only";
import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { env } from "./env";
import { HttpError } from "./http";
import { createPlan, fetchSubscription, mapRzpStatus, RazorpayError, type RzpSubscription } from "./razorpay";
import { finishRedemptionForSubscription } from "./coupons";
import { syncSubscriptionInvoices } from "./payments";
import { BillingConfig, type BillingPlanDoc } from "@/models/BillingConfig";
import { User } from "@/models/User";
import { siteConfig } from "@/config/site";
import {
  DEFAULT_PRICES,
  DEFAULT_PRO_FEATURES,
  DEFAULT_USD_RATE,
  INTERVALS,
  currencyForCountry,
  toMinorUnits,
  usdFromInr,
  type Currency,
  type Interval,
} from "@/lib/shared/pricing";

/**
 * Admin-managed pricing (v2.7.0, docs/12-monetization.md "Pricing").
 * - Prices live in the BillingConfig document (defaults until an admin saves).
 * - Saving a changed price creates NEW Razorpay plans (plans are immutable); old subscribers keep their price.
 * - The visitor's currency comes from Cloudflare's CF-IPCountry header (India → INR, elsewhere → USD).
 */
export interface PricingView {
  usdRate: number;
  features: string[];
  plans: (BillingPlanDoc & { interval: Interval })[];
  updatedAt: Date | null;
}

let cache: { at: number; value: PricingView } | null = null;
const CACHE_MS = 30_000;
export const clearPricingCache = () => {
  cache = null;
};

export async function getPricing(): Promise<PricingView> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  await connectDB();
  const doc = await BillingConfig().findOne({ key: "main" }).lean();
  const usdRate = doc?.usdRate || DEFAULT_USD_RATE;
  const e = env();
  const plans = INTERVALS.map((interval) => {
    const saved = doc?.plans?.find((p) => p.interval === interval);
    if (saved) return { ...saved, interval };
    const inr = DEFAULT_PRICES[interval];
    // Before the first save, a monthly plan id from .env (older setup) is still honoured.
    return {
      interval,
      inr,
      usd: usdFromInr(inr, usdRate),
      razorpayPlanInr: interval === "monthly" ? e.RAZORPAY_PLAN_PRO_INR || null : null,
      razorpayPlanUsd: interval === "monthly" ? e.RAZORPAY_PLAN_PRO_USD || null : null,
      usdError: null,
    };
  });
  const value: PricingView = {
    usdRate,
    features: doc?.features?.length ? doc.features : DEFAULT_PRO_FEATURES,
    plans,
    updatedAt: doc?.updatedAt || null,
  };
  cache = { at: Date.now(), value };
  return value;
}

/** India → INR, everyone else → USD. Cloudflare sets the header; the origin is reachable only through Cloudflare. */
export function visitorCurrency(req: NextRequest | Request): Currency {
  return currencyForCountry(req.headers.get("cf-ipcountry"));
}

export function planIdFor(p: BillingPlanDoc, currency: Currency): string | null {
  return (currency === "usd" ? p.razorpayPlanUsd : p.razorpayPlanInr) || null;
}

/**
 * Save new prices. For each interval whose price changed (or whose Razorpay plan is missing) new plans are created:
 * INR must succeed (otherwise nothing is saved); USD may fail (international payments off) — then the reason is stored
 * and shown to admins, and visitors outside India are told USD payments aren't available yet.
 */
export async function savePricing(
  adminId: Types.ObjectId | string | null,
  input: { monthlyInr: number; yearlyInr: number; usdRate: number; features: string[] },
): Promise<{ pricing: PricingView; created: string[]; warnings: string[] }> {
  const current = await getPricing();
  const wanted: Record<Interval, number> = { monthly: input.monthlyInr, yearly: input.yearlyInr };
  const created: string[] = [];
  const warnings: string[] = [];
  const history: { at: Date; by: Types.ObjectId | null; interval: string; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null }[] = [];
  const by = adminId ? new Types.ObjectId(String(adminId)) : null; // null = server set-up script
  const rzpReady = !!(env().RAZORPAY_KEY_ID && env().RAZORPAY_KEY_SECRET);

  const plans: BillingPlanDoc[] = [];
  for (const interval of INTERVALS) {
    const old = current.plans.find((p) => p.interval === interval)!;
    const inr = wanted[interval];
    const usd = usdFromInr(inr, input.usdRate);
    const priceChanged = old.inr !== inr || old.usd !== usd;
    const next: BillingPlanDoc = {
      interval,
      inr,
      usd,
      razorpayPlanInr: priceChanged ? null : old.razorpayPlanInr || null,
      razorpayPlanUsd: priceChanged ? null : old.razorpayPlanUsd || null,
      usdError: priceChanged ? null : old.usdError || null,
    };
    if (rzpReady) {
      const label = `${siteConfig.name} Pro (${interval})`;
      if (!next.razorpayPlanInr) {
        try {
          const p = await createPlan({ interval, currency: "INR", amountMinor: toMinorUnits(inr), name: label });
          next.razorpayPlanInr = p.id;
          created.push(`${interval} INR ${p.id}`);
        } catch (err) {
          const why = err instanceof RazorpayError ? err.description : "unknown error";
          throw new HttpError(502, `Razorpay refused the ${interval} INR plan: ${why}. Nothing was changed.`);
        }
      }
      if (!next.razorpayPlanUsd) {
        try {
          const p = await createPlan({ interval, currency: "USD", amountMinor: toMinorUnits(usd), name: label });
          next.razorpayPlanUsd = p.id;
          next.usdError = null;
          created.push(`${interval} USD ${p.id}`);
        } catch (err) {
          next.usdError = err instanceof RazorpayError ? err.description : "unknown error";
          warnings.push(`USD ${interval} plan not created: ${next.usdError}`);
        }
      }
    } else {
      warnings.push("Razorpay keys are not set — prices saved, but no plans were created.");
    }
    if (priceChanged || created.some((c) => c.startsWith(interval))) {
      history.push({ at: new Date(), by, interval, inr, usd, razorpayPlanInr: next.razorpayPlanInr, razorpayPlanUsd: next.razorpayPlanUsd });
    }
    plans.push(next);
  }

  await connectDB();
  await BillingConfig().updateOne(
    { key: "main" },
    {
      $set: { usdRate: input.usdRate, plans, features: input.features, updatedBy: by },
      $push: { history: { $each: history, $slice: -200 } },
    },
    { upsert: true },
  );
  clearPricingCache();
  return { pricing: await getPricing(), created, warnings: [...new Set(warnings)] };
}

// ── Subscription state from Razorpay (webhook AND direct check share this) ─────────────────────────────

/** Write a Razorpay subscription's state onto the user it belongs to. Returns the new status. */
export async function applyRazorpaySubscription(sub: RzpSubscription, userIdHint?: string | null) {
  await connectDB();
  let status: ReturnType<typeof mapRzpStatus> | "trialing" = mapRzpStatus(sub.status);
  let periodEnd = sub.current_end ? new Date(sub.current_end * 1000) : null;
  // Free-trial code (v2.8.0): the payment method is approved ("authenticated") and the first charge is due at start_at.
  const trialEnd = sub.start_at ? new Date(sub.start_at * 1000) : null;
  if (sub.status === "authenticated" && sub.notes?.trialDays && trialEnd && trialEnd > new Date()) {
    status = "trialing";
    periodEnd = trialEnd;
  }
  const set: Record<string, unknown> = {
    "subscription.provider": "razorpay",
    "subscription.razorpaySubscriptionId": sub.id,
    "subscription.status": status,
    "subscription.plan": status === "canceled" ? "free" : "pro",
    "subscription.currentPeriodEnd": periodEnd,
    "subscription.syncedAt": new Date(),
  };
  if (sub.notes?.interval === "monthly" || sub.notes?.interval === "yearly") set["subscription.interval"] = sub.notes.interval;
  if (status === "canceled") set["subscription.cancelAtPeriodEnd"] = false;
  const hint = userIdHint || sub.notes?.userId;
  // Match by subscription id; fall back to the userId stored in notes at checkout.
  const filter =
    hint && Types.ObjectId.isValid(hint)
      ? { $or: [{ "subscription.razorpaySubscriptionId": sub.id }, { _id: new Types.ObjectId(hint) }] }
      : { "subscription.razorpaySubscriptionId": sub.id };
  await User().updateOne(filter, { $set: set });
  if (status === "active" || status === "trialing") await finishRedemptionForSubscription(sub.id);
  return status;
}

/**
 * Ask Razorpay directly (no webhook needed): used by /api/subscription/status and /api/user/auth/me so Pro switches on
 * right after payment and renewals are seen even before the live webhook exists. At most once per `minGapMs` per user.
 */
export async function syncRazorpayForUser(
  u: { _id: Types.ObjectId | string; subscription?: { provider?: string | null; razorpaySubscriptionId?: string | null; syncedAt?: Date | null } },
  minGapMs = 20_000,
): Promise<boolean> {
  const s = u.subscription;
  if (s?.provider !== "razorpay" || !s.razorpaySubscriptionId) return false;
  if (s.syncedAt && Date.now() - new Date(s.syncedAt).getTime() < minGapMs) return false;
  // Claim the slot first so parallel requests don't all call Razorpay.
  await connectDB();
  await User().updateOne({ _id: u._id }, { $set: { "subscription.syncedAt": new Date() } });
  try {
    const sub = await fetchSubscription(s.razorpaySubscriptionId);
    // Only trust it if it was created for this user (notes are written by our checkout).
    if (sub.notes?.userId && sub.notes.userId !== String(u._id)) return false;
    await applyRazorpaySubscription(sub, String(u._id));
    await syncSubscriptionInvoices(sub.id, { _id: u._id, email: sub.notes?.email }, sub.notes || {});
    return true;
  } catch (err) {
    console.error("[billing] razorpay sync failed", err instanceof RazorpayError ? err.description : err);
    return false;
  }
}
