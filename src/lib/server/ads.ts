import "server-only";
import { Types } from "mongoose";
import { features, siteConfig } from "@/config/site";
import { connectDB, op } from "./db";
import { AdCampaign, type AdCampaignDoc } from "@/models/AdCampaign";
import { AdPlacement } from "@/models/AdPlacement";
import { AdSettingsModel } from "@/models/AdSettings";
import { AdStat } from "@/models/AdStat";
import { AD_PLACEMENTS, placementById } from "@/data/adPlacements";
import { STARTER_ADS } from "@/data/ads";
import {
  adCampaignSchema, adSettingsSchema, placementConfigSchema,
  type AdFeed, type AdSettings, type PlacementConfig, type PublicAd,
} from "@/lib/shared/ads/schema";

/**
 * Advertising on the server (v2.10.0): settings, placement configs, the public feed (cached 30 s per process and
 * dropped at once when an admin saves), counters and reports.
 */

const FEED_TTL_MS = 30_000;
const g = globalThis as unknown as { __adFeed?: { at: number; feed: AdFeed } };

export function invalidateAdFeed() {
  g.__adFeed = undefined;
}

export const defaultSource = () => siteConfig.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export async function getAdSettings(): Promise<AdSettings> {
  await connectDB();
  const doc = await AdSettingsModel().findOne({ key: "main" }).lean();
  const parsed = adSettingsSchema.safeParse(doc?.settings || {});
  return parsed.success ? parsed.data : adSettingsSchema.parse({});
}

export async function saveAdSettings(s: AdSettings, by: Types.ObjectId | string) {
  await connectDB();
  await AdSettingsModel().updateOne({ key: "main" }, { $set: { settings: s, updatedBy: by } }, { upsert: true });
  invalidateAdFeed();
}

/**
 * Create the starter ads (the former hard-coded Reforix ads) exactly once. Claimed atomically so two requests at the
 * same moment can't both create them.
 */
export async function ensureAdsSeeded(): Promise<void> {
  await connectDB();
  let claimed = false;
  try {
    const before = await AdSettingsModel()
      .findOneAndUpdate({ key: "main", seeded: op({ $ne: true }) }, { $set: { seeded: true }, $setOnInsert: { settings: {} } }, { upsert: true, new: false })
      .lean();
    claimed = !before || before.seeded !== true;
  } catch {
    claimed = false; // duplicate key = the document exists and is already seeded
  }
  if (!claimed) return;
  const existing = new Set((await AdCampaign().find({ seedKey: op({ $ne: null }) }).select("seedKey").lean()).map((d) => d.seedKey));
  const docs = STARTER_ADS.filter((s) => !existing.has(s.seedKey)).map((s) => ({ ...adCampaignSchema.parse(s.ad), seedKey: s.seedKey }));
  if (docs.length) await AdCampaign().insertMany(docs);
  invalidateAdFeed();
}

/** Every placement with its effective config (saved, or the defaults). */
export async function getPlacementConfigs(): Promise<Record<string, PlacementConfig & { saved: boolean }>> {
  await connectDB();
  const saved = new Map((await AdPlacement().find({}).lean()).map((d) => [d.placementId, d.config]));
  const out: Record<string, PlacementConfig & { saved: boolean }> = {};
  for (const p of AD_PLACEMENTS) {
    const s = saved.get(p.id);
    const parsed = s ? placementConfigSchema.safeParse(s) : null;
    out[p.id] = parsed?.success ? { ...parsed.data, saved: true } : { ...placementConfigSchema.parse({ ...p.defaults }), saved: false };
  }
  return out;
}

export async function savePlacementConfig(id: string, cfg: PlacementConfig, by: Types.ObjectId | string) {
  if (!placementById(id)) throw new Error("Unknown placement");
  await connectDB();
  await AdPlacement().updateOne({ placementId: id }, { $set: { config: cfg, updatedBy: by } }, { upsert: true });
  invalidateAdFeed();
}

export async function resetPlacementConfig(id: string) {
  await connectDB();
  await AdPlacement().deleteOne({ placementId: id });
  invalidateAdFeed();
}

