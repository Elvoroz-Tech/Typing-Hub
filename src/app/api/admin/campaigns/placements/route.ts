import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { adReport, ensureAdsSeeded, getPlacementConfigs } from "@/lib/server/ads";
import { AdCampaign } from "@/models/AdCampaign";
import { AD_PLACEMENTS } from "@/data/adPlacements";

/**
 * Every placement (src/data/adPlacements.ts) with its effective settings, which ads can show there (active ones
 * marked) and its last-30-days counts.
 */
export const GET = route(async () => {
  await requireAdmin();
  await ensureAdsSeeded();
  await connectDB();
  const [configs, docs, report] = await Promise.all([getPlacementConfigs(), AdCampaign().find({}).select("name status targeting").lean(), adReport(30)]);
  const stats = new Map(report.byPlacement.map((r) => [r.id, r]));
  const ads = docs.map((d) => ({ _id: String(d._id), name: d.name, status: d.status, placements: (d.targeting as { placements?: string[] } | undefined)?.placements || [] }));
  return ok({
    placements: AD_PLACEMENTS.map((p) => {
      const cfg = configs[p.id];
      const targeting = ads.filter((a) => (cfg.campaignIds.length ? cfg.campaignIds.includes(a._id) : a.placements.includes(p.id) || a.placements.includes("*")));
      return {
        ...p,
        config: cfg,
        ads: targeting.map((a) => ({ _id: a._id, name: a.name, status: a.status })),
        stats30: stats.get(p.id) || { impressions: 0, clicks: 0, skips: 0, completes: 0 },
      };
    }),
    allAds: ads.map((a) => ({ _id: a._id, name: a.name, status: a.status })),
  });
});
