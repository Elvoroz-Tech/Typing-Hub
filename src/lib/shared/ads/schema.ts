import { z } from "zod";

/**
 * Advertising system (v2.10.0) — shared by the admin panel, the API and the public site.
 *
 * An ad ("campaign") has a creative (image / video / text), a design (layout, text position, colours, sizes),
 * timing (seconds, skippable, skip after N s), targeting (placements, pages, devices, audience), a schedule
 * (dates, weekdays, hours) and caps (per visitor, total budget). Placements (src/data/adPlacements.ts) are the
 * places on the site where ads can appear; each placement has its own admin settings (on/off, how several ads are
 * combined, default timing, frequency cap, page filters).
 */

export const AD_STATUSES = ["active", "paused", "draft"] as const;
export const AD_KINDS = ["image", "video", "text"] as const;
export const AD_LAYOUTS = ["beside", "stacked", "overlay", "text-only"] as const;
export const TEXT_POSITIONS = ["top-left", "top", "top-right", "left", "center", "right", "bottom-left", "bottom", "bottom-right"] as const;
export const TEXT_ALIGNS = ["left", "center", "right"] as const;
export const MEDIA_RATIOS = ["auto", "16/9", "4/3", "1/1", "3/4", "9/16", "21/9", "3/1"] as const;
export const CTA_SHAPES = ["pill", "rounded", "square"] as const;
export const FONTS = ["display", "ui", "serif", "mono"] as const;
export const DEVICES = ["desktop", "tablet", "mobile"] as const;
export const AUDIENCES = ["everyone", "guests", "members"] as const;
/** How a placement chooses among the ads that may show there. */
export const ROTATIONS = ["weighted", "random", "sequence", "stack", "carousel"] as const;
export const DURATION_PRESETS = [3, 5, 10, 15, 20, 30, 45, 60] as const;
export const CLICK_AREAS = ["whole", "button"] as const;
/** Image / video size (v2.11.0): auto (fits the ad), fixed width × height in px, or a % of the file's real size. */
export const MEDIA_SIZE_MODES = ["auto", "fixed", "percent"] as const;

export type AdStatus = (typeof AD_STATUSES)[number];
export type AdKind = (typeof AD_KINDS)[number];
export type Rotation = (typeof ROTATIONS)[number];
export type Device = (typeof DEVICES)[number];

