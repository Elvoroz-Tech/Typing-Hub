import * as THREE from "three";
import type { RaceLane } from "../RaceScene";
import type { DuelSceneProps, DuelAction } from "../DuelScene";
import type { DetectiveSceneProps } from "../DetectiveScene";
import { ENV, type Actor, type EnvPreset, type Stage3D } from "./stage";
import { CAST, dress, folk, type Outfit } from "./looks";
import type { SceneDef } from "./Scene3D";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rnd = (seed: number) => Math.abs(Math.sin(seed * 91.7 + 3.1) * 43758.5453) % 1;

// ── Type Racer ───────────────────────────────────────────────────────────
export interface RaceLive { lanes: RaceLane[]; theme: string; countdown: number | null }
const ROAD = 300; // start → finish, world units

export const raceScene: SceneDef<RaceLive> = {
  kits: ["race", "city", "hex"],
  chars: [],
  build: (st, first) => {
    const theme = first.theme;
    const look: Record<string, { env: EnvPreset; g: [string, string]; road: string }> = {
      gully: { env: { ...ENV.dawn }, g: ["#b99a72", "#a98a62"], road: "#5b5651" },
      highway: { env: ENV.day, g: ["#86ac4e", "#9abb5c"], road: "#50535c" },
      ghats: { env: ENV.dusk, g: ["#5f8a4a", "#77984f"], road: "#55504e" },
      marine: { env: ENV.night, g: ["#3b3f58", "#45496a"], road: "#33364a" },
      himalaya: { env: { ...ENV.day, sky: ["#4a86d8", "#a9d2f5", "#f2f8ff"], fog: ["#e6f0fa", 34, 130] }, g: ["#eaf1f8", "#d3e0ec"], road: "#5d6470" },
      exam: { env: ENV.day, g: ["#86ac4e", "#9abb5c"], road: "#50535c" },
    };
    const L = look[theme] ?? look.highway!;
    st.env(L.env);
    st.shadowBox(20);
    const ground = st.ground(L.g[0], L.g[1], 260);
    ground.position.z = -150;
    const n = Math.max(4, first.lanes.length);
    const lw = 2.6;
    const W = n * lw + 1.6;
    st.mesh(new THREE.BoxGeometry(W, 0.06, ROAD + 90), st.mat(L.road, { rough: 0.95 }), 0, 0.02, -ROAD / 2, { shadow: false });
    for (const x of [-W / 2, W / 2]) st.mesh(new THREE.BoxGeometry(0.35, 0.16, ROAD + 90), st.mat("#f4f0e4"), x, 0.08, -ROAD / 2, { shadow: false });
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.02, 1.6), new THREE.MeshBasicMaterial({ color: "#efe9d6" }), (n - 1) * 100);
    const m4 = new THREE.Matrix4();
    for (let l = 1; l < n; l++) for (let i = 0; i < 100; i++) dash.setMatrixAt((l - 1) * 100 + i, m4.makeTranslation(-W / 2 + 0.8 + l * lw, 0.07, 20 - i * 3.6));
    st.world.add(dash);
    // finish arch + checkered line
    for (const [z, hint] of [[-ROAD, "finish"], [0, "start"]] as const) {
      for (let i = 0; i < Math.floor(W); i++) for (let k = 0; k < 2; k++) st.mesh(new THREE.BoxGeometry(1, 0.03, 1), st.mat((i + k) % 2 ? "#111318" : "#ffffff"), -W / 2 + 0.5 + i, 0.08, z - k, { shadow: false });
      for (const x of [-W / 2 - 0.7, W / 2 + 0.7]) st.mesh(new THREE.CylinderGeometry(0.22, 0.28, 6.4, 8), st.mat("#d7dbe6", { metal: 0.4 }), x, 3.2, z - 0.5);
      st.mesh(new THREE.BoxGeometry(W + 1.6, 1.3, 0.35), st.mat(hint === "finish" ? "#d8392b" : "#2b6fd8"), 0, 6, z - 0.5);
      const t = st.tag(hint === "finish" ? "FINISH" : "START", "#ffffff", 1.1);
      t.position.set(0, 6, z);
      (t.material as THREE.SpriteMaterial).depthTest = true;
      st.world.add(t);
    }
    // roadside
    const side = (gap: number, f: (i: number, x: number, z: number, s: number) => void, off = 4) => { for (let i = 0; i * gap < ROAD + 60; i++) for (const s of [-1, 1]) f(i * 2 + (s > 0 ? 1 : 0), s * (W / 2 + off), 14 - i * gap, s); };
    const trees = (name: string, gap: number, k: number, off: number) => { const p: { x: number; z: number; s: number; ry: number }[] = []; side(gap, (i, x, z, s) => p.push({ x: x + s * rnd(i) * 9, z: z - rnd(i + 2) * gap, s: k * (0.8 + rnd(i + 5) * 0.6), ry: i })); st.scatter("hex", name, p, { shadow: st.level === "high" }); void off; };
    const B = ["building_A", "building_B", "building_C", "building_D", "building_E", "building_F", "building_G", "building_H"];
    if (theme === "gully") {
      side(8, (i, x, z, s) => st.prop("city", B[(i * 3) % 8]!, x + s * 1.6, z, { s: 3.9, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, shadow: false }), 3);
      side(17, (_i, x, z) => st.prop("city", "streetlight", x, z, { s: 4, ry: x > 0 ? Math.PI / 2 : -Math.PI / 2 }), 0.6);
      for (let i = 0; i < 34; i++) { const b = st.mesh(new THREE.BoxGeometry(0.5, 0.6, 0.04), st.mat(["#ff5c5c", "#ffd23c", "#4dd0a0", "#ff8a3c"][i % 4]!), 0, 0, 0, { shadow: false }); b.position.set(-W / 2 + (i % 17) * (W / 16), 6.6 - Math.sin(((i % 17) / 16) * Math.PI) * 0.8, i < 17 ? -60 : -160); }
    } else if (theme === "marine") {
      const sea = st.mesh(new THREE.PlaneGeometry(160, ROAD + 200, 1, 1), st.mat("#0d2a55", { rough: 0.12, metal: 0.6 }), -W / 2 - 84, 0.05, -ROAD / 2, { shadow: false });
      sea.rotation.x = -Math.PI / 2;
      for (let i = 0; i * 9 < ROAD + 60; i++) { st.prop("city", B[(i * 5) % 8]!, W / 2 + 8, 14 - i * 9, { s: 4.6 + rnd(i) * 1.6, ry: -Math.PI / 2, shadow: false }); st.prop("city", "streetlight", -W / 2 - 1, 10 - i * 12, { s: 4.4, ry: -Math.PI / 2, shadow: false }); const g = st.sprite("#ffd28a", 2.4, 0.9); g.position.set(-W / 2 - 0.1, 4.2, 10 - i * 12); st.world.add(g); }
    } else {
      trees(theme === "himalaya" ? "tree_single_A" : "tree_single_B", 5, theme === "himalaya" ? 4 : 3.6, 4);
      trees("trees_B_medium", 21, 3, 12);
      side(46, (i, x, z, s) => st.prop("hex", ["mountain_A", "mountain_C", "mountain_B_grass_trees"][i % 3]!, x + s * 30, z, { s: 11 + rnd(i) * 6, ry: i, shadow: false, mat: theme === "himalaya" ? st.mat("#dfe9f4", { flat: true }) : undefined }), 4);
      if (theme !== "himalaya") side(60, (i, x, z, s) => st.prop("hex", ["building_home_A_blue", "building_windmill_blue", "building_home_B_blue"][i % 3]!, x + s * 7, z - 20, { s: 3.4, ry: i, shadow: false }), 4);
      side(38, (i, x, z) => st.prop("race", i % 2 ? "decoration-tents" : "decoration-forest", x + Math.sign(x) * 5, z - 30, { s: 0.8, shadow: false }), 4);
    }
    if (theme === "himalaya") st.weather("snow", 1);
    if (theme === "marine") st.weather("fireflies", 0.3);
    const models: [string, "race" | "city", number][] = [["vehicle-truck-yellow", "race", 1.05], ["vehicle-truck-red", "race", 1.05], ["vehicle-truck-green", "race", 1.05], ["vehicle-truck-purple", "race", 1.05], ["vehicle-motorcycle", "race", 1.1], ["car_police", "city", 3.6]];
    const cars = first.lanes.map((l, i) => {
      const g = new THREE.Group();
      const [name, kit, k] = models[l.name.includes("ghost") ? 4 : l.name.includes("Pace") && l.name.includes("car") ? 5 : i % 4]!;
      const b = st.prop(kit, name, 0, 0, { parent: g, s: k, ry: Math.PI, y: 0.05, mat: l.name.includes("ghost") ? st.mat("#cfe6ff", { alpha: 0.4, glow: 0.4 }) : undefined });
      const tag = st.tag(l.name, l.you ? "#ffcf5c" : l.color.startsWith("#") ? l.color : "#dfe8ff", 0.72);
      tag.position.y = 2.9;
      g.add(tag);
      g.position.set(-W / 2 + 0.8 + lw * (i + 0.5), 0, 0);
      st.world.add(g);
      return { g, b, tag, p: 0, v: 0 };
    });
    st.setCam([cars[0]!.g.position.x + 3.6, 4.6, 9], [cars[0]!.g.position.x + 1.6, 1, -6], 50);
    let dust = 0;
    return (live, dt) => {
      live.lanes.forEach((l, i) => {
        const c = cars[i];
        if (!c) return;
        const prev = c.p;
        c.p += (l.p - c.p) * Math.min(1, dt * 3.2);
        c.v += ((c.p - prev) * ROAD / Math.max(dt, 0.001) - c.v) * Math.min(1, dt * 5);
        c.g.position.z = -c.p * ROAD;
        c.b.position.y = 0.05 + (c.v > 0.4 ? Math.abs(Math.sin(st.t * 22 + i)) * 0.05 : 0);
        c.b.rotation.x = Math.min(0.06, c.v * 0.004);
        if (l.you && l.p >= 1 && !c.g.userData.done) { c.g.userData.done = 1; for (let k = 0; k < 5; k++) st.emit(V(-W / 2 + (k * W) / 4, 6, -ROAD), ["#ffcf5c", "#ff5c8a", "#7fd8ff"][k % 3]!, 40, { speed: 7, g: -5, size: 0.5, life: 1.8 }); }
      });
      const you = cars[0]!;
      dust -= dt;
      if (you.v > 1.5 && dust < 0) { dust = 0.07; for (const dx of [-0.6, 0.6]) st.emit(V(you.g.position.x + dx, 0.2, you.g.position.z + 1.5), theme === "himalaya" ? "#5a6470" : "#4a3f2e", 2, { speed: 0.8, up: 0.8, g: 0, size: 0.5, life: 0.6, grow: 1.6 }); }
      const cd = live.countdown ?? 0;
      const z = you.g.position.z;
      const fast = Math.min(1, you.v / 9);
      st.follow = { target: () => V(you.g.position.x, 0, z), offset: cd > 0 ? V(5 - cd, 2.6 + cd * 0.9, 7.5 + cd * 1.4) : V(2.6, 4.1 - fast * 0.5, 8.6 - fast), look: V(1.5, 1, -7), stiff: 4 };
      st.camera.fov += (50 + fast * 12 - st.camera.fov) * Math.min(1, dt * 2);
      st.camera.updateProjectionMatrix();
    };
  },
};

