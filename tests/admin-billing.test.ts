import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  usdFromInr,
  yearlySaving,
  currencyForCountry,
  pricingInputSchema,
  subscriptionIsPro,
  toMinorUnits,
  DEFAULT_PRICES,
} from "../src/lib/shared/pricing";
import { matchTotpStep } from "../src/lib/server/totp";
import { mapRzpStatus } from "../src/lib/server/razorpay";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (n === "route.ts") out.push(p);
  }
  return out;
}

// ── pricing (owner's rule: 95 INR = 1 USD, rounded, INR for India only) ──────────────────────────────────
test("USD is INR ÷ 95 rounded to whole dollars, never below $1", () => {
  assert.equal(usdFromInr(149), 2); // 1.57
  assert.equal(usdFromInr(1199), 13); // 12.62
  assert.equal(usdFromInr(142), 1); // 1.49
  assert.equal(usdFromInr(143), 2); // 1.505
  assert.equal(usdFromInr(10), 1); // floor at $1
  assert.equal(usdFromInr(950, 95), 10);
  assert.equal(usdFromInr(200, 100), 2); // the rate is admin-editable
  assert.equal(usdFromInr(NaN), 1);
  assert.equal(toMinorUnits(149), 14900);
});

test("default plans: ₹149/month and ₹1,199/year (≈33% cheaper than 12 × monthly)", () => {
  assert.deepEqual(DEFAULT_PRICES, { monthly: 149, yearly: 1199 });
  assert.equal(yearlySaving(149, 1199), 33);
  assert.equal(yearlySaving(149, 1788), 0);
  assert.equal(yearlySaving(149, 2000), 0);
});

test("currency comes from Cloudflare's country: only IN pays INR", () => {
  assert.equal(currencyForCountry("IN"), "inr");
  assert.equal(currencyForCountry("in"), "inr");
  for (const c of ["US", "GB", "NP", "BD", "AE", "XX", "T1"]) assert.equal(currencyForCountry(c), "usd", c);
  assert.equal(currencyForCountry(null), "inr"); // no header = local development
});

test("admin price input: whole rupees, yearly ≤ 12 × monthly, code optional (server step-up decides) but 6 digits when sent", () => {
  const ok = pricingInputSchema.safeParse({ monthlyInr: 149, yearlyInr: 1199, usdRate: 95, features: ["No ads"], code: "123456" });
  assert.equal(ok.success, true);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 149, yearlyInr: 1999, usdRate: 95, features: ["No ads"], code: "123456" }).success, false);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 149, yearlyInr: 1199, usdRate: 95, features: ["No ads"] }).success, true);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 149, yearlyInr: 1199, usdRate: 95, features: ["No ads"], code: "12ab" }).success, false);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 5, yearlyInr: 50, usdRate: 95, features: ["No ads"], code: "123456" }).success, false);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 149.5, yearlyInr: 1199, usdRate: 95, features: ["No ads"], code: "123456" }).success, false);
  assert.equal(pricingInputSchema.safeParse({ monthlyInr: 149, yearlyInr: 1199, usdRate: 95, features: [], code: "123456" }).success, false);
});

test("Pro check (ads off) and Razorpay status mapping", () => {
  assert.equal(subscriptionIsPro({ plan: "pro", status: "active", currentPeriodEnd: new Date(Date.now() + 86400000) }), true);
  assert.equal(subscriptionIsPro({ plan: "pro", status: "active", currentPeriodEnd: new Date(Date.now() - 2 * 86400000) }), true); // 3-day grace
  assert.equal(subscriptionIsPro({ plan: "pro", status: "active", currentPeriodEnd: new Date(Date.now() - 4 * 86400000) }), false);
  assert.equal(subscriptionIsPro({ plan: "pro", status: "incomplete" }), false);
  assert.equal(subscriptionIsPro({ plan: "free", status: "active" }), false);
  assert.equal(subscriptionIsPro(null), false);
  assert.equal(mapRzpStatus("active"), "active");
  assert.equal(mapRzpStatus("authenticated"), "incomplete");
  assert.equal(mapRzpStatus("halted"), "past_due");
  assert.equal(mapRzpStatus("cancelled"), "canceled");
});

test("checkout never takes the currency from the browser", () => {
  const s = read("src/app/api/subscription/checkout/route.ts");
  assert.match(s, /const currency = visitorCurrency\(req\)/);
  assert.doesNotMatch(s, /currency: z\.enum/);
  assert.match(read("src/lib/server/pricing.ts"), /cf-ipcountry/);
});

// ── admin hardening ──────────────────────────────────────────────────────────────────────────────────────
test("one admin level: no admin route limits by role; 2FA required everywhere except its own setup", () => {
  const routes = walk(join(root, "src/app/api/admin"));
  assert.ok(routes.length > 20);
  for (const f of routes) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /requireAdmin\(\[/, `${f} limits by role`);
    if (s.includes("allowWithoutMfa")) assert.match(f, /auth[\\/]mfa[\\/](setup|enable)[\\/]route\.ts$/, `${f} must not skip the 2FA requirement`);
  }
  const auth = read("src/lib/server/auth.ts");
  assert.match(auth, /if \(!opts\.allowWithoutMfa && !a\.mfa\?\.enabled\)/);
  assert.match(read("src/app/api/admin/auth/mfa/setup/route.ts"), /if \(a\.mfa\?\.enabled\) return fail\(409/);
});

test("sensitive admin actions need a fresh authenticator code and notify every admin", () => {
  for (const f of ["src/app/api/admin/pricing/route.ts", "src/app/api/admin/invitations/route.ts", "src/app/api/admin/admins/[id]/route.ts"]) {
    const s = read(f);
    assert.match(s, /await requireFreshCode\(req, me,/, `${f} must call requireFreshCode`);
    assert.match(s, /notifyAdmins\(/, `${f} must notify admins`);
  }
  const disable = read("src/app/api/admin/auth/mfa/disable/route.ts");
  assert.match(disable, /checkPassword\(password/);
  assert.match(disable, /consumeTotp\(/);
  assert.match(read("src/app/api/admin/admins/[id]/route.ts"), /You can't deactivate your own account/);
  assert.match(read("src/app/api/admin/auth/login/route.ts"), /consumeTotp\(admin\._id, totp\)/);
});

test("TOTP step matching (for one-time use): RFC 6238 vector, ±1 step drift, outside window refused", () => {
  const b32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(matchTotpStep(b32, "287082", 59_000), 1);
  assert.equal(matchTotpStep(b32, "287082", 59_000 + 30_000), 1); // previous step still accepted (drift)
  assert.equal(matchTotpStep(b32, "287082", 59_000 + 60_000), null);
  assert.equal(matchTotpStep(b32, "12345", 59_000), null);
  const consume = read("src/lib/server/adminSecurity.ts");
  assert.match(consume, /"mfa\.methods\.totp\.lastStep": op\(\{ \$lt: step \}\)/, "a code's step must be newer than the last used one");
});
