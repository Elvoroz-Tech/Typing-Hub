"use client";

import { useRef, useState } from "react";
import { fmt, rel, Tip, TipRow, useTip, useKeyNav, useCountUp, color } from "./core";

const TAU = Math.PI * 2;
const polar = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.cos(a - Math.PI / 2), cy + r * Math.sin(a - Math.PI / 2)];

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  if (r0 <= 0) return `M${cx},${cy}L${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}Z`;
  return `M${x0},${y0}A${r1},${r1} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`;
}

/* ── Gauge / radial progress ─────────────────────────────────────── */
export function Gauge({
  value,
  max,
  label,
  unit = "",
  target,
  bands,
  size = 190,
  c = "var(--th-indigo)",
  run = true,
}: {
  value: number;
  max: number;
  label: string;
  unit?: string;
  target?: { value: number; label: string };
  /** coloured background zones, e.g. [{to: 25, c: red}, …] */
  bands?: { to: number; c: string; label: string }[];
  size?: number;
  c?: string;
  run?: boolean;
}) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const shown = useCountUp(value, 1100, run);
  const span = Math.PI * 1.5;
  const a0 = -span / 2;
  const cx = size / 2;
  const cy = size / 2 + 6;
  const r = size / 2 - 14;
  const angle = (v: number) => a0 + (Math.max(0, Math.min(max, v)) / max) * span;
  const pct = Math.round((value / max) * 100);
  return (
    <div className="th-viz-wrap th-gauge" style={{ width: size }}>
      <svg
        ref={ref}
        width={size}
        height={size * 0.86}
        viewBox={`0 0 ${size} ${size * 0.86}`}
        role="img"
        aria-label={`${label}: ${fmt(value)}${unit} of ${fmt(max)}${target ? `, ${target.label} ${target.value}` : ""}`}
        tabIndex={0}
        onPointerMove={(e) => {
          const p = rel(e, ref.current);
          show(p.x, p.y, (
            <>
              <div className="th-viz-tip-h">{label}</div>
              <TipRow c={c} label="You" value={`${fmt(value, 1)}${unit}`} />
              {target && <TipRow c="var(--th-marigold)" label={target.label} value={`${fmt(target.value)}${unit}`} />}
              {target && <div className="th-viz-tip-note">{value >= target.value ? `✓ ${fmt(value - target.value, 1)}${unit} above` : `${fmt(target.value - value, 1)}${unit} to go`}</div>}
              {bands && <div className="th-viz-tip-note">{bands.find((b) => value <= b.to)?.label}</div>}
            </>
          ));
        }}
        onPointerLeave={hide}
        onFocus={() => show(size / 2, 20, <TipRow c={c} label={label} value={`${fmt(value, 1)}${unit}`} />)}
        onBlur={hide}
      >
        <path className="th-gauge-track" d={arc(cx, cy, r - 12, r, a0, a0 + span)} />
        {bands?.map((b, i) => {
          const from = i ? bands[i - 1]!.to : 0;
          return <path key={i} d={arc(cx, cy, r + 3, r + 6, angle(from), angle(b.to))} fill={b.c} opacity={0.85} />;
        })}
        <path className="th-gauge-fill" d={arc(cx, cy, r - 12, r, a0, angle(shown))} fill={c} />
        {target && (() => {
          const [x0, y0] = polar(cx, cy, r - 18, angle(target.value));
          const [x1, y1] = polar(cx, cy, r + 8, angle(target.value));
          return <line className="th-gauge-target" x1={x0} y1={y0} x2={x1} y2={y1} />;
        })()}
        <text x={cx} y={cy + 2} textAnchor="middle" className="th-gauge-val">{fmt(shown)}</text>
        <text x={cx} y={cy + 22} textAnchor="middle" className="th-gauge-lbl">{unit ? `${unit.trim()} · ` : ""}{label}</text>
        <text x={cx} y={size * 0.84} textAnchor="middle" className="th-gauge-pct">{pct}% of {fmt(max)}</text>
      </svg>
      <Tip tip={tip} width={size} />
    </div>
  );
}

/* ── Donut ───────────────────────────────────────────────────────── */
export interface Slice {
  id: string;
  label: string;
  value: number;
  c?: string;
  hint?: string;
}

