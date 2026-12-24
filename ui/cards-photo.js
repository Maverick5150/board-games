/* Board Games — the photograph look of the CARD games (window.BGCardPhoto; the CEO, 2026-12-23: "all games to match the picture of each game on the app"). Real felt under a lamp, cards of real paper stock,
   gilded backs with the game's own sign, poker chips on the Crazy 8s table: photographs of our own 3D models (BG_audit/graphics/studio, scene "cards"), laid under the cards the games already draw. The ranks
   and suits stay as they are, so every card reads as before. ONE stylesheet for the solo pages, the Party TV and the Party phones: it watches which game the page wears (html[data-pgame] or html[data-game])
   and dresses it, so the games themselves need no code for it. Needs ui/photo.js. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.BGCardPhoto) return;
/* per game: the stock of its cards, its cards' class and the class of a back, the table panels (solo page, Party TV), the small one on a Party phone */
var GAMES = {
  crazy8s: { stock: "old", card: ".c8f", back: ".c8-back", table: "#czTable,#c8Table", small: ".c8ph-tbl", chips: 1 },
  golf: { stock: "white", card: ".c8f", back: ".c8-back", table: "#gfTable", small: ".gfph-tbl", prop: "prop-golf" },
  trash: { stock: "white", card: ".c8f", back: ".c8-back", table: "#trTable", small: ".trph-tbl", prop: "prop-trash" },
  egyptian: { stock: "papyrus", card: ".ef", back: ".ef-back", table: "#etable,#egtTable", small: ".egph-pile", prop: "prop-egyptian" },
  war: { stock: "old", card: ".wf", back: ".wf-back", table: "#wtable,#wptTable", prop: "chips" },
  rummy500: { stock: "white", card: ".pc", back: ".back", table: "#rtable,.bg-surface--felt", prop: "chips" },
  uno: { table: "#unTable,.bg-surface--felt", gloss: ".uc" }   /* Uno keeps its own bright cards: they get the shine of a coated card and a real shadow */
};
var u = function (n) { return PH.url("cards", n); };
function css() {
  if (d.getElementById("bg-cards-ph")) return; var s = d.createElement("style"), out = [], k; s.id = "bg-cards-ph";
  Object.keys(GAMES).forEach(function (id) {
    var G = GAMES[id], H = "html[data-photo='" + id + "'] ", W = "html:where([data-photo='" + id + "']) " /* (the shadow rules are weak on purpose: the ring of a chosen, playable or focused card is a box-shadow of the game's own and must win) */, T = G.table.split(",").map(function (t) { return H + t; }), all = function (x) { return T.map(function (t) { return t + x; }).join(","); };
    if (G.card) out.push(H + G.card + ":not(" + G.back + "){background:url(" + u("stock-" + G.stock) + ") center/100% 100% no-repeat #efe3c6;border-color:rgba(96,66,26,.6)}" + W + G.card + "{box-shadow:0 0 0 .5px rgba(60,40,12,.5),0 calc(var(--cw,64px) * .02) calc(var(--cw,64px) * .03) rgba(0,0,0,.55),0 calc(var(--cw,64px) * .06) calc(var(--cw,64px) * .13) rgba(0,0,0,.5)}");
    if (G.card) out.push(H + G.card + G.back + "{background:url(" + u("back-" + id) + ") center/100% 100% no-repeat #1a130a;border-color:rgba(20,12,4,.85)}" + H + G.card + G.back + "::before," + H + G.card + G.back + "::after{content:none}" + H + G.card + G.back + ">svg{visibility:hidden}");
    out.push(all("") + "{background:url(" + u("felt-" + id) + ") center/cover no-repeat #0c0a08;box-shadow:inset 0 0 0 1.5px rgba(214,170,98,.42),inset 0 0 3.2rem rgba(0,0,0,.6),0 .8rem 2rem rgba(0,0,0,.6)}");
    if (G.gloss) out.push(W + G.gloss + "{box-shadow:0 0 0 .5px rgba(10,6,14,.6),0 .02em .035em rgba(0,0,0,.6),0 .07em .15em rgba(0,0,0,.5)}" + H + G.gloss + "::after{content:'';position:absolute;inset:-.04em;border-radius:inherit;background:url(" + u("gloss") + ") center/100% 100% no-repeat;opacity:.72;pointer-events:none}" + H + G.gloss + ".dim::after{background:linear-gradient(rgba(8,10,21,.30),rgba(8,10,21,.30)),url(" + u("gloss") + ") center/100% 100% no-repeat;opacity:1}");   /* (the glow of a card that can be played and the shade of one that cannot stay the game's own) */
    if (G.small) out.push(H + G.small + "{background:url(" + u("felt-" + id) + ") center/cover no-repeat #0c0a08;box-shadow:inset 0 0 0 1.5px rgba(214,170,98,.38),inset 0 0 1.4rem rgba(0,0,0,.55)}");
    /* on a wide screen (TV, desktop) the thing from the game's picture stands in the free corner of the page: the hole with its flag, the metal can, the golden scarab, chips */
    if (G.prop) out.push("@media (min-aspect-ratio:13/10){" + H + "#phTable::after{content:'';position:absolute;right:1.6%;bottom:.5rem;width:24vw;height:min(24.5vh,11rem);background:url(" + u(G.prop) + ") right bottom/contain no-repeat;opacity:.94}}");
    if (G.chips) out.push(all("::before") + "{content:'';position:absolute;inset:auto 1.2% 1.5% auto;width:min(23%,8.5rem);aspect-ratio:1;border-radius:0;box-shadow:none;background:url(" + u("chips") + ") center/contain no-repeat;pointer-events:none}");
  });
  s.textContent = out.join("\n"); d.head.appendChild(s);
}
var A = {
  GAMES: GAMES,
  page: function (id) { if (!GAMES[id] || !PH.on()) return false; css(); PH.page(id, null, { src: u("felt-" + id), shade: .62 }); if (GAMES[id].stock) PH.preload(["stock-" + GAMES[id].stock, "back-" + id].map(u)); return true; },
  /* the Party phone page has no attribute for its game: it says it here (play.html stageGame) */
  forced: null, game: function (id) { A.forced = id || null; A.sync(); },
  sync: function () { var h = d.documentElement, id = A.forced || h.getAttribute("data-pgame") || h.getAttribute("data-game"); if (GAMES[id]) { if (PH.cur !== id) A.page(id); } else if (GAMES[PH.cur]) PH.page(null); }
};
g.BGCardPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-pgame", "data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
