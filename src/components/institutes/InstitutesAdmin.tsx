"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";

interface Row { _id: string; name: string; institute?: string; code: string; members: number; assignments: number; active: boolean; createdAt: string }

export function InstitutesAdminTab() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => void api<{ items: Row[] }>("/api/admin/institutes").then((r) => r.ok && setRows(r.data.items)), []);
  return (
    <section className="th-panel">
      <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Coaching institute batches</h2>
      <div className="th-table-wrap">
        <table className="th-table">
          <thead><tr><th>Batch</th><th>Institute</th><th>Code</th><th>Students</th><th>Assignments</th><th>Created</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r._id}><td>{r.name}</td><td>{r.institute || "—"}</td><td>{r.code}</td><td>{r.members}</td><td>{r.assignments}</td><td>{new Date(r.createdAt).toLocaleDateString("en-IN")}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
