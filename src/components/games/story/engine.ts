import * as THREE from "three";
import { Stage3D, type Actor } from "../core3d/stage";
import type { CharName, KitName, LoadedAssets } from "../core3d/assets";
import type { SoundBank, Sfx, Ambience } from "../core/sfx";
import type { Mood } from "../core/music";
import { WordDeck } from "../core/deck";
import type { Flag } from "./save";

/**
 * Story engine. A story is a list of chapters; a chapter is a list of scenes; a scene is an async function that reads
 * like a film script:
 *
 *   await d.say("veera", "Something moved behind that door.");
 *   const path = await d.choose([{ word: "door", label: "Open it" }, { word: "stairs", label: "Go up" }]);
 *   await d.battle({ foes: [...] });
 *
 * Everything the player does is typing: words float over things in the world, choices are typed by their key word (or
 * picked with 1-4 / a tap), sentences are typed in the dock. A scene is also the checkpoint after a defeat.
 */

export class Stopped extends Error {}
export class Defeat extends Error {
  constructor(readonly reason: string) { super(reason); }
}

export interface Target {
  id: number;
  word: string;
  typed: number;
  errors: number;
  start: number;
  /** World object the label follows. */
  at?: () => THREE.Vector3;
  color?: string;
  /** 1 → 0 countdown ring (optional). */
  life?: number;
  left?: number;
  kind: "world" | "choice" | "phrase";
  danger: number;
  done: (ok: boolean) => void;
  onKey?: (ok: boolean) => void;
  hitAt: number;
}
export interface Choice { word: string; label: string; hint?: string }
export interface Meter { id: string; label: string; value: number; max: number; color: string; low?: number }
export interface Speaker { name: string; color: string }
export interface StoryUi {
  line: { who: string; color: string; text: string; face?: string } | null;
  choices: { list: Choice[]; prompt?: string; left?: number } | null;
  phrase: { text: string; label: string; left?: number; from?: string } | null;
  meters: Meter[];
  objective: string;
  title: { over: string; text: string; sub?: string } | null;
  toast: string | null;
  bars: boolean;
  dark: number;
  items: string[];
}
export interface Scene { name: string; run: (d: Director) => Promise<void> }
export interface Chapter { title: string; place: string; blurb: string; scenes: Scene[] }
export interface StoryDef {
  slug: string;
  accent: string;
  kits: KitName[];
  chars: CharName[];
  cast: Record<string, Speaker>;
  /** Extra vocabulary mixed into battles. */
  words: string[];
  chapters: Chapter[];
  /** Shown when the last chapter is finished; picks an ending from the flags. */
  ending: (flags: Record<string, Flag>) => { title: string; text: string };
  howto: string;
  /** Runs before every scene: make sure meters exist. */
  setup?: (d: Director) => void;
}

