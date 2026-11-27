import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { ExamCalendarEvent } from "@/models/ExamCalendarEvent";
import { eventSchema } from "@/lib/shared/adminSchemas";


export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const events = await ExamCalendarEvent().find().sort({ eventDate: -1 }).limit(300).lean();
  return ok({ events: events.map((e) => ({ ...e, _id: String(e._id) })) });
});

export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin(["Super Admin", "Admin"]);
  await enforce(LIMITS.admin, String(me._id));
  const body = await readJson(req, eventSchema);
  await connectDB();
  const ev = await ExamCalendarEvent().create({ ...body, createdBy: me._id });
  await audit(req, "admin.calendar_created", { id: me._id, kind: "admin" }, { event: String(ev._id) });
  return ok({ event: { ...ev.toObject(), _id: String(ev._id) } }, { status: 201 });
});
