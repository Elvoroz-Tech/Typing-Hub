import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { verifyTotp, decryptSecret } from "@/lib/server/totp";
import { audit } from "@/lib/server/audit";
import { Admin } from "@/models/Admin";

export const POST = route(async (req: NextRequest) => {
  const a = await requireAdmin();
  const { code } = await readJson(req, z.object({ code: z.string().regex(/^\d{6}$/) }));
  await connectDB();
  const admin = await Admin().findById(a._id).select("+mfa.methods.totp.pendingSecret");
  const pending = admin?.mfa?.methods?.totp?.pendingSecret;
  const secret = pending ? decryptSecret(pending) : null;
  if (!admin || !secret || !verifyTotp(secret, code)) return fail(400, "That code didn't match. Check your phone's time and try again.");
  admin.mfa = { enabled: true, methods: { totp: { enabled: true, secret: pending, pendingSecret: null } } };
  await admin.save();
  await audit(req, "admin.mfa_enabled", { id: admin._id, kind: "admin" });
  return ok({ message: "Two-factor authentication is now on." });
});
