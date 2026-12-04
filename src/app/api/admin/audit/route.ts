import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { AuditLog } from "@/models/AuditLog";
import { Admin } from "@/models/Admin";

const SORTS = ["createdAt", "action"] as const;

/**
 * Security audit log (kept 180 days). scope: admin (admin actions and sign-ins, default) / billing / all; actor kind;
 * search the action name or IP; date range; sort; pages with total.
 */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  const scope = sp.get("scope") || "admin";
  const filter: Record<string, unknown> = {};
  if (scope === "admin") filter.action = op({ $regex: "^(admin|certificate|passage)\\." });
  else if (scope === "billing") filter.action = op({ $regex: "^billing\\." });
  if (p.q) filter.$or = [{ action: contains(p.q) }, { ip: contains(p.q) }];
  const actor = oneOf(sp, "actor", ["admin", "user", "anonymous", "system"] as const);
  if (actor) filter.actorKind = actor;
  const when = dateRange(sp, "date");
  if (when) filter.createdAt = when;
  await connectDB();
  const page = await paginate(AuditLog(), filter, p);
  const adminIds = [...new Set(page.items.filter((r) => r.actorKind === "admin" && r.actorId).map((r) => String(r.actorId)))];
  const admins = adminIds.length ? await Admin().find({ _id: op({ $in: adminIds.map((x) => new Types.ObjectId(x)) }) }).select("email").lean() : [];
  const emails = new Map(admins.map((a) => [String(a._id), a.email]));
  return ok({
    ...page,
    items: page.items.map((r) => ({
      _id: String(r._id),
      at: r.createdAt,
      action: r.action,
      actorKind: r.actorKind,
      actor: r.actorKind === "admin" && r.actorId ? emails.get(String(r.actorId)) || String(r.actorId) : r.actorId ? String(r.actorId) : r.actorKind,
      ip: r.ip || null,
      meta: r.meta || null,
    })),
  });
});
