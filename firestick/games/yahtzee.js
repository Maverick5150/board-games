/* YAHTZEE (the Scandinavian Yatzy and Triple Yahtzee too) in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../yahtzee/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows) and the computers are its brain
   (../yahtzee/brain.js: Easy / Medium / Hard / Expert; Expert uses ../yahtzee/table.js, loaded in the background). The score sheet is the solo page's own paper pad
   (../yahtzee/sheet.js, window.Yahtzee.Sheet, loaded by this file when the plugin is). This file drives them on the TV for 2 to 8
   seats, a phone or a computer in each:
   - the lobby: the three Versions (Yahtzee, Yatzy, Triple Yahtzee) and every House row of the engine for that Version, each with a one-line description; an "Expert computer"
     switch of our own (the host's Computer skill row gives Easy / Normal / Hard); "Continue the saved game" (the TV saves after every move);
   - TRIPLE YAHTZEE: every seat has THREE cards (columns 0..2), the move is a box AND a column ({t:"score", c, col}); the display state D then holds D.card[s] = an ARRAY of
     three card objects (Yahtzee and Yatzy keep D.card[s] = one object, exactly as before) plus D.ncols, D.colUp / colUb / colYb / colTot = [per seat: [per column]];
   - EVERYTHING IS PUBLIC. Every die and every box is on the TV; a phone shows the same table plus this player's own controls. The only thing that is local to a
     phone is the player's held dice and the box they picked, until they press Roll again / Score; the phone also tells the TV (api.view) so the TV shows the same
     held dice and a ring round the picked box;
   - ONE SEAT PLAYS SEVERAL MOVES: a turn is up to three rolls and then a box. Each move is one ask to the phone (H.turn); the TV applies it with E.apply, replays
     the engine's EVENTS (YahtzeeParty.stepsFor / applyStep on a public display state: roll -> only the dice that were rolled tumble, the kept ones stay raised and
     marked HELD; score -> the box pulses and shows its points; yahtzeeBonus / upperBonus / Joker / Yahtzee cues) and checks the display against the engine after
     every move (stats.mismatch must stay 0);
   - the table: the dice tray and the move log on the left, ONE shared paper score sheet on the right (the official pad: a column per player, Triple: three columns per
     player; upper section, how-to-score lines, bonus, Yahtzee bonus ticks, totals); the player whose turn it is has the yellow-highlighted column and faint pencil point
     previews in the boxes they could still use. The sheet fits the screen (no scrolling) for 2 to 8 seats.
   YahtzeeParty (window.YahtzeeParty, module.exports) holds the pure helpers the node test checks against the engine: publicOf, copyPub, pubDiff, applyStep,
   stepsFor, viewFor, lineFor, sheetModel, prevCells, factsFor, moveFromData, dieSVG. Test hooks: window.__yzp (TV), window.__yzph (phone), window.__yzTO (ask timeout),
   window.__yzSpeed (a factor on every pause and animation: tests only, 1 = the player's Game speed). Never used by players. */
