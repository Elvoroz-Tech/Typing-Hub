import { features } from "@/config/site";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL } from "@/data/adPlacements";
import { EXAMS } from "@/data/exams";
import { GAMES } from "@/data/games";
import { PROFESSIONS } from "@/data/professions";
import { ADMIN_SECTION_SOURCES, API_ENDPOINTS, DATA_MODELS, SITE_PAGES, SYSTEM_FILES } from "@/generated/system-map";
import { ADMIN_GROUPS, type AdminSection } from "./types";

/**
 * Everything the admin navbar and Admin → System map list (v2.10.0). All of it is DISCOVERED, never typed by hand:
 * admin sections from `adminSections` exports, pages / API / models from the generated system map, feature flags from
 * `features` in src/config/site.ts, ad placements from src/data/adPlacements.ts, and dynamic pages from the data
 * files (exams, games, professions). Adding any of those makes it appear here.
 */

export type NavKind = "section" | "tab" | "page" | "feature" | "placement" | "api" | "model" | "file";
export interface NavEntry {
  key: string;
  kind: NavKind;
  label: string;
  /** Second line / tooltip. */
  sub?: string;
  /** Group inside its category. */
  group: string;
  /** Admin target for go(): "users", "promotions/placements/site.top-banner" … */
  go?: string;
  /** Public URL (opens in a new tab). */
  href?: string;
  /** Small text badge (on / off, GET POST …). */
  tag?: string;
  tone?: "green" | "red" | "amber" | "blue";
  search: string;
  section?: AdminSection;
}

export interface NavCategory { id: string; label: string; entries: NavEntry[] }

/** All admin sections that are switched on, in group order. Duplicate ids: the first file wins (and tests fail). */
export function adminSections(): AdminSection[] {
  const seen = new Set<string>();
  const all = ADMIN_SECTION_SOURCES.flatMap((s) => s.sections).filter((s) => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return !s.when || s.when();
  });
  const groups = groupOrder(all);
  return all.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || (a.order ?? 50) - (b.order ?? 50) || a.label.localeCompare(b.label));
}

export function groupOrder(sections: AdminSection[]): string[] {
  const known: string[] = [...ADMIN_GROUPS];
  for (const s of sections) if (!known.includes(s.group)) known.push(s.group);
  return known;
}

const FEATURE_INFO: Record<string, { label: string; env: string; section?: string; note: string }> = {
  ads: { label: "Advertising", env: "NEXT_PUBLIC_ENABLE_ADS", section: "promotions", note: "Ad placements, interstitials and the Advertising admin." },
  paidPlans: { label: "Paid plans", env: "NEXT_PUBLIC_ENABLE_PAID_PLANS", section: "subscriptions", note: "Pro subscription, add-ons, codes, payments." },
  googleLogin: { label: "Google sign-in", env: "NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN", note: "Sign in with Google button." },
  institutes: { label: "Institutes", env: "NEXT_PUBLIC_ENABLE_INSTITUTES", section: "institutes", note: "Coaching-institute batches and assignments." },
  pwa: { label: "Installable app (PWA)", env: "NEXT_PUBLIC_ENABLE_PWA", note: "Install button and offline practice." },
  brandIntro: { label: "Brand intro", env: "NEXT_PUBLIC_ENABLE_BRAND_INTRO", note: "Door intro animation on page load." },
};
const snake = (k: string) => k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase();
const humanKey = (k: string) => k.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^\w/, (c) => c.toUpperCase());

export interface FeatureRow { key: string; label: string; on: boolean; env: string; note: string; section?: string }
export function featureRows(): FeatureRow[] {
  const rows: FeatureRow[] = Object.entries(features).map(([key, on]) => {
    const info = FEATURE_INFO[key];
    return { key, on: !!on, label: info?.label || humanKey(key), env: info?.env || `NEXT_PUBLIC_ENABLE_${snake(key)}`, note: info?.note || "", section: info?.section };
  });
  rows.push({ key: "ai", label: "AI features", on: process.env.NEXT_PUBLIC_AI_AVAILABLE === "1", env: "AI keys (ANTHROPIC_API_KEY / OPENAI_API_KEY)", note: "AI coach and passage generation (built-in fallbacks when off).", section: "ai" });
  return rows;
}

