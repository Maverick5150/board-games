// Offline cache for Motocross War (the season files data/<series>-<year>.js are cached on first use: every .js the page fetches is stored) (bump VERSION to force update)
const VERSION = "mxwar-v194";
const PREFIX = VERSION.replace(/v[0-9]+$/, "");   // every game shares one origin (one CacheStorage): only ever delete THIS game's old caches
// [bcast] the music (mxshow S0): mxwar/audio/<pkg>/ (pkg.json + the content-hashed .m4a files) lives in its own cache, filled on first use and KEPT across
// versions (a new VERSION never re-downloads audio: a changed file has a new name), cache-first; Range requests (the streamed menu tracks) are answered
// from the cached whole file, so the music plays offline once heard online. [/bcast]
const AUDIO = "mxwar-audio-1";
// The big pictures (mxwar/art/*.webp: crowds, skies, soils, trees, about 15 MB) are NOT in the install list: a device keeps only the ones its venue and picture
// setting really draw, fetched the first time they are used, in a cache of their own that a new VERSION never empties. A later use is answered from it at once
// and asks the server in the background with If-None-Match (a 304 costs nothing); a changed picture replaces the kept one. Bump ART to drop them all.
const ART = "mxwar-art-1";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "../sound.js", "../skins.js", "../saves.js", "../names.js", "../records.js", "./data/index.js", "./data/bnmap.js", "./class.js", "./engines.js", "./data/history.js", "./race.js", "./time.js", "./round.js", "./season.js", "./journal.js", "./memory.js", "./truth.js", "./words.js", "./words-41.js", "./words-class.js", "./announce-lines.js", "./intensity-data.js", "./intensity.js", "./announce.js", "./brain.js", "./art.js", "./track.js", "./booth.js", "./setbox.js","./saynames.js", "./sayclose.js", "./namebank.js","./game.js",
  /* [bcast] */ "./mxsound.js", "./mxmusic.js", /* [/bcast] */
  "../ui/theme.css", "../ui/voice.css", "../ui/ui.js","../ui/getapp.js", "../ui/icons.js", "../ui/picker.js", "../ui/voice.js",
  "../ui/fonts/dmserifdisplay-latin.woff2", "../ui/fonts/dmserifdisplay-italic-latin.woff2", "../ui/fonts/manrope-var-latin.woff2",
  "../ui/tex/felt.webp", "../ui/tex/paper.webp", "../ui/tex/orb-gold.webp", "../ui/tex/orb-violet.webp", "../ui/tex/rays-core.webp",
  "../ui/art/icon-mxwar-r-192.png", "../ui/art/hero-mxwar.jpg"];
