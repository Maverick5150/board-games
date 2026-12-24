/* BINGO: the photograph look (window.BingoPhoto; ui/photo.js holds the shared part): glossy balls with white figures, a paper card with a violet edge and wet pink daubs, a magenta night of lights and gold
   confetti behind the page. The ball is two photographs of our own 3D ball (its shade and its shine) laid over the colour the game gives it, so every column and the 90-ball game have it.
   Used by the solo page, the Party TV and the Party phone: they all draw with bingo/parts.js, this only dresses its classes. No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.BingoPhoto) return;
var u = function (n) { return PH.url("bingo", n); };
function css() {
  if (d.getElementById("bn-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='bingo'] "; s.id = "bn-ph-css";
  s.textContent = [
    H + ".bgp-ball{background:url(" + u("ball-shine") + ") center/100% 100%,url(" + u("ball-shade") + ") center/100% 100%,var(--bc,#e07a10);background-blend-mode:screen,multiply;box-shadow:0 .03em .07em rgba(0,0,0,.65),0 0 .16em rgba(255,120,220,.28)}",
    H + ".bgp-ball::before," + H + ".bgp-ball::after{content:none}",
    H + ".bgp-ball__disc{background:none;box-shadow:none}",
    H + ".bgp-ball__n{color:#fff;font-size:.44em;font-weight:900;text-shadow:0 .03em .04em rgba(0,0,0,.45),0 0 .12em rgba(0,0,0,.35)}" + H + ".bgp-ball__l{color:#fff;text-shadow:0 .04em .06em rgba(0,0,0,.6)}",
    H + ".bgp-ball[style*='f4efdc'] .bgp-ball__n," + H + ".bgp-ball[style*='f4efdc'] .bgp-ball__l," + H + ".bgp-ball[style*='f0b264'] .bgp-ball__n," + H + ".bgp-ball[style*='f0b264'] .bgp-ball__l{color:#24140a;text-shadow:0 .02em 0 rgba(255,255,255,.4)}",
    H + ".bgp-card{background:url(" + PH.url("cards", "stock-white") + ") center/100% 100% #f6efe0;box-shadow:0 0 0 4px #7a2394,0 0 0 5px rgba(255,170,250,.5),0 .5rem 1.4rem rgba(0,0,0,.6)}",
    H + ".bgp-c:not(.is-blank){background:rgba(255,253,246,.5)}",
    H + ".bgp-c .bgp-dot{background:radial-gradient(circle at 36% 30%,rgba(255,190,245,.95) 0,#ec3fc4 24%,#cf1fa6 62%,#a50e84 100%);box-shadow:0 1px 2px rgba(80,0,60,.5),inset 0 -2px 4px rgba(90,0,70,.45)}"
  ].join("\n"); d.head.appendChild(s);
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) { if (!PH.on()) return; css(); PH.page("bingo", view); PH.preload([u("ball-shade"), u("ball-shine"), PH.url("cards", "stock-white")]); },
  /* the Party TV and phone say when the game is on: html[data-pgame] on the TV, stageGame on the phone (BGCardPhoto passes it on); the solo page always is */
  auto: function (id) { if (id === "bingo") { if (PH.cur !== "bingo") A.page(); } else if (PH.cur === "bingo") PH.page(null); }
};
g.BingoPhoto = A;
})(window);
