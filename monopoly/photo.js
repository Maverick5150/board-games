/* MONOPOLY: the photograph look (window.MonoPhoto; ui/photo.js holds the shared part; brief 123, the CEO: "an entire graphics update for all games to match the picture of each game on the app").
   ONE file for the solo page (monopoly/index.html), the Party TV (firestick/index.html, playMonopoly) and the Party phone (firestick/play.html). Everything is photographed from our own 3D scenes
   (BG_audit/graphics/studio/scenes/monopoly.js and monopoly2.js): the board WITHOUT its words (ivory stock, brass fillets, an emerald leather middle with gilt tooling, two decks of cards), enamel pins for the
   railroads, taxes and decks, cast metal pieces, houses, hotel, blank cards, bank notes, the leather desk. What belongs to an EDITION stays live and lies over the photograph: names, prices, money, deck names and
   the colours of the groups (a plain coloured bar under a photographed gloss), so every edition works, also one that is added later.
   monopoly/board.js asks:  up()  dress(svg, o)  token(name, seat, px, cls)  icon(name, px, cls)  strip(i, colour, top, rect)  buildings(n, rect)   and draws again on the event "monophoto" (the pictures are in).
   firestick/play.html says  ask(question, main)  when a question is on the phone: dice, bank notes and pieces above and in the buttons, the deed that is for sale (o.deed, a square) under them.
   Until every picture has loaded, when one is missing, or with bg_look = "drawn" (BGPhoto.set(false)), the drawn look stays exactly as it was. Look only: no rule, computer player, sound or save. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document, ID = "monopoly"; if (!PH || !d || g.MonoPhoto) return;
var UP = false, IMG = {}, TINT = {}, u = function (n) { return PH.url(ID, n); }, STOCK = PH.url("cards", "stock-white");
var FIG = { "Top Hat": "top-hat", "Race Car": "race-car", "Dog": "dog", "Battleship": "battleship", "Boot": "boot", "Thimble": "thimble", "Wheelbarrow": "wheelbarrow", "Horse & Rider": "horse-rider",
  "iron": "iron", "cannon": "cannon", "long-cannon": "long-cannon", "car-1935": "car-1935", "lantern": "lantern", "purse": "purse" };
var PIN = { chance: [0, 180, 270], chest: [0, 90, 270], train: [0, 90, 180, 270], bulb: [0, 90], tap: [0, 180], coin: [0], ring: [0, 270], jail: [0], parking: [0], gotojail: [0] };
function r2(n) { return Math.round(n * 100) / 100; }
function img(n, x, y, w, h) { return '<image href="' + (/^data:/.test(n) ? n : u(n)) + '" x="' + r2(x) + '" y="' + r2(y) + '" width="' + r2(w) + '" height="' + r2(h) + '" preserveAspectRatio="none"/>'; }
function svg(cls, more, px, inner) { return "<svg " + more + ' class="' + cls + '" viewBox="0 0 64 64"' + (px ? ' width="' + px + '" height="' + px + '"' : "") + ' aria-hidden="true" focusable="false">' + inner + "</svg>"; }
function att(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }

/* a piece in the metal of its seat: the photograph of the silver piece, its grey turned into the seat's colour (dark parts stay dark, the glints stay bright, a gold buckle stays gold); once per piece and seat */
function tint(f, seat) {
  var k = f + "|" + seat, im = IMG["fig-" + f], M = g.MonoBoard, s = M && M.SEATS[seat]; if (TINT[k]) return TINT[k]; if (!im || !s) return "";
  try {
    var c = d.createElement("canvas"), x, a, i, p, L, t, mx, mn, col = [1, 3, 5].map(function (q) { return parseInt(s.c.substr(q, 2), 16); }); c.width = c.height = 144; x = c.getContext("2d"); x.drawImage(im, 0, 0, 144, 144); a = x.getImageData(0, 0, 144, 144); p = a.data;
    for (i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; mx = Math.max(p[i], p[i + 1], p[i + 2]); mn = Math.min(p[i], p[i + 1], p[i + 2]); if (mx > 70 && (mx - mn) / mx > .34) continue;
      L = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 178; t = L > 1 ? Math.min(.85, (L - 1) * 1.9) : 0; L = Math.min(1, L); L = L * (.35 + .65 * L) * 1.02; for (var q = 0; q < 3; q++) p[i + q] = Math.min(255, col[q] * L * (1 - t) + 255 * t); }
    x.putImageData(a, 0, 0); return (TINT[k] = c.toDataURL("image/png"));
  } catch (e) { return ""; }
}
/* where a point of a square's own frame lies on the board; and the way back out of that frame (board.js draws a side square turned; a photograph keeps its light from the top left, so it is laid straight) */
function onBoard(r, lx, ly) { var a = r.a * Math.PI / 180, dx = lx - (r.corner ? 70 : 50), dy = ly - 70; return { x: r.cx + dx * Math.cos(a) - dy * Math.sin(a), y: r.cy + dx * Math.sin(a) + dy * Math.cos(a) }; }
function straight(r, inner) { return '<g transform="translate(50 70)' + (r.a ? " rotate(" + -r.a + ")" : "") + " translate(" + -r.cx + " " + -r.cy + ')">' + inner + "</g>"; }
/* a bar along the inner edge (from = 0) or the outer edge of a side square, t units deep, in board units */
function barAt(r, from, t) { return r.side === 0 ? [r.x, r.y + from, 100, t] : r.side === 1 ? [r.x + 140 - from - t, r.y, t, 100] : r.side === 2 ? [r.x, r.y + 140 - from - t, 100, t] : [r.x + from, r.y, t, 100]; }
function gloss(b) { return img(b[2] > b[3] ? "band-h" : "band-v", b[0], b[1], b[2], b[3]); }

