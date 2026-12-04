import { cookies } from "next/headers";
import { route, ok, fail } from "@/lib/server/http";
import { getCurrentUser, cookieNames } from "@/lib/server/auth";
import { connectDB } from "@/lib/server/db";
import { features } from "@/config/site";
import { syncRazorpayForUser } from "@/lib/server/pricing";
import { getPerks } from "@/lib/server/perks";
import { publicUser, User, type UserDoc } from "@/models/User";

/** Check Razorpay only when it matters: a payment in progress, or the paid period has ended (renewal due). */
function needsSync(u: UserDoc): number | null {
  const s = u.subscription;
  if (!features.paidPlans || s?.provider !== "razorpay" || !s.razorpaySubscriptionId) return null;
  // A started checkout: check now and then (the subscription page itself checks every few seconds); an abandoned
  // checkout stays "incomplete", so don't ask Razorpay more than every 10 minutes for it.
  if (s.status === "incomplete") return 10 * 60_000;
  if (s.plan === "pro" && s.currentPeriodEnd && new Date(s.currentPeriodEnd).getTime() < Date.now()) return 6 * 3600_000;
  return null;
}

/**
 * Who is signed in.
 * - Guests (no session cookies at all) get 200 { user: null } — not a 401 — so the
 *   browser console stays clean and the client doesn't try a pointless token refresh.
 * - A session that exists but has expired still gets 401 AUTH_REQUIRED, which makes
 *   the client try one silent refresh.
 */
export const GET = route(async () => {
  let u = await getCurrentUser();
  if (u) {
    const gap = needsSync(u);
    if (gap !== null && (await syncRazorpayForUser(u, gap))) {
      await connectDB();
      const fresh = await User().findById(u._id).lean<UserDoc>();
      if (fresh) u = { ...fresh, sessionId: u.sessionId };
    }
    const pub = publicUser(u);
    // v2.8.0: granted Pro / add-ons count too (ads are hidden for adFree)
    const perks = features.paidPlans ? await getPerks(u) : null;
    return ok({ user: perks ? { ...pub, subscription: { ...pub.subscription, pro: perks.pro }, perks } : pub });
  }
  const jar = await cookies();
  const names = cookieNames("user");
  const hasSession = [names.access, names.refresh, "th_usr_at", "th_usr_rt"].some((n) => jar.has(n));
  if (!hasSession) return ok({ user: null });
  return fail(401, "Not signed in", { code: "AUTH_REQUIRED" });
});
