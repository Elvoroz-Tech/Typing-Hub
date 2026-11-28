"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Minus, Plus, Timer, Gauge, Target, RotateCw, Keyboard } from "lucide-react";
import type { TypingEngine } from "@/hooks/useTypingEngine";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";
import { focusNoScroll } from "@/lib/client/typingFocus";

/**
 * Full-screen landscape typing ("OTG mode").
 *
 * For people who plug a USB keyboard into a phone or tablet with an OTG cable:
 * the typing box becomes the full-screen element, the device is asked to turn
 * to landscape, and only three things stay on screen — the text, a slim bar
 * with time / speed / accuracy, and the keys that control the mode.
 *
 * Works everywhere: real Fullscreen API where it exists (Android, iPad,
 * desktops) and a fixed full-window overlay where it doesn't (iPhone Safari).
 */

const FS_KEY = "th.otg.fs.v1";
export const OTG_OPEN_EVENT = "th:otg-open";

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

const fsElement = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;

async function enterFullscreen(el: HTMLElement): Promise<boolean> {
  const e = el as FsEl;
  try {
    if (e.requestFullscreen) await e.requestFullscreen({ navigationUI: "hide" });
    else if (e.webkitRequestFullscreen) await e.webkitRequestFullscreen();
    else return false;
    return true;
  } catch {
    return false;
  }
}

async function exitFullscreen() {
  const d = document as FsDoc;
  try {
    if (!fsElement()) return;
    if (d.exitFullscreen) await d.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch {
    /* already out */
  }
}

async function lockLandscape(): Promise<boolean> {
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (!o?.lock) return false;
    await o.lock("landscape");
    return true;
  } catch {
    return false;
  }
}

function unlockOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* ignore */
  }
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Default text size from the screen: bigger on tablets, readable on landscape phones. */
const autoSize = () => {
  const h = Math.min(window.innerHeight, window.innerWidth);
  return h < 420 ? 24 : h < 700 ? 30 : 34;
};

interface Props {
  engine: TypingEngine;
  /** The element that becomes full screen (the typing box root). */
  hostRef: React.RefObject<HTMLElement | null>;
  /** The hidden input that receives the keys — kept focused at all times. */
  inputRef: React.RefObject<HTMLElement | null>;
  /** Called with the text size while the mode is on (null = off). */
  onSize: (px: number | null) => void;
  /** Hide the entry button (e.g. strict exam screen) — the tip/event can still open it. */
  hideButton?: boolean;
}

