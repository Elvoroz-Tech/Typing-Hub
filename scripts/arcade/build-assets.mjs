/**
 * Rebuilds public/arcade/v1 (3D models, textures, sounds) from the original CC0 packs.
 * Only needed when you want to add or change models — the results are committed.
 *
 *   mkdir packs && cd packs
 *   git clone --depth 1 https://github.com/KayKit-Game-Assets/<pack>     (see docs/37-arcade-3d-and-story-games.md)
 *   npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
 *   node scripts/arcade/build-assets.mjs ./packs ./public/arcade/v1
 *
 * What it does: strips the embedded textures (each pack shares one colour atlas), keeps one copy of the shared
 * skeleton's animations, merges props into one file per kit and quantizes the vertices. No decoder is needed in the
 * browser, so the strict Content-Security-Policy (no WebAssembly, no blob: fetches) stays as it is.
 */
import { createRequire } from "node:module";
import { readdirSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, basename } from "node:path";
const require = createRequire(process.env.ARCADE_TOOLS ? join(process.env.ARCADE_TOOLS, "x.js") : import.meta.url);
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS } = require("@gltf-transform/extensions");
const { quantize, weld, dedup, prune, mergeDocuments, unpartition } = require("@gltf-transform/functions");
const sharp = require("sharp");

