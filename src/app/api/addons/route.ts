import type { NextRequest } from "next/server";
import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { assertPaidPlans } from "@/lib/server/billing";
import { ensureDefaultAddons, getPerks, activeGrantFilter } from "@/lib/server/perks";
import { getPricing, visitorCurrency } from "@/lib/server/pricing";
import { addonPrice, syncOpenAddonPayments } from "@/lib/server/payments";
import { Addon } from "@/models/Addon";
import { Grant } from "@/models/Grant";
import { CAPABILITY_LABELS, type Capability } from "@/lib/shared/perks";

/** Add-ons for sale in the visitor's currency, plus (signed in) what the member has now. */
export const GET = route(async (req: NextRequest) => {
  assertPaidPlans();
  await ensureDefaultAddons();
  const currency = visitorCurrency(req);
  const [{ usdRate }, me] = await Promise.all([getPricing(), getCurrentUser()]);
  await connectDB();
  if (me) await syncOpenAddonPayments(me._id);
  const addons = await Addon().find({ active: true }).sort({ sortOrder: 1, name: 1 }).lean();
  const mine = me
    ? await Grant().find(activeGrantFilter(me._id)).sort({ endsAt: -1 }).select("kind addonKey endsAt source").lean()
    : [];
  return ok({
    currency,
    addons: addons.map((a) => ({
      key: a.key,
      name: a.name,
      description: a.description,
      unlocks: a.unlocks.map((u) => CAPABILITY_LABELS[u as Capability] || u),
      durationDays: a.durationDays,
      amount: addonPrice(a.priceInr, currency, usdRate),
    })),
    perks: me ? await getPerks(me) : null,
    active: mine.map((g) => ({ kind: g.kind, addonKey: g.addonKey, endsAt: g.endsAt, source: g.source })),
  });
});
