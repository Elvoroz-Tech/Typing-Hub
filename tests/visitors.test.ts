import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { detectBot, parseUa, classifySource, presenceSchema, istDay, visitSettingsSchema, VISIT_CHECKS, VIEW_OUTCOMES } from "../src/lib/shared/visitors";
import { visitScript } from "../src/lib/client/visitScript";

/** v2.10.0 visitor analytics. */
const CHROME_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const SAMSUNG_TAB = "Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Safari/537.36";

test("bots: AI crawlers, search engines, tools and headless browsers are recognised; real browsers are not", () => {
  assert.equal(detectBot("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)"), "OpenAI");
  assert.equal(detectBot("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)"), "Anthropic");
  assert.equal(detectBot("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)"), "Perplexity");
  assert.equal(detectBot("Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), "Google bots");
  assert.equal(detectBot("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"), "Bing");
  assert.equal(detectBot("Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)"), "SEO crawlers");
  assert.equal(detectBot("WhatsApp/2.23.20.0 A long enough user agent"), "Link previews");
  assert.equal(detectBot("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36"), "Headless browsers / testers");
  assert.equal(detectBot("python-requests/2.32.3 and some more text"), "Scripts / HTTP tools");
  assert.equal(detectBot(""), "No / short user agent");
  assert.equal(detectBot(CHROME_WIN, true), "Headless browsers / testers");
  for (const ua of [CHROME_WIN, ANDROID, IPHONE, EDGE, SAMSUNG_TAB]) assert.equal(detectBot(ua), null, ua);
});

test("browser, OS and device from the user agent", () => {
  assert.deepEqual(parseUa(CHROME_WIN), { browser: "Chrome", os: "Windows", device: "desktop" });
  assert.deepEqual(parseUa(ANDROID), { browser: "Chrome", os: "Android", device: "mobile" });
  assert.deepEqual(parseUa(IPHONE), { browser: "Safari", os: "iOS", device: "mobile" });
  assert.equal(parseUa(EDGE).browser, "Edge");
  assert.deepEqual(parseUa(SAMSUNG_TAB), { browser: "Samsung Internet", os: "Android", device: "tablet" });
});

test("sources: search, social, AI assistants, other sites, campaigns, own site = direct", () => {
  assert.deepEqual(classifySource("https://www.google.co.in/", "typingyatra.online"), { type: "Search", host: "google.co.in" });
  assert.equal(classifySource("https://chatgpt.com/", "typingyatra.online").type, "AI assistants");
  assert.equal(classifySource("https://www.perplexity.ai/search", "typingyatra.online").type, "AI assistants");
  assert.equal(classifySource("https://l.facebook.com/", "typingyatra.online").type, "Social");
  assert.equal(classifySource("https://t.co/abc", "typingyatra.online").type, "Social");
  assert.deepEqual(classifySource("https://blog.example.org/post", "typingyatra.online"), { type: "Other sites", host: "blog.example.org" });
  assert.equal(classifySource("https://typingyatra.online/exams", "typingyatra.online").type, "Direct");
  assert.equal(classifySource("https://staging.typingyatra.online/x", "typingyatra.online:443").type, "Direct");
  assert.equal(classifySource("", "x.com").type, "Direct");
  assert.deepEqual(classifySource("https://www.google.com/", "x.com", "WhatsApp"), { type: "Campaign", host: "whatsapp" });
});

test("beacon input is validated; India day boundaries", () => {
  const ok = presenceSchema.safeParse({ t: "view", vid: "abcdefghijklmnop1234", sid: "qrstuvwxyzabcdef5678", path: "/exams" });
  assert.ok(ok.success);
  assert.ok(!presenceSchema.safeParse({ t: "view", vid: "short", sid: "qrstuvwxyzabcdef5678", path: "/" }).success);
  assert.ok(!presenceSchema.safeParse({ t: "view", vid: "abcdefghijklmnop1234", sid: "qrstuvwxyzabcdef5678", path: "https://evil" }).success);
  assert.ok(!presenceSchema.safeParse({ t: "leave", pv: "x", sid: "qrstuvwxyzabcdef5678", ms: 5 }).success);
  assert.ok(presenceSchema.safeParse({ t: "leave", pv: "a".repeat(24), sid: "qrstuvwxyzabcdef5678", ms: 5000 }).success);
  assert.equal(istDay(new Date("2026-12-06T18:29:00Z")), "2026-12-06");
  assert.equal(istDay(new Date("2026-12-06T18:31:00Z")), "2026-12-07");
  assert.deepEqual(visitSettingsSchema.parse({}), { enabled: true, excludeAdmins: true, ignorePaths: [] });
});

test("the tracker never runs on admin pages, sends no cookies-based ids and uses a blocklist-safe address", () => {
  const t = readFileSync(join(process.cwd(), "src/components/analytics/VisitTracker.tsx"), "utf8");
  assert.match(t, /path\.startsWith\("\/admin"\)/);
  assert.doesNotMatch(t, /document\.cookie/);
  assert.doesNotMatch(visitScript, /document\.cookie/);
  assert.match(visitScript, /\/api\/presence/);
  assert.match(visitScript, /indexOf\("\/admin"\)===0/);
  const server = readFileSync(join(process.cwd(), "src/lib/server/visitors.ts"), "utf8");
  assert.doesNotMatch(server, /clientIp\(/, "no IP address is stored");
});

// ── v2.11.0: the counter runs as an inline script, before the app starts ─────────────────────────────────
function runScript(opts: { path?: string; search?: string; referrer?: string; noStorage?: boolean; noFetch?: boolean } = {}) {
  const sent: { url: string; body: unknown; beacon: boolean }[] = [];
  const store = new Map<string, string>();
  const listeners: Record<string, ((e?: unknown) => void)[]> = {};
  const on = (k: string, f: (e?: unknown) => void) => ((listeners[k] ||= []).push(f));
  const win: Record<string, unknown> = {
    location: { pathname: opts.path || "/exams", search: opts.search || "", protocol: "https:", host: "typingyatra.online" },
    localStorage: opts.noStorage ? undefined : { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    crypto: { getRandomValues: (a: Uint8Array) => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); return a; } },
    screen: { width: 1366, height: 768 },
    innerWidth: 1366, innerHeight: 700,
    addEventListener: on,
    Blob: class { constructor(public parts: string[]) {} },
    Intl,
    JSON, Math, Date, String, Uint8Array, decodeURIComponent, setTimeout: (f: () => void) => f(),
  };
  if (!opts.noFetch) {
    win.fetch = (url: string, init: { body: string }) => {
      sent.push({ url, body: JSON.parse(init.body), beacon: false });
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ pv: "a".repeat(24) }) });
    };
  }
  const doc = { title: "Exams | Typing Yatra", referrer: opts.referrer || "", visibilityState: "visible", readyState: "complete", addEventListener: on };
  const nav = { language: "hi-IN", webdriver: false, sendBeacon: (url: string, b: { parts: string[] }) => { sent.push({ url, body: JSON.parse(b.parts[0]), beacon: true }); return true; } };
  win.window = win;
  win.document = doc;
  win.navigator = nav;
  win.Promise = Promise;
  const ctx = vm.createContext({ ...win, window: win, document: doc, navigator: nav, Promise, XMLHttpRequest: undefined });
  vm.runInContext(visitScript, ctx);
  return { sent, win, store, fire: (k: string, e?: unknown) => (listeners[k] || []).forEach((f) => f(e)) };
}

