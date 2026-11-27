"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { api } from "@/lib/client/api";
import { contactSchema } from "@/lib/shared/validators";

export function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", subject: "", message: "", website: "" });
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const v = contactSchema.safeParse(f);
    if (!v.success) return setErr(v.error.issues[0].message);
    setBusy(true);
    const r = await api("/api/contact", { body: v.data });
    setBusy(false);
    if (r.ok) { setOk(r.data.message || "Sent!"); setF({ name: "", email: "", subject: "", message: "", website: "" }); }
    else setErr(r.data.message || "Couldn't send your message.");
  };

  return (
    <form className="th-panel" onSubmit={submit} noValidate>
      {err && <div className="th-form-error" role="alert">{err}</div>}
      {ok && <div className="th-form-ok" role="status">{ok}</div>}
      <div className="th-field"><label className="th-label" htmlFor="c-name">Name</label><input id="c-name" className="th-input" value={f.name} onChange={set("name")} autoComplete="name" maxLength={100} /></div>
      <div className="th-field"><label className="th-label" htmlFor="c-email">Email</label><input id="c-email" type="email" className="th-input" value={f.email} onChange={set("email")} autoComplete="email" maxLength={254} /></div>
      <div className="th-field"><label className="th-label" htmlFor="c-subject">Subject</label><input id="c-subject" className="th-input" value={f.subject} onChange={set("subject")} maxLength={150} /></div>
      <div className="th-field"><label className="th-label" htmlFor="c-msg">Message</label><textarea id="c-msg" className="th-textarea" value={f.message} onChange={set("message")} maxLength={4000} /></div>
      {/* honeypot: hidden from people and screen readers */}
      <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} name="website" />
      <button className="th-btn th-btn-primary" disabled={busy}><Send size={16} aria-hidden="true" /> {busy ? "Sending…" : "Send message"}</button>
    </form>
  );
}
