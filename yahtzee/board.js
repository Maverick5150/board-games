/* YAHTZEE (the Scandinavian Yatzy and Triple Yahtzee too): the page's pure helpers and its dice. No rules here (engine.js), no pace and no page flow (game.js), the score sheet is sheet.js.
   window.YahtzeePage = { Pure, Board }
   Pure  (no DOM; the tests run it against the engine): the display state of the table while a move is replayed (publicOf / applyStep / stepsFor / pubDiff), the plain-words lines
         for a move (lineFor), the model the paper sheet draws (sheetModel / prevCells), the facts for the end (factsFor), the die face (dieSVG) and the INPUT STATE MACHINE of a person's turn:
         S = { holds: [bool x 5], pick: box id | null, col: column 0..2 | null }
           - tapping a die flips its hold (only while there are rolls left and a roll has been made); a hold change clears the picked box;
           - "Roll again" sends keep = the held indexes (never all five: then the button is off and the hint says to pick a box);
           - a box is PICKED first (it lights up, the big button reads "Score 25 in Full House", a zero warns); a second tap on it (touch, mouse) clears it, the button writes it in;
             Triple Yahtzee: the pick is a box IN A COLUMN ("Score 40 in Large Straight, column 2"); tapping the same box in another column moves the pick;
           - boxes the Joker rule forbids are off, with a short reason ("Joker: use Ones").
         Display state D = { dice, rolled, left, rolls, cur, round, R, n, version, ncols, cols:[per seat: [per column: {card, up, ub, yb, tot}]], card (the same card objects: the card for one column,
         an array of three for Triple), tot / up / ub / yb per seat (the grand numbers), over, held }.
   Board (DOM): dice(box, n, onTap) builds the five die buttons. */
