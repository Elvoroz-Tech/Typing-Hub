import type { GameDef, GameState, Entity, GameApi } from "../core/types";
import {
  TAU, approach, sizeK, bulbString, cached, cloudSprite, darken, drawClouds, drawMotes, drawPerson, drawStars, flame, glow, groundShadow, hash, lerp, lighten,
  lightCone, makeStars, mem, reticle, ridgeLayer, rgba, roundRectPath, skylineLayer, vgrad, SKIN, type Look, type Star,
} from "../core/art";

// ── shared helpers ───────────────────────────────────────────────────────
interface Beam { x0: number; y0: number; x1: number; y1: number; t: number; color: string }
const beams = (s: GameState) => mem<Beam[]>(s, "beams", () => []);
function fireBeam(s: GameState, e: Entity, color: string, from?: { x: number; y: number }) {
  const b = beams(s);
  b.push({ x0: from?.x ?? s.playerX, y0: from?.y ?? s.playerY - 20, x1: e.x, y1: e.y, t: s.t, color });
  if (b.length > 8) b.shift();
}
function drawBeams(c: CanvasRenderingContext2D, s: GameState, width = 3) {
  const list = beams(s);
  for (const b of list) {
    const age = s.t - b.t;
    if (age > 0.14) continue;
    const a = 1 - age / 0.14;
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = rgba(b.color, 0.35 * a);
    c.lineWidth = width * 3.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(b.x0, b.y0);
    c.lineTo(b.x1, b.y1);
    c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
    c.lineWidth = width * 0.8;
    c.stroke();
    c.globalCompositeOperation = "source-over";
    glow(c, b.x1, b.y1, 22, b.color, a);
  }
}
const stars = (s: GameState, n: number, seed = 1) => mem<Star[]>(s, `stars${n}:${seed}`, () => makeStars(n, seed));

const maybePower = (s: GameState, api: GameApi, x: number, y: number, vy: number) => {
  if (Math.random() < 0.08 + s.wave * 0.004) {
    const kinds = ["freeze", "shield", "bomb", "slow"] as const;
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    api.spawn({ kind: "power", word: k, x, y, vy: vy * 0.7, r: 14, d: { power: true, p: k } });
  }
};
export function applyPower(s: GameState, api: GameApi, p: string) {
  api.sfx.play("power");
  api.ring(s.playerX, s.playerY, "#7fe7ff", 120);
  if (p === "freeze") { s.freeze = 3; api.banner("Freeze!", "Everything stops for 3 seconds"); }
  if (p === "shield") { s.shield = 12; api.banner("Shield up", "Blocks the next hit"); }
  if (p === "slow") { s.slow = 5; api.banner("Slow motion", "5 seconds of calm"); }
  if (p === "bomb") {
    let n = 0;
    for (const e of s.entities) if (!e.chain && !e.d.power && !e.dead) { e.dead = true; n++; api.burst(e.x, e.y, "#ffb347", 14); }
    s.kills += n; s.waveKills += n; s.score += n * 40;
    api.shake(16);
    api.ring(s.w / 2, s.h / 2, "#ffb347", Math.max(s.w, s.h) * 0.6);
    api.banner("Boom!", `${n} cleared`);
  }
}

/** Power-up crystal: spinning gem with an icon for its effect. */
function drawPowerCore(c: CanvasRenderingContext2D, x: number, y: number, kind: string, t: number) {
  const col = kind === "freeze" ? "#8fe3ff" : kind === "shield" ? "#7fffd4" : kind === "bomb" ? "#ffb347" : "#c9a7ff";
  glow(c, x, y, 34 + Math.sin(t * 5) * 4, col, 0.7);
  c.save();
  c.translate(x, y + Math.sin(t * 3) * 3);
  const sx = Math.cos(t * 2.4);
  c.scale(0.55 + Math.abs(sx) * 0.45, 1);
  c.fillStyle = vgrad(c, -14, 14, [[0, lighten(col, 0.6)], [0.5, col], [1, darken(col, 0.35)]]);
  c.beginPath();
  c.moveTo(0, -15);
  c.lineTo(11, -3);
  c.lineTo(0, 15);
  c.lineTo(-11, -3);
  c.closePath();
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.55)";
  c.beginPath();
  c.moveTo(0, -15);
  c.lineTo(5, -3);
  c.lineTo(0, 0);
  c.lineTo(-5, -3);
  c.fill();
  c.restore();
  // icon
  c.strokeStyle = "#0b1022";
  c.fillStyle = "#0b1022";
  c.lineWidth = 1.6;
  c.beginPath();
  if (kind === "freeze") for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; c.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); }
  else if (kind === "shield") { c.arc(x, y + 1, 5, Math.PI * 1.1, Math.PI * 1.9); c.lineTo(x, y + 6); c.closePath(); }
  else if (kind === "bomb") { c.arc(x, y + 1, 4, 0, TAU); }
  else { c.moveTo(x - 4, y - 5); c.lineTo(x + 4, y - 5); c.lineTo(x - 4, y + 5); c.lineTo(x + 4, y + 5); c.closePath(); }
  c.stroke();
}

// ── 1. WORD INVASION ─────────────────────────────────────────────────────
function drawSaucer(c: CanvasRenderingContext2D, e: Entity, t: number, base: string, scale: number) {
  c.save();
  c.translate(e.x, e.y);
  c.rotate(Math.sin(t * 2 + e.id) * 0.12);
  c.scale(scale, scale);
  glow(c, 0, 10, 26, base, 0.45);
  // underside light
  c.fillStyle = rgba(base, 0.35);
  c.beginPath();
  c.ellipse(0, 6, 14, 5, 0, 0, TAU);
  c.fill();
  // hull
  c.fillStyle = vgrad(c, -6, 8, [[0, lighten(base, 0.45)], [0.5, base], [1, darken(base, 0.45)]]);
  c.beginPath();
  c.ellipse(0, 0, 22, 8, 0, 0, TAU);
  c.fill();
  c.strokeStyle = darken(base, 0.5);
  c.lineWidth = 1;
  c.beginPath();
  c.ellipse(0, 1, 22, 6, 0, 0, Math.PI);
  c.stroke();
  // dome
  c.fillStyle = "rgba(170,230,255,0.75)";
  c.beginPath();
  c.ellipse(0, -4, 10, 9, 0, Math.PI, TAU);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.7)";
  c.beginPath();
  c.ellipse(-4, -8, 3, 2, -0.5, 0, TAU);
  c.fill();
  // alien pilot silhouette
  c.fillStyle = "rgba(40,80,60,0.7)";
  c.beginPath();
  c.arc(0, -6, 3.5, 0, TAU);
  c.fill();
  // chasing rim lights
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI + t * 4;
    const lx = Math.cos(a) * 18;
    const on = Math.sin(a) > 0;
    c.fillStyle = on ? "#fff59d" : darken(base, 0.3);
    c.beginPath();
    c.arc(lx, 2, 1.8, 0, TAU);
    c.fill();
  }
  c.restore();
}

function drawDiver(c: CanvasRenderingContext2D, e: Entity, s: GameState) {
  const bank = Math.cos(s.t * 2.2 + (e.d.phase as number)) * 0.5;
  c.save();
  c.translate(e.x, e.y);
  c.rotate(bank * 0.5);
  // engine trail (it dives downward, so the trail points up)
  glow(c, 0, -18, 16, "#ffb347", 0.8);
  c.fillStyle = vgrad(c, -40, -10, [[0, "rgba(255,180,70,0)"], [1, "rgba(255,200,100,0.6)"]]);
  c.beginPath();
  c.moveTo(-4, -12);
  c.lineTo(0, -40 - Math.sin(s.t * 30) * 5);
  c.lineTo(4, -12);
  c.fill();
  // wings flap
  const flap = s.calm ? 1 : 0.6 + Math.abs(Math.sin(s.t * 18 + e.id)) * 0.4;
  c.fillStyle = "rgba(255,240,180,0.55)";
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, flap);
    c.beginPath();
    c.ellipse(10, -6, 12, 5, -0.5, 0, TAU);
    c.fill();
    c.restore();
  }
  // body
  c.fillStyle = vgrad(c, -14, 16, [[0, "#fff0a8"], [0.5, "#ffcf5c"], [1, "#d9822b"]]);
  c.beginPath();
  c.moveTo(0, 18);
  c.quadraticCurveTo(10, 0, 6, -12);
  c.quadraticCurveTo(0, -16, -6, -12);
  c.quadraticCurveTo(-10, 0, 0, 18);
  c.fill();
  c.strokeStyle = "rgba(120,60,10,0.6)";
  c.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-6 + i, -4 + i * 5);
    c.lineTo(6 - i, -4 + i * 5);
    c.stroke();
  }
  // eyes
  c.fillStyle = "#ff3d5a";
  c.beginPath();
  c.arc(-3, 8, 1.8, 0, TAU);
  c.arc(3, 8, 1.8, 0, TAU);
  c.fill();
  c.restore();
}

