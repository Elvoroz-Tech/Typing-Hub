import "server-only";
import { randomBytes } from "node:crypto";

/** Human-friendly code without look-alike characters (no 0/O, 1/I/L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function certificateCode(): string {
  const b = randomBytes(10);
  let s = "";
  for (let i = 0; i < 10; i++) s += ALPHABET[b[i]! % ALPHABET.length];
  return `TY-${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Rules for earning a certificate. */
export const CERT_RULES = {
  minSeconds: 60,
  minAccuracy: 90,
  /** result must be this fresh */
  maxAgeHours: 24,
  /** per user per day (anti-farming) */
  maxPerDay: 5,
  /** within this many days, a new certificate for the same test type needs a higher speed */
  improveWindowDays: 7,
  kinds: ["practice", "exam", "drill", "daily"] as const,
};

/** Same "test type" for the improve-or-reuse rule: an exam + language, or a kind + language. */
export const certCategory = (r: { kind: string; examId?: string | null; language: string }) => (r.kind === "exam" && r.examId ? `exam:${r.examId}:${r.language}` : `${r.kind}:${r.language}`);
