"use client";

import { getArcadePrefs } from "@/lib/client/arcadePrefs";
import { Music, type Mood } from "./music";

/**
 * Game sounds: short recorded samples (Kenney, CC0 — public/arcade/v1/sfx) layered with synthesized sounds, through a
 * small room reverb. A sound that hasn't downloaded yet (or offline) falls back to its synthesized part, so games are
 * never silent. Music is generated live — see music.ts.
 */
export type Sfx =
  | "type" | "miss" | "kill" | "hit" | "power" | "boss" | "combo" | "win" | "lose" | "jump" | "coin" | "spell"
  | "sword" | "shield" | "arrow" | "laser" | "boom" | "magic" | "heal" | "door" | "chest" | "ghost" | "thunder" | "step"
  | "alarm" | "page" | "build" | "chop" | "sizzle" | "horn" | "bell" | "select" | "open" | "confirm" | "whoosh" | "glass"
  | "roar" | "heartbeat" | "skid" | "crash" | "creak" | "splash" | "land" | "bones" | "stamp" | "swing" | "error" | "firework";
export type Ambience = "rain" | "wind" | "fire" | "night" | "engine" | "market" | "space" | "outdoors" | "kitchen";

const SAMPLES = ["shot", "rapid", "boom", "hurt", "zap", "jump", "land", "coin", "smash", "fall", "engine", "skid", "crash", "place", "place2", "remove", "outdoors", "match", "tick1", "tick2", "tick3", "error", "confirm", "open", "page", "bong", "glass", "pluck", "select", "glitch", "latch"] as const;
type SampleName = (typeof SAMPLES)[number];
const EARLY: SampleName[] = ["tick1", "tick2", "tick3", "error", "coin", "match", "boom", "hurt", "smash", "select", "confirm", "open"];

