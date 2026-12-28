/* TROUBLE: the photograph look (window.TroublePhoto; ui/photo.js holds the shared part). The board is ONE photograph taken straight from above (gold lacquer, a turned rim, drilled holes, enamel lanes and trays,
   the socket of the Pop-O-Matic): it lies under the page's own 600 x 600 drawing, so every hole, peg, ring and tap target stays exactly where trouble/index.html (and the Party TV, firestick/index.html) put it.
   The pegs are photographs of glossy plastic pegs standing in the holes (their own shadow), the dome is a photograph of the gold collar and the glass with the window in it, the die inside is a photographed die.
   Used by the solo page and by the Party TV; the Party phone only wears the table. The drawn look comes back with BGPhoto.set(false) (bg_look = "drawn"). No rules here.
   The page asks:  TroublePhoto.on()  peg(c, k)  die(v, ox, oy, size, rot, drawn)  rest(ox, oy, size, rot, drawn)  dress(svg)  and  TroublePhoto.game(id) (the Party phone says its game). */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.TroublePhoto) return;
var u = function (n) { return PH.url("trouble", n); }, CO = { red: 1, blue: 1, green: 1, yellow: 1 }, GAME = "trouble";
function css() {
  if (d.getElementById("tb-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='trouble'] "; s.id = "tb-ph-css";
  s.textContent = [
    ".ph-i{display:none}", H + ".ph-i{display:inline}", H + ".ph-d{display:none}",
    /* the drawn board, the drawn dome: gone (only the words stay, on the photograph) */
    H + "#tbArt>:not(text):not(.ph-i){display:none}",
    H + ".dome>circle:not(.domeRing)," + H + ".dome>path," + H + ".dome>ellipse{display:none}",
    H + "#boardWrap{background:none!important;border-radius:10.667%;box-shadow:0 .35rem .8rem rgba(0,0,0,.5),0 1rem 2.4rem rgba(0,0,0,.5)}",
    /* the words: cream with the colour of the seat round them, as if printed on the board */
    H + "#tbArt text.tb-lbl{fill:#fffaf0;stroke:#2a1204;stroke-width:3.1px;stroke-linejoin:round;paint-order:stroke;opacity:.97}",
    H + "#tbArt text.tb-lbl[fill='#ffa1ae']{stroke:#7c0f24}", H + "#tbArt text.tb-lbl[fill='#a2c2ff']{stroke:#0e2c82}", H + "#tbArt text.tb-lbl[fill='#90e5bf']{stroke:#065030}", H + "#tbArt text.tb-lbl[fill='#ffe199']{stroke:#6b4500}",
    H + "#tbArt text.tb-nm{fill:#fffaf0}",
    H + "#board .tb-pop," + H + "#tboard .tb-pop{fill:#fffaf0;stroke:#0a0e24;stroke-width:5px;stroke-linejoin:round;paint-order:stroke;opacity:1;font-size:17px;transform:translateY(64px)}",
    /* a peg that can move stands up a little: the ring round its foot stays */
    H + ".peg .ph-peg{transition:transform .16s ease-out}", H + ".peg.movable .ph-peg{transform:translateY(-4px)}",
    /* the photograph is a 145-unit square: its clear corners covered the next peg, so a tap on your glowing peg beside a rival's only opened the rival's card; the ring and the number take the taps */
    H + ".peg .ph-peg{pointer-events:none}",
    /* at home a peg is a flat numbered disc in its hole (four standing pegs would cover each other and the word HOME); in the finish lane they are smaller */
    H + ".peg.is-in .ph-peg{display:none}", H + ".peg.is-in .ph-d{display:inline}", H + ".peg.is-fin .ph-peg{transform:scale(.78)}", H + ".peg.is-fin.movable .ph-peg{transform:scale(.78) translateY(-4px)}"
  ].join("\n"); d.head.appendChild(s);
}
function img(cls, n, x, y, w, h) { return '<image class="' + cls + '" href="' + u(n) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>'; }
var A = {
  on: function () { return PH.on(); },
  /* the table behind the page (the shared look of ui/photo.js) */
  page: function (view) {
    if (!PH.on()) return; css(); PH.page(GAME, view, { shade: (d.documentElement.clientWidth || 960) < 700 ? 0.55 : 0.18 });   /* a phone page carries writing over the table: darker */ if (!A._pre) { A._pre = [u("board"), u("dome-under"), u("dome-body"), u("dome-glint")]; for (var i = 1; i <= 6; i++) A._pre.push(u("die-" + i)); for (var c in CO) A._pre.push(u("peg-" + c)); PH.preload(A._pre); } },
  /* what the page's markup of a peg gets: the photograph, standing in the hole (the drawn peg stays under it, hidden while the look is on) */
  peg: function (c, k) {
    if (!PH.on() || !CO[c]) return ""; css();
    return img("ph-i ph-peg", "peg-" + c, -72.5, -72.5, 145, 145);   /* 1.45 times as large as it was; the number is a badge on its head (ui/tokens.js, drawn by the page) */
  },
  /* the die of the dome (the page's own markup is `drawn`): a photographed die turned by rot; size 62 as the page draws it */
  die: function (v, ox, oy, size, rot, drawn) {
    if (!PH.on()) return drawn; css(); var k = size / 62;
    return '<g class="ph-d">' + drawn + '</g><g class="ph-i" transform="rotate(' + (rot || 0) + ' ' + ox + ' ' + oy + ')">' + img("", "die-" + v, ox - 62 * k, oy - 80 * k, 124 * k, 124 * k) + "</g>";
  },
  rest: function (ox, oy, size, rot, drawn) {
    if (!PH.on()) return drawn; css(); var k = size / 62;
    return '<g class="ph-d">' + drawn + '</g><g class="ph-i" transform="rotate(' + rot + ' ' + ox + ' ' + oy + ')">' + img("", "die-5", ox - 62 * k, oy - 80 * k, 124 * k, 124 * k) + "</g>";
  },
  /* after the page has put its board into the svg: the photograph of the board goes in first, the dome's photographs go round the die */
  dress: function (svg) {
    if (!PH.on() || !svg) return; css(); var art = svg.querySelector("#tbArt"), dome = svg.querySelector(".dome"), dd = svg.querySelector("#domeDie"), t;
    if (art && !art.querySelector(".ph-board")) { t = d.createElementNS("http://www.w3.org/2000/svg", "g"); t.innerHTML = img("ph-i ph-board", "board", 0, 0, 600, 600); var bi = t.firstChild; bi.setAttribute("clip-path", "url(#tbPhClip)"); art.insertBefore(bi, art.firstChild); if (!svg.querySelector("#tbPhClip")) { t.innerHTML = '<clipPath class="ph-i" id="tbPhClip"><rect width="600" height="600" rx="64"/></clipPath>'; art.insertBefore(t.firstChild, art.firstChild); } }
    if (dome && dd && !dome.querySelector(".ph-dome")) {
      t = d.createElementNS("http://www.w3.org/2000/svg", "g"); t.innerHTML = img("ph-i ph-dome", "dome-under", 175, 175, 250, 250) + img("ph-i ph-dome", "dome-body", 175, 175, 250, 250); while (t.lastChild) dome.insertBefore(t.lastChild, dome.firstChild);
      t.innerHTML = img("ph-i ph-dome", "dome-glint", 175, 175, 250, 250); dome.insertBefore(t.firstChild, dd.nextSibling);
    }
  },
  /* the Party phone says its game (it has no board, only the table behind its page) */
  forced: null, game: function (id) { A.forced = id || null; A.sync(); },
  sync: function () { var h = d.documentElement, id = A.forced || h.getAttribute("data-pgame") || h.getAttribute("data-game"); if (id === GAME) { if (PH.cur !== GAME) A.page(); } else if (PH.cur === GAME) PH.page(null); }
};
g.TroublePhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-pgame", "data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
