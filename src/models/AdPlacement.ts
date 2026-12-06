import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import type { PlacementConfig } from "@/lib/shared/ads/schema";

/** Admin settings for one placement (v2.10.0). No document = the defaults in src/data/adPlacements.ts. */
export interface AdPlacementDoc {
  _id: Types.ObjectId;
  placementId: string;
  config: PlacementConfig;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const AdPlacementSchema = new Schema<AdPlacementDoc>(
  {
    placementId: { type: String, required: true, unique: true, maxlength: 60 },
    config: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

export const AdPlacement = () => getModel<AdPlacementDoc>(modelName("AdPlacement"), AdPlacementSchema);
