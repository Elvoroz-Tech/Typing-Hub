import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

export type AdminRole = "Super Admin" | "Admin" | "Support" | "Read Only";

export interface AdminDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password?: string;
  role: AdminRole;
  mfa: { enabled: boolean; methods: { totp: { enabled: boolean; secret?: string | null; pendingSecret?: string | null; lastStep?: number | null } } };
  loginAttempts: number;
  lockUntil?: Date | null;
  lastLogin?: Date | null;
  isActive: boolean;
  invitedBy?: Types.ObjectId | null;
  createdAt: Date;
}

const AdminSchema = new Schema<AdminDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    role: { type: String, enum: ["Super Admin", "Admin", "Support", "Read Only"], default: "Admin" },
    mfa: {
      enabled: { type: Boolean, default: false },
      methods: {
        totp: {
          enabled: { type: Boolean, default: false },
          secret: { type: String, select: false, default: null },
          pendingSecret: { type: String, select: false, default: null },
          // last accepted 30-second step: a code is accepted only once (replay protection, v2.7.0)
          lastStep: { type: Number, select: false, default: null },
        },
      },
    },
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLogin: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    invitedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

export const Admin = () => getModel<AdminDoc>(modelName("Admin"), AdminSchema);
