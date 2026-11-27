"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { siteConfig } from "@/config/site";

export function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [needTotp, setNeedTotp] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const r = await api("/api/admin/auth/login", { body: { email, password, ...(needTotp ? { totp } : {}) } });
    setBusy(false);
    if (r.ok) router.push("/admin/dashboard");
    else if (r.data.code === "TOTP_REQUIRED") setNeedTotp(true);
    else setErr(r.data.message || "Sign-in failed.");
  };

  return (
    <div className="th-auth">
      <form className="th-auth-card" onSubmit={submit}>
        <h1><ShieldCheck size={26} aria-hidden="true" /> {siteConfig.name} admin</h1>
        <p className="th-auth-sub">Authorised staff only. All sign-ins are logged.</p>
        {err && <div className="th-form-error" role="alert">{err}</div>}
        <div className="th-field"><label className="th-label" htmlFor="a-email">Email</label><input id="a-email" className="th-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
        <div className="th-field"><label className="th-label" htmlFor="a-pw">Password</label><input id="a-pw" className="th-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></div>
        {needTotp && <div className="th-field"><label className="th-label" htmlFor="a-totp">Authenticator code</label><input id="a-totp" className="th-input th-otp" inputMode="numeric" maxLength={6} value={totp} onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))} autoComplete="one-time-code" autoFocus /></div>}
        <button className="th-btn th-btn-primary th-btn-block th-btn-lg" disabled={busy}>{busy ? "Signing in…" : needTotp ? "Verify" : "Sign in"}</button>
      </form>
    </div>
  );
}

export function AcceptInvite() {
  const params = useSearchParams();
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await api("/api/admin/invitations/accept", { body: { token: params.get("token") || "", name, password } });
    if (r.ok) router.push("/admin/login");
    else setErr(r.data.message || "Couldn't accept the invitation.");
  };
  return (
    <div className="th-auth">
      <form className="th-auth-card" onSubmit={submit}>
        <h1>Join the admin team</h1>
        {err && <div className="th-form-error">{err}</div>}
        <div className="th-field"><label className="th-label" htmlFor="i-name">Your name</label><input id="i-name" className="th-input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="th-field"><label className="th-label" htmlFor="i-pw">Password (12+ characters)</label><input id="i-pw" type="password" className="th-input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></div>
        <button className="th-btn th-btn-primary th-btn-block">Create admin account</button>
      </form>
    </div>
  );
}
