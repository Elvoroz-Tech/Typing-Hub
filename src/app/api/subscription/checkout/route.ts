import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { requireUser } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { assertPaidPlans, getStripe, isPro, paymentProvider } from "@/lib/server/billing";
import { createSubscription } from "@/lib/server/razorpay";
import { getPricing, planIdFor, visitorCurrency } from "@/lib/server/pricing";
import { audit } from "@/lib/server/audit";
import { User } from "@/models/User";
import { absoluteUrl } from "@/config/site";

/**
 * Start a Pro subscription with the active provider. Returns a hosted payment URL.
 * The currency is decided HERE from the visitor's country (India → INR, elsewhere → USD) — a browser cannot pick the
 * cheaper currency. The browser only chooses monthly or yearly.
 */
export const POST = route(async (req: NextRequest) => {
  assertPaidPlans();
  const me = await requireUser();
  await enforce(LIMITS.checkout, String(me._id));
  const { interval } = await readJson(req, z.object({ interval: z.enum(["monthly", "yearly"]).default("monthly") }));
  const currency = visitorCurrency(req);
  if (isPro(me)) return fail(409, "You already have Pro.");
  await connectDB();
  const e = env();

  if (paymentProvider() === "razorpay") {
    const pricing = await getPricing();
    const option = pricing.plans.find((p) => p.interval === interval)!;
    const plan = planIdFor(option, currency);
    if (!plan) {
      return fail(503, currency === "usd" ? "Payments in US dollars aren't available yet. Please check back soon." : "This plan isn't available yet.");
    }
    const sub = await createSubscription(plan, String(me._id), me.email, interval);
    if (!sub.short_url) return fail(502, "Couldn't open the payment page. Please try again.");
    await User().updateOne(
      { _id: me._id },
      {
        $set: {
          "subscription.provider": "razorpay",
          "subscription.razorpaySubscriptionId": sub.id,
          "subscription.status": "incomplete",
          "subscription.interval": interval,
          "subscription.currency": currency,
          "subscription.syncedAt": null,
        },
      },
    );
    await audit(req, "billing.checkout_started", { id: me._id, kind: "user" }, { provider: "razorpay", currency, interval, plan });
    return ok({ url: sub.short_url });
  }

  // Stripe (alternative provider; monthly price ids from .env only)
  const stripe = await getStripe();
  const price = currency === "usd" ? e.STRIPE_PRICE_PRO_USD : e.STRIPE_PRICE_PRO_INR;
  if (!price) return fail(503, "This currency isn't available yet.");
  let customer = me.subscription?.stripeCustomerId || null;
  if (!customer) {
    const c = await stripe.customers.create({ email: me.email, name: me.name, metadata: { userId: String(me._id) } });
    customer = c.id;
    await User().updateOne({ _id: me._id }, { $set: { "subscription.stripeCustomerId": customer, "subscription.provider": "stripe" } });
  }
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price, quantity: 1 }],
    client_reference_id: String(me._id),
    success_url: absoluteUrl("/user/subscription?checkout=success"),
    cancel_url: absoluteUrl("/user/subscription?checkout=cancelled"),
    allow_promotion_codes: true,
  });
  return ok({ url: session.url });
});
