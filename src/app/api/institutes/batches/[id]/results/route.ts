import type { NextRequest } from "next/server";
import { route, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { requireInstitutes } from "@/lib/server/institutes";
import { Batch } from "@/models/Batch";
import { TestResult } from "@/models/TestResult";
import { User } from "@/models/User";

/** Teacher view: each member's best official attempt per assignment (since it was set). */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  requireInstitutes();
  const me = await requireUser();
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{24}$/.test(id)) return fail(400, "Invalid id.");
  await connectDB();
  const b = await Batch().findOne({ _id: id, owner: me._id }).lean();
  if (!b) return fail(404, "Batch not found.");
  const users = await User().find({ _id: op({ $in: b.members }) }).select("name").lean();
  const rows = await Promise.all(
    b.assignments.map(async (a) => {
      const results = await TestResult().aggregate<{ _id: unknown; best: number; passed: boolean; attempts: number }>([
        { $match: { user: { $in: b.members }, kind: "exam", examId: a.examId, language: a.language, createdAt: { $gte: a.createdAt } } },
        { $group: { _id: "$user", best: { $max: { $ifNull: ["$netWpm", "$wpm"] } }, passed: { $max: { $ifNull: ["$passed", false] } }, attempts: { $sum: 1 } } },
      ]);
      const by = new Map(results.map((r) => [String(r._id), r]));
      return {
        assignment: { _id: String(a._id), title: a.title, examId: a.examId, language: a.language, dueAt: a.dueAt },
        students: users.map((u) => ({ name: u.name, best: by.get(String(u._id))?.best ?? null, passed: by.get(String(u._id))?.passed ?? false, attempts: by.get(String(u._id))?.attempts ?? 0 })),
      };
    }),
  );
  return ok({ batch: { name: b.name, code: b.code, members: users.length }, rows });
});
