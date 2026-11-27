"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Users, Download, ClipboardList, LogIn } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { EXAMS, examById, examLanguages } from "@/data/exams";

interface Assignment { _id: string; title: string; examId: string; language: string; dueAt?: string | null }
interface TeachBatch { _id: string; name: string; institute?: string; code: string; members: number; assignments: Assignment[] }
interface JoinedBatch { _id: string; name: string; institute?: string; assignments: Assignment[] }
interface Results { batch: { name: string; code: string; members: number }; rows: { assignment: Assignment; students: { name: string; best: number | null; passed: boolean; attempts: number }[] }[] }

export function InstituteClient() {
  const { user, loading } = useAuth();
  const { L } = useI18n();
  const [teach, setTeach] = useState<TeachBatch[]>([]);
  const [joined, setJoined] = useState<JoinedBatch[]>([]);
  const [name, setName] = useState("");
  const [inst, setInst] = useState("");
  const [code, setCode] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [res, setRes] = useState<Results | null>(null);
  const [asg, setAsg] = useState({ title: "", examId: "ssc_chsl", language: "english", dueAt: "" });

  const load = useCallback(() => api<{ teach: TeachBatch[]; joined: JoinedBatch[] }>("/api/institutes/batches").then((r) => { if (r.ok) { setTeach(r.data.teach); setJoined(r.data.joined); } }), []);
  useEffect(() => { if (user) void load(); }, [user, load]);
  useEffect(() => { if (open) void api<Results>(`/api/institutes/batches/${open}/results`).then((r) => r.ok && setRes(r.data)); else setRes(null); }, [open]);

  if (loading) return <div className="th-spinner" />;
  if (!user) return <p><Link className="th-btn th-btn-primary" href="/user/auth/login"><LogIn size={16} /> {L("Sign in to create or join a batch", "बैच बनाने या जुड़ने के लिए साइन इन करें")}</Link></p>;

  const csv = () => {
    if (!res) return;
    const lines = ["assignment,student,best_net_wpm,passed,attempts", ...res.rows.flatMap((r) => r.students.map((s) => [r.assignment.title, s.name, s.best ?? "", s.passed ? "yes" : "no", s.attempts].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${res.batch.name}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="th-hk">
      <div className="th-hk-grid">
        <section className="th-panel th-gap-top" style={{ display: "grid", gap: "0.5rem" }}>
          <h2 style={{ marginTop: 0 }}><Users size={18} /> {L("Join a batch (students)", "बैच से जुड़ें (विद्यार्थी)")}</h2>
          <form style={{ display: "flex", gap: "0.4rem" }} onSubmit={async (e) => { e.preventDefault(); const r = await api<{ name: string }>("/api/institutes/join", { body: { code } }); toast(r.ok ? L(`Joined ${r.data.name}`, `${r.data.name} से जुड़ गए`) : r.data.message || "Failed", r.ok ? "success" : "error"); if (r.ok) { setCode(""); load(); } }}>
            <input className="th-input" placeholder="ABC234" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} />
            <button className="th-btn th-btn-primary">{L("Join", "जुड़ें")}</button>
          </form>
          {joined.map((b) => (
            <div key={b._id} className="th-panel-flat" style={{ padding: "0.6rem" }}>
              <strong>{b.name}</strong> {b.institute && <span className="th-faint">· {b.institute}</span>}
              <ul>
                {b.assignments.map((a) => {
                  const e = examById(a.examId);
                  return <li key={a._id}><Link href={e ? `/exams/${e.slug}` : "/exams"}>{a.title}</Link> <span className="th-faint">· {e?.shortName} · {a.language}{a.dueAt ? ` · ${L("due", "अंतिम तिथि")} ${new Date(a.dueAt).toLocaleDateString("en-IN")}` : ""}</span></li>;
                })}
                {b.assignments.length === 0 && <li className="th-faint">{L("No tests assigned yet.", "अभी कोई टेस्ट नहीं दिया गया।")}</li>}
              </ul>
            </div>
          ))}
        </section>
        <section className="th-panel th-gap-top" style={{ display: "grid", gap: "0.5rem" }}>
          <h2 style={{ marginTop: 0 }}><Plus size={18} /> {L("Create a batch (teachers)", "बैच बनाएँ (शिक्षक)")}</h2>
          <input className="th-input" placeholder={L("Batch name, e.g. SSC Morning 2027", "बैच का नाम, जैसे SSC सुबह 2027")} value={name} onChange={(e) => setName(e.target.value)} />
          <input className="th-input" placeholder={L("Institute name (optional)", "संस्थान का नाम (वैकल्पिक)")} value={inst} onChange={(e) => setInst(e.target.value)} />
          <button className="th-btn th-btn-primary" onClick={async () => { const r = await api<{ code: string }>("/api/institutes/batches", { body: { name, institute: inst || undefined } }); toast(r.ok ? L(`Batch created. Join code: ${r.data.code}`, `बैच बन गया। जुड़ने का कोड: ${r.data.code}`) : r.data.message || "Failed", r.ok ? "success" : "error"); if (r.ok) { setName(""); setInst(""); load(); } }} disabled={name.trim().length < 2}>{L("Create", "बनाएँ")}</button>
        </section>
      </div>

      {teach.map((b) => (
        <section key={b._id} className="th-panel th-gap-top">
          <div className="th-report-head">
            <h3 style={{ margin: 0 }}>{b.name} <span className="th-faint th-small">· {L("code", "कोड")} <strong>{b.code}</strong> · {b.members} {L("students", "विद्यार्थी")}</span></h3>
            <button className="th-btn th-btn-sm" onClick={() => setOpen(open === b._id ? null : b._id)}><ClipboardList size={15} /> {open === b._id ? L("Hide", "छिपाएँ") : L("Assignments & results", "असाइनमेंट और परिणाम")}</button>
          </div>
          {open === b._id && (
            <div style={{ display: "grid", gap: "0.6rem", marginTop: "0.6rem" }}>
              <div className="th-exam-setup-row">
                <input className="th-input" placeholder={L("Title", "शीर्षक")} value={asg.title} onChange={(e) => setAsg({ ...asg, title: e.target.value })} />
                <select className="th-input" value={asg.examId} onChange={(e) => setAsg({ ...asg, examId: e.target.value, language: examLanguages(examById(e.target.value)!)[0]! })}>{EXAMS.map((e) => <option key={e.id} value={e.id}>{e.shortName}</option>)}</select>
                <select className="th-input" value={asg.language} onChange={(e) => setAsg({ ...asg, language: e.target.value })}>{examLanguages(examById(asg.examId)!).map((l) => <option key={l}>{l}</option>)}</select>
                <input className="th-input" type="date" value={asg.dueAt} onChange={(e) => setAsg({ ...asg, dueAt: e.target.value })} />
                <button className="th-btn" onClick={async () => { const r = await api(`/api/institutes/batches/${b._id}/assignments`, { body: { title: asg.title, examId: asg.examId, language: asg.language, dueAt: asg.dueAt ? new Date(`${asg.dueAt}T23:59:00`).toISOString() : undefined } }); toast(r.ok ? "Assigned" : r.data.message || "Failed", r.ok ? "success" : "error"); if (r.ok) { setOpen(null); setTimeout(() => setOpen(b._id), 50); load(); } }} disabled={asg.title.trim().length < 2}><Plus size={15} /> {L("Assign", "दें")}</button>
              </div>
              {res && res.rows.map((r) => (
                <div key={r.assignment._id} className="th-table-wrap">
                  <strong>{r.assignment.title}</strong>
                  <table className="th-table">
                    <thead><tr><th>{L("Student", "विद्यार्थी")}</th><th>{L("Best net WPM", "सर्वश्रेष्ठ नेट WPM")}</th><th>{L("Passed", "पास")}</th><th>{L("Attempts", "प्रयास")}</th></tr></thead>
                    <tbody>{r.students.map((s, i) => <tr key={i}><td>{s.name}</td><td>{s.best ?? "—"}</td><td>{s.passed ? "✓" : "—"}</td><td>{s.attempts}</td></tr>)}</tbody>
                  </table>
                </div>
              ))}
              {res && res.rows.length > 0 && <button className="th-btn th-btn-sm" onClick={csv}><Download size={15} /> CSV</button>}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
