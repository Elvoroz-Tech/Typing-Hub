import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { requireInstitutes } from "@/lib/server/institutes";
import { Batch } from "@/models/Batch";
import { examById } from "@/data/exams";

const body = z.object({ title: z.string().trim().min(2).max(120), examId: z.string().max(80), language: z.string().max(20).default("english"), dueAt: z.string().datetime().optional() });

export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  requireInstitutes();
  const me = await requireUser();
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{24}$/.test(id)) return fail(400, "Invalid id.");
  const b = await readJson(req, body);
  if (!examById(b.examId)) return fail(422, "Unknown exam.");
  await connectDB();
  const doc = await Batch().findOneAndUpdate(
    { _id: id, owner: me._id },
    { $push: { assignments: { title: b.title, examId: b.examId, language: b.language, dueAt: b.dueAt ? new Date(b.dueAt) : null } } },
    { new: true },
  ).lean();
  if (!doc) return fail(404, "Batch not found.");
  return ok({ assignments: doc.assignments.length });
});
