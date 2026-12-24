import * as THREE from "three";
import { ENV, type Actor } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { clutter, hall, person } from "../sets";

/**
 * The Haunted Haveli — a quiet horror mystery. The Noise meter rises with every typing mistake; when it is full the
 * Listener comes and Tara must hide. Lantern oil runs down while rooms are searched.
 * Flags: `clue:*` (found evidence), `bhim` (what you told him), `burned` (accusation), `names` (sisters written down).
 */
const TARA: Outfit = { body: "mage", skin: "wheat", hair: "#1c1310", cloth: "#2f6f73", cloth2: "#e8d7a8", hide: ["Mage_Hat"] };
const BHIM: Outfit = { body: "barbarian", skin: "tan", hair: "#d8d4cc", cloth: "#5d5340", cloth2: "#8a7a55", hide: ["Barbarian_Hat"] };
const SIS: Outfit[] = ["#c9486a", "#d9a02e", "#3f8fc4"].map((cloth) => ({ body: "mage", skin: "fair", hair: "#2a1d18", cloth, cloth2: "#fff3dc", hide: ["Mage_Hat"] }));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const tara = (d: Director, x: number, z: number, ry = Math.PI) => {
  const a = person(d, "tara", TARA, x, z, ry);
  const l = d.st.prop("spooky", "lantern_hanging", 0, 0, { parent: a.bone("handslot.r"), s: 0.55, shadow: false });
  l.rotation.x = -Math.PI / 2;
  d.st.lamp(0.5, 1.6, 0.9, "#ffc47a", 34, { flicker: 0.18, glow: 1.8, dist: 14, parent: a.root });
  return a;
};
/** Pale, floating, see-through. */
function ghost(d: Director, who: string, i: number, x: number, z: number, ry = 0) {
  const a = person(d, who, SIS[i]!, x, z, ry);
  const mats = new Map<THREE.Material, THREE.Material>();
  a.body.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const src = m.material as THREE.Material; if (!mats.has(src)) { const c = src.clone() as THREE.MeshStandardMaterial; c.transparent = true; c.opacity = 0.62; c.emissive = new THREE.Color("#6fa8ff"); c.emissiveIntensity = 0.55; mats.set(src, c); } m.material = mats.get(src)!; m.castShadow = false; });
  const g = d.st.sprite("#8fc0ff", 4.4, 0.4);
  g.position.y = 1.3;
  a.root.add(g);
  d.st.onTick((_dt, t) => { a.root.position.y = 0.35 + Math.sin(t * 1.4 + i) * 0.12; });
  a.idle("Idle", 0, 0.5);
  return a;
}

/** Noise: mistakes are loud. When the meter fills, something comes. */
function quiet(d: Director) {
  let seen = d.errs;
  let hunting = false;
  let oil = 0;
  return d.st.onTick((dt) => {
    if (d.errs > seen) { d.change("noise", (d.errs - seen) * (d.k.name === "easy" ? 7 : 11)); seen = d.errs; d.sound(["creak", "step", "glass"][seen % 3] as "creak"); }
    else if (!hunting && d.get("noise") > 0) d.meter("noise", { value: d.get("noise") - dt * 1.6 });
    oil += dt;
    if (oil > 1 && d.targets.length) { oil = 0; d.meter("oil", { value: d.get("oil") - 0.55 }); }
    if (d.get("noise") >= 100 && !hunting && !d.targets.some((t) => t.kind === "phrase")) {
      hunting = true;
      void hunt(d).then(() => { hunting = false; seen = d.errs; }, () => {});
    }
  });
}
async function hunt(d: Director) {
  const h = [...d.st.actors][0];
  if (!h) return;
  d.sound("roar"); d.st.shake(0.4, 0.8); d.sfx.intensity(1);
  d.toast("It heard you. Hide!");
  const p = h.root.position;
  const it = d.st.actor("skeleton-rogue").at(p.x + 7, p.z - 9).scale(1.35);
  it.face(p.x, p.z);
  void d.until(it.walkTo(p.x + 1.8, p.z - 2.2, { speed: 1.9 / d.k.time, anim: "Walking_D_Skeletons" })).catch(() => {});
  let beat = 0;
  const off = d.st.onTick((dt) => { beat -= dt; if (beat < 0) { beat = 0.85; d.sound("heartbeat"); } });
  let ok = true;
  for (const w of ["breathe", "hide", "still"]) if (!(await d.tag(() => h.head(), w, { sec: 5, color: "#ff8fa3", danger: 20 }))) { ok = false; break; }
  off();
  if (!ok) { d.sound("ghost"); d.hurt(34, "The Listener found you. In the morning they find only the lantern."); }
  else { d.sound("whoosh"); d.toast("It passes by…"); }
  d.st.emit(it.root.position.clone().setY(1.4), "#6f7fa8", 40, { speed: 2, g: 0.4, size: 0.7, grow: 1 });
  it.remove();
  d.meter("noise", { value: 25 });
  d.sfx.intensity(0.35);
}