(function (g) {
"use strict";
var YZ = g.Yahtzee, E = YZ && YZ.Engine;
if (!E) return;
var PU = {}, PB = {};

/* ================= pure helpers ================= */
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function allSame(d) { var i; if (!d.length || !(d[0] > 0)) return false; for (i = 1; i < d.length; i++) if (d[i] !== d[0]) return false; return true; }
function boxName(version, id) { return (E.NAMES[version] || E.NAMES.yahtzee)[id] || id; }
function initials(name) { var m = /^(You|Player|CPU|Computer)\s*(\d*)$/.exec(String(name)); return m ? (m[1] === "You" ? "Y" : m[1].charAt(0) + m[2]) : String(name).charAt(0).toUpperCase(); }
function wordOf(version) { return version === "yatzy" ? "Yatzy" : "Yahtzee"; }
function isTriple(version) { return version === E.TRIPLE; }
PU.plural = plural; PU.allSame = allSame; PU.boxName = boxName; PU.initials = initials; PU.wordOf = wordOf;
/* the key of one cell of a card: "box|column" (column 0 for the Versions with a single card) */
PU.pk = function (c, col) { return c + "|" + (col || 0); };
PU.cardOf = function (G, s, col) { var x = G.card[s]; return Array.isArray(x) ? x[col || 0] : x; };
PU.colText = function (version, col) { return isTriple(version) && col != null ? ", column " + (col + 1) : ""; };

var PIPS = { 0: [], 1: [[50, 50]], 2: [[29, 29], [71, 71]], 3: [[27, 27], [50, 50], [73, 73]], 4: [[29, 29], [71, 29], [29, 71], [71, 71]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[29, 25], [71, 25], [29, 50], [71, 50], [29, 75], [71, 75]] };
/* a die face: an ivory rounded square with its pips; the colours come from CSS (.yz-df, .yz-dp); a die that has not been rolled is a faint dashed outline */
PU.dieSVG = function (v) {
  v = v >= 1 && v <= 6 ? v : 0;
  var s = '<svg class="yz-d" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect class="yz-df' + (v ? "" : " is-blank") + '" x="3" y="3" width="94" height="94" rx="19"/><g class="yz-dp">', p = PIPS[v], i;
  for (i = 0; i < p.length; i++) s += '<circle cx="' + p[i][0] + '" cy="' + p[i][1] + '" r="9.5"/>';
  return s + "</g></svg>";
};
PU.PIPS = PIPS;

/* ---------- the display state of the table (what the page shows while a move is replayed): everything is public ---------- */
function cp(o) { var q = {}, k; for (k in o) q[k] = o[k]; return q; }
function colsOfG(G, s) {
  if (G.colTot) return [0, 1, 2].map(function (c) { return { card: cp(G.card[s][c]), up: G.colUp[s][c], ub: G.colUb[s][c], yb: G.colYb[s][c], tot: G.colTot[s][c] }; });
  return [{ card: cp(G.card[s]), up: G.up[s], ub: G.ub[s], yb: G.yb[s], tot: G.tot[s] }];
}
function cardsFrom(cols) { return cols.map(function (cs) { return cs.length > 1 ? cs.map(function (c) { return c.card; }) : cs[0].card; }); }
PU.publicOf = function (G) {
  var cols = G.card.map(function (x, s) { return colsOfG(G, s); });
  return { dice: G.dice.slice(), rolled: G.rolled, left: G.o.rolls - G.rolled, rolls: G.o.rolls, cur: G.over ? -1 : G.turn, round: G.round, R: G.R, n: G.n, version: G.o.version,
    ncols: cols[0].length, cols: cols, card: cardsFrom(cols), tot: G.tot.slice(), up: G.up.slice(), ub: G.ub.slice(), yb: G.yb.slice(), over: !!G.over, held: [] };
};
PU.copyPub = function (D) {
  var cols = D.cols.map(function (cs) { return cs.map(function (c) { return { card: cp(c.card), up: c.up, ub: c.ub, yb: c.yb, tot: c.tot }; }); });
  return { dice: D.dice.slice(), rolled: D.rolled, left: D.left, rolls: D.rolls, cur: D.cur, round: D.round, R: D.R, n: D.n, version: D.version,
    ncols: D.ncols, cols: cols, card: cardsFrom(cols), tot: D.tot.slice(), up: D.up.slice(), ub: D.ub.slice(), yb: D.yb.slice(), over: D.over, held: (D.held || []).slice() };
};
/* what differs between two display states (the held marks are display only and never compared) */
PU.pubDiff = function (a, b) {
  var out = [], i, j, k;
  function cmp(name, x, y) { if (JSON.stringify(x) !== JSON.stringify(y)) out.push(name + ": " + JSON.stringify(x) + " vs " + JSON.stringify(y)); }
  cmp("dice", a.dice, b.dice); cmp("rolled", a.rolled, b.rolled); cmp("left", a.left, b.left); cmp("cur", a.cur, b.cur); cmp("round", a.round, b.round); cmp("over", a.over, b.over);
  cmp("tot", a.tot, b.tot); cmp("up", a.up, b.up); cmp("ub", a.ub, b.ub); cmp("yb", a.yb, b.yb);
  for (i = 0; i < a.cols.length; i++) for (j = 0; j < a.cols[i].length; j++) {
    var x = a.cols[i][j], y = b.cols[i] && b.cols[i][j];
    if (!y) { out.push("col " + i + "." + j + " missing"); continue; }
    for (k in x.card) if (x.card[k] !== y.card[k]) out.push("card " + i + (a.ncols > 1 ? "/" + j : "") + "." + k + ": " + x.card[k] + " vs " + y.card[k]);
    ["up", "ub", "yb", "tot"].forEach(function (f) { if (x[f] !== y[f]) out.push("col " + i + "/" + j + " " + f + ": " + x[f] + " vs " + y[f]); });
  }
  return out;
};
/* one step of the replay changes the display state; the engine's events map one to one (roll, score, yb, ub, turn, over) */
PU.applyStep = function (D, st) {
  var i, cd;
  switch (st.k) {
    case "roll": D.dice = st.dice.slice(); D.rolled = st.n; D.left = st.left; break;
    case "score": cd = D.cols[st.s][st.col || 0]; cd.card[st.c] = st.pts; cd.tot += st.pts; D.tot[st.s] += st.pts; if (E.isUpper(st.c)) { cd.up += st.pts; D.up[st.s] += st.pts; } break;
    case "yb": cd = D.cols[st.s][st.col || 0]; cd.yb++; cd.tot += st.pts; D.yb[st.s] = st.n; D.tot[st.s] += st.pts; break;
    case "ub": cd = D.cols[st.s][st.col || 0]; cd.ub = st.pts; cd.tot += st.pts; D.ub[st.s] += st.pts; D.tot[st.s] += st.pts; break;
    case "turn":
      D.cur = st.s; D.round = st.round; D.rolled = st.rolled; D.left = D.rolls - st.rolled;
      if (!st.rolled) { for (i = 0; i < D.dice.length; i++) D.dice[i] = 0; D.held = []; }
      break;
    case "over": D.over = true; D.cur = -1; D.rolled = 0; D.left = D.rolls; D.round = D.R + 1; for (i = 0; i < D.dice.length; i++) D.dice[i] = 0; D.held = []; break;
  }
  return D;
};
PU.stepsFor = function (ev) {
  var out = [];
  ev.forEach(function (e) {
    if (e.k === "roll") out.push({ k: "roll", s: e.s, dice: e.dice.slice(), kept: e.kept.slice(), rolled: e.rolled.slice(), n: e.n, left: e.left, first: e.n === 1, five: allSame(e.dice) });
    else if (e.k === "score") out.push({ k: "score", s: e.s, c: e.c, col: e.col, pts: e.pts, joker: !!e.joker, zero: !!e.zero, dice: e.dice.slice() });
    else if (e.k === "yahtzeeBonus") out.push({ k: "yb", s: e.s, col: e.col, pts: e.pts, n: e.n });
    else if (e.k === "upperBonus") out.push({ k: "ub", s: e.s, col: e.col, pts: e.pts });
    else if (e.k === "turn") out.push({ k: "turn", s: e.s, round: e.round, rolled: e.rolled });
    else if (e.k === "over") out.push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places.slice() });
  });
  return out;
};