function drawCruiser(c: CanvasRenderingContext2D, e: Entity, s: GameState) {
  c.save();
  c.translate(e.x, e.y);
  c.rotate(Math.sin(s.t * 1.3 + e.id) * 0.05);
  // engines (top, since it flies down)
  for (const ex of [-12, 12]) {
    const fl = s.calm ? 1 : 0.8 + Math.random() * 0.4;
    glow(c, ex, -24, 14 * fl, "#ff6fb1", 0.9);
    c.fillStyle = "rgba(255,170,220,0.7)";
    c.beginPath();
    c.moveTo(ex - 4, -18);
    c.lineTo(ex, -30 - 8 * fl);
    c.lineTo(ex + 4, -18);
    c.fill();
  }
  // hull
  c.fillStyle = vgrad(c, -20, 26, [[0, "#ffb3d4"], [0.45, "#ff5fa2"], [1, "#8f1f58"]]);
  c.beginPath();
  c.moveTo(0, 28);
  c.lineTo(16, 10);
  c.lineTo(26, -6);
  c.lineTo(16, -20);
  c.lineTo(-16, -20);
  c.lineTo(-26, -6);
  c.lineTo(-16, 10);
  c.closePath();
  c.fill();
  // plating
  c.strokeStyle = "rgba(70,10,40,0.55)";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-16, -6); c.lineTo(16, -6);
  c.moveTo(-10, 8); c.lineTo(10, 8);
  c.moveTo(0, -20); c.lineTo(0, 28);
  c.stroke();
  // cockpit
  c.fillStyle = "#2a0d24";
  c.beginPath();
  c.ellipse(0, 12, 6, 8, 0, 0, TAU);
  c.fill();
  c.fillStyle = "rgba(255,150,210,0.8)";
  c.beginPath();
  c.ellipse(-2, 9, 2, 3, 0, 0, TAU);
  c.fill();
  // blinking nav lights
  const blink = Math.sin(s.t * 6 + e.id) > 0.3;
  for (const [lx, col] of [[-24, "#ff3d3d"], [24, "#4dff88"]] as const) {
    if (blink) glow(c, lx, -6, 8, col, 0.9);
    c.fillStyle = col;
    c.fillRect(lx - 1.5, -7.5, 3, 3);
  }
  c.restore();
}

function drawMothership(c: CanvasRenderingContext2D, e: Entity, s: GameState) {
  const t = s.t;
  c.save();
  c.translate(e.x, e.y);
  // tractor beam
  lightCone(c, 0, 26, s.h - e.y, 110, "#ff5c8a", 0.12 + 0.06 * Math.sin(t * 3));
  glow(c, 0, 6, 120, "#7d3cff", 0.35);
  // lower tier
  c.fillStyle = vgrad(c, -10, 34, [[0, "#5a63b8"], [1, "#1a1d4d"]]);
  c.beginPath();
  c.ellipse(0, 12, 112, 26, 0, 0, TAU);
  c.fill();
  // light ring
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const lx = Math.cos(a) * 100;
    const ly = 14 + Math.sin(a) * 20;
    if (Math.sin(a) < -0.1) continue;
    const on = (Math.floor(t * 8) + i) % 4 === 0;
    c.fillStyle = on ? "#fff59d" : "#ff8fb1";
    if (on) glow(c, lx, ly, 10, "#fff59d", 0.9);
    c.beginPath();
    c.arc(lx, ly, 3, 0, TAU);
    c.fill();
  }
  // upper tier
  c.fillStyle = vgrad(c, -34, 6, [[0, "#c3c9ff"], [1, "#3b4290"]]);
  c.beginPath();
  c.ellipse(0, -2, 70, 22, 0, Math.PI, TAU);
  c.lineTo(70, 2);
  c.lineTo(-70, 2);
  c.fill();
  // core
  const pulse = 18 + Math.sin(t * 4) * 4;
  glow(c, 0, -14, pulse * 3, "#ff5c8a", 0.9);
  c.fillStyle = vgrad(c, -32, 4, [[0, "#ffd1e0"], [1, "#ff2d6f"]]);
  c.beginPath();
  c.arc(0, -14, pulse, Math.PI, TAU);
  c.fill();
  // hull damage pips
  const left = (e.chain?.length ?? 0) + 1;
  for (let i = 0; i < e.hp; i++) {
    c.fillStyle = i < left ? "#ff5c8a" : "rgba(255,255,255,0.2)";
    c.fillRect(-e.hp * 7 + i * 14, 34, 10, 4);
  }
  c.restore();
}

