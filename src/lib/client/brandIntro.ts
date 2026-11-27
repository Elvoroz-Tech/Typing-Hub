import { features, brandIntroHours } from "@/config/site";

export const BRAND_INTRO_KEY = "th.intro.last";
export const BRAND_INTRO_ATTR = "data-th-intro";

/**
 * Inline <head> script: decides BEFORE first paint whether the door intro is
 * due (last shown ≥ NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS ago), so the page
 * never flashes underneath it. Skipped for bots/automation, private utility
 * pages, and when storage is unavailable (so it can't repeat on every load).
 */
export const brandIntroScript = features.brandIntro
  ? `(function(){try{var n=navigator;if(n.webdriver||/bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(n.userAgent))return;if(/^\\/(read|offline|admin|api)(\\/|$)/.test(location.pathname))return;var k="${BRAND_INTRO_KEY}",t=Date.now(),l=Number(localStorage.getItem(k))||0;if(t-l<${Math.round(brandIntroHours * 3600_000)})return;localStorage.setItem(k,String(t));document.documentElement.setAttribute("${BRAND_INTRO_ATTR}","1");}catch(e){}})();`
  : "";
