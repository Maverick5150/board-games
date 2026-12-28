/* YAHTZEE (Yatzy and Triple Yahtzee too) in Party Mode: the phone side (the TV side is games/yahtzee.js, which holds the engine and the rules).
   EVERYTHING IS PUBLIC in this game, so the phone shows the whole table (the five dice, every player's total, your own score sheet) and adds your controls. The view comes
   from the engine's own per-seat snapshot (E.snapshot(G, seat) through YahtzeeParty.viewFor), pushed by the TV after every move has finished animating.
   YOUR SCORE SHEET is the solo page's paper pad (../yahtzee/sheet.js, window.Yahtzee.Sheet, loaded by this file when the plugin is; the phone has no engine, so everything it draws
   comes over the wire: the box names and how-to-score lines (cs), your cards (card, and for Triple mc), what each box would score now (bx)).
   A TURN HAS SEVERAL MOVES: Roll, then (up to two more times) hold some dice and Roll again, then write the dice in a box. The phone asks for one move at a time.
   THE DICE ARE HELD HERE. Tap a die to hold it (it lifts, gets a ring and the word HELD, never colour alone); tap it again to let it go. The held dice are local to this
   phone until you press Roll again (that sends the held dice as a list of positions, {t:"roll", keep:[0,3]}); the phone also tells the TV (api.view({h, c, k})) so the
   TV shows the same held dice and a ring round the box you picked. After a roll the dice you held stay held (the TV's "kp"), you can change that. A reload or a
   reconnect in the middle of a turn gets the live holds and the picked box (and column in Triple) back from the TV (view.pv). All five held = nothing to roll: the button says "Pick a box to score" and is off.
   SELECT, THEN CONFIRM. Tap an open box on your sheet to pick it (it shows the points it would score now in pencil; a box the Joker rule forbids is off and says why): the one big
   button then says "Score 25 in Full House" (a zero: "Score 0 in Ones" with a warning line) and Cancel puts it back; only that button sends {t:"score", c}.
   TRIPLE YAHTZEE: the sheet has three columns, you tap a box IN a column (the box and the column are one tap: the cell), the button says "Score 25 in Full House, column 3",
   and the move is {t:"score", c, col}; tapping the picked cell again, or another cell, moves the pick.
   The controls sit in a sticky block at the top (the sheet's own heading sticks under it), so they stay on the screen while the sheet scrolls; sideways (a short screen) the
   controls sit on the left and the sheet on the right. Text >= 14 px on the sheet, targets >= 44 px (dice >= 54 px, five across at 360 px).
   YahtzeePhone (window.YahtzeePhone, module.exports) is the pure input state machine the node test drives: init, toggle, keepList, rollMove, select, clearPick, scoreMove, mode, hint,
   boxState, pickInfo (select, boxState, pickInfo and scoreMove take a column as the last argument in Triple only). Test hooks: window.__yzph. */
