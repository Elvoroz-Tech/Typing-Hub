import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readQuery, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { Passage } from "@/models/Passage";
import { getCurrentUser } from "@/lib/server/auth";
import { hasCapability } from "@/lib/server/perks";
import { features } from "@/config/site";

const q = z.object({
  kind: z.enum(["exam", "current-affairs"]).default("current-affairs"),
  language: z.string().max(20).default("english"),
  style: z.enum(["official", "legal", "general", "news", "data", "medical"]).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/**
 * Public: approved admin/AI passages. The site works fully without these (static banks + generator).
 * v2.8.0: passages marked "premium" go only to signed-in members with the Exam Mock Pack ability; for them the answer
 * is private (not cached by Cloudflare or the browser for others). Everyone else gets the normal cached list.
 */
export const GET = route(async (req: NextRequest) => {
  const p = readQuery(req, q);
  try {
    await connectDB();
    const filter: Record<string, unknown> = { kind: p.kind, status: "approved", language: p.language };
    if (p.style) filter.style = p.style;
    let premium = false;
    if (features.paidPlans) {
      const me = await getCurrentUser().catch(() => null);
      premium = !!me && (await hasCapability(me._id, "premium_mocks"));
    }
    if (!premium) filter.premium = op({ $ne: true });
    const items = await Passage()
      .find(filter)
      .sort(premium ? { premium: -1, createdAt: -1 } : { createdAt: -1 })
      .limit(p.limit)
      .select("title text facts month style language premium")
      .lean();
    const cache = premium ? "private, no-store" : "public, max-age=600, s-maxage=3600";
    return ok({ items: items.map((x) => ({ ...x, _id: String(x._id) })) }, { headers: { "Cache-Control": cache, Vary: "Cookie" } });
  } catch {
    return ok({ items: [] });
  }
});
