"use client";

import { useEffect, useRef } from "react";
import {
  TAU, cached, clamp, darken, drawClouds, drawStars, glow, groundShadow, hash, lighten, makeStars, ridgeLayer, roundRectPath, skylineLayer, vgrad,
  type Star,
} from "./core/art";
import { A11Y_EVENT, prefersCalm } from "@/lib/client/a11y";

export interface RaceLane { name: string; color: string; p: number; you: boolean }
type Theme = "gully" | "highway" | "ghats" | "marine" | "himalaya" | "exam";

const TRACK_LEN = 2600; // world px from start to finish

interface Props {
  lanes: RaceLane[];
  theme: string;
  title: string;
  /** Countdown number (3, 2, 1) or 0 when racing, null before. */
  countdown: number | null;
}

/**
 * Side-scrolling race view. The camera follows your car; rivals ahead or
 * behind the screen get an edge marker. Pure canvas, driven by props held in
 * a ref so React re-renders never restart the animation.
 */
export function RaceScene({ lanes, theme, title, countdown }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const live = useRef({ lanes, theme, countdown });
  live.current = { lanes, theme, countdown };

  useEffect(() => {
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0;
    let w = 0;
    let h = 0;
    let calm = prefersCalm();
    const onA11y = () => (calm = prefersCalm());
    window.addEventListener(A11Y_EVENT, onA11y);
    const resize = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return; // unmounted while a resize was pending
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapRef.current!);
    // smoothed positions so cars glide between 100 ms progress ticks
    const shown = new Map<string, number>();
    const stars = makeStars(90, 5);
    let last = performance.now();
    let t = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const { lanes: L, theme: th, countdown: cd } = live.current;
      for (const lane of L) {
        const cur = shown.get(lane.name) ?? lane.p;
        shown.set(lane.name, cur + (lane.p - cur) * (1 - Math.exp(-10 * dt)));
      }
      drawRace(ctx, w, h, t, L.map((l) => ({ ...l, p: shown.get(l.name) ?? l.p })), (th as Theme) || "highway", cd, calm, stars);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener(A11Y_EVENT, onA11y);
    };
  }, []);

  const you = lanes.find((l) => l.you);
  const place = you ? [...lanes].sort((a, b) => b.p - a.p).findIndex((l) => l.you) + 1 : 0;
  return (
    <div className="th-race-scene" ref={wrapRef} style={{ ["--lanes" as string]: lanes.length }}>
      <canvas ref={canvasRef} className="th-game-canvas" role="img" aria-label={`${title}: you are in position ${place} of ${lanes.length}`} />
      <ul className="th-sr-only" aria-live="off">
        {lanes.map((l) => <li key={l.name}>{l.name}: {Math.round(l.p * 100)}% of the track</li>)}
      </ul>
    </div>
  );
}

// ── drawing ─────────────────────────────────────────────────────────────
const PALETTE: Record<Theme, { sky: [string, string]; far: string; near: string; ground: string; road: string; night?: boolean }> = {
  gully: { sky: ["#ffd8a8", "#fff3e0"], far: "#c9967a", near: "#8d5b3f", ground: "#b98a5a", road: "#5d5650" },
  highway: { sky: ["#8ecdf2", "#e3f4fc"], far: "#9cc58a", near: "#6c9f4f", ground: "#9fbf5a", road: "#4a4a4f" },
  ghats: { sky: ["#b7d9c9", "#eef6f0"], far: "#5f8f6a", near: "#2f6b3e", ground: "#3f7d45", road: "#46484a" },
  marine: { sky: ["#0b1030", "#2b2f6b"], far: "#141a40", near: "#0d1230", ground: "#1b2a55", road: "#2a2d3e", night: true },
  himalaya: { sky: ["#9fc4e8", "#e8f2fb"], far: "#c7d6ea", near: "#7f93ad", ground: "#e9eef5", road: "#5a5f6a" },
  exam: { sky: ["#c7d2fe", "#eef2ff"], far: "#a5b4fc", near: "#6366f1", ground: "#94a3b8", road: "#3f4554" },
};

