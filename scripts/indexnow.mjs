#!/usr/bin/env node
/**
 * Tell Bing & other IndexNow engines about new/changed URLs (free).
 *   node scripts/indexnow.mjs                 -> every URL in the live sitemap
 * Reads INDEXNOW_KEY (and SITE_URL) from the environment or from .env / .env.local.
 *   node scripts/indexnow.mjs URL [URL ...]   -> only these URLs
 * Needs INDEXNOW_KEY in the environment (same value as on the server) and the site live.
 * SITE_URL overrides the default https://typingyatra.online.
 */
import { existsSync, readFileSync } from "node:fs";

// Node does not read .env files by itself, so load them here (real environment variables win).
for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || m[1] in process.env) continue;
    process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}

const site = (process.env.SITE_URL || "https://typingyatra.online").replace(/\/$/, "");
const key = (process.env.INDEXNOW_KEY || "").trim();
if (!/^[A-Za-z0-9-]{8,128}$/.test(key)) { console.error("Set INDEXNOW_KEY (8-128 letters/digits/dashes) first."); process.exit(1); }

let urls = process.argv.slice(2);
if (!urls.length) {
  const xml = await (await fetch(`${site}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
const host = new URL(site).host;
urls = urls.filter((u) => new URL(u).host === host);
if (!urls.length) { console.error("No URLs to submit."); process.exit(1); }

for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation: `${site}/indexnow.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow: ${res.status} ${res.statusText} (${Math.min(10000, urls.length - i)} URLs)`);
  if (res.status >= 400 && res.status !== 202) process.exitCode = 1;
}
