import type { NextRequest } from "next/server";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser, checkPassword, hashPassword, revokeAllSessions } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { sendEmail, templates } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";
import { changePasswordSchema } from "@/lib/shared/validators";
import { User } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce(LIMITS.login, `pwchange:${me._id}`);
  const { currentPassword, newPassword } = await readJson(req, changePasswordSchema);
  await connectDB();
  const user = await User().findById(me._id).select("+password");
  if (!user || !(await checkPassword(currentPassword, user.password))) return fail(400, "Your current password is incorrect.");
  if (await checkPassword(newPassword, user.password)) return fail(400, "Choose a password different from your current one.");
  user.password = await hashPassword(newPassword);
  await user.save();
  await revokeAllSessions("user", String(user._id), me.sessionId);
  await sendEmail(user.email, templates.passwordChanged(user.name));
  await audit(req, "user.password_changed", { id: user._id, kind: "user" });
  return ok({ message: "Password changed. Other devices have been signed out." });
});
