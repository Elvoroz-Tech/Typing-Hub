import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { GAMES, gameCover } from "../src/data/games";
import { parseAnims } from "../src/components/games/core3d/assets";
import { normalizeArcadePrefs, ARCADE_DEFAULTS } from "../src/lib/client/arcadePrefs";
import { starsFor } from "../src/components/games/story/save";
import { SOUNDSCAPES } from "../src/components/games/core/soundscape";
import { STYLES } from "../src/components/games/core/music";

const ROOT = process.cwd();
const PUB = join(ROOT, "public/arcade/v1");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const SRC = ["core3d/skins.ts", "core3d/scenes.ts", "core3d/looks.ts", "story/sets.ts", ...readdirSync(join(ROOT, "src/components/games/story/stories")).map((f) => `story/stories/${f}`)].map((f) => [f, read(`src/components/games/${f}`)] as const);

/** Names of the props inside a kit file (GLB = 12-byte header, then a JSON chunk). */
function kitNames(kit: string): Set<string> {
  const b = readFileSync(join(PUB, `kit-${kit}.glb`));
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8")) as { nodes: { name: string }[]; scenes: { nodes: number[] }[] };
  return new Set(j.scenes[0]!.nodes.map((i) => j.nodes[i]!.name));
}
const KITS = ["dungeon", "spooky", "city", "space", "hex", "kitchen", "arms", "race", "fps", "plat"];

test("every 3D prop named in a scene exists in its kit file", () => {
  const names = Object.fromEntries(KITS.map((k) => [k, kitNames(k)]));
  let checked = 0;
  for (const [file, s] of SRC) {
    for (const m of s.matchAll(/(?:prop|scatter)\("(\w+)", "([\w-]+)"/g)) {
      assert.ok(names[m[1]!]?.has(m[2]!), `${file}: ${m[1]}/${m[2]} does not exist`);
      checked++;
    }
  }
  assert.ok(checked > 100, `only ${checked} props checked`);
  // furniture lists: ["name", x, z, …]
  const all = new Set(Object.values(names).flatMap((s) => [...s]));
  for (const [file, s] of SRC) for (const m of s.matchAll(/\["([a-z]+(?:_\w+)+)", -?[\d.]+, -?[\d.]+/g)) assert.ok(all.has(m[1]!), `${file}: ${m[1]} does not exist`);
});

test("every scene lists the kits and characters it uses", () => {
  for (const [file, s] of SRC.filter(([f]) => f.startsWith("story/stories/"))) {
    const kits = s.match(/kits: \[([^\]]*)\]/)![1]!;
    for (const m of s.matchAll(/(?:prop|scatter)\("(\w+)"/g)) assert.ok(kits.includes(`"${m[1]}"`), `${file}: kit ${m[1]} is used but not loaded`);
    const chars = s.match(/chars: \[([^\]]*)\]/)![1]!;
    for (const m of s.matchAll(/\bbody: "([\w-]+)"/g)) assert.ok(chars.includes(`"${m[1]}"`), `${file}: character ${m[1]} is used but not loaded`);
    for (const m of s.matchAll(/st\.actor\("([\w-]+)"/g)) assert.ok(chars.includes(`"${m[1]}"`), `${file}: character ${m[1]} is used but not loaded`);
  }
});

test("animation clips used in code exist in anims.bin", () => {
  const b = readFileSync(join(PUB, "anims.bin"));
  const clips = parseAnims(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  assert.ok(clips.size >= 45);
  for (const [file, s] of [...SRC, ["story/engine.ts", read("src/components/games/story/engine.ts")] as const]) {
    for (const m of s.matchAll(/(?:play|idle)\("([A-Z0-9][\w-]+)"/g)) assert.ok(clips.has(m[1]!), `${file}: clip ${m[1]} is missing`);
  }
  for (const c of clips.values()) assert.ok(c.duration > 0 && c.tracks.length > 10, c.name);
});

test("sounds and covers are shipped, and the whole arcade stays small", () => {
  const list = read("src/components/games/core/sfx.ts").match(/const SAMPLES = \[([^\]]+)\]/)![1]!.match(/\w+/g)!;
  for (const n of list) assert.ok(existsSync(join(PUB, "sfx", `${n}.mp3`)), `${n}.mp3`);
  for (const g of GAMES) {
    const f = join(ROOT, "public", gameCover(g.slug));
    assert.ok(existsSync(f), `cover for ${g.slug}`);
    assert.ok(statSync(f).size < 90_000, `${g.slug} cover is too big`);
  }
  // one game downloads at most a handful of these
  for (const f of readdirSync(PUB)) assert.ok(statSync(join(PUB, f)).size < 2_100_000, `${f} is too big for a phone`);
});

test("story games are wired everywhere", () => {
  const shell = read("src/components/games/story/StoryGame.tsx");
  for (const g of GAMES.filter((x) => x.engine === "story")) assert.ok(shell.includes(`"${g.slug}": () => import(`), g.slug);
  for (const g of GAMES.filter((x) => x.engine !== "story")) assert.ok(SOUNDSCAPES[g.slug], `soundscape for ${g.slug}`);
  for (const s of Object.values(SOUNDSCAPES)) assert.ok(STYLES[s.mood]);
  assert.equal(new Set(GAMES.map((g) => g.slug)).size, GAMES.length);
});

test("choices can be typed: every option in a list starts with a different letter", () => {
  for (const [file, s] of SRC.filter(([f]) => f.startsWith("story/stories/"))) {
    // the same rule for word lists turned into choices (riddles, building menus)
    for (const m of s.matchAll(/(?:turn\(d, w, |\ba: )\[("[^\]]+)\]/g)) {
      const words = [...m[1]!.matchAll(/"(\w+)"/g)].map((x) => x[1]!);
      assert.equal(new Set(words.map((w) => w[0])).size, words.length, `${file}: ${words.join(", ")}`);
    }
    for (const m of s.matchAll(/choose\(\[(.*?)\](?:, \{|\))/gs)) {
      const words = [...m[1]!.matchAll(/word: "(\w+)"/g)].map((x) => x[1]!);
      assert.equal(new Set(words.map((w) => w[0])).size, words.length, `${file}: ${words.join(", ")}`);
    }
  }
});

test("arcade settings survive bad data; stars follow accuracy", () => {
  assert.deepEqual(normalizeArcadePrefs(null), ARCADE_DEFAULTS);
  assert.deepEqual(normalizeArcadePrefs({ gfx: "ultra", volume: 9, music: "x" }), ARCADE_DEFAULTS);
  assert.equal(normalizeArcadePrefs({ gfx: "lite", musicVolume: 0 }).musicVolume, 0);
  assert.equal(starsFor(97, 0), 3);
  assert.equal(starsFor(97, 1), 2);
  assert.equal(starsFor(91, 0), 2);
  assert.equal(starsFor(60, 0), 1);
});

test("game results are saved although games send no typed text (v2.12 fix)", () => {
  const s = read("src/hooks/useSaveResult.ts");
  assert.match(s, /meta\.kind === "game" \? r\.correctChars : 0/);
});

test("3D needs no looser security policy", () => {
  const c = read("next.config.ts");
  assert.doesNotMatch(c, /wasm-unsafe-eval/);
  assert.match(c, /`connect-src 'self'\$\{isDev/);
  assert.match(c, /source: "\/arcade\/v1\/:path\*"/);
});
