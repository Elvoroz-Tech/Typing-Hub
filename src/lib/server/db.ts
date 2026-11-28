import "server-only";
import mongoose from "mongoose";
import { env } from "./env";

/**
 * Cached Mongoose connection.
 * Serverless functions (Vercel) re-use a warm container between requests, so
 * we keep the connection promise on globalThis instead of reconnecting every
 * request. Works identically on a long-running VPS process.
 */
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const g = globalThis as unknown as { __mongoose?: Cache };
const cache: Cache = g.__mongoose ?? (g.__mongoose = { conn: null, promise: null });

mongoose.set("strictQuery", true);
// Never let user-controlled objects become query operators ({ $gt: "" } etc.)
mongoose.set("sanitizeFilter", true);

/**
 * Mark a query-operator object that OUR code builds as trusted.
 * With sanitizeFilter on, Mongoose rewrites `{ expiresAt: { $gt: now } }` to
 * `{ expiresAt: { $eq: { $gt: now } } }` — which silently matches nothing.
 * Wrap every operator value you write yourself: `{ expiresAt: op({ $gt: now }) }`.
 * Never wrap values that come from a request body.
 */
export const op = <T extends Record<string, unknown>>(o: T): T => mongoose.trusted(o) as T;

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(env().MONGODB_URI, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 30000,
        autoIndex: env().NODE_ENV !== "production",
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

/** Model name helper — collection names are tied to DB_COLLECTION_PREFIX, never to the display name. */
export const modelName = (base: string) => `${env().DB_COLLECTION_PREFIX}_${base}`;
