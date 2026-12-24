/*
 * Service worker — offline practice + installable app.
 *  - Static build assets (/_next/static, fonts, icons) and game models / sounds (/arcade/v1): cache-first.
 *    A game that was opened once can be played offline. Changed arcade files must go into a new folder (/arcade/v2).
 *  - Pages: network-first, falling back to the cached copy, then to /offline.
 *  - /api/*: never cached (results queue offline in the page and sync later).
 * Bump VERSION to force every browser to refresh its caches.
 */
const VERSION = "v2.12.0";
const STATIC = `th-static-${VERSION}`;
const PAGES = `th-pages-${VERSION}`;
const PRECACHE = ["/", "/offline", "/exams", "/drills", "/games", "/daily", "/keyboard-check", "/hindi-keyboard", "/steno", "/10-key-test", "/text-expander", "/tools", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(new Request(u, { credentials: "same-origin" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("th-") && k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return;

  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/arcade/v1/") || /\.(woff2?|ttf|svg|png|ico|webp)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !url.pathname.startsWith("/user/") && !url.pathname.startsWith("/verify/")) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/offline"))),
    );
  }
});
