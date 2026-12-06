"use client";

import { useEffect, useState } from "react";
import { Gift, Ban, CheckCircle2, RefreshCw, XCircle, Users } from "lucide-react";
import { features } from "@/config/site";
import type { AdminSection } from "../types";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";
import {
  PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, ErrorNote, Loading, Drawer, Modal, Badge, StateBadge, Person,
  fmtDate, fmtDateTime, fmtMoney, fmtNum, adminCall, type Column,
} from "../ui";

interface AddonLite { key: string; name: string; active: boolean }
let addonCache: AddonLite[] | null = null;
let addonError = "";
async function loadAddons(): Promise<AddonLite[]> {
  if (addonCache) return addonCache;
  const r = await api<{ items: AddonLite[] }>("/api/admin/addons");
  if (!r.ok) { addonError = `${r.data.message || "Couldn't load add-ons"} (HTTP ${r.status})`; return []; }
  addonError = "";
  addonCache = r.data.items;
  return addonCache;
}

// ── Give free access (one member, selected members, or a list of emails) ────────────────────────────────
export function GrantModal({ userIds = [], label, onClose, onDone }: { userIds?: string[]; label?: string; onClose: () => void; onDone?: () => void }) {
  const [addons, setAddons] = useState<AddonLite[]>([]);
  const [kind, setKind] = useState<"pro" | "addon">("pro");
  const [addonKey, setAddonKey] = useState("");
  const [days, setDays] = useState("30");
  const [custom, setCustom] = useState("60");
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  useEffect(() => { loadAddons().then((a) => { setAddons(a); setAddonKey(a[0]?.key || ""); setLoadErr(addonError); }); }, []);
  const emailList = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
  const count = userIds.length + emailList.length;
  const nDays = days === "custom" ? Number(custom) || 0 : Number(days);
  const submit = async () => {
    setBusy(true);
    const r = await adminCall<{ missingEmails: string[] }>("/api/admin/grants", { body: { kind, addonKey: kind === "addon" ? addonKey : undefined, days: nDays, userIds, emails: emailList, note } });
    setBusy(false);
    if (r.ok) { toast(r.data.message || "Done", r.data.missingEmails?.length ? "warning" : "success"); onDone?.(); onClose(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <Modal title={<><Gift size={18} /> Give free access</>} onClose={onClose}>
      {label && <p className="tya-note tya-small">{label}</p>}
      {kind === "addon" && <ErrorNote error={loadErr} />}
      <div className="tya-form">
        <div className="tya-form-row">
          <label className="tya-field">What<select value={kind} onChange={(e) => setKind(e.target.value as "pro" | "addon")}><option value="pro">Pro (no ads, everything)</option><option value="addon">An add-on</option></select></label>
          {kind === "addon" && (
            <label className="tya-field">Add-on<select value={addonKey} onChange={(e) => setAddonKey(e.target.value)}>{addons.map((a) => <option key={a.key} value={a.key}>{a.name}{a.active ? "" : " (not on sale)"}</option>)}</select></label>
          )}
        </div>
        <div className="tya-form-row">
          <label className="tya-field">For how long<select value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="180">6 months</option><option value="365">1 year</option><option value="0">Lifetime</option><option value="custom">Custom…</option>
          </select></label>
          {days === "custom" && <label className="tya-field">Days<input type="number" min={1} max={3650} value={custom} onChange={(e) => setCustom(e.target.value)} /></label>}
        </div>
        {userIds.length === 0 && (
          <label className="tya-field">Member emails (one per line, or separated by commas)<textarea value={emails} onChange={(e) => setEmails(e.target.value)} placeholder={"ram@example.com\nsita@example.com"} /></label>
        )}
        <label className="tya-field">Note (why — shown in the ledger)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Contest winner, institute partner, apology for downtime" /></label>
        <p className="tya-small tya-muted">If the member already has the same thing, the new period starts when the current one ends. All admins get an email.</p>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}>
          <button className="th-btn" onClick={onClose}>Cancel</button>
          <button className="th-btn th-btn-primary" disabled={busy || count === 0 || (kind === "addon" && !addonKey) || (days === "custom" && !nDays)} onClick={submit}>
            {busy ? "Giving…" : `Give to ${count} member${count === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Members ──────────────────────────────────────────────────────────────────────────────────────────
interface UserRow {
  _id: string; name: string; email: string; emailVerified: boolean; isBlocked: boolean; level: number; bestWPM: number; totalTests: number;
  lastLogin?: string; createdAt: string; subscription?: { plan?: string; status?: string; interval?: string; currentPeriodEnd?: string };
}

export function UsersPage() {
  const list = useList<UserRow>("/api/admin/users", { sort: "createdAt", dir: "desc" });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [grant, setGrant] = useState<string[] | null>(null);
  const bulk = async (action: "block" | "unblock") => {
    if (!(await confirmBox(`${action === "block" ? "Block" : "Unblock"} ${selected.size} member(s)?`, action === "block" ? "They are signed out everywhere at once." : "They can sign in again.", action === "block" ? "Block" : "Unblock", action === "block"))) return;
    const r = await adminCall("/api/admin/users/batch", { body: { ids: [...selected], action } });
    if (r.ok) { toast(r.data.message || "Done"); setSelected(new Set()); list.reload(); } else if (r.data.message) toast(r.data.message, "error");
  };
  const cols: Column<UserRow>[] = [
    { key: "name", label: "Member", sort: "name", render: (u) => <Person name={u.name} sub={u.email} /> },
    { key: "plan", label: "Plan", render: (u) => (u.subscription?.plan === "pro" && ["active", "trialing", "past_due"].includes(u.subscription.status || "") ? <Badge tone="blue">Pro {u.subscription.interval || ""}</Badge> : <span className="tya-muted tya-small">Free</span>) },
    { key: "status", label: "Status", render: (u) => (u.isBlocked ? <Badge tone="red">blocked</Badge> : u.emailVerified ? <Badge tone="green">verified</Badge> : <Badge tone="amber">unverified</Badge>) },
    { key: "level", label: "Level", sort: "level", align: "right", render: (u) => u.level },
    { key: "wpm", label: "Best WPM", sort: "bestWPM", align: "right", render: (u) => u.bestWPM },
    { key: "tests", label: "Tests", sort: "totalTests", align: "right", render: (u) => fmtNum(u.totalTests) },
    { key: "last", label: "Last sign-in", sort: "lastLogin", render: (u) => <span className="tya-small">{fmtDate(u.lastLogin)}</span> },
    { key: "joined", label: "Joined", sort: "createdAt", render: (u) => <span className="tya-small">{fmtDate(u.createdAt)}</span> },
  ];
  return (
    <>
      <PageHeader title="Members" sub="Click a member for everything about them: plan, free access, payments, codes." actions={<button className="th-btn th-btn-primary th-btn-sm" onClick={() => setGrant([])}><Gift size={15} /> Give free access</button>} />
      <FilterBar list={list} search="Name or email…">
        <Select label="Status" value={list.params.status || ""} onChange={(v) => list.set({ status: v })} options={[["", "All"], ["active", "Not blocked"], ["blocked", "Blocked"], ["unverified", "Email not verified"]]} />
        <Select label="Plan" value={list.params.plan || ""} onChange={(v) => list.set({ plan: v })} options={[["", "Any"], ["any_paid", "Pro (any)"], ["pro_sub", "Pro subscription"], ["granted", "Pro given free"], ["free", "Free"]]} />
        <label className="tya-field">Min WPM<input type="number" min={0} style={{ width: 90 }} value={list.params.minWpm || ""} onChange={(e) => list.set({ minWpm: e.target.value })} /></label>
        <DateRange label="Joined" list={list} name="joined" />
        <DateRange label="Last sign-in" list={list} name="lastLogin" />
      </FilterBar>
      <DataTable
        list={list}
        columns={cols}
        selectable
        selected={selected}
        onSelect={setSelected}
        onRow={(u) => setOpen(u._id)}
        bulk={<>
          <button className="th-btn th-btn-sm" onClick={() => setGrant([...selected])}><Gift size={14} /> Give access</button>
          <button className="th-btn th-btn-sm" onClick={() => bulk("unblock")}><CheckCircle2 size={14} /> Unblock</button>
          <button className="th-btn th-btn-sm th-btn-danger" onClick={() => bulk("block")}><Ban size={14} /> Block</button>
        </>}
        empty={list.activeFilters ? "No members match these filters." : "No members yet. Members appear here once they sign up on this site — staging has its own database, so live members are not here."}
      />
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {grant && <GrantModal userIds={grant} label={grant.length ? `${grant.length} selected member(s)` : undefined} onClose={() => setGrant(null)} onDone={() => { setSelected(new Set()); list.reload(); }} />}
    </>
  );
}

interface UserDetail {
  user: UserRow & { xp: number; bestAccuracy: number; totalTime: number; google: boolean; subscription?: Record<string, string | boolean | null> };
  perks: { pro: boolean; proUntil: string | null; adFree: boolean; aiBoost: boolean; premiumMocks: boolean };
  tests30: number;
  grants: { _id: string; kind: string; addonKey?: string; startsAt: string; endsAt?: string | null; source: string; note?: string; revokedAt?: string | null }[];
  payments: { _id: string; type: string; status: string; amount: number; amountRefunded: number; currency: string; paidAt?: string; createdAt: string; addonKey?: string }[];
  codes: { _id: string; code: string; kind: string; status: string; createdAt: string }[];
}

export function UserDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged?: () => void }) {
  const { data: d, error, reload: load } = useLoad<UserDetail>(`/api/admin/users/${id}`);
  const [grant, setGrant] = useState(false);
  const changed = () => { load(); onChanged?.(); };
  if (!d) return <Drawer title="Member" onClose={onClose}>{error ? <ErrorNote error={error} retry={load} /> : <Loading />}</Drawer>;
  const u = d.user;
  const sub = u.subscription || {};
  const block = async () => {
    if (!(await confirmBox(u.isBlocked ? "Unblock this member?" : "Block this member?", u.isBlocked ? "They can sign in again." : "They are signed out everywhere at once.", u.isBlocked ? "Unblock" : "Block", !u.isBlocked))) return;
    const r = await api(`/api/admin/users/${id}`, { method: "PATCH", body: { blocked: !u.isBlocked } });
    if (r.ok) { toast(r.data.message || "Done"); changed(); }
  };
  const subAction = async (action: "sync" | "cancel_end" | "cancel_now") => {
    if (action !== "sync" && !(await confirmBox(action === "cancel_now" ? "Cancel Pro now?" : "Cancel at period end?", action === "cancel_now" ? "The member loses Pro immediately. Refunds are separate (Payments)." : "The member keeps Pro until the paid period ends.", "Yes, cancel", true))) return;
    const r = await adminCall(`/api/admin/subscribers/${id}`, { body: { action } });
    if (r.ok) { toast(r.data.message || "Done"); changed(); } else if (r.data.message) toast(r.data.message, "error");
  };
  const revoke = async (gid: string) => {
    if (!(await confirmBox("Take this access back?", "The member loses it now.", "Revoke", true))) return;
    const r = await adminCall(`/api/admin/grants/${gid}`, { method: "DELETE", body: {} });
    if (r.ok) { toast("Revoked"); changed(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <Drawer title={u.name} onClose={onClose} wide>
      <div className="tya-row">
        {u.isBlocked ? <Badge tone="red">blocked</Badge> : <Badge tone="green">active</Badge>}
        {u.emailVerified ? <Badge tone="green">email verified</Badge> : <Badge tone="amber">email not verified</Badge>}
        {u.google && <Badge>Google sign-in</Badge>}
        {d.perks.pro && <Badge tone="blue">Pro{d.perks.proUntil ? ` until ${fmtDate(d.perks.proUntil)}` : ""}</Badge>}
        {d.perks.aiBoost && <Badge tone="blue">AI boost</Badge>}
        {d.perks.premiumMocks && <Badge tone="blue">Mock pack</Badge>}
        {d.perks.adFree && !d.perks.pro && <Badge tone="blue">Ad-free</Badge>}
      </div>
      <div className="tya-row">
        <button className="th-btn th-btn-sm th-btn-primary" onClick={() => setGrant(true)}><Gift size={14} /> Give free access</button>
        <button className={`th-btn th-btn-sm ${u.isBlocked ? "" : "th-btn-danger"}`} onClick={block}>{u.isBlocked ? <><CheckCircle2 size={14} /> Unblock</> : <><Ban size={14} /> Block</>}</button>
        <a className="th-btn th-btn-sm th-btn-ghost" href={`mailto:${u.email}`}>Email</a>
      </div>
      <section className="tya-card tya-card-flat">
        <dl className="tya-dl">
          <dt>Email</dt><dd>{u.email}</dd>
          <dt>Joined</dt><dd>{fmtDateTime(u.createdAt)}</dd>
          <dt>Last sign-in</dt><dd>{fmtDateTime(u.lastLogin)}</dd>
          <dt>Level / XP</dt><dd>{u.level} / {fmtNum(u.xp)}</dd>
          <dt>Best</dt><dd>{u.bestWPM} WPM · {u.bestAccuracy}% accuracy</dd>
          <dt>Tests</dt><dd>{fmtNum(u.totalTests)} total · {d.tests30} in 30 days</dd>
        </dl>
      </section>
      <section className="tya-card tya-card-flat tya-stack">
        <h3 className="tya-card-title">Subscription</h3>
        {sub.provider ? (
          <>
            <dl className="tya-dl">
              <dt>Status</dt><dd><StateBadge s={String(sub.status || "none")} />{sub.cancelAtPeriodEnd ? <> <Badge tone="amber">cancels at period end</Badge></> : null}</dd>
              <dt>Plan</dt><dd>{String(sub.plan)} {sub.interval ? `(${sub.interval})` : ""} {sub.currency ? String(sub.currency).toUpperCase() : ""}</dd>
              <dt>Paid until</dt><dd>{fmtDate(sub.currentPeriodEnd as string)}</dd>
              <dt>Razorpay id</dt><dd className="tya-mono">{String(sub.razorpaySubscriptionId || "—")}</dd>
            </dl>
            {sub.provider === "razorpay" && sub.razorpaySubscriptionId && (
              <div className="tya-row">
                <button className="th-btn th-btn-sm" onClick={() => subAction("sync")}><RefreshCw size={14} /> Sync with Razorpay</button>
                {!sub.cancelAtPeriodEnd && ["active", "trialing", "past_due"].includes(String(sub.status)) && <button className="th-btn th-btn-sm" onClick={() => subAction("cancel_end")}>Cancel at period end</button>}
                {["active", "trialing", "past_due", "incomplete"].includes(String(sub.status)) && <button className="th-btn th-btn-sm th-btn-danger" onClick={() => subAction("cancel_now")}><XCircle size={14} /> Cancel now</button>}
              </div>
            )}
          </>
        ) : <p className="tya-muted tya-small">Never subscribed.</p>}
      </section>
      <section className="tya-card tya-card-flat">
        <h3 className="tya-card-title">Free access ({d.grants.length})</h3>
        {d.grants.length === 0 ? <p className="tya-muted tya-small">None.</p> : (
          <table className="tya-table"><tbody>{d.grants.map((g) => {
            const st = g.revokedAt ? "revoked" : new Date(g.startsAt) > new Date() ? "scheduled" : g.endsAt && new Date(g.endsAt) <= new Date() ? "expired" : "active";
            return (
              <tr key={g._id}>
                <td>{g.kind === "pro" ? "Pro" : g.addonKey}<div className="tya-small tya-muted">{g.source}{g.note ? ` · ${g.note}` : ""}</div></td>
                <td className="tya-small">{fmtDate(g.startsAt)} → {g.endsAt ? fmtDate(g.endsAt) : "lifetime"}</td>
                <td><StateBadge s={st} /></td>
                <td className="tya-right">{(st === "active" || st === "scheduled") && <button className="th-btn th-btn-sm" onClick={() => revoke(g._id)}>Revoke</button>}</td>
              </tr>
            );
          })}</tbody></table>
        )}
      </section>
      <section className="tya-card tya-card-flat">
        <h3 className="tya-card-title">Payments ({d.payments.length})</h3>
        {d.payments.length === 0 ? <p className="tya-muted tya-small">None.</p> : (
          <table className="tya-table"><tbody>{d.payments.map((p) => (
            <tr key={p._id}>
              <td>{p.type === "addon" ? `Add-on: ${p.addonKey}` : "Subscription"}</td>
              <td className="tya-right">{fmtMoney(p.amount, p.currency)}{p.amountRefunded ? <div className="tya-small tya-muted">refunded {fmtMoney(p.amountRefunded, p.currency)}</div> : null}</td>
              <td><StateBadge s={p.status} /></td>
              <td className="tya-small tya-right">{fmtDate(p.paidAt || p.createdAt)}</td>
            </tr>
          ))}</tbody></table>
        )}
        <p className="tya-small tya-muted">Refunds: Payments page → click the payment.</p>
      </section>
      <section className="tya-card tya-card-flat">
        <h3 className="tya-card-title">Codes used ({d.codes.length})</h3>
        {d.codes.length === 0 ? <p className="tya-muted tya-small">None.</p> : (
          <table className="tya-table"><tbody>{d.codes.map((c) => <tr key={c._id}><td className="tya-mono">{c.code}</td><td>{c.kind}</td><td><StateBadge s={c.status} /></td><td className="tya-small tya-right">{fmtDate(c.createdAt)}</td></tr>)}</tbody></table>
        )}
      </section>
      {grant && <GrantModal userIds={[id]} label={`${u.name} <${u.email}>`} onClose={() => setGrant(false)} onDone={changed} />}
    </Drawer>
  );
}

// ── Grants ledger ────────────────────────────────────────────────────────────────────────────────────
interface GrantRow { _id: string; user: string; userEmail: string; userName: string; kind: string; addonKey?: string; startsAt: string; endsAt?: string | null; source: string; note?: string; batchId?: string; state: string; createdAt: string }

export function GrantsPage() {
  const list = useList<GrantRow>("/api/admin/grants", { sort: "createdAt", dir: "desc" });
  const [addons, setAddons] = useState<AddonLite[]>([]);
  const [give, setGive] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { loadAddons().then(setAddons); }, []);
  const revoke = async (g: GrantRow) => {
    if (!(await confirmBox("Take this access back?", `${g.userEmail} loses it now.`, "Revoke", true))) return;
    const r = await adminCall(`/api/admin/grants/${g._id}`, { method: "DELETE", body: {} });
    if (r.ok) { toast("Revoked"); list.reload(); } else if (r.data.message) toast(r.data.message, "error");
  };
  const cols: Column<GrantRow>[] = [
    { key: "user", label: "Member", render: (g) => <button className="th-btn-link" onClick={(e) => { e.stopPropagation(); setOpen(g.user); }} style={{ background: "none", border: 0, padding: 0, color: "var(--th-indigo)", cursor: "pointer", textAlign: "left" }}><strong>{g.userName || "—"}</strong><div className="tya-small">{g.userEmail}</div></button> },
    { key: "what", label: "What", render: (g) => (g.kind === "pro" ? <Badge tone="blue">Pro</Badge> : <Badge>{addons.find((a) => a.key === g.addonKey)?.name || g.addonKey}</Badge>) },
    { key: "src", label: "How", render: (g) => <span className="tya-small">{g.source}{g.note ? <div className="tya-muted">{g.note}</div> : null}</span> },
    { key: "start", label: "From", sort: "startsAt", render: (g) => <span className="tya-small">{fmtDate(g.startsAt)}</span> },
    { key: "end", label: "Until", sort: "endsAt", render: (g) => <span className="tya-small">{g.endsAt ? fmtDate(g.endsAt) : "lifetime"}</span> },
    { key: "state", label: "State", render: (g) => <StateBadge s={g.state} /> },
    { key: "act", label: "", align: "right", render: (g) => (g.state === "active" || g.state === "scheduled" ? <button className="th-btn th-btn-sm" onClick={(e) => { e.stopPropagation(); revoke(g); }}>Revoke</button> : null) },
  ];
  return (
    <>
      <PageHeader title="Free access" sub="Every Pro or add-on given by an admin, a gift code or a purchase." actions={<button className="th-btn th-btn-primary th-btn-sm" onClick={() => setGive(true)}><Gift size={15} /> Give free access</button>} />
      <FilterBar list={list} search="Member, note or batch…">
        <Select label="What" value={list.params.kind || ""} onChange={(v) => list.set({ kind: v, addon: "" })} options={[["", "Anything"], ["pro", "Pro"], ["addon", "Add-on"]]} />
        {list.params.kind === "addon" && <Select label="Add-on" value={list.params.addon || ""} onChange={(v) => list.set({ addon: v })} options={[["", "Any"], ...addons.map((a) => [a.key, a.name] as [string, string])]} />}
        <Select label="How" value={list.params.source || ""} onChange={(v) => list.set({ source: v })} options={[["", "Any"], ["admin", "Given by admin"], ["gift", "Gift code"], ["purchase", "Purchased"]]} />
        <Select label="State" value={list.params.state || ""} onChange={(v) => list.set({ state: v })} options={[["", "Any"], ["active", "Active"], ["scheduled", "Starts later"], ["expired", "Expired"], ["revoked", "Revoked"]]} />
        <DateRange label="Created" list={list} name="created" />
      </FilterBar>
      <DataTable list={list} columns={cols} empty="No free access given yet." />
      {give && <GrantModal onClose={() => setGive(false)} onDone={list.reload} />}
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  { id: "users", label: "Members", group: "People", order: 10, icon: Users, description: "Every member: filters, block / unblock, free access, subscription.", keywords: ["users", "accounts", "block"], render: () => <UsersPage /> },
  { id: "grants", label: "Free access", group: "People", order: 20, icon: Gift, description: "Pro or add-ons given by admins, gift codes and purchases.", keywords: ["grant", "gift"], when: () => features.paidPlans, render: () => <GrantsPage /> },
];
