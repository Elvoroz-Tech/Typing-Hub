# 24 · Steno dictation + transcription (free, no AI)

Page `/steno` — `src/components/steno/StenoClient.tsx`, presets in `src/data/steno.ts`.

## Dictation engine — `src/lib/client/dictation.ts`
Browser speech (Web Speech API, free, offline-capable voices). Exact speed: the passage is split into ~3-second chunks and chunk *N* **starts** when its first word is due at the target WPM (`index / wpm × 60 s`). Speech is faster than the slot, so natural pauses appear; if a chunk is still speaking when the next is due, the rate is nudged up so the schedule never drifts. Pause/resume (practice only).

* Voice picker + "Listen to a sample". Hindi voice quality depends on the device; the page explains how to add a Hindi voice on Windows/Android.
* **Reader mode** (no voice): words appear one at a time at the exact pace for a friend to read aloud.

## Transcription
After dictation the passage is hidden and a timed transcription box opens (SSC Grade C 40/55 min, Grade D 50/65 min English/Hindi; scaled for shorter dictations). Optional "submit only at 00:00".

Scoring — `src/lib/shared/steno.ts`: word alignment like typing tests, **plus untyped words count as omissions** (the whole dictation must be transcribed). Mistake % over dictated words; category limits (Grade C 5/7, Grade D 7/10). History kept in the browser.

Presets: SSC Steno C, SSC Steno D, High Court (general), District Court, Custom (40–140 WPM).
