import { z } from "zod";

/**
 * Pricing rules shared by the server, the admin panel and the tests (v2.7.0).
 *
 * Admins enter only INR prices. The USD price is derived: INR ÷ rate, rounded to the nearest whole dollar, at least $1
 * (owner's rule: 95 INR = 1 USD). Visitors in India pay in INR, everyone else in USD — decided on the server from
 * Cloudflare's country header, never from the browser.
 */
export type Interval = "monthly" | "yearly";
export type Currency = "inr" | "usd";
export const INTERVALS: Interval[] = ["monthly", "yearly"];

export const DEFAULT_USD_RATE = 95;

export interface PlanPrice {
  interval: Interval;
  inr: number; // whole rupees
  usd: number; // whole dollars (derived)
}

export const DEFAULT_PRICES: Record<Interval, number> = { monthly: 149, yearly: 1199 };

/** Benefits shown on the Pro card. Only list what the code really delivers (see docs/12). */
export const DEFAULT_PRO_FEATURES = [
  "No ads anywhere on the site",
  "Everything in Free, forever",
  "Supports a free typing site for exam aspirants",
];
export const FREE_FEATURES = [
  "Unlimited typing tests and every exam preset",
  "Finger guide, drills, daily challenge and all games",
  "Progress tracking, streaks, leaderboards and certificates",
];

export function usdFromInr(inr: number, rate = DEFAULT_USD_RATE): number {
  if (!Number.isFinite(inr) || !Number.isFinite(rate) || rate <= 0) return 1;
  return Math.max(1, Math.round(inr / rate));
}

/** Percentage saved by paying yearly instead of 12 × monthly (0 when not cheaper). */
export function yearlySaving(monthlyInr: number, yearlyInr: number): number {
  const full = monthlyInr * 12;
  if (full <= 0 || yearlyInr >= full) return 0;
  return Math.round(((full - yearlyInr) / full) * 100);
}

/** Cloudflare's CF-IPCountry: "IN" → INR; anything else (incl. XX unknown, T1 Tor) → USD; no header (dev) → INR. */
export function currencyForCountry(country: string | null | undefined): Currency {
  const c = (country || "").trim().toUpperCase();
  if (!c) return "inr";
  return c === "IN" ? "inr" : "usd";
}

/** Smallest unit for Razorpay (paise / cents). */
export const toMinorUnits = (amount: number) => Math.round(amount * 100);

export const formatPrice = (amount: number, currency: Currency) =>
  currency === "inr" ? `₹${amount.toLocaleString("en-IN")}` : `$${amount.toLocaleString("en-US")}`;

/** What an admin may submit. Prices are whole rupees; the rate is INR per USD. */
export const pricingInputSchema = z
  .object({
    monthlyInr: z.coerce.number().int().min(10, "Monthly price must be at least ₹10").max(100000),
    yearlyInr: z.coerce.number().int().min(10, "Yearly price must be at least ₹10").max(1000000),
    usdRate: z.coerce.number().min(1).max(1000).default(DEFAULT_USD_RATE),
    features: z.array(z.string().trim().min(2).max(120)).min(1).max(10),
    // optional: the server asks for a code unless the admin confirmed one in this session in the last 5 minutes
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app").optional(),
  })
  .refine((v) => v.yearlyInr <= v.monthlyInr * 12, { message: "Yearly must not cost more than 12 monthly payments", path: ["yearlyInr"] });

/** Same test as server-side isPro, usable in the browser (no grace period: the server adds 3 days). */
export function subscriptionIsPro(s: { plan?: string; status?: string; currentPeriodEnd?: string | Date | null } | null | undefined): boolean {
  if (!s || s.plan !== "pro") return false;
  if (!["active", "trialing", "past_due"].includes(s.status || "")) return false;
  return !s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() > Date.now() - 3 * 86400000;
}
