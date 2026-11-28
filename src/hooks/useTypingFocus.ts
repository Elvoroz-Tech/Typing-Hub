"use client";

import { useEffect, useRef } from "react";
import { bringIntoView, bringIntoViewSoon, followViewport, holdTypingChrome, justInteractedHere } from "@/lib/client/typingFocus";

/**
 * Keeps a typing surface on screen (see lib/client/typingFocus.ts):
 *  1. when it appears because the user pressed Start / picked a level → scroll to it;
 *  2. on the first keystroke (idle → running) → bring the text + live stats to the top;
 *  3. while its input is focused → follow the phone keyboard / rotation;
 *  4. while running → small screens hide the header, tab bar and floating buttons.
 */
export function useTypingFocus(opts: {
  targetRef: React.RefObject<HTMLElement | null>;
  inputRef?: React.RefObject<HTMLElement | null>;
  status: string;
  enabled?: boolean;
}) {
  const { targetRef, inputRef, status, enabled = true } = opts;

  useEffect(() => {
    if (enabled && justInteractedHere()) bringIntoViewSoon(targetRef.current, { force: true, smooth: true });
  }, [enabled, targetRef]);

  const prev = useRef(status);
  useEffect(() => {
    if (enabled && prev.current !== "running" && status === "running") bringIntoViewSoon(targetRef.current, { force: true, smooth: true });
    prev.current = status;
  }, [status, enabled, targetRef]);

  useEffect(() => {
    if (!enabled || status !== "running") return;
    return holdTypingChrome();
  }, [status, enabled]);

  useEffect(() => {
    const input = inputRef?.current;
    if (!enabled || !input) return;
    let stop: (() => void) | null = null;
    let t = 0;
    const onFocus = () => {
      stop?.();
      stop = followViewport(() => targetRef.current);
      // Phones: the on-screen keyboard animates in for ~300 ms.
      window.clearTimeout(t);
      t = window.setTimeout(() => bringIntoView(targetRef.current), 380);
    };
    const onBlur = () => {
      stop?.();
      stop = null;
    };
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    if (document.activeElement === input) onFocus();
    return () => {
      window.clearTimeout(t);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      stop?.();
    };
  }, [enabled, inputRef, targetRef]);
}

/**
 * Games: scroll the whole game (HUD + play field) into view when it opens and
 * when play starts, follow the phone keyboard while its input is focused, and
 * hide the page chrome on small screens while playing.
 */
export function useGameFocus(opts: {
  rootRef: React.RefObject<HTMLElement | null>;
  inputRef?: React.RefObject<HTMLElement | null>;
  /** true while the game is actually being played (not menus / results). */
  playing: boolean;
}) {
  const { rootRef, inputRef, playing } = opts;

  useEffect(() => {
    bringIntoViewSoon(rootRef.current, { force: true, smooth: true });
  }, [rootRef]);

  useEffect(() => {
    if (!playing) return;
    bringIntoViewSoon(rootRef.current, { force: true, smooth: true });
    return holdTypingChrome();
  }, [playing, rootRef]);

  useEffect(() => {
    const input = inputRef?.current;
    if (!input) return;
    let stop: (() => void) | null = null;
    let t = 0;
    const onFocus = () => {
      stop?.();
      stop = followViewport(() => rootRef.current, { force: true });
      window.clearTimeout(t);
      t = window.setTimeout(() => bringIntoView(rootRef.current), 380);
    };
    const onBlur = () => {
      stop?.();
      stop = null;
    };
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    if (document.activeElement === input) onFocus();
    return () => {
      window.clearTimeout(t);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      stop?.();
    };
  }, [inputRef, rootRef]);
}
