import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { cancelSubscription, cancelSubscriptionNow, fetchSubscription, RazorpayError } from "@/lib/server/razorpay";
import { applyRazorpaySubscription } from "@/lib/server/pricing";
import { syncSubscriptionInvoices } from "@/lib/server/payments";
import { User } from "@/models/User";

/**
 * Admin actions on a member's subscription: sync (ask Razorpay now; no code), cancel at period end, cancel now
 * (both need a fresh code or the 5-minute window, are logged and emailed to all admins).
 */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const b = await readJson(req, z.object({ action: z.enum(["sync", "cancel_end", "cancel_now"]), code: z.string().trim().optional(), reason: z.string().trim().max(200).optional() }));
  await connectDB();
  const u = await User().findById(id).select("name email subscription").lean();
  const subId = u?.subscription?.razorpaySubscriptionId;
  if (!u || u.subscription?.provider !== "razorpay" || !subId) return fail(404, "This member has no Razorpay subscription.");
  try {
    if (b.action === "sync") {
      const sub = await fetchSubscription(subId);
      const status = await applyRazorpaySubscription(sub, id);
      await syncSubscriptionInvoices(subId, { _id: u._id, email: u.email }, sub.notes || {});
      return ok({ message: `Synced: ${status}.` });
    }
    await requireFreshCode(req, me, b.code, `subscription_${b.action}`);
    const sub = b.action === "cancel_now" ? await cancelSubscriptionNow(subId) : await cancelSubscription(subId);
    await applyRazorpaySubscription(sub, id);
    if (b.action === "cancel_end") await User().updateOne({ _id: u._id }, { $set: { "subscription.cancelAtPeriodEnd": true } });
    await audit(req, `admin.subscription_${b.action}`, { id: me._id, kind: "admin" }, { user: id, subscription: subId, reason: b.reason });
    await notifyAdmins(b.action === "cancel_now" ? "Subscription cancelled now" : "Subscription set to cancel at period end", [
      `Member: ${u.name} <${u.email}>`,
      `By: ${adminLabel(me)}`,
      ...(b.reason ? [`Reason: ${b.reason}`] : []),
    ]);
    return ok({ message: b.action === "cancel_now" ? "Cancelled now — the member no longer has Pro." : "Will cancel at the end of the paid period." });
  } catch (err) {
    if (err instanceof RazorpayError) return fail(502, `Razorpay: ${err.description}`);
    throw err;
  }
});
