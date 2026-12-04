"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, CalendarClock, CheckCircle2, Copy, Crown, ExternalLink, EyeOff, FileText, History, IndianRupee, MinusCircle, Package,
  Pencil, Plus, RotateCcw, Save, Sparkles, Trash2, TrendingUp, UserX, Users, Wand2, XCircle, Zap,
} from "lucide-react";
import { toast, confirmBox, alertBox } from "@/lib/client/alerts";
import { usdFromInr, yearlySaving } from "@/lib/shared/pricing";
import {
  PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, ErrorNote, Loading, Modal, Badge, StateBadge, Kpi, Chips, Person,
  fmtDate, fmtDateTime, fmtNum, adminCall, type Column,
} from "../ui";
import { UserDrawer } from "./people";

/**
 * Admin → Subscriptions (v2.9.2 redesign): numbers at the top, then three tabs.
 *   Plans & prices — price tiles with their Razorpay plans, benefits editor, member preview, store health, history
 *   Add-ons        — cards with stats and an on-sale switch
 *   Subscribers    — status chips + filters + table
 * All money/access actions still ask for the authenticator code (server side), as before.
 */

interface Summary {
  total: number; active: number; trialing: number; pastDue: number; incomplete: number; canceled: number; cancelling: number;
  monthly: number; yearly: number; inr: number; usd: number; mrrInr: number; mrrUsd: number;
}

type Tab = "pricing" | "addons" | "subscribers";

export function SubscriptionsPage() {
  const [tab, setTab] = useState<Tab>("pricing");
  const [subStatus, setSubStatus] = useState("");
  const sum = useLoad<Summary>("/api/admin/subscribers?summary=1");
  const s = sum.data;
  const goSubs = (status: string) => { setSubStatus(status); setTab("subscribers"); };
  return (
    <>
      <PageHeader
        title="Subscriptions"
        sub="Pro prices, add-ons and everyone who subscribes."
        actions={<a className="th-btn th-btn-sm" href="/user/subscription" target="_blank" rel="noreferrer"><ExternalLink size={15} aria-hidden="true" /> Member Plans page</a>}
      />

      {s ? (
        <div className="tya-kpis tya-sub-kpis">
          <button className="tya-kpi-btn" onClick={() => goSubs("active")}>
            <Kpi label="Active Pro" value={fmtNum(s.active)} icon={<Crown size={18} />} tone="green" sub={`${fmtNum(s.monthly)} monthly · ${fmtNum(s.yearly)} yearly`} />
          </button>
          <Kpi
            label="Revenue / month"
            value={`₹${fmtNum(s.mrrInr)}`}
            icon={<TrendingUp size={18} />}
            sub={`${s.mrrUsd > 0 ? `+ $${fmtNum(s.mrrUsd)} · ` : ""}estimate, renewing members`}
          />
          <button className="tya-kpi-btn" onClick={() => goSubs("trialing")}>
            <Kpi label="Free trials" value={fmtNum(s.trialing)} icon={<CalendarClock size={18} />} sub="paid when the trial ends" />
          </button>
          <button className="tya-kpi-btn" onClick={() => goSubs("cancelling")}>
            <Kpi label="Cancelling" value={fmtNum(s.cancelling)} icon={<UserX size={18} />} tone={s.cancelling ? "amber" : undefined} sub="Pro until period end" />
          </button>
          <button className="tya-kpi-btn" onClick={() => goSubs("past_due")}>
            <Kpi label="Payment issues" value={fmtNum(s.pastDue)} icon={<AlertTriangle size={18} />} tone={s.pastDue ? "red" : undefined} sub={`${fmtNum(s.incomplete)} didn’t finish paying`} />
          </button>
        </div>
      ) : sum.error ? <ErrorNote error={sum.error} retry={sum.reload} /> : null}

      <div className="tya-tabs tya-sub-tabs" role="tablist">
        {([
          ["pricing", "Plans & prices", <IndianRupee key="i" size={16} />, null],
          ["addons", "Add-ons", <Package key="p" size={16} />, null],
          ["subscribers", "Subscribers", <Users key="u" size={16} />, s?.total ?? null],
        ] as [Tab, string, React.ReactNode, number | null][]).map(([id, l, icon, n]) => (
          <button key={id} role="tab" className="tya-tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {icon} {l}{n !== null && <span className="tya-chip-n">{fmtNum(n)}</span>}
          </button>
        ))}
      </div>
      {tab === "pricing" && <PricingTab />}
      {tab === "addons" && <AddonsTab />}
      {tab === "subscribers" && <SubscribersTab key={subStatus} status={subStatus} summary={s} onChanged={sum.reload} />}
    </>
  );
}

