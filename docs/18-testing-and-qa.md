# 18 · Testing & QA

## Verified while building (headless Chromium + production build)
* `tsc --noEmit` (strict) passes; `next build` passes (all exam and game pages prerendered).
* **No horizontal overflow on 22 pages at 390, 820 and 1366 px** (home, catalog, exam pages, drills, daily, games hub + game pages, office practice, guide, about, contact, legal, all auth pages, admin login, 404). One catalog overflow was found and fixed.
* `NEXT_OUTPUT=standalone` build runs with `node server.js` (the Docker image's entrypoint).
* API smoke tests: security headers present; cross-site POST blocked; wrong content type, invalid bodies, `{"$gt":""}` injection and oversized bodies rejected; unauthenticated user/admin APIs return 401; billing returns 404 while disabled; cron rejects calls without the secret; private pages redirect to sign-in; `/api/health` returns 503 when the DB is down; old URLs redirect.
* ESLint: 0 errors (React Compiler advisory rules downgraded to warnings — see `eslint.config.mjs`).
* Full English and Hindi passage tests typed in the browser (desktop + 390 px phone): stage wraps correctly, the caret follows, Hindi words highlight without breaking conjuncts, the results screen renders (stats, chart, weak-key heatmap, confusions).
* All 14 games launched and played with typed input: no runtime errors; targeting, typed-prefix colouring, scoring, HUD, power-ups/backgrounds render.
* **v2.2:** no page errors on any main page in the production build (this also caught and fixed the theme boot script, which had been rendering as a stub). No horizontal overflow at 390 / 820 / 1366 / 1920 px, and at 390 / 1366 px with 160 % text + dyslexia font + loose/wide spacing. Root text size measured at 16 px (≤ 1023 px), 18 px (1366 px) and 19 px (1920 px). All 14 games run at 60 fps in headless Chromium with software rendering (duel intro overlay ~40 fps there because of the blur, so the duel overlay no longer blurs); reduced-motion game run has no errors.

## Not verified here (needs a real database)
The build environment couldn't reach a MongoDB server (download/registry access was blocked), so these flows were type-checked but **not executed end-to-end**: signup → OTP → login → refresh rotation, saving results/XP/achievements, leaderboards, admin bootstrap/2FA/invitations, exam calendar, contact form, Razorpay/Stripe checkout and webhooks, cron cleanup, Docker images and backups. Run the checklist below on the first Vercel deploy.

## Post-deploy checklist
1. `GET /api/health` → `{ok:true}`.
1a. Open the accessibility button on a phone and a laptop: change text size, font and animations, reload — settings persist and apply before the page paints. Play one game with Animations → Reduced.
2. Sign up (check the OTP email or the console), verify, sign out, sign in, wrong password ×5 → lockout message.
3. Take a 1-minute test signed in → Analytics shows it; XP and level move.
4. Take an exam at the official duration → leaderboard entry appears.
5. Forgot password → reset → old sessions signed out.
6. Profile: change name, preferences, avatar (if Cloudinary is set), export data.
7. Bootstrap admin → enable 2FA → add a calendar event → it shows on `/exams`.
8. Contact form → appears in admin Enquiries.
9. `curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/cleanup` → `{success:true}`.
10. Security headers: `curl -I https://<site>` shows CSP, HSTS, X-Frame-Options.
11. Rename test: change `NEXT_PUBLIC_APP_NAME` on a preview deployment → header, titles, OG image and emails all change; existing users still sign in.

## Automated tests
* `npm test` — unit tests (node:test via tsx): Remington/Kruti conversion (25 words), Devanagari validation, scoring + category verdicts, content generator (no repeats, Hindi validity), tools (keyboard check, 10-key, steno scoring, readiness, plan), AI fallback paths.
* `npm run content:check` — grammar sizes + 1,200 generated passages validated.
* `npm run test:e2e` — Playwright (desktop + phone): real exam flow (preset → mock → strict screen → locked submit → report), tools pages, offline page. Needs a running server (`E2E_BASE_URL`, default `http://localhost:3000`); set `PW_CHROME_PATH` to use a system Chrome when Playwright's browser download is blocked.
