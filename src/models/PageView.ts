import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/** One page opened (v2.10.0 visitor analytics), with the time spent on it when the visitor left. Kept 400 days. */
export interface PageViewDoc {
  _id: Types.ObjectId;
  vid: string;
  sid: string;
  userId?: Types.ObjectId | null;
  path: string;
  title: string;
  at: Date;
  durationMs: number;
  expiresAt: Date;
}

const PageViewSchema = new Schema<PageViewDoc>(
  {
    vid: { type: String, required: true, index: true },
    sid: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, default: null },
    path: { type: String, required: true },
    title: { type: String, default: "" },
    at: { type: Date, required: true, index: true },
    durationMs: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
PageViewSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
PageViewSchema.index({ path: 1, at: -1 });

export const PageView = () => getModel<PageViewDoc>(modelName("PageView"), PageViewSchema);
