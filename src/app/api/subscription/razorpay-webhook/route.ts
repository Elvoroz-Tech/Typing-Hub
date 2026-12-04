import { NextResponse, type NextRequest } from "next/server";
import { features } from "@/config/site";
import { verifyWebhook, type RzpSubscription } from "@/lib/server/razorpay";
import { applyRazorpaySubscription } from "@/lib/server/pricing";

/**
 * Razorpay webhook — pushes subscription state changes (v2.7.0: /api/subscription/status and /api/user/auth/me also ask
 * Razorpay directly, so Pro works before the live webhook exists; both use applyRazorpaySubscription).
 * Signature = HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET) in X-Razorpay-Signature.
 * Subscribe to: subscription.authenticated, subscription.activated, subscription.charged,
 * subscription.pending, subscription.halted, subscription.cancelled, subscription.completed,
 * subscription.paused, subscription.resumed.
 */
export async function POST(req: NextRequest) {
  if (!features.paidPlans) return NextResponse.json({ received: false }, { status: 404 });
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  let event: { event?: string; payload?: { subscription?: { entity?: RzpSubscription } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  const sub = event.payload?.subscription?.entity;
  if (!event.event?.startsWith("subscription.") || !sub?.id) return NextResponse.json({ received: true });

  await applyRazorpaySubscription(sub);
  return NextResponse.json({ received: true });
}
