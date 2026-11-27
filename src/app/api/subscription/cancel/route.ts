import type { NextRequest } from "next/server";
import { route, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { assertPaidPlans } from "@/lib/server/billing";
import { cancelSubscription } from "@/lib/server/razorpay";
import { audit } from "@/lib/server/audit";
import { User } from "@/models/User";

/**
 * Cancel a Razorpay subscription at the end of the paid period.
 * (Stripe users manage/cancel through the Stripe Billing Portal instead.)
 */
export const POST = route(async (req: NextRequest) => {
  assertPaidPlans();
  const me = await requireUser();
  const id = me.subscription?.razorpaySubscriptionId;
  if (me.subscription?.provider !== "razorpay" || !id) return fail(400, "No Razorpay subscription to cancel.");
  await cancelSubscription(id);
  await connectDB();
  await User().updateOne({ _id: me._id }, { $set: { "subscription.cancelAtPeriodEnd": true } });
  await audit(req, "billing.cancel_requested", { id: me._id, kind: "user" }, { provider: "razorpay" });
  return ok({ message: "Your subscription will end at the close of the current billing period. You keep Pro until then." });
});
