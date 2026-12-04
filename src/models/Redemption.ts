import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * One member using one code (v2.8.0). Unique per (coupon, user): a member can use a code once.
 * Discount / trial codes are "pending" at checkout and "done" once Razorpay reports the subscription active (only
 * then does the coupon's `redeemed` count go up); gift codes are "done" at once.
 */
export interface RedemptionDoc {
  _id: Types.ObjectId;
  coupon: Types.ObjectId;
  code: string;
  kind: "discount" | "trial" | "gift";
  user: Types.ObjectId;
  status: "pending" | "done";
  razorpaySubscriptionId?: string | null;
  grant?: Types.ObjectId | null;
  createdAt: Date;
  doneAt?: Date | null;
}

const RedemptionSchema = new Schema<RedemptionDoc>(
  {
    coupon: { type: Schema.Types.ObjectId, required: true },
    code: { type: String, required: true },
    kind: { type: String, enum: ["discount", "trial", "gift"], required: true },
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    status: { type: String, enum: ["pending", "done"], default: "pending" },
    razorpaySubscriptionId: { type: String, default: null, index: true },
    grant: { type: Schema.Types.ObjectId, default: null },
    doneAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
RedemptionSchema.index({ coupon: 1, user: 1 }, { unique: true });
RedemptionSchema.index({ coupon: 1, createdAt: -1 });

export const Redemption = () => getModel<RedemptionDoc>(modelName("Redemption"), RedemptionSchema);
