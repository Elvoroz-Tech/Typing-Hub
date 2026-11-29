# syntax=docker/dockerfile:1
# ── VPS image (Vercel does NOT use this file) ───────────────────────────────
# Multi-stage build → small standalone Next.js server running as non-root.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are baked in at build time — pass them as build args
# (docker compose reads them from .env automatically).
ARG NEXT_PUBLIC_APP_NAME
ARG NEXT_PUBLIC_APP_SHORT_NAME
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_PUBLISHER_NAME
ARG NEXT_PUBLIC_PUBLISHER_URL
ARG NEXT_PUBLIC_ENABLE_ADS
ARG NEXT_PUBLIC_ENABLE_PAID_PLANS
ARG NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN
ARG NEXT_PUBLIC_ENABLE_INSTITUTES
ARG NEXT_PUBLIC_ENABLE_PWA
ARG NEXT_PUBLIC_ENABLE_BRAND_INTRO
ARG NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS
ARG NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
ARG NEXT_PUBLIC_BING_SITE_VERIFICATION
ARG NEXT_PUBLIC_GOOGLE_TAG_ID
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app && apk add --no-cache wget
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
