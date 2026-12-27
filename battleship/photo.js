/* BATTLESHIP: the photograph look (window.BattleshipPhoto; ui/photo.js holds the shared part): a dark teal sea with light in it under a glowing grid, grey steel warships seen from above, white pegs for a miss
   and burning red ones for a hit: photographs of our own 3D models. It dresses the classes the solo page (board.js) and the Party TV (.bs-) and the Party phone (.bsph-) draw with; no game code, no rules,
   nothing about where a ship lies that the page does not draw itself. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.BattleshipPhoto) return;
var u = function (n) { return PH.url("battleship", n); }, SHIPS = ["carrier", "battleship", "cruiser", "submarine", "destroyer"];
var CROSS = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><g stroke-linecap="round" fill="none"><path d="M40.5 29.5 61.5 50.5M61.5 29.5 40.5 50.5" stroke="#3d0602" stroke-opacity=".7" stroke-width="10.5"/><path d="M40.5 29.5 61.5 50.5M61.5 29.5 40.5 50.5" stroke="#fff" stroke-width="6"/></g></svg>') + '")';
function css() {
  if (d.getElementById("bs-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='battleship'] ", out; s.id = "bs-ph-css";
  out = [
    H + ".bs-chart," + H + ".bsph-grid{--bs-line:rgba(96,236,226,.30)}",
    H + ".bs-chart::before{background:url(" + u("sea") + ") center/cover no-repeat #04181c}" + H + ".bsph-grid{background:url(" + u("sea") + ") center/cover no-repeat #04181c;box-shadow:0 0 0 1.5px rgba(96,236,226,.45),0 .5rem 1.4rem rgba(0,0,0,.6)}",
    H + ".bsph-c:not([class*='is-']):not(.has-ship):not([data-v='3']){background:none}",
    H + ".bsph-lab{color:#c4f2ea;background:rgba(2,13,15,.9)}",
    H + ".bs-hull{background:center/100% 100% no-repeat;box-shadow:none;border-radius:0}",
    H + ".bs-hull.is-h{left:calc(var(--cs) * (var(--o,.7) + var(--c)));top:calc(var(--cs) * (var(--o,.7) + var(--r) - .1));width:calc(var(--cs) * var(--len));height:calc(var(--cs) * 1.15);border-radius:0}",
    H + ".bs-hull.is-v{left:calc(var(--cs) * (var(--o,.7) + var(--c) - .05));top:calc(var(--cs) * (var(--o,.7) + var(--r)));width:calc(var(--cs) * 1.15);height:calc(var(--cs) * var(--len));border-radius:0}",
    H + ".bs-hull.is-sunk{background-color:transparent;filter:brightness(.40) saturate(.55) sepia(.45);opacity:1}",
    H + ".bs-c[data-v='1'] i::before," + H + ".bsph-c[data-v='1'] i::before{inset:-14% -4% 2%;border:0;border-radius:0;background:url(" + u("peg-w") + ") center/100% 100% no-repeat}",
    /* a hit: the red peg with a white cross on its head (Dec 2026), so a hit and a miss differ in shape as well as colour */
    H + ".bs-c[data-v='2'] i::before," + H + ".bs-c[data-v='3'] i::before," + H + ".bsph-c[data-v='2'] i::before," + H + ".bsph-c[data-v='3'] i::before{inset:-14% -4% 2%;border-radius:0;background:" + CROSS + " center/100% 100% no-repeat,url(" + u("peg-r") + ") center/100% 100% no-repeat;box-shadow:none}",
    H + ".bs-c[data-v='2'] i::after," + H + ".bs-c[data-v='3'] i::after," + H + ".bsph-c[data-v='2'] i::after," + H + ".bsph-c[data-v='3'] i::after{inset:-18%;background:radial-gradient(circle at 50% 46%,rgba(255,196,96,.62) 0,rgba(255,112,34,.34) 34%,transparent 66%);mix-blend-mode:screen}"
  ];
  out.push(H + ".bs-hull[data-ship='submarine']:not(.is-sunk){filter:brightness(1.7)}");   /* black on a dark sea: a little more light */
  /* the Party phone draws a ship as squares: hulls() lays the photograph over them, inside the ship's first square */
  out.push(H + ".bsph-c.has-ship," + H + ".bsph-c.has-ship.is-sunkship{background:none;border-color:var(--bs-line)}" + H + ".bsph-c i{z-index:4}" +
    H + ".bsph-c>.bs-hull{position:absolute;z-index:2;pointer-events:none;display:block}" +
    H + ".bsph-c>.bs-hull.is-h{left:-1px;top:-10%;width:calc((100% + 2px) * var(--len));height:calc((100% + 2px) * 1.15)}" + H + ".bsph-c>.bs-hull.is-v{left:-5%;top:-1px;width:calc((100% + 2px) * 1.15);height:calc((100% + 2px) * var(--len))}");
  SHIPS.forEach(function (k) { out.push(H + ".bs-hull.is-h[data-ship='" + k + "']{background-image:url(" + u("ship-" + k) + ")}" + H + ".bs-hull.is-v[data-ship='" + k + "']{background-image:url(" + u("ship-" + k + "-v") + ")}"); });
  s.textContent = out.join("\n"); d.head.appendChild(s);
}
g.BattleshipPhoto = { on: function () { return PH.on(); },
  /* el = a .bsph-grid's holder, list = the ships that this chart shows already: {id or name, cells:[[r,c]..]} or {id, r, c, dir, len} */
  hulls: function (el, list) {
    if (!PH.on() || !el) return; Array.prototype.forEach.call(el.querySelectorAll('.bs-hull'), function (x) { x.remove(); });
    (list || []).forEach(function (sh) {
      var q = sh.cells, r = q ? q[0][0] : sh.r, c = q ? q[0][1] : sh.c, len = q ? q.length : sh.len, h = q ? len < 2 || q[1][0] === q[0][0] : sh.dir !== 'v', a = el.querySelector('.bsph-c[data-r="' + r + '"][data-c="' + c + '"]'), b; if (!a) return;
      b = d.createElement('b'); b.className = 'bs-hull ' + (h ? 'is-h' : 'is-v') + (sh.sunk ? ' is-sunk' : ''); b.setAttribute('data-ship', sh.id || String(sh.name || '').toLowerCase()); b.setAttribute('aria-hidden', 'true'); b.style.setProperty('--len', len); a.appendChild(b);
    });
  }, page: function (view) { if (!PH.on()) return; css(); PH.page("battleship", view, { shade: .55 }); PH.preload([u("sea"), u("peg-w"), u("peg-r")].concat(SHIPS.map(function (k) { return u("ship-" + k); }))); } };
})(window);
