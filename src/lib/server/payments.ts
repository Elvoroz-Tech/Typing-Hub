import "server-only";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { HttpError } from "./http";
import {
  createPaymentLink,
  fetchInvoices,
  fetchPaymentLink,
  refundPayment as rzpRefund,
  RazorpayError,
  type RzpPayment,
} from "./razorpay";
import { grantTo } from "./perks";
import { Payment, type PaymentDoc } from "@/models/Payment";
import { Grant } from "@/models/Grant";
import { Addon } from "@/models/Addon";
import { User } from "@/models/User";
import { absoluteUrl } from "@/config/site";
import { toMinorUnits, usdFromInr, type Currency } from "@/lib/shared/pricing";

/**
 * Payments ledger (v2.8.0). Only payments that this site created are recorded (the Razorpay account is shared with
 * other projects): subscription charges are found through the subscription's invoices (or the webhook), add-on
 * purchases through the payment link we created.
 */

/** Record (or update) a subscription charge. Idempotent by Razorpay payment id. */
export async function recordSubscriptionCharge(opts: {
  userId?: string | null;
  email?: string;
  subscriptionId: string;
  paymentId: string;
  invoiceId?: string | null;
  amount: number;
  currency: string;
  paidAt?: Date | null;
  method?: string | null;
  interval?: string | null;
  coupon?: string | null;
}) {
  await connectDB();
  // Shared Razorpay account: record only charges of a subscription one of OUR members holds (or held).
  const owner = await User().findOne({ "subscription.razorpaySubscriptionId": opts.subscriptionId }).select("_id email").lean();
  const byNote = !owner && opts.userId && Types.ObjectId.isValid(opts.userId) ? await User().findById(opts.userId).select("_id email").lean() : null;
  const member = owner || byNote;
  if (!member) return;
  opts = { ...opts, userId: String(member._id), email: opts.email || member.email };
  const currency = opts.currency.toUpperCase() === "USD" ? "USD" : "INR";
  await Payment().updateOne(
    { razorpayPaymentId: opts.paymentId },
    {
      $setOnInsert: {
        user: opts.userId && Types.ObjectId.isValid(opts.userId) ? new Types.ObjectId(opts.userId) : null,
        email: opts.email || "",
        provider: "razorpay",
        type: "subscription",
        amount: opts.amount,
        currency,
        razorpaySubscriptionId: opts.subscriptionId,
        razorpayInvoiceId: opts.invoiceId || null,
        interval: opts.interval || null,
        couponCode: opts.coupon || null,
        refunds: [],
        amountRefunded: 0,
        status: "captured",
      },
      $set: { paidAt: opts.paidAt || new Date(), ...(opts.method ? { method: opts.method } : {}) },
    },
    { upsert: true },
  );
}

/** Pull the paid invoices of a subscription into the ledger (used by the direct check and the admin "Sync"). */
export async function syncSubscriptionInvoices(subscriptionId: string, user: { _id: Types.ObjectId | string; email?: string }, notes: Record<string, string> = {}) {
  try {
    const inv = await fetchInvoices(subscriptionId);
    for (const i of inv.items || []) {
      if (i.status !== "paid" || !i.payment_id) continue;
      await recordSubscriptionCharge({
        userId: String(user._id),
        email: user.email,
        subscriptionId,
        paymentId: i.payment_id,
        invoiceId: i.id,
        amount: i.amount_paid ?? i.amount ?? 0,
        currency: i.currency || "INR",
        paidAt: i.paid_at ? new Date(i.paid_at * 1000) : null,
        interval: notes.interval || null,
        coupon: notes.coupon || null,
      });
    }
  } catch (err) {
    console.error("[payments] invoice sync failed", err instanceof RazorpayError ? err.description : err);
  }
}

// ── add-on purchases (one-time payment links) ────────────────────────────────────────────────────────

export function addonPrice(priceInr: number, currency: Currency, usdRate: number) {
  return currency === "inr" ? priceInr : usdFromInr(priceInr, usdRate);
}

export async function startAddonPurchase(user: { _id: Types.ObjectId; email: string; name: string }, addonKey: string, currency: Currency, usdRate: number) {
  await connectDB();
  const addon = await Addon().findOne({ key: addonKey, active: true }).lean();
  if (!addon) throw new HttpError(404, "This add-on isn't available.");
  const amount = addonPrice(addon.priceInr, currency, usdRate);
  const link = await createPaymentLink({
    amountMinor: toMinorUnits(amount),
    currency: currency === "inr" ? "INR" : "USD",
    description: `${addon.name}${addon.durationDays ? ` (${addon.durationDays} days)` : " (lifetime)"}`,
    email: user.email,
    name: user.name,
    callbackUrl: absoluteUrl("/user/subscription?addon=paid"),
    notes: { userId: String(user._id), addonKey: addon.key, site: "typingyatra" },
  });
  await Payment().create({
    user: user._id,
    email: user.email,
    provider: "razorpay",
    type: "addon",
    status: "created",
    amount: toMinorUnits(amount),
    currency: currency === "inr" ? "INR" : "USD",
    paymentLinkId: link.id,
    addonKey: addon.key,
    refunds: [],
  });
  return link.short_url;
}

