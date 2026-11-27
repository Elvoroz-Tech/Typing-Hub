# 22 · Simple-mode UI and the Hindi interface

Most users are first-time computer users from smaller towns. Rules every new screen follows:

* **Presets first:** three big buttons — *Easy Practice*, *Real Exam*, *Custom* (`PresetPicker`).
* **Bundles:** one big switch turns a group on; **More options ▾** shows each sub-option as its own switch (`OptionBundle`). If sub-options are mixed the big switch shows **Custom** (marigold) instead of lying. Which sub-options decide the state is the bundle's `core` list.
* **Words, not colour only:** every switch shows ON / OFF / CUSTOM as text.
* **"?" on every option** with a one-line plain explanation (`Help`).
* Touch targets ≥ 44 px; icons always next to text; ≤ 5 visible choices before "More options".

Code: `src/components/ui/SimpleControls.tsx`, `src/lib/shared/examOptions.ts`, `src/hooks/usePracticeOptions.ts`.

| Bundle | Options |
|---|---|
| Real Exam Mode | TCS screen, keyboard check, 5-min trial round, block shortcuts, submit only at 00:00, category verdict (+ backspace rule in More options) |
| Learning Help | current-word highlight, auto-scroll, finger guide, key sounds |
| Hindi Setup | type Hindi without installing (emulator) + layout: Remington GAIL / Inscript / Kruti Dev |
| Paper & GK | paper mode (Delhi Police), Typing + GK revision |
| Comfort | the existing accessibility panel (text size, contrast, fonts, motion) |

Options are remembered per browser (`th.practice.options.v1.<scope>`). Category is also saved to the profile when signed in.

## Interface language (English / हिंदी)
* `src/i18n/dict.ts` — dictionary (`EN` + `HI`, missing Hindi falls back to English) and `translate()`.
* `I18nProvider` — `useI18n()` gives `t(key, vars)` and `L(en, hi)` for page-specific copy; `<Tx en hi />` for server-rendered pages.
* Pages stay **static** (SSR renders English for SEO); the browser switches after hydration. Choice in localStorage + cookie `th_ui`.
* Header button "हिंदी / English"; a one-time prompt on non-typing pages (never over a focused input).
* Typing language and interface language are independent.
