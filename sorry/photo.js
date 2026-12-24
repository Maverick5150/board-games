/* Sorry! in the photograph look (the CEO, 2026-12-23): ONE file for the solo page (sorry/index.html), the Party TV (firestick/index.html, playSorry) and the Party phone (a table behind its page).
   The board is a photograph from straight above (a navy lacquer plate, ivory inlaid squares, raised enamel slides, drilled Start and Home circles, a gold medallion) laid under the live drawing;
   every pawn is a photographed turned pawn with its own shadow standing at the place the page puts it; the cards are on photographed paper stock. Look only: no rule, engine, AI, sound or save.
   `bg_look=drawn` (BGPhoto.set(false)) gives the old drawn look. The drawn board stays in the markup, hidden while the look is on, and the page's words stay on top of the photograph. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.SorryPhoto) return;
var GAME = "sorry", u = function (n) { return PH.url(GAME, n); }, CO = { red: 1, blue: 1, green: 1, yellow: 1 }, STOCK = "../ui/photo/cards/stock-white.webp";
/* the pawn picture: 40 x 40 drawing units, its foot at PX,PY of 256 (measured on the renders) */
var PX = 77, PY = 176, S = 34, FOOT = 8.8;
try { STOCK = d.currentScript && d.currentScript.src ? d.currentScript.src.replace(/sorry\/photo\.js(\?.*)?$/, "ui/photo/cards/stock-white.webp") : STOCK; } catch (e) { }
function css() {
  if (d.getElementById("sr-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='sorry'] "; s.id = "sr-ph-css";
  s.textContent = [
    ".ph-i{display:none}", H + ".ph-i{display:inline}", H + ".ph-d{display:none}",
    /* the drawn board is gone (the words stay, on the photograph); the plate is round-cornered with a soft shadow, no dark square behind it */
    H + "#srArt>:not(text):not(.ph-i){display:none}",
    H + "#boardWrap{background:none!important;border-radius:6.667%;box-shadow:0 .3rem .7rem rgba(0,0,0,.5),0 .9rem 2.2rem rgba(0,0,0,.5)}",
    H + "#srArt text.sr-lbl{stroke:#0a0c1e;stroke-width:3.4px;paint-order:stroke}",
    /* the drawn pawn is hidden (its ring, the hop and the number stay); the photograph stands in its place */
    H + ".peg .sr-hopw>:not(.ring):not(.ph-i):not(.sr-pn){display:none}",
    H + ".peg .sr-pn{font-size:10px;fill:#fffaf0;stroke:rgba(8,6,16,.85);stroke-width:2.4px;stroke-linejoin:round;paint-order:stroke}",
    H + ".peg[data-c='yellow'] .sr-pn{fill:#2a1700;stroke:rgba(255,236,170,.9)}",
    /* the cards on paper stock; the back is navy lacquer with gilt */
    H + ".cardFace{background:url(" + STOCK + ") center/100% 100% no-repeat,#f4efe2!important}",
    H + ".deck{background:linear-gradient(45deg,transparent 47%,rgba(230,201,143,.22) 48.5%,rgba(230,201,143,.22) 51.5%,transparent 53%) 0 0/1.1rem 1.1rem,linear-gradient(-45deg,transparent 47%,rgba(230,201,143,.22) 48.5%,rgba(230,201,143,.22) 51.5%,transparent 53%) 0 0/1.1rem 1.1rem,radial-gradient(85% 60% at 50% 22%,#1f2c63 0%,#101a42 58%,#070b20 100%)!important}",
    H + "#cardc rect[fill='#fbf6ea']{fill:url(#srStock)}",
    /* the Party phone's card (firestick/play.html .scard): paper stock, and the navy gilded back */
    H + ".scard{background:url(" + STOCK + ") center/100% 100% no-repeat,#f4efe2!important}",
    H + ".scard.sback{background:linear-gradient(45deg,transparent 47%,rgba(230,201,143,.22) 48.5%,rgba(230,201,143,.22) 51.5%,transparent 53%) 0 0/1.1rem 1.1rem,linear-gradient(-45deg,transparent 47%,rgba(230,201,143,.22) 48.5%,rgba(230,201,143,.22) 51.5%,transparent 53%) 0 0/1.1rem 1.1rem,radial-gradient(85% 60% at 50% 22%,#1f2c63 0%,#101a42 58%,#070b20 100%)!important;border-color:#c9a35c!important;color:#f6e7bf!important}"
  ].join("\n"); d.head.appendChild(s);
}
var NS = "http://www.w3.org/2000/svg";
function img(cls, n, x, y, w, h) { return '<image class="' + cls + '" href="' + u(n) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>'; }
var A = {
  on: function () { return PH.on(); },
  page: function (view) {
    if (!PH.on()) return; css(); PH.page(GAME, view, { shade: (d.documentElement.clientWidth || 960) < 700 ? 0.5 : 0.15 });
    if (!A._pre) { A._pre = [u("board")]; ["red", "blue", "green", "yellow"].forEach(function (c) { A._pre.push(u("pawn-" + c)); }); PH.preload(A._pre); }
  },
  /* what the page's markup of a pawn gets: the photograph, its foot where the drawn pawn's foot was */
  pawn: function (c) {
    if (!PH.on() || !CO[c]) return ""; css();
    return img("ph-i ph-pawn", "pawn-" + c, -PX / 256 * S, FOOT - PY / 256 * S, S, S);
  },
  /* after the page has put its board into the svg */
  dress: function (svg) {
    if (!PH.on() || !svg) return; css(); var art = svg.querySelector("#srArt"), defs = svg.querySelector("defs"), t;
    if (defs && !svg.querySelector("#srPhClip")) { t = d.createElementNS(NS, "g"); t.innerHTML = '<clipPath id="srPhClip"><rect width="600" height="600" rx="40"/></clipPath><pattern id="srStock" width="1" height="1" patternContentUnits="objectBoundingBox"><image href="' + STOCK + '" width="1" height="1" preserveAspectRatio="none"/></pattern>'; while (t.firstChild) defs.appendChild(t.firstChild); }
    if (art && !art.querySelector(".ph-board")) { t = d.createElementNS(NS, "g"); t.innerHTML = img("ph-i ph-board", "board", 0, 0, 600, 600); var bi = t.firstChild; bi.setAttribute("clip-path", "url(#srPhClip)"); art.insertBefore(bi, art.firstChild); }
  },
  forced: null, game: function (id) { A.forced = id || null; A.sync(); },
  sync: function () { var h = d.documentElement, id = A.forced || h.getAttribute("data-pgame") || h.getAttribute("data-game"); if (id === GAME) { if (PH.cur !== GAME) A.page(); } else if (PH.cur === GAME) PH.page(null); }
};
g.SorryPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-pgame", "data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
