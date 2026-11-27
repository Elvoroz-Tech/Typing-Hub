import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * One row per completed test. Replaces the legacy unbounded `testHistory`
 * array on the user document (which grew without limit and slowed every
 * user read). Indexed for the analytics page.
 */
export interface TestResultDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  kind: "practice" | "exam" | "drill" | "daily" | "game";
  examId?: string | null;
  mode?: string;
  language: string;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  netWpm?: number | null;
  accuracy: number;
  consistency?: number | null;
  correctChars: number;
  errorChars: number;
  totalChars: number;
  passed?: boolean | null;
  mistakes?: { full: number; half: number } | null;
  problemKeys?: Record<string, number>;
  createdAt: Date;
}

const TestResultSchema = new Schema<TestResultDoc>(
  {
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ["practice", "exam", "drill", "daily", "game"], default: "practice" },
    examId: { type: String, default: null, maxlength: 80 },
    mode: { type: String, maxlength: 40 },
    language: { type: String, default: "english", maxlength: 20 },
    durationSec: { type: Number, required: true, min: 1, max: 7200 },
    wpm: { type: Number, required: true, min: 0, max: 300 },
    rawWpm: { type: Number, default: 0, min: 0, max: 400 },
    netWpm: { type: Number, default: null },
    accuracy: { type: Number, required: true, min: 0, max: 100 },
    consistency: { type: Number, default: null },
    correctChars: { type: Number, default: 0, min: 0 },
    errorChars: { type: Number, default: 0, min: 0 },
    totalChars: { type: Number, default: 0, min: 0 },
    passed: { type: Boolean, default: null },
    mistakes: { full: Number, half: Number },
    problemKeys: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

TestResultSchema.index({ user: 1, createdAt: -1 });
TestResultSchema.index({ user: 1, kind: 1, createdAt: -1 });

export const TestResult = () => getModel<TestResultDoc>("TestResult", TestResultSchema, "test_results");
