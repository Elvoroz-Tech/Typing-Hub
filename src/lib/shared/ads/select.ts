import { placementConfigSchema, type AdDesign, type Device, type PlacementConfig, type PublicAd, type Rotation } from "./schema";
import { placementById } from "@/data/adPlacements";

/**
 * Pure ad-selection logic (no browser APIs), shared by the public site and tests.
 */

/** "/exams/*" = one level below /exams, "/exams/**" = anything below (and /exams itself), "*" inside a segment. */
export function matchPath(pattern: string, path: string): boolean {
  const p = pattern.trim();
  if (!p) return false;
  if (p === "/**" || p === "**") return true;
  const clean = (s: string) => (s.length > 1 ? s.replace(/\/+$/, "") : s);
  const target = clean(path.split(/[?#]/)[0] || "/");
  let pat = clean(p);
  let rest = "";
  if (pat.endsWith("/**")) {
    pat = pat.slice(0, -3);
    rest = "(?:/.*)?";
  }
  const re = pat
    .split("**")
    .map((part) => part.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*"))
    .join(".*");
  return new RegExp(`^${re || ""}${rest}$`).test(target || "/");
}

export const matchAny = (patterns: string[] | undefined, path: string) => !!patterns?.some((p) => matchPath(p, path));

/** Include list empty = everywhere. Exclude wins. */
export function pageAllowed(include: string[] | undefined, exclude: string[] | undefined, path: string): boolean {
  if (matchAny(exclude, path)) return false;
  return !include?.length || matchAny(include, path);
}

export function deviceFor(width: number): Device {
  return width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}

export function placementConfig(id: string, saved?: PlacementConfig): PlacementConfig | null {
  const def = placementById(id);
  if (!def) return null;
  return saved || placementConfigSchema.parse({ ...def.defaults });
}

export interface PickContext {
  placement: string;
  path: string;
  device: Device;
  signedIn: boolean;
  now: Date;
  /** Impressions of each ad by this visitor in the last 24 h (timestamps, ms). */
  seen?: Record<string, number[]>;
}

/** Can this ad show here, now, for this visitor? */
export function adEligible(ad: PublicAd, cfg: PlacementConfig, ctx: PickContext): boolean {
  const t = ad.targeting;
  if (cfg.campaignIds.length) {
    if (!cfg.campaignIds.includes(ad._id)) return false;
  } else if (!t.placements.includes("*") && !t.placements.includes(ctx.placement)) return false;
  if (!pageAllowed(t.pagesInclude, t.pagesExclude, ctx.path)) return false;
  if (t.devices.length && !t.devices.includes(ctx.device)) return false;
  if (t.audience === "guests" && ctx.signedIn) return false;
  if (t.audience === "members" && !ctx.signedIn) return false;
  const s = ad.schedule;
  const now = ctx.now.getTime();
  if (s.startAt && new Date(s.startAt).getTime() > now) return false;
  if (s.endAt && new Date(s.endAt).getTime() <= now) return false;
  if (s.days.length && !s.days.includes(ctx.now.getDay())) return false;
  const h = ctx.now.getHours();
  if (s.hourFrom < s.hourTo ? h < s.hourFrom || h >= s.hourTo : h < s.hourFrom && h >= s.hourTo) return false;
  const seen = (ctx.seen?.[ad._id] || []).filter((x) => now - x < 86_400_000);
  if (ad.caps.perVisitorPerDay > 0 && seen.length >= ad.caps.perVisitorPerDay) return false;
  if (ad.caps.minGapMinutes > 0 && seen.length && now - Math.max(...seen) < ad.caps.minGapMinutes * 60_000) return false;
  if (ad.kind !== "text" && !ad.media.url) return false;
  return true;
}

function weightedOrder(ads: PublicAd[], rand: () => number): PublicAd[] {
  const pool = [...ads];
  const out: PublicAd[] = [];
  while (pool.length) {
    const total = pool.reduce((s, a) => s + Math.max(1, a.weight), 0);
    let r = rand() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= Math.max(1, pool[i].weight);
      if (r < 0) break;
    }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/**
 * Order the eligible ads for a placement. Highest priority first; inside a priority:
 * weighted → by weight, random → shuffled, sequence → round-robin from `seq`, stack/carousel → weighted.
 * The caller takes 1 (single) or cfg.maxAds (stack / carousel).
 */
export function orderAds(eligible: PublicAd[], rotation: Rotation, rand: () => number = Math.random, seq = 0): PublicAd[] {
  if (!eligible.length) return [];
  if (rotation === "sequence") {
    const sorted = [...eligible].sort((a, b) => b.priority - a.priority || a._id.localeCompare(b._id));
    const top = sorted.filter((a) => a.priority === sorted[0].priority);
    const k = ((seq % top.length) + top.length) % top.length;
    return [...top.slice(k), ...top.slice(0, k), ...sorted.slice(top.length)];
  }
  const tiers = [...new Set(eligible.map((a) => a.priority))].sort((a, b) => b - a);
  return tiers.flatMap((p) => {
    const tier = eligible.filter((a) => a.priority === p);
    if (rotation === "random") return weightedOrder(tier.map((a) => ({ ...a, weight: 1 })), rand).map((a) => tier.find((x) => x._id === a._id)!);
    return weightedOrder(tier, rand);
  });
}

export function pickAds(ads: PublicAd[], cfg: PlacementConfig, ctx: PickContext, rand: () => number = Math.random, seq = 0): PublicAd[] {
  if (!cfg.enabled || !pageAllowed(cfg.pagesInclude, cfg.pagesExclude, ctx.path)) return [];
  const ok = ads.filter((a) => adEligible(a, cfg, ctx));
  const ordered = orderAds(ok, cfg.rotation, rand, seq);
  const n = cfg.rotation === "stack" || cfg.rotation === "carousel" ? cfg.maxAds : 1;
  return ordered.slice(0, n);
}

/** Interstitial timing: the ad's own (mode "custom") or the placement's. */
export function resolveTiming(ad: PublicAd, cfg: PlacementConfig): { seconds: number; skipAfter: number | null; showCountdown: boolean } {
  if (ad.timing.mode === "custom") {
    return { seconds: ad.timing.seconds, skipAfter: ad.timing.skippable ? Math.min(ad.timing.skipAfter, ad.timing.seconds) : null, showCountdown: ad.timing.showCountdown };
  }
  return { seconds: cfg.seconds, skipAfter: cfg.skippable ? Math.min(cfg.skipAfter, cfg.seconds) : null, showCountdown: true };
}

/** Link with optional UTM tags (utm_source = site, utm_medium = display, utm_campaign = placement, utm_content = ad). */
export function adLink(ad: Pick<PublicAd, "_id" | "name" | "link">, placement: string, source: string): string {
  const url = ad.link.url;
  if (!url || !ad.link.utm) return url;
  try {
    const u = new URL(url, "https://x.invalid");
    if (!u.searchParams.has("utm_source")) u.searchParams.set("utm_source", source || "site");
    if (!u.searchParams.has("utm_medium")) u.searchParams.set("utm_medium", "display");
    if (!u.searchParams.has("utm_campaign")) u.searchParams.set("utm_campaign", placement);
    if (!u.searchParams.has("utm_content")) u.searchParams.set("utm_content", ad.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || ad._id);
    return u.origin === "https://x.invalid" ? `${u.pathname}${u.search}${u.hash}` : u.toString();
  } catch {
    return url;
  }
}

/**
 * v2.11.0 — the size an image / video is shown at, from the ad's "Image / video size" setting.
 * Returns null for "auto" (fills its part of the ad) or when a % is asked but the real size isn't known yet.
 * `natural` = the file's real size in px (stored with the ad, or measured in the browser).
 */
export function mediaDisplaySize(
  size: AdDesign["mediaSize"] | undefined,
  natural: { width: number; height: number },
): { w: number | null; h: number | null } | null {
  if (!size || size.mode === "auto") return null;
  const nw = natural.width > 0 ? natural.width : 0;
  const nh = natural.height > 0 ? natural.height : 0;
  if (size.mode === "percent") {
    if (!nw || !nh) return null;
    const hp = size.lockRatio ? size.widthPct : size.heightPct;
    return { w: Math.max(1, Math.round((nw * size.widthPct) / 100)), h: Math.max(1, Math.round((nh * hp) / 100)) };
  }
  let w = size.width > 0 ? size.width : null;
  let h = size.height > 0 ? size.height : null;
  if (!w && !h) return null;
  if (size.lockRatio && nw && nh) {
    if (w && !h) h = Math.max(1, Math.round((w * nh) / nw));
    else if (h && !w) w = Math.max(1, Math.round((h * nw) / nh));
  }
  return { w, h };
}
