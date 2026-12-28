/* CRAZY 8s in Party Mode: the phone side (firestick/games/README.md; the TV side is games/crazy8s.js, which holds the engine and the rules).
   YOUR CARDS ARE ONLY HERE. The TV shows the discard pile, the stock and how many cards each player holds, never which; this screen shows YOUR hand and
   only counts for the others. The view comes from the engine's own per-seat snapshot (E.snapshot(G, seat)), pushed by the TV after every move has finished
   animating, so what is here is what is on the TV.
   SELECT, THEN CONFIRM. A card is picked by tapping it (the lit ones can be played, the others are dimmed): it lifts, and the box above the hand says what it
   does ("Maya misses a turn", "the suit becomes Hearts", "you go out"). An 8 asks for its suit right there, four big buttons (shape AND word, never colour
   alone), BEFORE anything is played. Only the one big Play button (a fixed place, it never moves under a thumb) plays the move. When nothing can be played the
   big button becomes Draw ("nothing to play: draw"); a voluntary Draw or Pass next to a playable card needs two taps. The hand is a row of cards sorted by
   suit and rank, each at least 44 px wide, that scrolls sideways when there are many. The dealer names the starter 8's suit here too, and the dealer of the
   next round presses Deal here (or OK on the TV). Text >= 12 px.
   Test hooks: window.__c8ph. */
