"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Sparkles, Check, X, Trash2, Plus, Search } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";

interface AiStatus {
  enabled: boolean;
  mode: string;
  providers: { id: string; model: string }[];
  breakers: { id: string; up: boolean; downUntil: string | null; failures: number; reason: string | null }[];
  budget: { used: number; limit: number };
  cache: { entries: number; hits: number };
  limits: Record<string, { limit: number; windowSec: number }>;
}

export function AiTab() {
  const [s, setS] = useState<AiStatus | null>(null);
  const load = useCallback(() => api<AiStatus>("/api/admin/ai").then((r) => r.ok && setS(r.data)), []);
  useEffect(() => void load(), [load]);
  if (!s) return <div className="th-spinner" />;
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <section className="th-panel">
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>AI status</h2>
        {s.enabled ? (
          <p>Mode: <strong>auto</strong> — providers in order: {s.providers.map((p) => `${p.id} (${p.model})`).join(" → ")} → fallback.</p>
        ) : (
          <p><strong>Fallback only.</strong> No ANTHROPIC_API_KEY / OPENAI_API_KEY is set (or AI_MODE=off). Every feature uses its built-in non-AI engine — nothing is broken. Add a key and redeploy to enable AI.</p>
        )}
        {s.breakers.length > 0 && (
          <ul>
            {s.breakers.map((b) => (
              <li key={b.id}>
                {b.id}: {b.up ? "✅ working" : `⛔ paused until ${new Date(b.downUntil!).toLocaleString("en-IN")} (${b.reason})`}
              </li>
            ))}
          </ul>
        )}
        <p>Today&apos;s provider calls: <strong>{s.budget.used}</strong> / {s.budget.limit} · Cache: {s.cache.entries} answers, {s.cache.hits} hits</p>
        <details>
          <summary>Per-user limits</summary>
          <ul>{Object.entries(s.limits).map(([k, v]) => <li key={k}>{k}: {v.limit} per {Math.round(v.windowSec / 60)} min</li>)}</ul>
        </details>
        <div className="th-results-actions" style={{ justifyContent: "flex-start" }}>
          <button className="th-btn th-btn-sm" onClick={load}><RefreshCw size={15} /> Refresh</button>
          {s.enabled && (
            <button className="th-btn th-btn-sm" onClick={async () => { const r = await api("/api/admin/ai", { body: { action: "reset-breakers" } }); toast(r.ok ? "Breakers reset" : "Failed", r.ok ? "success" : "error"); load(); }}>
              Reset paused providers (after topping up credit)
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

interface PassageRow { _id: string; kind: string; style: string; language: string; title?: string; text: string; status: string; source: string; month?: string | null; createdAt: string }

export function PassagesTab() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [rows, setRows] = useState<PassageRow[]>([]);
  const [gen, setGen] = useState({ style: "official", language: "english", count: 3, words: 250 });
  const [busy, setBusy] = useState(false);
  const [ca, setCa] = useState({ title: "", text: "", language: "english", month: new Date().toISOString().slice(0, 7), facts: "" });
  const load = useCallback(() => api<{ items: PassageRow[] }>(`/api/admin/passages?status=${status}`).then((r) => r.ok && setRows(r.data.items)), [status]);
  useEffect(() => void load(), [load]);

  const setRow = async (id: string, st: string) => {
    const r = await api("/api/admin/passages", { method: "PATCH", body: { id, status: st } });
    if (r.ok) load();
    else toast(r.data.message || "Failed", "error");
  };

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <section className="th-panel" style={{ display: "grid", gap: "0.6rem" }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}><Sparkles size={18} /> Generate exam passages</h2>
        <p className="th-small th-muted">Uses Claude → OpenAI when a key exists, otherwise the template generator. New passages are <strong>pending</strong> until you approve them.</p>
        <div className="th-exam-setup-row">
          <select className="th-input" value={gen.style} onChange={(e) => setGen({ ...gen, style: e.target.value })}>{["official", "legal", "general", "data", "medical"].map((x) => <option key={x}>{x}</option>)}</select>
          <select className="th-input" value={gen.language} onChange={(e) => setGen({ ...gen, language: e.target.value })}><option value="english">english</option><option value="hindi">hindi</option></select>
          <input className="th-input" type="number" min={1} max={10} value={gen.count} onChange={(e) => setGen({ ...gen, count: Number(e.target.value) })} style={{ width: 80 }} />
          <input className="th-input" type="number" min={80} max={600} value={gen.words} onChange={(e) => setGen({ ...gen, words: Number(e.target.value) })} style={{ width: 100 }} />
          <button className="th-btn th-btn-primary" disabled={busy} onClick={async () => { setBusy(true); const r = await api<{ created: { source: string }[] }>("/api/admin/ai/generate", { body: gen }); setBusy(false); toast(r.ok ? `${r.data.created.length} passages created (${[...new Set(r.data.created.map((c) => c.source))].join(", ")})` : r.data.message || "Failed", r.ok ? "success" : "error"); setStatus("pending"); load(); }}>
            {busy ? "Generating…" : "Generate"}
          </button>
        </div>
      </section>

      <section className="th-panel" style={{ display: "grid", gap: "0.5rem" }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}><Plus size={18} /> Add current-affairs passage</h2>
        <input className="th-input" placeholder="Title" value={ca.title} onChange={(e) => setCa({ ...ca, title: e.target.value })} />
        <textarea className="th-input" rows={5} placeholder="Passage text (80+ characters)" value={ca.text} onChange={(e) => setCa({ ...ca, text: e.target.value })} />
        <textarea className="th-input" rows={3} placeholder={"Quiz facts, one per line:  Question | option A | option B | option C | option D | correct (1-4)"} value={ca.facts} onChange={(e) => setCa({ ...ca, facts: e.target.value })} />
        <div className="th-exam-setup-row">
          <select className="th-input" value={ca.language} onChange={(e) => setCa({ ...ca, language: e.target.value })}><option value="english">english</option><option value="hindi">hindi</option></select>
          <input className="th-input" type="month" value={ca.month} onChange={(e) => setCa({ ...ca, month: e.target.value })} />
          <button
            className="th-btn th-btn-primary"
            onClick={async () => {
              const facts = ca.facts.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p.length === 6).map((p) => ({ q: p[0]!, options: p.slice(1, 5), answer: Math.max(0, Math.min(3, Number(p[5]) - 1)) }));
              const r = await api("/api/admin/passages", { body: { kind: "current-affairs", style: "news", language: ca.language, title: ca.title || undefined, text: ca.text, facts, month: ca.month } });
              toast(r.ok ? "Saved" : r.data.message || "Failed", r.ok ? "success" : "error");
              if (r.ok) setCa({ ...ca, title: "", text: "", facts: "" });
            }}
          >
            Save
          </button>
        </div>
      </section>

      <section className="th-panel">
        <div className="th-chips">{(["pending", "approved", "rejected"] as const).map((s) => <button key={s} className="th-chip" aria-pressed={status === s} onClick={() => setStatus(s)}>{s}</button>)}</div>
        {rows.length === 0 ? <p className="th-muted">Nothing here.</p> : (
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.6rem" }}>
            {rows.map((p) => (
              <li key={p._id} className="th-panel-flat" style={{ padding: "0.6rem" }}>
                <div className="th-small th-faint">{p.kind} · {p.style} · {p.language} · {p.source}{p.month ? ` · ${p.month}` : ""} · {new Date(p.createdAt).toLocaleDateString("en-IN")}</div>
                <p className={p.language === "hindi" ? "th-hindi" : undefined} style={{ margin: "0.3rem 0" }}>{p.text.slice(0, 600)}{p.text.length > 600 ? "…" : ""}</p>
                <div className="th-results-actions" style={{ justifyContent: "flex-start" }}>
                  {p.status !== "approved" && <button className="th-btn th-btn-sm" onClick={() => setRow(p._id, "approved")}><Check size={15} /> Approve</button>}
                  {p.status !== "rejected" && <button className="th-btn th-btn-sm" onClick={() => setRow(p._id, "rejected")}><X size={15} /> Reject</button>}
                  <button className="th-btn th-btn-sm th-btn-ghost" onClick={async () => { if (await confirmBox("Delete this passage?", "This cannot be undone.", "Delete", true)) { await api(`/api/admin/passages?id=${p._id}`, { method: "DELETE" }); load(); } }}><Trash2 size={15} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

interface CertRow { _id: string; code: string; name: string; examName: string; netWpm: number; accuracy: number; issuedAt: string; revoked: boolean }

export function CertificatesTab() {
  const [code, setCode] = useState("");
  const [rows, setRows] = useState<CertRow[]>([]);
  const load = useCallback((c = "") => api<{ items: CertRow[] }>(`/api/admin/certificates${c ? `?code=${encodeURIComponent(c)}` : ""}`).then((r) => r.ok && setRows(r.data.items)), []);
  useEffect(() => void load(), [load]);
  return (
    <section className="th-panel" style={{ display: "grid", gap: "0.6rem" }}>
      <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Practice certificates</h2>
      <form onSubmit={(e) => { e.preventDefault(); load(code.trim()); }} style={{ display: "flex", gap: "0.4rem" }}>
        <input className="th-input" placeholder="TH-XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="th-btn"><Search size={15} /> Find</button>
      </form>
      <div className="th-table-wrap">
        <table className="th-table">
          <thead><tr><th>Code</th><th>Name</th><th>Exam</th><th>Net WPM</th><th>Issued</th><th /></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c._id}>
                <td><a href={`/verify/${c.code}`} target="_blank" rel="noopener">{c.code}</a></td>
                <td>{c.name}</td>
                <td>{c.examName}</td>
                <td>{c.netWpm}</td>
                <td>{new Date(c.issuedAt).toLocaleDateString("en-IN")}</td>
                <td>
                  <button className="th-btn th-btn-sm" onClick={async () => { const reason = c.revoked ? undefined : "Revoked by admin"; const r = await api("/api/admin/certificates", { method: "PATCH", body: { code: c.code, revoked: !c.revoked, reason } }); if (r.ok) load(code); }}>
                    {c.revoked ? "Restore" : "Revoke"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