/** Parse a stored ad with today's rules (older documents get new fields' defaults). */
export function normalizeAd(d: AdCampaignDoc) {
  const parsed = adCampaignSchema.safeParse({
    name: d.name, status: d.status, notes: d.notes, kind: d.kind, media: d.media, video: d.video, brand: d.brand, title: d.title,
    body: d.body, cta: d.cta, link: d.link, label: d.label, design: d.design, timing: d.timing, targeting: d.targeting,
    schedule: d.schedule, weight: d.weight, priority: d.priority, caps: d.caps,
  });
  return parsed.success ? parsed.data : null;
}

export function toPublicAd(d: AdCampaignDoc): PublicAd | null {
  const a = normalizeAd(d);
  if (!a) return null;
  return {
    _id: String(d._id), name: a.name, kind: a.kind, media: a.media, video: a.video, brand: a.brand, title: a.title, body: a.body,
    cta: a.cta, link: a.link, label: a.label, design: a.design, timing: a.timing, targeting: a.targeting,
    schedule: {
      startAt: a.schedule.startAt ? a.schedule.startAt.toISOString() : null,
      endAt: a.schedule.endAt ? a.schedule.endAt.toISOString() : null,
      days: a.schedule.days, hourFrom: a.schedule.hourFrom, hourTo: a.schedule.hourTo,
    },
    weight: a.weight, priority: a.priority,
    caps: { perVisitorPerDay: a.caps.perVisitorPerDay, minGapMinutes: a.caps.minGapMinutes },
  };
}

