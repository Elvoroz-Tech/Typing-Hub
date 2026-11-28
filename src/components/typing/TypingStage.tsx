"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { A11Y_EVENT } from "@/lib/client/a11y";
import type { TypingEngine } from "@/hooks/useTypingEngine";
import { useTypingFocus } from "@/hooks/useTypingFocus";
import { OtgMode } from "./OtgMode";

/**
 * The passage "ribbon".
 *
 * Responsive by construction: the browser wraps the words (no fixed
 * characters-per-line), the box shows N lines and scrolls the inner text
 * so the caret line stays in view. Works from 280px phones to 4K.
 *
 * English → per-character colouring. Devanagari → per-word colouring,
 * because splitting conjuncts/matras into separate spans breaks shaping.
 */

interface Props {
  engine: TypingEngine;
  lines?: number;
  fontSize?: number;
  hindi?: boolean;
  /** Show the typed word under the stage (used for Hindi / IME). */
  echo?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  label?: string;
  onFocusChange?: (focused: boolean) => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Hide the "Full screen" button (the OTG tip can still open the mode). */
  noFullscreen?: boolean;
  /** On-page Hindi keyboard (Remington/Inscript emulator). */
  emu?: { active: boolean; pending: string; onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void };
}

type WordState = { start: number; end: number; word: string };

function splitWords(text: string): WordState[] {
  const out: WordState[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ start: m.index, end: m.index + m[0].length, word: m[0] });
  return out;
}

const CharWord = memo(function CharWord({ w, typedSlice, caretLocal, isCurrent }: { w: WordState; typedSlice: string; caretLocal: number; isCurrent: boolean }) {
  const chars = [];
  for (let i = 0; i < w.word.length; i++) {
    const t = typedSlice[i];
    const cls = t === undefined ? "p" : t === w.word[i] ? "c" : "e";
    chars.push(
      <span key={i} className={`th-ch th-ch-${cls}`} data-caret={caretLocal === i ? "1" : undefined}>
        {w.word[i]}
      </span>,
    );
  }
  return (
    <span className={`th-word${isCurrent ? " is-current" : ""}`}>
      {chars}
    </span>
  );
});

const DevaWord = memo(function DevaWord({ w, typedSlice, state }: { w: WordState; typedSlice: string; state: "pending" | "current" | "ok" | "err" }) {
  return (
    <span className={`th-word th-dword th-dword-${state}`} data-caret={state === "current" ? "1" : undefined} title={state === "err" ? `You typed: ${typedSlice}` : undefined}>
      {w.word}
    </span>
  );
});

