"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CreditCard, RefreshCw } from "lucide-react";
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
}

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

  const loadStatus = useCallback(async () => {
    if (!user) return null;
    const r = await api<Status>("/api/subscription/status");
    if (r.ok) setStatus(r.data);
    return r.ok ? r.data : null;
  }, [user]);

  useEffect(() => {
    api<PlansResponse>("/api/subscription/plans").then((r) => r.ok && setPlans(r.data));
    loadStatus();
  }, [loadStatus]);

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
    const r = await api<{ url: string }>("/api/subscription/checkout", { body: { interval } });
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
          {isPro ? (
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
              {status?.status === "incomplete" ? "Didn’t finish paying? Start again" : `Upgrade to Pro — ${formatPrice(option.amount, plans.currency)} ${per(interval)}`}
            </button>
          ) : (
            <a className="th-btn th-btn-primary" href="/user/auth/login?next=/user/subscription">Sign in to upgrade</a>
          )}
        </section>
      </div>
    </>
  );
}
