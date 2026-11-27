import "server-only";
import { TYPING_LANGS, type TypingLang } from "@/lib/shared/languages";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/** Best score per (user, exam, language). Same collection as the legacy backend. */
export interface LeaderboardEntryDoc {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  displayName: string;
  examId: string;
  examName: string;
  language: TypingLang;
  wpm: number;
  accuracy: number;
  netWPM?: number | null;
  passed: boolean;
  achievedAt: Date;
}

const LeaderboardEntrySchema = new Schema<LeaderboardEntryDoc>(
  {
    user: { type: Schema.Types.ObjectId, required: true, index: true },
    displayName: { type: String, required: true, trim: true, maxlength: 60 },
    examId: { type: String, required: true, index: true, maxlength: 80 },
    examName: { type: String, required: true, maxlength: 120 },
    language: { type: String, enum: [...TYPING_LANGS], default: "english" },
    wpm: { type: Number, required: true, min: 0, max: 300 },
    accuracy: { type: Number, required: true, min: 0, max: 100 },
    netWPM: { type: Number, default: null },
    passed: { type: Boolean, default: false },
    achievedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

LeaderboardEntrySchema.index({ user: 1, examId: 1, language: 1 }, { unique: true });
LeaderboardEntrySchema.index({ examId: 1, language: 1, wpm: -1 });

export const LeaderboardEntry = () => getModel<LeaderboardEntryDoc>("LeaderboardEntry", LeaderboardEntrySchema);
