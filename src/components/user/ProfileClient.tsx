"use client";

import { useEffect, useRef, useState } from "react";
import { A11yPanel } from "@/components/a11y/A11yPanel";
import { useRouter } from "next/navigation";
import { Camera, Download, Trash2, RotateCcw, LogOut, Save } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth, type ClientUser } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { toast, confirmBox } from "@/lib/client/alerts";
import { profileUpdateSchema, passwordSchema } from "@/lib/shared/validators";

type Tab = "account" | "preferences" | "accessibility" | "security" | "data";

export function ProfileClient() {
  const { user, setUser, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("account");
  if (!user) return <div className="th-empty">Sign in to manage your profile.</div>;
  return (
    <>
      <div className="th-tabs" role="tablist">
        {(["account", "preferences", "accessibility", "security", "data"] as Tab[]).map((t) => (
          <button key={t} role="tab" className="th-tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t === "data" ? "Your data" : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      {tab === "account" && <Account user={user} setUser={setUser} />}
      {tab === "preferences" && <Prefs user={user} setUser={setUser} />}
      {tab === "accessibility" && (
        <section className="th-panel" aria-label="Accessibility">
          <p className="th-muted" style={{ marginTop: 0 }}>These settings are saved on this device and apply to every page, the typing test and the games.</p>
          <A11yPanel />
        </section>
      )}
      {tab === "security" && <Security logout={logout} />}
      {tab === "data" && <DataTab setUser={setUser} logout={logout} />}
    </>
  );
}

function Account({ user, setUser }: { user: ClientUser; setUser: (u: ClientUser) => void }) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState((user as ClientUser & { phone?: string }).phone || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const save = async () => {
    setErr("");
    const v = profileUpdateSchema.safeParse({ name, phone });
    if (!v.success) return setErr(v.error.issues[0].message);
    setBusy(true);
    const r = await api<{ user: ClientUser }>("/api/user/profile", { method: "PATCH", body: v.data });
    setBusy(false);
    if (r.ok) { setUser(r.data.user); toast("Profile saved"); } else setErr(r.data.message || "Couldn't save.");
  };

  const upload = async (f: File) => {
    if (f.size > 2 * 1024 * 1024) return setErr("Image must be under 2 MB.");
    const fd = new FormData();
    fd.append("avatar", f);
    const r = await api<{ user: ClientUser }>("/api/user/profile/avatar", { form: fd });
    if (r.ok) { setUser(r.data.user); toast("Avatar updated"); } else setErr(r.data.message || "Upload failed.");
  };

  return (
    <section className="th-panel" style={{ maxWidth: 560 }}>
      {err && <div className="th-form-error">{err}</div>}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar} alt="" width={72} height={72} className="th-avatar" style={{ width: 72, height: 72 }} />
        ) : <span className="th-avatar th-avatar-initial" style={{ width: 72, height: 72, fontSize: "2rem" }}>{user.name[0]}</span>}
        <button className="th-btn th-btn-sm" onClick={() => file.current?.click()}><Camera size={16} aria-hidden="true" /> Change photo</button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      <div className="th-field"><label className="th-label" htmlFor="pf-name">Name</label><input id="pf-name" className="th-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></div>
      <div className="th-field"><label className="th-label" htmlFor="pf-email">Email</label><input id="pf-email" className="th-input" value={user.email} disabled /></div>
      <div className="th-field"><label className="th-label" htmlFor="pf-phone">Phone (optional)</label><input id="pf-phone" className="th-input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={16} /></div>
      <button className="th-btn th-btn-primary" onClick={save} disabled={busy}><Save size={16} aria-hidden="true" /> Save changes</button>
    </section>
  );
}

function Prefs({ user, setUser }: { user: ClientUser; setUser: (u: ClientUser) => void }) {
  const { setTheme } = useTheme();
  const p = user.preferences;
  const update = async (patch: Partial<ClientUser["preferences"]>) => {
    if (patch.theme) setTheme(patch.theme as "light" | "dark" | "system");
    const r = await api<{ user: ClientUser }>("/api/user/profile/preferences", { method: "PATCH", body: patch });
    if (r.ok) setUser(r.data.user);
  };
  return (
    <section className="th-panel" style={{ maxWidth: 640, display: "grid", gap: "1.25rem" }}>
      <fieldset className="th-ctl"><legend className="th-ctl-label">Theme</legend>
        <div className="th-chips">{(["system", "light", "dark"] as const).map((t) => <button key={t} className="th-chip" aria-pressed={p.theme === t} onClick={() => update({ theme: t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
      </fieldset>
      <fieldset className="th-ctl"><legend className="th-ctl-label">Default typing language</legend>
        <div className="th-chips"><button className="th-chip" aria-pressed={p.defaultLanguage === "english"} onClick={() => update({ defaultLanguage: "english" })}>English</button><button className="th-chip th-hindi" aria-pressed={p.defaultLanguage === "hindi"} onClick={() => update({ defaultLanguage: "hindi" })}>हिंदी</button></div>
      </fieldset>
      <fieldset className="th-ctl"><legend className="th-ctl-label">Hindi keyboard I use</legend>
        <div className="th-chips">{(["inscript", "remington"] as const).map((k) => <button key={k} className="th-chip" aria-pressed={p.keyboardLayout === k} onClick={() => update({ keyboardLayout: k })}>{k === "inscript" ? "Inscript (Mangal)" : "Remington (Kruti Dev)"}</button>)}</div>
      </fieldset>
      <fieldset className="th-ctl"><legend className="th-ctl-label">Guides</legend>
        <div className="th-chips"><button className="th-chip" aria-pressed={p.handGuide} onClick={() => update({ handGuide: !p.handGuide })}>Finger guide</button><button className="th-chip" aria-pressed={p.sound} onClick={() => update({ sound: !p.sound })}>Key sounds</button></div>
      </fieldset>
    </section>
  );
}

function Security({ logout }: { logout: () => Promise<void> }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState("");
  const [sessions, setSessions] = useState<{ id: string; current: boolean; device: string; ip: string; lastUsedAt: string }[]>([]);
  useEffect(() => { api<{ sessions: typeof sessions }>("/api/user/profile/sessions").then((r) => r.ok && setSessions(r.data.sessions)); }, []);

  const change = async () => {
    setErr("");
    const v = passwordSchema.safeParse(next);
    if (!v.success) return setErr(v.error.issues[0].message);
    const r = await api("/api/user/profile/password", { body: { currentPassword: cur, newPassword: next } });
    if (r.ok) { setCur(""); setNext(""); toast("Password changed"); } else setErr(r.data.message || "Couldn't change password.");
  };
  const signOutOthers = async () => {
    const r = await api("/api/user/profile/sessions", { method: "DELETE" });
    if (r.ok) { setSessions((s) => s.filter((x) => x.current)); toast("Other devices signed out"); }
  };
  return (
    <div className="th-dash-grid">
      <section className="th-panel">
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Change password</h2>
        {err && <div className="th-form-error">{err}</div>}
        <div className="th-field"><label className="th-label" htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" className="th-input" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></div>
        <div className="th-field"><label className="th-label" htmlFor="pw-new">New password</label><input id="pw-new" type="password" className="th-input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></div>
        <button className="th-btn th-btn-primary" onClick={change}>Update password</button>
      </section>
      <section className="th-panel">
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Signed-in devices</h2>
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 1rem", display: "grid", gap: "0.5rem" }}>
          {sessions.map((s) => (
            <li key={s.id} className="th-small"><strong>{s.current ? "This device" : "Other device"}</strong> — {s.device.slice(0, 60)}<br /><span className="th-faint">IP {s.ip} · last active {new Date(s.lastUsedAt).toLocaleString("en-IN")}</span></li>
          ))}
        </ul>
        <div className="th-chips">
          <button className="th-btn th-btn-sm" onClick={signOutOthers}>Sign out other devices</button>
          <button className="th-btn th-btn-sm" onClick={() => logout()}><LogOut size={14} aria-hidden="true" /> Sign out here</button>
        </div>
      </section>
    </div>
  );
}

function DataTab({ setUser, logout }: { setUser: (u: ClientUser) => void; logout: () => Promise<void> }) {
  const router = useRouter();
  const reset = async () => {
    if (!(await confirmBox("Reset all statistics?", "This permanently deletes your test history, XP, achievements and leaderboard entries.", "Reset everything", true))) return;
    const r = await api<{ user: ClientUser }>("/api/user/profile/stats-reset", { body: { confirm: "RESET" } });
    if (r.ok) { setUser(r.data.user); toast("Statistics reset"); }
  };
  const del = async () => {
    if (!(await confirmBox("Delete your account?", "Sign-in is disabled immediately and everything is erased after 30 days. Contact support within 30 days to restore it.", "Delete my account", true))) return;
    const password = window.prompt("Enter your password to confirm (leave empty if you only use Google sign-in):") ?? "";
    const r = await api("/api/user/profile/account", { method: "DELETE", body: { password: password || undefined, confirm: "DELETE" } });
    if (r.ok) { await logout(); router.push("/"); } else toast(r.data.message || "Couldn't delete the account.", "error");
  };
  return (
    <section className="th-panel" style={{ maxWidth: 640, display: "grid", gap: "1rem" }}>
      <div><h2 style={{ fontSize: "var(--th-fs-lg)" }}>Download your data</h2><p className="th-muted th-small">Your profile and every test result as a JSON file.</p><a className="th-btn" href="/api/user/profile/export"><Download size={16} aria-hidden="true" /> Download</a></div>
      <div><h2 style={{ fontSize: "var(--th-fs-lg)" }}>Reset statistics</h2><p className="th-muted th-small">Start fresh while keeping your account.</p><button className="th-btn" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Reset statistics</button></div>
      <div><h2 style={{ fontSize: "var(--th-fs-lg)" }}>Delete account</h2><p className="th-muted th-small">Permanent after 30 days.</p><button className="th-btn th-btn-danger" onClick={del}><Trash2 size={16} aria-hidden="true" /> Delete account</button></div>
    </section>
  );
}
