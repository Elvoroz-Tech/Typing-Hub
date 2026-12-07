import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Counting check (v2.11.0): what happened to every visitor-counter beacon, per India day and outcome
 * (counted, bot, admin, ignored, off, limited, invalid, foreign, error, noapp — see VISIT_CHECKS in
 * src/lib/shared/visitors.ts). Lets Admin → Visitors explain differences with Cloudflare. Kept 180 days.
 */
export interface VisitCheckDoc {
  _id: Types.ObjectId;
  day: string;
  key: string;
  n: number;
  expiresAt: Date;
}

const VisitCheckSchema = new Schema<VisitCheckDoc>(
  {
    day: { type: String, required: true },
    key: { type: String, required: true },
    n: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
VisitCheckSchema.index({ day: 1, key: 1 }, { unique: true });
VisitCheckSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const VisitCheck = () => getModel<VisitCheckDoc>(modelName("VisitCheck"), VisitCheckSchema);