const files = new Map<string, Promise<ArrayBuffer>>();
const fetchSample = (n: string) => {
  let p = files.get(n);
  if (!p) {
    p = fetch(`/arcade/v1/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n))));
    p.catch(() => files.delete(n));
    files.set(n, p);
  }
  return p;
};

export class SoundBank {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fx: GainNode | null = null;
  private wet: GainNode | null = null;
  private samples = new Map<string, AudioBuffer>();
  private asked = new Set<string>();
  private noiseBuf: AudioBuffer | null = null;
  private loops = new Map<string, { stop: () => void; set: (v: number, rate?: number) => void }>();
  private wantMood: Mood | null = null;
  music: Music | null = null;
  enabled = true;
  musicOn = true;
  volume = 0.5;
  musicVolume = 0.4;

  /** Read the visitor's saved sound settings. */
  applyPrefs() {
    const p = getArcadePrefs();
    this.enabled = p.sound;
    this.musicOn = p.music;
    this.volume = p.volume;
    this.musicVolume = p.musicVolume;
    if (this.master) this.master.gain.setTargetAtTime(0.9, this.ctx!.currentTime, 0.05);
    if (this.fx) this.fx.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx!.currentTime, 0.05);
    this.music?.setVolume(this.musicOn ? this.musicVolume : 0);
    if (this.musicOn && this.wantMood) this.playMusic(this.wantMood);
    if (!this.musicOn) this.music?.stop();
    return this;
  }

  private ensure(): AudioContext | null {
    if (typeof AudioContext === "undefined") return null;
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
        this.master = c.createGain();
        this.master.gain.value = 0.9;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        this.master.connect(comp).connect(c.destination);
        this.fx = c.createGain();
        this.fx.gain.value = this.enabled ? this.volume : 0;
        this.fx.connect(this.master);
        const conv = c.createConvolver();
        conv.buffer = impulse(c, 1.5, 2.6);
        this.wet = c.createGain();
        this.wet.gain.value = 0.32;
        this.wet.connect(conv).connect(this.fx);
        const len = c.sampleRate * 2;
        this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        for (const s of EARLY) void this.load(s);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private async load(n: string) {
    if (this.asked.has(n) || !this.ctx) return;
    this.asked.add(n);
    try {
      const b = await fetchSample(n);
      if (this.ctx) this.samples.set(n, await this.ctx.decodeAudioData(b.slice(0)));
    } catch {
      this.asked.delete(n);
    }
  }

  private smp(n: SampleName, gain = 0.5, rate = 1, wet = 0.2, delay = 0): boolean {
    const c = this.ctx!;
    const b = this.samples.get(n);
    if (!b) {
      void this.load(n);
      return false;
    }
    const s = c.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate;
    this.out(s, gain, wet);
    s.start(c.currentTime + delay);
    return true;
  }
  private out(node: AudioNode, gain: number, wet: number) {
    const g = this.ctx!.createGain();
    g.gain.value = gain;
    node.connect(g).connect(this.fx!);
    if (wet > 0) {
      const w = this.ctx!.createGain();
      w.gain.value = wet;
      g.connect(w).connect(this.wet!);
    }
    return g;
  }
  private tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.2, slideTo?: number, delay = 0, wet = 0.15) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    this.out(g, 1, wet);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  private noise(dur: number, gain = 0.25, from = 1200, o: { to?: number; type?: BiquadFilterType; q?: number; delay?: number; attack?: number; wet?: number } = {}) {
    const c = this.ctx!;
    const t = c.currentTime + (o.delay ?? 0);
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.type ?? "lowpass";
    f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(from, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const g = c.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + (o.attack ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g);
    this.out(g, 1, o.wet ?? 0.2);
    s.start(t, Math.random());
    s.stop(t + dur + 0.03);
  }

  play(s: Sfx, pitch = 1) {
    if (!this.enabled || !this.ensure()) return;
    const r = 0.94 + Math.random() * 0.12;
    switch (s) {
      case "type": {
        const n = (["tick1", "tick2", "tick3"] as const)[Math.floor(Math.random() * 3)]!;
        if (!this.smp(n, 0.4, r * (0.9 + pitch * 0.12), 0.04)) this.noise(0.03, 0.12, 3400, { type: "bandpass", wet: 0.02 });
        return this.tone(620 * pitch, 0.045, "triangle", 0.035, undefined, 0, 0.03);
      }
      case "miss": case "error":
        if (!this.smp("error", 0.32, 0.9, 0.05)) this.tone(160, 0.12, "square", 0.07, 90);
        return;
      case "kill": this.smp("smash", 0.42, r * 1.1, 0.2); this.noise(0.18, 0.16, 2600, { to: 300 }); return this.tone(420 * pitch, 0.14, "triangle", 0.09, 1250);
      case "hit": this.smp("hurt", 0.5, 0.8 * r, 0.25); this.noise(0.28, 0.32, 700, { to: 90 }); return this.tone(120, 0.32, "sine", 0.3, 42);
      case "power": [0, 0.07, 0.14, 0.21].forEach((d, i) => this.tone(587 * [1, 1.25, 1.5, 2][i]!, 0.26, "triangle", 0.1, undefined, d, 0.5)); return;
      case "boss": case "roar": this.tone(74, 1.3, "sawtooth", 0.2, 34, 0, 0.7); this.tone(111, 1.1, "square", 0.05, 52, 0.05, 0.6); return this.noise(1.2, 0.3, 480, { to: 90, attack: 0.15, wet: 0.7 });
      case "combo": this.smp("match", 0.35, 0.9 + pitch * 0.2, 0.3); return [0, 0.06].forEach((d, i) => this.tone(880 * pitch * (1 + i * 0.5), 0.18, "sine", 0.08, undefined, d, 0.4));
      case "win": this.smp("confirm", 0.4, 1, 0.4); [0, 0.13, 0.26, 0.39, 0.52].forEach((d, i) => this.tone([392, 494, 587, 784, 988][i]!, 0.5, "triangle", 0.12, undefined, d, 0.6)); return;
      case "lose": [0, 0.22, 0.44, 0.7].forEach((d, i) => this.tone([392, 349, 311, 196][i]!, 0.6, "triangle", 0.13, undefined, d, 0.6)); return;
      case "jump": if (!this.smp("jump", 0.4, r, 0.1)) this.tone(330, 0.16, "square", 0.05, 780); return;
      case "land": this.smp("land", 0.45, r, 0.1); return this.noise(0.09, 0.14, 500);
      case "coin": if (!this.smp("coin", 0.4, r * pitch, 0.25)) { this.tone(988, 0.06, "square", 0.05); this.tone(1318, 0.12, "square", 0.05, undefined, 0.06); } return;
      case "spell": this.noise(0.45, 0.13, 900, { to: 6000, type: "bandpass", q: 1.4, attack: 0.1, wet: 0.6 }); this.tone(300, 0.42, "sawtooth", 0.05, 1400, 0, 0.6); return this.tone(1200, 0.5, "sine", 0.05, 2600, 0.08, 0.7);
      case "magic": [0, 0.05, 0.1, 0.15, 0.2].forEach((d, i) => this.tone(1200 + i * 260 + Math.random() * 90, 0.35, "sine", 0.045, undefined, d, 0.8)); return this.noise(0.5, 0.05, 5000, { type: "highpass", wet: 0.8 });
      case "heal": [0, 0.09, 0.18].forEach((d, i) => this.tone([523, 659, 784][i]!, 0.6, "sine", 0.1, undefined, d, 0.8)); return;
      case "sword": this.noise(0.16, 0.2, 2200, { to: 7000, type: "bandpass", q: 1.2 }); this.tone(2380 * r, 0.42, "triangle", 0.05, 2300, 0.05, 0.5); this.tone(3560 * r, 0.3, "sine", 0.04, undefined, 0.05, 0.5); return this.noise(0.07, 0.24, 900, { delay: 0.05 });
      case "swing": case "whoosh": return this.noise(0.26, 0.17, 500, { to: 2600, type: "bandpass", q: 1.1, attack: 0.08 });
      case "shield": this.tone(520 * r, 0.3, "triangle", 0.12, 470, 0, 0.5); this.tone(1340 * r, 0.25, "sine", 0.05, undefined, 0, 0.5); return this.noise(0.08, 0.24, 1800);
      case "arrow": this.tone(210, 0.09, "triangle", 0.14, 90); return this.noise(0.22, 0.12, 3400, { to: 1200, type: "bandpass", delay: 0.02 });
      case "laser": if (!this.smp("shot", 0.34, r * pitch, 0.2)) this.tone(1400, 0.16, "sawtooth", 0.07, 220); return;
      case "boom": this.smp("boom", 0.5, 0.75 * r, 0.4); this.noise(0.8, 0.42, 900, { to: 60, wet: 0.6 }); return this.tone(90, 0.7, "sine", 0.36, 30);
      case "firework": this.noise(0.5, 0.05, 1500, { to: 5000, type: "bandpass", q: 4 }); this.noise(0.9, 0.24, 2400, { to: 200, delay: 0.5, wet: 0.7 }); return this.noise(0.8, 0.07, 6000, { type: "highpass", delay: 0.6, wet: 0.5 });
      case "door": this.noise(0.5, 0.2, 260, { to: 120, attack: 0.05 }); this.smp("latch", 0.4, 0.8, 0.3); return this.tone(66, 0.4, "sine", 0.24, 45, 0.35, 0.5);
      case "creak": return [0, 0.14, 0.3, 0.42].forEach((d, i) => this.tone(180 + i * 46 + Math.random() * 30, 0.17, "sawtooth", 0.028, 260 + i * 40, d, 0.8));
      case "chest": this.smp("open", 0.4, 0.8, 0.3); this.play("creak"); return [0.35, 0.43, 0.51].forEach((d, i) => this.tone([784, 988, 1175][i]!, 0.5, "triangle", 0.08, undefined, d, 0.7));
      case "ghost": this.tone(310, 1.5, "sine", 0.07, 180, 0, 1); this.tone(316, 1.5, "sine", 0.07, 196, 0.03, 1); return this.noise(1.3, 0.09, 700, { to: 1500, type: "bandpass", q: 6, attack: 0.4, wet: 1 });
      case "thunder": this.noise(0.12, 0.3, 5000); this.noise(2.6, 0.5, 520, { to: 50, delay: 0.05, attack: 0.03, wet: 0.8 }); return this.tone(46, 2, "sine", 0.24, 26, 0.1);
      case "step": return this.noise(0.06, 0.1, 420 + Math.random() * 200);
      case "bones": return [0, 0.05, 0.1, 0.17].forEach((d) => this.tone(700 + Math.random() * 900, 0.05, "triangle", 0.1, undefined, d + Math.random() * 0.02, 0.25));
      case "alarm": [0, 0.28].forEach((d) => { this.tone(740, 0.2, "square", 0.05, undefined, d); this.tone(560, 0.2, "square", 0.04, undefined, d + 0.13); }); return;
      case "page": if (!this.smp("page", 0.5, r, 0.1)) this.noise(0.16, 0.1, 3000, { type: "bandpass" }); return;
      case "stamp": this.noise(0.05, 0.3, 700); return this.tone(130, 0.12, "sine", 0.3, 70);
      case "build": this.smp(Math.random() < 0.5 ? "place" : "place2", 0.55, r, 0.2); return this.noise(0.1, 0.12, 900);
      case "chop": this.noise(0.035, 0.24, 2600, { type: "bandpass" }); return this.tone(230 * r, 0.06, "triangle", 0.13, 120);
      case "sizzle": return this.noise(0.9, 0.08, 5200, { type: "highpass", attack: 0.05, wet: 0.1 });
      case "horn": [0, 0.24].forEach((d) => { this.tone(392, 0.18, "sawtooth", 0.05, undefined, d); this.tone(494, 0.18, "sawtooth", 0.05, undefined, d); }); return;
      case "bell": this.tone(660, 1.8, "sine", 0.14, undefined, 0, 0.8); this.tone(1657, 1.1, "sine", 0.05, undefined, 0, 0.8); return this.tone(2636, 0.7, "sine", 0.025, undefined, 0, 0.8);
      case "select": if (!this.smp("select", 0.35, r, 0.1)) this.tone(660, 0.06, "triangle", 0.08); return;
      case "open": if (!this.smp("open", 0.4, 1, 0.2)) this.tone(440, 0.12, "triangle", 0.08, 880); return;
      case "confirm": if (!this.smp("confirm", 0.4, 1, 0.3)) this.tone(660, 0.2, "triangle", 0.1, 990); return;
      case "glass": if (!this.smp("glass", 0.5, r, 0.4)) this.tone(2200, 0.3, "sine", 0.1); return;
      case "heartbeat": this.tone(58, 0.16, "sine", 0.42, 40, 0, 0); return this.tone(52, 0.18, "sine", 0.32, 36, 0.24, 0);
      case "skid": if (!this.smp("skid", 0.3, r, 0.05)) this.noise(0.4, 0.1, 2400, { type: "bandpass", q: 3 }); return;
      case "crash": this.smp("crash", 0.6, r, 0.2); this.noise(0.4, 0.34, 1600, { to: 150 }); return this.tone(95, 0.3, "sine", 0.28, 40);
      case "splash": return this.noise(0.4, 0.2, 1400, { to: 400, attack: 0.02 });
    }
  }

  // ── background ────────────────────────────────────────
  /** Start (or change the level of) a looping background sound. */
  ambience(kind: Ambience, vol = 1, rate = 1) {
    if (!this.ensure()) return;
    const hit = this.loops.get(kind);
    if (hit) return hit.set(vol, rate);
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(this.fx!);
    const nodes: AudioScheduledSourceNode[] = [];
    const noise = (type: BiquadFilterType, f: number, q: number, gain: number, wob = 0) => {
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const gg = c.createGain();
      gg.gain.value = gain;
      if (wob) {
        const l = c.createOscillator();
        l.frequency.value = wob;
        const lg = c.createGain();
        lg.gain.value = f * 0.45;
        l.connect(lg).connect(fl.frequency);
        l.start();
        nodes.push(l);
      }
      s.connect(fl).connect(gg).connect(g);
      s.start(0, Math.random());
      nodes.push(s);
    };
    const osc = (type: OscillatorType, f: number, gain: number) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const gg = c.createGain();
      gg.gain.value = gain;
      o.connect(gg).connect(g);
      o.start();
      nodes.push(o);
      return o;
    };
    const sampled = (n: SampleName, gain: number) => {
      let dead = false;
      const go = () => {
        const b = this.samples.get(n);
        if (dead || !this.ctx || !b) return;
        const s = c.createBufferSource();
        s.buffer = b;
        s.loop = true;
        const gg = c.createGain();
        gg.gain.value = gain;
        s.connect(gg).connect(g);
        s.start();
        nodes.push(s);
      };
      if (this.samples.has(n)) go();
      else void this.load(n).then(go);
      return () => (dead = true);
    };
    let kill: (() => void) | null = null;
    switch (kind) {
      case "rain": noise("highpass", 2600, 0.5, 0.06); noise("lowpass", 700, 0.5, 0.08); break;
      case "wind": noise("bandpass", 420, 1.6, 0.22, 0.13); noise("bandpass", 900, 3, 0.05, 0.21); break;
      case "fire": noise("lowpass", 300, 0.7, 0.16, 1.7); noise("bandpass", 2400, 4, 0.02, 3.1); break;
      case "night": noise("bandpass", 4300, 26, 0.12, 0); noise("bandpass", 5100, 30, 0.09, 0); noise("lowpass", 260, 0.6, 0.06, 0.1); break;
      case "engine": kill = sampled("engine", 0.35); break;
      case "market": case "outdoors": kill = sampled("outdoors", 0.6); noise("bandpass", 600, 0.8, kind === "market" ? 0.07 : 0.03, 0.4); break;
      case "space": osc("sine", 55, 0.13); osc("sine", 82.7, 0.06); noise("lowpass", 180, 0.7, 0.14, 0.07); break;
      case "kitchen": noise("highpass", 4800, 0.6, 0.018); noise("lowpass", 340, 0.7, 0.05, 0.5); break;
    }
    const set = (v: number, rt = 1) => {
      g.gain.setTargetAtTime(v, c.currentTime, 0.35);
      if (kind === "engine") for (const n of nodes) if (n instanceof AudioBufferSourceNode) n.playbackRate.setTargetAtTime(rt, c.currentTime, 0.12);
    };
    set(vol, rate);
    this.loops.set(kind, {
      set,
      stop: () => {
        kill?.();
        g.gain.setTargetAtTime(0, c.currentTime, 0.2);
        for (const n of nodes) try { n.stop(c.currentTime + 1); } catch { /* already stopped */ }
      },
    });
  }
  stopAmbience(kind?: Ambience) {
    for (const [k, l] of [...this.loops]) if (!kind || k === kind) { l.stop(); this.loops.delete(k); }
  }

  playMusic(mood: Mood) {
    this.wantMood = mood;
    if (!this.musicOn || !this.ensure()) return;
    if (!this.music) {
      this.music = new Music(this.ctx!, this.master!);
      this.music.setVolume(this.musicVolume);
    }
    this.music.play(mood);
  }
  /** 0 = calm, 1 = full battle. */
  intensity(v: number) {
    this.music?.setIntensity(v);
  }
  pause(p: boolean) {
    if (!this.ctx) return;
    if (p) void this.ctx.suspend().catch(() => {});
    else void this.ctx.resume().catch(() => {});
  }

  dispose() {
    this.stopAmbience();
    this.music?.stop();
    this.music = null;
    this.wantMood = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.master = this.fx = this.wet = null;
    this.samples.clear();
    this.asked.clear();
  }
}

/** A decaying noise burst = a small stone room. */
export function impulse(c: BaseAudioContext, sec: number, decay: number) {
  const len = Math.floor(c.sampleRate * sec);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return b;
}
