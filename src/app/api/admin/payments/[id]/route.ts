import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { refund } from "@/lib/server/payments";

/** Refund a payment, fully or partly (amount in ₹ / $). Fresh code or the 5-minute window; logged; all admins emailed. */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const b = await readJson(req, z.object({ amount: z.number().positive().max(1000000).optional(), reason: z.string().trim().min(3).max(200), code: z.string().trim().optional() }));
  await requireFreshCode(req, me, b.code, "refund");
  const r = await refund(id, b.amount ? Math.round(b.amount * 100) : null, me._id, b.reason);
  const human = `${(r.amount / 100).toFixed(2)} ${r.currency}`;
  await audit(req, "admin.payment_refunded", { id: me._id, kind: "admin" }, { payment: id, refund: r.refundId, amount: human, full: r.full, reason: b.reason });
  await notifyAdmins("Payment refunded", [`Amount: ${human}${r.full ? " (full)" : " (partial)"}`, `Member: ${r.payment.email || r.payment.user}`, `By: ${adminLabel(me)}`, `Reason: ${b.reason}`]);
  return ok({ message: `Refunded ${human}. Razorpay sends it back to the member's payment method (usually 5–7 days).` });
});
