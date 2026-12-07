import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { AD_PLACEMENTS, PLACEMENT_IDS } from "../src/data/adPlacements";
import { STARTER_ADS } from "../src/data/ads";
import { adCampaignSchema, adSettingsSchema, placementConfigSchema, safeUrl, trackSchema, type PublicAd } from "../src/lib/shared/ads/schema";
import { matchPath, pageAllowed, pickAds, orderAds, resolveTiming, adEligible, adLink, deviceFor } from "../src/lib/shared/ads/select";

/** v2.10.0 advertising system. */
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
function files(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx?|mjs)$/.test(n)) out.push(p);
  }
  return out;
}

const ad = (over: Partial<PublicAd> & { _id: string }): PublicAd => {
  const base = adCampaignSchema.parse({ name: "x", status: "active", kind: "text", title: "Hi", targeting: { placements: ["home.results"] } });
  return {
    name: base.name, kind: base.kind, media: base.media, video: base.video, brand: "", title: "Hi", body: "", cta: "", link: base.link,
    label: "", design: base.design, timing: base.timing, targeting: base.targeting,
    schedule: { startAt: null, endAt: null, days: [], hourFrom: 0, hourTo: 24 }, weight: 10, priority: 5, caps: { perVisitorPerDay: 0, minGapMinutes: 0 },
    ...over,
  } as PublicAd;
};
const cfg = (over: Record<string, unknown> = {}) => placementConfigSchema.parse({ enabled: true, ...over });
const ctx = (over: Record<string, unknown> = {}) => ({ placement: "home.results", path: "/", device: "desktop" as const, signedIn: false, now: new Date("2026-12-07T10:00:00"), ...over });

test("page patterns: exact, one level (*), everything below (**), exclude wins", () => {
  assert.ok(matchPath("/", "/"));
  assert.ok(!matchPath("/", "/exams"));
  assert.ok(matchPath("/exams", "/exams/"));
  assert.ok(matchPath("/exams/*", "/exams/ssc-chsl-typing-test"));
  assert.ok(!matchPath("/exams/*", "/exams"));
  assert.ok(!matchPath("/exams/*", "/exams/a/b"));
  assert.ok(matchPath("/exams/**", "/exams"));
  assert.ok(matchPath("/exams/**", "/exams/a/b"));
  assert.ok(!matchPath("/exams/**", "/examsx"));
  assert.ok(matchPath("/**", "/anything/at/all"));
  assert.ok(matchPath("/guides/*-typing", "/guides/hindi-typing"));
  assert.ok(matchPath("/exams", "/exams?x=1#y"));
  assert.ok(pageAllowed([], [], "/x"));
  assert.ok(!pageAllowed(["/exams/**"], ["/exams/secret"], "/exams/secret"));
  assert.ok(!pageAllowed(["/games"], [], "/exams"));
});

test("schema: safe URLs only, colours validated, defaults filled", () => {
  for (const ok of ["", "https://example.com/a.png", "/ads/x.webp"]) assert.ok(safeUrl.safeParse(ok).success, ok);
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com/x", "http://plain.com", "https://x.com/\"onerror=\""]) assert.ok(!safeUrl.safeParse(bad).success, bad);
  assert.ok(!adCampaignSchema.safeParse({ name: "a", design: { titleColor: "red;background:url(x)" } }).success);
  const a = adCampaignSchema.parse({ name: "a" });
  assert.equal(a.status, "draft");
  assert.equal(a.design.layout, "beside");
  assert.equal(a.timing.mode, "placement");
  assert.deepEqual(a.targeting.placements, []);
  assert.equal(adSettingsSchema.parse({}).label, "Sponsored");
  assert.ok(!trackSchema.safeParse({ events: [{ a: "zz", p: "home.results", t: "i" }] }).success);
  assert.ok(!trackSchema.safeParse({ events: Array(31).fill({ a: "a".repeat(24), p: "x", t: "i" }) }).success);
});

