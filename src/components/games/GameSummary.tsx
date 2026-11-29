"use client";

import { useMemo } from "react";
import { Gauge, Donut } from "@/components/viz/Radial";
import { Sparkline } from "@/components/viz/LineChart";
import { Bars } from "@/components/viz/Rect";
import type { EndStats } from "./core/WordGame";

/** Modern game-over summary: speed gauge, accuracy ring, speed curve and missed letters. */
export function GameSummary({ end, target }: { end: EndStats; target?: number }) {
  const t = end.trace!;
  const curve = useMemo(() => {
    const secs = Math.max(1, Math.ceil(end.seconds));
    const out: number[] = [];
    for (let s = 1; s <= secs; s++) {
      const to = s * 1000;
      const win = Math.min(5000, to);
      const n = t.ok.filter((x) => x > to - win && x <= to).length;
      out.push(Math.round((n / 5) * (60000 / win)));
    }
    return secs > 6 ? out.slice(2) : out;
  }, [t.ok, end.seconds]);
  const missed = Object.entries(t.missed).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const ok = t.ok.length;
  const err = t.err.length;
  return (
    <div className="th-game-sum">
      <div className="th-game-sum-row">
        <Gauge value={Math.round(end.wpm)} max={Math.max(60, Math.ceil((Math.max(end.wpm, target ?? 0) * 1.3) / 10) * 10)} label="WPM" size={150} target={target ? { value: target, label: "Exam pace" } : undefined} />
        <Donut size={150} data={[{ id: "ok", label: "Correct keys", value: ok, c: "var(--th-leaf)" }, { id: "err", label: "Wrong keys", value: err, c: "var(--th-ribbon)" }].filter((d) => d.value > 0)} center={{ value: `${Math.round(end.accuracy)}%`, label: "accuracy" }} />
      </div>
      {curve.length > 2 && (
        <div className="th-game-sum-curve">
          <span>Speed through the game</span>
          <Sparkline values={curve} width={300} height={46} c="var(--th-indigo)" label="Speed through the game" />
        </div>
      )}
      {missed.length > 0 && (
        <div className="th-game-sum-keys">
          <span>Letters you missed</span>
          <Bars width={300} rowH={22} valueLabel="Missed" data={missed.map(([k, n]) => ({ id: k, label: k, value: n, c: "var(--th-ribbon)" }))} />
        </div>
      )}
    </div>
  );
}