var A = {
  up: function () { return UP && PH.cur === ID; },
  token: function (name, seat, px, cls) { var f = FIG[name], h; if (!f) return ""; seat = seat | 0; h = seat ? tint(f, seat) : "fig-" + f; if (!h) return ""; return svg("mb-tkv" + (cls ? " " + cls : ""), 'data-tk="' + att(name) + "|" + seat + '"', px, img(h, -10, -10, 84, 84)); },
  icon: function (name, px, cls) { return PIN[name] ? svg("mb-ic" + (cls ? " " + cls : ""), 'data-ic="' + name + '"', px || 24, img("ic-" + name + "-0", -10, -10, 84, 84)) : ""; },
  /* the owner's colour: an enamel bar at the outer edge, clear of the brass rim */
  strip: function (i, colour, top, r) { var b = barAt(r, top, 23.5); return straight(r, '<rect class="mb-own" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" fill="' + colour + '"/>' + gloss(b)); },
  /* 1 to 4 houses, 5 = a hotel, standing upright on the colour bar whichever way the square is turned */
  buildings: function (n, r) {
    var b = barAt(r, 0, 30), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, wide = b[2] > b[3], out = "", k, o; if (n === 5) return straight(r, img("hotel", cx - 24, cy - 24.6, 48, 48));
    for (k = 0; k < n; k++) { o = (k - (n - 1) / 2) * (wide ? 23.6 : 22.6); out += img("house", cx + (wide ? o : 0) - 16.5, cy + (wide ? 0 : o) - 15.4, 33, 33); } return straight(r, out);
  },
  /* the static board after board.js has drawn it: the photograph goes under the words, everything drawn that is not a word (or a group's colour) goes */
  dress: function (sv, o) {
    if (!sv || !A.up()) return; var NS = "http://www.w3.org/2000/svg", base = d.createElementNS(NS, "g"), top = d.createElementNS(NS, "g"), h = "", hide = function (e) { e.setAttribute("display", "none"); }, each = function (l, f) { Array.prototype.forEach.call(l, f); };
    base.innerHTML = img("board", 0, 0, 1180, 1180); each(sv.children, function (e) { if (e.tagName === "rect") hide(e); });
    each(sv.querySelectorAll(".mb-deck > :not(text)"), hide);
    each(sv.querySelectorAll("g.sp"), function (q) {
      var i = +q.getAttribute("data-i"), r = o.rects[i], n, m, p, s;
      each(q.children, function (e) {
        if (e.classList.contains("mb-band") || (e.tagName === "text" && !e.classList.contains("mb-go"))) return;
        if (e.tagName === "g" && !r.corner && (n = o.icon(i)) && PIN[n] && PIN[n].indexOf(r.a) >= 0 && (m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(e.getAttribute("transform") || ""))) { s = +m[3]; p = onBoard(r, +m[1] + 32 * s, +m[2] + 32 * s); h += img("ic-" + n + "-" + r.a, p.x - 42 * s, p.y - 42 * s, 84 * s, 84 * s); }
        hide(e); });
      if (o.band(i)) h += gloss(barAt(r, 0, 30)); });
    top.innerHTML = h; var first = sv.querySelector("defs"); sv.insertBefore(base, first ? first.nextSibling : sv.firstChild); sv.insertBefore(top, sv.querySelector("#mbDyn"));
  },
  /* the Party phone: the question o has just been drawn into main (play.html showAsk) */
  ask: function (o, main) {
    A._q = o && main ? [o, main, main.firstChild] : null; if (!A._q || !A.up()) return;
    var t = main.querySelector(".title"), op = main.querySelector(".opts"), b = main.querySelectorAll("button.opt"), first = String(o.options && o.options[0] && o.options[0].id), e = d.createElement("div"); if (!t || !op) return;
    if (o.deed != null && g.monoDeedHTML) { e.className = "mn-under"; e.innerHTML = g.monoDeedHTML(+o.deed); op.parentNode.insertBefore(e, op.nextSibling); return; }
    if (FIG[first]) { Array.prototype.forEach.call(b, function (x, i) { var f = FIG[o.options[i] && o.options[i].id]; if (f) x.insertAdjacentHTML("afterbegin", '<i class="mn-fig" aria-hidden="true" style="background-image:url(' + u("fig-" + f) + ')"></i>'); }); return; }
    if (first !== "roll" && first !== "end" && first !== "flat") return;
    e.className = "mn-top" + (first === "roll" ? "" : " is-notes"); e.setAttribute("aria-hidden", "true"); if (first === "roll") e.innerHTML = "<i></i><i></i>"; t.parentNode.insertBefore(e, t);
  },
  page: function (view) {
    if (!PH.on()) return; css(); PH.dice(); PH.page(ID, view, { shade: (d.documentElement.clientWidth || 960) < 700 ? .18 : 0 }); if (A._go) { mark(); return; } A._go = 1;
    var L = [], k; if (g.MonoBoard) { L.push("board", "band-h", "band-v", "house", "hotel"); for (k in FIG) L.push("fig-" + FIG[k]); for (k in PIN) PIN[k].forEach(function (a) { L.push("ic-" + k + "-" + a); }); } L.push("card-chance", "card-chest", "note", "notes");
    Promise.all(L.map(function (n) { return new Promise(function (res) { var i = new Image(); i.onload = function () { IMG[n] = i; res(true); }; i.onerror = function () { res(false); }; i.src = u(n); }); })).then(function (a) { if (!a.every(Boolean)) return; UP = true; mark(); });
  },
  forced: null, game: function (id) { A.forced = id || null; A.sync(); },   /* the Party phone says its game */
  sync: function () { var h = d.documentElement, id = A.forced || h.getAttribute("data-pgame") || h.getAttribute("data-game"); if (id === ID) { if (PH.cur !== ID) A.page(); } else { if (PH.cur === ID) PH.page(null); mark(); } }
};
/* the pictures are in (or the page has left Monopoly): the pieces and icons that are on the page already change over, the boards draw once more */
function mark() {
  var on = A.up(), h = d.documentElement, was = h.classList.contains("mn-ph"); if (on === was) return; h.classList.toggle("mn-ph", on); if (!on) return;
  Array.prototype.forEach.call(d.querySelectorAll("svg.mb-tkv[data-tk],svg.mb-ic[data-ic]"), function (e) { if (e.querySelector("image")) return; var t = e.getAttribute("data-tk"), px = e.getAttribute("width"), c = (e.getAttribute("class") || "").replace(/\bmb-(tkv|ic)\b/, "").trim(), s = t !== null ? A.token(t.replace(/\|\d+$/, ""), +(/\d+$/.exec(t) || [0])[0], px, c) : A.icon(e.getAttribute("data-ic"), px, c); if (s) e.outerHTML = s; });
  if (A._q && A._q[1].firstChild === A._q[2]) A.ask(A._q[0], A._q[1]);
  try { d.dispatchEvent(new Event("monophoto")); } catch (e) { }
}
function css() {
  if (d.getElementById("mn-ph-css")) return; var s = d.createElement("style"), H = "html.mn-ph[data-photo='monopoly'] ", TV = "html.mn-ph[data-tv][data-photo='monopoly'] ", t, i, D = H + ".mdie[data-v]", FR = "border-style:solid!important;border-color:transparent!important;background:none!important;box-shadow:none!important;border-radius:0!important;filter:drop-shadow(0 .5rem .7rem rgba(0,0,0,.5));", card = function (n, w) { return FR + "border-width:" + w + "!important;border-image:url(" + u(n) + ") 40 fill/" + w + "/0 stretch!important;"; };
  var RING = "0 0 0 1px #5d3f12,0 0 0 2px #cfa052", GLOSS = "linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.08) 46%,rgba(0,0,0,.22))", ROLL = "background:url(" + PH.url("yahtzee", "roll-body") + ") ", IVORY = "sepia(.75) saturate(.7)", LEATHER = "--ink-2:#0a1d15;--ink-3:#102a1f;--ink-4:#173a2b;--ink-5:#20503c;--line-1:rgba(240,222,180,.11);--line-2:rgba(240,222,180,.20);--control-fill:linear-gradient(180deg,rgba(255,240,205,.11),rgba(255,240,205,.03)),#143b2a;--panel-fill:linear-gradient(180deg,rgba(255,240,205,.07),rgba(255,240,205,.015) 60%,rgba(255,240,205,.01)),#0e2a1e";
  t = [
    /* every panel, chip and quiet button of the page: the leather of the desk instead of navy */
    H.trim() + "{" + LEATHER + "}", H + ".bg-toast{background:linear-gradient(180deg,rgba(255,240,205,.10),rgba(255,240,205,.02)),#12301f}",
    /* the board lies in a slim walnut frame with a brass edge */
    H + "#board.mb," + H + ".mboard.mb{border-radius:7px;box-shadow:0 0 0 1px #6d4a17,0 0 0 .28rem #2a160c,0 0 0 calc(.28rem + 1.5px) #b88a40,0 .5rem 1.1rem rgba(0,0,0,.55),0 1.5rem 3rem rgba(0,0,0,.5)}",
    H + ".mb-svg .mb-deck text{fill:#ffefc6!important}",
    H + ".mb-plate{background:none;box-shadow:none;padding:0;gap:calc(var(--mb-u,4px)*1.1)}", H + ".mb-plate .mb-word{line-height:1.22;padding:0 .06em .06em;margin:-.08em 0 0;background:linear-gradient(180deg,#fff6d8 8%,#efca80 52%,#b98a3e 92%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 .05em .02em rgba(0,0,0,.7))}",
    H + ".mb-mini>rect:first-child{fill:#0c4a32}", H + ".mb-mini>g>rect:first-child{fill:#f4ecd8;stroke:#b08640}", H + ".mb-mini>g~rect{fill:none;stroke:#d9ae62}", H + ".mb-mini>rect:last-child{stroke:#c0923f}",
    H + ".mb-plate .mb-mark," + H + ".mb-plate .bg-emblem{filter:drop-shadow(0 .12em .06em rgba(0,0,0,.6))}",
    H + ".mb-pos .tk{filter:none}", H + ".mb-pos .mb-tkv{transform:scale(1.14)}", H + ".bg-token .mb-tkv{width:88%;height:88%}",
    /* the cards of the two decks, the deeds, the offers: heavy paper */
    H + ".cardbig{" + card("card-chance", "1.6rem") + "padding:.5rem .25rem;min-height:7.5rem;display:grid;align-content:center;color:#2a1c0a}", H + ".cardbig.is-chest{border-image-source:url(" + u("card-chest") + ")!important}",
    H + ".mcard{" + card("card-chance", "3.4vh") + "width:50vh;padding:1.2vh 1vh 1.6vh;color:#2a1c0a}", H + ".mcard.is-chest{border-image-source:url(" + u("card-chest") + ")!important}", H + ".mcard h2{font:400 4.2vh/1.05 var(--font-display,Georgia,serif);letter-spacing:.02em;color:#a4460c!important}", H + ".mcard.is-chest h2{color:#1d4a9c!important}", H + ".mcard p{font-size:3.2vh;line-height:1.25}",
    H + ".deed{background:url(" + STOCK + ") center/100% 100% no-repeat,#f5efe0!important;border:0!important;box-shadow:inset 0 0 0 1px rgba(120,86,30,.5),inset 0 0 0 .3rem rgba(255,253,245,.5),inset 0 0 0 calc(.3rem + 1px) rgba(176,132,58,.6),0 .5rem 1.2rem rgba(0,0,0,.5)!important}",
    H + ".deed-band{margin:.3rem .3rem 0;border-radius:.35rem;background-image:linear-gradient(180deg,rgba(255,255,255,.38) 0%,rgba(255,255,255,.10) 16%,rgba(255,255,255,0) 45%,rgba(0,0,0,.22) 100%)!important;box-shadow:0 0 0 1px #7a5418,0 0 0 2px #d9ae62,0 .15rem .3rem rgba(60,36,6,.35)!important;border:0!important}",
    H + ".mtradebox{background:url(" + STOCK + ") center/100% 100% no-repeat,#f5efe0;box-shadow:inset 0 0 0 1px rgba(120,86,30,.5),inset 0 0 0 .7vh rgba(255,253,245,.5),inset 0 0 0 calc(.7vh + 1px) rgba(176,132,58,.7),0 .8vh 2.2vh rgba(0,0,0,.55);border-radius:1vh;width:52vh;padding:2.6vh 3vh;font-size:2.7vh;color:#2a1c0a}",
    H + ".mwho{background:linear-gradient(180deg,#fbe6b2,#dcb163 48%,#b98a3e);color:#1f1303;border-radius:.7vh;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 1px #6d4a17,0 .4vh 1.1vh rgba(0,0,0,.5);font-size:2.7vh}",
    /* the deed on the TV: big enough to read from the sofa */
    H + ".mdeed .deed{width:47vh}", H + ".mdeed .deed-title{font-size:1.9vh}", H + ".mdeed .deed-name{font-size:3.3vh}", H + ".mdeed .deed-body{padding:1vh 2.2vh 1.2vh}", H + ".mdeed .deed-band{padding:.8vh 1vh}", H + ".mdeed .dl{font-size:2.6vh;padding:.28vh 0}", H + ".mdeed .dl.sub{font-size:2.6vh;color:#4a3f28}", H + ".mdeed .deed-note{font-size:2.6vh!important;line-height:1.2;margin-top:.5vh;color:#4a3f28}", H + ".mdeed .dl.rule{margin-top:.5vh;padding-top:.6vh}",
    /* the pictures on the deeds of the railroads and utilities (Party pages: the emoji gives way to the enamel pin) */
    H + ".icon-band[data-ic]{font-size:0!important;height:4.4rem;padding:0;background:center/contain no-repeat}", H + ".mdeed .icon-band[data-ic]{height:8vh}", H + ".icon-band[data-ic='train']{background-image:url(" + u("ic-train-0") + ")}", H + ".icon-band[data-ic='bulb']{background-image:url(" + u("ic-bulb-0") + ")}", H + ".icon-band[data-ic='tap']{background-image:url(" + u("ic-tap-0") + ")}",
    /* the dice of the Party TV: the photographed ones */
    D + "{background:none;box-shadow:none;font-size:0;position:relative;z-index:0;width:13vh;height:13vh}", D + "::before{content:'';position:absolute;inset:-20%;background:center/100% 100% no-repeat}",
    /* behind each photographed die a plain ivory one with its number, smaller than it: the first time a face is shown a slow stick still has to unpack the picture, and the place must never be empty */
    D + "::after{content:attr(data-v);position:absolute;z-index:-1;inset:16%;border-radius:24%;background:#efe6d0;color:#1a1206;font:800 6vh/1 var(--font-ui,sans-serif);display:flex;align-items:center;justify-content:center}",
    /* bank notes: a fan in the head of a sheet where money changes hands, a single note beside a sum */
    H + "#overlay:is([data-kind='buy'],[data-kind='auction'],[data-kind='tax'],[data-kind='debt'],[data-kind='trade'],[data-kind='offer'],[data-kind='fine']) .mn-head{padding-right:6.4rem;min-height:4.6rem;background:url(" + u("notes") + ") right -.5rem top -.35rem/6.4rem auto no-repeat}",
    TV + "#players .bg-player:not(.is-out) .bg-player__meta::after," + H + "#mscore .bg-player:not(.is-out) .bg-player__meta::after," + H + ".pcard__cash::before," + H + ".mn-pcard__cash::before{content:'';display:inline-block;width:1.7em;height:.95em;background:url(" + u("note") + ") center/contain no-repeat}",
    TV + "#players .bg-player .bg-player__meta::after," + H + "#mscore .bg-player .bg-player__meta::after{margin-left:.35em;vertical-align:-.12em}", H + ".pcard__cash::before," + H + ".mn-pcard__cash::before{margin-right:.35em;vertical-align:-.08em}",
    /* the sheets of the game: the leather of the desk, lit from above */
    H + ".bg-sheet{background:radial-gradient(120% 70% at 30% 0%,rgba(255,226,160,.10),rgba(255,226,160,0) 60%),linear-gradient(rgba(5,24,16,.80),rgba(3,15,10,.93)),url(" + u("table-ph") + ") center top/140% auto,#06180f;box-shadow:inset 0 1px 0 #d9ae62,0 -1rem 2.5rem rgba(0,0,0,.55)}",
    /* small things in the sheets: the group colours as enamel in brass, photographed houses and hotels, the dice before the first roll */
    H + ":is(.mn-chip,.mn-set__title::before,.prow2 .chip,.trow .chip,.pchip .chip,.ph-offer__it .chip){background-image:" + GLOSS + "!important;box-shadow:" + RING + "}", H + ".mn-set__title::before{background-image:" + GLOSS + "!important;box-shadow:" + RING + "}",
    H + ".mn-lot__bld{height:1.4rem;gap:.05rem}", H + ".mn-pip:not(.mn-pip--none){width:1.4rem;height:1.4rem;clip-path:none;background:url(" + u("house") + ") center/contain no-repeat}", H + ".mn-pip.mn-pip--hotel{width:1.7rem;height:1.7rem;margin-bottom:-.1rem;background-image:url(" + u("hotel") + ")}",
    H + ".mn-die.is-blank{opacity:1;background:none;box-shadow:none;filter:" + IVORY + " brightness(.74)}", H + ".mn-die.is-blank::before{content:'';position:absolute;inset:-23%;" + ROLL + "45.4545% 0/1200% 100% no-repeat}", H + "#die2.is-blank::before{background-position:72.7273% 0}",
    /* the piece picker: silver pieces on green enamel; the longest name (Wheelbarrow) fits its square */
    H + ".mn-toks .bg-token:not([data-seat]){background:radial-gradient(circle at 35% 30%,#3f8062 0%,#1b5139 55%,#0c2c1e 100%)}", H + ".mn-toks>button{padding-left:0;padding-right:0;letter-spacing:-.015em}", "@media (max-width:30em){" + H + ".mn-toks>button{font-size:.75rem}}",
    /* the Party phone: dice or bank notes over the question, the pieces in their buttons, enamel buttons in brass, the deed for sale */
    H + ".mn-top{display:flex;justify-content:center;height:6.25rem;margin-bottom:.25rem}", H + ".mn-top>i{width:7rem;height:7rem;margin:-.375rem -.5rem 0;" + ROLL + "45.4545% 0/1200% 100% no-repeat;filter:" + IVORY + " drop-shadow(0 .5rem .35rem rgba(0,0,0,.55))}", H + ".mn-top>i+i{background-position:72.7273% 0}", H + ".mn-top.is-notes{width:8.5rem;background:url(" + u("notes") + ") center/contain no-repeat}", "@media (max-height:40em){" + H + ".mn-top{display:none}}",
    H + ".mn-fig{width:2.75rem;height:2.75rem;margin:-.375rem .25rem -.375rem 0;flex:none;background:center/130% no-repeat}", H + ".mn-under{width:100%;max-width:26rem;margin-top:.375rem;text-align:left}",
    H + ".opt--seat{background-image:linear-gradient(180deg,rgba(255,255,255,.36),rgba(255,255,255,.10) 24%,rgba(255,255,255,0) 52%,rgba(0,0,0,.17));box-shadow:inset 0 1px 0 rgba(255,255,255,.55)," + RING.replace("0 0 0 2px", "0 0 0 3px") + ",0 .5rem 1.1rem -.2rem rgba(0,0,0,.65)}", H + ".opt.bg-btn--secondary{box-shadow:inset 0 1px 0 rgba(255,240,205,.14),inset 0 0 0 1px rgba(217,174,98,.45),0 .4rem .9rem -.3rem rgba(0,0,0,.6)}",
    H + ".pchip{border:0;box-shadow:inset 0 0 0 1px rgba(217,174,98,.4)}", H + ":is(.prow2,.trow,.pcard,.ph-offer__side){box-shadow:inset 0 1px 0 rgba(255,240,205,.10),inset 0 0 0 1px rgba(217,174,98,.32)}", H + ".trow:has(.numin)::after{content:'';flex:none;width:2.1rem;height:1.25rem;margin-left:auto;background:url(" + u("note") + ") center/contain no-repeat}",
    /* the tick boxes of a trade on the Party phone: a brass frame, filled with brass when chosen */
    H + ".trow input[type=checkbox]{-webkit-appearance:none;appearance:none;flex:none;border-radius:.4rem;background:#06180f;box-shadow:inset 0 0 0 2px #cfa052,inset 0 3px 6px rgba(0,0,0,.7)}", H + ".trow input[type=checkbox]:checked{background:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M4.5 12.5l5 5L19.5 7' fill='none' stroke='%231f1303' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") center/78% no-repeat,linear-gradient(180deg,#fbe6b2,#dcb163 48%,#b98a3e);box-shadow:0 0 0 1px #6d4a17,inset 0 1px 0 rgba(255,255,255,.6)}",
    H + ".numin{background:#06180f}", H + ".msfp{padding:.4rem .7rem;border-radius:.5rem;background:rgba(3,15,10,.6);box-shadow:inset 0 0 0 1px rgba(217,174,98,.5)}"
  ];
  for (i = 1; i <= 6; i++) t.push(D + "[data-v='" + i + "']::before{background-image:url(" + PH.url("yahtzee", "d" + i + "-body") + "),url(" + PH.url("yahtzee", "d" + i + "-under") + ")}");
  s.id = "mn-ph-css"; s.textContent = t.join("\n"); (d.head || d.documentElement).appendChild(s);
}
g.MonoPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-pgame", "data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
