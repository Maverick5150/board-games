/* GUESS WHO: the photograph look (window.GuessWhoPhoto; ui/photo.js holds the shared part): the 24 people as photographs of our own modelled figures on old paper cards, the backs in brown leather with a gilded
   question mark, an oak table in lamp light behind the page. guesswho/faces.js asks for face(id) and back(): one drawing for the solo page, the Party TV and the Party phone, so all of them change together.
   Every question can still be answered from the picture: hair, eyes, glasses, hat, beard, moustache, rosy cheeks, earrings, a big nose, freckles, the shape of the face. No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.GuessWhoPhoto) return;
var u = function (n) { return PH.url("guesswho", n); }, N = 24;
function nn(i) { return "c" + (i < 10 ? "0" : "") + i; }
function css() {
  if (d.getElementById("gw-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='guesswho'] "; s.id = "gw-ph-css";
  s.textContent = [
    H + ".gwf{border-radius:7%/5.8%;box-shadow:0 1px 1px rgba(0,0,0,.55),0 .12rem .3rem rgba(0,0,0,.6),0 .3rem .7rem rgba(0,0,0,.45)}",
    H + ".gw-faces," + H + ".gw-gal," + H + ".gwph-faces{background:rgba(18,9,3,.60)}",
    H + ".gw-me__card{border-radius:7%/5.8%;overflow:visible}",
    H + ".gw-n{text-shadow:0 1px 2px rgba(0,0,0,.9)}"
  ].join("\n"); d.head.appendChild(s);
}
function img(n) { return '<image href="' + u(n) + '" x="0" y="0" width="100" height="120" preserveAspectRatio="none"/>'; }
var A = {
  on: function () { return PH.on(); },
  page: function (view) { if (!PH.on()) return; css(); PH.page("guesswho", view, { shade: .52 }); var l = [u("back")], i; for (i = 0; i < N; i++) l.push(u(nn(i))); PH.preload(l); },
  /* the picture of a person of the cast in 100 x 120 units, "" when there is no photograph of him */
  face: function (id) { id = +id; return id >= 0 && id < N ? img(nn(id)) : ""; },
  back: function () { return img("back"); }
};
g.GuessWhoPhoto = A;
})(window);
