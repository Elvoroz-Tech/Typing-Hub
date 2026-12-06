"use client";

import { useState } from "react";
import { Plus, Trash2, Sparkles, Check, X, Crown, ExternalLink, Mail, CalendarDays, FileText, Award } from "lucide-react";
import type { AdminSection } from "../types";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";
import { EXAMS } from "@/data/exams";
import { EXAM_EVENT_TYPES } from "@/lib/shared/adminSchemas";
import { PageHeader, DataTable, FilterBar, Select, DateRange, useList, Drawer, Modal, Badge, StateBadge, Chips, fmtDate, fmtDateTime, type Column } from "../ui";

// ── Exam calendar ────────────────────────────────────────────────────────────────────────────────────
interface Ev { _id: string; examId: string; examName: string; eventType: string; eventDate: string; description?: string; officialLink?: string; isActive: boolean }

export function CalendarPage() {
  const list = useList<Ev>("/api/admin/exam-calendar", { sort: "eventDate", dir: "desc" });
  const [add, setAdd] = useState(false);
  const toggle = async (e: Ev) => { await api(`/api/admin/exam-calendar/${e._id}`, { method: "PATCH", body: { isActive: !e.isActive } }); list.reload(); };
  const del = async (e: Ev) => {
    if (!(await confirmBox("Delete this event?", "It disappears from the public calendar.", "Delete", true))) return;
    const r = await api(`/api/admin/exam-calendar/${e._id}`, { method: "DELETE" });
    if (r.ok) list.reload();
  };
  const cols: Column<Ev>[] = [
    { key: "d", label: "Date", sort: "eventDate", render: (e) => <span className="tya-nowrap">{fmtDate(e.eventDate)}</span> },
    { key: "x", label: "Exam", sort: "examName", render: (e) => <strong>{e.examName}</strong> },
    { key: "t", label: "Type", sort: "eventType", render: (e) => <Badge>{e.eventType}</Badge> },
    { key: "desc", label: "Description", render: (e) => <span className="tya-small">{e.description}{e.officialLink && <> <a href={e.officialLink} target="_blank" rel="noopener noreferrer" onClick={(x) => x.stopPropagation()}><ExternalLink size={12} /></a></>}</span> },
    { key: "v", label: "Visible", render: (e) => <button className="tya-chip" aria-pressed={e.isActive} onClick={(x) => { x.stopPropagation(); toggle(e); }}>{e.isActive ? "Shown" : "Hidden"}</button> },
    { key: "del", label: "", align: "right", render: (e) => <button className="th-icon-btn" aria-label="Delete" onClick={(x) => { x.stopPropagation(); del(e); }}><Trash2 size={16} /></button> },
  ];
  return (
    <>
      <PageHeader title="Exam calendar" sub="Dates shown on the public exam calendar." actions={<button className="th-btn th-btn-primary th-btn-sm" onClick={() => setAdd(true)}><Plus size={15} /> Add event</button>} />
      <FilterBar list={list} search="Exam or description…">
        <Select label="Exam" value={list.params.exam || ""} onChange={(v) => list.set({ exam: v })} options={[["", "All exams"], ...EXAMS.map((e) => [e.id, e.shortName] as [string, string])]} />
        <Select label="Type" value={list.params.type || ""} onChange={(v) => list.set({ type: v })} options={[["", "Any"], ...EXAM_EVENT_TYPES.map((t) => [t, t] as [string, string])]} />
        <Select label="Visible" value={list.params.visible || ""} onChange={(v) => list.set({ visible: v })} options={[["", "Any"], ["yes", "Shown"], ["no", "Hidden"]]} />
        <DateRange label="Date" list={list} name="date" />
      </FilterBar>
      <DataTable list={list} columns={cols} empty="No events." />
      {add && <AddEventModal onClose={() => setAdd(false)} onDone={list.reload} />}
    </>
  );
}

function AddEventModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ examId: EXAMS[0]?.id || "", examName: EXAMS[0]?.shortName || "", eventType: EXAM_EVENT_TYPES[0] as string, eventDate: "", description: "", officialLink: "" });
  const add = async () => {
    const r = await api("/api/admin/exam-calendar", { body: { ...f, officialLink: f.officialLink || "" } });
    if (r.ok) { toast("Event added"); onDone(); onClose(); } else toast(r.data.message || "Failed", "error");
  };
  return (
    <Modal title="Add an event" onClose={onClose}>
      <div className="tya-form">
        <div className="tya-form-row">
          <label className="tya-field">Exam<select value={f.examId} onChange={(e) => { const x = EXAMS.find((z) => z.id === e.target.value); setF({ ...f, examId: e.target.value, examName: x?.shortName || f.examName }); }}>{EXAMS.map((e) => <option key={e.id} value={e.id}>{e.shortName}</option>)}</select></label>
          <label className="tya-field">Type<select value={f.eventType} onChange={(e) => setF({ ...f, eventType: e.target.value })}>{EXAM_EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
          <label className="tya-field">Date<input type="date" value={f.eventDate} onChange={(e) => setF({ ...f, eventDate: e.target.value })} /></label>
        </div>
        <label className="tya-field">Short description<input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} /></label>
        <label className="tya-field">Official link (https://…)<input value={f.officialLink} onChange={(e) => setF({ ...f, officialLink: e.target.value })} /></label>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn" onClick={onClose}>Cancel</button><button className="th-btn th-btn-primary" disabled={!f.eventDate} onClick={add}>Add event</button></div>
      </div>
    </Modal>
  );
}

// ── Enquiries ────────────────────────────────────────────────────────────────────────────────────────
interface Enq { _id: string; name: string; email: string; subject: string; message: string; status: string; createdAt: string }

