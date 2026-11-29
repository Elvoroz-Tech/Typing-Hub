import type { Metadata } from "next";
import "@fontsource/cormorant-garamond/600-italic.css";
import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/lexend/400.css";
import "@fontsource/lexend/600.css";
import "@fontsource/lexend/700.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-devanagari/700.css";
import { lookupCertificate } from "@/lib/server/certLookup";
import { certPublicKey } from "@/lib/server/certSign";
import { certificateSvg } from "@/lib/shared/certificate/design";
import { securityHash } from "@/lib/shared/certificate/payload";
import { CertificateView } from "@/components/certificates/CertificateView";
import { VerifyForm } from "@/components/certificates/VerifyForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify certificate",
  description: "Check that a Typing Yatra certificate is genuine.",
  robots: { index: false, follow: false },
};

export default async function VerifyPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ s?: string }> }) {
  const { code: raw } = await params;
  const { s } = await searchParams;
  const code = decodeURIComponent(raw).trim().toUpperCase();
  let cert: Awaited<ReturnType<typeof lookupCertificate>> = null;
  try {
    cert = await lookupCertificate(code);
  } catch {
    cert = null;
  }
  return (
    <div className="th-container th-page th-verify">
      <h1>Verify certificate · प्रमाणपत्र सत्यापन</h1>
      {cert ? (
        <CertificateView
          svg={certificateSvg(cert)}
          c={{
            code: cert.code,
            name: cert.name,
            kind: cert.kind,
            examName: cert.examName ?? null,
            language: cert.language,
            netWpm: cert.netWpm,
            accuracy: cert.accuracy,
            durationSec: cert.durationSec,
            passed: cert.passed ?? null,
            issuedAt: String(cert.issuedAt),
            status: cert.status,
            revokedReason: cert.revokedReason,
            hash: securityHash(cert.sig),
            qrMismatch: !!s && !!cert.sig && !cert.sig.startsWith(s),
            keyFingerprint: certPublicKey().fingerprint,
          }}
        />
      ) : (
        <>
          <p className="th-toast-inline">No certificate found for “{code}”. Check the number and try again. · इस नंबर का कोई प्रमाणपत्र नहीं मिला।</p>
          <VerifyForm />
        </>
      )}
    </div>
  );
}
