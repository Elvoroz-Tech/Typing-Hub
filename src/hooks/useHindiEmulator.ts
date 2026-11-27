"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TypingEngine } from "@/hooks/useTypingEngine";
import { krutiToUnicode, lastSyllableStart } from "@/lib/shared/hindi/remington";
import { inscriptChar, toScript, type IndicScript } from "@/lib/shared/hindi/inscript";
import type { HindiLayout } from "@/lib/shared/examOptions";

/**
 * On-page Hindi keyboard: lets people type Hindi with a normal English
 * keyboard — no OS keyboard, no install (cyber cafés, office PCs, OTG on
 * Android).
 *
 * Remington/Kruti Dev keys are typed in visual order (ि before the letter,
 * reph after the syllable), so the last syllable is kept PENDING until the
 * next syllable starts; only finished syllables are given to the typing
 * engine. That way the reordering never counts as a mistake or a backspace.
 * InScript is logical-order, so every key is committed at once.
 */
export function useHindiEmulator(engine: TypingEngine, opts: { enabled: boolean; layout: HindiLayout; allowBackspace: boolean; script?: IndicScript }) {
  const { enabled, layout, allowBackspace, script = "devanagari" } = opts;
  const buf = useRef(""); // Remington keystrokes
  const frozen = useRef(0);
  const [pending, setPending] = useState("");
  const [osImeWarning, setOsImeWarning] = useState(false);

  const reset = useCallback(() => {
    buf.current = "";
    frozen.current = 0;
    setPending("");
  }, []);

  // New passage / restart → clear the emulator state too.
  useEffect(() => {
    if (engine.status === "idle" && engine.typed === "") reset();
  }, [engine.status, engine.typed, reset]);

  const commitRemington = useCallback(
    (nextBuf: string, mode: "type" | "back" | "flush") => {
      const start = mode === "type" ? Math.max(frozen.current, lastSyllableStart(nextBuf)) : nextBuf.length;
      const committed = krutiToUnicode(nextBuf.slice(0, start));
      const rest = krutiToUnicode(nextBuf.slice(start));
      const before = engine.typed;
      if (committed !== before) {
        const v = engine.handleValue(committed);
        if (v !== committed) return false; // engine refused (e.g. backspace disabled)
      }
      buf.current = nextBuf;
      if (mode !== "type") frozen.current = nextBuf.length;
      setPending(rest);
      return true;
    },
    [engine],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (!enabled || engine.status === "finished") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // The OS already types Devanagari (Hindi keyboard on) → don't double-convert.
      if (e.key.length === 1 && /[ऀ-෿]/.test(e.key)) {
        setOsImeWarning(true);
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        if (layout === "inscript") {
          const chars = [...engine.typed];
          chars.pop();
          engine.handleValue(chars.join(""));
          return;
        }
        if (!buf.current) return;
        const next = buf.current.slice(0, -1);
        // Inside the pending syllable: edit freely (not yet given to the engine).
        if (pending) {
          buf.current = next;
          const start = Math.max(frozen.current, lastSyllableStart(next));
          setPending(krutiToUnicode(next.slice(Math.min(start, next.length))));
          return;
        }
        if (!allowBackspace) return;
        commitRemington(next, "back");
        return;
      }
      if (layout === "inscript") {
        const ch = inscriptChar(e.code, e.shiftKey);
        if (ch == null) return;
        e.preventDefault();
        engine.handleValue(engine.typed + toScript(ch, script));
        return;
      }
      if (e.key.length !== 1) return;
      e.preventDefault();
      commitRemington(buf.current + e.key, "type");
    },
    [enabled, engine, layout, pending, allowBackspace, commitRemington, script],
  );

  /** Call when the attempt ends so the last pending syllable is counted. */
  const flush = useCallback(() => {
    if (!pending) return;
    commitRemington(buf.current, "flush");
  }, [pending, commitRemington]);

  return { active: enabled, onKeyDown, pending, flush, reset, osImeWarning };
}

export type HindiEmulator = ReturnType<typeof useHindiEmulator>;
