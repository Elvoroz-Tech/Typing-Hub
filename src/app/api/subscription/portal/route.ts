import { route, ok, fail } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { getStripe } from "@/lib/server/billing";
import { absoluteUrl } from "@/config/site";

/** Stripe Billing Portal (only when Stripe is the provider). Razorpay uses /cancel. */
export const POST = route(async () => {
  const stripe = await getStripe();
  const me = await requireUser();
  if (!me.subscription?.stripeCustomerId) return fail(400, "No billing account yet.");
  const s = await stripe.billingPortal.sessions.create({ customer: me.subscription.stripeCustomerId, return_url: absoluteUrl("/user/subscription") });
  return ok({ url: s.url });
});
