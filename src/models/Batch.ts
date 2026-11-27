import "server-only";
import { Schema, Types } from "mongoose";
import { getModel } from "./_util";

/**
 * Coaching-institute batch (feature flag NEXT_PUBLIC_ENABLE_INSTITUTES).
 * A teacher (any signed-in user) creates a batch, shares the join code,
 * assigns exam tests and sees each student's best attempt per assignment.
 */
export interface BatchDoc {
  _id: Types.ObjectId;
  name: string;
  institute?: string;
  code: string;
  owner: Types.ObjectId;
  members: Types.ObjectId[];
  assignments: { _id: Types.ObjectId; title: string; examId: string; language: string; dueAt?: Date | null; createdAt: Date }[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AssignmentSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 120 },
    examId: { type: String, required: true, maxlength: 80 },
    language: { type: String, default: "english", maxlength: 20 },
    dueAt: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: true },
);

const BatchSchema = new Schema<BatchDoc>(
  {
    name: { type: String, required: true, maxlength: 80 },
    institute: { type: String, maxlength: 120 },
    code: { type: String, required: true, unique: true, index: true },
    owner: { type: Schema.Types.ObjectId, required: true, index: true },
    members: { type: [Schema.Types.ObjectId], default: [], index: true },
    assignments: { type: [AssignmentSchema], default: [] },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

export const Batch = () => getModel<BatchDoc>("Batch", BatchSchema, "batches");
