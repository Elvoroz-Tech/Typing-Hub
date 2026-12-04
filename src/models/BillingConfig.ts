import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Admin-managed pricing (v2.7.0). One document, key "main".
 * Razorpay plans cannot be edited, so every price change creates NEW plans; the ids live here. Existing subscribers
 * stay on the plan (and price) they signed up for. `history` keeps every earlier price for the record.
 */
export interface BillingPlanDoc {
  interval: "monthly" | "yearly";
  inr: number;
  usd: number;
  razorpayPlanInr?: string | null;
  razorpayPlanUsd?: string | null;
  /** Why the USD plan could not be created (e.g. international payments off) — shown to admins only. */
  usdError?: string | null;
}

export interface BillingConfigDoc {
  key: "main";
  usdRate: number;
  plans: BillingPlanDoc[];
  features: string[];
  updatedBy?: Types.ObjectId | null;
  updatedAt?: Date;
  history: { at: Date; by?: Types.ObjectId | null; interval: string; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null }[];
}

const PlanSchema = new Schema<BillingPlanDoc>(
  {
    interval: { type: String, enum: ["monthly", "yearly"], required: true },
    inr: { type: Number, required: true },
    usd: { type: Number, required: true },
    razorpayPlanInr: { type: String, default: null },
    razorpayPlanUsd: { type: String, default: null },
    usdError: { type: String, default: null, maxlength: 300 },
  },
  { _id: false },
);

const BillingConfigSchema = new Schema<BillingConfigDoc>(
  {
    key: { type: String, enum: ["main"], default: "main", unique: true },
    usdRate: { type: Number, default: 95 },
    plans: { type: [PlanSchema], default: [] },
    features: { type: [String], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
    history: {
      type: [
        new Schema(
          { at: Date, by: Schema.Types.ObjectId, interval: String, inr: Number, usd: Number, razorpayPlanInr: String, razorpayPlanUsd: String },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

export const BillingConfig = () => getModel<BillingConfigDoc>(modelName("BillingConfig"), BillingConfigSchema);
