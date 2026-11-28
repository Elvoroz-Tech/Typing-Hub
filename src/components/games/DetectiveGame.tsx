"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bringIntoViewSoon } from "@/lib/client/typingFocus";
import { Search, NotebookPen, Gavel, RotateCcw, LogOut } from "lucide-react";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult } from "@/hooks/useSaveResult";
import { TypingStage } from "@/components/typing/TypingStage";
import type { GameOptions } from "./core/WordGame";
import { DetectiveScene } from "./DetectiveScene";

/**
 * The Typing Detective — a short interactive mystery. You type each witness
 * statement and clue into your notebook (accuracy matters: a sloppy copy
 * blurs the clue), then accuse a suspect. The contradiction is always in
 * the statements, so reading carefully while typing is the real skill.
 */
interface Scene { kind: "statement" | "clue"; who: string; text: string }
interface Case { id: string; title: string; brief: string; scenes: Scene[]; suspects: string[]; culprit: string; reveal: string }

const CASES: Case[] = [
  {
    id: "file",
    title: "Case 1: The Missing File",
    brief: "File No. 47/2026 — a land allotment worth crores — vanished from the Collectorate record room between 5 p.m. and 9 a.m. Three people had keys.",
    scenes: [
      { kind: "statement", who: "Clerk Sharma", text: "I locked the record room at five sharp and went straight home. The file was on the top shelf when I left." },
      { kind: "statement", who: "Peon Bansi", text: "I came at seven in the morning to sweep. The room was locked, and I did not have the key that day." },
      { kind: "statement", who: "Officer Kapoor", text: "I was in Lucknow for a meeting all night. You can check the train ticket. I reached at nine." },
      { kind: "clue", who: "Notebook", text: "The night guard's register shows the record room key was signed out at 8:40 p.m. by Officer Kapoor." },
    ],
    suspects: ["Clerk Sharma", "Peon Bansi", "Officer Kapoor"],
    culprit: "Officer Kapoor",
    reveal: "Kapoor claimed he was in Lucknow all night, yet the guard's register shows he signed out the key at 8:40 p.m. His ticket was for the next morning's train — he took the file and then left town.",
  },
  {
    id: "exam",
    title: "Case 2: The Leaked Typing Passage",
    brief: "The passage for tomorrow's district court typing test was found on a coaching centre's notice board. Only three people saw the sealed envelope.",
    scenes: [
      { kind: "statement", who: "Typist Meena", text: "I typed the passage on the office computer and printed one copy. I never saved it to any pen drive." },
      { kind: "statement", who: "Supervisor Rao", text: "I sealed the envelope at noon and kept it in the steel almirah. The seal was unbroken this morning." },
      { kind: "statement", who: "Coaching owner Lal", text: "Somebody slipped the passage under my door at night. It was a printout with a little blue smudge in the corner." },
      { kind: "clue", who: "Notebook", text: "The office printer leaves no smudge. Meena's home printer is low on ink and leaves a blue mark on every page." },
    ],
    suspects: ["Typist Meena", "Supervisor Rao", "Coaching owner Lal"],
    culprit: "Typist Meena",
    reveal: "The leaked copy had a blue smudge — the mark only Meena's home printer makes. She said she never took the file home, but a second printout proves she did.",
  },
  {
    id: "lunch",
    title: "Case 3: The Vanishing Tiffin",
    brief: "Someone ate the Collector's tiffin — paneer and four parathas — before lunch. A small case, but the Collector is furious.",
    scenes: [
      { kind: "statement", who: "Driver Pappu", text: "I was washing the car outside from eleven to one. I only came in to drink water once." },
      { kind: "statement", who: "Steno Rita", text: "I was taking dictation in the Collector's chamber all morning. I never went near the pantry." },
      { kind: "statement", who: "Gardener Hari", text: "I saw someone in the pantry at half past twelve, but only their back. They had a notepad under one arm." },
      { kind: "clue", who: "Notebook", text: "The Collector's diary says dictation ended at twelve. A steno's notepad was found in the pantry with oily fingerprints." },
    ],
    suspects: ["Driver Pappu", "Steno Rita", "Gardener Hari"],
    culprit: "Steno Rita",
    reveal: "Rita said she took dictation all morning, but it ended at twelve — and at half past twelve someone with a notepad was in the pantry. Her oily notepad sealed it. The parathas were very good, she admitted.",
  },
];

