import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { adReport } from "@/lib/server/ads";

/** Ad report: ?days=7|30|90|365 (default 30), optional ?ad=<id>. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const sp = req.nextUrl.searchParams;
  const days = [7, 30, 90, 365].includes(Number(sp.get("days"))) ? Number(sp.get("days")) : 30;
  return ok(await adReport(days, sp.get("ad") || undefined));
});
