# 28 · Site name, domain and SEO files

## Name collision (decide before launch)
A competitor already runs SSC CHSL mocks at **typinghub.in**. Using "TypingHub" will compete with them in search and confuse users. The name is one variable: set `NEXT_PUBLIC_APP_NAME` (and optionally `NEXT_PUBLIC_APP_SHORT_NAME`) and redeploy — metadata, OG image, manifest, emails, JSON-LD, footer, certificates all follow. **Do not** change `DB_COLLECTION_PREFIX`.

## Domain
Set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` (no trailing slash) and redeploy. Every SEO file is generated from it:

| URL | Source | Notes |
|---|---|---|
| `/robots.txt` | `src/app/robots.ts` | blocks /api, /admin, /user, /read, /offline, /verify/* |
| `/sitemap.xml` | `src/app/sitemap.ts` | all exams, tools, professions, games, guides; hreflang en-IN/hi-IN |
| `/manifest.webmanifest` | `src/app/manifest.ts` | installable app, shortcuts |
| `/llms.txt` | `src/app/llms.txt/route.ts` | plain summary for AI search tools |
| `/.well-known/security.txt` | route | RFC 9116 contact |
| `/humans.txt` | route | |
| `/opensearch.xml` | route | "search this site" from the address bar |
| `/icon`, `/opengraph-image` | existing | |

Static copies for reference/other hosts live in `seo-static/` — regenerate with your domain:
```
SITE_URL=https://your-domain.com npm run seo:export
```
(Don't copy them into `public/` — Next serves the dynamic versions and would conflict.)

## Search consoles
Add `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION`, redeploy, then submit `https://your-domain.com/sitemap.xml`.
