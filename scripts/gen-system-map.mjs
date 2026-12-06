#!/usr/bin/env node
/**
 * System map generator (v2.10.0) — keeps the admin navbar and Admin → System map up to date AUTOMATICALLY.
 *
 * Scans the source tree and writes src/generated/system-map.ts:
 *   • admin sections  — every src/components/admin/pages/*.tsx that exports `adminSections`
 *   • site pages      — every src/app/**\/page.tsx (route groups removed, dynamic segments marked), with the title
 *                       from its metadata and a category (first path segment; override with a
 *                       `// @nav-category: Name` comment in the page file)
 *   • SEO / system files — robots, sitemap, manifest, *.txt / *.xml routes outside /api
 *   • API endpoints   — every src/app/api/**\/route.ts with its HTTP methods
 *   • data models     — every src/models/*.ts
 * Feature flags and ad placements are read live from src/config/site.ts and src/data/adPlacements.ts by the navbar.
 *
 * Runs before `npm run dev` and `npm run build` (predev / prebuild) and with `npm run system-map`.
 * `--check` exits 1 when the file is out of date (tests/system-map.test.ts uses it).
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join, relative, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "src/generated/system-map.ts");
const posix = (p) => p.split(sep).join("/");

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir).sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// ── admin sections ────────────────────────────────────────────────────────────────────────────────────
const adminDir = join(root, "src/components/admin/pages");
const adminModules = readdirSync(adminDir)
  .filter((f) => f.endsWith(".tsx"))
  .sort()
  .filter((f) => /export\s+const\s+adminSections\b/.test(readFileSync(join(adminDir, f), "utf8")))
  .map((f) => f.replace(/\.tsx$/, ""));

// ── site pages ────────────────────────────────────────────────────────────────────────────────────────
const appDir = join(root, "src/app");
const CATEGORY = {
  "": "Home",
  exams: "Exams",
  games: "Games",
  drills: "Practice",
  daily: "Practice",
  read: "Practice",
  steno: "Practice",
  "word-excel-practice": "Practice",
  tools: "Tools",
  "10-key-test": "Tools",
  "keyboard-check": "Tools",
  "hindi-keyboard": "Tools",
  "text-expander": "Tools",
  "study-plan": "Tools",
  guides: "Guides",
  methodology: "Guides",
  for: "Professions",
  institute: "Institutes",
  verify: "Certificates",
  user: "Account",
  admin: "Admin",
  "about-us": "Info & legal",
  "contact-us": "Info & legal",
  privacy: "Info & legal",
  terms: "Info & legal",
  accessibility: "Info & legal",
  offline: "Info & legal",
};

const human = (s) =>
  s
    .replace(/^\[+\.{0,3}|\]+$/g, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

function routeOf(file, base, fileName) {
  const rel = posix(relative(base, file)).replace(new RegExp(`(^|/)${fileName}$`), "");
  const segs = rel.split("/").filter(Boolean).filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith("@"));
  return "/" + segs.join("/");
}

function titleOf(src) {
  const m = src.match(/\btitle\s*:\s*(?:\{\s*absolute\s*:\s*)?(["'`])((?:(?!\1).){2,140})\1/);
  if (!m) return null;
  return m[2].replace(/\$\{[^}]*\}/g, "…").replace(/\s+[—|–-]\s+.*$/, "").trim() || null;
}

const pages = walk(appDir)
  .filter((f) => /(^|[\\/])page\.tsx?$/.test(f))
  .map((f) => {
    const src = readFileSync(f, "utf8");
    const path = routeOf(f, appDir, "page.tsx?").replace(/\/page\.tsx?$/, "") || "/";
    const first = path.split("/")[1] || "";
    const override = src.match(/@nav-category:\s*([^\n*]+)/);
    const dynamic = /\[/.test(path);
    const parts = path.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    let title = titleOf(src) || (path === "/" ? "Home" : human(last));
    if (dynamic && /^…/.test(title)) title = `${human(parts[parts.length - 2] || last)} — one page per item`;
    return {
      path,
      file: posix(relative(root, f)),
      title,
      category: (override ? override[1].trim() : CATEGORY[first]) || "Other pages",
      dynamic,
    };
  })
  .map((p) => ({ ...p, path: p.path.replace(/\/page$/, "") || "/" }))
  .sort((a, b) => a.path.localeCompare(b.path));

// SEO / system files (robots.ts, sitemap.ts, manifest.ts, icon, opengraph-image, *.txt/route.ts …)
const special = [
  ...readdirSync(appDir)
    .filter((f) => /^(robots|sitemap|manifest|icon|opengraph-image|apple-icon)\.(ts|tsx)$/.test(f))
    .map((f) => ({ path: { robots: "/robots.txt", sitemap: "/sitemap.xml", manifest: "/manifest.webmanifest", icon: "/icon", "opengraph-image": "/opengraph-image", "apple-icon": "/apple-icon" }[f.replace(/\.(ts|tsx)$/, "")], file: posix(relative(root, join(appDir, f))) })),
  ...walk(appDir)
    .filter((f) => /(^|[\\/])route\.ts$/.test(f) && !posix(relative(appDir, f)).startsWith("api/"))
    .map((f) => ({ path: routeOf(f, appDir, "route.ts").replace(/\/route\.ts$/, ""), file: posix(relative(root, f)) })),
].sort((a, b) => a.path.localeCompare(b.path));

// ── API endpoints ─────────────────────────────────────────────────────────────────────────────────────
const apiDir = join(appDir, "api");
const api = walk(apiDir)
  .filter((f) => /(^|[\\/])route\.ts$/.test(f))
  .map((f) => {
    const src = readFileSync(f, "utf8");
    const path = "/api" + routeOf(f, apiDir, "route.ts").replace(/\/route\.ts$/, "").replace(/^\/$/, "");
    const methods = [...new Set([...src.matchAll(/export\s+(?:const|async\s+function|function)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((m) => m[1]))];
    const doc = src.match(/\/\*\*\s*\n?\s*\*?\s*([^\n*][^\n]*)/);
    const area = path.startsWith("/api/admin/auth") || path.startsWith("/api/user/auth")
      ? "Sign-in"
      : path.startsWith("/api/admin")
        ? "Admin"
        : path.startsWith("/api/cron")
          ? "Cron"
          : /webhook/.test(path)
            ? "Webhooks"
            : path.startsWith("/api/user") || path.startsWith("/api/subscription") || path.startsWith("/api/codes") || path.startsWith("/api/addons")
              ? "Members"
              : "Public";
    return { path, methods, area, file: posix(relative(root, f)), note: doc ? doc[1].trim().slice(0, 160) : "" };
  })
  .sort((a, b) => a.path.localeCompare(b.path));

// ── models ────────────────────────────────────────────────────────────────────────────────────────────
const modelsDir = join(root, "src/models");
const models = readdirSync(modelsDir)
  .filter((f) => f.endsWith(".ts") && !f.startsWith("_"))
  .sort()
  .map((f) => {
    const src = readFileSync(join(modelsDir, f), "utf8");
    const doc = src.match(/\/\*\*\s*\n?\s*\*?\s*([^\n*][^\n]*)/);
    return { name: f.replace(/\.ts$/, ""), file: `src/models/${f}`, note: doc ? doc[1].trim().slice(0, 160) : "" };
  });

// ── write ─────────────────────────────────────────────────────────────────────────────────────────────
const J = (v) => JSON.stringify(v, null, 2);
const out = `/* eslint-disable */
// AUTO-GENERATED by scripts/gen-system-map.mjs — do not edit by hand.
// Re-run: npm run system-map  (also runs automatically before \`npm run dev\` and \`npm run build\`).
import type { AdminSection } from "@/components/admin/types";
${adminModules.map((m, i) => `import { adminSections as s${i} } from "@/components/admin/pages/${m}";`).join("\n")}