// the 3D race view (race3d.js and its modules from the development branch mxvis, mxwar/CONTRACT.md): every module, the course scripts, the dirt tiles, three.js r160
// and the add-ons the view imports. BG_audit/sprint/mxlive/sync-view.sh copies the view and rewrites the next two lines (the synced commit; the list).
// mxwar 3D view: synced from mxvis fd207c6 (BG_audit/sprint/mxlive/sync-view.sh writes this line and the ASSETS3D list)
const ASSETS3D = [/*3d:assets*/ "./show-look.js", "./r3d-pits.js", "./r3d-lineup.js", "./r3d-iv-man.js", "./r3d-iv-folk.js", "./r3d-iv-crew.js", "./r3d-finfx.js", "./r3d-podium.js", "./art/fx-fire-jet.webp", "./art/fx-fire-jet-lo.webp", "./r3d-phone-post.js", "./r3d-upscale.js", "./r3d-cull.js", "./r3d-trees.js", "./r3d-stadium-bake.js", "./r3d-stadium-speedway.js", "./r3d-stadium-kinds.js", "./r3d-stadium-roof.js", "./r3d-stadium-shape.js", "./r3d-stadium-view.js", "./r3d-lot.js", "./r3d-pyro.js", "./data/culture-places.js", "./r3d-weather.js", "./r3d-trackside.js", "./r3d-key.js", "./r3d-feet.js", "./r3d-preshow.js", "./r3d-show.js", "./show.js", "./photos.js", "./show-pics.js", "./show-ui.js", "./r3d-land.js", "./r3d-olddays.js", "./r3d-interview.js", "./interviews.js", "./words-15.js", "./interview-ui.js", "./r3d-camfix.js", "./r3d-apart.js", "./r3d-start-go.js", "./r3d-mem.js", "./r3d-guard.js", "./data/riderlore.js", "./marks.js", "./r3d-culture.js", "./r3d-home.js", "./r3d-marks.js", "./gatehold.js", "./r3d-pregate.js", "./r3d-gatecrew.js", "./r3d-gatesteel.js", "./art/hold/sx-night.webp", "./art/hold/sx-dusk.webp", "./art/hold/sx-dome.webp", "./art/hold/sx-speed.webp", "./art/hold/sx-old.webp", "./art/hold/mx-hills-noon.webp", "./art/hold/mx-hills-gold.webp", "./art/hold/mx-mount.webp", "./art/hold/mx-woods-cu.webp", "./art/hold/mx-woods-gold.webp", "./art/hold/mx-sand.webp", "./art/hold/mx-hazy.webp", "./art/hold/mx-over.webp", "./art/hold/mx-after.webp", "./art/hold/mx-rain.webp", "./art/hold/mx-old.webp", "./r3d-mood.js", "./r3d-dirt-pebbles.js", "./r3d-dirt-soil.js", "./r3d-site.js", "./r3d-ruts.js", "./rough.js", "./rough-ui.js", "./words-10.js", "./r3d-style.js", "./rcard.js", "./r3d-portrait.js", "./styles.js", "./r3d-phonegfx.js", "./r3d-settle.js", "./r3d-joy.js", "./r3d-director.js", "./r3d-linecam.js", "./r3d-lines.js", "./course.js", "./crashsim.js", "./r3d-getup.js", "./r3d-after.js", "./r3d-jumps.js", "./r3d-air.js", "./r3d-riding.js", "./r3d-shade.js", "./r3d-sky.js", "./r3d-gear.js", "./data/tracks.js", "./data/real.js", "./data/ground.js", "./site.js", "./layouts.js", "./onerace.js", "./r3d-bike-model.js", "./r3d-bike.js", "./r3d-cams.js", "./r3d-crash.js", "./r3d-surf.js", "./r3d-crowd.js", "./r3d-dirt-relief.js", "./r3d-fx.js", "./r3d-lead-env.js", "./r3d-lead-post.js", "./r3d-look.js", "./r3d-outdoor.js", "./r3d-out-base.js", "./r3d-out-fence.js", "./r3d-out-things.js", "./r3d-out-paint.js", "./r3d-out-meadow.js", "./r3d-camp.js", "./r3d-flight.js", "./r3d-finish.js", "./r3d-exit.js", "./r3d-exitgate.js", "./venues.js", "./tree-atlas.js", "./crowd-atlas.js", "./r3d-perf-bench.js", "./r3d-perf-warm.js", "./r3d-crew.js", "./r3d-props.js", "./r3d-quality.js", "./r3d-rider-apparel.js", "./r3d-rider-model.js", "./r3d-rider-pose.js", "./r3d-rider-gate.js", "./r3d-riders.js", "./r3d-stadium-art.js", "./r3d-stadium-bowl.js", "./r3d-floor.js", "./r3d-dirt-clods.js", "./r3d-track.js", "./r3d-util.js", "./r3d-world.js", "./race3d.js", "./r3d-dirt-tiles.js", "../ui/vendor/three-0.160.0.module.min.js", "../ui/vendor/three-addons/Pass.js", "../ui/vendor/three-addons/SMAAPass.js", "../ui/vendor/three-addons/SMAAShader.js" /*/3d:assets*/, "./r3d-flags.js", "./r3d-rider-elbow.js"];

