import * as THREE from "three";
import { ENV, type Actor } from "../../core3d/stage";
import type { Outfit } from "../../core3d/looks";
import type { Director, StoryDef } from "../engine";
import { bones, clutter, hall, person, wave } from "../sets";

/**
 * Akshar Quest: The Stolen Syllables — a dungeon adventure in five chapters.
 * Flags: `chhaya` (trusted / jailed), `mercy` (spared a guard), `lamp` (took the lamp), `crown` (final choice).
 */
const VEERA: Outfit = { body: "knight", skin: "wheat", hair: "#241812", cloth: "#c8322b", hide: ["Knight_Helmet"] };
const GURU: Outfit = { body: "mage", skin: "tan", hair: "#efece6", cloth: "#e0952b", cloth2: "#fff3d6", hide: ["Mage_Hat"] };
const CHHAYA: Outfit = { body: "rogue-hooded", skin: "wheat", cloth: "#4b3b7a", cloth2: "#22203a" };
const GEAR = ["1H_Sword", "Badge_Shield"];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const veera = (d: Director, x: number, z: number, ry = Math.PI) => person(d, "veera", VEERA, x, z, ry, GEAR);
const cryptEnv = (d: Director, tint = "#0d0d18") => { d.st.env({ ...ENV.dungeon, fog: [tint, 11, 38] }); d.st.weather("embers", 0.5); };
/** Walk down a corridor with the camera behind the hero. */
async function walk(d: Director, h: Actor, z: number, x = 0) {
  d.st.follow = { target: () => h.root.position, offset: V(2.2, 3.7, 6.8), look: V(0, 1.5, -2.5), stiff: 3 };
  await d.until(h.walkTo(x, z, { run: true, speed: 5 }));
}
async function fightCam(d: Director, h: Actor, back = 7.4) {
  const p = h.root.position;
  h.root.rotation.y = Math.PI;
  await d.until(d.st.camTo([p.x + 1.6, 4.8, p.z + back], [p.x, 1.3, p.z - 4.6], 0.9));
}
/** Open something by typing a word on it. */
async function open(d: Director, name: string, x: number, z: number, word: string, y = 1.6) { const o = d.st.prop("dungeon", name, x, z); await d.tag([x, y, z], word); d.sound("chest"); d.st.emit(V(x, 1, z), "#ffd86b", 40, { speed: 3, up: 2.5 }); return o; }

