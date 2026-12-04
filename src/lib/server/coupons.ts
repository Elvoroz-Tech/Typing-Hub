import "server-only";
import { randomInt } from "node:crypto";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { HttpError } from "./http";
import { createPlan, RazorpayError } from "./razorpay";
import { grantTo } from "./perks";
import { Coupon, type CouponDoc } from "@/models/Coupon";
import { Redemption } from "@/models/Redemption";
import { siteConfig } from "@/config/site";
import { toMinorUnits, usdFromInr, type Currency, type Interval } from "@/lib/shared/pricing";

/**
 * Coupons and gift codes (v2.8.0). See src/models/Coupon.ts for the three kinds.
 * Codes use an alphabet without look-alikes (no 0/O, 1/I/L) so they can be read out or typed from a printout.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function generateCode(prefix = "", length = 10) {
  let s = "";
  for (let i = 0; i < length; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  const body = s.match(/.{1,5}/g)!.join("-");
  return (prefix ? `${prefix.toUpperCase()}-${body}` : body).slice(0, 32);
}

export const normalizeCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

export function couponState(c: Pick<CouponDoc, "active" | "validFrom" | "validUntil" | "maxRedemptions" | "redeemed">, now = new Date()) {
  if (!c.active) return "disabled";
  if (c.validFrom && c.validFrom > now) return "scheduled";
  if (c.validUntil && c.validUntil < now) return "expired";
  if (c.maxRedemptions > 0 && c.redeemed >= c.maxRedemptions) return "used_up";
  return "active";
}

/**
 * Mongo filters for coupon states. NOTE: with sanitizeFilter on, `$expr` is not a logical operator, so its VALUE must be
 * marked trusted (`{ $expr: op({...}) }`) — wrapping the outer object is not enough (tests/admin-v28.test.ts runs these
 * through Mongoose's real sanitizer).
 */
export const notUsedUpFilter = () => ({ $or: [{ maxRedemptions: 0 }, { $expr: op({ $lt: ["$redeemed", "$maxRedemptions"] }) }] });
export const usedUpFilter = () => ({ maxRedemptions: op({ $gt: 0 }), $expr: op({ $gte: ["$redeemed", "$maxRedemptions"] }) });

export function couponStateFilter(state: "active" | "scheduled" | "expired" | "used_up" | "disabled", now = new Date()): Record<string, unknown> {
  switch (state) {
    case "disabled":
      return { active: false };
    case "scheduled":
      return { active: true, validFrom: op({ $gt: now }) };
    case "expired":
      return { active: true, validUntil: op({ $lt: now }) };
    case "used_up":
      return { active: true, ...usedUpFilter() };
    case "active":
      return {
        active: true,
        $and: [
          { $or: [{ validFrom: null }, { validFrom: op({ $lte: now }) }] },
          { $or: [{ validUntil: null }, { validUntil: op({ $gte: now }) }] },
          notUsedUpFilter(),
        ],
      };
  }
}

/** Find a usable code for this member, or explain why not (messages are shown to members). */
export async function findUsableCoupon(rawCode: string, userId: Types.ObjectId | string, purpose: "checkout" | "redeem", interval?: Interval) {
  const code = normalizeCode(rawCode);
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) throw new HttpError(400, "That code doesn't look right.");
  await connectDB();
  const c = await Coupon().findOne({ code }).lean();
  if (!c) throw new HttpError(404, "That code doesn't exist.");
  const state = couponState(c);
  if (state === "disabled") throw new HttpError(410, "That code is no longer valid.");
  if (state === "scheduled") throw new HttpError(409, "That code isn't valid yet.");
  if (state === "expired") throw new HttpError(410, "That code has expired.");
  if (state === "used_up") throw new HttpError(410, "That code has already been used.");
  const prior = await Redemption().findOne({ coupon: c._id, user: new Types.ObjectId(String(userId)) }).lean();
  if (prior?.status === "done") throw new HttpError(409, "You have already used this code.");
  if (purpose === "checkout") {
    if (c.kind === "gift") throw new HttpError(400, "This is a gift code — use “Redeem” instead.");
    if (interval && c.intervals.length && !c.intervals.includes(interval)) throw new HttpError(400, `This code is only for the ${c.intervals.join(" / ")} plan.`);
  }
  return c;
}

