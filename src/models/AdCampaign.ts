import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import type { AdCampaignInput } from "@/lib/shared/ads/schema";

/**
 * One ad (v2.10.0). The whole editable shape is validated by `adCampaignSchema` (src/lib/shared/ads/schema.ts)
 * before it is saved, so the nested parts are stored as plain objects (Mixed) — one source of truth for the rules.
 */
export type AdCampaignDoc = AdCampaignInput & {
  _id: Types.ObjectId;
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
  /** Set when created by the starter set (the former hard-coded Reforix ads). */
  seedKey?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const AdCampaignSchema = new Schema<AdCampaignDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ["active", "paused", "draft"], default: "draft", index: true },
    notes: { type: String, default: "" },
    kind: { type: String, enum: ["image", "video", "text"], default: "image" },
    media: { type: Schema.Types.Mixed, default: {} },
    video: { type: Schema.Types.Mixed, default: {} },
    brand: { type: String, default: "" },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    cta: { type: String, default: "" },
    link: { type: Schema.Types.Mixed, default: {} },
    label: { type: String, default: "" },
    design: { type: Schema.Types.Mixed, default: {} },
    timing: { type: Schema.Types.Mixed, default: {} },
    targeting: { type: Schema.Types.Mixed, default: {} },
    schedule: { type: Schema.Types.Mixed, default: {} },
    weight: { type: Number, default: 10 },
    priority: { type: Number, default: 5 },
    caps: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: Schema.Types.ObjectId, default: null },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
    seedKey: { type: String, default: null },
  },
  { timestamps: true, versionKey: false, minimize: false },
);
AdCampaignSchema.index({ status: 1, updatedAt: -1 });

export const AdCampaign = () => getModel<AdCampaignDoc>(modelName("AdCampaign"), AdCampaignSchema);
