import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { assertPaidPlans, paymentProvider } from "@/lib/server/billing";
import { getPricing, planIdFor, visitorCurrency } from "@/lib/server/pricing";
import { FREE_FEATURES, yearlySaving } from "@/lib/shared/pricing";

/**
 * Public price list in the VISITOR's currency only (India → INR, elsewhere → USD; decided here from Cloudflare's
 * country header, not by the browser). `available: false` when that currency has no Razorpay plan yet.
 */
export const GET = route(async (req: NextRequest) => {
  assertPaidPlans();
  const currency = visitorCurrency(req);
  const pricing = await getPricing();
  const provider = paymentProvider();
  const monthly = pricing.plans.find((p) => p.interval === "monthly")!;
  const yearly = pricing.plans.find((p) => p.interval === "yearly")!;
  return ok({
    provider,
    currency,
    free: { name: "Free", features: FREE_FEATURES },
    pro: {
      name: "Pro",
      features: pricing.features,
      options: pricing.plans.map((p) => ({
        interval: p.interval,
        amount: currency === "inr" ? p.inr : p.usd,
        available: provider !== "razorpay" || !!planIdFor(p, currency),
      })),
      yearlySavingPercent: yearlySaving(monthly.inr, yearly.inr),
    },
  });
});
