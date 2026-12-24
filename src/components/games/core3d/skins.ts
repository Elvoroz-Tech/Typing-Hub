import * as THREE from "three";
import type { Entity, GameState } from "../core/types";
import type { CharName, KitName } from "./assets";
import { ENV, Stage3D, type Actor } from "./stage";
import { CAST, dress, folk } from "./looks";

/**
 * 3D "skins" for the word games. The rules, spawning, targeting and scoring stay in core/WordGame.tsx + defs/*; a skin
 * only shows them: every entity's 2D position is projected onto a plane in the 3D scene (Stage3D.unproject), so the
 * labels, particles and beams of the 2D overlay line up with the models exactly.
 */
export interface Skin { update: (s: GameState, dt: number) => void }
export interface SkinDef {
  kits: KitName[];
  chars: CharName[];
  build: (st: Stage3D) => Skin;
}

const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const WALL = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const rnd = (seed: number) => Math.abs(Math.sin(seed * 127.1 + 311.7) * 43758.5453) % 1;
const POWER_COL: Record<string, string> = { freeze: "#8fe3ff", shield: "#7fffd4", bomb: "#ffb347", slow: "#c9a7ff" };

interface View { o: THREE.Object3D; a?: Actor; h: number; die?: () => number; tick?: (e: Entity, dt: number) => void; left?: number }

class Crowd {
  private views = new Map<number, View>();
  private gone: View[] = [];
  private tmp = V(0, 0, 0);
  constructor(private st: Stage3D, private make: (e: Entity, s: GameState) => View, private place: (v: View, e: Entity, s: GameState, dt: number) => void) {}
  get(id: number | null) { return id == null ? undefined : this.views.get(id); }
  sync(s: GameState, dt: number) {
    const seen = new Set<number>();
    for (const e of s.entities) {
      seen.add(e.id);
      let v = this.views.get(e.id);
      if (!v) {
        v = this.make(e, s);
        if (!v.o.parent) this.st.world.add(v.o);
        this.views.set(e.id, v);
      }
      this.place(v, e, s, s.freeze > 0 ? 0 : dt);
      v.tick?.(e, dt);
      const hit = typeof e.d.hitAt === "number" ? Math.max(0, 1 - (s.t - e.d.hitAt) / 0.14) : 0;
      v.o.position.z -= hit * 0.12;
      // label height above the model, in screen px
      const top = this.st.project(this.tmp.copy(v.o.position).setY(v.o.position.y + v.h));
      e.d.lh = Math.max(12, e.y - top.y);
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.views.delete(id);
      v.left = v.die ? v.die() : 0;
      this.gone.push(v);
    }
    this.gone = this.gone.filter((v) => {
      v.left = (v.left ?? 0) - dt;
      if (v.left > 0) return true;
      if (v.a) v.a.remove();
      v.o.removeFromParent();
      return false;
    });
  }
}

/** Short bright tracer from the player to the target on each correct key. */
class Tracer {
  private m: THREE.Mesh;
  private life = 0;
  private last = -9;
  private flash: THREE.Sprite;
  constructor(private st: Stage3D, color: string, width = 0.05) {
    const g = new THREE.CylinderGeometry(width, width, 1, 6);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, 0.5);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.flash = st.sprite(color, 1.3, 0.9);
    st.world.add(this.m, this.flash);
  }
  update(s: GameState, dt: number, from: THREE.Vector3, to?: THREE.Vector3) {
    if (to && s.shotAt !== this.last && s.t - s.shotAt < 0.1) {
      this.last = s.shotAt;
      this.life = 0.09;
      this.m.position.copy(from);
      this.m.lookAt(to);
      this.m.scale.z = from.distanceTo(to);
      this.flash.position.copy(from);
      this.st.emit(to, "#fff2b0", 4, { speed: 2.4, size: 0.16, life: 0.3 });
    }
    this.life -= dt;
    this.m.visible = this.flash.visible = this.life > 0;
    (this.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.life / 0.09);
  }
}

function crystal(st: Stage3D, kind: string): View {
  const g = new THREE.Group();
  const col = POWER_COL[kind] ?? "#7fe7ff";
  const m = st.mesh(new THREE.OctahedronGeometry(0.42), st.mat(col, { glow: 0.8, rough: 0.2, flat: true }), 0, 0, 0, { parent: g });
  g.add(st.sprite(col, 2.4, 0.65));
  return { o: g, h: 0.7, tick: (_e, dt) => { m.rotation.y += dt * 2.4; }, die: () => { st.emit(g.position, col, 24, { speed: 5 }); return 0; } };
}
const lives = (s: GameState) => s.lives / Math.max(1, s.maxLives);

// ── 1. Word Invasion ─────────────────────────────────────────────────────
function ship(st: Stage3D, kind: string, hue: number): THREE.Group {
  const g = new THREE.Group();
  const col = ["#6f7dff", "#38c6c0", "#b46bff"][hue % 3]!;
  if (kind === "drone") {
    const b = st.prop("fps", "enemy-flying", 0, 0, { parent: g, s: 1.25, y: -0.5 });
    b.rotation.y = 0;
    const gl = st.sprite(col, 1.8, 0.6);
    gl.position.y = -0.6;
    g.add(gl);
  } else if (kind === "diver") {
    const body = st.mat("#ffcf5c", { metal: 0.4, rough: 0.35 });
    const c = st.mesh(new THREE.ConeGeometry(0.42, 1.7, 7), body, 0, 0, 0, { parent: g });
    c.rotation.x = Math.PI;
    for (const sx of [-1, 1]) {
      const w = st.mesh(new THREE.BoxGeometry(0.95, 0.07, 0.5), st.mat("#e0562f", { metal: 0.3 }), sx * 0.6, 0.35, 0, { parent: g });
      w.rotation.z = sx * 0.5;
    }
    st.mesh(new THREE.SphereGeometry(0.2, 10, 8), st.mat("#39f0ff", { glow: 1.2 }), 0, 0.05, 0.3, { parent: g });
    const f = st.sprite("#ff9a3c", 1.9, 0.9);
    f.position.y = 1.15;
    g.add(f);
  } else {
    const hull = st.mat(kind === "boss" ? "#4b4f8f" : "#c74b86", { metal: 0.55, rough: 0.35 });
    const k = kind === "boss" ? 3.4 : 1.15;
    const pts = [[0, -0.42], [0.55, -0.38], [1.1, -0.1], [1.2, 0], [1.05, 0.12], [0.62, 0.28], [0.5, 0.3], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x! * k, y! * k));
    st.mesh(new THREE.LatheGeometry(pts, 28), hull, 0, 0, 0, { parent: g });
    st.mesh(new THREE.SphereGeometry(0.5 * k, 18, 10, 0, TAU, 0, Math.PI / 2), st.mat(kind === "boss" ? "#ff5c8a" : "#9fe7ff", { glow: 0.55, alpha: 0.85, rough: 0.1 }), 0, 0.28 * k, 0, { parent: g });
    const ring = new THREE.Group();
    const n = kind === "boss" ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const u = (i / n) * TAU;
      st.mesh(new THREE.SphereGeometry(0.075 * k, 8, 6), st.mat(i % 2 ? "#fff59d" : "#ff8fd0", { glow: 1.6 }), Math.cos(u) * 1.02 * k, -0.04 * k, Math.sin(u) * 1.02 * k, { parent: ring, shadow: false });
    }
    ring.name = "ring";
    g.add(ring);
    const gl = st.sprite(kind === "boss" ? "#ff4f8a" : "#ff8fd0", 2.2 * k, 0.5);
    gl.position.y = -0.4 * k;
    g.add(gl);
  }
  return g;
}
const invasion: SkinDef = {
  kits: ["space", "fps"], chars: ["mage"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.space, fog: ["#141338", 30, 90] });
    st.setCam([0, 5.2, 18], [0, 6.6, 0], 44);
    st.shadowBox(18);
    st.ground("#4a4668", "#5d567f", 60);
    // home planet and moon in the sky
    const planet = st.mesh(new THREE.SphereGeometry(13, 40, 28), new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: "varying vec3 n; varying vec3 p; void main(){ n=normalize(normalMatrix*normal); p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `uniform float t; varying vec3 n; varying vec3 p;
        float h(vec3 q){ return fract(sin(dot(q,vec3(17.1,31.7,57.3)))*4358.5); }
        float ns(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 q=p; float a=t*0.02; q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz; float l=ns(q*3.4)*0.5+ns(q*8.0)*0.3+ns(q*19.0)*0.2;
          vec3 c=mix(vec3(0.05,0.2,0.5),vec3(0.16,0.42,0.22),smoothstep(0.5,0.56,l)); c=mix(c,vec3(0.6,0.52,0.36),smoothstep(0.62,0.72,l));
          float cl=ns(q*5.0+vec3(t*0.03))*0.6+ns(q*vec3(9.0,22.0,9.0))*0.4; c=mix(c,vec3(1.0),smoothstep(0.56,0.74,cl)*0.85);
          float d=max(0.0,dot(n,normalize(vec3(0.6,0.5,0.6)))); float rim=pow(1.0-max(0.0,n.z),3.0);
          gl_FragColor=vec4(c*(0.06+d*1.15)+vec3(0.25,0.5,1.0)*rim*(0.25+d),1.0);\n#include <colorspace_fragment>\n}`,
    }), -21, 20, -46, { shadow: false });
    const halo = st.sprite("#4f8dff", 44, 0.4);
    halo.position.copy(planet.position).setZ(-60);
    st.world.add(halo);
    const neb = [["#7a3cff", 16, 14, 50], ["#ff4fa0", 24, 6, 34], ["#2fb8ff", 2, 22, 40]] as const;
    for (const [c, x, y, r] of neb) { const n = st.sprite(c, r, 0.28); n.position.set(x, y, -70); st.world.add(n); }
    // the base
    for (const [n, x, z, ry, k] of [["basemodule_A", -8.5, -3, 0.4, 2], ["basemodule_E", -13, -6, -0.2, 2.2], ["cargodepot_A", 9, -4, -0.5, 2], ["structure_tall", 13.5, -7, 0, 2.2], ["windturbine_tall", -4.8, -8, 0.3, 1.8], ["landingpad_large", 5.6, -9, 0, 1.8], ["lander_A", 5.6, -9, 0.6, 1.8], ["solarpanel", -5.6, -1.6, 0.3, 1.8], ["solarpanel", -7.6, -0.6, 0.3, 1.8], ["containers_A", 5.8, -2, 0.4, 1.8], ["cargo_A_stacked", 7.2, -0.8, 0.9, 1.6], ["spacetruck_large", 10.5, 0.4, -1.1, 1.9], ["lights", -3.4, -2.2, 0.8, 1.7], ["lights", 3.4, -2.2, -0.8, 1.7]] as const) st.prop("space", n, x, z, { ry, s: k, y: n === "lander_A" ? 0.95 : 0 });
    st.scatter("space", "rocks_B", Array.from({ length: 16 }, (_, i) => ({ x: (rnd(i) - 0.5) * 60, z: -14 - rnd(i + 9) * 26, ry: rnd(i + 4) * 6, s: 1.5 + rnd(i + 2) * 3 })));
    st.lamp(-3.4, 2.3, -2.2, "#9fd0ff", 14, { glow: 1.6 });
    st.lamp(3.4, 2.3, -2.2, "#9fd0ff", 14, { glow: 1.6 });
    // cannon
    const mount = new THREE.Group();
    st.world.add(mount);
    st.mesh(new THREE.CylinderGeometry(1.1, 1.5, 0.7, 10), st.mat("#4e5a88", { metal: 0.5, rough: 0.4, flat: true }), 0, 0.35, 0, { parent: mount });
    st.mesh(new THREE.TorusGeometry(1.15, 0.07, 8, 24), st.mat("#7fe7ff", { glow: 1.6 }), 0, 0.72, 0, { parent: mount, shadow: false }).rotation.x = Math.PI / 2;
    const gun = new THREE.Group();
    gun.position.y = 1.35;
    mount.add(gun);
    const barrel = st.prop("fps", "blaster-repeater", 0, 0, { parent: gun, s: 1.5, y: -0.4 });
    barrel.rotation.set(0, Math.PI, 0);
    const shieldM = st.mesh(new THREE.SphereGeometry(2.6, 24, 14, 0, TAU, 0, Math.PI / 2), st.mat("#7fd8ff", { alpha: 0.16, glow: 0.8 }), 0, 0, 0, { shadow: false });
    const meera = dress(st, CAST.meera).at(-2.6, 0.7, 0.3);
    const tr = new Tracer(st, "#9fe7ff", 0.07);
    const crowd = new Crowd(st, (e) => {
      if (e.kind === "power") return crystal(st, e.d.p as string);
      const o = ship(st, e.kind, (e.d.hue as number) ?? 0);
      const boss = e.kind === "boss";
      return { o, h: boss ? 2.6 : 1.1, tick: (en, dt) => { const r = o.getObjectByName("ring"); if (r) r.rotation.y += dt * 1.6; o.rotation.z = Math.sin(st.t * 2 + en.id) * 0.12; if (boss) o.rotation.x = 0.25; },
        die: () => { st.emit(o.position, "#ffd27a", boss ? 90 : 34, { speed: boss ? 11 : 6.5, size: boss ? 0.8 : 0.45, g: -1.5 }); st.emit(o.position, "#ff5c8a", 16, { speed: 4, size: 0.7, g: 0, grow: 1.5 }); return 0; } };
    }, (v, e) => { st.unproject(e.x, e.y, WALL, v.o.position); });
    const from = V(0, 0, 0);
    return { update: (s, dt) => {
      crowd.sync(s, dt);
      (planet.material as THREE.ShaderMaterial).uniforms.t!.value = st.t;
      const t = crowd.get(s.targetId)?.o.position;
      const aim = (s.g.aim as number) ?? -Math.PI / 2;
      gun.rotation.z = 0;
      const dir = t ? t.clone().sub(gun.getWorldPosition(from)).normalize() : V(Math.cos(aim), -Math.sin(aim), 0);
      gun.quaternion.setFromUnitVectors(V(0, 0, -1), dir);
      const rec = Math.max(0, 1 - (s.t - s.shotAt) / 0.08);
      gun.position.copy(V(0, 1.35, 0)).addScaledVector(dir, -0.3 * rec);
      gun.getWorldPosition(from).addScaledVector(dir, 1.4);
      tr.update(s, dt, from, t);
      shieldM.visible = s.shield > 0;
      meera.idle(s.t - s.lastHitAt < 0.8 ? "Hit_A" : s.combo >= 10 ? "Cheer" : "Idle");
    } };
  },
};

