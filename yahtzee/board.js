/* YAHTZEE (and the Scandinavian Yatzy): the page's pure helpers and its drawing. No rules here (engine.js), no pace and no page flow (game.js).
   window.YahtzeePage = { Pure, Board }
   Pure  (no DOM; the tests run it against the engine): the display state of the table while a move is replayed (publicOf / applyStep / stepsFor / pubDiff), the plain-words lines
         for a move (lineFor), the scorecard as data (cardModel), the facts for the end (factsFor), the die face (dieSVG) and the INPUT STATE MACHINE of a person's turn:
         S = { holds: [bool x 5], pick: box id | null }
           - tapping a die flips its hold (only while there are rolls left and a roll has been made); a hold change clears the picked box;
           - "Roll again" sends keep = the held indexes (never all five: then the button is off and the hint says to pick a box);
           - a box is PICKED first (it lights up, the big button reads "Score 25 in Full House", a zero warns); a second tap on it (touch, mouse) clears it, the button writes it in;
           - boxes the Joker rule forbids are off, with a short reason ("Joker: use Aces").
   Board (DOM): dice(box, n, onTap) builds the five die buttons, card(el, o) builds the scorecard grid (a column per player, a row per box) as real buttons for the open boxes of
         the player on turn; both only draw what game.js tells them (nothing here decides anything). */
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
PU.plural = plural; PU.allSame = allSame; PU.boxName = boxName; PU.initials = initials;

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
PU.publicOf = function (G) {
  return { dice: G.dice.slice(), rolled: G.rolled, left: G.o.rolls - G.rolled, rolls: G.o.rolls, cur: G.over ? -1 : G.turn, round: G.round, R: G.R, n: G.n, version: G.o.version,
    card: G.card.map(cp), tot: G.tot.slice(), up: G.up.slice(), ub: G.ub.slice(), yb: G.yb.slice(), over: !!G.over, held: [] };
};
PU.copyPub = function (D) {
  return { dice: D.dice.slice(), rolled: D.rolled, left: D.left, rolls: D.rolls, cur: D.cur, round: D.round, R: D.R, n: D.n, version: D.version,
    card: D.card.map(cp), tot: D.tot.slice(), up: D.up.slice(), ub: D.ub.slice(), yb: D.yb.slice(), over: D.over, held: (D.held || []).slice() };
};
/* what differs between two display states (the held marks are display only and never compared) */
PU.pubDiff = function (a, b) {
  var out = [], i, k;
  function cmp(name, x, y) { if (JSON.stringify(x) !== JSON.stringify(y)) out.push(name + ": " + JSON.stringify(x) + " vs " + JSON.stringify(y)); }
  cmp("dice", a.dice, b.dice); cmp("rolled", a.rolled, b.rolled); cmp("left", a.left, b.left); cmp("cur", a.cur, b.cur); cmp("round", a.round, b.round); cmp("over", a.over, b.over);
  cmp("tot", a.tot, b.tot); cmp("up", a.up, b.up); cmp("ub", a.ub, b.ub); cmp("yb", a.yb, b.yb);
  for (i = 0; i < a.card.length; i++) for (k in a.card[i]) if (a.card[i][k] !== b.card[i][k]) out.push("card " + i + "." + k + ": " + a.card[i][k] + " vs " + b.card[i][k]);
  return out;
};
/* one step of the replay changes the display state; the engine's events map one to one (roll, score, yb, ub, turn, over) */
PU.applyStep = function (D, st) {
  var i;
  switch (st.k) {
    case "roll": D.dice = st.dice.slice(); D.rolled = st.n; D.left = st.left; break;
    case "score": D.card[st.s][st.c] = st.pts; D.tot[st.s] += st.pts; if (E.isUpper(st.c)) D.up[st.s] += st.pts; break;
    case "yb": D.yb[st.s] = st.n; D.tot[st.s] += st.pts; break;
    case "ub": D.ub[st.s] = st.pts; D.tot[st.s] += st.pts; break;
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
    else if (e.k === "score") out.push({ k: "score", s: e.s, c: e.c, pts: e.pts, joker: !!e.joker, zero: !!e.zero, dice: e.dice.slice() });
    else if (e.k === "yahtzeeBonus") out.push({ k: "yb", s: e.s, pts: e.pts, n: e.n });
    else if (e.k === "upperBonus") out.push({ k: "ub", s: e.s, pts: e.pts });
    else if (e.k === "turn") out.push({ k: "turn", s: e.s, round: e.round, rolled: e.rolled });
    else if (e.k === "over") out.push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places.slice() });
  });
  return out;
};

