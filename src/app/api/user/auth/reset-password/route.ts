import type { NextRequest } from "next/server";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { consumeOtp } from "@/lib/server/otp";
import { hashPassword, revokeAllSessions } from "@/lib/server/auth";
import { sendEmail, templates } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";
import { resetPasswordSchema } from "@/lib/shared/validators";
import { User } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  const { email, otp, password } = await readJson(req, resetPasswordSchema);
  await enforce(LIMITS.otpVerify, clientIp(req));
  await connectDB();
  const user = await User().findOne({ email, isDeleted: false }).select("+passwordResetHash");
  if (!user) return fail(400, "That code is incorrect.", { code: "OTP_INVALID" });
  await consumeOtp(user, "reset", otp);
  user.password = await hashPassword(password);
  user.loginAttempts = 0;
  user.lockUntil = null;
  // Resetting via an emailed code also proves email ownership.
  user.emailVerified = true;
  await user.save();
  await revokeAllSessions("user", String(user._id));
  await sendEmail(user.email, templates.passwordChanged(user.name));
  await audit(req, "user.password_reset", { id: user._id, kind: "user" });
  return ok({ message: "Password updated. Please sign in with your new password." });
});
