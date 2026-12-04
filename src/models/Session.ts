import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * One row per signed-in device. The refresh token itself is never stored —
 * only its SHA-256 hash — and it is rotated on every refresh. Reuse of an
 * already-rotated token revokes the whole family (stolen-token detection).
 */
export interface SessionDoc {
  _id: Types.ObjectId;
  subject: Types.ObjectId;
  kind: "user" | "admin";
  familyId: string;
  tokenHash: string;
  previousHashes: string[];
  userAgent?: string;
  ip?: string;
  revokedAt?: Date | null;
  /** Admin sessions: sensitive actions need no new 2FA code until this time (5 min after a correct one, v2.8.0). */
  stepUpUntil?: Date | null;
  lastUsedAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

const SessionSchema = new Schema<SessionDoc>(
  {
    subject: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ["user", "admin"], required: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    previousHashes: { type: [String], default: [], index: true },
    userAgent: { type: String, maxlength: 300 },
    ip: { type: String, maxlength: 64 },
    revokedAt: { type: Date, default: null },
    stepUpUntil: { type: Date, default: null },
    lastUsedAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Session = () => getModel<SessionDoc>("AuthSession", SessionSchema, "auth_sessions");
