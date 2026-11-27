import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

export interface AdminInviteDoc {
  _id: Types.ObjectId;
  email: string;
  role: "Admin" | "Support" | "Read Only";
  tokenHash: string;
  invitedBy: Types.ObjectId;
  acceptedAt?: Date | null;
  revokedAt?: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

const AdminInviteSchema = new Schema<AdminInviteDoc>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ["Admin", "Support", "Read Only"], default: "Admin" },
    tokenHash: { type: String, required: true, unique: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, required: true },
    acceptedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const AdminInvite = () => getModel<AdminInviteDoc>("AdminInvite", AdminInviteSchema, "admin_invites");
