import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";
import { modelName } from "@/lib/server/db";

/**
 * Money received through this site (v2.8.0) — subscription charges and add-on purchases — and refunds.
 * Filled from the Razorpay webhook and from direct checks (invoices of a subscription, payment links). The Razorpay
 * account is shared with other projects, so ONLY payments created by this site are recorded here.
 * Amounts are in the smallest unit (paise / cents).
 */
export interface PaymentDoc {
  _id: Types.ObjectId;
  user?: Types.ObjectId | null;
  email?: string;
  provider: "razorpay";
  type: "subscription" | "addon";
  status: "created" | "captured" | "failed" | "refunded" | "partially_refunded";
  amount: number;
  amountRefunded: number;
  currency: "INR" | "USD";
  razorpayPaymentId?: string | null;
  razorpaySubscriptionId?: string | null;
  razorpayInvoiceId?: string | null;
  paymentLinkId?: string | null;
  addonKey?: string | null;
  couponCode?: string | null;
  interval?: string | null;
  method?: string | null;
  paidAt?: Date | null;
  refunds: { id: string; amount: number; at: Date; by?: Types.ObjectId | null; reason?: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<PaymentDoc>(
  {
    user: { type: Schema.Types.ObjectId, default: null, index: true },
    email: { type: String, default: "", lowercase: true },
    provider: { type: String, enum: ["razorpay"], default: "razorpay" },
    type: { type: String, enum: ["subscription", "addon"], required: true },
    status: { type: String, enum: ["created", "captured", "failed", "refunded", "partially_refunded"], default: "created", index: true },
    amount: { type: Number, required: true },
    amountRefunded: { type: Number, default: 0 },
    currency: { type: String, enum: ["INR", "USD"], required: true },
    razorpayPaymentId: { type: String, default: null, index: { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: "string" } } } },
    razorpaySubscriptionId: { type: String, default: null, index: true },
    razorpayInvoiceId: { type: String, default: null },
    paymentLinkId: { type: String, default: null, index: { unique: true, partialFilterExpression: { paymentLinkId: { $type: "string" } } } },
    addonKey: { type: String, default: null },
    couponCode: { type: String, default: null },
    interval: { type: String, default: null },
    method: { type: String, default: null },
    paidAt: { type: Date, default: null },
    refunds: {
      type: [new Schema({ id: String, amount: Number, at: Date, by: Schema.Types.ObjectId, reason: String }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);
PaymentSchema.index({ createdAt: -1 });

export const Payment = () => getModel<PaymentDoc>(modelName("Payment"), PaymentSchema);
