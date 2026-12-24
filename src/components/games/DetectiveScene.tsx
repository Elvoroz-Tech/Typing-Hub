"use client";

import { useEffect, useRef } from "react";
import { TAU, cached, clamp, drawPerson, drawRain, glow, hash, lightCone, roundRectPath, skylineLayer, vgrad, SKIN, type Look } from "./core/art";
import { A11Y_EVENT, prefersCalm } from "@/lib/client/a11y";

export interface DetectiveSceneProps {
  stage: "pick" | "brief" | "type" | "accuse" | "verdict";
  /** 0..1 of the current statement typed. */
  progress: number;
  /** Increments on every keystroke — drives the typing hands. */
  keys: number;
  suspects: string[];
  /** Index of the accused suspect (verdict stage). */
  accused: number | null;
  correct: boolean | null;
}

const DURGA: Look = { skin: SKIN.wheat, hair: "#1a120e", hairStyle: "bun", top: "#5d4037", bottom: "#3e2723", glasses: true, scarf: "#c62828" };

/** Inspector Durga's office at night: rain, a flickering desk lamp, a ceiling fan and a typewriter. */
export function DetectiveScene(props: DetectiveSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;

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
    let t = 0;
    let last = performance.now();
    let keyT = -9;
    let lastKeys = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const p = live.current;
      if (p.keys !== lastKeys) {
        lastKeys = p.keys;
        keyT = t;
      }
      drawOffice(ctx, w, h, t, p, t - keyT, calm);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener(A11Y_EVENT, onA11y);
    };
  }, []);

  return (
    <div className="th-detective-scene" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} className="th-game-canvas" />
    </div>
  );
}

