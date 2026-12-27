// Offline cache for Risk (bump VERSION to force update)
const VERSION = "risk-v32";
const PREFIX = VERSION.replace(/v[0-9]+$/, "");   // every game shares one origin (one CacheStorage): only ever delete THIS game's old caches
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon.png", "../sound.js", "../skins.js", "../saves.js", "../names.js", "../records.js", "./map.js", "./photo.js", "../ui/photo.js", "./engine.js", "./brain.js", "./board.js", "./ctrl.js",
  "../ui/theme.css", "../ui/ui.js", "../ui/icons.js",
  "../ui/fonts/dmserifdisplay-latin.woff2", "../ui/fonts/dmserifdisplay-italic-latin.woff2", "../ui/fonts/manrope-var-latin.woff2",
  "../ui/tex/felt.webp", "../ui/tex/paper.webp", "../ui/tex/orb-gold.webp", "../ui/tex/orb-violet.webp", "../ui/tex/rays-core.webp",
  "../ui/art/icon-risk-192.png", "../ui/art/icon-risk-512.png", "../ui/art/icon-risk-maskable-512.png", "../ui/art/hero-risk.jpg", "../ui/photo/risk/map.webp", "../ui/photo/risk/army-red.webp", "../ui/photo/risk/army-blue.webp", "../ui/photo/risk/army-green.webp", "../ui/photo/risk/army-yellow.webp", "../ui/photo/risk/army-black.webp", "../ui/photo/risk/army-pink.webp", "../ui/photo/risk/army-neutral.webp", "../ui/photo/yahtzee/d1-under.webp", "../ui/photo/yahtzee/d2-under.webp", "../ui/photo/yahtzee/d3-under.webp", "../ui/photo/yahtzee/d4-under.webp", "../ui/photo/yahtzee/d5-under.webp", "../ui/photo/yahtzee/d6-under.webp", "../ui/photo/risk/a-roll.webp", "../ui/photo/risk/table-tv.webp", "../ui/photo/risk/table-ph.webp", "../ui/photo/risk/a1-body.webp", "../ui/photo/risk/a2-body.webp", "../ui/photo/risk/a3-body.webp", "../ui/photo/risk/a4-body.webp", "../ui/photo/risk/a5-body.webp", "../ui/photo/risk/a6-body.webp"];

// Updates: a new VERSION re-downloads every asset (cache "reload" skips the browser's HTTP cache, so cache-first icons are fresh too)
// and takes over at once (skipWaiting + clients.claim). Pages and scripts are network-first, so a published update loads on the
// next launch or navigation by itself; an open game is never reloaded.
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
