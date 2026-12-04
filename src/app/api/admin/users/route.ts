import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, dateRange, oneOf } from "@/lib/server/listing";
import { User } from "@/models/User";
import { Grant } from "@/models/Grant";

const SORTS = ["createdAt", "lastLogin", "bestWPM", "totalTests", "level", "name", "email"] as const;

/**
 * Members list (v2.8.0): search name/email; filters status (active / blocked / unverified), plan (pro subscription /
 * given Pro / free), joined and last-sign-in date ranges, minimum best WPM; sort by any column; pages.
 */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = { isDeleted: false };
  if (p.q) filter.$or = [{ name: contains(p.q) }, { email: contains(p.q) }];
  const status = oneOf(sp, "status", ["active", "blocked", "unverified"] as const);
  if (status === "blocked") filter.isBlocked = true;
  if (status === "active") filter.isBlocked = false;
  if (status === "unverified") filter.emailVerified = false;
  const plan = oneOf(sp, "plan", ["pro_sub", "granted", "free", "any_paid"] as const);
  if (plan) {
    const now = new Date();
    const grantedIds = await Grant().distinct("user", {
      kind: "pro",
      revokedAt: null,
      startsAt: op({ $lte: now }),
      $or: [{ endsAt: null }, { endsAt: op({ $gt: now }) }],
    });
    const proSub = { "subscription.plan": "pro", "subscription.status": op({ $in: ["active", "trialing", "past_due"] }) };
    if (plan === "pro_sub") Object.assign(filter, proSub);
    if (plan === "granted") filter._id = op({ $in: grantedIds });
    if (plan === "any_paid") filter.$and = [{ $or: [proSub, { _id: op({ $in: grantedIds }) }] }];
    if (plan === "free") filter.$and = [{ $nor: [proSub, { _id: op({ $in: grantedIds }) }] }];
  }
  const joined = dateRange(sp, "joined");
  if (joined) filter.createdAt = joined;
  const last = dateRange(sp, "lastLogin");
  if (last) filter.lastLogin = last;
  const minWpm = Number(sp.get("minWpm"));
  if (Number.isFinite(minWpm) && minWpm > 0) filter.bestWPM = op({ $gte: minWpm });
  const page = await paginate(User(), filter, p, "name email emailVerified isBlocked level bestWPM totalTests lastLogin createdAt subscription.plan subscription.status subscription.interval subscription.currentPeriodEnd");
  return ok({ ...page, items: page.items.map((u) => ({ ...u, _id: String(u._id) })) });
});
