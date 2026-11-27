"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, LogIn, UserPlus, KeyRound, MailCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth, type ClientUser } from "@/components/providers/AuthProvider";
import { loginSchema, signupSchema, otpSchema, emailSchema, passwordSchema } from "@/lib/shared/validators";
import { features, siteConfig } from "@/config/site";

function safeNext(n: string | null) {
  // Only same-site relative paths (prevents open redirects like //evil.com).
  return n && /^\/(?!\/)[\w\-/?=&%.]*$/.test(n) ? n : "/";
}

function PasswordInput({ id, value, onChange, autoComplete, invalid }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; invalid?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="th-pw">
      <input id={id} className="th-input" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={invalid} required maxLength={128} />
      <button type="button" className="th-icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

function GoogleButton() {
  if (!features.googleLogin) return null;
  return (
    <>
      <div className="th-auth-divider">or</div>
      <a className="th-btn th-btn-block" href="/api/user/auth/google">Continue with Google</a>
    </>
  );
}

const GOOGLE_ERRORS: Record<string, string> = {
  google_disabled: "Google sign-in isn't available right now.",
  google_failed: "Google sign-in didn't complete. Please try again.",
  google_state: "That sign-in link expired. Please try again.",
  google_unverified: "Your Google email isn't verified.",
  account_deleted: "This account was deleted. Contact support to restore it.",
  account_disabled: "This account is disabled. Contact support.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(GOOGLE_ERRORS[params.get("error") || ""] || "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const v = loginSchema.safeParse({ email, password });
    if (!v.success) return setError(v.error.issues[0].message);
    setBusy(true);
    const r = await api<{ user: ClientUser; code?: string }>("/api/user/auth/login", { body: v.data });
    setBusy(false);
    if (r.ok) {
      setUser(r.data.user);
      router.push(safeNext(params.get("next")));
    } else if (r.data.code === "EMAIL_NOT_VERIFIED") {
      router.push(`/user/auth/verification?email=${encodeURIComponent(v.data.email)}`);
    } else setError(r.data.message || "Sign-in failed.");
  };

  return (
    <form className="th-auth-card" onSubmit={submit} noValidate>
      <h1>Welcome back</h1>
      <p className="th-auth-sub">Sign in to keep your progress, streaks and exam history on every device.</p>
      {error && <div className="th-form-error" role="alert">{error}</div>}
      <div className="th-field">
        <label className="th-label" htmlFor="email">Email</label>
        <input id="email" className="th-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
      </div>
      <div className="th-field">
        <label className="th-label" htmlFor="password">Password</label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        <Link href="/user/auth/forgot-password" className="th-hint">Forgot your password?</Link>
      </div>
      <button className="th-btn th-btn-primary th-btn-block th-btn-lg" disabled={busy}>
        <LogIn size={18} aria-hidden="true" /> {busy ? "Signing in…" : "Sign in"}
      </button>
      <GoogleButton />
      <p className="th-auth-alt">New to {siteConfig.name}? <Link href="/user/auth/signup">Create a free account</Link></p>
    </form>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const s = useMemo(() => strength(password), [password]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const v = signupSchema.safeParse({ name, email, password });
    if (!v.success) return setError(v.error.issues[0].message);
    if (!agree) return setError("Please accept the terms and privacy policy to continue.");
    setBusy(true);
    const r = await api<{ email: string }>("/api/user/auth/signup", { body: v.data });
    setBusy(false);
    if (r.ok) router.push(`/user/auth/verification?email=${encodeURIComponent(v.data.email)}`);
    else setError(r.data.message || "Couldn't create your account.");
  };

  return (
    <form className="th-auth-card" onSubmit={submit} noValidate>
      <h1>Create your account</h1>
      <p className="th-auth-sub">Free forever. Save results, unlock achievements and climb the exam leaderboards.</p>
      {error && <div className="th-form-error" role="alert">{error}</div>}
      <div className="th-field">
        <label className="th-label" htmlFor="name">Full name</label>
        <input id="name" className="th-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
      </div>
      <div className="th-field">
        <label className="th-label" htmlFor="email">Email</label>
        <input id="email" className="th-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
      </div>
      <div className="th-field">
        <label className="th-label" htmlFor="password">Password</label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <div className="th-pw-meter" aria-hidden="true"><span style={{ width: `${(s / 5) * 100}%`, background: s < 3 ? "var(--th-ribbon)" : s < 4 ? "var(--th-marigold)" : "var(--th-leaf)" }} /></div>
        <span className="th-hint">At least 8 characters with uppercase, lowercase and a number.</span>
      </div>
      <label className="th-hint" style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", marginBottom: "1rem", fontSize: "var(--th-fs-sm)" }}>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I agree to the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.</span>
      </label>
      <button className="th-btn th-btn-primary th-btn-block th-btn-lg" disabled={busy}>
        <UserPlus size={18} aria-hidden="true" /> {busy ? "Creating…" : "Create account"}
      </button>
      <GoogleButton />
      <p className="th-auth-alt">Already have an account? <Link href="/user/auth/login">Sign in</Link></p>
    </form>
  );
}

export function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const [email, setEmail] = useState(params.get("email") || "");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!emailSchema.safeParse(email).success) return setError("Enter the email you signed up with.");
    if (!otpSchema.safeParse(otp).success) return setError("Enter the 6-digit code from your email.");
    setBusy(true);
    const r = await api<{ user: ClientUser }>("/api/user/auth/verify-email", { body: { email, otp } });
    setBusy(false);
    if (r.ok) {
      setUser(r.data.user);
      router.push("/");
    } else setError(r.data.message || "That code didn't work.");
  };

  const resend = async () => {
    setError("");
    const r = await api("/api/user/auth/send-email-otp", { body: { email } });
    setInfo(r.ok ? "A new code is on its way. Check spam if you don't see it." : r.data.message || "Couldn't resend right now.");
    setCooldown(60);
  };

  return (
    <form className="th-auth-card" onSubmit={submit} noValidate>
      <h1><MailCheck size={26} aria-hidden="true" /> Check your email</h1>
      <p className="th-auth-sub">We sent a 6-digit code to <strong>{email || "your email"}</strong>. It expires in 10 minutes.</p>
      {error && <div className="th-form-error" role="alert">{error}</div>}
      {info && <div className="th-form-ok" role="status">{info}</div>}
      {!params.get("email") && (
        <div className="th-field">
          <label className="th-label" htmlFor="email">Email</label>
          <input id="email" className="th-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
      )}
      <div className="th-field">
        <label className="th-label" htmlFor="otp">Verification code</label>
        <input id="otp" className="th-input th-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
      </div>
      <button className="th-btn th-btn-primary th-btn-block th-btn-lg" disabled={busy}>{busy ? "Verifying…" : "Verify and continue"}</button>
      <p className="th-auth-alt">
        Didn’t get it?{" "}
        <button type="button" className="th-btn th-btn-ghost th-btn-sm" onClick={resend} disabled={cooldown > 0 || !email}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!emailSchema.safeParse(email).success) return setError("Enter a valid email address.");
    setBusy(true);
    const r = await api("/api/user/auth/forgot-password", { body: { email } });
    setBusy(false);
    if (r.ok) {
      setInfo(r.data.message || "Check your email for a code.");
      setStep("reset");
    } else setError(r.data.message || "Please try again.");
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!otpSchema.safeParse(otp).success) return setError("Enter the 6-digit code.");
    const p = passwordSchema.safeParse(password);
    if (!p.success) return setError(p.error.issues[0].message);
    setBusy(true);
    const r = await api("/api/user/auth/reset-password", { body: { email, otp, password } });
    setBusy(false);
    if (r.ok) router.push("/user/auth/login?reset=1");
    else setError(r.data.message || "That didn't work.");
  };

  return (
    <form className="th-auth-card" onSubmit={step === "email" ? send : reset} noValidate>
      <h1><KeyRound size={26} aria-hidden="true" /> Reset password</h1>
      <p className="th-auth-sub">{step === "email" ? "Enter your account email and we'll send you a reset code." : "Enter the code from your email and choose a new password."}</p>
      {error && <div className="th-form-error" role="alert">{error}</div>}
      {info && step === "reset" && <div className="th-form-ok" role="status">{info}</div>}
      {step === "email" ? (
        <div className="th-field">
          <label className="th-label" htmlFor="email">Email</label>
          <input id="email" className="th-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      ) : (
        <>
          <div className="th-field">
            <label className="th-label" htmlFor="otp">Reset code</label>
            <input id="otp" className="th-input th-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="th-field">
            <label className="th-label" htmlFor="password">New password</label>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
          </div>
        </>
      )}
      <button className="th-btn th-btn-primary th-btn-block th-btn-lg" disabled={busy}>{busy ? "Please wait…" : step === "email" ? "Send reset code" : "Set new password"}</button>
      <p className="th-auth-alt"><Link href="/user/auth/login">Back to sign in</Link></p>
    </form>
  );
}
