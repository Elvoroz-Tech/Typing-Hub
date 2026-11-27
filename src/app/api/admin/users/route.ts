import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readQuery, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { User } from "@/models/User";

const q = z.object({ search: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) });
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const { search, page } = readQuery(req, q);
  await connectDB();
  const filter: Record<string, unknown> = { isDeleted: false };
  if (search) {
    const re = new RegExp(escapeRe(search), "i");
    filter.$or = [{ name: re }, { email: re }];
  }
  const limit = 25;
  const [items, total] = await Promise.all([
    User().find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .select("name email emailVerified isBlocked level bestWPM totalTests lastLogin createdAt").lean(),
    User().countDocuments(filter),
  ]);
  return ok({ users: items.map((u) => ({ ...u, _id: String(u._id) })), total, pages: Math.ceil(total / limit) });
});
