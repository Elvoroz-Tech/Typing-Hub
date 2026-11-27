import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { Enquiry } from "@/models/Enquiry";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const items = await Enquiry().find().sort({ createdAt: -1 }).limit(200).lean();
  return ok({ enquiries: items.map((e) => ({ ...e, _id: String(e._id) })) });
});