export function Donut({ data, size = 220, center, onSelect, selected }: { data: Slice[]; size?: number; center?: { value: string; label: string }; onSelect?: (id: string | null) => void; selected?: string | null }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const items = data.filter((d) => d.value > 0);
  const total = items.reduce((a, d) => a + d.value, 0) || 1;
  const nav = useKeyNav(items.length, (i) => onSelect?.(i == null ? null : items[i]!.id === selected ? null : items[i]!.id));
  const [hover, setHover] = useState<number | null>(null);
  const act = nav.active ?? hover;
  const cx = size / 2;
  const r = size / 2 - 10;
  const starts = items.map((_, i) => items.slice(0, i).reduce((acc, d) => acc + (d.value / total) * TAU, 0));
  const tipFor = (d: Slice, i: number) => (
    <>
      <div className="th-viz-tip-h">{d.label}</div>
      <TipRow c={d.c ?? color(i)} label="Count" value={fmt(d.value)} />
      <TipRow label="Share" value={`${fmt((d.value / total) * 100, 1)}%`} />
      {d.hint && <div className="th-viz-tip-note">{d.hint}</div>}
      {onSelect && <div className="th-viz-tip-note">Click to filter</div>}
    </>
  );
  const focus = act != null ? items[act] : null;
  return (
    <div className="th-viz-wrap th-donut" style={{ width: size }}>
      <svg ref={ref} width={size} height={size} role="listbox" aria-label="Donut chart" tabIndex={0} onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {items.map((d, i) => {
          const a0 = starts[i]!;
          const a1 = a0 + (d.value / total) * TAU;
          const mid = (a0 + a1) / 2;
          const on = act === i || selected === d.id;
          const [dx, dy] = polar(0, 0, on ? 8 : 0, mid);
          return (
            <path
              key={d.id}
              role="option"
              aria-selected={selected === d.id}
              aria-label={`${d.label}: ${d.value}`}
              className={`th-donut-slice${act != null && act !== i && selected !== d.id ? " is-dim" : ""}${selected === d.id ? " is-sel" : ""}`}
              style={{ ["--i" as string]: i, transform: `translate(${dx}px, ${dy}px)` }}
              d={arc(cx, cx, r * 0.62, r, a0 + 0.012, Math.max(a0 + 0.013, a1 - 0.012))}
              fill={d.c ?? color(i)}
              onPointerMove={(e) => {
                setHover(i);
                const p = rel(e, ref.current);
                show(p.x, p.y, tipFor(d, i));
              }}
              onPointerLeave={() => {
                setHover(null);
                hide();
              }}
              onClick={() => onSelect?.(selected === d.id ? null : d.id)}
            />
          );
        })}
        <text x={cx} y={cx - 2} textAnchor="middle" className="th-donut-val">{focus ? fmt(focus.value) : center?.value ?? fmt(total)}</text>
        <text x={cx} y={cx + 18} textAnchor="middle" className="th-donut-lbl">{focus ? focus.label.slice(0, 22) : center?.label ?? "total"}</text>
      </svg>
      <ul className="th-donut-legend">
        {items.map((d, i) => (
          <li key={d.id}>
            <button type="button" aria-pressed={selected === d.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onSelect?.(selected === d.id ? null : d.id)}>
              <i style={{ background: d.c ?? color(i) }} />
              <span>{d.label}</span>
              <b>{fmt(d.value)}</b>
            </button>
          </li>
        ))}
      </ul>
      <Tip tip={tip} width={size} />
    </div>
  );
}

/* ── Radar / spider ─────────────────────────────────────────────── */
export function Radar({
  axes,
  series,
  size = 300,
}: {
  axes: { id: string; label: string; hint?: string }[];
  series: { id: string; label: string; c: string; values: number[] }[];
  size?: number;
}) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const nav = useKeyNav(axes.length);
  const [hAxis, setHAxis] = useState<number | null>(null);
  const act = nav.active ?? hAxis;
  const cx = size / 2;
  const r = size / 2 - 46;
  const n = axes.length;
  const pt = (i: number, v: number) => polar(cx, cx, (Math.max(0, Math.min(100, v)) / 100) * r, (i / n) * TAU);
  const tipFor = (i: number) => (
    <>
      <div className="th-viz-tip-h">{axes[i]!.label}</div>
      {series.filter((s) => !hidden.has(s.id)).map((s) => <TipRow key={s.id} c={s.c} label={s.label} value={`${fmt(s.values[i] ?? 0)}/100`} />)}
      {axes[i]!.hint && <div className="th-viz-tip-note">{axes[i]!.hint}</div>}
    </>
  );
  return (
    <div className="th-viz-wrap th-radar" style={{ width: size }}>
      <svg ref={ref} width={size} height={size} role="img" aria-label={`Skill profile: ${axes.map((a, i) => `${a.label} ${series[0]?.values[i] ?? 0}`).join(", ")}`} tabIndex={0} onKeyDown={(e) => { nav.onKeyDown(e); }} onBlur={() => { nav.onBlur(); hide(); }} onKeyUp={() => nav.active != null && show(cx, 16, tipFor(nav.active))}>
        {[20, 40, 60, 80, 100].map((lv) => (
          <polygon key={lv} className="th-radar-ring" points={axes.map((_, i) => pt(i, lv).join(",")).join(" ")} />
        ))}
        {axes.map((a, i) => {
          const [x, y] = pt(i, 100);
          const [lx, ly] = polar(cx, cx, r + 22, (i / n) * TAU);
          return (
            <g key={a.id} className={`th-radar-axis${act === i ? " is-on" : ""}`} onPointerEnter={(e) => { setHAxis(i); const p = rel(e, ref.current); show(p.x, p.y, tipFor(i)); }} onPointerLeave={() => { setHAxis(null); hide(); }}>
              <line x1={cx} y1={cx} x2={x} y2={y} />
              <circle cx={lx} cy={ly} r={22} fill="transparent" />
              <text x={lx} y={ly + 4} textAnchor="middle">{a.label}</text>
            </g>
          );
        })}
        {series.filter((s) => !hidden.has(s.id)).map((s, si) => (
          <g key={s.id} className="th-radar-shape" style={{ ["--i" as string]: si, transformOrigin: `${cx}px ${cx}px` }}>
            <polygon points={s.values.map((v, i) => pt(i, v).join(",")).join(" ")} fill={s.c} fillOpacity={si === 0 ? 0.22 : 0.08} stroke={s.c} strokeWidth={si === 0 ? 2.5 : 1.6} strokeDasharray={si === 0 ? undefined : "5 4"} />
            {s.values.map((v, i) => {
              const [x, y] = pt(i, v);
              return <circle key={i} cx={x} cy={y} r={act === i ? 6 : 3.5} fill={s.c} className="th-radar-dot" />;
            })}
          </g>
        ))}
      </svg>
      {series.length > 1 && (
        <div className="th-viz-legend">
          {series.map((s) => (
            <button key={s.id} type="button" className="th-viz-leg" aria-pressed={!hidden.has(s.id)} onClick={() => setHidden((h) => { const n2 = new Set(h); if (n2.has(s.id)) n2.delete(s.id); else n2.add(s.id); return n2; })}>
              <i style={{ background: s.c }} />
              {s.label}
            </button>
          ))}
        </div>
      )}
      <Tip tip={tip} width={size} />
    </div>
  );
}

