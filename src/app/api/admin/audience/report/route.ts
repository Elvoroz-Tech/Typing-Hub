import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { readRange, visitorReport } from "@/lib/server/visitors";

/** Visitors report: ?days=1|7|30|90|365 or ?from&to (India days). KPIs + previous period, per day, pages, sources … */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  return ok(await visitorReport(readRange(req.nextUrl.searchParams)));
});
