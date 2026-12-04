import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { User } from "@/models/User";

const SORTS = ["subscription.currentPeriodEnd", "createdAt", "name", "email"] as const;

/** Members who have (or had) a paid subscription. Filters: status, interval, currency, renewal date range. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "subscription.currentPeriodEnd");
  const sp = p.sp;
  await connectDB();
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
