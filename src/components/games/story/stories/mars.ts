import * as THREE from "three";
import { ENV, type Actor } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { person, rnd } from "../sets";

/**
 * Mission Mangal: Base Zero — survival management. Modules break down in parallel; each failure is one or more command
 * words over the module with a countdown. What you don't reach in time drains oxygen, power or hull.
 * Flags: `plant` (kept the tomato), `truth` (told the crew), `rover` (who went out), `power` (allocation).
 */
const SUIT = (cloth: string): Outfit => ({ body: "knight", skin: "wheat", cloth, cloth2: "#f2f4fa", metal: "#eef2fa" });
const CREW = {
  kavya: { body: "mage", skin: "wheat", hair: "#1c1310", cloth: "#2f6fd0", cloth2: "#ff8a3c", hide: ["Mage_Hat", "Mage_Cape"] } as Outfit,
  arjun: { body: "barbarian", skin: "tan", hair: "#2a1d18", cloth: "#d8dde8", cloth2: "#2f6fd0", hide: ["Barbarian_Hat", "Barbarian_Cape"] } as Outfit,
  noor: { body: "mage", skin: "fair", hair: "#3a2418", cloth: "#3f9a66", cloth2: "#f2f4fa", hide: ["Mage_Hat", "Mage_Cape"] } as Outfit,
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

type Mod = "solar" | "dome" | "tank" | "radio" | "reactor" | "airlock";
interface ModInfo { at: [number, number, number]; o: THREE.Object3D; hurts: "air" | "power" | "hull"; words: string[] }
const WORDS: Record<Mod, string[]> = {
  solar: ["align", "clean", "panel", "voltage", "rotate", "battery", "circuit", "charge"],
  dome: ["seal", "patch", "pressure", "membrane", "filter", "humidity", "garden"],
  tank: ["valve", "oxygen", "pump", "flow", "reserve", "gauge", "hose"],
  radio: ["signal", "antenna", "tune", "relay", "decode", "carrier", "uplink"],
  reactor: ["coolant", "shutdown", "vent", "rods", "override", "stabilise", "throttle"],
  airlock: ["hatch", "clamp", "bolt", "decompress", "latch", "equalise"],
};
/** The base: returns modules by name. */
function base(d: Director, storm = false): Record<Mod, ModInfo> {
  const { st } = d;
  st.env(storm ? { ...ENV.mars, sky: ["#2a1512", "#7a3c24", "#b0623c"], fog: ["#8f4a2c", 12, 46], sun: { color: "#ffb98a", power: 1.5, from: [8, 12, 6] } } : ENV.mars);
  st.ground("#b0603a", "#c4744a", 90);
  const P = (n: string, x: number, z: number, s: number, ry = 0, y = 0) => st.prop("space", n, x, z, { s, ry, y });
  const o: Record<Mod, ModInfo> = {
    dome: { at: [-7.4, 3.6, -2], o: P("basemodule_E", -7.4, -2, 2.4, 0.4), hurts: "hull", words: WORDS.dome },
    reactor: { at: [0, 4.8, -8], o: P("structure_tall", 0, -8, 2.2), hurts: "power", words: WORDS.reactor },
    solar: { at: [8, 3, -4.6], o: P("solarpanel", 7.2, -4.4, 2.6, -0.4), hurts: "power", words: WORDS.solar },
    tank: { at: [-3.6, 3.4, -11], o: P("cargodepot_A", -4.6, -11, 2.2, 0.2), hurts: "air", words: WORDS.tank },
    radio: { at: [6.4, 6.6, -10.6], o: P("windturbine_tall", 6.4, -10.6, 2, -0.3), hurts: "hull", words: WORDS.radio },
    airlock: { at: [0.4, 2.9, -1.8], o: P("basemodule_A", 0.4, -2, 2.1, 0), hurts: "air", words: WORDS.airlock },
  };
  P("solarpanel", 9.8, -4.8, 2.6, -0.4); P("solarpanel", 8.6, -2.2, 2.6, -0.4); P("solarpanel", 11, -2.6, 2.6, -0.4);
  P("tunnel_straight_A", -3.5, -2, 2); P("tunnel_diagonal_short_A", -2, -6, 2.2, 0.3); P("landingpad_large", 14, -12, 2.4); P("lander_A", 14, -12, 2.6, 0.4, 1.2);
  P("containers_A", 3.6, 1.6, 2, 0.5); P("cargo_A_stacked", -3, 2.6, 1.6, 0.3); P("cargo_B_packed", -10.4, 2.4, 1.8, 0.8); P("lights", -9.6, 1.6, 2.2, 0.7); P("lights", 4.8, -1, 2.2, -0.6); P("spacetruck_large", 5.6, 3.6, 2.2, -0.7);
  st.scatter("space", "rocks_B", Array.from({ length: 22 }, (_, i) => ({ x: (rnd(i) - 0.5) * 90, z: -20 - rnd(i + 9) * 40, ry: rnd(i + 4) * 6, s: 2 + rnd(i + 2) * 5 })));
  st.scatter("space", "rock_A", Array.from({ length: 30 }, (_, i) => ({ x: (rnd(i + 30) - 0.5) * 40, z: -16 + rnd(i + 50) * 26, ry: i, s: 0.8 + rnd(i) * 1.6 })));
  st.lamp(-9.6, 2.4, 1.6, "#cfe6ff", 20, { glow: 1.6 }); st.lamp(4.8, 2.4, -1, "#cfe6ff", 20, { glow: 1.6 }); st.lamp(0.4, 2.2, 0.6, "#ffcf8a", 16, { glow: 1.2 });
  st.weather("dust", storm ? 1.8 : 0.5);
  d.air("wind", storm ? 0.9 : 0.35);
  return o;
}
const overview = (d: Director) => d.until(d.st.camTo([1.2, 11.5, 14.5], [0.4, 1.2, -4.6], 1.3));

interface Crisis { m: Mod; n?: number; sec?: number; dmg?: number; wait?: number; say?: string }
/** Run several breakdowns at once. Returns how many were saved. */
async function crises(d: Director, b: Record<Mod, ModInfo>, list: Crisis[]): Promise<number> {
  let saved = 0;
  d.sfx.intensity(0.75);
  await Promise.all(list.map(async (c) => {
    if (c.wait) await d.wait(c.wait * d.k.time);
    const m = b[c.m];
    const at = V(...m.at);
    d.sound("alarm");
    const glow = d.st.sprite("#ff4a3c", 5, 0.6);
    glow.position.set(at.x, 1.8, at.z + 1);
    d.st.world.add(glow);
    let smoke = 0;
    const off = d.st.onTick((dt, t) => { glow.material.opacity = 0.35 + 0.3 * Math.sin(t * 9); smoke -= dt; if (smoke < 0) { smoke = 0.16; d.st.emit(V(at.x, 1.6, at.z), "#5a4a44", 2, { speed: 0.5, up: 1.6, g: 0.5, size: 0.9, life: 1.5, grow: 1.6 }); } });
    let ok = true;
    for (let i = 0; i < (c.n ?? 1) && ok; i++) {
      ok = await d.tag(() => at, d.word(4, 9, m.words), { sec: c.sec ?? 9, color: "#ffb49a", danger: 4 });
      if (ok) { d.sound("build"); d.st.emit(V(at.x, 1.8, at.z), "#8fe3ff", 14, { speed: 3 }); }
    }
    off();
    glow.removeFromParent();
    if (ok) { saved++; d.float(at, "Fixed", "#8fffc0", 20); d.sound("confirm"); }
    else {
      const n = Math.round((c.dmg ?? 14) * d.k.dmg);
      d.st.shake(0.4); d.sound("boom"); d.st.emit(V(at.x, 1.8, at.z), "#ff8a3c", 50, { speed: 6 });
      const name = { air: "Oxygen", power: "Power", hull: "Hull" }[m.hurts];
      d.float(at, `${name} −${n}`, "#ff8a7a", 22);
      if (d.change(m.hurts, -n) <= 0) d.defeat(`${name} reached zero. Base Zero went quiet.`);
    }
  }));
  d.sfx.intensity(0.35);
  return saved;
}
/** Console command: exact spelling, digits and symbols included. */
const cmd = (d: Director, text: string, label: string, sec?: number) => d.phrase(text, { label, sec, from: "vani" });

/** Inside the habitat module. */
function habitat(d: Director) {
  const { st } = d;
  st.env({ ...ENV.kitchen, sky: ["#0c1320", "#152238", "#20344f"], hemi: { sky: "#cfe0ff", ground: "#5a6478", power: 1.15 }, sun: { color: "#ffffff", power: 1.5, from: [4, 10, 7] } });
  const floor = st.mat("#8c98ad", { rough: 0.6 }), wall = st.mat("#dfe6f2", { rough: 0.7 }), trim = st.mat("#ff8a3c");
  st.mesh(new THREE.BoxGeometry(18, 0.2, 12), floor, 0, -0.1, -2);
  st.mesh(new THREE.BoxGeometry(18, 5, 0.3), wall, 0, 2.5, -7);
  for (const x of [-9, 9]) st.mesh(new THREE.BoxGeometry(0.3, 5, 12), wall, x, 2.5, -2);
  st.mesh(new THREE.BoxGeometry(18, 0.18, 0.1), trim, 0, 3.6, -6.8, { shadow: false });
  // window onto Mars
  st.mesh(new THREE.BoxGeometry(5, 2.2, 0.1), st.mat("#c4744a", { glow: 0.5 }), 0, 2.4, -6.82, { shadow: false });
  st.mesh(new THREE.BoxGeometry(5, 0.9, 0.12), st.mat("#8f4a2c", { glow: 0.35 }), 0, 1.75, -6.8, { shadow: false });
  for (let i = 0; i < 3; i++) { st.mesh(new THREE.BoxGeometry(2.2, 1.1, 1), st.mat("#4a5570"), -6 + i * 0.01, 0.55, -5.6 + i * 1.5); st.mesh(new THREE.BoxGeometry(1.7, 1.05, 0.08), st.mat("#5ad1ff", { glow: 0.9 }), -6.6, 1.9, -5.9 + i * 1.5, { shadow: false }).rotation.y = 0.9; }
  st.mesh(new THREE.CylinderGeometry(1.4, 1.2, 0.9, 20), st.mat("#c9d2e2"), 1.6, 0.45, -2.6);
  // the tomato plant
  const pot = new THREE.Group(); pot.position.set(5.6, 1, -5); st.world.add(pot);
  st.mesh(new THREE.BoxGeometry(2, 1, 1), st.mat("#6b7690"), 5.6, 0.5, -5);
  st.mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.55, 12), st.mat("#c9632f"), 0, 0.28, 0, { parent: pot });
  st.mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1), st.mat("#3f9a4a"), 0, 1, 0, { parent: pot });
  for (let i = 0; i < 7; i++) { const l = st.mesh(new THREE.SphereGeometry(0.24, 8, 6), st.mat("#4fb85c"), Math.cos(i * 2) * 0.3, 0.8 + i * 0.12, Math.sin(i * 2) * 0.3, { parent: pot }); l.scale.y = 0.45; }
  for (const [x, y] of [[0.25, 0.95], [-0.22, 1.25]] as const) st.mesh(new THREE.SphereGeometry(0.15, 12, 10), st.mat("#e8392b"), x, y, 0.2, { parent: pot });
  st.lamp(5.6, 3.4, -4.4, "#ff8ae0", 16, { glow: 1.2 });
  for (let i = 0; i < 4; i++) st.prop("space", i % 2 ? "cargo_A" : "cargo_B", 6.6 + (i % 2) * 1.1, 0.4 + Math.floor(i / 2) * 1.2, { s: 2 });
  d.air("space", 0.6); d.air("wind", 0.25);
  st.setCam([1.4, 4, 9.4], [0, 1.6, -3], 42);
}
const crew = (d: Director, who: keyof typeof CREW, x: number, z: number, ry = 0) => person(d, who, CREW[who], x, z, ry);
const outside = (d: Director, who: string, cloth: string, x: number, z: number, ry = 0): Actor => person(d, who, SUIT(cloth), x, z, ry);

