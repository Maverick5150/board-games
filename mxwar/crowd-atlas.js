/* Motocross War: the crowd atlas (people along the track). 16 photographed people, 2 poses (0 watching, 1 arms up cheering), 5 views (0 front, 1..3 = 45/90/135 degrees, 4 back).
   Views face the camera at 0; the game mirrors the sprite for the other side. Cell: 1.10 m wide, 2.20 m high, feet on the bottom edge, straight alpha, camera 4 degrees above the horizon.
   Atlas: 20 columns x 8 rows. Person p, pose q, view v is at column (p % 2) * 10 + q * 5 + v, row floor(p / 2). lo: 64 x 128 cells, hi: 128 x 256 cells. */
(function (root) {
  "use strict";
  var A = {
    lo: { src: "art/crowd-lo.webp", w: 1280, h: 1024 },
    hi: { src: "art/crowd-hi.webp", w: 2560, h: 2048 },
    cols: 20, rows: 8, cellW: 1.10, cellH: 2.20,
    /* h: the person's height in metres, kind: man / woman / child; sit: 0 standing, 1 sits (cooler or chair), child: 0 / 1 */
    people: [
      { sit: 0, child: 0, h: 1.82, kind: "man" }, { sit: 0, child: 0, h: 1.68, kind: "woman" },
      { sit: 0, child: 0, h: 1.76, kind: "man" }, { sit: 0, child: 0, h: 1.62, kind: "woman" },
      { sit: 0, child: 0, h: 1.90, kind: "man" }, { sit: 0, child: 0, h: 1.70, kind: "woman" },
      { sit: 0, child: 0, h: 1.72, kind: "man" }, { sit: 0, child: 0, h: 1.75, kind: "woman" },
      { sit: 1, child: 0, h: 1.68, kind: "man" }, { sit: 1, child: 0, h: 1.65, kind: "woman" },
      { sit: 0, child: 0, h: 1.85, kind: "man" }, { sit: 0, child: 0, h: 1.58, kind: "woman" },
      { sit: 0, child: 0, h: 1.78, kind: "man" }, { sit: 0, child: 0, h: 1.80, kind: "man" },
      { sit: 0, child: 1, h: 1.25, kind: "child" }, { sit: 0, child: 1, h: 1.15, kind: "child" }
    ],
    cell: function (p, q, v) { return [(p % 2) * 10 + q * 5 + v, Math.floor(p / 2)]; }
  };
  root.MXWar = root.MXWar || {}; root.MXWar.CrowdAtlas = A;
  if (typeof module !== "undefined" && module.exports) module.exports = A;
})(typeof window !== "undefined" ? window : globalThis);
