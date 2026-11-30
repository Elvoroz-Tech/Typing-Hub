import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const paidPlans =
  ["1", "true", "yes", "on"].includes((process.env.NEXT_PUBLIC_ENABLE_PAID_PLANS || "").toLowerCase()) &&
  // Stripe hosts are only needed when Stripe is the provider. Razorpay uses a
  // full-page redirect to its hosted page, which needs no CSP allowance.
  (process.env.PAYMENT_PROVIDER || "razorpay") === "stripe";

// Google tag (GA4): hosts are allowed only when NEXT_PUBLIC_GOOGLE_TAG_ID is set.
const googleTag = /^(G|GT|AW|DC)-[A-Z0-9-]{4,}$/i.test((process.env.NEXT_PUBLIC_GOOGLE_TAG_ID || "").trim());
const GA_SCRIPT = googleTag ? " https://www.googletagmanager.com" : "";
const GA_CONNECT = googleTag ? " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com" : "";
const GA_IMG = googleTag ? " https://*.google-analytics.com https://*.googletagmanager.com" : "";

/**
 * Content-Security-Policy.
 * - 'unsafe-inline' for scripts is required by Next.js' inline bootstrap
 *   scripts unless every page is rendered dynamically with a nonce. We keep
 *   pages static (fast, cheap on the free tier, better SEO) and compensate
 *   with: no third-party script hosts, object-src 'none', base-uri 'self',
 *   frame-ancestors 'none', form-action 'self', and React's escaping.
 * - Stripe hosts are only allowed when paid plans are enabled AND PAYMENT_PROVIDER=stripe.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${paidPlans ? " https://js.stripe.com" : ""}${GA_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com${GA_IMG}`,
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}${paidPlans ? " https://api.stripe.com" : ""}${GA_CONNECT}`,
  `frame-src 'self'${paidPlans ? " https://js.stripe.com https://checkout.stripe.com" : ""}`,
  "media-src 'self' blob: data:",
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
const aiAvailable =
  (process.env.AI_MODE || "auto").toLowerCase() !== "off" &&
  (hasKey(process.env.ANTHROPIC_API_KEY) || hasKey(process.env.CLAUDE_API_KEY) || hasKey(process.env.OPENAI_API_KEY));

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
  // pdfkit reads its font data from disk at runtime, so it must not be bundled.
  serverExternalPackages: ["mongoose", "pdfkit", "svg-to-pdfkit", "fontkit"],
  // Standalone/Docker builds: ship the certificate fonts with the PDF route.
  outputFileTracingIncludes: {
    "/api/certificates/[code]/pdf": [
      "./node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-*.woff",
      "./node_modules/@fontsource/lexend/files/lexend-latin-*.woff",
      "./node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-*.woff",
      "./node_modules/pdfkit/js/data/**",
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        // Certificate pages are public by link but must never appear in search. robots.txt
        // allows crawling them so Google can SEE this header (a blocked URL can't be un-indexed).
        source: "/verify/:path+",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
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
    // Old URLs that must keep working (bookmarks, old links). RULE: nothing inside the
    // site may link to a source below — Search Console reports every crawled redirect as
    // "Page with redirect" (tests/seo.test.ts enforces this).
    return [
      { source: "/contac-us", destination: "/contact-us", permanent: true },
      { source: "/languages", destination: "/guides/hindi-typing", permanent: true },
    ];
  },
};

export default nextConfig;
