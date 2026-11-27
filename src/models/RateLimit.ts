import "server-only";
import { Schema } from "mongoose";
import { getModel } from "./_util";

export interface RateLimitDoc {
  key: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<RateLimitDoc>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    // TTL index — Mongo deletes the window document automatically.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false },
);

export const RateLimit = () => getModel<RateLimitDoc>("RateLimitWindow", RateLimitSchema, "rate_limit_windows");
