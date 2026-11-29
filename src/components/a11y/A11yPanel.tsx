"use client";

import { ALargeSmall, Contrast, Focus, Minus, Monitor, Moon, MousePointerClick, MoveHorizontal, Palette, Plus, RotateCcw, Rows3, ScanLine, Sparkles, Sun, Type, Underline } from "lucide-react";
import { useA11y } from "@/components/providers/A11yProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useModern } from "@/lib/client/vizPrefs";
import { ChartNoAxesCombined } from "lucide-react";
import { SCALE_MAX, SCALE_MIN, SCALE_STEP, clampScale, isDefaultA11y, type A11ySettings } from "@/lib/client/a11y";

type Opt<T extends string> = { value: T; label: string };

function Segmented<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: Opt<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="th-a11y-seg" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="th-a11y-seg-btn" onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ icon, label, hint, checked, onChange }: { icon: React.ReactNode; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="th-a11y-toggle">
      <span className="th-a11y-toggle-icon" aria-hidden="true">{icon}</span>
      <span className="th-a11y-toggle-text">
        <strong>{label}</strong>
        <span>{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="th-a11y-switch" />
    </label>
  );
}

/**
 * The full accessibility settings form. Used inside the floating panel and
 * inline on the profile page. Every change applies instantly and is saved in
 * this browser.
 */
