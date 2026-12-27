/* RISK: the photograph look (window.RiskPhoto; ui/photo.js holds the shared part). The map is one photograph of our own 3D relief (raised, inked land on a teal sea, made from the 42 territory shapes);
   it lies under the same 1000 x 600 map as a CSS background, so the vector names, owner tints, armies and taps stay exactly where they are and stay sharp when zoomed. The army badges are
   risk/board.js's own (big figures on the seat's dark shade, an outline per seat: Dec 2026, they replaced the photographed cubes, whose small figures could not be read from the sofa); the dice are
   the photographed dice (attack red with white pips, defence ivory), the table is dark baize. Solo page, Party TV and Party phone all draw with risk/board.js: this only dresses its classes.
   No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document, ID = "risk"; if (!PH || !d || g.RiskPhoto) return;
var u = function (n) { return PH.url(ID, n); }, pics = null;
function css() {
  if (d.getElementById("rk-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='risk'] ", t, D = H + ".rkdie.bg-die--seat[data-v]", I = H + ".rkdie[data-v]:not(.bg-die--seat)", i;
  t = [
    H + ".rkroot{background:#0d1a14}",
    H + ".rkmap{background:url(" + u("map") + ") 0 0/100% 100% no-repeat}",
    H + ".rkmap>rect," + H + ".rkmap>path," + H + ".rkmap>g:not([class])," + H + ".rkmap .rkorn{display:none}",
    H + ".rkland use[fill-opacity='.07']{fill-opacity:0;stroke-opacity:.18}",
    H + ".rkland use[fill-opacity='.34']{fill-opacity:.40}",
    H + ".rkocn{fill:rgba(210,232,236,.55)}",
    /* the dice: the photographed ones, as ui/photo.js dice() does for the ivory ones; the attack die takes the red-lacquer pictures */
    D + "{background:none;box-shadow:none}", D + ">svg{opacity:0}",
    D + "::before{content:'';position:absolute;inset:-23%;background:center/100% 100% no-repeat;pointer-events:none}"
  ];
  t.push(I + "{background:none;box-shadow:none}", I + ">svg{opacity:0}", I + "::before{content:'';position:absolute;inset:-23%;background:center/100% 100% no-repeat;pointer-events:none}");
  for (i = 1; i <= 6; i++) t.push(I + "[data-v='" + i + "']::before{background-image:url(" + PH.url("yahtzee", "d" + i + "-body") + "),url(" + PH.url("yahtzee", "d" + i + "-under") + ")}");
  t.push(I + ".is-rolling::before{background:url(" + PH.url("yahtzee", "roll-body") + ") 0 0/1200% 100% no-repeat;animation:rk-ph-die .44s steps(12) infinite}");
  for (i = 1; i <= 6; i++) t.push(D + "[data-v='" + i + "']::before{background-image:url(" + u("a" + i + "-body") + "),url(" + PH.url("yahtzee", "d" + i + "-under") + ")}");
  t.push(D + ".is-rolling::before{background:url(" + u("a-roll") + ") 0 0/1200% 100% no-repeat;animation:rk-ph-die .44s steps(12) infinite}@keyframes rk-ph-die{to{background-position:109.0909% 0}}");
  s.id = "rk-ph-css"; s.textContent = t.join("\n"); d.head.appendChild(s);
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) {
    if (!PH.on()) return; css(); PH.page(ID, view);
    if (!pics) { pics = [u("map"), u("a-roll")]; for (var i = 1; i <= 6; i++) pics.push(u("a" + i + "-body"), PH.url("yahtzee", "d" + i + "-under")); PH.preload(pics); }
  },
  off: function () { if (PH.cur === ID) PH.page(null); },
  game: function (id) { A.forced = id || null; A.sync(); },
  sync: function () { var id = A.forced || d.documentElement.getAttribute("data-game"); if (id === ID) { if (PH.cur !== ID) A.page(); } else if (PH.cur === ID) A.off(); }
};
g.RiskPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
