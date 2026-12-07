import "server-only";
import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { readAccess } from "./auth";
import { Visitor } from "@/models/Visitor";
import { VisitSession } from "@/models/VisitSession";
import { PageView } from "@/models/PageView";
import { BotHit } from "@/models/BotHit";
import { VisitSettingsModel } from "@/models/VisitSettings";
import { VisitCheck } from "@/models/VisitCheck";
import { User } from "@/models/User";
import { classifySource, detectBot, istDay, parseUa, REPORT_TZ, VISIT_CHECKS, visitSettingsSchema, type PresenceInput, type VisitCheckKey, type VisitSettings } from "@/lib/shared/visitors";
import { matchAny } from "@/lib/shared/ads/select";

/**
 * Visitor analytics on the server (v2.10.0): record page views / visits / visitors, keep bots out (counted apart),
 * and build the admin reports. No IP address is stored; country/city come from Cloudflare's headers when present.
 */
const KEEP_MS = 400 * 86_400_000;
const g = globalThis as unknown as { __visitSettings?: { at: number; s: VisitSettings } };

export async function getVisitSettings(): Promise<VisitSettings> {
  if (g.__visitSettings && Date.now() - g.__visitSettings.at < 60_000) return g.__visitSettings.s;
  await connectDB();
  const doc = await VisitSettingsModel().findOne({ key: "main" }).lean();
  const p = visitSettingsSchema.safeParse(doc?.settings || {});
  const s = p.success ? p.data : visitSettingsSchema.parse({});
  g.__visitSettings = { at: Date.now(), s };
  return s;
}

export async function saveVisitSettings(s: VisitSettings, by: Types.ObjectId | string) {
  await connectDB();
  await VisitSettingsModel().updateOne({ key: "main" }, { $set: { settings: s, updatedBy: by } }, { upsert: true });
  g.__visitSettings = undefined;
}