interface Spot { at: [number, number, number]; word: string; run: () => Promise<void>; look?: [number, number] }
/** Free exploration: every spot shows its word; type one to walk there and search it. */
async function explore(d: Director, h: Actor, spots: Spot[], need: number, goal: string) {
  const left = [...spots];
  let found = 0;
  while (left.length && found < need) {
    d.objective(`${goal} (${found}/${need})`);
    d.st.follow = { target: () => h.root.position, offset: V(0.8, 4.6, 7.4), look: V(0, 1.3, -1.8), stiff: 2.2 };
    const i = await new Promise<number>((ok, bad) => { left.forEach((s, k) => void d.tag(s.at, s.word, { color: "#ffe2a8" }).then(() => ok(k), bad)); });
    for (const t of [...d.targets]) if (left.some((s) => s.word === t.word)) d.targets.splice(d.targets.indexOf(t), 1);
    d.lock = null;
    const s = left.splice(i, 1)[0]!;
    const [x, , z] = s.at;
    const dx = h.root.position.x - x, dz = h.root.position.z - z, L = Math.hypot(dx, dz) || 1;
    await d.until(h.walkTo(x + (dx / L) * 1.5, z + (dz / L) * 1.5, { speed: 2.6 }));
    h.face(x, z);
    void h.play("Interact");
    await s.run();
    found++;
  }
  d.objective("");
}
const nightRoom = (d: Director, o: Parameters<typeof hall>[1]) => {
  d.st.env({ ...ENV.dungeon, sky: ["#060814", "#0c1024", "#161c38"], fog: ["#0a0e20", 9, 32], sun: { color: "#7f9fe8", power: 0.8, from: [-6, 12, 5] }, hemi: { sky: "#5a70b0", ground: "#3a2a28", power: 0.95 } });
  hall(d.st, { torches: false, floor: "floor_wood_large_dark", ...o });
};

