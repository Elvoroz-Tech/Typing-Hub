#!/usr/bin/env node
/**
 * env:setup / env:check — keep every `.env` in sync with its `.env.example`.
 *
 *   npm run env:setup            create or update .env next to EVERY .env.example in the repo
 *   npm run env:check            report missing / empty keys, change nothing (exit 1 if any are missing)
 *   node scripts/env-setup.mjs --target .env.local   use another file name (e.g. for `next dev`)
 *   node scripts/env-setup.mjs --dir legacy/typing_guru_backend   only one folder
 *
 * Rules
 *   • .env missing  → copied from .env.example (comments and order kept).
 *   • .env exists   → your values are NEVER changed. Keys that exist in .env.example
 *                     but not in .env are appended at the bottom under a dated
 *                     header, each with the comment lines that describe it.
 *   • Empty secrets (JWT_SECRET, JWT_REFRESH_SECRET, JWT_ADMIN_SECRET, CRON_SECRET,
 *     ADMIN_BOOTSTRAP_KEY) are filled with fresh random values when a key is newly
 *     written, so `npm run dev` works straight away. Existing values are untouched.
 *
 * No dependencies — plain Node ≥ 18.
 */
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const CHECK_ONLY = flag("--check");
const QUIET = flag("--quiet");
const TARGET = opt("--target", ".env");
const ONLY_DIR = opt("--dir", null);
const SKIP = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage", "backups", ".turbo", "playwright-report", "test-results"]);
/** Keys that get a random value when they are newly written with an empty value. */
const AUTO_SECRETS = new Set(["JWT_SECRET", "JWT_REFRESH_SECRET", "JWT_ADMIN_SECRET", "CRON_SECRET", "ADMIN_BOOTSTRAP_KEY", "CERT_SIGNING_SECRET"]);

const c = process.stdout.isTTY ? { g: (s) => `\x1b[32m${s}\x1b[0m`, y: (s) => `\x1b[33m${s}\x1b[0m`, r: (s) => `\x1b[31m${s}\x1b[0m`, b: (s) => `\x1b[1m${s}\x1b[0m`, d: (s) => `\x1b[2m${s}\x1b[0m` } : { g: (s) => s, y: (s) => s, r: (s) => s, b: (s) => s, d: (s) => s };
const log = (...m) => !QUIET && console.log(...m);

function findExamples(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    let st;
    try {
      st = statSync(p);
    } catch {
      continue;
    }
    if (st.isDirectory()) findExamples(p, out);
    else if (name === ".env.example") out.push(p);
  }
  return out;
}

const KEY_RE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;

/** Parse an env file into ordered entries: { key, value, comments[] } (comments = lines directly above). */
function parseExample(text) {
  const lines = text.split(/\r?\n/);
  const entries = [];
  let pending = [];
  for (const line of lines) {
    const m = line.match(KEY_RE);
    if (m) {
      entries.push({ key: m[1], raw: line, comments: pending });
      pending = [];
    } else if (line.trim() === "") {
      pending = [];
    } else {
      pending.push(line);
    }
  }
  return entries;
}

function existingValues(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(KEY_RE);
    if (m) map.set(m[1], m[2].trim().replace(/^["']|["']$/g, ""));
  }
  return map;
}

const isEmptyAssignment = (raw) => /=\s*(""|'')?\s*(#.*)?$/.test(raw);
const secret = () => randomBytes(48).toString("base64url");

function withSecret(raw, key) {
  if (!AUTO_SECRETS.has(key) || !isEmptyAssignment(raw)) return { line: raw, generated: false };
  return { line: `${key}="${secret()}"`, generated: true };
}

let missingTotal = 0;
let emptyRequired = 0;

const examples = ONLY_DIR ? [join(resolve(ROOT, ONLY_DIR), ".env.example")] : findExamples(ROOT);
if (!examples.length) {
  console.error(c.r("No .env.example found."));
  process.exit(1);
}

for (const ex of examples) {
  if (!existsSync(ex)) {
    console.error(c.r(`Not found: ${relative(ROOT, ex)}`));
    process.exitCode = 1;
    continue;
  }
  const dir = dirname(ex);
  const target = join(dir, TARGET);
  const relTarget = relative(ROOT, target) || TARGET;
  const exText = readFileSync(ex, "utf8");
  const entries = parseExample(exText);
  log(c.b(`\n▸ ${relative(ROOT, ex)}`) + c.d(`  (${entries.length} keys)`));

  if (!existsSync(target)) {
    if (CHECK_ONLY) {
      log(c.r(`  ✗ ${relTarget} does not exist — run: npm run env:setup`));
      missingTotal += entries.length;
      continue;
    }
    // Copy, then fill auto-secrets in place.
    copyFileSync(ex, target);
    let generated = 0;
    const filled = exText
      .split(/\r?\n/)
      .map((line) => {
        const m = line.match(KEY_RE);
        if (!m) return line;
        const r = withSecret(line, m[1]);
        if (r.generated) generated++;
        return r.line;
      })
      .join("\n");
    writeFileSync(target, filled);
    log(c.g(`  ✓ created ${relTarget} from .env.example`) + (generated ? c.d(` — generated ${generated} random secret(s)`) : ""));
    continue;
  }

  const curText = readFileSync(target, "utf8");
  const have = existingValues(curText);
  const missing = entries.filter((e) => !have.has(e.key));
  const empty = entries.filter((e) => have.has(e.key) && have.get(e.key) === "" && AUTO_SECRETS.has(e.key));

  if (!missing.length) {
    log(c.g(`  ✓ ${relTarget} has all ${entries.length} keys`));
  } else if (CHECK_ONLY) {
    missingTotal += missing.length;
    log(c.y(`  ! ${relTarget} is missing ${missing.length} key(s):`));
    for (const m of missing) log(`      ${m.key}`);
  } else {
    const stamp = new Date().toISOString().slice(0, 10);
    const block = [`# ── Added by env:setup on ${stamp} (new keys from .env.example) ──`];
    let generated = 0;
    for (const m of missing) {
      if (m.comments.length) block.push(...m.comments);
      const r = withSecret(m.raw, m.key);
      if (r.generated) generated++;
      block.push(r.line);
    }
    const sep = curText.endsWith("\n") ? "\n" : "\n\n";
    writeFileSync(target, `${curText}${sep}${block.join("\n")}\n`);
    log(c.g(`  ✓ appended ${missing.length} missing key(s) to ${relTarget}:`) + c.d(generated ? ` (generated ${generated} secret(s))` : ""));
    for (const m of missing) log(`      + ${m.key}`);
  }
  if (empty.length) {
    emptyRequired += empty.length;
    log(c.y(`  ! empty secret(s) in ${relTarget}: ${empty.map((e) => e.key).join(", ")}`) + c.d("  — generate with: npm run env:secret"));
  }
  const extra = [...have.keys()].filter((k) => !entries.some((e) => e.key === k));
  if (extra.length && !QUIET) log(c.d(`  · ${extra.length} key(s) in ${relTarget} not in .env.example (kept): ${extra.join(", ")}`));
}

if (CHECK_ONLY && missingTotal) {
  console.log(c.r(`\n${missingTotal} key(s) missing. Run: npm run env:setup`));
  process.exit(1);
}
log(c.d(`\nDone.${emptyRequired ? " Some secrets are empty (see above)." : ""}`));
