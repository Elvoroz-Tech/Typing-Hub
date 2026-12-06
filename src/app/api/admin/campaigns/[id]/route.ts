import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { adTotals, invalidateAdFeed, normalizeAd } from "@/lib/server/ads";
import { AdCampaign } from "@/models/AdCampaign";
import { adCampaignSchema, AD_STATUSES } from "@/lib/shared/ads/schema";

type Ctx = { params: Promise<{ id: string }> };
const idOf = async (ctx: Ctx) => {
  const { id } = await ctx.params;
  return Types.ObjectId.isValid(id) ? id : null;
};

export const GET = route(async (_req: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const id = await idOf(ctx);
  if (!id) return fail(400, "Invalid id");
  await connectDB();
  const d = await AdCampaign().findById(id).lean();
  if (!d) return fail(404, "Ad not found.");
  const totals = await adTotals([d._id]);
  return ok({ ad: { ...(normalizeAd(d) || {}), _id: id, createdAt: d.createdAt, updatedAt: d.updatedAt }, stats: totals.get(id) || { impressions: 0, clicks: 0, skips: 0, completes: 0 } });
});

/** Save the whole ad (the editor always sends every field). */
export const PUT = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin();
  await enforce(LIMITS.admin, String(me._id));
  const id = await idOf(ctx);
  if (!id) return fail(400, "Invalid id");
  const body = await readJson(req, adCampaignSchema);
  await connectDB();
  const r = await AdCampaign().updateOne({ _id: id }, { $set: { ...body, updatedBy: me._id } });
  if (!r.matchedCount) return fail(404, "Ad not found.");
  invalidateAdFeed();
  await audit(req, "admin.ad_updated", { id: me._id, kind: "admin" }, { ad: id, name: body.name, status: body.status });
  return ok({ message: "Ad saved." });
});

/** Quick changes from the list: status, priority, weight. */
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin();
  const id = await idOf(ctx);
  if (!id) return fail(400, "Invalid id");
  const body = await readJson(
    req,
    z.object({ status: z.enum(AD_STATUSES).optional(), priority: z.number().int().min(0).max(10).optional(), weight: z.number().int().min(1).max(100).optional() }).refine((b) => Object.keys(b).length > 0, "Nothing to change"),
  );
  await connectDB();
  const r = await AdCampaign().updateOne({ _id: id }, { $set: { ...body, updatedBy: me._id } });
  if (!r.matchedCount) return fail(404, "Ad not found.");
  invalidateAdFeed();
  await audit(req, "admin.ad_updated", { id: me._id, kind: "admin" }, { ad: id, ...body });
  return ok({ message: "Saved." });
});

/** Delete an ad. Its past counters stay in the reports (shown as "deleted ad"). */
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin();
  const id = await idOf(ctx);
  if (!id) return fail(400, "Invalid id");
  await connectDB();
  const d = await AdCampaign().findByIdAndDelete(id).lean();
  if (!d) return fail(404, "Ad not found.");
  invalidateAdFeed();
  await audit(req, "admin.ad_deleted", { id: me._id, kind: "admin" }, { ad: id, name: d.name });
  return ok({ message: "Ad deleted." });
});
