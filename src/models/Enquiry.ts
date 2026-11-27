import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

export interface EnquiryDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "read" | "replied" | "spam";
  ip?: string;
  createdAt: Date;
}

const EnquirySchema = new Schema<EnquiryDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    status: { type: String, enum: ["new", "read", "replied", "spam"], default: "new" },
    ip: { type: String, select: false },
  },
  { timestamps: true },
);

export const Enquiry = () => getModel<EnquiryDoc>("ContactEnquiry", EnquirySchema, "contact_enquiries");