export function OtgMode({ engine, hostRef, inputRef, onSize, hideButton }: Props) {
  const { L } = useI18n();
  const [on, setOn] = useState(false);
  const [size, setSize] = useState(28);
  const [portrait, setPortrait] = useState(false);
  const realFs = useRef(false);
  const onRef = useRef(false);
  const sizeRef = useRef(28);

  const refocus = useCallback(() => window.setTimeout(() => focusNoScroll(inputRef.current), 30), [inputRef]);

  const close = useCallback(async () => {
    if (!onRef.current) return;
    onRef.current = false;
    setOn(false);
    onSize(null);
    hostRef.current?.removeAttribute("data-otg");
    document.documentElement.removeAttribute("data-th-otg");
    unlockOrientation();
    if (realFs.current) {
      realFs.current = false;
      await exitFullscreen();
    }
    refocus();
  }, [hostRef, onSize, refocus]);

  const open = useCallback(async () => {
    const host = hostRef.current;
    if (!host || onRef.current) return;
    const px = lsGet<number>(FS_KEY, 0) || autoSize();
    onRef.current = true;
    sizeRef.current = px;
    setSize(px);
    onSize(px);
    host.setAttribute("data-otg", "1");
    document.documentElement.setAttribute("data-th-otg", "1");
    setOn(true);
    // Fullscreen must be requested inside the click handler's user gesture.
    realFs.current = await enterFullscreen(host);
    await lockLandscape();
    refocus();
  }, [hostRef, onSize, refocus]);

  // Leave the mode when the browser leaves full screen (Esc, back gesture, system UI).
  useEffect(() => {
    const onChange = () => {
      if (realFs.current && !fsElement()) {
        realFs.current = false;
        void close();
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, [close]);

  // "Open full screen" buttons elsewhere on the page (OTG tip) send an event.
  useEffect(() => {
    const onOpen = () => {
      const host = hostRef.current;
      // Only the first visible typing box answers.
      if (!host || host.getClientRects().length === 0) return;
      void open();
    };
    window.addEventListener(OTG_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OTG_OPEN_EVENT, onOpen);
  }, [hostRef, open]);

  const bump = useCallback(
    (d: number) => {
      const n = Math.max(18, Math.min(56, sizeRef.current + d));
      sizeRef.current = n;
      setSize(n);
      lsSet(FS_KEY, n);
      onSize(n);
    },
    [onSize],
  );

  // Keys while the mode is on: Esc exits (overlay mode), Alt+↑/↓ change size.
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        void close();
      } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        bump(e.key === "ArrowUp" ? 2 : -2);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [on, close, bump]);

  // Portrait hint when the lock is not possible (iOS, desktop windows).
  useEffect(() => {
    if (!on) return;
    const check = () => setPortrait(window.innerHeight > window.innerWidth && window.matchMedia("(pointer: coarse)").matches);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [on]);

  // The test ended → hand the screen back so the result is visible.
  useEffect(() => {
    if (on && engine.status === "finished") void close();
  }, [on, engine.status, close]);

  useEffect(() => () => {
    document.documentElement.removeAttribute("data-th-otg");
  }, []);

  const { live } = engine;
  const time = live.remaining != null ? live.remaining : live.elapsed;
  // Buttons must not steal focus from the hidden input.
  const keep = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault();

  if (!on) {
    if (hideButton) return null;
    return (
      <button
        type="button"
        className="th-otg-open"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          void open();
        }}
        aria-label={L("Full-screen typing (for USB / OTG keyboards)", "फ़ुल-स्क्रीन टाइपिंग (USB / OTG कीबोर्ड के लिए)")}
        title={L("Full-screen typing — best with a keyboard on an OTG cable", "फ़ुल-स्क्रीन टाइपिंग — OTG केबल वाले कीबोर्ड के साथ सबसे अच्छा")}
      >
        <Maximize2 size={15} aria-hidden="true" />
        <span>{L("Full screen", "फ़ुल स्क्रीन")}</span>
      </button>
    );
  }

  return (
    <div className="th-otg-bar" role="toolbar" aria-label={L("Full-screen typing controls", "फ़ुल-स्क्रीन टाइपिंग नियंत्रण")} onMouseDown={keep}>
      <div className="th-otg-stats" aria-live="off">
        <span className={`th-otg-stat${live.remaining != null && live.remaining <= 10 && engine.status === "running" ? " is-low" : ""}`}>
          <Timer size={15} aria-hidden="true" /> <strong>{fmt(time)}</strong>
        </span>
        <span className="th-otg-stat">
          <Gauge size={15} aria-hidden="true" /> <strong>{live.wpm}</strong> <small>WPM</small>
        </span>
        <span className="th-otg-stat">
          <Target size={15} aria-hidden="true" /> <strong>{live.accuracy}%</strong>
        </span>
      </div>
      {portrait && (
        <span className="th-otg-rotate">
          <RotateCw size={14} aria-hidden="true" /> {L("Turn sideways for more room", "ज़्यादा जगह के लिए फ़ोन तिरछा करें")}
        </span>
      )}
      <div className="th-otg-keys">
        <span className="th-otg-hint" aria-hidden="true">
          <Keyboard size={14} /> <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> {L("size", "आकार")} · <kbd>Esc</kbd> {L("exit", "बाहर")}
        </span>
        <button type="button" className="th-otg-btn" onMouseDown={keep} onClick={() => { bump(-2); refocus(); }} aria-label={L("Smaller text", "छोटा टेक्स्ट")}>
          <Minus size={16} />
        </button>
        <span className="th-otg-size" aria-label={L(`Text size ${size}`, `टेक्स्ट आकार ${size}`)}>{size}</span>
        <button type="button" className="th-otg-btn" onMouseDown={keep} onClick={() => { bump(2); refocus(); }} aria-label={L("Larger text", "बड़ा टेक्स्ट")}>
          <Plus size={16} />
        </button>
        <button type="button" className="th-otg-btn th-otg-exit" onMouseDown={keep} onClick={() => void close()}>
          <Minimize2 size={16} aria-hidden="true" /> <span>{L("Exit", "बाहर निकलें")}</span>
        </button>
      </div>
    </div>
  );
}