// ── 2. Night Shift ───────────────────────────────────────────────────────
const nightShift: SkinDef = {
  kits: ["spooky", "dungeon", "arms", "fps", "city"], chars: ["rogue", "skeleton-minion", "skeleton-warrior", "skeleton-rogue", "skeleton-mage"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.night, fog: ["#1b2a3a", 14, 48], hemi: { sky: "#5f86b8", ground: "#22301f", power: 1.05 }, moon: { x: 0.42, y: 0.34, r: 0.075, color: "#e8f0d8" } });
    st.setCam([0, 5.4, 13], [0, 1.7, 0], 42);
    st.ground("#2f4030", "#3b4a35", 60);
    st.scatter("spooky", "path_A", Array.from({ length: 26 }, (_, i) => ({ x: -12 + (i % 13) * 2, z: 2 + Math.floor(i / 13) * 2, ry: (i % 4) * 1.57 })), { shadow: false });
    st.scatter("spooky", "fence", Array.from({ length: 12 }, (_, i) => ({ x: -22 + i * 4, z: -8 })));
    st.scatter("spooky", "gravestone", Array.from({ length: 12 }, (_, i) => ({ x: -8 + i * 2.4 + rnd(i), z: -5.6 + rnd(i + 3) * 1.6, ry: (rnd(i + 7) - 0.5) * 0.6 })));
    st.scatter("spooky", "grave_B", [{ x: 3, z: -6.6, ry: 0.1 }, { x: 10, z: -6.2, ry: -0.1 }, { x: -5, z: -6.5 }]);
    st.scatter("spooky", "tree_dead_large", [{ x: -9, z: -10, s: 1.5 }, { x: 6, z: -11, ry: 2, s: 1.7 }, { x: 15, z: -9, ry: 1, s: 1.4 }]);
    st.scatter("spooky", "tree_pine_orange_large", Array.from({ length: 10 }, (_, i) => ({ x: -26 + i * 6, z: -15 - rnd(i) * 6, ry: i, s: 1 + rnd(i + 1) * 0.4 })));
    st.prop("spooky", "crypt", 12.5, -12, { ry: -0.3 });
    st.prop("spooky", "post_lantern", 1.5, -3.4, { ry: 1.6 });
    st.prop("spooky", "post_lantern", -8.2, -3.2, { ry: 1.4 });
    st.prop("spooky", "pumpkin_orange_jackolantern", 6, -4, { ry: 0.3 });
    st.prop("spooky", "coffin_decorated", 9, -4.4, { ry: 1.2 });
    st.lamp(1.5, 2.7, -2.5, "#ffb45c", 26, { flicker: 0.5, glow: 2.2 });
    st.lamp(-8.2, 2.7, -2.4, "#ffb45c", 22, { flicker: 0.4, glow: 2.2 });
    st.lamp(6, 0.7, -3.4, "#ff8a2c", 9, { flicker: 0.6, glow: 1.6 });
    // the record room door Raju is guarding
    for (const [n, x, z, ry] of [["wall_doorway", -13.2, 2.2, Math.PI / 2], ["wall_shelves", -13.2, -1.8, Math.PI / 2], ["wall", -13.2, 6.2, Math.PI / 2]] as const) st.prop("dungeon", n, x, z, { ry });
    st.prop("dungeon", "torch_mounted", -12.6, 0.2, { y: 2.6, ry: Math.PI / 2 });
    st.lamp(-12.2, 3.1, 0.2, "#ffa04a", 18, { flicker: 0.5, glow: 1.8 });
    const anchor = new THREE.Group();
    st.world.add(anchor);
    const planks = [0, 1, 2, 3, 4].map((i) => st.prop("dungeon", ["crates_stacked", "barrier", "barrel_large", "box_large", "barrel_small_stack"][i]!, 0, 0, { parent: anchor }));
    planks.forEach((p, i) => { p.position.set([0.2, 0.3, 0.1, 0.4, 0][i]!, 0, [-3.4, 0.1, -1.7, 1.5, 2.7][i]!); p.rotation.y = i === 1 ? Math.PI / 2 : i; p.scale.setScalar([0.75, 0.6, 0.62, 0.62, 0.6][i]!); });
    const raju = dress(st, CAST.raju).idle("2H_Ranged_Aiming");
    const gun = st.prop("fps", "blaster", 0, 0, { parent: raju.bone("handslot.r"), s: 0.6 });
    gun.rotation.set(0, Math.PI, 0);
    gun.position.set(0, 0.1, 0);
    const tr = new Tracer(st, "#ffe27a", 0.05);
    st.weather("fireflies", 0.8);
    const crowd = new Crowd(st, (e) => {
      if (e.kind === "power") return crystal(st, e.d.p as string);
      const boss = e.kind === "boss";
      const a = st.actor(boss ? "skeleton-mage" : e.kind === "brute" ? "skeleton-warrior" : e.kind === "runner" ? "skeleton-rogue" : "skeleton-minion");
      a.root.rotation.y = -Math.PI / 2;
      if (boss) a.scale(2.1).hold(st.lib!.prop("arms", "Skeleton_Staff"));
      else if (e.kind === "brute") a.scale(1.35).hold(st.lib!.prop("arms", "Skeleton_Axe"));
      else a.scale(0.98 + rnd(e.id) * 0.1);
      a.idle(e.kind === "runner" ? "Running_A" : boss ? "Walking_A" : "Walking_D_Skeletons", 0, boss ? 0.55 : e.kind === "brute" ? 0.8 : 1.1);
      return { o: a.root, a, h: a.height + 0.1, die: () => { a.idle("Idle"); void a.play(rnd(e.id) > 0.5 ? "Death_A" : "Death_C_Skeletons", { hold: true, speed: 1.4 }); st.emit(a.root.position.clone().setY(1.2), "#e8e2c8", boss ? 60 : 16, { speed: 4 }); return 1.5; } };
    }, (v, e, s, dt) => {
      st.unproject(e.x, e.kind === "power" ? e.y + 50 : e.y, GROUND, v.o.position);
      if (e.kind === "power") v.o.position.y = 1.4;
      if (v.a && !dt) v.a.mixer.timeScale = 0;
      else if (v.a) v.a.mixer.timeScale = 1;
      void s;
    });
    const from = V(0, 0, 0);
    let hurt = -9;
    return { update: (s, dt) => {
      const base = st.unproject(s.playerX, s.playerY + 30, GROUND, V(0, 0, 0)) ?? V(-9, 0, 2);
      raju.root.position.set(base.x - 0.6, 0, base.z - 1.4);
      anchor.position.set(base.x + 1.7, 0, base.z - 1.6);
      planks.forEach((p, i) => { p.visible = i < Math.ceil(lives(s) * 5); });
      crowd.sync(s, dt);
      const v = crowd.get(s.targetId);
      const t = v ? v.o.position.clone().setY(v.o.position.y + v.h * 0.55) : undefined;
      raju.root.rotation.y = t ? Math.atan2(t.x - raju.root.position.x, t.z - raju.root.position.z) : Math.PI / 2;
      if (s.lastHitAt !== hurt && s.t - s.lastHitAt < 0.2) { hurt = s.lastHitAt; void raju.play("Hit_A"); }
      gun.getWorldPosition(from);
      tr.update(s, dt, from, t);
    } };
  },
};

