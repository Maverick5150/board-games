/* MANCALA: the photograph look (window.MancalaPhoto; ui/photo.js holds the shared part): a carved teak board with polished bowls and stained-glass stones on dark planks by lantern light. The board is put
   together from photographs of our own 3D model (its top, a bowl, the two stores, the carved side), so it fits any number of houses and both layouts, and the page tilts the whole board in perspective.
   Used by the solo page (board.js), the Party TV (firestick/games/mancala.js) and the Party phone. No rules here.
     MancalaPhoto.on() / .page(view)            the look is on / this page wears it
     MancalaPhoto.seed(x, y, r, colour, k)      one glass stone as an SVG <image> (the same numbers the drawn stones use)
     MancalaPhoto.wide                          how many cells of width the tilted wide board needs beside its houses */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.MancalaPhoto) return;
var u = function (n) { return PH.url("mancala", n); };
function css() {
  if (d.getElementById("mk-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='mancala'] "; s.id = "mk-ph-css";
  var bg = function (n) { return "background:url(" + u(n) + ") center/100% 100% no-repeat;"; };
  s.textContent = [
    H + ".mk-frame{--mkth:30deg;" + bg("top-wide") + "border-radius:calc(var(--cs) * .62);box-shadow:0 calc(var(--cs) * .3) calc(var(--cs) * .7) rgba(0,0,0,.8);transform:perspective(calc(var(--cs) * 22)) rotateX(var(--mkth));transform-style:preserve-3d}",
    "html[data-photo='mancala'][data-pgame] .mk-frame,html[data-photo='mancala'][data-tv] .mk-frame{--mkth:36deg}",
    H + ".mk-frame[data-lay='tall']{--mkth:12deg;" + bg("top-tall") + "border-radius:calc(var(--cs) * .42)}",
    H + ".mk-frame::before{content:none}",
    /* the carved side of the board, hanging down from its front edge */
    H + ".mk-frame::after{content:'';position:absolute;left:calc(var(--cs) * .2);right:calc(var(--cs) * .2);top:calc(100% - var(--cs) * .03);height:calc(var(--cs) * .56);" + bg("side") + "border-radius:0 0 calc(var(--cs) * .3) calc(var(--cs) * .3);transform-origin:50% 0;transform:rotateX(-90deg);pointer-events:none}",
    H + ".mk-cup{" + bg("bowl") + "}" + H + ".mk-store{" + bg("store-v") + "}" + H + ".mk-frame[data-lay='tall'] .mk-store{" + bg("store-h") + "}",
    H + ".mk-frame[data-lay='tall'] .mk-cup svg{opacity:.95}",
    H + ".mkph-bd{" + bg("top-tall") + "box-shadow:0 .5rem 1.4rem rgba(0,0,0,.7)}" + H + ".mkph-cup{" + bg("bowl") + "}" + H + ".mkph-cup svg{opacity:.95}" + H + ".mkph-store{" + bg("store-h") + "}"
  ].join("\n"); d.head.appendChild(s);
}
var A = {
  wide: 4.2,
  on: function () { return PH.on(); },
  page: function (view) { css(); PH.page("mancala", view); if (!A._p) { A._p = 1; PH.preload(["top-wide", "top-tall", "bowl", "store-v", "store-h", "side", "g0", "g1", "g2", "g3", "g4", "g5"].map(u)); } },
  seed: function (x, y, r, c, k) { var w = r * 3.25, a = (k * 67 + c * 31) % 70 - 35; return '<image href="' + u("g" + c) + '" x="' + (x - w / 2).toFixed(1) + '" y="' + (y - w / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + w.toFixed(1) + '" transform="rotate(' + a + " " + x.toFixed(1) + " " + y.toFixed(1) + ')"/>'; }
};
g.MancalaPhoto = A;
})(window);
