# 28 · Site name, domain and SEO files

## Name and domain (decided)
The site is **Typing Yatra** at **https://typingyatra.online** (v2.4; previously the placeholder "TypingHub", which collided with typinghub.in). These are the defaults in `src/config/site.ts`, `.env.example`, Docker and `seo-static/`. The name is still one variable: set `NEXT_PUBLIC_APP_NAME` (and optionally `NEXT_PUBLIC_APP_SHORT_NAME`) and redeploy — metadata, OG image, manifest, emails, JSON-LD, footer, certificates all follow. **Do not** change `DB_COLLECTION_PREFIX`.

## Domain
`NEXT_PUBLIC_SITE_URL=https://typingyatra.online` (no trailing slash) and redeploy. Every SEO file is generated from it:

| URL | Source | Notes |
|---|---|---|
| `/robots.txt` | `src/app/robots.ts` | blocks /api, /admin, /user, /read, /offline. `/verify/*` is crawlable on purpose (noindex via meta + `X-Robots-Tag`). Explicit allow for search/answer bots; AI-training bots blocked only if `ROBOTS_BLOCK_AI_TRAINING=1` |
| `/sitemap.xml` | `src/app/sitemap.ts` | all exams, tools, professions, games, guides; hreflang en-IN/hi-IN |
| `/manifest.webmanifest` | `src/app/manifest.ts` | installable app, shortcuts |
| `/llms.txt` | `src/app/llms.txt/route.ts` | plain summary for AI search tools |
| `/.well-known/security.txt` | route | RFC 9116 contact |
| `/humans.txt` | route | |
| `/opensearch.xml` | route | "search this site" from the address bar |
| `/icon`, `/opengraph-image` | existing | |

Static copies for reference/other hosts live in `seo-static/` — regenerate with your domain:
```
npm run seo:export            # defaults to https://typingyatra.online; SITE_URL=… to override
```
(Don't copy them into `public/` — Next serves the dynamic versions and would conflict.)

## Search consoles
Add `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION`, redeploy, then submit `https://typingyatra.online/sitemap.xml`.
