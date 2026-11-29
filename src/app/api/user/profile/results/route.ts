import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, readQuery, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { recordResult } from "@/lib/server/results";
import { plausible } from "@/lib/shared/scoring";
import { testResultSchema } from "@/lib/shared/validators";
import { TestResult } from "@/models/TestResult";
import { publicUser } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce(LIMITS.saveResult, String(me._id));
  const r = await readJson(req, testResultSchema);
  if (!plausible(r)) return fail(422, "This result doesn't look valid and wasn't saved.");
  await connectDB();
  const out = await recordResult(me._id, r);
  if (!out) return fail(404, "Account not found.");
  return ok({ resultId: out.resultId, xpGained: out.xpGained, unlocked: out.unlocked, user: publicUser(out.user.toObject()) }, { status: 201 });
});

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  kind: z.enum(["practice", "exam", "drill", "daily", "game"]).optional(),
  days: z.coerce.number().int().min(1).max(365).default(90),
});

/** History + aggregates for the analytics page. */
export const GET = route(async (req: NextRequest) => {
  const me = await requireUser();
  const q = readQuery(req, listQuery);
  await connectDB();
  const since = new Date(Date.now() - q.days * 86400000);
  const filter: Record<string, unknown> = { user: me._id, createdAt: op({ $gte: since }) };
  if (q.kind) filter.kind = q.kind;
  const TR = TestResult();
  const uid = new Types.ObjectId(String(me._id));
  const [items, total, daily, byKind, hours, recent] = await Promise.all([
    TR.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    TR.countDocuments(filter),
    TR.aggregate([
      { $match: { user: uid, createdAt: { $gte: since } } },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } },
          tests: { $sum: 1 },
          avgWpm: { $avg: "$wpm" },
          bestWpm: { $max: "$wpm" },
          avgAcc: { $avg: "$accuracy" },
          seconds: { $sum: "$durationSec" },
          // candlestick: first and last test of the day, slowest test
          open: { $first: "$wpm" },
          close: { $last: "$wpm" },
          low: { $min: "$wpm" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    TR.aggregate([
      { $match: { user: uid, createdAt: { $gte: since } } },
      { $group: { _id: "$kind", tests: { $sum: 1 }, avgWpm: { $avg: "$wpm" }, avgAcc: { $avg: "$accuracy" }, seconds: { $sum: "$durationSec" } } },
    ]),
    // when do you practise: weekday (1 = Sun) × hour, India time
    TR.aggregate([
      { $match: { user: uid, createdAt: { $gte: since } } },
      { $group: { _id: { d: { $dayOfWeek: { date: "$createdAt", timezone: "Asia/Kolkata" } }, h: { $hour: { date: "$createdAt", timezone: "Asia/Kolkata" } } }, tests: { $sum: 1 }, avgWpm: { $avg: "$wpm" } } },
    ]),
    // compact list of recent tests for the scatter / parallel / ranking charts
    TR.find({ user: uid, createdAt: op({ $gte: since }) })
      .sort({ createdAt: -1 })
      .limit(300)
      .select({ kind: 1, examId: 1, language: 1, durationSec: 1, wpm: 1, rawWpm: 1, netWpm: 1, accuracy: 1, consistency: 1, passed: 1, problemKeys: 1, createdAt: 1 })
      .lean(),
  ]);
  const problemKeys = Object.fromEntries(me.problemKeys instanceof Map ? me.problemKeys : Object.entries(me.problemKeys || {}));
  return ok({ items, total, page: q.page, pages: Math.ceil(total / q.limit), daily, byKind, hours, recent: recent.reverse(), problemKeys });
});
