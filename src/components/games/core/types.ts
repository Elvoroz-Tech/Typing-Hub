import type { SoundBank } from "./sfx";

export interface Entity {
  id: number;
  word: string;
  /** Remaining words for boss chains. */
  chain?: string[];
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  typed: number;
  hp: number;
  born: number;
  dead?: boolean;
  /** Per-game scratch data. */
  d: Record<string, number | string | boolean>;
}

export type ParticleShape = "dot" | "sq" | "spark" | "ring" | "smoke" | "glow" | "confetti" | "drop" | "star";
export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; gravity?: number;
  shape?: ParticleShape; rot?: number; vr?: number; drag?: number;
}
export interface Floater { x: number; y: number; text: string; life: number; color: string; size: number }

export interface GameState {
  t: number;
  w: number;
  h: number;
  dt: number;
  entities: Entity[];
  particles: Particle[];
  floaters: Floater[];
  score: number;
  combo: number;
  maxCombo: number;
  lives: number;
  maxLives: number;
  wave: number;
  waveKills: number;
  waveGoal: number;
  kills: number;
  correctChars: number;
  typedChars: number;
  errors: number;
  targetId: number | null;
  shake: number;
  freeze: number;
  shield: number;
  slow: number;
  charge: number; // 0..1 special meter
  coins: number;
  speedMul: number;
  spawnMul: number;
  bossActive: boolean;
  phase: "intro" | "play" | "wavebreak" | "over" | "won";
  banner: { text: string; sub?: string; life: number } | null;
  /** Game-specific state. */
  g: Record<string, number | string | boolean | number[]>;
  playerX: number;
  playerY: number;
  lastHitAt: number;
  hindi: boolean;
  /** Entities playing their death animation (drawn, not updated). */
  dying: { e: Entity; at: number; style: DeathStyle; dir: number }[];
  /** Time of the last correct keystroke (player recoil / muzzle flash). */
  shotAt: number;
  /** Reduced-motion mode: no shake, fewer particles, steady backgrounds. */
  calm: boolean;
  /** Accessibility text multiplier for canvas labels. */
  textScale: number;
  /** Set automatically when frames are slow: defs should skip optional ambience. */
  lowFx: boolean;
}

export type DeathStyle = "pop" | "fall" | "fade" | "burst" | "none";

export interface GameApi {
  spawn(opts: Partial<Entity> & { kind: string; minLen?: number; maxLen?: number; word?: string }): Entity | null;
  burst(x: number, y: number, color: string, n?: number, speed?: number, gravity?: number): void;
  float(x: number, y: number, text: string, color?: string, size?: number): void;
  shake(px: number): void;
  sfx: SoundBank;
  damage(n?: number): void;
  banner(text: string, sub?: string): void;
  word(minLen?: number, maxLen?: number): string;
  /** `n` different words for a boss chain / sentence (never repeats inside the chain). */
  sentence(words: number): string[];
  /**
   * A word from a themed list (dishes, sweets …) dealt like a deck: every item
   * appears once before any repeats, and its first letter is not already on screen.
   * Falls back to a general word when the whole list clashes.
   */
  themed(list: readonly string[], minLen?: number, maxLen?: number): string;
  rand(a: number, b: number): number;
  /** Expanding shockwave ring. */
  ring(x: number, y: number, color: string, radius?: number): void;
  /** Rising smoke / steam puffs. */
  puff(x: number, y: number, color?: string, n?: number): void;
  /** Bright additive sparks. */
  sparks(x: number, y: number, color: string, n?: number, speed?: number): void;
  /** Festive confetti. */
  confetti(x: number, y: number, n?: number): void;
}

export interface Character { name: string; role: string; color: string; draw?: "hero" | "villain" | "ally" }

export interface GameDef {
  slug: string;
  bg: [string, string];
  accent: string;
  lives: number;
  /** Story shown before play: who says what. */
  intro: { who: string; color: string; text: string }[];
  waveLines?: Record<number, { who: string; color: string; text: string }>;
  winWave?: number;
  bossEvery?: number;
  /** Kills needed to clear a wave. */
  waveGoal: (wave: number) => number;
  /** Base seconds between spawns at wave 1 / normal difficulty. */
  spawnEvery: (s: GameState) => number;
  maxAlive: (s: GameState) => number;
  setup?: (s: GameState, api: GameApi) => void;
  spawnOne: (s: GameState, api: GameApi) => void;
  spawnBoss?: (s: GameState, api: GameApi) => void;
  /** Move an entity; return true when it reaches the player (causes damage). */
  move: (e: Entity, s: GameState, dt: number, api: GameApi) => boolean;
  /** Pick the best target among entities starting with `ch` (default: most dangerous). */
  danger?: (e: Entity, s: GameState) => number;
  onType?: (e: Entity, s: GameState, api: GameApi) => void;
  onKill: (e: Entity, s: GameState, api: GameApi) => void;
  onReach?: (e: Entity, s: GameState, api: GameApi) => void;
  /** Penalty when finishing a "bad" word (e.g. thorn bubbles / wrong food). */
  isTrap?: (e: Entity) => boolean;
  update?: (s: GameState, dt: number, api: GameApi) => void;
  drawBg: (c: CanvasRenderingContext2D, s: GameState) => void;
  drawEntity: (c: CanvasRenderingContext2D, e: Entity, s: GameState, targeted: boolean) => void;
  drawPlayer: (c: CanvasRenderingContext2D, s: GameState) => void;
  drawFg?: (c: CanvasRenderingContext2D, s: GameState) => void;
  /** How a cleared entity leaves the screen (default "pop"). */
  deathStyle?: (e: Entity) => DeathStyle;
  /** Scale-in when an entity appears (default true). */
  spawnFx?: boolean;
  /** Extra effects drawn above entities and particles, below labels. */
  drawFx?: (c: CanvasRenderingContext2D, s: GameState) => void;
  /** Vignette strength 0..1 (default 0.45). */
  vignette?: number;
  /** Where the label sits relative to the entity. */
  labelOffset?: (e: Entity) => { x: number; y: number };
  hudExtra?: (s: GameState) => string | null;
  /** Optional key the player presses (Enter) to fire the special when charge is full. */
  special?: { label: string; use: (s: GameState, api: GameApi) => void };
}