export const wordInvasion: GameDef = {
  slug: "word-invasion",
  bg: ["#0a0d26", "#1b1f4b"],
  accent: "#7d8cff",
  lives: 4,
  vignette: 0.55,
  intro: [
    { who: "Captain Meera", color: "#7d8cff", text: "Control, this is Orbital Cannon Seven. The Glyph Armada just dropped out of hyperspace above Delhi." },
    { who: "Control", color: "#9fe7ff", text: "Their ships are shielded by words, Captain. The cannon only locks when you type the word painted on the hull." },
    { who: "Captain Meera", color: "#7d8cff", text: "Then I type fast and I type clean. Watch for glowing power crystals — freeze, shield, slow and bomb." },
    { who: "Control", color: "#9fe7ff", text: "Every fifth wave the mothership comes in. Crack its core sentence before it reaches the atmosphere. Good luck." },
  ],
  waveLines: { 3: { who: "Control", color: "#9fe7ff", text: "Divers incoming — they swerve as they fall." }, 5: { who: "Captain Meera", color: "#7d8cff", text: "Mothership on the scope. Here it comes!" }, 8: { who: "Control", color: "#9fe7ff", text: "They're sending splitters now. Stay sharp." } },
  winWave: 10,
  bossEvery: 5,
  waveGoal: (w) => 8 + w * 3,
  spawnEvery: (s) => Math.max(0.55, 2.1 - s.wave * 0.13),
  maxAlive: (s) => Math.min(9, 3 + s.wave),
  setup: (s) => { s.playerX = s.w / 2; s.playerY = s.h - 50; },
  spawnOne: (s, api) => {
    const diver = s.wave >= 3 && Math.random() < 0.35;
    const long = Math.random() < 0.25;
    api.spawn({ kind: diver ? "diver" : long ? "cruiser" : "drone", minLen: long ? 6 : 3, maxLen: long ? 10 : 6, x: api.rand(60, s.w - 60), y: -30, vy: (diver ? 48 : long ? 26 : 36) + s.wave * 2.4, r: long ? 24 : 16, d: { phase: Math.random() * TAU, hue: Math.floor(Math.random() * 3) } });
  },
  spawnBoss: (s, api) => {
    const chain = api.sentence(4 + Math.floor(s.wave / 5));
    api.spawn({ kind: "boss", word: chain.shift()!, chain, x: s.w / 2, y: -60, vy: 9, r: 60, hp: chain.length + 1 });
  },
  move: (e, s, dt) => {
    e.y += e.vy * dt;
    if (e.kind === "diver") e.x += Math.sin(s.t * 2.2 + (e.d.phase as number)) * 70 * dt;
    if (e.kind === "boss") e.x = s.w / 2 + Math.sin(s.t * 0.6) * (s.w * 0.25);
    e.x = Math.max(30, Math.min(s.w - 30, e.x));
    return e.y > s.h - 70;
  },
  deathStyle: (e) => (e.d.reached ? "fade" : "burst"),
  onType: (e, s, api) => {
    fireBeam(s, e, "#9fe7ff", { x: s.playerX + Math.cos((s.g.aim as number) ?? -Math.PI / 2) * 34, y: s.playerY - 8 + Math.sin((s.g.aim as number) ?? -Math.PI / 2) * 34 });
    api.sparks(e.x, e.y, "#bfefff", 4, 180);
  },
  onKill: (e, s, api) => {
    if (e.d.power) return applyPower(s, api, e.d.p as string);
    const col = e.kind === "cruiser" ? "#ff9ec7" : e.kind === "diver" ? "#ffcf5c" : "#9fb0ff";
    api.burst(e.x, e.y, col, e.kind === "cruiser" ? 30 : 20);
    api.sparks(e.x, e.y, "#ffffff", 8);
    api.puff(e.x, e.y, "#6b6f9e", 3);
    if (s.wave >= 8 && e.kind === "cruiser") for (const dx of [-30, 30]) api.spawn({ kind: "drone", minLen: 2, maxLen: 4, x: e.x + dx, y: e.y, vy: e.vy * 1.3, r: 12, d: { phase: 0, hue: 2 } });
    maybePower(s, api, e.x, e.y, e.vy);
  },
  update: (s, dt) => {
    s.playerX = s.w / 2;
    s.playerY = s.h - 46;
    const tgt = s.entities.find((e) => e.id === s.targetId);
    const want = tgt ? Math.atan2(tgt.y - (s.playerY - 8), tgt.x - s.playerX) : -Math.PI / 2;
    s.g.aim = approach((s.g.aim as number) ?? -Math.PI / 2, Math.max(-Math.PI + 0.2, Math.min(-0.2, want)), 14, dt);
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h, [[0, "#03051a"], [0.6, "#121541"], [1, "#2a1d57"]]);
    c.fillRect(0, 0, w, h);
    // nebula
    const neb = cached("inv-neb", w, h, (g, W, H) => {
      for (const [x, y, r, col] of [[0.2, 0.3, 0.45, "#5b2fa8"], [0.75, 0.5, 0.4, "#1d6f8f"], [0.5, 0.15, 0.3, "#a83279"]] as const) {
        const rg = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, Math.max(W, H) * r);
        rg.addColorStop(0, rgba(col, 0.28));
        rg.addColorStop(1, rgba(col, 0));
        g.fillStyle = rg;
        g.fillRect(0, 0, W, H);
      }
    });
    c.drawImage(neb, Math.sin(t * 0.05) * 20, 0, w, h);
    drawStars(c, stars(s, 140, 3), w, h, t, 18, s.calm);
    // ringed planet
    const pr = Math.min(w, h) * 0.11;
    const planet = cached(`inv-planet`, pr * 4, pr * 3, (g, W, H) => {
      const cx = W / 2, cy = H / 2;
      g.strokeStyle = "rgba(220,190,255,0.35)";
      g.lineWidth = pr * 0.12;
      g.beginPath();
      g.ellipse(cx, cy, pr * 1.8, pr * 0.45, -0.3, Math.PI, TAU);
      g.stroke();
      const rg = g.createRadialGradient(cx - pr * 0.4, cy - pr * 0.4, pr * 0.1, cx, cy, pr);
      rg.addColorStop(0, "#f5c8ff");
      rg.addColorStop(0.5, "#9a5fd6");
      rg.addColorStop(1, "#2d1450");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, pr, 0, TAU);
      g.fill();
      g.save();
      g.clip();
      g.globalAlpha = 0.25;
      for (let i = -3; i <= 3; i++) {
        g.fillStyle = i % 2 ? "#ffffff" : "#3b1a63";
        g.fillRect(cx - pr, cy + i * pr * 0.25, pr * 2, pr * 0.1);
      }
      g.restore();
      g.strokeStyle = "rgba(230,200,255,0.55)";
      g.beginPath();
      g.ellipse(cx, cy, pr * 1.8, pr * 0.45, -0.3, 0, Math.PI);
      g.stroke();
    });
    glow(c, w * 0.82, h * 0.2, pr * 1.8, "#9a5fd6", 0.35);
    c.drawImage(planet, w * 0.82 - pr * 2, h * 0.2 - pr * 1.5 + Math.sin(t * 0.3) * 3, pr * 4, pr * 3);
    // shooting star every few seconds
    if (!s.calm) {
      const cyc = t % 7;
      if (cyc < 0.7) {
        const sx = hash(Math.floor(t / 7)) * w;
        const p = cyc / 0.7;
        const x = sx + p * 260;
        const y = 40 + p * 120;
        c.strokeStyle = `rgba(255,255,255,${1 - p})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 60, y - 28);
        c.stroke();
      }
    }
    // Earth's limb and the city below
    const limbY = h - 34;
    c.fillStyle = vgrad(c, limbY - 80, h, [[0, "rgba(80,150,255,0)"], [0.7, "rgba(90,170,255,0.35)"], [1, "rgba(150,220,255,0.6)"]]);
    c.fillRect(0, limbY - 80, w, h);
    const city = skylineLayer("inv-city", w, 70, { color: "#0c1030", window: "#ffd27a", seed: 11, minH: 0.25, maxH: 0.85, litRatio: 0.3, domes: true });
    c.drawImage(city, 0, h - 70, w, 70);
    // city glow flicker
    if (!s.lowFx) glow(c, w / 2, h, w * 0.4, "#ffb35c", 0.12 + 0.03 * Math.sin(t * 2));
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    e.d.lh = (e.kind === "boss" ? 50 : e.r + 8) * k + 10;
    c.save();
    c.translate(e.x, e.y);
    c.scale(k, k);
    c.translate(-e.x, -e.y);
    if (e.kind === "power") drawPowerCore(c, e.x, e.y, e.d.p as string, s.t);
    else if (e.kind === "boss") drawMothership(c, e, s);
    else if (e.kind === "cruiser") drawCruiser(c, e, s);
    else if (e.kind === "diver") drawDiver(c, e, s);
    else drawSaucer(c, e, s.t, ["#8fa0ff", "#6fd3ff", "#b78cff"][(e.d.hue as number) || 0], e.r / 14);
    c.restore();
    if (tgt) reticle(c, e.x, e.y, (e.r + 12) * k, s.t, "#f2a93b", s.calm);
  },
  drawPlayer: (c, s) => {
    const { playerX: x, playerY: y, t } = s;
    const k = sizeK(s);
    c.save();
    c.translate(x, y + 30);
    c.scale(k, k);
    c.translate(-x, -(y + 30));
    drawTurret(c, s, x, y, t);
    c.restore();
  },
  drawFx: (c, s) => drawBeams(c, s, 3),
  labelOffset: (e) => ({ x: 0, y: -((e.d.lh as number) || e.r + 18) }),
};

function drawTurret(c: CanvasRenderingContext2D, s: GameState, x: number, y: number, t: number) {
    const aim = (s.g.aim as number) ?? -Math.PI / 2;
    const since = t - s.shotAt;
    const recoil = since < 0.09 ? (1 - since / 0.09) * 5 : 0;
    // platform
    c.fillStyle = vgrad(c, y + 4, y + 30, [[0, "#3b4590"], [1, "#151a3d"]]);
    roundRectPath(c, x - 58, y + 6, 116, 26, 8);
    c.fill();
    for (let i = 0; i < 6; i++) {
      const on = (Math.floor(t * 3) + i) % 6 === 0;
      c.fillStyle = on ? "#7fe7ff" : "#2c356f";
      c.fillRect(x - 48 + i * 18, y + 22, 10, 3);
    }
    // Captain Meera in her seat
    drawPerson(c, x - 46, y + 8, 40, { skin: SKIN.wheat, hair: "#1d1430", hairStyle: "bun", top: "#3146c9", bottom: "#1b2257", hat: "#3146c9", scarf: "#f2a93b" }, { t, arms: "rest", mood: s.lives <= 1 ? "scared" : since < 0.3 ? "focused" : "neutral", calm: s.calm, seed: 2 });
    // barrel
    c.save();
    c.translate(x, y - 8);
    c.rotate(aim);
    c.fillStyle = vgrad(c, -7, 7, [[0, "#e6ebff"], [1, "#7b86c9"]]);
    roundRectPath(c, -recoil, -6, 40, 12, 4);
    c.fill();
    c.fillStyle = "#3146c9";
    c.fillRect(26 - recoil, -7, 6, 14);
    if (since < 0.06) {
      glow(c, 44 - recoil, 0, 26, "#9fe7ff", 1);
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(40, -5);
      c.lineTo(58, 0);
      c.lineTo(40, 5);
      c.fill();
    }
    c.restore();
    // dome
    c.fillStyle = vgrad(c, y - 28, y + 6, [[0, "#cfd6ff"], [1, "#5260b8"]]);
    c.beginPath();
    c.arc(x, y + 6, 24, Math.PI, TAU);
    c.fill();
    glow(c, x, y - 6, 8, "#7fe7ff", 0.6 + 0.3 * Math.sin(t * 4));
    if (s.shield > 0) {
      const a = 0.35 + 0.2 * Math.sin(t * 6);
      c.strokeStyle = `rgba(127,231,255,${a + 0.3})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 64, Math.PI, TAU);
      c.stroke();
      glow(c, x, y - 30, 70, "#7fe7ff", a * 0.5);
    }
}

// ── 2. NIGHT SHIFT: ZOMBIE SURVIVAL ─────────────────────────────────────
const ZOMBIE_TOPS = ["#6d8fb3", "#b38a6d", "#8f7fb0", "#7a9b77", "#c2b280", "#a35d5d"];
function zombieLook(e: Entity): Look {
  const i = e.id % ZOMBIE_TOPS.length;
  const brute = e.kind === "brute";
  const boss = e.kind === "boss";
  return {
    skin: [SKIN.wheat, SKIN.tan, SKIN.brown][e.id % 3],
    hair: ["#2b2b2b", "#4a3b2a", "#777777"][e.id % 3],
    hairStyle: boss ? "bald" : brute ? "bald" : (["short", "spiky", "long", "short"] as const)[e.id % 4],
    top: boss ? "#e9e2cf" : brute ? "#5a4a3a" : ZOMBIE_TOPS[i],
    bottom: boss ? "#3a3a48" : ["#3a3f55", "#4a3b2a", "#2f3a2f"][e.id % 3],
    build: boss ? 1.6 : brute ? 1.5 : e.kind === "runner" ? 0.9 : 1,
    zombie: true,
    glasses: boss,
    eye: e.kind === "runner" ? "#ffe14d" : "#ff4d3d",
  };
}
const zGround = (s: GameState) => s.h - 62;
const zHorizon = (s: GameState) => s.h - 62 - Math.min(170, s.h * 0.35);
/** Depth scale: zombies further up the street look smaller. */
const zDepth = (s: GameState, y: number) => 0.72 + 0.28 * ((y - zHorizon(s)) / Math.max(1, zGround(s) - zHorizon(s)));
function zHeight(s: GameState, e: Entity) {
  const base = Math.min(110, s.h * 0.2);
  const k = e.kind === "boss" ? 1.6 : e.kind === "brute" ? 1.3 : e.kind === "runner" ? 0.9 : 1;
  return base * k * zDepth(s, e.y);
}

