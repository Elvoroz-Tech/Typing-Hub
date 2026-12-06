import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/** One visit (v2.10.0): pages in a row with no gap over 30 minutes. Kept 400 days. */
export interface VisitSessionDoc {
  _id: Types.ObjectId;
  sid: string;
  vid: string;
  userId?: Types.ObjectId | null;
  start: Date;
  end: Date;
  pages: number;
  entry: string;
  exit: string;
  /** The visitor's first visit ever. */
  isNew: boolean;
  source: string;
  sourceHost: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  country: string;
  city: string;
  device: string;
  browser: string;
  os: string;
  lang: string;
  screen: string;
  expiresAt: Date;
}

const VisitSessionSchema = new Schema<VisitSessionDoc>(
  {
    sid: { type: String, required: true, unique: true },
    vid: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, default: null },
    start: { type: Date, required: true, index: true },
    end: { type: Date, required: true, index: true },
    pages: { type: Number, default: 0 },
    entry: { type: String, default: "" },
    exit: { type: String, default: "" },
    isNew: { type: Boolean, default: false },
    source: { type: String, default: "Direct" },
    sourceHost: { type: String, default: "" },
    utmSource: { type: String, default: "" },
    utmMedium: { type: String, default: "" },
    utmCampaign: { type: String, default: "" },
    country: { type: String, default: "" },
    city: { type: String, default: "" },
    device: { type: String, default: "" },
    browser: { type: String, default: "" },
    os: { type: String, default: "" },
    lang: { type: String, default: "" },
    screen: { type: String, default: "" },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
VisitSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const VisitSession = () => getModel<VisitSessionDoc>(modelName("VisitSession"), VisitSessionSchema);
