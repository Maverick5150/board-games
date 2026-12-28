/* CHECKERS (draughts) in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../checkers/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows) and the computers are its
   brain (../checkers/brain.js: Easy / Medium / Hard / Expert). This file only drives them on the TV for exactly 2 seats, a phone or a computer in each:
   - the lobby: the five Versions (English, Russian, Brazilian on 8 x 8, International on 10 x 10, Canadian on 12 x 12) and every House row of the engine, each with a one-line description; an "Expert
     computer" switch of our own (the host's Computer skill row gives Easy / Normal / Hard); "Youngest player"; "Continue the saved game";
   - who goes first: the engine's own rule (the default is a card draw, high card starts: the shared BGUI show built by E.cardShow, the same one the solo page uses; or a coin toss, or the players
     simply decide); the seat that moves first takes the Version's first colour, and nobody sees the colours until the draw is over;
   - the table: a W x W board (G.W = 8, 10 or 12) with Light (White) always at the bottom, a-h / 1-8 (a-j / 1-10, a-l / 1-12) round the edge, the standard numbers on the dark squares in the Versions
     that are written by number (English 1-32, International 1-50, Canadian 1-72), men and kings (a crown mark), the last move, the captures counted from the board that is on the screen. A move is drawn from the engine's EVENTS: the
     piece slides along the whole PATH leg by leg, every captured piece vanishes as the leg that took it lands, a man that is crowned gets a
     flourish (see CheckersParty.stepsFor). The board you see is replayed from the steps and checked against the engine's board after every move;
   - computers: the Brain, with a visible "thinking" beat; its node budgets scale to the device (one short benchmark);
   - phones: select, then confirm. The phone has no rules: it gets the legal paths (with their text) and the TV validates every move with E.apply.
     The phone draws the board from its OWN colour's side (the Dark seat sees it turned 180 degrees); the TV shows Light at the bottom for everyone.
   BIG BOARDS: the board size is G.W everywhere (--n and --cw in the CSS are set from it, one stylesheet draws all three sizes). International and Canadian list one move per set of pieces taken, so the
   phones are sent every ROUTE (E.legalRoutes) and may click a chain any way round; the TV re-validates with E.apply, which takes any route to a listed move and records the listed one.
   CheckersParty (window.CheckersParty, module.exports) holds the pure helpers the node test checks against the engine: cellOf, stepsFor, applyStep,
   legalView, lineFor, countsOf, WHYTXT, whyLong, whyShort. Test hooks: window.__ckp (G, counters, rig(), state(), domBoard()). Never used by players. */
