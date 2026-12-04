import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Deployment drift guards (v2.6.2). The VPS builds the site with Docker, so every NEXT_PUBLIC_* value the code
 * reads must be passed into the build, or the built site silently falls back to defaults (this happened with the
 * description, tagline and AI switch).
 */
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mts|mjs|js)$/.test(name)) out.push(p);
  }
  return out;
}

function publicVarsReadByCode(): string[] {
  const found = new Set<string>();
  for (const f of [...walk(join(root, "src")), join(root, "next.config.ts")]) {
    for (const m of readFileSync(f, "utf8").matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g)) found.add(m[1]!);
  }
  return [...found].sort();
}

test("every NEXT_PUBLIC_* the code reads is a Dockerfile ARG, a compose build arg and in .env.example", () => {
  const vars = publicVarsReadByCode();
  assert.ok(vars.length > 10, "expected to find the public variables");
  const dockerfile = read("Dockerfile");
  const compose = read("docker-compose.yml");
  const example = read(".env.example");
  for (const v of vars) {
    assert.match(dockerfile, new RegExp(`^ARG ${v}$`, "m"), `Dockerfile is missing ARG ${v}`);
    assert.match(compose, new RegExp(`^\\s+${v}: \\$\\{${v}:-`, "m"), `docker-compose.yml build.args is missing ${v}`);
    assert.match(example, new RegExp(`^${v}=`, "m"), `.env.example is missing ${v}`);
  }
});

test("build-time switches read by next.config.ts reach the Docker build", () => {
  const dockerfile = read("Dockerfile");
  const compose = read("docker-compose.yml");
  for (const v of ["AI_MODE", "PAYMENT_PROVIDER"]) {
    assert.match(dockerfile, new RegExp(`^ARG ${v}$`, "m"), `Dockerfile is missing ARG ${v}`);
    assert.match(compose, new RegExp(`^\\s+${v}: \\$\\{${v}:-`, "m"), `compose build.args is missing ${v}`);
  }
  // API keys must never be build args (they would be stored in the image history).
  for (const secret of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "CLAUDE_API_KEY", "MONGODB_URI", "JWT_SECRET"]) {
    assert.doesNotMatch(dockerfile, new RegExp(`ARG ${secret}\\b`), `${secret} must not be a build arg`);
  }
});

test("every server variable in env.ts is documented in .env.example", () => {
  const envTs = read("src/lib/server/env.ts");
  const example = read(".env.example");
  const keys = [...envTs.matchAll(/^\s{2}([A-Z][A-Z0-9_]+):/gm)].map((m) => m[1]!);
  // NODE_ENV is set by the runtime; ENABLE_REALTIME / TRUST_PROXY_HEADERS are set by docker-compose.yml.
  const skip = new Set(["NODE_ENV", "ENABLE_REALTIME", "TRUST_PROXY_HEADERS"]);
  for (const k of keys.filter((k) => !skip.has(k))) {
    assert.match(example, new RegExp(`^${k}=`, "m"), `.env.example is missing ${k}`);
  }
  assert.doesNotMatch(example, /^(SENDGRID_API_KEY|SMTP_HOST|SMTP_USER|SMTP_PASS)=/m, "removed email providers must not be documented");
});

test("the app and scheduler containers drop every Linux capability", () => {
  const compose = read("docker-compose.yml");
  const block = (name: string) => compose.split(/\n {2}(?=[a-z]+:\n)/).find((b) => b.startsWith(`${name}:`)) || "";
  for (const svc of ["app", "scheduler"]) assert.match(block(svc), /cap_drop:\n\s+- ALL/, `${svc} must have cap_drop: ALL`);
  assert.doesNotMatch(read("scripts/backup/cleanup-loop.sh"), /apk add/, "the scheduler must not install packages (no capabilities)");
});

test("backup scripts never put the database link on a command line", () => {
  for (const f of ["scripts/backup/backup-once.sh", "scripts/backup/restore.sh"]) {
    const s = read(f);
    assert.doesNotMatch(s, /--uri=/, `${f} passes --uri= (visible in ps)`);
    assert.match(s, /--config="\$cfg"/, `${f} must use a config file`);
  }
});

function cspFor(env: Record<string, string>) {
  const code = `const c=(await import(${JSON.stringify(join(root, "next.config.ts"))})).default;const h=await c.headers();` +
    `console.log(JSON.stringify({ai:c.env.NEXT_PUBLIC_AI_AVAILABLE,csp:h[0].headers.find(x=>x.key==="Content-Security-Policy").value}))`;
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !/^(NEXT_PUBLIC_|AI_MODE|ANTHROPIC_|OPENAI_|CLAUDE_)/.test(k)),
  );
  const out = execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], {
    env: { ...clean, NODE_ENV: "production", ...env },
    encoding: "utf8",
  });
  return JSON.parse(out.trim().split("\n").pop()!) as { ai: string; csp: string };
}

test("CSP allows Google Analytics only with a valid tag ID; AI switch honours NEXT_PUBLIC_AI_AVAILABLE", () => {
  const off = cspFor({});
  assert.equal(off.ai, "0");
  assert.doesNotMatch(off.csp, /googletagmanager|google-analytics/);

  const on = cspFor({ NEXT_PUBLIC_GOOGLE_TAG_ID: "G-ABC123XYZ", NEXT_PUBLIC_AI_AVAILABLE: "1" });
  assert.equal(on.ai, "1");
  assert.match(on.csp, /script-src [^;]*https:\/\/www\.googletagmanager\.com/);
  assert.match(on.csp, /connect-src [^;]*https:\/\/\*\.google-analytics\.com/);

  assert.doesNotMatch(cspFor({ NEXT_PUBLIC_GOOGLE_TAG_ID: "<script>" }).csp, /googletagmanager/);
  assert.equal(cspFor({ NEXT_PUBLIC_AI_AVAILABLE: "1", AI_MODE: "off" }).ai, "0");
  assert.equal(cspFor({ ANTHROPIC_API_KEY: "x" }).ai, "1"); // Vercel: detected from the key
  assert.equal(cspFor({ ANTHROPIC_API_KEY: "x", NEXT_PUBLIC_AI_AVAILABLE: "0" }).ai, "0");
});
