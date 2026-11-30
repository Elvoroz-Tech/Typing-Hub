import type { MetadataRoute } from "next";
import { EXAMS } from "@/data/exams";
import { GAMES } from "@/data/games";
import { PROFESSIONS } from "@/data/professions";
import { CONTENT_UPDATED, type ContentSection } from "@/data/contentDates";
import { absoluteUrl, features } from "@/config/site";

/**
 * /sitemap.xml — every public, indexable page, built from NEXT_PUBLIC_SITE_URL.
 *
 * - `lastModified` is a REAL date (src/data/contentDates.ts, or an exam's own
 *   review date) — never "now". Google ignores lastmod when it is always today.
 * - No hreflang yet: the Hindi UI is a client-side switch on the same URL, so
 *   there is no separate Hindi URL to point to. Add alternates only when real
 *   /hi/ pages exist (docs/35, section 6).
 * - Pages that redirect or are noindex (/languages, /contac-us, /verify/*, /user/*) are NOT listed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, section: ContentSection, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "monthly", date?: string) => ({
    url: absoluteUrl(path),
    lastModified: new Date(date ?? CONTENT_UPDATED[section]),
    changeFrequency,
    priority,
  });
  return [
    page("/", "home", 1, "weekly"),
    page("/exams", "exams", 0.95, "weekly"),
    ...EXAMS.map((e) => page(`/exams/${e.slug}`, "exams", e.popular ? 0.9 : 0.8, "monthly", e.verifiedAt ?? CONTENT_UPDATED.examsReviewed)),
    page("/guides", "guides", 0.8),
    page("/guides/typing-speed-required-for-government-jobs", "guides", 0.85),
    page("/guides/full-and-half-mistakes-typing-test", "guides", 0.8),
    page("/guides/hindi-typing", "guides", 0.8),
    page("/methodology", "guides", 0.5, "yearly"),
    page("/tools", "tools", 0.6),
    page("/tools/net-speed-calculator", "tools", 0.8),
    page("/tools/kdph-wpm-converter", "tools", 0.75),
    page("/tools/exam-speed-finder", "tools", 0.8),
    page("/keyboard-check", "tools", 0.8),
    page("/steno", "tools", 0.85),
    page("/hindi-keyboard", "tools", 0.85),
    page("/10-key-test", "tools", 0.7),
    page("/text-expander", "tools", 0.6),
    page("/study-plan", "tools", 0.7),
    ...PROFESSIONS.map((p) => page(`/for/${p.slug}`, "professions", 0.75)),
    page("/drills", "tools", 0.7),
    page("/daily", "tools", 0.7, "daily"),
    page("/games", "games", 0.75),
    ...GAMES.map((g) => page(`/games/${g.slug}`, "games", 0.6)),
    page("/word-excel-practice", "tools", 0.6),
    page("/verify", "legal", 0.3, "yearly"),
    ...(features.institutes ? [page("/institute", "tools", 0.5)] : []),
    page("/about-us", "about", 0.4, "yearly"),
    page("/accessibility", "legal", 0.4, "yearly"),
    page("/contact-us", "legal", 0.3, "yearly"),
    page("/privacy", "legal", 0.2, "yearly"),
    page("/terms", "legal", 0.2, "yearly"),
  ];
}
