import type { MetadataRoute } from "next";
import { EXAMS } from "@/data/exams";
import { GAMES } from "@/data/games";
import { PROFESSIONS } from "@/data/professions";
import { absoluteUrl, features } from "@/config/site";

/**
 * /sitemap.xml — every public, indexable page. All URLs are built from
 * NEXT_PUBLIC_SITE_URL, so changing the domain = change that one variable
 * and redeploy. hreflang alternates point to the same URL (the UI language
 * switch is client-side; content is bilingual on the same page).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  type Freq = MetadataRoute.Sitemap[number]["changeFrequency"];
  const page = (path: string, priority: number, changeFrequency: Freq = "weekly") => ({
    url: absoluteUrl(path),
    lastModified: now,
    changeFrequency,
    priority,
    alternates: { languages: { "en-IN": absoluteUrl(path), "hi-IN": absoluteUrl(path) } },
  });
  return [
    page("/", 1, "daily"),
    page("/exams", 0.95),
    ...EXAMS.map((e) => page(`/exams/${e.slug}`, e.popular ? 0.9 : 0.8)),
    page("/keyboard-check", 0.8, "monthly"),
    page("/steno", 0.85, "monthly"),
    page("/hindi-keyboard", 0.85, "monthly"),
    page("/10-key-test", 0.7, "monthly"),
    page("/text-expander", 0.6, "monthly"),
    page("/study-plan", 0.7, "monthly"),
    page("/tools", 0.6, "monthly"),
    ...PROFESSIONS.map((p) => page(`/for/${p.slug}`, 0.75, "monthly")),
    page("/drills", 0.7),
    page("/daily", 0.7, "daily"),
    page("/games", 0.75),
    ...GAMES.map((g) => page(`/games/${g.slug}`, 0.6, "monthly")),
    page("/word-excel-practice", 0.6, "monthly"),
    page("/guides/hindi-typing", 0.7, "monthly"),
    page("/verify", 0.3, "yearly"),
    ...(features.institutes ? [page("/institute", 0.5, "monthly")] : []),
    page("/about-us", 0.4, "yearly"),
    page("/accessibility", 0.4, "yearly"),
    page("/contact-us", 0.3, "yearly"),
    page("/privacy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
