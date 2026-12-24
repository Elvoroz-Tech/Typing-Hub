import * as THREE from "three";
import { ENV, type Actor } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import { dress, folk } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { person, rnd } from "../sets";

/**
 * Rasoi Royale — a kitchen under pressure. A dish is a list of steps at stations; several dishes run at once and every
 * hot step burns if it is left too long. `smile` is the Maharani's mood; `dadi` and `honest` change the ending.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Station = "board" | "stove" | "oven" | "pot" | "plate" | "shelf";
const AT: Record<Station, [number, number, number]> = { board: [-4.6, 2, -1.6], stove: [0, 2.4, -4.4], oven: [4.6, 2.6, -4.4], pot: [-2.4, 2.4, -4.4], plate: [3.6, 2, -1.2], shelf: [-6.6, 2.6, -4] };
const SOUND: Record<Station, "chop" | "sizzle" | "build" | "bell" | "splash" | "glass"> = { board: "chop", stove: "sizzle", oven: "build", pot: "splash", plate: "bell", shelf: "glass" };
interface Step { at: Station; word: string; heat?: boolean }
interface Dish { name: string; steps: Step[]; model: [("kitchen" | "dungeon"), string] }
const S = (at: Station, word: string, heat = false): Step => ({ at, word, heat });
const DISH: Record<string, Dish> = {
  aloo: { name: "Aloo Jeera", model: ["kitchen", "food_dinner"], steps: [S("shelf", "potato"), S("board", "peel"), S("board", "cube"), S("stove", "cumin", true), S("stove", "toss", true), S("plate", "serve")] },
  dal: { name: "Dal Tadka", model: ["kitchen", "food_stew"], steps: [S("shelf", "lentils"), S("pot", "rinse"), S("pot", "boil", true), S("stove", "garlic", true), S("pot", "temper"), S("plate", "ladle")] },
  naan: { name: "Butter Naan", model: ["kitchen", "food_ingredient_bun"], steps: [S("board", "flour"), S("board", "knead"), S("board", "stretch"), S("oven", "tandoor", true), S("plate", "butter")] },
  paneer: { name: "Paneer Makhani", model: ["kitchen", "pot_A_stew"], steps: [S("shelf", "paneer"), S("board", "slice"), S("stove", "tomato", true), S("stove", "simmer", true), S("pot", "cream"), S("plate", "garnish")] },
  biryani: { name: "Dum Biryani", model: ["kitchen", "pot_B_stew"], steps: [S("shelf", "saffron"), S("pot", "soak"), S("stove", "onions", true), S("pot", "layer"), S("oven", "seal", true), S("oven", "steam", true), S("plate", "unveil")] },
  kheer: { name: "Kesar Kheer", model: ["kitchen", "bowl"], steps: [S("shelf", "milk"), S("pot", "stir", true), S("pot", "rice"), S("pot", "thicken", true), S("board", "almonds"), S("plate", "chill")] },
  samosa: { name: "Samosa", model: ["kitchen", "food_burger"], steps: [S("board", "dough"), S("board", "fold"), S("board", "pinch"), S("stove", "fry", true), S("plate", "stack")] },
  thali: { name: "Raj Thali", model: ["dungeon", "plate_food_A"], steps: [S("shelf", "brass"), S("pot", "raita"), S("stove", "poori", true), S("board", "pickle"), S("oven", "papad", true), S("plate", "arrange"), S("plate", "present")] },
};
interface Kitchen { meher: Actor; smoke: (s: Station, bad?: boolean) => void }
const MEHER: Outfit = { body: "mage", skin: "wheat", hair: "#1c1310", cloth: "#e8e4da", cloth2: "#e4572e", hide: ["Mage_Hat", "Mage_Cape"] };
const DADI: Outfit = { body: "mage", skin: "tan", hair: "#efece6", cloth: "#8a3a6a", cloth2: "#ffe2b0", hide: ["Mage_Hat", "Mage_Cape"] };
const BHAIRAV: Outfit = { body: "barbarian", skin: "wheat", hair: "#1c1310", cloth: "#f4f1ea", cloth2: "#d9a520", hide: ["Barbarian_Hat", "Barbarian_Cape"] };

function kitchen(d: Director, royal = false): Kitchen {
  const { st } = d;
  st.env(ENV.kitchen);
  for (let x = -3; x <= 3; x++) for (let z = -2; z <= 1; z++) st.prop(royal ? "dungeon" : "kitchen", royal ? "floor_tile_large" : "floor_kitchen", x * 4, z * 4, { y: royal ? 0 : -0.5, shadow: false });
  for (let x = -3; x <= 3; x++) st.prop("kitchen", ["wall_window_open", "wall", "wall_decorated", "wall_orderwindow_decorated", "wall", "wall_window_open", "wall"][x + 3]!, x * 4, -6.6);
  st.prop("kitchen", "stove_multi_decorated", 0, -5); st.prop("kitchen", "extractorhood", 0, -5.4, { y: 3 });
  st.prop("kitchen", "stove_single", -2.4, -5); st.prop("kitchen", "pot_large", -2.4, -4.9, { y: 1.2, s: 0.75 });
  st.prop("kitchen", "oven", 4.6, -5); st.prop("kitchen", "kitchencounter_sink", 2.3, -5); st.prop("kitchen", "fridge_A_decorated", 7.4, -5);
  st.prop("kitchen", "shelf_papertowel_decorated", -6.6, -6.1, { y: 2.6 }); st.prop("kitchen", "kitchencounter_straight_A", -4.6, -5); st.prop("kitchen", "kitchencounter_straight_B", -6.6, -5); st.prop("kitchen", "crate_tomatoes", -6.6, -4.8, { y: 1, s: 0.6 });
  st.prop("kitchen", "kitchentable_A_large", -4.6, -1.8); st.prop("kitchen", "cuttingboard", -4.6, -1.7, { y: 1 }); st.prop("kitchen", "knife", -3.6, -1.6, { y: 1.05, ry: 1 }); st.prop("kitchen", "food_ingredient_onion", -5.6, -1.9, { y: 1, s: 0.7 });
  st.prop("kitchen", "kitchentable_B", 3.6, -1.4); st.prop("kitchen", "plate", 3.6, -1.4, { y: 1.02 }); st.prop("kitchen", "kitchentable_B", 5.6, -1.4); st.prop("kitchen", "dishrack_plates", 5.7, -1.4, { y: 1, s: 0.8 });
  st.prop("kitchen", "crate_potatoes", -8.4, -1, { s: 0.8, ry: 0.3 }); st.prop("kitchen", "crate_onions", -8.6, 1.2, { s: 0.8, ry: -0.2 }); st.prop("kitchen", "crate_carrots", 8.6, -1, { s: 0.8 });
  if (royal) for (const x of [-9.6, 9.6]) { st.prop("dungeon", "pillar_decorated", x, -5.6); st.prop("dungeon", "banner_shield_yellow", x * 0.82, -6, { y: 0.8 }); }
  st.lamp(0, 1.5, -3.9, "#ff9a4a", 16, { flicker: 0.6, glow: 1 }); st.lamp(4.6, 1.2, -3.6, "#ff7a2c", 16, { flicker: 0.5, glow: 1.2 }); st.lamp(-4.6, 4.8, 0, "#ffe6bd", 24, { glow: 0.4 });
  d.air("kitchen", 0.9);
  st.setCam([0.4, 6.4, 9.6], [0, 1.3, -2.6], 42);
  const smoke = (s: Station, bad = false) => st.emit(V(AT[s][0], AT[s][1] - 0.7, AT[s][2]), bad ? "#4a403a" : "#e8dccb", bad ? 26 : 8, { speed: bad ? 1.6 : 0.7, up: 1.8, g: 0.6, size: 0.7, life: 1.4, grow: 1.6 });
  return { meher: person(d, "meher", MEHER, 0, -0.6, Math.PI), smoke };
}
/** Cook several dishes at once. Each dish shows only its next step; hot steps have a timer. Returns average quality 0..100. */
async function cook(d: Director, k: Kitchen, orders: string[], o: { together?: number; rush?: number } = {}): Promise<number> {
  const marks: number[] = [];
  const queue = [...orders];
  let served = 0;
  const show = () => d.objective(`Cooking: ${served}/${orders.length} dishes`);
  show();
  const chef = async () => {
    for (;;) {
      const id = queue.shift();
      if (!id) return;
      const dish = DISH[id]!;
      let q = 100;
      d.toast(`Order: ${dish.name}`); d.sound("bell");
      for (const [i, s] of dish.steps.entries()) {
        const [x, y, z] = AT[s.at];
        const lift = [...d.targets].filter((t) => t.kind === "world").length * 0.05;
        const word = d.targets.some((t) => t.word[0] === s.word[0]) ? d.word(4, 7) : s.word;
        const ok = await d.tag(() => V(x + (i % 2) * 0.3, y + lift, z), word, { sec: s.heat ? 7.5 / (o.rush ?? 1) : 16 / (o.rush ?? 1), color: s.heat ? "#ffb08a" : "#ffe9c0", danger: s.heat ? 6 : 2, onKey: (good) => { if (!good) q -= 2; } });
        k.meher.stop();
        void d.until(k.meher.walkTo(x, z + (z < -3 ? 1.7 : 1.5), { run: true, speed: 9 })).then(() => { k.meher.face(x, z); void k.meher.play("Interact", { speed: 1.8 }); }, () => {});
        if (ok) { d.sound(SOUND[s.at]); k.smoke(s.at); }
        else {
          q -= s.heat ? 26 : 12;
          d.sound(s.heat ? "sizzle" : "error"); k.smoke(s.at, true); d.st.shake(0.15);
          d.float(V(x, y, z), s.heat ? "Burnt!" : "Too slow!", "#ff8a7a", 22);
          if (d.change("calm", -Math.round((s.heat ? 12 : 7) * d.k.dmg)) <= 0) d.defeat("Smoke, shouting, and a pan on the floor. The kitchen has come to a stop.");
        }
      }
      served++;
      marks.push(Math.max(0, q));
      const p = d.st.prop(dish.model[0], dish.model[1], 3.6, -1.4, { y: 1.1, s: 0.9 });
      d.st.emit(V(3.6, 1.8, -1.4), "#ffe08a", 26, { speed: 2.4, up: 1.6 });
      d.float(V(3.6, 2.6, -1.4), q >= 90 ? "Perfect!" : q >= 65 ? "Good" : "Edible", q >= 90 ? "#9fffb0" : "#ffe08a", 24);
      d.change("calm", q >= 90 ? 8 : 3);
      show();
      const x = p.position.x; let t = 0; const off = d.st.onTick((dt) => { t += dt; p.position.x = x + t * t * 5; if (t > 1.6) { p.removeFromParent(); off(); } });
    }
  };
  await Promise.all(Array.from({ length: Math.min(o.together ?? 2, orders.length) }, chef));
  d.objective("");
  return Math.round(marks.reduce((a, b) => a + b, 0) / marks.length);
}
function court(d: Director, who: string[] = []) {
  const { st } = d;
  st.env({ ...ENV.festive, hemi: { sky: "#ffcfe8", ground: "#8a5a40", power: 1.25 } });
  for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) st.prop("dungeon", "floor_tile_large", x * 4, z * 4 - 2, { shadow: false });
  for (let x = -3; x <= 3; x++) st.prop("dungeon", Math.abs(x) % 2 ? "wall_arched" : "wall", x * 4, -9);
  for (const x of [-10, -6, 6, 10]) st.prop("dungeon", "pillar_decorated", x, -7.4);
  for (const x of [-8, 0, 8]) st.prop("dungeon", "banner_patternA_red", x, -8.3, { y: 0.4 });
  st.prop("dungeon", "table_long_decorated_A", 0, -3, { ry: Math.PI / 2, s: 1.3 });
  for (let i = 0; i < 20; i++) { const b = st.sprite(["#ffd36b", "#ff8ad0", "#8ad8ff"][i % 3]!, 0.8, 0.9); b.position.set(-11 + i * 1.15, 5 - Math.sin((i / 19) * Math.PI * 3) ** 2 * 0.6, -6.6); st.world.add(b); }
  st.lamp(-5, 4, -4, "#ffc48f", 26, { glow: 1.2 }); st.lamp(5, 4, -4, "#ffc48f", 26, { glow: 1.2 });
  const r = person(d, "rani", { body: "knight", skin: "fair", hair: "#1c1310", cloth: "#b01f4a", cloth2: "#f2c14e", hide: ["Knight_Helmet"] }, 0, -5.4, 0); r.idle("Idle");
  for (let i = 0; i < 6; i++) dress(st, folk(i + 90)).at(-7.5 + i * 3 + (i > 2 ? 1.4 : -1), -6.2 - (i % 2) * 0.5, 0).idle("Idle", 0, 0.8 + rnd(i) * 0.4);
  void who;
  d.air("market", 0.4);
  st.setCam([4.6, 3.6, 5.4], [0, 1.7, -4.2], 42);
  return r;
}
const smile = (d: Director, q: number) => { const s = Number(d.flags.smile ?? 0) + (q >= 88 ? 2 : q >= 65 ? 1 : 0); d.flags.smile = s; return s; };
const verdict = (q: number) => (q >= 88 ? "…More. Bring me more of that." : q >= 65 ? "It is good. I have forgotten how to say that nicely, but it is good." : "I have eaten worse. I was in a siege at the time.");

