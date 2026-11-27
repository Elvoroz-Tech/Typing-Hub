"use client";

import { useCallback, useEffect, useRef } from "react";

/** Tiny synthesized key click (Web Audio — no audio files, no network). */
export function useClickSound(enabled: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  return useCallback(
    (correct: boolean) => {
      if (!enabled) return;
      try {
        ctx.current ??= new AudioContext();
        const c = ctx.current;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = correct ? "triangle" : "square";
        o.frequency.value = correct ? 1800 + Math.random() * 300 : 220;
        g.gain.setValueAtTime(correct ? 0.04 : 0.06, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (correct ? 0.035 : 0.09));
        o.connect(g).connect(c.destination);
        o.start();
        o.stop(c.currentTime + 0.1);
      } catch {
        /* audio unavailable */
      }
    },
    [enabled],
  );
}
