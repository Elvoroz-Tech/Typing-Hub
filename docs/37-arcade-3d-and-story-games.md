# 37 — 3D arcade and story games (v2.12)

20 games: 14 word / race / duel / detective games and 6 **3D story games**. Overview of the older engines: `11-games.md`.

## What runs where
| Part | Files |
|---|---|
| Catalogue, covers | `src/data/games.ts`, `public/arcade/v1/covers/*.webp` (real screenshots, 640×400) |
| Hub | `src/components/games/GamesHub.tsx` (filters, continue strip, stars) |
| 3D core | `core3d/assets.ts` (loader), `core3d/stage.ts` (camera, light, weather, particles, characters), `core3d/looks.ts` (outfits) |
| 3D for the word games | `core3d/skins.ts` + `core3d/useSkin.ts`. Rules stay in `core/WordGame.tsx` + `defs/*`; a skin only shows them |
| 3D for race, duel, detective | `core3d/scenes.ts` + `core3d/Scene3D.tsx` |
| Story engine | `story/engine.ts` (Director), `story/StoryGame.tsx` (screen), `story/save.ts`, `story/sets.ts`, `story/stories/*.ts` |
| Sound | `core/sfx.ts` (samples + synth), `core/music.ts` (live music), `core/soundscape.ts` (per game) |
| Settings | `ArcadeSettings.tsx`, `src/lib/client/arcadePrefs.ts` |

## Graphics levels
Automatic picks one per device; players can change it with the settings button in any game.
* **Classic 2D** — the hand-drawn 2D scenes. Chosen for data-saver mode, 2G, and devices without a graphics chip. Nothing extra is downloaded. Story games have no 2D version and use **Light** instead.
* **Light / Medium / High** — resolution, shadows and particle counts rise with the level. If frames stay slow, resolution and then shadows are lowered automatically.

A 3D game downloads about 0.5–3 MB the first time (three.js, its kits and characters); it is then cached for a year and works offline (`public/sw.js`). If anything fails to load, word games stay in 2D.

## Security policy
Nothing was loosened: models have no embedded textures (atlases load as images) and need no WebAssembly decoder. **Do not** add Draco/Meshopt compressed models without reading `05-security.md`.

## Assets and licences
All CC0 (free for commercial use, no credit needed): KayKit packs by Kay Lousberg (`github.com/KayKit-Game-Assets`), Starter Kits by Kenney (`github.com/KenneyNL`), Kenney interface / UI sounds (`github.com/Calinou/kenney-interface-sounds`, `kenney-ui-audio`). Music is generated in the browser. three.js is MIT.

`scripts/arcade/build-assets.mjs` rebuilds `public/arcade/v1` from those repositories (instructions in the file). Files are cached for a year, so **changed** files must go to a new folder: `/arcade/v2` + `ARCADE_BASE` in `assets.ts` (and the paths in `sfx.ts`, `gameCover()`, `next.config.ts`, `sw.js`).

## Story games
| Slug | Core idea |
|---|---|
| `akshar-quest` | Dungeon adventure: battles, spike floors, riddles, 3 endings |
| `haunted-haveli` | Mystery: every typing mistake makes noise; hide from the Listener |
| `mission-mangal` | Survival: several breakdowns at once, exact console commands |
| `dak-express` | Driving + reading letters (long passages) |
| `rajya-kingdom` | Town building, royal orders, raids; the town grows across chapters |
| `rasoi-royale` | Multi-step recipes, several pans at once |

Progress (chapter, scene, stars, choices) is stored in the browser: `localStorage["th.story.v1"]`. The scene is the checkpoint after a defeat. Stars: finish = 1, 90 % accuracy = 2, 95 % without a defeat = 3. Each finished chapter is saved as a game result. Story text is **English only** for now.

### Writing a scene
```ts
run: async (d) => {
  hall(d.st, { len: 20 });                       // scenery
  const hero = person(d, "veera", VEERA, 0, 4);  // cast member
  await d.fade(0);
  await d.say("veera", "Who is there?");
  const c = await d.choose([{ word: "run", label: "Run" }, { word: "hide", label: "Hide" }]);
  await d.battle({ hero, goal: [0, 4], foes: wave(["minion", "rogue"], -16) });
  await d.phrase("The door is open.", { sec: 20 });
}
```
Rules (checked by `tests/arcade.test.ts`): options of one choice start with different letters; every prop, character and clip must exist and be listed in `kits` / `chars`. Keep normal difficulty beatable at about 28 WPM.

New story: add the file, its loader in `StoryGame.tsx` (`LOADERS`), an entry in `games.ts`, and a cover.
