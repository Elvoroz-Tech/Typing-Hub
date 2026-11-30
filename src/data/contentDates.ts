/**
 * Real "last modified" dates for the sitemap (ISO, YYYY-MM-DD).
 *
 * Google only trusts <lastmod> when it is accurate, so these are NOT "now".
 * Bump the matching entry by hand when that section's content really changes
 * (new rule, new copy, new feature) — never on a plain redeploy.
 */
export const CONTENT_UPDATED = {
  home: "2026-11-30",
  exams: "2026-11-29",
  /** Date the exam presets were last reviewed against their sources (see /methodology). */
  examsReviewed: "2026-11-29",
  tools: "2026-11-30",
  guides: "2026-11-30",
  games: "2026-11-28",
  professions: "2026-11-28",
  about: "2026-11-30",
  legal: "2026-11-28",
} as const;

export type ContentSection = keyof typeof CONTENT_UPDATED;
