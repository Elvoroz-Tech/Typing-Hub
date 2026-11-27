import { siteConfig, absoluteUrl } from "@/config/site";

export const dynamic = "force-static";

/** RFC 9116 security.txt — where to report vulnerabilities. */
export function GET() {
  const expires = new Date(Date.now() + 365 * 86400_000).toISOString();
  const body = `Contact: mailto:${siteConfig.supportEmail}\nExpires: ${expires}\nPreferred-Languages: en, hi\nCanonical: ${absoluteUrl("/.well-known/security.txt")}\nPolicy: ${absoluteUrl("/terms")}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
