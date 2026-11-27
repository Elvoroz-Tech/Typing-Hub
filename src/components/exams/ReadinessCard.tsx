"use client";

import { useEffect, useState } from "react";
import { Gauge, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { readiness, type Readiness } from "@/lib/shared/readiness";
import { getAttempts } from "@/lib/client/examHistory";
import { useI18n } from "@/components/providers/I18nProvider";

/** Readiness for one exam + language. `refresh` changes after each attempt. */
export function ReadinessCard({ examId, lang, refresh = 0 }: { examId: string; lang: string; refresh?: number }) {
  const { t, L } = useI18n();
  const [r, setR] = useState<Readiness | null>(null);
  useEffect(() => setR(readiness(getAttempts(), examId, lang)), [examId, lang, refresh]);
  if (!r) return null;
  const label = r.level === "ready" ? t("ready.ready") : r.level === "almost" ? t("ready.almost") : r.level === "notYet" ? t("ready.notYet") : null;
  const T = r.trend === "up" ? TrendingUp : r.trend === "down" ? TrendingDown : Minus;
  return (
    <div className={`th-ready is-${r.level}`}>
      <Gauge size={22} aria-hidden="true" />
      <div>
        <strong>{t("ready.title")}{label ? `: ${label}` : ""}</strong>
        {r.level === "noData" ? (
          <p>{t("ready.noData")} {r.attempts > 0 && L(`(${r.attempts} so far)`, `(अब तक ${r.attempts})`)}</p>
        ) : (
          <p>
            {t("ready.summary", { p: r.passes, n: r.attempts })}{" "}
            <span className="th-ready-trend"><T size={14} aria-hidden="true" /> {r.trend === "up" ? L("improving", "सुधार") : r.trend === "down" ? L("dropping", "गिरावट") : L("steady", "स्थिर")}</span>
            {r.level !== "ready" && (r.errorsMain ? <> {t("ready.blockErrors")}</> : r.speedGap > 0 ? <> {t("ready.blockSpeed", { n: r.speedGap })}</> : null)}
            {!r.usedRealExam && <span className="th-faint"> {L("Tip: Real Exam Mode attempts give a truer score.", "सुझाव: असली परीक्षा मोड वाले प्रयास ज़्यादा सही स्कोर देते हैं।")}</span>}
          </p>
        )}
      </div>
    </div>
  );
}
