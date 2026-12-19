/* TRASH in Party Mode: the TV side (firestick/games/README.md is the guide, section 18 is this game; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../trash/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows), the computers are its brain (../trash/brain.js:
   Easy / Medium / Hard; "Expert" is the same strength as Hard, so no switch is offered) and the cards are the Golf card art (../golf/cards.js on ../crazy8s/cards.js).
   This file drives them on the TV for 2 to 6 seats, a phone or a computer in each:
   - the lobby: the two Versions (Classic Trash: Jacks wild; Kings wild) and every House row of the engine for that Version and player count, each with its one-line description; the
     decks the table really uses; "Continue the saved game" (the TV saves after every move);
   - EVERY CARD EXCEPT A FACE-DOWN CARD IS PUBLIC. A card is public the moment it is drawn (also from the stock), so the card in hand is on the TV for everybody. A face-down card is a card
     BACK everywhere, even to its owner (nobody knows it). So a phone's view (TrashParty.viewFor) is built from E.snapshot(G, seat) only, the TV's from E.snapshot(G, -1); no face-down
     id is ever in a message or in the TV's DOM. With the House rule "turn the layouts up at the end" the face-down cards become public through the engine's reveal event, and only then;
   - the table: a plate per seat with the layout (rows of five, every slot labelled with its rank under the card, the wild cards tagged with the word WILD and a star), the stock, the
     card in hand and the discard pile in the middle, a banner strip; a move is replayed from the engine's EVENTS (TrashParty.stepsFor / applyStep on a public display state) and the
     display is checked against the engine after every move (stats.mismatch must stay 0);
   - phones: tap the stock or the discard pile and the draw is played; a number card goes to its slot, a card that does not fit goes to the discard pile, a wild card with ONE
     face-down slot left goes there: those steps are FORCED and the TV plays them after a short pause (the phone says them in words); only a wild card with a choice asks the phone:
     tap a face-down slot, then the big button "Put the Jack in slot 6".
   TrashParty (window.TrashParty, module.exports) holds the pure helpers the node test checks against the engine: publicOf, pubOfSnap, copyPub, pubDiff, applyStep, stepsFor, inferStart,
   viewFor, lineFor, roundLine, factsFor, standingsFor, slotLabel, slotWords. Test hooks: window.__trp (TV), window.__trph (phone), window.__trTO (ask timeout), window.__trSpeed (a factor
   on every pause and animation: tests only, 1 = the player's Game speed; 0.05 is "nearly instant"), window.__trAudit (an array: when it exists every view pushed to a phone is recorded
   with the hidden facts at that moment, so a test can prove nothing hidden ever left the TV). Never used by players. */
