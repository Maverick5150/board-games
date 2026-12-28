/* SorryPawn: the Sorry! pawn, ONE drawing for the solo page (sorry/index.html) and the Party TV (firestick/index.html).
   The real Sorry! pawn: a very wide, low, round dome as the base, which sweeps up in one hollow curve to a thin neck and a small flattened knob.
   The photograph look (sorry/photo.js, ui/photo/sorry/pawn-*.webp, our own studio) shows it as a glossy solid plastic piece; the drawn look draws the same silhouette (this file).
   Everything is in board units (600 to a side) round the pawn's FOOT (the middle of its base on the board): the base is 50 wide (1.4 fields on the track), the pawn 54 tall.
   The number sits on the front of the dome: a bold white figure with a dark edge, a dark figure with a light edge on yellow (and silver); no badge.
     SorryPawn.markup(c, num)       the inner markup of a pawn's group (a <g class="sr-sc">: the picture + the number); c = red | blue | green | yellow
     SorryPawn.slot(k, scale)       where pawn k (0..3) stands in a Start or Home circle, from its middle: [dx, dy] (each in its own hole: 1 2 behind, 3 4 in front)
     SorryPawn.IN                   the size of a pawn in Start / Home (a little smaller: the circle is 66 wide)
     SorryPawn.sortZ(layer)         paints the pawns of a layer from the back of the board to the front (a pawn lower on the screen is nearer to us)
   The page decides what is "on the track" (scale 1) or "in Start / Home" (scale IN) and sets the scale of .sr-sc. */
