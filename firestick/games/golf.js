/* GOLF in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../golf/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows), the computers are its brain (../golf/brain.js:
   Easy / Medium / Hard / Expert) and the cards are its art (../golf/cards.js, which builds on ../crazy8s/cards.js). This file drives them on the TV for 2 to 8 seats,
   a phone or a computer in each:
   - the lobby: the two Versions (Six-card, Nine-card) and every House row of the engine for that Version, each with its one-line description; an "Expert computer"
     switch of our own (the host's Computer skill row gives Easy / Normal / Hard); the number of decks the table really uses; "Continue the saved game" (the TV saves
     after every move);
   - NOBODY KNOWS A FACE-DOWN CARD. Every card that is face up is on the TV and on every phone; a face-down card is a card BACK everywhere, even to its owner. So a
     phone's view (GolfParty.viewFor) is built from E.snapshot(G, seat) only, and differs from another seat's in exactly one thing: the card a seat has just drawn from
     the STOCK. That card is on the drawer's phone only; the TV shows a card back in the middle until it is placed (swapped in, or discarded). A card taken from the
     discard pile is public (it was face up).
   - the table: a ring of seat plates (name, running total, the 2 x 3 or 3 x 3 grid, a status line), the stock, the card in hand and the discard pile in the middle,
     a banner strip for events; a move is replayed from the engine's EVENTS (GolfParty.stepsFor / applyStep on a public display state) and the display is checked
     against the engine after every move (stats.mismatch must stay 0);
   - the peek phase at the start of a hole is SIMULTANEOUS: every seat turns up its own cards at the same time (a phone each, the computers on timers), in any order;
   - phones: SELECT, THEN CONFIRM (pick the stock or the discard pile and press Draw; pick a card of your grid and press Swap, or Discard).
   GolfParty (window.GolfParty, module.exports) holds the pure helpers the node test checks against the engine: publicOf, pubOfSnap, copyPub, pubDiff, applyStep, stepsFor,
   inferStart, viewFor, lineFor, pairsOf, colScores, factsFor, leftOf, cellWords. Test hooks: window.__golfp (TV), window.__golfph (phone), window.__golfTO (ask timeout),
   window.__golfSpeed (a factor on every pause and animation: tests only, 1 = the player's Game speed; 0.05 is "nearly instant"), window.__golfAudit (an array: when it
   exists every view pushed to a phone is recorded with the hidden facts at that moment, so a test can prove nothing hidden ever left the TV). Never used by players. */
