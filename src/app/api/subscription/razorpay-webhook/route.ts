import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { features } from "@/config/site";
import { connectDB } from "@/lib/server/db";
import { verifyWebhook, mapRzpStatus, type RzpSubscription } from "@/lib/server/razorpay";
import { User } from "@/models/User";

/**
 * Razorpay webhook — the ONLY source of truth for Razorpay subscription state.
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

  await connectDB();
  const status = mapRzpStatus(sub.status);
  const set: Record<string, unknown> = {
    "subscription.provider": "razorpay",
    "subscription.razorpaySubscriptionId": sub.id,
    "subscription.status": status,
    "subscription.plan": status === "canceled" ? "free" : "pro",
    "subscription.currentPeriodEnd": sub.current_end ? new Date(sub.current_end * 1000) : null,
  };
  if (status === "canceled") set["subscription.cancelAtPeriodEnd"] = false;
  // Match by subscription id; fall back to the userId we stored in notes at checkout.
  const filter = sub.notes?.userId && Types.ObjectId.isValid(sub.notes.userId)
    ? { $or: [{ "subscription.razorpaySubscriptionId": sub.id }, { _id: sub.notes.userId }] }
    : { "subscription.razorpaySubscriptionId": sub.id };
  await User().updateOne(filter, { $set: set });
  return NextResponse.json({ received: true });
}
