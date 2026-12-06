import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * One browser that has visited the site (v2.10.0 visitor analytics). Identified by a random id kept in the browser's
 * localStorage (`vid`) — no IP address is stored. Clearing site data or a private window = a new visitor.
 * Linked to a member account once that browser is signed in. Removed 400 days after the last visit.
 */
export interface VisitorDoc {
  _id: Types.ObjectId;
  vid: string;
  firstSeen: Date;
  lastSeen: Date;
  /** Visits (sessions: a new one after 30 min without activity). */
  visits: number;
  pageviews: number;
  totalTimeMs: number;
  userId?: Types.ObjectId | null;
  country: string;
  city: string;
  device: string;
  browser: string;
  os: string;
  lang: string;
  tz: string;
  screen: string;
  firstSource: string;
  firstSourceHost: string;
  firstLanding: string;
  lastPath: string;
  expiresAt: Date;
}

const VisitorSchema = new Schema<VisitorDoc>(
  {
    vid: { type: String, required: true, unique: true },
    firstSeen: { type: Date, required: true, index: true },
    lastSeen: { type: Date, required: true, index: true },
    visits: { type: Number, default: 0 },
    pageviews: { type: Number, default: 0 },
    totalTimeMs: { type: Number, default: 0 },
    userId: { type: Schema.Types.ObjectId, default: null, index: true },
    country: { type: String, default: "" },
    city: { type: String, default: "" },
    device: { type: String, default: "" },
    browser: { type: String, default: "" },
    os: { type: String, default: "" },
    lang: { type: String, default: "" },
    tz: { type: String, default: "" },
    screen: { type: String, default: "" },
    firstSource: { type: String, default: "" },
    firstSourceHost: { type: String, default: "" },
    firstLanding: { type: String, default: "" },
    lastPath: { type: String, default: "" },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
VisitorSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Visitor = () => getModel<VisitorDoc>(modelName("Visitor"), VisitorSchema);
