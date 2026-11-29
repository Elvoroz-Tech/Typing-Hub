import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * Typing certificate (v2.5+): issued from a saved, server-checked result of a
 * signed-in user — at least 1 minute and 90% accuracy, any test type except
 * games. Every certificate is signed with Ed25519 and is publicly verifiable
 * at /verify/<code>. Clearly labelled a practice certificate.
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
  /** exam:<id>:<lang> or <kind>:<lang> — for the improve-or-reuse rule */
  category?: string;
  /** practice | exam | drill | daily (v2.5+) */
  kind?: string;
  /** exam verdict at issue time (exam certificates) */
  passed?: boolean | null;
  /** Ed25519 signature over the certificate payload (base64url). Missing on legacy certificates. */
  sig?: string | null;
}

const CertificateSchema = new Schema<CertificateDoc>(
  {
    code: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    result: { type: Schema.Types.ObjectId, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    examId: { type: String, default: "", maxlength: 80 },
    examName: { type: String, default: "", maxlength: 120 },
    category: { type: String, default: "", maxlength: 120 },
    language: { type: String, default: "english" },
    netWpm: Number,
    wpm: Number,
    accuracy: Number,
    durationSec: Number,
    issuedAt: { type: Date, default: () => new Date() },
    revoked: { type: Boolean, default: false },
    revokedReason: { type: String, default: null },
    kind: { type: String, default: "exam" },
    passed: { type: Boolean, default: null },
    sig: { type: String, default: null },
  },
  { versionKey: false },
);
CertificateSchema.index({ user: 1, examId: 1, issuedAt: -1 });
CertificateSchema.index({ user: 1, issuedAt: -1 });
CertificateSchema.index({ user: 1, category: 1, issuedAt: -1 });

export const Certificate = () => getModel<CertificateDoc>("Certificate", CertificateSchema, "certificates");
