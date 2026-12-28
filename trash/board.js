/* TRASH - the solo page's table helpers (pure: no DOM, no clock; node loads this file too). window.Trash.Board, module.exports.
   The rules live in engine.js; this file holds what the page needs to SHOW a game: the public display state and the steps that change it (replayed from the engine's events and
   checked against the engine after every move), the words ("Mia wins the round and plays the next with 6 cards", "Put the Jack in slot 6") and the table GEOMETRY: the person at the
   device has the big layout at the bottom, every other seat a smaller plate round the sides and the top, the stock / card in hand / discard pile in the middle.
   The word and step helpers are ported from the Party table (firestick/games/trash.js, read only) so the two tables show a round the same way; the geometry is the Golf page's
   (golf/board.js) with layouts of different sizes (ten slots down to one, rows of five) and a label row under each card.
   Public state D = {g:[[card|-1]], pile:[card], sn, cur, hold:{s,from,card}|null, out}: every face-up card (-1 = face down) of every layout (a layout's length is its size), the whole
   discard pile, the stock size, the card in hand (face up and public the moment it is drawn), the seat that went out. */
(function (g) {
  "use strict";
  var TR = g.Trash = g.Trash || {}, E = TR.Engine || (typeof require === "function" && typeof module !== "undefined" ? (function () { try { return require("./engine.js"); } catch (e) { return null; } })() : null);
  var COLS = 5;
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function sn(id) { return E.isJoker(id) ? "Joker" : E.shortName(id); }
  function slotLabel(i) { return i === 0 ? "A" : String(i + 1); }
  function slotWords(i) { return "slot " + (i + 1) + (i === 0 ? " (Ace)" : ""); }
  function joinNames(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function wildRanks(o) { return o.wild === "face" ? [11, 12, 13] : o.version === "kings" ? [13] : [11]; }
  function roundsOf(o) { return o.length.charAt(0) === "d" ? +o.length.slice(1) : 0; }
  var RW = { 0: "Joker", 11: "Jack", 12: "Queen", 13: "King", 14: "Ace" };
  function cardWord(id) { var r = E.rank(id); return RW[r] || String(r); }   // "Jack", "7": the card's name without its suit
  function publicOf(G) {
    return { g: G.grid.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: G.discard.slice(), sn: G.stock.length, cur: G.cur,
      hold: G.ph === "place" ? { s: G.cur, from: G.from, card: G.held } : null, out: G.out };
  }
  function emptyPub(G, sn0) {
    return { g: G.grid.map(function () { return []; }), pile: [], sn: sn0, cur: -1, hold: null, out: -1 };
  }
  function copyPub(D) {
    return { g: D.g.map(function (a) { return a.slice(); }), pile: D.pile.slice(), sn: D.sn, cur: D.cur, hold: D.hold ? { s: D.hold.s, from: D.hold.from, card: D.hold.card } : null, out: D.out };
  }
  /* the differences between two public states (a list of words; [] = the same). cur is compared only when asked (it is meaningless between rounds) */
  function pubDiff(a, b, withCur) {
    var d = [], s, i;
    if (a.g.length !== b.g.length) d.push("seats " + a.g.length + "/" + b.g.length);
    else for (s = 0; s < a.g.length; s++) {
      if (a.g[s].length !== b.g[s].length) d.push("size " + s + " " + a.g[s].length + "/" + b.g[s].length);
      else for (i = 0; i < a.g[s].length; i++) if (a.g[s][i] !== b.g[s][i]) d.push("slot " + s + "/" + i + " " + a.g[s][i] + "/" + b.g[s][i]);
    }
    if (a.pile.length !== b.pile.length) d.push("pile " + a.pile.length + "/" + b.pile.length);
    else for (i = 0; i < a.pile.length; i++) if (a.pile[i] !== b.pile[i]) { d.push("pile@" + i + " " + a.pile[i] + "/" + b.pile[i]); break; }
    if (a.sn !== b.sn) d.push("stock " + a.sn + "/" + b.sn);
    if (a.out !== b.out) d.push("out " + a.out + "/" + b.out);
    var ha = a.hold, hb = b.hold;
    if (!!ha !== !!hb) d.push("hold " + JSON.stringify(ha) + "/" + JSON.stringify(hb));
    else if (ha && (ha.s !== hb.s || ha.from !== hb.from || ha.card !== hb.card)) d.push("hold " + JSON.stringify(ha) + "/" + JSON.stringify(hb));
    if (withCur && a.cur !== b.cur) d.push("cur " + a.cur + "/" + b.cur);
    return d;
  }
  /* one step changes the displayed public state; stepsFor() turns the events of one move into steps, applyStep() plays one step on a state.
     A DEAL is not replayed here (the page deals the cards one by one and then takes the engine's state). Every card of a draw is public (stock or pile). */
  function applyStep(D, st) {
    var top;
    switch (st.k) {
      case "draw": if (st.from === "stock") D.sn--; else D.pile.pop(); D.hold = { s: st.s, from: st.from, card: st.card }; break;
      case "reshuffle": top = D.pile.pop(); D.pile = [top]; D.sn = st.n; break;
      case "place": D.g[st.s][st.slot] = st.card; D.hold = { s: st.s, from: D.hold ? D.hold.from : "", card: st.revealed }; break;
      case "discard": D.pile.push(st.card); D.hold = null; break;
      case "out": D.out = st.s; break;
      case "reveal": st.cards.forEach(function (c) { D.g[st.s][c.i] = c.card; }); break;
      case "turn": D.cur = st.s; break;
    }
    return D;
  }
  function stepsFor(D, ev) {
    var W = copyPub(D), out = [];
    function push(st) { out.push(st); applyStep(W, st); }
    ev.forEach(function (e) {
      switch (e.k) {
        case "draw": push({ k: "draw", s: e.s, from: e.from, card: e.card }); break;
        case "reshuffle": push({ k: "reshuffle", n: e.n }); break;
        case "place": push({ k: "place", s: e.s, slot: e.slot, card: e.card, revealed: e.revealed, was: e.was }); break;
        case "discard": push({ k: "discard", s: e.s, card: e.card, end: !!e.end }); break;
        case "out": push({ k: "out", s: e.s, final: e.final }); break;
        case "done": push({ k: "done", s: e.s }); break;
        case "reveal": push({ k: "reveal", s: e.s, cards: e.cards.map(function (c) { return { i: c.i, card: c.card }; }), correct: !!e.correct }); break;
        case "roundover": push({ k: "roundover", round: e.round, why: e.why, win: e.win.slice(), sz: e.sz.slice(), nsz: e.nsz.slice(), out: e.out }); break;
        case "over": push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places }); break;
        case "turn": push({ k: "turn", s: e.s }); break;
      }
    });
    return out;
  }
  /* newGame() does not hand back the events of round 1; inferStart() rebuilds them from the state (a deal MOVE hands back the real ones) */
  function inferStart(G) {
    var ev = [{ k: "deal", round: G.round, first: G.first, dealer: G.dealer, sz: G.sz.slice(), nd: G.nd }];
    if (G.o.start === "turn") ev.push({ k: "start", card: E.topOf(G) });
    ev.push({ k: "turn", s: G.cur });
    return ev;
  }
  /* "Mia has 6 cards, the others 10": who starts the round with fewer than ten */
  function sizesLine(sz, nm) {
    var mx = Math.max.apply(null, sz), small = [], i;
    for (i = 0; i < sz.length; i++) if (sz[i] < mx) small.push(i);
    if (!small.length) return "Everyone has " + plural(mx, "card");
    var by = {}; small.forEach(function (s) { (by[sz[s]] = by[sz[s]] || []).push(s); });
    return Object.keys(by).sort(function (a, b) { return a - b; }).map(function (k) { return joinNames(by[k].map(nm)) + (many(by[k], nm) ? " have " : " has ") + plural(+k, "card"); }).join(", ") + (mx === 1 ? "" : ", the others " + mx);
  }
  /* the verb for a list of seats: "You" and groups take the plural form ("You win", "Mia and Eli win"), one other name the singular ("Mia wins") */
  function many(list, nm) { return list.length > 1 || (list.length === 1 && nm(list[0]) === "You"); }
  /* the end-of-round words: {t: "Mia wins the round", s: "and plays the next with 6 cards", full: both} (ro = the roundover event or the engine's rd) */
  function roundLine(ro, nm, o) {
    var w = ro.win || [], who = joinNames(w.map(nm)), t, s, i, parts = [];
    if (!w.length) return { t: "Nobody finished a layout", s: ro.why === "stock" ? "The stock ran out, so the round is over" : "The round was stopped", full: ro.why === "stock" ? "Nobody finished a layout: the stock ran out" : "Nobody finished a layout" };
    t = who + (many(w, nm) ? " win the round" : " wins the round");
    if (o && o.shrink === "losers") s = "and everyone else plays the next with one card fewer";
    else {
      for (i = 0; i < w.length; i++) parts.push(plural(ro.nsz[w[i]], "card"));
      var same = parts.every(function (p) { return p === parts[0]; });
      s = "and " + (many(w, nm) ? "play" : "plays") + " the next with " + (same ? parts[0] : joinNames(w.map(function (x) { return plural(ro.nsz[x], "card") + " (" + nm(x) + ")"; })));
    }
    return { t: t, s: s, full: t + " " + s };
  }
  /* the one line the status and the log show for the move that was just played: {t, s, k} */
  function lineFor(ev, nm, o) {
    var dl = null, draw = null, place = null, disc = null, out = null, ro = null, ov = null, rs = null;
    ev.forEach(function (e) {
      if (e.k === "deal") dl = e; else if (e.k === "draw") draw = e; else if (e.k === "place") place = e; else if (e.k === "discard") disc = e; else if (e.k === "out") out = e;
      else if (e.k === "roundover") ro = e; else if (e.k === "over") ov = e; else if (e.k === "reshuffle") rs = e;
    });
    if (dl) return { t: "Round " + dl.round + ": " + nm(dl.first) + (many([dl.first], nm) ? " play first" : " plays first"), s: sizesLine(dl.sz, nm), k: "calm" };
    if (ov) return { t: joinNames(ov.winners.map(nm)) + (many(ov.winners, nm) ? " win the game" : " wins the game"), s: ro ? roundLine(ro, nm, o).full : "", k: "win" };
    if (ro) { var rl = roundLine(ro, nm, o); return { t: rl.t, s: rl.s, k: ro.win.length ? "win" : "calm" }; }
    if (place) {
      var tail = out ? " Every slot is face up: " + nm(out.s) + (many([out.s], nm) ? " are OUT." : " is OUT.") : "";
      return { t: nm(place.s) + " put the " + sn(place.card) + " in " + slotWords(place.slot), s: (place.was === "down" ? "and turned up the " + sn(place.revealed) : "replacing the " + sn(place.revealed) + " (a wild card)") + (disc && disc.end ? "." + tail : ""), k: out ? "bad" : "" };
    }
    if (disc) return { t: nm(disc.s) + " discarded the " + sn(disc.card), s: "It does not fit, so the turn passes", k: "" };
    if (draw) return { t: draw.from === "stock" ? nm(draw.s) + " drew the " + sn(draw.card) + " from the stock" : nm(draw.s) + " took the " + sn(draw.card) + " from the discard pile", s: rs ? "The stock was reshuffled" : "", k: "calm" };
    return null;
  }
  /* a few facts for the end of the game */
  function factsFor(G) {
    var out = [];
    out.push(plural(G.hist.length, "round") + " played");
    function most(key, label, unit) {
      var best = 0, who = []; G.players.forEach(function (p, i) { var v = p.st[key]; if (v > best) { best = v; who = [i]; } else if (v === best && v > 0) who.push(i); });
      if (best > 0) out.push(label + ": " + who.map(function (i) { return G.players[i].name; }).join(" & ") + " (" + (unit ? plural(best, unit) : best) + ")");
    }
    most("longest", "Longest turn", "card"); most("wilds", "Most wild cards played", "card"); most("wins", "Most rounds won", "round");
    return out.slice(0, 4);
  }
  /* what a forced step is, in words: the card in hand and where it goes ("the 7♥ goes to slot 7") */
  function forcedWords(G, m) {
    var c = G.held, w = E.isWild(G.o, c);
    if (m.t === "discard") return "the " + sn(c) + " does not fit: it goes on the discard pile";
    if (w) return "the " + sn(c) + " is wild: it goes to " + slotWords(m.slot) + ", the last face-down slot";
    var up = G.grid[G.cur] && G.grid[G.cur][m.slot] && G.grid[G.cur][m.slot].up;
    return "the " + sn(c) + " goes to " + slotWords(m.slot) + (up ? ", replacing a wild card" : "");
  }
  /* the words for a wild card the person has picked a slot for: the big button's label and caption (only what the seat may know: a face-down card is never named) */
  function placeWords(G, s, slot) {
    var c = G.held, nm = cardWord(c), down = E.downCount(G, s);
    return { label: "Put the " + nm + " in " + slotWords(slot).replace(" (Ace)", ""), cap: down === 1 ? "your last face-down slot: the round is yours" : "turns up slot " + (slot + 1) + ", then you play that card", last: down === 1 };
  }
  /* what the card on top of the discard pile would do for seat s, in words: "fits slot 7", "wild", "no slot" */
  function pileWords(G, s) {
    var t = E.topOf(G); if (t < 0) return "";
    if (E.isWild(G.o, t)) return "wild";
    var sl = E.placeSlots(G, s, t); return sl.length ? "fits " + slotWords(sl[0]).replace(" (Ace)", "") : "fits no slot, so your turn ends";
  }

  /* ================= the table geometry =================
     A plate = a header (token, name, cards left), the layout (rows of five, each card with a label row under it when the cards are big enough), a footer (status text).
     The person at the device ("me", position 0) has the big plate in the bottom row, centred; the other seats take positions 1..n-1 clockwise: bottom row left of me (nearest me first), up the
     left side, along the top, down the right side, bottom row right of me. Every way to split the others into those five groups is tried at every pair of card widths; the biggest cards that
     leave room for the middle win. All plates are as big as the biggest layout of the round (rows x cols): a layout of fewer cards is drawn top-left aligned in its plate. */
  var COMPACT = false;   // layout() sets it for its second try: thinner plate headers, no footer line under the tiny plates
  var LBL = 1.05;   // the label row under a card, rem: layout() makes it 1.4 on the TV (16 px labels there)
  var CWO = [4.6, 4.2, 3.8, 3.45, 3.15, 2.9, 2.7, 2.5, 2.3, 2.1, 1.95, 1.8, 1.65, 1.5, 1.4, 1.3, 1.2, 1.1, 1.0, .9, .8, .7];   // other seats' card width, rem
  var CWM = [6.4, 5.8, 5.3, 4.85, 4.45, 4.1, 3.8, 3.5, 3.25, 3.0, 2.8, 2.6, 2.4, 2.2, 2.0, 1.8, 1.6];             // my card width, rem
  function dims(cw, rows, cols, rem, me) {
    var gap = Math.max(2, Math.round(cw * .07)), pad = Math.max(3, Math.round(cw * .07)), ch = Math.round(cw * 1.42), lbl = cw >= rem * 2.2 ? Math.round(rem * LBL) : 0, rowh = ch + lbl;
    var gw = cols * cw + (cols - 1) * gap, gh = rows * rowh + (rows - 1) * gap, tiny = cw < rem * 1.6;
    var hd = Math.round(rem * (me ? (COMPACT ? 1.6 : 1.9) : tiny ? (COMPACT ? 1.05 : 1.3) : (COMPACT ? 1.3 : 1.45))), ft = Math.round(rem * (me ? (COMPACT ? 1.3 : 1.5) : tiny ? (COMPACT ? 0 : 1.15) : (COMPACT ? 1 : 1.25)));
    var pw = Math.max(gw + 2 * pad + 2, Math.round(rem * (me ? (cw < rem * 2.4 ? 6.4 : 8.4) : tiny ? 2.5 : 3.7)));
    return { cwg: cw, gap: gap, pad: pad, ch: ch, lbl: lbl, rowh: rowh, gw: gw, gh: gh, hd: hd, ft: ft, pw: pw, ph: hd + gh + ft + 2 * pad, narrow: !me && pw < rem * 6.4, tiny: tiny };
  }
  function arrange(n, b, l, t, r, dm, dO, W, H, m, gp) {
    // b = [bl, br]; the others: bl + br + l + t + r = n - 1
    var bl = b[0], br = b[1], phm = dm.ph, y1 = H - m - phm - gp, y0 = t ? m + dO.ph + gp : m, bandH = y1 - y0, k, out = new Array(n), at;
    if (bandH < 40 || dm.pw > W - 2 * m) return null;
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
    o = o || {}; LBL = o.tv ? 1.4 : 1.05; var rows = o.rows || 2, cols = o.cols || COLS, m = Math.round(rem * .45), gp = Math.max(4, Math.round(rem * .4)), others = n - 1, best = null, ci, mi, bl, br, l, t, r;
    var minMine = o.tv ? 0 : 44, tryMine = CWM.map(function (v) { return Math.round(v * rem); }), tier, cwo, dO, cwm, dm, ar, cf, score;
    var pass, strict;   // strict: my cards are at least 44 px wide (a thumb); only when no layout has that does the search let them get smaller
    for (strict = o.tv ? 0 : 1; strict >= 0 && !best; strict--) for (pass = 0; pass < 2 && !best; pass++) { COMPACT = pass === 1; for (tier = 0; tier < 3 && !best; tier++) {
      for (ci = 0; ci < CWO.length; ci++) {
        cwo = Math.round(CWO[ci] * rem); dO = dims(cwo, rows, cols, rem, false);
        for (mi = 0; mi < tryMine.length; mi++) {
          cwm = tryMine[mi]; if (cwm < cwo || (strict && cwm < minMine)) continue;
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
  /* where slot i of a layout of sz slots at the plate at position pos sits (a card's top-left, px in the table): rows of five, each row left-aligned in the layout's own width */
  function cellPos(geo, pos, i, sz) {
    var rc = geo.seats[pos], d = rc.d, ci = Math.min(COLS, sz || geo.cols), gw = ci * d.cwg + (ci - 1) * d.gap, col = i % COLS, row = (i / COLS) | 0;
    return { x: rc.x + Math.round((rc.w - gw) / 2) + col * (d.cwg + d.gap), y: rc.y + d.hd + d.pad + row * (d.rowh + d.gap) };
  }

  var B = { COLS: COLS, plural: plural, joinNames: joinNames, slotLabel: slotLabel, slotWords: slotWords, wildRanks: wildRanks, roundsOf: roundsOf, cardWord: cardWord, sn: sn,
    publicOf: publicOf, emptyPub: emptyPub, copyPub: copyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, inferStart: inferStart, sizesLine: sizesLine, roundLine: roundLine,
    lineFor: lineFor, factsFor: factsFor, forcedWords: forcedWords, placeWords: placeWords, pileWords: pileWords, layout: layout, cellPos: cellPos, dims: dims };
  TR.Board = B;
  if (typeof module !== "undefined" && module.exports) module.exports = B;
})(typeof window !== "undefined" ? window : globalThis);
