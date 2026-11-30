import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import nextConfig from "../next.config";
import { EXAMS } from "@/data/exams";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const SRC = walk("src").filter((f) => /\.(ts|tsx)$/.test(f));

test("sitemap: unique URLs, real dates, no fake hreflang, no redirect/noindex pages", () => {
  const s = sitemap();
  const urls = s.map((e) => e.url);
  assert.equal(new Set(urls).size, urls.length, "duplicate sitemap URLs");
  const dates = new Set(s.map((e) => new Date(e.lastModified as Date).toISOString().slice(0, 10)));
  assert.ok(dates.size > 1, "all lastModified identical — dates must be real");
  const today = new Date().toISOString().slice(0, 10);
  assert.ok(![...dates].every((d) => d === today), "lastModified must not be 'now'");
  assert.ok(s.every((e) => !e.alternates?.languages), "no hreflang until real /hi/ pages exist");
  const paths = urls.map((u) => new URL(u).pathname);
  for (const bad of ["/languages", "/contac-us", "/user", "/admin"]) assert.ok(!paths.some((p) => p === bad || p.startsWith(`${bad}/`)), `sitemap must not list ${bad}`);
  assert.ok(!paths.some((p) => p.startsWith("/verify/")), "certificate pages are noindex");
  assert.ok(urls.length > EXAMS.length);
});

test("robots: /verify/ is crawlable (so noindex is seen); private areas are blocked", () => {
  const r = robots();
  const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
  const star = rules.find((x) => x.userAgent === "*")!;
  const dis = ([] as string[]).concat(star.disallow ?? []);
  assert.ok(!dis.includes("/verify/"));
  for (const p of ["/api/", "/admin", "/user/"]) assert.ok(dis.includes(p), `${p} must stay disallowed`);
});

test("no internal link points at a URL that redirects", async () => {
  const redirects = await nextConfig.redirects!();
  assert.ok(redirects.length > 0);
  for (const r of redirects) {
    const re = new RegExp(`["'\`]${r.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(["'\`?#/])`);
    for (const f of SRC) {
      if (f.endsWith("sitemap.ts") || f.includes("seo.test")) continue;
      assert.ok(!re.test(readFileSync(f, "utf8")), `${f} links to redirecting URL ${r.source}`);
    }
  }
});

test("structured data: no deprecated types", () => {
  for (const f of SRC) {
    const t = readFileSync(f, "utf8");
    assert.ok(!/"@type":\s*"(Quiz|HowTo)"/.test(t), `${f} uses deprecated schema type`);
  }
});

test("every indexable page file sets its own canonical", () => {
  const skip = /\/(user|admin|read|offline|verify)\//;
  for (const f of SRC.filter((x) => x.endsWith("page.tsx") && x.includes("(site)") && !skip.test(x))) {
    assert.match(readFileSync(f, "utf8"), /canonical/, `${f} has no canonical`);
  }
});

test("exam review dates are valid ISO dates", () => {
  for (const e of EXAMS) if (e.verifiedAt) assert.ok(!Number.isNaN(Date.parse(e.verifiedAt)), e.id);
});
