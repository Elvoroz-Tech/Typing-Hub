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

test("one-off backup/restore commands bypass the nightly-timer entrypoint", () => {
  const pkg = readFileSync(join(process.cwd(), "package.json"), "utf8");
  for (const k of ["docker:backup-now", "stack:vps:backup-now"]) {
    const line = pkg.split("\n").find((l) => l.includes(`"${k}"`)) || "";
    assert.match(line, /run --rm --entrypoint bash backup \/scripts\/backup-once\.sh/, k);
  }
  for (const f of ["scripts/backup/restore.sh", "docs/15-deploy-vps-docker-and-backups.md"]) {
    const s = readFileSync(join(process.cwd(), f), "utf8");
    assert.doesNotMatch(s, /run --rm (-e RESTORE_URI )?backup/, f);
  }
});

test("v2.9.5: settings fold away only in Focus view while typing, and stay out of the tab order", () => {
  const t = readFileSync(join(process.cwd(), "src/components/typing/TypingTest.tsx"), "utf8");
  assert.match(t, /const focusTyping = running && s\.view === "focus";/);
  assert.match(t, /focusTyping \? " is-folded" : running \? " is-dimmed" : ""/);
  assert.match(t, /inert=\{focusTyping \|\| undefined\}/);
  const css = readFileSync(join(process.cwd(), "src/styles/typing.css"), "utf8");
  assert.match(css, /\.th-test-controls\.is-folded \{[^}]*max-height: 0;[^}]*visibility: hidden;/s);
});
