"use client";

import { useEffect, useState } from "react";
import { Download, Ticket, Copy, Undo2, Crown, CreditCard } from "lucide-react";
import { features } from "@/config/site";
import type { AdminSection } from "../types";
import { SubscriptionsPage as SubscriptionsView } from "./subscriptions";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";
import {
  PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, ErrorNote, Loading, Drawer, Modal, Badge, StateBadge, Kpi,
  fmtDate, fmtDateTime, fmtMoney, fmtNum, adminCall, type Column,
} from "../ui";
import { UserDrawer } from "./people";

// Subscriptions moved to ./subscriptions.tsx (v2.9.2 redesign)
export { SubscriptionsPage } from "./subscriptions";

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


// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  { id: "subscriptions", label: "Subscriptions", group: "Money", order: 10, icon: Crown, description: "Plans & prices, add-ons, subscribers, store set-up.", keywords: ["pricing", "plans", "addons", "razorpay"], when: () => features.paidPlans, render: () => <SubscriptionsView /> },
  { id: "payments", label: "Payments", group: "Money", order: 20, icon: CreditCard, description: "Every payment through this site; refunds.", keywords: ["refund", "revenue"], when: () => features.paidPlans, render: () => <PaymentsPage /> },
  { id: "codes", label: "Codes", group: "Money", order: 30, icon: Ticket, description: "Discount, free-trial and gift codes; batches and CSV.", keywords: ["coupons", "discount"], when: () => features.paidPlans, render: () => <CodesPage /> },
];
