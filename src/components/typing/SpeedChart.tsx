"use client";

import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from "recharts";
import type { EngineResult } from "@/hooks/useTypingEngine";

export default function SpeedChart({ samples, target }: { samples: EngineResult["samples"]; target?: number }) {
  const data = samples.map((s) => ({ t: s.t, wpm: s.wpm, raw: s.raw }));
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
        <CartesianGrid stroke="var(--th-line)" vertical={false} />
        <XAxis dataKey="t" tick={{ fill: "var(--th-text-3)", fontSize: 12 }} tickFormatter={(v) => `${v}s`} stroke="var(--th-line)" />
        <YAxis tick={{ fill: "var(--th-text-3)", fontSize: 12 }} stroke="var(--th-line)" allowDecimals={false} />
        <Tooltip
          contentStyle={{ background: "var(--th-bg-raised)", border: "1px solid var(--th-line)", borderRadius: 10, color: "var(--th-text)" }}
          formatter={(v, n) => [`${v} WPM`, n === "wpm" ? "Average net speed" : "Speed that second"]}
          labelFormatter={(l) => `${l} s`}
        />
        {target ? <ReferenceLine y={target} stroke="var(--th-marigold)" strokeDasharray="5 4" label={{ value: `Required ${target}`, fill: "var(--th-text-2)", fontSize: 11, position: "insideTopRight" }} /> : null}
        <Line type="monotone" dataKey="raw" stroke="var(--th-line-strong)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="wpm" stroke="var(--th-indigo)" strokeWidth={3} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
