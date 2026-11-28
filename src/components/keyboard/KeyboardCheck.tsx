"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, TriangleAlert, RotateCcw, ArrowRight } from "lucide-react";
import { KEYS, KEYBOARD_WIDTH } from "@/data/keyboard";
import { emptyCheck, feed, report, REQUIRED_CODES, codeLabel, type CheckState } from "@/lib/shared/keyboardCheck";
import { useI18n } from "@/components/providers/I18nProvider";
import { bringIntoView, bringIntoViewSoon, focusNoScroll } from "@/lib/client/typingFocus";

const SAMPLE = "The quick brown fox jumps over the lazy dog, 1234567890.";

/** Exam-day keyboard check: press every key, then type one line. */
export function KeyboardCheck({ onContinue, onSkip, compact }: { onContinue?: () => void; onSkip?: () => void; compact?: boolean }) {
  const { t, L } = useI18n();
  const state = useRef<CheckState>(emptyCheck());
  const [, force] = useState(0);
  const [typed, setTyped] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);

  const onKey = useCallback((e: KeyboardEvent, type: "down" | "up") => {
    feed(state.current, { type, code: e.code, key: e.key, t: e.timeStamp, repeat: e.repeat, caps: e.getModifierState?.("CapsLock") });
    force((n) => n + 1);
  }, []);

  useEffect(() => {
    const d = (e: KeyboardEvent) => {
      // Keep keys inside the check (Space would scroll the page, Backspace navigate on old browsers).
      if (step === 1 && (e.code === "Space" || e.code === "Backspace" || e.code === "Enter" || e.code === "Slash" || e.code === "Quote")) e.preventDefault();
      onKey(e, "down");
    };
    const u = (e: KeyboardEvent) => onKey(e, "up");
    window.addEventListener("keydown", d);
    window.addEventListener("keyup", u);
    return () => {
      window.removeEventListener("keydown", d);
      window.removeEventListener("keyup", u);
    };
  }, [onKey, step]);

  const rep = useMemo(() => report(state.current, typed), [typed, state.current.keys, state.current.caps]); // eslint-disable-line react-hooks/exhaustive-deps
  const pressedAll = rep.missing.length === 0;
  useEffect(() => {
    if (pressedAll && step === 1) {
      setStep(2);
      window.setTimeout(() => {
        focusNoScroll(inputRef.current);
        bringIntoView(inputRef.current?.closest<HTMLElement>(".th-kc-sample"), { smooth: true });
      }, 50);
    }
  }, [pressedAll, step]);
  // First key press: bring the on-screen keyboard into view so every key is visible.
  const startedRef = useRef(false);
  useEffect(() => {
    if (rep.pressed > 0 && !startedRef.current) {
      startedRef.current = true;
      bringIntoViewSoon(boxRef.current, { force: true, smooth: true, head: boxRef.current?.previousElementSibling as HTMLElement | null });
    }
    if (rep.pressed === 0) startedRef.current = false;
  }, [rep.pressed]);

  const reset = () => {
    state.current = emptyCheck();
    setTyped("");
    setStep(1);
    force((n) => n + 1);
    boxRef.current?.focus();
  };

  const sampleDone = typed.trim().length >= SAMPLE.length - 3;
  const problems: string[] = [];
  for (const c of rep.chatter) problems.push(t("kc.double", { key: codeLabel(c) }));
  for (const c of rep.stuck) problems.push(t("kc.stuck", { key: codeLabel(c) }));
  if (rep.caps) problems.push(t("kc.caps"));
  if (rep.wrongLang) problems.push(t("kc.wrongLang"));
  if (rep.doubleSpaces) problems.push(t("kc.doubleSpace", { n: rep.doubleSpaces }));

  const stat = state.current.keys;
  return (
    <section className={`th-kc${compact ? " is-compact" : ""}`} aria-labelledby="th-kc-title">
      <h2 id="th-kc-title" className={compact ? "th-h3" : undefined}>{t("kc.title")}</h2>
      <p className="th-muted">{t("kc.intro")}</p>
      <div className="th-kc-progress" aria-live="polite">
        <strong>{rep.pressed}</strong> / {REQUIRED_CODES.length} {L("keys checked", "कुंजियाँ जाँची गईं")}
        <span className="th-kc-bar"><span style={{ width: `${(rep.pressed / REQUIRED_CODES.length) * 100}%` }} /></span>
      </div>
      <div className="th-kc-board" ref={boxRef} tabIndex={0} aria-label={L("On-screen keyboard — keys turn green when they work", "ऑन-स्क्रीन कीबोर्ड — सही कुंजियाँ हरी होंगी")}>
        {KEYS.filter((k) => k.code !== "Tab" && k.code !== "Backquote" && k.code !== "Equal" && k.code !== "BracketLeft" && k.code !== "BracketRight" && k.code !== "Backslash").map((k) => {
          const s = stat[k.code];
          const cls = s?.chatter || (s && s.repeats >= 25) ? "is-bad" : s?.downs ? "is-ok" : REQUIRED_CODES.includes(k.code) ? "is-todo" : "is-opt";
          return (
            <span
              key={k.code}
              className={`th-kc-key ${cls}${s?.isDown ? " is-down" : ""}`}
              style={{ left: `${(k.x / KEYBOARD_WIDTH) * 100}%`, top: `${k.y * 20}%`, width: `calc(${(k.w / KEYBOARD_WIDTH) * 100}% - 4px)` }}
            >
              {k.code === "Space" ? "Space" : k.label}
            </span>
          );
        })}
      </div>
      {step === 2 && (
        <label className="th-kc-sample">
          <span>{t("kc.typeSentence")}</span>
          <code>{SAMPLE}</code>
          <input ref={inputRef} className="th-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        </label>
      )}
      {!pressedAll && rep.pressed > 20 && <p className="th-small th-faint">{t("kc.missing", { keys: rep.missing.map(codeLabel).join("  ") })}</p>}
      {problems.length > 0 ? (
        <div className="th-kc-result is-bad" role="alert">
          <TriangleAlert size={22} aria-hidden="true" />
          <div>
            <strong>{t("kc.problems")}</strong>
            <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        </div>
      ) : pressedAll && sampleDone ? (
        <div className="th-kc-result is-ok" role="status">
          <CircleCheck size={22} aria-hidden="true" /> <strong>{t("kc.allGood")}</strong>
        </div>
      ) : null}
      <div className="th-results-actions">
        {onContinue && (
          <button className="th-btn th-btn-primary th-btn-lg" onClick={onContinue} disabled={!(pressedAll && sampleDone) && !problems.length}>
            {t("kc.continue")} <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}
        <button className="th-btn th-btn-lg" onClick={reset}><RotateCcw size={18} aria-hidden="true" /> {t("kc.reset")}</button>
        {onSkip && <button className="th-btn th-btn-ghost th-btn-lg" onClick={onSkip}>{t("kc.skip")}</button>}
      </div>
    </section>
  );
}
