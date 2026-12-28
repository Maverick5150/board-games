/* CRAZY 8s in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../crazy8s/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows), the computers are its brain
   (../crazy8s/brain.js: Easy / Medium / Hard / Expert) and the cards are its art (../crazy8s/cards.js). This file drives them on the TV for 2 to 8 seats,
   a phone or a computer in each:
   - the lobby: the two Versions (Classic, Power cards) and every House row of the engine for that Version (rows that do nothing are hidden) each with a
     one-line description; an "Expert computer" switch of our own (the host's Computer skill row gives Easy / Normal / Hard); "Continue the saved game"
     (the TV saves after every move);
   - HIDDEN HANDS. The TV table shows only what is public: the discard pile, the stock, and every seat's card COUNT as a fan of backs. A hand is never
     drawn on the TV during a round; each phone gets only its own hand: its view is derived from E.snapshot(G, seat) (Crazy8sParty.viewFor), the engine's
     own per-seat view. When a round ends the table counts the points: the round-over screen turns every hand face up (G.rd.hands).
   - the table: a felt ring of seat plates, the stock and the discard pile in the middle, the suit in force (after an 8, the NAMED suit, by symbol and word),
     banners for every event; a move is replayed from the engine's EVENTS (Crazy8sParty.stepsFor / applyStep on a public display state) and the display is
     checked against the engine after every move (stats.mismatch must stay 0);
   - phones: select, then confirm (tap a lit card, read what it does, press Play; an 8 asks for its suit first); Draw / Pass only when the engine offers them.
   Crazy8sParty (window.Crazy8sParty, module.exports) holds the pure helpers the node test checks against the engine: publicOf, stepsFor, applyStep, viewFor,
   fxText, lineFor, sortHand. Test hooks: window.__c8p (TV), window.__c8ph (phone), window.__c8TO. Never used by players. */
