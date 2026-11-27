import type { Metadata } from "next";
import { connectDB } from "@/lib/server/db";
import { Certificate } from "@/models/Certificate";
import { CertificateView } from "@/components/certificates/CertificateView";
import { VerifyForm } from "@/components/certificates/VerifyForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify practice certificate",
  description: "Check that a typing practice certificate is genuine.",
  robots: { index: false, follow: false },
};

export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw).trim().toUpperCase();
  let cert: Awaited<ReturnType<typeof load>> = null;
  async function load() {
    if (!/^TH-[2-9A-Z]{5}-[2-9A-Z]{5}$/.test(code)) return null;
    await connectDB();
    return Certificate().findOne({ code }).select("code name examName language netWpm wpm accuracy durationSec issuedAt revoked").lean();
  }
  try {
    cert = await load();
  } catch {
    cert = null;
  }
  return (
    <div className="th-container th-page">
      <h1>Verify certificate · प्रमाणपत्र सत्यापन</h1>
      {cert ? (
        <CertificateView c={{ ...cert, issuedAt: new Date(cert.issuedAt).toISOString(), netWpm: cert.netWpm, wpm: cert.wpm, accuracy: cert.accuracy, durationSec: cert.durationSec }} />
      ) : (
        <>
          <p className="th-toast-inline">No valid certificate found for “{code}”. · इस नंबर का कोई मान्य प्रमाणपत्र नहीं मिला।</p>
          <VerifyForm />
        </>
      )}
    </div>
  );
}
