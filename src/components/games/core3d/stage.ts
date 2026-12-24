import * as THREE from "three";
import { Library, type CharName, type LoadedAssets, type Tint } from "./assets";
import type { GfxLevel } from "@/lib/client/arcadePrefs";

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const cell = (col: number, row: number): Tint["box"] => [col / 8, row / 4, (col + 1) / 8, (row + 1) / 4];
export const SKIN_TINT = { fair: "#efd6c2", wheat: "#d3b59c", tan: "#b8957b", deep: "#86685a" } as const;

/** Sky, light and air for a scene. */
export interface EnvPreset {
  sky: [string, string, string]; // zenith, middle, horizon
  fog?: [string, number, number];
  sun: { color: string; power: number; from: [number, number, number] };
  hemi: { sky: string; ground: string; power: number };
  stars?: number;
  moon?: { x: number; y: number; r: number; color: string; sun?: boolean };
  exposure?: number;
}
export const ENV: Record<"night" | "dusk" | "day" | "dungeon" | "space" | "mars" | "storm" | "festive" | "kitchen" | "dawn", EnvPreset> = {
  night: { sky: ["#060a1e", "#16204a", "#3a4276"], fog: ["#1a2246", 16, 62], sun: { color: "#9fb6ff", power: 1.7, from: [-8, 14, 8] }, hemi: { sky: "#5a6fc0", ground: "#20202f", power: 1.1 }, stars: 420, moon: { x: 0.5, y: 0.42, r: 0.05, color: "#f4f1de" } },
  dusk: { sky: ["#23315f", "#c2607a", "#ffb866"], fog: ["#d98a72", 26, 95], sun: { color: "#ffbf80", power: 2.6, from: [12, 9, 6] }, hemi: { sky: "#c08fc0", ground: "#6b4a34", power: 1.2 }, stars: 60, moon: { x: 0.62, y: 0.14, r: 0.085, color: "#ffe3a0", sun: true } },
  dawn: { sky: ["#4a6fb0", "#e8a7a0", "#ffe0b0"], fog: ["#e9c3a8", 28, 100], sun: { color: "#ffd6a0", power: 2.5, from: [-12, 10, 6] }, hemi: { sky: "#b7c6ea", ground: "#8a6a4a", power: 1.3 }, moon: { x: -0.6, y: 0.16, r: 0.08, color: "#fff1c4", sun: true } },
  day: { sky: ["#3f8fdc", "#8cc8f2", "#dff1f8"], fog: ["#cfe8f4", 36, 130], sun: { color: "#fff1d0", power: 2.8, from: [10, 16, 8] }, hemi: { sky: "#cfe6ff", ground: "#8a7a58", power: 1.5 } },
  dungeon: { sky: ["#07070c", "#0c0c16", "#12121e"], fog: ["#0d0d18", 9, 34], sun: { color: "#a8b4ec", power: 1.0, from: [-4, 12, 7] }, hemi: { sky: "#7a82bc", ground: "#5a4030", power: 1.25 }, exposure: 1.2 },
  space: { sky: ["#02030d", "#0a0d2c", "#241a52"], sun: { color: "#ffffff", power: 2.9, from: [9, 8, 10] }, hemi: { sky: "#6473d8", ground: "#2a1a40", power: 0.9 }, stars: 900 },
  mars: { sky: ["#4d2a24", "#b0603c", "#eab07a"], fog: ["#c97a50", 26, 110], sun: { color: "#ffd9b0", power: 2.5, from: [11, 12, 6] }, hemi: { sky: "#e6a582", ground: "#7a3a24", power: 1.2 }, stars: 40, moon: { x: -0.4, y: 0.4, r: 0.03, color: "#fff4e0", sun: true } },
  storm: { sky: ["#10151f", "#2b3442", "#4d5866"], fog: ["#39434f", 12, 55], sun: { color: "#a9bcd8", power: 1.4, from: [-6, 13, 7] }, hemi: { sky: "#7f93b0", ground: "#2e2b28", power: 1.1 } },
  festive: { sky: ["#120a30", "#43206a", "#b0487e"], fog: ["#54286a", 24, 90], sun: { color: "#ffc48f", power: 2.0, from: [8, 12, 8] }, hemi: { sky: "#b47ad8", ground: "#6a3a30", power: 1.3 }, stars: 260 },
  kitchen: { sky: ["#241a14", "#3a2a1e", "#5a3f2a"], sun: { color: "#ffe6c0", power: 2.3, from: [5, 12, 9] }, hemi: { sky: "#ffe9cf", ground: "#8a5f42", power: 1.5 } },
};