/** Dynamic pages expanded from the data files, keyed by their route pattern. */
function dynamicChildren(pattern: string): { path: string; title: string }[] {
  if (pattern === "/exams/[slug]") return EXAMS.map((e) => ({ path: `/exams/${e.slug}`, title: e.shortName }));
  if (pattern === "/games/[slug]") return GAMES.map((g) => ({ path: `/games/${g.slug}`, title: g.title }));
  if (pattern === "/for/[profession]") return PROFESSIONS.map((p) => ({ path: `/for/${p.slug}`, title: p.title }));
  return [];
}

const norm = (...s: (string | undefined)[]) => s.filter(Boolean).join(" ").toLowerCase();

export function navCatalog(): NavCategory[] {
  const sections = adminSections();
  const admin: NavEntry[] = sections.flatMap((s) => [
    { key: `section:${s.id}`, kind: "section" as const, label: s.label, sub: s.description, group: s.group, go: s.id, search: norm(s.label, s.description, s.group, ...(s.keywords || [])), section: s },
    ...(s.tabs || []).map((t) => ({ key: `tab:${s.id}/${t.id}`, kind: "tab" as const, label: t.label, sub: `${s.label} › ${t.label}`, group: s.group, go: `${s.id}/${t.id}`, search: norm(s.label, t.label, s.group) })),
  ]);

  const pages: NavEntry[] = SITE_PAGES.filter((p) => p.category !== "Admin").flatMap((p) => {
    const kids = p.dynamic ? dynamicChildren(p.path) : [];
    const self: NavEntry = { key: `page:${p.path}`, kind: "page", label: p.title, sub: p.path, group: p.category, href: p.dynamic ? undefined : p.path, tag: p.dynamic ? `${kids.length || "dynamic"}` : undefined, search: norm(p.title, p.path, p.category) };
    return [self, ...kids.map((k) => ({ key: `page:${k.path}`, kind: "page" as const, label: `  ${k.title}`, sub: k.path, group: p.category, href: k.path, search: norm(k.title, k.path, p.category) }))];
  });
  const files: NavEntry[] = SYSTEM_FILES.map((f) => ({ key: `file:${f.path}`, kind: "file", label: f.path, sub: f.file, group: "SEO & system files", href: f.path, search: norm(f.path, f.file, "seo") }));

  const feats: NavEntry[] = featureRows().map((f) => ({ key: `feature:${f.key}`, kind: "feature", label: f.label, sub: `${f.env} — ${f.note}`, group: f.on ? "On" : "Off", go: f.section && sections.some((s) => s.id === f.section) ? f.section : "system-map/features", tag: f.on ? "on" : "off", tone: f.on ? "green" : undefined, search: norm(f.label, f.key, f.env, f.note, f.on ? "on enabled" : "off disabled") }));

  const placements: NavEntry[] = AD_PLACEMENTS.map((p) => ({ key: `placement:${p.id}`, kind: "placement", label: p.label, sub: `${p.id} · ${PLACEMENT_TYPE_LABEL[p.type]} · ${p.position}`, group: p.page, go: `promotions/placements/${p.id}`, tag: PLACEMENT_TYPE_LABEL[p.type].split(" ")[0].toLowerCase(), search: norm(p.label, p.id, p.page, p.position, p.type, "ad advert placement") }));

  const api: NavEntry[] = API_ENDPOINTS.map((a) => ({ key: `api:${a.path}`, kind: "api", label: a.path.replace(/^\/api/, ""), sub: `${a.methods.join(" ")} — ${a.note || a.file}`, group: a.area, go: "system-map/api", tag: a.methods.join(" "), search: norm(a.path, a.methods.join(" "), a.area, a.note) }));

  const data: NavEntry[] = DATA_MODELS.map((m) => ({ key: `model:${m.name}`, kind: "model", label: m.name, sub: m.note || m.file, group: "Collections", go: "system-map/data", search: norm(m.name, m.note, "model collection database") }));

  return [
    { id: "admin", label: "Admin", entries: admin },
    { id: "pages", label: "Site pages", entries: [...pages, ...files] },
    { id: "features", label: "Features", entries: feats },
    { id: "placements", label: "Ad placements", entries: placements },
    { id: "api", label: "API endpoints", entries: api },
    { id: "data", label: "Data", entries: data },
  ];
}
