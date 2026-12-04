import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin, revokeAllSessions } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { getPerks } from "@/lib/server/perks";
import { User } from "@/models/User";
import { Grant } from "@/models/Grant";
import { Payment } from "@/models/Payment";
import { Redemption } from "@/models/Redemption";
import { TestResult } from "@/models/TestResult";

/** One member in full (v2.8.0): profile, subscription, current perks, grants, payments, codes used. */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  await connectDB();
  const u = await User()
    .findById(id)
    .select("name email emailVerified isBlocked isDeleted level xp bestWPM bestAccuracy totalTests totalTime lastLogin createdAt subscription streak socialLogins.google.id")
    .lean();
  if (!u) return fail(404, "User not found.");
  const oid = new Types.ObjectId(id);
  const [perks, grants, payments, codes, tests30] = await Promise.all([
    getPerks(u),
    Grant().find({ user: oid }).sort({ createdAt: -1 }).limit(50).lean(),
    Payment().find({ user: oid }).sort({ createdAt: -1 }).limit(50).lean(),
    Redemption().find({ user: oid }).sort({ createdAt: -1 }).limit(50).lean(),
    TestResult().countDocuments({ user: oid, createdAt: op({ $gte: new Date(Date.now() - 30 * 86400000) }) }).catch(() => 0),
  ]);
  return ok({
    user: { ...u, _id: String(u._id), google: !!u.socialLogins?.google?.id, socialLogins: undefined },
    perks,
    tests30,
    grants: grants.map((g) => ({ ...g, _id: String(g._id), user: String(g.user) })),
    payments: payments.map((p) => ({ ...p, _id: String(p._id), user: p.user ? String(p.user) : null })),
    codes: codes.map((c) => ({ ...c, _id: String(c._id), coupon: String(c.coupon), user: String(c.user) })),
  });
});

/** Block / unblock a user. Blocking signs them out everywhere. */
export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const { blocked, reason } = await readJson(req, z.object({ blocked: z.boolean(), reason: z.string().trim().max(200).optional() }));
  await connectDB();
  const u = await User().findByIdAndUpdate(id, { $set: { isBlocked: blocked } }, { new: true }).lean();
  if (!u) return fail(404, "User not found.");
  if (blocked) await revokeAllSessions("user", id);
  await audit(req, blocked ? "admin.user_blocked" : "admin.user_unblocked", { id: me._id, kind: "admin" }, { user: id, reason });
  return ok({ message: blocked ? "User blocked." : "User unblocked." });
});
