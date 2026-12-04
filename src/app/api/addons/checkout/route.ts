import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { assertPaidPlans, paymentProvider } from "@/lib/server/billing";
import { getPricing, visitorCurrency } from "@/lib/server/pricing";
import { startAddonPurchase } from "@/lib/server/payments";
import { audit } from "@/lib/server/audit";

/** Buy an add-on: one-time Razorpay payment link in the visitor's currency (decided on the server). */
export const POST = route(async (req: NextRequest) => {
  assertPaidPlans();
  if (paymentProvider() !== "razorpay") return fail(404, "Not found");
  const me = await requireUser();
  await enforce(LIMITS.checkout, String(me._id));
  const { key } = await readJson(req, z.object({ key: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/) }));
  const currency = visitorCurrency(req);
  const { usdRate } = await getPricing();
  const url = await startAddonPurchase(me, key, currency, usdRate);
  await audit(req, "billing.addon_checkout_started", { id: me._id, kind: "user" }, { addon: key, currency });
  return ok({ url });
});