const cleanPath = (p: string) => (p.split(/[?#]/)[0] || "/").slice(0, 200);
const header = (req: NextRequest, n: string) => (req.headers.get(n) || "").slice(0, 80);
function decodeCity(v: string) {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** Counting check (v2.11.0): +1 for an outcome today. Never throws (the page must never see an error). */
export async function bumpCheck(key: VisitCheckKey, by = 1) {
  try {
    await connectDB();
    await VisitCheck().updateOne(
      { day: istDay(new Date()), key },
      { $inc: { n: by }, $setOnInsert: { expiresAt: new Date(Date.now() + 180 * 86_400_000) } },
      { upsert: true },
    );
  } catch {
    /* best effort */
  }
}

/** Upsert that survives two tabs creating the same new visitor / visit at the same moment (duplicate key → retry). */
async function upsertOnce<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if ((e as { code?: number })?.code === 11000) return run();
    throw e;
  }
}

export type RecordResult = { counted: false; reason: string } | { counted: true; pv: string };

/** A page was opened. */
export async function recordView(req: NextRequest, b: Extract<PresenceInput, { t: "view" }>): Promise<RecordResult> {
  const ua = req.headers.get("user-agent") || "";
  const path = cleanPath(b.path);
  const now = new Date();
  const bot = detectBot(ua, b.wd);
  await connectDB();
  if (bot) {
    await BotHit().updateOne({ day: istDay(now), bot, path }, { $inc: { hits: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 180 * 86_400_000) } }, { upsert: true });
    return { counted: false, reason: "bot" };
  }
  const s = await getVisitSettings();
  if (!s.enabled) return { counted: false, reason: "off" };
  if (path.startsWith("/admin") || matchAny(s.ignorePaths, path)) return { counted: false, reason: "ignored" };
  if (s.excludeAdmins && (req.cookies.has("th_adm_rt") || req.cookies.has("__Host-th_adm_rt") || req.cookies.has("th_adm_at") || req.cookies.has("__Host-th_adm_at"))) {
    return { counted: false, reason: "admin" };
  }

  const member = await readAccess("user").catch(() => null);
  const userId = member && Types.ObjectId.isValid(member.sub) ? new Types.ObjectId(member.sub) : null;
  const { browser, os, device } = parseUa(ua, b.w);
  const country = header(req, "cf-ipcountry").toUpperCase().replace(/^(XX|T1)$/, "");
  const city = decodeCity(header(req, "cf-ipcity"));
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const src = classifySource(b.ref, host, b.utm?.source);
  const screen = b.w && b.h ? `${b.w}×${b.h}` : "";
  const expiresAt = new Date(now.getTime() + KEEP_MS);

  // Visitor first (so we know whether this browser is new), then the visit, then the page.
  const before = await upsertOnce(() => Visitor().findOneAndUpdate(
    { vid: b.vid },
    {
      $setOnInsert: { vid: b.vid, firstSeen: now, firstSource: src.type, firstSourceHost: src.host, firstLanding: path },
      $set: { lastSeen: now, lastPath: path, country, city, device, browser, os, lang: b.lang, tz: b.tz, screen, expiresAt, ...(userId ? { userId } : {}) },
      $inc: { pageviews: 1 },
    },
    { upsert: true, new: false, lean: true },
  ));
  const sessBefore = await upsertOnce(() => VisitSession().findOneAndUpdate(
    { sid: b.sid },
    {
      $setOnInsert: {
        sid: b.sid, vid: b.vid, start: now, entry: path, isNew: !before, source: src.type, sourceHost: src.host,
        utmSource: b.utm?.source || "", utmMedium: b.utm?.medium || "", utmCampaign: b.utm?.campaign || "",
        country, city, device, browser, os, lang: b.lang, screen, expiresAt,
      },
      $set: { end: now, exit: path, ...(userId ? { userId } : {}) },
      $inc: { pages: 1 },
    },
    { upsert: true, new: false, lean: true },
  ));
  if (!sessBefore) await Visitor().updateOne({ vid: b.vid }, { $inc: { visits: 1 } });
  const pv = await PageView().create({ vid: b.vid, sid: b.sid, userId, path, title: b.title.slice(0, 200), at: now, expiresAt });
  return { counted: true, pv: String(pv._id) };
}

/** The visitor left a page: store the time spent on it. */
export async function recordLeave(b: Extract<PresenceInput, { t: "leave" }>) {
  await connectDB();
  const pv = await PageView().findOneAndUpdate({ _id: b.pv, sid: b.sid, durationMs: 0 }, { $set: { durationMs: b.ms } }, { new: true, lean: true });
  if (!pv) return;
  if (b.a === false) await bumpCheck("noapp");
  const leftAt = new Date(pv.at.getTime() + b.ms);
  await Promise.all([
    VisitSession().updateOne({ sid: b.sid }, { $max: { end: leftAt } }),
    Visitor().updateOne({ vid: pv.vid }, { $inc: { totalTimeMs: b.ms } }),
  ]);
}

// ── reports ───────────────────────────────────────────────────────────────────────────────────────────
export interface Range { from: Date; to: Date; days: number }

/** ?days=N (today = 1) or ?from=YYYY-MM-DD&to=YYYY-MM-DD, India days. */
export function readRange(sp: URLSearchParams): Range {
  const day = (s: string) => new Date(`${s}T00:00:00+05:30`);
  const from = sp.get("from");
  const to = sp.get("to");
  if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to) {
    const f = day(from);
    const t = new Date(day(to).getTime() + 86_400_000);
    const days = Math.round((t.getTime() - f.getTime()) / 86_400_000);
    if (days <= 731) return { from: f, to: t, days };
  }
  const n = Math.max(1, Math.min(365, Number(sp.get("days")) || 30));
  const todayStart = day(istDay(new Date()));
  return { from: new Date(todayStart.getTime() - (n - 1) * 86_400_000), to: new Date(todayStart.getTime() + 86_400_000), days: n };
}

type Row = { _id: unknown; visits: number; uniques: number };
const dayExpr = (field: string) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: REPORT_TZ } });

