"use client";

import { ResponsiveContainer, ComposedChart, Line, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

export default function TrendChart({ daily }: { daily: { _id: string; tests: number; avgWpm: number; bestWpm: number; avgAcc: number }[] }) {
  const data = daily.map((d) => ({ day: d._id.slice(5), avg: Math.round(d.avgWpm), best: Math.round(d.bestWpm), acc: Math.round(d.avgAcc), tests: d.tests }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid stroke="var(--th-line)" vertical={false} />
        <XAxis dataKey="day" tick={{ fill: "var(--th-text-3)", fontSize: 12 }} stroke="var(--th-line)" />
        <YAxis yAxisId="w" tick={{ fill: "var(--th-text-3)", fontSize: 12 }} stroke="var(--th-line)" />
        <YAxis yAxisId="a" orientation="right" domain={[50, 100]} tick={{ fill: "var(--th-text-3)", fontSize: 12 }} stroke="var(--th-line)" />
        <Tooltip contentStyle={{ background: "var(--th-bg-raised)", border: "1px solid var(--th-line)", borderRadius: 10, color: "var(--th-text)" }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar yAxisId="w" dataKey="tests" name="Tests" fill="var(--th-indigo-soft)" />
        <Line yAxisId="w" dataKey="avg" name="Average WPM" stroke="var(--th-indigo)" strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line yAxisId="w" dataKey="best" name="Best WPM" stroke="var(--th-marigold)" strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line yAxisId="a" dataKey="acc" name="Accuracy %" stroke="var(--th-leaf)" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
