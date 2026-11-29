"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Download, ExternalLink } from "lucide-react";
import { api } from "@/lib/client/api";

interface Item { _id: string; code: string; kind?: string; examName?: string; language: string; netWpm: number; accuracy: number; durationSec?: number; issuedAt: string; revoked: boolean }

/** The signed-in user's certificates, with PDF and verify links. */
export function MyCertificates() {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => {
    api<{ items: Item[] }>("/api/certificates").then((r) => setItems(r.ok ? r.data.items : []));
  }, []);
  return (
    <section className="th-panel th-mycerts" aria-labelledby="th-mycerts-h">
      <h2 id="th-mycerts-h"><Award size={20} aria-hidden="true" /> My certificates</h2>
      {!items ? (
        <div className="th-spinner" />
      ) : items.length === 0 ? (
        <p className="th-muted">
          No certificates yet. Finish any typing test of <b>1 minute or longer</b> with <b>90%+ accuracy</b> while signed in and you can claim a digitally signed certificate with your name. <Link href="/">Take a test</Link>
        </p>
      ) : (
        <ul className="th-mycerts-list">
          {items.map((c) => (
            <li key={c._id} className={c.revoked ? "is-revoked" : ""}>
              <div>
                <b>{c.examName ? `${c.examName}` : c.kind === "drill" ? "Finger drill" : c.kind === "daily" ? "Daily challenge" : "Typing test"}</b>
                <span>
                  {Math.round(c.netWpm)} WPM · {Math.round(c.accuracy * 10) / 10}% · {c.language === "hindi" ? "Hindi" : "English"} · {new Date(c.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  {c.revoked && " · revoked"}
                </span>
                <span className="th-mono th-small">{c.code}</span>
              </div>
              {!c.revoked && (
                <div className="th-mycerts-act">
                  <a className="th-btn th-btn-sm" href={`/api/certificates/${c.code}/pdf`} download><Download size={14} aria-hidden="true" /> PDF</a>
                  <Link className="th-btn th-btn-sm th-btn-ghost" href={`/verify/${c.code}`}><ExternalLink size={14} aria-hidden="true" /> View</Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