export const zombieSurvival: GameDef = {
  slug: "zombie-survival",
  bg: ["#0b140e", "#14261a"],
  accent: "#7ddc7a",
  lives: 5,
  vignette: 0.65,
  intro: [
    { who: "Raju", color: "#ffd36b", text: "11:47 p.m., District Record Room. I was only supposed to stamp forty files tonight." },
    { who: "Radio", color: "#7ddc7a", text: "…all staff, the files in Basement B were cursed. Anyone who touched them is… walking. Stay inside." },
    { who: "Raju", color: "#ffd36b", text: "Fine. My typewriter fires one round per word. Short words for the fast ones, long words blast the big ones." },
    { who: "Raju", color: "#ffd36b", text: "And if the Clerk-Zombie comes for me… I retype his file exactly. No mistakes." },
  ],
  waveLines: { 2: { who: "Raju", color: "#ffd36b", text: "Runners! The quick little ones — short words." }, 4: { who: "Radio", color: "#7ddc7a", text: "Brutes sighted. They take two words to drop." }, 5: { who: "Raju", color: "#ffd36b", text: "Is that… the Clerk-Zombie? Carrying a file the size of a door?" } },
  winWave: 10,
  bossEvery: 5,
  waveGoal: (w) => 7 + w * 3,
  spawnEvery: (s) => Math.max(0.6, 2.3 - s.wave * 0.14),
  maxAlive: (s) => Math.min(8, 3 + s.wave),
  setup: (s) => { s.g.barricade = 1; },
  spawnOne: (s, api) => {
    const r = Math.random();
    const kind = s.wave >= 4 && r < 0.18 ? "brute" : s.wave >= 2 && r < 0.45 ? "runner" : "shambler";
    api.spawn({
      kind,
      minLen: kind === "runner" ? 2 : kind === "brute" ? 6 : 4,
      maxLen: kind === "runner" ? 4 : kind === "brute" ? 10 : 7,
      x: s.w + 40,
      y: zGround(s) - api.rand(0, zGround(s) - zHorizon(s)),
      vx: -(kind === "runner" ? 70 : kind === "brute" ? 22 : 34) - s.wave * 2.2,
      r: kind === "brute" ? 26 : 18,
      hp: kind === "brute" ? 2 : 1,
      d: { bob: Math.random() * TAU },
    });
  },
  spawnBoss: (s, api) => {
    const chain = api.sentence(5 + Math.floor(s.wave / 5));
    api.spawn({ kind: "boss", word: chain.shift()!, chain, x: s.w + 60, y: zGround(s) - 10, vx: -10, r: 46, hp: chain.length + 1 });
  },
  danger: (e) => -e.x,
  move: (e, s, dt) => {
    e.x += e.vx * dt;
    return e.x < 140;
  },
  spawnFx: false,
  deathStyle: (e) => (e.d.power ? "pop" : e.d.reached ? "fade" : "fall"),
  onType: (e, s, api) => {
    fireBeam(s, e, "#ffe27a", { x: s.playerX + 30, y: s.playerY - 6 });
    api.sparks(e.x, e.y - zHeight(s, e) * 0.6, "#ffe27a", 3, 140);
  },
  onKill: (e, s, api) => {
    const hy = e.y - zHeight(s, e) * 0.55;
    if (e.d.power) return applyPower(s, api, e.d.p as string);
    if (e.kind === "brute" && e.hp > 1) {
      // brute survives one word: respawn with a new word in place
      api.spawn({ kind: "brute", word: api.word(5, 9), x: e.x + 20, y: e.y, vx: e.vx, r: e.r, hp: 1, d: { hurt: 1, noFx: true } });
      api.burst(e.x, hy, "#4f8a3c", 10);
      return;
    }
    api.burst(e.x, hy, "#6fbf55", 22, 200, 300);
    api.puff(e.x, e.y - 6, "#6b7f63", 5);
    if (Math.random() < 0.07) {
      const p = ["shield", "freeze", "bomb", "slow"][Math.floor(Math.random() * 4)];
      api.spawn({ kind: "power", word: p, x: e.x, y: e.y - 50, vx: -15, r: 12, d: { power: true, p } });
    }
  },
  update: (s) => { s.playerX = 78; s.playerY = zGround(s) - 30; },
  hudExtra: () => null,
  drawBg: (c, s) => {
    const { w, h, t } = s;
    const gy = zGround(s);
    c.fillStyle = vgrad(c, 0, h, [[0, "#060a16"], [0.55, "#14202c"], [1, "#1b2a24"]]);
    c.fillRect(0, 0, w, h);
    drawStars(c, stars(s, 60, 5), w, h * 0.5, t, 0, s.calm);
    // moon with halo and craters
    const mx = w * 0.8, my = h * 0.17, mr = Math.min(42, h * 0.07);
    glow(c, mx, my, mr * 5, "#c8e6c9", 0.35);
    const moon = cached("z-moon", mr * 2, mr * 2, (g, W) => {
      const r = W / 2;
      const rg = g.createRadialGradient(r * 0.7, r * 0.7, 0, r, r, r);
      rg.addColorStop(0, "#fbffe8");
      rg.addColorStop(1, "#c9d6a8");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(r, r, r, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(120,140,100,0.25)";
      for (const [cx, cy, cr] of [[0.6, 0.4, 0.16], [0.35, 0.65, 0.12], [0.7, 0.72, 0.09], [0.4, 0.3, 0.07]]) {
        g.beginPath();
        g.arc(cx * W, cy * W, cr * W, 0, TAU);
        g.fill();
      }
    });
    c.drawImage(moon, mx - mr, my - mr, mr * 2, mr * 2);
    drawClouds(c, w, t, { count: 4, y0: h * 0.06, y1: h * 0.26, speed: 9, size: Math.max(160, w * 0.22), color: "#1a2532", shade: "#121a24", alpha: 0.85, seed: 21 });
    // bats crossing the moon
    if (!s.calm) {
      for (let i = 0; i < 3; i++) {
        const p = ((t * 0.08 + i * 0.33) % 1);
        const bx = lerp(w * 1.05, w * 0.4, p);
        const by = my + Math.sin(p * 9 + i) * 26 - 20 + i * 14;
        const flap = Math.sin(t * 16 + i * 2) * 5;
        c.strokeStyle = "#05070c";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(bx - 8, by - flap);
        c.quadraticCurveTo(bx - 4, by - 2, bx, by);
        c.quadraticCurveTo(bx + 4, by - 2, bx + 8, by - flap);
        c.stroke();
      }
    }
    // far skyline
    const sky = skylineLayer("z-far", w, h * 0.32, { color: "#0d1820", window: "#c9d36b", seed: 7, minH: 0.35, maxH: 0.95, litRatio: 0.08, antenna: true });
    c.drawImage(sky, 0, zHorizon(s) - h * 0.32 + 6, w, h * 0.32);
    // street
    c.fillStyle = vgrad(c, zHorizon(s), h, [[0, "#1a2422"], [1, "#0d1412"]]);
    c.fillRect(0, zHorizon(s), w, h - zHorizon(s));
    c.strokeStyle = "rgba(200,200,150,0.12)";
    c.lineWidth = 3;
    c.setLineDash([26, 22]);
    c.beginPath();
    c.moveTo(0, (zHorizon(s) + gy) / 2);
    c.lineTo(w, (zHorizon(s) + gy) / 2);
    c.stroke();
    c.setLineDash([]);
    // street lamp with flicker
    const lx = w * 0.56;
    const flick = s.calm ? 1 : (Math.sin(t * 23) > -0.92 ? 1 : 0.3) * (0.85 + 0.15 * Math.sin(t * 3));
    lightCone(c, lx + 22, zHorizon(s) - 64, gy - zHorizon(s) + 70, 90, "#e8f5a5", 0.16 * flick);
    c.fillStyle = "#0a0f0f";
    c.fillRect(lx - 2, zHorizon(s) - 70, 4, gy - zHorizon(s) + 70);
    c.fillRect(lx - 2, zHorizon(s) - 70, 26, 3);
    glow(c, lx + 22, zHorizon(s) - 64, 30, "#f1ffb0", 0.8 * flick);
    c.fillStyle = flick > 0.5 ? "#f8ffd0" : "#556";
    c.fillRect(lx + 16, zHorizon(s) - 66, 12, 4);
    // the Record Room behind Raju
    const bw = 130;
    c.fillStyle = vgrad(c, gy - 220, gy, [[0, "#3a2a22"], [1, "#24180f"]]);
    c.fillRect(-10, gy - 220, bw, 230);
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let by = gy - 216; by < gy; by += 10) for (let bx = -10 + ((by / 10) % 2) * 10; bx < bw - 10; bx += 20) c.fillRect(bx, by, 18, 1);
    c.fillStyle = "#e6d39a";
    c.fillRect(8, gy - 200, 96, 18);
    c.fillStyle = "#2a1d12";
    c.font = '800 11px "Bricolage Grotesque Variable", sans-serif';
    c.textAlign = "center";
    c.fillText("RECORD ROOM", 56, gy - 187);
    glow(c, 56, gy - 140, 40, "#ffd36b", 0.5);
    c.fillStyle = "#ffd98a";
    c.fillRect(32, gy - 160, 48, 36);
    c.fillStyle = "#3a2a22";
    c.fillRect(55, gy - 160, 2, 36);
    // barricade: planks fall off as you lose lives
    const planks = Math.max(0, Math.min(4, s.lives));
    for (let i = 0; i < 4; i++) {
      const py = gy - 8 - i * 20;
      c.fillStyle = "#6a6a5a";
      c.beginPath();
      c.ellipse(142, py + 6, 16, 9, 0, 0, TAU);
      c.fill(); // sandbag
      if (i < planks) {
        c.save();
        c.translate(140, py - 6);
        c.rotate((i % 2 ? 0.25 : -0.2));
        c.fillStyle = "#7a5530";
        c.fillRect(-22, -4, 44, 8);
        c.fillStyle = "#4a3018";
        c.fillRect(-16, -1, 2, 2);
        c.fillRect(14, -1, 2, 2);
        c.restore();
      }
    }
    // drifting fog
    if (!s.lowFx) {
      const fog = cached("z-fog2", w, 120, (g, W, H) => {
        for (let i = 0; i < 16; i++) {
          const fx = W * hash(i);
          const r = 70 + hash(i * 3) * 70;
          for (const dx of [-W, 0, W]) {
            g.save();
            g.translate(fx + dx, H * 0.55);
            g.scale(1, 0.32);
            const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
            rg.addColorStop(0, "rgba(160,190,170,0.2)");
            rg.addColorStop(1, "rgba(160,190,170,0)");
            g.fillStyle = rg;
            g.beginPath();
            g.arc(0, 0, r, 0, TAU);
            g.fill();
            g.restore();
          }
        }
      });
      const off = (t * 12) % w;
      const fh = Math.min(120, h * 0.22);
      c.drawImage(fog, -off, gy - fh * 0.66, w, fh);
      c.drawImage(fog, w - off, gy - fh * 0.66, w, fh);
    }
  },
  drawEntity: (c, e, s, tgt) => {
    if (e.kind === "power") {
      drawPowerCore(c, e.x, e.y + Math.sin(s.t * 3) * 4, e.d.p as string, s.t);
      if (tgt) reticle(c, e.x, e.y, 22, s.t, "#f2a93b", s.calm);
      return;
    }
    const hgt = zHeight(s, e);
    e.d.lh = hgt;
    const look = zombieLook(e);
    groundShadow(c, e.x, e.y, hgt * 0.32, 0.45);
    const kind = e.kind;
    const dying = typeof e.d.dying === "number";
    drawPerson(
      c, e.x, e.y, hgt, look,
      {
        t: s.t, seed: e.id, face: -1,
        run: dying ? 0 : kind === "runner" ? 1 : kind === "brute" ? 0.55 : 0.5,
        cadence: kind === "runner" ? 2.6 : kind === "boss" ? 0.7 : 1.1,
        reach: kind !== "runner",
        lean: kind === "runner" ? 0.28 : 0.05,
        hit: (e.d.hk as number) || 0,
        calm: s.calm,
      },
      kind === "boss"
        ? (g) => {
            // the cursed file, the size of a door
            g.fillStyle = "#d9c79a";
            g.fillRect(-4, -26, 30, 40);
            g.fillStyle = "#b03a2e";
            g.fillRect(-4, -8, 30, 5);
            g.strokeStyle = "#8a7a50";
            g.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
              g.beginPath();
              g.moveTo(0, -20 + i * 6);
              g.lineTo(22, -20 + i * 6);
              g.stroke();
            }
          }
        : undefined,
    );
    if (e.d.hurt) {
      c.fillStyle = "rgba(255,80,80,0.5)";
      c.fillRect(e.x - hgt * 0.15, e.y - hgt * 0.55, hgt * 0.3, 3);
    }
    if (tgt) reticle(c, e.x, e.y - hgt * 0.55, hgt * 0.42, s.t, "#f2a93b", s.calm);
  },
  drawPlayer: (c, s) => {
    const x = s.playerX;
    const y = zGround(s);
    const since = s.t - s.shotAt;
    const recoil = since < 0.1 ? 1 - since / 0.1 : 0;
    groundShadow(c, x, y, 26, 0.5);
    drawPerson(
      c, x, y, Math.min(104, s.h * 0.19),
      { skin: SKIN.wheat, hair: "#1f1a17", hairStyle: "short", top: "#3d5a8a", bottom: "#2b2f3d", glasses: true, beard: "mustache", belt: "#5a3b22" },
      { t: s.t, arms: "hold", recoil, mood: s.lives <= 2 ? "scared" : since < 0.4 ? "focused" : "neutral", hit: s.t - s.lastHitAt < 0.3 ? 1 - (s.t - s.lastHitAt) / 0.3 : 0, calm: s.calm, seed: 4 },
      (g) => {
        // typewriter blaster
        g.fillStyle = "#2a2a30";
        g.fillRect(-6, -8, 26, 12);
        g.fillStyle = "#4a4a55";
        g.fillRect(-4, -12, 22, 5);
        g.fillStyle = "#d9d9d9";
        for (let i = 0; i < 5; i++) g.fillRect(-3 + i * 4.4, -2, 3, 2);
        g.fillStyle = "#666";
        g.fillRect(20, -5, 14, 4);
        if (since < 0.06) {
          glow(g, 38, -3, 18, "#ffe27a", 1);
          g.fillStyle = "#fff6c0";
          g.beginPath();
          g.moveTo(34, -7);
          g.lineTo(48, -3);
          g.lineTo(34, 1);
          g.fill();
        }
      },
    );
    if (s.shield > 0) {
      c.strokeStyle = `rgba(127,231,255,${0.5 + 0.2 * Math.sin(s.t * 6)})`;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(x, y - 50, 58, 0, TAU);
      c.stroke();
    }
  },
  drawFx: (c, s) => drawBeams(c, s, 2.4),
  // label sits above the head; drawEntity stores the drawn height in e.d.lh
  labelOffset: (e) => (e.kind === "power" ? { x: 0, y: -28 } : { x: 0, y: -(((e.d.lh as number) || 100) + 14) }),
};

