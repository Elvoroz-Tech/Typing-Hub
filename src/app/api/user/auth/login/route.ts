import type { NextRequest } from "next/server";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { checkPassword, startSession } from "@/lib/server/auth";
import { issueOtp } from "@/lib/server/otp";
import { audit } from "@/lib/server/audit";
import { loginSchema } from "@/lib/shared/validators";
import { User, publicUser } from "@/models/User";

const GENERIC = "Incorrect email or password.";

export const POST = route(async (req: NextRequest) => {
  const ip = clientIp(req);
  await enforce(LIMITS.login, ip);
  const { email, password } = await readJson(req, loginSchema);
  await enforce(LIMITS.loginEmail, `email:${email}`);
  await connectDB();

  const user = await User().findOne({ email, isDeleted: false }).select("+password");
  if (user?.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    return fail(423, `Too many failed attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"} or reset your password.`);
  }

  const valid = await checkPassword(password, user?.password);
  if (!user || !valid) {
    if (user) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      if (user.loginAttempts >= env().MAX_LOGIN_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + env().LOCK_TIME_MIN * 60 * 1000);
        user.loginAttempts = 0;
        await audit(req, "user.locked", { id: user._id, kind: "user" });
      }
      await user.save();
    }
    await audit(req, "user.login_failed", { id: user?._id, kind: user ? "user" : "anonymous" }, { email });
    return fail(401, GENERIC);
  }

  if (user.isBlocked || !user.isActive) return fail(403, "This account is disabled. Contact support.");

  if (!user.emailVerified) {
    await issueOtp(user, "verify");
    return fail(403, "Please verify your email first — we just sent you a new code.", { code: "EMAIL_NOT_VERIFIED", email });
  }

  user.loginAttempts = 0;
  user.lockUntil = null;
  user.lastLogin = new Date();
  await user.save();
  await startSession("user", user._id, req);
  await audit(req, "user.login", { id: user._id, kind: "user" });
  return ok({ message: `Welcome back, ${user.name.split(" ")[0]}!`, user: publicUser(user.toObject()) });
});
