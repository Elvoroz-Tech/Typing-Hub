import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { ExamCalendarEvent } from "@/models/ExamCalendarEvent";
import { eventSchema } from "@/lib/shared/adminSchemas";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";


const SORTS = ["eventDate", "examName", "eventType", "createdAt"] as const;

/** Exam dates. Filters: exam, type, visible, date range; search description; sort; pages. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "eventDate");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ examName: contains(p.q) }, { description: contains(p.q) }];
  const exam = sp.get("exam");
  if (exam) filter.examId = exam;
  const type = sp.get("type");
  if (type) filter.eventType = type;
  const visible = oneOf(sp, "visible", ["yes", "no"] as const);
  if (visible) filter.isActive = visible === "yes";
  const when = dateRange(sp, "date");
  if (when) filter.eventDate = when;
  const page = await paginate(ExamCalendarEvent(), filter, p);
  return ok({ ...page, items: page.items.map((e) => ({ ...e, _id: String(e._id) })) });
});

export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  await enforce(LIMITS.admin, String(me._id));
  const body = await readJson(req, eventSchema);
  await connectDB();
  const ev = await ExamCalendarEvent().create({ ...body, createdBy: me._id });
  await audit(req, "admin.calendar_created", { id: me._id, kind: "admin" }, { event: String(ev._id) });
  return ok({ event: { ...ev.toObject(), _id: String(ev._id) } }, { status: 201 });
});
