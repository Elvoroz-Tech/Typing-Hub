import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { requireInstitutes, joinCode } from "@/lib/server/institutes";
import { Batch } from "@/models/Batch";

const create = z.object({ name: z.string().trim().min(2).max(80), institute: z.string().trim().max(120).optional() });

export const POST = route(async (req: NextRequest) => {
  requireInstitutes();
  const me = await requireUser();
  await enforce({ name: "batch-create", limit: 10, windowSec: 24 * 3600 }, String(me._id));
  const b = await readJson(req, create);
  await connectDB();
  if ((await Batch().countDocuments({ owner: me._id, active: true })) >= 20) return fail(422, "You already have 20 active batches.");
  let code = joinCode();
  for (let i = 0; i < 3 && (await Batch().exists({ code })); i++) code = joinCode();
  const doc = await Batch().create({ ...b, code, owner: me._id });
  return ok({ id: String(doc._id), code }, { status: 201 });
});

/** Batches I teach + batches I joined. */
export const GET = route(async () => {
  requireInstitutes();
  const me = await requireUser();
  await connectDB();
  const [teach, joined] = await Promise.all([
    Batch().find({ owner: me._id, active: true }).sort({ createdAt: -1 }).lean(),
    Batch().find({ members: me._id, active: true }).select("name institute assignments owner").lean(),
  ]);
  const shape = (x: (typeof teach)[number]) => ({ ...x, _id: String(x._id), owner: String(x.owner), members: (x.members || []).length, assignments: x.assignments.map((a) => ({ ...a, _id: String(a._id) })) });
  return ok({ teach: teach.map(shape), joined: joined.map((x) => ({ _id: String(x._id), name: x.name, institute: x.institute, assignments: x.assignments.map((a) => ({ ...a, _id: String(a._id) })) })) });
});
