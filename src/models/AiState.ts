import "server-only";
import { Schema } from "mongoose";
import { getModel } from "./_util";

/**
 * Shared AI state across serverless instances:
 *   kind "provider" — circuit-breaker state per provider (down until …)
 *   kind "cache"    — cached AI outputs keyed by a hash of feature + prompt
 *   kind "ban"      — an actor (user / IP) blocked from AI after abuse (lib/server/ai/guard.ts)
 *   kind "lock"     — "one AI call at a time" lock per actor
 *   kind "stat"     — daily abuse counters for the admin card
 * TTL on `expiresAt` cleans both automatically.
 */
export interface AiStateDoc {
  key: string;
  kind: "provider" | "cache" | "ban" | "lock" | "stat";
  /** provider: number of consecutive failures; cache: hit counter. */
  count: number;
  reason?: string;
  value?: unknown;
  source?: string;
  expiresAt: Date;
  updatedAt?: Date;
}

const AiStateSchema = new Schema<AiStateDoc>(
  {
    key: { type: String, required: true, unique: true },
    kind: { type: String, enum: ["provider", "cache", "ban", "lock", "stat"], required: true, index: true },
    count: { type: Number, default: 0 },
    reason: String,
    value: Schema.Types.Mixed,
    source: String,
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false, timestamps: { createdAt: false, updatedAt: true } },
);

export const AiState = () => getModel<AiStateDoc>("AiState", AiStateSchema, "ai_state");
