/* CHECKERS: the board module of the solo page (window.CheckersPage: Pure + Board). No rules live here: the rules are engine.js, the computers brain.js, the page
   controller game.js. This file holds
   - Pure: the helpers ported from the Party game (firestick/games/checkers.js and checkers-phone.js; checked there against the engine by a node test): cellOf / sqAtCell
     (where a square is drawn, upright or turned 180 degrees), the INPUT STATE MACHINE (tap / undo / cancel / complete over the engine's legal moves and E.nextSquares), jumped
     (the pieces a path would take), countsOf, applyStep + stepsFor (the engine's events of one move as steps to replay: lift, hop, capture, king, win, draw, over), pieceSVG;
   - Board.create(frame, fx): the W x W board (8, 10 or 12: English / Russian / Brazilian, International, Canadian), built once per orientation and size: W*W squares in a CSS grid (the dark ones
     carry data-sq, the engine's square 0..N-1, N = W*W/2, whose standard number is sq + 1; --n is W and --cw one square as a percentage of the board, so one stylesheet draws every size), a layer of absolutely placed pieces moved by WAAPI transforms (one hop per leg of a path, a captured piece vanishes as the leg that took it lands, a crowned man
     gets a flourish), the file / rank letters and (a setting) the standard numbers inside the squares, and the marks the page puts on squares (the CSS is in index.html, ck- prefix).
   BIG BOARDS ON A PHONE: when a square is under 40 px (10 x 10 and 12 x 12 on a phone) a touch is given to the NEAREST square the page says can be picked (onTargets) inside 44 px of the finger,
   so a 30 px square is as easy to hit as a 44 px one; a mouse still hits exactly the square under the pointer.
   fx = { sp(ms), calm(), sfx(name) } from the page. */