/* ---------- the move as plain words: {t, s, k}. The lone person is "You" (the verb changes). Triple Yahtzee names the column. ---------- */
PU.lineFor = function (ev, nm, version) {
  var roll = null, sc = null, yb = null, ub = null, over = null, t, subs = [];
  var vb = function (s, plain, third) { return nm(s) === "You" ? plain : third; };
  var word = wordOf(version);
  ev.forEach(function (e) { if (e.k === "roll") roll = e; else if (e.k === "score") sc = e; else if (e.k === "yahtzeeBonus") yb = e; else if (e.k === "upperBonus") ub = e; else if (e.k === "over") over = e; });
  if (roll) {
    var kept = roll.kept.map(function (i) { return roll.dice[i]; }).sort(function (a, b) { return a - b; }), who = nm(roll.s);
    if (allSame(roll.dice)) return { t: who + " rolled a " + word + "!", s: "", k: "win" };
    t = roll.n === 1 ? who + " " + vb(roll.s, "roll", "rolls") + " " + roll.dice.join(" ") + "."
      : kept.length ? who + " " + vb(roll.s, "keep", "keeps") + " " + kept.join(" ") + " and " + vb(roll.s, "roll", "rolls") + " " + (roll.rolled.length === 1 ? "1 die" : roll.rolled.length + " dice") + ": " + roll.dice.join(" ") + "."
      : who + " " + vb(roll.s, "roll", "rolls") + " all five again: " + roll.dice.join(" ") + ".";
    return { t: t, s: "", k: "" };
  }
  if (sc) {
    var bx = boxName(version, sc.c), w2 = nm(sc.s), ct = sc.col != null ? ", column " + (sc.col + 1) : "";
    t = sc.zero ? w2 + " " + vb(sc.s, "scratch", "scratches") + " " + bx + ct + ": 0 points." : w2 + " " + vb(sc.s, "score", "scores") + " " + sc.pts + " in " + bx + ct + ".";
    if (sc.joker) t = "Joker: " + t;
    if (yb) subs.push(word + " bonus +" + yb.pts + (yb.col != null ? " (column " + (yb.col + 1) + ")" : "") + ".");
    if (ub) subs.push("Upper bonus +" + ub.pts + (ub.col != null ? " (column " + (ub.col + 1) + ")" : "") + ".");
    if (over) subs.push(over.winners.length > 1 ? "A tie at the top." : nm(over.winner) + " " + vb(over.winner, "win", "wins") + ".");
    return { t: t, s: subs.join(" "), k: over ? "win" : sc.zero ? "bad" : yb || ub ? "win" : "" };
  }
  return null;
};

