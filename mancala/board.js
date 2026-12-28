/* MANCALA: the board module of the solo page (window.MancalaPage: Pure + Board). No rules live here: the rules are engine.js, the computers brain.js, the
   page controller game.js. This file holds
   - Pure: the helpers ported from the Party game (firestick/games/mancala.js, MancalaParty): layout, preview, previewText, stepsFor, applyStep;
   - Board.create(frame, fx): the wooden board, built once per game as ONE DOM that two layouts position from CSS variables:
       "wide"  the TV board: a store at each end (1.3 x 2.3 cells), two rows of cups between them, frame (P + 3.6) x 3.1 cells;
       "tall"  the phone board: the stores are bars above and under the two rows of cups, frame (P + .3) x 4.4 cells; used when the wide board
               would make the cells smaller than 44 px (an upright phone, 8 houses) and never on the TV.
     Every length is in units of --cs (one cell, set by fit()) and every cell has its own flat index (data-i), the engine's: seat s house p is
     s*(P+1)+p and its store s*(P+1)+P. The viewer's side (v) is drawn along the bottom, left to right (the way it sows); the other side along the
     top, right to left; the viewer's store at the right end, the other at the left (the same as the TV in Party Mode, the same as the real board).
   fx = { sp(ms), calm(), tv(), sfx(name) } from the page. The CSS is in index.html (mk- prefix). */
