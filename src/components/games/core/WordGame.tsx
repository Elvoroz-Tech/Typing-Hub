"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, LogOut, Heart, Zap, LoaderCircle } from "lucide-react";
import type { DeathStyle, Entity, GameApi, GameDef, GameState, Particle } from "./types";
import { SoundBank } from "./sfx";
import { useSaveResult } from "@/hooks/useSaveResult";
import { round1 } from "@/lib/shared/scoring";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { A11Y_EVENT, prefersCalm, textScale } from "@/lib/client/a11y";
import { clamp, easeOutBack, glow, rgba, vignette, TAU } from "./art";
import { useGameFocus } from "@/hooks/useTypingFocus";
import { WordDeck, paceOf, type GamePace } from "./deck";
import { focusNoScroll } from "@/lib/client/typingFocus";
import { useModern } from "@/lib/client/vizPrefs";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { GameSummary } from "@/components/games/GameSummary";
import { ArcadeSettings, FullscreenButton } from "@/components/games/ArcadeSettings";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { drawSkin, useSkin } from "../core3d/useSkin";
import { soundscape } from "./soundscape";

export interface GameOptions {
  difficulty: "easy" | "normal" | "hard";
  mode: "story" | "endless" | "exam";
  words: string[];
  hindi: boolean;
  /** Exam mode: target WPM drives the spawn rate; session length in seconds. */
  targetWpm?: number;
  sessionSec?: number;
  examId?: string | null;
  examName?: string;
  /** Speed preset on top of difficulty (Relaxed / Normal / Fast / Turbo). Ignored in exam mode. */
  pace?: GamePace;
}

export interface EndStats {
  won: boolean;
  score: number;
  wpm: number;
  accuracy: number;
  kills: number;
  maxCombo: number;
  wave: number;
  seconds: number;
  best: boolean;
  passedExam?: boolean | null;
  trace?: { ok: number[]; err: number[]; missed: Record<string, number> };
}

const DIFF = { easy: { speed: 0.75, spawn: 1.35, lives: 2 }, normal: { speed: 1, spawn: 1, lives: 0 }, hard: { speed: 1.3, spawn: 0.75, lives: -1 } };
const DEATH_DUR: Record<DeathStyle, number> = { pop: 0.3, burst: 0.22, fall: 0.75, fade: 0.4, none: 0 };

/** First letters of the words currently on screen (no two live targets may share one). */
const firstsOnScreen = (s: GameState | null) => new Set(s?.entities.filter((e) => !e.dead).map((e) => e.word[0]));

/** Particle budget: calm mode and slow machines get fewer. */
function fxCount(s: GameState, n: number) {
  return Math.max(1, Math.round(n * (s.calm ? 0.35 : s.lowFx ? 0.55 : 1)));
}

/** Build a fresh game state (also used by the poster previews). */
export function createState(def: GameDef, w: number, h: number, opts: Pick<GameOptions, "difficulty" | "hindi"> & { pace?: GamePace; mode?: GameOptions["mode"] }): GameState {
  const d = DIFF[opts.difficulty];
  const p = opts.mode === "exam" ? paceOf("normal") : paceOf(opts.pace);
  const lives = Math.max(1, def.lives + d.lives);
  return {
    t: 0, w, h, dt: 0, entities: [], particles: [], floaters: [], score: 0, combo: 0, maxCombo: 0,
    lives, maxLives: lives, wave: 1, waveKills: 0, waveGoal: def.waveGoal(1), kills: 0, correctChars: 0, typedChars: 0, errors: 0,
    targetId: null, shake: 0, freeze: 0, shield: 0, slow: 0, charge: 0, coins: 0, speedMul: d.speed * p.speed, spawnMul: d.spawn * p.spawn, bossActive: false,
    phase: "intro", banner: null, g: { spawnT: 1.2 }, playerX: 0, playerY: 0, lastHitAt: -9, hindi: opts.hindi,
    dying: [], shotAt: -9, calm: prefersCalm(), textScale: textScale(), lowFx: false,
  };
}

