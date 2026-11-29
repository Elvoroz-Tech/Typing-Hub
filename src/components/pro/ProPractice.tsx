"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RotateCcw, ArrowRight } from "lucide-react";
import type { Profession } from "@/data/professions";
import { generateText } from "@/lib/shared/textgen";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult, type SaveOutcome } from "@/hooks/useSaveResult";
import { TypingStage } from "@/components/typing/TypingStage";
import { LiveStats } from "@/components/typing/LiveStats";
import { ResultsPanel } from "@/components/typing/ResultsPanel";
import { CoachPanel } from "@/components/typing/CoachPanel";
import { ChipGroup } from "@/components/ui/SimpleControls";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { useI18n } from "@/components/providers/I18nProvider";
import { countPauses } from "@/lib/shared/coach/coach";

/** Compact practice box used on every /for/<profession> page. */
export function ProPractice({ p }: { p: Profession }) {
  const { L } = useI18n();
  const [modeIdx, setModeIdx] = useState(0);
  useTypingLangPref((l) => {
    const i = p.modes.findIndex((x) => !!x.hindi === (l === "hindi"));
    if (i >= 0) setModeIdx((cur) => (!!p.modes[cur]?.hindi === (l === "hindi") ? cur : i));
  });
  const [duration, setDuration] = useState(120);
  const [text, setText] = useState("");
  const [result, setResult] = useState<EngineResult | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const save = useSaveResult();
  const m = p.modes[modeIdx]!;
  const lang = m.hindi ? "hindi" : "english";
  const mRef = useRef(m);
  mRef.current = m;

  const make = useCallback(() => generateText({ mode: mRef.current.mode, language: mRef.current.hindi ? "hindi" : "english", targetWords: Math.round(duration * 1.2) }), [duration]);
  useEffect(() => {
    setText(make());
    setResult(null);
  }, [modeIdx, duration, make]);

  const engine = useTypingEngine({
    text,
    durationSec: duration,
    extend: make,
    onFinish: async (r) => {
      setResult(r);
      setSaved(await save(r, { kind: "practice", mode: `pro-${p.slug}-${mRef.current.mode}`, language: lang }));
    },
  });

  return (
    <div className="th-panel th-pro-practice">
      <div className="th-exam-setup-row">
        <ChipGroup label={L("Practice", "अभ्यास")} value={modeIdx} options={p.modes.map((x, i) => ({ value: i, label: L(x.label, x.labelHi) }))} onChange={setModeIdx} />
        <ChipGroup label={L("Time", "समय")} value={duration} options={[60, 120, 300, 600].map((d) => ({ value: d, label: `${d / 60} min` }))} onChange={setDuration} />
      </div>
      {result ? (
        <ResultsPanel
          result={result}
          saved={saved?.saved ?? null}
          resultId={saved?.resultId}
          xp={saved?.xp}
          layout={m.hindi ? "inscript" : "qwerty"}
          onRetry={() => { setResult(null); engine.reset(text); }}
          onNext={() => { setResult(null); setText(make()); }}
          nextLabel={L("New passage", "नया अनुच्छेद")}
        >
          <CoachPanel input={{ hindiTyping: m.hindi, wpm: result.wpm, rawWpm: result.rawWpm, accuracy: result.accuracy, consistency: result.consistency, backspaces: result.backspaces, totalKeystrokes: result.totalKeystrokes, errorKeystrokes: result.errorKeystrokes, elapsedSec: result.elapsedSec, samples: result.samples, problemKeys: result.problemKeys, confusions: result.confusions, typed: result.typed, pauses: countPauses(result.timeline) }} />
        </ResultsPanel>
      ) : (
        <>
          <LiveStats engine={engine} />
          <TypingStage engine={engine} hindi={m.hindi} fontSize={21} lines={4} />
          <div className="th-test-belt">
            <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => setText(make())}><RotateCcw size={15} aria-hidden="true" /> {L("New passage", "नया अनुच्छेद")}</button>
            {engine.status === "running" && <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => engine.finish()}>{L("Finish", "समाप्त")} <ArrowRight size={15} aria-hidden="true" /></button>}
          </div>
        </>
      )}
    </div>
  );
}

export function ProIntro({ p }: { p: Profession }) {
  const { L } = useI18n();
  return (
    <>
      <h1>{L(p.title, p.titleHi)}</h1>
      <p className="th-muted" style={{ maxWidth: "68ch" }}>{L(p.intro, p.introHi)}</p>
      <div className="th-pro-bench">
        {p.benchmarks.map((b) => (
          <div key={b.label} className="th-pro-bench-item"><span>{L(b.label, b.labelHi)}</span><strong>{b.value}</strong></div>
        ))}
      </div>
    </>
  );
}

export function ProTools({ p }: { p: Profession }) {
  const { L } = useI18n();
  return (
    <section className="th-panel th-gap-top">
      <h2 style={{ marginTop: 0 }}>{L("Tools for you", "आपके लिए टूल")}</h2>
      <ul className="th-pro-tools">
        {p.tools.map((t) => <li key={t.href}><Link href={t.href}>{L(t.label, t.labelHi)} <ArrowRight size={14} aria-hidden="true" /></Link></li>)}
      </ul>
    </section>
  );
}
