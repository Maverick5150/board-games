/* SCATTERGORIES: the photograph look (window.ScatterPhoto; ui/photo.js holds the shared part). A purple velvet table in lamp light behind the page, a spiral-bound pad: its head is padded purple leather with a brass coil,
   the answers are written on real ruled paper with a stack of sheets under it; the letter die is a glossy purple 20-sided die (a photograph of our own 3D model, the letter stays text on top of its front face, and the die really
   tumbles when it is rolled); the timer carries a brass hourglass whose sand runs with the round's clock (13 photographs; the page reads the clock from the ring and changes the picture). The ring's number, the letter, the
   answer fields and every chip keep their size, place and colour: this only dresses the classes ui.js and the pages already draw. Used by the solo page, the Party TV and the Party phone. No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.ScatterPhoto) return;
var NS = "http://www.w3.org/2000/svg", u = function (n) { return PH.url("scatter", n); }, ID = "scatter", i;
function css() {
  if (d.getElementById("sc-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='scatter'] ", o = [], k; s.id = "sc-ph-css";
  /* the pad: leather head with the coil at its foot, paper below with the edges of the stack under it */
  o.push(H + ".scPad{filter:none}");
  o.push(H + ".scHead{background:linear-gradient(180deg,rgba(255,235,255,.16),rgba(0,0,0,0) 38%,rgba(0,0,0,.34)),url(" + u("leather") + ") 0 0/12rem auto #2a0f4a;box-shadow:inset 0 0 0 1px rgba(255,214,150,.38),inset 0 1px 0 rgba(255,236,200,.55),inset 0 -.5rem .7rem rgba(0,0,0,.35),0 -1px .8rem rgba(0,0,0,.45)}");
  o.push(H + ".scHead::before{left:0;right:0;top:auto;bottom:-1.4rem;height:2.85rem;z-index:6;background:url(" + u("coil") + ") 0 50%/4.8rem auto repeat-x}");
  o.push(H + ".scBody.bg-surface--paper," + H + ".scGrid.bg-surface--paper{background:linear-gradient(90deg,rgba(60,30,10,.10),rgba(255,255,255,0) 2.6rem),linear-gradient(180deg,rgba(40,20,0,.22),rgba(0,0,0,0) 2.4rem),url(" + u("paper") + ") 0 0/11rem auto #f3ead3;" +
    "box-shadow:0 1px 0 #efe5cb,0 2px 0 #cdbf9a,0 3px 0 #ece1c4,0 4px 0 #c3b48c,0 5px 0 #e9dec0,0 6px 0 #b9a97f,0 1.1rem 1.6rem rgba(0,0,0,.6)}");
  o.push(H + ".scBody::before{background:rgba(190,48,58,.55)}");
  /* the letter die and the keyword pill */
  o.push(H + ".bg-die.bg-die--gold.scDie," + H + ".bg-die.bg-die--gold.sc-die{background:none;box-shadow:none;color:#ffeab4;text-shadow:0 .04em .05em rgba(30,0,50,.9),0 0 .22em rgba(255,200,120,.45);overflow:visible;position:relative;isolation:isolate}");
  o.push(H + ".scDie:not(.is-kw)::before," + H + ".sc-die:not(.is-kw)::before{content:'';position:absolute;z-index:-1;inset:-12% -16%;background:url(" + u("die") + ") center/100% 100% no-repeat;pointer-events:none}");
  o.push(H + ".scDie:not(.is-kw)>svg," + H + ".sc-die:not(.is-kw)>svg{position:relative;filter:drop-shadow(0 .05em .05em rgba(20,0,40,.8))}");
  o.push(H + ".scDie:not(.is-kw),.sc-die:not(.is-kw){}");
  o.push(H + ".scT .scDie:not(.is-kw){width:4.4rem;height:4.4rem;font-size:2.3rem;transform:none;margin:.1rem 0 .1rem .1rem;z-index:1}");
  o.push("html[data-tv][data-photo='scatter'] .scT .scDie:not(.is-kw){width:4.4rem;height:4.4rem;font-size:2.2rem}");   // the letter: big enough for the sofa
  o.push(H + ".sc-die:not(.is-kw){font-size:3.7rem}");
  o.push(H + ".scDie.is-kw," + H + ".sc-die.is-kw{background:linear-gradient(180deg,rgba(255,230,255,.28),rgba(0,0,0,0) 45%,rgba(0,0,0,.3)),radial-gradient(circle at 30% 25%,#7a3fd0,#3f1480 60%,#240a52);box-shadow:inset 0 0 0 1px rgba(255,220,160,.5),0 .15rem .45rem rgba(0,0,0,.6)}");
  o.push(H + ".sc-die.is-rolling," + H + ".scDie.is-rolling{animation:sc-ph-txt .8s step-end 1}@keyframes sc-ph-txt{0%{color:transparent;text-shadow:none}99.9%{color:transparent;text-shadow:none}100%{color:#ffeab4}}");
  o.push(H + ".sc-die.is-rolling:not(.is-kw)::before," + H + ".scDie.is-rolling:not(.is-kw)::before{background:url(" + u("roll") + ") 0 0/700% 100% no-repeat;animation:sc-ph-roll .8s steps(6) 1}@keyframes sc-ph-roll{to{background-position:100% 0}}");
  /* the timer: the hourglass and the number */
  o.push(H + ".scT .scRing{display:flex;align-items:center;justify-content:flex-end;gap:.15rem;width:6.3rem;height:4.3rem}");   // room for the bigger number
  o.push(H + ".scT .scRing>svg:not(.scHg){display:none}");
  o.push(H + ".scT .scRing .bg-countdown__num{position:static;order:2;min-width:3.3rem;text-align:left;text-shadow:0 .05em .12em rgba(0,0,0,.85)}");
  o.push(H + ".scT .scRing>svg.scHg{display:block;position:static;inset:auto;transform:none;order:1;flex:none;width:2.1rem;height:4.1rem;overflow:visible}");
  o.push("html[data-tv][data-photo='scatter'] .scT .scRing{width:6.6rem;height:3.7rem}html[data-tv][data-photo='scatter'] .scT .scRing>svg.scHg{width:1.8rem;height:3.5rem}");
  /* the Party TV draws its own die (.scL in the head, .scBig for the roll) and timer (#scTm) */
  [".scL", ".scBig"].forEach(function (c) {
    o.push(H + "" + ".bg-die.bg-die--gold" + c + "{background:none;box-shadow:none;color:#ffeab4;text-shadow:0 .04em .05em rgba(30,0,50,.9),0 0 .22em rgba(255,200,120,.45);overflow:visible;position:relative;isolation:isolate}");
    o.push(H + c + ":not(.kw)::before{content:'';position:absolute;z-index:-1;inset:-12% -16%;background:url(" + u("die") + ") center/100% 100% no-repeat;pointer-events:none}");
    o.push(H + c + ":not(.kw)>svg{position:relative;filter:drop-shadow(0 .05em .05em rgba(20,0,40,.8))}");
    o.push(H + c + ".kw{background:linear-gradient(180deg,rgba(255,230,255,.28),rgba(0,0,0,0) 45%,rgba(0,0,0,.3)),radial-gradient(circle at 30% 25%,#7a3fd0,#3f1480 60%,#240a52);box-shadow:inset 0 0 0 1px rgba(255,220,160,.5),0 .15rem .45rem rgba(0,0,0,.6)}");
  });
  o.push(H + ".scL:not(.kw){font-size:9.6vh}" + H + ".scBig:not(.kw){font-size:19vh}");
  o.push(H + "#scTm{display:flex;align-items:center;justify-content:center;gap:1.2vh;width:auto}" + H + "#scTm>svg:not(.scHg){display:none}" + H + "#scTm .bg-countdown__num{position:static;order:2;text-shadow:0 .05em .12em rgba(0,0,0,.85)}" + H + "#scTm>svg.scHg{display:block;position:static;inset:auto;transform:none;order:1;flex:none;width:9.8vh;height:19vh;overflow:visible}");
  /* the glossy counters */
  o.push(H + ".bg-token{background:url(" + PH.url("bingo", "ball-shine") + ") center/100% 100%,url(" + PH.url("bingo", "ball-shade") + ") center/100% 100%,var(--seat,#7a5af0);background-blend-mode:screen,multiply;box-shadow:0 0 0 1.5px rgba(10,6,16,.85),0 .12rem .2rem rgba(0,0,0,.55)}");
  s.textContent = o.join("\n"); d.head.appendChild(s);
}
var timer = 0, pics = null;
function hgSvg() {   /* the hourglass: its brass frame is the photograph, glass and sand are drawn here (13 steps of the clock were no good as photographs) */
  var q = d.createElementNS(NS, "svg"); q.setAttribute("class", "scHg"); q.setAttribute("viewBox", "0 0 170 330"); q.setAttribute("aria-hidden", "true"); q.setAttribute("focusable", "false");
  q.innerHTML = "<defs><linearGradient id=\"scHgS\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#b9792a\"/><stop offset=\".45\" stop-color=\"#f3cf7a\"/><stop offset=\"1\" stop-color=\"#a8691f\"/></linearGradient>" +
    "<radialGradient id=\"scHgG\" cx=\".35\" cy=\".3\" r=\".8\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".42\"/><stop offset=\".45\" stop-color=\"#cdb4ff\" stop-opacity=\".14\"/><stop offset=\"1\" stop-color=\"#6a3fb0\" stop-opacity=\".26\"/></radialGradient>" +
    "<clipPath id=\"scHgU\"><circle cx=\"85\" cy=\"104\" r=\"55\"/></clipPath><clipPath id=\"scHgL\"><circle cx=\"85\" cy=\"226\" r=\"55\"/></clipPath></defs>" +
    "<circle cx=\"85\" cy=\"104\" r=\"57\" fill=\"url(#scHgG)\"/><circle cx=\"85\" cy=\"226\" r=\"57\" fill=\"url(#scHgG)\"/>" +
    "<g clip-path=\"url(#scHgU)\"><rect class=\"scSu\" x=\"20\" y=\"49\" width=\"130\" height=\"115\" fill=\"url(#scHgS)\"/></g>" +
    "<g clip-path=\"url(#scHgL)\"><path class=\"scSl\" d=\"\" fill=\"url(#scHgS)\"/></g><rect class=\"scSs\" x=\"84\" y=\"156\" width=\"2\" height=\"60\" fill=\"#f0c46a\"/>" +
    "<circle cx=\"85\" cy=\"104\" r=\"56\" fill=\"none\" stroke=\"#e9dcff\" stroke-opacity=\".5\" stroke-width=\"2.4\"/><circle cx=\"85\" cy=\"226\" r=\"56\" fill=\"none\" stroke=\"#e9dcff\" stroke-opacity=\".5\" stroke-width=\"2.4\"/>" +
    "<image href=\"" + u("hgf") + "\" x=\"0\" y=\"0\" width=\"170\" height=\"330\"/>";
  return q;
}
function setSand(q, f) {   /* f: 0 = all in the top, 1 = all run through */
  var su = q.querySelector(".scSu"), sl = q.querySelector(".scSl"), ss = q.querySelector(".scSs"), y = 49 + 112 * Math.pow(f, .9), h = 62 * Math.pow(f, .9), b = 281;
  su.setAttribute("y", y.toFixed(1)); sl.setAttribute("d", "M0 " + b + "L0 " + (b - h * .3).toFixed(1) + "Q85 " + (b - h * 1.2).toFixed(1) + " 170 " + (b - h * .3).toFixed(1) + "L170 " + b + "Z");
  ss.setAttribute("height", f > .004 && f < .996 ? (b - h * 1.1 - 156).toFixed(1) : "0");
}
function sand() {   /* the hourglass follows the ring: how much of the clock has run, from the ring's arc */
  var arcs = d.querySelectorAll(".scRing .bg-countdown__arc,#scTm .bg-countdown__arc"), n, a, r, f, q;
  for (n = 0; n < arcs.length; n++) {
    a = arcs[n]; r = a.parentNode.parentNode; q = r.querySelector("svg.scHg"); if (!q) { q = hgSvg(); r.insertBefore(q, r.firstChild); }
    f = (parseFloat(a.getAttribute("stroke-dashoffset")) || 0) / 125.664; f = Math.max(0, Math.min(1, f)); if (r.classList.contains("is-done")) f = 1;
    f = Math.round(f * 120) / 120; if (q.getAttribute("data-f") !== String(f)) { q.setAttribute("data-f", f); setSand(q, f); }
  }
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) {
    if (!PH.on()) return; css(); PH.page(ID, view); if (!pics) { pics = [u("hgf"), u("die"), u("roll"), u("leather"), u("paper"), u("coil"), PH.url("bingo", "ball-shine"), PH.url("bingo", "ball-shade")]; PH.preload(pics); }
    if (!timer) timer = setInterval(sand, 250);
  },
  off: function () { if (timer) { clearInterval(timer); timer = 0; } if (PH.cur === ID) PH.page(null); },
  /* the page says which game it is: html[data-game] on the solo page and the Party TV, stageGame on the Party phone */
  game: function (id) { A.forced = id || null; A.sync(); },
  forced: null,
  sync: function () { var id = A.forced || d.documentElement.getAttribute("data-game"); if (id === ID) { if (PH.cur !== ID) A.page(); } else if (PH.cur === ID) A.off(); }
};
g.ScatterPhoto = A;
if (g.MutationObserver) new MutationObserver(A.sync).observe(d.documentElement, { attributes: true, attributeFilter: ["data-game"] });
if (d.body) A.sync(); else d.addEventListener("DOMContentLoaded", A.sync);
})(window);
