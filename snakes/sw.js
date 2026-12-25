// Offline cache for Snakes and Ladders (bump VERSION to force update)
const VERSION = "snakes-v20";
const PREFIX = VERSION.replace(/v[0-9]+$/, "");   // every game shares one origin (one CacheStorage): only ever delete THIS game's old caches
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "../sound.js", "../skins.js", "../saves.js", "../names.js", "../records.js", "./boards.js", "./engine.js", "./brain.js", "./board.js", "./game.js",
  "../ui/theme.css", "../ui/ui.js", "../ui/icons.js", "../ui/photo.js", "../ui/lit.js", "./photo.js", "../ui/photo/snakes/lacquer.webp", "../ui/photo/snakes/table-ph.webp", "../ui/photo/bingo/ball-shade.webp", "../ui/photo/bingo/ball-shine.webp", "../ui/photo/yahtzee/roll-body.webp", "../ui/photo/yahtzee/d1-body.webp", "../ui/photo/yahtzee/d1-under.webp", "../ui/photo/yahtzee/d2-body.webp", "../ui/photo/yahtzee/d2-under.webp", "../ui/photo/yahtzee/d3-body.webp", "../ui/photo/yahtzee/d3-under.webp", "../ui/photo/yahtzee/d4-body.webp", "../ui/photo/yahtzee/d4-under.webp", "../ui/photo/yahtzee/d5-body.webp", "../ui/photo/yahtzee/d5-under.webp", "../ui/photo/yahtzee/d6-body.webp", "../ui/photo/yahtzee/d6-under.webp",
  "../ui/fonts/dmserifdisplay-latin.woff2", "../ui/fonts/dmserifdisplay-italic-latin.woff2", "../ui/fonts/manrope-var-latin.woff2",
  "../ui/tex/felt.webp", "../ui/tex/paper.webp", "../ui/tex/orb-gold.webp", "../ui/tex/orb-violet.webp", "../ui/tex/rays-core.webp",
  "../ui/art/icon-snakes-192.png", "../ui/art/icon-snakes-512.png", "../ui/art/icon-snakes-maskable-512.png", "../ui/art/hero-snakes.jpg"];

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
