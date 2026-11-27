import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { requireInstitutes } from "@/lib/server/institutes";
import { Batch } from "@/models/Batch";

const body = z.object({ code: z.string().trim().toUpperCase().regex(/^[2-9A-Z]{6}$/) });

export const POST = route(async (req: NextRequest) => {
  requireInstitutes();
  const me = await requireUser();
  await enforce({ name: "batch-join", limit: 20, windowSec: 3600 }, String(me._id));
  const { code } = await readJson(req, body);
  await connectDB();
  const b = await Batch().findOneAndUpdate({ code, active: true }, { $addToSet: { members: me._id } }, { new: true }).lean();
  if (!b) return fail(404, "No batch with this code.");
  if ((b.members || []).length > 500) return fail(422, "This batch is full.");
  return ok({ id: String(b._id), name: b.name });
});
