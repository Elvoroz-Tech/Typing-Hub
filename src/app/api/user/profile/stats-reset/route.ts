import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { TestResult } from "@/models/TestResult";
import { LeaderboardEntry } from "@/models/LeaderboardEntry";
import { User, publicUser } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await readJson(req, z.object({ confirm: z.literal("RESET") }));
  await connectDB();
  await Promise.all([TestResult().deleteMany({ user: me._id }), LeaderboardEntry().deleteMany({ user: me._id })]);
  const u = await User().findByIdAndUpdate(
    me._id,
    {
      $set: {
        xp: 0, level: 1, points: 0, bestWPM: 0, bestAccuracy: 0, totalTests: 0, totalWords: 0, totalTime: 0,
        totalCharacters: 0, totalErrors: 0, achievements: [], problemKeys: {}, streak: { current: 0, longest: 0, lastDate: null },
      },
    },
    { new: true },
  ).lean();
  return ok({ message: "All statistics were reset.", user: publicUser(u!) });
});
