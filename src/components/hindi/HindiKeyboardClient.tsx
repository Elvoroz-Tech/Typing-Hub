"use client";

import { useRef, useState } from "react";
import { useTypingFocus } from "@/hooks/useTypingFocus";
import { Copy, Eraser } from "lucide-react";
import { HandGuide } from "@/components/typing/HandGuide";
import { krutiToUnicode } from "@/lib/shared/hindi/remington";
import { inscriptChar } from "@/lib/shared/hindi/inscript";
import { useI18n } from "@/components/providers/I18nProvider";
import { toast } from "@/lib/client/alerts";

type Layout = "remington" | "inscript" | "krutidev";

/** Common words with the exact keys to press (verified against the converter tests). */
const REM_EXAMPLES: [string, string][] = [
  ["कार्य", "dk;Z"], ["किताब", "fdrkc"], ["भारत", "Hkkjr"], ["हिन्दी", "fgUnh"], ["परीक्षा", "ijh{kk"], ["स्वतन्त्र", "LorU="],
  ["और", "vkSj"], ["कार्यक्रम", "dk;Zdze"], ["धर्म", "/keZ"], ["विद्यालय", "fo|ky;"], ["स्थिति", "fLFkfr"], ["सूचना", "lwpuk"],
  ["सरकार", "ljdkj"], ["न्यायालय", "U;k;ky;"], ["आवेदन", "vkosnu"], ["श्रमिक", "Jfed"], ["ज्ञान", "Kku"], ["प्रधानमंत्री", "iz/kkuea=h"],
  ["अधिकारी", "vf/kdkjh"], ["ग्राम", "xzke"], ["दिनांक", "fnukad"],
];
const INS_EXAMPLES: [string, string][] = [
  ["कार्य", "k e j d /"], ["किताब", "k f l e y"], ["भारत", "Y e j l"], ["परीक्षा", "h j r Shift+7 e"], ["ज्ञान", "Shift+5 e v"], ["श्रमिक", "Shift+8 c f k"],
];

function Pad({ layout }: { layout: Layout }) {
  const { L } = useI18n();
  const [buf, setBuf] = useState("");
  const [uni, setUni] = useState("");
  const value = layout === "inscript" ? uni : krutiToUnicode(buf);
  const padRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  useTypingFocus({ targetRef: padRef, inputRef: areaRef, status: value ? "running" : "idle" });
  return (
    <div className="th-hk-pad" ref={padRef}>
      <label className="th-ctl-label" htmlFor="th-hk-pad">{L("Try it — type here with your normal keyboard", "आज़माएँ — अपने सामान्य कीबोर्ड से यहाँ टाइप करें")}</label>
      <textarea
        ref={areaRef}
        id="th-hk-pad"
        className="th-input th-hindi"
        rows={4}
        value={value}
        onChange={() => undefined}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key === "Backspace") {
            e.preventDefault();
            if (layout === "inscript") setUni((u) => [...u].slice(0, -1).join(""));
            else setBuf((b) => b.slice(0, -1));
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (layout === "inscript") setUni((u) => `${u}\n`);
            else setBuf((b) => `${b}\n`);
            return;
          }
          if (layout === "inscript") {
            const ch = inscriptChar(e.code, e.shiftKey);
            if (ch != null) {
              e.preventDefault();
              setUni((u) => u + ch);
            }
            return;
          }
          if (e.key.length === 1 && !/[ऀ-ॿ]/.test(e.key)) {
            e.preventDefault();
            setBuf((b) => b + e.key);
          }
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
      />
      <div className="th-results-actions" style={{ justifyContent: "flex-start" }}>
        <button className="th-btn th-btn-sm" onClick={() => { void navigator.clipboard?.writeText(value); toast(L("Copied", "कॉपी हो गया"), "success"); }}><Copy size={15} aria-hidden="true" /> {L("Copy Unicode text", "यूनिकोड टेक्स्ट कॉपी करें")}</button>
        <button className="th-btn th-btn-sm th-btn-ghost" onClick={() => { setBuf(""); setUni(""); }}><Eraser size={15} aria-hidden="true" /> {L("Clear", "साफ़ करें")}</button>
      </div>
      <p className="th-small th-faint">{L("Turn OFF your computer's own Hindi keyboard while using this pad.", "इस पैड का उपयोग करते समय अपने कंप्यूटर का हिंदी कीबोर्ड बंद रखें।")}</p>
    </div>
  );
}

