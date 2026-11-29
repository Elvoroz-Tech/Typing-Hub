import type { NextRequest } from "next/server";
import { route, fail, clientIp } from "@/lib/server/http";
import { enforce } from "@/lib/server/rateLimit";
import { lookupCertificate } from "@/lib/server/certLookup";
import { certificatePdf } from "@/lib/server/certPdf";

export const runtime = "nodejs";

/** Download the certificate as a vector PDF (A4 landscape). Public, like the verify page. */
export const GET = route(async (req: NextRequest, ctx: { params: Promise<{ code: string }> }) => {
  await enforce({ name: "cert-pdf", limit: 30, windowSec: 10 * 60 }, clientIp(req));
  const { code } = await ctx.params;
  const c = await lookupCertificate(code);
  if (!c) return fail(404, "No certificate with this number.");
  if (c.status === "revoked") return fail(410, "This certificate has been revoked.");
  if (c.status === "tampered") return fail(409, "This certificate record failed its signature check. Please contact support.");
  const pdf = await certificatePdf(c);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="TypingYatra-Certificate-${c.code}.pdf"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
