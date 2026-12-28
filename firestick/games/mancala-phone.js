/* MANCALA in Party Mode: the phone side (firestick/games/README.md; the TV side is games/mancala.js, which holds the engine and the rules).
   SELECT, THEN CONFIRM. A house is picked by tapping one of YOUR houses on the small board (or with the two big arrows): it lights up here, shows
   where its last seed will land ("lands in your store: go again", "captures 7") and lights up on the TV too, and changes nothing else. Only the
   one big Sow button (fixed place, never moves under a thumb) plays the move. Empty houses and the other side's houses cannot be picked. A mis-tap
   here costs a game, and eight houses on a 360 px screen are about 40 px wide, so one tap never plays.
   The pie rule's Swap is its OWN control, shown only when the engine offers it (the second player's first turn, Kalah with the pie rule on) and
   it needs two taps (the first arms it for 4 seconds), so it can not be hit by accident.
   THE BOARD is shown from this phone's seat: your houses along the bottom (left to right is the way you sow), the other side's along the top, your
   store at the right end (the bar under the bottom row), theirs at the left end (the bar over the top row), exactly the TV's board turned for you.
   The TV pushes the board after every move has finished animating, so what is here is what is on the TV. Text >= 12 px, targets >= 44 px (the
   houses are the exception only at 8 houses on a 360 px screen; the arrows are 56 px).
   Test hooks: window.__mkph. */
