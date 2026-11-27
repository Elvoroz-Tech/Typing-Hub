"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, SkipForward, RotateCcw, Film } from "lucide-react";
import type { TimelineEvent } from "@/hooks/useTypingEngine";
import { useI18n } from "@/components/providers/I18nProvider";

/** Rebuild what was typed at time `ms` from the timeline. */
export function typedAt(timeline: TimelineEvent[], ms: number): string {
  let s = "";
  for (const [t, d] of timeline) {
    if (t > ms) break;
    if (typeof d === "number") s = [...s].slice(0, Math.max(0, [...s].length - d)).join("");
    else s += d;
  }
  return s;
}

/** Moments worth jumping to: wrong keys and long pauses. */
function markers(timeline: TimelineEvent[], text: string) {
  const out: { ms: number; kind: "error" | "pause" }[] = [];
  let s = "";
  let last = 0;
  for (const [t, d] of timeline) {
    if (t - last > 1500 && s.length) out.push({ ms: last + 200, kind: "pause" });
    last = t;
    if (typeof d === "number") {
      s = s.slice(0, Math.max(0, s.length - d));
      continue;
    }
    const before = s.length;
    s += d;
    for (let i = 0; i < d.length; i++) if (s[before + i] !== text[before + i]) { out.push({ ms: t, kind: "error" }); break; }
  }
  return out;
}

export function ReplayPlayer({ timeline, text, hindi }: { timeline: TimelineEvent[]; text: string; hindi?: boolean }) {
  const { t, L } = useI18n();
  const end = timeline.length ? timeline[timeline.length - 1]![0] : 0;
  const [ms, setMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const raf = useRef<number | null>(null);
  const lastTick = useRef(0);
  const marks = useMemo(() => markers(timeline, text), [timeline, text]);
  const typed = useMemo(() => typedAt(timeline, ms), [timeline, ms]);

  useEffect(() => {
    if (!playing) return;
    lastTick.current = performance.now();
    const step = (now: number) => {
      const dt = (now - lastTick.current) * speed;
      lastTick.current = now;
      setMs((m) => {
        const n = Math.min(end, m + dt);
        if (n >= end) setPlaying(false);
        return n;
      });
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [playing, speed, end]);

  if (!timeline.length) return null;
  const nextMark = () => {
    const m = marks.find((x) => x.ms > ms + 50);
    if (m) setMs(m.ms);
  };
  const visibleEnd = Math.min(text.length, typed.length + 80);
  const start = Math.max(0, typed.length - 240);
  const chars = [...text.slice(start, visibleEnd)];

  return (
    <div className="th-panel th-replay">
      <h3><Film size={18} aria-hidden="true" /> {t("res.replay")}</h3>
      <p className={`th-replay-text${hindi ? " th-hindi" : ""}`} aria-hidden="true">
        {hindi ? (
          <>
            <span className="th-replay-typed">{typed.slice(start)}</span>
            <span className="th-replay-caret" />
            <span className="th-faint">{text.slice(typed.length, visibleEnd)}</span>
          </>
        ) : (
          chars.map((c, i) => {
            const idx = start + i;
            const got = typed[idx];
            const cls = got === undefined ? "p" : got === c ? "c" : "e";
            return <span key={idx} className={`th-ch th-ch-${cls}${idx === typed.length ? " is-caret" : ""}`}>{c}</span>;
          })
        )}
      </p>
      <input
        type="range"
        className="th-replay-range"
        min={0}
        max={end}
        step={50}
        value={ms}
        onChange={(e) => { setPlaying(false); setMs(Number(e.target.value)); }}
        aria-label={L("Replay position", "रीप्ले स्थिति")}
      />
      <div className="th-replay-marks" aria-hidden="true">
        {marks.slice(0, 300).map((m, i) => <span key={i} className={`is-${m.kind}`} style={{ left: `${(m.ms / Math.max(end, 1)) * 100}%` }} />)}
      </div>
      <div className="th-replay-ctrls">
        <button className="th-btn th-btn-sm" onClick={() => { if (ms >= end) setMs(0); setPlaying((p) => !p); }}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} {playing ? L("Pause", "रोकें") : L("Play", "चलाएँ")}
        </button>
        <button className="th-btn th-btn-sm" onClick={nextMark} disabled={!marks.some((x) => x.ms > ms + 50)}>
          <SkipForward size={16} aria-hidden="true" /> {L("Next mistake / pause", "अगली गलती / रुकावट")}
        </button>
        <button className="th-btn th-btn-sm th-btn-ghost" onClick={() => { setPlaying(false); setMs(0); }}><RotateCcw size={16} aria-hidden="true" /></button>
        <span className="th-chips">
          {[1, 2, 4].map((s) => <button key={s} className="th-chip" aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>)}
        </span>
        <span className="th-faint th-small">{(ms / 1000).toFixed(1)}s / {(end / 1000).toFixed(1)}s · <span className="th-replay-legend is-error" /> {L("mistake", "गलती")} <span className="th-replay-legend is-pause" /> {L("long pause", "लंबा रुकना")}</span>
      </div>
    </div>
  );
}
