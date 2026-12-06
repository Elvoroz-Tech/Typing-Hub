"use client";

import { useState } from "react";
import { ShieldCheck, UserPlus, KeyRound, Copy, ScrollText, Sparkles, School } from "lucide-react";
import { features } from "@/config/site";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";
import { AiTab } from "../AdminExtras";
import { PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, ErrorNote, Loading, fmtDate, fmtDateTime, Badge, StateBadge, adminCall, type Column } from "../ui";

import type { AdminMe, AdminSection } from "../types";
export type { AdminMe } from "../types";

// ── Security (2FA) ──────────────────────────────────────────────────────────────────────────────────────
export function SecurityPage({ me, onChange }: { me: AdminMe; onChange: (mfa: boolean) => void }) {
  const [setup, setSetup] = useState<{ secret: string; otpauth: string; qr?: string } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const start = async () => {
    const r = await api<{ secret: string; otpauth: string; qr?: string }>("/api/admin/auth/mfa/setup", { method: "POST" });
    if (r.ok) setSetup(r.data);
    else toast(r.data.message || "Failed", "error");
  };
  const copyKey = async () => {
    if (!setup) return;
    try { await navigator.clipboard.writeText(setup.secret); toast("Key copied"); } catch { toast("Copy failed — select the key and copy it by hand", "error"); }
  };
  const enable = async () => {
    const r = await api("/api/admin/auth/mfa/enable", { body: { code } });
    if (r.ok) { toast("2FA enabled"); onChange(true); setSetup(null); setCode(""); } else toast(r.data.message || "Wrong code", "error");
  };
  const disable = async () => {
    const r = await api("/api/admin/auth/mfa/disable", { body: { password: pw, code } });
    if (r.ok) { toast("2FA disabled"); onChange(false); setPw(""); setCode(""); } else toast(r.data.message || "Failed", "error");
  };
  return (
    <>
      <PageHeader title="Security" sub="Two-factor authentication protects every admin account. It is required to use the panel." />
      <div className="tya-grid-2">
        <section className="tya-card tya-stack">
          <h2 className="tya-card-title"><ShieldCheck size={18} /> Two-factor authentication {me.mfa ? <Badge tone="green">on</Badge> : <Badge tone="red">off</Badge>}</h2>
          {me.mfa ? (
            <>
              <p className="tya-muted">To move 2FA to a new phone, turn it off (password + current code), then set it up again. Every admin gets an email when 2FA is turned off.</p>
              <label className="tya-field">Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
              <label className="tya-field">Current code<input inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
              <button className="th-btn th-btn-danger" disabled={!pw || code.length !== 6} onClick={disable}>Turn off 2FA</button>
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
                <p className="tya-muted tya-small" style={{ marginTop: "0.5rem" }}>
                  Choose “Enter a setup key”, type of key <strong>Time based</strong>. The key uses only A–Z and 2–7: there is <strong>no 0, 1, 8 or 9</strong> — an O is always the letter O, an I the letter I. Spaces don&apos;t matter.
                </p>
                <code className="tya-mono" style={{ display: "block", fontSize: "1.1rem", letterSpacing: "0.08em", overflowWrap: "anywhere", margin: "0.5rem 0" }}>{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
                <button type="button" className="th-btn th-btn-sm" onClick={copyKey}><Copy size={14} /> Copy key</button>
              </details>
              <label className="tya-field">Code from the app<input inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
              <button className="th-btn th-btn-primary" disabled={code.length !== 6} onClick={enable}>Verify and enable</button>
            </>
          ) : (
            <button className="th-btn th-btn-primary" onClick={start}><KeyRound size={16} /> Set up 2FA</button>
          )}
        </section>
        <section className="tya-card tya-stack">
          <h2 className="tya-card-title">How the panel is protected</h2>
          <ul className="tya-small" style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.35rem" }}>
            <li>2FA is required before anything works; each code works once.</li>
            <li>Money and access actions (prices, codes, free access, refunds, cancellations, admins) ask for your code — then not again for 5 minutes in this browser.</li>
            <li>5 wrong passwords or codes lock the account for 30 minutes.</li>
            <li>Every admin gets an email for admin changes, 2FA off, price changes, refunds and free access.</li>
            <li>Everything is in the Audit log for 180 days.</li>
          </ul>
        </section>
      </div>
    </>
  );
}

// ── Admins ───────────────────────────────────────────────────────────────────────────────────────────
interface AdminRow { id: string; name: string; email: string; mfa: boolean; active: boolean; locked: boolean; lastLogin: string | null; createdAt: string; self: boolean }

export function AdminsPage() {
  const a = useLoad<{ admins: AdminRow[] }>("/api/admin/admins");
  const inv = useLoad<{ invitations: { id: string; email: string; status: string; createdAt: string; expiresAt: string }[] }>("/api/admin/invitations");
  const admins = a.data?.admins || [];
  const invites = inv.data?.invitations || [];
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const load = () => { a.reload(); inv.reload(); };
  const invite = async () => {
    const r = await adminCall<{ link: string }>("/api/admin/invitations", { body: { email } });
    if (r.ok) { setLink(r.data.link); setEmail(""); toast(r.data.message || "Invited"); load(); } else if (r.data.message) toast(r.data.message, "error");
  };
  const setActive = async (a: AdminRow, active: boolean) => {
    const r = await adminCall(`/api/admin/admins/${a.id}`, { method: "PATCH", body: { active } });
    if (r.ok) { toast(r.data.message || "Done"); load(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <>
      <PageHeader title="Admins" sub="Every admin has full rights. Each must turn on 2FA before the panel works for them." />
      <ErrorNote error={a.error} retry={a.reload} />
      <section className="tya-table-card">
        <div className="tya-table-scroll">
          <table className="tya-table">
            <thead><tr><th>Name</th><th>Email</th><th>2FA</th><th>Status</th><th>Last sign-in</th><th>Added</th><th /></tr></thead>
            <tbody>{admins.map((x) => (
              <tr key={x.id}>
                <td>{x.name}{x.self && <span className="tya-muted"> (you)</span>}</td>
                <td>{x.email}</td>
                <td>{x.mfa ? <Badge tone="green">on</Badge> : <Badge tone="red">off</Badge>}</td>
                <td>{x.active ? (x.locked ? <Badge tone="amber">locked</Badge> : <Badge tone="green">active</Badge>) : <Badge tone="red">deactivated</Badge>}</td>
                <td>{fmtDateTime(x.lastLogin)}</td>
                <td>{fmtDate(x.createdAt)}</td>
                <td className="tya-right">{!x.self && (x.active
                  ? <button className="th-btn th-btn-sm th-btn-danger" onClick={() => setActive(x, false)}>Deactivate</button>
                  : <button className="th-btn th-btn-sm" onClick={() => setActive(x, true)}>Reactivate</button>)}</td>
              </tr>
            ))}</tbody>
          </table>
          {a.loading && !a.data && <Loading />}
          {!a.loading && !a.error && admins.length === 0 && <div className="tya-empty">No admins found.</div>}
        </div>
      </section>
      <div className="tya-grid-2">
        <section className="tya-card tya-stack">
          <h2 className="tya-card-title"><UserPlus size={18} /> Invite an admin</h2>
          <label className="tya-field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></label>
          <button className="th-btn th-btn-primary" disabled={!email} onClick={invite}>Send invitation</button>
          {link && <p className="tya-note tya-small" style={{ overflowWrap: "anywhere" }}>One-time link (48 h) — share it only with that person: <code>{link}</code></p>}
        </section>
        <section className="tya-card">
          <h2 className="tya-card-title">Invitations</h2>
          <ErrorNote error={inv.error} retry={inv.reload} />
          {invites.length === 0 ? <p className="tya-muted tya-small">No invitations yet.</p> : (
            <table className="tya-table"><tbody>{invites.map((i) => (
              <tr key={i.id}><td>{i.email}</td><td><StateBadge s={i.status} /></td><td className="tya-small">{fmtDate(i.createdAt)}</td>
                <td className="tya-right">{i.status === "pending" && <button className="th-btn th-btn-sm" onClick={async () => { await api(`/api/admin/invitations/${i.id}`, { method: "DELETE" }); load(); }}>Revoke</button>}</td></tr>
            ))}</tbody></table>
          )}
        </section>
      </div>
    </>
  );
}

// ── Audit log ────────────────────────────────────────────────────────────────────────────────────────
interface AuditRow { _id: string; at: string; action: string; actorKind: string; actor: string; ip: string | null; meta: Record<string, unknown> | null }

export function AuditPage() {
  const list = useList<AuditRow>("/api/admin/audit", { scope: "admin", sort: "createdAt", dir: "desc" });
  const cols: Column<AuditRow>[] = [
    { key: "at", label: "When", sort: "createdAt", render: (r) => <span className="tya-nowrap">{fmtDateTime(r.at)}</span> },
    { key: "action", label: "Action", sort: "action", render: (r) => <code className="tya-mono">{r.action}</code> },
    { key: "who", label: "Who", render: (r) => <span className="tya-small">{r.actor}</span> },
    { key: "ip", label: "IP", render: (r) => <span className="tya-mono tya-small">{r.ip || ""}</span> },
    { key: "meta", label: "Details", render: (r) => <span className="tya-small tya-muted" style={{ display: "block", maxWidth: 420, overflowWrap: "anywhere" }}>{r.meta ? JSON.stringify(r.meta) : ""}</span> },
  ];
  return (
    <>
      <PageHeader title="Audit log" sub="Sign-ins, admin actions and billing events — kept for 180 days." />
      <FilterBar list={list} search="Action or IP…">
        <Select label="Area" value={list.params.scope || "admin"} onChange={(v) => list.set({ scope: v })} options={[["admin", "Admin & content"], ["billing", "Billing"], ["all", "Everything"]]} />
        <Select label="Actor" value={list.params.actor || ""} onChange={(v) => list.set({ actor: v })} options={[["", "Anyone"], ["admin", "Admin"], ["user", "Member"], ["anonymous", "Anonymous"], ["system", "System"]]} />
        <DateRange label="Date" list={list} name="date" />
      </FilterBar>
      <DataTable list={list} columns={cols} empty="No entries match." />
    </>
  );
}

// ── AI status ────────────────────────────────────────────────────────────────────────────────────────
export function AiPage() {
  return (
    <>
      <PageHeader title="AI status" sub="Providers, today's budget, cache and per-member limits." />
      <AiTab />
    </>
  );
}

// ── Institutes ───────────────────────────────────────────────────────────────────────────────────────
interface BatchRow { _id: string; name: string; institute?: string; code: string; members: number; assignments: number; active: boolean; createdAt: string }

export function InstitutesPage() {
  const list = useList<BatchRow>("/api/admin/institutes", { sort: "createdAt", dir: "desc" });
  const cols: Column<BatchRow>[] = [
    { key: "name", label: "Batch", sort: "name", render: (r) => r.name },
    { key: "inst", label: "Institute", sort: "institute", render: (r) => r.institute || "—" },
    { key: "code", label: "Code", render: (r) => <code className="tya-mono">{r.code}</code> },
    { key: "m", label: "Students", align: "right", render: (r) => r.members },
    { key: "a", label: "Assignments", align: "right", render: (r) => r.assignments },
    { key: "act", label: "Status", render: (r) => <StateBadge s={r.active ? "active" : "disabled"} /> },
    { key: "c", label: "Created", sort: "createdAt", render: (r) => fmtDate(r.createdAt) },
  ];
  return (
    <>
      <PageHeader title="Institutes" sub="Coaching institute batches." />
      <FilterBar list={list} search="Batch, institute or code…">
        <Select label="Status" value={list.params.active || ""} onChange={(v) => list.set({ active: v })} options={[["", "All"], ["yes", "Active"], ["no", "Inactive"]]} />
      </FilterBar>
      <DataTable list={list} columns={cols} />
    </>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  { id: "admins", label: "Admins", group: "People", order: 30, icon: UserPlus, description: "Admin accounts, invitations, deactivate / reactivate.", keywords: ["invite", "team"], render: () => <AdminsPage /> },
  { id: "ai", label: "AI status", group: "Content", order: 40, icon: Sparkles, description: "AI providers, budget, cache and limits.", keywords: ["openai", "claude"], render: () => <AiPage /> },
  { id: "institutes", label: "Institutes", group: "Content", order: 50, icon: School, description: "Coaching-institute batches.", when: () => features.institutes, render: () => <InstitutesPage /> },
  { id: "audit", label: "Audit log", group: "Inbox & security", order: 20, icon: ScrollText, description: "Every sign-in, failed code and admin action.", keywords: ["log", "history"], render: () => <AuditPage /> },
  { id: "security", label: "Security", group: "Inbox & security", order: 30, icon: ShieldCheck, description: "Your two-factor authentication.", keywords: ["2fa", "mfa", "password"], render: (c) => <SecurityPage me={c.me} onChange={(m) => c.setMe({ ...c.me, mfa: m })} /> },
];
