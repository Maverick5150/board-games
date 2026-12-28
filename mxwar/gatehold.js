/* MOTOCROSS WAR - THE PICTURE WHILE THE 3D RACE GETS READY (the audit of the start, 2026-12-27: "a black picture for about four seconds").
   The card "The riders roll up to the gate" used to float over nothing. This paints what the place looks like before the first frame. A stadium: a dusk sky, the light towers with their haze, the roofline and the crowd's
   camera flashes. Outdoors (a motocross round is raced by day): a morning sky with sun haze, two rows of hills, the tree line, tents and flags, the grass and the wide start straight; the hills and trees of every place are
   its own (drawn from its name). With the name of the place and, where it says something new, of the race. CSS and one small SVG in one element (no picture file, nothing drawn per frame: the few animations run on the
   compositor, so they move while the page builds the 3D world).
   MXWar.GateHold.paint(host, title, sub, day): host = the element that holds the card (solo: .mx-v3hold, Party TV: .mxp-v3hold); title = the place, sub = the race, day = outdoors.
   MXWar.GateHold.cal(host, cal, day, ctx): the same from a round of the calendar {venue, city, state, name}; ctx = {series, year, round} (optional) also puts a FINISHED PHOTOGRAPH OF THE GAME ITSELF behind the name
   (art/hold/<kind>.webp: taken with the engine at its best quality from the ground at the start; 16 of them, chosen by the kind of place and the round's mood (r3d-mood.js) and by the era): it fades in over a quarter of a
   second once it is decoded (the drawn picture is under it until then and stays if the file is not there) and pushes in slowly. ES5, a plain script. */
