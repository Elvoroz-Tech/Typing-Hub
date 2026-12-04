import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { Payment } from "@/models/Payment";

const SORTS = ["createdAt", "paidAt", "amount", "status"] as const;

/**
 * Payments ledger (v2.8.0). Filters: type, status, currency, date range (paid), amount range (in ₹ / $), search by
 * email, payment id, code. Totals for the filtered rows: received and refunded per currency.
 */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ email: contains(p.q) }, { razorpayPaymentId: contains(p.q) }, { razorpaySubscriptionId: contains(p.q) }, { couponCode: contains(p.q) }, { addonKey: contains(p.q) }];
  const type = oneOf(sp, "type", ["subscription", "addon"] as const);
  if (type) filter.type = type;
  const status = oneOf(sp, "status", ["created", "captured", "failed", "refunded", "partially_refunded"] as const);
  if (status) filter.status = status;
  const currency = oneOf(sp, "currency", ["INR", "USD"] as const);
  if (currency) filter.currency = currency;
  const paid = dateRange(sp, "paid");
  if (paid) filter.paidAt = paid;
  const min = Number(sp.get("min"));
  const max = Number(sp.get("max"));
  const amt: Record<string, number> = {};
  if (Number.isFinite(min) && min > 0) amt.$gte = Math.round(min * 100);
  if (Number.isFinite(max) && max > 0) amt.$lte = Math.round(max * 100);
  if (Object.keys(amt).length) filter.amount = op(amt);
  const user = sp.get("user");
  if (user && Types.ObjectId.isValid(user)) filter.user = new Types.ObjectId(user); // aggregate does not cast strings

  const [page, totals] = await Promise.all([
    paginate(Payment(), filter, p),
    Payment().aggregate([
      { $match: { ...filter, status: op({ $in: ["captured", "refunded", "partially_refunded"] }) } },
      { $group: { _id: "$currency", received: { $sum: "$amount" }, refunded: { $sum: "$amountRefunded" }, count: { $sum: 1 } } },
    ]),
  ]);
  return ok({
    ...page,
    items: page.items.map((x) => ({ ...x, _id: String(x._id), user: x.user ? String(x.user) : null })),
    totals: totals.map((t) => ({ currency: t._id, received: t.received, refunded: t.refunded, count: t.count })),
  });
});
