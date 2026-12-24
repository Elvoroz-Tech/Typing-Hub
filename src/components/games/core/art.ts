/**
 * Shared 2D art kit for the canvas games.
 *
 * Goals: characters and scenes that feel alive (walk cycles, blinking, breathing,
 * parallax, weather, glow) while staying cheap. Anything static is painted once
 * into an offscreen canvas (`cached`) and blitted each frame; glows use a cached
 * radial sprite instead of `shadowBlur`, which is slow on many laptops.
 */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeOutBack = (t: number) => {
  const x = clamp(t);
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
/** Deterministic 0..1 noise from a number — same input, same output. */
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ── colour ──────────────────────────────────────────────────────────────
const mixCache = new Map<string, string>();
function parseHex(h: string): [number, number, number] {
  let s = h.replace("#", "");
  if (s.length === 3) s = s.split("").map((ch) => ch + ch).join("");
  const n = parseInt(s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mix two #hex colours. Results are cached (characters reuse the same few). */
export function mix(a: string, b: string, t: number): string {
  const k = `${a}|${b}|${Math.round(t * 50)}`;
  const hit = mixCache.get(k);
  if (hit) return hit;
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const q = Math.round(t * 50) / 50;
  const out = `rgb(${Math.round(lerp(r1, r2, q))},${Math.round(lerp(g1, g2, q))},${Math.round(lerp(b1, b2, q))})`;
  if (mixCache.size > 3000) mixCache.clear();
  mixCache.set(k, out);
  return out;
}
export const lighten = (c: string, t: number) => mix(c, "#ffffff", t);
export const darken = (c: string, t: number) => mix(c, "#000000", t);
export function rgba(hex: string, a: number) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// ── gradients & cached layers ───────────────────────────────────────────
export function vgrad(c: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

const layerCache = new Map<string, HTMLCanvasElement>();
/**
 * Paint something once into an offscreen canvas and reuse it. The key should
 * include anything that changes the picture (size, colours, seed).
 */
export function cached(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const W = Math.max(1, Math.ceil(w));
  const H = Math.max(1, Math.ceil(h));
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const k = `${key}@${W}x${H}x${dpr}`;
  const hit = layerCache.get(k);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(W * dpr);
  cv.height = Math.ceil(H * dpr);
  const cx = cv.getContext("2d")!;
  cx.scale(dpr, dpr);
  paint(cx, W, H);
  if (layerCache.size > 120) {
    // drop the oldest half — resizes create new keys
    let i = 0;
    for (const key0 of layerCache.keys()) if (i++ < 60) layerCache.delete(key0);
  }
  layerCache.set(k, cv);
  return cv;
}
export function blit(c: CanvasRenderingContext2D, layer: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  c.drawImage(layer, x, y, w, h);
}
/** Draw a horizontally tiling layer scrolled by `offset` px. */
export function scrollLayer(c: CanvasRenderingContext2D, layer: HTMLCanvasElement, offset: number, y: number, w: number, h: number) {
  const o = ((offset % w) + w) % w;
  c.drawImage(layer, -o, y, w, h);
  c.drawImage(layer, w - o - 0.5, y, w, h);
}

/** Soft additive glow (cached radial sprite — far cheaper than shadowBlur). */
export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1, additive = true) {
  if (r <= 0 || alpha <= 0) return;
  const spr = cached(`glow:${color}`, 64, 64, (g) => {
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, rgba(color, 1));
    rg.addColorStop(0.25, rgba(color, 0.55));
    rg.addColorStop(0.6, rgba(color, 0.15));
    rg.addColorStop(1, rgba(color, 0));
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
  });
  const prevA = c.globalAlpha;
  const prevOp = c.globalCompositeOperation;
  c.globalAlpha = prevA * alpha;
  if (additive) c.globalCompositeOperation = "lighter";
  c.drawImage(spr, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = prevA;
  c.globalCompositeOperation = prevOp;
}

/** Contact shadow under a character or object. */
export function groundShadow(c: CanvasRenderingContext2D, x: number, y: number, rx: number, a = 0.32) {
  const spr = cached("shadow", 64, 24, (g) => {
    const rg = g.createRadialGradient(32, 12, 0, 32, 12, 32);
    rg.addColorStop(0, "rgba(0,0,0,0.9)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.save();
    g.scale(1, 12 / 32);
    g.beginPath();
    g.arc(32, 32, 32, 0, TAU);
    g.restore();
    g.fill();
  });
  const pa = c.globalAlpha;
  c.globalAlpha = pa * a;
  c.drawImage(spr, x - rx, y - rx * 0.19, rx * 2, rx * 0.38);
  c.globalAlpha = pa;
}

/** Full-screen vignette (cached per size). */
export function vignette(c: CanvasRenderingContext2D, w: number, h: number, strength = 0.55, color = "#000000") {
  const v = cached(`vig:${strength}:${color}`, w, h, (g, W, H) => {
    const rg = g.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    rg.addColorStop(0, rgba(color, 0));
    rg.addColorStop(1, rgba(color, strength));
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  });
  c.drawImage(v, 0, 0, w, h);
}

export function roundRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

// ── sky & weather ───────────────────────────────────────────────────────
export interface Star { x: number; y: number; z: number; tw: number }
export function makeStars(n: number, seed = 1): Star[] {
  return Array.from({ length: n }, (_, i) => ({ x: hash(seed + i * 3.1), y: hash(seed + i * 7.7), z: hash(seed + i * 1.3), tw: hash(seed + i * 9.9) * TAU }));
}
/** Twinkling, optionally drifting starfield. `drift` = px/s at the nearest layer. */
export function drawStars(c: CanvasRenderingContext2D, stars: Star[], w: number, h: number, t: number, drift = 0, calm = false) {
  for (const s of stars) {
    const y = drift ? (s.y * h + t * drift * (0.2 + s.z)) % h : s.y * h;
    const tw = calm ? 0.8 : 0.55 + 0.45 * Math.sin(t * (1 + s.z * 2) + s.tw);
    const size = 0.6 + s.z * 1.6;
    c.globalAlpha = (0.35 + s.z * 0.65) * tw;
    c.fillStyle = s.z > 0.92 ? "#ffe8c2" : s.z > 0.85 ? "#c8dcff" : "#ffffff";
    c.fillRect(s.x * w, y, size, size);
    if (s.z > 0.94 && !calm) {
      c.globalAlpha *= 0.5;
      c.fillRect(s.x * w - size * 1.5, y + size / 2 - 0.3, size * 4, 0.6);
      c.fillRect(s.x * w + size / 2 - 0.3, y - size * 1.5, 0.6, size * 4);
    }
  }
  c.globalAlpha = 1;
}

/** A puffy cloud made of overlapping circles (cached per seed/colour). */
export function cloudSprite(seed: number, w: number, color: string, shade: string) {
  const h = w * 0.55;
  return cached(`cloud2:${seed}:${color}:${shade}`, w, h, (g, W, H) => {
    const n = 5 + Math.floor(hash(seed) * 3);
    const puffs = Array.from({ length: n }, (_, i) => {
      const u = (i + 0.5) / n;
      const r = Math.min(W * 0.16, H * (0.2 + 0.14 * Math.sin(u * Math.PI)) * (0.85 + hash(seed + i) * 0.3));
      return { x: W * (0.18 + u * 0.64), y: H * 0.66 - r * 0.35, r };
    });
    g.fillStyle = shade;
    for (const p of puffs) {
      g.beginPath();
      g.arc(p.x, p.y + p.r * 0.18, p.r, 0, TAU);
      g.fill();
    }
    g.fillStyle = color;
    for (const p of puffs) {
      g.beginPath();
      g.arc(p.x - p.r * 0.08, p.y, p.r * 0.92, 0, TAU);
      g.fill();
    }
  });
}
export function drawClouds(c: CanvasRenderingContext2D, w: number, t: number, opts: { count: number; y0: number; y1: number; speed: number; size: number; color: string; shade: string; alpha?: number; seed?: number }) {
  const seed = opts.seed ?? 3;
  c.globalAlpha = opts.alpha ?? 1;
  for (let i = 0; i < opts.count; i++) {
    const cw = opts.size * (0.7 + hash(seed + i) * 0.6);
    const span = w + cw * 2;
    const x = ((hash(seed + i * 5) * span + t * opts.speed * (0.6 + hash(seed + i * 2) * 0.8)) % span) - cw;
    const y = lerp(opts.y0, opts.y1, hash(seed + i * 11));
    c.drawImage(cloudSprite(seed + i, Math.round(cw), opts.color, opts.shade), x, y);
  }
  c.globalAlpha = 1;
}

/** Slanted rain with splashes on a ground line. */
export function drawRain(c: CanvasRenderingContext2D, w: number, h: number, t: number, opts: { count: number; wind?: number; color?: string; groundY?: number; speed?: number; calm?: boolean }) {
  const n = opts.calm ? Math.floor(opts.count * 0.35) : opts.count;
  const wind = opts.wind ?? -0.25;
  const sp = opts.speed ?? 700;
  const gy = opts.groundY ?? h;
  c.strokeStyle = opts.color ?? "rgba(200,225,255,0.4)";
  c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const len = 10 + hash(i) * 12;
    const span = gy + 40;
    const y = (hash(i * 3.3) * span + t * sp * (0.8 + hash(i) * 0.4)) % span - 20;
    const x = ((hash(i * 7.1) * (w + 80) + y * -wind) % (w + 80)) - 40;
    c.moveTo(x, y);
    c.lineTo(x + wind * len, y + len);
  }
  c.stroke();
  if (opts.calm) return;
  // splashes
  c.strokeStyle = "rgba(220,235,255,0.35)";
  for (let i = 0; i < Math.floor(n / 6); i++) {
    const life = (t * 2.2 + hash(i * 13)) % 1;
    const x = hash(i * 17 + Math.floor(t * 2.2 + hash(i * 13))) * w;
    const r = 2 + life * 7;
    c.globalAlpha = 1 - life;
    c.beginPath();
    c.ellipse(x, gy + 3, Math.max(0, r), Math.max(0, r) * 0.3, 0, Math.PI, TAU);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** Drifting glowing motes — fireflies, embers or dust. */
export function drawMotes(c: CanvasRenderingContext2D, w: number, h: number, t: number, opts: { count: number; color: string; y0?: number; y1?: number; rise?: number; size?: number; seed?: number; calm?: boolean }) {
  const n = opts.calm ? Math.ceil(opts.count / 3) : opts.count;
  const y0 = opts.y0 ?? 0;
  const y1 = opts.y1 ?? h;
  const seed = opts.seed ?? 7;
  for (let i = 0; i < n; i++) {
    const span = y1 - y0;
    const rise = opts.rise ?? 0;
    const y = y0 + ((((hash(seed + i) * span - t * rise * (0.5 + hash(i + seed * 2))) % span) + span) % span);
    const x = hash(seed + i * 3) * w + Math.sin(t * 0.7 + i) * 18;
    const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * (1.2 + hash(i) * 2) + i * 1.7));
    glow(c, x, y, (opts.size ?? 6) * (0.7 + hash(i * 5) * 0.6), opts.color, a * 0.9);
  }
}

/** Seeded silhouette of rolling hills/mountains, cached; returns a canvas w×h. */
export function ridgeLayer(key: string, w: number, h: number, opts: { color: string; top?: string; peaks: number; rough: number; base: number; seed: number; snow?: string }) {
  return cached(`ridge:${key}:${opts.color}:${opts.seed}`, w, h, (g, W, H) => {
    const pts: [number, number][] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      // make it tile: sum of sines with integer frequencies
      let v = 0;
      v += Math.sin(u * TAU * opts.peaks + opts.seed) * 0.55;
      v += Math.sin(u * TAU * opts.peaks * 2 + opts.seed * 2.3) * 0.25 * opts.rough;
      v += Math.sin(u * TAU * opts.peaks * 5 + opts.seed * 0.7) * 0.12 * opts.rough;
      pts.push([u * W, H * opts.base - v * H * 0.35]);
    }
    g.beginPath();
    g.moveTo(0, H);
    for (const [x, y] of pts) g.lineTo(x, y);
    g.lineTo(W, H);
    g.closePath();
    g.fillStyle = opts.top ? vgrad(g, H * 0.2, H, [[0, opts.top], [1, opts.color]]) : opts.color;
    g.fill();
    if (opts.snow) {
      g.save();
      g.clip();
      g.fillStyle = opts.snow;
      for (const [x, y] of pts) if (y < H * (opts.base - 0.18)) g.fillRect(x - W / steps, y, W / steps * 2, H * 0.06);
      g.restore();
    }
  });
}

/** A row of buildings with lit windows (cached). Tiles horizontally. */
export function skylineLayer(key: string, w: number, h: number, opts: { color: string; window: string; seed: number; minH: number; maxH: number; litRatio?: number; domes?: boolean; antenna?: boolean }) {
  return cached(`sky:${key}:${opts.color}:${opts.seed}`, w, h, (g, W, H) => {
    let x = 0;
    let i = 0;
    g.fillStyle = opts.color;
    const lit = opts.litRatio ?? 0.35;
    while (x < W) {
      const bw = Math.min(W - x, 34 + hash(opts.seed + i) * 60);
      const bh = H * lerp(opts.minH, opts.maxH, hash(opts.seed + i * 3.7));
      const top = H - bh;
      g.fillStyle = opts.color;
      g.fillRect(x, top, bw - 2, bh);
      if (opts.domes && hash(opts.seed + i * 5) > 0.72) {
        g.beginPath();
        g.arc(x + bw / 2, top, bw * 0.32, Math.PI, TAU);
        g.fill();
        g.fillRect(x + bw / 2 - 1, top - bw * 0.32 - 10, 2, 10);
      } else if (opts.antenna && hash(opts.seed + i * 9) > 0.7) {
        g.fillRect(x + bw * 0.7, top - 14, 2, 14);
      }
      // windows
      for (let wy = top + 8; wy < H - 10; wy += 11) {
        for (let wx = x + 5; wx < x + bw - 9; wx += 9) {
          if (hash(wx * 0.37 + wy * 1.91 + opts.seed) < lit) {
            g.fillStyle = opts.window;
            g.globalAlpha = 0.5 + hash(wx + wy) * 0.5;
            g.fillRect(wx, wy, 4, 5);
            g.globalAlpha = 1;
          }
        }
      }
      x += bw;
      i++;
    }
  });
}

/** Animated light cone (street lamp, tractor beam, spotlight). */
export function lightCone(c: CanvasRenderingContext2D, x: number, y: number, len: number, spread: number, color: string, alpha: number, angle = Math.PI / 2) {
  c.save();
  c.translate(x, y);
  c.rotate(angle - Math.PI / 2);
  const g = c.createLinearGradient(0, 0, 0, len);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-spread * 0.12, 0);
  c.lineTo(spread * 0.12, 0);
  c.lineTo(spread, len);
  c.lineTo(-spread, len);
  c.closePath();
  c.fill();
  c.restore();
}

// ── characters ──────────────────────────────────────────────────────────
export type HairStyle = "short" | "long" | "bun" | "spiky" | "bald" | "cap" | "turban" | "helmet" | "wizard" | "hood" | "beret" | "braid";
export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  top: string;
  bottom: string;
  shoes?: string;
  /** Hat/turban/helmet colour. */
  hat?: string;
  /** Width multiplier (1 = average). */
  build?: number;
  beard?: "none" | "mustache" | "beard" | "stubble";
  glasses?: boolean;
  /** Undead: glowing eyes, ragged hem, grey-green tint. */
  zombie?: boolean;
  /** Long garment (kurta, robe, saree) instead of shirt + trousers. */
  robe?: boolean;
  scarf?: string;
  belt?: string;
  eye?: string;
}
export type Mood = "happy" | "neutral" | "angry" | "scared" | "hurt" | "focused" | "eating";
export interface Pose {
  t: number;
  /** Walk/run amplitude 0..1 (0 = standing). */
  run?: number;
  /** Walk cycle speed (cycles per second). */
  cadence?: number;
  /** 1 = facing right, -1 = facing left. */
  face?: 1 | -1;
  /** Forward lean in radians. */
  lean?: number;
  /** Zombie / lunge arms reaching forward. */
  reach?: boolean;
  /** Arm pose for holding props. */
  arms?: "swing" | "hold" | "up" | "tray" | "cast" | "guard" | "punch" | "rest";
  /** 0..1 firing recoil. */
  recoil?: number;
  /** 0..1 hit flash/flinch. */
  hit?: number;
  mood?: Mood;
  /** 0..1 jump tuck. */
  tuck?: number;
  /** Seated — legs are hidden (behind a counter). */
  seated?: boolean;
  seed?: number;
  /** Where the eyes look: -1..1. */
  lookY?: number;
  calm?: boolean;
}