ASSETS3D.push("./r3d-podium-men.js");   // the podium's men and the people in front of it (r3d-podium.js imports it; a line of its own: the list above is synced)
ASSETS3D.push("./r3d-calm.js");   // the calm cameraman (r3d-cams.js imports it; a line of its own: the list above is synced)
ASSETS3D.push("./r3d-rider-cloth.js", "./art/rider-cloth.webp");   // the cloth package: the riders' folds baked from a cloth simulation (a line of its own: the list above is synced)
ASSETS3D.push("./art/grass-blades.webp", "./art/grass-blades-lo.webp");   // the meadow package: the grass by the lens (r3d-out-meadow.js), offline from the first visit (a line of its own: the list above is synced)
ASSETS3D.push("./r3d-pile.js","./r3d-pileplan.js","./r3d-pilefate.js","./r3d-pilelay.js","./r3d-pilebump.js");   // past a fall on the ground: slow, round it, never over anybody (a line of its own: the list above is synced)
ASSETS3D.push("./r3d-dirt-light.js");   // the dirt outdoors: its brightness and its sun (a line of its own)
ASSETS3D.push("./r3d-rider-seat.js");   // the trousers: hips, buttocks and legs as one skin (a line of its own)
ASSETS3D.push("./r3d-crisp.js");   // crystal clear surfaces: the lettering pictures at their tier's size, the near print, the catch net (a line of its own)
ASSETS3D.push("./r3d-spray.js");   // flying dirt: the round knobbly lumps (a line of its own: the list above is synced)
ASSETS3D.push("./r3d-roost.js");   // flying dirt you can see from the sofa: the fan, the start's wall, the landing ring, the water (a line of its own: the list above is synced)
ASSETS3D.push("./r3d-paddock.js");   // the teams' paddock on a speedway's infield (a line of its own)
ASSETS3D.push("./r3d-culture-flags.js");   // the place's flags and the fans' signs (a line of its own: the list above is synced)
ASSETS3D.push("./r3d-rider-skin.js");   // team E7: the sculpted rider skin (a line of its own)
ASSETS3D.push("./r3d-lanes.js");   // N1: the lane a rider holds beside others (a line of its own)
ASSETS3D.push("./r3d-solid.js");   // N1: the bikes are solid (a line of its own)
ASSETS3D.push("./r3d-startroad.js");   /* N1: a stretched old stadium's start road runs into its lap again */
ASSETS3D.push("./r3d-even.js");   /* N1: a speed plan a bike can ride: no spurt behind the finish line */
ASSETS3D.push("./r3d-lean.js");   /* N1: how he leans over a jump and into the landing */
ASSETS3D.push("./r3d-short.js");   /* N1: nobody loses his time in the air; who is too slow for a jump soaks it up */
ASSETS3D.push("./r3d-rideable.js");   /* N1: the measured ground without its steps */
ASSETS3D.push("./r3d-lineone.js");   /* N1: the line at the end of lap 1 is no step */
ASSETS3D.push("./r3d-straight.js");   /* N1: outdoors a straight is straight */
ASSETS3D.push("./r3d-gas.js");   /* N1: gas and brakes grow and fade */
ASSETS3D.push("./r3d-zip.js");   /* N1: the field plans its start together */
ASSETS3D.push("./r3d-mound.js");   /* N1: the mound a man did not clear */
ASSETS3D.push("./r3d-edge.js");   /* N1: the edge of the road */
ASSETS3D.push("./r3d-motion.js");   // the physics audit: the picture moves like a bike (the drawn line, the back wheel on its line, the wheels' road speed; a line of its own: the list above is synced)
ASSETS3D.push("./r3d-helmet.js");   // the helmet and goggles of the owner's photographs (r3d-rider-model.js and r3d-rider-apparel.js import it)
ASSETS3D.push("./r3d-leap.js");   // the leap: in the air the bike is one body, and how it comes down (race3d.js imports it; a line of its own: the list above is synced)
ASSETS3D.push("./r3d-catch.js");   // a landing under every flight that came down on flat dirt (race3d.js imports it)
ASSETS3D.push("./r3d-flow.js");   // the motion that is seen: a flight leaves the lip the way the bike goes (a line of its own)
ASSETS3D.push("./r3d-iv-people.js");   // the mechanic and the team manager who stand behind the rider in the interview, made by code (a line of its own)
ASSETS3D.push("./r3d-phone-shadow.js");   // the phone's picture: its soft shadows (r3d-phone-post.js imports it; a line of its own: the list above is synced)
ASSETS3D.push("./r3d-lady-b.js");   // the woman reporter of the interviews (team B), made by code (a line of its own)
ASSETS3D.push("./r3d-iv-fans.js");   // the people at the fence behind the interview, and those who walk past
// mxfix1 (review fix): the race screen's condensed face (index.html "MXW Barlow Condensed", assets/fonts/), offline from the first visit. The install drops
// a repeated address (Cache.addAll fails on a list that names one twice, and the visual pack's list names these files too)
const ASSETSF = ["./assets/fonts/barlowcondensed-600-latin.woff2", "./assets/fonts/barlowcondensed-700-latin.woff2"];
const once = l => { const seen = new Set(); return l.filter(u => { const k = new URL(u, self.location).href; if (seen.has(k)) return false; seen.add(k); return true; }); };
ASSETS.push("./quali.js", "./fantasy.js");   // fix49: qualifying and the fantasy top five (the model)
ASSETS.push("./raceday.js");   // both classes every race day (MXWar.Day)
ASSETS.push("./places.js");   // fix61: the real places, for the announcers
ASSETS.push("./show-talk.js");   // N5: the talk of the shows (the booth's segment mapping, the conversation plan)
ASSETS.push("./pileup.js");   // what a fall costs the men behind it (the model)
ASSETS.push("./race-show.js");   // the long pre-game and post-game shows of a round (a line of its own)
ASSETS.push("./show-formats.js");   // the formats of the long shows (chosen by the facts of the day)
ASSETS.push("./racecraft.js");   // number 39: racecraft and the form of the day (the model)
ASSETS.push("./causes.js");   // brief 98: why a rider goes down (the model, the picture and the words read it)
ASSETS.push("./injury.js", "./words-9.js");   // number 9: injuries (the model and the words)
ASSETS.push("./rivals.js");   // brief 95 B: the rivalries (the model and every word)
ASSETS.push("./lips.js");   // the reporter's lips: which sound of her sentence is heard when (interview-ui.js)
ASSETS.push("./boothclips.js", "./announce-rec.js", "./booth-memory.js");   // number 28: the recorded announcers' player (the packs in audio/booth/ are cached when used, by the audio branch below)
ASSETS.push("./exchanges-28.js", "./exchanges.js", "./callflow.js", "./joins.js");   // Adam and Eric together: the texts of the whole exchanges and their player (said only once recorded), the flow of the call, and the joins inside a sentence
ASSETS.push("./fightclock.js");   // N4: the clock of men who are not racing (FIGHT in the timing)
ASSETS.push("./fights.js", "./words-11.js");   // number 11: a fight after the flag and the security
ASSETS.push("./r3d-brawl-plan.js", "./r3d-brawl.js", "./r3d-brawl-cam.js", "./r3d-brawl-look.js");   // the fist fight, second version: its order, the two bodies and the security, its hand-held camera, the heads, helmets and blood
ASSETS.push("../firestick/mxdraw.html", "../firestick/games/mxwar-remote.js");   // number 32: a phone draws the race for the TV
ASSETS.push("./r3d-people.js", "./r3d-people-near.js", "./r3d-near-sets.js", "./r3d-folk-sets.js");   // the people: the crowd studio's ninety (r3d-people.js, crowd-atlas.js)
ASSETS.push("./trackpick.js");   // the track chooser (its pictures, art/tracks/, are fetched when a chooser opens and kept by the worker as they come: not listed here)
ASSETS.push("./trackshot.js");   // every round's own track photograph: the sharp pictures a page draws for itself and keeps (IndexedDB)
ASSETS.push("./beat.js");   // mxbeat: the beat model (MXWar.Beat; a line of its own: the ASSETS line is shared by several sprints)
ASSETS.push("./r3d-crew-body.js", "./r3d-crew-shape.js", "./r3d-crew-acts.js", "./r3d-crew-cards.js", "./r3d-crew-hands.js","./r3d-crew-face.js","./r3d-iv-truck.js", "./art/crew-hi.webp", "./art/crew-lo.webp", "./art/crew-cards.webp");   // package 9: the crew's body, cloth and skin (r3d-crew.js)
ASSETS.push("./r3d-crewstep.js");   // the crew steps out of the line of a bike that comes at them
ASSETS.push("./r3d-crowd-cells.js");   // the people in the stands: where each of the 64 is on the sheet (the pictures, art/stand2-*.webp, are fetched when a stadium is built)
ASSETS.push("./r3d-era.js", "./r3d-era-looks.js", "./r3d-era-bike.js", "./r3d-era-livery.js");   // the older seasons (1974 to 2019): periods and makers' colours, the bikes of their time, their printed graphics
ASSETS3D.push("./voices28.js", "./homes.js", "./words-28.js");   // voices28: the riders' regional voices (rules, home regions, answer texts; a line of its own, the synced ASSETS3D line is rewritten by sync-view.sh)
ASSETS3D.push("./r3d-people-light.js");   // the people's own light: the sky round a standing man and the bounce of the sunlit ground (r3d-people.js and the crew read it; a line of its own)
ASSETS3D.push("./r3d-hand.js");   // the hands package: the glove that is a hand, its fingers bent in the shader (a line of its own)