/** All-time (within the 400-day stats window) totals per ad. */
export async function adTotals(ids?: Types.ObjectId[]): Promise<Map<string, { impressions: number; clicks: number; skips: number; completes: number }>> {
  await connectDB();
  const match = ids ? { ad: op({ $in: ids }) } : {};
  const rows = await AdStat().aggregate<{ _id: Types.ObjectId; impressions: number; clicks: number; skips: number; completes: number }>([
    { $match: match },
    { $group: { _id: "$ad", impressions: { $sum: "$impressions" }, clicks: { $sum: "$clicks" }, skips: { $sum: "$skips" }, completes: { $sum: "$completes" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { impressions: r.impressions, clicks: r.clicks, skips: r.skips, completes: r.completes }]));
}

/** What the public site receives. Nothing (enabled:false) while ads are off in the build or in Settings. */
export async function liveAdFeed(): Promise<AdFeed> {
  if (!features.ads) return { enabled: false };
  if (g.__adFeed && Date.now() - g.__adFeed.at < FEED_TTL_MS) return g.__adFeed.feed;
  await ensureAdsSeeded();
  const settings = await getAdSettings();
  let feed: AdFeed;
  if (!settings.enabled) feed = { enabled: false };
  else {
    const now = new Date();
    const docs = await AdCampaign()
      .find({ status: "active" })
      .lean();
    const live = docs.filter((d) => {
      const end = d.schedule?.endAt ? new Date(d.schedule.endAt as unknown as string) : null;
      return !end || end > now;
    });
    const budgeted = live.filter((d) => (d.caps?.maxImpressions || 0) > 0 || (d.caps?.maxClicks || 0) > 0);
    const totals = budgeted.length ? await adTotals(budgeted.map((d) => d._id)) : new Map();
    const ads = live
      .filter((d) => {
        const t = totals.get(String(d._id));
        if (!t) return true;
        if (d.caps?.maxImpressions && t.impressions >= d.caps.maxImpressions) return false;
        if (d.caps?.maxClicks && t.clicks >= d.caps.maxClicks) return false;
        return true;
      })
      .map(toPublicAd)
      .filter((a): a is PublicAd => !!a);
    const all = await getPlacementConfigs();
    const placements: Record<string, PlacementConfig> = {};
    for (const [id, { saved: _saved, ...cfg }] of Object.entries(all)) if (cfg.enabled) placements[id] = cfg;
    feed = {
      enabled: true,
      settings: {
        label: settings.label, showToMembers: settings.showToMembers, maxInterstitialsPerHour: settings.maxInterstitialsPerHour,
        interstitialGapSeconds: settings.interstitialGapSeconds, hidePaths: settings.hidePaths, trackStats: settings.trackStats,
        utmSource: settings.utmSource || defaultSource(),
        maxPerPage: settings.maxPerPage, oncePerPage: settings.oncePerPage,
      },
      placements,
      ads,
    };
  }
  g.__adFeed = { at: Date.now(), feed };
  return feed;
}

const FIELD = { i: "impressions", c: "clicks", s: "skips", f: "completes" } as const;

/** Add tracked events to today's counters (one bulk write). Unknown placements are ignored. */
export async function recordAdEvents(events: { a: string; p: string; t: keyof typeof FIELD }[]) {
  const day = new Date().toISOString().slice(0, 10);
  const expiresAt = new Date(Date.now() + 400 * 86_400_000);
  const merged = new Map<string, { a: string; p: string; inc: Record<string, number> }>();
  for (const e of events) {
    if (!placementById(e.p) || !Types.ObjectId.isValid(e.a)) continue;
    const k = `${e.a}|${e.p}`;
    const m = merged.get(k) || { a: e.a, p: e.p, inc: {} };
    m.inc[FIELD[e.t]] = (m.inc[FIELD[e.t]] || 0) + 1;
    merged.set(k, m);
  }
  if (!merged.size) return;
  await connectDB();
  await AdStat().bulkWrite(
    [...merged.values()].map((m) => ({
      updateOne: {
        filter: { day, ad: new Types.ObjectId(m.a), placement: m.p },
        update: { $inc: m.inc, $setOnInsert: { expiresAt } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

/** Report for Admin → Advertising: totals, per day, per ad, per placement for the last N days. */
export async function adReport(days: number, adId?: string) {
  await connectDB();
  const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const match: Record<string, unknown> = { day: op({ $gte: from }) };
  if (adId && Types.ObjectId.isValid(adId)) match.ad = new Types.ObjectId(adId);
  const sum = { impressions: { $sum: "$impressions" }, clicks: { $sum: "$clicks" }, skips: { $sum: "$skips" }, completes: { $sum: "$completes" } };
  type Row = { _id: unknown; impressions: number; clicks: number; skips: number; completes: number };
  const [byDay, byAd, byPlacement] = await Promise.all([
    AdStat().aggregate<Row>([{ $match: match }, { $group: { _id: "$day", ...sum } }, { $sort: { _id: 1 } }]),
    AdStat().aggregate<Row>([{ $match: match }, { $group: { _id: "$ad", ...sum } }, { $sort: { impressions: -1 } }, { $limit: 200 }]),
    AdStat().aggregate<Row>([{ $match: match }, { $group: { _id: "$placement", ...sum } }, { $sort: { impressions: -1 } }]),
  ]);
  const names = new Map(
    (await AdCampaign().find({ _id: op({ $in: byAd.map((r) => r._id as Types.ObjectId) }) }).select("name status").lean()).map((d) => [String(d._id), d]),
  );
  const totals = byDay.reduce((t, r) => ({ impressions: t.impressions + r.impressions, clicks: t.clicks + r.clicks, skips: t.skips + r.skips, completes: t.completes + r.completes }), { impressions: 0, clicks: 0, skips: 0, completes: 0 });
  const dayMap = new Map(byDay.map((r) => [String(r._id), r]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const r = dayMap.get(d);
    return { day: d, impressions: r?.impressions || 0, clicks: r?.clicks || 0 };
  });
  return {
    days,
    totals,
    series,
    byAd: byAd.map((r) => ({ id: String(r._id), name: names.get(String(r._id))?.name || "(deleted ad)", status: names.get(String(r._id))?.status || "deleted", impressions: r.impressions, clicks: r.clicks, skips: r.skips, completes: r.completes })),
    byPlacement: byPlacement.map((r) => ({ id: String(r._id), label: placementById(String(r._id))?.label || String(r._id), impressions: r.impressions, clicks: r.clicks, skips: r.skips, completes: r.completes })),
  };
}
