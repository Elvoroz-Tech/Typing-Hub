"use client";

/**
 * Free dictation engine using the browser's built-in speech (Web Speech API).
 *
 * Exact speed control: the passage is split into short chunks (~3 s each);
 * chunk N is STARTED at the moment the Nth word is due at the target WPM
 * (wordIndex / wpm × 60 s). Speech for a chunk is faster than the slot, so
 * natural pauses appear between phrases — just like a human dictating. If a
 * chunk is still being spoken when the next is due, the speaking rate is
 * raised a little so the schedule never drifts.
 *
 * Also used by "reader mode" (no voice): `onWord` fires for every word at
 * the exact pace so the screen can reveal words for someone reading aloud.
 */

export interface DictationOptions {
  text: string;
  wpm: number;
  lang: "english" | "hindi";
  voiceURI?: string | null;
  /** false = no speech, only timing callbacks (reader / pacing mode). */
  speak: boolean;
  onWord?: (index: number) => void;
  onEnd?: () => void;
}

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function listVoices(lang: "english" | "hindi"): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const all = window.speechSynthesis.getVoices();
  const want = lang === "hindi" ? /^hi/i : /^en/i;
  const list = all.filter((v) => want.test(v.lang));
  // Indian voices first.
  return list.sort((a, b) => Number(/IN$/i.test(b.lang)) - Number(/IN$/i.test(a.lang)));
}

export function onVoicesReady(cb: () => void): () => void {
  if (!speechSupported()) return () => undefined;
  const s = window.speechSynthesis;
  if (s.getVoices().length) cb();
  s.addEventListener?.("voiceschanged", cb);
  return () => s.removeEventListener?.("voiceschanged", cb);
}

export class Dictation {
  private words: string[];
  private chunks: { start: number; end: number }[] = [];
  private timers: number[] = [];
  private t0 = 0;
  private pausedAt = 0;
  private offset = 0;
  private rate = 1;
  private speaking = false;
  private running = false;
  private nextChunk = 0;
  private nextWord = 0;
  private voice: SpeechSynthesisVoice | null = null;

  constructor(private o: DictationOptions) {
    this.words = o.text.trim().split(/\s+/);
    const size = Math.max(3, Math.round(o.wpm / 20)); // ≈ 3 seconds of words per chunk
    for (let i = 0; i < this.words.length; i += size) this.chunks.push({ start: i, end: Math.min(this.words.length, i + size) });
    if (o.speak && speechSupported()) {
      const vs = listVoices(o.lang);
      this.voice = vs.find((v) => v.voiceURI === o.voiceURI) || vs[0] || null;
    }
  }

  get totalMs() {
    return (this.words.length / this.o.wpm) * 60_000;
  }
  get wordCount() {
    return this.words.length;
  }

  private due(wordIndex: number) {
    return (wordIndex / this.o.wpm) * 60_000;
  }

  private elapsed() {
    return this.running ? performance.now() - this.t0 + this.offset : this.offset;
  }

  private schedule() {
    this.clear();
    const now = this.elapsed();
    // words
    for (let w = this.nextWord; w < this.words.length; w++) {
      const at = this.due(w) - now;
      if (at > 120_000) break; // schedule in windows; re-scheduled on resume
      this.timers.push(window.setTimeout(() => {
        this.nextWord = w + 1;
        this.o.onWord?.(w);
      }, Math.max(0, at)));
    }
    // chunks
    for (let c = this.nextChunk; c < this.chunks.length; c++) {
      const at = this.due(this.chunks[c]!.start) - now;
      if (at > 120_000) break;
      this.timers.push(window.setTimeout(() => this.speakChunk(c), Math.max(0, at)));
    }
    const endAt = this.totalMs - now + 400;
    this.timers.push(window.setTimeout(() => this.finish(), Math.max(0, endAt)));
    // refresh the window every minute for long dictations
    this.timers.push(window.setTimeout(() => this.running && this.schedule(), 100_000));
  }

  private speakChunk(c: number) {
    this.nextChunk = c + 1;
    if (!this.o.speak || !speechSupported()) return;
    const s = window.speechSynthesis;
    if (this.speaking) this.rate = Math.min(2, this.rate * 1.12); // running late → speak a bit faster
    else this.rate = Math.max(0.85, this.rate * 0.98);
    const { start, end } = this.chunks[c]!;
    const u = new SpeechSynthesisUtterance(this.words.slice(start, end).join(" "));
    u.lang = this.o.lang === "hindi" ? "hi-IN" : "en-IN";
    if (this.voice) u.voice = this.voice;
    u.rate = this.rate;
    u.onstart = () => (this.speaking = true);
    u.onend = () => (this.speaking = false);
    u.onerror = () => (this.speaking = false);
    s.speak(u);
  }

  private clear() {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
  }

  private finish() {
    if (!this.running) return;
    this.running = false;
    this.clear();
    this.o.onEnd?.();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    this.schedule();
  }

  pause() {
    if (!this.running) return;
    this.offset = this.elapsed();
    this.running = false;
    this.pausedAt = performance.now();
    this.clear();
    if (speechSupported()) window.speechSynthesis.cancel();
  }

  resume() {
    if (this.running || this.pausedAt === 0) return;
    this.start();
  }

  stop() {
    this.running = false;
    this.clear();
    if (speechSupported()) window.speechSynthesis.cancel();
  }

  progress() {
    return Math.min(1, this.elapsed() / this.totalMs);
  }
}

/** Speak a short sample so the user can check the voice before starting. */
export function speakSample(lang: "english" | "hindi", voiceURI?: string | null) {
  if (!speechSupported()) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(lang === "hindi" ? "यह आवाज़ की जाँच है। डिक्टेशन इसी आवाज़ में होगा।" : "This is a voice check. Your dictation will be read in this voice.");
  u.lang = lang === "hindi" ? "hi-IN" : "en-IN";
  const v = listVoices(lang).find((x) => x.voiceURI === voiceURI) || listVoices(lang)[0];
  if (v) u.voice = v;
  s.speak(u);
}
