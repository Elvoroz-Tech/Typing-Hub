"use client";

import { useState } from "react";
import { Target } from "lucide-react";
import { weakPassage, type WeakInput } from "@/lib/shared/coach/weakPassage";
import { withAI } from "@/lib/client/ai";
import { safeKeys, safePairs } from "@/lib/shared/ai/payload";
import type { EngineResult } from "@/hooks/useTypingEngine";
import { useI18n } from "@/components/providers/I18nProvider";

/** Builds a passage around the keys this result missed most (AI if available, otherwise the weighted generator). */
export function WeakPracticeButton({ result, lang, onText, style }: { result: EngineResult; lang: "english" | "hindi"; style?: WeakInput["style"]; onText: (t: string) => void }) {
  const { L } = useI18n();
  const [busy, setBusy] = useState(false);
  const weakKeys = Object.entries(result.problemKeys).sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k) => k !== "␣" && [...k].length === 1);
  const safe = safeKeys(weakKeys, 8);
  const confusions = Object.entries(result.confusions).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const safeConf = safePairs(confusions, 6);
  if (!safe.length) return null;
  const go = async () => {
    setBusy(true);
    const input: WeakInput = { lang, weakKeys: safe, confusions: safeConf, words: 120, style, focusCaps: safe.some((k) => /[A-Z]/.test(k)), focusPunct: safe.some((k) => /[,.;:'"()।]/.test(k)) };
    const r = await withAI("weak-passage", input, (i) => ({ text: weakPassage(i) }));
    setBusy(false);
    onText(r.data.text);
  };
  return (
    <button className="th-btn th-btn-lg" onClick={go} disabled={busy}>
      <Target size={18} aria-hidden="true" /> {busy ? L("Preparing…", "तैयार हो रहा है…") : L(`Practice my weak keys (${safe.join(" ")})`, `मेरी कमज़ोर कुंजियों का अभ्यास (${safe.join(" ")})`)}
    </button>
  );
}
