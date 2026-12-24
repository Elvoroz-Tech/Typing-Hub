import * as THREE from "three";
import { ENV, type EnvPreset } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import { folk, dress } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { bones, person, rnd } from "../sets";

/**
 * Rajya: Rise of a Kingdom — a small city builder. Each turn: choose what to build (type its name), then the season
 * feeds or starves the town. The town (list of buildings) is saved in the flags, so it keeps growing across chapters.
 * Flags: `town` ("farm,home,…"), `grain`, `gold`, `trust`, `school`, `ambika` (ally / rival), `law`.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Build { name: string; model: string; label: string; gold: number; grain: number; trust: number; food?: number; income?: number; guard?: number; s: number }
const B: Record<string, Build> = {
  farm: { name: "farm", model: "building_grain", label: "Farm", gold: -10, grain: 0, trust: 0, food: 16, s: 1.5 },
  home: { name: "home", model: "building_home_A_blue", label: "Homes", gold: -15, grain: -5, trust: 8, income: 5, s: 2 },
  mill: { name: "mill", model: "building_windmill_blue", label: "Windmill", gold: -20, grain: 0, trust: 2, food: 12, income: 3, s: 2 },
  market: { name: "market", model: "building_market_blue", label: "Market", gold: -25, grain: 0, trust: 4, income: 16, s: 1.5 },
  well: { name: "well", model: "building_well_blue", label: "Well", gold: -8, grain: 0, trust: 10, s: 2.2 },
  tower: { name: "tower", model: "building_tower_A_blue", label: "Watchtower", gold: -25, grain: 0, trust: 0, guard: 1, s: 1.9 },
  barracks: { name: "barracks", model: "building_barracks_blue", label: "Barracks", gold: -30, grain: -10, trust: -3, guard: 2, s: 1.6 },
  school: { name: "school", model: "building_church_blue", label: "School", gold: -30, grain: 0, trust: 14, s: 2.2 },
  smithy: { name: "smithy", model: "building_blacksmith_blue", label: "Blacksmith", gold: -22, grain: 0, trust: 2, income: 8, guard: 1, s: 1.9 },
  castle: { name: "castle", model: "building_castle_blue", label: "Castle", gold: -60, grain: -20, trust: 10, guard: 3, s: 1.5 },
};
const HEX = 2.65;
/** Plots spiral out from the centre. */
const PLOTS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (Math.abs(q + r) <= 3) out.push([(q + r / 2) * HEX, r * HEX * 0.87]);
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || a[0] - b[0]);
})();
const town = (d: Director) => String(d.flags.town ?? "").split(",").filter(Boolean);
const guard = (d: Director) => town(d).reduce((n, b) => n + (B[b]?.guard ?? 0), 0);

