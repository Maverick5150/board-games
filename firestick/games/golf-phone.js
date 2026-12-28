/* GOLF in Party Mode: the phone side (firestick/games/README.md; the TV side is games/golf.js, which holds the engine and the rules).
   NOBODY KNOWS A FACE-DOWN CARD, not even its owner: your own grid shows card backs for the cards that are face down, exactly like the TV does. What is private
   is ONE card: the card you have just drawn from the STOCK. It is here (big, "in hand") and nowhere else until you place it; a card taken from the discard pile was
   face up, so everybody sees it in your hand. The view comes from the engine's own per-seat snapshot (E.snapshot(G, seat)), pushed by the TV after every move has
   finished animating, so what is here is what is on the TV.
   SELECT, THEN CONFIRM. Tap the stock or the discard pile, then the big button: "Draw from the stock" / "Take the 7 of Hearts". Tap a card of your grid, then the
   big button: "Swap into row 2, column 1" (the box above the grid says what it replaces: "replaces the 7 of Hearts", or "swap into a face-down card"). Only the one
   big button (a fixed place, it never moves under a thumb) plays a move. The small buttons next to it are Cancel (clears the selection), Discard (only after a
   draw from the stock, and only when the House rules allow; two taps) and, with the "turn one up" discard rules, "Discard and turn up this card" (two taps).
   A card taken from the discard pile cannot be discarded: the screen says so, and there is no Discard button.
   The first thing of a hole is the PEEK: every seat turns up its own cards at the same time ("Turn up 2 cards": tap one, press Turn up, again), in any order,
   then "Waiting for the others". The dealer of the next hole presses Deal here (or OK on the TV).
   Getting back in: a phone that reloads or comes back gets the TV's last view of the table and the open question again; a selection that was never sent is gone
   (nothing was played): pick again. If the phone was away the computer played for it: "Take over" gives the seat back.
   GolfPhone (window.GolfPhone, module.exports) is the pure input state machine (no DOM) the node test drives against the engine: modeOf, fresh, tap, cancel,
   confirm, seconds, second, words, reach, colScores. Test hooks: window.__golfph. Text >= 12 px, targets >= 44 px. */