function drawRace(c: CanvasRenderingContext2D, w: number, h: number, t: number, lanes: RaceLane[], theme: Theme, cd: number | null, calm: boolean, stars: Star[]) {
  const P = PALETTE[theme] ?? PALETTE.highway;
  const you = lanes.find((l) => l.you) ?? lanes[0];
  const laneH = Math.min(58, Math.max(42, (h * 0.62) / Math.max(1, lanes.length)));
  const roadTop = h - laneH * lanes.length - 14;
  // camera keeps you at 32% of the width
  const camX = you.p * TRACK_LEN - w * 0.32;

  // sky
  c.fillStyle = vgrad(c, 0, roadTop, [[0, P.sky[0]], [1, P.sky[1]]]);
  c.fillRect(0, 0, w, roadTop);
  if (P.night) {
    drawStars(c, stars, w, roadTop, t, 0, calm);
    glow(c, w * 0.8, roadTop * 0.3, 60, "#fff4d6", 0.5);
    c.fillStyle = "#fff4d6";
    c.beginPath();
    c.arc(w * 0.8, roadTop * 0.3, 16, 0, TAU);
    c.fill();
  } else {
    glow(c, w * 0.85, roadTop * 0.25, 70, "#fff6c8", 0.6);
    drawClouds(c, w, t, { count: 3, y0: 4, y1: roadTop * 0.35, speed: 8, size: Math.max(90, w * 0.12), color: "#ffffff", shade: "#dfe9f2", alpha: 0.85, seed: 33 });
  }
  // parallax far layer
  const farH = roadTop * 0.7;
  const far =
    theme === "marine" || theme === "gully"
      ? skylineLayer(`race-${theme}`, w, farH, { color: P.far, window: theme === "marine" ? "#ffd27a" : "#fff1d0", seed: theme === "marine" ? 4 : 12, minH: 0.3, maxH: 0.95, litRatio: theme === "marine" ? 0.45 : 0.1, domes: theme === "gully" })
      : ridgeLayer(`race-${theme}`, w, farH, { color: P.far, peaks: theme === "himalaya" ? 4 : 3, rough: theme === "himalaya" ? 1 : 0.5, base: 0.75, seed: theme.length, snow: theme === "himalaya" ? "#ffffff" : undefined });
  const fo = (((camX * 0.08) % w) + w) % w;
  c.drawImage(far, -fo, roadTop - farH, w, farH);
  c.drawImage(far, w - fo - 0.5, roadTop - farH, w, farH);
  if (theme === "marine") {
    // the sea with moving reflections
    c.fillStyle = "#0e1a3d";
    c.fillRect(0, roadTop - 18, w, 18);
    c.fillStyle = "rgba(255,210,122,0.35)";
    for (let i = 0; i < 30; i++) {
      const x = ((hash(i) * w * 1.5 - camX * 0.2) % w + w) % w;
      c.fillRect(x, roadTop - 14 + (i % 3) * 4, 10 + hash(i * 3) * 14, 1.5);
    }
  }
  // near layer: roadside objects scroll with the camera
  const near = cached(`race-near-${theme}`, 600, 80, (g, W, H) => {
    for (let i = 0; i < 6; i++) {
      const x = i * 100 + 30;
      if (theme === "highway" || theme === "ghats" || theme === "exam") {
        g.fillStyle = "#6d4c41";
        g.fillRect(x - 3, H - 34, 6, 34);
        g.fillStyle = theme === "ghats" ? "#2e7d32" : "#558b2f";
        g.beginPath();
        g.arc(x, H - 44, 20, 0, TAU);
        g.arc(x - 12, H - 34, 14, 0, TAU);
        g.arc(x + 12, H - 34, 14, 0, TAU);
        g.fill();
      } else if (theme === "himalaya") {
        g.fillStyle = "#2f4f3f";
        g.beginPath();
        g.moveTo(x, H - 60);
        g.lineTo(x + 16, H);
        g.lineTo(x - 16, H);
        g.fill();
        g.fillStyle = "#fff";
        g.beginPath();
        g.moveTo(x, H - 60);
        g.lineTo(x + 6, H - 40);
        g.lineTo(x - 6, H - 40);
        g.fill();
      } else if (theme === "marine") {
        g.fillStyle = "#3a3f55";
        g.fillRect(x - 2, H - 60, 4, 60);
        g.fillRect(x - 2, H - 60, 16, 3);
        g.fillStyle = "#ffe08a";
        g.fillRect(x + 10, H - 58, 6, 3);
      } else {
        // gully: walls and doors
        g.fillStyle = ["#d4a373", "#e9c46a", "#f4a261"][i % 3];
        g.fillRect(x - 40, H - 50, 90, 50);
        g.fillStyle = "#6d4c41";
        g.fillRect(x - 10, H - 34, 18, 34);
      }
    }
  });
  const no = (((camX * 0.6) % 600) + 600) % 600;
  for (let x = -no; x < w; x += 600) c.drawImage(near, x, roadTop - 80, 600, 80);
  if (theme === "marine") for (let i = 0; i < 6; i++) {
    const x = ((i * 100 + 40 - camX * 0.6) % 600 + 600) % 600;
    for (let k = 0; k * 600 < w + 600; k++) glow(c, x + k * 600 - 600 + 13, roadTop - 58, 22, "#ffd27a", 0.55);
  }

  // road surface & lanes
  c.fillStyle = vgrad(c, roadTop, h, [[0, lighten(P.road, 0.1)], [1, darken(P.road, 0.2)]]);
  c.fillRect(0, roadTop, w, h - roadTop);
  c.fillStyle = P.ground;
  c.fillRect(0, roadTop - 4, w, 6);
  c.fillRect(0, h - 10, w, 10);
  for (let i = 1; i < lanes.length; i++) {
    const y = roadTop + i * laneH;
    c.fillStyle = "rgba(255,255,255,0.45)";
    const off = ((camX % 60) + 60) % 60;
    for (let x = -off; x < w; x += 60) c.fillRect(x, y - 1, 30, 2);
  }
  // start and finish lines
  for (const [wx, label] of [[0, "START"], [TRACK_LEN, "FINISH"]] as const) {
    const sx = wx - camX + 40;
    if (sx < -60 || sx > w + 60) continue;
    for (let y = roadTop; y < h - 10; y += 8) {
      for (let k = 0; k < 2; k++) {
        c.fillStyle = (Math.floor((y - roadTop) / 8) + k) % 2 ? "#111" : "#fff";
        c.fillRect(sx + k * 8, y, 8, 8);
      }
    }
    c.fillStyle = "#c62828";
    c.fillRect(sx - 2, roadTop - 70, 4, 70);
    c.fillRect(sx + 16, roadTop - 70, 4, 70);
    c.fillStyle = label === "FINISH" ? "#ffd54f" : "#ffffff";
    roundRectPath(c, sx - 14, roadTop - 86, 48, 18, 4);
    c.fill();
    c.fillStyle = "#1a1a1a";
    c.font = '800 10px "Bricolage Grotesque Variable", sans-serif';
    c.textAlign = "center";
    c.fillText(label, sx + 10, roadTop - 73);
  }

  // cars
  lanes.forEach((lane, i) => {
    const wx = lane.p * TRACK_LEN;
    const sx = wx - camX;
    const cy = roadTop + i * laneH + laneH * 0.62;
    const scale = laneH / 52;
    const racing = cd === 0;
    if (sx < -40) return edgeMarker(c, 6, cy, lane, "left", lane.p - you.p);
    if (sx > w + 40) return edgeMarker(c, w - 6, cy, lane, "right", lane.p - you.p);
    drawCar(c, sx, cy, scale, lane, t, racing && lane.p < 1, calm, P.night);
    // name tag
    c.font = `700 ${Math.round(11 * Math.max(1, scale))}px "Atkinson Hyperlegible Next", sans-serif`;
    c.textAlign = "left";
    const tw = c.measureText(lane.name).width;
    c.fillStyle = lane.you ? "rgba(242,169,59,0.95)" : "rgba(10,12,28,0.6)";
    roundRectPath(c, sx - 30 * scale, cy - 32 * scale, tw + 12, 16, 8);
    c.fill();
    c.fillStyle = lane.you ? "#1a1300" : "#fff";
    c.fillText(lane.name, sx - 30 * scale + 6, cy - 32 * scale + 12);
  });

  // countdown lights
  if (cd !== null && cd > 0) {
    const bx = w / 2 - 60;
    c.fillStyle = "rgba(20,20,28,0.85)";
    roundRectPath(c, bx, 14, 120, 40, 12);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const on = i < 4 - cd;
      const col = cd === 1 ? "#ffb300" : "#e53935";
      if (on) glow(c, bx + 24 + i * 36, 34, 22, col, 0.9);
      c.fillStyle = on ? col : "#3a3a44";
      c.beginPath();
      c.arc(bx + 24 + i * 36, 34, 11, 0, TAU);
      c.fill();
    }
  }
  if (cd === 0 && you.p < 0.03 && !calm) {
    c.fillStyle = "rgba(76,175,80,0.9)";
    c.font = '800 30px "Bricolage Grotesque Variable", sans-serif';
    c.textAlign = "center";
    c.fillText("GO!", w / 2, 44);
  }
}