type World = { put: (name: string, anim?: boolean) => Promise<void>; king: ReturnType<typeof person> };
function land(d: Director, env: EnvPreset, winter = false): World {
  const { st } = d;
  st.env(env);
  st.shadowBox(17);
  const lawn = st.mat(winter ? "#e9f0f8" : "#79ad55"); // the pack's own lawn turns mustard in warm light
  const sea = st.mesh(new THREE.CircleGeometry(120, 48), st.mat(winter ? "#8fb4cc" : "#3f93c4", { rough: 0.15, metal: 0.25 }), 0, -0.55, 0, { shadow: false }); sea.rotation.x = -Math.PI / 2;
  const tiles: { x: number; z: number }[] = [];
  const outer: { x: number; z: number; ry: number; s: number }[] = [];
  for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) {
    const x = (q + r / 2) * 2, z = r * 1.732;
    const dist = Math.hypot(x, z);
    if (dist < 10.6 + rnd(q * 7 + r) * 1.4) { tiles.push({ x, z }); if (dist > 8.4 && z < 5) outer.push({ x, z, ry: q, s: 1.1 }); }
  }
  const g = st.lib!.instances("hex", "hex_grass", tiles, { mat: lawn, shadow: false });
  st.world.add(g);
  outer.forEach((o, i) => { if (rnd(i * 3) > 0.35) st.prop("hex", ["trees_A_medium", "trees_B_medium", "hills_A_trees", "mountain_A", "trees_B_large", "hills_B_trees"][i % 6]!, o.x, o.z, { s: i % 6 === 3 ? 1.5 : 1, ry: i }); });
  for (let i = 0; i < 6; i++) { const c = st.prop("hex", i % 2 ? "cloud_big" : "cloud_small", -20 + i * 8, -12 - rnd(i) * 8, { y: 8 + rnd(i) * 3, s: 1.4, shadow: false }); st.onTick((dt) => { c.position.x += dt * 0.35; if (c.position.x > 26) c.position.x = -26; }); }
  if (winter) st.weather("snow", 1);
  // a few people walking between the houses
  const people = Math.min(9, 2 + Math.floor(town(d).length * 0.8));
  for (let i = 0; i < people; i++) {
    const a = dress(st, folk(i * 5 + 2)).scale(0.34);
    const P = () => { const u = rnd(i + st.t * 3.1) * 6.28, r = 1.2 + rnd(i * 2 + st.t) * 4.6; return [Math.cos(u) * r, Math.sin(u) * r] as const; };
    const [x, z] = P(); a.at(x, z);
    const go = () => { if (!a.alive) return; const [nx, nz] = P(); void a.walkTo(nx, nz, { speed: 0.55 }).then(() => { if (a.alive) setTimeout(go, 900); }); };
    go();
  }
  const count = new Map<number, string>();
  const put = async (name: string, anim = true) => {
    const b = B[name]!;
    const [x, z] = PLOTS[count.size % PLOTS.length]!;
    count.set(count.size, name);
    if (anim) {
      const s = st.prop("hex", "building_scaffolding", x, z, { s: 1.1 });
      await d.until(st.camTo([x * 0.5 + 3.4, 5.4, z * 0.5 + 8], [x * 0.7, 0.4, z * 0.7], 0.8));
      for (let i = 0; i < 3; i++) { d.sound("build"); st.emit(V(x, 0.8, z), "#d9c39a", 14, { speed: 2, size: 0.4 }); await d.wait(0.26); }
      s.removeFromParent();
    }
    const m = st.prop("hex", b.model, x, z, { s: b.s * 0.82, ry: Math.floor(rnd(count.size) * 6) * (Math.PI / 3) });
    if (anim) { let t = 0; const off = st.onTick((dt) => { t += dt * 3; const k = Math.min(1, t); m.scale.setScalar(b.s * 0.82 * (1 + Math.sin(k * Math.PI) * 0.18) * k); if (t >= 1) { m.scale.setScalar(b.s * 0.82); off(); } }); st.emit(V(x, 1, z), "#ffe29a", 30, { speed: 3 }); }
    if (b.name === "mill") m.traverse((c) => { if (String(c.userData.name ?? c.name).includes("top_fan")) st.onTick((dt) => { c.rotation.z += dt; }); });
  };
  void put;
  for (const b of town(d)) void put(b, false);
  const king = dress(st, { body: "knight", skin: "tan", hair: "#241812", cloth: "#7a2fa0", cloth2: "#f2c14e", hide: ["Knight_Helmet"] } as Outfit).scale(0.5);
  king.at(0.6, 6.4, Math.PI);
  d.as("you", king);
  st.setCam([1.5, 10.5, 15], [0, 0, 0], 40);
  return { put, king };
}
const sync = (d: Director) => { for (const k of ["grain", "gold", "trust"]) d.flags[k] = Math.round(d.get(k)); };
const need = (d: Director, id: "grain" | "gold" | "trust", why: string) => { if (d.get(id) <= 0) d.defeat(why); };

const NUM: Record<string, string> = { five: "5", seven: "7", eight: "8", nine: "9", fifty: "50", sixty: "60" };

