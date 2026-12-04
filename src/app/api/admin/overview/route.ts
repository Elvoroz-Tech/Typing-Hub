import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { User } from "@/models/User";
import { TestResult } from "@/models/TestResult";
import { Enquiry } from "@/models/Enquiry";
import { AuditLog } from "@/models/AuditLog";
import { Payment } from "@/models/Payment";
import { Grant } from "@/models/Grant";
import { Redemption } from "@/models/Redemption";
import { features } from "@/config/site";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const day = new Date(Date.now() - 86400000);
  const week = new Date(Date.now() - 7 * 86400000);
  const [users, newUsers7d, active24h, tests24h, tests7d, openEnquiries, recentSecurity, testsByDay, topExams] = await Promise.all([
    User().countDocuments({ isDeleted: false }),
    User().countDocuments({ isDeleted: false, createdAt: op({ $gte: week }) }),
    User().countDocuments({ isDeleted: false, lastLogin: op({ $gte: day }) }),
    TestResult().countDocuments({ createdAt: op({ $gte: day }) }),
    TestResult().countDocuments({ createdAt: op({ $gte: week }) }),
    Enquiry().countDocuments({ status: "new" }),
    AuditLog().find({ action: op({ $in: ["user.locked", "admin.login_failed", "admin.totp_failed", "user.login_failed"] }) }).sort({ createdAt: -1 }).limit(15).lean(),
    TestResult().aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, tests: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    TestResult().aggregate([
      { $match: { kind: "exam", createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
      { $group: { _id: "$examId", tests: { $sum: 1 }, avgWpm: { $avg: "$wpm" } } },
      { $sort: { tests: -1 } },
      { $limit: 10 },
    ]),
  ]);
  // v2.8.0: money at a glance (only when paid plans are on)
  let money: Record<string, unknown> | null = null;
  if (features.paidPlans) {
    const now = new Date();
    const d30 = new Date(Date.now() - 30 * 86400000);
    const [revenue30, revenueByDay, proSubs, cancelling, grantsActive, codes30, refunds30] = await Promise.all([
      Payment().aggregate([
        { $match: { status: { $in: ["captured", "partially_refunded", "refunded"] }, paidAt: { $gte: d30 } } },
        { $group: { _id: "$currency", received: { $sum: "$amount" }, refunded: { $sum: "$amountRefunded" }, n: { $sum: 1 } } },
      ]),
      Payment().aggregate([
        { $match: { status: { $in: ["captured", "partially_refunded", "refunded"] }, paidAt: { $gte: d30 } } },
        { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "Asia/Kolkata" } }, cur: "$currency" }, amount: { $sum: { $subtract: ["$amount", "$amountRefunded"] } } } },
        { $sort: { "_id.day": 1 } },
      ]),
      User().countDocuments({ isDeleted: false, "subscription.plan": "pro", "subscription.status": op({ $in: ["active", "trialing", "past_due"] as ("active" | "trialing" | "past_due")[] }) }),
      User().countDocuments({ isDeleted: false, "subscription.cancelAtPeriodEnd": true, "subscription.status": op({ $in: ["active", "trialing"] as ("active" | "trialing")[] }) }),
      Grant().countDocuments({ revokedAt: null, startsAt: op({ $lte: now }), $or: [{ endsAt: null }, { endsAt: op({ $gt: now }) }] }),
      Redemption().countDocuments({ status: "done", doneAt: op({ $gte: d30 }) }),
      Payment().countDocuments({ "refunds.at": op({ $gte: d30 }) }),
    ]);
    money = {
      revenue30: revenue30.map((r) => ({ currency: r._id, received: r.received, refunded: r.refunded, payments: r.n })),
      revenueByDay: revenueByDay.map((r) => ({ day: r._id.day, currency: r._id.cur, amount: r.amount })),
      proSubs,
      cancelling,
      grantsActive,
      codes30,
      refunds30,
    };
  }
  return ok({
    money,
    stats: { users, newUsers7d, active24h, tests24h, tests7d, openEnquiries },
    testsByDay,
    topExams,
    recentSecurity: recentSecurity.map((s) => ({ action: s.action, at: s.createdAt, ip: s.ip, actorKind: s.actorKind })),
  });
});
