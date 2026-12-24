import * as THREE from "three";
import { ENV, type EnvPreset } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { person, rnd } from "../sets";

/**
 * Dak Express: The Last Letter — drive between villages (type the word over a clear lane), then read each letter by
 * typing it. Flags: `open` (read a letter that was not yours), `tea`, `last` (what Ramu does with his own letter).
 */
const RAMU: Outfit = { body: "barbarian", skin: "tan", hair: "#e4e0d8", cloth: "#b98a4a", cloth2: "#7a5a30", hide: ["Barbarian_Hat", "Barbarian_Cape"] };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LANE = 2.7;

type Hazard = "rock" | "goat" | "truck" | "log" | "mud";
function hazard(d: Director, k: Hazard, seed: number): THREE.Object3D {
  const { st } = d;
  const g = new THREE.Group();
  if (k === "rock") st.prop("hex", "rock_single_C", 0, 0, { parent: g, s: 6 + rnd(seed) * 2, ry: seed });
  if (k === "truck") st.prop("race", ["vehicle-truck-green", "vehicle-truck-purple", "vehicle-truck-yellow"][seed % 3]!, 0, 0, { parent: g, s: 1.05 });
  if (k === "log") { const l = st.mesh(new THREE.CylinderGeometry(0.4, 0.45, 2.3, 9), st.mat("#7a5230"), 0, 0.45, 0, { parent: g }); l.rotation.z = Math.PI / 2; }
  if (k === "mud") { const m = st.mesh(new THREE.CircleGeometry(1.2, 20), st.mat("#4a3524", { rough: 0.2 }), 0, 0.07, 0, { parent: g, shadow: false }); m.rotation.x = -Math.PI / 2; m.scale.y = 1.5; }
  if (k === "goat") for (const x of [-0.5, 0.55]) {
    const w = st.mat(x < 0 ? "#efe8da" : "#6b4a34");
    st.mesh(new THREE.BoxGeometry(0.5, 0.55, 1.1), w, x, 0.75, 0, { parent: g });
    st.mesh(new THREE.BoxGeometry(0.34, 0.4, 0.42), w, x, 1.2, 0.68, { parent: g });
    for (const [a, b] of [[-0.16, 0.38], [0.16, 0.38], [-0.16, -0.38], [0.16, -0.38]] as const) st.mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), w, x + a, 0.25, b, { parent: g });
    for (const s of [-0.1, 0.1]) { const h = st.mesh(new THREE.ConeGeometry(0.05, 0.3, 5), st.mat("#d8cba8"), x + s, 1.5, 0.6, { parent: g }); h.rotation.x = -0.5; }
  }
  st.world.add(g);
  return g;
}

interface Road { env: EnvPreset; ground: [string, string]; trees: string; snow?: boolean; rain?: boolean; night?: boolean; mood?: "race" | "village" | "adventure" }
/**
 * One stretch of road: three lanes, `n` obstacles. Every beat, one or two lanes are blocked and each open lane shows a
 * word; typing it moves the van there. Standing in a blocked lane when the obstacle arrives damages the van.
 */
