"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Calculator } from "lucide-react";
import { tenKeyEntries, tenKeyScore, type TenKeyMode, type TenKeyStats } from "@/lib/shared/tenkey";
import { ChipGroup } from "@/components/ui/SimpleControls";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";
import { useTypingFocus } from "@/hooks/useTypingFocus";
import { focusNoScroll } from "@/lib/client/typingFocus";

const empty = (): TenKeyStats => ({ entries: 0, correctEntries: 0, keystrokes: 0, correctKeystrokes: 0, numpadKeys: 0, rowKeys: 0, seconds: 0 });

export function TenKeyTest() {
  const { L } = useI18n();
  const [mode, setMode] = useState<TenKeyMode>("digits");
  const [duration, setDuration] = useState(120);
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [list, setList] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [val, setVal] = useState("");
  const [left, setLeft] = useState(duration);
  const [marks, setMarks] = useState<boolean[]>([]);
  const stats = useRef<TenKeyStats>(empty());
  const keysThisEntry = useRef(0);
  const start = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const runRef = useRef<HTMLDivElement>(null);
  const [best, setBest] = useState<number>(0);
  const [final, setFinal] = useState<{ sc: ReturnType<typeof tenKeyScore>; correct: number; entries: number } | null>(null);
  useEffect(() => setBest(lsGet<number>("th.tenkey.best", 0)), []);

  useEffect(() => {
    if (phase !== "run") return;
    const id = window.setInterval(() => {
      const el = start.current ? (performance.now() - start.current) / 1000 : 0;
      setLeft(Math.max(0, Math.ceil(duration - el)));
      if (start.current && el >= duration) finish();
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, duration]);

  const begin = () => {
    stats.current = empty();
    keysThisEntry.current = 0;
    start.current = 0;
    setList(tenKeyEntries(mode, 400));
    setIdx(0);
    setVal("");
    setMarks([]);
    setLeft(duration);
    setPhase("run");
    window.setTimeout(() => focusNoScroll(inputRef.current), 40);
  };

  const finish = () => {
    stats.current.seconds = start.current ? Math.min(duration, (performance.now() - start.current) / 1000) : 1;
    const sc = tenKeyScore(stats.current);
    setFinal({ sc, correct: stats.current.correctEntries, entries: stats.current.entries });
    if (sc.netKph > best) {
      setBest(sc.netKph);
      lsSet("th.tenkey.best", sc.netKph);
    }
    setPhase("done");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!start.current) start.current = performance.now();
    const s = stats.current;
    if (e.code.startsWith("Numpad")) s.numpadKeys++;
    else if (e.code.startsWith("Digit")) s.rowKeys++;
    if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
      s.keystrokes++;
      keysThisEntry.current++;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const ok = val.trim() === list[idx];
      s.entries++;
      if (ok) {
        s.correctEntries++;
        s.correctKeystrokes += keysThisEntry.current;
      }
      keysThisEntry.current = 0;
      setMarks((m) => [...m, ok]);
      setIdx((i) => i + 1);
      setVal("");
    }
  };

  useTypingFocus({ targetRef: runRef, inputRef, status: phase === "run" && (idx > 0 || val) ? "running" : "idle", enabled: phase === "run" });

  const sc = final?.sc ?? tenKeyScore(empty());

  return (
    <div className="th-panel th-tenkey">
      {phase === "setup" && (
        <div className="th-exam-setup">
          <ChipGroup
            label={L("What to enter", "क्या टाइप करना है")}
            value={mode}
            options={[
              { value: "digits", label: L("Whole numbers", "पूर्ण संख्याएँ") },
              { value: "decimals", label: L("Decimals", "दशमलव") },
              { value: "amounts", label: L("Invoice amounts", "बिल की राशि") },
              { value: "operators", label: "+ − × ÷" },
              { value: "indian", label: L("Indian format 1,00,000", "भारतीय प्रारूप 1,00,000") },
            ]}
            onChange={setMode}
          />
          <ChipGroup label={L("Time", "समय")} value={duration} options={[60, 120, 300].map((d) => ({ value: d, label: `${d / 60} min` }))} onChange={(d) => { setDuration(d); setLeft(d); }} />
          <p className="th-small th-faint">{L("Use the number pad on the right side of the keyboard (Num Lock ON). Press Enter after each number. Right hand only: 4-5-6 is the home row, 5 has the bump.", "कीबोर्ड के दाईं ओर का नमपैड इस्तेमाल करें (Num Lock चालू)। हर संख्या के बाद Enter दबाएँ। केवल दायाँ हाथ: 4-5-6 होम रो है, 5 पर उभार होता है।")}</p>
          <button className="th-btn th-btn-primary th-btn-lg" onClick={begin}><Play size={18} aria-hidden="true" /> {L("Start 10-key test", "10-की टेस्ट शुरू करें")}</button>
          {best > 0 && <p className="th-small">{L("Your best", "आपका सर्वश्रेष्ठ")}: <strong>{best.toLocaleString("en-IN")} KPH</strong></p>}
        </div>
      )}
      {phase === "run" && (
        <div className="th-tenkey-run" ref={runRef} data-typing-zone>
          <div className="th-tcs-bar"><span><Calculator size={16} aria-hidden="true" /> 10-key</span><span className="th-tcs-timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></div>
          <ol className="th-tenkey-list" aria-label={L("Numbers to enter", "टाइप करने वाली संख्याएँ")}>
            {list.slice(Math.max(0, idx - 3), idx + 6).map((n, i) => {
              const real = Math.max(0, idx - 3) + i;
              const cls = real < idx ? (marks[real] ? "is-ok" : "is-bad") : real === idx ? "is-now" : "";
              return <li key={real} className={cls}>{n}</li>;
            })}
          </ol>
          <input ref={inputRef} className="th-input th-tenkey-input" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={onKeyDown} autoComplete="off" aria-label={L("Type the highlighted number and press Enter", "रंगीन संख्या टाइप करें और Enter दबाएँ")} />
          <button className="th-btn th-btn-ghost th-btn-sm" onClick={finish}>{L("Finish", "समाप्त")}</button>
        </div>
      )}
      {phase === "done" && (
        <div className="th-exam-setup">
          <div className="th-results-hero">
            <div className="th-results-big"><span className="th-results-big-val">{sc.netKph.toLocaleString("en-IN")}</span><span className="th-results-big-lbl">{L("net KPH (correct entries)", "नेट KPH (सही प्रविष्टियाँ)")}</span></div>
            <dl className="th-results-stats">
              <div><dt>{L("All keystrokes / hour", "सभी कुंजियाँ / घंटा")}</dt><dd>{sc.kph.toLocaleString("en-IN")}</dd></div>
              <div><dt>{L("Entries", "प्रविष्टियाँ")}</dt><dd>{final?.correct ?? 0} / {final?.entries ?? 0}</dd></div>
              <div><dt>{L("Error rate", "त्रुटि दर")}</dt><dd>{sc.errorRate}%</dd></div>
            </dl>
          </div>
          <p className={`th-small ${sc.usedNumpad ? "" : "th-toast-inline"}`}>
            {sc.usedNumpad ? L("You used the number pad. 9,000 KPH is a common job requirement; 12,000+ is excellent.", "आपने नमपैड इस्तेमाल किया। 9,000 KPH आम नौकरी आवश्यकता है; 12,000+ उत्कृष्ट है।") : L("Most digits came from the number row, not the numpad — treat this score as practice. Data-entry jobs test on the numpad.", "ज़्यादातर अंक ऊपर की पंक्ति से आए, नमपैड से नहीं — इसे अभ्यास मानें। डाटा एंट्री नौकरी में नमपैड पर टेस्ट होता है।")}
          </p>
          <button className="th-btn th-btn-primary" onClick={begin}><RotateCcw size={16} aria-hidden="true" /> {L("Try again", "फिर से")}</button>
          <button className="th-btn" onClick={() => setPhase("setup")}>{L("Change settings", "सेटिंग बदलें")}</button>
        </div>
      )}
    </div>
  );
}