(function () {
  "use strict";
  var PG = window.PartyGames; if (!PG) return;
  var ID = "mancala", curApi = null, hvSeq = 0, sentStep = "", sel = { step: "", p: -1 }, bsig = "", armT = 0, armed = false;
  var hooks = window.__mkph = { shows: 0, last: null, sent: [], hv: [], arms: 0 };
  var live = { asking: false, why: "" };
  var PAL = ["#f3d36b", "#58b9d6", "#e2698d", "#8bd17f", "#b794f4", "#ff9f5a"];
  var WHY = { empty: "A side ran out of seeds.", majority: "25 seeds captured.", stuck: "A player could not move.", cycle: "The same position came up again.", cap: "The 600-move limit.", few: "Only a few seeds were left.", slam: "A grand slam ended the game." };
  function css() {
    if (document.getElementById("mkph-css")) return;
    var st = document.createElement("style"); st.id = "mkph-css";
    st.textContent = [
      ".mkph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.55rem;text-align:center;touch-action:manipulation}",
      ".mkph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left;height:3.6rem}",   /* fixed heights: nothing above the Sow button may change its place */
      ".mkph-me{flex:none;position:relative;width:2.75rem;height:2.75rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".mkph-who.is-turn .mkph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".mkph-who > div:nth-child(2){flex:1;min-width:0}",
      ".mkph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room for the tails of g, p and y */
      ".mkph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".mkph-cnt{flex:none;display:grid;gap:.1rem;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4.2rem}",
      ".mkph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".mkph-cnt span{font:var(--fw-caps) 16.5px/1.2 var(--font-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--text-2)}",
      ".mkph-ev{display:grid;gap:.1rem;height:3.9rem;overflow:hidden;margin:0;padding:.35rem .75rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".mkph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".mkph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".mkph-ev span:empty{display:none}",
      ".mkph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".mkph-ev.is-pick{box-shadow:inset 0 0 0 2px #e6b394}",
      /* the board: the wooden tray, the two store bars and the two rows of houses */
      ".mkph-bd{position:relative;display:grid;gap:.3rem;padding:.45rem .35rem .5rem;border-radius:var(--r-lg);background:linear-gradient(180deg,#b27c3f 0%,#8a5a2b 42%,#5e3a1a 100%);box-shadow:inset 0 1.5px 0 rgba(255,225,170,.5),inset 0 -3px 8px rgba(40,18,4,.55),0 .5rem 1rem rgba(0,0,0,.4)}",
      ".mkph-sr{display:flex;align-items:center;gap:.4rem;min-height:2.5rem}",
      ".mkph-sr--opp{justify-content:flex-start}.mkph-sr--own{justify-content:flex-end}",
      ".mkph-dir{flex:1;min-width:0;font:var(--fw-ui) 16.5px/1.1 var(--font-ui);color:#f6e9cf;opacity:.9;text-wrap:balance}",
      ".mkph-sr--opp .mkph-dir{text-align:left;order:2}.mkph-sr--own .mkph-dir{text-align:right}",
      ".mkph-store{flex:none;position:relative;display:flex;align-items:center;justify-content:space-between;gap:.5rem;box-sizing:border-box;width:58%;min-height:2.5rem;padding:.2rem .85rem .2rem .7rem;border-radius:1.25rem;background:radial-gradient(circle at 50% 30%,#2a1608 0%,#3b2110 70%,#4a2a12 100%);box-shadow:inset 0 3px 6px rgba(0,0,0,.8),0 0 0 2px var(--ring,#fff)}",
      ".mkph-store .mkph-sname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) 17px/1.1 var(--font-ui);color:#fff3d2;text-align:left;padding-bottom:.16em;margin-bottom:-.16em}",
      ".mkph-store .mkph-sname small{display:block;font:var(--fw-ui) 16.5px/1.1 var(--font-ui);color:#e6c9a0}",
      ".mkph-store b{flex:none;font:700 var(--fs-xl)/1 var(--font-ui);color:#fff3d2;font-variant-numeric:tabular-nums}",
      ".mkph-store.is-land{outline:3px dashed #fff6c4;outline-offset:2px}",
      ".mkph-store.is-end{box-shadow:inset 0 3px 6px rgba(0,0,0,.8),0 0 0 2px var(--ring,#fff),0 0 .7rem #fff6c4}",
      "@media (max-width:419px){.mkph-bd.is-wide{margin-left:-1rem;margin-right:-1rem;padding-left:.1rem;padding-right:.1rem;border-radius:var(--r-md)}}",   /* 8 houses a side on a phone: the board bleeds to the screen edges so every house is at least 44 px wide */
      ".mkph-row{display:grid;grid-template-columns:repeat(var(--P),minmax(0,1fr));gap:0}",
      ".mkph-h{position:relative;display:block;min-width:0;min-height:2.75rem;padding:.12rem 0;margin:0;border:0;border-radius:.6rem;background:transparent;color:inherit;font:inherit;cursor:default;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      "button.mkph-h{cursor:pointer}",
      "button.mkph-h:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".mkph-cup{position:relative;display:block;width:92%;aspect-ratio:1;margin:0 auto;border-radius:50%;background:radial-gradient(circle at 50% 38%,#2a1608 0%,#3b2110 62%,#5a3517 100%);box-shadow:inset 0 3px 5px rgba(0,0,0,.8),0 0 0 2px var(--ring,transparent)}",
      ".mkph-cup svg{position:absolute;inset:0;width:100%;height:100%;opacity:.8}",
      ".mkph-cup b{position:absolute;inset:0;display:grid;place-items:center;font:800 max(22px,1.5rem)/1 var(--font-ui);color:#fff;text-shadow:0 0 .1em #000,0 0 .1em #000,0 0 .2em #000,0 .06em .12em #000;font-variant-numeric:tabular-nums}",
      ".mkph-h.is-empty .mkph-cup b{color:#e2cfa6}",   /* an empty house's 0: as bold and edged as the others (Dec 2026) */
      ".mkph-h.is-from .mkph-cup{box-shadow:inset 0 3px 5px rgba(0,0,0,.8),0 0 0 2px rgba(255,246,196,.6)}",
      ".mkph-h.is-to .mkph-cup{box-shadow:inset 0 3px 5px rgba(0,0,0,.8),0 0 0 3px #fff6c4}",
      ".mkph-h.is-dim .mkph-cup{opacity:.55}",
      ".mkph-h.is-sel .mkph-cup{box-shadow:inset 0 3px 5px rgba(0,0,0,.8),0 0 0 3px #fff6c4,0 0 .7rem .1rem rgba(255,236,150,.9);transform:translateY(-2px)}",
      ".mkph-h.is-land .mkph-cup{outline:3px dashed #fff6c4;outline-offset:2px}",
      /* the pick row, the Sow button, the Swap button */
      ".mkph-pick{display:grid;grid-template-columns:3.5rem 1fr 3.5rem;gap:.4rem;align-items:stretch;height:3.5rem}",
      ".mkph-arr{min-width:3.5rem;min-height:3.5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:400 var(--fs-xl)/1 var(--font-display);cursor:pointer}",
      ".mkph-arr[disabled]{opacity:.4;cursor:default}",
      ".mkph-arr:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".mkph-sel{display:grid;place-items:center;margin:0;padding:0 .5rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1)}",
      ".mkph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:4.4rem;padding:.5rem .75rem;font-size:var(--fs-xl) !important;letter-spacing:.02em}",
      ".mkph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".mkph-go[disabled]{opacity:.45}",
      ".mkph-swap{width:100%;min-height:3rem;padding:.45rem .75rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);cursor:pointer}",
      ".mkph-swap[hidden]{display:none}",
      ".mkph-swap small{display:block;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);color:var(--text-2)}",
      ".mkph-swap.is-armed{box-shadow:inset 0 0 0 3px #e6b394;background:var(--ink-2)}",
      ".mkph-swap:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".mkph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  /* the flat board in sowing order: houses of seat s are s*(P+1)+0..P-1, its store s*(P+1)+P. Seen from seat v: the bottom row is v's houses left to
     right, the top row is the other seat's houses right to left, v's store is at the right end, the other store at the left end */
  function geo(P, v) {
    var o = 1 - v, bottom = [], top = [], c;
    for (c = 0; c < P; c++) { bottom.push(v * (P + 1) + c); top.push(o * (P + 1) + (P - 1 - c)); }
    return { bottom: bottom, top: top, own: v * (P + 1) + P, opp: o * (P + 1) + P };
  }
  function seeds(count, idx) {
    if (count <= 0) return "";
    var m = Math.min(count, 14), h = "", k, rs = Math.min(15, Math.sqrt(3421 * .5 / (m * Math.PI)));
    for (k = 0; k < m; k++) {
      var rr = Math.sqrt((k + .5) / m), a = k * 2.39996 + idx * .9, x = 50 + 33 * rr * Math.cos(a), y = 50 + 33 * rr * Math.sin(a);
      if (window.MancalaPhoto && window.MancalaPhoto.on()) { h += window.MancalaPhoto.seed(x, y, rs, (idx * 3 + k * 5) % 6, k); continue; }   /* the photograph look: a glass stone (photo.js) */
      h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + rs.toFixed(1) + '" fill="' + PAL[(idx * 3 + k * 5) % 6] + '" stroke="rgba(0,0,0,.4)" stroke-width="1.2"/>';
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' + h + "</svg>";
  }
  function skeleton(api) {
    return '<div class="pgph mkph" id="mkRoot"><div id="mkAfk"></div>' +
      '<div class="mkph-who" id="mkWho"><span class="mkph-me" id="mkMe" aria-hidden="true"></span><div><h1 id="mkTitle"></h1><p id="mkSub"></p></div><div class="mkph-cnt"><b id="mkCnt">0</b><span id="mkCntL">store</span></div></div>' +
      '<div class="mkph-ev" id="mkEv" role="status" aria-live="polite"><b id="mkEvT"></b><span id="mkEvS"></span></div>' +
      '<div class="mkph-bd" id="mkBd" role="group" aria-label="The board: pick one of your houses"><div class="mkph-sr mkph-sr--opp" id="mkOppRow"></div><div class="mkph-row" id="mkTop"></div><div class="mkph-row" id="mkBot"></div><div class="mkph-sr mkph-sr--own" id="mkOwnRow"></div></div>' +
      '<div class="mkph-pick" id="mkPick"><button type="button" class="mkph-arr" id="mkL" aria-label="One house to the left">&#9664;</button><p class="mkph-sel" id="mkSelT" role="status"></p><button type="button" class="mkph-arr" id="mkR" aria-label="One house to the right">&#9654;</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat mkph-go" data-seat="' + (api.seat() || 1) + '" id="mkGo" disabled>Sow<small>Wait for your turn</small></button>' +
      '<button type="button" class="mkph-swap" id="mkSwap" hidden>Swap sides<small>The pie rule</small></button>' +
      '<p class="mkph-foot" id="mkFoot"></p></div>';
  }
  /* the board: rebuilt only when the seeds, the size, the colours or the markers change */
  function boardParts(st) {
    var P = st.P, g = geo(P, st.me), b = st.b, last = st.last, me = st.me, o = 1 - me, hm = (st.pl[me] || {}).hex || "#888", ho = (st.pl[o] || {}).hex || "#888", unit = st.vid === "oware" ? "captured" : "store";
    function store(i, own) {
      var nm = own ? "You" : esc(nameOf(st, o));
      return '<div class="mkph-store ' + (own ? "is-own" : "is-opp") + '" data-i="' + i + '" style="--ring:' + (own ? hm : ho) + '"><span class="mkph-sname">' + nm + "<small>" + (own ? "your " : "") + unit + "</small></span><b>" + b[i] + "</b></div>";
    }
    function house(i, seat, p, mine) {
      var n = b[i], cls = "mkph-h" + (n === 0 ? " is-empty" : "") + (last && last.from === i ? " is-from" : "") + (last && last.end === i && !st.over ? " is-to" : "");
      var cup = '<i class="mkph-cup" style="--ring:' + (seat === me ? hm : ho) + '">' + seeds(n, i) + "<b>" + n + "</b></i>";
      if (mine) return '<button type="button" class="' + cls + '" data-p="' + p + '" data-i="' + i + '" aria-label="House ' + (p + 1) + ", " + plural(n, "seed") + '" disabled>' + cup + "</button>";
      return '<div class="' + cls + '" data-i="' + i + '" role="img" aria-label="' + esc(nameOf(st, o)) + "'s house, " + plural(n, "seed") + '">' + cup + "</div>";
    }
    var top = "", bot = "", c;
    for (c = 0; c < P; c++) { top += house(g.top[c], o, P - 1 - c, false); bot += house(g.bottom[c], me, c, true); }
    return {
      opp: store(g.opp, false) + '<span class="mkph-dir">&#9664; they sow this way</span>',
      top: top, bot: bot,
      own: '<span class="mkph-dir">you sow this way &#9654;</span>' + store(g.own, true)
    };
  }
  function legalHouses(st) { return live.asking ? ((st.lg || {}).sow || []).slice().sort(function (a, b) { return a - b; }) : []; }
  function sendHover(p) { if (!curApi) return; hvSeq++; var d = { hv: p, k: hvSeq }; hooks.hv.push(d); if (hooks.hv.length > 60) hooks.hv.shift(); curApi.view(d); }
  function disarm() { armed = false; clearTimeout(armT); armT = 0; }
  function select(p) {
    var st = hooks.last; if (!st || !live.asking) return false;
    if (legalHouses(st).indexOf(p) < 0) return false;
    disarm(); sel.p = p; sendHover(p); paintSel(st); return true;
  }
  function step(d) {
    var st = hooks.last; if (!st || !live.asking) return;
    var ps = legalHouses(st); if (!ps.length) return;
    var i = ps.indexOf(sel.p), nx = i < 0 ? (d < 0 ? ps.length - 1 : 0) : Math.max(0, Math.min(ps.length - 1, i + d));
    select(ps[nx]);
  }
  function shortKind(q) {
    if (!q) return "";
    if (q.k === "store") return q.x ? "Lands in your store: go again" : "Lands in your store";
    if (q.k === "capture") return "Captures " + plural(q.g, "seed");
    if (q.k === "forfeit") return "Grand slam: captures nothing";
    return q.k === "own" ? "Lands in your own house" : "Lands in their house";
  }
  /* what the selection looks like: the house, the landing cell, the buttons (no rebuild of the board) */
  function paintSel(st) {
    var legal = legalHouses(st), q = live.asking && sel.p >= 0 ? (st.pv || {})[sel.p] : null, i;
    var bot = document.querySelectorAll("#mkBot .mkph-h");
    for (i = 0; i < bot.length; i++) {
      var b = bot[i], p = +b.getAttribute("data-p"), ok = legal.indexOf(p) >= 0, on = !!q && sel.p === p && ok;
      b.disabled = !ok; b.classList.toggle("is-sel", on); b.classList.toggle("is-dim", live.asking && !ok && !b.classList.contains("is-empty"));
      b.setAttribute("aria-pressed", String(on));
    }
    // the landing cell
    var cells = document.querySelectorAll("#mkBd [data-i]");
    for (i = 0; i < cells.length; i++) cells[i].classList.toggle("is-land", !!q && +cells[i].getAttribute("data-i") === q.la);
    var go = document.getElementById("mkGo"), can = !!q && live.asking && !armed;
    if (go) { go.disabled = !can; go.firstChild.nodeValue = q ? "Sow " + plural(q.n, "seed") : "Sow"; var sm = go.querySelector("small"); if (sm) sm.textContent = q ? shortKind(q) : live.asking ? (st.note ? "Pick a house that feeds them" : "Pick one of your houses first") : (live.why || "Wait for your turn"); }
    var ar = [document.getElementById("mkL"), document.getElementById("mkR")];
    ar.forEach(function (a) { if (a) a.disabled = !(live.asking && legal.length > 0); });
    setText("mkSelT", live.asking ? (q ? "House " + (sel.p + 1) + " · " + plural(q.n, "seed") : "Pick a house") : "");
    var sw = document.getElementById("mkSwap");
    if (sw) {
      var show = !!st.canSwap && live.asking; sw.hidden = !show;
      if (show) { sw.classList.toggle("is-armed", armed); var t = armed ? "Tap again to swap sides" : "Swap sides"; if (sw.firstChild.nodeValue !== t) sw.firstChild.nodeValue = t; var sm2 = sw.querySelector("small"); if (sm2) sm2.textContent = armed ? "You take over the first player's side" : "The pie rule: instead of sowing"; }
    }
    // the box under the title: the selected house's landing, else the last thing that happened
    var ev = document.getElementById("mkEv");
    if (ev) {
      var evd = st.ev;
      if (q) { ev.className = "mkph-ev is-pick"; setText("mkEvT", "House " + (sel.p + 1) + " · " + plural(q.n, "seed")); setText("mkEvS", q.t); }
      else {
        ev.className = "mkph-ev" + (evd && evd.k === "win" ? " is-win" : "");
        if (live.asking && st.note) { setText("mkEvT", "You must feed them"); setText("mkEvS", st.note); }
        else { setText("mkEvT", evd && evd.t ? evd.t : st.ver); setText("mkEvS", evd && evd.t ? evd.s || "" : st.say ? nameOf(st, st.say.s) + ": " + st.say.t : (st.first != null && !st.ply ? nameOf(st, st.first) + " starts" : "")); }
      }
    }
  }
  /* the big button must always be on the screen: when the stack is taller than the phone (the host's "You go first" bar, the away box, a short phone),
     the BOARD gets narrower (down to 13 rem wide) and the controls keep their size; room again = the board grows back */
  function fit() {
    var bd = document.getElementById("mkBd"), go = document.getElementById("mkGo"); if (!bd || !go || !bd.offsetParent) return;
    var margin = 12, doc = function () { return go.getBoundingClientRect().bottom + (window.pageYOffset || 0) + margin - window.innerHeight; };
    if (bd.style.maxWidth) { bd.style.maxWidth = ""; bd.style.marginLeft = ""; bd.style.marginRight = ""; bd.style.width = ""; }
    var over = doc(); if (over <= 0) return;
    var w0 = bd.offsetWidth, h0 = bd.offsetHeight; if (!w0 || !h0) return;
    var nw = Math.max(208, Math.floor(w0 - over * w0 / h0));
    if (nw < w0) { bd.style.maxWidth = nw + "px"; bd.style.marginLeft = "auto"; bd.style.marginRight = "auto"; bd.style.width = "100%"; }
  }
  var fitT = 0;
  function bind(api) {
    var m = api.main; if (!m || m.__mkBound) return; m.__mkBound = true;
    window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit);
    if (!fitT) fitT = setInterval(fit, 700);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b = t.closest("#mkBot .mkph-h"); if (b) { if (!b.disabled) select(+b.getAttribute("data-p")); return; }
      if (t.closest("#mkL")) { step(-1); return; }
      if (t.closest("#mkR")) { step(1); return; }
      if (t.closest("#mkGo")) { confirm(); return; }
      if (t.closest("#mkSwap")) { swap(); return; }
    });
  }
  function send(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; sel = { step: st.step, p: -1 }; disarm();
    sendHover(-1); paintSel(st);
    return true;
  }
  function confirm() {
    var st = hooks.last; if (!st || !live.asking || sel.p < 0 || armed) return false;
    if (legalHouses(st).indexOf(sel.p) < 0) return false;
    return send({ t: "sow", p: sel.p }, st);
  }
  /* Swap: two taps. The first arms it (4 seconds), the second plays it. Picking a house in between cancels it. */
  function swap() {
    var st = hooks.last; if (!st || !live.asking || !st.canSwap) return false;
    if (!armed) {
      armed = true; hooks.arms++; sel.p = -1; sendHover(-1); clearTimeout(armT); armT = setTimeout(function () { armed = false; if (hooks.last) paintSel(hooks.last); }, 4000);
      paintSel(st); return true;
    }
    return send({ t: "swap" }, st);
  }
  hooks.pick = function (p) { return select(p); };
  hooks.confirm = function () { return confirm(); };
  hooks.swap = function () { return swap(); };
  hooks.state = function () { return { asking: live.asking, sel: sel.p, armed: armed, step: hooks.last && hooks.last.step, sent: sentStep }; };

  PG.definePhone(ID, {
    show: function (st, ask, api) {
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.b) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && st.cur === me && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking; live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.cur === me ? "Wait a moment…" : "Wait for your turn";
      if (sel.step !== st.step) { sel = { step: st.step, p: -1 }; disarm(); }
      var root = document.getElementById("mkRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("mkRoot"); bsig = ""; }
      root.style.setProperty("--P", st.P);
      var bdEl = document.getElementById("mkBd"); if (bdEl) bdEl.classList.toggle("is-wide", st.P >= 8);
      var hm = (st.pl[me] || {}).hex || "#888"; root.style.setProperty("--mine", hm);
      // the board: rebuilt only when it changed
      var sg = JSON.stringify([st.P, st.b, me, st.last && [st.last.from, st.last.end], st.over ? 1 : 0, st.pl.map(function (p) { return p.hex + p.n; }), st.vid]);
      if (sg !== bsig) {
        if (window.MancalaPhoto && window.MancalaPhoto.on() && window.BGPhoto.cur !== "mancala") window.MancalaPhoto.page("ph");
        bsig = sg; var bp = boardParts(st);
        var set = function (id, h) { var el = document.getElementById(id); if (el) { el.innerHTML = h; el._h = h; } };
        set("mkOppRow", bp.opp); set("mkTop", bp.top); set("mkBot", bp.bot); set("mkOwnRow", bp.own);
      }
      // who / what now
      var title, sub, isMe = st.cur === me, g = geo(st.P, me);
      if (st.over) { title = st.winner === me ? "You win!" : st.winner >= 0 ? nameOf(st, st.winner) + " wins" : "A draw"; sub = st.winner < 0 ? "Nobody wins this one." : (WHY[st.why] || "") + " " + st.b[st.winner * (st.P + 1) + st.P] + " to " + st.b[(1 - st.winner) * (st.P + 1) + st.P] + "."; }
      else if (st.cur < 0) { title = "Who goes first?"; sub = "Watch the TV."; }
      else if (asking) { title = st.again ? "Go again!" : "Your move"; sub = st.note ? "You must feed your opponent." : "Pick one of your houses, then press Sow."; }
      else if (isMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch your seeds on the TV." : st.busy ? "The seeds are still moving." : "One moment…"; }
      else { title = nameOf(st, st.cur) + "'s turn"; sub = st.pl && st.pl[st.cur] && st.pl[st.cur].cpu ? "The computer is playing." : st.pl && st.pl[st.cur] && st.pl[st.cur].away ? "Away: the computer plays." : "Watch the TV."; }
      var who = document.getElementById("mkWho"); if (who) who.classList.toggle("is-turn", asking);
      setText("mkTitle", title); setText("mkSub", sub);
      setText("mkCnt", String(st.b[g.own])); setText("mkCntL", st.vid === "oware" ? "captured" : "in store");
      setHTML("mkAfk", st.afk ? api.afkHTML("mkTake") : "");
      var tk = document.getElementById("mkTake"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      paintSel(st);
      setText("mkFoot", st.ver + " · " + (st.vid === "oware" ? "12 houses · first to 25" : st.P + " houses") + (st.pie ? " · pie rule" : ""));
      fit();
    },
    reset: function () { if (window.BGPhoto && window.BGPhoto.cur === "mancala") window.BGPhoto.page(null); sel = { step: "", p: -1 }; sentStep = ""; live = { asking: false, why: "" }; bsig = ""; disarm(); }
  });
})();