(function (g) {
  "use strict";

  /* ================= the input state machine (pure: no DOM, no engine) ================= */
  function nHeld(S) { var k = 0, i; for (i = 0; i < S.holds.length; i++) if (S.holds[i]) k++; return k; }
  function isTri(view) { return !!view && view.nc === 3; }
  function holdsFor(view) {
    var h = [false, false, false, false, false], i, kp = view.kp || [];
    if (view.myturn && view.rolled > 0 && view.left > 0) {
      if (view.pv && Array.isArray(view.pv.h)) kp = view.pv.h;      // the TV hands back the live holds (all three games)
      for (i = 0; i < kp.length; i++) if (kp[i] >= 0 && kp[i] < 5) h[kp[i]] = true;
    }
    if (h.every(function (x) { return x; })) h = [false, false, false, false, false];   // all five kept never happens (not a roll), but never start from it
    return h;
  }
  function init(view) {
    var S = { step: view.step, holds: holdsFor(view), pick: null, col: 0 };
    if (view.pv && view.myturn && view.rolled > 0 && typeof view.pv.c === "string") {
      var col = isTri(view) && (view.pv.col === 1 || view.pv.col === 2) ? view.pv.col : 0, b = boxState(view, view.pv.c, col);
      if (b.k === "ok") { S.pick = view.pv.c; S.col = col; }
    }
    return S;
  }
  function canToggle(view) { return !!(view.myturn && view.can && view.can.roll && view.rolled > 0 && view.left > 0); }
  function toggle(S, view, i) {
    if (!canToggle(view) || !(i >= 0 && i < S.holds.length)) return false;
    S.holds[i] = !S.holds[i]; S.pick = null; S.col = 0; return true;
  }
  function keepList(S) { var k = [], i; for (i = 0; i < S.holds.length; i++) if (S.holds[i]) k.push(i); return k; }
  function rollAllowed(S, view) { return !!(view.myturn && view.can && view.can.roll && (view.rolled === 0 || nHeld(S) < 5)); }
  function rollMove(S, view) { if (!rollAllowed(S, view)) return null; return view.rolled === 0 ? { t: "roll" } : { t: "roll", keep: keepList(S) }; }
  /* a box as the sheet shows it: done / zero (written), ok (can be picked, with its points now), no (the Joker rule forbids it: w says why), open (nothing to say yet).
     Triple: the box in column col (0..2) of the three cards. */
  function boxState(view, c, col) {
    var tri = isTri(view), cl = tri ? (col || 0) : 0, cd = view.card ? (tri ? view.card[cl] : view.card) : null, v = cd ? cd[c] : null, i, b;
    if (v !== null && v !== undefined) return { k: v === 0 ? "zero" : "done", v: v };
    for (i = 0; i < (view.bx || []).length; i++) {
      b = view.bx[i];
      if (b.c === c && (!tri || b.col === cl)) return b.ok ? { k: "ok", v: b.p, j: !!b.j } : { k: "no", v: b.p, w: b.w || "Not allowed now" };
    }
    return { k: "open", v: null };
  }
  function boxName(view, c) { var i; for (i = 0; i < view.cs.length; i++) if (view.cs[i][0] === c) return view.cs[i][1]; return c; }
  function select(S, view, c, col) {
    if (!view.myturn || view.rolled < 1) return false;
    var tri = isTri(view), cl = tri ? col : 0;
    if (tri && !(cl === 0 || cl === 1 || cl === 2)) return false;
    var b = boxState(view, c, cl); if (b.k !== "ok") return false;
    if (S.pick === c && (!tri || S.col === cl)) { S.pick = null; S.col = 0; }
    else { S.pick = c; S.col = tri ? cl : 0; }
    return true;
  }
  function clearPick(S) { var had = S.pick != null; S.pick = null; S.col = 0; return had; }
  function pickInfo(S, view) {
    if (!S.pick) return null;
    var tri = isTri(view), col = tri ? S.col || 0 : 0, b = boxState(view, S.pick, col); if (b.k !== "ok") return null;
    var nm = boxName(view, S.pick);
    return { c: S.pick, col: col, name: nm, pts: b.v, zero: b.v === 0, joker: !!b.j, text: "Score " + b.v + " in " + nm + (tri ? ", column " + (col + 1) : ""), warn: b.v === 0 ? "That box will get 0 points." : "" };
  }
  function scoreMove(S, view) { var p = pickInfo(S, view); if (!p) return null; return isTri(view) ? { t: "score", c: p.c, col: p.col } : { t: "score", c: p.c }; }
  /* what the big button does now */
  function mode(S, view) {
    if (view.over) return "over";
    if (!view.myturn) return "wait";
    if (S.pick && pickInfo(S, view)) return "score";
    if (view.rolled === 0) return view.can && view.can.roll ? "roll" : "wait";
    if (view.left > 0 && view.can && view.can.roll) return nHeld(S) < 5 ? "again" : "pickonly";
    return "pickonly";
  }
  function hint(S, view, nameOf) {
    var m = mode(S, view), any = isTri(view) ? " in any column" : "";
    if (m === "over") return "";
    if (m === "wait") return view.cur >= 0 ? "Waiting for " + (nameOf ? nameOf(view.cur) : "the next player") : "";
    if (m === "roll") return "Press Roll to throw the five dice.";
    if (m === "score") { var p = pickInfo(S, view); return p && p.zero ? "Careful: this scratches the box for 0 points." : "Press the button to write it in, or Cancel."; }
    if (m === "pickonly") return nHeld(S) >= 5 && view.left > 0 ? "All five held: pick a box" + any + " to score." : "No rolls left: pick a box" + any + " to score.";
    var h = nHeld(S);
    return h === 0 ? "Tap dice to hold them, then roll again, or pick a box" + any + "." : "Holding " + h + (h === 1 ? " die" : " dice") + ". Roll the others, or pick a box" + any + ".";
  }
  var PURE = { init: init, holdsFor: holdsFor, canToggle: canToggle, toggle: toggle, keepList: keepList, nHeld: nHeld, rollAllowed: rollAllowed, rollMove: rollMove, boxState: boxState, boxName: boxName,
    select: select, clearPick: clearPick, pickInfo: pickInfo, scoreMove: scoreMove, mode: mode, hint: hint };
  g.YahtzeePhone = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "yahtzee", curApi = null, sentStep = "", S = { step: "", holds: [false, false, false, false, false], pick: null, col: 0 }, fitT = 0, vseq = 0, lastView = "", sheetH = null, sheetEl = null, sheetSig = "", sheetP = null, pending = null, lastScroll = 0;
  var hooks = g.__yzph = { shows: 0, last: null, sent: [], views: [], taps: 0 };
  var live = { asking: false, why: "" };
  var PIPS = { 0: [], 1: [[50, 50]], 2: [[29, 29], [71, 71]], 3: [[27, 27], [50, 50], [73, 73]], 4: [[29, 29], [71, 29], [29, 71], [71, 71]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[29, 25], [71, 25], [29, 50], [71, 50], [29, 75], [71, 75]] };
  function dieSVG(v) {
    v = v >= 1 && v <= 6 ? v : 0;
    var s = '<svg class="yz-d" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect class="yz-df' + (v ? "" : " is-blank") + '" x="3" y="3" width="94" height="94" rx="19"/><g class="yz-dp">', p = PIPS[v], i;
    for (i = 0; i < p.length; i++) s += '<circle cx="' + p[i][0] + '" cy="' + p[i][1] + '" r="9.5"/>';
    return s + "</g></svg>";
  }
  function css() {
    if (document.getElementById("yzph-css")) return;
    var st = document.createElement("style"); st.id = "yzph-css";
    st.textContent = [
      ".yz-d{display:block;width:100%;height:100%}.yz-df{fill:#f6efd9;stroke:#b9ad86;stroke-width:2.2}.yz-df.is-blank{fill:rgba(246,239,217,.1);stroke:rgba(246,239,217,.35);stroke-dasharray:7 6}.yz-dp circle{fill:#0b2733}",
      ".yzph{--fs-micro:.875rem;--fs-xs:.875rem;--accent-bright:#61c8e3;--accent-paper:#1f5d78;--yz-gold:#ffe28a;width:100%;max-width:34rem;margin:0 auto;display:grid;gap:.5rem;text-align:center;touch-action:manipulation}",
      "#yzAfk:empty{display:none}",
      ".yzph-sticky{position:sticky;top:var(--yzbar,0px);z-index:8;display:grid;gap:.4rem;padding:.35rem 0 .45rem;background:var(--ink-1,#0b0e1a);box-shadow:0 .5rem .6rem -.4rem rgba(0,0,0,.6)}",
      ".yzph-top{display:flex;align-items:center;gap:.6rem;margin:0;text-align:left;min-height:2.75rem}",
      ".yzph-me{flex:none;display:grid;place-items:center;width:2.4rem;height:2.4rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1,#0b0e1a);color:var(--mine-ink,#111);font:700 var(--fs-md)/1 var(--font-ui)}",
      ".yzph-top.is-turn .yzph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1,#0b0e1a),0 0 0 4px #fff3d1}",
      ".yzph-top > div{flex:1;min-width:0}",
      ".yzph-top h1{margin:0;font:400 var(--fs-lg)/1.15 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".yzph-top p{margin:.05rem 0 0;font:var(--fw-body) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".yzph-cnt{flex:none;display:grid;gap:.1rem;padding:.2rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:3.6rem}",
      ".yzph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".yzph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--text-2)}",
      ".yzph-oth{display:flex;gap:.3rem;overflow-x:auto;scrollbar-width:none;min-height:1.9rem}",
      ".yzph-oth::-webkit-scrollbar{display:none}",
      ".yzph-o{flex:none;display:inline-flex;align-items:center;gap:.3rem;max-width:11rem;padding:.12rem .55rem .12rem .2rem;border-radius:var(--r-pill);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1)}",
      ".yzph-o i{flex:none;display:grid;place-items:center;width:1.35rem;height:1.35rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".yzph-o span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".yzph-o b{flex:none;font:700 var(--fs-micro)/1 var(--font-ui);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".yzph-o.is-turn{box-shadow:inset 0 0 0 2px var(--seat,#fff3d1)}",
      ".yzph-tray{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.4rem;padding:.7rem .5rem .35rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 50% 30%,#1a6179 0%,#0c3b4a 58%,#06222e 100%);box-shadow:inset 0 0 0 2px rgba(97,200,227,.4)}",
      ".yzph-dw{display:grid;justify-items:center;gap:.1rem;min-width:0}",
      ".yzph-die{position:relative;display:block;width:100%;aspect-ratio:1;min-width:3.4rem;padding:0;margin:0;border:0;border-radius:24%;background:transparent;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent;transition:transform .15s ease-out}",
      ".yzph-die .yz-d{filter:drop-shadow(0 .2rem .15rem rgba(0,0,0,.5))}",
      ".yzph-die:disabled{cursor:default}",
      ".yzph-die:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".yzph-die.is-held{transform:translateY(-.5rem)}",
      ".yzph-die.is-held::after{content:'';position:absolute;inset:-.2rem;border-radius:26%;box-shadow:0 0 0 .18rem var(--yz-gold),0 0 .7rem .05rem rgba(255,226,138,.6);pointer-events:none}",
      ".yzph-die.is-roll{animation:yzph-tumble .55s ease-out 1}",
      "@keyframes yzph-tumble{0%{transform:translateY(0) rotate(0)}40%{transform:translateY(-.9rem) rotate(150deg)}100%{transform:translateY(0) rotate(360deg)}}",
      ".yzph-dl{height:1.1rem;font:700 var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.08em;color:var(--yz-gold);visibility:hidden}",
      ".yzph-die.is-held + .yzph-dl{visibility:visible}",
      ".yzph-hint{margin:0;min-height:2.5em;font:var(--fw-ui) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-1);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".yzph-hint.is-warn{color:#ffd2c6}",
      ".yzph-ctl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.5rem}",
      ".yzph-ctl.is-solo{grid-template-columns:minmax(0,1fr)}",
      ".yzph-go{display:grid;justify-items:center;align-content:center;gap:.05rem;min-height:3.5rem;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui)}",
      ".yzph-go small{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);opacity:.9}",
      ".yzph-go[disabled]{opacity:.5}",
      ".yzph-go.is-zero{box-shadow:inset 0 0 0 3px #ff8a78}",
      ".yzph-sec{min-height:3.5rem;min-width:5.5rem;padding:0 1rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-2);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);cursor:pointer}",
      ".yzph-sec[hidden]{display:none}",
      /* the score sheet: the solo page's paper pad. Its heading scrolls away (the controls block above says whose turn it is, the bands number Triple's columns), and the page
         stops scrolling with a row right under the controls block, never half of one (html.yzph-snap: scroll snapping; fit() keeps the page's end on a row too) */
      ".yzph-sheet{min-width:0;text-align:left}",
      "html.yzph-snap{scroll-snap-type:y proximity}",
      ".yzph-sheet .ys-head,.yzph-sheet .ys-sec,.yzph-sheet .ys-sec .ys-r:not(:first-child){scroll-snap-align:start}",
      ".yzph-sheet .ys-sheet{border-radius:var(--r-md);box-shadow:0 0 0 2px rgba(255,226,138,.45),0 .4rem 1rem rgba(0,0,0,.35)}",
      ".yzph-sheet .ys-head{position:static}",
      /* Triple: the names take the room the three narrow columns leave */
      ".yzph-sheet .ys-sheet.is-c3 .ys-r{grid-template-columns:minmax(0,1fr) repeat(3,minmax(0,4.2em))}",
      /* nothing on the phone is printed under 14 px (the sheet module keeps a 12 px floor of its own): lift its small words, the bands and the column numbers */
      ".yzph-sheet .ys-sheet.ys-sheet .ys-how,.yzph-sheet .ys-sheet.ys-sheet .ys-sub,.yzph-sheet .ys-sheet.ys-sheet .ys-w,.yzph-sheet .ys-sheet.ys-sheet .ys-of,.yzph-sheet .ys-sheet.ys-sheet .ys-amt,.yzph-sheet .ys-sheet.ys-sheet .ys-more,.yzph-sheet .ys-sheet.ys-sheet .ys-r--band .ys-l,.yzph-sheet .ys-sheet.ys-sheet .ys-r--cols .ys-l,.yzph-sheet .ys-sheet.ys-sheet .ys-bc{font-size:max(.76em,.875rem)}",
      ".yzph-sheet .ys-sheet.ys-sheet .ys-ln{font-size:max(.86em,.875rem)}.yzph-sheet .ys-sheet.ys-sheet .ys-hc{font-size:max(.9em,.875rem)}",
      ".yzph-joker{margin:0;padding:.45rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1.5px rgba(255,226,138,.55);font:var(--fw-ui) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1);text-align:left}",
      ".yzph-joker[hidden]{display:none}",
      /* the end */
      ".yzph-end{display:grid;gap:.3rem;margin:0;padding:.5rem;list-style:none;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left}",
      ".yzph-end[hidden]{display:none}",
      ".yzph-end li{display:grid;grid-template-columns:1.6rem 1.6rem minmax(0,1fr) auto;align-items:center;gap:.45rem;min-height:2.3rem;padding:0 .4rem;border-radius:.5rem;background:var(--ink-3);font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".yzph-end li.is-me{box-shadow:inset 0 0 0 2px var(--yz-gold)}",
      ".yzph-end li.is-win{background:rgba(255,226,138,.16)}",
      ".yzph-end .k{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center}",
      ".yzph-end i{display:grid;place-items:center;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".yzph-end .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".yzph-end .t{font:700 var(--fs-md)/1 var(--font-ui);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".yzph-foot{margin:0;font:var(--fw-ui) var(--fs-micro)/1.35 var(--font-ui);color:var(--text-2)}",
      ".yzph-end .t.is-sum{font-size:var(--fs-sm)}",
      "@media (orientation:landscape) and (max-height:31.25em){.yzph{max-width:none;grid-template-columns:minmax(15rem,20rem) minmax(0,1fr);column-gap:.75rem;align-items:start;--yzst:0px}.yzph > #yzAfk{grid-column:1 / -1;grid-row:1}.yzph-sticky{grid-column:1;grid-row:2 / span 4;align-self:start}.yzph > :not(.yzph-sticky):not(#yzAfk){grid-column:2}.yzph > #yzEnd{grid-row:2}.yzph > #yzJoker{grid-row:3}.yzph > #yzSheet{grid-row:4}.yzph > #yzFoot{grid-row:5}.yzph-hint{min-height:1.3em}}",
      ".yzph.is-tight .yzph-top p{display:none}.yzph.is-tight .yzph-hint{min-height:1.3em;-webkit-line-clamp:1}.yzph.is-tight .yzph-tray{padding-top:.55rem}.yzph.is-tight .yzph-go{min-height:3.1rem}.yzph.is-tight .yzph-sec{min-height:3.1rem}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function init1(n) { return (n.trim().charAt(0) || "?").toUpperCase(); }
  function skeleton(api) {
    var dice = "", i;
    for (i = 0; i < 5; i++) dice += '<div class="yzph-dw"><button type="button" class="yzph-die" data-i="' + i + '" aria-pressed="false" disabled></button><span class="yzph-dl" aria-hidden="true">HELD</span></div>';
    return '<div class="pgph yzph" id="yzRoot"><div id="yzAfk"></div>' +
      '<div class="yzph-sticky" id="yzSticky">' +
      '<div class="yzph-top" id="yzTop"><span class="yzph-me" id="yzMe" aria-hidden="true"></span><div><h1 id="yzTitle"></h1><p id="yzSub"></p></div><div class="yzph-cnt"><b id="yzPts">0</b><span>total</span></div></div>' +
      '<div class="yzph-oth" id="yzOth" role="list" aria-label="The other players"></div>' +
      '<div class="yzph-tray" id="yzDice" role="group" aria-label="The five dice">' + dice + "</div>" +
      '<p class="yzph-hint" id="yzHint" role="status" aria-live="polite"></p>' +
      '<div class="yzph-ctl" id="yzCtl"><button type="button" class="opt bg-btn bg-btn--block opt--seat yzph-go" data-seat="' + (api.seat() || 1) + '" id="yzGo" disabled>Roll</button><button type="button" class="yzph-sec" id="yzSec" hidden>Cancel</button></div>' +
      "</div>" +
      '<ol class="yzph-end" id="yzEnd" hidden></ol>' +
      '<p class="yzph-joker" id="yzJoker" role="status" hidden></p>' +
      '<div class="yzph-sheet" id="yzSheet" aria-label="Your score sheet"></div>' +
      '<p class="yzph-foot" id="yzFoot"></p></div>';
  }
  function sendView(st) {
    var api = curApi; if (!api || !live.asking) return;
    var d = { h: PURE.keepList(S), c: S.pick || null, k: st.k, q: ++vseq }, sg;
    if (isTri(st)) d.col = S.pick ? S.col || 0 : 0;                                 // Triple: the column of the picked box
    sg = JSON.stringify([d.h, d.c, d.col, d.k]);
    if (sg === lastView) return; lastView = sg;
    hooks.views.push(d); if (hooks.views.length > 80) hooks.views.shift();
    try { api.view(d); } catch (e) { }
  }
  function sendMove(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; var keep = S.holds.slice(); S = { step: st.step, holds: keep, pick: null, col: 0, pvSeen: true }; lastView = ""; paint(st);
    return true;
  }
  /* ---- the controls ---- */
  function tapDie(i) { var st = hooks.last; if (!st || !live.asking) return false; hooks.taps++; S.pvSeen = true; if (!PURE.toggle(S, st, i)) return false; sendView(st); paint(st); return true; }
  function tapBox(c, col) { var st = hooks.last; if (!st || !live.asking) return false; hooks.taps++; S.pvSeen = true; if (!PURE.select(S, st, c, col)) return false; sendView(st); paint(st); return true; }
  function cancel() { var st = hooks.last; if (!st || !live.asking) return false; S.pvSeen = true; if (!PURE.clearPick(S)) return false; sendView(st); paint(st); return true; }
  function confirm() {
    var st = hooks.last; if (!st || !live.asking) return false;
    var m = PURE.mode(S, st);
    if (m === "score") return sendMove(PURE.scoreMove(S, st), st);
    if (m === "roll" || m === "again") { var mv = PURE.rollMove(S, st); if (!mv) return false; return sendMove(mv, st); }
    return false;
  }
  /* ---- drawing ---- */
  function paintDice(st) {
    var btn = document.querySelectorAll("#yzDice .yzph-die"), i, can = live.asking && PURE.canToggle(st);
    for (i = 0; i < btn.length; i++) {
      var b = btn[i], v = st.dice[i] || 0, held = !!S.holds[i] && st.rolled > 0 && st.left > 0 && !!st.myturn && !st.over;
      if (b._v !== v) { var was = b._v; b._v = v; if (g.YahtzeePhoto && g.YahtzeePhoto.on() && v) { if (was !== undefined && !hooks.calm) g.YahtzeePhoto.land(b, v); else b.innerHTML = g.YahtzeePhoto.face(v); } else { clearTimeout(b._yzt); b.innerHTML = dieSVG(v); } if (was !== undefined && v && !hooks.calm) { b.classList.remove("is-roll"); void b.offsetWidth; b.classList.add("is-roll"); } }
      b.disabled = !can; b.classList.toggle("is-held", held); b.setAttribute("aria-pressed", String(held));
      b.setAttribute("aria-label", v ? "Die " + (i + 1) + ": " + v + (held ? ", held" : can ? ", tap to hold" : "") : "Die " + (i + 1) + ": not rolled yet");
    }
  }
  /* ---- the score sheet (sheet.js) ---- */
  var SHEET_URL = (function () { try { var cs = document.currentScript; return new URL("../../yahtzee/sheet.js", cs && cs.src ? cs.src : location.href).href; } catch (e) { return "../yahtzee/sheet.js"; } })();
  function sheetMod() { return g.Yahtzee && g.Yahtzee.Sheet; }
  function loadSheet() {
    if (sheetMod()) return Promise.resolve(sheetMod());
    if (sheetP) return sheetP;
    sheetP = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = SHEET_URL; s.async = false;
      s.onload = function () { if (sheetMod()) res(sheetMod()); else { sheetP = null; rej(new Error("sheet.js did not define Yahtzee.Sheet")); } };
      s.onerror = function () { sheetP = null; rej(new Error("could not load " + SHEET_URL)); };
      (document.head || document.documentElement).appendChild(s);
    });
    return sheetP;
  }
  function isTri(st) { return !!st && st.nc === 3; }
  /* the sheet's spec: ONE player (you), the boxes the TV sent; rebuilt when the game's Version or the box list changes */
  function sheetFor(st) {
    var SH = sheetMod(), el = document.getElementById("yzSheet"); if (!SH || !el) return null;
    var tri = isTri(st), p = st.pl[st.me] || {}, sig = st.vid + "|" + st.cs.map(function (c) { return c[0]; }).join(",") + "|" + st.uba + "|" + st.ubv + "|" + st.ybx;
    if (sheetH && sheetEl === el && sheetSig === sig && el.firstChild) { sheetH.spec.players[0].name = p.n || "You"; return sheetH; }
    var spec = { version: st.vid, cats: st.cs.map(function (c) { return { id: c[0], name: c[1], sec: c[2] ? "upper" : "lower", face: c[3], how: c[4] || "" }; }), nCols: tri ? 3 : 1,
      players: [{ name: p.n || "You", seat: 1 }], ubAt: st.uba, ubVal: st.ubv, ybVal: 100, showYb: !!st.ybx };
    /* big enough to read at arm's length: the box names 16 px (14 px in Triple's narrow label column), the points 22 px (18 px) */
    el.style.setProperty("--ys-f", tri ? "16px" : "19px"); el.style.setProperty("--ys-cw", tri ? "0px" : "5.5rem"); el.style.setProperty("--ys-cmax", "6.5rem"); el.style.setProperty("--ys-lw", tri ? "0px" : "9.5rem");
    sheetH = SH.render(el, spec, { onPick: function (seat, c, col) { tapBox(c, col); } }); sheetEl = el; sheetSig = sig;
    return sheetH;
  }
  /* the model the sheet draws: your own card(s), and the cells you could write now (while it is your turn and the dice are rolled) */
  function sheetModel(st) {
    var p = st.pl[st.me] || {}, tri = isTri(st), cols, cells = null, i;
    if (tri) cols = (st.card || []).map(function (cd, k) { var m = (st.mc || [])[k] || {}; return { card: cd, up: m.up || 0, ub: m.ub || 0, yb: m.yb || 0, tot: m.tot || 0 }; });
    else cols = [{ card: st.card || {}, up: p.u || 0, ub: p.b || 0, yb: p.y || 0, tot: p.t || 0 }];
    if (st.myturn && st.rolled > 0 && !st.over && !st.wait) {
      cells = {};
      (st.bx || []).forEach(function (b) { var col = tri ? b.col : 0; cells[b.c + "|" + col] = { pts: b.p, ok: !!b.ok, joker: !!b.j, why: b.w || "", pick: !!(S.pick === b.c && b.ok && (!tri || (S.col || 0) === col)) }; });
    }
    return { cur: st.myturn && !st.over ? 0 : -1, view: 0, how: tri ? "short" : "full", fit: false, players: [{ tot: p.t || 0, cols: cols }], prev: cells ? { seat: 0, on: !!live.asking, cells: cells } : null, newCell: null };
  }
  function paintCard(st) {
    var h = sheetFor(st); if (!h) return;
    var p = st.pl[st.me] || {}, hd = h.heads[0]; if (hd) hd.el.style.setProperty("--seat", p.h || "#888");
    h.update(sheetModel(st));
    var jk = document.getElementById("yzJoker"), note = st.myturn && st.rolled > 0 && !st.over && st.jk && st.jk.note ? st.jk.note : "";
    if (jk) { if (jk.textContent !== note) jk.textContent = note; jk.hidden = !note; }
  }
  function paint(st) {
    var asking = live.asking, m = PURE.mode(S, st), btn = document.getElementById("yzGo"), sec = document.getElementById("yzSec"), ctl = document.getElementById("yzCtl");
    paintDice(st);
    var label = "Roll", cap = "", can = false, zero = false, secShow = false;
    if (st.over) { label = "Game over"; }
    else if (!asking && !st.myturn) { label = st.cur >= 0 ? "Waiting for " + nameOf(st, st.cur) : "Waiting…"; }
    else if (!asking) { label = sentStep === st.step ? "Sent" : "One moment…"; cap = live.why === "Sent" ? "Watch the TV" : ""; }
    else if (m === "roll") { label = "Roll the dice"; can = true; }
    else if (m === "again") { var h = PURE.nHeld(S); label = "Roll again"; cap = (st.left === 1 ? "1 roll left" : st.left + " rolls left") + (h ? " · keeping " + h : " · all five"); can = true; }
    else if (m === "pickonly") { label = "Pick a box"; cap = st.left > 0 && PURE.nHeld(S) >= 5 ? "All five dice are held" : "No rolls left"; }
    else if (m === "score") { var pi = PURE.pickInfo(S, st); label = pi.text; cap = pi.zero ? "Warning: 0 points" : pi.joker ? "Joker: counts in full" : "Press to write it in"; can = true; zero = pi.zero; secShow = true; }
    if (m !== "score" && asking && S.pick) secShow = true;
    if (btn) { var gh = esc(label) + (cap ? "<small>" + esc(cap) + "</small>" : ""); if (btn._h !== gh) { btn._h = gh; btn.innerHTML = gh; } btn.disabled = !can; btn.classList.toggle("is-zero", zero); }
    if (sec) { sec.hidden = !secShow; sec.disabled = !secShow; if (ctl) ctl.classList.toggle("is-solo", !secShow); }
    var hp = document.getElementById("yzHint");
    if (hp) { var ht = asking ? PURE.hint(S, st, function (i) { return nameOf(st, i); }) : st.over ? "" : st.myturn ? (st.busy ? "The dice are still moving on the TV." : "One moment…") : (st.cur >= 0 ? "Waiting for " + nameOf(st, st.cur) + (st.pl[st.cur] && st.pl[st.cur].c ? " (computer)" : st.pl[st.cur] && st.pl[st.cur].a ? " (away: the computer plays)" : "") + "." : ""); if (hp.textContent !== ht) hp.textContent = ht; hp.classList.toggle("is-warn", zero); }
    paintCard(st);
  }
  function fit() {
    var root = document.getElementById("yzRoot"), go = document.getElementById("yzGo"); if (!root || !go || !root.offsetParent) { unsnap(); return; }
    var bar = document.querySelector(".bg-topbar"), bh = bar ? Math.round(bar.getBoundingClientRect().height) : 0; if (bar && root.style.getPropertyValue("--yzbar") !== bh + "px") root.style.setProperty("--yzbar", bh + "px");
    root.classList.remove("is-tight"); var over = go.getBoundingClientRect().bottom + 8 - window.innerHeight;
    if (over > 0) root.classList.add("is-tight");
    var stk = document.getElementById("yzSticky"), side = window.matchMedia && window.matchMedia("(orientation: landscape) and (max-height: 31.25em)").matches, sh = stk && !side ? Math.round(stk.getBoundingClientRect().height) : 0;
    if (stk && root.style.getPropertyValue("--yzst") !== sh + "px") root.style.setProperty("--yzst", sh + "px");
    snapTo(root, bh + sh);
  }
  /* the page stops with a row of the sheet right under the controls block (top: the height it covers); at the page's end too: the root gets the few pixels of foot room that put a row there */
  function snapTo(root, top) {
    var de = document.documentElement, rows = root.querySelectorAll("#yzSheet .ys-head,#yzSheet .ys-sec,#yzSheet .ys-sec .ys-r:not(:first-child)"), sy = window.pageYOffset || de.scrollTop || 0, vh = window.innerHeight, cur = parseFloat(root.style.paddingBottom) || 0, base, maxTop, pad = 0, i, t;
    if (!de.classList.contains("yzph-snap")) de.classList.add("yzph-snap");
    if (de.style.scrollPaddingTop !== top + "px") de.style.scrollPaddingTop = top + "px";
    base = de.scrollHeight - cur;
    if (rows.length && base > vh + 1) {
      maxTop = base - vh + top;
      for (i = 0; i < rows.length; i++) { if (rows[i].offsetParent === null) continue; t = rows[i].getBoundingClientRect().top + sy; if (t >= maxTop - 1) { pad = Math.max(0, Math.ceil(t - maxTop)); break; } }
    }
    if (Math.abs(pad - cur) > 1) root.style.paddingBottom = pad ? pad + "px" : "";
    /* the page stood still for a moment, yet a row is cut by the controls' lower edge (something above it changed height): the page moves up so that row shows whole */
    if (Date.now() - lastScroll > 700 && sy > 1) {
      var above = null, j, tt;
      for (j = 0; j < rows.length; j++) { if (rows[j].offsetParent === null) continue; tt = rows[j].getBoundingClientRect().top - top; if (tt > -.5) break; above = tt; }
      if (above !== null && above < -1 && j < rows.length && rows[j].getBoundingClientRect().top - top > 1) window.scrollBy(0, Math.floor(above));
    }
  }
  function unsnap() { var de = document.documentElement; if (!de.classList.contains("yzph-snap")) return; de.classList.remove("yzph-snap"); de.style.removeProperty("scroll-padding-top"); }
  function bind(api) {
    var m = api.main; if (!m || m.__yzBound) return; m.__yzBound = true;
    window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit);
    window.addEventListener("scroll", function () { lastScroll = Date.now(); }, { passive: true });
    if (!fitT) fitT = setInterval(fit, 900);
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var d = t.closest("#yzDice .yzph-die"); if (d) { if (!d.disabled) tapDie(+d.getAttribute("data-i")); return; }
      if (t.closest("#yzGo")) { confirm(); return; }
      if (t.closest("#yzSec")) { cancel(); return; }
    });
  }
  hooks.tap = function (i) { return tapDie(i); };
  hooks.box = function (c, col) { return tapBox(c, col); };
  hooks.sheet = function () { return sheetH; };
  hooks.confirm = function () { return confirm(); };
  hooks.cancel = function () { return cancel(); };
  hooks.state = function () { return { asking: live.asking, holds: S.holds.slice(), keep: PURE.keepList(S), pick: S.pick, col: S.col, step: hooks.last && hooks.last.step, sent: sentStep, mode: hooks.last ? PURE.mode(S, hooks.last) : "" }; };
  hooks.calm = false;

  var PLUGIN = {
    show: function (st, ask, api) {
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.dice) return;
      if (g.YahtzeePhoto && g.YahtzeePhoto.on() && g.BGPhoto.cur !== "yahtzee") g.YahtzeePhoto.page("ph");
      if (!sheetMod()) { pending = [st, ask, api]; loadSheet().then(function () { var a = pending; pending = null; if (a && curApi === a[2]) PLUGIN.show(a[0], a[1], a[2]); }, function () { }); }
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && !st.wait && st.need === me && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking; live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.wait ? "The TV is deciding who goes first" : st.need === me ? (sentStep === st.step ? "Sent" : "One moment…") : "Wait for your turn";
      if (S.step !== st.step) { S = PURE.init(st); S.pvSeen = !!st.pv; lastView = ""; if (asking) sendView(st); }
      else if (st.pv && !S.pvSeen) {   // a reloaded phone gets the ask first and the TV's copy of its live holds and pick a moment later: take them once, only if nothing was touched yet
        S.pvSeen = true;
        if (!S.pick && !S.holds.some(function (x) { return x; })) { var n0 = PURE.init(st); S.holds = n0.holds; S.pick = n0.pick; S.col = n0.col; lastView = ""; if (asking) sendView(st); }
      }
      var root = document.getElementById("yzRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("yzRoot"); }
      var p = st.pl[me] || {}, mine = p.h || "#888"; root.style.setProperty("--mine", mine);
      var ink = (function (hx) { var m2 = /^#([0-9a-f]{6})$/i.exec(hx || ""); if (!m2) return "#111"; var v = parseInt(m2[1], 16), f = function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(v >> 16 & 255) + 0.7152 * f(v >> 8 & 255) + 0.0722 * f(v & 255) > 0.28 ? "#14110a" : "#fff"; })(mine);
      root.style.setProperty("--mine-ink", ink);
      var meEl = document.getElementById("yzMe"); if (meEl) meEl.textContent = init1(p.n || "?");
      // who / what now
      var title, sub, isMe = st.need === me, cur = st.cur;
      if (st.over) {
        var iw = (st.wins || []).indexOf(me) >= 0; title = iw ? (st.wins.length > 1 ? "You tie for the win!" : "You win!") : st.wins && st.wins.length > 1 ? "A tie at the top" : nameOf(st, st.wins[0]) + " wins"; sub = "Final scores below.";
        if (st.n === 1) { title = "Final score " + (p.t || 0); sub = st.solo || ""; }   // one player alone: no winner, their own best
      } else if (st.wait) { title = "Getting ready"; sub = "The TV is deciding who goes first."; }
      else if (asking) { title = "Your turn"; sub = st.rolled === 0 ? "Press Roll to throw the dice." : st.left > 0 ? "Roll " + (st.rolled + 1) + " of " + st.rl + " is next." : "Pick a box to score."; }
      else if (isMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch it on the TV." : st.busy ? "The dice are still moving." : "One moment…"; }
      else { title = nameOf(st, cur) + "'s turn"; var pc = st.pl[cur]; sub = pc && pc.c ? "The computer is playing." : pc && pc.a ? "Away: the computer plays." : "Watch the TV."; }
      var top = document.getElementById("yzTop"); if (top) top.classList.toggle("is-turn", asking);
      setText("yzTitle", title); setText("yzSub", sub); setText("yzPts", String(p.t || 0));
      setHTML("yzAfk", st.afk ? api.afkHTML("yzTake") : "");
      var tk = document.getElementById("yzTake"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      // the others: a name and a total
      var oth = ""; st.pl.forEach(function (q, i) {
        if (i === me) return;
        oth += '<span class="yzph-o' + (cur === i && !st.over ? " is-turn" : "") + '" role="listitem" style="--seat:' + esc(q.h) + '" aria-label="' + esc(q.n + ": " + q.t + " points" + (cur === i && !st.over ? ", on turn" : "")) + '"><i aria-hidden="true">' + esc(init1(q.n)) + "</i><span>" + esc(q.n) + "</span><b>" + q.t + "</b></span>";
      });
      setHTML("yzOth", oth);
      // the end: the places
      var en = document.getElementById("yzEnd"), rows = "";
      if (st.over && st.places) st.places.forEach(function (r, k) {
        var q = st.pl[r.s], tied = st.places.filter(function (z) { return z.p === r.p; }).length > 1;
        rows += '<li class="' + (r.s === me ? "is-me " : "") + (st.wins.indexOf(r.s) >= 0 ? "is-win" : "") + '" style="--seat:' + esc(q.h) + '"><span class="k">' + r.p + (tied ? "=" : "") + "</span><i aria-hidden=\"true\">" + esc(init1(q.n)) + '</i><span class="n">' + esc(r.s === me ? q.n + " (you)" : q.n) + '</span><span class="t' + (r.c ? " is-sum" : "") + '">' + (r.c ? r.c.join(" + ") + " = " + r.t : r.t) + "</span></li>";
      });
      if (en) { en.hidden = !st.over; setHTML("yzEnd", rows); }
      var tray = document.getElementById("yzDice"); if (tray) tray.hidden = !!st.over;
      paint(st);
      setText("yzFoot", st.ver + " · round " + st.rn + " of " + st.R + (st.rl !== 3 ? " · " + st.rl + " rolls a turn" : ""));
      fit();
    },
    reset: function () { unsnap(); if (g.BGPhoto && g.BGPhoto.cur === "yahtzee") g.BGPhoto.page(null); S = { step: "", holds: [false, false, false, false, false], pick: null, col: 0 }; sentStep = ""; live = { asking: false, why: "" }; lastView = ""; sheetH = null; sheetEl = null; sheetSig = ""; pending = null; }
  };
  PG.definePhone(ID, PLUGIN);
})(typeof window !== "undefined" ? window : globalThis);