/** One round of building. */
async function turn(d: Director, w: World, menu: string[], label: string) {
  const have = menu.filter((m) => d.get("gold") + B[m]!.gold >= 0);
  const list = (have.length ? have : ["well"]).slice(0, 4);
  await d.until(d.st.camTo([1.5, 10, 14], [0, 0, 0], 0.8));
  const c = await d.choose(list.map((m) => { const b = B[m]!; const e = [b.food ? `+${b.food} grain a season` : "", b.income ? `+${b.income} gold a season` : "", b.guard ? `+${b.guard} guard` : "", b.trust > 0 ? `+${b.trust} trust` : ""].filter(Boolean).join(", "); return { word: m, label: `${b.label} — ${-b.gold} gold${b.grain ? `, ${-b.grain} grain` : ""}`, hint: e }; }), { prompt: `${label} What shall we build?` });
  const b = B[list[c]!]!;
  d.change("gold", b.gold); if (b.grain) d.change("grain", b.grain); if (b.trust) d.change("trust", b.trust);
  d.flags.town = [...town(d), b.name].join(",");
  if (b.name === "school") d.flags.school = true;
  // the builders need instructions: a few quick words
  const names: Record<string, string[]> = { farm: ["plough", "sow", "water"], home: ["wall", "roof", "door"], mill: ["gear", "sail", "stone"], market: ["tent", "scales", "bazaar"], well: ["dig", "rope", "bucket"], tower: ["ladder", "beacon", "archer"], barracks: ["drill", "armour", "gate"], school: ["slate", "chalk", "lesson"], smithy: ["forge", "anvil", "hammer"], castle: ["keep", "banner", "throne"] };
  const [x, z] = PLOTS[(town(d).length - 1) % PLOTS.length]!;
  void d.until(d.st.camTo([x * 0.5 + 3, 5.4, z * 0.5 + 8], [x * 0.7, 0.4, z * 0.7], 0.8)).catch(() => {});
  for (const n of names[b.name] ?? ["build"]) { await d.tag(() => V(x, 1.7, z), n); d.sound("build"); d.st.emit(V(x, 0.6, z), "#d9c39a", 10, { speed: 2, size: 0.4 }); }
  await w.put(b.name);
  sync(d);
}
/** End of season: people eat, taxes come in. */
async function season(d: Director, name: string) {
  const t = town(d);
  const eat = 14 + t.filter((x) => x === "home").length * 5;
  const food = t.reduce((n, b) => n + (B[b]?.food ?? 0), 0);
  const money = 8 + t.reduce((n, b) => n + (B[b]?.income ?? 0), 0);
  d.sound("bell");
  d.change("grain", food - eat); d.change("gold", money);
  d.toast(`${name}: grain ${food - eat >= 0 ? "+" : ""}${food - eat}, gold +${money}`);
  await d.wait(1.6);
  sync(d);
  need(d, "grain", "The granary is empty. By spring, the town is empty too.");
}
/** A royal order, typed exactly. Clean writing earns trust. */
async function order(d: Director, text: string, label = "Royal order") {
  const r = await d.phrase(text, { label, from: "you" });
  d.sound("stamp");
  if (r.errors <= 1) { d.change("trust", 6); d.toast("Beautifully written: +6 trust"); } else if (r.errors > 6) { d.change("trust", -5); d.toast("People laugh at the spelling: −5 trust"); }
}
/** Raiders come from the shore. Towers and barracks thin them out first. */
async function raid(d: Director, w: World, size: number, boss?: string) {
  const { st } = d;
  d.music("battle", 0.85); d.sound("horn"); d.sound("horn");
  await d.until(st.camTo([4, 5.6, 14], [0.6, 0.6, 3], 1.1));
  const g = guard(d);
  if (g) { d.toast(`Your guards stop ${Math.min(size - 2, g)} raiders at the shore`); await d.wait(1.2); }
  const n = Math.max(3, Math.min(9, size - g));
  w.king.at(0.6, 4.4, 0);
  const foes = Array.from({ length: n }, (_, i) => bones((["minion", "rogue", "warrior"] as const)[i % 3]!, [(rnd(i * 3 + n) - 0.5) * 12, 11.4], { k: 0.52, delay: i * 2.7, speed: i % 3 === 1 ? 0.8 : 0.52, power: 5, hp: 1 }));
  if (boss) foes.push(bones("warrior", [0, 11.6], { k: 1, hp: 5, boss, delay: n * 2.7, speed: 0.4, power: 10, len: [6, 10] }));
  d.meter("hp", { label: "Walls", value: 100, max: 100, color: "#ff7a5c", low: 30 });
  await d.battle({ hero: w.king, goal: [0.6, 4.4], reach: 1, foes, max: 4, strike: "1H_Melee_Attack_Chop" });
  const left = d.get("hp");
  d.ui.meters = d.ui.meters.filter((m) => m.id !== "hp");
  d.change("trust", left > 70 ? 14 : 6);
  d.sound("win");
  sync(d);
}

