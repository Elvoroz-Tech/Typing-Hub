import { siteConfig } from "@/config/site";

/**
 * Reforix ad creatives (only rendered when NEXT_PUBLIC_ENABLE_ADS=true).
 * Copy reflects what reforix.org actually offers. Ad links carry
 * rel="sponsored" (Google's required marking for promotional links).
 */
export interface Creative {
  id: string;
  headline: string;
  body: string;
  cta: string;
  path: string;
  image: string;
  imageAlt: string;
}

export const REFORIX_CREATIVES: Creative[] = [
  {
    id: "verified-once",
    headline: "Your experience, verified once.",
    body: "Upload offer letters, relieving letters and payslips once. Reforix checks them and companies see the proof only when you say yes.",
    cta: "Get verified free",
    path: "/",
    image: "/ads/reforix-verified-card.webp",
    imageAlt: "Reforix verified relieving letter with a trust score of 82",
  },
  {
    id: "offer-check",
    headline: "Got a job offer that feels too good?",
    body: "Reforix Check scans offer messages for common scam warning signs — free, no account needed.",
    cta: "Check an offer",
    path: "/check",
    image: "/ads/reforix-home.webp",
    imageAlt: "Reforix home page: For people affected by layoffs and the companies hiring them",
  },
  {
    id: "layoff-kit",
    headline: "Laid off? Start with a 30-day plan.",
    body: "Calculators, a checklist and ready templates in the free Reforix Layoff Kit — then share verified experience with the companies hiring.",
    cta: "Open the Layoff Kit",
    path: "/layoff-kit",
    image: "/ads/reforix-home.webp",
    imageAlt: "Reforix — verified careers after layoffs",
  },
];

export const adHref = (c: Creative, placement: string) => {
  const src = siteConfig.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `${siteConfig.partner.url}${c.path}?utm_source=${src}&utm_medium=display&utm_campaign=${placement}&utm_content=${c.id}`;
};

/** Interstitial rules per placement. `skipAfter: null` = unskippable for the full duration. */
export const INTERSTITIALS = {
  "exam-start": { seconds: 15, skipAfter: null, capMinutes: 30 },
  "game-start": { seconds: 5, skipAfter: null, capMinutes: 15 },
  "daily-start": { seconds: 5, skipAfter: null, capMinutes: 60 },
  "drill-start": { seconds: 10, skipAfter: 5, capMinutes: 20 },
  "test-break": { seconds: 15, skipAfter: 5, capMinutes: 20 },
} as const;
export type InterstitialPlacement = keyof typeof INTERSTITIALS;