async function kpis(r: Range) {
  const inRange = { start: op({ $gte: r.from, $lt: r.to }) };
  const [s] = await VisitSession().aggregate<{ visits: number; vids: string[]; pages: number; bounces: number; dur: number; memberVids: (string | null)[]; members: (Types.ObjectId | null)[] }>([
    { $match: inRange },
    {
      $group: {
        _id: null, visits: { $sum: 1 }, vids: { $addToSet: "$vid" }, pages: { $sum: "$pages" },
        bounces: { $sum: { $cond: [{ $lte: ["$pages", 1] }, 1, 0] } },
        dur: { $sum: { $subtract: ["$end", "$start"] } },
        memberVids: { $addToSet: { $cond: [{ $ne: ["$userId", null] }, "$vid", null] } },
        members: { $addToSet: "$userId" },
      },
    },
  ]);
  const [newVisitors, pageviews, signups, membersTotal, bots] = await Promise.all([
    Visitor().countDocuments({ firstSeen: op({ $gte: r.from, $lt: r.to }) }),
    PageView().countDocuments({ at: op({ $gte: r.from, $lt: r.to }) }),
    User().countDocuments({ createdAt: op({ $gte: r.from, $lt: r.to }), isDeleted: false }),
    User().countDocuments({ isDeleted: false }),
    BotHit().aggregate<{ n: number }>([{ $match: { day: op({ $gte: istDay(r.from), $lt: istDay(r.to) }) } }, { $group: { _id: null, n: { $sum: "$hits" } } }]),
  ]);
  const uniques = s?.vids.length || 0;
  const visits = s?.visits || 0;
  const memberVisitors = (s?.memberVids || []).filter(Boolean).length;
  return {
    uniques,
    newVisitors: Math.min(newVisitors, uniques),
    returning: Math.max(0, uniques - newVisitors),
    visits,
    repeatVisits: Math.max(0, visits - uniques),
    pageviews,
    pagesPerVisit: visits ? +(pageviews / visits).toFixed(2) : 0,
    avgVisitMs: visits ? Math.round((s?.dur || 0) / visits) : 0,
    bounceRate: visits ? +(((s?.bounces || 0) / visits) * 100).toFixed(1) : 0,
    memberVisitors,
    guestVisitors: Math.max(0, uniques - memberVisitors),
    activeMembers: (s?.members || []).filter(Boolean).length,
    signups,
    membersTotal,
    botHits: bots[0]?.n || 0,
  };
}

async function breakdown(r: Range, field: string, limit = 15) {
  const rows = await VisitSession().aggregate<Row>([
    { $match: { start: op({ $gte: r.from, $lt: r.to }) } },
    { $group: { _id: `$${field}`, visits: { $sum: 1 }, vids: { $addToSet: "$vid" } } },
    { $project: { visits: 1, uniques: { $size: "$vids" } } },
    { $sort: { visits: -1 } },
    { $limit: limit },
  ]);
  return rows.map((x) => ({ key: String(x._id ?? "") || "(unknown)", visits: x.visits, uniques: x.uniques }));
}