(function (g) {
  "use strict";
  var TR = g.Trash, E = TR && TR.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function sn(id) { return E.shortName(id); }
  function slotLabel(i) { return i === 0 ? "A" : String(i + 1); }
  function slotWords(i) { return "slot " + (i + 1) + (i === 0 ? " (Ace)" : ""); }
  function joinNames(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function wildRanks(o) { return o.wild === "face" ? [11, 12, 13] : o.version === "kings" ? [13] : [11]; }
  function roundsOf(o) { return o.length.charAt(0) === "d" ? +o.length.slice(1) : 0; }
  /* the PUBLIC state of the table (what every seat and the TV may see): every layout with its face-up cards (-1 = face down), the whole discard pile, the stock size, the card in hand
     (public: it is face up the moment it is drawn), who is out */
  function publicOf(G) {
    return { g: G.grid.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: G.discard.slice(), sn: G.stock.length, cur: G.cur,
      hold: G.ph === "place" ? { s: G.cur, from: G.from, card: G.held } : null, out: G.out };
  }
  function pubOfSnap(S) {
    return { g: S.grids.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }), pile: S.discard.slice(), sn: S.stockN, cur: S.cur,
      hold: S.placing ? { s: S.cur, from: S.from, card: S.held } : null, out: S.out };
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
     A DEAL is not replayed here (the TV deals the cards one by one and then takes the engine's state, see dealAnim). Every card of a draw is public (stock or pile). */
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
    return Object.keys(by).sort(function (a, b) { return a - b; }).map(function (k) { return joinNames(by[k].map(nm)) + (by[k].length > 1 ? " have " : " has ") + plural(+k, "card"); }).join(", ") + (mx === 1 ? "" : ", the others " + mx);
  }
  /* the end-of-round words: {t: "Mia wins the round", s: "and plays the next with 6 cards", full: both} (ro = the roundover event or the snapshot's rd) */
  function roundLine(ro, nm, o) {
    var w = ro.win || [], who = joinNames(w.map(nm)), t, s, i, parts = [];
    if (!w.length) return { t: "Nobody finished a layout", s: ro.why === "stock" ? "The stock ran out, so the round is over" : "The round was stopped", full: "Nobody finished a layout" };
    t = who + (w.length > 1 ? " win the round" : " wins the round");
    if (o && o.shrink === "losers") s = "and everyone else plays the next with one card fewer";
    else {
      for (i = 0; i < w.length; i++) parts.push(plural(ro.nsz[w[i]], "card"));
      var same = parts.every(function (p) { return p === parts[0]; });
      s = "and " + (w.length > 1 ? "play" : "plays") + " the next with " + (same ? parts[0] : joinNames(w.map(function (x) { return plural(ro.nsz[x], "card") + " (" + nm(x) + ")"; })));
    }
    return { t: t, s: s, full: t + " " + s };
  }
  /* THE PHONE'S VIEW of the table: a pure function of E.snapshot(G, seat) (S) and a few things the snapshot does not know (X: seat colours, who is a computer or away, the last
     event line, the key of the ask). It has no face-down card (layouts hold -1 for those), no stock order, nothing of the generator: only what S holds. */
  function viewFor(S, X) {
    X = X || {};
    var L = X.deal ? [] : (S.legal || []), lg = { dl: 0, dr: [], pl: [], di: 0 }, rd = null, me = S.me, o = S.o, st = null;
    L.forEach(function (m) {
      if (m.t === "deal") lg.dl = 1; else if (m.t === "draw") lg.dr.push(m.from); else if (m.t === "place") lg.pl.push(m.slot); else if (m.t === "discard") lg.di = 1;
    });
    if (S.rd && (S.ph === "between" || S.over)) rd = { r: S.rd.round, w: S.rd.why, o: S.rd.out, win: S.rd.win.slice(), sz: S.rd.sz.slice(), nsz: S.rd.nsz.slice(), g: S.rd.grids.map(function (a) { return a.map(function (c) { return c.up ? c.card : -1; }); }) };
    if (S.over) st = S.standings.map(function (r) { return { s: r.s, p: r.place, z: r.size, w: r.wins }; });
    return {
      v: 1, me: me, step: S.round + ":" + S.turns + ":" + S.ph + ":" + S.chain + ":" + S.held + ":" + (X.k || ""), ask: X.ask || null, deal: X.deal ? 1 : 0, busy: X.busy ? 1 : 0,
      round: S.round, rounds: roundsOf(o), n: S.n, ph: S.ph, cur: S.cur, need: S.need.slice(), dealer: S.dealer, first: S.firstSeat, nx: S.ph === "between" ? S.nx : -1,
      vid: o.version, ver: X.ver || "", wr: wildRanks(o), wj: o.jokers === "on" ? 1 : 0, take: o.take === "on" ? 1 : 0, lt: o.lastTurn, rev: o.reveal === "on" ? 1 : 0, shr: o.shrink, len: o.length, cols: S.cols,
      sz: S.sz.slice(), g: S.grids.map(function (a) { return a.map(function (x) { return x.up ? x.card : -1; }); }),
      top: S.top, pn: S.discard.length, sn: S.stockN, held: S.placing ? S.held : -1, fr: S.from, chain: S.chain, placing: S.placing ? 1 : 0,
      out: S.out, left: S.left, win: S.win.slice(), xl: S.xl.slice(), lg: lg,
      wins: S.wins.slice(), hist: S.hist.map(function (a) { return a.slice(); }), rd: rd, over: S.over ? 1 : 0, winner: S.winner, winners: S.winners.slice(), why: S.why, st: st,
      pl: S.players.map(function (p, s) { return { n: p.name, h: (X.hex || [])[s] || "#888888", c: (X.cpu || [])[s] ? 1 : 0, a: (X.away || [])[s] ? 1 : 0, u: p.up, d: p.down, w: p.wins }; }),
      ev: X.ev || null, say: X.say || null
    };
  }
  /* the one line a phone and the TV log show for the move that was just played: {t, s, k} */
  function lineFor(ev, nm, o) {
    var dl = null, draw = null, place = null, disc = null, out = null, done = null, ro = null, ov = null, rs = null, rv = null;
    ev.forEach(function (e) {
      if (e.k === "deal") dl = e; else if (e.k === "draw") draw = e; else if (e.k === "place") place = e; else if (e.k === "discard") disc = e; else if (e.k === "out") out = e;
      else if (e.k === "done") done = e; else if (e.k === "roundover") ro = e; else if (e.k === "over") ov = e; else if (e.k === "reshuffle") rs = e; else if (e.k === "reveal") rv = e;
    });
    if (dl) return { t: "Round " + dl.round + ": " + nm(dl.first) + " plays first", s: sizesLine(dl.sz, nm), k: "calm" };
    if (ov) return { t: joinNames(ov.winners.map(nm)) + (ov.winners.length > 1 ? " win the game" : " wins the game"), s: ro ? roundLine(ro, nm, o).full : "", k: "win" };
    if (ro) { var rl = roundLine(ro, nm, o); return { t: rl.t, s: rl.s, k: ro.win.length ? "win" : "calm" }; }
    if (place) {
      var tail = out ? " Every slot is face up: " + nm(out.s) + " is OUT." : done ? " Every slot is face up too." : "";
      return { t: nm(place.s) + " put the " + sn(place.card) + " in " + slotWords(place.slot), s: (place.was === "down" ? "and turned up the " + sn(place.revealed) : "replacing the " + sn(place.revealed) + " (a wild card)") + (disc && disc.end ? "." + tail : ""), k: out ? "bad" : "" };
    }
    if (disc) return { t: nm(disc.s) + " discarded the " + sn(disc.card), s: "It does not fit, so the turn passes", k: "" };
    if (draw) return { t: draw.from === "stock" ? nm(draw.s) + " drew the " + sn(draw.card) + " from the stock" : nm(draw.s) + " took the " + sn(draw.card) + " from the discard pile", s: rs ? "The stock was reshuffled" : "", k: "calm" };
    return null;
  }
  /* the standings (the host's Victory rows): the game winner(s) first, then the smallest layout; places are all different */
  function standingsFor(G) {
    return E.standings(G).map(function (r) {
      return { s: r.s, name: r.name, place: r.place, size: r.size, wins: r.wins, win: !!r.win, text: plural(r.size, "card") + " · " + plural(r.wins, "round") + " won" };
    });
  }
  /* a few facts for the end of the game */
  function factsFor(G) {
    var out = [], s, m;
    out.push(plural(G.hist.length, "round") + " played");
    function most(key, label, unit) {
      var best = 0, who = []; G.players.forEach(function (p, i) { var v = p.st[key]; if (v > best) { best = v; who = [i]; } else if (v === best && v > 0) who.push(i); });
      if (best > 0) out.push(label + ": " + who.map(function (i) { return G.players[i].name; }).join(" & ") + " (" + (unit ? plural(best, unit) : best) + ")");
    }
    most("longest", "Longest turn", "card"); most("wilds", "Most wild cards played", "card"); most("wins", "Most rounds won", "round");
    m = 0; for (s = 0; s < G.n; s++) if (G.players[s].st.fromDiscard > m) m = G.players[s].st.fromDiscard;
    return out.slice(0, 4);
  }
  var PURE = { publicOf: publicOf, pubOfSnap: pubOfSnap, copyPub: copyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, inferStart: inferStart, viewFor: viewFor, lineFor: lineFor,
    roundLine: roundLine, sizesLine: sizesLine, factsFor: factsFor, standingsFor: standingsFor, slotLabel: slotLabel, slotWords: slotWords, wildRanks: wildRanks, roundsOf: roundsOf, plural: plural, joinNames: joinNames,
    VIEWKEYS: ["v", "me", "step", "ask", "deal", "busy", "round", "rounds", "n", "ph", "cur", "need", "dealer", "first", "nx", "vid", "ver", "wr", "wj", "take", "lt", "rev", "shr", "len", "cols", "sz", "g", "top", "pn", "sn", "held", "fr", "chain", "placing", "out", "left", "win", "xl", "lg", "wins", "hist", "rd", "over", "winner", "winners", "why", "st", "pl", "ev", "say"].sort() };
  g.TrashParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames, C = g.Golf && g.Golf.Cards;
  if (!PG || !C || typeof document === "undefined") return;
  var ID = "trash", PREV = null, KEY = "party-trash-live", SAVEV = 1;   // PREV: how the last game here ended (Play again: the first turn passes to the left)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }
  function lsGet(k) { try { var s = g.localStorage && localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { if (!g.localStorage) return; if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function spd() { return g.__trSpeed > 0 ? +g.__trSpeed : 1; }   // tests only: a factor on every pause and animation

  /* ---------- the game's look: an icon and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    trashbin: '<path d="M5 7h14l-1.2 13H6.2zM4 4.5h16v1.8H4zM9 2.5h6v2H9z"/><path d="M9.5 10v7M12 10v7M14.5 10v7" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "trashbin"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["trashbin", "cardfan", "cards"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="trash"]) ---------- */
  var Q = 'html[data-pgame="trash"] ';
  var CSS = [
    'html[data-pgame="trash"], html[data-game="trash"] { --accent: #8581af; --accent-bright: #b6b2d3; --accent-deep: #232235; --accent-ink: #14121d; --accent-text: #a6a2c9; --accent-paper: #494770; --accent-glow: rgba(133, 129, 175, .3); --felt: #0f5132; --felt-deep: #06261a; --felt-lite: #1f7a4d; --tr-gold: #f0d48a; }',
    Q + ".trt{display:grid;grid-template-columns:minmax(0,1fr) 19rem;column-gap:1.25rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".trt.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".trt-table{position:relative;min-width:0;min-height:0;border-radius:1.25rem;overflow:hidden;user-select:none;background:radial-gradient(120% 90% at 50% 45%,#1f7a4d 0%,#0f5132 52%,#06261a 100%);box-shadow:inset 0 0 0 2px rgba(231,202,144,.45),inset 0 0 3rem rgba(0,0,0,.55),0 .75rem 2rem rgba(0,0,0,.5)}",
    Q + ".trt-table::before{content:'';position:absolute;inset:.6rem;border-radius:.9rem;box-shadow:inset 0 0 0 1px rgba(231,202,144,.22);pointer-events:none}",
    Q + ".trt-cards{position:absolute;inset:0;pointer-events:none;z-index:3}",
    Q + ".trt-lbls{position:absolute;inset:0;pointer-events:none;z-index:4}",
    Q + ".trt-slot{position:absolute;z-index:1;box-sizing:border-box;border:2px dashed rgba(231,202,144,.32);border-radius:.55rem;pointer-events:none}",
    Q + ".trt-seat{position:absolute;z-index:2;display:flex;flex-direction:column;box-sizing:border-box;border-radius:var(--r-md);background:rgba(3,22,13,.8);box-shadow:inset 0 0 0 1px rgba(231,202,144,.22),inset 0 3px 0 var(--seat)}",
    Q + ".trt-seat.is-turn{background:linear-gradient(180deg,var(--seat-tint),rgba(3,22,13,.88) 130%);box-shadow:inset 0 0 0 2px var(--seat-ring),inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(240,212,138,.3)}",
    Q + ".trt-seat.is-out{box-shadow:inset 0 0 0 2.5px #ffd166,inset 0 3px 0 var(--seat),0 0 1.3rem .2rem rgba(255,209,102,.5)}",
    Q + ".trt-seat.is-win{box-shadow:inset 0 0 0 2.5px var(--gold-200),inset 0 3px 0 var(--seat),0 0 1.4rem .2rem rgba(231,202,144,.55)}",
    Q + ".trt-seat.is-first .trt-hd .bg-token{box-shadow:0 0 0 3px var(--gold-200),0 0 0 5px rgba(3,22,13,.9)}",
    Q + ".trt-hd{flex:none;display:flex;align-items:center;gap:.3rem;padding:0 .4rem 0 .3rem;min-width:0}",
    Q + ".trt-hd .bg-token{flex:none;width:1.45rem;height:1.45rem;font-size:var(--fs-micro)}",
    Q + ".trt-seat.is-turn .trt-hd::before{content:'';flex:none;width:0;height:0;border-left:.65rem solid var(--gold-200);border-top:.42rem solid transparent;border-bottom:.42rem solid transparent}",
    Q + ".trt-name{flex:1;min-width:0;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".trt-cpu{display:inline-grid;place-items:center;flex:none;width:1rem;height:1rem;color:var(--text-2)}",
    Q + ".trt-cpu .bg-ico{width:1rem;height:1rem}",
    Q + ".trt-cpu:empty{display:none}",
    Q + ".trt-won{flex:none;padding:0 .35rem;border-radius:var(--r-pill);background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px var(--tr-gold);font:var(--fw-ui-strong) var(--fs-micro)/1.35 var(--font-ui);color:var(--tr-gold);white-space:nowrap}",
    Q + ".trt-won:empty{display:none}",
    Q + ".trt-gd{flex:1;min-height:0}",
    Q + ".trt-ft{flex:none;display:flex;align-items:center;justify-content:space-between;gap:.4rem;min-width:0;overflow:hidden;padding:0 .45rem}",
    Q + ".trt-left{flex:none;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;font-variant-numeric:tabular-nums}",
    Q + ".trt-sub{min-width:0;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right}",
    Q + ".trt-sub:empty{display:none}",
    Q + ".trt-seat.is-out .trt-sub{color:#ffd166;font-weight:var(--fw-ui-strong)}",
    Q + ".trt-sl{position:absolute;z-index:4;box-sizing:border-box;text-align:center;font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);font-style:normal;color:var(--gold-100);white-space:nowrap;overflow:hidden;pointer-events:none}",
    Q + ".trt-sl.is-up{color:rgba(246,233,207,.62)}",
    /* a WILD card: a gold ring on the card, a gold ribbon with the word WILD across it and a star in the corner (words and shapes, never colour alone) */
    Q + ".gfcard.is-wild .gfc-in > .gfc{box-shadow:0 0 0 3px var(--tr-gold),0 0 .9rem .1rem rgba(255,230,150,.85),0 2px 5px #0009}",
    Q + ".trt-wild{position:absolute;left:0;right:0;top:calc(var(--cw) * .5);height:calc(max(var(--fs-micro),var(--cw) * .27) * 1.22);display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#ffeaa8,#e2aa38);box-shadow:0 0 0 1px #8a6a1f;color:#2d1d03;font:800 max(var(--fs-micro),calc(var(--cw) * .27))/1 var(--font-ui);letter-spacing:0;pointer-events:none;z-index:3}",
    Q + ".trt-star{position:absolute;right:calc(var(--cw) * .06);top:calc(var(--cw) * .06);width:calc(var(--cw) * .3);height:calc(var(--cw) * .3);background:#e2aa38;box-shadow:0 0 0 1px #8a6a1f;clip-path:polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);pointer-events:none;z-index:3}",
    Q + ".trt-lbl{position:absolute;z-index:2;transform:translateX(-50%);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--gold-100);white-space:nowrap;pointer-events:none;max-width:12rem;overflow:hidden;text-overflow:ellipsis}",
    Q + ".trt-stock-n{position:absolute;z-index:30;transform:translate(-50%,-50%);min-width:2rem;padding:.05rem .55rem;border-radius:var(--r-pill);text-align:center;background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px var(--tr-gold);font:400 var(--fs-xl)/1.15 var(--font-display);font-variant-numeric:tabular-nums;color:var(--tr-gold);pointer-events:none}",
    Q + ".trt-banner{position:absolute;z-index:6;display:grid;justify-items:center;gap:.05rem;width:max-content;max-width:92%;padding:.2rem 1rem .25rem;transform:translate(-50%,-50%);border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(12,64,40,.97),rgba(3,22,13,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .8rem 2rem rgba(0,0,0,.6);opacity:0;visibility:hidden;pointer-events:none}",
    Q + ".trt-banner.is-on{opacity:1;visibility:visible}",
    Q + ".trt-banner b{display:flex;align-items:center;justify-content:center;gap:.35em;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:400 min(var(--fs-2xl),max(1.1rem,calc(var(--bw,16rem) / 13)))/1.05 var(--font-display);color:#ffe6a8;letter-spacing:.01em}",
    Q + ".trt-banner b .gfc-ipip{width:.95em;height:.95em;margin:0}",
    Q + ".trt-banner span{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:#f6e9cf}",
    Q + ".trt-banner span:empty{display:none}",
    Q + ".trt-banner.is-calm{background:linear-gradient(180deg,rgba(10,40,26,.96),rgba(4,18,11,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .6rem 1.4rem rgba(0,0,0,.5)}",
    Q + ".trt-banner.is-calm b{font-size:var(--fs-lg);color:var(--gold-100)}",
    Q + ".trt-banner.is-bad{background:linear-gradient(180deg,rgba(84,18,20,.97),rgba(30,6,8,.97));box-shadow:inset 0 0 0 1.5px #ff8a78,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".trt-flash{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;background:radial-gradient(60% 55% at 50% 50%,rgba(255,236,170,.4),rgba(60,200,120,.16) 45%,rgba(10,60,30,0) 75%)}",
    /* the round-over panel in the middle of the table: who won, who plays first, and the Deal button */
    Q + ".trt-round{position:absolute;z-index:7;display:none;align-items:center;justify-content:center;gap:1rem;box-sizing:border-box;padding:.5rem 1rem;border-radius:1rem;text-align:left;background:linear-gradient(180deg,#042214,#020e09);box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.65)}",
    Q + ".trt-round.is-on{display:flex}",
    Q + ".trt-rt{min-width:0;display:grid;gap:.2rem}",
    Q + ".trt-round b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-xl)/1.1 var(--font-display);color:#ffe6a8}",
    Q + ".trt-round span{display:block;max-width:100%;font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-1)}",
    Q + ".trt-round span:empty{display:none}",
    Q + ".trt-deal{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:2.8rem;padding:0 1.4rem;border:0;border-radius:var(--r-md);background:var(--gold-200);color:#1c1407;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui);cursor:pointer}",
    Q + ".trt-deal:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
    Q + ".trt-deal[hidden]{display:none}",
    /* the end of the game */
    Q + ".trt-final{position:absolute;inset:.6rem;z-index:9;display:none;flex-direction:column;gap:.45rem;padding:.7rem .9rem .8rem;border-radius:1rem;background:linear-gradient(180deg,#042214,#020e09);box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.65)}",
    Q + ".trt-final.is-on{display:flex}",
    Q + ".trt-fh{flex:none;display:flex;align-items:baseline;justify-content:space-between;gap:1rem}",
    Q + ".trt-fh b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-2xl)/1.1 var(--font-display);color:#ffe6a8}",
    Q + ".trt-fh span{flex:none;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    Q + ".trt-fl{flex:1;min-height:0;display:grid;align-content:start;gap:.3rem;margin:0;padding:0;list-style:none}",
    Q + ".trt-fr{display:grid;grid-template-columns:2rem 9rem minmax(0,1fr) auto;align-items:center;column-gap:.6rem;min-height:2.4rem;padding:0 .6rem 0 .4rem;border-radius:.6rem;background:rgba(255,255,255,.05);box-shadow:inset 3px 0 0 var(--seat)}",
    Q + ".trt-fr.is-win{background:rgba(240,212,138,.14);box-shadow:inset 3px 0 0 var(--seat),inset 0 0 0 1.5px var(--gold-200)}",
    Q + ".trt-fr .k{font:400 var(--fs-lg)/1 var(--font-display);color:var(--gold-100);text-align:center}",
    Q + ".trt-fr .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-micro)/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".trt-fr .h{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".trt-fr .t{font:700 var(--fs-md)/1 var(--font-ui);color:var(--tr-gold);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".trt-ff{flex:none;display:grid;gap:.15rem;margin:0;padding:.35rem .6rem;list-style:none;border-radius:.6rem;background:rgba(255,255,255,.04);font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".trt-ff:empty{display:none}",
    /* the side column */
    Q + ".trt-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".trt-meta{display:flex;flex-wrap:wrap;gap:.45rem .5rem}",
    Q + ".trt-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .8rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".trt-chip--v{color:var(--gold-100)}",
    Q + ".trt-chip--out{box-shadow:inset 0 0 0 2px #ffd166;color:#ffd166}",
    Q + ".trt-chip:empty{display:none}",
    Q + ".trt-rail{list-style:none;margin:0;padding:.5rem;display:grid;gap:.2rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);min-height:0}",
    Q + ".trt-rail li{position:relative;display:grid;grid-template-columns:1.7rem auto minmax(0,1fr) auto;align-items:center;gap:.45rem;height:var(--rh,2.5rem);box-sizing:border-box;overflow:hidden;padding:0 .5rem 0 .25rem;border-radius:.6rem;background:var(--ink-3)}",
    Q + ".trt-rail li.is-turn{box-shadow:inset 0 0 0 2px var(--seat)}",
    Q + ".trt-rk{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".trt-rail .bg-token{width:calc(var(--rh,2.5rem) * .66);height:calc(var(--rh,2.5rem) * .66);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui)}",
    Q + ".trt-rw{display:grid;min-width:0}",
    Q + ".trt-rnm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-micro)/1.05 var(--font-ui);color:var(--text-1)}",
    Q + ".trt-rnm .bg-ico{width:.9em;height:.9em;margin-left:.3rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".trt-rsb{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui) var(--fs-micro)/1.05 var(--font-ui);color:var(--text-2)}",
    Q + ".trt-rsb:empty{display:none}",
    Q + ".trt-rv{display:grid;justify-items:end;font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--tr-gold);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".trt-rv small{font:var(--fw-ui) var(--fs-micro)/1 var(--font-ui);color:var(--text-2)}",
    Q + ".trt-rv small:empty{display:none}",
    Q + ".trt-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".trt-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".trt-log li:last-child{color:var(--text-1)}",
    Q + ".trt-log:empty{display:none}",
    Q + ".trt-log .gfc-ipip,.trt-stat .gfc-ipip,.trt-sub .gfc-ipip,.trt-left .gfc-ipip{width:1em;height:1em;vertical-align:-.12em}",
    /* the card back: plain (the golf-flag emblem of the shared card art is not part of Trash) */
    Q + ".c8-em,.gfc-em{display:none}",
    /* the lobby extras */
    Q + ".trp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".trp-sec .bg-row__desc,.trp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".trp-warn{margin:.5rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--gold-100)}",
    Q + ".bg-fp__face{--cw:4.4rem}",
    Q + ".bg-fp__face .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}",
    Q + ".bg-fp__back .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;--cw:4.4rem}",
    'html[data-pgame="trash"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".trt *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("trt-css")) return; var st = document.createElement("style"); st.id = "trt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, resume} ---------- */
  function defaults() { return { version: "classic", over: {}, resume: false }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    return d;
  }
  /* the options the table is played with: the engine's normalize() (locked Version options, the decks this many players need) */
  function eff(c, n) { return E.normalize(E.versionOpts(c.version, c.over || {}), n || 2); }
  function versionOf(id) { for (var i = 0; i < E.VERSIONS.length; i++) if (E.VERSIONS[i].id === id) return E.VERSIONS[i]; return E.VERSIONS[0]; }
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
  function seatCount(api) { return clamp(api.players(), 2, 6); }
  /* the saved game (the TV saves after every move; the lobby offers it again when the table has the same number of seats) */
  function savedGame() {
    var s = lsGet(KEY);
    if (!s || s.v !== SAVEV || !s.G || s.G.id !== "trash" || s.G.over || !Array.isArray(s.G.players)) return null;
    try { if (E.check(s.G).length) return null; } catch (e) { return null; }
    return s;
  }
  function ago(t) { var m = Math.round((Date.now() - (+t || 0)) / 60000); return m < 1 ? "just now" : m < 60 ? plural(m, "minute") + " ago" : m < 1440 ? plural(Math.round(m / 60), "hour") + " ago" : plural(Math.round(m / 1440), "day") + " ago"; }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = seatCount(api), o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^trp/.test(af.id) ? af.id : null;
    var sv = savedGame(), svOk = !!sv && sv.G.n === n; if (!svOk) cfg.resume = false;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) {
      var dk = E.deckCount(o, n), pd = o.jokers !== "off" ? 54 : 52;
      vd.insertAdjacentHTML("beforeend", " <b>" + n + " at the table:</b> " + esc(E.describe(o, n) + ". Everyone starts with " + plural(E.FULL, "card") + " from " + plural(dk, "deck") + " (" + (dk * pd) + " cards): " + n + " players need " + plural(dk, "deck") + ". Easy takes the pile without looking. Medium takes a card only when it fits. Hard counts every card and puts its wild card on the slot it is least likely to fill (there is no stronger computer).") +
        " Nobody ever knows a face-down card, not even its owner. A card you draw is face up for everybody. A number card goes to its slot, a card that does not fit goes on the discard pile, and the TV plays those steps for you; only a wild card with a choice asks your phone.");
    }
    // Continue the saved game
    if (sv) {
      var names = sv.G.players.map(function (p) { return p.name; }).join(", "), small = Math.min.apply(null, sv.G.sz);
      el.insertAdjacentHTML("afterbegin", '<section class="ps-sec trp-res"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Saved game</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--official">saved</span>' +
        (svOk ? '<button type="button" class="bg-row aibtn' + (cfg.resume ? " on" : "") + '" role="switch" aria-checked="' + !!cfg.resume + '" id="trpResume"><span class="bg-row__main"><span class="bg-row__title">Continue the saved game</span>' : '<div class="bg-row"><span class="bg-row__main"><span class="bg-row__title">A saved game waits for ' + sv.G.n + ' players</span>') +
        '<span class="bg-row__desc">' + esc(versionOf(sv.G.o.version).name + " · round " + sv.G.round + " · " + names + " · smallest layout " + plural(small, "card") + " · saved " + ago(sv.t)) + '</span></span>' +
        (svOk ? '<span class="bg-sr">: ' + (cfg.resume ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button>' : "</div>") + '</div></div>' +
        (svOk && cfg.resume ? '<p class="ps-vdesc">The saved game keeps its own Version, rules, layouts and every card where it lies. The phones take its seats in order (join in the same order as before); a seat with no phone is played by a computer.</p>' : "") +
        (!svOk ? '<p class="trp-warn">This table has ' + n + ' seats now. Seat ' + sv.G.n + ' players to continue it.</p>' : "") + '</section>');
    }
    if (api.paintIcons) api.paintIcons(el);
    var rb = el.querySelector("#trpResume"); if (rb) rb.onclick = function () { cfg.resume = !cfg.resume; api.redraw(); };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the player count changes in the host's own rows: redraw this box (the decks, the saved game's seat count)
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
    if (c.resume && savedGame()) return "Continue the saved game";
    var v = versionOf(c.version), k = 0; try { k = Object.keys(c.over || {}).length; } catch (e) { }
    return v.name + (k ? " · custom rules" : "");
  }

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false, COLS = E.COLS, ROWS = 2;
    if (n < 2 || n > 6) throw new Error("Trash needs 2 to 6 seats");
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
    var stats = g.__trp = { moves: 0, draws: 0, fromStock: 0, fromDiscard: 0, places: 0, wilds: 0, discards: 0, outs: 0, rounds: 0, deals: 0, reshuffles: 0, forced: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0,
      leaves: 0, reconnects: 0, pushes: 0, asks: 0, rejected: 0, mismatch: 0, mismatchLog: [], saves: 0, events: [], scale: 1, finished: false, resumed: false, keyDeals: 0, keySkips: 0, errors: 0, E: E, PURE: PURE };

    // ---- the players: seat 0 = bottom right, then clockwise (phones keep their names; computers get random names from the host) ----
    function cpuSkill() { var k = H.skill(); return k === "easy" ? "easy" : k === "hard" ? "hard" : "medium"; }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: H.isPhone(c) ? null : cpuSkill(), color: c }; }
    var players = SEATS.map(function (x, i) { return playerRec(i); });
    // a phone that went away plays through the plain move: keep the engine's seat records in step with the host
    function syncPlayers() { if (!G) return; G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|");
    if (cfg.resume) {
      var sv = savedGame();
      if (sv && sv.G.n === n) { G = JSON.parse(JSON.stringify(sv.G)); resumed = true; stats.resumed = true; }
    }
    if (!G) G = E.newGame(eff(cfg, n), players, null, PREV && PREV.sig === sig ? { first: PREV.first } : null);
    else G.players.forEach(function (p, s) { var r = players[s]; p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; });
    stats.G = G;
    var O = G.o, version = versionOf(O.version);

    // ---- the TV screen ----
    H.frame('<div class="trt" id="trt"><div class="trt-table bg-frame" id="trTable" data-stage-solid data-toast-avoid role="img" aria-label="The Trash table">' +
      '<div id="trSlots"></div><div id="trSeats"></div><div class="trt-cards" id="trCards"></div><div class="trt-lbls" id="trLbls"></div><span class="trt-lbl" id="trLblS">Stock</span><span class="trt-lbl" id="trLblH"></span><span class="trt-lbl" id="trLblD">Discard</span>' +
      '<div class="trt-flash" id="trFlash"></div><div class="trt-banner" id="trBanner" aria-live="polite"><b id="trBannerT"></b><span id="trBannerS"></span></div>' +
      '<div class="trt-round" id="trRound" role="group" aria-label="Round over"><div class="trt-rt"><b id="trRoundT"></b><span id="trRoundS"></span><span id="trRoundN"></span></div><button type="button" class="trt-deal" id="trDeal" hidden></button></div>' +
      '<div class="trt-final" id="trFinal" role="group" aria-label="Game over: the standings"><div class="trt-fh"><b id="trFinalT"></b><span id="trFinalS"></span></div><ol class="trt-fl" id="trFinalL"></ol><ul class="trt-ff" id="trFinalF"></ul></div></div>' +
      '<aside class="trt-side" aria-label="The score"><div class="trt-meta"><span class="trt-chip trt-chip--v" id="trVer"></span><span class="trt-chip" id="trRoundChip"></span><span class="trt-chip" id="trDecks"></span><span class="trt-chip trt-chip--out" id="trOutChip"></span></div>' +
      '<ol class="trt-rail" id="trRail" aria-label="Layouts"></ol><p class="trt-stat" id="trStat" role="status"></p><ol class="trt-log" id="trLog" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, GEO = null, seatEls = [], railEls = [], cellEls = [], lblEls = [], pile = [], stockEl = null, stockUnder = [], stockNEl = null, holdEl = null, zTop = 40, bannerTok = 0;
    var DB = PURE.publicOf(G), DW = G.wins.slice(), snaps = [], snapAud = null, HOLEOVER = null;
    var busy = false, dealing = false, finished = false, epoch = 0, asq = [], evn = 0, evLine = null, say = null, thinking = -1, dots = 0, dotsT = 0, pushT = 0, askOpen = {}, tags = {}, tagT = {}, fpShow = !resumed, logShown = [];
    var dealResolve = null, dealPressed = false, tvDeal = false, skipDeal = false, finalOn = false, sayT = 0, animN = 0, chainN = 0;
    var i0; for (i0 = 0; i0 < n; i0++) asq.push(0);
    $("trVer").textContent = version.name;
    $("trDecks").textContent = plural(G.nd, "deck");
    H.music("rummy500");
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
    /* change the size of a card element without moving it on the screen (a flight between the middle and a layout changes the card's size) */
    function retarget(el, cwTo) {
      var cw0 = el._cw || cwTo; if (Math.abs(cw0 - cwTo) < .5) return;
      var p = el._p || ZERO, k0 = p.k == null ? 1 : p.k, cx = p.x + cw0 / 2, cy = p.y + cw0 * .71;
      setCw(el, cwTo); place(el, { x: cx - cwTo / 2, y: cy - cwTo * .71, r: p.r || 0, k: k0 * cw0 / cwTo });
    }
    /* a card's face is its art plus, for a wild card, the gold ring, the ribbon with the word WILD and a star: they live INSIDE the face, so they turn with it */
    function tagWild(el, id) {
      var w = id != null && id >= 0 && E.isWild(O, id), fc = el.querySelector(".gfc-face");
      el.classList.toggle("is-wild", !!w);
      if (fc) { var has = fc.querySelector(".trt-wild"); if (w && !has) fc.insertAdjacentHTML("beforeend", '<span class="trt-wild">WILD</span><i class="trt-star" aria-hidden="true"></i>'); else if (!w && has) { has.remove(); var st2 = fc.querySelector(".trt-star"); if (st2) st2.remove(); } }
      el.setAttribute("aria-label", id != null && id >= 0 ? E.cardName(id) + (w ? ", wild" : "") : "a face-down card");
    }
    function flipUp(el, id, ms, delay) {
      if (!el) return Promise.resolve();
      if (id != null && id >= 0) { C.setFace(el, id); tagWild(el, id); }
      var was = el.classList.contains("is-up"); el.classList.add("is-up");
      if (was || calm() || !el.animate || !ms) return Promise.resolve();
      try { return el.firstElementChild.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }], { duration: ms, delay: delay || 0, fill: "backwards", easing: "cubic-bezier(.3,.6,.25,1)" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function newCard(id, up, pose, cw) { var el = C.tableCard(id, up, true); if (id != null) tagWild(el, id); else el.removeAttribute("aria-label"); setCw(el, cw || (GEO ? GEO.cwc : 60)); el.style.zIndex = ++zTop; $("trCards").appendChild(el); place(el, pose); return el; }

    // ---- the table geometry ----
    /* seat plates: a header (token, name, rounds won), the layout (two rows of five, each card with its slot rank under it), a footer (cards left, status). Plates sit in a row along the bottom,
       one along the top and one or two columns down the sides; every way to split the seats is tried, the biggest layout cards that leave room for the middle win. Seat 0 is the right end
       of the bottom row, then the seats run clockwise: along the bottom to the left, up the left side, along the top to the right, down the right side. */
    var CWG = [4.6, 4.2, 3.85, 3.5, 3.2, 2.95, 2.7, 2.5, 2.3, 2.1, 1.95];   // layout card widths, in rem
    function plateDims(cwgRem, rem) {
      var cwg = Math.round(cwgRem * rem), gap = Math.max(3, Math.round(cwg * .07)), pad = Math.max(3, Math.round(cwg * .07)), hd = Math.round(rem * 1.75), ft = Math.round(rem * 1.5), lbl = Math.round(rem * 1.1);
      var gw = COLS * cwg + (COLS - 1) * gap, chg = Math.round(cwg * 1.42), rowh = chg + lbl, gh = ROWS * rowh + (ROWS - 1) * gap;
      return { cwg: cwg, gap: gap, pad: pad, gw: gw, gh: gh, chg: chg, lbl: lbl, rowh: rowh, hd: hd, ft: ft, pw: Math.max(gw + 2 * pad + 2, Math.round(rem * 10.2)), ph: hd + gh + ft + 2 * pad };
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
      var W2 = region.x1 - region.x0, H2 = region.y1 - region.y0, lblH = Math.round(rem * 1.2), banH = Math.round(rem * 2.7), hi = Math.floor(rem * 5.6), lo = Math.floor(rem * 2.9);
      var c = Math.min(hi, Math.floor((H2 - lblH - banH - rem * .3) / 1.42), Math.floor(W2 / 3.9));
      if (c < lo) return null;
      return { cwc: c, lblH: lblH, banH: banH };
    }
    function layout() {
      var t = $("trTable"), Wd = t.clientWidth, Ht = t.clientHeight;
      if (!G || !Wd || !Ht) return false;
      var rem = remPx(), best = null, k, b, l, tt, r, d, tp = Math.round(rem * .4);
      for (k = 0; k < CWG.length && !best; k++) {
        d = plateDims(CWG[k], rem); var cand = null;
        for (b = 0; b <= 4; b++) for (tt = 0; tt <= 4; tt++) for (l = 0; l <= 2; l++) for (r = 0; r <= 2; r++) {
          if (b + l + tt + r !== n) continue;
          var ar = arrange(b, l, tt, r, d, Wd, Ht, tp); if (!ar) continue;
          var cf = centreFit(ar.region, rem); if (!cf) continue;
          if (cf.cwc < Math.min(d.cwg * .9, rem * 3.6)) continue;
          var score = cf.cwc * 10 - (l + r) * 2 - Math.abs(b - tt);
          if (!cand || score > cand.score) cand = { score: score, ar: ar, cf: cf, tpl: [b, l, tt, r] };
        }
        if (cand) best = { d: d, cand: cand };
      }
      if (!best) {   // nothing fits at any size: the smallest plates in two rows (never happens at 1920 x 1080 with 6 seats)
        d = plateDims(CWG[CWG.length - 1], rem); var bb = Math.ceil(n / 2), ar2 = arrange(bb, 0, n - bb, 0, d, Wd, Ht, tp), cf2;
        if (!ar2) { var rr = []; for (k = 0; k < n; k++) rr.push({ x: Math.round((Wd - d.pw) * (k % 3) / 2), y: k < 3 ? Ht - d.ph : 0, w: d.pw, h: d.ph }); ar2 = { rects: rr, region: { x0: tp, x1: Wd - tp, y0: d.ph, y1: Ht - d.ph } }; }
        cf2 = centreFit(ar2.region, rem) || { cwc: Math.floor(rem * 2.6), lblH: Math.round(rem * 1.2), banH: Math.round(rem * 2.7) };
        best = { d: d, cand: { ar: ar2, cf: cf2, tpl: [bb, 0, n - bb, 0], bad: true } };
      }
      d = best.d; var ar3 = best.cand.ar, cf3 = best.cand.cf, rg = ar3.region, cwc = cf3.cwc, chc = Math.round(cwc * 1.42), gapc = Math.round(cwc * .42);
      var total = cf3.lblH + chc + cf3.banH + Math.round(rem * .3), y0 = Math.round(rg.y0 + (rg.y1 - rg.y0 - total) / 2), cx = Math.round((rg.x0 + rg.x1) / 2), pitch = Math.max(cwc + gapc, Math.min(Math.round(rem * 9.4), Math.floor((rg.x1 - rg.x0 - cwc) / 2) - Math.round(rem * .3))), x0 = Math.round(cx - (cwc + 2 * pitch) / 2);
      GEO = { W: Wd, H: Ht, rem: rem, d: d, cwg: d.cwg, gap: d.gap, pad: d.pad, hd: d.hd, ft: d.ft, pw: d.pw, ph: d.ph, rects: ar3.rects, region: rg, tpl: best.cand.tpl, bad: !!best.cand.bad, cwc: cwc, chc: chc, gapc: gapc, cx: cx, lblY: y0, cardTop: y0 + cf3.lblH,
        banY: y0 + cf3.lblH + chc + Math.round(rem * .3) + Math.round(cf3.banH / 2), banH: cf3.banH,
        pStock: { x: x0, y: y0 + cf3.lblH, r: 0, k: 1 }, pHold: { x: x0 + pitch, y: y0 + cf3.lblH, r: 0, k: 1 }, pDisc: { x: x0 + 2 * pitch, y: y0 + cf3.lblH, r: 0, k: 1 } };
      seatEls.forEach(function (el, s) {
        var rc = GEO.rects[s]; el.style.left = rc.x + "px"; el.style.top = rc.y + "px"; el.style.width = rc.w + "px"; el.style.height = rc.h + "px";
        el.querySelector(".trt-hd").style.height = d.hd + "px"; el.querySelector(".trt-ft").style.height = d.ft + "px";
      });
      $("trCards").style.setProperty("--cw", cwc + "px");
      var ls = $("trLblS"), lh = $("trLblH"), ld = $("trLblD"), bn = $("trBanner"), sl = $("trSlots");
      ls.style.left = Math.round(GEO.pStock.x + cwc / 2) + "px"; ls.style.top = Math.round(GEO.lblY) + "px";
      lh.style.left = Math.round(GEO.pHold.x + cwc / 2) + "px"; lh.style.top = Math.round(GEO.lblY) + "px";
      ld.style.left = Math.round(GEO.pDisc.x + cwc / 2) + "px"; ld.style.top = Math.round(GEO.lblY) + "px";
      sl.innerHTML = [GEO.pStock, GEO.pHold, GEO.pDisc].map(function (p) { return '<span class="trt-slot" style="left:' + Math.round(p.x) + "px;top:" + Math.round(p.y) + "px;width:" + cwc + "px;height:" + chc + 'px"></span>'; }).join("");
      var bwid = Math.round(Math.max(rem * 9, Math.min(rg.x1 - rg.x0 - rem, rem * 26)));
      bn.style.left = cx + "px"; bn.style.top = Math.round(GEO.banY) + "px"; bn.style.maxWidth = bwid + "px"; bn.style.setProperty("--bw", bwid + "px");
      var hp = $("trRound"), hw = Math.round(Math.min(rg.x1 - rg.x0, rem * 34)), hh = Math.round(Math.min(rg.y1 - rg.y0, rem * 8));
      hp.style.left = Math.round(cx - hw / 2) + "px"; hp.style.top = Math.round(rg.y0 + (rg.y1 - rg.y0 - hh) / 2) + "px"; hp.style.width = hw + "px"; hp.style.height = hh + "px";
      sizeRail();
      return true;
    }
    function cellPose(s, i) {
      var rc = GEO.rects[s], col = i % COLS, row = (i / COLS) | 0, d = GEO.d;
      return { x: rc.x + Math.round((rc.w - d.gw) / 2) + col * (d.cwg + d.gap), y: rc.y + d.hd + d.pad + row * (d.rowh + d.gap), r: 0, k: 1 };
    }
    function topPose(depth) { var u = UNDER[depth || 0] || UNDER[2], p = GEO ? GEO.pDisc : ZERO, c = GEO ? GEO.cwc : 0; return { x: p.x + u.dx * c, y: p.y + u.dy * c, r: u.r, k: 1 }; }
    function sizeRail() {
      /* the rail's rows share what the chips, the status line and the log leave of the side column (6 players still fit) */
      var rail = $("trRail"); if (!rail || !rail.parentNode) return; var rem = remPx(), side = rail.parentNode, A = side.getBoundingClientRect(), others = 0, k = 0;
      [].forEach.call(side.children, function (ch) { k++; if (ch !== rail) others += ch.getBoundingClientRect().height; });
      var room = (A.height - others - (k - 1) * rem * .75 - rem * 1.1 - (n - 1) * rem * .2) / n, v = Math.floor(clamp(room, rem * 2.1, rem * 3.4)) + "px";
      if (rail.style.getPropertyValue("--rh") !== v) rail.style.setProperty("--rh", v);
    }

    // ---- the seat plates ----
    function tok(s) { return esc((G.players[s].name.trim().charAt(0) || "?").toUpperCase()); }
    function buildSeats() {
      var box = $("trSeats"); box.innerHTML = ""; seatEls = [];
      G.players.forEach(function (p, s) {
        var el = document.createElement("div"); el.className = "trt-seat"; el.setAttribute("data-s", s); el.setAttribute("style", H.seatStyle(hex(s)));
        el.innerHTML = '<div class="trt-hd"><span class="bg-token" aria-hidden="true"></span><span class="trt-name"></span><span class="trt-cpu"></span><b class="trt-won"></b></div><div class="trt-gd"></div><div class="trt-ft"><span class="trt-left"></span><span class="trt-sub"></span></div>';
        box.appendChild(el); seatEls.push(el);
      });
      var rail = $("trRail"); rail.innerHTML = ""; railEls = [];
      G.players.forEach(function (p, s) {
        var li = document.createElement("li"); li.setAttribute("data-s", s); li.setAttribute("style", H.seatStyle(hex(s)));
        li.innerHTML = '<span class="trt-rk"></span><span class="bg-token" aria-hidden="true"></span><span class="trt-rw"><span class="trt-rnm"></span><span class="trt-rsb"></span></span><span class="trt-rv"></span>';
        rail.appendChild(li); railEls.push(li);
      });
      names();
    }
    function names() {
      var B = BG();
      G.players.forEach(function (p, s) {
        var el = seatEls[s], li = railEls[s], c = colorOf(s), cpu = !H.isPhone(c);
        if (el) { el.querySelectorAll(".bg-token").forEach(function (t) { t.innerHTML = tok(s); }); el.querySelector(".trt-name").textContent = p.name; el.querySelector(".trt-cpu").innerHTML = cpu && B && B.icon ? B.icon("cpu") : ""; }
        if (li) { li.querySelector(".bg-token").innerHTML = tok(s); li.querySelector(".trt-rnm").innerHTML = esc(p.name) + (cpu && B && B.icon ? B.icon("cpu") : ""); }
      });
    }
    /* the layout size of seat s as the table shows it: the displayed grid; between rounds and while dealing, the size of the round to come */
    function szOf(s) { return (dealing || HOLEOVER || fpShow) ? G.sz[s] : (DB.g[s] ? DB.g[s].length : G.sz[s]); }
    function downOf(s) { var k = 0; (DB.g[s] || []).forEach(function (x) { if (x < 0) k++; }); return k; }
    /* who the table is waiting for: the next first player between rounds, else the seat to move */
    function needSeats() {
      if (G.over || dealing || fpShow) return [];
      if (HOLEOVER) return G.ph === "between" && !busy ? [G.nx] : [];
      return DB.cur >= 0 ? [DB.cur] : [];
    }
    function subText(s) {
      var c = colorOf(s), away = H.isAway(c) && H.isPhone(c);
      if (G.over || fpShow) return "";
      if (tags[s]) return tags[s];
      if (dealing) return s === G.first ? "Plays first" : "";
      if (HOLEOVER) return HOLEOVER.win.indexOf(s) >= 0 ? "Wins the round" : (G.ph === "between" && G.nx === s && !busy ? "Plays first next" : "");
      if (DB.out === s) return "OUT!";
      var cur = DB.cur;
      if (cur === s) {
        if (thinking === s) return (away ? "Away, thinking" : "Thinking") + "...".slice(0, dots % 4);
        if (DB.hold && DB.hold.s === s) return "Holds the " + sn(DB.hold.card);
        if (away) return "Away: computer plays";
        return DB.out >= 0 ? "Last turn" : "Plays next";
      }
      if (away) return "Away";
      return "";
    }
    /* the rail is narrower than the plate: the same words, shorter (no "the") */
    /* the rail's text column is narrow (21 px type, the count on the right), and so is a plate at 5 or 6 seats: "Puts the 6♥ in slot 6" reads "6♥ to slot 6" there */
    function railSub(s) {
      return subText(s).replace(/^Puts the (.+) in (slot \d+)(?: \(Ace\))?$/, "$1 to $2").replace(/^Discards the /, "Discards ").replace(/^Holds the /, "Holds ")
        .replace(/^Away: computer plays$/, "Away: computer").replace(/^Plays first next$/, "First next");
    }
    function plateSub(s) { return n >= 5 ? railSub(s) : subText(s); }
    function renderSeats() {
      if (!G) return;
      var need = needSeats();
      G.players.forEach(function (p, s) {
        var el = seatEls[s]; if (!el) return;
        var sub = plateSub(s), win = !!(HOLEOVER && HOLEOVER.win.indexOf(s) >= 0) || !!(G.over && finalOn && G.winners.indexOf(s) >= 0), dn = downOf(s);
        el.querySelector(".trt-sub").innerHTML = C.pipText(esc(sub));
        el.querySelector(".trt-left").textContent = dealing && !DB.g[s].some(function (x) { return x >= 0; }) && dn === 0 ? "" : plural(dn, "card") + " left";
        el.querySelector(".trt-won").textContent = DW[s] > 0 ? DW[s] + (DW[s] === 1 ? " win" : " wins") : "";
        el.classList.toggle("is-turn", need.indexOf(s) >= 0 && !win);
        el.classList.toggle("is-out", DB.out === s && !HOLEOVER);
        el.classList.toggle("is-win", win);
        el.classList.toggle("is-first", s === G.first && !G.over && !fpShow);
        el.setAttribute("aria-label", p.name + ", " + plural(dn, "card") + " left of " + szOf(s) + (sub ? ", " + sub : ""));
      });
      var oc = $("trOutChip"); if (oc) oc.textContent = DB.out >= 0 && !HOLEOVER ? "Out: " + nm(DB.out) + (G.xl && sumXl() > 0 ? " · " + plural(sumXl(), "turn") + " left" : "") : "";
    }
    function sumXl() { var t = 0; G.xl.forEach(function (x) { t += x; }); return t; }
    function tag(s, text, ms) { tags[s] = text; clearTimeout(tagT[s]); tagT[s] = setTimeout(function () { if (tags[s] === text) { delete tags[s]; if (H.live()) renderSeats(); } }, dl(ms || 1800)); renderSeats(); }
    function clearTags() { tags = {}; Object.keys(tagT).forEach(function (k) { clearTimeout(tagT[k]); }); tagT = {}; }
    // ---- the layout rail (the smallest layout first) ----
    function railRows() {
      var rows = G.players.map(function (p, s) { return { s: s, z: szOf(s), w: DW[s] }; });
      rows.sort(function (a, b) { return a.z - b.z || b.w - a.w || a.s - b.s; });
      rows.forEach(function (r, i) { r.place = i + 1; });
      return rows;
    }
    function renderRail() {
      if (!G || !railEls.length) return;
      var rows = railRows(), ul = $("trRail"), B = BG(), before = railEls.map(function (li) { return li.getBoundingClientRect(); }), moved = false, need = needSeats();
      rows.forEach(function (r, i) {
        var li = railEls[r.s];
        li.querySelector(".trt-rk").textContent = String(r.place);
        li.querySelector(".trt-rsb").innerHTML = C.pipText(esc(railSub(r.s)));
        li.querySelector(".trt-rv").innerHTML = "<span>" + plural(r.z, "card") + "</span><small>" + (r.w > 0 ? plural(r.w, "round") + " won" : "") + "</small>";
        li.classList.toggle("is-turn", need.indexOf(r.s) >= 0);
        li.setAttribute("aria-label", r.place + ": " + G.players[r.s].name + ", layout of " + plural(r.z, "card") + ", " + plural(r.w, "round") + " won");
        if (ul.children[i] !== li) { ul.insertBefore(li, ul.children[i] || null); moved = true; }
      });
      if (moved && B && B.flip && !calm()) railEls.forEach(function (li, s) { try { B.flip(li, before[s], { ms: sp(320) }); } catch (e) { } });
    }
    function renderLog() { var l = $("trLog"); if (l) l.innerHTML = logShown.slice(n >= 5 ? -2 : -3).map(function (t) { return "<li>" + C.pipText(esc(t)) + "</li>"; }).join(""); }
    function chips() { var rc = $("trRoundChip"); if (rc) rc.textContent = "Round " + Math.max(1, G.round) + (PURE.roundsOf(O) ? " of " + PURE.roundsOf(O) : ""); }
    /* "Mia holds" when it fits between the Stock and Discard labels (6 seats make the strip narrow), "In hand" when it would run into them */
    function holdLabel() {
      var el = $("trLblH"); if (!el) return; var t = DB.hold ? nm(DB.hold.s) + " holds" : (dealing || HOLEOVER ? "" : "In hand");
      if (el.textContent !== t) el.textContent = t;
      if (t && DB.hold && GEO) {
        var pitch = GEO.pHold.x - GEO.pStock.x, need = (el.offsetWidth + Math.max($("trLblS").offsetWidth, $("trLblD").offsetWidth)) / 2 + Math.round(remPx() * .8);
        if (need > pitch) el.textContent = "In hand";
      }
    }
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
      stockNEl = document.createElement("b"); stockNEl.className = "trt-stock-n"; stockNEl.style.left = Math.round(p.x + GEO.cwc / 2) + "px"; stockNEl.style.top = Math.round(p.y + GEO.chc / 2) + "px"; $("trCards").appendChild(stockNEl);
      paintStock();
    }
    // ---- the layouts (every slot labelled with its rank), the discard pile and the card in hand (all drawn from the display state) ----
    function clearCells() { cellEls.forEach(function (a) { (a || []).forEach(function (el) { if (el) el.remove(); }); }); cellEls = []; lblEls.forEach(function (a) { (a || []).forEach(function (el) { if (el) el.remove(); }); }); lblEls = []; }
    function buildCells() {
      clearCells(); if (!GEO) return;
      G.players.forEach(function (p, s) {
        cellEls[s] = []; lblEls[s] = [];
        for (var i = 0; i < DB.g[s].length; i++) { var id = DB.g[s][i]; cellEls[s][i] = newCard(id >= 0 ? id : null, id >= 0, cellPose(s, i), GEO.cwg); lblEls[s][i] = newLabel(s, i); }
      });
      paintLabels();
    }
    function newLabel(s, i) {
      var p = cellPose(s, i), el = document.createElement("i"); el.className = "trt-sl"; el.textContent = PURE.slotLabel(i);
      el.style.left = Math.round(p.x) + "px"; el.style.top = Math.round(p.y + GEO.d.chg + 1) + "px"; el.style.width = GEO.cwg + "px"; el.style.height = GEO.d.lbl + "px"; el.setAttribute("aria-hidden", "true");
      $("trLbls").appendChild(el); return el;
    }
    function paintLabels() { lblEls.forEach(function (a, s) { (a || []).forEach(function (el, i) { if (el) el.classList.toggle("is-up", DB.g[s][i] >= 0); }); }); }
    function clearPile() { pile.forEach(function (x) { x.el.remove(); }); pile = []; }
    function renderPile() {
      clearPile(); if (!GEO) return;
      var ids = DB.pile.slice(-3), m = ids.length, j;
      for (j = 0; j < m; j++) { var el = newCard(ids[j], true, topPose(m - 1 - j)); el.style.zIndex = 10 + j; pile.push({ el: el, id: ids[j] }); }
    }
    function renderHold() {
      if (holdEl) { holdEl.remove(); holdEl = null; }
      if (!GEO || !DB.hold) return;
      holdEl = newCard(DB.hold.card, true, GEO.pHold); holdEl.style.zIndex = 25;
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
      sync();
    }

    // ---- banners and effects (never a toast over the table) ----
    /* kind: "" (gold), "bad", "calm" (a plain notice). A newer banner replaces the one on screen. A banner is also the phones' "last event" line unless noLine. */
    async function banner(title, sub, ms, kind, noLine) {
      var b = $("trBanner"); if (!b) return; var tk = ++bannerTok;
      if (!noLine) { evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon(); }
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("trBannerT").innerHTML = C.pipText(esc(title)); $("trBannerS").innerHTML = C.pipText(esc(sub || ""));
      b.className = "trt-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1.06)", offset: .16 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .26 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .84 }, { opacity: 0, transform: "translate(-50%,-50%) scale(.96)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(title, sub, ms, kind, noLine) { banner(title, sub, ms, kind, noLine); }
    function flash() { var fl = $("trFlash"); if (calm() || !fl.animate) return; try { fl.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: sp(700), easing: "ease-out" }); } catch (e) { } }
    function statusLine() {
      if (fpShow) return "Deciding who plays first…";
      if (dealing) return nm(G.first) + " plays first. Dealing " + plural(E.FULL, "card") + " each, fewer for a smaller layout";
      if (G.over) return G.winners.length > 1 ? "A tie at the top" : nm(G.winner) + " wins the game!";
      if (G.ph === "between" && !busy) return "Round " + (G.rd ? G.rd.round : G.round) + " is over: " + nm(G.nx) + " plays first next";
      if (busy) return DB.cur >= 0 ? nm(DB.cur) + " is playing" : "";
      var s = E.turnOf(G); if (s < 0) return "";
      var c = colorOf(s), fm = G.ph === "place" ? E.forced(G, s) : null;
      if (fm) return nm(s) + ": " + forcedWords(fm);
      if (H.isHuman(c)) return nm(s) + (G.ph === "place" ? ": choose a slot for the wild " + sn(G.held) + " on your phone" : ": draw a card on your phone");
      return nm(s) + (H.isPhone(c) ? " is away: the computer plays" : " (computer) is thinking");
    }
    function setStatus() { var st = statusLine(); $("trStat").textContent = st; H.status(esc(st)); sizeRail(); }
    function sync() { if (!G || !GEO) return; renderSeats(); renderRail(); renderLog(); chips(); paintStock(); holdLabel(); paintLabels(); setStatus(); }

    // ---- what the phones may know: a snapshot per seat, taken when the table shows the position (never earlier) ----
    function auditNow() {   // tests only: the hidden facts at the moment a snapshot is taken (a push carries the committed snapshot, while the engine may already be a step ahead)
      var down = []; G.grid.forEach(function (a) { a.forEach(function (x) { if (!x.up) down.push(x.card); }); });
      return { round: G.round, ph: G.ph, down: down, stock: G.stock.slice(-8), rs: G.rs, held: G.ph === "place" ? { s: G.cur, from: G.from, card: G.held } : null };
    }
    function commit() {
      var s; snaps = []; for (s = 0; s < n; s++) snaps.push(E.snapshot(G, s));
      snapAud = g.__trAudit && g.__trAudit.push ? auditNow() : null;
      logShown = G.log.slice(-6).map(function (e) { return e.t; });
    }
    function xFor() {
      var hexes = [], cpus = [], aways = [], i;
      for (i = 0; i < n; i++) { var c = colorOf(i); hexes.push(hex(i)); cpus.push(!H.isPhone(c)); aways.push(H.isAway(c) && H.isPhone(c)); }
      return { hex: hexes, cpu: cpus, away: aways, ev: evLine, say: say ? { s: say.s, t: say.text } : null, ver: version.name, busy: busy };
    }
    function phoneSt(c, kind) {
      var i = ixOf(c); if (i < 0) return null;
      var fresh = false; if (!snaps[i]) { snaps[i] = E.snapshot(G, i); fresh = true; }
      var X = xFor(); X.k = epoch + ":" + asq[i]; X.ask = kind || null; X.deal = fpShow || dealing;
      var v = PURE.viewFor(snaps[i], X);
      if (g.__trAudit && g.__trAudit.push) {   // tests only: what this push carried, and what was hidden at that moment
        var au = fresh || !snapAud ? auditNow() : snapAud;
        g.__trAudit.push({ seat: i, json: JSON.stringify(v), round: au.round, ph: au.ph, down: au.down, stock: au.stock, rs: au.rs, held: au.held, ask: kind || null });
        if (g.__trAudit.length > 6000) g.__trAudit.splice(0, 2000);
      }
      return v;
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }
    function saveLive() {
      if (!H.live() || !G) return;
      if (G.over) { lsSet(KEY, null); return; }
      stats.saves++; lsSet(KEY, { v: SAVEV, G: G, t: Date.now() });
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
    function roundWhy(ro) {
      if (ro.why === "out" && ro.out >= 0) return nm(ro.out) + " went out first" + (O.lastTurn === "none" ? "" : ", the others had their last turns");
      if (ro.why === "cap") return "The round ran too long and was stopped";
      return "The stock ran out, so the round is over";
    }
    function forcedWords(m) {
      var c = G.held, w = E.isWild(O, c);
      if (m.t === "discard") return "the " + sn(c) + " does not fit: it goes on the discard pile";
      if (w) return "the " + sn(c) + " is wild: it goes to " + PURE.slotWords(m.slot) + ", the last face-down slot";
      return "the " + sn(c) + " goes to " + PURE.slotWords(m.slot);
    }
    function showRound(ro) {
      var p = $("trRound"), rl = PURE.roundLine(ro, nm, O);
      $("trRoundT").textContent = rl.t; $("trRoundS").textContent = rl.s; $("trRoundN").textContent = roundWhy(ro);
      $("trDeal").hidden = true; p.classList.add("is-on");
    }
    function showDealPrompt(s) {
      var btn = $("trDeal");
      $("trRoundN").textContent = nm(s) + " plays first in round " + (G.round + 1) + ": press Deal";
      btn.hidden = false; btn.textContent = "Deal round " + (G.round + 1);
      try { btn.focus({ preventScroll: true }); } catch (e) { }
    }
    function pileTakeEl() { var top = pile.pop(); return top || null; }
    async function doStep(st) {
      var s = st.s, el, hold, old, k, extra, fl, ms;
      switch (st.k) {
        case "draw":
          stats.draws++; if (st.from === "stock") stats.fromStock++; else stats.fromDiscard++;
          if (st.from === "stock") {
            applyStep(DB, st); paintStock(); H.sfx("draw");
            holdEl = newCard(null, false, GEO.pStock, GEO.cwc); holdEl.style.zIndex = 26;
            renderSeats(); holdLabel();
            await Promise.all([move(holdEl, GEO.pHold, sp(390), { lift: true }), flipUp(holdEl, st.card, sp(390), sp(110))]);
          } else {
            var top = pileTakeEl(); applyStep(DB, st); H.sfx("draw");
            if (!top) top = { el: newCard(st.card, true, GEO.pDisc), id: st.card };
            holdEl = top.el; holdEl.style.zIndex = 26; renderSeats(); holdLabel(); fixPile(sp(260));
            await move(holdEl, GEO.pHold, sp(390), { lift: true });
          }
          setStatus();
          break;
        case "reshuffle":
          stats.reshuffles++; applyStep(DB, st); H.sfx("deal"); fixPile(sp(300)); paintStock();
          bannerNB("The stock ran out", "The discards were shuffled into a new stock", dl(1700), "calm", true);
          await wait(1100);
          break;
        case "place": {
          stats.places++; if (E.isWild(O, st.card)) stats.wilds++; chainN++; if (chainN > (stats.maxChain || 0)) stats.maxChain = chainN;
          old = cellEls[s][st.slot]; hold = holdEl; holdEl = null;
          if (!hold) hold = newCard(st.card, true, GEO.pHold, GEO.cwc);
          applyStep(DB, st); H.sfx("place");
          var wasDown = !old.classList.contains("is-up"); ms = sp(430);
          cellEls[s][st.slot] = hold; holdEl = old;
          retarget(hold, GEO.cwg); retarget(old, GEO.cwc); hold.style.zIndex = ++zTop; old.style.zIndex = ++zTop;
          fl = [move(hold, cellPose(s, st.slot), ms, { lift: true }), move(old, GEO.pHold, ms, { lift: true })];
          if (wasDown) fl.push(flipUp(old, st.revealed, ms, sp(60))); else { C.setFace(old, st.revealed); tagWild(old, st.revealed); }
          await Promise.all(fl);
          hold.style.zIndex = 20 + st.slot; old.style.zIndex = 26;
          paintLabels(); renderSeats(); renderRail(); holdLabel(); setStatus();
          break;
        }
        case "discard": {
          stats.discards++; if (!st.end) chainN = 0; hold = holdEl; holdEl = null; applyStep(DB, st); H.sfx("place");
          if (!hold) hold = newCard(st.card, true, GEO.pHold, GEO.cwc);
          hold.style.zIndex = ++zTop; pile.push({ el: hold, id: st.card }); extra = pile.length > 3 ? pile.shift() : null;
          ms = sp(400); fl = [move(hold, topPose(0), ms, { lift: true }), flipUp(hold, st.card, ms)];
          pile.forEach(function (x, ix) { if (x.el !== hold) { x.el.style.zIndex = 10 + ix; move(x.el, topPose(pile.length - 1 - ix), ms); } });
          await Promise.all(fl);
          hold.style.zIndex = 10 + pile.length - 1; if (extra) extra.el.remove();
          renderSeats(); holdLabel(); setStatus();
          break;
        }
        case "out":
          stats.outs++; applyStep(DB, st); H.sfx("bell"); flash(); renderSeats(); renderRail(); setStatus();
          await banner("OUT!", nm(s) + " has every card face up" + (O.lastTurn === "one" ? ": everyone else has one more turn" : O.lastTurn === "three" ? ": everyone else has three more turns" : ""), dl(2300), "bad");
          break;
        case "done":
          renderSeats(); H.sfx("coin");
          await banner(nm(s) + " is done too", "Every card is face up", dl(1500), "calm");
          break;
        case "reveal":
          stats.reveals = (stats.reveals || 0) + 1; applyStep(DB, st); k = 0;
          st.cards.forEach(function (c) { flipUp(cellEls[s][c.i], c.card, sp(320), k++ * sp(55)); });
          H.sfx("card"); paintLabels(); renderSeats();
          if (st.correct) tag(s, "Every card is right!", 2200);
          await wait(Math.min(480, 200 + 55 * st.cards.length));
          break;
        case "roundover":
          stats.rounds++; HOLEOVER = st; DW = G.wins.slice(); clearTags(); stopDots(); chainN = 0;
          await wait(380);
          H.sfx(st.win.length ? "win" : "coin"); if (!G.over) showRound(st); else { var rl0 = PURE.roundLine(st, nm, O); bannerNB(rl0.t, st.win.length ? roundWhy(st) : rl0.s, dl(2200), st.win.length ? "" : "calm", true); } renderSeats(); renderRail(); setStatus();
          evLine = { n: ++evn, t: PURE.roundLine(st, nm, O).t, s: PURE.roundLine(st, nm, O).s, k: st.win.length ? "win" : "calm" };
          await wait(G.over ? 2400 : 1300);
          break;
        case "over": break;
        case "turn": {
          var prev = DB.cur; applyStep(DB, st); if (prev !== DB.cur) chainN = 0;
          if (prev !== DB.cur && H.isHuman(colorOf(st.s))) H.sfx("turn");
          renderSeats(); renderRail(); setStatus();
          break;
        }
      }
    }
    /* the deal: the cards fly from the stock to every layout, one at a time round the table starting with the first player (OK on the remote skips it); then, if the rules say so, the top card is turned up onto the discard pile */
    async function dealAnim(ev) {
      var stEv = ev.filter(function (e) { return e.k === "start"; })[0], seq = E.dealSeq(G), total = seq.length, k, s, j, cnt = [], flights = [];
      dealing = true; skipDeal = false; HOLEOVER = null; clearTags(); finalOn = false; stopDots(); chainN = 0;
      $("trRound").classList.remove("is-on"); $("trDeal").hidden = true; $("trFinal").classList.remove("is-on");
      clearCells(); clearPile(); if (holdEl) { holdEl.remove(); holdEl = null; }
      DB = { g: G.grid.map(function () { return []; }), pile: [], sn: G.stock.length + total + (stEv ? 1 : 0), cur: -1, hold: null, out: -1 };
      DW = G.wins.slice();
      if (GEO) buildStock(); chips(); renderSeats(); renderRail(); setStatus(); H.sfx("deal"); stats.deals++;
      var ln = PURE.lineFor(ev, nm, O); if (ln) bannerNB(ln.t, ln.s, dl(2600), "calm");
      cellEls = []; lblEls = []; G.players.forEach(function (p, q) { cellEls[q] = []; lblEls[q] = []; cnt[q] = 0; });
      for (k = 0; k < total; k++) {
        s = seq[k]; j = cnt[s]++;
        var cel = newCard(null, false, GEO.pStock, GEO.cwc); cel.style.zIndex = 12 + k; retarget(cel, GEO.cwg); cellEls[s][j] = cel; DB.g[s].push(-1); DB.sn--;
        flights.push(move(cel, cellPose(s, j), skipDeal ? 0 : sp(430), { lift: false }));
        if (k % 4 === 0) { paintStock(); if (!skipDeal) H.sfx("card"); }
        if (!skipDeal && !calm()) await wait(clamp(2200 / total, 16, 95));
        if (!H.live()) return;
      }
      paintStock();
      await Promise.all(flights);
      if (!H.live()) return;
      G.players.forEach(function (p, q) { DB.g[q].forEach(function (x, i) { lblEls[q][i] = newLabel(q, i); }); });
      if (stEv) {
        var se = newCard(null, false, GEO.pStock, GEO.cwc); se.style.zIndex = 30; DB.sn--; paintStock();
        pile.push({ el: se, id: stEv.card }); DB.pile = [stEv.card]; H.sfx("place");
        await Promise.all([move(se, topPose(0), sp(420), { lift: true }), flipUp(se, stEv.card, sp(420))]);
        se.style.zIndex = 10;
      }
      DB.cur = G.cur; dealing = false;
      verify("deal", ev); paintLabels(); renderSeats(); renderRail(); setStatus();
    }
    /* one move (or the deal) of the engine, shown in order; the phones are told when the table is quiet */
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
        if (ln) evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "" };
        if (animN === 0) {
          busy = false; commit();
          if (line && line.text) { say = line; sayT = setTimeout(function () { if (say === line) { say = null; if (H.live()) { renderSeats(); pushSoon(); } } }, dl(3800)); }
          sync(); pushNow();
        }
      })();
    }
    function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return Promise.resolve(false); }
      epoch++; say = null; clearTimeout(sayT); clearTags();
      var ev = r.ev, ln = PURE.lineFor(ev, nm, O), line = null;
      try { if (TR.Brain && TR.Brain.react) line = TR.Brain.react(G, ev); } catch (x) { line = null; }
      stats.moves++; stats.events.push(ev.map(function (e) { return e.k; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      saveLive();
      return runMove(m, ev, ln, line).then(function () { return true; });
    }
    async function idle() { while (animN > 0 && H.live()) await animQWait(); if (H.live() && animN === 0 && !fpShow) commit(); }
    function animQWait() { return new Promise(function (res) { var t = setInterval(function () { if (animN === 0 || !H.live()) { clearInterval(t); res(); } }, 25); }); }

    // ---- the moves ----
    function legalHas(s, m) { return E.legal(G, s).some(function (x) { return x.t === m.t && x.slot === m.slot && x.from === m.from; }); }
    function moveFromData(s, d) {
      if (!d || typeof d !== "object") return null;
      var t = d.t, m = { t: t, s: s };
      if (t === "place") { if (typeof d.slot !== "number" || d.slot % 1 || d.slot < 0 || d.slot >= G.grid[s].length) return null; m.slot = d.slot; return m; }
      if (t === "draw") { m.from = d.from === "discard" ? "discard" : "stock"; return m; }
      if (t === "discard" || t === "deal") return m;
      return null;
    }
    function pickCpu(s) {
      var c = colorOf(s), m = null;
      if (H.isPhone(c)) return E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];   // a phone that is away: the plain move
      try { if (TR.Brain && TR.Brain.decide) m = TR.Brain.decide(G, s); } catch (e) { m = null; }
      m = m && m.t ? moveFromData(s, m) : null;
      if (!m || !legalHas(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move (or an away phone's): the "thinking" beat is visible; the deciding runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c), tf = 1; try { if (TR.Brain && TR.Brain.think && !away) tf = TR.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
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
    /* a step with only one legal move (a number card to its slot, a card that does not fit, a wild card with one face-down slot left) is played for the player after a short pause; the phone says it in words */
    async function forcedMove(s, c, fm) {
      var ep = epoch;
      stats.forced++; H.hint(nm(s) + ": " + forcedWords(fm)); tag(s, fm.t === "discard" ? "Discards the " + sn(G.held) : "Puts the " + sn(G.held) + " in " + PURE.slotWords(fm.slot), 1500); sync(); pushNow();
      await wait(H.isHuman(c) ? 720 : 560);
      if (!H.live() || ep !== epoch) return null;
      if (!legalHas(s, fm)) return null;
      return fm;
    }
    /* a person's move: one ask to their phone (a draw, or the slot for a wild card, or the deal); the answer is checked against the engine's legal moves */
    async function humanMove(s, c) {
      var ep = epoch, draw = G.ph === "draw"; asq[s]++; stats.asks++;
      H.hint(nm(s) + ": " + (draw ? "draw a card on your phone" : "choose a slot for the " + sn(G.held) + " on your phone"));
      sync(); askOpen[c] = draw ? "draw" : "place";
      var r = await H.turn(c, phoneSt(c, draw ? "draw" : "place"), { title: draw ? "Your turn" : "Choose a slot for the " + sn(G.held), sub: draw ? "Tap the stock or the discard pile to draw a card" : "Tap a face-down slot, then press the button", timeoutMs: g.__trTO || 0 });
      delete askOpen[c];
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || m.t === "deal" || !legalHas(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    // ---- between rounds: the next first player presses Deal (phone, or OK on the TV); a computer deals itself after a beat the table can skip ----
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
        if (document.activeElement === $("trDeal")) return;   // the button takes it (its own click)
        e.preventDefault(); e.stopPropagation(); pressDeal();
      }
    }
    document.addEventListener("keydown", onKey, true);
    $("trDeal").addEventListener("click", function () { pressDeal(); });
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
        var r = await H.turn(c, phoneSt(c, "deal"), { title: "Deal round " + (G.round + 1), sub: "Press Deal when everyone is ready", timeoutMs: g.__trTO || 0 });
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
        var s = E.turnOf(G), c = s >= 0 ? colorOf(s) : null, ep = epoch, m = null, fm = null;
        if (s < 0) return;
        if (G.ph === "between") {
          var d = await dealStep();
          if (!H.live() || (d && d.stop)) return;
          if (d && d.stale) continue;
          if (!d) { await wait(100); continue; }
          if (!(await applyMove(d))) { H.toast("That move is not allowed."); await wait(300); }
          continue;
        }
        sync(); pushNow();
        fm = G.ph === "place" ? E.forced(G, s) : null;
        if (fm) {
          m = await forcedMove(s, c, fm); if (!H.live()) return;
          if (!m) { if (ep !== epoch) continue; await wait(100); continue; }
        } else if (H.isHuman(c)) {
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
    H.onView(function () { stats.views++; });   // nothing travels this way in Trash: a phone only answers its ask (a move)
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); names(); if (!busy) commit(); sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      names(); if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } }
      if (!busy) commit(); sync(); pushNow();
    });
    function onResize() { if (!H.live() || busy || dealing || fpShow) return; repaintTable(); }
    g.addEventListener("resize", onResize);
    H.onEnd(function () { clearInterval(dotsT); clearTimeout(pushT); clearTimeout(sayT); clearTags(); g.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });

    // the Victory rows: the winner(s), then the smallest layout; the engine's places are all different
    H.standings(function () {
      var rows = E.standings(G), by = {}; rows.forEach(function (r) { by[r.s] = r; });
      return G.players.map(function (p, s) {
        var r = by[s], w = G.over && G.winners.indexOf(s) >= 0;
        return { name: p.name, color: hex(s), v: plural(r.size, "card") + " · " + plural(r.wins, "round") + " won", s: [w ? 1 : 0, -r.place], win: w, at: 0, k: s };
      });
    });

    // ---- tests only: set the table (the engine's own _rig keeps its invariants), redraw it, let the turn start from it ----
    stats.rig = function (r) {
      if (busy || fpShow || dealing || G.over || G.ph === "between") return false;
      try { E._rig(G, r); } catch (e) { stats.rigError = String(e); return false; }
      epoch++; DB = PURE.publicOf(G); DW = G.wins.slice(); chainN = 0; clearPile(); layout(); buildStock(); buildCells(); renderPile(); renderHold();
      commit(); sync(); pushNow(); Object.keys(askOpen).forEach(function (c) { try { H.interrupt(c); } catch (e) { } }); return true;
    };
    stats.state = function () { return { busy: busy, animN: animN, dealing: dealing, fpShow: fpShow, over: G.over, ph: G.ph, cur: G.cur, nx: G.nx, round: G.round, turns: G.turns, ask: Object.keys(askOpen).map(function (c) { return c + ":" + askOpen[c]; }), epoch: epoch, asq: asq.slice(), thinking: thinking, resumed: resumed, need: E.need(G), out: G.out, roundover: !!HOLEOVER, chain: G.chain }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.pub = function () { return { DB: DB, real: PURE.publicOf(G) }; };
    stats.geo = function () { return GEO ? { cwc: GEO.cwc, cwg: GEO.cwg, pw: GEO.pw, ph: GEO.ph, tpl: GEO.tpl, bad: GEO.bad, W: GEO.W, H: GEO.H, rects: GEO.rects } : null; };

    // ---- the end of the game: the standings (places all different), then the host's Victory screen ----
    function whyGame() {
      if (G.why === "full") return nm(G.winner) + " finished a layout of one card";
      if (G.why === "length") return "the game length was reached";
      return "the game was stopped at its round limit";
    }
    function showFinal() {
      finalOn = true; var rows = E.standings(G), html = "";
      $("trFinalT").textContent = G.winners.length > 1 ? G.winners.map(nm).join(" and ") + " tie for the win" : nm(G.winner) + " wins the game!";
      $("trFinalS").textContent = version.name + " · " + plural(G.hist.length, "round") + " · " + whyGame();
      rows.forEach(function (r) {
        var won = []; G.hist.forEach(function (w, i) { if (w.indexOf(r.s) >= 0) won.push(i + 1); });
        html += '<li class="trt-fr' + (r.win ? " is-win" : "") + '" style="' + H.seatStyle(hex(r.s)) + '"><span class="k">' + r.place + '</span><span class="n">' + esc(r.name) + '</span><span class="h">' +
          esc(won.length ? "Won round" + (won.length > 1 ? "s " : " ") + won.join(", ") : "Won no round") + '</span><span class="t">' + plural(r.size, "card") + "</span></li>";
      });
      $("trFinalL").innerHTML = html;
      $("trFinalF").innerHTML = PURE.factsFor(G).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
      $("trRound").classList.remove("is-on"); $("trFinal").classList.add("is-on"); renderSeats(); H.sfx("win");
    }

    // ---- start: the table, who plays first, then the moves ----
    buildSeats(); layout();
    if (resumed) { DB = PURE.publicOf(G); DW = G.wins.slice(); }
    else DB = { g: G.grid.map(function () { return []; }), pile: [], sn: G.stock.length + G.sz.reduce(function (a, b) { return a + b; }, 0) + (O.start === "turn" ? 1 : 0), cur: -1, hold: null, out: -1 };
    buildStock(); if (resumed) { buildCells(); renderPile(); renderHold(); }
    renderRail(); chips(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    repaintTable();
    H.hint(resumed ? "The saved game continues" : "Deciding who plays first…");
    commit(); pushNow();
    if (resumed) {
      fpShow = false; commit(); sync(); pushNow();
      if (G.ph === "between" && G.rd) { HOLEOVER = { round: G.rd.round, why: G.rd.why, win: G.rd.win.slice(), sz: G.rd.sz.slice(), nsz: G.rd.nsz.slice(), out: G.rd.out }; showRound(HOLEOVER); renderSeats(); renderRail(); }
      else bannerNB("The saved game continues", "Round " + G.round + " · " + nm(E.turnOf(G)) + " is up", dl(2200), "calm", true);
      await wait(900);
      if (!H.live()) return;
    } else {
      var B = BG(), fp = E.firstPlayer(G);
      if (fp.mode === "card" && B && B.firstPlayer) {
        await H.first({ mode: "card", eyebrow: "Who plays first?", title: fp.title, players: H.fpPlayers(), rounds: fp.rounds, winner: fp.winner,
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
    try { if (TR.Brain && TR.Brain.finish) TR.Brain.finish(G); } catch (e) { }
    lsSet(KEY, null);
    PREV = { sig: sig, first: G.first };
    commit(); sync(); pushNow(); H.hint("Game over"); showFinal();
    var wn = G.winners.length > 1 ? G.winners.map(nm).join(" & ") : nm(G.winner);
    $("trStat").textContent = G.winners.length > 1 ? "A tie at the top" : wn + " wins the game!"; H.status(esc($("trStat").textContent));
    await wait(5400);
    if (!H.live()) return;
    H.over(wn);
    var tv = $("trt"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) repaintTable(); }, 60); }   // the host adds New Game under the hint bar
  }

  PG.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true
  });
})(window);
