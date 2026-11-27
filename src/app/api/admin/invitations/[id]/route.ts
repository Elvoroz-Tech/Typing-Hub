import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { AdminInvite } from "@/models/AdminInvite";

export const DELETE = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin(["Super Admin"]);
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  await connectDB();
  await AdminInvite().updateOne({ _id: id, acceptedAt: null }, { $set: { revokedAt: new Date() } });
  await audit(req, "admin.invite_revoked", { id: me._id, kind: "admin" }, { invite: id });
  return ok({ message: "Invitation revoked." });
});