export const story: StoryDef = {
  slug: "rasoi-royale",
  accent: "#ff8a5c",
  kits: ["kitchen", "dungeon"],
  chars: ["mage", "barbarian", "knight", "rogue"],
  cast: { meher: { name: "Meher", color: "#ffb08a" }, dadi: { name: "Dadi", color: "#e8b8e0" }, bhairav: { name: "Chef Bhairav", color: "#ffd84d" }, rani: { name: "Maharani Sahiba", color: "#ff8fb0" }, chef: { name: "Old Head Chef", color: "#cfd3dc" }, n: { name: "Narrator", color: "#d9d4c4" } },
  words: ["spice", "whisk", "grind", "season", "taste", "drain", "sprinkle", "grate", "marinate", "roast", "mince", "strain", "plate", "drizzle", "crush", "blend"],
  howto: "Every dish shows its next step above the right place in the kitchen. Type it to do it. Orange words are on the fire and burn first. Clean typing makes the dish taste better.",
  setup: (d) => { if (!d.ui.meters.some((m) => m.id === "calm")) d.meter("calm", { label: "Calm", value: 100, max: 100, color: "#7fd8c0", low: 30 }); },
  chapters: [
    {
      title: "The Dishwasher", place: "Palace kitchen", blurb: "The head chef has left. The feast is in one hour.",
      scenes: [{ name: "first", run: async (d) => {
        const k = kitchen(d);
        const { st } = d;
        const c = person(d, "chef", { body: "barbarian", skin: "fair", hair: "#d8d4cc", cloth: "#f4f1ea", hide: ["Barbarian_Hat", "Barbarian_Cape"] }, 2.6, -2.4, -0.6);
        st.setCam([5, 3, 5.4], [1, 1.5, -2.4]);
        d.music("kitchen", 0.35);
        await d.fade(0, 0.4);
        await d.title("Rasoi Royale", "The Royal Kitchen", "Chapter 1 — The Dishwasher", 3.4);
        void c.play("Taunt");
        await d.say("chef", "Eleven years! Eleven years she sends back my soup with one word on a card: “Sad.” I am finished. I am going to open a shop that sells only toast!");
        d.sound("door"); await d.until(c.walkTo(9, 3, { run: true })); c.remove();
        await d.say("n", "In the silence, a tap was dripping. Beside it stood Meher, who had washed the plates in this kitchen since she was twelve, and knew exactly what had been left on every one.");
        const p = person(d, "dadi", DADI, -2, 0.2, 0.7);
        await d.say("dadi", "Well? Do not look at the door. The door cannot cook.");
        await d.say("meher", "Dadi, I wash the pots! I have never cooked for anybody except you and the cat.");
        await d.say("dadi", "And the cat is very fat. Tie your hair. Listen with your nose. We start with potatoes.");
        await d.until(st.camTo([0.4, 6.4, 9.6], [0, 1.3, -2.6], 1.2));
        await d.until(p.walkTo(-7.4, 1.8));
        await cook(d, k, ["aloo"], { together: 1, rush: 0.7 });
        await d.say("dadi", "There! You see? Peel, cube, cumin, toss. It is only a sentence that you can eat. Now two at once.");
        const q = await cook(d, k, ["dal", "naan", "aloo"], { together: 2, rush: 0.85 });
        d.flags.q1 = q;
        await d.fade(1); st.clear(); d.sfx.stopAmbience();
        const r = court(d);
        const m = person(d, "meher", MEHER, 1.6, -0.2, Math.PI);
        d.music("festive", 0.25);
        await d.fade(0);
        await d.say("rani", "This is not my chef's food. My chef's food tastes like a man who wants to be somewhere else. Who made this?");
        await d.say("meher", "I… wash the plates, Your Highness.");
        void r.play("Interact"); smile(d, q);
        await d.say("rani", verdict(q));
        await d.say("rani", "Come back tomorrow. Bring the hands with you. And wash the plates as well: nobody else gets them properly clean.");
        void m.play("Cheer"); d.sound("win");
        await d.fade(1);
      } }],
    },
    {
      title: "Forty Guests", place: "The monsoon banquet", blurb: "Three pans, two hands.",
      scenes: [{ name: "banquet", run: async (d) => {
        const k = kitchen(d);
        const { st } = d;
        person(d, "dadi", DADI, -7.4, 1.8, 1);
        d.music("kitchen", 0.55); d.air("rain", 0.4);
        await d.fade(0);
        await d.title("Chapter 2", "Forty Guests", undefined, 2.4);
        await d.say("dadi", "Forty guests, three pans and rain in the chimney. When everything shouts at you, answer the hottest one first.");
        const q1 = await cook(d, k, ["samosa", "dal", "paneer", "naan"], { together: 2 });
        d.sound("thunder"); st.shake(0.4);
        await d.say("n", "The lamps went out. Somebody screamed. In the dark, Dadi's voice said: “Good. Now you will finally use your nose.”");
        st.env({ ...ENV.kitchen, hemi: { sky: "#5a6aa0", ground: "#4a3024", power: 0.75 }, sun: { color: "#8fa8ff", power: 0.7, from: [5, 12, 9] } });
        const q2 = await cook(d, k, ["kheer", "paneer", "samosa", "aloo", "naan"], { together: 3, rush: 0.95 });
        const q = Math.round((q1 + q2) / 2);
        const c = await d.choose([{ word: "honest", label: "Tell the Maharani that the kheer was Dadi's recipe", hint: "Half the praise. All of the truth." }, { word: "silent", label: "Smile, and say thank you", hint: "Dadi will understand. Probably." }], { prompt: "The guests are clapping. “Whose kheer is this?”" });
        d.flags.honest = c === 0;
        if (c === 0) { await d.say("rani", "The old woman in the corner? Bring her a chair. No, a better chair. That one. Mine."); d.flags.dadi = true; }
        else await d.say("dadi", "Hm? Oh, no, no, child, I did not mind. I have a bit of smoke in my eye.");
        smile(d, q);
        await d.say("rani", verdict(q));
        await d.fade(1);
      } }],
    },
    {
      title: "Golden Knives", place: "The night market", blurb: "Chef Bhairav never loses. Ask him.",
      scenes: [{ name: "rival", run: async (d) => {
        const { st } = d;
        const k = kitchen(d, true);
        const b = person(d, "bhairav", BHAIRAV, 2.2, 0.8, -1);
        st.setCam([4.6, 3, 6], [0.8, 1.5, 0]);
        k.meher.at(-0.6, 0.8, 1.2);
        d.music("festive", 0.35);
        await d.fade(0);
        await d.title("Chapter 3", "Golden Knives", undefined, 2.4);
        void b.play("Taunt");
        await d.say("bhairav", "So this is the girl from the sink. Charming. I have cooked for nine kings. Two of them wept. One of them proposed.");
        await d.say("meher", "I have cooked for one Maharani. She asked for more.");
        await d.say("bhairav", "The Maharani's Final is on Sunday. Tonight, a friendly duel. Same dish, same minute. The loser washes up. Oh! But you like that.");
        await d.until(st.camTo([0.4, 6.4, 9.6], [0, 1.3, -2.6], 1.1));
        d.meter("rival", { label: "Bhairav", value: 0, max: 100, color: "#ffd84d" });
        d.objective("Finish before Bhairav does");
        const run = st.onTick((dt) => { if (d.targets.length) d.change("rival", (dt * 1.28) / d.k.time); });
        b.at(6.6, 1.6, Math.PI); b.idle("Interact");
        const q = await cook(d, k, ["biryani", "naan", "paneer"], { together: 2, rush: 1.05 });
        run();
        const won = d.get("rival") < 100;
        d.ui.meters = d.ui.meters.filter((m) => m.id !== "rival");
        d.flags.duel = won;
        await d.say("bhairav", won ? "You… finished. First. With the lid on. Did you even taste it? You did. I saw you. You tasted it with your eyes closed." : "A close thing! Closer than… well. Closer than anyone has been in some time. I do not enjoy that feeling.");
        await d.say("n", "Later, taking out the peelings, Meher saw Chef Bhairav sitting alone on an upturned crate, eating plain rice with his fingers.");
        const c = await d.choose([{ word: "sit", label: "Sit down next to him", hint: "Bring the pickle." }, { word: "walk", label: "Walk past quietly", hint: "He would hate to be seen." }]);
        d.flags.friend = c === 0;
        if (c === 0) await d.say("bhairav", "My mother made it like this. Rice, salt, a little ghee. Nine kings, and I never once dared to serve it. They would have laughed.");
        smile(d, q);
        await d.fade(1);
      } }],
    },
    {
      title: "The Maharani's Final", place: "The durbar hall", blurb: "Make her smile.",
      scenes: [{ name: "final", run: async (d) => {
        const { st } = d;
        const k = kitchen(d, true);
        person(d, "dadi", DADI, -7.4, 1.8, 1);
        d.music("battle", 0.6);
        await d.fade(0);
        await d.title("Chapter 4", "The Maharani's Final", undefined, 2.4);
        await d.say("rani", "Three courses. No second chances. I have not smiled since the monsoon my daughter left for school. Surprise me.");
        const a = await cook(d, k, ["samosa", "naan", "dal"], { together: 2, rush: 1.05 });
        await d.say("dadi", "First course is out. Drink some water. Not that water, that is vinegar.");
        const b = await cook(d, k, ["biryani", "paneer", "naan", "aloo"], { together: 3, rush: 1 });
        d.sound("glass");
        await d.say("n", "One course to go. Meher opened the last jar, and the saffron was gone. The whole tin. On the shelf lay one golden knife.");
        if (d.flags.friend) await d.say("bhairav", "It was my assistant, not me. I sent him home. Take mine. Take all of it. I want to lose to the real thing.");
        else await d.say("meher", "Fine. Then we do it without saffron. What did she eat before she was a Maharani?");
        const c = await d.choose([{ word: "thali", label: "The grandest thali in the kingdom", hint: "Seven steps. No room for mistakes." }, { word: "rice", label: "Rice, salt, ghee, and milk with sugar", hint: "The food you are given when you are small." }], { prompt: "The last course." });
        d.flags.last = c === 0 ? "thali" : "rice";
        const e = c === 0 ? await cook(d, k, ["thali", "kheer"], { together: 2, rush: 1.1 }) : await cook(d, k, ["kheer", "aloo"], { together: 1, rush: 0.95 });
        await d.phrase("Your Highness, this is what my grandmother made when I missed my mother.", { label: "The card beside the plate", from: "meher" });
        const q = Math.round((a + b + e) / 3);
        const s = smile(d, q) + (c === 1 ? 2 : 0) + (d.flags.dadi ? 1 : 0);
        d.flags.won = s >= 5;
        await d.fade(1); st.clear(); d.sfx.stopAmbience();
        const r = court(d);
        const m = person(d, "meher", MEHER, 1.8, -0.4, Math.PI); person(d, "dadi", DADI, 3, 0, Math.PI + 0.3);
        const bh = person(d, "bhairav", BHAIRAV, -2.2, -0.4, Math.PI - 0.3);
        d.music("mystery", 0.2);
        await d.fade(0);
        await d.say("n", "She ate one spoonful. Then she put the spoon down, very carefully, as if it might break.");
        await d.until(st.camTo([1.6, 2.6, -1.2], [0, 1.8, -5.4], 2.2));
        await d.wait(0.8);
        if (d.flags.won) { d.music("festive", 0.8); void r.play("Cheer"); d.sound("win"); for (let i = 0; i < 4; i++) { st.emit(V(-4 + i * 2.6, 5, -5), ["#ffcf5c", "#ff5c8a", "#7fd8ff", "#7ddc7a"][i]!, 50, { speed: 5, g: -3, size: 0.4, life: 1.6 }); } await d.say("rani", "Oh. Oh, there you are. I have been looking for this taste for thirty years."); await d.say("n", "And the Maharani of Chandrapur smiled, with her whole face, in front of everyone, and did not hide it."); }
        else { await d.say("rani", "It is beautiful work. Truly. It is almost… hm. Come back next year, girl from the sink. I would like to find out what it almost is."); }
        void m.play("Cheer"); void bh.play("Cheer");
        await d.fade(1, 1.2);
      } }],
    },
  ],
  ending: (f) => ({
    title: f.won ? "The Smile" : "Almost",
    text: `${f.won ? "Meher becomes head chef on Monday. On Tuesday the Maharani comes down to the kitchen in slippers, and asks to be taught how to peel a potato." : "Meher does not win, and does not mind. The Maharani's plate came back empty, and Meher is the only person in the palace who knows what that means."} ${f.honest ? "The menu says, in gold letters: recipes by Dadi." : "One day the menu changes. Under the kheer, in small letters, it says: Dadi's. Meher had asked for it herself."} ${f.friend ? "Chef Bhairav opens a very small restaurant that serves rice, salt and ghee. Kings wait in line." : "Chef Bhairav leaves for a tenth king, and practises on the way."}`,
  }),
};