/* ---------- the move as plain words: {t, s, k}. The lone person is "You" (the verb changes). ---------- */
PU.lineFor = function (ev, nm, version) {
  var roll = null, sc = null, yb = null, ub = null, over = null, t, subs = [];
  var vb = function (s, plain, third) { return nm(s) === "You" ? plain : third; };
  var word = version === "yatzy" ? "Yatzy" : "Yahtzee";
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
    var bx = boxName(version, sc.c), w2 = nm(sc.s);
    t = sc.zero ? w2 + " " + vb(sc.s, "scratch", "scratches") + " " + bx + ": 0 points." : w2 + " " + vb(sc.s, "score", "scores") + " " + sc.pts + " in " + bx + ".";
    if (sc.joker) t = "Joker: " + t;
    if (yb) subs.push(word + " bonus +" + yb.pts + ".");
    if (ub) subs.push("Upper bonus +" + ub.pts + ".");
    if (over) subs.push(over.winners.length > 1 ? "A tie at the top." : nm(over.winner) + " " + vb(over.winner, "win", "wins") + ".");
    return { t: t, s: subs.join(" "), k: over ? "win" : sc.zero ? "bad" : yb || ub ? "win" : "" };
  }
  return null;
};

/* ---------- the scorecard as data: rows (a box each) x cells (a seat each). prev = the points the seat on turn could write, by box (null = hide) ---------- */
PU.cardModel = function (cats, D, o) {
  o = o || {};
  var rows = cats.map(function (ct) {
    return { id: ct.id, name: ct.name, sec: ct.sec, how: ct.how, cells: D.card.map(function (cd, s) {
      var v = cd[ct.id];
      if (v !== null && v !== undefined) return { k: v === 0 ? "zero" : "done", v: v };
      var pv = o.prev && s === D.cur ? o.prev[ct.id] : null;
      if (pv) return pv.ok ? { k: "prev", v: pv.pts, joker: !!pv.joker, pick: o.pick === ct.id } : { k: "no", v: pv.pts, why: pv.why || "" };
      return { k: "open", v: null };
    }) };
  });
  return { rows: rows, up: D.up.slice(), ub: D.ub.slice(), yb: D.yb.slice(), tot: D.tot.slice(), n: D.card.length, cur: D.cur };
};
/* the end of the game: a few plain facts from the engine's standings rows */
PU.factsFor = function (G) {
  var rows = E.standings(G), out = [], best = 0, nm = function (r) { return r.name; };
  var yz = rows.filter(function (r) { return r.yahtzees > 0; }), ubw = rows.filter(function (r) { return r.upperBonus; }), z = rows.slice().sort(function (a, b) { return b.zeros - a.zeros || a.s - b.s; });
  var word = G.o.version === "yatzy" ? "Yatzy" : "Yahtzee";
  rows.forEach(function (r) { if (r.yahtzees > best) best = r.yahtzees; });
  if (best > 0) out.push("Most " + word + "s: " + yz.filter(function (r) { return r.yahtzees === best; }).map(nm).join(" & ") + " (" + best + ")");
  else out.push("Nobody rolled a " + word);
  out.push(ubw.length ? "Upper bonus: " + ubw.map(nm).join(", ") : "Nobody reached " + E.UPPER_AT + " in the upper boxes");
  if (z[0] && z[0].zeros > 0) out.push("Most zeros: " + z.filter(function (r) { return r.zeros === z[0].zeros; }).map(nm).join(" & ") + " (" + z[0].zeros + ")");
  return out;
};