(function (g) {
  "use strict";
  if (g.SorryPawn) return;
  var R = 10, TH = 32 * Math.PI / 180, K = R / 25, HS = 1;                           /* the base radius in board units, the camera's elevation (the studio picture and this drawing agree) */
  var PROF = [[.88, 0], [1.0, .10], [.94, .26], [.80, .38], [.60, .50], [.42, .70], [.32, 1.0], [.26, 1.35], [.22, 1.7], [.21, 1.95], [.28, 2.05], [.32, 2.15], [.30, 2.25], [.20, 2.35], [0, 2.38]];
  /* the studio picture: 384 px for 67 board units, the foot at 192, 293 px (sorry/photo.js uses the same box) */
  var PIC = { x: -37 * K, y: -57 * K, w: 74 * K, h: 74 * K };   /* 74 units for the 384 px picture at R 25; the foot at 192, 296 */
  var NUM = { x: 0, y: -7.5, fs: 22 };                          /* the number: on the front of the dome, 60 % of the way down the pawn */
  var CO = { red: ["#ff5d73", "#ffc2ca", "#7a1424"], blue: ["#5f95ff", "#bcd2ff", "#1b3e8f"], green: ["#3fd391", "#b4f0d6", "#0c6a3d"], yellow: ["#ffcb4f", "#fff0b8", "#8a6200"] };
  var LIGHT = { yellow: 1 };
  function ptsPath() {
    var i, p, d = "";
    for (i = 0; i < PROF.length; i++) { p = PROF[i]; d += (i ? "L" : "M") + (p[0] * R).toFixed(1) + " " + (-p[1] * HS * R * Math.cos(TH)).toFixed(1); }
    for (i = PROF.length - 2; i >= 0; i--) { p = PROF[i]; d += "L" + (-p[0] * R).toFixed(1) + " " + (-p[1] * HS * R * Math.cos(TH)).toFixed(1); }
    return d + "Z";
  }
  var SIL = ptsPath();
  function drawn(c) {                                          /* the drawn look: the same silhouette, shaded by hand */
    var k = CO[c] || CO.red, id = "srpg-" + c;
    return '<defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="' + k[1] + '"/><stop offset=".3" stop-color="' + k[0] + '"/><stop offset="1" stop-color="' + k[2] + '"/></linearGradient></defs>' +
      '<ellipse cx="3" cy="3" rx="' + (R * 1.05) + '" ry="' + (R * .45) + '" fill="#000" opacity=".4"/>' +
      '<path d="' + SIL + '" fill="url(#' + id + ')" stroke="' + k[2] + '" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<ellipse cx="0" cy="0" rx="' + (R * .86) + '" ry="' + (R * .86 * Math.sin(TH)) + '" fill="' + k[2] + '" opacity=".35"/>' +
      '<ellipse cx="-9" cy="-26" rx="3.4" ry="9" transform="rotate(25 -9 -26)" fill="#fff" opacity=".5"/>' +
      '<ellipse cx="-2.6" cy="-' + (2.3 * HS * R * Math.cos(TH)).toFixed(1) + '" rx="3" ry="1.8" fill="#fff" opacity=".55"/>';
  }
  function number(c, n) {
    var l = LIGHT[c], fill = l ? "#3a2400" : "#ffffff", edge = l ? "#fff4c8" : "#0b0d1c";
    return '<text class="sr-n" x="' + NUM.x + '" y="' + (NUM.y + NUM.fs * .36).toFixed(1) + '" text-anchor="middle" fill="' + fill + '" stroke="' + edge + '" stroke-width="' + (NUM.fs * .15).toFixed(1) + '" ' +
      'style="font:900 ' + NUM.fs + 'px/1 var(--font-ui,system-ui,sans-serif);paint-order:stroke;stroke-linejoin:round;pointer-events:none">' + n + '</text>';
  }
  function markup(c, n) {
    var ph = g.SorryPhoto ? g.SorryPhoto.pawn(c, PIC) : "";     /* the photograph (photo.js) or "" */
    return '<g class="sr-sc"><g class="' + (ph ? "ph-d" : "sr-dr") + '">' + drawn(c) + "</g>" + ph + number(c, n) + "</g>";
  }
  /* Start and Home (the CEO, 2026-12-27: "a little smaller so they all fit in the hole"): every pawn stands in its OWN hole of the tray (the holes are 24 apart), 1 2 behind, 3 4 in front. At .95 the base is 19 wide, the pawn 24 tall:
     no pawn covers another one or its number, and the whole pawn, knob and all, stays inside the circle (farthest point 28.8 from the middle; Home's inner radius 29, Start's 31.5). On the track the pawn is 1.4 times as large: its base 28 wide in a square 36 wide */
  var IN = .95, TRK = 1.4, SLOT = [[-12, -5.5], [12, -5.5], [-12, 17], [12, 17]];
  function slot(k) { return SLOT[k & 3]; }
  function sortZ(layer) {
    if (!layer) return; var els = [].slice.call(layer.children), key = function (e) { var m = /translate\(\s*([-\d.]+)(?:px)?[ ,]+([-\d.]+)/.exec(e.getAttribute("transform") || ""); return m ? +m[2] : 0; };
    var sorted = els.slice().sort(function (a, b) { return key(a) - key(b); }), same = true, i;
    for (i = 0; i < els.length; i++) if (els[i] !== sorted[i]) { same = false; break; }
    if (same) return; sorted.forEach(function (e) { layer.appendChild(e); });
  }
  var CSS = ".sr-sc{transition:transform .2s ease-out}" +
    ".peg.movable .sr-sc,.peg.is-pick .sr-sc{filter:drop-shadow(0 0 5px #fff3d1) drop-shadow(0 0 9px rgba(255,236,170,.9))}" +
    ".peg .ring{display:none}";
  function install() { var d = g.document; if (!d || d.getElementById("srp-css")) return; var s = d.createElement("style"); s.id = "srp-css"; s.textContent = CSS; (d.head || d.documentElement).appendChild(s); }
  g.SorryPawn = { markup: markup, slot: slot, IN: IN, TRK: TRK, sortZ: sortZ, PIC: PIC, R: R, install: install };
  install();
})(window);
