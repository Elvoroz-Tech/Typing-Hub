import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { User } from "@/models/User";
import { getPricing } from "@/lib/server/pricing";

const SORTS = ["subscription.currentPeriodEnd", "createdAt", "name", "email"] as const;

/** Members who have (or had) a paid subscription. Filters: status, interval, currency, renewal date range. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "subscription.currentPeriodEnd");
  const sp = p.sp;
  await connectDB();
  if (sp.get("summary") === "1") return ok(await summary());
  const filter: Record<string, unknown> = { isDeleted: false, "subscription.provider": op({ $ne: null }) };
  if (p.q) filter.$or = [{ name: contains(p.q) }, { email: contains(p.q) }, { "subscription.razorpaySubscriptionId": contains(p.q) }];
  const status = oneOf(sp, "status", ["active", "trialing", "past_due", "canceled", "incomplete"] as const);
  if (status) filter["subscription.status"] = status;
  const interval = oneOf(sp, "interval", ["monthly", "yearly"] as const);
  if (interval) filter["subscription.interval"] = interval;
  const currency = oneOf(sp, "currency", ["inr", "usd"] as const);
  if (currency) filter["subscription.currency"] = currency;
  if (sp.get("cancelling") === "1") filter["subscription.cancelAtPeriodEnd"] = true;
  const renews = dateRange(sp, "renews");
  if (renews) filter["subscription.currentPeriodEnd"] = renews;
  const page = await paginate(User(), filter, p, "name email subscription createdAt");
  return ok({ ...page, items: page.items.map((u) => ({ ...u, _id: String(u._id) })) });
});

/**
 * v2.9.2: numbers for the top of Admin → Subscriptions. Monthly revenue is an ESTIMATE at today's prices
 * (members who subscribed at an older price pay that price): monthly plans + yearly plans ÷ 12, per currency.
 */
async function summary() {
  const rows: { _id: { status: string; interval: string | null; currency: string | null; cancelling: boolean }; n: number }[] = await User().aggregate([
    { $match: { isDeleted: false, "subscription.provider": { $ne: null } } },
    {
      $group: {
        _id: {
          status: "$subscription.status",
          interval: { $ifNull: ["$subscription.interval", null] },
          currency: { $ifNull: ["$subscription.currency", null] },
          cancelling: { $eq: ["$subscription.cancelAtPeriodEnd", true] },
        },
        n: { $sum: 1 },
      },
    },
  ]);
  const pricing = await getPricing();
  const price = (i: string | null, c: string | null) => {
    const p = pricing.plans.find((x) => x.interval === i);
    if (!p) return 0;
    const amount = c === "usd" ? p.usd : p.inr;
    return i === "yearly" ? amount / 12 : amount;
  };
  const byStatus: Record<string, number> = {};
  let cancelling = 0, monthly = 0, yearly = 0, inr = 0, usd = 0, mrrInr = 0, mrrUsd = 0, total = 0;
  for (const r of rows) {
    const { status, interval, currency } = r._id;
    total += r.n;
    byStatus[status] = (byStatus[status] || 0) + r.n;
    const paying = status === "active" || status === "past_due";
    if (status === "active" || status === "trialing") {
      if (r._id.cancelling) cancelling += r.n;
      if (interval === "monthly") monthly += r.n;
      if (interval === "yearly") yearly += r.n;
      if (currency === "usd") usd += r.n; else if (currency === "inr") inr += r.n;
    }
    // members who will NOT renew are left out of the estimate
    if (paying && !r._id.cancelling) {
      if (currency === "usd") mrrUsd += price(interval, currency) * r.n;
      else mrrInr += price(interval, currency) * r.n;
    }
  }
  return {
    total,
    byStatus,
    active: (byStatus.active || 0) + (byStatus.past_due || 0),
    trialing: byStatus.trialing || 0,
    pastDue: byStatus.past_due || 0,
    incomplete: byStatus.incomplete || 0,
    canceled: byStatus.canceled || 0,
    cancelling,
    monthly,
    yearly,
    inr,
    usd,
    mrrInr: Math.round(mrrInr),
    mrrUsd: Math.round(mrrUsd),
  };
}
