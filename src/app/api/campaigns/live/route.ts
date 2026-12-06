import { route, ok } from "@/lib/server/http";
import { liveAdFeed } from "@/lib/server/ads";

/**
 * Public ad feed (v2.10.0): active ads + enabled placements + display settings. Cached 30 s per server process
 * (dropped as soon as an admin saves). The browser picks which ad to show (pages, device, caps — src/lib/shared/ads).
 * Named /api/campaigns (not /api/ads) so ad blockers don't break the admin panel that shares the word.
 */
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  try {
    const feed = await liveAdFeed();
    return ok({ ...feed }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } });
  } catch {
    // Ads must never break a page: no database → no ads.
    return ok({ enabled: false }, { headers: { "Cache-Control": "no-store" } });
  }
});
