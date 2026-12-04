"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Download, Ticket, Copy, Undo2, Wand2, CheckCircle2, AlertTriangle, XCircle, MinusCircle } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast, confirmBox, alertBox } from "@/lib/client/alerts";
import { usdFromInr, yearlySaving } from "@/lib/shared/pricing";
import {
  PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, ErrorNote, Loading, Drawer, Modal, Badge, StateBadge, Kpi,
  fmtDate, fmtDateTime, fmtMoney, fmtNum, adminCall, type Column,
} from "../ui";
import { UserDrawer } from "./people";

// ════════════════════════════════════════ Subscriptions ════════════════════════════════════════
export function SubscriptionsPage() {
  const [tab, setTab] = useState<"pricing" | "addons" | "subscribers">("pricing");
  return (
    <>
      <PageHeader title="Subscriptions" sub="Pro prices, add-ons and everyone who subscribes." />
      <div className="tya-tabs" role="tablist">
        {([["pricing", "Plans & prices"], ["addons", "Add-ons"], ["subscribers", "Subscribers"]] as const).map(([id, l]) => (
          <button key={id} role="tab" className="tya-tab" aria-selected={tab === id} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      {tab === "pricing" && <><StoreSetupCard /><PricingPanel /></>}
      {tab === "addons" && <AddonsPanel />}
      {tab === "subscribers" && <SubscribersPanel />}
    </>
  );
}

interface StoreData {
  ready: boolean; todo: string[]; premiumPassages: number; premiumNeeded: number; razorpayKeys: boolean; webhookSecret: boolean;
  plans: { interval: string; inrPlan: string | null; usdPlan: string | null }[];
  addons: { key: string; name: string; active: boolean }[];
  codes: { code: string; kind: string; active: boolean; exists: boolean; redeemed: number }[];
}
interface SetupStep { step: string; result: "done" | "skipped" | "warning" | "failed"; detail: string }

/** v2.9.0: one place that says whether the shop is ready, and creates whatever is missing (safe to repeat). */
function StoreSetupCard() {
  const { data: d, error, reload } = useLoad<StoreData>("/api/admin/store");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<SetupStep[] | null>(null);
  if (!d) return error ? <ErrorNote error={error} retry={reload} /> : null;
  const run = async () => {
    if (!(await confirmBox(
      "Run store set-up?",
      "Adds only what is missing: premium exam passages, default add-ons, Razorpay plans at the current prices, and the starter codes LAUNCH20 / TRY7 / YEARLY15 (paused). Nothing is deleted and no price changes. Safe to run again.",
      "Run set-up",
    ))) return;
    setBusy(true);
    const r = await adminCall<{ steps: SetupStep[] }>("/api/admin/store", { method: "POST", body: {} });
    setBusy(false);
    if (r.ok) {
      setSteps(r.data.steps);
      toast(r.data.message || "Done", r.data.steps.some((s) => s.result === "failed") ? "error" : "success");
      reload();
    } else if (r.data.message) toast(r.data.message, "error");
  };
  const icon = { done: <CheckCircle2 size={16} color="var(--th-green, #16a34a)" />, skipped: <MinusCircle size={16} color="#94a3b8" />, warning: <AlertTriangle size={16} color="#d97706" />, failed: <XCircle size={16} color="#dc2626" /> };
  const plansOk = d.plans.filter((p) => p.inrPlan).length;
  const codesMade = d.codes.filter((c) => c.exists).length;
  return (
    <section className="tya-card" style={{ marginBottom: "1rem" }}>
      <div className="tya-row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <h2 className="tya-card-title" style={{ marginBottom: 4 }}>Store set-up {d.ready ? <Badge tone="green">ready to sell</Badge> : <Badge tone="amber">needs set-up</Badge>}</h2>
          <p className="tya-small tya-muted" style={{ margin: 0 }}>Everything the paid side needs, in one place. Same as <span className="tya-mono">node scripts/ops/store.mjs setup</span> on the server.</p>
        </div>
        <button className="th-btn th-btn-primary" disabled={busy} onClick={run}><Wand2 size={16} aria-hidden="true" /> {busy ? "Setting up…" : "Run set-up"}</button>
      </div>
      <div className="tya-row" style={{ gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
        <Badge tone={d.razorpayKeys ? "green" : "red"}>Razorpay keys {d.razorpayKeys ? "set" : "missing"}</Badge>
        <Badge tone={plansOk === d.plans.length ? "green" : "amber"}>INR plans {plansOk}/{d.plans.length}</Badge>
        <Badge tone={d.plans.every((p) => p.usdPlan) ? "green" : "amber"}>USD plans {d.plans.filter((p) => p.usdPlan).length}/{d.plans.length}</Badge>
        <Badge tone={d.premiumPassages >= d.premiumNeeded ? "green" : "amber"}>Premium passages {d.premiumPassages}/{d.premiumNeeded}+</Badge>
        <Badge tone="blue">Add-ons on sale {d.addons.filter((a) => a.active).length}/{d.addons.length}</Badge>
        <Badge tone={codesMade === d.codes.length ? "green" : "amber"}>Starter codes {codesMade}/{d.codes.length}{d.codes.some((c) => c.exists && !c.active) ? " (paused)" : ""}</Badge>
        <Badge tone={d.webhookSecret ? "green" : undefined}>Webhook {d.webhookSecret ? "set" : "after go-live"}</Badge>
      </div>
      {d.todo.length > 0 && (
        <ul className="tya-small" style={{ margin: "0.75rem 0 0", paddingLeft: "1.1rem", color: "var(--th-muted, #64748b)" }}>
          {d.todo.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
      {steps && (
        <table className="tya-table" style={{ marginTop: "0.75rem" }}><tbody>
          {steps.map((s) => <tr key={s.step}><td style={{ width: 24 }}>{icon[s.result]}</td><td style={{ whiteSpace: "nowrap" }}><b>{s.step}</b></td><td className="tya-small">{s.detail}</td></tr>)}
        </tbody></table>
      )}
    </section>
  );
}

interface PricingData {
  usdRate: number; features: string[]; updatedAt: string | null; paidPlansOn: boolean; provider: string; razorpayReady: boolean; webhookReady: boolean;
  plans: { interval: "monthly" | "yearly"; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null; usdError?: string | null }[];
  history: { at: string; interval: string; inr: number; usd: number }[];
}

function PricingPanel() {
  const { data: d, error, reload: load } = useLoad<PricingData>("/api/admin/pricing");
  const [monthly, setMonthly] = useState(0);
  const [yearly, setYearly] = useState(0);
  const [rate, setRate] = useState(95);
  const [feat, setFeat] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!d) return;
    setMonthly(d.plans.find((p) => p.interval === "monthly")?.inr || 0);
    setYearly(d.plans.find((p) => p.interval === "yearly")?.inr || 0);
    setRate(d.usdRate);
    setFeat(d.features.join("\n"));
  }, [d]);
  if (!d) return error ? <ErrorNote error={error} retry={load} /> : <Loading label="Loading prices…" />;
  const features = feat.split("\n").map((f) => f.trim()).filter(Boolean);
  const saving = yearlySaving(monthly, yearly);
  const save = async () => {
    if (!(await confirmBox("Save prices?", `Monthly ₹${monthly} ($${usdFromInr(monthly, rate)}), yearly ₹${yearly} ($${usdFromInr(yearly, rate)}). Changed prices create new Razorpay plans; current subscribers keep their price.`, "Save"))) return;
    setBusy(true);
    const r = await adminCall<{ warnings: string[] }>("/api/admin/pricing", { method: "PUT", body: { monthlyInr: monthly, yearlyInr: yearly, usdRate: rate, features } });
    setBusy(false);
    if (r.ok) {
      toast(r.data.message || "Saved", r.data.warnings?.length ? "warning" : "success");
      if (r.data.warnings?.length) alertBox("Saved with warnings", r.data.warnings.join("\n"), "warning");
      load();
    } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <>
      {!d.paidPlansOn && <div className="tya-note tya-danger">Paid plans are switched off (NEXT_PUBLIC_ENABLE_PAID_PLANS). Prices can be prepared but nobody can buy.</div>}
      {!d.razorpayReady && <div className="tya-note tya-danger">Razorpay keys are not set on the server — plans can&apos;t be created.</div>}
      {!d.webhookReady && <div className="tya-note tya-small">Razorpay webhook not set yet: Pro and add-ons still switch on by asking Razorpay directly. Add the webhook after Razorpay verifies the live site.</div>}
      <div className="tya-grid-2">
        <section className="tya-card tya-form">
          <h2 className="tya-card-title">Pro prices</h2>
          <p className="tya-small tya-muted">Enter rupees. India pays INR; everyone else pays USD = INR ÷ rate, rounded to whole dollars.</p>
          <div className="tya-form-row">
            <label className="tya-field">Monthly (₹)<input type="number" min={10} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} /><span className="tya-small tya-muted" style={{ textTransform: "none" }}>= ${usdFromInr(monthly, rate)} abroad</span></label>
            <label className="tya-field">Yearly (₹)<input type="number" min={10} value={yearly} onChange={(e) => setYearly(Number(e.target.value))} /><span className="tya-small tya-muted" style={{ textTransform: "none" }}>= ${usdFromInr(yearly, rate)} abroad{saving > 0 ? ` · ${saving}% cheaper` : yearly > monthly * 12 ? " · more than 12 × monthly!" : ""}</span></label>
            <label className="tya-field">Rate (₹ per $1)<input type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
          </div>
          <label className="tya-field">Pro benefits (one per line — only what Pro really gives)<textarea rows={4} value={feat} onChange={(e) => setFeat(e.target.value)} /></label>
          <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn th-btn-primary" disabled={busy || features.length === 0} onClick={save}>{busy ? "Saving…" : "Save prices"}</button></div>
        </section>
        <section className="tya-card">
          <h2 className="tya-card-title">Razorpay plans in use</h2>
          <table className="tya-table"><thead><tr><th>Plan</th><th>Price</th><th>INR plan</th><th>USD plan</th></tr></thead>
            <tbody>{d.plans.map((p) => (
              <tr key={p.interval}><td>{p.interval}</td><td>₹{p.inr} / ${p.usd}</td>
                <td className="tya-mono tya-small">{p.razorpayPlanInr || <Badge tone="amber">not created</Badge>}</td>
                <td className="tya-mono tya-small">{p.razorpayPlanUsd || <Badge tone="red">{p.usdError ? `unavailable: ${p.usdError}` : "not created"}</Badge>}</td></tr>
            ))}</tbody></table>
          {d.history.length > 0 && <>
            <h3 className="tya-card-title" style={{ marginTop: "1rem" }}>Price history</h3>
            <table className="tya-table"><tbody>{d.history.map((h, i) => <tr key={i}><td className="tya-small">{fmtDateTime(h.at)}</td><td>{h.interval}</td><td className="tya-right">₹{h.inr} / ${h.usd}</td></tr>)}</tbody></table>
          </>}
        </section>
      </div>
    </>
  );
}

interface AddonRow { _id: string; key: string; name: string; description: string; unlocks: string[]; priceInr: number; usd: number; durationDays: number; active: boolean; sortOrder: number; activeNow: number; sold: number }

function AddonsPanel() {
  const { data: d, error, reload: load } = useLoad<{ items: AddonRow[]; capabilities: { key: string; label: string }[]; usdRate: number }>("/api/admin/addons");
  const [edit, setEdit] = useState<AddonRow | "new" | null>(null);
  if (!d) return error ? <ErrorNote error={error} retry={load} /> : <Loading label="Loading add-ons…" />;
  return (
    <>
      <div className="tya-row" style={{ justifyContent: "space-between" }}>
        <p className="tya-small tya-muted" style={{ margin: 0 }}>One-time purchases. Each add-on unlocks fixed abilities that the site enforces. Price and length changes apply to new purchases only.</p>
        <button className="th-btn th-btn-primary th-btn-sm" onClick={() => setEdit("new")}><Plus size={15} /> New add-on</button>
      </div>
      <section className="tya-table-card"><div className="tya-table-scroll"><table className="tya-table">
        <thead><tr><th>Add-on</th><th>Unlocks</th><th className="tya-right">Price</th><th>Length</th><th className="tya-right">Active now</th><th className="tya-right">Sold</th><th>Status</th><th /></tr></thead>
        <tbody>{d.items.map((a) => (
          <tr key={a.key}>
            <td><strong>{a.name}</strong><div className="tya-small tya-muted">{a.description}</div></td>
            <td>{a.unlocks.map((u) => <Badge key={u} tone="blue">{d.capabilities.find((c) => c.key === u)?.label || u}</Badge>)}</td>
            <td className="tya-right tya-nowrap">₹{a.priceInr}<div className="tya-small tya-muted">${a.usd}</div></td>
            <td>{a.durationDays ? `${a.durationDays} days` : "lifetime"}</td>
            <td className="tya-right">{a.activeNow}</td>
            <td className="tya-right">{a.sold}</td>
            <td><StateBadge s={a.active ? "active" : "disabled"} /></td>
            <td className="tya-right"><button className="th-btn th-btn-sm" onClick={() => setEdit(a)}><Pencil size={14} /> Edit</button></td>
          </tr>
        ))}</tbody>
      </table></div></section>
      {edit && <AddonModal row={edit === "new" ? null : edit} caps={d.capabilities} rate={d.usdRate} onClose={() => setEdit(null)} onDone={load} />}
    </>
  );
}

function AddonModal({ row, caps, rate, onClose, onDone }: { row: AddonRow | null; caps: { key: string; label: string }[]; rate: number; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    key: row?.key || "", name: row?.name || "", description: row?.description || "", unlocks: row?.unlocks || ["premium_mocks"],
    priceInr: row?.priceInr || 99, durationDays: row?.durationDays ?? 30, active: row?.active ?? true, sortOrder: row?.sortOrder ?? 10,
  });
  const save = async () => {
    const body = { ...f };
    const r = row ? await adminCall(`/api/admin/addons/${row.key}`, { method: "PATCH", body: { ...body, key: undefined } }) : await adminCall("/api/admin/addons", { body });
    if (r.ok) { toast(r.data.message || "Saved"); onDone(); onClose(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <Modal title={row ? `Edit ${row.name}` : "New add-on"} onClose={onClose}>
      <div className="tya-form">
        <div className="tya-form-row">
          <label className="tya-field">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} /></label>
          <label className="tya-field">Key (in links, can&apos;t change)<input value={f.key} disabled={!!row} onChange={(e) => setF({ ...f, key: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} placeholder="e.g. court-mock-pack" /></label>
        </div>
        <label className="tya-field">Description (shown to members)<textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} /></label>
        <fieldset className="tya-field" style={{ border: 0, padding: 0 }}>
          Unlocks
          <div className="tya-row">{caps.map((c) => (
            <label key={c.key} className="tya-row tya-small" style={{ textTransform: "none", fontWeight: 500 }}>
              <input type="checkbox" checked={f.unlocks.includes(c.key)} onChange={(e) => setF({ ...f, unlocks: e.target.checked ? [...f.unlocks, c.key] : f.unlocks.filter((u) => u !== c.key) })} /> {c.label}
            </label>
          ))}</div>
        </fieldset>
        <div className="tya-form-row">
          <label className="tya-field">Price (₹)<input type="number" min={10} value={f.priceInr} onChange={(e) => setF({ ...f, priceInr: Number(e.target.value) })} /><span className="tya-small tya-muted" style={{ textTransform: "none" }}>= ${usdFromInr(f.priceInr, rate)} abroad</span></label>
          <label className="tya-field">Length (days, 0 = lifetime)<input type="number" min={0} value={f.durationDays} onChange={(e) => setF({ ...f, durationDays: Number(e.target.value) })} /></label>
          <label className="tya-field">Order<input type="number" min={0} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value) })} /></label>
        </div>
        <label className="tya-row tya-small"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> On sale</label>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn" onClick={onClose}>Cancel</button><button className="th-btn th-btn-primary" disabled={!f.name || f.key.length < 3 || f.unlocks.length === 0} onClick={save}>Save</button></div>
      </div>
    </Modal>
  );
}

interface SubRow { _id: string; name: string; email: string; createdAt: string; subscription: { status: string; plan: string; interval?: string; currency?: string; currentPeriodEnd?: string; cancelAtPeriodEnd?: boolean; razorpaySubscriptionId?: string; provider?: string } }

function SubscribersPanel() {
  const list = useList<SubRow>("/api/admin/subscribers", { sort: "subscription.currentPeriodEnd", dir: "asc" });
  const [open, setOpen] = useState<string | null>(null);
  const cols: Column<SubRow>[] = [
    { key: "m", label: "Member", sort: "name", render: (u) => <div><strong>{u.name}</strong><div className="tya-small tya-muted">{u.email}</div></div> },
    { key: "s", label: "Status", render: (u) => <div className="tya-row"><StateBadge s={u.subscription.status} />{u.subscription.cancelAtPeriodEnd && <Badge tone="amber">cancelling</Badge>}</div> },
    { key: "i", label: "Plan", render: (u) => <span className="tya-small">{u.subscription.interval || "—"} · {(u.subscription.currency || "").toUpperCase()}</span> },
    { key: "e", label: "Paid until / renews", sort: "subscription.currentPeriodEnd", render: (u) => fmtDate(u.subscription.currentPeriodEnd) },
    { key: "r", label: "Razorpay id", render: (u) => <span className="tya-mono tya-small">{u.subscription.razorpaySubscriptionId || ""}</span> },
  ];
  return (
    <>
      <FilterBar list={list} search="Name, email or subscription id…">
        <Select label="Status" value={list.params.status || ""} onChange={(v) => list.set({ status: v })} options={[["", "Any"], ["active", "Active"], ["trialing", "Free trial"], ["past_due", "Payment problem"], ["incomplete", "Payment not finished"], ["canceled", "Cancelled"]]} />
        <Select label="Plan" value={list.params.interval || ""} onChange={(v) => list.set({ interval: v })} options={[["", "Any"], ["monthly", "Monthly"], ["yearly", "Yearly"]]} />
        <Select label="Currency" value={list.params.currency || ""} onChange={(v) => list.set({ currency: v })} options={[["", "Any"], ["inr", "INR"], ["usd", "USD"]]} />
        <Select label="Cancelling" value={list.params.cancelling || ""} onChange={(v) => list.set({ cancelling: v })} options={[["", "Any"], ["1", "Only cancelling"]]} />
        <DateRange label="Renews" list={list} name="renews" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={(u) => setOpen(u._id)} empty="No subscribers yet." />
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </>
  );
}

// ════════════════════════════════════════ Payments ════════════════════════════════════════
interface PayRow {
  _id: string; user: string | null; email: string; type: string; status: string; amount: number; amountRefunded: number; currency: string; razorpayPaymentId?: string;
  razorpaySubscriptionId?: string; addonKey?: string; couponCode?: string; interval?: string; method?: string; paidAt?: string; createdAt: string;
  refunds: { id: string; amount: number; at: string; reason?: string }[];
}

export function PaymentsPage() {
  const list = useList<PayRow>("/api/admin/payments", { sort: "createdAt", dir: "desc" });
  const [open, setOpen] = useState<PayRow | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const totals = (list.data?.totals || []) as { currency: string; received: number; refunded: number; count: number }[];
  const cols: Column<PayRow>[] = [
    { key: "d", label: "Date", sort: "paidAt", render: (p) => <span className="tya-nowrap tya-small">{fmtDateTime(p.paidAt || p.createdAt)}</span> },
    { key: "m", label: "Member", render: (p) => <span className="tya-small">{p.email || "—"}</span> },
    { key: "t", label: "For", render: (p) => <span className="tya-small">{p.type === "addon" ? `Add-on: ${p.addonKey}` : `Pro ${p.interval || ""}`}{p.couponCode ? <div className="tya-muted">code {p.couponCode}</div> : null}</span> },
    { key: "a", label: "Amount", sort: "amount", align: "right", render: (p) => <span className="tya-nowrap"><strong>{fmtMoney(p.amount, p.currency)}</strong>{p.amountRefunded ? <div className="tya-small tya-muted">−{fmtMoney(p.amountRefunded, p.currency)}</div> : null}</span> },
    { key: "s", label: "Status", sort: "status", render: (p) => <StateBadge s={p.status} /> },
    { key: "id", label: "Razorpay payment", render: (p) => <span className="tya-mono tya-small">{p.razorpayPaymentId || "—"}</span> },
  ];
  return (
    <>
      <PageHeader title="Payments" sub="Every payment through this site — subscriptions and add-ons. Click one to see details or refund." />
      <div className="tya-kpis">
        {totals.length === 0 && <Kpi label="Received (these filters)" value="—" />}
        {totals.map((t) => <Kpi key={t.currency} label={`Received in ${t.currency}`} value={fmtMoney(t.received - t.refunded, t.currency)} sub={`${t.count} payments · ${fmtMoney(t.refunded, t.currency)} refunded`} tone="green" />)}
      </div>
      <FilterBar list={list} search="Email, payment id, code, add-on…">
        <Select label="For" value={list.params.type || ""} onChange={(v) => list.set({ type: v })} options={[["", "Anything"], ["subscription", "Pro subscription"], ["addon", "Add-on"]]} />
        <Select label="Status" value={list.params.status || ""} onChange={(v) => list.set({ status: v })} options={[["", "Any"], ["captured", "Received"], ["partially_refunded", "Partly refunded"], ["refunded", "Refunded"], ["created", "Started, not paid"], ["failed", "Failed / expired"]]} />
        <Select label="Currency" value={list.params.currency || ""} onChange={(v) => list.set({ currency: v })} options={[["", "Any"], ["INR", "INR"], ["USD", "USD"]]} />
        <label className="tya-field">Min amount<input type="number" min={0} style={{ width: 100 }} value={list.params.min || ""} onChange={(e) => list.set({ min: e.target.value })} /></label>
        <label className="tya-field">Max amount<input type="number" min={0} style={{ width: 100 }} value={list.params.max || ""} onChange={(e) => list.set({ max: e.target.value })} /></label>
        <DateRange label="Paid" list={list} name="paid" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={setOpen} empty="No payments match." />
      {open && <PaymentDrawer p={open} onClose={() => setOpen(null)} onMember={(id) => { setOpen(null); setMember(id); }} onDone={() => { setOpen(null); list.reload(); }} />}
      {member && <UserDrawer id={member} onClose={() => setMember(null)} onChanged={list.reload} />}
    </>
  );
}

function PaymentDrawer({ p, onClose, onDone, onMember }: { p: PayRow; onClose: () => void; onDone: () => void; onMember: (id: string) => void }) {
  const left = p.amount - (p.amountRefunded || 0);
  const [amount, setAmount] = useState((left / 100).toFixed(2));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const canRefund = ["captured", "partially_refunded"].includes(p.status) && left > 0 && !!p.razorpayPaymentId;
  const refund = async () => {
    const amt = Number(amount);
    const full = Math.round(amt * 100) === left && !p.amountRefunded;
    if (!(await confirmBox("Refund this payment?", `${fmtMoney(Math.round(amt * 100), p.currency)}${full ? " (full)" : ""} goes back to ${p.email || "the member"}. This can't be undone.`, "Refund", true))) return;
    setBusy(true);
    const r = await adminCall(`/api/admin/payments/${p._id}`, { body: { amount: amt, reason } });
    setBusy(false);
    if (r.ok) { toast(r.data.message || "Refunded"); onDone(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <Drawer title={`${fmtMoney(p.amount, p.currency)} · ${p.type === "addon" ? "Add-on" : "Pro"}`} onClose={onClose}>
      <div className="tya-row"><StateBadge s={p.status} />{p.method && <Badge>{p.method}</Badge>}</div>
      <section className="tya-card tya-card-flat">
        <dl className="tya-dl">
          <dt>Member</dt><dd>{p.email || "—"} {p.user && <button className="th-btn th-btn-sm th-btn-ghost" onClick={() => onMember(p.user!)}>Open member</button>}</dd>
          <dt>Paid</dt><dd>{fmtDateTime(p.paidAt)}</dd>
          <dt>For</dt><dd>{p.type === "addon" ? `Add-on ${p.addonKey}` : `Pro ${p.interval || ""}`}</dd>
          {p.couponCode && <><dt>Code</dt><dd className="tya-mono">{p.couponCode}</dd></>}
          <dt>Razorpay payment</dt><dd className="tya-mono">{p.razorpayPaymentId || "—"}</dd>
          {p.razorpaySubscriptionId && <><dt>Subscription</dt><dd className="tya-mono">{p.razorpaySubscriptionId}</dd></>}
          <dt>Refunded</dt><dd>{fmtMoney(p.amountRefunded || 0, p.currency)}</dd>
        </dl>
      </section>
      {p.refunds?.length > 0 && (
        <section className="tya-card tya-card-flat">
          <h3 className="tya-card-title">Refunds</h3>
          <table className="tya-table"><tbody>{p.refunds.map((r) => <tr key={r.id}><td className="tya-small">{fmtDateTime(r.at)}</td><td className="tya-right">{fmtMoney(r.amount, p.currency)}</td><td className="tya-small tya-muted">{r.reason}</td></tr>)}</tbody></table>
        </section>
      )}
      {canRefund && (
        <section className="tya-card tya-card-flat tya-form">
          <h3 className="tya-card-title"><Undo2 size={16} /> Refund</h3>
          <div className="tya-form-row">
            <label className="tya-field">Amount ({p.currency})<input type="number" min={0.01} step="0.01" max={left / 100} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          </div>
          <label className="tya-field">Reason (kept in the log, emailed to admins)<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Charged twice, asked within 7 days" /></label>
          <p className="tya-small tya-muted">A refund does not cancel the subscription — do that from the member (Subscription → Cancel).</p>
          <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn th-btn-danger" disabled={busy || reason.trim().length < 3 || !(Number(amount) > 0)} onClick={refund}>{busy ? "Refunding…" : "Refund"}</button></div>
        </section>
      )}
    </Drawer>
  );
}

// ════════════════════════════════════════ Codes ════════════════════════════════════════
interface CodeRow {
  _id: string; code: string; kind: "discount" | "trial" | "gift"; percentOff?: number; amountOffInr?: number; intervals: string[]; trialDays?: number;
  gift?: { kind: string; addonKey?: string; days: number }; maxRedemptions: number; redeemed: number; validFrom?: string; validUntil?: string;
  active: boolean; batchId?: string; note?: string; createdAt: string; state: string;
}
const offer = (c: CodeRow) =>
  c.kind === "gift" ? `${c.gift?.kind === "pro" ? "Pro" : c.gift?.addonKey} · ${c.gift?.days ? `${c.gift.days} days` : "lifetime"}` : c.kind === "trial" ? `${c.trialDays} days free` : c.percentOff ? `${c.percentOff}% off` : `₹${c.amountOffInr} off`;

export function CodesPage() {
  const list = useList<CodeRow>("/api/admin/coupons", { sort: "createdAt", dir: "desc" });
  const [create, setCreate] = useState(false);
  const [open, setOpen] = useState<CodeRow | null>(null);
  const exportHref = `/api/admin/coupons/export${list.params.batch ? `?batch=${encodeURIComponent(list.params.batch)}` : ""}`;
  const cols: Column<CodeRow>[] = [
    { key: "c", label: "Code", sort: "code", render: (c) => <strong className="tya-mono">{c.code}</strong> },
    { key: "k", label: "Type", sort: "kind", render: (c) => <Badge tone={c.kind === "gift" ? "green" : c.kind === "trial" ? "blue" : "amber"}>{c.kind}</Badge> },
    { key: "o", label: "Gives", render: (c) => <span className="tya-small">{offer(c)}{c.kind !== "gift" && c.intervals.length === 1 ? ` (${c.intervals[0]})` : ""}</span> },
    { key: "u", label: "Used", sort: "redeemed", align: "right", render: (c) => `${c.redeemed} / ${c.maxRedemptions || "∞"}` },
    { key: "v", label: "Valid until", sort: "validUntil", render: (c) => <span className="tya-small">{c.validUntil ? fmtDate(c.validUntil) : "no end"}</span> },
    { key: "s", label: "State", render: (c) => <StateBadge s={c.state} /> },
    { key: "b", label: "Batch / note", render: (c) => <span className="tya-small tya-muted">{c.batchId || ""}{c.note ? <div>{c.note}</div> : null}</span> },
    { key: "d", label: "Created", sort: "createdAt", render: (c) => <span className="tya-small">{fmtDate(c.createdAt)}</span> },
  ];
  return (
    <>
      <PageHeader title="Codes" sub="Discount codes, free-trial codes and gift codes — one at a time or in batches." actions={<button className="th-btn th-btn-primary th-btn-sm" onClick={() => setCreate(true)}><Ticket size={15} /> Create codes</button>} />
      <FilterBar list={list} search="Code, note or batch…" exportHref={exportHref}>
        <Select label="Type" value={list.params.kind || ""} onChange={(v) => list.set({ kind: v })} options={[["", "Any"], ["discount", "Discount"], ["trial", "Free trial"], ["gift", "Gift"]]} />
        <Select label="State" value={list.params.state || ""} onChange={(v) => list.set({ state: v })} options={[["", "Any"], ["active", "Usable now"], ["scheduled", "Starts later"], ["used_up", "Used up"], ["expired", "Expired"], ["disabled", "Turned off"]]} />
        <label className="tya-field">Batch<input value={list.params.batch || ""} onChange={(e) => list.set({ batch: e.target.value })} placeholder="B-…" style={{ width: 170 }} /></label>
        <DateRange label="Created" list={list} name="created" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={setOpen} empty="No codes yet — create one." />
      {create && <CreateCodesModal onClose={() => setCreate(false)} onDone={list.reload} />}
      {open && <CodeDrawer c={open} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); list.reload(); }} onBatch={(b) => { setOpen(null); list.set({ batch: b }); }} />}
    </>
  );
}

function CreateCodesModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [addons, setAddons] = useState<{ key: string; name: string }[]>([]);
  const [f, setF] = useState({
    mode: "single" as "single" | "batch", code: "", count: 50, prefix: "", kind: "discount" as "discount" | "trial" | "gift",
    off: "percent" as "percent" | "amount", percentOff: 20, amountOffInr: 50, intervals: ["monthly", "yearly"], trialDays: 14,
    giftKind: "pro" as "pro" | "addon", giftAddon: "", giftDays: 30, maxRedemptions: 1, validFrom: "", validUntil: "", note: "",
  });
  const [done, setDone] = useState<{ codes: string[]; batchId: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ items: { key: string; name: string }[] }>("/api/admin/addons").then((r) => { if (r.ok) { setAddons(r.data.items); setF((x) => ({ ...x, giftAddon: r.data.items[0]?.key || "" })); } }); }, []);
  const submit = async () => {
    setBusy(true);
    const body: Record<string, unknown> = {
      mode: f.mode, code: f.mode === "single" ? f.code || undefined : undefined, count: f.mode === "batch" ? f.count : 1, prefix: f.prefix,
      kind: f.kind, intervals: f.intervals, maxRedemptions: f.mode === "single" ? f.maxRedemptions : 1, note: f.note,
      validFrom: f.validFrom || undefined, validUntil: f.validUntil ? `${f.validUntil}T23:59:59` : undefined,
    };
    if (f.kind === "discount") Object.assign(body, f.off === "percent" ? { percentOff: f.percentOff } : { amountOffInr: f.amountOffInr });
    if (f.kind === "trial") body.trialDays = f.trialDays;
    if (f.kind === "gift") body.gift = { kind: f.giftKind, addonKey: f.giftKind === "addon" ? f.giftAddon : undefined, days: f.giftDays };
    const r = await adminCall<{ codes: string[]; batchId: string | null }>("/api/admin/coupons", { body }, "code6");
    setBusy(false);
    if (r.ok) { setDone(r.data); onDone(); } else if (r.data.message) toast(r.data.message, "error");
  };
  if (done) {
    const text = done.codes.join("\n");
    return (
      <Modal title={`${done.codes.length} code${done.codes.length === 1 ? "" : "s"} created`} onClose={onClose}>
        <div className="tya-codes">{text}</div>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}>
          <button className="th-btn" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy failed", "error"); } }}><Copy size={14} /> Copy</button>
          {done.batchId && <a className="th-btn" href={`/api/admin/coupons/export?batch=${encodeURIComponent(done.batchId)}`}><Download size={14} /> CSV</a>}
          <button className="th-btn th-btn-primary" onClick={onClose}>Done</button>
        </div>
      </Modal>
    );
  }
  const toggleInterval = (i: string) => setF({ ...f, intervals: f.intervals.includes(i) ? f.intervals.filter((x) => x !== i) : [...f.intervals, i] });
  return (
    <Modal title={<><Ticket size={18} /> Create codes</>} onClose={onClose} wide>
      <div className="tya-form">
        <div className="tya-form-row">
          <label className="tya-field">How many<select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as "single" | "batch" })}><option value="single">One code (can be shared)</option><option value="batch">A batch of single-use codes</option></select></label>
          {f.mode === "single"
            ? <label className="tya-field">Code (empty = generate)<input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} placeholder="DIWALI25" maxLength={32} /></label>
            : <label className="tya-field">Number of codes<input type="number" min={1} max={1000} value={f.count} onChange={(e) => setF({ ...f, count: Number(e.target.value) })} /></label>}
          <label className="tya-field">Prefix (optional)<input value={f.prefix} onChange={(e) => setF({ ...f, prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) })} placeholder="SSC" /></label>
        </div>
        <div className="tya-form-row">
          <label className="tya-field">Type<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as "discount" | "trial" | "gift" })}>
            <option value="discount">Discount on every Pro payment</option><option value="trial">Free days, then normal Pro price</option><option value="gift">Gift (no payment)</option>
          </select></label>
          {f.kind === "discount" && <>
            <label className="tya-field">Discount<select value={f.off} onChange={(e) => setF({ ...f, off: e.target.value as "percent" | "amount" })}><option value="percent">Percentage</option><option value="amount">Rupees</option></select></label>
            {f.off === "percent"
              ? <label className="tya-field">% off (1–90)<input type="number" min={1} max={90} value={f.percentOff} onChange={(e) => setF({ ...f, percentOff: Number(e.target.value) })} /></label>
              : <label className="tya-field">₹ off<input type="number" min={1} value={f.amountOffInr} onChange={(e) => setF({ ...f, amountOffInr: Number(e.target.value) })} /></label>}
          </>}
          {f.kind === "trial" && <label className="tya-field">Free days<input type="number" min={1} max={365} value={f.trialDays} onChange={(e) => setF({ ...f, trialDays: Number(e.target.value) })} /></label>}
          {f.kind === "gift" && <>
            <label className="tya-field">Gives<select value={f.giftKind} onChange={(e) => setF({ ...f, giftKind: e.target.value as "pro" | "addon" })}><option value="pro">Pro</option><option value="addon">An add-on</option></select></label>
            {f.giftKind === "addon" && <label className="tya-field">Add-on<select value={f.giftAddon} onChange={(e) => setF({ ...f, giftAddon: e.target.value })}>{addons.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}</select></label>}
            <label className="tya-field">Days (0 = lifetime)<input type="number" min={0} max={3650} value={f.giftDays} onChange={(e) => setF({ ...f, giftDays: Number(e.target.value) })} /></label>
          </>}
        </div>
        {f.kind !== "gift" && (
          <div className="tya-row tya-small">For: {["monthly", "yearly"].map((i) => <label key={i} className="tya-row"><input type="checkbox" checked={f.intervals.includes(i)} onChange={() => toggleInterval(i)} /> {i}</label>)}</div>
        )}
        <div className="tya-form-row">
          {f.mode === "single" && <label className="tya-field">How many people can use it (0 = unlimited)<input type="number" min={0} value={f.maxRedemptions} onChange={(e) => setF({ ...f, maxRedemptions: Number(e.target.value) })} /></label>}
          <label className="tya-field">Valid from (optional)<input type="date" value={f.validFrom} onChange={(e) => setF({ ...f, validFrom: e.target.value })} /></label>
          <label className="tya-field">Valid until (optional)<input type="date" value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} /></label>
        </div>
        <label className="tya-field">Note (only admins see it)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={200} placeholder="e.g. YouTube giveaway, Coaching partner XYZ" /></label>
        <p className="tya-small tya-muted">Each member can use a code once. Discount and trial codes are counted when the subscription actually starts. Codes avoid look-alike letters (no 0/O, 1/I/L).</p>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}>
          <button className="th-btn" onClick={onClose}>Cancel</button>
          <button className="th-btn th-btn-primary" disabled={busy || (f.kind !== "gift" && f.intervals.length === 0) || (f.kind === "gift" && f.giftKind === "addon" && !f.giftAddon)} onClick={submit}>
            {busy ? "Creating…" : f.mode === "batch" ? `Create ${f.count} codes` : "Create code"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CodeDrawer({ c, onClose, onChanged, onBatch }: { c: CodeRow; onClose: () => void; onChanged: () => void; onBatch: (b: string) => void }) {
  const usesLoad = useLoad<{ items: { at: string; status: string; user: string; name: string }[] }>(`/api/admin/coupons/${c._id}`);
  const uses = usesLoad.data?.items || null;
  const setActive = async (active: boolean, wholeBatch: boolean) => {
    if (!active && !(await confirmBox(wholeBatch ? "Turn off the whole batch?" : "Turn off this code?", "Nobody can use it any more. Access already given stays.", "Turn off", true))) return;
    const r = await api(`/api/admin/coupons/${c._id}`, { method: "PATCH", body: { active, wholeBatch } });
    if (r.ok) { toast(r.data.message || "Saved"); onChanged(); } else toast(r.data.message || "Failed", "error");
  };
  return (
    <Drawer title={<span className="tya-mono">{c.code}</span>} onClose={onClose}>
      <div className="tya-row"><StateBadge s={c.state} /><Badge>{c.kind}</Badge></div>
      <section className="tya-card tya-card-flat">
        <dl className="tya-dl">
          <dt>Gives</dt><dd>{offer(c)}</dd>
          {c.kind !== "gift" && <><dt>For</dt><dd>{c.intervals.join(", ")}</dd></>}
          <dt>Used</dt><dd>{c.redeemed} of {c.maxRedemptions || "unlimited"}</dd>
          <dt>Valid</dt><dd>{c.validFrom ? fmtDate(c.validFrom) : "now"} → {c.validUntil ? fmtDate(c.validUntil) : "no end"}</dd>
          {c.batchId && <><dt>Batch</dt><dd><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => onBatch(c.batchId!)}>{c.batchId}</button></dd></>}
          {c.note && <><dt>Note</dt><dd>{c.note}</dd></>}
          <dt>Created</dt><dd>{fmtDateTime(c.createdAt)}</dd>
        </dl>
      </section>
      <div className="tya-row">
        <button className="th-btn th-btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(c.code); toast("Copied"); } catch { /* ignore */ } }}><Copy size={14} /> Copy code</button>
        {c.active ? <button className="th-btn th-btn-sm th-btn-danger" onClick={() => setActive(false, false)}>Turn off</button> : <button className="th-btn th-btn-sm" onClick={() => setActive(true, false)}>Turn on</button>}
        {c.batchId && (c.active
          ? <button className="th-btn th-btn-sm th-btn-danger" onClick={() => setActive(false, true)}>Turn off whole batch</button>
          : <button className="th-btn th-btn-sm" onClick={() => setActive(true, true)}>Turn on whole batch</button>)}
        {c.batchId && <a className="th-btn th-btn-sm" href={`/api/admin/coupons/export?batch=${encodeURIComponent(c.batchId)}`}><Download size={14} /> Batch CSV</a>}
      </div>
      <section className="tya-card tya-card-flat">
        <h3 className="tya-card-title">Who used it {uses && `(${fmtNum(uses.length)})`}</h3>
        <ErrorNote error={usesLoad.error} retry={usesLoad.reload} />
        {!uses ? (usesLoad.error ? null : <Loading />) : uses.length === 0 ? <p className="tya-muted tya-small">Nobody yet.</p> : (
          <table className="tya-table"><tbody>{uses.map((u, i) => <tr key={i}><td>{u.name}<div className="tya-small tya-muted">{u.user}</div></td><td><StateBadge s={u.status} /></td><td className="tya-small tya-right">{fmtDateTime(u.at)}</td></tr>)}</tbody></table>
        )}
      </section>
    </Drawer>
  );
}