test("eligibility: placement, pinned ads, pages, devices, audience, schedule, caps, media", () => {
  const c = cfg();
  assert.ok(adEligible(ad({ _id: "a".repeat(24) }), c, ctx()));
  assert.ok(!adEligible(ad({ _id: "a".repeat(24) }), c, ctx({ placement: "games.hub" })));
  const all = ad({ _id: "b".repeat(24), targeting: { placements: ["*"], pagesInclude: [], pagesExclude: [], devices: [], audience: "everyone" } });
  assert.ok(adEligible(all, c, ctx({ placement: "games.hub" })));
  // pinned: only listed ids, even if the ad doesn't target the placement
  const pinned = cfg({ campaignIds: ["c".repeat(24)] });
  assert.ok(!adEligible(all, pinned, ctx()));
  assert.ok(adEligible(ad({ _id: "c".repeat(24), targeting: { placements: [], pagesInclude: [], pagesExclude: [], devices: [], audience: "everyone" } }), pinned, ctx()));
  const t = (o: Partial<PublicAd["targeting"]>) => ad({ _id: "d".repeat(24), targeting: { placements: ["home.results"], pagesInclude: [], pagesExclude: [], devices: [], audience: "everyone", ...o } });
  assert.ok(!adEligible(t({ devices: ["mobile"] }), c, ctx()));
  assert.ok(adEligible(t({ devices: ["mobile"] }), c, ctx({ device: "mobile" })));
  assert.ok(!adEligible(t({ audience: "members" }), c, ctx()));
  assert.ok(!adEligible(t({ audience: "guests" }), c, ctx({ signedIn: true })));
  assert.ok(!adEligible(t({ pagesExclude: ["/"] }), c, ctx()));
  const s = (o: Partial<PublicAd["schedule"]>) => ad({ _id: "e".repeat(24), schedule: { startAt: null, endAt: null, days: [], hourFrom: 0, hourTo: 24, ...o } });
  assert.ok(!adEligible(s({ startAt: "2027-01-01T00:00:00Z" }), c, ctx()));
  assert.ok(!adEligible(s({ endAt: "2026-01-01T00:00:00Z" }), c, ctx()));
  assert.ok(!adEligible(s({ days: [0] }), c, ctx())); // 7 Dec 2026 is a Monday
  assert.ok(adEligible(s({ days: [1] }), c, ctx()));
  assert.ok(!adEligible(s({ hourFrom: 12, hourTo: 18 }), c, ctx()));
  assert.ok(adEligible(s({ hourFrom: 22, hourTo: 11 }), c, ctx())); // overnight window
  const now = ctx().now.getTime();
  const capped = ad({ _id: "f".repeat(24), caps: { perVisitorPerDay: 2, minGapMinutes: 0 } });
  assert.ok(!adEligible(capped, c, ctx({ seen: { ["f".repeat(24)]: [now - 1000, now - 2000] } })));
  assert.ok(adEligible(capped, c, ctx({ seen: { ["f".repeat(24)]: [now - 90_000_000, now - 2000] } })));
  const gap = ad({ _id: "1".repeat(24), caps: { perVisitorPerDay: 0, minGapMinutes: 10 } });
  assert.ok(!adEligible(gap, c, ctx({ seen: { ["1".repeat(24)]: [now - 60_000] } })));
  assert.ok(!adEligible(ad({ _id: "2".repeat(24), kind: "image" }), c, ctx()), "image ad without an image never shows");
});

test("rotation: priority first, weights, sequence round-robin, stack/carousel take maxAds", () => {
  const hi = ad({ _id: "a".repeat(24), priority: 9 });
  const lo1 = ad({ _id: "b".repeat(24), priority: 1, weight: 99 });
  const lo2 = ad({ _id: "c".repeat(24), priority: 1, weight: 1 });
  for (let i = 0; i < 20; i++) assert.equal(orderAds([lo1, hi, lo2], "weighted")[0]._id, hi._id);
  let heavy = 0;
  for (let i = 0; i < 400; i++) if (orderAds([lo1, lo2], "weighted")[0]._id === lo1._id) heavy++;
  assert.ok(heavy > 340, `weight 99 vs 1 won ${heavy}/400`);
  const seq = [0, 1, 2, 3].map((n) => orderAds([lo1, lo2], "sequence", Math.random, n)[0]._id);
  assert.deepEqual(seq, [lo1._id, lo2._id, lo1._id, lo2._id]);
  assert.equal(pickAds([hi, lo1, lo2], cfg({ rotation: "stack", maxAds: 2 }), ctx()).length, 2);
  assert.equal(pickAds([hi, lo1, lo2], cfg({ rotation: "carousel", maxAds: 3 }), ctx()).length, 3);
  assert.equal(pickAds([hi, lo1, lo2], cfg({ rotation: "random" }), ctx()).length, 1);
  assert.equal(pickAds([hi], cfg({ enabled: false }), ctx()).length, 0);
  assert.equal(pickAds([hi], cfg({ pagesInclude: ["/exams/**"] }), ctx()).length, 0);
});

test("timing: placement default or the ad's own; skip never later than the end", () => {
  const p = cfg({ seconds: 15, skippable: false });
  assert.deepEqual(resolveTiming(ad({ _id: "a".repeat(24) }), p), { seconds: 15, skipAfter: null, showCountdown: true });
  const own = ad({ _id: "a".repeat(24), timing: { mode: "custom", seconds: 10, skippable: true, skipAfter: 30, showCountdown: false } });
  assert.deepEqual(resolveTiming(own, p), { seconds: 10, skipAfter: 10, showCountdown: false });
});