const QUALITY = {
  high: { dpr: 2, shadow: 2048, density: 1 },
  medium: { dpr: 1.3, shadow: 1024, density: 0.65 },
  lite: { dpr: 0.85, shadow: 0, density: 0.35 },
  "2d": { dpr: 1, shadow: 0, density: 0.3 },
} as const;

let dotTex: THREE.CanvasTexture | null = null;
function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.3, "rgba(255,255,255,0.55)");
  r.addColorStop(0.65, "rgba(255,255,255,0.13)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (dotTex = new THREE.CanvasTexture(c));
}

export interface PlayOpts { loop?: boolean; fade?: number; speed?: number; hold?: boolean }

/** A living character: model + animation mixer + simple movement. */
export class Actor {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private cur: THREE.AnimationAction | null = null;
  private base = "Idle";
  private bones = new Map<string, THREE.Object3D>();
  private goal: { to: THREE.Vector3; speed: number; done: () => void; anim: string; after: string } | null = null;
  private onceDone: (() => void) | null = null;
  private onceT = 0;
  height = 2.3;
  /** Extra data for games. */
  d: Record<string, number | string | boolean> = {};
  alive = true;

  constructor(private stage: Stage3D, readonly body: THREE.Object3D) {
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    body.traverse((o) => this.bones.set(o.name, o));
  }
  bone(name: string) {
    return this.bones.get(THREE.PropertyBinding.sanitizeNodeName(name)) ?? this.root;
  }
  at(x: number, z: number, ry = this.root.rotation.y, y = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = ry;
    return this;
  }
  scale(k: number) {
    this.root.scale.setScalar(k);
    this.height = 2.3 * k;
    return this;
  }
  /** Put a prop in a hand. */
  hold(o: THREE.Object3D, hand: "r" | "l" = "r") {
    this.bone(`handslot.${hand}`).add(o);
    return this;
  }
  /** Switch to a looping pose (kept until changed). */
  idle(name: string, fade = 0.25, speed = 1) {
    if (this.base === name && this.cur?.getClip().name === name && !this.onceDone) {
      this.cur.timeScale = speed;
      return this;
    }
    this.base = name;
    if (!this.onceDone) this.start(name, { loop: true, fade, speed });
    return this;
  }
  private start(name: string, o: PlayOpts) {
    const clip = this.stage.lib?.clip(name);
    if (!clip) return 0;
    const a = this.mixer.clipAction(clip);
    a.reset();
    a.enabled = true;
    a.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, o.loop ? Infinity : 1);
    a.clampWhenFinished = true;
    a.timeScale = o.speed ?? 1;
    a.setEffectiveWeight(1);
    if (o.loop) a.time = Math.random() * clip.duration * 0.5;
    a.play();
    if (this.cur && this.cur !== a) this.cur.crossFadeTo(a, o.fade ?? 0.15, false);
    this.cur = a;
    return clip.duration / Math.abs(a.timeScale || 1);
  }
  /** Play a clip once, then return to the looping pose (unless `hold`). */
  play(name: string, o: PlayOpts = {}): Promise<void> {
    this.onceDone?.();
    return new Promise((done) => {
      const dur = this.start(name, { ...o, loop: false });
      this.onceT = dur || 0.3;
      this.onceDone = () => {
        this.onceDone = null;
        if (!o.hold) this.start(this.base, { loop: true, fade: 0.2 });
        done();
      };
    });
  }
  walkTo(x: number, z: number, o: { speed?: number; run?: boolean; after?: string; anim?: string } = {}): Promise<void> {
    this.goal?.done();
    return new Promise((done) => {
      const anim = o.anim ?? (o.run ? "Running_A" : "Walking_A");
      this.goal = { to: V(x, this.root.position.y, z), speed: o.speed ?? (o.run ? 5.5 : 2.4), done, anim, after: o.after ?? "Idle" };
      this.idle(anim, 0.2);
    });
  }
  get moving() { return !!this.goal; }
  stop() {
    const g = this.goal;
    this.goal = null;
    if (g) { this.idle(g.after); g.done(); }
  }
  face(x: number, z: number) {
    this.root.rotation.y = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    return this;
  }
  update(dt: number) {
    this.mixer.update(dt);
    if (this.onceDone && (this.onceT -= dt) <= 0) this.onceDone();
    const g = this.goal;
    if (g) {
      const p = this.root.position;
      const dx = g.to.x - p.x;
      const dz = g.to.z - p.z;
      const dist = Math.hypot(dx, dz);
      const step = g.speed * dt;
      const want = Math.atan2(dx, dz);
      let da = want - this.root.rotation.y;
      da = ((((da + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      this.root.rotation.y += da * Math.min(1, dt * 10);
      if (dist <= step) {
        p.set(g.to.x, p.y, g.to.z);
        this.goal = null;
        this.idle(g.after, 0.25);
        g.done();
      } else {
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
      }
    }
  }
  /** World position of the point above the head. */
  head(out = new THREE.Vector3()) {
    return this.root.getWorldPosition(out).add(V(0, this.height + 0.25, 0));
  }
  remove() {
    this.alive = false;
    this.goal?.done();
    this.goal = null;
    this.onceDone?.();
    this.mixer.stopAllAction();
    this.root.removeFromParent();
    this.stage.actors.delete(this);
  }
}

interface Puff { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; g: number; c: THREE.Color; grow: number }

/**
 * One WebGL canvas with everything a scene needs: camera with smooth moves and shake, sky, lights, shadows,
 * weather, particles, characters. Works without WebGL too (`renderer` is null): positions and the story still run,
 * so a game never becomes unplayable because of graphics.
 */
export class Stage3D {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 400);
  readonly renderer: THREE.WebGLRenderer | null = null;
  readonly actors = new Set<Actor>();
  readonly world = new THREE.Group();
  lib: Library | null = null;
  w = 1;
  h = 1;
  t = 0;
  calm = false;
  /** Gentle camera drift (off where 2D positions are pinned to the picture). */
  sway = true;
  readonly density: number;
  private ticks = new Set<(dt: number, t: number) => void>();
  private sun = new THREE.DirectionalLight();
  private hemi = new THREE.HemisphereLight();
  private sky: THREE.Mesh | null = null;
  private skyBits = new THREE.Group();
  private shakeT = 0;
  private shakeA = 0;
  private look = V(0, 1, 0);
  private cam = V(0, 4, 10);
  private tween: { p0: THREE.Vector3; l0: THREE.Vector3; p1: THREE.Vector3; l1: THREE.Vector3; t: number; d: number; done: () => void } | null = null;
  private puffs: Puff[] = [];
  private points: THREE.Points;
  private lights: { l: THREE.PointLight; base: number; flicker: number; seed: number }[] = [];
  private frameAvg = 1 / 60;
  private slowT = 0;
  private dpr: number;
  private disposed = false;
  /** Follows a moving point with the camera (offset kept). */
  follow: { target: () => THREE.Vector3; offset: THREE.Vector3; look: THREE.Vector3; stiff: number } | null = null;

  constructor(readonly canvas: HTMLCanvasElement, readonly level: GfxLevel) {
    const q = QUALITY[level];
    this.density = q.density;
    this.dpr = Math.min(q.dpr, Math.max(q.dpr < 1 ? q.dpr : 1, (window.devicePixelRatio || 1) * (q.dpr < 1 ? q.dpr : 1)));
    if (level !== "2d") {
      try {
        const r = new THREE.WebGLRenderer({ canvas, antialias: level === "high", powerPreference: level === "lite" ? "low-power" : "high-performance", alpha: false });
        r.toneMapping = THREE.NeutralToneMapping;
        r.outputColorSpace = THREE.SRGBColorSpace;
        if (q.shadow) {
          r.shadowMap.enabled = true;
          r.shadowMap.type = THREE.PCFShadowMap;
        }
        (this as { renderer: THREE.WebGLRenderer | null }).renderer = r;
      } catch {
        /* no WebGL: keep going without the picture */
      }
    }
    if (q.shadow) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.setScalar(q.shadow);
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.03;
      this.shadowBox(16);
    }
    this.scene.add(this.hemi, this.sun, this.sun.target, this.world, this.skyBits);
    const max = 700;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, pointMat());
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.scene.add(this.points);
  }

  useAssets(a: LoadedAssets) {
    this.lib = new Library(a, this.level === "lite" || this.level === "2d");
    return this.lib;
  }
  shadowBox(r: number) {
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 0.5;
    c.far = r * 5;
    c.updateProjectionMatrix();
  }
  resize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.camera.aspect = this.w / this.h;
    // upright phones: step back so the sides of the scene stay visible
    this.camera.zoom = Math.max(0.5, Math.min(1, this.camera.aspect / 1.25));
    this.camera.updateProjectionMatrix();
    this.renderer?.setPixelRatio(this.dpr);
    this.renderer?.setSize(this.w, this.h, false);
  }

  // ── look ──────────────────────────────────────────────
  env(e: EnvPreset) {
    this.hemi.color.set(e.hemi.sky);
    this.hemi.groundColor.set(e.hemi.ground);
    this.hemi.intensity = e.hemi.power * 1.75;
    this.sun.color.set(e.sun.color);
    this.sun.intensity = e.sun.power * 1.25;
    this.sunFrom.set(...e.sun.from);
    if (this.renderer) this.renderer.toneMappingExposure = e.exposure ?? 1.05;
    this.scene.fog = e.fog ? new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]) : null;
    if (this.sky) { this.sky.removeFromParent(); this.sky.geometry.dispose(); (this.sky.material as THREE.Material).dispose(); }
    for (const c of [...this.skyBits.children]) { c.removeFromParent(); }
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
      uniforms: { a: { value: new THREE.Color(e.sky[0]) }, b: { value: new THREE.Color(e.sky[1]) }, c: { value: new THREE.Color(e.sky[2]) } },
      vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; float n(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} void main(){ float h=clamp(normalize(d).y,-0.1,1.0); vec3 k = h<0.25 ? mix(c,b,smoothstep(-0.02,0.25,h)) : mix(b,a,smoothstep(0.25,0.85,h)); k += (n(gl_FragCoord.xy)-0.5)/160.0; gl_FragColor=vec4(k,1.0);\n#include <colorspace_fragment>\n}",
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), m);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    if (e.stars) {
      const n = Math.round(e.stars * (0.4 + this.density * 0.6));
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 4);
      const size = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const u = Math.random() * TAU;
        const y = 0.03 + Math.random() * 0.97;
        const r = Math.sqrt(1 - y * y);
        pos.set([Math.cos(u) * r * 170, y * 170, Math.sin(u) * r * 170], i * 3);
        const b = 0.35 + Math.random() * 0.65;
        col.set([b, b, Math.min(1, b * (0.9 + Math.random() * 0.3)), 0.9], i * 4);
        size[i] = Math.random() < 0.06 ? 2.6 : 0.7 + Math.random() * 0.9;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.BufferAttribute(col, 4));
      g.setAttribute("size", new THREE.BufferAttribute(size, 1));
      const s = new THREE.Points(g, pointMat(false));
      s.frustumCulled = false;
      s.renderOrder = -9;
      this.skyBits.add(s);
    }
    if (e.moon) {
      const { x, y, r, color, sun } = e.moon;
      const dir = V(x, y, -1).normalize().multiplyScalar(165);
      const halo = this.sprite(color, r * 90 * (sun ? 9 : 6), sun ? 0.75 : 0.42);
      halo.position.copy(dir);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 90, 40), new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, depthWrite: false }));
      disc.position.copy(dir);
      disc.lookAt(0, 0, 0);
      halo.renderOrder = -8;
      disc.renderOrder = -7;
      this.skyBits.add(halo, disc);
    }
    return this;
  }
  private sunFrom = V(8, 14, 8);

  /** Soft additive glow sprite. */
  sprite(color: string, size: number, opacity = 0.8) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.scale.setScalar(size);
    return s;
  }
  /** Point light with an optional flicker; becomes glow-only on weak devices. */
  lamp(x: number, y: number, z: number, color: string, power = 12, o: { dist?: number; flicker?: number; glow?: number; parent?: THREE.Object3D } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const max = this.level === "high" ? 6 : this.level === "medium" ? 3 : 0;
    if (this.lights.length < max) {
      const l = new THREE.PointLight(color, power, o.dist ?? 11, 1.7);
      g.add(l);
      this.lights.push({ l, base: power, flicker: o.flicker ?? 0, seed: Math.random() * 99 });
    }
    const s = this.sprite(color, o.glow ?? 1.6, 0.75);
    g.add(s);
    (o.parent ?? this.world).add(g);
    return g;
  }

  // ── building blocks ───────────────────────────────────
  prop(kit: Parameters<Library["prop"]>[0], name: string, x = 0, z = 0, o: { y?: number; ry?: number; s?: number; parent?: THREE.Object3D; shadow?: boolean; mat?: THREE.Material } = {}) {
    const p = this.lib!.prop(kit, name, { shadow: o.shadow, mat: o.mat });
    p.position.set(x, o.y ?? 0, z);
    p.rotation.y = o.ry ?? 0;
    p.scale.setScalar(o.s ?? 1);
    (o.parent ?? this.world).add(p);
    return p;
  }
  scatter(kit: Parameters<Library["instances"]>[0], name: string, places: Parameters<Library["instances"]>[2], o: { shadow?: boolean; parent?: THREE.Object3D } = {}) {
    const g = this.lib!.instances(kit, name, places, { shadow: o.shadow });
    (o.parent ?? this.world).add(g);
    return g;
  }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, o: { shadow?: boolean; parent?: THREE.Object3D } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = o.shadow ?? true;
    m.receiveShadow = true;
    (o.parent ?? this.world).add(m);
    return m;
  }
  mat(color: string, o: { rough?: number; metal?: number; glow?: number; glowColor?: string; alpha?: number; flat?: boolean } = {}): THREE.Material {
    const t = o.alpha !== undefined && o.alpha < 1;
    const base = { color, emissive: new THREE.Color(o.glowColor ?? color), emissiveIntensity: o.glow ?? 0, transparent: t, opacity: o.alpha ?? 1, flatShading: o.flat ?? false };
    return this.level === "lite" || this.level === "2d" ? new THREE.MeshLambertMaterial(base) : new THREE.MeshStandardMaterial({ ...base, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0 });
  }
  /** Floating name tag. */
  tag(text: string, color = "#ffffff", size = 0.62) {
    const c = document.createElement("canvas");
    const g = c.getContext("2d")!;
    const font = '700 44px "Bricolage Grotesque Variable", "Noto Sans Devanagari Variable", sans-serif';
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 44;
    c.height = 68;
    g.font = font;
    g.fillStyle = "rgba(10,12,28,0.78)";
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, 30);
    g.fill();
    g.fillStyle = color;
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillText(text, c.width / 2, 36);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    s.scale.set((size * c.width) / c.height, size, 1);
    s.renderOrder = 20;
    return s;
  }
  /** Large ground disc with soft colour variation. */
  ground(color: string, color2: string, size = 90, y = 0) {
    const seg = this.level === "high" ? 64 : 36;
    const g = new THREE.PlaneGeometry(size * 2, size * 2, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position!;
    const col = new Float32Array(p.count * 3);
    const a = new THREE.Color(color);
    const b = new THREE.Color(color2);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const n = 0.5 + 0.25 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) + 0.25 * Math.sin(z * 0.41 + x * 0.13);
      c.copy(a).lerp(b, n);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.y = y;
    m.receiveShadow = true;
    this.world.add(m);
    return m;
  }
  actor(name: CharName, o: { skin?: string; tints?: Tint[]; hide?: string[]; key?: string; glow?: number; parent?: THREE.Object3D } = {}): Actor {
    const tints = [...(o.skin ? [{ box: cell(0, 0), color: o.skin }] : []), ...(o.tints ?? [])];
    const key = o.key ?? (tints.length ? JSON.stringify(tints) : "");
    const a = new Actor(this, this.lib!.character(name, tints, key, o.hide, o.glow));
    this.actors.add(a);
    (o.parent ?? this.world).add(a.root);
    a.idle("Idle", 0);
    if (!this.renderer?.shadowMap.enabled) a.root.add(this.blob(0.75));
    return a;
  }
  /** Cheap round shadow. */
  blob(r: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: softDot(), color: "#000", transparent: true, opacity: 0.5, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  }

  // ── motion ────────────────────────────────────────────
  onTick(f: (dt: number, t: number) => void) {
    this.ticks.add(f);
    return () => this.ticks.delete(f);
  }
  setCam(pos: [number, number, number], look: [number, number, number], fov?: number) {
    this.tween?.done();
    this.tween = null;
    this.follow = null;
    this.cam.set(...pos);
    this.look.set(...look);
    if (fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    return this;
  }
  camTo(pos: [number, number, number], look: [number, number, number], sec = 1.4): Promise<void> {
    this.tween?.done();
    this.follow = null;
    return new Promise((done) => {
      this.tween = { p0: this.cam.clone(), l0: this.look.clone(), p1: V(...pos), l1: V(...look), t: 0, d: this.calm ? 0.01 : sec, done };
    });
  }
  shake(a: number, sec = 0.35) {
    if (this.calm) return;
    this.shakeA = Math.max(this.shakeA, a);
    this.shakeT = Math.max(this.shakeT, sec);
  }

  // ── particles ─────────────────────────────────────────
  emit(p: THREE.Vector3, color: string, n = 14, o: { speed?: number; up?: number; g?: number; life?: number; size?: number; spread?: number; grow?: number } = {}) {
    const count = Math.max(2, Math.round(n * (this.calm ? 0.3 : 0.4 + this.density * 0.6)));
    const c = new THREE.Color(color);
    for (let i = 0; i < count && this.puffs.length < 640; i++) {
      const u = Math.random() * TAU;
      const y = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - y * y);
      const s = (o.speed ?? 3) * (0.4 + Math.random() * 0.6);
      const life = (o.life ?? 0.8) * (0.6 + Math.random() * 0.7);
      const sp = o.spread ?? 0.1;
      this.puffs.push({ p: p.clone().add(V((Math.random() - 0.5) * sp, (Math.random() - 0.5) * sp, (Math.random() - 0.5) * sp)), v: V(Math.cos(u) * r * s, y * s + (o.up ?? 1), Math.sin(u) * r * s), life, max: life, size: (o.size ?? 0.35) * (0.6 + Math.random() * 0.8), g: o.g ?? -4, c, grow: o.grow ?? 0 });
    }
  }
  /** Rain, snow, dust, embers, leaves or fireflies around the camera. */
  weather(kind: "rain" | "snow" | "dust" | "embers" | "fireflies" | "petals", amount = 1) {
    const n = Math.round({ rain: 700, snow: 420, dust: 260, embers: 90, fireflies: 60, petals: 120 }[kind] * amount * (this.calm ? 0.35 : 0.3 + this.density * 0.7));
    const col = new THREE.Color({ rain: "#b9d2ff", snow: "#ffffff", dust: "#ffcfa0", embers: "#ff9a4a", fireflies: "#d8ff7a", petals: "#ffb347" }[kind]);
    const box = V(34, 16, 30);
    const pos = new Float32Array(n * 3);
    const color = new Float32Array(n * 4);
    const size = new Float32Array(n);
    const vel = { rain: [-3, -22, 0], snow: [-0.6, -1.5, 0], dust: [-5, -0.2, 0.6], embers: [0.3, 1.3, 0], fireflies: [0, 0, 0], petals: [-0.7, -1.1, 0.2] }[kind] as [number, number, number];
    const seeds = Float32Array.from({ length: n }, () => Math.random());
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * box.x, Math.random() * box.y, (Math.random() - 0.5) * box.z], i * 3);
      color.set([col.r, col.g, col.b, kind === "rain" ? 0.5 : kind === "dust" ? 0.35 : 0.85], i * 4);
      size[i] = { rain: 0.1, snow: 0.16, dust: 0.22, embers: 0.2, fireflies: 0.3, petals: 0.22 }[kind] * (0.6 + seeds[i]! * 0.8);
    }
    const g = new THREE.BufferGeometry();
    const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const ca = new THREE.BufferAttribute(color, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", pa);
    g.setAttribute("color", ca);
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    const pts: THREE.Object3D = kind === "rain" ? rainLines(n, pos) : new THREE.Points(g, pointMat(kind !== "snow" && kind !== "petals"));
    pts.frustumCulled = false;
    this.world.add(pts);
    const line = kind === "rain" ? ((pts as THREE.LineSegments).geometry.attributes.position as THREE.BufferAttribute) : null;
    const off = this.onTick((dt, t) => {
      pts.position.set(this.cam.x * 0 + this.look.x, 0, this.look.z);
      for (let i = 0; i < n; i++) {
        const k = 0.7 + seeds[i]! * 0.6;
        pos[i * 3] = wrap(pos[i * 3]! + vel[0] * k * dt + (kind === "snow" || kind === "petals" || kind === "fireflies" ? Math.sin(t * 1.1 + i) * dt * 0.8 : 0), box.x);
        let y = pos[i * 3 + 1]! + vel[1] * k * dt + (kind === "fireflies" ? Math.cos(t * 0.9 + i * 2) * dt * 0.4 : 0);
        if (y < 0) y += box.y;
        if (y > box.y) y -= box.y;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = wrap(pos[i * 3 + 2]! + vel[2] * k * dt, box.z);
        if (kind === "fireflies") color[i * 4 + 3] = Math.max(0, Math.sin(t * (1 + seeds[i]!) + i)) * 0.9;
        if (line) {
          const a = line.array as Float32Array;
          a.set([pos[i * 3]!, y, pos[i * 3 + 2]!, pos[i * 3]! + 0.07, y + 0.55 * k, pos[i * 3 + 2]!], i * 6);
        }
      }
      if (line) line.needsUpdate = true;
      else { pa.needsUpdate = true; if (kind === "fireflies") ca.needsUpdate = true; }
    });
    return () => { off(); pts.removeFromParent(); };
  }

  // ── screen <-> world ──────────────────────────────────
  private tmp = V(0, 0, 0);
  project(p: THREE.Vector3): { x: number; y: number; ok: boolean } {
    const v = this.tmp.copy(p).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, ok: v.z < 1 };
  }
  private ray = new THREE.Raycaster();
  /** Where a screen point meets a plane. Lets 2D game logic drive a 3D scene pixel-exactly. */
  unproject(x: number, y: number, plane: THREE.Plane, out = new THREE.Vector3()): THREE.Vector3 | null {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera);
    return this.ray.ray.intersectPlane(plane, out);
  }

  // ── frame ─────────────────────────────────────────────
  tick(dt: number) {
    this.t += dt;
    for (const f of [...this.ticks]) f(dt, this.t);
    for (const a of [...this.actors]) a.update(dt);
    const tw = this.tween;
    if (tw) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.d);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.cam.lerpVectors(tw.p0, tw.p1, e);
      this.look.lerpVectors(tw.l0, tw.l1, e);
      if (k >= 1) { this.tween = null; tw.done(); }
    } else if (this.follow) {
      const f = this.follow;
      const at = f.target();
      const k = Math.min(1, dt * f.stiff);
      this.cam.lerp(V(at.x + f.offset.x, at.y + f.offset.y, at.z + f.offset.z), k);
      this.look.lerp(V(at.x + f.look.x, at.y + f.look.y, at.z + f.look.z), k);
    }
    this.camera.position.copy(this.cam);
    if (this.sway && !this.calm) {
      this.camera.position.x += Math.sin(this.t * 0.5) * 0.05;
      this.camera.position.y += Math.sin(this.t * 0.7) * 0.035;
    }
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * Math.max(0, this.shakeT) * 2;
      this.camera.position.add(V((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, 0));
      if (this.shakeT <= 0) this.shakeA = 0;
    }
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    this.sun.position.copy(this.look).add(this.sunFrom);
    this.sun.target.position.copy(this.look);
    this.skyBits.position.copy(this.camera.position);
    this.sky?.position.copy(this.camera.position);
    for (const x of this.lights) if (x.flicker) x.l.intensity = x.base * (1 - x.flicker * (0.5 + 0.5 * Math.sin(this.t * 9 + x.seed) * Math.sin(this.t * 5.3 + x.seed * 2)));
    this.tickPuffs(dt);
  }
  private tickPuffs(dt: number) {
    const g = this.points.geometry;
    const pos = g.attributes.position!.array as Float32Array;
    const col = g.attributes.color!.array as Float32Array;
    const size = g.attributes.size!.array as Float32Array;
    let n = 0;
    this.puffs = this.puffs.filter((p) => (p.life -= dt) > 0);
    for (const p of this.puffs) {
      p.v.y += p.g * dt;
      p.v.multiplyScalar(1 - Math.min(0.9, 1.6 * dt));
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.03 && p.g < 0) { p.p.y = 0.03; p.v.y *= -0.3; }
      const a = p.life / p.max;
      pos.set([p.p.x, p.p.y, p.p.z], n * 3);
      col.set([p.c.r, p.c.g, p.c.b, a], n * 4);
      size[n] = p.size * (1 + p.grow * (1 - a));
      n++;
    }
    g.setDrawRange(0, n);
    for (const k of ["position", "color", "size"]) g.attributes[k]!.needsUpdate = true;
  }
  render(realDt = 1 / 60) {
    if (!this.renderer || this.disposed) return;
    this.renderer.render(this.scene, this.camera);
    // keep it smooth: lower the resolution, then drop shadows, when frames are slow for a while
    this.frameAvg = this.frameAvg * 0.95 + realDt * 0.05;
    this.slowT = this.frameAvg > 0.03 ? this.slowT + realDt : 0;
    if (this.slowT > 2 && this.level !== "high") this.lower();
    else if (this.slowT > 3) this.lower();
  }
  private lower() {
    this.slowT = 0;
    if (this.dpr > 0.72) this.dpr = Math.max(0.7, this.dpr * 0.8);
    else if (this.renderer?.shadowMap.enabled) {
      this.sun.castShadow = false;
      this.renderer.shadowMap.enabled = false;
      this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && "needsUpdate" in m) m.needsUpdate = true; });
    } else return;
    this.resize(this.w, this.h);
  }
  /** Empty the scene (between chapters) but keep the renderer. */
  clear() {
    this.tween?.done();
    this.tween = null;
    this.follow = null;
    for (const a of [...this.actors]) a.remove();
    this.ticks.clear();
    this.lights = [];
    this.puffs = [];
    this.world.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh) m.dispose(); });
    this.world.clear();
    this.world.position.set(0, 0, 0);
  }
  dispose() {
    this.disposed = true;
    this.clear();
    this.lib?.dispose();
    this.renderer?.dispose();
  }
}

const wrap = (v: number, span: number) => (v < -span / 2 ? v + span : v > span / 2 ? v - span : v);

function rainLines(n: number, pos: Float32Array) {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) a.set([pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, pos[i * 3]!, pos[i * 3 + 1]! + 0.5, pos[i * 3 + 2]!], i * 6);
  g.setAttribute("position", new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#bcd4ff", transparent: true, opacity: 0.42, fog: true }));
}

function pointMat(additive = true) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { map: { value: softDot() } },
    vertexShader: "attribute vec4 color; attribute float size; varying vec4 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(size*620.0/max(0.5,-mv.z),1.5,160.0); gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying vec4 vC; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vC.rgb,vC.a*a);\n#include <colorspace_fragment>\n}",
  });
}
