"use client";

import { Printer, BadgeCheck } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";
import { usePrint } from "@/components/ui/PrintPortal";
import { useI18n } from "@/components/providers/I18nProvider";

export interface CertData {
  code: string;
  name: string;
  examName: string;
  language: string;
  netWpm: number;
  wpm: number;
  accuracy: number;
  durationSec: number;
  issuedAt: string;
  revoked: boolean;
}

function Sheet({ c, qr }: { c: CertData; qr: string | null }) {
  return (
    <div className="th-cert">
      <div className="th-cert-brand">{siteConfig.name}</div>
      <div className="th-cert-kicker">Practice Certificate · अभ्यास प्रमाणपत्र</div>
      <p className="th-cert-line">This is to certify that</p>
      <div className="th-cert-name">{c.name}</div>
      <p className="th-cert-line">qualified a full-length practice attempt of</p>
      <div className="th-cert-exam">{c.examName}</div>
      <p className="th-cert-line">
        in {c.language === "hindi" ? "Hindi" : "English"} at a net speed of <strong>{c.netWpm} WPM</strong> with <strong>{c.accuracy}%</strong> accuracy ({Math.round(c.durationSec / 60)} minutes, Real Exam Mode).
      </p>
      <div className="th-cert-foot">
        <div>
          <div>Issued: {new Date(c.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</div>
          <div>Certificate No.: <strong>{c.code}</strong></div>
          <div>Verify: {siteConfig.url.replace(/^https?:\/\//, "")}/verify/{c.code}</div>
        </div>
        {qr && <img src={qr} alt="" width={110} height={110} />}
      </div>
      <p className="th-cert-note">Practice certificate issued by {siteConfig.publisher.name}. It is NOT an official qualification and is not issued by any recruiting body.</p>
    </div>
  );
}

export function CertificateView({ c }: { c: CertData }) {
  const { L } = useI18n();
  const { print, portal } = usePrint();
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(`${siteConfig.url}/verify/${c.code}`, { margin: 0, width: 220 }).then(setQr).catch(() => undefined);
  }, [c.code]);
  return (
    <div className="th-cert-wrap">
      {portal}
      {c.revoked ? (
        <p className="th-toast-inline">{L("This certificate has been revoked.", "यह प्रमाणपत्र रद्द कर दिया गया है।")}</p>
      ) : (
        <p className="th-cert-valid"><BadgeCheck size={20} aria-hidden="true" /> {L("Valid practice certificate", "मान्य अभ्यास प्रमाणपत्र")}</p>
      )}
      <Sheet c={c} qr={qr} />
      {!c.revoked && (
        <button className="th-btn th-btn-primary" onClick={() => print(<Sheet c={c} qr={qr} />, `Certificate ${c.code}`)}>
          <Printer size={17} aria-hidden="true" /> {L("Print / Save as PDF", "प्रिंट / PDF सहेजें")}
        </button>
      )}
    </div>
  );
}
