"use client";

import { useRef, useState } from "react";
import { Download, Printer, Link2, Share2, BadgeCheck, ShieldAlert, ShieldCheck, Ban, KeyRound, ChevronDown } from "lucide-react";
import { usePrint } from "@/components/ui/PrintPortal";
import { useI18n } from "@/components/providers/I18nProvider";
import { toast } from "@/lib/client/alerts";

export interface CertViewData {
  code: string;
  name: string;
  kind: string;
  examName: string | null;
  language: string;
  netWpm: number;
  accuracy: number;
  durationSec: number;
  passed: boolean | null;
  issuedAt: string;
  status: "valid" | "legacy" | "revoked" | "tampered";
  revokedReason?: string | null;
  hash: string;
  qrMismatch: boolean;
  keyFingerprint: string;
}

/** JSON API route (plain link, not a page). */
const PUBLIC_KEY_URL = "/api/certificates/public-key";

const KIND: Record<string, string> = { practice: "Typing test", exam: "Exam-pattern test", drill: "Finger drill", daily: "Daily challenge" };

export function CertificateView({ c, svg }: { c: CertViewData; svg: string }) {
  const { L } = useI18n();
  const { print, portal } = usePrint();
  const art = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const ok = c.status === "valid" || c.status === "legacy";
  const url = typeof window !== "undefined" ? `${window.location.origin}/verify/${c.code}` : `/verify/${c.code}`;
  const issued = new Date(c.issuedAt);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Verification link copied", "success");
    } catch {
      toast("Couldn't copy — select the address bar instead", "error");
    }
  };
  const share = async () => {
    if (navigator.share) await navigator.share({ title: `Typing Yatra certificate ${c.code}`, text: `${c.name} — ${Math.round(c.netWpm)} WPM at ${c.accuracy}% accuracy`, url }).catch(() => undefined);
    else copy();
  };

  return (
    <div className="th-certv">
      {portal}
      <div className={`th-certv-status is-${c.status}${c.qrMismatch ? " is-warn" : ""}`} role="status">
        <span className="th-certv-ico" aria-hidden="true">
          {c.status === "valid" ? <ShieldCheck size={26} /> : c.status === "legacy" ? <BadgeCheck size={26} /> : c.status === "revoked" ? <Ban size={26} /> : <ShieldAlert size={26} />}
        </span>
        <div>
          <strong>
            {c.status === "valid" && L("Genuine certificate — digital signature verified", "असली प्रमाणपत्र — डिजिटल हस्ताक्षर सत्यापित")}
            {c.status === "legacy" && L("Genuine certificate (issued before digital signatures)", "असली प्रमाणपत्र (डिजिटल हस्ताक्षर से पहले जारी)")}
            {c.status === "revoked" && L("This certificate has been revoked", "यह प्रमाणपत्र रद्द कर दिया गया है")}
            {c.status === "tampered" && L("Warning: this record failed its signature check", "चेतावनी: यह रिकॉर्ड हस्ताक्षर जाँच में विफल रहा")}
          </strong>
          <span>
            {c.status === "valid" && `Signed by Typing Yatra with Ed25519 · security hash ${c.hash}. Compare every detail below with the document you were given.`}
            {c.status === "legacy" && "This certificate exists in our records. It was issued before signatures were added, so it has no security hash."}
            {c.status === "revoked" && (c.revokedReason || "It is no longer valid.")}
            {c.status === "tampered" && "Do not accept it. Please report the number to us."}
          </span>
          {c.qrMismatch && (
            <span className="th-certv-qrwarn">
              <ShieldAlert size={15} aria-hidden="true" /> {L("The QR code you scanned does not belong to this certificate. The document you have may be forged.", "आपने जो QR स्कैन किया वह इस प्रमाणपत्र का नहीं है। आपका दस्तावेज़ नकली हो सकता है।")}
            </span>
          )}
        </div>
      </div>

      {ok && (
        <div className="th-certv-actions">
          <a className="th-btn th-btn-primary" href={`/api/certificates/${c.code}/pdf`} download>
            <Download size={17} aria-hidden="true" /> {L("Download PDF", "PDF डाउनलोड करें")}
          </a>
          <button type="button" className="th-btn" onClick={() => print(<div className="th-certv-print" dangerouslySetInnerHTML={{ __html: svg }} />, `Certificate ${c.code}`)}>
            <Printer size={17} aria-hidden="true" /> {L("Print", "प्रिंट")}
          </button>
          <button type="button" className="th-btn" onClick={share}><Share2 size={17} aria-hidden="true" /> {L("Share", "शेयर")}</button>
          <button type="button" className="th-btn th-btn-ghost" onClick={copy}><Link2 size={17} aria-hidden="true" /> {L("Copy link", "लिंक कॉपी")}</button>
        </div>
      )}

      <div
        ref={art}
        className={`th-certv-art${ok ? "" : " is-void"}`}
        style={tilt ? ({ "--rx": `${tilt.y * -4}deg`, "--ry": `${tilt.x * 5}deg`, "--gx": `${50 + tilt.x * 40}%`, "--gy": `${50 + tilt.y * 40}%` } as React.CSSProperties) : undefined}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const b = art.current!.getBoundingClientRect();
          setTilt({ x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 });
        }}
        onPointerLeave={() => setTilt(null)}
      >
        <div className="th-certv-svg" dangerouslySetInnerHTML={{ __html: svg }} />
        <span className="th-certv-sheen" aria-hidden="true" />
        {!ok && <span className="th-certv-void" aria-hidden="true">{c.status === "revoked" ? "REVOKED" : "NOT VALID"}</span>}
      </div>

      <dl className="th-certv-facts">
        <div><dt>Issued to</dt><dd>{c.name}</dd></div>
        <div><dt>Test</dt><dd>{c.examName ? `${c.examName} pattern` : KIND[c.kind] ?? "Typing test"} · {c.language === "hindi" ? "Hindi" : "English"}</dd></div>
        <div><dt>Net speed</dt><dd>{Math.round(c.netWpm)} WPM</dd></div>
        <div><dt>Accuracy</dt><dd>{c.accuracy}%</dd></div>
        <div><dt>Test length</dt><dd>{c.durationSec >= 60 ? `${Math.round(c.durationSec / 60)} min` : `${c.durationSec} s`}</dd></div>
        {c.passed != null && <div><dt>Exam pace</dt><dd>{c.passed ? "Qualified" : "Practice attempt"}</dd></div>}
        <div><dt>Issued on</dt><dd>{issued.toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST</dd></div>
        <div><dt>Certificate no.</dt><dd className="th-mono">{c.code}</dd></div>
      </dl>

      <details className="th-certv-how">
        <summary><KeyRound size={16} aria-hidden="true" /> {L("How to check a Typing Yatra certificate is genuine", "कैसे जाँचें कि प्रमाणपत्र असली है")} <ChevronDown size={16} aria-hidden="true" /></summary>
        <ol>
          <li>Open <b>typingyatra.online/verify</b> yourself (don&apos;t trust a link someone sends) and enter the certificate number — or scan the QR code.</li>
          <li>The name, speed, accuracy, test length and date on the document must match this page <b>exactly</b>.</li>
          <li>The <b>security hash</b> printed at the bottom of the document must match: <span className="th-mono">{c.hash}</span>.</li>
          <li>Every certificate has its own background pattern and seal. Put the document next to the image above — the curves and the number in the seal ring must be identical.</li>
          <li>Tiny repeated text runs around the border and across the page with the certificate number{/[a-z]/i.test(c.name) ? " and name" : ""}. On a fake it is usually missing, blurred or wrong.</li>
          <li>
            For technical checks: every certificate is signed with an Ed25519 key. The PDF&apos;s metadata contains the signed data and the signature; the public key (fingerprint <span className="th-mono">{c.keyFingerprint}</span>) is at <a href={PUBLIC_KEY_URL}>{PUBLIC_KEY_URL}</a>.
          </li>
        </ol>
        <p className="th-small th-muted">Typing Yatra certificates record a practice test taken on typingyatra.online. They are not issued by any government recruiting body.</p>
      </details>
    </div>
  );
}
