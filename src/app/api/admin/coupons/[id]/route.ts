import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { Coupon } from "@/models/Coupon";
import { Redemption } from "@/models/Redemption";
import { User } from "@/models/User";

/** Who used this code. */
export const GET = route(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  await connectDB();
  const rows = await Redemption().find({ coupon: new Types.ObjectId(id) }).sort({ createdAt: -1 }).limit(500).lean();
  const users = await User().find({ _id: op({ $in: rows.map((r) => r.user) }) }).select("name email").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return ok({
    items: rows.map((r) => ({ at: r.createdAt, status: r.status, doneAt: r.doneAt, user: byId.get(String(r.user))?.email || String(r.user), name: byId.get(String(r.user))?.name || "" })),
  });
});

/** Turn a code (or every code of its batch) on or off; change the note or the end date. Turning off needs no code. */
export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const b = await readJson(req, z.object({ active: z.boolean().optional(), note: z.string().trim().max(200).optional(), validUntil: z.string().nullable().optional(), wholeBatch: z.boolean().default(false) }));
  await connectDB();
  const c = await Coupon().findById(id).lean();
  if (!c) return fail(404, "Code not found.");
  const set: Record<string, unknown> = {};
  if (b.active !== undefined) set.active = b.active;
  if (b.note !== undefined) set.note = b.note;
  if (b.validUntil !== undefined) set.validUntil = b.validUntil && !Number.isNaN(Date.parse(b.validUntil)) ? new Date(b.validUntil) : null;
  const filter = b.wholeBatch && c.batchId ? { batchId: c.batchId } : { _id: c._id };
  const r = await Coupon().updateMany(filter, { $set: set });
  await audit(req, "admin.coupon_updated", { id: me._id, kind: "admin" }, { code: c.code, batch: b.wholeBatch ? c.batchId : null, changes: set, count: r.modifiedCount });
  return ok({ message: `${r.modifiedCount} code(s) updated.` });
});
