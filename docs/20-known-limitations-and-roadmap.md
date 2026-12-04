# 20 · Known limitations & roadmap

## Limitations / trade-offs
* **CSP allows inline scripts** (Next.js requirement for static pages) — see doc 05.
* **No live DB test in the build environment** — run the checklist in doc 18 after the first deploy.
* **Remington emulator:** Kruti Dev Alt-code characters aren't typeable; rare ligature keys may differ between GAIL builds.
* **Regional languages:** Marathi, Punjabi, Gujarati, Bengali are in (Inscript). Tamil, Telugu, Kannada, Odia not yet; Remington-style Punjabi (Asees/Joy) not yet.
* **Exam figures** for the new state presets (GCC-TBC, MPSC, PSSSB, Gujarati, Bengali) and category limits outside SSC are marked "reported/practice" until official notices are checked.
* **Steno voices** depend on the device; some devices have no Hindi voice (reader mode covers this).
* **Certificates** are practice certificates, not official qualifications.
* **Name:** resolved — the site is **Typing Yatra** (typingyatra.online). Internal identifiers (JWT audience, `th-` CSS prefix) keep the old name on purpose. The live database uses `DB_COLLECTION_PREFIX=TypingYatra`.
* **OTG mode on iPhone:** Safari has no element fullscreen or orientation lock on iPhone, so the mode is a full-window layer with a "turn sideways" hint.
* **Twilio Email** sending was implemented from Twilio's published API (202 = queued) but not exercised against a live account here — send one test email after adding the keys.
* **Real-time features** (live notifications, multiplayer race) were dropped; serverless has no sockets.
* **Old per-user test history arrays** are not migrated (doc 19).
* Game art is vector/icon based; there are no illustrated sprites.

## Next steps (suggested order)
1. Run the post-deploy checklist; set up Atlas backups/alerts.
2. Choose the final name + domain; set `NEXT_PUBLIC_APP_NAME` / `NEXT_PUBLIC_SITE_URL`; submit the sitemap.
3. Verify notices for state presets and category limits; update `exams.ts`.
4. "Typing speed for government jobs" table page + one guide per popular exam (SEO).
5. Multiplayer race on the VPS (WebSocket behind `ENABLE_REALTIME`).
6. Pro gating (ad-free, 365-day analytics) when paid plans launch.
7. More state exams after verifying their notices (Jharkhand, Chhattisgarh, Gujarat, Maharashtra, Odisha, West Bengal, Tamil Nadu).
8. Tamil/Telugu/Kannada/Odia banks + Inscript maps; Punjabi Remington (Asees).
9. Add an AI key when funds allow — no code changes needed (doc 21).
10. Institute mode on the VPS, then a paid institute plan.
