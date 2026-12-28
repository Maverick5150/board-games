/* MANCALA in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../mancala/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows) and the computers are
   its brain (../mancala/brain.js: Easy / Medium / Hard / Expert). This file only drives them on the TV for exactly 2 seats (seat 0 = bottom,
   seat 1 = top), a phone or a computer in each:
   - the lobby: the two Versions (Kalah, Oware) and every House row of the engine for that Version (the rows the Version fixes are hidden) each
     with a one-line description; an "Expert computer" switch of our own (the host's Computer skill row gives Easy / Normal / Hard);
     "Youngest player" for the Regal sheet's rule; "Continue the saved game" (the TV saves the game after every move, as Snakes does);
   - who goes first: the engine's own rule (the default is a card draw, the high card starts: the same shared show as the solo page, built by E.cardShow; a coin toss, or
     the players simply decide), and the phones are told who starts when the result lands;
   - the table: a big wooden board, the stores at the ends, glass seeds in every cup. A move is drawn from the engine's EVENTS: a hand lifts the
     seeds of a house and drops them one by one along the path, a capture flies the seeds into the store, "goes again" for an extra turn, a grand slam
     that took nothing, the end sweep, the pie-rule swap. The board you see is replayed from the steps (see MancalaParty.stepsFor) and checked
     against the engine's board after every move;
   - computers: the Brain, with a visible "thinking" beat; the Brain's node budgets scale to the device (one short benchmark) so Expert never
     freezes a slow TV;
   - phones: select-then-confirm (a tapped house lights up on the phone AND on the TV with where its last seed lands; Sow confirms; Swap is its own
     two-tap control). The phone gets a slim view (phoneSt): the board in sowing order, its own seat, the legal houses, a landing preview per house.
   MancalaParty (window.MancalaParty, module.exports) holds the pure helpers the node test checks against the engine: preview, previewText,
   layout, stepsFor, applyStep, lineFor. Test hooks: window.__mkp (G, counters, rig(), state(), domBoard()). Never used by players. */
