import { NextResponse, type NextRequest } from "next/server";
import { connectDB, op } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { safeEqual } from "@/lib/server/crypto";
import { User } from "@/models/User";
import { TestResult } from "@/models/TestResult";
import { LeaderboardEntry } from "@/models/LeaderboardEntry";
import { Session } from "@/models/Session";

/**
 * Daily maintenance (Vercel Cron → vercel.json; VPS → the scheduler container).
 * Permanently erases accounts soft-deleted more than 30 days ago, plus their data.
 * Protected by CRON_SECRET (Vercel sends it as "Authorization: Bearer <secret>").
 */
export async function GET(req: NextRequest) {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  await connectDB();
  const cutoff = new Date(Date.now() - 30 * 86400000);
  const doomed = await User().find({ isDeleted: true, deletedAt: op({ $lt: cutoff }) }).select("_id").limit(500).lean();
  const ids = doomed.map((d) => d._id);
  if (ids.length) {
    await Promise.all([
      TestResult().deleteMany({ user: op({ $in: ids }) }),
      LeaderboardEntry().deleteMany({ user: op({ $in: ids }) }),
      Session().deleteMany({ subject: op({ $in: ids }) }),
    ]);
    await User().deleteMany({ _id: op({ $in: ids }) });
  }
  return NextResponse.json({ success: true, purgedAccounts: ids.length, at: new Date().toISOString() });
}