export function A11yPanel({ compact = false }: { compact?: boolean }) {
  const { settings: s, update, reset } = useA11y();
  const { theme, setTheme } = useTheme();
  const set = <K extends keyof A11ySettings>(k: K) => (v: A11ySettings[K]) => update({ [k]: v } as Partial<A11ySettings>);
  const pct = Math.round(s.scale * 100);
  const [modern, setModernUi] = useModern();

  return (
    <div className={`th-a11y-panel${compact ? " is-compact" : ""}`}>
      <section className="th-a11y-group" aria-labelledby="th-a11y-text">
        <h3 id="th-a11y-text" className="th-a11y-h"><ALargeSmall size={18} aria-hidden="true" /> Text size</h3>
        <div className="th-a11y-size">
          <button type="button" className="th-icon-btn th-a11y-size-btn" onClick={() => update({ scale: clampScale(s.scale - SCALE_STEP) })} disabled={s.scale <= SCALE_MIN} aria-label="Smaller text">
            <Minus size={18} />
          </button>
          <input
            type="range"
            className="th-a11y-range"
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={SCALE_STEP}
            value={s.scale}
            onChange={(e) => update({ scale: clampScale(Number(e.target.value)) })}
            aria-label="Text size"
            aria-valuetext={`${pct} percent`}
          />
          <button type="button" className="th-icon-btn th-a11y-size-btn" onClick={() => update({ scale: clampScale(s.scale + SCALE_STEP) })} disabled={s.scale >= SCALE_MAX} aria-label="Larger text">
            <Plus size={18} />
          </button>
          <output className="th-a11y-size-val" aria-live="polite">{pct}%</output>
        </div>
        <p className="th-a11y-preview">The quick brown fox types every exam passage. <span lang="hi">टंकण अभ्यास</span></p>
      </section>

      <section className="th-a11y-group" aria-labelledby="th-a11y-read">
        <h3 id="th-a11y-read" className="th-a11y-h"><Type size={18} aria-hidden="true" /> Reading</h3>
        <div className="th-a11y-row">
          <span className="th-a11y-label">Font</span>
          <Segmented name="Font" value={s.font} onChange={set("font")} options={[{ value: "default", label: "Default" }, { value: "lexend", label: "Lexend" }, { value: "dyslexic", label: "Dyslexia-friendly" }]} />
        </div>
        <div className="th-a11y-row">
          <span className="th-a11y-label"><Rows3 size={15} aria-hidden="true" /> Line spacing</span>
          <Segmented name="Line spacing" value={s.lineSpacing} onChange={set("lineSpacing")} options={[{ value: "normal", label: "Normal" }, { value: "relaxed", label: "Relaxed" }, { value: "loose", label: "Loose" }]} />
        </div>
        <div className="th-a11y-row">
          <span className="th-a11y-label"><MoveHorizontal size={15} aria-hidden="true" /> Letter spacing</span>
          <Segmented name="Letter spacing" value={s.letterSpacing} onChange={set("letterSpacing")} options={[{ value: "normal", label: "Normal" }, { value: "wide", label: "Wide" }]} />
        </div>
      </section>

      <section className="th-a11y-group" aria-labelledby="th-a11y-look">
        <h3 id="th-a11y-look" className="th-a11y-h"><Contrast size={18} aria-hidden="true" /> Colour and motion</h3>
        <div className="th-a11y-row">
          <span className="th-a11y-label">Theme</span>
          <div className="th-a11y-seg" role="radiogroup" aria-label="Theme">
            {([["system", "Auto", Monitor], ["light", "Light", Sun], ["dark", "Dark", Moon]] as const).map(([v, l, I]) => (
              <button key={v} type="button" role="radio" aria-checked={theme === v} className="th-a11y-seg-btn" onClick={() => setTheme(v)}>
                <I size={14} aria-hidden="true" /> {l}
              </button>
            ))}
          </div>
        </div>
        <div className="th-a11y-row">
          <span className="th-a11y-label">Contrast</span>
          <Segmented name="Contrast" value={s.contrast} onChange={set("contrast")} options={[{ value: "normal", label: "Normal" }, { value: "high", label: "High" }]} />
        </div>
        <div className="th-a11y-row">
          <span className="th-a11y-label"><Sparkles size={15} aria-hidden="true" /> Animations</span>
          <Segmented name="Animations" value={s.motion} onChange={set("motion")} options={[{ value: "system", label: "Device setting" }, { value: "reduce", label: "Reduced" }, { value: "full", label: "Full" }]} />
        </div>
        <p className="th-a11y-note">Reduced animations also calms the games: no screen shake, fewer particles, steady backgrounds.</p>
        <Toggle
          icon={<ChartNoAxesCombined size={18} />}
          label="Modern visuals"
          hint="Interactive charts and dashboards for results and progress. Off = the classic, simpler layout."
          checked={modern}
          onChange={setModernUi}
        />
      </section>

      <section className="th-a11y-group" aria-labelledby="th-a11y-more">
        <h3 id="th-a11y-more" className="th-a11y-h"><MousePointerClick size={18} aria-hidden="true" /> Navigation and typing</h3>
        <div className="th-a11y-toggles">
          <Toggle icon={<Palette size={18} />} label="Colour-blind safe typing" hint="Blue for correct, orange for mistakes" checked={s.colorSafe} onChange={set("colorSafe")} />
          <Toggle icon={<Underline size={18} />} label="Underline links" hint="Makes every link easy to spot" checked={s.underlineLinks} onChange={set("underlineLinks")} />
          <Toggle icon={<Focus size={18} />} label="Strong focus outline" hint="Thick outline for keyboard users" checked={s.strongFocus} onChange={set("strongFocus")} />
          <Toggle icon={<MousePointerClick size={18} />} label="Bigger buttons" hint="Larger tap and click targets" checked={s.bigTargets} onChange={set("bigTargets")} />
          <Toggle icon={<ScanLine size={18} />} label="Reading guide" hint="A soft band follows your pointer" checked={s.readingGuide} onChange={set("readingGuide")} />
        </div>
      </section>

      <div className="th-a11y-foot">
        <button type="button" className="th-btn th-btn-ghost" onClick={reset} disabled={isDefaultA11y(s)}>
          <RotateCcw size={16} aria-hidden="true" /> Reset to default
        </button>
        <span className="th-a11y-note">Saved on this device. Shortcut: Alt + Shift + A</span>
      </div>
    </div>
  );
}