/** The effect half of the API — shared by the live game and the poster previews. */
export function makeFxApi(
  get: () => GameState,
  sfx: SoundBank,
  pickWord: (min?: number, max?: number) => string,
  idRef: { current: number },
  pickMany?: (n: number) => string[],
  pickThemed?: (list: readonly string[], min?: number, max?: number) => string,
): GameApi {
  const api: GameApi = {
    spawn: (o) => {
      const s = get();
      const word = o.word ?? pickWord(o.minLen ?? 3, o.maxLen ?? 8);
      const e: Entity = { id: idRef.current++, word, kind: o.kind, x: o.x ?? 0, y: o.y ?? 0, vx: o.vx ?? 0, vy: o.vy ?? 0, r: o.r ?? 18, typed: 0, hp: o.hp ?? 1, born: s.t, d: o.d ?? {}, chain: o.chain };
      s.entities.push(e);
      return e;
    },
    burst: (x, y, color, n = 18, speed = 220, gravity = 0) => {
      const s = get();
      const count = fxCount(s, n);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const v = speed * (0.3 + Math.random() * 0.7);
        const life = 0.45 + Math.random() * 0.55;
        s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size: 2 + Math.random() * 3.5, gravity, shape: i % 3 === 0 ? "spark" : i % 3 === 1 ? "dot" : "sq", rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 });
      }
      if (!s.calm && !s.lowFx) s.particles.push({ x, y, vx: 0, vy: 0, life: 0.25, max: 0.25, color, size: 34, shape: "glow" });
    },
    float: (x, y, text, color = "#fff", size = 18) => get().floaters.push({ x, y, text, life: 1, color, size }),
    shake: (px) => {
      const s = get();
      if (!s.calm) s.shake = Math.max(s.shake, px);
    },
    sfx,
    damage: (n = 1) => {
      const s = get();
      if (s.shield > 0) {
        s.shield = 0;
        api.float(s.playerX, s.playerY - 40, "Shield broke!", "#7fd8ff", 18);
        api.ring(s.playerX, s.playerY, "#7fd8ff", 60);
        sfx.play("power");
        return;
      }
      s.lives -= n;
      s.combo = 0;
      s.lastHitAt = s.t;
      api.shake(14);
      sfx.play("hit");
    },
    banner: (text, sub) => (get().banner = { text, sub, life: 2.4 }),
    word: (a, b) => pickWord(a, b),
    sentence: (n) => (pickMany ? pickMany(n) : Array.from({ length: n }, () => pickWord(4, 9))),
    themed: (list, min = 2, max = 12) => {
      if (pickThemed) return pickThemed(list, min, max);
      const used = new Set(get().entities.filter((e) => !e.dead).map((e) => e.word[0]));
      const ok = list.filter((w) => !used.has(w[0]) && [...w].length >= min && [...w].length <= max);
      return ok.length ? ok[Math.floor(Math.random() * ok.length)]! : pickWord(min, max);
    },
    rand: (a, b) => a + Math.random() * (b - a),
    ring: (x, y, color, radius = 46) => {
      get().particles.push({ x, y, vx: 0, vy: 0, life: 0.42, max: 0.42, color, size: radius, shape: "ring" });
    },
    puff: (x, y, color = "#d9d9d9", n = 6) => {
      const s = get();
      for (let i = 0; i < fxCount(s, n); i++) {
        const life = 0.8 + Math.random() * 0.8;
        s.particles.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 40, life, max: life, color, size: 6 + Math.random() * 8, shape: "smoke", drag: 0.6 });
      }
    },
    sparks: (x, y, color, n = 10, speed = 320) => {
      const s = get();
      for (let i = 0; i < fxCount(s, n); i++) {
        const a = Math.random() * TAU;
        const v = speed * (0.4 + Math.random() * 0.6);
        const life = 0.2 + Math.random() * 0.3;
        s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size: 2, shape: "spark", drag: 3 });
      }
    },
    confetti: (x, y, n = 24) => {
      const s = get();
      const cols = ["#ffcf5c", "#ff5c8a", "#7fd8ff", "#7ddc7a", "#c58cff", "#ff9a5c"];
      for (let i = 0; i < fxCount(s, n); i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const v = 180 + Math.random() * 260;
        const life = 1 + Math.random() * 0.8;
        s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color: cols[i % cols.length], size: 4 + Math.random() * 4, gravity: 420, shape: "confetti", rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 16, drag: 1.2 });
      }
    },
  };
  return api;
}

/** Advance particles, floaters and banners (runs even when paused-in-menu). */
export function tickEffects(s: GameState, dt: number) {
  for (const p of s.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    const drag = 1 - (p.drag ?? 1.5) * dt;
    p.vx *= drag;
    p.vy *= drag;
    if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
    p.life -= dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);
  if (s.particles.length > 420) s.particles.splice(0, s.particles.length - 420);
  for (const f of s.floaters) {
    f.y -= 40 * dt;
    f.life -= dt * 0.9;
  }
  s.floaters = s.floaters.filter((f) => f.life > 0);
  if (s.banner) {
    s.banner.life -= dt;
    if (s.banner.life <= 0) s.banner = null;
  }
  s.shake = s.calm ? 0 : Math.max(0, s.shake - 40 * dt);
}

