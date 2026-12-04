import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import { CAPABILITIES, type Capability } from "@/lib/shared/perks";

/** Admin-defined add-on (v2.8.0): a one-time purchase (or grant) that unlocks fixed abilities for N days. */
export interface AddonDoc {
  _id: Types.ObjectId;
  key: string;
  name: string;
  description: string;
  unlocks: Capability[];
  priceInr: number;
  /** 0 = lifetime */
  durationDays: number;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const AddonSchema = new Schema<AddonDoc>(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]{3,40}$/ },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: "", maxlength: 300 },
    unlocks: { type: [String], enum: CAPABILITIES, default: [] },
    priceInr: { type: Number, required: true, min: 10, max: 100000 },
    durationDays: { type: Number, default: 30, min: 0, max: 3650 },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 10 },
  },
  { timestamps: true, versionKey: false },
);

export const Addon = () => getModel<AddonDoc>(modelName("Addon"), AddonSchema);
