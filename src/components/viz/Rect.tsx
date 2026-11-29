"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import { scale, fmt, rel, Tip, TipRow, useTip, useKeyNav, color, ticks } from "./core";
import type { Node } from "./Radial";

/* ── Horizontal bars (sortable, click to select) ────────────────── */
export interface BarItem {
  id: string;
  label: string;
  value: number;
  c?: string;
  sub?: string;
  hint?: string;
}

export function Bars({ data, width, unit = "", max: maxIn, onSelect, selected, rowH = 28, valueLabel = "Value" }: { data: BarItem[]; width: number; unit?: string; max?: number; onSelect?: (id: string | null) => void; selected?: string | null; rowH?: number; valueLabel?: string }) {
  const [desc, setDesc] = useState(true);
  const { tip, show, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const items = useMemo(() => [...data].sort((a, b) => (desc ? b.value - a.value : a.value - b.value)), [data, desc]);
  const nav = useKeyNav(items.length, (i) => onSelect?.(i == null ? null : items[i]!.id));
  const max = maxIn ?? Math.max(1, ...items.map((d) => d.value));
  const labelW = Math.min(150, Math.max(54, width * 0.26));
  const barW = Math.max(40, width - labelW - 64);
  return (
    <div className="th-viz-wrap" ref={ref}>
      <div className="th-viz-toolbar">
        <button type="button" className="th-viz-chip" onClick={() => setDesc((d) => !d)} aria-label={desc ? "Sort ascending" : "Sort descending"}>
          {desc ? <ArrowDownWideNarrow size={13} /> : <ArrowUpNarrowWide size={13} />} {desc ? "Highest first" : "Lowest first"}
        </button>
      </div>
      <div className="th-bars" role="listbox" aria-label="Bar chart" tabIndex={0} onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {items.map((d, i) => {
          const on = nav.active === i || selected === d.id;
          return (
            <div
              key={d.id}
              role="option"
              aria-selected={selected === d.id}
              className={`th-bar-row${on ? " is-on" : ""}${(nav.active != null || selected) && !on ? " is-dim" : ""}`}
              style={{ height: rowH, ["--i" as string]: i }}
              onPointerMove={(e) => {
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{d.label}</div>
                    <TipRow c={d.c ?? color(0)} label={valueLabel} value={`${fmt(d.value, 1)}${unit}`} />
                    {d.sub && <div className="th-viz-tip-note">{d.sub}</div>}
                    {d.hint && <div className="th-viz-tip-note">{d.hint}</div>}
                  </>
                ));
              }}
              onPointerLeave={hide}
              onClick={() => onSelect?.(selected === d.id ? null : d.id)}
            >
              <span className="th-bar-lbl" style={{ width: labelW }}>{d.label}</span>
              <span className="th-bar-track" style={{ width: barW }}>
                <span className="th-bar-fill" style={{ width: `${(Math.max(0, d.value) / max) * 100}%`, background: d.c ?? color(0) }} />
              </span>
              <span className="th-bar-val">{fmt(d.value, d.value < 10 ? 1 : 0)}{unit}</span>
            </div>
          );
        })}
      </div>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Bullet: actual vs target with qualitative ranges ───────────── */
export function Bullet({ rows, width }: { rows: { id: string; label: string; value: number; target: number; max: number; ranges: number[]; unit?: string; better?: "high" | "low" }[]; width: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const labelW = Math.min(140, width * 0.3);
  const w = Math.max(80, width - labelW - 20);
  return (
    <div className="th-viz-wrap" ref={ref}>
      {rows.map((r, i) => {
        const sx = scale(0, r.max, 0, w);
        const good = r.better === "low" ? r.value <= r.target : r.value >= r.target;
        return (
          <div
            key={r.id}
            className="th-bullet-row"
            style={{ ["--i" as string]: i }}
            tabIndex={0}
            onPointerMove={(e) => {
              const p = rel(e, ref.current);
              show(p.x, p.y, (
                <>
                  <div className="th-viz-tip-h">{r.label}</div>
                  <TipRow c={good ? "var(--th-leaf)" : "var(--th-ribbon)"} label="You" value={`${fmt(r.value, 1)}${r.unit ?? ""}`} />
                  <TipRow c="var(--th-text)" label="Required" value={`${fmt(r.target, 1)}${r.unit ?? ""}`} />
                  <div className="th-viz-tip-note">{good ? "✓ Meets the requirement" : r.better === "low" ? `Reduce by ${fmt(r.value - r.target, 1)}${r.unit ?? ""}` : `${fmt(r.target - r.value, 1)}${r.unit ?? ""} short`}</div>
                </>
              ));
            }}
            onPointerLeave={hide}
            onFocus={() => show(labelW, 10 + i * 44, <TipRow label={r.label} value={`${fmt(r.value, 1)} / ${fmt(r.target, 1)}`} />)}
            onBlur={hide}
          >
            <span className="th-bullet-lbl" style={{ width: labelW }}>
              {r.label}
              <small>{fmt(r.value, 1)}{r.unit} {good ? "✓" : "✗"}</small>
            </span>
            <svg width={w} height={26} aria-hidden="true">
              {r.ranges.map((to, k) => {
                const from = k ? r.ranges[k - 1]! : 0;
                return <rect key={k} x={sx(from)} y={2} width={Math.max(0, sx(Math.min(to, r.max)) - sx(from))} height={22} className={`th-bullet-range r${k}`} />;
              })}
              <rect className="th-bullet-bar" x={0} y={9} height={8} width={sx(Math.min(r.value, r.max))} fill={good ? "var(--th-leaf)" : "var(--th-ribbon)"} />
              <line className="th-bullet-target" x1={sx(r.target)} x2={sx(r.target)} y1={0} y2={26} />
            </svg>
          </div>
        );
      })}
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Dumbbell: two values per category ──────────────────────────── */
export function Dumbbell({ rows, width, a, b, unit = "", lowerIsBetter }: { rows: { id: string; label: string; a: number; b: number }[]; width: number; a: { label: string; c: string }; b: { label: string; c: string }; unit?: string; lowerIsBetter?: boolean }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const nav = useKeyNav(rows.length);
  const [hov, setHov] = useState<number | null>(null);
  const act = nav.active ?? hov;
  const labelW = Math.min(150, width * 0.32);
  const w = Math.max(80, width - labelW - 16);
  const vals = rows.flatMap((r) => [r.a, r.b]).filter(Number.isFinite);
  const sx = scale(0, Math.max(1, ...vals) * 1.08, 10, w - 10);
  return (
    <div className="th-viz-wrap" ref={ref}>
      <div className="th-viz-legend">
        <span className="th-viz-leg"><i style={{ background: a.c }} />{a.label}</span>
        <span className="th-viz-leg"><i style={{ background: b.c }} />{b.label}</span>
      </div>
      <div role="listbox" tabIndex={0} aria-label="Dumbbell chart" onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {rows.map((r, i) => {
          const better = lowerIsBetter ? r.b < r.a : r.b > r.a;
          return (
            <div
              key={r.id}
              role="option"
              aria-selected={act === i}
              className={`th-dumb-row${act === i ? " is-on" : act != null ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              onPointerMove={(e) => {
                setHov(i);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{r.label}</div>
                    <TipRow c={a.c} label={a.label} value={`${fmt(r.a)}${unit}`} />
                    <TipRow c={b.c} label={b.label} value={`${fmt(r.b)}${unit}`} />
                    <div className="th-viz-tip-note">{r.a === r.b ? "No change" : `${better ? "Better" : "Worse"} by ${fmt(Math.abs(r.b - r.a))}${unit}`}</div>
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            >
              <span className="th-bar-lbl" style={{ width: labelW }}>{r.label}</span>
              <svg width={w} height={24} aria-hidden="true">
                <line className="th-dumb-line" x1={sx(Math.min(r.a, r.b))} x2={sx(Math.max(r.a, r.b))} y1={12} y2={12} stroke={better ? "var(--th-leaf)" : "var(--th-ribbon)"} />
                <circle cx={sx(r.a)} cy={12} r={6} fill={a.c} className="th-dumb-dot" />
                <circle cx={sx(r.b)} cy={12} r={6} fill={b.c} className="th-dumb-dot" />
              </svg>
            </div>
          );
        })}
      </div>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Slope: before → after per metric ───────────────────────────── */
export function Slope({ rows, width, height, left, right }: { rows: { id: string; label: string; a: number; b: number; unit?: string; lowerIsBetter?: boolean }[]; width: number; height?: number; left: string; right: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const band = 58;
  const H = height ?? 30 + rows.length * band;
  const lw = Math.min(110, width * 0.28);
  const x0 = lw + 44;
  const x1 = width - 70;
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={H} role="img" aria-label={`Comparison ${left} vs ${right}: ${rows.map((r) => `${r.label} ${r.a} to ${r.b}`).join(", ")}`} tabIndex={0}>
        <text className="th-viz-axis th-slope-h" x={x0} y={14} textAnchor="middle">{left}</text>
        <text className="th-viz-axis th-slope-h" x={x1} y={14} textAnchor="middle">{right}</text>
        <line className="th-viz-grid" x1={x0} x2={x0} y1={22} y2={H - 4} />
        <line className="th-viz-grid" x1={x1} x2={x1} y1={22} y2={H - 4} />
        {rows.map((r, i) => {
          // each metric gets its own band and its own scale (different units)
          const top = 30 + i * band;
          const hi = Math.max(r.a, r.b, 1);
          const lo = Math.min(r.a, r.b) * 0.8;
          const y = (v: number) => top + 8 + (1 - (v - lo) / Math.max(1e-6, hi - lo)) * (band - 26);
          const ya = y(r.a);
          const yb = y(r.b);
          const up = r.lowerIsBetter ? r.b < r.a : r.b > r.a;
          const same = r.a === r.b;
          const c = same ? "var(--th-text-3)" : up ? "var(--th-leaf)" : "var(--th-ribbon)";
          return (
            <g
              key={r.id}
              className={`th-slope-line${hov && hov !== r.id ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              onPointerMove={(e) => {
                setHov(r.id);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{r.label}</div>
                    <TipRow label={left} value={`${fmt(r.a, 1)}${r.unit ?? ""}`} />
                    <TipRow c={c} label={right} value={`${fmt(r.b, 1)}${r.unit ?? ""}`} />
                    <div className="th-viz-tip-note">{same ? "Same as before" : `${up ? "▲ Improved" : "▼ Dropped"} by ${fmt(Math.abs(r.b - r.a), 1)}${r.unit ?? ""}`}</div>
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            >
              <rect x={0} y={top - 4} width={width} height={band - 6} fill="transparent" />
              <text x={0} y={(ya + yb) / 2 + 4} className="th-slope-name">{r.label}</text>
              <line x1={x0} y1={ya} x2={x1} y2={yb} stroke={c} pathLength={1} />
              <circle cx={x0} cy={ya} r={5} fill={c} />
              <circle cx={x1} cy={yb} r={5} fill={c} />
              <text x={x0 - 10} y={ya + 4} textAnchor="end" className="th-slope-lbl">{fmt(r.a)}{r.unit}</text>
              <text x={x1 + 10} y={yb + 4} className="th-slope-lbl">{fmt(r.b)}{r.unit} {same ? "" : up ? "▲" : "▼"}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Waterfall: cumulative steps ───────────────────────────────── */
export function Waterfall({ steps, width, height = 240, unit = "" }: { steps: { id: string; label: string; value: number; kind: "start" | "delta" | "total"; hint?: string }[]; width: number; height?: number; unit?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const nav = useKeyNav(steps.length);
  const bars: { s: (typeof steps)[number]; y0: number; y1: number }[] = [];
  let run = 0;
  for (const s of steps) {
    if (s.kind === "delta") {
      bars.push({ s, y0: run, y1: run + s.value });
      run += s.value;
    } else {
      bars.push({ s, y0: 0, y1: s.value });
      run = s.value;
    }
  }
  const hi = Math.max(1, ...bars.map((b) => Math.max(b.y0, b.y1)));
  const yt = ticks(0, hi * 1.1, 4);
  const sy = scale(0, yt[yt.length - 1]!, height - 28, 28);
  const bw = Math.max(18, Math.min(80, (width - 50) / steps.length - 14));
  const x = (i: number) => 44 + i * ((width - 54) / steps.length) + ((width - 54) / steps.length - bw) / 2;
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="listbox" aria-label="Waterfall" tabIndex={0} onKeyDown={nav.onKeyDown} onBlur={() => { nav.onBlur(); hide(); }}>
        {yt.map((v) => (
          <g key={v}>
            <line className="th-viz-grid" x1={40} x2={width - 6} y1={sy(v)} y2={sy(v)} />
            <text className="th-viz-axis" x={34} y={sy(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const top = sy(Math.max(b.y0, b.y1));
          const h = Math.max(2, Math.abs(sy(b.y0) - sy(b.y1)));
          const c = b.s.kind === "delta" ? (b.s.value < 0 ? "var(--th-ribbon)" : "var(--th-leaf)") : b.s.kind === "total" ? "var(--th-indigo)" : "var(--th-text-3)";
          return (
            <g
              key={b.s.id}
              role="option"
              aria-selected={nav.active === i}
              className={`th-wf-bar${nav.active != null && nav.active !== i ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              onPointerMove={(e) => {
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{b.s.label}</div>
                    <TipRow c={c} label={b.s.kind === "delta" ? "Change" : "Value"} value={`${b.s.value > 0 && b.s.kind === "delta" ? "+" : ""}${fmt(b.s.value, 1)}${unit}`} />
                    {b.s.hint && <div className="th-viz-tip-note">{b.s.hint}</div>}
                  </>
                ));
              }}
              onPointerLeave={hide}
            >
              <rect x={x(i)} y={top} width={bw} height={h} rx={5} fill={c} />
              {i < bars.length - 1 && <line className="th-wf-link" x1={x(i) + bw} x2={x(i + 1)} y1={sy(b.y1)} y2={sy(b.y1)} />}
              <text className="th-wf-val" x={x(i) + bw / 2} y={top - 6} textAnchor="middle">{b.s.kind === "delta" && b.s.value > 0 ? "+" : ""}{fmt(b.s.value)}</text>
              <text className="th-viz-axis" x={x(i) + bw / 2} y={height - 10} textAnchor="middle">{b.s.label.length > 14 ? `${b.s.label.slice(0, 13)}…` : b.s.label}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Treemap (squarified, click a group to zoom in) ─────────────── */
interface Rect { x: number; y: number; w: number; h: number; n: Node; c: string; v: number }
const val = (n: Node): number => (n.children?.length ? n.children.reduce((a, c) => a + val(c), 0) : n.value ?? 0);

function squarify(nodes: { n: Node; v: number; c: string }[], x: number, y: number, w: number, h: number): Rect[] {
  const out: Rect[] = [];
  const items = nodes.filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
  const total = items.reduce((a, d) => a + d.v, 0);
  if (!total || !(w > 1) || !(h > 1)) return out; // nothing to lay out (or no room: avoids NaN)
  const area = (v: number) => (v / total) * w * h;
  let rect = { x, y, w, h };
  let row: typeof items = [];
  const worst = (r: typeof items, side: number) => {
    const s = r.reduce((a, d) => a + area(d.v), 0);
    const mx = Math.max(...r.map((d) => area(d.v)));
    const mn = Math.min(...r.map((d) => area(d.v)));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  const layout = (r: typeof items) => {
    const s = r.reduce((a, d) => a + area(d.v), 0);
    if (rect.w >= rect.h) {
      const cw = s / rect.h;
      let cy = rect.y;
      for (const d of r) {
        const ch = area(d.v) / cw;
        out.push({ x: rect.x, y: cy, w: cw, h: ch, n: d.n, c: d.c, v: d.v });
        cy += ch;
      }
      rect = { x: rect.x + cw, y: rect.y, w: rect.w - cw, h: rect.h };
    } else {
      const rh = s / rect.w;
      let cx = rect.x;
      for (const d of r) {
        const cw = area(d.v) / rh;
        out.push({ x: cx, y: rect.y, w: cw, h: rh, n: d.n, c: d.c, v: d.v });
        cx += cw;
      }
      rect = { x: rect.x, y: rect.y + rh, w: rect.w, h: rect.h - rh };
    }
  };
  for (const d of items) {
    const side = Math.min(rect.w, rect.h);
    if (!row.length || worst([...row, d], side) <= worst(row, side)) row.push(d);
    else {
      layout(row);
      row = [d];
    }
  }
  if (row.length) layout(row);
  return out;
}

export function Treemap({ root, width, height = 280, unit = "" }: { root: Node; width: number; height?: number; unit?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  // keep the drill-down by id: parents usually rebuild the tree object on every render
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = (focusId && root.children?.find((c) => c.id === focusId)) || root;
  const setFocus = (n: Node) => setFocusId(n === root || n.id === root.id ? null : n.id);
  const [hov, setHov] = useState<string | null>(null);
  const groups = (focus.children ?? []).map((n, i) => ({ n, v: val(n), c: n.c ?? color(i) }));
  const top = squarify(groups, 0, 0, width, height);
  const cells: Rect[] = [];
  for (const g of top) {
    if (g.n.children?.length && focus === root && g.h > 34 && g.w > 30) {
      const inner = squarify(g.n.children.map((n) => ({ n, v: val(n), c: g.c })), g.x + 2, g.y + 18, Math.max(0, g.w - 4), Math.max(0, g.h - 20));
      cells.push({ ...g, n: { ...g.n, id: `${g.n.id}__group` } });
      cells.push(...inner);
    } else cells.push(g);
  }
  const total = val(focus) || 1;
  return (
    <div className="th-viz-wrap">
      {focus !== root && (
        <div className="th-viz-toolbar">
          <button type="button" className="th-viz-chip" onClick={() => setFocus(root)}>◀ {root.label}</button>
          <span className="th-viz-hint">{focus.label}</span>
        </div>
      )}
      <svg ref={ref} width={width} height={height} role="img" aria-label={`Treemap of ${focus.label}`} tabIndex={0} onKeyDown={(e) => e.key === "Escape" && setFocus(root)}>
        {cells.map((c, i) => {
          const isGroup = c.n.id.endsWith("__group");
          const realId = c.n.id.replace("__group", "");
          const big = c.w > 46 && c.h > 22;
          return (
            <g
              key={`${c.n.id}-${i}`}
              className={`th-tm-cell${isGroup ? " is-group" : ""}${hov && hov !== c.n.id && !isGroup ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              onPointerMove={(e) => {
                if (isGroup) return;
                setHov(c.n.id);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">{c.n.label}</div>
                    <TipRow c={c.c} label="Value" value={`${fmt(c.v)}${unit}`} />
                    <TipRow label="Share" value={`${fmt((c.v / total) * 100, 1)}%`} />
                    {c.n.hint && <div className="th-viz-tip-note">{c.n.hint}</div>}
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
              onClick={() => {
                const g = (focus.children ?? []).find((x) => x.id === realId);
                if (g?.children?.length) {
                  setFocus(g);
                  hide();
                }
              }}
            >
              <rect x={c.x + 1} y={c.y + 1} width={Math.max(0, c.w - 2)} height={Math.max(0, c.h - 2)} rx={6} fill={c.c} fillOpacity={isGroup ? 0.14 : 0.78} />
              {isGroup ? (
                c.w > 60 && <text x={c.x + 8} y={c.y + 14} className="th-tm-group">{c.n.label} · {fmt(c.v)}{unit} ⤢</text>
              ) : (
                big && (
                  <>
                    <text x={c.x + 7} y={c.y + 17} className="th-tm-lbl">{c.n.label}</text>
                    {c.h > 36 && <text x={c.x + 7} y={c.y + 32} className="th-tm-val">{fmt(c.v)}{unit}</text>}
                  </>
                )
              )}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Marimekko: variable-width stacked columns ──────────────────── */
export function Marimekko({ columns, rows, width, height = 260 }: { columns: { id: string; label: string; values: Record<string, number> }[]; rows: { id: string; label: string; c: string }[]; width: number; height?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const totals = columns.map((c) => rows.reduce((a, r) => a + (c.values[r.id] ?? 0), 0));
  const grand = totals.reduce((a, b) => a + b, 0) || 1;
  const colX = columns.map((_, ci) => columns.slice(0, ci).reduce((acc, _c, j) => acc + (totals[j]! / grand) * width, 0));
  const H = height - 24;
  return (
    <div className="th-viz-wrap">
      <div className="th-viz-legend">
        {rows.map((r) => (
          <button key={r.id} type="button" className="th-viz-leg" aria-pressed={hov === r.id} onMouseEnter={() => setHov(r.id)} onMouseLeave={() => setHov(null)}>
            <i style={{ background: r.c }} />
            {r.label}
          </button>
        ))}
      </div>
      <svg ref={ref} width={width} height={height} role="img" aria-label="Marimekko chart" tabIndex={0}>
        {columns.map((col, ci) => {
          const w = (totals[ci]! / grand) * width;
          const x0 = colX[ci]!;
          const heights = rows.map((r) => (totals[ci] ? ((col.values[r.id] ?? 0) / totals[ci]!) * H : 0));
          return (
            <g key={col.id}>
              {rows.map((r, ri) => {
                const v = col.values[r.id] ?? 0;
                const h = heights[ri]!;
                const y0 = heights.slice(0, ri).reduce((acc, z) => acc + z, 0);
                if (!h) return null;
                return (
                  <rect
                    key={r.id}
                    className={`th-mm-cell${hov && hov !== r.id ? " is-dim" : ""}`}
                    style={{ ["--i" as string]: ci * rows.length + ri }}
                    x={x0 + 1}
                    y={y0 + 1}
                    width={Math.max(0, w - 2)}
                    height={Math.max(0, h - 2)}
                    rx={4}
                    fill={r.c}
                    onPointerMove={(e) => {
                      setHov(r.id);
                      const p = rel(e, ref.current);
                      show(p.x, p.y, (
                        <>
                          <div className="th-viz-tip-h">{col.label} · {r.label}</div>
                          <TipRow c={r.c} label="Count" value={fmt(v)} />
                          <TipRow label={`Share of ${col.label}`} value={`${fmt((v / (totals[ci] || 1)) * 100, 1)}%`} />
                          <TipRow label="Share of all" value={`${fmt((v / grand) * 100, 1)}%`} />
                        </>
                      ));
                    }}
                    onPointerLeave={() => { setHov(null); hide(); }}
                  />
                );
              })}
              {w > 30 && <text className="th-viz-axis" x={x0 + w / 2} y={height - 6} textAnchor="middle">{w > (col.label.length + 6) * 6.5 ? `${col.label} (${fmt((totals[ci]! / grand) * 100)}%)` : w > col.label.length * 6.5 ? col.label : `${fmt((totals[ci]! / grand) * 100)}%`}</text>}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}
