import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { getPricing, savePricing } from "@/lib/server/pricing";
import { paymentProvider } from "@/lib/server/billing";
import { env } from "@/lib/server/env";
import { BillingConfig } from "@/models/BillingConfig";
import { pricingInputSchema, yearlySaving } from "@/lib/shared/pricing";
import { features } from "@/config/site";

/** Current prices, Razorpay plan ids, problems, and the last 20 price changes. */
export const GET = route(async () => {
  await requireAdmin();
  const pricing = await getPricing();
  await connectDB();
  const doc = await BillingConfig().findOne({ key: "main" }).select("history").lean();
  return ok({
    ...pricing,
    paidPlansOn: features.paidPlans,
    provider: paymentProvider(),
    razorpayReady: !!(env().RAZORPAY_KEY_ID && env().RAZORPAY_KEY_SECRET),
    webhookReady: !!env().RAZORPAY_WEBHOOK_SECRET,
    yearlySavingPercent: yearlySaving(pricing.plans[0]!.inr, pricing.plans[1]!.inr),
    history: (doc?.history || []).slice(-20).reverse(),
  });
});

/**
 * Save prices (INR only; USD = INR ÷ rate, rounded). Changed prices create NEW Razorpay plans; current subscribers keep
 * their price. Needs a fresh authenticator code; every admin gets an email.
 */
export const PUT = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const input = await readJson(req, pricingInputSchema);
  await requireFreshCode(req, me._id, input.code, "pricing_update");
  const before = await getPricing();
  const { pricing, created, warnings } = await savePricing(me._id, input);
  const line = (p: { interval: string; inr: number; usd: number }) => `${p.interval}: ₹${p.inr} / $${p.usd}`;
  await audit(req, "admin.pricing_updated", { id: me._id, kind: "admin" }, {
    before: before.plans.map(line),
    after: pricing.plans.map(line),
    usdRate: input.usdRate,
    created,
    warnings,
  });
  await notifyAdmins("Prices changed", [
    `By: ${adminLabel(me)}`,
    `Before: ${before.plans.map(line).join(", ")}`,
    `Now: ${pricing.plans.map(line).join(", ")} (rate ${input.usdRate} INR = 1 USD)`,
    created.length ? `New Razorpay plans: ${created.join(", ")}` : "No new Razorpay plans were needed.",
    ...warnings,
  ]);
  return ok({ message: warnings.length ? "Saved with warnings." : "Prices saved.", pricing, created, warnings });
});
