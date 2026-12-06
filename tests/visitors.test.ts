import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { detectBot, parseUa, classifySource, presenceSchema, istDay, visitSettingsSchema } from "../src/lib/shared/visitors";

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
  assert.match(t, /\/api\/presence/);
  const server = readFileSync(join(process.cwd(), "src/lib/server/visitors.ts"), "utf8");
  assert.doesNotMatch(server, /clientIp\(/, "no IP address is stored");
});
