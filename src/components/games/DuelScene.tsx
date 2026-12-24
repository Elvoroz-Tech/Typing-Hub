"use client";

import { useEffect, useRef } from "react";
import {
  TAU, cached, clamp, darken, drawPerson, drawStars, flame, glow, groundShadow, hash, lerp, lighten, makeStars, roundRectPath, vgrad, SKIN,
  type Look, type Pose, type Star,
} from "./core/art";
import { A11Y_EVENT, prefersCalm } from "@/lib/client/a11y";

export type DuelAction = "attack" | "heavy" | "freeze" | "heal" | "block" | "foe";
export interface DuelSceneProps {
  variant: "wizard" | "brawler";
  stage: number;
  foeColor: string;
  /** Latest action — a new id restarts the animation. */
  action: { kind: DuelAction; id: number } | null;
  /** 0..1 how close the foe's telegraphed attack is to landing, or null. */
  incoming: number | null;
  frozen: boolean;
  shielded: boolean;
  youDown: boolean;
  foeDown: boolean;
}

interface Bolt { x0: number; y0: number; x1: number; y1: number; t0: number; dur: number; kind: DuelAction }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number }

const FOE_LOOKS_WIZ: Look[] = [
  { skin: SKIN.wheat, hair: "#c62828", hairStyle: "wizard", hat: "#e65100", top: "#bf360c", bottom: "#4e342e", robe: true, beard: "mustache", scarf: "#ffb300" },
  { skin: SKIN.light, hair: "#e3f2fd", hairStyle: "wizard", hat: "#0277bd", top: "#4fc3f7", bottom: "#01579b", robe: true, beard: "beard" },
  { skin: SKIN.tan, hair: "#4a148c", hairStyle: "wizard", hat: "#6a1b9a", top: "#8e24aa", bottom: "#311b92", robe: true, glasses: true },
  { skin: SKIN.wheat, hair: "#f5f5f5", hairStyle: "wizard", hat: "#b8860b", top: "#f9a825", bottom: "#5d4037", robe: true, beard: "beard", build: 1.1 },
];
const FOE_LOOKS_BRAWL: Look[] = [
  { skin: SKIN.wheat, hair: "#1a1a1a", hairStyle: "braid", top: "#29b6f6", bottom: "#0d47a1", belt: "#ffeb3b", build: 0.95 },
  { skin: SKIN.brown, hair: "#1a1a1a", hairStyle: "bald", top: SKIN.brown, bottom: "#455a64", belt: "#9e9e9e", beard: "beard", build: 1.45 },
  { skin: SKIN.tan, hair: "#eeeeee", hairStyle: "bald", top: SKIN.tan, bottom: "#f9a825", belt: "#c62828", beard: "beard", build: 1.2 },
];
const YOU_WIZ: Look = { skin: SKIN.wheat, hair: "#1d1430", hairStyle: "wizard", hat: "#3146c9", top: "#3f51b5", bottom: "#1a237e", robe: true, scarf: "#f2a93b" };
const YOU_BRAWL: Look = { skin: SKIN.tan, hair: "#1d1410", hairStyle: "short", top: SKIN.tan, bottom: "#e65100", belt: "#f2a93b", build: 1.15 };

export function DuelScene(props: DuelSceneProps) {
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
    const state = { t: 0, lastId: -1, actT: -9, act: "attack" as DuelAction, bolts: [] as Bolt[], sparks: [] as Spark[], stars: makeStars(60, 8) };
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      state.t += dt;
      const p = live.current;
      if (p.action && p.action.id !== state.lastId) {
        state.lastId = p.action.id;
        state.actT = state.t;
        state.act = p.action.kind;
        const youX = w * 0.22;
        const foeX = w * 0.78;
        const y = h * 0.78 - h * 0.32;
        if (p.action.kind === "foe") state.bolts.push({ x0: foeX - 30, y0: y, x1: youX + 10, y1: y, t0: state.t + 0.12, dur: 0.32, kind: "foe" });
        else if (p.action.kind !== "heal" && p.action.kind !== "block") state.bolts.push({ x0: youX + 30, y0: y, x1: foeX - 10, y1: y, t0: state.t + 0.1, dur: p.action.kind === "heavy" ? 0.45 : 0.3, kind: p.action.kind });
        if (p.action.kind === "heal") for (let i = 0; i < 18; i++) state.sparks.push({ x: youX + (Math.random() - 0.5) * 60, y: h * 0.78 - Math.random() * h * 0.4, vx: 0, vy: -40 - Math.random() * 40, life: 1, max: 1, col: "#7ddc7a", size: 3 });
      }
      // bolts that land become sparks
      for (const b of state.bolts) {
        if (!b.kind.startsWith("done") && state.t > b.t0 + b.dur) {
          const col = boltColor(b.kind, p.variant);
          for (let i = 0; i < (calm ? 6 : 20); i++) {
            const a = Math.random() * TAU;
            const v = 80 + Math.random() * 220;
            state.sparks.push({ x: b.x1, y: b.y1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, max: 0.5, col, size: 2 + Math.random() * 3 });
          }
          b.kind = ("done" + b.kind) as DuelAction;
        }
      }
      state.bolts = state.bolts.filter((b) => state.t < b.t0 + b.dur + 0.05);
      for (const s of state.sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 1 - 2 * dt;
        s.vy *= 1 - 2 * dt;
        s.life -= dt;
      }
      state.sparks = state.sparks.filter((s) => s.life > 0);
      drawDuel(ctx, w, h, state, p, calm);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener(A11Y_EVENT, onA11y);
    };
  }, []);

  return (
    <div className="th-duel-scene" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} className="th-game-canvas" />
    </div>
  );
}

