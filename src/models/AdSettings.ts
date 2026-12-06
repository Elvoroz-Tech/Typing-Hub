import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import type { AdSettings } from "@/lib/shared/ads/schema";

/** Site-wide advertising settings (one document, key "main"). `seeded` = the starter ads were created once. */
export interface AdSettingsDoc {
  _id: Types.ObjectId;
  key: string;
  settings: AdSettings;
  seeded: boolean;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const AdSettingsSchema = new Schema<AdSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    settings: { type: Schema.Types.Mixed, default: {} },
    seeded: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

export const AdSettingsModel = () => getModel<AdSettingsDoc>(modelName("AdSettings"), AdSettingsSchema);
