"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Target, RotateCcw, ShieldCheck } from "lucide-react";
import { drillById, DRILLS, drillText, type Drill } from "@/data/drills";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult, type SaveOutcome } from "@/hooks/useSaveResult";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { keyForChar } from "@/data/keyboard";
import { TypingStage } from "@/components/typing/TypingStage";
import { LiveStats } from "@/components/typing/LiveStats";
import { HandGuide } from "@/components/typing/HandGuide";
import { ResultsPanel } from "@/components/typing/ResultsPanel";
import { useInterstitial } from "@/components/ads/Interstitial";
import { bringIntoViewSoon, focusNoScroll } from "@/lib/client/typingFocus";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";

type Best = Record<string, { wpm: number; acc: number; runs: number }>;

export function DrillsClient() {
  const params = useSearchParams();
  const weakKeys = params.get("keys")?.slice(0, 20) || "";
  const weakDrill: Drill | null = useMemo(
    () => (weakKeys ? { id: "weak", title: "Your weak keys", keys: weakKeys, group: "Patterns", hint: "Built from the keys you missed most in your last test." } : null),
    [weakKeys],
  );
  const all = useMemo(() => (weakDrill ? [weakDrill, ...DRILLS] : DRILLS), [weakDrill]);
  // ?d=<drill id or alias> opens a specific drill (links from the coach tips).
  const alias: Record<string, string> = { punctuation: "punct", fingers: "index", hindi: "hi-home" };
  const dParam = params.get("d") || "";
  const [drill, setDrill] = useState<Drill>(() => (!weakDrill && dParam && drillById(alias[dParam] || dParam)) || all[0]);
  const [strict, setStrict] = useState(true);
  // Typing language preference: start on the first Hindi (or English) drill unless a link chose one.
  const linked = !!weakDrill || !!dParam;
  useTypingLangPref((l) => {
    if (linked) return;
    setDrill((cur) => (!!cur.hindi === (l === "hindi") ? cur : all.find((d) => !!d.hindi === (l === "hindi")) ?? cur));
  });
  const [text, setText] = useState("");
  const [result, setResult] = useState<EngineResult | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const [best, setBest] = useState<Best>({});
  const [flash, setFlash] = useState<{ code: string; id: number } | null>(null);
  const fid = useRef(0);
  const save = useSaveResult();
  const { gate, modal } = useInterstitial("drill.start");
  const runRef = useRef<HTMLElement>(null);
  const stageInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setBest(lsGet<Best>(LS.drills, {})), []);
  const newText = useCallback((d: Drill) => setText(drillText(d.keys, d.words, d.hindi ? 24 : 36)), []);
  useEffect(() => newText(drill), [drill, newText]);

  const onFinish = useCallback(
    async (r: EngineResult) => {
      setResult(r);
      setBest((b) => {
        const prev = b[drill.id] || { wpm: 0, acc: 0, runs: 0 };
        const nb = { ...b, [drill.id]: { wpm: Math.max(prev.wpm, Math.round(r.wpm)), acc: Math.max(prev.acc, Math.round(r.accuracy)), runs: prev.runs + 1 } };
        lsSet(LS.drills, nb);
        return nb;
      });
      setSaved(await save(r, { kind: "drill", mode: drill.id, language: drill.hindi ? "hindi" : "english" }));
    },
    [drill, save],
  );

  const engine = useTypingEngine({
    text,
    durationSec: null,
    stopOnError: strict,
    onFinish,
    onKey: ({ expected, correct }) => {
      if (!correct && expected) {
        const k = keyForChar(expected, drill.hindi ? "inscript" : "qwerty");
        if (k) setFlash({ code: k.code, id: ++fid.current });
      }
    },
  });

  const groups = [...new Set(all.map((d) => d.group))];
  // Picking a drill jumps straight to its typing box and focuses it (phones included).
  const pick = (d: Drill) =>
    gate(() => {
      setResult(null);
      setDrill(d);
      bringIntoViewSoon(runRef.current?.querySelector<HTMLElement>(".th-stage"), { force: true, smooth: true });
      window.setTimeout(() => focusNoScroll(stageInput.current), 60);
    });

  return (
    <div className="th-test">
      {modal}
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h2 className="th-ctl-label" style={{ fontSize: "var(--th-fs-sm)", margin: "0.5rem 0" }}>{g}</h2>
          <div className="th-drill-grid">
            {all.filter((d) => d.group === g).map((d) => {
              const b = best[d.id];
              return (
                <button key={d.id} className="th-drill-card" aria-pressed={drill.id === d.id} onClick={() => pick(d)}>
                  <strong>{d.title}</strong>
                  <span className={`th-drill-keys${d.hindi ? " th-hindi" : ""}`}>{d.keys}</span>
                  {b ? (
                    <>
                      <span className="th-small th-muted">Best {b.wpm} WPM · {b.acc}% · {b.runs} run{b.runs === 1 ? "" : "s"}</span>
                      <span className="th-progressbar"><span style={{ width: `${Math.min(100, (b.wpm / 40) * 100)}%` }} /></span>
                    </>
                  ) : (
                    <span className="th-small th-faint">Not tried yet</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <section id="th-drill-run" ref={runRef} data-typing-zone aria-label={`${drill.title} drill`} style={{ marginTop: "1rem" }}>
        <div className="th-exam-run-head">
          <div>
            <h2 style={{ margin: 0, fontSize: "var(--th-fs-xl)" }}>{drill.title}</h2>
            <p className="th-muted th-small" style={{ margin: 0 }}>{drill.hint}</p>
          </div>
          <div className="th-chips">
            <button className="th-chip" aria-pressed={strict} onClick={() => setStrict((s) => !s)}>
              <ShieldCheck size={14} aria-hidden="true" /> Strict mode
            </button>
            <button className="th-chip" onClick={() => { setResult(null); newText(drill); }}>
              <RotateCcw size={14} aria-hidden="true" /> New drill text
            </button>
          </div>
        </div>
        {result ? (
          <ResultsPanel kind="drill" result={result} saved={saved?.saved ?? null} resultId={saved?.resultId} xp={saved?.xp} layout={drill.hindi ? "inscript" : "qwerty"} onRetry={() => { setResult(null); engine.reset(text); }} onNext={() => { setResult(null); newText(drill); }} nextLabel="Next round" />
        ) : (
          <>
            <LiveStats engine={engine} />
            <TypingStage engine={engine} hindi={drill.hindi} fontSize={26} lines={2} autoFocus={false} inputRef={stageInput} />
            <HandGuide nextChar={engine.nextChar} afterChar={engine.text[engine.typed.length + 1]} layout={drill.hindi ? "inscript" : "qwerty"} flash={flash} className="th-hands-main" />
            {strict && <p className="th-small th-faint" style={{ textAlign: "center" }}><Target size={13} aria-hidden="true" /> Strict mode: wrong keys don’t move you forward.</p>}
          </>
        )}
      </section>
    </div>
  );
}
