import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * Practice certificate. Issued only from a saved, server-checked result that
 * was a PASS at the official duration in Real Exam Mode. Publicly verifiable
 * at /verify/<code>. Clearly labelled "practice certificate".
 */
export interface CertificateDoc {
  _id: Types.ObjectId;
  code: string;
  user: Types.ObjectId;
  result: Types.ObjectId;
  name: string;
  examId: string;
  examName: string;
  language: string;
  netWpm: number;
  wpm: number;
  accuracy: number;
  durationSec: number;
  issuedAt: Date;
  revoked: boolean;
  revokedReason?: string | null;
}

const CertificateSchema = new Schema<CertificateDoc>(
  {
    code: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    result: { type: Schema.Types.ObjectId, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    examId: { type: String, required: true, maxlength: 80 },
    examName: { type: String, required: true, maxlength: 120 },
    language: { type: String, default: "english" },
    netWpm: Number,
    wpm: Number,
    accuracy: Number,
    durationSec: Number,
    issuedAt: { type: Date, default: () => new Date() },
    revoked: { type: Boolean, default: false },
    revokedReason: { type: String, default: null },
  },
  { versionKey: false },
);
CertificateSchema.index({ user: 1, examId: 1, issuedAt: -1 });

export const Certificate = () => getModel<CertificateDoc>("Certificate", CertificateSchema, "certificates");
