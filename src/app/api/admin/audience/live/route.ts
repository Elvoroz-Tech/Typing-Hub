import { route, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { liveVisitors } from "@/lib/server/visitors";

/** Visitors active in the last 5 minutes, with the page they are on. */
export const GET = route(async () => {
  await requireAdmin();
  return ok(await liveVisitors());
});
