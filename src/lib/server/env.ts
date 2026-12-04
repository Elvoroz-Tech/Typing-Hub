import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once at first use.
 * Missing OPTIONAL integrations (Twilio Email, Cloudinary, Stripe, Google) never
 * crash the app — the matching feature responds 503 instead.
 */
const bool = z
  .string()
  .optional()
  .transform((v) => (v ? ["1", "true", "yes", "on"].includes(v.toLowerCase()) : false));

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  /** Fixed prefix for Mongo collection names. NEVER change after launch. */
  // Must equal the value the live data was created with (collections are `<prefix>_<model>`). Live: TypingYatra.
  DB_COLLECTION_PREFIX: z.string().default("TypingYatra"),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_ADMIN_SECRET: z.string().min(32).optional(),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOCK_TIME_MIN: z.coerce.number().int().positive().default(30),

  /** Shared secret Vercel Cron / the VPS scheduler sends as Bearer token. */
  CRON_SECRET: z.string().min(16).optional(),
  /** Signs certificates (Ed25519 key is derived from it). Set once, never change — old certificates would stop verifying. Falls back to JWT_SECRET. */
  CERT_SIGNING_SECRET: z.string().min(32).optional(),

  /** twilio = Twilio Email API (production) · console = print to the server log (local dev). */
  EMAIL_PROVIDER: z.enum(["twilio", "console"]).default("console"),
  TWILIO_EMAIL_API_KEY: z.string().optional(),
  TWILIO_EMAIL_API_SECRET: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_FROM_NAME: z.string().optional(),
  /** Shown at the bottom of every email ("Questions? Write to …"). */
  CONTACT_EMAIL: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  /** Which payment provider handles paid plans. Razorpay is the default. */
  PAYMENT_PROVIDER: z.enum(["razorpay", "stripe"]).default("razorpay"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_PLAN_PRO_INR: z.string().optional(),
  RAZORPAY_PLAN_PRO_USD: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_PRO_USD: z.string().optional(),
  STRIPE_PRICE_PRO_INR: z.string().optional(),

  /** Admin bootstrap: first admin can only be created with this one-time key. */
  ADMIN_BOOTSTRAP_KEY: z.string().min(24).optional(),

  /** Comma-separated list of extra allowed origins for state-changing requests. */
  EXTRA_ALLOWED_ORIGINS: z.string().optional(),

  /** VPS-only behaviour toggles (off on Vercel). */
  ENABLE_REALTIME: bool,
  TRUST_PROXY_HEADERS: bool,
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  if (cached) return cached;
  // Treat KEY="" exactly like an unset variable (common in copied .env files).
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment — ${msg}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProd = () => process.env.NODE_ENV === "production";