// ── Wizard Duel / Spell Brawler ──────────────────────────────────────────
const W_FOES: [Outfit, number][] = [
  [{ body: "mage", skin: "fair", hair: "#8a2a10", cloth: "#d9401f", cloth2: "#ffb02e" }, 1.1],
  [{ body: "mage", skin: "fair", hair: "#dfe9f5", cloth: "#3aa5e0", cloth2: "#dff4ff" }, 1.15],
  [{ body: "skeleton-mage" }, 1.25],
  [{ body: "mage", skin: "tan", hair: "#f2f2f2", cloth: "#d9a520", cloth2: "#fff3cf" }, 1.4],
];
const B_FOES: [Outfit, number][] = [
  [{ body: "rogue", skin: "wheat", hair: "#1d1410", cloth: "#1f8fd6", cloth2: "#ffe14d", hide: ["Rogue_Cape"] }, 1.05],
  [{ body: "barbarian", skin: "deep", hair: "#1d1410", cloth: "#5d6675", cloth2: "#2d3440", hide: ["Barbarian_Hat", "Barbarian_Cape"] }, 1.35],
  [{ body: "knight", skin: "tan", hair: "#f0f0ee", cloth: "#d9a520", cloth2: "#fff3cf", hide: ["Knight_Helmet", "Knight_Cape"] }, 1.2],
];
const BOLT: Record<DuelAction, string> = { attack: "#ff8a3c", heavy: "#ff4a2c", freeze: "#8fe3ff", heal: "#7dffb0", block: "#7fd8ff", foe: "#c58cff" };

