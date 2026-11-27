"use client";

import { Timer, Gauge, Target, CircleAlert } from "lucide-react";
import type { TypingEngine } from "@/hooks/useTypingEngine";

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

export function LiveStats({ engine, target }: { engine: TypingEngine; target?: number }) {
  const { live, status } = engine;
  const time = live.remaining != null ? live.remaining : live.elapsed;
  const low = live.remaining != null && live.remaining <= 10 && status === "running";
  const pace = target && status !== "idle" ? (live.wpm >= target ? "ahead" : "behind") : null;
  return (
    <div className="th-live" role="status" aria-live="off">
      <div className={`th-live-item th-live-time${low ? " is-low" : ""}`}>
        <Timer size={16} aria-hidden="true" />
        <span className="th-live-val">{fmt(time)}</span>
        <span className="th-live-lbl">{live.remaining != null ? "left" : "time"}</span>
      </div>
      <div className="th-live-item">
        <Gauge size={16} aria-hidden="true" />
        <span className="th-live-val">{live.wpm}</span>
        <span className="th-live-lbl">WPM</span>
        {pace && <span className={`th-live-pace is-${pace}`}>{pace === "ahead" ? `≥ ${target}` : `< ${target}`}</span>}
      </div>
      <div className="th-live-item">
        <Target size={16} aria-hidden="true" />
        <span className="th-live-val">{live.accuracy}%</span>
        <span className="th-live-lbl">accuracy</span>
      </div>
      <div className="th-live-item th-live-hide-sm">
        <CircleAlert size={16} aria-hidden="true" />
        <span className="th-live-val">{live.errors}</span>
        <span className="th-live-lbl">errors</span>
      </div>
      <div className="th-live-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${live.remaining != null ? 1 - live.remaining / Math.max(1, live.remaining + live.elapsed) : live.progress})` }} />
      </div>
    </div>
  );
}
