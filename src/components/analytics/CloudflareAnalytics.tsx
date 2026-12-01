import Script from "next/script";

/**
 * Cloudflare Web Analytics (free, cookie-less). Needed because the domain is
 * NOT proxied through Cloudflare (grey cloud), so Cloudflare can't inject the
 * beacon itself. Token: Cloudflare → Web Analytics → your site → Manage site
 * → JS snippet → the "token" value. Empty token = nothing is loaded.
 * `spa: true` counts Next.js client-side page changes as page views.
 */
export function CloudflareAnalytics() {
  const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim();
  if (!token) return null;
  return (
    <Script
      id="cf-web-analytics"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={JSON.stringify({ token, spa: true })}
    />
  );
}