export interface SitePage { path: string; file: string; title: string; category: string; dynamic: boolean }
export interface SystemFile { path: string; file: string }
export interface ApiEndpoint { path: string; methods: string[]; area: string; file: string; note: string }
export interface DataModel { name: string; file: string; note: string }

/** Admin sections from every admin page module (file name → sections). */
export const ADMIN_SECTION_SOURCES: { file: string; sections: AdminSection[] }[] = [
${adminModules.map((m, i) => `  { file: "src/components/admin/pages/${m}.tsx", sections: s${i} },`).join("\n")}
];

export const SITE_PAGES: SitePage[] = ${J(pages)};

export const SYSTEM_FILES: SystemFile[] = ${J(special)};

export const API_ENDPOINTS: ApiEndpoint[] = ${J(api)};

export const DATA_MODELS: DataModel[] = ${J(models)};
`;

const current = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
if (process.argv.includes("--check")) {
  if (current !== out) {
    console.error("src/generated/system-map.ts is out of date — run: npm run system-map");
    process.exit(1);
  }
  console.log("system map up to date");
} else if (current !== out) {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, out);
  if (!process.argv.includes("--quiet")) console.log(`system map: ${adminModules.length} admin modules, ${pages.length} pages, ${api.length} API endpoints, ${models.length} models`);
}
