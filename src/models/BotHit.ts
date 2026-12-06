import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Bot traffic kept OUT of the visitor numbers (v2.10.0): daily counts per bot name and page. Kept 180 days.
 * Only bots that run the page's JavaScript reach the counter — plain crawlers never do (Cloudflare sees those).
 */
export interface BotHitDoc {
  _id: Types.ObjectId;
  day: string;
  bot: string;
  path: string;
  hits: number;
  expiresAt: Date;
}

const BotHitSchema = new Schema<BotHitDoc>(
  {
    day: { type: String, required: true },
    bot: { type: String, required: true },
    path: { type: String, required: true },
    hits: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
BotHitSchema.index({ day: 1, bot: 1, path: 1 }, { unique: true });
BotHitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const BotHit = () => getModel<BotHitDoc>(modelName("BotHit"), BotHitSchema);