const UNIT = 100; // the rig is drawn 100 units tall, feet at 0

/**
 * Draw a rigged character. (x, y) is the point between the feet; `height` is
 * pixels from feet to the top of the head. `prop` draws an item at the lead hand.
 */
export function drawPerson(c: CanvasRenderingContext2D, x: number, y: number, height: number, look: Look, pose: Pose, prop?: (c: CanvasRenderingContext2D) => void) {
  const k = height / UNIT;
  const face = pose.face ?? 1;
  const t = pose.t;
  const seed = pose.seed ?? 0;
  const run = pose.run ?? 0;
  const cad = pose.cadence ?? 1.6;
  const ph = t * cad * TAU + seed * 3;
  const hit = clamp(pose.hit ?? 0);
  const build = look.build ?? 1;
  const tuck = clamp(pose.tuck ?? 0);
  const breathe = pose.calm ? 0 : Math.sin(t * 2.2 + seed) * 0.8;
  const bob = run ? Math.abs(Math.sin(ph)) * 3.2 * run : breathe * 0.5;

  // hit flash tints everything toward white
  const tint = (col: string) => (hit > 0 ? mix(col.startsWith("#") ? col : "#888888", "#ffffff", hit * 0.65) : col);
  const skin = tint(look.zombie ? mix(look.skin, "#7da36a", 0.55) : look.skin);
  const top = tint(look.top);
  const bottom = tint(look.bottom);
  const shoes = tint(look.shoes ?? "#2a2a2e");

  c.save();
  c.translate(x - hit * 5 * face, y);
  c.scale(k * face, k);
  c.lineCap = "round";
  c.lineJoin = "round";

  const hipY = -44 + bob - tuck * 10;
  const shY = -73 + bob - tuck * 8 + breathe * 0.3;
  const lean = (pose.lean ?? 0) + (look.zombie ? 0.12 : 0) + run * 0.08;
  // lean around the hips
  const leanX = (yy: number) => Math.sin(lean) * (hipY - yy) * -1;

  // ── legs ─────────────────────────────────────────────
  const leg = (phase: number, back: boolean) => {
    if (pose.seated) return;
    let a1 = Math.sin(phase) * 0.62 * run;
    let knee = Math.max(0, -Math.cos(phase)) * 1.1 * run + 0.05;
    if (tuck > 0) {
      a1 = lerp(a1, back ? -0.2 : 0.9, tuck);
      knee = lerp(knee, back ? 1.6 : 1.9, tuck);
    }
    const hx = (back ? -2 : 2) * build;
    const kx = hx + Math.sin(a1) * 22;
    const ky = hipY + Math.cos(a1) * 22;
    const fx = kx + Math.sin(a1 - knee) * 22;
    const fy = ky + Math.cos(a1 - knee) * 22;
    c.strokeStyle = back ? darken(bottom.startsWith("#") ? bottom : "#444444", 0.25) : bottom;
    c.lineWidth = 9.5 * build;
    c.beginPath();
    c.moveTo(hx, hipY);
    c.lineTo(kx, ky);
    c.lineTo(fx, Math.min(0, fy));
    c.stroke();
    // shoe
    c.fillStyle = back ? darken(shoes.startsWith("#") ? shoes : "#222222", 0.3) : shoes;
    c.beginPath();
    c.ellipse(fx + 3.5, Math.min(0, fy) - 1, 6.5 * build, 3.6, 0, 0, TAU);
    c.fill();
  };

  // ── arms ─────────────────────────────────────────────
  const shoulderX = leanX(shY);
  const arm = (back: boolean) => {
    const mode = pose.arms ?? "swing";
    const swing = Math.sin(ph + (back ? 0 : Math.PI)) * 0.7 * run + (run ? 0 : Math.sin(t * 2.2 + seed) * 0.04);
    let a1 = swing; // upper arm angle from straight down (positive = forward)
    let a2 = run ? 0.9 : 0.25; // elbow bend
    if (pose.reach) {
      a1 = 1.35 + Math.sin(t * 3 + (back ? 1 : 0) + seed) * 0.12;
      a2 = 0.15;
    } else if (mode === "hold") {
      a1 = back ? 0.85 : 1.05;
      a2 = 1.0;
    } else if (mode === "tray") {
      a1 = back ? 0.4 : 1.2;
      a2 = back ? 0.3 : 1.7;
    } else if (mode === "up") {
      a1 = back ? 2.6 : 2.9;
      a2 = 0.2 + Math.sin(t * 6 + (back ? 1 : 0)) * 0.15;
    } else if (mode === "cast") {
      a1 = back ? 0.3 : 1.55;
      a2 = back ? 0.6 : 0.1;
    } else if (mode === "guard") {
      a1 = back ? 0.9 : 1.1;
      a2 = 2.1;
    } else if (mode === "punch") {
      a1 = back ? 0.8 : 1.57;
      a2 = back ? 2 : 0;
    } else if (mode === "rest") {
      a1 = back ? 0.5 : 0.7;
      a2 = 1.6;
    }
    a1 -= (pose.recoil ?? 0) * 0.35;
    const sx = shoulderX + (back ? -5 : 5) * build;
    const ex = sx + Math.sin(a1) * 17;
    const ey = shY + 3 + Math.cos(a1) * 17;
    const hx = ex + Math.sin(a1 + a2) * 16;
    const hy = ey + Math.cos(a1 + a2) * 16;
    c.strokeStyle = back ? darken(top.startsWith("#") ? top : "#555555", 0.28) : top;
    c.lineWidth = 7.5 * build;
    c.beginPath();
    c.moveTo(sx, shY + 3);
    c.lineTo(ex, ey);
    c.lineTo(hx, hy);
    c.stroke();
    c.fillStyle = back ? darken(look.zombie ? "#7da36a" : look.skin, 0.2) : skin;
    c.beginPath();
    c.arc(hx, hy, 4.2 * build, 0, TAU);
    c.fill();
    return { hx, hy };
  };

  // back limbs
  leg(ph + Math.PI, true);
  arm(true);

  // ── torso ────────────────────────────────────────────
  const tw = 12 * build;
  const hw = 10 * build;
  const hemY = look.robe ? -16 : hipY + 4;
  c.fillStyle = vgrad(c, shY, hemY, [[0, lighten(look.top, 0.12)], [1, darken(look.top, 0.12)]]);
  if (hit > 0) c.fillStyle = top;
  c.beginPath();
  c.moveTo(leanX(shY) - tw, shY);
  c.quadraticCurveTo(leanX(shY), shY - 4, leanX(shY) + tw, shY);
  c.lineTo(leanX(hemY) + hw + (look.robe ? 6 : 0), hemY);
  if (look.zombie) {
    // ragged hem
    for (let i = 4; i >= -4; i--) c.lineTo(leanX(hemY) + (i / 4) * (hw + 1), hemY + (i % 2 ? 5 : 0));
  } else c.lineTo(leanX(hemY) - hw - (look.robe ? 6 : 0), hemY);
  c.closePath();
  c.fill();
  // belt
  if (look.belt && !look.robe) {
    c.fillStyle = look.belt;
    c.fillRect(leanX(hipY) - hw, hipY - 1, hw * 2, 4);
  }
  // collar / neckline
  c.strokeStyle = darken(look.top, 0.3);
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(leanX(shY) - 4, shY);
  c.lineTo(leanX(shY), shY + 6);
  c.lineTo(leanX(shY) + 4, shY);
  c.stroke();
  if (look.scarf) {
    c.strokeStyle = look.scarf;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(leanX(shY) - 7, shY + 1);
    c.quadraticCurveTo(leanX(shY), shY + 5, leanX(shY) + 7, shY + 1);
    c.stroke();
    // trailing end flutters
    const fl = pose.calm ? 0 : Math.sin(t * 9 + seed) * 3;
    c.beginPath();
    c.moveTo(leanX(shY) - 6, shY + 2);
    c.quadraticCurveTo(leanX(shY) - 16, shY + 6 + fl, leanX(shY) - 22 - run * 8, shY + 4 + fl * 1.5);
    c.stroke();
  }

  // ── head ─────────────────────────────────────────────
  const headTilt = look.zombie ? 0.25 + Math.sin(t * 1.3 + seed) * 0.08 : 0;
  const hx = leanX(shY - 14) + 1;
  const hy = shY - 14;
  c.save();
  c.translate(hx, hy);
  c.rotate(headTilt);
  // neck
  c.fillStyle = darken(look.zombie ? "#7da36a" : look.skin, 0.15);
  c.fillRect(-3, 6, 6, 8);
  // back hair (long / bun / braid)
  c.fillStyle = tint(look.hair);
  if (look.hairStyle === "long") {
    roundRectPath(c, -13, -6, 15, 26, 7);
    c.fill();
  } else if (look.hairStyle === "braid") {
    c.beginPath();
    c.ellipse(-11, 12, 4, 10, 0.3 + Math.sin(t * 3 + seed) * 0.1 * run, 0, TAU);
    c.fill();
  }
  // face
  c.fillStyle = vgrad(c, -13, 13, [[0, lighten(look.zombie ? "#8fb27a" : look.skin, 0.06)], [1, darken(look.zombie ? "#7da36a" : look.skin, 0.1)]]);
  if (hit > 0) c.fillStyle = skin;
  c.beginPath();
  c.ellipse(0, 0, 11.5, 13, 0, 0, TAU);
  c.fill();
  // ear
  c.fillStyle = darken(look.zombie ? "#7da36a" : look.skin, 0.08);
  c.beginPath();
  c.ellipse(-5, 1, 2.6, 3.6, 0, 0, TAU);
  c.fill();
  // cheek blush
  if (!look.zombie) {
    c.fillStyle = "rgba(255,120,110,0.18)";
    c.beginPath();
    c.arc(7, 5, 3, 0, TAU);
    c.fill();
  }

  // eyes (3/4 view, looking where the body faces)
  const mood = pose.mood ?? "neutral";
  const blink = !pose.calm && ((t + seed * 1.7) % 3.7) < 0.12;
  const ly = (pose.lookY ?? 0) * 1.5;
  if (look.zombie) {
    glow(c, 4, -1, 5, look.eye ?? "#ff4d3d", 0.7);
    glow(c, 10, -1, 4, look.eye ?? "#ff4d3d", 0.6);
    c.fillStyle = look.eye ?? "#ffd04d";
    c.fillRect(2.5, -2, 3, 2.2);
    c.fillRect(8.5, -2, 2.6, 2.2);
  } else if (blink || mood === "eating") {
    c.strokeStyle = "#2a1d18";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(2, -1);
    c.lineTo(6, -1);
    c.moveTo(8.5, -1);
    c.lineTo(11.5, -1);
    c.stroke();
  } else {
    c.fillStyle = "#fff";
    c.beginPath();
    c.ellipse(4, -1, 2.6, mood === "scared" ? 3.2 : 2.5, 0, 0, TAU);
    c.ellipse(10, -1, 2.1, mood === "scared" ? 3 : 2.3, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#1d1410";
    c.beginPath();
    c.arc(4.9, -0.8 + ly, 1.35, 0, TAU);
    c.arc(10.6, -0.8 + ly, 1.2, 0, TAU);
    c.fill();
  }
  // brows
  c.strokeStyle = darken(look.hair, 0.1);
  c.lineWidth = 1.5;
  c.beginPath();
  const bAng = mood === "angry" || mood === "focused" ? 1.6 : mood === "scared" || mood === "hurt" ? -1.6 : 0;
  c.moveTo(1.5, -5 - bAng * 0.4);
  c.lineTo(6.5, -5 + bAng * 0.6);
  c.moveTo(8.5, -5 + bAng * 0.6);
  c.lineTo(12, -5 - bAng * 0.3);
  c.stroke();
  if (look.glasses) {
    c.strokeStyle = "#1b1b22";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(4, -1, 3.4, 0, TAU);
    c.moveTo(13.2, -1);
    c.arc(10.2, -1, 3, 0, TAU);
    c.moveTo(7.4, -1.5);
    c.lineTo(7.2, -1.5);
    c.stroke();
  }
  // mouth
  c.strokeStyle = look.zombie ? "#3b1f1f" : "#7a3328";
  c.fillStyle = look.zombie ? "#3b1f1f" : "#7a3328";
  c.lineWidth = 1.4;
  c.beginPath();
  if (look.zombie) {
    c.ellipse(8, 7, 2.6, 1.6 + Math.abs(Math.sin(t * 4 + seed)) * 1.4, 0, 0, TAU);
    c.fill();
  } else if (mood === "happy") {
    c.arc(8, 4.5, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
  } else if (mood === "angry") {
    c.moveTo(5, 8);
    c.quadraticCurveTo(8, 6, 11, 8);
    c.stroke();
  } else if (mood === "scared" || mood === "hurt") {
    c.ellipse(8, 7.5, 1.8, 2.4, 0, 0, TAU);
    c.fill();
  } else if (mood === "eating") {
    c.ellipse(8, 7, 2.6, 1 + Math.abs(Math.sin(t * 12)) * 1.6, 0, 0, TAU);
    c.fill();
  } else {
    c.moveTo(6, 7);
    c.lineTo(10.5, 7);
    c.stroke();
  }
  // facial hair
  if (look.beard === "mustache" || look.beard === "beard") {
    c.fillStyle = tint(look.hair);
    c.beginPath();
    c.ellipse(8.5, 4.8, 4.6, 1.6, -0.05, 0, TAU);
    c.fill();
  }
  if (look.beard === "beard") {
    c.beginPath();
    c.moveTo(-3, 2);
    c.quadraticCurveTo(2, 16, 9, 13);
    c.quadraticCurveTo(13, 10, 11.5, 5);
    c.lineTo(10, 9);
    c.quadraticCurveTo(6, 11, 2, 6);
    c.closePath();
    c.fill();
  } else if (look.beard === "stubble") {
    c.fillStyle = "rgba(40,30,25,0.18)";
    c.beginPath();
    c.ellipse(5, 7, 7, 5, 0, 0, Math.PI);
    c.fill();
  }

  // hair & hats
  c.fillStyle = tint(look.hair);
  const hatCol = tint(look.hat ?? "#c0392b");
  switch (look.hairStyle) {
    case "short":
    case "long":
    case "braid":
      c.beginPath();
      c.ellipse(-1, -6, 12.5, 8.5, -0.15, Math.PI * 0.95, TAU + 0.05);
      c.quadraticCurveTo(14, -6, 6, -8);
      c.lineTo(-11, 0);
      c.closePath();
      c.fill();
      break;
    case "bun":
      c.beginPath();
      c.ellipse(-1, -6, 12.5, 8.5, -0.15, Math.PI * 0.95, TAU + 0.05);
      c.lineTo(-11, 2);
      c.closePath();
      c.fill();
      c.beginPath();
      c.arc(-9, -11, 5.5, 0, TAU);
      c.fill();
      break;
    case "spiky":
      c.beginPath();
      c.moveTo(-12, 0);
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI * 0.95;
        const r = i % 2 ? 19 : 12;
        c.lineTo(Math.cos(a) * r, -4 + Math.sin(a) * r * 0.9);
      }
      c.lineTo(10, -4);
      c.closePath();
      c.fill();
      break;
    case "cap":
      c.fillStyle = hatCol;
      c.beginPath();
      c.ellipse(0, -7, 12.5, 8, 0, Math.PI, TAU);
      c.fill();
      c.fillRect(6, -8, 12, 3);
      break;
    case "turban":
      c.fillStyle = hatCol;
      c.beginPath();
      c.ellipse(0, -9, 13.5, 10, 0, Math.PI * 0.9, TAU + 0.1);
      c.closePath();
      c.fill();
      c.strokeStyle = darken(look.hat ?? "#c0392b", 0.25);
      c.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(0, -9 + i * 3, 12.5 - i, 6, -0.3, Math.PI * 1.05, TAU - 0.2);
        c.stroke();
      }
      c.fillStyle = "#ffd45c";
      c.beginPath();
      c.arc(9, -12, 1.8, 0, TAU);
      c.fill();
      break;
    case "helmet":
      c.fillStyle = vgrad(c, -20, -2, [[0, lighten(look.hat ?? "#8c96a8", 0.3)], [1, darken(look.hat ?? "#8c96a8", 0.2)]]);
      c.beginPath();
      c.ellipse(0, -6, 13.5, 11, 0, Math.PI, TAU);
      c.lineTo(13.5, -3);
      c.lineTo(-13.5, -3);
      c.closePath();
      c.fill();
      c.fillStyle = darken(look.hat ?? "#8c96a8", 0.3);
      c.fillRect(8, -4, 2.4, 9); // nose guard
      c.fillStyle = look.scarf ?? "#c0392b";
      c.beginPath();
      c.moveTo(-2, -16);
      c.quadraticCurveTo(-10, -26, -16 + Math.sin(t * 6 + seed) * 2, -20);
      c.lineTo(-3, -14);
      c.fill(); // plume
      break;
    case "wizard": {
      c.fillStyle = hatCol;
      const sway = pose.calm ? 0 : Math.sin(t * 2 + seed) * 3;
      c.beginPath();
      c.moveTo(-15, -6);
      c.quadraticCurveTo(-2, -14, 15, -6);
      c.lineTo(4, -12);
      c.quadraticCurveTo(-2 + sway, -30, -10 + sway * 2, -40);
      c.quadraticCurveTo(-4, -26, -7, -11);
      c.closePath();
      c.fill();
      c.fillStyle = "#ffd84d";
      c.beginPath();
      c.arc(-3 + sway, -22, 1.8, 0, TAU);
      c.arc(1, -15, 1.3, 0, TAU);
      c.fill();
      c.fillStyle = tint(look.hair);
      c.beginPath();
      c.ellipse(-8, 0, 4, 9, 0.1, 0, TAU);
      c.fill();
      break;
    }
    case "hood":
      c.fillStyle = hatCol;
      c.beginPath();
      c.ellipse(-1, -2, 15, 16, 0, Math.PI * 0.6, Math.PI * 2.15);
      c.closePath();
      c.fill();
      break;
    case "beret":
      c.fillStyle = hatCol;
      c.beginPath();
      c.ellipse(-2, -10, 13, 5.5, -0.25, 0, TAU);
      c.fill();
      c.fillRect(-3, -17, 2, 3);
      c.fillStyle = tint(look.hair);
      c.beginPath();
      c.ellipse(-6, -3, 6, 6, 0, Math.PI * 0.5, Math.PI * 1.5);
      c.fill();
      break;
    case "bald":
    default:
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.beginPath();
      c.ellipse(-2, -9, 5, 2.5, -0.4, 0, TAU);
      c.fill();
  }
  c.restore();

  // front limbs
  leg(ph, false);
  const hand = arm(false);
  if (prop) {
    c.save();
    c.translate(hand.hx, hand.hy);
    prop(c);
    c.restore();
  }
  c.restore();
}

