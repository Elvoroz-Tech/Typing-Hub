import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { requireInstitutes } from "@/lib/server/institutes";
import { readList, paginate, contains, oneOf } from "@/lib/server/listing";
import { Batch } from "@/models/Batch";

const SORTS = ["createdAt", "name", "institute"] as const;

/** Coaching institute batches. Search name / institute / code; filter active; sort; pages. */
export const GET = route(async (req: NextRequest) => {
  requireInstitutes();
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ name: contains(p.q) }, { institute: contains(p.q) }, { code: contains(p.q) }];
  const active = oneOf(p.sp, "active", ["yes", "no"] as const);
  if (active) filter.active = active === "yes";
  const page = await paginate(Batch(), filter, p, "name institute code members assignments active createdAt");
  return ok({
    ...page,
    items: page.items.map((b) => ({
      _id: String(b._id),
      name: b.name,
      institute: b.institute,
      code: b.code,
      members: b.members.length,
      assignments: b.assignments.length,
      active: b.active,
      createdAt: b.createdAt,
    })),
  });
});
