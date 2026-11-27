"use client";

import { useState } from "react";
import { Smartphone, X } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";

const KEY = "th.otgtip.hidden";

/** Shown on phones/tablets until a physical keyboard is detected. */
export function OtgTip({ show }: { show: boolean }) {
  const { L } = useI18n();
  const [hidden, setHidden] = useState(() => (typeof window !== "undefined" ? lsGet<boolean>(KEY, false) : false));
  if (!show || hidden) return null;
  return (
    <div className="th-otg" role="note">
      <Smartphone size={22} aria-hidden="true" />
      <div>
        <strong>{L("Practicing on a phone?", "फोन पर अभ्यास कर रहे हैं?")}</strong>
        <p>
          {L(
            "Connect any USB keyboard with an OTG cable (₹50–100) for real exam practice. Phone typing speed is very different from the hard keyboard in the exam hall.",
            "असली परीक्षा जैसे अभ्यास के लिए OTG केबल (₹50–100) से कोई भी USB कीबोर्ड जोड़ें। फोन की टाइपिंग गति परीक्षा हॉल के सख्त कीबोर्ड से बहुत अलग होती है।",
          )}
        </p>
      </div>
      <button className="th-icon-btn" aria-label={L("Hide", "छिपाएँ")} onClick={() => { setHidden(true); lsSet(KEY, true); }}>
        <X size={18} />
      </button>
    </div>
  );
}
