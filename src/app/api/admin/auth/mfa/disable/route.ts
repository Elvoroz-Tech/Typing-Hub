import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin, checkPassword } from "@/lib/server/auth";
import { verifyTotp, decryptSecret } from "@/lib/server/totp";
import { audit } from "@/lib/server/audit";
import { Admin } from "@/models/Admin";

export const POST = route(async (req: NextRequest) => {
  const a = await requireAdmin();
  const { password, code } = await readJson(req, z.object({ password: z.string().min(1).max(128), code: z.string().regex(/^\d{6}$/) }));
  await connectDB();
  const admin = await Admin().findById(a._id).select("+password +mfa.methods.totp.secret");
  const secret = admin?.mfa?.methods?.totp?.secret ? decryptSecret(admin.mfa.methods.totp.secret) : null;
  if (!admin || !(await checkPassword(password, admin.password)) || !secret || !verifyTotp(secret, code)) return fail(400, "Password or code is incorrect.");
  admin.mfa = { enabled: false, methods: { totp: { enabled: false, secret: null, pendingSecret: null } } };
  await admin.save();
  await audit(req, "admin.mfa_disabled", { id: admin._id, kind: "admin" });
  return ok({ message: "Two-factor authentication turned off." });
});