const color = z.string().trim().regex(/^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|)$/, "Use a colour like #1a2b3c");
/** https URL or a path on this site ("/ads/x.webp"). Never javascript:, data: or protocol-relative. */
export const safeUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https:\/\/[^\s"'<>]+$/i.test(v) || /^\/(?!\/)[^\s"'<>]*$/.test(v), "Use an https:// address or a path starting with /");
/** Page pattern: "/", "/exams", "/exams/*" (one level), "/exams/**" (everything below). */
export const pathPattern = z
  .string()
  .trim()
  .max(120)
  .regex(/^\/[\w\-./*[\]]*$/, "Page patterns start with / and may use * and **");
const patterns = z.array(pathPattern).max(50).default([]);

export const adDesignSchema = z.object({
  layout: z.enum(AD_LAYOUTS).default("beside"),
  textPosition: z.enum(TEXT_POSITIONS).default("bottom-left"),
  textAlign: z.enum(TEXT_ALIGNS).default("left"),
  font: z.enum(FONTS).default("display"),
  titleColor: color.default("#ffffff"),
  titleSize: z.number().int().min(10).max(56).default(22),
  titleWeight: z.number().int().min(300).max(900).default(750),
  bodyColor: color.default("#b9bfe3"),
  bodySize: z.number().int().min(10).max(28).default(14),
  textBg: color.default("#0c0e1a"),
  textBgOpacity: z.number().int().min(0).max(100).default(0),
  textPadding: z.number().int().min(0).max(48).default(0),
  cardBg: color.default("#2a2f6b"),
  cardBg2: color.default("#0c0e1a"),
  borderColor: color.default("#2c3260"),
  radius: z.number().int().min(0).max(40).default(18),
  ctaBg: color.default("#7c8cff"),
  ctaColor: color.default("#ffffff"),
  ctaShape: z.enum(CTA_SHAPES).default("pill"),
  mediaRatio: z.enum(MEDIA_RATIOS).default("auto"),
  mediaFit: z.enum(["cover", "contain"]).default("cover"),
  mediaFocus: z.enum(["top", "center", "bottom"]).default("center"),
  /**
   * v2.11.0 — how big the image / video is shown.
   *  - auto: fills its part of the ad (as before);
   *  - fixed: width × height in px (0 = automatic for that side, keeping the shape);
   *  - percent: a % of the file's real width / height (media.width / media.height, measured when it loads).
   * Never wider than the space on the visitor's screen (it shrinks, keeping the shape). The thumbnails of the sticky
   * bar and compact cards keep their small size.
   */
  mediaSize: z
    .object({
      mode: z.enum(MEDIA_SIZE_MODES).default("auto"),
      width: z.number().int().min(0).max(4000).default(0),
      height: z.number().int().min(0).max(4000).default(0),
      widthPct: z.number().int().min(1).max(400).default(100),
      heightPct: z.number().int().min(1).max(400).default(100),
      /** percent: height follows width (same %). fixed: typing one side fills the other from the real shape. */
      lockRatio: z.boolean().default(true),
      align: z.enum(TEXT_ALIGNS).default("center"),
    })
    .default({ mode: "auto", width: 0, height: 0, widthPct: 100, heightPct: 100, lockRatio: true, align: "center" }),
});
export type AdDesign = z.infer<typeof adDesignSchema>;

export const adTimingSchema = z.object({
  /** "placement" = use the placement's seconds/skip rules; "custom" = this ad's own. */
  mode: z.enum(["placement", "custom"]).default("placement"),
  seconds: z.number().int().min(1).max(120).default(5),
  skippable: z.boolean().default(true),
  /** Seconds before the skip button unlocks (only when skippable). */
  skipAfter: z.number().int().min(0).max(120).default(3),
  showCountdown: z.boolean().default(true),
});
export type AdTiming = z.infer<typeof adTimingSchema>;

export const adCampaignSchema = z.object({
  name: z.string().trim().min(1).max(80),
  status: z.enum(AD_STATUSES).default("draft"),
  notes: z.string().trim().max(300).default(""),
  kind: z.enum(AD_KINDS).default("image"),
  media: z
    .object({
      url: safeUrl.default(""),
      posterUrl: safeUrl.default(""),
      alt: z.string().trim().max(160).default(""),
      /** Real size of the file in px (v2.11.0, measured by the editor when it loads; 0 = not known yet). */
      width: z.number().int().min(0).max(20000).default(0),
      height: z.number().int().min(0).max(20000).default(0),
    })
    .default({ url: "", posterUrl: "", alt: "", width: 0, height: 0 }),
  video: z
    .object({
      autoplay: z.boolean().default(true),
      muted: z.boolean().default(true),
      loop: z.boolean().default(true),
      controls: z.boolean().default(false),
      /** Interstitials: the continue button waits until the video has played to the end. */
      mustFinish: z.boolean().default(false),
    })
    .default({ autoplay: true, muted: true, loop: true, controls: false, mustFinish: false }),
  brand: z.string().trim().max(40).default(""),
  title: z.string().trim().max(140).default(""),
  body: z.string().trim().max(500).default(""),
  cta: z.string().trim().max(40).default(""),
  link: z
    .object({
      url: safeUrl.default(""),
      newTab: z.boolean().default(true),
      utm: z.boolean().default(true),
      /** "whole" = a click anywhere on the ad opens the link; "button" = only the button does. */
      clickArea: z.enum(CLICK_AREAS).default("whole"),
    })
    .default({ url: "", newTab: true, utm: true, clickArea: "whole" }),
  /** Small label above the ad. Empty = the default from Advertising → Settings. */
  label: z.string().trim().max(30).default(""),
  design: adDesignSchema.default(adDesignSchema.parse({})),
  timing: adTimingSchema.default(adTimingSchema.parse({})),
  targeting: z
    .object({
      /** Placement ids; ["*"] = every placement. */
      placements: z.array(z.string().max(60)).max(100).default([]),
      pagesInclude: patterns,
      pagesExclude: patterns,
      devices: z.array(z.enum(DEVICES)).max(3).default([]),
      audience: z.enum(AUDIENCES).default("everyone"),
    })
    .default({ placements: [], pagesInclude: [], pagesExclude: [], devices: [], audience: "everyone" }),
  schedule: z
    .object({
      startAt: z.coerce.date().nullable().default(null),
      endAt: z.coerce.date().nullable().default(null),
      /** 0 = Sunday … 6 = Saturday; empty = every day. Visitor's local time. */
      days: z.array(z.number().int().min(0).max(6)).max(7).default([]),
      hourFrom: z.number().int().min(0).max(23).default(0),
      hourTo: z.number().int().min(1).max(24).default(24),
    })
    .default({ startAt: null, endAt: null, days: [], hourFrom: 0, hourTo: 24 }),
  /** Share among ads with the same priority (weighted rotation). */
  weight: z.number().int().min(1).max(100).default(10),
  /** Higher priority ads are chosen first; lower ones fill in when the higher ones are capped. */
  priority: z.number().int().min(0).max(10).default(5),
  caps: z
    .object({
      perVisitorPerDay: z.number().int().min(0).max(500).default(0),
      minGapMinutes: z.number().int().min(0).max(1440).default(0),
      maxImpressions: z.number().int().min(0).max(100_000_000).default(0),
      maxClicks: z.number().int().min(0).max(10_000_000).default(0),
    })
    .default({ perVisitorPerDay: 0, minGapMinutes: 0, maxImpressions: 0, maxClicks: 0 }),
});
export type AdCampaignInput = z.infer<typeof adCampaignSchema>;

export const placementConfigSchema = z.object({
  enabled: z.boolean(),
  rotation: z.enum(ROTATIONS).default("weighted"),
  /** stack / carousel: how many ads at once. */
  maxAds: z.number().int().min(1).max(6).default(1),
  carouselSeconds: z.number().int().min(2).max(120).default(8),
  /** Interstitial placements: default timing (an ad may override it). */
  seconds: z.number().int().min(1).max(120).default(5),
  skippable: z.boolean().default(true),
  skipAfter: z.number().int().min(0).max(120).default(3),
  /** Minimum minutes before this placement shows again to the same visitor (0 = every time). */
  capMinutes: z.number().int().min(0).max(10080).default(0),
  /** Banners / sticky / floating: visitor may close it (hidden for the rest of the visit). */
  closable: z.boolean().default(true),
  /** Seconds before a sticky / floating ad appears. */
  delaySeconds: z.number().int().min(0).max(600).default(0),
  pagesInclude: patterns,
  pagesExclude: patterns,
  /** Only these ads here (ids). Empty = every active ad that targets this placement. */
  campaignIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(100).default([]),
  align: z.enum(TEXT_ALIGNS).default("center"),
  maxWidth: z.number().int().min(200).max(1600).default(960),
});
export type PlacementConfig = z.infer<typeof placementConfigSchema>;

export const adSettingsSchema = z.object({
  /** Master switch at runtime (the build flag NEXT_PUBLIC_ENABLE_ADS must also be on). */
  enabled: z.boolean().default(true),
  label: z.string().trim().min(1).max(30).default("Sponsored"),
  /** Signed-in free members see ads (Pro / Ad-free members never do). */
  showToMembers: z.boolean().default(true),
  /** Across all interstitial placements, per visitor. 0 = no limit. */
  maxInterstitialsPerHour: z.number().int().min(0).max(60).default(4),
  /** Seconds between any two interstitials for one visitor. */
  interstitialGapSeconds: z.number().int().min(0).max(86400).default(60),
  /** Never show any ad on these pages. */
  hidePaths: patterns,
  trackStats: z.boolean().default(true),
  /** Add utm_source/utm_medium/utm_campaign/utm_content to ad links (each ad can turn it off). */
  utmSource: z.string().trim().max(60).regex(/^[\w-]*$/).default(""),
  /** v2.11.0 — at most this many ad slots filled on one page (0 = no limit). Higher on the page wins. */
  maxPerPage: z.number().int().min(0).max(20).default(4),
  /** v2.11.0 — the same ad is shown only once on a page (another ad, or nothing, fills the other slots). */
  oncePerPage: z.boolean().default(true),
});
export type AdSettings = z.infer<typeof adSettingsSchema>;

/** What the public feed sends for one ad (no internal notes). */
export interface PublicAd {
  _id: string;
  name: string;
  kind: AdKind;
  media: AdCampaignInput["media"];
  video: AdCampaignInput["video"];
  brand: string;
  title: string;
  body: string;
  cta: string;
  link: AdCampaignInput["link"];
  label: string;
  design: AdDesign;
  timing: AdTiming;
  targeting: AdCampaignInput["targeting"];
  schedule: { startAt: string | null; endAt: string | null; days: number[]; hourFrom: number; hourTo: number };
  weight: number;
  priority: number;
  caps: { perVisitorPerDay: number; minGapMinutes: number };
}

export interface AdFeed {
  enabled: boolean;
  settings?: Pick<AdSettings, "label" | "showToMembers" | "maxInterstitialsPerHour" | "interstitialGapSeconds" | "hidePaths" | "trackStats" | "utmSource" | "maxPerPage" | "oncePerPage">;
  placements?: Record<string, PlacementConfig>;
  ads?: PublicAd[];
}

/** Track events: i = impression, c = click, s = skipped, f = finished (watched to the end). */
export const trackSchema = z.object({
  events: z
    .array(z.object({ a: z.string().regex(/^[a-f0-9]{24}$/), p: z.string().max(60), t: z.enum(["i", "c", "s", "f"]) }))
    .min(1)
    .max(30),
});

export const DEFAULT_DESIGN: AdDesign = adDesignSchema.parse({});
