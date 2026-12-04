"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle, BadgeCheck, Check, CheckCircle2, CreditCard, Crown, FileText, Gift, Info, Lock, RefreshCw, Sparkles,
  Tag, Ticket, X, Zap, EyeOff,
} from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { confirmBox } from "@/lib/client/alerts";
import { formatPrice, type Currency, type Interval } from "@/lib/shared/pricing";

interface PlansResponse {
  provider: "razorpay" | "stripe";
  currency: Currency;
  free: { name: string; features: string[] };
  pro: { name: string; features: string[]; options: { interval: Interval; amount: number; available: boolean }[]; yearlySavingPercent: number };
}
interface Status {
  plan: string; status: string; interval: Interval | null; currency: Currency | null; currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean; provider: "razorpay" | "stripe"; isPro: boolean;
  perks?: { pro: boolean; proUntil: string | null; adFree: boolean; aiBoost: boolean; premiumMocks: boolean };
}
interface AddonsResponse {
  currency: Currency;
  addons: { key: string; name: string; description: string; unlocks: string[]; durationDays: number; amount: number }[];
  active: { kind: string; addonKey?: string | null; endsAt: string | null; source: string }[];
}
/** A discount / free-trial code the member entered; it is sent with the Pro checkout (the server checks it again). */
interface AppliedCode { code: string; kind: "discount" | "trial"; message: string; intervals: Interval[] }

const fmtDay = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const LOGIN = "/user/auth/login?next=/user/subscription";

