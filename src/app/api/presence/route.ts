import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp, assertSameOrigin } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { bumpCheck, recordLeave, recordView } from "@/lib/server/visitors";
import { presenceSchema, type PresenceInput, type VisitCheckKey } from "@/lib/shared/visitors";

/**
 * Visitor counter beacon (v2.11.0): `view` when a page opens (answers `{pv}`), `leave` with the time spent.
 * Sent by the inline script src/lib/client/visitScript.ts. Bots are recognised and counted apart; admins' own browsing is skipped.
 * Never fails the page: on any problem it answers 200 with `counted:false`.
 *
 * v2.11.0 — Counting check: every view beacon is counted by outcome (counted / bot / admin / ignored / off / limited /
 * invalid / foreign / error; noapp from leave beacons) in `VisitCheck`, so Admin → Visitors shows where page loads went instead of guessing.
 * Named /presence (not /track or /analytics) so privacy blocklists don't silently drop real visitors.
 */
export const POST = route(
  async (req: NextRequest) => {
    let body: PresenceInput;
    try {
      assertSameOrigin(req);
    } catch {
      await bumpCheck("foreign");
      return ok({ counted: false });
    }
    try {
      body = await readJson(req, presenceSchema);
    } catch {
      await bumpCheck("invalid");
      return ok({ counted: false });
    }
    const limit = await hit(LIMITS.presence, clientIp(req));
    if (!limit.allowed) {
      if (body.t === "view") await bumpCheck("limited");
      return ok({ counted: false });
    }
    try {
      if (body.t === "leave") {
        await recordLeave(body);
        return ok({ counted: true });
      }
      const r = await recordView(req, body);
      await bumpCheck(r.counted ? "counted" : (r.reason as VisitCheckKey));
      return ok(r.counted ? { counted: true, pv: r.pv } : { counted: false, reason: r.reason });
    } catch (e) {
      console.error("[presence]", e);
      if (body.t === "view") await bumpCheck("error");
      return ok({ counted: false });
    }
  },
  { skipOriginCheck: true },
);
