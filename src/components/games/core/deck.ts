/**
 * Word supply for games — "shuffle bag" + recent memory.
 *
 * Plain `Math.random()` picks from a few hundred words repeat within seconds
 * (birthday paradox: ~50% chance of a repeat after 20 picks from 270 words).
 * A deck deals every word once in random order before reshuffling, and a
 * short memory stops a word from reappearing right after a reshuffle.
 * Filters (length, first letter not already on screen) are applied while
 * dealing, so the Z-Type "unique first letter" rule still holds.
 */
export class WordDeck {
  private readonly pool: string[];
  private bag: string[] = [];
  private readonly recent: string[] = [];
  private readonly recentSet = new Set<string>();
  private readonly memory: number;

  constructor(words: readonly string[], memory?: number) {
    this.pool = [...new Set(words.filter(Boolean))];
    // Remember most of the pool (small themed lists) but never more than 120 words.
    this.memory = memory ?? Math.max(0, Math.min(120, Math.floor(this.pool.length * 0.6)));
  }

  get size() {
    return this.pool.length;
  }

  private refill() {
    const a = [...this.pool];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    this.bag = a;
  }

  private remember(w: string) {
    if (!this.memory) return;
    this.recent.push(w);
    this.recentSet.add(w);
    while (this.recent.length > this.memory) this.recentSet.delete(this.recent.shift()!);
  }

  /** Next word that passes `accept`. Falls back gracefully when nothing fits. */
  next(accept: (w: string) => boolean = () => true): string | null {
    if (!this.pool.length) return null;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = this.bag.length - 1; i >= 0; i--) {
        const w = this.bag[i]!;
        if (this.recentSet.has(w) || !accept(w)) continue;
        this.bag.splice(i, 1);
        this.remember(w);
        return w;
      }
      this.refill();
    }
    // Everything acceptable was used recently — allow a recent word, oldest first.
    for (const w of this.recent) {
      if (accept(w)) {
        this.remember(w);
        return w;
      }
    }
    return null;
  }

  /** `n` different words in a row (boss chains, sentences). */
  many(n: number, accept: (w: string) => boolean = () => true): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      const w = this.next((x) => !seen.has(x) && accept(x));
      if (!w) break;
      seen.add(w);
      out.push(w);
    }
    return out;
  }
}

/** Speed presets offered on every game launcher (multiply the difficulty's values). */
export type GamePace = "relaxed" | "normal" | "fast" | "turbo";
export const PACES: { id: GamePace; label: string; hi: string; spawn: number; speed: number }[] = [
  { id: "relaxed", label: "Relaxed", hi: "आराम से", spawn: 1.3, speed: 0.85 },
  { id: "normal", label: "Normal", hi: "सामान्य", spawn: 1, speed: 1 },
  { id: "fast", label: "Fast", hi: "तेज़", spawn: 0.72, speed: 1.18 },
  { id: "turbo", label: "Turbo", hi: "टर्बो", spawn: 0.52, speed: 1.38 },
];
export const paceOf = (p?: GamePace) => PACES.find((x) => x.id === p) ?? PACES[1]!;