/** A handful of ready-made looks so games share a consistent cast style. */
export const SKIN = { light: "#f1c9a5", wheat: "#e0b48a", tan: "#c68e62", brown: "#a36b44", deep: "#7a4a2c" };

// ── per-game scratch memory ─────────────────────────────────────────────
const memStore = new WeakMap<object, Map<string, unknown>>();
/**
 * Keep arbitrary per-state objects (star arrays, projectiles, easing values)
 * without widening GameState.g's simple value types.
 */
export function mem<T>(owner: object, key: string, init: () => T): T {
  let m = memStore.get(owner);
  if (!m) {
    m = new Map();
    memStore.set(owner, m);
  }
  if (!m.has(key)) m.set(key, init());
  return m.get(key) as T;
}

/** Ease a value toward a target, frame-rate independent. */
export function approach(cur: number, target: number, rate: number, dt: number) {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

/** Rotating corner brackets around a locked target. */
export function reticle(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, color = "#f2a93b", calm = false) {
  c.save();
  c.translate(x, y);
  c.rotate(calm ? 0 : t * 1.6);
  c.strokeStyle = color;
  c.lineWidth = 2.5;
  const rr = r + (calm ? 0 : Math.sin(t * 8) * 2);
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(0, 0, rr, i * (TAU / 4) + 0.2, i * (TAU / 4) + 0.9);
    c.stroke();
  }
  c.restore();
}