(function (g) {
  "use strict";
  var CK = g.Checkers, E = CK && CK.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var GEO = E.geometry({ version: "english" }), W8 = GEO.W;
  function colOf(p) { return (p - 1) & 1; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function samePath(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function startsWith(p, pre) { if (p.length < pre.length) return false; for (var i = 0; i < pre.length; i++) if (p[i] !== pre[i]) return false; return true; }
  /* where square sq is drawn: rot 0 = Light at the bottom (the TV, and the Light seat's phone), rot 1 = turned 180 degrees (the Dark seat's phone) */
  function cellOf(sq, rot, W) { W = W || 8; var g = E.geoFor(W), c = g.X[sq], r = g.Y[sq]; return rot ? { c: W - 1 - c, r: r } : { c: c, r: W - 1 - r }; }
  /* pieces of each colour on a board: [{men, kings, n}, {men, kings, n}] */
  function countsOf(b) {
    var r = [{ men: 0, kings: 0, n: 0 }, { men: 0, kings: 0, n: 0 }], i, p;
    for (i = 0; i < b.length; i++) { p = b[i]; if (p) { var c = colOf(p); if (p >= 3) r[c].kings++; else r[c].men++; r[c].n++; } }
    return r;
  }
  /* what the legal paths of a seat look like to a phone: the path, the notation, how many pieces it takes, whether it crowns, whether it is a jump.
     mj = a jump is compulsory, cj = a jump exists; max = the most pieces any path takes; lesser = squares of pieces that could capture without the
     majority rule (Brazilian) but may not, now (they are not in lg: the phone explains why) */
  function legalView(G, s) {
    var cf = E.cfgOf(G), L = cf.merge ? E.legalRoutes(G, s) : E.legal(G, s), lg = [], i, max = 0, cj = false, mj = false;   // International / Canadian: every route (a chain may be entered any way round)
    for (i = 0; i < L.length; i++) {
      var mi = E.moveInfo(G, L[i]), n = mi.caps.length;
      if (mi.cap) cj = true; if (n > max) max = n;
      lg.push({ p: L[i].path.slice(), t: mi.text, n: n, j: mi.cap ? 1 : 0, k: mi.crowned ? 1 : 0 });
    }
    mj = cf.must && cj;
    var lesser = [];
    if (mj && cf.maj) {
      var o2 = {}, k; for (k in G.o) o2[k] = G.o[k]; o2.maj = false;
      var L2 = E.genPaths(E.cfgFor(o2), G.b, G.col[s]), mv = E.movable(L);
      L2.forEach(function (p) { if (mv.indexOf(p[0]) < 0 && lesser.indexOf(p[0]) < 0) lesser.push(p[0]); });
    }
    return { lg: lg, mj: mj, cj: cj, max: max, lesser: lesser };
  }
  /* one step changes the displayed board; stepsFor() turns the engine's events of one move into steps, applyStep() plays one step on a board */
  function applyStep(Wb, st) {
    switch (st.k) {
      case "hop": Wb[st.to] = Wb[st.from]; Wb[st.from] = 0; break;
      case "capture": Wb[st.sq] = 0; break;
      case "king": if (Wb[st.sq] > 0 && Wb[st.sq] < 3) Wb[st.sq] += 2; break;
    }
    return Wb;
  }
  function stepsFor(board, ev) {
    var Wb = board.slice(), out = [], mv = null, caps = [], king = null;
    function push(st) { out.push(st); applyStep(Wb, st); }
    ev.forEach(function (e) { if (e.e === "move") mv = e; else if (e.e === "capture") caps.push(e); else if (e.e === "king") king = e; });
    if (mv) {
      var p = mv.path, h;
      out.push({ k: "lift", sq: p[0], piece: Wb[p[0]], s: mv.s, legs: p.length - 1, n: mv.n });
      for (h = 0; h < p.length - 1; h++) {
        push({ k: "hop", from: p[h], to: p[h + 1], hop: h, piece: Wb[p[h]], s: mv.s, last: h === p.length - 2, legs: p.length - 1 });
        caps.forEach(function (c) { if (c.hop === h) push({ k: "capture", sq: c.sq, piece: c.piece, hop: h, s: c.s }); });
        if (king && king.hop === h) push({ k: "king", sq: king.sq, hop: h, s: king.s });
      }
    }
    ev.forEach(function (e) {
      if (e.e === "win") push({ k: "win", s: e.s, why: e.why });
      else if (e.e === "draw") push({ k: "draw", why: e.why });
      else if (e.e === "over") push({ k: "over", winner: e.winner, why: e.why });
    });
    return out;
  }
  var WHYTXT = {
    captured: "Every piece was captured.", blocked: "The other player could not move.", repeat: "The same position came up three times.",
    moves40: "40 moves each with no man advanced and no piece taken.", kings: "15 moves each with only kings moving.", lone: "A lone king was not caught in 15 moves.",
    road: "A lone king on the main road was not caught in 5 moves.", balance: "The pieces have not changed for too long.", cap: "The move limit was reached.", stuck: "A blocked player draws (house rule)."
  };
  var WHYSHORT = { captured: "captured every piece", blocked: "left no move", repeat: "same position three times", moves40: "40 quiet moves each", kings: "15 king moves each", lone: "the lone king escaped", road: "the lone king held the main road", balance: "nothing changed", cap: "the move limit", stuck: "blocked" };
  /* International and Canadian (fam 3): the draw reasons are the engine's own words (E.drawText: "25 moves each of kings only", the lone-king counters), the other Versions keep their own lines */
  var FMJD = { repeat: 1, kings: 1, lone16: 1, lone5: 1 };
  ["lone16", "lone5"].forEach(function (w) { var t = E.drawText(w, 3); WHYTXT[w] = t.charAt(0).toUpperCase() + t.slice(1) + "."; WHYSHORT[w] = t; });   // every reason the engine can give has a line in both tables
  function whyLong(why, fam) { if (fam === 3 && FMJD[why]) { var t = E.drawText(why, 3); return t.charAt(0).toUpperCase() + t.slice(1) + "."; } return WHYTXT[why] || ""; }
  function whyShort(why, fam) { if (fam === 3 && FMJD[why]) return E.drawText(why, 3); return WHYSHORT[why] || ""; }
  /* the one line a phone shows for the move that was just played: {t, s, k} */
  function lineFor(G, ev, nm) {
    var mv = null, king = null;
    ev.forEach(function (e) { if (e.e === "move") mv = e; else if (e.e === "king") king = e; });
    if (!mv) return null;
    var cap = mv.n > 0, subs = [];
    if (cap) subs.push("took " + plural(mv.n, "piece"));
    if (king) subs.push("crowned a king");
    return { t: nm(mv.s) + " played " + E.moveText(G.o, mv.path, cap), s: subs.join(" · "), k: cap || king ? "win" : "" };
  }
  var PURE = { GEO: GEO, cellOf: cellOf, countsOf: countsOf, legalView: legalView, applyStep: applyStep, stepsFor: stepsFor, lineFor: lineFor, samePath: samePath, startsWith: startsWith, WHYTXT: WHYTXT, WHYSHORT: WHYSHORT, whyLong: whyLong, whyShort: whyShort };
  g.CheckersParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "checkers", PREV = null, KEY = "party-checkers-live";   // PREV: how the last game here ended (the House starters "take turns" and "the loser starts" read it). KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    crown: '<path d="M4 17.5 3 7.5l4.6 4 4.4-6.5 4.4 6.5 4.6-4-1 10Z"/><path d="M4.5 20.5h15"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "board"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["crown", "board"] });
    } catch (e) { }
  })();
  /* a piece drawn as a small SVG (the TV board, the player chips); a king has a crown mark and a double rim, so it never relies on colour alone */
  function PHCSS(Q) { var b = g.BGPhoto ? g.BGPhoto.base + "checkers/" : ""; return ("@Q@.ph-frame{--ck-lt:transparent; --ck-dk:transparent; --ck-dk2:transparent}\n@Q@.ph-frame .ck-bd{display:block; box-shadow:none}\n@Q@.ck-plane{display:grid; grid-template-columns:repeat(var(--n,8),1fr); grid-template-rows:repeat(var(--n,8),1fr)}\n@Q@.ph-frame .ck-pcs{z-index:3}\n@Q@.ph-frame .ck-pc.is-fly{z-index:30 !important}\n@Q@.ph-frame .ck-pc.is-lift svg{transform:none}\n@Q@.ph-frame .ck-sq .ck-n{left:5%; top:auto; bottom:1%; color:#e9c987; opacity:.7; text-shadow:0 1px 1px rgba(0,0,0,.8)}\n@Q@.ph-frame .ck-sq.is-pt{background:rgba(255,226,140,.30)}\n@Q@.ph-frame .ck-sq.is-sel{background:rgba(255,214,120,.36); box-shadow:inset 0 0 0 .16rem #ffe9a8, 0 0 .9rem rgba(255,220,130,.75)}\n@Q@.ph-frame .ck-files{top:calc(100% + var(--cw,12.5%) * .05); bottom:auto; left:0; right:0; height:calc(var(--cw,12.5%) * .36)}\n@Q@.ph-frame .ck-ranks{left:auto; right:calc(var(--cw,12.5%) * -.41); top:0; bottom:0; width:calc(var(--cw,12.5%) * .36)}\n@Q@.ph-frame .ck-files i, @Q@.ph-frame .ck-ranks i{display:grid; place-items:center; padding:0; color:#e7c07a; opacity:.85; text-shadow:0 1px 1px rgba(0,0,0,.9)}\n@Q@.ph-frame[data-phv=\"ph\"] .ck-ranks, @Q@.ph-frame[data-phv=\"ph\"] .ck-sq.has-p .ck-n{display:none}\n@Q@.ph-frame .ck-pc.is-jp .ph-b{filter:drop-shadow(0 0 .35rem #ff9f7a)}\n@Q@.ph-frame .ck-pc.ck-ghost .ph-u{opacity:.35}\nhtml[data-photo=\"checkers\"] .ck-tok{background:center 54%/152% no-repeat} html[data-photo=\"checkers\"] .ck-tok svg{display:none}\nhtml[data-photo=\"checkers\"] .ck-tok.is-l, html[data-photo=\"checkers\"] .is-l>.ck-tok{background-image:url(@B@m-l-ph-body.webp)} html[data-photo=\"checkers\"] .ck-tok.is-d, html[data-photo=\"checkers\"] .is-d>.ck-tok{background-image:url(@B@m-d-ph-body.webp)}\nhtml[data-photo=\"checkers\"].ck-black .ck-tok.is-d, html[data-photo=\"checkers\"].ck-black .is-d>.ck-tok, html[data-photo=\"checkers\"] .ck-tok.is-d.ck-black{background-image:url(@B@m-b-ph-body.webp)}").split("@Q@").join(Q).split("@B@").join(b); }
  function pieceSVG(code) {
    var k = code >= 3;
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="46"/>' + (k ? '<circle class="rim2" cx="50" cy="50" r="46" fill="none"/>' : "") + '<circle class="top" cx="50" cy="50" r="38"/><circle class="inr" cx="50" cy="50" r="29" fill="none"/>' +
      '<ellipse class="hi" cx="40" cy="36" rx="14" ry="8"/>' + (k ? '<path class="crown" d="M28 66 25 36 40 49 50 30 60 49 75 36 72 66Z"/><rect class="crown" x="28" y="68" width="44" height="7" rx="2"/>' : "") + "</svg>";
  }

  /* ---------- the CSS (scoped by html[data-pgame="checkers"]) ---------- */
  var Q = 'html[data-pgame="checkers"] ';
  var CSS = [
    'html[data-pgame="checkers"], html[data-game="checkers"] { --accent: #9a9330; --accent-bright: #c9c15a; --accent-deep: #2a2608; --accent-ink: #14130a; --accent-text: #b9b248; --accent-paper: #5c5a1c; --accent-glow: rgba(154, 147, 48, .3); --ck-lt: #dccfa6; --ck-dk: #5b4222; --ck-dk2: #4a341a; --ck-l: #f4ecd2; --ck-lr: #a99a6e; --ck-d: #b8232f; --ck-dr: #f2d9d0; --ck-dk-ink: #7a1119; }',
    'html[data-pgame="checkers"].ck-black, html[data-pgame="checkers"] .ck-black { --ck-d: #2c2c34; --ck-dr: #d5d8e0; --ck-dk-ink: #0c0c10; }',
    /* the pieces (TV board and chips): Light = ivory, Dark = crimson (English "Red") or charcoal (Russian / Brazilian "Black"), both with a bright rim */
    Q + ".bg-player__meta{white-space:normal;overflow:visible;text-overflow:clip}",
    Q + ".ck-pc svg,.ck-tok svg{display:block;width:100%;height:100%;overflow:visible}",
    Q + ".is-l .rim{fill:var(--ck-lr)}" + Q + ".is-l .top{fill:var(--ck-l)}" + Q + ".is-l .inr{stroke:#c9b98a;stroke-width:3}" + Q + ".is-l .hi{fill:#fff;opacity:.55}" + Q + ".is-l .crown{fill:#8a5f10;stroke:#4a3206;stroke-width:2.5}" + Q + ".is-l .rim2{stroke:#8a5f10;stroke-width:4}",
    Q + ".is-d .rim{fill:var(--ck-dr)}" + Q + ".is-d .top{fill:var(--ck-d)}" + Q + ".is-d .inr{stroke:rgba(255,255,255,.28);stroke-width:3}" + Q + ".is-d .hi{fill:#fff;opacity:.22}" + Q + ".is-d .crown{fill:#f6d768;stroke:#6b4a06;stroke-width:2.5}" + Q + ".is-d .rim2{stroke:#f6d768;stroke-width:4}",
    Q + ".ck-tok{display:block;width:100%;height:100%}",
    Q + ".ck-sw{display:inline-block;flex:none;width:2.1rem;height:2.1rem;border-radius:50%;box-shadow:0 0 0 .2rem var(--sw,#888)}",
    /* the screen: the board on the left, the players on the right */
    Q + ".ck-t{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".ck-t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".ck-main{display:flex;flex-direction:column;min-width:0;min-height:0}",
    Q + ".ck-turn{position:relative;flex:none;height:3.6rem;display:grid;place-items:center;text-align:center;min-width:0}",
    Q + ".ck-idle{display:flex;align-items:center;justify-content:center;gap:.8rem;max-width:100%;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap}",
    Q + ".ck-idle span#ckTurnT{overflow:hidden;text-overflow:ellipsis}",
    Q + ".ck-banner{position:absolute;inset:.1rem 0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1rem;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(52,46,12,.97),rgba(20,18,6,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .6rem 1.6rem rgba(0,0,0,.55);text-align:center;pointer-events:none;opacity:0;visibility:hidden;padding:0 1rem}",
    Q + ".ck-banner.is-on{opacity:1;visibility:visible}",
    Q + ".ck-banner b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-xl)/1.1 var(--font-display);color:#fff0b8}",
    Q + ".ck-banner span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.25 var(--font-ui);color:#f6efd6}",
    Q + ".ck-banner span:empty{display:none}",
    Q + ".ck-banner.is-win{background:linear-gradient(180deg,rgba(84,70,10,.97),rgba(30,24,4,.97))}",
    Q + ".ck-banner.is-calm{background:linear-gradient(180deg,rgba(30,28,18,.96),rgba(14,13,8,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .5rem 1.2rem rgba(0,0,0,.45)}",
    Q + ".ck-banner.is-calm b{color:var(--gold-100)}",
    Q + ".ck-area{flex:1;min-height:0;display:grid;place-items:center;overflow:visible}",
    Q + ".ck-under{flex:none;min-height:3.9rem;margin:0;padding:.1rem .2rem;text-align:left;font:var(--fw-body) var(--fs-md)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".ck-under b{color:var(--gold-100);font-weight:var(--fw-ui-strong)}",
    Q + ".ck-under.is-must{color:#ffe08a}",
    /* the board: a wooden frame with the files and ranks on it; everything inside is sized from --bs (the board's side in px) */
    Q + ".ck-frame{position:relative;user-select:none;box-sizing:border-box;width:calc(var(--bs) + var(--pad) * 2);height:calc(var(--bs) + var(--pad) * 2);padding:var(--pad);border-radius:1rem;background:linear-gradient(180deg,#6a4e29 0%,#4a341a 55%,#33230f 100%);box-shadow:inset 0 2px 0 rgba(255,230,170,.35),inset 0 -.3rem .7rem rgba(20,10,0,.55),0 .6rem 1.6rem rgba(0,0,0,.6),0 0 0 .18rem var(--accent)}",
    Q + ".ck-bd{position:relative;width:var(--bs);height:var(--bs);display:grid;grid-template-columns:repeat(var(--n,8),1fr);grid-template-rows:repeat(var(--n,8),1fr);box-shadow:0 0 0 2px rgba(0,0,0,.5)}",
    Q + ".ck-sq{position:relative;min-width:0;min-height:0;background:var(--ck-lt)}",
    Q + ".ck-sq.is-dk{background:linear-gradient(135deg,var(--ck-dk),var(--ck-dk2))}",
    Q + ".ck-sq .ck-n{position:absolute;z-index:4;left:.2rem;top:0;font:var(--fw-ui) var(--fs-sm)/1.1 var(--font-ui);color:#f1e3b6;opacity:.6;pointer-events:none}",
    Q + ".ck-frame[data-w='10'] .ck-sq .ck-n," + Q + ".ck-frame[data-w='12'] .ck-sq .ck-n{left:2px;font-weight:700;font-size:max(.875rem,calc(var(--sq,40px) * .26));opacity:.95;text-shadow:0 0 2px #000,0 1px 1px #000}",
    Q + ".ck-sq.is-from{box-shadow:inset 0 0 0 .2rem var(--lm,#fff);background:linear-gradient(var(--lm28,rgba(255,255,255,.28)),var(--lm28,rgba(255,255,255,.28))),linear-gradient(135deg,var(--ck-dk),var(--ck-dk2))}",
    Q + ".ck-sq.is-via{box-shadow:inset 0 0 0 .14rem var(--lm70,rgba(255,255,255,.7))}",
    Q + ".ck-sq.is-to{box-shadow:inset 0 0 0 .3rem var(--lm,#fff),inset 0 0 1.4rem rgba(255,255,255,.28);background:linear-gradient(var(--lm38,rgba(255,255,255,.38)),var(--lm38,rgba(255,255,255,.38))),linear-gradient(135deg,var(--ck-dk),var(--ck-dk2))}",
    Q + ".ck-sq.is-hv{box-shadow:inset 0 0 0 .3rem #fff6c4,inset 0 0 1.2rem rgba(255,236,150,.6)}",
    Q + ".ck-sq.is-pt{box-shadow:inset 0 0 0 .22rem #fff6c4;background:linear-gradient(135deg,#7a6330,#5a4620)}",
    Q + ".ck-sq.is-cap{box-shadow:inset 0 0 0 .26rem #ff9f7a,inset 0 0 1.4rem rgba(255,90,60,.55)}",
    Q + ".ck-sq.is-jmp{animation:ckjmp 1.3s ease-in-out infinite}",
    "@keyframes ckjmp{0%,100%{box-shadow:inset 0 0 0 .1rem rgba(255,224,138,.35)}50%{box-shadow:inset 0 0 0 .3rem rgba(255,224,138,.95),inset 0 0 1.2rem rgba(255,224,138,.4)}}",
    Q + ".ck-pcs{position:absolute;inset:0;pointer-events:none}",
    Q + ".ck-pc{position:absolute;left:0;top:0;width:var(--cw,12.5%);height:var(--cw,12.5%);padding:calc(var(--cw,12.5%) * .12);box-sizing:border-box;will-change:transform}",
    Q + ".ck-num .ck-pc{padding:calc(var(--cw,12.5%) * .2) calc(var(--cw,12.5%) * .12) calc(var(--cw,12.5%) * .12) calc(var(--cw,12.5%) * .2)}",
    Q + ".ck-frame[data-w='10'].ck-num .ck-pc," + Q + ".ck-frame[data-w='12'].ck-num .ck-pc{padding:calc(var(--cw) * .2) calc(var(--cw) * .1) calc(var(--cw) * .1) calc(var(--cw) * .2)}",
    Q + ".ck-pc svg{filter:drop-shadow(0 .18rem .14rem rgba(0,0,0,.55))}",
    Q + ".ck-pc.is-fly{z-index:5}",
    Q + ".ck-pc.is-lift svg{filter:drop-shadow(0 .5rem .4rem rgba(0,0,0,.55))}",
    Q + ".ck-burst{position:absolute;left:0;top:0;width:var(--cw,12.5%);height:var(--cw,12.5%);z-index:7;pointer-events:none;border-radius:50%}",
    Q + ".ck-files,.ck-ranks{position:absolute;display:grid;pointer-events:none;color:#ffe7b0;font:800 1.5rem/1 var(--font-ui);text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000}",
    /* the numbers and the letters of the board (Dec 2026): 26 px or more in the TV picture, light with a dark edge, over the men */
    Q + ".ck-frame{--nfl:1.5rem}" + Q + ".ck-frame.ph-frame{--nfl:1.8rem}",
    Q + ".ck-nums{position:absolute;inset:0;z-index:6;pointer-events:none}",
    Q + ".ck-nl{position:absolute;left:0;top:0;width:var(--cw,12.5%);height:var(--cw,12.5%);font-style:normal}",
    Q + ".ck-nl b{position:absolute;left:4%;top:1%;font:800 max(var(--nfl),calc(var(--sq,45px) * .3))/1 var(--font-ui);letter-spacing:-.02em;color:#fff3d6;text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000,0 .05em .1em #000}",
    Q + ".ph-frame .ck-nl b{top:auto;bottom:calc(50% - .67 * 50% + 3%)}",
    Q + ".ck-el{position:absolute;left:0;top:0;width:var(--cw,12.5%);height:var(--cw,12.5%);display:grid;place-items:center;font:800 var(--nfl)/1 var(--font-ui);font-style:normal;color:#ffd27a;text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000,0 .05em .1em #000}",
    Q + ".ck-files{left:var(--pad);right:var(--pad);bottom:0;height:var(--pad);grid-template-columns:repeat(var(--n,8),1fr)}",
    Q + ".ck-ranks{top:var(--pad);bottom:var(--pad);left:0;width:var(--pad);grid-template-rows:repeat(var(--n,8),1fr)}",
    Q + ".ck-files i,.ck-ranks i{display:grid;place-items:center;font-style:normal}",
    /* the side column: the two players, the log */
    /* the photograph look (ui/photo.js), as on the phone page */
    PHCSS(Q),
    Q + ".ck-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".ck-meta{display:flex;flex-wrap:wrap;gap:.4rem .5rem}",
    Q + ".ck-chip{display:inline-flex;align-items:center;padding:.25rem .75rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".ck-chip--v{color:var(--gold-100)}",
    Q + ".ck-chip:empty{display:none}",
    Q + "#ckPl.bg-players{grid-template-columns:minmax(0,1fr);gap:.6rem;padding:.25rem 0 0}",
    Q + "#ckPl .bg-player{padding:.5rem .8rem .6rem .5rem}",
    Q + "#ckPl .bg-token{width:2.6rem;height:2.6rem;padding:.2rem;box-sizing:border-box;background:transparent}",
    Q + "#ckPl .bg-badge{flex:none;min-width:2.8rem;height:2.3rem;padding:0 .5rem;font-size:1.55rem;text-align:center}",   /* the count of men taken: 26 px in the TV picture */
    Q + ".ck-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".ck-say{display:flex;align-items:center;gap:.5rem;margin:0;min-height:1.6rem;font:italic 400 var(--fs-md)/1.3 var(--font-display);color:var(--text-2)}",
    Q + ".ck-say:empty{display:none}",
    Q + ".ck-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".ck-log li{overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
    Q + ".ck-log li:last-child{color:var(--text-1)}",
    Q + ".ck-log:empty{display:none}",
    Q + ".ck-t.is-over .ck-log li:nth-last-child(n+3){display:none}",
    /* the lobby extras */
    Q + ".ckp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".ckp-sec .bg-row__desc,.ckp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".bg-fp__face .ck-coin{display:grid;place-items:center;width:100%;height:100%;font:400 var(--fs-xl)/1 var(--font-display);color:#1d1a2a}",
    'html[data-pgame="checkers"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".ck-t *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("ckt-css")) return; var st = document.createElement("style"); st.id = "ckt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert", youngest: Luxe seat number of the youngest phone} ---------- */
  function defaults() { return { version: "english", over: {}, cpu: "skill", youngest: 0 }; }
  function fixOver(x) { if (x.reps === "3") x.reps = 3; return x; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version" && k !== "youngest") d.over[k] = c.over[k]; });
    fixOver(d.over);
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    d.youngest = Math.max(0, Math.floor(+c.youngest) || 0);
    return d;
  }
  /* the options the table is played with: the engine's normalize() */
  function eff(c, n, yIx) {
    var x = {}, k; for (k in (c.over || {})) x[k] = c.over[k];
    fixOver(x);
    if (x.first === "youngest") x.youngest = yIx == null ? 0 : yIx;
    return E.normalize(E.versionOpts(c.version, x), n || 2);
  }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* the rows api.rules draws: the engine's House rows. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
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
    var af = document.activeElement, keepId = af && af.id && /^ckp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], rsec = secs[1], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>This table:</b> " + esc(E.describe(o) + ". " + E.versionInfo(o.version).label + ". " + ((CK.Brain && CK.Brain.NOTE) || "")));
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec ckp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="ckpExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. Expert looks deepest and thinks a little longer. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    // the youngest player goes first (computers have no age); nobody picked = the first seat
    if (o.first === "youngest" && rsec) {
      var ph = seatedPhones(), yo = ph.filter(function (p) { return p.seat === cfg.youngest; })[0];
      var row = '<div class="ps-rule"><span class="bg-tag bg-tag--official">official</span><button type="button" class="bg-row aibtn" id="ckpYoung"><span class="bg-row__main"><span class="bg-row__title">Youngest player</span></span><span class="bg-sr">: </span><span class="ps-val">' + esc(yo ? yo.name : ph.length ? "Press OK to pick" : "Waiting for phones") + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>';
      var rr = null;
      Array.prototype.forEach.call(rsec.querySelectorAll(".ps-rule"), function (r) { var t = r.querySelector(".bg-row__title"); if (t && /Who starts/.test(t.textContent)) rr = r; });
      if (rr) rr.insertAdjacentHTML("afterend", row); else { var pr = rsec.querySelector(".ps-rules"); if (pr) pr.insertAdjacentHTML("afterbegin", row); }
    }
    if (api.paintIcons) api.paintIcons(el);
    var eb = el.querySelector("#ckpExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    var yb = el.querySelector("#ckpYoung"); if (yb) yb.onclick = function () {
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
  function ruleLine(O) {
    var p = [];
    p.push(O.capture === "must" ? "A jump is compulsory" : "Jumps are optional");
    if (O.maj) p.push("take the most pieces");
    p.push(O.fly ? "kings fly" : "kings step one square");
    p.push(O.back ? "men jump backward" : "men go forward only");
    return p.join(" · ");
  }

  /* ---------- brief 101: Party save and continue (partysave.js: kit). The game is kept at a safe point after every move; Continue, Save and quit and the phones coming back by name are the host's ---------- */
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Checkers", key: KEY, E: E, min: 2, max: 2, eff: eff, defaults: defaults, versionName: versionName, loose: { first: 1, youngest: 1 },
    text: function (G) { var c = countsOf(G.b); return "move " + G.ply + ", " + c[0].n + " pieces to " + c[1].n; } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n !== 2) throw new Error("Checkers needs exactly 2 seats");
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(40, Math.round(ms * f())); };    // an animation's length
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__ckp = { hops: 0, captures: 0, kings: 0, moves: 0, wins: 0, draws: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], hovers: 0, views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, asks: 0, rejected: 0, rejMsgs: [], mismatch: 0, saves: 0, events: [], scale: 1, finished: false, resumed: false, E: E, PURE: PURE };

    // ---- the players: seat 0 / seat 1, a phone or a computer each (phones keep their names; computers get fresh random names from the host) ----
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
    var O = G.o, version = versionOf(O.version), CN = E.colorNames(O.version), MEN = G.men, W = G.W, FAM = E.cfgOf(G).fam, NUMBERED = E.versionInfo(O.version).numbering === "numbers", BI = E.boardInfo(W);

    // ---- the TV screen ----
    var files = "", ranks = "", sqHTML = "", fi, ri, rr0, cc0;
    for (fi = 0; fi < W; fi++) files += "<i>" + "abcdefghijkl".charAt(fi) + "</i>";
    for (ri = 0; ri < W; ri++) ranks += "<i>" + (W - ri) + "</i>";
    for (rr0 = 0; rr0 < W; rr0++) for (cc0 = 0; cc0 < W; cc0++) {
      var sqn = BI.squareOf(rr0, cc0);   // row from the top with White at the bottom, column from the left; -1 = a light square
      sqHTML += sqn >= 0 ? '<div class="ck-sq is-dk" data-sq="' + sqn + '"></div>' : '<div class="ck-sq"></div>';
    }
    var LAB = '<div class="ck-files" aria-hidden="true">' + files + '</div><div class="ck-ranks" aria-hidden="true">' + ranks + "</div>";
    var PH = g.BGPhoto && g.BGPhoto.on() ? g.BGPhoto : null; if (PH) PH.page(ID, "tv");
    /* the square numbers in a layer of their own over the men, so a man never hides one; on the photographed board the edge letters stand there too (as on the game's page) */
    var NL = "", ni;
    function nb(sq) { if (!PH || W <= 8) return "<b>"; var c = cellOf(sq, 0, W); return '<b style="font-size:calc(1.6rem / ' + PH.project((c.c + .5) / W - .5, (c.r + .5) / W - .5, "tv").k.toFixed(3) + ')">'; }   // the small squares of the 10 x 10 and 12 x 12 boards: all the same size
    if (NUMBERED) for (ni = 0; ni < W * W / 2; ni++) NL += '<i class="ck-nl" style="transform:' + tf(ni) + '">' + nb(ni) + (ni + 1) + "</b></i>";
    if (PH) { for (ni = 0; ni < W; ni++) NL += '<i class="ck-el" style="transform:' + PH.tf(ni, W - .27, W, "tv") + '">' + "abcdefghijkl".charAt(ni) + "</i>"; for (ni = 0; ni < W; ni++) NL += '<i class="ck-el" style="transform:' + PH.tf(W - .27, ni, W, "tv") + '">' + (W - ni) + "</i>"; }
    H.frame('<div class="ck-t" id="ckt"><div class="ck-main"><div class="ck-turn" id="ckTurn" role="status" data-stage-text><div class="ck-idle" id="ckIdle"><span class="ck-sw" id="ckSw" aria-hidden="true"></span><span id="ckTurnT"></span></div>' +
      '<div class="ck-banner" id="ckBanner" aria-live="polite"><b id="ckBannerT"></b><span id="ckBannerS"></span></div></div>' +
      '<div class="ck-area" id="ckArea"><div class="ck-frame' + (NUMBERED ? " ck-num" : "") + (O.version === "english" ? "" : " ck-black") + '" id="ckFrame" style="--n:' + W + ';--cw:' + (100 / W) + '%" data-w="' + W + '" data-stage-solid data-toast-avoid role="img" aria-label="The Checkers board"><div class="ck-bd" id="ckBd">' + (PH ? '<div class="ph-plane ck-plane">' + sqHTML + "</div>" : sqHTML) + '<div class="ck-pcs" id="ckPcs"></div>' + (NL ? '<div class="ck-nums" aria-hidden="true">' + NL + "</div>" : "") + '</div>' + (PH ? "" : LAB) + "</div></div>" +
      '</div>' +
      '<aside class="ck-side" aria-label="The players"><div class="ck-meta"><span class="ck-chip ck-chip--v" id="ckVer"></span><span class="ck-chip" id="ckRule"></span><span class="ck-chip" id="ckMove"></span></div>' +
      '<ul class="bg-players" id="ckPl" aria-label="Players"></ul><p class="ck-stat" id="ckStat" role="status"></p><p class="ck-under" id="ckUnder" data-stage-text></p><p class="ck-say" id="ckSay" data-stage-text></p><ol class="ck-log" id="ckLog" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, frame = $("ckFrame"), pcs = $("ckPcs"), BS = 400, PAD = 40, DB = G.b.slice(), PB = G.b.slice(), busy = false, finished = false, epoch = 0, askSeq = 0, bannerTok = 0, evn = 0, evLine = null, say = null;
    var fpShow = !resumed, shownOver = G.over, hvK = {}, hover = null, dotsT = 0, dots = 0, thinking = -1, closeAskOpen = null, lastMv = null, pushT = 0, lastRej = null, rejN = 0, logLines = [], sqEl = {}, els = [];
    if (O.version !== "english") document.documentElement.classList.add("ck-black");
    Array.prototype.forEach.call(frame.querySelectorAll(".ck-sq.is-dk"), function (e) { sqEl[+e.getAttribute("data-sq")] = e; });
    $("ckVer").textContent = version.name;
    $("ckRule").textContent = O.capture === "must" ? "Jumps compulsory" : "Jumps optional";
    H.music("rummy500");
    if (PH) PH.board(frame, { game: ID, pic: "board" + W, view: "tv" });
    function pieceHTML(code) { return PH ? PH.piece(ID, (code >= 3 ? "k-" : "m-") + (colOf(code) === 0 ? "l" : O.version === "english" ? "d" : "b"), "tv") : pieceSVG(code); }
    function zOf(e, sq) { if (PH) e.style.zIndex = 2 + cellOf(sq, 0, W).r; }
    function setLm(seat) {   // the last-move tint in the mover's seat colour (rgba steps computed here: no color-mix on an old TV browser)
      var h = String(hex(seat) || "#fff").replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&");
      var r = parseInt(h.slice(0, 2), 16) || 255, gg = parseInt(h.slice(2, 4), 16) || 255, bb = parseInt(h.slice(4, 6), 16) || 255, a = function (x) { return "rgba(" + r + "," + gg + "," + bb + "," + x + ")"; };
      frame.style.setProperty("--lm", "#" + h); frame.style.setProperty("--lm28", a(.28)); frame.style.setProperty("--lm38", a(.38)); frame.style.setProperty("--lm70", a(.7));
    }
    var trail = [];
    function tokHTML(s) { return '<span class="ck-tok ' + (G.col[s] === 0 || hideStart() ? "is-l" : "is-d") + (O.version === "english" ? "" : " ck-black") + '">' + pieceSVG(1) + "</span>"; }

    // ---- the pieces: one element per piece, placed with a transform in units of its own size (12.5% of the board) ----
    function tf(sq) { var c = cellOf(sq, 0, W); if (PH) return PH.tf(c.c, c.r, W, "tv"); return "translate(" + c.c * 100 + "%," + c.r * 100 + "%)"; }
    function mkPiece(code, sq) {
      var e = document.createElement("div"); e.className = "ck-pc " + (colOf(code) === 0 ? "is-l" : "is-d") + (code >= 3 ? " is-k" : ""); e._p = code; e.setAttribute("data-p", code); e.setAttribute("data-sq", sq);
      e.innerHTML = pieceHTML(code); e.style.transform = tf(sq); zOf(e, sq); pcs.appendChild(e); return e;
    }
    function paintSq(sq) {
      var v = DB[sq], e = els[sq];
      if (!v) { if (e) { e.remove(); els[sq] = null; } return; }
      if (e && e._p === v) { e.style.transform = tf(sq); zOf(e, sq); return; }
      if (e) e.remove();
      els[sq] = mkPiece(v, sq);
    }
    function paintAll() { for (var i = 0; i < DB.length; i++) paintSq(i); }
    function domBoard() { var out = []; for (var i = 0; i < DB.length; i++) { var e = els[i]; out.push(e && e.isConnected ? +e.getAttribute("data-p") : 0); } return out; }
    stats.domBoard = domBoard;
    function mark(cls, idxs) { Array.prototype.forEach.call(frame.querySelectorAll("." + cls), function (e) { e.classList.remove(cls); }); (idxs || []).forEach(function (i) { if (sqEl[i]) sqEl[i].classList.add(cls); }); }
    function layoutBoard() {
      var a = $("ckArea"); if (!a || !a.isConnected) return false;
      var aw = a.clientWidth, ah = a.clientHeight; if (!aw || !ah) return false;
      if (PH) { var pf = PH.fit(aw, ah, W, "tv"); BS = pf.bs; PAD = 0; PH.size(frame, pf, W); return true; }
      var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; PAD = Math.round(rem * 1.9);
      BS = Math.max(W * 16, Math.floor((Math.min(aw, ah) - PAD * 2) / W) * W);
      frame.style.setProperty("--bs", BS + "px"); frame.style.setProperty("--pad", PAD + "px"); frame.style.setProperty("--sq", (BS / W) + "px");
      return true;
    }

    // ---- the banner over the turn line, the phones' "last event" line ----
    async function banner(title, sub, ms, kind) {
      var b = $("ckBanner"); if (!b) return; var tk = ++bannerTok;
      evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon();
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("ckBannerT").textContent = title; $("ckBannerS").textContent = sub || "";
      b.className = "ck-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.04)", offset: .14 }, { opacity: 1, transform: "scale(1)", offset: .22 }, { opacity: 1, transform: "scale(1)", offset: .86 }, { opacity: 0, transform: "scale(.97)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(t, s2, ms, kind) { banner(t, s2, ms, kind); }
    function reveal() { shownOver = true; setTurn(); renderSide(); H.status(esc(statusLine())); pushNow(); }   // the last piece has landed: now the result may show

    // ---- the turn line, the players, the log ----
    function mustNow() { if (busy || shownOver || fpShow || G.over) return false; try { return legalView(G, G.cur).mj; } catch (e) { return false; } }
    /* while a move is being replayed the engine has already passed the turn: the screen still shows the player who is moving */
    function curShown() { return busy && lastMv && lastMv.s >= 0 ? lastMv.s : G.cur; }
    /* the card draw is on screen: the colours would give the result away, so nothing shows them until it is over */
    function hideStart() { return fpShow && !!G.fp && G.fp.rule === "draw"; }
    function turnText() {
      if (fpShow) return "Who goes first?";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      var s = curShown(), c = colorOf(s), who = nm(s);
      if (busy) return who + " is moving";
      if (thinking === s) return who + " is thinking" + ".....".slice(0, dots % 4);
      if (H.isHuman(c)) return who + "'s move";
      return who + " plays next";
    }
    function setTurn() {
      var s = shownOver ? (G.winner >= 0 ? G.winner : G.cur) : curShown(), el = $("ckTurnT"); if (!el) return;
      var t = turnText(); if (el.textContent !== t) el.textContent = t;
      var sw = $("ckSw"); sw.style.setProperty("--sw", hex(s)); sw.className = "ck-sw " + (G.col[s] === 0 ? "is-l" : "is-d"); sw.innerHTML = '<span class="ck-tok">' + pieceSVG(1) + "</span>"; sw.style.visibility = fpShow || (shownOver && G.winner < 0) ? "hidden" : "visible";
    }
    function statusLine() {
      if (fpShow) return "Deciding who goes first…";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      if (busy && lastMv && lastMv.s >= 0) return nm(lastMv.s) + " is moving";
      var s = G.cur, c = colorOf(s);
      if (H.isHuman(c)) return nm(s) + " (" + CN[G.col[s]] + "): " + (mustNow() ? "you must capture, " : "") + "pick a piece on your phone";
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is thinking");
    }
    function renderSide() {
      var host = $("ckPl"); if (!host) return;
      var cur = shownOver || fpShow ? -1 : curShown(), cn = countsOf(DB);
      host.innerHTML = G.players.map(function (p, s) {
        var c = colorOf(s), away = H.isAway(c) && H.isPhone(c), col = G.col[s], taken = MEN - cn[1 - col].n, mine = cn[col];
        return H.chipHTML({ color: hex(s), name: p.name, tokHTML: tokHTML(s), meta: hideStart() ? "waiting for the card draw" : CN[col] + " · took " + taken + " · " + mine.n + " left" + (mine.kings ? " · " + plural(mine.kings, "king") : "") + (away ? " · away" : ""), cpu: !H.isPhone(c), turn: cur === s, badge: hideStart() ? "" : String(taken) });
      }).join("");
      H.markTurn(host, "t" + cur + ":" + G.ply);
      $("ckMove").textContent = G.ply ? "Move " + G.ply : "";
      var l = $("ckLog"); if (l) l.innerHTML = logLines.slice(-4).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
      var sy = $("ckSay"); if (sy) sy.innerHTML = say ? '<span>' + esc(nm(say.s)) + ": “" + esc(say.text) + "”</span>" : "";
      $("ckStat").textContent = statusLine();
    }
    function underText(t, must) { var u = $("ckUnder"); if (u && (u._t !== t || u._m !== !!must)) { u._t = t; u._m = !!must; u.innerHTML = t; u.classList.toggle("is-must", !!must); } }
    function defaultUnder() {
      if (fpShow || shownOver) return "";
      if (mustNow()) { var who = nm(G.cur); return "<b>" + esc(who) + "</b> must capture: a jump is compulsory" + (O.maj ? " (and the most pieces)" : "") + "."; }
      return esc(ruleLine(O)) + ".";
    }
    function markMust() {
      var lit = []; if (!shownOver && !fpShow && !G.over && !busy) { try { var lv = legalView(G, G.cur); if (lv.mj) lit = E.movable(E.legal(G, G.cur)); } catch (e) { } }
      mark("is-jmp", lit);
    }
    function sync() { setTurn(); renderSide(); markMust(); H.status(esc(statusLine())); if (!hover) underText(defaultUnder(), mustNow()); }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; setTurn(); }, 380); setTurn(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }

    // ================= the phones: a slim view of the table (the whole board is public) =================
    function stepKey() { return G.ply + ":" + G.cur + ":" + epoch + ":" + askSeq; }
    function phoneSt(c, kind) {
      var i = ixOf(c), p = G.players[i], mine = !G.over && G.cur === i && !busy && !fpShow, lv = mine ? legalView(G, i) : null, cn = countsOf(PB);
      return { v: 1, me: i, step: stepKey(), ask: kind || null, over: shownOver, winner: shownOver ? G.winner : -1, why: shownOver ? G.why : "", ver: version.name, vid: O.version, W: W, nums: NUMBERED ? 1 : 0, wt: FAM === 3 && shownOver ? whyLong(G.why, FAM) : "", b: PB.slice(),
        cs: hideStart() ? [0, 1] : G.col.slice(), cn: CN.slice(), cur: fpShow || G.over ? -1 : G.cur, mustN: O.capture === "must", maj: !!O.maj,
        pl: G.players.map(function (q, s) { var c2 = colorOf(s); return { n: q.name, hex: hex(s), cpu: !H.isPhone(c2), away: H.isAway(c2) && H.isPhone(c2) }; }),
        lg: lv ? lv.lg : [], mj: lv ? lv.mj : false, cj: lv ? lv.cj : false, mx: lv ? lv.max : 0, lesser: lv ? lv.lesser : [], tk: [MEN - cn[1 - G.col[0]].n, MEN - cn[1 - G.col[1]].n], left: [cn[G.col[0]].n, cn[G.col[1]].n],
        busy: busy, last: lastMv, ev: evLine, say: say ? { s: say.s, t: say.text } : null, mine: p.name, first: fpShow ? null : G.first, ply: G.ply, rej: lastRej, rule: ruleLine(O) };
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }

    // ================= animations =================
    function fly(el, keyframes, ms, opts) {
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-in-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function dist(a, b) { var p = cellOf(a, 0, W), q = cellOf(b, 0, W); return Math.max(Math.abs(p.c - q.c), Math.abs(p.r - q.r)); }
    /* a man leaves the board as he moves: a jump flies over the piece it takes, a step is a low lift; the shadow stays down (as checkers/board.js) */
    function hop(el, ms, n) {
      var up = n > 1 ? "-58%" : "-12%", b = el.querySelector(".ph-b"), u = el.querySelector(".ph-u"); if (!b) return;
      fly(b, [{ transform: "translateY(0)" }, { transform: "translateY(" + up + ") scale(" + (n > 1 ? 1.06 : 1.02) + ")", offset: .5 }, { transform: "translateY(0)" }], ms, { easing: "ease-in-out" });
      fly(u, [{ opacity: 1, transform: "none" }, { opacity: n > 1 ? .45 : .8, transform: "translateY(" + (n > 1 ? "12%" : "4%") + ") scale(1.08)", offset: .5 }, { opacity: 1, transform: "none" }], ms, { easing: "ease-in-out" });
    }
    async function slide(from, to, ms) {
      var el = els[from]; if (!el) return;
      var a = tf(from), b = tf(to);
      els[from] = null; els[to] = el; el.setAttribute("data-sq", to); el.classList.add("is-fly"); el.style.transform = b; zOf(el, to);
      if (PH) hop(el, ms, dist(from, to));
      await fly(el, [{ transform: a }, { transform: b }], ms, { easing: "ease-in-out" });
      el.classList.remove("is-fly");
    }
    async function vanish(sq, ms) {
      var el = els[sq]; if (!el) return; els[sq] = null; var t = tf(sq);
      await fly(el, [{ transform: t + " scale(1)", opacity: 1 }, { transform: t + " scale(1.15)", opacity: 1, offset: .25 }, { transform: t + " scale(.3)", opacity: 0 }], ms, { fill: "forwards", easing: "ease-in" });
      el.remove();
    }
    async function crownFx(sq) {
      var el = els[sq]; if (!el) return;
      var t = tf(sq); el._p = DB[sq]; el.classList.add("is-k"); el.setAttribute("data-p", DB[sq]); el.innerHTML = pieceHTML(DB[sq]);
      if (calm()) return;
      var ring = document.createElement("div"); ring.className = "ck-burst"; ring.style.transform = t; ring.style.boxShadow = "0 0 0 .3rem #f6d768, 0 0 2.2rem 1rem rgba(246,215,104,.8)"; pcs.appendChild(ring);
      fly(ring, [{ transform: t + " scale(.4)", opacity: 1 }, { transform: t + " scale(2.1)", opacity: 0 }], sp(900), { fill: "forwards", easing: "ease-out" }).then(function () { ring.remove(); });
      await fly(el, [{ transform: t + " scale(1)" }, { transform: t + " scale(1.4) rotate(-10deg)", offset: .35 }, { transform: t + " scale(.95) rotate(6deg)", offset: .7 }, { transform: t + " scale(1)" }], sp(750), { easing: "ease-out" });
    }
    async function doStep(st) {
      var s = st.s, who = s != null && G.players[s] ? nm(s) : "";
      if (st.k === "lift") stats.stepLog = [];
      (stats.stepLog = stats.stepLog || []).push(st.k);
      switch (st.k) {
        case "lift": {
          mark("is-hv", []); mark("is-pt", []); mark("is-jmp", []); mark("is-cap", []); mark("is-from", [st.sq]); mark("is-to", []); mark("is-via", []);
          setLm(s); trail = []; if (els[st.sq]) els[st.sq].classList.add("is-lift");
          H.sfx("discard"); await real(calm() ? 0 : sp(170));
          return;
        }
        case "hop": {
          stats.hops++;
          var d = dist(st.from, st.to), ms = sp(380 + 55 * Math.max(0, d - 1));
          await slide(st.from, st.to, ms);
          applyStep(DB, st); paintSq(st.to); H.sfx("place");
          if (els[st.to]) els[st.to].classList.toggle("is-lift", !st.last);
          if (st.hop > 0) trail.push(st.from);
          mark("is-via", trail); mark("is-to", [st.to]);
          if (!st.last) { await wait(60); }
          return;
        }
        case "capture": {
          stats.captures++; mark("is-cap", [st.sq]); H.sfx("coin");
          await vanish(st.sq, sp(300));
          applyStep(DB, st); paintSq(st.sq); mark("is-cap", []); renderSide();
          return;
        }
        case "king": {
          stats.kings++; applyStep(DB, st); H.sfx("bell");
          bannerNB(who + " crowns a king", O.fly ? "a flying king moves any distance" : "a king moves and jumps both ways", sp(1500), "win");
          await crownFx(st.sq); await wait(350);
          return;
        }
        case "win": {
          stats.wins++; reveal(); H.sfx("win");
          bannerNB(who + " wins!", (whyShort(st.why, FAM) || ""), sp(2400), "win");
          await wait(1700);
          return;
        }
        case "draw": {
          stats.draws++; reveal(); H.sfx("bell");
          await banner("A draw", whyShort(st.why, FAM) || "", sp(2400), "calm"); return;
        }
        default: return;
      }
    }

    // ================= the moves =================
    async function applyMove(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; stats.rejMsgs.push(r.msg); lastRej = { n: ++rejN, msg: r.msg }; return false; }
      lastRej = null; busy = true; epoch++; hover = null; setHover(null, null);
      var s = m.s, ev = r.ev, steps = stepsFor(DB, ev);
      var line = null; try { if (CK.Brain && CK.Brain.react) line = CK.Brain.react(G, ev); } catch (x) { line = null; }
      say = null; var mvE = null;
      ev.forEach(function (e) { if (e.e === "move") mvE = e; });
      lastMv = mvE ? { s: s, from: mvE.from, to: mvE.to, path: mvE.path.slice(), n: mvE.n, ply: G.ply } : null;
      var ln = lineFor(G, ev, nm); stats.moves++; stats.events.push(ev.map(function (e) { return e.e; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      if (mvE) logLines.push(G.ply + ". " + nm(s) + " " + E.moveText(G.o, mvE.path, mvE.n > 0) + (mvE.n ? " (took " + mvE.n + ")" : "") + (ev.some(function (e) { return e.e === "king"; }) ? " (crowned)" : ""));
      markMust(); sync(); H.hint(nm(s) + " is moving");
      try {
        for (var i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i]); }
      } catch (err) { if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      var mis = false; for (var j = 0; j < DB.length; j++) if (DB[j] !== G.b[j]) mis = true;
      if (mis) { stats.mismatch++; DB = G.b.slice(); }
      paintAll(); mark("is-cap", []); Array.prototype.forEach.call(pcs.querySelectorAll(".is-lift"), function (e) { e.classList.remove("is-lift"); });
      if (lastMv) { setLm(lastMv.s); mark("is-from", [lastMv.from]); mark("is-to", [lastMv.to]); mark("is-via", lastMv.path.slice(1, -1)); }
      PB = G.b.slice();
      if (ln) evLine = { n: ++evn, t: ln.t, s: ln.s, k: ln.k || "calm" };
      busy = false; if (G.over) shownOver = true; if (line && line.text) say = line;
      saveLive();
      sync(); pushNow();
      return true;
    }
    function pickCpu(s) {
      var BR = CK.Brain, m = null;
      try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
      var L = E.legal(G, s);
      if (!m || !L.some(function (x) { return samePath(x.path, m.path); })) m = E.defaultMove(G, s, { plain: true }) || L[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the search runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c);
      var tfac = 1; try { if (CK.Brain && CK.Brain.think) tfac = CK.Brain.think(G, s) || 1; } catch (e) { tfac = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is thinking");
      startDots(s); sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(820 * tfac * f()) - dt - Math.round(260 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      setHover(s, m.path); await wait(480); if (!H.live() || ep !== epoch) return null;
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (select-then-confirm there); the answer is checked by the engine in applyMove */
    async function humanMove(s, c) {
      var ep = epoch; askSeq++; stats.asks++;
      H.hint(nm(s) + ": pick a piece on your phone");
      sync();
      closeAskOpen = c;
      var r = await H.turn(c, phoneSt(c, "move"), { title: "Your move", sub: "Pick a piece, tap where it goes, then Move", timeoutMs: g.__ckTO || 0 });
      closeAskOpen = null;
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var d = r.data || {}, path = Array.isArray(d.path) ? d.path.map(function (x) { return +x; }) : null;
      if (!path) { stats.rejected++; lastRej = { n: ++rejN, msg: "That move did not arrive. Try again." }; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return { t: "move", s: s, path: path };
    }
    async function loop() {
      while (H.live() && !G.over) {
        var s = G.cur, c = colorOf(s), ep = epoch, m = null;
        syncPlayers(); setHover(null, null);
        sync(); pushNow();
        if (H.isHuman(c)) {
          var r = await humanMove(s, c);
          if (!H.live() || (r && r.stop)) return;
          if (r && r.stale) continue;
          if (r) m = r;
          else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted by a rejoin or a rig, the seat is a person's again: ask again
        }
        if (!m) { if (ep !== epoch) continue; m = await cpuMove(s, c); if (!H.live()) return; if (!m) { if (ep !== epoch || H.isHuman(c)) continue; await wait(100); continue; } }
        if (!(await applyMove(m))) { H.toast(lastRej ? lastRej.msg : "That move is not allowed."); await wait(300); }
      }
    }
    /* the piece a phone has tapped (or a computer is about to move): lit on the board with the path it is lining up */
    function setHover(s, path) {
      mark("is-hv", []); mark("is-pt", []); mark("is-cap", []);
      if (s == null || !path || !path.length || busy || G.over) { hover = null; underText(defaultUnder(), mustNow()); return; }
      var L = E.cfgOf(G).merge ? E.legalRoutes(G, s) : E.legal(G, s), hit = null, k;   // a phone may line up any route of a merged move
      for (k = 0; k < L.length; k++) if (startsWith(L[k].path, path)) { hit = L[k]; break; }
      if (!hit) { hover = null; underText(defaultUnder(), mustNow()); return; }
      hover = { s: s, path: path.slice() };
      var cap = hit.path.length > 2 || E.isJump(E.cfgOf(G), G.b, hit.path), tx = E.moveText(G.o, path, cap), done = path.length === hit.path.length && samePath(path, hit.path);
      mark("is-hv", [path[0]]); mark("is-pt", path.slice(1));
      if (done) { var mi = E.moveInfo(G, hit); mark("is-cap", mi.caps); underText("<b>" + esc(nm(s)) + "</b> lines up " + esc(tx) + (mi.caps.length ? " and takes " + plural(mi.caps.length, "piece") : "") + (mi.crowned ? " and is crowned" : "") + "."); }
      else underText("<b>" + esc(nm(s)) + "</b> is moving the piece on " + esc(tx) + (path.length > 1 ? " and has more to jump" : "") + ".");
    }

    // ================= the phones' own messages and the seats =================
    H.onView(function (c, d) {
      stats.views++; if (!d || typeof d !== "object" || !G || G.over || fpShow) return;
      var s = ixOf(c); if (s < 0 || s !== G.cur || busy) return;
      if (d.hv !== undefined) {
        if (d.k != null) { if (d.k <= (hvK[s] || 0)) return; hvK[s] = d.k; }
        var path = Array.isArray(d.hv) ? d.hv.map(function (x) { return Math.floor(+x); }) : null;
        if (!path || !path.length || !H.isHuman(c) || path.some(function (x) { return !(x >= 0 && x < G.N); })) { setHover(null, null); return; }
        stats.hovers++; setHover(s, path);
      }
    });
    H.onReconnect(function () { stats.reconnects++; pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) { syncPlayers(); } sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      if (closeAskOpen === c) { try { H.interrupt(c); } catch (e) { } }
      setHover(null, null); sync(); pushNow();
    });
    H.onEnd(function () { if (PH) PH.page(null); clearInterval(dotsT); clearTimeout(pushT); g.removeEventListener("resize", onResize); document.documentElement.classList.remove("ck-black"); });
    function onResize() { layoutBoard(); }
    g.addEventListener("resize", onResize);

    // the Victory rows: the winner first, then the pieces left; a draw is shared (equal keys, the starter, then the seat)
    H.standings(function () {
      var cn = countsOf(G.b);
      return G.players.map(function (p, s) {
        var win = G.over && G.winner === s, col = G.col[s], left = cn[col].n, taken = MEN - cn[1 - col].n;
        var lead = !G.over ? "" : G.winner < 0 ? "Draw (" + (whyShort(G.why, FAM) || "no result") + ") · " : win ? "Won (" + (G.why === "captured" ? "took every piece" : G.why === "blocked" ? "the other player has no move" : (whyShort(G.why, FAM) || "")) + ") · " : "Lost · ";
        return { name: p.name, color: hex(s), v: lead + left + " left · took " + taken, s: [win ? 1 : 0, left], win: win, at: s === G.first ? 0 : 1, k: s };
      });
    });
    /* tests: set the board (the engine's own _setBoard keeps its invariants), redraw it and let the turn start from it */
    stats.rig = function (r) {
      if (busy || fpShow || G.over) return false;
      try { E._setBoard(G, r.b, { cur: r.cur }); } catch (e) { stats.rigError = String(e); return false; }
      if (r.first != null) G.first = r.first;
      epoch++; DB = G.b.slice(); PB = G.b.slice(); layoutBoard(); paintAll(); setHover(null, null); mark("is-from", []); mark("is-to", []); mark("is-via", []); lastMv = null; evLine = null; lastRej = null;
      sync(); pushNow(); if (closeAskOpen) { try { H.interrupt(closeAskOpen); } catch (e) { } } return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, cur: G.cur, ply: G.ply, ask: closeAskOpen, epoch: epoch, thinking: thinking, hover: hover, resumed: resumed, shownOver: shownOver }; };
    stats.sync = function () { if (!busy) { layoutBoard(); DB = G.b.slice(); PB = G.b.slice(); paintAll(); sync(); pushNow(); } };
    stats.shot = function () { var r = frame.getBoundingClientRect(); return { bs: BS, pad: PAD, w: r.width, h: r.height }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };

    // ================= the device: scale the Brain's node budgets once so Expert never freezes a slow TV =================
    function calibrate() {
      var Br = CK.Brain; if (!Br || !Br.search || !Br.setScale) return 1;
      try {
        var G0 = E.newGame({}, [{ name: "a", human: true }, { name: "b", human: true }], 1);
        Br.search(G0, { depth: 6, nodes: 3000 });   // warm up (builds the tables)
        var t0 = now(); Br.search(G0, { depth: 63, nodes: 40000 }); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var ratio = 50 / Math.max(1, ms), sc = ratio >= .75 ? 1 : clamp(ratio, .15, 1);   // 40,000 nodes take about 50 ms on the 4-core laptop; 50 ms is the reference
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- start: the table, who goes first, then the moves ----
    layoutBoard(); paintAll(); mark("is-from", []); sync();
    if (G.last) { setLm(G.last.s); mark("is-from", [G.last.from]); mark("is-to", [G.last.to]); mark("is-via", G.last.path.slice(1, -1)); }
    if (resumed) G.log.slice(-4).forEach(function (e) { logLines.push(e.t); });
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    layoutBoard(); paintAll();
    H.hint(resumed ? "The saved game continues" : "Deciding who goes first…"); setHover(null, null); pushNow();
    stats.scale = calibrate();
    if (resumed) {
      fpShow = false; sync(); pushNow();
      var cn0 = countsOf(G.b);
      await banner("The saved game continues", nm(G.cur) + " to move · " + cn0[0].n + " to " + cn0[1].n + " pieces", sp(1900), "calm");
      if (!H.live()) return;
    } else {
      var fp = E.firstPlayer(G), B = BG();
      if (fp.mode === "coin" && B && B.firstPlayer) {
        var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
        await H.first({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn", players: H.fpPlayers(), rounds: rounds, winner: fp.winner,
          face: function (v) { return '<span class="ck-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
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
        var firstBan = banner(nm(fp.winner) + " goes first", fp.mode === "card" ? E.drawNote(fp, [nm(0), nm(1)]) + " " + CN[fp.colour] + " moves first." : fp.why, sp(2400), "");
        await firstBan;
        if (!H.live()) return;
      }
      logLines.push(G.log[0] ? G.log[0].t : "");
    }
    H.hint("Players: use your phones"); saveLive(); sync();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots(); setHover(null, null);
    try { if (CK.Brain && CK.Brain.finish) CK.Brain.finish(G); } catch (e) { }
    saveLive();
    PREV = { sig: sig, first: G.first, winner: G.winner };
    sync(); pushNow(); H.hint("Game over");
    var w = G.winner >= 0 ? nm(G.winner) : "Nobody";
    $("ckStat").textContent = G.winner >= 0 ? w + " wins!" : "A draw: nobody wins"; H.status(esc(G.winner >= 0 ? w + " wins!" : "A draw"));
    underText(esc(whyLong(G.why, FAM) || "") + (G.winner >= 0 ? " " + esc(w) + " (" + esc(CN[G.col[G.winner]]) + ") wins." : ""));
    await wait(700);
    if (!H.live()) return;
    var sa = G.players[0].st, sb = G.players[1].st, caps = sa.caps + sb.caps, kg = sa.kings + sb.kings;   // brief 104: the solo page's facts
    H.over(w, [[G.ply === 1 ? "move" : "moves", G.ply], [caps === 1 ? "piece taken" : "pieces taken", caps], [kg === 1 ? "king made" : "kings made", kg], ["longest jump", Math.max(sa.longest, sb.longest)]]);
    var tv = $("ckt"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) layoutBoard(); }, 60); }   // the host adds New Game under the hint bar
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
