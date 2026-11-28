/**
 * Site-wide identity + feature flags.
 *
 * EVERYTHING that shows the product's name must read `siteConfig.name`.
 * Renaming the site = change NEXT_PUBLIC_APP_NAME in .env and redeploy.
 * (NEXT_PUBLIC_* values are inlined at build time, so a rebuild is required.)
 *
 * The database collection names do NOT depend on the app name — see
 * DB_COLLECTION_PREFIX in src/lib/server/env.ts — so a rename never
 * "loses" existing users.
 */

const bool = (v: string | undefined, fallback = false): boolean => {
  if (v === undefined || v === "") return fallback;
  return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
};

const appName = (process.env.NEXT_PUBLIC_APP_NAME || "Typing Yatra").trim();

/** Official domain. Override with NEXT_PUBLIC_SITE_URL (e.g. http://localhost:3000 in local dev). */
export const OFFICIAL_DOMAIN = "typingyatra.online";
const rawUrl = (process.env.NEXT_PUBLIC_SITE_URL || `https://${OFFICIAL_DOMAIN}`).trim();
const siteUrl = rawUrl.replace(/\/+$/, "");

export const siteConfig = {
  name: appName,
  /** Short name used in tight spaces (PWA icon label, mobile header). */
  shortName: (process.env.NEXT_PUBLIC_APP_SHORT_NAME || appName).trim(),
  tagline:
    process.env.NEXT_PUBLIC_APP_TAGLINE ||
    "Free typing tests for Indian government exams, drills and typing games",
  description:
    process.env.NEXT_PUBLIC_APP_DESCRIPTION ||
    `${appName} is a free typing practice platform for SSC, RRB, High Court, CPCT, state clerk and other Indian government typing tests — real exam patterns, Hindi and English, finger guidance, drills and typing games.`,
  url: siteUrl,
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contact@typingyatra.online",
  /** Publisher / brand that owns the product (used in footer + JSON-LD). */
  publisher: {
    name: process.env.NEXT_PUBLIC_PUBLISHER_NAME || "Elvoroz",
    url: process.env.NEXT_PUBLIC_PUBLISHER_URL || "https://elvoroz.com",
    /** Parent-brand logos (public/brand). The site keeps its own name + logo. */
    logos: {
      mark: "/brand/elvoroz-mark.svg",
      markPng: "/brand/elvoroz-mark-192.png",
      wordmark: "/brand/elvoroz-logo-400.png",
      full: "/brand/elvoroz-tech-400.png",
    },
  },
  /** Sister product that receives natural (editorial) links + optional ads. */
  partner: {
    name: "Reforix",
    url: "https://reforix.org",
  },
  keywords: [
    "Typing Yatra",
    "typingyatra",
    "typing test",
    "government exam typing test",
    "SSC CHSL typing test",
    "SSC CGL DEST",
    "Hindi typing test",
    "CPCT typing",
    "High Court typing test",
    "RRB NTPC typing test",
    "typing practice",
    "typing games",
  ],
} as const;

/**
 * Feature flags. Defaults are the SAFE values for the free Vercel testing
 * deployment (everything commercial OFF). Turn them on in the VPS .env.
 */
export const features = {
  /** Reforix ad slots (15s/5s unskippable + skippable). */
  ads: bool(process.env.NEXT_PUBLIC_ENABLE_ADS, false),
  /** Stripe Pro plan, pricing page, upgrade buttons, Pro gating. */
  paidPlans: bool(process.env.NEXT_PUBLIC_ENABLE_PAID_PLANS, false),
  /** Google sign-in button (requires GOOGLE_CLIENT_ID/SECRET on the server). */
  googleLogin: bool(process.env.NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN, false),
  /** Coaching-institute mode (teachers, batches, assignments). VPS only — keep OFF on Vercel. */
  institutes: bool(process.env.NEXT_PUBLIC_ENABLE_INSTITUTES, false),
  /** Installable app + offline practice (service worker). Safe on every host. */
  pwa: bool(process.env.NEXT_PUBLIC_ENABLE_PWA, true),
  /** "Welcome to the Elvoroz family" door intro on page load. */
  brandIntro: bool(process.env.NEXT_PUBLIC_ENABLE_BRAND_INTRO, true),
} as const;

/** Minimum hours between two door intros for the same browser (decimals allowed, e.g. 0.5). */
export const brandIntroHours = (() => {
  const n = Number(process.env.NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS);
  return Number.isFinite(n) && n >= 0 ? n : 2;
})();

export const absoluteUrl = (path = "/"): string =>
  `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
