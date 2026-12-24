"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag, RotateCcw, LogOut, Trophy } from "lucide-react";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult } from "@/hooks/useSaveResult";
import { TypingStage } from "@/components/typing/TypingStage";
import { RaceScene } from "./RaceScene";
import { Scene3D } from "./core3d/Scene3D";
import { ArcadeSettings, FullscreenButton } from "./ArcadeSettings";
import { SoundBank } from "./core/sfx";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { generateText, examPassage } from "@/lib/shared/textgen";
import { lsGet, lsSet } from "@/lib/client/storage";
import type { GameOptions } from "./core/WordGame";
import { useGameFocus } from "@/hooks/useTypingFocus";

const TRACKS = [
  { id: "gully", name: "Gully Circuit", base: 22, color: "#45e0c2", blurb: "A warm-up lap through the lanes." },
  { id: "highway", name: "NH-44 Sprint", base: 32, color: "#ffcf5c", blurb: "Clerk-exam pace. Can you hold 35?" },
  { id: "ghats", name: "Western Ghats", base: 42, color: "#7ddc7a", blurb: "Twisty roads, steady rivals." },
  { id: "marine", name: "Marine Drive Night", base: 54, color: "#7d8cff", blurb: "Fast city lights." },
  { id: "himalaya", name: "Himalayan Grand Prix", base: 68, color: "#ff6b9a", blurb: "The championship race." },
];

interface Rival { name: string; color: string; wpm: (t: number, base: number) => number; note: string }
const RIVALS: Rival[] = [
  { name: "Turbo Tara", color: "#ff9a5c", wpm: (_t, b) => b * 1.02, note: "steady" },
  { name: "Glitchy Gopal", color: "#b7f36b", wpm: (t, b) => b * (1.45 - Math.min(0.6, t / 70)), note: "fast starter, fades" },
  { name: "Professor Pace", color: "#c58cff", wpm: (t, b) => b * (0.9 + 0.08 * Math.sin(t / 6)), note: "perfect rhythm" },
];
const loadRace = () => import("./core3d/scenes").then((m) => m.raceScene);
const GHOST_KEY = "th.race.ghost.v1";