/** Draw one frame of a word game. Shared by the live game and the poster previews. */
export function drawScene(c2: CanvasRenderingContext2D, def: GameDef, s: GameState, opts: { labels?: boolean; overlay?: boolean } = {}) {
  // overlay: a 3D scene is already drawn underneath — only labels, particles and effects go on top
  if (opts.overlay) c2.clearRect(0, 0, s.w, s.h);
  c2.save();
  if (s.shake > 0) c2.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  if (opts.overlay) {
    for (const e of s.entities) e.d.hk = typeof e.d.hitAt === "number" ? clamp(1 - (s.t - (e.d.hitAt as number)) / 0.16) : 0;
    drawParticles(c2, s.particles);
  } else {
    def.drawBg(c2, s);
    // dying entities animate out underneath the living
    for (const d of s.dying) drawDying(c2, def, d, s);
    for (const e of s.entities) drawLive(c2, def, e, s);
    def.drawPlayer(c2, s);
    drawParticles(c2, s.particles);
    def.drawFx?.(c2, s);
  }
  // combo aura around the edges
  if (s.combo >= 10 && s.phase === "play") {
    const k = Math.min(1, (s.combo - 8) / 25);
    const pulse = s.calm ? 0.7 : 0.6 + 0.4 * Math.sin(s.t * 6);
    const g = c2.createRadialGradient(s.w / 2, s.h / 2, Math.min(s.w, s.h) * 0.4, s.w / 2, s.h / 2, Math.max(s.w, s.h) * 0.75);
    g.addColorStop(0, rgba(def.accent, 0));
    g.addColorStop(1, rgba(def.accent, 0.28 * k * pulse));
    c2.fillStyle = g;
    c2.fillRect(0, 0, s.w, s.h);
  }
  vignette(c2, s.w, s.h, (def.vignette ?? 0.45) * (opts.overlay ? 0.75 : 1));
  if (opts.labels !== false) for (const e of s.entities) drawLabel(c2, def, e, s, e.id === s.targetId);
  for (const f of s.floaters) {
    c2.globalAlpha = Math.max(0, f.life);
    const size = f.size * Math.min(1.4, s.textScale) * (1 + (1 - Math.min(1, f.life * 3)) * 0);
    c2.font = `800 ${size}px "Bricolage Grotesque Variable", sans-serif`;
    c2.textAlign = "center";
    c2.lineWidth = 4;
    c2.strokeStyle = "rgba(0,0,0,0.55)";
    c2.strokeText(f.text, f.x, f.y);
    c2.fillStyle = f.color;
    c2.fillText(f.text, f.x, f.y);
  }
  c2.globalAlpha = 1;
  if (!opts.overlay) def.drawFg?.(c2, s);
  if (s.freeze > 0) {
    c2.fillStyle = `rgba(150,215,255,${0.1 + 0.05 * Math.sin(s.t * 8)})`;
    c2.fillRect(0, 0, s.w, s.h);
    c2.strokeStyle = "rgba(200,240,255,0.5)";
    c2.lineWidth = 6;
    c2.strokeRect(3, 3, s.w - 6, s.h - 6);
  }
  if (s.slow > 0) {
    c2.fillStyle = "rgba(120,90,200,0.08)";
    c2.fillRect(0, 0, s.w, s.h);
  }
  if (s.t - s.lastHitAt < 0.35) {
    c2.fillStyle = `rgba(255,60,80,${(s.calm ? 0.15 : 0.3) * (1 - (s.t - s.lastHitAt) / 0.35)})`;
    c2.fillRect(0, 0, s.w, s.h);
  }
  if (s.banner) {
    const a = Math.min(1, s.banner.life * 2);
    const intro = Math.min(1, (2.4 - s.banner.life) * 5);
    c2.globalAlpha = a;
    c2.textAlign = "center";
    const fs = Math.min(52, s.w / 11) * (s.calm ? 1 : easeOutBack(intro));
    c2.font = `800 ${fs}px "Bricolage Grotesque Variable", sans-serif`;
    c2.lineWidth = 7;
    c2.strokeStyle = "rgba(0,0,0,0.5)";
    c2.strokeText(s.banner.text, s.w / 2, s.h * 0.38);
    c2.fillStyle = "#fff";
    c2.fillText(s.banner.text, s.w / 2, s.h * 0.38);
    if (s.banner.sub) {
      c2.font = `600 ${Math.min(19, s.w / 28) * Math.min(1.3, s.textScale)}px "Atkinson Hyperlegible Next", sans-serif`;
      c2.fillStyle = "rgba(0,0,0,0.45)";
      const lines = wrapLines(c2, s.banner.sub, Math.min(560, s.w - 40));
      const lh = 24 * Math.min(1.3, s.textScale);
      const top = s.h * 0.38 + 18;
      const bw = Math.max(...lines.map((l) => c2.measureText(l).width)) + 28;
      roundRect(c2, s.w / 2 - bw / 2, top, bw, lines.length * lh + 14, 12);
      c2.fill();
      c2.fillStyle = "#fff";
      lines.forEach((l, i) => c2.fillText(l, s.w / 2, top + 7 + lh * (i + 0.78)));
    }
    c2.globalAlpha = 1;
  }
  c2.restore();
}

function drawLive(c2: CanvasRenderingContext2D, def: GameDef, e: Entity, s: GameState) {
  const age = s.t - e.born;
  const spawn = def.spawnFx === false || e.d.noFx || s.calm ? 1 : Math.max(0.05, easeOutBack(age / 0.38));
  const hk = typeof e.d.hitAt === "number" ? clamp(1 - (s.t - (e.d.hitAt as number)) / 0.16) : 0;
  e.d.hk = hk;
  if (spawn >= 1 && hk <= 0) return def.drawEntity(c2, e, s, e.id === s.targetId);
  c2.save();
  const jx = hk > 0 && !s.calm ? (e.x >= s.playerX ? 1 : -1) * hk * 5 : 0;
  c2.translate(e.x + jx, e.y);
  c2.scale(spawn * (1 + hk * 0.06), spawn * (1 - hk * 0.04));
  c2.translate(-e.x, -e.y);
  def.drawEntity(c2, e, s, e.id === s.targetId);
  c2.restore();
}

function drawDying(c2: CanvasRenderingContext2D, def: GameDef, d: GameState["dying"][number], s: GameState) {
  const p = clamp((s.t - d.at) / DEATH_DUR[d.style]);
  const e = d.e;
  e.d.dying = p;
  e.d.hk = 0;
  c2.save();
  if (d.style === "pop" || d.style === "burst") {
    const sc = 1 + p * (d.style === "burst" ? 0.9 : 0.45);
    c2.globalAlpha = 1 - p;
    c2.translate(e.x, e.y);
    c2.scale(sc, sc);
    c2.translate(-e.x, -e.y);
  } else if (d.style === "fall") {
    const ease = p * p;
    c2.globalAlpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
    c2.translate(e.x, e.y + e.r);
    c2.rotate(d.dir * ease * 1.45);
    c2.translate(-e.x, -(e.y + e.r) + ease * 6);
  } else {
    c2.globalAlpha = 1 - p;
  }
  def.drawEntity(c2, e, s, false);
  c2.restore();
}

