/**
 * End-to-end abuse scenarios through the REAL runAI → guard code path.
 * The AI provider is faked (fetch intercepted) and the two collections the
 * guard uses (RateLimit, AiState) are replaced by an in-memory store that
 * implements the Mongo operators we use — so limits, locks, strikes, bans
 * and budgets are exercised exactly as in production.
 */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// ── settings for this run (config is read once at import) ──
Object.assign(process.env, {
  ANTHROPIC_API_KEY: "test-key",
  ANTHROPIC_BASE_URL: "https://fake-claude.invalid",
  OPENAI_API_KEY: "",
  AI_USER_PER_MINUTE: "3",
  AI_USER_DAILY: "6",
  AI_IP_DAILY: "8",
  AI_GLOBAL_PER_MINUTE: "50",
  AI_DAILY_BUDGET: "1000",
  AI_DAILY_TOKEN_BUDGET: "1000000",
  AI_STRIKE_LIMIT: "6",
  AI_MAX_ATTEMPTS: "1",
});

// Pretend we're connected (connectDB returns the cached connection).
(globalThis as unknown as { __mongoose: unknown }).__mongoose = { conn: mongoose, promise: null };

// ── in-memory collections ──
type Doc = Record<string, unknown> & { key: string };
const store = new Map<string, Map<string, Doc>>();
const col = (name: string) => store.get(name) ?? store.set(name, new Map()).get(name)!;

function matches(doc: Doc | undefined, filter: Record<string, unknown>): boolean {
  if (!doc) return false;
  return Object.entries(filter).every(([k, cond]) => {
    const v = doc[k];
    if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond)) {
      const c = cond as Record<string, unknown>;
      if ("$eq" in c) return false; // sanitizeFilter-mangled (untrusted operator) → matches nothing, like Mongo
      if ("$gt" in c) return (v as Date) > (c.$gt as Date);
      if ("$lt" in c) return (v as Date) < (c.$lt as Date);
      if ("$in" in c) return (c.$in as unknown[]).includes(v);
      if ("$regex" in c) return new RegExp(c.$regex as string).test(String(v));
    }
    return v === cond;
  });
}
const chain = <T>(v: T) => {
  const p = Promise.resolve(v) as Promise<T> & { lean: () => unknown; select: () => unknown };
  p.lean = () => chain(v);
  p.select = () => chain(v);
  return p;
};
function applyUpdate(doc: Doc, u: Record<string, Record<string, unknown>>, inserted: boolean) {
  for (const [k, v] of Object.entries(u.$inc || {})) doc[k] = ((doc[k] as number) || 0) + (v as number);
  Object.assign(doc, u.$set || {});
  if (inserted) Object.assign(doc, u.$setOnInsert || {});
}
function fakeModel(name: string) {
  const c = () => col(name);
  const sanitize = (f: Record<string, unknown>) => mongoose.sanitizeFilter(structuredCloneKeep(f));
  return {
    findOneAndUpdate(filter: Record<string, unknown>, update: Record<string, Record<string, unknown>>, opts: { upsert?: boolean } = {}) {
      const f = sanitize(filter);
      const existing = c().get(f.key as string);
      if (existing && matches(existing, f)) {
        applyUpdate(existing, update, false);
        return chain({ ...existing });
      }
      if (!opts.upsert) return chain(null);
      if (existing) return Promise.reject(Object.assign(new Error("E11000 duplicate key"), { code: 11000 })) as never;
      const doc: Doc = { key: f.key as string };
      applyUpdate(doc, update, true);
      c().set(doc.key, doc);
      return chain({ ...doc });
    },
    updateOne(filter: Record<string, unknown>, update: Record<string, Record<string, unknown>>, opts: { upsert?: boolean } = {}) {
      return this.findOneAndUpdate(filter, update, opts).then(() => ({ acknowledged: true }));
    },
    findOne: (filter: Record<string, unknown>) => chain([...c().values()].find((d) => matches(d, sanitize(filter))) ?? null),
    find: (filter: Record<string, unknown>) => chain([...c().values()].filter((d) => matches(d, sanitize(filter)))),
    exists: (filter: Record<string, unknown>) => chain([...c().values()].some((d) => matches(d, sanitize(filter))) ? { _id: 1 } : null),
    countDocuments: (filter: Record<string, unknown>) => chain([...c().values()].filter((d) => matches(d, sanitize(filter))).length),
    deleteOne(filter: Record<string, unknown>) {
      const f = sanitize(filter);
      for (const [k, d] of c()) if (matches(d, f)) c().delete(k);
      return chain({ deletedCount: 1 });
    },
  };
}
/** Shallow clone that keeps mongoose.trusted() markers (symbols) on operator objects. */
function structuredCloneKeep(f: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(f));
}

// Patch the model getters' results.
const RL = await import("@/models/RateLimit");
const AS = await import("@/models/AiState");
Object.assign(RL.RateLimit(), fakeModel("rl"));
Object.assign(AS.AiState(), fakeModel("ai"));