export const duelScene: SceneDef<DuelSceneProps> = {
  kits: ["dungeon", "hex", "arms"],
  chars: ["mage", "rogue", "barbarian", "knight", "skeleton-mage"],
  build: (st, first) => {
    const wiz = first.variant === "wizard";
    if (wiz) {
      st.env({ ...ENV.dungeon, sky: ["#0a0718", "#160f33", "#2a1a4e"], hemi: { sky: "#7a63d0", ground: "#3a2430", power: 1.05 }, fog: ["#171030", 14, 44] });
      for (let x = -3; x <= 3; x++) for (let z = -1; z <= 2; z++) st.prop("dungeon", (x + z) % 3 ? "floor_tile_large" : "floor_tile_large_rocks", x * 4, z * 4 - 2, { shadow: false });
      for (let x = -3; x <= 3; x++) st.prop("dungeon", ["wall_arched", "wall_window_open", "wall", "wall_shelves"][Math.abs(x)]!, x * 4, -8);
      for (const x of [-10, -6, 6, 10]) st.prop("dungeon", "pillar_decorated", x, -6.6);
      for (const [n, x] of [["banner_red", -8], ["banner_blue", 8], ["banner_patternA_red", 0]] as const) st.prop("dungeon", n, x, -7.4, { y: 0.4 });
      for (const [n, x, z] of [["shelves", -11, -4.6], ["table_long_decorated_A", 11.4, -4], ["chest_gold", 9, -5.6], ["trunk_large_A", -9, -5], ["candle_triple", -7.6, -3.6], ["candle_triple", 7.6, -3.6]] as const) st.prop("dungeon", n, x, z, { ry: x > 0 ? -0.3 : 0.3 });
      for (const x of [-6, 6]) st.lamp(x, 3.2, -5.4, "#ff9a4a", 26, { flicker: 0.45, glow: 2.4 });
      for (let i = 0; i < 14; i++) { const c = st.prop("dungeon", "candle_lit", -9 + i * 1.4, -3.4 - (i % 3) * 1.2, { y: 4 + rnd(i) * 1.6, shadow: false }); const g = st.sprite("#ffc56a", 1.1, 0.9); g.position.y = 1.2; c.add(g); st.onTick((_d, t) => { c.position.y = 4 + rnd(i) * 1.6 + Math.sin(t * 0.8 + i) * 0.15; }); }
      const rune = new THREE.Mesh(new THREE.RingGeometry(5.6, 6, 64), new THREE.MeshBasicMaterial({ color: "#a47bff", transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      rune.rotation.x = -Math.PI / 2;
      rune.position.y = 0.08;
      st.world.add(rune);
      st.weather("embers", 0.7);
    } else {
      st.env({ ...ENV.dawn, sky: ["#4f86c8", "#f0c9a0", "#fff0d0"] });
      st.ground("#d8b88a", "#c9a878", 60);
      const pit = st.mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.12, 48), st.mat("#dcae74"), 0, 0.03, 0, { shadow: false });
      void pit;
      for (let i = 0; i < 26; i++) { const u = (i / 26) * Math.PI * 2; st.prop("dungeon", "barrel_small", Math.cos(u) * 8, Math.sin(u) * 8 - 0.2, { s: 0.55, shadow: false }); }
      for (let i = 0; i < 15; i++) { const u = Math.PI + (i / 14) * Math.PI; const a = dress(st, folk(i + 60)).at(Math.cos(u) * (9.8 + (i % 2)), Math.sin(u) * (8.4 + (i % 2)), 0); a.face(0, 0); a.idle(i % 3 ? "Cheer" : "Idle", 0, 0.8 + rnd(i) * 0.5); }
      for (const [n, x, z, k] of [["building_home_A_blue", -14, -15, 5], ["building_market_blue", 13, -15, 5], ["trees_B_large", 0, -18, 5], ["building_church_blue", 6, -18, 5.4], ["building_tavern_blue", -6, -17, 5]] as const) st.prop("hex", n, x, z, { s: k });
      for (let i = 0; i < 24; i++) { const b = st.mesh(new THREE.ConeGeometry(0.26, 0.5, 3), st.mat(["#e4572e", "#ffd23c", "#2f8f6a", "#3b6fc4"][i % 4]!), -11.5 + i, 6.4 - Math.sin((i / 23) * Math.PI * 2) ** 2, -7, { shadow: false }); b.rotation.x = Math.PI; }
      st.weather("dust", 0.35);
    }
    const you = dress(st, wiz ? CAST.ira : CAST.bholu, wiz ? ["2H_Staff"] : []).at(-4, 0.4, Math.PI / 2).scale(1.1);
    const pose = wiz ? "Idle" : "Unarmed_Idle";
    you.idle(pose);
    let foe: Actor | null = null;
    let stage = -1;
    const spawnFoe = (n: number) => {
      foe?.remove();
      const [o, k] = (wiz ? W_FOES : B_FOES)[n]!;
      foe = dress(st, o, o.body === "mage" ? [n === 3 ? "2H_Staff" : "1H_Wand"] : []).at(4, 0.4, -Math.PI / 2).scale(k);
      if (o.body === "skeleton-mage") foe.hold(st.lib!.prop("arms", "Skeleton_Staff"));
      foe.idle(pose);
      stage = n;
      st.emit(V(4, 1.2, 0.4), wiz ? "#c58cff" : "#e0b070", 40, { speed: 4, size: 0.5 });
      if (wiz) void foe.play("Taunt");
      else void foe.play("Cheer");
    };
    const bolts: { m: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; hit: () => void; c: string; big: boolean }[] = [];
    const fire = (from: THREE.Vector3, to: THREE.Vector3, c: string, big: boolean, hit: () => void) => {
      const g = new THREE.Group();
      st.mesh(new THREE.IcosahedronGeometry(big ? 0.5 : 0.28, 1), st.mat(c, { glow: 1.8 }), 0, 0, 0, { parent: g, shadow: false });
      g.add(st.sprite(c, big ? 4 : 2.4, 0.9));
      st.world.add(g);
      bolts.push({ m: g, from, to, t: 0, hit, c, big });
    };
    // ice block around a frozen foe
    const ice = st.mesh(new THREE.IcosahedronGeometry(1.8, 0), st.mat("#bfeaff", { alpha: 0.45, rough: 0.05, glow: 0.25, flat: true }), 4, 1.4, 0.4, { shadow: false });
    ice.scale.y = 1.25;
    const guard = st.mesh(new THREE.SphereGeometry(1.8, 24, 16), st.mat("#7fd8ff", { alpha: 0.2, glow: 0.8 }), -4, 1.3, 0.4, { shadow: false });
    const charge = st.sprite("#ff5c7a", 3, 0);
    st.world.add(charge);
    let last = 0;
    let youDown = false;
    let foeDown = false;
    st.setCam([0, 3.6, 12], [0, 1.8, 0], 40);
    const chest = (a: Actor, dx: number) => a.root.position.clone().add(V(dx, a.height * 0.6, 0.2));
    const punch = (a: Actor, x: number, clip: string, hit: () => void) => { const home = a.root.position.x; void a.play(clip, { speed: 1.3 }); let t = 0; const off = st.onTick((dt) => { t += dt; const k = Math.sin(Math.min(1, t / 0.6) * Math.PI); a.root.position.x = home + (x - home) * k; if (t > 0.27 && !a.d.done) { a.d.done = true; hit(); } if (t >= 0.6) { a.root.position.x = home; a.d.done = false; off(); } }); };
    return (p, dt) => {
      if (p.stage !== stage) { spawnFoe(Math.min(p.stage, (wiz ? W_FOES : B_FOES).length - 1)); stage = p.stage; foeDown = false; if (youDown) { youDown = false; you.idle(pose); void you.play("PickUp"); } }
      const f = foe!;
      if (p.action && p.action.id !== last) {
        last = p.action.id;
        const k = p.action.kind;
        const c = k === "foe" ? p.foeColor : BOLT[k];
        const hitFoe = () => { st.shake(k === "heavy" ? 0.5 : 0.22); st.emit(chest(f, -0.5), c, k === "heavy" ? 46 : 22, { speed: k === "heavy" ? 7 : 4.5 }); if (!foeDown) void f.play(k === "heavy" ? "Hit_B" : "Hit_A"); };
        const hitYou = () => { st.shake(0.4); st.emit(chest(you, 0.5), c, 26, { speed: 5 }); if (!youDown) void you.play("Hit_A"); };
        if (k === "heal") { void you.play(wiz ? "Spellcast_Raise" : "Cheer"); st.emit(you.root.position.clone().setY(0.4), "#7dffb0", 34, { speed: 1.4, up: 3, g: 0.4, spread: 1.6, life: 1.2 }); }
        else if (k === "block") { void you.play("Block"); st.emit(chest(you, 0.9), "#bfeaff", 20, { speed: 3 }); }
        else if (wiz) {
          if (k === "foe") { void f.play("Spellcast_Shoot", { speed: 1.3 }); setTimeout(() => fire(chest(f, -0.9), chest(you, 0), c, stage === 3, hitYou), 180); }
          else { void you.play(k === "heavy" ? "Spellcast_Long" : "Spellcast_Shoot", { speed: 1.5 }); setTimeout(() => fire(chest(you, 0.9), chest(f, 0), c, k === "heavy", hitFoe), 160); }
        } else if (k === "foe") punch(f, -2.4, "Unarmed_Melee_Attack_Punch_B", hitYou);
        else punch(you, 2.4, k === "heavy" ? "Unarmed_Melee_Attack_Punch_B" : k === "freeze" ? "Unarmed_Melee_Attack_Kick" : "Unarmed_Melee_Attack_Punch_A", hitFoe);
      }
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]!;
        b.t += dt / 0.34;
        b.m.position.lerpVectors(b.from, b.to, Math.min(1, b.t));
        b.m.position.y += Math.sin(Math.min(1, b.t) * Math.PI) * (b.big ? 1.1 : 0.4);
        b.m.rotation.x += dt * 12;
        st.emit(b.m.position, b.c, 2, { speed: 0.8, g: 0, up: 0.2, size: b.big ? 0.6 : 0.35, life: 0.4 });
        if (b.t >= 1) { b.hit(); b.m.removeFromParent(); bolts.splice(i, 1); }
      }
      if (p.youDown && !youDown) { youDown = true; void you.play("Death_A", { hold: true }); }
      if (!p.youDown && youDown) { youDown = false; you.idle(pose); void you.play("PickUp"); }
      if (p.foeDown && !foeDown) { foeDown = true; void f.play("Death_A", { hold: true }); st.emit(chest(f, 0), "#ffcf5c", 60, { speed: 7 }); if (!youDown) void you.play("Cheer"); }
      ice.visible = p.frozen && wiz && !p.foeDown;
      ice.rotation.y += dt * 0.3;
      f.mixer.timeScale = p.frozen && wiz && !p.foeDown ? 0.05 : 1;
      guard.visible = p.shielded;
      charge.position.copy(chest(f, -0.8));
      charge.material.opacity = p.incoming == null ? 0 : 0.35 + p.incoming * 0.6;
      charge.scale.setScalar(1.4 + (p.incoming ?? 0) * 3 + Math.sin(st.t * 20) * 0.2);
    };
  },
};

