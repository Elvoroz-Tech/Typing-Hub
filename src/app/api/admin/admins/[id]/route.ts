import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin, revokeAllSessions } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { Admin } from "@/models/Admin";

/**
 * Deactivate / reactivate another admin. Needs a fresh authenticator code. An admin can never deactivate themselves,
 * so at least one active admin always remains. Deactivating signs that admin out everywhere at once.
 */
export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const { active, code } = await readJson(req, z.object({ active: z.boolean(), code: z.string().trim().optional() }));
  if (id === String(me._id)) return fail(400, "You can't deactivate your own account.");
  await requireFreshCode(req, me._id, code, active ? "admin_reactivate" : "admin_deactivate");
  await connectDB();
  const target = await Admin().findByIdAndUpdate(id, { $set: { isActive: active, loginAttempts: 0, lockUntil: null } }, { new: true }).lean();
  if (!target) return fail(404, "Admin not found.");
  if (!active) await revokeAllSessions("admin", id);
  await audit(req, active ? "admin.reactivated" : "admin.deactivated", { id: me._id, kind: "admin" }, { admin: id, email: target.email });
  await notifyAdmins(active ? "Admin account reactivated" : "Admin account deactivated", [`Admin: ${adminLabel(target)}`, `By: ${adminLabel(me)}`]);
  return ok({ message: active ? "Admin reactivated." : "Admin deactivated and signed out everywhere." });
});
