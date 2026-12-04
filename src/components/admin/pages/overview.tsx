"use client";

import { useState } from "react";
import { Users, UserPlus, Activity, Keyboard, CalendarDays, Mail, IndianRupee, Crown, Gift, Ticket, Undo2, ShieldAlert, RefreshCw } from "lucide-react";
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

export function OverviewPage({ go }: { go: (page: string) => void }) {
  const [tick, setTick] = useState(0);
  const { data: d, error, reload } = useLoad<OverviewData>("/api/admin/overview", [tick]);
  if (!d) return <><PageHeader title="Overview" sub="The site at a glance." />{error ? <ErrorNote error={error} retry={reload} /> : <Loading />}</>;
  const s = d.stats;
  const inr = d.money?.revenue30.find((r) => r.currency === "INR");
  const usd = d.money?.revenue30.find((r) => r.currency === "USD");
  const daysInr = (d.money?.revenueByDay || []).filter((x) => x.currency === "INR").map((x) => ({ label: x.day.slice(5), value: x.amount }));
  return (
    <>
      <PageHeader
        title="Overview"
        sub="The site at a glance."
        actions={<button className="th-btn th-btn-sm" onClick={() => setTick((t) => t + 1)}><RefreshCw size={14} /> Refresh</button>}
      />
      <div className="ad-kpis">
        <Kpi label="Members" value={fmtNum(s.users)} icon={<Users size={16} />} />
        <Kpi label="New this week" value={fmtNum(s.newUsers7d)} icon={<UserPlus size={16} />} tone="green" />
        <Kpi label="Active today" value={fmtNum(s.active24h)} icon={<Activity size={16} />} />
        <Kpi label="Tests today" value={fmtNum(s.tests24h)} sub={`${fmtNum(s.tests7d)} this week`} icon={<Keyboard size={16} />} />
        <Kpi label="Open enquiries" value={fmtNum(s.openEnquiries)} icon={<Mail size={16} />} tone={s.openEnquiries ? "amber" : undefined} />
      </div>
      {d.money && (
        <>
          <div className="ad-kpis">
            <Kpi label="Revenue (30 days)" value={inr ? fmtMoney(inr.received - inr.refunded, "INR") : "₹0"} sub={`${inr?.payments || 0} payments${usd ? ` · ${fmtMoney(usd.received - usd.refunded, "USD")} abroad` : ""}`} icon={<IndianRupee size={16} />} tone="green" />
            <Kpi label="Pro subscribers" value={fmtNum(d.money.proSubs)} sub={d.money.cancelling ? `${d.money.cancelling} cancelling` : "none cancelling"} icon={<Crown size={16} />} />
            <Kpi label="Free access active" value={fmtNum(d.money.grantsActive)} sub="given Pro / add-ons" icon={<Gift size={16} />} />
            <Kpi label="Codes used (30 days)" value={fmtNum(d.money.codes30)} icon={<Ticket size={16} />} />
            <Kpi label="Refunds (30 days)" value={fmtNum(d.money.refunds30)} icon={<Undo2 size={16} />} tone={d.money.refunds30 ? "red" : undefined} />
          </div>
          <section className="ad-card">
            <div className="ad-panel-head"><h2 className="ad-card-title" style={{ margin: 0 }}>Revenue per day (₹, after refunds)</h2><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("payments")}>All payments →</button></div>
            <Bars points={daysInr} format={(v) => fmtMoney(v, "INR")} />
          </section>
        </>
      )}
      <div className="ad-grid-2">
        <section className="ad-card">
          <h2 className="ad-card-title"><CalendarDays size={18} /> Tests per day (30 days)</h2>
          <Bars points={d.testsByDay.map((x) => ({ label: x._id.slice(5), value: x.tests }))} />
        </section>
        <section className="ad-card">
          <h2 className="ad-card-title"><Keyboard size={18} /> Most practised exams (30 days)</h2>
          <table className="ad-table"><tbody>{d.topExams.map((e) => (
            <tr key={e._id}><td>{EXAMS.find((x) => x.id === e._id)?.shortName || e._id}</td><td className="ad-right">{fmtNum(e.tests)} tests</td><td className="ad-right ad-muted">{Math.round(e.avgWpm)} WPM avg</td></tr>
          ))}</tbody></table>
          {d.topExams.length === 0 && <p className="ad-muted ad-small">No exam tests yet.</p>}
        </section>
      </div>
      <section className="ad-card">
        <div className="ad-panel-head"><h2 className="ad-card-title" style={{ margin: 0 }}><ShieldAlert size={18} /> Recent security events</h2><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("audit")}>Audit log →</button></div>
        <table className="ad-table"><tbody>{d.recentSecurity.map((x, i) => (
          <tr key={i}><td><code className="ad-mono">{x.action}</code></td><td className="ad-small">{x.actorKind}</td><td className="ad-mono ad-small">{x.ip}</td><td className="ad-right ad-small">{fmtDateTime(x.at)}</td></tr>
        ))}</tbody></table>
        {d.recentSecurity.length === 0 && <p className="ad-muted ad-small">Nothing recent.</p>}
      </section>
    </>
  );
}