export interface Foe {
  make: (d: Director) => Actor;
  /** Words needed (1 = one word). */
  hp?: number;
  speed?: number;
  /** Damage per hit. */
  power?: number;
  len?: [number, number];
  walk?: string;
  attack?: string;
  death?: string;
  from: [number, number];
  delay?: number;
  words?: string[];
  boss?: string;
  y?: number;
}
export interface BattleOpts {
  foes: Foe[];
  /** Where enemies go. */
  goal?: [number, number];
  /** Distance at which they attack. */
  reach?: number;
  max?: number;
  hero?: Actor;
  /** Clip for a finishing strike, and how it travels. */
  strike?: string;
  bolt?: string;
  color?: string;
  sfx?: Sfx;
  onKill?: (left: number) => void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class Director {
  readonly ui: StoryUi = { line: null, choices: null, phrase: null, meters: [], objective: "", title: null, toast: null, bars: false, dark: 1, items: [] };
  readonly targets: Target[] = [];
  readonly floaters: { x: number; y: number; text: string; color: string; life: number; size: number }[] = [];
  lock: Target | null = null;
  flags: Record<string, Flag> = {};
  chars = 0;
  keys = 0;
  errs = 0;
  readonly trace: { ok: number[]; err: number[]; missed: Record<string, number> } = { ok: [], err: [], missed: {} };
  combo = 0;
  bestCombo = 0;
  defeats = 0;
  kills = 0;
  t = 0;
  /** Seconds in which the player had something to type (WPM is measured on this, not on dialogue). */
  active = 0;
  private stopped = false;
  private id = 1;
  private timers = new Set<{ t: number; go: () => void }>();
  private kills_: Set<(e: Error) => void> = new Set();
  private deck: WordDeck;
  private listeners = new Set<() => void>();
  private advance: (() => void) | null = null;
  private faces = new Map<string, string>();
  private speakers = new Map<string, Actor>();
  private hurtAt = -9;

  constructor(readonly def: StoryDef, readonly st: Stage3D, readonly sfx: SoundBank, words: string[], readonly k: { time: number; dmg: number; name: "easy" | "normal" | "hard" }) {
    this.deck = new WordDeck([...def.words, ...words]);
  }

  // ── plumbing ──────────────────────────────────────────
  subscribe(f: () => void) { this.listeners.add(f); return () => void this.listeners.delete(f); }
  changed() { for (const f of this.listeners) f(); }
  private race<T>(f: (ok: (v: T) => void) => (() => void) | void): Promise<T> {
    if (this.stopped) return Promise.reject(new Stopped());
    return new Promise<T>((ok, bad) => {
      let clean: (() => void) | void;
      const kill = (e: Error) => { this.kills_.delete(kill); clean?.(); bad(e); };
      this.kills_.add(kill);
      clean = f((v) => { this.kills_.delete(kill); ok(v); });
    });
  }
  /** Await something from the stage, still stoppable. */
  until<T>(p: Promise<T>): Promise<T> { return this.race<T>((ok) => { void p.then(ok, () => {}); }); }
  private abort(e: Error) { for (const k of [...this.kills_]) k(e); this.kills_.clear(); }
  stop() { this.stopped = true; this.abort(new Stopped()); this.targets.length = 0; this.listeners.clear(); }
  /** Lose the scene; the shell offers to retry it. */
  defeat(reason: string) { this.abort(new Defeat(reason)); }
  resetScene() {
    this.targets.length = 0;
    this.lock = null;
    this.timers.clear();
    this.advance = null;
    this.floaters.length = 0;
    this.speakers.clear();
    this.faces.clear();
    Object.assign(this.ui, { line: null, choices: null, phrase: null, objective: "", title: null, toast: null, bars: false, dark: 1 });
    this.st.clear();
    this.st.sway = true;
    this.sfx.stopAmbience();
    this.changed();
  }
  tick(dt: number) {
    this.t += dt;
    if (this.targets.length) this.active += dt;
    for (const x of [...this.timers]) if ((x.t -= dt) <= 0) { this.timers.delete(x); x.go(); }
    for (const t of [...this.targets]) if (t.left !== undefined && t.life) {
      t.left -= dt;
      if (t.left <= 0) { this.drop(t); t.done(false); }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) { const f = this.floaters[i]!; f.life -= dt; f.y -= dt * 46; if (f.life <= 0) this.floaters.splice(i, 1); }
    const p = this.targets.find((t) => t.kind === "phrase");
    if (this.ui.phrase && p?.left !== undefined) { const s = Math.ceil(p.left); if (s !== this.ui.phrase.left) { this.ui.phrase.left = s; this.changed(); } }
    const c = this.targets.find((t) => t.kind === "choice" && t.left !== undefined);
    if (this.ui.choices && c?.left !== undefined) { const s = Math.ceil(c.left); if (s !== this.ui.choices.left) { this.ui.choices.left = s; this.changed(); } }
  }

  // ── typing ────────────────────────────────────────────
  type(ch: string) {
    if (this.ui.line && !this.targets.length) { if (ch === " ") this.next(); return; }
    if (!this.targets.length) return;
    if (this.ui.choices && /^[1-4]$/.test(ch) && !this.lock) return this.pick(Number(ch) - 1);
    let t = this.lock && this.targets.includes(this.lock) ? this.lock : null;
    const phrase = this.targets.find((x) => x.kind === "phrase");
    if (!t) {
      const low = ch.toLowerCase();
      t = this.targets.filter((x) => x.kind !== "phrase" && x.typed === 0 && x.word[0]!.toLowerCase() === low).sort((a, b) => b.danger - a.danger)[0] ?? null;
      // a phrase keeps its place while you deal with something urgent in the world
      if (phrase && (!t || (phrase.typed > 0 && phrase.word[phrase.typed] === ch && !this.targets.some((x) => x.kind === "world" && x.danger > 5)))) t = phrase;
      if (t && t.kind !== "phrase") { this.lock = t; t.start = this.t; }
      if (t?.kind === "phrase" && !t.start) t.start = this.t;
    }
    if (ch === " " && (!t || t.word[t.typed] !== " ")) return; // a stray space is never an error
    this.keys++;
    const want = t?.word[t.typed];
    const ok = !!want && (t!.kind === "choice" ? want.toLowerCase() === ch.toLowerCase() : want === ch);
    if (!ok) {
      this.errs++;
      if (t) t.errors++;
      this.trace.err.push(this.active * 1000);
      if (want) this.trace.missed[want] = (this.trace.missed[want] ?? 0) + 1;
      this.combo = 0;
      this.sfx.play("miss");
      t?.onKey?.(false);
      this.changed();
      return;
    }
    this.chars++;
    this.trace.ok.push(this.active * 1000);
    t!.typed++;
    t!.hitAt = this.t;
    this.sfx.play("type", 1 + (t!.typed % 14) * 0.03);
    t!.onKey?.(true);
    if (t!.typed >= t!.word.length) {
      this.chars++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.drop(t!);
      t!.done(true);
    }
    this.changed();
  }
  release() { if (this.lock) { this.lock.typed = 0; this.lock = null; this.changed(); } }
  private drop(t: Target) {
    const i = this.targets.indexOf(t);
    if (i >= 0) this.targets.splice(i, 1);
    if (this.lock === t) this.lock = null;
  }
  private add(t: Partial<Target> & Pick<Target, "word" | "kind" | "done">): Target {
    const o: Target = { id: this.id++, typed: 0, errors: 0, start: 0, danger: 0, hitAt: -9, ...t };
    this.targets.push(o);
    return o;
  }
  /** A word whose first letter is not on screen yet. */
  word(min = 3, max = 7, list?: string[]): string {
    const used = new Set(this.targets.map((t) => t.word[0]!.toLowerCase()));
    if (list) { const ok = list.filter((w) => !used.has(w[0]!.toLowerCase())); if (ok.length) return ok[Math.floor(Math.random() * ok.length)]!; }
    return this.deck.next((w) => /^[a-z]+$/.test(w) && w.length >= min && w.length <= max && !used.has(w[0]!)) ?? this.deck.next((w) => !used.has(w[0]!)) ?? "type";
  }

  // ── script helpers ────────────────────────────────────
  wait(sec: number): Promise<void> { return this.race((ok) => { const x = { t: sec, go: () => ok() }; this.timers.add(x); return () => this.timers.delete(x); }); }
  async fade(to: 0 | 1, sec = 0.7) { this.ui.dark = to; this.changed(); await this.wait(sec); }
  async title(over: string, text: string, sub?: string, sec = 2.8) { this.ui.title = { over, text, sub }; this.changed(); await this.wait(sec); this.ui.title = null; this.changed(); await this.wait(0.4); }
  objective(text: string) { this.ui.objective = text; if (text) this.sfx.play("page"); this.changed(); }
  toast(text: string) { this.ui.toast = text; this.changed(); const x = { t: 2.6, go: () => { if (this.ui.toast === text) { this.ui.toast = null; this.changed(); } } }; this.timers.add(x); }
  music(m: Mood, level = 0.35) { this.sfx.playMusic(m); this.sfx.intensity(level); }
  sound(s: Sfx) { this.sfx.play(s); }
  air(a: Ambience, v = 0.6) { this.sfx.ambience(a, v); }
  /** Link a cast id to an actor so dialogue shows a live portrait. */
  as(who: string, a: Actor) { this.speakers.set(who, a); return a; }
  item(name: string, on = true) { this.ui.items = on ? [...new Set([...this.ui.items, name])] : this.ui.items.filter((x) => x !== name); this.flags[`item:${name}`] = on; if (on) { this.sound("chest"); this.toast(`Received: ${name}`); } this.changed(); }
  has(name: string) { return !!this.flags[`item:${name}`]; }

  say(who: string, text: string): Promise<void> {
    const c = this.def.cast[who] ?? { name: who, color: "#d8dcf0" };
    const a = this.speakers.get(who);
    if (a && a.alive && !this.faces.has(who)) { const f = this.portrait(a); if (f) this.faces.set(who, f); }
    this.ui.line = { who: c.name, color: c.color, text, face: this.faces.get(who) };
    this.sound("select");
    if (a?.alive && !a.moving && text.length > 30 && Math.random() < 0.4) void a.play("Interact", { speed: 0.9 });
    this.changed();
    return this.race((ok) => {
      this.advance = () => { this.advance = null; this.ui.line = null; this.changed(); ok(); };
      return () => { this.advance = null; };
    });
  }
  /** Continue the dialogue (Enter, Space, click, tap). */
  next() { this.advance?.(); }

  choose(list: Choice[], o: { prompt?: string; sec?: number; fallback?: number } = {}): Promise<number> {
    if (process.env.NODE_ENV !== "production" && new Set(list.map((c) => c.word[0])).size < list.length) console.error(`choose(): two options start with the same letter: ${list.map((c) => c.word).join(", ")}`);
    this.ui.choices = { list, prompt: o.prompt, left: o.sec ? Math.ceil(o.sec * this.k.time) : undefined };
    this.sound("open");
    const mine: Target[] = [];
    const p = this.race<number>((ok) => {
      const end = (i: number) => { for (const m of mine) this.drop(m); this.ui.choices = null; this.changed(); this.sound("confirm"); ok(i); };
      list.forEach((c, i) => mine.push(this.add({ word: c.word, kind: "choice", danger: -1, left: o.sec ? o.sec * this.k.time : undefined, life: o.sec ? 1 : undefined, done: (good) => { if (good) end(i); else if (this.ui.choices) end(o.fallback ?? 0); } })));
      return () => { for (const m of mine) this.drop(m); this.ui.choices = null; };
    });
    this.changed();
    return p;
  }
  pick(i: number) {
    const c = this.ui.choices?.list[i];
    const t = c && this.targets.find((x) => x.kind === "choice" && x.word === c.word);
    if (t) t.done(true);
  }

  /** Type a sentence in the dock. Returns how it went; `ok` is false when time ran out. */
  phrase(text: string, o: { label?: string; sec?: number; from?: string; onKey?: (ok: boolean) => void } = {}): Promise<{ ok: boolean; errors: number; wpm: number; acc: number }> {
    const sec = o.sec ? o.sec * this.k.time : undefined;
    this.ui.phrase = { text, label: o.label ?? "Type this", left: sec ? Math.ceil(sec) : undefined, from: o.from };
    const p = this.race<{ ok: boolean; errors: number; wpm: number; acc: number }>((ok) => {
      const t: Target = this.add({ word: text, kind: "phrase", left: sec, life: sec ? 1 : undefined, onKey: o.onKey, done: (good) => {
        this.ui.phrase = null;
        const s = Math.max(0.5, this.t - (t.start || this.t));
        if (good) this.sound("confirm");
        this.changed();
        ok({ ok: good, errors: t.errors, wpm: Math.round((t.typed / 5) * (60 / s)), acc: Math.round((t.typed / Math.max(1, t.typed + t.errors)) * 100) });
      } });
      return () => { this.drop(t); this.ui.phrase = null; };
    });
    this.changed();
    return p;
  }

  /** One word attached to a place in the world. Resolves true when typed, false when `sec` runs out. */
  tag(at: THREE.Object3D | (() => THREE.Vector3) | [number, number, number], word: string, o: { sec?: number; color?: string; danger?: number; onKey?: (ok: boolean) => void } = {}): Promise<boolean> {
    const tmp = V(0, 0, 0);
    const pos = typeof at === "function" ? at : Array.isArray(at) ? () => tmp.set(...at) : () => at.getWorldPosition(tmp);
    const sec = o.sec ? o.sec * this.k.time : undefined;
    return this.race<boolean>((ok) => { const t = this.add({ word, kind: "world", at: pos, color: o.color, danger: o.danger ?? 1, left: sec, life: sec, onKey: o.onKey, done: ok }); return () => this.drop(t); });
  }

  // ── health & meters ───────────────────────────────────
  meter(id: string, patch: Partial<Meter>): Meter {
    let m = this.ui.meters.find((x) => x.id === id);
    if (!m) { m = { id, label: id, value: 100, max: 100, color: "#ff6b80", ...patch }; this.ui.meters.push(m); }
    else Object.assign(m, patch);
    m.value = Math.max(0, Math.min(m.max, m.value));
    this.changed();
    return m;
  }
  get(id: string) { return this.ui.meters.find((m) => m.id === id)?.value ?? 0; }
  change(id: string, by: number) { const m = this.meter(id, { value: this.get(id) + by }); return m.value; }
  hurt(n: number, why = "You were overwhelmed.") {
    this.hurtAt = this.t;
    this.st.shake(0.4);
    this.sound("hit");
    if (this.change("hp", -Math.round(n * this.k.dmg)) <= 0) this.defeat(why);
  }
  get hurtFlash() { return Math.max(0, 1 - (this.t - this.hurtAt) / 0.4); }
  float(p: THREE.Vector3, text: string, color = "#ffffff", size = 20) { const q = this.st.project(p); if (q.ok) this.floaters.push({ x: q.x, y: q.y, text, color, life: 1, size }); }

  /** A magic bolt / arrow from one point to another. */
  async shoot(from: THREE.Vector3, to: () => THREE.Vector3, color = "#ffd36b", sec = 0.22, size = 0.24) {
    const g = new THREE.Group();
    this.st.mesh(new THREE.IcosahedronGeometry(size, 0), this.st.mat(color, { glow: 1.8 }), 0, 0, 0, { parent: g, shadow: false });
    g.add(this.st.sprite(color, size * 8, 0.9));
    g.position.copy(from);
    this.st.world.add(g);
    let t = 0;
    await this.race<void>((ok) => {
      const off = this.st.onTick((dt) => { t += dt / sec; g.position.lerpVectors(from, to(), Math.min(1, t)); this.st.emit(g.position, color, 1, { speed: 0.6, g: 0, size: size * 1.2, life: 0.3 }); if (t >= 1) { off(); g.removeFromParent(); ok(); } });
      return () => { off(); g.removeFromParent(); };
    });
  }

  // ── combat ────────────────────────────────────────────
  battle(o: BattleOpts): Promise<void> {
    const goal = V(o.goal?.[0] ?? 0, 0, o.goal?.[1] ?? 0);
    const reach = o.reach ?? 1.9;
    const queue = [...o.foes];
    const live = new Set<{ a: Actor; f: Foe; hp: number; t?: Target; cool: number; dead: boolean }>();
    let clock = 0;
    this.sfx.intensity(0.8);
    return this.race<void>((ok) => {
      const give = (e: typeof live extends Set<infer X> ? X : never) => {
        const [a, b] = e.f.len ?? [3, 7];
        e.t = this.add({ word: this.word(a, b, e.f.words), kind: "world", at: () => e.a.head(), danger: 2, color: e.f.boss ? "#ff8fa3" : undefined, onKey: () => {}, done: () => hit(e) });
        this.changed();
      };
      const hit = (e: typeof live extends Set<infer X> ? X : never) => {
        e.hp--;
        const h = o.hero;
        const chest = () => e.a.root.position.clone().add(V(0, e.a.height * 0.55, 0));
        if (h) { h.face(e.a.root.position.x, e.a.root.position.z); void h.play(o.strike ?? "1H_Melee_Attack_Slice_Diagonal", { speed: 1.6 }); }
        const land = () => {
          if (!e.a.alive) return;
          this.sound(o.sfx ?? "sword");
          this.st.emit(chest(), o.color ?? "#ffe0a0", e.f.boss ? 30 : 16, { speed: 4.5 });
          this.st.shake(e.hp <= 0 ? 0.22 : 0.12, 0.2);
          if (e.hp > 0) {
            // every word pushes a strong enemy back, so a slow typist can still win
            void e.a.play("Hit_A");
            const p = e.a.root.position;
            const L = Math.hypot(p.x - goal.x, p.z - goal.z) || 1;
            const push = 2.4 * Math.min(1, e.a.height / 2);
            p.x += ((p.x - goal.x) / L) * push;
            p.z += ((p.z - goal.z) / L) * push;
            e.cool = Math.max(e.cool, 1.4);
            return;
          }
          this.kills++;
          void e.a.play(e.f.death ?? "Death_A", { hold: true, speed: 1.3 });
          this.sound("bones");
          this.float(e.a.head(), this.combo > 4 ? `×${this.combo}` : "Down!", "#ffd36b", 20);
          setTimeout(() => e.a.alive && e.a.remove(), 1500);
        };
        if (o.bolt && h) void this.shoot(h.root.position.clone().add(V(0, 1.5, 0)), chest, o.bolt).then(land, () => {});
        else setTimeout(land, 150);
        if (e.hp > 0) { e.t = undefined; const x = { t: 0.25, go: () => { if (!e.dead) give(e); } }; this.timers.add(x); if (e.f.boss) this.meter("boss", { value: e.hp }); }
        else {
          e.dead = true;
          e.a.stop();
          live.delete(e);
          if (e.f.boss) this.ui.meters = this.ui.meters.filter((m) => m.id !== "boss");
          o.onKill?.(live.size + queue.length);
          if (!live.size && !queue.length) { off(); this.sfx.intensity(0.35); const x = { t: 0.9, go: () => ok() }; this.timers.add(x); }
        }
      };
      const off = this.st.onTick((dt) => {
        clock += dt;
        for (let i = 0; i < queue.length && live.size < (o.max ?? 4); i++) {
          const f = queue[i]!;
          if ((f.delay ?? 0) > clock && live.size) continue;
          queue.splice(i--, 1);
          const a = f.make(this).at(f.from[0], f.from[1], 0, f.y ?? 0);
          a.face(goal.x, goal.z);
          const e = { a, f, hp: f.hp ?? 1, cool: 0.6, dead: false } as { a: Actor; f: Foe; hp: number; t?: Target; cool: number; dead: boolean };
          live.add(e);
          if (f.boss) { this.meter("boss", { label: f.boss, value: e.hp, max: e.hp, color: "#ff5c8a" }); this.sound("roar"); }
          give(e);
        }
        for (const e of live) {
          const p = e.a.root.position;
          const dx = goal.x - p.x;
          const dz = goal.z - p.z;
          const dist = Math.hypot(dx, dz);
          const near = reach + (e.f.boss ? 1 : 0);
          if (dist > near) {
            const v = (e.f.speed ?? 1.1) * (2 - this.k.time) * dt;
            p.x += (dx / dist) * v;
            p.z += (dz / dist) * v;
            e.a.root.rotation.y = Math.atan2(dx, dz);
            e.a.idle(e.f.walk ?? "Walking_A", 0.2, 1);
            if (e.t) e.t.danger = 3 + 10 / Math.max(1, dist);
          } else {
            e.a.idle("Idle");
            if (e.t) e.t.danger = 10;
            e.cool -= dt;
            if (e.cool <= 0) {
              e.cool = 2.6 * this.k.time;
              void e.a.play(e.f.attack ?? "1H_Melee_Attack_Chop", { speed: 1.2 });
              const x = { t: 0.35, go: () => { if (e.dead) return; if (o.hero) void o.hero.play("Hit_A"); this.combo = 0; this.hurt(e.f.power ?? 10); } };
              this.timers.add(x);
            }
          }
        }
      });
      return () => { off(); for (const e of live) if (e.t) this.drop(e.t); this.ui.meters = this.ui.meters.filter((m) => m.id !== "boss"); };
    });
  }

  // ── portraits ─────────────────────────────────────────
  /** Take a head-and-shoulders photo of an actor for the dialogue box. */
  private portrait(a: Actor): string | undefined {
    const r = this.st.renderer;
    if (!r) return undefined;
    try {
      const cam = new THREE.PerspectiveCamera(30, this.st.w / this.st.h, 0.1, 80);
      const h = a.root.getWorldPosition(V(0, 0, 0));
      const ry = a.root.rotation.y + 0.35;
      const s = a.height / 2.3;
      cam.position.set(h.x + Math.sin(ry) * 3.1 * s, h.y + 1.85 * s, h.z + Math.cos(ry) * 3.1 * s);
      cam.lookAt(h.x, h.y + 1.6 * s, h.z);
      r.render(this.st.scene, cam);
      const c = document.createElement("canvas");
      c.width = c.height = 144;
      const src = r.domElement;
      const k = Math.min(src.width, src.height);
      c.getContext("2d")!.drawImage(src, (src.width - k) / 2, (src.height - k) / 2, k, k, 0, 0, 144, 144);
      return c.toDataURL("image/jpeg", 0.85);
    } catch {
      return undefined;
    }
  }
}

/** Prepare a stage + director (used by the React shell). */
export function openStory(def: StoryDef, canvas: HTMLCanvasElement, assets: LoadedAssets, level: ConstructorParameters<typeof Stage3D>[1], sfx: SoundBank, words: string[], difficulty: "easy" | "normal" | "hard") {
  const st = new Stage3D(canvas, level);
  st.useAssets(assets);
  const k = { easy: { time: 1.45, dmg: 0.6 }, normal: { time: 1, dmg: 1 }, hard: { time: 0.78, dmg: 1.35 } }[difficulty];
  return new Director(def, st, sfx, words, { ...k, name: difficulty });
}
