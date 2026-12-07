import { z } from "zod";

/**
 * Visitor analytics (v2.10.0) — our own first-party counting, separate from Cloudflare Web Analytics.
 * Pure helpers shared by the API and tests: bot detection, browser / OS / device from the user agent, and where a
 * visit came from (search, social, AI assistants, other sites, campaigns, direct).
 */

/** Known crawlers, AI bots, preview fetchers, monitoring and automation tools → a readable name. Checked in order. */
const BOTS: [RegExp, string][] = [
  [/GPTBot|ChatGPT-User|OAI-SearchBot/i, "OpenAI"],
  [/ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i, "Anthropic"],
  [/PerplexityBot|Perplexity-User/i, "Perplexity"],
  [/Google-Extended|GoogleOther|Googlebot|AdsBot-Google|Mediapartners-Google|Google-InspectionTool|APIs-Google|Storebot-Google/i, "Google bots"],
  [/bingbot|BingPreview|msnbot|adidxbot/i, "Bing"],
  [/CCBot/i, "Common Crawl"],
  [/Bytespider|TikTokSpider/i, "ByteDance"],
  [/Amazonbot/i, "Amazon"],
  [/Applebot/i, "Apple"],
  [/meta-externalagent|meta-externalfetcher|facebookexternalhit|facebookcatalog|FacebookBot/i, "Meta"],
  [/YandexBot|YandexImages|Yandex\//i, "Yandex"],
  [/Baiduspider/i, "Baidu"],
  [/DuckDuckBot|DuckAssistBot/i, "DuckDuckGo"],
  [/AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|SeznamBot|serpstatbot|rogerbot|Screaming Frog/i, "SEO crawlers"],
  [/Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Pinterest|redditbot|SkypeUriPreview|Embedly|Iframely/i, "Link previews"],
  [/cohere-ai|Diffbot|ImagesiftBot|Timpibot|omgili|YouBot|AI2Bot|Kangaroo Bot|PetalBot|Scrapy|img2dataset/i, "Other AI / scrapers"],
  [/UptimeRobot|Pingdom|StatusCake|Site24x7|BetterUptime|Better Uptime|Uptime-Kuma|checkly|Datadog|NewRelicPinger/i, "Uptime monitors"],
  [/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|Lighthouse|Chrome-Lighthouse|PageSpeed|GTmetrix/i, "Headless browsers / testers"],
  [/curl\/|Wget|python-requests|python-urllib|aiohttp|httpx|Go-http-client|okhttp|Java\/|libwww-perl|axios\/|node-fetch|undici|PostmanRuntime|insomnia/i, "Scripts / HTTP tools"],
  [/bot\b|bot\/|crawler|spider|crawl|slurp|fetcher|scanner|archiver|preview/i, "Other bots"],
];

/** Bot name when the visit is automated, else null. `webdriver` = navigator.webdriver reported by the page. */
export function detectBot(ua: string | null | undefined, webdriver = false): string | null {
  const s = (ua || "").trim();
  if (!s || s.length < 20) return "No / short user agent";
  for (const [re, name] of BOTS) if (re.test(s)) return name;
  if (webdriver) return "Headless browsers / testers";
  return null;
}

export interface ParsedUa { browser: string; os: string; device: "mobile" | "tablet" | "desktop" }

export function parseUa(ua: string, width = 0): ParsedUa {
  const s = ua || "";
  const browser = /Edg(e|A|iOS)?\//.test(s) ? "Edge"
    : /OPR\/|Opera/.test(s) ? "Opera"
    : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /UCBrowser/.test(s) ? "UC Browser"
    : /YaBrowser/.test(s) ? "Yandex"
    : /Brave/.test(s) ? "Brave"
    : /Firefox|FxiOS/.test(s) ? "Firefox"
    : /CriOS|Chrome|Chromium/.test(s) ? "Chrome"
    : /Safari/.test(s) && /Version\//.test(s) ? "Safari"
    : "Other";
  const os = /Windows/.test(s) ? "Windows"
    : /iPhone|iPod/.test(s) ? "iOS"
    : /iPad/.test(s) ? "iPadOS"
    : /Android/.test(s) ? "Android"
    : /CrOS/.test(s) ? "ChromeOS"
    : /Mac OS X|Macintosh/.test(s) ? "macOS"
    : /Linux/.test(s) ? "Linux"
    : "Other";
  let device: ParsedUa["device"] = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(s) ? "tablet" : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s) ? "mobile" : "desktop";
  // iPadOS reports itself as a Mac; a touch-size screen gives it away.
  if (device === "desktop" && os === "macOS" && width > 0 && width <= 1366 && /Safari/.test(s) && !/Chrome/.test(s) && width < 1100) device = "tablet";
  return { browser, os, device };
}