test("links get UTM tags (unless turned off) and keep existing ones", () => {
  const u = adLink({ _id: "x", name: "Big Sale!", link: { url: "https://shop.example/p?utm_source=keep", newTab: true, utm: true, clickArea: "whole" } }, "exam.start", "site");
  assert.match(u, /utm_source=keep/);
  assert.match(u, /utm_campaign=exam.start/);
  assert.match(u, /utm_content=big-sale-/);
  assert.equal(adLink({ _id: "x", name: "a", link: { url: "https://a.b/", newTab: true, utm: false, clickArea: "whole" } }, "p", "s"), "https://a.b/");
  assert.match(adLink({ _id: "x", name: "a", link: { url: "/exams", newTab: false, utm: true, clickArea: "whole" } }, "p", "s"), /^\/exams\?utm_source=s/);
  assert.equal(deviceFor(375), "mobile");
  assert.equal(deviceFor(800), "tablet");
  assert.equal(deviceFor(1400), "desktop");
});

test("placements: unique ids, valid defaults; every id used in code is registered", () => {
  assert.equal(new Set(PLACEMENT_IDS).size, PLACEMENT_IDS.length);
  for (const p of AD_PLACEMENTS) {
    assert.match(p.id, /^[a-z0-9-]+\.[a-z0-9-]+$/, p.id);
    assert.ok(placementConfigSchema.safeParse({ ...p.defaults }).success, p.id);
  }
  const used = new Set<string>();
  for (const f of files(join(process.cwd(), "src"))) {
    const s = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""); // ignore examples in comments
    for (const m of s.matchAll(/<AdSlot[^>]*\bid="([^"]+)"/g)) used.add(m[1]);
    for (const m of s.matchAll(/useInterstitial\("([^"]+)"\)/g)) used.add(m[1]);
  }
  assert.ok(used.size >= 10);
  for (const id of used) assert.ok(PLACEMENT_IDS.includes(id), `${id} is used in code but missing from src/data/adPlacements.ts`);
  for (const p of AD_PLACEMENTS) assert.ok(used.has(p.id), `${p.id} is registered but never rendered`);
});

test("starter ads (the former hard-coded Reforix ads) are valid and target real placements", () => {
  assert.equal(STARTER_ADS.length, 3);
  for (const s of STARTER_ADS) {
    const a = adCampaignSchema.parse(s.ad);
    assert.equal(a.status, "active");
    for (const p of a.targeting.placements) assert.ok(PLACEMENT_IDS.includes(p), p);
  }
});