(function (g) {
  "use strict";
  var MC = g.Mancala, E = MC && MC.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  function seatOf(P, i) { return Math.floor(i / (P + 1)); }
  function isStore(P, i) { return i % (P + 1) === P; }
  function houseOf(P, i) { return i % (P + 1); }
  function storeOf(P, s) { return s * (P + 1) + P; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  /* where each cell of the flat board is drawn for the viewer v (v = 0 for the TV): the viewer's houses along the bottom, left to right; the other
     seat's along the top, read right to left; the viewer's store at the right end, the other's at the left end */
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
  /* one step changes the displayed board; stepsFor() turns the engine's events of one move into steps, applyStep() plays one step on a board */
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
  var WHYTXT = { empty: "A side ran out of seeds.", majority: "25 seeds captured.", stuck: "A player could not move.", cycle: "The same position again.", cap: "The 600-move limit.", few: "Only a few seeds were left.", slam: "A grand slam ended the game." };
  /* the one line a phone shows for the move that was just played: {t, s, k} */
  function lineFor(G, ev, nm) {
    var sow = null, cap = null, extra = false, fo = null, swap = null, sw = null;
    ev.forEach(function (e) { if (e.e === "sow") sow = e; else if (e.e === "capture") cap = e; else if (e.e === "extra") extra = true; else if (e.e === "forfeit") fo = e; else if (e.e === "swap") swap = e; else if (e.e === "sweep") sw = e; });
    if (swap) return { t: nm(swap.s) + " swapped sides", s: "The pie rule: the first player's side is now theirs.", k: "" };
    if (!sow) return null;
    var subs = [];
    if (cap) subs.push("captured " + plural(cap.n, "seed")); else if (fo) subs.push("a grand slam, nothing captured");
    if (extra) subs.push("goes again");
    if (sw && !G.over) subs.push("the rest were swept up");
    return { t: nm(sow.s) + " sowed " + plural(sow.n, "seed") + " from house " + (sow.p + 1), s: subs.join(" · "), k: cap ? "win" : "" };
  }
  var PURE = { seatOf: seatOf, isStore: isStore, houseOf: houseOf, storeOf: storeOf, layout: layout, preview: preview, previewText: previewText, applyStep: applyStep, stepsFor: stepsFor, lineFor: lineFor, WHYTXT: WHYTXT };
  g.MancalaParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "mancala", PREV = null, KEY = "party-mancala-live";   // PREV: how the last game here ended (the House starters "take turns" and "the loser starts" read it). KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }
  var PAL = ["#f3d36b", "#58b9d6", "#e2698d", "#8bd17f", "#b794f4", "#ff9f5a"];   // the glass seeds

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    seed: '<circle cx="12" cy="12" r="7.6"/><path d="M8.6 9.6a4.6 4.6 0 0 1 3.2-2.2"/>',
    cups: '<rect x="2.5" y="6" width="19" height="12" rx="4.5"/><circle cx="8" cy="10" r="1.7"/><circle cx="12" cy="10" r="1.7"/><circle cx="16" cy="10" r="1.7"/><circle cx="8" cy="14.2" r="1.7"/><circle cx="12" cy="14.2" r="1.7"/><circle cx="16" cy="14.2" r="1.7"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "cups"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["seed", "cups"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="mancala"]) ---------- */
  var Q = 'html[data-pgame="mancala"] ';
  var CSS = [
    'html[data-pgame="mancala"], html[data-game="mancala"] { --accent: #c97d5a; --accent-bright: #e6b394; --accent-deep: #3d1f12; --accent-ink: #1c0e06; --accent-text: #dba184; --accent-paper: #7a4a2e; --accent-glow: rgba(201, 125, 90, .3); --mk-wood-hi: #b27c3f; --mk-wood: #8a5a2b; --mk-wood-lo: #5e3a1a; }',
    Q + ".mk-sw{display:inline-block;flex:none;width:1.9rem;height:1.9rem;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.25),0 0 0 2px rgba(255,255,255,.18);background:var(--sw,#888)}",
    /* the screen: the board on the left, the players on the right */
    Q + ".mk-t{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".mk-t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".mk-main{display:flex;flex-direction:column;min-width:0;min-height:0}",
    Q + ".mk-turn{position:relative;flex:none;height:4.4rem;display:grid;place-items:center;text-align:center;min-width:0}",
    Q + ".mk-idle{display:flex;align-items:center;justify-content:center;gap:.8rem;max-width:100%;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap}",
    Q + ".mk-idle span#mkTurnT{overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room below the clip for the tails of g, p and y (the layout is unchanged) */
    Q + ".mk-banner{position:absolute;inset:.1rem 0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1rem;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(58,30,12,.97),rgba(24,12,4,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .6rem 1.6rem rgba(0,0,0,.55);text-align:center;pointer-events:none;opacity:0;visibility:hidden;padding:0 1rem}",
    Q + ".mk-banner.is-on{opacity:1;visibility:visible}",
    Q + ".mk-banner b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-2xl)/1.1 var(--font-display);color:#ffe6a8;padding-bottom:.16em;margin-bottom:-.16em}",
    Q + ".mk-banner span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.25 var(--font-ui);color:#f6e9cf;padding-bottom:.12em;margin-bottom:-.12em}",
    Q + ".mk-banner span:empty{display:none}",
    Q + ".mk-banner.is-win{background:linear-gradient(180deg,rgba(84,58,10,.97),rgba(30,20,4,.97))}",
    Q + ".mk-banner.is-calm{background:linear-gradient(180deg,rgba(30,22,16,.96),rgba(14,10,8,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .5rem 1.2rem rgba(0,0,0,.45)}",
    Q + ".mk-banner.is-calm b{color:var(--gold-100)}",
    Q + ".mk-area{flex:1;min-height:0;display:grid;place-items:center;overflow:visible}",
    Q + ".mk-under{flex:none;min-height:2.4rem;margin:.2rem 0 0;text-align:center;font:var(--fw-body) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-2)}",
    Q + ".mk-under b{color:var(--gold-100);font-weight:var(--fw-ui-strong)}",
    /* the board: everything is sized from --cs (one cell, set by layout()) and --P (houses a side); cell positions are in units of --cs */
    Q + ".mk-frame{position:relative;user-select:none;width:calc(var(--cs) * (var(--P) + 3.6));height:calc(var(--cs) * 3.1);border-radius:calc(var(--cs) * .46);background:linear-gradient(180deg,var(--mk-wood-hi) 0%,var(--mk-wood) 40%,var(--mk-wood-lo) 100%);box-shadow:inset 0 calc(var(--cs) * .035) 0 rgba(255,225,170,.5),inset 0 calc(var(--cs) * -.07) calc(var(--cs) * .14) rgba(40,18,4,.65),0 calc(var(--cs) * .16) calc(var(--cs) * .45) rgba(0,0,0,.6)}",
    Q + ".mk-frame::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:repeating-linear-gradient(92deg,rgba(60,30,8,.0) 0,rgba(60,30,8,.0) 9px,rgba(60,30,8,.12) 10px,rgba(60,30,8,0) 12px,rgba(255,220,160,.05) 17px,rgba(255,220,160,0) 20px)}",
    Q + ".mk-cup,.mk-store{position:absolute;left:calc(var(--cx) * var(--cs));top:calc(var(--cy) * var(--cs));box-sizing:border-box;background:radial-gradient(circle at 50% 38%,#2a1608 0%,#3b2110 58%,#5a3517 100%);box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .03) rgba(255,215,150,.3),0 calc(var(--cs) * .02) 0 calc(var(--cs) * .03) rgba(255,230,180,.15)}",
    Q + ".mk-cup{width:calc(var(--cs) * .9);height:calc(var(--cs) * .9);border-radius:50%}",
    Q + ".mk-store{width:calc(var(--cs) * 1.3);height:calc(var(--cs) * 2.3);border-radius:calc(var(--cs) * .62)}",
    Q + ".mk-cup svg,.mk-store svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}",
    Q + ".mk-cup.is-act,.mk-store.is-act{box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .045) var(--ring,#fff)}",
    Q + ".mk-cup.is-hover{box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .07) #fff6c4,0 0 calc(var(--cs) * .4) rgba(255,236,150,.8)}",
    Q + ".mk-cup.is-from{box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .05) rgba(255,246,196,.65)}",
    Q + ".mk-cup.is-to,.mk-store.is-to{box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .06) #fff6c4,0 0 calc(var(--cs) * .3) rgba(255,236,150,.7)}",
    Q + ".mk-cup.is-land,.mk-store.is-land{outline:calc(var(--cs) * .05) dashed #fff6c4;outline-offset:calc(var(--cs) * .04)}",
    Q + ".mk-cup.is-cap,.mk-store.is-cap{box-shadow:inset 0 0 calc(var(--cs) * .3) rgba(255,90,60,.7),0 0 0 calc(var(--cs) * .07) #ff9f7a,0 0 calc(var(--cs) * .4) rgba(255,120,80,.8)}",
    Q + ".mk-cup.is-bad,.mk-store.is-bad{box-shadow:inset 0 0 calc(var(--cs) * .3) rgba(120,120,255,.6),0 0 0 calc(var(--cs) * .06) #b9b9ff}",
    Q + ".mk-store.is-win{box-shadow:inset 0 calc(var(--cs) * .07) calc(var(--cs) * .14) rgba(0,0,0,.85),0 0 0 calc(var(--cs) * .08) #fff6c4,0 0 calc(var(--cs) * .5) rgba(255,230,120,.9)}",
    Q + ".mk-n{position:absolute;right:calc(var(--cs) * -.05);bottom:calc(var(--cs) * -.05);min-width:calc(var(--cs) * .36);padding:0 calc(var(--cs) * .08);height:calc(var(--cs) * .36);display:grid;place-items:center;box-sizing:border-box;border-radius:calc(var(--cs) * .18);background:rgba(24,12,4,.88);box-shadow:inset 0 0 0 calc(var(--cs) * .025) rgba(255,230,180,.55);font:700 max(1rem,calc(var(--cs) * .24))/1 var(--font-ui);color:#fff3d2;font-variant-numeric:tabular-nums}",
    Q + ".mk-store .mk-n{right:auto;left:50%;bottom:calc(var(--cs) * .12);transform:translateX(-50%);min-width:calc(var(--cs) * .78);height:calc(var(--cs) * .5);border-radius:calc(var(--cs) * .25);font-size:max(1.1rem,calc(var(--cs) * .34))}",
    Q + ".mk-plate{position:absolute;left:calc(var(--cs) * .06);right:calc(var(--cs) * .06);top:calc(var(--cs) * .1);height:calc(var(--cs) * .38);display:flex;align-items:center;justify-content:center;gap:.3rem;border-radius:calc(var(--cs) * .19);background:rgba(24,12,4,.86);box-shadow:inset 0 0 0 calc(var(--cs) * .03) var(--ring,rgba(255,230,180,.5));overflow:hidden;white-space:nowrap;font:var(--fw-ui-strong) max(.875rem,calc(var(--cs) * .17))/1 var(--font-ui);color:#fff3d2}",
    Q + ".mk-plate i{flex:none;width:calc(var(--cs) * .13);height:calc(var(--cs) * .13);border-radius:50%;background:var(--ring,#fff)}",
    Q + ".mk-plate span{min-width:0;overflow:hidden;text-overflow:ellipsis;padding-bottom:.2em;margin-bottom:-.2em}",
    Q + "#mkPlate1.is-long{left:calc(var(--cs) * -.3);right:calc(var(--cs) * -.12)}" + Q + "#mkPlate0.is-long{left:calc(var(--cs) * -.12);right:calc(var(--cs) * -.3)}",   /* a long name: the plate reaches over the frame's edge (not the houses), the letters get smaller (fitPlates) */
    Q + ".mk-hand{position:absolute;left:0;top:0;z-index:12;width:calc(var(--cs) * .62);height:calc(var(--cs) * .62);border-radius:50%;display:grid;place-items:center;pointer-events:none;will-change:transform;background:radial-gradient(circle at 35% 30%,#fff3c4,#f0b84a 55%,#b6741a);box-shadow:0 calc(var(--cs) * .06) calc(var(--cs) * .16) rgba(0,0,0,.55),inset 0 0 0 calc(var(--cs) * .03) rgba(255,255,255,.5);font:700 max(1rem,calc(var(--cs) * .27))/1 var(--font-ui);color:#2a1604;font-variant-numeric:tabular-nums}",
    Q + ".mk-hand[hidden]{display:none}",
    /* the side column: the two players, the log */
    Q + ".mk-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".mk-meta{display:flex;flex-wrap:wrap;gap:.4rem .5rem}",
    Q + ".mk-chip{display:inline-flex;align-items:center;padding:.25rem .75rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".mk-chip--v{color:var(--gold-100)}",
    Q + ".mk-chip:empty{display:none}",
    Q + "#mkPl.bg-players{grid-template-columns:minmax(0,1fr);gap:.6rem;padding:.25rem 0 0}",
    Q + "#mkPl .bg-player{padding:.5rem .8rem .6rem .5rem}",
    Q + "#mkPl .bg-token{width:2.25rem;height:2.25rem}",
    Q + "#mkPl .bg-badge{flex:none;min-width:2.8rem;height:2.3rem;padding:0 .5rem;font-size:1.55rem;text-align:center}",
    /* the numbers on the board (Dec 2026, the owner: clearly visible, bigger): 26 px or more in the TV picture, light on a dark badge */
    Q + ".mk-n{min-width:1.45em;height:1.3em;padding:0 .22em;border-radius:.65em;right:calc(var(--cs) * -.1);bottom:calc(var(--cs) * -.1);font-size:max(2rem,calc(var(--cs) * .42));font-weight:800}",
    Q + ".mk-store .mk-n{min-width:1.6em;height:1.35em;border-radius:.675em;font-size:max(2.2rem,calc(var(--cs) * .46))}",
    Q + ".mk-plate{font-size:max(1.5rem,calc(var(--cs) * .22))}",
    Q + ".mk-hand{width:max(calc(var(--cs) * .62),1.75em);height:max(calc(var(--cs) * .62),1.75em);font-size:max(2rem,calc(var(--cs) * .42));font-weight:800}",
    Q + ".mk-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".mk-say{display:flex;align-items:center;gap:.5rem;margin:0;min-height:1.6rem;font:italic 400 var(--fs-md)/1.3 var(--font-display);color:var(--text-2)}",
    Q + ".mk-say:empty{display:none}",
    Q + ".mk-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".mk-log li:last-child{color:var(--text-1)}",
    Q + ".mk-log:empty{display:none}",
    Q + ".mk-t.is-over .mk-log li:nth-last-child(n+3){display:none}",
    /* the lobby extras */
    Q + ".mkp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".mkp-sec .bg-row__desc,.mkp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".mkp-warn{margin:.5rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--gold-100)}",
    Q + ".bg-fp__face .mk-coin{display:grid;place-items:center;width:100%;height:100%;font:400 var(--fs-xl)/1 var(--font-display);color:#1d1a2a}",
    'html[data-pgame="mancala"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".mk-t *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("mkt-css")) return; var st = document.createElement("style"); st.id = "mkt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert", youngest: Luxe seat number of the youngest phone} ---------- */
  function defaults() { return { version: "kalah", over: {}, cpu: "skill", youngest: 0 }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version" && k !== "youngest") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    d.youngest = Math.max(0, Math.floor(+c.youngest) || 0);
    return d;
  }
  /* the options the table is played with: the engine's normalize() (locked Version options...) */
  function eff(c, n, yIx) {
    var x = {}, k; for (k in (c.over || {})) x[k] = c.over[k];
    if (x.first === "youngest") x.youngest = yIx == null ? 0 : yIx;
    return E.normalize(E.versionOpts(c.version, x), n || 2);
  }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* a row whose switch cannot change the options (normalize would flip it back) is not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n);
    return a[h[0]] === b[h[0]];
  }
  /* the rows api.rules draws: the engine's House rows for this Version and rules. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  function seatedPhones() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll("#players .bg-seatcard:not(.bg-seatcard--empty)"), function (el) {
      var nm = el.querySelector(".bg-seatcard__name"); out.push({ seat: +el.getAttribute("data-seat") || 0, name: nm ? nm.textContent.trim() : "" });
    });
    return out;
  }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = 2, o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^mkp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], rsec = secs[1], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>This table:</b> " + esc(E.describe(o) + ". " + ((MC.Brain && MC.Brain.NOTE) || "")));
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec mkp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="mkpExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. Expert plays the endgame perfectly and thinks a little longer. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    // the Regal sheet: the youngest player goes first (computers have no age); nobody picked = the first seat
    if (o.first === "youngest" && rsec) {
      var ph = seatedPhones(), yo = ph.filter(function (p) { return p.seat === cfg.youngest; })[0];
      var row = '<div class="ps-rule"><span class="bg-tag bg-tag--official">official</span><button type="button" class="bg-row aibtn" id="mkpYoung"><span class="bg-row__main"><span class="bg-row__title">Youngest player</span></span><span class="bg-sr">: </span><span class="ps-val">' + esc(yo ? yo.name : ph.length ? "Press OK to pick" : "Waiting for phones") + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>';
      var rr = null;
      Array.prototype.forEach.call(rsec.querySelectorAll(".ps-rule"), function (r) { var t = r.querySelector(".bg-row__title"); if (t && /Who starts/.test(t.textContent)) rr = r; });
      if (rr) rr.insertAdjacentHTML("afterend", row); else { var pr = rsec.querySelector(".ps-rules"); if (pr) pr.insertAdjacentHTML("afterbegin", row); }
    }
    if (api.paintIcons) api.paintIcons(el);
    var eb = el.querySelector("#mkpExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    var yb = el.querySelector("#mkpYoung"); if (yb) yb.onclick = function () {
      var ph2 = seatedPhones(); if (!ph2.length) { api.toast("The youngest player joins from a phone first."); return; }
      var ix = -1; ph2.forEach(function (p, i) { if (p.seat === cfg.youngest) ix = i; });
      cfg.youngest = ph2[(ix + 1) % ph2.length].seat; api.redraw();
    };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the seated phones change in the host's own rows: redraw this box when they do (the youngest row)
    var pl = document.getElementById("players");
    lobbySig = seatedPhones().map(function (p) { return p.seat + p.name; }).join(",");
    if (pl && g.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = seatedPhones().map(function (p) { return p.seat + p.name; }).join(",");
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
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Mancala", key: KEY, E: E, min: 2, max: 2, eff: eff, defaults: defaults, versionName: versionName, loose: { first: 1, youngest: 1 },
    text: function (G) { var c = E.scores(G); return "move " + G.ply + ", " + c[0] + " to " + c[1]; } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n !== 2) throw new Error("Mancala needs exactly 2 seats");
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(60, Math.round(ms * f())); };    // an animation's length
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__mkp = { sows: 0, drops: 0, captures: 0, extras: 0, forfeits: 0, swaps: 0, sweeps: 0, wins: 0, draws: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], hovers: 0, views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, asks: 0, rejected: 0, mismatch: 0, saves: 0, events: [], scale: 1, finished: false, resumed: false, E: E, PURE: PURE };

    // ---- the players: seat 0 = bottom, seat 1 = top (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = cfg.cpu === "expert" || h === "expert" ? "expert" : h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
      return away && k === "easy" ? "medium" : k;
    }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: human ? null : cpuSkill(H.isPhone(c), c), color: c }; }
    var players = SEATS.map(function (s, i) { return playerRec(i); });
    // a phone that is away or that left plays through the Brain: keep the engine's seat records in step with the host
    function syncPlayers() { G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|"), o = eff(cfg, n), yIx = -1;
    // brief 101: the host's Save and continue. kept = the last kept copy of the game; a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var kept = null;
    if (SAVE && H.saveable({ gv: SAVE.gv, snapshot: function () { return kept; }, text: function () { return SAVE.text(kept); }, restore: function (sn) { G = SAVE.unpack(sn, n, cfg).G; kept = SAVE.pack(G); } })) {
      resumed = true; stats.resumed = true; G.players.forEach(function (p, i) { p.name = players[i].name; p.human = players[i].human; p.skill = players[i].skill; p.color = players[i].color; });
    }
    if (!G) {
      if (o.first === "youngest") {
        for (var k = 0; k < n; k++) if (SEATS[k].seat === cfg.youngest && H.isPhone(SEATS[k].color)) yIx = k;
        o = eff(cfg, n, yIx); if (yIx < 0) { o.first = "seat0"; o.youngest = -1; }
      }
      G = E.newGame(o, players, null, PREV && PREV.sig === sig ? { first: PREV.first, winner: PREV.winner } : null);
    }
    stats.G = G;
    var O = G.o, P = G.P, version = versionOf(O.version), OW = O.version === "oware", NC = 2 * P + 2;
    var TVL = layout(P, 0);

    // ---- the TV screen ----
    H.frame('<div class="mk-t" id="mkt"><div class="mk-main"><div class="mk-turn" id="mkTurn" role="status" data-stage-text><div class="mk-idle" id="mkIdle"><span class="mk-sw" id="mkSw" aria-hidden="true"></span><span id="mkTurnT"></span></div>' +
      '<div class="mk-banner" id="mkBanner" aria-live="polite"><b id="mkBannerT"></b><span id="mkBannerS"></span></div></div>' +
      '<div class="mk-area" id="mkArea"><div class="mk-frame" id="mkFrame" data-stage-solid data-toast-avoid role="img" aria-label="The Mancala board"></div></div>' +
      '<p class="mk-under" id="mkUnder" data-stage-text></p></div>' +
      '<aside class="mk-side" aria-label="The players"><div class="mk-meta"><span class="mk-chip mk-chip--v" id="mkVer"></span><span class="mk-chip" id="mkRule"></span><span class="mk-chip" id="mkMove"></span></div>' +
      '<ul class="bg-players" id="mkPl" aria-label="Players"></ul><p class="mk-stat" id="mkStat" role="status"></p><p class="mk-say" id="mkSay" data-stage-text></p><ol class="mk-log" id="mkLog" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, frame = $("mkFrame"), CS = 60, cups = [], DB = G.b.slice(), PB = G.b.slice(), busy = false, finished = false, epoch = 0, askSeq = 0, bannerTok = 0, evn = 0, evLine = null, say = null;
    var fpShow = !resumed, shownOver = G.over, hvK = {}, hover = null, dotsT = 0, dots = 0, thinking = -1, closeAskOpen = null, lastMv = null, pushT = 0, hand = null, hx = 0, hy = 0;
    frame.style.setProperty("--P", P);
    $("mkVer").textContent = version.name;
    $("mkRule").textContent = OW ? "12 houses · capture 25" : P + " houses · " + O.seeds + " seeds" + (O.swap ? " · pie rule" : "");
    H.music(ID);   // mancala/music.js: the solo page's own style

    // ---- the board: the cups and the two stores, placed in units of one cell ----
    (function buildBoard() {
      var h = "", c, i;
      var put = function (i, cls, cx, cy, seat) { h += '<div class="' + cls + '" data-i="' + i + '" data-n="0" style="--cx:' + cx + ";--cy:" + cy + ";--ring:" + hex(seat) + '"><svg viewBox="0 0 100 ' + (cls.indexOf("mk-store") >= 0 ? 177 : 100) + '" aria-hidden="true"></svg>' + (cls.indexOf("mk-store") >= 0 ? '<div class="mk-plate" id="mkPlate' + seat + '"><i></i><span></span></div>' : "") + '<b class="mk-n">0</b></div>'; };
      for (c = 0; c < P; c++) { put(TVL.bottom[c], "mk-cup", 1.85 + c, 1.75, 0); put(TVL.top[c], "mk-cup", 1.85 + c, .45, 1); }
      put(TVL.opp, "mk-store", .35, .4, 1); put(TVL.own, "mk-store", P + 1.95, .4, 0);
      frame.innerHTML = h + '<div class="mk-hand" id="mkHand" hidden></div>';
      for (i = 0; i < NC; i++) cups[i] = frame.querySelector('[data-i="' + i + '"]');
      hand = $("mkHand");
      [0, 1].forEach(function (s) { var pl = $("mkPlate" + s); if (pl) pl.querySelector("span").textContent = G.players[s].name; });
    })();
    function seedsSVG(count, idx, store) {
      if (count <= 0) return "";
      var m = Math.min(count, store ? 40 : 24), cx = 50, cy = store ? 88.5 : 50, rx = store ? 34 : 33, ry = store ? 70 : 33, area = Math.PI * rx * ry;
      var rs = Math.min(13, Math.sqrt(area * .55 / (m * Math.PI))), h = "", k;
      for (k = 0; k < m; k++) {
        var rr = Math.sqrt((k + .5) / m), a = k * 2.39996 + idx * .9, x = cx + rx * rr * Math.cos(a), y = cy + ry * rr * Math.sin(a);
        if (window.MancalaPhoto && window.MancalaPhoto.on()) { h += window.MancalaPhoto.seed(x, y, rs, (idx * 3 + k * 5) % 6, k); continue; }   /* the photograph look: a glass stone (photo.js) */
        h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + rs.toFixed(1) + '" fill="' + PAL[(idx * 3 + k * 5) % 6] + '" stroke="rgba(0,0,0,.4)" stroke-width="1"/><circle cx="' + (x - rs * .3).toFixed(1) + '" cy="' + (y - rs * .32).toFixed(1) + '" r="' + (rs * .3).toFixed(1) + '" fill="#fff" fill-opacity=".5"/>';
      }
      return h;
    }
    function paintCell(i) {
      var el = cups[i], v = DB[i]; if (!el) return;
      if (el._v === v) return; el._v = v;
      el.setAttribute("data-n", v); el.querySelector(".mk-n").textContent = v;
      el.querySelector("svg").innerHTML = seedsSVG(v, i, isStore(P, i));
    }
    function paintAll() { for (var i = 0; i < NC; i++) { cups[i]._v = -1; paintCell(i); } }
    function domBoard() { var out = []; for (var i = 0; i < NC; i++) out.push(+cups[i].getAttribute("data-n")); return out; }
    stats.domBoard = domBoard;
    function pulse(i) {
      var el = cups[i], sv = el && el.querySelector("svg"); if (!sv || calm() || !sv.animate) return;
      try { sv.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: .4 }, { transform: "scale(1)" }], { duration: sp(220), easing: "ease-out" }); } catch (e) { }
    }
    function mark(cls, idxs) { Array.prototype.forEach.call(frame.querySelectorAll("." + cls), function (e) { e.classList.remove(cls); }); (idxs || []).forEach(function (i) { if (cups[i]) cups[i].classList.add(cls); }); }
    function layoutBoard() {
      var a = $("mkArea"); if (!a || !a.isConnected) return false;
      var aw = a.clientWidth, ah = a.clientHeight; if (!aw || !ah) return false;
      CS = Math.max(12, Math.floor(Math.min(aw / (P + (window.MancalaPhoto && window.MancalaPhoto.on() ? window.MancalaPhoto.wide : 3.7)), ah / 3.2)));
      frame.style.setProperty("--cs", CS + "px");
      return true;
    }
    function center(i) { var e = cups[i]; return { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 }; }
    function setActive() { mark("is-act", shownOver || fpShow ? [] : TVL.bottom.concat(TVL.top, [TVL.own, TVL.opp]).filter(function (i) { return seatOf(P, i) === G.cur; })); }

    // ---- the banner over the turn line, the phones' "last event" line ----
    async function banner(title, sub, ms, kind) {
      var b = $("mkBanner"); if (!b) return; var tk = ++bannerTok;
      evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon();
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("mkBannerT").textContent = title; $("mkBannerS").textContent = sub || "";
      b.className = "mk-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.04)", offset: .14 }, { opacity: 1, transform: "scale(1)", offset: .22 }, { opacity: 1, transform: "scale(1)", offset: .86 }, { opacity: 0, transform: "scale(.97)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(t, s2, ms, kind) { banner(t, s2, ms, kind); }
    function reveal() { shownOver = true; setTurn(); renderSide(); H.status(esc(statusLine())); pushNow(); }   // the last seed has landed: now the result may show (the top bar, the chips, the phones)

    // ---- the turn line, the players, the log ----
    function again() { return !!(G.last && G.last.extra && G.last.s === G.cur && !G.over); }
    function turnText() {
      if (fpShow) return "Who goes first?";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      var s = G.cur, c = colorOf(s), who = nm(s);
      if (thinking === s) return who + " is thinking" + ".....".slice(0, dots % 4);
      if (again() && !busy) return who + " goes again";
      if (H.isHuman(c)) return who + "'s move";
      return who + " plays next";
    }
    function setTurn() {
      var s = shownOver ? (G.winner >= 0 ? G.winner : G.cur) : G.cur, el = $("mkTurnT"); if (!el) return;
      var t = turnText(); if (el.textContent !== t) el.textContent = t;
      var sw = $("mkSw"); sw.style.setProperty("--sw", hex(s)); sw.style.visibility = fpShow || (shownOver && G.winner < 0) ? "hidden" : "visible";
    }
    function statusLine() {
      if (fpShow) return "Deciding who goes first…";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      if (busy && lastMv && lastMv.s >= 0) return nm(lastMv.s) + (lastMv.from >= 0 ? " is sowing" : " swaps sides");
      var s = G.cur, c = colorOf(s);
      if (H.isHuman(c)) return nm(s) + ": " + (again() ? "go again, " : "") + "pick a house on your phone";
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is thinking");
    }
    function sideSum(s) { var t = 0, i; for (i = 0; i < P; i++) t += DB[s * (P + 1) + i]; return t; }
    function renderSide() {
      var host = $("mkPl"); if (!host) return;
      var cur = shownOver || fpShow ? -1 : G.cur;
      host.innerHTML = G.players.map(function (p, s) {
        var c = colorOf(s), away = H.isAway(c) && H.isPhone(c);
        return H.chipHTML({ color: hex(s), name: p.name, tok: (p.name.trim().charAt(0) || "?").toUpperCase(), meta: sideSum(s) + " on side" + (away ? " · away" : ""),   /* the store (Oware: the seeds captured) is the gold badge: "Store 21 · 11 on si…" was cut */ cpu: !H.isPhone(c), turn: cur === s, badge: String(DB[storeOf(P, s)]) });
      }).join("");
      H.markTurn(host, "t" + cur + ":" + G.ply);
      $("mkMove").textContent = G.ply ? "Move " + G.ply : "";
      var l = $("mkLog"); if (l) l.innerHTML = G.log.filter(function (e) { return (shownOver || !busy || (e.k !== "win" && e.k !== "draw")) && !(fpShow && e.k === "first"); }).slice(-3).map(function (e) { return "<li>" + esc(e.t) + "</li>"; }).join("");
      var sy = $("mkSay"); if (sy) sy.innerHTML = say ? '<span>' + esc(nm(say.s)) + ": “" + esc(say.text) + "”</span>" : "";
      $("mkStat").textContent = statusLine();
      [0, 1].forEach(function (s) { var pl = $("mkPlate" + s); if (pl) pl.querySelector("span").textContent = G.players[s].name; });
      fitPlates();
    }
    function fitPlates() {   // a name too long for its store's plate ("Gran…", "Chris…"): a wider plate, then smaller letters (12 px at least)
      [0, 1].forEach(function (s) {
        var pl = $("mkPlate" + s), sp = pl && pl.querySelector("span"), f, k, w, cw, key; if (!sp) return;
        key = sp.textContent + "|" + CS; if (pl._fit === key) return; pl._fit = key;
        pl.classList.remove("is-long"); sp.style.fontSize = ""; if (!sp.clientWidth) { pl._fit = ""; return; }
        f = parseFloat(getComputedStyle(sp).fontSize);
        for (k = 0; k < 5 && f > 12; k++) {   // its whole width against the room it has, to the fraction of a pixel (a part of a pixel already brings the "…")
          cw = sp.getBoundingClientRect().width; sp.style.flexShrink = "0"; w = sp.getBoundingClientRect().width; sp.style.flexShrink = "";
          if (w <= cw + .01) break;
          if (!pl.classList.contains("is-long")) { pl.classList.add("is-long"); continue; }
          f = Math.max(12, Math.floor(f * (cw - 1) / w * 10) / 10); sp.style.fontSize = f + "px";
        }
      });
    }
    function underText(t) { var u = $("mkUnder"); if (u && u._t !== t) { u._t = t; u.innerHTML = t; } }
    function defaultUnder() {
      if (fpShow || shownOver) return "";
      return OW ? "Sow counter-clockwise. A last seed that makes an opponent house 2 or 3 captures it. First to <b>25</b> wins." : "Sow counter-clockwise, one seed in each house and your own store. Last seed in your store: <b>go again</b>. Last seed in an empty house of yours: <b>capture</b> the one opposite.";
    }
    function sync() { setTurn(); renderSide(); setActive(); H.status(esc(statusLine())); if (!hover) underText(defaultUnder()); }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; setTurn(); }, 380); setTurn(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }

    // ================= the phones: a slim view of the table (the whole board is public) =================
    function legalFor(i) {
      var lg = { sow: [], swap: false };
      if (!G.over && G.cur === i && !busy) E.legal(G, i).forEach(function (m) { if (m.t === "swap") lg.swap = true; else lg.sow.push(m.p); });
      return lg;
    }
    function noteFor(i) {
      if (OW && !G.over && G.cur === i && O.feed === "must" && E.sideOf(G, 1 - i) === 0) return "Your opponent has no seeds: you must play a house that feeds them.";
      return "";
    }
    function stepKey() { return G.ply + ":" + G.cur + ":" + epoch + ":" + askSeq; }
    function phoneSt(c, kind) {
      var i = ixOf(c), p = G.players[i], lg = legalFor(i), pv = {};
      lg.sow.forEach(function (h) { var q = preview(G, i, h); if (q) pv[h] = { n: q.n, la: q.last, k: q.kind, g: q.gain, x: q.extra ? 1 : 0, t: previewText(q, OW) }; });
      return { v: 1, me: i, step: stepKey(), ask: kind || null, over: shownOver, winner: shownOver ? G.winner : -1, why: shownOver ? G.why : "", ver: version.name, vid: O.version, P: P, b: PB.slice(),
        cur: fpShow || G.over ? -1 : G.cur, pl: G.players.map(function (q, s) { var c2 = colorOf(s); return { n: q.name, hex: hex(s), cpu: !H.isPhone(c2), away: H.isAway(c2) && H.isPhone(c2) }; }),
        lg: lg, pv: pv, busy: busy, again: again() && !busy, last: lastMv, ev: evLine, say: say ? { s: say.s, t: say.text } : null, canSwap: lg.swap, swapped: G.swapped, pie: !!O.swap, note: noteFor(i), mine: p.name, first: fpShow ? null : G.first, ply: G.ply };
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }

    // ================= animations =================
    function fly(el, keyframes, ms, opts) {
      if (calm() || !el.animate) return Promise.resolve();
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
      if (calm()) return;
      var a = center(fromI), b = center(toI), el = document.createElement("div"), w = CS * .62;
      el.className = "mk-hand"; el.textContent = count; el.style.transform = "translate(" + (b.x - w / 2) + "px," + (b.y - w / 2) + "px)"; frame.appendChild(el);
      await fly(el, [{ transform: "translate(" + (a.x - w / 2) + "px," + (a.y - w / 2) + "px) scale(1)", opacity: 1 }, { transform: "translate(" + (b.x - w / 2) + "px," + (b.y - w / 2) + "px) scale(.8)", opacity: .95 }], ms, { easing: "cubic-bezier(.3,.6,.3,1)", fill: "none" });
      el.remove();
    }
    var hop = 150;   // the length of one seed's hop, set per sow
    async function doStep(st, nx) {
      var s = st.s, who = s != null && G.players[s] ? nm(s) : "";
      switch (st.k) {
        case "lift": {
          stats.sows++; mark("is-land", []); mark("is-hover", []); mark("is-to", []); mark("is-from", [st.i]);
          hop = clamp(Math.round(sp(190) * (st.nd > 12 ? Math.sqrt(12 / st.nd) : 1)), 45, 400);
          applyStep(DB, st, P); paintCell(st.i); setHand(st.i, st.n); H.sfx("discard");
          await real(calm() ? 0 : sp(200));
          return;
        }
        case "drop": {
          stats.drops++;
          await flyHand(st.i, hop, st.left);
          applyStep(DB, st, P); paintCell(st.i); pulse(st.i); H.sfx("place");
          hand.textContent = st.left;
          if (st.left === 0) { hideHand(); mark("is-to", [st.i]); }
          else if (calm()) await wait(20);
          return;
        }
        case "take": {
          stats.captures++; hideHand();
          var ids = st.cells.map(function (c) { return c.i; });
          mark("is-cap", ids.concat([st.store])); H.sfx("coin");
          bannerNB(who + " captures " + plural(st.n, "seed"), OW ? "the houses hold 2 or 3" : "the last seed and the house opposite", sp(1500), "win");
          await wait(420);
          for (var q = 0; q < st.cells.length; q++) {
            var cl = st.cells[q], ps = flyChip(cl.i, st.store, cl.n, sp(520));
            await ps;
            DB[cl.i] -= cl.n; DB[st.store] += cl.n; paintCell(cl.i); paintCell(st.store); pulse(st.store);
          }
          mark("is-cap", []); renderSide();
          await wait(300);
          return;
        }
        case "forfeit": {
          stats.forfeits++; hideHand(); mark("is-bad", st.cells); H.sfx("discard");
          bannerNB("A grand slam: " + who + " takes nothing", "it would capture every seed your opponent has", sp(1800), "calm");
          await wait(1100); mark("is-bad", []);
          return;
        }
        case "extra": {
          stats.extras++; hideHand(); H.sfx("coin"); pulse(storeOf(P, s));
          bannerNB(who + " goes again", "the last seed landed in the store", sp(1300), "");
          await wait(650);
          return;
        }
        case "swap": {
          stats.swaps++; hideHand(); H.sfx("coin"); bannerNB(who + " swaps sides", "the pie rule: the first player's side is theirs now", sp(1800), "");
          var all = Array.prototype.slice.call(frame.querySelectorAll(".mk-cup,.mk-store"));
          if (!calm()) all.forEach(function (el) { if (el.animate) try { el.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)", offset: .5 }, { transform: "scaleX(1)" }], { duration: sp(560), easing: "ease-in-out" }); } catch (e) { } });
          await real(calm() ? 60 : Math.round(sp(560) / 2));
          applyStep(DB, st, P); paintAll(); await wait(500);
          return;
        }
        case "sweep": {
          stats.sweeps++; hideHand(); renderSide();
          if (!st.moves.length) return;
          bannerNB("The seeds on the board are swept up", st.to[0] || st.to[1] ? (nm(0) + " +" + st.to[0] + " · " + nm(1) + " +" + st.to[1]) : "", sp(1800), "calm");
          await wait(500);
          await Promise.all(st.moves.map(function (m, k) {
            return (async function () {
              await real(k * sp(70));
              await flyChip(m.i, m.to, m.n, sp(560));
              DB[m.i] -= m.n; DB[m.to] += m.n; paintCell(m.i); paintCell(m.to); pulse(m.to);
            })();
          }));
          renderSide(); await wait(400);
          return;
        }
        case "win": {
          stats.wins++; hideHand(); reveal(); mark("is-win", [storeOf(P, st.s)]); H.sfx("win");
          var why = ({ empty: "a side ran out of seeds", majority: "captured 25 seeds", stuck: "the opponent could not move", cycle: "the position repeated: each keeps their side", cap: "the 600-move limit: each keeps their side", few: "only a few seeds were left", slam: "a grand slam took the rest" })[st.why] || "";
          bannerNB(who + " wins!", DB[storeOf(P, st.s)] + " to " + DB[storeOf(P, 1 - st.s)] + (why ? " · " + why : ""), sp(2400), "win");
          await wait(1700);
          return;
        }
        case "draw": {
          stats.draws++; hideHand(); reveal(); H.sfx("bell");
          await banner("A draw", DB[storeOf(P, 0)] + " each", sp(2400), "calm"); return;
        }
        default: return;
      }
    }
    // the cups that glow while a move is made: only an event tells what it was
    function addIs(cls, i) { if (cups[i]) cups[i].classList.add(cls); }

    // ================= the moves =================
    function legalHas(s, m) { return E.legal(G, s).some(function (x) { return x.t === m.t && x.p === m.p; }); }
    async function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return false; }
      busy = true; epoch++; hover = null; setHover(null);
      var s = m.s, ev = r.ev, steps = PURE.stepsFor(DB, ev, P);
      var line = null; try { if (MC.Brain && MC.Brain.react) line = MC.Brain.react(G, ev); } catch (x) { line = null; }
      say = null; var sw = null;
      ev.forEach(function (e) { if (e.e === "sow") sw = e; });
      lastMv = sw ? { s: s, from: sw.i, end: sw.last, p: sw.p, ply: G.ply } : { s: s, from: -1, end: -1, p: -1, ply: G.ply };
      var ln = PURE.lineFor(G, ev, nm); stats.events.push(ev.map(function (e) { return e.e; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      try {
        for (var i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i], steps[i + 1]); }
      } catch (err) { if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      var mis = false; for (var j = 0; j < NC; j++) if (DB[j] !== G.b[j]) mis = true;
      if (mis) { stats.mismatch++; DB = G.b.slice(); }
      paintAll(); mark("is-cap", []); mark("is-bad", []); hideHand();
      if (sw) { mark("is-from", [sw.i]); mark("is-to", [sw.last]); }
      PB = G.b.slice();
      if (ln) evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "calm" };
      busy = false; if (G.over) shownOver = true; if (line && line.text) say = line;
      saveLive();
      renderSide(); sync(); pushNow();
      return true;
    }
    function pickCpu(s) {
      var BR = MC.Brain, m = null;
      try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
      if (!m || !legalHas(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the search runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c);
      var tf = 1; try { if (MC.Brain && MC.Brain.think) tf = MC.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is thinking");
      startDots(s); sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(820 * tf * f()) - dt - Math.round(260 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (m.t === "sow") { setHover(s, m.p); await wait(480); if (!H.live() || ep !== epoch) return null; }
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (select-then-confirm there); the answer is checked against the engine's legal moves */
    async function humanMove(s, c) {
      var ep = epoch; askSeq++; stats.asks++;
      H.hint(nm(s) + ": pick a house on your phone");
      sync();
      closeAskOpen = c;
      var r = await H.turn(c, phoneSt(c, "move"), { title: again() ? "Go again" : "Your move", sub: "Pick a house, then Sow", timeoutMs: g.__mkTO || 0 });
      closeAskOpen = null;
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var d = r.data || {}, m = d.t === "swap" ? { t: "swap", s: s } : d.t === "sow" && typeof d.p === "number" ? { t: "sow", s: s, p: d.p } : null;
      if (!m || !legalHas(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    async function loop() {
      while (H.live() && !G.over) {
        var s = G.cur, c = colorOf(s), ep = epoch, m = null;
        syncPlayers(); setHover(null);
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
    /* the house a phone has tapped (or a computer is about to play): lit on the board with where its last seed lands */
    function setHover(s, p) {
      mark("is-hover", []); mark("is-land", []);
      if (s == null || p == null || p < 0 || p >= P || busy) { hover = null; underText(defaultUnder()); return; }
      var i = s * (P + 1) + p, pv = null; hover = { s: s, p: p };
      try { pv = preview(G, s, p); } catch (e) { pv = null; }
      if (!pv) { hover = null; underText(defaultUnder()); return; }
      mark("is-hover", [i]); mark("is-land", [pv.last]);
      underText("<b>" + esc(nm(s)) + "</b> · " + plural(pv.n, "seed") + " from house " + (p + 1) + ". " + esc(previewText(pv, OW, true)));
    }

    // ================= the phones' own messages and the seats =================
    H.onView(function (c, d) {
      stats.views++; if (!d || typeof d !== "object" || !G || G.over || fpShow) return;
      var s = ixOf(c); if (s < 0 || s !== G.cur || busy) return;
      if (d.hv !== undefined) {
        if (d.k != null) { if (d.k <= (hvK[s] || 0)) return; hvK[s] = d.k; }
        var h = Math.floor(+d.hv);
        if (!(h >= 0 && h < P) || !H.isHuman(c)) { setHover(null); return; }
        stats.hovers++; setHover(s, h);
      }
    });
    H.onReconnect(function () { stats.reconnects++; pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) { syncPlayers(); } sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      if (closeAskOpen === c) { try { H.interrupt(c); } catch (e) { } }
      setHover(null); sync(); pushNow();
    });
    if (window.MancalaPhoto && window.MancalaPhoto.on()) window.MancalaPhoto.page("tv");
    H.onEnd(function () { if (window.BGPhoto) window.BGPhoto.page(null); clearInterval(dotsT); clearTimeout(pushT); g.removeEventListener("resize", onResize); });
    function onResize() { layoutBoard(); }
    g.addEventListener("resize", onResize);

    // the Victory rows: the winner, then the store; a draw is shared (equal keys, the starter, then the seat)
    H.standings(function () {
      return G.players.map(function (p, s) {
        var win = G.over && G.winner === s, sc = G.b[storeOf(P, s)];
        return { name: p.name, color: hex(s), v: G.winner < 0 && G.over ? "Draw · " + sc : sc + (sc === 1 ? " seed" : " seeds"), s: [win ? 1 : 0, sc], win: win, at: s === G.first ? 0 : 1, k: s };
      });
    });
    /* tests: set the board (the engine's own _setBoard keeps its invariants), redraw it and let the turn start from it */
    stats.rig = function (r) {
      if (busy || fpShow || G.over) return false;
      try { E._setBoard(G, r.b, { cur: r.cur }); } catch (e) { stats.rigError = String(e); return false; }
      if (r.first != null) G.first = r.first;
      if (r.mc) G.mc = r.mc.slice();
      epoch++; DB = G.b.slice(); PB = G.b.slice(); layoutBoard(); paintAll(); setHover(null); mark("is-from", []); mark("is-to", []); lastMv = null; evLine = null;
      sync(); pushNow(); if (closeAskOpen) { try { H.interrupt(closeAskOpen); } catch (e) { } } return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, cur: G.cur, ply: G.ply, ask: closeAskOpen, epoch: epoch, thinking: thinking, hover: hover, resumed: resumed }; };
    stats.sync = function () { if (!busy) { layoutBoard(); DB = G.b.slice(); PB = G.b.slice(); paintAll(); sync(); pushNow(); } };
    stats.shot = function () { var r = frame.getBoundingClientRect(); return { cs: CS, w: r.width, h: r.height }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };

    // ================= the device: scale the Brain's node budgets once so Expert never freezes a slow TV =================
    function calibrate() {
      var Br = MC.Brain; if (!Br || !Br.search || !Br.setScale) return 1;
      try {
        var G0 = E.newGame({}, [{ name: "a", human: true }, { name: "b", human: true }], 1);
        Br.search(G0, { depth: 8, nodes: 4000 });   // warm up (builds the tables)
        var t0 = now(); Br.search(G0, { depth: 14, nodes: 40000 }); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var ratio = 30 / Math.max(1, ms), sc = ratio >= .75 ? 1 : clamp(ratio, .15, 1);   // 40,000 nodes take about 20 ms on the 4-core laptop; 30 ms is the reference
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- start: the table, who goes first, then the moves ----
    layoutBoard(); paintAll(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    layoutBoard(); paintAll();
    H.hint(resumed ? "The saved game continues" : "Deciding who goes first…"); setHover(null); pushNow();
    stats.scale = calibrate();
    if (resumed) {
      fpShow = false; sync(); pushNow();
      await banner("The saved game continues", nm(G.cur) + " to move · " + DB[storeOf(P, 0)] + " to " + DB[storeOf(P, 1)], sp(1900), "calm");
      if (!H.live()) return;
    } else {
      var fp = E.firstPlayer(G), B = BG();
      if (fp.mode === "coin" && B && B.firstPlayer) {
        var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
        await H.first({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn", players: H.fpPlayers(), rounds: rounds, winner: fp.winner,
          face: function (v) { return '<span class="mk-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
          result: function (w) { return { title: nm(w) + " goes first", sub: fp.why }; } }, colorOf(fp.winner));
        if (!H.live()) return;
        fpShow = false; sync(); pushNow();
      } else if (fp.mode === "card" && B && B.firstPlayer) {
        var cs = E.cardShow(fp, [nm(0), nm(1)]); cs.players = H.fpPlayers();   // the same show as the solo page (E.cardShow builds it): face-down cards, flip, the high card starts, a tie draws again
        await H.first(cs, colorOf(fp.winner));
        if (!H.live()) return;
        fpShow = false; sync(); pushNow();
      } else {
        fpShow = false; sync(); pushNow();
        var firstBan = banner(nm(fp.winner) + " goes first", fp.mode === "card" ? E.drawNote(fp, [nm(0), nm(1)]) : fp.why, sp(2100), "");
        await firstBan;
        if (!H.live()) return;
      }
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots(); setHover(null);
    try { if (MC.Brain && MC.Brain.finish) MC.Brain.finish(G); } catch (e) { }
    saveLive();
    PREV = { sig: sig, first: G.first, winner: G.winner };
    sync(); pushNow(); H.hint("Game over");
    var w = G.winner >= 0 ? nm(G.winner) : "Nobody";
    $("mkStat").textContent = G.winner >= 0 ? w + " wins!" : "A draw: nobody wins"; H.status(esc(G.winner >= 0 ? w + " wins!" : "A draw"));
    underText((WHYTXT[G.why] || "") + (G.winner >= 0 ? " " + esc(w) + " takes it " + G.b[storeOf(P, G.winner)] + " to " + G.b[storeOf(P, 1 - G.winner)] + "." : " " + G.b[storeOf(P, 0)] + " each."));
    await wait(700);
    if (!H.live()) return;
    var ma = G.players[0].st, mb = G.players[1].st, mc = ma.caps + mb.caps, mx = ma.extras + mb.extras, mf = [[G.ply === 1 ? "move" : "moves", G.ply], [mc === 1 ? "capture" : "captures", mc]]; if (O.version !== "oware") mf.push([mx === 1 ? "extra turn" : "extra turns", mx]); mf.push(["longest sow", Math.max(ma.longest, mb.longest)]);   // brief 104: the solo page's facts
    H.over(w, mf);
    var tv = $("mkt"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) layoutBoard(); }, 60); }   // the host adds New Game under the hint bar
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
})(typeof window !== "undefined" ? window : globalThis);