// ───────────────────────────── Plans & prices ─────────────────────────────

interface PricingData {
  usdRate: number; features: string[]; updatedAt: string | null; paidPlansOn: boolean; provider: string; razorpayReady: boolean; webhookReady: boolean;
  plans: { interval: "monthly" | "yearly"; inr: number; usd: number; razorpayPlanInr?: string | null; razorpayPlanUsd?: string | null; usdError?: string | null }[];
  history: { at: string; interval: string; inr: number; usd: number }[];
}

function PlanChip({ label, id, error }: { label: string; id?: string | null; error?: string | null }) {
  const copy = () => { if (id) navigator.clipboard?.writeText(id).then(() => toast("Plan id copied")); };
  return (
    <div className={`tya-plan-chip ${id ? "is-ok" : error ? "is-bad" : "is-missing"}`}>
      <span className="tya-plan-chip-dot" aria-hidden="true" />
      <span className="tya-plan-chip-label">{label}</span>
      {id ? (
        <button className="tya-plan-chip-id" onClick={copy} title="Copy plan id"><span className="tya-mono">{id}</span><Copy size={12} aria-hidden="true" /></button>
      ) : (
        <span className="tya-small">{error ? `refused: ${error}` : "not created yet"}</span>
      )}
    </div>
  );
}