test("ad APIs follow the conventions and avoid ad-blocker words in admin addresses", () => {
  const routes = files(join(process.cwd(), "src/app/api")).filter((f) => /campaigns/.test(f));
  assert.ok(routes.length >= 8);
  for (const f of routes) {
    const s = readFileSync(f, "utf8");
    assert.match(s, /route\(/, f);
    if (f.includes("/admin/")) assert.match(s, /requireAdmin\(\)/, f);
  }
  assert.ok(!files(join(process.cwd(), "src/app/api/admin")).some((f) => /[\\/]ads[\\/]/.test(f)), "no /api/admin/ads (ad blockers block it)");
  assert.match(read("src/components/admin/pages/promotions.tsx"), /\/api\/admin\/campaigns/);
  assert.match(read("next.config.ts"), /media-src 'self' blob: data: https:\/\/res\.cloudinary\.com\$\{adMedia\}/);
});

test("v2.10.1: the admin preview uses neutral class names (ad blockers hid it) with styles in sync with ads.css", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(process.cwd(), "scripts/sync-preview-css.mjs"), "--check"], { stdio: "pipe" });
  // v2.11.0: the preview (with the creative) lives in promotions-preview.tsx.
  const page = read("src/components/admin/pages/promotions-studio.tsx") + read("src/components/admin/pages/promotions-preview.tsx");
  assert.match(page, /classBase="tya-cv"/);
  assert.doesNotMatch(page, /th-ad-/);
  assert.doesNotMatch(read("src/components/admin/pages/promotions.tsx"), /className="th-ad/);
  const creative = read("src/components/ads/AdCreative.tsx");
  assert.doesNotMatch(creative.replace(/\/\*[\s\S]*?\*\//g, ""), /className="th-ad/, "creative class names come from classBase");
  const css = read("src/styles/admin.css");
  for (const sel of [".tya-cv {", ".tya-cv-l-overlay", ".tya-cvv-full", ".tya-cv-cta", "@container (max-width: 560px)"]) assert.ok(css.includes(sel), sel);
});

test("v2.10.1: link click area — whole ad or button only; old ads default to the whole ad", () => {
  assert.equal(adCampaignSchema.parse({ name: "a" }).link.clickArea, "whole");
  assert.equal(adCampaignSchema.parse({ name: "a", link: { url: "https://x.y/", clickArea: "button" } }).link.clickArea, "button");
  assert.ok(!adCampaignSchema.safeParse({ name: "a", link: { clickArea: "image" } }).success);
  const c = read("src/components/ads/AdCreative.tsx");
  assert.match(c, /wholeClick = linked && ad\.link\.clickArea !== "button" && !controls/);
});

test("v2.10.1: no ad shows while the visitor is typing", () => {
  const p = read("src/components/ads/AdsProvider.tsx");
  assert.match(p, /data-th-typing/);
  assert.match(read("src/components/ads/AdSlot.tsx"), /data-paused=\{ads\.typing/);
  assert.match(read("src/components/ads/Interstitial.tsx"), /ads\.typing/);
  assert.match(read("src/components/ads/GlobalAdSlots.tsx"), /ads\.typing/);
  assert.match(read("src/styles/ads.css"), /\.th-adslot\[data-paused\] \{ visibility: hidden;/);
});

// ── v2.11.0 ──────────────────────────────────────────────────────────────────────────────────────────────
test("v2.11.0: image / video size — exact px or % of the real size, never for thumbnails", async () => {
  const { mediaDisplaySize } = await import("../src/lib/shared/ads/select");
  const d = adCampaignSchema.parse({ name: "x" }).design;
  assert.equal(d.mediaSize.mode, "auto");
  assert.equal(mediaDisplaySize(d.mediaSize, { width: 1282, height: 882 }), null);
  const fixed = { ...d.mediaSize, mode: "fixed" as const, width: 300, height: 0, lockRatio: true };
  assert.deepEqual(mediaDisplaySize(fixed, { width: 1200, height: 600 }), { w: 300, h: 150 });
  assert.deepEqual(mediaDisplaySize({ ...fixed, height: 250, lockRatio: false }, { width: 1200, height: 600 }), { w: 300, h: 250 });
  assert.deepEqual(mediaDisplaySize({ ...fixed, width: 0, height: 100 }, { width: 1200, height: 600 }), { w: 200, h: 100 });
  assert.equal(mediaDisplaySize({ ...fixed, width: 0, height: 0 }, { width: 1200, height: 600 }), null);
  const pct = { ...d.mediaSize, mode: "percent" as const, widthPct: 50, heightPct: 20, lockRatio: true };
  assert.deepEqual(mediaDisplaySize(pct, { width: 1282, height: 882 }), { w: 641, h: 441 });
  assert.deepEqual(mediaDisplaySize({ ...pct, lockRatio: false }, { width: 1000, height: 500 }), { w: 500, h: 100 });
  assert.equal(mediaDisplaySize(pct, { width: 0, height: 0 }), null, "% waits for the real size");
  assert.ok(!adCampaignSchema.safeParse({ name: "x", design: { mediaSize: { mode: "fixed", width: 99999 } } }).success);
  const c = read("src/components/ads/AdCreative.tsx");
  assert.match(c, /THUMB_VARIANTS: CreativeVariant\[\] = \["sticky", "compact"\]/);
  assert.ok(read("src/styles/ads.css").includes(".th-ad-sized .th-ad-media img"));
  assert.ok(read("src/styles/admin.css").includes(".tya-cv-sized .tya-cv-media img"), "preview styles synced");
});

test("v2.11.0: home page — no ad between the intro and the test; side rails; calmer pages", () => {
  assert.ok(!PLACEMENT_IDS.includes("home.top"));
  assert.doesNotMatch(read("src/app/(site)/page.tsx"), /home\.top/);
  for (const id of ["site.rail-left", "site.rail-right"]) {
    const p = AD_PLACEMENTS.find((x) => x.id === id)!;
    assert.equal(p.type, "rail");
    assert.deepEqual(p.defaults.pagesInclude, ["/"]);
  }
  const s = adSettingsSchema.parse({});
  assert.equal(s.maxPerPage, 4);
  assert.equal(s.oncePerPage, true);
  const g = read("src/components/ads/GlobalAdSlots.tsx");
  assert.match(g, /RAIL_MIN = 120/);
  assert.match(read("src/components/ads/AdsProvider.tsx"), /placementRank\(a\.p\) - placementRank\(b\.p\)/);
});