const [packs, out] = process.argv.slice(2);
if (!packs || !out) throw new Error("usage: build-assets.mjs <packs dir> <output dir>");
mkdirSync(out, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const kay = (p, dir) => { const a = join(packs, p, "addons"); return join(a, readdirSync(a)[0], dir); };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`;

const stripTextures = (doc, atlas) => {
  const root = doc.getRoot();
  for (const m of root.listMaterials()) { m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setEmissiveTexture(null).setOcclusionTexture(null); m.setName(atlas); }
  for (const t of root.listTextures()) t.dispose();
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) for (const k of ["TANGENT", "TEXCOORD_1", "COLOR_0"]) p.setAttribute(k, null);
};
const finish = async (doc, file) => {
  await doc.transform(dedup(), weld(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }), unpartition());
  await io.write(join(out, file), doc);
  console.log(file, kb(join(out, file)));
};

// ── characters ──
const CH = [
  ["KayKit-Character-Pack-Adventures-1.0", ["Knight", "Barbarian", "Mage", "Rogue", "Rogue_Hooded"]],
  ["KayKit-Character-Pack-Skeletons-1.0", ["Skeleton_Warrior", "Skeleton_Minion", "Skeleton_Rogue", "Skeleton_Mage"]],
];
for (const [pack, names] of CH) for (const n of names) {
  const doc = await io.read(join(kay(pack, "Characters/gltf"), `${n}.glb`));
  for (const a of doc.getRoot().listAnimations()) { for (const s of a.listSamplers()) { s.getInput()?.dispose(); s.getOutput()?.dispose(); s.dispose(); } a.dispose(); }
  const key = n.startsWith("Skeleton") ? "skeleton" : n.split("_")[0].toLowerCase();
  const tex = doc.getRoot().listTextures()[0];
  await sharp(Buffer.from(tex.getImage())).webp({ quality: 90, effort: 6 }).toFile(join(out, `tex-${key}.webp`));
  stripTextures(doc, key);
  await finish(doc, `ch-${n.toLowerCase().replace("_", "-")}.glb`);
}

// ── shared animations ──
const KEEP = ["1H_Melee_Attack_Chop", "1H_Melee_Attack_Slice_Diagonal", "1H_Melee_Attack_Stab", "1H_Ranged_Aiming", "1H_Ranged_Shoot", "2H_Melee_Attack_Chop", "2H_Melee_Attack_Spin", "2H_Melee_Idle", "2H_Ranged_Aiming", "2H_Ranged_Shoot", "Block", "Block_Hit", "Blocking", "Cheer", "Death_A", "Death_B", "Death_C_Skeletons", "Dodge_Backward", "Dodge_Left", "Dodge_Right", "Hit_A", "Hit_B", "Idle", "Interact", "Jump_Full_Long", "Jump_Full_Short", "Jump_Idle", "Lie_Idle", "PickUp", "Running_A", "Running_B", "Sit_Chair_Idle", "Sit_Floor_Idle", "Spellcast_Long", "Spellcast_Raise", "Spellcast_Shoot", "Spellcasting", "Taunt", "Throw", "Unarmed_Idle", "Unarmed_Melee_Attack_Kick", "Unarmed_Melee_Attack_Punch_A", "Unarmed_Melee_Attack_Punch_B", "Use_Item", "Walking_A", "Walking_B", "Walking_D_Skeletons", "Spawn_Ground_Skeletons", "Skeletons_Awaken_Floor"];
{
  const doc = await io.read(join(kay(CH[1][0], "Characters/gltf"), "Skeleton_Warrior.glb"));
  const root = doc.getRoot();
  for (const a of root.listAnimations()) {
    if (!KEEP.includes(a.getName())) { a.dispose(); continue; }
    for (const c of a.listChannels()) {
      const bone = c.getTargetNode()?.getName() ?? "";
      const path = c.getTargetPath();
      const move = path === "translation" && !["hips", "root"].includes(bone);
      if (path === "scale" || move || /IK|control/.test(bone)) c.dispose();
    }
  }
  for (const s of root.listSkins()) s.dispose();
  for (const m of root.listMeshes()) m.dispose();
  stripTextures(doc, "x");
  await doc.transform(dedup(), prune({ keepLeaves: true }));
  // Own compact format (a GLB spends 1 MB on JSON for 2,400 accessors): every clip is sampled at 12 keys a second,
  // rotations are int16 quaternions, the hips keep a float position. Read by core3d/assets.ts → parseAnims().
  const FPS = 12;
  const sample = (times, vals, n, t) => {
    let i = 0;
    while (i < times.length - 1 && times[i + 1] < t) i++;
    const j = Math.min(times.length - 1, i + 1);
    const k = j === i ? 0 : Math.max(0, Math.min(1, (t - times[i]) / (times[j] - times[i] || 1)));
    const a = vals.slice(i * n, i * n + n), b = vals.slice(j * n, j * n + n);
    const dot = n === 4 && a.reduce((s, v, q) => s + v * b[q], 0) < 0 ? -1 : 1;
    const o = Array.from(a, (v, q) => v + (b[q] * dot - v) * k);
    if (n === 4) { const l = Math.hypot(...o) || 1; return o.map((v) => v / l); }
    return o;
  };
  const clips = [];
  const chunks = [];
  let at = 0;
  const push = (arr) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const o = at; chunks.push(buf); at += buf.length; const pad = (4 - (at % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return o; };
  for (const a of root.listAnimations()) {
    const dur = Math.max(...a.listSamplers().map((s) => s.getInput().getMax([0])[0]));
    const n = Math.max(2, Math.round(dur * FPS) + 1);
    const tracks = [];
    for (const c of a.listChannels()) {
      const rot = c.getTargetPath() === "rotation";
      const smp = c.getSampler();
      const T = Array.from(smp.getInput().getArray());
      const V = smp.getOutput();
      const w = rot ? 4 : 3;
      const vals = []; for (let i = 0; i < T.length; i++) vals.push(...V.getElement(i, []));
      let rows = Array.from({ length: n }, (_, i) => sample(T, vals, w, (i / (n - 1)) * dur));
      if (rot) for (let i = 1; i < n; i++) if (rows[i].reduce((s, v, q) => s + v * rows[i - 1][q], 0) < 0) rows[i] = rows[i].map((v) => -v);
      if (rows.every((r) => r.every((v, q) => Math.abs(v - rows[0][q]) < 0.0015))) rows = [rows[0]];
      const flat = rows.flat();
      tracks.push([c.getTargetNode().getName(), rot ? "q" : "p", rows.length, push(rot ? Int16Array.from(flat, (v) => Math.round(v * 32767)) : Float32Array.from(flat))]);
    }
    clips.push({ n: a.getName(), d: +dur.toFixed(4), k: n, t: tracks });
  }
  const head = Buffer.from(JSON.stringify(clips));
  const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
  const len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length);
  writeFileSync(join(out, "anims.bin"), Buffer.concat([len, head, pad, ...chunks]));
  console.log("anims.bin", kb(join(out, "anims.bin")), clips.length, "clips");
}

// ── prop kits ──
const pick = (list) => list.trim().split(/\s+/);
const KITS = {
  dungeon: { files: walk(kay("KayKit-Dungeon-Remastered-1.0", "Assets/gltf")), only: pick(`banner_red banner_blue banner_patternA_red banner_shield_yellow barrel_large barrel_small barrel_small_stack bottle_A_green bottle_B_brown box_large box_small box_stacked candle_lit candle_triple chair chest chest_gold coin coin_stack_large coin_stack_small column crates_stacked floor_dirt_large floor_dirt_large_rocky floor_tile_large floor_tile_large_rocks floor_tile_big_spikes floor_tile_big_grate floor_wood_large floor_wood_large_dark key keg pillar pillar_decorated plate_food_A rubble_half rubble_large shelf_large shelf_small_candles shelves stairs stairs_wide stool sword_shield_gold sword_shield table_long_decorated_A table_medium_decorated_A table_long table_small_decorated_A torch_mounted torch_lit trunk_large_A trunk_medium_A wall wall_arched wall_broken wall_corner wall_cracked wall_doorway wall_gated wall_half wall_pillar wall_shelves wall_window_open wall_archedwindow_gated bed_decorated barrier`) },
  spooky: { files: walk(kay("KayKit-Halloween-Bits-1.0", "Assets/gltf")) },
  city: { files: walk(kay("KayKit-City-Builder-Bits-1.0", "Assets/gltf")), skip: /_withoutBase$/ },
  space: { files: walk(kay("KayKit-Space-Base-Bits-1.0", "Assets/gltf")) },
  hex: { files: walk(kay("KayKit-Medieval-Hexagon-Pack-1.0", "Assets/gltf")), only: pick(`hex_grass hex_water hex_road_A hex_road_B hex_river_A building_archeryrange_blue building_barracks_blue building_blacksmith_blue building_castle_blue building_church_blue building_home_A_blue building_home_B_blue building_lumbermill_blue building_market_blue building_mine_blue building_tavern_blue building_tower_A_blue building_tower_B_blue building_tower_catapult_blue building_watermill_blue building_well_blue building_windmill_blue building_castle_red building_barracks_red building_tower_A_red building_grain building_dirt building_destroyed building_scaffolding building_stage_A building_stage_B building_stage_C building_bridge_A cloud_big cloud_small hills_A hills_A_trees hills_B_trees hills_C hill_single_A mountain_A mountain_B_grass_trees mountain_C rock_single_A rock_single_C tree_single_A tree_single_B trees_A_large trees_A_medium trees_A_small trees_B_large trees_B_medium flag_blue flag_red tent target weaponrack wheelbarrow barrel crate_A_big crate_open sack resource_lumber resource_stone fence_stone_straight fence_stone_straight_gate fence_wood_straight wall_straight wall_straight_gate wall_corner_A_outside bucket_water bucket_arrows waterlily_A`) },
  kitchen: { files: walk(kay("KayKit-Restaurant-Bits-1.0", "Assets/gltf")), only: pick(`bowl chair_A chair_stool crate_buns crate_carrots crate_cheese crate_lettuce crate_onions crate_potatoes crate_steak crate_tomatoes cuttingboard dishrack_plates door_A extractorhood floor_kitchen food_burger food_dinner food_ingredient_bun food_ingredient_carrot food_ingredient_carrot_chopped food_ingredient_cheese food_ingredient_cheese_slice food_ingredient_lettuce food_ingredient_onion food_ingredient_onion_rings food_ingredient_onion_chopped food_ingredient_potato food_ingredient_potato_mashed food_ingredient_tomato food_ingredient_tomato_slices food_ingredient_vegetableburger_cooked food_stew food_vegetableburger fridge_A_decorated jar_A_large jar_B_medium jar_C_large jar_D_medium ketchup kitchencabinet kitchencounter_straight_A kitchencounter_straight_A_backsplash kitchencounter_straight_B kitchencounter_sink kitchentable_A_large kitchentable_A_large_decorated kitchentable_B knife menu mustard oven pan_A pan_B plate plate_small pot_A pot_A_stew pot_B_stew pot_large shelf_papertowel_decorated stove_multi_decorated stove_single table_round_A table_round_A_decorated table_round_A_small table_round_B wall wall_decorated wall_doorway wall_orderwindow_decorated wall_window_open stew_pot`) },
  arms: { files: [...walk(kay("KayKit-Character-Pack-Skeletons-1.0", "Assets/gltf"))], atlas: "skeleton", only: pick("Skeleton_Axe Skeleton_Blade Skeleton_Staff Skeleton_Crossbow Skeleton_Shield_Large_A Skeleton_Shield_Small_A Skeleton_Arrow") },
};
const clean = (f) => basename(f).replace(/\.(gltf|glb)$/, "").replace(/\.gltf$/, "");
async function kit(name, files, atlas, texFile) {
  let main = null;
  let tex = null;
  for (const f of files) {
    const doc = await io.read(f);
    tex ??= doc.getRoot().listTextures()[0]?.getImage();
    const scene = doc.getRoot().listScenes()[0];
    const holder = doc.createNode(clean(f));
    for (const n of scene.listChildren()) { scene.removeChild(n); if (n.getName() === clean(f)) n.setName(`${n.getName()}__m`); holder.addChild(n); }
    scene.addChild(holder);
    for (const a of doc.getRoot().listAnimations()) a.dispose();
    stripTextures(doc, atlas);
    if (!main) { main = doc; continue; }
    mergeDocuments(main, doc);
    const [s0, ...rest] = main.getRoot().listScenes();
    for (const s of rest) { for (const n of s.listChildren()) s0.addChild(n); s.dispose(); }
  }
  // one shared material per kit
  const mats = main.getRoot().listMaterials();
  for (const mesh of main.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) p.setMaterial(mats[0]);
  if (texFile !== false && tex) { await sharp(Buffer.from(tex)).webp({ quality: 92, effort: 6 }).toFile(join(out, `tex-${atlas}.webp`)); }
  await finish(main, `kit-${name}.glb`);
}
for (const [name, k] of Object.entries(KITS)) {
  let files = k.files.filter((f) => /\.(gltf|glb)$/.test(f));
  if (k.only) files = k.only.map((n) => { const f = files.find((x) => clean(x) === n); if (!f) throw new Error(`${name}: ${n} missing`); return f; });
  if (k.skip) files = files.filter((f) => !k.skip.test(clean(f)));
  const seen = new Set(); files = files.filter((f) => !seen.has(clean(f)) && seen.add(clean(f)));
  await kit(name, files, k.atlas ?? name, k.atlas ? false : undefined);
}
// Kenney starter kits (one colour map per kit)
const ken = (k, d, names) => names.split(" ").map((n) => join(packs, k, d, `${n}.glb`));
await kit("race", ken("Starter-Kit-Racing", "models", "vehicle-truck-red vehicle-truck-green vehicle-truck-yellow vehicle-truck-purple vehicle-motorcycle track-straight track-finish track-tents decoration-forest decoration-tents decoration-empty"), "race");
await kit("fps", ken("Starter-Kit-FPS", "models", "blaster blaster-repeater enemy-flying cloud"), "fps");
await kit("plat", ken("Starter-Kit-3D-Platformer", "models", "character coin flag grass grass-small platform-grass-large-round platform-large block-coin brick"), "plat");

// ── sounds (short, mono, mp3 so every browser can play them) ──
const S = {
  shot: "Starter-Kit-FPS/sounds/blaster.ogg", rapid: "Starter-Kit-FPS/sounds/blaster_repeater.ogg", boom: "Starter-Kit-FPS/sounds/enemy_destroy.ogg",
  hurt: "Starter-Kit-FPS/sounds/enemy_hurt.ogg", zap: "Starter-Kit-FPS/sounds/enemy_attack.ogg", jump: "Starter-Kit-FPS/sounds/jump_a.ogg", land: "Starter-Kit-FPS/sounds/land.ogg",
  steps: "Starter-Kit-FPS/sounds/walking.ogg", coin: "Starter-Kit-3D-Platformer/sounds/coin.ogg", smash: "Starter-Kit-3D-Platformer/sounds/break.ogg", fall: "Starter-Kit-3D-Platformer/sounds/fall.ogg",
  engine: "Starter-Kit-Racing/audio/engine.ogg", skid: "Starter-Kit-Racing/audio/skid.ogg", crash: "Starter-Kit-Racing/audio/impact.ogg",
  place: "Starter-Kit-City-Builder/sounds/placement-a.ogg", place2: "Starter-Kit-City-Builder/sounds/placement-c.ogg", remove: "Starter-Kit-City-Builder/sounds/removal-a.ogg", outdoors: "Starter-Kit-City-Builder/sounds/ambience.ogg",
  match: "Starter-Kit-Match-3/sounds/tile-match.ogg",
  tick1: "kenney-ui-audio/addons/*/click1.wav", tick2: "kenney-ui-audio/addons/*/click3.wav", tick3: "kenney-ui-audio/addons/*/click5.wav",
  error: "kenney-interface-sounds/addons/*/error_004.wav", confirm: "kenney-interface-sounds/addons/*/confirmation_002.wav", open: "kenney-interface-sounds/addons/*/open_002.wav",
  page: "kenney-interface-sounds/addons/*/scroll_003.wav", bong: "kenney-interface-sounds/addons/*/bong_001.wav", glass: "kenney-interface-sounds/addons/*/glass_002.wav", pluck: "kenney-interface-sounds/addons/*/pluck_001.wav",
  select: "kenney-interface-sounds/addons/*/select_003.wav", glitch: "kenney-interface-sounds/addons/*/glitch_002.wav", latch: "kenney-interface-sounds/addons/*/switch_003.wav",
};
mkdirSync(join(out, "sfx"), { recursive: true });
let total = 0;
for (const [n, rel] of Object.entries(S)) {
  let src = join(packs, rel);
  if (rel.includes("*")) { const [a, b] = rel.split("/*/"); const d = join(packs, a); src = join(d, readdirSync(d)[0], b); }
  const dst = join(out, "sfx", `${n}.mp3`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-t", n === "outdoors" ? "14" : "3", "-ac", "1", "-ar", "44100", "-b:a", "64k", "-map_metadata", "-1", dst]);
  total += statSync(dst).size;
}
console.log("sfx", Object.keys(S).length, "files", Math.round(total / 1024), "KB");
writeFileSync(join(out, "CREDITS.txt"), `3D models: KayKit packs by Kay Lousberg (kaylousberg.com) and Starter Kits by Kenney (kenney.nl)
Sounds: Kenney (kenney.nl); skid sound by Landeplage
Licence: Creative Commons Zero (CC0 1.0) — free for any use, no attribution required. Thank you!
`);