// Updates: a new VERSION re-downloads every asset (cache "reload" skips the browser's HTTP cache, so cache-first icons are fresh too)
// and takes over at once (skipWaiting + clients.claim). Pages and scripts are network-first, so a published update loads on the
// next launch or navigation by itself; an open game is never reloaded.
self.addEventListener("install", e => {
  e.waitUntil(Promise.all([caches.open(VERSION).then(c => c.addAll(once(ASSETS.concat(ASSETS3D, ASSETSF)).map(u => new Request(u, { cache: "reload" })))), audioWarm().catch(() => {})]).then(() => self.skipWaiting()));
});
// [bcast] the music's essentials go into the audio cache at install, once (a later version finds them there and downloads nothing): the package's manifest
// (its URL carries the content hash that mxsound.js names, read from that file, so a re-cut package needs no edit here), the theme, the open, the checkered
// fanfare, the post-race beds and the podium (about 1.7 MB). The first visit fetches the manifest before this worker controls the page, so without this the
// next visit offline had no package. The rotation's long tracks are cached when first heard.
const AUDIO_ESS = ["title", "open", "checkered", "recapB1", "recapB2", "podium"];
async function audioWarm() {
  const c = await caches.open(AUDIO);
  const src = await (await fetch("./mxsound.js", { cache: "no-cache" })).text();
  const h = (/PKGS=\{base:"([0-9a-f]+)"\}/.exec(src) || [])[1]; if (!h) return;
  const mu = new URL("./audio/base/pkg.json?h=" + h, self.location).href;
  let man = await c.match(mu);
  if (!man) { const r = await fetch(mu); if (r.status !== 200) return; await c.put(mu, r.clone()); man = r; }
  const m = await man.json();
  for (const n of AUDIO_ESS) {
    const cu = m.cues && m.cues[n]; if (!cu || !cu.file) continue;
    const u = new URL("./audio/base/" + cu.file, self.location).href;
    if (await c.match(u)) continue;
    const r = await fetch(u); if (r.status === 200) await c.put(u, r);
  }
}
// [/bcast]
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION && !k.startsWith("mxwar-audio-") && k !== ART).map(k => caches.delete(k))))   // [bcast] the audio cache is never an old version
      .then(() => self.clients.claim())
  );
});
// Pages and scripts always ask the server whether they changed (a cheap "304 not modified" when not), so a published update
// loads on the very next launch instead of up to 10 minutes later (GitHub Pages' HTTP cache time), and a new page never runs
// with an older script left in the browser's HTTP cache. Old engines that can't copy a request this way just fetch it as before.
const fresh = req => { try { return new Request(req, { cache: "no-cache" }); } catch (x) { return req; } };
const busy = res => { if (res && (res.status === 429 || res.status >= 500)) throw new Error("busy " + res.status); return res; };   // the site is overloaded (429, 5xx): the copy kept here is better than an error in place of a page or a script (2026-12-28)
// [bcast] only a complete, good answer is kept (a 404, a 500 or a partial 206 never goes into a cache) [/bcast]
const keep = (name, req, res) => { if (res && res.status === 200) { const c = res.clone(); caches.open(name).then(x => x.put(req, c)).catch(() => {}); } return res; };
// [bcast] the audio: cache-first by URL (the names and the manifest's ?h= carry a content hash); a Range request gets its slice of the cached whole file (206)
async function audio(req) {
  const url = req.url, c = await caches.open(AUDIO);
  // number 28: the booth's index.json is the one file of audio/booth/ that changes (the packs carry a content hash in their names): network first, the cached copy when offline
  if (/\/audio\/booth\/(index\.json|names\.json|n\/[^\/]+\.json)$/.test(new URL(url).pathname)) {   // names.json and the name shards n/<ab>.json keep their names when they change too (they were cache-first for ever: a new name never arrived)
    try { const res = await fetch(new Request(url, { cache: "no-cache" })); if (res.status === 200) { const old = await c.match(url), now = res.clone(); try { await c.put(url, res.clone()); } catch (x) { } boothPrune(c, old, now); } return res; }
    catch (x) { const hit = await c.match(url); if (hit) return hit; throw x; }
  }
  let hit = await c.match(url);
  if (!hit) {
    const res = await fetch(url, { credentials: "same-origin" });   // the whole file (no Range): stored once, every later range comes from it
    if (res.status !== 200) return res;
    try { await c.put(url, res.clone()); } catch (x) { }
    hit = res;
  }
  const range = req.headers.get("range");
  return range ? slice(hit, range) : hit;
}
// a new recording (or a new way of packing it) has new file names: the packs on this device that its index no longer names are let go. Nothing of audio/booth/ is ever fetched ahead by this worker: a pack comes when a race asks for it
async function boothPrune(c, old, now) {
  try {
    if (!old) return; const a = await old.text(), b = await now.text(); if (a === b) return;
    const names = new Set((JSON.parse(b).packs || []).map(p => p.f)); if (!names.size) return;
    for (const q of await c.keys()) { const m = /\/audio\/booth\/(p[^\/?]+\.mp3)$/.exec(new URL(q.url).pathname); if (m && !names.has(m[1])) await c.delete(q); }
  } catch (x) { }
}
async function slice(res, range) {
  const buf = await res.arrayBuffer(), n = buf.byteLength, type = res.headers.get("Content-Type") || "audio/mp4";
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
  if (!m || (m[1] === "" && m[2] === "")) return new Response(buf, { status: 200, headers: { "Content-Type": type, "Content-Length": String(n), "Accept-Ranges": "bytes" } });
  let a, b;
  if (m[1] === "") { a = Math.max(0, n - (+m[2])); b = n - 1; } else { a = +m[1]; b = m[2] === "" ? n - 1 : Math.min(+m[2], n - 1); }
  if (a >= n || a > b) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + n } });
  return new Response(buf.slice(a, b + 1), { status: 206, statusText: "Partial Content", headers: { "Content-Type": type, "Content-Range": "bytes " + a + "-" + b + "/" + n, "Content-Length": String(b - a + 1), "Accept-Ranges": "bytes" } });
}
// [/bcast]
async function art(req) {
  const c = await caches.open(ART), hit = await c.match(req);
  if (!hit) { const res = await fetch(req); if (res && res.status === 200) { try { await c.put(req, res.clone()); const u = new URL(req.url); if (u.search) { u.search = ""; await c.delete(u.href); } } catch (x) {} } return res; }   // (a changed picture has a new ?g= in its address: the copy of its old address is let go)
  const tag = hit.headers.get("ETag");
  if (tag) fetch(new Request(req.url, { headers: { "If-None-Match": tag }, credentials: "same-origin" })).then(res => { if (res && res.status === 200) return c.put(req, res); }).catch(() => {});
  return hit;
}
// Network-first for the page so updates always load fresh; cache-first for other assets.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin && url.pathname.indexOf("/mxwar/audio/") >= 0) { e.respondWith(audio(e.request)); return; }   // [bcast] the music [/bcast]
  if (url.origin === self.location.origin && /\/mxwar\/art\/.+\.webp$/.test(url.pathname)) { e.respondWith(art(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || Response.error()))); return; }
  const isDoc = e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith(".json");   // [bcast] .json too: a new manifest always loads [/bcast]
  if (isDoc) {
    e.respondWith(
      fetch(fresh(e.request)).then(busy).then(res => keep(VERSION, e.request, res))
        .catch(() => caches.match(e.request).then(h => h || (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error())))   // [bcast] only a page falls back to the game page: a script never cached fails as a script (it was handed index.html and threw "Unexpected token '<'") [/bcast]
    );
  } else {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => keep(VERSION, e.request, res))));
  }
});
