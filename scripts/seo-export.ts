/**
 * Writes static copies of robots.txt, sitemap.xml, llms.txt, humans.txt,
 * security.txt and opensearch.xml into seo-static/ for reference or for
 * hosts that need flat files.  Usage:
 *   npm run seo:export   (defaults to https://typingyatra.online; override with SITE_URL=…)
 * The live site serves the dynamic versions (src/app/*) — don't copy these into public/.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const url = (process.env.SITE_URL || "https://typingyatra.online").replace(/\/$/, "");
process.env.NEXT_PUBLIC_SITE_URL = url;

async function main() {
  const out = join(process.cwd(), "seo-static");
  mkdirSync(join(out, ".well-known"), { recursive: true });
  const robots = (await import("../src/app/robots")).default();
  const sitemap = (await import("../src/app/sitemap")).default();
  const rules = Array.isArray(robots.rules) ? robots.rules : [robots.rules];
  const robotsTxt = rules.map((r) => {
    const ua = Array.isArray(r.userAgent) ? r.userAgent : [r.userAgent ?? "*"];
    const allow = r.allow ? (Array.isArray(r.allow) ? r.allow : [r.allow]) : [];
    const dis = r.disallow ? (Array.isArray(r.disallow) ? r.disallow : [r.disallow]) : [];
    return [...ua.map((u) => `User-Agent: ${u}`), ...allow.map((a) => `Allow: ${a}`), ...dis.map((d) => `Disallow: ${d}`)].join("\n");
  }).join("\n\n") + `\n\nHost: ${robots.host}\nSitemap: ${robots.sitemap}\n`;
  writeFileSync(join(out, "robots.txt"), robotsTxt);

  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...sitemap.map((e) => {
      const lm = e.lastModified ? new Date(e.lastModified).toISOString() : "";
      const alts = Object.entries(e.alternates?.languages ?? {}).map(([l, h]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(String(h))}"/>`).join("\n");
      return `  <url>\n    <loc>${esc(e.url)}</loc>\n${lm ? `    <lastmod>${lm}</lastmod>\n` : ""}${e.changeFrequency ? `    <changefreq>${e.changeFrequency}</changefreq>\n` : ""}${e.priority != null ? `    <priority>${e.priority}</priority>\n` : ""}${alts ? alts + "\n" : ""}  </url>`;
    }), "</urlset>", ""].join("\n");
  writeFileSync(join(out, "sitemap.xml"), xml);

  const text = async (mod: Promise<{ GET: () => Response }>) => (await mod).GET().text();
  writeFileSync(join(out, "llms.txt"), await text(import("../src/app/llms.txt/route")));
  writeFileSync(join(out, "humans.txt"), await text(import("../src/app/humans.txt/route")));
  writeFileSync(join(out, ".well-known", "security.txt"), await text(import("../src/app/.well-known/security.txt/route")));
  writeFileSync(join(out, "opensearch.xml"), await text(import("../src/app/opensearch.xml/route")));
  console.log(`seo-static/ written for ${url} (${sitemap.length} sitemap URLs)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