export const story: StoryDef = {
  slug: "haunted-haveli",
  accent: "#9fd0ff",
  kits: ["spooky", "dungeon", "hex"],
  chars: ["mage", "barbarian", "skeleton-rogue"],
  cast: {
    tara: { name: "Tara", color: "#8fe0d8" }, bhim: { name: "Chowkidar Bhim", color: "#d8c49a" }, n: { name: "Narrator", color: "#d9d4c4" },
    asha: { name: "Asha, the eldest", color: "#ff9db4" }, roop: { name: "Roop, the middle one", color: "#ffd27a" }, mini: { name: "Mini, the youngest", color: "#9fd0ff" }, diary: { name: "The diary", color: "#e8d7a8" },
  },
  words: ["candle", "dust", "mirror", "silence", "shutter", "curtain", "moth", "cradle", "ribbon", "locket", "whisper", "hinge", "ashes", "clock", "ladder", "portrait", "sister", "hallway", "winter", "velvet"],
  howto: "Type a word floating in a room to walk there and search it. Every typing mistake makes noise; if the Noise bar fills, the Listener comes and you must hide. Slow and clean beats fast.",
  setup: (d) => {
    const m = (id: string) => d.ui.meters.some((x) => x.id === id);
    if (!m("hp")) d.meter("hp", { label: "Courage", value: 100, max: 100, color: "#ff8fa3", low: 35 });
    if (!m("noise")) d.meter("noise", { label: "Noise", value: 0, max: 100, color: "#ffd27a" });
    if (!m("oil")) d.meter("oil", { label: "Oil", value: 100, max: 100, color: "#ffb35c", low: 20 });
    d.meter("noise", { value: 0 });
  },
  chapters: [
    {
      title: "Chandni Haveli", place: "The gate, 8 p.m.", blurb: "One night to write down everything in the house.",
      scenes: [
        { name: "gate", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.night, fog: ["#161d38", 14, 52] });
          st.ground("#26332c", "#2f3d33", 60);
          for (let i = -5; i <= 5; i++) if (i) st.prop("spooky", i % 3 ? "fence" : "fence_broken", i * 4, -4);
          st.prop("spooky", "arch_gate", 0, -4);
          st.prop("hex", "building_church_blue", 0, -22, { s: 9 }); st.prop("hex", "building_home_B_blue", -9, -21, { s: 8, ry: 0.2 }); st.prop("hex", "building_home_A_blue", 9, -21, { s: 9, ry: -0.2 });
          for (const [x, y, z] of [[-1.6, 5, -17], [-8, 5, -16.6], [8.6, 4, -16.6]] as const) { const g = st.sprite("#ffb35c", 1.8, 0.75); g.position.set(x, y, z); st.world.add(g); }
          clutter(st, [["tree_dead_large", -7, -9, 0, 1.6], ["tree_dead_large_decorated", 7.4, -8, 1, 1.5], ["tree_dead_medium", 12, -3, 2, 1.4], ["post_lantern", -3.2, -2.6, 1.6], ["gravestone", 9, -6, 0.3], ["shrine_candles", 4.6, -1.6, -0.5], ["bench", -5.4, 1, 0.4], ["pumpkin_orange", 5.8, 0.6, 0]], "spooky");
          for (let i = 0; i < 8; i++) st.prop("spooky", ["path_A", "path_B", "path_C"][i % 3]!, (i % 2) * 0.4, 6 - i * 1.9, { shadow: false });
          st.lamp(-3.2, 2.7, -1.6, "#ffb45c", 24, { flicker: 0.4, glow: 2 });
          st.weather("fireflies", 1);
          const t = person(d, "tara", TARA, 0.8, 7);
          const b = person(d, "bhim", BHIM, -1.7, -1.4, 0.5, ["Mug"]);
          st.setCam([8, 7, 12], [0, 3, -10]);
          d.music("horror", 0.2); d.air("night", 0.5); d.air("wind", 0.4);
          void st.camTo([4.4, 3, 6.8], [-0.4, 1.6, -2], 6);
          await d.fade(0, 0.4);
          await d.title("The Haunted Haveli", "Chandni Haveli", "Chapter 1", 3.2);
          d.ui.bars = true;
          await d.until(t.walkTo(0.4, 1.4));
          await d.say("bhim", "You are the girl from the Records Office? I was told a man was coming. A brave one.");
          await d.say("tara", "They sent a careful one instead. Tara. I list what is in the house tonight, and it is auctioned at nine tomorrow.");
          await d.say("bhim", "Forty years I have guarded this gate. From the outside. Three sisters lived here in 1931. One night all three were gone. The clock stopped. Nobody has wound it, and still… sometimes I hear it.");
          await d.say("bhim", "Take my lantern. And, madam: if you drop something in there, do not say sorry out loud.");
          d.item("Bhim's Lantern");
          d.ui.bars = false;
          d.objective("Fill in the first page of the inventory");
          await d.phrase("Inventory of Chandni Haveli. One gate, iron, rusted shut.", { label: "Type the first line of your report", from: "tara" });
          d.sound("creak");
          await d.say("n", "The gate was rusted shut. It opened anyway.");
          await d.until(t.walkTo(0.2, -7, { speed: 3 }));
          await d.fade(1);
        } },
        { name: "hall", run: async (d) => {
          const { st } = d;
          nightRoom(d, { len: 20, w: 4, end: "door", seed: 5 });
          const t = tara(d, 0, 4);
          quiet(d);
          clutter(st, [["table_long_decorated_A", 4.8, -2, 0], ["chair", 3.2, -3, 1.4], ["trunk_large_A", -6, -3, 0.9], ["shelves", -6.9, -8, 1.57], ["candle_triple", 5, -9, 0], ["stool", -2, -10, 0], ["barrel_small", 6.6, -11, 0]]);
          st.prop("dungeon", "sword_shield", 0, -13.2, { y: 2.6 });
          d.music("horror", 0.3); d.air("wind", 0.35); d.air("night", 0.15);
          st.setCam([1, 5, 11], [0, 1.4, 1]);
          await d.fade(0);
          await d.say("tara", "All right. Table, trunk, shelf. Write it down, tick it off, go home. It is only furniture.");
          d.toast("Mistakes make noise. Type cleanly.");
          await explore(d, t, [
            { at: [4.8, 2.4, -2], word: "table", run: async () => { await d.phrase("One dining table, laid for three. The food is dust, but the chairs are warm.", { label: "Inventory — item 1", from: "tara" }); await d.say("tara", "Warm. No. It is the lantern. The lantern is warm."); } },
            { at: [-6, 1.9, -3], word: "trunk", run: async () => { await d.phrase("One travelling trunk, packed for a journey. The ticket inside is dated the third of March, 1931.", { label: "Inventory — item 2", from: "tara" }); d.flags["clue:ticket"] = true; d.toast("Clue: an unused train ticket"); await d.say("tara", "Three tickets to Bombay. Packed, paid for, never used. People who run away take their tickets."); } },
            { at: [-6.4, 2.4, -8], word: "shelf", run: async () => { await d.phrase("One clock, stopped at ten past two. It ticks when nobody is looking at it.", { label: "Inventory — item 3", from: "tara" }); d.flags["clue:clock"] = true; d.sound("bell"); await d.say("n", "Behind her, very softly, the clock ticked. Once. As if clearing its throat."); } },
          ], 3, "List the furniture in the hall");
          const g = ghost(d, "mini", 2, 0.4, -10.4, 0);
          d.sound("ghost"); d.st.follow = null;
          await d.until(st.camTo([2.6, 2.6, t.root.position.z + 4], [0.2, 1.7, -9], 1.4));
          await d.say("mini", "You wrote about the clock. Nobody ever writes about the clock.");
          await d.say("tara", "I… you… I am only here for the inventory.");
          await d.say("mini", "Then put us in it. We are in the house too. Asha says you will run away. Will you?");
          const c = await d.choose([{ word: "stay", label: "“What is your name?”", hint: "Your pen is already in your hand." }, { word: "door", label: "Back slowly towards the door", hint: "It is a perfectly reasonable idea." }]);
          if (c === 0) { d.flags.kind = true; await d.say("mini", "Mini. It is not short for anything. Everyone always asks."); await d.phrase("Item four: Mini, aged nine. Not short for anything.", { label: "Inventory — item 4", from: "tara" }); }
          else { await d.until(t.walkTo(0, 3, { run: true })); d.sound("door"); d.sound("creak"); await d.say("n", "The front door was gone. There was wallpaper there instead, and it looked very old."); await d.say("mini", "Everyone tries the door first. It is all right. I am Mini."); }
          d.sound("ghost"); st.emit(V(0.4, 1.4, -10.4), "#9fd0ff", 60, { speed: 2, g: 0.6 });
          g.remove();
          await d.fade(1);
        } },
      ],
    },
    {
      title: "Three Beds", place: "Upstairs, 11 p.m.", blurb: "Something in the house hunts by sound.",
      scenes: [
        { name: "corridor", run: async (d) => {
          const { st } = d;
          nightRoom(d, { len: 40, w: 2, end: "door", seed: 14 });
          const t = tara(d, 0, 5);
          quiet(d);
          clutter(st, [["trunk_medium_A", 2.8, -4, 0], ["candle_triple", -2.9, -10, 0], ["chair", 2.7, -15, -1.3], ["rubble_half", -2.6, -22, 0.8, 0.6], ["shelves", 3, -27, -1.57]]);
          d.music("horror", 0.35); d.air("wind", 0.5);
          st.setCam([0.8, 4, 11], [0, 1.4, 1]);
          await d.fade(0);
          await d.title("Chapter 2", "Three Beds", undefined, 2.6);
          d.objective("Reach the end of the corridor without a sound");
          st.follow = { target: () => t.root.position, offset: V(0.9, 3.5, 6.2), look: V(0, 1.5, -3), stiff: 2.6 };
          await d.say("tara", "The floorboards. Each one creaks a different note. If I step where the words are, maybe…");
          for (let i = 0; i < 8; i++) {
            const x = i % 2 ? 1.5 : -1.5;
            const z = 1 - i * 3.9;
            const ok = await d.tag([x, 0.7, z], d.word(4 + Math.floor(i / 3), 6 + Math.floor(i / 2)), { sec: 8 - i * 0.3, color: "#ffe2a8" });
            if (!ok) { d.change("noise", 35); d.sound("creak"); }
            await d.until(t.walkTo(x * 0.6, z - 0.4, { speed: 3 }));
            if (i === 4) { d.sound("ghost"); st.shake(0.15); await d.say("n", "Far behind her something came up the stairs. It did not have footsteps. It had the pause between footsteps."); }
          }
          await d.say("tara", "There. The bedroom. Close it. Close it quietly.");
          d.sound("door");
          await d.fade(1);
        } },
        { name: "bedroom", run: async (d) => {
          const { st } = d;
          nightRoom(d, { len: 16, w: 4, end: "wall", seed: 25 });
          const t = tara(d, 0, 3.4);
          quiet(d);
          clutter(st, [["bed_decorated", -5, -5, 0], ["bed_decorated", 0, -6, 0], ["bed_decorated", 5, -5, 0], ["trunk_medium_A", -5, -1, 0.2], ["table_small_decorated_A", 2.6, -5.6, 0], ["candle_lit", -2.4, -6, 0], ["shelf_small_candles", 6.6, -1, -1.57]]);
          d.music("mystery", 0.3); d.air("wind", 0.25);
          st.setCam([1, 5.4, 11], [0, 1, -2]);
          await d.fade(0);
          await d.say("tara", "Three beds, made neatly. Somebody still dusts in here.");
          await explore(d, t, [
            { at: [-5, 2, -4], word: "eldest", run: async () => { await d.phrase("Under the first pillow, a letter from the college in Bombay: we are pleased to accept you, Miss Asha.", { label: "The first bed", from: "tara" }); d.flags["clue:college"] = true; d.toast("Clue: Asha was accepted to college"); } },
            { at: [0, 2, -5], word: "middle", run: async () => { await d.phrase("Under the second pillow, a list of trains and a small bag of coins saved one by one.", { label: "The second bed", from: "tara" }); d.flags["clue:coins"] = true; d.toast("Clue: Roop planned the escape"); } },
            { at: [5, 2, -4], word: "youngest", run: async () => { await d.phrase("Under the third pillow, nothing at all, and then a very small hand holding mine.", { label: "The third bed", from: "tara" }); d.sound("heartbeat"); await d.say("mini", "I did not have anything to hide. I only had them."); } },
            { at: [2.6, 2.3, -5.6], word: "diary", run: async () => { await d.phrase("Uncle Raghunath says a girl who reads is a lamp left burning. Tonight he bought a lock for our door.", { label: "Asha's diary, second of March 1931", from: "diary" }); d.flags["clue:lock"] = true; d.toast("Clue: the uncle bought a lock"); } },
          ], 4, "Search the sisters' room");
          const a = ghost(d, "asha", 0, -1.6, -3.4, 0.2);
          const r = ghost(d, "roop", 1, 1.2, -3.6, -0.2);
          st.follow = null;
          await d.until(st.camTo([2.4, 2.8, 4.6], [-0.1, 1.7, -3.4], 1.2));
          await d.say("asha", "You read other people's letters very carefully, for a thief.");
          await d.say("tara", "I am not a thief. I write down what is left so that it is not lost.");
          await d.say("roop", "Then write this. The door was locked from the outside. We knocked until ten past two. And the smoke, Didi. Tell her about the smoke.");
          await d.say("asha", "Hush, Roop. It hears us. It has his ears. Go down to the study, surveyor. What he wrote is worse than what he did.");
          void a; void r;
          await d.fade(1);
        } },
      ],
    },
    {
      title: "Ten Past Two", place: "The study, 1.40 a.m.", blurb: "What did the uncle do?",
      scenes: [
        { name: "study", run: async (d) => {
          const { st } = d;
          nightRoom(d, { len: 18, w: 4, end: "wall", shelves: true, seed: 37 });
          const t = tara(d, 0, 3.6);
          quiet(d);
          clutter(st, [["table_medium_decorated_A", 0, -6.4, 0], ["chair", 0, -8.2, 0], ["trunk_large_A", -5.6, -4, 0.7], ["barrel_large", 6.4, -2, 0], ["chest", 5.4, -8, -0.6], ["candle_triple", 1.8, -8.6, 0], ["shelves", -6.8, -8.4, 1.57]]);
          d.music("mystery", 0.45); d.air("rain", 0.4);
          st.setCam([1, 5.4, 11], [0, 1, -3]);
          await d.fade(0);
          await d.title("Chapter 3", "Ten Past Two", undefined, 2.6);
          await d.say("tara", "Uncle Raghunath's study. If there is a truth in this house, a man like that will have filed it.");
          await explore(d, t, [
            { at: [0, 2.6, -6.4], word: "ledger", run: async () => { await d.phrase("March 1931. Received from the insurance company for loss of the east wing by fire: rupees forty thousand.", { label: "The account book", from: "diary" }); d.flags["clue:insurance"] = true; d.toast("Clue: insurance money for a fire"); } },
            { at: [5.4, 2, -8], word: "chest", run: async () => { await d.phrase("One receipt for a brass padlock. One key that fits no door I have seen. Both wrapped in a wedding card.", { label: "The locked chest", from: "tara" }); d.item("Brass Key"); } },
            { at: [-6.6, 2.4, -8.4], word: "report", run: async () => { await d.phrase("Police report: no bodies found. The uncle states that the three girls ran away before the fire began.", { label: "The police report", from: "diary" }); d.flags["clue:report"] = true; d.toast("Clue: he told the police they ran away"); } },
            { at: [-5.6, 2, -4], word: "photo", run: async () => { await d.phrase("A photograph of four people at the gate. The fourth has been cut out, all except the ears.", { label: "The photograph", from: "tara" }); await d.say("tara", "All except the ears. That thing in the corridor. It is not a monster that lives here. It is him."); } },
          ], 4, "Search the study");
          d.objective("Work out what happened");
          await d.say("tara", "Think. Say it plainly, the way a report should be written.");
          let wrong = 0;
          const Q: { q: string; o: [string, string][]; a: number }[] = [
            { q: "Did the sisters run away?", o: [["yes", "Yes, they left on the night train"], ["no", "No, the tickets were never used"]], a: 1 },
            { q: "Who locked the bedroom door?", o: [["asha", "Asha, to keep Roop inside"], ["uncle", "The uncle, who bought the lock"], ["bhim", "The watchman at the gate"]], a: 1 },
            { q: "Why?", o: [["money", "The insurance on the east wing"], ["anger", "A quarrel about the clock"], ["chance", "It was an accident"]], a: 0 },
          ];
          for (const x of Q) for (;;) {
            const c = await d.choose(x.o.map(([word, label]) => ({ word, label })), { prompt: x.q });
            if (c === x.a) { d.sound("stamp"); break; }
            wrong++; d.change("noise", 40); d.sound("creak");
            await d.say("n", "The candle went out by itself. That was not it.");
          }
          d.flags.deduced = wrong === 0;
          d.sound("thunder"); st.shake(0.5, 1);
          await d.say("n", "The clock on the shelf struck. Ten past two. Every door in the house unlocked at once, except one.");
          await d.fade(1);
        } },
        { name: "chase", run: async (d) => {
          const { st } = d;
          nightRoom(d, { len: 60, w: 2, end: "door", seed: 48 });
          const t = tara(d, 0, 6);
          const it = st.actor("skeleton-rogue").at(0, 14, Math.PI).scale(1.7);
          it.idle("Walking_D_Skeletons", 0, 1.6);
          clutter(st, [["trunk_medium_A", 2.6, -8, 0], ["chair", -2.6, -20, 0.6], ["barrel_small_stack", 2.4, -33, 0.3], ["box_large", -2.4, -44, 0.4]]);
          d.music("battle", 1); d.air("rain", 0.5);
          st.setCam([1.4, 3.2, -1], [0, 1.6, 10]);
          await d.fade(0, 0.4);
          await d.say("n", "Footsteps now. Real ones. He had given up pretending to be the silence.");
          st.follow = { target: () => t.root.position, offset: V(0.6, 3.1, 6.6), look: V(0, 1.6, -3), stiff: 5 };
          d.objective("RUN — type the words to stay ahead of him");
          let gap = 7;
          let z = 6;
          const off = st.onTick((dt) => { gap -= dt * (1.05 / d.k.time); it.at(0, t.root.position.z + Math.max(1.5, gap), Math.PI); if (gap < 1.5) { gap = 4.5; d.hurt(26, "He caught you at the last door."); d.sound("roar"); } });
          for (let i = 0; i < 13; i++) {
            const w = d.word(i > 8 ? 6 : 4, i > 8 ? 9 : 7);
            const s = i % 2 ? 1.6 : -1.6;
            await d.tag(() => V(s, 1.9, t.root.position.z - 5.5), w, { danger: 5 });
            z -= 4.6;
            gap = Math.min(9, gap + 2.6);
            d.sound("step");
            void d.until(t.walkTo(s * 0.4, z, { run: true, speed: 6.4 })).catch(() => {});
          }
          off();
          await d.tag(() => V(0, 2.4, -55), "unlock", { danger: 9 });
          d.sound("door"); 
          await d.fade(1, 0.5);
          await d.say("tara", "The brass key. It fits. It was the bedroom lock all along. He kept the key. All these years, he kept the key.");
        } },
      ],
    },
    {
      title: "The Inventory of Everything", place: "The east wing, 4 a.m.", blurb: "They only want to be written down.",
      scenes: [
        { name: "wing", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.night, sky: ["#0a1026", "#2a3560", "#7a6a8a"], fog: ["#2a3354", 14, 52] });
          st.ground("#2a2f2c", "#363b34", 60);
          clutter(st, [["wall_broken", -6, -8, 0], ["wall_window_open", 0, -10, 0], ["wall_broken", 6, -8, 0.2], ["wall_cracked", -10, -4, 1.57], ["rubble_large", 8, -4, 0.4, 0.8], ["stool", -3, -6, 0.3], ["pillar", -4, -10, 0], ["pillar", 4, -10, 0]]);
          clutter(st, [["shrine_candles", 0, -6.4, 0], ["candle_triple", -1.8, -5.6, 0], ["candle_triple", 1.8, -5.6, 0], ["tree_dead_large", -11, -13, 0, 1.6], ["tree_dead_medium", 11, -12, 1, 1.6], ["skull_candle", 5.4, -5.4, -0.4, 0.8]], "spooky");
          st.weather("embers", 0.6);
          const t = tara(d, 0, 4);
          const s = [ghost(d, "asha", 0, -2.6, -3.6, 0.5), ghost(d, "roop", 1, 0, -4.4, 0), ghost(d, "mini", 2, 2.5, -3.6, -0.5)];
          d.music("mystery", 0.35); d.air("wind", 0.4);
          st.setCam([5, 4, 9], [0, 1.6, -3]);
          await d.fade(0);
          await d.title("Chapter 4", "The Inventory of Everything", undefined, 2.8);
          await d.say("tara", "The burned wing. Bhim said nothing grows here. There are marigolds everywhere.");
          await d.say("asha", "You know now. So write it, surveyor. He is listening. He has been listening for ninety-five years for somebody to say it.");
          d.objective("Write the true report while the Listener closes in");
          quiet(d);
          const it = st.actor("skeleton-rogue").at(13, 9).scale(2); it.face(0, 0); it.idle("Walking_D_Skeletons", 0, 0.7);
          const L = ["On the third of March, 1931, Asha, Roop and Mini were ready to leave this house.", "Raghunath locked their door from the outside and set the east wing on fire for money.", "They did not run away. They were here, together, holding hands, until ten past two."];
          for (const [i, line] of L.entries()) {
            it.walkTo(13 - (i + 1) * 3.2, 9 - (i + 1) * 2.4, { speed: 1, anim: "Walking_D_Skeletons" }).catch(() => {});
            d.music("horror", 0.5 + i * 0.2);
            const r = await d.phrase(line, { label: `The true report — line ${i + 1} of 3`, sec: 48, from: "tara" });
            d.sound("stamp"); st.shake(0.2);
            if (!r.ok) d.hurt(30, "He reached the page before you finished it.");
            void s[i]!.play("Cheer");
          }
          d.sound("roar"); st.shake(0.7, 1.4);
          const c = await d.choose([{ word: "sign", label: "Sign it with your own name", hint: "Make it official. Make it public." }, { word: "burn", label: "Burn the uncle's name out of every record", hint: "Let him be the one who is forgotten." }], { prompt: "The Listener stands at the edge of the light. He is shaking his head: please, no." });
          d.flags.burned = c === 1;
          await d.phrase(c === 0 ? "Witnessed and signed by Tara Sen, Records Office." : "Fourth person in the photograph: name not recorded.", { label: c === 0 ? "Sign the report" : "Correct the record", from: "tara" });
          st.emit(it.root.position.clone().setY(1.6), "#cfd8ff", 120, { speed: 5, g: 0.8, size: 0.8, grow: 1.4 }); d.sound("glass"); d.sound("ghost");
          void it.play("Death_A", { hold: true });
          await d.wait(1.4); it.remove();
          await d.say("n", "He did not scream. For the first time since 1931, nothing in Chandni Haveli was listening.");
          d.music("village", 0.4);
          st.env({ ...ENV.dawn, fog: ["#e9c3a8", 24, 90] });
          await d.until(st.camTo([2, 2.8, 5.2], [0, 1.7, -3.4], 2));
          await d.say("roop", "Is it morning? Didi, look. I had forgotten it was that colour.");
          await d.say("mini", "You did not run away. I told Asha you would not. I had bet my turn on the swing.");
          await d.say("asha", "Item one, one house. Item two, three sisters. Would you… read our names once more? Slowly?");
          await d.phrase("Asha. Roop. Mini.", { label: "The last line of the inventory", from: "asha" });
          d.sound("bell");
          for (const g of s) { st.emit(g.root.position.clone().setY(1.6), "#fff0b8", 70, { speed: 1.6, up: 3, g: 1, spread: 1 }); g.remove(); await d.wait(0.5); }
          void t.play("Cheer");
          await d.say("n", "On the shelf in the hall, the clock moved on to eleven past two.");
          await d.fade(1, 1.4);
        } },
      ],
    },
  ],
  ending: (f) => f.burned
    ? { title: "Name Not Recorded", text: "The auction is cancelled. In every file, map and photograph where Raghunath's name used to be, there is a small neat line in Tara's handwriting: not recorded. The haveli becomes a girls' library. The clock keeps perfect time." }
    : { title: "Witnessed and Signed", text: "Tara's report is read aloud in court ninety-five years late, and then in every newspaper. The haveli becomes a girls' library with three names over the door. Bhim guards the gate from the inside now. He says the chairs are always warm." },
};
