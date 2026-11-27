import type { GameDef } from "./core/types";
import { wordInvasion, zombieSurvival, gravityTyper, fortAkshar } from "./defs/shooters";
import { dhabaRush, bubbleBuffet, fallingFeast, wordMuncher } from "./defs/serve";
import { runnerRush, typeRunner } from "./defs/runners";

/** Canvas word-target games, keyed by slug. Race / duel / mystery have their own components. */
export const WORD_GAMES: Record<string, GameDef> = {
  "word-invasion": wordInvasion,
  "zombie-survival": zombieSurvival,
  "gravity-typer": gravityTyper,
  "word-tower-defense": fortAkshar,
  "typing-restaurant": dhabaRush,
  "bubble-buffet": bubbleBuffet,
  "falling-feast": fallingFeast,
  "word-muncher": wordMuncher,
  "runner-rush": runnerRush,
  "type-runner": typeRunner,
};
