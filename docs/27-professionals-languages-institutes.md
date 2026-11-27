# 27 · Professionals, regional languages, coaching institutes

## Professional pages — `/for/doctors`, `/for/lawyers`, `/for/data-entry`
Data: `src/data/professions.ts`. Each page: intro + benchmarks, a practice box (`ProPractice`) using the medical / legal / data grammars, tools (text expander set, steno, 10-key), FAQ with `FAQPage` JSON-LD. Same engine as everything else.

* Medical pack: prescriptions (Tab./Cap., OD/BD/TDS/SOS), SOAP, OPD notes, discharge summaries, lab values with units, Hindi patient instructions. Practice text only — never medical advice.
* Legal pack: cause titles, petitions, affidavits, vakalatnama lines, prayer clauses, sections, citation **formats** (AIR/SCC — made-up references), maxims, BNS/BNSS/BSA alongside older Acts; Hindi court language.

## Regional languages
`src/lib/shared/languages.ts` (`TYPING_LANGS`): English, Hindi, Marathi, Punjabi, Gujarati, Bengali. Word + sentence banks in `src/data/content/regional.ts`; Noto fonts self-hosted (Gurmukhi/Gujarati/Bengali load only when needed). InScript emulator works for all (Remington only for Devanagari).

New exam presets: Maharashtra GCC-TBC 30 & 40 (Marathi/English), MPSC Clerk-Typist (Marathi 30 / English 40), PSSSB Punjabi (practice), Gujarati and Bengali typing (practice). Marked "reported"/"practice" until notices are verified.

Later: Tamil, Telugu, Kannada, Odia (same pattern; need banks + exam research).

## Coaching institutes (flag `NEXT_PUBLIC_ENABLE_INSTITUTES`, VPS only)
`Batch` model; any signed-in user can create a batch (≤20), share a 6-letter code; students join; teacher assigns exam tests with due dates and sees each student's best net WPM / pass / attempts since the assignment (CSV export). Admin tab lists batches. All `/api/institutes/*` return 404 while the flag is off. Paid-plan hook can be added later.