export async function visitorReport(r: Range) {
  await connectDB();
  const len = r.to.getTime() - r.from.getTime();
  const prevRange = { from: new Date(r.from.getTime() - len), to: r.from, days: r.days };
  const match = { start: op({ $gte: r.from, $lt: r.to }) };
  const pvMatch = { at: op({ $gte: r.from, $lt: r.to }) };

  const [now, prev, perDay, newPerDay, pvPerDay, pages, entries, exits, sources, referrers, campaigns, countries, cities, devices, browsers, os, langs, screens, hours, weekdays, frequency, botRows] = await Promise.all([
    kpis(r),
    kpis(prevRange),
    VisitSession().aggregate<{ _id: string; visits: number; vids: string[] }>([{ $match: match }, { $group: { _id: dayExpr("$start"), visits: { $sum: 1 }, vids: { $addToSet: "$vid" } } }]),
    Visitor().aggregate<{ _id: string; n: number }>([{ $match: { firstSeen: op({ $gte: r.from, $lt: r.to }) } }, { $group: { _id: dayExpr("$firstSeen"), n: { $sum: 1 } } }]),
    PageView().aggregate<{ _id: string; n: number }>([{ $match: pvMatch }, { $group: { _id: dayExpr("$at"), n: { $sum: 1 } } }]),
    PageView().aggregate<{ _id: string; views: number; vids: string[]; dur: number; timed: number; title: string }>([
      { $match: pvMatch },
      { $group: { _id: "$path", views: { $sum: 1 }, vids: { $addToSet: "$vid" }, dur: { $sum: "$durationMs" }, timed: { $sum: { $cond: [{ $gt: ["$durationMs", 0] }, 1, 0] } }, title: { $last: "$title" } } },
      { $sort: { views: -1 } },
      { $limit: 100 },
    ]),
    breakdown(r, "entry", 25),
    breakdown(r, "exit", 25),
    breakdown(r, "source", 10),
    VisitSession().aggregate<Row & { type: string }>([
      { $match: { ...match, sourceHost: op({ $ne: "" }) } },
      { $group: { _id: "$sourceHost", type: { $first: "$source" }, visits: { $sum: 1 }, vids: { $addToSet: "$vid" } } },
      { $project: { type: 1, visits: 1, uniques: { $size: "$vids" } } },
      { $sort: { visits: -1 } },
      { $limit: 30 },
    ]),
    VisitSession().aggregate<{ _id: { s: string; m: string; c: string }; visits: number; vids: string[] }>([
      { $match: { ...match, utmSource: op({ $ne: "" }) } },
      { $group: { _id: { s: "$utmSource", m: "$utmMedium", c: "$utmCampaign" }, visits: { $sum: 1 }, vids: { $addToSet: "$vid" } } },
      { $sort: { visits: -1 } },
      { $limit: 30 },
    ]),
    breakdown(r, "country", 30),
    breakdown(r, "city", 30),
    breakdown(r, "device", 5),
    breakdown(r, "browser", 12),
    breakdown(r, "os", 10),
    breakdown(r, "lang", 15),
    breakdown(r, "screen", 15),
    VisitSession().aggregate<{ _id: number; n: number }>([{ $match: match }, { $group: { _id: { $hour: { date: "$start", timezone: REPORT_TZ } }, n: { $sum: 1 } } }]),
    VisitSession().aggregate<{ _id: number; n: number }>([{ $match: match }, { $group: { _id: { $dayOfWeek: { date: "$start", timezone: REPORT_TZ } }, n: { $sum: 1 } } }]),
    // How often the people seen in this period came: 1 visit, 2, 3–5, 6–10, 11+ (all-time visits)
    VisitSession().aggregate<{ _id: string }>([{ $match: match }, { $group: { _id: "$vid" } }]).then(async (vids) => {
      const ids = vids.map((v) => v._id);
      const rows = await Visitor().aggregate<{ _id: string; n: number }>([
        { $match: { vid: op({ $in: ids }) } },
        { $bucket: { groupBy: "$visits", boundaries: [0, 2, 3, 6, 11, 1e12], default: "other", output: { n: { $sum: 1 } } } },
      ]);
      const label: Record<string, string> = { "0": "1 visit", "2": "2 visits", "3": "3–5 visits", "6": "6–10 visits", "11": "11+ visits" };
      return ["0", "2", "3", "6", "11"].map((k) => ({ key: label[k], visitors: rows.find((x) => String(x._id) === k)?.n || 0 }));
    }),
    BotHit().aggregate<{ _id: string; hits: number }>([{ $match: { day: op({ $gte: istDay(r.from), $lt: istDay(r.to) }) } }, { $group: { _id: "$bot", hits: { $sum: "$hits" } } }, { $sort: { hits: -1 } }]),
  ]);

  const checks = await visitChecks(r);
  const dayMap = new Map(perDay.map((d) => [d._id, d]));
  const newMap = new Map(newPerDay.map((d) => [d._id, d.n]));
  const pvMap = new Map(pvPerDay.map((d) => [d._id, d.n]));
  const series = Array.from({ length: r.days }, (_, i) => {
    const day = istDay(new Date(r.from.getTime() + i * 86_400_000));
    const d = dayMap.get(day);
    const uniques = d?.vids.length || 0;
    const fresh = Math.min(uniques, newMap.get(day) || 0);
    return { day, uniques, newVisitors: fresh, returning: uniques - fresh, visits: d?.visits || 0, pageviews: pvMap.get(day) || 0 };
  });
  const hourArr = Array.from({ length: 24 }, (_, h) => hours.find((x) => x._id === h)?.n || 0);
  const wdNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    range: { from: r.from, to: r.to, days: r.days },
    kpis: now,
    prev,
    series,
    pages: pages.map((p) => ({ path: p._id, title: p.title, views: p.views, uniques: p.vids.length, avgMs: p.timed ? Math.round(p.dur / p.timed) : 0 })),
    entries,
    exits,
    sources,
    referrers: referrers.map((x) => ({ key: String(x._id), type: x.type, visits: x.visits, uniques: x.uniques })),
    campaigns: campaigns.map((c) => ({ source: c._id.s, medium: c._id.m, campaign: c._id.c, visits: c.visits, uniques: c.vids.length })),
    countries, cities, devices, browsers, os, langs, screens,
    hours: hourArr,
    weekdays: wdNames.map((n, i) => ({ key: n, visits: weekdays.find((x) => x._id === i + 1)?.n || 0 })),
    frequency,
    bots: botRows.map((b) => ({ key: b._id, hits: b.hits })),
    checks,
  };
}