(function () {
  "use strict";
  var PG = window.PartyGames, C = window.Crazy8s && window.Crazy8s.Cards; if (!PG || !C) return;
  var ID = "crazy8s", curApi = null, sentStep = "", sel = { step: "", c: -1, x: -1 }, armed = "", armT = 0, fitT = 0, hsig = "";
  var hooks = window.__c8ph = { shows: 0, last: null, sent: [], arms: 0 };
  var live = { asking: false, why: "" };
  var SN = ["Spades", "Hearts", "Diamonds", "Clubs"], LET = ["S", "H", "D", "C"];
  function css() {
    if (document.getElementById("c8ph-css")) return;
    var st = document.createElement("style"); st.id = "c8ph-css";
    st.textContent = [
      ".c8ph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.5rem;text-align:center;touch-action:manipulation}",
      ".c8ph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left;height:3.4rem}",   /* fixed heights: nothing above the big button may change its place */
      ".c8ph-me{flex:none;position:relative;width:2.5rem;height:2.5rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".c8ph-who.is-turn .c8ph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".c8ph-who > div:nth-child(2){flex:1;min-width:0}",
      ".c8ph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".c8ph-who p{margin:.1rem 0 0;font:var(--fw-body) var(--fs-sm)/1.25 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".c8ph-cnt{flex:none;display:grid;gap:.1rem;padding:.3rem .65rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4rem}",
      ".c8ph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".c8ph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--text-2);white-space:nowrap}",
      /* the table: the stock, the top of the discard pile, the suit in force */
      ".c8ph-tbl{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.75rem;padding:.45rem .75rem;border-radius:var(--r-lg);background:radial-gradient(120% 120% at 50% 40%,#1f7a4d 0%,#0f5132 60%,#06261a 100%);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.45),0 .4rem .9rem rgba(0,0,0,.4)}",
      ".c8ph-piles{display:flex;align-items:center;gap:.6rem}",
      ".c8ph-stock{position:relative;--cw:3.6rem}",
      ".c8ph-stock b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:1.7rem;padding:.05rem .4rem;border-radius:var(--r-pill);background:rgba(3,14,9,.9);box-shadow:0 0 0 1.5px #f0d48a;font:400 var(--fs-lg)/1.15 var(--font-display);color:#f0d48a;font-variant-numeric:tabular-nums}",
      ".c8ph-top{--cw:4.6rem}",
      ".c8ph-info{display:grid;gap:.35rem;justify-items:start;min-width:0}",
      ".c8ph-suit{display:inline-flex;align-items:center;gap:.4rem;max-width:100%;padding:.25rem .7rem;border-radius:var(--r-pill);background:rgba(3,14,9,.88);box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.5);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap}",
      ".c8ph-suit.is-named{box-shadow:inset 0 0 0 2.5px #f0d48a;color:#ffe6a8}",
      ".c8ph-suit .c8-ipip{width:1.25em;height:1.25em;margin:0}",
      ".c8ph-chips{display:flex;flex-wrap:wrap;gap:.3rem;justify-content:flex-start}",
      ".c8ph-chip{display:inline-flex;align-items:center;gap:.3rem;padding:.1rem .55rem;border-radius:var(--r-pill);background:rgba(3,14,9,.82);box-shadow:inset 0 0 0 1px var(--line-2);font:var(--fw-ui) var(--fs-micro)/1.35 var(--font-ui);color:#f6e9cf;white-space:nowrap}",
      ".c8ph-chip.is-bad{box-shadow:inset 0 0 0 1.5px #ff8a78;color:#ffd2c6}",
      ".c8ph-chip svg{width:1.1em;height:1.1em;flex:none}",
      ".c8ph-oth{display:flex;flex-wrap:wrap;gap:.3rem;justify-content:center}",
      ".c8ph-o{display:inline-flex;align-items:center;gap:.35rem;min-width:0;max-width:49%;padding:.15rem .6rem .15rem .2rem;border-radius:var(--r-pill);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
      ".c8ph-o i{flex:none;display:grid;place-items:center;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".c8ph-o span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".c8ph-o b{flex:none;font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".c8ph-o.is-turn{box-shadow:inset 0 0 0 2px var(--seat,#fff3d1)}",
      ".c8ph-o.is-last b{color:#ffd166}",
      /* the box above the hand: the last move, what a picked card does, or the four suit buttons */
      ".c8ph-ev{position:relative;display:grid;height:3.9rem;overflow:hidden;margin:0;padding:.3rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".c8ph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".c8ph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".c8ph-ev span:empty{display:none}",
      ".c8ph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".c8ph-ev.is-bad{box-shadow:inset 0 0 0 2px #ff8a78}",
      ".c8ph-ev.is-pick{box-shadow:inset 0 0 0 2px var(--accent-bright,#f2909f)}",
      ".c8ph-ev .c8-ipip{width:1.1em;height:1.1em}",
      ".c8ph-ev[data-mode=pick] > div:first-child{display:none}",
      ".c8ph-pick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.35rem;margin:-.1rem 0}",
      ".c8ph-pick[hidden]{display:none}",
      ".c8ph-sb{display:grid;justify-items:center;align-content:center;gap:.05rem;min-height:3.2rem;padding:.15rem 0;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-xs)/1.15 var(--font-ui);cursor:pointer;-webkit-tap-highlight-color:transparent}",
      ".c8ph-sb .c8-ipip{width:1.45rem;height:1.45rem;margin:0}",
      ".c8ph-sb small{font:var(--fw-ui) var(--fs-micro)/1 var(--font-ui);color:var(--text-2)}",
      ".c8ph-sb.is-on{background:var(--accent-paper,#7d2a3b);box-shadow:inset 0 0 0 3px #f0d48a;color:#fff}",
      ".c8ph-sb.is-on small{color:#ffe6a8}",
      ".c8ph-sb:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      /* the hand: a row of cards, sorted by suit and rank, sideways scroll when it is long */
      ".c8ph-hand{display:flex;align-items:flex-end;gap:.25rem;overflow-x:auto;overflow-y:hidden;height:calc(var(--cw,3.3rem) * 1.42 + 1.1rem);padding:.7rem .2rem .1rem;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:thin}",
      ".c8ph-hand.is-few{justify-content:center}",
      ".c8ph-hand.is-ov{gap:0}.c8ph-hand.is-ov > .c8ph-c + .c8ph-c{margin-left:var(--ov)}.c8ph-hand.is-ov > .c8ph-c.is-sel{z-index:2}.c8ph-hand.is-ov > .c8ph-c.is-dim{opacity:1;filter:brightness(.72) saturate(.5)}",
      ".c8ph-c{position:relative;flex:none;display:block;width:var(--cw);height:calc(var(--cw) * 1.42);padding:0;margin:0;border:0;border-radius:calc(var(--cw) * .115);background:transparent;color:inherit;font:inherit;cursor:pointer;scroll-snap-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .12s ease-out}",
      ".c8ph-c .c8f{box-shadow:inset 0 0 0 calc(var(--cw) * .035) var(--paper-50,#fbf6ea),inset 0 0 0 calc(var(--cw) * .035 + 1px) rgba(107,81,36,.4),0 2px 5px #0009}",
      ".c8ph-c:disabled{cursor:default}",
      ".c8ph-c.is-dim{opacity:.72;filter:saturate(.5)}",   /* set back, its figures still dark on a light card (42% was dark on dark) */
      ".c8ph-c.is-ok::after{content:'';position:absolute;left:18%;right:18%;bottom:-.3rem;height:.2rem;border-radius:.1rem;background:#f0d48a}",
      ".c8ph-c.is-sel{transform:translateY(-.6rem)}",
      ".c8ph-c.is-sel .c8f{box-shadow:0 0 0 3px #f0d48a,0 0 .8rem .1rem rgba(255,230,150,.85),0 3px 8px #000a}",
      ".c8ph-c.is-new::before{content:'new';position:absolute;z-index:2;left:50%;top:-.2rem;transform:translate(-50%,-100%);padding:0 .35rem;border-radius:var(--r-pill);background:#f0d48a;color:#241a05;font:700 var(--fs-micro)/1.3 var(--font-ui)}",
      ".c8ph-c:focus-visible{outline:none}.c8ph-c:focus-visible .c8f{box-shadow:var(--focus-ring)}",
      ".c8ph-none{margin:0;padding:.9rem .5rem;font:var(--fw-ui) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
      /* the buttons: the small one (Draw / Pass) and the big one (Play / Draw / Deal) in a fixed place */
      ".c8ph-ctl{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);gap:.4rem;align-items:stretch}",
      ".c8ph-ctl.is-solo{grid-template-columns:1fr}",
      ".c8ph-sec{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1rem;min-height:4.4rem;padding:.4rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);cursor:pointer}",
      ".c8ph-sec[hidden]{display:none}",
      ".c8ph-sec small{display:block;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2)}",
      ".c8ph-sec.is-armed{box-shadow:inset 0 0 0 3px #f2909f;background:var(--ink-2)}",
      ".c8ph-sec:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".c8ph-sec[disabled]{opacity:.45;cursor:default}",
      ".c8ph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:4.4rem;padding:.4rem .6rem;font-size:var(--fs-xl) !important;letter-spacing:.01em}",
      ".c8ph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.95;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".c8ph-go .c8-ipip{width:1em;height:1em;color:inherit}",
      ".c8ph-go[disabled]{opacity:1;color:var(--text-2);background:transparent;box-shadow:none;outline:2px dashed rgba(231,236,248,.32);outline-offset:-2px}",   /* not now: no fill, a dashed edge, its words still readable (it was faded to 45 %) */
      /* round over / match over */
      ".c8ph-score{display:grid;gap:.25rem;margin:0;padding:.5rem;list-style:none;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left}",
      ".c8ph-score[hidden]{display:none}",
      ".c8ph-score li{display:grid;grid-template-columns:1.6rem 1.7rem minmax(0,1fr) auto auto;align-items:center;gap:.45rem;min-height:2.2rem;padding:0 .4rem;border-radius:.5rem;background:var(--ink-3);font:var(--fw-ui) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".c8ph-score li.is-me{box-shadow:inset 0 0 0 2px #f0d48a}",
      ".c8ph-score li.is-win{background:rgba(240,212,138,.16)}",
      ".c8ph-score .k{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center}",
      ".c8ph-score i{display:grid;place-items:center;width:1.6rem;height:1.6rem;border-radius:50%;background:var(--seat,#888);color:var(--seat-ink,#111);font:700 var(--fs-micro)/1 var(--font-ui);font-style:normal}",
      ".c8ph-score .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".c8ph-score .g{font:var(--fw-ui-strong) var(--fs-sm)/1 var(--font-ui);color:#ffe6a8;font-variant-numeric:tabular-nums}",
      ".c8ph-score .t{font:700 var(--fs-md)/1 var(--font-ui);color:var(--gold-100);min-width:2.2rem;text-align:right;font-variant-numeric:tabular-nums}",
      ".c8ph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      /* short phones: the table gets smaller before the big button leaves the screen */
      ".c8ph.is-tight .c8ph-who{height:2.8rem}.c8ph.is-tight .c8ph-who p{display:none}.c8ph.is-tight .c8ph-ev{height:3.5rem}.c8ph.is-tight .c8ph-top{--cw:2.7rem}.c8ph.is-tight .c8ph-stock{--cw:2.2rem}.c8ph.is-tight .c8ph-tbl{padding:.3rem .6rem}.c8ph.is-tight .c8ph-foot{display:none}",
      ".c8ph.is-tighter .c8ph-oth{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start}.c8ph.is-tighter .c8ph-o{max-width:none;flex:none}.c8ph.is-tighter .c8ph-chips{display:none}.c8ph.is-tighter .c8ph-ctl .c8ph-sec,.c8ph.is-tighter .c8ph-go{min-height:3.6rem}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function rankOf(id) { return 2 + ((+id) % 54) % 13; }
  function suitOf(id) { return Math.floor(((+id) % 54) / 13); }
  function lab(id) { return C.rankLabel(rankOf(id)) + "♠♥♦♣".charAt(suitOf(id)); }      // 7 + a suit glyph (pipText turns it into the pip)
  function cardWords(id) { return (({ 14: "Ace", 13: "King", 12: "Queen", 11: "Jack" })[rankOf(id)] || String(rankOf(id))) + " of " + SN[suitOf(id)]; }
  function sorted(hand) { return hand.slice().sort(function (a, b) { return suitOf(a) - suitOf(b) || rankOf(a) - rankOf(b) || a - b; }); }
  function pip(x) { return C.suitHTML(x, { word: false }); }
  function skeleton(api) {
    var sb = ""; for (var x = 0; x < 4; x++) sb += '<button type="button" class="c8ph-sb" data-x="' + x + '" aria-pressed="false" aria-label="' + SN[x] + '">' + pip(x) + SN[x] + "<small>" + LET[x] + "</small></button>";
    return '<div class="pgph c8ph" id="c8Root"><div id="c8Afk"></div>' +
      '<div class="c8ph-who" id="c8Who"><span class="c8ph-me" id="c8Me" aria-hidden="true"></span><div><h1 id="c8Title"></h1><p id="c8Sub"></p></div><div class="c8ph-cnt"><b id="c8Pts">0</b><span id="c8PtsL">points</span></div></div>' +
      '<div class="c8ph-tbl" id="c8Tbl"><div class="c8ph-piles"><div class="c8ph-stock" id="c8Stock" aria-label="The stock">' + C.backHTML() + '<b id="c8StockN">0</b></div><div class="c8ph-top" id="c8Top"></div></div><div class="c8ph-info"><div class="c8ph-suit" id="c8Suit"></div><div class="c8ph-chips" id="c8Chips"></div></div></div>' +
      '<div class="c8ph-oth" id="c8Oth" role="list" aria-label="The other players"></div>' +
      '<div class="c8ph-ev" id="c8Ev" role="status" aria-live="polite" data-mode=""><div><b id="c8EvT"></b><span id="c8EvS"></span></div><div class="c8ph-pick" id="c8Pick" role="group" aria-label="Name a suit" hidden>' + sb + "</div></div>" +
      '<div class="c8ph-hand" id="c8Hand" role="group" aria-label="Your hand"></div>' +
      '<ol class="c8ph-score" id="c8Score" hidden></ol>' +
      '<div class="c8ph-ctl" id="c8Ctl"><button type="button" class="c8ph-sec" id="c8Sec" hidden></button><button type="button" class="opt bg-btn bg-btn--block opt--seat c8ph-go" data-seat="' + (api.seat() || 1) + '" id="c8Go" disabled>Play<small>Wait for your turn</small></button></div>' +
      '<p class="c8ph-foot" id="c8Foot"></p></div>';
  }
  function disarm() { armed = ""; clearTimeout(armT); armT = 0; }
  /* ---- what the phone may do now (from the TV's view: lg = {pl: playable cards, dr, ps, nm, dl}) ---- */
  function playable(st) { return live.asking ? ((st.lg || {}).pl || []) : []; }
  function isEight(c) { return rankOf(c) === 8; }
  function modeOf(st) {
    var lg = st.lg || {}, pl = lg.pl || [];
    if (lg.dl) return "deal";
    if (lg.nm) return "name";
    if (pl.length) return "play";
    if (lg.dr) return "draw";
    if (lg.ps) return "pass";
    return "";
  }
  function select(c) {
    var st = hooks.last; if (!st || !live.asking) return false;
    if (playable(st).indexOf(c) < 0) return false;
    disarm();
    if (sel.c === c) { sel.c = -1; sel.x = -1; } else { sel.c = c; sel.x = -1; }
    paintSel(st); keepVisible(); return true;
  }
  function pickSuit(x) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var m = modeOf(st); if (!(m === "name" || (m === "play" && sel.c >= 0 && isEight(sel.c)))) return false;
    disarm(); sel.x = sel.x === x ? -1 : x; paintSel(st); return true;
  }
  function keepVisible() {
    var h = document.getElementById("c8Hand"); if (!h || sel.c < 0) return;
    var b = h.querySelector('.c8ph-c[data-c="' + sel.c + '"]'); if (!b) return;
    var l = b.offsetLeft - h.offsetLeft, r = l + b.offsetWidth;
    if (l < h.scrollLeft + 4) h.scrollLeft = Math.max(0, l - 12); else if (r > h.scrollLeft + h.clientWidth - 4) h.scrollLeft = r - h.clientWidth + 12;
  }
  /* what the selected card does, in words (the TV sends the rank-keyed effect texts; the rest is generic) */
  function effectText(st, c) {
    var r = rankOf(c), fx = (st.fx || {})[r] || "", hand = st.hand || [], parts = [];
    if (hand.length === 1) return "Your last card: play it and go out!";
    if (fx) parts.push(fx);
    if (r !== 8) parts.push("the suit becomes " + SN[suitOf(c)]);
    if (hand.length === 2) parts.push("one card left");
    return parts.join(" · ");
  }
  function sendMove(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; sel = { step: st.step, c: -1, x: -1 }; disarm(); paintSel(st);
    return true;
  }
  /* the big button */
  function confirm() {
    var st = hooks.last; if (!st || !live.asking) return false;
    var m = modeOf(st);
    if (m === "deal") return sendMove({ t: "deal" }, st);
    if (m === "name") { if (sel.x < 0) return false; return sendMove({ t: "name", x: sel.x }, st); }
    if (m === "play") {
      if (sel.c < 0 || playable(st).indexOf(sel.c) < 0) return false;
      if (isEight(sel.c)) { if (sel.x < 0) return false; return sendMove({ t: "play", c: sel.c, x: sel.x }, st); }
      return sendMove({ t: "play", c: sel.c }, st);
    }
    if (m === "draw") return sendMove({ t: "draw" }, st);
    if (m === "pass") return sendMove({ t: "pass" }, st);
    return false;
  }
  /* the small button next to a playable card: a voluntary Draw or Pass, two taps */
  function second() {
    var st = hooks.last; if (!st || !live.asking) return false;
    var lg = st.lg || {}, what = lg.dr ? "draw" : lg.ps ? "pass" : ""; if (!what) return false;
    if (armed !== what) { armed = what; hooks.arms++; clearTimeout(armT); armT = setTimeout(function () { armed = ""; if (hooks.last) paintSel(hooks.last); }, 4000); paintSel(st); return true; }
    return sendMove({ t: what }, st);
  }
  /* the hand: rebuilt only when it changes; the selection only toggles classes */
  function paintHand(st) {
    var h = document.getElementById("c8Hand"); if (!h) return;
    var hand = sorted(st.hand || []), pl = (st.lg || {}).pl || [], sig = JSON.stringify([hand, pl, st.dc, live.asking ? 1 : 0, st.over ? 1 : 0, st.deal ? 1 : 0]);
    if (sig === hsig) return; hsig = sig;
    if (!hand.length) { h.innerHTML = '<p class="c8ph-none">' + (st.deal ? "Your cards come after the deal." : st.ph === "between" || st.over ? "You hold no cards." : "No cards.") + "</p>"; h.classList.add("is-few"); return; }
    var html = "";
    hand.forEach(function (c) { html += '<button type="button" class="c8ph-c" data-c="' + c + '" disabled>' + C.faceHTML(c) + "</button>"; });
    h.innerHTML = html; sizeHand();
  }
  function sizeHand() {
    var h = document.getElementById("c8Hand"); if (!h) return;
    var n = h.querySelectorAll(".c8ph-c").length, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, W = h.clientWidth - 6, gap = .25 * rem;
    if (!n || W <= 0) return;
    var cw = Math.max(2.75 * rem, Math.min(5.25 * rem, (W - 4 * gap) / 5)), few = n * cw + (n - 1) * gap <= W + 1, ov = n > 1 && !few;   // big cards, five across; a longer hand overlaps (every corner stays in sight)
    h.style.setProperty("--cw", cw.toFixed(1) + "px"); h.classList.toggle("is-few", few); h.classList.toggle("is-ov", ov);
    if (ov) h.style.setProperty("--ov", (Math.max(cw * .56, (W - cw) / (n - 1)) - cw).toFixed(1) + "px");
  }
  function paintSel(st) {
    var lg = st.lg || {}, pl = playable(st), mode = modeOf(st), asking = live.asking, i;
    var btn = document.querySelectorAll("#c8Hand .c8ph-c");
    for (i = 0; i < btn.length; i++) {
      var b = btn[i], c = +b.getAttribute("data-c"), ok = pl.indexOf(c) >= 0, on = ok && sel.c === c;
      b.disabled = !ok; b.classList.toggle("is-ok", ok); b.classList.toggle("is-sel", on); b.classList.toggle("is-dim", asking && !ok && (mode === "play"));
      b.classList.toggle("is-new", asking && st.dc === c); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", cardWords(c) + (ok ? ", you can play it" : asking && mode === "play" ? ", cannot be played now" : ""));
    }
    var eight = mode === "play" && sel.c >= 0 && isEight(sel.c), showPick = asking && (mode === "name" || eight), pk = document.getElementById("c8Pick"), ev = document.getElementById("c8Ev");
    if (pk) { pk.hidden = !showPick; Array.prototype.forEach.call(pk.querySelectorAll(".c8ph-sb"), function (sb) { var on = +sb.getAttribute("data-x") === sel.x; sb.classList.toggle("is-on", on); sb.setAttribute("aria-pressed", String(on)); }); }
    if (ev) ev.setAttribute("data-mode", showPick ? "pick" : "");
    // the box: a picked card, else the last thing that happened
    var evd = st.ev, picked = asking && mode === "play" && sel.c >= 0;
    if (ev && !showPick) {
      if (picked) { ev.className = "c8ph-ev is-pick"; setHTML("c8EvT", C.pipText(esc("Play " + lab(sel.c)))); setHTML("c8EvS", C.pipText(esc(effectText(st, sel.c)))); }
      else {
        ev.className = "c8ph-ev" + (evd && evd.k === "win" ? " is-win" : evd && evd.k === "bad" ? " is-bad" : "");
        var t = evd && evd.t ? evd.t : st.ver, s = evd && evd.t ? evd.s || "" : st.say ? nameOf(st, st.say.s) + ": " + st.say.t : "";
        if (evd && evd.t && !evd.s && st.say) s = nameOf(st, st.say.s) + ": " + st.say.t;
        setHTML("c8EvT", C.pipText(esc(t))); setHTML("c8EvS", C.pipText(esc(s)));
      }
    } else if (ev && showPick) ev.className = "c8ph-ev is-pick";
    // the buttons
    var go = document.getElementById("c8Go"), sec = document.getElementById("c8Sec"), ctl = document.getElementById("c8Ctl"), label = "Play", cap = "", can = false, secShow = false;
    var drawWord = st.pend > 0 ? "Draw " + st.pend : "Draw";
    if (asking) {
      if (mode === "deal") { label = "Deal round " + (st.rn + 1); cap = "Press when everyone is ready"; can = true; }
      else if (mode === "name") { label = sel.x >= 0 ? "Name " + GL(sel.x) : "Name the suit"; cap = sel.x >= 0 ? "The first card is an 8" : "Pick a suit above"; can = sel.x >= 0; }
      else if (mode === "play") {
        if (sel.c < 0) { label = "Play"; cap = st.pend > 0 ? "Answer with a Two, or draw" : "Pick a card first"; }
        else if (eight && sel.x < 0) { label = "Play 8"; cap = "Pick a suit first"; }
        else if (eight) { label = "Play 8 · " + GL(sel.x); cap = "Wild: the suit becomes " + SN[sel.x]; can = true; }
        else { label = "Play " + lab(sel.c); cap = "Press to play it"; can = true; }
        if (lg.dr) { secShow = true; } else if (lg.ps) { secShow = true; }
      }
      else if (mode === "draw") { label = st.pend > 0 ? drawWord + " cards" : "Draw a card"; cap = st.pend > 0 ? "No Two to answer with" : "Nothing to play: you must draw"; can = true; }
      else if (mode === "pass") { label = "Pass"; cap = "Nothing to play or draw"; can = true; }
    } else {
      label = mode === "deal" || st.ph === "between" ? "Deal" : "Play"; cap = live.why || "Wait for your turn";
    }
    if (go) { var gh = C.pipText(esc(label)) + "<small>" + C.pipText(esc(cap)) + "</small>"; if (go._h !== gh) { go._h = gh; go.innerHTML = gh; } go.disabled = !can; }
    if (sec) {
      sec.hidden = !secShow; ctl.classList.toggle("is-solo", !secShow);
      if (secShow) { var w = lg.dr ? "draw" : "pass", on = armed === w; sec.classList.toggle("is-armed", on); var sh = (on ? "Tap again" : w === "draw" ? drawWord : "Pass") + "<small>" + (on ? (w === "draw" ? "to draw" : "to pass") : w === "draw" ? "instead of playing" : "keep your cards") + "</small>"; if (sec._h !== sh) { sec._h = sh; sec.innerHTML = sh; } sec.disabled = false; }
    }
  }
  function GL(x) { return "♠♥♦♣".charAt(x) + " " + SN[x]; }
  /* the big button must always be on the screen: when the stack is taller than the phone (the host's bars, a short phone) the table shrinks first */
  function fit() {
    var root = document.getElementById("c8Root"), go = document.getElementById("c8Go"); if (!root || !go || !root.offsetParent) return;
    var margin = 10, over = function () { return go.getBoundingClientRect().bottom + (window.pageYOffset || 0) + margin - window.innerHeight; };
    root.classList.remove("is-tight", "is-tighter"); sizeHand();
    if (over() <= 0) return;
    root.classList.add("is-tight"); sizeHand();
    if (over() <= 0) return;
    root.classList.add("is-tighter"); sizeHand();
  }
  function bind(api) {
    var m = api.main; if (!m || m.__c8Bound) return; m.__c8Bound = true;
    var turned = function () { fit(); setTimeout(keepVisible, 60); };   // a resize or a turn of the phone keeps the selected card in view (the 900 ms fit() timer below must not: it would pull the strip back while the player scrolls it)
    window.addEventListener("resize", turned); window.addEventListener("orientationchange", turned);
    if (!fitT) fitT = setInterval(fit, 900);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b = t.closest("#c8Hand .c8ph-c"); if (b) { if (!b.disabled) select(+b.getAttribute("data-c")); return; }
      var sb = t.closest("#c8Pick .c8ph-sb"); if (sb) { pickSuit(+sb.getAttribute("data-x")); return; }
      if (t.closest("#c8Go")) { confirm(); return; }
      if (t.closest("#c8Sec")) { second(); return; }
    });
  }
  hooks.pick = function (c) { return select(c); };
  hooks.suit = function (x) { return pickSuit(x); };
  hooks.confirm = function () { return confirm(); };
  hooks.second = function () { return second(); };
  hooks.state = function () { return { asking: live.asking, sel: sel.c, suit: sel.x, armed: armed, step: hooks.last && hooks.last.step, sent: sentStep, mode: hooks.last ? modeOf(hooks.last) : "" }; };

  PG.definePhone(ID, {
    show: function (st, ask, api) {
      css(); C.injectCSS(); curApi = api; bind(api);
      if (!st || st.me == null || !st.cnt) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && !st.deal && st.need === me && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking; live.why = st.afk ? "The computer is playing for you" : st.over ? "The match is over" : st.deal ? "The TV is dealing" : st.need === me ? (sentStep === st.step ? "Sent" : "One moment…") : "Wait for your turn";
      if (sel.step !== st.step) { sel = { step: st.step, c: -1, x: -1 }; disarm(); }
      var root = document.getElementById("c8Root");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("c8Root"); hsig = ""; }
      var mine = (st.pl[me] || {}).h || "#888"; root.style.setProperty("--mine", mine);
      var round = st.ph === "between" || st.over;
      // who / what now
      var title, sub, isMe = st.need === me, cur = st.cur;
      if (st.over) { var iw = (st.wins || []).indexOf(me) >= 0; title = iw ? (st.wins.length > 1 ? "You tie for the win!" : "You win the match!") : (st.wins && st.wins.length > 1 ? "A tie at the top" : nameOf(st, st.win) + " wins the match"); sub = "Final score below."; }
      else if (st.deal) { title = "Dealing…"; sub = "Watch the TV: your cards come after the deal."; }
      else if (st.ph === "between") { var rd = st.rd; title = "Round " + st.rn + " over"; sub = rd ? (rd.w === me ? "You went out! +" + rd.p[me] : rd.wy === "out" ? nameOf(st, rd.w) + " went out. " : "The round is over. ") + (rd.w === me ? "" : "You hold " + rd.v[me] + (rd.p[me] ? ", +" + rd.p[me] : "")) : ""; if (asking) { title = "Your deal"; sub = "Press Deal when everyone is ready."; } else if (isMe) sub = "You deal next."; else sub = (sub ? sub + " " : "") + nameOf(st, st.need) + " deals next."; }
      else if (st.ph === "name") { title = asking ? "Name the suit" : isMe ? "Sent" : nameOf(st, st.need) + " names the suit"; sub = asking ? "The first card is an 8: pick the suit, then press the button." : "The first card turned up is an 8."; }
      else if (asking) { var mode = modeOf(st); title = "Your turn"; sub = st.pend > 0 ? "Play a Two to pass it on, or draw " + st.pend + "." : mode === "draw" ? "Nothing fits: press Draw." : mode === "pass" ? "Nothing to play or draw: pass." : "Pick a card, then press Play."; }
      else if (isMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch it on the TV." : st.busy ? "The cards are still moving." : "One moment…"; }
      else { title = nameOf(st, cur) + "'s turn"; var pc = st.pl[cur]; sub = pc && pc.c ? "The computer is playing." : pc && pc.a ? "Away: the computer plays." : "Watch the TV."; }
      var who = document.getElementById("c8Who"); if (who) who.classList.toggle("is-turn", asking);
      setText("c8Title", title); setText("c8Sub", sub);
      setText("c8Pts", String(st.tot[me])); setText("c8PtsL", st.tg ? "of " + st.tg : "points");
      setHTML("c8Afk", st.afk ? api.afkHTML("c8Take") : "");
      var tk = document.getElementById("c8Take"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      // the table: stock, top card, the suit, the Two's debt, the direction
      var tbl = document.getElementById("c8Tbl"); if (tbl) tbl.hidden = round;
      var top = document.getElementById("c8Top"), tsig = st.top + ":" + st.deal; if (top && top._s !== tsig) { top._s = tsig; top.innerHTML = st.top >= 0 ? C.faceHTML(st.top) : ""; }
      setText("c8StockN", String(Math.max(0, st.sn)));
      var named = st.top >= 0 && rankOf(st.top) === 8;
      var su = document.getElementById("c8Suit"); if (su) { su.classList.toggle("is-named", named); setHTML("c8Suit", st.top < 0 ? "" : (named ? "Wild 8 · " : "Suit · ") + C.suitHTML(st.sx)); }
      var chips = ""; if (st.pend > 0) chips += '<span class="c8ph-chip is-bad">Draw ' + st.pend + " or play a Two</span>";
      if (st.vid === "power" && st.n > 2) chips += '<span class="c8ph-chip">' + (st.dir > 0 ? "Clockwise" : "Counter-clockwise") + "</span>";
      setHTML("c8Chips", chips);
      // the others: a name and a count (cards in a round, points between rounds)
      var oth = ""; st.pl.forEach(function (p, i) {
        if (i === me) return;
        oth += '<span class="c8ph-o' + (cur === i && !round && !st.deal ? " is-turn" : "") + (st.cnt[i] === 1 && !round ? " is-last" : "") + '" role="listitem" style="--seat:' + esc(p.h) + '" aria-label="' + esc(p.n + ": " + (round ? st.tot[i] + " points" : plural(st.cnt[i], "card"))) + '"><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + "</i><span>" + esc(p.n) + "</span><b>" + (round ? st.tot[i] : st.cnt[i]) + "</b></span>";
      });
      setHTML("c8Oth", round ? "" : oth); var othEl = document.getElementById("c8Oth"); if (othEl) othEl.hidden = round;
      // the scoreboard (round over / match over): everyone's points
      var sc = document.getElementById("c8Score"), rows = "";
      if (round && sc) {
        var ord = st.pl.map(function (p, i) { return i; }); ord.sort(function (a, b) { return st.scw ? st.tot[b] - st.tot[a] : st.tot[a] - st.tot[b] || a - b; });
        var place = 0, prev = null;
        ord.forEach(function (i, k) { if (prev === null || st.tot[i] !== prev) place = k + 1; prev = st.tot[i]; var p = st.pl[i], g = st.rd && st.rd.p && st.rd.p[i] ? "+" + st.rd.p[i] : "", w = st.over ? (st.wins || []).indexOf(i) >= 0 : (st.rd && st.rd.ws || []).indexOf(i) >= 0;
          rows += '<li class="' + (i === me ? "is-me " : "") + (w ? "is-win" : "") + '" style="--seat:' + esc(p.h) + '"><span class="k">' + place + '</span><i aria-hidden="true">' + esc((p.n.trim().charAt(0) || "?").toUpperCase()) + '</i><span class="n">' + esc(i === me ? p.n + " (you)" : p.n) + '</span><span class="g">' + g + '</span><span class="t">' + st.tot[i] + "</span></li>"; });
      }
      if (sc) { sc.hidden = !round; setHTML("c8Score", rows); }
      var handEl = document.getElementById("c8Hand"); if (handEl) handEl.hidden = st.over;
      paintHand(st); paintSel(st);
      setText("c8Foot", st.ver + " · " + (st.tg ? "play to " + st.tg : "one round") + " · round " + st.rn + (st.dr && st.dr !== "until" ? " · draw " + st.dr : ""));
      fit();
    },
    reset: function () { sel = { step: "", c: -1, x: -1 }; sentStep = ""; live = { asking: false, why: "" }; hsig = ""; disarm(); }
  });
})();
