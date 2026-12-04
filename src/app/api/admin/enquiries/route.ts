import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { Enquiry } from "@/models/Enquiry";

const SORTS = ["createdAt", "status", "name", "email"] as const;

/** Contact messages. Filters: status, received date range; search name / email / subject / message. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ name: contains(p.q) }, { email: contains(p.q) }, { subject: contains(p.q) }, { message: contains(p.q) }];
  const status = oneOf(sp, "status", ["new", "read", "replied", "spam"] as const);
  if (status) filter.status = status;
  const received = dateRange(sp, "received");
  if (received) filter.createdAt = received;
  const page = await paginate(Enquiry(), filter, p);
  const counts = await Enquiry().aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
  return ok({ ...page, items: page.items.map((e) => ({ ...e, _id: String(e._id) })), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
});
