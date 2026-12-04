import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin, checkPassword } from "@/lib/server/auth";
import { consumeTotp, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { enforce } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { Admin } from "@/models/Admin";

export const POST = route(async (req: NextRequest) => {
  const a = await requireAdmin();
  const { password, code } = await readJson(req, z.object({ password: z.string().min(1).max(128), code: z.string().regex(/^\d{6}$/) }));
  await connectDB();
  await enforce({ name: "admin-stepup", limit: 10, windowSec: 15 * 60 }, String(a._id));
  const admin = await Admin().findById(a._id).select("+password");
  if (!admin || !(await checkPassword(password, admin.password)) || !(await consumeTotp(admin._id, code))) {
    await audit(req, "admin.stepup_failed", { id: a._id, kind: "admin" }, { action: "mfa_disable" });
    return fail(400, "Password or code is incorrect (each code works once — wait for the next one).");
  }
  admin.mfa = { enabled: false, methods: { totp: { enabled: false, secret: null, pendingSecret: null, lastStep: null } } };
  await admin.save();
  await audit(req, "admin.mfa_disabled", { id: admin._id, kind: "admin" });
  await notifyAdmins("Two-factor authentication turned OFF", [`Admin: ${adminLabel(admin)}`, "The panel stays locked for this admin until 2FA is set up again."]);
  return ok({ message: "Two-factor authentication turned off. Set it up again (new phone) to use the panel." });
});
