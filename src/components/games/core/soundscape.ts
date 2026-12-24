import type { Ambience, Sfx } from "./sfx";
import type { Mood } from "./music";

/** What each game sounds like: music mood, background loops, and its own shot / kill sounds. */
export interface Soundscape { mood: Mood; ambience: [Ambience, number][]; shot?: Sfx; kill?: Sfx }
export const SOUNDSCAPES: Record<string, Soundscape> = {
  "word-invasion": { mood: "space", ambience: [["space", 0.7]], shot: "laser", kill: "boom" },
  "zombie-survival": { mood: "horror", ambience: [["night", 0.5], ["wind", 0.5]], shot: "arrow", kill: "bones" },
  "word-tower-defense": { mood: "kingdom", ambience: [["outdoors", 0.5], ["wind", 0.25]], shot: "arrow", kill: "sword" },
  "gravity-typer": { mood: "space", ambience: [["space", 0.9]], shot: "laser", kill: "boom" },
  "runner-rush": { mood: "race", ambience: [["rain", 0.8], ["market", 0.35]], kill: "whoosh" },
  "type-runner": { mood: "adventure", ambience: [["night", 0.35], ["wind", 0.6]], kill: "whoosh" },
  "typing-restaurant": { mood: "kitchen", ambience: [["kitchen", 0.9], ["market", 0.4]], shot: "chop", kill: "bell" },
  "bubble-buffet": { mood: "festive", ambience: [["market", 0.4]], kill: "glass" },
  "falling-feast": { mood: "festive", ambience: [["night", 0.3], ["market", 0.35]], kill: "coin" },
  "word-muncher": { mood: "village", ambience: [["outdoors", 0.9]], kill: "chop" },
  "type-racer": { mood: "race", ambience: [] },
  "wizard-duel": { mood: "battle", ambience: [["fire", 0.6]] },
  "spell-brawler": { mood: "battle", ambience: [["market", 0.7]] },
  "typing-detective": { mood: "mystery", ambience: [["rain", 0.5]] },
};
export const soundscape = (slug: string): Soundscape => SOUNDSCAPES[slug] ?? { mood: "adventure", ambience: [] };