// ── fake provider ──
let reply = '{"ok": true, "msg": "Keep your wrists relaxed."}';
let providerCalls = 0;
let delayMs = 0;
globalThis.fetch = (async () => {
  providerCalls++;
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  return new Response(JSON.stringify({ content: [{ type: "text", text: reply }] }), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const { runAI } = await import("@/lib/server/ai");
const { z } = await import("zod");
const schema = z.object({ ok: z.boolean(), msg: z.string() });
let n = 0;
const call = (user: string, ip = "9.9.9.9") =>
  runAI({
    feature: "explain",
    input: { n: n++ }, // unique input → no cache hits
    actor: { key: `u:${user}`, ip },
    system: "coach",
    prompt: (i) => JSON.stringify(i),
    schema,
    fallback: () => ({ ok: false, msg: "fallback" }),
    cache: false,
  });

beforeEach(() => {
  store.clear();
  reply = '{"ok": true, "msg": "Keep your wrists relaxed."}';
  providerCalls = 0;
  delayMs = 0;
});

test("sanitizeFilter: our operators work only when wrapped with op()", async () => {
  const { op } = await import("@/lib/server/db");
  const plain = mongoose.sanitizeFilter({ expiresAt: { $gt: new Date() } }) as Record<string, Record<string, unknown>>;
  assert.ok("$eq" in plain.expiresAt!, "unwrapped operator is neutralised (the old bug)");
  const wrapped = mongoose.sanitizeFilter({ expiresAt: op({ $gt: new Date() }) }) as Record<string, Record<string, unknown>>;
  assert.ok("$gt" in wrapped.expiresAt! && !("$eq" in wrapped.expiresAt!));
  // user input is still neutralised
  const evil = mongoose.sanitizeFilter({ email: JSON.parse('{"$ne": ""}') }) as Record<string, Record<string, unknown>>;
  assert.ok("$eq" in evil.email!);
});

test("normal use works", async () => {
  const r = await call("alice");
  assert.equal(r.source, "claude");
  assert.equal(providerCalls, 1);
});

test("burst: max 3 calls per minute per user", async () => {
  const out = [];
  for (let i = 0; i < 5; i++) out.push((await call("bob")).reason ?? "ok");
  assert.deepEqual(out, ["ok", "ok", "ok", "burst-limit", "burst-limit"]);
  assert.equal(providerCalls, 3);
});

test("parallel requests from one user: only one reaches the provider", async () => {
  delayMs = 80;
  const rs = await Promise.all([call("carol"), call("carol"), call("carol")]);
  const ok = rs.filter((r) => r.source === "claude").length;
  assert.equal(ok, 1, rs.map((r) => r.reason).join(","));
  assert.ok(rs.some((r) => r.reason === "busy"));
  assert.equal(providerCalls, 1);
});

test("many accounts from one IP are capped per IP", async () => {
  const reasons: string[] = [];
  for (let i = 0; i < 12; i++) reasons.push((await call(`farm${i}`, "5.5.5.5")).reason ?? "ok");
  assert.equal(reasons.filter((r) => r === "ok").length, 8);
  assert.ok(reasons.slice(8).every((r) => r === "ip-daily-limit"));
});

test("off-task output (code) is never returned, and repeated attempts get the user + IP banned", async () => {
  reply = '{"ok": true, "msg": "def scrape(url): return requests.get(url)"}';
  const first = await call("mallory", "6.6.6.6");
  assert.equal(first.source, "fallback");
  assert.equal(first.reason, "output-guard");
  assert.equal(first.data.msg, "fallback");
  await call("mallory", "6.6.6.6"); // 2nd strike × 3 = 6 points → ban
  const calls = providerCalls;
  const after = await call("mallory", "6.6.6.6");
  assert.equal(after.reason, "banned");
  assert.equal(providerCalls, calls, "banned user costs nothing");
  // a fresh account on the same IP is also blocked
  assert.equal((await call("mallory2", "6.6.6.6")).reason, "banned");
  // others are unaffected
  reply = '{"ok": true, "msg": "Fine."}';
  assert.equal((await call("dave", "7.7.7.7")).source, "claude");
});

test("daily per-user total across features", async () => {
  const reasons: string[] = [];
  // spread over "minutes" by clearing only the per-minute buckets
  for (let i = 0; i < 8; i++) {
    for (const [k] of col("rl")) if (k.startsWith("ai-user-min:")) col("rl").delete(k);
    reasons.push((await call("erin", `8.8.8.${i}`)).reason ?? "ok");
  }
  assert.equal(reasons.filter((r) => r === "ok").length, 6);
  assert.equal(reasons[6], "user-daily-limit");
});

test("database down → no AI (fail closed)", async () => {
  const real = RL.RateLimit().findOneAndUpdate;
  (RL.RateLimit() as unknown as { findOneAndUpdate: () => never }).findOneAndUpdate = () => {
    throw new Error("db down");
  };
  const r = await call("frank");
  assert.equal(r.reason, "guard-unavailable");
  assert.equal(providerCalls, 0);
  RL.RateLimit().findOneAndUpdate = real;
});
