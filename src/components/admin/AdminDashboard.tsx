"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutDashboard, CalendarDays, Users, Mail, UserPlus, ShieldCheck, LogOut, Trash2, Plus, Sparkles, FileText, Award, School, IndianRupee, ScrollText } from "lucide-react";
import { AiTab, PassagesTab, CertificatesTab } from "./AdminExtras";
import { InstitutesAdminTab } from "@/components/institutes/InstitutesAdmin";
import { features } from "@/config/site";
import { api } from "@/lib/client/api";
import { toast, confirmBox, alertBox, codePrompt } from "@/lib/client/alerts";
import { usdFromInr, yearlySaving } from "@/lib/shared/pricing";
import { EXAMS } from "@/data/exams";
import { siteConfig } from "@/config/site";
import { EXAM_EVENT_TYPES } from "@/lib/shared/adminSchemas";

type Tab = "overview" | "calendar" | "users" | "enquiries" | "invites" | "security" | "ai" | "passages" | "certificates" | "institutes" | "pricing" | "audit";
interface Admin { id: string; name: string; email: string; role: string; mfa: boolean }

export function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState<Admin | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  useEffect(() => {
    api<{ admin: Admin }>("/api/admin/auth/me").then((r) => (r.ok ? setMe(r.data.admin) : router.replace("/admin/login")));
  }, [router]);
  if (!me) return <div className="th-auth"><div className="th-spinner" /></div>;
  const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "calendar", label: "Exam calendar", icon: CalendarDays },
    { id: "users", label: "Users", icon: Users },
    { id: "enquiries", label: "Enquiries", icon: Mail },
    { id: "passages", label: "Passages & current affairs", icon: FileText },
    { id: "ai", label: "AI status", icon: Sparkles },
    { id: "certificates", label: "Certificates", icon: Award },
    ...(features.institutes ? [{ id: "institutes" as Tab, label: "Institutes", icon: School }] : []),
    ...(features.paidPlans ? [{ id: "pricing" as Tab, label: "Pricing", icon: IndianRupee }] : []),
    { id: "invites", label: "Admins", icon: UserPlus },
    { id: "audit", label: "Audit log", icon: ScrollText },
    { id: "security", label: "Security", icon: ShieldCheck },
  ];
  // 2FA is required (v2.7.0): until it is on, the server refuses every admin action, so only Security is shown.
  const visible = me.mfa ? TABS : TABS.filter((t) => t.id === "security");
  const current: Tab = me.mfa ? tab : "security";
  return (
    <div className="th-admin">
      <aside className="th-admin-side">
        <strong className="th-admin-brand">{siteConfig.name} admin</strong>
        <nav>
          {visible.map((t) => (
            <button key={t.id} className="th-admin-link" aria-current={current === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
              <t.icon size={17} aria-hidden="true" /> <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="th-admin-me">
          <span className="th-small">{me.name}<br /><span className="th-faint">Admin</span></span>
          <button className="th-icon-btn" aria-label="Sign out" onClick={async () => { await api("/api/admin/auth/logout", { method: "POST" }); router.push("/admin/login"); }}><LogOut size={17} /></button>
        </div>
      </aside>
      <main className="th-admin-main">
        {!me.mfa && <div className="th-form-error">Two-factor authentication is required. Set it up below — the rest of the panel unlocks as soon as it is on.</div>}
        {current === "overview" && <Overview />}
        {current === "calendar" && <Calendar />}
        {current === "users" && <UsersTab />}
        {current === "enquiries" && <Enquiries />}
        {current === "invites" && <Invites />}
        {current === "security" && <Security me={me} onChange={(m) => setMe({ ...me, mfa: m })} />}
        {current === "ai" && <AiTab />}
        {current === "passages" && <PassagesTab />}
        {current === "certificates" && <CertificatesTab />}
        {current === "institutes" && features.institutes && <InstitutesAdminTab />}
        {current === "pricing" && features.paidPlans && <Pricing />}
        {current === "audit" && <AuditTab />}
      </main>
    </div>
  );
}

function Overview() {
  const [d, setD] = useState<{ stats: Record<string, number>; topExams: { _id: string; tests: number; avgWpm: number }[]; recentSecurity: { action: string; at: string; ip: string }[] } | null>(null);
  useEffect(() => { api<NonNullable<typeof d>>("/api/admin/overview").then((r) => r.ok && setD(r.data)); }, []);
  if (!d) return <div className="th-spinner" />;
  const labels: Record<string, string> = { users: "Users", newUsers7d: "New this week", active24h: "Active today", tests24h: "Tests today", tests7d: "Tests this week", openEnquiries: "Open enquiries" };
  return (
    <>
      <h1>Overview</h1>
      <div className="th-kpis">{Object.entries(d.stats).map(([k, v]) => <div key={k} className="th-kpi"><div className="th-kpi-val">{v.toLocaleString("en-IN")}</div><div className="th-kpi-lbl">{labels[k] || k}</div></div>)}</div>
      <div className="th-dash-grid">
        <section className="th-panel"><h2 style={{ fontSize: "var(--th-fs-lg)" }}>Most practiced exams (30 days)</h2>
          <table className="th-table"><tbody>{d.topExams.map((e) => <tr key={e._id}><td>{EXAMS.find((x) => x.id === e._id)?.shortName || e._id}</td><td>{e.tests} tests</td><td>{Math.round(e.avgWpm)} WPM avg</td></tr>)}</tbody></table>
        </section>
        <section className="th-panel"><h2 style={{ fontSize: "var(--th-fs-lg)" }}>Recent security events</h2>
          <table className="th-table"><tbody>{d.recentSecurity.map((s, i) => <tr key={i}><td>{s.action}</td><td>{s.ip}</td><td>{new Date(s.at).toLocaleString("en-IN")}</td></tr>)}</tbody></table>
        </section>
      </div>
    </>
  );
}

interface Ev { _id: string; examId: string; examName: string; eventType: string; eventDate: string; description?: string; officialLink?: string; isActive: boolean }
function Calendar() {
  const [list, setList] = useState<Ev[]>([]);
  const [f, setF] = useState({ examId: "ssc_chsl", examName: "SSC CHSL", eventType: "exam-date", eventDate: "", description: "", officialLink: "" });
  const load = useCallback(() => api<{ events: Ev[] }>("/api/admin/exam-calendar").then((r) => r.ok && setList(r.data.events)), []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    const r = await api("/api/admin/exam-calendar", { body: { ...f, officialLink: f.officialLink || "" } });
    if (r.ok) { toast("Event added"); load(); } else toast(r.data.message || "Failed", "error");
  };
  const del = async (id: string) => {
    if (!(await confirmBox("Delete this event?", "It disappears from the public calendar.", "Delete", true))) return;
    const r = await api(`/api/admin/exam-calendar/${id}`, { method: "DELETE" });
    if (r.ok) load();
  };
  const toggle = async (e: Ev) => { await api(`/api/admin/exam-calendar/${e._id}`, { method: "PATCH", body: { isActive: !e.isActive } }); load(); };
  return (
    <>
      <h1>Exam calendar</h1>
      <section className="th-panel" style={{ display: "grid", gap: "0.6rem", maxWidth: 720 }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Add an event</h2>
        <select className="th-select" value={f.examId} onChange={(e) => { const x = EXAMS.find((z) => z.id === e.target.value); setF({ ...f, examId: e.target.value, examName: x?.shortName || f.examName }); }}>
          {EXAMS.map((e) => <option key={e.id} value={e.id}>{e.shortName}</option>)}
        </select>
        <select className="th-select" value={f.eventType} onChange={(e) => setF({ ...f, eventType: e.target.value })}>{EXAM_EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        <input className="th-input" type="date" value={f.eventDate} onChange={(e) => setF({ ...f, eventDate: e.target.value })} aria-label="Event date" />
        <input className="th-input" placeholder="Short description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} />
        <input className="th-input" placeholder="Official link (https://…)" value={f.officialLink} onChange={(e) => setF({ ...f, officialLink: e.target.value })} />
        <button className="th-btn th-btn-primary" onClick={add}><Plus size={16} aria-hidden="true" /> Add event</button>
      </section>
      <div className="th-table-wrap" style={{ marginTop: "1rem" }}>
        <table className="th-table">
          <thead><tr><th>Date</th><th>Exam</th><th>Type</th><th>Description</th><th>Visible</th><th /></tr></thead>
          <tbody>{list.map((e) => (
            <tr key={e._id}>
              <td>{new Date(e.eventDate).toLocaleDateString("en-IN")}</td><td>{e.examName}</td><td>{e.eventType}</td><td>{e.description}</td>
              <td><button className="th-chip" aria-pressed={e.isActive} onClick={() => toggle(e)}>{e.isActive ? "Yes" : "No"}</button></td>
              <td><button className="th-icon-btn" aria-label="Delete" onClick={() => del(e._id)}><Trash2 size={16} /></button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function UsersTab() {
  const [q, setQ] = useState("");
  const [d, setD] = useState<{ users: { _id: string; name: string; email: string; emailVerified: boolean; isBlocked: boolean; level: number; bestWPM: number; totalTests: number; createdAt: string }[]; total: number } | null>(null);
  const load = useCallback(() => api<NonNullable<typeof d>>(`/api/admin/users?search=${encodeURIComponent(q)}`).then((r) => r.ok && setD(r.data)), [q]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);
  const block = async (id: string, blocked: boolean) => { const r = await api(`/api/admin/users/${id}`, { method: "PATCH", body: { blocked } }); if (r.ok) { toast(r.data.message || "Updated"); load(); } };
  return (
    <>
      <h1>Users {d && <span className="th-faint">({d.total})</span>}</h1>
      <input className="th-input" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 420, marginBottom: "1rem" }} />
      <div className="th-table-wrap"><table className="th-table">
        <thead><tr><th>Name</th><th>Email</th><th>Verified</th><th>Level</th><th>Best WPM</th><th>Tests</th><th>Joined</th><th /></tr></thead>
        <tbody>{d?.users.map((u) => (
          <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.emailVerified ? "Yes" : "No"}</td><td>{u.level}</td><td>{u.bestWPM}</td><td>{u.totalTests}</td><td>{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
            <td><button className={`th-btn th-btn-sm ${u.isBlocked ? "" : "th-btn-danger"}`} onClick={() => block(u._id, !u.isBlocked)}>{u.isBlocked ? "Unblock" : "Block"}</button></td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

function Enquiries() {
  const [list, setList] = useState<{ _id: string; name: string; email: string; subject: string; message: string; status: string; createdAt: string }[]>([]);
  const load = useCallback(() => api<{ enquiries: typeof list }>("/api/admin/enquiries").then((r) => r.ok && setList(r.data.enquiries)), []);
  useEffect(() => { load(); }, [load]);
  const mark = async (id: string, status: string) => { await api(`/api/admin/enquiries/${id}`, { method: "PATCH", body: { status } }); load(); };
  return (
    <>
      <h1>Enquiries</h1>
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {list.map((e) => (
          <article key={e._id} className="th-panel">
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
              <strong>{e.subject}</strong><span className="th-badge">{e.status}</span>
            </div>
            <p className="th-small th-muted">{e.name} · <a href={`mailto:${e.email}`}>{e.email}</a> · {new Date(e.createdAt).toLocaleString("en-IN")}</p>
            <p style={{ whiteSpace: "pre-wrap" }}>{e.message}</p>
            <div className="th-chips">{["read", "replied", "spam"].map((s) => <button key={s} className="th-chip" aria-pressed={e.status === s} onClick={() => mark(e._id, s)}>{s}</button>)}</div>
          </article>
        ))}
        {list.length === 0 && <p className="th-muted">No enquiries yet.</p>}
      </div>
    </>
  );
}

interface AdminRow { id: string; name: string; email: string; mfa: boolean; active: boolean; locked: boolean; lastLogin: string | null; createdAt: string; self: boolean }

/** Admins (all have full rights) + invitations. Inviting and (de)activating need a fresh authenticator code. */
function Invites() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [list, setList] = useState<{ id: string; email: string; status: string; createdAt: string }[]>([]);
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const load = useCallback(() => {
    api<{ admins: AdminRow[] }>("/api/admin/admins").then((r) => r.ok && setAdmins(r.data.admins));
    api<{ invitations: typeof list }>("/api/admin/invitations").then((r) => r.ok && setList(r.data.invitations));
  }, []);
  useEffect(() => { load(); }, [load]);
  const invite = async () => {
    const code = await codePrompt("Invite an admin", `${email} will get full admin rights. Confirm with the current code from your authenticator app.`);
    if (!code) return;
    const r = await api<{ link: string }>("/api/admin/invitations", { body: { email, code } });
    if (r.ok) { setLink(r.data.link); setEmail(""); toast(r.data.message || "Invited"); load(); } else toast(r.data.message || "Failed", "error");
  };
  const setActive = async (a: AdminRow, active: boolean) => {
    const code = await codePrompt(active ? "Reactivate admin" : "Deactivate admin", `${a.name} <${a.email}>${active ? "" : " will be signed out everywhere"}. Confirm with your current code.`);
    if (!code) return;
    const r = await api(`/api/admin/admins/${a.id}`, { method: "PATCH", body: { active, code } });
    if (r.ok) { toast(r.data.message || "Done"); load(); } else toast(r.data.message || "Failed", "error");
  };
  return (
    <>
      <h1>Admins</h1>
      <p className="th-muted">Every admin has full rights. Each admin must turn on 2FA before the panel works for them; all admins get an email when an admin is added or removed, 2FA is turned off, or prices change.</p>
      <div className="th-table-wrap"><table className="th-table">
        <thead><tr><th>Name</th><th>Email</th><th>2FA</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
        <tbody>{admins.map((a) => <tr key={a.id}>
          <td>{a.name}{a.self && <span className="th-faint"> (you)</span>}</td><td>{a.email}</td>
          <td>{a.mfa ? <span className="th-badge th-badge-pass">on</span> : <span className="th-badge th-badge-fail">off</span>}</td>
          <td>{a.active ? (a.locked ? "locked (too many tries)" : "active") : "deactivated"}</td>
          <td>{a.lastLogin ? new Date(a.lastLogin).toLocaleString("en-IN") : "never"}</td>
          <td>{!a.self && (a.active
            ? <button className="th-btn th-btn-sm th-btn-danger" onClick={() => setActive(a, false)}>Deactivate</button>
            : <button className="th-btn th-btn-sm" onClick={() => setActive(a, true)}>Reactivate</button>)}</td>
        </tr>)}</tbody>
      </table></div>
      <h2 style={{ fontSize: "var(--th-fs-lg)", marginTop: "1.5rem" }}>Invite an admin</h2>
      <section className="th-panel" style={{ maxWidth: 620, display: "grid", gap: "0.6rem" }}>
        <input className="th-input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="th-btn th-btn-primary" disabled={!email} onClick={invite}><UserPlus size={16} aria-hidden="true" /> Send invitation</button>
        {link && <p className="th-small" style={{ overflowWrap: "anywhere" }}>One-time link (valid 48 h) — share it only with that person: <code>{link}</code></p>}
      </section>
      <div className="th-table-wrap" style={{ marginTop: "1rem" }}><table className="th-table">
        <thead><tr><th>Invited email</th><th>Status</th><th>Sent</th><th /></tr></thead>
        <tbody>{list.map((i) => <tr key={i.id}><td>{i.email}</td><td>{i.status}</td><td>{new Date(i.createdAt).toLocaleDateString("en-IN")}</td>
          <td>{i.status === "pending" && <button className="th-btn th-btn-sm" onClick={async () => { await api(`/api/admin/invitations/${i.id}`, { method: "DELETE" }); load(); }}>Revoke</button>}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

interface PricingData {
  usdRate: number; features: string[]; updatedAt: string | null; paidPlansOn: boolean; provider: string; razorpayReady: boolean; webhookReady: boolean;
  yearlySavingPercent: number;
  plans: { interval: "monthly" | "yearly"; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null; usdError?: string | null }[];
  history: { at: string; interval: string; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null }[];
}

/** Prices in INR only; USD is worked out (INR ÷ rate, rounded). Saving creates new Razorpay plans for changed prices. */
function Pricing() {
  const [d, setD] = useState<PricingData | null>(null);
  const [monthly, setMonthly] = useState(0);
  const [yearly, setYearly] = useState(0);
  const [rate, setRate] = useState(95);
  const [feat, setFeat] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<PricingData>("/api/admin/pricing").then((r) => {
    if (!r.ok) return;
    setD(r.data);
    setMonthly(r.data.plans.find((p) => p.interval === "monthly")?.inr || 0);
    setYearly(r.data.plans.find((p) => p.interval === "yearly")?.inr || 0);
    setRate(r.data.usdRate);
    setFeat(r.data.features.join("\n"));
  }), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <div className="th-spinner" />;
  const features = feat.split("\n").map((f) => f.trim()).filter(Boolean);
  const save = async () => {
    const code = await codePrompt("Save prices", `Monthly ₹${monthly} ($${usdFromInr(monthly, rate)}), yearly ₹${yearly} ($${usdFromInr(yearly, rate)}). Changed prices create new Razorpay plans; current subscribers keep their price. Confirm with your current code.`);
    if (!code) return;
    setBusy(true);
    const r = await api<{ warnings: string[]; created: string[] }>("/api/admin/pricing", { method: "PUT", body: { monthlyInr: monthly, yearlyInr: yearly, usdRate: rate, features, code } });
    setBusy(false);
    if (r.ok) {
      toast(r.data.message || "Saved", r.data.warnings?.length ? "warning" : "success");
      if (r.data.warnings?.length) alertBox("Saved with warnings", r.data.warnings.join("\n"), "warning");
      load();
    } else toast(r.data.message || "Failed", "error");
  };
  const saving = yearlySaving(monthly, yearly);
  return (
    <>
      <h1>Pricing</h1>
      {!d.paidPlansOn && <div className="th-form-error">Paid plans are switched off (NEXT_PUBLIC_ENABLE_PAID_PLANS). Prices can be prepared but nobody can buy.</div>}
      {!d.razorpayReady && <div className="th-form-error">Razorpay keys are not set on the server — plans can&apos;t be created.</div>}
      {!d.webhookReady && <p className="th-small th-muted">Razorpay webhook not set yet: Pro is still switched on by checking Razorpay directly when the member opens the site. Add the webhook after Razorpay verifies the live site.</p>}
      <section className="th-panel" style={{ maxWidth: 680, display: "grid", gap: "0.75rem" }}>
        <p className="th-muted">Enter prices in rupees. Visitors in India pay in INR, everyone else in USD = INR ÷ rate, rounded to whole dollars.</p>
        <label>Pro monthly (₹)<input className="th-input" type="number" min={10} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} /></label>
        <span className="th-small">= ${usdFromInr(monthly, rate)} per month abroad</span>
        <label>Pro yearly (₹)<input className="th-input" type="number" min={10} value={yearly} onChange={(e) => setYearly(Number(e.target.value))} /></label>
        <span className="th-small">= ${usdFromInr(yearly, rate)} per year abroad{saving > 0 ? ` · ${saving}% cheaper than 12 × monthly` : yearly > monthly * 12 ? " · more than 12 × monthly!" : ""}</span>
        <label>Rate (₹ per $1)<input className="th-input" type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
        <label>Pro benefits (one per line — list only what Pro really gives)<textarea className="th-input" rows={4} value={feat} onChange={(e) => setFeat(e.target.value)} /></label>
        <button className="th-btn th-btn-primary" disabled={busy || features.length === 0} onClick={save}>{busy ? "Saving…" : "Save prices"}</button>
      </section>
      <h2 style={{ fontSize: "var(--th-fs-lg)", marginTop: "1.5rem" }}>Razorpay plans in use</h2>
      <div className="th-table-wrap"><table className="th-table">
        <thead><tr><th>Plan</th><th>INR</th><th>USD</th><th>INR plan id</th><th>USD plan id</th></tr></thead>
        <tbody>{d.plans.map((p) => <tr key={p.interval}><td>{p.interval}</td><td>₹{p.inr}</td><td>${p.usd}</td>
          <td><code>{p.razorpayPlanInr || "— (not created)"}</code></td>
          <td>{p.razorpayPlanUsd ? <code>{p.razorpayPlanUsd}</code> : <span className="th-form-error" style={{ display: "inline" }}>{p.usdError ? `not available: ${p.usdError}` : "— (not created)"}</span>}</td></tr>)}</tbody>
      </table></div>
      {d.history.length > 0 && <>
        <h2 style={{ fontSize: "var(--th-fs-lg)", marginTop: "1.5rem" }}>Price history</h2>
        <div className="th-table-wrap"><table className="th-table">
          <thead><tr><th>When</th><th>Plan</th><th>INR</th><th>USD</th></tr></thead>
          <tbody>{d.history.map((h, i) => <tr key={i}><td>{new Date(h.at).toLocaleString("en-IN")}</td><td>{h.interval}</td><td>₹{h.inr}</td><td>${h.usd}</td></tr>)}</tbody>
        </table></div>
      </>}
    </>
  );
}

/** Security audit log: admin actions and sign-ins (or billing / everything), newest first. */
function AuditTab() {
  const [scope, setScope] = useState("admin");
  const [rows, setRows] = useState<{ at: string; action: string; actor: string; ip: string | null; meta: Record<string, unknown> | null }[]>([]);
  const [more, setMore] = useState(true);
  const load = useCallback(async (reset: boolean, before?: string) => {
    const q = new URLSearchParams({ scope });
    if (before) q.set("before", before);
    const r = await api<{ entries: typeof rows }>(`/api/admin/audit?${q}`);
    if (!r.ok) return;
    setRows((old) => (reset ? r.data.entries : [...old, ...r.data.entries]));
    setMore(r.data.entries.length === 100);
  }, [scope]);
  useEffect(() => { load(true); }, [load]);
  return (
    <>
      <h1>Audit log</h1>
      <div className="th-chips" style={{ marginBottom: "1rem" }}>
        {[["admin", "Admin actions & sign-ins"], ["billing", "Billing"], ["all", "Everything"]].map(([id, label]) => (
          <button key={id} className="th-chip" aria-pressed={scope === id} onClick={() => setScope(id!)}>{label}</button>
        ))}
      </div>
      <div className="th-table-wrap"><table className="th-table">
        <thead><tr><th>When</th><th>Action</th><th>Who</th><th>IP</th><th>Details</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{new Date(r.at).toLocaleString("en-IN")}</td><td><code>{r.action}</code></td><td>{r.actor}</td><td>{r.ip || ""}</td>
          <td className="th-small" style={{ overflowWrap: "anywhere", maxWidth: 360 }}>{r.meta ? JSON.stringify(r.meta) : ""}</td></tr>)}</tbody>
      </table></div>
      {more && rows.length > 0 && <button className="th-btn" style={{ marginTop: "1rem" }} onClick={() => load(false, rows[rows.length - 1]!.at)}>Older entries</button>}
    </>
  );
}

function Security({ me, onChange }: { me: Admin; onChange: (mfa: boolean) => void }) {
  const [setup, setSetup] = useState<{ secret: string; otpauth: string; qr?: string } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const start = async () => { const r = await api<{ secret: string; otpauth: string; qr?: string }>("/api/admin/auth/mfa/setup", { method: "POST" }); if (r.ok) setSetup(r.data); };
  const copyKey = async () => {
    if (!setup) return;
    try { await navigator.clipboard.writeText(setup.secret); toast("Key copied"); } catch { toast("Copy failed — select the key and copy it by hand", "error"); }
  };
  const enable = async () => { const r = await api("/api/admin/auth/mfa/enable", { body: { code } }); if (r.ok) { toast("2FA enabled"); onChange(true); setSetup(null); setCode(""); } else toast(r.data.message || "Wrong code", "error"); };
  const disable = async () => { const r = await api("/api/admin/auth/mfa/disable", { body: { password: pw, code } }); if (r.ok) { toast("2FA disabled"); onChange(false); } else toast(r.data.message || "Failed", "error"); };
  return (
    <>
      <h1>Security</h1>
      <section className="th-panel" style={{ maxWidth: 620, display: "grid", gap: "0.75rem" }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Two-factor authentication</h2>
        {me.mfa ? (
          <>
            <p className="th-muted">2FA is on. To turn it off, confirm your password and a current code.</p>
            <input className="th-input" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <input className="th-input th-otp" placeholder="123456" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <button className="th-btn th-btn-danger" onClick={disable}>Turn off 2FA</button>
          </>
        ) : setup ? (
          <>
            <p>Scan this QR code with Google Authenticator, Microsoft Authenticator, Authy or 1Password, then type the 6-digit code it shows.</p>
            {setup.qr && (
              // eslint-disable-next-line @next/next/no-img-element -- a generated data: image, nothing to optimise
              <img src={setup.qr} alt="QR code for your authenticator app" width={240} height={240} style={{ background: "#fff", padding: 8, borderRadius: 8, justifySelf: "start" }} />
            )}
            <details>
              <summary>Can&apos;t scan? Enter the key by hand</summary>
              <p className="th-muted" style={{ marginTop: "0.5rem" }}>
                Choose “Enter a setup key”, type of key <strong>Time based</strong>. The key uses only the letters A–Z and the digits 2–7:
                there is <strong>no 0, 1, 8 or 9</strong> — an O is always the letter O, an I is always the letter I. Spaces don&apos;t matter.
              </p>
              <code style={{ display: "block", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: "1.15rem", letterSpacing: "0.08em", overflowWrap: "anywhere", margin: "0.5rem 0" }}>
                {setup.secret.match(/.{1,4}/g)?.join(" ")}
              </code>
              <button type="button" className="th-btn th-btn-sm" onClick={copyKey}>Copy key</button>
            </details>
            <input className="th-input th-otp" placeholder="123456" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <button className="th-btn th-btn-primary" onClick={enable}>Verify and enable</button>
          </>
        ) : (
          <button className="th-btn th-btn-primary" onClick={start}>Set up 2FA</button>
        )}
      </section>
    </>
  );
}