export function EnquiriesPage() {
  const list = useList<Enq>("/api/admin/enquiries", { sort: "createdAt", dir: "desc" });
  const [open, setOpen] = useState<Enq | null>(null);
  const counts = (list.data?.counts || {}) as Record<string, number>;
  const mark = async (e: Enq, status: string) => {
    await api(`/api/admin/enquiries/${e._id}`, { method: "PATCH", body: { status } });
    setOpen((o) => (o && o._id === e._id ? { ...o, status } : o));
    list.reload();
  };
  const cols: Column<Enq>[] = [
    { key: "s", label: "Subject", render: (e) => <div><strong>{e.subject}</strong><div className="tya-small tya-muted" style={{ maxWidth: 520, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.message}</div></div> },
    { key: "f", label: "From", sort: "name", render: (e) => <span className="tya-small">{e.name}<div className="tya-muted">{e.email}</div></span> },
    { key: "st", label: "Status", sort: "status", render: (e) => <StateBadge s={e.status} /> },
    { key: "d", label: "Received", sort: "createdAt", render: (e) => <span className="tya-small tya-nowrap">{fmtDateTime(e.createdAt)}</span> },
  ];
  return (
    <>
      <PageHeader title="Enquiries" sub="Messages from the contact form." />
      <Chips
        value={list.params.status || ""}
        onChange={(v) => list.set({ status: v })}
        options={[["", "All"], ["new", "New", counts.new || 0], ["read", "Read", counts.read || 0], ["replied", "Replied", counts.replied || 0], ["spam", "Spam", counts.spam || 0]]}
      />
      <FilterBar list={list} search="Name, email, subject or message…">
        <DateRange label="Received" list={list} name="received" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={(e) => { setOpen(e); if (e.status === "new") mark(e, "read"); }} empty="No enquiries." />
      {open && (
        <Drawer title={open.subject} onClose={() => setOpen(null)}>
          <p className="tya-small tya-muted">{open.name} · <a href={`mailto:${open.email}`}>{open.email}</a> · {fmtDateTime(open.createdAt)}</p>
          <section className="tya-card tya-card-flat"><p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{open.message}</p></section>
          <div className="tya-row">
            <a className="th-btn th-btn-primary th-btn-sm" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`} onClick={() => mark(open, "replied")}><Mail size={14} /> Reply by email</a>
            <Chips value={open.status} onChange={(s) => mark(open, s)} options={[["new", "New"], ["read", "Read"], ["replied", "Replied"], ["spam", "Spam"]]} />
          </div>
        </Drawer>
      )}
    </>
  );
}

// ── Passages ─────────────────────────────────────────────────────────────────────────────────────────
interface PassageRow { _id: string; kind: string; style: string; language: string; title?: string; text: string; status: string; source: string; month?: string | null; premium?: boolean; uses?: number; createdAt: string }

export function PassagesPage() {
  const list = useList<PassageRow>("/api/admin/passages", { status: "pending", sort: "createdAt", dir: "desc" });
  const [gen, setGen] = useState(false);
  const [ca, setCa] = useState(false);
  const [open, setOpen] = useState<PassageRow | null>(null);
  const patch = async (p: PassageRow, body: Record<string, unknown>) => {
    const r = await api("/api/admin/passages", { method: "PATCH", body: { id: p._id, ...body } });
    if (r.ok) { list.reload(); setOpen((o) => (o && o._id === p._id ? { ...o, ...body } : o)); } else toast(r.data.message || "Failed", "error");
  };
  const del = async (p: PassageRow) => {
    if (!(await confirmBox("Delete this passage?", "This cannot be undone.", "Delete", true))) return;
    await api(`/api/admin/passages?id=${p._id}`, { method: "DELETE" });
    setOpen(null);
    list.reload();
  };
  const cols: Column<PassageRow>[] = [
    { key: "t", label: "Passage", render: (p) => <div><strong>{p.title || `${p.style} passage`}</strong>{p.premium && <> <Badge tone="amber"><Crown size={11} /> premium</Badge></>}<div className={`tya-small tya-muted ${p.language === "hindi" ? "th-hindi" : ""}`} style={{ maxWidth: 560, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.text}</div></div> },
    { key: "k", label: "Kind", render: (p) => <span className="tya-small">{p.kind}{p.month ? ` · ${p.month}` : ""}</span> },
    { key: "l", label: "Language", sort: "language", render: (p) => p.language },
    { key: "s", label: "Style", sort: "style", render: (p) => <span className="tya-small">{p.style}</span> },
    { key: "src", label: "Source", render: (p) => <span className="tya-small">{p.source}</span> },
    { key: "u", label: "Uses", sort: "uses", align: "right", render: (p) => p.uses ?? 0 },
    { key: "st", label: "Status", render: (p) => <StateBadge s={p.status} /> },
    { key: "d", label: "Added", sort: "createdAt", render: (p) => <span className="tya-small">{fmtDate(p.createdAt)}</span> },
  ];
  return (
    <>
      <PageHeader
        title="Passages"
        sub="Exam passages and current affairs. AI-made passages wait here until approved. “Premium” ones go only to Exam Mock Pack members."
        actions={<>
          <button className="th-btn th-btn-sm" onClick={() => setCa(true)}><Plus size={15} /> Current affairs</button>
          <button className="th-btn th-btn-primary th-btn-sm" onClick={() => setGen(true)}><Sparkles size={15} /> Generate</button>
        </>}
      />
      <Chips value={list.params.status || ""} onChange={(v) => list.set({ status: v })} options={[["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"], ["", "All"]]} />
      <FilterBar list={list} search="Title or text…">
        <Select label="Kind" value={list.params.kind || ""} onChange={(v) => list.set({ kind: v })} options={[["", "Any"], ["exam", "Exam"], ["current-affairs", "Current affairs"]]} />
        <Select label="Language" value={list.params.language || ""} onChange={(v) => list.set({ language: v })} options={[["", "Any"], ["english", "English"], ["hindi", "Hindi"]]} />
        <Select label="Style" value={list.params.style || ""} onChange={(v) => list.set({ style: v })} options={[["", "Any"], ...["official", "legal", "general", "news", "data", "medical"].map((s) => [s, s] as [string, string])]} />
        <Select label="Source" value={list.params.source || ""} onChange={(v) => list.set({ source: v })} options={[["", "Any"], ["admin", "Admin"], ["claude", "Claude"], ["openai", "OpenAI"], ["generator", "Generator"]]} />
        <Select label="Premium" value={list.params.premium || ""} onChange={(v) => list.set({ premium: v })} options={[["", "Any"], ["yes", "Premium only"], ["no", "Free only"]]} />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={setOpen} empty="Nothing here." />
      {open && (
        <Drawer title={open.title || `${open.style} passage`} onClose={() => setOpen(null)} wide>
          <div className="tya-row"><StateBadge s={open.status} /><Badge>{open.kind}</Badge><Badge>{open.language}</Badge><Badge>{open.source}</Badge>{open.premium && <Badge tone="amber">premium</Badge>}</div>
          <section className="tya-card tya-card-flat"><p className={open.language === "hindi" ? "th-hindi" : undefined} style={{ whiteSpace: "pre-wrap", margin: 0 }}>{open.text}</p></section>
          <div className="tya-row">
            {open.status !== "approved" && <button className="th-btn th-btn-sm th-btn-primary" onClick={() => patch(open, { status: "approved" })}><Check size={15} /> Approve</button>}
            {open.status !== "rejected" && <button className="th-btn th-btn-sm" onClick={() => patch(open, { status: "rejected" })}><X size={15} /> Reject</button>}
            <button className="th-btn th-btn-sm" onClick={() => patch(open, { premium: !open.premium })}><Crown size={15} /> {open.premium ? "Make free" : "Make premium"}</button>
            <button className="th-btn th-btn-sm th-btn-danger" onClick={() => del(open)}><Trash2 size={15} /> Delete</button>
          </div>
        </Drawer>
      )}
      {gen && <GenerateModal onClose={() => setGen(false)} onDone={() => { list.set({ status: "pending" }); list.reload(); }} />}
      {ca && <CurrentAffairsModal onClose={() => setCa(false)} onDone={list.reload} />}
    </>
  );
}

function GenerateModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [g, setG] = useState({ style: "official", language: "english", count: 3, words: 250 });
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const r = await api<{ created: { source: string }[] }>("/api/admin/ai/generate", { body: g });
    setBusy(false);
    toast(r.ok ? `${r.data.created.length} passages created (${[...new Set(r.data.created.map((c) => c.source))].join(", ")})` : r.data.message || "Failed", r.ok ? "success" : "error");
    if (r.ok) { onDone(); onClose(); }
  };
  return (
    <Modal title={<><Sparkles size={18} /> Generate exam passages</>} onClose={onClose}>
      <p className="tya-small tya-muted">Uses Claude → OpenAI when a key exists, otherwise the template generator. New passages wait for your approval.</p>
      <div className="tya-form-row">
        <label className="tya-field">Style<select value={g.style} onChange={(e) => setG({ ...g, style: e.target.value })}>{["official", "legal", "general", "data", "medical"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="tya-field">Language<select value={g.language} onChange={(e) => setG({ ...g, language: e.target.value })}><option value="english">english</option><option value="hindi">hindi</option></select></label>
        <label className="tya-field">How many (1–10)<input type="number" min={1} max={10} value={g.count} onChange={(e) => setG({ ...g, count: Number(e.target.value) })} /></label>
        <label className="tya-field">Words (80–600)<input type="number" min={80} max={600} value={g.words} onChange={(e) => setG({ ...g, words: Number(e.target.value) })} /></label>
      </div>
      <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn" onClick={onClose}>Cancel</button><button className="th-btn th-btn-primary" disabled={busy} onClick={run}>{busy ? "Generating…" : "Generate"}</button></div>
    </Modal>
  );
}

function CurrentAffairsModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [ca, setCa] = useState({ title: "", text: "", language: "english", month: new Date().toISOString().slice(0, 7), facts: "" });
  const save = async () => {
    const facts = ca.facts.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p.length === 6).map((p) => ({ q: p[0]!, options: p.slice(1, 5), answer: Math.max(0, Math.min(3, Number(p[5]) - 1)) }));
    const r = await api("/api/admin/passages", { body: { kind: "current-affairs", style: "news", language: ca.language, title: ca.title || undefined, text: ca.text, facts, month: ca.month } });
    toast(r.ok ? "Saved" : r.data.message || "Failed", r.ok ? "success" : "error");
    if (r.ok) { onDone(); onClose(); }
  };
  return (
    <Modal title="Add current-affairs passage" onClose={onClose} wide>
      <div className="tya-form">
        <label className="tya-field">Title<input value={ca.title} onChange={(e) => setCa({ ...ca, title: e.target.value })} /></label>
        <label className="tya-field">Passage text (80+ characters)<textarea rows={6} value={ca.text} onChange={(e) => setCa({ ...ca, text: e.target.value })} /></label>
        <label className="tya-field">Quiz facts, one per line: Question | A | B | C | D | correct (1–4)<textarea rows={3} value={ca.facts} onChange={(e) => setCa({ ...ca, facts: e.target.value })} /></label>
        <div className="tya-form-row">
          <label className="tya-field">Language<select value={ca.language} onChange={(e) => setCa({ ...ca, language: e.target.value })}><option value="english">english</option><option value="hindi">hindi</option></select></label>
          <label className="tya-field">Month<input type="month" value={ca.month} onChange={(e) => setCa({ ...ca, month: e.target.value })} /></label>
        </div>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn" onClick={onClose}>Cancel</button><button className="th-btn th-btn-primary" disabled={ca.text.length < 80} onClick={save}>Save</button></div>
      </div>
    </Modal>
  );
}

// ── Certificates ─────────────────────────────────────────────────────────────────────────────────────
interface CertRow { _id: string; code: string; name: string; kind: string; examName: string; netWpm: number; accuracy: number; issuedAt: string; revoked: boolean }

export function CertificatesPage() {
  const list = useList<CertRow>("/api/admin/certificates", { sort: "issuedAt", dir: "desc" });
  const toggle = async (c: CertRow) => {
    if (!c.revoked && !(await confirmBox("Revoke this certificate?", "Its verify page will show it as revoked.", "Revoke", true))) return;
    const r = await api("/api/admin/certificates", { method: "PATCH", body: { code: c.code, revoked: !c.revoked, reason: c.revoked ? undefined : "Revoked by admin" } });
    if (r.ok) list.reload(); else toast(r.data.message || "Failed", "error");
  };
  const cols: Column<CertRow>[] = [
    { key: "c", label: "Code", sort: "code", render: (c) => <a className="tya-mono" href={`/verify/${c.code}`} target="_blank" rel="noopener">{c.code}</a> },
    { key: "n", label: "Name", sort: "name", render: (c) => c.name },
    { key: "k", label: "Test", render: (c) => <span className="tya-small">{c.examName || c.kind}</span> },
    { key: "w", label: "Net WPM", sort: "netWpm", align: "right", render: (c) => c.netWpm },
    { key: "a", label: "Accuracy", sort: "accuracy", align: "right", render: (c) => `${c.accuracy}%` },
    { key: "i", label: "Issued", sort: "issuedAt", render: (c) => <span className="tya-small">{fmtDate(c.issuedAt)}</span> },
    { key: "s", label: "State", render: (c) => <StateBadge s={c.revoked ? "revoked" : "active"} /> },
    { key: "x", label: "", align: "right", render: (c) => <button className="th-btn th-btn-sm" onClick={() => toggle(c)}>{c.revoked ? "Restore" : "Revoke"}</button> },
  ];
  return (
    <>
      <PageHeader title="Certificates" sub="Practice certificates issued to members." />
      <FilterBar list={list} search="Code, name or exam…">
        <Select label="State" value={list.params.revoked || ""} onChange={(v) => list.set({ revoked: v })} options={[["", "Any"], ["no", "Valid"], ["yes", "Revoked"]]} />
        <Select label="Test" value={list.params.kind || ""} onChange={(v) => list.set({ kind: v })} options={[["", "Any"], ["practice", "Practice"], ["exam", "Exam"], ["drill", "Drill"], ["daily", "Daily"]]} />
        <label className="tya-field">Min net WPM<input type="number" min={0} style={{ width: 100 }} value={list.params.minWpm || ""} onChange={(e) => list.set({ minWpm: e.target.value })} /></label>
        <DateRange label="Issued" list={list} name="issued" />
      </FilterBar>
      <DataTable list={list} columns={cols} empty="No certificates." />
    </>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  { id: "calendar", label: "Exam calendar", group: "Content", order: 10, icon: CalendarDays, description: "Dates shown on the public exam calendar.", keywords: ["events", "dates"], render: () => <CalendarPage /> },
  { id: "passages", label: "Passages", group: "Content", order: 20, icon: FileText, description: "Typing passages: approve, reject, premium, AI generate.", keywords: ["text", "content"], render: () => <PassagesPage /> },
  { id: "certificates", label: "Certificates", group: "Content", order: 30, icon: Award, description: "Issued certificates: revoke / restore, verify.", render: () => <CertificatesPage /> },
  {
    id: "enquiries", label: "Enquiries", group: "Inbox & security", order: 10, icon: Mail, description: "Messages from the contact form.", keywords: ["contact", "inbox", "messages"],
    badge: { url: "/api/admin/enquiries?limit=10", pick: (d) => Number((d.counts as Record<string, number> | undefined)?.new || 0) },
    render: () => <EnquiriesPage />,
  },
];
