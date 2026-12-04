import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { randomToken, sha256 } from "@/lib/server/crypto";
import { sendEmail, templates } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { emailSchema } from "@/lib/shared/validators";
import { AdminInvite } from "@/models/AdminInvite";
import { Admin } from "@/models/Admin";
import { absoluteUrl } from "@/config/site";

export const GET = route(async () => {
  await requireAdmin();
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

/** Invite a new admin (full rights — there is one admin level). Needs a fresh authenticator code. */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const { email, code } = await readJson(req, z.object({ email: emailSchema, code: z.string().trim().optional() }));
  await requireFreshCode(req, me._id, code, "invite_admin");
  const role = "Admin" as const;
  await connectDB();
  if (await Admin().exists({ email })) return fail(409, "An admin with that email already exists.");
  const token = randomToken(32);
  await AdminInvite().create({ email, role, tokenHash: sha256(token), invitedBy: me._id, expiresAt: new Date(Date.now() + 48 * 3600 * 1000) });
  const link = absoluteUrl(`/admin/accept-invite?token=${encodeURIComponent(token)}`);
  const sent = await sendEmail(email, templates.adminInvite(link, role));
  await audit(req, "admin.invite_created", { id: me._id, kind: "admin" }, { email, role });
  await notifyAdmins("Admin invitation sent", [`Invited: ${email}`, `By: ${adminLabel(me)}`, "The invitation link works once and expires in 48 hours."]);
  // The link is returned once so the inviting admin can share it if email isn't configured.
  return ok({ message: sent ? "Invitation emailed." : "Invitation created — email isn't configured, share the link manually.", link }, { status: 201 });
});
