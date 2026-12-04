import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Ad blockers (uBlock Origin, AdBlock, Brave Shields) hide elements whose class starts with "ad-" (.ad-card,
 * .ad-overlay, .ad-modal …). In v2.8.0/2.8.1 the admin panel used that prefix and, for an owner with an ad blocker,
 * every dialog and several pages were invisible with no error anywhere. Admin classes use "tya-".
 */
function files(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx|css)$/.test(n)) out.push(p);
  }
  return out;
}

test("no admin class name starts with ad- (ad blockers hide them)", () => {
  const list = [...files(join(process.cwd(), "src/components/admin")), join(process.cwd(), "src/styles/admin.css")];
  for (const f of list) {
    const s = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); // comments may name the bad prefix
    const css = f.endsWith(".css") ? s.match(/\.ad-[a-z]/g) : null;
    const jsx = f.endsWith(".tsx") ? s.match(/className=\{?[`"'][^`"']*(?<![\w-])ad-[a-z]/g) : null;
    assert.equal(css, null, `${f}: CSS selector with .ad-`);
    assert.equal(jsx, null, `${f}: className with ad-`);
  }
});

test("well-known ad-blocker words are not used as admin class names", () => {
  const css = readFileSync(join(process.cwd(), "src/styles/admin.css"), "utf8");
  for (const w of ["advert", "sponsor", "adbox", "adbanner", "banner-ad", "ad_"]) assert.doesNotMatch(css, new RegExp(`\\.${w}`), w);
});
