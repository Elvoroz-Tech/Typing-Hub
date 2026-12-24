import { impulse } from "./sfx";

/**
 * Live background music. Nothing is downloaded or looped from a file: a small sequencer plays a tanpura drone, plucked
 * strings, bansuri, tabla/dhol, bass and pads in a raga chosen per mood, and adds or removes layers as the action
 * rises and falls (`setIntensity`). Melodies are short motifs that repeat and vary, so it sounds composed, not random.
 */
export type Mood = "adventure" | "battle" | "mystery" | "horror" | "space" | "kitchen" | "festive" | "race" | "village" | "kingdom";

interface Style {
  bpm: number;
  sa: number; // tonic in Hz
  /** semitones above Sa (raga-like scales) */
  scale: number[];
  lead: "sitar" | "flute" | "bell" | "santoor";
  drums: "tabla" | "dhol" | "heart" | "synth" | "none";
  bass: number[]; // scale steps, one per half bar
  density: number;
  drone: number;
  pad: number;
  swing?: number;
}
export const STYLES: Record<Mood, Style> = {
  adventure: { bpm: 98, sa: 146.8, scale: [0, 2, 3, 5, 7, 9, 10], lead: "sitar", drums: "tabla", bass: [0, 0, 5, 4], density: 0.5, drone: 0.7, pad: 0.35 },
  battle: { bpm: 132, sa: 146.8, scale: [0, 1, 4, 5, 7, 8, 11], lead: "sitar", drums: "dhol", bass: [0, 0, 1, 0], density: 0.62, drone: 0.5, pad: 0.45 },
  mystery: { bpm: 78, sa: 130.8, scale: [0, 1, 4, 6, 7, 8, 11], lead: "santoor", drums: "none", bass: [0, 4, 0, 1], density: 0.3, drone: 0.8, pad: 0.6 },
  horror: { bpm: 62, sa: 98, scale: [0, 1, 3, 6, 8, 11], lead: "bell", drums: "heart", bass: [0, 0, 1, 0], density: 0.18, drone: 0.5, pad: 0.9 },
  space: { bpm: 88, sa: 130.8, scale: [0, 2, 4, 6, 7, 9, 11], lead: "bell", drums: "synth", bass: [0, 3, 1, 4], density: 0.45, drone: 0.25, pad: 0.85 },
  kitchen: { bpm: 112, sa: 174.6, scale: [0, 2, 4, 5, 7, 9, 10], lead: "santoor", drums: "tabla", bass: [0, 4, 3, 4], density: 0.55, drone: 0.4, pad: 0.15, swing: 0.16 },
  festive: { bpm: 122, sa: 174.6, scale: [0, 2, 4, 7, 9], lead: "flute", drums: "dhol", bass: [0, 0, 3, 2], density: 0.56, drone: 0.45, pad: 0.25 },
  race: { bpm: 142, sa: 146.8, scale: [0, 2, 3, 5, 7, 8, 11], lead: "sitar", drums: "dhol", bass: [0, 5, 3, 4], density: 0.6, drone: 0.3, pad: 0.35 },
  village: { bpm: 90, sa: 164.8, scale: [0, 2, 4, 5, 7, 9, 11], lead: "flute", drums: "tabla", bass: [0, 3, 0, 4], density: 0.4, drone: 0.7, pad: 0.3 },
  kingdom: { bpm: 94, sa: 146.8, scale: [0, 2, 4, 6, 7, 9, 11], lead: "santoor", drums: "tabla", bass: [0, 4, 1, 4], density: 0.46, drone: 0.65, pad: 0.4 },
};

/** Karplus–Strong plucked string, one buffer re-pitched for every note. `buzz` gives the sitar's jawari. */
function pluckBuffer(c: BaseAudioContext, freq: number, sec: number, damp: number, buzz: number) {
  const sr = c.sampleRate;
  const n = Math.floor(sr * sec);
  const N = Math.round(sr / freq);
  const ring = Float32Array.from({ length: N }, () => Math.random() * 2 - 1);
  // soften the pick
  for (let k = 0; k < 2; k++) for (let i = 1; i < N; i++) ring[i] = (ring[i]! + ring[i - 1]!) / 2;
  const b = c.createBuffer(1, n, sr);
  const d = b.getChannelData(0);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[p]!;
    const nx = ring[(p + 1) % N]!;
    ring[p] = (a + nx) * 0.5 * damp;
    d[i] = buzz ? a * (1 - buzz) + Math.tanh(a * 6) * buzz * 0.35 : a;
    p = (p + 1) % N;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]!));
  const f = Math.floor(sr * 0.05);
  for (let i = 0; i < n; i++) d[i] = (d[i]! / (peak || 1)) * (i > n - f ? (n - i) / f : 1);
  return b;
}

