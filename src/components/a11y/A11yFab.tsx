"use client";

import { useEffect, useRef, useState } from "react";
import { Accessibility, X } from "lucide-react";
import { A11yPanel } from "./A11yPanel";
import { useA11y } from "@/components/providers/A11yProvider";
import { A11Y_OPEN_EVENT } from "@/lib/client/a11y";

/** Inputs that receive typing — the button fades out of the way while they are focused. */
const TYPING_INPUTS = ".th-stage-input, .th-game-input, .th-office-input, textarea";

/**
 * Floating accessibility button + settings dialog, available on every page.
 * Opens with a click, Alt+Shift+A, or `openA11yPanel()` from anywhere.
 */
export function A11yFab() {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const { settings } = useA11y();

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && (e.key === "A" || e.key === "a" || e.code === "KeyA")) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onFocusIn = (e: FocusEvent) => setTyping(!!(e.target as HTMLElement | null)?.matches?.(TYPING_INPUTS));
    const onFocusOut = () => setTyping(false);
    window.addEventListener(A11Y_OPEN_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener(A11Y_OPEN_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // focus management + Escape
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const d = dialogRef.current;
    d?.querySelector<HTMLElement>("button, input")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === "Tab" && d) {
        const f = [...d.querySelectorAll<HTMLElement>("button:not([disabled]), input, [tabindex]:not([tabindex='-1'])")];
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      (prev && prev !== document.body ? prev : btnRef.current)?.focus?.();
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`th-a11y-fab${typing && !open ? " is-quiet" : ""}`}
        aria-label="Accessibility settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Accessibility settings (Alt + Shift + A)"
        onClick={() => setOpen((v) => !v)}
      >
        <Accessibility size={24} aria-hidden="true" />
      </button>
      {open && (
        <div className="th-a11y-backdrop" onMouseDown={() => setOpen(false)}>
          <div ref={dialogRef} className="th-a11y-dialog" role="dialog" aria-modal="true" aria-labelledby="th-a11y-title" onMouseDown={(e) => e.stopPropagation()}>
            <header className="th-a11y-dialog-head">
              <h2 id="th-a11y-title"><Accessibility size={22} aria-hidden="true" /> Accessibility</h2>
              <button type="button" className="th-icon-btn" onClick={() => setOpen(false)} aria-label="Close accessibility settings"><X size={20} /></button>
            </header>
            <A11yPanel compact />
          </div>
        </div>
      )}
      {settings.readingGuide && <ReadingGuide />}
    </>
  );
}

/** A soft horizontal band that follows the pointer, to keep your place while reading. */
function ReadingGuide() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let y = -200;
    const move = (e: PointerEvent) => {
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        if (ref.current) ref.current.style.transform = `translateY(${y - 22}px)`;
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={ref} className="th-a11y-guide" aria-hidden="true" />;
}
