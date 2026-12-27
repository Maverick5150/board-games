/* SNAKES AND LADDERS: the photograph look (window.SnakesPhoto; ui/photo.js holds the shared part, ui/lit.js the lamp): lacquered wooden squares with the light of a window in them, ladders of varnished oak with
   brass ends, snakes with real scales and a soft shadow. There are twelve boards and a shuffled one, so the board cannot be one photograph: the page draws it once, dot by dot, under the same lamp as the
   photographs (the lacquer and the cloth behind the page are photographs of our own 3D scene). snakes/board.js calls dress() when it has built a board and fit() when its size changes; the numbers, the
   glow and the red rings stay the board's own drawing, on top. Used by the solo page and the Party TV. No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, LT = g.BGLit, d = g.document; if (!PH || !d || g.SnakesPhoto) return;
var u = function (n) { return PH.url("snakes", n); }, ven = null, job = 0, st = null, last = 0, tm = 0;
/* skin: body, dark edge, the diamonds, the belly (the board's own seven, a little deeper) */
var SKINS = [["#2f9e4f", "#0f3d1f", "#f2c43c", "#c9e8a0"], ["#c22a33", "#4f0a12", "#ffc94a", "#ffcfae"], ["#2d62cc", "#0d2160", "#8fdcff", "#cfe0ff"], ["#d9822a", "#4d2306", "#2c1206", "#ffdfa8"], ["#8443cf", "#2c1060", "#ffb9e6", "#e6d2ff"], ["#86c92a", "#28500a", "#17300a", "#ecffbe"], ["#1fa09c", "#073b3a", "#ffd35e", "#c8fff6"]];
/* half the width of a head x along it from the tip (34 = the width of the neck's body) */
var HEAD = [[0, 2.5], [2, 6.6], [5, 9.6], [10, 12.6], [17, 15.6], [25, 18.6], [31, 18.9], [37, 17.2], [44, 13.9], [52, 12.4], [62, 13], [80, 15.6]];
function headR(x) { for (var i = 1; i < HEAD.length; i++) if (x <= HEAD[i][0]) { var a = HEAD[i - 1], b = HEAD[i], t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); } return 1e3; }
function css() {
  if (d.getElementById("sn-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='snakes'] "; s.id = "sn-ph-css";
  s.textContent = [
    ".sn-lit{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}",
    H + ".sn-svghost{position:relative}" + H + ".is-lit .sn-svg{position:relative}",
    H + ".is-lit .sn-sq," + H + ".is-lit .sn-grid," + H + ".is-lit .sn-svg>rect," + H + ".is-lit .sn-svg>circle," + H + ".is-lit .sn-ladder>:not(.sn-glow)," + H + ".is-lit .sn-snake>:not(.sn-glow):not(.sn-warn){display:none}",
    H + ".is-lit .sn-num{paint-order:stroke;stroke:rgba(8,5,14,.92);stroke-width:5px;stroke-linejoin:round}",
    H + ".is-lit .sn-num.is-100{stroke:rgba(255,244,206,.85)}",
    H + ".sn-board{background:linear-gradient(145deg,#fff0c0,#c08c3e 22%,#7a4c16 45%,#e8c478 60%,#8a5a1e 82%,#d9b060);box-shadow:inset 0 0 0 1px rgba(255,240,200,.55),inset 0 0 3px 2px rgba(40,20,4,.6),0 .9rem 2.2rem rgba(0,0,0,.7)}",
    H + ".sn-tok .bg-token{background:url(" + PH.url("bingo", "ball-shine") + ") center/100% 100%,url(" + PH.url("bingo", "ball-shade") + ") center/100% 100%,var(--seat);background-blend-mode:screen,multiply;box-shadow:0 0 0 1.5px rgba(10,6,16,.85),0 .12rem .2rem rgba(0,0,0,.55),0 .35rem .7rem rgba(0,0,0,.5)}",
    H + ".sn-tok.is-turn .bg-token{box-shadow:0 0 0 2px #0b0a12,0 0 0 4px var(--seat),0 0 0 6px #fff3d1,0 .35rem .8rem rgba(0,0,0,.6)}",
    H + ".sn-tok.is-shared.is-turn .bg-token{box-shadow:0 0 0 1px #0b0a12,0 0 0 3px #fff3d1,0 .35rem .8rem rgba(0,0,0,.6)}"   // a shared square: a thin ring that never covers the neighbour
  ].join("\n"); d.head.appendChild(s);
}
function path(c, t) {
  c.beginPath(); if (t.kind === "rect") c.rect(t.x, t.y, t.w, t.h); else if (t.kind === "disc") c.arc(t.cx, t.cy, t.r, 0, 7); else { c.arc(500, 500, t.rO, t.a1, t.a2, true); c.arc(500, 500, t.rI, t.a2, t.a1, false); c.closePath(); }
}
function star(c, x, y, s) { var i, a, r; c.beginPath(); for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; r = (i % 2 ? 12.5 : 29) * s; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
/* the squares: colour, the photographed lacquer over them, the joints, the gold goal, the rings where a ladder starts and a snake waits */
function squares(c, k) {
  var gm = st.gm, P = g.Snakes.Board.PAL[st.bd] || g.Snakes.Board.PAL.vic, n, t, q; c.save(); c.scale(k, k); c.fillStyle = "#0b0812"; c.fillRect(0, 0, 1000, 1070);
  for (n in gm.T) { t = gm.T[n]; path(c, t); c.fillStyle = gm.top && +n >= gm.top ? "#a06a18" : t.odd ? P.b2 : P.a2; c.fill(); }
  var rl = c.createLinearGradient(0, 1000, 0, 1070); rl.addColorStop(0, "#3a2a5a"); rl.addColorStop(1, "#1c1430"); c.fillStyle = rl; c.fillRect(0, 1000, 1000, 70);
  if (ven) { c.globalCompositeOperation = "hard-light"; c.drawImage(ven, 0, 0, 1000, 1070); c.globalCompositeOperation = "source-over"; }
  c.lineJoin = "round"; for (n in gm.T) { path(c, gm.T[n]); c.save(); c.translate(1.5, 1.7); c.strokeStyle = "rgba(255,240,225,.15)"; c.lineWidth = 1.7; c.stroke(); c.restore(); } for (n in gm.T) { path(c, gm.T[n]); c.strokeStyle = "rgba(4,2,8,.78)"; c.lineWidth = 2.5; c.stroke(); }
  t = gm.T[gm.goal]; if (t) { var cx = t.kind === "rect" ? t.x + t.w / 2 : 500, cy = t.kind === "rect" ? t.y + t.h / 2 : 500, R = t.kind === "rect" ? t.w / 2 : t.r, s = R / 50; path(c, t); q = c.createRadialGradient(cx - R * .5, cy - R * .6, R * .05, cx, cy, R * 1.7); q.addColorStop(0, "#fff6d2"); q.addColorStop(.28, "#f0ca72"); q.addColorStop(.62, "#c08a34"); q.addColorStop(1, "#6d4210"); c.fillStyle = q; c.fill();
    c.save(); c.translate(1.6 * s, 1.8 * s); star(c, cx, cy, s); c.fillStyle = "rgba(255,248,214,.75)"; c.fill(); c.restore(); star(c, cx, cy, s); q = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); q.addColorStop(0, "#6d4210"); q.addColorStop(1, "#c8933c"); c.fillStyle = q; c.fill(); path(c, t); c.strokeStyle = "rgba(60,32,4,.7)"; c.lineWidth = 3; c.stroke(); }
  Object.keys(st.L).forEach(function (kk) { var a = +kk, up = +st.L[kk] > a, e = gm.T[a], m = .055; if (!e) return; c.beginPath(); if (e.kind === "rect") c.rect(e.x + e.w * m, e.y + e.h * m, e.w * (1 - 2 * m), e.h * (1 - 2 * m)); else { var p = gm.P[a]; c.arc(p.x, p.y, 38 * gm.k, 0, 7); }
    c.lineWidth = 4.4; c.strokeStyle = "rgba(6,3,10,.55)"; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = up ? "#e2b657" : "#e2564e"; c.stroke(); });
  c.strokeStyle = "rgba(231,202,144,.65)"; c.lineWidth = 2; if (gm.box || gm.kind === "rows") { var b = gm.box || { x: 0, y: 0, w: 1000, h: 1000 }; c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); } c.restore();
}
var OAK = null;
function wood(kind, s, t, i, c) {   /* oak: long grain, a darker vein now and then */
  if (!OAK) OAK = { a: LT.lin("#dcaa62"), b: LT.lin("#7d4819"), m: LT.lin("#e2a93f"), n: LT.lin("#5a3206") };
  var q = LT.noise(s * .045 + i * 37.3, t * 2.4 + i * 9.1) * .55 + LT.noise(s * .011 + i * 5.7, t * 6.5 + 3.3) * .45, f = LT.ss(.30, .78, q), a = OAK.a, b = OAK.b;
  c[0] = a[0] + (b[0] - a[0]) * f; c[1] = a[1] + (b[1] - a[1]) * f; c[2] = a[2] + (b[2] - a[2]) * f; c[5] = .55; c[3] = (LT.noise(s * .3, t * 9 + i) - .5) * .08;
}
function ladder(c, k, foot) {
  var gm = st.gm, b = gm.k, A = gm.P[foot], to = st.ladders[foot].top, B = gm.P[to], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, ext = 18 * b, hw = 16.5 * b, L = len + 2 * ext, nr = Math.max(3, Math.round(len / (40 * b))), gap = len / nr, i, r = [], ang = Math.atan2(uy, ux), at = { x: A.x - ux * ext, y: A.y - uy * ext }, sh = [[6 * b, 8.5 * b, 9 * b, .5], [1.6 * b, 2.4 * b, 3 * b, .6]], cap = 8 * b;
  if (gm.arrows) {   /* Leela: an arrow of brass */
    LT.beams(c, { k: k, at: at, ang: ang, len: L - 14 * b, beams: [{ y: 0, r: 5.6 * b }], shadow: sh, skin: function (kd, s, t, j, q) { LT.noise(0, 0); wood(kd, s, t, j, q); q[0] = OAK.m[0]; q[1] = OAK.m[1]; q[2] = OAK.m[2]; q[5] = 1.5; } });
    c.save(); c.scale(k, k); c.translate(at.x, at.y); c.rotate(ang); c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 8 * b * k; c.shadowOffsetX = 4 * b * k; c.shadowOffsetY = 6 * b * k; var gr = c.createLinearGradient(0, -20 * b, 0, 20 * b); gr.addColorStop(0, "#fff0b8"); gr.addColorStop(.5, "#dca648"); gr.addColorStop(1, "#7c4c12"); c.fillStyle = gr;
    c.beginPath(); c.moveTo(L + 4 * b, 0); c.lineTo(L - 34 * b, -20 * b); c.lineTo(L - 26 * b, 0); c.lineTo(L - 34 * b, 20 * b); c.closePath(); c.fill(); c.lineWidth = 4 * b; c.strokeStyle = gr; c.lineCap = "round"; for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo((i * 13 - 4) * b, -15 * b); c.lineTo((10 + i * 13) * b, 0); c.lineTo((i * 13 - 4) * b, 15 * b); c.stroke(); } c.restore(); return;
  }
  for (i = 1; i < nr; i++) r.push({ x: ext + i * gap, r: 4 * b, y0: -hw, y1: hw });
  LT.beams(c, { k: k, at: at, ang: ang, len: L, beams: [{ y: -hw, r: 6 * b }, { y: hw, r: 6 * b }], rungs: r, shadow: sh, skin: function (kd, s, t, j, q) {
    if (kd === "rung") { wood(kd, s * 3, t, j + 7, q); var e = LT.ss(hw - 5 * b, hw - 14 * b, Math.abs(s)) * .5 + .5; q[0] *= e; q[1] *= e; q[2] *= e; return; }
    wood(kd, s, t, j, q); var z = Math.min(s, L - s); if (z < cap) { var m = z > cap - 1.6 * b ? OAK.n : OAK.m; q[0] = m[0]; q[1] = m[1]; q[2] = m[2]; q[5] = 1.5; q[3] = 0; }
  } });
}
function snake(c, k, head, ks) {
  var S = st.snakes[head], P = S.pts, b = st.gm.k, sk = SKINS[(ks + 100) % SKINS.length].map(LT.lin), n = P.length, i, len = 0; for (i = 1; i < n; i++) len += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
  var w = Math.min(36, 22 + len * .02 / b) * b, hs = w / 34, a = P[0], z = P[1], l = Math.hypot(z.x - a.x, z.y - a.y) || 1, fx = (a.x - z.x) / l, fy = (a.y - z.y) / l, tip = 36 * hs, pts = [], rad = [], step = 4.5 * b, run = 0, x;
  function add(px, py, s) { var t = Math.max(0, Math.min(1, (s - tip) / len)), body = .5 * w * (.10 + .90 * Math.pow(1 - t, .55)) * Math.min(1, (1 - t) * 14 + .12); pts.push({ x: px, y: py }); rad.push(Math.min(body, headR(s / hs) * hs)); }
  for (x = tip; x > 0; x -= 4 * hs) add(a.x + fx * x, a.y + fy * x, tip - x);
  add(a.x, a.y, tip); var next = step; for (i = 1; i < n; i++) { var q = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); while (next <= run + q) { var t = (next - run) / q; add(P[i - 1].x + (P[i].x - P[i - 1].x) * t, P[i - 1].y + (P[i].y - P[i - 1].y) * t, tip + next); next += step; } run += q; }
  /* the tongue, under the head */
  var nx = -fy, ny = fx, tx = a.x + fx * tip, ty = a.y + fy * tip; c.save(); c.scale(k, k); c.lineCap = c.lineJoin = "round"; c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 5 * b * k; c.shadowOffsetX = 3 * b * k; c.shadowOffsetY = 4.5 * b * k; c.strokeStyle = "#d4152f"; c.lineWidth = 2.7 * hs; c.beginPath(); c.moveTo(tx - fx * 3 * hs, ty - fy * 3 * hs); c.quadraticCurveTo(tx + (fx * 8 + nx * 3) * hs, ty + (fy * 8 + ny * 3) * hs, tx + fx * 16 * hs, ty + fy * 16 * hs); c.stroke(); c.lineWidth = 1.9 * hs; c.beginPath(); c.moveTo(tx + (fx * 25 + nx * 7) * hs, ty + (fy * 25 + ny * 7) * hs); c.quadraticCurveTo(tx + (fx * 19 + nx) * hs, ty + (fy * 19 + ny) * hs, tx + fx * 16 * hs, ty + fy * 16 * hs); c.quadraticCurveTo(tx + (fx * 20 - nx) * hs, ty + (fy * 20 - ny) * hs, tx + (fx * 25 - nx * 6) * hs, ty + (fy * 25 - ny * 6) * hs); c.stroke(); c.restore();
  var sc = 5.6 * hs, sa = .37, per = 50 * hs, neck = 56 * hs;
  LT.tube(c, { pts: pts, rad: rad, k: k, shadow: [[9 * b, 12.5 * b, 15 * b, .5], [2.4 * b, 3.6 * b, 5 * b, .6]], skin: function (s, an, o) {
    var p = s / sc, q = an / sa, m = (p + q) * .5, v = (p - q) * .5, mi = Math.floor(m), vi = Math.floor(v), fm = m - mi - .5, fv = v - vi - .5, ms = (mi + vi + 1) * sc, ma = Math.abs((mi - vi) * sa), A, h = s / hs, e, f, gl = 1;
    if (h < 46) {   /* the head: smooth shields, a dark stripe through the eye, a spear on the crown */
      A = Math.abs(an); e = h > 14 && h < 44 && A < .46 * (1 - Math.abs(h - 27) / 17) ? sk[2] : A > .62 && A < .92 && h > 8 ? sk[1] : A > 1.2 ? sk[3] : sk[0]; f = Math.min(1, h / 40); o[3] = (fm - fv) * .30 * f; o[4] = (fm + fv) * .30 * f; f = Math.max(Math.abs(fm), Math.abs(fv)) > .43 ? 1 - .45 * f : 1; gl = .95;
    } else {
      var y = Math.abs(((ms - neck) / per % 1 + 1) % 1 - .5) * 2, di = (1 - y) / .80 + ma / .98; e = di < .60 ? sk[2] : di < .96 ? sk[1] : ma > 1.12 ? sk[3] : sk[0]; f = Math.max(Math.abs(fm), Math.abs(fv)); f = f > .40 ? .42 : 1.06 - f * .3; f *= .86 + .28 * LT.hash(mi & 63, vi & 63); o[3] = (fm - fv) * .62; o[4] = (fm + fv) * .62; gl = .8;
    }
    o[0] = e[0] * f; o[1] = e[1] * f; o[2] = e[2] * f; o[5] = gl;
  } });
  /* eyes and nostrils */
  [1, -1].forEach(function (e) {
    var ex = (tx - fx * 17 * hs + nx * e * 10.4 * hs) * k, ey = (ty - fy * 17 * hs + ny * e * 10.4 * hs) * k, r = 4.7 * hs * k; LT.ball(c, ex, ey, r * 1.26, [sk[1][0] * .5, sk[1][1] * .5, sk[1][2] * .5], .4); LT.ball(c, ex, ey, r, "#f6b21c", 1.1);
    c.save(); c.translate(ex, ey); c.rotate(Math.atan2(fy, fx)); c.fillStyle = "#0a0508"; c.beginPath(); c.ellipse(0, 0, r * .84, r * .30, 0, 0, 7); c.fill(); c.restore(); c.fillStyle = "rgba(255,255,255,.95)"; c.beginPath(); c.arc(ex - r * .34, ey - r * .40, Math.max(.6, r * .24), 0, 7); c.fill();
    c.fillStyle = "rgba(10,4,6,.8)"; c.beginPath(); c.arc((tx - fx * 4.4 * hs + nx * e * 3.4 * hs) * k, (ty - fy * 4.4 * hs + ny * e * 3.4 * hs) * k, 1.15 * hs * k, 0, 7); c.fill();
  });
}
/* draw the whole board, one piece after the other so that the page never stands still */
function draw() {
  if (!st || !st.host || !PH.on() || !LT) return; css(); var host = st.host, w = host.getBoundingClientRect().width || 0, k = Math.max(.7, Math.min(1.5, (w || 700) * Math.min(3, g.devicePixelRatio || 1) / 1000)), my = ++job, cv = d.createElement("canvas"), c, L = st.L, now = st, todo = [];
  last = k; cv.className = "sn-lit"; cv.width = Math.round(1000 * k); cv.height = Math.round(1070 * k); cv.setAttribute("aria-hidden", "true"); c = cv.getContext("2d"); if (!c) return;
  todo.push(function () { squares(c, k); });
  Object.keys(L).forEach(function (kk) { if (+L[kk] > +kk && now.ladders[kk]) todo.push(function () { ladder(c, k, +kk); }); });
  Object.keys(L).sort(function (x, y) { return (+L[y] - +y) - (+L[x] - +x); }).filter(function (kk) { return +L[kk] < +kk; }).forEach(function (kk, i) { todo.push(function () { snake(c, k, +kk, i); }); });
  (function next() {
    if (my !== job || now.host !== host) return; var t0 = Date.now(); try { while (todo.length && Date.now() - t0 < 24) todo.shift()(); } catch (e) { if (g.console) g.console.warn("snakes photo", e); return; }
    if (todo.length) { setTimeout(next, 0); return; }
    var old = host.querySelector(".sn-lit"); host.insertBefore(cv, host.firstChild); if (old) old.remove(); host.classList.add("is-lit"); A.ms = Date.now() - A.t0;
  })(); A.t0 = Date.now();
}
var A = {
  on: function () { return PH.on(); },
  page: function (view) { if (!PH.on()) return; css(); PH.page("snakes", view, { shade: .25 }); PH.dice(); PH.preload([PH.url("bingo", "ball-shade"), PH.url("bingo", "ball-shine")]); if (!ven) { var i = new Image(); i.onload = function () { ven = i; if (st) draw(); }; i.src = u("lacquer"); } },
  dress: function (state) { st = { host: state.host, L: state.L, bd: state.bd, gm: state.gm, snakes: state.snakes, ladders: state.ladders }; last = 0; if (!PH.on()) return; draw(); },
  fit: function (unitPx) { if (!st || !unitPx || !PH.on()) return; var k = Math.max(.7, Math.min(1.5, unitPx * Math.min(3, g.devicePixelRatio || 1))); if (last && Math.abs(k / last - 1) < .10) return; clearTimeout(tm); tm = setTimeout(draw, last ? 160 : 0); }
};
g.SnakesPhoto = A;
})(window);