export function DetectiveGame({ options, onExit }: { options: GameOptions; onExit: () => void }) {
  const [caseIdx, setCaseIdx] = useState<number | null>(null);
  const [scene, setScene] = useState(0);
  const [notes, setNotes] = useState<{ who: string; text: string; acc: number }[]>([]);
  const [stage, setStage] = useState<"brief" | "type" | "accuse" | "verdict">("brief");
  const [choice, setChoice] = useState<string | null>(null);
  const [totals, setTotals] = useState({ chars: 0, keys: 0, errs: 0, secs: 0 });
  const save = useSaveResult();
  const rootRef = useRef<HTMLDivElement>(null);
  // Each new case / scene / verdict: bring the case file back into view.
  useEffect(() => {
    bringIntoViewSoon(rootRef.current, { force: true, smooth: true });
  }, [caseIdx, stage]);
  const c = caseIdx != null ? CASES[caseIdx] : null;
  const current = c?.scenes[scene];

  const onFinish = useCallback(
    (r: EngineResult) => {
      if (!c || !current) return;
      setNotes((n) => [...n, { who: current.who, text: current.text, acc: r.accuracy }]);
      setTotals((t) => ({ chars: t.chars + r.correctChars, keys: t.keys + r.totalKeystrokes, errs: t.errs + r.errorKeystrokes, secs: t.secs + r.elapsedSec }));
      setTimeout(() => {
        if (scene + 1 < c.scenes.length) setScene((s) => s + 1);
        else setStage("accuse");
      }, 500);
    },
    [c, current, scene],
  );
  const engine = useTypingEngine({ text: stage === "type" && current ? current.text : "", durationSec: null, onFinish });

  const accuse = async (s: string) => {
    setChoice(s);
    setStage("verdict");
    const wpm = totals.secs ? totals.chars / 5 / (totals.secs / 60) : 0;
    await save(
      { wpm: Math.round(wpm * 10) / 10, rawWpm: Math.round(wpm * 10) / 10, accuracy: totals.keys ? Math.round(((totals.keys - totals.errs) / totals.keys) * 1000) / 10 : 100, consistency: 0, correctChars: totals.chars, errorChars: totals.errs, totalKeystrokes: totals.keys, errorKeystrokes: totals.errs, backspaces: 0, elapsedSec: totals.secs, typed: "", text: "", samples: [], problemKeys: {}, confusions: {} },
      { kind: "game", mode: "typing-detective", language: "english" },
    );
  };

  if (!c) {
    return (
      <div className="th-detective" ref={rootRef}>
        <DetectiveScene stage="pick" progress={0} keys={0} suspects={[]} accused={null} correct={null} />
        <h2><Search size={20} aria-hidden="true" /> Inspector Durga’s case files</h2>
        <div className="th-drill-grid">
          {CASES.map((k, i) => (
            <button key={k.id} className="th-drill-card" onClick={() => { setCaseIdx(i); setScene(0); setNotes([]); setStage("brief"); setChoice(null); setTotals({ chars: 0, keys: 0, errs: 0, secs: 0 }); }}>
              <strong>{k.title}</strong>
              <span className="th-small th-muted">{k.brief}</span>
            </button>
          ))}
        </div>
        <button className="th-btn" onClick={onExit}><LogOut size={16} aria-hidden="true" /> Back to games</button>
      </div>
    );
  }

  const wpm = totals.secs ? Math.round(totals.chars / 5 / (totals.secs / 60)) : 0;
  const avgAcc = notes.length ? Math.round(notes.reduce((a, n) => a + n.acc, 0) / notes.length) : 100;
  void options;

  return (
    <div className="th-detective" ref={rootRef}>
      <DetectiveScene
        stage={stage}
        progress={current && stage === "type" ? engine.typed.length / Math.max(1, current.text.length) : stage === "brief" ? 0 : 1}
        keys={engine.typed.length}
        suspects={c.suspects}
        accused={choice ? c.suspects.indexOf(choice) : null}
        correct={choice ? choice === c.culprit : null}
      />
      <div className="th-exam-run-head">
        <h2 style={{ margin: 0 }}>{c.title}</h2>
        <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => setCaseIdx(null)}>All cases</button>
      </div>
      {stage === "brief" && (
        <div className="th-panel th-detective-brief">
          <p className="th-game-speaker" style={{ color: "#e0c08a" }}>Inspector Durga</p>
          <p>{c.brief}</p>
          <p className="th-small th-muted">Copy every statement into your notebook exactly. Sloppy notes blur the clue — and one statement always contradicts the evidence.</p>
          <button className="th-btn th-btn-primary" onClick={() => setStage("type")}><NotebookPen size={16} aria-hidden="true" /> Open the notebook</button>
        </div>
      )}
      {stage === "type" && current && (
        <div className="th-test">
          <p className="th-detective-who">{current.kind === "clue" ? "Evidence" : `Statement — ${current.who}`} ({scene + 1}/{c.scenes.length})</p>
          <TypingStage engine={engine} fontSize={21} lines={3} />
        </div>
      )}
      {notes.length > 0 && stage !== "brief" && (
        <section className="th-panel th-notebook" aria-label="Your notebook">
          <h3><NotebookPen size={16} aria-hidden="true" /> Notebook</h3>
          <ul>
            {notes.map((n, i) => (
              <li key={i} style={{ filter: n.acc < 85 ? `blur(${Math.min(2.5, (85 - n.acc) / 8)}px)` : undefined }} title={n.acc < 85 ? "Your copy was too sloppy to read clearly" : undefined}>
                <strong>{n.who}:</strong> {n.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {stage === "accuse" && (
        <div className="th-panel">
          <h3><Gavel size={18} aria-hidden="true" /> Who did it?</h3>
          <div className="th-chips">
            {c.suspects.map((s) => <button key={s} className="th-chip" onClick={() => accuse(s)}>{s}</button>)}
          </div>
        </div>
      )}
      {stage === "verdict" && (
        <div className={`th-verdict ${choice === c.culprit ? "is-pass" : "is-fail"}`}>
          <div>
            <strong>{choice === c.culprit ? "Case closed — you got it!" : `Not ${choice}. The real culprit was ${c.culprit}.`}</strong>
            <p>{c.reveal}</p>
            <p className="th-small">Your notebook: {wpm} WPM · {avgAcc}% accuracy.</p>
            <div className="th-game-card-actions" style={{ justifyContent: "flex-start" }}>
              {caseIdx! < CASES.length - 1 && <button className="th-btn th-btn-primary" onClick={() => { setCaseIdx(caseIdx! + 1); setScene(0); setNotes([]); setStage("brief"); setChoice(null); setTotals({ chars: 0, keys: 0, errs: 0, secs: 0 }); }}>Next case</button>}
              <button className="th-btn" onClick={() => { setScene(0); setNotes([]); setStage("brief"); setChoice(null); setTotals({ chars: 0, keys: 0, errs: 0, secs: 0 }); }}><RotateCcw size={16} aria-hidden="true" /> Replay case</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
