"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { RotateCcw, ArrowRight, Dumbbell, CircleCheck, CircleX, Info } from "lucide-react";
import type { EngineResult } from "@/hooks/useTypingEngine";
import type { ExamScore } from "@/lib/shared/scoring";
import { HandGuide } from "./HandGuide";
import { siteConfig } from "@/config/site";
import { useI18n } from "@/components/providers/I18nProvider";
import { useEffect, useRef } from "react";
import { useModern } from "@/lib/client/vizPrefs";
import { ModernSwitch } from "@/components/viz/ModernSwitch";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { CertificateButton, certEligible } from "@/components/certificates/CertificateButton";
import { bringIntoViewSoon, justInteractedHere } from "@/lib/client/typingFocus";

const SpeedChart = dynamic(() => import("./SpeedChart"), { ssr: false, loading: () => <div className="th-chart-skel" /> });
const ResultsDashboard = dynamic(() => import("./ResultsDashboard"), { ssr: false, loading: () => <div className="th-chart-skel" style={{ height: 420 }} /> });

interface Props {
  result: EngineResult;
  exam?: { score: ExamScore; requiredWpm: number; name: string } | null;
  saved?: "account" | "local" | "skipped" | "queued" | null;
  xp?: number;
  layout?: "qwerty" | "inscript" | "remington";
  onRetry: () => void;
  onNext: () => void;
  nextLabel?: string;
  /** Extra sections (coach, report, replay, readiness, certificate…) shown under the stats. */
  children?: React.ReactNode;
  /** Shown inside the verdict box (e.g. category verdicts). */
  verdictExtra?: React.ReactNode;
  /** practice | exam | drill | daily | game — for the local history / comparisons. */
  kind?: string;
  /** id of the saved result (signed-in users) — needed to issue a certificate */
  resultId?: string;
}

