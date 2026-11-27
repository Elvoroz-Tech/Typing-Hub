"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ExternalLink } from "lucide-react";
import { api } from "@/lib/client/api";

interface Ev { _id: string; examName: string; eventType: string; eventDate: string; description?: string; officialLink?: string }
const LABEL: Record<string, string> = { notification: "Notification", "application-open": "Applications open", "application-close": "Last date", "admit-card": "Admit card", "exam-date": "Exam", result: "Result", other: "Update" };

/** Upcoming dates managed by admins. Renders nothing until there are events. */
export function UpcomingDates() {
  const [events, setEvents] = useState<Ev[]>([]);
  useEffect(() => { api<{ events: Ev[] }>("/api/exam-calendar").then((r) => r.ok && setEvents(r.data.events.slice(0, 6))); }, []);
  if (!events.length) return null;
  return (
    <section className="th-panel" aria-labelledby="th-dates" style={{ marginTop: "1rem" }}>
      <h2 id="th-dates" style={{ fontSize: "var(--th-fs-lg)", display: "flex", gap: "0.5rem", alignItems: "center" }}><CalendarDays size={18} aria-hidden="true" /> Upcoming exam dates</h2>
      <ul className="th-lb">
        {events.map((e) => (
          <li key={e._id} style={{ gridTemplateColumns: "auto 1fr auto" }}>
            <span className="th-lb-wpm">{new Date(e.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
            <span><strong>{e.examName}</strong> — {LABEL[e.eventType] || e.eventType}{e.description ? `: ${e.description}` : ""}</span>
            {e.officialLink ? <a href={e.officialLink} target="_blank" rel="noopener nofollow" aria-label="Official notice"><ExternalLink size={14} /></a> : <span />}
          </li>
        ))}
      </ul>
      <p className="th-faint th-small" style={{ margin: "0.5rem 0 0" }}>Always confirm dates on the official website.</p>
    </section>
  );
}
