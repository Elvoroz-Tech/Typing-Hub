import type { Entity, GameDef, GameState } from "../core/types";
import {
  TAU, approach, bulbString, cached, clamp, darken, drawClouds, drawMotes, drawPerson, drawStars, flame, glow, groundShadow, hash, lerp, lighten,
  makeStars, mem, reticle, ridgeLayer, rgba, roundRectPath, sizeK, skylineLayer, vgrad, SKIN, type Look, type Star,
} from "../core/art";

/** Orders for the dhaba / buffet games — dealt like a deck (games/core/deck.ts), so none repeats until all have been served. */
const DISHES = [
  "paneer", "dal", "roti", "naan", "lassi", "chai", "paratha", "rajma", "chole", "pulao", "biryani", "kheer", "samosa", "pakora", "raita", "kulfi",
  "dosa", "idli", "vada", "halwa", "poha", "upma", "thali", "korma", "tikka", "kebab", "papad", "achar", "jeera", "masala", "khichdi", "kadhi",
  "bhature", "kulcha", "uttapam", "sambar", "rasam", "chutney", "dhokla", "khandvi", "thepla", "undhiyu", "litti", "chokha", "momos", "thukpa",
  "bhaji", "misal", "vadapav", "pavbhaji", "aloo", "gobi", "bhindi", "baingan", "saag", "makki", "palak", "matar", "methi", "keema", "nihari",
  "haleem", "pasanda", "kofta", "malai", "tandoori", "chaat", "golgappa", "bhel", "puri", "kachori", "appam", "stew", "pongal", "bisibele",
  "lemonrice", "curdrice", "puliyogare", "avial", "thoran", "kootu", "dalma", "pakhala", "khaman", "handvo", "dabeli", "sabudana", "jalfrezi",
  "vindaloo", "xacuti", "sorpotel", "shorba", "falooda", "sharbat", "nimbu", "jaljeera", "buttermilk", "coffee",
];
const SWEETS = [
  "ladoo", "barfi", "jalebi", "rasgulla", "peda", "halwa", "katli", "jamun", "rasmalai", "sandesh", "kheer", "imarti", "ghevar", "modak", "chikki",
  "papdi", "malpua", "petha", "soanpapdi", "kalakand", "mysorepak", "balushahi", "shrikhand", "basundi", "payasam", "phirni", "gajak", "rewari",
  "chamcham", "cham", "mohanthal", "kajukatli", "besan", "motichoor", "boondi", "gujiya", "karanji", "anarsa", "puranpoli", "sheera", "kesari",
  "adhirasam", "pootharekulu", "mishti", "doi", "khaja", "lavang", "rabri", "kulfi", "falooda", "shahi", "tukda", "dodha", "sohan", "pinni",
];
const stars = (s: GameState, n: number, seed = 1) => mem<Star[]>(s, `stars${n}:${seed}`, () => makeStars(n, seed));

