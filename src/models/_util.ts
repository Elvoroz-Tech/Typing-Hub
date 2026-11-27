import "server-only";
import mongoose, { type Schema, type Model } from "mongoose";

/** Register a model once (safe across hot reloads and warm serverless containers). */
export function getModel<T>(name: string, schema: Schema<T>, collection?: string): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema, collection);
}