function Converter() {
  const { L } = useI18n();
  const [src, setSrc] = useState("");
  const out = krutiToUnicode(src);
  return (
    <section className="th-panel th-gap-top">
      <h2>{L("Kruti Dev → Unicode converter", "कृतिदेव → यूनिकोड कन्वर्टर")}</h2>
      <p className="th-muted">{L("Paste text typed in the Kruti Dev 010 font (it looks like English letters: “Hkkjr ljdkj”). You get proper Unicode Hindi that works everywhere: “भारत सरकार”.", "कृतिदेव 010 फ़ॉन्ट में टाइप किया टेक्स्ट पेस्ट करें (यह अंग्रेज़ी अक्षरों जैसा दिखता है: “Hkkjr ljdkj”)। आपको हर जगह चलने वाली यूनिकोड हिंदी मिलेगी: “भारत सरकार”।")}</p>
      <div className="th-hk-conv">
        <label>
          <span className="th-ctl-label">Kruti Dev</span>
          <textarea className="th-input" rows={6} value={src} onChange={(e) => setSrc(e.target.value)} placeholder="Hkkjr ljdkj" spellCheck={false} />
        </label>
        <label>
          <span className="th-ctl-label">Unicode (Mangal)</span>
          <textarea className="th-input th-hindi" rows={6} value={out} readOnly />
        </label>
      </div>
      <button className="th-btn th-btn-sm" onClick={() => { void navigator.clipboard?.writeText(out); toast(L("Copied", "कॉपी हो गया"), "success"); }} disabled={!out}><Copy size={15} aria-hidden="true" /> {L("Copy", "कॉपी")}</button>
    </section>
  );
}

export function HindiKeyboardClient() {
  const { L } = useI18n();
  const [layout, setLayout] = useState<Layout>("remington");
  const examples = layout === "inscript" ? INS_EXAMPLES : REM_EXAMPLES;
  return (
    <div className="th-hk">
      <div className="th-chips" role="tablist" aria-label={L("Keyboard layout", "कीबोर्ड लेआउट")}>
        {(["remington", "inscript", "krutidev"] as Layout[]).map((l) => (
          <button key={l} role="tab" className="th-chip" aria-selected={layout === l} onClick={() => setLayout(l)}>
            {l === "remington" ? "Remington GAIL" : l === "inscript" ? "Inscript (Mangal)" : "Kruti Dev 010"}
          </button>
        ))}
      </div>
      <p className="th-muted">
        {layout === "inscript"
          ? L("Inscript is typed in the order you speak: consonant first, then the matra (क + ि = कि).", "इनस्क्रिप्ट बोलने के क्रम में टाइप होता है: पहले व्यंजन, फिर मात्रा (क + ि = कि)।")
          : L("Remington / Kruti Dev is typewriter style: ि is typed BEFORE the letter (f + d = कि), half letters have their own keys, and र् (reph) is typed AFTER the syllable (dk;Z = कार्य). Kruti Dev and Remington GAIL use the same key positions.", "रेमिंगटन / कृतिदेव टाइपराइटर शैली है: ि अक्षर से पहले टाइप होता है (f + d = कि), आधे अक्षरों की अपनी कुंजियाँ हैं, और र् (रेफ़) अक्षर के बाद टाइप होता है (dk;Z = कार्य)। कृतिदेव और रेमिंगटन GAIL की कुंजियाँ एक ही जगह हैं।")}
      </p>
      <div className="th-panel">
        <HandGuide nextChar="" layout={layout === "inscript" ? "inscript" : "remington"} showHands={false} showZones />
      </div>
      <div className="th-hk-grid">
        <div className="th-panel">
          <Pad key={layout} layout={layout} />
        </div>
        <div className="th-panel">
          <h3 style={{ marginTop: 0 }}>{L("Keys for common words", "आम शब्दों की कुंजियाँ")}</h3>
          <table className="th-table th-hk-table">
            <thead><tr><th>{L("Word", "शब्द")}</th><th>{L("Press", "दबाएँ")}</th></tr></thead>
            <tbody>
              {examples.map(([w, k]) => (
                <tr key={w}><td className="th-hindi">{w}</td><td><code>{k}</code></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Converter />
    </div>
  );
}
