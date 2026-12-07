import { siteConfig } from "@/config/site";
import type { AdCampaignInput } from "@/lib/shared/ads/schema";

/**
 * Starter ads (v2.10.0). Before v2.10.0 these three Reforix creatives were hard-coded. They are now created ONCE as
 * normal ads in the database (Admin → Advertising → Ads) the first time the advertising system is used, so the site
 * looks the same as before — and admins can edit, pause or delete them like any other ad. Deleting them is
 * permanent: they are never re-created (AdSettings.seeded).
 */
export interface StarterAd {
  seedKey: string;
  ad: Partial<AdCampaignInput> & Pick<AdCampaignInput, "name" | "title" | "body" | "cta">;
}

const reforixDesign = {
  layout: "beside",
  textPosition: "bottom-left",
  textAlign: "left",
  font: "display",
  titleColor: "#ffffff",
  titleSize: 22,
  titleWeight: 750,
  bodyColor: "#b9bfe3",
  bodySize: 14,
  textBg: "#0c0e1a",
  textBgOpacity: 0,
  textPadding: 0,
  cardBg: "#2a2f6b",
  cardBg2: "#0c0e1a",
  borderColor: "#2c3260",
  radius: 18,
  ctaBg: "#7c8cff",
  ctaColor: "#ffffff",
  ctaShape: "pill",
  mediaRatio: "auto",
  mediaFit: "cover",
  mediaFocus: "top",
  mediaSize: { mode: "auto", width: 0, height: 0, widthPct: 100, heightPct: 100, lockRatio: true, align: "center" },
} as const;

/** Real sizes of the starter images (v2.11.0 — used by "% of the real size"). */
const SIZES: Record<string, [number, number]> = { "/ads/reforix-home.webp": [1282, 882], "/ads/reforix-verified-card.webp": [522, 500] };

/** The placements the old hard-coded ads used. */
const OLD_PLACEMENTS = ["home.results", "exam.results", "exams.catalog", "games.hub", "exam.start", "game.start", "daily.start", "drill.start"];

const reforix = (seedKey: string, path: string, image: string, alt: string, title: string, body: string, cta: string): StarterAd => ({
  seedKey,
  ad: {
    name: `${siteConfig.partner.name} — ${title}`.slice(0, 80),
    status: "active",
    kind: "image",
    brand: siteConfig.partner.name,
    title,
    body,
    cta,
    media: { url: image, posterUrl: "", alt, width: SIZES[image]?.[0] || 0, height: SIZES[image]?.[1] || 0 },
    link: { url: `${siteConfig.partner.url}${path}`, newTab: true, utm: true, clickArea: "whole" },
    design: { ...reforixDesign, mediaSize: { ...reforixDesign.mediaSize } },
    targeting: { placements: OLD_PLACEMENTS, pagesInclude: [], pagesExclude: [], devices: [], audience: "everyone" },
    weight: 10,
    priority: 5,
  },
});

export const STARTER_ADS: StarterAd[] = [
  reforix(
    "reforix-verified-once", "/", "/ads/reforix-verified-card.webp", "Reforix verified relieving letter with a trust score of 82",
    "Your experience, verified once.",
    "Upload offer letters, relieving letters and payslips once. Reforix checks them and companies see the proof only when you say yes.",
    "Get verified free",
  ),
  reforix(
    "reforix-offer-check", "/check", "/ads/reforix-home.webp", "Reforix home page: For people affected by layoffs and the companies hiring them",
    "Got a job offer that feels too good?",
    "Reforix Check scans offer messages for common scam warning signs — free, no account needed.",
    "Check an offer",
  ),
  reforix(
    "reforix-layoff-kit", "/layoff-kit", "/ads/reforix-home.webp", "Reforix — verified careers after layoffs",
    "Laid off? Start with a 30-day plan.",
    "Calculators, a checklist and ready templates in the free Reforix Layoff Kit — then share verified experience with the companies hiring.",
    "Open the Layoff Kit",
  ),
];
