import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Codes members can enter (v2.8.0):
 *   discount — % or ₹ off EVERY payment of a Pro subscription (the server creates a discounted Razorpay plan)
 *   trial    — N free days, then the normal Pro price starts (Razorpay subscription with a later start)
 *   gift     — Pro or an add-on for N days (or life), no payment at all
 * Batch = many single-use codes made at once (same settings, one batchId), e.g. for giveaways or institutes.
 */
export interface CouponDoc {
  _id: Types.ObjectId;
  code: string;
  kind: "discount" | "trial" | "gift";
  percentOff?: number | null;
  amountOffInr?: number | null;
  intervals: ("monthly" | "yearly")[];
  trialDays?: number | null;
  gift?: { kind: "pro" | "addon"; addonKey?: string | null; days: number } | null;
  /** 0 = unlimited */
  maxRedemptions: number;
  redeemed: number;
  validFrom?: Date | null;
  validUntil?: Date | null;
  active: boolean;
  batchId?: string | null;
  note?: string;
  createdBy?: Types.ObjectId | null;
  /** discounted Razorpay plans made for this coupon (by interval, currency, base price, rate) */
  plans: { interval: string; currency: string; baseInr: number; usdRate: number; amount: number; planId: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const CouponSchema = new Schema<CouponDoc>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9-]{4,32}$/ },
    kind: { type: String, enum: ["discount", "trial", "gift"], required: true, index: true },
    percentOff: { type: Number, default: null, min: 1, max: 90 },
    amountOffInr: { type: Number, default: null, min: 1 },
    intervals: { type: [String], enum: ["monthly", "yearly"], default: ["monthly", "yearly"] },
    trialDays: { type: Number, default: null, min: 1, max: 365 },
    gift: {
      type: new Schema({ kind: { type: String, enum: ["pro", "addon"] }, addonKey: String, days: Number }, { _id: false }),
      default: null,
    },
    maxRedemptions: { type: Number, default: 1, min: 0 },
    redeemed: { type: Number, default: 0 },
    validFrom: { type: Date, default: null },
    validUntil: { type: Date, default: null },
    active: { type: Boolean, default: true, index: true },
    batchId: { type: String, default: null, index: true },
    note: { type: String, default: "", maxlength: 200 },
    createdBy: { type: Schema.Types.ObjectId, default: null },
    plans: {
      type: [new Schema({ interval: String, currency: String, baseInr: Number, usdRate: Number, amount: Number, planId: String }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);
CouponSchema.index({ createdAt: -1 });

export const Coupon = () => getModel<CouponDoc>(modelName("Coupon"), CouponSchema);