// ── 3. GRAVITY TYPER ────────────────────────────────────────────────────
function rockSprite(seed: number, r: number, comet: boolean) {
  const R = Math.ceil(r);
  return cached(`rock:${seed}:${R}:${comet}`, R * 2 + 4, R * 2 + 4, (g, W) => {
    const cx = W / 2;
    const pts: [number, number][] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      const rr = R * (0.78 + hash(seed + i) * 0.22);
      pts.push([cx + Math.cos(a) * rr, cx + Math.sin(a) * rr]);
    }
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    const rg = g.createRadialGradient(cx - R * 0.4, cx - R * 0.4, R * 0.1, cx, cx, R * 1.1);
    rg.addColorStop(0, comet ? "#e6f6ff" : "#b9c2d8");
    rg.addColorStop(0.55, comet ? "#7fb6d9" : "#76809a");
    rg.addColorStop(1, comet ? "#2b4a6b" : "#2c3245");
    g.fillStyle = rg;
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 4; i++) {
      const x = cx + (hash(seed * 3 + i) - 0.5) * R * 1.1;
      const y = cx + (hash(seed * 5 + i) - 0.5) * R * 1.1;
      const cr = R * (0.12 + hash(seed + i * 7) * 0.16);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.beginPath();
      g.arc(x, y, cr, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.beginPath();
      g.arc(x - cr * 0.3, y - cr * 0.3, cr * 0.6, 0, TAU);
      g.fill();
    }
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 1;
    g.stroke();
  });
}