/* ---------- a person's turn: holds, the picked box, the big button ---------- */
PU.fresh = function (nd) { var h = [], i; for (i = 0; i < (nd || 5); i++) h.push(false); return { holds: h, pick: null }; };
PU.nHeld = function (S) { var n = 0; S.holds.forEach(function (x) { if (x) n++; }); return n; };
PU.keepList = function (S) { var k = []; S.holds.forEach(function (x, i) { if (x) k.push(i); }); return k; };
PU.canToggle = function (G, s) { return !!G && !G.over && G.turn === s && G.rolled > 0 && G.rolled < G.o.rolls; };
PU.toggle = function (S, G, s, i) {
  if (!PU.canToggle(G, s) || !(i >= 0 && i < S.holds.length)) return false;
  S.holds[i] = !S.holds[i]; S.pick = null; return true;
};
PU.clearHolds = function (S) { var had = PU.nHeld(S) > 0; S.holds = S.holds.map(function () { return false; }); return had; };
PU.setHolds = function (S, list) { S.holds = S.holds.map(function (x, i) { return list.indexOf(i) >= 0; }); };
PU.rollAllowed = function (S, G, s) { return !!G && !G.over && G.turn === s && G.rolled < G.o.rolls && (G.rolled === 0 || PU.nHeld(S) < G.nd); };
PU.rollMove = function (S, G, s) { return G.rolled === 0 ? { t: "roll", s: s } : { t: "roll", s: s, keep: PU.keepList(S) }; };
PU.potMap = function (G, s) { var m = {}; E.potential(G, s).forEach(function (p) { m[p.c] = p; }); return m; };
/* why a box is off while the Joker rule limits the choice: a short phrase */
PU.jokerWhy = function (G, s) {
  var jk = E.jokerInfo(G, s), v = G.o.version;
  if (!jk.five) return "";
  if (jk.mode === "upper") return "Joker: use " + boxName(v, E.UPPER[jk.face - 1]);
  if (jk.mode === "lower") return "Joker: use a lower box";
  if (jk.mode === "zero") return "Joker: use an upper box";
  return "";
};
/* the state of one box of seat s (the seat on turn; pot = PU.potMap): done / zero / ok (can be picked) / no (the rules forbid it now) / open (no dice yet) */
PU.boxState = function (G, s, c, pot) {
  var v = G.card[s][c];
  if (v !== null) return { k: v === 0 ? "zero" : "done", v: v };
  var p = pot && pot[c];
  if (!p) return { k: "open" };
  if (!p.ok) return { k: "no", v: p.pts, w: PU.jokerWhy(G, s) };
  return { k: "ok", v: p.pts, j: p.joker, zero: p.pts === 0 };
};
PU.select = function (S, G, s, c, pot) {
  var b = PU.boxState(G, s, c, pot);
  if (G.over || G.turn !== s || b.k !== "ok") return false;
  S.pick = S.pick === c ? null : c; return true;
};
PU.pickInfo = function (S, G, s, pot) {
  if (!S.pick || G.over || G.turn !== s) return null;
  var p = pot && pot[S.pick]; if (!p || !p.ok) return null;
  var name = boxName(G.o.version, S.pick);
  return { c: S.pick, name: name, pts: p.pts, zero: p.pts === 0, joker: !!p.joker, text: "Score " + p.pts + " in " + name, warn: p.pts === 0 ? "That box will get 0 points." : "" };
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
  if (pi) t = pi.zero ? "Careful: this scratches the box for 0 points. Press the button to write it in, or Cancel." : "Press the button to write it in, or Cancel.";
  else if (G.rolled === 0) t = "Press Roll to throw the five dice.";
  else if (left > 0 && h >= G.nd) t = "All five held: pick a box to score.";
  else if (left > 0) {
    if (h) t = "Holding " + (h === 1 ? "1 die" : h + " dice") + ". Roll the others, or pick a box.";
    else t = tap.charAt(0).toUpperCase() + tap.slice(1) + " dice to hold them, then roll again, or pick a box.";
  }
  else t = "No rolls left: pick a box to score.";
  return who + t;
};

/* ================= drawing ================= */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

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
    face: function (i, v) { var d = els[i]; if (!d || d.v === v) return; d.v = v; d.face.innerHTML = PU.dieSVG(v); label(i); },
    held: function (i, b) { var d = els[i]; if (!d || d.held === !!b) return; d.held = !!b; d.slot.classList.toggle("is-held", d.held); d.btn.setAttribute("aria-pressed", String(d.held)); label(i); },
    enabled: function (i, b) { var d = els[i]; if (!d) return; b = !!b; if (d.on === b && d.btn.disabled === !b) return; d.on = b; d.btn.disabled = !b; label(i); }
  };
};

/* the scorecard: a header row (a column per player), a row per box, the sums. o = { cats, n, version, yBonus, seatNo(s) }. Open boxes are buttons (disabled unless the player on
   turn may pick them), so the D-pad can land on them. Returns { rows, sums, heads, el, one(view) }. */