// ── 3. Fort Akshar ───────────────────────────────────────────────────────
const fort: SkinDef = {
  kits: ["hex", "arms", "plat"], chars: ["knight", "rogue-hooded", "skeleton-warrior", "skeleton-minion", "skeleton-rogue"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.day, sky: ["#4f8fd0", "#a9cfe6", "#ffe3b8"], fog: ["#e8d8b8", 34, 120], sun: { color: "#ffe2a8", power: 2.9, from: [11, 13, 8] } });
    st.setCam([0.5, 10.5, 15.5], [0.5, 0.6, 0.4], 42);
    st.shadowBox(19);
    st.ground("#6f8a3f", "#88994a", 70);
    const road = st.mat("#c9a36a");
    const lanes = [0, 1, 2].map(() => { const m = st.mesh(new THREE.BoxGeometry(60, 0.06, 1.9), road, 8, 0.02, 0, { shadow: false }); return m; });
    // fort
    const W = 4.2;
    st.prop("hex", "building_castle_blue", -15.5, -1.5, { s: 3.6, ry: Math.PI / 2 });
    for (let i = 0; i < 6; i++) st.prop("hex", i % 2 ? "wall_straight" : "wall_straight_gate", -10.6, -11 + i * 4.4, { s: 2.25, ry: Math.PI / 2 });
    const towers = [0, 1, 2].map(() => st.prop("hex", "building_tower_B_blue", 0, 0, { s: 1.9, ry: Math.PI / 2 }));
    st.prop("hex", "building_barracks_blue", -15, 7.5, { s: 2.6, ry: 1 });
    st.prop("hex", "building_well_blue", -12.6, 4.5, { s: 2.2 });
    for (const [n, x, z, k] of [["hills_A_trees", 6, -13, 5], ["mountain_B_grass_trees", 20, -24, 9], ["mountain_A", -4, -30, 11], ["mountain_C", 34, -30, 12], ["hills_B_trees", 15, -14, 4.6], ["building_windmill_blue", -2, -13, 3.4], ["building_home_B_blue", 1.8, -11.4, 2.6], ["building_home_A_blue", -5.5, -11.8, 2.6], ["building_grain", 10, -10.2, 2.4], ["trees_B_medium", 9, 9.4, 2.6], ["trees_A_medium", -4, 9.8, 2.4], ["trees_B_large", 16, 9.6, 2.6], ["tent", 17, -7.6, 5], ["tent", 19, -8.6, 5]] as const) st.prop("hex", n, x, z, { s: k, ry: x });
    st.scatter("hex", "tree_single_B", Array.from({ length: 26 }, (_, i) => ({ x: -8 + rnd(i) * 40, z: i % 3 ? -10 - rnd(i + 5) * 8 : 9 + rnd(i + 5) * 3, s: 2 + rnd(i + 1) * 1.4, ry: i })));
    st.scatter("plat", "grass", Array.from({ length: 60 }, (_, i) => ({ x: -9 + rnd(i) * 34, z: -8 + rnd(i + 5) * 17, s: 1 + rnd(i) })), { shadow: false });
    const clouds = Array.from({ length: 6 }, (_, i) => st.prop("hex", i % 2 ? "cloud_big" : "cloud_small", -30 + i * 13, -26, { y: 13 + rnd(i) * 5, s: 2 }));
    const veer = dress(st, CAST.veer, ["1H_Sword", "Badge_Shield"]).at(-9.2, 0, Math.PI / 2);
    const archers = [0, 1, 2].map(() => { const a = dress(st, CAST.archer, ["2H_Crossbow"]).scale(0.95); a.root.visible = false; a.root.rotation.y = Math.PI / 2; a.idle("2H_Ranged_Aiming"); return a; });
    const tr = new Tracer(st, "#ffd36b", 0.045);
    st.weather("petals", 0.4);
    const crowd = new Crowd(st, (e) => {
      if (e.kind === "hire") return crystal(st, "shield");
      const boss = e.kind === "boss";
      const a = st.actor(boss ? "skeleton-warrior" : (["skeleton-minion", "skeleton-rogue", "skeleton-warrior"] as const)[e.id % 3]!);
      a.root.rotation.y = -Math.PI / 2;
      a.hold(st.lib!.prop("arms", boss ? "Skeleton_Axe" : e.id % 2 ? "Skeleton_Blade" : "Skeleton_Axe"));
      if (boss || e.id % 3 === 2) a.hold(st.lib!.prop("arms", boss ? "Skeleton_Shield_Large_A" : "Skeleton_Shield_Small_A"), "l");
      a.scale(boss ? 1.9 : 0.92).idle("Walking_A", 0, boss ? 0.6 : 1.2);
      return { o: a.root, a, h: a.height, die: () => { void a.play("Death_A", { hold: true, speed: 1.5 }); st.emit(a.root.position.clone().setY(1), "#e9dcc0", boss ? 60 : 14); return 1.3; } };
    }, (v, e) => { st.unproject(e.x, e.y, GROUND, v.o.position); if (e.kind === "hire") v.o.position.y = 1.3; });
    let hurt = -9;
    return { update: (s, dt) => {
      for (const c of clouds) { c.position.x += dt * 0.5; if (c.position.x > 48) c.position.x = -48; }
      for (let i = 0; i < 3; i++) {
        const p = st.unproject(116, s.h * (0.52 + i * 0.18), GROUND, V(0, 0, 0));
        if (!p) continue;
        lanes[i]!.position.z = p.z;
        towers[i]!.position.set(p.x - 2.2, 0, p.z - 1.5);
        const on = !!(s.g.archers as number[])?.[i];
        const a = archers[i]!;
        if (on && !a.root.visible) st.emit(V(p.x, 1.5, p.z), "#ffd45c", 26);
        a.root.visible = on;
        a.root.position.set(p.x, 0, p.z);
        const shot = s.g[`shot${i}`] as number | undefined;
        if (shot && s.t - shot < 0.05 && a.d.shot !== shot) { a.d.shot = shot; void a.play("2H_Ranged_Shoot", { speed: 1.4 }); }
      }
      const p1 = st.unproject(60, s.h * 0.7, GROUND, V(0, 0, 0));
      if (p1) veer.root.position.set(p1.x + 0.6, 0, p1.z);
      if (s.lastHitAt !== hurt && s.t - s.lastHitAt < 0.2) { hurt = s.lastHitAt; void veer.play("Block_Hit"); }
      crowd.sync(s, dt);
      const v = crowd.get(s.targetId);
      tr.update(s, dt, veer.root.position.clone().add(V(0.6, 1.6, 0)), v ? v.o.position.clone().setY(v.o.position.y + v.h * 0.5) : undefined);
    } };
  },
};

