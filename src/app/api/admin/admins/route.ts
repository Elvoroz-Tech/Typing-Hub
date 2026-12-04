import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { Admin } from "@/models/Admin";

/** Every admin account (all have full rights), with 2FA state and last sign-in. */
export const GET = route(async () => {
  const me = await requireAdmin();
  await connectDB();
  const list = await Admin().find().sort({ createdAt: 1 }).lean();
  return ok({
    admins: list.map((a) => ({
      id: String(a._id),
      name: a.name,
      email: a.email,
      mfa: !!a.mfa?.enabled,
      active: a.isActive,
      locked: !!(a.lockUntil && a.lockUntil > new Date()),
      lastLogin: a.lastLogin || null,
      createdAt: a.createdAt,
      self: String(a._id) === String(me._id),
    })),
  });
});
