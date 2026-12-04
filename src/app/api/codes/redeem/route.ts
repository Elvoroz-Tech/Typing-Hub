import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { assertPaidPlans } from "@/lib/server/billing";
import { findUsableCoupon, redeemGift } from "@/lib/server/coupons";
import { audit } from "@/lib/server/audit";
import { Addon } from "@/models/Addon";

/**
 * A member enters a code (v2.8.0). Gift codes give access at once. Discount and trial codes are checked and described;
 * the browser then sends the code with the Pro checkout. 10 tries per hour per member (codes can't be guessed).
 */
export const POST = route(async (req: NextRequest) => {
  assertPaidPlans();
  const me = await requireUser();
  await enforce({ name: "code-redeem", limit: 10, windowSec: 3600 }, String(me._id));
  const { code } = await readJson(req, z.object({ code: z.string().trim().min(4).max(40) }));
  const c = await findUsableCoupon(code, me._id, "redeem");
  if (c.kind === "gift") {
    const { coupon, grant } = await redeemGift(code, me._id);
    let what = "Pro";
    if (coupon.gift?.kind === "addon") what = (await Addon().findOne({ key: coupon.gift.addonKey }).select("name").lean())?.name || "Add-on";
    await audit(req, "billing.gift_redeemed", { id: me._id, kind: "user" }, { code: coupon.code, what });
    return ok({
      kind: "gift",
      message: `${what} is now active${grant?.endsAt ? ` until ${new Date(grant.endsAt).toLocaleDateString("en-IN")}` : " for life"}.`,
    });
  }
  const off = c.kind === "trial" ? `${c.trialDays} days free, then the normal price` : c.percentOff ? `${c.percentOff}% off every payment` : `₹${c.amountOffInr} off every payment`;
  return ok({
    kind: c.kind,
    code: c.code,
    intervals: c.intervals,
    message: `Code accepted: ${off}${c.intervals.length === 1 ? ` (${c.intervals[0]} plan)` : ""}. Choose your plan and upgrade to use it.`,
  });
});