// ── 4. Gravity Typer ─────────────────────────────────────────────────────
const gravity: SkinDef = {
  kits: ["space", "fps"], chars: [],
  build: (st) => {
    st.sway = false;
    st.env(ENV.space);
    st.setCam([0, 6, 18], [0, 6, 0], 42);
    for (const [c, x, y, r, a] of [["#1f6fff", -20, 16, 60, 0.3], ["#13d0c0", 22, 4, 44, 0.22], ["#8a3cff", 4, 26, 50, 0.24]] as const) { const n = st.sprite(c, r, a); n.position.set(x, y, -60); st.world.add(n); }
    const gas = st.mesh(new THREE.SphereGeometry(9, 40, 26), new THREE.ShaderMaterial({
      vertexShader: "varying vec3 n; varying vec3 p; void main(){ n=normalize(normalMatrix*normal); p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec3 n; varying vec3 p; void main(){ float b=sin(p.y*22.0+sin(p.x*5.0+p.y*9.0)*0.7)*0.5+0.5; vec3 c=mix(vec3(0.85,0.55,0.32),vec3(0.42,0.2,0.3),b); c=mix(c,vec3(0.95,0.82,0.62),smoothstep(0.6,1.0,sin(p.y*9.0+1.0))); float s=length((p-normalize(vec3(0.3,-0.25,0.9)))*vec3(1.0,2.2,1.0)); c=mix(vec3(0.8,0.25,0.15),c,smoothstep(0.14,0.24,s)); float d=max(0.0,dot(n,normalize(vec3(0.7,0.4,0.5)))); gl_FragColor=vec4(c*(0.05+d*1.2)+vec3(0.9,0.5,0.3)*pow(1.0-max(0.0,n.z),4.0)*0.4,1.0);\n#include <colorspace_fragment>\n}",
    }), 17, 15, -30, { shadow: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(11.5, 17, 64), new THREE.MeshBasicMaterial({ color: "#d9b48a", transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.copy(gas.position);
    ring.rotation.set(-1.25, 0.35, 0);
    st.world.add(ring);
    const belt = st.scatter("space", "rock_A", Array.from({ length: Math.round(90 * st.density) }, (_, i) => ({ x: (rnd(i) - 0.5) * 70, y: -8 + rnd(i + 3) * 34, z: -14 - rnd(i + 8) * 34, s: 0.6 + rnd(i + 5) * 2.4, ry: i })), { shadow: false });
    // Nova's ship
    const nova = new THREE.Group();
    st.world.add(nova);
    const hull = st.mat("#e6ecf7", { metal: 0.4, rough: 0.35 });
    const accent = st.mat("#2f8dff", { metal: 0.4, rough: 0.3 });
    st.mesh(new THREE.ConeGeometry(0.5, 2.2, 8), hull, 0, 0.3, 0, { parent: nova });
    st.mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.7, 8), accent, 0, -1.1, 0, { parent: nova });
    st.mesh(new THREE.SphereGeometry(0.27, 12, 10), st.mat("#5ad1ff", { glow: 0.9, rough: 0.1 }), 0, 0.35, 0.3, { parent: nova });
    for (const sx of [-1, 1]) { const w = st.mesh(new THREE.BoxGeometry(1.2, 0.8, 0.09), accent, sx * 0.85, -0.7, 0, { parent: nova }); w.rotation.z = sx * -0.45; st.prop("fps", "blaster", sx * 1.05, 0, { parent: nova, s: 0.55, y: -0.5 }).rotation.set(-Math.PI / 2, 0, 0); }
    const jet = st.sprite("#5ad1ff", 1.8, 0.95);
    jet.position.y = -1.8;
    nova.add(jet);
    const tr = new Tracer(st, "#5ad1ff", 0.07);
    const hole = new THREE.Group();
    st.mesh(new THREE.SphereGeometry(1.6, 24, 18), new THREE.MeshBasicMaterial({ color: "#000" }), 0, 0, 0, { parent: hole, shadow: false });
    const disc = new THREE.Mesh(new THREE.RingGeometry(1.8, 4.6, 48), new THREE.MeshBasicMaterial({ color: "#b28cff", transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    hole.add(disc, st.sprite("#b28cff", 12, 0.7));
    hole.position.set(0, 7, -1);
    st.world.add(hole);
    const crowd = new Crowd(st, (e) => {
      if (e.kind === "power") return crystal(st, e.d.p as string);
      const g = new THREE.Group();
      const comet = e.kind === "comet";
      const k = (e.r / 15) * (comet ? 1.1 : 1.35);
      const r = st.prop("space", rnd(e.id) > 0.5 ? "rock_B" : "rock_A", 0, 0, { parent: g, s: k * 1.7, mat: comet ? st.mat("#9fe8ff", { glow: 0.45, rough: 0.2 }) : undefined });
      r.position.y = -0.3 * k;
      const spin = new THREE.Group();
      spin.add(r);
      g.add(spin);
      const heat = st.sprite(comet ? "#8fe8ff" : "#ff8a4a", 2.6 * k, comet ? 0.8 : 0.12);
      heat.position.y = comet ? 0.7 : 0.4;
      g.add(heat);
      return { o: g, h: 0.8 * k + 0.2, tick: (en, dt) => { spin.rotation.x += dt * (1 + rnd(en.id) * 2); spin.rotation.z += dt * (rnd(en.id + 3) * 2 - 1); if (!comet) heat.material.opacity = Math.min(0.75, en.vy / 160); },
        die: () => { st.emit(g.position, comet ? "#bfefff" : "#c9b8a8", 28, { speed: 6, size: 0.4, g: -1 }); st.emit(g.position, "#ffb060", 10, { speed: 3, size: 0.7, g: 0, grow: 1 }); return 0; } };
    }, (v, e) => { st.unproject(e.x, e.y, WALL, v.o.position); });
    let px = 0;
    return { update: (s, dt) => {
      crowd.sync(s, dt);
      belt.position.y = -((st.t * 0.5) % 6);
      gas.rotation.y += dt * 0.02;
      const p = st.unproject(s.playerX, s.playerY - 4, WALL, V(0, 0, 0));
      if (p) { nova.rotation.z += ((px - p.x) * 1.6 - nova.rotation.z) * Math.min(1, dt * 8); px += (p.x - px) * Math.min(1, dt * 12); nova.position.copy(p).add(V(0, 0.9, 0)); nova.rotation.y = nova.rotation.z * 1.4; }
      jet.scale.setScalar(1.5 + Math.random() * 0.6);
      const bh = s.t - ((s.g.bh as number) ?? -9);
      hole.visible = bh < 1.4;
      if (hole.visible) { hole.scale.setScalar(Math.sin(Math.min(1, bh / 1.4) * Math.PI) * 1.2 + 0.01); disc.rotation.z += dt * 9; }
      tr.update(s, dt, nova.position.clone().add(V(0, 1.4, 0)), crowd.get(s.targetId)?.o.position);
    } };
  },
};

// ── 5. Runners ───────────────────────────────────────────────────────────
function cow(st: Stage3D) {
  const g = new THREE.Group();
  const w = st.mat("#f3ece0");
  const b = st.mat("#5a3b28");
  st.mesh(new THREE.BoxGeometry(2.1, 1.1, 0.95), w, 0, 1.35, 0, { parent: g });
  st.mesh(new THREE.BoxGeometry(0.8, 0.7, 0.97), b, -0.4, 1.5, 0, { parent: g });
  st.mesh(new THREE.BoxGeometry(0.75, 0.7, 0.62), w, 1.35, 1.85, 0, { parent: g });
  st.mesh(new THREE.BoxGeometry(0.3, 0.42, 0.52), st.mat("#e9a9a0"), 1.78, 1.72, 0, { parent: g });
  for (const z of [-0.28, 0.28]) { const h = st.mesh(new THREE.ConeGeometry(0.09, 0.45, 6), st.mat("#d8cba8"), 1.25, 2.35, z, { parent: g }); h.rotation.x = z; }
  const legs = [[0.8, 0.3], [0.8, -0.3], [-0.8, 0.3], [-0.8, -0.3]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x!, 0.9, z!); st.mesh(new THREE.BoxGeometry(0.26, 0.9, 0.26), w, 0, -0.45, 0, { parent: p }); g.add(p); return p; });
  st.world.add(g);
  return { g, run: (t: number) => legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 13 + (i % 2) * Math.PI) * 0.7; }) };
}
/** The hero leaps exactly when a cleared obstacle passes under the feet. */
function heroJump3(s: GameState, crowd: Crowd, x: number) {
  let h = 0;
  for (const e of s.entities) {
    if (!e.d.cleared || e.kind === "chai" || e.kind === "lantern") continue;
    const v = crowd.get(e.id);
    if (!v) continue;
    const d = Math.abs(v.o.position.x - x) / (e.kind === "gap" ? 2.9 : 2.5);
    if (d < 1) h = Math.max(h, Math.cos((d * Math.PI) / 2) * (e.kind === "gap" ? 1.7 : v.h * 0.75 + 0.9));
  }
  return h;
}
const pxToWorld = (st: Stage3D, s: GameState, px: number) => { const a = st.unproject(0, s.h - 70, GROUND, V(0, 0, 0)); const b = st.unproject(px, s.h - 70, GROUND, V(0, 0, 0)); return a && b ? b.x - a.x : 0; };