/* ---------- what the paper sheet draws (sheet.js): the display state plus the points the seat on turn could write now ---------- */
/* prevCells: the cells of seat s that the engine's potential() lists, as {"box|col": {pts, ok, joker, why, pick}} */
PU.prevCells = function (G, s, pot, S) {
  var out = {}, k, p, why = PU.jokerWhy(G, s);
  for (k in pot) {
    p = pot[k];
    out[k] = { pts: p.pts, ok: !!p.ok, joker: !!p.joker, why: p.ok ? "" : why, pick: !!(S && S.pick && p.ok && S.pick === p.c && (S.col || 0) === (p.col || 0)) };
  }
  return out;
};
/* o = { view, how, fit, G, pot (PU.potMap or null), S, on (a person may tap now), newCell } */
PU.sheetModel = function (D, o) {
  var m = { cur: D.cur, view: o.view == null ? -1 : o.view, how: o.how || "full", fit: !!o.fit, newCell: o.newCell || null, prev: null,
    players: D.cols.map(function (cs, s) { return { tot: D.tot[s], cols: cs }; }) };
  if (o.G && o.pot && D.cur >= 0 && !D.over) m.prev = { seat: D.cur, on: !!o.on, cells: PU.prevCells(o.G, D.cur, o.pot, o.S) };
  return m;
};
/* the end of the game: a few plain facts from the engine's standings rows */
PU.factsFor = function (G) {
  var rows = E.standings(G), out = [], best = 0, nm = function (r) { return r.name; };
  var yz = rows.filter(function (r) { return r.yahtzees > 0; }), ubw = rows.filter(function (r) { return r.upperBonus; }), z = rows.slice().sort(function (a, b) { return b.zeros - a.zeros || a.s - b.s; });
  var word = wordOf(G.o.version);
  rows.forEach(function (r) { if (r.yahtzees > best) best = r.yahtzees; });
  if (best > 0) out.push("Most " + word + "s: " + yz.filter(function (r) { return r.yahtzees === best; }).map(nm).join(" & ") + " (" + best + ")");
  else out.push("Nobody rolled a " + word);
  out.push(ubw.length ? "Upper bonus: " + ubw.map(nm).join(", ") : "Nobody reached " + E.UPPER_AT + " in the upper boxes");
  if (z[0] && z[0].zeros > 0) out.push("Most zeros: " + z.filter(function (r) { return r.zeros === z[0].zeros; }).map(nm).join(" & ") + " (" + z[0].zeros + ")");
  return out;
};
/* Victory: "124 + 131 + 98 = 353" for Triple Yahtzee (the three column totals), the plain total otherwise */
PU.totalsText = function (r) { return r.cols ? r.cols.map(function (c) { return c.total; }).join(" + ") + " = " + r.total : String(r.total); };

