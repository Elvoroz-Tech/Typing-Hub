import "server-only";
import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { env } from "./env";
import { paymentProvider } from "./billing";
import { getPricing, savePricing } from "./pricing";
import { Addon } from "@/models/Addon";
import { Coupon } from "@/models/Coupon";
import { Passage } from "@/models/Passage";
import { DEFAULT_ADDONS } from "@/lib/shared/perks";
import { MIN_PREMIUM_FOR_MOCK_PACK, PREMIUM_MOCKS, STARTER_CODES } from "@/data/premium-mocks";
import { features } from "@/config/site";

/**
 * Store set-up (v2.9.0): everything the paid side needs, created once and safely re-runnable.
 *   1. premium passages  — the starter Exam Mock Pack content (only missing ones are added)
 *   2. add-ons           — the default add-ons that don't exist yet (an admin's edits are never overwritten);
 *                          the Exam Mock Pack is only on sale while there are enough premium passages
 *   3. Razorpay plans    — monthly / yearly × INR / USD at the CURRENT prices, only where a plan id is missing
 *   4. starter codes     — LAUNCH20, TRY7, YEARLY15, created PAUSED (an admin switches them on); never gift codes
 * Nothing is deleted, no price is changed, no existing record is edited (except pausing an Exam Mock Pack that has
 * nothing to sell). Runs from Admin → Subscriptions → Store set-up (fresh 2FA code) or on the server with
 * `app typingyatra exec app node scripts/ops/store.mjs setup`.
 */

export const passageHash = (text: string) => createHash("sha256").update(text.normalize("NFC").replace(/\s+/g, " ").trim()).digest("hex");

export async function premiumPassageCount() {
  await connectDB();
  return Passage().countDocuments({ kind: "exam", status: "approved", premium: true });
}

export interface StoreStatus {
  paidPlansOn: boolean;
  provider: string;
  razorpayKeys: boolean;
  webhookSecret: boolean;
  usdRate: number;
  plans: { interval: string; inr: number; usd: number; inrPlan: string | null; usdPlan: string | null; usdError: string | null }[];
  addons: { key: string; name: string; priceInr: number; durationDays: number; active: boolean }[];
  premiumPassages: number;
  premiumNeeded: number;
  codes: { code: string; kind: string; active: boolean; redeemed: number; exists: boolean }[];
  ready: boolean;
  todo: string[];
}

export async function storeStatus(): Promise<StoreStatus> {
  await connectDB();
  const e = env();
  const pricing = await getPricing();
  const [addons, premium, codes] = await Promise.all([
    Addon().find().sort({ sortOrder: 1, name: 1 }).select("key name priceInr durationDays active").lean(),
    premiumPassageCount(),
    Coupon().find({ code: op({ $in: STARTER_CODES.map((c) => c.code) }) }).select("code kind active redeemed").lean(),
  ]);
  const razorpayKeys = !!(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET);
  const plans = pricing.plans.map((p) => ({
    interval: p.interval,
    inr: p.inr,
    usd: p.usd,
    inrPlan: p.razorpayPlanInr || null,
    usdPlan: p.razorpayPlanUsd || null,
    usdError: p.usdError || null,
  }));
  const todo: string[] = [];
  if (!features.paidPlans) todo.push("Paid plans are switched off (NEXT_PUBLIC_ENABLE_PAID_PLANS=false).");
  if (!razorpayKeys) todo.push("Razorpay keys are missing in .env (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).");
  if (plans.some((p) => !p.inrPlan)) todo.push("Some INR Razorpay plans are missing — run the set-up.");
  if (plans.some((p) => !p.usdPlan)) {
    todo.push(
      plans.some((p) => p.usdError)
        ? "USD plans were refused by Razorpay (international payments not enabled on the account?). Visitors outside India see \"not available yet\"."
        : "USD plans are missing — run the set-up.",
    );
  }
  if (premium < MIN_PREMIUM_FOR_MOCK_PACK) todo.push(`Only ${premium} premium passages (need ${MIN_PREMIUM_FOR_MOCK_PACK}+ for the Exam Mock Pack) — run the set-up.`);
  const missingAddons = DEFAULT_ADDONS.filter((d) => !addons.some((a) => a.key === d.key));
  if (missingAddons.length) todo.push(`Default add-ons missing: ${missingAddons.map((a) => a.name).join(", ")} — run the set-up.`);
  if (!e.RAZORPAY_WEBHOOK_SECRET) todo.push("Razorpay webhook secret not set (fine on staging; add it after go-live, reminder R7).");
  return {
    paidPlansOn: features.paidPlans,
    provider: paymentProvider(),
    razorpayKeys,
    webhookSecret: !!e.RAZORPAY_WEBHOOK_SECRET,
    usdRate: pricing.usdRate,
    plans,
    addons: addons.map((a) => ({ key: a.key, name: a.name, priceInr: a.priceInr, durationDays: a.durationDays, active: a.active })),
    premiumPassages: premium,
    premiumNeeded: MIN_PREMIUM_FOR_MOCK_PACK,
    codes: STARTER_CODES.map((s) => {
      const c = codes.find((x) => x.code === s.code);
      return { code: s.code, kind: s.kind, active: !!c?.active, redeemed: c?.redeemed || 0, exists: !!c };
    }),
    // ready to sell in India: switched on, keys, INR plans
    ready: features.paidPlans && razorpayKeys && plans.every((p) => !!p.inrPlan),
    todo,
  };
}

