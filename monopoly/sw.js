// Offline cache for Monopoly (bump VERSION to force update)
const VERSION = "monopoly-v44";
const PREFIX = VERSION.replace(/v[0-9]+$/, "");   // every game shares one origin (one CacheStorage): only ever delete THIS game's old caches
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon.png", "./board.js", "./brain.js", "./edition.js", "../firestick/monorules.js", "../records.js",
  // the photograph look (photo.js): the board, the pieces, the pins, the buildings, the cards, the desk; the dice are the shared photographed ones
  "./photo.js", "../ui/photo.js", "../ui/photo/cards/stock-white.webp", "../ui/photo/monopoly/band-h.webp", "../ui/photo/monopoly/band-v.webp", "../ui/photo/monopoly/board.webp", "../ui/photo/monopoly/card-chance.webp", "../ui/photo/monopoly/card-chest.webp", "../ui/photo/monopoly/fig-battleship.webp", "../ui/photo/monopoly/fig-boot.webp", "../ui/photo/monopoly/fig-cannon.webp", "../ui/photo/monopoly/fig-car-1935.webp", "../ui/photo/monopoly/fig-dog.webp", "../ui/photo/monopoly/fig-horse-rider.webp", "../ui/photo/monopoly/fig-iron.webp", "../ui/photo/monopoly/fig-lantern.webp", "../ui/photo/monopoly/fig-long-cannon.webp", "../ui/photo/monopoly/fig-purse.webp", "../ui/photo/monopoly/fig-race-car.webp", "../ui/photo/monopoly/fig-thimble.webp", "../ui/photo/monopoly/fig-top-hat.webp", "../ui/photo/monopoly/fig-wheelbarrow.webp", "../ui/photo/monopoly/hotel.webp", "../ui/photo/monopoly/house.webp", "../ui/photo/monopoly/ic-bulb-0.webp", "../ui/photo/monopoly/ic-bulb-90.webp", "../ui/photo/monopoly/ic-chance-0.webp", "../ui/photo/monopoly/ic-chance-180.webp", "../ui/photo/monopoly/ic-chance-270.webp", "../ui/photo/monopoly/ic-chest-0.webp", "../ui/photo/monopoly/ic-chest-270.webp", "../ui/photo/monopoly/ic-chest-90.webp", "../ui/photo/monopoly/ic-coin-0.webp", "../ui/photo/monopoly/ic-gotojail-0.webp", "../ui/photo/monopoly/ic-jail-0.webp", "../ui/photo/monopoly/ic-parking-0.webp", "../ui/photo/monopoly/ic-ring-0.webp", "../ui/photo/monopoly/ic-ring-270.webp", "../ui/photo/monopoly/ic-tap-0.webp", "../ui/photo/monopoly/ic-tap-180.webp", "../ui/photo/monopoly/ic-train-0.webp", "../ui/photo/monopoly/ic-train-180.webp", "../ui/photo/monopoly/ic-train-270.webp", "../ui/photo/monopoly/ic-train-90.webp", "../ui/photo/monopoly/note.webp", "../ui/photo/monopoly/notes.webp", "../ui/photo/monopoly/table-ph.webp", "../ui/photo/monopoly/table-tv.webp",
  "../ui/photo/yahtzee/d1-body.webp", "../ui/photo/yahtzee/d1-under.webp", "../ui/photo/yahtzee/d2-body.webp", "../ui/photo/yahtzee/d2-under.webp", "../ui/photo/yahtzee/d3-body.webp", "../ui/photo/yahtzee/d3-under.webp", "../ui/photo/yahtzee/d4-body.webp", "../ui/photo/yahtzee/d4-under.webp", "../ui/photo/yahtzee/d5-body.webp", "../ui/photo/yahtzee/d5-under.webp", "../ui/photo/yahtzee/d6-body.webp", "../ui/photo/yahtzee/d6-under.webp", "../ui/photo/yahtzee/roll-body.webp",
  // editions (batch 1): the catalogue list and every edition file, so any edition plays offline
  "./editions/index.js", "./editions/parker-1935.js", "./editions/classic-us-1936.js", "./editions/uk-1936.js", "./editions/classic-us-2008.js", "./editions/uk-2008.js",
  "../sound.js", "../skins.js", "../saves.js", "../names.js",
  "../ui/theme.css", "../ui/ui.js", "../ui/icons.js",
  "../ui/fonts/dmserifdisplay-latin.woff2", "../ui/fonts/dmserifdisplay-italic-latin.woff2", "../ui/fonts/manrope-var-latin.woff2",
  "../ui/tex/felt.webp", "../ui/tex/paper.webp", "../ui/tex/orb-gold.webp", "../ui/tex/orb-violet.webp", "../ui/tex/rays-core.webp",
  "../ui/art/icon-monopoly-192.png", "../ui/art/icon-monopoly-512.png", "../ui/art/icon-monopoly-maskable-512.png", "../ui/art/hero-monopoly.jpg"];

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
// Network-first for the page/HTML so updates always load fresh; cache-first for other assets.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const isDoc = e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html") || url.pathname.endsWith(".js");
  if (isDoc) {
    e.respondWith(
      fetch(fresh(e.request)).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request).then(h => h || caches.match("./index.html")))
    );
  } else {
    e.respondWith(
      caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }))
    );
  }
});
