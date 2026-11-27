import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

export const EXAM_EVENT_TYPES = [
  "notification",
  "application-open",
  "application-close",
  "admit-card",
  "exam-date",
  "result",
  "other",
] as const;
export type ExamEventType = (typeof EXAM_EVENT_TYPES)[number];

export interface ExamCalendarEventDoc {
  _id: Types.ObjectId;
  examId: string;
  examName: string;
  eventType: ExamEventType;
  eventDate: Date;
  description?: string;
  officialLink?: string;
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const ExamCalendarEventSchema = new Schema<ExamCalendarEventDoc>(
  {
    examId: { type: String, required: true, trim: true, index: true, maxlength: 80 },
    examName: { type: String, required: true, trim: true, maxlength: 120 },
    eventType: { type: String, enum: EXAM_EVENT_TYPES, required: true },
    eventDate: { type: Date, required: true },
    description: { type: String, trim: true, maxlength: 300 },
    officialLink: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

ExamCalendarEventSchema.index({ isActive: 1, eventDate: 1 });

export const ExamCalendarEvent = () =>
  getModel<ExamCalendarEventDoc>("ExamCalendarEvent", ExamCalendarEventSchema);