/** Discounted price (whole rupees), never below ₹10. */
export function discountedInr(baseInr: number, c: Pick<CouponDoc, "percentOff" | "amountOffInr">) {
  let v = baseInr;
  if (c.percentOff) v = Math.round(baseInr * (1 - c.percentOff / 100));
  else if (c.amountOffInr) v = baseInr - c.amountOffInr;
  return Math.max(10, Math.round(v));
}

/**
 * The Razorpay plan for this discount coupon at today's price, created once and cached on the coupon. If the base
 * price or the rate changes later, a new discounted plan is made automatically.
 */
export async function discountedPlanId(c: CouponDoc, interval: Interval, currency: Currency, baseInr: number, usdRate: number) {
  const hit = c.plans.find((p) => p.interval === interval && p.currency === currency && p.baseInr === baseInr && p.usdRate === usdRate);
  if (hit) return { planId: hit.planId, amount: hit.amount };
  const inr = discountedInr(baseInr, c);
  const amount = currency === "inr" ? inr : usdFromInr(inr, usdRate);
  let planId: string;
  try {
    const plan = await createPlan({
      interval,
      currency: currency === "inr" ? "INR" : "USD",
      amountMinor: toMinorUnits(amount),
      name: `${siteConfig.name} Pro (${interval}) – ${c.code}`,
      description: `Discount code ${c.code}`,
    });
    planId = plan.id;
  } catch (err) {
    console.error("[coupon] discounted plan failed", err instanceof RazorpayError ? err.description : err);
    throw new HttpError(503, currency === "usd" ? "Payments in US dollars aren't available yet." : "This code can't be used right now. Please try again later.");
  }
  await Coupon().updateOne({ _id: c._id }, { $push: { plans: { interval, currency, baseInr, usdRate, amount, planId } } });
  return { planId, amount };
}

/** Remember that a checkout uses this code (finished when the subscription becomes active). */
export async function notePendingRedemption(c: CouponDoc, userId: Types.ObjectId | string, subscriptionId: string) {
  await Redemption().updateOne(
    { coupon: c._id, user: new Types.ObjectId(String(userId)) },
    { $setOnInsert: { code: c.code, kind: c.kind, status: "pending", createdAt: new Date() }, $set: { razorpaySubscriptionId: subscriptionId } },
    { upsert: true },
  );
}

/** Called when Razorpay reports the subscription active / trialing: count the code once. */
export async function finishRedemptionForSubscription(subscriptionId: string) {
  await connectDB();
  const r = await Redemption().findOneAndUpdate(
    { razorpaySubscriptionId: subscriptionId, status: "pending" },
    { $set: { status: "done", doneAt: new Date() } },
    { new: true },
  ).lean();
  if (r) await Coupon().updateOne({ _id: r.coupon }, { $inc: { redeemed: 1 } });
}

/** Gift code → access right away. Atomic on the coupon's count so a single-use code can't be used twice. */
export async function redeemGift(rawCode: string, userId: Types.ObjectId) {
  const c = await findUsableCoupon(rawCode, userId, "redeem");
  if (c.kind !== "gift" || !c.gift) throw new HttpError(400, "This is a discount code — enter it when you upgrade to Pro.");
  const claimed = await Coupon().findOneAndUpdate(
    { _id: c._id, active: true, ...notUsedUpFilter() },
    { $inc: { redeemed: 1 } },
    { new: true },
  ).lean();
  if (!claimed) throw new HttpError(410, "That code has already been used.");
  try {
    await Redemption().create({ coupon: c._id, code: c.code, kind: "gift", user: userId, status: "done", doneAt: new Date() });
  } catch {
    await Coupon().updateOne({ _id: c._id }, { $inc: { redeemed: -1 } });
    throw new HttpError(409, "You have already used this code.");
  }
  const [g] = await grantTo([userId], { kind: c.gift.kind, addonKey: c.gift.addonKey || null, days: c.gift.days || null, source: "gift", coupon: c._id, note: `Gift code ${c.code}` });
  await Redemption().updateOne({ coupon: c._id, user: userId }, { $set: { grant: g?._id || null } });
  return { coupon: c, grant: g };
}
