/* BGTokens: the numbered pieces of every board game, one look (the CEO, 2026-12-27: "the numbered tokens should be clearly visible. They should be bigger.
   Even Sorry has it as black. It's impossible to see the black numbers or the little small numbers").
   A bold white figure with a dark edge on a round badge in the player's own darker colour; on a light colour (yellow, silver) a dark figure on a white badge.
   Colour AND number, so it reads for colour-blind players too. The badge is drawn in the board's own units and never turns with the board.
   Used by the solo pages and the Party TV (one piece of code), so both sides look the same. ES5, no DOM needed for the SVG strings.

     BGTokens.look(seat)                  seat: a colour name (red, blue, green, yellow, orange, purple, teal, pink, black, brown, silver, white) or "#rrggbb"
                                          -> {fill, ring, fg, edge}  (badge fill, its rim, the figure, the figure's edge)
     BGTokens.badge(seat, num, o)         an SVG string (a <g class="bgt"> centred on 0,0): o.r radius (default 19.5), o.fs figure size (default 1.75 r),
                                          o.attrs extra attributes for the <g>, o.cls extra classes
     BGTokens.chipStyle(seat)             inline style for an HTML chip (a .bgt-chip): custom properties --bgt-fill --bgt-ring --bgt-fg --bgt-edge
     BGTokens.chip(seat, num, cls)        an HTML string: <span class="bgt-chip">num</span>
     BGTokens.css                         the CSS of the chips and of the "can move" look; installed once by BGTokens.install() (done on load) */
(function (g) {
  "use strict";
  if (g.BGTokens) return;
  var NAMED = { red: "#ff5d73", blue: "#5f95ff", green: "#3fd391", yellow: "#ffcb4f", purple: "#b383ff", teal: "#38cbd2", orange: "#ff8c45", pink: "#ff7fcb",
    silver: "#c4c8d8", black: "#2b2f3d", brown: "#a0714b", white: "#f4f1e8", gold: "#e7ca90" };
  function hex(c) {
    c = String(c || "").toLowerCase(); if (NAMED[c]) c = NAMED[c];
    var m = /^#([0-9a-f]{6})$/.exec(c) || /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(c); if (!m) return [128, 128, 128];
    if (m.length === 4) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
    var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function lum(r) { return (0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2]) / 255; }
  function mix(r, k, to) { var t = to || 0; return "rgb(" + Math.round(r[0] * k + t * (1 - k)) + "," + Math.round(r[1] * k + t * (1 - k)) + "," + Math.round(r[2] * k + t * (1 - k)) + ")"; }
  var cache = {};
  function look(seat) {
    var key = String(seat); if (cache[key]) return cache[key];
    var rgb = hex(seat), L = lum(rgb), o;
    if (L > 0.74) o = { fill: "#fffdf4", ring: mix(rgb, 0.62), fg: mix(rgb, 0.3), edge: "#fffdf4" };            /* light colours: a dark figure on a white badge */
    else o = { fill: mix(rgb, 0.46), ring: mix(rgb, 0.55, 255), fg: "#ffffff", edge: mix(rgb, 0.16) };           /* the rest: a white figure, dark edge, the seat's darker colour */
    cache[key] = o; return o;
  }
  function badge(seat, num, o) {
    o = o || {}; var r = o.r || 19.5, fs = o.fs || Math.round(r * 1.75 * 10) / 10, k = look(seat), sw = Math.max(1.6, r * 0.11);
    return '<g class="bgt' + (o.cls ? " " + o.cls : "") + '"' + (o.attrs ? " " + o.attrs : "") + '>' +
      '<circle r="' + (r + sw * 0.5) + '" fill="#06070f" opacity=".55"/>' +
      '<circle class="bgt-disc" r="' + r + '" fill="' + k.fill + '" stroke="' + k.ring + '" stroke-width="' + sw + '"/>' +
      '<text class="bgt-n" y="' + Math.round(fs * 0.36 * 10) / 10 + '" text-anchor="middle" fill="' + k.fg + '" stroke="' + k.edge + '" stroke-width="' + Math.round(fs * 0.13 * 10) / 10 +
      '" style="font:900 ' + fs + 'px/1 var(--font-ui,system-ui,sans-serif);paint-order:stroke;stroke-linejoin:round;pointer-events:none">' + num + '</text></g>';
  }
  function chipStyle(seat) { var k = look(seat); return "--bgt-fill:" + k.fill + ";--bgt-ring:" + k.ring + ";--bgt-fg:" + k.fg + ";--bgt-edge:" + k.edge; }
  function chip(seat, num, cls) { return '<span class="bgt-chip' + (cls ? " " + cls : "") + '" style="' + chipStyle(seat) + '" aria-hidden="true">' + num + "</span>"; }
  var CSS = ".bgt-chip{display:inline-grid;place-items:center;flex:none;width:3.4rem;height:3.4rem;border-radius:50%;background:var(--bgt-fill,#333);box-shadow:0 0 0 .2rem var(--bgt-ring,#fff),0 .15rem .5rem rgba(0,0,0,.5);" +
    "color:var(--bgt-fg,#fff);font:900 2.3rem/1 var(--font-ui,system-ui,sans-serif);-webkit-text-stroke:.1rem var(--bgt-edge,#000);paint-order:stroke fill;text-shadow:0 .06rem .12rem rgba(0,0,0,.6)}\n" +
    ".bgt-chip[data-small]{width:2rem;height:2rem;font-size:1.3rem}\n" +
    /* every round player chip of the shared Luxe theme (.bg-token: a letter or a number in a seat colour) had a dark figure on the bright colour ("black numbers"):
       now a bold white figure with a dark edge on the seat's darker colour, 1.5 times as large, a rim in the seat's own colour. Colour AND letter. */
    "html .bg-token{background:radial-gradient(circle at 36% 30%,var(--seat-lo) 0%,var(--seat-lo) 62%,rgba(0,0,0,.4) 130%);color:#fff;font-weight:900;font-size:1.2rem;-webkit-text-stroke:.07rem rgba(6,7,15,.85);paint-order:stroke fill;" +
    "box-shadow:inset 0 -3px 6px rgba(0,0,0,.28),0 0 0 .16rem var(--seat-hi,#fff),0 0 0 .26rem rgba(6,7,15,.7)}\n" +
    "html .bg-token.bgt-big{font-size:1.5rem}";
  function install() {
    var d = g.document; if (!d || d.getElementById("bgt-css")) return;
    var s = d.createElement("style"); s.id = "bgt-css"; s.textContent = CSS; (d.head || d.documentElement).appendChild(s);
  }
  g.BGTokens = { look: look, badge: badge, chip: chip, chipStyle: chipStyle, css: CSS, install: install, NAMED: NAMED };
  install(); if (g.document && !g.document.getElementById("bgt-css")) g.document.addEventListener("DOMContentLoaded", install);
})(window);