export const story: StoryDef = {
  slug: "rajya-kingdom",
  accent: "#f2c14e",
  kits: ["hex", "arms"],
  chars: ["knight", "mage", "rogue", "barbarian", "skeleton-minion", "skeleton-rogue", "skeleton-warrior"],
  cast: { you: { name: "You", color: "#e6b8ff" }, kaveri: { name: "Minister Kaveri", color: "#8fe0d0" }, zoravar: { name: "Captain Zoravar", color: "#ff9d8a" }, ambika: { name: "Queen Ambika", color: "#ffd27a" }, n: { name: "Chronicle", color: "#d9d4c4" }, gopi: { name: "Gopi the farmer", color: "#c8e08a" } },
  words: ["harvest", "granary", "council", "banner", "treaty", "merchant", "village", "crown", "border", "winter", "taxes", "justice", "bridge", "oxen", "raiders", "spear", "shield", "drum", "messenger", "festival"],
  howto: "Type a building's name to raise it, then guide the builders. Keep grain, gold and trust above zero. Royal orders written without mistakes earn trust. Guards you build now decide how many raiders you face later.",
  setup: (d) => {
    const m = (id: string, label: string, color: string, start: number, max: number, low: number) => { if (!d.ui.meters.some((x) => x.id === id)) d.meter(id, { label, value: Number(d.flags[id] ?? start), max, color, low }); };
    m("grain", "Grain", "#e8b84a", 50, 150, 20);
    m("gold", "Gold", "#ffd84d", 60, 200, 10);
    m("trust", "Trust", "#8fe0a0", 50, 100, 20);
  },
  chapters: [
    {
      title: "The Muddy Field", place: "Spring, year 1", blurb: "Forty people, one cow, no roof.",
      scenes: [{ name: "spring", run: async (d) => {
        const w = land(d, { ...ENV.day, sky: ["#5a8fd0", "#f0c9b0", "#ffe9c8"], sun: { color: "#fff4e0", power: 2.6, from: [-9, 13, 8] } });
        const { st } = d;
        const k = person(d, "kaveri", { body: "mage", skin: "tan", hair: "#241812", cloth: "#1f8f86", cloth2: "#ffe2a8", hide: ["Mage_Hat"] }, -0.4, 5.6, Math.PI - 0.5); k.scale(0.5);
        const z = person(d, "zoravar", { body: "barbarian", skin: "wheat", hair: "#241812", cloth: "#b5402f", cloth2: "#5a4630", hide: ["Barbarian_Hat"] }, 1.7, 5.8, Math.PI + 0.5, ["2H_Axe"]); z.scale(0.52);
        st.setCam([10, 5, 12], [0, 0.5, 2]);
        d.music("kingdom", 0.4); d.air("outdoors", 0.7);
        void st.camTo([2.6, 2.6, 10], [0.6, 0.8, 5], 6);
        await d.fade(0, 0.4);
        await d.title("Rajya", "Rise of a Kingdom", "Chapter 1 — The Muddy Field", 3.4);
        await d.say("kaveri", "Your grandmother left you a kingdom. Technically. It is this field, forty people, and a cow who does not like you.");
        await d.say("zoravar", "And no wall! I said it to your grandmother, and I say it to you. Wall.");
        await d.say("you", "First they need to eat, Captain. Then we can argue about walls.");
        d.objective("Raise your first three buildings");
        await turn(d, w, ["farm", "home", "well"], "Spring.");
        await d.say("kaveri", "One building, and already they are standing up straighter. The people watch what you build first, you know.");
        await turn(d, w, ["farm", "home", "well", "mill"], "Late spring.");
        await turn(d, w, ["farm", "home", "well", "mill"], "Early summer.");
        await season(d, "First harvest");
        d.objective("Write your first law");
        const c = await d.choose([{ word: "share", label: "Everybody eats from one granary", hint: "+ trust, − grain" }, { word: "earn", label: "Everybody keeps what they grow", hint: "+ gold, − trust" }], { prompt: "Gopi's harvest is big. His neighbour's drowned." });
        d.flags.law = c === 0 ? "share" : "earn";
        if (c === 0) { d.change("trust", 15); d.change("grain", -8); await order(d, "By order of the crown, no pot in this town shall be empty while another is full."); }
        else { d.change("gold", 20); d.change("trust", -6); await order(d, "By order of the crown, a farmer owns every grain that grows from the farmer's hands."); }
        await d.say("gopi", c === 0 ? "Half of mine for old Hari? Well… he did lend me his bullock once. Fine. But he returns the pot." : "Mine to keep! I will plant twice as much. I will plant on the roof!");
        sync(d);
        await d.fade(1);
      } }],
    },
    {
      title: "Smoke on the Shore", place: "Autumn, year 2", blurb: "Three boats without flags.",
      scenes: [{ name: "raid", run: async (d) => {
        const w = land(d, ENV.day);
        d.music("kingdom", 0.4); d.air("outdoors", 0.7);
        await d.fade(0);
        await d.title("Chapter 2", "Smoke on the Shore", undefined, 2.6);
        await turn(d, w, ["farm", "market", "home", "tower"], "Year two.");
        await d.say("zoravar", "Fishermen saw boats. No flags on them. Honest boats have flags. We have perhaps one month.");
        await turn(d, w, ["tower", "barracks", "farm", "market"], "Boats on the horizon.");
        await turn(d, w, ["tower", "barracks", "smithy", "mill"], "The last quiet week.");
        await season(d, "Autumn");
        await d.say("n", "They came at dusk, with drums, exactly as the Captain had been hoping for thirty years.");
        d.objective("Defend the town — type each raider's word");
        await raid(d, w, 9);
        await d.say("zoravar", guard(d) >= 2 ? "HA! Did you see their faces? They have no faces, but did you SEE them?" : "We held. Just. My liege, I say this with love: WALL.");
        const c = await d.choose([{ word: "mercy", label: "Give the last raider bread and a boat", hint: "He may remember it." }, { word: "chain", label: "Put him to work on the roads", hint: "+25 gold" }], { prompt: "One raider has thrown down his axe." });
        d.flags.mercy = c === 0;
        if (c === 0) { d.change("trust", 10); d.change("grain", -4); await order(d, "Give this man bread and a boat, and tell him which way is home."); } else { d.change("gold", 25); d.change("trust", -8); await order(d, "The prisoner shall repair every stone that he has broken."); }
        sync(d);
        await d.fade(1);
      } }],
    },
    {
      title: "The Hungry Winter", place: "Winter, year 4", blurb: "Snow in a country that has never seen it.",
      scenes: [{ name: "winter", run: async (d) => {
        const w = land(d, { ...ENV.day, sky: ["#6f92b8", "#c4d6e6", "#f2f6fa"], fog: ["#e6eef6", 22, 74] }, true);
        d.music("mystery", 0.35); d.air("wind", 0.7);
        d.change("grain", -20);
        await d.fade(0);
        await d.title("Chapter 3", "The Hungry Winter", undefined, 2.6);
        await d.say("kaveri", "The river froze. I did not know that rivers could do that. We have lost a third of the grain, and it is only December.");
        await turn(d, w, ["home", "well", "mill", "school"], "Before the deep snow.");
        d.objective("Ration the grain — answer Kaveri's questions quickly");
        const Q: [string, string, string, number][] = [["40 sacks, 8 families. Sacks for each family?", "five", "eight", 0], ["We use 3 sacks a day and have 27. Days left?", "nine", "seven", 0], ["4 carts bring 15 sacks each. How many sacks?", "fifty", "sixty", 1]];
        for (const [q, a, b, ok] of Q) { const r = await d.choose([{ word: a, label: NUM[a]! }, { word: b, label: NUM[b]! }], { prompt: q, sec: 14, fallback: 1 - ok }); if (r === ok) { d.change("grain", 8); d.sound("confirm"); } else { d.change("grain", -8); d.sound("error"); d.toast("Wrong count: −8 grain"); } }
        need(d, "grain", "The numbers were wrong, and the snow does not forgive wrong numbers.");
        await d.say("gopi", "My liege. The children have started burning the school benches. To keep warm. They cried while they did it.");
        const c = await d.choose([{ word: "wood", label: "Burn your own throne", hint: "It is only a chair." }, { word: "trade", label: "Buy firewood from Queen Ambika", hint: "−30 gold. She will remember that you asked." }, { word: "endure", label: "Tell them to endure", hint: "Spring is only two months away." }]);
        if (c === 0) { d.flags.throne = true; d.change("trust", 22); d.sound("sizzle"); d.st.emit(V(0.6, 1, 5), "#ff9a3c", 60, { speed: 2, up: 3, g: 1 }); await d.say("n", "The throne burned for two nights. It was, everybody agreed, the most useful that it had ever been."); }
        if (c === 1) { d.change("gold", -30); d.flags.asked = true; d.change("trust", 6); await d.say("ambika", "Firewood? Of course. I do love it when neighbours… need things."); }
        if (c === 2) { d.change("trust", -22); await d.say("kaveri", "I wrote down what you said. I did not enjoy writing it."); need(d, "trust", "One morning, every door in town stayed closed to you."); }
        await order(d, "Until the river runs again, the crown shall eat last.", "The winter order");
        await season(d, "Winter");
        await turn(d, w, ["farm", "school", "market", "tower"], "The ice is cracking.");
        d.sound("bell"); await d.say("n", "On the ninth of March a boy ran through the streets shouting that the river was talking again.");
        sync(d);
        await d.fade(1);
      } }],
    },
    {
      title: "The Queen's Visit", place: "Summer, year 6", blurb: "Smile. Count her soldiers.",
      scenes: [{ name: "queen", run: async (d) => {
        const w = land(d, ENV.day);
        const { st } = d;
        d.music("festive", 0.4); d.air("market", 0.6);
        await d.fade(0);
        await d.title("Chapter 4", "The Queen's Visit", undefined, 2.6);
        await turn(d, w, ["market", "well", "school", "castle"], "Prepare the town.");
        await turn(d, w, ["market", "tower", "barracks", "castle"], "She arrives tomorrow.");
        await season(d, "Summer");
        const q = person(d, "ambika", { body: "mage", skin: "fair", hair: "#3a1a14", cloth: "#d08a1c", cloth2: "#c2203a" }, 0.6, 7.6, Math.PI); q.scale(0.62);
        for (const x of [-0.8, 2]) { const s = dress(st, { body: "knight", skin: "tan", cloth: "#c2203a" } as Outfit, ["1H_Sword", "Rectangle_Shield"]).at(x, 8, Math.PI).scale(0.55); void s; }
        w.king.at(0.6, 5.2, 0);
        await d.until(st.camTo([4, 2.6, 9.6], [0.6, 0.9, 6.4], 1.4));
        await d.say("ambika", "So this is the muddy field. How charming. My map still calls it “nothing”. I will have to buy a new map.");
        await d.say("ambika", "I will be direct. I have nine thousand soldiers and a small harbour. You have a big harbour and a cow. Let us talk.");
        let warm = d.flags.asked ? 1 : 0;
        const T: [string, [string, string, number][]][] = [
          ["“Your people look well fed. Whom did you rob?”", [["winter", "“We robbed the winter. It took us two tries.”", 1], ["nobody", "“Unlike some, nobody.”", -1]]],
          ["“I hear that you burn furniture and educate farmers.”", [["both", "“Both kept us warm.”", 1], ["rumour", "“You should not listen to rumours.”", 0]]],
          ["“And if I simply took the harbour?”", [["fight", "“Then you would own a harbour full of people who can spell your name.”", 1], ["please", "“Please do not.”", -1]]],
        ];
        for (const [prompt, o] of T) { const r = await d.choose(o.map(([word, label]) => ({ word, label })), { prompt }); warm += o[r]![2]; d.sound(o[r]![2] > 0 ? "confirm" : "error"); }
        const c = await d.choose([{ word: "treaty", label: "Offer a treaty: the harbour is shared", hint: warm >= 2 ? "She is almost smiling." : "She is not smiling." }, { word: "refuse", label: "Refuse, politely and completely", hint: "Captain Zoravar is holding his breath." }]);
        d.flags.ambika = c === 0 && warm >= 1 ? "ally" : "rival";
        if (c === 0) { await order(d, "Two crowns, one harbour, and not one sword between them.", "The treaty"); if (warm >= 1) { void q.play("Cheer"); d.change("gold", 40); await d.say("ambika", "Hm! Written by your own hand, and spelled correctly. I shall sign, before I start to like you."); } else { await d.say("ambika", "Pretty words. I will think about them, on the way back to my nine thousand soldiers."); } }
        else { await order(d, "The harbour belongs to the people who dug it. The answer is no.", "The answer"); await d.say("ambika", "No. Do you know, nobody has said that word to me since I was eleven? How… interesting."); d.change("trust", 12); }
        sync(d);
        await d.fade(1);
      } }],
    },
    {
      title: "The Night of Drums", place: "Monsoon, year 7", blurb: "Everything that you built, on one night.",
      scenes: [{ name: "final", run: async (d) => {
        const w = land(d, { ...ENV.storm, fog: ["#3d4a58", 18, 64] });
        const { st } = d;
        st.weather("rain", 0.9);
        d.music("battle", 0.4); d.air("rain", 0.8); d.air("wind", 0.4);
        await d.fade(0);
        await d.title("Chapter 5", "The Night of Drums", undefined, 2.6);
        await d.say("zoravar", "Not three boats this time. Thirty. The Bone Admiral himself. I have waited for this my whole life, and now I would quite like it to go away.");
        await turn(d, w, ["tower", "barracks", "smithy", "castle"], "One day left.");
        d.objective("Speak to your people");
        await d.phrase("We were nothing on the map. Look around you. Draw this.", { label: "Your speech, in the rain", from: "you" });
        d.sound("roar"); d.sound("horn"); d.change("trust", 5);
        let size = 14;
        if (d.flags.mercy) { size -= 2; await d.say("n", "At the front of the fleet, one boat turned round. The man in it had once been given bread and told which way was home. He took three others with him."); }
        if (d.flags.ambika === "ally") { size -= 4; await d.say("ambika", "I was passing by with nine thousand friends. Do not make it a habit."); }
        if (d.flags.school) { size -= 1; await d.say("kaveri", "The schoolchildren painted eyes on forty fishing boats. From far away, it looks like a navy. Four raiders have gone home already."); }
        d.objective("Hold the harbour");
        await raid(d, w, size, "The Bone Admiral");
        for (let i = 0; i < 5; i++) { st.emit(V((rnd(i) - 0.5) * 12, 6 + i * 0.6, -4), ["#ffcf5c", "#ff5c8a", "#7fd8ff"][i % 3]!, 60, { speed: 6, g: -2, size: 0.5, life: 1.6 }); d.sound("firework"); await d.wait(0.35); }
        await d.say("zoravar", "My liege. I would like to report… that I still think we need a wall.");
        await d.say("kaveri", `${40 + town(d).length * 31} people live here tonight. I counted them myself. Twice. I may have cried on the paper.`);
        const c = await d.choose([{ word: "crown", label: "Keep the crown", hint: "Somebody has to decide things." }, { word: "people", label: "Give the crown to a council", hint: "They all know how to write orders now." }], { prompt: "Year eight begins tomorrow." });
        d.flags.end = c === 0 ? "crown" : "council";
        await order(d, c === 0 ? "I will wear it lightly, and I will put it down whenever you ask." : "From tomorrow, every house in this town shall have one voice and one chair.", "The last order");
        await d.fade(1, 1.2);
      } }],
    },
  ],
  ending: (f) => ({
    title: f.end === "council" ? "One Voice, One Chair" : "The Light Crown",
    text: `${f.end === "council" ? "The council's first meeting lasts nine hours and decides nothing. The second one builds a library." : "You wear the crown for thirty more years, mostly on festivals, and once to frighten a goat."} ${f.ambika === "ally" ? "Queen Ambika visits every summer, and insults everything, and stays for a month." : "Queen Ambika never attacks. She does send, every year, a new map, with your town drawn a little larger."} ${f.throne ? "The throne is never replaced. Visitors are shown the patch of ash, and told the story of the two warm nights." : ""} ${f.law === "share" ? "The granary door still has no lock." : "Gopi's grandson is the richest farmer in the land, and still will not lend you his bullock."}`,
  }),
};