function drawParticles(c2: CanvasRenderingContext2D, ps: Particle[]) {
  for (const p of ps) {
    const a = Math.max(0, p.life / p.max);
    switch (p.shape) {
      case "spark":
        c2.globalCompositeOperation = "lighter";
        c2.globalAlpha = a;
        c2.strokeStyle = p.color;
        c2.lineWidth = Math.max(1, p.size * 0.6);
        c2.beginPath();
        c2.moveTo(p.x, p.y);
        c2.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        c2.stroke();
        c2.globalCompositeOperation = "source-over";
        break;
      case "glow":
        c2.globalAlpha = 1;
        glow(c2, p.x, p.y, p.size * (1.4 - a * 0.4), p.color, a);
        break;
      case "ring":
        c2.globalAlpha = a * 0.9;
        c2.strokeStyle = p.color;
        c2.lineWidth = 1 + a * 4;
        c2.beginPath();
        c2.arc(p.x, p.y, p.size * (1 - a) + 4, 0, TAU);
        c2.stroke();
        break;
      case "smoke":
        c2.globalAlpha = a * 0.35;
        c2.fillStyle = p.color;
        c2.beginPath();
        c2.arc(p.x, p.y, p.size * (1.8 - a), 0, TAU);
        c2.fill();
        break;
      case "confetti":
        c2.globalAlpha = Math.min(1, a * 2);
        c2.fillStyle = p.color;
        c2.save();
        c2.translate(p.x, p.y);
        c2.rotate(p.rot || 0);
        c2.scale(1, Math.abs(Math.sin((p.rot || 0) * 1.7)) + 0.2);
        c2.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        c2.restore();
        break;
      case "drop":
        c2.globalAlpha = a;
        c2.fillStyle = p.color;
        c2.beginPath();
        c2.ellipse(p.x, p.y, p.size * 0.6, p.size, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, TAU);
        c2.fill();
        break;
      case "star":
        c2.globalAlpha = a;
        c2.fillStyle = p.color;
        c2.save();
        c2.translate(p.x, p.y);
        c2.rotate(p.rot || 0);
        c2.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? p.size * 0.45 : p.size;
          c2.lineTo(Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r);
        }
        c2.fill();
        c2.restore();
        break;
      case "sq":
        c2.globalAlpha = a;
        c2.fillStyle = p.color;
        c2.save();
        c2.translate(p.x, p.y);
        c2.rotate(p.rot || 0);
        c2.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        c2.restore();
        break;
      default:
        c2.globalAlpha = a;
        c2.fillStyle = p.color;
        c2.beginPath();
        c2.arc(p.x, p.y, p.size * 0.6, 0, TAU);
        c2.fill();
    }
  }
  c2.globalAlpha = 1;
  c2.globalCompositeOperation = "source-over";
}

function drawLabel(c2: CanvasRenderingContext2D, def: GameDef, e: Entity, s: GameState, targeted: boolean) {
  if (e.d.cleared || !e.word.trim()) return;
  const off = def.labelOffset?.(e) ?? { x: 0, y: -e.r - 16 };
  const base = (e.chain ? 21 : 16) * Math.min(1.5, s.textScale) * (s.w < 520 ? 0.92 : s.w > 1100 ? 1.12 : 1);
  const hk = (e.d.hk as number) || 0;
  const fs = Math.round(base * (targeted ? 1.08 + hk * 0.08 : 1));
  c2.font = `700 ${fs}px ${s.hindi ? '"Noto Sans Devanagari Variable"' : '"Atkinson Hyperlegible Mono"'}, monospace`;
  const typed = e.word.slice(0, e.typed);
  const rest = e.word.slice(e.typed);
  const wTyped = c2.measureText(typed).width;
  const wRest = c2.measureText(rest).width;
  const total = wTyped + wRest;
  const padX = fs * 0.5;
  const bw = total + padX * 2;
  const bh = fs * 1.55;
  const cx = e.x + off.x;
  let x = cx - total / 2;
  x = Math.max(padX + 4, Math.min(s.w - total - padX - 4, x));
  const y = Math.max(bh, e.y + off.y);
  const top = y - fs * 1.05;
  c2.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(c2, x - padX + 1, top + 3, bw, bh, bh / 2);
  c2.fill();
  c2.fillStyle = targeted ? "rgba(255,255,255,0.97)" : e.d.trap ? "rgba(70,12,24,0.86)" : "rgba(12,16,34,0.82)";
  roundRect(c2, x - padX, top, bw, bh, bh / 2);
  c2.fill();
  // pointer toward the entity
  const tipX = Math.max(x - padX + bh / 2, Math.min(x - padX + bw - bh / 2, cx));
  if (off.y < 0) {
    c2.beginPath();
    c2.moveTo(tipX - 5, top + bh - 0.5);
    c2.lineTo(tipX, top + bh + 5);
    c2.lineTo(tipX + 5, top + bh - 0.5);
    c2.fill();
  }
  if (targeted) {
    c2.strokeStyle = def.accent;
    c2.lineWidth = 2.5;
    roundRect(c2, x - padX, top, bw, bh, bh / 2);
    c2.stroke();
    if (e.typed) {
      c2.fillStyle = "#f2a93b";
      c2.fillRect(x, top + bh - 4, wTyped, 2.5);
    }
  } else if (e.d.power) {
    c2.strokeStyle = "rgba(127,231,255,0.8)";
    c2.lineWidth = 1.5;
    roundRect(c2, x - padX, top, bw, bh, bh / 2);
    c2.stroke();
  }
  c2.textAlign = "left";
  c2.textBaseline = "alphabetic";
  c2.fillStyle = targeted ? "#c26a00" : "#f2a93b";
  c2.fillText(typed, x, y);
  c2.fillStyle = targeted ? "#141a33" : e.d.trap ? "#ff9aaa" : e.d.power ? "#8ff0ff" : "#ffffff";
  c2.fillText(rest, x + wTyped, y);
}

