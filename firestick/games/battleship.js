/* BATTLESHIP in Party Mode: the TV side (firestick/games/README.md is the guide, section 17 is this game; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../battleship/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows) and the computers are its
   brain (../battleship/brain.js: Easy / Medium / Hard / Expert). This file drives them on the TV for exactly 2 seats, a phone or a computer in each.
   HIDDEN INFORMATION is the whole point of this game:
   - the TV table is built ONLY from E.snapshot(G, -1): two sea charts of PUBLIC shot results, the fleet lists, the log. A ship is drawn on the TV
     for the first time when the game is over, and then from snapshot(G, -1).fleets only. Nothing here reads G.fleet, G.sg, G.sd, G.rs or G.ai
     (G.ai is the Brain's own business);
   - a phone gets a view built ONLY from E.snapshot(G, its seat) (see BattleshipParty.phoneView): its own ships, the public results on both
     grids, nothing of the other seat's fleet, no seed but its own placement seed, and that one only while it still has to place;
   - the phones are told AFTER the TV has finished animating a move (commit()): a view is built from the snapshot taken at that moment.
   THE FLOW: who fires first (the engine's rule; a coin toss is the shared show) -> both seats place their fleet AT THE SAME TIME in secret (one ask
   per human seat in parallel as Golf's peek, computers and away phones after a short random beat) -> the seats fire in turn. A move is drawn from the
   engine's EVENTS (placed, salvo, shot, sunk, again, over); the public display state is replayed from the steps (BattleshipParty.stepsFor / applyStep)
   and checked against snapshot(G, -1) after every move (stats.mismatch must stay 0). A Salvo volley is answered shot by shot, in order, with a pause.
   BattleshipParty (window.BattleshipParty, module.exports) holds the pure helpers the node test checks against the engine. Test hooks: window.__bsp
   (counters, G, state(), phoneSt(c), rig), window.__bsSpeed (a factor on every pause and animation: tests only, 1 = the player's Game speed, 0.05 =
   nearly instant), window.__bsAudit (an array: when it exists every pushed view is recorded with the hidden facts of that moment), window.__bsTO (ask
   timeout ms), window.__bsSeed (a fixed game seed). Never used by players. */
