import { test } from "node:test";
import assert from "node:assert/strict";

// Fake keys for the request-shape tests (never real values). Set before the module reads env().
process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
process.env.RAZORPAY_KEY_SECRET = "dummy_secret_value";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:1/never-used";
process.env.JWT_SECRET ??= "test-only-jwt-secret-0123456789abcdef0123";
process.env.JWT_REFRESH_SECRET ??= "test-only-refresh-secret-0123456789abcdef";

const calls: { url: string; method: string; body: unknown; auth: string | null }[] = [];
let reply: { status: number; body: unknown } = { status: 200, body: {} };
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  calls.push({
    url: String(url),
    method: init?.method || "GET",
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
    auth: new Headers(init?.headers).get("authorization"),
  });
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "content-type": "application/json" } });
}) as typeof fetch;

const { createPlan, createSubscription, RazorpayError } = await import("../src/lib/server/razorpay");

test("createPlan sends a monthly/yearly plan in paise or cents", async () => {
  calls.length = 0;
  reply = { status: 200, body: { id: "plan_ABC", period: "yearly", interval: 1, item: { amount: 119900, currency: "INR" } } };
  const p = await createPlan({ interval: "yearly", currency: "INR", amountMinor: 119900, name: "Typing Yatra Pro (yearly)" });
  assert.equal(p.id, "plan_ABC");
  assert.equal(calls[0]!.url, "https://api.razorpay.com/v1/plans");
  assert.equal(calls[0]!.method, "POST");
  assert.deepEqual((calls[0]!.body as { period: string; interval: number }).period, "yearly");
  assert.deepEqual((calls[0]!.body as { item: unknown }).item, { name: "Typing Yatra Pro (yearly)", amount: 119900, currency: "INR" });
  assert.equal(calls[0]!.auth, "Basic " + Buffer.from("rzp_test_dummy:dummy_secret_value").toString("base64"));
});

test("subscriptions: 120 monthly or 10 yearly charges, interval stored in notes", async () => {
  calls.length = 0;
  reply = { status: 200, body: { id: "sub_1", status: "created", short_url: "https://rzp.io/i/x" } };
  await createSubscription("plan_M", "u1", "a@b.c", "monthly");
  await createSubscription("plan_Y", "u1", "a@b.c", "yearly");
  assert.equal((calls[0]!.body as { total_count: number }).total_count, 120);
  assert.equal((calls[1]!.body as { total_count: number }).total_count, 10);
  assert.deepEqual((calls[1]!.body as { notes: unknown }).notes, { userId: "u1", email: "a@b.c", interval: "yearly" });
});

test("a refused plan surfaces Razorpay's reason for the admin (e.g. USD not enabled)", async () => {
  reply = { status: 400, body: { error: { code: "BAD_REQUEST_ERROR", description: "Currency USD is not supported" } } };
  await assert.rejects(
    createPlan({ interval: "monthly", currency: "USD", amountMinor: 200, name: "x" }),
    (e: unknown) => e instanceof RazorpayError && e.description === "Currency USD is not supported" && e.status === 502,
  );
});