/**
 * Finish a paid add-on purchase: mark the payment captured and create the grant (once — the grant is unique per
 * payment). Called by the webhook (payment_link.paid) and by the direct check.
 */
export async function completeAddonPayment(p: PaymentDoc, razorpayPaymentId: string, method?: string | null) {
  await connectDB();
  const updated = await Payment().findOneAndUpdate(
    { _id: p._id, status: "created" },
    { $set: { status: "captured", razorpayPaymentId, method: method || null, paidAt: new Date() } },
    { new: true },
  ).lean();
  const pay = updated || (await Payment().findById(p._id).lean());
  if (!pay || !pay.user || !pay.addonKey) return;
  if (await Grant().exists({ payment: pay._id })) return;
  const addon = await Addon().findOne({ key: pay.addonKey }).lean();
  await grantTo([pay.user], { kind: "addon", addonKey: pay.addonKey, days: addon?.durationDays || null, source: "purchase", payment: pay._id, note: "Purchased" }).catch(
    (e) => console.error("[payments] grant after purchase failed", e),
  );
}

/** Check the member's open add-on payment links (last 2 days) with Razorpay. */
export async function syncOpenAddonPayments(userId: Types.ObjectId | string) {
  await connectDB();
  const open = await Payment()
    .find({ user: new Types.ObjectId(String(userId)), type: "addon", status: "created", createdAt: op({ $gt: new Date(Date.now() - 2 * 86400000) }) })
    .limit(5)
    .lean();
  for (const p of open) {
    if (!p.paymentLinkId) continue;
    try {
      const link = await fetchPaymentLink(p.paymentLinkId);
      if (link.status === "paid") {
        const paid = link.payments?.find((x) => x.status === "captured") || link.payments?.[0];
        if (paid) await completeAddonPayment(p, paid.payment_id, paid.method);
      } else if (link.status === "expired" || link.status === "cancelled") {
        await Payment().updateOne({ _id: p._id, status: "created" }, { $set: { status: "failed" } });
      }
    } catch (err) {
      console.error("[payments] link sync failed", err instanceof RazorpayError ? err.description : err);
    }
  }
}

// ── refunds (admin) ──────────────────────────────────────────────────────────────────────────────────

export async function refund(paymentId: string, amountMinor: number | null, byAdmin: Types.ObjectId | string, reason: string) {
  await connectDB();
  const p = await Payment().findById(paymentId).lean();
  if (!p || !p.razorpayPaymentId) throw new HttpError(404, "Payment not found.");
  if (!["captured", "partially_refunded"].includes(p.status)) throw new HttpError(409, "Only received payments can be refunded.");
  const left = p.amount - (p.amountRefunded || 0);
  const amount = amountMinor ?? left;
  if (amount <= 0 || amount > left) throw new HttpError(400, `You can refund at most ${(left / 100).toFixed(2)} ${p.currency}.`);
  let r;
  try {
    r = await rzpRefund(p.razorpayPaymentId, amount === p.amount ? undefined : amount, { reason: reason.slice(0, 200), by: "typingyatra-admin" });
  } catch (err) {
    throw new HttpError(502, `Razorpay refused the refund: ${err instanceof RazorpayError ? err.description : "unknown error"}`);
  }
  const refunded = (p.amountRefunded || 0) + amount;
  await Payment().updateOne(
    { _id: p._id },
    {
      $set: { amountRefunded: refunded, status: refunded >= p.amount ? "refunded" : "partially_refunded" },
      $push: { refunds: { id: r.id, amount, at: new Date(), by: new Types.ObjectId(String(byAdmin)), reason } },
    },
  );
  return { refundId: r.id, amount, currency: p.currency, full: refunded >= p.amount, payment: p };
}

/** Webhook helper: a captured payment entity for one of our payment links. */
export async function handlePaymentLinkPaid(linkId: string, payment: RzpPayment | undefined) {
  await connectDB();
  const p = await Payment().findOne({ paymentLinkId: linkId }).lean();
  if (!p) return; // not ours (shared Razorpay account)
  if (payment?.id) await completeAddonPayment(p, payment.id, payment.method);
}
