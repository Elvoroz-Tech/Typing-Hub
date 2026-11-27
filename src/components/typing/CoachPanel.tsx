"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lightbulb, ArrowRight } from "lucide-react";
import { coachTips, type CoachInput, type CoachTip } from "@/lib/shared/coach/coach";
import { withAI } from "@/lib/client/ai";
import { useI18n } from "@/components/providers/I18nProvider";

/** "Your next 3 steps" — rule engine first (instant), optional AI rewording after. */
export function CoachPanel({ input }: { input: Omit<CoachInput, "lang"> }) {
  const { t, lang } = useI18n();
  const full: CoachInput = { ...input, lang };
  const [tips, setTips] = useState<CoachTip[]>(() => coachTips(full));
  const [ai, setAi] = useState(false);

  useEffect(() => {
    let alive = true;
    const local = coachTips({ ...input, lang });
    setTips(local);
    setAi(false);
    // Send only the compact facts — never the full typed text.
    const facts = { lang, tips: local.map((x) => ({ id: x.id, title: x.title, text: x.text })), wpm: input.wpm, accuracy: input.accuracy, exam: input.exam ? { required: input.exam.required, netWpm: input.exam.netWpm, errorPct: input.exam.errorPct, passed: input.exam.passed } : null };
    withAI("coach", facts, () => ({ tips: local.map((x) => ({ id: x.id, title: x.title, text: x.text })) })).then((r) => {
      if (!alive || r.source === "fallback") return;
      const byId = new Map(r.data.tips.map((x) => [x.id, x]));
      setTips(local.map((x) => ({ ...x, title: byId.get(x.id)?.title || x.title, text: byId.get(x.id)?.text || x.text })));
      setAi(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.wpm, input.accuracy, input.elapsedSec, lang]);

  return (
    <div className="th-panel th-coach">
      <h3 style={{ marginTop: 0 }}>
        <Lightbulb size={18} aria-hidden="true" /> {t("res.coach")}
        {ai && <span className="th-ai-badge">AI</span>}
      </h3>
      <ol>
        {tips.map((x) => (
          <li key={x.id}>
            <strong>{x.title}</strong>
            <p>{x.text}</p>
            {x.drill && (
              <Link className="th-btn th-btn-sm" href={x.drill.href}>
                {x.drill.label} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
