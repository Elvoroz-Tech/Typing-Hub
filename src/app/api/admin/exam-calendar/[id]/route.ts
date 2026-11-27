import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { ExamCalendarEvent } from "@/models/ExamCalendarEvent";
import { eventSchema } from "@/lib/shared/adminSchemas";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin(["Super Admin", "Admin"]);
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const body = await readJson(req, eventSchema.partial());
  await connectDB();
  const ev = await ExamCalendarEvent().findByIdAndUpdate(id, { $set: body }, { new: true, runValidators: true }).lean();
  if (!ev) return fail(404, "Event not found.");
  await audit(req, "admin.calendar_updated", { id: me._id, kind: "admin" }, { event: id });
  return ok({ event: { ...ev, _id: String(ev._id) } });
});

export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin(["Super Admin", "Admin"]);
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  await connectDB();
  await ExamCalendarEvent().deleteOne({ _id: id });
  await audit(req, "admin.calendar_deleted", { id: me._id, kind: "admin" }, { event: id });
  return ok({ message: "Event deleted." });
});
