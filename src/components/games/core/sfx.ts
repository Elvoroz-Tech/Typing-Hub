"use client";

/** Synthesized game sounds — no audio files to download, works offline. */
type Sfx = "type" | "miss" | "kill" | "hit" | "power" | "boss" | "combo" | "win" | "lose" | "jump" | "coin" | "spell";

export class SoundBank {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;
  volume = 0.5;

  private ensure() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      this.master!.gain.value = this.volume;
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.2, slideTo?: number, delay = 0) {
    const c = this.ensure();
    if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain = 0.25, lowpass = 1200) {
    const c = this.ensure();
    if (!c || !this.master) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  play(s: Sfx, pitch = 1) {
    switch (s) {
      case "type": return this.tone(900 * pitch, 0.04, "triangle", 0.06);
      case "miss": return this.tone(160, 0.12, "square", 0.08, 90);
      case "kill": this.noise(0.18, 0.18, 2200); return this.tone(520 * pitch, 0.12, "sawtooth", 0.06, 1200);
      case "hit": this.noise(0.3, 0.35, 600); return this.tone(110, 0.3, "sine", 0.25, 50);
      case "power": [0, 0.07, 0.14].forEach((d, i) => this.tone(660 * (1 + i * 0.25), 0.12, "triangle", 0.12, undefined, d)); return;
      case "boss": return this.tone(70, 0.9, "sawtooth", 0.18, 40);
      case "combo": return this.tone(880 * pitch, 0.1, "sine", 0.1, 1760 * pitch);
      case "win": [0, 0.12, 0.24, 0.36].forEach((d, i) => this.tone([523, 659, 784, 1046][i], 0.22, "triangle", 0.14, undefined, d)); return;
      case "lose": [0, 0.18, 0.36].forEach((d, i) => this.tone([392, 330, 262][i], 0.3, "sine", 0.14, undefined, d)); return;
      case "jump": return this.tone(330, 0.16, "square", 0.06, 780);
      case "coin": this.tone(988, 0.06, "square", 0.06); return this.tone(1318, 0.12, "square", 0.06, undefined, 0.06);
      case "spell": this.noise(0.4, 0.12, 4000); return this.tone(300, 0.4, "sawtooth", 0.08, 1400);
    }
  }

  dispose() {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