function boltColor(kind: string, variant: "wizard" | "brawler") {
  const k = kind.replace("done", "");
  if (k === "freeze") return "#8fe3ff";
  if (k === "foe") return variant === "wizard" ? "#ff5c8a" : "#ffcc80";
  if (k === "heavy") return variant === "wizard" ? "#ffb347" : "#fff3c4";
  return variant === "wizard" ? "#ff7a3c" : "#ffe0b2";
}

type DuelState = { t: number; actT: number; act: DuelAction; bolts: Bolt[]; sparks: Spark[]; stars: Star[] };

function drawDuel(c: CanvasRenderingContext2D, w: number, h: number, st: DuelState, p: DuelSceneProps, calm: boolean) {
  const { t } = st;
  const floorY = h * 0.8;
  if (p.variant === "wizard") drawTower(c, w, h, t, floorY, st.stars, calm);
  else drawAkhada(c, w, h, t, floorY, calm, st);

  const k = clamp(h / 320, 0.75, 1.4);
  const since = t - st.actT;
  const youAct = st.act !== "foe" && since < 0.45;
  const foeAct = st.act === "foe" && since < 0.45;
  const lunge = (on: boolean) => (on && !calm ? Math.sin(clamp(since / 0.45) * Math.PI) * 26 * k : 0);
  // hit reactions arrive when the bolt lands
  const foeHit = st.act !== "foe" && st.act !== "heal" && st.act !== "block" && since > 0.35 && since < 0.7 ? 1 - (since - 0.35) / 0.35 : 0;
  const youHit = st.act === "foe" && since > 0.4 && since < 0.75 ? 1 - (since - 0.4) / 0.35 : 0;

  const youLook = p.variant === "wizard" ? YOU_WIZ : YOU_BRAWL;
  const foeLook = (p.variant === "wizard" ? FOE_LOOKS_WIZ : FOE_LOOKS_BRAWL)[Math.min(p.stage, (p.variant === "wizard" ? FOE_LOOKS_WIZ : FOE_LOOKS_BRAWL).length - 1)];
  const youX = w * 0.22 + lunge(youAct) - youHit * 12;
  const foeX = w * 0.78 - lunge(foeAct) + foeHit * 12;
  const height = h * 0.55;

  // you
  groundShadow(c, youX, floorY, 40 * k, 0.45);
  const youPose: Pose = {
    t, face: 1, seed: 1, calm,
    arms: youAct ? (p.variant === "wizard" ? "cast" : st.act === "heavy" ? "up" : "punch") : p.variant === "wizard" ? "hold" : "guard",
    mood: p.youDown ? "hurt" : youHit ? "hurt" : youAct ? "angry" : "focused",
    hit: youHit, lean: youAct ? 0.15 : 0,
  };
  drawFighter(c, youX, floorY, height, youLook, youPose, p.youDown, p.variant === "wizard" ? staff("#3146c9", t, youAct) : undefined, -1);
  if (p.shielded) {
    const a = 0.45 + 0.2 * Math.sin(t * 6);
    c.strokeStyle = `rgba(127,231,255,${a + 0.2})`;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(youX, floorY - height * 0.5, height * 0.38, height * 0.56, 0, 0, TAU);
    c.stroke();
    glow(c, youX, floorY - height * 0.5, height * 0.5, "#7fe7ff", a * 0.3);
  }

  // foe
  groundShadow(c, foeX, floorY, 40 * k * (foeLook.build ?? 1), 0.45);
  const charge = p.incoming ?? 0;
  const foePose: Pose = {
    t, face: -1, seed: 7, calm,
    arms: foeAct ? (p.variant === "wizard" ? "cast" : "punch") : p.incoming !== null ? (p.variant === "wizard" ? "up" : "guard") : p.variant === "wizard" ? "hold" : "guard",
    mood: p.foeDown ? "hurt" : foeHit ? "hurt" : "angry",
    hit: foeHit, lean: foeAct ? 0.15 : 0,
  };
  drawFighter(c, foeX, floorY, height * (p.variant === "brawler" ? 1 + (foeLook.build ?? 1) * 0.05 : 1), foeLook, foePose, p.foeDown, p.variant === "wizard" ? staff(p.foeColor, t, foeAct) : undefined, 1);
  // telegraphed attack: a growing charge between the foe's hands
  if (p.incoming !== null && !p.foeDown) {
    const r = (8 + charge * 26) * k;
    const cx = foeX - (p.variant === "wizard" ? 58 : 40) * k;
    const cy = floorY - height * (p.variant === "wizard" ? 0.78 : 0.6);
    glow(c, cx, cy, r * 2.6, boltColor("foe", p.variant), 0.5 + charge * 0.4);
    c.fillStyle = lighten(boltColor("foe", p.variant), 0.5);
    c.beginPath();
    c.arc(cx, cy, r * 0.5, 0, TAU);
    c.fill();
    if (!calm) {
      c.strokeStyle = boltColor("foe", p.variant);
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(cx, cy, r * (1 + i * 0.4) - ((t * 30) % 10), 0, TAU);
        c.stroke();
      }
    }
  }
  // frozen / grounded
  if (p.frozen && !p.foeDown) {
    if (p.variant === "wizard") {
      c.fillStyle = "rgba(170,230,255,0.35)";
      roundRectPath(c, foeX - height * 0.3, floorY - height * 1.05, height * 0.6, height * 1.05, 10);
      c.fill();
      c.strokeStyle = "rgba(220,245,255,0.8)";
      c.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const cx = foeX + (hash(i) - 0.5) * height * 0.5;
        const cy = floorY - hash(i * 3) * height;
        c.beginPath();
        c.moveTo(cx - 6, cy);
        c.lineTo(cx + 6, cy);
        c.moveTo(cx, cy - 6);
        c.lineTo(cx, cy + 6);
        c.stroke();
      }
    } else {
      // dizzy stars circling
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + (i / 3) * TAU;
        const sx = foeX + Math.cos(a) * 22 * k;
        const sy = floorY - height * 1.02 + Math.sin(a) * 6 * k;
        c.fillStyle = "#ffeb3b";
        c.beginPath();
        for (let j = 0; j < 10; j++) {
          const rr = j % 2 ? 3 * k : 7 * k;
          c.lineTo(sx + Math.cos((j / 10) * TAU) * rr, sy + Math.sin((j / 10) * TAU) * rr);
        }
        c.fill();
      }
    }
  }

  // projectiles
  for (const b of st.bolts) {
    if (b.kind.startsWith("done") || t < b.t0) continue;
    const q = clamp((t - b.t0) / b.dur);
    const x = lerp(b.x0, b.x1, q);
    const y = lerp(b.y0, b.y1, q) - Math.sin(q * Math.PI) * (b.kind === "heavy" ? 50 : 20);
    const col = boltColor(b.kind, p.variant);
    const r = (b.kind === "heavy" ? 18 : 11) * k;
    if (p.variant === "brawler" && b.kind !== "freeze") {
      // a shockwave "fist" for the brawler
      glow(c, x, y, r * 2.4, col, 0.8);
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, r, -1, 1);
      c.stroke();
    } else {
      for (let i = 1; i <= 4; i++) glow(c, x - (b.x1 > b.x0 ? 1 : -1) * i * 10, y, r * (1.6 - i * 0.25), col, 0.35);
      glow(c, x, y, r * 2.2, col, 0.9);
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x, y, r * 0.45, 0, TAU);
      c.fill();
    }
  }
  for (const s of st.sparks) {
    c.globalAlpha = s.life / s.max;
    c.fillStyle = s.col;
    c.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  c.globalAlpha = 1;
  // screen flash when you are hit
  if (youHit > 0 && !calm) {
    c.fillStyle = `rgba(255,60,80,${youHit * 0.22})`;
    c.fillRect(0, 0, w, h);
  }
}

