import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { PREMIUM_MOCKS, STARTER_CODES, MIN_PREMIUM_FOR_MOCK_PACK } from "../src/data/premium-mocks";
import { passageHash } from "../src/lib/server/store";
import { DEFAULT_ADDONS } from "../src/lib/shared/perks";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

test("premium starter passages: enough for the Exam Mock Pack, exam length, plain ASCII, no duplicates", () => {
  assert.ok(PREMIUM_MOCKS.length >= MIN_PREMIUM_FOR_MOCK_PACK, "the starter set alone must make the Mock Pack sellable");
  const hashes = new Set<string>();
  const titles = new Set<string>();
  for (const m of PREMIUM_MOCKS) {
    const words = m.text.trim().split(/\s+/).length;
    assert.ok(words >= 180 && words <= 320, `${m.title}: ${words} words`);
    assert.match(m.text, /^[\x20-\x7E\n]+$/, `${m.title}: only plain ASCII (typing tests compare characters exactly)`);
    assert.doesNotMatch(m.text, / {2}/, `${m.title}: no double spaces`);
    assert.ok(m.title.length <= 140);
    hashes.add(passageHash(m.text));
    titles.add(m.title);
  }
  assert.equal(hashes.size, PREMIUM_MOCKS.length);
  assert.equal(titles.size, PREMIUM_MOCKS.length);
  // same hash as the admin "add passage" route, so the set-up and a hand-added copy can never duplicate
  const t = PREMIUM_MOCKS[0]!.text;
  assert.equal(passageHash(t), createHash("sha256").update(t.trim().normalize("NFC").replace(/\s+/g, " ")).digest("hex"));
  // every style is covered at least once
  for (const s of ["official", "legal", "general", "news", "data", "medical"]) assert.ok(PREMIUM_MOCKS.some((m) => m.style === s), s);
});

test("starter codes: valid for the Coupon model, never gift codes, limited validity", () => {
  for (const c of STARTER_CODES) {
    assert.match(c.code, /^[A-Z0-9-]{4,32}$/);
    assert.notEqual(c.kind as string, "gift");
    assert.ok(c.validDays > 0 && c.validDays <= 365);
    assert.ok(c.intervals.length >= 1);
    if (c.kind === "discount") assert.ok(c.percentOff >= 1 && c.percentOff <= 90);
    if (c.kind === "trial") assert.ok(c.trialDays >= 1 && c.trialDays <= 365);
  }
  assert.equal(new Set(STARTER_CODES.map((c) => c.code)).size, STARTER_CODES.length);
  // the set-up creates them paused
  assert.match(read("src/lib/server/store.ts"), /active: false,\n\s+note: s\.note/);
});

test("store set-up only adds: upserts with $setOnInsert, no deletes, no price changes", () => {
  const s = read("src/lib/server/store.ts");
  assert.doesNotMatch(s, /deleteMany|deleteOne|findOneAndDelete|\.remove\(/);
  assert.equal((s.match(/\$setOnInsert/g) || []).length, 3);
  // prices passed to savePricing are the CURRENT ones
  assert.match(s, /monthlyInr: m\.inr, yearlyInr: y\.inr, usdRate: pricing\.usdRate/);
  // the Mock Pack is gated on content
  assert.ok(DEFAULT_ADDONS.some((a) => a.unlocks.includes("premium_mocks")));
  assert.match(read("src/lib/server/perks.ts"), /premium >= MIN_PREMIUM_FOR_MOCK_PACK/);
});

test("server script endpoint refuses anything that came through Cloudflare", async () => {
  const { GET, POST } = await import("../src/app/api/cron/store/route");
  const variants: Record<string, string>[] = [{ "cf-ray": "abc-BOM" }, { "cf-connecting-ip": "1.2.3.4" }];
  for (const h of variants) {
    const req = new NextRequest("http://localhost/api/cron/store", { headers: { ...h, authorization: "Bearer whatever" } });
    assert.equal((await GET(req)).status, 404);
    assert.equal((await POST(new NextRequest("http://localhost/api/cron/store", { method: "POST", headers: { ...h } }))).status, 404);
  }
});

test("ops script: shipped in the image, never prints the secret", () => {
  assert.match(read("Dockerfile"), /COPY --from=build --chown=app:app \/app\/scripts\/ops \.\/scripts\/ops/);
  const s = read("scripts/ops/store.mjs");
  const uses = s.split("\n").filter((l) => l.includes("secret") && !l.trim().startsWith("//"));
  for (const l of uses) assert.doesNotMatch(l, /console\.log\([^)]*\$\{secret\}/, l);
  assert.match(s, /Authorization: `Bearer \$\{secret\}`/);
  assert.match(s, /127\.0\.0\.1/);
});

test("member page: code box and add-ons use the server's checks (code sent with checkout, currency from server)", () => {
  const s = read("src/components/user/SubscriptionClient.tsx");
  assert.match(s, /\/api\/codes\/redeem/);
  assert.match(s, /\/api\/addons\/checkout/);
  assert.match(s, /code: applied\.code/);
  assert.doesNotMatch(s, /currency:\s*["']/); // the browser never chooses the currency
});

test("v2.9.2 admin Subscriptions: summary endpoint is read-only and the page keeps every action", () => {
  const r = read("src/app/api/admin/subscribers/route.ts");
  assert.match(r, /sp\.get\("summary"\) === "1"/);
  assert.doesNotMatch(r.slice(r.indexOf("async function summary")), /updateOne|updateMany|deleteMany|save\(/);
  const p = read("src/components/admin/pages/subscriptions.tsx");
  for (const call of ['"/api/admin/pricing", { method: "PUT"', '"/api/admin/store", { method: "POST"', "`/api/admin/addons/${a.key}`", '"/api/admin/addons", { body', "UserDrawer"]) {
    assert.ok(p.includes(call), call);
  }
  assert.match(read("src/components/admin/pages/money.tsx"), /export \{ SubscriptionsPage \} from "\.\/subscriptions"/);
});
