"use client";

import { useMemo, useRef, useState } from "react";
import { scale, ticks, fmt, rel, Tip, TipRow, useTip, useKeyNav, color, useCountUp } from "./core";
import { Sparkline } from "./LineChart";

const q = (s: number[], p: number) => {
  if (!s.length) return 0;
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo]! + (s[Math.min(s.length - 1, lo + 1)]! - s[lo]!) * (i - lo);
};

/* ── Violin + box plot per group ─────────────────────────────────── */
export function Violin({ groups, width, height = 260, unit = " ms", cap }: { groups: { id: string; label: string; values: number[]; c?: string }[]; width: number; height?: number; unit?: string; cap?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"violin" | "box">("violin");
  const [hov, setHov] = useState<number | null>(null);
  const all = groups.flatMap((g) => g.values);
  const hi = cap ?? Math.min(q([...all].sort((a, b) => a - b), 0.98) * 1.1, 2000);
  const yt = ticks(0, hi, 5);
  const sy = scale(0, yt[yt.length - 1]!, height - 26, 10);
  const colW = (width - 50) / Math.max(1, groups.length);
  const stats = useMemo(
    () =>
      groups.map((g) => {
        const s = [...g.values].filter((v) => v <= hi).sort((a, b) => a - b);
        // kernel density on 30 bins
        const bins = 30;
        const dens = Array.from({ length: bins }, (_, b) => {
          const y = (b / (bins - 1)) * hi;
          const bw = hi / 14;
          return s.reduce((acc, v) => acc + Math.exp(-(((v - y) / bw) ** 2) / 2), 0);
        });
        const mx = Math.max(1e-9, ...dens);
        return { s, dens: dens.map((d) => d / mx), q1: q(s, 0.25), med: q(s, 0.5), q3: q(s, 0.75), lo: q(s, 0.05), hi: q(s, 0.95), n: s.length };
      }),
    [groups, hi],
  );
  return (
    <div className="th-viz-wrap">
      <div className="th-viz-toolbar">
        <div className="th-viz-seg" role="radiogroup" aria-label="Plot type">
          {(["violin", "box"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{m === "violin" ? "Violin" : "Box"}</button>)}
        </div>
      </div>
      <svg ref={ref} width={width} height={height} role="img" aria-label={`Distribution: ${groups.map((g, i) => `${g.label} median ${Math.round(stats[i]!.med)}${unit}`).join(", ")}`} tabIndex={0}>
        {yt.map((v) => (
          <g key={v}>
            <line className="th-viz-grid" x1={44} x2={width} y1={sy(v)} y2={sy(v)} />
            <text className="th-viz-axis" x={38} y={sy(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {groups.map((g, i) => {
          const st = stats[i]!;
          const cx = 50 + colW * i + colW / 2;
          const half = Math.min(colW * 0.42, 60);
          const c = g.c ?? color(i);
          const pts = st.dens.map((d, b) => [sy((b / (st.dens.length - 1)) * hi), d * half] as const);
          const shape = `M${cx},${pts[0]![0]}` + pts.map(([y, w]) => `L${cx + w},${y}`).join("") + pts.slice().reverse().map(([y, w]) => `L${cx - w},${y}`).join("") + "Z";
          return (
            <g
              key={g.id}
              className={`th-violin${hov != null && hov !== i ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i, transformOrigin: `${cx}px ${height}px` }}
              onPointerMove={(e) => {
                setHov(i);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{g.label}</div>
                    <TipRow c={c} label="Median" value={`${fmt(st.med)}${unit}`} />
                    <TipRow label="Middle half" value={`${fmt(st.q1)}–${fmt(st.q3)}${unit}`} />
                    <TipRow label="Most (5–95%)" value={`${fmt(st.lo)}–${fmt(st.hi)}${unit}`} />
                    <TipRow label="Keystrokes" value={fmt(st.n)} />
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            >
              {mode === "violin" && st.n > 2 && <path d={shape} fill={c} fillOpacity={0.28} stroke={c} />}
              <line x1={cx} x2={cx} y1={sy(st.lo)} y2={sy(st.hi)} stroke={c} strokeWidth={1.5} />
              <rect x={cx - (mode === "box" ? 18 : 6)} y={sy(st.q3)} width={mode === "box" ? 36 : 12} height={Math.max(2, sy(st.q1) - sy(st.q3))} rx={3} fill={mode === "box" ? c : "var(--th-bg-raised)"} fillOpacity={mode === "box" ? 0.5 : 1} stroke={c} />
              <line x1={cx - (mode === "box" ? 18 : 6)} x2={cx + (mode === "box" ? 18 : 6)} y1={sy(st.med)} y2={sy(st.med)} stroke="var(--th-text)" strokeWidth={2.5} />
              <text className="th-viz-axis" x={cx} y={height - 8} textAnchor="middle">{g.label}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Bubble scatter ──────────────────────────────────────────────── */
export function Bubble({ points, width, height = 280, xLabel, yLabel, onSelect, selected }: { points: { id: string; x: number; y: number; r: number; c?: string; label: string; hint?: string }[]; width: number; height?: number; xLabel: string; yLabel: string; onSelect?: (id: string | null) => void; selected?: string | null }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const nav = useKeyNav(points.length, (i) => onSelect?.(i == null ? null : points[i]!.id));
  const [hov, setHov] = useState<string | null>(null);
  const xs = ticks(0, Math.max(1, ...points.map((p) => p.x)) * 1.05, 5);
  const ys = ticks(0, Math.max(1, ...points.map((p) => p.y)) * 1.1, 5);
  const rMax = Math.max(1, ...points.map((p) => p.r));
  const pad = 18; // room for the biggest bubble
  const sx = scale(0, xs[xs.length - 1]!, 46 + pad / 2, width - 12 - pad);
  const sy = scale(0, ys[ys.length - 1]!, height - 34, 12 + pad);
  const act = nav.active != null ? points[nav.active]?.id : hov;
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="listbox" aria-label={`Scatter: ${yLabel} by ${xLabel}`} tabIndex={0} onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {ys.map((v) => (
          <g key={`y${v}`}>
            <line className="th-viz-grid" x1={46} x2={width - 12} y1={sy(v)} y2={sy(v)} />
            <text className="th-viz-axis" x={40} y={sy(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {xs.map((v) => <text key={`x${v}`} className="th-viz-axis" x={sx(v)} y={height - 16} textAnchor="middle">{fmt(v)}</text>)}
        <text className="th-viz-axis th-axis-title" x={width / 2} y={height - 2} textAnchor="middle">{xLabel}</text>
        <text className="th-viz-axis th-axis-title" x={12} y={height / 2} transform={`rotate(-90 12 ${height / 2})`} textAnchor="middle">{yLabel}</text>
        {points.map((p, i) => {
          const on = act === p.id || selected === p.id;
          return (
            <circle
              key={p.id}
              role="option"
              aria-selected={selected === p.id}
              aria-label={p.label}
              className={`th-bubble${on ? " is-on" : act || selected ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={4 + (p.r / rMax) * 14}
              fill={p.c ?? color(0)}
              onPointerMove={(e) => {
                setHov(p.id);
                const r = rel(e, ref.current);
                show(r.x, r.y, (
                  <>
                    <div className="th-viz-tip-h">{p.label}</div>
                    <TipRow label={xLabel} value={fmt(p.x, 1)} />
                    <TipRow label={yLabel} value={fmt(p.y, 1)} />
                    {p.hint && <div className="th-viz-tip-note">{p.hint}</div>}
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
              onClick={() => onSelect?.(selected === p.id ? null : p.id)}
            />
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Heatmap matrix (rows × columns) ─────────────────────────────── */
export function Heatmap({ rows, cols, value, width, cell = 22, label, c = "var(--th-indigo)", unit = "" }: { rows: string[]; cols: string[]; value: (r: number, c: number) => number; width: number; cell?: number; label: (r: number, c: number) => string; c?: string; unit?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const [hov, setHov] = useState<[number, number] | null>(null);
  const max = Math.max(1, ...rows.flatMap((_, r) => cols.map((__, k) => value(r, k))));
  const cw = Math.max(10, Math.min(cell * 1.6, (width - 64) / Math.max(1, cols.length)));
  return (
    <div className="th-viz-wrap th-heat" ref={ref}>
      <div className="th-heat-grid" style={{ gridTemplateColumns: `60px repeat(${cols.length}, ${cw}px)` }} role="grid" aria-label="Heatmap">
        <span />
        {cols.map((cl, k) => <span key={k} className="th-heat-col">{cols.length > 20 && k % Math.ceil(cols.length / 12) ? "" : cl}</span>)}
        {rows.map((rw, r) => (
          <div key={rw} role="row" style={{ display: "contents" }}>
            <span className="th-heat-row">{rw}</span>
            {cols.map((_, k) => {
              const v = value(r, k);
              const on = hov && (hov[0] === r || hov[1] === k);
              return (
                <span
                  key={k}
                  role="gridcell"
                  tabIndex={-1}
                  aria-label={label(r, k)}
                  className={`th-heat-cell${on ? " is-cross" : ""}`}
                  style={{ ["--i" as string]: r * cols.length + k, background: v ? `color-mix(in srgb, ${c} ${Math.round(18 + (v / max) * 82)}%, transparent)` : undefined, height: cell }}
                  onPointerMove={(e) => {
                    setHov([r, k]);
                    const p = rel(e, ref.current);
                    show(p.x, p.y, (
                      <>
                        <div className="th-viz-tip-h">{label(r, k)}</div>
                        <TipRow c={c} label="Value" value={`${fmt(v, 1)}${unit}`} />
                      </>
                    ));
                  }}
                  onPointerLeave={() => { setHov(null); hide(); }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Calendar heatmap (GitHub style) ─────────────────────────────── */
export function CalendarHeat({ days, width, unit = " tests", onSelect }: { days: { day: string; n: number; extra?: string }[]; width: number; unit?: string; onSelect?: (day: string) => void }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...days.map((d) => d.n));
  const first = days[0] ? new Date(`${days[0].day}T00:00:00`).getDay() : 0;
  const cells = [...Array(first).fill(null), ...days];
  const weeks = Math.ceil(cells.length / 7);
  const size = Math.max(10, Math.min(weeks <= 10 ? 34 : 18, (width - 30) / weeks - 3));
  return (
    <div className="th-viz-wrap" ref={ref}>
      <div className="th-cal" style={{ gridTemplateRows: `repeat(7, ${size}px)`, gridAutoColumns: `${size}px` }} role="grid" aria-label="Practice calendar">
        {cells.map((d, i) =>
          d ? (
            <button
              key={d.day}
              type="button"
              className="th-cal-cell"
              style={{ ["--i" as string]: i, background: d.n ? `color-mix(in srgb, var(--th-leaf) ${Math.round(25 + (d.n / max) * 75)}%, var(--th-bg-sunken))` : undefined }}
              aria-label={`${d.day}: ${d.n}${unit}`}
              onPointerMove={(e) => {
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{new Date(`${d.day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</div>
                    <TipRow c="var(--th-leaf)" label="Practice" value={`${d.n}${unit}`} />
                    {d.extra && <div className="th-viz-tip-note">{d.extra}</div>}
                  </>
                ));
              }}
              onPointerLeave={hide}
              onClick={() => onSelect?.(d.day)}
            />
          ) : (
            <span key={`e${i}`} />
          ),
        )}
      </div>
      <div className="th-cal-scale" aria-hidden="true">Less {[0, 0.25, 0.5, 0.75, 1].map((k) => <i key={k} style={{ background: k ? `color-mix(in srgb, var(--th-leaf) ${Math.round(25 + k * 75)}%, var(--th-bg-sunken))` : "var(--th-bg-sunken)" }} />)} More</div>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Stream graph (stacked, centred wiggle) ───────────────────────── */
export function Stream({ x, layers, width, height = 220, xLabel = String }: { x: (string | number)[]; layers: { id: string; label: string; c: string; values: number[] }[]; width: number; height?: number; xLabel?: (v: string | number) => string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const [hi, setHi] = useState<number | null>(null);
  const n = x.length;
  const totals = x.map((_, i) => layers.reduce((a, l) => a + (l.values[i] ?? 0), 0));
  const max = Math.max(1, ...totals);
  const sx = scale(0, Math.max(1, n - 1), 8, width - 8);
  const sy = scale(-max / 2, max / 2, height - 22, 6);
  const smooth = (vals: number[]) => vals.map((_, i) => (vals[i - 1] ?? vals[i]!) * 0.25 + vals[i]! * 0.5 + (vals[i + 1] ?? vals[i]!) * 0.25);
  // each layer sits on top of the previous one (computed up front — no mutation during render callbacks)
  const shapes: { l: (typeof layers)[number]; d: string }[] = [];
  for (let k = 0, base = x.map((_, i) => -totals[i]! / 2); k < layers.length; k++) {
    const l = layers[k]!;
    const v = smooth(l.values.map((z) => z ?? 0));
    const top = base.map((b, i) => b + v[i]!);
    const bottom = base;
    shapes.push({ l, d: `M${sx(0)},${sy(bottom[0]!)}` + top.map((t, i) => `L${sx(i)},${sy(t)}`).join("") + bottom.map((_, i) => `L${sx(n - 1 - i)},${sy(bottom[n - 1 - i]!)}`).join("") + "Z" });
    base = top;
  }
  return (
    <div className="th-viz-wrap">
      <div className="th-viz-legend">
        {layers.map((l) => (
          <button key={l.id} type="button" className="th-viz-leg" aria-pressed={hov === l.id} onMouseEnter={() => setHov(l.id)} onMouseLeave={() => setHov(null)}>
            <i style={{ background: l.c }} />
            {l.label}
          </button>
        ))}
      </div>
      <svg
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label={`Stream graph of ${layers.map((l) => l.label).join(", ")}`}
        tabIndex={0}
        onPointerMove={(e) => {
          const p = rel(e, ref.current);
          const i = Math.max(0, Math.min(n - 1, Math.round(((p.x - 8) / (width - 16)) * (n - 1))));
          setHi(i);
          show(p.x, p.y, (
            <>
              <div className="th-viz-tip-h">{xLabel(x[i]!)}</div>
              {layers.map((l) => <TipRow key={l.id} c={l.c} label={l.label} value={fmt(l.values[i] ?? 0)} />)}
            </>
          ));
        }}
        onPointerLeave={() => { setHi(null); hide(); }}
      >
        {shapes.map(({ l, d }, k) => (
          <path key={l.id} className={`th-stream${hov && hov !== l.id ? " is-dim" : ""}`} style={{ ["--i" as string]: k }} d={d} fill={l.c} onPointerEnter={() => setHov(l.id)} onPointerLeave={() => setHov(null)} />
        ))}
        {hi != null && <line className="th-viz-cross-line" x1={sx(hi)} x2={sx(hi)} y1={4} y2={height - 20} />}
        {x.map((v, i) => (i % Math.max(1, Math.ceil(n / Math.max(3, Math.floor(width / 70)))) === 0 ? <text key={i} className="th-viz-axis" x={sx(i)} y={height - 6} textAnchor="middle">{xLabel(v)}</text> : null))}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Candlestick (daily open / high / low / close) ───────────────── */
export function Candles({ days, width, height = 260, unit = " WPM" }: { days: { day: string; open: number; close: number; high: number; low: number; n: number }[]; width: number; height?: number; unit?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const nav = useKeyNav(days.length);
  const [hov, setHov] = useState<number | null>(null);
  const act = nav.active ?? hov;
  const lo = Math.min(...days.map((d) => d.low));
  const hiV = Math.max(...days.map((d) => d.high));
  const yt = ticks(Math.max(0, lo - 5), hiV + 5, 5);
  const sy = scale(yt[0]!, yt[yt.length - 1]!, height - 26, 10);
  const step = (width - 54) / Math.max(1, days.length);
  const bw = Math.max(4, Math.min(22, step * 0.6));
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="listbox" aria-label="Daily speed range" tabIndex={0} onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {yt.map((v) => (
          <g key={v}>
            <line className="th-viz-grid" x1={44} x2={width - 6} y1={sy(v)} y2={sy(v)} />
            <text className="th-viz-axis" x={38} y={sy(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = 48 + i * step + step / 2;
          const up = d.close >= d.open;
          const c = up ? "var(--th-leaf)" : "var(--th-ribbon)";
          return (
            <g
              key={d.day}
              role="option"
              aria-selected={act === i}
              className={`th-candle${act != null && act !== i ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i, transformOrigin: `${x}px ${sy((d.open + d.close) / 2)}px` }}
              onPointerMove={(e) => {
                setHov(i);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{d.day} · {d.n} test{d.n === 1 ? "" : "s"}</div>
                    <TipRow label="First test" value={`${fmt(d.open)}${unit}`} />
                    <TipRow c={c} label="Last test" value={`${fmt(d.close)}${unit}`} />
                    <TipRow label="Best" value={`${fmt(d.high)}${unit}`} />
                    <TipRow label="Lowest" value={`${fmt(d.low)}${unit}`} />
                    <div className="th-viz-tip-note">{up ? "▲ You finished the day faster than you started" : "▼ You finished slower — tired? try shorter sessions"}</div>
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            >
              <line x1={x} x2={x} y1={sy(d.high)} y2={sy(d.low)} stroke={c} strokeWidth={1.6} />
              <rect x={x - bw / 2} y={sy(Math.max(d.open, d.close))} width={bw} height={Math.max(2, Math.abs(sy(d.open) - sy(d.close)))} rx={2} fill={c} fillOpacity={up ? 0.85 : 0.6} />
              {(i % Math.max(1, Math.ceil(days.length / 10)) === 0) && <text className="th-viz-axis" x={x} y={height - 8} textAnchor="middle">{d.day.slice(5)}</text>}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Bump chart: ranking over time ───────────────────────────────── */
export function Bump({ x, items, width, height = 260 }: { x: string[]; items: { id: string; label: string; ranks: (number | null)[] }[]; width: number; height?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const maxRank = Math.max(1, ...items.flatMap((it) => it.ranks.filter((r): r is number => r != null)));
  const sx = scale(0, Math.max(1, x.length - 1), 40, width - 50);
  const sy = scale(1, maxRank, 18, height - 26);
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="img" aria-label="Ranking over time" tabIndex={0}>
        {x.map((v, i) => <text key={i} className="th-viz-axis" x={sx(i)} y={height - 6} textAnchor="middle">{v}</text>)}
        {Array.from({ length: maxRank }, (_, r) => <text key={r} className="th-viz-axis" x={18} y={sy(r + 1) + 4} textAnchor="middle">#{r + 1}</text>)}
        {items.map((it, k) => {
          const pts = it.ranks.map((r, i) => (r == null ? null : ([sx(i), sy(r)] as const))).filter(Boolean) as (readonly [number, number])[];
          const c = color(k);
          const dim = hov && hov !== it.id;
          return (
            <g key={it.id} className={`th-bump${dim ? " is-dim" : ""}`} style={{ ["--i" as string]: k }} onPointerEnter={() => setHov(it.id)} onPointerLeave={() => { setHov(null); hide(); }}>
              <path d={pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("")} stroke={c} pathLength={1} className="th-viz-line" />
              {it.ranks.map((r, i) =>
                r == null ? null : (
                  <g
                    key={i}
                    onPointerMove={(e) => {
                      const p = rel(e, ref.current);
                      show(p.x, p.y, (
                        <>
                          <div className="th-viz-tip-h">“{it.label}” · {x[i]}</div>
                          <TipRow c={c} label="Rank among weak keys" value={`#${r}`} />
                        </>
                      ));
                    }}
                  >
                    <circle cx={sx(i)} cy={sy(r)} r={11} fill={c} />
                    <text x={sx(i)} y={sy(r) + 4} textAnchor="middle" className="th-bump-lbl">{it.label}</text>
                  </g>
                ),
              )}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Parallel coordinates with per-axis brushing ─────────────────── */
export function Parallel({ axes, rows, width, height = 280 }: { axes: { id: string; label: string; unit?: string }[]; rows: { id: string; label: string; values: Record<string, number>; c?: string }[]; width: number; height?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const [brush, setBrush] = useState<Record<string, [number, number]>>({});
  const drag = useRef<{ axis: string; y0: number } | null>(null);
  const [live, setLive] = useState<{ axis: string; a: number; b: number } | null>(null);
  const ext = Object.fromEntries(axes.map((a) => {
    const v = rows.map((r) => r.values[a.id] ?? 0);
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    return [a.id, [lo, hi === lo ? lo + 1 : hi] as [number, number]];
  }));
  const ax = scale(0, Math.max(1, axes.length - 1), 40, width - 40);
  const Y0 = 24;
  const Y1 = height - 22;
  const ay = (id: string, v: number) => scale(ext[id]![0], ext[id]![1], Y1, Y0)(v);
  const inside = (r: (typeof rows)[number]) => axes.every((a) => {
    const b = brush[a.id];
    if (!b) return true;
    const y = ay(a.id, r.values[a.id] ?? 0);
    return y >= Math.min(...b) && y <= Math.max(...b);
  });
  const active = rows.filter(inside).length;
  return (
    <div className="th-viz-wrap">
      <div className="th-viz-toolbar">
        <span className="th-viz-hint">Drag along any axis to filter · {active}/{rows.length} shown</span>
        {Object.keys(brush).length > 0 && <button type="button" className="th-viz-chip" onClick={() => setBrush({})}>Clear filters</button>}
      </div>
      <svg
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label="Parallel coordinates"
        tabIndex={0}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const p = rel(e, ref.current);
          setLive({ axis: drag.current.axis, a: drag.current.y0, b: Math.max(Y0, Math.min(Y1, p.y)) });
        }}
        onPointerUp={() => {
          if (live && Math.abs(live.b - live.a) > 6) setBrush((b) => ({ ...b, [live.axis]: [live.a, live.b] }));
          else if (drag.current) setBrush((b) => { const n = { ...b }; delete n[drag.current!.axis]; return n; });
          drag.current = null;
          setLive(null);
        }}
      >
        {rows.map((r, i) => {
          const ok = inside(r);
          const d = axes.map((a, k) => `${k ? "L" : "M"}${ax(k)},${ay(a.id, r.values[a.id] ?? 0)}`).join("");
          return (
            <path
              key={r.id}
              className={`th-pc-line${!ok ? " is-out" : hov && hov !== r.id ? " is-dim" : hov === r.id ? " is-on" : ""}`}
              style={{ ["--i" as string]: i }}
              d={d}
              stroke={r.c ?? color(i)}
              pathLength={1}
              onPointerMove={(e) => {
                setHov(r.id);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{r.label}</div>
                    {axes.map((a) => <TipRow key={a.id} label={a.label} value={`${fmt(r.values[a.id] ?? 0, 1)}${a.unit ?? ""}`} />)}
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            />
          );
        })}
        {axes.map((a, k) => {
          const b = live?.axis === a.id ? [live.a, live.b] : brush[a.id];
          return (
            <g key={a.id} className="th-pc-axis" onPointerDown={(e) => { const p = rel(e, ref.current); drag.current = { axis: a.id, y0: Math.max(Y0, Math.min(Y1, p.y)) }; }}>
              <rect x={ax(k) - 14} y={Y0} width={28} height={Y1 - Y0} fill="transparent" style={{ cursor: "ns-resize" }} />
              <line x1={ax(k)} x2={ax(k)} y1={Y0} y2={Y1} />
              {b && <rect className="th-pc-brush" x={ax(k) - 8} y={Math.min(...b)} width={16} height={Math.abs(b[1]! - b[0]!)} rx={4} />}
              <text x={ax(k)} y={14} textAnchor="middle" className="th-pc-title">{a.label}</text>
              <text x={ax(k) + 6} y={Y0 + 4} className="th-viz-axis">{fmt(ext[a.id]![1])}</text>
              <text x={ax(k) + 6} y={Y1} className="th-viz-axis">{fmt(ext[a.id]![0])}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Word cloud (spiral placement) ───────────────────────────────── */
export function WordCloud({ words, width, height = 220, onSelect, selected }: { words: { text: string; n: number; c?: string; hint?: string }[]; width: number; height?: number; onSelect?: (t: string | null) => void; selected?: string | null }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const placed = useMemo(() => {
    const max = Math.max(1, ...words.map((w) => w.n));
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const out: { w: (typeof words)[number]; x: number; y: number; fs: number }[] = [];
    for (const w of [...words].sort((a, b) => b.n - a.n).slice(0, 40)) {
      const fs = 13 + (w.n / max) * 22;
      const bw = w.text.length * fs * 0.6 + 6;
      const bh = fs + 4;
      for (let t = 0; t < 600; t += 1) {
        const a = t * 0.35;
        const r = 3 * a;
        const x = width / 2 + r * Math.cos(a) - bw / 2;
        const y = height / 2 + r * Math.sin(a) * 0.6 - bh / 2;
        if (x < 2 || y < 2 || x + bw > width - 2 || y + bh > height - 2) continue;
        if (boxes.some((b) => x < b.x + b.w && x + bw > b.x && y < b.y + b.h && y + bh > b.y)) continue;
        boxes.push({ x, y, w: bw, h: bh });
        out.push({ w, x: x + bw / 2, y: y + bh - 6, fs });
        break;
      }
    }
    return out;
  }, [words, width, height]);
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="list" aria-label="Word cloud" tabIndex={0}>
        {placed.map((p, i) => (
          <text
            key={p.w.text}
            role="listitem"
            className={`th-cloud-word${selected && selected !== p.w.text ? " is-dim" : ""}${selected === p.w.text ? " is-sel" : ""}`}
            style={{ ["--i" as string]: i, fontSize: p.fs }}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            fill={p.w.c ?? color(i)}
            onPointerMove={(e) => {
              const r = rel(e, ref.current);
              show(r.x, r.y, (
                <>
                  <div className="th-viz-tip-h">{p.w.text}</div>
                  <TipRow c={p.w.c ?? color(i)} label="Times" value={fmt(p.w.n)} />
                  {p.w.hint && <div className="th-viz-tip-note">{p.w.hint}</div>}
                </>
              ));
            }}
            onPointerLeave={hide}
            onClick={() => onSelect?.(selected === p.w.text ? null : p.w.text)}
          >
            {p.w.text}
          </text>
        ))}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── KPI card: count-up number + delta + sparkline ───────────────── */
export function Kpi({ label, value, unit = "", decimals = 0, delta, spark, c = "var(--th-indigo)", hint, icon, run = true }: { label: string; value: number; unit?: string; decimals?: number; delta?: { value: number; good: boolean; label?: string } | null; spark?: number[]; c?: string; hint?: string; icon?: React.ReactNode; run?: boolean }) {
  const v = useCountUp(value, 1000, run);
  return (
    <div className="th-kpi2" style={{ ["--kc" as string]: c }} title={hint} tabIndex={0}>
      <div className="th-kpi2-top">
        <span className="th-kpi2-lbl">{icon}{label}</span>
        {delta && (
          <span className={`th-kpi2-delta ${delta.good ? "is-good" : "is-bad"}`} title={delta.label}>
            {delta.value > 0 ? "▲" : delta.value < 0 ? "▼" : "•"} {fmt(Math.abs(delta.value), decimals)}
          </span>
        )}
      </div>
      <div className="th-kpi2-val">
        {fmt(v, decimals)}
        <small>{unit}</small>
      </div>
      {spark && spark.length > 1 && <Sparkline values={spark} c={c} width={140} height={30} label={label} />}
      {hint && <div className="th-kpi2-hint">{hint}</div>}
    </div>
  );
}
