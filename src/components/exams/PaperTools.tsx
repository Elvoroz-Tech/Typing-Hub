"use client";

import { useEffect, useState } from "react";
import { Printer, Smartphone, X } from "lucide-react";
import QRCode from "qrcode";
import { useI18n } from "@/components/providers/I18nProvider";
import { usePrint } from "@/components/ui/PrintPortal";
import { siteConfig } from "@/config/site";

/**
 * Paper mode helpers (Delhi Police HCM types from a printed sheet):
 *  - Print the passage (A4, big font, line numbers) → Save as PDF or print.
 *  - Open the same passage on a phone via QR. The passage is regenerated on
 *    the phone from its seed, so nothing is uploaded or stored.
 */
export function PaperTools({ text, title, hindi, readUrl }: { text: string; title: string; hindi?: boolean; readUrl: string }) {
  const { t } = useI18n();
  const { print, portal } = usePrint();
  const [qr, setQr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const url = readUrl.startsWith("http") ? readUrl : `${window.location.origin}${readUrl}`;
    QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: "M" }).then(setQr).catch(() => setQr(null));
  }, [open, readUrl]);

  const lines = text.match(/.{1,80}(\s|$)/g) || [text];
  const doc = (
    <div className="th-print-doc">
      <h1>{title}</h1>
      <div className="th-print-meta">{siteConfig.name} · {new Date().toLocaleDateString("en-IN")}</div>
      <div className={`th-print-passage${hindi ? " th-hindi" : ""}`}>
        {lines.map((l, i) => (
          <div key={i}><span className="th-ln">{String(i + 1).padStart(2, "0")}</span>{l}</div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="th-paper-tools">
      {portal}
      <button type="button" className="th-btn" onClick={() => print(doc, title)}>
        <Printer size={17} aria-hidden="true" /> {t("run.printPassage")}
      </button>
      <button type="button" className="th-btn" onClick={() => setOpen(true)}>
        <Smartphone size={17} aria-hidden="true" /> {t("run.phonePassage")}
      </button>
      {open && (
        <div className="th-qr-pop" role="dialog" aria-label={t("run.phonePassage")}>
          <button type="button" className="th-icon-btn th-qr-close" onClick={() => setOpen(false)} aria-label={t("common.close")}><X size={18} /></button>
          {qr ? <img src={qr} alt="QR code" width={240} height={240} /> : <div className="th-chart-skel" style={{ width: 240, height: 240 }} />}
          <p className="th-small">{t("run.phoneScan")}</p>
          <a className="th-small" href={readUrl} target="_blank" rel="noopener">{readUrl.length > 60 ? `${readUrl.slice(0, 60)}…` : readUrl}</a>
        </div>
      )}
    </div>
  );
}