export interface SetupStep { step: string; result: "done" | "skipped" | "warning" | "failed"; detail: string }

export async function runStoreSetup(adminId: Types.ObjectId | string | null): Promise<{ steps: SetupStep[]; status: StoreStatus }> {
  await connectDB();
  const steps: SetupStep[] = [];
  const by = adminId ? new Types.ObjectId(String(adminId)) : null;

  // 1. premium passages
  try {
    let added = 0;
    for (const m of PREMIUM_MOCKS) {
      const text = m.text.normalize("NFC").replace(/\s+/g, " ").trim();
      const hash = passageHash(text);
      const r = await Passage().updateOne(
        { hash },
        { $setOnInsert: { kind: "exam", style: m.style, language: "english", title: m.title, text, status: "approved", source: "admin", premium: true, uses: 0, createdBy: by } },
        { upsert: true },
      );
      if (r.upsertedCount) added += 1;
    }
    steps.push({ step: "Premium passages", result: added ? "done" : "skipped", detail: added ? `${added} added (starter Exam Mock Pack set)` : "all starter passages already present" });
  } catch (err) {
    steps.push({ step: "Premium passages", result: "failed", detail: err instanceof Error ? err.message.slice(0, 200) : "error" });
  }
  const premium = await premiumPassageCount();
  const enough = premium >= MIN_PREMIUM_FOR_MOCK_PACK;

  // 2. add-ons
  try {
    const added: string[] = [];
    for (const a of DEFAULT_ADDONS) {
      const active = a.unlocks.includes("premium_mocks") ? enough : true;
      const { key, ...rest } = a;
      const r = await Addon().updateOne({ key }, { $setOnInsert: { ...rest, active } }, { upsert: true });
      if (r.upsertedCount) added.push(a.name + (active ? "" : " (paused)"));
    }
    let paused = "";
    if (!enough) {
      const r = await Addon().updateMany({ unlocks: "premium_mocks", active: true }, { $set: { active: false } });
      if (r.modifiedCount) paused = ` Exam Mock Pack paused: only ${premium} premium passages (need ${MIN_PREMIUM_FOR_MOCK_PACK}).`;
    }
    steps.push({
      step: "Add-ons",
      result: paused ? "warning" : added.length ? "done" : "skipped",
      detail: (added.length ? `added: ${added.join(", ")}.` : "all default add-ons already exist (your edits are kept).") + paused,
    });
  } catch (err) {
    steps.push({ step: "Add-ons", result: "failed", detail: err instanceof Error ? err.message.slice(0, 200) : "error" });
  }

  // 3. Razorpay plans at the current prices (only missing ones)
  try {
    const e = env();
    const pricing = await getPricing();
    const missing = pricing.plans.some((p) => !p.razorpayPlanInr || !p.razorpayPlanUsd);
    if (!(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET)) {
      steps.push({ step: "Razorpay plans", result: "warning", detail: "Razorpay keys are not set — no plans created." });
    } else if (!missing) {
      steps.push({ step: "Razorpay plans", result: "skipped", detail: pricing.plans.map((p) => `${p.interval}: ${p.razorpayPlanInr} / ${p.razorpayPlanUsd}`).join("; ") });
    } else {
      const m = pricing.plans.find((p) => p.interval === "monthly")!;
      const y = pricing.plans.find((p) => p.interval === "yearly")!;
      const { created, warnings } = await savePricing(by, { monthlyInr: m.inr, yearlyInr: y.inr, usdRate: pricing.usdRate, features: pricing.features });
      steps.push({
        step: "Razorpay plans",
        result: warnings.length ? "warning" : "done",
        detail: [created.length ? `created: ${created.join(", ")}` : "nothing new created", ...warnings].join(". "),
      });
    }
  } catch (err) {
    steps.push({ step: "Razorpay plans", result: "failed", detail: err instanceof Error ? err.message.slice(0, 240) : "error" });
  }

  // 4. starter codes (paused)
  try {
    const added: string[] = [];
    for (const s of STARTER_CODES) {
      const doc = {
        kind: s.kind,
        percentOff: "percentOff" in s ? s.percentOff : null,
        trialDays: "trialDays" in s ? s.trialDays : null,
        intervals: s.intervals,
        maxRedemptions: s.maxRedemptions,
        redeemed: 0,
        validFrom: null,
        validUntil: new Date(Date.now() + s.validDays * 86400000),
        active: false,
        note: s.note,
        createdBy: by,
        plans: [],
      };
      const r = await Coupon().updateOne({ code: s.code }, { $setOnInsert: doc }, { upsert: true });
      if (r.upsertedCount) added.push(s.code);
    }
    steps.push({
      step: "Starter codes",
      result: added.length ? "done" : "skipped",
      detail: added.length ? `created PAUSED: ${added.join(", ")} — switch on in Codes when you want to use them` : "already exist (not changed)",
    });
  } catch (err) {
    steps.push({ step: "Starter codes", result: "failed", detail: err instanceof Error ? err.message.slice(0, 200) : "error" });
  }

  return { steps, status: await storeStatus() };
}