async function drive(d: Director, r: Road, n: number, o: { talk?: [string, string][]; hard?: number } = {}) {
  const { st } = d;
  st.env(r.env);
  st.ground(r.ground[0], r.ground[1], 130);
  const W = LANE * 3 + 1.4;
  st.mesh(new THREE.BoxGeometry(W, 0.06, 260), st.mat(r.snow ? "#6d7480" : "#575049", { rough: 0.95 }), 0, 0.02, -80, { shadow: false });
  const lines = Array.from({ length: 40 }, (_, i) => st.mesh(new THREE.BoxGeometry(0.13, 0.02, 1.7), st.mat("#efe6cc"), i % 2 ? LANE / 2 : -LANE / 2, 0.06, -Math.floor(i / 2) * 7, { shadow: false }));
  const side: THREE.Object3D[] = [];
  const S = (kit: "hex" | "race", name: string, count: number, off: number, s: number, spread = 8) => { for (let i = 0; i < count; i++) { const dir = i % 2 ? 1 : -1; const p = st.prop(kit, name, dir * (W / 2 + off + rnd(i + off) * spread), -i * (190 / count) + 8, { s: s * (0.8 + rnd(i * 3 + off) * 0.5), ry: i * 1.7, shadow: st.level === "high" }); side.push(p); } };
  const c = Math.round(26 * (0.5 + st.density * 0.5));
  S("hex", r.trees, c, 1.6, 3.8);
  S("hex", "trees_B_medium", 8, 9, 3.4);
  S("hex", "rock_single_A", 10, 0.6, 5, 2);
  S("hex", "building_home_A_blue", 3, 6, 3.2, 4);
  S("hex", "building_home_B_blue", 3, 7, 3, 5);
  S("hex", "fence_wood_straight", 12, 2.6, 2.2, 0.6);
  for (let i = 0; i < 9; i++) { const m = st.prop("hex", ["mountain_B_grass_trees", "hills_A_trees", "hills_B_trees"][i % 3]!, -88 + i * 22, -86 - rnd(i) * 16, { s: 17 + rnd(i) * 7, ry: i, shadow: false, mat: r.snow ? st.mat("#e6eef7", { flat: true }) : undefined }); m.scale.y *= 0.62; }
  if (r.snow) st.weather("snow", 1.3);
  if (r.rain) st.weather("rain", 1.1);
  const van = new THREE.Group();
  st.prop("race", "vehicle-truck-red", 0, 0, { parent: van, ry: Math.PI, s: 1.05 });
  const box = st.mesh(new THREE.BoxGeometry(1.25, 0.9, 1.3), st.mat("#d8392b"), 0, 1.35, 0.75, { parent: van }); void box;
  st.mesh(new THREE.BoxGeometry(0.62, 0.42, 0.04), st.mat("#fff7e0"), 0, 1.4, 1.42, { parent: van, shadow: false });
  if (r.night) st.lamp(0, 1.1, -3.4, "#ffe9b8", 40, { parent: van, dist: 22, glow: 1.4 });
  st.world.add(van);
  let lane = 0, speed = 15, travelled = 0;
  st.onTick((dt) => {
    travelled += speed * dt;
    for (const l of lines) { l.position.z += speed * dt; if (l.position.z > 16) l.position.z -= 140; }
    for (const s of side) { s.position.z += speed * dt; if (s.position.z > 18) s.position.z -= 190; }
    van.position.x += (lane * LANE - van.position.x) * Math.min(1, dt * 7);
    van.rotation.y = (van.position.x - lane * LANE) * 0.13;
    van.rotation.z = (van.position.x - lane * LANE) * 0.05;
    van.position.y = Math.abs(Math.sin(travelled * 0.9)) * 0.05;
    if (Math.random() < dt * 9) st.emit(V(van.position.x + (Math.random() - 0.5), 0.2, 2), r.snow ? "#5a6470" : r.rain ? "#3a4a58" : "#2c2218", 1, { speed: 0.8, up: 0.8, g: 0, size: 0.5, life: 0.7, grow: 1.4 });
  });
  st.setCam([0, 4.6, 9.4], [0, 1.1, -7], 50);
  d.air("engine", 0.5);
  d.music(r.mood ?? "race", 0.5);
  if (r.rain) d.air("rain", 0.8);
  await d.fade(0);
  d.objective("Drive — type the word over a clear lane");
  for (let i = 0; i < n; i++) {
    const talk = o.talk?.[Math.floor((i / n) * (o.talk.length + 0.01))];
    if (talk && i === Math.round((o.talk!.indexOf(talk) / o.talk!.length) * n)) { speed = 9; await d.say(talk[0], talk[1]); speed = 15; }
    // block the lane the van is in, and often a second one
    const two = rnd(i * 7 + n) > 0.45 - (o.hard ?? 0);
    const blocked = [lane];
    if (two) { const others = [-1, 0, 1].filter((x) => x !== lane); blocked.push(others[Math.floor(rnd(i + n * 3) * 2)]!); }
    const kinds: Hazard[] = r.snow ? ["rock", "log", "truck"] : r.rain ? ["mud", "log", "truck", "rock"] : ["goat", "truck", "rock", "log"];
    const hz = blocked.map((l, k) => { const h = hazard(d, kinds[Math.floor(rnd(i * 5 + k) * kinds.length)]!, i + k); h.position.set(l * LANE, 0, -62); return h; });
    const time = (3.9 - Math.min(0.9, i * 0.05)) * d.k.time;
    const v = 60 / time;
    speed = 15;
    const off = st.onTick((dt) => { for (const h of hz) h.position.z += v * dt; });
    const open = [-1, 0, 1].filter((x) => !blocked.includes(x));
    let t = 0;
    const timer = st.onTick((dt) => { t += dt; });
    const start = lane;
    const race = open.map((l) => d.tag(() => V(l * LANE, 1.5, -5.5), d.word(3 + (i > n / 2 ? 1 : 0), 6 + (i > n / 2 ? 2 : 0)), { sec: (time - 0.35) / d.k.time, color: "#b8ffcf", danger: 6 }).then((ok) => { if (ok) { lane = l; d.sound("skid"); for (const x of [...d.targets]) if (x.kind === "world") { d.targets.splice(d.targets.indexOf(x), 1); d.lock = null; } } return ok; }));
    await Promise.race([Promise.any(race.map((p) => p.then((ok) => { if (!ok) throw new Error("late"); }))).catch(() => {}), ...race.map((p) => p.then(() => new Promise<void>(() => {})))]);
    await d.wait(Math.max(0.05, time - t + 0.05));
    timer();
    if (lane === start && blocked.includes(lane)) {
      d.sound(kinds.includes("goat") && rnd(i) > 0.7 ? "horn" : "crash"); st.shake(0.7); st.emit(V(lane * LANE, 1, -1), "#ffcf8a", 34, { speed: 6 });
      if (d.change("van", -Math.round(12 * d.k.dmg)) <= 0) d.defeat("Motu coughed twice and stopped. Forty years, and she stops now.");
      const clear = open[0]; if (clear !== undefined) lane = clear;
    } else d.sound("whoosh");
    await d.wait(0.5);
    off(); for (const h of hz) h.removeFromParent();
  }
  d.objective("");
  speed = 5;
  await d.fade(1);
  st.clear();
  d.sfx.stopAmbience();
}

