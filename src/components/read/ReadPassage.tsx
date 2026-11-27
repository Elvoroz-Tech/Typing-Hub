"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { buildPassage, rngFrom, type GenStyle } from "@/lib/shared/content/generator";
import { gkText } from "@/lib/shared/textgen";
import { examById } from "@/data/exams";
import { useI18n } from "@/components/providers/I18nProvider";

const STYLES: GenStyle[] = ["official", "legal", "general", "news", "data", "medical", "customer", "software"];

/** Phone-side passage reader for paper mode. Rebuilt from the seed — nothing is sent anywhere. */
export function ReadPassage() {
  const q = useSearchParams();
  const { L } = useI18n();
  const [size, setSize] = useState(22);
  const seed = Number(q.get("s") || 0);
  const words = Math.min(3000, Math.max(20, Number(q.get("w") || 300)));
  const lang = q.get("l") === "hindi" ? "hindi" : "english";
  const st = (STYLES.includes(q.get("st") as GenStyle) ? q.get("st") : "general") as GenStyle;
  const exam = examById(q.get("e") || "");
  const gk = q.get("st") === "gk";
  const text = useMemo(() => (!seed ? "" : gk ? gkText(lang, words, rngFrom(seed)) : buildPassage({ style: st, language: lang, words, seed, ignoreSeen: true })), [seed, st, lang, words, gk]);
  if (!seed) return <p className="th-muted">{L("Scan the QR code shown on the test screen to open your passage here.", "अपना अनुच्छेद यहाँ खोलने के लिए टेस्ट स्क्रीन पर दिखा QR कोड स्कैन करें।")}</p>;
  return (
    <div className="th-read">
      <div className="th-read-bar">
        <strong>{exam?.shortName || L("Passage", "अनुच्छेद")}</strong>
        <span>
          <button className="th-icon-btn" onClick={() => setSize((s) => Math.max(14, s - 2))} aria-label="Smaller text"><Minus size={18} /></button>
          <button className="th-icon-btn" onClick={() => setSize((s) => Math.min(40, s + 2))} aria-label="Bigger text"><Plus size={18} /></button>
        </span>
      </div>
      <p className={`th-read-text${lang === "hindi" ? " th-hindi" : ""}`} style={{ fontSize: size }}>{text}</p>
    </div>
  );
}
