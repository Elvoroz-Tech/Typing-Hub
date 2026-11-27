import type { GameDef, GameState, Entity, GameApi } from "../core/types";
import {
  TAU, cached, clamp, darken, drawClouds, drawMotes, drawPerson, drawRain, drawStars, glow, groundShadow, hash, lighten, makeStars, mem, reticle, rgba,
  roundRectPath, sizeK, skylineLayer, vgrad, SKIN, type Look, type Star,
} from "../core/art";

const ground = (s: GameState) => s.h - 70;
const stars = (s: GameState, n: number, seed = 1) => mem<Star[]>(s, `stars${n}:${seed}`, () => makeStars(n, seed));
/** Total distance scrolled — drives parallax and wheel rotation. */
const dist = (s: GameState) => (s.g.dist as number) || 0;

/**
 * Runner rule: an obstacle is "cleared" when its word is finished, but it
 * keeps scrolling past (the hero vaults it). Unfinished obstacles that reach
 * the hero cause a stumble.
 */
function runnerMove(e: Entity, s: GameState, dt: number) {
  e.x -= (s.g.speed as number) * dt;
  if (e.d.cleared) {
    if (e.x < -80) e.dead = true;
    return false;
  }
  return e.x < (s.playerX as number) + 20;
}
function runnerKill(e: Entity, s: GameState, api: GameApi) {
  // resurrect as a cleared obstacle that scrolls past
  api.spawn({ kind: e.kind, word: " ", x: e.x, y: e.y, r: e.r, d: { ...e.d, cleared: true, noFx: true } });
  s.g.jumpT = s.t;
  s.g.jumpBig = e.kind === "gap" || e.kind === "cart" ? 1 : 0;
  api.sfx.play("jump");
  api.puff(s.playerX, ground(s), "#b0bec5", 4);
  if (e.kind === "chai") {
    s.slow = 4;
    api.banner("Chai break!", "Slow motion for 4 seconds");
  }
}
function runnerUpdate(s: GameState, dt: number, api: GameApi) {
  s.g.dist = dist(s) + (s.g.speed as number) * dt;
  // landing dust
  const jt = s.t - ((s.g.jumpT as number) ?? -9);
  const dur = s.g.jumpBig ? 0.7 : 0.55;
  if (jt > dur && !s.g.landed) {
    s.g.landed = true;
    api.puff(s.playerX, ground(s), "#9e9e9e", 4);
  }
  if (jt < dur) s.g.landed = false;
}
function heroJump(s: GameState) {
  const jt = s.t - ((s.g.jumpT as number) ?? -9);
  const dur = s.g.jumpBig ? 0.7 : 0.55;
  if (jt >= dur) return { h: 0, tuck: 0 };
  const p = jt / dur;
  const k = sizeK(s);
  return { h: Math.sin(p * Math.PI) * (s.g.jumpBig ? 110 : 75) * k, tuck: Math.sin(p * Math.PI) };
}
function drawHero(c: CanvasRenderingContext2D, s: GameState, look: Look, prop?: (g: CanvasRenderingContext2D) => void) {
  const k = sizeK(s);
  const { h: jump, tuck } = heroJump(s);
  const x = s.playerX;
  const y = ground(s) - jump;
  const hurt = s.t - s.lastHitAt < 0.5;
  groundShadow(c, x, ground(s), 26 * k * (1 - jump / 300), 0.4);
  drawPerson(c, x, y, 96 * k, look, {
    t: s.t, run: jump ? 0.2 : 1, cadence: ((s.g.speed as number) || 170) / 75, tuck,
    lean: 0.12, mood: hurt ? "hurt" : s.lives <= 1 ? "scared" : "focused", hit: hurt ? 1 - (s.t - s.lastHitAt) / 0.5 : 0,
    arms: prop ? "hold" : "swing", calm: s.calm, seed: 1,
  }, prop);
  if (s.shield > 0) {
    c.strokeStyle = `rgba(255,214,120,${0.5 + 0.25 * Math.sin(s.t * 6)})`;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(x, y - 48 * k, 54 * k, 0, TAU);
    c.stroke();
    glow(c, x, y - 48 * k, 70 * k, "#ffd678", 0.25);
  }
  s.playerY = y - 40 * k;
}

