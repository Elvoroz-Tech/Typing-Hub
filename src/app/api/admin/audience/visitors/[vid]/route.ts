import type { NextRequest } from "next/server";
import { route, ok, fail } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { visitorJourney } from "@/lib/server/visitors";

/** One visitor: profile, member account (if signed in), and every visit with its pages in order. */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ vid: string }> }) => {
  await requireAdmin();
  const { vid } = await ctx.params;
  if (!/^[a-zA-Z0-9_-]{16,40}$/.test(vid)) return fail(400, "Invalid visitor id");
  const j = await visitorJourney(vid);
  if (!j) return fail(404, "Visitor not found.");
  return ok(j);
});
