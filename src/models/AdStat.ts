import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Daily ad counters (v2.10.0): one document per day × ad × placement. Kept 400 days (TTL on `expiresAt`).
 * Only counts — no visitor ids, IPs or cookies are stored.
 */
export interface AdStatDoc {
  _id: Types.ObjectId;
  day: string; // YYYY-MM-DD (UTC)
  ad: Types.ObjectId;
  placement: string;
  impressions: number;
  clicks: number;
  skips: number;
  completes: number;
  expiresAt: Date;
}

const AdStatSchema = new Schema<AdStatDoc>(
  {
    day: { type: String, required: true },
    ad: { type: Schema.Types.ObjectId, required: true },
    placement: { type: String, required: true },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    skips: { type: Number, default: 0 },
    completes: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
AdStatSchema.index({ day: 1, ad: 1, placement: 1 }, { unique: true });
AdStatSchema.index({ ad: 1, day: 1 });
AdStatSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdStat = () => getModel<AdStatDoc>(modelName("AdStat"), AdStatSchema);
