/* PICTURES THE PAGE LIGHTS ITSELF (window.BGLit), for the photograph look (ui/photo.js) of boards that are never the same twice: a shuffled Snakes and Ladders board cannot be photographed beforehand.
   Round things lying on a table (a snake, a ladder's rail) are drawn dot by dot under the same lamp as the photographs: a large softbox at the top left, a strip on the right. Plain canvas 2D, once per board.
     BGLit.tube(ctx, o)     a round thing along a line. o: pts [{x,y}] (units), rad [half width per point], k (dots per unit), skin(s, a, c): the colour at s units along and angle a round it
                            c = [r, g, b (linear 0..1), tilt across, tilt along, gloss]; shadow [[dx, dy, blur, dark] ...] in units
     BGLit.beams(ctx, o)    straight round beams in one piece (a ladder), drawn flat and laid down at an angle: o: at {x,y}, ang, len, beams [{y, r, x0, x1}] along, rungs [{x, r, y0, y1}] across, skin(kind, s, t, i, c)
     BGLit.lin("#rrggbb")   a colour as linear light;  BGLit.noise(x, y) 0..1, smooth
     BGLit.ball(ctx, x, y, r, "#colour", gloss)   a small ball */
(function (g) {
"use strict";
var d = g.document; if (!d || g.BGLit) return;
var N = 128, DIF = null, SPC = null, LIN = null, OUT = null, OM = 512, TAB = null, tmp = null, Q = null, I = null, T = null;
function v3(x, y, z) { var l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function ss(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
function lamp(x, y, z, w, h, e) { var c = v3(x, y, z), u = cross(c, [0, 1, 0]), l = Math.sqrt(dot(u, u)); u = [u[0] / l, u[1] / l, u[2] / l]; return { c: c, u: u, v: cross(u, c), w: w, h: h, e: e }; }
function see(L, r) { var z = dot(r, L.c); if (z < .05) return 0; return ss(L.w + .05, L.w - .05, Math.abs(dot(r, L.u) / z)) * ss(L.h + .05, L.h - .05, Math.abs(dot(r, L.v) / z)); }
/* what the lamp does to every direction a surface can face (x right, y down, z to the eye): the light on it and the shine */
function make() {
  if (DIF) return; var K = lamp(-.46, -.62, .66, .34, .24, 15), F = lamp(.82, .10, .56, .10, .46, 3.4), i, j; DIF = new Float32Array(N * N); SPC = new Float32Array(N * N);
  for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
    var x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, q = x * x + y * y; if (q > .997) { var s = Math.sqrt(.997 / q); x *= s; y *= s; q = .997; }
    var z = Math.sqrt(1 - q), n = [x, y, z], k = dot(n, K.c), r = [2 * z * x, 2 * z * y, 2 * z * z - 1], fr = .042 + .958 * Math.pow(1 - z, 5);
    DIF[j * N + i] = .085 + 1.06 * Math.max(0, (k + .10) / 1.10) + .16 * Math.max(0, dot(n, F.c)) + .05 * (1 - y) * z;
    SPC[j * N + i] = Math.min(3.9, fr * (K.e * see(K, r) + F.e * see(F, r) + .34 * ss(-.12, .7, r[2]) * (.7 - .5 * r[1])));
  }
  LIN = new Float32Array(256); for (i = 0; i < 256; i++) LIN[i] = Math.pow(i / 255, 2.2);
  OUT = new Uint8ClampedArray(4 * OM + 1); for (i = 0; i <= 4 * OM; i++) OUT[i] = 255 * Math.pow(1 - Math.exp(-i / OM * 1.32), 1 / 2.2);
  TAB = new Float32Array(1024); var h = 1234567; for (i = 0; i < 1024; i++) { h = Math.imul(h ^ (h >>> 15), 2246822519) + 40503 | 0; TAB[i] = ((h >>> 8) & 65535) / 65535; }
}
function lin(hex) { make(); hex = String(hex).replace("#", ""); return [LIN[parseInt(hex.slice(0, 2), 16)], LIN[parseInt(hex.slice(2, 4), 16)], LIN[parseInt(hex.slice(4, 6), 16)]]; }
function hash2(a, b) { return TAB[(a * 57 + b * 131 + ((a * b) & 7) * 17) & 1023]; }
function noise(x, y) { var a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); var p = hash2(a, b), q = hash2(a + 1, b), r = hash2(a, b + 1), s = hash2(a + 1, b + 1); return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; }
function sheet(w, h) { if (!tmp) tmp = d.createElement("canvas"); tmp.width = w; tmp.height = h; return tmp.getContext("2d"); }
/* lay the piece in tmp down on ctx with its shadows: [dx, dy, blur, dark] in dots */
function lay(ctx, x, y, ang, sh) {
  ctx.save(); (sh || []).forEach(function (q) { ctx.save(); ctx.shadowColor = "rgba(0,0,0," + q[3] + ")"; ctx.shadowBlur = q[2]; ctx.shadowOffsetX = q[0]; ctx.shadowOffsetY = q[1]; ctx.translate(x, y); if (ang) ctx.rotate(ang); ctx.drawImage(tmp, 0, 0); ctx.restore(); });
  ctx.translate(x, y); if (ang) ctx.rotate(ang); ctx.drawImage(tmp, 0, 0); ctx.restore();
}
function tube(ctx, o) {
  make(); var P = o.pts, n = P.length, k = o.k, X = [], Y = [], R = [], S = [], TX = [], TY = [], W = ctx.canvas.width, H = ctx.canvas.height, i, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, px, py, at;
  for (i = 0; i < n; i++) { X[i] = P[i].x * k; Y[i] = P[i].y * k; R[i] = Math.max(.35, o.rad[i] * k); S[i] = i ? S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) : 0; x0 = Math.min(x0, X[i] - R[i]); x1 = Math.max(x1, X[i] + R[i]); y0 = Math.min(y0, Y[i] - R[i]); y1 = Math.max(y1, Y[i] + R[i]); }
  for (i = 0; i < n; i++) { var a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), l = Math.hypot(X[b] - X[a], Y[b] - Y[a]) || 1; TX[i] = (X[b] - X[a]) / l; TY[i] = (Y[b] - Y[a]) / l; }
  x0 = Math.max(0, Math.floor(x0 - 2)); y0 = Math.max(0, Math.floor(y0 - 2)); x1 = Math.min(W, Math.ceil(x1 + 2)); y1 = Math.min(H, Math.ceil(y1 + 2)); var w = x1 - x0, h = y1 - y0, m = w * h; if (w < 1 || h < 1) return;
  if (!Q || Q.length < m) { Q = new Float32Array(m); I = new Int16Array(m); T = new Float32Array(m); } Q.fill(9, 0, m);
  for (i = 0; i < n - 1; i++) {   /* the nearest piece of the line, for every dot near it */
    var lx = X[i + 1] - X[i], ly = Y[i + 1] - Y[i], l2 = lx * lx + ly * ly || 1e-6, rm = Math.max(R[i], R[i + 1]) + 1.5, r0 = R[i], dr = R[i + 1] - R[i];
    var bx0 = Math.max(0, Math.floor(Math.min(X[i], X[i + 1]) - rm) - x0), bx1 = Math.min(w, Math.ceil(Math.max(X[i], X[i + 1]) + rm) - x0), by0 = Math.max(0, Math.floor(Math.min(Y[i], Y[i + 1]) - rm) - y0), by1 = Math.min(h, Math.ceil(Math.max(Y[i], Y[i + 1]) + rm) - y0);
    for (py = by0; py < by1; py++) for (px = bx0; px < bx1; px++) {
      var dx = px + x0 + .5 - X[i], dy = py + y0 + .5 - Y[i], t = (dx * lx + dy * ly) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; var ex = dx - t * lx, ey = dy - t * ly, r = r0 + dr * t, v = (ex * ex + ey * ey) / (r * r); at = py * w + px;
      if (v < Q[at]) { Q[at] = v; I[at] = i; T[at] = t; }
    }
  }
  var c2 = sheet(w, h), im = c2.createImageData(w, h), D = im.data, c = [0, 0, 0, 0, 0, 1];
  for (at = 0; at < m; at++) {
    var vv = Q[at]; if (vv >= 9) continue; i = I[at]; t = T[at]; r = R[i] + (R[i + 1] - R[i]) * t; var uu = Math.sqrt(vv), cov = (1 - uu) * r + .5; if (cov <= 0) continue; if (cov > 1) cov = 1;
    px = at % w; py = (at - px) / w; var tx = TX[i] + (TX[i + 1] - TX[i]) * t, ty = TY[i] + (TY[i + 1] - TY[i]) * t, sd = (px + x0 + .5 - X[i]) * -ty + (py + y0 + .5 - Y[i]) * tx >= 0 ? 1 : -1; if (uu > .992) uu = .992; uu *= sd;
    var sl = (R[i + 1] - R[i]) / (Math.hypot(X[i + 1] - X[i], Y[i + 1] - Y[i]) || 1); sl = sl > 1.3 ? 1.3 : sl < -1.3 ? -1.3 : sl;
    c[3] = c[4] = 0; c[5] = 1; o.skin(S[i] + (S[i + 1] - S[i]) * t, Math.asin(uu), c, r / k);
    var nz = Math.sqrt(1 - uu * uu), ac = uu + nz * c[3], al = -sl * nz + c[4], z2 = nz - uu * c[3]; if (z2 < .02) z2 = .02; var ln = 1 / Math.sqrt(ac * ac + al * al + z2 * z2); ac *= ln; al *= ln;
    var nx = -ty * ac + tx * al, ny = tx * ac + ty * al, li = ((ny * .5 + .5) * (N - .01) | 0) * N + ((nx * .5 + .5) * (N - .01) | 0), ao = nz * 1.7; ao = .30 + .70 * (ao > 1 ? 1 : ao); var di = DIF[li] * ao, sp = SPC[li] * c[5] * ao, q4 = at * 4;
    D[q4] = OUT[Math.min(3.99, c[0] * di + sp) * OM | 0]; D[q4 + 1] = OUT[Math.min(3.99, c[1] * di + sp) * OM | 0]; D[q4 + 2] = OUT[Math.min(3.99, c[2] * di + sp) * OM | 0]; D[q4 + 3] = cov * 255;
  }
  c2.putImageData(im, 0, 0); lay(ctx, x0, y0, 0, (o.shadow || []).map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, q[3]]; }));
}
function beams(ctx, o) {
  make(); var k = o.k, pad = 2, ca = Math.cos(o.ang), sa = Math.sin(o.ang), w = Math.ceil(o.len * k) + 2 * pad, lo = 1e9, hi = -1e9; o.beams.forEach(function (b) { lo = Math.min(lo, b.y - b.r); hi = Math.max(hi, b.y + b.r); }); (o.rungs || []).forEach(function (b) { lo = Math.min(lo, b.y0); hi = Math.max(hi, b.y1); });
  var h = Math.ceil((hi - lo) * k) + 2 * pad, c2 = sheet(w, h), im = c2.createImageData(w, h), D = im.data, c = [0, 0, 0, 0, 0, 1], px, py;
  function dab(at, ac, al, cov) {   /* ac: how far round (across the beams), al: along them */
    var z = Math.sqrt(Math.max(.02, 1 - ac * ac - al * al)), nx = ca * al - sa * ac, ny = sa * al + ca * ac, li = ((ny * .5 + .5) * (N - .01) | 0) * N + ((nx * .5 + .5) * (N - .01) | 0), ao = z * 1.6; ao = .34 + .66 * (ao > 1 ? 1 : ao); var di = DIF[li] * ao, sp = SPC[li] * c[5] * ao, q = at * 4, was = D[q + 3] / 255, e; if (cov > 1) cov = 1;
    for (e = 0; e < 3; e++) { var v = OUT[Math.min(3.99, c[e] * di + sp) * OM | 0]; D[q + e] = was ? D[q + e] * (1 - cov) + v * cov : v; } D[q + 3] = 255 * (was + cov * (1 - was));
  }
  (o.rungs || []).forEach(function (b, i) {
    var a0 = Math.max(0, Math.floor((b.x - b.r) * k + pad) - 1), a1 = Math.min(w, Math.ceil((b.x + b.r) * k + pad) + 1), b0 = Math.floor((b.y0 - lo) * k + pad), b1 = Math.ceil((b.y1 - lo) * k + pad);
    for (py = b0; py < b1; py++) for (px = a0; px < a1; px++) { var u = ((px + .5 - pad) / k - b.x) / b.r, cov = (1 - Math.abs(u)) * b.r * k + .5; if (cov <= 0) continue; u = u > .99 ? .99 : u < -.99 ? -.99 : u; c[3] = c[4] = 0; c[5] = 1; o.skin("rung", (py + .5 - pad) / k + lo, u, i, c); dab(py * w + px, c[3], u, cov); }
  });
  o.beams.forEach(function (b, i) {
    var x0 = b.x0 || 0, x1 = b.x1 == null ? o.len : b.x1, b0 = Math.max(0, Math.floor((b.y - b.r - lo) * k + pad) - 1), b1 = Math.min(h, Math.ceil((b.y + b.r - lo) * k + pad) + 1);
    for (py = b0; py < b1; py++) { var yy = ((py + .5 - pad) / k + lo - b.y) / b.r;
      for (px = 0; px < w; px++) { var s = (px + .5 - pad) / k, e = s < x0 + b.r ? (x0 + b.r - s) / b.r : s > x1 - b.r ? (s - x1 + b.r) / b.r : 0, rr = Math.sqrt(yy * yy + e * e), cov = (1 - rr) * b.r * k + .5; if (cov <= 0) continue; var f = rr > .99 ? .99 / rr : 1; c[3] = c[4] = 0; c[5] = 1; o.skin("beam", s, yy * f, i, c); dab(py * w + px, yy * f + c[3], (s < x0 + b.r ? -e : e) * f + c[4], cov); } }
  });
  c2.putImageData(im, 0, 0); var ox = -pad, oy = lo * k - pad; lay(ctx, o.at.x * k + ca * ox - sa * oy, o.at.y * k + sa * ox + ca * oy, o.ang, (o.shadow || []).map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, q[3]]; }));
}
function ball(ctx, x, y, r, col, gloss) {
  make(); var c = typeof col === "string" ? lin(col) : col, w = Math.ceil(r * 2) + 3, c2 = sheet(w, w), im = c2.createImageData(w, w), D = im.data, x0 = Math.floor(x - r - 1), y0 = Math.floor(y - r - 1), px, py;
  for (py = 0; py < w; py++) for (px = 0; px < w; px++) { var nx = (px + .5 + x0 - x) / r, ny = (py + .5 + y0 - y) / r, q = Math.sqrt(nx * nx + ny * ny), cov = (1 - q) * r + .5; if (cov <= 0) continue; if (q > .99) { nx *= .99 / q; ny *= .99 / q; } var li = ((ny * .5 + .5) * (N - .01) | 0) * N + ((nx * .5 + .5) * (N - .01) | 0), di = DIF[li], sp = SPC[li] * (gloss == null ? 1 : gloss), a = (py * w + px) * 4; D[a] = OUT[Math.min(3.99, c[0] * di + sp) * OM | 0]; D[a + 1] = OUT[Math.min(3.99, c[1] * di + sp) * OM | 0]; D[a + 2] = OUT[Math.min(3.99, c[2] * di + sp) * OM | 0]; D[a + 3] = Math.min(1, cov) * 255; }
  c2.putImageData(im, 0, 0); ctx.drawImage(tmp, x0, y0);
}
g.BGLit = { tube: tube, beams: beams, ball: ball, lin: lin, noise: function (x, y) { make(); return noise(x, y); }, hash: function (a, b) { make(); return hash2(a, b); }, ss: ss };
})(window);