/* ── Sunburst (2-level hierarchy, click a ring to drill in) ──────── */
export interface Node {
  id: string;
  label: string;
  value?: number;
  c?: string;
  children?: Node[];
  hint?: string;
}
const sum = (n: Node): number => (n.children?.length ? n.children.reduce((a, c) => a + sum(c), 0) : n.value ?? 0);

export function Sunburst({ root, size = 300, unit = "" }: { root: Node; size?: number; unit?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [focus, setFocus] = useState<Node>(root);
  const [hov, setHov] = useState<string | null>(null);
  const cx = size / 2;
  const R = size / 2 - 6;
  const total = sum(focus) || 1;
  const rings: { n: Node; depth: number; a0: number; a1: number; c: string }[] = [];
  let a = 0;
  (focus.children ?? []).forEach((ch, i) => {
    const v = sum(ch);
    const a0 = a;
    const a1 = a + (v / total) * TAU;
    const c = ch.c ?? color(i);
    rings.push({ n: ch, depth: 1, a0, a1, c });
    let b = a0;
    (ch.children ?? []).forEach((g) => {
      const gv = sum(g);
      const b1 = b + (gv / total) * TAU;
      rings.push({ n: g, depth: 2, a0: b, a1: b1, c: g.c ?? c });
      b = b1;
    });
    a = a1;
  });
  const r1 = R * 0.36;
  const r2 = R * 0.68;
  return (
    <div className="th-viz-wrap th-sunburst" style={{ width: size }}>
      <svg ref={ref} width={size} height={size} role="img" aria-label={`${focus.label}: ${(focus.children ?? []).map((c) => `${c.label} ${sum(c)}`).join(", ")}`} tabIndex={0} onKeyDown={(e) => e.key === "Escape" && setFocus(root)}>
        {rings.map((rg, i) =>
          rg.a1 - rg.a0 < 0.002 ? null : (
            <path
              key={`${rg.n.id}-${i}`}
              className={`th-sun-arc${hov && hov !== rg.n.id ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              d={arc(cx, cx, rg.depth === 1 ? r1 : r2 + 2, rg.depth === 1 ? r2 : R, rg.a0 + 0.004, rg.a1 - 0.004)}
              fill={rg.c}
              fillOpacity={rg.depth === 1 ? 0.95 : 0.62}
              onPointerMove={(e) => {
                setHov(rg.n.id);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{rg.n.label}</div>
                    <TipRow c={rg.c} label="Value" value={`${fmt(sum(rg.n))}${unit}`} />
                    <TipRow label={`Share of ${focus.label}`} value={`${fmt((sum(rg.n) / total) * 100, 1)}%`} />
                    {rg.n.hint && <div className="th-viz-tip-note">{rg.n.hint}</div>}
                    {rg.n.children?.length ? <div className="th-viz-tip-note">Click to zoom in</div> : null}
                  </>
                ));
              }}
              onPointerLeave={() => {
                setHov(null);
                hide();
              }}
              onClick={() => rg.n.children?.length && (setFocus(rg.n), hide())}
            />
          ),
        )}
        <circle cx={cx} cy={cx} r={r1 - 4} className="th-sun-center" onClick={() => setFocus(root)} />
        <text x={cx} y={cx - 2} textAnchor="middle" className="th-donut-val">{fmt(total)}{unit}</text>
        <text x={cx} y={cx + 16} textAnchor="middle" className="th-donut-lbl">{focus === root ? focus.label : "◀ back"}</text>
      </svg>
      <Tip tip={tip} width={size} />
    </div>
  );
}
