// Offline cache for Guess Who (bump VERSION to force update)
const VERSION = "guesswho-v5";
const PREFIX = VERSION.replace(/v[0-9]+$/, "");   // every game shares one origin (one CacheStorage): only ever delete THIS game's old caches
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "../sound.js", "../skins.js", "../saves.js", "../names.js", "../records.js", "./engine.js", "./brain.js", "./faces.js", "./board.js", "./music.js", "./game.js",
  "../ui/theme.css", "../ui/ui.js", "../ui/icons.js", "../ui/photo.js", "./photo.js", "../ui/photo/guesswho/back.webp", "../ui/photo/guesswho/table-ph.webp", "../ui/photo/guesswho/c00.webp", "../ui/photo/guesswho/c01.webp", "../ui/photo/guesswho/c02.webp", "../ui/photo/guesswho/c03.webp", "../ui/photo/guesswho/c04.webp", "../ui/photo/guesswho/c05.webp", "../ui/photo/guesswho/c06.webp", "../ui/photo/guesswho/c07.webp", "../ui/photo/guesswho/c08.webp", "../ui/photo/guesswho/c09.webp", "../ui/photo/guesswho/c10.webp", "../ui/photo/guesswho/c11.webp", "../ui/photo/guesswho/c12.webp", "../ui/photo/guesswho/c13.webp", "../ui/photo/guesswho/c14.webp", "../ui/photo/guesswho/c15.webp", "../ui/photo/guesswho/c16.webp", "../ui/photo/guesswho/c17.webp", "../ui/photo/guesswho/c18.webp", "../ui/photo/guesswho/c19.webp", "../ui/photo/guesswho/c20.webp", "../ui/photo/guesswho/c21.webp", "../ui/photo/guesswho/c22.webp", "../ui/photo/guesswho/c23.webp",
  "../ui/fonts/dmserifdisplay-latin.woff2", "../ui/fonts/dmserifdisplay-italic-latin.woff2", "../ui/fonts/manrope-var-latin.woff2",
  "../ui/tex/felt.webp", "../ui/tex/paper.webp", "../ui/tex/orb-gold.webp", "../ui/tex/orb-violet.webp", "../ui/tex/rays-core.webp",
  "../ui/art/icon-guesswho-192.png", "../ui/art/icon-guesswho-512.png", "../ui/art/icon-guesswho-maskable-512.png", "../ui/art/hero-guesswho.jpg"];

// Updates: a new VERSION re-downloads every asset (cache "reload" skips the browser's HTTP cache, so cache-first icons are fresh too)
// and takes over at once (skipWaiting + clients.claim). Pages and scripts are network-first, so a published update
// loads on the next launch or navigation by itself; an open game is never reloaded.
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// Pages and scripts always ask the server whether they changed (a cheap "304 not modified" when not), so a published update
// loads on the very next launch instead of up to 10 minutes later (GitHub Pages' HTTP cache time), and a new page never runs
// with an older script left in the browser's HTTP cache. Old engines that can't copy a request this way just fetch it as before.
const fresh = req => { try { return new Request(req, { cache: "no-cache" }); } catch (x) { return req; } };
// Network-first for the page so updates always load fresh; cache-first for other assets.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const isDoc = e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html") || url.pathname.endsWith(".js");
  if (isDoc) {
    e.respondWith(
      fetch(fresh(e.request)).then(res => { const c = res.clone(); caches.open(VERSION).then(x => x.put(e.request, c)).catch(()=>{}); return res; })
        .catch(() => caches.match(e.request).then(h => h || caches.match("./index.html")))
    );
  } else {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => { const c = res.clone(); caches.open(VERSION).then(x => x.put(e.request, c)).catch(()=>{}); return res; })));
  }
});
