/* TRASH in Party Mode: the phone side (firestick/games/README.md section 18; the TV side is games/trash.js, which holds the engine and the rules).
   EVERY CARD EXCEPT A FACE-DOWN CARD IS PUBLIC, and a face-down card is a card back for everybody, even its owner. So nothing private is on this screen: your layout shows
   backs for the slots that are face down, exactly like the TV does, and the card you have drawn is face up on the TV and on every phone the moment you draw it. The view
   comes from the engine's own per-seat snapshot (E.snapshot(G, seat)), pushed by the TV after every move has finished animating, so what is here is what is on the TV.
   ONE TAP DRAWS. Tap the stock or the discard pile and the draw is played at once (the discard pile says what its top card would do for you: "fits slot 7", "wild", "no slot").
   The rest of a turn is played FOR you by the TV after a short pause, because it has only one legal move: a number card goes to its own slot (turning up what is there),
   a card that does not fit goes on the discard pile, a wild card with ONE face-down slot left goes there. This screen only says it in words ("The 7 goes to slot 7").
   The one real choice is a WILD card with two or more face-down slots: tap a face-down slot (it lifts), then the big button "Put the Jack in slot 6" plays it; tap another
   slot to change the pick; Cancel clears it. The big button sits in a fixed place and never moves under a thumb. The other face-down slots are dashed, the rest is dimmed.
   Between rounds the next first player presses Deal here (or OK on the TV); a computer deals itself after a beat.
   Getting back in: a phone that reloads or comes back gets the TV's last view of the table and the open question again; a slot that was picked but not sent is forgotten
   (nothing was played): pick again. If the phone was away the computer played for it: "Take over" gives the seat back.
   TrashPhone (window.TrashPhone, module.exports) is the pure input state machine (no DOM) the node test drives against the engine: modeOf, fresh, cancel, tap, canConfirm,
   confirm, words, reach, run, slotsFor, fitsWords. Test hooks: window.__trph. Text >= 12 px, targets >= 44 px, usable on 360 x 640. */