export const gravityTyper: GameDef = {
  slug: "gravity-typer",
  bg: ["#070d1a", "#0f1a2e"],
  accent: "#5ad1ff",
  lives: 3,
  vignette: 0.55,
  intro: [
    { who: "Pilot Nova", color: "#5ad1ff", text: "Drifting through the Kessler Belt. Gravity here keeps rising — every rock falls a little faster than the last." },
    { who: "Ship AI", color: "#b7f36b", text: "Your laser is word-guided. Comets split into two small rocks when they break." },
    { who: "Ship AI", color: "#b7f36b", text: "Build combos to charge the black-hole bomb. When it's full, press Enter to clear the sky." },
  ],
  waveGoal: (w) => 10 + w * 3,
  spawnEvery: (s) => Math.max(0.45, 1.7 - s.t * 0.004),
  maxAlive: (s) => Math.min(10, 4 + Math.floor(s.t / 25)),
  setup: (s) => { s.g.gravity = 1; s.g.shipX = s.w / 2; },
  spawnOne: (s, api) => {
    const comet = Math.random() < 0.25;
    api.spawn({ kind: comet ? "comet" : "rock", minLen: comet ? 5 : 3, maxLen: comet ? 9 : 6, x: api.rand(40, s.w - 40), y: -20, vy: 20, vx: api.rand(-15, 15), r: comet ? 22 : 15, d: { spin: Math.random() * TAU, seed: Math.floor(Math.random() * 999) } });
  },
  move: (e, s, dt) => {
    e.vy += 9 * (s.g.gravity as number) * dt;
    e.y += e.vy * dt;
    e.x += e.vx * dt;
    if (e.x < 20 || e.x > s.w - 20) e.vx *= -1;
    return e.y > s.h - 40;
  },
  update: (s, dt, api) => {
    s.g.gravity = 1 + Math.floor(s.t / 20) * 0.35;
    const tgt = s.entities.find((e) => e.id === s.targetId);
    // the ship slides toward its target
    s.g.shipX = approach((s.g.shipX as number) ?? s.w / 2, tgt ? Math.max(40, Math.min(s.w - 40, tgt.x)) : s.w / 2, 3, dt);
    s.playerX = s.g.shipX as number;
    s.playerY = s.h - 34;
    // comet sparkle trails
    if (!s.calm && !s.lowFx) {
      for (const e of s.entities) {
        if (e.kind === "comet" && Math.random() < dt * 22) {
          s.particles.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 6, vx: (Math.random() - 0.5) * 20, vy: -20, life: 0.6, max: 0.6, color: "#bfefff", size: 2, shape: "dot" });
        }
      }
    }
    void api;
  },
  hudExtra: (s) => `Gravity ×${(s.g.gravity as number).toFixed(2)}`,
  deathStyle: (e) => (e.d.reached ? "fade" : "burst"),
  onType: (e, s, api) => {
    fireBeam(s, e, "#5ad1ff", { x: s.playerX, y: s.playerY - 22 });
    api.sparks(e.x, e.y, "#cfefff", 3, 150);
  },
  onKill: (e, s, api) => {
    if (e.d.power) return applyPower(s, api, e.d.p as string);
    api.burst(e.x, e.y, e.kind === "comet" ? "#bfefff" : "#9fb4d6", 18, 200, 120);
    api.puff(e.x, e.y, "#4a5570", 4);
    if (e.kind === "comet") for (const dx of [-1, 1]) api.spawn({ kind: "rock", minLen: 2, maxLen: 4, x: e.x + dx * 20, y: e.y, vy: e.vy * 0.4, vx: dx * 60, r: 11, d: { spin: Math.random() * TAU, seed: Math.floor(Math.random() * 999), noFx: true } });
    if (Math.random() < 0.08 + s.wave * 0.004) {
      const k = ["freeze", "shield", "bomb", "slow"][Math.floor(Math.random() * 4)];
      api.spawn({ kind: "power", word: k, x: e.x, y: e.y, vy: 30, r: 14, d: { power: true, p: k } });
    }
  },
  labelOffset: (e) => ({ x: 0, y: -((e.d.lh as number) || e.r + 16) }),
  special: {
    label: "Black hole",
    use: (s, api) => {
      api.sfx.play("boss");
      s.g.bh = s.t;
      let n = 0;
      for (const e of s.entities) if (!e.dead) { e.dead = true; n++; api.burst(e.x, e.y, "#b28cff", 16, 260); }
      s.score += n * 60;
      s.kills += n;
      api.shake(20);
      api.banner("Black hole!", `${n} swallowed`);
    },
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h, [[0, "#02040c"], [1, "#0c1730"]]);
    c.fillRect(0, 0, w, h);
    drawStars(c, stars(s, 120, 9), w, h, t, 6 + (s.g.gravity as number) * 6, s.calm);
    // gas giant in the corner
    const R = Math.max(w, h) * 0.32;
    const giant = cached("grav-giant", R * 2, R * 2, (g, W) => {
      const r = W / 2;
      g.beginPath();
      g.arc(r, r, r, 0, TAU);
      g.save();
      g.clip();
      for (let i = 0; i < 18; i++) {
        g.fillStyle = ["#2a4a6b", "#33587a", "#1f3a55", "#47708f", "#264660"][i % 5];
        g.fillRect(0, (i / 18) * W, W, W / 18 + 1);
      }
      const sh = g.createRadialGradient(r * 0.6, r * 0.5, r * 0.2, r, r, r);
      sh.addColorStop(0, "rgba(255,255,255,0.08)");
      sh.addColorStop(1, "rgba(0,0,0,0.75)");
      g.fillStyle = sh;
      g.fillRect(0, 0, W, W);
      g.restore();
    });
    glow(c, -R * 0.2, h + R * 0.25, R * 1.25, "#3d7bb0", 0.35);
    c.save();
    c.translate(-R * 0.2, h + R * 0.25);
    c.rotate(s.calm ? 0 : t * 0.01);
    c.drawImage(giant, -R, -R, R * 2, R * 2);
    c.restore();
    // gravity flow lines
    const gv = s.g.gravity as number;
    c.strokeStyle = `rgba(90,209,255,${Math.min(0.18, 0.04 * gv)})`;
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 18; i++) {
      const x = hash(i * 4.1) * w;
      const y = ((hash(i) * h + t * 80 * gv) % (h + 60)) - 60;
      c.moveTo(x, y);
      c.lineTo(x, y + 30 + gv * 8);
    }
    c.stroke();
    c.fillStyle = vgrad(c, h - 50, h, [[0, "rgba(90,209,255,0)"], [1, "rgba(90,209,255,0.18)"]]);
    c.fillRect(0, h - 50, w, 50);
  },
  drawEntity: (c, e, s, tgt) => {
    if (e.kind === "power") {
      drawPowerCore(c, e.x, e.y, e.d.p as string, s.t);
    } else {
      const comet = e.kind === "comet";
      if (comet) {
        // tail points away from motion
        const ang = Math.atan2(-e.vy, -e.vx);
        c.save();
        c.translate(e.x, e.y);
        c.rotate(ang);
        const len = e.r * 5 * sizeK(s) + Math.min(80, e.vy * 0.4);
        const tg = c.createLinearGradient(0, 0, len, 0);
        tg.addColorStop(0, "rgba(190,240,255,0.75)");
        tg.addColorStop(1, "rgba(120,200,255,0)");
        c.fillStyle = tg;
        c.beginPath();
        c.moveTo(0, -e.r * 0.8);
        c.quadraticCurveTo(len * 0.5, -e.r * 0.4, len, 0);
        c.quadraticCurveTo(len * 0.5, e.r * 0.4, 0, e.r * 0.8);
        c.fill();
        c.restore();
        glow(c, e.x, e.y, e.r * 2.2, "#9fe7ff", 0.6);
      }
      const k = sizeK(s);
      const spr = rockSprite((e.d.seed as number) || e.id, e.r * k, comet);
      c.save();
      c.translate(e.x, e.y);
      c.rotate((s.calm ? 0 : s.t * (comet ? 1.4 : 0.8)) + ((e.d.spin as number) || 0));
      const size = Math.ceil(e.r * k) * 2 + 4;
      c.drawImage(spr, -size / 2, -size / 2, size, size);
      c.restore();
      // heat glow as rocks speed up
      if (e.vy > 140) glow(c, e.x, e.y + e.r * 0.6, e.r * 1.4, "#ff8a3c", Math.min(0.6, (e.vy - 140) / 200));
    }
    e.d.lh = e.r * sizeK(s) + 16;
    if (tgt) reticle(c, e.x, e.y, e.r * sizeK(s) + 11, s.t, "#f2a93b", s.calm);
  },
  drawPlayer: (c, s) => {
    const x = s.playerX, y = s.playerY, t = s.t;
    const tgt = s.entities.find((e) => e.id === s.targetId);
    const tilt = tgt ? Math.max(-0.35, Math.min(0.35, (tgt.x - x) / 400)) : 0;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(sizeK(s) * 1.2, sizeK(s) * 1.2);
    // engines
    for (const ex of [-9, 9]) {
      const fl = s.calm ? 1 : 0.75 + Math.random() * 0.5;
      glow(c, ex, 16, 14 * fl, "#5ad1ff", 0.9);
      c.fillStyle = "rgba(180,240,255,0.85)";
      c.beginPath();
      c.moveTo(ex - 3.5, 10);
      c.lineTo(ex, 22 + 10 * fl);
      c.lineTo(ex + 3.5, 10);
      c.fill();
    }
    // wings
    c.fillStyle = vgrad(c, -4, 14, [[0, "#9fc3e8"], [1, "#3a5a80"]]);
    c.beginPath();
    c.moveTo(-26, 12);
    c.lineTo(-6, -4);
    c.lineTo(6, -4);
    c.lineTo(26, 12);
    c.lineTo(10, 10);
    c.lineTo(-10, 10);
    c.closePath();
    c.fill();
    // body
    c.fillStyle = vgrad(c, -26, 12, [[0, "#f2fbff"], [1, "#8fb4d6"]]);
    c.beginPath();
    c.moveTo(0, -28);
    c.quadraticCurveTo(10, -6, 9, 12);
    c.lineTo(-9, 12);
    c.quadraticCurveTo(-10, -6, 0, -28);
    c.fill();
    c.fillStyle = "#1b3c60";
    c.beginPath();
    c.ellipse(0, -10, 4, 8, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(160,230,255,0.8)";
    c.beginPath();
    c.ellipse(-1.2, -13, 1.4, 3, 0, 0, TAU);
    c.fill();
    // wingtip lights
    const blink = Math.sin(t * 5) > 0;
    if (blink) { glow(c, -25, 12, 7, "#ff4d4d", 0.9); glow(c, 25, 12, 7, "#4dff88", 0.9); }
    if (s.t - s.shotAt < 0.06) glow(c, 0, -30, 18, "#9fe7ff", 1);
    c.restore();
    if (s.charge >= 1) {
      c.strokeStyle = `rgba(178,140,255,${0.6 + 0.3 * Math.sin(t * 8)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y - 4, 34 + Math.sin(t * 8) * 3, 0, TAU);
      c.stroke();
      glow(c, x, y - 4, 50, "#b28cff", 0.35);
    }
    if (s.shield > 0) {
      c.strokeStyle = "rgba(127,231,255,0.7)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y - 4, 40, 0, TAU);
      c.stroke();
    }
  },
  drawFx: (c, s) => {
    drawBeams(c, s, 2.6);
    const bh = s.g.bh as number | undefined;
    if (bh !== undefined && s.t - bh < 1.6) {
      const p = (s.t - bh) / 1.6;
      const r = Math.min(s.w, s.h) * 0.3 * Math.sin(p * Math.PI);
      c.save();
      c.translate(s.w / 2, s.h * 0.4);
      for (let i = 0; i < 3; i++) {
        c.rotate(s.t * (3 + i));
        c.strokeStyle = `rgba(${178 - i * 30},140,255,${0.5 * (1 - p)})`;
        c.lineWidth = 6 - i * 1.5;
        c.beginPath();
        c.ellipse(0, 0, r * (1 + i * 0.25), r * 0.35 * (1 + i * 0.25), 0, 0, TAU);
        c.stroke();
      }
      c.fillStyle = "#000";
      c.beginPath();
      c.arc(0, 0, r * 0.35, 0, TAU);
      c.fill();
      c.restore();
    }
  },
};

// ── 4. FORT AKSHAR (lane defense) ───────────────────────────────────────
const LANES = 3;
const laneY = (s: GameState, i: number) => s.h * (0.52 + i * 0.18);
interface Arrow { x0: number; y0: number; x1: number; y1: number; t: number }
const arrows = (s: GameState) => mem<Arrow[]>(s, "arrows", () => []);
const raiderLook = (e: Entity): Look =>
  e.kind === "boss"
    ? { skin: SKIN.tan, hair: "#222", hairStyle: "helmet", hat: "#d4af37", top: "#7d8597", bottom: "#3b3f4a", build: 1.45, beard: "beard", scarf: "#8b0000", belt: "#d4af37" }
    : { skin: [SKIN.tan, SKIN.brown, SKIN.wheat][e.id % 3], hair: "#222", hairStyle: "helmet", hat: "#8c96a8", top: ["#a63d2a", "#8b3a1f", "#b5532e"][e.id % 3], bottom: "#4a3020", build: 1, beard: e.id % 2 ? "mustache" : "stubble", scarf: "#e8c170", belt: "#3a2410" };

export const fortAkshar: GameDef = {
  slug: "word-tower-defense",
  bg: ["#2a1a0b", "#3b2712"],
  accent: "#f2a93b",
  lives: 6,
  vignette: 0.4,
  intro: [
    { who: "Senapati Veer", color: "#f2a93b", text: "Raiders march on Fort Akshar along all three roads. Our archers fire only when you call the target." },
    { who: "Quartermaster", color: "#ffd9a0", text: "Every raider you drop pays coins. Type 'archer' to hire an archer for a lane — they shoot on their own." },
    { who: "Senapati Veer", color: "#f2a93b", text: "Hold for ten rounds. The Iron General comes on the fifth and tenth — his armour is a chain of words." },
  ],
  waveLines: { 5: { who: "Senapati Veer", color: "#f2a93b", text: "Drums… the Iron General himself!" } },
  winWave: 10,
  bossEvery: 5,
  waveGoal: (w) => 8 + w * 3,
  spawnEvery: (s) => Math.max(0.6, 2 - s.wave * 0.12),
  maxAlive: (s) => Math.min(9, 3 + s.wave),
  setup: (s, api) => {
    s.g.archers = [0, 0, 0];
    s.g.archerT = 0;
    s.g.hireOpen = 0;
    void api;
  },
  spawnOne: (s, api) => {
    const lane = Math.floor(Math.random() * LANES);
    if (s.coins >= 60 && !s.entities.some((e) => e.kind === "hire")) {
      const open = [0, 1, 2].filter((l) => !(s.g.archers as number[])[l]);
      if (open.length) {
        const hl = open[Math.floor(Math.random() * open.length)];
        api.spawn({ kind: "hire", word: "archer", x: 150, y: laneY(s, hl) - 34, r: 12, d: { lane: hl, power: true } });
      }
    }
    api.spawn({ kind: "raider", minLen: 3, maxLen: 8, x: s.w + 30, y: laneY(s, lane), vx: -(30 + s.wave * 3) * api.rand(0.85, 1.2), r: 16, d: { lane } });
  },
  spawnBoss: (s, api) => {
    const chain = api.sentence(5 + Math.floor(s.wave / 5));
    api.spawn({ kind: "boss", word: chain.shift()!, chain, x: s.w + 50, y: laneY(s, 1), vx: -12, r: 34, d: { lane: 1 } });
  },
  danger: (e) => -e.x,
  move: (e, s, dt) => {
    if (e.kind === "hire") return false;
    e.x += e.vx * dt;
    return e.x < 110;
  },
  spawnFx: false,
  deathStyle: (e) => (e.kind === "hire" ? "pop" : e.d.reached ? "fade" : "fall"),
  update: (s, dt, api) => {
    s.playerX = 60;
    s.playerY = laneY(s, 1);
    s.g.archerT = (s.g.archerT as number) - dt;
    if ((s.g.archerT as number) <= 0) {
      s.g.archerT = 1.6;
      const arch = s.g.archers as number[];
      for (let l = 0; l < LANES; l++) {
        if (!arch[l]) continue;
        const foe = s.entities.filter((e) => !e.dead && e.d.lane === l && e.kind === "raider").sort((a, b) => a.x - b.x)[0];
        if (foe && foe.x < s.w - 20) {
          foe.dead = true;
          s.kills++;
          s.waveKills++;
          s.coins += 5;
          arrows(s).push({ x0: 116, y0: laneY(s, l) - 50, x1: foe.x, y1: foe.y - 30, t: s.t });
          api.burst(foe.x, foe.y - 30, "#ffcc80", 12);
          api.float(foe.x, foe.y - 70, "Archer!", "#ffd9a0", 14);
          s.g[`shot${l}`] = s.t;
        }
      }
    }
    const list = arrows(s);
    while (list.length && s.t - list[0].t > 0.5) list.shift();
  },
  hudExtra: (s) => `Coins ${s.coins} · Archers ${(s.g.archers as number[]).filter(Boolean).length}/3`,
  onType: (e, s) => {
    // a volley from the fort wall toward the locked raider
    if (e.kind !== "hire") arrows(s).push({ x0: 56, y0: laneY(s, 1) - 110, x1: e.x, y1: e.y - 30, t: s.t });
  },
  onKill: (e, s, api) => {
    if (e.kind === "hire") {
      const lane = e.d.lane as number;
      const arch = s.g.archers as number[];
      if (s.coins >= 60 && !arch[lane]) {
        arch[lane] = 1;
        s.coins -= 60;
        api.sfx.play("coin");
        api.confetti(110, laneY(s, lane) - 40, 16);
        api.banner("Archer hired", `Lane ${lane + 1} is covered`);
      }
      return;
    }
    s.coins += e.kind === "boss" ? 100 : 15;
    api.sfx.play("coin");
    api.burst(e.x, e.y - 30, "#ffcc80", 18);
    api.puff(e.x, e.y - 4, "#c9a77a", 5);
    api.float(e.x, e.y - 80, `+${e.kind === "boss" ? 100 : 15} coins`, "#ffd45c", 14);
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h * 0.4, [[0, "#3b2a5a"], [0.45, "#d9735a"], [1, "#f6c27a"]]);
    c.fillRect(0, 0, w, h * 0.4);
    // setting sun
    glow(c, w * 0.72, h * 0.3, h * 0.35, "#ffb347", 0.55);
    c.fillStyle = "#ffe0a0";
    c.beginPath();
    c.arc(w * 0.72, h * 0.3, Math.min(46, h * 0.07), 0, TAU);
    c.fill();
    drawClouds(c, w, t, { count: 3, y0: h * 0.03, y1: h * 0.14, speed: 6, size: Math.max(110, w * 0.12), color: "#f6b48c", shade: "#d07f66", alpha: 0.55, seed: 41 });
    // mountains (two layers)
    c.drawImage(ridgeLayer("fort-far", w, h * 0.26, { color: "#7a4a5e", top: "#9c5a64", peaks: 3, rough: 0.8, base: 0.62, seed: 2 }), 0, h * 0.15, w, h * 0.26);
    c.drawImage(ridgeLayer("fort-near", w, h * 0.2, { color: "#4a3a2a", top: "#6b4a30", peaks: 5, rough: 0.5, base: 0.7, seed: 5 }), 0, h * 0.22, w, h * 0.2);
    // birds
    if (!s.calm) {
      c.strokeStyle = "rgba(40,20,30,0.7)";
      c.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const bx = ((t * 22 + i * 90) % (w + 100)) - 50;
        const by = h * 0.12 + Math.sin(t + i) * 10 + i * 9;
        const f = Math.sin(t * 9 + i) * 4;
        c.beginPath();
        c.moveTo(bx - 7, by - f);
        c.quadraticCurveTo(bx - 3, by - 1, bx, by);
        c.quadraticCurveTo(bx + 3, by - 1, bx + 7, by - f);
        c.stroke();
      }
    }
    // plains
    c.fillStyle = vgrad(c, h * 0.4, h, [[0, "#8a9a44"], [1, "#3e4a1e"]]);
    c.fillRect(0, h * 0.4, w, h * 0.6);
    // roads
    for (let l = 0; l < LANES; l++) {
      const y = laneY(s, l);
      const road = cached(`fort-road`, w, 40, (g, W, H) => {
        g.fillStyle = vgrad(g, 0, H, [[0, "#b08a5a"], [1, "#8f6c42"]]);
        g.fillRect(0, 4, W, H - 8);
        for (let i = 0; i < W / 6; i++) {
          g.fillStyle = `rgba(60,40,20,${0.08 + hash(i) * 0.12})`;
          g.fillRect(hash(i * 3) * W, 6 + hash(i * 7) * (H - 12), 3 + hash(i) * 5, 2);
        }
        g.fillStyle = "#5e7a2a";
        for (let x = 0; x < W; x += 7) {
          g.fillRect(x, 2 + hash(x) * 3, 4, 3);
          g.fillRect(x + 3, H - 5 - hash(x + 1) * 3, 4, 3);
        }
      });
      c.drawImage(road, 0, y - 20, w, 40);
    }
    // swaying grass tufts
    c.strokeStyle = "#556b22";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const gx = hash(i * 9) * w;
      const gy = h * 0.42 + hash(i * 5) * h * 0.56;
      const sway = s.calm ? 0 : Math.sin(t * 2 + i) * 3;
      c.moveTo(gx, gy);
      c.quadraticCurveTo(gx + sway, gy - 6, gx + sway * 1.5, gy - 11);
    }
    c.stroke();
    // archer platforms
    const arch = (s.g.archers as number[] | undefined) ?? [0, 0, 0];
    for (let l = 0; l < LANES; l++) {
      const y = laneY(s, l);
      c.fillStyle = "#5a3a1e";
      c.fillRect(86, y - 26, 36, 8);
      c.fillRect(90, y - 18, 4, 22);
      c.fillRect(114, y - 18, 4, 22);
      if (arch[l]) {
        const since = s.t - ((s.g[`shot${l}`] as number) ?? -9);
        drawPerson(c, 104, y - 26, 46, { skin: SKIN.wheat, hair: "#222", hairStyle: "turban", hat: "#2e7d32", top: "#3b6b2a", bottom: "#4a3020" }, { t, arms: since < 0.4 ? "cast" : "hold", recoil: since < 0.15 ? 1 - since / 0.15 : 0, calm: s.calm, seed: l, mood: "focused" }, (g) => {
          g.strokeStyle = "#6b3f1c";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 0, 12, -1.2, 1.2);
          g.stroke();
          g.strokeStyle = "rgba(255,255,255,0.7)";
          g.lineWidth = 0.8;
          g.beginPath();
          g.moveTo(Math.cos(-1.2) * 12, Math.sin(-1.2) * 12);
          g.lineTo(since < 0.2 ? Math.cos(-1.2) * 12 : -2, 0);
          g.lineTo(Math.cos(1.2) * 12, Math.sin(1.2) * 12);
          g.stroke();
        });
      } else {
        c.fillStyle = "rgba(255,230,180,0.35)";
        c.font = '700 10px "Atkinson Hyperlegible Next", sans-serif';
        c.textAlign = "center";
        c.fillText("empty post", 104, y - 32);
      }
    }
    // fort wall with crenellations, stone texture, flags and torches
    const wallW = 62;
    const wall = cached("fort-wall", wallW + 12, h, (g, W, H) => {
      g.fillStyle = vgrad(g, 0, H, [[0, "#9a7a52"], [1, "#6b5134"]]);
      g.fillRect(0, 0, wallW, H);
      for (let y = 0; y < H; y += 26) g.fillRect(wallW, y, 12, 16);
      g.strokeStyle = "rgba(40,25,10,0.35)";
      g.lineWidth = 1;
      for (let y = 0; y < H; y += 13) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(wallW, y);
        g.stroke();
        for (let x = (y / 13) % 2 ? 0 : 14; x < wallW; x += 28) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 13);
          g.stroke();
        }
      }
    });
    c.drawImage(wall, 0, 0, wallW + 12, h);
    for (let i = 0; i < 2; i++) {
      const fy = h * (0.15 + i * 0.5);
      c.fillStyle = "#3a2a1a";
      c.fillRect(34, fy - 40, 3, 44);
      c.fillStyle = "#e65c00";
      c.beginPath();
      c.moveTo(37, fy - 40);
      for (let k = 0; k <= 6; k++) c.lineTo(37 + k * 5, fy - 40 + Math.sin(t * 5 + k * 0.8 + i) * (s.calm ? 0 : 2.5) + k * 0.4);
      for (let k = 6; k >= 0; k--) c.lineTo(37 + k * 5, fy - 26 + Math.sin(t * 5 + k * 0.8 + i) * (s.calm ? 0 : 2.5) + k * 0.4);
      c.fill();
      flame(c, 60, fy + 26, 18, t, i * 3, s.calm);
      c.fillStyle = "#3a2a1a";
      c.fillRect(57, fy + 26, 6, 10);
    }
  },
  drawEntity: (c, e, s, tgt) => {
    if (e.kind === "hire") {
      // spinning gold coin with a scroll
      const sx = Math.cos(s.t * 4);
      glow(c, e.x, e.y, 26, "#ffd45c", 0.6);
      c.save();
      c.translate(e.x, e.y + Math.sin(s.t * 3) * 3);
      c.scale(Math.max(0.15, Math.abs(sx)), 1);
      c.fillStyle = vgrad(c, -10, 10, [[0, "#fff1a8"], [1, "#c8901a"]]);
      c.beginPath();
      c.arc(0, 0, 10, 0, TAU);
      c.fill();
      c.strokeStyle = "#9a6a10";
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
      if (tgt) reticle(c, e.x, e.y, 18, s.t, "#fff3c4", s.calm);
      return;
    }
    const boss = e.kind === "boss";
    const hgt = (boss ? 1.45 : 1) * Math.min(80, s.h * 0.13);
    e.d.lh = hgt;
    groundShadow(c, e.x, e.y + 2, hgt * 0.3, 0.4);
    if (boss) {
      // cape behind the general
      c.fillStyle = "#7a0e0e";
      c.beginPath();
      c.moveTo(e.x - 4, e.y - hgt * 0.72);
      c.quadraticCurveTo(e.x + 30 + Math.sin(s.t * 4) * 6, e.y - hgt * 0.4, e.x + 26 + Math.sin(s.t * 5) * 8, e.y - 6);
      c.lineTo(e.x + 4, e.y - hgt * 0.35);
      c.fill();
    }
    const dying = typeof e.d.dying === "number";
    drawPerson(c, e.x, e.y, hgt, raiderLook(e), { t: s.t, seed: e.id, face: -1, run: dying ? 0 : boss ? 0.45 : 0.65, cadence: boss ? 0.8 : 1.4, arms: "hold", hit: (e.d.hk as number) || 0, mood: "angry", calm: s.calm }, (g) => {
      // spear or sword
      g.strokeStyle = "#6b4a2a";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-6, 16);
      g.lineTo(boss ? 12 : 22, boss ? -14 : -30);
      g.stroke();
      g.fillStyle = "#d9d9d9";
      g.beginPath();
      if (boss) {
        g.moveTo(10, -12);
        g.lineTo(28, -40);
        g.lineTo(14, -10);
      } else {
        g.moveTo(20, -27);
        g.lineTo(27, -40);
        g.lineTo(24, -26);
      }
      g.fill();
    });
    if (!boss && !dying) {
      // round shield on the back arm side
      c.fillStyle = "#6b3f1c";
      c.beginPath();
      c.arc(e.x + hgt * 0.1, e.y - hgt * 0.5, hgt * 0.13, 0, TAU);
      c.fill();
      c.fillStyle = "#d4af37";
      c.beginPath();
      c.arc(e.x + hgt * 0.1, e.y - hgt * 0.5, hgt * 0.04, 0, TAU);
      c.fill();
    }
    if (tgt) reticle(c, e.x, e.y - hgt * 0.5, hgt * 0.45, s.t, "#fff3c4", s.calm);
  },
  drawPlayer: () => {},
  drawFx: (c, s) => {
    for (const a of arrows(s)) {
      const p = Math.min(1, (s.t - a.t) / 0.3);
      if (p >= 1) continue;
      const x = lerp(a.x0, a.x1, p);
      const y = lerp(a.y0, a.y1, p) - Math.sin(p * Math.PI) * 40;
      const ang = Math.atan2(a.y1 - a.y0 - Math.cos(p * Math.PI) * 40 * Math.PI, a.x1 - a.x0);
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.strokeStyle = "#5a3a1e";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(6, 0);
      c.stroke();
      c.fillStyle = "#d9d9d9";
      c.beginPath();
      c.moveTo(6, -3);
      c.lineTo(11, 0);
      c.lineTo(6, 3);
      c.fill();
      c.fillStyle = "#f2a93b";
      c.fillRect(-15, -2, 4, 4);
      c.restore();
    }
  },
  labelOffset: (e) => (e.kind === "hire" ? { x: 0, y: -22 } : { x: 0, y: -(((e.d.lh as number) || 80) + 14) }),
};

// silence unused-import lint for helpers used only by some games
void bulbString;
void drawMotes;
void cloudSprite;
