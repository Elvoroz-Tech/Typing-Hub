import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { checkPassword, startSession } from "@/lib/server/auth";
import { consumeTotp } from "@/lib/server/adminSecurity";
import { audit } from "@/lib/server/audit";
import { emailSchema } from "@/lib/shared/validators";
import { Admin } from "@/models/Admin";

const schema = z.object({ email: emailSchema, password: z.string().min(1).max(128), totp: z.string().trim().regex(/^\d{6}$/).optional() });

export const POST = route(async (req: NextRequest) => {
  await enforce(LIMITS.adminLogin, clientIp(req));
  const { email, password, totp } = await readJson(req, schema);
  await enforce(LIMITS.adminLogin, `email:${email}`);
  await connectDB();
  const admin = await Admin().findOne({ email }).select("+password");
  if (admin?.lockUntil && admin.lockUntil > new Date()) return fail(423, "Account temporarily locked. Try again later.");
  const okPw = await checkPassword(password, admin?.password);
  if (!admin || !okPw || !admin.isActive) {
    if (admin) {
      admin.loginAttempts = (admin.loginAttempts || 0) + 1;
      if (admin.loginAttempts >= 5) {
        admin.lockUntil = new Date(Date.now() + 30 * 60 * 1000);
        admin.loginAttempts = 0;
      }
      await admin.save();
    }
    await audit(req, "admin.login_failed", { id: admin?._id, kind: admin ? "admin" : "anonymous" }, { email });
    return fail(401, "Incorrect email or password.");
  }
  if (admin.mfa?.enabled) {
    if (!totp) return fail(401, "Enter the 6-digit code from your authenticator app.", { code: "TOTP_REQUIRED" });
    // Each code works once (replay protection): a used code is refused until the next one appears.
    if (!(await consumeTotp(admin._id, totp))) {
      admin.loginAttempts = (admin.loginAttempts || 0) + 1;
      if (admin.loginAttempts >= 5) {
        admin.lockUntil = new Date(Date.now() + 30 * 60 * 1000);
        admin.loginAttempts = 0;
      }
      await admin.save();
      await audit(req, "admin.totp_failed", { id: admin._id, kind: "admin" });
      return fail(401, "That authenticator code is incorrect or was already used. Wait for the next code.", { code: "TOTP_INVALID" });
    }
  }
  admin.loginAttempts = 0;
  admin.lockUntil = null;
  admin.lastLogin = new Date();
  await admin.save();
  await startSession("admin", admin._id, req);
  await audit(req, "admin.login", { id: admin._id, kind: "admin" });
  return ok({ admin: { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role, mfa: !!admin.mfa?.enabled } });
});
