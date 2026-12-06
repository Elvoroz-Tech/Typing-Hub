import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { getAdSettings, recordAdEvents } from "@/lib/server/ads";
import { features } from "@/config/site";
import { trackSchema } from "@/lib/shared/ads/schema";

/**
 * Ad counters (v2.10.0): impressions, clicks, skips, watched-to-the-end. Batched by the browser (sendBeacon).
 * Only daily counts per ad and placement are stored — no visitor id, IP or cookie. Over the per-IP limit the events
 * are dropped silently (204-like answer) so a beacon never shows an error.
 */
export const POST = route(async (req: NextRequest) => {
  if (!features.ads) return ok({ recorded: 0 });
  const limit = await hit(LIMITS.adTrack, clientIp(req));
  if (!limit.allowed) return ok({ recorded: 0 });
  const { events } = await readJson(req, trackSchema);
  const settings = await getAdSettings();
  if (!settings.trackStats) return ok({ recorded: 0 });
  await recordAdEvents(events);
  return ok({ recorded: events.length });
});
