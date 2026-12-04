import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { AuditLog } from "@/models/AuditLog";
import { Admin } from "@/models/Admin";

/**
 * Security audit log (newest first, 100 per page, kept 180 days). ?scope=admin (default: admin actions and sign-ins),
 * billing, all. ?before=<ISO date> pages back.
 */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const sp = req.nextUrl.searchParams;
  const scope = sp.get("scope") || "admin";
  const before = sp.get("before");
  const filter: Record<string, unknown> = {};
  if (scope === "admin") filter.action = op({ $regex: "^admin\\." });
  else if (scope === "billing") filter.action = op({ $regex: "^billing\\." });
  if (before && !Number.isNaN(Date.parse(before))) filter.createdAt = op({ $lt: new Date(before) });
  await connectDB();
  const rows = await AuditLog().find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const adminIds = [...new Set(rows.filter((r) => r.actorKind === "admin" && r.actorId).map((r) => String(r.actorId)))];
  const admins = adminIds.length
    ? await Admin().find({ _id: op({ $in: adminIds.map((x) => new Types.ObjectId(x)) }) }).select("email").lean()
    : [];
  const emails = new Map(admins.map((a) => [String(a._id), a.email]));
  return ok({
    entries: rows.map((r) => ({
      at: r.createdAt,
      action: r.action,
      actor: r.actorKind === "admin" && r.actorId ? emails.get(String(r.actorId)) || String(r.actorId) : r.actorKind,
      ip: r.ip || null,
      meta: r.meta || null,
    })),
  });
});