/** A doorstep: house, garden, Ramu and the person waiting. */
function doorstep(d: Director, env: EnvPreset, house: string, g: [string, string], who: string, o: Outfit, x = 1.6) {
  const { st } = d;
  st.env(env);
  st.ground(g[0], g[1], 70);
  st.prop("hex", house, 0.6, -7.6, { s: 5.4 });
  st.scatter("hex", "tree_single_B", Array.from({ length: 12 }, (_, i) => ({ x: -18 + i * 3.4, z: -13 - rnd(i) * 6, s: 3.4 + rnd(i + 1) * 2, ry: i })));
  st.scatter("hex", "fence_wood_straight", Array.from({ length: 5 }, (_, i) => ({ x: -9 + i * 1.3 * 2, z: -2.6, s: 2.2, ry: Math.PI / 2 })));
  st.prop("hex", "building_well_blue", -6.4, -5.6, { s: 2.6 }); st.prop("hex", "sack", 3.8, -3.4, { s: 6 }); st.prop("hex", "barrel", 4.8, -3.8, { s: 6 });
  st.prop("race", "vehicle-truck-red", -5.4, 1.4, { ry: 0.9, s: 1.05 });
  for (let i = 0; i < 5; i++) { const m = st.prop("hex", i % 2 ? "hills_A_trees" : "mountain_B_grass_trees", -48 + i * 25, -58, { s: 17, ry: i, shadow: false }); m.scale.y *= 0.6; }
  const r = person(d, "ramu", RAMU, -1.4, 1.2, Math.PI - 0.6);
  const p = person(d, who, o, x, -2.6, -0.5);
  st.setCam([5.6, 3.6, 7.2], [0.4, 1.6, -2.4], 42);
  return { r, p };
}
const letter = (d: Director, lines: string[], from: string) => lines.reduce<Promise<void>>(async (prev, l, i) => { await prev; await d.phrase(l, { label: `The letter — ${i + 1} of ${lines.length}`, from }); d.sound("page"); }, Promise.resolve());