(function (g) {
  "use strict";
  var SN = ["Spades", "Hearts", "Diamonds", "Clubs"], GL = "♠♥♦♣";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function rankOf(id) { var b = (+id) % 54; return b >= 52 ? 0 : 2 + b % 13; }
  function suitOf(id) { var b = (+id) % 54; return b >= 52 ? 4 : Math.floor(b / 13); }
  function pipOf(id) { var b = (+id) % 54; if (b >= 52) return 0; var r = 2 + b % 13; return r === 14 ? 1 : (r <= 10 ? r : 0); }
  function rankLabel(r) { return r === 0 ? "Jo" : r === 14 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r); }
  function lab(id) { return suitOf(id) > 3 ? "Joker" : rankLabel(rankOf(id)) + GL.charAt(suitOf(id)); }      // 7 + a suit glyph (pipText turns it into the pip)
  function rankWord(id) { var r = rankOf(id); return r === 0 ? "Joker" : ({ 14: "Ace", 13: "King", 12: "Queen", 11: "Jack" })[r] || String(r); }
  function cardWords(id) { return suitOf(id) > 3 ? "Joker" : rankWord(id) + " of " + SN[suitOf(id)]; }
  function slotWords(i) { return "slot " + (i + 1) + (i === 0 ? " (Ace)" : ""); }
  function slotLabel(i) { return i === 0 ? "A" : String(i + 1); }
  function has(a, x) { return !!a && a.indexOf(x) >= 0; }
  function isWild(st, id) { var b = (+id) % 54; if (b >= 52) return !!st.wj; return has(st.wr, rankOf(id)); }
  function downCount(st, s) { var k = 0; ((st.g || [])[s] || []).forEach(function (x) { if (x < 0) k++; }); return k; }

  /* ================= the pure input state machine ================= */
  var M = {};
  /* "deal": the Deal button; "draw": tap a pile; "choose": a wild card with two or more face-down slots; "forced": one legal move, the TV plays it; "": nothing for this seat */
  M.modeOf = function (st) {
    var lg = (st && st.lg) || {};
    if (lg.dl) return "deal";
    if ((lg.dr || []).length) return "draw";
    if ((lg.pl || []).length >= 2) return "choose";
    if ((lg.pl || []).length === 1 || lg.di) return "forced";
    return "";
  };
  M.fresh = function (step) { return { step: step || "", slot: -1 }; };
  M.cancel = function (sel) { return { step: sel.step, slot: -1 }; };
  /* a tap on a target: {slot: i} (one of your slots) or {pile: "stock" | "discard"}. Returns {sel, move, changed}: a tap on a pile draws at once (move), a tap on a slot selects it. */
  M.tap = function (sel, st, tg) {
    var lg = (st && st.lg) || {}, mode = M.modeOf(st), none = { sel: sel, move: null, changed: false };
    if (tg && tg.pile) {
      if (mode !== "draw" || !has(lg.dr, tg.pile)) return none;
      return { sel: M.fresh(sel.step), move: { t: "draw", from: tg.pile }, changed: true };
    }
    if (tg && typeof tg.slot === "number") {
      if (mode !== "choose" || !has(lg.pl, tg.slot)) return none;
      return { sel: { step: sel.step, slot: sel.slot === tg.slot ? -1 : tg.slot }, move: null, changed: true };
    }
    return none;
  };
  M.canConfirm = function (sel, st) {
    var m = M.modeOf(st), lg = (st && st.lg) || {};
    if (m === "deal") return true;
    if (m === "choose") return sel.slot >= 0 && has(lg.pl, sel.slot);
    return false;
  };
  M.confirm = function (sel, st) {
    if (!M.canConfirm(sel, st)) return null;
    return M.modeOf(st) === "deal" ? { t: "deal" } : { t: "place", slot: sel.slot };
  };
  M.seconds = function (sel, st) { return M.modeOf(st) === "choose" && sel.slot >= 0 ? ["cancel"] : []; };
  /* the slots of seat `seat`'s layout a card may go on (the engine's placeSlots, from the view): [] = it cannot be placed */
  M.slotsFor = function (st, card, seat) {
    var a = (st.g || [])[seat] || [], L = [], i, p;
    if (card < 0) return L;
    if (isWild(st, card)) { for (i = 0; i < a.length; i++) if (a[i] < 0) L.push(i); return L; }
    p = pipOf(card);
    if (p >= 1 && p <= a.length) { i = p - 1; if (a[i] < 0 || isWild(st, a[i])) L.push(i); }
    return L;
  };
  /* what a card would do for this seat: {short, long} ("fits slot 7" / "wild" / "no slot") */
  M.fitsWords = function (st, card, seat) {
    if (card < 0) return { short: "empty", long: "The discard pile is empty.", mid: "The pile is empty" };
    var L = M.slotsFor(st, card, seat), a = (st.g || [])[seat] || [], nm = rankWord(card);
    if (isWild(st, card)) {
      if (L.length > 1) return { short: "wild: " + L.length + " slots", long: "The " + nm + " is wild: you pick one of your " + L.length + " face-down slots.", mid: "The " + nm + " is wild: pick one of " + L.length };
      if (L.length === 1) return { short: "wild: slot " + (L[0] + 1), long: "The " + nm + " is wild: it goes to " + slotWords(L[0]) + ", your last face-down slot.", mid: "The " + nm + " is wild: it goes to slot " + (L[0] + 1) };
      return { short: "wild: no slot", long: "The " + nm + " is wild but you have no face-down slot left: it would go on the pile.", mid: "The " + nm + " is wild: no slot left" };
    }
    if (L.length) return { short: "fits slot " + (L[0] + 1), long: "The " + nm + " goes to " + slotWords(L[0]) + (a[L[0]] < 0 ? ", turning up the card there." : ", replacing your wild card."), mid: "The " + nm + " goes to slot " + (L[0] + 1) };
    return { short: "no slot", long: "The " + nm + " has no slot for you (" + (pipOf(card) && a[pipOf(card) - 1] >= 0 ? "slot " + pipOf(card) + " is already done" : "no slot for it") + "): it would go back on the pile.", mid: "The " + nm + " has no slot for you" };
  };
  /* the words: the big button's label and caption, the title and sub of the head, the box above the layout */
  M.words = function (sel, st) {
    var me = st.me, mode = M.modeOf(st), w = { mode: mode, label: "", cap: "", title: "", sub: "", ev: "", evSub: "" }, held = st.held, hw = held >= 0 ? rankWord(held) : "card";
    if (mode === "deal") { w.label = "Deal round " + (st.round + 1); w.cap = "Press when everyone is ready"; w.title = "Your deal"; w.sub = "You play first in round " + (st.round + 1) + "."; return w; }
    if (mode === "draw") {
      var lg = st.lg, fw = M.fitsWords(st, st.top, me);
      w.title = "Your turn: draw"; w.sub = "Tap the stock or the discard pile.";
      w.label = "Draw"; w.cap = "Tap the stock or the discard pile";
      w.ev = "Draw a card"; w.evSub = has(lg.dr, "discard") ? "Discard: " + fw.mid : "Stock: a card nobody has seen.";
      return w;
    }
    if (mode === "choose") {
      w.title = "Choose a slot"; w.sub = "Tap a face-down slot, then press the button.";
      if (sel.slot >= 0) {
        var last = downCount(st, me) === 1;
        w.label = "Put the " + hw + " in slot " + (sel.slot + 1); w.cap = "Turns up the card in " + slotWords(sel.slot);
        w.ev = w.label; w.evSub = "Turns up slot " + (sel.slot + 1) + (last ? ", your last face-down card" : ", then you play that card");
      } else { w.label = "Put the " + hw + " in a slot"; w.cap = "Pick a face-down slot first"; w.ev = "The " + hw + " is wild"; w.evSub = "It can go on any of your " + downCount(st, me) + " face-down slots."; }
      return w;
    }
    if (mode === "forced") {
      var pl = st.lg.pl || [];
      if (st.lg.di) { w.title = "The " + hw + " does not fit"; w.sub = "The TV puts it on the discard pile."; w.ev = w.title; w.evSub = "No slot takes it: it goes on the pile"; }
      else if (isWild(st, held)) { w.title = "The " + hw + " is wild"; w.sub = "It goes to " + slotWords(pl[0]) + ", your last face-down slot."; w.ev = "The " + hw + " goes to slot " + (pl[0] + 1); w.evSub = "Your last face-down slot."; }
      else { w.title = hw + " to slot " + (pl[0] + 1); w.sub = "The TV puts it there for you."; w.ev = w.title; w.evSub = (st.g[me][pl[0]] < 0 ? "You turn up the card there" : "It replaces your wild card"); }
      return w;
    }
    return w;
  };
  /* the taps that produce a given move from this view (for the test: every legal move the phone can make must be reachable). Returns a list of {tap}|{confirm}|null; a forced move is the TV's, not reachable here */
  M.reach = function (st, mv) {
    if (!mv) return null;
    var mode = M.modeOf(st);
    if (mv.t === "deal") return mode === "deal" ? [{ confirm: 1 }] : null;
    if (mv.t === "draw") return mode === "draw" ? [{ tap: { pile: mv.from } }] : null;
    if (mv.t === "place") return mode === "choose" ? [{ tap: { slot: mv.slot } }, { confirm: 1 }] : null;
    return null;
  };
  /* run a list of taps on a fresh selection: the move that comes out (or null) */
  M.run = function (st, steps) {
    var sel = M.fresh(st.step), out = null;
    (steps || []).forEach(function (s) {
      if (out) return;
      if (s.tap) { var r = M.tap(sel, st, s.tap); sel = r.sel; if (r.move) out = r.move; }
      else if (s.confirm) out = M.confirm(sel, st);
    });
    return out;
  };
  /* the end of a round, in words (the same sentence the TV says) */
  M.roundWords = function (st) {
    var rd = st.rd; if (!rd) return { t: "", s: "" };
    var nm = function (i) { return (st.pl[i] || {}).n || "Someone"; }, w = rd.win || [], who = w.map(nm).join(w.length > 2 ? ", " : " and ");
    if (!w.length) return { t: "Nobody finished a layout", s: rd.w === "stock" ? "The stock ran out." : "The round was stopped." };
    var t = who + (w.length > 1 ? " win the round" : " wins the round"), s;
    if (st.shr === "losers") s = "Everyone else plays the next with one card fewer.";
    else s = (w.length > 1 ? "They play" : "Plays") + " the next with " + plural(rd.nsz[w[0]], "card") + ".";
    return { t: t, s: s };
  };
  M.rankOf = rankOf; M.suitOf = suitOf; M.lab = lab; M.cardWords = cardWords; M.rankWord = rankWord; M.slotWords = slotWords; M.slotLabel = slotLabel; M.plural = plural; M.isWild = isWild; M.pipOf = pipOf; M.downCount = downCount;
  g.TrashPhone = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;

  var PG = g.PartyGames, C = g.Golf && g.Golf.Cards;
  if (!PG || !C || typeof document === "undefined") return;
  var ID = "trash", curApi = null, sentStep = "", sel = M.fresh(""), fitT = 0, hsig = "";
  var hooks = g.__trph = { shows: 0, last: null, sent: [] };
  var live = { asking: false, why: "" };
  function css() {
    if (document.getElementById("trph-css")) return;
    var st = document.createElement("style"); st.id = "trph-css";
    st.textContent = [
      ":root{--tr-gold:#f0d48a}",
      ".trph .c8-em,.trph .gfc-em{display:none}",   /* the golf flag on the shared card back is not Trash's */
      ".trph{width:100%;max-width:26rem;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:.45rem;text-align:center;touch-action:manipulation}",
      ".trph-who{display:flex;align-items:center;gap:.6rem;margin:0;text-align:left;height:3.3rem}",   /* fixed heights: nothing above the big button may change its place */
      ".trph-me{flex:none;position:relative;width:2.4rem;height:2.4rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".trph-who.is-turn .trph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".trph-who > div:nth-child(2){flex:1;min-width:0}",
      ".trph-who h1{margin:0;padding:.05em 0;font:400 var(--fs-xl)/1.2 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".trph-who p{margin:.1rem 0 0;font:var(--fw-body) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".trph-cnt{flex:none;display:grid;gap:.1rem;padding:.25rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4.4rem}",
      ".trph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".trph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--text-2);white-space:nowrap}",
      /* the table: the stock, the card in hand, the discard pile (two of them are buttons) */
      ".trph-tbl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;align-items:end;justify-items:center;padding:.4rem .5rem .35rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 50% 40%,#1f7a4d 0%,#0f5132 60%,#06261a 100%);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.45),0 .4rem .9rem rgba(0,0,0,.4)}",
      ".trph-tbl[hidden]{display:none}",
      ".trph-sl{position:relative;display:grid;justify-items:center;gap:.1rem;min-width:4.4rem;min-height:2.75rem;padding:.2rem .3rem .15rem;margin:0;border:0;border-radius:var(--r-md);background:transparent;color:#f6e9cf;font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;cursor:pointer;-webkit-tap-highlight-color:transparent}",
      ".trph-sl:disabled{cursor:default}",
      ".trph-cd{position:relative;width:var(--cwt,3.3rem);height:calc(var(--cwt,3.3rem) * 1.42);--cw:var(--cwt,3.3rem)}",
      ".trph-sl.is-ok .trph-cd{outline:3px dashed rgba(240,212,138,.85);outline-offset:3px;border-radius:.4rem}",
      ".trph-sl:focus-visible{outline:none}.trph-sl:focus-visible .trph-cd{outline:3px solid var(--focus,#9ec5ff);outline-offset:3px}",
      ".trph-sl .trph-n{position:absolute;left:50%;top:calc(var(--cwt,3.3rem) * .71 + .3rem);transform:translate(-50%,-50%);min-width:1.7rem;padding:.05rem .4rem;border-radius:var(--r-pill);background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px #f0d48a;font:400 var(--fs-lg)/1.15 var(--font-display);color:#f0d48a;font-variant-numeric:tabular-nums;text-transform:none;letter-spacing:0}",
      ".trph-cd.is-empty{border:2px dashed rgba(231,202,144,.35);border-radius:.4rem;box-sizing:border-box}",
      ".trph-cp{display:block;max-width:100%;min-height:1.1em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:0;text-transform:none;color:#f6e9cf}",
      ".trph-hand{display:grid;justify-items:center;gap:.1rem;min-width:4.4rem;color:#f6e9cf}",
      ".trph-hand .trph-cd{width:var(--cwh,4rem);height:calc(var(--cwh,4rem) * 1.42);--cw:var(--cwh,4rem)}",
      ".trph-hand .trph-cd.is-new{box-shadow:0 0 0 3px #f0d48a,0 0 .8rem .1rem rgba(255,230,150,.85);border-radius:.4rem}",
      ".trph-lb{font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;color:#f6e9cf}",
      ".trph-chips{display:flex;flex-wrap:wrap;gap:.3rem;justify-content:center;min-height:0}",
      ".trph-chips:empty{display:none}",
      ".trph-chip{display:inline-flex;align-items:center;gap:.3rem;padding:.1rem .6rem;border-radius:var(--r-pill);background:rgba(3,14,9,.82);box-shadow:inset 0 0 0 1px var(--line-2);font:var(--fw-ui) var(--fs-micro)/1.35 var(--font-ui);color:#f6e9cf;white-space:nowrap}",
      ".trph-chip.is-bad{box-shadow:inset 0 0 0 1.5px #ffd166;color:#ffe3a1;font-weight:700}",
      /* the box above the layout: the last move, or what the pick does */
      ".trph-ev{position:relative;display:grid;height:4rem;overflow:hidden;margin:0;padding:.3rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".trph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".trph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".trph-ev span:empty{display:none}",
      ".trph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".trph-ev.is-bad{box-shadow:inset 0 0 0 2px #ff8a78}",
      ".trph-ev.is-pick{box-shadow:inset 0 0 0 2px var(--accent-bright,#b6b2d3)}",
      ".trph-ev .gfc-ipip{width:1.1em;height:1.1em;vertical-align:-.12em}",
      /* your layout: every slot is a button; the rank of the slot is written under it (A, 2 ... 10) */
      ".trph-mine{display:grid;justify-content:center;gap:var(--gg,.35rem);padding:.2rem 0;grid-template-columns:repeat(var(--cols,5),var(--cwg,4.2rem))}",
      ".trph-mine.is-out .trph-cell > .gfc,.trph-mine.is-out .trph-cell > .gfc-back{box-shadow:0 0 0 2px #ffd166,0 2px 5px #0009}",
      ".trph-cell{position:relative;display:block;width:var(--cwg,4.2rem);height:calc(var(--cwg,4.2rem) * 1.42 + 1.1rem);min-width:44px;min-height:44px;padding:0;margin:0;border:0;border-radius:calc(var(--cwg,4.2rem) * .115);background:transparent;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .12s ease-out;--cw:var(--cwg,4.2rem)}",
      ".trph-cell > .gfc,.trph-cell > .gfc-back{position:absolute;left:0;top:0}",
      ".trph-cell:disabled{cursor:default}",
      ".trph-cell.is-dim{opacity:.55}",
      ".trph-cell.is-ok > .gfc-back{outline:2px dashed rgba(240,212,138,.9);outline-offset:2px}",
      ".trph-cell.is-sel{transform:translateY(-.3rem)}",
      ".trph-cell.is-sel > .gfc,.trph-cell.is-sel > .gfc-back{box-shadow:0 0 0 3px #f0d48a,0 0 .8rem .1rem rgba(255,230,150,.85),0 3px 8px #000a}",
      ".trph-cell:focus-visible{outline:none}.trph-cell:focus-visible > *{box-shadow:var(--focus-ring)}",
      ".trph-sn{position:absolute;left:0;right:0;bottom:0;height:1.05rem;font:var(--fw-ui-strong) var(--fs-micro)/1.05rem var(--font-ui);font-style:normal;color:var(--gold-100);text-align:center;white-space:nowrap}",
      ".trph-sn.is-up{color:rgba(246,233,207,.6)}",
      /* a WILD card: a gold ring, a gold ribbon with the word WILD, a star (words and shapes, never colour alone) */
      ".trph-wc > .gfc,.trph-cd.trph-wc > .gfc{box-shadow:0 0 0 2px #f0d48a,0 0 .6rem rgba(255,230,150,.8),0 2px 5px #0009}",
      ".trph-w{position:absolute;left:0;right:0;top:calc(var(--cw) * .5);height:calc(max(var(--fs-micro),var(--cw) * .27) * 1.22);display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#ffeaa8,#e2aa38);box-shadow:0 0 0 1px #8a6a1f;color:#2d1d03;font:800 max(var(--fs-micro),calc(var(--cw) * .27))/1 var(--font-ui);pointer-events:none}",
      ".trph-star{position:absolute;right:calc(var(--cw) * .06);top:calc(var(--cw) * .06);width:calc(var(--cw) * .3);height:calc(var(--cw) * .3);background:#e2aa38;box-shadow:0 0 0 1px #8a6a1f;clip-path:polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);pointer-events:none}",
      ".trph-og .trph-w{display:none}",
      /* the others: a name, the cards left and a small layout (it folds away on short phones) */
      ".trph-oth{display:flex;gap:.35rem;overflow-x:auto;overflow-y:hidden;padding:.1rem .1rem .25rem;scrollbar-width:thin;-webkit-overflow-scrolling:touch;justify-content:flex-start}",
      ".trph-oth[hidden]{display:none}",
      ".trph-o{flex:none;display:grid;gap:.2rem;justify-items:center;min-width:4.6rem;padding:.2rem .3rem .3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1)}",
      ".trph-o.is-turn{box-shadow:inset 0 0 0 2px var(--seat,#fff3d1)}",
      ".trph-o.is-out{box-shadow:inset 0 0 0 2px #ffd166}",
      ".trph-oh{display:flex;align-items:center;gap:.25rem;max-width:8rem}",
      ".trph-oh i{flex:none;display:grid;place-items:center;width:1.4rem;height:1.4rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".trph-oh span{min-width:0;max-width:4.4rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".trph-oh b{flex:none;font:700 var(--fs-sm)/1 var(--font-ui);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".trph-og{display:grid;gap:2px;grid-template-columns:repeat(var(--oc,5),var(--cwo,1.7rem))}",
      ".trph-og > *{--cw:var(--cwo,1.7rem)}",
      ".trph-og .gfc,.trph-og .gfc-back{box-shadow:0 1px 2px #0009;border-radius:.2rem}",
      ".trph-og .trph-wc{outline:2px solid #f0d48a;outline-offset:-1px}",
      ".trph-og .trph-wc .trph-star{width:.7rem;height:.7rem;right:1px;top:1px}",
      ".trph-os{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
      /* the buttons: Cancel (small) and the big one in a fixed place */
      ".trph-sec{display:flex;gap:.4rem;min-height:3rem}",
      ".trph-sec[hidden]{display:none}",
      ".trph-sb{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.05rem;min-height:3rem;padding:.2rem .4rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.15 var(--font-ui);cursor:pointer}",
      ".trph-sb[hidden]{display:none}",
      ".trph-sb:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".trph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;height:4.6rem;padding:.3rem .6rem;letter-spacing:.01em}",
      ".trph-go b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;font:var(--fw-ui-strong) var(--fs-lg)/1.1 var(--font-ui)}",
      ".trph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.95;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".trph-go[disabled]{opacity:1;color:var(--text-2);background:transparent;box-shadow:none;outline:2px dashed rgba(231,236,248,.32);outline-offset:-2px}",   /* not now: no fill, a dashed edge, its words still readable (it was faded to 45 %) */
      /* round over / game over */
      ".trph-score{display:grid;gap:.25rem;margin:0;padding:.45rem;list-style:none;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left}",
      ".trph-score[hidden]{display:none}",
      ".trph-score li{display:grid;grid-template-columns:1.5rem 1.6rem minmax(0,1fr) auto;align-items:center;gap:.4rem;min-height:2.2rem;padding:0 .4rem;border-radius:.5rem;background:var(--ink-3);font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".trph-score li.is-me{box-shadow:inset 0 0 0 2px #f0d48a}",
      ".trph-score li.is-win{background:rgba(240,212,138,.16)}",
      ".trph-score .k{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center}",
      ".trph-score i{display:grid;place-items:center;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".trph-score .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".trph-score .t{font:700 var(--fs-sm)/1.15 var(--font-ui);color:var(--gold-100);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".trph-score .t small{display:block;font:var(--fw-ui) var(--fs-micro)/1.1 var(--font-ui);color:var(--text-2)}",
      ".trph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      /* short phones: the extras fold away before the big button leaves the screen */
      ".trph.is-tight{--cwt:2.7rem}.trph.is-tighter{--cwt:2.4rem}.trph.is-tight .trph-who{height:2.7rem}.trph.is-tight .trph-who p{display:none}.trph.is-tight .trph-ev{height:3.3rem}.trph.is-tight .trph-foot{display:none}.trph.is-tight .trph-tbl{padding:.25rem .4rem}.trph.is-tight .trph-chip{padding:0 .5rem;line-height:1.2}",
      ".trph.is-tighter .trph-og,.trph.is-tighter .trph-os{display:none}.trph.is-tighter .trph-go{height:3.9rem}.trph.is-tighter .trph-ev{height:2.9rem}.trph.is-tightest{gap:.25rem}.trph.is-tightest .trph-who{height:2.4rem}.trph.is-tightest .trph-go{height:3.5rem}.trph.is-tightest .trph-ev{height:2.75rem}.trph.is-tightest .trph-sec,.trph.is-tightest .trph-sb{min-height:2.75rem}.trph.is-bare{--cwt:2.1rem}.trph.is-bare .trph-oth{display:none}.trph.is-bare .trph-go{height:3.2rem}.trph.is-bare .trph-who{height:2.2rem}.trph.is-afk .trph-ev,.trph.is-afk .trph-chips,.trph.is-afk .trph-foot{display:none}.trph.is-afk.is-micro .trph-tbl{display:none}.trph.is-micro .trph-chip:not(.is-bad){display:none}.trph.is-tight .trph-ev span{-webkit-line-clamp:1}.trph.is-micro .trph-ev{height:2.5rem}.trph.is-micro .trph-ev span{display:none}",
      ".trph.is-tight{--cwh:3.5rem}.trph.is-tighter{--cwh:3.1rem}.trph.is-tightest{--cwh:2.9rem}.trph.is-bare{--cwh:2.6rem}.trph.is-tight .trph-cp{display:none}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function setText(id, t) { var el = $(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = $(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function skeleton(api) {
    return '<div class="pgph trph" id="trpRoot"><div id="trpAfk"></div>' +
      '<div class="trph-who" id="trpWho"><span class="trph-me" id="trpDot" aria-hidden="true"></span><div><h1 id="trpTitle"></h1><p id="trpSub"></p></div><div class="trph-cnt"><b id="trpLeft">0</b><span id="trpLeftL">cards left</span></div></div>' +
      '<div class="trph-tbl" id="trpTbl"><button type="button" class="trph-sl" id="trpStock" aria-label="The stock"><span class="trph-cd" id="trpStockCd">' + C.backHTML() + '</span><b class="trph-n" id="trpStockN">0</b><span class="trph-lb">Stock</span><span class="trph-cp" id="trpStockCp">a hidden card</span></button>' +
      '<div class="trph-hand" id="trpHandBox"><span class="trph-cd" id="trpHandCd"></span><span class="trph-lb" id="trpHandL">In hand</span><span class="trph-cp" id="trpHandCp"></span></div>' +
      '<button type="button" class="trph-sl" id="trpDisc" aria-label="The discard pile"><span class="trph-cd" id="trpDiscCd"></span><span class="trph-lb">Discard</span><span class="trph-cp" id="trpDiscCp"></span></button></div>' +
      '<div class="trph-chips" id="trpChips"></div>' +
      '<div class="trph-ev" id="trpEv" role="status" aria-live="polite"><div><b id="trpEvT"></b><span id="trpEvS"></span></div></div>' +
      '<div class="trph-mine" id="trpMine" role="group" aria-label="Your layout"></div>' +
      '<div class="trph-oth" id="trpOth" role="list" aria-label="The other players"></div>' +
      '<ol class="trph-score" id="trpScore" hidden></ol>' +
      '<div class="trph-sec" id="trpSec" hidden><button type="button" class="trph-sb" id="trpCancel" data-id="cancel">Cancel</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat trph-go" data-seat="' + (api.seat() || 1) + '" id="trpGo" disabled><b>Wait</b><small>Wait for your turn</small></button>' +
      '<p class="trph-foot" id="trpFoot"></p></div>';
  }
  function sendMove(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; sel = M.fresh(st.step); paint(st); fit();
    return true;
  }
  function tap(tg) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var r = M.tap(sel, st, tg); if (!r.changed) return false;
    if (r.move) return sendMove(r.move, st);
    sel = r.sel; paint(st); keepVisible(); return true;
  }
  function confirm() {
    var st = hooks.last; if (!st || !live.asking) return false;
    var m = M.confirm(sel, st); return m ? sendMove(m, st) : false;
  }
  function cancel() { var st = hooks.last; if (!st || !live.asking) return false; sel = M.cancel(sel); paint(st); keepVisible(); return true; }
  function keepVisible() { fit(); var go = $("trpGo"); if (!go || !go.offsetParent) return; var r = go.getBoundingClientRect(), over = r.bottom + 8 - window.innerHeight; if (over > 0) { try { window.scrollBy(0, Math.ceil(over)); } catch (e) { } } }   // a pick shows the Cancel row and changes the button: re-fit at once so the big button never leaves the screen
  /* ---- drawing ---- */
  /* a card: its compact face (rank + suit), a WILD card also with the ribbon and the star; -1 = a card back (a face-down slot) */
  function cardHTML(id, cls, st, nowild) {
    if (id < 0) return C.backHTML({ cls: cls || "" });
    var h = C.compactHTML(id, { cls: cls || "" });
    if (st && !nowild && isWild(st, id)) h = h.replace(/<\/div>$/, '<span class="trph-w">WILD</span><i class="trph-star" aria-hidden="true"></i></div>');
    return h;
  }
  function paintMine(st) {
    var me = st.me, g0 = st.g[me] || [], lg = st.lg || {}, mode = M.modeOf(st), el = $("trpMine"), asking = live.asking;
    var sig = JSON.stringify([g0, st.cols, st.out === me ? 1 : 0, st.wr, st.wj]);
    el.style.setProperty("--cols", Math.min(st.cols, Math.max(1, g0.length)));
    if (sig !== hsig) {
      hsig = sig; var html = "";
      g0.forEach(function (id, i) { html += '<button type="button" class="trph-cell' + (id >= 0 && isWild(st, id) ? " trph-wc" : "") + '" data-i="' + i + '" disabled>' + cardHTML(id, "", st) + '<i class="trph-sn' + (id >= 0 ? " is-up" : "") + '" aria-hidden="true">' + slotLabel(i) + "</i></button>"; });
      el.innerHTML = html;
    }
    var cells = el.querySelectorAll(".trph-cell"), pk = mode === "choose" ? lg.pl : [], i;
    for (i = 0; i < cells.length; i++) {
      var b = cells[i], ok = asking && has(pk, i), on = ok && sel.slot === i, id = g0[i];
      b.disabled = !ok; b.classList.toggle("is-ok", ok); b.classList.toggle("is-sel", on);
      b.classList.toggle("is-dim", asking && !ok && mode === "choose");
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", slotWords(i) + ": " + (id >= 0 ? cardWords(id) + (isWild(st, id) ? ", a wild card" : ", done") : "face down") + (ok ? ", you can put the wild card here" : ""));
    }
    el.classList.toggle("is-out", st.out === me);
  }
  function paintTable(st) {
    var lg = st.lg || {}, mode = M.modeOf(st), asking = live.asking, tbl = $("trpTbl"), me = st.me;
    tbl.hidden = st.ph === "between" || !!st.over;
    setText("trpStockN", String(Math.max(0, st.sn)));
    var sk = $("trpStock"), ds = $("trpDisc");
    var okS = asking && mode === "draw" && has(lg.dr, "stock"), okD = asking && mode === "draw" && has(lg.dr, "discard");
    sk.disabled = !okS; sk.classList.toggle("is-ok", okS);
    sk.setAttribute("aria-label", "The stock, " + plural(Math.max(0, st.sn), "card") + (okS ? ", tap to draw from it" : ""));
    ds.disabled = !okD; ds.classList.toggle("is-ok", okD);
    var fw = M.fitsWords(st, st.top, me);
    ds.setAttribute("aria-label", "The discard pile" + (st.top >= 0 ? ", top card " + cardWords(st.top) + ", " + fw.long : ", empty") + (okD ? " Tap to take it." : ""));
    var dc = $("trpDiscCd"), dsig = "d" + st.top + ":" + (st.wr || []).join(",") + st.wj; if (dc._s !== dsig) { dc._s = dsig; dc.innerHTML = st.top >= 0 ? cardHTML(st.top, "", st) : ""; dc.classList.toggle("is-empty", st.top < 0); dc.classList.toggle("trph-wc", st.top >= 0 && isWild(st, st.top)); }
    setText("trpDiscCp", st.top >= 0 ? (st.take ? fw.short : "stock only") : "empty");
    setText("trpStockCp", st.sn > 0 ? "a hidden card" : "empty");
    var holder = st.placing ? st.cur : -1, hold = st.placing ? st.held : -1, hc = $("trpHandCd"), hs = "h" + hold + ":" + (st.wr || []).join(",") + st.wj;
    if (hc._s !== hs) { hc._s = hs; hc.innerHTML = hold >= 0 ? cardHTML(hold, "", st) : ""; hc.classList.toggle("is-empty", hold < 0); hc.classList.toggle("trph-wc", hold >= 0 && isWild(st, hold)); }
    hc.classList.toggle("is-new", hold >= 0);
    var hl = holder === st.me ? "In your hand" : holder >= 0 ? nameOf(st, holder) + " holds" : "In hand";
    setText("trpHandL", hl);
    setText("trpHandCp", hold >= 0 ? (st.fr === "discard" ? "from the pile" : "from the stock") : "");
    $("trpHandBox").setAttribute("aria-label", hold >= 0 ? hl + ": " + cardWords(hold) + (isWild(st, hold) ? ", wild" : "") : "Nothing in hand");
    var chips = "", out = st.out;
    if (out >= 0 && !st.over && st.ph !== "between") {
      var mt = (st.xl || [])[st.me] || 0;
      chips += '<span class="trph-chip is-bad">' + (out === st.me ? "You are OUT" : esc(nameOf(st, out)) + " is OUT") + (st.lt === "none" ? "" : out !== st.me && mt > 0 ? ": you have " + plural(mt, "turn") + " left" : st.left > 0 ? ": " + plural(st.left, "turn") + " left" : "") + "</span>";
    }
    chips += '<span class="trph-chip">Round ' + st.round + (st.rounds ? " of " + st.rounds : "") + "</span>";
    if (st.sz[me] < 10) chips += '<span class="trph-chip">Your layout: ' + plural(st.sz[me], "card") + "</span>";
    setHTML("trpChips", chips);
  }
  function miniHTML(st, i) {
    var p = st.pl[i], cs = st.g[i] || [], h = "";
    cs.forEach(function (id) { h += '<span class="' + (id >= 0 && isWild(st, id) ? "trph-wc" : "") + '" style="position:relative;display:block">' + cardHTML(id, "", st) + "</span>"; });
    var down = M.downCount(st, i), tx = st.out === i ? "OUT" : st.cur === i && !st.over && st.ph !== "between" ? "playing" : "";
    return '<div class="trph-o' + (st.cur === i && st.ph !== "between" && !st.over ? " is-turn" : "") + (st.out === i ? " is-out" : "") + '" role="listitem" style="--seat:' + esc(p.h) + '" aria-label="' + esc(p.n + ", " + plural(down, "card") + " left, " + plural(cs.length, "slot") + (tx ? ", " + tx : "")) + '"><div class="trph-oh"><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + "</i><span>" + esc(p.n) + "</span><b>" + down + '</b></div><div class="trph-og" style="--oc:' + Math.min(st.cols, Math.max(1, cs.length)) + '">' + h + '</div><span class="trph-os">' + esc(tx || (down + " left")) + "</span></div>";
  }
  function paintOthers(st) {
    var round = st.ph === "between" || st.over, el = $("trpOth"), h = "", i;
    if (round) { el.hidden = true; return; }
    el.hidden = false;
    for (i = 0; i < st.pl.length; i++) if (i !== st.me) h += miniHTML(st, i);
    setHTML("trpOth", h);
  }
  function paintScore(st) {
    var round = st.ph === "between" || st.over, sc = $("trpScore"), rows = "", me = st.me;
    if (round && sc) {
      var list;
      if (st.over && st.st) list = st.st.map(function (r) { return { s: r.s, p: r.p, z: r.z, w: r.w }; });
      else { list = st.pl.map(function (p, i) { return { s: i, z: st.sz[i], w: st.wins[i] }; }); list.sort(function (a, b) { return a.z - b.z || b.w - a.w || a.s - b.s; }); list.forEach(function (r, k) { r.p = k + 1; }); }
      list.forEach(function (r) {
        var p = st.pl[r.s], win = st.over ? has(st.winners, r.s) : !!(st.rd && has(st.rd.win, r.s));
        rows += '<li class="' + (r.s === me ? "is-me " : "") + (win ? "is-win" : "") + '" style="--seat:' + esc(p.h) + '"><span class="k">' + r.p + '</span><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + '</i><span class="n">' + esc(r.s === me ? p.n + " (you)" : p.n) + '</span><span class="t">' + plural(r.z, "card") + "<small>" + plural(r.w, "round") + " won</small></span></li>";
      });
    }
    if (sc) { sc.hidden = !round; setHTML("trpScore", rows); }
  }
  function paint(st) {
    var me = st.me, mode = M.modeOf(st), asking = live.asking, w = M.words(sel, st), round = st.ph === "between" || st.over;
    paintMine(st); paintTable(st);
    var ev = $("trpEv"), picked = asking && sel.slot >= 0 && w.ev;
    if (ev) {
      var evd = st.ev, t, s, kind = "";
      if (picked) { t = w.ev; s = w.evSub; kind = " is-pick"; }
      else if ((asking || mode === "forced") && w.ev) { t = w.ev; s = w.evSub; }
      else if (round && !st.over && st.rd) { var rw = M.roundWords(st); t = rw.t; s = rw.s; kind = st.rd.win.length ? " is-win" : ""; }
      else if (evd && evd.t) { t = evd.t; s = evd.s || ""; kind = evd.k === "win" ? " is-win" : evd.k === "bad" ? " is-bad" : ""; if (!s && st.say) s = nameOf(st, st.say.s) + ": " + st.say.t; }
      else { t = st.ver; s = st.say ? nameOf(st, st.say.s) + ": " + st.say.t : "Round " + st.round; }
      ev.className = "trph-ev" + kind; setHTML("trpEvT", C.pipText(esc(t))); setHTML("trpEvS", C.pipText(esc(s)));
    }
    var go = $("trpGo"), sec = $("trpSec"), label = "Wait", cap = live.why || "Wait for your turn", can = false;
    if (asking) { label = w.label; cap = w.cap; can = M.canConfirm(sel, st); }
    else if (mode === "forced" && !st.deal && (st.need || []).indexOf(me) >= 0) { label = "The TV plays it"; cap = "Nothing to choose: " + w.title; }
    else if (round && !st.over && st.nx === me) { label = "Deal round " + (st.round + 1); cap = live.why || "One moment…"; }
    else if (round) { label = st.over ? "Game over" : "Next round"; cap = live.why || (st.over ? "See the standings on the TV" : nameOf(st, st.nx) + " deals next"); }
    if (go) { var gh = "<b>" + C.pipText(esc(label)) + "</b><small>" + C.pipText(esc(cap)) + "</small>"; if (go._h !== gh) { go._h = gh; go.innerHTML = gh; } go.disabled = !can || mode === "draw"; }
    var secs = asking ? M.seconds(sel, st) : [];
    if (sec) { sec.hidden = !secs.length; $("trpCancel").hidden = secs.indexOf("cancel") < 0; }
  }
  /* sizes: the layout is as big as the width allows (never below 44 px), the others fold away before the big button leaves the screen */
  var autoStep = null;
  function fit() {
    var root = $("trpRoot"), go = $("trpGo"), st = hooks.last; if (!root || !go || !st || !root.offsetParent) return;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, cols = Math.min(st.cols, Math.max(1, (st.g[st.me] || []).length)), rows = Math.ceil(((st.g[st.me] || []).length || 1) / st.cols), gap = .35 * rem, W = root.clientWidth - 4;
    var big = Math.max(44, Math.min(5.2 * rem, Math.floor((W - (cols - 1) * gap) / cols))), mine = $("trpMine"), lv, lblH = 1.1 * rem;
    function setCw(v) { mine.style.setProperty("--cwg", v.toFixed(1) + "px"); mine.style.setProperty("--gg", gap.toFixed(1) + "px"); }
    function over() { return go.getBoundingClientRect().bottom + (window.pageYOffset || 0) + 10 - window.innerHeight; }
    var oth = $("trpOth"); root.style.removeProperty("--cwo");
    for (lv = 0; lv < 6; lv++) {   // the layout shrinks first (never below 44 px), then the extras fold away (the last step hides the round chip, never the OUT warning)
      root.classList.remove("is-tight", "is-tighter", "is-tightest", "is-bare", "is-micro"); if (lv >= 1) root.classList.add("is-tight"); if (lv >= 2) root.classList.add("is-tighter"); if (lv >= 3) root.classList.add("is-tightest"); if (lv >= 4) root.classList.add("is-bare"); if (lv >= 5) root.classList.add("is-micro");
      setCw(big);
      var o = over(); if (o <= 0) break;
      setCw(Math.max(44, Math.floor(big - o / (rows * 1.42))));
      if (over() <= 0) break;
    }
    // room to spare: the other players' little layouts grow (up to 2.6rem; they were 1.7rem) while the big button stays on the screen and the strip does not scroll
    var wide = function () { return oth && !oth.hidden && oth.scrollWidth > oth.clientWidth + 1; };
    if (lv === 0 && oth && !oth.hidden && over() < 0 && !wide()) {
      for (var cwo = Math.floor(2.6 * rem); cwo > Math.floor(1.7 * rem); cwo -= 2) { root.style.setProperty("--cwo", cwo + "px"); if (over() <= 0 && !wide()) break; }
      if (over() > 0 || wide()) root.style.removeProperty("--cwo");
    }
    var left = over(); if (left > 0 && st.step !== autoStep) { autoStep = st.step; try { window.scrollBy(0, Math.ceil(left)); } catch (e) { } }
  }
  function bind(api) {
    var m = api.main; if (!m || m.__trBound) return; m.__trBound = true;
    var turned = function () { fit(); };
    window.addEventListener("resize", turned); window.addEventListener("orientationchange", turned);
    try { if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(fit); if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", fit); } } catch (e) { }   // a late web font changes the line heights: fit again
    if (!fitT) fitT = setInterval(fit, 900);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b = t.closest("#trpMine .trph-cell"); if (b) { if (!b.disabled) tap({ slot: +b.getAttribute("data-i") }); return; }
      if (t.closest("#trpStock")) { tap({ pile: "stock" }); return; }
      if (t.closest("#trpDisc")) { tap({ pile: "discard" }); return; }
      if (t.closest("#trpGo")) { confirm(); return; }
      if (t.closest("#trpCancel")) { cancel(); return; }
    });
  }
  hooks.tap = function (tg) { return tap(tg); };
  hooks.confirm = function () { return confirm(); };
  hooks.cancel = function () { return cancel(); };
  hooks.state = function () { return { asking: live.asking, sel: sel, step: hooks.last && hooks.last.step, sent: sentStep, mode: hooks.last ? M.modeOf(hooks.last) : "" }; };

  PG.definePhone(ID, {
    show: function (st, ask, api) {
      css(); C.injectCSS(); curApi = api; bind(api);
      if (!st || st.me == null || !st.g) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null, needMe = (st.need || []).indexOf(me) >= 0, mode = M.modeOf(st);
      var asking = !st.afk && !st.over && !st.deal && needMe && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step && (mode === "draw" || mode === "choose" || mode === "deal");
      live.asking = asking;
      live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.deal ? "The TV is dealing" : needMe ? (sentStep === st.step ? "Sent" : "One moment…") : "Wait for your turn";
      if (sel.step !== st.step) sel = M.fresh(st.step);
      var root = $("trpRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = $("trpRoot"); hsig = ""; }
      var mine = (st.pl[me] || {}).h || "#888"; root.style.setProperty("--mine", mine);
      var w = M.words(sel, st), title, sub, round = st.ph === "between" || st.over, cur = st.cur;
      if (st.over) {
        var iw = has(st.winners, me); title = iw ? (st.winners.length > 1 ? "You tie for the win!" : "You win the game!") : (st.winners.length > 1 ? "A tie at the top" : nameOf(st, st.winner) + " wins the game");
        sub = "Final layouts below. The smallest layout wins.";
      }
      else if (st.deal) { title = "Dealing…"; sub = "Watch the TV: your cards come after the deal."; }
      else if (st.ph === "between") {
        var rw = M.roundWords(st); title = rw.t; sub = rw.s;
        if (asking) { title = "Your deal"; sub = "You play first in round " + (st.round + 1) + ". Press Deal when everyone is ready."; }
        else if (st.nx === me) sub += " You play first next.";
        else sub += " " + nameOf(st, st.nx) + " plays first next.";
      }
      else if (asking) { title = w.title; sub = w.sub; }
      else if (needMe) {
        if (mode === "forced") { title = w.title; sub = w.sub; }
        else { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch it on the TV." : st.busy ? "The cards are still moving." : "One moment…"; }
      }
      else { title = "Waiting for " + nameOf(st, cur); var pc = st.pl[cur]; sub = pc && pc.c ? "The computer is playing." : pc && pc.a ? "Away: the computer plays." : st.placing ? nameOf(st, cur) + " holds the " + lab(st.held) + "." : "Watch the TV."; }
      var who = $("trpWho"); if (who) who.classList.toggle("is-turn", asking || (needMe && !round && !st.deal));
      setText("trpTitle", title); setText("trpSub", sub);
      setText("trpLeft", String(M.downCount(st, me))); setText("trpLeftL", "cards left");
      setHTML("trpAfk", st.afk ? api.afkHTML("trpTake") : ""); if ($("trpRoot")) $("trpRoot").classList.toggle("is-afk", !!st.afk);
      var tk = $("trpTake"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      paint(st); paintOthers(st); paintScore(st);
      setText("trpFoot", st.ver + " · " + (st.rounds ? "up to " + plural(st.rounds, "round") : st.len === "six" ? "until a layout is down to six" : "until someone completes one card") + " · the smallest layout wins");
      fit();
      /* a long title ("Bob and Ann win the round", a long name) is shrunk a little to fit its one line, never below 13 px, instead of ending in "..."; it runs last and cannot break the paint above */
      try { var th = $("trpTitle"); if (th) { th.style.fontSize = ""; for (var tn = 0; tn < 10 && th.clientWidth > 0 && th.scrollWidth > th.clientWidth; tn++) { var tfs = parseFloat(g.getComputedStyle(th).fontSize) || 20; if (tfs <= 13) break; th.style.fontSize = Math.max(13, tfs - 1.5) + "px"; } } } catch (e) {}
    },
    reset: function () { sel = M.fresh(""); sentStep = ""; live = { asking: false, why: "" }; hsig = ""; }
  });
})(window);
