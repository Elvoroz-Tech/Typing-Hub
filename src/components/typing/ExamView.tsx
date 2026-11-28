"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import type { TypingEngine } from "@/hooks/useTypingEngine";
import { useI18n } from "@/components/providers/I18nProvider";
import { useTypingFocus } from "@/hooks/useTypingFocus";
import { OtgMode } from "./OtgMode";

/**
 * "Exam hall" layout — the way SSC / RRB / court test software looks:
 * the passage in a read-only pane on top, your own typing in a box below.
 *
 * Strict (TCS iON-style) mode:
 *  - plain black-on-white passage, ~6 lines visible, NO word highlight
 *  - NO auto-scroll: the candidate scrolls the passage (wheel / arrows / ▲▼)
 *  - copy, paste, select-all, undo and right-click blocked
 * Paper mode hides the passage (Delhi Police: you type from a printed sheet).
 */

interface Props {
  engine: TypingEngine;
  hindi?: boolean;
  highlight?: boolean;
  /** Scroll the passage to keep the current word visible (default: same as highlight). */
  autoScroll?: boolean;
  fontSize?: number;
  disabled?: boolean;
  strict?: boolean;
  blockShortcuts?: boolean;
  hidePassage?: boolean;
  onBlocked?: () => void;
  /** Hide the "Full screen" button (the OTG tip can still open the mode). */
  noFullscreen?: boolean;
  emu?: { active: boolean; pending: string; onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void };
}