function drawCar(c: CanvasRenderingContext2D, x: number, y: number, k: number, lane: RaceLane, t: number, moving: boolean, calm: boolean, night?: boolean) {
  const col = lane.color.startsWith("#") ? lane.color : "#c8c8d8";
  const ghost = !lane.color.startsWith("#");
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  if (ghost) c.globalAlpha = 0.45;
  groundShadow(c, 0, 12, 34, 0.45);
  // exhaust puffs & speed lines
  if (moving && !calm) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 2 + i / 3) % 1;
      c.fillStyle = `rgba(200,200,200,${0.35 * (1 - p)})`;
      c.beginPath();
      c.arc(-36 - p * 26, 4 - p * 6, 3 + p * 6, 0, TAU);
      c.fill();
    }
    c.strokeStyle = "rgba(255,255,255,0.4)";
    c.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const ly = -10 + i * 8;
      const off = ((t * 300 + i * 40) % 60);
      c.beginPath();
      c.moveTo(-40 - off, ly);
      c.lineTo(-56 - off, ly);
      c.stroke();
    }
  }
  const bounce = moving && !calm ? Math.sin(t * 30 + x) * 0.6 : 0;
  c.translate(0, bounce);
  // body
  c.fillStyle = vgrad(c, -18, 10, [[0, lighten(col, 0.3)], [0.6, col], [1, darken(col, 0.3)]]);
  c.beginPath();
  c.moveTo(-34, 6);
  c.lineTo(-34, -4);
  c.quadraticCurveTo(-30, -8, -18, -9);
  c.lineTo(-8, -20);
  c.quadraticCurveTo(4, -22, 12, -12);
  c.lineTo(28, -8);
  c.quadraticCurveTo(36, -6, 36, 2);
  c.lineTo(36, 6);
  c.closePath();
  c.fill();
  // racing stripe & number
  c.fillStyle = "rgba(255,255,255,0.8)";
  c.fillRect(-30, -3, 62, 2.5);
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(-14, 0, 5, 0, TAU);
  c.fill();
  c.fillStyle = "#222";
  c.font = '800 7px "Bricolage Grotesque Variable", sans-serif';
  c.textAlign = "center";
  c.fillText(lane.you ? "1" : String((lane.name.length % 8) + 2), -14, 2.5);
  // windows & driver helmet
  c.fillStyle = night ? "#2a3550" : "#9fd3f5";
  c.beginPath();
  c.moveTo(-6, -10);
  c.lineTo(-2, -18);
  c.quadraticCurveTo(4, -19, 9, -12);
  c.closePath();
  c.fill();
  c.fillStyle = lane.you ? "#f2a93b" : darken(col, 0.4);
  c.beginPath();
  c.arc(1, -12, 4, 0, TAU);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.6)";
  c.fillRect(1, -14, 3, 1.5);
  // lights
  if (night) glow(c, 38, 0, 18, "#fff6c8", 0.8);
  c.fillStyle = "#fff6c8";
  c.fillRect(33, -3, 3, 3);
  c.fillStyle = "#ff3d3d";
  c.fillRect(-35, -2, 2, 3);
  // wheels
  const rot = moving && !calm ? t * 22 : 0;
  for (const wx of [-20, 22]) {
    c.fillStyle = "#1a1a1a";
    c.beginPath();
    c.arc(wx, 7, 7.5, 0, TAU);
    c.fill();
    c.fillStyle = "#bdbdbd";
    c.beginPath();
    c.arc(wx, 7, 3.5, 0, TAU);
    c.fill();
    c.strokeStyle = "#616161";
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = rot + (i / 3) * TAU;
      c.moveTo(wx, 7);
      c.lineTo(wx + Math.cos(a) * 3.5, 7 + Math.sin(a) * 3.5);
    }
    c.stroke();
  }
  c.restore();
}