(function (g) {
"use strict";
var MC = g.Mancala, E = MC && MC.Engine;
var Page = g.MancalaPage = g.MancalaPage || {};
if (!E) return;

/* ================= pure helpers (no DOM; the same maths as the Party game, checked there against the engine) ================= */
function seatOf(P, i) { return Math.floor(i / (P + 1)); }
function isStore(P, i) { return i % (P + 1) === P; }
function houseOf(P, i) { return i % (P + 1); }
function storeOf(P, s) { return s * (P + 1) + P; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function layout(P, v) {
  var o = 1 - v, bottom = [], top = [], c;
  for (c = 0; c < P; c++) { bottom.push(v * (P + 1) + c); top.push(o * (P + 1) + (P - 1 - c)); }
  return { bottom: bottom, top: top, own: storeOf(P, v), opp: storeOf(P, o) };
}
/* what sowing house p of seat s would do right now (the engine's own rules core on a copy of the board) */
function preview(G, s, p) {
  var P = G.P, cf = E.cfgOf(G), i0 = s * (P + 1) + p, n0 = G.b[i0];
  if (!(n0 > 0)) return null;
  var tmp = G.b.slice(), r = E.newRes(true), out = { next: 0 }, k, hits = 0;
  E.play(cf, tmp, s, p, r);
  var last = r.last, w;
  for (k = 0; k < r.path.length; k++) if (r.path[k] === last) hits++;
  var after = (last === i0 ? 0 : G.b[last]) + hits;   // what the last cell holds once the last seed is in (before any capture)
  w = E.after(cf, tmp, s, r, out);
  var st = isStore(P, last), own = seatOf(P, last) === s, kind = st ? "store" : own ? "own" : "opp";
  if (r.gain > 0) kind = "capture"; else if (r.forfeit) kind = "forfeit";
  return { p: p, n: n0, last: last, lh: houseOf(P, last), ls: seatOf(P, last), kind: kind, own: own, after: after, gain: r.gain, caps: r.capN, extra: !!(r.extra && !w), ends: w > 0, slam: !!r.slam, forfeitN: r.forfeitN || 0, cells: r.cells.slice(), path: r.path.slice() };
}
function previewText(pv, oware, third) {
  var t, my = third ? "their" : "your", other = third ? "the other side's" : "their", go = third ? "they go again" : "you go again";
  if (pv.kind === "store") t = pv.ends ? "The last seed lands in " + my + " store and the game ends." : "The last seed lands in " + my + " store: " + go + ".";
  else if (pv.kind === "capture") t = oware ? "Captures " + plural(pv.gain, "seed") + (pv.caps > 1 ? " from " + pv.caps + " houses" : "") + "." : "The last seed lands in " + my + " empty house " + (pv.lh + 1) + " and captures " + plural(pv.gain, "seed") + ".";
  else if (pv.kind === "forfeit") t = "A grand slam: it captures nothing.";
  else if (pv.kind === "own") t = "The last seed lands in " + my + " house " + (pv.lh + 1) + ".";
  else t = "The last seed lands in " + other + " house " + (pv.lh + 1) + (oware ? ", making " + pv.after : "") + ".";
  if (pv.ends && pv.kind !== "store") t += " That ends the game.";
  return t;
}
/* the short kind line under the Sow button */
function shortKind(pv) {
  if (!pv) return "";
  if (pv.kind === "store") return pv.ends ? "Lands in the store: the game ends" : pv.extra ? "Lands in your store: go again" : "Lands in your store";
  if (pv.kind === "capture") return "Captures " + plural(pv.gain, "seed");
  if (pv.kind === "forfeit") return "Grand slam: captures nothing";
  return pv.kind === "own" ? "Lands in your own house" : "Lands in their house";
}
function applyStep(W, st, P) {
  var i, t;
  switch (st.k) {
    case "lift": W[st.i] -= st.n; break;
    case "drop": W[st.i] += 1; break;
    case "take": st.cells.forEach(function (c) { W[c.i] -= c.n; W[st.store] += c.n; }); break;
    case "swap": for (i = 0; i <= P; i++) { t = W[i]; W[i] = W[P + 1 + i]; W[P + 1 + i] = t; } break;
    case "sweep": st.moves.forEach(function (m) { W[m.i] -= m.n; W[m.to] += m.n; }); break;
  }
  return W;
}
function stepsFor(board, ev, P) {
  var W = board.slice(), out = [];
  function push(st) { out.push(st); applyStep(W, st, P); }
  ev.forEach(function (e) {
    var j;
    switch (e.e) {
      case "sow":
        push({ k: "lift", i: e.i, n: e.n, s: e.s, p: e.p, nd: e.path.length });
        for (j = 0; j < e.path.length; j++) push({ k: "drop", i: e.path[j], left: e.n - 1 - j, s: e.s });
        break;
      case "capture":
        push({ k: "take", s: e.s, store: storeOf(P, e.s), n: e.n, last: e.last, cells: e.cells.filter(function (i) { return W[i] > 0; }).map(function (i) { return { i: i, n: W[i] }; }) });
        break;
      case "forfeit": push({ k: "forfeit", s: e.s, n: e.n, cells: e.cells.slice() }); break;
      case "extra": push({ k: "extra", s: e.s }); break;
      case "swap": push({ k: "swap", s: e.s }); break;
      case "sweep": {
        var one = (e.to[0] > 0) !== (e.to[1] > 0), mv = [];   // exactly one store gets everything (the taker); else each side goes to its owner
        e.cells.forEach(function (i) { if (W[i] > 0) mv.push({ i: i, n: W[i], to: one ? storeOf(P, e.to[0] > 0 ? 0 : 1) : storeOf(P, seatOf(P, i)) }); });
        push({ k: "sweep", to: e.to.slice(), moves: mv });
        break;
      }
      case "win": push({ k: "win", s: e.s, why: e.why }); break;
      case "draw": push({ k: "draw", why: e.why }); break;
      case "over": push({ k: "over", winner: e.winner, why: e.why }); break;
    }
  });
  return out;
}
var WHYTXT = { empty: "A side ran out of seeds.", majority: "25 seeds captured.", stuck: "A player could not move.", cycle: "The same position came up again.", cap: "The 600-move limit was reached.", few: "Only a few seeds were left.", slam: "A grand slam ended the game." };
Page.Pure = { seatOf: seatOf, isStore: isStore, houseOf: houseOf, storeOf: storeOf, plural: plural, layout: layout, preview: preview, previewText: previewText, shortKind: shortKind, applyStep: applyStep, stepsFor: stepsFor, WHYTXT: WHYTXT };

/* ================= the board ================= */
var PAL = ["#f3d36b", "#58b9d6", "#e2698d", "#8bd17f", "#b794f4", "#ff9f5a"];   // the glass seeds
/* where the seeds are drawn in each kind of cell: the viewBox, the middle, the radii of the ellipse they fill, how many are drawn */
var SEEDS = {
  cup: { vb: "0 0 100 100", cx: 50, cy: 50, rx: 33, ry: 33, max: 24, rmax: 13 },
  v: { vb: "0 0 100 177", cx: 50, cy: 84, rx: 34, ry: 36, max: 40, rmax: 12 },   // between the name plate (top) and the count (bottom)
  h: { vb: "0 0 120 50", cx: 60, cy: 25, rx: 56, ry: 20, max: 40, rmax: 11 }
};
function seedsSVG(count, idx, kind) {
  if (count <= 0) return "";
  var K = SEEDS[kind], m = Math.min(count, K.max), area = Math.PI * K.rx * K.ry, rs = Math.min(K.rmax, Math.sqrt(area * .55 / (m * Math.PI))), h = "", k;
  for (k = 0; k < m; k++) {
    var rr = Math.sqrt((k + .5) / m), a = k * 2.39996 + idx * .9, x = K.cx + K.rx * rr * Math.cos(a), y = K.cy + K.ry * rr * Math.sin(a);
    if (window.MancalaPhoto && window.MancalaPhoto.on()) { h += window.MancalaPhoto.seed(x, y, rs, (idx * 3 + k * 5) % 6, k); continue; }   /* the photograph look: a glass stone (photo.js) */
    h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + rs.toFixed(1) + '" fill="' + PAL[(idx * 3 + k * 5) % 6] + '" stroke="rgba(0,0,0,.4)" stroke-width="1"/><circle cx="' + (x - rs * .3).toFixed(1) + '" cy="' + (y - rs * .32).toFixed(1) + '" r="' + (rs * .3).toFixed(1) + '" fill="#fff" fill-opacity=".5"/>';
  }
  return h;
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

function create(frame, fx) {
  var API = {}, P = 0, v = 0, L = null, cells = [], NC = 0, lay = "wide", CS = 40, hand = null, hx = 0, hy = 0, cbPick = null, cbHover = null, ptype = "mouse", oware = false, names = ["", ""];
  var $q = function (sel) { return frame.querySelector(sel); };

  /* ---- build: the cups and the two stores, with both layouts' positions in units of one cell ---- */
  function cup(i, wx, wy, col, ty) {
    var s = seatOf(P, i), p = houseOf(P, i);
    return '<div class="mk-cup" data-i="' + i + '" data-p="' + p + '" data-sd="' + s + '" data-n="0" style="--wx:' + wx + ";--wy:" + wy + ";--c:" + col + ";--ty:" + ty + '"><svg viewBox="0 0 100 100" aria-hidden="true"></svg><b class="mk-hn" aria-hidden="true">' + (p + 1) + '</b><b class="mk-n">0</b></div>';
  }
  function store(i, side, wx, wy) {
    var s = seatOf(P, i);
    return '<div class="mk-store" data-i="' + i + '" data-sd="' + s + '" data-side="' + side + '" data-n="0" style="--wx:' + wx + ";--wy:" + wy + '"><div class="mk-plate"><i></i><span></span></div><svg viewBox="0 0 100 177" aria-hidden="true"></svg><b class="mk-n">0</b></div>';
  }
  function build(o) {
    P = o.P; v = o.v ? 1 : 0; oware = !!o.oware; names = (o.names || ["", ""]).slice(); NC = 2 * P + 2; L = layout(P, v);
    var h = "", c;
    for (c = 0; c < P; c++) {
      h += cup(L.bottom[c], 1.85 + c, 1.75, c, 2.25);
      h += cup(L.top[c], 1.85 + c, .45, c, 1.2);
    }
    h += store(L.opp, "opp", .35, .4) + store(L.own, "own", P + 1.95, .4);
    h += '<span class="mk-dir mk-dir--opp" aria-hidden="true">&#9664; they sow this way</span><span class="mk-dir mk-dir--own" aria-hidden="true">you sow this way &#9654;</span>';
    h += '<div class="mk-hand" hidden></div>';
    frame.innerHTML = h;
    frame.style.setProperty("--P", P); frame.style.setProperty("--pw", P + .3); frame.style.setProperty("--g", .2);
    frame.setAttribute("data-p", P);
    cells = []; var i; for (i = 0; i < NC; i++) { cells[i] = frame.querySelector('[data-i="' + i + '"]'); cells[i]._v = -1; }
    hand = $q(".mk-hand"); hx = hy = 0;
    API.P = P; API.v = v; API.L = L;
    setNames(names);
    setLay(lay, true);
  }
  function setNames(n) {
    names = n.slice();
    [0, 1].forEach(function (s) { var el = cells[storeOf(P, s)]; if (el) el.querySelector(".mk-plate span").textContent = names[s] || ""; });
    fitPlates();
  }
  function fitPlates() {   // a name too long for its store's plate gets smaller letters (12 px at least) before it is cut short ("Christ…" on a phone)
    [0, 1].forEach(function (s) {
      var el = cells[storeOf(P, s)], sp = el && el.querySelector(".mk-plate span"), f, k, w, cw; if (!sp) return;
      sp.style.fontSize = ""; if (!sp.clientWidth || !sp.firstChild) return;
      f = parseFloat(getComputedStyle(sp).fontSize);
      for (k = 0; k < 4 && f > 12; k++) {   // the room it has against its whole width, both to the fraction of a pixel (a part of a pixel too wide already brings the "…")
        cw = sp.getBoundingClientRect().width; sp.style.flexShrink = "0"; w = sp.getBoundingClientRect().width; sp.style.flexShrink = "";
        if (w <= cw + .01) break;
        f = Math.max(12, Math.floor(f * (cw - 1) / w * 10) / 10); sp.style.fontSize = f + "px";
      }
    });
  }
  function kindOf(i) { return isStore(P, i) ? (lay === "tall" ? "h" : "v") : "cup"; }
  function setLay(l, force) {
    if (!force && l === lay) return false;
    lay = l; frame.setAttribute("data-lay", lay);
    var i; for (i = 0; i < NC; i++) if (isStore(P, i) && cells[i]) { cells[i].querySelector("svg").setAttribute("viewBox", SEEDS[kindOf(i)].vb); cells[i]._v = -1; }
    return true;
  }
  /* ---- the cells ---- */
  function paint(i, n) {
    var el = cells[i]; if (!el) return;
    el._last = n; if (el._v === n) return; el._v = n;
    el.setAttribute("data-n", n); el.querySelector(".mk-n").textContent = n;
    el.querySelector("svg").innerHTML = seedsSVG(n, i, kindOf(i));
    el.setAttribute("aria-label", isStore(P, i) ? names[seatOf(P, i)] + " " + (oware ? "captured " : "store ") + n : "House " + (houseOf(P, i) + 1) + ", " + plural(n, "seed"));
  }
  function paintAll(b) { var i; for (i = 0; i < NC; i++) { if (cells[i]) cells[i]._v = -1; paint(i, b[i]); } }
  function dom() { var out = [], i; for (i = 0; i < NC; i++) out.push(cells[i] ? +cells[i].getAttribute("data-n") : -1); return out; }
  function mark(cls, idxs) {
    Array.prototype.forEach.call(frame.querySelectorAll("." + cls), function (e) { e.classList.remove(cls); });
    (idxs || []).forEach(function (i) { if (cells[i]) cells[i].classList.add(cls); });
  }
  function turn(s) { frame.setAttribute("data-turn", s == null ? "-1" : s); }
  function pulse(i) {
    var el = cells[i], sv = el && el.querySelector("svg"); if (!sv || fx.calm() || !sv.animate) return;
    try { sv.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: .4 }, { transform: "scale(1)" }], { duration: fx.sp(220), easing: "ease-out" }); } catch (e) { }
  }
  /* ---- the size: the largest cell the area allows, in the layout that keeps the houses big enough to tap ---- */
  function fit(area) {
    var aw = area.clientWidth, ah = area.clientHeight; if (!aw || !ah || !P) return null;
    var PHO = window.MancalaPhoto && window.MancalaPhoto.on() ? window.MancalaPhoto : null, cw = Math.floor(Math.min(aw / (P + (PHO ? PHO.wide : 3.7)), ah / 3.2)), ct = Math.floor(Math.min(aw / (P + .3), ah / 4.45));
    var tight = ct < 44 && Math.floor(Math.min(aw / (P + .1), ah / 4.45)) > ct, pw = tight ? P + .1 : P + .3;
    if (tight) ct = Math.floor(Math.min(aw / pw, ah / 4.45));
    var want = fx.tv() ? (ct >= cw * 1.3 ? "tall" : "wide") : (cw >= 44 && cw >= ct * .6) ? "wide" : "tall";   /* on a TV the tall board when its houses are much bigger (Dec 2026: seen from the sofa) */
    var changed = setLay(want, false);
    CS = Math.max(12, want === "wide" ? cw : ct);
    frame.style.setProperty("--cs", CS + "px"); frame.style.setProperty("--pw", pw); frame.style.setProperty("--g", ((pw - P) / 2 + .05).toFixed(3));
    frame.classList.toggle("is-tight", tight && want === "tall");
    frame.classList.toggle("is-narrow", want === "wide" && CS < 64);   // the wide board's store is too narrow for a name: the seat colour dot stays
    if (changed) { var i; for (i = 0; i < NC; i++) if (cells[i] && cells[i]._v === -1 && cells[i]._last != null) paint(i, cells[i]._last); }
    API.cs = CS; API.lay = lay; fitPlates();
    return { cs: CS, lay: lay };
  }
  /* repaint everything after a layout change (the stores' seeds change shape) */
  function repaint(b) { paintAll(b); }
  /* ---- the hand: one chip that carries the seeds from cup to cup ---- */
  function center(i) { var e = cells[i]; return { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 }; }
  function fly(el, keyframes, ms, opts) {
    if (fx.calm() || !el.animate) return Promise.resolve();
    try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-in-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
  }
  function setHand(i, count) {
    var c = center(i), w = hand.offsetWidth || CS * .62; hx = c.x; hy = c.y;
    hand.style.transform = "translate(" + (hx - w / 2) + "px," + (hy - w / 2) + "px)"; hand.textContent = count; hand.hidden = false;
  }
  async function flyHand(i, ms, count) {
    var c = center(i), w = hand.offsetWidth || CS * .62, from = "translate(" + (hx - w / 2) + "px," + (hy - w / 2) + "px)", to = "translate(" + (c.x - w / 2) + "px," + (c.y - w / 2) + "px)";
    hx = c.x; hy = c.y; hand.style.transform = to; hand.textContent = count;
    await fly(hand, [{ transform: from }, { transform: to }], ms, { easing: "ease-in-out" });
  }
  function hideHand() { if (hand) hand.hidden = true; }
  /* a chip with a number flies from one cell to another (a capture, the end sweep) */
  async function flyChip(fromI, toI, count, ms) {
    if (fx.calm()) return;
    var a = center(fromI), b = center(toI), el = document.createElement("div"), w;
    el.className = "mk-hand"; el.textContent = count; frame.appendChild(el); w = el.offsetWidth || CS * .62; el.style.transform = "translate(" + (b.x - w / 2) + "px," + (b.y - w / 2) + "px)";
    await fly(el, [{ transform: "translate(" + (a.x - w / 2) + "px," + (a.y - w / 2) + "px) scale(1)", opacity: 1 }, { transform: "translate(" + (b.x - w / 2) + "px," + (b.y - w / 2) + "px) scale(.8)", opacity: .95 }], ms, { easing: "cubic-bezier(.3,.6,.3,1)", fill: "none" });
    el.remove();
  }
  async function flip(ms) {   // the pie rule's swap: every cell turns over
    if (fx.calm()) return;
    cells.forEach(function (el) { if (el && el.animate) try { el.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)", offset: .5 }, { transform: "scaleX(1)" }], { duration: ms, easing: "ease-in-out" }); } catch (e) { } });
  }
  /* ---- the pointer: one handler on the board (the cups are plain divs; each one's tap area is a full cell) ---- */
  frame.addEventListener("pointerdown", function (e) { ptype = e.pointerType === "touch" ? "touch" : "mouse"; }, true);
  frame.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest(".mk-cup, .mk-store") : null; if (!t || !cbPick) return;
    var i = +t.getAttribute("data-i");
    cbPick(isStore(P, i) ? -1 : houseOf(P, i), seatOf(P, i), ptype, isStore(P, i));
  });
  frame.addEventListener("pointerover", function (e) {
    if (e.pointerType !== "mouse" || !cbHover) return;
    var t = e.target && e.target.closest ? e.target.closest(".mk-cup") : null;
    cbHover(t ? houseOf(P, +t.getAttribute("data-i")) : -1, t ? seatOf(P, +t.getAttribute("data-i")) : -1);
  });
  frame.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && cbHover) cbHover(-1, -1); });

  API.build = build; API.setNames = setNames; API.paint = paint; API.paintAll = paintAll; API.repaint = repaint; API.dom = dom; API.mark = mark; API.turn = turn; API.pulse = pulse; API.fit = fit;
  API.center = center; API.setHand = setHand; API.flyHand = flyHand; API.hideHand = hideHand; API.flyChip = flyChip; API.flip = flip;
  API.onPick = function (f) { cbPick = f; }; API.onHover = function (f) { cbHover = f; };
  API.cell = function (i) { return cells[i]; };
  API.idx = function (seat, p) { return seat * (P + 1) + p; };
  API.cs = CS; API.lay = lay; API.P = 0; API.v = 0;
  return API;
}
Page.Board = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