/** Counting check totals for a range (India days), every known outcome (0 when none). */
export async function visitChecks(r: Range) {
  const rows = await VisitCheck().aggregate<{ _id: string; n: number }>([
    { $match: { day: op({ $gte: istDay(r.from), $lt: istDay(r.to) }) } },
    { $group: { _id: "$key", n: { $sum: "$n" } } },
  ]);
  const [since] = await VisitCheck().find({}).sort({ day: 1 }).limit(1).select("day").lean();
  const totals = Object.fromEntries(Object.keys(VISIT_CHECKS).map((k) => [k, rows.find((x) => x._id === k)?.n || 0])) as Record<VisitCheckKey, number>;
  return { totals, since: since?.day || null };
}

/** Visitors active in the last 5 minutes. */
export async function liveVisitors() {
  await connectDB();
  const since = new Date(Date.now() - 5 * 60_000);
  const rows = await VisitSession().find({ end: op({ $gte: since }) }).sort({ end: -1 }).limit(100).lean();
  const users = await userNames(rows.map((s) => s.userId).filter(Boolean) as Types.ObjectId[]);
  const seen = new Set<string>();
  const list = rows.filter((s) => (seen.has(s.vid) ? false : (seen.add(s.vid), true))).map((s) => ({
    vid: s.vid, path: s.exit, since: s.start, last: s.end, pages: s.pages, country: s.country, city: s.city, device: s.device, browser: s.browser,
    source: s.source, sourceHost: s.sourceHost, isNew: s.isNew, member: s.userId ? users.get(String(s.userId)) || null : null,
  }));
  return { count: list.length, visitors: list };
}

export async function userNames(ids: Types.ObjectId[]) {
  if (!ids.length) return new Map<string, { id: string; name: string; email: string }>();
  const us = await User().find({ _id: op({ $in: ids }) }).select("name email").lean();
  return new Map(us.map((u) => [String(u._id), { id: String(u._id), name: u.name, email: u.email }]));
}

/** One visitor: profile + every visit with the pages in order. */
export async function visitorJourney(vid: string) {
  await connectDB();
  const v = await Visitor().findOne({ vid }).lean();
  if (!v) return null;
  const sessions = await VisitSession().find({ vid }).sort({ start: -1 }).limit(50).lean();
  const views = await PageView().find({ sid: op({ $in: sessions.map((s) => s.sid) }) }).sort({ at: 1 }).select("sid path title at durationMs").lean();
  const users = await userNames([v.userId, ...sessions.map((s) => s.userId)].filter(Boolean) as Types.ObjectId[]);
  return {
    visitor: { ...v, _id: String(v._id), member: v.userId ? users.get(String(v.userId)) || null : null },
    visits: sessions.map((s) => ({
      sid: s.sid, start: s.start, end: s.end, pages: s.pages, entry: s.entry, exit: s.exit, isNew: s.isNew, source: s.source, sourceHost: s.sourceHost,
      utm: [s.utmSource, s.utmMedium, s.utmCampaign].filter(Boolean).join(" / "), country: s.country, city: s.city, device: s.device, browser: s.browser, os: s.os,
      member: s.userId ? users.get(String(s.userId)) || null : null,
      views: views.filter((x) => x.sid === s.sid).map((x) => ({ path: x.path, title: x.title, at: x.at, durationMs: x.durationMs })),
    })),
  };
}