/** A little food illustration — bowl, flatbread, glass or plate — picked from the dish name. */
function drawDish(c: CanvasRenderingContext2D, x: number, y: number, size: number, word: string, t: number, steam = true) {
  const h = hash(word.length * 7 + word.charCodeAt(0));
  const kind = /roti|naan|paratha|dosa|papad/.test(word) ? "bread" : /lassi|chai|kulfi/.test(word) ? "glass" : /samosa|pakora|vada|idli|tikka|kebab/.test(word) ? "snack" : "bowl";
  c.save();
  c.translate(x, y);
  c.scale(size / 30, size / 30);
  if (kind === "glass") {
    c.fillStyle = "rgba(255,255,255,0.35)";
    roundRectPath(c, -8, -14, 16, 24, 3);
    c.fill();
    c.fillStyle = word === "chai" ? "#b5763c" : word === "kulfi" ? "#f6e3b4" : "#f8f3e6";
    roundRectPath(c, -7, -8, 14, 17, 2);
    c.fill();
  } else if (kind === "bread") {
    c.fillStyle = "#e9e5da";
    c.beginPath();
    c.ellipse(0, 6, 15, 5, 0, 0, TAU);
    c.fill();
    c.fillStyle = word === "dosa" ? "#d9a441" : "#d8a860";
    c.beginPath();
    c.ellipse(0, 1, 12, 6, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(120,70,20,0.35)";
    for (let i = 0; i < 4; i++) c.fillRect(-7 + i * 4, -1 + (i % 2) * 2, 2, 2);
  } else if (kind === "snack") {
    c.fillStyle = "#e9e5da";
    c.beginPath();
    c.ellipse(0, 6, 15, 5, 0, 0, TAU);
    c.fill();
    c.fillStyle = word === "idli" ? "#f6f1e3" : "#c9822e";
    for (const dx of [-6, 0, 6]) {
      c.beginPath();
      if (word === "samosa") {
        c.moveTo(dx - 5, 4);
        c.lineTo(dx, -6);
        c.lineTo(dx + 5, 4);
      } else c.ellipse(dx, 0, 5, 4, 0, 0, TAU);
      c.fill();
    }
  } else {
    // bowl of curry / rice
    const col = ["#d9822b", "#a8431f", "#f2c94c", "#7aa33c", "#f3e7c9", "#c0392b"][Math.floor(h * 6)];
    c.fillStyle = "#8a8f98";
    c.beginPath();
    c.ellipse(0, 0, 13, 4.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(0, -0.5, 11, 3.4, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#b8bdc6";
    c.beginPath();
    c.moveTo(-13, 0);
    c.quadraticCurveTo(0, 18, 13, 0);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.5)";
    c.fillRect(-2, -2, 2, 1.5);
    c.fillStyle = "#2e7d32";
    c.fillRect(3, -2, 2, 1.5);
  }
  if (steam) {
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.lineWidth = 1.4;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      const ph = t * 2 + i;
      c.moveTo(i * 5, -8);
      c.bezierCurveTo(i * 5 + Math.sin(ph) * 3, -14, i * 5 - Math.sin(ph) * 3, -18, i * 5 + Math.sin(ph + 1) * 2, -24);
      c.stroke();
    }
  }
  c.restore();
}

// ── 5. DHABA RUSH (restaurant) ──────────────────────────────────────────
const SEATS = 5;
const counterY = (s: GameState) => s.h * 0.62;
function guestLook(e: Entity): Look {
  const h = e.d.hue as number;
  const tone = [SKIN.light, SKIN.wheat, SKIN.tan, SKIN.brown, SKIN.deep][e.id % 5];
  if (e.kind === "trucker") return { skin: tone, hair: "#1f1a17", hairStyle: "turban", hat: ["#e65100", "#c62828", "#f9a825", "#1565c0"][e.id % 4], top: "#5d4037", bottom: "#333", beard: "beard", build: 1.25 };
  if (e.kind === "boss") return { skin: SKIN.light, hair: "#3b2a1a", hairStyle: "beret", hat: "#4a148c", top: "#212121", bottom: "#333", glasses: true, scarf: "#ce93d8", build: 1.05 };
  const styles = ["short", "long", "bun", "spiky", "braid", "cap"] as const;
  return { skin: tone, hair: ["#1f1a17", "#3b2a1a", "#5a4632", "#2b2b2b"][e.id % 4], hairStyle: styles[e.id % styles.length], hat: "#1e88e5", top: `#${Math.floor(lerp(0x55, 0xcc, hash(h)) ).toString(16).padStart(2, "0")}${Math.floor(lerp(0x55, 0xbb, hash(h + 1))).toString(16).padStart(2, "0")}${Math.floor(lerp(0x55, 0xcc, hash(h + 2))).toString(16).padStart(2, "0")}`, bottom: "#333", beard: e.id % 3 === 0 ? "mustache" : "none" };
}

export const dhabaRush: GameDef = {
  slug: "typing-restaurant",
  bg: ["#2b1a0c", "#3d2410"],
  accent: "#ffcf5c",
  lives: 5,
  vignette: 0.4,
  intro: [
    { who: "Pappu", color: "#ffcf5c", text: "Pappu's Dhaba, NH-44. Sunday. The trucks are lining up and my cook ran off to his cousin's wedding." },
    { who: "Trucker Tony", color: "#ff9a5c", text: "Oye Pappu! Two paneer, one lassi, and make it fast — Ludhiana by sunset!" },
    { who: "Pappu", color: "#ffcf5c", text: "Type an order to cook it. Customers who wait too long walk out angry. Big orders tip big." },
    { who: "Food Critic", color: "#c58cff", text: "I'll be watching. One typo and my review writes itself." },
  ],
  waveLines: { 3: { who: "Pappu", color: "#ffcf5c", text: "Lunch rush! Faster, faster!" }, 5: { who: "Food Critic", color: "#c58cff", text: "My turn. I'll take the full thali — every item, in order." } },
  winWave: 8,
  bossEvery: 5,
  waveGoal: (w) => 8 + w * 2,
  spawnEvery: (s) => Math.max(0.9, 2.6 - s.wave * 0.18),
  maxAlive: () => SEATS,
  setup: (s) => { s.g.tips = 0; s.g.px = s.w / 2; },
  spawnOne: (s, api) => {
    const taken = new Set(s.entities.map((e) => e.d.seat as number));
    const free = [...Array(SEATS).keys()].filter((i) => !taken.has(i));
    if (!free.length) return;
    const seat = free[Math.floor(Math.random() * free.length)];
    const trucker = Math.random() < 0.25;
    const final = s.hindi || s.g.exam ? api.word(2, 6) : api.themed(DISHES, 2, 9);
    const patience = (trucker ? 11 : 9) - Math.min(4, s.wave * 0.4);
    api.spawn({ kind: trucker ? "trucker" : "guest", word: final, x: ((seat + 0.5) / SEATS) * s.w, y: counterY(s), r: 26, d: { seat, patience, max: patience, hue: Math.floor(Math.random() * 360) } });
  },
  spawnBoss: (s, api) => {
    // The big family order: several different dishes, never the same list twice in a row.
    const chain = s.hindi || s.g.exam ? api.sentence(5) : Array.from({ length: 4 + Math.floor(s.wave / 5) }, () => api.themed(DISHES, 3, 8));
    api.spawn({ kind: "boss", word: chain.shift()!, chain, x: s.w / 2, y: counterY(s), r: 34, d: { seat: 2, patience: 30, max: 30, hue: 280 } });
  },
  move: (e, s, dt) => {
    e.d.patience = (e.d.patience as number) - dt;
    return (e.d.patience as number) <= 0;
  },
  deathStyle: () => "fade",
  onReach: (e, s, api) => {
    api.float(e.x, e.y - 110, "Walked out!", "#ff6b80", 18);
    api.puff(e.x, e.y - 90, "#9e9e9e", 6);
    api.damage(e.kind === "boss" ? 2 : 1);
  },
  onType: (e, s, api) => {
    if (Math.random() < 0.4) api.sparks(s.w / 2, s.h - 40, "#ffb347", 2, 120);
  },
  onKill: (e, s, api) => {
    const left = (e.d.patience as number) / (e.d.max as number);
    const tip = Math.round((e.kind === "trucker" ? 20 : 10) * (0.5 + left));
    s.coins += tip;
    s.score += tip * 5;
    e.d.served = true;
    api.float(e.x, e.y - 120, `Tip ₹${tip}`, "#ffcf5c", 16);
    api.sfx.play("coin");
    for (let i = 0; i < 3; i++) s.particles.push({ x: e.x + (i - 1) * 10, y: e.y - 90, vx: (i - 1) * 20, vy: -60, life: 1, max: 1, color: "#ff6b9a", size: 6, shape: "star", rot: 0, vr: 2 });
    api.burst(e.x, e.y - 30, "#ffcf5c", 10, 140);
  },
  update: (s, dt) => {
    const tgt = s.entities.find((e) => e.id === s.targetId);
    const want = tgt ? tgt.x : s.w / 2;
    const prev = (s.g.px as number) ?? s.w / 2;
    s.g.px = approach(prev, want, 4, dt);
    s.g.pv = Math.abs((s.g.px as number) - prev) / Math.max(dt, 0.001);
    s.playerX = s.g.px as number;
    s.playerY = s.h - 60;
    // tandoor smoke
    if (!s.calm && Math.random() < dt * 2.5) s.particles.push({ x: s.w * 0.86 + (Math.random() - 0.5) * 20, y: s.h - 92, vx: 4, vy: -26, life: 2, max: 2, color: "#bdbdbd", size: 8, shape: "smoke", drag: 0.3 });
  },
  hudExtra: (s) => `Tips ₹${s.coins}`,
  drawBg: (c, s) => {
    const { w, h, t } = s;
    // dusk sky beyond the dhaba
    c.fillStyle = vgrad(c, 0, h * 0.5, [[0, "#2b1d3f"], [0.6, "#a8505a"], [1, "#f29b5c"]]);
    c.fillRect(0, 0, w, h * 0.5);
    c.drawImage(ridgeLayer("dhaba-hills", w, h * 0.16, { color: "#3e2a35", peaks: 4, rough: 0.4, base: 0.7, seed: 8 }), 0, h * 0.24, w, h * 0.16);
    // highway with passing decorated trucks
    const roadY = h * 0.36;
    c.fillStyle = "#2a2626";
    c.fillRect(0, roadY, w, h * 0.06);
    c.fillStyle = "rgba(255,230,150,0.5)";
    for (let x = ((-t * 60) % 40) - 40; x < w; x += 40) c.fillRect(x, roadY + h * 0.03, 18, 2);
    for (let i = 0; i < 2; i++) {
      const tw = 120;
      const span = w + tw * 2;
      const tx = ((t * (55 + i * 25) + i * span * 0.5) % span) - tw;
      const ty = roadY + h * 0.045;
      const cols = ["#e65100", "#1565c0"];
      c.fillStyle = cols[i];
      roundRectPath(c, tx, ty - 44, 80, 40, 4);
      c.fill();
      // painted trim
      c.fillStyle = "#ffd54f";
      c.fillRect(tx + 4, ty - 40, 72, 4);
      for (let k = 0; k < 6; k++) {
        c.fillStyle = ["#e91e63", "#4caf50", "#ffeb3b"][k % 3];
        c.beginPath();
        c.arc(tx + 10 + k * 12, ty - 24, 3, 0, TAU);
        c.fill();
      }
      c.fillStyle = "#37474f";
      roundRectPath(c, tx + 80, ty - 32, 28, 28, 4);
      c.fill();
      c.fillStyle = "#90caf9";
      c.fillRect(tx + 88, ty - 28, 16, 10);
      c.fillStyle = "#111";
      for (const wx of [tx + 18, tx + 60, tx + 94]) {
        c.beginPath();
        c.arc(wx, ty - 3, 7, 0, TAU);
        c.fill();
      }
      glow(c, tx + 108, ty - 12, 16, "#fff3b0", 0.7);
    }
    // inside the dhaba: back wall
    const wallTop = h * 0.42;
    c.fillStyle = vgrad(c, wallTop, h, [[0, "#6d3f1f"], [1, "#3a210f"]]);
    c.fillRect(0, wallTop, w, h - wallTop);
    // window openings show the highway
    c.fillStyle = "#4a2a12";
    c.fillRect(0, wallTop - 4, w, 8);
    // menu chalkboard
    const mw = Math.min(230, w * 0.28);
    const menu = cached("dhaba-menu", mw, 120, (g, W, H) => {
      g.fillStyle = "#5a3a1e";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#1f3a2a";
      g.fillRect(6, 6, W - 12, H - 12);
      g.fillStyle = "#ffe08a";
      g.font = '800 15px "Bricolage Grotesque Variable", sans-serif';
      g.textAlign = "left";
      g.fillText("PAPPU DA DHABA", 16, 28);
      g.fillStyle = "#e9f5d8";
      g.font = '500 12px "Atkinson Hyperlegible Next", sans-serif';
      ["Dal makhani  ₹120", "Paneer tikka  ₹180", "Lassi  ₹50", "Chai  ₹15"].forEach((tx, i) => g.fillText(tx, 16, 50 + i * 16));
    });
    c.drawImage(menu, w * 0.04, wallTop + 14, mw, 120);
    // shelf with jars
    const sx = w * 0.62;
    c.fillStyle = "#4a2c14";
    c.fillRect(sx, wallTop + 70, Math.min(260, w * 0.3), 6);
    for (let i = 0; i < 6; i++) {
      const jx = sx + 12 + i * Math.min(40, w * 0.045);
      c.fillStyle = ["#e65100", "#f9a825", "#c62828", "#558b2f"][i % 4];
      roundRectPath(c, jx, wallTop + 46, 18, 24, 4);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.25)";
      c.fillRect(jx + 3, wallTop + 50, 3, 14);
      c.fillStyle = "#8d6e63";
      c.fillRect(jx - 1, wallTop + 43, 20, 5);
    }
    // tin roof edge and swaying string lights
    c.fillStyle = vgrad(c, 0, 26, [[0, "#9e9e9e"], [1, "#616161"]]);
    c.fillRect(0, 0, w, 22);
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let x = 0; x < w; x += 14) c.fillRect(x, 0, 6, 22);
    const cols = ["#ffcf5c", "#ff7a59", "#7fd8ff", "#7ddc7a", "#ff6b9a"];
    bulbString(c, -10, 26, w * 0.5, 30, 28, 10, cols, t, s.calm);
    bulbString(c, w * 0.5, 30, w + 10, 26, 30, 10, cols, t + 1, s.calm);
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    const p = clamp((e.d.patience as number) / (e.d.max as number));
    const dying = e.d.dying as number | undefined;
    const served = !!e.d.served;
    const height = 150 * k * (e.kind === "boss" ? 1.1 : 1);
    e.d.lh = height * 0.78;
    const mood = served ? (dying !== undefined && dying > 0.3 ? "happy" : "eating") : e.d.reached ? "angry" : p > 0.6 ? "happy" : p > 0.3 ? "neutral" : "angry";
    // seated: feet hidden below the counter line
    const bob = s.calm ? 0 : p < 0.3 && !served ? Math.sin(s.t * 14 + e.id) * 1.2 : 0;
    drawPerson(c, e.x + bob, e.y + height * 0.4, height, guestLook(e), {
      t: s.t, seed: e.id, face: e.x < s.w / 2 ? 1 : -1, seated: true,
      arms: served ? "hold" : p < 0.3 ? "up" : "rest",
      mood, hit: (e.d.hk as number) || 0, calm: s.calm,
    });
    if (e.kind === "boss" && !served) {
      // critic's notebook
      c.fillStyle = "#fafafa";
      c.fillRect(e.x + 18 * k, e.y - height * 0.32, 16 * k, 20 * k);
      c.strokeStyle = "#7e57c2";
      c.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(e.x + 20 * k, e.y - height * 0.32 + (4 + i * 4) * k);
        c.lineTo(e.x + 32 * k, e.y - height * 0.32 + (4 + i * 4) * k);
        c.stroke();
      }
    }
    // anger steam
    if (!served && p < 0.3 && !s.calm) {
      c.strokeStyle = "rgba(255,255,255,0.6)";
      c.lineWidth = 2;
      for (const dx of [-10, 10]) {
        const ph = (s.t * 3 + dx) % 1;
        c.globalAlpha = 1 - ph;
        c.beginPath();
        c.moveTo(e.x + dx * k, e.y - height * 0.62 - ph * 18);
        c.quadraticCurveTo(e.x + dx * k + 5, e.y - height * 0.62 - ph * 18 - 6, e.x + dx * k, e.y - height * 0.62 - ph * 18 - 12);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    // served plate on the counter
    if (served) drawDish(c, e.x, counterY(s) + 2, 30 * k, e.word, s.t);
    // patience ring + bar
    if (!served && dying === undefined) {
      const bw = 64 * k;
      const by = counterY(s) + 34 * k;
      c.fillStyle = "rgba(0,0,0,0.45)";
      roundRectPath(c, e.x - bw / 2, by, bw, 8, 4);
      c.fill();
      c.fillStyle = p > 0.6 ? "#7ddc7a" : p > 0.3 ? "#ffcf5c" : "#ff6b80";
      roundRectPath(c, e.x - bw / 2, by, Math.max(8, bw * p), 8, 4);
      c.fill();
      // ordered dish thought bubble
      const bx = e.x + (e.x < s.w / 2 ? 34 : -34) * k;
      const byb = e.y - height * 0.78;
      c.fillStyle = "rgba(255,255,255,0.92)";
      c.beginPath();
      c.arc(bx, byb, 17 * k, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(lerp(bx, e.x, 0.5), byb + 18 * k, 4 * k, 0, TAU);
      c.fill();
      drawDish(c, bx, byb + 3 * k, 22 * k, e.word, s.t, false);
    }
    if (tgt) reticle(c, e.x, e.y - height * 0.35, 46 * k, s.t, "#ffcf5c", s.calm);
  },
  drawPlayer: (c, s) => {
    const { w, h, t } = s;
    const k = sizeK(s);
    const cy = counterY(s);
    // counter front (drawn after guests so it hides their legs)
    const counter = cached("dhaba-counter", w, h - cy, (g, W, H) => {
      g.fillStyle = vgrad(g, 0, 26, [[0, "#b07a45"], [1, "#7a4a24"]]);
      g.fillRect(0, 0, W, 26);
      g.fillStyle = vgrad(g, 26, H, [[0, "#6b3f1e"], [1, "#3a210f"]]);
      g.fillRect(0, 26, W, H - 26);
      g.strokeStyle = "rgba(0,0,0,0.18)";
      g.lineWidth = 1;
      for (let i = 0; i < 40; i++) {
        const y = 4 + hash(i) * 18;
        g.beginPath();
        g.moveTo(hash(i * 3) * W, y);
        g.quadraticCurveTo(hash(i * 3) * W + 40, y + 2, hash(i * 3) * W + 90, y);
        g.stroke();
      }
      for (let x = 0; x < W; x += 70) {
        g.fillStyle = "rgba(0,0,0,0.2)";
        g.fillRect(x, 30, 2, H);
      }
    });
    c.drawImage(counter, 0, cy, w, h - cy);
    // things on the counter: steel glasses, a jug and a napkin box
    for (let i = 0; i < 3; i++) {
      const gx = w * (0.1 + i * 0.4) + 30;
      c.fillStyle = vgrad(c, cy - 16, cy, [[0, "#eceff1"], [1, "#90a4ae"]]);
      roundRectPath(c, gx, cy - 16 * k, 10 * k, 16 * k, 2);
      c.fill();
      roundRectPath(c, gx + 14 * k, cy - 14 * k, 9 * k, 14 * k, 2);
      c.fill();
    }
    c.fillStyle = "#c62828";
    roundRectPath(c, w * 0.7, cy - 14 * k, 22 * k, 14 * k, 3);
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(w * 0.7 + 5 * k, cy - 18 * k, 12 * k, 5 * k);
    // painted sign on the counter front
    c.save();
    c.font = `800 ${Math.round(18 * k)}px "Bricolage Grotesque Variable", sans-serif`;
    c.textAlign = "center";
    c.fillStyle = "rgba(255,213,79,0.85)";
    c.fillText("SHUDH DESI KHANA", Math.max(w * 0.26, 128 * k), cy + 70 * k);
    c.strokeStyle = "rgba(255,213,79,0.5)";
    c.lineWidth = 2;
    c.strokeRect(Math.max(w * 0.26, 128 * k) - 120 * k, cy + 46 * k, 240 * k, 36 * k);
    c.restore();
    // floor
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(0, h - 26, w, 26);
    // tandoor with fire
    const tx = w * 0.86;
    const ty = h - 54;
    c.fillStyle = vgrad(c, ty - 40, ty + 30, [[0, "#c56a3a"], [1, "#7a3a1a"]]);
    c.beginPath();
    c.ellipse(tx, ty, 48 * k, 34 * k, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#2a1208";
    c.beginPath();
    c.ellipse(tx, ty - 22 * k, 30 * k, 9 * k, 0, 0, TAU);
    c.fill();
    flame(c, tx - 8, ty - 20 * k, 18 * k, t, 1, s.calm);
    flame(c, tx + 8, ty - 20 * k, 14 * k, t, 2, s.calm);
    // Pappu with his tray, walking toward the order
    const moving = ((s.g.pv as number) || 0) > 20;
    groundShadow(c, s.playerX, h - 6, 34 * k, 0.4);
    drawPerson(c, s.playerX, h - 6, 150 * k, { skin: SKIN.tan, hair: "#1f1a17", hairStyle: "short", top: "#f5f5f5", bottom: "#37474f", beard: "mustache", scarf: "#e53935", build: 1.2, belt: "#5d4037" }, { t, run: moving ? 0.7 : 0, cadence: 2, face: ((s.g.px as number) || 0) <= (s.entities.find((e) => e.id === s.targetId)?.x ?? s.playerX) ? 1 : -1, arms: "tray", mood: s.lives <= 2 ? "scared" : "happy", calm: s.calm, seed: 9 }, (g) => {
      g.fillStyle = "#b0bec5";
      g.beginPath();
      g.ellipse(4, -2, 22, 5, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#eceff1";
      g.beginPath();
      g.ellipse(4, -4, 19, 3.5, 0, 0, TAU);
      g.fill();
      const tgt = s.entities.find((e) => e.id === s.targetId);
      if (tgt && tgt.typed > 0) drawDish(g, 4, -10, 22, tgt.word, t, true);
    });
  },
  labelOffset: (e) => ({ x: 0, y: -(((e.d.lh as number) || 90) + 6) }),
};

// ── 6. BUBBLE BUFFET ────────────────────────────────────────────────────
export const bubbleBuffet: GameDef = {
  slug: "bubble-buffet",
  bg: ["#0d2235", "#123047"],
  accent: "#7fd8ff",
  lives: 4,
  vignette: 0.5,
  intro: [
    { who: "Caterer Kamla", color: "#7fd8ff", text: "Sharma-ji's daughter's wedding, 800 guests, and the magician's bubble trick went horribly right — every dish is floating away!" },
    { who: "Caterer Kamla", color: "#7fd8ff", text: "Type a dish to pop its bubble onto a plate. Gold bubbles are worth double." },
    { who: "Caterer Kamla", color: "#7fd8ff", text: "Careful — red thorn bubbles are full of chilli. Don't pop those. Let them float away." },
  ],
  waveGoal: (w) => 10 + w * 3,
  spawnEvery: (s) => Math.max(0.5, 1.6 - s.wave * 0.1),
  maxAlive: (s) => Math.min(10, 4 + s.wave),
  setup: (s) => { s.g.kx = s.w / 2; s.g.plates = 0; },
  spawnOne: (s, api) => {
    const r = Math.random();
    const kind = r < 0.12 ? "thorn" : r < 0.24 ? "gold" : "bubble";
    const word = s.hindi || s.g.exam ? api.word(2, 6) : api.themed(DISHES, 2, 9);
    api.spawn({ kind, word, x: api.rand(50, s.w - 50), y: s.h + 30, vy: -(38 + s.wave * 3), r: 24, d: { trap: kind === "thorn", wob: Math.random() * TAU } });
  },
  isTrap: (e) => e.kind === "thorn",
  move: (e, s, dt) => {
    e.y += e.vy * dt;
    e.x += Math.sin(s.t * 1.5 + (e.d.wob as number)) * 20 * dt;
    if (e.y < -30) {
      if (e.kind === "thorn") { e.dead = true; e.d.escaped = true; return false; }
      return true;
    }
    return false;
  },
  deathStyle: (e) => (e.d.escaped ? "fade" : e.d.reached ? "fade" : "burst"),
  onKill: (e, s, api) => {
    if (e.kind === "gold") { s.score += [...e.word].length * 10; api.float(e.x, e.y, "Double!", "#ffd84d", 18); api.confetti(e.x, e.y, 14); }
    const col = e.kind === "gold" ? "#ffd84d" : "#bfefff";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      s.particles.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.5, max: 0.5, color: col, size: 3, shape: "drop", gravity: 300 });
    }
    api.ring(e.x, e.y, col, 50);
    s.g.kx = e.x;
    s.g.plates = ((s.g.plates as number) || 0) + 1;
    s.g.catchT = s.t;
  },
  update: (s, dt) => {
    s.playerX = approach(s.playerX || s.w / 2, (s.g.kx as number) ?? s.w / 2, 3, dt);
    s.playerY = s.h - 40;
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h, [[0, "#0b1a33"], [0.6, "#1a3a5c"], [1, "#2a1f3d"]]);
    c.fillRect(0, 0, w, h);
    drawStars(c, stars(s, 50, 13), w, h * 0.4, t, 0, s.calm);
    // mandap silhouette with warm glow
    glow(c, w / 2, h * 0.62, Math.min(w, h) * 0.45, "#ff9a3c", 0.25);
    const m = cached("bb-mandap", 360, 220, (g) => {
      g.fillStyle = "#1a1030";
      for (const px of [40, 320]) g.fillRect(px - 6, 60, 12, 160);
      g.beginPath();
      g.moveTo(20, 64);
      g.quadraticCurveTo(180, -10, 340, 64);
      g.lineTo(340, 76);
      g.lineTo(20, 76);
      g.fill();
      g.beginPath();
      g.arc(180, 30, 22, Math.PI, TAU);
      g.fill();
      g.fillStyle = "rgba(255,190,90,0.6)";
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(40 + i * 35, 82 + (i % 2) * 6, 4, 0, TAU);
        g.fill();
      }
    });
    c.drawImage(m, w / 2 - 180, h * 0.5, 360, 220);
    // guests at round tables (silhouettes)
    const tables = cached("bb-tables", w, 120, (g, W, H) => {
      for (let i = 0; i < Math.ceil(W / 150); i++) {
        const x = 60 + i * 150 + (i % 2) * 30;
        g.fillStyle = "#120c22";
        g.beginPath();
        g.ellipse(x, H - 30, 52, 12, 0, 0, TAU);
        g.fill();
        for (let k = 0; k < 4; k++) {
          const gx = x - 45 + k * 30;
          g.beginPath();
          g.arc(gx, H - 62, 9, 0, TAU);
          g.fill();
          roundRectPath(g, gx - 11, H - 54, 22, 26, 8);
          g.fill();
        }
      }
    });
    c.drawImage(tables, 0, h - 150, w, 120);
    // canopy drapes
    const drapes = cached("bb-drapes", w, 70, (g, W) => {
      const n = Math.ceil(W / 60);
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? "#b71c1c" : "#f9a825";
        g.beginPath();
        g.moveTo(i * 60, 0);
        g.lineTo(i * 60 + 60, 0);
        g.quadraticCurveTo(i * 60 + 30, 70, i * 60, 0);
        g.fill();
      }
      g.fillStyle = "#6d0f0f";
      g.fillRect(0, 0, W, 8);
    });
    c.drawImage(drapes, 0, 0, w, 70);
    // marigold garlands swaying
    for (let i = 0; i < 5; i++) {
      const gx = ((i + 0.5) / 5) * w;
      const sway = s.calm ? 0 : Math.sin(t * 1.4 + i) * 6;
      for (let k = 0; k < 9; k++) {
        c.fillStyle = k % 3 === 2 ? "#ffecb3" : "#ff8f00";
        c.beginPath();
        c.arc(gx + sway * (k / 9), 40 + k * 9, 4.2, 0, TAU);
        c.fill();
      }
    }
    bulbString(c, 0, 80, w, 80, 40, 22, ["#fff3c4", "#ffe082"], t, s.calm, "rgba(255,255,255,0.15)");
    drawMotes(c, w, h, t, { count: 10, color: "#ffd27a", y0: h * 0.2, y1: h * 0.8, rise: 6, size: 5, calm: s.calm || s.lowFx });
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    const r = e.r * k * 1.35;
    e.d.lh = r;
    const wob = s.calm ? 0 : Math.sin(s.t * 3 + (e.d.wob as number)) * 0.06;
    const col = e.kind === "thorn" ? "#ff5a6e" : e.kind === "gold" ? "#ffd84d" : "#a0e1ff";
    c.save();
    c.translate(e.x, e.y);
    c.scale(1 + wob, 1 - wob);
    // the dish inside
    if (e.kind === "thorn") {
      // a chilli
      c.fillStyle = "#e53935";
      c.beginPath();
      c.moveTo(-r * 0.4, -r * 0.2);
      c.quadraticCurveTo(r * 0.5, -r * 0.3, r * 0.35, r * 0.4);
      c.quadraticCurveTo(r * 0.1, -r * 0.05, -r * 0.4, -r * 0.2);
      c.fill();
      c.fillStyle = "#43a047";
      c.fillRect(-r * 0.5, -r * 0.28, r * 0.15, r * 0.12);
    } else drawDish(c, 0, r * 0.12, r * 0.9, e.word, s.t, false);
    // iridescent film
    const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, "rgba(255,255,255,0.05)");
    g.addColorStop(0.75, rgba(col, 0.12));
    g.addColorStop(1, rgba(col, 0.55));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    const hue = (s.t * 60 + e.id * 40) % 360;
    c.strokeStyle = `hsla(${hue},90%,75%,0.5)`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r - 1, -0.3, 1.6);
    c.stroke();
    c.strokeStyle = rgba(col, 0.9);
    c.lineWidth = tgt ? 3 : 1.5;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
    // specular highlight
    c.fillStyle = "rgba(255,255,255,0.8)";
    c.beginPath();
    c.ellipse(-r * 0.38, -r * 0.42, r * 0.18, r * 0.1, -0.7, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(r * 0.35, r * 0.4, r * 0.05, 0, TAU);
    c.fill();
    if (e.kind === "thorn") {
      c.strokeStyle = "rgba(255,90,110,0.95)";
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + (s.calm ? 0 : s.t);
        c.beginPath();
        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
        c.stroke();
      }
    }
    if (e.kind === "gold") glow(c, 0, 0, r * 1.6, "#ffd84d", 0.4 + 0.2 * Math.sin(s.t * 5));
    c.restore();
    if (tgt) reticle(c, e.x, e.y, r + 10, s.t, "#ffd84d", s.calm);
  },
  drawPlayer: (c, s) => {
    const k = sizeK(s);
    const caught = s.t - ((s.g.catchT as number) ?? -9) < 0.3;
    drawPerson(c, s.playerX, s.h - 4, 120 * k, { skin: SKIN.wheat, hair: "#1f1a17", hairStyle: "bun", top: "#00897b", bottom: "#00695c", robe: true, scarf: "#ffb300", build: 1.1 }, { t: s.t, arms: "tray", run: 0, mood: caught ? "happy" : s.lives <= 1 ? "scared" : "focused", calm: s.calm, seed: 5 }, (g) => {
      g.fillStyle = "#eceff1";
      g.beginPath();
      g.ellipse(4, -2, 22, 5, 0, 0, TAU);
      g.fill();
      const n = Math.min(4, (s.g.plates as number) || 0);
      for (let i = 0; i < n; i++) drawDish(g, -8 + i * 6, -6 - i * 2, 14, DISHES[(i * 7) % DISHES.length], s.t, false);
    });
  },
  // label hangs below the bubble so the dish inside stays visible
  labelOffset: (e) => ({ x: 0, y: ((e.d.lh as number) || 30) + 26 }),
};

