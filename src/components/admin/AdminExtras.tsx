"use client";

/** AI status card (used by the admin AI status page). Passages and certificates moved to ./pages/content.tsx (v2.8.0). */

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";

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
