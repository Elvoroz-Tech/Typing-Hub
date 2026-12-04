#!/usr/bin/env node
// Store set-up / check for the paid side (v2.9.0). Runs INSIDE the app container:
//
//   app typingyatra exec app node scripts/ops/store.mjs status   # read-only checklist
//   app typingyatra exec app node scripts/ops/store.mjs setup    # create whatever is missing (safe to repeat)
//
// It calls the running app at http://127.0.0.1:3000/api/cron/store with CRON_SECRET from the container's own
// environment. Nothing secret is printed: only plan ids, prices, names and counts.
// The set-up only ADDS: premium passages, missing default add-ons, missing Razorpay plans at the current prices,
// and the starter codes LAUNCH20 / TRY7 / YEARLY15 (PAUSED). It never deletes, never changes prices, never makes gift codes.

const cmd = process.argv[2] || "status";
if (!["status", "setup"].includes(cmd)) {
  console.log("Usage: node scripts/ops/store.mjs status|setup");
  process.exit(2);
}
const secret = process.env.CRON_SECRET || "";
if (!secret) {
  console.log("CRON_SECRET is EMPTY in this container — set it in .env, then: app typingyatra compose up -d app");
  process.exit(1);
}
const port = process.env.PORT || "3000";
const url = `http://127.0.0.1:${port}/api/cron/store`;

let res;
try {
  res = await fetch(url, { method: cmd === "setup" ? "POST" : "GET", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(120000) });
} catch (e) {
  console.log(`Could not reach the app at ${url}: ${e?.cause?.code || e?.message || e}. Is the app container healthy? (app typingyatra ps)`);
  process.exit(1);
}
const data = await res.json().catch(() => ({}));
if (!res.ok || !data.success) {
  console.log(`The app answered HTTP ${res.status}${data.message ? `: ${data.message}` : ""}.`);
  if (res.status === 404) console.log("(404 = wrong CRON_SECRET, or the app is older than v2.9.0.)");
  process.exit(1);
}

const mark = { done: "✔", skipped: "·", warning: "!", failed: "✖" };
if (data.steps) {
  console.log("\nSet-up steps");
  for (const s of data.steps) console.log(`  ${mark[s.result] || "?"} ${s.step.padEnd(18)} ${s.result.padEnd(8)} ${s.detail}`);
}
const st = data.status;
const yes = (b) => (b ? "yes" : "NO");
console.log("\nStore status");
console.log(`  Paid plans on:     ${yes(st.paidPlansOn)}   provider: ${st.provider}`);
console.log(`  Razorpay keys:     ${st.razorpayKeys ? "set" : "EMPTY"}   webhook secret: ${st.webhookSecret ? "set" : "EMPTY"}`);
console.log(`  Rate:              ${st.usdRate} INR = 1 USD`);
console.log("  Pro plans:");
for (const p of st.plans) {
  console.log(`    ${p.interval.padEnd(8)} ₹${String(p.inr).padEnd(6)} $${String(p.usd).padEnd(4)} INR ${p.inrPlan || "MISSING"}   USD ${p.usdPlan || (p.usdError ? `refused: ${p.usdError}` : "MISSING")}`);
}
console.log("  Add-ons:");
for (const a of st.addons) console.log(`    ${a.active ? "on " : "off"} ${a.name.padEnd(18)} ₹${String(a.priceInr).padEnd(5)} ${a.durationDays} days`);
console.log(`  Premium passages:  ${st.premiumPassages} (Exam Mock Pack needs ${st.premiumNeeded}+)`);
console.log("  Starter codes:");
for (const c of st.codes) console.log(`    ${c.code.padEnd(10)} ${c.kind.padEnd(9)} ${c.exists ? (c.active ? "ON" : "paused") : "not created"}${c.redeemed ? `, used ${c.redeemed}` : ""}`);
console.log(`\n  Ready to sell in India: ${yes(st.ready)}`);
if (st.todo.length) {
  console.log("  Still to do:");
  for (const t of st.todo) console.log(`    - ${t}`);
}
console.log("");
