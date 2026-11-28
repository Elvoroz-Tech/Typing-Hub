"use client";

import { useState } from "react";
import { FileDown, Calculator, CircleHelp } from "lucide-react";
import type { ExamScore, ReviewItem } from "@/lib/shared/scoring";
import { verdictFor } from "@/lib/shared/scoring";
import type { EngineResult } from "@/hooks/useTypingEngine";
import type { ErrorModel } from "@/data/exams";
import { explainMistake, formulaText, type Explanation } from "@/lib/shared/coach/explain";
import { CATEGORIES, type Category, type CategoryAllowance } from "@/lib/shared/categories";
import { useI18n } from "@/components/providers/I18nProvider";
import { usePrint } from "@/components/ui/PrintPortal";
import { withAI } from "@/lib/client/ai";
import { safeWord } from "@/lib/shared/ai/payload";
import { siteConfig } from "@/config/site";
import type { DictKey } from "@/i18n/dict";

interface Props {
  score: ExamScore;
  result: EngineResult;
  model: ErrorModel;
  examName: string;
  requiredWpm: number;
  allowanceByCategory?: CategoryAllowance;
  category: Category | null;
  hindi?: boolean;
}

const RULE_LABEL: Record<string, [string, string]> = {
  omission: ["Missing word", "छूटा शब्द"],
  addition: ["Extra word", "अतिरिक्त शब्द"],
  substitution: ["Wrong word", "गलत शब्द"],
  punctuation: ["Punctuation", "विराम चिह्न"],
  capitalization: ["Capital letter", "बड़ा/छोटा अक्षर"],
  spelling: ["Spelling slip", "वर्तनी की चूक"],
};

