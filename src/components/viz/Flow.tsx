"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fmt, rel, Tip, TipRow, useTip, color } from "./core";

const TAU = Math.PI * 2;

/* ── Sankey: sources (left) → targets (right) ───────────────────── */
export function Sankey({ links, width, height = 280, leftTitle = "Expected", rightTitle = "Typed" }: { links: { from: string; to: string; n: number }[]; width: number; height?: number; leftTitle?: string; rightTitle?: string }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const layout = useMemo(() => {
    const L = [...new Set(links.map((l) => l.from))];
    const R = [...new Set(links.map((l) => l.to))];
    const tot = (ids: string[], side: "from" | "to") => ids.map((id) => links.filter((l) => l[side] === id).reduce((a, l) => a + l.n, 0));
    const lt = tot(L, "from");
    const rt = tot(R, "to");
    const sum = lt.reduce((a, b) => a + b, 0) || 1;
    const gap = 6;
    const H = height - 30;
    const k = (H - gap * Math.max(L.length, R.length)) / sum;
    const place = (ids: string[], t: number[]) => {
      let y = 22;
      return ids.map((id, i) => {
        const h = Math.max(4, t[i]! * k);
        const o = { id, y, h, used: 0 };
        y += h + gap;
        return o;
      });
    };
    return { L: place(L, lt), R: place(R, rt), k };
  }, [links, height]);
  const nodeW = 14;
  // leave room for the longest label on each side (≈7px per character)
  const longest = (side: "from" | "to") => Math.max(1, ...links.map((l) => String(l[side]).length));
  const xl = Math.min(width * 0.3, Math.max(46, longest("from") * 7 + 14));
  const xr = width - Math.min(width * 0.3, Math.max(46, longest("to") * 7 + 14)) - nodeW;
  const lUse = new Map(layout.L.map((n) => [n.id, 0]));
  const rUse = new Map(layout.R.map((n) => [n.id, 0]));
  const colorOf = (id: string) => color(layout.L.findIndex((n) => n.id === id));
  return (
    <div className="th-viz-wrap">
      <svg ref={ref} width={width} height={height} role="img" aria-label={`Flow from ${leftTitle} to ${rightTitle}: ${links.map((l) => `${l.from} to ${l.to} ${l.n} times`).join(", ")}`} tabIndex={0}>
        <text className="th-viz-axis" x={xl} y={12}>{leftTitle}</text>
        <text className="th-viz-axis" x={xr + nodeW} y={12} textAnchor="end">{rightTitle}</text>
        {[...links].sort((a, b) => b.n - a.n).map((l, i) => {
          const a = layout.L.find((n) => n.id === l.from)!;
          const b = layout.R.find((n) => n.id === l.to)!;
          const h = Math.max(2, l.n * layout.k);
          const y0 = a.y + lUse.get(a.id)! + h / 2;
          const y1 = b.y + rUse.get(b.id)! + h / 2;
          lUse.set(a.id, lUse.get(a.id)! + h);
          rUse.set(b.id, rUse.get(b.id)! + h);
          const mx = (xl + nodeW + xr) / 2;
          const id = `${l.from}→${l.to}`;
          const dim = hov && hov !== id && hov !== l.from && hov !== `r:${l.to}`;
          return (
            <path
              key={id}
              className={`th-sankey-link${dim ? " is-dim" : ""}`}
              style={{ ["--i" as string]: i }}
              d={`M${xl + nodeW},${y0}C${mx},${y0} ${mx},${y1} ${xr},${y1}`}
              stroke={colorOf(l.from)}
              strokeWidth={h}
              pathLength={1}
              onPointerMove={(e) => {
                setHov(id);
                const p = rel(e, ref.current);
                show(p.x, p.y, (
                  <>
                    <div className="th-viz-tip-h">“{l.from}” typed as “{l.to}”</div>
                    <TipRow c={colorOf(l.from)} label="Times" value={fmt(l.n)} />
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            />
          );
        })}
        {layout.L.map((n) => (
          <g key={n.id} className="th-sankey-node" onPointerEnter={() => setHov(n.id)} onPointerLeave={() => setHov(null)}>
            <rect x={xl} y={n.y} width={nodeW} height={n.h} rx={3} fill={colorOf(n.id)} />
            <text x={xl - 8} y={n.y + n.h / 2 + 5} textAnchor="end" className="th-sankey-lbl">{n.id === " " ? "␣" : n.id}</text>
          </g>
        ))}
        {layout.R.map((n) => (
          <g key={n.id} className="th-sankey-node" onPointerEnter={() => setHov(`r:${n.id}`)} onPointerLeave={() => setHov(null)}>
            <rect x={xr} y={n.y} width={nodeW} height={n.h} rx={3} className="th-sankey-target" />
            <text x={xr + nodeW + 8} y={n.y + n.h / 2 + 5} className="th-sankey-lbl">{n.id === " " ? "␣" : n.id}</text>
          </g>
        ))}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}

/* ── Chord: two-way relationships around a circle ──────────────── */
export function Chord({ links, size = 320 }: { links: { a: string; b: string; n: number }[]; size?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [hov, setHov] = useState<string | null>(null);
  const nodes = [...new Set(links.flatMap((l) => [l.a, l.b]))];
  const weight = nodes.map((id) => links.filter((l) => l.a === id || l.b === id).reduce((s, l) => s + l.n, 0));
  const total = weight.reduce((a, b) => a + b, 0) || 1;
  const cx = size / 2;
  const R = size / 2 - 30;
  const pad = 0.04;
  let a = 0;
  const arcs = nodes.map((id, i) => {
    const span = (weight[i]! / total) * (TAU - pad * nodes.length);
    const o = { id, a0: a, a1: a + span, i };
    a += span + pad;
    return o;
  });
  const pos = (id: string) => {
    const o = arcs.find((x) => x.id === id)!;
    return (o.a0 + o.a1) / 2;
  };
  const p = (ang: number, r: number): [number, number] => [cx + r * Math.cos(ang - Math.PI / 2), cx + r * Math.sin(ang - Math.PI / 2)];
  return (
    <div className="th-viz-wrap" style={{ width: size }}>
      <svg ref={ref} width={size} height={size} role="img" aria-label={`Chord diagram: ${links.map((l) => `${l.a} and ${l.b} ${l.n}`).join(", ")}`} tabIndex={0}>
        {arcs.map((o) => {
          const [x0, y0] = p(o.a0, R);
          const [x1, y1] = p(o.a1, R);
          const [x2, y2] = p(o.a1, R + 10);
          const [x3, y3] = p(o.a0, R + 10);
          const large = o.a1 - o.a0 > Math.PI ? 1 : 0;
          const [lx, ly] = p((o.a0 + o.a1) / 2, R + 22);
          return (
            <g key={o.id} className={`th-chord-arc${hov && hov !== o.id ? " is-dim" : ""}`} onPointerEnter={() => setHov(o.id)} onPointerLeave={() => setHov(null)}>
              <path d={`M${x0},${y0}A${R},${R} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${R + 10},${R + 10} 0 ${large} 0 ${x3},${y3}Z`} fill={color(o.i)} />
              <text x={lx} y={ly + 4} textAnchor="middle" className="th-sankey-lbl">{o.id === " " ? "␣" : o.id}</text>
            </g>
          );
        })}
        {links.map((l, i) => {
          const [x0, y0] = p(pos(l.a), R - 2);
          const [x1, y1] = p(pos(l.b), R - 2);
          const on = !hov || hov === l.a || hov === l.b;
          return (
            <path
              key={i}
              className={`th-chord-link${on ? "" : " is-dim"}`}
              style={{ ["--i" as string]: i }}
              d={`M${x0},${y0}Q${cx},${cx} ${x1},${y1}`}
              stroke={color(nodes.indexOf(l.a))}
              strokeWidth={Math.max(1.5, Math.min(14, l.n * 1.6))}
              onPointerMove={(e) => {
                const q = rel(e, ref.current);
                show(q.x, q.y, (
                  <>
                    <div className="th-viz-tip-h">{l.a} ⇄ {l.b}</div>
                    <TipRow c={color(nodes.indexOf(l.a))} label="Mix-ups" value={fmt(l.n)} />
                  </>
                ));
              }}
              onPointerLeave={hide}
            />
          );
        })}
      </svg>
      <Tip tip={tip} width={size} />
    </div>
  );
}

/* ── Network graph (force layout, drag nodes) ───────────────────── */
export function Network({ nodes, links, width, height = 300 }: { nodes: { id: string; label: string; size: number; c?: string; hint?: string }[]; links: { a: string; b: string; w: number; label?: string }[]; width: number; height?: number }) {
  const { tip, show, hide } = useTip();
  const ref = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [hov, setHov] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);

  useEffect(() => {
    // small deterministic force simulation (runs once, ~200 ticks)
    const P: Record<string, { x: number; y: number; vx: number; vy: number }> = {};
    nodes.forEach((n, i) => {
      const a = (i / Math.max(1, nodes.length)) * TAU;
      P[n.id] = { x: width / 2 + Math.cos(a) * width * 0.3, y: height / 2 + Math.sin(a) * height * 0.3, vx: 0, vy: 0 };
    });
    for (let t = 0; t < 220; t++) {
      for (const a of nodes) for (const b of nodes) {
        if (a.id >= b.id) continue;
        const pa = P[a.id]!;
        const pb = P[b.id]!;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d2 = Math.max(80, dx * dx + dy * dy);
        const f = 2200 / d2;
        pa.vx -= dx * f * 0.01;
        pa.vy -= dy * f * 0.01;
        pb.vx += dx * f * 0.01;
        pb.vy += dy * f * 0.01;
      }
      for (const l of links) {
        const pa = P[l.a];
        const pb = P[l.b];
        if (!pa || !pb) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 70) * 0.02;
        pa.vx += (dx / d) * f;
        pa.vy += (dy / d) * f;
        pb.vx -= (dx / d) * f;
        pb.vy -= (dy / d) * f;
      }
      for (const n of nodes) {
        const q = P[n.id]!;
        q.vx += (width / 2 - q.x) * 0.004;
        q.vy += (height / 2 - q.y) * 0.004;
        q.x = Math.max(20, Math.min(width - 20, q.x + q.vx));
        q.y = Math.max(20, Math.min(height - 20, q.y + q.vy));
        q.vx *= 0.82;
        q.vy *= 0.82;
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- force layout is computed once per data/size change
    setPos(Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { x: v.x, y: v.y }])));
  }, [nodes, links, width, height]);

  const maxW = Math.max(1, ...links.map((l) => l.w));
  return (
    <div className="th-viz-wrap">
      <svg
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label={`Network: ${links.map((l) => `${l.a}${l.b}`).join(", ")}`}
        tabIndex={0}
        onPointerMove={(e) => {
          if (!dragId.current) return;
          const q = rel(e, ref.current);
          setPos((p) => ({ ...p, [dragId.current!]: { x: q.x, y: q.y } }));
        }}
        onPointerUp={() => (dragId.current = null)}
        onPointerLeave={() => (dragId.current = null)}
      >
        {links.map((l, i) => {
          const a = pos[l.a];
          const b = pos[l.b];
          if (!a || !b) return null;
          const on = !hov || hov === l.a || hov === l.b;
          return <line key={i} className={`th-net-link${on ? "" : " is-dim"}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={1 + (l.w / maxW) * 6} />;
        })}
        {nodes.map((n, i) => {
          const q = pos[n.id];
          if (!q) return null;
          const on = !hov || hov === n.id || links.some((l) => (l.a === hov && l.b === n.id) || (l.b === hov && l.a === n.id));
          return (
            <g
              key={n.id}
              className={`th-net-node${on ? "" : " is-dim"}`}
              style={{ ["--i" as string]: i, cursor: "grab" }}
              onPointerDown={(e) => {
                dragId.current = n.id;
                (e.currentTarget.ownerSVGElement as SVGSVGElement | null)?.setPointerCapture?.(e.pointerId);
              }}
              onPointerEnter={(e) => {
                setHov(n.id);
                const r = rel(e, ref.current);
                const ls = links.filter((l) => l.a === n.id || l.b === n.id).sort((x, y) => y.w - x.w).slice(0, 4);
                show(r.x, r.y, (
                  <>
                    <div className="th-viz-tip-h">{n.label}</div>
                    {n.hint && <div className="th-viz-tip-note">{n.hint}</div>}
                    {ls.map((l) => <TipRow key={`${l.a}${l.b}`} label={l.label ?? `${l.a}${l.b}`} value={`${fmt(l.w)} ms`} />)}
                    <div className="th-viz-tip-note">Drag to move</div>
                  </>
                ));
              }}
              onPointerLeave={() => { setHov(null); hide(); }}
            >
              <circle cx={q.x} cy={q.y} r={8 + n.size * 10} fill={n.c ?? color(i)} />
              <text x={q.x} y={q.y + 4} textAnchor="middle" className="th-net-lbl">{n.label}</text>
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} width={width} />
    </div>
  );
}
