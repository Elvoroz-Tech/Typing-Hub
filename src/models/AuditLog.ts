import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/** Security-relevant events (logins, lockouts, admin actions). Auto-expires after 180 days. */
export interface AuditLogDoc {
  actorId?: Types.ObjectId | null;
  actorKind: "user" | "admin" | "system" | "anonymous";
  action: string;
  ip?: string;
  userAgent?: string;
  meta?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    actorId: { type: Schema.Types.ObjectId, default: null, index: true },
    actorKind: { type: String, enum: ["user", "admin", "system", "anonymous"], required: true },
    action: { type: String, required: true, index: true },
    ip: String,
    userAgent: { type: String, maxlength: 300 },
    meta: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: () => new Date(), index: { expires: 60 * 60 * 24 * 180 } },
  },
  { versionKey: false },
);

export const AuditLog = () => getModel<AuditLogDoc>("SecurityAuditLog", AuditLogSchema, "security_audit_logs");
