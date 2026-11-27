"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { consistency, round1, wpmFrom } from "@/lib/shared/scoring";

/**
 * Typing engine — one hook drives every typing surface (home test, exams,
 * drills, daily challenge, detective/race games).
 *
 * Input is read from a hidden/visible <textarea> via `input` events rather
 * than keydown, so it works with phone keyboards, Hindi IMEs (Inscript,
 * Remington via OS), autocorrect-off mobile keyboards and screen readers.
 * During IME composition we update the display but defer stats until
 * `compositionend`, so composed Devanagari isn't double-counted.
 */

export interface EngineOptions {
  text: string;
  /** Seconds for a timed test; null = run until the passage is finished. */
  durationSec: number | null;
  allowBackspace?: boolean;
  /** Called to append more text in timed tests (endless passage). */
  extend?: () => string;
  /** Drill mode: wrong key doesn't advance. */
  stopOnError?: boolean;
  onFinish?: (r: EngineResult) => void;
  onKey?: (info: { expected: string; typed: string; correct: boolean }) => void;
}

export interface EngineResult {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  errorChars: number;
  totalKeystrokes: number;
  errorKeystrokes: number;
  backspaces: number;
  elapsedSec: number;
  typed: string;
  text: string;
  samples: { t: number; wpm: number; raw: number; errors: number }[];
  problemKeys: Record<string, number>;
  /** Mistyped substitutions "expected→typed". */
  confusions: Record<string, number>;
  /** Keystroke timeline for replay: [ms since start, added text | -removedCount]. */
  timeline?: TimelineEvent[];
}

export type TimelineEvent = [ms: number, change: string | number];
const MAX_TIMELINE = 25000;