export function ResultsPanel({ result: r, exam, saved, xp, layout = "qwerty", onRetry, onNext, nextLabel, children, verdictExtra, kind = exam ? "exam" : "practice", resultId }: Props) {
  const { t, L } = useI18n();
  const [modern] = useModern();
  const top = useRef<HTMLElement>(null);
  // The result replaces the typing box: make sure its top (the speed) is on screen.
  useEffect(() => {
    if (justInteractedHere(20000)) bringIntoViewSoon(top.current, { force: true, smooth: true });
  }, [r]);
  const weak = Object.entries(r.problemKeys).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const confusions = Object.entries(r.confusions).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const weakChars = weak.map(([k]) => (k === "␣" ? " " : k)).filter((k) => /^[a-z;,./']$/i.test(k)).join("");
  const minutes = r.elapsedSec / 60;
  const kdph = Math.round((r.totalKeystrokes / Math.max(minutes, 0.01)) * 60);

  return (
    <section className="th-results" aria-labelledby="th-results-title" ref={top} data-typing-zone>
      <h2 id="th-results-title" className="th-sr-only">Your result</h2>
      <div className="th-dash-toggle"><ModernSwitch /></div>
      {modern ? (
        <ErrorBoundary label="The detailed dashboard" fallback={<p className="th-muted">The detailed dashboard couldn&apos;t be drawn for this test — your speed is {Math.round(exam ? exam.score.netWpm : r.wpm)} WPM at {r.accuracy}% accuracy. Switch off “Modern visuals” for the classic view.</p>}>
          <ResultsDashboard result={r} exam={exam} layout={layout} kind={kind} verdictExtra={verdictExtra} />
        </ErrorBoundary>
      ) : (
      <>
      {exam && (
        <div className={`th-verdict ${exam.score.passed ? "is-pass" : "is-fail"}`}>
          {exam.score.passed ? <CircleCheck size={28} aria-hidden="true" /> : <CircleX size={28} aria-hidden="true" />}
          <div>
            <strong>{exam.score.passed ? `${t("res.pass")} — ${exam.name}` : `${t("res.fail")} — ${exam.name}`}</strong>
            <p>
              {exam.score.passed
                ? L(`Net speed ${exam.score.netWpm} WPM against the required ${exam.requiredWpm} WPM, with ${exam.score.errorPct}% mistakes.`, `नेट गति ${exam.score.netWpm} WPM (आवश्यक ${exam.requiredWpm} WPM), गलतियाँ ${exam.score.errorPct}%।`)
                : exam.score.verdictReasons.join(". ") + "."}
            </p>
            {verdictExtra}
          </div>
        </div>
      )}

      <div className="th-results-hero">
        <div className="th-results-big">
          <span className="th-results-big-val">{exam ? exam.score.netWpm : Math.round(r.wpm)}</span>
          <span className="th-results-big-lbl">{exam ? t("res.netWpm") : "WPM"}</span>
        </div>
        <dl className="th-results-stats">
          <div><dt>Accuracy</dt><dd>{r.accuracy}%</dd></div>
          <div><dt>Raw speed</dt><dd>{Math.round(r.rawWpm)} WPM</dd></div>
          <div><dt>Consistency</dt><dd>{r.consistency}%</dd></div>
          <div><dt>Time</dt><dd>{Math.round(r.elapsedSec)}s</dd></div>
          <div><dt>Characters</dt><dd>{r.correctChars}<span className="th-faint"> / {r.errorChars} wrong</span></dd></div>
          <div><dt>Key depressions / hr</dt><dd>{kdph.toLocaleString("en-IN")}</dd></div>
          {exam && (
            <>
              <div><dt>Full mistakes</dt><dd>{exam.score.full}</dd></div>
              <div><dt>Half mistakes</dt><dd>{exam.score.half / 0.5}</dd></div>
              <div><dt>Gross speed</dt><dd>{exam.score.grossWpm} WPM</dd></div>
            </>
          )}
          {r.backspaces > 0 && <div><dt>Backspaces</dt><dd>{r.backspaces}</dd></div>}
        </dl>
      </div>

      {r.samples.length > 2 && (
        <div className="th-results-chart">
          <SpeedChart samples={r.samples} target={exam?.requiredWpm} />
        </div>
      )}

      <div className="th-results-grid">
        <div className="th-panel">
          <h3>Keys to work on</h3>
          {weak.length ? (
            <>
              <HandGuide nextChar="" layout={layout} showHands={false} showZones={false} heat={Object.fromEntries(weak.map(([k, v]) => [k, v]))} className="th-hands-mini" />
              {confusions.length > 0 && (
                <ul className="th-confusions">
                  {confusions.map(([pair, n]) => {
                    const [exp, got] = pair.split("→");
                    return (
                      <li key={pair}>
                        <span className="th-kbd">{exp}</span> typed as <span className="th-kbd th-kbd-err">{got}</span> <span className="th-faint">×{n}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <p className="th-muted">No mistakes worth drilling. Try a longer test or a harder mode.</p>
          )}
        </div>
        {exam && exam.score.review.some((w) => w.verdict !== "ok") && (
          <div className="th-panel">
            <h3>Word-by-word review</h3>
            <p className="th-faint th-small">Red = full mistake (missing, extra or wrong word). Amber = half mistake (spelling, capital, punctuation).</p>
            <p className="th-review">
              {exam.score.review.slice(0, 400).map((w, i) =>
                w.verdict === "ok" ? (
                  <span key={i}>{w.target} </span>
                ) : (
                  <span key={i} className={`th-review-${w.verdict}`} title={w.typed ? `You typed: ${w.typed}` : "Missing word"}>
                    {w.target ? <del>{w.typed || "—"}</del> : null} <ins>{w.target || `+${w.typed}`}</ins>{" "}
                  </span>
                ),
              )}
            </p>
          </div>
        )}
      </div>

      </>
      )}

      {certEligible(r, kind) && saved !== "skipped" && (
        <CertificateButton resultId={resultId} saving={!saved} label={kind === "exam" ? L("exam test", "परीक्षा टेस्ट") : kind === "drill" ? L("drill", "ड्रिल") : kind === "daily" ? L("daily challenge", "दैनिक चुनौती") : L("test", "टेस्ट")} />
      )}

      {children && (
        <div className="th-results-extra">
          <ErrorBoundary label="Coach and replay">{children}</ErrorBoundary>
        </div>
      )}

      <div className="th-results-actions">
        <button className="th-btn th-btn-primary th-btn-lg" onClick={onNext} autoFocus>
          {nextLabel || L("New test", "नया टेस्ट")} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <button className="th-btn th-btn-lg" onClick={onRetry}>
          <RotateCcw size={18} aria-hidden="true" /> {t("res.retry")}
        </button>
        {weakChars && (
          <Link className="th-btn th-btn-lg" href={`/drills?keys=${encodeURIComponent(weakChars)}`}>
            <Dumbbell size={18} aria-hidden="true" /> {t("res.drill")}
          </Link>
        )}
      </div>
      {exam && (
        <p className="th-results-note">
          Getting selection calls after your exam? Fake “joining fee” offers often target new candidates — you can paste any offer into{" "}
          <a href={`${siteConfig.partner.url}/check`} rel="noopener" target="_blank">Reforix Check</a> to see common scam warning signs before you reply.
        </p>
      )}
      <p className="th-results-save">
        <Info size={14} aria-hidden="true" />
        {saved === "account" && `Saved to your progress${xp ? ` · +${xp} XP` : ""}.`}
        {saved === "local" && (
          <>
            Saved in this browser. <Link href="/user/auth/signup">Create a free account</Link> to keep your history on every device.
          </>
        )}
        {saved === "skipped" && "Too short to save — tests under 5 seconds aren't recorded."}
        {saved === "queued" && L("You are offline — this result is kept and will be saved when you are back online.", "आप ऑफ़लाइन हैं — यह परिणाम रखा गया है और इंटरनेट आने पर सहेजा जाएगा।")}
        {!saved && "Saving…"}
        {" "}Press <span className="th-kbd">Tab</span> then <span className="th-kbd">Enter</span> to start again.
      </p>
    </section>
  );
}