const runnerRush: SkinDef = {
  kits: ["city", "kitchen", "race", "hex", "dungeon"], chars: ["rogue", "mage", "barbarian", "knight"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.storm, sky: ["#1d2c3a", "#46627a", "#9fb0ac"], fog: ["#7d9296", 18, 64], sun: { color: "#dfe9f2", power: 1.9, from: [-6, 13, 9] } });
    st.setCam([2, 4.3, 12.5], [2, 2.1, 0], 42);
    st.ground("#5f5a52", "#6d675d", 80);
    const wet = st.mesh(new THREE.BoxGeometry(160, 0.05, 6), st.mat("#4b4d55", { rough: 0.25, metal: 0.25 }), 0, 0.01, 0, { shadow: false });
    void wet;
    // a street block that repeats
    const L = 48;
    const blocks = [0, 1, 2].map((b) => {
      const g = new THREE.Group();
      const names = ["building_A", "building_C", "building_E", "building_G", "building_B", "building_D", "building_F", "building_H"];
      for (let i = 0; i < 6; i++) st.prop("city", names[(i + b * 3) % 8]!, i * 8 + 4, -9.5, { parent: g, s: 4 });
      for (let i = 0; i < 6; i++) st.prop("city", names[(i * 3 + b) % 8]!, i * 8 + 2, -19, { parent: g, s: 4.6, shadow: false });
      for (let i = 0; i < 4; i++) st.prop("city", "streetlight", i * 12 + 3, -4.4, { parent: g, s: 4 });
      for (const [n, x] of [["crate_tomatoes", 6], ["crate_carrots", 8.3], ["crate_onions", 10.6], ["crate_potatoes", 28], ["crate_cheese", 30.3], ["crate_lettuce", 32.6]] as const) st.prop("kitchen", n, x, -4.9, { parent: g, s: 0.95, ry: 0.1 });
      for (const [x, c] of [[8.3, "#d8452f"], [30.3, "#2f8f6a"], [19, "#e0a02c"], [41, "#3b6fc4"]] as const) {
        const cloth = st.mesh(new THREE.BoxGeometry(7.4, 0.12, 3), st.mat(c), x, 3.5, -5, { parent: g });
        cloth.rotation.x = 0.28;
        for (const dx of [-3.4, 3.4]) st.mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4), st.mat("#6b4a2f"), x + dx, 1.7, -3.7, { parent: g });
        for (let q = 0; q < 6; q++) st.mesh(new THREE.BoxGeometry(0.6, 0.35, 0.05), st.mat(q % 2 ? "#fff3dc" : c), x - 3.1 + q * 1.24, 3.0, -3.55, { parent: g, shadow: false });
      }
      st.prop("kitchen", "table_round_A_small", 19, -4.9, { parent: g });
      st.prop("kitchen", "pot_large", 19, -4.9, { parent: g, y: 1 });
      st.prop("dungeon", "barrel_large", 43, -5, { parent: g });
      st.prop("dungeon", "box_stacked", 38.6, -5.4, { parent: g, s: 0.8 });
      st.prop("city", b % 2 ? "car_taxi" : "car_stationwagon", 24, -4.6, { parent: g, s: 3.6, ry: Math.PI / 2, y: 0.25 });
      st.world.add(g);
      return g;
    });
    blocks.forEach((g, b) => { for (let i = 0; i < 3; i++) { const p = dress(st, folk(b * 7 + i), [], g).at(9 + i * 13 + b, -3.6, 0.2 + i); p.idle(["Idle", "Cheer", "Interact"][i]!); } });
    st.weather("rain", 1.1);
    const chotu = dress(st, CAST.chotu).idle("Running_A");
    chotu.root.rotation.y = Math.PI / 2;
    const gauri = cow(st);
    const crowd = new Crowd(st, (e) => {
      const g = new THREE.Group();
      let h = 1.6;
      if (e.kind === "cart") {
        st.mesh(new THREE.BoxGeometry(2.3, 0.22, 1.5), st.mat("#8a5a34"), 0, 0.95, 0, { parent: g });
        for (const x of [-0.7, 0.7]) for (const z of [-0.8, 0.8]) { const w = st.mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 16), st.mat("#2f2a28"), x, 0.45, z, { parent: g }); w.name = "wheel"; }
        st.prop("kitchen", ["crate_tomatoes", "crate_carrots", "crate_onions"][Math.floor((e.d.fruit as number) ?? 0)]!, 0, 0, { parent: g, y: 1.05, s: 0.75 });
        h = 2.3;
      } else if (e.kind === "cycle") { st.prop("race", "vehicle-motorcycle", 0, 0, { parent: g, ry: -Math.PI / 2, s: 0.95 }); h = 1.8; }
      else if (e.kind === "chai") {
        const p = st.prop("kitchen", "pot_A_stew", 0, 0, { parent: g, y: 1.1, s: 0.9 });
        p.name = "float";
        g.add(st.sprite("#ffcf5c", 3, 0.6));
        g.children.at(-1)!.position.y = 1.4;
        h = 2.2;
      } else {
        const m = st.mesh(new THREE.CircleGeometry(1.25, 24), st.mat("#7fb4d8", { rough: 0.05, metal: 0.6, alpha: 0.85 }), 0, 0.06, 0, { parent: g, shadow: false });
        m.rotation.x = -Math.PI / 2;
        m.scale.y = 0.6;
        h = 0.7;
      }
      return { o: g, h, tick: (_e, dt) => g.traverse((c) => { if (c.name === "wheel") c.rotation.z -= dt * 5; if (c.name === "float") c.position.y = 1.1 + Math.sin(st.t * 3) * 0.12; }) };
    }, (v, e, s) => { st.unproject(e.x, s.h - 70, GROUND, v.o.position); if (e.d.cleared && e.kind === "chai") v.o.visible = false; });
    let hurt = -9;
    return { update: (s, dt) => {
      const d = pxToWorld(st, s, (s.g.dist as number) || 0);
      blocks.forEach((g, i) => { const span = L * 3; g.position.x = ((((i * L - d + L * 1.5) % span) + span) % span) - L * 1.5; });
      crowd.sync(s, dt);
      const p = st.unproject(s.playerX, s.h - 70, GROUND, V(0, 0, 0));
      const j = p ? heroJump3(s, crowd, p.x) : 0;
      if (p) chotu.root.position.set(p.x, j, p.z);
      if (s.lastHitAt !== hurt && s.t - s.lastHitAt < 0.2) { hurt = s.lastHitAt; void chotu.play("Hit_B"); }
      else if (!(s.t - s.lastHitAt < 0.6)) chotu.idle(j > 0.15 ? "Jump_Idle" : "Running_A", 0.08, 1.25);
      s.playerY = s.h - 70 - j * 40;
      const c = s.t - ((s.g.cow as number) ?? -9);
      gauri.g.visible = c < 4 && c >= 0;
      if (gauri.g.visible && p) { gauri.g.position.set(p.x - 3.4 - Math.max(0, 1 - c) * 5 - Math.max(0, c - 3) * 5, Math.abs(Math.sin(s.t * 13)) * 0.12, p.z - 0.4); gauri.run(s.t); }
    } };
  },
};

const rooftops: SkinDef = {
  kits: ["city", "dungeon", "spooky"], chars: ["rogue"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.festive, fog: ["#4a2866", 24, 88], moon: { x: 0.45, y: 0.36, r: 0.11, color: "#ffeec8" } });
    st.setCam([2, 4.6, 12.5], [2, 2.3, 0], 42);
    const N = 46;
    const slabs = Array.from({ length: N }, (_, i) => {
      const g = new THREE.Group();
      st.mesh(new THREE.BoxGeometry(1.02, 0.35, 5), st.mat(["#b9775a", "#a9694f"][i % 2]!), 0, -0.18, 0, { parent: g });
      st.mesh(new THREE.BoxGeometry(1.02, 14, 4.7), st.mat(["#7a4a5e", "#6d4258"][Math.floor(i / 6) % 2]!), 0, -7.3, -0.05, { parent: g });
      if (i % 3 === 0) st.mesh(new THREE.BoxGeometry(0.5, 0.75, 0.06), st.mat("#ffcf7a", { glow: 1.1 }), 0, -1.6, 2.35, { parent: g, shadow: false });
      st.world.add(g);
      return g;
    });
    const L = 54;
    const city = [0, 1, 2].map((b) => {
      const g = new THREE.Group();
      const names = ["building_A", "building_C", "building_E", "building_G", "building_B", "building_D", "building_F", "building_H"];
      for (let i = 0; i < 6; i++) st.prop("city", names[(i * 5 + b) % 8]!, i * 9 + 3, -15, { parent: g, s: 5, y: -8 + rnd(i + b) * 3, shadow: false });
      for (let i = 0; i < 5; i++) { const k = st.mesh(new THREE.SphereGeometry(1.6, 14, 8, 0, TAU, 0, Math.PI / 2), st.mat("#d9b48a"), i * 11, 1.4 + rnd(i) * 2.4, -20, { parent: g, shadow: false }); k.scale.y = 1.3; }
      for (const [n, x] of [["watertower", 10], ["watertower", 37]] as const) st.prop("city", n, x, -3.4, { parent: g, s: 4.4 });
      for (let i = 0; i < 9; i++) { const l = st.sprite(["#ffb347", "#ff6b9a", "#ffe08a"][i % 3]!, 1.1, 0.95); l.position.set(i * 6 + 1, 3.6 + Math.sin(i) * 0.4, -4.4); g.add(l); }
      st.world.add(g);
      return g;
    });
    const lanterns = Array.from({ length: Math.round(26 * st.density) + 4 }, (_, i) => { const s = st.sprite("#ffa64d", 0.9 + rnd(i), 0.9); s.position.set((rnd(i) - 0.5) * 60, rnd(i + 2) * 18, -18 - rnd(i + 4) * 26); st.world.add(s); return s; });
    const kites = Array.from({ length: 5 }, (_, i) => { const m = st.mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshLambertMaterial({ color: ["#ff5c5c", "#ffd84d", "#4dd0ff", "#8aff7a", "#ff8af0"][i], side: THREE.DoubleSide }), -10 + i * 6, 8 + rnd(i) * 3, -9, { shadow: false }); m.rotation.z = Math.PI / 4; return m; });
    const kiran = dress(st, CAST.kiran).idle("Running_A");
    kiran.root.rotation.y = Math.PI / 2;
    const bubble = st.mesh(new THREE.SphereGeometry(1.6, 20, 14), st.mat("#ffd678", { alpha: 0.18, glow: 0.8 }), 0, 0, 0, { shadow: false });
    const crowd = new Crowd(st, (e) => {
      const g = new THREE.Group();
      let h = 1.9;
      if (e.kind === "tank") { st.mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 14), st.mat("#2c2f3a"), 0, 0.75, 0, { parent: g }); st.mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.2, 12), st.mat("#1c1e26"), 0, 1.58, 0, { parent: g }); }
      else if (e.kind === "lantern") { st.prop("spooky", "lantern_hanging", 0, 0, { parent: g, y: 2.4, s: 1.2 }); g.add(st.sprite("#ffd678", 3.6, 0.8)); g.children.at(-1)!.position.y = 1.6; h = 2.7; }
      else h = 0.5;
      return { o: g, h };
    }, (v, e, s) => { st.unproject(e.x, s.h - 70, GROUND, v.o.position); if (e.d.cleared && e.kind === "lantern") v.o.visible = false; });
    let hurt = -9;
    return { update: (s, dt) => {
      const d = pxToWorld(st, s, (s.g.dist as number) || 0);
      city.forEach((g, i) => { const span = L * 3; g.position.x = ((((i * L - d * 0.55 + L * 1.5) % span) + span) % span) - L * 1.5; });
      crowd.sync(s, dt);
      const gaps = s.entities.filter((e) => e.kind === "gap").map((e) => crowd.get(e.id)!.o.position.x);
      slabs.forEach((g, i) => {
        const x = ((((i - d + 23) % N) + N) % N) - 21;
        g.position.x = x;
        g.visible = !gaps.some((q) => Math.abs(q - x) < 1.55);
      });
      for (const l of lanterns) { l.position.y += dt * 0.5; if (l.position.y > 22) l.position.y = -2; }
      kites.forEach((k, i) => { k.position.x += Math.sin(st.t * 0.6 + i * 2) * dt * 1.4; k.position.y += Math.cos(st.t * 0.9 + i) * dt * 0.7; k.rotation.y = Math.sin(st.t + i) * 0.5; });
      const p = st.unproject(s.playerX, s.h - 70, GROUND, V(0, 0, 0));
      const j = p ? heroJump3(s, crowd, p.x) : 0;
      if (p) { kiran.root.position.set(p.x, j, 0.4); bubble.position.set(p.x, j + 1.2, 0.4); }
      bubble.visible = s.shield > 0;
      if (s.lastHitAt !== hurt && s.t - s.lastHitAt < 0.2) { hurt = s.lastHitAt; void kiran.play("Hit_B"); }
      else if (!(s.t - s.lastHitAt < 0.6)) kiran.idle(j > 0.15 ? "Jump_Idle" : "Running_A", 0.08, 1.25);
      s.playerY = s.h - 70 - j * 40;
    } };
  },
};

