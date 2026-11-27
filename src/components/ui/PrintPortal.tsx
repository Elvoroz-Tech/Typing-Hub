"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Free "Download as PDF": renders content into a print-only portal and opens
 * the browser's print dialog (Save as PDF works on every desktop and Android
 * browser). No PDF library, no server, works offline.
 */
export function usePrint() {
  const [node, setNode] = useState<React.ReactNode>(null);
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;
    const root = document.documentElement;
    root.classList.add("th-print-mode");
    const oldTitle = document.title;
    if (title) document.title = title;
    const done = () => {
      root.classList.remove("th-print-mode");
      document.title = oldTitle;
      setNode(null);
    };
    window.addEventListener("afterprint", done, { once: true });
    // Let the portal paint (fonts included) before opening the dialog.
    const id = window.setTimeout(() => window.print(), 250);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("afterprint", done);
    };
  }, [node, title]);

  const print = useCallback((content: React.ReactNode, docTitle?: string) => {
    setTitle(docTitle || null);
    setNode(content);
  }, []);

  const portal = node && typeof document !== "undefined" ? createPortal(<div id="th-print-root">{node}</div>, document.body) : null;
  return { print, portal };
}
