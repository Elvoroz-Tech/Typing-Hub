# 11 · Games

> v2.12: every game now has a 3D scene, new sound and music, and there are six 3D story games. See `37-arcade-3d-and-story-games.md`. This page describes the game rules and the Classic 2D art.

All games: `src/components/games/`. Catalog metadata (titles, story, cast, colours): `src/data/games.ts`.

## Engines
| Engine | File | Games |
|---|---|---|
| Word-target canvas engine | `core/WordGame.tsx` + `defs/*.ts` | Word Invasion, Night Shift: Zombie Survival, Fort Akshar, Gravity Typer, Dhaba Rush, Bubble Buffet, Falling Feast, Word Muncher, Runner Rush, Type Runner: Rooftops |
| Race | `RaceGame.tsx` + `RaceScene.tsx` | Type Racer: Grand Prix |
| Duel | `DuelGame.tsx` + `DuelScene.tsx` | Wizard Duel, Spell Brawler |
| Mystery | `DetectiveGame.tsx` + `DetectiveScene.tsx` | The Typing Detective |

## Art & animation (v2.2)
All drawing is plain Canvas 2D — no image files, no game library — built from a shared kit, `core/art.ts`:

* **Characters:** `drawPerson()` is a small rig (legs, arms, torso, head) with walk/run cycles, breathing, blinking, moods (happy, focused, angry, scared, hurt, eating), arm poses (hold, tray, cast, punch, guard, up), jump tuck, hit flash and props in the hand. Looks cover skin tone, hair (short, long, bun, braid, spiky), hats (cap, turban, helmet, wizard hat, beret), beards, glasses, scarves that flutter, robes, and a zombie variant.
* **Environments:** cached layers (`cached()`), tiling parallax (`scrollLayer`), seeded skylines with lit windows, mountain ridges with snow, puffy clouds, twinkling stars, rain with splashes, fireflies/embers/sky lanterns, fog, light cones, flickering flames, bulb strings, vignette.
* **Glow without blur:** `glow()` uses a cached radial sprite with additive blending; `shadowBlur` is avoided because it is slow on many laptops.
* **Engine effects:** entities scale in when they appear, flinch when typed, and animate out (`deathStyle`: pop, burst, fall, fade, none); particles have shapes (spark, glow, ring, smoke, confetti, drop, star); combo aura at 10+; freeze/slow tints; boss-defeat and victory confetti; readable word pills with a pointer, typed-progress underline and accessibility-scaled text.
* **Performance:** static art is painted once per size; particle count is capped (420) and reduced on slow frames (`lowFx` turns on automatically if frames average > 26 ms) and in calm mode.
* **Reduced motion:** `s.calm` (from the accessibility setting or the OS) disables screen shake, most ambient motion and spawn pops, and lowers particle counts.

| Game | What moves |
|---|---|
| Word Invasion | Saucers with chasing rim lights, flapping divers, cruisers with engine flames, mothership with tractor beam and light ring; ringed planet, nebula, shooting stars, city on Earth's limb; turret aims at the target, recoils and flashes; Captain Meera at her post |
| Night Shift | Shambling/running/brute zombies (glowing eyes, ragged clothes) that fall when cleared; Raju with a typewriter blaster; moon, bats, flickering street lamp, drifting fog; barricade planks fall off as you lose lives |
| Fort Akshar | Marching raiders with spears and shields, Iron General with a cape; archers draw and loose arrows; sunset, birds, swaying grass, waving flags, torches |
| Gravity Typer | Shaded spinning asteroids, icy comets with tails and sparkle trails, heat glow at speed; the ship slides and banks toward its target; gas giant; black-hole special animation |
| Dhaba Rush | Seated customers whose mood follows their patience (fuming when late, eating when served); Pappu walks to each order with his tray; trucks pass on the highway; string lights; tandoor fire and smoke |
| Bubble Buffet | Wobbling iridescent bubbles with the dish inside; chilli thorn bubbles; wedding canopy, swaying marigold garlands, fairy lights; Kamla collects plates |
| Falling Feast | Spinning sweets drawn by name (ladoo, jalebi, barfi with silver foil, rasgulla, jamun, modak…); Guddu runs under them with a thaal; background fireworks, diyas, rangoli |
| Word Muncher | Birds carry the words (good and bad look the same — read them!); Munchu bounces, his eyes track the target, he chomps, and eaten words fly into his mouth; swinging craving sign; sunny meadow with butterflies |
| Runner Rush | Chotu runs and tucks over carts with rolling wheels, bicycles, puddles with ripples and chai stalls; three-layer parallax market in the rain; Gauri the cow chases |
| Type Runner: Rooftops | Kiran with a fluttering dupatta; kites on strings, sky lanterns, big moon, water tanks, clotheslines, gaps between houses |
| Type Racer | Side-scrolling race: camera follows your car, rivals off-screen get edge markers, start/finish lines, countdown lights, themed scenery per track (gully, highway, ghats, Marine Drive at night, Himalaya) |
| Wizard Duel / Spell Brawler | Animated fighters that lunge and cast; fireballs, frost and shockwaves fly across; foes charge their attack while the block timer runs; frozen / dizzy states; KO falls; tower hall with floating candles and runes, or an akhada with a cheering crowd |
| Typing Detective | Inspector Durga's office: rain on the window, ceiling fan, flickering lamp, typewriter carriage and paper that move with your typing; suspect line-up with a spotlight at the verdict |