export const story: StoryDef = {
  slug: "dak-express",
  accent: "#ffd166",
  kits: ["hex", "race"],
  chars: ["barbarian", "mage", "rogue", "knight"],
  cast: {
    ramu: { name: "Ramu", color: "#ffd166" }, n: { name: "Narrator", color: "#d9d4c4" }, post: { name: "Postmaster Iqbal", color: "#a8d8ff" }, meera: { name: "Meera Didi", color: "#ffb0c8" }, bunty: { name: "Bunty", color: "#b8ffcf" },
    fauji: { name: "Subedar Thapa", color: "#cfd8a8" }, lata: { name: "Lata", color: "#e0b8ff" }, amma: { name: "Old Zohra", color: "#ffd9a8" }, son: { name: "The letter", color: "#fff3d0" },
  },
  words: ["letter", "stamp", "parcel", "village", "bridge", "valley", "corner", "brake", "horn", "steer", "engine", "postbox", "address", "envelope", "mountain", "river", "gravel", "signal", "garage", "bicycle", "ticket", "journey"],
  howto: "On the road, type the word over a clear lane to steer around trouble. At each door, read the letter aloud by typing it exactly. No hurry there: people have waited long enough.",
  setup: (d) => { if (!d.ui.meters.some((m) => m.id === "van")) d.meter("van", { label: "Motu", value: 100, max: 100, color: "#ff7a5c", low: 30 }); },
  chapters: [
    {
      title: "The Sack Behind the Shelf", place: "Dehra Pahar post office", blurb: "One day before retirement, five lost letters.",
      scenes: [
        { name: "office", run: async (d) => {
          const { st } = d;
          const { r, p } = doorstep(d, ENV.dawn, "building_market_blue", ["#8fae58", "#a5bd68"], "post", { body: "mage", skin: "fair", hair: "#8d8a86", cloth: "#4a6a9a", cloth2: "#e8e2d0", hide: ["Mage_Hat", "Mage_Cape"] });
          d.music("village", 0.4); d.air("outdoors", 0.7);
          await d.fade(0, 0.4);
          await d.title("Dak Express", "The Last Letter", "Chapter 1 — The Sack Behind the Shelf", 3.4);
          await d.say("post", "Forty years, Ramu. Tomorrow you hand in the bag, we eat jalebi, and I give a speech that is too long.");
          await d.say("ramu", "Give me something to carry today, sahib. My hands do not know how to be empty.");
          void p.play("Interact");
          await d.say("post", "Strange you should say that. We moved the old sorting shelf this morning. There was a sack behind it. Five letters. The newest is eleven years old.");
          await d.say("ramu", "Eleven years. Somebody has been waiting at a window for eleven years, and they were here, behind a shelf.");
          d.item("Five Letters");
          d.objective("Sign out the last delivery of your career");
          await d.phrase("Received: five letters. They will be delivered today. Ramu, Postman No. 17.", { label: "The register", from: "ramu" });
          void r.play("Cheer"); d.sound("stamp");
          await d.say("post", "Take the van. She has not passed an inspection since 1998, so please do not tell anybody where you got her.");
          void st;
          await d.fade(1); st.clear();
        } },
        { name: "road1", run: async (d) => {
          await drive(d, { env: ENV.dawn, ground: ["#8fae58", "#a5bd68"], trees: "tree_single_B", mood: "adventure" }, 9, { talk: [["ramu", "Come on, Motu. One more round. I know. My knees too."], ["ramu", "Goats! Why is it always goats? Do they have a timetable?"]] });
          const { p } = doorstep(d, ENV.day, "building_home_B_blue", ["#8fae58", "#a5bd68"], "meera", { body: "mage", skin: "wheat", hair: "#d8d4cc", cloth: "#c9486a", cloth2: "#ffe2b0", hide: ["Mage_Hat", "Mage_Cape"] });
          d.music("village", 0.3); d.air("outdoors", 0.7);
          await d.fade(0);
          await d.say("ramu", "Meera Didi? There is a letter. It is… late.");
          await d.say("meera", "I have cataracts, bhaiya. I can see that you are tall, and that you are sorry. You will have to read it to me.");
          d.objective("Read the letter to Meera Didi");
          await letter(d, ["Dear Miss, you will not remember me. I sat at the back and never spoke.", "You told me once that quiet children are only children who are listening.", "Today I became a doctor, and I listened to forty people before lunch.", "Thank you. Your student from the last bench, Harpreet."], "son");
          await d.say("meera", "Harpreet. Third row from the wall, broken slate, always hungry. Of course I remember. I remember every one of them.");
          void p.play("Cheer");
          await d.say("meera", "Eleven years late is still in time, bhaiya. Go on. If you have four more, somebody else is at a window.");
          await d.fade(1);
        } },
      ],
    },
    {
      title: "A Boy Called Bunty", place: "Naldehra", blurb: "A birthday card with money in it.",
      scenes: [{ name: "bunty", run: async (d) => {
        await drive(d, { env: ENV.day, ground: ["#7fae50", "#98bf62"], trees: "tree_single_A" }, 12, { talk: [["ramu", "Second letter. A child's name in red pencil. To Bunty, from Nana."], ["ramu", "A child, eleven years ago. He will have a moustache by now, Motu."]] });
        const { p } = doorstep(d, ENV.day, "building_tavern_blue", ["#7fae50", "#98bf62"], "bunty", { body: "rogue", skin: "wheat", hair: "#1c1310", cloth: "#3a8a5a", cloth2: "#f2c14e", hide: ["Rogue_Cape"] });
        d.music("village", 0.35); d.air("outdoors", 0.6);
        await d.fade(0);
        await d.title("Chapter 2", "A Boy Called Bunty", undefined, 2.4);
        await d.say("bunty", "Nobody has called me Bunty since school. It is Bhupinder now. I run this tea shop. Is it a bill?");
        await d.say("ramu", "It is a birthday card. From your Nana.");
        await d.say("bunty", "That is not possible. He… he forgot my tenth birthday. He never wrote. And then he was gone. I was angry with him for years.");
        d.objective("Read the card");
        await letter(d, ["Happy tenth birthday to my best friend Bunty!", "Here are fifty-one rupees. Do not save them. Spend them on something silly.", "I am not well, so if I miss your next birthday, remember that I was early for this one.", "Your Nana, champion of carrom, undefeated."], "son");
        await d.wait(0.6);
        await d.say("bunty", "He was not undefeated. I beat him twice. He… he remembered. He remembered, and I…");
        const c = await d.choose([{ word: "tea", label: "Stay for a cup of tea", hint: "The road can wait ten minutes." }, { word: "road", label: "Leave him with the card", hint: "Some doors should close softly." }]);
        d.flags.tea = c === 0;
        if (c === 0) { void p.play("Interact"); d.sound("splash"); await d.say("bunty", "On the house. Fifty-one rupees says you cannot finish my extra-strong ginger. I am going to spend this on a carrom board."); d.change("van", 25); d.toast("Bunty fixes a loose pipe: Motu +25"); }
        else { await d.say("n", "Halfway down the hill Ramu could still see him in the mirror, reading the card with his whole face."); d.flags.quick = true; }
        await d.fade(1);
      } }],
    },
    {
      title: "Snow Line", place: "Post 14, near the border", blurb: "A soldier's letter, going the wrong way.",
      scenes: [{ name: "snow", run: async (d) => {
        await drive(d, { env: { ...ENV.day, sky: ["#6f92b8", "#b8cfe2", "#eef4fa"], fog: ["#dfe9f3", 16, 66] }, ground: ["#eaf1f8", "#d3e0ec"], trees: "tree_single_A", snow: true }, 14, { hard: 0.1, talk: [["ramu", "Snow already. Third letter, army stamp. To Subedar Thapa, from himself?"], ["ramu", "Easy, Motu. Easy. If we slide off here, they will name the bend after us."]] });
        doorstep(d, { ...ENV.day, sky: ["#5a7fae", "#a9c4de", "#eef4fa"], fog: ["#dfe9f3", 18, 70] }, "building_barracks_blue", ["#eaf1f8", "#d3e0ec"], "fauji", { body: "knight", skin: "wheat", hair: "#8d8a86", cloth: "#6a7a4a", cloth2: "#4a5a34", hide: ["Knight_Helmet"] });
        d.st.weather("snow", 1); d.music("mystery", 0.25); d.air("wind", 0.6);
        await d.fade(0);
        await d.title("Chapter 3", "Snow Line", undefined, 2.4);
        await d.say("fauji", "That is my own handwriting. I wrote it the night before we went up the ridge. You leave it with the clerk. If you come back, you tear it up.");
        await d.say("ramu", "And you came back.");
        await d.say("fauji", "I did. Four of us did not. I looked for this letter so that I could tear it up, and it was gone. So part of me thought… perhaps I had not come back either.");
        await d.say("fauji", "Read it, postman. I want to know what that boy had to say.");
        d.objective("Read the soldier's letter");
        await letter(d, ["If you are reading this, then the tea here has finally killed me.", "Ma, the stars are so close that we argue about who owns which one.", "I am not brave. I am standing next to people, and that is almost the same thing.", "Plant something for me. Not a big tree. Something that gives shade by next summer."], "son");
        await d.say("fauji", "Standing next to people. Yes. He was not a fool, that boy.");
        const c = await d.choose([{ word: "tear", label: "Tear it up together", hint: "He came back. Make it official." }, { word: "plant", label: "Plant something instead", hint: "There are seeds in the van." }]);
        d.flags.plant = c === 1;
        if (c === 0) { await d.tag([0.4, 2.4, -1.4], "return"); d.sound("page"); d.st.emit(V(0.4, 1.8, -1.4), "#ffffff", 60, { speed: 3, g: -1 }); await d.say("fauji", "There. Subedar Thapa, reporting back. Eleven years late."); }
        else { await d.tag([0.4, 1.2, -1], "marigold"); d.sound("build"); d.st.emit(V(0.4, 0.4, -1), "#ffb02e", 50, { speed: 2, up: 3 }); await d.say("fauji", "Marigolds. In snow. Every man at this post will tell me it is stupid, and every man will water them."); }
        await d.fade(1);
      } }],
    },
    {
      title: "The Bridge at Kothi", place: "River road, night", blurb: "A love letter and a flood.",
      scenes: [{ name: "flood", run: async (d) => {
        await drive(d, { env: { ...ENV.night, fog: ["#141c34", 12, 46] }, ground: ["#26382f", "#30463a"], trees: "tree_single_B", rain: true, night: true }, 15, { hard: 0.18, talk: [["ramu", "Letter four. It smells of roses, Motu. After eleven years. To Lata, urgent, urgent, urgent. Underlined three times."], ["ramu", "The river is over the stones. If the bridge goes tonight, nobody crosses until spring."]] });
        const { st } = d;
        st.env({ ...ENV.night, fog: ["#141c34", 12, 52] });
        st.ground("#26382f", "#30463a", 70);
        const river = st.mesh(new THREE.PlaneGeometry(200, 13), st.mat("#1f4a78", { rough: 0.1, metal: 0.5 }), 0, 0.12, -7, { shadow: false }); river.rotation.x = -Math.PI / 2;
        const planks = Array.from({ length: 11 }, (_, i) => st.mesh(new THREE.BoxGeometry(3.4, 0.2, 1.05), st.mat(i % 2 ? "#8a5f3a" : "#7a5230"), 0, 0.6, -1.4 - i * 1.12));
        for (const x of [-1.8, 1.8]) st.mesh(new THREE.BoxGeometry(0.12, 0.12, 13), st.mat("#5a3d26"), x, 1.5, -7);
        st.prop("hex", "building_home_A_blue", 3.6, -18, { s: 5 }); st.lamp(2.4, 2.6, -15, "#ffcf8a", 26, { glow: 2.2 });
        st.weather("rain", 1.4); d.air("rain", 1); d.music("battle", 0.7);
        const r = person(d, "ramu", RAMU, 0, 2.4, Math.PI);
        st.lamp(0.5, 1.8, 0.6, "#ffd9a0", 22, { parent: r.root, glow: 1 });
        st.setCam([3.6, 4.2, 8.4], [0, 1, -5]);
        await d.fade(0);
        await d.title("Chapter 4", "The Bridge at Kothi", undefined, 2.4);
        await d.say("ramu", "She stays here, my old girl. This part is on foot.");
        d.objective("Cross the bridge — type before each plank breaks");
        st.follow = { target: () => r.root.position, offset: V(2.6, 3.5, 6.4), look: V(0, 1, -3.4), stiff: 3 };
        for (let i = 0; i < 10; i++) {
          const pl = planks[i]!;
          const ok = await d.tag(() => V(pl.position.x, 1.5, pl.position.z), d.word(4 + Math.floor(i / 4), 6 + Math.floor(i / 3)), { sec: 5 - i * 0.14, color: "#ffe2a8", danger: 6 });
          if (!ok) { d.sound("crash"); d.sound("splash"); st.shake(0.4); if (d.change("van", -Math.round(12 * d.k.dmg)) <= 0) d.defeat("The river was faster than an old man. Try once more."); }
          await d.until(r.walkTo((i % 2 ? 1 : -1) * 0.35, pl.position.z, { run: true })); r.root.position.y = 0.7;
          let v = 0; const f = st.onTick((dt) => { v += dt * 9; pl.position.y -= v * dt; pl.rotation.z += dt * 2; if (pl.position.y < -4) f(); });
          if (i % 3 === 0) { d.sound("thunder"); }
        }
        r.root.position.y = 0;
        await d.until(r.walkTo(1.4, -15.2, { run: true }));
        const l = person(d, "lata", { body: "mage", skin: "fair", hair: "#7a7672", cloth: "#7a4aa8", cloth2: "#ffd9ec", hide: ["Mage_Hat", "Mage_Cape"] }, 3, -15.4, -1.4);
        st.follow = null;
        await d.until(st.camTo([5.4, 3, -9.4], [2.2, 1.6, -15.4], 1.3));
        d.music("village", 0.35);
        await d.say("lata", "Are you mad? The bridge is gone! Who comes out in this for a letter?");
        await d.say("ramu", "It says urgent. Three times.");
        await letter(d, ["Lata, I was a coward at the station and talked about the weather.", "What I meant was: do not get on the train.", "If you still think of me, hang something yellow in the window and I will come."], "son");
        await d.say("lata", "Eleven years. He… Ramu-ji, look at the window. Look at it. I bought those curtains the week he left. I never knew why I wanted yellow.");
        const c = await d.choose([{ word: "write", label: "Take down her answer now", hint: "You have a pen. You always have a pen." }, { word: "drive", label: "Offer to drive her to him", hint: "The long road, tomorrow." }]);
        d.flags.lata = c === 0 ? "wrote" : "drove";
        if (c === 0) { await d.phrase("The curtains are yellow. They have always been yellow. Come.", { label: "Lata's answer", from: "lata" }); d.item("Lata's Answer"); }
        else { void l.play("Cheer"); await d.say("lata", "In that van? Ramu-ji, I would go in a wheelbarrow."); }
        await d.fade(1);
      } }],
    },
    {
      title: "Postman No. 17", place: "The last house", blurb: "The fifth letter has your name on it.",
      scenes: [{ name: "last", run: async (d) => {
        await drive(d, { env: ENV.dusk, ground: ["#8a9a50", "#a5a860"], trees: "tree_single_B", mood: "village" }, 12, { talk: [["ramu", "The last one. The address has been wet. I can only read the number. Seventeen."], ["ramu", "Seventeen, seventeen… there is no house seventeen on this road, Motu. There is only…"], ["ramu", "Oh."]] });
        const { r, p } = doorstep(d, ENV.dusk, "building_home_A_blue", ["#8a9a50", "#a5a860"], "amma", { body: "mage", skin: "tan", hair: "#efece6", cloth: "#b5732f", cloth2: "#fff0d0", hide: ["Mage_Hat", "Mage_Cape"] });
        d.music("mystery", 0.25); d.air("outdoors", 0.5);
        await d.fade(0);
        await d.title("Chapter 5", "Postman No. 17", undefined, 2.4);
        await d.say("amma", "You have been standing at your own gate for ten minutes, Ramu. Even for you that is slow.");
        await d.say("ramu", "Zohra. It is for me. Postman Number 17. It is Suresh's writing.");
        await d.say("n", "Ramu's son had left home eleven years ago after a quarrel about nothing. Ramu had carried letters for the whole valley ever since, and had never once complained that there was none for him.");
        const c = await d.choose([{ word: "open", label: "Open it", hint: "You have read four today. Read one more." }, { word: "later", label: "Put it in your shirt pocket", hint: "You are afraid of what it says." }]);
        if (c === 1) { await d.say("amma", "No. You carried it up a mountain, through snow and over a river. You do not get to be a coward at the last house."); await d.say("ramu", "…You always were a terrible neighbour. All right. All right."); }
        d.objective("Read your letter");
        await letter(d, ["Papa, I have started this letter nine times, so forgive the ink.", "You were right about the shop, and I was right about the music, and it does not matter.", "I have a daughter now. She is two days old and she already shouts like you.", "We named her Chitthi, because I want her to always arrive.", "The door is open. It has been open since the evening I closed it."], "son");
        d.st.emit(r.root.position.clone().setY(2), "#ffe9a8", 60, { speed: 1.4, up: 2, g: 0.6, spread: 1.6 });
        await d.say("ramu", "Chitthi. She will be eleven. She will… Zohra, I have a granddaughter, and her name is Letter.");
        void p.play("Cheer");
        await d.say("amma", "Then why are you still here, talking to me? There is petrol in my shed.");
        const e = await d.choose([{ word: "drive", label: "Drive there tonight", hint: "Four hundred kilometres. In Motu." }, { word: "write", label: "Write back first", hint: "A postman should know the value of a warning." }]);
        d.flags.last = e === 0 ? "drive" : "write";
        if (e === 1) { await d.phrase("Dear Chitthi, I am your Dada. I am sorry that I am late. I am on my way.", { label: "Ramu's first letter in forty years", from: "ramu" }); d.sound("stamp"); }
        d.st.follow = null;
        void r.play("Cheer"); d.sound("horn"); d.music("festive", 0.7);
        await d.until(r.walkTo(-4.4, 1.6, { run: true }));
        await d.fade(1, 1.4);
      } }],
    },
  ],
  ending: (f) => ({
    title: "It Will Arrive",
    text: `${f.last === "write" ? "The letter reaches Suresh's house one hour before the van does. A girl of eleven is sitting on the gate, holding it." : "Motu reaches Suresh's street at sunrise and dies there, finally, with great dignity, exactly in front of the right door."} ${f.lata === "drove" ? "Lata is asleep on the back seat, wrapped in a yellow curtain." : "In Ramu's pocket is one more envelope, urgent, urgent, urgent."} ${f.plant ? "At Post 14, somebody sends a photo of marigolds in snow." : ""} The next morning Postman No. 17 does not retire. He has found another shelf to look behind.`,
  }),
};