(function (g) {
  "use strict";
  var YZ = g.Yahtzee, E = YZ && YZ.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function allSame(d) { var i; if (!d.length || !(d[0] > 0)) return false; for (i = 1; i < d.length; i++) if (d[i] !== d[0]) return false; return true; }
  function zeros(n) { var a = [], i; for (i = 0; i < n; i++) a.push(0); return a; }
  function boxName(version, id) { return (E.NAMES[version] || E.NAMES.yahtzee)[id] || id; }

  /* the display state of the table (what the TV shows while a move is being replayed): everything public.
     Yahtzee and Yatzy: D.card[s] = one card object {box: score | null}, D.tot / up / ub / yb [per seat] (the numbers are the engine's own).
     TRIPLE YAHTZEE: D.card[s] = [card of column 0, 1, 2], D.ncols = 3, D.colUp / colUb / colYb / colTot = [per seat: [per column]]; tot / up / ub / yb stay the grand numbers
     (yb = the count of Yahtzee bonuses). The old shape has no new field, so a Yahtzee or Yatzy display state is exactly what it was before Triple. */
  function cp(o) { var q = {}, k; for (k in o) q[k] = o[k]; return q; }
  function sl(a) { return a.slice(); }
  function isTri(version) { return version === E.TRIPLE; }
  function colText(version, col) { return isTri(version) && col != null ? ", column " + (col + 1) : ""; }
  function publicOf(G) {
    var tri = isTri(G.o.version);
    var D = { dice: G.dice.slice(), rolled: G.rolled, left: G.o.rolls - G.rolled, rolls: G.o.rolls, cur: G.over ? -1 : G.turn, round: G.round, R: G.R, n: G.n, version: G.o.version,
      card: G.card.map(function (c) { return tri ? c.map(cp) : cp(c); }), tot: G.tot.slice(), up: G.up.slice(), ub: G.ub.slice(), yb: G.yb.slice(), over: !!G.over, held: [] };
    if (tri) { D.ncols = E.NCOLS; D.colUp = G.colUp.map(sl); D.colUb = G.colUb.map(sl); D.colYb = G.colYb.map(sl); D.colTot = G.colTot.map(sl); }
    return D;
  }
  function copyPub(D) {
    var tri = !!D.ncols;
    var C = { dice: D.dice.slice(), rolled: D.rolled, left: D.left, rolls: D.rolls, cur: D.cur, round: D.round, R: D.R, n: D.n, version: D.version,
      card: D.card.map(function (c) { return tri ? c.map(cp) : cp(c); }), tot: D.tot.slice(), up: D.up.slice(), ub: D.ub.slice(), yb: D.yb.slice(), over: D.over, held: (D.held || []).slice() };
    if (tri) { C.ncols = D.ncols; C.colUp = D.colUp.map(sl); C.colUb = D.colUb.map(sl); C.colYb = D.colYb.map(sl); C.colTot = D.colTot.map(sl); }
    return C;
  }
  /* what differs between two display states (the held marks are display only and never compared) */
  function pubDiff(a, b) {
    var out = [], i, k, c;
    function cmp(name, x, y) { if (JSON.stringify(x) !== JSON.stringify(y)) out.push(name + ": " + JSON.stringify(x) + " vs " + JSON.stringify(y)); }
    cmp("dice", a.dice, b.dice); cmp("rolled", a.rolled, b.rolled); cmp("left", a.left, b.left); cmp("cur", a.cur, b.cur); cmp("round", a.round, b.round); cmp("over", a.over, b.over);
    cmp("tot", a.tot, b.tot); cmp("up", a.up, b.up); cmp("ub", a.ub, b.ub); cmp("yb", a.yb, b.yb);
    if (a.ncols || b.ncols) {
      cmp("ncols", a.ncols, b.ncols); cmp("colUp", a.colUp, b.colUp); cmp("colUb", a.colUb, b.colUb); cmp("colYb", a.colYb, b.colYb); cmp("colTot", a.colTot, b.colTot);
      for (i = 0; i < a.card.length; i++) for (c = 0; c < (a.ncols || 0); c++) for (k in a.card[i][c]) if (!b.card[i] || !b.card[i][c] || a.card[i][c][k] !== b.card[i][c][k]) out.push("card " + i + "/" + c + "." + k + ": " + a.card[i][c][k] + " vs " + (b.card[i] && b.card[i][c] ? b.card[i][c][k] : "missing"));
      return out;
    }
    for (i = 0; i < a.card.length; i++) for (k in a.card[i]) if (a.card[i][k] !== b.card[i][k]) out.push("card " + i + "." + k + ": " + a.card[i][k] + " vs " + b.card[i][k]);
    return out;
  }
  /* one step of the replay changes the display state; the engine events map one to one (roll, score, yb, ub, turn, over) */
  function applyStep(D, st) {
    var i, c;
    switch (st.k) {
      case "roll": D.dice = st.dice.slice(); D.rolled = st.n; D.left = st.left; D.held = []; break;
      case "score":
        if (D.ncols) { c = st.col || 0; D.card[st.s][c][st.c] = st.pts; D.colTot[st.s][c] += st.pts; D.tot[st.s] += st.pts; if (E.isUpper(st.c)) { D.colUp[st.s][c] += st.pts; D.up[st.s] += st.pts; } }
        else { D.card[st.s][st.c] = st.pts; D.tot[st.s] += st.pts; if (E.isUpper(st.c)) D.up[st.s] += st.pts; }
        break;
      case "yb":
        if (D.ncols) { c = st.col || 0; D.colYb[st.s][c]++; D.colTot[st.s][c] += st.pts; }
        D.yb[st.s] = st.n; D.tot[st.s] += st.pts; break;
      case "ub":
        if (D.ncols) { c = st.col || 0; D.colUb[st.s][c] = st.pts; D.colTot[st.s][c] += st.pts; D.ub[st.s] += st.pts; }
        else D.ub[st.s] = st.pts;
        D.tot[st.s] += st.pts; break;
      case "turn":
        D.cur = st.s; D.round = st.round; D.rolled = st.rolled; D.left = D.rolls - st.rolled;
        if (!st.rolled) { for (i = 0; i < D.dice.length; i++) D.dice[i] = 0; D.held = []; }
        break;
      case "over": D.over = true; D.cur = -1; D.rolled = 0; D.left = D.rolls; D.round = D.R + 1; for (i = 0; i < D.dice.length; i++) D.dice[i] = 0; D.held = []; break;
    }
    return D;
  }
  /* the steps of a move, from the engine's events (Triple: a score, a bonus and an upper bonus carry the column col; the old Versions' steps have no col) */
  function stepsFor(D, ev) {
    var out = [];
    ev.forEach(function (e) {
      var q;
      if (e.k === "roll") out.push({ k: "roll", s: e.s, dice: e.dice.slice(), kept: e.kept.slice(), rolled: e.rolled.slice(), n: e.n, left: e.left, first: e.n === 1, five: allSame(e.dice) });
      else if (e.k === "score") { q = { k: "score", s: e.s, c: e.c, pts: e.pts, joker: !!e.joker, zero: !!e.zero, dice: e.dice.slice() }; if (e.col != null) q.col = e.col; out.push(q); }
      else if (e.k === "yahtzeeBonus") { q = { k: "yb", s: e.s, pts: e.pts, n: e.n }; if (e.col != null) q.col = e.col; out.push(q); }
      else if (e.k === "upperBonus") { q = { k: "ub", s: e.s, pts: e.pts }; if (e.col != null) q.col = e.col; out.push(q); }
      else if (e.k === "turn") out.push({ k: "turn", s: e.s, round: e.round, rolled: e.rolled });
      else if (e.k === "over") out.push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places.slice() });
    });
    return out;
  }
  /* the move as plain words (the log on the TV, the line on a phone): {t, s, k} or null. Triple names the column: "Maria scores 25 in Full House, column 3". */
  function lineFor(ev, nm, version) {
    var roll = null, sc = null, yb = null, ub = null, over = null, t, subs = [], tri = isTri(version);
    ev.forEach(function (e) { if (e.k === "roll") roll = e; else if (e.k === "score") sc = e; else if (e.k === "yahtzeeBonus") yb = e; else if (e.k === "upperBonus") ub = e; else if (e.k === "over") over = e; });
    if (roll) {
      var kept = roll.kept.map(function (i) { return roll.dice[i]; }).sort(function (a, b) { return a - b; });
      t = roll.n === 1 ? nm(roll.s) + " rolls " + roll.dice.join(" ")
        : kept.length ? nm(roll.s) + " keeps " + kept.join(" ") + " and rolls " + (roll.rolled.length === 1 ? "1 die" : roll.rolled.length + " dice") + ": " + roll.dice.join(" ")
        : nm(roll.s) + " rolls all five again: " + roll.dice.join(" ");
      if (allSame(roll.dice)) subs.push(version === "yatzy" ? "Yatzy!" : "Yahtzee!");
      return { t: t, s: subs.join(" · "), k: allSame(roll.dice) ? "win" : "" };
    }
    if (sc) {
      var bx = boxName(version, sc.c);
      if (tri) t = nm(sc.s) + (sc.zero ? " scratches " + bx + ", column " + (sc.col + 1) + " (0)" : " scores " + sc.pts + " in " + bx + ", column " + (sc.col + 1));
      else t = nm(sc.s) + (sc.zero ? " scratches " + bx + " (0)" : " writes " + sc.pts + " in " + bx);
      if (sc.joker) subs.push("Joker");
      if (yb) subs.push("Yahtzee bonus +" + yb.pts + (tri && yb.col != null ? " (column " + (yb.col + 1) + ")" : ""));
      if (ub) subs.push("Upper bonus +" + ub.pts + (tri && ub.col != null ? " (column " + (ub.col + 1) + ")" : ""));
      if (over) subs.push(over.winners.length > 1 ? "A tie at the top" : nm(over.winner) + " wins");
      return { t: t, s: subs.join(" · "), k: over ? "win" : sc.zero ? "bad" : yb || ub ? "win" : "" };
    }
    return null;
  }
  /* why a box is off while a Joker rule limits the choice: a short phrase ("" = nothing to say). jk = {mode, face} of the engine's jokerInfo (or the view's jk) */
  function jokerWhyText(version, jk) {
    if (!jk) return "";
    return jk.mode === "upper" ? "Joker: use " + boxName(version, E.UPPER[jk.face - 1]) : jk.mode === "lower" ? "Joker: use a lower box" : jk.mode === "zero" ? "Joker: use an upper box" : "";
  }
  /* the plain-words explanation of five alike for the phone: Triple uses the engine's own sentence (jokerInfo.why), Yahtzee the same kind of sentence (the solo page's words); "" = nothing to say */
  function jokerNote(S, me, jk) {
    var v = S.o.version; if (!jk || !jk.five || v === "yatzy") return "";
    if (jk.why) return jk.why;
    var card = S.players[me] ? S.players[me].card : {}, face = boxName(v, E.UPPER[jk.face - 1]), bon = jk.bonus ? "It earns the 100-point Yahtzee bonus. " : "";
    if (card.yahtzee === null) return "Five alike! The Yahtzee box is open: score 50 there, or write the dice in any other box as usual.";
    var head = "Another Yahtzee: it is a Joker. " + bon;
    if (jk.mode === "upper") return head + "Joker rule: it must go in the " + face + " box.";
    if (jk.mode === "lower") return head + "Joker rule: the " + face + " box is filled, so it must go in an open lower box. Full House counts 25, Small Straight 30, Large Straight 40.";
    if (jk.mode === "zero") return head + "Joker rule: the " + face + " box and every lower box are filled, so you must write a 0 in an open upper box.";
    if (jk.mode === "free") return head + "Free choice: any open box. Full House 25, Small Straight 30 and Large Straight 40 count in full once the " + face + " box is filled.";
    return head + "There is no Joker rule here: it scores as the dice are.";
  }
  /* the cells the seat on turn could write now, for the sheet: {"box|col": {pts, ok, joker, why, pick}} (col 0 for the Versions with one card). pick = {c, col} the person has picked (or null). */
  function prevCells(G, s, pick) {
    var out = {}, jk = E.jokerInfo(G, s), why = jk.five ? jokerWhyText(G.o.version, jk) : "";
    E.potential(G, s).forEach(function (p) {
      var col = p.col || 0;
      out[p.c + "|" + col] = { pts: p.pts, ok: !!p.ok, joker: !!p.joker, why: p.ok ? "" : why, pick: !!(pick && p.ok && pick.c === p.c && (pick.col || 0) === col) };
    });
    return out;
  }
  /* the cards of one seat as the sheet wants them: [{card, up, ub, yb, tot}] (one entry, or three for Triple) */
  function colsOf(D, s) {
    if (D.ncols) { var out = [], c; for (c = 0; c < D.ncols; c++) out.push({ card: D.card[s][c], up: D.colUp[s][c], ub: D.colUb[s][c], yb: D.colYb[s][c], tot: D.colTot[s][c] }); return out; }
    return [{ card: D.card[s], up: D.up[s], ub: D.ub[s], yb: D.yb[s], tot: D.tot[s] }];
  }
  /* the model the paper sheet (sheet.js) draws, from a display state. o = {cur (the highlighted seat, default D.cur), view (-1 = every seat), how, fit, newCell {s,c,col}, cells (prevCells of the
     seat on turn, or null), on (a person may tap: never on the TV)} */
  function sheetModel(D, o) {
    o = o || {};
    var m = { cur: o.cur != null ? o.cur : D.cur, view: o.view == null ? -1 : o.view, how: o.how || "full", fit: !!o.fit, two: !!o.two, newCell: o.newCell || null, prev: null,
      players: D.card.map(function (x, s) { return { tot: D.tot[s], cols: colsOf(D, s) }; }) };
    if (o.cells && D.cur >= 0 && !D.over) m.prev = { seat: D.cur, on: !!o.on, cells: o.cells };
    return m;
  }
  /* Triple: "124 + 131 + 98 = 353" (the three column totals), the plain total otherwise. r = an E.standings row */
  function totalsText(r) { return r.cols ? r.cols.map(function (c) { return c.total; }).join(" + ") + " = " + r.total : String(r.total); }
  /* the end of the game: a few plain facts from the engine's standings rows */
  function factsFor(G) {
    var rows = E.standings(G), out = [], best = 0, nm = function (r) { return r.name; };
    var yz = rows.filter(function (r) { return r.yahtzees > 0; }), ubw = rows.filter(function (r) { return r.upperBonus; }), z = rows.slice().sort(function (a, b) { return b.zeros - a.zeros || a.s - b.s; });
    var word = G.o.version === "yatzy" ? "Yatzy" : "Yahtzee";
    if (rows.length === 1) { var me = rows[0]; return [me.yahtzees ? plural(me.yahtzees, word) : "No " + word + " this time", me.upperBonus ? "Upper bonus reached" : "No upper bonus", me.zeros ? (me.zeros === 1 ? "1 box" : me.zeros + " boxes") + " with a zero" : "No box with a zero"]; }   // one player alone
    rows.forEach(function (r) { if (r.yahtzees > best) best = r.yahtzees; });
    if (best > 0) out.push("Most " + word + "s: " + yz.filter(function (r) { return r.yahtzees === best; }).map(nm).join(" & ") + " (" + best + ")");
    else out.push("Nobody rolled a " + word);
    out.push(ubw.length ? "Upper bonus: " + ubw.map(nm).join(", ") : "Nobody reached " + E.UPPER_AT + " in the upper boxes");
    if (z[0] && z[0].zeros > 0) out.push("Most zeros: " + z.filter(function (r) { return r.zeros === z[0].zeros; }).map(nm).join(" & ") + " (" + z[0].zeros + ")");
    return out;
  }
  /* a phone's move (the answer to H.turn) as an engine move, or null. The keep list is cleaned here; the engine still checks everything (a stray col in a Version without columns is refused there). */
  function moveFromData(s, d) {
    if (!d || typeof d !== "object") return null;
    if (d.t === "roll") {
      var m = { t: "roll", s: s };
      if (Array.isArray(d.keep)) {
        var k = [], i, prev = -1;
        for (i = 0; i < d.keep.length; i++) { var x = d.keep[i]; if (typeof x !== "number" || x !== Math.floor(x) || x < 0 || x > 4 || x <= prev) return null; prev = x; k.push(x); }
        m.keep = k;
      }
      return m;
    }
    if (d.t === "score" && typeof d.c === "string") {
      var sm = { t: "score", s: s, c: d.c };
      if (d.col !== undefined) { if (typeof d.col !== "number" || d.col !== Math.floor(d.col) || d.col < 0 || d.col > 2) return null; sm.col = d.col; }
      return sm;
    }
    return null;
  }
  var PIPS = { 0: [], 1: [[50, 50]], 2: [[29, 29], [71, 71]], 3: [[27, 27], [50, 50], [73, 73]], 4: [[29, 29], [71, 29], [29, 71], [71, 71]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[29, 25], [71, 25], [29, 50], [71, 50], [29, 75], [71, 75]] };
  /* a die face: ivory rounded square with its pips; colours come from CSS (.yz-df, .yz-dp), so the TV and the phone share it */
  function dieSVG(v) {
    v = v >= 1 && v <= 6 ? v : 0;
    var s = '<svg class="yz-d" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect class="yz-df' + (v ? "" : " is-blank") + '" x="3" y="3" width="94" height="94" rx="19"/><g class="yz-dp">', p = PIPS[v], i;
    for (i = 0; i < p.length; i++) s += '<circle cx="' + p[i][0] + '" cy="' + p[i][1] + '" r="9.5"/>';
    return s + "</g></svg>";
  }
  /* the phone's view of the table, from E.snapshot(G, seat) and the TV's extras X ({hex, cpu, away, ev, say, ver, busy, k, ask, kept, pv}).
     Yahtzee and Yatzy: the view is what it always was, plus the how-to-score line as a 5th element of every cs entry, ybx (the Yahtzee bonus row is shown) and, on a roll of five alike, jk.note.
     Triple: nc = 3, card = my three cards (an array), mc = my three columns' sums [{up, ub, yb, tot}], bx entries carry col, can.score entries are "box|col", jk.why / jk.note is the engine's sentence,
     places carry c (the column totals) and pv (the live hold / pick the phone made before it reloaded, so a reconnect gets it back). */
  function viewFor(S, X) {
    X = X || {};
    var me = S.me, L = X.wait ? [] : (S.legal || []), canRoll = 0, ok = [], i, jk = X.wait ? null : (S.joker || null), bx = [], ver = S.o.version, tri = S.nCols === 3;
    for (i = 0; i < L.length; i++) { if (L[i].t === "roll") canRoll = 1; else if (L[i].t === "score") ok.push(tri ? L[i].c + "|" + L[i].col : L[i].c); }
    (X.wait ? [] : (S.potential || [])).forEach(function (p) {
      var w = !p.ok && jk ? jokerWhyText(ver, jk) : "", o = { c: p.c, p: p.pts, ok: p.ok ? 1 : 0, j: p.joker ? 1 : 0, w: w };
      if (tri) o.col = p.col;
      bx.push(o);
    });
    var mine = me >= 0 && S.players[me] ? S.players[me] : null, note = jk ? jokerNote(S, me, jk) : "";
    var jko = null;
    if (jk) { jko = { five: jk.five ? 1 : 0, mode: jk.mode, bonus: jk.bonus ? 1 : 0, face: jk.face }; if (note) jko.note = note; }
    var V = {
      v: 1, me: me, step: S.round + ":" + S.rolled + ":" + S.turn + ":" + (X.k || ""), k: X.k || "", wait: X.wait ? 1 : 0, ask: X.ask || null, busy: X.busy ? 1 : 0, over: S.over ? 1 : 0,
      n: S.n, vid: ver, ver: X.ver || "", rn: Math.min(S.round, S.R), R: S.R, rl: S.rolls, left: S.left, rolled: S.rolled, dice: S.dice.slice(), kp: (X.kept || []).slice(),
      cur: S.over || X.wait ? -1 : S.cur, need: S.need.length && !X.wait ? S.need[0] : -1, myturn: S.yourTurn && !X.wait ? 1 : 0,
      cs: S.cats.map(function (c) { return [c.id, c.name, c.sec === "upper" ? 1 : 0, c.face, c.how || ""]; }),
      card: mine ? mine.card : {}, bx: bx, can: { roll: canRoll, score: ok }, jk: jko,
      ubv: S.ubVal, uba: S.ubAt, ybx: ver !== "yatzy" && S.o.yBonus ? 1 : 0,
      pl: S.players.map(function (p, s) {
        var n2 = 0, k;
        if (tri) p.cols.forEach(function (c) { n2 += c.filled; }); else for (k in p.card) if (p.card[k] !== null) n2++;
        return { n: p.name, h: (X.hex || [])[s] || "#888888", c: (X.cpu || [])[s] ? 1 : 0, a: (X.away || [])[s] ? 1 : 0, t: p.tot, u: p.up, b: p.ub, y: p.yb, f: n2 };
      }),
      places: S.over ? S.standings.map(function (r) { var q = { s: r.s, p: r.place, t: r.total }; if (tri && r.cols) q.c = r.cols.map(function (c) { return c.total; }); return q; }) : null,
      wins: S.winners.slice(), ev: X.ev || null, say: X.say || null
    };
    if (X.solo) V.solo = X.solo;   // one player alone: the words under the final score
    if (tri) { V.nc = 3; V.mc = mine && mine.cols ? mine.cols.map(function (c) { return { up: c.up, ub: c.ub, yb: c.yb, tot: c.tot }; }) : []; }
    if (X.pv) V.pv = X.pv;
    return V;
  }
  var PURE = { publicOf: publicOf, copyPub: copyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, viewFor: viewFor, lineFor: lineFor, sheetModel: sheetModel, prevCells: prevCells, factsFor: factsFor,
    moveFromData: moveFromData, dieSVG: dieSVG, allSame: allSame, plural: plural, boxName: boxName, PIPS: PIPS, jokerNote: jokerNote, jokerWhyText: jokerWhyText, totalsText: totalsText, colsOf: colsOf, colText: colText };
  g.YahtzeeParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  /* the shared score sheet (../yahtzee/sheet.js): the registry line lists the engine and the brain only, so the plugin brings the sheet in itself, from the folder it was loaded from */
  var SHEET_URL = (function () { try { var cs = document.currentScript; return new URL("../../yahtzee/sheet.js", cs && cs.src ? cs.src : location.href).href; } catch (e) { return "../yahtzee/sheet.js"; } })(), sheetP = null;
  function loadSheet() {
    if (YZ.Sheet) return Promise.resolve(YZ.Sheet);
    if (sheetP) return sheetP;
    sheetP = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = SHEET_URL; s.async = false;
      s.onload = function () { if (YZ.Sheet) res(YZ.Sheet); else { sheetP = null; rej(new Error("sheet.js did not define Yahtzee.Sheet")); } };
      s.onerror = function () { sheetP = null; rej(new Error("could not load " + SHEET_URL)); };
      (document.head || document.documentElement).appendChild(s);
    });
    return sheetP;
  }
  loadSheet().catch(function () { });   // starts now; start() waits for it
  var ID = "yahtzee", PREV = null, KEY = "party-yahtzee-live", SAVEV = 1;   // PREV: how the last game here ended (House: "the start rotates"). KEY: the OLD private autosave (read once by adoptOld, never written)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }

  /* ---------- the game's look: stage motifs (the existing "dice" icon; the music is the closest existing style, rummy500) ---------- */
  (function register() {
    var B = BG(); if (!B) return;
    try { if (B.icon && B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "dice"); if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["dice", "star", "dice"] }); } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="yahtzee"]) ---------- */
  var Q = 'html[data-pgame="yahtzee"] ';
  var CSS = [
    'html[data-pgame="yahtzee"], html[data-game="yahtzee"] { --accent: #1ea0c4; --accent-bright: #61c8e3; --accent-deep: #06222e; --accent-ink: #04141b; --accent-text: #4cb8da; --accent-paper: #1f5d78; --accent-glow: rgba(30, 160, 196, .3); --yz-felt: #0c3b4a; --yz-felt-lite: #1a6179; --yz-felt-deep: #06222e; --yz-gold: #ffe28a; --yz-ivory: #f4ecd4; }',
    /* the shared die face (TV and phone): ivory, dark pips; a blank die is a faint outline */
    '.yz-d { display: block; width: 100%; height: 100%; }',
    '.yz-df { fill: #f6efd9; stroke: #b9ad86; stroke-width: 2.2; }',
    '.yz-df.is-blank { fill: rgba(246, 239, 217, .1); stroke: rgba(246, 239, 217, .35); stroke-dasharray: 7 6; }',
    '.yz-dp circle { fill: #0b2733; }',
    Q + ".yzt{display:grid;grid-template-columns:minmax(19rem,36rem) var(--cardw,46rem);justify-content:center;gap:1rem;width:min(100%,82rem);margin-inline:auto;height:calc(100vh - 10.75rem);min-height:0;--cardw:46rem}",
    Q + ".yzt-left{position:relative;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr);gap:.7rem;min-width:0;min-height:0}",   /* the column never grows past its share (a long line under the name ends in "...") */
    Q + ".yzt-meta{display:flex;flex-wrap:wrap;gap:.4rem}",
    Q + ".yzt-chip{display:inline-flex;align-items:center;padding:.12rem .7rem;border-radius:var(--r-pill);background:rgba(4,20,27,.88);box-shadow:inset 0 0 0 1.5px rgba(97,200,227,.45);font:var(--fw-ui-strong) var(--fs-micro)/1.35 var(--font-ui);color:#e8f6fb;white-space:nowrap}",
    Q + ".yzt-chip--v{background:var(--accent-paper);box-shadow:inset 0 0 0 1.5px var(--accent-bright)}",
    Q + ".yzt-turn{display:flex;align-items:center;gap:.75rem;min-height:4.4rem;padding:.4rem .9rem;border-radius:var(--r-lg);background:rgba(4,20,27,.9);box-shadow:inset 0 0 0 2px var(--seat,var(--accent-bright)),0 .3rem .8rem rgba(0,0,0,.35)}",
    Q + ".yzt-turn .bg-token{flex:none;width:3rem;height:3rem;font-size:var(--fs-lg)}",
    Q + ".yzt-turn div{min-width:0}",
    Q + ".yzt-turn b{display:block;font:400 var(--fs-xl)/1.1 var(--font-display);color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".yzt-turn div > span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui);color:#cfe9f3;overflow:hidden}",   /* a long line wraps to a second line */
    Q + ".yzt-tray{position:relative;display:grid;gap:.5rem;padding:.7rem .8rem .8rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 50% 30%,var(--yz-felt-lite) 0%,var(--yz-felt) 58%,var(--yz-felt-deep) 100%);box-shadow:inset 0 0 0 2px rgba(97,200,227,.4),0 .5rem 1.2rem rgba(0,0,0,.42)}",
    Q + ".yzt-dice{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.4rem;padding-top:.95rem;align-items:end}",
    Q + ".yzt-slot{position:relative;display:grid;justify-items:center;gap:.1rem;min-width:0}",
    Q + ".yzt-die{position:relative;width:100%;aspect-ratio:1;transition:transform .2s ease-out;will-change:transform}",
    Q + ".yzt-die .yz-d{filter:drop-shadow(0 .22rem .18rem rgba(0,0,0,.5))}",
    Q + ".yzt-slot.is-held .yzt-die{transform:translateY(-.85rem)}",
    Q + ".yzt-slot.is-held .yzt-die::after{content:'';position:absolute;inset:-.22rem;border-radius:24%;box-shadow:0 0 0 .2rem var(--yz-gold),0 0 .9rem .1rem rgba(255,226,138,.6);pointer-events:none}",
    Q + ".yzt-hold{height:1.35em;font:700 var(--fs-micro)/1.35 var(--font-ui);letter-spacing:.1em;color:var(--yz-gold);visibility:hidden}",
    Q + ".yzt-slot.is-held .yzt-hold{visibility:visible}",
    Q + ".yzt-rolls{display:flex;align-items:center;justify-content:center;gap:.5rem;font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:#e8f6fb}",
    Q + ".yzt-rp{display:inline-block;width:1.05rem;height:1.05rem;border-radius:50%;box-shadow:inset 0 0 0 2px var(--yz-gold);background:var(--yz-gold)}",
    Q + ".yzt-rp.is-used{background:transparent}",
    Q + ".yzt-cue{position:absolute;inset:0;display:grid;place-content:center;gap:.15rem;text-align:center;border-radius:inherit;pointer-events:none;opacity:0;background:radial-gradient(70% 60% at 50% 50%,rgba(4,20,27,.86),rgba(4,20,27,0) 100%)}",
    Q + ".yzt-cue b{font:400 var(--fs-3xl)/1.05 var(--font-display);color:var(--yz-gold);text-shadow:0 0 .6rem rgba(255,226,138,.5)}",
    Q + ".yzt-cue span{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:#fff}",
    Q + ".yzt-cue.is-bad b{color:#ffb3a6;text-shadow:none}",
    Q + ".yzt-cue.is-calm b{color:#bfe8f5;text-shadow:none}",
    Q + ".yzt-log{align-self:start;margin:0;padding:.3rem .7rem;list-style:none;display:grid;gap:.15rem;border-radius:var(--r-md);background:rgba(4,20,27,.82);box-shadow:inset 0 0 0 1px rgba(97,200,227,.3)}",
    Q + ".yzt-log li{font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui);color:#cfe9f3;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}",   /* a long line wraps (paintLog keeps the newest lines that fit) */
    Q + ".yzt-log li:last-child{color:#fff;font-weight:var(--fw-ui-strong)}",
    Q + ".yzt-log li.is-win{color:var(--yz-gold)}",
    Q + ".yzt-log li.is-bad{color:#ffb3a6}",
    /* the shared scorecard: one grid, a label column and a column a player */
    /* the shared score sheet: the solo page's paper pad (sheet.js draws it and brings its own paper look); this only sizes the box it sits in. The widths and text size come from tvLayout() in start(). */
    Q + ".yzt-card{position:relative;min-width:0;min-height:0;padding:0;border-radius:var(--r-lg);background:#f7f1de;box-shadow:0 0 0 2px rgba(255,226,138,.6),0 .5rem 1.2rem rgba(0,0,0,.4);overflow:hidden;align-self:stretch;justify-self:stretch}",
    Q + ".yzt-card .ys-sheet{border-radius:inherit}",
    Q + ".yzt-card .ys-sheet.is-fit .ys-hc{font-size:max(.9em,.875rem)}.yzt-card.is-tight .ys-sheet.is-fit .ys-v,.yzt-card.is-tight .ys-sheet.is-fit .ys-r--grand .ys-v{font-size:1em}.yzt-card.is-tight .ys-sheet.is-fit .ys-r--box{min-height:1rem}.yzt-card.is-tight .ys-sheet.is-fit .ys-ico{width:1.15em;height:1.15em}.yzt-card .ys-sheet.is-c3.is-fit .ys-r--sum,.yzt-card .ys-sheet.is-c3.is-fit .ys-r--grand{flex:1 1 0}",
    Q + ".yzt.is-c3dense .yzt-card .ys-sheet.is-c3.is-fit .ys-tk{width:.6em;height:.6em;border-width:.09em}",
    Q + ".yzt[data-n=\"7\"].is-c3dense .yzt-card .ys-sheet.is-c3.is-fit .ys-tk,.yzt[data-n=\"8\"].is-c3dense .yzt-card .ys-sheet.is-c3.is-fit .ys-tk{width:.5em;height:.5em;border-width:.08em}",
    Q + ".yzt-flyer{position:fixed;z-index:50;pointer-events:none;font:700 var(--fs-xl)/1 var(--font-display);color:var(--yz-gold);text-shadow:0 0 .5rem rgba(0,0,0,.8)}",
    /* the end: standings over the left column */
    Q + ".yzt-over{position:absolute;inset:0;display:none;grid-template-rows:auto minmax(0,1fr) auto;gap:.5rem;padding:.8rem;border-radius:var(--r-lg);background:#04141b;box-shadow:inset 0 0 0 2px var(--yz-gold),0 .8rem 2rem rgba(0,0,0,.6);z-index:5}",
    Q + ".yzt-over.is-on{display:grid}",
    Q + ".yzt-over h2{margin:0;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--yz-gold)}",
    Q + ".yzt-over ol{margin:0;padding:0;list-style:none;display:grid;gap:.25rem;align-content:start;overflow:hidden}",
    Q + ".yzt-over li{display:grid;grid-template-columns:2rem minmax(0,1fr) auto;align-items:center;gap:.5rem;padding:.15rem .6rem;border-radius:var(--r-md);background:rgba(31,93,120,.5);font:var(--fw-ui) var(--fs-md)/1.2 var(--font-ui);color:#fff;border-left:.4rem solid var(--seat,#888)}",
    Q + ".yzt-over li.is-win{background:rgba(255,226,138,.2);box-shadow:inset 0 0 0 2px var(--yz-gold)}",
    Q + ".yzt-over li b{font:700 var(--fs-lg)/1 var(--font-display);color:var(--yz-gold);text-align:center}",
    Q + ".yzt-over li span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    Q + ".yzt-over li i{font:700 var(--fs-lg)/1 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums}",
    Q + ".yzt-over p{margin:0;font:var(--fw-ui) var(--fs-micro)/1.35 var(--font-ui);color:#cfe9f3}",
    Q + ".yzt.is-over .yzt-left{padding-bottom:0}",
    Q + ".yzt-banner{position:absolute;left:0;right:0;top:34%;display:none;justify-content:center;pointer-events:none;z-index:6}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("yzt-css")) return; var st = document.createElement("style"); st.id = "yzt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert"} ---------- */
  function defaults() { return { version: "yahtzee", over: {}, cpu: "skill" }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.mergeOpts({ version: d.version });   // the Version's own option keys (Triple has ybWhen as well)
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    return d;
  }
  function eff(c, n) { return E.normalize(E.versionOpts(c.version, c.over || {}), n || 2); }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* the rows api.rules draws: the engine's House rows for this Version and player count. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  function seatCount(api) { return clamp(api.players(), 1, 8); }
  /* ---------- brief 79: Party save and continue ----------
     snap = {v:1, G: the engine state (plain JSON)}. The game is kept at the START OF EVERY TURN (after every score; the dice and the hold marks of a turn in progress are not kept: that turn starts again
     with the same dice, the engine's random state is part of G). unpackSave() checks a snap STRICTLY and THROWS on anything damaged, old, for another game or impossible (the engine's own check re-adds every
     score card, the seats must match the table, the rules the lobby's); the host turns a throw into "could not be loaded". Nothing here touches the DOM. */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  function isInt(x) { return isNum(x) && Math.floor(x) === x; }
  function kind(x) { return x === null ? "null" : Array.isArray(x) ? "array" : typeof x; }
  function bad(why) { throw new Error("Yahtzee save refused: " + why); }
  function packSave(G) { return { v: SAVEV, G: clone(G) }; }
  function textOf(sn) { var G = sn && sn.G; return "round " + Math.min((G && G.round) | 0, (G && G.R) | 0 || 13) + " of " + ((G && G.R) | 0 || 13); }
  function unpackSave(sn, n, cfg) {
    if (!sn || typeof sn !== "object" || Array.isArray(sn)) bad("no data");
    if (sn.v !== SAVEV) bad("old format");
    if (!sn.G || typeof sn.G !== "object" || Array.isArray(sn.G)) bad("no game");
    var G = null, i, k; try { G = clone(sn.G); } catch (e) { bad("unreadable"); }
    if (G.id !== "yahtzee") bad("not a Yahtzee game");
    if (G.over !== false) bad("a finished game");
    if (!isInt(n) || n < 1 || n > 8 || G.n !== n || !Array.isArray(G.players) || G.players.length !== n) bad("seats");
    if (!G.o || typeof G.o !== "object" || Array.isArray(G.o)) bad("rules");
    var want = eff(cfg || defaults(), n);   // the rules the lobby showed = the rules the saved game was played with
    var ks = {}; for (k in want) ks[k] = 1; for (k in G.o) ks[k] = 1;
    for (k in ks) if (JSON.stringify(want[k]) !== JSON.stringify(G.o[k])) bad("rules differ: " + k);
    // the shape: every field of a fresh game of this table is there with the same kind of value (null in the fresh game = anything)
    var tp = []; for (i = 0; i < n; i++) tp.push({ name: "x", human: false, skill: null, color: null });
    var T = E.newGame(clone(want), tp, 1);
    for (k in T) { if (!(k in G)) bad("missing " + k); if (T[k] !== null && kind(G[k]) !== kind(T[k])) bad("wrong kind: " + k); }
    for (i = 0; i < n; i++) { var p = G.players[i], tpl = T.players[0]; if (!p || typeof p !== "object" || Array.isArray(p)) bad("player"); for (k in tpl) { if (!(k in p)) bad("player field " + k); if (tpl[k] !== null && kind(p[k]) !== kind(tpl[k])) bad("player field kind " + k); } if (typeof p.name !== "string" || p.name.length > 80 || typeof p.human !== "boolean") bad("player"); }
    if (!isInt(G.rs) || G.rs < 0 || G.rs > 4294967295 || !isInt(G.turn) || G.turn < 0 || G.turn >= n || !isInt(G.first) || G.first < 0 || G.first >= n || !isInt(G.turns) || G.turns < 0 || G.turns > 1e5) bad("counters");
    if (["play"].indexOf(G.ph) < 0) bad("phase");
    if (G.log.length > 60) bad("log");
    G.log.forEach(function (e) { if (!e || typeof e !== "object") bad("log"); });
    ["up", "ub", "yb", "tot"].forEach(function (a) { var A = G[a]; if (!Array.isArray(A) || A.length !== n) bad("scores " + a); A.forEach(function (x) { if (!isNum(x)) bad("scores " + a); }); });
    var ai = G.ai; if (ai !== undefined && ai !== null) { if (typeof ai !== "object" || Array.isArray(ai) || typeof ai.b !== "object" || !ai.b || Array.isArray(ai.b)) bad("computers' notes"); for (k in ai.b) if (!isInt(+k) || +k < 0 || +k >= n || !ai.b[k] || typeof ai.b[k] !== "object") bad("computers' notes"); }
    var errs; try { errs = E.check(G); } catch (e) { bad("unreadable: " + String(e && e.message || e)); }
    if (errs && errs.length) bad("score cards do not add up: " + errs[0]);
    return { G: G };
  }
  /* the OLD private autosave {v:1, G, t} as the host's saved game, or null when it cannot be used (a game saved in the middle of a turn is fine: the engine state is complete) */
  function convertOld(old, colors) {
    try {
      if (!old || old.v !== SAVEV || !old.G || old.G.id !== "yahtzee" || old.G.over || !Array.isArray(old.G.players) || !old.G.o) return null;
      var G = old.G, n = G.players.length; if (n < 2 || n > 8 || G.n !== n || !colors || n > colors.length) return null;
      var cfg = { version: G.o.version, over: {}, cpu: G.players.some(function (p) { return p && p.skill === "expert"; }) ? "expert" : "skill" }, bo = eff({ version: G.o.version, over: {}, cpu: "skill" }, n);
      Object.keys(G.o).forEach(function (k) { if (k !== "version" && JSON.stringify(G.o[k]) !== JSON.stringify(bo[k])) cfg.over[k] = G.o[k]; });   // only what differs from the Version's own rules
      var sn = packSave(G); unpackSave(sn, n, cfg);
      var cs = G.players.map(function (p) { return p && p.color; }), seatColors = cs.every(function (c, i) { return typeof c === "string" && colors.indexOf(c) >= 0 && cs.indexOf(c) === i; }) ? cs : colors.slice(0, n);   // the seats' own colours when they are the game's, else the first n
      var sk = G.players.map(function (p) { return p && p.skill; }).filter(function (x) { return x === "easy" || x === "medium" || x === "hard"; })[0] || "medium";
      return { ts: isNum(+old.t) && +old.t > 0 ? +old.t : Date.now(), gv: SAVEV, title: "Yahtzee", vname: versionName(cfg), prog: textOf(sn),
        seats: G.players.map(function (p, i) { return { c: seatColors[i], name: String(p.name || "Player " + (i + 1)), human: !!p.human }; }), cfg: { pg: cfg }, speed: "medium", skill: sk === "medium" ? "normal" : sk, snap: sn };
    } catch (e) { return null; }
  }
  /* one Continue offer only: a game saved by the old private autosave is moved into the host's slot the first time Yahtzee is picked after this update (when the host has no saved Yahtzee yet); the old key is
     then removed. If the move fails (storage full) or the save cannot be used, the old key stays untouched (nothing reads it any more). */
  (function adoptOld() {
    try {
      var PS = g.PartySave, PGm = g.PartyGames, ent = PGm && PGm.get && PGm.get(ID); if (!PS || !PS.peek || !PS.put || !ent || !ent.colors || !g.localStorage) return;
      var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { return; }
      if (raw == null) return;
      if (!PS.peek(ID)) {
        var old = null; try { old = JSON.parse(raw); } catch (e) { old = null; }
        var env = convertOld(old, ent.colors); if (!env) return;
        var r = PS.put(ID, env); if (!r || !r.ok) return;
      }
      localStorage.removeItem(KEY);
    } catch (e) { }
  })();
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = seatCount(api), o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^yzp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>" + (n === 1 ? "One player, alone:" : n + " at the table:") + "</b> " + (n === 1 ? "you try to beat your best score. " : "") + esc(E.describe(o, n) + ". " + ((YZ.Brain && YZ.Brain.NOTE) || "")) +
      " Every die and every box is public: the TV shows the whole table, and your phone holds your own dice and score buttons.");
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec yzp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="yzpExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. In Yahtzee (and in each column of Triple Yahtzee) Expert plays the solved game, the best possible way, and loads a 1 MB table in the background when the game starts; in Yatzy Expert plays like Hard. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    if (api.paintIcons) api.paintIcons(el);
    var eb = el.querySelector("#yzpExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the player count changes in the host's own rows: redraw this box (the saved game's seat count)
    var pl = document.getElementById("players");
    lobbySig = String(seatCount(api));
    if (pl && g.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = String(seatCount(api));
        if (sig !== lobbySig) { lobbySig = sig; api.redraw(); }
      });
      lobbyObs.el = pl; lobbyObs.observe(pl, { childList: true });
    }
  }
  function versionName(c) {
    var v = versionOf(c.version), k = 0; try { k = Object.keys(c.over || {}).length; } catch (e) { }
    return v.name + (k ? " · custom rules" : "") + (c.cpu === "expert" ? " · Expert computer" : "");
  }

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n < 1 || n > 8) throw new Error("Yahtzee is for 1 to 8 seats");   // brief 124: one person can play alone (the solo page's solitaire)
    if (!YZ.Sheet) { await loadSheet(); if (!H.live()) return; }
    var SH = YZ.Sheet;
    var spd = function () { return g.__yzSpeed > 0 ? +g.__yzSpeed : 1; };                 // tests only: a factor on every pause and animation
    var f = function () { return (H.pace() || 1.8) / 1.8 * spd(); };                       // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(40, Math.round(ms * f())); };                 // an animation's length
    var dl = function (ms) { return Math.round(ms * f()); };
    var wait = function (ms) { return H.sleep(Math.max(0, ms) * spd() / 1.8); };           // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__yzp = { rolls: 0, scores: 0, zeros: 0, jokers: 0, yahtzees: 0, bonuses: 0, uppers: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0, leaves: 0, reconnects: 0, previews: 0, fitSteps: 0, fitTight: false,
      pushes: 0, asks: 0, rejected: 0, mismatch: 0, mismatchLog: [], saves: 0, events: [], moves: 0, errors: 0, finished: false, resumed: false, E: E, PURE: PURE, sent: [], tumbles: 0, holdsShown: 0 };

    // ---- the players: seat 0 = first column (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = cfg.cpu === "expert" || h === "expert" ? "expert" : h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
      return away && k === "easy" ? "medium" : k;
    }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: human ? null : cpuSkill(H.isPhone(c), c), color: c }; }
    var players = SEATS.map(function (s, i) { return playerRec(i); });
    // a phone that is away or that left plays through the Brain: keep the engine's seat records in step with the host
    function syncPlayers() { G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|");
    /* one player alone (brief 124): no winner, the score against this player's own best in this Version, from the TV's record book (records.js); the words are the engine's (the solo page says the same) */
    var bestWas = null;
    function readBest(ver) { if (n !== 1 || !H.isPhone(colorOf(0))) return; try { var R = g.Records, l = H.name(colorOf(0)).trim().toLowerCase(); if (R && R.summary) R.summary({ game: ID, ver: ver }).byPlayer.forEach(function (x) { if (!x.cpu && x.name.toLowerCase() === l && typeof x.bestScore === "number") bestWas = x.bestScore; }); } catch (e) { } }
    // brief 79: the host's Save and continue. yzLast = the last kept copy of the game (the start of the last turn); a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var yzLast = null;
    if (H.saveable({ gv: SAVEV, snapshot: function () { return yzLast; }, text: function () { return textOf(yzLast); },
      restore: function (sn) { var r = unpackSave(sn, n, cfg); G = r.G; yzLast = packSave(G); } })) {
      resumed = true; stats.resumed = true;
      G.players.forEach(function (p, i) { p.name = players[i].name; p.human = players[i].human; p.skill = players[i].skill; p.color = players[i].color; });
    }
    if (!G) G = E.newGame(eff(cfg, n), players, null, PREV && PREV.sig === sig ? { first: PREV.first } : null);
    stats.G = G;
    var O = G.o, version = versionOf(O.version), WORD = O.version === "yatzy" ? "Yatzy" : "Yahtzee";
    var CATS = E.categories(O.version), tri = isTri(O.version), NC = tri ? E.NCOLS : 1, sheet = null, spec = null, LAY = null, statusNote = "";
    readBest(O.version);
    var expertOn = (O.version === "yahtzee" || tri) && (cfg.cpu === "expert" || G.players.some(function (p) { return p.skill === "expert"; }));
    if (expertOn) { try { if (YZ.Brain && YZ.Brain.preload) YZ.Brain.preload(); } catch (e) { } }   // the Expert table loads while the roll-off plays

    // ---- the TV screen ----
    H.frame('<div class="yzt" id="yzt" data-n="' + n + '">' +
      '<section class="yzt-left" aria-label="The dice">' +
      '<div class="yzt-meta"><span class="yzt-chip yzt-chip--v" id="yzVer"></span><span class="yzt-chip" id="yzRnd"></span></div>' +
      '<div class="yzt-turn" id="yzTurn" role="status" aria-live="polite"><span class="bg-token" id="yzTok" aria-hidden="true"></span><div><b id="yzTurnT"></b><span id="yzTurnS"></span></div></div>' +
      '<div class="yzt-tray bg-frame" id="yzTray" data-stage-solid data-toast-avoid role="img" aria-label="The five dice"><div class="yzt-dice" id="yzDice"></div><div class="yzt-rolls" id="yzRolls"></div>' +
      '<div class="yzt-cue" id="yzCue" aria-live="polite"><b id="yzCueT"></b><span id="yzCueS"></span></div></div>' +
      '<ol class="yzt-log" id="yzLog" aria-label="What happened"></ol>' +
      '<div class="yzt-over" id="yzOver" role="group" aria-label="Game over"><h2 id="yzOverT"></h2><ol id="yzOverL"></ol><p id="yzOverF"></p></div>' +
      '</section><section class="yzt-card" id="yzCard" data-stage-solid data-toast-avoid aria-label="The score sheet"></section></div>',
      "Players: use your phones");
    var $ = H.$, diceEls = [], tumbling = {}, logLines = [], keptNow = [], pv = null, stepKey = "";
    var DB = publicOf(G), snaps = [], busy = false, fpShow = !resumed, finished = false, epoch = 0, askSeq = 0, evn = 0, evLine = null, say = null, sayT = 0, thinking = -1, dots = 0, dotsT = 0, pushT = 0, askOpen = null, cueT = 0, lastTurn = -2, askKind = "", newCell = null, newT = 0;
    $("yzVer").textContent = version.name;
    H.music("rummy500");

    // ---- drawing ----
    function buildDice() {
      var box = $("yzDice"); box.innerHTML = ""; diceEls = [];
      for (var i = 0; i < G.nd; i++) {
        var slot = document.createElement("div"); slot.className = "yzt-slot"; slot.setAttribute("data-i", i);
        slot.innerHTML = '<div class="yzt-die" role="img"></div><span class="yzt-hold" aria-hidden="true">HELD</span>';
        box.appendChild(slot); diceEls.push({ slot: slot, die: slot.firstElementChild, v: -1 });
      }
    }
    function setFace(i, v) { var d = diceEls[i]; if (!d || d.v === v) return; d.v = v; d.die.innerHTML = (g.YahtzeePhoto && g.YahtzeePhoto.face(v)) || dieSVG(v); d.die.setAttribute("aria-label", v ? "Die showing " + v : "Die not rolled yet"); }
    /* the dice that are marked HELD now: the replay's own marks while a move plays, else what the person on turn has picked on their phone */
    function heldNow() {
      var h = [], i;
      if (busy || DB.over) { for (i = 0; i < G.nd; i++) h.push((DB.held || []).indexOf(i) >= 0); return h; }
      var live = pv && pv.s === E.turnOf(G) && pv.k === stepKey && DB.rolled > 0 && DB.left > 0;
      for (i = 0; i < G.nd; i++) h.push(!!(live && pv.h.indexOf(i) >= 0));
      return h;
    }
    function paintDice() {
      var h = heldNow(), i;
      for (i = 0; i < diceEls.length; i++) {
        if (!tumbling[i]) setFace(i, DB.dice[i]);
        diceEls[i].slot.classList.toggle("is-held", !!h[i]);
      }
    }
    function paintRolls() {
      var box = $("yzRolls"), html = "", i;
      if (box._k !== DB.rolls + ":" + DB.rolled + ":" + DB.over) {
        for (i = 0; i < DB.rolls; i++) html += '<span class="yzt-rp' + (i < DB.rolled ? " is-used" : "") + '" aria-hidden="true"></span>';
        html += "<span>" + (DB.over ? "Game over" : DB.rolled === 0 ? "Ready to roll" : DB.left > 0 ? "Rolled " + DB.rolled + " of " + DB.rolls + " \u00b7 " + DB.left + " left" : "No rolls left: pick a box") + "</span>";
        box.innerHTML = html; box._k = DB.rolls + ":" + DB.rolled + ":" + DB.over;
      }
    }
    /* the paper score sheet (sheet.js) fitted to the screen. tvLayout(): the box beside the dice is W rem wide (1 rem = 24 px on a 1080p TV) and the sheet shares the height among its rows (no scrolling);
       a single card shows the how-to-score line when the label column can be about 19.5 rem, else the names only. Triple Yahtzee has three columns a player: with 5 to 8 seats the columns get narrower and the box wider. */
    function tvLayout() {
      var cells = n * NC, room, how, lw, cw, W;
      if (NC === 1 || n <= 4) {
        cw = NC === 1 ? 0 : 2.95; W = 46; room = W - cells * (NC === 1 ? 4.4 : 2.95) - .5;
        how = room >= 19.5 ? "inline" : "off"; lw = how === "inline" ? Math.min(22, room) : Math.max(9, Math.min(13, room));
      } else { cw = { 5: 2.6, 6: 2.3, 7: 2.0, 8: 1.8 }[n] || 1.8;   /* the card stays under about 53rem so the dice and the turn banner keep 23rem on the left */ lw = 8.6; how = "off"; W = lw + cells * cw + .8; }
      var L = { W: W, how: how, lw: lw, cw: cw, f: cells <= 3 ? "var(--fs-lg)" : cells <= 6 ? "var(--fs-md)" : cells <= 12 ? "var(--fs-sm)" : "var(--fs-micro)", dense: NC > 1 && n > 4, two: false };
      /* big words from the couch: one to three score columns get the two-page card (upper section left, lower section right: rows twice as tall), the text as big as it fits;
         more columns stay on one page, the text again as big as it fits. fitTv tries the list (sheet.js Sheet.fit) */
      /* first every size with nothing under 16 px (the TV's smallest text, 1.3334 rem), then, if none fits, the smaller sizes with the small words at 86 % of the row's size */
      var F = [2.1, 2, 1.9, 1.8, 1.7, 1.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1, .9, .8], list = [], k, p;
      function fl(f, pass) { return (pass ? Math.min(1.3334, f * .86) : 1.3334).toFixed(4) + "rem"; }
      /* up to six score columns (six players, or Triple Yahtzee for two) the two-page card: the rows twice as tall; four to six columns get a wider card and try narrower columns */
      var two = cells <= 6, many = cells >= 4, CW = many ? ["2.6em", "2.4em", "2.2em", "2em"].concat(cells >= 6 && NC > 1 ? ["1.9em", "1.85em"] : []) : [NC > 1 ? "2.5em" : { 1: "4.2em", 2: "3em", 3: "2.5em" }[n] || "2.5em"], q;   // Triple for two: narrower columns keep the box names 16 px (as yahtzee/game.js)
      for (p = 0; p < 2; p++) for (k = two ? 0 : 3; k < F.length; k++) {
        if (p === 0 && F[k] < 1.3 || p === 1 && F[k] * .86 >= 1.3334) continue;
        if (two) {
          if (n === 1 && NC === 1 && F[k] >= 1.6) list.push({ f: F[k] + "rem", floor: fl(F[k], p), cw2: CW[0], how: "short", two: true });
          for (q = 0; q < CW.length; q++) list.push({ f: F[k] + "rem", floor: fl(F[k], p), cw2: CW[q], how: "off", two: true });
        } else { if (how === "inline") list.push({ f: F[k] + "rem", floor: fl(F[k], p), how: "inline" }); list.push({ f: F[k] + "rem", floor: fl(F[k], p), how: "off" }); }
      }
      if (two) { L.W = many ? 52 : 48; L.two = true; L.dense = false; }
      L.list = list;
      return L;
    }
    function buildCard() {
      var el = $("yzCard"), st = el.style, tv = $("yzt");
      LAY = tvLayout();
      spec = { version: O.version, cats: CATS, nCols: NC, players: G.players.map(function (p) { return { name: p.name, seat: 1 }; }), ubAt: E.UPPER_AT, ubVal: E.ubValue(O), ybVal: E.YB, showYb: O.version !== "yatzy" && !!O.yBonus };
      st.setProperty("--ys-f", LAY.f); st.setProperty("--ys-cw", LAY.cw ? LAY.cw + "rem" : "0px"); st.setProperty("--ys-lw", LAY.lw + "rem"); st.setProperty("--ys-rowh", "0px"); st.setProperty("--ys-nmin", "1.3334rem");   /* names and Triple's column numbers: 16 px and more */
      tv.style.setProperty("--cardw", LAY.W + "rem"); tv.classList.toggle("is-c3dense", LAY.dense);
      sheet = SH.render(el, spec, {});
      sheet.heads.forEach(function (h, s) { h.el.style.setProperty("--seat", hex(s)); });
      names(); el.classList.remove("is-tight");
      if (g.ResizeObserver) { if (fitObs) fitObs.disconnect(); fitObs = new g.ResizeObserver(fitSoon); fitObs.observe(el); }
      fitSoon();
    }
    /* the card never clips: the host's top and bottom bars leave the card less height than the solo page has; the biggest text that fits is found (Sheet.fit) after the build and on every size change of the card */
    var fitObs = null, fitT = 0;
    function rowsClipped() {
      var el = $("yzCard"), rs = el ? el.querySelectorAll(".ys-r") : [], i;
      for (i = 0; i < rs.length; i++) if (rs[i].offsetParent !== null && rs[i].scrollHeight > rs[i].clientHeight + 2) return true;
      return false;
    }
    function fitTv() {
      fitT = 0; if (!H.live() || !sheet) return;
      var el = $("yzCard");
      if (!el || el.clientHeight < 40) return;
      if (SH.fit && LAY.list && LAY.list.length) {
        var c = SH.fit(sheet, el, LAY.list, sheetModel(DB, { cur: curSeat(), view: -1, how: LAY.how, fit: true, newCell: null, cells: previewMap(), on: false }));
        if (c) { LAY.f = c.f; LAY.how = c.how; LAY.two = !!c.two; LAY.pick = LAY.list.indexOf(c); stats.fitSteps = LAY.pick; stats.fitTight = rowsClipped(); }
        return;
      }
      if (rowsClipped() && !el.classList.contains("is-tight")) { el.classList.add("is-tight"); stats.fitTight = true; }
    }
    function fitSoon() { if (!fitT) fitT = setTimeout(fitTv, 60); }
    function specNames() { G.players.forEach(function (p, s) { if (spec.players[s].name !== p.name) spec.players[s].name = p.name; }); }
    function names() {
      if (!sheet) return;
      specNames();
      G.players.forEach(function (p, s) { var h = sheet.heads[s]; if (h) h.el.setAttribute("title", p.name + (H.isPhone(colorOf(s)) ? "" : " (computer)")); });
    }
    /* the cells the seat on turn could write now (faint pencil points on the sheet), with the box and column their phone has picked: null = nothing to show */
    function previewMap() {
      if (busy || DB.over || DB.rolled < 1 || fpShow) return null;
      var t = E.turnOf(G); if (t < 0 || t !== DB.cur || JSON.stringify(G.dice) !== JSON.stringify(DB.dice)) return null;
      var pk = pv && pv.s === DB.cur && pv.k === stepKey && pv.c ? { c: pv.c, col: pv.col || 0 } : null;
      return prevCells(G, t, pk);
    }
    function curSeat() { return fpShow || DB.over ? -1 : DB.cur; }
    function paintCard() {
      specNames();
      sheet.update(sheetModel(DB, { cur: curSeat(), view: -1, how: LAY.how, fit: true, two: LAY.two, newCell: newCell, cells: previewMap(), on: false }));
      names();
    }
    function turnSeat() { return DB.over || fpShow ? -1 : DB.cur; }
    function paintTurn() {
      var s = turnSeat(), tok = $("yzTok"), box = $("yzTurn");
      $("yzRnd").textContent = "Round " + Math.min(DB.round, DB.R) + " of " + DB.R;
      if (s < 0) {
        box.style.removeProperty("--seat"); tok.innerHTML = ""; $("yzTurnT").textContent = DB.over ? "Game over" : "Getting ready"; $("yzTurnS").textContent = DB.over ? "" : "Who goes first?"; return;
      }
      var c = colorOf(s), human = H.isHuman(c), phone = H.isPhone(c);
      box.setAttribute("style", H.seatStyle(hex(s))); tok.innerHTML = esc((G.players[s].name.trim().charAt(0) || "?").toUpperCase());
      $("yzTurnT").textContent = nm(s) + "'s turn";
      var sub;
      if (say && say.s === s) sub = "“" + say.text + "”";
      else if (human) sub = askOpen === c ? (DB.rolled === 0 ? "Roll the dice on your phone" : DB.left > 0 ? "Hold dice, then roll again or pick a box" : "Pick a box on your phone") : "Playing on a phone";
      else sub = phone ? "Away: the computer plays" : thinking === s ? "Computer is thinking" + ".".repeat(dots % 4) : "Computer";
      $("yzTurnS").textContent = sub;
    }
    function paintLog() {
      var l = $("yzLog"), k = n >= 7 ? 2 : n >= 5 ? 3 : 4, show = logLines.slice(-k), h = show.map(function (x) { return '<li class="' + (x.k === "win" ? "is-win" : x.k === "bad" ? "is-bad" : "") + '">' + esc(x.t + (x.s ? " · " + x.s : "")).replace(/(\d) (?=\d)/g, "$1\u00a0") + "</li>"; }).join("");   /* the dice of a roll stay on one line */
      if (l._h !== h) {
        l._h = h; l.innerHTML = h;
        var col = l.parentNode, bot = col && col.getBoundingClientRect ? col.getBoundingClientRect().bottom : 0;   /* the oldest lines go when the wrapped ones would run past the column */
        while (bot && l.children.length > 1 && l.getBoundingClientRect().bottom > bot + 1) l.removeChild(l.firstChild);
      }
    }
    function statusLine() {
      if (G.over) return "Game over";
      var s = E.turnOf(G), c = colorOf(s), base;
      if (fpShow) return "Deciding who goes first";
      if (H.isHuman(c)) base = nm(s) + ": " + (G.rolled === 0 ? "roll the dice on your phone" : G.rolled < G.o.rolls ? "hold, roll again or score on your phone" : "pick a box" + (tri ? " and a column" : "") + " on your phone");
      else base = nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is playing");
      return statusNote ? statusNote + " \u00b7 " + base : base;   // Triple: the computer's last box in words ("Maria scores 25 in Full House, column 3") until the next move starts
    }
    function setStatus() { var st = statusLine(); H.status(esc(st)); }
    function paintAll() { paintDice(); paintRolls(); paintCard(); paintTurn(); paintLog(); }
    function sync() { if (!G) return; paintAll(); setStatus(); }
    function pulseEl(el) { if (!el || calm() || !el.animate) return; try { el.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)", offset: .4 }, { transform: "scale(1)" }], { duration: sp(360), easing: "ease-out" }); } catch (e) { } }
    /* the big cue over the dice: a Yahtzee, a bonus, a Joker */
    function cue(title, subtitle, kind, ms) {
      var el = $("yzCue"); $("yzCueT").textContent = title; $("yzCueS").textContent = subtitle || ""; el.className = "yzt-cue" + (kind ? " is-" + kind : "");
      clearTimeout(cueT);
      if (calm() || !el.animate) { el.style.opacity = "1"; cueT = setTimeout(function () { el.style.opacity = "0"; }, dl(ms || 1400)); return; }
      try { el.style.opacity = "0"; el.animate([{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "scale(1.04)", offset: .2 }, { opacity: 1, transform: "scale(1)", offset: .8 }, { opacity: 0, transform: "scale(1)" }], { duration: sp(ms || 1400), easing: "ease-out" }); } catch (e) { }
    }
    /* the dice that were rolled tumble (the kept ones stay put), faces cycling, then they land on the engine's values */
    function tumble(idx, finals, ms) {
      if (!idx.length) return Promise.resolve();
      stats.tumbles += idx.length;
      if (calm()) { idx.forEach(function (i) { setFace(i, finals[i]); }); return Promise.resolve(); }
      if (g.YahtzeePhoto && g.YahtzeePhoto.on()) {   /* the photograph look: the die itself tumbles (yahtzee/photo.js), then shows its value */
        idx.forEach(function (i, k) { tumbling[i] = true; diceEls[i].v = -2; g.YahtzeePhoto.roll(diceEls[i].die, ms + k * 40, k); setTimeout(function () { if (H.live()) setFace(i, finals[i]); }, Math.round((ms + k * 40) * .9)); });
        return new Promise(function (res) { setTimeout(function () { idx.forEach(function (i) { delete tumbling[i]; if (H.live()) setFace(i, finals[i]); }); res(); }, ms + idx.length * 40); });
      }
      idx.forEach(function (i, k) {
        tumbling[i] = true;
        try { diceEls[i].die.animate([{ transform: "translateY(0) rotate(0deg)" }, { transform: "translateY(-1.1rem) rotate(" + (k % 2 ? -150 : 150) + "deg)", offset: .4 }, { transform: "translateY(0) rotate(" + (k % 2 ? -360 : 360) + "deg)" }], { duration: ms + k * 40, easing: "cubic-bezier(.3,.7,.3,1)" }); } catch (e) { }
      });
      return new Promise(function (res) {
        var iv = setInterval(function () { if (!H.live()) { clearInterval(iv); res(); return; } idx.forEach(function (i) { setFace(i, 1 + Math.floor(Math.random() * 6)); }); }, 85);
        setTimeout(function () { clearInterval(iv); idx.forEach(function (i) { delete tumbling[i]; setFace(i, finals[i]); }); res(); }, ms + idx.length * 40);
      });
    }

    // ---- what the phones may know: a snapshot per seat, taken when the table shows the position (never earlier) ----
    function commit() { var s; snaps = []; for (s = 0; s < n; s++) snaps.push(E.snapshot(G, s)); }
    function xFor() {
      var hexes = [], cpus = [], aways = [], i;
      for (i = 0; i < n; i++) { var c = colorOf(i); hexes.push(hex(i)); cpus.push(!H.isPhone(c)); aways.push(H.isAway(c) && H.isPhone(c)); }
      return { solo: n === 1 && G.over ? E.soloWords(G.tot[0], bestWas) : "", hex: hexes, cpu: cpus, away: aways, ev: evLine, say: say ? { s: say.s, t: say.text } : null, ver: version.name, busy: busy, kept: keptNow.slice() };
    }
    function phoneSt(c, kind) {
      var i = ixOf(c); if (i < 0) return null;
      if (!snaps[i]) snaps[i] = E.snapshot(G, i);
      var X = xFor(); X.k = epoch + ":" + askSeq; X.ask = kind || null; X.wait = fpShow;
      if (pv && pv.s === i && pv.k === stepKey && !busy) X.pv = { h: pv.h.slice(), c: pv.c, col: pv.col || 0 };   // the live holds and pick come back with a reloaded phone
      return viewFor(snaps[i], X);
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }
    /* the start of a turn (after a score, or the first turn): a plain copy goes to the host, which writes it soon (and at once for Save and quit). A turn in progress (dice rolled, hold marks) is not kept. */
    function saveLive() {
      if (!H.live() || !G || G.over || G.rolled !== 0) return;
      yzLast = packSave(G); stats.saves++; H.turnDone();
    }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; paintTurn(); }, 380); paintTurn(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function repaintTable() { sync(); }

    // ---- the replay of a move: one step per engine event ----
    async function doStep(st, nx, pv0) {
      var s = st.s, who = s != null && s >= 0 && G.players[s] ? nm(s) : "";
      switch (st.k) {
        case "roll": {
          stats.rolls++;
          var cpuMover = !H.isHuman(colorOf(s)), first = st.n === 1;
          DB.held = st.kept.slice(); DB.rolled = DB.rolled; paintDice();
          if (st.kept.length) { stats.holdsShown++; H.sfx("click"); await wait(cpuMover ? 1000 : 380); if (!H.live()) return; }
          H.sfx("dice");
          applyStep(DB, st); DB.held = [];
          var finals = st.dice;
          await tumble(st.rolled, finals, sp(first ? 820 : 720));
          if (!H.live()) return;
          paintDice(); paintRolls(); paintCard();
          if (st.five) { stats.yahtzees++; H.sfx("bell"); cue(O.version === "yatzy" ? "YATZY!" : "YAHTZEE!", nm(s) + " rolled five alike", "", 1700); pulseEl($("yzTray")); await wait(1100); }
          else await wait(first ? 420 : 300);
          return;
        }
        case "score": {
          stats.scores++; if (st.zero) stats.zeros++; if (st.joker) stats.jokers++;
          applyStep(DB, st); newCell = { s: s, c: st.c, col: st.col }; clearTimeout(newT); newT = setTimeout(function () { newCell = null; if (H.live()) paintCard(); }, dl(1000));
          paintCard(); paintRolls();
          H.sfx(st.zero ? "tick" : "coin");
          var bxn = boxName(O.version, st.c) + colText(O.version, st.col);
          if (st.joker) cue("JOKER!", who + " scores " + st.pts + " in " + bxn, "", 1500);
          else if (st.zero) cue("0 in " + bxn, who + " scratches a box", "bad", 1300);
          else cue("+" + st.pts, who + " writes it in " + bxn, "calm", 1200);
          await wait(nx && (nx.k === "yb" || nx.k === "ub") ? 650 : 1000); return;
        }
        case "yb": { stats.bonuses++; applyStep(DB, st); paintCard(); H.sfx("bell"); cue(WORD + " bonus +" + st.pts, who + " earns " + st.pts + " more" + colText(O.version, st.col), "", 1500); await wait(1100); return; }
        case "ub": { stats.uppers++; applyStep(DB, st); paintCard(); H.sfx("bell"); cue("Upper bonus +" + st.pts, who + " reached " + E.UPPER_AT + " in the upper boxes" + colText(O.version, st.col), "", 1500); await wait(1100); return; }
        case "turn": {
          var newTurn = st.rolled === 0;
          applyStep(DB, st); paintDice(); paintRolls(); paintCard(); paintTurn();
          if (newTurn && st.s !== lastTurn && H.isHuman(colorOf(st.s))) H.sfx("turn");
          if (newTurn) lastTurn = st.s;
          return;
        }
        case "over": { applyStep(DB, st); paintAll(); return; }
        default: return;
      }
    }
    function verify(label, ev) {
      var diff = pubDiff(DB, publicOf(G));
      if (diff.length) { stats.mismatch++; stats.mismatchLog.push({ at: label, ev: ev ? ev.map(function (e) { return e.k; }).join(">") : "", diff: diff }); DB = publicOf(G); paintAll(); }
      return !diff.length;
    }

    // ---- the moves ----
    function legalOk(s, m) { return E.isLegalMove(G, s, m); }
    async function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return false; }
      busy = true; epoch++; say = null; clearTimeout(sayT); pv = null; statusNote = "";
      var ev = r.ev, ln = lineFor(ev, nm, O.version), line = null;
      try { if (YZ.Brain && YZ.Brain.react) line = YZ.Brain.react(G, ev); } catch (x) { line = null; }
      stats.moves++; stats.events.push(ev.map(function (e) { return e.k; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      var rollEv = ev.filter(function (e) { return e.k === "roll"; })[0];
      if (rollEv) keptNow = rollEv.kept.slice(); else keptNow = [];
      try {
        var steps = stepsFor(DB, ev), pvs = null, i;
        for (i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i], steps[i + 1], pvs); pvs = steps[i]; }
        verify("move", ev);
      } catch (err) { stats.errors++; if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      if (ln) { evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "" }; logLines.push(ln); if (logLines.length > 8) logLines.shift(); }
      if (tri && ln && m.t === "score" && !H.isHuman(colorOf(m.s))) statusNote = ln.t + (ln.s ? " \u00b7 " + ln.s : "");   // the computer's box, said in the status line
      commit(); busy = false; stepKey = epoch + ":" + askSeq;
      if (line && line.text) { say = line; sayT = setTimeout(function () { if (say === line) { say = null; if (H.live()) { paintTurn(); pushSoon(); } } }, dl(3800)); }
      saveLive(); sync(); pushNow();
      return true;
    }
    function pickCpu(s) {
      var BR = YZ.Brain, m = null;
      try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
      if (!m || !legalOk(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the deciding runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c);
      var tf = 1; try { if (YZ.Brain && YZ.Brain.think) tf = YZ.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is playing");
      startDots(s); sync(); pushNow();
      await wait(240);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(640 * tf * f()) - dt - Math.round(240 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (hold, roll or pick a box, then confirm, there); the answer is checked against the engine's legal moves */
    async function humanMove(s, c) {
      var ep = epoch; askSeq++; stats.asks++; stepKey = epoch + ":" + askSeq; pv = null;
      H.hint(nm(s) + ": " + (G.rolled === 0 ? "roll the dice on your phone" : "play on your phone"));
      askOpen = c; askKind = "move"; sync();
      var r = await H.turn(c, phoneSt(c, "move"), { title: G.rolled === 0 ? "Your turn: roll" : "Your turn", sub: G.rolled === 0 ? "Press Roll" : "Hold dice and roll again, or pick a box", timeoutMs: g.__yzTO || 0 });
      askOpen = null; askKind = ""; pv = null;
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || !legalOk(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; stats.sent.push(m); if (stats.sent.length > 80) stats.sent.shift(); return m;
    }
    async function loop() {
      while (H.live() && !G.over) {
        syncPlayers(); if (!busy) commit();
        var s = E.turnOf(G), c = colorOf(s), ep = epoch, m = null;
        if (s < 0) return;
        sync(); pushNow();
        if (H.isHuman(c)) {
          var r = await humanMove(s, c);
          if (!H.live() || (r && r.stop)) return;
          if (r && r.stale) continue;
          if (r) m = r;
          else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted by a rejoin or a rig, the seat is a person's again: ask again
        }
        if (!m) { if (ep !== epoch) continue; m = await cpuMove(s, c); if (!H.live()) return; if (!m) { if (ep !== epoch || H.isHuman(c)) continue; await wait(100); continue; } }
        if (!(await applyMove(m))) { H.toast("That move is not allowed."); await wait(300); }
      }
    }

    // ---- the phones' own messages and the seats ----
    /* a phone shows its held dice and its picked box live: {h: [indexes], c: box id | null, k: the step it was made at} */
    H.onView(function (c, d) {
      stats.views++; if (!d || typeof d !== "object" || !G || G.over || fpShow || busy) return;
      var s = ixOf(c); if (s < 0 || s !== E.turnOf(G) || !H.isHuman(c)) return;
      if (d.h === undefined && d.c === undefined) return;
      if (typeof d.k === "string" && d.k !== stepKey) return;
      var h = Array.isArray(d.h) ? d.h.filter(function (x, i2, a) { return typeof x === "number" && x >= 0 && x < G.nd && x === Math.floor(x) && a.indexOf(x) === i2; }) : [];
      var col = tri ? (typeof d.col === "number" && d.col === Math.floor(d.col) && d.col >= 0 && d.col < NC ? d.col : 0) : 0, cd = tri ? G.card[s][col] : G.card[s];
      var box = typeof d.c === "string" && cd.hasOwnProperty(d.c) && cd[d.c] === null ? d.c : null;
      pv = { s: s, h: h, c: box, k: stepKey }; if (tri) pv.col = col; stats.previews++; stats.lastPv = pv;
      paintDice(); paintCard();
    });
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); names(); if (!busy) commit(); sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      names(); if (askOpen === c) { try { H.interrupt(c); } catch (e) { } }
      if (!busy) commit(); sync(); pushNow();
    });
    function onResize() { if (!H.live()) return; sync(); fitSoon(); }
    g.addEventListener("resize", onResize);
    if (g.YahtzeePhoto && g.YahtzeePhoto.on()) g.YahtzeePhoto.page("tv");
    H.onEnd(function () { if (g.BGPhoto) g.BGPhoto.page(null); clearInterval(dotsT); clearTimeout(pushT); clearTimeout(sayT); clearTimeout(cueT); clearTimeout(newT); clearTimeout(fitT); if (fitObs) { fitObs.disconnect(); fitObs = null; } g.removeEventListener("resize", onResize); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });

    // the Victory rows: the winner(s), then by total
    H.standings(function () {
      var st = G.over ? E.standings(G) : null, ord = function (n) { return n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"); };
      return G.players.map(function (p, s) {
        var w = G.over && G.winners.indexOf(s) >= 0, sc = G.tot[s], tie = "";
        if (st) { var me = st.filter(function (r) { return r.s === s; })[0]; if (me && st.filter(function (r) { return r.place === me.place; }).length > 1) tie = " \u00b7 tied " + ord(me.place); }   // the Victory card numbers its rows one by one; a shared place is said in words
        var rowS = tri && st ? st.filter(function (r) { return r.s === s; })[0] : null;
        return { name: p.name, color: hex(s), v: (rowS ? totalsText(rowS) : sc + (sc === 1 ? " point" : " points")) + tie, s: [w ? 1 : 0, sc], win: w, at: 0, k: s };
      });
    });

    // ---- the end screen: standings (ties share a place) and a few facts ----
    function showOver() {
      var rows = E.standings(G), el = $("yzOver"), t = n === 1 ? "Final score " + G.tot[0] : G.winners.length > 1 ? "A tie at the top: " + G.winners.map(nm).join(" & ") : nm(G.winner) + " wins with " + G.tot[G.winner] + "!";
      $("yzOverT").textContent = t;
      $("yzOverL").innerHTML = rows.map(function (r) {
        var tied = rows.filter(function (q) { return q.place === r.place; }).length > 1;
        return '<li class="' + (r.win ? "is-win" : "") + '" style="--seat:' + hex(r.s) + '"><b>' + r.place + (tied ? "=" : "") + "</b><span>" + esc(r.name) + "</span><i>" + totalsText(r) + "</i></li>";
      }).join("");
      $("yzOverF").textContent = (n === 1 && H.isPhone(colorOf(0)) ? E.soloWords(G.tot[0], bestWas) + " " : "") + factsFor(G).join(" · ");
      el.classList.add("is-on"); var tv = $("yzt"); if (tv) tv.classList.add("is-over");
    }

    // ---- tests only: set the table (the engine's own _rig keeps its invariants), redraw it, let the turn start from it ----
    stats.rig = function (r) {
      if (busy || fpShow || G.over) return false;
      try { E._rig(G, r); } catch (e) { stats.rigError = String(e); return false; }
      epoch++; DB = publicOf(G); keptNow = []; pv = null;
      commit(); sync(); pushNow(); if (askOpen != null) { try { H.interrupt(askOpen); } catch (e) { } } return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, cur: G.turn, round: G.round, rolled: G.rolled, dice: G.dice.slice(), turns: G.turns, ask: askOpen, askKind: askKind, epoch: epoch, askSeq: askSeq, thinking: thinking, resumed: resumed, stepKey: stepKey, tot: G.tot.slice(), held: heldNow() }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.pub = function () { return { DB: DB, real: publicOf(G) }; };
    stats.cardText = function () { var o = {}; Object.keys(sheet.rows).forEach(function (id) { o[id] = sheet.rows[id].cells.map(function (cs) { var q = cs.map(function (c) { return c && c.v ? c.v.textContent : ""; }); return NC === 1 ? q[0] : q; }); }); return o; };
    stats.sheet = function () { return sheet; };
    stats.layout = function () { return LAY; }; stats.sheet = function () { return sheet; };

    // ---- start: the table, who goes first, then the moves ----
    buildDice(); buildCard(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    H.hint(resumed ? "The saved game continues" : "Deciding who goes first…");
    commit(); pushNow();
    if (resumed) {
      fpShow = false; DB = publicOf(G); commit(); sync(); pushNow();
      cue("Saved game", "Round " + Math.min(G.round, G.R) + " of " + G.R + " · " + nm(E.turnOf(G)) + " is up", "calm", 1800);
      await wait(900);
      if (!H.live()) return;
    } else {
      var B = BG(), fp = E.firstPlayer(G);
      if (fp.mode === "dice" && B && B.firstPlayer) {
        var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (w) { vals[w] = r.dice[w]; }); return { who: r.who, vals: vals, top: r.top }; });
        await H.first({ mode: "dice", dice: G.nd, eyebrow: "Who goes first?", title: fp.title, players: H.fpPlayers(), rounds: rounds, winner: fp.winner, result: function () { return fp.result; } }, colorOf(fp.first), null);
        if (!H.live()) return;
      } else if (n === 1) {
        cue(nm(0) + (H.isPhone(colorOf(0)) ? " plays alone" : " plays"), !H.isPhone(colorOf(0)) ? "one computer, " + plural(G.R, "round") : bestWas == null ? "Set a first best score" : "Your best so far: " + bestWas, "calm", 2200);
        await wait(1700); if (!H.live()) return;
      } else if (fp.mode !== "dice") {
        cue(nm(fp.first) + " starts", fp.rule === "rotate" ? "the start passes on each game" : "player 1 starts", "calm", 1800);
        await wait(1200); if (!H.live()) return;
      }
      fpShow = false; busy = true; sync();
      var tw = 0; if (expertOn) { await new Promise(function (res) { var done = false, fin = function () { if (!done) { done = true; res(); } }; try { YZ.Brain.whenReady(fin); } catch (e) { fin(); } setTimeout(fin, 4500); }); }
      if (!H.live()) return;
      if (n > 1) { cue(nm(fp.first) + " starts", WORD + " · " + plural(G.R, "round"), "calm", 1500);
      await wait(900); }
      if (!H.live()) return;
      commit(); busy = false; saveLive(); sync(); pushNow();
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots();
    try { if (YZ.Brain && YZ.Brain.finish) YZ.Brain.finish(G); } catch (e) { }
    PREV = { sig: sig, first: G.first };
    commit(); sync(); pushNow(); H.hint("Game over");
    var wn = G.winners.length > 1 ? G.winners.map(nm).join(" & ") : nm(G.winner);
    H.status(esc(n === 1 ? "Final score " + G.tot[0] : G.winners.length > 1 ? "A tie at the top" : wn + " wins the game!"));
    showOver();
    await wait(5400);
    if (!H.live()) return;
    stats.overCalls = (stats.overCalls || 0) + 1;   // test hook: H.over is called exactly once a game
    var yz = 0, ubn = 0, zr = 0; E.standings(G).forEach(function (r) { yz += r.yahtzees; if (r.upperBonus) ubn++; zr += r.zeros; });   // brief 104: the solo page's facts
    H.over(wn, [["rounds", G.R], [yz === 1 ? WORD : WORD + "s", yz], [ubn === 1 ? "upper bonus" : "upper bonuses", ubn], [zr === 1 ? "zero" : "zeros", zr]], n === 1 && H.isPhone(colorOf(0)) ? { title: "Final score " + G.tot[0], sub: nm(0) + " played alone. " + E.soloWords(G.tot[0], bestWas) } : null);
  }

  PG.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true,
    expertSeats: true,   // brief 124: a computer of its own can play at Expert (the host's seat cards)
    saveKit: { gv: SAVEV, pack: packSave, unpack: unpackSave, text: textOf, convertOld: convertOld, KEY: KEY, defaults: defaults, eff: eff }   // brief 79: the pure save pieces (the node tests use them; the host ignores this)
  });
})(typeof window !== "undefined" ? window : globalThis);