(function (g) {
  "use strict";
  var C8 = g.Crazy8s, E = C8 && C8.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var SN = ["Spades", "Hearts", "Diamonds", "Clubs"];
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function seatAfter(n, dir, s, k) { return (((s + dir * k) % n) + n) % n; }
  function sortHand(hand) { return hand.slice().sort(function (a, b) { return E.suitIx(a) - E.suitIx(b) || E.rank(a) - E.rank(b) || a - b; }); }
  /* the PUBLIC state of the table (what every seat and the TV may see): the top discard, the pile and stock sizes, every hand's size, the suit in force,
     the direction, the cards owed to a Two and whose turn it is */
  function publicOf(G) { return { top: E.topOf(G), pn: G.pile.length, sn: G.stock.length, cnt: G.h.map(function (a) { return a.length; }), sx: G.sx, dir: G.dir, pend: G.pend, cur: G.cur, carry: 0 }; }
  function pubOfSnap(S) { return { top: S.top, pn: S.pile.length, sn: S.stockN, cnt: S.players.map(function (p) { return p.count; }), sx: S.sx, dir: S.dir, pend: S.pend, cur: S.cur, carry: 0 }; }
  function copyPub(D) { return { top: D.top, pn: D.pn, sn: D.sn, cnt: D.cnt.slice(), sx: D.sx, dir: D.dir, pend: D.pend, cur: D.cur, carry: D.carry || 0 }; }
  /* the differences between two public states (a list of words; [] = the same). cur is compared only when asked (it is meaningless between rounds) */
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
  /* one step changes the displayed public state; stepsFor() turns the events of one move into steps, applyStep() plays one step on a state.
     A DEAL is not replayed here (the TV deals the cards one by one and then takes the engine's state, see roundStart). */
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
  /* the start of a round. newGame() does not hand back the events of round 1, so inferStart() rebuilds them from the state (a first card that is an 8 or a
     power card with the "dealer plays it" rule); a deal MOVE hands back the real events. startPlan() turns them into the table right after the deal (D0)
     and the steps that follow it (the starter's effect: a reversed direction, a skipped seat, a Two's penalty). */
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
  /* the empty table (before the deal) */
  function emptyPub(G) { var c = []; for (var i = 0; i < G.n; i++) c.push(0); return { top: -1, pn: 0, sn: G.total, cnt: c, sx: G.sx, dir: 1, pend: 0, cur: -1, carry: 0 }; }
  /* what a card does for the player holding seat S.me (by rank; "" = nothing special). Power cards only matter in the Power Version. */
  function fxText(S, r) {
    var o = S.o, who = S.players[seatAfter(S.n, S.dir, S.me, 1)].name;
    if (r === 8) return "Wild: you name the suit";
    if (o.version !== "power") return "";
    if (r === 12) return who + " misses a turn";
    if (r === 14) return S.n > 2 ? "The direction reverses" : "No effect with two players";
    if (r === 2) return o.stack ? who + " must play a Two or draw " + (S.pend + 2) : who + " draws 2 and misses a turn";
    return "";
  }
  /* THE PHONE'S VIEW of the table: a pure function of E.snapshot(G, seat) (S) and a few things the snapshot does not know (X: seat colours, who is a computer
     or away, the last event line, the key of the ask). It carries this seat's own hand and only COUNTS and public cards of the others. */
  function viewFor(S, X) {
    X = X || {};
    var L = X.deal ? [] : (S.legal || []), pl = [], dr = 0, ps = 0, nmz = 0, dl = 0, i, m, fx = {}, rd = null;
    for (i = 0; i < L.length; i++) {
      m = L[i];
      if (m.t === "play") { if (pl.indexOf(m.c) < 0) pl.push(m.c); }
      else if (m.t === "draw") dr = 1; else if (m.t === "pass") ps = 1; else if (m.t === "name") nmz = 1; else if (m.t === "deal") dl = 1;
    }
    pl.forEach(function (c) { var r = E.rank(c); if (fx[r] === undefined) fx[r] = fxText(S, r); });
    if (S.rd && (S.ph === "between" || S.over)) rd = { rn: S.rd.round, w: S.rd.winner, ws: S.rd.winners, wy: S.rd.why, v: S.rd.vals, p: S.rd.pts, t: S.rd.tot };
    return {
      v: 1, me: S.me, step: S.round + ":" + S.turns + ":" + S.ph + ":" + S.cur + ":" + (X.k || ""), ask: X.ask || null, deal: X.deal ? 1 : 0, busy: X.busy ? 1 : 0,
      rn: S.round, ph: S.ph, cur: S.cur, need: S.need.length ? S.need[0] : -1, n: S.n, dealer: S.dealer, first: S.firstSeat, vid: S.o.version, ver: X.ver || "", stk: S.o.stack ? 1 : 0, dr: S.o.draw,
      hand: X.deal ? [] : S.hand, dc: X.deal ? -1 : S.dc, top: X.deal ? -1 : S.top, sx: S.sx, dir: S.dir, sn: S.stockN, pn: S.pile.length, pend: S.pend, dn: S.dn,
      cnt: S.players.map(function (p) { return p.count; }), tot: S.tot, tg: S.target, scw: S.o.scoring === "winner" ? 1 : 0,
      lg: { pl: pl, dr: dr, ps: ps, nm: nmz, dl: dl }, fx: fx,
      over: S.over ? 1 : 0, win: S.winner, wins: S.winners, why: S.why, rd: rd,
      pl: S.players.map(function (p, s) { return { n: p.name, h: (X.hex || [])[s] || "#888888", c: (X.cpu || [])[s] ? 1 : 0, a: (X.away || [])[s] ? 1 : 0 }; }),
      ev: X.ev || null, say: X.say || null
    };
  }
  var WHYTXT = { out: "went out", blocked: "Nobody could play and nothing was left to draw.", cap: "The table called the round after a very long run." };
  /* the one line a phone shows for the move that was just played: {t, s, k} (the card played is public; a drawn card never is) */
  function lineFor(ev, nm) {
    var play = null, suit = null, draw = null, pen = null, skip = null, rev = null, last = null, pass = null, pend = null, ro = null, rs = null, dl = null, nmEv = null, bl = null, subs = [], t = "";
    ev.forEach(function (e) {
      if (e.k === "play") play = e; else if (e.k === "suit") suit = e; else if (e.k === "draw") draw = e; else if (e.k === "penalty") pen = e; else if (e.k === "skip") skip = e;
      else if (e.k === "reverse") rev = e; else if (e.k === "last") last = e; else if (e.k === "pass") pass = e; else if (e.k === "pend") pend = e; else if (e.k === "roundover") ro = e;
      else if (e.k === "reshuffle") rs = e; else if (e.k === "deal") dl = e; else if (e.k === "name") nmEv = e; else if (e.k === "blocked") bl = e;
    });
    if (dl) { var tn = null; ev.forEach(function (e) { if (e.k === "turn") tn = e; }); return { t: "Round " + dl.round + ": " + nm(dl.dealer) + " deals", s: nmEv ? nm(nmEv.s) + " names the suit for the first 8" : tn ? nm(tn.s) + " plays first" : "", k: "calm" }; }
    if (suit && !play) return { t: nm(suit.s) + " names " + SN[suit.x], s: "", k: "" };
    if (play) {
      t = nm(play.s) + " played " + E.shortName(play.c) + (suit ? " and named " + SN[suit.x] : "");
      if (skip) subs.push(nm(skip.s) + " misses a turn");
      if (rev) subs.push(rev.none ? "No effect with two players" : "The direction reverses");
      if (pend) subs.push(nm(pend.s) + " must play a Two or draw " + pend.n);
      if (pen) subs.push(nm(pen.s) + " draws " + pen.n);
      if (last) subs.push("one card left");
      if (ro) subs.push(ro.why === "out" ? nm(ro.winner) + " is out!" : "The round is over");
      return { t: t, s: subs.join(" · "), k: ro ? "win" : "" };
    }
    if (pen) return { t: nm(pen.s) + " drew " + plural(pen.n, "card"), s: pen.n < pen.asked ? "all there were" : "", k: "bad" };
    if (draw) return { t: nm(draw.s) + " drew a card", s: rs ? "The stock was reshuffled" : draw.forced ? "Nothing to play" : "", k: "calm" };
    if (pass) return { t: nm(pass.s) + " passed", s: "", k: "calm" };
    if (ro) return { t: ro.why === "out" ? nm(ro.winner) + " is out!" : "The round is over", s: WHYTXT[ro.why] && ro.why !== "out" ? WHYTXT[ro.why] : "", k: "win" };
    return null;
  }
  var PURE = { publicOf: publicOf, pubOfSnap: pubOfSnap, copyPub: copyPub, pubDiff: pubDiff, applyStep: applyStep, stepsFor: stepsFor, fxText: fxText, viewFor: viewFor, lineFor: lineFor, sortHand: sortHand, inferStart: inferStart, startPlan: startPlan, emptyPub: emptyPub, seatAfter: seatAfter, plural: plural, SN: SN, WHYTXT: WHYTXT };
  g.Crazy8sParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames, C = C8.Cards;
  if (!PG || !C || typeof document === "undefined") return;
  var ID = "crazy8s", PREV = null, KEY = "party-crazy8s-live", SAVEV = 1;   // PREV: how the last game here ended (Play again: the deal passes to the left). KEY: the OLD private autosave (read once by adoptOld, never written)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    eight: '<circle cx="12" cy="7.2" r="3.7"/><circle cx="12" cy="16" r="4.6"/>',
    cardfan: '<rect x="3.2" y="6" width="9" height="13" rx="1.8" transform="rotate(-14 7.7 12.5)"/><rect x="7.6" y="4.6" width="9" height="13" rx="1.8"/><rect x="12.2" y="6" width="9" height="13" rx="1.8" transform="rotate(14 16.7 12.5)"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "eight"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["eight", "cardfan", "cards"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="crazy8s"]) ---------- */
  var Q = 'html[data-pgame="crazy8s"] ';
  var CSS = [
    'html[data-pgame="crazy8s"], html[data-game="crazy8s"] { --accent: #d6455d; --accent-bright: #f2909f; --accent-deep: #4a0e1b; --accent-ink: #12040a; --accent-text: #ea7d90; --accent-paper: #7d2a3b; --accent-glow: rgba(214, 69, 93, .3); --felt: #0f5132; --felt-deep: #06261a; --felt-lite: #1f7a4d; --c8-gold: #f0d48a; }',
    Q + ".c8t{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".c8t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".c8t-table{position:relative;min-width:0;min-height:0;border-radius:1.25rem;overflow:hidden;user-select:none;background:radial-gradient(120% 90% at 50% 45%,#1f7a4d 0%,#0f5132 52%,#06261a 100%);box-shadow:inset 0 0 0 2px rgba(231,202,144,.45),inset 0 0 3rem rgba(0,0,0,.55),0 .75rem 2rem rgba(0,0,0,.5)}",
    Q + ".c8t-table::before{content:'';position:absolute;inset:.6rem;border-radius:.9rem;box-shadow:inset 0 0 0 1px rgba(231,202,144,.22);pointer-events:none}",
    Q + ".c8t-cards{position:absolute;inset:0;pointer-events:none;z-index:3}",
    Q + ".c8t-seat{position:absolute;z-index:2;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:.55rem;padding:.3rem .55rem .3rem .4rem;border-radius:var(--r-md);background:rgba(3,22,13,.8);box-shadow:inset 0 0 0 1px rgba(231,202,144,.22),inset 0 3px 0 var(--seat)}",
    Q + ".c8t-seat.is-turn{background:linear-gradient(180deg,var(--seat-tint),rgba(3,22,13,.88) 130%);box-shadow:inset 0 0 0 2px var(--seat-ring),inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(240,212,138,.3)}",
    Q + ".c8t-seat.is-last{box-shadow:inset 0 0 0 2.5px #ffd166,inset 0 3px 0 var(--seat),0 0 1.3rem .2rem rgba(255,209,102,.5)}",
    Q + ".c8t-seat.is-bad{box-shadow:inset 0 0 0 2px #ff7a68,inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(255,122,104,.4)}",
    Q + ".c8t-seat.is-win{box-shadow:inset 0 0 0 2.5px var(--gold-200),inset 0 3px 0 var(--seat),0 0 1.4rem .2rem rgba(231,202,144,.5)}",
    Q + ".c8t-seat.is-dealer::after{content:'D';position:absolute;right:-.45rem;top:-.55rem;display:grid;place-items:center;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--gold-200);color:#1c1407;font:700 var(--fs-micro)/1 var(--font-ui);box-shadow:0 0 0 2px rgba(3,22,13,.9)}",
    Q + ".c8t-fan{position:relative;display:block;flex:none;width:calc(var(--sw) * (1 + (var(--k) - 1) * .22));height:calc(var(--sw) * 1.42)}",
    Q + ".c8t-fan > .c8f{--cw:var(--sw);position:absolute;top:0;left:calc(var(--i) * var(--sw) * .22);transform-origin:50% 100%;transform:rotate(calc((var(--i) - (var(--k) - 1) / 2) * 3.2deg))}",
    Q + ".c8t-fan > .c8f.c8-back::before{width:calc(var(--sw) * .5);height:calc(var(--sw) * .5)}",
    Q + ".c8t-n{position:absolute;right:calc(var(--sw) * -.28);bottom:calc(var(--sw) * -.22);z-index:2;min-width:1.7rem;padding:.02rem .45rem;border-radius:var(--r-pill);text-align:center;background:rgba(3,14,9,.92);box-shadow:0 0 0 1.5px var(--c8-gold);font:400 var(--fs-lg)/1.15 var(--font-display);font-variant-numeric:tabular-nums;color:var(--c8-gold)}",
    Q + ".c8t-who{display:grid;gap:.1rem;min-width:0}",
    Q + ".c8t-nm{display:flex;align-items:center;gap:.3rem;min-width:0}",
    Q + ".c8t-name{min-width:0;font:var(--fw-ui-strong) var(--fs-xs)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".c8t-cpu{display:inline-grid;place-items:center;flex:none;width:1rem;height:1rem;color:var(--text-2)}",
    Q + ".c8t-cpu .bg-ico{width:1rem;height:1rem}",
    Q + ".c8t-cpu:empty{display:none}",
    Q + ".c8t-sub{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".c8t-sub:empty{display:none}",
    Q + ".c8t-seat.is-last .c8t-sub{color:#ffd166;font-weight:var(--fw-ui-strong)}",
    Q + ".c8t-seat.is-bad .c8t-sub{color:#ffc9b8}",
    Q + ".c8t-tkm{display:none}",
    Q + ".c8t-seat.is-mini{grid-template-columns:auto;padding:.25rem .45rem .35rem .25rem}",
    Q + ".c8t-seat.is-mini .c8t-who{display:none}",
    Q + ".c8t-seat.is-mini .c8t-tkm{display:grid;position:absolute;left:-.3rem;top:-.55rem;width:1.5rem;height:1.5rem;font-size:var(--fs-micro);box-shadow:0 0 0 2px rgba(3,22,13,.9)}",
    Q + ".c8t-lbl{position:absolute;z-index:2;transform:translateX(-50%);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--gold-100);white-space:nowrap;pointer-events:none}",
    Q + "#c8Table.no-prop::before{content:none}",
    Q + ".c8t-chips{position:absolute;z-index:2;transform:translateX(-50%);display:flex;flex-wrap:nowrap;justify-content:center;align-items:center;gap:.5rem;pointer-events:none}",
    Q + ".c8t-sc{display:inline-flex;align-items:center;gap:.4rem;padding:.2rem .8rem;border-radius:var(--r-pill);background:rgba(3,14,9,.88);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.5);font:var(--fw-ui-strong) var(--fs-md)/1.25 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".c8t-sc .c8-ipip{width:1.35em;height:1.35em;margin:0}",
    Q + ".c8t-sc.is-named{box-shadow:inset 0 0 0 2.5px var(--c8-gold),0 0 1rem .1rem rgba(240,212,138,.45);color:#ffe6a8}",
    Q + ".c8t-sc.is-bad{box-shadow:inset 0 0 0 2px #ff8a78;color:#ffd2c6}",
    Q + ".c8t-sc:empty{display:none}",
    Q + ".c8t-pcard{box-shadow:0 0 0 0 transparent}",
    Q + ".c8t-stock-n{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;min-width:2rem;padding:.05rem .55rem;border-radius:var(--r-pill);text-align:center;background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px var(--c8-gold);font:400 var(--fs-xl)/1.15 var(--font-display);font-variant-numeric:tabular-nums;color:var(--c8-gold);pointer-events:none}",
    Q + ".c8t-n{right:calc(var(--sw) * -.08);min-width:2.6rem;padding:.1rem .5rem;box-shadow:0 0 0 2px var(--c8-gold);font:var(--fw-ui-strong) 1.85rem/1.1 var(--font-ui);font-variant-numeric:lining-nums tabular-nums}",   // the numbered tokens: plain bold figures, bigger (the CEO, 2026-12-27: "They should be bigger")
    Q + ".c8t-stock-n{min-width:2.6rem;padding:.12rem .6rem;box-shadow:0 0 0 2px var(--c8-gold);font:var(--fw-ui-strong) 2.3rem/1.1 var(--font-ui);font-variant-numeric:lining-nums tabular-nums}",
    Q + ".c8t-banner{position:absolute;left:50%;top:50%;z-index:6;display:grid;justify-items:center;gap:.2rem;width:max-content;max-width:92%;padding:.45rem 1rem .55rem;transform:translate(-50%,-50%);border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(12,64,40,.97),rgba(3,22,13,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .8rem 2rem rgba(0,0,0,.6);text-align:center;pointer-events:none;opacity:0;visibility:hidden}",
    Q + ".c8t-banner.is-on{opacity:1;visibility:visible}",
    Q + ".c8t-banner b{display:flex;align-items:center;justify-content:center;gap:.35em;font:400 min(var(--fs-3xl),max(1.1rem,calc(var(--bw,16rem) / 11)))/1.05 var(--font-display);color:#ffe6a8;letter-spacing:.01em}",
    Q + ".c8t-banner b .c8-ipip{width:.95em;height:.95em;margin:0}",
    Q + ".c8t-banner span{font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:#f6e9cf}",
    Q + ".c8t-banner span:empty{display:none}",
    Q + ".c8t-banner.is-bad{background:linear-gradient(180deg,rgba(84,18,20,.97),rgba(30,6,8,.97));box-shadow:inset 0 0 0 1.5px #ff8a78,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".c8t-banner.is-bad b{color:#ffc4b6}",
    Q + ".c8t-banner.is-calm{background:linear-gradient(180deg,rgba(10,40,26,.96),rgba(4,18,11,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .6rem 1.4rem rgba(0,0,0,.5)}",
    Q + ".c8t-banner.is-calm b{font-size:var(--fs-xl);color:var(--gold-100)}",
    Q + ".c8t-flash{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;background:radial-gradient(60% 55% at 50% 50%,rgba(255,236,170,.45),rgba(60,200,120,.18) 45%,rgba(10,60,30,0) 75%)}",
    /* the round-over screen: every hand face up, the points */
    Q + ".c8t-over{position:absolute;inset:.6rem;z-index:7;display:none;flex-direction:column;gap:.45rem;padding:.7rem .9rem .8rem;border-radius:1rem;background:linear-gradient(180deg,#042214,#020e09);box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.65)}",
    Q + ".c8t-over.is-on{display:flex}",
    Q + ".c8t-oh{flex:none;display:flex;align-items:baseline;justify-content:space-between;gap:1rem;min-height:2.4rem}",
    Q + ".c8t-oh b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-2xl)/1.1 var(--font-display);color:#ffe6a8}",
    Q + ".c8t-oh span{flex:none;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    Q + ".c8t-ol{flex:1;min-height:0;display:grid;align-content:center;grid-auto-rows:minmax(0,5.4rem);gap:.3rem;margin:0;padding:0;list-style:none}",
    Q + ".c8t-fan.is-pre .c8t-n{display:none}",
    Q + ".c8t-out{font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:#ffe6a8}",
    Q + ".c8t-or{position:relative;display:grid;grid-template-columns:9.5rem minmax(0,1fr) 4.6rem 4.6rem;align-items:center;column-gap:.7rem;min-height:0;padding:0 .6rem 0 .5rem;border-radius:.7rem;background:rgba(255,255,255,.045);box-shadow:inset 3px 0 0 var(--seat)}",
    Q + ".c8t-or.is-win{background:rgba(240,212,138,.13);box-shadow:inset 3px 0 0 var(--seat),inset 0 0 0 1.5px var(--gold-200)}",
    Q + ".c8t-on{display:flex;align-items:center;gap:.4rem;min-width:0}",
    Q + ".c8t-on .bg-token{flex:none;width:1.7rem;height:1.7rem;font-size:var(--fs-micro)}",
    Q + ".c8t-on span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".c8t-oc{position:relative;display:flex;align-items:center;min-width:0;overflow:hidden;height:100%}",
    Q + ".c8t-oc .c8f{flex:none}",
    Q + ".c8t-oc .c8f + .c8f{margin-left:var(--ov,-1rem)}",
    Q + ".c8t-oc .c8f.is-in{animation:c8in .35s ease-out backwards;animation-delay:calc(var(--d,0) * 1ms)}",
    "@keyframes c8in{from{opacity:0;transform:translateY(.6rem) scale(.9)}to{opacity:1;transform:none}}",
    Q + ".c8t-ov{font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--text-1);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".c8t-ov small{display:block;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2)}",
    Q + ".c8t-ov.is-gain{color:#ffe6a8}",
    Q + ".c8t-of{flex:none;display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:3.2rem}",
    Q + ".c8t-of p{margin:0;min-width:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".c8t-deal{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:3rem;padding:0 1.4rem;border:0;border-radius:var(--r-md);background:var(--gold-200);color:#1c1407;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui);cursor:pointer}",
    Q + ".c8t-deal:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
    Q + ".c8t-deal[hidden]{display:none}",
    /* the side column */
    Q + ".c8t-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".c8t-meta{display:flex;flex-wrap:wrap;gap:.45rem .5rem}",
    Q + ".c8t-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .8rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".c8t-chip--v{color:var(--gold-100)}",
    Q + ".c8t-chip svg{width:1.2em;height:1.2em;flex:none}",
    Q + ".c8t-chip:empty{display:none}",
    Q + ".c8t-rail{list-style:none;margin:0;padding:.5rem;display:grid;gap:.2rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);min-height:0}",
    Q + ".c8t-rail li{position:relative;display:grid;grid-template-columns:1.9rem auto minmax(0,1fr) auto;align-items:center;gap:.5rem;height:var(--rh,2.5rem);box-sizing:border-box;overflow:hidden;padding:0 .55rem 0 .3rem;border-radius:.6rem;background:var(--ink-3)}",
    Q + ".c8t-rail li.is-turn{box-shadow:inset 0 0 0 2px var(--seat)}",
    Q + ".c8t-rk{font:var(--fw-ui-strong) var(--fs-lg)/1 var(--font-ui);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".c8t-rail .bg-token{width:calc(var(--rh,2.5rem) * .72);height:calc(var(--rh,2.5rem) * .72);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui)}",
    Q + ".c8t-rnm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".c8t-rnm .bg-ico{width:.9em;height:.9em;margin-left:.3rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".c8t-rv{font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--c8-gold);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".c8t-bar{position:absolute;left:2.4rem;right:.55rem;bottom:.18rem;height:.18rem;border-radius:.1rem;background:rgba(255,255,255,.08);overflow:hidden}",
    Q + ".c8t-bar i{display:block;width:100%;height:100%;background:var(--seat);transform-origin:0 50%}",
    Q + ".c8t-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".c8t-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".c8t-log li:last-child{color:var(--text-1)}",
    Q + ".c8t-log:empty{display:none}",
    Q + ".c8t-log .c8-ipip,.c8t-stat .c8-ipip{width:1em;height:1em;vertical-align:-.12em}",
    /* the lobby extras */
    Q + ".c8p-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".c8p-sec .bg-row__desc,.c8p-res .bg-row__desc{color:var(--text-2)}",
    Q + ".c8p-warn{margin:.5rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--gold-100)}",
    Q + ".bg-fp__face{--cw:4.4rem}",
    Q + ".bg-fp__face .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}",
    Q + ".bg-fp__back .c8f{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;--cw:4.4rem}",
    'html[data-pgame="crazy8s"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".c8t *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("c8t-css")) return; var st = document.createElement("style"); st.id = "c8t-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert"} ---------- */
  function defaults() { return { version: "classic", over: {}, cpu: "skill" }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    if (typeof c.dealer === "string" && c.dealer && c.dealer !== "draw") d.dealer = c.dealer.slice(0, 12);   // brief 124: a seat (its colour) deals first instead of the draw
    return d;
  }
  /* the options the table is played with: the engine's normalize() (locked Version options, the deal cap for this many players) */
  function eff(c, n) { return E.normalize(E.versionOpts(c.version, c.over || {}), n || 2); }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* a row whose switch cannot change the options (normalize would flip it back) is not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n);
    return a[h[0]] === b[h[0]];
  }
  function choiceLabel(key, c, n, version) {
    if (key === "decks" && c === "auto") return "Auto (" + plural(E.deckCount({ version: version, decks: "auto" }, n), "deck") + ")";
    return String(c);
  }
  /* the rows api.rules draws: the engine's House rows for this Version, player count and rules. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  function seatCount(api) { return clamp(api.players(), 2, 8); }
  /* ---------- brief 79: Party save and continue ----------
     snap = {v:1, G: the engine state (plain JSON)}. The game is kept after every move (and between rounds), once the move has been played out on the table. unpackSave() checks a snap STRICTLY and THROWS on
     anything damaged, old, for another game or impossible (the cards must add up, the seats to the table, the rules to the lobby's, the engine's own check); the host turns a throw into "could not be loaded".
     Nothing here touches the DOM. */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  function isInt(x) { return isNum(x) && Math.floor(x) === x; }
  function kind(x) { return x === null ? "null" : Array.isArray(x) ? "array" : typeof x; }
  function bad(why) { throw new Error("Crazy 8s save refused: " + why); }
  function packSave(G) { return { v: SAVEV, G: clone(G) }; }
  function textOf(sn) { var G = sn && sn.G; return "round " + ((G && G.round) | 0) + (G && G.ph === "between" ? ", between rounds" : ""); }
  function unpackSave(sn, n, cfg) {
    if (!sn || typeof sn !== "object" || Array.isArray(sn)) bad("no data");
    if (sn.v !== SAVEV) bad("old format");
    if (!sn.G || typeof sn.G !== "object" || Array.isArray(sn.G)) bad("no game");
    var G = null, i, k; try { G = clone(sn.G); } catch (e) { bad("unreadable"); }
    if (G.id !== "crazy8s") bad("not a Crazy 8s game");
    if (G.over !== false) bad("a finished game");
    if (!isInt(n) || n < 2 || n > 8 || G.n !== n || !Array.isArray(G.players) || G.players.length !== n) bad("seats");
    if (!G.o || typeof G.o !== "object" || Array.isArray(G.o)) bad("rules");
    var want = eff(cfg || defaults(), n);   // the rules the lobby showed = the rules the saved game was played with
    var ks = {}; for (k in want) ks[k] = 1; for (k in G.o) ks[k] = 1;
    for (k in ks) if (JSON.stringify(want[k]) !== JSON.stringify(G.o[k])) bad("rules differ: " + k);
    // the shape: every field of a fresh game of this table is there with the same kind of value (null in the fresh game = anything)
    var tp = []; for (i = 0; i < n; i++) tp.push({ name: "x", human: false, skill: null, color: null });
    var T = E.newGame(clone(want), tp, 1);
    for (k in T) { if (!(k in G)) bad("missing " + k); if (T[k] !== null && kind(G[k]) !== kind(T[k])) bad("wrong kind: " + k); }
    for (i = 0; i < n; i++) { var p = G.players[i], tpl = T.players[0]; if (!p || typeof p !== "object" || Array.isArray(p)) bad("player"); for (k in tpl) { if (!(k in p)) bad("player field " + k); if (tpl[k] !== null && kind(p[k]) !== kind(tpl[k])) bad("player field kind " + k); } if (typeof p.name !== "string" || p.name.length > 80 || typeof p.human !== "boolean") bad("player"); }
    if (!isInt(G.rs) || G.rs < 0 || G.rs > 4294967295 || !isInt(G.round) || G.round < 0 || G.round > 1e5 || !isInt(G.turns) || G.turns < 0 || !isInt(G.dealer) || G.dealer < 0 || G.dealer >= n || !isInt(G.cur) || G.cur < 0 || G.cur >= n) bad("counters");
    if (["play", "name", "between"].indexOf(G.ph) < 0) bad("phase");
    if (G.nd !== E.deckCount(want, n) || G.total !== 52 * G.nd || G.per !== E.dealCount(want, n)) bad("decks");
    if (!isInt(G.first) || G.first < 0 || G.first >= n || !isInt(G.nx) || G.nx < 0 || G.nx >= n || !isInt(G.bur) || G.bur < 0 || !isInt(G.dn) || G.dn < 0 || !isInt(G.dc) || !isInt(G.sx) || !isInt(G.pend) || G.pend < 0 || typeof G.vol !== "boolean") bad("counters");
    if (G.log.length > 60) bad("log");
    G.log.forEach(function (e) { if (!e || typeof e !== "object") bad("log"); });
    if (G.tot.length !== n) bad("scores");
    var ai = G.ai; if (ai !== undefined && ai !== null) { if (typeof ai !== "object" || Array.isArray(ai) || typeof ai.b !== "object" || !ai.b || Array.isArray(ai.b)) bad("computers' notes"); for (k in ai.b) if (!isInt(+k) || +k < 0 || +k >= n || !ai.b[k] || typeof ai.b[k] !== "object") bad("computers' notes"); }
    var errs; try { errs = E.check(G); } catch (e) { bad("unreadable: " + String(e && e.message || e)); }
    if (errs && errs.length) bad("cards do not add up: " + errs[0]);
    return { G: G };
  }
  /* the OLD private autosave {v:1, G, t} as the host's saved game, or null when it cannot be used */
  function convertOld(old, colors) {
    try {
      if (!old || old.v !== SAVEV || !old.G || old.G.id !== "crazy8s" || old.G.over || !Array.isArray(old.G.players) || !old.G.o) return null;
      var G = old.G, n = G.players.length; if (n < 2 || n > 8 || G.n !== n || !colors || n > colors.length) return null;
      var cfg = { version: G.o.version, over: {}, cpu: G.players.some(function (p) { return p && p.skill === "expert"; }) ? "expert" : "skill" }, base = E.defaultOpts(), bo = eff({ version: G.o.version, over: {}, cpu: "skill" }, n);
      Object.keys(base).forEach(function (k) { if (k !== "version" && k in G.o && JSON.stringify(G.o[k]) !== JSON.stringify(bo[k])) cfg.over[k] = G.o[k]; });   // only what differs from the Version's own rules
      var sn = packSave(G); unpackSave(sn, n, cfg);
      var cs = G.players.map(function (p) { return p && p.color; }), seatColors = cs.every(function (c, i) { return typeof c === "string" && colors.indexOf(c) >= 0 && cs.indexOf(c) === i; }) ? cs : colors.slice(0, n);   // the seats' own colours when they are the game's, else the first n
      var sk = G.players.map(function (p) { return p && p.skill; }).filter(function (x) { return x === "easy" || x === "medium" || x === "hard"; })[0] || "medium";
      return { ts: isNum(+old.t) && +old.t > 0 ? +old.t : Date.now(), gv: SAVEV, title: "Crazy 8s", vname: versionName(cfg), prog: textOf(sn),
        seats: G.players.map(function (p, i) { return { c: seatColors[i], name: String(p.name || "Player " + (i + 1)), human: !!p.human }; }), cfg: { pg: cfg }, speed: "medium", skill: sk === "medium" ? "normal" : sk, snap: sn };
    } catch (e) { return null; }
  }
  /* one Continue offer only: a game saved by the old private autosave is moved into the host's slot the first time Crazy 8s is picked after this update (when the host has no saved Crazy 8s yet); the old key is
     then removed. If the move fails (storage full) or the save cannot be used, the old key stays untouched (nothing reads it any more). */
  (function adoptOld() {
    try {
      var PS = g.PartySave, ent = PG.get && PG.get(ID); if (!PS || !PS.peek || !PS.put || !ent || !ent.colors || !g.localStorage) return;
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
  function sigOf(t) { return t.map(function (x) { return "|" + x.name; }).join(""); }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = seatCount(api), o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^c8p/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) {
      var dk = E.deckCount(o, n), per = E.dealCount(o, n);
      vd.insertAdjacentHTML("beforeend", " <b>" + n + " at the table:</b> " + esc(E.describe(o, n) + " (" + plural(dk, "deck") + ", " + per + " cards each). " + ((C8.Brain && C8.Brain.NOTE) || "")) +
        " The cards you hold are on your phone only: the TV shows how many each player has, never which.");
    }
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec c8p-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="c8pExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. Expert imagines hundreds of deals before it moves and thinks a little longer. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    // who deals first (brief 124; the solo page has it too): everybody draws a card, or a press picks a seat
    var tb = api.table ? api.table() : [], dl = -1, rsec = el.querySelectorAll(".ps-rules")[1]; tb.forEach(function (x, i) { if (x.c === cfg.dealer) dl = i; });
    if (rsec) rsec.insertAdjacentHTML("afterbegin", '<div class="ps-rule"><span class="bg-tag bg-tag--' + (dl < 0 ? "official" : "house") + '">' + (dl < 0 ? "official" : "house") + '</span><button type="button" class="bg-row aibtn" id="c8pDealer"><span class="bg-row__main"><span class="bg-row__title">Who deals first</span>' +
      '<span class="bg-row__desc">' + (dl < 0 ? "Everybody draws a card and the lowest card deals (Ace is low, a tie draws again). Press OK to pick the first dealer yourself instead." : "No draw: " + esc(tb[dl].name) + " deals the first round. After that the deal goes on as the rules below say.") + '</span></span><span class="bg-sr">: </span><span class="ps-val">' + (dl < 0 ? "Draw a card" : esc(tb[dl].name)) + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>');
    if (api.paintIcons) api.paintIcons(el);
    var db = el.querySelector("#c8pDealer"); if (db) db.onclick = function () { var nx = dl + 1; if (nx >= tb.length) delete cfg.dealer; else cfg.dealer = tb[nx].c; api.redraw(); };
    var eb = el.querySelector("#c8pExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the player count changes in the host's own rows: redraw this box (the deal, the decks, the saved game's seat count)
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

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n < 2 || n > 8) throw new Error("Crazy 8s needs 2 to 8 seats");
    C.injectCSS();
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(60, Math.round(ms * f())); };    // an animation's length
    var dl = function (ms) { return Math.round(ms * f()); };
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__c8p = { plays: 0, draws: 0, penalties: 0, passes: 0, eights: 0, reshuffles: 0, rounds: 0, deals: 0, names: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, asks: 0, rejected: 0, mismatch: 0, mismatchLog: [], saves: 0, events: [], scale: 1, finished: false, resumed: false, keyDeals: 0, E: E, PURE: PURE, sent: [] };

    // ---- the players: seat 0 = bottom, then clockwise (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = cfg.cpu === "expert" || h === "expert" ? "expert" : h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
      return away && k === "easy" ? "medium" : k;
    }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: human ? null : cpuSkill(H.isPhone(c), c), color: c }; }
    var players = SEATS.map(function (s, i) { return playerRec(i); });
    // a phone that is away or that left plays through the Brain: keep the engine's seat records in step with the host
    function syncPlayers() { G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|");
    // brief 79: the host's Save and continue. c8Last = the last kept copy of the game (after the last finished move); a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var c8Last = null;
    if (H.saveable({ gv: SAVEV, snapshot: function () { return c8Last; }, text: function () { return textOf(c8Last); },
      restore: function (sn) { var r = unpackSave(sn, n, cfg); G = r.G; c8Last = packSave(G); } })) {
      resumed = true; stats.resumed = true;
      G.players.forEach(function (p, i) { p.name = players[i].name; p.human = players[i].human; p.skill = players[i].skill; p.color = players[i].color; });
    }
    if (!G) G = E.newGame(eff(cfg, n), players, null, PREV && PREV.sig === sig ? { dealer: PREV.dealer } : ixOf(cfg.dealer) >= 0 ? { dealer: (ixOf(cfg.dealer) - 1 + n) % n } : null);   // brief 124: the lobby's "Who deals first" (the engine gives the deal to the seat after prev.dealer, as the solo page does)
    stats.G = G;
    var O = G.o, version = versionOf(O.version), POWER = O.version === "power", TARGET = E.targetOf(O, n);

    // ---- the TV screen ----
    H.frame('<div class="c8t" id="c8t"><div class="c8t-table bg-frame" id="c8Table" data-stage-solid data-toast-avoid role="img" aria-label="The Crazy 8s table">' +
      '<div id="c8Seats"></div><div class="c8t-cards" id="c8Cards"></div><span class="c8t-lbl" id="c8LblS">Stock</span><span class="c8t-lbl" id="c8LblD">Discard</span><div class="c8t-chips" id="c8Chips"></div>' +
      '<div class="c8t-flash" id="c8Flash"></div><div class="c8t-banner" id="c8Banner" aria-live="polite"><b id="c8BannerT"></b><span id="c8BannerS"></span></div>' +
      '<div class="c8t-over" id="c8Over" role="group" aria-label="Round over: every hand"><div class="c8t-oh"><b id="c8OverT"></b><span id="c8OverS"></span></div><ol class="c8t-ol" id="c8OverL"></ol><div class="c8t-of"><p id="c8OverM"></p><button type="button" class="c8t-deal" id="c8Deal" hidden></button></div></div></div>' +
      '<aside class="c8t-side" aria-label="The score"><div class="c8t-meta"><span class="c8t-chip c8t-chip--v" id="c8Ver"></span><span class="c8t-chip" id="c8Rnd"></span><span class="c8t-chip" id="c8Tgt"></span><span class="c8t-chip" id="c8Dir"></span></div>' +
      '<ol class="c8t-rail" id="c8Rail" aria-label="Match score"></ol><p class="c8t-stat" id="c8Stat" role="status"></p><ol class="c8t-log" id="c8Log" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, GEO = null, seatEls = [], railEls = [], pile = [], stockEl = null, stockUnder = [], stockNEl = null, zTop = 40, bannerTok = 0;
    var DB = PURE.publicOf(G), DT = G.tot.slice(), snaps = [], ROUND = null;
    var busy = false, dealing = false, finished = false, epoch = 0, askSeq = 0, evn = 0, evLine = null, say = null, thinking = -1, dots = 0, dotsT = 0, pushT = 0, askOpen = null;
    var keyDeal = false, keyRes = null, skipDeal = false, tags = {}, tagT = {}, fpShow = !resumed, lastTop = -1;
    $("c8Ver").textContent = version.name;
    $("c8Tgt").textContent = TARGET ? "Play to " + TARGET : "One round";
    H.music(ID);   // crazy8s/music.js: the solo page's own style
    var ZERO = { x: 0, y: 0, r: 0, k: 1 };
    var UNDER = [{ dx: 0, dy: 0, r: 0 }, { dx: -.08, dy: .035, r: -7 }, { dx: .07, dy: .06, r: 6 }];   // the discard pile: the top card and two under it (public cards)

    // ---- table drawing (poses, flights) ----
    function T(p) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + (p.r || 0) + "deg) scale(" + (p.k == null ? 1 : p.k) + ")"; }
    function place(el, p) { el._p = p; el.style.transform = T(p); }
    function move(el, p, ms, o) {
      o = o || {}; var from = el._p || p; place(el, p);
      if (o.front) el.style.zIndex = ++zTop;
      if (calm() || !el.animate || !ms) return Promise.resolve();
      var kf = [{ transform: T(from) }, { transform: T(p) }];
      if (o.lift) { var m = { x: (from.x + p.x) / 2, y: (from.y + p.y) / 2 - (GEO ? GEO.ch * .14 : 10), r: p.r, k: (p.k == null ? 1 : p.k) * 1.08 }; kf = [{ transform: T(from) }, { transform: T(m), offset: .5 }, { transform: T(p) }]; }
      try { return el.animate(kf, { duration: ms, delay: o.delay || 0, easing: "cubic-bezier(.22,.7,.2,1)", fill: "backwards" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function flipUp(el, id, ms) {
      if (id != null) C.setFace(el, id);
      el.classList.add("is-up");
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.firstElementChild.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }], { duration: ms, easing: "cubic-bezier(.3,.6,.25,1)" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function newCard(id, up, pose) { var el = C.tableCard(id, up); el.style.zIndex = ++zTop; $("c8Cards").appendChild(el); place(el, pose); return el; }
    function seatPose(s) {   // where a card leaves a hand / arrives: the middle of that seat's fan of backs
      if (!GEO || !seatEls[s]) return ZERO;
      var fan = seatEls[s].querySelector(".c8t-fan"), r = fan.getBoundingClientRect(), tr = $("c8Table").getBoundingClientRect(), k = r.height / GEO.ch;
      return { x: r.left - tr.left + r.width / 2 - GEO.cw / 2, y: r.top - tr.top + r.height / 2 - GEO.ch / 2, r: 0, k: k };
    }
    function topPose(i) { var u = UNDER[i || 0], p = GEO ? GEO.pTop : ZERO; return { x: p.x + u.dx * (GEO ? GEO.cw : 0), y: p.y + u.dy * (GEO ? GEO.cw : 0), r: u.r, k: 1 }; }

    // ---- the table geometry: a ring of seat plates (seat 0 at the bottom, then clockwise), the biggest centre that fits between them ----
    var SIZES = [[13.2, 4.4, 0, 6], [12.2, 4.3, 0, 5], [11.6, 4.4, 0, 6], [10.6, 4.1, 0, 5], [9.6, 4.1, 0, 5], [8.4, 3.8, 0, 4], [7.4, 3.5, 0, 3], [5.4, 3.3, 1, 3], [4.4, 3, 1, 2], [3.6, 2.8, 1, 2]];   // plate width, height (rem), mini (no name), the most backs in the fan
    function ring(cnt, Wd, Ht, pw, ph, pad) {
      var ov = remPx() * .8, rx = (Wd - pw) / 2 - pad, ry = (Ht - ph - ov) / 2 - pad, out = [], i;   // ov: the card count hangs under a plate: the bottom plate keeps it on the felt
      var sq = function (v) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), .3); };   // a squarer ring: the plates stand nearer the corners, the middle stays free for big piles
      for (i = 0; i < cnt; i++) { var a = Math.PI + i * 2 * Math.PI / cnt, x = Wd / 2 + rx * sq(Math.sin(a)), y = (Ht - ov) / 2 - ry * sq(Math.cos(a)); out.push({ x: x - pw / 2, y: y - ph / 2, w: pw, h: ph }); }
      return out;
    }
    function hits(a, b, gp) { return a.x < b.x + b.w + gp && b.x < a.x + a.w + gp && a.y < b.y + b.h + gp && b.y < a.y + a.h + gp; }
    function platesOk(rects, gp, Wd, Ht) {
      for (var i = 0; i < rects.length; i++) { var r = rects[i]; if (r.x < -1 || r.y < -1 || r.x + r.w > Wd + 1 || r.y + r.h > Ht + 1) return false; for (var j = i + 1; j < rects.length; j++) if (hits(r, rects[j], gp)) return false; }
      return true;
    }
    function fitCentre(rects, Wd, Ht, rem, dy) {
      var cx = Wd / 2, cy = Ht / 2 + (dy || 0), gp = rem * .25, hi = Math.floor(rem * 9.6), lo = Math.floor(rem * 2.4), lblH = rem * 1.2, chipH = rem * 2.3, banH = rem * 5.4, cw, r;
      function dims(c) { var ch = c * 1.42, gap = c * .55, W = c * 2 + gap, total = lblH + ch + chipH + banH; return { cw: c, ch: ch, gap: gap, W: W, total: total, y0: cy - total / 2 }; }
      for (cw = hi; cw >= lo; cw -= 2) {
        var d = dims(cw), bw = Math.max(d.W + cw * .5, rem * 16);
        var A = { x: cx - d.W / 2 - cw * .15, y: d.y0, w: d.W + cw * .3, h: lblH + d.ch + chipH }, B2 = { x: cx - bw / 2, y: d.y0 + lblH + d.ch + chipH, w: bw, h: banH }, ok = true;
        if (A.x < 0 || A.x + A.w > Wd || d.y0 < 0 || d.y0 + d.total > Ht) ok = false;
        for (r = 0; ok && r < rects.length; r++) if (hits(A, rects[r], gp) || hits(B2, rects[r], gp)) ok = false;
        if (ok) { d.ok = true; d.lblH = lblH; d.chipH = chipH; d.banH = banH; return d; }
      }
      var d2 = dims(lo); d2.ok = false; d2.lblH = lblH; d2.chipH = chipH; d2.banH = banH; return d2;
    }
    var DYS = [0, .05, -.05, .1, -.1, .15, -.15];
    function bestCentre(rects, Wd, Ht, rem) {
      var fb = null, q;
      for (q = 0; q < DYS.length; q++) { var gg = fitCentre(rects, Wd, Ht, rem, Math.round(DYS[q] * Ht)); if (!fb || (gg.ok && !fb.ok) || (gg.ok === fb.ok && gg.cw > fb.cw + 1)) fb = gg; }
      return fb;
    }
    function layout() {
      var t = $("c8Table"), Wd = t.clientWidth, Ht = t.clientHeight;
      if (!G || !Wd || !Ht) return false;
      var rem = remPx(), pad = Math.round(rem * .35), good = rem * 6.8, best = null, pick = null, k;   // the piles as big as the table allows (the CEO: "they should be bigger")
      for (k = 0; k < SIZES.length; k++) {
        var sz = SIZES[k], pw = Math.round(rem * sz[0]), ph = Math.round(rem * sz[1]), rects = ring(n, Wd, Ht, pw, ph, pad);
        if (!platesOk(rects, rem * .2, Wd, Ht)) continue;
        var ff = bestCentre(rects, Wd, Ht, rem), cand = { pw: pw, ph: ph, mini: !!sz[2], kmax: sz[3], rects: rects, f: ff };
        if (!best || (ff.ok && !best.f.ok) || (ff.ok === best.f.ok && ff.cw > best.f.cw)) best = cand;
        if (ff.ok && ff.cw >= good) { pick = cand; break; }
      }
      var L = pick || best;
      if (!L) { var z = SIZES[SIZES.length - 1], pw2 = Math.round(rem * z[0]), ph2 = Math.round(rem * z[1]), r2 = ring(n, Wd, Ht, pw2, ph2, pad); L = { pw: pw2, ph: ph2, mini: true, kmax: z[3], rects: r2, f: bestCentre(r2, Wd, Ht, rem) }; }
      var d = L.f, cx = Wd / 2, top = d.y0 + d.lblH;
      GEO = { W: Wd, H: Ht, rem: rem, pw: L.pw, ph: L.ph, mini: L.mini, kmax: L.kmax, cw: d.cw, ch: d.ch, gap: d.gap, cx: cx, rects: L.rects, y0: d.y0, lblY: d.y0, cardTop: top, chipY: top + d.ch + rem * .35, banY: top + d.ch + d.chipH + d.banH / 2,
        pStock: { x: cx - d.gap / 2 - d.cw, y: top, r: 0, k: 1 }, pTop: { x: cx + d.gap / 2, y: top, r: 0, k: 1 } };
      seatEls.forEach(function (el, s) {
        var r = L.rects[s]; el.style.left = Math.round(r.x) + "px"; el.style.top = Math.round(r.y) + "px"; el.style.width = r.w + "px"; el.style.height = r.h + "px";
        el.style.setProperty("--sw", ((r.h - rem * .6) / 1.42).toFixed(1) + "px"); el.classList.toggle("is-mini", L.mini);
        var fan = el.querySelector(".c8t-fan"); if (fan) fan._c = -1; el._kfit = 0;
      });
      var pz = Math.min(Wd * .23, rem * 8.5); t.classList.toggle("no-prop", L.rects.some(function (r) { return hits(r, { x: Wd * .988 - pz, y: Ht * .985 - pz, w: pz, h: pz }, 0); }));   // the chips in the corner (ui/cards-photo.js) never show through a plate
      $("c8Cards").style.setProperty("--cw", d.cw + "px");
      var ls = $("c8LblS"), ld = $("c8LblD"), ch = $("c8Chips"), bn = $("c8Banner");
      ls.style.left = Math.round(GEO.pStock.x + d.cw / 2) + "px"; ls.style.top = Math.round(d.y0) + "px";
      ld.style.left = Math.round(GEO.pTop.x + d.cw / 2) + "px"; ld.style.top = Math.round(d.y0) + "px";
      ch.style.left = Math.round(cx) + "px"; ch.style.top = Math.round(GEO.chipY) + "px";
      var bt = GEO.banY - d.banH / 2, bb = GEO.banY + d.banH / 2, lo2 = 0, hi2 = Wd;
      L.rects.forEach(function (r) { if (r.y < bb + 2 && r.y + r.h > bt - 2) { if (r.x + r.w / 2 < cx) lo2 = Math.max(lo2, r.x + r.w + rem * .25); else hi2 = Math.min(hi2, r.x - rem * .25); } });
      var bwid = Math.round(Math.max(rem * 9, Math.min(Wd * .94, rem * 24, 2 * Math.min(cx - lo2, hi2 - cx))));
      bn.style.left = Math.round(cx) + "px"; bn.style.top = Math.round(GEO.banY) + "px"; bn.style.maxWidth = bwid + "px"; bn.style.setProperty("--bw", bwid + "px");
      sizeRail();
      return true;
    }
    function sizeRail() {
      /* the rail's rows share what the chips, the status line and the log leave of the side column (8 players still fit) */
      var rail = $("c8Rail"); if (!rail || !rail.parentNode) return; var rem = remPx(), side = rail.parentNode, A = side.getBoundingClientRect(), others = 0, k = 0;
      [].forEach.call(side.children, function (ch) { k++; if (ch !== rail) others += ch.getBoundingClientRect().height; });
      var room = (A.height - others - (k - 1) * rem * .75 - rem * 1.1 - (n - 1) * rem * .2) / n, v = Math.floor(clamp(room, rem * 1.7, rem * 2.8)) + "px";
      if (rail.style.getPropertyValue("--rh") !== v) rail.style.setProperty("--rh", v);
    }

    // ---- the seats: a fan of card BACKS and a count (the hand itself is never drawn here) ----
    function tok(s) { return esc((G.players[s].name.trim().charAt(0) || "?").toUpperCase()); }
    function buildSeats() {
      var box = $("c8Seats"); box.innerHTML = ""; seatEls = [];
      G.players.forEach(function (p, s) {
        var el = document.createElement("div"); el.className = "c8t-seat"; el.setAttribute("data-s", s); el.setAttribute("style", H.seatStyle(hex(s)));
        el.innerHTML = '<span class="c8t-fan" aria-hidden="true" style="--k:1"></span><span class="c8t-who"><span class="c8t-nm"><span class="c8t-name"></span><span class="c8t-cpu"></span></span><span class="c8t-sub"></span></span><span class="bg-token c8t-tkm" aria-hidden="true"></span>';
        box.appendChild(el); seatEls.push(el);
      });
      var rail = $("c8Rail"); rail.innerHTML = ""; railEls = [];
      G.players.forEach(function (p, s) {
        var li = document.createElement("li"); li.setAttribute("data-s", s); li.setAttribute("style", H.seatStyle(hex(s)));
        li.innerHTML = '<span class="c8t-rk"></span><span class="bg-token" aria-hidden="true"></span><span class="c8t-rnm"></span><span class="c8t-rv"></span><span class="c8t-bar" aria-hidden="true"><i></i></span>';
        rail.appendChild(li); railEls.push(li);
      });
      names();
    }
    function names() {
      var B = BG();
      G.players.forEach(function (p, s) {
        var el = seatEls[s], li = railEls[s], c = colorOf(s), cpu = !H.isPhone(c);
        if (el) { el.querySelectorAll(".bg-token").forEach(function (t) { t.innerHTML = tok(s); }); el.querySelector(".c8t-name").textContent = p.name; el.querySelector(".c8t-cpu").innerHTML = cpu && B && B.icon ? B.icon("cpu") : ""; }
        if (li) { li.querySelector(".bg-token").innerHTML = tok(s); li.querySelector(".c8t-rnm").innerHTML = esc(p.name) + (cpu && B && B.icon ? B.icon("cpu") : ""); }
      });
    }
    function turnSeat() { if (G.over || dealing || fpShow) return -1; return busy ? DB.cur : E.turnOf(G); }
    function subText(s) {
      var c = colorOf(s), away = H.isAway(c) && H.isPhone(c);
      if (G.over || fpShow) return "";
      if (tags[s]) return tags[s];
      if (say && say.s === s) return "“" + say.text + "”";
      if (dealing) return s === G.dealer ? "Dealer" : "";
      if (!busy && G.ph === "between") return s === G.nx ? "Deals next" : "";
      if (DB.cnt[s] === 1) return "Last card!";
      var cur = turnSeat();
      if (cur === s && !busy) {
        if (thinking === s) return "Thinking" + ".....".slice(0, dots % 4);
        if (G.ph === "name") return "Names the suit";
        if (away) return "Away · the computer plays";
        if (DB.pend > 0) return "Draw " + DB.pend + " or play a Two";
        return "Plays now";
      }
      if (away) return "Away";
      return s === G.dealer && G.turns === 0 ? "Dealer" : "";
    }
    function paintFan(s) {
      var el = seatEls[s]; if (!el) return;
      var fan = el.querySelector(".c8t-fan"), cnt = DB.cnt[s], kmax = GEO ? GEO.kmax : 4, k = Math.max(1, Math.min(cnt, kmax, el._kfit || 99));
      if (fan._c === cnt && fan._k === k) return; fan._c = cnt; fan._k = k;
      var h = "", i; for (i = 0; i < k; i++) h += C.backHTML({ attrs: 'style="--i:' + i + '"' });
      fan.style.setProperty("--k", k); fan.classList.toggle("is-empty", cnt === 0); fan.classList.toggle("is-pre", cnt === 0 && (dealing || fpShow));
      fan.innerHTML = h + '<b class="c8t-n" data-n="' + cnt + '">' + cnt + "</b>";
    }
    /* the whole name on a seat plate (never "Kathle..."): fewer backs in its fan until the name and the line under it fit (the badge still counts the cards) */
    function fitSeat(s) {
      var el = seatEls[s], fan = el && el.querySelector(".c8t-fan"); if (!fan) return;
      var over = function () { return [].some.call(el.querySelectorAll(".c8t-name,.c8t-sub"), function (t) { return t.textContent && t.scrollWidth > t.clientWidth; }); };   // (even one pixel over shows the dots)
      while (fan._k > 1 && over()) { el._kfit = fan._k - 1; fan._c = -1; paintFan(s); }
    }
    function bumpCount(s) { var el = seatEls[s] && seatEls[s].querySelector(".c8t-n"); if (!el || calm() || !el.animate) return; try { el.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)", offset: .4 }, { transform: "scale(1)" }], { duration: sp(300), easing: "ease-out" }); } catch (e) { } }
    function renderSeats() {
      var cur = turnSeat();
      G.players.forEach(function (p, s) {
        var el = seatEls[s]; if (!el) return;
        paintFan(s);
        var sub = subText(s); el.querySelector(".c8t-sub").textContent = sub; fitSeat(s);
        var winner = !!(ROUND && ROUND.on && ROUND.winners.indexOf(s) >= 0), last = DB.cnt[s] === 1 && !G.over && !dealing && !fpShow && !winner;
        el.classList.toggle("is-turn", cur === s && !(ROUND && ROUND.on));
        el.classList.toggle("is-last", last);
        el.classList.toggle("is-win", winner || !!(G.over && G.winners.indexOf(s) >= 0));
        el.classList.toggle("is-bad", !!tags[s] && /^Draws|^Missed|^Skipped/.test(tags[s]));
        el.classList.toggle("is-dealer", s === G.dealer && !G.over && !fpShow);
        el.setAttribute("aria-label", p.name + ", " + plural(DB.cnt[s], "card") + (sub ? ", " + sub : ""));
      });
    }
    function tag(s, text, ms) { tags[s] = text; clearTimeout(tagT[s]); tagT[s] = setTimeout(function () { if (tags[s] === text) { delete tags[s]; if (H.live()) renderSeats(); } }, dl(ms || 1800)); renderSeats(); }
    // ---- the match score rail (places 1..N by score; the display score changes when the round-over screen shows it) ----
    function railRows() {
      var win = O.scoring === "winner", rows = G.players.map(function (p, s) { return { s: s, t: DT[s] }; });
      rows.sort(function (a, b) { return (win ? b.t - a.t : a.t - b.t) || a.s - b.s; });
      rows.forEach(function (r, i) { r.place = (i > 0 && rows[i - 1].t === r.t) ? rows[i - 1].place : i + 1; });
      return rows;
    }
    function renderRail() {
      if (!G || !railEls.length) return;
      var rows = railRows(), ul = $("c8Rail"), B = BG(), before = railEls.map(function (li) { return li.getBoundingClientRect(); }), moved = false, cur = turnSeat(), top = Math.max.apply(null, DT.concat([1]));
      rows.forEach(function (r, i) {
        var li = railEls[r.s];
        li.querySelector(".c8t-rk").textContent = String(r.place);
        li.querySelector(".c8t-rv").textContent = String(r.t) + (O.scoring === "winner" ? " pts" : " pts");
        li.querySelector(".c8t-bar > i").style.transform = "scaleX(" + Math.min(1, r.t / (TARGET || top)).toFixed(3) + ")";
        li.classList.toggle("is-turn", cur === r.s);
        li.setAttribute("aria-label", r.place + ": " + G.players[r.s].name + ", " + r.t + " points");
        if (ul.children[i] !== li) { ul.insertBefore(li, ul.children[i] || null); moved = true; }
      });
      if (moved && B && B.flip && !calm()) railEls.forEach(function (li, s) { try { B.flip(li, before[s], { ms: sp(320) }); } catch (e) { } });
    }
    function renderLog() { var l = $("c8Log"); if (l) l.innerHTML = (typeof logShown === "undefined" ? [] : logShown).slice(n >= 7 ? -1 : n >= 5 ? -2 : -3).map(function (t) { return "<li>" + C.pipText(esc(t)) + "</li>"; }).join(""); }
    function chips() {
      $("c8Rnd").textContent = "Round " + G.round;
      var dr = $("c8Dir"), clock = DB.dir > 0;
      if (POWER && n > 2) { var t = clock ? "Clockwise" : "Counter-clockwise"; if (dr._t !== t) { dr._t = t; dr.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (clock ? "" : ' style="transform:scaleX(-1)"') + '><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.2h-4.2"/></svg>' + t; } }
      else if (dr.textContent) { dr._t = ""; dr.textContent = ""; }
      // the suit in force: its symbol AND its word (never colour alone); gold when an 8 named it
      var ch = $("c8Chips"), named = !!(DB.top != null && DB.top >= 0 && E.rank(DB.top) === 8 && !fpShow), html = "";
      if (!busy && !dealing && !fpShow && G.ph === "name") html += '<span class="c8t-sc is-named" id="c8SuitC">The 8: the dealer names the suit</span>';
      else if (!dealing && !fpShow && !holdChip && DB.top != null && DB.top >= 0 && DB.pn > 0) html += '<span class="c8t-sc' + (named ? " is-named" : "") + '" id="c8SuitC">' + (named ? "A wild 8 · " : "Suit · ") + C.suitHTML(DB.sx) + "</span>";
      if (DB.pend > 0 && !dealing) html += '<span class="c8t-sc is-bad" id="c8PendC">Draw ' + DB.pend + " or play a Two</span>";
      if (ch._h !== html) { ch._h = html; ch.innerHTML = html; }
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
      var p = GEO.pStock; [2, 1].forEach(function (k) { var u = newCard(null, false, { x: p.x + GEO.cw * .028 * k, y: p.y + GEO.cw * .03 * k, r: 0, k: 1 }); u.style.zIndex = 5 - k; stockUnder.push(u); });
      stockEl = newCard(null, false, p); stockEl.style.zIndex = 9;
      stockNEl = document.createElement("b"); stockNEl.className = "c8t-stock-n"; stockNEl.style.left = Math.round(p.x + GEO.cw / 2) + "px"; stockNEl.style.top = Math.round(p.y + GEO.ch / 2) + "px"; stockNEl.style.zIndex = 30; $("c8Cards").appendChild(stockNEl);
      paintStock();
    }
    // ---- the discard pile: the top card and two under it (all public) ----
    function clearPile() { pile.forEach(function (x) { x.el.remove(); }); pile = []; }
    function renderPile() {
      clearPile(); if (!G || !GEO) return;
      var ids = G.pile.slice(-3), m = ids.length, j;
      for (j = 0; j < m; j++) { var depth = m - 1 - j, el = newCard(ids[j], true, topPose(depth)); el.style.zIndex = 10 + j; pile.push({ el: el, id: ids[j] }); }
      lastTop = pile.length ? pile[pile.length - 1].id : -1;
    }
    function verifyPile() { var top = E.topOf(G); if (!pile.length || pile[pile.length - 1].id !== top || pile.length !== Math.min(3, G.pile.length)) renderPile(); }
    function repose(ms) { var m = pile.length; pile.forEach(function (x, i) { x.el.style.zIndex = 10 + i; move(x.el, topPose(m - 1 - i), ms); }); }

    // ---- banners and effects (never a toast over the table) ----
    /* kind: "" (gold), "bad" (a penalty), "calm" (a plain notice). A newer banner replaces the one on screen. Every banner is also the phones' "last event" line. */
    async function banner(title, sub, ms, kind, noLine) {
      var b = $("c8Banner"); if (!b) return; var tk = ++bannerTok;
      if (!noLine) { evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon(); }
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("c8BannerT").innerHTML = C.pipText(esc(title)); $("c8BannerS").textContent = sub || "";
      b.className = "c8t-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1.06)", offset: .16 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .26 }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .84 }, { opacity: 0, transform: "translate(-50%,-50%) scale(.96)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(title, sub, ms, kind, noLine) { banner(title, sub, ms, kind, noLine); }
    function flash() { var fl = $("c8Flash"); if (calm() || !fl.animate) return; try { fl.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: sp(700), easing: "ease-out" }); } catch (e) { } }
    function pulseEl(el) { if (!el || calm() || !el.animate) return; try { el.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: .4 }, { transform: "scale(1)" }], { duration: sp(360), easing: "ease-out" }); } catch (e) { } }
    function statusLine() {
      if (fpShow) return "Deciding who deals…";
      if (dealing) return nm(G.dealer) + " deals " + plural(G.per, "card") + " each";
      if (G.over) return G.winners.length > 1 ? "A tie at the top" : nm(G.winner) + " wins the match!";
      if (G.ph === "between") return ROUND && ROUND.on ? "Round " + G.round + " is over" : "Round over";
      var s = E.turnOf(G), c = colorOf(s);
      if (busy) return DB.cur >= 0 ? nm(DB.cur) + " is playing" : "";
      if (G.ph === "name") return H.isHuman(c) ? nm(s) + ": name the suit on your phone" : nm(s) + " names the suit";
      if (H.isHuman(c)) return nm(s) + ": " + (DB.pend > 0 ? "play a Two or draw " + DB.pend : "play a card on your phone");
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is thinking");
    }
    function setStatus() { var st = statusLine(); $("c8Stat").textContent = st; H.status(esc(st)); sizeRail(); }
    function sync() { if (!G || !GEO) return; renderSeats(); renderRail(); renderLog(); chips(); paintStock(); setStatus(); }

    // ---- what the phones may know: a snapshot per seat, taken when the table shows the position (never earlier) ----
    var logShown = [], holdChip = false, dealTok = 0, flyEls = [], sayT = 0, tvDeal = false, dealResolve = null, dealPressed = false, lastTurn = -2, askKind = "", closing = false, GL = ["♠", "♥", "♦", "♣"];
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
      var X = xFor(); X.k = epoch + ":" + askSeq; X.ask = kind || null; X.deal = fpShow || dealing;
      return PURE.viewFor(snaps[i], X);
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }
    /* a finished move (played out on the table, nothing flying) or the start of a round: a plain copy goes to the host, which writes it soon (and at once for Save and quit) */
    function saveLive() {
      if (!H.live() || !G || G.over) return;
      c8Last = packSave(G); stats.saves++; H.turnDone();
    }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; renderSeats(); }, 380); renderSeats(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function clearTags() { tags = {}; Object.keys(tagT).forEach(function (k) { clearTimeout(tagT[k]); }); tagT = {}; }
    function repaintTable() { layout(); buildStock(); renderPile(); G.players.forEach(function (p, s) { paintFan(s); fitSeat(s); }); sync(); }

    // ---- flights and steps ----
    function flipDown(el, ms) {
      el.classList.remove("is-up");
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.firstElementChild.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }], { duration: ms, easing: "ease-in-out" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    /* a card BACK from the stock to a seat's fan (a draw, a penalty, the deal): never a face */
    function flyBack(s, ms, delay) {
      if (!GEO) return Promise.resolve();
      var el = newCard(null, false, GEO.pStock); el.style.zIndex = ++zTop; flyEls.push(el);
      var p = seatPose(s);
      return move(el, p, ms, { lift: true, front: true, delay: delay || 0 }).then(function () { el.remove(); var k = flyEls.indexOf(el); if (k >= 0) flyEls.splice(k, 1); });
    }
    function killFlyers() { flyEls.forEach(function (el) { el.remove(); }); flyEls = []; }
    function bump(s) { var el = seatEls[s]; if (el) pulseEl(el); }
    async function doStep(st, nx, pv) {
      var s = st.s, who = s != null && s >= 0 && G.players[s] ? nm(s) : "";
      switch (st.k) {
        case "play": {
          stats.plays++; var eight = E.rank(st.c) === 8; if (eight) { stats.eights++; holdChip = true; }
          zTop = 40;
          var el = newCard(st.c, false, seatPose(s)), old = pile.slice();
          applyStep(DB, st); paintFan(s); bumpCount(s); renderSeats(); chips();
          H.sfx(eight ? "place" : "card");
          old.forEach(function (x, i) { var depth = old.length - i; if (depth > 2) x.el.style.opacity = "0"; else move(x.el, topPose(depth), sp(420)); });
          var ms = sp(560);
          await Promise.all([move(el, topPose(0), ms, { lift: true, front: true }), flipUp(el, null, ms)]);
          old.forEach(function (x, i) { if (old.length - i > 2) x.el.remove(); });
          pile = old.filter(function (x, i) { return old.length - i <= 2; }); pile.push({ el: el, id: st.c });
          pile.forEach(function (x, i) { x.el.style.zIndex = 10 + i; });
          return;
        }
        case "suit": {
          stats.names++; applyStep(DB, st); holdChip = false; chips(); pulseEl($("c8SuitC")); H.sfx("coin");
          bannerNB(GL[st.x] + " " + PURE.SN[st.x], who + " names the suit", sp(1500), "", true);
          await wait(950); return;
        }
        case "reshuffle": {
          stats.reshuffles++; H.sfx("slide");
          var under = pile.slice(0, -1);
          bannerNB("The stock is shuffled", "the discards are the new stock", sp(1700), "calm", true);
          await Promise.all(under.map(function (x, k) { return Promise.all([move(x.el, GEO.pStock, sp(520), { delay: k * sp(90) }), flipDown(x.el, sp(520))]).then(function () { x.el.remove(); }); }));
          pile = pile.slice(-1);
          applyStep(DB, st); paintStock(); pulseEl(stockNEl); renderSeats();
          await wait(380); return;
        }
        case "draw": {
          stats.draws++; H.sfx("draw");
          await flyBack(s, sp(520));
          if (!H.live()) return;
          applyStep(DB, st); paintFan(s); bumpCount(s); paintStock(); renderSeats();
          await wait(160); return;
        }
        case "penalty": {
          stats.penalties++; H.sfx("draw");
          var k = Math.min(st.n, 8), fl = [], q;
          for (q = 0; q < k; q++) fl.push(flyBack(s, sp(460), q * sp(110)));
          bannerNB(who + " draws " + PURE.plural(st.n, "card"), (st.n < st.asked ? "all there were" : "") || (nx && nx.k === "skip" ? "and misses a turn" : ""), sp(1700), "bad", true);
          await Promise.all(fl);
          if (!H.live()) return;
          applyStep(DB, st); paintFan(s); bumpCount(s); paintStock(); chips();
          tag(s, "Draws " + st.n, 1800);
          await wait(560); return;
        }
        case "pend": {
          stats.pends++; applyStep(DB, st); chips(); pulseEl($("c8PendC")); H.sfx("bell");
          bannerNB(who + " must draw " + st.n + " or play a Two", "the Twos stack up", sp(1700), "bad", true);
          tag(s, "Draw " + st.n + " or a Two", 2000);
          await wait(900); return;
        }
        case "skip": {
          stats.skips++; tag(s, "Misses a turn", 1800); H.sfx("tick");
          if (!(pv && pv.k === "penalty")) { bannerNB(who + " misses a turn", "skipped by " + nm(st.by), sp(1500), "bad", true); await wait(800); }
          else await wait(200);
          return;
        }
        case "reverse": {
          stats.reverses++; applyStep(DB, st); chips(); H.sfx("slide"); pulseEl($("c8Dir"));
          bannerNB(st.none ? "A reverse, but two play" : "Direction reversed", st.none ? "it does nothing with two players" : (DB.dir > 0 ? "now clockwise" : "now counter-clockwise"), sp(1500), st.none ? "calm" : "", true);
          await wait(850); return;
        }
        case "last": {
          stats.lasts++; H.sfx("bell"); renderSeats(); bump(s);
          bannerNB("Last card!", who + " has one card left", sp(1300), "", true);
          await wait(nx && /^(reverse|skip|pend|penalty)$/.test(nx.k) ? 650 : 950); return;
        }
        case "pass": {
          stats.passes++; tag(s, "Passes", 1500); bannerNB(who + " passes", "nothing to play or draw", sp(1300), "calm", true); await wait(750); return;
        }
        case "blocked": {
          stats.blocked++; bannerNB("Blocked!", "nobody can play and nothing is left to draw", sp(1700), "calm", true); await wait(1100); return;
        }
        case "name": { tag(s, "Names the suit", 2500); bannerNB("The first card is an 8", who + " names the suit", sp(1700), "", true); await wait(900); return; }
        case "roundover": { applyStep(DB, st); return; }
        case "turn": {
          applyStep(DB, st); renderSeats(); renderRail();
          if (st.s !== lastTurn && H.isHuman(colorOf(st.s))) H.sfx("turn");
          lastTurn = st.s; return;
        }
        default: return;
      }
    }
    function verify(label, ev) {
      var diff = PURE.pubDiff(DB, PURE.publicOf(G), G.ph === "play");
      if (diff.length) { stats.mismatch++; stats.mismatchLog.push({ at: label, ev: ev ? ev.map(function (e) { return e.k; }).join(">") : "", diff: diff }); DB = PURE.publicOf(G); renderPile(); buildStock(); G.players.forEach(function (p, s2) { paintFan(s2); }); }
      return !diff.length;
    }

    // ---- the deal of a round: card by card, the starter turned up, then the starter's effect ----
    async function roundStart(ev) {
      dealing = true; skipDeal = false; closeOver(); clearTags(); holdChip = false; var dtok = ++dealTok;
      stats.deals++; stats.rounds = G.round;
      var plan = PURE.startPlan(G, ev), startId = G.pile[0], D0 = plan.D0, i;
      DB = PURE.emptyPub(G); lastTurn = -2; clearPile(); buildStock(); G.players.forEach(function (p, s) { paintFan(s); }); chips(); renderRail(); setStatus(); renderSeats(); pushNow();
      bannerNB("Round " + G.round, nm(G.dealer) + " deals " + PURE.plural(G.per, "card") + " to each player", sp(2000), "calm", true);
      await wait(550);
      var seq = E.dealSeq(G);
      for (i = 0; i < seq.length && !skipDeal; i++) {
        if (!H.live() || dtok !== dealTok) return;
        (function (sd) { DB.sn--; paintStock(); flyBack(sd, sp(380)).then(function () { if (dtok !== dealTok || skipDeal) return; DB.cnt[sd]++; paintFan(sd); }); })(seq[i]);
        if (i % 3 === 0) H.sfx("deal");
        await wait(62);
      }
      if (!skipDeal) await wait(430); else stats.skips2 = (stats.skips2 || 0) + 1;
      if (!H.live() || dtok !== dealTok) return;
      killFlyers();
      DB = PURE.copyPub(D0); DB.top = -1; DB.pn = 0; DB.sn = D0.sn + 1; DB.cur = -1; G.players.forEach(function (p, s) { paintFan(s); }); paintStock();
      if (G.bur > 0) { bannerNB("A wild or power card turned up first", "it is buried in the stock and another is turned", sp(1900), "calm", true); await wait(700); }
      var el = newCard(startId, false, GEO.pStock); el.style.zIndex = ++zTop; DB.sn--; paintStock(); H.sfx("card");
      await Promise.all([move(el, topPose(0), sp(620), { lift: true, front: true }), flipUp(el, null, sp(620))]);
      if (!H.live() || dtok !== dealTok) return;
      el.style.zIndex = 10; pile = [{ el: el, id: startId }];
      DB = PURE.copyPub(D0); paintStock(); chips(); dealing = false; renderSeats();
      var pv = null;
      for (i = 0; i < plan.steps.length; i++) { if (!H.live()) return; await doStep(plan.steps[i], plan.steps[i + 1], pv); pv = plan.steps[i]; }
      DB.cur = G.cur; dealing = false; lastTurn = -2;
      verify("deal", ev);
    }

    // ---- the round-over screen: every hand face up (the one place hands are shown), the points ----
    function closeOver() { var el = $("c8Over"); if (el) el.classList.remove("is-on"); ROUND = null; dealPressed = false; }
    function fitOver() {
      var ol = $("c8OverL"); if (!ol || !ol.children.length) return;
      var rem = remPx(), h = ol.children[0].getBoundingClientRect().height, cw = Math.max(rem * 1.5, Math.min(rem * 3.3, (h - 8) / 1.42));
      ol.style.setProperty("--cw", cw.toFixed(1) + "px");
      [].forEach.call(ol.children, function (li) {
        var oc = li.querySelector(".c8t-oc"), k = oc ? oc.querySelectorAll(".c8f").length : 0; if (k < 2) return;
        var avail = oc.clientWidth, step = Math.min(cw * 1.06, (avail - cw) / (k - 1)); step = Math.max(step, cw * .5);
        li.style.setProperty("--ov", (-(cw - step)).toFixed(1) + "px");
      });
    }
    function showRoundOver(instant) {
      var rd = G.rd; if (!rd || !rd.hands) return;
      var el = $("c8Over"), win = rd.winners, final = G.over, order = [], s, rows = "", k = 0;
      for (s = 0; s < n; s++) order.push(s);
      order.sort(function (a, b) { var wa = win.indexOf(a) >= 0, wb = win.indexOf(b) >= 0; if (wa !== wb) return wa ? -1 : 1; return rd.vals[a] - rd.vals[b] || a - b; });
      order.forEach(function (sd) {
        var hand = PURE.sortHand(rd.hands[sd]), isW = win.indexOf(sd) >= 0, gain = rd.pts[sd], faces = "";
        hand.forEach(function (id, j) { faces += C.faceHTML(id, { cls: "is-sm" + (instant || calm() ? "" : " is-in"), attrs: 'style="--d:' + Math.round((k * 5 + j) * 38 * f()) + '"' }); });
        if (!hand.length) faces = '<span class="c8t-out">Out of cards!</span>';
        rows += '<li class="c8t-or' + (isW ? " is-win" : "") + '" style="' + H.seatStyle(hex(sd)) + '" data-s="' + sd + '" aria-label="' + esc(nm(sd) + ": " + plural(hand.length, "card") + ", " + rd.vals[sd] + " points in hand, " + (gain ? "adds " + gain : "adds nothing")) + '">' +
          '<span class="c8t-on"><span class="bg-token" aria-hidden="true">' + tok2(sd) + "</span><span>" + esc(nm(sd)) + '</span></span><span class="c8t-oc">' + faces + '</span><span class="c8t-ov">' + rd.vals[sd] + "<small>in hand</small></span>" +
          '<span class="c8t-ov' + (gain ? " is-gain" : "") + '">' + (gain ? "+" + gain : "0") + "<small>total " + rd.tot[sd] + "</small></span></li>";
        k++;
      });
      $("c8OverL").innerHTML = rows;
      var title = rd.why === "out" ? nm(rd.winner) + " goes out!" : rd.why === "blocked" ? "Blocked: nobody can play" : "The round is called";
      $("c8OverT").textContent = title;
      $("c8OverS").textContent = "Round " + rd.round + " · " + (O.scoring === "winner" ? "the winner collects the points left in the other hands" : "everyone adds the points in their own hand");
      var dealer = G.nx, msg, btn = $("c8Deal");
      if (final) { msg = (G.winners.length > 1 ? G.winners.map(nm).join(" and ") + " tie for the match at " : nm(G.winner) + " wins the match with ") + G.tot[G.winner] + " points"; btn.hidden = true; }
      else { msg = "Next: " + nm(dealer) + " deals round " + (G.round + 1); btn.hidden = false; btn.textContent = "Deal round " + (G.round + 1); }
      $("c8OverM").textContent = msg;
      el.classList.add("is-on"); ROUND = { on: true, winners: win.slice(), final: final }; dealPressed = false;
      fitOver();
      DT = G.tot.slice(); renderRail(); renderSeats(); setStatus();
      H.sfx(final ? "win" : "coin");
      if (!final && !btn.hidden) { try { btn.focus({ preventScroll: true }); } catch (e) { } }
    }
    function tok2(s) { return tok(s); }
    function pressDeal() {
      if (dealPressed || !ROUND || !ROUND.on || ROUND.final || G.ph !== "between" || busy) return false;
      dealPressed = true; tvDeal = true; stats.keyDeals++;
      if (dealResolve) dealResolve("key");
      if (askOpen != null) { try { H.interrupt(askOpen); } catch (e) { } }
      return true;
    }
    function onKey(e) {
      if (!H.live()) return;
      var k = e.key, kc = e.keyCode, ok = k === "Enter" || k === " " || k === "Spacebar" || kc === 13 || kc === 32 || kc === 23;
      if (!ok) return;
      if (dealing && !skipDeal) { skipDeal = true; stats.keySkips = (stats.keySkips || 0) + 1; e.preventDefault(); e.stopPropagation(); return; }
      if (ROUND && ROUND.on && !ROUND.final && G.ph === "between" && !busy) {
        if (document.activeElement === $("c8Deal")) return;   // the button takes it (its own click)
        e.preventDefault(); e.stopPropagation(); pressDeal();
      }
    }
    document.addEventListener("keydown", onKey, true);
    $("c8Deal").addEventListener("click", function () { pressDeal(); });

    // ---- the moves ----
    function legalHas(s, m) { return E.legal(G, s).some(function (x) { return x.t === m.t && x.c === m.c && x.x === m.x; }); }
    function moveFromData(s, d) {
      if (!d || typeof d !== "object") return null;
      if (d.t === "draw") return { t: "draw", s: s };
      if (d.t === "pass") return { t: "pass", s: s };
      if (d.t === "deal") return { t: "deal", s: s };
      if (d.t === "name" && typeof d.x === "number") return { t: "name", s: s, x: d.x };
      if (d.t === "play" && typeof d.c === "number") { var m = { t: "play", s: s, c: d.c }; if (typeof d.x === "number") m.x = d.x; return m; }
      return null;
    }
    async function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return false; }
      busy = true; epoch++; say = null; clearTimeout(sayT); clearTags();
      var ev = r.ev, ln = PURE.lineFor(ev, nm), line = null;
      try { if (C8.Brain && C8.Brain.react) line = C8.Brain.react(G, ev); } catch (x) { line = null; }
      stats.moves++; stats.events.push(ev.map(function (e) { return e.k; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      try {
        if (m.t === "deal") await roundStart(ev);
        else {
          var steps = PURE.stepsFor(DB, ev), pv = null, i;
          for (i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i], steps[i + 1], pv); pv = steps[i]; }
          verify("move", ev);
        }
      } catch (err) { stats.errors++; if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      holdChip = false; if (ln) evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "" };
      commit(); busy = false;
      if (line && line.text) { say = line; sayT = setTimeout(function () { if (say === line) { say = null; if (H.live()) { renderSeats(); pushSoon(); } } }, dl(3800)); }
      if (G.ph === "between" || (G.over && G.rd && G.rd.hands)) showRoundOver(false);   // the last round of a match is revealed too (then the Victory screen)
      saveLive(); sync(); pushNow();
      return true;
    }
    function pickCpu(s) {
      var BR = C8.Brain, m = null;
      try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
      if (!m || !legalHas(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the deciding runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c);
      var tf = 1; try { if (C8.Brain && C8.Brain.think) tf = C8.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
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
      var ep = epoch; askSeq++; stats.asks++;
      var naming = G.ph === "name";
      H.hint(nm(s) + ": " + (naming ? "name the suit on your phone" : DB.pend > 0 ? "answer the Two on your phone" : "play a card on your phone"));
      sync(); askOpen = c; askKind = naming ? "name" : "move";
      var r = await H.turn(c, phoneSt(c, askKind), { title: naming ? "Name the suit" : DB.pend > 0 ? "Draw " + DB.pend + " or play a Two" : "Your turn", sub: naming ? "The first card is an 8" : "Pick a card, then press Play", timeoutMs: g.__c8TO || 0 });
      askOpen = null; askKind = "";
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || m.t === "deal" || !legalHas(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    function waitDeal(ms) {
      return new Promise(function (res) {
        var done = false;
        function fin(v) { if (done) return; done = true; dealResolve = null; res(v); }
        dealResolve = fin; H.sleep(ms / 1.8).then(function () { fin("time"); });
      });
    }
    /* between rounds: a person at G.nx presses Deal on their phone (or Enter / OK on the TV); a computer deals itself after a beat the table can skip */
    async function dealStep() {
      var s = G.nx, c = colorOf(s), ep = epoch; tvDeal = false;
      if (H.isHuman(c)) {
        askSeq++; stats.asks++; askOpen = c; askKind = "deal"; H.hint(nm(s) + ": press Deal on your phone (or OK on the TV)"); sync();
        var r = await H.turn(c, phoneSt(c, "deal"), { title: "Deal round " + (G.round + 1), sub: "Press Deal when everyone is ready", timeoutMs: g.__c8TO || 0 });
        askOpen = null; askKind = "";
        if (!H.live()) return { stop: true };
        if (tvDeal) { tvDeal = false; return { t: "deal", s: s }; }
        if (ep !== epoch) return { stale: true };
        if (r && r.id === "move" && r.data && r.data.t === "deal") return { t: "deal", s: s };
        return null;
      }
      H.hint(nm(s) + " deals next: press OK to go on"); sync(); pushNow();
      await waitDeal(n >= 5 ? 7200 : 6000);
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (H.isHuman(c)) return null;
      return { t: "deal", s: s };
    }
    async function loop() {
      while (H.live() && !G.over) {
        syncPlayers(); if (!busy) commit();
        var s = E.turnOf(G), c = colorOf(s), ep = epoch, m = null;
        if (s < 0) return;
        if (G.ph === "between") {
          if (!ROUND) showRoundOver(true);
          var d = await dealStep();
          if (!H.live() || (d && d.stop)) return;
          if (d && d.stale) continue;
          if (!d) { await wait(100); continue; }
          if (!(await applyMove(d))) { H.toast("That move is not allowed."); await wait(300); }
          continue;
        }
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
    H.onView(function () { stats.views++; });   // nothing travels this way in Crazy 8s: a phone only answers its ask (a move)
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); names(); if (!busy) commit(); sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      names(); if (askOpen === c) { try { H.interrupt(c); } catch (e) { } }
      if (!busy) commit(); sync(); pushNow();
    });
    function onResize() { if (!H.live() || busy || dealing) return; repaintTable(); if (ROUND && ROUND.on) fitOver(); }
    g.addEventListener("resize", onResize);
    H.onEnd(function () { clearInterval(dotsT); clearTimeout(pushT); clearTimeout(sayT); clearTags(); g.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });

    // the Victory rows: the match winner(s), then by score
    H.standings(function () {
      var win = O.scoring === "winner";
      return G.players.map(function (p, s) {
        var w = G.over && G.winners.indexOf(s) >= 0, sc = G.tot[s];
        return { name: p.name, color: hex(s), v: sc + (sc === 1 ? " point" : " points"), s: [w ? 1 : 0, win ? sc : -sc], win: w, at: 0, k: s };
      });
    });

    // ---- tests only: set the table (the engine's own _rig keeps its invariants), redraw it, let the turn start from it ----
    stats.rig = function (r) {
      if (busy || fpShow || dealing || G.over || G.ph === "between") return false;
      try { E._rig(G, r); } catch (e) { stats.rigError = String(e); return false; }
      epoch++; DB = PURE.publicOf(G); DT = G.tot.slice(); clearPile(); renderPile(); buildStock(); G.players.forEach(function (p, s) { paintFan(s); });
      commit(); sync(); pushNow(); if (askOpen != null) { try { H.interrupt(askOpen); } catch (e) { } } return true;
    };
    stats.state = function () { return { busy: busy, dealing: dealing, fpShow: fpShow, over: G.over, ph: G.ph, cur: G.cur, nx: G.nx, round: G.round, turns: G.turns, ask: askOpen, askKind: askKind, epoch: epoch, askSeq: askSeq, thinking: thinking, resumed: resumed, roundOver: !!(ROUND && ROUND.on), pend: G.pend, dir: G.dir }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.pub = function () { return { DB: DB, real: PURE.publicOf(G) }; };
    stats.geo = function () { return GEO ? { cw: GEO.cw, pw: GEO.pw, ph: GEO.ph, mini: GEO.mini, kmax: GEO.kmax, W: GEO.W, H: GEO.H } : null; };

    // ================= the device: scale the Brain's budgets once so Expert / Hard never freeze a slow TV =================
    function calibrate() {
      var Br = C8.Brain; if (!Br || !Br.decide || !Br.setScale) return 1;
      if (!G.players.some(function (p) { return p.skill === "hard" || p.skill === "expert"; }) && cfg.cpu !== "expert") return 1;
      try {
        var G0 = E.newGame({}, [{ name: "a", skill: "expert" }, { name: "b", skill: "expert" }, { name: "c", skill: "expert" }], 11), q;
        for (q = 0; q < 6; q++) { var mv = E.defaultMove(G0, null, { plain: true }); if (!mv || !E.apply(G0, mv).ok) break; }
        var t0 = now(); Br.decide(G0, E.turnOf(G0)); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var sc = ms <= 400 ? 1 : clamp(400 / ms, .15, 1);   // an expert decision takes 150 to 300 ms on the 4-core laptop; 400 ms is the line
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- start: the table, who deals, then the moves ----
    buildSeats(); layout(); buildStock(); renderPile(); G.players.forEach(function (p, s) { paintFan(s); fitSeat(s); }); renderRail(); chips(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    repaintTable();
    H.hint(resumed ? "The saved game continues" : "Deciding who deals…");
    stats.scale = calibrate();
    commit(); pushNow();
    if (resumed) {
      fpShow = false; DB = PURE.publicOf(G); DT = G.tot.slice(); clearPile(); renderPile(); buildStock(); G.players.forEach(function (p, s) { paintFan(s); }); commit(); sync(); pushNow();
      if (G.ph === "between") showRoundOver(true);
      else bannerNB("The saved game continues", "Round " + G.round + " · " + nm(E.turnOf(G)) + " is up", sp(2000), "calm", true);
      await wait(900);
      if (!H.live()) return;
    } else {
      var B = BG(), fp = E.firstPlayer(G);
      if (fp.mode === "card" && B && B.firstPlayer) {
        await H.first({ mode: "card", eyebrow: "Who deals?", title: fp.title, players: H.fpPlayers(), rounds: fp.rounds, winner: fp.winner,
          face: function (v) { return C.faceHTML(v); }, back: C.backHTML(), label: function (v) { return E.cardName(v); }, result: function () { return fp.result; } }, colorOf(fp.first), colorOf(fp.dealer));
        if (!H.live()) return;
      }
      fpShow = false; busy = true; renderSeats();
      await roundStart(PURE.inferStart(G));
      if (!H.live()) return;
      commit(); busy = false; saveLive(); sync(); pushNow();
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots();
    try { if (C8.Brain && C8.Brain.finish) C8.Brain.finish(G); } catch (e) { }
    PREV = { sig: sig, dealer: G.dealer };
    commit(); sync(); pushNow(); H.hint("Game over");
    var wn = G.winners.length > 1 ? G.winners.map(nm).join(" & ") : nm(G.winner);
    $("c8Stat").textContent = G.winners.length > 1 ? "A tie at the top" : wn + " wins the match!"; H.status(esc($("c8Stat").textContent));
    await wait(5400);
    if (!H.live()) return;
    var plays = 0, eights = 0; G.players.forEach(function (p) { plays += p.st.plays | 0; eights += p.st.eights | 0; });   // brief 104: the solo page's facts
    H.over(wn, [[G.round === 1 ? "round" : "rounds", G.round], [plays === 1 ? "card played" : "cards played", plays], [eights === 1 ? "8 played" : "8s played", eights]]);
    var tv = $("c8t"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) { repaintTable(); if (ROUND && ROUND.on) fitOver(); } }, 60); }   // the host adds New Game under the hint bar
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
