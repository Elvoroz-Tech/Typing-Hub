"use client";

/**
 * Google tag (GA4) helpers. Active only when NEXT_PUBLIC_GOOGLE_TAG_ID is set
 * (e.g. G-XXXXXXXXXX). Without it every call is a no-op.
 */
type Gtag = (...args: unknown[]) => void;

export const GOOGLE_TAG_ID = (process.env.NEXT_PUBLIC_GOOGLE_TAG_ID || "").trim();
export const googleTagEnabled = /^(G|GT|AW|DC)-[A-Z0-9-]{4,}$/i.test(GOOGLE_TAG_ID);

const gtag = (): Gtag | null => {
  if (!googleTagEnabled || typeof window === "undefined") return null;
  return (window as unknown as { gtag?: Gtag }).gtag ?? null;
};

export function trackPageView(url: string) {
  gtag()?.("event", "page_view", { page_location: window.location.origin + url, page_path: url, page_title: document.title });
}

/** Custom event, e.g. track("test_complete", { kind: "exam", wpm: 42 }). Never send personal data. */
export function track(name: string, params: Record<string, string | number | boolean | undefined> = {}) {
  gtag()?.("event", name, params);
}
