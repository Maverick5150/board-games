/* CONNECT 4 in Party Mode: the phone side (firestick/games/README.md; the TV side is games/connect4.js, which holds the engine and the rules).
   SELECT, THEN CONFIRM. A column is picked by tapping it on the small board (or with the two big arrows): that shows a ghost disc here and over the
   column on the TV, and changes nothing else. Only the one big Drop button (fixed place, never moves under a thumb) plays the move. A mis-tap in
   this game can lose it, and seven columns on a 390 px screen are about 51 px wide (nine in 5-in-a-Row: 39 px), so one tap never plays.
   The same button is Pop (PopOut, Pop 10: only the bottom discs that are yours), Put it back (Pop 10 after a pop that is not part of a four) and
   Swap (the House pie rule, the second player's first turn): the Drop | Pop | Swap switch above it says which.
   The board here is the TV's board as it is on the TV right now (the TV pushes after every disc has landed). Text >= 12 px, targets >= 44 px
   (the board's columns are the exception only at 9 wide; the arrows are 56 px).
   Test hooks: window.__c4ph. */
(function () {
  "use strict";
  var P = window.PartyGames; if (!P) return;
  var ID = "connect4", curApi = null, hvSeq = 0, sentStep = "", sel = { step: "", mode: "drop", c: -1 }, last = null, bsig = "";
  var hooks = window.__c4ph = { shows: 0, last: null, sent: [], hv: [] };
  var NUM = { 3: "three", 4: "four", 5: "five", 6: "six" };
  function css() {
    if (document.getElementById("c4ph-css")) return;
    var st = document.createElement("style"); st.id = "c4ph-css";
    st.textContent = [
      ".is-r{--d:#e5372b;--d-hi:#ff9d8e;--d-lo:#9c150c;--d-ring:#7d0f08}.is-y{--d:#ffc61a;--d-hi:#fff6b8;--d-lo:#c98306;--d-ring:#a76a04}",
      ".c4ph{width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.55rem;text-align:center;touch-action:manipulation}",
      ".c4ph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left;height:3.6rem}",   /* fixed heights: nothing above the Drop button may change its place */
      ".c4ph-me{flex:none;position:relative;width:2.75rem;height:2.75rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,var(--d-hi) 0%,var(--d) 46%,var(--d-lo) 100%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".c4ph-who.is-turn .c4ph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".c4ph-who > div:nth-child(2){flex:1;min-width:0}",
      ".c4ph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room for the tails of g p y inside the clip */
      ".c4ph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".c4ph-cnt{flex:none;display:grid;gap:.1rem;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4.2rem}",
      ".c4ph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".c4ph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;color:var(--text-2)}",
      ".c4ph-ev{display:grid;gap:.1rem;height:3.9rem;overflow:hidden;margin:0;padding:.25rem .75rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".c4ph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".c4ph-ev span{font:var(--fw-ui) var(--fs-xs)/1.25 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".c4ph-ev span:empty{display:none}",
      ".c4ph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      /* the board: a strip for the ghost, the columns (buttons) with their holes */
      ".c4ph-bd{position:relative;padding:.35rem .4rem .45rem;border-radius:var(--r-lg);background:linear-gradient(135deg,#4a7bff,#2450c8 45%,#14307f);box-shadow:inset 0 0 0 1.5px rgba(169,194,255,.55),0 .5rem 1rem rgba(0,0,0,.4)}",
      ".c4ph-strip{display:grid;grid-template-columns:repeat(var(--W),1fr);height:2.6rem}",
      /* the column numbers under the board (Dec 2026): 16 px or more, light with a dark edge */
      ".c4ph-nums{position:relative;z-index:4;display:grid;grid-template-columns:repeat(var(--W),1fr);margin-top:.1rem}.c4-ph .c4ph-nums{width:calc(var(--cs) * var(--W));margin:0 auto}",
      ".c4ph-nums i.is-on{color:#ffd27a;transform:scale(1.2)}.c4ph-nums i.is-dim{opacity:.45}",
      ".c4ph-nums i{display:grid;place-items:center;font:800 17px/1.15 var(--font-ui);font-style:normal;color:#eef3ff;text-shadow:0 0 .08em #000a2e,0 0 .08em #000a2e,0 0 .18em #000a2e,0 .05em .1em #000}",
      ".c4ph-slot{position:relative}",
      ".c4ph-gh{position:absolute;left:12%;right:12%;top:2px;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 38% 32%,var(--d-hi) 0%,var(--d) 46%,var(--d-lo) 100%);opacity:.85;box-shadow:0 0 0 2px #fff6c4,0 0 .6rem rgba(255,236,150,.6)}",
      ".c4ph-gh.is-pop{background:transparent;box-shadow:none;opacity:1;display:grid;place-items:center;font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:#fff6c4}",
      ".c4ph-cols{display:grid;grid-template-columns:repeat(var(--W),1fr);gap:0}",
      ".c4ph-col{display:flex;flex-direction:column-reverse;justify-content:flex-start;min-width:0;padding:0;margin:0;border:0;border-radius:.45rem;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      ".c4ph-col:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".c4ph-col.is-sel{background:rgba(255,255,255,.2)}",
      ".c4ph-col[disabled]{cursor:default}",
      ".c4ph-col.is-dim .c4ph-cell:not(.is-r):not(.is-y){opacity:.55}",
      ".c4ph-cell{display:block;position:relative;width:86%;aspect-ratio:1;margin:7% auto;border-radius:50%;background:radial-gradient(circle at 50% 40%,#0e1235 55%,#050716 100%);box-shadow:inset 0 2px 4px rgba(0,0,0,.65)}",
      ".c4ph-cell.is-r,.c4ph-cell.is-y{background:radial-gradient(circle at 38% 32%,var(--d-hi) 0%,var(--d) 46%,var(--d-lo) 100%);box-shadow:inset 0 -2px 3px rgba(0,0,0,.25)}",
      ".c4ph-cell.is-last{box-shadow:0 0 0 2px #fff,inset 0 -2px 3px rgba(0,0,0,.25)}",
      ".c4ph-cell.is-fix{box-shadow:0 0 0 1.5px rgba(231,202,144,.6),inset 0 -2px 3px rgba(0,0,0,.25)}",
      ".c4ph-cell.is-win{box-shadow:0 0 0 3px #fff6c4,0 0 .5rem .1rem rgba(255,236,150,.9)}",
      ".c4ph-cell.is-poptarget{box-shadow:0 0 0 3px #cfe0ff,0 0 .5rem rgba(160,200,255,.9)}",
      /* the modes and the arrows */
      ".c4ph-modes{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:.4rem;height:3rem}",
      ".c4ph-modes[hidden]{display:none}",
      ".c4ph-mode{min-height:3rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);cursor:pointer}",
      ".c4ph-mode[aria-checked=true]{box-shadow:inset 0 0 0 2px var(--gold-300);background:var(--ink-3)}",
      ".c4ph-mode[disabled]{opacity:.4;cursor:default}",
      ".c4ph-mode:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".c4ph-pick{display:grid;grid-template-columns:3.5rem 1fr 3.5rem;gap:.4rem;align-items:stretch;height:3.5rem}",
      ".c4ph-arr{min-width:3.5rem;min-height:3.5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:400 var(--fs-xl)/1 var(--font-display);cursor:pointer}",
      ".c4ph-arr[disabled]{opacity:.4;cursor:default}",
      ".c4ph-arr:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".c4ph-sel{display:grid;place-items:center;margin:0;padding:0 .5rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1)}",
      ".c4ph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:4.4rem;padding:.5rem .75rem;font-size:var(--fs-xl) !important;letter-spacing:.02em}",
      ".c4ph-go small{display:block;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.92}",
      ".c4ph-go[disabled]{opacity:.45}",
      ".c4ph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function skeleton(api) {
    return '<div class="pgph c4ph" id="c4Root"><div id="c4Afk"></div>' +
      '<div class="c4ph-who" id="c4Who"><span class="c4ph-me" id="c4Me" aria-hidden="true"></span><div><h1 id="c4Title"></h1><p id="c4Sub"></p></div><div class="c4ph-cnt"><b id="c4Cnt">0</b><span id="c4CntL">discs</span></div></div>' +
      '<div class="c4ph-ev" id="c4Ev" role="status" aria-live="polite"><b id="c4EvT"></b><span id="c4EvS"></span></div>' +
      '<div class="c4ph-bd" id="c4Bd" role="group" aria-label="The board: pick a column"><div class="c4ph-strip" id="c4Strip" aria-hidden="true"></div><div class="c4ph-cols" id="c4Cols"></div><div class="c4ph-nums" id="c4Nums" aria-hidden="true"></div></div>' +
      '<div class="c4ph-modes" id="c4Modes" role="radiogroup" aria-label="What to do" hidden></div>' +
      '<div class="c4ph-pick" id="c4Pick"><button type="button" class="c4ph-arr" id="c4L" aria-label="One column to the left">&#9664;</button><p class="c4ph-sel" id="c4SelT" role="status"></p><button type="button" class="c4ph-arr" id="c4R" aria-label="One column to the right">&#9654;</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat c4ph-go" data-seat="' + (api.seat() || 1) + '" id="c4Go" disabled>Drop<small>Wait for your turn</small></button>' +
      '<p class="c4ph-foot" id="c4Foot"></p></div>';
  }
  /* the board's columns: rebuilt only when the discs, the size or the markers change (never while a finger may be on it for nothing) */
  function boardHTML(st) {
    var W = st.W, H = st.H, last = st.last, wins = {}, c, r, h = "";
    (st.lines || []).forEach(function (l) { l.forEach(function (p) { wins[p[0] + "," + p[1]] = 1; }); });
    for (c = 0; c < W; c++) {
      var col = st.col[c] || [], fixed = (st.fix || []).indexOf(c) >= 0, cells = "";
      for (r = 0; r < H; r++) {
        var o = col[r], cls = "c4ph-cell" + (o === 0 ? " is-r" : o === 1 ? " is-y" : "") + (fixed && o != null ? " is-fix" : "") + (wins[c + "," + r] ? " is-win" : "") +
          (last && last.c === c && last.r === r && (last.kind === "drop" || last.kind === "put") && !st.over ? " is-last" : "");
        cells += '<i class="' + cls + '"></i>';
      }
      h += '<button type="button" class="c4ph-col' + (fixed ? " is-fix" : "") + '" data-c="' + c + '" aria-label="Column ' + (c + 1) + (fixed ? " (a fixed slider)" : "") + '" disabled>' + cells + "</button>";
    }
    return h;
  }
  function modeLabel(m) { return m === "pop" ? "Pop" : m === "swap" ? "Swap" : "Drop"; }
  function curMode(st) {
    var lg = st.lg || {};
    if (sel.mode === "swap" && lg.swap) return "swap";
    if (sel.mode === "pop" && (lg.pop || []).length) return "pop";
    if (sel.mode === "drop" && (lg.drop || []).length) return "drop";
    return (lg.drop || []).length ? "drop" : (lg.pop || []).length ? "pop" : lg.swap ? "swap" : "drop";
  }
  function legalCols(st, mode) { var lg = st.lg || {}; return mode === "pop" ? lg.pop || [] : mode === "drop" ? lg.drop || [] : []; }
  function sendHover(c, mode) { if (!curApi) return; hvSeq++; var d = { hv: c, k: hvSeq, m: mode === "pop" ? "pop" : "drop" }; hooks.hv.push(d); if (hooks.hv.length > 60) hooks.hv.shift(); curApi.view(d); }
  function select(c) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var mode = curMode(st); if (mode === "swap") return false;
    if (legalCols(st, mode).indexOf(c) < 0) return false;
    sel.c = c; sel.mode = mode; sendHover(c, mode); paintSel(st); return true;
  }
  function setMode(m) {
    var st = hooks.last; if (!st || !live.asking) return false;
    var lg = st.lg || {}; if ((m === "swap" && !lg.swap) || (m === "pop" && !(lg.pop || []).length) || (m === "drop" && !(lg.drop || []).length)) return false;
    sel.mode = m; sel.c = -1; sendHover(-1, m); paintSel(st); return true;
  }
  var live = { asking: false };
  function goLabel(st, mode) {
    var c = sel.c;
    if (mode === "swap") return ["Swap", "Take over the first disc and its colour"];
    if (st.phase === "put" && mode === "drop") return c >= 0 ? ["Put it back in " + (c + 1), "Column " + (c + 1)] : ["Put it back", "Pick a different column"];
    if (mode === "pop") return c >= 0 ? ["Pop column " + (c + 1), "Your disc leaves from the bottom"] : ["Pop", "Pick one of your bottom discs"];
    return c >= 0 ? ["Drop in column " + (c + 1), "Press to play it"] : ["Drop", "Pick a column first"];
  }
  /* what the selection looks like: the column, the ghost, the buttons (no rebuild of the board) */
  function paintSel(st) {
    var mode = curMode(st), legal = live.asking ? legalCols(st, mode) : [], hold = st.hold;
    var cols = document.querySelectorAll("#c4Cols .c4ph-col"), i;
    for (i = 0; i < cols.length; i++) {
      var b = cols[i], c = +b.getAttribute("data-c"), ok = legal.indexOf(c) >= 0;
      b.disabled = !ok; b.classList.toggle("is-sel", live.asking && sel.c === c && ok); b.classList.toggle("is-dim", live.asking && !ok);
      var nmi = document.querySelector("#c4Nums i:nth-child(" + (c + 1) + ")"); if (nmi) { nmi.classList.toggle("is-on", live.asking && sel.c === c && ok); nmi.classList.toggle("is-dim", live.asking && !ok); }   // the chosen column's number turns gold, a full one fades
      b.setAttribute("aria-pressed", String(live.asking && sel.c === c && ok));
      var bottom = b.firstChild; if (bottom) bottom.classList.toggle("is-poptarget", live.asking && mode === "pop" && ok);
    }
    var strip = document.getElementById("c4Strip");
    if (strip) {
      var gh = "";
      if (live.asking && sel.c >= 0 && mode !== "swap" && legal.indexOf(sel.c) >= 0) gh = (function () { var s = ""; for (var c = 0; c < st.W; c++) s += '<span class="c4ph-slot">' + (c === sel.c ? '<i class="c4ph-gh is-' + (st.me ? "y" : "r") + (mode === "pop" ? " is-pop" : "") + '">' + (mode === "pop" ? "pop" : "") + "</i>" : "") + "</span>"; return s; })();
      else if (st.hold >= 0 && st.phase === "put" && live.asking) gh = (function () { var s = ""; for (var c = 0; c < st.W; c++) s += '<span class="c4ph-slot">' + (c === st.hold ? '<i class="c4ph-gh is-' + (st.me ? "y" : "r") + '" style="opacity:.35"></i>' : "") + "</span>"; return s; })();
      if (strip._h !== gh) { strip._h = gh; strip.innerHTML = gh; }
    }
    var go = document.getElementById("c4Go"), lab = goLabel(st, mode), can = live.asking && (mode === "swap" || sel.c >= 0);
    if (go) { go.disabled = !can; go.firstChild.nodeValue = lab[0]; var sm = go.querySelector("small"); if (sm) sm.textContent = live.asking ? lab[1] : (live.why || "Wait for your turn"); }
    var ar = [document.getElementById("c4L"), document.getElementById("c4R")];
    ar.forEach(function (a) { if (a) a.disabled = !(live.asking && mode !== "swap" && legal.length > 0); });
    setText("c4SelT", live.asking ? (mode === "swap" ? "Swap sides" : sel.c >= 0 ? (mode === "pop" ? "Pop " : "Column ") + (sel.c + 1) : "Pick a column") : "");
    var modes = document.getElementById("c4Modes");
    if (modes) {
      var lg = st.lg || {}, want = ["drop"]; if (st.pop) want.push("pop"); if (st.sw) want.push("swap");
      var show = want.length > 1;
      modes.hidden = !show;
      if (show) {
        var mh = want.map(function (m) { var en = live.asking && (m === "swap" ? lg.swap : m === "pop" ? (lg.pop || []).length : (lg.drop || []).length); return '<button type="button" class="c4ph-mode" role="radio" data-m="' + m + '" aria-checked="' + (live.asking && mode === m) + '"' + (en ? "" : " disabled") + ">" + (m === "drop" && st.phase === "put" ? "Put back" : modeLabel(m)) + "</button>"; }).join("");
        if (modes._h !== mh) { modes._h = mh; modes.innerHTML = mh; }
      }
    }
  }
  /* the big button must always be on the screen: when the stack is taller than the phone (the host's "You go first" bar for 6 s, the away box, a short phone, the PopOut mode row),
     the BOARD gets narrower (down to 13 rem wide) and the controls keep their size; room again = the board grows back. The page is measured in document coordinates, so scrolling does not matter. */
  function fit() {
    var bd = document.getElementById("c4Bd"), go = document.getElementById("c4Go"); if (!bd || !go || !bd.offsetParent) return;
    var margin = 12, doc = function () { return go.getBoundingClientRect().bottom + (window.pageYOffset || 0) + margin - window.innerHeight; };
    if (bd.style.maxWidth) bd.style.maxWidth = "";
    var over = doc(); if (over <= 0) return;
    var w0 = bd.offsetWidth, h0 = bd.offsetHeight; if (!w0 || !h0) return;
    var nw = Math.max(208, Math.floor(w0 - over * w0 / h0));
    if (nw < w0) { bd.style.maxWidth = nw + "px"; bd.style.marginLeft = "auto"; bd.style.marginRight = "auto"; bd.style.width = "100%"; }
  }
  var fitT = 0;
  function bind(api) {
    var m = api.main; if (!m || m.__c4Bound) return; m.__c4Bound = true;
    window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit);
    if (!fitT) fitT = setInterval(fit, 700);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b = t.closest("#c4Cols .c4ph-col"); if (b && !b.disabled) { select(+b.getAttribute("data-c")); return; }
      var md = t.closest("#c4Modes .c4ph-mode"); if (md && !md.disabled) { setMode(md.getAttribute("data-m")); return; }
      if (t.closest("#c4L")) { step(-1); return; }
      if (t.closest("#c4R")) { step(1); return; }
      if (t.closest("#c4Go")) { confirm(); return; }
    });
  }
  function step(d) {
    var st = hooks.last; if (!st || !live.asking) return;
    var mode = curMode(st), cols = legalCols(st, mode).slice().sort(function (a, b) { return a - b; }); if (!cols.length) return;
    var i = -1, k; for (k = 0; k < cols.length; k++) if (cols[k] === sel.c) i = k;
    var nx = i < 0 ? (d < 0 ? cols.length - 1 : 0) : Math.max(0, Math.min(cols.length - 1, i + d));
    select(cols[nx]);
  }
  function confirm() {
    var st = hooks.last, api = curApi; if (!st || !api || !live.asking) return false;
    var mode = curMode(st), m = mode === "swap" ? { t: "swap" } : sel.c >= 0 ? { t: mode, c: sel.c } : null; if (!m) return false;
    if (!api.act("move", m)) return false;
    sentStep = st.step; hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; sel = { step: st.step, mode: "drop", c: -1 };
    sendHover(-1, "drop");
    paintSel(st);
    return true;
  }
  hooks.pick = function (c) { return select(c); };
  hooks.mode = function (m) { return setMode(m); };
  hooks.confirm = function () { return confirm(); };
  hooks.state = function () { return { asking: live.asking, sel: { c: sel.c, mode: sel.mode }, step: hooks.last && hooks.last.step, sent: sentStep }; };

  P.definePhone(ID, {
    show: function (st, ask, api) {
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.col) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && st.cur === me && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking; live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.cur === me ? "Wait a moment…" : "Wait for your turn";
      if (sel.step !== st.step) { sel = { step: st.step, mode: "drop", c: -1 }; if (asking) { var lg0 = st.lg || {}; if (!(lg0.drop || []).length && (lg0.pop || []).length) sel.mode = "pop"; } }
      var root = document.getElementById("c4Root");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("c4Root"); bsig = ""; }
      var meEl = document.getElementById("c4Me"); if (meEl) meEl.className = "c4ph-me is-" + (me ? "y" : "r");
      root.style.setProperty("--W", st.W);
      // the board: rebuilt only when it changed
      var sg = JSON.stringify([st.W, st.H, st.col, st.fix, st.last && [st.last.c, st.last.r, st.last.kind], st.over ? st.lines : 0, st.over ? 1 : 0]);
      if (sg !== bsig) { bsig = sg; var cols = document.getElementById("c4Cols"); if (cols) cols.innerHTML = boardHTML(st); var nmEl = document.getElementById("c4Nums"), nh = "", nc; if (nmEl) { for (nc = 0; nc < st.W; nc++) nh += "<i>" + (nc + 1) + "</i>"; nmEl.innerHTML = nh; } }   // the column numbers under the board
      if (window.Connect4Photo && window.Connect4Photo.phone(document.getElementById("c4Bd"), st.W, st.H) && window.BGPhoto.cur !== "connect4") window.BGPhoto.page("connect4", "ph");   /* the photographed board (connect4/photo.js) */
      // who / what now
      var title, sub, isMe = st.cur === me;
      if (st.over) { title = st.winner === me ? "You win!" : st.winner >= 0 ? nameOf(st, st.winner) + " wins" : "A draw"; sub = st.winner < 0 ? "Nobody wins this one." : st.why === "keep" ? "Kept " + st.kept[st.winner] + " discs." : st.why === "four" ? "Connected " + (NUM[st.k] || st.k) + "." : "Won on discs kept."; }
      else if (st.cur < 0) { title = "Who goes first?"; sub = "Watch the TV."; }
      else if (asking) { title = st.phase === "put" ? "Put the disc back" : st.phase === "pop" ? "Pop a disc" : "Your move"; sub = st.phase === "put" ? "Pick a different column, then press the button." : st.phase === "pop" ? "Pick one of your bottom discs, then Pop." : "Pick a column, then press Drop."; }
      else if (isMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch your disc on the TV." : "One moment…"; }
      else { title = nameOf(st, st.cur) + "'s turn"; sub = st.pl && st.pl[st.cur] && st.pl[st.cur].cpu ? "The computer is playing." : st.pl && st.pl[st.cur] && st.pl[st.cur].away ? "Away: the computer plays." : "Watch the TV."; }
      var who = document.getElementById("c4Who"); if (who) who.classList.toggle("is-turn", asking);
      setText("c4Title", title); setText("c4Sub", sub);
      var pop10 = st.vid === "pop10";
      setText("c4Cnt", String(pop10 ? (st.kept ? st.kept[me] : 0) : (st.hand ? st.hand[me] : 0)));
      setText("c4CntL", pop10 ? "kept of " + st.target : (st.hand && st.hand[me] === 1 ? "disc left" : "discs left"));
      setHTML("c4Afk", st.afk ? api.afkHTML("c4Take") : "");
      var tk = document.getElementById("c4Take"); if (tk) tk.onclick = function () { api.take(); tk.disabled = true; };
      // the last event
      var ev = st.ev, evEl = document.getElementById("c4Ev");
      if (evEl) { evEl.className = "c4ph-ev" + (ev && ev.k === "win" ? " is-win" : ""); setText("c4EvT", ev && ev.t ? ev.t : st.ver); setText("c4EvS", ev && ev.t ? ev.s || "" : (st.line || "")); }
      paintSel(st);
      setText("c4Foot", st.ver + " · " + st.W + " x " + st.H + " · " + (pop10 ? "keep " + st.target : (NUM[st.k] || st.k) + " in a row") + (st.pop ? " · pop" : ""));
      fit();
    },
    reset: function () { if (window.BGPhoto && window.BGPhoto.cur === "connect4") window.BGPhoto.page(null); sel = { step: "", mode: "drop", c: -1 }; sentStep = ""; live = { asking: false }; bsig = ""; last = null; }
  });
})();
