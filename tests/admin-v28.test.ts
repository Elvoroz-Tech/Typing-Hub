import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { generateCode, discountedInr, couponState, couponStateFilter, notUsedUpFilter, usedUpFilter, normalizeCode } from "../src/lib/server/coupons";
import { activeGrantFilter } from "../src/lib/server/perks";
import { readList, contains, dateRange } from "../src/lib/server/listing";
import { CAPABILITIES, DEFAULT_ADDONS, addonSchema } from "../src/lib/shared/perks";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const sanitize = (f: Record<string, unknown>) => (mongoose as unknown as { sanitizeFilter: (x: unknown) => unknown }).sanitizeFilter(f);

// ── codes ──────────────────────────────────────────────────────────────────────────────────────────
test("generated codes: no look-alike characters, grouped, optional prefix, valid for the model", () => {
  for (let i = 0; i < 300; i++) {
    const c = generateCode("DIWALI");
    assert.match(c, /^DIWALI-[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
    assert.doesNotMatch(c.slice(7), /[01OIL]/);
    assert.match(c, /^[A-Z0-9-]{4,32}$/);
  }
  assert.match(generateCode(), /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.equal(normalizeCode("  abcd-efgh "), "ABCD-EFGH");
});

test("discount maths: % or ₹ off, rounded, never below ₹10", () => {
  assert.equal(discountedInr(149, { percentOff: 20, amountOffInr: null }), 119);
  assert.equal(discountedInr(1199, { percentOff: 50, amountOffInr: null }), 600);
  assert.equal(discountedInr(149, { percentOff: null, amountOffInr: 50 }), 99);
  assert.equal(discountedInr(149, { percentOff: null, amountOffInr: 500 }), 10);
  assert.equal(discountedInr(149, { percentOff: 90, amountOffInr: null }), 15);
});

test("code states", () => {
  const now = new Date("2026-12-04T12:00:00Z");
  const base = { active: true, validFrom: null, validUntil: null, maxRedemptions: 1, redeemed: 0 };
  assert.equal(couponState(base, now), "active");
  assert.equal(couponState({ ...base, active: false }, now), "disabled");
  assert.equal(couponState({ ...base, validFrom: new Date("2026-12-05") }, now), "scheduled");
  assert.equal(couponState({ ...base, validUntil: new Date("2026-12-01") }, now), "expired");
  assert.equal(couponState({ ...base, redeemed: 1 }, now), "used_up");
  assert.equal(couponState({ ...base, maxRedemptions: 0, redeemed: 999 }, now), "active"); // 0 = unlimited
});

// ── query safety: every filter built by v2.8.0 passes Mongoose's real sanitizeFilter ─────────────────
test("filters survive sanitizeFilter (trusted $expr / operators are not rewritten or rejected)", () => {
  for (const st of ["active", "scheduled", "expired", "used_up", "disabled"] as const) {
    assert.doesNotThrow(() => sanitize(couponStateFilter(st)), `coupon state ${st}`);
  }
  const nu = sanitize(notUsedUpFilter()) as { $or: [unknown, { $expr: Record<string, unknown> }] };
  assert.ok("$lt" in nu.$or[1].$expr, "$expr kept as-is (not wrapped in $eq)");
  const uu = sanitize({ _id: 1, active: true, ...usedUpFilter() }) as { maxRedemptions: Record<string, unknown> };
  assert.ok("$gt" in uu.maxRedemptions);
  const g = sanitize(activeGrantFilter("65a1b2c3d4e5f6a7b8c9d0e1")) as { startsAt: Record<string, unknown> };
  assert.ok("$lte" in g.startsAt);
  const s = sanitize({ $or: [{ email: contains("a.b+c") }] }) as { $or: { email: { $regex: string } }[] };
  assert.equal(s.$or[0]!.email.$regex, "a\\.b\\+c", "search text is escaped, not a regex");
  // and an UNtrusted operator from outside is neutralised (proves the sanitizer is active in this test)
  const evil = sanitize({ email: { $ne: null } }) as { email: Record<string, unknown> };
  assert.ok("$eq" in evil.email);
});

test("list parameters: page sizes 10/25/50/100 only, unknown sort falls back, dates are whole days", () => {
  const p = readList(new NextRequest("http://x/api?page=3&limit=50&sort=bestWPM&dir=asc&q=%20ram%20"), ["createdAt", "bestWPM"], "createdAt");
  assert.deepEqual({ page: p.page, limit: p.limit, sort: p.sort, dir: p.dir, q: p.q }, { page: 3, limit: 50, sort: "bestWPM", dir: 1, q: "ram" });
  const d = readList(new NextRequest("http://x/api?sort=password"), ["createdAt"], "createdAt");
  assert.equal(d.sort, "createdAt");
  assert.equal(d.dir, -1);
  assert.throws(() => readList(new NextRequest("http://x/api?limit=1000"), ["createdAt"], "createdAt"));
  const r = dateRange(new URLSearchParams("joinedFrom=2026-12-01&joinedTo=2026-12-04"), "joined")!;
  assert.equal(r.$gte!.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(r.$lt!.toISOString(), "2026-12-05T00:00:00.000Z");
  assert.equal(dateRange(new URLSearchParams("joinedFrom=bad"), "joined"), null);
});

// ── add-ons ──────────────────────────────────────────────────────────────────────────────────────────
test("default add-ons unlock only enforced abilities; admin add-on form is validated", () => {
  assert.equal(DEFAULT_ADDONS.length, 3);
  for (const a of DEFAULT_ADDONS) {
    assert.ok(a.unlocks.every((u) => (CAPABILITIES as readonly string[]).includes(u)));
    assert.equal(addonSchema.safeParse({ ...a }).success, true, a.key);
  }
  assert.equal(addonSchema.safeParse({ ...DEFAULT_ADDONS[0], key: "Bad Key!" }).success, false);
  assert.equal(addonSchema.safeParse({ ...DEFAULT_ADDONS[0], unlocks: [] }).success, false);
  assert.equal(addonSchema.safeParse({ ...DEFAULT_ADDONS[0], unlocks: ["free_money"] }).success, false);
});

test("each ability is enforced where it matters", () => {
  assert.match(read("src/lib/server/ai/guard.ts"), /hasCapability\(actor\.key\.slice\(2\), "ai_boost"\)/);
  assert.match(read("src/lib/server/ai/guard.ts"), /lim\.limit \* boost/);
  const passages = read("src/app/api/passages/route.ts");
  assert.match(passages, /hasCapability\(me\._id, "premium_mocks"\)/);
  assert.match(passages, /if \(!premium\) filter\.premium = op\(\{ \$ne: true \}\)/);
  assert.match(passages, /private, no-store/, "premium answers must never be cached publicly");
  // v2.10.0: one check in AdsProvider; every slot and interstitial gets its ads only through it.
  assert.match(read("src/components/ads/AdsProvider.tsx"), /user\?\.perks\?\.adFree/);
  assert.match(read("src/components/ads/AdsProvider.tsx"), /user\?\.subscription\?\.pro/);
  assert.match(read("src/components/ads/AdSlot.tsx"), /useAds\(\)/);
  assert.match(read("src/components/ads/Interstitial.tsx"), /useAds\(\)/);
});

// ── admin powers need a fresh code (or the 5-minute window) and are logged ──────────────────────────────
test("money and access powers: fresh code, audit log; the biggest ones email all admins", () => {
  const routes: [string, boolean][] = [
    ["src/app/api/admin/grants/route.ts", true],
    ["src/app/api/admin/grants/[id]/route.ts", false],
    ["src/app/api/admin/coupons/route.ts", true],
    ["src/app/api/admin/payments/[id]/route.ts", true],
    ["src/app/api/admin/subscribers/[id]/route.ts", true],
    ["src/app/api/admin/addons/route.ts", true],
    ["src/app/api/admin/addons/[key]/route.ts", true],
    ["src/app/api/admin/users/batch/route.ts", false],
  ];
  for (const [f, notify] of routes) {
    const s = read(f);
    assert.match(s, /await requireFreshCode\(req, me,/, `${f}: fresh code`);
    assert.match(s, /await audit\(req,/, `${f}: audit`);
    if (notify) assert.match(s, /notifyAdmins\(/, `${f}: email all admins`);
  }
  const sec = read("src/lib/server/adminSecurity.ts");
  assert.match(sec, /s\.stepUpUntil && s\.stepUpUntil > new Date\(\)/);
  assert.match(sec, /STEP_UP_WINDOW_MS = 5 \* 60 \* 1000/);
  // turning 2FA off never uses the window
  assert.doesNotMatch(read("src/app/api/admin/auth/mfa/disable/route.ts"), /requireFreshCode/);
});

test("shared Razorpay account: only this site's payments and links are recorded", () => {
  const p = read("src/lib/server/payments.ts");
  assert.match(p, /if \(!member\) return;/);
  assert.match(p, /if \(!p\) return; \/\/ not ours/);
  assert.match(read("src/app/api/subscription/razorpay-webhook/route.ts"), /payment_link\.paid/);
});

test("gift codes are claimed atomically and once per member", () => {
  const c = read("src/lib/server/coupons.ts");
  assert.match(c, /\{ _id: c\._id, active: true, \.\.\.notUsedUpFilter\(\) \},\s*\{ \$inc: \{ redeemed: 1 \} \}/);
  assert.match(read("src/models/Redemption.ts"), /RedemptionSchema\.index\(\{ coupon: 1, user: 1 \}, \{ unique: true \}\)/);
  assert.match(read("src/models/Grant.ts"), /payment: \{ type: Schema\.Types\.ObjectId, default: null, index: \{ unique: true/);
});
