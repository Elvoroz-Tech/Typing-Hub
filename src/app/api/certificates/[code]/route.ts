import type { NextRequest } from "next/server";
import { route, ok, fail } from "@/lib/server/http";
import { lookupCertificate } from "@/lib/server/certLookup";

/** Public verification (no personal data beyond what is printed on the certificate). */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ code: string }> }) => {
  const { code } = await ctx.params;
  const c = await lookupCertificate(code);
  if (!c) return fail(404, "No certificate with this number.");
  return ok({ certificate: { code: c.code, name: c.name, kind: c.kind, examName: c.examName, language: c.language, netWpm: c.netWpm, accuracy: c.accuracy, durationSec: c.durationSec, passed: c.passed, issuedAt: c.issuedAt, status: c.status, signature: c.sig, algorithm: "Ed25519" } });
});