(function (g) {
  "use strict";
  var GF = g.Golf, E = GF && GF.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var MINUS = "−";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function num(v) { return v < 0 ? MINUS + (-v) : String(v); }
  function cellWords(i, cols) { return "row " + (((i / cols) | 0) + 1) + ", column " + (i % cols + 1); }
  function sn(id) { return E.shortName(id); }
  function nameOfCard(id) { return E.cardName(id); }
  /* the PUBLIC state of the table (what every seat and the TV may see): every grid with its face-up cards (-1 = face down), the whole discard pile, the stock size,
     the card in hand (its id only when it was taken from the discard pile), who is out, who has turns to take in the peek phase */
  function publicOf(G) {
    return { g: G.grid.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: G.discard.slice(), sn: G.stock.length, cur: G.cur,
      hold: G.ph === "place" ? { s: G.cur, from: G.from, card: G.from === "discard" ? G.drawn : -1 } : null, out: G.out, pk: G.pk.slice() };
  }
  function pubOfSnap(S) {
    return { g: S.grids.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: S.discard.slice(), sn: S.stockN, cur: S.cur,
      hold: S.placing ? { s: S.cur, from: S.from, card: S.from === "discard" ? S.drawn : -1 } : null, out: S.out, pk: S.pk.slice() };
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
  /* one step changes the displayed public state; stepsFor() turns the events of one move into steps, applyStep() plays one step on a state.
     A DEAL is not replayed here (the TV deals the cards one by one and then takes the engine's state, see holeStart). A card drawn from the STOCK carries no id. */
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
  function stepsFor(D, ev) {
    var W = copyPub(D), out = [];
    function push(st) { out.push(st); applyStep(W, st); }
    ev.forEach(function (e) {
      switch (e.k) {
        case "peek": push({ k: "peek", s: e.s, i: e.i, card: e.card }); break;
        case "draw": push({ k: "draw", s: e.s, from: e.from, card: e.from === "discard" ? e.card : -1 }); break;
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
  function valueRanks(o) { var a = [], r; for (r = 0; r <= 14; r++) a.push(r === 1 ? 0 : E.value(o, r === 0 ? 52 : r - 2)); return a; }
  /* THE PHONE'S VIEW of the table: a pure function of E.snapshot(G, seat) (S) and a few things the snapshot does not know (X: seat colours, who is a computer or away,
     the last event line, the key of the ask). It has no face-down card (grids hold -1 for those), no stock order, nothing of the generator: only what S holds. */
  function viewFor(S, X) {
    X = X || {};
    var L = X.deal ? [] : (S.legal || []), lg = { dl: 0, pe: [], dr: [], sw: [], di: 0, fl: [] }, rd = null, me = S.me;
    L.forEach(function (m) {
      if (m.t === "deal") lg.dl = 1; else if (m.t === "peek") lg.pe.push(m.i); else if (m.t === "draw") lg.dr.push(m.from);
      else if (m.t === "swap") lg.sw.push(m.i); else if (m.t === "discard") lg.di = 1; else if (m.t === "flip") lg.fl.push(m.i);
    });
    if (S.rd && (S.ph === "between" || S.over)) rd = { h: S.rd.hole, w: S.rd.why, o: S.rd.out, raw: S.rd.raw.slice(), sc: S.rd.scores.slice(), t: S.rd.tot.slice(), win: S.rd.winners.slice(), can: S.rd.cancels.map(function (a) { return a.map(function (c) { return { cells: c.cells.slice(), rank: c.rank }; }); }) };
    return {
      v: 1, me: me, step: S.hole + ":" + S.turns + ":" + S.ph + ":" + (me >= 0 ? S.pk[me] : 0) + ":" + (X.k || ""), ask: X.ask || null, deal: X.deal ? 1 : 0, busy: X.busy ? 1 : 0,
      hole: S.hole, holes: S.holes, ph: S.ph, cur: S.cur, need: S.need.slice(), n: S.n, dealer: S.dealer, first: S.firstSeat, nx: S.need.length && S.ph === "between" ? S.need[0] : -1,
      vid: S.o.version, ver: X.ver || "", rows: S.rows, cols: S.cols, cells: S.cells, dm: S.o.discard, lt: S.o.lastTurn,
      g: S.grids.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }),
      top: S.top, pn: S.discard.length, sn: S.stockN, dc: X.deal ? -1 : S.drawn, fr: S.from, placing: S.placing ? 1 : 0, pk: S.pk.slice(),
      out: S.out, left: S.left, lg: lg, vr: valueRanks(S.o), pc: S.grids.map(function (a) { return pairsOf(S.o, a.map(function (x) { return x.up ? x.card : -1; })).map(function (p) { return p.cells; }); }),
      tot: S.tot.slice(), hs: S.hs.map(function (h) { return h.slice(); }), rd: rd, over: S.over ? 1 : 0, win: S.winner, wins: S.winners.slice(), why: S.why,
      pl: S.players.map(function (p, s) { return { n: p.name, h: (X.hex || [])[s] || "#888888", c: (X.cpu || [])[s] ? 1 : 0, a: (X.away || [])[s] ? 1 : 0, u: p.up, d: p.down }; }),
      ev: X.ev || null, say: X.say || null
    };
  }
  /* the one line a phone and the TV log show for the move that was just played: {t, s, k} (a card drawn from the stock is never named here) */
  function lineFor(ev, nm, cols) {
    var dl = null, draw = null, swap = null, disc = null, flip = null, out = null, ho = null, ov = null, rs = null, pk = null, tn = null, subs = [];
    ev.forEach(function (e) {
      if (e.k === "deal") dl = e; else if (e.k === "draw") draw = e; else if (e.k === "swap") swap = e; else if (e.k === "discard") disc = e; else if (e.k === "flip") flip = e;
      else if (e.k === "out") out = e; else if (e.k === "holeover") ho = e; else if (e.k === "over") ov = e; else if (e.k === "reshuffle") rs = e; else if (e.k === "peek") pk = e; else if (e.k === "turn") tn = e;
    });
    var names = function (a) { return a.map(nm).join(" and "); };
    if (dl) return { t: "Hole " + dl.hole + ": " + nm(dl.dealer) + " deals", s: dl.peek > 0 ? "Everyone turns up " + plural(dl.peek, "card") : nm(dl.first) + " plays first", k: "calm" };
    if (ov && ho) return { t: names(ov.winners) + (ov.winners.length > 1 ? " tie for the win" : " wins the game"), s: "Hole " + ho.hole + " is over", k: "win" };
    if (swap) {
      if (out) subs.push("every card is face up: one more turn each");
      return { t: nm(swap.s) + " swapped in the " + sn(swap["in"]), s: [cellWords(swap.i, cols) + " · the " + sn(swap.out) + (swap.was === "down" ? " (it was face down)" : "") + " is discarded"].concat(subs).join(" · "), k: "" };
    }
    if (flip) { if (out) subs.push("everyone else has one more turn"); return { t: nm(flip.s) + " discarded the " + sn(disc.card), s: ["turned up the " + sn(flip.card) + " (" + cellWords(flip.i, cols) + ")"].concat(subs).join(" · "), k: "" }; }
    if (disc) return { t: nm(disc.s) + " discarded the " + sn(disc.card), s: ho ? "" : "", k: "" };
    if (ho && !swap) return { t: "Hole " + ho.hole + " over", s: names(ho.winners) + " scored the least (" + num(Math.min.apply(null, ho.scores)) + ")", k: "win" };
    if (draw) return { t: draw.from === "stock" ? nm(draw.s) + " drew from the stock" : nm(draw.s) + " took the " + sn(draw.card) + " from the discard pile", s: rs ? "The stock was reshuffled" : "", k: "calm" };
    if (pk) return { t: nm(pk.s) + " turned up the " + sn(pk.card), s: "", k: "calm" };
    return null;
  }
  /* a few facts for the end of the game */
  function factsFor(G) {
    var out = [], best = null, s, h, mx;
    for (h = 0; h < G.hs.length; h++) for (s = 0; s < G.n; s++) if (!best || G.hs[h][s] < best.v) best = { v: G.hs[h][s], s: s, h: h + 1 };
    if (best) out.push("Lowest hole: " + G.players[best.s].name + ", " + num(best.v) + " (hole " + best.h + ")");
    function most(key, label, unit) {
      var m = 0, who = []; G.players.forEach(function (p, i) { var v = p.st[key]; if (v > m) { m = v; who = [i]; } else if (v === m && v > 0) who.push(i); });
      if (m > 0) out.push(label + ": " + who.map(function (i) { return G.players[i].name; }).join(" & ") + " (" + plural(m, unit) + ")");
    }
    most("cancels", "Most pairs made", "pair"); most("wins", "Most holes won", "hole"); most("outs", "Went out most often", "time");
    mx = 0; G.players.forEach(function (p) { if (p.st.fromDiscard > mx) mx = p.st.fromDiscard; });
    return out.slice(0, 4);
  }
  var PURE = { publicOf: publicOf, pubOfSnap: pubOfSnap, copyPub: copyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, inferStart: inferStart, viewFor: viewFor, lineFor: lineFor,
    pairsOf: pairsOf, colScores: colScores, factsFor: factsFor, leftOf: leftOf, cellWords: cellWords, valueRanks: valueRanks, plural: plural, num: num, MINUS: MINUS };
  g.GolfParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames, C = GF.Cards;
  if (!PG || !C || typeof document === "undefined") return;
  var ID = "golf", PREV = null, KEY = "party-golf-live";   // PREV: how the last game here ended (Play again: the deal passes to the left). KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }
  function spd() { return g.__golfSpeed > 0 ? +g.__golfSpeed : 1; }   // tests only: a factor on every pause and animation

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    golfflag: '<rect x="11" y="3" width="1.8" height="16" rx=".9"/><path d="M12.8 3 20 6 12.8 9.2Z"/><ellipse cx="12" cy="20.4" rx="6" ry="1.6"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "golfflag"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["golfflag", "cardfan", "cards"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="golf"]) ---------- */
  var Q = 'html[data-pgame="golf"] ';
  var CSS = [
    'html[data-pgame="golf"], html[data-game="golf"] { --accent: #a06a9a; --accent-bright: #d3a1cc; --accent-deep: #301e2e; --accent-ink: #1b1019; --accent-text: #c189ba; --accent-paper: #61395d; --accent-glow: rgba(160, 106, 154, .3); --felt: #0f5132; --felt-deep: #06261a; --felt-lite: #1f7a4d; --gf-gold: #f0d48a; }',
    Q + ".gft{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".gft.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".gft-table{position:relative;min-width:0;min-height:0;border-radius:1.25rem;overflow:hidden;user-select:none;background:radial-gradient(120% 90% at 50% 45%,#1f7a4d 0%,#0f5132 52%,#06261a 100%);box-shadow:inset 0 0 0 2px rgba(231,202,144,.45),inset 0 0 3rem rgba(0,0,0,.55),0 .75rem 2rem rgba(0,0,0,.5)}",
    Q + ".gft-table::before{content:'';position:absolute;inset:.6rem;border-radius:.9rem;box-shadow:inset 0 0 0 1px rgba(231,202,144,.22);pointer-events:none}",
    Q + ".gft-cards{position:absolute;inset:0;pointer-events:none;z-index:3}",
    Q + ".gft-slot{position:absolute;z-index:1;box-sizing:border-box;border:2px dashed rgba(231,202,144,.32);border-radius:.55rem;pointer-events:none}",
    Q + ".gft-seat{position:absolute;z-index:2;display:flex;flex-direction:column;box-sizing:border-box;border-radius:var(--r-md);background:rgba(3,22,13,.8);box-shadow:inset 0 0 0 1px rgba(231,202,144,.22),inset 0 3px 0 var(--seat)}",
    Q + ".gft-seat.is-turn{background:linear-gradient(180deg,var(--seat-tint),rgba(3,22,13,.88) 130%);box-shadow:inset 0 0 0 2px var(--seat-ring),inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(240,212,138,.3)}",
    Q + ".gft-seat.is-out{box-shadow:inset 0 0 0 2.5px #ffd166,inset 0 3px 0 var(--seat),0 0 1.3rem .2rem rgba(255,209,102,.5)}",
    Q + ".gft-seat.is-win{box-shadow:inset 0 0 0 2.5px var(--gold-200),inset 0 3px 0 var(--seat),0 0 1.4rem .2rem rgba(231,202,144,.55)}",
    Q + ".gft-seat.is-dealer .gft-hd .bg-token{box-shadow:0 0 0 3px var(--gold-200),0 0 0 5px rgba(3,22,13,.9)}",
    Q + ".gft-hd{flex:none;display:flex;align-items:center;gap:.3rem;padding:0 .4rem 0 .3rem;min-width:0}",
    Q + ".gft-hd .bg-token{flex:none;width:1.45rem;height:1.45rem;font-size:var(--fs-micro)}",
    Q + ".gft-seat.is-turn .gft-hd::before{content:'';flex:none;width:0;height:0;border-left:.65rem solid var(--gold-200);border-top:.42rem solid transparent;border-bottom:.42rem solid transparent}",
    Q + ".gft-name{flex:1;min-width:0;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".gft-cpu{display:inline-grid;place-items:center;flex:none;width:1rem;height:1rem;color:var(--text-2)}",
    Q + ".gft-cpu .bg-ico{width:1rem;height:1rem}",
    Q + ".gft-cpu:empty{display:none}",
    Q + ".gft-tot{flex:none;min-width:1.6rem;padding:0 .35rem;border-radius:var(--r-pill);text-align:center;background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px var(--gf-gold);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);font-variant-numeric:lining-nums tabular-nums;color:var(--gf-gold);white-space:nowrap}",   /* plain bold figures: the serif 0 read as "()" */
    Q + ".gft-gd{flex:1;min-height:0}",
    Q + ".gft-ft{flex:none;display:flex;align-items:center;justify-content:center;min-width:0;overflow:hidden}",
    Q + ".gft-sub{min-width:0;padding:0 .4rem;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}",
    Q + ".gft-sub:empty{display:none}",
    Q + ".gft-seat.is-out .gft-sub{color:#ffd166;font-weight:var(--fw-ui-strong)}",
    Q + ".gft-cols{display:none;gap:var(--gap,4px);justify-content:center}",
    Q + ".gft-cols i{display:block;box-sizing:border-box;width:var(--cwg);text-align:center;border-radius:var(--r-pill);background:rgba(3,14,9,.92);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.4);font:700 var(--fs-micro)/1.4 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums;color:var(--text-1);white-space:nowrap;overflow:hidden}",
    Q + ".gft-cols i.is-zero{box-shadow:inset 0 0 0 2px var(--gf-gold);color:#ffe6a8}",
    Q + ".gft-cols i.is-neg{color:#a8f0c4}",
    Q + ".gft-seat.is-scored .gft-cols{display:flex}",
    Q + ".gft-seat.is-scored .gft-sub{display:none}",
    Q + ".gfcard.is-pair .gfc-in > .gfc{box-shadow:0 0 0 3px var(--gf-gold),0 0 .9rem .1rem rgba(255,230,150,.85),0 2px 5px #0009}",
    Q + ".gfcard.is-dim .gfc-in > .gfc{opacity:.5}",
    Q + ".gft-zero{position:absolute;z-index:8;display:grid;place-items:center;width:2.1rem;height:2.1rem;margin:-1.05rem 0 0 -1.05rem;border-radius:50%;background:#0d2a1b;box-shadow:0 0 0 2.5px var(--gf-gold),0 0 .8rem rgba(240,212,138,.6);font:700 var(--fs-lg)/1 var(--font-ui);color:#ffe6a8;pointer-events:none}",
    Q + ".gft-lbl{position:absolute;z-index:2;transform:translateX(-50%);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--gold-100);white-space:nowrap;pointer-events:none;max-width:12rem;overflow:hidden;text-overflow:ellipsis}",
    Q + ".gft-stock-n{position:absolute;z-index:30;transform:translate(-50%,-50%);min-width:2rem;padding:.05rem .55rem;border-radius:var(--r-pill);text-align:center;background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px var(--gf-gold);font:400 var(--fs-xl)/1.15 var(--font-display);font-variant-numeric:tabular-nums;color:var(--gf-gold);pointer-events:none}",
    Q + ".gft-stock-n{min-width:2.6rem;padding:.12rem .6rem;box-shadow:0 0 0 2px var(--gf-gold);font:var(--fw-ui-strong) 2.2rem/1.1 var(--font-ui);font-variant-numeric:lining-nums tabular-nums}",   // the stock count: plain bold figures, bigger (the CEO, 2026-12-27: "They should be bigger")
    Q + ".gft-banner{position:absolute;z-index:6;display:grid;justify-items:center;gap:.05rem;width:max-content;max-width:92%;padding:.25rem 1rem .3rem;transform:translate(-50%,-50%);border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(12,64,40,.97),rgba(3,22,13,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .8rem 2rem rgba(0,0,0,.6);opacity:0;visibility:hidden;pointer-events:none}",
    Q + ".gft-banner.is-on{opacity:1;visibility:visible}",
    Q + ".gft-banner b{display:flex;align-items:center;justify-content:center;gap:.35em;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:400 min(var(--fs-2xl),max(1.1rem,calc(var(--bw,16rem) / 13)))/1.05 var(--font-display);color:#ffe6a8;letter-spacing:.01em}",
    Q + ".gft-banner b .gfc-ipip{width:.95em;height:.95em;margin:0}",
    Q + ".gft-banner span{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:#f6e9cf}",
    Q + ".gft-banner span:empty{display:none}",
    Q + ".gft-banner.is-calm{background:linear-gradient(180deg,rgba(10,40,26,.96),rgba(4,18,11,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .6rem 1.4rem rgba(0,0,0,.5)}",
    Q + ".gft-banner.is-calm b{font-size:var(--fs-lg);color:var(--gold-100)}",
    Q + ".gft-banner.is-bad{background:linear-gradient(180deg,rgba(84,18,20,.97),rgba(30,6,8,.97));box-shadow:inset 0 0 0 1.5px #ff8a78,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".gft-flash{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;background:radial-gradient(60% 55% at 50% 50%,rgba(255,236,170,.4),rgba(60,200,120,.16) 45%,rgba(10,60,30,0) 75%)}",
    /* the hole-over panel in the middle of the table: who scored the least, and the Deal button */
    Q + ".gft-hole{position:absolute;z-index:7;display:none;flex-direction:column;align-items:center;justify-content:center;gap:.35rem;box-sizing:border-box;padding:.5rem .8rem;border-radius:1rem;text-align:center;background:linear-gradient(180deg,#042214,#020e09);box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.65)}",
    Q + ".gft-hole.is-on{display:flex}",
    Q + ".gft-hole b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-xl)/1.1 var(--font-display);color:#ffe6a8}",
    Q + ".gft-hole span{max-width:100%;font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-1)}",
    Q + ".gft-hole span:empty{display:none}",
    Q + ".gft-deal{display:inline-flex;align-items:center;justify-content:center;min-height:2.8rem;padding:0 1.4rem;border:0;border-radius:var(--r-md);background:var(--gold-200);color:#1c1407;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui);cursor:pointer}",
    Q + ".gft-deal:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
    Q + ".gft-deal[hidden]{display:none}",
    /* the end of the game */
    Q + ".gft-final{position:absolute;inset:.6rem;z-index:9;display:none;flex-direction:column;gap:.45rem;padding:.7rem .9rem .8rem;border-radius:1rem;background:linear-gradient(180deg,#042214,#020e09);box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.65)}",
    Q + ".gft-final.is-on{display:flex}",
    Q + ".gft-fh{flex:none;display:flex;align-items:baseline;justify-content:space-between;gap:1rem}",
    Q + ".gft-fh b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-2xl)/1.1 var(--font-display);color:#ffe6a8}",
    Q + ".gft-fh span{flex:none;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    Q + ".gft-fl{flex:1;min-height:0;display:grid;align-content:start;gap:.3rem;margin:0;padding:0;list-style:none}",
    Q + ".gft-fr{display:grid;grid-template-columns:2rem 9rem minmax(0,1fr) 4.2rem;align-items:center;column-gap:.6rem;min-height:2.4rem;padding:0 .6rem 0 .4rem;border-radius:.6rem;background:rgba(255,255,255,.05);box-shadow:inset 3px 0 0 var(--seat)}",
    Q + ".gft-fr.is-win{background:rgba(240,212,138,.14);box-shadow:inset 3px 0 0 var(--seat),inset 0 0 0 1.5px var(--gold-200)}",
    Q + ".gft-fr .k{font:400 var(--fs-lg)/1 var(--font-display);color:var(--gold-100);text-align:center}",
    Q + ".gft-fr .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-micro)/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".gft-fr .h{display:flex;flex-wrap:nowrap;gap:.15rem;min-width:0;overflow:hidden}",
    Q + ".gft-fr .h i{flex:1 1 0;min-width:1.7rem;max-width:3rem;text-align:center;font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums;color:var(--text-2)}",
    Q + ".gft-fr .h i.is-best{color:#a8f0c4;font-weight:700}",
    Q + ".gft-fr .t{font:700 var(--fs-md)/1 var(--font-ui);color:var(--gf-gold);text-align:right;font-variant-numeric:tabular-nums}",
    Q + ".gft-ff{flex:none;display:grid;gap:.15rem;margin:0;padding:.35rem .6rem;list-style:none;border-radius:.6rem;background:rgba(255,255,255,.04);font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".gft-ff:empty{display:none}",
    /* the side column */
    Q + ".gft-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".gft-meta{display:flex;flex-wrap:wrap;gap:.45rem .5rem}",
    Q + ".gft-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .8rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".gft-chip--v{color:var(--gold-100)}",
    Q + ".gft-chip--out{box-shadow:inset 0 0 0 2px #ffd166;color:#ffd166}",
    Q + ".gft-chip:empty{display:none}",
    Q + ".gft-rail{list-style:none;margin:0;padding:.5rem;display:grid;gap:.2rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);min-height:0}",
    Q + ".gft-rail li{position:relative;display:grid;grid-template-columns:1.7rem auto minmax(0,1fr) auto;align-items:center;gap:.45rem;height:var(--rh,2.5rem);box-sizing:border-box;overflow:hidden;padding:0 .5rem 0 .25rem;border-radius:.6rem;background:var(--ink-3)}",
    Q + ".gft-rail li.is-turn{box-shadow:inset 0 0 0 2px var(--seat)}",
    Q + ".gft-rk{font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".gft-rail .bg-token{width:calc(var(--rh,2.5rem) * .66);height:calc(var(--rh,2.5rem) * .66);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui)}",
    Q + ".gft-rw{display:grid;min-width:0}",
    Q + ".gft-rnm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-micro)/1.05 var(--font-ui);color:var(--text-1)}",
    Q + ".gft-rnm .bg-ico{width:.9em;height:.9em;margin-left:.3rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".gft-rsb{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui) var(--fs-micro)/1.05 var(--font-ui);color:var(--text-2)}",
    Q + ".gft-rsb:empty{display:none}",
    Q + ".gft-rv{display:grid;justify-items:end;font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--gf-gold);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".gft-rv small{font:var(--fw-ui) var(--fs-micro)/1 var(--font-ui);color:var(--text-2)}",
    Q + ".gft-rv small:empty{display:none}",
    Q + ".gft-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".gft-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".gft-log li:last-child{color:var(--text-1)}",
    Q + ".gft-log:empty{display:none}",
    Q + ".gft-log .gfc-ipip,.gft-stat .gfc-ipip{width:1em;height:1em;vertical-align:-.12em}",
    /* the lobby extras */
    Q + ".gfp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".gfp-sec .bg-row__desc,.gfp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".gfp-warn{margin:.5rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--gold-100)}",
    Q + ".bg-fp__face{--cw:4.4rem}",
    Q + ".bg-fp__face .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}",
    Q + ".bg-fp__back .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;--cw:4.4rem}",
    'html[data-pgame="golf"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".gft *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("gft-css")) return; var st = document.createElement("style"); st.id = "gft-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert"} ---------- */
  function defaults() { return { version: "six", over: {}, cpu: "skill" }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    if (typeof c.dealer === "string" && c.dealer && c.dealer !== "draw") d.dealer = c.dealer.slice(0, 12);   // brief 124: a seat (its colour) deals first instead of the draw
    return d;
  }
  /* the options the table is played with: the engine's normalize() (locked Version options, the decks this many players need) */
  function eff(c, n) { return E.normalize(E.versionOpts(c.version, c.over || {}), n || 2); }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* a row whose switch cannot change the options (normalize would flip it back) is not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n);
    return a[h[0]] === b[h[0]];
  }
  /* the rows api.rules draws: the engine's House rows for this Version, player count and rules. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  function seatCount(api) { return clamp(api.players(), 2, 8); }
  function sigOf(t) { return t.map(function (x) { return "|" + x.name; }).join(""); }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = seatCount(api), o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^gfp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) {
      var dk = E.deckCount(o, n), per = E.dealCount(o), pd = o.jokers !== "off" ? 54 : 52;
      vd.insertAdjacentHTML("beforeend", " <b>" + n + " at the table:</b> " + esc(E.describe(o, n) + ". " + plural(per, "card") + " each from " + plural(dk, "deck") + " (" + (dk * pd) + " cards). " + ((GF.Brain && GF.Brain.NOTE) || "")) +
        " Nobody ever knows a face-down card, not even its owner. A card you draw from the stock is on your phone only; the TV shows a card back until you place it.");
    }
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec gfp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="gfpExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. Expert imagines hundreds of holes before it moves and thinks a little longer. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    // who deals first (brief 124; the solo page has it too): everybody draws a card, or a press picks a seat
    var tb = api.table ? api.table() : [], dl = -1, rsec = el.querySelectorAll(".ps-rules")[1]; tb.forEach(function (x, i) { if (x.c === cfg.dealer) dl = i; });
    if (rsec) rsec.insertAdjacentHTML("afterbegin", '<div class="ps-rule"><span class="bg-tag bg-tag--' + (dl < 0 ? "official" : "house") + '">' + (dl < 0 ? "official" : "house") + '</span><button type="button" class="bg-row aibtn" id="gfpDealer"><span class="bg-row__main"><span class="bg-row__title">Who deals first</span>' +
      '<span class="bg-row__desc">' + (dl < 0 ? "Everybody draws a card and the lowest card deals (Ace is low, a tie draws again). Press OK to pick the first dealer yourself instead." : "No draw: " + esc(tb[dl].name) + " deals the first hole. After that the deal goes on as the rules below say.") + '</span></span><span class="bg-sr">: </span><span class="ps-val">' + (dl < 0 ? "Draw a card" : esc(tb[dl].name)) + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>');
    if (api.paintIcons) api.paintIcons(el);
    var db = el.querySelector("#gfpDealer"); if (db) db.onclick = function () { var nx = dl + 1; if (nx >= tb.length) delete cfg.dealer; else cfg.dealer = tb[nx].c; api.redraw(); };
    var eb = el.querySelector("#gfpExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the player count changes in the host's own rows: redraw this box (the decks, the saved game's seat count)
    var pl = document.getElementById("players");
    lobbySig = String(seatCount(api)) + sigOf(tb);
    if (pl && g.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = String(seatCount(api)) + sigOf(api.table ? api.table() : []);
        if (sig !== lobbySig) { lobbySig = sig; api.redraw(); }
      });
      lobbyObs.el = pl; lobbyObs.observe(pl, { childList: true });
    }
  }
  function versionName(c) {
    var v = versionOf(c.version), k = 0; try { k = Object.keys(c.over || {}).length; } catch (e) { }
    return v.name + (k ? " · custom rules" : "") + (c.cpu === "expert" ? " · Expert computer" : "");
  }

  /* ---------- brief 101: Party save and continue (partysave.js: kit). The game is kept at a safe point after every move; Continue, Save and quit and the phones coming back by name are the host's ---------- */
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Golf", key: KEY, E: E, min: 2, max: 8, eff: eff, defaults: defaults, versionName: versionName,
    text: function (G) { return "hole " + G.hole + " of " + G.o.holes; } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n < 2 || n > 8) throw new Error("Golf needs 2 to 8 seats");
    C.injectCSS();
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(30, Math.round(ms * f() * spd())); };    // an animation's length
    var dl = function (ms) { return Math.round(ms * f() * spd()); };
    var wait = function (ms) { return H.sleep(Math.max(0, ms) * spd() / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) * spd() / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__golfp = { moves: 0, fromStock: 0, fromDiscard: 0, swaps: 0, discards: 0, flips: 0, peeks: 0, outs: 0, holes: 0, deals: 0, pairs: 0, reshuffles: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0,
      leaves: 0, reconnects: 0, pushes: 0, asks: 0, rejected: 0, mismatch: 0, mismatchLog: [], saves: 0, events: [], scale: 1, finished: false, resumed: false, keyDeals: 0, keySkips: 0, errors: 0, E: E, PURE: PURE };

    // ---- the players: seat 0 = bottom right, then clockwise (phones keep their names; computers get random names from the host) ----
    function cpuSkill(c) { var k = H.skill(c); return cfg.cpu === "expert" || k === "expert" ? "expert" : (k === "easy" ? "easy" : k === "hard" ? "hard" : "medium"); }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: H.isPhone(c) ? null : cpuSkill(c), color: c }; }
    var players = SEATS.map(function (x, i) { return playerRec(i); });
    // a phone that went away plays through the plain move: keep the engine's seat records in step with the host
    function syncPlayers() { if (!G) return; G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|");
    // brief 101: the host's Save and continue. kept = the last kept copy of the game; a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var kept = null;
    if (SAVE && H.saveable({ gv: SAVE.gv, snapshot: function () { return kept; }, text: function () { return SAVE.text(kept); }, restore: function (sn) { G = SAVE.unpack(sn, n, cfg).G; kept = SAVE.pack(G); } })) {
      resumed = true; stats.resumed = true;
    }
    if (!G) G = E.newGame(eff(cfg, n), players, null, PREV && PREV.sig === sig ? { dealer: PREV.dealer } : ixOf(cfg.dealer) >= 0 ? { dealer: (ixOf(cfg.dealer) - 1 + n) % n } : null);   // brief 124: the lobby's "Who deals first" (the engine gives the deal to the seat after prev.dealer, as the solo page does)
    else G.players.forEach(function (p, s) { var r = players[s]; p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; });
    stats.G = G;
    var O = G.o, version = versionOf(O.version), ROWS = G.rows, COLS = G.cols, CELLS = G.cells, HOLES = O.holes;

    // ---- the TV screen ----
    H.frame('<div class="gft" id="gft"><div class="gft-table bg-frame" id="gfTable" data-stage-solid data-toast-avoid role="img" aria-label="The Golf table">' +
      '<div id="gfSlots"></div><div id="gfSeats"></div><div class="gft-cards" id="gfCards"></div><span class="gft-lbl" id="gfLblS">Stock</span><span class="gft-lbl" id="gfLblH"></span><span class="gft-lbl" id="gfLblD">Discard</span>' +
      '<div class="gft-flash" id="gfFlash"></div><div class="gft-banner" id="gfBanner" aria-live="polite"><b id="gfBannerT"></b><span id="gfBannerS"></span></div>' +
      '<div class="gft-hole" id="gfHole" role="group" aria-label="Hole over"><b id="gfHoleT"></b><span id="gfHoleS"></span><span id="gfHoleN"></span><span id="gfHoleD"></span><button type="button" class="gft-deal" id="gfDeal" hidden></button></div>' +
      '<div class="gft-final" id="gfFinal" role="group" aria-label="Game over: the standings"><div class="gft-fh"><b id="gfFinalT"></b><span id="gfFinalS"></span></div><ol class="gft-fl" id="gfFinalL"></ol><ul class="gft-ff" id="gfFinalF"></ul></div></div>' +
      '<aside class="gft-side" aria-label="The score"><div class="gft-meta"><span class="gft-chip gft-chip--v" id="gfVer"></span><span class="gft-chip" id="gfHoleChip"></span><span class="gft-chip" id="gfDecks"></span><span class="gft-chip gft-chip--out" id="gfOutChip"></span></div>' +
      '<ol class="gft-rail" id="gfRail" aria-label="Scores"></ol><p class="gft-stat" id="gfStat" role="status"></p><ol class="gft-log" id="gfLog" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, GEO = null, seatEls = [], railEls = [], cellEls = [], pile = [], stockEl = null, stockUnder = [], stockNEl = null, holdEl = null, zTop = 40, bannerTok = 0, badges = {};
    var DB = PURE.publicOf(G), DT = G.tot.slice(), snaps = [], HOLEOVER = null;
    var busy = false, dealing = false, finished = false, epoch = 0, asq = [], evn = 0, evLine = null, say = null, thinking = -1, dots = 0, dotsT = 0, pushT = 0, askOpen = {}, tags = {}, tagT = {}, fpShow = !resumed, logShown = [];
    var dealResolve = null, dealPressed = false, tvDeal = false, skipDeal = false, finalOn = false, scored = false, sayT = 0, animQ = Promise.resolve(), animN = 0, peekTok = 0;
    var i0; for (i0 = 0; i0 < n; i0++) asq.push(0);
    $("gfVer").textContent = version.name;
    $("gfDecks").textContent = plural(G.nd, "deck");
    H.music(ID);   // golf/music.js: the solo page's own style
    var ZERO = { x: 0, y: 0, r: 0, k: 1 };
    var UNDER = [{ dx: 0, dy: 0, r: 0 }, { dx: -.07, dy: .035, r: -6 }, { dx: .06, dy: .06, r: 5 }];   // the discard pile: the top card and two under it (they are public cards too)

    // ---- table drawing (poses, flights) ----
    function T(p) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + (p.r || 0) + "deg) scale(" + (p.k == null ? 1 : +p.k.toFixed(4)) + ")"; }
    function place(el, p) { el._p = p; el.style.transform = T(p); }
    function setCw(el, cw) { el._cw = cw; el.style.setProperty("--cw", cw.toFixed(1) + "px"); }
    function move(el, p, ms, o) {
      o = o || {}; var from = el._p || p; place(el, p);
      if (o.front) el.style.zIndex = ++zTop;
      if (calm() || !el.animate || !ms) return Promise.resolve();
      var kf = [{ transform: T(from) }, { transform: T(p) }];
      if (o.lift && GEO) { var m = { x: (from.x + p.x) / 2, y: (from.y + p.y) / 2 - GEO.cwc * .22, r: p.r, k: Math.max(from.k == null ? 1 : from.k, p.k == null ? 1 : p.k) * 1.1 }; kf = [{ transform: T(from) }, { transform: T(m), offset: .5 }, { transform: T(p) }]; }
      try { return el.animate(kf, { duration: ms, delay: o.delay || 0, easing: "cubic-bezier(.22,.7,.2,1)", fill: "backwards" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    /* change the size of a card element without moving it on the screen (a flight between the middle and a grid changes the card's size) */
    function retarget(el, cwTo) {
      var cw0 = el._cw || cwTo; if (Math.abs(cw0 - cwTo) < .5) return;
      var p = el._p || ZERO, k0 = p.k == null ? 1 : p.k, cx = p.x + cw0 / 2, cy = p.y + cw0 * .71;
      setCw(el, cwTo); place(el, { x: cx - cwTo / 2, y: cy - cwTo * .71, r: p.r || 0, k: k0 * cw0 / cwTo });
    }
    function flipUp(el, id, ms, delay) {
      if (!el) return Promise.resolve();
      if (id != null && id >= 0) C.setFace(el, id);
      var was = el.classList.contains("is-up"); el.classList.add("is-up");
      if (was || calm() || !el.animate || !ms) return Promise.resolve();
      try { return el.firstElementChild.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }], { duration: ms, delay: delay || 0, fill: "backwards", easing: "cubic-bezier(.3,.6,.25,1)" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function newCard(id, up, pose, cw) { var el = C.tableCard(id, up, true); setCw(el, cw || (GEO ? GEO.cwc : 60)); el.style.zIndex = ++zTop; $("gfCards").appendChild(el); place(el, pose); return el; }

    // ---- the table geometry ----
    /* seat plates: a header (token, name, total), the grid, a footer (status or the column scores). Plates sit in a row along the bottom, one along the top and one or
       two columns down the sides; every way to split the seats is tried, the biggest grid cards that leave room for the middle win. Seat 0 is the right end of the
       bottom row, then the seats run clockwise: along the bottom to the left, up the left side, along the top to the right, down the right side. */
    var CWG = [4.8, 4.4, 4.0, 3.65, 3.3, 3.0, 2.75, 2.5, 2.3, 2.15, 2.0];   // grid card widths, in rem
    function plateDims(cwgRem, rem) {
      var cwg = Math.round(cwgRem * rem), gap = Math.max(3, Math.round(cwg * .07)), pad = Math.max(3, Math.round(cwg * .07)), hd = Math.round(rem * 1.9), ft = Math.round(rem * 1.6);
      var gw = COLS * cwg + (COLS - 1) * gap, chg = Math.round(cwg * 1.42), gh = ROWS * chg + (ROWS - 1) * gap;
      return { cwg: cwg, gap: gap, pad: pad, gw: gw, gh: gh, chg: chg, hd: hd, ft: ft, pw: Math.max(gw + 2 * pad + 2, Math.round(rem * 10.2)), ph: hd + gh + ft + 2 * pad };
    }
    function arrange(b, l, t, r, d, Wd, Ht, m) {
      var gp = Math.max(4, Math.round(d.pad * 1.2)), j, out = new Array(b + l + t + r), at = 0;
      var y0 = t ? m + d.ph + gp : m, y1 = b ? Ht - m - d.ph - gp : Ht - m, bandH = y1 - y0;
      function rowX(k, j2) { var slot = (Wd - 2 * m) / k; return Math.round(m + slot * (j2 + .5) - d.pw / 2); }
      function colY(k, j2) { return Math.round(y0 + (bandH / k) * (j2 + .5) - d.ph / 2); }
      for (j = 0; j < b; j++) out[at++] = { x: rowX(b, b - 1 - j), y: Ht - m - d.ph, w: d.pw, h: d.ph };
      for (j = 0; j < l; j++) out[at++] = { x: m, y: colY(l, l - 1 - j), w: d.pw, h: d.ph };
      for (j = 0; j < t; j++) out[at++] = { x: rowX(t, j), y: m, w: d.pw, h: d.ph };
      for (j = 0; j < r; j++) out[at++] = { x: Wd - m - d.pw, y: colY(r, j), w: d.pw, h: d.ph };
      var k, q;
      for (k = 0; k < out.length; k++) {
        var a = out[k]; if (a.x < 0 || a.y < 0 || a.x + a.w > Wd || a.y + a.h > Ht) return null;
        for (q = k + 1; q < out.length; q++) { var c2 = out[q]; if (a.x < c2.x + c2.w + gp && c2.x < a.x + a.w + gp && a.y < c2.y + c2.h + gp && c2.y < a.y + a.h + gp) return null; }
      }
      var region = { x0: l ? m + d.pw + gp : m, x1: r ? Wd - m - d.pw - gp : Wd - m, y0: y0, y1: y1 };
      if (region.x1 - region.x0 < 40 || region.y1 - region.y0 < 40) return null;
      return { rects: out, region: region };
    }
    function centreFit(region, rem) {
      var W2 = region.x1 - region.x0, H2 = region.y1 - region.y0, lblH = Math.round(rem * 1.55), banH = Math.round(rem * 2.8), hi = Math.floor(rem * 6.2), lo = Math.floor(rem * 2.6);
      var c = Math.min(hi, Math.floor((H2 - lblH - banH - rem * .3) / 1.42), Math.floor(W2 / 3.9));
      if (c < lo) return null;
      return { cwc: c, lblH: lblH, banH: banH };
    }
    function layout() {
      var t = $("gfTable"), Wd = t.clientWidth, Ht = t.clientHeight;
      if (!G || !Wd || !Ht) return false;
      var rem = remPx(), best = null, k, b, l, tt, r, d, tp = Math.round(rem * .4);
      for (k = 0; k < CWG.length && !best; k++) {
        d = plateDims(CWG[k], rem); var cand = null;
        for (b = 0; b <= 4; b++) for (tt = 0; tt <= 4; tt++) for (l = 0; l <= 2; l++) for (r = 0; r <= 2; r++) {
          if (b + l + tt + r !== n) continue;
          var ar = arrange(b, l, tt, r, d, Wd, Ht, tp); if (!ar) continue;
          var cf = centreFit(ar.region, rem); if (!cf) continue;
          if (cf.cwc < Math.min(d.cwg * .85, rem * 4.2)) continue;
          var score = cf.cwc * 10 - (l + r) * 2 - Math.abs(b - tt);
          if (!cand || score > cand.score) cand = { score: score, ar: ar, cf: cf, tpl: [b, l, tt, r] };
        }
        if (cand) best = { d: d, cand: cand };
      }
      if (!best) {   // nothing fits at any size: the smallest plates in two rows (never happens at 1920 x 1080 with 8 seats)
        d = plateDims(CWG[CWG.length - 1], rem); var bb = Math.ceil(n / 2), ar2 = arrange(bb, 0, n - bb, 0, d, Wd, Ht, tp), cf2;
        if (!ar2) { var rr = []; for (k = 0; k < n; k++) rr.push({ x: Math.round((Wd - d.pw) * (k % 4) / 3), y: k < 4 ? Ht - d.ph : 0, w: d.pw, h: d.ph }); ar2 = { rects: rr, region: { x0: tp, x1: Wd - tp, y0: d.ph, y1: Ht - d.ph } }; }
        cf2 = centreFit(ar2.region, rem) || { cwc: Math.floor(rem * 2.6), lblH: Math.round(rem * 1.55), banH: Math.round(rem * 2.8) };
        best = { d: d, cand: { ar: ar2, cf: cf2, tpl: [bb, 0, n - bb, 0], bad: true } };
      }
      d = best.d; var ar3 = best.cand.ar, cf3 = best.cand.cf, rg = ar3.region, cwc = cf3.cwc, gapc = Math.round(cwc * .42), chc = Math.round(cwc * 1.42);
      var total = cf3.lblH + chc + cf3.banH + Math.round(rem * .3), y0 = Math.round(rg.y0 + (rg.y1 - rg.y0 - total) / 2), cx = Math.round((rg.x0 + rg.x1) / 2), pitch = Math.max(cwc + gapc, Math.min(Math.round(rem * 9.4), Math.floor((rg.x1 - rg.x0 - cwc) / 2) - Math.round(rem * .3))), x0 = Math.round(cx - (cwc + 2 * pitch) / 2);   /* the three piles are as far apart as their labels need (small cards at 8 seats) */
      GEO = { W: Wd, H: Ht, rem: rem, d: d, cwg: d.cwg, gap: d.gap, pad: d.pad, hd: d.hd, ft: d.ft, pw: d.pw, ph: d.ph, rects: ar3.rects, region: rg, tpl: best.cand.tpl, bad: !!best.cand.bad, cwc: cwc, chc: chc, gapc: gapc, cx: cx, lblY: y0, cardTop: y0 + cf3.lblH,
        banY: y0 + cf3.lblH + chc + Math.round(rem * .3) + Math.round(cf3.banH / 2), banH: cf3.banH,
        pStock: { x: x0, y: y0 + cf3.lblH, r: 0, k: 1 }, pHold: { x: x0 + pitch, y: y0 + cf3.lblH, r: 0, k: 1 }, pDisc: { x: x0 + 2 * pitch, y: y0 + cf3.lblH, r: 0, k: 1 } };
      seatEls.forEach(function (el, s) {
        var rc = GEO.rects[s]; el.style.left = rc.x + "px"; el.style.top = rc.y + "px"; el.style.width = rc.w + "px"; el.style.height = rc.h + "px";
        el.style.setProperty("--cwg", d.cwg + "px"); el.style.setProperty("--gap", d.gap + "px");
        el.querySelector(".gft-hd").style.height = d.hd + "px"; el.querySelector(".gft-ft").style.height = d.ft + "px";
      });
      $("gfCards").style.setProperty("--cw", cwc + "px");
      var ls = $("gfLblS"), lh = $("gfLblH"), ld = $("gfLblD"), bn = $("gfBanner"), sl = $("gfSlots");
      ls.style.left = Math.round(GEO.pStock.x + cwc / 2) + "px"; ls.style.top = Math.round(GEO.lblY) + "px";
      lh.style.left = Math.round(GEO.pHold.x + cwc / 2) + "px"; lh.style.top = Math.round(GEO.lblY) + "px";
      ld.style.left = Math.round(GEO.pDisc.x + cwc / 2) + "px"; ld.style.top = Math.round(GEO.lblY) + "px";
      sl.innerHTML = [GEO.pStock, GEO.pHold, GEO.pDisc].map(function (p) { return '<span class="gft-slot" style="left:' + Math.round(p.x) + "px;top:" + Math.round(p.y) + "px;width:" + cwc + "px;height:" + chc + 'px"></span>'; }).join("");
      var bwid = Math.round(Math.max(rem * 9, Math.min(rg.x1 - rg.x0 - rem, rem * 26)));
      bn.style.left = cx + "px"; bn.style.top = Math.round(GEO.banY) + "px"; bn.style.maxWidth = bwid + "px"; bn.style.setProperty("--bw", bwid + "px");
      var hp = $("gfHole"), hw = Math.round(Math.min(rg.x1 - rg.x0, rem * 30)), hh = Math.round(rg.y1 - rg.y0);
      hp.style.left = Math.round(cx - hw / 2) + "px"; hp.style.top = Math.round(rg.y0) + "px"; hp.style.width = hw + "px"; hp.style.height = hh + "px";
      sizeRail();
      return true;
    }
    function cellPose(s, i) {
      var rc = GEO.rects[s], col = i % COLS, row = (i / COLS) | 0, d = GEO.d;
      return { x: rc.x + Math.round((rc.w - d.gw) / 2) + col * (d.cwg + d.gap), y: rc.y + d.hd + d.pad + row * (d.chg + d.gap), r: 0, k: 1 };
    }
    function topPose(depth) { var u = UNDER[depth || 0] || UNDER[2], p = GEO ? GEO.pDisc : ZERO, c = GEO ? GEO.cwc : 0; return { x: p.x + u.dx * c, y: p.y + u.dy * c, r: u.r, k: 1 }; }
    function sizeRail() {
      /* the rail's rows share what the chips, the status line and the log leave of the side column (8 players still fit) */
      var rail = $("gfRail"); if (!rail || !rail.parentNode) return; var rem = remPx(), side = rail.parentNode, A = side.getBoundingClientRect(), others = 0, k = 0;
      [].forEach.call(side.children, function (ch) { k++; if (ch !== rail) others += ch.getBoundingClientRect().height; });
      var room = (A.height - others - (k - 1) * rem * .75 - rem * 1.1 - (n - 1) * rem * .2) / n, v = Math.floor(clamp(room, rem * 2.1, rem * 3.2)) + "px";
      if (rail.style.getPropertyValue("--rh") !== v) rail.style.setProperty("--rh", v);
    }

    // ---- the seat plates ----
    function tok(s) { return esc((G.players[s].name.trim().charAt(0) || "?").toUpperCase()); }
    function buildSeats() {
      var box = $("gfSeats"); box.innerHTML = ""; seatEls = [];
      G.players.forEach(function (p, s) {
        var el = document.createElement("div"); el.className = "gft-seat"; el.setAttribute("data-s", s); el.setAttribute("style", H.seatStyle(hex(s)));
        el.innerHTML = '<div class="gft-hd"><span class="bg-token" aria-hidden="true"></span><span class="gft-name"></span><span class="gft-cpu"></span><b class="gft-tot">0</b></div><div class="gft-gd"></div><div class="gft-ft"><span class="gft-sub"></span><span class="gft-cols"></span></div>';
        box.appendChild(el); seatEls.push(el);
      });
      var rail = $("gfRail"); rail.innerHTML = ""; railEls = [];
      G.players.forEach(function (p, s) {
        var li = document.createElement("li"); li.setAttribute("data-s", s); li.setAttribute("style", H.seatStyle(hex(s)));
        li.innerHTML = '<span class="gft-rk"></span><span class="bg-token" aria-hidden="true"></span><span class="gft-rw"><span class="gft-rnm"></span><span class="gft-rsb"></span></span><span class="gft-rv"></span>';
        rail.appendChild(li); railEls.push(li);
      });
      names();
    }
    function names() {
      var B = BG();
      G.players.forEach(function (p, s) {
        var el = seatEls[s], li = railEls[s], c = colorOf(s), cpu = !H.isPhone(c);
        if (el) { el.querySelectorAll(".bg-token").forEach(function (t) { t.innerHTML = tok(s); }); el.querySelector(".gft-name").textContent = p.name; el.querySelector(".gft-cpu").innerHTML = cpu && B && B.icon ? B.icon("cpu") : ""; }
        if (li) { li.querySelector(".bg-token").innerHTML = tok(s); li.querySelector(".gft-rnm").innerHTML = esc(p.name) + (cpu && B && B.icon ? B.icon("cpu") : ""); }
      });
    }
    function peeking() { return DB.pk.some(function (k) { return k > 0; }); }
    /* who the table is waiting for: the seats still peeking (all at once), the next dealer between holes, else the seat to move */
    function needSeats() {
      if (G.over || dealing || fpShow) return [];
      if (peeking()) { var a = []; DB.pk.forEach(function (k, s) { if (k > 0) a.push(s); }); return a; }
      if (scored || HOLEOVER) return G.ph === "between" && !busy ? [G.nx] : [];
      return DB.cur >= 0 ? [DB.cur] : [];
    }
    function subText(s) {
      var c = colorOf(s), away = H.isAway(c) && H.isPhone(c);
      if (G.over || fpShow) return "";
      if (tags[s]) return tags[s];
      if (dealing) return s === G.dealer ? "Dealer" : "";
      if (scored) return "";
      if (peeking()) { var k = DB.pk[s]; return k > 0 ? (thinking === s ? "Thinking" + "...".slice(0, dots % 4) : away ? "Away: " + k + " more" : "Turn up " + k + " more") : "Ready"; }
      if (DB.out === s) return "OUT!";
      var cur = DB.cur, ln = leftOf(DB, n);
      if (DB.out >= 0 && s !== DB.out && ln > 0 && ((s - cur + n) % n) < ln) return cur === s ? "Last turn" : "";
      if (cur === s) {
        if (thinking === s) return (away ? "Away, thinking" : "Thinking") + "...".slice(0, dots % 4);
        if (DB.hold && DB.hold.s === s) return DB.hold.from === "discard" ? "Holds the " + sn(DB.hold.card) : "Holds a card";
        if (away) return "Away: computer plays";
        return "Plays now";
      }
      if (away) return "Away";
      return s === G.dealer ? "Dealer" : "";   // the dealer's token also wears a gold ring
    }
    function renderSeats() {
      if (!G) return;
      var need = needSeats(), ln = leftOf(DB, n);
      G.players.forEach(function (p, s) {
        var el = seatEls[s]; if (!el) return;
        var sub = subText(s), win = !!(HOLEOVER && HOLEOVER.winners.indexOf(s) >= 0) || !!(G.over && finalOn && G.winners.indexOf(s) >= 0);
        el.querySelector(".gft-sub").innerHTML = C.pipText(esc(sub));
        el.querySelector(".gft-tot").textContent = num(DT[s]);
        el.classList.toggle("is-turn", need.indexOf(s) >= 0 && !win);
        el.classList.toggle("is-out", DB.out === s && !scored);
        el.classList.toggle("is-win", win);
        el.classList.toggle("is-dealer", s === G.dealer && !G.over && !fpShow);
        el.classList.toggle("is-scored", scored);
        el.setAttribute("aria-label", p.name + ", total " + num(DT[s]) + (sub ? ", " + sub : ""));
      });
      var oc = $("gfOutChip"); if (oc) oc.textContent = DB.out >= 0 && !scored ? "Out: " + nm(DB.out) + (ln > 0 ? " · " + plural(ln, "turn") + " left" : "") : "";
    }
    function tag(s, text, ms) { tags[s] = text; clearTimeout(tagT[s]); tagT[s] = setTimeout(function () { if (tags[s] === text) { delete tags[s]; if (H.live()) renderSeats(); } }, dl(ms || 1800)); renderSeats(); }
    function clearTags() { tags = {}; Object.keys(tagT).forEach(function (k) { clearTimeout(tagT[k]); }); tagT = {}; }
    // ---- the score rail (places by the running total, lowest first) ----
    function railRows() {
      var rows = G.players.map(function (p, s) { return { s: s, t: DT[s] }; });
      rows.sort(function (a, b) { return a.t - b.t || a.s - b.s; });
      rows.forEach(function (r, i) { r.place = (i > 0 && rows[i - 1].t === r.t) ? rows[i - 1].place : i + 1; });
      return rows;
    }
    function renderRail() {
      if (!G || !railEls.length || !$("gfRail")) return;   // (the table was left while the cards were still being dealt)
      var rows = railRows(), ul = $("gfRail"), B = BG(), before = railEls.map(function (li) { return li.getBoundingClientRect(); }), moved = false, need = needSeats();
      rows.forEach(function (r, i) {
        var li = railEls[r.s], hs = HOLEOVER ? HOLEOVER.scores[r.s] : null;
        li.querySelector(".gft-rk").textContent = String(r.place);
        li.querySelector(".gft-rsb").innerHTML = C.pipText(esc(subText(r.s)));
        li.querySelector(".gft-rv").innerHTML = "<span>" + num(r.t) + "</span><small>" + (hs != null ? "hole " + num(hs) : "") + "</small>";
        li.classList.toggle("is-turn", need.indexOf(r.s) >= 0);
        li.setAttribute("aria-label", r.place + ": " + G.players[r.s].name + ", total " + r.t);
        if (ul.children[i] !== li) { ul.insertBefore(li, ul.children[i] || null); moved = true; }
      });
      if (moved && B && B.flip && !calm()) railEls.forEach(function (li, s) { try { B.flip(li, before[s], { ms: sp(320) }); } catch (e) { } });
    }
    function renderLog() { var l = $("gfLog"); if (l) l.innerHTML = logShown.slice(n >= 7 ? -1 : n >= 5 ? -2 : -3).map(function (t) { return "<li>" + C.pipText(esc(t)) + "</li>"; }).join(""); }
    function chips() { $("gfHoleChip").textContent = "Hole " + Math.max(1, G.hole) + " of " + HOLES; }
    function holdLabel() { var el = $("gfLblH"); if (!el) return; var t = DB.hold ? nm(DB.hold.s) + " holds" : (peeking() || dealing ? "" : "In hand"); if (el.textContent !== t) el.textContent = t; }
    function paintStock() {
      if (!stockEl) return;
      var e0 = DB.sn <= 0;
      stockEl.style.opacity = e0 ? ".28" : "1"; stockUnder.forEach(function (u, i) { u.style.opacity = (e0 || DB.sn < (i + 2) * 3) ? "0" : "1"; });
      if (stockNEl) { var t = String(Math.max(0, DB.sn)); if (stockNEl.textContent !== t) stockNEl.textContent = t; }
    }
    function buildStock() {
      stockUnder.forEach(function (u) { u.remove(); }); if (stockEl) stockEl.remove(); if (stockNEl) stockNEl.remove(); stockUnder = [];
      if (!GEO) return;
      var p = GEO.pStock; [2, 1].forEach(function (k) { var u = newCard(null, false, { x: p.x + GEO.cwc * .03 * k, y: p.y + GEO.cwc * .032 * k, r: 0, k: 1 }); u.style.zIndex = 5 - k; stockUnder.push(u); });
      stockEl = newCard(null, false, p); stockEl.style.zIndex = 9;
      stockNEl = document.createElement("b"); stockNEl.className = "gft-stock-n"; stockNEl.style.left = Math.round(p.x + GEO.cwc / 2) + "px"; stockNEl.style.top = Math.round(p.y + GEO.chc / 2) + "px"; $("gfCards").appendChild(stockNEl);
      paintStock();
    }
    // ---- the grids, the discard pile and the card in hand (all drawn from the display state) ----
    function clearBadges() { Object.keys(badges).forEach(function (k) { if (badges[k].el) badges[k].el.remove(); }); badges = {}; cellEls.forEach(function (a) { (a || []).forEach(function (el) { if (el) el.classList.remove("is-pair"); }); }); }
    function clearCells() { clearBadges(); cellEls.forEach(function (a) { (a || []).forEach(function (el) { if (el) el.remove(); }); }); cellEls = []; }
    function buildCells() {
      clearCells(); if (!GEO) return;
      G.players.forEach(function (p, s) {
        cellEls[s] = [];
        for (var i = 0; i < CELLS; i++) { var id = DB.g[s][i]; cellEls[s][i] = newCard(id >= 0 ? id : null, id >= 0, cellPose(s, i), GEO.cwg); }
      });
      if (scored && G.rd) G.players.forEach(function (p, s) { syncPairs(s, false, groupsOf(s)); }); else G.players.forEach(function (p, s) { syncPairs(s, false); });
    }
    function clearPile() { pile.forEach(function (x) { x.el.remove(); }); pile = []; }
    function renderPile() {
      clearPile(); if (!GEO) return;
      var ids = DB.pile.slice(-3), m = ids.length, j;
      for (j = 0; j < m; j++) { var el = newCard(ids[j], true, topPose(m - 1 - j)); el.style.zIndex = 10 + j; pile.push({ el: el, id: ids[j] }); }
    }
    function renderHold() {
      if (holdEl) { holdEl.remove(); holdEl = null; }
      if (!GEO || !DB.hold) return;
      holdEl = newCard(DB.hold.card >= 0 ? DB.hold.card : null, DB.hold.card >= 0, GEO.pHold); holdEl.style.zIndex = 25;
    }
    /* keep the pile's elements in step with the display state's pile (up to three cards: the ones under the top are public too) */
    function fixPile(ms) {
      var want = DB.pile.slice(-3);
      while (pile.length > want.length) pile.shift().el.remove();
      while (pile.length < want.length) { var idx = want.length - pile.length - 1, el = newCard(want[idx], true, topPose(want.length - 1 - idx)); pile.unshift({ el: el, id: want[idx] }); }
      pile.forEach(function (x, i) { x.el.style.zIndex = 10 + i; move(x.el, topPose(pile.length - 1 - i), ms || 0); });
    }
    function repaintTable() {
      layout(); buildStock();
      if (!fpShow && !dealing) { buildCells(); renderPile(); renderHold(); }
      G.players.forEach(function (p, s) { renderScoredCols(s); }); sync();
    }
    // ---- pairs: equal cards that cancel. A cue while the hole is played (a gold frame and a 0 on the pair), the engine's own groups at the end ----
    function groupsOf(s) { return G.rd ? G.rd.cancels[s].map(function (x) { return { cells: x.cells, col: x.col, rank: x.rank }; }) : []; }
    function badgeKey(s, cells) { return s + ":" + cells.join(","); }
    function syncPairs(s, announce, groups) {
      if (!GEO || !cellEls[s]) return;
      var gr = groups || PURE.pairsOf(O, DB.g[s]), keep = {}, fresh = 0;
      gr.forEach(function (x) {
        var k = badgeKey(s, x.cells); keep[k] = 1;
        if (!badges[k]) {
          var px = 0, py = 0; x.cells.forEach(function (ci) { var p = cellPose(s, ci); px += p.x + GEO.cwg / 2; py += p.y + GEO.cwg * .71; }); px /= x.cells.length; py /= x.cells.length;
          var b = document.createElement("span"); b.className = "gft-zero"; b.textContent = "0"; b.style.left = Math.round(px) + "px"; b.style.top = Math.round(py) + "px"; b.setAttribute("aria-hidden", "true"); $("gfCards").appendChild(b);
          badges[k] = { el: b, s: s, cells: x.cells.slice() }; fresh++;
          x.cells.forEach(function (ci) { if (cellEls[s][ci]) cellEls[s][ci].classList.add("is-pair"); });
          if (announce && !calm() && b.animate) { try { b.animate([{ transform: "scale(0)" }, { transform: "scale(1.5)", offset: .5 }, { transform: "scale(1)" }], { duration: sp(520), easing: "ease-out" }); } catch (e) { } }
        }
      });
      Object.keys(badges).forEach(function (k) {
        var bg = badges[k]; if (bg.s !== s || keep[k]) return;
        bg.el.remove(); bg.cells.forEach(function (ci) { if (cellEls[s][ci]) cellEls[s][ci].classList.remove("is-pair"); }); delete badges[k];
      });
      if (fresh && announce) { stats.pairs += fresh; if (!scored) { H.sfx("coin"); tag(s, "Pair: 0", 1800); } }
      return fresh;
    }
    // the column scores in a plate's footer (hole over)
    function renderScoredCols(s) {
      var el = seatEls[s]; if (!el) return; var box = el.querySelector(".gft-cols");
      if (!scored || !G.rd) { box.innerHTML = ""; return; }
      var cs = PURE.colScores(O, G.rd.grids[s], G.rd.cancels[s], COLS), html = "", gone = {};
      G.rd.cancels[s].forEach(function (x) { x.cells.forEach(function (ci) { gone[ci % COLS] = 1; }); });
      cs.forEach(function (v, c) {
        var cancelled = !!gone[c] && v === 0;
        html += '<i class="' + (cancelled ? "is-zero " : "") + (v < 0 ? "is-neg" : "") + '" aria-label="column ' + (c + 1) + ': ' + num(v) + '">' + num(v) + "</i>";
      });
      box.innerHTML = html;
    }

    // ---- banners and effects (never a toast over the table) ----
    /* kind: "" (gold), "bad", "calm" (a plain notice). A newer banner replaces the one on screen. A banner is also the phones' "last event" line unless noLine. */
    async function banner(title, sub, ms, kind, noLine) {
      var b = $("gfBanner"); if (!b) return; var tk = ++bannerTok;
      if (!noLine) { evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon(); }
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("gfBannerT").innerHTML = C.pipText(esc(title)); $("gfBannerS").textContent = sub || "";
      b.className = "gft-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1.06)", offset: .16 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .26 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .84 }, { opacity: 0, transform: "translate(-50%,-50%) scale(.96)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(title, sub, ms, kind, noLine) { banner(title, sub, ms, kind, noLine); }
    function flash() { var fl = $("gfFlash"); if (calm() || !fl.animate) return; try { fl.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: sp(700), easing: "ease-out" }); } catch (e) { } }
    function statusLine() {
      if (fpShow) return "Deciding who deals…";
      if (dealing) return nm(G.dealer) + " deals " + plural(CELLS, "card") + " each";
      if (G.over) return G.winners.length > 1 ? "A tie at the top" : nm(G.winner) + " wins the game!";
      if (G.ph === "between" && !busy) return "Hole " + (G.rd ? G.rd.hole : G.hole) + " is over: " + nm(G.nx) + " deals next";
      if (peeking()) {
        var w0 = []; DB.pk.forEach(function (k, s) { if (k > 0 && H.isHuman(colorOf(s))) w0.push(nm(s) + ": " + k + " more"); });
        return w0.length ? "Turn up " + plural(E.peekCount(O), "card") + " on your phone. " + (w0.length <= 3 ? w0.join(", ") : w0.length + " players still to go") : "Everyone is turning up cards";
      }
      if (busy) return DB.cur >= 0 ? nm(DB.cur) + " is playing" : "";
      var s = E.turnOf(G); if (s < 0) return "";
      var c = colorOf(s);
      if (H.isHuman(c)) return nm(s) + (G.ph === "place" ? ": swap or discard on your phone" : ": draw a card on your phone");
      return nm(s) + (H.isPhone(c) ? " is away: the computer plays" : " (computer) is thinking");
    }
    function setStatus() { var st = statusLine(); $("gfStat").textContent = st; H.status(esc(st)); sizeRail(); }
    function sync() { if (!G || !GEO) return; renderSeats(); renderRail(); renderLog(); chips(); paintStock(); holdLabel(); setStatus(); }

    // ---- what the phones may know: a snapshot per seat, taken when the table shows the position (never earlier) ----
    function commit() {
      var s; snaps = []; for (s = 0; s < n; s++) snaps.push(E.snapshot(G, s));
      logShown = G.log.slice(-6).map(function (e) { return e.t; });
    }
    function xFor() {
      var hexes = [], cpus = [], aways = [], i;
      for (i = 0; i < n; i++) { var c = colorOf(i); hexes.push(hex(i)); cpus.push(!H.isPhone(c)); aways.push(H.isAway(c) && H.isPhone(c)); }
      return { hex: hexes, cpu: cpus, away: aways, ev: evLine, say: say ? { s: say.s, t: say.text } : null, ver: version.name, busy: busy };
    }
    function phoneSt(c, kind) {
      var i = ixOf(c); if (i < 0) return null;
      if (!snaps[i]) snaps[i] = E.snapshot(G, i);
      var X = xFor(); X.k = epoch + ":" + asq[i]; X.ask = kind || null; X.deal = fpShow || dealing;
      var v = PURE.viewFor(snaps[i], X);
      if (g.__golfAudit && g.__golfAudit.push) {   // tests only: what this push carried, and what was hidden at that moment
        var down = []; G.grid.forEach(function (a) { a.forEach(function (x) { if (!x.up) down.push(x.card); }); });
        g.__golfAudit.push({ seat: i, json: JSON.stringify(v), hole: G.hole, ph: G.ph, down: down, stock: G.stock.slice(-8), rs: G.rs, held: G.ph === "place" ? { s: G.cur, from: G.from, card: G.drawn } : null, ask: kind || null });
        if (g.__golfAudit.length > 6000) g.__golfAudit.splice(0, 2000);
      }
      return v;
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; renderSeats(); }, 380); renderSeats(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }

    // ================= showing the moves: every step of a move is replayed on the display state and checked against the engine =================
    function verify(tagName, ev) {
      var keep = !(G.ph === "between" || G.over), d = PURE.pubDiff(DB, PURE.publicOf(G), keep);
      if (!d.length) return true;
      stats.mismatch++; stats.mismatchLog.push({ tag: tagName, diff: d.slice(0, 6), ev: (ev || []).map(function (e) { return e.k; }).join(">") }); if (stats.mismatchLog.length > 20) stats.mismatchLog.shift();
      DB = PURE.publicOf(G); if (GEO) repaintTable();
      return false;
    }
    function holeWhy(st) {
      if (st.why === "out") return nm(st.out) + " went out";
      if (st.why === "cap") return "The hole ran too long and was stopped";
      return "The stock ran out, so the hole ended";
    }
    function showHole(st) {
      var p = $("gfHole"), wn = st.winners.map(nm), low = Math.min.apply(null, st.scores), extra = "";
      $("gfHoleT").textContent = "Hole " + st.hole + " of " + HOLES + " is over";
      $("gfHoleS").textContent = wn.length > 1 ? wn.join(" and ") + " tie with " + num(low) : wn[0] + " scored the least: " + num(low);
      if (st.out >= 0 && st.scores[st.out] !== st.raw[st.out]) extra = nm(st.out) + " went out: " + num(st.raw[st.out]) + " counts as " + num(st.scores[st.out]);
      else extra = holeWhy(st);
      $("gfHoleN").textContent = extra; $("gfDeal").hidden = true;
      p.classList.add("is-on");
    }
    function showDealPrompt(s) {
      var btn = $("gfDeal");
      $("gfHoleD").textContent = nm(s) + " deals the next hole";
      btn.hidden = false; btn.textContent = "Deal hole " + (G.hole + 1);
      try { btn.focus({ preventScroll: true }); } catch (e) { }
    }
    async function doStep(st) {
      var s = st.s, el, hold, old, k, extra;
      switch (st.k) {
        case "peek":
          stats.peeks++; applyStep(DB, st); el = cellEls[s][st.i]; H.sfx("card"); renderSeats(); renderRail();
          await flipUp(el, st.card, sp(320)); syncPairs(s, true); setStatus();
          break;
        case "draw":
          if (st.from === "stock") {
            stats.fromStock++; applyStep(DB, st); paintStock(); H.sfx("draw");
            holdEl = newCard(null, false, GEO.pStock, GEO.cwc); holdEl.style.zIndex = 26;
            renderSeats(); holdLabel();
            await move(holdEl, GEO.pHold, sp(380), { lift: true });
          } else {
            stats.fromDiscard++; var top = pile.pop(); applyStep(DB, st); H.sfx("draw");
            if (!top) top = { el: newCard(st.card, true, GEO.pDisc), id: st.card };
            holdEl = top.el; holdEl.style.zIndex = 26; renderSeats(); holdLabel(); fixPile(sp(260));
            await move(holdEl, GEO.pHold, sp(380), { lift: true });
          }
          break;
        case "reshuffle":
          stats.reshuffles++; applyStep(DB, st); H.sfx("deal"); fixPile(sp(300)); paintStock();
          bannerNB("The stock ran out", "The discards were shuffled into a new stock", dl(1700), "calm", true);
          await wait(1100);
          break;
        case "swap": {
          stats.swaps++; old = cellEls[s][st.i]; hold = holdEl; holdEl = null;
          if (!hold) { hold = newCard(null, false, GEO.pHold, GEO.cwc); }
          applyStep(DB, st); H.sfx("place");
          var wasDown = !old.classList.contains("is-up"), ms = sp(420);
          old.classList.remove("is-pair"); retarget(hold, GEO.cwg); retarget(old, GEO.cwc);
          cellEls[s][st.i] = hold; hold.style.zIndex = ++zTop; old.style.zIndex = ++zTop;
          pile.push({ el: old, id: st.out }); extra = pile.length > 3 ? pile.shift() : null;
          var fl = [move(hold, cellPose(s, st.i), ms, { lift: true }), flipUp(hold, st["in"], ms), move(old, topPose(0), ms, { lift: true })];
          if (wasDown) fl.push(flipUp(old, st.out, ms));
          pile.forEach(function (x, ix) { if (x.el !== old) { x.el.style.zIndex = 10 + ix; move(x.el, topPose(pile.length - 1 - ix), ms); } });
          await Promise.all(fl);
          old.style.zIndex = 10 + pile.length - 1; if (extra) extra.el.remove();
          renderSeats(); holdLabel(); syncPairs(s, true); setStatus();
          break;
        }
        case "discard": {
          stats.discards++; hold = holdEl; holdEl = null; applyStep(DB, st); H.sfx("place");
          if (!hold) hold = newCard(null, false, GEO.pHold, GEO.cwc);
          hold.style.zIndex = ++zTop; pile.push({ el: hold, id: st.card }); extra = pile.length > 3 ? pile.shift() : null;
          var ms2 = sp(400), fl2 = [move(hold, topPose(0), ms2, { lift: true }), flipUp(hold, st.card, ms2)];
          pile.forEach(function (x, ix) { if (x.el !== hold) { x.el.style.zIndex = 10 + ix; move(x.el, topPose(pile.length - 1 - ix), ms2); } });
          await Promise.all(fl2);
          hold.style.zIndex = 10 + pile.length - 1; if (extra) extra.el.remove();
          renderSeats(); holdLabel(); setStatus();
          break;
        }
        case "flip":
          stats.flips++; applyStep(DB, st); H.sfx("card"); el = cellEls[s][st.i];
          await flipUp(el, st.card, sp(360)); syncPairs(s, true); renderSeats();
          break;
        case "out":
          stats.outs++; applyStep(DB, st); H.sfx("bell"); flash(); renderSeats(); renderRail(); setStatus();
          await banner("OUT!", nm(s) + " has every card face up" + (O.lastTurn === "one" ? ": everyone else has one more turn" : ""), dl(2300), "bad");
          break;
        case "reveal":
          applyStep(DB, st); k = 0;
          st.cards.forEach(function (c) { flipUp(cellEls[s][c.i], c.card, sp(320), k++ * sp(55)); });
          H.sfx("card"); await wait(Math.min(420, 160 + 55 * st.cards.length));
          break;
        case "cancel": break;   // the pairs are shown together at the end of the hole (holeover)
        case "holeover":
          stats.holes++; scored = true; HOLEOVER = st; DT = st.tot.slice(); tags = {}; stopDots();
          await wait(380);
          G.players.forEach(function (p, q) { renderScoredCols(q); syncPairs(q, false, groupsOf(q)); });
          H.sfx(st.winners.length ? "win" : "coin"); showHole(st); renderSeats(); renderRail(); setStatus();
          evLine = { n: ++evn, t: "Hole " + st.hole + " is over", s: st.winners.map(nm).join(" and ") + " scored the least (" + num(Math.min.apply(null, st.scores)) + ")", k: "win" };
          await wait(G.over ? 2600 : 1500);
          break;
        case "over": break;
        case "turn":
          applyStep(DB, st); if (H.isHuman(colorOf(st.s)) && !peeking()) H.sfx("turn"); renderSeats(); renderRail(); setStatus();
          break;
      }
    }
    /* the deal: the cards fly from the stock to every seat's grid (OK on the remote skips it), then the first card is turned up onto the discard pile */
    async function dealAnim(ev) {
      var stEv = ev.filter(function (e) { return e.k === "start"; })[0];
      dealing = true; skipDeal = false; scored = false; HOLEOVER = null; clearTags(); finalOn = false;
      $("gfHole").classList.remove("is-on"); $("gfDeal").hidden = true;
      clearCells(); clearPile(); if (holdEl) { holdEl.remove(); holdEl = null; }
      var sn0 = G.stock.length + n * CELLS + (stEv ? 1 : 0);
      DB = { g: G.grid.map(function (a) { return a.map(function () { return -1; }); }), pile: [], sn: sn0, cur: -1, hold: null, out: -1, pk: G.pk.map(function () { return 0; }) };
      DT = G.tot.slice(); if (GEO) { buildStock(); } chips(); renderSeats(); renderRail(); setStatus(); H.sfx("deal"); stats.deals++;
      var ln = PURE.lineFor(ev, nm, COLS); if (ln) bannerNB(ln.t, ln.s, dl(2600), "calm");
      var total = n * CELLS, k = 0, flights = [], i, j, s;
      cellEls = []; G.players.forEach(function (p, q) { cellEls[q] = []; });
      for (i = 0; i < CELLS; i++) for (j = 0; j < n; j++) {
        s = (G.dealer + 1 + j) % n;
        var cel = newCard(null, false, GEO.pStock, GEO.cwc); cel.style.zIndex = 12 + k; retarget(cel, GEO.cwg); cellEls[s][i] = cel; DB.sn--;
        flights.push(move(cel, cellPose(s, i), skipDeal ? 0 : sp(430), { lift: false }));
        if (k % 4 === 0) { paintStock(); if (!skipDeal) H.sfx("card"); }
        k++;
        if (!skipDeal && !calm()) await wait(clamp(2200 / total, 16, 95));
        if (!H.live()) return;
      }
      paintStock();
      await Promise.all(flights);
      if (!H.live()) return;
      if (stEv) {
        var se = newCard(null, false, GEO.pStock, GEO.cwc); se.style.zIndex = 30; DB.sn--; paintStock();
        pile.push({ el: se, id: stEv.card }); DB.pile = [stEv.card]; H.sfx("place");
        await Promise.all([move(se, topPose(0), sp(420), { lift: true }), flipUp(se, stEv.card, sp(420))]);
        se.style.zIndex = 10;
      }
      DB.cur = G.cur; DB.pk = G.pk.slice(); dealing = false;
      verify("deal", ev); G.players.forEach(function (p, q) { renderScoredCols(q); });
      renderSeats(); renderRail(); setStatus();
    }
    /* one move (or the deal) of the engine, shown in order; moves queue up (several seats peek at the same time) and the phones are told when the table is quiet */
    function runMove(m, ev, ln, line) {
      animN++; busy = true;
      return (async function () {
        try {
          if (m.t === "deal") await dealAnim(ev);
          else {
            var steps = PURE.stepsFor(DB, ev), i;
            for (i = 0; i < steps.length; i++) { if (!H.live()) return; await doStep(steps[i]); }
            verify(m.t, ev);
          }
        } catch (err) { stats.errors++; if (H.live()) { try { console.error(err); } catch (x) { } } }
        animN--;
        if (!H.live()) return;
        if (ln && m.t !== "peek") evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "" };
        if (animN === 0) {
          busy = false; commit();
          if (line && line.text && m.t !== "peek") { say = line; sayT = setTimeout(function () { if (say === line) { say = null; if (H.live()) { renderSeats(); pushSoon(); } } }, dl(3800)); }
          sync(); pushNow();
        }
      })();
    }
    function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return Promise.resolve(false); }
      if (m.t !== "peek") { epoch++; say = null; clearTimeout(sayT); clearTags(); }
      var ev = r.ev, ln = PURE.lineFor(ev, nm, COLS), line = null;
      try { if (GF.Brain && GF.Brain.react) line = GF.Brain.react(G, ev); } catch (x) { line = null; }
      stats.moves++; stats.events.push(ev.map(function (e) { return e.k; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      saveLive();
      return runMove(m, ev, ln, line).then(function () { return true; });
    }
    async function idle() { while (animN > 0 && H.live()) await animQWait(); if (H.live() && animN === 0 && !fpShow) commit(); }
    function animQWait() { return new Promise(function (res) { var t = setInterval(function () { if (animN === 0 || !H.live()) { clearInterval(t); res(); } }, 25); }); }

    // ---- the moves ----
    function legalHas(s, m) { return E.legal(G, s).some(function (x) { return x.t === m.t && x.i === m.i && x.from === m.from; }); }
    function moveFromData(s, d) {
      if (!d || typeof d !== "object") return null;
      var t = d.t, m = { t: t, s: s };
      if (t === "peek" || t === "swap" || t === "flip") { if (typeof d.i !== "number" || d.i % 1 || d.i < 0 || d.i >= CELLS) return null; m.i = d.i; return m; }
      if (t === "draw") { m.from = d.from === "discard" ? "discard" : "stock"; return m; }
      if (t === "discard" || t === "deal") return m;
      return null;
    }
    function pickCpu(s) {
      var c = colorOf(s), m = null;
      if (H.isPhone(c)) return E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];   // a phone that is away: the plain move
      try { if (GF.Brain && GF.Brain.decide) m = GF.Brain.decide(G, s); } catch (e) { m = null; }
      m = m && m.t ? moveFromData(s, m) : null;
      if (!m || !legalHas(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the deciding runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c), tf = 1; try { if (GF.Brain && GF.Brain.think && !away) tf = GF.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is thinking");
      startDots(s); sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(780 * tf * f()) - dt - Math.round(260 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (select, then confirm, there); the answer is checked against the engine's legal moves */
    async function humanMove(s, c) {
      var ep = epoch, draw = G.ph === "draw"; asq[s]++; stats.asks++;
      H.hint(nm(s) + ": " + (draw ? "draw a card on your phone" : "swap or discard on your phone"));
      sync(); askOpen[c] = draw ? "draw" : "place";
      var r = await H.turn(c, phoneSt(c, draw ? "draw" : "place"), { title: draw ? "Your turn" : "Swap or discard", sub: draw ? "Pick the stock or the discard pile, then press Draw" : "Pick one of your cards to swap, or discard", timeoutMs: g.__golfTO || 0 });
      delete askOpen[c];
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || m.t === "deal" || m.t === "peek" || !legalHas(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    // ---- the peek phase: every seat turns up its own cards at the same time ----
    async function peekSeat(s, tk) {
      var c = colorOf(s), first = true;
      while (H.live() && tk === peekTok && G.ph === "peek" && G.pk[s] > 0) {
        await idle();
        if (!H.live() || tk !== peekTok || G.ph !== "peek" || G.pk[s] <= 0) return;
        var m = null;
        if (H.isHuman(c)) {
          asq[s]++; stats.asks++; askOpen[c] = "peek"; sync();
          var r = await H.turn(c, phoneSt(c, "peek"), { title: "Turn up " + plural(G.pk[s], "card"), sub: "Tap one of your face-down cards, then press Turn up", timeoutMs: g.__golfTO || 0 });
          delete askOpen[c];
          if (!H.live() || tk !== peekTok) return;
          if (r && r.id === "move") {
            var mv = moveFromData(s, r.data);
            if (!mv || mv.t !== "peek" || !legalHas(s, mv)) { stats.rejected++; continue; }
            m = mv; stats.phoneMoves++;
          } else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted (a rejoin, a rig): the seat is a person's again, ask again
          else continue;
        } else {
          // a computer, or a phone that is away: a short random beat, so the seats turn up their cards at different times
          var away = H.isPhone(c);
          await wait((first ? 500 : 350) + Math.random() * (away ? 1800 : 1500)); first = false;
          if (!H.live() || tk !== peekTok || G.ph !== "peek" || G.pk[s] <= 0) return;
          if (H.isHuman(c)) continue;
          m = pickCpu(s); if (!m) return;
          if (away) stats.awayMoves++; else stats.cpuMoves++;
        }
        if (m && !(await applyMove(m))) await wait(100);
      }
    }
    async function peekPhase() {
      var tk = ++peekTok, loops = [], s;
      for (s = 0; s < n; s++) if (G.pk[s] > 0) loops.push(peekSeat(s, tk));
      await Promise.all(loops);
      await idle();
    }
    // ---- between holes: the next dealer presses Deal (phone, or OK on the TV); a computer deals itself after a beat the table can skip ----
    function pressDeal() {
      if (dealPressed || !HOLEOVER || G.ph !== "between" || busy || G.over) return false;
      dealPressed = true; tvDeal = true; stats.keyDeals++;
      if (dealResolve) dealResolve("key");
      var c = colorOf(G.nx); if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } }
      return true;
    }
    function onKey(e) {
      if (!H.live()) return;
      var k = e.key, kc = e.keyCode, ok = k === "Enter" || k === " " || k === "Spacebar" || kc === 13 || kc === 32 || kc === 23;
      if (!ok) return;
      if (dealing && !skipDeal) { skipDeal = true; stats.keySkips++; e.preventDefault(); e.stopPropagation(); return; }
      if (HOLEOVER && !G.over && G.ph === "between" && !busy) {
        if (document.activeElement === $("gfDeal")) return;   // the button takes it (its own click)
        e.preventDefault(); e.stopPropagation(); pressDeal();
      }
    }
    document.addEventListener("keydown", onKey, true);
    $("gfDeal").addEventListener("click", function () { pressDeal(); });
    function waitDeal(ms) {
      return new Promise(function (res) {
        var done = false;
        function fin(v) { if (done) return; done = true; dealResolve = null; res(v); }
        dealResolve = fin; H.sleep(ms / 1.8 * spd()).then(function () { fin("time"); });
      });
    }
    async function dealStep() {
      var s = G.nx, c = colorOf(s), ep = epoch; tvDeal = false; dealPressed = false;
      showDealPrompt(s);
      if (H.isHuman(c)) {
        asq[s]++; stats.asks++; askOpen[c] = "deal"; H.hint(nm(s) + ": press Deal on your phone (or OK on the TV)"); sync();
        var r = await H.turn(c, phoneSt(c, "deal"), { title: "Deal hole " + (G.hole + 1), sub: "Press Deal when everyone is ready", timeoutMs: g.__golfTO || 0 });
        delete askOpen[c];
        if (!H.live()) return { stop: true };
        if (tvDeal) { tvDeal = false; return { t: "deal", s: s }; }
        if (ep !== epoch) return { stale: true };
        if (r && r.id === "move" && r.data && r.data.t === "deal") return { t: "deal", s: s };
        return null;
      }
      H.hint(nm(s) + " deals next: press OK to go on"); sync(); pushNow();
      await waitDeal(n >= 5 ? 7000 : 5600);
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (H.isHuman(c)) return null;
      return { t: "deal", s: s };
    }
    async function loop() {
      while (H.live() && !G.over) {
        syncPlayers(); await idle(); if (!H.live()) return;
        var s = E.turnOf(G), c = s >= 0 ? colorOf(s) : null, ep = epoch, m = null;
        if (s < 0) return;
        if (G.ph === "between") {
          var d = await dealStep();
          if (!H.live() || (d && d.stop)) return;
          if (d && d.stale) continue;
          if (!d) { await wait(100); continue; }
          if (!(await applyMove(d))) { H.toast("That move is not allowed."); await wait(300); }
          continue;
        }
        if (G.ph === "peek") { await peekPhase(); continue; }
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
    H.onView(function () { stats.views++; });   // nothing travels this way in Golf: a phone only answers its ask (a move)
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); names(); if (!busy) commit(); sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      names(); if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } }
      if (!busy) commit(); sync(); pushNow();
    });
    function onResize() { if (!H.live() || busy || dealing || fpShow) return; repaintTable(); if (HOLEOVER && !G.over && G.ph === "between") { /* the panel is kept */ } }
    g.addEventListener("resize", onResize);
    H.onEnd(function () { clearInterval(dotsT); clearTimeout(pushT); clearTimeout(sayT); clearTags(); g.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });

    // the Victory rows: the winner(s), then by total (the lowest total wins)
    H.standings(function () {
      var pl = {}, cnt = {};   // the host numbers its rows 1 to n: a tie is said in words ("tied 2nd")
      if (G.over) E.standings(G).forEach(function (r) { pl[r.s] = r.place; cnt[r.place] = (cnt[r.place] || 0) + 1; });
      return G.players.map(function (p, s) {
        var w = G.over && G.winners.indexOf(s) >= 0, sc = G.tot[s], tie = G.over && pl[s] != null && cnt[pl[s]] > 1 ? " (tied " + pl[s] + (pl[s] % 10 === 1 && pl[s] !== 11 ? "st" : pl[s] % 10 === 2 && pl[s] !== 12 ? "nd" : pl[s] % 10 === 3 && pl[s] !== 13 ? "rd" : "th") + ")" : "";
        return { name: p.name, color: hex(s), v: num(sc) + (sc === 1 || sc === -1 ? " point" : " points") + tie, s: [w ? 1 : 0, -sc], win: w, at: 0, k: s };
      });
    });

    // ---- tests only: set the table (the engine's own _rig keeps its invariants), redraw it, let the turn start from it ----
    stats.rig = function (r) {
      if (busy || fpShow || dealing || G.over || G.ph === "between") return false;
      try { E._rig(G, r); } catch (e) { stats.rigError = String(e); return false; }
      epoch++; DB = PURE.publicOf(G); DT = G.tot.slice(); clearPile(); layout(); buildStock(); buildCells(); renderPile(); renderHold();
      commit(); sync(); pushNow(); Object.keys(askOpen).forEach(function (c) { try { H.interrupt(c); } catch (e) { } }); return true;
    };
    stats.state = function () { return { busy: busy, animN: animN, dealing: dealing, fpShow: fpShow, over: G.over, ph: G.ph, cur: G.cur, nx: G.nx, hole: G.hole, turns: G.turns, ask: Object.keys(askOpen).map(function (c) { return c + ":" + askOpen[c]; }), epoch: epoch, asq: asq.slice(), thinking: thinking, resumed: resumed, scored: scored, pk: G.pk.slice(), need: E.need(G), out: G.out, holeover: !!HOLEOVER }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.pub = function () { return { DB: DB, real: PURE.publicOf(G) }; };
    stats.geo = function () { return GEO ? { cwc: GEO.cwc, cwg: GEO.cwg, pw: GEO.pw, ph: GEO.ph, tpl: GEO.tpl, bad: GEO.bad, W: GEO.W, H: GEO.H, rects: GEO.rects } : null; };

    // ================= the device: scale the Brain's budgets once so Expert / Hard never freeze a slow TV =================
    function calibrate() {
      var Br = GF.Brain; if (!Br || !Br.decide || !Br.setScale) return 1;
      if (!G.players.some(function (p) { return p.skill === "hard" || p.skill === "expert"; }) && cfg.cpu !== "expert") return 1;
      try {
        var G0 = E.newGame(eff({ version: "nine", over: {} }, 3), [{ name: "a", skill: "expert" }, { name: "b", skill: "expert" }, { name: "c", skill: "expert" }], 11), q, mv;
        for (q = 0; q < 12 && G0.ph === "peek"; q++) { mv = E.defaultMove(G0, null, { plain: true }); if (!mv || !E.apply(G0, mv).ok) break; }
        mv = E.defaultMove(G0, null, { plain: true }); if (mv && G0.ph === "draw") E.apply(G0, mv);
        var t0 = now(); Br.decide(G0, E.turnOf(G0)); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var sc = ms <= 400 ? 1 : clamp(400 / ms, .15, 1);   // an expert decision takes 150 to 300 ms on the 4-core laptop; 400 ms is the line
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- the end of the game: the standings (ties share a place), then the host's Victory screen ----
    function showFinal() {
      finalOn = true; var rows = E.standings(G), lst = $("gfFinalL"), html = "", best = {};
      $("gfFinalT").textContent = G.winners.length > 1 ? G.winners.map(nm).join(" and ") + " tie for the win" : nm(G.winner) + " wins the game!";
      $("gfFinalS").textContent = version.name + " · " + plural(G.hs.length, "hole") + " · the lowest total wins";
      rows.forEach(function (r) {
        var lo = Math.min.apply(null, r.hole);
        html += '<li class="gft-fr' + (r.win ? " is-win" : "") + '" style="' + H.seatStyle(hex(r.s)) + '"><span class="k">' + r.place + '</span><span class="n">' + esc(r.name) + '</span><span class="h" aria-label="Score of each hole">' +
          r.hole.map(function (v) { return '<i class="' + (v === lo ? "is-best" : "") + '">' + num(v) + "</i>"; }).join("") + '</span><span class="t">' + num(r.score) + "</span></li>";
      });
      lst.innerHTML = html;
      $("gfFinalF").innerHTML = PURE.factsFor(G).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
      $("gfHole").classList.remove("is-on"); $("gfFinal").classList.add("is-on"); renderSeats(); H.sfx("win");
    }

    // ---- start: the table, who deals, then the moves ----
    buildSeats(); layout();
    if (resumed) { DB = PURE.publicOf(G); } else {
      DB = { g: G.grid.map(function (a) { return a.map(function () { return -1; }); }), pile: [], sn: G.stock.length + n * CELLS + (G.o.start === "turn" ? 1 : 0), cur: -1, hold: null, out: -1, pk: G.pk.map(function () { return 0; }) };
    }
    DT = G.tot.slice(); buildStock(); if (resumed) { buildCells(); renderPile(); renderHold(); G.players.forEach(function (p, s) { renderScoredCols(s); }); } renderRail(); chips(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    repaintTable();
    H.hint(resumed ? "The saved game continues" : "Deciding who deals…");
    stats.scale = calibrate();
    commit(); pushNow();
    if (resumed) {
      fpShow = false; scored = false; commit(); sync(); pushNow();
      if (G.ph === "between") { HOLEOVER = { hole: G.rd ? G.rd.hole : G.hole, why: G.rd ? G.rd.why : "out", out: G.rd ? G.rd.out : -1, scores: G.rd ? G.rd.scores : G.tot.map(function () { return 0; }), raw: G.rd ? G.rd.raw : G.tot.map(function () { return 0; }), tot: G.tot.slice(), winners: G.rd ? G.rd.winners : [] }; if (G.rd) { scored = true; G.players.forEach(function (p, s) { renderScoredCols(s); syncPairs(s, false, groupsOf(s)); }); showHole(HOLEOVER); } renderSeats(); renderRail(); }
      else bannerNB("The saved game continues", "Hole " + G.hole + " of " + HOLES + " · " + nm(E.need(G)[0]) + " is up", dl(2200), "calm", true);
      await wait(900);
      if (!H.live()) return;
    } else {
      var B = BG(), fp = E.firstPlayer(G);
      if (fp.mode === "card" && B && B.firstPlayer) {
        await H.first({ mode: "card", eyebrow: "Who deals?", title: fp.title, players: H.fpPlayers(), rounds: fp.rounds, winner: fp.dealer,
          face: function (v) { return C.faceHTML(v); }, back: C.backHTML(), label: function (v) { return E.cardName(v); }, result: function () { return fp.result; } }, colorOf(fp.first), colorOf(fp.dealer));
        if (!H.live()) return;
      }
      fpShow = false; renderSeats();
      animN++; busy = true;
      try { await dealAnim(PURE.inferStart(G)); } catch (err) { stats.errors++; try { console.error(err); } catch (x) { } }
      animN--; busy = animN > 0;
      if (!H.live()) return;
      commit(); saveLive(); sync(); pushNow();
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots(); await idle();
    try { if (GF.Brain && GF.Brain.finish) GF.Brain.finish(G); } catch (e) { }
    PREV = { sig: sig, dealer: G.dealer };
    commit(); sync(); pushNow(); H.hint("Game over"); showFinal();
    var wn = G.winners.length > 1 ? G.winners.map(nm).join(" & ") : nm(G.winner);
    $("gfStat").textContent = G.winners.length > 1 ? "A tie at the top" : wn + " wins the game!"; H.status(esc($("gfStat").textContent));
    await wait(5400);
    if (!H.live()) return;
    var pairs = 0, best = null; G.players.forEach(function (p) { pairs += p.st.cancels | 0; }); G.hs.forEach(function (h) { h.forEach(function (v) { if (best === null || v < best) best = v; }); });   // brief 104: the solo page's facts
    H.over(wn, [[G.hs.length === 1 ? "hole" : "holes", G.hs.length], ["lowest hole", best === null ? "-" : String(best).replace("-", "\u2212")], [pairs === 1 ? "pair made" : "pairs made", pairs]]);
    var tv = $("gft"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) repaintTable(); }, 60); }   // the host adds New Game under the hint bar
  }

  PG.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true,
    expertSeats: true,   // brief 124: a computer of its own can play at Expert (the host's seat cards)
    saveKit: SAVE   // brief 101: the pure save pieces (the node tests use them; the host ignores this)
  });
})(window);