/** Spoked wheel that rolls with the ground. */
function wheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, rim = "#222", spoke = "#bbb") {
  c.strokeStyle = rim;
  c.lineWidth = Math.max(2, r * 0.22);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.strokeStyle = spoke;
  c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * Math.PI;
    c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.stroke();
  c.fillStyle = spoke;
  c.beginPath();
  c.arc(x, y, r * 0.15, 0, TAU);
  c.fill();
}

// ── 9. RUNNER RUSH (monsoon market) ─────────────────────────────────────
function shopsLayer(w: number, h: number) {
  return cached("rr-shops", w, h, (g, W, H) => {
    let x = 0;
    let i = 0;
    while (x < W) {
      const sw = 110 + hash(i * 3) * 70;
      const body = ["#a0522d", "#2e7d6b", "#b8860b", "#6a4c93", "#c0392b", "#1f6f8b"][i % 6];
      const sh = H * (0.6 + hash(i) * 0.35);
      g.fillStyle = vgrad(g, H - sh, H, [[0, lighten(body, 0.1)], [1, darken(body, 0.35)]]);
      g.fillRect(x, H - sh, sw - 4, sh);
      // upper windows with shutters
      for (let k = 0; k < 2; k++) {
        g.fillStyle = "#1c1c24";
        g.fillRect(x + 14 + k * (sw / 2 - 6), H - sh + 14, sw / 2 - 26, 26);
        g.fillStyle = darken(body, 0.2);
        g.fillRect(x + 10 + k * (sw / 2 - 6), H - sh + 12, 6, 30);
      }
      // sign board
      g.fillStyle = "#f4e3c1";
      g.fillRect(x + 8, H - sh * 0.52, sw - 20, 16);
      g.fillStyle = darken(body, 0.4);
      for (let k = 0; k < 4; k++) g.fillRect(x + 14 + k * ((sw - 30) / 4), H - sh * 0.52 + 5, (sw - 30) / 5, 5);
      // striped awning
      const ay = H - sh * 0.4;
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? "#f5f5f5" : ["#e53935", "#43a047", "#1e88e5", "#fb8c00"][i % 4];
        g.beginPath();
        g.moveTo(x + 4 + (k * (sw - 8)) / 8, ay);
        g.lineTo(x + 4 + ((k + 1) * (sw - 8)) / 8, ay);
        g.lineTo(x + 4 + ((k + 1) * (sw - 8)) / 8 + 3, ay + 18);
        g.lineTo(x + 4 + (k * (sw - 8)) / 8 + 3, ay + 18);
        g.fill();
      }
      // goods on display: sacks & crates
      for (let k = 0; k < 3; k++) {
        g.fillStyle = ["#d7a86e", "#c62828", "#f9a825"][(i + k) % 3];
        g.beginPath();
        g.ellipse(x + 20 + k * 26, H - 10, 11, 9, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = "#151515";
      g.fillRect(x + sw - 40, H - sh * 0.4 + 18, 28, sh * 0.4 - 18);
      x += sw;
      i++;
    }
  });
}

function drawCow(c: CanvasRenderingContext2D, x: number, y: number, k: number, t: number, calm: boolean) {
  const step = calm ? 0 : t * 9;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  // legs
  c.strokeStyle = "#e0dccf";
  c.lineWidth = 6;
  c.lineCap = "round";
  for (const [lx, ph] of [[-22, 0], [-12, Math.PI], [14, Math.PI], [24, 0]] as const) {
    c.beginPath();
    c.moveTo(lx, -28);
    c.lineTo(lx + Math.sin(step + ph) * 7, -2);
    c.stroke();
  }
  // body
  c.fillStyle = "#f4f1ea";
  roundRectPath(c, -34, -52, 66, 30, 14);
  c.fill();
  c.fillStyle = "#3b3b3b";
  c.beginPath();
  c.ellipse(-14, -40, 9, 7, 0.3, 0, TAU);
  c.ellipse(12, -44, 7, 5, -0.2, 0, TAU);
  c.fill();
  // tail swish
  c.strokeStyle = "#e0dccf";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-34, -46);
  c.quadraticCurveTo(-44, -36, -42 + Math.sin(t * 5) * 6, -24);
  c.stroke();
  // head with horns & bell
  c.fillStyle = "#f4f1ea";
  c.beginPath();
  c.ellipse(40, -54, 13, 10, 0.35, 0, TAU);
  c.fill();
  c.fillStyle = "#f8bbd0";
  c.beginPath();
  c.ellipse(49, -50, 6, 5, 0.3, 0, TAU);
  c.fill();
  c.strokeStyle = "#a1887f";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(34, -62);
  c.quadraticCurveTo(30, -74, 36, -78);
  c.moveTo(42, -63);
  c.quadraticCurveTo(44, -74, 50, -76);
  c.stroke();
  c.fillStyle = "#222";
  c.beginPath();
  c.arc(42, -57, 1.8, 0, TAU);
  c.fill();
  c.fillStyle = "#ffca28";
  c.beginPath();
  c.arc(32, -40, 4, 0, TAU);
  c.fill();
  c.restore();
}

