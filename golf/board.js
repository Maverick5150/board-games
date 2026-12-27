/* GOLF - the solo page's table helpers (pure: no DOM, no clock; node loads this file too). window.Golf.Board, module.exports.
   The rules live in engine.js; this file holds what the page needs to SHOW a game: the public display state and the steps that change it (replayed from the engine's
   events and checked against the engine after every move), the words ("Swap into row 2, column 1"), the pairs and the column scores, and the table GEOMETRY:
   the person at the device has the big grid at the bottom, every other seat a smaller plate round the sides and the top, the stock / card in hand / discard pile in the
   middle. The helpers are ported from the Party table (firestick/games/golf.js, read only) so the two tables show a hole the same way.
   Public state D = {g:[[card|-1]], pile:[card], sn, cur, hold:{s,from,card}|null, out, pk:[n]}: every face-up card (-1 = face down), the whole discard pile, the stock size, the card
   in hand (its id only when it came from the discard pile: a stock card is shown by the page from the event, see step.seen), who is out, who still has cards to turn up. */
(function (g) {
  "use strict";
  var GF = g.Golf = g.Golf || {}, E = GF.Engine || (typeof require === "function" && typeof module !== "undefined" ? (function () { try { return require("./engine.js"); } catch (e) { return null; } })() : null);
  var MINUS = "−";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function num(v) { return v < 0 ? MINUS + (-v) : String(v); }
  function cellWords(i, cols) { return "row " + (((i / cols) | 0) + 1) + ", column " + (i % cols + 1); }
  function sn(id) { return E.isJoker(id) ? "Joker" : E.shortName(id); }   // the engine writes a Joker as "Jo" in its log; the page says Joker
  var RW = { 0: "Jokers", 2: "Twos", 3: "Threes", 4: "Fours", 5: "Fives", 6: "Sixes", 7: "Sevens", 8: "Eights", 9: "Nines", 10: "Tens", 11: "Jacks", 12: "Queens", 13: "Kings", 14: "Aces" };
  function rankWord(r) { return RW[r] || String(r); }
  function publicOf(G) {
    return { g: G.grid.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: G.discard.slice(), sn: G.stock.length, cur: G.cur,
      hold: G.ph === "place" ? { s: G.cur, from: G.from, card: G.from === "discard" ? G.drawn : -1 } : null, out: G.out, pk: G.pk.slice() };
  }
  function emptyPub(G, sn0) {
    return { g: G.grid.map(function (a) { return a.map(function () { return -1; }); }), pile: [], sn: sn0, cur: -1, hold: null, out: -1, pk: G.pk.map(function () { return 0; }) };
  }
  function copyPub(D) {
    return { g: D.g.map(function (a) { return a.slice(); }), pile: D.pile.slice(), sn: D.sn, cur: D.cur, hold: D.hold ? { s: D.hold.s, from: D.hold.from, card: D.hold.card } : null, out: D.out, pk: D.pk.slice() };
  }
  /* the differences between two public states (a list of words; [] = the same). cur is compared only when asked (it is meaningless between holes) */
  function pubDiff(a, b, withCur) {
    var d = [], s, i;
    for (s = 0; s < a.g.length; s++) for (i = 0; i < a.g[s].length; i++) if (a.g[s][i] !== b.g[s][i]) d.push("cell " + s + "/" + i + " " + a.g[s][i] + "/" + b.g[s][i]);
    if (a.pile.length !== b.pile.length) d.push("pile " + a.pile.length + "/" + b.pile.length);
    else for (i = 0; i < a.pile.length; i++) if (a.pile[i] !== b.pile[i]) { d.push("pile@" + i + " " + a.pile[i] + "/" + b.pile[i]); break; }
    if (a.sn !== b.sn) d.push("stock " + a.sn + "/" + b.sn);
    if (a.out !== b.out) d.push("out " + a.out + "/" + b.out);
    for (s = 0; s < a.pk.length; s++) if (a.pk[s] !== b.pk[s]) d.push("pk" + s + " " + a.pk[s] + "/" + b.pk[s]);
    var ha = a.hold, hb = b.hold;
    if (!!ha !== !!hb) d.push("hold " + JSON.stringify(ha) + "/" + JSON.stringify(hb));
    else if (ha && (ha.s !== hb.s || ha.from !== hb.from || ha.card !== hb.card)) d.push("hold " + JSON.stringify(ha) + "/" + JSON.stringify(hb));
    if (withCur && a.cur !== b.cur) d.push("cur " + a.cur + "/" + b.cur);
    return d;
  }
  /* turns still to be played once a seat is out: the seats from the current one up to (not including) the one that went out */
  function leftOf(D, n) { return D.out < 0 || D.cur < 0 || D.cur === D.out ? 0 : (D.out - D.cur + n) % n; }
  function applyStep(D, st) {
    var top;
    switch (st.k) {
      case "peek": D.g[st.s][st.i] = st.card; D.pk[st.s]--; break;
      case "draw": if (st.from === "stock") { D.sn--; D.hold = { s: st.s, from: "stock", card: -1 }; } else { D.pile.pop(); D.hold = { s: st.s, from: "discard", card: st.card }; } break;
      case "reshuffle": top = D.pile.pop(); D.pile = [top]; D.sn = st.n; break;
      case "swap": D.g[st.s][st.i] = st["in"]; D.pile.push(st.out); D.hold = null; break;
      case "discard": D.pile.push(st.card); D.hold = null; break;
      case "flip": D.g[st.s][st.i] = st.card; break;
      case "out": D.out = st.s; break;
      case "reveal": st.cards.forEach(function (c) { D.g[st.s][c.i] = c.card; }); break;
      case "turn": if (!D.pk.some(function (k) { return k > 0; })) D.cur = st.s; break;   // while seats still turn up cards the engine's turn events only name who is next to peek
    }
    return D;
  }
  /* the events of one move -> steps (a deal is not replayed here: the page deals card by card and then takes the engine's state). A step "draw" carries seen = the real card
     (the page shows a drawn card face up to everybody, as at a real table) although the public state keeps -1 for a stock draw. */
  function stepsFor(D, ev) {
    var W = copyPub(D), out = [];
    function push(st) { out.push(st); applyStep(W, st); }
    ev.forEach(function (e) {
      switch (e.k) {
        case "peek": push({ k: "peek", s: e.s, i: e.i, card: e.card }); break;
        case "draw": push({ k: "draw", s: e.s, from: e.from, card: e.from === "discard" ? e.card : -1, seen: e.card }); break;
        case "reshuffle": push({ k: "reshuffle", n: e.n }); break;
        case "swap": push({ k: "swap", s: e.s, i: e.i, out: e.out, "in": e["in"], was: e.was }); break;
        case "discard": push({ k: "discard", s: e.s, card: e.card }); break;
        case "flip": push({ k: "flip", s: e.s, i: e.i, card: e.card }); break;
        case "out": push({ k: "out", s: e.s, final: e.final }); break;
        case "reveal": push({ k: "reveal", s: e.s, cards: e.cards.map(function (c) { return { i: c.i, card: c.card }; }) }); break;
        case "cancel": push({ k: "cancel", s: e.s, col: e.col, cells: e.cells.slice(), rank: e.rank }); break;
        case "holeover": push({ k: "holeover", hole: e.hole, why: e.why, scores: e.scores.slice(), raw: e.raw.slice(), tot: e.tot.slice(), winners: e.winners.slice(), out: e.out }); break;
        case "over": push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places }); break;
        case "turn": push({ k: "turn", s: e.s }); break;
      }
    });
    return out;
  }
  /* newGame() does not hand back the events of hole 1; inferStart() rebuilds them from the state (a deal MOVE hands back the real ones) */
  function inferStart(G) {
    var ev = [{ k: "deal", hole: G.hole, dealer: G.dealer, first: G.first, per: G.cells, peek: E.peekCount(G.o) }];
    if (G.o.start === "turn") ev.push({ k: "start", card: E.topOf(G) });
    ev.push({ k: "turn", s: G.ph === "peek" ? E.need(G)[0] : G.cur });
    return ev;
  }
  /* the equal cards that cancel RIGHT NOW among the face-up cards of one grid (cs = card id or -1 per cell): [{cells, col, rank}] (a cue only: the engine scores at the end) */
  function pairsOf(o, cs) {
    var out = [], i, j, r;
    if (o.version === "six" && o.pairs === "anywhere") {
      var by = {};
      for (i = 0; i < cs.length; i++) if (cs[i] >= 0) { r = E.rank(cs[i]); (by[r] || (by[r] = [])).push(i); }
      Object.keys(by).forEach(function (k) { var a = by[k]; for (j = 0; j + 1 < a.length; j += 2) out.push({ cells: [a[j], a[j + 1]], col: -1, rank: +k }); });
      out.sort(function (x, y) { return x.cells[0] - y.cells[0]; });
      return out;
    }
    var L = E.linesOf(o), ok;
    L.forEach(function (ln) {
      ok = true; r = cs[ln.cells[0]] >= 0 ? E.rank(cs[ln.cells[0]]) : -1;
      for (j = 0; j < ln.cells.length && ok; j++) { var c = cs[ln.cells[j]]; if (c < 0 || E.rank(c) !== r) ok = false; }
      if (ok) out.push({ cells: ln.cells.slice(), col: ln.col, rank: r });
    });
    return out;
  }
  /* the score of each column of a finished grid: the cards that cancelled count 0 (cancels = [{cells}] of that seat); the columns add up to the grid's raw score */
  function colScores(o, cs, cancels, cols) {
    var vt = E.valTable(o), gone = {}, out = [], c, i;
    (cancels || []).forEach(function (cn) { cn.cells.forEach(function (x) { gone[x] = 1; }); });
    for (c = 0; c < cols; c++) out.push(0);
    for (i = 0; i < cs.length; i++) if (!gone[i]) out[i % cols] += vt[cs[i] % 54];
    return out;
  }
  /* the one line the status and the log show for the move that was just played: {t, s, k} */
  function lineFor(ev, nm, cols) {
    var dl = null, draw = null, swap = null, disc = null, flip = null, out = null, ho = null, ov = null, rs = null, pk = null, subs = [];
    ev.forEach(function (e) {
      if (e.k === "deal") dl = e; else if (e.k === "draw") draw = e; else if (e.k === "swap") swap = e; else if (e.k === "discard") disc = e; else if (e.k === "flip") flip = e;
      else if (e.k === "out") out = e; else if (e.k === "holeover") ho = e; else if (e.k === "over") ov = e; else if (e.k === "reshuffle") rs = e; else if (e.k === "peek") pk = e;
    });
    var names = function (a) { return a.map(nm).join(" and "); };
    if (dl) return { t: "Hole " + dl.hole + ": " + nm(dl.dealer) + " deals", s: dl.peek > 0 ? "Everyone turns up " + plural(dl.peek, "card") : nm(dl.first) + " plays first", k: "calm" };
    if (ov && ho) return { t: names(ov.winners) + (ov.winners.length > 1 ? " tie for the win" : " wins the game"), s: "Hole " + ho.hole + " is over", k: "win" };
    if (swap) {
      if (out) subs.push("every card is face up: one more turn each");
      return { t: nm(swap.s) + " swapped in the " + sn(swap["in"]), s: [cellWords(swap.i, cols) + " · the " + sn(swap.out) + (swap.was === "down" ? " (it was face down)" : "") + " is discarded"].concat(subs).join(" · "), k: "" };
    }
    if (flip) { if (out) subs.push("everyone else has one more turn"); return { t: nm(flip.s) + " discarded the " + sn(disc.card), s: ["turned up the " + sn(flip.card) + " (" + cellWords(flip.i, cols) + ")"].concat(subs).join(" · "), k: "" }; }
    if (disc) return { t: nm(disc.s) + " discarded the " + sn(disc.card), s: "", k: "" };
    if (ho) return { t: "Hole " + ho.hole + " over", s: names(ho.winners) + " scored the least (" + num(Math.min.apply(null, ho.scores)) + ")", k: "win" };
    if (draw) return { t: draw.from === "stock" ? nm(draw.s) + " drew the " + sn(draw.card) + " from the stock" : nm(draw.s) + " took the " + sn(draw.card) + " from the discard pile", s: rs ? "The stock was reshuffled" : "", k: "calm" };
    if (pk) return { t: nm(pk.s) + " turned up the " + sn(pk.card), s: "", k: "calm" };
    return null;
  }
  /* a few facts for the end of the game */
  function factsFor(G) {
    var out = [], best = null, s, h;
    for (h = 0; h < G.hs.length; h++) for (s = 0; s < G.n; s++) if (!best || G.hs[h][s] < best.v) best = { v: G.hs[h][s], s: s, h: h + 1 };
    if (best) out.push("Lowest hole: " + G.players[best.s].name + ", " + num(best.v) + " (hole " + best.h + ")");
    function most(key, label, unit) {
      var m = 0, who = []; G.players.forEach(function (p, i) { var v = p.st[key]; if (v > m) { m = v; who = [i]; } else if (v === m && v > 0) who.push(i); });
      if (m > 0) out.push(label + ": " + who.map(function (i) { return G.players[i].name; }).join(" & ") + " (" + plural(m, unit) + ")");
    }
    most("cancels", "Most pairs made", "pair"); most("wins", "Most holes won", "hole"); most("outs", "Went out most often", "time");
    return out.slice(0, 4);
  }
  /* the words for the card the person has picked: the big button's label and caption. s = the seat, i = the picked cell (the held card is G.drawn). Only what the seat may know:
     a face-down cell is never named. {label, cap, pair (text or ""), last (bool: it is the last face-down card)} */
  function swapWords(G, s, i) {
    var up = G.grid[s][i].up, cols = G.cols, old = G.grid[s][i].card, held = G.drawn, o = G.o, down = E.downCount ? E.downCount(G, s) : 0, w = { label: "", cap: "", pair: "", last: false };
    if (up) { w.label = "Swap into " + cellWords(i, cols); w.cap = "replaces the " + E.cardName(old); }
    else { w.label = "Swap into a face-down card"; w.cap = cellWords(i, cols) + " · the old card goes on the discard pile"; }
    var cs = G.grid[s].map(function (x) { return x.up ? x.card : -1; }), before = pairsOf(o, cs).length;
    cs[i] = held; var after = pairsOf(o, cs).filter(function (p) { return p.cells.indexOf(i) >= 0; });
    if (after.length && pairsOf(o, cs).length > before) w.pair = "makes " + (o.version === "nine" ? "a line" : "a pair") + " of " + rankWord(E.rank(held)) + ": it scores 0";
    if (!up && down === 1) { w.last = true; w.cap = "Your last face-down card: you go out" + (o.lastTurn === "none" ? "" : ", everyone else has one more turn"); }
    return w;
  }

  /* ================= the table geometry =================
     A plate = a header (token, name, total), the grid, a footer (status or the column scores). The person at the device ("me", position 0) has the big plate in the bottom row,
     centred; the other seats take positions 1..n-1 clockwise: bottom row left of me (nearest me first), up the left side, along the top, down the right side, bottom row right of me.
     Every way to split the others into those five groups is tried at every pair of card widths; the biggest cards that leave room for the middle win. */
  var COMPACT = false;   // layout() sets it for its second try: thinner plate headers, no footer line under the tiny plates
  var CWO = [4.6, 4.2, 3.8, 3.45, 3.15, 2.9, 2.7, 2.5, 2.3, 2.1, 1.95, 1.8, 1.65, 1.5, 1.4, 1.3, 1.2, 1.1, 1.0, .9, .8, .7, .6];   // other seats' card width, rem
  var CWM = [6.4, 5.8, 5.3, 4.85, 4.45, 4.1, 3.8, 3.5, 3.25, 3.0, 2.8, 2.6, 2.4, 2.2, 2.0, 1.8, 1.6];             // my card width, rem
  function dims(cw, rows, cols, rem, me) {
    var gap = Math.max(2, Math.round(cw * .07)), pad = Math.max(3, Math.round(cw * .07)), chg = Math.round(cw * 1.42);
    var gw = cols * cw + (cols - 1) * gap, gh = rows * chg + (rows - 1) * gap, tiny = cw < rem * 1.6, hd = Math.round(rem * (me ? (COMPACT ? 1.6 : 1.9) : tiny ? (COMPACT ? 1.05 : 1.3) : (COMPACT ? 1.3 : 1.45))), ft = Math.round(rem * (me ? (COMPACT ? 1.3 : 1.5) : tiny ? (COMPACT ? 0 : 1.15) : (COMPACT ? 1 : 1.25)));
    var pw = Math.max(gw + 2 * pad + 2, Math.round(rem * (me ? (cw < rem * 2.4 ? 6.4 : 8.4) : tiny ? 2.5 : 3.7)));
    return { cwg: cw, gap: gap, pad: pad, chg: chg, gw: gw, gh: gh, hd: hd, ft: ft, pw: pw, ph: hd + gh + ft + 2 * pad, narrow: !me && pw < rem * 6.4, tiny: tiny };
  }
  function arrange(n, b, l, t, r, dm, dO, W, H, m, gp) {
    // b = [bl, br]; the others: bl + br + l + t + r = n - 1
    var bl = b[0], br = b[1], phm = dm.ph, y1 = H - m - phm - gp, y0 = t ? m + dO.ph + gp : m, bandH = y1 - y0, k, out = new Array(n), at;
    if (bandH < 40) return null;
    var halfFree = W / 2 - dm.pw / 2 - gp - m;
    if (bl && bl * dO.pw + (bl - 1) * gp > halfFree) return null;
    if (br && br * dO.pw + (br - 1) * gp > halfFree) return null;
    if (t && t * dO.pw + (t - 1) * gp > W - 2 * m) return null;
    if (l && l * dO.ph + (l - 1) * gp > bandH) return null;
    if (r && r * dO.ph + (r - 1) * gp > bandH) return null;
    out[0] = { x: Math.round(W / 2 - dm.pw / 2), y: H - m - phm, w: dm.pw, h: phm, me: true, d: dm };
    at = 1;
    var spanL = W / 2 - dm.pw / 2 - gp - m, slotL = bl ? spanL / bl : 0;
    for (k = bl - 1; k >= 0; k--) out[at++] = { x: Math.round(m + slotL * (k + .5) - dO.pw / 2), y: H - m - dO.ph, w: dO.pw, h: dO.ph, d: dO };
    for (k = 0; k < l; k++) out[at++] = { x: m, y: Math.round(y1 - (bandH / l) * (k + .5) - dO.ph / 2), w: dO.pw, h: dO.ph, d: dO };
    for (k = 0; k < t; k++) out[at++] = { x: Math.round(m + ((W - 2 * m) / t) * (k + .5) - dO.pw / 2), y: m, w: dO.pw, h: dO.ph, d: dO };
    for (k = 0; k < r; k++) out[at++] = { x: W - m - dO.pw, y: Math.round(y0 + (bandH / r) * (k + .5) - dO.ph / 2), w: dO.pw, h: dO.ph, d: dO };
    var spanR = W / 2 - dm.pw / 2 - gp - m, slotR = br ? spanR / br : 0;
    for (k = 0; k < br; k++) out[at++] = { x: Math.round(W - m - slotR * (k + .5) - dO.pw / 2), y: H - m - dO.ph, w: dO.pw, h: dO.ph, d: dO };
    return { rects: out, region: { x0: l ? m + dO.pw + gp : m, x1: r ? W - m - dO.pw - gp : W - m, y0: y0, y1: y1 } };
  }
  function centreFit(region, rem, cwmax, o, relax) {
    var W2 = region.x1 - region.x0, H2 = region.y1 - region.y0, lblH = Math.round(rem * (o.tv ? 1.55 : 1.2)), banH = Math.round(rem * (o.tv ? 2.3 : 1.9)), lo = Math.floor(rem * (relax === 2 ? 1.5 : relax === 1 ? 2.1 : o.tv ? 2.4 : 2.75)), hi = Math.floor(Math.min(rem * 6.2, cwmax));
    var c = Math.min(hi, Math.floor((H2 - lblH - banH - rem * .3) / 1.42), Math.floor(W2 / 3.7));
    if (c < lo) return null;
    return { cwc: c, lblH: lblH, banH: banH };
  }
  /* the last resort: the other seats in rows across the top (as many rows as they need), mine at the bottom, the middle between */
  function flowArrange(n, dm, dO, W, H, m, gp) {
    var others = n - 1, perRow = Math.max(1, Math.floor((W - 2 * m + gp) / (dO.pw + gp))), rows = Math.ceil(others / perRow), out = new Array(n), k, y0, y1;
    y1 = H - m - dm.ph - gp; y0 = m + rows * dO.ph + (rows - 1) * gp + gp;
    if (y1 - y0 < 30 || dm.pw > W - 2 * m) return null;
    out[0] = { x: Math.round(W / 2 - dm.pw / 2), y: H - m - dm.ph, w: dm.pw, h: dm.ph, me: true, d: dm };
    for (k = 0; k < others; k++) {
      var r = (k / perRow) | 0, c = k % perRow, cnt = Math.min(perRow, others - r * perRow), rowW = cnt * dO.pw + (cnt - 1) * gp;
      out[k + 1] = { x: Math.round(W / 2 - rowW / 2 + c * (dO.pw + gp)), y: m + r * (dO.ph + gp), w: dO.pw, h: dO.ph, d: dO };
    }
    return { rects: out, region: { x0: m, x1: W - m, y0: y0, y1: y1 } };
  }
  /* layout(n, W, H, rem, {rows, cols, tv}) -> GEO. W x H = the table's size in px. Never throws; GEO.bad = nothing fitted at any size (the plates overlap). */
  function layout(n, W, H, rem, o) {
    o = o || {}; var rows = o.rows || 2, cols = o.cols || 3, m = Math.round(rem * .45), gp = Math.max(4, Math.round(rem * .4)), others = n - 1, best = null, ci, mi, bl, br, l, t, r;
    var minMine = o.tv ? 0 : 44, tryMine = CWM.map(function (v) { return Math.round(v * rem); }), tier, cwo, dO, cwm, dm, ar, cf, score;
    var pass;
    for (pass = 0; pass < 2 && !best; pass++) { COMPACT = pass === 1; for (tier = 0; tier < 3 && !best; tier++) {
      for (ci = 0; ci < CWO.length; ci++) {
        cwo = Math.round(CWO[ci] * rem); dO = dims(cwo, rows, cols, rem, false);
        for (mi = 0; mi < tryMine.length; mi++) {
          cwm = tryMine[mi]; if (cwm < cwo || (tier === 0 && cwm < minMine)) continue;
          dm = dims(cwm, rows, cols, rem, true);
          for (bl = 0; bl <= Math.min(others, 4); bl++) for (br = 0; br <= Math.min(others - bl, 4); br++) for (l = 0; l <= Math.min(others - bl - br, 4); l++) for (r = 0; r <= Math.min(others - bl - br - l, 4); r++) {
            t = others - bl - br - l - r; if (t < 0 || t > 6) continue;
            ar = arrange(n, [bl, br], l, t, r, dm, dO, W, H, m, gp); if (!ar) continue;
            cf = centreFit(ar.region, rem, rem * 6.2, o, tier); if (!cf) continue;
            score = cwo * 2 + Math.min(cwm, cwo * 2.6) + Math.min(cf.cwc, cwm * 1.1) * 1.1 - (l + r) * 3 - Math.abs(bl - br) * .5;
            if (!best || score > best.score) best = { score: score, ar: ar, cf: cf, dm: dm, dO: dO, cwm: cwm, cwo: cwo, tpl: [bl, l, t, r, br] };
          }
        }
      }
    } }
    var bad = false;
    if (!best) {   // rows of plates across the top, smaller and smaller cards until it all fits
      for (ci = CWO.length - 1; ci >= 0 && !best; ci--) {
        cwo = Math.round(CWO[ci] * rem); dO = dims(cwo, rows, cols, rem, false);
        for (mi = tryMine.length - 1; mi >= 0 && !best; mi--) {
          cwm = tryMine[mi]; if (cwm < cwo) continue; dm = dims(cwm, rows, cols, rem, true);
          ar = flowArrange(n, dm, dO, W, H, m, gp); if (!ar) continue;
          cf = centreFit(ar.region, rem, rem * 6.2, o, 2); if (!cf) continue;
          best = { score: 0, ar: ar, cf: cf, dm: dm, dO: dO, cwm: cwm, cwo: cwo, tpl: [0, 0, others, 0, 0], flow: true };
        }
      }
    }
    if (!best) {   // nothing fits at any size: the smallest plates in a heap (never happens at the sizes the page supports)
      bad = true; var d1 = dims(Math.round(CWO[CWO.length - 1] * rem), rows, cols, rem, false), dm1 = dims(Math.round(CWM[CWM.length - 1] * rem), rows, cols, rem, true), rr = [], q;
      rr.push({ x: Math.round(W / 2 - dm1.pw / 2), y: H - m - dm1.ph, w: dm1.pw, h: dm1.ph, me: true, d: dm1 });
      for (q = 1; q < n; q++) rr.push({ x: Math.round((W - d1.pw) * ((q - 1) % 4) / 3), y: q <= 4 ? m : Math.round(m + d1.ph + gp), w: d1.pw, h: d1.ph, d: d1 });
      var rg = { x0: m, x1: W - m, y0: Math.round(m + 2 * d1.ph + gp), y1: H - m - dm1.ph - gp };
      var cf1 = centreFit(rg, rem, rem * 6, o, 2) || { cwc: Math.max(16, Math.floor(rem * 1.5)), lblH: Math.round(rem * 1.2), banH: Math.round(rem * 1.9) };
      best = { ar: { rects: rr, region: rg }, cf: cf1, dm: dm1, dO: d1, cwm: dm1.cwg, cwo: d1.cwg, tpl: [0, 0, Math.min(4, n - 1), 0, 0] };
    }
    var rg2 = best.ar.region, cf2 = best.cf, cwc = cf2.cwc, chc = Math.round(cwc * 1.42), gapc = Math.round(cwc * .42);
    var total = cf2.lblH + chc + cf2.banH + Math.round(rem * .3), cy0 = Math.round(rg2.y0 + Math.max(0, (rg2.y1 - rg2.y0 - total) / 2)), cx = Math.round((rg2.x0 + rg2.x1) / 2);
    var pitch = Math.max(cwc + gapc, Math.min(Math.round(rem * 9.4), Math.floor((rg2.x1 - rg2.x0 - cwc) / 2) - Math.round(rem * .3))), x0 = Math.round(cx - (cwc + 2 * pitch) / 2);
    return { W: W, H: H, rem: rem, n: n, rows: rows, cols: cols, seats: best.ar.rects, region: rg2, tpl: best.tpl, bad: bad, flow: !!best.flow, cwm: best.cwm, cwo: best.cwo, cwc: cwc, chc: chc, gapc: gapc, cx: cx,
      lblY: cy0, lblH: cf2.lblH, banH: cf2.banH, banY: cy0 + cf2.lblH + chc + Math.round(rem * .3) + Math.round(cf2.banH / 2),
      pStock: { x: x0, y: cy0 + cf2.lblH }, pHold: { x: x0 + pitch, y: cy0 + cf2.lblH }, pDisc: { x: x0 + 2 * pitch, y: cy0 + cf2.lblH }, pitch: pitch };
  }
  /* where cell i of the plate at position pos sits (a card's top-left, px in the table) */
  function cellPos(geo, pos, i) {
    var rc = geo.seats[pos], d = rc.d, col = i % geo.cols, row = (i / geo.cols) | 0;
    return { x: rc.x + Math.round((rc.w - d.gw) / 2) + col * (d.cwg + d.gap), y: rc.y + d.hd + d.pad + row * (d.chg + d.gap) };
  }

  var B = { rankWord: rankWord, plural: plural, num: num, cellWords: cellWords, publicOf: publicOf, emptyPub: emptyPub, copyPub: copyPub, pubDiff: pubDiff, leftOf: leftOf, applyStep: applyStep, stepsFor: stepsFor,
    inferStart: inferStart, pairsOf: pairsOf, colScores: colScores, lineFor: lineFor, factsFor: factsFor, swapWords: swapWords, layout: layout, cellPos: cellPos, dims: dims, MINUS: MINUS };
  GF.Board = B;
  if (typeof module !== "undefined" && module.exports) module.exports = B;
})(typeof window !== "undefined" ? window : globalThis);
