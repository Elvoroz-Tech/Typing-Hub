import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * Admin-managed passages:
 *  - kind "exam": extra exam-style passages (hand-written or AI batch).
 *  - kind "current-affairs": monthly GK passages with quiz facts.
 * AI-generated passages always start as "pending" and need admin approval.
 */
export interface PassageDoc {
  _id: Types.ObjectId;
  kind: "exam" | "current-affairs";
  style: "official" | "legal" | "general" | "news" | "data" | "medical";
  language: string;
  title?: string;
  text: string;
  facts?: { q: string; options: string[]; answer: number }[];
  month?: string | null; // "2026-11" for current affairs
  status: "pending" | "approved" | "rejected";
  source: "admin" | "claude" | "openai" | "generator";
  hash: string;
  uses: number;
  /** v2.8.0: only members with the premium_mocks ability (Exam Mock Pack add-on) receive it. */
  premium?: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const PassageSchema = new Schema<PassageDoc>(
  {
    kind: { type: String, enum: ["exam", "current-affairs"], required: true, index: true },
    style: { type: String, enum: ["official", "legal", "general", "news", "data", "medical"], default: "general" },
    language: { type: String, default: "english", index: true },
    title: { type: String, maxlength: 140 },
    text: { type: String, required: true, maxlength: 12000 },
    facts: [{ q: String, options: [String], answer: Number, _id: false }],
    month: { type: String, default: null },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    source: { type: String, enum: ["admin", "claude", "openai", "generator"], default: "admin" },
    hash: { type: String, required: true, unique: true },
    uses: { type: Number, default: 0 },
    premium: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true, versionKey: false },
);
PassageSchema.index({ kind: 1, status: 1, language: 1, style: 1, createdAt: -1 });

export const Passage = () => getModel<PassageDoc>("Passage", PassageSchema, "passages");