function drawOffice(c: CanvasRenderingContext2D, w: number, h: number, t: number, p: DetectiveSceneProps, sinceKey: number, calm: boolean) {
  const floorY = h * 0.86;
  // wall
  const wall = cached("det-wall", w, h, (g, W, H) => {
    g.fillStyle = vgrad(g, 0, H, [[0, "#2b2a33"], [1, "#1b1a22"]]);
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,0.025)";
    for (let x = 0; x < W; x += 28) g.fillRect(x, 0, 14, H);
  });
  c.drawImage(wall, 0, 0, w, h);
  // window with rain and city
  const wx = w * 0.06, wy = h * 0.1, ww = Math.min(w * 0.3, 260), wh = h * 0.55;
  c.save();
  c.beginPath();
  c.rect(wx, wy, ww, wh);
  c.clip();
  c.fillStyle = vgrad(c, wy, wy + wh, [[0, "#0b1022"], [1, "#24304f"]]);
  c.fillRect(wx, wy, ww, wh);
  c.drawImage(skylineLayer("det-city", ww, wh * 0.7, { color: "#10162b", window: "#ffd27a", seed: 61, minH: 0.3, maxH: 0.95, litRatio: 0.3 }), wx, wy + wh * 0.3, ww, wh * 0.7);
  if (!calm && (t % 11) < 0.1) {
    c.fillStyle = "rgba(220,230,255,0.5)";
    c.fillRect(wx, wy, ww, wh);
  }
  drawRain(c, w, h, t, { count: p.stage === "verdict" && p.correct === false ? 110 : 60, wind: -0.15, groundY: wy + wh, calm, color: "rgba(180,200,255,0.35)" });
  c.restore();
  c.strokeStyle = "#4e3b2c";
  c.lineWidth = 6;
  c.strokeRect(wx, wy, ww, wh);
  c.beginPath();
  c.moveTo(wx + ww / 2, wy);
  c.lineTo(wx + ww / 2, wy + wh);
  c.moveTo(wx, wy + wh / 2);
  c.lineTo(wx + ww, wy + wh / 2);
  c.lineWidth = 3;
  c.stroke();

  // evidence board
  const bx = w * 0.62, by = h * 0.08, bw = Math.min(w * 0.34, 320), bh = h * 0.5;
  c.fillStyle = "#8d6e63";
  c.fillRect(bx, by, bw, bh);
  c.fillStyle = "#a1887f";
  c.fillRect(bx + 6, by + 6, bw - 12, bh - 12);
  const pins: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    const px = bx + 18 + (i % 2) * bw * 0.48 + hash(i) * 20;
    const py = by + 16 + Math.floor(i / 2) * bh * 0.46;
    c.save();
    c.translate(px + 30, py + 26);
    c.rotate((hash(i * 3) - 0.5) * 0.2);
    c.fillStyle = i === 3 ? "#fff9c4" : "#eeeeee";
    c.fillRect(-30, -26, 60, 52);
    c.fillStyle = "rgba(0,0,0,0.25)";
    if (i < 3) {
      c.beginPath();
      c.arc(0, -6, 9, 0, TAU);
      c.fill();
      roundRectPath(c, -14, 4, 28, 16, 6);
      c.fill();
    } else for (let k = 0; k < 4; k++) c.fillRect(-22, -16 + k * 9, 44 - k * 6, 3);
    c.restore();
    pins.push([px + 30, py + 2]);
  }
  c.strokeStyle = "#c62828";
  c.lineWidth = 1.5;
  c.beginPath();
  pins.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineTo(pins[0][0], pins[0][1]);
  c.stroke();
  for (const [x, y] of pins) {
    c.fillStyle = "#e53935";
    c.beginPath();
    c.arc(x, y, 3, 0, TAU);
    c.fill();
  }

  // ceiling fan
  const fx = w * 0.45;
  c.fillStyle = "#3a3a3a";
  c.fillRect(fx - 1.5, 0, 3, h * 0.08);
  c.save();
  c.translate(fx, h * 0.08);
  c.scale(1, 0.25);
  c.rotate(calm ? 0.4 : t * 9);
  c.fillStyle = "#5d4037";
  for (let i = 0; i < 3; i++) {
    c.rotate(TAU / 3);
    roundRectPath(c, 6, -7, 70, 14, 7);
    c.fill();
  }
  c.restore();
  c.fillStyle = "#4a4a4a";
  c.beginPath();
  c.arc(fx, h * 0.08, 7, 0, TAU);
  c.fill();

  // floor and desk
  c.fillStyle = vgrad(c, floorY, h, [[0, "#3e2c22"], [1, "#24170f"]]);
  c.fillRect(0, floorY, w, h - floorY);
  const dx = w * 0.3, dw = Math.min(w * 0.42, 420), dy = h * 0.66;
  // Inspector Durga behind the desk
  const typing = p.stage === "type" && sinceKey < 0.25;
  drawPerson(c, dx + dw * 0.5, dy + h * 0.14, h * 0.62, DURGA, {
    t, seed: 3, calm, arms: p.stage === "type" ? "rest" : p.stage === "accuse" ? "up" : "rest", seated: true,
    mood: p.stage === "verdict" ? (p.correct ? "happy" : "angry") : p.stage === "type" ? "focused" : "neutral",
    lookY: p.stage === "type" ? 0.8 : 0,
  });
  // desk
  c.fillStyle = vgrad(c, dy, dy + 20, [[0, "#8d5a3a"], [1, "#5d3a22"]]);
  c.fillRect(dx, dy, dw, 18);
  c.fillStyle = "#4e2f1c";
  c.fillRect(dx + 10, dy + 18, dw - 20, floorY - dy - 18);
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.fillRect(dx + dw * 0.5 - 1, dy + 24, 2, floorY - dy - 30);
  // desk lamp with flicker
  const flick = calm ? 1 : Math.sin(t * 31) > -0.95 ? 1 : 0.4;
  const lx = dx + dw * 0.86;
  c.strokeStyle = "#263238";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(lx, dy);
  c.lineTo(lx - 6, dy - 40);
  c.lineTo(lx - 30, dy - 52);
  c.stroke();
  c.fillStyle = "#2e7d32";
  c.beginPath();
  c.moveTo(lx - 44, dy - 50);
  c.lineTo(lx - 20, dy - 62);
  c.lineTo(lx - 16, dy - 46);
  c.closePath();
  c.fill();
  lightCone(c, lx - 30, dy - 50, 60, 60, "#ffe08a", 0.22 * flick, Math.PI * 0.62);
  glow(c, lx - 36, dy - 4, 60, "#ffe08a", 0.35 * flick);
  // typewriter: the carriage slides as the statement is typed
  const tx = dx + dw * 0.5;
  const carriage = (clamp(p.progress) - 0.5) * 40;
  c.fillStyle = "#212121";
  roundRectPath(c, tx - 40, dy - 26, 80, 26, 6);
  c.fill();
  c.fillStyle = "#424242";
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) {
    const pressed = typing && (k + r * 3 + Math.floor(t * 20)) % 9 === 0;
    c.fillStyle = pressed ? "#f2a93b" : "#9e9e9e";
    c.beginPath();
    c.arc(tx - 30 + k * 8.5 + r * 2, dy - 18 + r * 6 + (pressed ? 1 : 0), 2.4, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#37474f";
  c.fillRect(tx - 46 - carriage, dy - 34, 92, 8);
  // paper rising with the typed lines
  const paperH = 16 + clamp(p.progress) * 22;
  c.fillStyle = "#fafafa";
  c.fillRect(tx - 22 - carriage, dy - 34 - paperH, 44, paperH);
  c.fillStyle = "rgba(0,0,0,0.35)";
  const lines = Math.floor(clamp(p.progress) * 5);
  for (let i = 0; i < lines; i++) c.fillRect(tx - 18 - carriage, dy - 34 - paperH + 6 + i * 5, 30 - (i % 2) * 8, 1.5);
  // tea glass with steam
  c.fillStyle = "rgba(255,255,255,0.3)";
  c.fillRect(dx + dw * 0.12, dy - 18, 12, 18);
  c.fillStyle = "#a0522d";
  c.fillRect(dx + dw * 0.12 + 1, dy - 12, 10, 11);
  if (!calm) {
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(dx + dw * 0.12 + 6, dy - 20);
    c.bezierCurveTo(dx + dw * 0.12 + 10, dy - 28, dx + dw * 0.12 + 2, dy - 34, dx + dw * 0.12 + 7, dy - 42 + Math.sin(t * 2) * 2);
    c.stroke();
  }

  // the line-up when accusing / verdict
  if (p.stage === "accuse" || p.stage === "verdict") {
    c.fillStyle = "rgba(10,10,16,0.55)";
    c.fillRect(0, 0, w, h);
    const n = p.suspects.length;
    const lw = Math.min(w * 0.7, n * 150);
    const lx0 = w / 2 - lw / 2;
    c.strokeStyle = "rgba(255,255,255,0.25)";
    c.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const y = floorY - i * h * 0.13;
      c.beginPath();
      c.moveTo(lx0, y);
      c.lineTo(lx0 + lw, y);
      c.stroke();
    }
    p.suspects.forEach((name, i) => {
      const sx = lx0 + (lw / n) * (i + 0.5);
      const isAccused = p.stage === "verdict" && p.accused === i;
      if (isAccused) {
        lightCone(c, sx, 0, floorY, 70, p.correct ? "#fff6c8" : "#ff8a80", 0.3);
        glow(c, sx, floorY - h * 0.3, h * 0.35, p.correct ? "#fff6c8" : "#ff8a80", 0.25);
      }
      const bob = calm ? 0 : Math.sin(t * 1.5 + i) * 1.5;
      c.fillStyle = isAccused ? "#2a2a33" : "#101016";
      c.beginPath();
      c.arc(sx, floorY - h * 0.56 + bob, h * 0.07, 0, TAU);
      c.fill();
      roundRectPath(c, sx - h * 0.1, floorY - h * 0.48 + bob, h * 0.2, h * 0.48, h * 0.06);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `700 ${Math.round(Math.max(11, h * 0.05))}px "Atkinson Hyperlegible Next", sans-serif`;
      c.textAlign = "center";
      c.fillText(name, sx, floorY + h * 0.08);
      if (!isAccused) {
        c.fillStyle = "rgba(255,255,255,0.7)";
        c.font = `800 ${Math.round(h * 0.08)}px "Bricolage Grotesque Variable", sans-serif`;
        c.fillText("?", sx, floorY - h * 0.53 + bob);
      }
    });
  }
}

/** Poster frame for the hub and launcher. */
export function drawDetectivePoster(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  drawOffice(c, w, h, t, { stage: "type", progress: (t * 0.15) % 1, keys: Math.floor(t * 8), suspects: [], accused: null, correct: null }, (t * 8) % 1 < 0.5 ? 0.1 : 1, false);
}
