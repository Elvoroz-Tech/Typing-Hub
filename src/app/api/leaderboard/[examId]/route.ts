import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readQuery, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { LeaderboardEntry } from "@/models/LeaderboardEntry";
import { examById } from "@/data/exams";
import { TYPING_LANGS } from "@/lib/shared/languages";

const q = z.object({ language: z.enum(TYPING_LANGS).default("english"), limit: z.coerce.number().int().min(1).max(50).default(10) });

export const GET = route(async (req: NextRequest, ctx: { params: Promise<{ examId: string }> }) => {
  const { examId } = await ctx.params;
  const exam = examById(examId);
  if (!exam) return fail(404, "Unknown exam.");
  const { language, limit } = readQuery(req, q);
  await connectDB();
  const LB = LeaderboardEntry();
  const sort = { netWPM: -1 as const, wpm: -1 as const, accuracy: -1 as const };
  const top = await LB.find({ examId: exam.id, language }).sort(sort).limit(limit).select("displayName wpm netWPM accuracy passed achievedAt user").lean();
  const me = await getCurrentUser().catch(() => null);
  let mine: { rank: number; wpm: number; netWPM: number | null } | null = null;
  if (me) {
    const entry = await LB.findOne({ user: me._id, examId: exam.id, language }).lean();
    if (entry) {
      const score = entry.netWPM ?? entry.wpm;
      const better = await LB.countDocuments({ examId: exam.id, language, $or: [{ netWPM: op({ $gt: score }) }, { netWPM: null, wpm: op({ $gt: score }) }] });
      mine = { rank: better + 1, wpm: entry.wpm, netWPM: entry.netWPM ?? null };
    }
  }
  return ok({
    exam: { id: exam.id, name: exam.shortName },
    entries: top.map((t, i) => ({
      rank: i + 1,
      name: t.displayName,
      wpm: t.wpm,
      netWPM: t.netWPM,
      accuracy: t.accuracy,
      passed: t.passed,
      date: t.achievedAt,
      isMe: !!me && String(t.user) === String(me._id),
    })),
    mine,
  });
});
