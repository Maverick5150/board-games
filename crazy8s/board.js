/* CRAZY 8s: the solo page's table helpers (window.Crazy8s.Board). No DOM here, so a node test can load it after engine.js.
   - the PUBLIC state of the table (what every seat may see: the top discard, the pile and stock sizes, every hand's SIZE, the suit in force, the
     direction, the cards owed to a Two, whose turn it is) and the steps that turn the engine's events into changes of it, so the page can replay a move
     one event at a time and check afterwards that what it showed equals the engine (pubDiff);
   - the geometry of the felt table: a ring of seat plates (seat 0 at the bottom, then clockwise) around the biggest middle (stock + discard pile + chips)
     that fits;
   - the words: what a card does (fxText / previewText), the one-line message for a move (lineFor), the hand sort.
   A hand's cards are never part of the public state: the page draws a hand only in its private tray and on the round-over screen. */
(function (g) {
  "use strict";
  var C8 = g.Crazy8s, E = C8 && C8.Engine;
  if (!E || (C8.Board && C8.Board.VER)) return;
  var SN = ["Spades", "Hearts", "Diamonds", "Clubs"], GL = ["♠", "♥", "♦", "♣"], LET = ["S", "H", "D", "C"];
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function seatAfter(n, dir, s, k) { return (((s + dir * k) % n) + n) % n; }
  function sortHand(hand) { return hand.slice().sort(function (a, b) { return E.suitIx(a) - E.suitIx(b) || E.rank(a) - E.rank(b) || a - b; }); }

  /* ================= the public state ================= */
  function publicOf(G) { return { top: E.topOf(G), pn: G.pile.length, sn: G.stock.length, cnt: G.h.map(function (a) { return a.length; }), sx: G.sx, dir: G.dir, pend: G.pend, cur: G.cur, carry: 0 }; }
  function copyPub(D) { return { top: D.top, pn: D.pn, sn: D.sn, cnt: D.cnt.slice(), sx: D.sx, dir: D.dir, pend: D.pend, cur: D.cur, carry: D.carry || 0 }; }
  function emptyPub(G) { var c = [], i; for (i = 0; i < G.n; i++) c.push(0); return { top: -1, pn: 0, sn: G.total, cnt: c, sx: G.sx, dir: 1, pend: 0, cur: -1, carry: 0 }; }
  /* the differences between two public states (words; [] = the same). cur is compared only when asked (it is meaningless between rounds) */
  function pubDiff(a, b, withCur) {
    var d = [], i;
    if (a.top !== b.top) d.push("top " + a.top + "/" + b.top);
    if (a.pn !== b.pn) d.push("pile " + a.pn + "/" + b.pn);
    if (a.sn !== b.sn) d.push("stock " + a.sn + "/" + b.sn);
    for (i = 0; i < a.cnt.length; i++) if (a.cnt[i] !== b.cnt[i]) d.push("hand" + i + " " + a.cnt[i] + "/" + b.cnt[i]);
    if (a.sx !== b.sx) d.push("suit " + a.sx + "/" + b.sx);
    if (a.dir !== b.dir) d.push("dir " + a.dir + "/" + b.dir);
    if (a.pend !== b.pend) d.push("pend " + a.pend + "/" + b.pend);
    if (withCur && a.cur !== b.cur) d.push("cur " + a.cur + "/" + b.cur);
    return d;
  }
  /* one step changes the displayed public state. A DEAL is not replayed here (the page deals the cards one by one, then takes the engine's state). */
  function applyStep(D, st) {
    switch (st.k) {
      case "play": D.cnt[st.s] = st.n; D.top = st.c; D.pn++; if (E.rank(st.c) !== 8) D.sx = E.suitIx(st.c); break;
      case "suit": D.sx = st.x; break;
      case "reshuffle": D.carry = st.m; D.sn = st.n; D.pn = 1; break;   // st.m = cards still in the old stock when it ran out (a Two's penalty is drawn on)
      case "draw": D.cnt[st.s] += 1; D.sn -= 1 - (D.carry || 0); D.carry = 0; break;
      case "penalty": D.cnt[st.s] += st.n; D.sn -= st.n - (D.carry || 0); D.carry = 0; D.pend = 0; break;
      case "pend": D.pend = st.n; break;
      case "pass": D.pend = 0; break;
      case "reverse": D.dir = st.dir; break;
      case "roundover": D.pend = 0; break;
      case "turn": D.cur = st.s; break;
    }
    return D;
  }
  function stepsFor(D, ev) {
    var W = copyPub(D), out = [];
    function push(st) { out.push(st); applyStep(W, st); }
    ev.forEach(function (e) {
      switch (e.k) {
        case "play": push({ k: "play", s: e.s, c: e.c, n: e.n }); break;
        case "suit": push({ k: "suit", s: e.s, x: e.x }); break;
        case "reshuffle": push({ k: "reshuffle", n: e.n, m: W.sn }); break;
        case "draw": push({ k: "draw", s: e.s, forced: !!e.forced, dn: e.dn }); break;
        case "penalty": push({ k: "penalty", s: e.s, n: e.n, asked: e.asked }); break;
        case "pend": push({ k: "pend", s: e.s, n: e.n }); break;
        case "skip": push({ k: "skip", s: e.s, by: e.by }); break;
        case "reverse": push({ k: "reverse", dir: e.dir, none: !!e.none }); break;
        case "last": push({ k: "last", s: e.s }); break;
        case "pass": push({ k: "pass", s: e.s }); break;
        case "out": push({ k: "out", s: e.s }); break;
        case "blocked": push({ k: "blocked", why: e.why }); break;
        case "roundover": push({ k: "roundover", round: e.round, why: e.why, winner: e.winner, winners: e.winners, vals: e.vals, pts: e.pts, tot: e.tot }); break;
        case "over": push({ k: "over", winner: e.winner, winners: e.winners, why: e.why }); break;
        case "turn": push({ k: "turn", s: e.s }); break;
        case "name": push({ k: "name", s: e.s }); break;
      }
    });
    return out;
  }
  /* the start of a round. newGame() does not hand back the events of round 1, so inferStart() rebuilds them from the state; a deal MOVE hands back the
     real events. startPlan() turns them into the table right after the deal (D0) and the steps that follow it (the starter's effect). */
  function inferStart(G) {
    var id = G.pile[0], r = E.rank(id), power = G.o.version === "power", ev = [{ k: "deal", round: G.round, dealer: G.dealer, first: E.stepSeat({ n: G.n, dir: 1 }, G.dealer, 1), per: G.per }, { k: "start", id: id }], t, rv;
    if (G.o.start === "apply" && (r === 8 || (power && (r === 2 || r === 12 || r === 14)))) {
      if (r === 8) { ev.push({ k: "name", s: G.dealer }); return ev; }
      t = E.stepSeat(G, G.dealer, 1);
      if (r === 14) { rv = { k: "reverse", dir: G.dir }; if (G.n <= 2) rv.none = true; ev.push(rv); }
      else if (r === 12) ev.push({ k: "skip", s: t, by: G.dealer });
      else if (G.o.stack) ev.push({ k: "pend", s: t, n: G.pend });
      else { ev.push({ k: "penalty", s: t, n: 2, asked: 2 }); ev.push({ k: "skip", s: t, by: G.dealer }); }
    }
    ev.push({ k: "turn", s: G.cur });
    return ev;
  }
  function startPlan(G, ev) {
    var D = publicOf(G), after = [], seen = false;
    ev.forEach(function (e) { if (e.k === "start") { seen = true; return; } if (seen) after.push(e); });
    after.forEach(function (e) {
      if (e.k === "penalty") { D.cnt[e.s] -= e.n; D.sn += e.n; } else if (e.k === "pend") D.pend = 0; else if (e.k === "reverse" && !e.none) D.dir = -D.dir;
    });
    D.cur = -1; D.carry = 0;
    return { D0: D, steps: stepsFor(D, after), after: after };
  }

  /* ================= words ================= */
  /* what a card does for the player who plays it (by rank; "" = nothing special). Power cards only matter in the Power Version. */
  /* "You play" / "Ann plays": the verb follows the name (the person at the device is called You) */
  function vb(name, one, many) { return name + " " + (name === "You" ? many : one); }
  function fxText(G, s, r) {
    var o = G.o, who = G.players[seatAfter(G.n, G.dir, s, 1)].name;
    if (r === 8) return "Wild: pick a suit";
    if (o.version !== "power") return "";
    if (r === 12) return "Queen: " + (who === "You" ? "You are" : who + " is") + " skipped";
    if (r === 14) return G.n > 2 ? "Ace: the direction reverses" : "Ace: no effect with two players";
    if (r === 2) return o.stack ? "Two: " + who + " must play a Two or draw " + (G.pend + 2) : "Two: " + (who === "You" ? "You draw 2 and miss" : who + " draws 2 and misses") + " a turn";
    return "";
  }
  /* the line shown under a lifted card: {t: "Play 7 of Hearts", s: "Plays on the 5 of Spades · Queen: Bob is skipped"} */
  function previewText(G, s, c, x) {
    var r = E.rank(c), top = E.topOf(G), hand = G.h[s], fx = fxText(G, s, r), base, parts = [];
    if (r === 8) base = x != null && x >= 0 ? "Wild 8: the suit becomes " + SN[x] : "Wild: pick a suit";
    else base = E.rank(top) === 8 ? "Plays on the named suit, " + SN[G.sx] : "Plays on the " + E.cardName(top);
    parts.push(base);
    if (r !== 8 && fx) parts.push(fx);
    if (hand.length === 1) return { t: "Your last card", s: "Play it and go out!" };
    if (hand.length === 2) parts.push("one card left");
    return { t: "Play " + E.cardName(c), s: parts.join(" · ") };
  }
  var WHYTXT = { out: "went out", blocked: "Nobody could play and nothing was left to draw.", cap: "The table called the round after a very long run." };
  /* the one line for the move that was just played: {t, s, k} (the card played is public; a drawn card never is) */
  function lineFor(ev, nm) {
    var play = null, suit = null, draw = null, pen = null, skip = null, rev = null, last = null, pass = null, pend = null, ro = null, rs = null, dl = null, nmEv = null, bl = null, subs = [], t = "";
    ev.forEach(function (e) {
      if (e.k === "play") play = e; else if (e.k === "suit") suit = e; else if (e.k === "draw") draw = e; else if (e.k === "penalty") pen = e; else if (e.k === "skip") skip = e;
      else if (e.k === "reverse") rev = e; else if (e.k === "last") last = e; else if (e.k === "pass") pass = e; else if (e.k === "pend") pend = e; else if (e.k === "roundover") ro = e;
      else if (e.k === "reshuffle") rs = e; else if (e.k === "deal") dl = e; else if (e.k === "name") nmEv = e; else if (e.k === "blocked") bl = e;
    });
    if (dl) { var tn = null; ev.forEach(function (e) { if (e.k === "turn") tn = e; }); return { t: "Round " + dl.round + ": " + vb(nm(dl.dealer), "deals", "deal"), s: nmEv ? vb(nm(nmEv.s), "names", "name") + " the suit for the first 8" : tn ? vb(nm(tn.s), "plays", "play") + " first" : "", k: "calm" }; }
    if (suit && !play) return { t: vb(nm(suit.s), "names", "name") + " " + SN[suit.x], s: "", k: "" };
    if (play) {
      t = vb(nm(play.s), "plays", "play") + " " + E.cardName(play.c) + (suit ? " and names " + SN[suit.x] : "");
      if (skip) subs.push(vb(nm(skip.s), "misses", "miss") + " a turn");
      if (rev) subs.push(rev.none ? "No effect with two players" : "The direction reverses");
      if (pend) subs.push(nm(pend.s) + " must play a Two or draw " + pend.n);
      if (pen) subs.push(vb(nm(pen.s), "draws", "draw") + " " + pen.n);
      if (last) subs.push("one card left");
      if (ro) subs.push(ro.why === "out" ? (nm(ro.winner) === "You" ? "You are out!" : nm(ro.winner) + " is out!") : "The round is over");
      return { t: t, s: subs.join(" · "), k: ro ? "win" : "" };
    }
    if (pen) return { t: vb(nm(pen.s), "draws", "draw") + " " + plural(pen.n, "card"), s: pen.n < pen.asked ? "all there were" : "", k: "bad" };
    if (draw) return { t: vb(nm(draw.s), "draws", "draw") + " " + (draw.n > 1 ? plural(draw.n, "card") : "a card"), s: rs ? "The stock was reshuffled" : draw.forced ? "Nothing to play" : "", k: "calm" };
    if (pass) return { t: vb(nm(pass.s), "passes", "pass"), s: "", k: "calm" };
    if (ro) return { t: ro.why === "out" ? (nm(ro.winner) === "You" ? "You are out!" : nm(ro.winner) + " is out!") : "The round is over", s: WHYTXT[ro.why] && ro.why !== "out" ? WHYTXT[ro.why] : "", k: "win" };
    return null;
  }

  /* ================= the table geometry ================= */
  /* plate width, height (rem), mini (no name), the most backs in the fan; big to small */
  var SIZES = [[13.2, 4.4, 0, 6], [12.2, 4.3, 0, 5], [11.6, 4.4, 0, 6], [10.6, 4.1, 0, 5], [9.6, 4.1, 0, 5], [8.4, 3.8, 0, 4], [7.4, 3.5, 0, 3], [5.4, 3.3, 1, 3], [4.4, 3, 1, 2], [3.6, 2.8, 1, 2], [3.1, 2.5, 1, 2], [2.6, 2.2, 1, 1]];
  function ring(cnt, Wd, Ht, pw, ph, pad) {
    var ov = Math.min(ph * .2, 12), rx = (Wd - pw) / 2 - pad, ry = (Ht - ph - ov) / 2 - pad, out = [], i;   // ov: the card count hangs under a plate: the bottom plate keeps it on the felt
    var sq = function (v) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), .3); };   // a squarer ring: the plates stand nearer the corners, the middle stays free for big piles
    for (i = 0; i < cnt; i++) { var a = Math.PI + i * 2 * Math.PI / cnt, x = Wd / 2 + rx * sq(Math.sin(a)), y = (Ht - ov) / 2 - ry * sq(Math.cos(a)); out.push({ x: x - pw / 2, y: y - ph / 2, w: pw, h: ph }); }
    return out;
  }
  function hits(a, b, gp) { return a.x < b.x + b.w + gp && b.x < a.x + a.w + gp && a.y < b.y + b.h + gp && b.y < a.y + a.h + gp; }
  function platesOk(rects, gp, Wd, Ht) {
    for (var i = 0; i < rects.length; i++) { var r = rects[i]; if (r.x < -1 || r.y < -1 || r.x + r.w > Wd + 1 || r.y + r.h > Ht + 1) return false; for (var j = i + 1; j < rects.length; j++) if (hits(r, rects[j], gp)) return false; }
    return true;
  }
  /* the biggest middle (stock + discard side by side, the chips under them, the banner's band) that fits between the plates */
  function fitCentre(rects, Wd, Ht, rem, dy, o) {
    var cx = Wd / 2, cy = Ht / 2 + (dy || 0), gp = rem * .25, hi = Math.floor(rem * (o.hi || 6.2)), lo = Math.floor(rem * (o.lo || 2.4)), lblH = rem * (o.lbl == null ? 1.2 : o.lbl), chipH = rem * (o.chip || 2.3), banH = rem * (o.ban || 4.4), cw, r;
    function dims(c) { var ch = c * 1.42, gap = c * .55, W = c * 2 + gap, total = lblH + ch + chipH + banH; return { cw: c, ch: ch, gap: gap, W: W, total: total, y0: cy - total / 2 }; }
    for (cw = hi; cw >= lo; cw -= 2) {
      var d = dims(cw), bw = Math.max(d.W + cw * .5, rem * (o.bw || 14));
      var A = { x: cx - d.W / 2 - cw * .15, y: d.y0, w: d.W + cw * .3, h: lblH + d.ch + chipH }, B2 = { x: cx - bw / 2, y: d.y0 + lblH + d.ch + chipH, w: bw, h: banH }, ok = true;
      if (A.x < 0 || A.x + A.w > Wd || d.y0 < 0 || d.y0 + d.total > Ht) ok = false;
      for (r = 0; ok && r < rects.length; r++) if (hits(A, rects[r], gp) || hits(B2, rects[r], gp)) ok = false;
      if (ok) { d.ok = true; d.lblH = lblH; d.chipH = chipH; d.banH = banH; return d; }
    }
    var d2 = dims(lo); d2.ok = false; d2.lblH = lblH; d2.chipH = chipH; d2.banH = banH; return d2;
  }
  var DYS = [0, .05, -.05, .1, -.1, .15, -.15];
  function bestCentre(rects, Wd, Ht, rem, o) {
    var fb = null, q;
    /* the centre sits in the middle unless moving it makes the cards clearly bigger (DYS is ordered by how far it moves) */
    for (q = 0; q < DYS.length; q++) { var gg = fitCentre(rects, Wd, Ht, rem, Math.round(DYS[q] * Ht), o); if (!fb || (gg.ok && !fb.ok) || (gg.ok === fb.ok && gg.cw > fb.cw + rem * .9)) fb = gg; }
    return fb;
  }
  /* layout(n, W, H, rem, o): o = {good (rem: a middle this big is enough), hi, lo, ban, chip, bw}. Returns the geometry the page draws with. */
  function pickLayout(n, Wd, Ht, rem, o) {
    var pad = Math.round(rem * .35), good = rem * (o.good || 4.6), best = null, pick = null, k;
    for (k = 0; k < SIZES.length; k++) {
      var sz = SIZES[k], pw = Math.round(rem * sz[0]), ph = Math.round(rem * sz[1]), rects = ring(n, Wd, Ht, pw, ph, pad);
      if (!platesOk(rects, rem * .2, Wd, Ht)) continue;
      var ff = bestCentre(rects, Wd, Ht, rem, o), cand = { pw: pw, ph: ph, mini: !!sz[2], kmax: sz[3], rects: rects, f: ff };
      if (!best || (ff.ok && !best.f.ok) || (ff.ok === best.f.ok && ff.cw > best.f.cw)) best = cand;
      if (ff.ok && ff.cw >= good) { pick = cand; break; }
    }
    var L = pick || best;
    if (L && !L.mini) {   // then the plates as wide as the middle allows at the same card size: a long name stays whole
      for (var w2 = Math.round(rem * SIZES[0][0]); w2 > L.pw; w2 -= Math.round(rem * .4)) {
        var r3 = ring(n, Wd, Ht, w2, L.ph, pad); if (!platesOk(r3, rem * .2, Wd, Ht)) continue;
        var f3 = bestCentre(r3, Wd, Ht, rem, o); if ((f3.ok || !L.f.ok) && f3.cw >= L.f.cw) { L = { pw: w2, ph: L.ph, mini: L.mini, kmax: L.kmax, rects: r3, f: f3 }; break; }
      }
    }
    if (!L) { var z = SIZES[SIZES.length - 1], pw2 = Math.round(rem * z[0]), ph2 = Math.round(rem * z[1]), r2 = ring(n, Wd, Ht, pw2, ph2, pad); L = { pw: pw2, ph: ph2, mini: true, kmax: z[3], rects: r2, f: bestCentre(r2, Wd, Ht, rem, o) }; }
    return L;
  }
  function layout(n, Wd, Ht, rem, o) {
    o = o || {};
    var L = pickLayout(n, Wd, Ht, rem, o), tight = false;
    /* a short table (a small phone under a big tray): a thinner middle (labels, chips and the banner band) rather than plates sitting on the cards */
    if (!L.f.ok) {
      var o2 = {}, kk; for (kk in o) o2[kk] = o[kk]; o2.lbl = .95; o2.chip = 1.9; o2.ban = 2.9; o2.good = 3.4;
      var L2 = pickLayout(n, Wd, Ht, rem, o2);
      if (L2.f.ok || L2.f.cw > L.f.cw) { L = L2; o = o2; tight = true; }
      if (!L.f.ok) {   // still not: no STOCK / DISCARD captions (the piles speak for themselves)
        var o3 = {}; for (kk in o2) o3[kk] = o2[kk]; o3.lbl = 0;
        var L3 = pickLayout(n, Wd, Ht, rem, o3);
        if (L3.f.ok || L3.f.cw > L.f.cw) { L = L3; o = o3; tight = 2; }
      }
    }
    var d = L.f, cx = Wd / 2, top = d.y0 + d.lblH;
    var geo = { tight: tight, W: Wd, H: Ht, rem: rem, pw: L.pw, ph: L.ph, mini: L.mini, kmax: L.kmax, cw: d.cw, ch: d.ch, gap: d.gap, cx: cx, rects: L.rects, y0: d.y0, lblY: d.y0, cardTop: top, ok: d.ok,
      chipY: top + d.ch + rem * .35, banY: top + d.ch + d.chipH + d.banH / 2, banH: d.banH,
      pStock: { x: cx - d.gap / 2 - d.cw, y: top, r: 0, k: 1 }, pTop: { x: cx + d.gap / 2, y: top, r: 0, k: 1 } };
    var bt = geo.banY - d.banH / 2, bb = geo.banY + d.banH / 2, lo2 = 0, hi2 = Wd;   // the banner is as wide as the free gap between the plates beside it
    L.rects.forEach(function (r) { if (r.y < bb + 2 && r.y + r.h > bt - 2) { if (r.x + r.w / 2 < cx) lo2 = Math.max(lo2, r.x + r.w + rem * .25); else hi2 = Math.min(hi2, r.x - rem * .25); } });
    var ct = top + d.ch, cb = top + d.ch + d.chipH, cl = 0, cr = Wd;   // the chips: as wide as the gap between the plates beside their band
    L.rects.forEach(function (r) { if (r.y < cb + 2 && r.y + r.h > ct - 2) { if (r.x + r.w / 2 < cx) cl = Math.max(cl, r.x + r.w + rem * .2); else cr = Math.min(cr, r.x - rem * .2); } });
    geo.chipW = Math.round(Math.max(rem * 8, Math.min(Wd - 8, 2 * Math.min(cx - cl, cr - cx))));
    geo.banW = Math.round(Math.max(rem * 9, Math.min(Wd * .94, rem * (o.bmax || 24), 2 * Math.min(cx - lo2, hi2 - cx))));
    return geo;
  }

  C8.Board = { VER: 1, vb: vb, SN: SN, GL: GL, LET: LET, WHYTXT: WHYTXT, SIZES: SIZES, plural: plural, clamp: clamp, seatAfter: seatAfter, sortHand: sortHand,
    publicOf: publicOf, copyPub: copyPub, emptyPub: emptyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, inferStart: inferStart, startPlan: startPlan,
    fxText: fxText, previewText: previewText, lineFor: lineFor, ring: ring, platesOk: platesOk, layout: layout };
  if (typeof module !== "undefined" && module.exports) module.exports = C8.Board;
})(typeof window !== "undefined" ? window : globalThis);
