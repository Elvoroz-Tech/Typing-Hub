"use client";

import { useState } from "react";
import { Smartphone, X, Maximize2 } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";
import { OTG_OPEN_EVENT } from "./OtgMode";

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
        <strong>{L("Practicing on a phone or tablet?", "फ़ोन या टैबलेट पर अभ्यास कर रहे हैं?")}</strong>
        <p>
          {L(
            "Connect any USB keyboard with an OTG cable (₹50–100) for real exam practice, then open full-screen typing: the screen turns sideways and shows only the text and your keys.",
            "असली परीक्षा जैसे अभ्यास के लिए OTG केबल (₹50–100) से कोई भी USB कीबोर्ड जोड़ें, फिर फ़ुल-स्क्रीन टाइपिंग खोलें: स्क्रीन तिरछी हो जाएगी और केवल टेक्स्ट व आपकी कुंजियाँ दिखेंगी।",
          )}
        </p>
        <div className="th-otg-cta">
          <button type="button" className="th-btn th-btn-primary th-btn-sm" onClick={() => window.dispatchEvent(new Event(OTG_OPEN_EVENT))}>
            <Maximize2 size={15} aria-hidden="true" /> {L("Open full-screen typing", "फ़ुल-स्क्रीन टाइपिंग खोलें")}
          </button>
        </div>
      </div>
      <button className="th-icon-btn" aria-label={L("Hide", "छिपाएँ")} onClick={() => { setHidden(true); lsSet(KEY, true); }}>
        <X size={18} />
      </button>
    </div>
  );
}