function Note({ tone, icon, children, action }: { tone: "ok" | "info" | "warn" | "error"; icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  const def = tone === "ok" ? <CheckCircle2 size={18} /> : tone === "error" ? <AlertCircle size={18} /> : <Info size={18} />;
  return (
    <div className={`tp-note tp-note-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <span className="tp-note-icon" aria-hidden="true">{icon || def}</span>
      <div className="tp-note-body">{children}</div>
      {action}
    </div>
  );
}

const addonIcon = (key: string, unlocks: string[]) => {
  const k = `${key} ${unlocks.join(" ")}`.toLowerCase();
  if (k.includes("mock") || k.includes("passage")) return <FileText size={22} />;
  if (k.includes("ai")) return <Zap size={22} />;
  if (k.includes("ad")) return <EyeOff size={22} />;
  return <Sparkles size={22} />;
};

/**
 * Plans in the visitor's own currency (the server decides: India → INR, elsewhere → USD). After paying on Razorpay's
 * page the member comes back here; while a payment is pending this page re-checks every 5 s (the server asks Razorpay
 * directly, so it works before the webhook exists). v2.9.1: redesigned (styles in src/styles/plans.css, prefix tp-).
 */
export function SubscriptionClient() {
  const { user, refreshUser } = useAuth();
  const params = useSearchParams();
  const [plans, setPlans] = useState<PlansResponse | null>(null);
  const [plansErr, setPlansErr] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [interval, setInterval_] = useState<Interval>("monthly");
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const polls = useRef(0);
  const [addons, setAddons] = useState<AddonsResponse | null>(null);
  const [buying, setBuying] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState("");
  const [codeOk, setCodeOk] = useState("");
  const [applied, setApplied] = useState<AppliedCode | null>(null);

  const loadStatus = useCallback(async () => {
    if (!user) return null;
    const r = await api<Status>("/api/subscription/status");
    if (r.ok) setStatus(r.data);
    return r.ok ? r.data : null;
  }, [user]);
  const loadAddons = useCallback(() => {
    api<AddonsResponse>("/api/addons").then((r) => r.ok && setAddons(r.data));
  }, []);
  const loadPlans = useCallback(() => {
    setPlansErr("");
    api<PlansResponse>("/api/subscription/plans").then((r) => (r.ok ? setPlans(r.data) : setPlansErr(r.data.message || "Plans couldn't be loaded.")));
  }, []);

  useEffect(() => {
    loadPlans();
    loadStatus();
    loadAddons();
  }, [loadPlans, loadStatus, loadAddons]);

  // Back from an add-on payment: the add-on list asks Razorpay about open payments, so re-check a few times.
  useEffect(() => {
    if (params.get("addon") !== "paid") return;
    setInfo("Thank you! Your add-on switches on as soon as Razorpay confirms the payment (usually a few seconds).");
    const timers = [4000, 10000, 20000].map((ms) => setTimeout(() => { loadAddons(); refreshUser(); }, ms));
    return () => timers.forEach(clearTimeout);
  }, [params, loadAddons, refreshUser]);

  // Payment started but not confirmed yet → re-check every 5 s for up to 3 minutes.
  useEffect(() => {
    if (status?.status !== "incomplete" || polls.current >= 36) return;
    const t = setTimeout(async () => {
      polls.current += 1;
      const s = await loadStatus();
      if (s?.isPro) { setInfo("Pro is active — thank you! Ads are now switched off for you."); refreshUser(); }
    }, 5000);
    return () => clearTimeout(t);
  }, [status, loadStatus, refreshUser]);

  const checkout = async () => {
    setErr("");
    setBusy(true);
    const r = await api<{ url: string }>("/api/subscription/checkout", { body: { interval, ...(applied ? { code: applied.code } : {}) } });
    setBusy(false);
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else setErr(r.data.message || "Couldn't open checkout.");
  };
  const portal = async () => {
    const r = await api<{ url: string }>("/api/subscription/portal", { body: {} });
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else setErr(r.data.message || "Couldn't open billing.");
  };
  const cancel = async () => {
    if (!(await confirmBox("Cancel Pro?", "You keep Pro until the end of the current billing period. No further charges.", "Cancel subscription", true))) return;
    const r = await api("/api/subscription/cancel", { method: "POST" });
    if (r.ok) {
      setInfo(r.data.message || "Cancellation scheduled.");
      setStatus((s) => (s ? { ...s, cancelAtPeriodEnd: true } : s));
    } else setErr(r.data.message || "Couldn't cancel right now.");
  };
  const redeem = async () => {
    const code = codeInput.trim().toUpperCase().replace(/\s+/g, "");
    if (code.length < 4) { setCodeErr("Please enter the full code."); return; }
    setCodeErr(""); setCodeOk(""); setCodeBusy(true);
    const r = await api<{ kind: "gift" | "discount" | "trial"; code?: string; message: string; intervals?: Interval[] }>("/api/codes/redeem", { body: { code } });
    setCodeBusy(false);
    if (!r.ok) { setCodeErr(r.data.message || "Couldn't check that code. Please try again."); return; }
    setCodeInput("");
    if (r.data.kind === "gift") {
      setCodeOk(r.data.message);
      loadStatus(); loadAddons(); refreshUser();
      return;
    }
    const intervals = r.data.intervals || [];
    setApplied({ code: r.data.code || code, kind: r.data.kind, message: r.data.message, intervals });
    if (intervals.length === 1) setInterval_(intervals[0]!);
  };
  const buyAddon = async (key: string) => {
    setErr(""); setBuying(key);
    const r = await api<{ url: string }>("/api/addons/checkout", { body: { key } });
    setBuying("");
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else setErr(r.data.message || "Couldn't open the payment page.");
  };
  const recheck = async () => {
    polls.current = 0;
    const s = await loadStatus();
    if (s?.isPro) { setInfo("Pro is active."); refreshUser(); } else setInfo("No confirmed payment yet. If you just paid, this can take a minute.");
  };

  if (!plans) {
    return plansErr ? (
      <Note tone="error" action={<button className="th-btn th-btn-sm" onClick={loadPlans}><RefreshCw size={14} aria-hidden="true" /> Try again</button>}>{plansErr}</Note>
    ) : (
      <div className="tp-skeleton" aria-busy="true" aria-label="Loading plans"><div /><div /></div>
    );
  }

  const option = plans.pro.options.find((o) => o.interval === interval)!;
  const monthlyAmount = plans.pro.options.find((o) => o.interval === "monthly")?.amount || 0;
  const isPro = !!status?.isPro;
  const perks = status?.perks;
  const givenPro = !!perks?.pro && !isPro;
  const hasPro = isPro || givenPro;
  const result = params.get("checkout");
  const per = (i: Interval) => (i === "monthly" ? "/ month" : "/ year");
  const codeFitsInterval = !applied || !applied.intervals.length || applied.intervals.includes(interval);
  const activeAddon = (key: string) =>
    addons?.active.filter((g) => g.kind === "addon" && g.addonKey === key).sort((a, b) => (b.endsAt || "9").localeCompare(a.endsAt || "9"))[0];
  const perMonthOfYearly = interval === "yearly" && option.amount ? Math.round(option.amount / 12) : 0;

  return (
    <div className="tp-wrap">
      {/* ── messages ── */}
      <div className="tp-notes">
        {result === "cancelled" && <Note tone="warn">Checkout was cancelled. You haven’t been charged.</Note>}
        {status?.status === "incomplete" && !isPro && (
          <Note tone="info" icon={<RefreshCw size={18} />} action={<button className="th-btn th-btn-sm" onClick={recheck}>Check now</button>}>
            Waiting for the payment confirmation… this page checks again by itself. If you closed the payment page without paying, just start again below.
          </Note>
        )}
        {err && <Note tone="error">{err}</Note>}
        {info && <Note tone="ok">{info}</Note>}
        {givenPro && <Note tone="ok" icon={<Gift size={18} />}>You have Pro as a gift {perks?.proUntil ? `until ${fmtDay(perks.proUntil)}` : "for life"}. Enjoy!</Note>}
        {isPro && status?.cancelAtPeriodEnd && status.currentPeriodEnd && <Note tone="info">Pro is cancelled and ends on {fmtDay(status.currentPeriodEnd)}.</Note>}
      </div>

      {/* ── billing period ── */}
      {!hasPro && (
        <div className="tp-toggle" role="group" aria-label="Billing period">
          <button aria-pressed={interval === "monthly"} onClick={() => setInterval_("monthly")}>Monthly</button>
          <button aria-pressed={interval === "yearly"} onClick={() => setInterval_("yearly")}>
            Yearly {plans.pro.yearlySavingPercent > 0 && <span className="tp-save">Save {plans.pro.yearlySavingPercent}%</span>}
          </button>
        </div>
      )}

      {/* ── plans ── */}
      <div className="tp-plans">
        <section className="tp-card" aria-labelledby="plan-free">
          <div className="tp-card-head">
            <span className="tp-plan-icon tp-plan-icon-free" aria-hidden="true"><BadgeCheck size={22} /></span>
            <div>
              <h2 id="plan-free" className="tp-plan-name">{plans.free.name}</h2>
              <p className="tp-plan-tag">Everything you need to practise</p>
            </div>
          </div>
          <p className="tp-price">{formatPrice(0, plans.currency)}<span className="tp-price-per">forever</span></p>
          <ul className="tp-features">
            {plans.free.features.map((f) => <li key={f}><Check size={16} aria-hidden="true" /><span>{f}</span></li>)}
          </ul>
          <div className="tp-card-foot">
            {!hasPro ? <span className="tp-current">Your current plan</span> : <span className="tp-muted-line">Always included</span>}
          </div>
        </section>

        <section className="tp-card tp-card-pro" aria-labelledby="plan-pro">
          <span className="tp-ribbon">{hasPro ? "Your plan" : "Recommended"}</span>
          <div className="tp-card-head">
            <span className="tp-plan-icon tp-plan-icon-pro" aria-hidden="true"><Crown size={22} /></span>
            <div>
              <h2 id="plan-pro" className="tp-plan-name">{plans.pro.name}</h2>
              <p className="tp-plan-tag">Ad-free, focused practice</p>
            </div>
          </div>
          {hasPro ? (
            <p className="tp-price tp-price-active"><CheckCircle2 size={28} aria-hidden="true" /> Active</p>
          ) : (
            <p className="tp-price">
              {formatPrice(option.amount, plans.currency)}<span className="tp-price-per">{per(interval)}</span>
            </p>
          )}
          {!hasPro && (
            <p className="tp-price-sub">
              {interval === "yearly" && perMonthOfYearly
                ? <>That’s about {formatPrice(perMonthOfYearly, plans.currency)} a month{monthlyAmount ? <> — <s>{formatPrice(monthlyAmount, plans.currency)}</s></> : null}</>
                : "Billed monthly · cancel any time"}
            </p>
          )}
          {isPro && !status?.cancelAtPeriodEnd && status?.currentPeriodEnd && (
            <p className="tp-price-sub">{status.interval ? `${status.interval[0]!.toUpperCase()}${status.interval.slice(1)} · ` : ""}renews on {fmtDay(status.currentPeriodEnd)}</p>
          )}
          {givenPro && <p className="tp-price-sub">Gift {perks?.proUntil ? `· until ${fmtDay(perks.proUntil)}` : "· lifetime"}</p>}
          <ul className="tp-features">
            {plans.pro.features.map((f) => <li key={f}><Check size={16} aria-hidden="true" /><span>{f}</span></li>)}
          </ul>

          {applied && !hasPro && option.available && user && (
            <div className="tp-applied">
              <Tag size={16} aria-hidden="true" />
              <div>
                <b className="tp-applied-title"><strong>{applied.code}</strong> applied</b>
                <span>{applied.message}</span>
                {!codeFitsInterval && <span className="tp-applied-warn">This code is for the {applied.intervals.join(" / ")} plan — switch above to use it.</span>}
              </div>
              <button className="tp-icon-btn" onClick={() => setApplied(null)} aria-label={`Remove code ${applied.code}`}><X size={16} aria-hidden="true" /></button>
            </div>
          )}

          <div className="tp-card-foot">
            {isPro ? (
              <div className="tp-row">
                {status?.provider === "stripe" && <button className="th-btn" onClick={portal}>Manage billing</button>}
                {status?.provider === "razorpay" && !status.cancelAtPeriodEnd && <button className="th-btn" onClick={cancel}>Cancel subscription</button>}
              </div>
            ) : givenPro ? null : !option.available ? (
              <p className="tp-muted-line">{plans.currency === "usd" ? "Payments in US dollars aren’t available yet — please check back soon." : "This plan isn’t available yet."}</p>
            ) : user ? (
              <button className="th-btn th-btn-primary tp-cta" disabled={busy} onClick={checkout}>
                <CreditCard size={18} aria-hidden="true" />
                {busy
                  ? "Opening secure checkout…"
                  : status?.status === "incomplete"
                    ? "Didn’t finish paying? Start again"
                    : applied && codeFitsInterval
                      ? applied.kind === "trial" ? "Start free trial" : `Upgrade with ${applied.code}`
                      : `Upgrade to Pro — ${formatPrice(option.amount, plans.currency)}`}
              </button>
            ) : (
              <a className="th-btn th-btn-primary tp-cta" href={LOGIN}>Sign in to upgrade</a>
            )}
          </div>
        </section>
      </div>

      <p className="tp-trust">
        <Lock size={14} aria-hidden="true" />
        Prices in {plans.currency === "inr" ? "Indian rupees (₹)" : "US dollars ($)"} · Secure payments by{" "}
        {plans.provider === "razorpay" ? "Razorpay — UPI, cards, net banking" : "Stripe"} · Cancel any time
      </p>

      {/* ── code ── */}
      <section className="tp-code" aria-labelledby="code-h">
        <span className="tp-code-icon" aria-hidden="true"><Ticket size={22} /></span>
        <div className="tp-code-text">
          <h2 id="code-h">Have a code?</h2>
          <p>Gift codes switch on straight away. Discount and free-trial codes apply when you upgrade.</p>
        </div>
        {user ? (
          <form className="tp-code-form" onSubmit={(e) => { e.preventDefault(); redeem(); }}>
            <label htmlFor="promo-code" className="th-sr-only">Code</label>
            <input
              id="promo-code"
              className="th-input"
              value={codeInput}
              onChange={(e) => { setCodeInput(e.target.value.toUpperCase()); setCodeErr(""); }}
              placeholder="Enter code"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              aria-invalid={!!codeErr}
              aria-describedby={codeErr ? "promo-err" : undefined}
            />
            <button type="submit" className="th-btn th-btn-primary" disabled={codeBusy || !codeInput.trim()}>{codeBusy ? "Checking…" : "Apply"}</button>
          </form>
        ) : (
          <a className="th-btn" href={LOGIN}>Sign in to use a code</a>
        )}
        {(codeErr || codeOk || (applied && hasPro)) && (
          <div className="tp-code-msg">
            {codeErr && <p id="promo-err" className="tp-msg-error" role="alert"><AlertCircle size={16} aria-hidden="true" /> {codeErr}</p>}
            {codeOk && <p className="tp-msg-ok" role="status"><CheckCircle2 size={16} aria-hidden="true" /> {codeOk}</p>}
            {applied && hasPro && <p className="tp-muted-line">You already have Pro, so the {applied.code} code isn’t needed right now.</p>}
          </div>
        )}
      </section>

      {/* ── add-ons ── */}
      {addons && addons.addons.length > 0 && (
        <section className="tp-addons" aria-labelledby="addons-h">
          <div className="tp-section-head">
            <h2 id="addons-h"><Sparkles size={22} aria-hidden="true" /> Add-ons</h2>
            <p>One-time payments — no subscription. Buying again adds more days.</p>
          </div>
          <div className="tp-addon-grid">
            {addons.addons.map((a) => {
              const mine = activeAddon(a.key);
              return (
                <section key={a.key} className={`tp-addon${mine ? " tp-addon-owned" : ""}`} aria-labelledby={`addon-${a.key}`}>
                  <div className="tp-addon-top">
                    <span className="tp-addon-icon" aria-hidden="true">{addonIcon(a.key, a.unlocks)}</span>
                    <span className="tp-chip">{a.durationDays ? `${a.durationDays} days` : "Lifetime"}</span>
                  </div>
                  <h3 id={`addon-${a.key}`}>{a.name}</h3>
                  <p className="tp-addon-price">{formatPrice(a.amount, addons.currency)}<span> one-time</span></p>
                  <p className="tp-addon-desc">{a.description}</p>
                  {a.unlocks.length > 0 && (
                    <ul className="tp-features tp-features-sm">
                      {a.unlocks.map((u) => <li key={u}><Check size={14} aria-hidden="true" /><span>{u}</span></li>)}
                    </ul>
                  )}
                  <div className="tp-addon-foot">
                    {mine && <p className="tp-owned"><CheckCircle2 size={16} aria-hidden="true" /> Active{mine.endsAt ? ` until ${fmtDay(mine.endsAt)}` : " for life"}</p>}
                    {user ? (
                      (!mine || mine.endsAt) && (
                        <button className={`th-btn ${mine ? "" : "th-btn-primary"} tp-cta`} disabled={!!buying} onClick={() => buyAddon(a.key)}>
                          {buying === a.key ? "Opening…" : mine ? "Add more days" : `Buy for ${formatPrice(a.amount, addons.currency)}`}
                        </button>
                      )
                    ) : (
                      <a className="th-btn tp-cta" href={LOGIN}>Sign in to buy</a>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      )}

      {/* ── questions ── */}
      <section className="tp-faq" aria-labelledby="faq-h">
        <h2 id="faq-h">Questions</h2>
        <details>
          <summary>Does the free plan stay free?</summary>
          <p>Yes. Every typing test, exam preset and game stays free. Pro only removes ads and adds extras.</p>
        </details>
        <details>
          <summary>Can I cancel Pro?</summary>
          <p>Yes, any time from this page. You keep Pro until the end of the period you have paid for, and you are not charged again.</p>
        </details>
        <details>
          <summary>How do I pay?</summary>
          <p>{plans.provider === "razorpay" ? "Through Razorpay’s secure page: UPI, debit and credit cards or net banking. We never see your card details." : "Through Stripe’s secure checkout. We never see your card details."}</p>
        </details>
        <details>
          <summary>What are add-ons?</summary>
          <p>Small extras you buy once for a fixed number of days — no subscription and nothing renews automatically.</p>
        </details>
      </section>
    </div>
  );
}