(function (g) {
  "use strict";
  var SN = ["Spades", "Hearts", "Diamonds", "Clubs"], GL = "♠♥♦♣";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function num(v) { return v < 0 ? "−" + (-v) : String(v); }
  function rankOf(id) { var b = (+id) % 54; return b >= 52 ? 0 : 2 + b % 13; }
  function suitOf(id) { var b = (+id) % 54; return b >= 52 ? 4 : Math.floor(b / 13); }
  function rankLabel(r) { return r === 0 ? "Jo" : r === 14 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r); }
  function lab(id) { return suitOf(id) > 3 ? "Joker" : rankLabel(rankOf(id)) + GL.charAt(suitOf(id)); }      // 7 + a suit glyph (pipText turns it into the pip)
  function cardWords(id) { return suitOf(id) > 3 ? "Joker" : (({ 14: "Ace", 13: "King", 12: "Queen", 11: "Jack" })[rankOf(id)] || String(rankOf(id))) + " of " + SN[suitOf(id)]; }
  function cellWords(i, cols) { return "row " + (((i / cols) | 0) + 1) + ", column " + (i % cols + 1); }
  function has(a, x) { return !!a && a.indexOf(x) >= 0; }

  /* ================= the pure input state machine ================= */
  var M = {};
  M.modeOf = function (st) {
    var lg = (st && st.lg) || {};
    if (lg.dl) return "deal";
    if ((lg.pe || []).length) return "peek";
    if ((lg.dr || []).length) return "draw";
    if ((lg.sw || []).length || lg.di || (lg.fl || []).length) return "place";
    return "";
  };
  M.fresh = function (step) { return { step: step || "", pile: "", cell: -1, armed: "" }; };
  M.cancel = function (sel) { return { step: sel.step, pile: "", cell: -1, armed: "" }; };
  /* a tap on a target: {cell: i} (one of your cards) or {pile: "stock" | "discard"}. Returns the new selection (the same one when the tap does nothing). */
  M.tap = function (sel, st, tg) {
    var lg = (st && st.lg) || {}, mode = M.modeOf(st), n = { step: sel.step, pile: sel.pile, cell: sel.cell, armed: "" };
    if (tg && typeof tg.cell === "number") {
      var ok = (mode === "peek" && has(lg.pe, tg.cell)) || (mode === "place" && (has(lg.sw, tg.cell)));
      if (!ok) return sel;
      n.cell = n.cell === tg.cell ? -1 : tg.cell; return n;
    }
    if (tg && tg.pile) {
      if (mode !== "draw" || !has(lg.dr, tg.pile)) return sel;
      n.pile = n.pile === tg.pile ? "" : tg.pile; return n;
    }
    return sel;
  };
  M.canConfirm = function (sel, st) {
    var m = M.modeOf(st), lg = (st && st.lg) || {};
    if (m === "deal") return true;
    if (m === "peek") return sel.cell >= 0 && has(lg.pe, sel.cell);
    if (m === "draw") return !!sel.pile && has(lg.dr, sel.pile);
    if (m === "place") return sel.cell >= 0 && has(lg.sw, sel.cell);
    return false;
  };
  M.confirm = function (sel, st) {
    if (!M.canConfirm(sel, st)) return null;
    var m = M.modeOf(st);
    if (m === "deal") return { t: "deal" };
    if (m === "peek") return { t: "peek", i: sel.cell };
    if (m === "draw") return { t: "draw", from: sel.pile };
    return { t: "swap", i: sel.cell };
  };
  /* the small buttons that apply now: ids "cancel" (a selection exists), "discard" (place, allowed), "flip" (place, the selected card may be turned up instead) */
  M.seconds = function (sel, st) {
    var lg = (st && st.lg) || {}, m = M.modeOf(st), a = [];
    if (m === "place") {
      if (lg.di) a.push("discard");
      if (sel.cell >= 0 && has(lg.fl, sel.cell)) a.push("flip");
    }
    if (sel.cell >= 0 || sel.pile) a.unshift("cancel");
    return a;
  };
  /* a small button: Cancel at once; Discard / Discard and turn up: the first tap arms it, the second sends. Returns {sel, move, armed}. */
  M.second = function (sel, st, id) {
    var lg = (st && st.lg) || {}, m = M.modeOf(st);
    if (id === "cancel") return { sel: M.cancel(sel), move: null, armed: false };
    var key = id === "flip" ? "flip:" + sel.cell : id;
    if (m !== "place" || !M.seconds(sel, st).some(function (x) { return x === id; })) return { sel: sel, move: null, armed: false };
    if (sel.armed !== key) return { sel: { step: sel.step, pile: sel.pile, cell: sel.cell, armed: key }, move: null, armed: true };
    if (id === "discard") return { sel: sel, move: lg.di ? { t: "discard" } : null, armed: false };
    return { sel: sel, move: has(lg.fl, sel.cell) ? { t: "flip", i: sel.cell } : null, armed: false };
  };
  /* the words: the big button's label and caption, the title and the box above the grid */
  M.words = function (sel, st) {
    var me = st.me, cols = st.cols, lg = st.lg || {}, mode = M.modeOf(st), w = { mode: mode, label: "", cap: "", title: "", sub: "", ev: "", evSub: "" };
    var down = ((st.pl || [])[me] || {}).d;
    if (mode === "deal") { w.label = "Deal hole " + (st.hole + 1); w.cap = "Press when everyone is ready"; w.title = "Your deal"; w.sub = "Press Deal when everyone is ready."; return w; }
    if (mode === "peek") {
      var k = (st.pk || [])[me] || 0; w.title = "Turn up " + plural(k, "card"); w.sub = "Tap one of your face-down cards, then press Turn up.";
      if (sel.cell >= 0) { w.label = "Turn up this card"; w.cap = cellWords(sel.cell, cols) + " · " + plural(k, "card") + " to turn up"; w.ev = "Turn up " + cellWords(sel.cell, cols); w.evSub = plural(k, "card") + " left to turn up"; }
      else { w.label = "Turn up"; w.cap = "Pick a face-down card first"; }
      return w;
    }
    if (mode === "draw") {
      w.title = "Your turn"; w.sub = "Pick the stock or the discard pile, then press Draw.";
      if (sel.pile === "stock") { w.label = "Draw from the stock"; w.cap = "You see the card first"; w.ev = "Draw from the stock"; w.evSub = "Only you will see the card until you place it"; }
      else if (sel.pile === "discard") { w.label = "Take the " + lab(st.top); w.cap = "From the discard pile · you must swap it in"; w.ev = "Take the " + cardWords(st.top); w.evSub = "It has to be swapped into your grid"; }
      else { w.label = "Draw"; w.cap = "Pick the stock or the discard pile"; }
      return w;
    }
    if (mode === "place") {
      var fromDisc = st.fr === "discard";
      w.title = "Swap or discard"; w.sub = fromDisc ? "You took the " + cardWords(st.dc) + ": swap it into your grid." : "You drew the " + cardWords(st.dc) + ". Swap it in, or discard it.";
      if (sel.cell >= 0) {
        var old = st.g[me][sel.cell], last = down === 1 && old < 0;
        if (old >= 0) { w.label = "Swap into " + cellWords(sel.cell, cols); w.cap = "replaces the " + cardWords(old); w.ev = w.label; w.evSub = "(replaces the " + cardWords(old) + ")"; }
        else { w.label = "Swap into a face-down card"; w.cap = cellWords(sel.cell, cols) + " · it goes onto the discard pile"; w.ev = w.label; w.evSub = cellWords(sel.cell, cols) + ": the old card goes on the pile"; }
        if (last) { w.evSub += ". Your last face-down card: you go out" + (st.lt === "none" ? "" : ", everyone else has one more turn"); w.cap = "Your last face-down card: you go out"; }
      } else { w.label = "Swap"; w.cap = fromDisc ? "Pick a card of yours to swap" : "Pick a card of yours, or discard"; if (fromDisc) { w.ev = "This card cannot be discarded"; w.evSub = "A card from the discard pile has to be swapped in"; } }
      return w;
    }
    return w;
  };
  /* the taps that produce a given move from this view (for the test: every legal move must be reachable). Returns a list of {tap}|{second}|{confirm}|null */
  M.reach = function (st, mv) {
    if (!mv) return null;
    if (mv.t === "deal" || mv.t === "peek" || mv.t === "swap" || mv.t === "draw") return mv.t === "deal" ? [{ confirm: 1 }] : mv.t === "draw" ? [{ tap: { pile: mv.from } }, { confirm: 1 }] : [{ tap: { cell: mv.i } }, { confirm: 1 }];
    if (mv.t === "discard") return [{ second: "discard" }, { second: "discard" }];
    if (mv.t === "flip") return [{ tap: { cell: mv.i } }, { second: "flip" }, { second: "flip" }];
    return null;
  };
  /* run a list of taps on a fresh selection: the move that comes out (or null) */
  M.run = function (st, steps) {
    var sel = M.fresh(st.step), out = null;
    (steps || []).forEach(function (s) {
      if (out) return;
      if (s.tap) sel = M.tap(sel, st, s.tap);
      else if (s.second) { var r = M.second(sel, st, s.second); sel = r.sel; if (r.move) out = r.move; }
      else if (s.confirm) out = M.confirm(sel, st);
    });
    return out;
  };
  M.colScores = function (st, s) {
    var gone = {}, cs = [], c;
    ((st.rd && st.rd.can && st.rd.can[s]) || []).forEach(function (cn) { cn.cells.forEach(function (x) { gone[x] = 1; }); });
    for (c = 0; c < st.cols; c++) cs.push(0);
    (st.g[s] || []).forEach(function (id, i) { if (id >= 0 && !gone[i]) cs[i % st.cols] += st.vr[rankOf(id)]; });
    return cs;
  };
  M.rankOf = rankOf; M.suitOf = suitOf; M.lab = lab; M.cardWords = cardWords; M.cellWords = cellWords; M.plural = plural; M.num = num;
  g.GolfPhone = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;

  var PG = g.PartyGames, C = g.Golf && g.Golf.Cards;
  if (!PG || !C || typeof document === "undefined") return;
  var ID = "golf", curApi = null, sentStep = "", sel = M.fresh(""), armT = 0, fitT = 0, hsig = "", osig = "";
  var hooks = g.__golfph = { shows: 0, last: null, sent: [], arms: 0 };
  var live = { asking: false, why: "" };
  function css() {
    if (document.getElementById("gfph-css")) return;
    var st = document.createElement("style"); st.id = "gfph-css";
    st.textContent = [
      ":root{--gf-gold:#f0d48a}",
      ".gfph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.45rem;text-align:center;touch-action:manipulation}",
      ".gfph-who{display:flex;align-items:center;gap:.6rem;margin:0;text-align:left;height:3.3rem}",   /* fixed heights: nothing above the big button may change its place */
      ".gfph-me{flex:none;position:relative;width:2.4rem;height:2.4rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".gfph-who.is-turn .gfph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".gfph-who > div:nth-child(2){flex:1;min-width:0}",
      ".gfph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".gfph-who p{margin:.1rem 0 0;font:var(--fw-body) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".gfph-cnt{flex:none;display:grid;gap:.1rem;padding:.25rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4rem}",
      ".gfph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".gfph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--text-2);white-space:nowrap}",
      /* the table: the stock, the card in hand, the discard pile (two of them are buttons) */
      ".gfph-tbl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;align-items:end;justify-items:center;padding:.4rem .5rem .35rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 50% 40%,#1f7a4d 0%,#0f5132 60%,#06261a 100%);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.45),0 .4rem .9rem rgba(0,0,0,.4)}",
      ".gfph-tbl[hidden]{display:none}",
      ".gfph-sl{position:relative;display:grid;justify-items:center;gap:.15rem;min-width:4.4rem;min-height:2.75rem;padding:.2rem .3rem .15rem;margin:0;border:0;border-radius:var(--r-md);background:transparent;color:#f6e9cf;font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;cursor:pointer;-webkit-tap-highlight-color:transparent}",
      ".gfph-sl:disabled{cursor:default}",
      ".gfph-sl .gfph-cd{position:relative;width:var(--cwt,3.3rem);height:calc(var(--cwt,3.3rem) * 1.42);--cw:var(--cwt,3.3rem)}",
      ".gfph-sl.is-ok .gfph-cd{outline:2px dashed rgba(240,212,138,.7);outline-offset:3px;border-radius:.4rem}",
      ".gfph-sl.is-sel .gfph-cd{outline:3px solid #f0d48a;outline-offset:3px;border-radius:.4rem;box-shadow:0 0 .9rem .1rem rgba(255,230,150,.7)}",
      ".gfph-sl:focus-visible{outline:none}.gfph-sl:focus-visible .gfph-cd{outline:3px solid var(--focus,#9ec5ff);outline-offset:3px}",
      ".gfph-sl .gfph-n{position:absolute;left:50%;top:calc(var(--cwt,3.3rem) * .71 + .5rem);transform:translate(-50%,-50%);min-width:1.7rem;padding:.05rem .4rem;border-radius:var(--r-pill);background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px #f0d48a;font:400 var(--fs-lg)/1.15 var(--font-display);color:#f0d48a;font-variant-numeric:tabular-nums;text-transform:none;letter-spacing:0}",
      ".gfph-cd.is-empty{border:2px dashed rgba(231,202,144,.35);border-radius:.4rem;box-sizing:border-box}",
      ".gfph-hand{display:grid;justify-items:center;gap:.15rem;min-width:4.4rem}",
      ".gfph-hand .gfph-cd{position:relative;width:var(--cwh,4rem);height:calc(var(--cwh,4rem) * 1.42);--cw:var(--cwh,4rem)}",   /* the card in hand is the biggest of the strip, and it shrinks with the others on a short phone */
      ".gfph-hand .gfph-cd.is-new{box-shadow:0 0 0 3px #f0d48a,0 0 .8rem .1rem rgba(255,230,150,.85);border-radius:.4rem}",
      ".gfph-chips{display:flex;flex-wrap:wrap;gap:.3rem;justify-content:center;min-height:0}",
      ".gfph-chips:empty{display:none}",
      ".gfph-chip{display:inline-flex;align-items:center;gap:.3rem;padding:.1rem .6rem;border-radius:var(--r-pill);background:rgba(3,14,9,.82);box-shadow:inset 0 0 0 1px var(--line-2);font:var(--fw-ui) var(--fs-micro)/1.35 var(--font-ui);color:#f6e9cf;white-space:nowrap}",
      ".gfph-chip.is-bad{box-shadow:inset 0 0 0 1.5px #ffd166;color:#ffe3a1;font-weight:700}",
      /* the box above the grid: the last move, or what the picked card does */
      ".gfph-ev{position:relative;display:grid;height:4rem;overflow:hidden;margin:0;padding:.3rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".gfph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".gfph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".gfph-ev span:empty{display:none}",
      ".gfph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".gfph-ev.is-bad{box-shadow:inset 0 0 0 2px #ff8a78}",
      ".gfph-ev.is-pick{box-shadow:inset 0 0 0 2px var(--accent-bright,#d3a1cc)}",
      ".gfph-ev .gfc-ipip{width:1.1em;height:1.1em;vertical-align:-.12em}",
      /* your grid */
      ".gfph-mine{display:grid;justify-content:center;gap:var(--gg,.35rem);padding:.2rem 0;grid-template-columns:repeat(var(--cols,3),var(--cwg,4.2rem))}",
      ".gfph-mine.is-out .gfph-cell{box-shadow:0 0 0 2px #ffd166}",
      ".gfph-cell{position:relative;display:block;width:var(--cwg,4.2rem);height:calc(var(--cwg,4.2rem) * 1.42);min-width:44px;min-height:44px;padding:0;margin:0;border:0;border-radius:calc(var(--cwg,4.2rem) * .115);background:transparent;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .12s ease-out;--cw:var(--cwg,4.2rem)}",
      ".gfph-cell:disabled{cursor:default}",
      ".gfph-cell.is-dim{opacity:.55}",
      ".gfph-cell.is-ok::after{content:'';position:absolute;left:18%;right:18%;bottom:-.28rem;height:.2rem;border-radius:.1rem;background:#f0d48a}",
      ".gfph-cell.is-sel{transform:translateY(-.4rem)}",
      ".gfph-cell.is-sel > .gfc,.gfph-cell.is-sel > .gfc-back{box-shadow:0 0 0 3px #f0d48a,0 0 .8rem .1rem rgba(255,230,150,.85),0 3px 8px #000a}",
      ".gfph-cell.is-pair > .gfc{box-shadow:0 0 0 2px #f0d48a,0 0 .5rem rgba(255,230,150,.7),0 2px 5px #0009}",
      ".gfph-cell.is-pair::before{content:'0';position:absolute;z-index:2;right:-.15rem;top:-.35rem;display:grid;place-items:center;min-width:1.25rem;height:1.25rem;border-radius:50%;background:#0d2a1b;box-shadow:0 0 0 2px #f0d48a;color:#ffe6a8;font:700 var(--fs-micro)/1 var(--font-ui)}",
      ".gfph-cell:focus-visible{outline:none}.gfph-cell:focus-visible > *{box-shadow:var(--focus-ring)}",
      ".gfph-cols{display:none;grid-template-columns:repeat(var(--cols,3),var(--cwg,4.2rem));justify-content:center;gap:var(--gg,.35rem)}",
      ".gfph-cols.is-on{display:grid}",
      ".gfph-cols i{display:block;padding:.05rem 0;border-radius:var(--r-pill);background:rgba(3,14,9,.92);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.4);font:700 var(--fs-sm)/1.3 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums;color:var(--text-1)}",
      ".gfph-cols i.is-zero{box-shadow:inset 0 0 0 2px #f0d48a;color:#ffe6a8}",
      /* the others: a name and a total, and a small grid (it folds away on short phones) */
      ".gfph-oth{display:flex;gap:.35rem;overflow-x:auto;overflow-y:hidden;padding:.1rem .1rem .25rem;scrollbar-width:thin;-webkit-overflow-scrolling:touch;justify-content:flex-start}",
      ".gfph-oth[hidden]{display:none}",
      ".gfph-o{flex:none;display:grid;gap:.2rem;justify-items:center;min-width:4.6rem;padding:.2rem .3rem .3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1)}",
      ".gfph-o.is-turn{box-shadow:inset 0 0 0 2px var(--seat,#fff3d1)}",
      ".gfph-o.is-out{box-shadow:inset 0 0 0 2px #ffd166}",
      ".gfph-oh{display:flex;align-items:center;gap:.25rem;max-width:7rem}",
      ".gfph-oh i{flex:none;display:grid;place-items:center;width:1.4rem;height:1.4rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".gfph-oh span{min-width:0;max-width:4.2rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".gfph-oh b{flex:none;font:700 var(--fs-sm)/1 var(--font-ui);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".gfph-og{display:grid;gap:2px;grid-template-columns:repeat(var(--oc,3),var(--cwo,1.7rem))}",
      ".gfph-og > *{--cw:var(--cwo,1.7rem)}",
      ".gfph-og .gfc,.gfph-og .gfc-back{box-shadow:0 1px 2px #0009;border-radius:.2rem}",
      ".gfph-os{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
      /* the buttons: Cancel / Discard (small) and the big one in a fixed place */
      ".gfph-sec{display:flex;gap:.4rem;min-height:3rem}",
      ".gfph-sec[hidden]{display:none}",
      ".gfph-sb{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.05rem;min-height:3rem;padding:.2rem .4rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.15 var(--font-ui);cursor:pointer}",
      ".gfph-sb[hidden]{display:none}",
      ".gfph-sb small{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2)}",
      ".gfph-sb.is-armed{box-shadow:inset 0 0 0 3px #f2909f;background:var(--ink-2)}",
      ".gfph-sb:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".gfph-sb[disabled]{opacity:.45;cursor:default}",
      ".gfph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;height:4.6rem;padding:.3rem .6rem;letter-spacing:.01em}",
      ".gfph-go b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui)}",
      ".gfph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.95;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".gfph-go[disabled]{opacity:1;color:var(--text-2);background:transparent;box-shadow:none;outline:2px dashed rgba(231,236,248,.32);outline-offset:-2px}",   /* not now: no fill, a dashed edge, its words still readable (it was faded to 45 %) */
      /* hole over / game over */
      ".gfph-score{display:grid;gap:.25rem;margin:0;padding:.45rem;list-style:none;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left}",
      ".gfph-score[hidden]{display:none}",
      ".gfph-score li{display:grid;grid-template-columns:1.5rem 1.6rem minmax(0,1fr) auto auto;align-items:center;gap:.4rem;min-height:2.2rem;padding:0 .4rem;border-radius:.5rem;background:var(--ink-3);font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".gfph-score li.is-me{box-shadow:inset 0 0 0 2px #f0d48a}",
      ".gfph-score li.is-win{background:rgba(240,212,138,.16)}",
      ".gfph-score .k{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center}",
      ".gfph-score i{display:grid;place-items:center;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".gfph-score .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".gfph-score .g{font:var(--fw-ui-strong) var(--fs-sm)/1 var(--font-ui);color:#ffe6a8;font-variant-numeric:tabular-nums}",
      ".gfph-score .t{font:700 var(--fs-md)/1 var(--font-ui);color:var(--gold-100);min-width:2.2rem;text-align:right;font-variant-numeric:tabular-nums}",
      ".gfph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      /* short phones: the extras fold away before the big button leaves the screen */
      ".gfph.is-tight{--cwt:2.7rem}.gfph.is-tighter{--cwt:2.4rem}.gfph.is-tight .gfph-who{height:2.7rem}.gfph.is-tight .gfph-who p{display:none}.gfph.is-tight .gfph-ev{height:3.3rem}.gfph.is-tight .gfph-foot{display:none}.gfph.is-tight .gfph-tbl{padding:.25rem .4rem}.gfph.is-tight .gfph-chip{padding:0 .5rem;line-height:1.2}",
      ".gfph.is-tight .gfph-hx{display:none}.gfph.is-tighter .gfph-og,.gfph.is-tighter .gfph-os{display:none}.gfph.is-tighter .gfph-go{height:3.9rem}.gfph.is-tighter .gfph-ev{height:2.9rem}.gfph.is-tightest{gap:.25rem}.gfph.is-tightest .gfph-who{height:2.4rem}.gfph.is-tightest .gfph-go{height:3.5rem}.gfph.is-tightest .gfph-ev{height:2.75rem}.gfph.is-tightest .gfph-sec,.gfph.is-tightest .gfph-sb{min-height:2.75rem}.gfph.is-bare{--cwt:2.1rem}.gfph.is-bare .gfph-oth{display:none}.gfph.is-bare .gfph-go{height:3.2rem}.gfph.is-bare .gfph-who{height:2.2rem}.gfph.is-tight.is-peek .gfph-tbl{display:none}",
      ".gfph.is-tight{--cwh:3.5rem}.gfph.is-tighter{--cwh:3.1rem}.gfph.is-tightest{--cwh:2.9rem}.gfph.is-bare{--cwh:2.6rem}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function setText(id, t) { var el = $(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = $(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function skeleton(api) {
    return '<div class="pgph gfph" id="gfRoot"><div id="gfAfk"></div>' +
      '<div class="gfph-who" id="gfWho"><span class="gfph-me" id="gfDot" aria-hidden="true"></span><div><h1 id="gfTitle"></h1><p id="gfSub"></p></div><div class="gfph-cnt"><b id="gfPts">0</b><span id="gfPtsL">hole 1 of 9</span></div></div>' +
      '<div class="gfph-tbl" id="gfTbl"><button type="button" class="gfph-sl" id="gfStock" aria-label="The stock"><span class="gfph-cd" id="gfStockCd">' + C.backHTML() + '</span><b class="gfph-n" id="gfStockN">0</b>Stock</button>' +
      '<div class="gfph-hand" id="gfHandBox"><span class="gfph-cd" id="gfHandCd"></span><span class="gfph-hl" id="gfHandL" style="font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;color:#f6e9cf">In hand</span></div>' +
      '<button type="button" class="gfph-sl" id="gfDisc" aria-label="The discard pile"><span class="gfph-cd" id="gfDiscCd"></span>Discard</button></div>' +
      '<div class="gfph-chips" id="gfChips"></div>' +
      '<div class="gfph-ev" id="gfEv" role="status" aria-live="polite"><div><b id="gfEvT"></b><span id="gfEvS"></span></div></div>' +
      '<div class="gfph-mine" id="gfMine" role="group" aria-label="Your cards"></div><div class="gfph-cols" id="gfCols" aria-label="Your column scores"></div>' +
      '<div class="gfph-oth" id="gfOth" role="list" aria-label="The other players"></div>' +
      '<ol class="gfph-score" id="gfScore" hidden></ol>' +
      '<div class="gfph-sec" id="gfSec" hidden><button type="button" class="gfph-sb" id="gfCancel" data-id="cancel">Cancel</button><button type="button" class="gfph-sb" id="gfDiscard" data-id="discard" hidden></button><button type="button" class="gfph-sb" id="gfFlip" data-id="flip" hidden></button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat gfph-go" data-seat="' + (api.seat() || 1) + '" id="gfGo" disabled><b>Wait</b><small>Wait for your turn</small></button>' +
      '<p class="gfph-foot" id="gfFoot"></p></div>';
  }
  function disarm() { clearTimeout(armT); armT = 0; if (sel.armed) { sel = { step: sel.step, pile: sel.pile, cell: sel.cell, armed: "" }; } }
  function paintAfterArm() { if (hooks.last) { paint(hooks.last); fit(); } }
  function sendMove(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; sel = M.fresh(st.step); clearTimeout(armT); armT = 0; paint(st); fit();
    return true;
  }
  function tap(tg) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var n = M.tap(sel, st, tg); if (n === sel) return false;
    clearTimeout(armT); sel = n; paint(st); keepVisible(); return true;
  }
  function confirm() {
    var st = hooks.last; if (!st || !live.asking) return false;
    var m = M.confirm(sel, st); return m ? sendMove(m, st) : false;
  }
  function second(id) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var r = M.second(sel, st, id);
    if (r.move) return sendMove(r.move, st);
    if (r.armed) { hooks.arms++; clearTimeout(armT); armT = setTimeout(function () { disarm(); paintAfterArm(); }, 4000); }
    if (r.sel !== sel) { sel = r.sel; paint(st); fit(); return true; }
    return false;
  }
  function keepVisible() { fit(); var go = $("gfGo"); if (!go || !go.offsetParent) return; var r = go.getBoundingClientRect(), over = r.bottom + 8 - window.innerHeight; if (over > 0) { try { window.scrollBy(0, Math.ceil(over)); } catch (e) { } } }   // a pick shows the Cancel row and changes the button: re-fit at once so the big button never leaves the screen
  /* ---- drawing ---- */
  function cardHTML(id, cls) { return id >= 0 ? C.compactHTML(id, { cls: cls || "" }) : C.backHTML({ cls: cls || "" }); }
  function paintMine(st) {
    var me = st.me, g0 = st.g[me], lg = st.lg || {}, mode = M.modeOf(st), el = $("gfMine"), asking = live.asking;
    var pairs = {}; ((st.pc || [])[me] || []).forEach(function (cells) { cells.forEach(function (c) { pairs[c] = 1; }); });
    var sig = JSON.stringify([g0, st.cols, st.rows, pairs, st.out === me ? 1 : 0]);
    el.style.setProperty("--cols", st.cols);
    if (sig !== hsig) {
      hsig = sig; var html = "";
      g0.forEach(function (id, i) { html += '<button type="button" class="gfph-cell" data-i="' + i + '" disabled>' + cardHTML(id) + "</button>"; });
      el.innerHTML = html;
    }
    var cells = el.querySelectorAll(".gfph-cell"), pk = mode === "peek" ? lg.pe : mode === "place" ? lg.sw : [], i;
    for (i = 0; i < cells.length; i++) {
      var b = cells[i], ok = asking && has(pk, i), on = ok && sel.cell === i, id = g0[i];
      b.disabled = !ok; b.classList.toggle("is-ok", ok); b.classList.toggle("is-sel", on); b.classList.toggle("is-pair", !!pairs[i]);
      b.classList.toggle("is-dim", asking && !ok && (mode === "peek" || mode === "place"));
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", cellWords(i, st.cols) + ": " + (id >= 0 ? cardWords(id) : "face down") + (pairs[i] ? ", a pair: 0 points" : "") + (ok ? ", you can pick it" : ""));
    }
    el.classList.toggle("is-out", st.out === me);
  }
  function paintTable(st) {
    var lg = st.lg || {}, mode = M.modeOf(st), asking = live.asking, tbl = $("gfTbl");
    tbl.hidden = st.ph === "between" || !!st.over;
    setText("gfStockN", String(Math.max(0, st.sn)));
    var sk = $("gfStock"), ds = $("gfDisc");
    var okS = asking && mode === "draw" && has(lg.dr, "stock"), okD = asking && mode === "draw" && has(lg.dr, "discard");
    sk.disabled = !okS; sk.classList.toggle("is-ok", okS); sk.classList.toggle("is-sel", okS && sel.pile === "stock"); sk.setAttribute("aria-pressed", String(okS && sel.pile === "stock"));
    sk.setAttribute("aria-label", "The stock, " + plural(Math.max(0, st.sn), "card") + (okS ? ", you can draw from it" : ""));
    ds.disabled = !okD; ds.classList.toggle("is-ok", okD); ds.classList.toggle("is-sel", okD && sel.pile === "discard"); ds.setAttribute("aria-pressed", String(okD && sel.pile === "discard"));
    ds.setAttribute("aria-label", "The discard pile" + (st.top >= 0 ? ", top card " + cardWords(st.top) : ", empty") + (okD ? ", you can take it" : ""));
    var dc = $("gfDiscCd"), dsig = "d" + st.top; if (dc._s !== dsig) { dc._s = dsig; dc.innerHTML = st.top >= 0 ? C.compactHTML(st.top) : ""; dc.classList.toggle("is-empty", st.top < 0); }
    var hc = $("gfHandCd"), hold = st.placing ? st.dc : -2, hs = "h" + hold + ":" + st.placing;
    if (hc._s !== hs) { hc._s = hs; hc.innerHTML = hold >= 0 ? C.compactHTML(hold) : hold === -1 ? C.backHTML() : ""; hc.classList.toggle("is-empty", hold === -2); }
    hc.classList.toggle("is-new", hold >= 0);
    var holder = st.placing ? st.cur : -1;
    var hl = holder === st.me ? "In hand" : holder >= 0 ? nameOf(st, holder) + " holds" : "In hand", hx = holder === st.me ? (st.fr === "discard" ? "from the discard pile" : "only you can see it") : "";
    if (hold < 0 && holder < 0) { hl = "In hand"; hx = ""; }
    setHTML("gfHandL", esc(hl) + (hx ? "<span class=\"gfph-hx\">: " + esc(hx) + "</span>" : ""));   // the second half folds away on a short phone (the box above says the same)
    $("gfHandBox").setAttribute("aria-label", hold >= 0 ? "In your hand: " + cardWords(hold) : "Nothing in hand");
    // the warnings: someone is out, a pair
    var chips = "", out = st.out;
    if (out >= 0 && !st.over && st.ph !== "between") chips += '<span class="gfph-chip is-bad">' + (out === st.me ? "You are OUT" : esc(nameOf(st, out)) + " is OUT") + (st.lt === "none" ? "" : st.left > 0 ? ": " + plural(st.left, "turn") + " left" : "") + "</span>";
    setHTML("gfChips", chips);
  }
  function miniHTML(st, i) {
    var p = st.pl[i], cs = st.g[i] || [], h = "";
    cs.forEach(function (id) { h += cardHTML(id); });
    var down = p.d, tx = st.out === i ? "OUT" : st.cur === i && !st.over && st.ph !== "between" && st.ph !== "peek" ? "playing" : st.ph === "peek" ? (st.pk[i] > 0 ? "turning up " + st.pk[i] : "ready") : "";
    return '<div class="gfph-o' + (st.cur === i && st.ph !== "between" && st.ph !== "peek" && !st.over ? " is-turn" : "") + (st.out === i ? " is-out" : "") + '" role="listitem" style="--seat:' + esc(p.h) + '" aria-label="' + esc(p.n + ", total " + num(st.tot[i]) + ", " + plural(down, "card") + " face down" + (tx ? ", " + tx : "")) + '"><div class="gfph-oh"><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + "</i><span>" + esc(p.n) + "</span><b>" + num(st.tot[i]) + '</b></div><div class="gfph-og" style="--oc:' + st.cols + '">' + h + '</div><span class="gfph-os">' + esc(tx || (down + " down")) + "</span></div>";
  }
  function paintOthers(st) {
    var round = st.ph === "between" || st.over, el = $("gfOth"), h = "", i;
    if (round) { el.hidden = true; return; }
    el.hidden = false;
    for (i = 0; i < st.pl.length; i++) if (i !== st.me) h += miniHTML(st, i);
    setHTML("gfOth", h);
  }
  function paintScore(st) {
    var round = st.ph === "between" || st.over, sc = $("gfScore"), rows = "", me = st.me;
    if (round && sc) {
      var ord = st.pl.map(function (p, i) { return i; }); ord.sort(function (a, b) { return st.tot[a] - st.tot[b] || a - b; });
      var place = 0, prev = null, rd = st.rd;
      ord.forEach(function (i, k) {
        if (prev === null || st.tot[i] !== prev) place = k + 1; prev = st.tot[i];
        var p = st.pl[i], hs = rd ? rd.sc[i] : null, w = st.over ? has(st.wins, i) : !!(rd && has(rd.win, i));
        rows += '<li class="' + (i === me ? "is-me " : "") + (w ? "is-win" : "") + '" style="--seat:' + esc(p.h) + '"><span class="k">' + place + '</span><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + '</i><span class="n">' + esc(i === me ? p.n + " (you)" : p.n) + '</span><span class="g">' + (hs == null ? "" : "hole " + num(hs)) + '</span><span class="t">' + num(st.tot[i]) + "</span></li>";
      });
    }
    if (sc) { sc.hidden = !round; setHTML("gfScore", rows); }
    var cols = $("gfCols");
    if (cols) {
      var on = round && st.rd, h = "";
      if (on) {
        var cn = M.colScores(st, me), gone = {}; ((st.rd.can || [])[me] || []).forEach(function (c) { c.cells.forEach(function (x) { gone[x % st.cols] = 1; }); });
        cn.forEach(function (v, c) { h += '<i class="' + (gone[c] && v === 0 ? "is-zero" : "") + '" aria-label="column ' + (c + 1) + ': ' + num(v) + '">' + num(v) + "</i>"; });
      }
      cols.classList.toggle("is-on", !!on); cols.style.setProperty("--cols", st.cols); setHTML("gfCols", h);
    }
  }
  function paint(st) {
    var me = st.me, mode = M.modeOf(st), asking = live.asking, w = M.words(sel, st), round = st.ph === "between" || st.over;
    paintMine(st); paintTable(st);
    var ev = $("gfEv"), picked = asking && (sel.cell >= 0 || sel.pile) && w.ev;
    if (ev) {
      var evd = st.ev, t, s, kind = "";
      if (picked) { t = w.ev; s = w.evSub; kind = " is-pick"; }
      else if (asking && w.ev) { t = w.ev; s = w.evSub; }
      else if (round && !st.over && st.rd) { var wn = (st.rd.win || []).map(function (i) { return nameOf(st, i); }).join(" and "); t = "Hole " + st.rd.h + " is over"; s = wn + (st.rd.win.length > 1 ? " tie" : " scored the least") + ": " + num(st.rd.sc[st.rd.win[0]]) + (st.rd.o >= 0 ? ". " + nameOf(st, st.rd.o) + " went out." : ""); kind = " is-win"; }
      else if (evd && evd.t) { t = evd.t; s = evd.s || ""; kind = evd.k === "win" ? " is-win" : evd.k === "bad" ? " is-bad" : ""; if (!s && st.say) s = nameOf(st, st.say.s) + ": " + st.say.t; }
      else { t = st.ver; s = st.say ? nameOf(st, st.say.s) + ": " + st.say.t : "Hole " + st.hole + " of " + st.holes; }
      ev.className = "gfph-ev" + kind; setHTML("gfEvT", C.pipText(esc(t))); setHTML("gfEvS", C.pipText(esc(s)));
    }
    // the buttons
    var go = $("gfGo"), sec = $("gfSec"), label = "Wait", cap = live.why || "Wait for your turn", can = false;
    if (asking) { label = w.label; cap = w.cap; can = M.canConfirm(sel, st); }
    else if (round && !st.over && st.nx === me) { label = "Deal hole " + (st.hole + 1); cap = live.why || "One moment…"; }
    else if (round) { label = st.over ? "Game over" : "Next hole"; cap = live.why || (st.over ? "See the standings on the TV" : nameOf(st, st.nx) + " deals next"); }
    if (go) { var gh = "<b>" + C.pipText(esc(label)) + "</b><small>" + C.pipText(esc(cap)) + "</small>"; if (go._h !== gh) { go._h = gh; go.innerHTML = gh; } go.disabled = !can; }
    var secs = asking ? M.seconds(sel, st) : [];
    if (sec) {
      sec.hidden = !secs.length; $("gfCancel").hidden = secs.indexOf("cancel") < 0;
      var d1 = $("gfDiscard"), d2 = $("gfFlip"), armD = sel.armed === "discard", armF = sel.armed === "flip:" + sel.cell && sel.cell >= 0;
      d1.hidden = secs.indexOf("discard") < 0; d2.hidden = secs.indexOf("flip") < 0;
      if (!d1.hidden) { d1.classList.toggle("is-armed", armD); var h1 = (armD ? "Tap again" : "Discard") + "<small>" + (armD ? "to discard it" : st.dc >= 0 ? "the " + C.name(st.dc) : "") + "</small>"; if (d1._h !== h1) { d1._h = h1; d1.innerHTML = h1; } }
      if (!d2.hidden) { d2.classList.toggle("is-armed", armF); var h2 = (armF ? "Tap again" : "Discard, turn up this card") + "<small>" + (armF ? "to confirm" : cellWords(sel.cell, st.cols)) + "</small>"; if (d2._h !== h2) { d2._h = h2; d2.innerHTML = h2; } }
    }
  }
  /* sizes: the grid is as big as the width allows (never below 44 px), the others fold away before the big button leaves the screen */
  var autoStep = null;
  function fit() {
    var root = $("gfRoot"), go = $("gfGo"), st = hooks.last; if (!root || !go || !st || !root.offsetParent) return;
    root.classList.toggle("is-peek", st.ph === "peek");   // while everybody turns cards up the stock and the pile are not in use: on a short phone the strip makes room
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, cols = st.cols, rows = st.rows, gap = .35 * rem, W = root.clientWidth - 4;
    var big = Math.max(44, Math.min(5.4 * rem, Math.floor((W - (cols - 1) * gap) / cols))), mine = $("gfMine"), cl = $("gfCols"), lv;
    function setCw(v) { mine.style.setProperty("--cwg", v.toFixed(1) + "px"); mine.style.setProperty("--gg", gap.toFixed(1) + "px"); if (cl) { cl.style.setProperty("--cwg", v.toFixed(1) + "px"); cl.style.setProperty("--gg", gap.toFixed(1) + "px"); } }
    function over() { return go.getBoundingClientRect().bottom + (window.pageYOffset || 0) + 10 - window.innerHeight; }
    var oth = $("gfOth"); root.style.removeProperty("--cwo");
    for (lv = 0; lv < 5; lv++) {   // the grid shrinks first (never below 44 px), then the extras fold away
      root.classList.remove("is-tight", "is-tighter", "is-tightest", "is-bare"); if (lv >= 1) root.classList.add("is-tight"); if (lv >= 2) root.classList.add("is-tighter"); if (lv >= 3) root.classList.add("is-tightest"); if (lv >= 4) root.classList.add("is-bare");
      setCw(big);
      var o = over(); if (o <= 0) break;
      setCw(Math.max(44, Math.floor(big - o / (rows * 1.42))));
      if (over() <= 0) break;
    }
    // room to spare: the other players' little grids grow (up to 2.6rem; they were 1.7rem) while the big button stays on the screen and the strip does not scroll
    var wide = function () { return oth && !oth.hidden && oth.scrollWidth > oth.clientWidth + 1; };
    if (lv === 0 && oth && !oth.hidden && over() < 0 && !wide()) {
      for (var cwo = Math.floor(2.6 * rem); cwo > Math.floor(1.7 * rem); cwo -= 2) { root.style.setProperty("--cwo", cwo + "px"); if (over() <= 0 && !wide()) break; }
      if (over() > 0 || wide()) root.style.removeProperty("--cwo");
    }
    // everything is folded and the grid is at its smallest, and the big button is still below the screen (the host's own "You go first" bar is up for 6 s on the first turn of a hole): scroll it into view, once per step, so a scrolled-up reader is not fought
    var left = over(); if (left > 0 && st.step !== autoStep) { autoStep = st.step; try { window.scrollBy(0, Math.ceil(left)); } catch (e) { } }
  }
  function bind(api) {
    var m = api.main; if (!m || m.__gfBound) return; m.__gfBound = true;
    var turned = function () { fit(); };
    window.addEventListener("resize", turned); window.addEventListener("orientationchange", turned);
    try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(fit); if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", fit); } } catch (e) { }   // a late web font changes the line heights: fit again
    if (!fitT) fitT = setInterval(fit, 900);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b = t.closest("#gfMine .gfph-cell"); if (b) { if (!b.disabled) tap({ cell: +b.getAttribute("data-i") }); return; }
      if (t.closest("#gfStock")) { tap({ pile: "stock" }); return; }
      if (t.closest("#gfDisc")) { tap({ pile: "discard" }); return; }
      if (t.closest("#gfGo")) { confirm(); return; }
      var sb = t.closest(".gfph-sb"); if (sb) { second(sb.getAttribute("data-id")); return; }
    });
  }
  hooks.tap = function (tg) { return tap(tg); };
  hooks.confirm = function () { return confirm(); };
  hooks.second = function (id) { return second(id); };
  hooks.state = function () { return { asking: live.asking, sel: sel, step: hooks.last && hooks.last.step, sent: sentStep, mode: hooks.last ? M.modeOf(hooks.last) : "" }; };

  PG.definePhone(ID, {
    show: function (st, ask, api) {
      css(); C.injectCSS(); curApi = api; bind(api);
      if (!st || st.me == null || !st.g) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null, needMe = (st.need || []).indexOf(me) >= 0;
      var asking = !st.afk && !st.over && !st.deal && needMe && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking;
      live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.deal ? "The TV is dealing" : needMe ? (sentStep === st.step ? "Sent" : "One moment…") : "Wait for your turn";
      if (sel.step !== st.step) { sel = M.fresh(st.step); clearTimeout(armT); armT = 0; }
      var root = $("gfRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = $("gfRoot"); hsig = ""; osig = ""; }
      var mine = (st.pl[me] || {}).h || "#888"; root.style.setProperty("--mine", mine);
      var mode = M.modeOf(st), w = M.words(sel, st), title, sub, round = st.ph === "between" || st.over, cur = st.cur;
      if (st.over) { var iw = has(st.wins, me); title = iw ? (st.wins.length > 1 ? "You tie for the win!" : "You win the game!") : (st.wins.length > 1 ? "A tie at the top" : nameOf(st, st.win) + " wins the game"); sub = "Final totals below. The lowest total wins."; }
      else if (st.deal) { title = "Dealing…"; sub = "Watch the TV: your cards come after the deal."; }
      else if (st.ph === "between") {
        var rd = st.rd, nx = st.nx; title = "Hole " + (rd ? rd.h : st.hole) + " is over";
        sub = rd ? (has(rd.win, me) ? "You scored the least: " + num(rd.sc[me]) + "." : "You scored " + num(rd.sc[me]) + (rd.sc[me] !== rd.raw[me] ? " (" + num(rd.raw[me]) + " counted as " + num(rd.sc[me]) + ")" : "") + ".") : "";
        if (asking) { title = "Your deal"; sub = "Press Deal when everyone is ready."; } else if (nx === me) sub += " You deal next."; else sub += " " + nameOf(st, nx) + " deals next.";
      }
      else if (st.ph === "peek") {
        var k = (st.pk || [])[me] || 0;
        if (asking) { title = w.title; sub = w.sub; }
        else if (k > 0) { title = "Turn up " + plural(k, "card"); sub = needMe && sentStep === st.step ? "Sent. Watch the TV." : "One moment…"; }
        else { var rest = []; st.pk.forEach(function (c, i) { if (c > 0) rest.push(nameOf(st, i) + ": " + c + " more"); }); title = "Waiting for the others"; sub = rest.length ? rest.slice(0, 3).join(" · ") + (rest.length > 3 ? " · …" : "") : "The hole is about to start."; }
      }
      else if (asking) { title = w.title; sub = w.sub; }
      else if (needMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch it on the TV." : st.busy ? "The cards are still moving." : "One moment…"; }
      else { title = nameOf(st, cur) + "'s turn"; var pc = st.pl[cur]; sub = pc && pc.c ? "The computer is playing." : pc && pc.a ? "Away: the computer plays." : st.placing ? "They are choosing where the card goes." : "Watch the TV."; }
      var who = $("gfWho"); if (who) who.classList.toggle("is-turn", asking);
      setText("gfTitle", title); setText("gfSub", sub);
      setText("gfPts", num(st.tot[me])); setText("gfPtsL", "hole " + Math.min(st.hole, st.holes) + " of " + st.holes);
      setHTML("gfAfk", st.afk ? api.afkHTML("gfTake") : "");
      var tk = $("gfTake"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      paint(st); paintOthers(st); paintScore(st);
      setText("gfFoot", st.ver + " · " + st.holes + (st.holes === 1 ? " hole" : " holes") + " · lowest total wins");
      fit();
    },
    reset: function () { sel = M.fresh(""); sentStep = ""; live = { asking: false, why: "" }; hsig = ""; osig = ""; clearTimeout(armT); armT = 0; }
  });
})(window);
