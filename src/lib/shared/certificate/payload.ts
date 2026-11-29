/**
 * The exact text that is signed for a certificate. Any change to any field —
 * name, speed, accuracy, date — makes the signature invalid.
 * Version 1: "TY-CERT-1|code|name|kind|examName|language|netWpm|accuracy|durationSec|passed|issuedAt".
 */
export interface CertSigned {
  code: string;
  name: string;
  kind: string;
  examName?: string | null;
  language: string;
  netWpm: number;
  accuracy: number;
  durationSec: number;
  passed?: boolean | null;
  issuedAt: string | Date;
}

const clean = (s: string) => s.normalize("NFC").replace(/\|/g, "/").trim();

export function certPayload(c: CertSigned): string {
  return [
    "TY-CERT-1",
    c.code,
    clean(c.name),
    c.kind,
    clean(c.examName ?? ""),
    c.language,
    (Math.round(c.netWpm * 10) / 10).toFixed(1),
    (Math.round(c.accuracy * 10) / 10).toFixed(1),
    String(Math.round(c.durationSec)),
    c.passed == null ? "-" : c.passed ? "pass" : "fail",
    new Date(c.issuedAt).toISOString(),
  ].join("|");
}

/** Short, human-checkable form of the signature printed on the certificate. */
export function securityHash(sig: string | null | undefined): string {
  const t = (sig ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20).toUpperCase();
  return t.length >= 4 ? t.match(/.{1,4}/g)!.join("-") : "LEGACY";
}

/** Certificate numbers: TY-XXXXX-XXXXX (new) or TH-XXXXX-XXXXX (issued before v2.5). */
export const CERT_CODE_RE = /^T[HY]-[2-9A-Z]{5}-[2-9A-Z]{5}$/;
