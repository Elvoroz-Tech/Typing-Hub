import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { TestResult } from "@/models/TestResult";
import { Certificate } from "@/models/Certificate";
import { examById } from "@/data/exams";
import { certificateCode, CERT_COOLDOWN_DAYS } from "@/lib/server/certificates";

const body = z.object({ resultId: z.string().refine((v) => Types.ObjectId.isValid(v), "Invalid result id") });

/**
 * Issue a practice certificate for one of the user's own saved results.
 * Rules: exam result, PASS, official duration, taken in Real Exam Mode,
 * saved within the last 24 h, one certificate per exam per 30 days.
 */
export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce({ name: "cert-issue", limit: 5, windowSec: 60 * 60 }, String(me._id));
  const { resultId } = await readJson(req, body);
  await connectDB();
  const r = await TestResult().findOne({ _id: resultId, user: me._id }).lean();
  if (!r) return fail(404, "Result not found.");
  const exam = r.examId ? examById(r.examId) : null;
  if (r.kind !== "exam" || !exam) return fail(422, "Certificates are only for exam tests.");
  if (!r.passed || !r.mode?.startsWith("official") || !r.mode.endsWith("-real"))
    return fail(422, "A certificate needs a PASS at the full exam time in Real Exam Mode.");
  if (Date.now() - new Date(r.createdAt).getTime() > 24 * 3600_000) return fail(422, "This result is older than 24 hours.");
  const existing = await Certificate().findOne({ result: r._id }).lean();
  if (existing) return ok({ code: existing.code });
  const recent = await Certificate().findOne({ user: me._id, examId: exam.id, revoked: false, issuedAt: op({ $gte: new Date(Date.now() - CERT_COOLDOWN_DAYS * 86400_000) }) }).lean();
  if (recent) return ok({ code: recent.code, message: `You already have a certificate for ${exam.shortName} from the last ${CERT_COOLDOWN_DAYS} days.` });
  let code = certificateCode();
  for (let i = 0; i < 3 && (await Certificate().exists({ code })); i++) code = certificateCode();
  await Certificate().create({
    code,
    user: me._id,
    result: r._id,
    name: me.name.slice(0, 80),
    examId: exam.id,
    examName: exam.name,
    language: r.language,
    netWpm: r.netWpm ?? r.wpm,
    wpm: r.wpm,
    accuracy: r.accuracy,
    durationSec: r.durationSec,
  });
  return ok({ code }, { status: 201 });
});

/** My certificates. */
export const GET = route(async () => {
  const me = await requireUser();
  await connectDB();
  const items = await Certificate().find({ user: me._id }).sort({ issuedAt: -1 }).limit(50).select("code examName language netWpm accuracy issuedAt revoked").lean();
  return ok({ items: items.map((c) => ({ ...c, _id: String(c._id) })) });
});