function PricingTab() {
  const { data: d, error, reload } = useLoad<PricingData>("/api/admin/pricing");
  const [monthly, setMonthly] = useState(0);
  const [yearly, setYearly] = useState(0);
  const [rate, setRate] = useState(95);
  const [benefits, setBenefits] = useState<string[]>([]);
  const [newBenefit, setNewBenefit] = useState("");
  const [busy, setBusy] = useState(false);
  const reset = () => {
    if (!d) return;
    setMonthly(d.plans.find((p) => p.interval === "monthly")?.inr || 0);
    setYearly(d.plans.find((p) => p.interval === "yearly")?.inr || 0);
    setRate(d.usdRate);
    setBenefits(d.features);
  };
   
  useEffect(reset, [d]);
  const dirty = useMemo(() => {
    if (!d) return false;
    return monthly !== (d.plans.find((p) => p.interval === "monthly")?.inr || 0)
      || yearly !== (d.plans.find((p) => p.interval === "yearly")?.inr || 0)
      || rate !== d.usdRate
      || benefits.join("\n") !== d.features.join("\n");
  }, [d, monthly, yearly, rate, benefits]);
  if (!d) return error ? <ErrorNote error={error} retry={reload} /> : <Loading label="Loading prices…" />;

  const saving = yearlySaving(monthly, yearly);
  const mPlan = d.plans.find((p) => p.interval === "monthly");
  const yPlan = d.plans.find((p) => p.interval === "yearly");
  const clean = benefits.map((b) => b.trim()).filter(Boolean);
  const addBenefit = () => { const b = newBenefit.trim(); if (b && !benefits.includes(b)) setBenefits([...benefits, b]); setNewBenefit(""); };
  const move = (i: number, dir: -1 | 1) => { const n = [...benefits]; const j = i + dir; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; setBenefits(n); };
  const save = async () => {
    if (!(await confirmBox(
      "Save prices?",
      `Monthly ₹${monthly} ($${usdFromInr(monthly, rate)}), yearly ₹${yearly} ($${usdFromInr(yearly, rate)}). A changed price creates new Razorpay plans; current subscribers keep the price they signed up at.`,
      "Save prices",
    ))) return;
    setBusy(true);
    const r = await adminCall<{ warnings: string[] }>("/api/admin/pricing", { method: "PUT", body: { monthlyInr: monthly, yearlyInr: yearly, usdRate: rate, features: clean } });
    setBusy(false);
    if (r.ok) {
      toast(r.data.message || "Saved", r.data.warnings?.length ? "warning" : "success");
      if (r.data.warnings?.length) alertBox("Saved with warnings", r.data.warnings.join("\n"), "warning");
      reload();
    } else if (r.data.message) toast(r.data.message, "error");
  };

  const tile = (interval: "monthly" | "yearly", value: number, set: (n: number) => void, plan?: PricingData["plans"][number]) => {
    const changed = plan && value !== plan.inr;
    return (
      <div className={`tya-price-tile${interval === "yearly" ? " is-yearly" : ""}`}>
        <div className="tya-price-tile-head">
          <span className="tya-price-tile-name">{interval === "monthly" ? "Monthly" : "Yearly"}</span>
          {interval === "yearly" && saving > 0 && <Badge tone="green">{saving}% cheaper than monthly</Badge>}
          {interval === "yearly" && saving <= 0 && yearly > 0 && <Badge tone="red">not cheaper than 12 × monthly</Badge>}
          {changed && <Badge tone="amber">changed</Badge>}
        </div>
        <label className="tya-price-input">
          <span aria-hidden="true">₹</span>
          <input type="number" min={10} inputMode="numeric" value={value || ""} onChange={(e) => set(Number(e.target.value))} aria-label={`${interval} price in rupees`} />
          <small>/ {interval === "monthly" ? "month" : "year"}</small>
        </label>
        <p className="tya-price-abroad">Abroad: <b>${usdFromInr(value, rate)}</b>{interval === "yearly" && value ? <> · about ₹{Math.round(value / 12)} a month</> : null}</p>
        <div className="tya-plan-chips">
          <PlanChip label="INR plan" id={changed ? null : plan?.razorpayPlanInr} />
          <PlanChip label="USD plan" id={changed ? null : plan?.razorpayPlanUsd} error={changed ? null : plan?.usdError} />
        </div>
        {changed && <p className="tya-small tya-muted" style={{ margin: 0 }}>New Razorpay plans are created when you save.</p>}
      </div>
    );
  };

  return (
    <div className="tya-sub-layout">
      <div className="tya-sub-main">
        {!d.paidPlansOn && <div className="tya-note tya-danger">Paid plans are switched off (NEXT_PUBLIC_ENABLE_PAID_PLANS). You can prepare prices, but nobody can buy.</div>}
        {!d.razorpayReady && <div className="tya-note tya-danger">Razorpay keys are not set on the server, so plans can’t be created.</div>}

        <section className="tya-card">
          <div className="tya-card-head">
            <div>
              <h2 className="tya-card-title"><Crown size={18} aria-hidden="true" /> Pro prices</h2>
              <p className="tya-small tya-muted" style={{ margin: 0 }}>Enter rupees. India pays INR; everyone else pays USD = INR ÷ rate, rounded to whole dollars.</p>
            </div>
            <label className="tya-rate">
              <span>₹ per $1</span>
              <input type="number" min={1} value={rate || ""} onChange={(e) => setRate(Number(e.target.value))} aria-label="Rupees per dollar" />
            </label>
          </div>
          <div className="tya-price-tiles">
            {tile("monthly", monthly, setMonthly, mPlan)}
            {tile("yearly", yearly, setYearly, yPlan)}
          </div>
        </section>

        <section className="tya-card">
          <h2 className="tya-card-title"><Sparkles size={18} aria-hidden="true" /> What Pro gives</h2>
          <p className="tya-small tya-muted" style={{ marginTop: 0 }}>Shown on the member Plans page, one benefit per row. List only what Pro really gives.</p>
          <ul className="tya-benefits">
            {benefits.map((b, i) => (
              <li key={i}>
                <CheckCircle2 size={16} aria-hidden="true" />
                <input value={b} onChange={(e) => setBenefits(benefits.map((x, j) => (j === i ? e.target.value : x)))} maxLength={120} aria-label={`Benefit ${i + 1}`} />
                <button className="tya-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                <button className="tya-icon-btn" onClick={() => move(i, 1)} disabled={i === benefits.length - 1} aria-label="Move down">↓</button>
                <button className="tya-icon-btn tya-icon-danger" onClick={() => setBenefits(benefits.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 size={14} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <form className="tya-benefit-add" onSubmit={(e) => { e.preventDefault(); addBenefit(); }}>
            <input value={newBenefit} onChange={(e) => setNewBenefit(e.target.value)} placeholder="Add a benefit…" maxLength={120} />
            <button className="th-btn th-btn-sm" disabled={!newBenefit.trim()}><Plus size={14} aria-hidden="true" /> Add</button>
          </form>
        </section>

        <div className={`tya-savebar${dirty ? " is-dirty" : ""}`}>
          <span>{dirty ? "You have unsaved changes." : d.updatedAt ? `Last saved ${fmtDateTime(d.updatedAt)}` : "Not saved yet."}</span>
          <div className="tya-row">
            <button className="th-btn th-btn-sm" disabled={!dirty || busy} onClick={reset}><RotateCcw size={14} aria-hidden="true" /> Undo changes</button>
            <button className="th-btn th-btn-primary" disabled={!dirty || busy || clean.length === 0 || monthly < 10 || yearly < 10 || rate < 1} onClick={save}>
              <Save size={16} aria-hidden="true" /> {busy ? "Saving…" : "Save prices"}
            </button>
          </div>
        </div>
      </div>

      <aside className="tya-sub-side">
        <StoreHealth webhookReady={d.webhookReady} />

        <section className="tya-card tya-preview">
          <h2 className="tya-card-title">Member preview</h2>
          <div className="tya-preview-card">
            <span className="tya-preview-ribbon">Recommended</span>
            <strong className="tya-preview-name"><Crown size={16} aria-hidden="true" /> Pro</strong>
            <div className="tya-preview-price">₹{fmtNum(monthly)}<small> / month</small></div>
            <div className="tya-small tya-muted">or ₹{fmtNum(yearly)} / year{saving > 0 ? ` (save ${saving}%)` : ""} · ${usdFromInr(monthly, rate)} / ${usdFromInr(yearly, rate)} abroad</div>
            <ul>{clean.map((b) => <li key={b}><CheckCircle2 size={14} aria-hidden="true" /> {b}</li>)}</ul>
          </div>
        </section>

        <section className="tya-card">
          <h2 className="tya-card-title"><History size={18} aria-hidden="true" /> Price history</h2>
          {d.history.length ? (
            <ol className="tya-timeline">
              {d.history.slice(0, 8).map((h, i) => (
                <li key={i}><span className="tya-timeline-dot" aria-hidden="true" /><div><b>{h.interval}</b> ₹{fmtNum(h.inr)} / ${h.usd}<div className="tya-small tya-muted">{fmtDateTime(h.at)}</div></div></li>
              ))}
            </ol>
          ) : <p className="tya-small tya-muted" style={{ margin: 0 }}>No price changes yet.</p>}
        </section>
      </aside>
    </div>
  );
}

interface StoreData {
  ready: boolean; todo: string[]; premiumPassages: number; premiumNeeded: number; razorpayKeys: boolean; webhookSecret: boolean;
  plans: { interval: string; inrPlan: string | null; usdPlan: string | null }[];
  addons: { key: string; name: string; active: boolean }[];
  codes: { code: string; kind: string; active: boolean; exists: boolean; redeemed: number }[];
}
interface SetupStep { step: string; result: "done" | "skipped" | "warning" | "failed"; detail: string }

/** Store health: whether the shop is ready, and one button that creates whatever is missing (safe to repeat). */
function StoreHealth({ webhookReady }: { webhookReady: boolean }) {
  const { data: d, error, reload } = useLoad<StoreData>("/api/admin/store");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<SetupStep[] | null>(null);
  if (!d) return error ? <ErrorNote error={error} retry={reload} /> : <Loading label="Checking the store…" />;
  const checks: [string, boolean, string][] = [
    ["Razorpay keys", d.razorpayKeys, d.razorpayKeys ? "set" : "missing in .env"],
    ["INR plans", d.plans.every((p) => p.inrPlan), `${d.plans.filter((p) => p.inrPlan).length} of ${d.plans.length}`],
    ["USD plans", d.plans.every((p) => p.usdPlan), `${d.plans.filter((p) => p.usdPlan).length} of ${d.plans.length}`],
    ["Premium passages", d.premiumPassages >= d.premiumNeeded, `${d.premiumPassages} (need ${d.premiumNeeded}+)`],
    ["Add-ons on sale", d.addons.some((a) => a.active), `${d.addons.filter((a) => a.active).length} of ${d.addons.length}`],
    ["Starter codes", d.codes.every((c) => c.exists), `${d.codes.filter((c) => c.exists).length} of ${d.codes.length}${d.codes.some((c) => c.exists && !c.active) ? ", paused" : ""}`],
    ["Webhook", webhookReady || d.webhookSecret, webhookReady || d.webhookSecret ? "set" : "after go-live"],
  ];
  const okCount = checks.filter((c) => c[1]).length;
  const pct = Math.round((okCount / checks.length) * 100);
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
      toast(r.data.message || "Done", r.data.steps.some((x) => x.result === "failed") ? "error" : "success");
      reload();
    } else if (r.data.message) toast(r.data.message, "error");
  };
  const icon = { done: <CheckCircle2 size={15} className="tya-ic-ok" />, skipped: <MinusCircle size={15} className="tya-ic-muted" />, warning: <AlertTriangle size={15} className="tya-ic-warn" />, failed: <XCircle size={15} className="tya-ic-bad" /> };
  return (
    <section className="tya-card tya-health">
      <div className="tya-health-head">
        <div className="tya-ring" style={{ ["--p" as string]: pct }} role="img" aria-label={`${okCount} of ${checks.length} checks passed`}>
          <span>{okCount}/{checks.length}</span>
        </div>
        <div>
          <h2 className="tya-card-title" style={{ margin: 0 }}>Store health</h2>
          {d.ready ? <Badge tone="green">ready to sell</Badge> : <Badge tone="amber">needs set-up</Badge>}
        </div>
      </div>
      <ul className="tya-checks">
        {checks.map(([label, ok, detail]) => (
          <li key={label} className={ok ? "is-ok" : "is-todo"}>
            {ok ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
            <span>{label}</span>
            <small>{detail}</small>
          </li>
        ))}
      </ul>
      <button className="th-btn th-btn-primary tya-full" disabled={busy} onClick={run}><Wand2 size={16} aria-hidden="true" /> {busy ? "Setting up…" : "Run set-up"}</button>
      <p className="tya-small tya-muted" style={{ margin: 0 }}>Same as <span className="tya-mono">store.mjs setup</span> on the server. Only adds what is missing.</p>
      {steps && (
        <ul className="tya-steps">
          {steps.map((x) => <li key={x.step}>{icon[x.result]}<div><b>{x.step}</b><div className="tya-small tya-muted">{x.detail}</div></div></li>)}
        </ul>
      )}
    </section>
  );
}

// ───────────────────────────── Add-ons ─────────────────────────────

interface AddonRow { _id: string; key: string; name: string; description: string; unlocks: string[]; priceInr: number; usd: number; durationDays: number; active: boolean; sortOrder: number; activeNow: number; sold: number }

const addonIcon = (a: AddonRow) => {
  if (a.unlocks.includes("premium_mocks")) return <FileText size={20} />;
  if (a.unlocks.includes("ai_boost")) return <Zap size={20} />;
  if (a.unlocks.includes("ad_free")) return <EyeOff size={20} />;
  return <Package size={20} />;
};

function AddonsTab() {
  const { data: d, error, reload } = useLoad<{ items: AddonRow[]; capabilities: { key: string; label: string }[]; usdRate: number }>("/api/admin/addons");
  const [edit, setEdit] = useState<AddonRow | "new" | null>(null);
  const [toggling, setToggling] = useState("");
  if (!d) return error ? <ErrorNote error={error} retry={reload} /> : <Loading label="Loading add-ons…" />;
  const onSale = d.items.filter((a) => a.active).length;
  const activeNow = d.items.reduce((n, a) => n + a.activeNow, 0);
  const sold = d.items.reduce((n, a) => n + a.sold, 0);
  const toggle = async (a: AddonRow) => {
    setToggling(a.key);
    const r = await adminCall(`/api/admin/addons/${a.key}`, { method: "PATCH", body: { active: !a.active } });
    setToggling("");
    if (r.ok) { toast(a.active ? `${a.name} taken off sale` : `${a.name} is on sale`); reload(); } else if (r.data.message) toast(r.data.message, "error");
  };
  return (
    <>
      <div className="tya-addon-bar">
        <div className="tya-addon-stats">
          <span><b>{onSale}</b> of {d.items.length} on sale</span>
          <span><b>{fmtNum(activeNow)}</b> active now</span>
          <span><b>{fmtNum(sold)}</b> sold in total</span>
        </div>
        <button className="th-btn th-btn-primary th-btn-sm" onClick={() => setEdit("new")}><Plus size={15} aria-hidden="true" /> New add-on</button>
      </div>
      <p className="tya-small tya-muted" style={{ margin: "0 0 0.9rem" }}>One-time purchases. Each add-on unlocks fixed abilities that the site enforces. Price and length changes apply to new purchases only.</p>
      <div className="tya-addon-cards">
        {d.items.map((a) => (
          <article key={a.key} className={`tya-addon-card${a.active ? "" : " is-off"}`}>
            <div className="tya-addon-card-top">
              <span className="tya-addon-card-icon" aria-hidden="true">{addonIcon(a)}</span>
              <button
                className={`tya-switch${a.active ? " is-on" : ""}`}
                role="switch"
                aria-checked={a.active}
                aria-label={`${a.name} on sale`}
                disabled={toggling === a.key}
                onClick={() => toggle(a)}
              >
                <span />{a.active ? "On sale" : "Off"}
              </button>
            </div>
            <h3>{a.name}</h3>
            <p className="tya-small tya-muted tya-addon-card-desc">{a.description}</p>
            <div className="tya-addon-card-price">₹{fmtNum(a.priceInr)}<small> / ${a.usd} · {a.durationDays ? `${a.durationDays} days` : "lifetime"}</small></div>
            <div className="tya-row" style={{ gap: "0.3rem", flexWrap: "wrap" }}>
              {a.unlocks.map((u) => <Badge key={u} tone="blue">{d.capabilities.find((c) => c.key === u)?.label || u}</Badge>)}
            </div>
            <div className="tya-addon-card-foot">
              <div className="tya-mini-stats"><span><b>{fmtNum(a.activeNow)}</b> active</span><span><b>{fmtNum(a.sold)}</b> sold</span></div>
              <button className="th-btn th-btn-sm" onClick={() => setEdit(a)}><Pencil size={14} aria-hidden="true" /> Edit</button>
            </div>
          </article>
        ))}
        <button className="tya-addon-new" onClick={() => setEdit("new")}>
          <Plus size={22} aria-hidden="true" />
          <span>New add-on</span>
          <small>Name, price, length and what it unlocks</small>
        </button>
      </div>
      {edit && <AddonModal row={edit === "new" ? null : edit} caps={d.capabilities} rate={d.usdRate} onClose={() => setEdit(null)} onDone={reload} />}
    </>
  );
}

function AddonModal({ row, caps, rate, onClose, onDone }: { row: AddonRow | null; caps: { key: string; label: string }[]; rate: number; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    key: row?.key || "", name: row?.name || "", description: row?.description || "", unlocks: row?.unlocks || ["premium_mocks"],
    priceInr: row?.priceInr || 99, durationDays: row?.durationDays ?? 30, active: row?.active ?? true, sortOrder: row?.sortOrder ?? 10,
  });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = row ? await adminCall(`/api/admin/addons/${row.key}`, { method: "PATCH", body: { ...f, key: undefined } }) : await adminCall("/api/admin/addons", { body: f });
    setBusy(false);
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
          <div className="tya-cap-pick">{caps.map((c) => (
            <label key={c.key} className={`tya-cap${f.unlocks.includes(c.key) ? " is-on" : ""}`}>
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
        <div className="tya-row" style={{ justifyContent: "flex-end" }}>
          <button className="th-btn" onClick={onClose}>Cancel</button>
          <button className="th-btn th-btn-primary" disabled={busy || !f.name || f.key.length < 3 || f.unlocks.length === 0} onClick={save}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </Modal>
  );
}

// ───────────────────────────── Subscribers ─────────────────────────────

interface SubRow { _id: string; name: string; email: string; createdAt: string; subscription: { status: string; plan: string; interval?: string; currency?: string; currentPeriodEnd?: string; cancelAtPeriodEnd?: boolean; razorpaySubscriptionId?: string; provider?: string } }

const daysLeft = (d?: string) => {
  if (!d) return "";
  const n = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  return n > 1 ? `in ${n} days` : n === 1 ? "tomorrow" : n === 0 ? "today" : `${-n} days ago`;
};

function SubscribersTab({ status, summary, onChanged }: { status: string; summary: Summary | null; onChanged: () => void }) {
  const initial: Record<string, string> = { sort: "subscription.currentPeriodEnd", dir: "asc" };
  if (status === "cancelling") initial.cancelling = "1";
  else if (status) initial.status = status;
  const list = useList<SubRow>("/api/admin/subscribers", initial);
  const [open, setOpen] = useState<string | null>(null);
  const chip = list.params.cancelling === "1" ? "cancelling" : list.params.status || "";
  const setChip = (v: string) => list.set(v === "cancelling" ? { cancelling: "1", status: "" } : { status: v, cancelling: "" });
  const cols: Column<SubRow>[] = [
    { key: "m", label: "Member", sort: "name", render: (u) => <Person name={u.name} sub={u.email} /> },
    { key: "s", label: "Status", render: (u) => <div className="tya-row" style={{ gap: "0.3rem" }}><StateBadge s={u.subscription.status} />{u.subscription.cancelAtPeriodEnd && <Badge tone="amber">cancelling</Badge>}</div> },
    {
      key: "i", label: "Plan", render: (u) => (
        <span className="tya-plan-pill">{u.subscription.interval || "—"}<b>{(u.subscription.currency || "").toUpperCase()}</b></span>
      ),
    },
    {
      key: "e", label: "Paid until / renews", sort: "subscription.currentPeriodEnd", render: (u) => (
        <div>{fmtDate(u.subscription.currentPeriodEnd)}<div className="tya-small tya-muted">{daysLeft(u.subscription.currentPeriodEnd)}</div></div>
      ),
    },
    { key: "r", label: "Razorpay id", render: (u) => <span className="tya-mono tya-small tya-muted">{u.subscription.razorpaySubscriptionId || ""}</span> },
  ];
  return (
    <>
      <Chips
        value={chip}
        onChange={setChip}
        options={[
          ["", "All", summary?.total],
          ["active", "Active", summary ? summary.active - summary.pastDue : undefined],
          ["trialing", "Free trial", summary?.trialing],
          ["cancelling", "Cancelling", summary?.cancelling],
          ["past_due", "Payment problem", summary?.pastDue],
          ["incomplete", "Not finished", summary?.incomplete],
          ["canceled", "Cancelled", summary?.canceled],
        ]}
      />
      <FilterBar list={list} search="Name, email or subscription id…">
        <Select label="Plan" value={list.params.interval || ""} onChange={(v) => list.set({ interval: v })} options={[["", "Any"], ["monthly", "Monthly"], ["yearly", "Yearly"]]} />
        <Select label="Currency" value={list.params.currency || ""} onChange={(v) => list.set({ currency: v })} options={[["", "Any"], ["inr", "INR"], ["usd", "USD"]]} />
        <DateRange label="Renews" list={list} name="renews" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={(u) => setOpen(u._id)} empty="No subscribers match. Clear the filters or pick another status." />
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} onChanged={() => { list.reload(); onChanged(); }} />}
    </>
  );
}

