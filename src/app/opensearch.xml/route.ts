import { siteConfig, absoluteUrl } from "@/config/site";

export const dynamic = "force-static";

/** Lets browsers add "Search <site>" (search the exam catalogue from the address bar). */
export function GET() {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>${esc(siteConfig.shortName).slice(0, 16)}</ShortName>
  <Description>${esc(`Search typing tests on ${siteConfig.name}`)}</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Image width="64" height="64" type="image/png">${absoluteUrl("/icon")}</Image>
  <Url type="text/html" method="get" template="${absoluteUrl("/exams")}?q={searchTerms}"/>
</OpenSearchDescription>`;
  return new Response(body, { headers: { "Content-Type": "application/opensearchdescription+xml; charset=utf-8" } });
}
