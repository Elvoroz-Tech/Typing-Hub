import { NextResponse, type NextRequest } from "next/server";
import { features } from "@/config/site";
import { verifyWebhook, type RzpSubscription, type RzpPayment } from "@/lib/server/razorpay";
import { applyRazorpaySubscription } from "@/lib/server/pricing";
import { recordSubscriptionCharge, handlePaymentLinkPaid } from "@/lib/server/payments";

/**
 * Razorpay webhook — pushes subscription state changes (v2.7.0: /api/subscription/status and /api/user/auth/me also ask
 * Razorpay directly, so Pro works before the live webhook exists; both use applyRazorpaySubscription).
 * Signature = HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET) in X-Razorpay-Signature.
 * Subscribe to: subscription.authenticated, subscription.activated, subscription.charged,
 * subscription.pending, subscription.halted, subscription.cancelled, subscription.completed,
 * subscription.paused, subscription.resumed — and (v2.8.0) payment_link.paid for add-on purchases.
 * The Razorpay account is shared with other projects: events for subscriptions / links this site didn't create change
 * nothing (no matching user / payment).
 */
export async function POST(req: NextRequest) {
  if (!features.paidPlans) return NextResponse.json({ received: false }, { status: 404 });
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  let event: {
    event?: string;
    payload?: { subscription?: { entity?: RzpSubscription }; payment?: { entity?: RzpPayment }; payment_link?: { entity?: { id?: string } } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  if (event.event === "payment_link.paid") {
    const linkId = event.payload?.payment_link?.entity?.id;
    if (linkId) await handlePaymentLinkPaid(linkId, event.payload?.payment?.entity);
    return NextResponse.json({ received: true });
  }
  const sub = event.payload?.subscription?.entity;
  if (!event.event?.startsWith("subscription.") || !sub?.id) return NextResponse.json({ received: true });

  await applyRazorpaySubscription(sub);
  const pay = event.payload?.payment?.entity;
  if (event.event === "subscription.charged" && pay?.id && sub.notes?.userId) {
    await recordSubscriptionCharge({
      userId: sub.notes.userId,
      email: sub.notes.email,
      subscriptionId: sub.id,
      paymentId: pay.id,
      amount: pay.amount,
      currency: pay.currency,
      method: pay.method,
      paidAt: pay.created_at ? new Date(pay.created_at * 1000) : new Date(),
      interval: sub.notes.interval,
      coupon: sub.notes.coupon,
    });
  }
  return NextResponse.json({ received: true });
}
