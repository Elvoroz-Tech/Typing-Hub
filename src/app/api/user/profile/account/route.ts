import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser, checkPassword, revokeAllSessions, clearAuthCookies } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { User } from "@/models/User";

/**
 * Delete my account. Soft-delete now (sign-in disabled immediately); the
 * daily cleanup job permanently erases it and its results after 30 days.
 */
export const DELETE = route(async (req: NextRequest) => {
  const me = await requireUser();
  const { password, confirm } = await readJson(req, z.object({ password: z.string().max(128).optional(), confirm: z.literal("DELETE") }));
  await connectDB();
  const user = await User().findById(me._id).select("+password");
  if (!user) return fail(404, "Account not found.");
  const isGoogleOnly = !!user.socialLogins?.google?.id && !password;
  if (!isGoogleOnly && !(await checkPassword(password || "", user.password))) return fail(400, "Password is incorrect.");
  user.isDeleted = true;
  user.deletedAt = new Date();
  user.isActive = false;
  await user.save();
  await revokeAllSessions("user", String(user._id));
  await clearAuthCookies("user");
  await audit(req, "user.account_deleted", { id: user._id, kind: "user" });
  void confirm;
  return ok({ message: "Your account has been scheduled for deletion. Contact support within 30 days to restore it." });
});
