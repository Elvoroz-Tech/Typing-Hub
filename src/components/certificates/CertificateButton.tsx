"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Download, ExternalLink } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";

/** Certificate rules shown to users — the server enforces the same ones. */
export const CERT_MIN_SECONDS = 60;
export const CERT_MIN_ACCURACY = 90;

export const certEligible = (r: { elapsedSec: number; accuracy: number }, kind: string) => kind !== "game" && r.elapsedSec >= CERT_MIN_SECONDS - 0.5 && r.accuracy >= CERT_MIN_ACCURACY;

/** Offer a signed certificate after an eligible test (≥ 1 min, ≥ 90% accuracy, signed in). */
export function CertificateButton({ resultId, label, saving }: { resultId?: string; label: string; saving?: boolean }) {
  const { user } = useAuth();
  const { L } = useI18n();
  const [state, setState] = useState<{ code?: string; error?: string; note?: string; busy?: boolean }>({});
  if (!user) {
    return (
      <div className="th-panel th-certcta">
        <Award size={22} aria-hidden="true" />
        <p>{L(`This ${label} qualifies for a free Typing Yatra certificate. Sign in and take a test of 1 minute or more at 90%+ accuracy to get one with your name.`, `यह ${label} मुफ़्त Typing Yatra प्रमाणपत्र के योग्य है। साइन इन करें और 90%+ सटीकता के साथ 1 मिनट या उससे लंबा टेस्ट दें।`)}</p>
        <Link className="th-btn th-btn-sm" href="/user/auth/signup">{L("Create free account", "मुफ़्त खाता बनाएँ")}</Link>
      </div>
    );
  }
  const issue = async () => {
    if (!resultId) return setState({ error: L("Your result is still saving — try again in a moment.", "परिणाम सहेजा जा रहा है — थोड़ी देर में फिर कोशिश करें।") });
    setState({ busy: true });
    const res = await api<{ code: string; message?: string }>("/api/certificates", { body: { resultId } });
    setState(res.ok ? { code: res.data.code, note: res.data.message } : { error: res.data.message || "Could not issue the certificate." });
  };
  return (
    <div className="th-panel th-certcta">
      <Award size={22} aria-hidden="true" />
      {state.code ? (
        <>
          <p>
            {state.note ?? L("Your signed certificate is ready.", "आपका हस्ताक्षरित प्रमाणपत्र तैयार है।")} <strong className="th-mono">{state.code}</strong>
          </p>
          <a className="th-btn th-btn-primary th-btn-sm" href={`/api/certificates/${state.code}/pdf`} download><Download size={15} aria-hidden="true" /> PDF</a>
          <Link className="th-btn th-btn-sm" href={`/verify/${state.code}`}><ExternalLink size={15} aria-hidden="true" /> {L("View & share", "देखें और शेयर करें")}</Link>
        </>
      ) : (
        <>
          <p>{L(`Well done — this ${label} earns a digitally signed Typing Yatra certificate with your name.`, `बहुत बढ़िया — इस ${label} पर आपको आपके नाम का डिजिटल हस्ताक्षरित प्रमाणपत्र मिलता है।`)}</p>
          <button className="th-btn th-btn-primary th-btn-sm" onClick={issue} disabled={state.busy || saving}>
            {state.busy ? L("Signing…", "हस्ताक्षर हो रहे हैं…") : L("Get my certificate", "मेरा प्रमाणपत्र पाएँ")}
          </button>
        </>
      )}
      {state.error && <p className="th-small" style={{ color: "var(--th-ribbon)", flexBasis: "100%" }}>{state.error}</p>}
    </div>
  );
}
