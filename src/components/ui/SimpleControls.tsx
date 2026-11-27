"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, CircleHelp, GraduationCap, Sparkles, SlidersHorizontal } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import type { DictKey } from "@/i18n/dict";
import { bundleState, presetOf, type BundleDef, type PracticeOptions, type PresetId } from "@/lib/shared/examOptions";
import { CATEGORIES, type Category } from "@/lib/shared/categories";

/**
 * Simple-mode controls for users who are new to computers:
 *  - big switches with words "On / Off" next to them (not just colour)
 *  - every option has a "?" that explains it in one line (Hindi + English)
 *  - bundles: one big switch + "More options" disclosure
 *  - 3 preset buttons with icons
 */

export function Help({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const id = useId();
  return (
    <span className="th-help">
      <button type="button" className="th-help-btn" aria-label={t("help.what")} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <CircleHelp size={17} aria-hidden="true" />
      </button>
      {open && (
        <span id={id} role="note" className="th-help-pop" onClick={() => setOpen(false)}>
          {text}
        </span>
      )}
    </span>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  hint,
  big,
  state,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  big?: boolean;
  /** Optional tri-state display ("custom") for bundles. */
  state?: "on" | "off" | "custom";
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const id = useId();
  const shown = state || (checked ? "on" : "off");
  return (
    <div className={`th-switch-row${big ? " is-big" : ""}`}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`th-switch is-${shown}`}
        onClick={() => onChange(!checked)}
      >
        <span className="th-switch-track" aria-hidden="true">
          <span className="th-switch-knob" />
        </span>
        <span className="th-switch-label">{label}</span>
        <span className={`th-switch-state is-${shown}`}>{shown === "custom" ? t("bundle.custom") : shown === "on" ? t("bundle.on") : t("bundle.off")}</span>
      </button>
      {hint && <Help text={hint} />}
    </div>
  );
}

export function OptionBundle({
  bundle,
  opts,
  onChange,
  extra,
  defaultOpen = false,
}: {
  bundle: BundleDef;
  opts: PracticeOptions;
  onChange: (patch: Partial<PracticeOptions>) => void;
  /** Extra controls shown inside "More options". */
  extra?: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const state = bundleState(opts, bundle);
  const id = useId();
  return (
    <section className={`th-bundle is-${state}`} aria-label={t(bundle.title)}>
      <Switch
        big
        checked={state === "on"}
        state={state}
        label={t(bundle.title)}
        hint={t(bundle.hint)}
        onChange={(v) => onChange(v ? bundle.on : bundle.off)}
      />
      <button type="button" className="th-bundle-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
        {open ? t("bundle.less") : t("bundle.more")}
      </button>
      {open && (
        <div id={id} className="th-bundle-list">
          {bundle.options.map((o) => (
            <Switch key={o.key} checked={opts[o.key]} label={t(o.label)} hint={t(o.hint)} onChange={(v) => onChange({ [o.key]: v } as Partial<PracticeOptions>)} />
          ))}
          {extra}
        </div>
      )}
    </section>
  );
}

const PRESET_ICON = { easy: Sparkles, real: GraduationCap, custom: SlidersHorizontal } as const;

export function PresetPicker({ opts, onPick }: { opts: PracticeOptions; onPick: (p: PresetId) => void }) {
  const { t } = useI18n();
  const current = presetOf(opts);
  const items: { id: PresetId; title: DictKey; hint: DictKey }[] = [
    { id: "easy", title: "preset.easy", hint: "preset.easyHint" },
    { id: "real", title: "preset.real", hint: "preset.realHint" },
    { id: "custom", title: "preset.custom", hint: "preset.customHint" },
  ];
  return (
    <fieldset className="th-presets">
      <legend className="th-ctl-label">{t("preset.title")}</legend>
      <div className="th-presets-row">
        {items.map((p) => {
          const I = PRESET_ICON[p.id];
          return (
            <button key={p.id} type="button" className={`th-preset is-${p.id}`} aria-pressed={current === p.id} onClick={() => onPick(p.id)}>
              <I size={26} aria-hidden="true" />
              <strong>{t(p.title)}</strong>
              <span>{t(p.hint)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CategoryPicker({ value, onChange, compact }: { value: Category | null; onChange: (c: Category | null) => void; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <fieldset className={`th-ctl th-catpick${compact ? " is-compact" : ""}`}>
      <legend className="th-ctl-label">
        {t("cat.title")} <Help text={t("cat.hint")} />
      </legend>
      <div className="th-chips">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" className="th-chip" aria-pressed={value === c} onClick={() => onChange(c)}>
            {t(`cat.${c}` as DictKey)}
          </button>
        ))}
        <button type="button" className="th-chip" aria-pressed={value === null} onClick={() => onChange(null)}>
          {t("cat.skip")}
        </button>
      </div>
    </fieldset>
  );
}

/** Generic chip group (for durations, layouts…). */
export function ChipGroup<T extends string | number>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="th-ctl">
      <legend className="th-ctl-label">
        {label} {hint && <Help text={hint} />}
      </legend>
      <div className="th-chips">
        {options.map((o) => (
          <button key={String(o.value)} type="button" className="th-chip" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
