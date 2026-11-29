"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/components/providers/I18nProvider";

export function VerifyForm() {
  const [code, setCode] = useState("");
  const router = useRouter();
  const { L } = useI18n();
  return (
    <form
      className="th-panel"
      style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "end" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) router.push(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`);
      }}
    >
      <label className="th-ctl" style={{ flex: "1 1 16rem" }}>
        <span className="th-ctl-label">{L("Certificate number", "प्रमाणपत्र संख्या")}</span>
        <input className="th-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TY-XXXXX-XXXXX" autoCapitalize="characters" />
      </label>
      <button className="th-btn th-btn-primary" type="submit">{L("Verify", "सत्यापित करें")}</button>
    </form>
  );
}