const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|yahoo\.com|yandex\.[a-z]+|baidu\.com|ecosia\.org|search\.brave\.com|startpage\.com|qwant\.com|naver\.com|seznam\.cz)$/i;
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|youtube\.com|youtu\.be|reddit\.com|whatsapp\.com|wa\.me|telegram\.org|t\.me|pinterest\.[a-z.]+|quora\.com|threads\.net|snapchat\.com|sharechat\.com|koo\.in)$/i;
const AI = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|bard\.google\.com|claude\.ai|copilot\.microsoft\.com|you\.com|phind\.com|poe\.com|meta\.ai|grok\.com|deepseek\.com)$/i;

export type SourceType = "Direct" | "Search" | "Social" | "AI assistants" | "Other sites" | "Campaign";

/** Where a visit came from. Internal referrers (own host) count as Direct. */
export function classifySource(referrer: string | null | undefined, ownHost: string, utmSource?: string): { type: SourceType; host: string } {
  if (utmSource) return { type: "Campaign", host: utmSource.toLowerCase().slice(0, 60) };
  if (!referrer) return { type: "Direct", host: "" };
  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { type: "Direct", host: "" };
  }
  const own = ownHost.toLowerCase().replace(/^www\./, "").split(":")[0];
  if (!host || host === own || host.endsWith(`.${own}`)) return { type: "Direct", host: "" };
  if (AI.test(host)) return { type: "AI assistants", host };
  if (SEARCH.test(host)) return { type: "Search", host };
  if (SOCIAL.test(host)) return { type: "Social", host };
  if (/android-app:\/\/com\.google/.test(referrer)) return { type: "Search", host: "google app" };
  return { type: "Other sites", host };
}

/** What the page sends. Visitor / session ids are random strings made in the browser (no personal data). */
export const presenceSchema = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("view"),
    vid: z.string().regex(/^[a-zA-Z0-9_-]{16,40}$/),
    sid: z.string().regex(/^[a-zA-Z0-9_-]{16,40}$/),
    path: z.string().max(300).regex(/^\//),
    title: z.string().max(200).optional().default(""),
    ref: z.string().max(500).optional().default(""),
    w: z.number().int().min(0).max(10000).optional().default(0),
    h: z.number().int().min(0).max(10000).optional().default(0),
    lang: z.string().max(20).optional().default(""),
    tz: z.string().max(60).optional().default(""),
    utm: z.object({ source: z.string().max(80).optional(), medium: z.string().max(80).optional(), campaign: z.string().max(120).optional() }).optional(),
    wd: z.boolean().optional().default(false),
  }),
  z.object({
    t: z.literal("leave"),
    pv: z.string().regex(/^[a-f0-9]{24}$/),
    sid: z.string().regex(/^[a-zA-Z0-9_-]{16,40}$/),
    ms: z.number().int().min(0).max(6 * 3600 * 1000),
    /** The app (React) had started on that page. false = slow phone / old browser: only the inline script ran. */
    a: z.boolean().optional(),
  }),
]);
export type PresenceInput = z.infer<typeof presenceSchema>;

export const visitSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  /** Don't count browsers that are signed in to the admin panel. */
  excludeAdmins: z.boolean().default(true),
  /** Pages never counted (patterns like ads: /x, /x/*, /x/**). */
  ignorePaths: z.array(z.string().trim().max(120).regex(/^\/[\w\-./*[\]]*$/)).max(50).default([]),
});
export type VisitSettings = z.infer<typeof visitSettingsSchema>;

/**
 * Counting check (v2.11.0): what happened to every beacon, per India day — so an admin can see why the numbers
 * differ from Cloudflare (bots, admins, blocked, errors) instead of guessing.
 */
export const VISIT_CHECKS = {
  counted: "Counted (real visitors)",
  bot: "Bots (kept out)",
  admin: "Admin browsers (not counted)",
  ignored: "Ignored pages (Settings)",
  off: "Counting switched off",
  limited: "Too many from one network",
  invalid: "Rejected (bad data)",
  foreign: "Rejected (other website)",
  error: "Server errors",
  noapp: "Pages where the app never started",
} as const;
export type VisitCheckKey = keyof typeof VISIT_CHECKS;
/** Outcomes of a `view` beacon — together they are every page load the counter received. */
export const VIEW_OUTCOMES: VisitCheckKey[] = ["counted", "bot", "admin", "ignored", "off", "limited", "invalid", "foreign", "error"];

/** Calendar day in India (the site's audience) — reports group by IST days. */
export const REPORT_TZ = "Asia/Kolkata";
export const istDay = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
