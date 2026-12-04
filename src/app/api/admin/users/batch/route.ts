import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin, revokeAllSessions } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode } from "@/lib/server/adminSecurity";
import { User } from "@/models/User";

/** Block or unblock several members at once (selected rows). Needs a fresh code (or the 5-minute window). */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const b = await readJson(req, z.object({ ids: z.array(z.string()).min(1).max(500), action: z.enum(["block", "unblock"]), code: z.string().trim().optional() }));
  await requireFreshCode(req, me, b.code, `users_${b.action}`);
  const ids = b.ids.filter((i) => Types.ObjectId.isValid(i)).map((i) => new Types.ObjectId(i));
  await connectDB();
  const r = await User().updateMany({ _id: op({ $in: ids }), isDeleted: false }, { $set: { isBlocked: b.action === "block" } });
  if (b.action === "block") for (const id of ids) await revokeAllSessions("user", String(id));
  await audit(req, `admin.users_${b.action}ed`, { id: me._id, kind: "admin" }, { count: r.modifiedCount });
  return ok({ message: `${r.modifiedCount} member(s) ${b.action}ed.` });
});
