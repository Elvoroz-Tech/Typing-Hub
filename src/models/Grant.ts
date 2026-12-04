import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";
import { CAPABILITIES, type Capability } from "@/lib/shared/perks";

/**
 * Access given to a member without (or besides) a subscription (v2.8.0): Pro or an add-on, for a period or for life.
 * Sources: admin grant, gift code, add-on purchase. A revoked or expired grant gives nothing. Ledger: never deleted.
 */
export interface GrantDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  kind: "pro" | "addon";
  addonKey?: string | null;
  /** What it unlocks, copied at creation so later add-on edits don't change old grants. Pro = ["pro","ad_free"]. */
  capabilities: (Capability | "pro")[];
  startsAt: Date;
  endsAt?: Date | null;
  source: "admin" | "gift" | "purchase";
  byAdmin?: Types.ObjectId | null;
  coupon?: Types.ObjectId | null;
  payment?: Types.ObjectId | null;
  batchId?: string | null;
  note?: string;
  revokedAt?: Date | null;
  revokedBy?: Types.ObjectId | null;
  createdAt: Date;
}

const GrantSchema = new Schema<GrantDoc>(
  {
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ["pro", "addon"], required: true },
    addonKey: { type: String, default: null },
    capabilities: { type: [String], enum: [...CAPABILITIES, "pro"], default: [] },
    startsAt: { type: Date, default: () => new Date() },
    endsAt: { type: Date, default: null },
    source: { type: String, enum: ["admin", "gift", "purchase"], required: true },
    byAdmin: { type: Schema.Types.ObjectId, default: null },
    coupon: { type: Schema.Types.ObjectId, default: null },
    payment: { type: Schema.Types.ObjectId, default: null, index: { unique: true, partialFilterExpression: { payment: { $type: "objectId" } } } },
    batchId: { type: String, default: null, index: true },
    note: { type: String, default: "", maxlength: 300 },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
GrantSchema.index({ user: 1, revokedAt: 1, endsAt: 1 });
GrantSchema.index({ createdAt: -1 });

export const Grant = () => getModel<GrantDoc>(modelName("Grant"), GrantSchema);
