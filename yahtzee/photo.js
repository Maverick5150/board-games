/* YAHTZEE: the photograph look (window.YahtzeePhoto; ui/photo.js holds the shared part): ivory dice with inky pips on dark felt, teal mist behind the page. Every face is a photograph of our own
   3D die; a rolled die really tumbles (twelve photographs of it turning in the air) and lands on its value. Used by the solo page (game.js, board.js), the Party TV and the Party phone. No rules here.
     YahtzeePhoto.on()                 the look is on
     YahtzeePhoto.face(v)              the HTML of a die showing v (1..6); "" for a die that has not been rolled (the page keeps its faint outline)
     YahtzeePhoto.roll(el, ms, k)      the die in el tumbles for ms (k = which die: they do not all turn alike); the page then sets the face
     YahtzeePhoto.land(el, v)          the Party phone: a short tumble, then the face */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.YahtzeePhoto) return;
var u = function (n) { return PH.url("yahtzee", n); };
function css() {
  if (d.getElementById("yz-ph-css")) return; var s = d.createElement("style"); s.id = "yz-ph-css"; var H = "html[data-photo='yahtzee'] ";
  s.textContent = [
    /* the photograph of a die is 1.76 dice wide, its middle in the middle of the slot */
    ".yz-pd{position:absolute;left:-23%;top:-23%;width:146%;height:146%;pointer-events:none;background:center/100% 100% no-repeat}.yz-pd--u{z-index:0}.yz-pd--b{z-index:1}",
    ".yz-pr{position:absolute;left:-23%;top:-23%;width:146%;height:146%;pointer-events:none;background:url(" + u("roll-body") + ") 0 0/1200% 100% no-repeat;animation:yz-pr .46s steps(12) infinite}.yz-pr.is-b{animation-direction:reverse;animation-duration:.52s}",
    "@keyframes yz-pr{to{background-position:109.0909% 0}}",
    H + ".yz-face," + H + ".yzt-die," + H + ".yzph-die{position:relative}",
    H + ".yz-tray," + H + ".yzt-tray," + H + ".yzph-tray{background:url(" + u("tray") + ") 50% 45%/cover no-repeat #06161a;box-shadow:inset 0 0 0 1.5px rgba(120,214,214,.28),inset 0 0 2.2rem rgba(0,0,0,.55),0 .6rem 1.4rem rgba(0,0,0,.5)}",
    H + ".yz-dice," + H + ".yzt-dice{gap:.75rem;padding-left:.35rem;padding-right:.35rem}" + H + ".yzph-tray{gap:.7rem;padding-left:.75rem;padding-right:.75rem}",
    H + ".is-held .yz-die::after," + H + ".yzt-slot.is-held .yzt-die::after," + H + ".yzph-die.is-held::after{inset:-.3rem;border-radius:30%;box-shadow:0 0 0 .14rem #ffdf8a,0 0 1rem .15rem rgba(255,208,110,.6),inset 0 0 .8rem rgba(255,214,120,.25)}",
    H + ".yzph-die.is-roll{animation:none}",
    H + ".yz-df.is-blank{fill:rgba(180,240,240,.05);stroke:rgba(190,240,240,.55)}"
  ].join("\n"); d.head.appendChild(s);
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) { css(); PH.page("yahtzee", view); var i; if (!A._pre) { A._pre = [u("roll-body"), u("tray")]; for (i = 1; i <= 6; i++) A._pre.push(u("d" + i + "-body"), u("d" + i + "-under")); PH.preload(A._pre); } },
  face: function (v) { if (!(v >= 1 && v <= 6) || !PH.on()) return ""; css(); return '<i class="yz-d yz-pd yz-pd--u" style="background-image:url(' + u("d" + v + "-under") + ')"></i><i class="yz-d yz-pd yz-pd--b" style="background-image:url(' + u("d" + v + "-body") + ')"></i>'; },
  roll: function (el, ms, k) {
    if (!el) return; css(); k = k | 0; el.innerHTML = '<i class="yz-pr' + (k % 2 ? " is-b" : "") + '" style="animation-delay:-' + (k * 97 % 460) + 'ms"></i>';
    if (el.animate) try { var x = (k % 2 ? 1 : -1) * (12 + k * 5); el.animate([{ transform: "translate(" + x + "%,-150%) scale(1.25)", opacity: 0 }, { transform: "translate(" + x * .6 + "%,-70%) scale(1.18)", opacity: 1, offset: .16 }, { transform: "translate(" + x * .3 + "%,0) scale(1)", offset: .48 }, { transform: "translate(" + x * .1 + "%,-34%) scale(1.06)", offset: .68 }, { transform: "translate(0,0) scale(1)", offset: .86 }, { transform: "translate(0,-7%)", offset: .93 }, { transform: "none" }], { duration: ms, easing: "linear" }); } catch (e) { }
  },
  land: function (el, v) { A.roll(el, 520, (+el.getAttribute("data-i") || 0)); clearTimeout(el._yzt); el._yzt = setTimeout(function () { el.innerHTML = A.face(v); }, 500); }
};
g.YahtzeePhoto = A;
})(window);
