import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { assertPaidPlans, isPro, paymentProvider } from "@/lib/server/billing";
import { syncRazorpayForUser } from "@/lib/server/pricing";
import { getPerks } from "@/lib/server/perks";
import { User, type UserDoc } from "@/models/User";

/**
 * The signed-in user's plan. For Razorpay it first asks Razorpay directly (at most every 20 s per user), so Pro
 * switches on right after payment even without the webhook (staging, or before Razorpay has verified the live site).
 */
export const GET = route(async () => {
  assertPaidPlans();
  let u: Pick<UserDoc, "_id" | "subscription"> = await requireUser();
  if (await syncRazorpayForUser(u)) {
    await connectDB();
    u = (await User().findById(u._id).select("subscription").lean<UserDoc>()) || u;
  }
  return ok({
    plan: u.subscription?.plan || "free",
    status: u.subscription?.status || "none",
    interval: u.subscription?.interval || null,
    currency: u.subscription?.currency || null,
    currentPeriodEnd: u.subscription?.currentPeriodEnd || null,
    cancelAtPeriodEnd: !!u.subscription?.cancelAtPeriodEnd,
    provider: u.subscription?.provider || paymentProvider(),
    isPro: isPro(u),
    // v2.8.0: Pro / add-ons given by admins, gift codes or purchases
    perks: await getPerks(u),
  });
});