/** A sagging string of bulbs between two points (catenary-ish) with twinkle. */
export function bulbString(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag: number, n: number, colors: string[], t: number, calm = false, wire = "rgba(20,20,20,0.6)") {
  const pt = (u: number) => [lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag + (calm ? 0 : Math.sin(t * 1.3 + u * 4) * 1.5)] as const;
  c.strokeStyle = wire;
  c.lineWidth = 1.2;
  c.beginPath();
  for (let i = 0; i <= 20; i++) {
    const [x, y] = pt(i / 20);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.stroke();
  for (let i = 0; i < n; i++) {
    const [x, y] = pt((i + 0.5) / n);
    const col = colors[i % colors.length];
    const tw = calm ? 0.8 : 0.55 + 0.45 * Math.sin(t * 3 + i * 1.9);
    glow(c, x, y + 3, 11, col, tw * 0.8);
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y + 3, 2.6, 0, TAU);
    c.fill();
  }
}

/** Flickering flame (diya, torch, tandoor). */
export function flame(c: CanvasRenderingContext2D, x: number, y: number, h: number, t: number, seed = 0, calm = false) {
  const f = calm ? 0 : Math.sin(t * 13 + seed) * 0.12 + Math.sin(t * 7.3 + seed * 2) * 0.08;
  glow(c, x, y - h * 0.4, h * 1.6, "#ff9a3c", 0.55);
  c.save();
  c.translate(x, y);
  c.scale(1 + f * 0.5, 1 + f);
  c.fillStyle = vgrad(c, -h, 0, [[0, "#fff3b0"], [0.45, "#ffb347"], [1, "#e8541c"]]);
  c.beginPath();
  c.moveTo(0, -h);
  c.quadraticCurveTo(h * 0.42, -h * 0.35, 0, 0);
  c.quadraticCurveTo(-h * 0.42, -h * 0.35, 0, -h);
  c.fill();
  c.restore();
}

/** Visual scale for a game area: entities grow on big screens, shrink a little on phones. */
export const sizeK = (s: { w: number; h: number }) => clamp(Math.min(s.h / 540, s.w / 720), 0.8, 1.6);
