import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { readList, paginate, contains, oneOf } from "@/lib/server/listing";
import { adTotals, ensureAdsSeeded, invalidateAdFeed, normalizeAd } from "@/lib/server/ads";
import { AdCampaign } from "@/models/AdCampaign";
import { adCampaignSchema, AD_KINDS, AD_STATUSES } from "@/lib/shared/ads/schema";

const SORTS = ["name", "status", "priority", "weight", "createdAt", "updatedAt"] as const;

/** Ads list. Filters: status, kind, placement; search name / title / brand; sort; pages. Rows carry all-time counts. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  await ensureAdsSeeded();
  const p = readList(req, SORTS, "updatedAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ name: contains(p.q) }, { title: contains(p.q) }, { brand: contains(p.q) }, { notes: contains(p.q) }];
  const status = oneOf(sp, "status", AD_STATUSES);
  if (status) filter.status = status;
  const kind = oneOf(sp, "kind", AD_KINDS);
  if (kind) filter.kind = kind;
  const placement = sp.get("placement");
  if (placement && /^[\w.-]{1,60}$/.test(placement)) filter["targeting.placements"] = op({ $in: [placement, "*"] });
  const page = await paginate(AdCampaign(), filter, p);
  const totals = await adTotals(page.items.map((d) => d._id as Types.ObjectId));
  const counts = Object.fromEntries(
    (await AdCampaign().aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }])).map((r) => [r._id, r.n]),
  );
  return ok({
    ...page,
    counts,
    items: page.items.map((d) => {
      const a = normalizeAd(d);
      return { ...(a || {}), _id: String(d._id), valid: !!a, createdAt: d.createdAt, updatedAt: d.updatedAt, seedKey: d.seedKey || null, stats: totals.get(String(d._id)) || { impressions: 0, clicks: 0, skips: 0, completes: 0 } };
    }),
  });
});

/** Create an ad, or duplicate one (`{ duplicateOf: id }` → a paused copy named "… (copy)"). */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  await enforce(LIMITS.admin, String(me._id));
  const body = await readJson(req, z.union([z.object({ duplicateOf: z.string().regex(/^[a-f0-9]{24}$/) }), adCampaignSchema]));
  await connectDB();
  let data;
  if ("duplicateOf" in body) {
    const src = await AdCampaign().findById(body.duplicateOf).lean();
    const a = src && normalizeAd(src);
    if (!a) return fail(404, "Ad not found.");
    data = { ...a, name: `${a.name} (copy)`.slice(0, 80), status: "paused" as const };
  } else data = body;
  const doc = await AdCampaign().create({ ...data, createdBy: me._id, updatedBy: me._id });
  invalidateAdFeed();
  await audit(req, "admin.ad_created", { id: me._id, kind: "admin" }, { ad: String(doc._id), name: data.name, ...("duplicateOf" in body ? { from: body.duplicateOf } : {}) });
  return ok({ id: String(doc._id), message: "Ad saved." }, { status: 201 });
});