PB.card = function (el, o, onBox) {
  var n = o.n, html = "", s, upCount = o.cats.filter(function (c) { return c.sec === "upper"; }).length, extra = [["up", "Upper total"], ["ub", "Upper bonus"]];
  if (o.version === "yahtzee" && o.yBonus) extra.push(["yb", "Yahtzee bonus"]);
  extra.push(["tot", "Total"]);
  html += '<div class="yz-r yz-r--hd" role="row"><div class="yz-l" role="columnheader"><span>Box</span></div>';
  for (s = 0; s < n; s++) html += '<div class="yz-h" data-s="' + s + '" data-seat="' + o.seatNo(s) + '" role="columnheader"><span class="yz-tn" aria-hidden="true"></span><span class="yz-nm"></span></div>';
  html += "</div>";
  o.cats.forEach(function (c, ri) {
    html += '<div class="yz-r' + (ri === upCount ? " yz-r--sep" : "") + '" data-r="' + c.id + '" role="row"><div class="yz-l" role="rowheader" title="' + esc(c.how) + '"><span class="yz-ln">' + esc(c.name) + '</span><small class="yz-how">' + esc(c.how) + "</small></div>";
    for (s = 0; s < n; s++) html += '<div class="yz-c" data-s="' + s + '" data-seat="' + o.seatNo(s) + '" role="cell"><button type="button" class="yz-bx" data-r="' + c.id + '" data-s="' + s + '" disabled><span class="yz-v"></span><small class="yz-w"></small></button></div>';
    html += "</div>";
  });
  extra.forEach(function (x, xi) {
    html += '<div class="yz-r yz-r--sum' + (xi === 0 ? " yz-r--sep" : "") + (x[0] === "tot" ? " yz-r--tot" : "") + '" data-r="' + x[0] + '" role="row"><div class="yz-l" role="rowheader"><span class="yz-ln">' + x[1] + '</span><small class="yz-how"></small></div>';
    for (s = 0; s < n; s++) html += '<div class="yz-c yz-c--sum" data-s="' + s + '" data-seat="' + o.seatNo(s) + '" role="cell"><span class="yz-v"></span></div>';
    html += "</div>";
  });
  el.innerHTML = html; el.style.setProperty("--n", n); el.style.setProperty("--rows", 1 + o.cats.length + extra.length);
  var rows = {}, sums = {}, heads = [];
  Array.prototype.forEach.call(el.querySelectorAll(".yz-r"), function (r) {
    var id = r.getAttribute("data-r"), cells = [];
    if (!id) return;
    Array.prototype.forEach.call(r.querySelectorAll(".yz-c"), function (c) { cells[+c.getAttribute("data-s")] = { cell: c, base: c.className, btn: c.querySelector(".yz-bx"), v: c.querySelector(".yz-v"), w: c.querySelector(".yz-w"), sig: "" }; });
    var ref = { row: r, id: id, label: r.querySelector(".yz-ln"), how: r.querySelector(".yz-how"), cells: cells };
    if (r.classList.contains("yz-r--sum")) sums[id] = ref; else rows[id] = ref;
  });
  Array.prototype.forEach.call(el.querySelectorAll(".yz-h"), function (h) { heads[+h.getAttribute("data-s")] = { el: h, nm: h.querySelector(".yz-nm"), sig: "" }; });
  if (el._yzc) el.removeEventListener("click", el._yzc);
  el._yzc = function (e) { var b = e.target.closest ? e.target.closest(".yz-bx") : null; if (b && !b.disabled) onBox(b.getAttribute("data-r"), +b.getAttribute("data-s"), e); };
  el.addEventListener("click", el._yzc);
  el.setAttribute("data-n", n);
  return { el: el, rows: rows, sums: sums, heads: heads, n: n,
    one: function (view) {   // compact: only the viewed player's column (view < 0: all of them)
      el.classList.toggle("is-one", view >= 0);
      Array.prototype.forEach.call(el.querySelectorAll("[data-s]"), function (c) { if (c.classList.contains("yz-bx")) return; c.classList.toggle("is-view", view >= 0 && +c.getAttribute("data-s") === view); });
    } };
};
/* set one cell (cheap when nothing changed): st = { cls, text, label, on (button enabled), sel, w } */
PB.setCell = function (ref, st) {
  var sig = st.cls + "|" + st.text + "|" + st.label + "|" + st.on + "|" + st.sel + "|" + (st.w || "");
  if (ref.sig === sig) return; ref.sig = sig;
  ref.cell.className = ref.base + (st.cls ? " " + st.cls : "") + (ref.cell.classList.contains("is-view") ? " is-view" : "");
  if (ref.btn) {
    ref.btn.disabled = !st.on; ref.btn.setAttribute("aria-label", st.label); ref.btn.setAttribute("aria-pressed", String(!!st.sel));
    ref.v.innerHTML = st.text; ref.w.textContent = st.w || "";
  } else { ref.v.innerHTML = st.text; ref.cell.setAttribute("aria-label", st.label); }
};

g.YahtzeePage = { Pure: PU, Board: PB };
if (typeof module !== "undefined" && module.exports) module.exports = g.YahtzeePage;
})(typeof window !== "undefined" ? window : globalThis);
