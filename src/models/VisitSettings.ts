import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import type { VisitSettings } from "@/lib/shared/visitors";

/** Visitor-analytics settings (v2.10.0), one document with key "main". */
export interface VisitSettingsDoc {
  _id: Types.ObjectId;
  key: string;
  settings: VisitSettings;
  updatedBy?: Types.ObjectId | null;
}

const VisitSettingsSchema = new Schema<VisitSettingsDoc>(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    settings: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

export const VisitSettingsModel = () => getModel<VisitSettingsDoc>(modelName("VisitSettings"), VisitSettingsSchema);
