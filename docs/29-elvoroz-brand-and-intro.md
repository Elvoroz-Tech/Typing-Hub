# 29 · Elvoroz parent brand and the door intro

The site keeps **its own name and logo** (`NEXT_PUBLIC_APP_NAME`, generated icon). It is presented as a product of **Elvoroz**.

## Brand assets — `public/brand/`
| File | Use |
|---|---|
| `elvoroz-mark.svg` | Mark only (vector) — door seal, footer badge, footer byline |
| `elvoroz-mark.png` / `elvoroz-mark-192.png` | Mark (original / 192 px) — JSON-LD `Organization.logo` |
| `elvoroz-logo.png` / `elvoroz-logo-400.png` | Mark + "ELVOROZ" wordmark — door intro welcome |
| `elvoroz-tech.png` / `elvoroz-tech-400.png` | Mark + "ELVOROZ TECH" — About page |

Paths live in `siteConfig.publisher.logos` (`src/config/site.ts`). The `-192`/`-400` files are trimmed, resized copies; replace the originals and re-export if the logo changes.

Where Elvoroz appears: door intro, footer "A product of ELVOROZ" badge + bottom byline, About page block, `Organization` JSON-LD (with logo; the site itself is the `Brand`).

## Door intro — "Welcome to the Elvoroz family"
* Two dark doors with gold trim and the Elvoroz mark on the seam swing open (≈1.2 s), light spills out, the welcome text appears, and the overlay fades after ≈3.7 s. Skip button, Esc/Enter/Space or a click skips. Reduced-motion users get a simple fade. Text follows the interface language (English/हिंदी).
* **When:** on any page load/refresh, but only if it was last shown at least `NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS` ago in that browser (default **2**, decimals allowed). Stored in `localStorage["th.intro.last"]`.
* **Never:** for bots/crawlers/automation (SEO and tests unaffected), on `/read`, `/offline`, `/admin*`, in print, or when storage is blocked.
* **No flash:** an inline head script (`src/lib/client/brandIntro.ts`) decides before first paint and sets `html[data-th-intro]`; the server-rendered overlay (`src/components/brand/BrandIntro.tsx`) is hidden by CSS otherwise (`src/styles/brand.css`). The Hindi-interface prompt waits until the intro has finished.
* **Switch off:** `NEXT_PUBLIC_ENABLE_BRAND_INTRO=false` and redeploy (both variables are build-time).
