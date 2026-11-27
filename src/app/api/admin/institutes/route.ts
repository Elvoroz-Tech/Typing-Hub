import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { requireInstitutes } from "@/lib/server/institutes";
import { Batch } from "@/models/Batch";

export const GET = route(async () => {
  requireInstitutes();
  await requireAdmin();
  await connectDB();
  const items = await Batch().find({}).sort({ createdAt: -1 }).limit(100).select("name institute code members assignments active createdAt").lean();
  return ok({ items: items.map((b) => ({ _id: String(b._id), name: b.name, institute: b.institute, code: b.code, members: b.members.length, assignments: b.assignments.length, active: b.active, createdAt: b.createdAt })) });
});
