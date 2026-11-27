import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, readQuery, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { Certificate } from "@/models/Certificate";

const q = z.object({ code: z.string().trim().max(20).optional(), page: z.coerce.number().int().min(1).max(500).default(1) });

export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const { code, page } = readQuery(req, q);
  await connectDB();
  const filter = code ? { code: code.toUpperCase() } : {};
  const limit = 25;
  const [items, total] = await Promise.all([
    Certificate().find(filter).sort({ issuedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Certificate().countDocuments(filter),
  ]);
  return ok({ items: items.map((c) => ({ ...c, _id: String(c._id), user: String(c.user), result: String(c.result) })), total, pages: Math.ceil(total / limit) });
});

const patch = z.object({ code: z.string().max(20), revoked: z.boolean(), reason: z.string().trim().max(200).optional() });

export const PATCH = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  const b = await readJson(req, patch);
  await connectDB();
  const c = await Certificate().findOneAndUpdate({ code: b.code }, { $set: { revoked: b.revoked, revokedReason: b.reason || null } }, { new: true }).lean();
  if (!c) return fail(404, "Not found.");
  await audit(req, b.revoked ? "certificate.revoke" : "certificate.restore", { id: admin._id, kind: "admin" }, { code: b.code, reason: b.reason });
  return ok({ code: c.code, revoked: c.revoked });
});