function drawFighter(c: CanvasRenderingContext2D, x: number, y: number, height: number, look: Look, pose: Pose, down: boolean, prop: ((g: CanvasRenderingContext2D) => void) | undefined, fallDir: number) {
  if (!down) return drawPerson(c, x, y, height, look, pose, prop);
  c.save();
  c.translate(x, y);
  c.rotate(fallDir * 1.45);
  c.translate(-x, -y);
  drawPerson(c, x, y, height, look, { ...pose, mood: "hurt", arms: "rest", run: 0 }, prop);
  c.restore();
}

const staff = (orb: string, t: number, active: boolean) => (g: CanvasRenderingContext2D) => {
  g.strokeStyle = "#6d4c2f";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-2, 26);
  g.lineTo(4, -30);
  g.stroke();
  glow(g, 4, -34, active ? 22 : 12 + Math.sin(t * 4) * 2, orb, 0.9);
  g.fillStyle = lighten(orb, 0.4);
  g.beginPath();
  g.arc(4, -34, 5, 0, TAU);
  g.fill();
};

function drawTower(c: CanvasRenderingContext2D, w: number, h: number, t: number, floorY: number, stars: Star[], calm: boolean) {
  const wall = cached("duel-tower", w, h, (g, W, H) => {
    g.fillStyle = vgrad(g, 0, H, [[0, "#1c1236"], [1, "#2c1d4f"]]);
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 1;
    for (let y = 0; y < H * 0.8; y += 22) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      for (let x = (y / 22) % 2 ? 0 : 30; x < W; x += 60) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 22);
        g.stroke();
      }
    }
    // bookshelves at the sides
    for (const bx of [0, W - 70]) {
      g.fillStyle = "#3e2723";
      g.fillRect(bx, H * 0.2, 70, H * 0.6);
      for (let r = 0; r < 5; r++) {
        for (let b = 0; b < 7; b++) {
          g.fillStyle = ["#8e24aa", "#3949ab", "#c62828", "#00897b", "#f9a825"][(r + b) % 5];
          g.fillRect(bx + 6 + b * 9, H * 0.22 + r * H * 0.11, 7, H * 0.09);
        }
      }
    }
  });
  c.drawImage(wall, 0, 0, w, h);
  // arched windows to the night sky
  for (const wx of [w * 0.36, w * 0.64]) {
    c.save();
    c.beginPath();
    c.moveTo(wx - 34, h * 0.5);
    c.lineTo(wx - 34, h * 0.2);
    c.arc(wx, h * 0.2, 34, Math.PI, TAU);
    c.lineTo(wx + 34, h * 0.5);
    c.closePath();
    c.clip();
    c.fillStyle = vgrad(c, h * 0.05, h * 0.5, [[0, "#0a0e2a"], [1, "#2a2f6b"]]);
    c.fillRect(wx - 40, h * 0.05, 80, h * 0.5);
    drawStars(c, stars, w, h * 0.5, t, 0, calm);
    c.restore();
    c.strokeStyle = "#5a4a7a";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(wx - 34, h * 0.5);
    c.lineTo(wx - 34, h * 0.2);
    c.arc(wx, h * 0.2, 34, Math.PI, TAU);
    c.lineTo(wx + 34, h * 0.5);
    c.stroke();
  }
  // floor and the glowing duel circle
  c.fillStyle = vgrad(c, floorY - 10, h, [[0, "#3a2a5e"], [1, "#160e2b"]]);
  c.fillRect(0, floorY - 10, w, h - floorY + 10);
  c.save();
  c.translate(w / 2, floorY + 4);
  c.scale(1, 0.22);
  c.rotate(calm ? 0 : t * 0.3);
  c.strokeStyle = "rgba(180,140,255,0.55)";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, w * 0.4, 0, TAU);
  c.stroke();
  c.beginPath();
  for (let i = 0; i <= 5; i++) {
    const a = (i * 2 * TAU) / 5 - Math.PI / 2;
    c.lineTo(Math.cos(a) * w * 0.4, Math.sin(a) * w * 0.4);
  }
  c.stroke();
  c.restore();
  glow(c, w / 2, floorY, w * 0.3, "#9c6bff", 0.18);
  // floating candles
  for (let i = 0; i < 6; i++) {
    const cx = w * (0.12 + i * 0.152);
    const cy = h * 0.12 + Math.sin(t * 1.3 + i) * (calm ? 0 : 6) + (i % 2) * 18;
    c.fillStyle = "#f5f0e1";
    c.fillRect(cx - 3, cy, 6, 18);
    flame(c, cx, cy, 8, t, i, calm);
  }
  // drifting runes
  if (!calm) {
    c.font = '700 14px "Atkinson Hyperlegible Mono", monospace';
    c.textAlign = "center";
    for (let i = 0; i < 8; i++) {
      const rx = hash(i * 5) * w;
      const ry = h * 0.75 - ((t * 14 + hash(i) * h) % (h * 0.7));
      c.fillStyle = `rgba(200,170,255,${0.15 + 0.25 * Math.sin(t + i)})`;
      c.fillText("ᚠᚢᚦᚨᚱᚲᚷᚹ"[i], rx, ry);
    }
  }
}