export const story: StoryDef = {
  slug: "akshar-quest",
  accent: "#ffb84d",
  kits: ["dungeon", "arms"],
  chars: ["knight", "mage", "rogue-hooded", "skeleton-minion", "skeleton-warrior", "skeleton-rogue", "skeleton-mage"],
  cast: {
    veera: { name: "Veera", color: "#ff9d8a" }, guru: { name: "Guru Bhasha", color: "#ffcf7a" }, chhaya: { name: "Chhaya", color: "#b9a4ff" },
    king: { name: "The Hush King", color: "#8fe3ff" }, bell: { name: "Narrator", color: "#d9d4c4" }, guard: { name: "Bone Guard", color: "#cfd6c4" },
  },
  words: ["sword", "shield", "torch", "stone", "crypt", "bones", "silent", "letter", "scroll", "vowel", "echo", "chain", "ghost", "strike", "brave", "rune", "ink", "oath", "vault", "whisper", "shadow", "crown", "tomb", "hollow", "ember", "sorrow", "guard", "legend", "kingdom", "syllable"],
  howto: "Type the word above an enemy to strike it. Type a choice's word (or press its number) to decide. Esc lets go of a word. Your choices change who stands beside you at the end.",
  setup: (d) => { if (!d.ui.meters.some((m) => m.id === "hp")) d.meter("hp", { label: "Health", value: 100, max: 100, color: "#ff5c74", low: 30 }); },
  chapters: [
    {
      title: "The Silent Bell", place: "Akshargarh library", blurb: "Words are vanishing from every book.",
      scenes: [
        { name: "library", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.dungeon, sky: ["#0c0a16", "#1a1430", "#2c2148"], hemi: { sky: "#8a7cc0", ground: "#5a3a28", power: 1.35 }, fog: ["#171226", 14, 44] });
          hall(st, { len: 20, w: 4, shelves: true, end: "gate", floor: "floor_wood_large_dark", seed: 4 });
          clutter(st, [["table_long_decorated_A", -4.6, -3, 0], ["table_medium_decorated_A", 4.8, -1.5, 0.3], ["chair", -3, -3, -1.5], ["candle_triple", 5.6, -6, 0], ["candle_triple", -6, -8, 0], ["stool", 3.2, -2, 0], ["shelves", 6.6, -9, -1.5], ["trunk_large_A", -6.4, 0.5, 1.2]]);
          st.weather("embers", 0.4);
          const g = person(d, "guru", GURU, 0.8, -6, 0, ["Spellbook_open"]);
          const v = veera(d, 0, 6);
          st.setCam([7, 6.5, 9], [0, 1.4, -5], 42);
          d.music("mystery", 0.25);
          d.air("fire", 0.4);
          void st.camTo([3.6, 3.4, 3.2], [0.4, 1.5, -4], 5);
          await d.fade(0, 0.4);
          await d.title("Akshar Quest", "The Stolen Syllables", "Chapter 1 — The Silent Bell", 3.4);
          d.ui.bars = true;
          await d.say("bell", "In the kingdom of Akshargarh, the morning bell rang without a sound. By noon, half the words in the library were gone.");
          await d.until(v.walkTo(-0.7, -3.6));
          await d.say("guru", "Veera! Thank the stars. Look at this page. Yesterday it was a love poem. Today it is only commas.");
          await d.say("veera", "My little brother woke up and could not say his own name, Guruji. Who steals a name?");
          void g.play("Interact");
          await d.say("guru", "The Hush King. He ruled here three hundred years ago and hated noise so much that he ordered silence. The people laughed at him. He never forgave them.");
          await d.say("guru", "He is under this very floor, and he is waking up. The gate opens only for someone who can still write the Oath of Letters. My hands shake. Yours do not.");
          d.ui.bars = false;
          d.objective("Write the Oath of Letters");
          await d.phrase("I will carry every letter home, and I will not be silent.", { label: "The Oath of Letters", from: "guru" });
          d.sound("door"); st.shake(0.35, 0.8);
          st.emit(V(0, 1.5, -13), "#ffcf7a", 60, { speed: 4 });
          await d.say("veera", "The gate is opening. If I am not back by the next bell…");
          await d.say("guru", "Then nobody will be able to ask where you are. So come back.");
          await walk(d, v, -12.5);
          await d.fade(1);
        } },
        { name: "stairs", run: async (d) => {
          const { st } = d;
          cryptEnv(d);
          hall(st, { len: 40, rubble: true, end: "door", seed: 9 });
          clutter(st, [["barrel_large", -4.6, 1, 0], ["barrel_small_stack", 4.6, -3, 0.4], ["crates_stacked", 4.4, -12, 0.2], ["rubble_half", -4.4, -18, 0.6], ["box_stacked", 4.2, -23, 0], ["coin_stack_small", -4, -26, 0]]);
          const v = veera(d, 0, 4);
          st.setCam([2.2, 3.8, 11], [0, 1.4, 0]);
          d.music("adventure", 0.35); d.air("wind", 0.4);
          await d.fade(0);
          d.objective("Go down into the crypt");
          await walk(d, v, -6);
          await d.say("veera", "Bones on the floor. Old ones. They're… rattling?");
          await fightCam(d, v);
          d.objective("Type the word above each skeleton to strike it");
          d.sound("bones"); d.music("battle", 0.7);
          await d.battle({ hero: v, goal: [v.root.position.x, v.root.position.z], foes: [bones("minion", [-1.5, -17], { speed: 0.8 }), bones("minion", [1.8, -19], { delay: 3, speed: 0.9 }), bones("minion", [0, -20], { delay: 6 })] });
          void v.play("Cheer");
          await d.say("veera", "They fall when I spell their names. That is… actually rather satisfying.");
          d.music("adventure", 0.4);
          d.objective("Search the corridor");
          await walk(d, v, -20);
          const c = await d.choose([{ word: "chest", label: "Open the old chest", hint: "It may be useful. It may bite." }, { word: "listen", label: "Listen at the door", hint: "Know what is waiting." }], { prompt: "A chest on the left. A door ahead. Something breathes behind it." });
          if (c === 0) {
            v.face(-3.6, -22);
            await open(d, "chest_gold", -3.6, -22, "unlock");
            d.item("Lamp of Vowels"); d.flags.lamp = true;
            await d.say("veera", "A lamp that burns with a, e, i, o and u. Warm. It pushes the dark away.");
          } else {
            d.flags.listened = true;
            await d.say("veera", "Four of them. Two are heavy; I can hear the axes drag. I will let them come to me.");
            d.meter("hp", { max: 120, value: 120 });
            d.toast("Prepared: +20 health");
          }
          await walk(d, v, -26);
          await fightCam(d, v);
          d.music("battle", 0.8);
          await d.battle({ hero: v, goal: [v.root.position.x, v.root.position.z], foes: wave(["minion", "rogue", "warrior", "warrior"], -36, { gap: 2.6 }) });
          await d.say("bell", "On the last skeleton's belt Veera finds a small brass tag. It says: PROPERTY OF THE KING'S QUIET GUARD.");
          await d.fade(1);
        } },
      ],
    },
    {
      title: "The Girl With No Shadow", place: "The spike galleries", blurb: "A thief offers help. Should you take it?",
      scenes: [
        { name: "spikes", run: async (d) => {
          const { st } = d;
          cryptEnv(d, "#101020");
          hall(st, { len: 44, end: "door", seed: 21, lampColor: "#8fb4ff" });
          const v = veera(d, 0, 5);
          st.setCam([2.2, 4, 12], [0, 1.4, 0]);
          d.music("mystery", 0.4); d.air("wind", 0.5);
          const traps = [-4, -13, -22].map((z) => ({ z, o: st.prop("dungeon", "floor_tile_big_spikes", 0, z, { y: 0.02 }) }));
          await d.fade(0);
          await d.title("Chapter 2", "The Girl With No Shadow", undefined, 2.6);
          d.objective("Cross the spike floors — type before they rise");
          let first = true;
          for (const t of traps) {
            const kids = t.o.children[0] ? t.o.children[0].children : [];
            let up = 0;
            const off = st.onTick((dt) => { up += dt; const k = Math.max(0, Math.sin(up * 2.4)); for (const c of kids) c.position.y = -1.9 + k * 1.9; });
            await walk(d, v, t.z + 4.6);
            if (first) { await d.say("veera", "Spikes. There is a rhythm to it… and a word scratched into the wall for each step."); first = false; }
            for (const [i, len] of [[0, 5], [1, 7]] as const) {
              const ok = await d.tag([i ? 2.4 : -2.4, 2.4, t.z + 1.6 - i * 2.6], d.word(len, len + 2), { sec: 6.5 - i * 0.8, color: "#8fe3ff", danger: 3 });
              if (ok) { d.sound("jump"); void v.play("Jump_Full_Short", { speed: 1.5 }); }
              else { void v.play("Hit_B"); d.hurt(16, "The spikes were faster."); }
            }
            off();
            for (const c of kids) c.position.y = -1.9;
            await walk(d, v, t.z - 3.4);
          }
          const c = person(d, "chhaya", CHHAYA, 0.6, -33, 0, ["Knife"]);
          d.sound("whoosh");
          st.emit(V(0.6, 1, -33), "#b9a4ff", 40, { speed: 3 });
          await d.until(st.camTo([3.6, 2.8, -24.4], [0.3, 1.5, -31], 1.2));
          d.ui.bars = true;
          await d.say("chhaya", "Nine errors. No, eight. You are noisy, but you are not bad.");
          await d.say("veera", "Who are you, and why do you have no shadow?");
          await d.say("chhaya", "Chhaya. The King took my shadow when I was seven, for laughing in his hall. I steal from him now. It seemed fair.");
          void c.play("Taunt");
          await d.say("chhaya", "I know the way to the archive. I also know there is a reward for bringing him a girl with a sword. So. What do you do with me?");
          d.ui.bars = false;
          const pick = await d.choose([{ word: "trust", label: "Trust her", hint: "Two blades are better than one." }, { word: "bind", label: "Tie her up and go on alone", hint: "A thief is a thief." }]);
          d.flags.chhaya = pick === 0 ? "ally" : "bound";
          if (pick === 0) { void c.play("Cheer"); await d.say("chhaya", "Ha! Nobody has ever said yes. I had a whole escape planned and everything."); }
          else { await d.say("chhaya", "Clever. Cold, but clever. When you hear laughing in the dark, that will be me, untying this."); d.sound("creak"); }
          await d.fade(1);
        } },
        { name: "ambush", run: async (d) => {
          const { st } = d;
          cryptEnv(d);
          hall(st, { len: 28, w: 5, end: "gate", banners: true, seed: 33 });
          clutter(st, [["table_long", -6, -8, 0.4], ["barrel_large", 7.4, -4, 0], ["box_large", 7, -9, 0.6], ["column", -4, -14, 0], ["column", 4, -14, 0], ["trunk_medium_A", -7.4, -14, 1]]);
          const v = veera(d, 0, 3);
          const ally = d.flags.chhaya === "ally" ? person(d, "chhaya", CHHAYA, 1.9, 4, Math.PI, ["Knife", "Knife_Offhand"]) : null;
          st.setCam([1.4, 5, 11], [0, 1.4, -3]);
          d.music("battle", 0.6);
          await d.fade(0);
          d.objective(ally ? "Hold the hall together" : "Hold the hall alone");
          await d.say(ally ? "chhaya" : "veera", ally ? "The Quiet Guard. They hate one thing more than noise: two people talking. Keep talking." : "Footsteps on every side. I could use a second pair of hands about now.");
          await fightCam(d, v, 8.6);
          const foes = wave(["minion", "rogue", "minion", "warrior", "rogue", "minion", "warrior", "mage"], -18, { gap: 2.1, spread: 13 });
          await d.battle({ hero: v, goal: [0, 3], foes: ally ? foes.filter((_, i) => i % 4 !== 1) : foes, max: 4, onKill: (n) => { if (ally && n % 2 === 0) { void ally.play("1H_Melee_Attack_Stab", { speed: 1.5 }); } } });
          const g = d.st.actor("skeleton-warrior").at(0, -4, 0);
          d.as("guard", g);
          void g.play("Skeletons_Awaken_Floor", { speed: 1.3 });
          await d.say("guard", "Please… no more. I was a singer once. I only want… to remember… one song.");
          const c = await d.choose([{ word: "sing", label: "Teach him a line of song", hint: "It will take a moment." }, { word: "finish", label: "Strike him down", hint: "He is still the enemy." }]);
          if (c === 0) {
            d.flags.mercy = true;
            await d.phrase("the river knows my mother's name and hums it to the sea", { label: "Type the lullaby Veera's mother sang", from: "veera" });
            d.sound("heal"); st.emit(V(0, 1.6, -4), "#7dffb0", 60, { speed: 2, up: 2.5, g: 0.5 });
            void g.play("Cheer");
            await d.say("guard", "Hums it to the sea. Yes. Yes, that was it. Take this key, singer's daughter. I will tell the others… quietly.");
            d.item("Quiet Key");
          } else {
            await d.tag(() => g.head(), "silence");
            void v.play("2H_Melee_Attack_Chop"); d.sound("sword"); void g.play("Death_A", { hold: true });
            await d.say("veera", "He was asking for a song. And I… come on. Keep moving.");
          }
          await d.fade(1);
        } },
      ],
    },
    {
      title: "The Archive of Lost Words", place: "The deep vault", blurb: "Three riddles guard three stolen voices.",
      scenes: [
        { name: "riddles", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.dungeon, sky: ["#061018", "#0c2030", "#123248"], hemi: { sky: "#5fb0d8", ground: "#2a3040", power: 1.25 }, fog: ["#0c2130", 12, 40] });
          hall(st, { len: 32, w: 4, shelves: true, end: "wall", seed: 44, lampColor: "#7fd8ff" });
          st.weather("fireflies", 1.4);
          const v = veera(d, 0, 4);
          const ally = d.flags.chhaya === "ally" ? person(d, "chhaya", CHHAYA, 1.8, 5.2, Math.PI, ["Knife"]) : null;
          st.setCam([2.4, 4.2, 11], [0, 1.5, -2]);
          d.music("mystery", 0.35);
          await d.fade(0);
          await d.title("Chapter 3", "The Archive of Lost Words", undefined, 2.6);
          await d.say("bell", "Every word the King ever stole is kept here, folded in the dark like clean shirts. Some of them are still warm.");
          const jars = [-5, -13, -21].map((z, i) => { const o = st.prop("dungeon", "pillar", i % 2 ? 3 : -3, z, { s: 0.5 }); const g = st.sprite(["#ff8fd0", "#8fe3ff", "#b7f36b"][i]!, 3, 0.9); g.position.set(i % 2 ? 3 : -3, 2.6, z); st.world.add(g); st.onTick((_x, t) => { g.position.y = 2.6 + Math.sin(t * 2 + i) * 0.14; }); void o; return { x: i % 2 ? 3 : -3, z, g }; });
          const RIDDLES: { q: string; a: string[]; good: number; name: string; back: string }[] = [
            { q: "I have keys but open no door. I have space but no room. You can enter, but never go in.", a: ["keyboard", "castle", "piano"], good: 0, name: "a child's voice", back: "My name is Aarav! My name is Aarav! Tell my mother I remember!" },
            { q: "The more of me you take, the more of me you leave behind.", a: ["silence", "footsteps", "memory"], good: 1, name: "a postman's voice", back: "Letter for the red house… letter for the blue house… oh, it is good to say it." },
            { q: "I speak without a mouth and hear without ears. I live in empty halls and answer everyone.", a: ["shadow", "letter", "echo"], good: 2, name: "a queen's voice", back: "He was a gentle boy, my son. The court laughed at his stammer. Remember that, when you meet him." },
          ];
          let solved = 0;
          for (const [i, r] of RIDDLES.entries()) {
            const j = jars[i]!;
            d.objective(`Free the voices — ${i}/3`);
            await walk(d, v, j.z + 3, j.x * 0.35);
            v.face(j.x, j.z);
            await d.say("king", `“${r.q}”`);
            const c = await d.choose(r.a.map((w) => ({ word: w, label: w[0]!.toUpperCase() + w.slice(1) })), { prompt: "What am I?", sec: 25, fallback: (r.good + 1) % 3 });
            if (c === r.good) {
              solved++;
              d.sound("magic"); st.emit(V(j.x, 2.6, j.z), "#ffffff", 50, { speed: 4, g: 0.4 }); j.g.visible = false;
              await d.say("bell", `The glass breaks and ${r.name} flies out: “${r.back}”`);
            } else {
              d.sound("ghost");
              await d.say("king", "Wrong. How loud a mistake is.");
              await fightCam(d, v);
              await d.battle({ hero: v, goal: [v.root.position.x, v.root.position.z], foes: wave(["rogue", "minion"], j.z - 7, { gap: 1.6 }) });
              await d.tag([j.x, 3, j.z], d.word(8, 11), { color: "#ffcf5c" });
              d.sound("glass"); j.g.visible = false;
              await d.say("bell", `Veera breaks the glass by hand. ${r.name[0]!.toUpperCase() + r.name.slice(1)} escapes: “${r.back}”`);
            }
          }
          d.flags.voices = solved;
          d.objective("");
          if (ally) await d.say("chhaya", "He had a stammer. That is what this is all about? Three hundred years, because nobody waited for him to finish a sentence?");
          else await d.say("veera", "A boy with a stammer. They laughed at him, so he took everyone's words. Oh, you poor, terrible man.");
          await d.change("hp", 40);
          d.toast("The voices give you strength: +40 health");
          await d.fade(1);
        } },
        { name: "mimic", run: async (d) => {
          const { st } = d;
          cryptEnv(d, "#141008");
          hall(st, { len: 20, w: 4, end: "door", seed: 52 });
          clutter(st, [["coin_stack_large", -5, -8, 0], ["coin_stack_large", 5, -10, 1], ["coin_stack_small", 4, -5, 0], ["chest_gold", -4, -11, 0.4], ["chest_gold", 4.4, -12, -0.4], ["sword_shield_gold", 0, -13.3, 0], ["keg", 6, -2, 0], ["pillar_decorated", -6, -5, 0]]);
          const v = veera(d, 0, 4);
          st.setCam([1.8, 4.4, 11], [0, 1.2, -4]);
          d.music("adventure", 0.4);
          await d.fade(0);
          d.objective("Cross the treasury");
          await walk(d, v, -3);
          const c = await d.choose([{ word: "gold", label: "Fill your pockets", hint: "Just a little gold…" }, { word: "leave", label: "Leave it alone", hint: "It is not yours." }], { prompt: "The King's treasury. Nobody is watching." });
          await fightCam(d, v, 8);
          if (c === 0) { d.flags.greed = true; await d.say("king", "Clink, clink, clink. Even your greed is loud."); d.music("battle", 1); await d.battle({ hero: v, goal: [0, -3], foes: [...wave(["rogue", "rogue", "rogue"], -12, { gap: 1 }), bones("warrior", [0, -13], { hp: 4, boss: "Treasurer of Bones", k: 1.6, delay: 4, power: 18 })] }); }
          else { d.music("battle", 0.8); await d.say("veera", "I came for the words, not the gold."); await d.battle({ hero: v, goal: [0, -3], foes: [bones("warrior", [0, -13], { hp: 3, boss: "Treasurer of Bones", k: 1.6, power: 18 })] }); await d.say("bell", "Behind the gold, where a greedy hand would have woken the whole guard, lies a plain wooden flute."); d.item("Prince's Flute"); }
          await d.fade(1);
        } },
      ],
    },
    {
      title: "Bridge of Bones", place: "The last gate", blurb: "Hold the bridge while the Guru reads the seal.",
      scenes: [
        { name: "bridge", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.storm, sky: ["#0a0c1c", "#2a1838", "#6a2a3a"], fog: ["#2c1828", 16, 60], hemi: { sky: "#a070a0", ground: "#5a2a20", power: 1.15 } });
          for (let i = 0; i < 12; i++) for (const x of [-2, 2]) st.prop("dungeon", "floor_tile_large", x, 8 - i * 4, { shadow: false });
          for (let i = 0; i < 12; i++) for (const s of [-1, 1]) st.prop("dungeon", "barrier", s * 4.1, 8 - i * 4, { ry: Math.PI / 2 });
          for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { st.prop("dungeon", "pillar_decorated", s * 4.6, 2 - i * 11, { ry: s > 0 ? -1.57 : 1.57 }); st.lamp(s * 3.8, 3.4, 2 - i * 11, "#ff8a4a", 22, { flicker: 0.5, glow: 2 }); }
          const lava = st.mesh(new THREE.PlaneGeometry(200, 200), st.mat("#a32a10", { glow: 0.55, glowColor: "#ff4a10" }), 0, -14, -20, { shadow: false }); lava.rotation.x = -Math.PI / 2;
          st.prop("dungeon", "wall_gated", 0, 11.4); st.prop("dungeon", "wall", -4, 11.4); st.prop("dungeon", "wall", 4, 11.4);
          st.weather("embers", 1.4);
          const v = veera(d, 0, 2.6);
          const g = person(d, "guru", GURU, -1.6, 7.6, 0, ["2H_Staff"]);
          const ally = d.flags.chhaya === "ally" ? person(d, "chhaya", CHHAYA, 2.4, 3.6, Math.PI, ["Knife", "Knife_Offhand"]) : null;
          st.setCam([6, 5, -4], [0, 1.5, 6]);
          d.music("mystery", 0.5); d.air("fire", 0.7);
          await d.fade(0);
          await d.title("Chapter 4", "Bridge of Bones", undefined, 2.6);
          await d.say("guru", "I followed the voices you set free. The seal on this gate is written in the old hand. I can read it, but I read slowly now.");
          await d.say("veera", "How slowly?");
          await d.say("guru", "Every skeleton in the crypt will be here before I finish.");
          await d.until(st.camTo([1.8, 5.6, 11.4], [0, 1.2, -4], 1.3));
          d.meter("seal", { label: "Seal", value: 0, max: 5, color: "#ffcf7a" });
          const LINES = ["He was born in a quiet winter.", "They gave him a crown before a friend.", "He tried to speak, and the hall laughed.", "So he asked the dark for silence.", "And the dark, which is lonely, said yes."];
          for (const [i, line] of LINES.entries()) {
            d.objective(`Help the Guru read the seal — line ${i + 1} of 5`);
            d.music("battle", 0.55 + i * 0.1);
            await d.battle({ hero: v, goal: [0, 2.6], max: 3, foes: wave(([["minion", "rogue"], ["minion", "warrior"], ["rogue", "rogue", "minion"], ["warrior", "mage"], ["rogue", "warrior", "mage", "minion"]] as const)[i]!.slice(), -20, { gap: 1.7, spread: 5 }).filter((_, k) => !(ally && k === 1 && i > 1)) });
            void g.play("Spellcasting"); d.sound("magic");
            const r = await d.phrase(line, { label: "Read the seal aloud", sec: 26, from: "guru" });
            if (!r.ok) { d.hurt(12, "The seal closed before it could be read."); await d.say("guru", "The line faded. I have it now, but it cost us."); }
            d.change("seal", 1);
            st.emit(V(0, 2, 11), "#ffcf7a", 40, { speed: 3 });
          }
          d.sound("door"); st.shake(0.5, 1);
          d.ui.meters = d.ui.meters.filter((m) => m.id !== "seal");
          await d.say("guru", "Said yes. Child… do you understand what this means? The darkness did not make him cruel. It only did what he asked.");
          if (d.has("Quiet Key")) await d.say("guru", "And that key on your belt. A guard gave it to you? Then one of them has already chosen you over his King.");
          await d.fade(1);
        } },
      ],
    },
    {
      title: "The Hush King", place: "The throne of silence", blurb: "One last conversation.",
      scenes: [
        { name: "throne", run: async (d) => {
          const { st } = d;
          st.env({ ...ENV.dungeon, sky: ["#02060c", "#08182a", "#103048"], hemi: { sky: "#5a9cc8", ground: "#202a3a", power: 1.15 }, fog: ["#081828", 14, 46] });
          hall(st, { len: 32, w: 6, end: "wall", banners: true, seed: 71, lampColor: "#7fd8ff" });
          clutter(st, [["stairs_wide", 0, -19, 0, 0.55], ["pillar_decorated", -5, -21, 0], ["pillar_decorated", 5, -21, 0], ["candle_triple", -4, -14, 0], ["candle_triple", 4, -14, 0]]);
          st.weather("snow", 0.35);
          const v = veera(d, 0, 4);
          const ally = d.flags.chhaya === "ally" ? person(d, "chhaya", CHHAYA, 2.2, 5, Math.PI, ["Knife", "Knife_Offhand"]) : null;
          const k = d.as("king", st.actor("skeleton-mage", { glow: 0.12 }).at(0, -15, 0).scale(1.9));
          k.hold(st.lib!.prop("arms", "Skeleton_Staff"));
          const halo = st.sprite("#7fd8ff", 9, 0.45); halo.position.set(0, 3, -15.6); st.world.add(halo);
          st.setCam([4.5, 2.6, -8], [0, 3, -15]);
          d.music("horror", 0.5); d.air("wind", 0.6);
          await d.fade(0);
          await d.title("Chapter 5", "The Hush King", undefined, 2.6);
          d.ui.bars = true;
          await d.say("king", "Y-you walk so loudly.");
          await d.say("veera", "Give them back. The names, the songs, my brother's voice. All of it.");
          await d.say("king", "Do you know what they did with their words? They made a joke of me. For s-sixty years. I have made a world where nobody can be laughed at. You should thank me.");
          await d.say("veera", "Nobody can be loved in it, either. You need words for that.");
          void k.play("Taunt"); d.sound("roar");
          d.ui.bars = false;
          await d.say("king", "ENOUGH.");
          await fightCam(d, v, 9);
          d.objective("Survive the Hush King — first silence");
          d.music("battle", 0.9);
          // battles use a stand-in, so the real king can kneel afterwards
          const phase = async (hp: number, guards: Parameters<typeof wave>[0], line: string) => {
            await d.battle({ hero: v, goal: [0, 4], max: 4, foes: [...wave(guards, -13, { gap: 2.4, spread: 12 }), bones("mage", [0, -14], { hp, boss: "The Hush King", k: 1.9, speed: 0.75, power: 20, len: [6, 11] })] });
            await d.say("king", line);
          };
          k.root.visible = false; halo.visible = false;
          await phase(5, ["minion", "rogue"], "You… you waited for me to finish speaking. N-nobody waits.");
          if (ally) await d.say("chhaya", "Oi! King! You took my shadow because I laughed. I was not laughing at you. I was seven. A pigeon had walked in!");
          d.change("hp", 35);
          d.objective("The King steals your letters — write them back");
          d.music("battle", 1);
          for (const s of ["the quick brown fox still jumps", "every letter has a home", "you cannot unteach a song"]) { const r = await d.phrase(s, { label: "Your words are being pulled away — hold on to them", sec: 21 }); if (!r.ok) d.hurt(14, "The silence took your last word."); else { d.sound("magic"); st.shake(0.2); } }
          d.objective("Survive the Hush King — last silence");
          d.change("hp", 25);
          await phase(d.flags.greed ? 7 : 6, d.has("Quiet Key") ? ["minion"] : ["warrior", "rogue", "minion"], "Stop. P-please. I am so tired of being quiet.");
          k.root.visible = true; halo.visible = true; k.at(0, -3, 0); k.idle("Sit_Floor_Idle"); halo.position.set(0, 2, -4);
          await d.until(st.camTo([3.6, 3, 5.6], [0, 1.6, -2], 1.6));
          d.music("mystery", 0.3); d.ui.bars = true;
          await d.say("bell", "The King kneels. His crown, full of everybody's words, rolls to Veera's feet.");
          const opts = [{ word: "break", label: "Break the crown", hint: "The words go free. So does he, into dust." }, { word: "listen", label: "Sit down and let him finish a sentence", hint: "It may take a while." }];
          if (d.has("Prince's Flute")) opts.push({ word: "flute", label: "Give him back his flute", hint: "He once had another voice." });
          const c = await d.choose(opts, { prompt: "What do you do?" });
          d.flags.crown = ["break", "listen", "flute"][c]!;
          if (c === 0) { await d.tag([0, 1, 0.4], "shatter"); void v.play("2H_Melee_Attack_Chop"); d.sound("glass"); d.sound("boom"); st.shake(0.7, 1); st.emit(V(0, 1, 0), "#ffe9a8", 120, { speed: 9, size: 0.6 }); void k.play("Death_A", { hold: true }); await d.say("king", "Loud. It is so… beautifully… loud."); }
          else if (c === 1) {
            await d.say("king", "I w… I wa… I wanted…");
            await d.say("veera", "Take your time. I am not going anywhere.");
            await d.phrase("I wanted someone to say good morning to me.", { label: "He says it, letter by letter. Write it down with him.", from: "king" });
            d.sound("heal"); st.emit(V(0, 1.6, -3), "#fff3c4", 80, { speed: 2, up: 3, g: 0.6, spread: 2 });
            await d.say("veera", "Good morning, Your Majesty.");
          } else { d.sound("magic"); k.idle("Idle"); void k.play("Use_Item"); d.music("village", 0.6); await d.say("bell", "He turns the flute over twice. Then he plays the lullaby about the river, every note of it, without a single stammer."); st.emit(V(0, 3, -3), "#b7f3ff", 90, { speed: 3, up: 2, g: 0.2 }); }
          d.sound("bell");
          await d.say("bell", "Far above, in the empty library, the bell of Akshargarh begins to ring.");
          await d.fade(1, 1.4);
        } },
      ],
    },
  ],
  ending: (f) => {
    const friend = f.chhaya === "ally" ? "Chhaya's shadow comes back at sunrise, and she makes rabbit shapes with it for an hour." : "Nobody ever finds the thief called Chhaya, but on quiet nights somebody laughs on the library roof.";
    if (f.crown === "flute") return { title: "The King Who Played", text: `The Hush King never speaks again, and never needs to. Children come to the crypt to hear him play. ${friend} Veera's brother is learning the flute. It is very loud.` };
    if (f.crown === "listen") return { title: "Good Morning, Your Majesty", text: `It takes the King eleven days to say everything he had saved up. Veera and Guru Bhasha listen to all of it. Then he takes off the crown and the words fly home by themselves. ${friend}` };
    return { title: "The Loudest Morning", text: `The crown breaks and every word goes home at once: names, songs, jokes, recipes, apologies. The kingdom is deafening for a week. ${friend} Veera keeps one small piece of the crown, to remember the boy inside it.` };
  },
};