/* ---------- a person's turn: holds, the picked box (and column), the big button ---------- */
PU.fresh = function (nd) { var h = [], i; for (i = 0; i < (nd || 5); i++) h.push(false); return { holds: h, pick: null, col: null }; };
PU.nHeld = function (S) { var n = 0; S.holds.forEach(function (x) { if (x) n++; }); return n; };
PU.keepList = function (S) { var k = []; S.holds.forEach(function (x, i) { if (x) k.push(i); }); return k; };
PU.canToggle = function (G, s) { return !!G && !G.over && G.turn === s && G.rolled > 0 && G.rolled < G.o.rolls; };
PU.toggle = function (S, G, s, i) {
  if (!PU.canToggle(G, s) || !(i >= 0 && i < S.holds.length)) return false;
  S.holds[i] = !S.holds[i]; S.pick = null; S.col = null; return true;
};
PU.clearHolds = function (S) { var had = PU.nHeld(S) > 0; S.holds = S.holds.map(function () { return false; }); return had; };
PU.setHolds = function (S, list) { S.holds = S.holds.map(function (x, i) { return list.indexOf(i) >= 0; }); };
PU.rollAllowed = function (S, G, s) { return !!G && !G.over && G.turn === s && G.rolled < G.o.rolls && (G.rolled === 0 || PU.nHeld(S) < G.nd); };
PU.rollMove = function (S, G, s) { return G.rolled === 0 ? { t: "roll", s: s } : { t: "roll", s: s, keep: PU.keepList(S) }; };
PU.potMap = function (G, s) { var m = {}; E.potential(G, s).forEach(function (p) { m[PU.pk(p.c, p.col)] = p; }); return m; };
/* the move that writes the picked box: Triple names the column */
PU.scoreMove = function (G, s, c, col) { var m = { t: "score", s: s, c: c }; if (isTriple(G.o.version)) m.col = col || 0; return m; };
/* why a box is off while the Joker rule limits the choice: a short phrase */
PU.jokerWhy = function (G, s) {
  var jk = E.jokerInfo(G, s), v = G.o.version;
  if (!jk.five) return "";
  if (jk.mode === "upper") return "Joker: use " + boxName(v, E.UPPER[jk.face - 1]);
  if (jk.mode === "lower") return "Joker: use a lower box";
  if (jk.mode === "zero") return "Joker: use an upper box";
  return "";
};
/* the plain-words explanation of five alike (a Yahtzee roll) for the page: Triple Yahtzee uses the engine's own sentence (jokerInfo.why); Yahtzee gets the same kind of sentence */
PU.jokerNote = function (G, s) {
  if (!G || G.over || G.turn !== s || G.rolled < 1) return "";
  var jk = E.jokerInfo(G, s), v = G.o.version; if (!jk.five || v === "yatzy") return "";
  if (jk.why) return jk.why;
  var card = G.card[s], face = boxName(v, E.UPPER[jk.face - 1]), bon = jk.bonus ? "It earns the 100-point Yahtzee bonus. " : "";
  if (card.yahtzee === null) return "Five alike! The Yahtzee box is open: score 50 there, or write the dice in any other box as usual.";
  var head = "Another Yahtzee: it is a Joker. " + bon;
  if (jk.mode === "upper") return head + "Joker rule: it must go in the " + face + " box.";
  if (jk.mode === "lower") return head + "Joker rule: the " + face + " box is filled, so it must go in an open lower box. Full House counts 25, Small Straight 30, Large Straight 40.";
  if (jk.mode === "zero") return head + "Joker rule: the " + face + " box and every lower box are filled, so you must write a 0 in an open upper box.";
  if (jk.mode === "free") return head + "Free choice: any open box. Full House 25, Small Straight 30 and Large Straight 40 count in full once the " + face + " box is filled.";
  return head + "There is no Joker rule here: it scores as the dice are.";
};
/* the state of one cell of seat s (the seat on turn; pot = PU.potMap): done / zero / ok (can be picked) / no (the rules forbid it now) / open (no dice yet) */
PU.boxState = function (G, s, c, pot, col) {
  var v = PU.cardOf(G, s, col)[c];
  if (v !== null) return { k: v === 0 ? "zero" : "done", v: v };
  var p = pot && pot[PU.pk(c, col)];
  if (!p) return { k: "open" };
  if (!p.ok) return { k: "no", v: p.pts, w: PU.jokerWhy(G, s) };
  return { k: "ok", v: p.pts, j: p.joker, zero: p.pts === 0 };
};
PU.select = function (S, G, s, c, pot, col) {
  col = col || 0;
  var b = PU.boxState(G, s, c, pot, col);
  if (G.over || G.turn !== s || b.k !== "ok") return false;
  if (S.pick === c && (S.col || 0) === col) { S.pick = null; S.col = null; } else { S.pick = c; S.col = col; }
  return true;
};
PU.isPicked = function (S, c, col) { return !!S.pick && S.pick === c && (S.col || 0) === (col || 0); };
PU.pickInfo = function (S, G, s, pot) {
  if (!S.pick || G.over || G.turn !== s) return null;
  var p = pot && pot[PU.pk(S.pick, S.col)]; if (!p || !p.ok) return null;
  var name = boxName(G.o.version, S.pick), ct = PU.colText(G.o.version, S.col || 0);
  return { c: S.pick, col: S.col || 0, name: name, pts: p.pts, zero: p.pts === 0, joker: !!p.joker, text: "Score " + p.pts + " in " + name + ct, warn: p.pts === 0 ? "That box will get 0 points." : "" };
};
/* the big button: o = { act (a person may act now), name (who is on turn), busy, intro } -> { mode, label, sub, on, warn } */
PU.goState = function (S, G, o) {
  var st = { mode: "wait", label: "Wait", sub: "", on: false, warn: false };
  if (!G) return st;
  if (G.over) { st.mode = "over"; st.label = "Game over"; return st; }
  if (o.intro) { st.label = "Get ready"; return st; }
  if (!o.act) { st.sub = o.busy ? "" : o.name + " is playing"; return st; }
  var s = G.turn, left = G.o.rolls - G.rolled, pot = G.rolled > 0 ? PU.potMap(G, s) : null, pi = PU.pickInfo(S, G, s, pot);
  if (pi) { st.mode = "score"; st.label = pi.text; st.sub = pi.zero ? "Warning: 0 points" : pi.joker ? "Joker: counts in full" : "Press to write it in"; st.on = true; st.warn = pi.zero; return st; }
  if (G.rolled === 0) { st.mode = "roll"; st.label = "Roll the dice"; st.sub = plural(G.o.rolls, "roll") + " this turn"; st.on = true; return st; }
  if (left > 0) {
    var h = PU.nHeld(S);
    if (h >= G.nd) { st.mode = "pickonly"; st.label = "Pick a box"; st.sub = "All five held"; return st; }
    st.mode = "again"; st.label = "Roll again"; st.sub = plural(left, "roll") + " left · " + (h ? "keeping " + h : "rolling all five"); st.on = true; return st;
  }
  st.mode = "pickonly"; st.label = "Pick a box"; st.sub = "No rolls left"; return st;
};
/* the line above the button: what to do next, in plain words. o.tap = "tap" | "click" | "press OK on" */
PU.hintFor = function (S, G, o) {
  if (!G) return "";
  if (G.over) return "Game over.";
  if (o.intro) return "Deciding who goes first.";
  if (!o.act) return o.busy ? "" : o.name + (o.name === "You" ? " are" : " is") + " playing.";
  var s = G.turn, left = G.o.rolls - G.rolled, who = o.hot ? o.name + ": " : "", tap = o.tap || "tap", pot = G.rolled > 0 ? PU.potMap(G, s) : null, pi = PU.pickInfo(S, G, s, pot), h = PU.nHeld(S), t;
  var tri = isTriple(G.o.version), pickA = tri ? "pick a box in any column" : "pick a box";
  if (pi) t = pi.zero ? "Careful: this scratches the box for 0 points. Press the button to write it in, or Cancel." : "Press the button to write it in, or Cancel.";
  else if (G.rolled === 0) t = "Press Roll to throw the five dice.";
  else if (left > 0 && h >= G.nd) t = "All five held: " + pickA + " to score.";
  else if (left > 0) {
    if (h) t = "Holding " + (h === 1 ? "1 die" : h + " dice") + ". Roll the others, or " + pickA + ".";
    else t = tap.charAt(0).toUpperCase() + tap.slice(1) + " dice to hold them, then roll again, or " + pickA + ".";
  }
  else t = "No rolls left: " + pickA + " to score.";
  return who + t;
};