const BASE = 220;

export class Music {
  private out: GainNode;
  private wet: GainNode;
  private sitar: AudioBuffer;
  private string: AudioBuffer;
  private noise: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | null = null;
  private mood: Mood | null = null;
  private next = 0;
  private step = 0;
  private level = 0.35;
  private target = 0.35;
  private motif: (number | null)[] = [];
  private alt: (number | null)[] = [];
  private vol = 0.4;

  constructor(private c: BaseAudioContext, dest: AudioNode) {
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    const conv = c.createConvolver();
    conv.buffer = impulse(c, 2.6, 2.2);
    this.wet = c.createGain();
    this.wet.gain.value = 0.55;
    this.wet.connect(conv).connect(this.out);
    this.sitar = pluckBuffer(c, BASE, 2.4, 0.9965, 0.55);
    this.string = pluckBuffer(c, BASE, 3.2, 0.9985, 0.12);
    const len = Math.floor(c.sampleRate * 0.5);
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(v: number) {
    this.vol = v;
    if (this.mood) this.out.gain.setTargetAtTime(v * 1.5, this.c.currentTime, 0.4);
  }
  setIntensity(v: number) {
    this.target = Math.max(0, Math.min(1, v));
  }
  play(mood: Mood) {
    if (this.mood === mood && this.timer) return;
    this.mood = mood;
    this.motif = this.phrase();
    this.alt = this.phrase();
    this.step = 0;
    this.next = this.c.currentTime + 0.15;
    this.out.gain.cancelScheduledValues(this.c.currentTime);
    this.out.gain.setTargetAtTime(this.vol * 1.5, this.c.currentTime, 0.8);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.pump(), 60);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.mood = null;
    this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.25);
  }
  /** Schedule everything up to `ahead` seconds (exposed for offline rendering in tests). */
  pump(ahead = 0.28) {
    if (!this.mood) return;
    const s = STYLES[this.mood];
    const now = this.c.currentTime;
    if (this.next < now - 0.5) this.next = now + 0.05; // tab was asleep
    while (this.next < now + ahead) {
      const sixteenth = 60 / s.bpm / 4;
      const swing = this.step % 2 ? (s.swing ?? 0) * sixteenth : 0;
      this.level += (this.target - this.level) * 0.06;
      this.tick(s, this.step, this.next + swing, sixteenth);
      this.next += sixteenth;
      this.step++;
    }
  }

  /** A 16-step motif that moves mostly by step and lands on Sa or Pa. */
  private phrase(): (number | null)[] {
    const s = STYLES[this.mood!];
    const n = s.scale.length;
    let deg = [0, n, Math.floor(n / 2)][Math.floor(Math.random() * 3)]!;
    const out: (number | null)[] = [];
    for (let i = 0; i < 16; i++) {
      const strong = i % 4 === 0;
      if (Math.random() < (strong ? s.density + 0.35 : i % 2 ? s.density * 0.45 : s.density)) {
        const r = Math.random();
        deg += r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.86 ? 2 : r < 0.95 ? -2 : 0;
        deg = Math.max(-2, Math.min(n + 4, deg));
        out.push(i === 12 ? (Math.random() < 0.6 ? 0 : 4 % n) : deg);
      } else out.push(null);
    }
    return out;
  }
  private hz(s: Style, deg: number) {
    const n = s.scale.length;
    const oct = Math.floor(deg / n);
    return s.sa * Math.pow(2, oct + s.scale[((deg % n) + n) % n]! / 12);
  }

  private tick(s: Style, step: number, t: number, d16: number) {
    const L = this.level;
    const i = step % 16;
    const bar = Math.floor(step / 16);
    // tanpura: Pa Sa' Sa' Sa
    if (step % 4 === 0 && s.drone > 0) {
      const k = (step / 4) % 4;
      this.pluck(this.string, s.sa * [0.75, 1, 1, 0.5][k]!, t, 0.13 * s.drone, 3, 0.4);
    }
    if (i === 0 && s.pad > 0) this.pad(s, bar, t, d16 * 16, s.pad * (0.05 + L * 0.03));
    if (i % 8 === 0 && L > 0.2) this.bass(this.hz(s, s.bass[(bar * 2 + i / 8) % s.bass.length]!) / 2, t, d16 * 7, 0.12 + L * 0.1);
    if (L > 0.65 && i % 2 === 0) this.bass(this.hz(s, s.bass[(bar * 2 + Math.floor(i / 8)) % s.bass.length]!) / 2, t, d16 * 1.4, 0.11);
    // melody: A A' B A, rests every fourth phrase when calm
    if (i === 0 && bar % 8 === 7) { this.motif = this.phrase(); }
    if (i === 0 && bar % 8 === 3) this.alt = this.phrase();
    const sec = bar % 4;
    const src = sec === 2 ? this.alt : this.motif;
    const deg = src[i];
    if (deg != null && !(sec === 3 && L < 0.3)) {
      const f = this.hz(s, deg + (sec === 1 && i > 11 ? 1 : 0)) * (s.lead === "flute" ? 2 : 1);
      if (s.lead === "sitar") this.pluck(this.sitar, f, t, 0.2, 1.6, 0.35, true);
      else if (s.lead === "santoor") { this.pluck(this.string, f * 2, t, 0.17, 1.8, 0.5); if (L > 0.5) this.pluck(this.string, f * 2, t + d16 / 2, 0.08, 1, 0.5); }
      else if (s.lead === "flute") this.flute(f, t, d16 * (i % 4 === 0 ? 3.4 : 1.8), 0.075);
      else this.bell(f * 2, t, 0.06);
    }
    if (L > 0.55 && s.lead !== "bell" && i % 2 === 0) this.pluck(this.string, this.hz(s, [0, 2, 4, 2, 0, 4, 2, 4][(i / 2) % 8]! % (s.scale.length * 2)) * 2, t, 0.045, 0.6, 0.3);
    this.drums(s, i, bar, t, L);
  }

  private drums(s: Style, i: number, bar: number, t: number, L: number) {
    const hit = (p: string, k: number) => p[k % p.length]!;
    if (s.drums === "tabla" && L > 0.12) {
      const p = hit(bar % 4 === 3 ? "D.n.t.kDg.n.tkn." : "D.n.t.n.g.n.D.n.", i);
      if (p === "D") { this.ge(t, 0.32); this.na(t, 0.13, 320); }
      if (p === "n") this.na(t, 0.11, 340);
      if (p === "t") this.na(t, 0.08, 300);
      if (p === "g") this.ge(t, 0.22);
      if (p === "k") this.tick2(t, 0.08);
      if (L > 0.6 && i % 2) this.tick2(t, 0.04);
    } else if (s.drums === "dhol") {
      const p = hit(bar % 4 === 3 ? "D.tkD.tkD.DkDkDk" : "D..kt.k.D.Dkt.k.", i);
      if (p === "D") { this.ge(t, 0.42, 82); if (L > 0.4) this.clap(t, 0.05); }
      if (p === "t") this.clap(t, 0.13);
      if (p === "k" && L > 0.25) this.na(t, 0.09, 260);
      if (L > 0.5) this.tick2(t, i % 4 === 2 ? 0.08 : 0.035);
    } else if (s.drums === "synth" && L > 0.3) {
      if (i % 8 === 0) this.ge(t, 0.32, 70);
      if (i % 8 === 4) this.clap(t, 0.08);
      if (i % 2 === 0) this.tick2(t, 0.04);
    } else if (s.drums === "heart" && L > 0.3) {
      if (i === 0 || i === 3) this.ge(t, 0.3 * L + 0.1, 48);
      if (L > 0.7 && (i === 8 || i === 11)) this.ge(t, 0.3, 48);
    }
  }

  // ── instruments ───────────────────────────────────────
  private env(t: number, peak: number, dur: number, attack = 0.004) {
    const g = this.c.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  private send(n: AudioNode, wet: number) {
    n.connect(this.out);
    if (wet) {
      const w = this.c.createGain();
      w.gain.value = wet;
      n.connect(w).connect(this.wet);
    }
  }
  private pluck(buf: AudioBuffer, f: number, t: number, gain: number, dur: number, wet: number, bend = false) {
    const s = this.c.createBufferSource();
    s.buffer = buf;
    const r = f / BASE;
    s.playbackRate.setValueAtTime(r, t);
    if (bend && Math.random() < 0.22) { s.playbackRate.setValueAtTime(r / 1.0595, t); s.playbackRate.linearRampToValueAtTime(r, t + 0.09); } // meend
    const g = this.env(t, gain, dur, 0.002);
    s.connect(g);
    this.send(g, wet);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  private bass(f: number, t: number, dur: number, gain: number) {
    const g = this.env(t, gain, dur, 0.01);
    this.osc("triangle", f, t, dur).connect(g);
    this.send(g, 0);
  }
  private pad(s: Style, bar: number, t: number, dur: number, gain: number) {
    const root = s.bass[(bar * 2) % s.bass.length]!;
    const f = this.c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(380, t);
    f.frequency.linearRampToValueAtTime(700 + this.level * 900, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(400, t + dur);
    const g = this.c.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.25);
    for (const k of [0, 2, 4]) for (const det of [-5, 6]) {
      const o = this.osc("sawtooth", this.hz(s, root + k), t, dur * 1.25);
      o.detune.value = det;
      o.connect(f);
    }
    f.connect(g);
    this.send(g, 0.5);
  }
  private flute(f: number, t: number, dur: number, gain: number) {
    const g = this.c.createGain();
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.07);
    g.gain.setValueAtTime(gain, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const o = this.osc("sine", f, t, dur);
    const o2 = this.osc("triangle", f, t, dur);
    const g2 = this.c.createGain();
    g2.gain.value = 0.3;
    const v = this.osc("sine", 5.2, t, dur);
    const vg = this.c.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(f * 0.011, t + dur * 0.6);
    v.connect(vg);
    vg.connect(o.frequency);
    vg.connect(o2.frequency);
    o.connect(g);
    o2.connect(g2).connect(g);
    const br = this.c.createBufferSource();
    br.buffer = this.noise;
    br.loop = true;
    const bf = this.c.createBiquadFilter();
    bf.type = "bandpass";
    bf.frequency.value = f * 2;
    const bg = this.c.createGain();
    bg.gain.value = 0.1;
    br.connect(bf).connect(bg).connect(g);
    br.start(t);
    br.stop(t + dur);
    this.send(g, 0.7);
  }
  private bell(f: number, t: number, gain: number) {
    for (const [m, a, d] of [[1, 1, 2.6], [2.76, 0.4, 1.4], [5.4, 0.15, 0.7]] as const) {
      const g = this.env(t, gain * a, d, 0.003);
      this.osc("sine", f * m, t, d).connect(g);
      this.send(g, 0.9);
    }
  }
  /** Bayan / dhol bass stroke with its upward glide. */
  private ge(t: number, gain: number, f = 92) {
    const o = this.osc("sine", f * 1.6, t, 0.34);
    o.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.05);
    o.frequency.linearRampToValueAtTime(f * 1.12, t + 0.24);
    const g = this.env(t, gain, 0.34, 0.003);
    o.connect(g);
    this.send(g, 0.08);
  }
  /** Ringing dayan stroke. */
  private na(t: number, gain: number, f: number) {
    for (const [m, a] of [[1, 1], [2.02, 0.6], [3.03, 0.3]] as const) {
      const g = this.env(t, gain * a, 0.16 / m + 0.05, 0.002);
      this.osc("sine", f * m, t, 0.25).connect(g);
      this.send(g, 0.15);
    }
    this.tick2(t, gain * 0.5);
  }
  private burst(t: number, gain: number, f: number, dur: number, wet: number) {
    const s = this.c.createBufferSource();
    s.buffer = this.noise;
    const fl = this.c.createBiquadFilter();
    fl.type = "bandpass";
    fl.frequency.value = f;
    fl.Q.value = 0.9;
    const g = this.env(t, gain, dur, 0.001);
    s.connect(fl).connect(g);
    this.send(g, wet);
    s.start(t, Math.random() * 0.2);
    s.stop(t + dur + 0.02);
  }
  private tick2(t: number, gain: number) { this.burst(t, gain, 6200, 0.03, 0.05); }
  private clap(t: number, gain: number) { this.burst(t, gain, 1900, 0.11, 0.25); }
}