// ── 7. FALLING FEAST ────────────────────────────────────────────────────
function drawSweet(c: CanvasRenderingContext2D, word: string, r: number, t: number, col: string) {
  const w = word.toLowerCase();
  if (/jalebi|imarti/.test(w)) {
    c.strokeStyle = "#ff9800";
    c.lineWidth = r * 0.28;
    c.lineCap = "round";
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = i * 0.45;
      const rr = (i / 40) * r;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = r * 0.08;
    c.stroke();
  } else if (/barfi|katli/.test(w)) {
    c.fillStyle = w === "katli" ? "#eceff1" : "#f5e6c8";
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r, 0);
    c.lineTo(0, r);
    c.lineTo(-r, 0);
    c.closePath();
    c.fill();
    // silver varq sheen
    c.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(t * 4)})`;
    c.beginPath();
    c.moveTo(0, -r * 0.8);
    c.lineTo(r * 0.5, -r * 0.3);
    c.lineTo(0, 0);
    c.lineTo(-r * 0.4, -r * 0.4);
    c.fill();
    c.fillStyle = "#7cb342";
    c.beginPath();
    c.arc(0, 0, r * 0.12, 0, TAU);
    c.fill();
  } else if (/rasgulla|rasmalai|sandesh/.test(w)) {
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#e0d8c3");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    if (w === "rasmalai") {
      c.fillStyle = "#ffcc80";
      c.fillRect(-r * 0.3, -r * 0.1, r * 0.15, r * 0.15);
      c.fillStyle = "#81c784";
      c.fillRect(r * 0.1, r * 0.1, r * 0.15, r * 0.1);
    }
  } else if (/jamun|malpua/.test(w)) {
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, "#a1572a");
    g.addColorStop(1, "#4e1f0b");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.beginPath();
    c.ellipse(-r * 0.35, -r * 0.4, r * 0.25, r * 0.12, -0.6, 0, TAU);
    c.fill();
  } else if (/peda|modak|ghevar|petha|chikki|papdi/.test(w)) {
    c.fillStyle = w === "petha" ? "#e8f5e9" : w === "chikki" ? "#c8893c" : col;
    c.beginPath();
    if (w === "modak") {
      c.moveTo(0, -r);
      c.quadraticCurveTo(r, 0, r * 0.7, r * 0.6);
      c.lineTo(-r * 0.7, r * 0.6);
      c.quadraticCurveTo(-r, 0, 0, -r);
    } else c.ellipse(0, 0, r, r * 0.6, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.12)";
    c.beginPath();
    c.arc(0, 0, r * 0.3, 0, TAU);
    c.fill();
  } else {
    // ladoo: bumpy sphere
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, lighten(col, 0.3));
    g.addColorStop(1, darken(col, 0.25));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.fillStyle = darken(col, 0.15);
    for (let i = 0; i < 9; i++) {
      const a = hash(i) * TAU;
      const rr = hash(i * 3) * r * 0.8;
      c.beginPath();
      c.arc(Math.cos(a) * rr, Math.sin(a) * rr, r * 0.08, 0, TAU);
      c.fill();
    }
  }
}

export const fallingFeast: GameDef = {
  slug: "falling-feast",
  bg: ["#2a0f24", "#3a1530"],
  accent: "#ff9ec7",
  lives: 4,
  vignette: 0.5,
  intro: [
    { who: "Guddu", color: "#ff9ec7", text: "Diwali night, and the sweet shop's rooftop fireworks launched the entire mithai counter into the sky!" },
    { who: "Guddu", color: "#ff9ec7", text: "Type a sweet's name to catch it in my thaal before it hits the ground. Streaks light up the festival meter." },
    { who: "Guddu", color: "#ff9ec7", text: "When the meter is full, press Enter for a fireworks bonus — every sweet on screen lands in my plate!" },
  ],
  waveGoal: (w) => 10 + w * 3,
  spawnEvery: (s) => Math.max(0.5, 1.5 - s.wave * 0.1),
  maxAlive: (s) => Math.min(9, 3 + s.wave),
  setup: (s) => { s.g.gx = s.w / 2; s.g.caught = 0; },
  spawnOne: (s, api) => {
    const word = s.hindi || s.g.exam ? api.word(2, 7) : api.themed(SWEETS, 3, 10);
    api.spawn({ kind: "sweet", word, x: api.rand(40, s.w - 40), y: -20, vy: 40 + s.wave * 4, r: 16, d: { col: ["#ffb300", "#ff8a65", "#f5f0e1", "#ff9ec7", "#c58cff"][Math.floor(Math.random() * 5)], spin: (Math.random() - 0.5) * 3 } });
  },
  move: (e, s, dt) => {
    e.y += e.vy * dt;
    return e.y > s.h - 40;
  },
  deathStyle: (e) => (e.d.reached ? "fade" : "pop"),
  onKill: (e, s, api) => {
    s.g.gx = e.x;
    s.g.caught = ((s.g.caught as number) || 0) + 1;
    s.g.catchT = s.t;
    api.burst(e.x, e.y, e.d.col as string, 14, 160, 200);
    for (let i = 0; i < 5; i++) s.particles.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, life: 0.8, max: 0.8, color: "#ffe082", size: 4, shape: "star", rot: 0, vr: 6, gravity: 200 });
  },
  onReach: (e, s, api) => {
    api.damage(1);
    api.puff(e.x, s.h - 40, "#a1887f", 5);
    api.float(e.x, s.h - 70, "Splat!", "#ff6b80", 16);
  },
  update: (s, dt) => {
    const prev = s.playerX || s.w / 2;
    s.playerX = approach(prev, (s.g.gx as number) ?? s.w / 2, 4, dt);
    s.g.gv = Math.abs(s.playerX - prev) / Math.max(dt, 0.001);
    s.playerY = s.h - 34;
  },
  special: {
    label: "Fireworks",
    use: (s, api) => {
      let n = 0;
      for (const e of s.entities) if (!e.dead) { e.dead = true; n++; api.burst(e.x, e.y, ["#ffcf5c", "#ff5c8a", "#7fd8ff"][n % 3], 30, 300); }
      s.score += n * 80;
      s.kills += n;
      api.sfx.play("win");
      api.confetti(s.w / 2, s.h * 0.5, 60);
      api.banner("Fireworks!", `${n} sweets caught`);
    },
  },
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h, [[0, "#0d0420"], [0.7, "#2a0f3a"], [1, "#4a1530"]]);
    c.fillRect(0, 0, w, h);
    drawStars(c, stars(s, 80, 17), w, h * 0.6, t, 0, s.calm);
    // ambient fireworks in the background sky
    if (!s.calm) {
      for (let k = 0; k < 3; k++) {
        const period = 2.6 + k * 0.7;
        const cyc = (t + k * 1.3) % period;
        if (cyc > 1.4) continue;
        const n = Math.floor((t + k * 1.3) / period);
        const fx = (0.15 + hash(n * 3 + k) * 0.7) * w;
        const fy = (0.12 + hash(n * 5 + k) * 0.3) * h;
        const col = ["#ffcf5c", "#ff5c8a", "#7fd8ff", "#b7f36b", "#c58cff"][(n + k) % 5];
        const p = cyc / 1.4;
        const rr = 20 + p * 70;
        c.globalAlpha = 1 - p;
        glow(c, fx, fy, rr * 1.2, col, 0.25);
        c.fillStyle = col;
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU;
          c.fillRect(fx + Math.cos(a) * rr, fy + Math.sin(a) * rr + p * p * 20, 2.5, 2.5);
        }
        c.globalAlpha = 1;
      }
    }
    // city with diyas
    const city = skylineLayer("ff-city", w, h * 0.3, { color: "#1a0a26", window: "#ffb74d", seed: 23, minH: 0.3, maxH: 0.9, litRatio: 0.45, domes: true });
    c.drawImage(city, 0, h * 0.58, w, h * 0.3);
    // rooftop floor with rangoli
    const roofY = h * 0.84;
    c.fillStyle = vgrad(c, roofY, h, [[0, "#6d3b47"], [1, "#3e1f2a"]]);
    c.fillRect(0, roofY, w, h - roofY);
    const rangoli = cached("ff-rangoli", 200, 60, (g) => {
      g.translate(100, 30);
      g.scale(1, 0.3);
      for (let ring = 4; ring >= 1; ring--) {
        g.fillStyle = ["#ff5c8a", "#ffcf5c", "#7fd8ff", "#7ddc7a"][ring - 1];
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          const rr = ring * 22 * (i % 2 ? 0.75 : 1);
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.fill();
      }
    });
    c.drawImage(rangoli, w * 0.15 - 100, roofY + 6, 200, 60);
    c.drawImage(rangoli, w * 0.85 - 100, roofY + 6, 200, 60);
    // parapet with diyas
    c.fillStyle = "#8d4b5a";
    c.fillRect(0, roofY - 6, w, 8);
    const n = Math.max(6, Math.floor(w / 90));
    for (let i = 0; i < n; i++) {
      const dx = ((i + 0.5) / n) * w;
      c.fillStyle = "#b5532e";
      c.beginPath();
      c.ellipse(dx, roofY - 6, 9, 4, 0, 0, Math.PI);
      c.fill();
      flame(c, dx, roofY - 8, 9, t, i, s.calm);
    }
    // lantern strings
    bulbString(c, 0, 20, w, 30, 36, 16, ["#ff5c8a", "#ffcf5c", "#7fd8ff"], t, s.calm, "rgba(255,255,255,0.12)");
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    const r = e.r * k * 1.5;
    e.d.lh = r + 12;
    c.save();
    c.translate(e.x, e.y);
    if (!s.calm && !s.lowFx) glow(c, 0, -r * 0.8, r * 1.4, "#ffe082", 0.25);
    c.rotate(s.calm ? 0 : s.t * ((e.d.spin as number) || 1));
    drawSweet(c, e.word, r, s.t, e.d.col as string);
    c.restore();
    if (tgt) reticle(c, e.x, e.y, r + 9, s.t, "#ffffff", s.calm);
  },
  drawPlayer: (c, s) => {
    const k = sizeK(s);
    const moving = ((s.g.gv as number) || 0) > 25;
    groundShadow(c, s.playerX, s.h - 4, 30 * k, 0.45);
    drawPerson(c, s.playerX, s.h - 4, 118 * k, { skin: SKIN.light, hair: "#2b1d16", hairStyle: "spiky", top: "#f06292", bottom: "#f8bbd0", robe: true, scarf: "#ffd54f" }, { t: s.t, run: moving ? 0.8 : 0, cadence: 2.2, face: (s.g.gx as number) >= s.playerX ? 1 : -1, arms: "up", mood: s.t - ((s.g.catchT as number) ?? -9) < 0.4 ? "happy" : s.lives <= 1 ? "scared" : "neutral", calm: s.calm, seed: 3 });
    // thaal above the head with caught sweets
    const ty = s.h - 4 - 118 * k - 14 * k;
    c.fillStyle = vgrad(c, ty - 6, ty + 6, [[0, "#fff1a8"], [1, "#b8860b"]]);
    c.beginPath();
    c.ellipse(s.playerX, ty, 46 * k, 9 * k, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "#8a6d1f";
    c.lineWidth = 1.5;
    c.stroke();
    const n = Math.min(7, (s.g.caught as number) || 0);
    for (let i = 0; i < n; i++) {
      c.save();
      c.translate(s.playerX - 30 * k + (i % 4) * 18 * k + Math.floor(i / 4) * 9 * k, ty - 5 * k - Math.floor(i / 4) * 8 * k);
      drawSweet(c, SWEETS[i % SWEETS.length], 7 * k, s.t, ["#ffb300", "#ff8a65", "#ff9ec7"][i % 3]);
      c.restore();
    }
  },
  labelOffset: (e) => ({ x: 0, y: -((e.d.lh as number) || 26) }),
};

// ── 8. WORD MUNCHER ─────────────────────────────────────────────────────
const CATEGORIES: { name: string; good: string[] }[] = [
  { name: "fruits", good: ["apple", "mango", "banana", "grape", "guava", "papaya", "orange", "lemon", "cherry", "melon", "peach", "plum", "litchi", "jamun", "chikoo", "kiwi", "pear", "fig", "date", "coconut", "pomegranate", "apricot", "berry", "jackfruit", "pineapple", "tamarind", "amla", "custard", "lime", "mulberry"] },
  { name: "animals", good: ["tiger", "camel", "horse", "zebra", "monkey", "eagle", "rabbit", "parrot", "donkey", "lion", "goat", "deer", "elephant", "bear", "wolf", "fox", "otter", "peacock", "cobra", "rhino", "leopard", "buffalo", "squirrel", "owl", "falcon", "turtle", "dolphin", "giraffe", "panda", "yak"] },
  { name: "office things", good: ["file", "stapler", "stamp", "register", "folder", "printer", "ledger", "memo", "notice", "pen", "desk", "drawer", "scanner", "binder", "envelope", "receipt", "invoice", "diary", "calendar", "keyboard", "monitor", "cabinet", "badge", "clip", "tray", "seal", "form", "report", "chair", "laptop"] },
  { name: "verbs", good: ["write", "submit", "verify", "approve", "type", "check", "read", "sign", "send", "file", "count", "draft", "attach", "forward", "review", "record", "upload", "print", "scan", "issue", "notify", "sanction", "forward", "update", "delete", "enter", "transfer", "dispatch", "receive", "attest"] },
];
const DECOYS = ["brick", "cloud", "spoon", "plastic", "window", "pillow", "rocket", "candle", "button", "mirror", "basket", "pencil", "ticket", "bottle", "carpet", "bucket", "ladder", "helmet", "kettle", "hammer", "blanket", "cushion", "lantern", "shovel", "towel", "wallet", "zipper", "jacket", "magnet", "anchor"];
/** Stable lists per round (the deck in games/core keys its memory by list). */
const MUNCH_GOOD = CATEGORIES.map((c) => [...new Set(c.good)]);
const MUNCH_BAD = CATEGORIES.map((cat) => [...new Set(DECOYS.concat(CATEGORIES.filter((c) => c !== cat).flatMap((c) => c.good)).filter((w) => !cat.good.includes(w)))]);
const munchMouth = (s: GameState) => ({ x: s.playerX + 46 * sizeK(s), y: s.playerY - 6 * sizeK(s) });

export const wordMuncher: GameDef = {
  slug: "word-muncher",
  bg: ["#13240f", "#1d3a18"],
  accent: "#b7f36b",
  lives: 4,
  vignette: 0.35,
  intro: [
    { who: "Munchu", color: "#b7f36b", text: "Hungry! Munchu hungry! But Munchu only eats ONE kind of word each round…" },
    { who: "Narrator", color: "#ffd36b", text: "Read the craving on the sign. Type matching words to feed him. Feed him the wrong kind and he gets a tummy ache." },
    { who: "Munchu", color: "#b7f36b", text: "Words float past only once. Munchu not wait forever!" },
  ],
  waveGoal: (w) => 8 + w * 2,
  spawnEvery: (s) => Math.max(0.7, 1.7 - s.wave * 0.1),
  maxAlive: (s) => Math.min(8, 4 + s.wave),
  setup: (s) => { s.g.cat = 0; },
  spawnOne: (s, api) => {
    const ci = (s.g.cat as number) % CATEGORIES.length;
    const goodWord = Math.random() < 0.62;
    const word = api.themed(goodWord ? MUNCH_GOOD[ci]! : MUNCH_BAD[ci]!, 2, 11);
    // a general fallback word is never a "good" one — keep the round's rule honest
    const isGood = goodWord && MUNCH_GOOD[ci]!.includes(word);
    const lane = Math.floor(Math.random() * 4);
    api.spawn({ kind: isGood ? "good" : "bad", word, x: s.w + 40, y: s.h * (0.22 + lane * 0.13), vx: -(55 + s.wave * 4), r: 14, d: { bad: !isGood, col: Math.floor(Math.random() * 5), flap: Math.random() * TAU } });
  },
  isTrap: (e) => !!e.d.bad,
  move: (e, s, dt) => {
    e.x += e.vx * dt;
    if (e.x < -40) {
      if (e.d.bad) { e.dead = true; e.d.escaped = true; return false; }
      return true; // a good word escaped
    }
    return false;
  },
  deathStyle: (e) => (e.d.escaped || e.d.reached ? "fade" : "fall"),
  onReach: (e, s, api) => {
    api.float(s.playerX, s.playerY - 80, "Munchu missed a snack!", "#ffd36b", 14);
    s.combo = 0;
    s.g.missed = ((s.g.missed as number) || 0) + 1;
    if ((s.g.missed as number) % 3 === 0) api.damage(1);
  },
  onKill: (e, s, api) => {
    e.d.eaten = true;
    const m = munchMouth(s);
    api.burst(m.x, m.y, "#b7f36b", 12, 120);
    s.g.chomp = s.t;
    if (s.waveKills >= s.waveGoal - 1) {
      s.g.cat = ((s.g.cat as number) + 1) % CATEGORIES.length;
      s.g.signT = s.t;
    }
  },
  update: (s) => {
    s.playerX = Math.min(130, s.w * 0.14);
    s.playerY = s.h - 90 * sizeK(s);
    // tummy ache when a wrong word was eaten
    if (s.t - s.lastHitAt < 0.05) s.g.ache = s.t;
  },
  hudExtra: (s) => `Craving: ${CATEGORIES[(s.g.cat as number) % CATEGORIES.length].name}`,
  drawBg: (c, s) => {
    const { w, h, t } = s;
    c.fillStyle = vgrad(c, 0, h, [[0, "#7ec8f0"], [0.55, "#bfe6c3"], [1, "#4a8a3a"]]);
    c.fillRect(0, 0, w, h);
    // sun with slow rays
    const sx = w * 0.85, sy = h * 0.14;
    glow(c, sx, sy, 120, "#fff59d", 0.6);
    c.save();
    c.translate(sx, sy);
    c.rotate(s.calm ? 0 : t * 0.15);
    c.fillStyle = "rgba(255,245,157,0.35)";
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      c.beginPath();
      c.moveTo(28, -4);
      c.lineTo(60, 0);
      c.lineTo(28, 4);
      c.fill();
    }
    c.restore();
    c.fillStyle = "#fff8c4";
    c.beginPath();
    c.arc(sx, sy, 26, 0, TAU);
    c.fill();
    drawClouds(c, w, t, { count: 4, y0: h * 0.04, y1: h * 0.22, speed: 10, size: Math.max(120, w * 0.14), color: "#ffffff", shade: "#dbe9f2", alpha: 0.95, seed: 61 });
    c.drawImage(ridgeLayer("mm-far", w, h * 0.45, { color: "#79b46a", top: "#a5d58f", peaks: 2, rough: 0.4, base: 0.45, seed: 4 }), 0, h * 0.4, w, h * 0.45);
    c.drawImage(ridgeLayer("mm-near", w, h * 0.4, { color: "#4f9a40", top: "#6cbf52", peaks: 3, rough: 0.3, base: 0.45, seed: 9 }), 0, h * 0.52, w, h * 0.4);
    // swaying trees
    for (let i = 0; i < 4; i++) {
      const tx = w * (0.3 + i * 0.2);
      const ty = h * 0.72 + (i % 2) * 12;
      const sway = s.calm ? 0 : Math.sin(t * 1.2 + i) * 0.04;
      c.fillStyle = "#6b4a2a";
      c.fillRect(tx - 5, ty - 40, 10, 44);
      c.save();
      c.translate(tx, ty - 40);
      c.rotate(sway);
      c.fillStyle = ["#2e7d32", "#388e3c", "#43a047"][i % 3];
      for (const [dx, dy, r] of [[0, -30, 30], [-22, -12, 22], [22, -14, 24], [0, -8, 24]] as const) {
        c.beginPath();
        c.arc(dx, dy, r, 0, TAU);
        c.fill();
      }
      c.fillStyle = "rgba(255,255,255,0.12)";
      c.beginPath();
      c.arc(-8, -40, 12, 0, TAU);
      c.fill();
      c.restore();
    }
    // meadow & flowers
    c.fillStyle = vgrad(c, h * 0.78, h, [[0, "#5fae4a"], [1, "#3d7a2e"]]);
    c.fillRect(0, h * 0.78, w, h * 0.22);
    for (let i = 0; i < 26; i++) {
      const fx = hash(i * 3.3) * w;
      const fy = h * 0.8 + hash(i * 1.7) * h * 0.18;
      const sway = s.calm ? 0 : Math.sin(t * 2 + i) * 2;
      c.strokeStyle = "#2e6b22";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(fx, fy);
      c.lineTo(fx + sway, fy - 10);
      c.stroke();
      c.fillStyle = ["#ff6b9a", "#ffd54f", "#ffffff", "#ce93d8"][i % 4];
      c.beginPath();
      c.arc(fx + sway, fy - 11, 3, 0, TAU);
      c.fill();
    }
    // butterflies
    if (!s.calm) {
      for (let i = 0; i < 3; i++) {
        const bx = (w * (0.3 + 0.5 * hash(i)) + Math.sin(t * 0.5 + i) * 120) % w;
        const by = h * (0.6 + 0.1 * Math.sin(t * 0.8 + i * 2));
        const f = Math.abs(Math.sin(t * 12 + i));
        c.fillStyle = ["#ff9800", "#e91e63", "#3f51b5"][i];
        c.beginPath();
        c.ellipse(bx - 4 * f, by, 5 * f + 1, 4, -0.4, 0, TAU);
        c.ellipse(bx + 4 * f, by, 5 * f + 1, 4, 0.4, 0, TAU);
        c.fill();
      }
    }
    // swinging craving signboard
    const cat = CATEGORIES[(s.g.cat as number) % CATEGORIES.length].name;
    const swing = s.calm ? 0 : Math.sin(t * 1.5) * 0.04 + (s.t - ((s.g.signT as number) ?? -9) < 1 ? Math.sin((s.t - (s.g.signT as number)) * 18) * 0.15 * (1 - (s.t - (s.g.signT as number))) : 0);
    c.save();
    c.translate(w / 2, 0);
    c.rotate(swing);
    c.strokeStyle = "#5d4037";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-80, 0);
    c.lineTo(-70, 30);
    c.moveTo(80, 0);
    c.lineTo(70, 30);
    c.stroke();
    c.fillStyle = vgrad(c, 28, 76, [[0, "#a1887f"], [1, "#6d4c41"]]);
    roundRectPath(c, -120, 28, 240, 48, 8);
    c.fill();
    c.fillStyle = "#fff8e1";
    c.font = `800 ${Math.round(20 * Math.min(1.3, s.textScale))}px "Bricolage Grotesque Variable", sans-serif`;
    c.textAlign = "center";
    c.fillText(`Munchu wants: ${cat}`, 0, 59);
    c.restore();
  },
  drawEntity: (c, e, s, tgt) => {
    const k = sizeK(s);
    let x = e.x;
    let y = e.y;
    let sc = 1;
    const dying = e.d.dying as number | undefined;
    if (dying !== undefined && e.d.eaten) {
      // fly into Munchu's mouth
      const m = munchMouth(s);
      x = lerp(e.x, m.x, dying);
      y = lerp(e.y, m.y, dying) - Math.sin(dying * Math.PI) * 40;
      sc = 1 - dying * 0.8;
    }
    // a little bird carrying the word (same for good and bad — read the word!)
    const col = ["#ff8a65", "#4fc3f7", "#ffd54f", "#ba68c8", "#81c784"][(e.d.col as number) || 0];
    const flap = s.calm ? 0.5 : Math.sin(s.t * 14 + ((e.d.flap as number) || 0));
    c.save();
    c.translate(x, y + Math.sin(s.t * 3 + e.id) * 4);
    c.scale(sc * k, sc * k);
    c.fillStyle = darken(col, 0.15);
    c.beginPath();
    c.ellipse(2, -4 - flap * 6, 10, 4, -0.6 - flap * 0.6, 0, TAU);
    c.fill();
    c.fillStyle = vgrad(c, -10, 10, [[0, lighten(col, 0.25)], [1, darken(col, 0.1)]]);
    c.beginPath();
    c.ellipse(0, 0, 13, 10, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(-7, -3, 3.5, 0, TAU);
    c.fill();
    c.fillStyle = "#222";
    c.beginPath();
    c.arc(-7.8, -3, 1.8, 0, TAU);
    c.fill();
    c.fillStyle = "#ffa000";
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(-19, 2);
    c.lineTo(-12, 4);
    c.fill();
    c.fillStyle = darken(col, 0.2);
    c.beginPath();
    c.ellipse(6, -2 + flap * 5, 9, 4, 0.5 + flap * 0.5, 0, TAU);
    c.fill();
    c.restore();
    e.d.lh = 18 * k;
    if (tgt) reticle(c, x, y, 22 * k, s.t, "#f2a93b", s.calm);
  },
  drawPlayer: (c, s) => {
    const k = sizeK(s) * 1.1;
    const x = s.playerX, y = s.playerY, t = s.t;
    const chomp = s.t - ((s.g.chomp as number) ?? -9);
    const ache = s.t - ((s.g.ache as number) ?? -9) < 1.4;
    const open = chomp < 0.25 ? Math.sin((chomp / 0.25) * Math.PI) : 0;
    const bounce = s.calm ? 0 : Math.abs(Math.sin(t * 3)) * 6;
    const squash = 1 + open * 0.08;
    groundShadow(c, x, y + 58 * k, 46 * k, 0.4);
    c.save();
    c.translate(x, y - bounce);
    c.scale(k * squash, k / squash);
    // feet
    c.fillStyle = "#5a9e2e";
    c.beginPath();
    c.ellipse(-20, 52 + bounce / k, 14, 8, 0, 0, TAU);
    c.ellipse(20, 52 + bounce / k, 14, 8, 0, 0, TAU);
    c.fill();
    // body
    const body = ache ? "#a5c94a" : "#8bd35a";
    c.fillStyle = vgrad(c, -56, 56, [[0, lighten(body, 0.25)], [1, darken(body, 0.25)]]);
    c.beginPath();
    c.ellipse(0, 0, 56, 54, 0, 0, TAU);
    c.fill();
    // belly
    c.fillStyle = "rgba(255,255,220,0.35)";
    c.beginPath();
    c.ellipse(-6, 18, 30, 24, 0, 0, TAU);
    c.fill();
    // antennae
    c.strokeStyle = darken(body, 0.3);
    c.lineWidth = 3;
    for (const dx of [-16, 14]) {
      const sw = s.calm ? 0 : Math.sin(t * 4 + dx) * 6;
      c.beginPath();
      c.moveTo(dx, -50);
      c.quadraticCurveTo(dx + sw, -72, dx + sw * 1.4, -82);
      c.stroke();
      c.fillStyle = "#ff6b9a";
      c.beginPath();
      c.arc(dx + sw * 1.4, -84, 5, 0, TAU);
      c.fill();
    }
    // mouth (opens toward the right)
    c.fillStyle = "#5a1a2a";
    c.beginPath();
    c.moveTo(20, -4);
    c.quadraticCurveTo(52, -10 - open * 18, 56, -4);
    c.quadraticCurveTo(52, 6 + open * 22, 20, 4);
    c.fill();
    if (open > 0.2) {
      c.fillStyle = "#ff8a9a";
      c.beginPath();
      c.ellipse(42, 4 + open * 8, 9, 4, 0, 0, TAU);
      c.fill();
    }
    // eyes track the locked word
    const tgt = s.entities.find((e) => e.id === s.targetId);
    const lx = tgt ? Math.max(-1, Math.min(1, (tgt.x - x) / 300)) : 0.3;
    const ly = tgt ? Math.max(-1, Math.min(1, (tgt.y - y) / 200)) : 0;
    const blink = !s.calm && (t % 3.3) < 0.1;
    for (const ex of [-6, 22]) {
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(ex, -24, 13, blink ? 1.5 : 14, 0, 0, TAU);
      c.fill();
      if (!blink) {
        if (ache) {
          c.strokeStyle = "#2a1a10";
          c.lineWidth = 2;
          c.beginPath();
          for (let a = 0; a < 10; a++) {
            const rr = a * 0.9;
            c.lineTo(ex + Math.cos(a * 1.2 + t * 6) * rr, -24 + Math.sin(a * 1.2 + t * 6) * rr);
          }
          c.stroke();
        } else {
          c.fillStyle = "#1b1b1b";
          c.beginPath();
          c.arc(ex + lx * 5, -24 + ly * 5, 6, 0, TAU);
          c.fill();
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(ex + lx * 5 - 2, -27 + ly * 5, 2, 0, TAU);
          c.fill();
        }
      }
    }
    c.restore();
    if (ache) c.fillStyle = "rgba(160,200,80,0.0)";
  },
  labelOffset: (e) => ({ x: 0, y: -(((e.d.lh as number) || 18) + 6) }),
};

void drawMotes;
void glow;

export type { GameState };
