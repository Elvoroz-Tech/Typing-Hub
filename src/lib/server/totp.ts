import "server-only";
import { createHmac, randomBytes, createCipheriv, createDecipheriv, createHash } from "node:crypto";
import { env } from "./env";

/**
 * RFC 6238 TOTP (SHA-1, 6 digits, 30 s) — compatible with Google
 * Authenticator, Authy, 1Password. Ported from the legacy utils/totp.js,
 * which was verified against the RFC test vectors.
 * Secrets are stored ENCRYPTED (AES-256-GCM, key derived from JWT_SECRET).
 */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  const rem = bits.length % 5;
  if (rem) out += B32[parseInt(bits.slice(bits.length - rem).padEnd(5, "0"), 2)];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const c of clean) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export const newTotpSecret = () => base32Encode(randomBytes(20));

function hotp(secret: Buffer, counter: number): string {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", secret).update(c).digest();
  const o = h[h.length - 1] & 0x0f;
  const code = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(code % 1_000_000).padStart(6, "0");
}

/** Accepts the current code and ±1 step (clock drift). */
export function verifyTotp(secretB32: string, code: string, now = Date.now()): boolean {
  return matchTotpStep(secretB32, code, now) !== null;
}

/**
 * The 30-second time step the code belongs to, or null. Callers store the last accepted step and refuse any step that
 * is not newer, so a code seen over someone's shoulder (or in a log) cannot be used a second time (v2.7.0).
 */
export function matchTotpStep(secretB32: string, code: string, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const key = base32Decode(secretB32);
  const step = Math.floor(now / 1000 / 30);
  for (const d of [-1, 0, 1]) if (hotp(key, step + d) === code) return step + d;
  return null;
}

export const otpauthUrl = (secret: string, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

// ── at-rest encryption ───────────────────────────────────────────────────
const key = () => createHash("sha256").update(`${env().JWT_ADMIN_SECRET || env().JWT_SECRET}::totp-at-rest`).digest();

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(stored: string): string | null {
  try {
    const [v, iv, tag, data] = stored.split(".");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
