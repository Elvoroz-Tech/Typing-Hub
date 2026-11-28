import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { ExamCalendarEvent } from "@/models/ExamCalendarEvent";

/** Upcoming active events (next 180 days + last 3 days). Public, cached at the edge for 10 min. */
export const GET = route(async () => {
  await connectDB();
  const from = new Date(Date.now() - 3 * 86400000);
  const to = new Date(Date.now() + 180 * 86400000);
  const events = await ExamCalendarEvent().find({ isActive: true, eventDate: op({ $gte: from, $lte: to }) })
    .sort({ eventDate: 1 }).limit(60).select("examId examName eventType eventDate description officialLink").lean();
  return ok(
    { events: events.map((e) => ({ ...e, _id: String(e._id) })) },
    { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } },
  );
});
