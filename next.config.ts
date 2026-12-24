import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const paidPlans =
  ["1", "true", "yes", "on"].includes((process.env.NEXT_PUBLIC_ENABLE_PAID_PLANS || "").toLowerCase()) &&
  // Stripe hosts are only needed when Stripe is the provider. Razorpay uses a
  // full-page redirect to its hosted page, which needs no CSP allowance.
  (process.env.PAYMENT_PROVIDER || "razorpay") === "stripe";

/**
 * Content-Security-Policy.
 * - 'unsafe-inline' for scripts is required by Next.js' inline bootstrap
 *   scripts unless every page is rendered dynamically with a nonce. We keep
 *   pages static (fast, cheap on the free tier, better SEO) and compensate
 *   with: no third-party script hosts, object-src 'none', base-uri 'self',
 *   frame-ancestors 'none', form-action 'self', and React's escaping.
 * - Stripe hosts are only allowed when paid plans are enabled AND PAYMENT_PROVIDER=stripe.
 * - Cloudflare Web Analytics hosts are only allowed when NEXT_PUBLIC_CF_BEACON_TOKEN is set.
 * - Google tag hosts are only allowed when NEXT_PUBLIC_GOOGLE_TAG_ID is a valid G-/GT-/AW-/DC- ID.
 */
const cfAnalytics = Boolean(process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim());
/**
 * Google tag (GA4, doc 33): its hosts are allowed only when NEXT_PUBLIC_GOOGLE_TAG_ID is a valid ID — the same
 * test as src/lib/client/analytics.ts, so the CSP and the script loader always agree.
 */
const googleTag = /^(G|GT|AW|DC)-[A-Z0-9-]{4,}$/i.test((process.env.NEXT_PUBLIC_GOOGLE_TAG_ID || "").trim());
const gaScript = googleTag ? " https://www.googletagmanager.com" : "";
const gaConnect = googleTag
  ? " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com"
  : "";
const gaImg = googleTag ? " https://*.google-analytics.com https://*.googletagmanager.com" : "";
/**
 * Ads (v2.10.0): admins add images and videos by upload (Cloudinary) or by pasting any https:// address, so while
 * ads are on, images and media may load from any https host. Images/videos can't run code; scripts stay locked down.
 */
const adsOn = ["1", "true", "yes", "on"].includes((process.env.NEXT_PUBLIC_ENABLE_ADS || "").trim().toLowerCase());
const adMedia = adsOn ? " https:" : "";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${paidPlans ? " https://js.stripe.com" : ""}${cfAnalytics ? " https://static.cloudflareinsights.com" : ""}${gaScript}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com${gaImg}${adMedia}`,
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}${paidPlans ? " https://api.stripe.com" : ""}${cfAnalytics ? " https://cloudflareinsights.com" : ""}${gaConnect}`,
  `frame-src 'self'${paidPlans ? " https://js.stripe.com https://checkout.stripe.com" : ""}`,
  `media-src 'self' blob: data: https://res.cloudinary.com${adMedia}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

/**
 * AI availability is decided ONCE at build time for the browser:
 * if no key exists (or AI_MODE=off) the client never calls the AI API and
 * runs every fallback locally. The server makes the same decision once per
 * process in src/lib/server/ai/config.ts. Adding a key = redeploy.
 */
const hasKey = (v?: string) => !!v && v.trim() !== "";
// Docker builds (VPS) never see the API keys — they are runtime-only, because a build arg is stored in the image
// history. There NEXT_PUBLIC_AI_AVAILABLE=1/0 in .env decides; on Vercel (keys visible at build) it is detected.
const aiForced = (process.env.NEXT_PUBLIC_AI_AVAILABLE || "").trim();
const aiAvailable =
  (process.env.AI_MODE || "auto").toLowerCase() !== "off" &&
  (aiForced === "1" ||
    (aiForced !== "0" &&
      (hasKey(process.env.ANTHROPIC_API_KEY) || hasKey(process.env.CLAUDE_API_KEY) || hasKey(process.env.OPENAI_API_KEY))));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_AI_AVAILABLE: aiAvailable ? "1" : "0",
  },
  poweredByHeader: false,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  serverExternalPackages: ["mongoose"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        // 3D models, sounds and covers never change inside a version folder (new files go to /arcade/v2).
        source: "/arcade/v1/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // The service worker must always be re-checked so updates reach users.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  async redirects() {
    // Keep old SPA URLs working (bookmarks + any indexed links).
    return [
      { source: "/contac-us", destination: "/contact-us", permanent: true },
      { source: "/drills", destination: "/drills", permanent: false },
    ].filter((r) => r.source !== r.destination);
  },
};

export default nextConfig;
