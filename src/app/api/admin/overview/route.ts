import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { User } from "@/models/User";
import { TestResult } from "@/models/TestResult";
import { Enquiry } from "@/models/Enquiry";
import { AuditLog } from "@/models/AuditLog";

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
  return ok({
    stats: { users, newUsers7d, active24h, tests24h, tests7d, openEnquiries },
    testsByDay,
    topExams,
    recentSecurity: recentSecurity.map((s) => ({ action: s.action, at: s.createdAt, ip: s.ip, actorKind: s.actorKind })),
  });
});