function drawTiffin(g: CanvasRenderingContext2D) {
  g.fillStyle = "#cfd8dc";
  for (let i = 0; i < 3; i++) {
    roundRectPath(g, -6, -4 + i * 7 - 14, 16, 7, 2);
    g.fill();
  }
  g.strokeStyle = "#90a4ae";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-4, -18);
  g.lineTo(-4, -24);
  g.lineTo(8, -24);
  g.lineTo(8, -18);
  g.stroke();
}

export const runnerRush: GameDef = {
  slug: "runner-rush",
  bg: ["#0c2a2a", "#103a3a"],
  accent: "#45e0c2",
  lives: 3,
  vignette: 0.45,
  intro: [
    { who: "Chotu", color: "#45e0c2", text: "Monsoon market, 6 p.m. I have to deliver this tiffin across Chandni Chowk before the rain floods everything." },
    { who: "Chotu", color: "#45e0c2", text: "Every cart, puddle and bicycle has a word on it. Type it before I reach it and I'll vault right over." },
    { who: "Shopkeeper", color: "#ffd36b", text: "And watch out for Gauri — my cow escaped again. Stumble too often and she'll come for you!" },
  ],
  waveLines: { 3: { who: "Chotu", color: "#45e0c2", text: "It's pouring — everyone's running. So am I!" } },
  waveGoal: (w) => 10 + w * 3,
  spawnEvery: (s) => Math.max(0.75, 2.2 - s.wave * 0.14),
  maxAlive: (s) => Math.min(6, 2 + Math.ceil(s.wave / 2)),
  setup: (s) => { s.g.speed = 170; s.playerX = 130; s.g.dist = 0; },
  spawnOne: (s, api) => {
    const r = Math.random();
    const kind = r < 0.1 ? "chai" : r < 0.35 ? "cart" : r < 0.6 ? "cycle" : "puddle";
    const last = s.entities.filter((e) => !e.d.cleared).reduce((m, e) => Math.max(m, e.x), 0);
    if (last > s.w - 160) return;
    api.spawn({
      kind,
      minLen: kind === "cart" ? 6 : 3,
      maxLen: kind === "cart" ? 10 : 7,
      x: s.w + 60,
      y: ground(s),
      r: kind === "cart" ? 30 : 20,
      d: { power: kind === "chai", fruit: Math.floor(Math.random() * 3) },
    });
  },
  danger: (e) => -e.x,
  move: (e, s, dt) => runnerMove(e, s, dt),
  spawnFx: false,
  deathStyle: () => "none",
  update: (s, dt, api) => {
    s.g.speed = 170 + s.wave * 14;
    s.playerX = Math.min(170, s.w * 0.22);
    runnerUpdate(s, dt, api);
  },
  onType: (e, s, api) => {
    if (Math.random() < 0.3) api.sparks(e.x, ground(s) - 30, "#45e0c2", 2, 100);
  },
  onReach: (e, s, api) => {
    api.damage(1);
    api.float(s.playerX, ground(s) - 120, "Stumble!", "#ff6b80", 20);
    for (let i = 0; i < 8; i++) s.particles.push({ x: s.playerX, y: ground(s), vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 200, life: 0.6, max: 0.6, color: "#8fc1e3", size: 3, shape: "drop", gravity: 500 });
    s.g.cow = s.t;
  },
  onKill: (e, s, api) => runnerKill(e, s, api),
  drawBg: (c, s) => {
    const { w, h, t } = s;
    const gy = ground(s);
    const d = dist(s);
    // flash of lightning now and then
    const flash = !s.calm && (t % 9) < 0.12 ? 1 : 0;
    c.fillStyle = vgrad(c, 0, gy, [[0, flash ? "#9fb7c2" : "#405a66"], [1, "#6c8b8f"]]);
    c.fillRect(0, 0, w, gy);
    // far havelis
    const far = skylineLayer("rr-far", w, h * 0.35, { color: "#3c525a", window: "#ffe0a0", seed: 31, minH: 0.4, maxH: 0.9, litRatio: 0.18, domes: true });
    const fo = (d * 0.12) % w;
    c.drawImage(far, -fo, gy - h * 0.62, w, h * 0.35);
    c.drawImage(far, w - fo - 0.5, gy - h * 0.62, w, h * 0.35);
    // low monsoon clouds
    drawClouds(c, w, t, { count: 5, y0: -h * 0.05, y1: h * 0.16, speed: 14, size: Math.max(180, w * 0.22), color: "#56707a", shade: "#3d545d", alpha: 0.9, seed: 91 });
    // tangled wires
    c.strokeStyle = "rgba(20,20,20,0.55)";
    c.lineWidth = 1.2;
    const wo = (d * 0.3) % 240;
    for (let i = -1; i < w / 240 + 2; i++) {
      const x0 = i * 240 - wo;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(x0, gy - h * 0.5 - k * 8);
        c.quadraticCurveTo(x0 + 120, gy - h * 0.44 - k * 10, x0 + 240, gy - h * 0.5 - k * 8);
        c.stroke();
      }
    }
    // shops (mid layer)
    const shH = Math.round(Math.max(200, h * 0.46));
    const shops = shopsLayer(Math.max(w, 900), shH);
    const sw = Math.max(w, 900);
    const so = (d * 0.55) % sw;
    c.drawImage(shops, -so, gy - shH, sw, shH);
    c.drawImage(shops, sw - so - 0.5, gy - shH, sw, shH);
    // umbrellas walking past in the middle distance
    for (let i = 0; i < 3; i++) {
      const span = w + 200;
      const ux = (((hash(i) * span - d * 0.75 + t * 30 * (i % 2 ? 1 : -1)) % span) + span) % span - 100;
      const uy = gy - 4;
      c.fillStyle = "rgba(20,30,35,0.7)";
      roundRectPath(c, ux - 7, uy - 44, 14, 40, 6);
      c.fill();
      c.fillStyle = ["#c62828", "#283593", "#2e7d32"][i];
      c.beginPath();
      c.arc(ux, uy - 50, 22, Math.PI, TAU);
      c.fill();
      c.fillStyle = "#333";
      c.fillRect(ux - 1, uy - 50, 2, 16);
    }
    // wet road with reflections
    c.fillStyle = vgrad(c, gy, h, [[0, "#3d4447"], [1, "#24292b"]]);
    c.fillRect(0, gy, w, h - gy);
    c.fillStyle = "rgba(255,230,160,0.12)";
    const ro = (d % 140);
    for (let x = -ro; x < w; x += 140) c.fillRect(x, gy + 22, 60, 3);
    for (let i = 0; i < 6; i++) {
      const rx = ((hash(i * 7) * (w + 200) - d) % (w + 200) + w + 200) % (w + 200) - 100;
      c.fillStyle = "rgba(150,190,220,0.18)";
      c.beginPath();
      c.ellipse(rx, gy + 40 + hash(i) * 20, 40, 5, 0, 0, TAU);
      c.fill();
    }
    if (flash) {
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(0, 0, w, h);
    }
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    const y = ground(s);
    const rot = (e.x / 10) % TAU;
    c.save();
    c.translate(e.x, y);
    c.scale(k, k);
    c.translate(-e.x, -y);
    if (e.kind === "cart") {
      // fruit thela
      c.fillStyle = "#6d4c2f";
      c.fillRect(e.x - 36, y - 40, 72, 20);
      c.fillStyle = "#8b5a2b";
      c.fillRect(e.x - 38, y - 44, 76, 6);
      const fruitCols = [["#ff7043", "#ffca28"], ["#7cb342", "#c0ca33"], ["#e53935", "#8e24aa"]][(e.d.fruit as number) || 0];
      for (let i = 0; i < 9; i++) {
        c.fillStyle = fruitCols[i % 2];
        c.beginPath();
        c.arc(e.x - 30 + (i % 5) * 15 + (i > 4 ? 7 : 0), y - 50 - (i > 4 ? 8 : 0), 7, 0, TAU);
        c.fill();
      }
      c.strokeStyle = "#5d4037";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(e.x + 36, y - 34);
      c.lineTo(e.x + 56, y - 40);
      c.stroke();
      wheel(c, e.x - 22, y - 11, 11, rot);
      wheel(c, e.x + 22, y - 11, 11, rot);
    } else if (e.kind === "cycle") {
      wheel(c, e.x - 20, y - 14, 14, rot, "#222", "#9e9e9e");
      wheel(c, e.x + 22, y - 14, 14, rot, "#222", "#9e9e9e");
      c.strokeStyle = "#1565c0";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(e.x - 20, y - 14);
      c.lineTo(e.x - 4, y - 36);
      c.lineTo(e.x + 14, y - 36);
      c.lineTo(e.x + 22, y - 14);
      c.moveTo(e.x - 4, y - 36);
      c.lineTo(e.x + 2, y - 14);
      c.lineTo(e.x - 20, y - 14);
      c.moveTo(e.x + 14, y - 36);
      c.lineTo(e.x + 16, y - 44);
      c.stroke();
      c.fillStyle = "#222";
      c.fillRect(e.x - 10, y - 41, 12, 4);
      c.strokeStyle = "#444";
      c.beginPath();
      c.moveTo(e.x + 10, y - 46);
      c.lineTo(e.x + 22, y - 46);
      c.stroke();
      // basket of newspapers
      c.fillStyle = "#a1887f";
      c.fillRect(e.x + 18, y - 44, 14, 9);
    } else if (e.kind === "chai") {
      // chai stall: stool, kettle and steam
      c.fillStyle = "#795548";
      c.fillRect(e.x - 18, y - 22, 36, 6);
      c.fillRect(e.x - 15, y - 16, 4, 16);
      c.fillRect(e.x + 11, y - 16, 4, 16);
      c.fillStyle = "#b0bec5";
      c.beginPath();
      c.ellipse(e.x - 4, y - 32, 11, 10, 0, 0, TAU);
      c.fill();
      c.fillRect(e.x + 5, y - 36, 10, 3);
      for (const kx of [e.x + 10, e.x + 16]) {
        c.fillStyle = "#c1693c";
        c.beginPath();
        c.moveTo(kx - 3, y - 30);
        c.lineTo(kx + 3, y - 30);
        c.lineTo(kx + 2, y - 22);
        c.lineTo(kx - 2, y - 22);
        c.fill();
      }
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) {
        c.beginPath();
        const ph = s.t * 2 + i;
        c.moveTo(e.x - 4 + i * 6, y - 44);
        c.bezierCurveTo(e.x + Math.sin(ph) * 5, y - 52, e.x - Math.sin(ph) * 5, y - 58, e.x + i * 4, y - 66);
        c.stroke();
      }
      glow(c, e.x, y - 36, 34, "#ffcc80", 0.35);
    } else {
      // puddle with ripples
      c.fillStyle = vgrad(c, y - 4, y + 10, [[0, "rgba(160,200,230,0.75)"], [1, "rgba(90,130,170,0.6)"]]);
      c.beginPath();
      c.ellipse(e.x, y + 4, 36, 8, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(230,245,255,0.6)";
      c.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        const p = ((s.t * 0.8 + i * 0.5 + e.id * 0.3) % 1);
        c.globalAlpha = 1 - p;
        c.beginPath();
        c.ellipse(e.x + (i ? 10 : -8), y + 4, 4 + p * 16, 1 + p * 3.5, 0, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.restore();
    e.d.lh = (e.kind === "cart" ? 64 : e.kind === "puddle" ? 26 : 56) * k;
    if (tgt && !e.d.cleared) reticle(c, e.x, y - 26 * k, 40 * k, s.t, "#f2a93b", s.calm);
  },
  drawPlayer: (c, s) => {
    drawHero(c, s, { skin: SKIN.tan, hair: "#1f1a17", hairStyle: "spiky", top: "#45e0c2", bottom: "#37474f", shoes: "#d84315", scarf: "#ffd54f" }, drawTiffin);
    const k = sizeK(s);
    if (s.t - ((s.g.cow as number) ?? -9) < 3 || s.lives === 1) {
      // Gauri the cow closing in from behind
      const x = 20 + Math.sin(s.t * 3) * 8;
      drawCow(c, x, ground(s), k * 1.2, s.t, s.calm);
    }
  },
  drawFg: (c, s) => drawRain(c, s.w, s.h, s.t, { count: s.lowFx ? 60 : 130, groundY: ground(s) + 10, wind: -0.3, calm: s.calm }),
  labelOffset: (e) => ({ x: 0, y: -(((e.d.lh as number) || 60) + 16) }),
};

// ── 10. TYPE RUNNER: ROOFTOPS ───────────────────────────────────────────
interface Kite { x: number; y: number; col: string; ph: number }
const kites = (s: GameState) => mem<Kite[]>(s, "kites", () => Array.from({ length: 6 }, (_, i) => ({ x: hash(i * 3), y: 0.1 + hash(i * 7) * 0.3, col: ["#ff5c8a", "#ffb347", "#7fd8ff", "#b7f36b", "#c58cff", "#fff176"][i], ph: hash(i) * TAU })));

export const typeRunner: GameDef = {
  ...runnerRush,
  slug: "type-runner",
  bg: ["#120d2a", "#1d1640"],
  accent: "#ffb347",
  vignette: 0.5,
  intro: [
    { who: "Kiran", color: "#ffb347", text: "Old Delhi rooftops, Basant night. Kites everywhere, lanterns below, and I'm late for the terrace party." },
    { who: "Kiran", color: "#ffb347", text: "Short words are small hops over water tanks. Long words are big jumps across the gaps between houses." },
    { who: "Kiran", color: "#ffb347", text: "Lantern words give me a shield. Don't fall — three falls and the night is over." },
  ],
  waveLines: { 4: { who: "Kiran", color: "#ffb347", text: "Wider gaps ahead — long words only!" } },
  spawnOne: (s, api) => {
    const last = s.entities.filter((e) => !e.d.cleared).reduce((m, e) => Math.max(m, e.x), 0);
    if (last > s.w - 170) return;
    const r = Math.random();
    const kind = r < 0.1 ? "lantern" : r < 0.4 + s.wave * 0.03 ? "gap" : "tank";
    api.spawn({ kind, minLen: kind === "gap" ? 6 : 3, maxLen: kind === "gap" ? 11 : 6, x: s.w + 60, y: ground(s), r: kind === "gap" ? 40 : 18, d: { power: kind === "lantern" } });
  },
  onReach: (e, s, api) => {
    api.damage(1);
    api.float(s.playerX, ground(s) - 120, e.kind === "gap" ? "Fell!" : "Bonk!", "#ff6b80", 20);
    api.puff(s.playerX, ground(s), "#9e9e9e", 6);
  },
  onKill: (e, s, api) => {
    runnerKill(e, s, api);
    if (e.kind === "lantern") {
      s.shield = 15;
      api.ring(s.playerX, s.playerY, "#ffd678", 80);
      api.banner("Lantern shield", "Your next fall is forgiven");
    }
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    const gy = ground(s);
    const d = dist(s);
    c.fillStyle = vgrad(c, 0, gy, [[0, "#0a0720"], [0.65, "#2b1f55"], [1, "#6b2f6b"]]);
    c.fillRect(0, 0, w, gy);
    drawStars(c, stars(s, 110, 29), w, h * 0.7, t, 0, s.calm);
    // big moon
    const mx = w * 0.78, my = h * 0.2, mr = Math.min(50, h * 0.08);
    glow(c, mx, my, mr * 4, "#ffe7b0", 0.4);
    c.fillStyle = "#fff4d6";
    c.beginPath();
    c.arc(mx, my, mr, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(200,170,120,0.25)";
    c.beginPath();
    c.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.2, 0, TAU);
    c.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.14, 0, TAU);
    c.fill();
    // kites on long strings, swaying
    for (const kt of kites(s)) {
      const kx = ((kt.x * w + (s.calm ? 0 : Math.sin(t * 0.4 + kt.ph) * 40)) % w + w) % w;
      const ky = kt.y * h + (s.calm ? 0 : Math.sin(t * 0.9 + kt.ph) * 12);
      c.strokeStyle = "rgba(255,255,255,0.18)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(kx, ky + 12);
      c.quadraticCurveTo(kx - 40, ky + 120, kx - 80, gy - 60);
      c.stroke();
      c.save();
      c.translate(kx, ky);
      c.rotate(s.calm ? 0 : Math.sin(t * 1.6 + kt.ph) * 0.25);
      c.fillStyle = kt.col;
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(11, 0);
      c.lineTo(0, 14);
      c.lineTo(-11, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.3)";
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(0, 14);
      c.moveTo(-11, 0);
      c.lineTo(11, 0);
      c.stroke();
      c.strokeStyle = kt.col;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, 14);
      for (let i = 1; i <= 4; i++) c.lineTo(Math.sin(t * 6 + i) * 3, 14 + i * 5);
      c.stroke();
      c.restore();
    }
    // sky lanterns rising
    drawMotes(c, w, gy, t, { count: 8, color: "#ffb347", y0: h * 0.05, y1: gy - 80, rise: 12, size: 7, seed: 77, calm: s.calm || s.lowFx });
    // far city with domes and minarets
    const far = skylineLayer("tr-far", w, h * 0.3, { color: "#1d1540", window: "#ffcf73", seed: 51, minH: 0.25, maxH: 0.75, litRatio: 0.3, domes: true });
    const fo = (d * 0.1) % w;
    c.drawImage(far, -fo, gy - h * 0.42, w, h * 0.3);
    c.drawImage(far, w - fo - 0.5, gy - h * 0.42, w, h * 0.3);
    // mid rooftops with tanks and clotheslines
    const mid = cached("tr-mid", Math.max(w, 900), 140, (g, W, H) => {
      let x = 0;
      let i = 0;
      while (x < W) {
        const bw = 90 + hash(i * 5) * 80;
        const bh = H * (0.45 + hash(i * 2) * 0.5);
        g.fillStyle = "#170f33";
        g.fillRect(x, H - bh, bw - 1, bh);
        g.fillRect(x, H - 24, bw + 1, 24);
        if (hash(i * 9) > 0.4) {
          g.fillRect(x + bw * 0.6, H - bh - 18, 16, 18);
          g.fillRect(x + bw * 0.6 - 2, H - bh - 20, 20, 4);
        }
        g.fillStyle = "rgba(255,200,120,0.5)";
        if (hash(i * 4) > 0.5) g.fillRect(x + 10, H - bh + 14, 8, 10);
        x += bw;
        i++;
      }
    });
    const mw = Math.max(w, 900);
    const mo = (d * 0.4) % mw;
    c.drawImage(mid, -mo, gy - 140, mw, 140);
    c.drawImage(mid, mw - mo - 0.5, gy - 140, mw, 140);
    // our rooftop: parapet with bricks
    c.fillStyle = vgrad(c, gy, h, [[0, "#3a2c66"], [1, "#1f1640"]]);
    c.fillRect(0, gy, w, h - gy);
    c.fillStyle = "rgba(0,0,0,0.25)";
    const bo = d % 30;
    for (let x = -bo; x < w; x += 30) c.fillRect(x, gy, 1, 12);
    c.fillRect(0, gy + 12, w, 1);
    // clothesline swaying near the camera
    const co = (d * 1.0) % (w + 400);
    const cx0 = w + 200 - co;
    c.strokeStyle = "rgba(255,255,255,0.25)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cx0, gy - 70);
    c.quadraticCurveTo(cx0 + 90, gy - 50, cx0 + 180, gy - 70);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const px = cx0 + 25 + i * 40;
      const py = gy - 62 + Math.sin((i / 4) * Math.PI) * 8;
      const sway = s.calm ? 0 : Math.sin(t * 3 + i) * 0.15;
      c.save();
      c.translate(px, py);
      c.rotate(sway);
      c.fillStyle = ["#e91e63", "#ffeb3b", "#03a9f4", "#8bc34a"][i];
      c.fillRect(-9, 0, 18, 22);
      c.restore();
    }
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    const y = ground(s);
    if (e.kind === "gap") {
      const gw = 90 * k;
      c.fillStyle = vgrad(c, y, s.h, [[0, "#05031a"], [1, "#000"]]);
      c.fillRect(e.x - gw / 2, y - 1, gw, s.h - y + 2);
      // building walls inside the gap
      c.fillStyle = "#2a1f55";
      c.fillRect(e.x - gw / 2, y, 6, s.h - y);
      c.fillRect(e.x + gw / 2 - 6, y, 6, s.h - y);
      // a street light far below
      glow(c, e.x, s.h - 8, 26, "#ffb347", 0.5);
    } else if (e.kind === "lantern") {
      const sway = s.calm ? 0 : Math.sin(s.t * 2 + e.id) * 0.2;
      c.save();
      c.translate(e.x, y - 80 * k);
      c.rotate(sway);
      c.strokeStyle = "rgba(255,255,255,0.4)";
      c.beginPath();
      c.moveTo(0, -30);
      c.lineTo(0, 0);
      c.stroke();
      glow(c, 0, 18 * k, 46 * k, "#ffb347", 0.75);
      c.fillStyle = vgrad(c, 0, 36 * k, [[0, "#ffe082"], [1, "#ff7043"]]);
      roundRectPath(c, -12 * k, 0, 24 * k, 34 * k, 10 * k);
      c.fill();
      c.strokeStyle = "rgba(160,60,20,0.6)";
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(-12 * k, i * 8.5 * k);
        c.lineTo(12 * k, i * 8.5 * k);
        c.stroke();
      }
      c.restore();
    } else {
      // black plastic water tank on a stand
      c.save();
      c.translate(e.x, y);
      c.scale(k, k);
      c.fillStyle = "#555";
      c.fillRect(-18, -12, 4, 12);
      c.fillRect(14, -12, 4, 12);
      c.fillStyle = vgrad(c, -52, -12, [[0, "#3a3a3a"], [1, "#111"]]);
      roundRectPath(c, -20, -52, 40, 42, 8);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.12)";
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-20, -42 + i * 11);
        c.lineTo(20, -42 + i * 11);
        c.stroke();
      }
      c.fillStyle = "#222";
      c.beginPath();
      c.ellipse(0, -53, 12, 4, 0, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.15)";
      c.fillRect(-14, -48, 4, 30);
      c.restore();
    }
    e.d.lh = (e.kind === "lantern" ? 104 : e.kind === "gap" ? 30 : 60) * k;
    if (tgt && !e.d.cleared) reticle(c, e.x, y - (e.kind === "lantern" ? 62 : 28) * k, 44 * k, s.t, "#ffb347", s.calm);
  },
  drawPlayer: (c, s) =>
    drawHero(c, s, { skin: SKIN.wheat, hair: "#1a120e", hairStyle: "braid", top: "#ffb347", bottom: "#5e35b1", shoes: "#ffffff", scarf: "#ff5c8a" }),
  drawFg: undefined,
  labelOffset: (e) => ({ x: 0, y: -(((e.d.lh as number) || 60) + 16) }),
};

void clamp;
void rgba;
