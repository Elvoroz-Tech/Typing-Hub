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
import { certificateCode, certCategory, CERT_RULES } from "@/lib/server/certificates";
import { signCertificate } from "@/lib/server/certSign";

const body = z.object({ resultId: z.string().refine((v) => Types.ObjectId.isValid(v), "Invalid result id") }).strict();

/**
 * Issue a signed certificate for one of the user's own saved results.
 * Rules (server-side, using the stored result — never numbers sent by the browser):
 *  - signed in; the result belongs to the user and is less than 24 h old;
 *  - practice / exam / drill / daily test (not games), at least 60 s and 90% accuracy;
 *  - at most 5 new certificates a day; within 7 days, a new certificate for the same
 *    test type needs a higher speed than the last one (otherwise the existing one is returned).
 */
export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce({ name: "cert-issue", limit: 10, windowSec: 60 * 60 }, String(me._id));
  const { resultId } = await readJson(req, body);
  await connectDB();
  const r = await TestResult().findOne({ _id: resultId, user: me._id }).lean();
  if (!r) return fail(404, "Result not found.");
  if (!(CERT_RULES.kinds as readonly string[]).includes(r.kind)) return fail(422, "Certificates are for typing tests, exams, drills and the daily challenge — not games.");
  if (r.durationSec < CERT_RULES.minSeconds) return fail(422, `A certificate needs a test of at least ${CERT_RULES.minSeconds / 60} minute.`);
  if (r.accuracy < CERT_RULES.minAccuracy) return fail(422, `A certificate needs at least ${CERT_RULES.minAccuracy}% accuracy.`);
  if (Date.now() - new Date(r.createdAt).getTime() > CERT_RULES.maxAgeHours * 3600_000) return fail(422, "This result is older than 24 hours.");

  const existing = await Certificate().findOne({ result: r._id }).lean();
  if (existing) return ok({ code: existing.code });

  const exam = r.kind === "exam" && r.examId ? examById(r.examId) : null;
  const category = certCategory(r);
  const netWpm = Math.round((r.netWpm ?? r.wpm) * 10) / 10;

  const recent = await Certificate()
    .findOne({ user: me._id, category, revoked: false, issuedAt: op({ $gte: new Date(Date.now() - CERT_RULES.improveWindowDays * 86400_000) }) })
    .sort({ netWpm: -1 })
    .lean();
  if (recent && (recent.netWpm ?? 0) >= netWpm)
    return ok({ code: recent.code, message: `You already have a certificate for this test type from the last ${CERT_RULES.improveWindowDays} days at ${Math.round(recent.netWpm)} WPM. Beat that speed to earn a new one.` });

  const today = await Certificate().countDocuments({ user: me._id, issuedAt: op({ $gte: new Date(Date.now() - 86400_000) }) });
  if (today >= CERT_RULES.maxPerDay) return fail(429, `You can earn up to ${CERT_RULES.maxPerDay} certificates a day. Try again tomorrow.`);

  let code = certificateCode();
  for (let i = 0; i < 4 && (await Certificate().exists({ code })); i++) code = certificateCode();
  const doc = {
    code,
    name: me.name.trim().slice(0, 80),
    kind: r.kind,
    examName: exam?.name ?? "",
    language: r.language,
    netWpm,
    accuracy: Math.round(r.accuracy * 10) / 10,
    durationSec: Math.round(r.durationSec),
    passed: r.kind === "exam" ? !!r.passed : null,
    issuedAt: new Date(),
  };
  const sig = signCertificate(doc);
  await Certificate().create({ ...doc, user: me._id, result: r._id, examId: exam?.id ?? "", category, wpm: r.wpm, sig });
  return ok({ code }, { status: 201 });
});

/** My certificates. */
export const GET = route(async () => {
  const me = await requireUser();
  await connectDB();
  const items = await Certificate().find({ user: me._id }).sort({ issuedAt: -1 }).limit(50).select("code kind examName language netWpm accuracy durationSec issuedAt revoked").lean();
  return ok({ items: items.map((c) => ({ ...c, _id: String(c._id) })) });
});
