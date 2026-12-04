import type { NextRequest } from "next/server";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { ensureDefaultAddons } from "@/lib/server/perks";
import { getPricing } from "@/lib/server/pricing";
import { Addon } from "@/models/Addon";
import { Grant } from "@/models/Grant";
import { Payment } from "@/models/Payment";
import { CAPABILITIES, CAPABILITY_LABELS, addonSchema } from "@/lib/shared/perks";
import { usdFromInr } from "@/lib/shared/pricing";

/** All add-ons with their USD price, how many are active right now and how many were sold. */
export const GET = route(async () => {
  await requireAdmin();
  await ensureDefaultAddons();
  await connectDB();
  const [{ usdRate }, addons] = await Promise.all([getPricing(), Addon().find().sort({ sortOrder: 1, name: 1 }).lean()]);
  const now = new Date();
  const [activeCounts, sold] = await Promise.all([
    Grant().aggregate([
      { $match: { kind: "addon", revokedAt: null, startsAt: { $lte: now }, $or: [{ endsAt: null }, { endsAt: { $gt: now } }] } },
      { $group: { _id: "$addonKey", n: { $sum: 1 } } },
    ]),
    Payment().aggregate([{ $match: { type: "addon", status: { $in: ["captured", "partially_refunded"] } } }, { $group: { _id: "$addonKey", n: { $sum: 1 } } }]),
  ]);
  const act = new Map(activeCounts.map((x) => [x._id, x.n]));
  const sl = new Map(sold.map((x) => [x._id, x.n]));
  return ok({
    capabilities: CAPABILITIES.map((c) => ({ key: c, label: CAPABILITY_LABELS[c] })),
    usdRate,
    items: addons.map((a) => ({ ...a, _id: String(a._id), usd: usdFromInr(a.priceInr, usdRate), activeNow: act.get(a.key) || 0, sold: sl.get(a.key) || 0 })),
  });
});

/** New add-on. Fresh code / 5-minute window. */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const { code, ...b } = await readJson(req, addonSchema);
  await requireFreshCode(req, me, code, "addon_create");
  await connectDB();
  if (await Addon().exists({ key: b.key })) return fail(409, "An add-on with that key exists.");
  await Addon().create(b);
  await audit(req, "admin.addon_created", { id: me._id, kind: "admin" }, b);
  await notifyAdmins("Add-on created", [`${b.name} (₹${b.priceInr}, ${b.durationDays || "lifetime"} days)`, `By: ${adminLabel(me)}`]);
  return ok({ message: "Add-on created." }, { status: 201 });
});
