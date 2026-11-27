"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CreditCard } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { confirmBox } from "@/lib/client/alerts";

interface Plan { id: string; name: string; price: { usd: number; inr: number }; features: string[] }

export function SubscriptionClient() {
  const { user } = useAuth();
  const params = useSearchParams();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [status, setStatus] = useState<{ plan: string; status: string; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean; provider: "razorpay" | "stripe"; isPro: boolean } | null>(null);
  const [provider, setProvider] = useState<"razorpay" | "stripe">("razorpay");
  const [info, setInfo] = useState("");
  const [currency, setCurrency] = useState<"inr" | "usd">("inr");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ plans: Plan[]; provider: "razorpay" | "stripe" }>("/api/subscription/plans").then((r) => {
      if (r.ok) {
        setPlans(r.data.plans);
        setProvider(r.data.provider);
      }
    });
    if (user) api<typeof status & object>("/api/subscription/status").then((r) => r.ok && setStatus(r.data));
  }, [user]);

  const go = async (path: string, body?: unknown) => {
    setErr("");
    setBusy(true);
    const r = await api<{ url: string }>(path, { body: body ?? {} });
    setBusy(false);
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else setErr(r.data.message || "Couldn't open checkout.");
  };

  const cancel = async () => {
    if (!(await confirmBox("Cancel Pro?", "You keep Pro until the end of the current billing period. No further charges.", "Cancel subscription", true))) return;
    const r = await api("/api/subscription/cancel", { method: "POST" });
    if (r.ok) {
      setInfo(r.data.message || "Cancellation scheduled.");
      setStatus((s) => (s ? { ...s, cancelAtPeriodEnd: true } : s));
    } else setErr(r.data.message || "Couldn't cancel right now.");
  };
  const managedBy = status?.provider || provider;

  const result = params.get("checkout");
  return (
    <>
      {result === "success" && <div className="th-form-ok">Payment received — Pro activates as soon as the payment provider confirms it (usually a few seconds).</div>}
      {result === "cancelled" && <div className="th-form-error">Checkout was cancelled. You haven’t been charged.</div>}
      {err && <div className="th-form-error">{err}</div>}
      {info && <div className="th-form-ok">{info}</div>}
      {status?.isPro && status.cancelAtPeriodEnd && status.currentPeriodEnd && (
        <div className="th-form-ok">Pro is cancelled and ends on {new Date(status.currentPeriodEnd).toLocaleDateString("en-IN")}.</div>
      )}
      <p className="th-small th-faint">Payments are processed securely by {provider === "razorpay" ? "Razorpay (UPI, cards, net banking)" : "Stripe"}.</p>
      <div className="th-chips" style={{ marginBottom: "1rem" }}>
        <button className="th-chip" aria-pressed={currency === "inr"} onClick={() => setCurrency("inr")}>₹ INR</button>
        <button className="th-chip" aria-pressed={currency === "usd"} onClick={() => setCurrency("usd")}>$ USD</button>
      </div>
      <div className="th-dash-grid">
        {plans.map((p) => {
          const current = (status?.plan || "free") === p.id;
          return (
            <section key={p.id} className="th-panel">
              <h2>{p.name}</h2>
              <p className="th-kpi-val">{currency === "inr" ? `₹${p.price.inr}` : `$${p.price.usd}`}<span className="th-small th-muted"> / month</span></p>
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.4rem" }}>
                {p.features.map((f) => <li key={f}><Check size={16} aria-hidden="true" /> {f}</li>)}
              </ul>
              {current ? <span className="th-badge th-badge-pass">Your plan</span> : p.id === "pro" && (
                user ? <button className="th-btn th-btn-primary" disabled={busy} onClick={() => go("/api/subscription/checkout", { currency })}><CreditCard size={16} aria-hidden="true" /> Upgrade to Pro</button>
                  : <a className="th-btn th-btn-primary" href="/user/auth/login?next=/user/subscription">Sign in to upgrade</a>
              )}
              {current && p.id === "pro" && managedBy === "stripe" && <button className="th-btn th-btn-sm" style={{ marginLeft: "0.5rem" }} onClick={() => go("/api/subscription/portal")}>Manage billing</button>}
              {current && p.id === "pro" && managedBy === "razorpay" && !status?.cancelAtPeriodEnd && <button className="th-btn th-btn-sm" style={{ marginLeft: "0.5rem" }} onClick={cancel}>Cancel subscription</button>}
            </section>
          );
        })}
      </div>
    </>
  );
}
