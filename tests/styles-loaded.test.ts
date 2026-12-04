import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * v2.9.3: focus.css, viz.css and responsive.css existed but were never imported, so the full-screen buttons, every
 * chart, the results dashboard, certificates and the phone layout fixes had no styles. Every file in src/styles must
 * be imported by the root layout, and responsive.css must be the last one.
 */
test("every stylesheet in src/styles is loaded by the root layout; responsive.css last", () => {
  const layout = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
  const imported = [...layout.matchAll(/import "@\/styles\/([\w-]+\.css)"/g)].map((m) => m[1]);
  const files = readdirSync(join(process.cwd(), "src/styles")).filter((f) => f.endsWith(".css"));
  for (const f of files) assert.ok(imported.includes(f), `src/styles/${f} is not imported in src/app/layout.tsx`);
  assert.equal(imported[imported.length - 1], "responsive.css");
});
