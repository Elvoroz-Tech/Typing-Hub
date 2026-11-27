import "server-only";
import { randomBytes } from "node:crypto";

/** Human-friendly code without look-alike characters (no 0/O, 1/I/L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function certificateCode(): string {
  const b = randomBytes(10);
  let s = "";
  for (let i = 0; i < 10; i++) s += ALPHABET[b[i]! % ALPHABET.length];
  return `TH-${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Minimum gap between two certificates for the same exam (anti-farming). */
export const CERT_COOLDOWN_DAYS = 30;
