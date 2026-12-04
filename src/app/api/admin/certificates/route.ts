import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { Certificate } from "@/models/Certificate";

const SORTS = ["issuedAt", "netWpm", "accuracy", "name", "code"] as const;

/** Certificates. Search code / name / exam; filters: revoked, kind, issued range, minimum net WPM. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "issuedAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ code: contains(p.q) }, { name: contains(p.q) }, { examName: contains(p.q) }];
  const revoked = oneOf(sp, "revoked", ["yes", "no"] as const);
  if (revoked) filter.revoked = revoked === "yes";
  const kind = oneOf(sp, "kind", ["practice", "exam", "drill", "daily"] as const);
  if (kind) filter.kind = kind;
  const issued = dateRange(sp, "issued");
  if (issued) filter.issuedAt = issued;
  const minWpm = Number(sp.get("minWpm"));
  if (Number.isFinite(minWpm) && minWpm > 0) filter.netWpm = op({ $gte: minWpm });
  const page = await paginate(Certificate(), filter, p, "-sig");
  return ok({ ...page, items: page.items.map((c) => ({ ...c, _id: String(c._id), user: String(c.user), result: String(c.result) })) });
});

const patch = z.object({ code: z.string().max(20), revoked: z.boolean(), reason: z.string().trim().max(200).optional() });

export const PATCH = route(async (req: NextRequest) => {
  const admin = await requireAdmin();
  const b = await readJson(req, patch);
  await connectDB();
  const c = await Certificate().findOneAndUpdate({ code: b.code }, { $set: { revoked: b.revoked, revokedReason: b.reason || null } }, { new: true }).lean();
  if (!c) return fail(404, "Not found.");
  await audit(req, b.revoked ? "certificate.revoke" : "certificate.restore", { id: admin._id, kind: "admin" }, { code: b.code, reason: b.reason });
  return ok({ code: c.code, revoked: c.revoked });
});
