"use client";

import { useReportWebVitals } from "next/web-vitals";
import { track } from "@/lib/client/analytics";

/**
 * Field Core Web Vitals (LCP, INP, CLS, FCP, TTFB) -> GA4 event "web_vitals".
 * Mounted only when the Google tag is enabled. No personal data is sent.
 */
export function WebVitals() {
  useReportWebVitals((m) => {
    track("web_vitals", {
      metric: m.name,
      value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value),
      rating: m.rating,
      id: m.id,
      page: window.location.pathname,
    });
  });
  return null;
}