function edgeMarker(c: CanvasRenderingContext2D, x: number, y: number, lane: RaceLane, side: "left" | "right", gap: number) {
  const dir = side === "left" ? -1 : 1;
  c.fillStyle = lane.color.startsWith("#") ? lane.color : "#9e9e9e";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x - dir * 12, y - 9);
  c.lineTo(x - dir * 12, y + 9);
  c.closePath();
  c.fill();
  c.font = '700 11px "Atkinson Hyperlegible Next", sans-serif';
  c.textAlign = side === "left" ? "left" : "right";
  c.fillStyle = "rgba(10,12,28,0.75)";
  const label = `${lane.name} ${gap > 0 ? "+" : ""}${Math.round(gap * 100)}%`;
  const tw = c.measureText(label).width;
  roundRectPath(c, side === "left" ? x + 14 : x - 14 - tw - 10, y - 9, tw + 10, 18, 9);
  c.fill();
  c.fillStyle = "#fff";
  c.fillText(label, side === "left" ? x + 19 : x - 19, y + 4);
}

/** Static/looping poster frame for the games hub and launcher. */
export function drawRacePoster(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const lanes: RaceLane[] = [
    { name: "You", color: "#f2a93b", p: 0.42 + Math.sin(t * 0.5) * 0.01, you: true },
    { name: "Turbo Tara", color: "#ff9a5c", p: 0.45 + Math.sin(t * 0.7) * 0.012, you: false },
    { name: "Glitchy Gopal", color: "#b7f36b", p: 0.39, you: false },
  ];
  drawRace(c, w, h, t, lanes, "highway", 0, false, makeStars(10, 1));
}

void clamp;