/* ================= drawing ================= */
/* the five dice: a button each (tap to hold), the face inside it (the tumble turns the face, never the button), a HELD label under it */
PB.dice = function (box, nd, onTap) {
  box.innerHTML = ""; var els = [], i;
  for (i = 0; i < nd; i++) {
    var slot = document.createElement("div"); slot.className = "yz-slot"; slot.setAttribute("data-i", i);
    slot.innerHTML = '<button type="button" class="yz-die bg-focus" data-i="' + i + '" aria-pressed="false" disabled><span class="yz-face"></span></button><span class="yz-hold" aria-hidden="true">HELD</span>';
    box.appendChild(slot);
    els.push({ slot: slot, btn: slot.firstElementChild, face: slot.firstElementChild.firstElementChild, v: -1, held: false, on: false });
  }
  function label(i) { var d = els[i]; d.btn.setAttribute("aria-label", "Die " + (i + 1) + ": " + (d.v > 0 ? d.v : "not rolled") + (d.held ? ", held" : d.on ? ", tap to hold" : "")); }
  els.forEach(function (d, i) { d.btn.addEventListener("click", function (e) { onTap(i, e); }); });
  return {
    els: els,
    face: function (i, v) { var d = els[i]; if (!d || d.v === v) return; d.v = v; d.face.innerHTML = (g.YahtzeePhoto && g.YahtzeePhoto.face(v)) || PU.dieSVG(v); label(i); },
    held: function (i, b) { var d = els[i]; if (!d || d.held === !!b) return; d.held = !!b; d.slot.classList.toggle("is-held", d.held); d.btn.setAttribute("aria-pressed", String(d.held)); label(i); },
    enabled: function (i, b) { var d = els[i]; if (!d) return; b = !!b; if (d.on === b && d.btn.disabled === !b) return; d.on = b; d.btn.disabled = !b; label(i); }
  };
};

g.YahtzeePage = { Pure: PU, Board: PB };
if (typeof module !== "undefined" && module.exports) module.exports = g.YahtzeePage;
})(typeof window !== "undefined" ? window : globalThis);