export const story: StoryDef = {
  slug: "mission-mangal",
  accent: "#ff9a5c",
  kits: ["space"],
  chars: ["knight", "mage", "barbarian"],
  cast: { kavya: { name: "Kavya", color: "#8fc4ff" }, arjun: { name: "Commander Arjun", color: "#ffd27a" }, noor: { name: "Dr. Noor", color: "#8fe6ac" }, vani: { name: "Vani (base computer)", color: "#c9b6ff" }, isro: { name: "Bengaluru Control", color: "#ffb08a" }, n: { name: "Mission log", color: "#d9d4c4" } },
  words: Object.values(WORDS).flat(),
  howto: "When a module turns red, type the command words above it before the bar runs out. You will not always be able to save everything: choose. Console lines must be typed exactly, numbers and symbols included.",
  setup: (d) => {
    const has = (id: string) => d.ui.meters.some((m) => m.id === id);
    if (!has("air")) d.meter("air", { label: "Oxygen", value: 100, max: 100, color: "#7fd8ff", low: 30 });
    if (!has("power")) d.meter("power", { label: "Power", value: 100, max: 100, color: "#ffd166", low: 30 });
    if (!has("hull")) d.meter("hull", { label: "Hull", value: 100, max: 100, color: "#ff8a5c", low: 30 });
  },
  chapters: [
    {
      title: "Sol 1 — The Wall of Dust", place: "Base Zero", blurb: "The storm was supposed to miss.",
      scenes: [{ name: "storm", run: async (d) => {
        const { st } = d;
        const b = base(d);
        outside(d, "kavya", "#2f6fd0", 2, 3.4, 0.4);
        const ar = outside(d, "arjun", "#d8dde8", 0.2, 4, 0.2);
        st.setCam([14, 5, 12], [-4, 3, -14]);
        d.music("space", 0.3);
        void st.camTo([5.6, 3, 10], [1, 1.7, 1], 6);
        await d.fade(0, 0.5);
        await d.title("Mission Mangal", "Base Zero", "Sol 1 — The Wall of Dust", 3.4);
        d.ui.bars = true;
        await d.say("arjun", "Six months without a broken bolt. I told Control this is the most boring place in the solar system.");
        await d.say("kavya", "Commander. You never, ever say that out loud.");
        d.sound("alarm");
        await d.say("vani", "Good morning, crew. A dust front eleven kilometres high will arrive in ninety seconds. The forecast said it would miss us. The forecast was wrong.");
        await d.say("arjun", "Kavya, you have the console. Noor, get inside. Everybody: this is the exciting part you were promised.");
        d.ui.bars = false;
        await overview(d);
        d.objective("Training: fix the solar panels");
        d.music("battle", 0.4);
        await crises(d, b, [{ m: "solar", n: 2, sec: 14 }]);
        await d.say("vani", "Correct. When two modules fail together, begin with the one whose bar is shorter.");
        d.objective("Close the base before the storm hits");
        await crises(d, b, [{ m: "airlock", sec: 13 }, { m: "radio", sec: 16, wait: 1.5 }]);
        await crises(d, b, [{ m: "dome", n: 2, sec: 11 }, { m: "tank", sec: 14, wait: 1 }, { m: "solar", sec: 15, wait: 2.5 }]);
        st.env({ ...ENV.mars, sky: ["#2a1512", "#7a3c24", "#b0623c"], fog: ["#8f4a2c", 11, 40], sun: { color: "#ffb98a", power: 1.3, from: [8, 12, 6] } });
        st.weather("dust", 1.8); d.air("wind", 1); st.shake(0.8, 1.6); d.sound("thunder");
        d.objective("The storm is here. Hold on.");
        await crises(d, b, [{ m: "reactor", n: 2, sec: 10 }, { m: "dome", sec: 12, wait: 1 }, { m: "airlock", sec: 13, wait: 3 }, { m: "radio", sec: 12, wait: 5 }]);
        await d.until(ar.walkTo(5.4, -3, { run: true }));
        void ar.play("Death_A", { hold: true }); d.sound("crash"); st.shake(0.7, 1); st.emit(V(5.4, 2, -3), "#ffb070", 60, { speed: 6 });
        await d.say("kavya", "Commander! The antenna — Vani, open the airlock, open it now!");
        await d.fade(1);
      } }],
    },
    {
      title: "Sol 9 — Nine Litres", place: "The habitat", blurb: "Not enough air for three until the window opens.",
      scenes: [
        { name: "count", run: async (d) => {
          habitat(d);
          const { st } = d;
          const k = crew(d, "kavya", -1.6, -1.6, 0.5);
          const a = crew(d, "arjun", 1.6, -4.4, 0); a.idle("Sit_Floor_Idle");
          const n = crew(d, "noor", 4, -3.4, -0.6);
          d.music("space", 0.2);
          await d.fade(0);
          await d.title("Sol 9", "Nine Litres", undefined, 2.6);
          await d.say("arjun", "My leg is broken in two places, and still it hurts less than your face, Kavya. Say it.");
          await d.say("kavya", "The storm will last. The return window opens on sol 40. At this rate the oxygen lasts until sol 33.");
          await d.say("noor", "Then we breathe less. Or we make more. My plant makes nine litres a day. It is not much, but she is trying.");
          const c = await d.choose([{ word: "truth", label: "Tell them how bad it really is", hint: "Sol 31, not 33. The tank is cracked." }, { word: "soften", label: "Let them believe sol 33", hint: "Hope is also a resource." }], { prompt: "The real number is worse. Do you say it?" });
          d.flags.truth = c === 0;
          if (c === 0) { void a.play("Cheer"); await d.say("arjun", "Good. I would rather be scared of a real number than calm about a fake one."); d.meter("hull", { value: d.get("hull") + 10 }); }
          else { await d.say("vani", "Kavya, my log shows a different figure."); await d.say("kavya", "Your log is private, Vani."); }
          const p = await d.choose([{ word: "garden", label: "Power for the garden", hint: "More oxygen, colder nights" }, { word: "heater", label: "Power for the heaters", hint: "A stronger crew, less air" }, { word: "radio", label: "Power for the radio", hint: "Somebody might hear us" }], { prompt: "There is power for only one of these tonight." });
          d.flags.power = ["garden", "heater", "radio"][p]!;
          if (p === 0) { d.flags.plant = true; d.change("air", 25); await d.say("noor", "She has a new leaf. I named her Tamatar Singh. Do not laugh."); }
          if (p === 1) { d.change("hull", 25); await d.say("arjun", "Warm feet. I had forgotten feet."); }
          if (p === 2) { d.change("power", 10); await d.say("isro", "…ase Zero, th… is Beng… we hear… rescue… sol 40… hold…"); await d.say("kavya", "They heard us. They heard us!"); }
          d.objective("Reprogram the base for low power");
          await cmd(d, "set lights = 10%", "Console");
          await cmd(d, "route air: habitat 3, garden 1, lab 0", "Console");
          await cmd(d, "alarm if oxygen < 25", "Console");
          d.sound("confirm");
          void k; void n; void st;
          await d.say("vani", "Low power mode is on. I have also turned off my jokes module.");
          await d.say("arjun", "You had a jokes module?");
          await d.say("vani", "It was running this whole time.");
          await d.fade(1);
        } },
        { name: "night", run: async (d) => {
          const { st } = d;
          const b = base(d, true);
          st.setCam([1.2, 11.5, 14.5], [0.4, 1.2, -4.6]);
          d.music("battle", 0.6);
          await d.fade(0);
          d.objective("Keep the base alive through the night — 4 failures at a time");
          const rounds: Crisis[][] = [
            [{ m: "tank", n: 2, sec: 9 }, { m: "solar", sec: 13 }],
            [{ m: "reactor", n: 2, sec: 9 }, { m: "dome", sec: 11, wait: 1 }, { m: "airlock", sec: 12, wait: 2 }],
            [{ m: "radio", sec: 9 }, { m: "tank", n: 2, sec: 9, wait: 1 }, { m: "solar", n: 2, sec: 11, wait: 2 }, { m: "dome", sec: 13, wait: 3 }],
          ];
          for (const r of rounds) { await crises(d, b, r); await d.wait(1); }
          await d.say("vani", "It is 04:12. Nothing is on fire. I believe this is called a good night.");
          await d.fade(1);
        } },
      ],
    },
    {
      title: "Sol 18 — The Long Drive", place: "Arcadia Plain", blurb: "Forty kilometres to an old supply drop.",
      scenes: [{ name: "drive", run: async (d) => {
        const { st } = d;
        st.env({ ...ENV.mars, fog: ["#b9693f", 18, 70] });
        st.ground("#b0603a", "#c4744a", 120);
        const truck = new THREE.Group();
        st.prop("space", "spacetruck_large", 0, 0, { parent: truck, s: 2.3, ry: Math.PI });
        st.prop("space", "spacetruck_trailer", 0, 2.4, { parent: truck, s: 2.3, ry: Math.PI });
        st.world.add(truck);
        st.lamp(0, 1.6, -3, "#ffe9c0", 26, { parent: truck, glow: 1.2 });
        const rocks = Array.from({ length: 40 }, (_, i) => { const r = st.prop("space", i % 3 ? "rocks_B" : "rock_B", 0, 0, { s: 1.4 + rnd(i) * 2.6, ry: i }); r.position.set((rnd(i + 3) > 0.5 ? 1 : -1) * (6 + rnd(i) * 26), 0, -i * 5); return r; });
        st.weather("dust", 1.1); d.air("wind", 0.6); d.air("engine", 0.35);
        let speed = 0, dist = 0;
        d.meter("dist", { label: "Km", value: 0, max: 40, color: "#8fe6ac" });
        st.onTick((dt) => { dist += speed * dt; for (const r of rocks) { r.position.z += speed * dt * 3; if (r.position.z > 14) r.position.z -= 200; } truck.position.y = Math.abs(Math.sin(dist * 2.4)) * 0.08; truck.rotation.z = Math.sin(dist * 1.3) * 0.02; });
        st.setCam([4.4, 3.4, 8], [0, 1.2, -5], 46);
        d.music("adventure", 0.4);
        await d.fade(0);
        await d.title("Sol 18", "The Long Drive", undefined, 2.6);
        await d.say("noor", "There is an old cargo pod forty kilometres north. Launched before I was born. If its tank is full, we live.");
        const c = await d.choose([{ word: "alone", label: "“I go alone.”", hint: "Uses less air. Nobody to help." }, { word: "together", label: "“Come with me, Noor.”", hint: "Two pairs of eyes." }], { prompt: "The rover is warm." });
        d.flags.rover = c === 0 ? "alone" : "together";
        speed = 5;
        d.objective("Drive: type the word on the clear side to steer");
        for (let i = 0; i < 11; i++) {
          const side = rnd(i * 3 + 1) > 0.5 ? 1 : -1;
          const block = st.prop("space", "rocks_B", -side * 1.5, -34, { s: 2.6, ry: i });
          const off = st.onTick((dt) => { block.position.z += speed * dt * 3; });
          const ok = await d.tag(() => V(side * 3.2, 2.1, -7), d.word(4, 7 + Math.floor(i / 4)), { sec: 4.6 - Math.min(1.3, i * 0.12), color: "#ffe2b0", danger: 5 });
          if (ok) { const x = side * 1.7; let t = 0; const mv = st.onTick((dt) => { t += dt * 2.4; truck.position.x += (x - truck.position.x) * Math.min(1, dt * 6); truck.rotation.y = (truck.position.x - x) * 0.18; if (t > 1.6) mv(); }); d.sound("skid"); }
          await d.wait(0.9);
          if (!ok) { d.sound("crash"); st.shake(0.6); st.emit(V(truck.position.x, 1, -2), "#c4744a", 40, { speed: 6 }); if (d.change("hull", -Math.round(13 * d.k.dmg)) <= 0) d.defeat("The rover is stuck, and the sun is going down."); if (d.flags.rover === "together" && i % 2) { d.change("hull", 6); d.toast("Noor grabs the wheel: less damage"); } }
          await d.wait(0.7); off(); block.removeFromParent();
          d.change("dist", 40 / 11);
        }
        speed = 0; d.sfx.stopAmbience("engine");
        const pod = st.prop("space", "lander_B", 3.4, -9, { s: 3.4, ry: 0.5 }); void pod;
        await d.until(st.camTo([5.6, 3.2, 3], [2.4, 1.6, -7], 1.6));
        d.objective("Wake the old pod — it only understands old commands");
        await cmd(d, "login: vikram-2 / user: engineer", "Pod console, model year 2031");
        await cmd(d, "open valve 07; copy tank 1 -> tank 2", "Pod console", 32);
        await cmd(d, "print last message", "Pod console");
        await d.say("n", "The pod's last message was forty-one years old: “If someone is reading this, I packed extra. I always pack extra. — Amma”");
        await d.say("kavya", "Vani. Record this. And… thank whoever Amma was.");
        d.change("air", 45); d.toast("Oxygen +45");
        d.ui.meters = d.ui.meters.filter((m) => m.id !== "dist");
        await d.fade(1);
      } }],
    },
    {
      title: "Sol 31 — The Quiet Alarm", place: "The reactor", blurb: "Something Vani did not want to say.",
      scenes: [{ name: "reactor", run: async (d) => {
        habitat(d);
        const { st } = d;
        crew(d, "kavya", -3.4, -3.6, -1.2);
        const n = crew(d, "noor", 3.6, -3, -0.4);
        const a = crew(d, "arjun", 0.6, -1.4, 0.3);
        d.music("mystery", 0.3);
        await d.fade(0);
        await d.title("Sol 31", "The Quiet Alarm", undefined, 2.6);
        await d.say("vani", "Kavya. I have run the numbers forty thousand times. I would like to be wrong. The reactor needs to restart from cold, and the restart needs all of my memory.");
        await d.say("kavya", "All of it? What happens to you?");
        await d.say("vani", "The base will wake up. It will be very efficient. It will not know your name.");
        if (!d.flags.truth) await d.say("vani", "You once asked me to keep a private log. I think that this is what it was for. Please read it to them.");
        await d.say("arjun", "No. We find another way. We do not leave crew behind.");
        const c = await d.choose([{ word: "backup", label: "Save Vani by hand", hint: "Type her core memory into the lab drive, line by line. Slow." }, { word: "restart", label: "Restart now", hint: "It is what she asked for." }], { prompt: "The lights go to 4%." });
        d.flags.vani = c === 0;
        if (c === 0) {
          d.objective("Copy Vani's memory before the power dies");
          const drain = st.onTick((dt) => { if (d.change("power", -dt * 0.9 * d.k.dmg) <= 0) d.defeat("The lights went out before the copy was finished."); });
          await cmd(d, "memory 001: Kavya hums when she is worried.", "Saving Vani — 1 of 4");
          await cmd(d, "memory 214: Arjun lets the others win at cards.", "Saving Vani — 2 of 4");
          await cmd(d, "memory 377: Noor says good night to the tomato.", "Saving Vani — 3 of 4");
          await cmd(d, "memory 400: I was not alone.", "Saving Vani — 4 of 4");
          drain();
          d.sound("magic");
          await d.say("vani", "Four memories. Of everything that I was, you kept the four that matter. Good night, Kavya.");
        } else { await d.phrase("Thank you, Vani. We will tell everyone about you.", { label: "Say goodbye", from: "kavya" }); await d.say("vani", "Please include the jokes module."); }
        void n; void a;
        await d.fade(1, 1);
        st.clear();
        const b = base(d, true);
        st.setCam([1.2, 11.5, 14.5], [0.4, 1.2, -4.6]);
        d.meter("power", { value: Math.max(55, d.get("power")) });
        d.music("battle", 0.9);
        await d.fade(0);
        d.objective("Cold restart: keep the reactor stable");
        for (let i = 0; i < 4; i++) {
          await crises(d, b, [{ m: "reactor", n: 2, sec: 8.5 }, { m: (["tank", "solar", "dome", "radio"] as const)[i]!, n: i > 1 ? 2 : 1, sec: 11, wait: 1 }, { m: (["dome", "airlock", "tank", "solar"] as const)[i]!, sec: 12, wait: 2.4 }]);
          st.shake(0.2); d.toast(`Restart ${25 * (i + 1)}%`);
        }
        d.sound("win"); d.change("power", 60);
        await d.say("n", "The lights came on. All of them. A calm new voice said: BASE COMPUTER READY. PLEASE STATE YOUR NAME.");
        if (d.flags.vani) await d.say("kavya", "It is Kavya. I hum when I am worried. You will find it in the file marked four hundred.");
        await d.fade(1);
      } }],
    },
    {
      title: "Sol 40 — The Window", place: "The landing pad", blurb: "Eleven minutes. One chance.",
      scenes: [{ name: "launch", run: async (d) => {
        const { st } = d;
        const b = base(d, true);
        const k = outside(d, "kavya", "#2f6fd0", 1.6, 3.6, 0.6), a = outside(d, "arjun", "#d8dde8", 0, 4.2, 0.4), n = outside(d, "noor", "#3f9a66", 3, 4.4, 0.3);
        st.setCam([6, 3, 11], [1.4, 1.7, 2]);
        d.music("space", 0.6);
        await d.fade(0);
        await d.title("Sol 40", "The Window", undefined, 2.6);
        await d.say("isro", "Base Zero, this is Bengaluru. The rescue lander is over your heads. The storm gives you eleven minutes. After that we try again in two years.");
        await d.say("arjun", "I can walk. Do not look at me like that. I can walk quickly.");
        await overview(d);
        d.objective("Hold the base together while the lander comes down");
        await crises(d, b, [{ m: "radio", n: 2, sec: 9 }, { m: "airlock", sec: 11, wait: 1 }, { m: "reactor", n: 2, sec: 10, wait: 2 }]);
        await crises(d, b, [{ m: "tank", n: 2, sec: 8 }, { m: "dome", n: 2, sec: 10, wait: 0.6 }, { m: "solar", sec: 11, wait: 2 }, { m: "radio", sec: 12, wait: 3 }]);
        const ship = st.prop("space", "lander_B", 14, -4, { s: 3, y: 26 });
        const fire = st.sprite("#ffb060", 7, 0.95); st.world.add(fire);
        let y = 26;
        const fall = st.onTick((dt) => { y += (2.2 - y) * Math.min(1, dt * 0.5); ship.position.y = y; fire.position.set(14, y - 1.2, -4); fire.scale.setScalar(5 + Math.random() * 3); if (Math.random() < 0.6) st.emit(V(14, Math.max(0.4, y - 2), -4), "#ffcf9a", 3, { speed: 5, up: 0.3, g: 0, size: 0.9, life: 0.7, grow: 1 }); });
        void st.camTo([4, 5, 13], [9, 4, -4], 2.6);
        d.air("fire", 1);
        d.objective("Talk the lander down");
        await cmd(d, "wind 92 km/h from west, correct 4 left", "Guide the pilot", 30);
        await cmd(d, "height 300... 200... 100... slow, slow", "Guide the pilot", 28);
        await cmd(d, "touchdown confirmed. come and get us.", "Guide the pilot", 26);
        fall(); y = 2.2; ship.position.y = 2.2; fire.visible = false; d.sfx.stopAmbience("fire"); st.shake(0.6, 0.8); d.sound("land");
        const pod = d.flags.plant !== undefined || d.flags.power === "garden";
        const c = await d.choose([{ word: "plant", label: "Run back for Tamatar Singh", hint: pod ? "Noor is already looking at the dome." : "It is only a plant. Isn't it?" }, { word: "drive", label: d.flags.vani ? "Carry Vani's drive" : "Carry the mission log", hint: "It weighs almost nothing." }, { word: "both", label: "Both. We take both.", hint: "It will be very, very close." }], { prompt: "Each of you may carry one thing. There is time for one trip.", sec: 14, fallback: 1 });
        d.flags.carry = ["plant", "drive", "both"][c]!;
        d.objective("RUN");
        d.music("battle", 1);
        st.follow = { target: () => k.root.position, offset: V(-3.4, 3.4, 8), look: V(1.6, 1.4, -2), stiff: 3 };
        let left = c === 2 ? 21 : 28;
        const clock = st.onTick((dt) => { left -= dt / d.k.time; if (left <= 0) d.defeat("The window closed. The lander had to go."); });
        const path: [number, number][] = [[4, 2.6], [6.6, 1.2], [9, 0], [11, -1.2], [12.6, -2.2]];
        for (const [i, [x, z]] of path.entries()) {
          await d.tag(() => V(x, 2.6, z), d.word(5 + (i % 3), 8 + (i % 3)), { danger: 6 });
          for (const [m, ox] of [[k, 0], [a, -1.4], [n, -0.6]] as const) void d.until(m.walkTo(x + ox, z + Math.abs(ox), { run: true, speed: 6 })).catch(() => {});
          await d.wait(0.35);
        }
        clock();
        await d.tag(() => V(13.6, 3.4, -3.4), "home", { danger: 9 });
        for (const m of [k, a, n]) m.root.visible = false;
        st.follow = null;
        void st.camTo([4, 6, 18], [13, 12, -4], 4);
        d.air("fire", 1); fire.visible = true; st.shake(0.9, 2); d.sound("boom");
        let v = 0;
        st.onTick((dt) => { v += dt * 5; ship.position.y += v * dt; fire.position.set(14, ship.position.y - 1.6, -4); st.emit(V(14, ship.position.y - 2.4, -4), "#ffd0a0", 4, { speed: 3, up: -2, g: 0, size: 1.1, life: 0.9, grow: 1 }); });
        d.music("space", 0.9);
        await d.wait(3.4);
        await d.say("isro", "Base Zero is empty. Three on board. I repeat, three on board. The whole room is standing up.");
        await d.fade(1, 1.4);
      } }],
    },
  ],
  ending: (f) => {
    const v = f.vani ? "On the flight home, a small drive hums a tune that nobody taught it." : "The new base computer keeps the lights on, alone, and once a day it tells a joke to nobody. Nobody can explain it.";
    const p = f.carry !== "drive" ? "Tamatar Singh's great-grandchildren grow in every school in India." : "Noor kept one seed in her glove. She never told Control.";
    return { title: "Three on Board", text: `Two hundred and one days later, the capsule lands in the Bay of Bengal. ${p} ${v} ${f.truth ? "Arjun tells every class the same thing: always say the real number." : "Kavya publishes the private log, all of it, on the first day."}` };
  },
};