export function ExamView({ engine, hindi, highlight, autoScroll, fontSize = 20, disabled, strict, blockShortcuts, hidePassage, onBlocked, emu, noFullscreen }: Props) {
  const { text, typed, status } = engine;
  const { t } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);
  const passageRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [otgSize, setOtgSize] = useState<number | null>(null);
  useTypingFocus({ targetRef: rootRef, inputRef: ref, status, enabled: !disabled && !otgSize });
  const words = useMemo(() => text.split(/(\s+)/), [text]);
  const typedWordCount = typed.trim() ? typed.trim().split(/\s+/).length - (/\s$/.test(typed) ? 0 : 1) : 0;
  const scrollFollow = autoScroll ?? !!highlight;
  const showHighlight = !!highlight && !strict;
  const block = blockShortcuts || strict;

  useEffect(() => {
    const want = typed + (emu?.active ? emu.pending : "");
    if (ref.current && ref.current.value !== want) ref.current.value = want;
  }, [typed, emu?.active, emu?.pending]);
  useEffect(() => {
    if (!disabled) ref.current?.focus({ preventScroll: true });
  }, [text, disabled]);

  // Keep the current word visible — only when allowed (never in strict mode).
  useLayoutEffect(() => {
    if (!scrollFollow || strict) return;
    const pane = passageRef.current;
    const el = pane?.querySelector<HTMLElement>(`[data-w="${typedWordCount}"]`);
    if (el && pane) {
      const top = el.offsetTop - pane.offsetTop;
      if (top < pane.scrollTop || top > pane.scrollTop + pane.clientHeight - 40) pane.scrollTop = Math.max(0, top - 40);
    }
  }, [typedWordCount, scrollFollow, strict]);

  const scrollBy = (dir: 1 | -1) => {
    const pane = passageRef.current;
    if (!pane) return;
    const lh = parseFloat(getComputedStyle(pane).lineHeight) || 32;
    pane.scrollBy({ top: dir * lh * 3, behavior: "smooth" });
    ref.current?.focus({ preventScroll: true });
  };

  let wordIdx = -1;
  return (
    <div
      ref={rootRef}
      className={`th-examview${hindi ? " th-hindi" : ""}${strict ? " th-examview--tcs" : ""}${hidePassage ? " th-examview--paper" : ""}${otgSize ? " is-otg" : ""}`}
      style={{ ["--exam-fs" as string]: otgSize ? `calc(${otgSize}px * 0.8 * var(--th-a11y-scale, 1))` : `calc(${fontSize}px * var(--th-root-scale, 1) * var(--th-a11y-scale, 1))` }}
      onCopy={block ? (e) => e.preventDefault() : undefined}
      onCut={block ? (e) => e.preventDefault() : undefined}
    >
      {status !== "finished" && <OtgMode engine={engine} hostRef={rootRef} inputRef={ref} onSize={setOtgSize} hideButton={noFullscreen} />}
      {hidePassage ? (
        <div className="th-examview-paper" role="note">{t("run.paperHidden")}</div>
      ) : (
        <div className="th-examview-passage-wrap">
          <div
            className="th-examview-passage"
            ref={passageRef}
            aria-label="Passage"
            tabIndex={0}
            onContextMenu={block ? (e) => e.preventDefault() : undefined}
            style={block ? { userSelect: "none" } : undefined}
          >
            {words.map((w, i) => {
              if (/^\s+$/.test(w)) return w;
              wordIdx++;
              const cls = showHighlight ? (wordIdx === typedWordCount ? "is-now" : wordIdx < typedWordCount ? "is-done" : "") : "";
              return (
                <span key={i} className={cls || undefined} data-w={wordIdx}>
                  {w}
                </span>
              );
            })}
          </div>
          {!scrollFollow && (
            <div className="th-examview-scroll" aria-label="Scroll passage">
              <button type="button" className="th-icon-btn" onClick={() => scrollBy(-1)} aria-label="Scroll passage up">
                <ChevronUp size={20} />
              </button>
              <button type="button" className="th-icon-btn" onClick={() => scrollBy(1)} aria-label="Scroll passage down">
                <ChevronDown size={20} />
              </button>
            </div>
          )}
        </div>
      )}
      <textarea
        ref={ref}
        className="th-examview-input"
        aria-label="Type the passage here"
        placeholder={status === "idle" ? "Start typing the passage here — the timer starts with your first key." : ""}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled || status === "finished"}
        onPaste={(e) => {
          e.preventDefault();
          if (block) onBlocked?.();
        }}
        onDrop={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        onCompositionStart={engine.compositionStart}
        onCompositionEnd={(e) => {
          const v = engine.compositionEnd(e.currentTarget.value);
          if (e.currentTarget.value !== v) e.currentTarget.value = v;
        }}
        onInput={(e) => {
          const el = e.currentTarget;
          const v = engine.handleValue(el.value);
          if (el.value !== v) {
            const pos = v.length;
            el.value = v;
            el.setSelectionRange(pos, pos);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
          // Caret must stay at the end (no mid-text editing, like exam software).
          if (["ArrowLeft", "ArrowUp", "Home", "PageUp"].includes(e.key)) e.preventDefault();
          if (block && (e.ctrlKey || e.metaKey) && ["a", "c", "v", "x", "z", "y"].includes(e.key.toLowerCase())) {
            e.preventDefault();
            onBlocked?.();
            return;
          }
          if (block && (e.ctrlKey || e.altKey) && e.key === "Backspace") {
            e.preventDefault();
            return;
          }
          // In strict mode the arrow keys / PageDown scroll the PASSAGE, like the real software.
          if (strict && !scrollFollow && (e.key === "ArrowDown" || e.key === "PageDown")) {
            e.preventDefault();
            scrollBy(1);
            return;
          }
          if (emu?.active) emu.onKeyDown(e);
        }}
        onSelect={(e) => {
          const el = e.currentTarget;
          if (el.selectionStart !== el.value.length) el.setSelectionRange(el.value.length, el.value.length);
        }}
      />
      {emu?.active && emu.pending && (
        <div className="th-emu-echo" aria-live="polite">
          <span className="th-faint">⌨</span> <span className="th-emu-pending">{emu.pending}</span>
        </div>
      )}
      {strict && !scrollFollow && !hidePassage && <p className="th-examview-hint th-faint">{t("run.scrollHint")}</p>}
    </div>
  );
}
