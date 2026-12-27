/* RISK: the photograph look (window.RiskPhoto; ui/photo.js holds the shared part). The map is one photograph of our own 3D relief (raised, inked land on a teal sea, made from the 42 territory shapes);
   it lies under the same 1000 x 600 map as a CSS background, so the vector names, owner tints, armies and taps stay exactly where they are and stay sharp when zoomed. The army counters get a glossy
   enamel dome, the dice are the photographed dice (attack red with white pips, defence ivory), the table is dark baize. Solo page, Party TV and Party phone all draw with risk/board.js: this only dresses its classes.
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
    H + ".rkpieces .tg>ellipse," + H + ".rkpieces .tg>circle:not(.hit):not(.rkflash){display:none}",
    H + ".rkpieces .rkgloss{pointer-events:none}",
    H + ".rkpieces .rknum{fill:#fff;stroke:#0a0c18;stroke-width:3.2px;stroke-linejoin:round;paint-order:stroke;font-size:16px}",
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
/* the army pieces: a photographed lacquered cube per seat colour (own 3D render, its soft shadow baked in), standing where the page draws the badge; the page's circle, number and tap target stay (look only) */
var NS = "http://www.w3.org/2000/svg", seen = 0, mo = null, XL = "http://www.w3.org/1999/xlink", SEAT = { red: 1, blue: 1, green: 1, yellow: 1, black: 1, pink: 1 };
function gloss() {
  var gs = d.querySelectorAll("html[data-photo='risk'] .rkpieces .tg"), i, k, c, r, e, m, nm;
  for (i = 0; i < gs.length; i++) {
    c = gs[i].querySelector("circle[fill]:not(.hit):not(.rkflash)"); if (!c || (c.previousSibling && c.previousSibling.getAttribute && c.previousSibling.getAttribute("class") === "rkgloss")) continue;
    r = parseFloat(c.getAttribute("r")) || 10; m = /s([A-Za-z]+)\)/.exec(c.getAttribute("fill") || ""); nm = m ? m[1].toLowerCase() : "neutral"; if (!SEAT[nm]) nm = "neutral";
    e = d.createElementNS(NS, "image"); e.setAttribute("class", "rkgloss"); k = r * 5.2;
    e.setAttribute("href", u("army-" + nm)); e.setAttributeNS(XL, "href", u("army-" + nm));
    e.setAttribute("x", -k / 2); e.setAttribute("y", -k / 2); e.setAttribute("width", k); e.setAttribute("height", k); e.setAttribute("pointer-events", "none");
    c.parentNode.insertBefore(e, c);
  }
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) {
    if (!PH.on()) return; css(); PH.page(ID, view);
    if (!pics) { pics = [u("map"), u("a-roll")]; for (var n in SEAT) pics.push(u("army-" + n)); pics.push(u("army-neutral")); for (var i = 1; i <= 6; i++) pics.push(u("a" + i + "-body"), PH.url("yahtzee", "d" + i + "-under")); PH.preload(pics); }
    if (!mo && g.MutationObserver) { mo = new MutationObserver(function () { if (PH.cur === ID) gloss(); }); mo.observe(d.body || d.documentElement, { childList: true, subtree: true }); }
    gloss();
  },
  off: function () { if (PH.cur === ID) PH.page(null); },
  game: function (id) { A.forced = id || null; A.sync(); },
  sync: function () { var id = A.forced || d.documentElement.getAttribute("data-game"); if (id === ID) { if (PH.cur !== ID) A.page(); } else if (PH.cur === ID) A.off(); }
};
g.RiskPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