// ── 6. Food games ────────────────────────────────────────────────────────
const FOODS = ["food_dinner", "food_stew", "food_burger", "plate_food", "pot_A_stew", "food_vegetableburger", "food_ingredient_bun", "food_ingredient_tomato_slices"];
const dish = (st: Stage3D, seed: number, parent: THREE.Object3D, s = 0.85) => { const n = FOODS[Math.floor(rnd(seed) * FOODS.length)]!; return n === "plate_food" ? st.prop("dungeon", "plate_food_A", 0, 0, { parent, s }) : st.prop("kitchen", n, 0, 0, { parent, s }); };

const dhaba: SkinDef = {
  kits: ["kitchen", "dungeon", "hex", "race"], chars: ["barbarian", "rogue", "mage", "knight"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.dawn, sky: ["#5a7fb8", "#e9b79a", "#ffe6bd"], sun: { color: "#fff0d8", power: 2.2, from: [7, 13, 9] } });
    st.setCam([0, 5.6, 12.2], [0, 1.7, -0.6], 42);
    st.ground("#c9ad86", "#b6976e", 70);
    // highway behind
    st.mesh(new THREE.BoxGeometry(140, 0.05, 7), st.mat("#4a4a50"), 0, 0.02, -15, { shadow: false });
    for (let i = 0; i < 20; i++) st.mesh(new THREE.BoxGeometry(2, 0.02, 0.2), st.mat("#f2e6c8"), -40 + i * 4.4, 0.07, -15, { shadow: false });
    st.scatter("hex", "tree_single_A", Array.from({ length: 16 }, (_, i) => ({ x: -32 + i * 4.4, z: -21 - rnd(i) * 6, s: 3.4 + rnd(i + 2) * 2, ry: i })));
    st.scatter("hex", "hills_A", [{ x: -20, z: -36, s: 9 }, { x: 6, z: -40, s: 11 }, { x: 28, z: -36, s: 9 }], { shadow: false });
    const trucks = ["vehicle-truck-red", "vehicle-truck-green", "vehicle-truck-yellow"].map((n, i) => st.prop("race", n, -30 + i * 26, i % 2 ? -16.8 : -13.4, { s: 1.5, ry: i % 2 ? -Math.PI / 2 : Math.PI / 2 }));
    // the dhaba: posts, roof edge, counter, kitchen in front
    for (const x of [-8.6, 8.6]) st.mesh(new THREE.CylinderGeometry(0.16, 0.2, 6, 8), st.mat("#7a4b2a"), x, 3, -2.6);
    const awning = st.mesh(new THREE.BoxGeometry(18.6, 0.14, 2.6), st.mat("#c0392b"), 0, 6, -2.8);
    awning.rotation.x = 0.2;
    for (let i = 0; i < 15; i++) st.mesh(new THREE.BoxGeometry(1.22, 0.5, 0.05), st.mat(i % 2 ? "#fff3dc" : "#c0392b"), -8.6 + i * 1.23, 5.5, -1.5, { shadow: false });
    for (let i = 0; i < 17; i++) { const b = st.sprite(["#ffd36b", "#ff8a5c", "#8affc0"][i % 3]!, 0.75, 0.95); b.position.set(-8.4 + i * 1.05, 5.05 - Math.sin((i / 16) * Math.PI * 3) ** 2 * 0.35, -1.35); st.world.add(b); }
    for (let i = 0; i < 9; i++) st.prop("kitchen", i % 3 === 1 ? "kitchencounter_straight_B" : "kitchencounter_straight_A", -8 + i * 2, -0.2, { ry: 0 });
    st.prop("kitchen", "oven", 8.6, 2.6, { ry: -0.7 });
    st.prop("kitchen", "stove_multi_decorated", -8.4, 2.8, { ry: 0.7 });
    st.prop("kitchen", "crate_tomatoes", -6, 4.4, { s: 0.7, ry: 0.4 });
    st.prop("kitchen", "crate_onions", 6.2, 4.6, { s: 0.7, ry: -0.3 });
    st.prop("kitchen", "pot_large", 7.2, -0.3, { y: 1 });
    st.prop("kitchen", "ketchup", -7.4, -0.2, { y: 1 });
    st.prop("kitchen", "mustard", -7.0, -0.1, { y: 1 });
    st.lamp(8.4, 1.3, 1.5, "#ff7a2c", 20, { flicker: 0.6, glow: 2.4 });
    st.lamp(-8.2, 1.7, 2, "#ff8a3c", 14, { flicker: 0.6, glow: 1.6 });
    st.lamp(0, 4.6, 0.5, "#ffd9a0", 26, { glow: 0.4 });
    const pappu = dress(st, CAST.pappu).idle("Idle");
    const tray = st.prop("kitchen", "food_dinner", 0, 0, { parent: pappu.bone("handslot.r"), s: 0.7 });
    tray.rotation.x = -Math.PI / 2;
    const crowd = new Crowd(st, (e) => {
      const boss = e.kind === "boss";
      const o = boss ? { ...folk(7), cloth: "#5b2f80", body: "mage" as const } : e.kind === "trucker" ? { ...folk(e.id), body: "barbarian" as const, cloth: "#c98b2b" } : folk(e.id * 3 + 1);
      const a = dress(st, o);
      if (boss) a.scale(1.15);
      a.idle("Walking_A");
      const plate = new THREE.Group();
      dish(st, e.id, plate);
      plate.position.set(0, 0, 0);
      return { o: a.root, a, h: a.height + 0.15, tick: (en) => {
        const left = (en.d.patience as number) / (en.d.max as number);
        const arrived = a.d.z !== undefined && (a.d.z as number) > -1.75;
        a.idle(!arrived ? "Walking_A" : left < 0.3 ? "Unarmed_Idle" : "Idle", 0.2, left < 0.3 ? 2 : 1);
      }, die: () => {
        const p = a.root.position;
        if (e.d.served) { plate.position.set(p.x, 1.05, -0.2); st.world.add(plate); setTimeout(() => plate.removeFromParent(), 1800); void a.play("Cheer"); st.emit(V(p.x, 2.6, p.z), "#ff7aa0", 10, { speed: 1.6, g: 1, size: 0.3 }); }
        else { a.root.rotation.y = Math.PI; a.idle("Walking_A"); void a.walkTo(p.x, -9, { speed: 4 }); }
        return e.d.served ? 1.7 : 2;
      } };
    }, (v, e, _s, dt) => {
      const p = st.unproject(e.x, e.y, GROUND, V(0, 0, 0));
      if (!p || !v.a) return;
      const z = Math.min(-1.7, ((v.a.d.z as number) ?? -7) + dt * 5);
      v.a.d.z = z;
      const at = st.unproject(e.x, st.project(V(0, 0, -1.7)).y, GROUND, V(0, 0, 0));
      v.o.position.set(at?.x ?? p.x, 0, z);
      v.o.rotation.y = 0;
    });
    let px = 0;
    return { update: (s, dt) => {
      trucks.forEach((t, i) => { t.position.x += (i % 2 ? -1 : 1) * dt * (5 + i); if (Math.abs(t.position.x) > 42) t.position.x = -Math.sign(t.position.x) * 42; });
      crowd.sync(s, dt);
      const at = st.unproject(s.playerX, st.project(V(0, 0, 2.6)).y, GROUND, V(0, 0, 0));
      if (at) {
        const v = (at.x - px) / Math.max(dt, 0.001);
        px = at.x;
        pappu.root.position.set(px, 0, 2.6);
        const go = Math.abs(v) > 0.6;
        pappu.idle(go ? "Running_A" : s.t - s.shotAt < 0.4 ? "Interact" : "Idle", 0.12);
        pappu.root.rotation.y = go ? Math.sign(v) * 1.9 : Math.PI - 0.35;
      }
      if (Math.random() < dt * 3) st.emit(V(8.4, 2.2, 2.4), "#6b5a50", 2, { speed: 0.4, up: 1.4, g: 0.4, size: 0.7, life: 1.6, grow: 1.4 });
    } };
  },
};