export function WordGame({ def, title, options, onExit }: { def: GameDef; title: string; options: GameOptions; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvas3dRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const sfx = useRef(new SoundBank());
  const idRef = useRef(1);
  const composing = useRef(false);
  const startedAt = useRef(0);
  const pausedRef = useRef(false);
  const [hud, setHud] = useState({ score: 0, lives: 0, maxLives: 0, combo: 0, wave: 1, wpm: 0, charge: 0, extra: "" as string | null, buffer: "", timeLeft: null as number | null });
  const [phase, setPhase] = useState<GameState["phase"]>("intro");
  const [modern] = useModern();
  const [introStep, setIntroStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [end, setEnd] = useState<EndStats | null>(null);
  /** keystroke trace for the modern end screen (ms since start) */
  const trace = useRef<{ ok: number[]; err: number[]; missed: Record<string, number> }>({ ok: [], err: [], missed: {} });
  const [prefs] = useArcadePrefs();
  const scape = soundscape(def.slug);
  const [focused, setFocused] = useState(true);
  const save = useSaveResult();
  const optsRef = useRef(options);
  optsRef.current = options;
  const rootRef = useRef<HTMLDivElement>(null);
  useGameFocus({ rootRef, inputRef, playing: phase === "play" && !paused && !end });
  const skin = useSkin(def.slug, wrapRef, canvas3dRef);
  const skinLive = skin.live;

  // ── word supply: a no-repeat deck + unique first letters among live entities (Z-Type rule) ──
  const deckRef = useRef<WordDeck | null>(null);
  const themedDecks = useRef(new Map<readonly string[], WordDeck>());
  const pickWord = useCallback((min = 3, max = 8): string => {
    const deck = (deckRef.current ??= new WordDeck(optsRef.current.words));
    const used = firstsOnScreen(stateRef.current);
    const len = (w: string) => [...w].length;
    return (
      deck.next((w) => len(w) >= min && len(w) <= max && !used.has(w[0])) ??
      deck.next((w) => len(w) >= min && len(w) <= max) ??
      deck.next((w) => !used.has(w[0])) ??
      deck.next() ??
      "type"
    );
  }, []);
  const pickMany = useCallback((n: number): string[] => {
    const deck = (deckRef.current ??= new WordDeck(optsRef.current.words));
    const out = deck.many(n, (w) => [...w].length >= 3 && [...w].length <= 10);
    return out.length ? out : ["type", "faster"];
  }, []);
  const pickThemed = useCallback(
    (list: readonly string[], min = 2, max = 12): string => {
      let deck = themedDecks.current.get(list);
      if (!deck) themedDecks.current.set(list, (deck = new WordDeck(list)));
      const used = firstsOnScreen(stateRef.current);
      return deck.next((w) => !used.has(w[0]) && [...w].length >= min && [...w].length <= max) ?? pickWord(Math.max(3, min), max);
    },
    [pickWord],
  );

  const apiRef = useRef<GameApi | null>(null);

  const init = useCallback(() => {
    const c = canvasRef.current!;
    const s = createState(def, c.clientWidth, c.clientHeight, optsRef.current);
    // Exam mode: pace spawns so the exam's required WPM is just enough.
    const o = optsRef.current;
    s.g.exam = o.mode === "exam";
    if (o.mode === "exam" && o.targetWpm) {
      const avgLen = o.words.reduce((a, w) => a + [...w].length + 1, 0) / Math.max(1, o.words.length);
      const wordsPerSec = (o.targetWpm * 5) / avgLen / 60;
      s.g.examSpawn = 1 / (wordsPerSec * 1.05);
    }
    stateRef.current = s;
    deckRef.current = new WordDeck(o.words);
    themedDecks.current.clear();
    apiRef.current = makeFxApi(() => stateRef.current!, sfx.current, pickWord, idRef, pickMany, pickThemed);
    def.setup?.(s, apiRef.current);
    if (process.env.NODE_ENV !== "production") (window as unknown as { __thGame?: unknown }).__thGame = stateRef; // for automated play tests
  }, [def, pickWord, pickMany, pickThemed]);

  const finish = useCallback(
    async (won: boolean) => {
      const s = stateRef.current!;
      if (s.phase === "over" || s.phase === "won") return;
      s.phase = won ? "won" : "over";
      setPhase(s.phase);
      sfx.current.music?.stop();
      sfx.current.stopAmbience();
      sfx.current.play(won ? "win" : "lose");
      if (won) apiRef.current?.confetti(s.w / 2, s.h * 0.6, 60);
      const seconds = Math.max(1, (performance.now() - startedAt.current) / 1000);
      const wpm = round1(s.correctChars / 5 / (seconds / 60));
      const accuracy = s.typedChars ? round1(((s.typedChars - s.errors) / s.typedChars) * 100) : 100;
      const key = `${def.slug}:${optsRef.current.mode}:${optsRef.current.difficulty}`;
      const bests = lsGet<Record<string, number>>(LS.games, {});
      const best = s.score > (bests[key] || 0);
      if (best) {
        bests[key] = s.score;
        lsSet(LS.games, bests);
      }
      const o = optsRef.current;
      const passedExam = o.mode === "exam" && o.targetWpm ? wpm >= o.targetWpm && accuracy >= 90 && s.lives > 0 : null;
      setEnd({ won, score: s.score, wpm, accuracy, kills: s.kills, maxCombo: s.maxCombo, wave: s.wave, seconds: Math.round(seconds), best, passedExam, trace: { ...trace.current } });
      if (s.correctChars > 20) {
        await save(
          {
            wpm, rawWpm: round1(s.typedChars / 5 / (seconds / 60)), accuracy, consistency: 0, correctChars: s.correctChars,
            errorChars: s.errors, totalKeystrokes: s.typedChars, errorKeystrokes: s.errors, backspaces: 0, elapsedSec: seconds,
            typed: "", text: "", samples: [], problemKeys: {}, confusions: {},
          },
          { kind: "game", mode: def.slug, language: o.hindi ? "hindi" : "english", examId: o.mode === "exam" ? o.examId : null },
        );
      }
    },
    [def.slug, save],
  );

  // ── typing ────────────────────────────────────────────────────────────
  const typeChar = useCallback(
    (ch: string) => {
      const s = stateRef.current;
      const api = apiRef.current;
      if (!s || !api || s.phase !== "play" || pausedRef.current) return;
      s.typedChars++;
      let target = s.entities.find((e) => e.id === s.targetId && !e.dead);
      if (!target) {
        const cands = s.entities.filter((e) => !e.dead && e.word[0] === ch);
        if (cands.length) {
          const danger = def.danger || ((e: Entity) => e.y);
          target = cands.sort((a, b) => danger(b, s) - danger(a, s))[0];
          s.targetId = target.id;
          target.typed = 0;
        }
      }
      if (!target || target.word[target.typed] !== ch) {
        s.errors++;
        trace.current.err.push(performance.now() - startedAt.current);
        const want = target?.word[target.typed];
        if (want) trace.current.missed[want] = (trace.current.missed[want] ?? 0) + 1;
        if (s.combo >= 5) api.float(s.playerX, s.playerY - 50, "Combo lost", "#ff6b80", 16);
        s.combo = 0;
        sfx.current.play("miss");
        s.g.missFlash = s.t;
        return;
      }
      target.typed++;
      target.d.hitAt = s.t;
      s.shotAt = s.t;
      s.correctChars++;
      trace.current.ok.push(performance.now() - startedAt.current);
      sfx.current.play("type", 1 + target.typed * 0.04);
      if (scape.shot && target.typed % 2 === 1) sfx.current.play(scape.shot, 0.9 + target.typed * 0.03);
      def.onType?.(target, s, api);
      if (target.typed >= target.word.length) {
        s.correctChars++; // the implicit word gap
        const trap = def.isTrap?.(target);
        if (target.chain && target.chain.length) {
          // boss: next word in the chain
          target.hp--;
          api.burst(target.x, target.y, def.accent, 14, 160);
          api.ring(target.x, target.y, def.accent, 80);
          api.shake(6);
          sfx.current.play("hit");
          target.word = target.chain.shift()!;
          target.typed = 0;
          s.score += 50;
          return;
        }
        target.dead = true;
        s.targetId = null;
        if (trap) {
          api.damage(1);
          api.float(target.x, target.y, "Ouch!", "#ff6b80", 22);
        } else {
          s.combo++;
          s.maxCombo = Math.max(s.maxCombo, s.combo);
          const mult = Math.min(4, 1 + Math.floor(s.combo / 8) * 0.5);
          const pts = Math.round([...target.word].length * 10 * mult);
          s.score += pts;
          s.kills++;
          s.waveKills++;
          s.charge = Math.min(1, s.charge + 0.06);
          api.float(target.x, target.y - 10, `+${pts}${mult > 1 ? ` ×${mult}` : ""}`, def.accent, 18);
          api.ring(target.x, target.y, def.accent, Math.max(36, target.r * 2));
          if (s.combo > 0 && s.combo % 10 === 0) {
            api.banner(`${s.combo} combo!`);
            sfx.current.play("combo", 1 + s.combo / 100);
          }
          sfx.current.play(scape.kill ?? "kill", 1 + Math.random() * 0.2);
          def.onKill(target, s, api);
        }
      }
    },
    [def, scape],
  );

  // ── loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    init();
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0;
    let last = performance.now();
    let frameAvg = 1 / 60;
    const onA11y = () => {
      const s = stateRef.current;
      if (!s) return;
      s.calm = prefersCalm();
      s.textScale = textScale();
    };
    window.addEventListener(A11Y_EVENT, onA11y);
    const resize = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.style.width = `${r.width}px`;
      c.style.height = `${r.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = stateRef.current;
      if (s) {
        s.w = r.width;
        s.h = r.height;
      }
      skinLive.current?.stage.resize(r.width, r.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapRef.current!);

    const step = (s: GameState, api: GameApi, rawDt: number) => {
      const o = optsRef.current;
      const slowF = s.slow > 0 ? 0.45 : 1;
      const dt = rawDt * slowF;
      s.t += rawDt;
      s.freeze = Math.max(0, s.freeze - rawDt);
      s.shield = Math.max(0, s.shield - rawDt);
      s.slow = Math.max(0, s.slow - rawDt);
      def.update?.(s, dt, api);

      // spawning
      s.g.spawnT = (s.g.spawnT as number) - dt;
      const alive = s.entities.filter((e) => !e.dead).length;
      // Never leave a fast typist waiting: an empty field gets its next word almost
      // at once, and a thin field (fewer than 2 targets from wave 2) fills twice as fast.
      if (!s.bossActive && s.t > 0.6) {
        if (alive === 0) s.g.spawnT = Math.min(s.g.spawnT as number, 0.15);
        else if (alive < Math.min(2, def.maxAlive(s)) && s.wave >= 2) s.g.spawnT = (s.g.spawnT as number) - dt;
      }
      if (!s.bossActive && (s.g.spawnT as number) <= 0 && alive < def.maxAlive(s) && s.waveKills + alive < s.waveGoal + 2) {
        def.spawnOne(s, api);
        const base = o.mode === "exam" && s.g.examSpawn ? (s.g.examSpawn as number) : def.spawnEvery(s) * s.spawnMul;
        s.g.spawnT = base * (0.75 + Math.random() * 0.5);
      }

      // movement
      if (s.freeze <= 0) {
        for (const e of s.entities) {
          if (e.dead) continue;
          if (def.move(e, s, dt * s.speedMul, api)) {
            e.dead = true;
            e.d.reached = true;
            if (s.targetId === e.id) s.targetId = null;
            if (def.onReach) def.onReach(e, s, api);
            else api.damage(e.chain ? 2 : 1);
            if (e.chain) s.bossActive = false;
          }
        }
      }
      for (const e of s.entities) {
        if (!e.dead) continue;
        const style: DeathStyle = def.deathStyle ? def.deathStyle(e) : e.d.reached ? "fade" : "pop";
        if (style !== "none") s.dying.push({ e, at: s.t, style, dir: e.x < s.playerX ? -1 : 1 });
      }
      s.entities = s.entities.filter((e) => !e.dead);
      s.dying = s.dying.filter((d) => s.t - d.at < DEATH_DUR[d.style]);

      // boss defeated?
      if (s.bossActive && !s.entities.some((e) => e.chain !== undefined)) {
        s.bossActive = false;
        s.score += 500;
        api.banner("Boss defeated!", "+500");
        api.confetti(s.w / 2, s.h * 0.4, 50);
        sfx.current.play("win");
      }

      // wave progression (story / endless)
      if (o.mode !== "exam" && !s.bossActive && s.waveKills >= s.waveGoal) {
        if (def.winWave && o.mode === "story" && s.wave >= def.winWave) return void finish(true);
        s.wave++;
        s.waveKills = 0;
        s.waveGoal = def.waveGoal(s.wave);
        s.speedMul *= 1.06;
        const line = def.waveLines?.[s.wave];
        api.banner(`Wave ${s.wave}`, line ? `${line.who}: ${line.text}` : undefined);
        if (def.bossEvery && s.wave % def.bossEvery === 0 && def.spawnBoss) {
          s.bossActive = true;
          sfx.current.play("boss");
          setTimeout(() => stateRef.current?.phase === "play" && def.spawnBoss!(stateRef.current, apiRef.current!), 1600);
        }
      }

      // exam session clock
      if (o.mode === "exam" && o.sessionSec && s.t >= o.sessionSec) return void finish(s.lives > 0);
      if (s.lives <= 0) return void finish(false);

      // throttle HUD updates to ~10/s
      s.g.hudT = ((s.g.hudT as number | undefined) ?? 0) - rawDt;
      if ((s.g.hudT as number) <= 0) {
        s.g.hudT = 0.1;
        const tgt = s.entities.find((e) => e.id === s.targetId);
        const mins = Math.max(1 / 60, s.t / 60);
        sfx.current.intensity(0.28 + Math.min(0.3, s.combo * 0.015) + Math.min(0.2, s.entities.length * 0.03) + (s.bossActive ? 0.4 : 0) + (s.lives <= 1 ? 0.2 : 0));
        setHud({
          score: s.score, lives: s.lives, maxLives: s.maxLives, combo: s.combo, wave: s.wave,
          wpm: Math.round(s.correctChars / 5 / mins), charge: s.charge, extra: def.hudExtra?.(s) ?? null,
          buffer: tgt ? tgt.word.slice(0, tgt.typed) : "",
          timeLeft: o.mode === "exam" && o.sessionSec ? Math.max(0, Math.ceil(o.sessionSec - s.t)) : null,
        });
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = stateRef.current!;
      const api = apiRef.current!;
      const realDt = Math.min(0.2, (now - last) / 1000);
      let dt = Math.min(0.05, realDt);
      last = now;
      if (pausedRef.current) dt = 0;
      s.dt = dt;
      if (s.phase === "play" && dt > 0) step(s, api, dt);
      else if (dt > 0 && s.phase !== "play") s.t += dt * 0.6; // ambient keeps living behind menus
      tickEffects(s, dt);
      // adaptive quality: sustained slow frames turn optional ambience off
      if (dt > 0) {
        frameAvg = frameAvg * 0.95 + dt * 0.05;
        if (!s.lowFx && frameAvg > 0.026 && s.t > 3) s.lowFx = true;
      }
      if (skinLive.current) drawSkin(skinLive.current, s, dt, realDt);
      drawScene(ctx, def, s, { overlay: !!skinLive.current });
    };
    raf = requestAnimationFrame(frame);

    const vis = () => {
      if (document.hidden && stateRef.current?.phase === "play") {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    document.addEventListener("visibilitychange", vis);
    const snd = sfx.current;
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener(A11Y_EVENT, onA11y);
      snd.dispose();
    };
  }, [def, init, finish, skinLive]);

  useEffect(() => void sfx.current.applyPrefs(), [prefs]);
  useEffect(() => sfx.current.pause(paused), [paused]);

  const beginPlay = () => {
    const s = stateRef.current!;
    s.t = 0; // the menu's ambient clock must not eat into exam time or WPM
    s.phase = "play";
    setPhase("play");
    startedAt.current = performance.now();
    trace.current = { ok: [], err: [], missed: {} };
    apiRef.current!.banner(optsRef.current.mode === "exam" ? `${optsRef.current.examName} — exam pace` : "Wave 1", optsRef.current.mode === "exam" ? `Keep up with ${optsRef.current.targetWpm} WPM` : undefined);
    sfx.current.playMusic(scape.mood);
    for (const [k, v] of scape.ambience) sfx.current.ambience(k, v);
    focusNoScroll(inputRef.current);
  };

  const restart = () => {
    setEnd(null);
    trace.current = { ok: [], err: [], missed: {} };
    init();
    setIntroStep(def.intro.length);
    pausedRef.current = false;
    setPaused(false);
    beginPlay();
  };

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    if (!pausedRef.current) focusNoScroll(inputRef.current);
  };

  const introLine = def.intro[introStep];

  return (
    <div ref={rootRef} className={`th-game${phase === "play" ? " is-playing" : ""}`} style={{ ["--g1" as string]: def.bg[0], ["--g2" as string]: def.bg[1], ["--gacc" as string]: def.accent }}>
      <div className="th-game-hud" aria-live="off">
        <span className="th-game-hud-item"><strong>{hud.score.toLocaleString("en-IN")}</strong> score</span>
        <span className="th-game-hud-item th-game-lives" aria-label={`${hud.lives} lives`}>
          {Array.from({ length: hud.maxLives }, (_, i) => <Heart key={i} size={16} fill={i < hud.lives ? "currentColor" : "none"} aria-hidden="true" />)}
        </span>
        <span className="th-game-hud-item"><strong>{hud.wpm}</strong> WPM</span>
        {hud.timeLeft != null ? <span className="th-game-hud-item"><strong>{hud.timeLeft}s</strong> left</span> : <span className="th-game-hud-item">Wave <strong>{hud.wave}</strong></span>}
        {hud.combo >= 3 && <span className="th-game-hud-item th-game-combo" key={hud.combo}>×{hud.combo}</span>}
        {def.special && (
          <span className={`th-game-hud-item th-game-charge${hud.charge >= 1 ? " is-ready" : ""}`} title={def.special.label}>
            <Zap size={14} aria-hidden="true" />
            <span className="th-game-meter" aria-hidden="true"><span style={{ width: `${Math.round(hud.charge * 100)}%` }} /></span>
            {hud.charge >= 1 ? `${def.special.label} ready — press Enter` : `${Math.round(hud.charge * 100)}%`}
          </span>
        )}
        {hud.extra && <span className="th-game-hud-item">{hud.extra}</span>}
        <span className="th-game-hud-actions">
          <ArcadeSettings />
          <FullscreenButton target={rootRef} />
          {phase === "play" && <button className="th-icon-btn" onClick={togglePause} aria-label={paused ? "Resume" : "Pause"}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>}
          <button className="th-icon-btn" onClick={onExit} aria-label="Quit game"><LogOut size={18} /></button>
        </span>
      </div>

      <div className="th-game-stage" ref={wrapRef} onMouseDown={(e) => { e.preventDefault(); focusNoScroll(inputRef.current); }}>
        <canvas key={skin.key} ref={canvas3dRef} className="th-game-canvas3d" aria-hidden="true" style={{ visibility: skin.status === "on" ? "visible" : "hidden" }} />
        <canvas ref={canvasRef} className="th-game-canvas" aria-label={`${title} game area`} role="img" />
        <input
          ref={inputRef}
          className="th-game-input"
          aria-label="Type the words on screen"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={(e) => {
            composing.current = false;
            for (const ch of e.currentTarget.value) typeChar(ch);
            e.currentTarget.value = "";
          }}
          onInput={(e) => {
            if (composing.current) return;
            const v = e.currentTarget.value;
            for (const ch of v) if (ch !== " ") typeChar(ch);
            e.currentTarget.value = "";
          }}
          onKeyDown={(e) => {
            const s = stateRef.current;
            if (e.key === "Escape" && s) {
              s.targetId = null;
              e.preventDefault();
            } else if (e.key === "Enter" && s && def.special && s.charge >= 1 && s.phase === "play") {
              s.charge = 0;
              def.special.use(s, apiRef.current!);
              e.preventDefault();
            }
          }}
        />
        {hud.buffer && phase === "play" && <div className={`th-game-buffer${stateRef.current?.hindi ? " th-hindi" : ""}`}>{hud.buffer}</div>}
        {phase === "play" && !focused && !paused && (
          <button className="th-game-veil" onClick={() => focusNoScroll(inputRef.current)}>Tap or click to keep typing</button>
        )}

        {phase === "intro" && (
          <div className="th-game-overlay">
            <div className="th-game-card">
              {introLine ? (
                <>
                  <div className="th-game-speaker-row">
                    <span className="th-game-portrait" style={{ background: introLine.color }} aria-hidden="true">{introLine.who[0]}</span>
                    <p className="th-game-speaker" style={{ color: introLine.color }}>{introLine.who}</p>
                    <span className="th-game-step">{introStep + 1}/{def.intro.length}</span>
                  </div>
                  <p className="th-game-line" key={introStep}>{introLine.text}</p>
                  <div className="th-game-card-actions">
                    <button className="th-btn th-btn-ghost" onClick={() => { setIntroStep(def.intro.length); beginPlay(); }}>Skip story</button>
                    <button className="th-btn th-btn-primary" autoFocus onClick={() => setIntroStep((i) => i + 1)}>Next</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="th-game-line">
                    {options.mode === "exam"
                      ? `Exam mode: ${options.examName}. Enemies arrive at ${options.targetWpm} WPM pace for ${options.sessionSec}s. Keep up with 90%+ accuracy to pass.`
                      : "Type the word on any target to lock on — finish it to clear it. Esc releases a target."}
                  </p>
                  <div className="th-game-card-actions">
                    {skin.status === "loading" && <span className="th-game-loading"><LoaderCircle size={16} className="th-spin" aria-hidden="true" /> Loading 3D scene… {Math.round(skin.progress * 100)}%</span>}
                    <button className="th-btn th-btn-primary th-btn-lg" autoFocus onClick={beginPlay}><Play size={18} aria-hidden="true" /> Start</button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {paused && phase === "play" && (
          <div className="th-game-overlay">
            <div className="th-game-card">
              <p className="th-game-line">Paused</p>
              <div className="th-game-card-actions">
                <button className="th-btn" onClick={onExit}>Quit</button>
                <button className="th-btn th-btn-primary" autoFocus onClick={togglePause}><Play size={18} aria-hidden="true" /> Resume</button>
              </div>
            </div>
          </div>
        )}

        {end && (
          <div className="th-game-overlay">
            <div className="th-game-card th-game-end">
              <h2>{end.passedExam === true ? "Exam pace cleared!" : end.passedExam === false ? "Not at exam pace yet" : end.won ? "Victory!" : "Game over"}</h2>
              {end.best && <p className="th-game-best">New personal best</p>}
              {modern && end.trace && end.trace.ok.length + end.trace.err.length > 0 ? (
                <ErrorBoundary label="Game summary">
                  <GameSummary end={end} target={options.mode === "exam" ? options.targetWpm : undefined} />
                </ErrorBoundary>
              ) : null}
              <dl className="th-game-stats">
                <div><dt>Score</dt><dd>{end.score.toLocaleString("en-IN")}</dd></div>
                <div><dt>Speed</dt><dd>{end.wpm} WPM</dd></div>
                <div><dt>Accuracy</dt><dd>{end.accuracy}%</dd></div>
                <div><dt>Cleared</dt><dd>{end.kills}</dd></div>
                <div><dt>Best combo</dt><dd>{end.maxCombo}</dd></div>
                <div><dt>{options.mode === "exam" ? "Time" : "Wave"}</dt><dd>{options.mode === "exam" ? `${end.seconds}s` : end.wave}</dd></div>
              </dl>
              <div className="th-game-card-actions">
                <button className="th-btn th-btn-lg" onClick={onExit}>Choose another game</button>
                <button className="th-btn th-btn-primary th-btn-lg" autoFocus onClick={restart}><RotateCcw size={18} aria-hidden="true" /> Play again</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function wrapLines(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (c.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
