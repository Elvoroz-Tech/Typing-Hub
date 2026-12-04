import { z } from "zod";

/**
 * What paid access can unlock (v2.8.0). Add-ons are defined by admins, but each add-on can only unlock these fixed
 * abilities — every one of them is ENFORCED on the server (see where each is checked). Nothing that is free today
 * becomes paid.
 *
 *   ad_free        — no ad slots, no interstitials            (src/components/ads, user.perks.adFree)
 *   ai_boost       — 3 × personal AI limits per day/feature   (src/lib/server/ai/guard.ts)
 *   premium_mocks  — premium exam passages (admin marks a passage "premium" in Passages)  (/api/passages)
 *
 * Pro (subscription or a granted Pro) includes ad_free.
 */
export const CAPABILITIES = ["ad_free", "ai_boost", "premium_mocks"] as const;
export type Capability = (typeof CAPABILITIES)[number];

export const CAPABILITY_LABELS: Record<Capability, string> = {
  ad_free: "No ads",
  ai_boost: "3× AI coach limits",
  premium_mocks: "Premium exam mock passages",
};

export const AI_BOOST_FACTOR = 3;

/** Starting add-ons (created once; admins can edit, disable or add more in Admin → Subscriptions → Add-ons). */
export const DEFAULT_ADDONS: {
  key: string;
  name: string;
  description: string;
  unlocks: Capability[];
  priceInr: number;
  durationDays: number;
  sortOrder: number;
}[] = [
  {
    key: "exam-mock-pack",
    name: "Exam Mock Pack",
    description: "Extra exam-style passages for SSC, court, railway and state typing tests, added by our team. Valid 1 year.",
    unlocks: ["premium_mocks"],
    priceInr: 249,
    durationDays: 365,
    sortOrder: 1,
  },
  {
    key: "ai-coach-boost",
    name: "AI Coach Boost",
    description: "Three times the daily AI coaching, explanations and practice plans. Valid 30 days.",
    unlocks: ["ai_boost"],
    priceInr: 99,
    durationDays: 30,
    sortOrder: 2,
  },
  {
    key: "ad-free-pass",
    name: "Ad-free Pass",
    description: "No ads for 90 days with a single payment — no subscription.",
    unlocks: ["ad_free"],
    priceInr: 199,
    durationDays: 90,
    sortOrder: 3,
  },
];

export interface Perks {
  pro: boolean;
  proUntil: string | null;
  adFree: boolean;
  aiBoost: boolean;
  premiumMocks: boolean;
}
export const NO_PERKS: Perks = { pro: false, proUntil: null, adFree: false, aiBoost: false, premiumMocks: false };

/** Admin add-on form (create; edit uses the same without `key`). */
export const addonSchema = z.object({
  key: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, "Key: 3–40 lowercase letters, digits or dashes"),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).default(""),
  unlocks: z.array(z.enum(CAPABILITIES)).min(1, "Choose what it unlocks"),
  priceInr: z.number().int().min(10).max(100000),
  durationDays: z.number().int().min(0).max(3650),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(10),
  code: z.string().trim().optional(),
});