export function ScoringReport({ score, result, model, examName, requiredWpm, allowanceByCategory, category, hindi }: Props) {
  const { t, L, lang } = useI18n();
  const { print, portal } = usePrint();
  const [open, setOpen] = useState<number | null>(null);
  const [expl, setExpl] = useState<Record<number, Explanation>>({});
  const d = score.detail;
  const mistakes = score.review.map((w, i) => ({ w, i })).filter((x) => x.w.verdict !== "ok");
  const halfCount = Math.round(score.half / 0.5);

  const explain = async (i: number, item: ReviewItem) => {
    setOpen(open === i ? null : i);
    if (expl[i]) return;
    const local = explainMistake(item, model, lang);
    if (!local) return;
    setExpl((e) => ({ ...e, [i]: local }));
    // Optional AI rewording (never changes the score). Falls back instantly without a key.
    const payload = { item: { target: safeWord(item.target), typed: safeWord(item.typed), verdict: item.verdict, rule: item.rule }, model, lang };
    const r = await withAI("explain", payload, () => local);
    if (r.source !== "fallback") setExpl((e) => ({ ...e, [i]: r.data }));
  };

  const formulaNumbers =
    model === "ssc-word"
      ? `(${d.grossWords} − ${score.full} − ½ × ${halfCount}) ÷ ${d.minutes} = ${score.netWpm} WPM`
      : model === "char-net"
        ? `(${d.typedChars} − ${d.errorChars}) ÷ 5 ÷ ${d.minutes} = ${score.netWpm} WPM`
        : model === "aiims-penalty"
          ? `(${d.typedChars} − 50 × ${d.units}) ÷ 5 ÷ ${d.minutes} = ${score.netWpm} WPM`
          : `${d.grossWords} ÷ ${d.minutes} = ${score.grossWpm} WPM`;

  const catRows = allowanceByCategory
    ? CATEGORIES.filter((c) => allowanceByCategory[c] != null).map((c) => ({ c, limit: allowanceByCategory[c]!, pass: verdictFor(score, allowanceByCategory[c]!) }))
    : [];

  const doc = (
    <div className="th-print-doc">
      <h1>{L("Typing test report", "टाइपिंग टेस्ट रिपोर्ट")} — {examName}</h1>
      <div className="th-print-meta">
        {siteConfig.name} · {new Date().toLocaleString("en-IN")} · {L("Practice result, not an official score", "अभ्यास परिणाम, आधिकारिक अंक नहीं")}
      </div>
      <table>
        <tbody>
          <tr><th>{L("Net speed", "नेट गति")}</th><td>{score.netWpm} WPM ({L("required", "आवश्यक")} {requiredWpm})</td></tr>
          <tr><th>{L("Gross speed", "सकल गति")}</th><td>{score.grossWpm} WPM</td></tr>
          <tr><th>{L("Mistakes", "गलतियाँ")}</th><td>{score.full} {L("full", "पूरी")} + {halfCount} {L("half", "आधी")} = {score.errorPct}%{d.allowancePct != null ? ` (${L("limit", "सीमा")} ${d.allowancePct}%)` : ""}</td></tr>
          <tr><th>{L("Accuracy", "शुद्धता")}</th><td>{result.accuracy}%</td></tr>
          <tr><th>{L("Time", "समय")}</th><td>{Math.round(result.elapsedSec)} s</td></tr>
          <tr><th>{L("Result", "परिणाम")}</th><td>{score.passed ? t("res.pass") : t("res.fail")}</td></tr>
        </tbody>
      </table>
      <h2>{L("How it was calculated", "गणना कैसे हुई")}</h2>
      <p>{formulaText(model, lang)}</p>
      <p><strong>{formulaNumbers}</strong></p>
      {catRows.length > 0 && (
        <>
          <h2>{L("By category", "श्रेणी के अनुसार")}</h2>
          <table>
            <tbody>
              {catRows.map((r) => (
                <tr key={r.c}><th>{t(`cat.${r.c}` as DictKey)}</th><td>{L("limit", "सीमा")} {r.limit}% — {r.pass ? L("PASS", "पास") : L("FAIL", "फेल")}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {mistakes.length > 0 && (
        <>
          <h2>{L("Every mistake", "हर गलती")}</h2>
          <table>
            <thead><tr><th>#</th><th>{L("Type", "प्रकार")}</th><th>{L("Passage", "अनुच्छेद")}</th><th>{L("You typed", "आपने टाइप किया")}</th><th>{L("Counted as", "गिना गया")}</th></tr></thead>
            <tbody>
              {mistakes.slice(0, 300).map(({ w, i }, n) => (
                <tr key={i} className={`th-review-${w.verdict}`}>
                  <td>{n + 1}</td>
                  <td>{L(...(RULE_LABEL[w.rule] || ["", ""]))}</td>
                  <td>{w.target || "—"}</td>
                  <td>{w.typed || "—"}</td>
                  <td>{w.verdict === "full" ? L("Full", "पूरी") : L("Half", "आधी")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h2>{L("Passage", "अनुच्छेद")}</h2>
      <p className={`th-print-passage${hindi ? " th-hindi" : ""}`} style={{ fontSize: "10.5pt" }}>{result.text.slice(0, Math.max(result.typed.length + 200, 600))}</p>
      <h2>{L("Your typing", "आपकी टाइपिंग")}</h2>
      <p className={`th-print-passage${hindi ? " th-hindi" : ""}`} style={{ fontSize: "10.5pt" }}>{result.typed}</p>
      <p className="th-print-foot">{L("Rules are practice replicas of the exam's published method. Always check the current official notice.", "नियम परीक्षा की प्रकाशित पद्धति की अभ्यास-प्रति हैं। हमेशा नवीनतम आधिकारिक सूचना देखें।")}</p>
    </div>
  );

  return (
    <div className="th-panel th-report">
      {portal}
      <div className="th-report-head">
        <h3><Calculator size={18} aria-hidden="true" /> {t("res.report")}</h3>
        <button className="th-btn th-btn-sm" onClick={() => print(doc, `${examName} report`)}>
          <FileDown size={16} aria-hidden="true" /> {t("res.download")}
        </button>
      </div>
      <p className="th-small">{formulaText(model, lang)}</p>
      <p className="th-report-formula">{formulaNumbers}</p>
      <ul className="th-report-checks">
        <li className={d.speedOk ? "is-ok" : "is-bad"}>{L("Speed", "गति")}: {score.netWpm} / {requiredWpm} WPM {d.speedOk ? "✓" : "✗"}</li>
        {d.allowancePct != null && <li className={d.errorsOk ? "is-ok" : "is-bad"}>{L("Mistakes", "गलतियाँ")}: {score.errorPct}% / {d.allowancePct}% {d.errorsOk ? "✓" : "✗"}</li>}
        <li>{L("Full mistakes", "पूरी गलतियाँ")}: {score.full} · {L("Half mistakes", "आधी गलतियाँ")}: {halfCount}</li>
      </ul>
      {catRows.length > 0 && (
        <div className="th-report-cats">
          {catRows.map((r) => (
            <span key={r.c} className={`th-badge ${r.pass ? "is-pass" : "is-fail"}${r.c === category ? " is-me" : ""}`}>
              {r.pass ? t("res.passFor", { cat: r.c, limit: r.limit }) : t("res.failFor", { cat: r.c, limit: r.limit })}
            </span>
          ))}
        </div>
      )}
      {mistakes.length > 0 && (
        <details className="th-report-list">
          <summary>{L(`See all ${mistakes.length} mistakes with reasons`, `सभी ${mistakes.length} गलतियाँ कारण सहित देखें`)}</summary>
          <ol>
            {mistakes.slice(0, 200).map(({ w, i }) => {
              const e = expl[i];
              return (
                <li key={i} className={`th-review-${w.verdict}`}>
                  <span className="th-report-rule">{L(...(RULE_LABEL[w.rule] || ["", ""]))}</span>
                  <span>
                    {w.target ? <ins>{w.target}</ins> : null} {w.typed ? <del>{w.typed}</del> : null}
                  </span>
                  <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => explain(i, w)} aria-expanded={open === i}>
                    <CircleHelp size={15} aria-hidden="true" /> {t("res.explain")}
                  </button>
                  {open === i && e && (
                    <div className="th-report-expl">
                      <strong>{e.title}</strong>
                      <p>{e.why}</p>
                      <p>{e.rule} {e.cost}</p>
                      <p className="th-faint">{e.tip}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </div>
  );
}
