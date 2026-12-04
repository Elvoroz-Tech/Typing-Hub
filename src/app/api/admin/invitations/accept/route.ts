import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { enforce } from "@/lib/server/rateLimit";
import { sha256 } from "@/lib/server/crypto";
import { hashPassword } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { notifyAdmins } from "@/lib/server/adminSecurity";
import { nameSchema } from "@/lib/shared/validators";
import { AdminInvite } from "@/models/AdminInvite";
import { Admin } from "@/models/Admin";

const schema = z.object({ token: z.string().min(20).max(200), name: nameSchema, password: z.string().min(12, "Admin passwords must be at least 12 characters").max(128) });

export const POST = route(async (req: NextRequest) => {
  await enforce({ name: "invite-accept", limit: 10, windowSec: 3600 }, clientIp(req));
  const body = await readJson(req, schema);
  await connectDB();
  const inv = await AdminInvite().findOne({ tokenHash: sha256(body.token), acceptedAt: null, revokedAt: null, expiresAt: op({ $gt: new Date() }) });
  if (!inv) return fail(400, "This invitation is invalid or has expired.");
  if (await Admin().exists({ email: inv.email })) return fail(409, "This admin account already exists.");
  const a = await Admin().create({ name: body.name, email: inv.email, password: await hashPassword(body.password), role: "Admin", invitedBy: inv.invitedBy });
  inv.acceptedAt = new Date();
  await inv.save();
  await audit(req, "admin.invite_accepted", { id: a._id, kind: "admin" });
  await notifyAdmins("New admin account created", [`New admin: ${body.name} <${inv.email}>`, "They must turn on 2FA before they can use the panel."]);
  return ok({ message: "Admin account created. Please sign in and turn on 2FA." }, { status: 201 });
});
