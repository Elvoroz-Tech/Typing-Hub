"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize, Settings2 } from "lucide-react";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { detectGfx, type GfxPref } from "@/lib/client/arcadePrefs";
import { useI18n } from "@/components/providers/I18nProvider";

const GFX: { id: GfxPref; en: string; hi: string }[] = [
  { id: "auto", en: "Automatic", hi: "अपने आप" },
  { id: "high", en: "High", hi: "ज़्यादा" },
  { id: "medium", en: "Medium", hi: "मध्यम" },
  { id: "lite", en: "Light", hi: "हल्का" },
  { id: "2d", en: "Classic 2D", hi: "साधारण 2D" },
];

/** Graphics, music and sound settings — the same button in every game. */
export function ArcadeSettings() {
  const [p, set] = useArcadePrefs();
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const { L } = useI18n();
  useEffect(() => {
    if (!open) return;
    setAuto(GFX.find((g) => g.id === detectGfx())?.en ?? "");
    const off = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", esc, true);
    };
  }, [open]);
  return (
    <div className="th-arcset" ref={ref} onMouseDown={(e) => e.stopPropagation()}>
      <button type="button" className="th-icon-btn" aria-label={L("Game settings", "खेल की सेटिंग")} aria-expanded={open} onClick={() => setOpen((o) => !o)}><Settings2 size={18} /></button>
      {open && (
        <div className="th-arcset-pop" role="dialog" aria-label={L("Game settings", "खेल की सेटिंग")}>
          <label className="th-arcset-row"><span>{L("Graphics", "ग्राफ़िक्स")}</span>
            <select className="th-select" value={p.gfx} onChange={(e) => set({ gfx: e.target.value as GfxPref })}>
              {GFX.map((g) => <option key={g.id} value={g.id}>{L(g.en, g.hi)}{g.id === "auto" && auto ? ` (${auto})` : ""}</option>)}
            </select>
          </label>
          <label className="th-arcset-row"><span><input type="checkbox" checked={p.music} onChange={(e) => set({ music: e.target.checked })} /> {L("Music", "संगीत")}</span>
            <input type="range" min={0} max={1} step={0.05} value={p.musicVolume} disabled={!p.music} aria-label={L("Music volume", "संगीत की आवाज़")} onChange={(e) => set({ musicVolume: Number(e.target.value) })} />
          </label>
          <label className="th-arcset-row"><span><input type="checkbox" checked={p.sound} onChange={(e) => set({ sound: e.target.checked })} /> {L("Sounds", "ध्वनि")}</span>
            <input type="range" min={0} max={1} step={0.05} value={p.volume} disabled={!p.sound} aria-label={L("Sound volume", "ध्वनि की आवाज़")} onChange={(e) => set({ volume: Number(e.target.value) })} />
          </label>
          <p className="th-small th-faint">{L("Slow or hot phone? Choose Light or Classic 2D.", "फ़ोन धीमा या गर्म हो रहा है? हल्का या साधारण 2D चुनें।")}</p>
        </div>
      )}
    </div>
  );
}

/** Full-screen button for a game's root element. */
export function FullscreenButton({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const [on, setOn] = useState(false);
  const [can, setCan] = useState(false);
  const { L } = useI18n();
  useEffect(() => {
    setCan(!!document.fullscreenEnabled);
    const f = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  if (!can) return null;
  const label = on ? L("Leave full screen", "पूरी स्क्रीन से बाहर") : L("Full screen", "पूरी स्क्रीन");
  return (
    <button type="button" className="th-icon-btn" aria-label={label} title={label} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : target.current?.requestFullscreen())?.catch(() => {})}>
      {on ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  );
}