export function useTypingEngine(opts: EngineOptions) {
  const { durationSec, allowBackspace = true, stopOnError = false } = opts;
  const [text, setText] = useState(opts.text);
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "running" | "finished">("idle");
  const [now, setNow] = useState(0);

  const startRef = useRef<number | null>(null);
  const composing = useRef(false);
  const stats = useRef({ keys: 0, errKeys: 0, backspaces: 0, problem: {} as Record<string, number>, confusions: {} as Record<string, number> });
  const samples = useRef<EngineResult["samples"]>([]);
  const timeline = useRef<TimelineEvent[]>([]);
  const lastLen = useRef(0);
  const typedRef = useRef("");
  const textRef = useRef(opts.text);
  const statusRef = useRef(status);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  statusRef.current = status;


  const elapsedSec = () => (startRef.current ? (performance.now() - startRef.current) / 1000 : 0);

  const correctChars = (t: string, target: string) => {
    let c = 0;
    const n = Math.min(t.length, target.length);
    for (let i = 0; i < n; i++) if (t[i] === target[i]) c++;
    return c;
  };

  const buildResult = useCallback((): EngineResult => {
    const t = typedRef.current;
    const target = textRef.current;
    const el = Math.max(0.5, durationSec && statusRef.current === "finished" ? Math.min(elapsedSec(), durationSec) : elapsedSec());
    const correct = correctChars(t, target);
    const errorChars = Math.min(t.length, target.length) - correct + Math.max(0, t.length - target.length);
    const s = stats.current;
    const acc = s.keys ? ((s.keys - s.errKeys) / s.keys) * 100 : 100;
    return {
      wpm: round1(wpmFrom(correct, el)),
      rawWpm: round1(wpmFrom(t.length, el)),
      accuracy: round1(Math.max(0, acc)),
      consistency: consistency(samples.current.map((x) => x.raw)),
      correctChars: correct,
      errorChars,
      totalKeystrokes: s.keys,
      errorKeystrokes: s.errKeys,
      backspaces: s.backspaces,
      elapsedSec: round1(el),
      typed: t,
      text: target,
      samples: samples.current,
      problemKeys: s.problem,
      confusions: s.confusions,
      timeline: timeline.current,
    };
  }, [durationSec]);

  const finish = useCallback(() => {
    if (statusRef.current === "finished") return;
    statusRef.current = "finished";
    setStatus("finished");
    const r = buildResult();
    optsRef.current.onFinish?.(r);
  }, [buildResult]);

  // Clock + per-second samples.
  useEffect(() => {
    if (status !== "running") return;
    let lastSample = 0;
    const id = window.setInterval(() => {
      const el = elapsedSec();
      setNow(el);
      const sec = Math.floor(el);
      if (sec > lastSample) {
        lastSample = sec;
        const t = typedRef.current;
        const correct = correctChars(t, textRef.current);
        samples.current.push({
          t: sec,
          wpm: round1(wpmFrom(correct, el)),
          raw: round1(wpmFrom(Math.max(0, t.length - lastLen.current), 1)),
          errors: stats.current.errKeys,
        });
        lastLen.current = t.length;
      }
      if (durationSec && el >= durationSec) finish();
    }, 100);
    return () => window.clearInterval(id);
  }, [status, durationSec, finish]);

  const reset = useCallback((newText?: string) => {
    if (newText !== undefined) {
      textRef.current = newText;
      setText(newText);
    }
    typedRef.current = "";
    setTyped("");
    startRef.current = null;
    stats.current = { keys: 0, errKeys: 0, backspaces: 0, problem: {}, confusions: {} };
    samples.current = [];
    timeline.current = [];
    lastLen.current = 0;
    setNow(0);
    statusRef.current = "idle";
    setStatus("idle");
  }, []);

  // Reset when a new passage arrives.
  useEffect(() => {
    textRef.current = opts.text;
    setText(opts.text);
    reset(opts.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.text]);

  /** Feed the full current value of the input element. Returns the value the input should hold. */
  const handleValue = useCallback(
    (value: string): string => {
      if (statusRef.current === "finished") return typedRef.current;
      const prev = typedRef.current;
      const target = textRef.current;
      // Normalise newlines / tabs typed on phones into single spaces.
      let v = value.replace(/[\r\n\t]+/g, " ");
      if (v === prev) return prev;
      if (composing.current) {
        // IME is still composing (Hindi etc.) — show it, count it on compositionend.
        if (statusRef.current === "idle") {
          startRef.current = performance.now();
          statusRef.current = "running";
          setStatus("running");
        }
        setTyped(v.length > textRef.current.length ? v.slice(0, textRef.current.length) : v);
        return v;
      }

      // Find common prefix.
      let p = 0;
      const m = Math.min(prev.length, v.length);
      while (p < m && prev[p] === v[p]) p++;
      const removed = prev.length - p;
      const added = v.slice(p);

      if (removed > 0) {
        if (!allowBackspace) return prev; // exam rule: no corrections
        stats.current.backspaces += removed;
      }
      const stamp = () => Math.round(startRef.current ? performance.now() - startRef.current : 0);
      if (removed > 0 && timeline.current.length < MAX_TIMELINE) timeline.current.push([stamp(), -removed]);

      if (statusRef.current === "idle" && v.length > 0) {
        startRef.current = performance.now();
        statusRef.current = "running";
        setStatus("running");
      }

      if (added) {
        let accepted = v.slice(0, p);
        for (let i = 0; i < added.length; i++) {
          const idx = p + i;
          const ch = added[i];
          const exp = target[idx];
          const correct = ch === exp;
          stats.current.keys++;
          if (!correct) {
            stats.current.errKeys++;
            if (exp !== undefined) {
              const k = exp === " " ? "␣" : exp;
              stats.current.problem[k] = (stats.current.problem[k] || 0) + 1;
              const c = `${k}→${ch === " " ? "␣" : ch}`;
              stats.current.confusions[c] = (stats.current.confusions[c] || 0) + 1;
            }
          }
          optsRef.current.onKey?.({ expected: exp ?? "", typed: ch, correct });
          if (stopOnError && !correct) break;
          accepted += ch;
        }
        v = accepted;
        const addedOk = accepted.slice(p);
        if (addedOk && timeline.current.length < MAX_TIMELINE) timeline.current.push([stamp(), addedOk]);
      }

      // Endless text for timed tests.
      if (durationSec && v.length > target.length - 40 && optsRef.current.extend) {
        const more = optsRef.current.extend();
        textRef.current = `${target} ${more}`;
        setText(textRef.current);
      }

      // Never let typed text run past the passage.
      if (v.length > textRef.current.length) v = v.slice(0, textRef.current.length);

      typedRef.current = v;
      setTyped(v);

      if (!durationSec && v.length >= textRef.current.length) {
        // Passage complete → finish on next tick so the last char renders.
        setTimeout(finish, 0);
      }
      return v;
    },
    [allowBackspace, durationSec, finish, stopOnError],
  );

  const compositionStart = useCallback(() => {
    composing.current = true;
  }, []);
  const compositionEnd = useCallback(
    (value: string) => {
      composing.current = false;
      // typedRef still holds the last committed text, so the composed
      // characters are diffed and counted exactly once here.
      return handleValue(value);
    },
    [handleValue],
  );

  const live = useMemo(() => {
    const el = Math.max(now, 0.001);
    const correct = correctChars(typed, text);
    const s = stats.current;
    return {
      elapsed: now,
      remaining: durationSec ? Math.max(0, durationSec - now) : null,
      wpm: status === "idle" ? 0 : Math.round(wpmFrom(correct, el)),
      rawWpm: status === "idle" ? 0 : Math.round(wpmFrom(typed.length, el)),
      accuracy: s.keys ? Math.round(((s.keys - s.errKeys) / s.keys) * 100) : 100,
      progress: text.length ? Math.min(1, typed.length / text.length) : 0,
      errors: s.errKeys,
    };
  }, [now, typed, text, durationSec, status]);

  return {
    text,
    typed,
    status,
    live,
    handleValue,
    compositionStart,
    compositionEnd,
    reset,
    finish,
    buildResult,
    nextChar: text[typed.length] ?? "",
  };
}

export type TypingEngine = ReturnType<typeof useTypingEngine>;
