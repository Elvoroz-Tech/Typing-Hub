"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CreditCard, Gift, RefreshCw, Sparkles, Tag, X } from "lucide-react";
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

/**
 * Plans in the visitor's own currency (the server decides: India → INR, elsewhere → USD). After paying on Razorpay's
 * page the member comes back here; while a payment is pending this page re-checks every 5 s (the server asks Razorpay
 * directly, so it works before the webhook exists).
 */
export function SubscriptionClient() {
  const { user, refreshUser } = useAuth();
  const params = useSearchParams();
  const [plans, setPlans] = useState<PlansResponse | null>(null);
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

  const loadAddons = useCallback(() => {
    api<AddonsResponse>("/api/addons").then((r) => r.ok && setAddons(r.data));
  }, []);

  const loadStatus = useCallback(async () => {
    if (!user) return null;
    const r = await api<Status>("/api/subscription/status");
    if (r.ok) setStatus(r.data);
    return r.ok ? r.data : null;
  }, [user]);

  useEffect(() => {
    api<PlansResponse>("/api/subscription/plans").then((r) => r.ok && setPlans(r.data));
    loadStatus();
    loadAddons();
  }, [loadStatus, loadAddons]);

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

  if (!plans) return <div className="th-spinner" />;
  const option = plans.pro.options.find((o) => o.interval === interval)!;
  const isPro = !!status?.isPro;
  const result = params.get("checkout");
  const per = (i: Interval) => (i === "monthly" ? "/ month" : "/ year");
  const perks = status?.perks;
  const givenPro = !!perks?.pro && !isPro;
  const codeFitsInterval = !applied || !applied.intervals.length || applied.intervals.includes(interval);
  const activeAddon = (key: string) =>
    addons?.active.filter((g) => g.kind === "addon" && g.addonKey === key).sort((a, b) => (b.endsAt || "9").localeCompare(a.endsAt || "9"))[0];

  return (
    <>
      {result === "cancelled" && <div className="th-form-error">Checkout was cancelled. You haven’t been charged.</div>}
      {status?.status === "incomplete" && !isPro && (
        <div className="th-form-ok">
          Waiting for the payment confirmation… this page checks again by itself (if you closed the payment page without paying, just start again below).{" "}
          <button className="th-btn th-btn-sm" onClick={recheck}><RefreshCw size={14} aria-hidden="true" /> Check now</button>
        </div>
      )}
      {err && <div className="th-form-error">{err}</div>}
      {info && <div className="th-form-ok">{info}</div>}
      {isPro && status?.cancelAtPeriodEnd && status.currentPeriodEnd && (
        <div className="th-form-ok">Pro is cancelled and ends on {new Date(status.currentPeriodEnd).toLocaleDateString("en-IN")}.</div>
      )}
      {givenPro && (
        <div className="th-form-ok"><Gift size={16} aria-hidden="true" /> You have Pro as a gift {perks?.proUntil ? `until ${fmtDay(perks.proUntil)}` : "for life"}. Enjoy!</div>
      )}
      {isPro && !status?.cancelAtPeriodEnd && status?.currentPeriodEnd && (
        <p className="th-small th-muted">Pro{status.interval ? ` (${status.interval})` : ""} renews on {new Date(status.currentPeriodEnd).toLocaleDateString("en-IN")}.</p>
      )}
      <p className="th-small th-faint">
        Prices in {plans.currency === "inr" ? "Indian rupees (₹)" : "US dollars ($)"}. Payments are processed securely by{" "}
        {plans.provider === "razorpay" ? "Razorpay (UPI, cards, net banking)" : "Stripe"}.
      </p>
      {!isPro && (
        <div className="th-chips" style={{ marginBottom: "1rem" }} role="group" aria-label="Billing period">
          <button className="th-chip" aria-pressed={interval === "monthly"} onClick={() => setInterval_("monthly")}>Monthly</button>
          <button className="th-chip" aria-pressed={interval === "yearly"} onClick={() => setInterval_("yearly")}>
            Yearly{plans.pro.yearlySavingPercent > 0 ? ` (save ${plans.pro.yearlySavingPercent}%)` : ""}
          </button>
        </div>
      )}
      <div className="th-dash-grid">
        <section className="th-panel">
          <h2>{plans.free.name}</h2>
          <p className="th-kpi-val">{formatPrice(0, plans.currency)}</p>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.4rem" }}>
            {plans.free.features.map((f) => <li key={f}><Check size={16} aria-hidden="true" /> {f}</li>)}
          </ul>
          {!isPro && <span className="th-badge th-badge-pass">Your plan</span>}
        </section>
        <section className="th-panel">
          <h2>{plans.pro.name}</h2>
          <p className="th-kpi-val">{formatPrice(option.amount, plans.currency)}<span className="th-small th-muted"> {per(interval)}</span></p>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.4rem" }}>
            {plans.pro.features.map((f) => <li key={f}><Check size={16} aria-hidden="true" /> {f}</li>)}
          </ul>
          {applied && !isPro && !givenPro && option.available && user && (
            <div className="th-form-ok" style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
              <Tag size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ flex: 1 }}>
                <strong>{applied.code}</strong> — {applied.message}
                {!codeFitsInterval && <><br /><span className="th-small">This code is for the {applied.intervals.join(" / ")} plan — switch above to use it.</span></>}
              </span>
              <button className="th-btn th-btn-sm" onClick={() => setApplied(null)} aria-label="Remove code"><X size={14} aria-hidden="true" /></button>
            </div>
          )}
          {givenPro ? (
            <span className="th-badge th-badge-pass">Pro (gift){perks?.proUntil ? ` · until ${fmtDay(perks.proUntil)}` : ""}</span>
          ) : isPro ? (
            <>
              <span className="th-badge th-badge-pass">Your plan</span>
              {status?.provider === "stripe" && <button className="th-btn th-btn-sm" style={{ marginLeft: "0.5rem" }} onClick={portal}>Manage billing</button>}
              {status?.provider === "razorpay" && !status.cancelAtPeriodEnd && <button className="th-btn th-btn-sm" style={{ marginLeft: "0.5rem" }} onClick={cancel}>Cancel subscription</button>}
            </>
          ) : !option.available ? (
            <p className="th-small th-muted">{plans.currency === "usd" ? "Payments in US dollars aren’t available yet — please check back soon." : "This plan isn’t available yet."}</p>
          ) : user ? (
            <button className="th-btn th-btn-primary" disabled={busy} onClick={checkout}>
              <CreditCard size={16} aria-hidden="true" />{" "}
              {status?.status === "incomplete"
                ? "Didn’t finish paying? Start again"
                : applied && codeFitsInterval
                  ? applied.kind === "trial" ? "Start free trial" : `Upgrade to Pro with ${applied.code}`
                  : `Upgrade to Pro — ${formatPrice(option.amount, plans.currency)} ${per(interval)}`}
            </button>
          ) : (
            <a className="th-btn th-btn-primary" href="/user/auth/login?next=/user/subscription">Sign in to upgrade</a>
          )}
        </section>
      </div>

      <section className="th-panel" style={{ marginTop: "1rem" }} aria-labelledby="code-h">
        <h2 id="code-h" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><Gift size={20} aria-hidden="true" /> Have a code?</h2>
        <p className="th-small th-muted">Gift codes switch on straight away. Discount and free-trial codes are used when you upgrade to Pro.</p>
        {user ? (
          <form
            onSubmit={(e) => { e.preventDefault(); redeem(); }}
            style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}
          >
            <label htmlFor="promo-code" className="th-sr-only">Code</label>
            <input
              id="promo-code"
              className="th-input"
              style={{ flex: "1 1 200px", maxWidth: 320, textTransform: "uppercase", letterSpacing: "0.06em" }}
              value={codeInput}
              onChange={(e) => { setCodeInput(e.target.value); setCodeErr(""); }}
              placeholder="Enter your code"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              aria-invalid={!!codeErr}
              aria-describedby={codeErr ? "promo-err" : undefined}
            />
            <button type="submit" className="th-btn" disabled={codeBusy || !codeInput.trim()}>{codeBusy ? "Checking…" : "Apply"}</button>
          </form>
        ) : (
          <a className="th-btn th-btn-sm" href="/user/auth/login?next=/user/subscription">Sign in to use a code</a>
        )}
        {codeErr && <div id="promo-err" className="th-form-error" role="alert" style={{ marginTop: "0.75rem" }}>{codeErr}</div>}
        {codeOk && <div className="th-form-ok" role="status" style={{ marginTop: "0.75rem" }}>{codeOk}</div>}
        {applied && (isPro || givenPro) && <p className="th-small th-muted" style={{ marginTop: "0.75rem" }}>You already have Pro, so the {applied.code} code isn’t needed right now.</p>}
      </section>

      {addons && addons.addons.length > 0 && (
        <section style={{ marginTop: "1.5rem" }} aria-labelledby="addons-h">
          <h2 id="addons-h" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><Sparkles size={20} aria-hidden="true" /> Add-ons</h2>
          <p className="th-small th-muted">One-time payments, no subscription. Buying again adds more days.</p>
          <div className="th-dash-grid">
            {addons.addons.map((a) => {
              const mine = activeAddon(a.key);
              return (
                <section key={a.key} className="th-panel">
                  <h3 style={{ marginTop: 0 }}>{a.name}</h3>
                  <p className="th-kpi-val">
                    {formatPrice(a.amount, addons.currency)}
                    <span className="th-small th-muted"> {a.durationDays ? `for ${a.durationDays} days` : "lifetime"}</span>
                  </p>
                  <p className="th-small">{a.description}</p>
                  {a.unlocks.length > 0 && (
                    <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.3rem" }}>
                      {a.unlocks.map((u) => <li key={u} className="th-small"><Check size={14} aria-hidden="true" /> {u}</li>)}
                    </ul>
                  )}
                  {mine && <p><span className="th-badge th-badge-pass">Active{mine.endsAt ? ` until ${fmtDay(mine.endsAt)}` : " for life"}</span></p>}
                  {user ? (
                    (!mine || mine.endsAt) && (
                      <button className={mine ? "th-btn th-btn-sm" : "th-btn th-btn-primary"} disabled={!!buying} onClick={() => buyAddon(a.key)}>
                        <CreditCard size={16} aria-hidden="true" /> {buying === a.key ? "Opening…" : mine ? "Add more days" : `Buy — ${formatPrice(a.amount, addons.currency)}`}
                      </button>
                    )
                  ) : (
                    <a className="th-btn th-btn-sm" href="/user/auth/login?next=/user/subscription">Sign in to buy</a>
                  )}
                </section>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
