import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readQuery, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { Passage } from "@/models/Passage";

const q = z.object({
  kind: z.enum(["exam", "current-affairs"]).default("current-affairs"),
  language: z.string().max(20).default("english"),
  style: z.enum(["official", "legal", "general", "news", "data", "medical"]).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/** Public: approved admin/AI passages. The site works fully without these (static banks + generator). */
export const GET = route(async (req: NextRequest) => {
  const p = readQuery(req, q);
  try {
    await connectDB();
    const filter: Record<string, unknown> = { kind: p.kind, status: "approved", language: p.language };
    if (p.style) filter.style = p.style;
    const items = await Passage().find(filter).sort({ createdAt: -1 }).limit(p.limit).select("title text facts month style language").lean();
    return ok({ items: items.map((x) => ({ ...x, _id: String(x._id) })) }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600" } });
  } catch {
    return ok({ items: [] });
  }
});