test("v2.11.0: the inline counter is plain ES5 (old phones) and sends a valid view at once", async () => {
  const code = visitScript.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  assert.doesNotMatch(code, /=>|\blet\s|\bconst\s|`|\?\.|\.\.\.|\bclass\s/, "ES5 only");
  const r = runScript({ search: "?utm_source=WhatsApp&utm_campaign=diwali", referrer: "https://www.google.co.in/" });
  await new Promise((res) => setImmediate(res));
  assert.equal(r.sent.length, 1);
  const v = r.sent[0];
  assert.equal(v.url, "/api/presence");
  const parsed = presenceSchema.parse(v.body);
  assert.equal(parsed.t, "view");
  if (parsed.t !== "view") return;
  assert.equal(parsed.path, "/exams");
  assert.equal(parsed.utm?.source, "WhatsApp");
  assert.equal(parsed.ref, "https://www.google.co.in/");
  assert.equal(parsed.lang, "hi-IN");
  // client-side page change, then leave with the visible time and "app started"
  const thv = r.win.__thv as { view: (p: string) => void; app: boolean; leave: () => void };
  thv.app = true;
  thv.view("/games");
  await new Promise((res) => setImmediate(res));
  const leave = r.sent.find((x) => (x.body as { t: string }).t === "leave");
  assert.ok(leave && leave.beacon, "leave goes by sendBeacon");
  const lp = presenceSchema.parse(leave!.body);
  assert.ok(lp.t === "leave" && lp.a === true && lp.pv === "a".repeat(24));
  const second = r.sent.filter((x) => (x.body as { t: string }).t === "view");
  assert.equal(second.length, 2);
  assert.equal((second[1].body as { ref: string }).ref, "", "referrer only on the visit's first page");
  assert.equal((second[0].body as { vid: string }).vid, (second[1].body as { vid: string }).vid, "same visitor id");
  // same page twice (React re-render) = no extra view
  thv.view("/games");
  await new Promise((res) => setImmediate(res));
  assert.equal(r.sent.filter((x) => (x.body as { t: string }).t === "view").length, 2);
});

test("v2.11.0: the inline counter skips admin pages and survives no localStorage / no fetch", async () => {
  assert.equal(runScript({ path: "/admin/dashboard" }).sent.length, 0);
  const r = runScript({ noStorage: true });
  await new Promise((res) => setImmediate(res));
  assert.equal(r.sent.length, 1);
  assert.ok(presenceSchema.safeParse(r.sent[0].body).success);
  assert.doesNotThrow(() => runScript({ noFetch: true }));
});

test("v2.11.0: counting check outcomes cover every reason a view isn't counted", () => {
  for (const k of ["counted", "bot", "admin", "ignored", "off", "limited", "invalid", "foreign", "error"]) assert.ok(VIEW_OUTCOMES.includes(k as never), k);
  assert.ok("noapp" in VISIT_CHECKS);
  const server = readFileSync(join(process.cwd(), "src/lib/server/visitors.ts"), "utf8");
  for (const reason of server.matchAll(/reason: "(\w+)"/g)) assert.ok(reason[1] in VISIT_CHECKS, reason[1]);
  const route = readFileSync(join(process.cwd(), "src/app/api/presence/route.ts"), "utf8");
  assert.match(route, /bumpCheck\("limited"\)/);
  assert.match(route, /bumpCheck\("invalid"\)/);
  assert.match(route, /bumpCheck\("foreign"\)/);
  assert.match(readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8"), /__html: visitScript/);
});