(function () {
  "use strict";
  var G = (window.MXWar = window.MXWar || {}), done = false;
  function css() {
    if (done) return; done = true;
    var s = document.createElement("style");
    s.textContent =
      ".gh-p{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:linear-gradient(180deg,#07090f 0%,#10182a 38%,#3a2a2e 62%,#7a4a2c 72%,#2a1d16 72.2%,#1a120d 100%)}" +
      ".gh-p i{position:absolute;display:block}" +
      ".gh-roof{left:-5%;right:-5%;top:50%;height:23%;background:#0a0c12;clip-path:polygon(0 100%,0 38%,8% 30%,30% 18%,50% 14%,70% 18%,92% 30%,100% 38%,100% 100%)}" +
      ".gh-crowd{left:-5%;right:-5%;top:60%;height:12.4%;background:repeating-linear-gradient(90deg,#1b1620 0 6px,#2a2029 6px 9px,#15111a 9px 15px,#34262a 15px 17px)}" +
      ".gh-floor{left:0;right:0;top:72.2%;bottom:0;background:radial-gradient(90% 60% at 50% 0%,#5a3b28 0%,#2c1e15 60%,#150e0a 100%)}" +
      ".gh-lt{top:8%;width:11%;height:11%;border-radius:50%;background:radial-gradient(circle,rgba(255,244,214,.95) 0 6%,rgba(255,226,170,.5) 14%,rgba(255,200,120,.16) 40%,rgba(255,200,120,0) 70%);animation:ghGlow 3.2s ease-in-out infinite}" +
      ".gh-fl{width:6px;height:6px;border-radius:50%;background:#fff;opacity:0;animation:ghFlash 2.6s linear infinite}" +
      ".gh-n{position:absolute;left:4%;right:4%;top:14%;text-align:center}" +
      "html[data-tv] .gh-n{left:31%;right:3%}" +   /* (a TV shows the timing board on the left: the name of the place stands beside it, never under it) */
      ".gh-t{text-wrap:balance;color:#f3e6cf;font:700 clamp(1.4rem,5.4vw,3rem)/1.1 var(--font-ui,system-ui,sans-serif);letter-spacing:.04em;text-shadow:0 2px 18px rgba(0,0,0,.8)}" +
      ".gh-s{margin-top:.45em;color:#ecb967;font:600 max(14px,clamp(.7rem,1.9vw,1.1rem))/1.2 var(--font-ui,system-ui,sans-serif);letter-spacing:.18em;text-transform:uppercase}" +   /* (never under 14px: on the TV the stadium's name read at 13.2px) */
      /* outdoors, by day */
      ".gh-p.is-day{background:linear-gradient(180deg,#5f86ac 0%,#8fadc4 24%,#c9cfc9 44%,#e6d6b4 56%,#d9bf92 60%)}" +
      ".gh-p.is-day svg{position:absolute;inset:0;width:100%;height:100%;display:block}" +
      ".gh-sun{left:58%;top:12%;width:44%;height:62%;background:radial-gradient(circle,rgba(255,246,220,.95) 0 3%,rgba(255,232,180,.55) 10%,rgba(255,220,160,.2) 34%,rgba(255,220,160,0) 68%);animation:ghGlow 5s ease-in-out infinite}" +
      ".gh-mist{left:-20%;width:140%;top:50%;height:20%;background:radial-gradient(50% 60% at 30% 50%,rgba(255,236,200,.5),rgba(255,236,200,0) 70%),radial-gradient(46% 60% at 74% 56%,rgba(255,236,200,.42),rgba(255,236,200,0) 70%);animation:ghDrift 16s ease-in-out infinite alternate}" +
      ".gh-shade{inset:0;background:linear-gradient(180deg,rgba(10,16,26,.42) 0%,rgba(10,16,26,.1) 34%,rgba(12,9,6,0) 60%,rgba(12,9,6,.55) 100%)}" +
      ".gh-p.is-day .gh-t{color:#fff;text-shadow:0 2px 14px rgba(20,26,36,.75),0 0 2px rgba(20,26,36,.6)}" +
      ".gh-p.is-day .gh-s{color:#fff2d2;text-shadow:0 1px 8px rgba(20,26,36,.85)}" +
      ".gh-ph{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .25s ease-out;pointer-events:none}.gh-ph.is-on{opacity:1}" +
      ".gh-ph img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block;transform-origin:60% 58%;animation:ghPush 45s cubic-bezier(.25,.6,.35,1) forwards;will-change:transform}" +
      ".gh-ph:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,8,14,.5) 0%,rgba(6,8,14,.12) 26%,rgba(6,8,14,0) 52%,rgba(6,8,14,.46) 100%)}" +
      "@keyframes ghPush{from{transform:scale(1) translate3d(0,0,0)}to{transform:scale(1.13) translate3d(-1.2%,.8%,0)}}" +
      "@keyframes ghGlow{0%,100%{opacity:.78}50%{opacity:1}}" +
      "@keyframes ghFlash{0%,86%{opacity:0}88%{opacity:1}92%{opacity:.2}100%{opacity:0}}" +
      "@keyframes ghDrift{from{transform:translateX(-4%)}to{transform:translateX(4%)}}" +
      "@media (prefers-reduced-motion:reduce){.gh-lt,.gh-fl,.gh-sun,.gh-mist,.gh-ph img{animation:none}.gh-fl{opacity:0}}";
    document.head.appendChild(s);
  }
  function make() {
    var p = document.createElement("div"), h = "", i, x;
    p.className = "gh-p"; p.setAttribute("aria-hidden", "true");
    h += "<i class='gh-roof'></i><i class='gh-crowd'></i><i class='gh-floor'></i>";
    for (i = 0; i < 5; i++) h += "<i class='gh-lt' style='left:" + (6 + i * 20) + "%;animation-delay:" + (i * 0.55).toFixed(2) + "s'></i>";
    for (i = 0; i < 14; i++) { x = (i * 37 + 11) % 97; h += "<i class='gh-fl' style='left:" + (3 + x) + "%;top:" + (61 + (i * 13) % 9) + "%;animation-delay:" + ((i * 0.61) % 2.6).toFixed(2) + "s;animation-duration:" + (2.2 + (i % 4) * 0.5) + "s'></i>"; }
    h += "<div class='gh-n'><div class='gh-t'></div><div class='gh-s'></div></div>";
    p.innerHTML = h; return p;
  }
  /* a place's own dice: the same hills and trees every time */
  function dice(name) { var a = 2166136261, i; name = String(name || "x"); for (i = 0; i < name.length; i++) a = Math.imul(a ^ name.charCodeAt(i), 16777619); return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function f1(v) { return v.toFixed(1); }
  function ridge(rnd, y, amp, n) {   /* a hill line from left to right, closed at the foot (viewBox 1600 x 900) */
    var a = rnd() * 6, b = rnd() * 6, c = rnd() * 6, k1 = 1 + rnd() * 1.6, k2 = 3 + rnd() * 3, d = "M-20 640", i, x;
    for (i = 0; i <= n; i++) { x = i / n; d += "L" + f1(-20 + x * 1640) + " " + f1(y - amp * (0.55 * Math.sin(a + x * 6.283 * k1) + 0.3 * Math.sin(b + x * 6.283 * k2) + 0.12 * Math.sin(c + x * 60))); }
    return d + "L1620 640Z";
  }
  function trees(rnd, y, h, step) {   /* a wood: crowns of different height melting into one dark edge */
    var x = -20, d = "M-20 " + (y + 40), hh = h;
    while (x < 1630) { var w = step * (0.6 + rnd() * 0.9); hh += (h * (0.55 + rnd() * 0.75) - hh) * 0.6; d += "Q" + f1(x + w * 0.12) + " " + f1(y - hh) + " " + f1(x + w * 0.5) + " " + f1(y - hh * (0.96 + rnd() * 0.12)) + "Q" + f1(x + w * 0.9) + " " + f1(y - hh * 0.92) + " " + f1(x + w) + " " + f1(y - hh * (0.5 + rnd() * 0.3)); x += w; }
    return d + "L1630 " + (y + 40) + "Z";
  }
  function makeDay(name) {
    var p = document.createElement("div"), R = dice(name), s = "", i, x, w, c;
    p.className = "gh-p is-day"; p.setAttribute("aria-hidden", "true");
    s += "<svg viewBox='0 0 1600 900' preserveAspectRatio='xMidYMid slice'><defs>" +
      "<linearGradient id='ghG' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8a8a52'/><stop offset='1' stop-color='#5d5f36'/></linearGradient>" +
      "<linearGradient id='ghD' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8d6a48'/><stop offset='.35' stop-color='#6f4d33'/><stop offset='1' stop-color='#3a271b'/></linearGradient>" +
      "<filter id='ghB' x='-5%' y='-20%' width='110%' height='140%'><feGaussianBlur stdDeviation='2.2'/></filter></defs>";
    s += "<path d='" + ridge(R, 480, 46, 40) + "' fill='#a7b2ae' opacity='.75'/><path d='" + ridge(R, 512, 34, 48) + "' fill='#8b9a86' opacity='.85'/>";
    s += "<path d='" + trees(R, 540, 34, 26) + "' fill='#5d6c4f' opacity='.9'/><path d='" + trees(R, 566, 58, 44) + "' fill='#37452f'/>";
    s += "<rect x='-20' y='560' width='1640' height='120' fill='url(#ghG)'/><g filter='url(#ghB)'>";
    for (i = 0; i < 9; i++) { x = 40 + i * 178 + R() * 90; w = 54 + R() * 46; c = ["#f2efe6", "#e9e4d6", "#c8372c", "#2f5fa8", "#f2efe6"][Math.floor(R() * 5)]; s += "<path d='M" + f1(x) + " 578l" + f1(w / 2) + " -" + f1(20 + R() * 10) + "l" + f1(w / 2) + " " + f1(20 + R() * 4) + "v26h-" + f1(w) + "z' fill='" + c + "'/>"; }
    for (i = 0; i < 150; i++) { x = R() * 1600; w = 15 + R() * 11; s += "<path d='M" + f1(x) + " " + f1(628 + R() * 10) + "v-" + f1(w) + "' stroke='" + ["#23262c", "#3a4252", "#d9d5ca", "#7e2f2a", "#55617a", "#2f3b2c"][Math.floor(R() * 6)] + "' stroke-width='" + f1(6 + R() * 3) + "' stroke-linecap='round'/>"; }
    s += "</g>";
    for (i = 0; i < 7; i++) { x = 90 + i * 238 + R() * 60; c = ["#c8372c", "#e8b23a", "#2f5fa8", "#f2efe6"][i % 4]; s += "<path d='M" + f1(x) + " 640v-92' stroke='#3b3b38' stroke-width='3'/><path d='M" + f1(x) + " 549q14 -5 26 1t24 -1v15q-12 5 -24 0t-26 1z' fill='" + c + "'/>"; }
    s += "<path d='M-20 640C400 628 1200 628 1620 640V920H-20Z' fill='url(#ghD)'/>";
    for (i = 0; i < 26; i++) { x = -500 + i * 104 + R() * 26; s += "<path d='M" + f1(800 + (x - 800) * 0.34) + " 646L" + f1(x) + " 905l" + f1(16 + R() * 16) + " 0Z' fill='" + (i % 2 ? "#2c1c12" : "#9a7450") + "' opacity='" + (0.14 + R() * 0.16).toFixed(2) + "'/>"; }
    s += "</svg>";
    p.innerHTML = s + "<i class='gh-sun'></i><i class='gh-mist'></i><i class='gh-shade'></i><div class='gh-n'><div class='gh-t'></div><div class='gh-s'></div></div>";
    return p;
  }
  /* the race's name only where it says something the place's name does not ("Fox Raceway at Pala / Fox Raceway Motocross" said it twice): else the town */
  function words(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(function (w) { return w && !/^(the|at|of|and|in|park|raceway|speedway|stadium|motocross|supercross|mx|national|nationals|round|race|pro|grand|prix)$/.test(w); }); }
  function second(c, day) {
    var place = c.venue || c.city || "", have = words(place), nm = c.name || "", rest = words(nm).filter(function (w) { return have.indexOf(w) < 0; }), town = [c.city, c.state].filter(Boolean).join(", ");
    if (nm && rest.length && (!day || rest.join(" ") !== words(c.city).join(" "))) return nm;
    return c.venue && town && c.venue !== town ? town : "";
  }
  /* ---------------- the photograph ---------------- */
  var BASE = (function () { var s = document.currentScript && document.currentScript.src || "", i, a; if (!s) { a = document.getElementsByTagName("script"); for (i = 0; i < a.length; i++) if (/gatehold\.js/.test(a[i].src || "")) s = a[i].src; } return s.replace(/[^\/]*$/, ""); })();
  var KEYS = ["sx-night", "sx-dusk", "sx-dome", "sx-speed", "sx-old", "mx-hills-noon", "mx-hills-gold", "mx-mount", "mx-woods-cu", "mx-woods-gold", "mx-sand", "mx-hazy", "mx-over", "mx-after", "mx-rain", "mx-old"];
  try { setTimeout(function () { try { (new Function("u", "return import(u)"))(BASE + "r3d-mood.js").then(function () { }, function () { }); } catch (e) { } }, 800); } catch (e) { }   /* (the mood's module is fetched while the page is idle: the picture then needs no wait for it) */
  function lum(h) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h || ""); return m ? (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) / 255 : 0.4; }
  function landOf(c) {   /* the place's own land (venues.js): peaks, woods, sand or hills */
    try { var V = G.Venues && G.Venues.look && G.Venues.look(c.venue, c.city, c.state), r = V && V.row; if (!r) return "hills"; if (r.f === "mount") return "mount"; if ((r.w || 0) >= 0.6) return "woods"; if (!r.y && lum(r.d && r.d[0]) > 0.58) return "sand"; } catch (e) { }
    return "hills"; }
  function keyOf(look, m, year, c) {
    var ar = String(look && look.around || ""), n = m && m.name || "noon";
    if (/^stadium|^beach/.test(ar) || (look && look.night && !/^hills/.test(ar))) { if (/^beach/.test(ar)) return "sx-speed"; if (year && year < 1990) return "sx-old"; if (n === "dome") return "sx-dome"; return (m && m.dusk) || n === "dusk" ? "sx-dusk" : "sx-night"; }
    if (year && year < 1985) return "mx-old";
    if (n === "rain" || n === "after" || n === "over" || n === "hazy") return "mx-" + n;
    var l = landOf(c); if (l === "mount") return "mx-mount"; if (l === "sand") return "mx-sand"; if (l === "woods") return n === "gold" ? "mx-woods-gold" : "mx-woods-cu"; return n === "gold" ? "mx-hills-gold" : "mx-hills-noon"; }
  /* the kind of picture for a round: cb(key | "") (the same mood the race itself takes: r3d-mood.js moodOf on the layout's look) */
  function pickKey(c, ctx, cb) {
    var year = +ctx.year || +String(c.date || "").slice(0, 4) || 0, pk, look, imp;
    try { pk = G.Layouts && G.Layouts.pick(ctx.series, year, ctx.round || c.n || 1, c, null, 0); look = pk && pk.look; } catch (e) { }
    if (!look) { cb(""); return; }
    look = Object.assign({}, look, { date: c.date, venue: c.venue, city: c.city, state: c.state, year: year });
    try { imp = new Function("u", "return import(u)"); imp(BASE + "r3d-mood.js").then(function (m) { var k = ""; try { k = keyOf(look, m.moodOf(look), year, c); } catch (e) { } cb(k); }, function () { cb(""); }); } catch (e) { cb(""); } }
  function showPhoto(p, key) {
    if (!key || p.getAttribute("data-ph") === key) return; p.setAttribute("data-ph", key);
    var old = p.querySelector(".gh-ph"), img = new Image(), d = document.createElement("div");
    d.className = "gh-ph"; img.alt = ""; img.decoding = "async"; img.onload = function () { if (p.getAttribute("data-ph") !== key) return; if (old && old.parentNode) old.parentNode.removeChild(old); var n = p.querySelector(".gh-n"); p.insertBefore(d, n); void d.offsetWidth; d.classList.add("is-on"); };
    img.onerror = function () { }; d.appendChild(img); img.src = BASE + "art/hold/" + key + ".webp?g=152"; }
  var CACHE = {};
  function idOf(c, ctx) { return (c.venue || "") + "|" + (c.date || "") + "|" + (ctx && ctx.series || ""); }
  G.GateHold = {
    /* warm(c, ctx): chooses and fetches the round's picture before the 3D world's build begins (which keeps the page's thread busy): cal() then has it at once */
    warm: function (c, ctx) { c = c || {}; if (!ctx || !ctx.series) return; var id = idOf(c, ctx); if (id in CACHE) return; CACHE[id] = ""; pickKey(c, ctx, function (k) { CACHE[id] = k; if (k) { var i = new Image(); i.src = BASE + "art/hold/" + k + ".webp?g=152"; } }); },
    paint: function (host, title, sub, day) {
      if (!host) return; css();
      var key = day ? "day|" + (title || "") : "night", p = host.querySelector(".gh-p");
      if (p && p.getAttribute("data-k") !== key) { p.parentNode.removeChild(p); p = null; }
      if (!p) { p = day ? makeDay(title) : make(); p.setAttribute("data-k", key); host.insertBefore(p, host.firstChild); }
      var t = p.querySelector(".gh-t"), s = p.querySelector(".gh-s");
      if (t && t.textContent !== (title || "")) t.textContent = title || "";
      if (s && s.textContent !== (sub || "")) s.textContent = sub || "";
    },
    cal: function (host, c, day, ctx) {
      c = c || {}; this.paint(host, c.venue || c.city || "", second(c, day), !!day);
      var p = host && host.querySelector(".gh-p"), id = idOf(c, ctx);
      if (p && ctx && ctx.series && p.getAttribute("data-pk") !== id) { p.setAttribute("data-pk", id); if (CACHE[id]) showPhoto(p, CACHE[id]); else pickKey(c, ctx, function (k) { CACHE[id] = k; if (p.getAttribute("data-pk") === id) showPhoto(p, k); }); } },
    keys: KEYS
  };
})();
