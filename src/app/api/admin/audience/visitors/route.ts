import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { userNames } from "@/lib/server/visitors";
import { Visitor } from "@/models/Visitor";
import { User } from "@/models/User";

const SORTS = ["lastSeen", "firstSeen", "visits", "pageviews", "totalTimeMs"] as const;

/**
 * Every visitor (browser). Filters: type (new = 1 visit / returning = 2+), member (yes/no), device, country, source,
 * first-seen and last-seen ranges, min visits; search visitor id, page, country, city, browser, or a member's name/email.
 */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "lastSeen");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) {
    const users = await User().find({ $or: [{ name: contains(p.q) }, { email: contains(p.q) }] }).select("_id").limit(200).lean();
    filter.$or = [
      { vid: contains(p.q) }, { lastPath: contains(p.q) }, { firstLanding: contains(p.q) }, { country: contains(p.q) }, { city: contains(p.q) },
      { browser: contains(p.q) }, { firstSourceHost: contains(p.q) },
      ...(users.length ? [{ userId: op({ $in: users.map((u) => u._id) }) }] : []),
    ];
  }
  const type = oneOf(sp, "type", ["new", "returning"] as const);
  if (type === "new") filter.visits = op({ $lte: 1 });
  if (type === "returning") filter.visits = op({ $gte: 2 });
  const member = oneOf(sp, "member", ["yes", "no"] as const);
  if (member) filter.userId = member === "yes" ? op({ $ne: null }) : null;
  const device = oneOf(sp, "device", ["desktop", "tablet", "mobile"] as const);
  if (device) filter.device = device;
  const country = sp.get("country");
  if (country && /^[A-Z]{2}$/.test(country)) filter.country = country;
  const source = oneOf(sp, "source", ["Direct", "Search", "Social", "AI assistants", "Other sites", "Campaign"] as const);
  if (source) filter.firstSource = source;
  const minVisits = Number(sp.get("minVisits"));
  if (minVisits > 1 && !type) filter.visits = op({ $gte: Math.min(minVisits, 100000) });
  const first = dateRange(sp, "first");
  if (first) filter.firstSeen = first;
  const last = dateRange(sp, "last");
  if (last) filter.lastSeen = last;
  const page = await paginate(Visitor(), filter, p);
  const names = await userNames(page.items.map((v) => v.userId).filter(Boolean) as Types.ObjectId[]);
  const [total, returning, members] = await Promise.all([
    Visitor().estimatedDocumentCount(),
    Visitor().countDocuments({ visits: op({ $gte: 2 }) }),
    Visitor().countDocuments({ userId: op({ $ne: null }) }),
  ]);
  return ok({
    ...page,
    counts: { all: total, returning, new: Math.max(0, total - returning), members },
    items: page.items.map((v) => ({ ...v, _id: String(v._id), member: v.userId ? names.get(String(v.userId)) || null : null })),
  });
});
