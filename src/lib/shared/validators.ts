import { z } from "zod";

/** Validation schemas shared by the browser forms and the API routes. */

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name is too long")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "Name can only contain letters, spaces, dots, hyphens and apostrophes");
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .refine((p) => /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p), {
    message: "Use at least one uppercase letter, one lowercase letter and one number",
  });
export const otpSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

export const signupSchema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password").max(128) });
export const emailOnlySchema = z.object({ email: emailSchema });
export const verifyEmailSchema = z.object({ email: emailSchema, otp: otpSchema });
export const resetPasswordSchema = z.object({ email: emailSchema, otp: otpSchema, password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });

export const preferencesSchema = z
  .object({
    theme: z.enum(["dark", "light", "system"]),
    sound: z.boolean(),
    handGuide: z.boolean(),
    keyboardLayout: z.enum(["qwerty", "inscript", "remington"]),
    defaultLanguage: z.enum(["english", "hindi"]),
    fontSize: z.number().int().min(14).max(40),
    /** Reservation category for category-wise pass/fail (optional, never shared). */
    category: z.enum(["UR", "EWS", "OBC", "SC", "ST", "PwBD", "ESM"]).nullable(),
    /** Interface language. */
    uiLanguage: z.enum(["en", "hi"]),
  })
  .partial();

export const profileUpdateSchema = z.object({
  name: nameSchema.optional(),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?\d{7,15})?$/, "Enter a valid phone number")
    .optional(),
});

export const testResultSchema = z.object({
  kind: z.enum(["practice", "exam", "drill", "daily", "game"]).default("practice"),
  examId: z.string().trim().max(80).regex(/^[a-z0-9_-]*$/).nullable().optional(),
  mode: z.string().trim().max(40).optional(),
  language: z.string().trim().max(20).default("english"),
  durationSec: z.number().min(1).max(7200),
  wpm: z.number().min(0).max(300),
  rawWpm: z.number().min(0).max(400).default(0),
  netWpm: z.number().min(0).max(300).nullable().optional(),
  accuracy: z.number().min(0).max(100),
  consistency: z.number().min(0).max(100).nullable().optional(),
  correctChars: z.number().int().min(0).max(100000),
  errorChars: z.number().int().min(0).max(100000),
  totalChars: z.number().int().min(0).max(200000),
  passed: z.boolean().nullable().optional(),
  mistakes: z.object({ full: z.number().min(0), half: z.number().min(0) }).nullable().optional(),
  problemKeys: z.record(z.string().max(4), z.number().int().min(0).max(10000)).optional(),
});
export type TestResultInput = z.infer<typeof testResultSchema>;

export const contactSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(4000),
  /** Honeypot — real users never fill this hidden field. */
  website: z.string().max(0).optional().or(z.literal("")),
});
