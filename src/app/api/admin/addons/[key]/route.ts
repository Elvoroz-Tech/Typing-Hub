import type { NextRequest } from "next/server";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { Addon } from "@/models/Addon";
import { addonSchema } from "@/lib/shared/perks";

/**
 * Edit an add-on (the key can't change). Price and length apply to NEW purchases only; existing grants keep what they
 * had (they store their own abilities and end date). Fresh code / 5-minute window.
 */
export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ key: string }> }) => {
  const me = await requireAdmin();
  const { key } = await ctx.params;
  const { code, ...b } = await readJson(req, addonSchema.omit({ key: true }).partial().extend({ code: addonSchema.shape.code }));
  await requireFreshCode(req, me, code, "addon_update");
  await connectDB();
  const before = await Addon().findOneAndUpdate({ key }, { $set: b }).lean();
  if (!before) return fail(404, "Add-on not found.");
  await audit(req, "admin.addon_updated", { id: me._id, kind: "admin" }, { key, changes: b });
  if (b.priceInr !== undefined && b.priceInr !== before.priceInr) {
    await notifyAdmins("Add-on price changed", [`${before.name}: ₹${before.priceInr} → ₹${b.priceInr}`, `By: ${adminLabel(me)}`]);
  }
  return ok({ message: "Saved." });
});