/** Lightning through the window. */
function hemiFlash(st: Stage3D, on: number) { for (const o of st.scene.children) if (o instanceof THREE.HemisphereLight) o.intensity = on ? 3.4 : 1.31; }

// ── The Typing Detective ─────────────────────────────────────────────────
export const detectiveScene: SceneDef<DetectiveSceneProps> = {
  kits: ["dungeon", "kitchen"],
  chars: ["knight", "mage", "rogue", "barbarian"],
  build: (st) => {
    st.env({ ...ENV.storm, sky: ["#0c1422", "#16233a", "#273a58"], fog: undefined, hemi: { sky: "#7f8fb8", ground: "#5a4030", power: 0.75 }, sun: { color: "#7f9fd8", power: 0.9, from: [-7, 9, 6] } });
    for (let x = -3; x <= 3; x++) for (let z = -1; z <= 1; z++) st.prop("dungeon", "floor_wood_large_dark", x * 4, z * 4, { shadow: false });
    for (const [n, x] of [["wall_shelves", -8], ["wall", -4], ["wall_window_open", 0], ["wall", 4], ["wall_shelves", 8], ["wall", 12], ["wall", -12]] as const) st.prop("dungeon", n, x, -5.4);
    st.prop("kitchen", "kitchentable_A_large", -4.4, 0.4, { s: 1.2 });
    st.prop("dungeon", "chair", -4.4, -1.6, { s: 1.1 });
    st.prop("dungeon", "candle_triple", -6, 0.2, { y: 1.2, s: 0.8 });
    st.prop("dungeon", "bottle_A_green", -2.9, 0, { y: 1.2, s: 0.5 });
    for (const [n, x, z, ry] of [["trunk_large_A", -9.4, -3, 0.4], ["box_stacked", 11, -3, 0], ["barrel_large", 9, -4, 0], ["stool", -1.4, 1.6, 0], ["shelves", -8, -4.5, 0]] as const) st.prop("dungeon", n, x, z, { ry, s: n === "box_stacked" ? 0.8 : 1 });
    // files and the typewriter
    for (let i = 0; i < 9; i++) st.mesh(new THREE.BoxGeometry(0.7, 0.07, 0.5), st.mat(["#c9a15a", "#b98a48", "#d8c08a"][i % 3]!), -5.6 + (i % 2) * 0.05, 1.24 + i * 0.07, 0.8, {}).rotation.y = (rnd(i) - 0.5) * 0.4;
    const tw = new THREE.Group();
    tw.position.set(-4.2, 1.22, 0.75);
    st.world.add(tw);
    st.mesh(new THREE.BoxGeometry(0.95, 0.32, 0.7), st.mat("#2c3440", { rough: 0.4, metal: 0.3 }), 0, 0.16, 0, { parent: tw });
    const carriage = new THREE.Group();
    tw.add(carriage);
    st.mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 10), st.mat("#12151b"), 0, 0.42, -0.18, { parent: carriage }).rotation.z = Math.PI / 2;
    const paper = st.mesh(new THREE.BoxGeometry(0.68, 0.7, 0.02), st.mat("#fdf8ea", { glow: 0.15 }), 0, 0.6, -0.24, { parent: carriage, shadow: false });
    st.lamp(-5.6, 3.1, 0.7, "#ffd08a", 34, { flicker: 0.12, glow: 1.1 });
    const spot = st.lamp(5, 4.6, 1.6, "#fff0c8", 26, { glow: 0.6 });
    const durga = dress(st, CAST.durga).at(-4.4, -1.25, 0);
    durga.idle("Sit_Chair_Idle");
    let shown = "";
    let line: Actor[] = [];
    let flash = 0;
    let verdict: number | null = null;
    const beam = new THREE.SpotLight("#fff3cf", 0, 16, 0.36, 0.5, 1.2);
    beam.position.set(5, 8, 3);
    st.world.add(beam, beam.target);
    st.setCam([0, 3.6, 9.4], [0, 1.75, -0.8], 40);
    return (p, dt) => {
      const key = p.suspects.join("|");
      if (key !== shown) {
        shown = key;
        for (const a of line) a.remove();
        line = p.suspects.map((n, i) => {
          const seed = [...n].reduce((s, c) => s + c.charCodeAt(0), 0);
          const female = /Meena|Rita/.test(n);
          const a = dress(st, female ? { ...folk(seed), body: "mage", hide: ["Mage_Hat", "Mage_Cape"], hair: "#1d1410", cloth: "#b0416a" } : folk(seed)).at(3 + i * 2.5, -1.8, -0.15);
          a.idle("Idle");
          const t = st.tag(n, "#ffe9b8", 0.5);
          t.position.y = 2.95;
          a.root.add(t);
          return a;
        });
        verdict = null;
        void st.camTo([0, 3.6, 9.4], [0, 1.75, -0.8], 0.8);
      }
      carriage.position.x = 0.3 - ((p.keys % 46) / 46) * 0.6;
      paper.position.y = 0.5 + p.progress * 0.35;
      durga.idle(p.stage === "type" ? "Sit_Chair_Idle" : "Sit_Chair_Idle", 0.2, 1 + Math.min(1.5, p.keys % 3));
      // lightning
      flash -= dt;
      if (flash < -9 && !st.calm) flash = 0.25;
      hemiFlash(st, flash > 0 ? 1 : 0);
      spot.visible = p.stage !== "pick";
      const at = p.accused != null ? line[p.accused] : undefined;
      beam.intensity += ((at ? 160 : 0) - beam.intensity) * Math.min(1, dt * 4);
      if (at) {
        beam.target.position.copy(at.root.position);
        beam.position.set(at.root.position.x, 8, 2.5);
        if (verdict !== p.accused) { verdict = p.accused; line.forEach((a, i) => void a.play(i === p.accused ? (p.correct ? "Hit_B" : "Block") : "Cheer")); st.emit(at.root.position.clone().setY(2.8), p.correct ? "#7dffb0" : "#ff6b80", 40, { speed: 4 }); void st.camTo([2.8, 3.2, 8], [2.8, 1.7, -1], 1.6); }
      }
    };
  },
};