**Posters:** the games hub and launcher show a live preview of the real scene (`GameArt.tsx`). Word games run an "attract mode" with an auto-typist; race, duel and detective use `drawRacePoster`, `drawDuelPoster`, `drawDetectivePoster`. Hub cards paint one still frame and animate only on hover/focus; the launcher animates while visible; both stay still in reduced-motion mode.

## Word-target engine features
* 60 fps `requestAnimationFrame` loop on a DPR-aware canvas that resizes with its container.
* **Z-Type targeting:** typing a first letter locks the most dangerous matching target; finish the word to clear it; `Esc` releases the lock. Live targets never share a first letter, so locking is never ambiguous.
* Particles, floating score text, screen shake, hit flash, banners (see Art & animation).
* **Combos** with a score multiplier (×1 → ×4), combo-loss feedback.
* **Power-ups:** freeze, shield, slow-motion, bomb; per-game specials on `Enter` when the charge meter is full (Gravity Typer black hole, Falling Feast fireworks).
* **Waves & bosses:** story mode with per-wave character lines, a boss every 5th wave whose armour is a chain of words, victory after the final wave; endless mode.
* **Story intro** with characters (skippable), pause on tab switch, sound on/off.
* Synthesized sound effects (`core/sfx.ts`, Web Audio — no files).
* Difficulty easy/normal/hard (speed, spawn rate, lives) and **Speed** Relaxed/Normal/Fast/Turbo on top (doc 30). Words come from a no-repeat deck; an empty field gets its next word at once.
* Hindi support: Devanagari labels, IME composition handled.
* End screen: score, WPM, accuracy, cleared, best combo, personal best (localStorage); results saved as `kind: "game"`.

Each game definition (`GameDef` in `core/types.ts`) supplies: spawn rules, movement, kill/reach behaviour, traps, background/entity/player drawing, label placement, HUD extras and an optional special.

## Game-by-game
| Game | Twist |
|---|---|
| Word Invasion | Ships dive from orbit; divers swerve; cruisers split (wave 8+); mothership boss |
| Night Shift: Zombie Survival | Side-on; runners (short words), shamblers, brutes that take two words; Clerk-Zombie boss |
| Fort Akshar | Three lanes; coins from kills; type "archer" to hire auto-firing archers per lane; Iron General boss |
| Gravity Typer | Gravity rises every 20 s; comets split into two rocks; black-hole special |
| Dhaba Rush | Customers with patience bars and food orders; tips by speed; Food Critic boss orders a full thali in sequence |
| Bubble Buffet | Rising dish bubbles; gold = double; **thorn bubbles must NOT be typed** |
| Falling Feast | Diwali sweets fall; fireworks special catches everything |
| Word Muncher | Feed only the current craving category (fruits, animals, office things, verbs); decoys hurt |
| Runner Rush | Vault market obstacles by typing them before you reach them; chai = slow-mo; Gauri the cow chases after stumbles |
| Type Runner: Rooftops | Long words for gaps, short for tanks; lantern shield |
| Type Racer: Grand Prix | 5 tracks (22–68 WPM rivals); Turbo Tara (steady), Glitchy Gopal (fast start, fades), Professor Pace (rhythm), your ghost (personal best replay) |
| Wizard Duel | Type spell cards (fire, inferno, frost lock, heal); block telegraphed attacks by typing them; damage scales with speed and cleanliness; Mirror Mage reflects sloppy spells; 4 opponents |
| Spell Brawler | Same duel engine: jab/heavy/sweep/recover, akhada tournament, 3 opponents |
| The Typing Detective | 3 cases; type statements into a notebook (sloppy copies blur), spot the contradiction, accuse |

## Exam mode
Available on games marked "Exam mode". The launcher lets you pick any exam: the game loads that exam's vocabulary (passage style + language) and **paces spawns so the exam's required WPM is just enough** (spawn interval from target WPM and average word length). 3-minute session; you "clear exam pace" if you finish with WPM ≥ target, ≥ 90% accuracy and lives left. Type Racer adds an "Exam pace car" at the target speed.

## Adding a game
1. Add metadata to `src/data/games.ts`.
2. Create a `GameDef` in `defs/` and register it in `registry.ts` (or a custom component and branch in `GameLauncher.tsx`).
3. Add a fallback icon in `GameArt.tsx` (word games get a live poster automatically; custom engines export a `draw…Poster` function).
4. Draw with the helpers in `core/art.ts` (characters, glow, cached layers) and respect `s.calm` / `s.lowFx`.
5. Update this doc + changelog.