export function TypingStage({ engine, lines = 3, fontSize = 24, hindi = false, echo, disabled, autoFocus = true, label = "Typing area", onFocusChange, inputRef, emu, noFullscreen }: Props) {
  const { text, typed, status } = engine;
  const words = useMemo(() => splitWords(text), [text]);
  const innerRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const localInput = useRef<HTMLTextAreaElement>(null);
  const input = inputRef || localInput;
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState({ x: 0, y: 0, h: 0, w: 0 });
  const [offset, setOffset] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  /** Text size while full-screen OTG mode is on (null = normal page view). */
  const [otgSize, setOtgSize] = useState<number | null>(null);
  const [otgLines, setOtgLines] = useState(lines);
  const fs = otgSize ?? fontSize;
  const shownLines = otgSize ? otgLines : lines;
  useTypingFocus({ targetRef: rootRef, inputRef: input, status, enabled: !disabled && !otgSize });

  // Full-screen mode: as many whole lines as the screen holds (bar + padding excluded).
  useEffect(() => {
    if (!otgSize) return;
    const fit = () => {
      const lh = otgSize * (hindi ? 2.05 : 1.85);
      const avail = (window.visualViewport?.height ?? window.innerHeight) - 64 - 56 - ((echo ?? hindi) ? 56 : 0);
      setOtgLines(Math.max(2, Math.min(12, Math.floor(avail / lh))));
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, [otgSize, hindi, echo]);

  const caretIndex = typed.length;
  const currentWordIdx = useMemo(() => {
    let lo = 0;
    let hi = words.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid].end < caretIndex) lo = mid + 1;
      else hi = mid - 1;
    }
    return Math.min(lo, words.length - 1);
  }, [words, caretIndex]);

  // Keep the textarea value in sync (e.g. after reset or a rejected backspace).
  useEffect(() => {
    const want = typed + (emu?.active ? emu.pending : "");
    if (input.current && input.current.value !== want) input.current.value = want;
  }, [typed, input, emu?.active, emu?.pending]);

  useEffect(() => {
    if (autoFocus && !disabled) input.current?.focus({ preventScroll: true });
  }, [autoFocus, disabled, text, input]);

  // Position caret + scroll the ribbon so the current line is the 2nd line.
  const measure = useCallback(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const el = inner.querySelector<HTMLElement>('[data-caret="1"]');
    const lineH = parseFloat(getComputedStyle(inner).lineHeight) || fs * 1.9;
    if (!el) {
      // Caret after the final char or on a space: place after previous char.
      const prev = inner.querySelectorAll<HTMLElement>(".th-ch, .th-dword");
      const last = hindi ? prev[Math.min(currentWordIdx, prev.length - 1)] : prev[Math.min(caretIndex, prev.length) - 1];
      if (last) {
        setCaret({ x: last.offsetLeft + last.offsetWidth + (hindi ? 0 : 0), y: last.offsetTop, h: last.offsetHeight, w: 3 });
      }
      return;
    }
    const top = el.offsetTop;
    setCaret({ x: el.offsetLeft, y: top, h: el.offsetHeight, w: hindi ? el.offsetWidth : 3 });
    const line = Math.round(top / lineH);
    const want = Math.max(0, line - 1) * lineH;
    setOffset(want);
  }, [caretIndex, currentWordIdx, fs, hindi]);

  useLayoutEffect(measure, [measure, text, typed]);
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    if (boxRef.current) ro.observe(boxRef.current);
    if (innerRef.current) ro.observe(innerRef.current);
    // accessibility font / spacing changes reflow the text without resizing the box
    const re = () => requestAnimationFrame(() => measure());
    window.addEventListener(A11Y_EVENT, re);
    document.fonts?.ready.then(re).catch(() => {});
    return () => {
      ro.disconnect();
      window.removeEventListener(A11Y_EVENT, re);
    };
  }, [measure]);

  // Words whose caret slot is the space after them: mark the space span.
  const rendered = useMemo(() => {
    const nodes: React.ReactNode[] = [];
    words.forEach((w, i) => {
      if (hindi) {
        const typedSlice = typed.slice(w.start, Math.min(typed.length, w.end));
        let state: "pending" | "current" | "ok" | "err" = "pending";
        if (i < currentWordIdx || (typed.length > w.end && i === currentWordIdx)) state = typedSlice === w.word ? "ok" : "err";
        else if (i === currentWordIdx && status !== "finished") state = "current";
        else if (typed.length >= w.end) state = typedSlice === w.word ? "ok" : "err";
        nodes.push(<DevaWord key={w.start} w={w} typedSlice={typedSlice} state={state} />);
      } else {
        // Props only change for words the caret touches, so memo keeps the rest static.
        const local = caretIndex - w.start;
        nodes.push(
          <CharWord
            key={w.start}
            w={w}
            typedSlice={typed.slice(w.start, Math.min(typed.length, w.end))}
            caretLocal={local >= 0 && local < w.word.length ? local : -1}
            isCurrent={i === currentWordIdx}
          />,
        );
      }
      const next = words[i + 1];
      if (next) {
        const spaceIdx = w.end;
        const t = typed[spaceIdx];
        const cls = hindi ? "p" : t === undefined ? "p" : t === " " ? "c" : "e";
        nodes.push(
          <span key={`s${spaceIdx}`} className={`th-space th-ch-${cls}`} data-caret={!hindi && caretIndex === spaceIdx ? "1" : undefined}>
            {" "}
          </span>,
        );
      }
    });
    return nodes;
  }, [words, typed, caretIndex, currentWordIdx, hindi, status]);

  const typedCurrentWord = useMemo(() => {
    const w = words[currentWordIdx];
    return w ? typed.slice(w.start) : "";
  }, [typed, words, currentWordIdx]);

  return (
    <div
      ref={rootRef}
      className={`th-stage${focused ? " is-focused" : ""}${status === "finished" ? " is-finished" : ""}${hindi ? " th-hindi" : ""}${otgSize ? " is-otg" : ""}`}
      onMouseDown={(e) => {
        e.preventDefault();
        input.current?.focus({ preventScroll: true });
      }}
      style={{
        ["--stage-fs" as string]: `calc(${fontSize}px * var(--th-root-scale, 1) * var(--th-a11y-scale, 1))`,
        ["--otg-fs" as string]: otgSize ? `${otgSize}px` : undefined,
        ["--stage-lines" as string]: shownLines,
      }}
    >
      {status !== "finished" && <OtgMode engine={engine} hostRef={rootRef} inputRef={input} onSize={setOtgSize} hideButton={noFullscreen} />}
      <div className="th-stage-box" ref={boxRef}>
        <div className="th-stage-inner" ref={innerRef} style={{ transform: `translateY(${-offset}px)` }} aria-hidden="true">
          {rendered}
          <span
            className={`th-caret${status === "running" ? " is-running" : ""}${hindi ? " is-word" : ""}`}
            style={{ transform: `translate(${caret.x}px, ${caret.y}px)`, height: caret.h || undefined, width: hindi ? caret.w : undefined }}
          />
        </div>
        {!focused && status !== "finished" && (
          <div className="th-stage-veil">
            <span>{status === "idle" ? (otgSize ? "Press any key on your keyboard to start" : "Click here or press any key to start typing") : "Paused — click or tap to continue"}</span>
          </div>
        )}
      </div>
      <textarea
        ref={input}
        className="th-stage-input"
        aria-label={label}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        disabled={disabled || status === "finished"}
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        onCompositionStart={engine.compositionStart}
        onCompositionEnd={(e) => {
          const v = engine.compositionEnd(e.currentTarget.value);
          if (e.currentTarget.value !== v) e.currentTarget.value = v;
        }}
        onInput={(e) => {
          const el = e.currentTarget;
          const v = engine.handleValue(el.value);
          if (el.value !== v) el.value = v;
        }}
        onKeyDown={(e) => {
          // Ctrl/Alt+Backspace deletes whole words in browsers — keep it consistent with the rules.
          if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) e.preventDefault();
          if (emu?.active) emu.onKeyDown(e);
        }}
      />
      {(echo ?? hindi) && (
        <div className="th-stage-echo" aria-hidden="true">
          <span className="th-faint">Typing:</span> <span className="th-stage-echo-word">{typedCurrentWord || " "}</span>
        </div>
      )}
    </div>
  );
}
