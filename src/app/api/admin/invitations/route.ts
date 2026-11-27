import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { randomToken, sha256 } from "@/lib/server/crypto";
import { sendEmail, templates } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";
import { emailSchema } from "@/lib/shared/validators";
import { AdminInvite } from "@/models/AdminInvite";
import { Admin } from "@/models/Admin";
import { absoluteUrl } from "@/config/site";

export const GET = route(async () => {
  await requireAdmin(["Super Admin"]);
  await connectDB();
  const list = await AdminInvite().find().sort({ createdAt: -1 }).limit(100).lean();
  return ok({
    invitations: list.map((i) => ({
      id: String(i._id),
      email: i.email,
      role: i.role,
      status: i.acceptedAt ? "accepted" : i.revokedAt ? "revoked" : i.expiresAt < new Date() ? "expired" : "pending",
      createdAt: i.createdAt,
      expiresAt: i.expiresAt,
    })),
  });
});

export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin(["Super Admin"]);
  const { email, role } = await readJson(req, z.object({ email: emailSchema, role: z.enum(["Admin", "Support", "Read Only"]) }));
  await connectDB();
  if (await Admin().exists({ email })) return fail(409, "An admin with that email already exists.");
  const token = randomToken(32);
  await AdminInvite().create({ email, role, tokenHash: sha256(token), invitedBy: me._id, expiresAt: new Date(Date.now() + 48 * 3600 * 1000) });
  const link = absoluteUrl(`/admin/accept-invite?token=${encodeURIComponent(token)}`);
  const sent = await sendEmail(email, templates.adminInvite(link, role));
  await audit(req, "admin.invite_created", { id: me._id, kind: "admin" }, { email, role });
  // The link is returned once so the Super Admin can share it if email isn't configured.
  return ok({ message: sent ? "Invitation emailed." : "Invitation created — email isn't configured, share the link manually.", link }, { status: 201 });
});