const buffet: SkinDef = {
  kits: ["kitchen", "dungeon"], chars: ["mage", "rogue", "knight", "barbarian"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.festive, sky: ["#0e1030", "#2c2a6a", "#7a4a9a"], fog: ["#33306e", 26, 80] });
    st.setCam([0, 5.6, 16], [0, 5.6, 0], 42);
    st.ground("#6a3550", "#5a2c48", 60);
    const carpet = st.mesh(new THREE.BoxGeometry(5, 0.05, 40), st.mat("#a8243c"), 0, 0.02, -6, { shadow: false });
    void carpet;
    // mandap with garlands and curtains
    for (const x of [-9, 9]) for (const z of [-7, -2]) { st.mesh(new THREE.CylinderGeometry(0.25, 0.25, 11, 10), st.mat("#e8c46a", { metal: 0.4, rough: 0.4 }), x, 5.5, z); st.mesh(new THREE.SphereGeometry(0.45, 12, 10), st.mat("#f2b134"), x, 11.1, z); }
    for (let i = 0; i < 9; i++) { const c = st.mesh(new THREE.PlaneGeometry(2.2, 9), st.mat(i % 2 ? "#c2417c" : "#f0a63a"), -8.8 + i * 2.2, 6.4, -8.4, { shadow: false }); c.rotation.y = i % 2 ? 0.3 : -0.3; }
    for (let g = 0; g < 4; g++) for (let i = 0; i < 16; i++) st.mesh(new THREE.SphereGeometry(0.17, 7, 6), st.mat(i % 3 ? "#ff9d1c" : "#ffd23c", { glow: 0.25 }), -9 + g * 4.5 + (i / 15) * 4.5, 10.9 - Math.sin((i / 15) * Math.PI) * 1.4, -2, { shadow: false });
    for (let i = 0; i < 22; i++) { const b = st.sprite(["#ffd36b", "#ff8ad0", "#8ad8ff"][i % 3]!, 0.9, 0.9); b.position.set(-9 + (i % 11) * 1.8, 9.8 - Math.floor(i / 11) * 2.2 - Math.sin(((i % 11) / 10) * Math.PI) * 0.7, -7.6); st.world.add(b); }
    for (let i = 0; i < 4; i++) { const x = [-7, -4.2, 4.2, 7][i]!; st.prop("kitchen", "table_round_A", x, -4.6 + (i % 2), { s: 0.8 }); dish(st, i + 2, st.prop("kitchen", "plate", x, -4.6 + (i % 2), { y: 0.82 }), 0.9); }
    for (let i = 0; i < 6; i++) { const f = dress(st, folk(i + 20)).at(-8.4 + i * 1.5 + (i > 2 ? 8 : 0), -6.4 + (i % 2), 0.2); f.idle(i % 2 ? "Cheer" : "Idle"); }
    st.lamp(-5, 6, -3, "#ffc48f", 26, { glow: 1.4 });
    st.lamp(5, 6, -3, "#ff9ec7", 26, { glow: 1.4 });
    const kamla = dress(st, CAST.kamla).idle("Idle");
    const plate = st.prop("kitchen", "plate", 0, 0, { parent: kamla.bone("handslot.r"), s: 0.9 });
    plate.rotation.x = -Math.PI / 2;
    const glass = (col: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(col) }, t: { value: 0 } },
      vertexShader: "varying vec3 n; varying vec3 v; void main(){ vec4 m=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }",
      fragmentShader: "uniform vec3 c; uniform float t; varying vec3 n; varying vec3 v; void main(){ float f=pow(1.0-max(0.0,dot(n,v)),2.2); vec3 ir=0.5+0.5*cos(6.28*(f*1.3+n.y*0.4+t*0.12+vec3(0.0,0.33,0.67))); float s=pow(max(0.0,dot(reflect(-v,n),normalize(vec3(-0.4,0.8,0.5)))),40.0); gl_FragColor=vec4(mix(c,ir,0.45)*(0.5+f)+s,0.12+f*0.75+s);\n#include <colorspace_fragment>\n}" });
    const mats = { bubble: glass("#9fdcff"), gold: glass("#ffd84d"), thorn: glass("#ff4f6a") } as Record<string, THREE.ShaderMaterial>;
    const ball = new THREE.SphereGeometry(1, 26, 18);
    const crowd = new Crowd(st, (e) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(ball, mats[e.kind] ?? mats.bubble!);
      b.renderOrder = 3;
      g.add(b);
      const inner = new THREE.Group();
      g.add(inner);
      if (e.kind === "thorn") { for (let i = 0; i < 14; i++) { const d = V(rnd(i) - 0.5, rnd(i + 2) - 0.5, rnd(i + 5) - 0.5).normalize(); const c = st.mesh(new THREE.ConeGeometry(0.13, 0.55, 6), st.mat("#c22a3f"), d.x, d.y, d.z, { parent: g }); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); } st.prop("kitchen", "food_ingredient_carrot", 0, 0, { parent: inner, s: 0.7, mat: st.mat("#d3252f", { glow: 0.2 }) }); }
      else { const f = dish(st, e.id, inner, 0.8); f.position.y = -0.35; }
      if (e.kind === "gold") g.add(st.sprite("#ffd84d", 3.6, 0.55));
      const k = 0.95 + rnd(e.id) * 0.2;
      return { o: g, h: 1, tick: (_en, dt) => { inner.rotation.y += dt * 1.4; b.scale.set(1 + Math.sin(st.t * 4 + e.id) * 0.04, 1 - Math.sin(st.t * 4 + e.id) * 0.04, 1); g.scale.setScalar(k); },
        die: () => { st.emit(g.position, e.kind === "gold" ? "#ffe27a" : "#bfefff", 26, { speed: 5, size: 0.24 }); return 0; } };
    }, (v, e) => { st.unproject(e.x, e.y, WALL, v.o.position); });
    let px = 0;
    return { update: (s, dt) => {
      for (const m of Object.values(mats)) m.uniforms.t!.value = st.t;
      crowd.sync(s, dt);
      for (const e of s.entities) e.d.lh = 40 * Math.min(1.3, s.h / 480); // the word hangs below the bubble
      const p = st.unproject(s.playerX, s.playerY, GROUND, V(0, 0, 0));
      const x = Math.max(-8, Math.min(8, st.unproject(s.playerX, st.project(V(0, 0, 2)).y, GROUND, V(0, 0, 0))?.x ?? p?.x ?? 0));
      const v = (x - px) / Math.max(dt, 0.001);
      px = x;
      kamla.root.position.set(px, 0, 2);
      const caught = s.t - ((s.g.catchT as number) ?? -9) < 0.7;
      kamla.idle(caught ? "Cheer" : Math.abs(v) > 0.6 ? "Running_A" : "Idle", 0.12);
      kamla.root.rotation.y = Math.abs(v) > 0.6 && !caught ? Math.sign(v) * 1.3 : 0;
    } };
  },
};

function mithai(st: Stage3D, word: string, col: string, id: number): THREE.Group {
  const g = new THREE.Group();
  const pick = /ladoo|boondi|motichoor|gulab|jamun|rasgulla|rasmalai|peda|besan/.test(word) ? 0 : /jalebi|imarti|ghevar|balushahi|chakli/.test(word) ? 1 : /barfi|katli|mysore|soan|kalakand|petha|chikki|gajak|patisa|halwa/.test(word) ? 2 : id % 4;
  if (pick === 0) { const c = /jamun/.test(word) ? "#6b2f1a" : /rasgulla|rasmalai/.test(word) ? "#fbf3df" : "#ffa21f"; st.mesh(new THREE.IcosahedronGeometry(0.6, 2), st.mat(c, { rough: 0.45, flat: true }), 0, 0, 0, { parent: g }); for (let i = 0; i < 5; i++) st.mesh(new THREE.BoxGeometry(0.13, 0.05, 0.05), st.mat("#8fd36a"), Math.cos(i * 1.3) * 0.4, 0.46, Math.sin(i * 1.3) * 0.36, { parent: g }); }
  else if (pick === 1) { for (const [r, y] of [[0.62, 0], [0.38, 0.05], [0.16, 0.08]] as const) { const m = st.mesh(new THREE.TorusGeometry(r, 0.12, 8, 24), st.mat("#ff8a10", { rough: 0.2, glow: 0.15 }), 0, y, 0, { parent: g }); m.rotation.x = Math.PI / 2; } }
  else if (pick === 2) { const m = st.mesh(new THREE.BoxGeometry(1, 0.4, 1), st.mat(["#f6ead2", "#8fcf7f", "#f3b8c9"][id % 3]!), 0, 0, 0, { parent: g }); m.rotation.y = 0.78; const f = st.mesh(new THREE.BoxGeometry(0.62, 0.02, 0.62), st.mat("#f4f7fb", { metal: 0.8, rough: 0.15 }), 0, 0.22, 0, { parent: g }); f.rotation.y = 0.78; }
  else { st.mesh(new THREE.ConeGeometry(0.62, 1, 12), st.mat("#fff2dc"), 0, 0.1, 0, { parent: g }); for (let i = 0; i < 8; i++) { const u = (i / 8) * TAU; const r = st.mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), st.mat(col), Math.cos(u) * 0.32, 0.08, Math.sin(u) * 0.32, { parent: g }); r.rotation.set(Math.sin(u) * -0.5, 0, Math.cos(u) * 0.5); } }
  return g;
}
const feast: SkinDef = {
  kits: ["hex", "kitchen", "city"], chars: ["rogue", "mage", "knight", "barbarian"],
  build: (st) => {
    st.sway = false;
    st.env({ ...ENV.festive, sky: ["#0d0726", "#3a1650", "#a03c6a"] });
    st.setCam([0, 5.4, 16], [0, 5.6, 0], 42);
    st.ground("#5a3145", "#6b3a4a", 70);
    const homes = ["building_home_A_blue", "building_home_B_blue", "building_tavern_blue", "building_church_blue", "building_market_blue"];
    for (let i = 0; i < 9; i++) st.prop("hex", homes[i % 5]!, -20 + i * 5, -9 - (i % 2) * 3, { s: 4.2, ry: (rnd(i) - 0.5) * 0.7 });
    for (let i = 0; i < 6; i++) st.prop("hex", homes[(i * 2) % 5]!, -25 + i * 10, -20, { s: 6, shadow: false });
    // rows of diyas and light strings
    for (let i = 0; i < 26; i++) { const x = -13 + i * 1.04; const z = i % 2 ? -4.6 : 3.8; st.mesh(new THREE.CylinderGeometry(0.17, 0.1, 0.13, 8), st.mat("#b5552f"), x, 0.08, z, { shadow: false }); const f = st.sprite("#ffb347", 0.75, 0.95); f.position.set(x, 0.32, z); st.world.add(f); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) { const b = st.sprite(["#ffd36b", "#ff7ab0", "#7ad8ff", "#9aff9a"][(i + r) % 4]!, 0.8, 0.9); b.position.set(-14 + i * 1.65, 8.6 + r * 1.1 - Math.sin((i / 17) * Math.PI * 2) ** 2 * 0.9, -7 - r); st.world.add(b); }
    // rangoli
    for (let i = 0; i < 24; i++) { const u = (i / 24) * TAU; const R = i % 2 ? 2 : 1.3; const m = st.mesh(new THREE.CircleGeometry(0.33, 12), new THREE.MeshBasicMaterial({ color: ["#ff5c8a", "#ffd23c", "#4dd0ff", "#7ddc7a"][i % 4] }), Math.cos(u) * R, 0.05, Math.sin(u) * R + 0.4, { shadow: false }); m.rotation.x = -Math.PI / 2; }
    for (let i = 0; i < 6; i++) dress(st, folk(40 + i)).at(-11 + i * 1.6 + (i > 2 ? 12.5 : 0), -3.2 - (i % 2), 0).idle(["Cheer", "Idle", "Sit_Floor_Idle"][i % 3]!);
    st.lamp(-6, 2, 1, "#ffb060", 20, { flicker: 0.4, glow: 0.1 });
    st.lamp(6, 2, 1, "#ffb060", 20, { flicker: 0.4, glow: 0.1 });
    const guddu = dress(st, CAST.guddu);
    const thaal = st.mesh(new THREE.CylinderGeometry(0.95, 0.75, 0.16, 20), st.mat("#f2c14e", { metal: 0.7, rough: 0.25 }), 0, 0, 0);
    let boom = 1;
    const crowd = new Crowd(st, (e) => {
      const o = mithai(st, e.word, e.d.col as string, e.id);
      return { o, h: 0.75, tick: (en, dt) => { o.rotation.y += dt * 2 * ((en.d.spin as number) || 1); o.rotation.x = Math.sin(st.t * 2 + en.id) * 0.4; }, die: () => { st.emit(o.position, "#ffd84d", 22, { speed: 4, size: 0.3 }); return 0; } };
    }, (v, e) => { st.unproject(e.x, e.y, WALL, v.o.position); });
    let px = 0;
    return { update: (s, dt) => {
      crowd.sync(s, dt);
      boom -= dt;
      if (boom <= 0) { boom = st.calm ? 5 : 0.9 + Math.random() * 1.6; const p = V((Math.random() - 0.5) * 34, 11 + Math.random() * 6, -22); const c = ["#ff5c8a", "#ffd84d", "#7ad8ff", "#a0ff8a", "#d08aff"][Math.floor(Math.random() * 5)]!; st.emit(p, c, 60, { speed: 9, g: -2.4, size: 0.75, life: 1.5 }); st.emit(p, "#ffffff", 8, { speed: 2, g: 0, size: 1.6, life: 0.3 }); }
      const x = st.unproject(s.playerX, st.project(V(0, 0, 1.4)).y, GROUND, V(0, 0, 0))?.x ?? 0;
      const v = (x - px) / Math.max(dt, 0.001);
      px = x;
      guddu.root.position.set(px, 0, 1.4);
      const run = Math.abs(v) > 0.6;
      guddu.idle(run ? "Running_A" : s.t - ((s.g.catchT as number) ?? -9) < 0.8 ? "Cheer" : "Idle", 0.12);
      guddu.root.rotation.y = run ? Math.sign(v) * 1.35 : 0;
      thaal.position.set(px, 2.25 + (run ? Math.sin(st.t * 16) * 0.06 : 0), 1.7);
    } };
  },
};

