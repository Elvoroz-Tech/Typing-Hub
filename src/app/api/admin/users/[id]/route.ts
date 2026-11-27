import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin, revokeAllSessions } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { User } from "@/models/User";

/** Block / unblock a user. Blocking signs them out everywhere. */
export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin(["Super Admin", "Admin"]);
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const { blocked, reason } = await readJson(req, z.object({ blocked: z.boolean(), reason: z.string().trim().max(200).optional() }));
  await connectDB();
  const u = await User().findByIdAndUpdate(id, { $set: { isBlocked: blocked } }, { new: true }).lean();
  if (!u) return fail(404, "User not found.");
  if (blocked) await revokeAllSessions("user", id);
  await audit(req, blocked ? "admin.user_blocked" : "admin.user_unblocked", { id: me._id, kind: "admin" }, { user: id, reason });
  return ok({ message: blocked ? "User blocked." : "User unblocked." });
});