export function RaceGame({ options, onExit }: { options: GameOptions; onExit: () => void }) {
  const [track, setTrack] = useState<(typeof TRACKS)[number] | null>(options.mode === "exam" ? { id: "exam", name: `${options.examName} pace`, base: options.targetWpm || 30, color: "#f2a93b", blurb: "" } : null);
  const [countdown, setCountdown] = useState<number | null>(options.mode === "exam" ? 3 : null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<{ r: EngineResult; place: number; order: string[] } | null>(null);
  const save = useSaveResult();
  const start = useRef(0);
  const ghostRun = useRef<number[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  useGameFocus({ rootRef, playing: !!track && countdown !== null && !result });
  const ghost = useMemo(() => (track ? lsGet<Record<string, number[]>>(GHOST_KEY, {})[track.id] || null : null), [track]);

  const text = useMemo(() => {
    if (!track) return "";
    if (options.mode === "exam") return examPassage("official", options.hindi ? "hindi" : "english", 60);
    return generateText({ mode: "sentences", language: options.hindi ? "hindi" : "english", targetWords: 45 });
  }, [track, options]);

  const finishRace = useCallback(
    async (r: EngineResult) => {
      const t = r.elapsedSec;
      const len = r.text.length;
      const finishTimes = RIVALS.map((rv) => ({ name: rv.name, t: timeToFinish(rv, track!.base, len) }));
      if (ghost) finishTimes.push({ name: "Your ghost", t: ghost.length });
      if (options.mode === "exam") finishTimes.push({ name: "Exam pace car", t: (len / 5 / (options.targetWpm || 30)) * 60 });
      finishTimes.push({ name: "You", t });
      finishTimes.sort((a, b) => a.t - b.t);
      const place = finishTimes.findIndex((f) => f.name === "You") + 1;
      if (track && (!ghost || t < ghost.length)) {
        const all = lsGet<Record<string, number[]>>(GHOST_KEY, {});
        all[track.id] = ghostRun.current;
        lsSet(GHOST_KEY, all);
      }
      setResult({ r, place, order: finishTimes.map((f) => f.name) });
      await save(r, { kind: "game", mode: "type-racer", language: options.hindi ? "hindi" : "english", examId: options.mode === "exam" ? options.examId : null });
    },
    [track, ghost, options, save],
  );

  const engine = useTypingEngine({ text, durationSec: null, onFinish: finishRace });

  // sounds: engine note follows your speed, music starts with the countdown
  const sfx = useRef(new SoundBank());
  const [prefs] = useArcadePrefs();
  useEffect(() => void sfx.current.applyPrefs(), [prefs]);
  useEffect(() => { const s = sfx.current; return () => s.dispose(); }, []);
  const typed = engine.typed.length;
  const wpmNow = countdown === 0 && now > 1 ? typed / 5 / (now / 60) : 0;
  useEffect(() => {
    if (countdown === null || result) return;
    if (countdown === 3) sfx.current.playMusic("race");
    if (countdown > 0) sfx.current.play("select", 1);
    else sfx.current.play("horn");
  }, [countdown, result]);
  useEffect(() => {
    if (countdown !== 0 || result) return;
    sfx.current.ambience("engine", 0.55, 0.7 + Math.min(1.1, wpmNow / 60));
    sfx.current.intensity(0.45 + Math.min(0.5, typed / Math.max(1, text.length) * 0.55));
  }, [countdown, result, wpmNow, typed, text.length]);
  useEffect(() => {
    if (!result) return;
    sfx.current.stopAmbience();
    sfx.current.music?.stop();
    sfx.current.play(result.place === 1 ? "win" : "lose");
  }, [result]);

  // countdown 3-2-1
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      start.current = performance.now();
      return;
    }
    const id = setTimeout(() => setCountdown((c) => (c ?? 1) - 1), 800);
    return () => clearTimeout(id);
  }, [countdown]);

  // race clock (rivals move even before you type)
  useEffect(() => {
    if (countdown !== 0 || result) return;
    const id = setInterval(() => {
      const t = (performance.now() - start.current) / 1000;
      setNow(t);
      ghostRun.current[Math.floor(t)] = engine.typed.length;
    }, 100);
    return () => clearInterval(id);
  }, [countdown, result, engine.typed.length]);

  if (!track) {
    return (
      <div className="th-race-pick">
        <h2>Choose a track</h2>
        <div className="th-drill-grid">
          {TRACKS.map((t) => (
            <button key={t.id} className="th-drill-card" onClick={() => { setTrack(t); setCountdown(3); }} style={{ borderLeft: `4px solid ${t.color}` }}>
              <strong>{t.name}</strong>
              <span className="th-small th-muted">{t.blurb}</span>
              <span className="th-small">Rivals around {t.base} WPM</span>
            </button>
          ))}
        </div>
        <button className="th-btn" onClick={onExit}><LogOut size={16} aria-hidden="true" /> Back to games</button>
      </div>
    );
  }

  const len = Math.max(1, text.length);
  const youP = engine.typed.length / len;
  const lanes = [
    { name: "You", color: "#f2a93b", p: youP, you: true },
    ...RIVALS.map((r) => ({ name: r.name, color: r.color, p: countdown === 0 ? Math.min(1, charsAt(r, track.base, now) / len) : 0, you: false })),
    ...(ghost ? [{ name: "Your ghost", color: "rgba(255,255,255,0.45)", p: Math.min(1, (ghost[Math.floor(now)] ?? ghost[ghost.length - 1] ?? 0) / len), you: false }] : []),
    ...(options.mode === "exam" ? [{ name: `Pace car ${options.targetWpm} WPM`, color: "#7fd8ff", p: countdown === 0 ? Math.min(1, ((options.targetWpm || 30) * 5 * (now / 60)) / len) : 0, you: false }] : []),
  ];

  return (
    <div className="th-race" ref={rootRef} data-typing-zone>
      <div className="th-race-head">
        <span className="th-race-title"><Flag size={18} aria-hidden="true" style={{ color: track.color }} /> {track.name}</span>
        <span className="th-game-hud-actions"><ArcadeSettings /><FullscreenButton target={rootRef} /><button className="th-icon-btn" onClick={onExit} aria-label="Quit"><LogOut size={18} /></button></span>
      </div>
      <div className="th-race-view">
        <Scene3D key={track.id} load={loadRace} live={{ lanes, theme: track.id, countdown }}>
          <RaceScene lanes={lanes} theme={track.id} title={track.name} countdown={countdown} />
        </Scene3D>
      </div>
      {countdown !== null && countdown > 0 && <div className="th-race-count" aria-live="assertive">{countdown}</div>}
      {result ? (
        <div className="th-game-card th-game-end" style={{ margin: "1rem auto" }}>
          <h2><Trophy size={22} aria-hidden="true" /> {result.place === 1 ? "You won!" : `You finished #${result.place}`}</h2>
          <dl className="th-game-stats">
            <div><dt>Speed</dt><dd>{Math.round(result.r.wpm)} WPM</dd></div>
            <div><dt>Accuracy</dt><dd>{result.r.accuracy}%</dd></div>
            <div><dt>Time</dt><dd>{Math.round(result.r.elapsedSec)}s</dd></div>
          </dl>
          <p className="th-small th-muted">Finishing order: {result.order.join(" → ")}</p>
          <div className="th-game-card-actions">
            <button className="th-btn th-btn-primary" onClick={() => { setResult(null); engine.reset(); setNow(0); setCountdown(3); }}><RotateCcw size={16} aria-hidden="true" /> Race again</button>
            {options.mode !== "exam" && <button className="th-btn" onClick={() => { setResult(null); setTrack(null); setCountdown(null); }}>Change track</button>}
            <button className="th-btn" onClick={onExit}>Back to games</button>
          </div>
        </div>
      ) : (
        <TypingStage engine={engine} hindi={options.hindi} fontSize={21} lines={3} disabled={countdown !== 0} />
      )}
    </div>
  );
}

function charsAt(r: Rival, base: number, t: number) {
  // integrate wpm over time (0.5 s steps)
  let chars = 0;
  for (let s = 0; s < t; s += 0.5) chars += (r.wpm(s, base) * 5) / 60 * Math.min(0.5, t - s);
  return chars;
}
function timeToFinish(r: Rival, base: number, len: number) {
  let chars = 0;
  let t = 0;
  while (chars < len && t < 900) {
    chars += (r.wpm(t, base) * 5) / 60 * 0.5;
    t += 0.5;
  }
  return t;
}
