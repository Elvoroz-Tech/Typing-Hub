"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ZoomOut } from "lucide-react";
import { scale, ticks, fmt, rel, Tip, TipRow, useTip, Legend, useToggleSet } from "./core";

export interface Series {
  id: string;
  label: string;
  c: string;
  values: number[];
  /** area fill under the line */
  area?: boolean;
  dashed?: boolean;
  /** draw on the right axis */
  right?: boolean;
  unit?: string;
}

interface Props {
  x: (string | number)[];
  series: Series[];
  width: number;
  height?: number;
  xLabel?: (x: string | number) => string;
  target?: { value: number; label: string };
  /** x indexes to mark (e.g. seconds with mistakes) */
  markers?: { i: number; label: string; c?: string }[];
  rightDomain?: [number, number];
  /** smooth curves */
  smooth?: boolean;
  onSelect?: (i: number | null) => void;
}

const M = { t: 14, r: 40, b: 26, l: 40 };

function path(pts: [number, number][], smooth: boolean) {
  if (!pts.length) return "";
  if (!smooth || pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  let d = `M${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

export function LineChart({ x, series, width, height = 260, xLabel = String, target, markers, rightDomain, smooth = true, onSelect }: Props) {
  const [hidden, toggle] = useToggleSet();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { tip, show, hide } = useTip();
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [drag, setDrag] = useState<[number, number] | null>(null);

  const n = x.length;
  const [z0, z1] = zoom ?? [0, Math.max(0, n - 1)];
  const vis = series.filter((s) => !hidden.has(s.id));
  const left = vis.filter((s) => !s.right);
  const right = vis.filter((s) => s.right);
  const leftMax = Math.max(target?.value ?? 0, ...left.flatMap((s) => s.values.slice(z0, z1 + 1)), 1);
  const lt = ticks(0, leftMax * 1.1, 5);
  const lMax = lt[lt.length - 1]!;
  const rd = rightDomain ?? [0, Math.max(1, ...right.flatMap((s) => s.values))];
  const W = Math.max(200, width);
  const sx = scale(z0, Math.max(z0 + 1, z1), M.l, W - M.r);
  const syL = scale(0, lMax, height - M.b, M.t);
  const syR = scale(rd[0], rd[1], height - M.b, M.t);
  const inv = (px: number) => Math.round(z0 + ((px - M.l) / (W - M.l - M.r)) * Math.max(1, z1 - z0));

  const xt = useMemo(() => {
    const step = Math.max(1, Math.ceil((z1 - z0 + 1) / Math.max(2, Math.floor((W - 80) / 70))));
    const out: number[] = [];
    for (let i = z0; i <= z1; i += step) out.push(i);
    return out;
  }, [z0, z1, W]);

  const active = pinned ?? hover;
  const tipFor = (i: number) => (
    <>
      <div className="th-viz-tip-h">{xLabel(x[i]!)}</div>
      {vis.map((s) => (
        <TipRow key={s.id} c={s.c} label={s.label} value={`${fmt(s.values[i] ?? NaN)}${s.unit ?? ""}`} />
      ))}
      {markers?.filter((m) => m.i === i).map((m) => <div key={m.label} className="th-viz-tip-note">{m.label}</div>)}
      {target && <div className="th-viz-tip-note">{(left[0]?.values[i] ?? 0) >= target.value ? "✓ above" : "✗ below"} {target.label}</div>}
    </>
  );

  const onMove = (e: React.PointerEvent) => {
    const p = rel(e, svg.current);
    const i = Math.max(z0, Math.min(z1, inv(p.x)));
    if (drag) setDrag([drag[0], i]);
    setHover(i);
    if (pinned == null) show(sx(i), Math.min(p.y, height - 60), tipFor(i));
  };

  return (
    <div className="th-viz-wrap">
      <div className="th-viz-toolbar">
        <Legend items={series.map((s) => ({ id: s.id, label: s.label, c: s.c }))} hidden={hidden} onToggle={toggle} />
        {zoom && (
          <button type="button" className="th-viz-chip" onClick={() => setZoom(null)}>
            <ZoomOut size={13} /> Reset zoom
          </button>
        )}
        {!zoom && n > 8 && <span className="th-viz-hint">Drag across the chart to zoom</span>}
      </div>
      <svg
        ref={svg}
        className="th-viz-svg th-line-chart"
        width={W}
        height={height}
        role="img"
        aria-label={`Line chart: ${series.map((s) => s.label).join(", ")}`}
        tabIndex={0}
        onPointerMove={onMove}
        onPointerLeave={() => {
          setHover(null);
          setDrag(null);
          if (pinned == null) hide();
        }}
        onPointerDown={(e) => {
          const i = inv(rel(e, svg.current).x);
          setDrag([i, i]);
        }}
        onPointerUp={() => {
          if (drag && Math.abs(drag[1] - drag[0]) >= 2) {
            setZoom([Math.min(...drag), Math.max(...drag)]);
            setPinned(null);
          } else if (hover != null) {
            const next = pinned === hover ? null : hover;
            setPinned(next);
            onSelect?.(next);
            if (next != null) show(sx(next), 30, tipFor(next));
          }
          setDrag(null);
        }}
        onDoubleClick={() => setZoom(null)}
        onKeyDown={(e) => {
          const cur = active ?? z0;
          let ni: number | null = null;
          if (e.key === "ArrowRight") ni = Math.min(z1, cur + 1);
          else if (e.key === "ArrowLeft") ni = Math.max(z0, cur - 1);
          else if (e.key === "Escape") {
            setPinned(null);
            setHover(null);
            hide();
            return;
          } else if (e.key === "Enter") {
            setPinned(cur);
            onSelect?.(cur);
            return;
          }
          if (ni != null) {
            e.preventDefault();
            setHover(ni);
            show(sx(ni), 30, tipFor(ni));
          }
        }}
        onBlur={() => pinned == null && hide()}
      >
        <defs>
          {series.map((s) => (
            <linearGradient key={s.id} id={`g${uid}-${s.id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.c} stopOpacity="0.32" />
              <stop offset="100%" stopColor={s.c} stopOpacity="0" />
            </linearGradient>
          ))}
          <clipPath id={`c${uid}`}>
            <rect x={M.l} y={0} width={W - M.l - M.r} height={height} />
          </clipPath>
        </defs>
        {lt.map((v) => (
          <g key={v}>
            <line className="th-viz-grid" x1={M.l} x2={W - M.r} y1={syL(v)} y2={syL(v)} />
            <text className="th-viz-axis" x={M.l - 6} y={syL(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {right.length > 0 &&
          ticks(rd[0], rd[1], 4).map((v) => (
            <text key={`r${v}`} className="th-viz-axis" x={W - M.r + 6} y={syR(v) + 4}>{fmt(v)}</text>
          ))}
        {xt.map((i) => (
          <text key={i} className="th-viz-axis" x={sx(i)} y={height - 8} textAnchor="middle">{xLabel(x[i]!)}</text>
        ))}
        {target && (
          <g className="th-viz-target">
            <line x1={M.l} x2={W - M.r} y1={syL(target.value)} y2={syL(target.value)} />
            <text x={W - M.r - 4} y={syL(target.value) - 6} textAnchor="end">{target.label}</text>
          </g>
        )}
        <g clipPath={`url(#c${uid})`}>
          {vis.map((s, si) => {
            const sy = s.right ? syR : syL;
            const pts: [number, number][] = [];
            for (let i = z0; i <= z1; i++) if (Number.isFinite(s.values[i])) pts.push([sx(i), sy(s.values[i]!)]);
            const d = path(pts, smooth);
            return (
              <g key={s.id} style={{ ["--i" as string]: si }}>
                {s.area && pts.length > 1 && <path className="th-viz-area" d={`${d}L${pts[pts.length - 1]![0]},${height - M.b}L${pts[0]![0]},${height - M.b}Z`} fill={`url(#g${uid}-${s.id})`} />}
                <path className={`th-viz-line${s.dashed ? " is-dashed" : ""}`} d={d} stroke={s.c} pathLength={1} />
              </g>
            );
          })}
          {markers?.filter((m) => m.i >= z0 && m.i <= z1).map((m, k) => (
            <circle key={k} className="th-viz-marker" cx={sx(m.i)} cy={height - M.b - 5} r={3.5} fill={m.c ?? "var(--th-ribbon)"}>
              <title>{m.label}</title>
            </circle>
          ))}
        </g>
        {drag && Math.abs(drag[1] - drag[0]) > 0 && (
          <rect className="th-viz-brush" x={sx(Math.min(...drag))} y={M.t} width={Math.abs(sx(drag[1]) - sx(drag[0]))} height={height - M.t - M.b} />
        )}
        {active != null && (
          <g className="th-viz-cross">
            <line x1={sx(active)} x2={sx(active)} y1={M.t} y2={height - M.b} />
            {vis.map((s) => {
              const v = s.values[active];
              if (!Number.isFinite(v)) return null;
              return <circle key={s.id} cx={sx(active)} cy={(s.right ? syR : syL)(v!)} r={5} fill={s.c} />;
            })}
          </g>
        )}
      </svg>
      <Tip tip={tip} width={W} />
    </div>
  );
}

/** Tiny inline trend (KPI cards, tables). Hover shows the point value. */
export function Sparkline({ values, c = "var(--th-indigo)", width = 120, height = 34, label }: { values: number[]; c?: string; width?: number; height?: number; label?: string }) {
  const [h, setH] = useState<number | null>(null);
  if (values.length < 2) return <svg width={width} height={height} aria-hidden="true" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const sx = scale(0, values.length - 1, 2, width - 2);
  const sy = scale(min, max === min ? min + 1 : max, height - 3, 3);
  const pts = values.map((v, i) => [sx(i), sy(v)] as [number, number]);
  const d = path(pts, true);
  return (
    <svg
      className="th-spark"
      width={width}
      height={height}
      role="img"
      aria-label={`${label ?? "Trend"}: ${values.map((v) => fmt(v)).join(", ")}`}
      onPointerMove={(e) => setH(Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left) / width) * (values.length - 1)))}
      onPointerLeave={() => setH(null)}
    >
      <path d={`${d}L${width - 2},${height}L2,${height}Z`} fill={c} opacity={0.12} />
      <path className="th-viz-line" d={d} stroke={c} pathLength={1} />
      <circle cx={pts[pts.length - 1]![0]} cy={pts[pts.length - 1]![1]} r={2.6} fill={c} />
      {h != null && pts[h] && (
        <g>
          <circle cx={pts[h]![0]} cy={pts[h]![1]} r={3.5} fill={c} />
          <text x={Math.min(width - 4, Math.max(4, pts[h]![0]))} y={9} textAnchor="middle" className="th-spark-val">{fmt(values[h]!)}</text>
        </g>
      )}
    </svg>
  );
}