function drawAkhada(c: CanvasRenderingContext2D, w: number, h: number, t: number, floorY: number, calm: boolean, st: DuelState) {
  c.fillStyle = vgrad(c, 0, floorY, [[0, "#2a1530"], [0.6, "#8a3b2a"], [1, "#d9783a"]]);
  c.fillRect(0, 0, w, floorY);
  // banners
  for (let i = 0; i < 4; i++) {
    const bx = w * (0.12 + i * 0.25);
    const sway = calm ? 0 : Math.sin(t * 2 + i) * 4;
    c.fillStyle = ["#c62828", "#f9a825", "#2e7d32", "#f9a825"][i];
    c.beginPath();
    c.moveTo(bx - 16, 8);
    c.lineTo(bx + 16, 8);
    c.lineTo(bx + 16 + sway, 62);
    c.lineTo(bx + sway, 52);
    c.lineTo(bx - 16 + sway, 62);
    c.closePath();
    c.fill();
  }
  // torches
  for (const tx of [w * 0.06, w * 0.94]) {
    c.fillStyle = "#3e2723";
    c.fillRect(tx - 3, floorY - 120, 6, 120);
    flame(c, tx, floorY - 120, 22, t, tx, calm);
  }
  // crowd that cheers when someone gets hit
  const since = t - st.actT;
  const cheer = since < 0.8 ? Math.sin((since / 0.8) * Math.PI) : 0;
  const crowd = cached("akhada-crowd", w, 110, (g, W, H) => {
    g.fillStyle = "#1a0d0d";
    g.fillRect(0, H - 30, W, 30);
  });
  c.drawImage(crowd, 0, floorY - 110, w, 110);
  for (let i = 0; i < Math.ceil(w / 34); i++) {
    const cx = i * 34 + 10;
    const bounce = calm ? 0 : Math.abs(Math.sin(t * 3 + i)) * 2 + cheer * (i % 3 === 0 ? 10 : 6);
    const cy = floorY - 40 - (i % 2) * 14 - bounce;
    c.fillStyle = i % 2 ? "#2a1414" : "#341a1a";
    c.beginPath();
    c.arc(cx, cy, 10, 0, TAU);
    c.fill();
    roundRectPath(c, cx - 12, cy + 8, 24, 36, 8);
    c.fill();
    if (cheer > 0.3 && i % 3 === 0) {
      c.strokeStyle = c.fillStyle as string;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(cx - 8, cy + 12);
      c.lineTo(cx - 14, cy - 12);
      c.moveTo(cx + 8, cy + 12);
      c.lineTo(cx + 14, cy - 12);
      c.stroke();
    }
  }
  // the mud pit
  c.fillStyle = vgrad(c, floorY - 14, h, [[0, "#b9773e"], [1, "#6d3b1a"]]);
  c.beginPath();
  c.ellipse(w / 2, floorY + 20, w * 0.52, 48, 0, 0, TAU);
  c.fill();
  c.fillStyle = "rgba(60,30,10,0.25)";
  for (let i = 0; i < 40; i++) c.fillRect(hash(i) * w, floorY - 6 + hash(i * 3) * 40, 3, 2);
  c.fillStyle = "#d4a373";
  c.fillRect(0, floorY + 40, w, h);
  void darken;
}

/** Poster frame for the hub and launcher. */
export function drawDuelPoster(c: CanvasRenderingContext2D, w: number, h: number, t: number, variant: "wizard" | "brawler") {
  const st: DuelState = { t, actT: t - ((t % 2.2)), act: Math.floor(t / 2.2) % 2 ? "foe" : "attack", bolts: [], sparks: [], stars: makeStars(30, 8) };
  const since = t % 2.2;
  if (since < 0.5) st.bolts.push(st.act === "foe" ? { x0: w * 0.78 - 30, y0: h * 0.46, x1: w * 0.22, y1: h * 0.46, t0: t - since + 0.12, dur: 0.32, kind: "foe" } : { x0: w * 0.22 + 30, y0: h * 0.46, x1: w * 0.78, y1: h * 0.46, t0: t - since + 0.1, dur: 0.3, kind: "attack" });
  drawDuel(c, w, h, st, { variant, stage: variant === "wizard" ? 3 : 1, foeColor: "#ffd84d", action: null, incoming: null, frozen: false, shielded: false, youDown: false, foeDown: false }, false);
}
