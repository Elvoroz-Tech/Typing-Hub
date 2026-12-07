import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * v2.10.0: the admin navbar and System map are generated from the code. These tests make sure the generated file
 * is current and that every admin page module registers itself (so nothing silently goes missing from the navbar).
 */
const root = process.cwd();
const HELPERS = ["subscriptions.tsx", "promotions-studio.tsx", "promotions-preview.tsx"];

test("src/generated/system-map.ts is up to date (run: npm run system-map)", () => {
  execFileSync(process.execPath, [join(root, "scripts/gen-system-map.mjs"), "--check"], { stdio: "pipe" });
});

test("every admin page module exports adminSections and is discovered", () => {
  const gen = readFileSync(join(root, "src/generated/system-map.ts"), "utf8");
  const dir = join(root, "src/components/admin/pages");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".tsx"))) {
    const s = readFileSync(join(dir, f), "utf8");
    // Modules that only hold helpers for another page (e.g. subscriptions.tsx used by money.tsx) are allowed.
    if (!/export const adminSections\b/.test(s)) {
      // Only helper modules used by another page may skip it (subscriptions.tsx is rendered by money.tsx).
      assert.ok(HELPERS.includes(f), `${f} has no adminSections export — it won't appear in the navbar`);
      continue;
    }
    assert.ok(gen.includes(`@/components/admin/pages/${f.replace(/\.tsx$/, "")}"`), `${f} not in the generated map`);
  }
});

test("section ids are unique, address-safe, and every former page is still reachable", () => {
  const dir = join(root, "src/components/admin/pages");
  const ids: string[] = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".tsx"))) {
    const s = readFileSync(join(dir, f), "utf8");
    const block = s.split(/export const adminSections\b/)[1] || "";
    for (const m of block.matchAll(/\bid: "([^"]+)", label:/g)) ids.push(m[1]);
  }
  assert.equal(new Set(ids).size, ids.length, `duplicate section ids: ${ids.join(", ")}`);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
  for (const old of ["overview", "users", "grants", "admins", "subscriptions", "payments", "codes", "calendar", "passages", "certificates", "ai", "institutes", "enquiries", "audit", "security", "promotions", "system-map", "visitors"]) {
    assert.ok(ids.includes(old), `missing section ${old}`);
  }
});

test("generated map lists pages, API endpoints and models found on disk", () => {
  const gen = readFileSync(join(root, "src/generated/system-map.ts"), "utf8");
  for (const p of ['"path": "/exams/[slug]"', '"path": "/api/campaigns/live"', '"path": "/api/admin/campaigns/placements/[id]"', '"name": "AdCampaign"', '"path": "/robots.txt"']) {
    assert.ok(gen.includes(p), p);
  }
  assert.doesNotMatch(gen, /"path": "\/\(site\)/, "route groups are removed from addresses");
});

test("the shell has no hand-written page list any more", () => {
  const shell = readFileSync(join(root, "src/components/admin/AdminDashboard.tsx"), "utf8");
  assert.doesNotMatch(shell, /current === "users"/);
  assert.match(shell, /adminSections\(\)/);
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.match(pkg.scripts.prebuild, /gen-system-map/);
  assert.match(pkg.scripts.predev, /gen-system-map/);
});
