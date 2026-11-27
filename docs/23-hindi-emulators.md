# 23 · On-page Hindi keyboards (no install) and Kruti Dev

Lets people type Hindi with a normal keyboard on shared computers (cyber cafés, offices) and with OTG keyboards on Android — nothing to install.

| Layout | File | How it works |
|---|---|---|
| Remington GAIL / Kruti Dev 010 | `src/lib/shared/hindi/remington.ts` | Keys produce glyphs in **visual order**. `krutiToUnicode()` maps keys → glyphs, merges half+ा, builds vowels (vk=आ, vks=ओ), moves pre-base ि after its consonant cluster (`fLo` → स्वि) and moves reph र् before its cluster (`dk;Z` → कार्य). Output is NFC Unicode — no font is shipped. |
| Inscript (Hindi Traditional) | `src/lib/shared/hindi/inscript.ts` | Logical order; `KeyboardEvent.code` → code point(s). `toScript()` shifts to Gurmukhi/Gujarati/Bengali (parallel Unicode blocks). |

**Live typing** (`src/hooks/useHindiEmulator.ts`): Remington keystrokes are buffered; only **finished syllables** are given to the typing engine (the last one stays *pending*, shown highlighted), so reordering never counts as a mistake or a backspace. Pending text is committed on Submit. If the OS Hindi keyboard is also on, the page warns instead of converting twice.

Kruti Dev and Remington GAIL share key positions, so the same table serves both; the `/hindi-keyboard` page also has a **Kruti Dev → Unicode converter** for text typed with the legacy font.

Hand guide shows Remington legends (`REMINGTON_LEGENDS` in `src/data/keyboard.ts`).

Tests: `tests/hindi.test.ts` (25 real words: कार्य, परीक्षा, स्वतन्त्र, विद्यालय, प्रधानमंत्री …).

Known gaps: Alt-code characters of Kruti Dev (ङ, ञ, ऊ via Alt+numpad) aren't typeable from the emulator; rare ligature keys may differ slightly between GAIL builds — report via Contact.
