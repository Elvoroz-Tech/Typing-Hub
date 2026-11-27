import type { NextRequest } from "next/server";
import { route, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { Certificate } from "@/models/Certificate";

/** Public verification (no personal data beyond the name printed on the certificate). */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ code: string }> }) => {
  const { code } = await ctx.params;
  if (!/^TH-[2-9A-Z]{5}-[2-9A-Z]{5}$/.test(code)) return fail(400, "Invalid code.");
  await connectDB();
  const c = await Certificate().findOne({ code }).select("code name examName language netWpm wpm accuracy durationSec issuedAt revoked").lean();
  if (!c) return fail(404, "No certificate with this code.");
  return ok({ certificate: { ...c, _id: undefined } });
});
