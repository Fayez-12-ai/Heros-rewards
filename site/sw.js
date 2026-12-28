/* Offline support. Bump VERSION whenever you publish changes. */
const VERSION = "kr-v12";
const AUDIO = "kr-audio-1";   // recorded voices never change: kept across versions
const SHELL = ["./", "index.html", "styles.css", "privacy.html", "manifest.webmanifest",
  "js/main.js", "js/content.js", "js/backend.js", "js/firebase-config.js", "js/games.js", "js/theme.js", "js/store.js", "js/speech.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/favicon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== AUDIO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Firebase SDK files and fonts never change for a given URL: cache first.
  if (url.href.startsWith("https://www.gstatic.com/firebasejs/") || url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return; // leave Firebase APIs alone
  // Game voices: cache first, so they play offline after the first time.
  if (url.pathname.includes("/audio/")) {
    e.respondWith(caches.open(AUDIO).then(c => c.match(url.href).then(hit => hit || fetch(url.href).then(res => {
      if (res.status === 200) c.put(url.href, res.clone());
      return res;
    }))));
    return;
  }
  // Own files: network first so updates arrive, cache when offline.
  e.respondWith(fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("index.html") : undefined))));
});