// ── 7. Word Muncher ──────────────────────────────────────────────────────
const muncher: SkinDef = {
  kits: ["hex", "plat"], chars: [],
  build: (st) => {
    st.sway = false;
    st.env(ENV.day);
    st.setCam([0, 5, 16], [0, 5, 0], 42);
    st.ground("#7cb24a", "#93c25a", 80);
    st.scatter("hex", "tree_single_B", Array.from({ length: 24 }, (_, i) => ({ x: -26 + i * 2.3, z: -9 - rnd(i) * 10, s: 3 + rnd(i + 2) * 2.4, ry: i })));
    st.scatter("hex", "hills_A_trees", [{ x: -16, z: -26, s: 9 }, { x: 8, z: -30, s: 12 }, { x: 28, z: -26, s: 9 }], { shadow: false });
    st.scatter("plat", "grass", Array.from({ length: 90 }, (_, i) => ({ x: (rnd(i) - 0.5) * 36, z: -7 + rnd(i + 5) * 12, s: 1.4 + rnd(i + 1), ry: i })), { shadow: false });
    st.prop("hex", "building_windmill_blue", 11, -10, { s: 4.6, ry: -0.5 });
    st.prop("hex", "building_well_blue", 6.4, -5, { s: 2.6 });
    st.scatter("hex", "fence_wood_straight", Array.from({ length: 12 }, (_, i) => ({ x: -10 + i * 2.7, z: -6.8, s: 2.2, ry: Math.PI / 2 })));
    const clouds = Array.from({ length: 6 }, (_, i) => st.prop("hex", i % 2 ? "cloud_big" : "cloud_small", -30 + i * 11, -22, { y: 13 + rnd(i) * 5, s: 2.2, shadow: false }));
    // Munchu: round, furry, one big mouth
    const m = new THREE.Group();
    st.world.add(m);
    const fur = st.mat("#8ad13c", { rough: 1 });
    const bodyG = new THREE.SphereGeometry(1.75, 30, 22);
    st.mesh(bodyG, fur, 0, 1.75, 0, { parent: m });
    for (let i = 0; i < 70; i++) { const y = 1 - (i / 69) * 1.7; const r = Math.sqrt(Math.max(0, 1 - y * y)); const u = i * 2.4; const d = V(Math.cos(u) * r, y, Math.sin(u) * r); if (d.x > 0.45 && Math.abs(d.y) < 0.75) continue; const c = st.mesh(new THREE.ConeGeometry(0.17, 0.5, 5), fur, d.x * 1.72, 1.75 + d.y * 1.72, d.z * 1.72, { parent: m, shadow: false }); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); }
    const eyes = [-0.55, 0.55].map((z) => { const e = new THREE.Group(); e.position.set(1.15, 2.75, z); st.mesh(new THREE.SphereGeometry(0.45, 16, 12), st.mat("#ffffff", { rough: 0.2 }), 0, 0, 0, { parent: e }); st.mesh(new THREE.SphereGeometry(0.2, 12, 10), st.mat("#1c1c28", { rough: 0.1 }), 0.32, 0, 0, { parent: e }).name = "pupil"; m.add(e); return e; });
    const mouth = new THREE.Group();
    mouth.position.set(1.3, 1.45, 0);
    m.add(mouth);
    const hole = st.mesh(new THREE.SphereGeometry(0.8, 18, 12), st.mat("#6b1530"), 0, 0, 0, { parent: mouth, shadow: false });
    const tongue = st.mesh(new THREE.SphereGeometry(0.42, 12, 8), st.mat("#ff7a9a"), 0.35, -0.28, 0, { parent: mouth, shadow: false });
    for (const [y, z, r] of [[0.42, -0.35, Math.PI], [0.42, 0.35, Math.PI], [-0.4, 0, 0]] as const) { const t = st.mesh(new THREE.ConeGeometry(0.14, 0.34, 6), st.mat("#fffbe8"), 0.55, y, z, { parent: mouth }); t.rotation.x = r; }
    for (const z of [-0.8, 0.8]) st.mesh(new THREE.SphereGeometry(0.5, 12, 8), st.mat("#6bb02c"), 0.4, 0.25, z, { parent: m }).scale.set(1.3, 0.6, 1);
    void hole; void tongue;
    const crowd = new Crowd(st, (e) => {
      const g = new THREE.Group();
      const col = ["#ff6b6b", "#4dabf7", "#ffd43b", "#b197fc", "#ff922b"][(e.d.col as number) ?? 0]!;
      const b = st.mat(col);
      st.mesh(new THREE.SphereGeometry(0.52, 16, 12), b, 0, 0, 0, { parent: g }).scale.set(1.2, 0.95, 0.95);
      st.mesh(new THREE.SphereGeometry(0.34, 14, 10), b, -0.55, 0.34, 0, { parent: g });
      const bk = st.mesh(new THREE.ConeGeometry(0.12, 0.36, 6), st.mat("#ffa41b"), -0.98, 0.32, 0, { parent: g });
      bk.rotation.z = Math.PI / 2;
      for (const z of [-0.2, 0.2]) st.mesh(new THREE.SphereGeometry(0.07, 8, 6), st.mat("#15151c"), -0.78, 0.45, z, { parent: g, shadow: false });
      const wings = [-1, 1].map((sd) => { const p = new THREE.Group(); p.position.set(0.05, 0.12, sd * 0.35); const w = st.mesh(new THREE.BoxGeometry(0.55, 0.06, 0.95), st.mat(col, { rough: 0.9 }), 0, 0, sd * 0.45, { parent: p }); w.name = "w"; g.add(p); return p; });
      const tail = st.mesh(new THREE.BoxGeometry(0.5, 0.06, 0.34), b, 0.75, 0.05, 0, { parent: g });
      tail.rotation.z = 0.3;
      return { o: g, h: 0.8, tick: (en) => { const f = Math.sin(st.t * 15 + ((en.d.flap as number) || 0)); wings[0]!.rotation.x = -f * 0.8; wings[1]!.rotation.x = f * 0.8; }, die: () => { st.emit(g.position, col, 14, { speed: 3, g: -2, size: 0.3 }); return 0; } };
    }, (v, e) => { st.unproject(e.x, e.y + Math.sin(st.t * 3 + e.id) * 3, WALL, v.o.position); });
    return { update: (s, dt) => {
      for (const c of clouds) { c.position.x -= dt * 0.6; if (c.position.x < -40) c.position.x = 40; }
      crowd.sync(s, dt);
      const p = st.unproject(s.playerX, s.playerY, WALL, V(0, 0, 0));
      if (p) m.position.set(p.x + 0.2, Math.abs(Math.sin(st.t * 2.4)) * 0.16, 0);
      const ch = s.t - ((s.g.chomp as number) ?? -9);
      const tgt = crowd.get(s.targetId)?.o.position;
      const open = ch < 0.5 ? Math.abs(Math.cos(ch * 14)) : tgt ? 1 : 0.45 + Math.sin(st.t * 2) * 0.1;
      mouth.scale.set(1, 0.25 + open * 0.85, 1 - open * 0.1);
      const ache = s.t - ((s.g.ache as number) ?? -9) < 1;
      m.rotation.z = ache ? Math.sin(s.t * 30) * 0.06 : Math.sin(st.t * 2.4) * 0.03;
      m.scale.set(1, 1 + Math.sin(st.t * 4.8) * 0.02 + (ch < 0.4 ? 0.06 : 0), 1);
      for (const e of eyes) { if (tgt) e.lookAt(tgt.x + 100, tgt.y, tgt.z); e.rotation.set(0, 0, tgt ? Math.atan2(tgt.y - 2.7, Math.max(2, tgt.x - m.position.x)) : 0); }
    } };
  },
};

export const SKINS: Record<string, SkinDef> = {
  "word-invasion": invasion,
  "zombie-survival": nightShift,
  "word-tower-defense": fort,
  "gravity-typer": gravity,
  "runner-rush": runnerRush,
  "type-runner": rooftops,
  "typing-restaurant": dhaba,
  "bubble-buffet": buffet,
  "falling-feast": feast,
  "word-muncher": muncher,
};