(function (g) {
  "use strict";
  var BS = g.Battleship, E = BS && BS.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var LET = "ABCDEFGHIJ";
  function cn(r, c) { return LET.charAt(r) + "-" + (c + 1); }                      // the board's name of a square: row letter, column number
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function ctxOf(o) {   // the little context the pure helpers need: the fleet's ids, names, lengths, the announce rule, the size
    var defs = {}, ids = E.fleetIds(o);
    E.shipDefs(o).forEach(function (d) { defs[d.id] = { name: d.name, len: d.len }; });
    return { ids: ids.slice(), defs: defs, announce: o.announce, size: o.size, version: o.version };
  }
  function sunkRec(x) { return { at: x.at, ship: x.ship, name: x.name, len: x.len, cells: x.cells.map(function (q) { return [q[0], q[1]]; }) }; }
  /* the PUBLIC display state of the table, from snapshot(G, -1) (or a seat's snapshot: the public parts are the same) */
  function publicOf(snap) {
    return { grids: [snap.grids[0].slice(), snap.grids[1].slice()], named: [snap.named[0].slice(), snap.named[1].slice()],
      sunk: [snap.side[0].sunk.map(sunkRec), snap.side[1].sunk.map(sunkRec)], placed: snap.players.map(function (p) { return !!p.placed; }) };
  }
  /* one step changes the displayed state; stepsFor() turns the events of ONE move into steps, applyStep() plays one step on a display state */
  function applyStep(D, st, size) {
    var idx;
    switch (st.k) {
      case "placed": D.placed[st.s] = true; break;
      case "shot": idx = st.r * size + st.c; D.grids[st.t][idx] = st.res === "miss" ? 1 : 2; if (st.named) D.named[st.t][idx] = st.at + 1; break;
      case "sunk":
        st.cells.forEach(function (q) { var i = q[0] * size + q[1]; D.grids[st.of][i] = 3; D.named[st.of][i] = st.at + 1; });
        if (!D.sunk[st.of].some(function (x) { return x.at === st.at; })) { D.sunk[st.of].push(sunkRec(st)); D.sunk[st.of].sort(function (a, b) { return a.at - b.at; }); }
        break;
    }
    return D;
  }
  function stepsFor(ev, SC) {
    var out = [], shots = ev.filter(function (e) { return e.e === "shot"; }), si = 0;
    ev.forEach(function (e) {
      var d;
      switch (e.e) {
        case "placed": out.push({ k: "placed", s: e.s }); break;
        case "salvo": out.push({ k: "call", s: e.s, n: e.n, cells: shots.map(function (x) { return [x.r, x.c]; }) }); break;
        case "shot": d = e.ship ? SC.defs[e.ship] : null;
          out.push({ k: "shot", s: e.s, t: 1 - e.s, r: e.r, c: e.c, res: e.res, ship: e.ship || null, name: d ? d.name : "", at: e.ship ? SC.ids.indexOf(e.ship) : -1, i: si++, n: shots.length, named: !!(e.ship && e.res === "hit" && SC.announce === "named") });
          break;
        case "sunk": d = SC.defs[e.ship]; out.push({ k: "sunk", s: e.s, of: e.of, ship: e.ship, name: d.name, len: d.len, at: SC.ids.indexOf(e.ship), cells: e.cells.map(function (q) { return [q[0], q[1]]; }) }); break;
        case "again": out.push({ k: "again", s: e.s }); break;
        case "over": out.push({ k: "over", winner: e.winner, why: e.why }); break;
      }
    });
    return out;
  }
  /* the one plain-words line for the move that was just played: {t, k} (k = miss | hit | sunk | place) or null */
  function lineFor(ev, nm, SC) {
    var shots = ev.filter(function (e) { return e.e === "shot"; }), sunk = ev.filter(function (e) { return e.e === "sunk"; }), placed = ev.filter(function (e) { return e.e === "placed"; });
    var over = null, again = null; ev.forEach(function (e) { if (e.e === "over") over = e; else if (e.e === "again") again = e; });
    if (!shots.length) return placed.length ? { t: nm(placed[0].s) + " is ready.", k: "place" } : null;
    var s = shots[0].s, who = nm(s), t, k = "miss", e0 = shots[0], hits = shots.filter(function (e) { return e.res !== "miss"; }).length;
    if (shots.length === 1) {
      var a = e0.res === "miss" ? "a miss" : e0.res === "sunk" ? "a hit, and the " + SC.defs[e0.ship].name + " is sunk" : e0.ship ? "a hit on the " + SC.defs[e0.ship].name : "a hit";
      t = who + " fired at " + cn(e0.r, e0.c) + ": " + a + "."; k = e0.res;
    } else {
      t = who + " fired " + shots.length + " shots: " + plural(hits, "hit") + (sunk.length ? ", sinking the " + sunk.map(function (x) { return SC.defs[x.ship].name; }).join(" and the ") : "") + ".";
      k = sunk.length ? "sunk" : hits ? "hit" : "miss";
    }
    if (again) t += " " + who + " shoots again.";
    if (over) t += " " + nm(over.winner) + " wins.";
    return { t: t, k: k };
  }
  /* the count of ships afloat of a seat, as far as the rules make it public: the engine's snapshot also fills it in for "plain" Salvo with a FIXED volley, where it is NOT public (it would tell
     how many ships were sunk), so it is cut here: -1 = not announced. Public: any announce rule but plain; plain Salvo where the volley is one shot per ship afloat (the volley shrinks in plain sight). */
  function pubAfloat(o, a) { return o.announce !== "plain" || (o.version === "salvo" && o.volley === "ships") ? a : -1; }
  /* what a PHONE is told: built ONLY from snapshot(G, seat). x = {pl:[{hex,cpu,away}], step, ask, busy}. The seat's own ships and the public results only; the placement seed
     only while this seat still has to place; the other fleet and the standings (with counts of sunk ships) only once the game is over */
  var PHONE_KEYS = ["v", "me", "step", "ask", "busy", "size", "vid", "o", "defs", "ph", "cur", "first", "k", "ply", "turns", "over", "winner", "why", "pl", "mine", "own", "ownNm", "tgt", "tgtNm", "foe", "last", "say", "fleets", "rows", "afk"];
  function phoneView(snap, x) {
    var me = snap.me, foe = 1 - me, o = snap.o, mine = snap.mine, over = !!snap.over;
    var v = { v: 1, me: me, step: x.step, ask: x.ask || null, busy: !!x.busy, size: snap.size, vid: o.version,
      o: { announce: o.announce, touch: o.touch, again: !!o.again, volley: o.volley, fleet: o.fleet },
      defs: snap.ships.map(function (d) { return { id: d.id, name: d.name, len: d.len }; }),
      ph: snap.ph, cur: snap.cur, first: snap.firstSeat, k: snap.k, ply: snap.ply, turns: snap.turns, over: over, winner: snap.winner, why: snap.why,
      pl: snap.players.map(function (p, i) { var q = (x.pl && x.pl[i]) || {}; return { n: p.name, hex: q.hex || "#888", cpu: !!q.cpu, away: !!q.away, placed: !!p.placed }; }),
      mine: { ships: copy(mine.ships), placed: mine.placed, afloat: mine.afloat, seed: snap.ph === "place" && !mine.placed ? mine.seed : null },
      own: snap.grids[me].slice(), ownNm: snap.named[me].slice(), tgt: snap.grids[foe].slice(), tgtNm: snap.named[foe].slice(),
      foe: { afloat: pubAfloat(o, snap.foe.afloat), left: snap.foe.left, sunk: snap.foe.sunk.map(sunkRec), placed: snap.foe.placed },
      last: snap.last ? copy(snap.last) : null, say: x.say || null };
    if (over) { v.fleets = copy(snap.fleets); v.rows = snap.standings.map(function (r) { return { s: r.s, name: r.name, afloat: r.afloat, shots: r.shots, hits: r.hits, acc: r.acc, win: r.win, place: r.place }; }); }
    return v;
  }
  /* what the TV table is built from: snapshot(G, -1) and nothing else; the fleets and the standings only when the game is over */
  var TV_KEYS = ["size", "o", "defs", "ph", "cur", "k", "over", "winner", "why", "firstSeat", "pl", "grids", "named", "side", "last", "fleets", "rows"];
  function tvView(snap) {
    var over = !!snap.over, v = { size: snap.size, o: copy(snap.o), defs: snap.ships.map(function (d) { return { id: d.id, name: d.name, len: d.len }; }), ph: snap.ph, cur: snap.cur, k: snap.k, over: over,
      winner: snap.winner, why: snap.why, firstSeat: snap.firstSeat, pl: snap.players.map(function (p) { return { n: p.name, placed: !!p.placed }; }),
      grids: [snap.grids[0].slice(), snap.grids[1].slice()], named: [snap.named[0].slice(), snap.named[1].slice()],
      side: [{ afloat: pubAfloat(snap.o, snap.side[0].afloat), sunk: snap.side[0].sunk.map(sunkRec), placed: snap.side[0].placed }, { afloat: pubAfloat(snap.o, snap.side[1].afloat), sunk: snap.side[1].sunk.map(sunkRec), placed: snap.side[1].placed }],
      last: snap.last ? copy(snap.last) : null };
    if (over) { v.fleets = copy(snap.fleets); v.rows = snap.standings.map(function (r) { return { s: r.s, name: r.name, afloat: r.afloat, shots: r.shots, hits: r.hits, misses: r.misses, acc: r.acc, win: r.win, place: r.place }; }); }
    return v;
  }
  function pct(a) { return Math.round((a || 0) * 100) + "%"; }
  var PURE = { pubAfloat: pubAfloat, LET: LET, cn: cn, plural: plural, ctxOf: ctxOf, publicOf: publicOf, applyStep: applyStep, stepsFor: stepsFor, lineFor: lineFor, phoneView: phoneView, tvView: tvView, PHONE_KEYS: PHONE_KEYS, TV_KEYS: TV_KEYS, pct: pct, sunkRec: sunkRec };
  g.BattleshipParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "battleship", PREV = null, KEY = "party-battleship-live";   // PREV: how the last game here ended (the House starters "alternate" and "the loser starts" read it). KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 24; }
  function spd() { return g.__bsSpeed > 0 ? +g.__bsSpeed : 1; }   // tests only: a factor on every pause and animation

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    ship: '<path d="M2.5 15.5h19l-2.6 4H5.1z"/><path d="M6 15.5V12l6-2.2V6.5M12 9.8l5 1.9v3.8"/><path d="M12 6.5h3"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "radar"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["ship", "radar"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="battleship"]); every text of the table is at least 21 px ---------- */
  var Q = 'html[data-pgame="battleship"] ';
  var CSS = [
    'html[data-pgame="battleship"], html[data-game="battleship"] { --accent: #4d8d74; --accent-bright: #8ec1ab; --accent-deep: #0d281e; --accent-ink: #041710; --accent-text: #70ad94; --accent-paper: #185540; --accent-glow: rgba(77, 141, 116, .3); --bs-sea: #0b3a30; --bs-sea-hi: #14594a; --bs-line: rgba(142, 193, 171, .34); --bs-hit: #e6402b; --bs-ring: #f4fbf8; }',
    Q + ".bs-sw{display:inline-block;flex:none;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.25),0 0 0 2px rgba(255,255,255,.2);background:var(--sw,#888)}",
    Q + ".bs-t{display:flex;flex-direction:column;gap:8px;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".bs-t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".bs-top{flex:none;display:flex;align-items:center;gap:22px;min-height:64px}",
    Q + ".bs-turn{flex:none;display:flex;align-items:center;gap:14px;min-height:56px;max-width:46%;font:400 34px/1.1 var(--font-display);color:var(--text-1);white-space:nowrap}",
    Q + ".bs-turn span#bsTurnT{overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room for the tails of g p y inside the clip; the margin keeps the layout */
    Q + ".bs-call{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:18px;min-height:64px;margin:0;padding:4px 28px;box-sizing:border-box;border-radius:14px;background:rgba(4,23,16,.78);box-shadow:inset 0 0 0 2px var(--bs-line);text-align:center;max-width:100%}",
    Q + ".bs-call b{font:700 42px/1.05 var(--font-ui);letter-spacing:.02em;color:var(--accent-bright);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:.06em 0 .2em;margin:-.06em 0 -.2em}",   /* "Fleets hidden on the phones", "SUNK: Destroyer!" kept the tails of p and y cut off */
    Q + ".bs-call span{font:600 30px/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".bs-call span:empty{display:none}",
    Q + ".bs-call.is-hit{box-shadow:inset 0 0 0 3px var(--bs-hit);background:rgba(70,14,8,.82)}",
    Q + ".bs-call.is-hit b{color:#ffb4a4}",
    Q + ".bs-call.is-miss b{color:var(--bs-ring)}",
    Q + ".bs-call.is-sunk{box-shadow:inset 0 0 0 3px #ffd06a;background:rgba(80,44,4,.86)}",
    Q + ".bs-call.is-sunk b{color:#ffe08f;font-size:52px}",
    Q + ".bs-call.is-win{box-shadow:inset 0 0 0 3px #ffd06a;background:rgba(40,60,10,.86)}",
    Q + ".bs-call.is-win b{color:#ffe08f}",
    Q + ".bs-call.is-calm b{color:var(--accent-bright)}",
    Q + ".bs-main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:28px;justify-items:center;align-items:start}",
    Q + ".bs-side{display:flex;flex-direction:column;gap:6px;min-width:0}",
    Q + ".bs-hd{display:flex;align-items:center;gap:12px;height:56px;font:700 38px/1.1 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".bs-hd h2{margin:0;font:inherit;display:flex;min-width:0;max-width:100%;white-space:nowrap}.bs-hd h2 span:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0;padding-bottom:.16em;margin-bottom:-.16em}",
    Q + ".bs-hd .bs-wat{flex:none;font:600 38px/1.1 var(--font-ui);color:var(--text-2)}",
    Q + ".bs-side.is-shooter .bs-hd h2 span:first-child{text-decoration:underline;text-decoration-color:var(--seat);text-decoration-thickness:4px;text-underline-offset:6px}",
    Q + ".bs-row{display:flex;gap:18px;align-items:flex-start}",
    Q + ".bs-chart{position:relative;display:grid;flex:none;grid-template-columns:calc(var(--cs) * .7) repeat(var(--n), var(--cs));grid-template-rows:calc(var(--cs) * .7) repeat(var(--n), var(--cs));user-select:none}",
    Q + ".bs-chart::before{content:'';position:absolute;left:calc(var(--cs) * .7);top:calc(var(--cs) * .7);right:0;bottom:0;border-radius:6px;background:linear-gradient(135deg,var(--bs-sea-hi),var(--bs-sea) 55%,#062119);box-shadow:inset 0 0 0 3px var(--seat,#8ec1ab),0 10px 26px rgba(0,0,0,.5)}",
    Q + ".bs-side.is-target .bs-chart::before{box-shadow:inset 0 0 0 3px var(--seat,#8ec1ab),0 0 0 4px #fff3c4,0 0 34px rgba(255,236,160,.55)}",
    Q + ".bs-lab{display:grid;place-items:center;font:800 max(38px,calc(var(--cs) * .45))/1 var(--font-ui);color:var(--accent-bright);position:relative;text-shadow:0 0 .08em #000,0 0 .08em #000,0 .05em .1em #000}",   /* Dec 2026: 26 px or more in the TV picture */
    Q + ".bs-c{position:relative;box-sizing:border-box;border:1px solid var(--bs-line)}",
    Q + ".bs-c i{position:relative;display:block;width:100%;height:100%;z-index:4}",
    Q + ".bs-c i::before,.bs-c i::after{content:'';position:absolute;pointer-events:none}",
    Q + '.bs-c[data-v="1"] i::before{inset:27%;border-radius:50%;border:max(3px,calc(var(--cs) * .075)) solid var(--bs-ring)}',
    Q + '.bs-c[data-v="2"] i::before,.bs-c[data-v="3"] i::before{inset:15%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#ffcab8,var(--bs-hit) 52%,#9c1a0e);box-shadow:0 0 calc(var(--cs) * .22) rgba(255,110,70,.7)}',
    Q + '.bs-c[data-v="2"] i::after,.bs-c[data-v="3"] i::after{inset:31%;background:linear-gradient(45deg,transparent 41%,#fff 41% 59%,transparent 59%),linear-gradient(-45deg,transparent 41%,#fff 41% 59%,transparent 59%)}',
    Q + '.bs-c[data-v="3"]{background:rgba(120,20,10,.45)}',
    Q + '.bs-c[data-v="3"] i::before{background:radial-gradient(circle at 40% 35%,#d98a74,#8c1d12 55%,#4a0c06);box-shadow:inset 0 0 0 max(2px,calc(var(--cs) * .05)) #ffd06a}',
    Q + ".bs-c.is-aim i::before{inset:10%;border-radius:50%;border:max(3px,calc(var(--cs) * .06)) dashed #fff3c4;animation:bsAim .9s linear infinite}",
    Q + ".bs-c.is-aim i::after{inset:46% 6%;height:max(2px,calc(var(--cs) * .04));background:#fff3c4}",
    Q + ".bs-c.is-last{box-shadow:inset 0 0 0 max(2px,calc(var(--cs) * .05)) #fff3c4}",
    "@keyframes bsAim{from{transform:rotate(0)}to{transform:rotate(360deg)}}",
    Q + ".bs-hull{position:absolute;z-index:2;pointer-events:none;box-sizing:border-box;background:linear-gradient(180deg,#e3eaee,#a3b2ba 55%,#6e7f89);box-shadow:inset 0 0 0 2px #1a272e}",
    Q + ".bs-hull.is-h{left:calc(var(--cs) * (.7 + var(--c)) + var(--cs) * .07);top:calc(var(--cs) * (.7 + var(--r)) + var(--cs) * .14);width:calc(var(--cs) * var(--len) - var(--cs) * .14);height:calc(var(--cs) * .72);border-radius:calc(var(--cs) * .2) calc(var(--cs) * .45) calc(var(--cs) * .45) calc(var(--cs) * .2)}",
    Q + ".bs-hull.is-v{left:calc(var(--cs) * (.7 + var(--c)) + var(--cs) * .14);top:calc(var(--cs) * (.7 + var(--r)) + var(--cs) * .07);height:calc(var(--cs) * var(--len) - var(--cs) * .14);width:calc(var(--cs) * .72);border-radius:calc(var(--cs) * .2) calc(var(--cs) * .2) calc(var(--cs) * .45) calc(var(--cs) * .45)}",
    Q + ".bs-hull.is-sunk{background:linear-gradient(180deg,#9b8f8c,#5d514e);opacity:.9}",
    Q + ".bs-tag{position:absolute;z-index:5;pointer-events:none;transform:translate(-50%,-50%);padding:1px 12px;border-radius:999px;background:rgba(4,23,16,.9);box-shadow:0 0 0 2px #ffd06a;font:700 22px/1.25 var(--font-ui);color:#ffe9a8;white-space:nowrap}",
    Q + ".bs-tag{padding:1px 6px;font:800 38px/1.15 var(--font-ui);letter-spacing:-.01em}" + Q + ".bs-tag.is-v{transform:translate(-50%,-50%) rotate(-90deg)}",   /* the sunk ships' names, readable from the sofa */
    Q + ".bs-fl{position:absolute;z-index:6;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#fff6d6,#ffc85a 40%,rgba(255,90,30,0) 72%)}",
    Q + ".bs-rip{position:absolute;z-index:6;pointer-events:none;border-radius:50%;border:4px solid var(--bs-ring)}",
    Q + ".bs-fleet{list-style:none;margin:0;padding:0;display:grid;gap:8px;width:var(--lw);flex:none}",
    Q + ".bs-fleet li{display:grid;gap:4px;padding:6px 12px 8px;border-radius:10px;background:rgba(4,23,16,.6);box-shadow:inset 0 0 0 1px var(--bs-line)}",
    Q + ".bs-fleet b{font:700 38px/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".bs-fleet .bs-len{display:flex;gap:4px}",
    Q + ".bs-fleet .bs-len i{display:block;width:22px;height:22px;border-radius:4px;background:#8fa3ad;box-shadow:inset 0 0 0 2px #1a272e}",
    Q + ".bs-fleet li.is-sunk{background:rgba(60,10,6,.7);box-shadow:inset 0 0 0 2px var(--bs-hit)}",
    Q + ".bs-fleet li.is-sunk b{text-decoration:line-through;text-decoration-thickness:3px;color:#ffb4a4}",
    Q + ".bs-fleet li.is-sunk .bs-len i{background:var(--bs-hit);box-shadow:inset 0 0 0 2px #4a0c06;position:relative}",
    Q + ".bs-fleet li.is-sunk .bs-len i::after{content:'';position:absolute;inset:3px;background:linear-gradient(45deg,transparent 40%,#fff 40% 60%,transparent 60%),linear-gradient(-45deg,transparent 40%,#fff 40% 60%,transparent 60%)}",
    Q + ".bs-fleet li.is-hurt .bs-len i.is-hit{background:var(--bs-hit)}",
    Q + ".bs-count{margin:2px 0 0;max-width:var(--lw);font:700 38px/1.15 var(--font-ui);color:var(--accent-bright)}",
    Q + ".bs-note{margin:0;font:600 22px/1.25 var(--font-ui);color:var(--text-2)}",
    Q + ".bs-stats{list-style:none;margin:2px 0 0;padding:8px 12px;display:grid;gap:3px;border-radius:10px;background:rgba(4,23,16,.7);box-shadow:inset 0 0 0 1px var(--bs-line);font:600 22px/1.25 var(--font-ui);color:var(--text-1)}",
    Q + ".bs-stats:empty{display:none}",
    Q + ".bs-stats b{color:var(--accent-bright)}",
    Q + ".bs-side.is-place .bs-chart{opacity:.38}",
    Q + ".bs-ready{flex:none;list-style:none;margin:0 auto;padding:0;display:flex;gap:40px;justify-content:center;align-items:center;height:74px;font:700 30px/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".bs-ready[hidden],.bs-log[hidden]{display:none}",
    Q + ".bs-ready li{display:flex;align-items:center;gap:12px;padding:4px 22px;border-radius:12px;background:rgba(4,23,16,.7);box-shadow:inset 0 0 0 2px var(--bs-line)}",
    Q + ".bs-ready li.is-ready{box-shadow:inset 0 0 0 3px var(--accent-bright);color:var(--accent-bright)}",
    Q + ".bs-ready .bs-tick{flex:none;width:34px;height:34px;border-radius:50%;box-shadow:inset 0 0 0 3px var(--bs-line);position:relative}",
    Q + ".bs-ready li.is-ready .bs-tick{background:var(--accent);box-shadow:none}",
    Q + ".bs-ready li.is-ready .bs-tick::after{content:'';position:absolute;left:11px;top:5px;width:9px;height:17px;border:solid #fff;border-width:0 4px 4px 0;transform:rotate(45deg)}",
    Q + ".bs-log{flex:none;list-style:none;margin:0;padding:6px 18px;display:grid;gap:2px;height:74px;box-sizing:border-box;overflow:hidden;align-content:center;border-radius:12px;background:var(--ink-2);box-shadow:var(--well-edge);font:500 22px/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".bs-log li{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".bs-log li:last-child{color:var(--text-1)}",
    Q + ".bs-meta{display:flex;justify-content:center;flex-wrap:wrap;gap:10px 14px;margin:0}",
    Q + ".bs-chip{display:inline-flex;align-items:center;padding:2px 16px;border-radius:999px;background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:600 22px/1.3 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".bs-chip:empty{display:none}",
    /* the lobby extras */
    Q + ".bsp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".bsp-sec .bg-row__desc,.bsp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".bg-fp__face .bs-coin{display:grid;place-items:center;width:100%;height:100%;font:400 var(--fs-xl)/1 var(--font-display);color:#1d1a2a}",
    'html[data-pgame="battleship"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".bs-t *{animation:none !important}"
  ].join("\n").replace(/(-?\d*\.?\d+)px/g, function (m, v) { v = +v; return Math.abs(v) <= 1 ? m : Math.round(v / 24 * 1e4) / 1e4 + "rem"; });   // (drawn in px on a 1920 x 1080 page, where 1rem = 24px; as rem the 960 x 540 page of a Fire TV app shows the very same table)
  (function addCSS() { if (document.getElementById("bst-css")) return; var st = document.createElement("style"); st.id = "bst-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert"} ---------- */
  function defaults() { return { version: "classic", over: {}, cpu: "skill" }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    return d;
  }
  function eff(c, n) {
    var x = {}, k; for (k in (c.over || {})) x[k] = c.over[k];
    return E.normalize(E.versionOpts(c.version, x), n || 2);
  }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* the rows api.rules draws: the engine's House rows for this Version and rules. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  var EXPERT_NOTE = "Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. What was measured over thousands of games: Easy beats a random shooter, Medium beats Easy about 3 games in 4, Hard beats Medium about 7 in 10. Expert is not measurably stronger than Hard when both hide their ships the same way (about 51% in Classic, 52% in Salvo); its edge in Salvo comes from where it hides its fleet. Only used when a computer plays.";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = 2, o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^bsp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>This table:</b> " + esc(E.describe(o) + ". " + ((BS.Brain && BS.Brain.NOTE) || "")));
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec bsp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="bspExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">' + esc(EXPERT_NOTE) + '</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    if (api.paintIcons) api.paintIcons(el);
    var eb = el.querySelector("#bspExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
  }
  function versionName(c) {
    var v = versionOf(c.version), k = 0; try { k = Object.keys(c.over || {}).length; } catch (e) { }
    return v.name + (k ? " · custom rules" : "") + (c.cpu === "expert" ? " · Expert computer" : "");
  }

  /* ---------- brief 101: Party save and continue (partysave.js: kit). The game is kept at a safe point after every move; Continue, Save and quit and the phones coming back by name are the host's ---------- */
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Battleship", key: KEY, E: E, min: 2, max: 2, eff: eff, defaults: defaults, versionName: versionName, loose: { first: 1 },
    text: function (G) { return G.ph === "place" ? "placing the fleets" : plural(G.turns, "shot turn"); } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n !== 2) throw new Error("Battleship needs exactly 2 seats");
    var f = function () { return (H.pace() || 1.8) / 1.8; };                                    // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(30, Math.round(ms * f() * spd())); };               // an animation's length
    var wait = function (ms) { return H.sleep(Math.max(0, ms) * spd() / 1.8); };                 // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) * spd() / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__bsp = { moves: 0, shots: 0, hits: 0, misses: 0, sunk: 0, calls: 0, agains: 0, placed: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, asks: 0, rejected: 0, mismatch: 0, saves: 0, events: [], scale: 1, finished: false, resumed: false, reveals: 0, errors: 0, E: E, PURE: PURE };

    // ---- the players: seat 0 = left chart, seat 1 = right chart (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = cfg.cpu === "expert" || h === "expert" ? "expert" : h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
      return away && k === "easy" ? "medium" : k;
    }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: human ? null : cpuSkill(H.isPhone(c), c), color: c }; }
    var players = SEATS.map(function (s, i) { return playerRec(i); });
    // a phone that is away or that left plays through the Brain: keep the engine's seat records in step with the host
    function syncPlayers() { G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var sig = players.map(function (p) { return p.name; }).join("|"), o = eff(cfg, n);
    // brief 101: the host's Save and continue. kept = the last kept copy of the game; a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var kept = null;
    if (SAVE && H.saveable({ gv: SAVE.gv, snapshot: function () { return kept; }, text: function () { return SAVE.text(kept); }, restore: function (sn) { G = SAVE.unpack(sn, n, cfg).G; kept = SAVE.pack(G); } })) {
      resumed = true; stats.resumed = true; G.players.forEach(function (p, i) { p.name = players[i].name; p.human = players[i].human; p.skill = players[i].skill; p.color = players[i].color; });
    }
    if (!G) G = E.newGame(o, players, g.__bsSeed != null ? g.__bsSeed >>> 0 : null, PREV && PREV.sig === sig ? { first: PREV.first, winner: PREV.winner } : null);
    stats.G = G;
    var O = G.o, SZ = G.size, version = versionOf(O.version), SC = ctxOf(O), IDS = SC.ids, SALVO = O.version === "salvo", NIDS = IDS.length;

    // ---- the TV screen ----
    H.frame('<div class="bs-t" id="bst"><div class="bs-top"><div class="bs-turn" id="bsTurn" role="status" data-stage-text><span class="bs-sw" id="bsSw" aria-hidden="true"></span><span id="bsTurnT"></span></div>' +
      '<div class="bs-call" id="bsCall" aria-live="polite" data-stage-text><b id="bsCallT"></b><span id="bsCallS"></span></div></div>' +
      '<div class="bs-main" id="bsMain"></div>' +
      '<ul class="bs-ready" id="bsReady" aria-label="Who is ready"></ul><ol class="bs-log" id="bsLog" aria-label="What happened"></ol></div>', "Players: use your phones");
    var $ = H.$, root = $("bst"), CS = 40, D = PURE.publicOf(E.snapshot(G, -1)), TV = PURE.tvView(E.snapshot(G, -1)), busy = false, finished = false, epoch = 0, askSeq = 0, evn = 0;
    var fpShow = !resumed, shownOver = false, againSeat = -1, dotsT = 0, dots = 0, thinking = -1, pushT = 0, logLines = [], callTok = 0, placeTok = 0, chain = Promise.resolve();
    var askOpen = {}, placeAsk = [0, 0], SNAP = [null, null], revealed = false, mv = null;
    function ph() { return busy && mv ? mv.kind : G.ph; }                       // the phase the table shows (the engine is a move ahead while a move is animated)
    function curSeat() { return busy && mv ? mv.s : G.cur; }
    H.music(ID);   // battleship/music.js: the solo page's own style

    // ---- the two charts (built once; the cells are painted from the display state D) ----
    (function build() {
      var h = "", t, i, r, c;
      for (t = 0; t < 2; t++) {
        h += '<section class="bs-side" id="bsSide' + t + '" style="--seat:' + hex(t) + '"><div class="bs-hd"><span class="bs-sw" style="--sw:' + hex(t) + '" aria-hidden="true"></span><h2><span id="bsName' + t + '"></span><span class="bs-wat">\'s waters</span></h2></div>' +
          '<div class="bs-row"><div class="bs-chart" id="bsCh' + t + '" style="--n:' + SZ + '" role="img" aria-label="Chart of ' + esc(G.players[t].name) + "'s waters: only the shots fired at them are shown\">" + '<span class="bs-lab"></span>';
        for (c = 0; c < SZ; c++) h += '<span class="bs-lab">' + (c + 1) + "</span>";
        for (r = 0; r < SZ; r++) { h += '<span class="bs-lab">' + LET.charAt(r) + "</span>"; for (c = 0; c < SZ; c++) h += '<div class="bs-c" data-r="' + r + '" data-c="' + c + '" data-v="0"><i></i></div>'; }
        h += '</div><div><ul class="bs-fleet" id="bsFl' + t + '"></ul><p class="bs-count" id="bsCnt' + t + '"></p><p class="bs-note" id="bsNote' + t + '"></p><ul class="bs-stats" id="bsStat' + t + '"></ul></div></div></section>';
      }
      $("bsMain").innerHTML = h;
      root.style.setProperty("--n", SZ);
    })();
    var chartEl = [$("bsCh0"), $("bsCh1")], cellEl = [[], []];
    [0, 1].forEach(function (t) { var els = chartEl[t].querySelectorAll(".bs-c"); for (var i = 0; i < els.length; i++) cellEl[t][+els[i].getAttribute("data-r") * SZ + +els[i].getAttribute("data-c")] = els[i]; });
    function paintCell(t, i) { var el = cellEl[t][i], v = D.grids[t][i]; if (el && el._v !== v) { el._v = v; el.setAttribute("data-v", v); } }
    function paintGrid(t) { for (var i = 0; i < SZ * SZ; i++) paintCell(t, i); }
    function domGrid(t) { var out = []; for (var i = 0; i < SZ * SZ; i++) out.push(+cellEl[t][i].getAttribute("data-v")); return out; }
    stats.domGrid = domGrid;
    function mid(t, r0, c0, r1, c1) { var cs = CS; return { x: cs * (.7 + (c0 + c1 + 1) / 2), y: cs * (.7 + (r0 + r1 + 1) / 2) }; }
    function renderTags(t) {
      var ch = chartEl[t], old = ch.querySelectorAll(".bs-tag"), i; for (i = 0; i < old.length; i++) old[i].remove();
      D.sunk[t].forEach(function (x) {   // Dec 2026: along the ship, turned for an upright one; a name longer than its ship leans toward the open water at one end, and stays on its chart
        var r0 = SZ, r1 = -1, c0 = SZ, c1 = -1; x.cells.forEach(function (q) { r0 = Math.min(r0, q[0]); r1 = Math.max(r1, q[0]); c0 = Math.min(c0, q[1]); c1 = Math.max(c1, q[1]); });
        var v = r1 > r0, p = mid(t, r0, c0, r1, c1), el = document.createElement("span"), open = function (r, c) { return r >= 0 && c >= 0 && r < SZ && c < SZ && !D.grids[t][r * SZ + c]; };
        el.className = "bs-tag" + (v ? " is-v" : ""); el.setAttribute("data-sunk", x.ship); el.style.left = p.x + "px"; el.style.top = p.y + "px"; el.textContent = x.name; ch.appendChild(el);
        var w = el.offsetWidth, over = (w - CS * x.cells.length) / 2, f1 = v ? open(r0 - 1, c0) : open(r0, c0 - 1), f2 = v ? open(r1 + 1, c0) : open(r0, c1 + 1), lo = CS * .7 + w / 2 + 2, hi = CS * (.7 + SZ) - w / 2 - 2;
        if (!w || hi < lo) return;
        var mv = over > 0 && f1 !== f2 ? (f2 ? over : -over) : 0;
        if (v) el.style.top = Math.max(lo, Math.min(hi, p.y + mv)) + "px"; else el.style.left = Math.max(lo, Math.min(hi, p.x + mv)) + "px";
      });
    }
    function renderFleet(t) {
      var host = $("bsFl" + t), sunkAt = {}; D.sunk[t].forEach(function (x) { sunkAt[x.at] = 1; });
      var hurt = {}; if (revealed && TV.fleets && TV.fleets[t]) TV.fleets[t].forEach(function (sh) { hurt[sh.at] = sh.hits.length; });
      host.innerHTML = SC.ids.map(function (id, k) {
        var d = SC.defs[id], sk = !!sunkAt[k], boxes = "", q;
        for (q = 0; q < d.len; q++) boxes += "<i" + (!sk && hurt[k] > q ? ' class="is-hit"' : "") + "></i>";
        return '<li class="' + (sk ? "is-sunk" : "") + (hurt[k] ? " is-hurt" : "") + '" data-at="' + k + '"><b>' + esc(d.name) + '</b><span class="bs-len" aria-label="' + d.len + ' squares">' + boxes + "</span></li>";
      }).join("");
    }
    function afloatOf(t) { return NIDS - D.sunk[t].length; }
    function renderCount(t) {
      var c = $("bsCnt" + t), nt = $("bsNote" + t), ann = O.announce, txt = "", note = "";
      if (revealed && TV.rows) { var rr = TV.rows.filter(function (r) { return r.s === t; })[0]; txt = "Ships afloat: " + rr.afloat + " of " + NIDS; }
      else if (ph() === "place") txt = "Ships: " + NIDS;
      else if (ann === "plain") { var sa = TV.side[t].afloat; txt = SALVO && sa >= 0 ? "Volley: " + plural(sa, "shot") : "Ships afloat: not announced"; note = "Sinkings are not announced."; }
      else txt = "Ships afloat: " + afloatOf(t) + " of " + NIDS;
      c.textContent = txt; nt.textContent = note;
    }
    function renderStatsBlock() {
      [0, 1].forEach(function (t) {
        var el = $("bsStat" + t);
        if (!revealed || !TV.rows) { el.innerHTML = ""; return; }
        var r = TV.rows.filter(function (x) { return x.s === t; })[0];
        el.innerHTML = "<li>Shots fired: <b>" + r.shots + "</b></li><li>Hits: <b>" + r.hits + "</b> (" + pct(r.acc) + ")</li><li>Ships left: <b>" + r.afloat + "</b></li>";
      });
    }
    function renderHead() {
      var sh = !fpShow && !shownOver && ph() === "fire" ? curSeat() : -1;
      [0, 1].forEach(function (t) {
        var e = $("bsName" + t); if (e.textContent !== G.players[t].name) e.textContent = G.players[t].name;
        var side = $("bsSide" + t); side.classList.toggle("is-shooter", sh === t); side.classList.toggle("is-target", sh >= 0 && sh !== t); side.classList.toggle("is-place", ph() === "place" && !fpShow);
        chartEl[t].setAttribute("aria-label", "Chart of " + G.players[t].name + "'s waters: only the shots fired at them are shown");
      });
    }
    function renderReady() {
      var el = $("bsReady"), place = ph() === "place" && !fpShow;
      var was = el.hidden; el.hidden = !place; $("bsLog").hidden = place;
      if (was !== el.hidden) layoutBoard();   // the band under the charts is always one row high; re-measure whenever it changes hands
      if (!place) return;
      el.innerHTML = [0, 1].map(function (t) { var rd = !!D.placed[t]; return '<li class="' + (rd ? "is-ready" : "") + '" data-ready="' + (rd ? 1 : 0) + '"><span class="bs-tick" aria-hidden="true"></span><span>' + esc(rd ? nm(t) + ": ready" : "Waiting for " + nm(t)) + "</span></li>"; }).join("");
    }
    function renderLog() { var l = $("bsLog"); if (l) l.innerHTML = logLines.slice(-2).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join(""); }
    function pushLog(t) { if (!t) return; logLines.push(t); if (logLines.length > 40) logLines.splice(0, 20); renderLog(); }
    function layoutBoard() {
      var a = $("bsMain"); if (!a || !a.isConnected) return false;
      var aw = a.clientWidth, ah = a.clientHeight; if (!aw || !ah) return false;
      var u = remPx() / 24, dp = Math.max(1, Math.round(g.devicePixelRatio || 1)), dn = function (v) { return Math.floor(v * dp) / dp; };   // u: the page's size against 1920 x 1080; a square is a whole number of DEVICE px
      var Ws = (aw - 28 * u) / 2, Lw = clamp(Math.floor(Ws * .3), 190 * u, 250 * u), cs1 = (Ws - Lw - 18 * u) / (SZ + .7), cs2 = (ah - 70 * u) / (SZ + .7);
      CS = Math.max(14 * u, dn(Math.min(cs1, cs2)));
      root.style.setProperty("--cs", CS + "px"); root.style.setProperty("--lw", Lw + "px");
      for (var it = 0; it < 5; it++) {   // measured, not guessed: the sides must fit the room the flex layout gave the charts
        var need = Math.max($("bsSide0").offsetHeight, $("bsSide1").offsetHeight); if (need <= ah + 1) break;
        CS = Math.max(14 * u, dn(CS - Math.max(1 / dp, (need - ah) / (SZ + .7)))); root.style.setProperty("--cs", CS + "px");
      }
      [0, 1].forEach(renderTags);
      return true;
    }

    // ---- the turn line, the call-out, the status ----
    function curK() { return TV && TV.ph === "fire" && !TV.over ? TV.k : 0; }
    function turnText() {
      if (fpShow) return "Who fires first?";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "";
      if (ph() === "place") return "Place your fleets in secret";
      var s = curSeat(), who = nm(s), k = busy && mv ? mv.k : curK();
      if (thinking === s && !busy) return who + " is aiming" + ".....".slice(0, dots % 4);
      if (againSeat === s && !busy) return who + " fires again";
      return k > 1 ? who + " fires " + k + " shots" : who + " fires";
    }
    function setTurn() {
      var el = $("bsTurnT"); if (!el) return;
      var t = turnText(); if (el.textContent !== t) el.textContent = t;
      var s = shownOver ? (G.winner >= 0 ? G.winner : G.cur) : curSeat(), sw = $("bsSw");
      sw.style.setProperty("--sw", hex(clamp(s, 0, 1))); sw.style.visibility = fpShow || ph() === "place" ? "hidden" : "visible";
    }
    function statusLine() {
      if (fpShow) return "Deciding who fires first…";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "Game over";
      if (ph() === "place") return "Place your fleets in secret";
      var s = curSeat(), c = colorOf(s);
      if (H.isHuman(c)) return nm(s) + ": aim on your phone";
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is aiming");
    }
    function callOut(title, sub, kind) {
      var b = $("bsCall"); if (!b) return; var tk = ++callTok;
      $("bsCallT").textContent = title; $("bsCallS").textContent = sub || ""; b.className = "bs-call" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) { try { b.animate([{ transform: "scale(.82)", opacity: .2 }, { transform: "scale(1.06)", opacity: 1, offset: .35 }, { transform: "scale(1)", opacity: 1 }], { duration: sp(380), easing: "ease-out" }); } catch (e) { } }
      return tk;
    }
    function idleCall() {
      if (fpShow) return callOut("Who fires first?", "", "calm");
      if (shownOver) return;
      if (ph() === "place") return callOut("Fleets hidden on the phones", "Each player hides a fleet on their own phone", "calm");
      var last = TV.last;
      if (!last) return callOut(nm(G.first) + " fires first", "Aim on the other player's chart", "calm");
    }
    function sync() { setTurn(); renderHead(); renderReady(); renderLog(); H.status(esc(statusLine())); }
    function renderSide() { [0, 1].forEach(function (t) { renderFleet(t); renderCount(t); renderTags(t); }); renderStatsBlock(); }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; setTurn(); }, 380); setTurn(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }

    // ================= the phones: a view built ONLY from snapshot(G, seat), told after the TV has finished a move =================
    function commit() { SNAP = [E.snapshot(G, 0), E.snapshot(G, 1)]; TV = PURE.tvView(E.snapshot(G, -1)); }
    function stepKey(i) { return G.ph === "place" ? "pl" + i + ":" + placeAsk[i] : "f" + G.ply + ":" + G.cur + ":" + epoch + ":" + askSeq; }
    function plInfo(i) { var c = colorOf(i); return { hex: hex(i), cpu: !H.isPhone(c), away: H.isAway(c) && H.isPhone(c) }; }
    var say = null;
    function phoneSt(c, kind) {
      var i = ixOf(c), snap = SNAP[i] || E.snapshot(G, i);
      var v = PURE.phoneView(snap, { pl: [plInfo(0), plInfo(1)], step: stepKey(i), ask: kind || null, busy: busy, say: say ? { s: say.s, t: say.text } : null });
      if (g.__bsAudit && g.__bsAudit.push) {   // tests only: what this push carried, and what was hidden at that moment (never read by the page)
        var foe = 1 - i, hid = G.fleet[foe] ? G.fleet[foe].map(function (sh) { return { id: sh.id, cells: sh.cells.slice(), r: sh.r, c: sh.c, d: sh.d }; }) : null;
        g.__bsAudit.push({ seat: i, json: JSON.stringify(v), ph: G.ph, over: G.over, foeFleet: hid, pubSunk: E.publicSunk(G, foe).map(function (x) { return x.ship; }), foeSeed: E._mix(G.sd, 0xA11CE + foe), ownSeed: E._mix(G.sd, 0xA11CE + i), sd: G.sd, rs: G.rs, ask: kind || null, t: Date.now() });
        if (g.__bsAudit.length > 6000) g.__bsAudit.splice(0, 2000);
      }
      return v;
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }

    // ================= animations =================
    function fly(el, keyframes, ms, opts) {
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function fx(t, r, c, cls, size, ms, kf) {   // a transient ring / flash over one cell
      if (calm()) return Promise.resolve();
      var el = document.createElement("span"), p = mid(t, r, c, r, c), w = CS * size;
      el.className = cls; el.style.left = (p.x - w / 2) + "px"; el.style.top = (p.y - w / 2) + "px"; el.style.width = w + "px"; el.style.height = w + "px"; chartEl[t].appendChild(el);
      return fly(el, kf, ms, { fill: "none" }).then(function () { el.remove(); });
    }
    function shake(t, ms) { return fly(chartEl[t], [{ transform: "translateX(0)" }, { transform: "translateX(-9px)", offset: .15 }, { transform: "translateX(8px)", offset: .35 }, { transform: "translateX(-6px)", offset: .55 }, { transform: "translateX(4px)", offset: .75 }, { transform: "translateX(0)" }], ms, { fill: "none" }); }
    function aim(t, cells, on) { cells.forEach(function (q) { var el = cellEl[t][q[0] * SZ + q[1]]; if (el) el.classList.toggle("is-aim", !!on); }); }
    function markLast(t, r, c) { Array.prototype.forEach.call(root.querySelectorAll(".bs-c.is-last"), function (e) { e.classList.remove("is-last"); }); if (r != null) { var el = cellEl[t][r * SZ + c]; if (el) el.classList.add("is-last"); } }
    var volleyCells = null;
    async function doStep(st) {
      var who = st.s != null && G.players[st.s] ? nm(st.s) : "";
      switch (st.k) {
        case "placed": stats.placed++; PURE.applyStep(D, st, SZ); H.sfx("place"); renderReady(); renderHead(); await wait(120); return;
        case "call": stats.calls++; volleyCells = st.cells; aim(1 - st.s, st.cells, true); H.sfx("cannon"); callOut(who + " fires " + st.n + " shots", "Every shot is answered in order", "calm"); await wait(900); return;
        case "shot": {
          stats.shots++; var t = st.t, cell = cn(st.r, st.c);
          if (!volleyCells) aim(t, [[st.r, st.c]], true);
          H.sfx("cannon"); await wait(volleyCells ? 360 : 620);
          aim(t, [[st.r, st.c]], false); PURE.applyStep(D, st, SZ); paintCell(t, st.r * SZ + st.c); markLast(t, st.r, st.c); if (D.sunk[t].length) renderTags(t);
          if (st.res === "miss") {
            stats.misses++; H.sfx("discard"); callOut(cell + ": MISS", "water only", "miss");
            fx(t, st.r, st.c, "bs-rip", 1, sp(620), [{ transform: "scale(.2)", opacity: .95 }, { transform: "scale(1.6)", opacity: 0 }]);
            fly(cellEl[t][st.r * SZ + st.c].firstChild, [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], sp(340));
          } else {
            stats.hits++; H.sfx("bump"); callOut(cell + ": HIT", st.ship && st.named ? "the " + st.name : "", "hit");
            fx(t, st.r, st.c, "bs-fl", 1.9, sp(520), [{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.2)", opacity: 0 }]);
            fly(cellEl[t][st.r * SZ + st.c].firstChild, [{ transform: "scale(2.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], sp(320));
          }
          await wait(volleyCells ? (st.res === "miss" ? 520 : 640) : 900);
          return;
        }
        case "sunk": {
          stats.sunk++; PURE.applyStep(D, st, SZ); st.cells.forEach(function (q) { paintCell(st.of, q[0] * SZ + q[1]); });
          H.sfx("conquer"); callOut("SUNK: " + st.name + "!", nm(st.of) + " loses the " + st.name, "sunk");
          renderFleet(st.of); renderCount(st.of); renderTags(st.of);
          if (!calm()) { st.cells.forEach(function (q) { fx(st.of, q[0], q[1], "bs-fl", 2.2, sp(760), [{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.4)", opacity: 0 }]); }); shake(st.of, sp(560)); }
          await wait(1500); return;
        }
        case "again": stats.agains++; againSeat = st.s; H.sfx("coin"); callOut(who + " hit, so " + who + " shoots again", "", "calm"); await wait(900); return;
        default: return;
      }
    }

    // ================= the moves =================
    function legalHas(s, m) { return E.moveOk(G, m); }
    function mismatchNow() { return JSON.stringify(D) !== JSON.stringify(PURE.publicOf(E.snapshot(G, -1))); }
    async function doApply(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return false; }
      var s = m.s, ev = r.ev, steps = PURE.stepsFor(ev, SC), line = null, ln = null, nShots = ev.filter(function (e) { return e.e === "shot"; }).length;
      mv = { s: s, kind: m.t === "place" ? "place" : "fire", k: nShots || 1 }; busy = true; epoch++; volleyCells = null; againSeat = -1;
      try { if (BS.Brain && BS.Brain.react) line = BS.Brain.react(G, ev); } catch (x) { line = null; }
      say = null; ln = PURE.lineFor(ev, nm, SC); stats.moves++; stats.events.push(ev.map(function (e) { return e.e; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      saveLive();
      try { for (var i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i]); } } catch (err) { stats.errors++; if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      if (mismatchNow()) { stats.mismatch++; D = PURE.publicOf(E.snapshot(G, -1)); [0, 1].forEach(paintGrid); }
      aim(0, [], false); Array.prototype.forEach.call(root.querySelectorAll(".bs-c.is-aim"), function (e) { e.classList.remove("is-aim"); });
      if (G.over) shownOver = true;
      if (line && line.text) say = line;
      commit(); busy = false; mv = null;
      if (ln) pushLog(ln.t);
      renderSide(); sync(); pushNow();
      return true;
    }
    function applyMove(m) { var p = chain.then(function () { return doApply(m); }); chain = p.then(function () { }, function () { }); return p; }   // one move at a time, in the order they came in
    function moveFromData(s, d) {
      if (!d || typeof d !== "object") return null;
      if (d.t === "place") return { t: "place", s: s, fleet: d.fleet };
      if (d.t === "fire") { if (Array.isArray(d.shots)) return { t: "fire", s: s, shots: d.shots }; return { t: "fire", s: s, r: d.r, c: d.c }; }
      return null;
    }
    function pickCpu(s) {
      var c = colorOf(s), m = null;
      if (H.isPhone(c)) return E.defaultMove(G, s, { plain: true });   // a phone that is away: the plain move (a random fleet, hunt and target)
      try { if (BS.Brain && BS.Brain.decide) m = BS.Brain.decide(G, s); } catch (e) { m = null; }
      if (!m || !E.moveOk(G, m)) m = E.defaultMove(G, s, { plain: true });
      return m;
    }
    /* a computer's shot: the "thinking" beat is visible; the search runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c), tf = 1; try { if (BS.Brain && BS.Brain.think && !away) tf = BS.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is aiming");
      startDots(s); sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(760 * tf * f()) - dt - Math.round(260 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's shot: one ask to their phone (select, then confirm, there); the answer is checked by the engine */
    async function humanMove(s, c) {
      var ep = epoch; askSeq++; stats.asks++;
      H.hint(nm(s) + ": aim on your phone");
      sync(); askOpen[c] = "fire";
      var r = await H.turn(c, phoneSt(c, "fire"), { title: againSeat === s ? "Shoot again" : "Your turn", sub: SALVO ? "Pick your shots, then Fire" : "Pick a square, then Fire", timeoutMs: g.__bsTO || 0 });
      delete askOpen[c];
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || m.t !== "fire" || !legalHas(s, m)) { stats.rejected++; H.toast("That shot is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    // ---- the placement phase: every seat hides its fleet at the same time, in secret ----
    async function placeSeat(s, tk) {
      var c = colorOf(s), first = true;
      while (H.live() && tk === placeTok && G.ph === "place" && !G.fleet[s]) {
        var m = null;
        if (H.isHuman(c)) {
          placeAsk[s]++; stats.asks++; askOpen[c] = "place"; sync();
          var r = await H.turn(c, phoneSt(c, "place"), { title: "Place your fleet", sub: "Hide your ships, then press Ready", timeoutMs: g.__bsTO || 0 });
          delete askOpen[c];
          if (!H.live() || tk !== placeTok) return;
          if (r && r.id === "move") {
            var mv = moveFromData(s, r.data);
            if (!mv || mv.t !== "place" || !E.moveOk(G, mv)) { stats.rejected++; H.toast("That fleet is not allowed. Try again."); continue; }
            m = mv; stats.phoneMoves++;
          } else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted (a rejoin, a rig): the seat is a person's again, ask again
          else continue;
        } else {
          // a computer, or a phone that is away: a short random beat, so the seats are ready at different times
          var away = H.isPhone(c), tf = 1; try { if (BS.Brain && BS.Brain.think && !away) tf = Math.min(1.6, BS.Brain.think(G, s) || 1); } catch (e) { tf = 1; }
          await wait(((first ? 700 : 400) + Math.random() * (away ? 1800 : 1200)) * tf); first = false;
          if (!H.live() || tk !== placeTok || G.ph !== "place" || G.fleet[s]) return;
          if (H.isHuman(c)) continue;
          m = pickCpu(s); if (!m) return;
          if (away) stats.awayMoves++; else stats.cpuMoves++;
        }
        if (m && !(await applyMove(m))) await wait(100);
      }
    }
    async function placePhase() {
      var tk = ++placeTok, loops = [], s;
      for (s = 0; s < n; s++) if (!G.fleet[s]) loops.push(placeSeat(s, tk));
      await Promise.all(loops);
      await chain;
    }
    async function loop() {
      while (H.live() && !G.over) {
        syncPlayers();
        if (G.ph === "place") { sync(); pushNow(); await placePhase(); if (!H.live()) return; if (G.ph === "fire") { fpShow = false; idleCall(); callOut(nm(G.first) + " fires first", "Both fleets are hidden. Aim on the other player's chart.", "calm"); await wait(1500); } continue; }
        var s = G.cur, c = colorOf(s), ep = epoch, m = null;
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

    // ================= the phones' own messages and the seats =================
    H.onView(function () { stats.views++; });   // nothing travels this way in Battleship: a phone only answers its ask
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); sync(); if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } } H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } }
      sync(); pushNow();
    });
    if (window.BattleshipPhoto && window.BattleshipPhoto.on()) window.BattleshipPhoto.page("tv");
    H.onEnd(function () { if (window.BGPhoto) window.BGPhoto.page(null); clearInterval(dotsT); clearTimeout(pushT); g.removeEventListener("resize", onResize); });
    function onResize() { if (!H.live()) return; layoutBoard(); }
    g.addEventListener("resize", onResize);

    // the Victory rows: the winner first, then the loser, with their shots and hits
    H.standings(function () {
      var rows = G.over ? E.standings(G) : null;
      return G.players.map(function (p, s) {
        var r = rows ? rows.filter(function (x) { return x.s === s; })[0] : null, win = !!r && r.win;
        return { name: p.name, color: hex(s), v: r ? (win ? "Wins" : "Fleet sunk") + " · " + r.hits + " of " + r.shots + " hit · " + plural(r.afloat, "ship") + " left" : "", s: [win ? 1 : 0, r ? r.afloat : 0, r ? r.hits : 0], win: win, at: s === G.first ? 0 : 1, k: s };
      });
    });
    /* tests: put the fleets by hand (the engine's own _setFleets keeps its invariants), redraw the table and let the turn start from it */
    stats.rig = function (r) {
      if (busy || fpShow || G.over || G.ph !== "place") return false;
      try { E._setFleets(G, r.fleets, { cur: r.cur }); } catch (e) { stats.rigError = String(e); return false; }
      if (r.first != null) G.first = r.first;
      if (G.ph === "fire") G.cur = r.cur != null ? r.cur : G.first;
      epoch++; placeTok++; commit(); D = PURE.publicOf(E.snapshot(G, -1)); [0, 1].forEach(paintGrid); renderSide(); sync(); pushNow();
      Object.keys(askOpen).forEach(function (c) { try { H.interrupt(c); } catch (e) { } }); return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, ph: G.ph, cur: G.cur, ply: G.ply, turns: G.turns, ask: Object.keys(askOpen).map(function (c) { return c + ":" + askOpen[c]; }), epoch: epoch, thinking: thinking, resumed: resumed, shownOver: shownOver, revealed: revealed, placed: D.placed.slice(), k: curK() }; };
    stats.sync = function () { if (!busy) { layoutBoard(); commit(); D = PURE.publicOf(E.snapshot(G, -1)); [0, 1].forEach(paintGrid); renderSide(); sync(); pushNow(); } };
    stats.shot = function () { var r = chartEl[0].getBoundingClientRect(); return { cs: CS, w: r.width, h: r.height }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.publicNow = function () { return { D: D, real: PURE.publicOf(E.snapshot(G, -1)) }; };

    // ================= the device: scale the Brain's budgets once so Hard / Expert never freeze a slow TV =================
    function calibrate() {
      var Br = BS.Brain; if (!Br || !Br.decide || !Br.setScale) return 1;
      if (!G.players.some(function (p) { return p.skill === "hard" || p.skill === "expert"; }) && cfg.cpu !== "expert") return 1;
      try {
        var G0 = E.newGame({ version: "classic" }, [{ name: "a", skill: "expert" }, { name: "b", skill: "expert" }], 11), q, mv;
        for (q = 0; q < 2; q++) { mv = E.defaultMove(G0, q, { plain: true }); if (mv) E.apply(G0, mv); }
        for (q = 0; q < 12 && !G0.over; q++) { mv = E.defaultMove(G0, G0.cur, { plain: true }); if (!mv || !E.apply(G0, mv).ok) break; }
        var t0 = now(); Br.decide(G0, G0.cur); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var sc = ms <= 400 ? 1 : clamp(400 / ms, .15, 1);   // an expert shot takes about 10 to 100 ms on the 4-core laptop; 400 ms is the line
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- the end: the winner first, THEN both real fleets, from snapshot(G, -1).fleets only ----
    function revealFleets() {
      var snap = E.snapshot(G, -1); if (!snap.over || !snap.fleets) return;
      TV = PURE.tvView(snap); revealed = true; stats.reveals++;
      [0, 1].forEach(function (t) {
        var ch = chartEl[t];
        TV.fleets[t].forEach(function (sh) {
          var el = document.createElement("span"); el.className = "bs-hull " + (sh.dir === "h" ? "is-h" : "is-v") + (sh.sunk ? " is-sunk" : "");
          el.setAttribute("data-ship", sh.id); el.setAttribute("data-owner", t); el.style.setProperty("--r", sh.r); el.style.setProperty("--c", sh.c); el.style.setProperty("--len", sh.len); ch.appendChild(el);
        });
        renderFleet(t); renderCount(t);
      });
      renderStatsBlock(); H.sfx("win");
    }
    stats.domShips = function () { return root.querySelectorAll("[data-ship],.bs-hull").length; };

    // ---- start: the table, who fires first, the fleets, then the shots ----
    layoutBoard(); [0, 1].forEach(paintGrid); renderSide(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    layoutBoard(); [0, 1].forEach(paintGrid); renderSide();
    H.hint(resumed ? "The saved game continues" : "Deciding who fires first…");
    stats.scale = calibrate();
    commit(); pushNow();
    if (resumed) {
      fpShow = false; sync(); pushNow();
      callOut("The saved game continues", G.ph === "place" ? "The fleets are being placed" : nm(G.cur) + " fires next", "calm"); pushLog("The saved game continues.");
      await wait(1500);
      if (!H.live()) return;
    } else {
      var fp = E.firstPlayer(G), B = BG();
      callOut("Who fires first?", "", "calm");
      if (fp.mode === "coin" && B && B.firstPlayer) {
        var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
        await H.first({ mode: "flip", layout: "peek", eyebrow: "Who fires first?", title: "Flip a coin for the first shot", players: H.fpPlayers(), rounds: rounds, winner: fp.winner,
          face: function (v) { return '<span class="bs-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads fires first" : "Tails"; },
          result: function (w) { return { title: nm(w) + " fires first", sub: fp.why }; } }, colorOf(fp.winner));
        if (!H.live()) return;
      }
      fpShow = false; pushLog(nm(fp.winner) + " fires first."); sync(); idleCall();
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots(); await chain;
    try { if (BS.Brain && BS.Brain.finish) BS.Brain.finish(G); } catch (e) { }
    saveLive();
    PREV = { sig: sig, first: G.first, winner: G.winner };
    var w = nm(G.winner);
    shownOver = true; sync(); H.hint("Game over"); H.status(esc(w + " wins!"));
    callOut(w + " wins!", "Every ship of " + nm(1 - G.winner) + "'s fleet is sunk", "win"); H.sfx("win"); pushNow();
    await wait(2600);
    if (!H.live()) return;
    revealFleets(); callOut(w + " wins!", "Both fleets revealed", "win"); sync(); pushNow();
    var tv = $("bst"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) layoutBoard(); }, 60); }   // the host adds New Game under the hint bar
    await wait(7000);
    if (!H.live()) return;
    var vr = E.standings(G).filter(function (r) { return r.win; })[0] || E.standings(G)[0];   // brief 104: the winner's shooting, as the solo page says it
    H.over(w, [[vr.shots === 1 ? "shot" : "shots", vr.shots], [vr.hits === 1 ? "hit" : "hits", vr.hits], ["accuracy", Math.round((vr.acc || 0) * 100) + "%"]]);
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
