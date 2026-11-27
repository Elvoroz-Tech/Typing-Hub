/**
 * Theme boot script. Lives in a plain module (no "use client") so the server
 * layout receives the actual string. Exporting it from a client component
 * turns it into a client reference, and the inline <script> would contain a
 * stub function instead of this code.
 */
export const THEME_KEY = "th.theme";

/** Inline script (in <head>) that applies the theme before first paint — no flash. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
