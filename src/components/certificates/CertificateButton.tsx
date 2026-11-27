"use client";

import { useState } from "react";
import Link from "next/link";
import { Award } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";

/** Shown after a PASS at full time in Real Exam Mode. */
export function CertificateButton({ resultId, examName }: { resultId?: string; examName: string }) {
  const { user } = useAuth();
  const { t, L } = useI18n();
  const [state, setState] = useState<{ code?: string; error?: string; busy?: boolean }>({});
  if (!user) {
    return (
      <div className="th-panel th-certcta">
        <Award size={22} aria-hidden="true" />
        <p>{L(`You passed ${examName} in Real Exam Mode! Sign in and pass again to get a free verifiable practice certificate.`, `आपने असली परीक्षा मोड में ${examName} पास किया! मुफ़्त सत्यापित अभ्यास प्रमाणपत्र के लिए साइन इन करके फिर पास करें।`)}</p>
        <Link className="th-btn th-btn-sm" href="/user/auth/signup">{L("Create free account", "मुफ़्त खाता बनाएँ")}</Link>
      </div>
    );
  }
  const issue = async () => {
    if (!resultId) return setState({ error: L("Result is still saving — try again in a moment.", "परिणाम सहेजा जा रहा है — थोड़ी देर में फिर कोशिश करें।") });
    setState({ busy: true });
    const res = await api<{ code: string; message?: string }>("/api/certificates", { body: { resultId } });
    setState(res.ok ? { code: res.data.code } : { error: res.data.message || "Could not issue the certificate." });
  };
  return (
    <div className="th-panel th-certcta">
      <Award size={22} aria-hidden="true" />
      {state.code ? (
        <p>
          {L("Your certificate is ready:", "आपका प्रमाणपत्र तैयार है:")} <Link href={`/verify/${state.code}`}><strong>{state.code}</strong></Link>
        </p>
      ) : (
        <>
          <p>{L("Great — you qualified at full time in Real Exam Mode.", "बहुत बढ़िया — आप असली परीक्षा मोड में पूरे समय पर पास हुए।")}</p>
          <button className="th-btn th-btn-primary th-btn-sm" onClick={issue} disabled={state.busy}>{t("res.certificate")}</button>
        </>
      )}
      {state.error && <p className="th-small" style={{ color: "var(--th-ribbon)" }}>{state.error}</p>}
    </div>
  );
}
