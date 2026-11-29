import "server-only";
import { connectDB } from "./db";
import { Certificate } from "@/models/Certificate";
import { verifyCertificate } from "./certSign";
import { siteConfig } from "@/config/site";
import { CERT_CODE_RE } from "@/lib/shared/certificate/payload";
import type { CertArtInput } from "@/lib/shared/certificate/design";

export type CertStatus = "valid" | "legacy" | "revoked" | "tampered";

export interface PublicCert extends CertArtInput {
  status: CertStatus;
  revokedReason?: string | null;
}

/** Look up a certificate and check its digital signature against the stored record. */
export async function lookupCertificate(rawCode: string): Promise<PublicCert | null> {
  const code = decodeURIComponent(rawCode).trim().toUpperCase();
  if (!CERT_CODE_RE.test(code)) return null;
  await connectDB();
  const c = await Certificate().findOne({ code }).select("code name kind examName language netWpm accuracy durationSec passed issuedAt revoked revokedReason sig").lean();
  if (!c) return null;
  const data = {
    code: c.code,
    name: c.name,
    kind: c.kind ?? "exam",
    examName: c.examName || null,
    language: c.language,
    netWpm: c.netWpm,
    accuracy: c.accuracy,
    durationSec: c.durationSec,
    passed: c.passed ?? (c.kind ? null : true),
    issuedAt: new Date(c.issuedAt).toISOString(),
  };
  const status: CertStatus = c.revoked ? "revoked" : !c.sig ? "legacy" : verifyCertificate({ ...data, examName: c.examName ?? "" }, c.sig) ? "valid" : "tampered";
  const host = siteConfig.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return { ...data, sig: c.sig ?? null, status, revokedReason: c.revokedReason ?? null, verifyUrl: `${siteConfig.url.replace(/\/$/, "")}/verify/${c.code}`, host };
}
