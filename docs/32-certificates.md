# 32 · Certificates (v2.5)

Signed, verifiable **practice** certificates — "Typing Yatra · powered by ELVOROZ".

## Who gets one
| Rule | Value (`CERT_RULES` in `src/lib/server/certificates.ts`) |
|---|---|
| Account | signed in (guests see an invitation) |
| Test types | practice, exam, drill, daily (not games) |
| Length / accuracy | ≥ 60 s and ≥ 90 % — taken from the **stored** result, never from the browser |
| Freshness | result younger than 24 h |
| Anti-farming | max 5 a day; within 7 days a new certificate for the same test type (exam + language, or kind + language) needs a **higher** speed, otherwise the existing one is returned |
The offer appears at the end of `ResultsPanel` (`CertificateButton`), and all certificates are listed under **Profile → My certificates**.

## Anti-forgery
1. **Digital signature (the real proof).** `src/lib/server/certSign.ts` derives an **Ed25519** key pair with HKDF from `CERT_SIGNING_SECRET` (falls back to `JWT_SECRET`). The canonical payload `TY-CERT-1|code|name|kind|examName|language|netWpm|accuracy|durationSec|passed|issuedAt` (`src/lib/shared/certificate/payload.ts`) is signed at issue time and stored (`sig`). The verify page re-checks it on every visit: a changed database record shows as **tampered**.
2. **Public key** at `GET /api/certificates/public-key` (PEM + fingerprint). The PDF metadata carries `TYCertificate` (payload) and `TYSignature`, so anyone can verify offline.
3. **Visible features** (`src/lib/shared/certificate/design.ts`, one SVG for screen and PDF): guilloché rosettes and background seeded by the signature (unique per certificate), personalised microtext in the frame and across the page, diagonal watermark, holographic-style seal with the number in its ring text, "digitally signed" stamp, QR code (verify URL + first 22 chars of the signature), printed security hash.
4. **QR cross-check**: `/verify/<code>?s=<sig prefix>` warns if the QR does not belong to that number.
Certificate numbers: `TY-XXXXX-XXXXX` (no look-alike characters). Old `TH-` certificates still verify (shown as "issued before digital signatures").

> ⚠️ Set `CERT_SIGNING_SECRET` **once** (`npm run env:setup` generates it) and never change it — certificates signed with the old key would show as tampered.

## PDF
`GET /api/certificates/<code>/pdf` (public, 30 per 10 min per IP) — A4 landscape vector PDF via `pdfkit` + `svg-to-pdfkit` (`src/lib/server/certPdf.ts`). Fonts ship from npm (`@fontsource/cormorant-garamond`, `lexend`, `noto-sans-devanagari`, static WOFF — variable fonts break pdfkit). The name is drawn with pdfkit's own text engine so Hindi matras and conjuncts shape correctly. `next.config.ts` keeps pdfkit external and traces the font files into standalone builds.

## Verify page — `/verify/<code>`
Status banner (genuine / legacy / revoked / tampered), QR mismatch warning, the certificate itself (3-D tilt + holographic sheen in Modern mode, greyed with "REVOKED"/"NOT VALID" when invalid), facts, Download PDF / Print / Share / Copy link, and a "How to check it's genuine" guide including the key fingerprint.

## Admin
Admin → Certificates: search by number, revoke/restore with a reason (audited).

## Tests
`tests/certificates.test.ts`: round trip, every field tamper-detected, forged/truncated signatures rejected, deterministic key, separator safety, number/hash formats, HTML escaping of names, unique artwork per signature, Devanagari layout.