(function (g) {
"use strict";
var CK = g.Checkers, E = CK && CK.Engine;
var Page = g.CheckersPage = g.CheckersPage || {};
if (!E) return;

/* ================= pure helpers (no DOM) ================= */
var GEO = E.geometry({ version: "english" }), W8 = GEO.W, NSQ = GEO.N, LET = "abcdefghijkl", AT = [];
(function () { var i; for (i = 0; i < W8 * W8; i++) AT[i] = -1; for (i = 0; i < NSQ; i++) AT[GEO.y[i] * W8 + GEO.x[i]] = i; })();
function wOf(b) { return Math.round(Math.sqrt(b.length * 2)); }   // N = W * W / 2 squares in the flat board: 32 -> 8, 50 -> 10, 72 -> 12
function colOf(p) { return (p - 1) & 1; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function samePath(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
function startsWith(p, pre) { if (p.length < pre.length) return false; for (var i = 0; i < pre.length; i++) if (p[i] !== pre[i]) return false; return true; }
/* where square sq is drawn: rot 0 = Light at the bottom, rot 1 = turned 180 degrees (a Dark person at the bottom) */
function cellOf(sq, rot, W) { W = W || 8; var g = E.geoFor(W), c = g.X[sq], r = g.Y[sq]; return rot ? { c: W - 1 - c, r: r } : { c: c, r: W - 1 - r }; }
function sqAtCell(c, r, rot, W) { W = W || 8; var g = E.geoFor(W), x = rot ? W - 1 - c : c, y = rot ? r : W - 1 - r; return (x + y) % 2 === 0 ? g.at[y * W + x] : -1; }
function sqName(sq, W) { return E.sqName(W || 8, sq); }
function countsOf(b) {   // [{men, kings, n} for Light, the same for Dark]
  var r = [{ men: 0, kings: 0, n: 0 }, { men: 0, kings: 0, n: 0 }], i, p;
  for (i = 0; i < b.length; i++) { p = b[i]; if (p) { var c = colOf(p); if (p >= 3) r[c].kings++; else r[c].men++; r[c].n++; } }
  return r;
}
/* ---- the input state machine: S = {path, hist}; hist = the length of the path before each tap (Undo step goes back through it). L = the engine's legal moves. ---- */
function fresh() { return { path: [], hist: [] }; }
function undo(S) { if (!S.path.length) return S; var h = S.hist[S.hist.length - 1] || 0; return { path: S.path.slice(0, h), hist: S.hist.slice(0, -1) }; }
function cancel() { return fresh(); }
function tap(L, S, sq) {
  var P = S.path, mv = E.movable(L);
  if (!P.length) { if (mv.indexOf(sq) >= 0) return { S: { path: [sq], hist: [0] }, did: "select" }; return { S: S, did: "none" }; }
  var nx = E.nextSquares(L, P);
  if (nx.next.indexOf(sq) >= 0) {
    var path = P.concat([sq]), hist = S.hist.concat([P.length]), guard = 0, n2;
    while (guard++ < 60) { n2 = E.nextSquares(L, path); if (!n2.done && n2.next.length === 1) path = path.concat(n2.next); else break; }   // a forced leg: only one way on
    return { S: { path: path, hist: hist }, did: path.length > P.length + 1 ? "forced" : "extend" };
  }
  if (sq === P[P.length - 1]) return { S: undo(S), did: "back" };
  if (mv.indexOf(sq) >= 0) return { S: { path: [sq], hist: [0] }, did: "switch" };
  return { S: S, did: "none" };
}
function complete(L, S) { return S.path.length >= 2 && E.nextSquares(L, S.path).done; }
/* the squares of the enemy pieces a path jumps over (from the board b before the move, for the piece on path[0]) */
function jumped(b, path) {
  var W = wOf(b), g = E.geoFor(W), X = g.X, Y = g.Y, at = g.at, out = [], p0 = b[path[0]], me = colOf(p0), i, a, z, dx, dy, x, y, t;
  for (i = 0; i + 1 < path.length; i++) {
    a = path[i]; z = path[i + 1]; dx = X[z] > X[a] ? 1 : -1; dy = Y[z] > Y[a] ? 1 : -1; x = X[a] + dx; y = Y[a] + dy;
    while (!(x === X[z] && y === Y[z])) { t = at[y * W + x]; if (t >= 0 && b[t] && colOf(b[t]) !== me && out.indexOf(t) < 0) out.push(t); x += dx; y += dy; }
  }
  return out;
}
/* ---- one step changes the displayed board; stepsFor() turns the engine's events of one move into steps, applyStep() plays one step on a board ---- */
function applyStep(Wb, st) {
  switch (st.k) {
    case "hop": Wb[st.to] = Wb[st.from]; Wb[st.from] = 0; break;
    case "capture": Wb[st.sq] = 0; break;
    case "king": if (Wb[st.sq] > 0 && Wb[st.sq] < 3) Wb[st.sq] += 2; break;
  }
  return Wb;
}
function stepsFor(board, ev) {
  var Wb = board.slice(), out = [], mv = null, caps = [], king = null;
  function push(st) { out.push(st); applyStep(Wb, st); }
  ev.forEach(function (e) { if (e.e === "move") mv = e; else if (e.e === "capture") caps.push(e); else if (e.e === "king") king = e; });
  if (mv) {
    var p = mv.path, h;
    out.push({ k: "lift", sq: p[0], piece: Wb[p[0]], s: mv.s, legs: p.length - 1, n: mv.n });
    for (h = 0; h < p.length - 1; h++) {
      push({ k: "hop", from: p[h], to: p[h + 1], hop: h, piece: Wb[p[h]], s: mv.s, last: h === p.length - 2, legs: p.length - 1 });
      caps.forEach(function (c) { if (c.hop === h) push({ k: "capture", sq: c.sq, piece: c.piece, hop: h, s: c.s }); });
      if (king && king.hop === h) push({ k: "king", sq: king.sq, hop: h, s: king.s });
    }
  }
  ev.forEach(function (e) {
    if (e.e === "win") push({ k: "win", s: e.s, why: e.why });
    else if (e.e === "draw") push({ k: "draw", why: e.why });
    else if (e.e === "over") push({ k: "over", winner: e.winner, why: e.why });
  });
  return out;
}
var WHYTXT = {
  captured: "Every piece was captured.", blocked: "The other player could not move.", repeat: "The same position came up three times.",
  moves40: "40 moves each with no man advanced and no piece taken.", kings: "15 moves each with only kings moving.", lone: "A lone king was not caught in 15 moves.",
  road: "A lone king on the main road was not caught in 5 moves.", balance: "The pieces have not changed for too long.", cap: "The move limit was reached.", stuck: "A blocked player draws (house rule)."
};
var WHYSHORT = { captured: "captured every piece", blocked: "left no move", repeat: "same position three times", moves40: "40 quiet moves each", kings: "15 king moves each", lone: "the lone king escaped", road: "the lone king held the main road", balance: "nothing changed", cap: "the move limit", stuck: "blocked" };
/* International and Canadian (fam 3): the draw reasons are the engine's own words (E.drawText), so the page, the log and the Party TV say the same, "25 moves each of kings only" included */
var FMJD = { repeat: 1, kings: 1, lone16: 1, lone5: 1 };
function whyLong(why, fam) {
  if (fam === 3 && FMJD[why]) { var t = E.drawText(why, 3); return t.charAt(0).toUpperCase() + t.slice(1) + "."; }
  return WHYTXT[why] || "";
}
function whyShort(why, fam) {
  if (fam === 3 && FMJD[why]) return E.drawText(why, 3);
  return WHYSHORT[why] || "";
}
/* a piece as a small SVG: a king has a crown mark AND a double rim, so a king never relies on colour alone */
function pieceSVG(code) {
  var k = code >= 3;
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="46"/>' + (k ? '<circle class="rim2" cx="50" cy="50" r="46" fill="none"/>' : "") + '<circle class="top" cx="50" cy="50" r="38"/><circle class="inr" cx="50" cy="50" r="29" fill="none"/>' +
    '<ellipse class="hi" cx="40" cy="36" rx="14" ry="8"/>' + (k ? '<path class="crown" d="M28 66 25 36 40 49 50 30 60 49 75 36 72 66Z"/><rect class="crown" x="28" y="68" width="44" height="7" rx="2"/>' : "") + "</svg>";
}
Page.Pure = { GEO: GEO, W: W8, LET: LET, AT: AT, wOf: wOf, whyLong: whyLong, whyShort: whyShort, colOf: colOf, plural: plural, samePath: samePath, startsWith: startsWith, cellOf: cellOf, sqAtCell: sqAtCell, sqName: sqName, countsOf: countsOf,
  fresh: fresh, undo: undo, cancel: cancel, tap: tap, complete: complete, jumped: jumped, applyStep: applyStep, stepsFor: stepsFor, WHYTXT: WHYTXT, WHYSHORT: WHYSHORT, pieceSVG: pieceSVG };

/* ================= the board ================= */
function create(frame, fx) {
  /* PH = the photograph look (ui/photo.js): the board and the men are photographs, the squares lie in the same perspective over them; without it the drawn board as before */
  var PH = g.BGPhoto && g.BGPhoto.on() ? g.BGPhoto : null, PV = PH ? PH.view() : "";
  var API = {}, rot = 0, nums = false, W = 8, NS = 32, sqEl = {}, els = [], DB = [], pcs = null, bd = null, BS = 0, PAD = 0, cbSq = null, cbHover = null, cbDbl = null, cbTargets = null, ptype = "mouse", ghost = null;
  function tf(sq) { var c = cellOf(sq, rot, W); if (PH) return PH.tf(c.c, c.r, W, PV); return "translate(" + c.c * 100 + "%," + c.r * 100 + "%)"; }
  /* ---- build: the squares (W * W divs in the grid, the dark ones are the playable ones), the pieces layer, the labels ---- */
  function build(o) {
    rot = o && o.rot ? 1 : 0; nums = !!(o && o.nums); W = (o && o.W) || 8; NS = W * W / 2;
    var h = "", r, c, sq, files = "", ranks = "";
    for (r = 0; r < W; r++) for (c = 0; c < W; c++) {
      sq = sqAtCell(c, r, rot, W);
      if (sq < 0) { h += '<div class="ck-sq" aria-hidden="true"></div>'; continue; }
      h += '<div class="ck-sq is-dk" data-sq="' + sq + '" data-name="' + sqName(sq, W) + '"></div>';
    }
    for (c = 0; c < W; c++) files += "<i>" + LET.charAt(rot ? W - 1 - c : c) + "</i>";
    for (r = 0; r < W; r++) ranks += "<i>" + (rot ? r + 1 : W - r) + "</i>";
    /* the file letters (bottom edge) and rank numbers (right edge) sit in the corners of the edge squares, over the pieces, so the board can run edge to edge */
    var lab = '<div class="ck-files" aria-hidden="true">' + files + '</div><div class="ck-ranks" aria-hidden="true">' + ranks + "</div>";
    /* the square numbers (Dec 2026, the owner: "the numbered tokens should be clearly visible"): a layer of their own over the men, each in
       its square's corner (placed like a man), so a man never hides one */
    var nl = "";
    /* on the 10 x 10 and 12 x 12 photographed boards the squares are small: every number is drawn the same size there, the smallest that reads (not bigger in front) */
    function nb(sq) { if (!PH || W <= 8) return "<b>"; var c = cellOf(sq, rot, W), k = PH.project((c.c + .5) / W - .5, (c.r + .5) / W - .5, PV).k; return '<b style="font-size:calc(' + (PV === "tv" ? "1.6rem" : "17px") + " / " + k.toFixed(3) + ')">'; }
    if (nums) for (sq = 0; sq < NS; sq++) nl += '<i class="ck-nl" style="transform:' + tf(sq) + '">' + nb(sq) + (sq + 1) + "</b></i>";
    /* on the photographed board the edge letters stand in that layer too, on the frame (on the tilted board they were squeezed to two thirds) */
    if (PH) {
      for (c = 0; c < W; c++) nl += '<i class="ck-el" style="transform:' + PH.tf(c, W - .27, W, PV) + '">' + LET.charAt(rot ? W - 1 - c : c) + "</i>";
      /* the ranks: on the frame at the right on a TV; on a phone (the photograph runs off its sides) in the corner of the first square of each row, for the Versions written in letters */
      for (r = 0; r < W; r++) nl += PV !== "ph" ? '<i class="ck-el ck-er" style="transform:' + PH.tf(W - .27, r, W, PV) + '">' + (rot ? r + 1 : W - r) + "</i>" : nums ? "" : '<i class="ck-nl is-rk" style="transform:' + PH.tf(0, r, W, PV) + '"><b>' + (rot ? r + 1 : W - r) + "</b></i>";
    }
    frame.innerHTML = '<div class="ck-bd" id="ckBd">' + (PH ? '<div class="ph-plane ck-plane">' + h + "</div>" : h) + '<div class="ck-pcs" id="ckPcs"></div>' + (nl ? '<div class="ck-nums" aria-hidden="true">' + nl + "</div>" : "") + (PH ? "" : lab) + "</div>";
    if (PH) PH.board(frame, { game: "checkers", pic: "board" + W, view: PV });
    frame.classList.toggle("ck-num", nums);
    frame.style.setProperty("--n", W); frame.style.setProperty("--cw", (100 / W) + "%"); frame.setAttribute("data-w", W);
    bd = frame.querySelector(".ck-bd"); pcs = frame.querySelector(".ck-pcs");
    sqEl = {}; els = []; ghost = null;
    Array.prototype.forEach.call(frame.querySelectorAll(".ck-sq.is-dk"), function (e) { sqEl[+e.getAttribute("data-sq")] = e; });
    API.rot = rot; API.nums = nums; API.W = W; API.N = NS;
    if (DB.length === NS) paintAll(DB); else DB = [];
  }
  /* ---- the pieces: one element per piece, placed with a transform in units of its own size (12.5% of the board) ---- */
  function html(code) { return PH ? PH.piece("checkers", (code >= 3 ? "k-" : "m-") + (colOf(code) === 0 ? "l" : g.document.documentElement.classList.contains("ck-black") ? "b" : "d"), PV) : pieceSVG(code); }
  function zOf(e, sq) { if (PH) { e.style.zIndex = 2 + cellOf(sq, rot, W).r; occ(sq, true); } }   /* a man in front stands before the one behind him */
  function occ(sq, on) { if (PH && sqEl[sq]) sqEl[sq].classList.toggle("has-p", !!on); }   /* the number of a square a man stands on is hidden on a phone (he covers half of it) */
  function mkPiece(code, sq) {
    var e = document.createElement("div"); e.className = "ck-pc " + (colOf(code) === 0 ? "is-l" : "is-d") + (code >= 3 ? " is-k" : ""); e._p = code; e.setAttribute("data-p", code); e.setAttribute("data-sq", sq);
    e.innerHTML = html(code); e.style.transform = tf(sq); zOf(e, sq); pcs.appendChild(e); return e;
  }
  function paintSq(sq) {
    var v = DB[sq], e = els[sq];
    if (!v) { if (e) { e.remove(); els[sq] = null; } occ(sq, false); return; }
    if (e && e._p === v) { e.style.transform = tf(sq); zOf(e, sq); return; }
    if (e) e.remove();
    els[sq] = mkPiece(v, sq);
  }
  function paintAll(b) {
    DB = b.slice(); var i;
    if (pcs) { for (i = 0; i < NS; i++) if (els[i] && els[i]._p !== DB[i]) { els[i].remove(); els[i] = null; } for (i = 0; i < NS; i++) paintSq(i); }
  }
  function domBoard() { var out = [], i; for (i = 0; i < NS; i++) { var e = els[i]; out.push(e && e.isConnected ? +e.getAttribute("data-p") : 0); } return out; }
  function dispBoard() { return DB.slice(); }
  function mark(cls, idxs) {
    if (!frame) return;
    Array.prototype.forEach.call(frame.querySelectorAll("." + cls), function (e) { e.classList.remove(cls); });
    (idxs || []).forEach(function (i) { if (sqEl[i]) sqEl[i].classList.add(cls); });
  }
  function lift(sq, on) { var e = els[sq]; if (e) e.classList.toggle("is-lift", !!on); }
  function clearLift() { Array.prototype.forEach.call(pcs.querySelectorAll(".is-lift"), function (e) { e.classList.remove("is-lift"); }); }
  /* a mark on the piece standing on each square (the jumped pieces get a cross) */
  function markPieces(cls, idxs) {
    if (!pcs) return;
    Array.prototype.forEach.call(pcs.querySelectorAll("." + cls), function (e) { e.classList.remove(cls); });
    (idxs || []).forEach(function (i) { if (els[i]) els[i].classList.add(cls); });
  }
  /* the ghost: the selected piece shown, translucent, on the square its path ends on */
  function setGhost(sq, code) {
    clearGhost(); if (sq < 0 || !code || !pcs) return;
    ghost = document.createElement("div"); ghost.className = "ck-pc ck-ghost " + (colOf(code) === 0 ? "is-l" : "is-d") + (code >= 3 ? " is-k" : ""); ghost.innerHTML = html(code); ghost.style.transform = tf(sq); if (PH) ghost.style.zIndex = 2 + cellOf(sq, rot, W).r; pcs.appendChild(ghost);
  }
  function clearGhost() { if (ghost) { ghost.remove(); ghost = null; } }
  /* ---- the size: the largest board the area allows (a multiple of W px, so every square is a whole number of pixels) ---- */
  function fit(area, o) {
    var aw = area.clientWidth, ah = area.clientHeight; if (!aw || !ah) return null;
    if (PH) { var pf = PH.fit(aw, ah, W, PV, { min: 20 }); BS = pf.bs; PAD = 0; PH.size(frame, pf, W); API.bs = BS; API.sq = BS / W; API.pad = 0; return { bs: BS, sq: BS / W, pad: 0 }; }
    PAD = Math.max(0, Math.round((o && o.pad) || 0));
    var side = Math.min(aw, ah) - 2 * PAD;
    BS = Math.max(W * 20, Math.floor(side / W) * W);
    frame.style.setProperty("--bs", BS + "px"); frame.style.setProperty("--pad", PAD + "px"); frame.style.setProperty("--sq", (BS / W) + "px");
    API.bs = BS; API.sq = BS / W; API.pad = PAD;
    return { bs: BS, sq: BS / W, pad: PAD };
  }
  /* ---- animations ---- */
  function fly(el, keyframes, ms, opts) {
    if (fx.calm() || !el || !el.animate) return Promise.resolve();
    try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-in-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
  }
  function dist(a, b) { var p = cellOf(a, 0, W), q = cellOf(b, 0, W); return Math.max(Math.abs(p.c - q.c), Math.abs(p.r - q.r)); }
  /* a man leaves the board as he moves: a jump flies over the piece it takes, a step is a low lift; the shadow stays down */
  function hop(el, ms, n) {
    var up = n > 1 ? "-58%" : "-12%", b = el.querySelector(".ph-b"), u = el.querySelector(".ph-u"); if (!b) return;
    fly(b, [{ transform: "translateY(0)" }, { transform: "translateY(" + up + ") scale(" + (n > 1 ? 1.06 : 1.02) + ")", offset: .5 }, { transform: "translateY(0)" }], ms, { easing: "ease-in-out" });
    fly(u, [{ opacity: 1, transform: "none" }, { opacity: n > 1 ? .45 : .8, transform: "translateY(" + (n > 1 ? "12%" : "4%") + ") scale(1.08)", offset: .5 }, { opacity: 1, transform: "none" }], ms, { easing: "ease-in-out" });
  }
  async function slide(from, to, ms) {
    var el = els[from]; if (!el) return;
    var a = tf(from), b = tf(to);
    els[from] = null; els[to] = el; el.setAttribute("data-sq", to); el.classList.add("is-fly"); el.style.transform = b; occ(from, false); zOf(el, to);
    if (PH) hop(el, ms, dist(from, to));
    await fly(el, [{ transform: a }, { transform: b }], ms, { easing: "ease-in-out" });
    el.classList.remove("is-fly");
  }
  async function vanish(sq, ms) {
    var el = els[sq]; if (!el) return; els[sq] = null; occ(sq, false); var t = tf(sq);
    await fly(el, [{ transform: t + " scale(1)", opacity: 1 }, { transform: t + " scale(1.15)", opacity: 1, offset: .25 }, { transform: t + " scale(.3)", opacity: 0 }], ms, { fill: "forwards", easing: "ease-in" });
    el.remove();
  }
  async function crownFx(sq, code) {
    var el = els[sq]; if (!el) return;
    var t = tf(sq); el._p = code; el.classList.add("is-k"); el.setAttribute("data-p", code); el.innerHTML = html(code);
    if (fx.calm()) return;
    var ring = document.createElement("div"); ring.className = "ck-burst"; ring.style.transform = t; pcs.appendChild(ring);
    fly(ring, [{ transform: t + " scale(.4)", opacity: 1 }, { transform: t + " scale(2.1)", opacity: 0 }], fx.sp(900), { fill: "forwards", easing: "ease-out" }).then(function () { ring.remove(); });
    await fly(el, [{ transform: t + " scale(1)" }, { transform: t + " scale(1.4) rotate(-10deg)", offset: .35 }, { transform: t + " scale(.95) rotate(6deg)", offset: .7 }, { transform: t + " scale(1)" }], fx.sp(750), { easing: "ease-out" });
  }
  /* ---- the pointer: one handler on the board; every square is its own tap area (the squares are the 44 px targets; on a big board on a phone a finger gets the nearest pickable square within 44 px) ---- */
  frame.addEventListener("pointerdown", function (e) { ptype = e.pointerType === "touch" ? "touch" : e.pointerType === "pen" ? "pen" : "mouse"; }, true);
  function sqOf(e) { var t = e.target && e.target.closest ? e.target.closest(".ck-sq.is-dk") : null; return t ? +t.getAttribute("data-sq") : -1; }
  /* the square a touch means: the one under the finger when the page can use it; otherwise, on squares under 40 px, the nearest pickable square whose centre is within 44 px (a light square counts too) */
  function hitSq(e, type) {
    var sq = sqOf(e);
    if (type === "mouse" || !cbTargets || !bd || !(API.sq > 0 && API.sq < 40) || !e.target || !bd.contains(e.target) || !isFinite(e.clientX)) return sq;
    var T = cbTargets(), tiers = T && T.a ? [T.a, T.b || []] : [T || []], r = bd.getBoundingClientRect(), cw = r.width / W, i, k, c, dx, dy, d, best, bestD;
    for (k = 0; k < tiers.length; k++) if (sq >= 0 && tiers[k].indexOf(sq) >= 0) return sq;   // the square under the finger is itself pickable: exact
    for (k = 0; k < tiers.length; k++) {   // first tier (where a piece can go) before the second (another piece to pick up)
      best = -1; bestD = 44 * 44 + 1;
      for (i = 0; i < tiers[k].length; i++) { c = cellOf(tiers[k][i], rot, W); if (PH) { var pp = PH.project((c.c + .5) / W - .5, (c.r + .5) / W - .5, PV); dx = r.left + r.width * (.5 + pp.x) - e.clientX; dy = r.top + r.height * (.5 + pp.y) - e.clientY; } else { dx = r.left + (c.c + .5) * cw - e.clientX; dy = r.top + (c.r + .5) * cw - e.clientY; } d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = tiers[k][i]; } }
      if (best >= 0) return best;
    }
    return sq;
  }
  frame.addEventListener("click", function (e) { var sq = hitSq(e, ptype); if (sq >= 0 && cbSq) cbSq(sq, ptype); });
  frame.addEventListener("dblclick", function (e) { var sq = hitSq(e, ptype); if (sq >= 0 && cbDbl) cbDbl(sq, ptype); });
  frame.addEventListener("pointerover", function (e) { if (e.pointerType !== "mouse" || !cbHover) return; cbHover(sqOf(e)); });
  frame.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && cbHover) cbHover(-1); });

  API.build = build; API.paintAll = paintAll; API.paintSq = paintSq; API.domBoard = domBoard; API.dispBoard = dispBoard; API.mark = mark; API.lift = lift; API.clearLift = clearLift; API.markPieces = markPieces;
  API.setGhost = setGhost; API.clearGhost = clearGhost; API.fit = fit; API.slide = slide; API.vanish = vanish; API.crownFx = crownFx; API.dist = dist; API.el = function (sq) { return els[sq]; }; API.sqEl = function (sq) { return sqEl[sq]; };
  API.setDisp = function (sq, v) { DB[sq] = v; };
  API.onSquare = function (f) { cbSq = f; }; API.onHover = function (f) { cbHover = f; }; API.onDouble = function (f) { cbDbl = f; }; API.onTargets = function (f) { cbTargets = f; };
  API.hitSq = hitSq;   // tests: the square a touch event would pick
  API.rot = 0; API.bs = 0; API.sq = 0; API.pad = 0; API.nums = false; API.W = 8; API.N = 32;
  return API;
}
Page.Board = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
