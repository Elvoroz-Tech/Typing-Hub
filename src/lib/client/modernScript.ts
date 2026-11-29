/** Shared by the server layout (inline <head> script) and vizPrefs. No "use client" on purpose. */
export const MODERN_KEY = "th.ui.modern.v1";

/** Runs before first paint so modern hover effects don't flash on/off. */
export const modernScript = `try{if(localStorage.getItem("${MODERN_KEY}")!=="0")document.documentElement.setAttribute("data-th-modern","")}catch(e){document.documentElement.setAttribute("data-th-modern","")}`;
