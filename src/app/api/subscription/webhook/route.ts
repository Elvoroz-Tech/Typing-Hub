import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { connectDB } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { getStripe } from "@/lib/server/billing";
import { User } from "@/models/User";

/**
 * Stripe webhook (alternative provider; active only when PAYMENT_PROVIDER=stripe).
 * Signature-verified against the raw body; idempotent (status is set, not toggled).
 */
const mapStatus = (s: Stripe.Subscription.Status) =>
  (["active", "trialing", "past_due", "canceled", "incomplete"].includes(s) ? s : s === "unpaid" ? "past_due" : "canceled") as
    | "active" | "trialing" | "past_due" | "canceled" | "incomplete";

export async function POST(req: NextRequest) {
  let stripe: Stripe;
  try {
    stripe = await getStripe();
  } catch {
    return NextResponse.json({ received: false }, { status: 404 });
  }
  const secret = env().STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!secret || !sig) return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  await connectDB();
  const Users = User();
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end ?? sub.items?.data?.[0]?.current_period_end;
      const status = event.type === "customer.subscription.deleted" ? "canceled" : mapStatus(sub.status);
      await Users.updateOne(
        { "subscription.stripeCustomerId": customer },
        {
          $set: {
            "subscription.provider": "stripe",
            "subscription.plan": status === "canceled" ? "free" : "pro",
            "subscription.status": status,
            "subscription.stripeSubscriptionId": sub.id,
            "subscription.currentPeriodEnd": periodEnd ? new Date(periodEnd * 1000) : null,
          },
        },
      );
      break;
    }
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.client_reference_id && typeof s.customer === "string") {
        await Users.updateOne({ _id: s.client_reference_id }, { $set: { "subscription.stripeCustomerId": s.customer } });
      }
      break;
    }
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const customer = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      if (customer) await Users.updateOne({ "subscription.stripeCustomerId": customer }, { $set: { "subscription.status": "past_due" } });
      break;
    }
  }
  return NextResponse.json({ received: true });
}
