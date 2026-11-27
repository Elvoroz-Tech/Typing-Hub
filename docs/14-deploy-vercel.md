# 14 · Deploying on Vercel (testing)

1. Push the repo to GitHub and import it in Vercel. Framework: Next.js (auto). Root directory: repo root. `legacy/` is ignored via `.vercelignore`.
2. **Environment variables** (Production + Preview): everything from `.env.example` you need — at minimum `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_SITE_URL` (your vercel.app or custom domain), `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ADMIN_SECRET`, `CRON_SECRET`, an email provider, and keep:
   ```env
   NEXT_PUBLIC_ENABLE_ADS=false
   NEXT_PUBLIC_ENABLE_PAID_PLANS=false
   ```
3. **MongoDB Atlas:** Network Access → allow `0.0.0.0/0` (Vercel has no fixed IPs on Hobby). Use a strong DB user password.
4. Deploy. `vercel.json` registers the daily cleanup cron (`30 21 * * *` UTC = 03:00 IST; Hobby allows one run per day). Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.
5. Create the first admin (doc 03) and turn on 2FA.
6. Optional: Google sign-in (set the flag + client id/secret; add the callback URL in Google Cloud Console), Cloudinary for avatars.

**Renaming later:** change `NEXT_PUBLIC_APP_NAME` → Redeploy.

**Hobby plan rules:** non-commercial only — no ads, no payments. The natural editorial links to Reforix are fine.
