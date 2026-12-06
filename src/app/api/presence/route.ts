import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { recordLeave, recordView } from "@/lib/server/visitors";
import { presenceSchema } from "@/lib/shared/visitors";

/**
 * Visitor analytics beacon (v2.10.0): `view` when a page opens (answers `{pv}`), `leave` with the time spent.
 * Bots are recognised and counted apart; admins' own browsing is skipped. Never fails the page: over the per-IP limit
 * or on any error it answers 200 with `counted:false`. Named /presence (not /track or /analytics) so privacy
 * blocklists don't silently drop real visitors.
 */
export const POST = route(async (req: NextRequest) => {
  const limit = await hit(LIMITS.presence, clientIp(req));
  if (!limit.allowed) return ok({ counted: false });
  const body = await readJson(req, presenceSchema);
  try {
    if (body.t === "leave") {
      await recordLeave(body);
      return ok({ counted: true });
    }
    const r = await recordView(req, body);
    return ok(r.counted ? { counted: true, pv: r.pv } : { counted: false, reason: r.reason });
  } catch (e) {
    console.error("[presence]", e);
    return ok({ counted: false });
  }
});
