"use client";

import { useState } from "react";
import { Users, UserPlus, Activity, Keyboard, CalendarDays, Mail, IndianRupee, Crown, Gift, Ticket, Undo2, ShieldAlert, RefreshCw, LayoutDashboard } from "lucide-react";
import type { AdminSection } from "../types";
import { EXAMS } from "@/data/exams";
import { PageHeader, Kpi, Bars, fmtMoney, fmtNum, fmtDateTime, useLoad, ErrorNote, Loading } from "../ui";

interface OverviewData {
  stats: Record<string, number>;
  testsByDay: { _id: string; tests: number }[];
  topExams: { _id: string; tests: number; avgWpm: number }[];
  recentSecurity: { action: string; at: string; ip: string; actorKind: string }[];
  money: null | {
    revenue30: { currency: string; received: number; refunded: number; payments: number }[];
    revenueByDay: { day: string; currency: string; amount: number }[];
    proSubs: number;
    cancelling: number;
    grantsActive: number;
    codes30: number;
    refunds30: number;
  };
}

/** Always 30 bars (one per day, oldest first); days without data are 0, so one busy day isn't drawn full width. */
function last30(points: { day: string; value: number }[]) {
  const map = new Map(points.map((p) => [p.day, p.value]));
  const out: { label: string; value: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    out.push({ label: d.slice(5).split("-").reverse().join("/"), value: map.get(d) || 0 });
  }
  return out;
}

function greeting() {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function OverviewPage({ go, name }: { go: (page: string) => void; name?: string }) {
  const [tick, setTick] = useState(0);
  const { data: d, error, reload } = useLoad<OverviewData>("/api/admin/overview", [tick]);
  if (!d) return <><PageHeader title="Overview" sub="The site at a glance." />{error ? <ErrorNote error={error} retry={reload} /> : <Loading />}</>;
  const s = d.stats;
  const inr = d.money?.revenue30.find((r) => r.currency === "INR");
  const usd = d.money?.revenue30.find((r) => r.currency === "USD");
  const daysInr = last30((d.money?.revenueByDay || []).filter((x) => x.currency === "INR").map((x) => ({ day: x.day, value: x.amount })));
  return (
    <>
      <section className="tya-hero">
        <div>
          <p className="tya-hero-date">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}</p>
          <h1>{greeting()}{name ? `, ${name.split(" ")[0]}` : ""}</h1>
          <p>{fmtNum(s.active24h)} members active today · {fmtNum(s.tests24h)} tests today{d.money ? ` · ${fmtNum(d.money.proSubs)} Pro subscribers` : ""}</p>
        </div>
        <div className="tya-hero-actions">
          <button className="tya-hero-btn" onClick={() => go("users")}><Users size={15} /> Members</button>
          {d.money && <button className="tya-hero-btn" onClick={() => go("codes")}><Ticket size={15} /> Codes</button>}
          {d.money && <button className="tya-hero-btn" onClick={() => go("payments")}><IndianRupee size={15} /> Payments</button>}
          <button className="tya-hero-btn" onClick={() => setTick((t) => t + 1)} aria-label="Refresh"><RefreshCw size={15} /></button>
        </div>
      </section>
      <div className="tya-kpis">
        <Kpi label="Members" value={fmtNum(s.users)} icon={<Users size={16} />} />
        <Kpi label="New this week" value={fmtNum(s.newUsers7d)} icon={<UserPlus size={16} />} tone="green" />
        <Kpi label="Active today" value={fmtNum(s.active24h)} icon={<Activity size={16} />} />
        <Kpi label="Tests today" value={fmtNum(s.tests24h)} sub={`${fmtNum(s.tests7d)} this week`} icon={<Keyboard size={16} />} />
        <Kpi label="Open enquiries" value={fmtNum(s.openEnquiries)} icon={<Mail size={16} />} tone={s.openEnquiries ? "amber" : undefined} />
      </div>
      {d.money && (
        <>
          <div className="tya-kpis">
            <Kpi label="Revenue (30 days)" value={inr ? fmtMoney(inr.received - inr.refunded, "INR") : "₹0"} sub={`${inr?.payments || 0} payments${usd ? ` · ${fmtMoney(usd.received - usd.refunded, "USD")} abroad` : ""}`} icon={<IndianRupee size={16} />} tone="green" />
            <Kpi label="Pro subscribers" value={fmtNum(d.money.proSubs)} sub={d.money.cancelling ? `${d.money.cancelling} cancelling` : "none cancelling"} icon={<Crown size={16} />} />
            <Kpi label="Free access active" value={fmtNum(d.money.grantsActive)} sub="given Pro / add-ons" icon={<Gift size={16} />} />
            <Kpi label="Codes used (30 days)" value={fmtNum(d.money.codes30)} icon={<Ticket size={16} />} />
            <Kpi label="Refunds (30 days)" value={fmtNum(d.money.refunds30)} icon={<Undo2 size={16} />} tone={d.money.refunds30 ? "red" : undefined} />
          </div>
          <section className="tya-card">
            <div className="tya-panel-head"><h2 className="tya-card-title" style={{ margin: 0 }}>Revenue per day (₹, after refunds)</h2><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("payments")}>All payments →</button></div>
            <Bars points={daysInr} format={(v) => fmtMoney(v, "INR")} />
          </section>
        </>
      )}
      <div className="tya-grid-2">
        <section className="tya-card">
          <h2 className="tya-card-title"><CalendarDays size={18} /> Tests per day (30 days)</h2>
          <Bars points={last30(d.testsByDay.map((x) => ({ day: x._id, value: x.tests })))} />
        </section>
        <section className="tya-card">
          <h2 className="tya-card-title"><Keyboard size={18} /> Most practised exams (30 days)</h2>
          <table className="tya-table"><tbody>{d.topExams.map((e) => (
            <tr key={e._id}><td>{EXAMS.find((x) => x.id === e._id)?.shortName || e._id}</td><td className="tya-right">{fmtNum(e.tests)} tests</td><td className="tya-right tya-muted">{Math.round(e.avgWpm)} WPM avg</td></tr>
          ))}</tbody></table>
          {d.topExams.length === 0 && <p className="tya-muted tya-small">No exam tests yet.</p>}
        </section>
      </div>
      <section className="tya-card">
        <div className="tya-panel-head"><h2 className="tya-card-title" style={{ margin: 0 }}><ShieldAlert size={18} /> Recent security events</h2><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("audit")}>Audit log →</button></div>
        <table className="tya-table"><tbody>{d.recentSecurity.map((x, i) => (
          <tr key={i}><td><code className="tya-mono">{x.action}</code></td><td className="tya-small">{x.actorKind}</td><td className="tya-mono tya-small">{x.ip}</td><td className="tya-right tya-small">{fmtDateTime(x.at)}</td></tr>
        ))}</tbody></table>
        {d.recentSecurity.length === 0 && <p className="tya-muted tya-small">Nothing recent.</p>}
      </section>
    </>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  { id: "overview", label: "Overview", group: "Overview", order: 0, icon: LayoutDashboard, description: "Members, tests, revenue and recent security events at a glance.", keywords: ["dashboard", "home", "stats"], render: (c) => <OverviewPage go={c.go} name={c.me.name} /> },
];
