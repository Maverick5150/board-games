/* BINGO in Party Mode: the phone side (firestick/games/README.md section 20; the TV side is games/bingo.js, the look of cards and balls is bingo/parts.js).
   The phone is a pair of hands and a pen. It holds YOUR cards (the TV sent only them: E.snapshot(G, seat) is the whole view), the last ball, the numbers called so far, a fixed BINGO! button and,
   when the game is between two games, a Next game button. Real time, no turns: tap a number to mark it (a dot, at once; the host confirms or refuses it in the next view), press BINGO! when your pattern is done.
   If your own marks do not show the pattern the first tap only asks "Not finished yet - call Bingo anyway?" and the second sends it (a false Bingo costs you, see the House rules).
   Nothing here decides anything: the host judges a claim by the balls this phone had seen (the claim says how many: n), the prize (g) and the game (r) it was for.
   BingoPhone (window.BingoPhone, module.exports) = the pure input state machine the node test drives: newInput, settle, tapCell, buttonOf, claimTap, statusOf, leftOf, showsPattern, merged, lockWords, cardSize, patName.
   Test hooks: window.__bingoph = {tap({card,cell}), claim(), confirm(), next(), tab(k), state(), sent, views, shows, input}. Text >= 12 px, targets >= 44 px (cells: 56x56 American card, 40x52 British ticket). */
(function (g) {
  "use strict";
  var BG0 = g.Bingo, E = BG0 && BG0.Engine;
  if (!E) return;
  var ROUNDPEN = 1000000000, LOCAL_TTL = 4500, CONF_MS = 6000;

  /* ---------- pure: the input state machine ---------- */
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function is90(o) { return !!o && o.version === "uk90"; }
  function newInput() { return { round: -1, maxCalls: 0, cur: 0, loc: {}, q: 0, pend: null, conf: -1, confAt: 0, cue: "", cueAt: 0, rvOpen: null, rvKey: "", rvAt: 0, tote: false, sent: 0 }; }
  function nextQ(inp, now) { inp.q = Math.max(inp.q + 1, Math.floor(now)); return inp.q; }
  function lockWords(pen, count) { if (!(pen > count)) return ""; return pen >= ROUNDPEN ? "out of the claims for this game" : "no claims for " + plural(pen - count, "more call"); }
  function patName(V, pat) {
    pat = pat || V.pat; var o = V.o;
    return pat === "line" ? (is90(o) ? "Line" : "Any line") : pat === "two" ? "Two lines" : pat === "house" ? "Full house" : pat === "corners" ? "Four corners" : E.patternName(pat);
  }
  /* settle(): a new view arrived (or time passed): forget what belongs to an older game, drop local marks the host has answered (shown or refused) or that never reached it */
  function settle(inp, V, now) {
    if (!V || V.me == null || V.me < 0 || !V.calls) return inp;
    var calls = V.calls.length;
    if (inp.round !== V.round || calls < inp.maxCalls) { inp.round = V.round; inp.loc = {}; inp.cur = 0; inp.conf = -1; inp.pend = null; inp.cue = ""; inp.maxCalls = 0; }
    inp.maxCalls = Math.max(inp.maxCalls, calls);
    var k, i, L;
    for (k in inp.loc) {
      L = inp.loc[k];
      for (i in L) if ((V.a != null && V.a >= L[i].q) || now - L[i].at > LOCAL_TTL) delete L[i];
      if (!Object.keys(L).length) delete inp.loc[k];
    }
    if (inp.cur >= V.cards.length) inp.cur = 0;
    if (inp.pend && !inp.pend.res && V.fb && V.fb.q === inp.pend.q) { inp.pend.res = V.fb; inp.pend.resAt = now; }
    if (inp.pend && now - inp.pend.at > 20000) inp.pend = null;
    if (inp.conf >= 0 && now - inp.confAt > CONF_MS) inp.conf = -1;
    return inp;
  }
  /* the card's marks as the player sees them: the host's (V.dbs) plus the ones just made here */
  function merged(V, inp, k) {
    var d = V.dbs[k].slice(), L = inp.loc[k] || {}, i; for (i in L) d[+i] = 1; return d;
  }
  function marksOf(V, inp, k) { var c = V.cards[k], d = merged(V, inp, k), mk = [], i; for (i = 0; i < c.length; i++) mk.push(c[i] === 0 ? 1 : (d[i] ? 1 : 0)); return mk; }
  function leftOf(V, inp, k) { return E.patternLeft(V.o, V.pat, V.cards[k], marksOf(V, inp, k)); }
  function showsPattern(V, inp, k) { return E.patternDone(V.o, V.pat, V.cards[k], marksOf(V, inp, k)); }
  function called(V, n) { return V.calls.indexOf(n) >= 0; }
  /* a tap on a number: {send} the daub message (or none), {cue} a gentle word */
  function tapCell(V, inp, k, i, now) {
    var out = { send: null, cue: "" }; if (!V || V.me < 0 || V.ph !== "play" || V.over) return out;
    var c = V.cards[k]; if (!c || !(i >= 0 && i < c.length)) return out;
    var n = c[i]; if (n === 0) return out;
    inp.cur = k; if (inp.conf >= 0 && inp.conf !== k) inp.conf = -1;
    if (merged(V, inp, k)[i]) return out;                                    // marked already: nothing (a daub twice is harmless)
    var q = nextQ(inp, now); (inp.loc[k] = inp.loc[k] || {})[i] = { q: q, at: now };
    out.send = { a: "d", k: k, i: i, n: V.calls.length, q: q }; inp.sent++;
    if (!called(V, n)) { out.cue = (E.letterOf(n, V.o) ? E.letterOf(n, V.o) + " " : "") + n + " has not been called yet. It is marked anyway."; inp.cue = out.cue; inp.cueAt = now; }
    return out;
  }
  /* the BINGO! button: mode go | ask | confirm | wait | locked | between | over | off */
  function buttonOf(V, inp, now) {
    var uk = is90(V && V.o), noun = uk ? "ticket" : "card", k = inp.cur, per = V && V.cards ? V.cards.length : 1;
    if (!V || V.me == null || V.me < 0) return { mode: "off", label: "BINGO!", sub: "", disabled: true };
    if (V.over) return { mode: "over", label: "Game over", sub: "", disabled: true };
    if (V.ph === "between") return { mode: "between", label: "Next game", sub: "Press when you are ready", disabled: false };
    var me = V.players[V.me], inWin = !!(V.cw && V.cw.seats.indexOf(V.me) >= 0);
    if (inWin || (inp.pend && !inp.pend.res && now - inp.pend.at < 4000)) return { mode: "wait", label: "Checking…", sub: "The caller is looking at your " + noun, disabled: true };
    if (me.locked || V.pen[V.me] > V.calls.length) return { mode: "locked", label: "Locked out", sub: lockWords(V.pen[V.me], V.calls.length), disabled: true };
    var lab = "BINGO!" + (per > 1 ? " on " + noun + " " + (k + 1) : "");
    if (inp.conf === k && now - inp.confAt < CONF_MS) return { mode: "confirm", label: "Not finished yet - call Bingo anyway?", sub: "Tap again to call it, or keep marking", disabled: false };
    if (showsPattern(V, inp, k)) return { mode: "go", label: lab, sub: "Your " + noun + " shows " + patName(V).toLowerCase(), disabled: false };
    return { mode: "ask", label: lab, sub: leftOf(V, inp, k) + " to go on this " + noun, disabled: false };
  }
  /* pressing it: returns {send, mode} (send = the claim message when this tap sends one) */
  function claimTap(V, inp, now, pt) {
    var b = buttonOf(V, inp, now), out = { send: null, mode: b.mode };
    if (b.mode === "ask") { inp.conf = inp.cur; inp.confAt = now; out.mode = "confirm"; return out; }
    if (b.mode === "go" || b.mode === "confirm") {
      var q = nextQ(inp, now); inp.pend = { q: q, k: inp.cur, at: now, res: null, resAt: 0 }; inp.conf = -1;
      out.send = { a: "c", k: inp.cur, n: V.calls.length, g: V.sg, r: V.round, q: q, pt: pt == null ? now : pt }; inp.sent++;
    }
    return out;
  }
  function namesOf(V, list) { return list.map(function (s) { return V.players[s] ? V.players[s].name : "Someone"; }); }
  function joinNames(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  /* what the status line says, in words (never a colour alone) */
  function statusOf(V, inp, now) {
    if (!V || V.me == null || V.me < 0) return "Waiting for the table…";
    var me = V.players[V.me], o = V.o, uk = is90(o), noun = uk ? "ticket" : "card";
    if (V.over) {
      var w = V.winners || [];
      return w.length ? (w.indexOf(V.me) >= 0 ? "You win" + (o.rounds > 1 ? " the series" : "") + "!" : joinNames(namesOf(V, w)) + (w.length > 1 ? " win" : " wins") + (o.rounds > 1 ? " the series." : ".")) : "All the numbers were called. Nobody won.";
    }
    if (V.ph === "between") return "Game " + V.round + " of " + o.rounds + " is over. " + (V.rv && V.rv.length ? joinNames(namesOf(V, V.rv.map(function (r) { return r.s; }))) + (V.rv.length > 1 ? " won it." : " won it.") : "Nobody won it.") + " Press Next game when you are ready.";
    var pr = inp.pend && inp.pend.res && now - inp.pend.resAt < 8000 ? inp.pend.res : null;
    if (pr && !pr.ok) return pr.text || "That claim was not accepted.";
    if (V.cw && V.cw.seats.length) { var nm = joinNames(namesOf(V, V.cw.seats)); return V.cw.seats.indexOf(V.me) >= 0 && V.cw.seats.length === 1 ? "You shouted BINGO! The caller is checking your " + noun + "." : nm + " shouted BINGO! The caller is checking."; }
    if (V.rv && V.rv.length && inp.rvAt && now - inp.rvAt < 7000) { var wn = V.rv.map(function (r) { return r.s; }); return (wn.indexOf(V.me) >= 0 ? "You won " : joinNames(namesOf(V, wn)) + " won ") + patName(V, V.rv[0].pat) + "! " + (V.stages.length > 1 && V.ph === "play" ? "The next prize is " + patName(V) + "." : ""); }
    if (me.locked || V.pen[V.me] > V.calls.length) return "You are locked out: " + lockWords(V.pen[V.me], V.calls.length) + ". Keep marking your numbers.";
    if (inp.cue && now - inp.cueAt < 3500) return inp.cue;
    if (!V.calls.length) return "Eyes down! The first ball is coming.";
    if (V.pz) return "The caller is paused. Take a breath.";
    return o.auto === "on" ? "Auto-daub is on: your numbers are marked for you. Press BINGO! when your pattern is done." : "Tap a number on your " + noun + " to mark it. Press BINGO! when your pattern is done.";
  }
  /* the size of a square: at least 56x56 (American) or 40x52 (British); the card grows a little on a wide phone */
  function cardSize(o, vw) {
    var uk = is90(o), avail = Math.max(0, (vw || 390) - 28);       // the page's side padding (12), the wrapper's (4) and the card's own (12)
    if (uk) { var cw = Math.max(40, Math.min(46, Math.floor(avail / 9))); return { cw: cw, ch: 52, fs: 20, gap: 0 }; }
    var c = Math.max(56, Math.min(68, Math.floor((avail - 16) / 5))); return { cw: c, ch: c, fs: Math.round(c * 0.44), gap: 4 };
  }
  var P = { ROUNDPEN: ROUNDPEN, LOCAL_TTL: LOCAL_TTL, CONF_MS: CONF_MS, newInput: newInput, settle: settle, merged: merged, marksOf: marksOf, leftOf: leftOf, showsPattern: showsPattern, tapCell: tapCell, buttonOf: buttonOf,
    claimTap: claimTap, statusOf: statusOf, lockWords: lockWords, cardSize: cardSize, patName: patName, joinNames: joinNames, namesOf: namesOf, nextQ: nextQ };
  g.BingoPhone = P;
  if (typeof module !== "undefined" && module.exports) module.exports = P;
  var PG = g.PartyGames, PARTS = BG0.Parts;
  if (!PG || !PARTS || typeof document === "undefined") return;

  /* ---------- the page ---------- */
  var ID = "bingo", inp = newInput(), V = null, curApi = null, root = null, tickT = 0, downAt = 0, lastShowAt = 0, built = {};
  var hooks = g.__bingoph = { sent: [], views: 0, last: null, input: inp, errors: 0, pongs: 0 };
  function epoch() { return (g.performance && performance.timeOrigin && performance.now) ? performance.timeOrigin + performance.now() : Date.now(); }
  function calm() { try { return document.documentElement.getAttribute("data-effects") === "reduced" || (g.matchMedia && g.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var ACC = 'html[data-pgame="bingo"],html[data-game="bingo"]{--accent:#cf47dc;--accent-bright:#fbaaff;--accent-deep:#361c38;--accent-ink:#1d151e;--accent-text:#e666f1;--accent-paper:#76417a;--accent-glow:rgba(207,71,220,.3)}';
  var CSS = ACC + "\n" + [
    ".bph{box-sizing:border-box;width:auto;max-width:none;align-self:stretch;margin:0 calc(var(--gutter,1rem) * -1);padding:0 6px calc(6.4rem + env(safe-area-inset-bottom,0px));display:grid;gap:.5rem;text-align:left;color:var(--text-1);touch-action:manipulation;user-select:none;-webkit-user-select:none;align-self:center}",
    ".bph-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.6rem;align-items:center;min-height:2.75rem}",
    ".bph-tok{width:2.5rem;height:2.5rem;border-radius:50%;display:grid;place-items:center;font:800 1.125rem/1 var(--font-ui);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1,#0b0a12)}",
    ".bph-top h1{margin:0;font:400 1.125rem/1.15 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".bph-top p{margin:.1rem 0 0;font:var(--fw-body,500) .8125rem/1.25 var(--font-ui);color:var(--text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".bph-call{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.8rem;align-items:center;padding:.5rem .7rem;border-radius:var(--r-md,14px);background:radial-gradient(120% 120% at 30% 20%,#4b1f56 0,#2a1233 62%,#150819 100%);box-shadow:inset 0 0 0 1.5px rgba(240,212,138,.4)}",
    ".bph-big{font-size:84px;width:1em;height:1em;display:block;position:relative;line-height:0}",
    ".bph-big>.bgp-ball{display:block}",
    ".bph-big.is-empty .bgp-ball{opacity:.2;filter:grayscale(1)}",
    ".bph-big .bph-eyes{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font:700 .2em/1.05 var(--font-display);color:#f0d48a}",
    ".bph-ct{min-width:0;display:grid;gap:.35rem}",
    ".bph-cnt{margin:0;font:var(--fw-ui-strong,700) 1rem/1.2 var(--font-ui);color:var(--text-1)}",
    ".bph-cnt small{display:block;font:var(--fw-ui,500) .8125rem/1.25 var(--font-ui);color:var(--text-2)}",
    ".bph-last{display:flex;gap:6px;align-items:center;min-height:42px}",
    ".bph-last .bgp-ball{font-size:40px}",
    ".bph-last .bph-ls{font:600 .8125rem/1 var(--font-ui);color:var(--text-2);margin-right:2px}",
    ".bph-last .bgp-ball__l{display:none}",   /* the 7.6 px letter over each earlier number (its colour already tells the column), as on the solo page */
    ".bph-st{margin:0;height:3.9rem;display:flex;align-items:center;padding:.4rem .7rem;border-radius:var(--r-md,14px);background:var(--ink-2,#151930);box-shadow:var(--well-edge,inset 0 0 0 1px rgba(255,255,255,.1));font:var(--fw-ui-strong,700) .9375rem/1.3 var(--font-ui);color:var(--text-1);overflow:hidden}",
    ".bph-st span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
    ".bph-st.is-bad{box-shadow:inset 0 0 0 2px #ff8a78;background:#3a1218}",
    ".bph-st.is-good{box-shadow:inset 0 0 0 2px var(--accent-bright);background:var(--accent-deep)}",
    ".bph-tabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px}",
    ".bph-tab{min-height:48px;padding:.2rem .15rem;border:0;border-radius:10px;background:var(--ink-2,#151930);box-shadow:inset 0 0 0 1.5px var(--line-1,#2c3158);color:var(--text-1);font:var(--fw-ui-strong,700) .8125rem/1.15 var(--font-ui);display:grid;align-content:center;justify-items:center;cursor:pointer}",
    ".bph-tab small{display:block;font:var(--fw-ui,500) .75rem/1.15 var(--font-ui);color:var(--text-2)}",
    ".bph-tab[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);box-shadow:inset 0 0 0 2px var(--accent-bright)}",
    ".bph-tab[aria-pressed=true] small{color:var(--accent-ink)}",
    ".bph-tab.is-ready small{color:var(--accent-bright);font-weight:800}.bph-tab.is-ready[aria-pressed=true] small{color:var(--accent-ink)}",
    ".bph-tab:focus-visible,.bph-bingo:focus-visible,.bph-tg:focus-visible,.bph-c:focus-visible{outline:3px solid var(--accent-bright);outline-offset:2px}",
    ".bph-cards{display:grid;gap:8px;justify-items:center;min-width:0}",
    ".bph-cw{max-width:100%;overflow-x:auto;overflow-y:visible;border-radius:12px;padding:2px;-webkit-overflow-scrolling:touch}",
    ".bph-cw.is-cur{box-shadow:0 0 0 2px var(--accent-bright)}",
    ".bph-cw .bgp-card{max-width:none}",
    ".bph-cw .bgp-uk{--gap:0px;border-radius:8px}",
    ".bph-cw .bgp-uk .bgp-c{border-radius:0;box-shadow:inset 0 0 0 1.5px rgba(60,40,10,.3)}",
    ".bph-cw .bgp-c[aria-label]{touch-action:manipulation}",
    ".bph-tg{display:flex;align-items:center;justify-content:space-between;gap:.5rem;width:100%;min-height:48px;padding:.35rem .8rem;border:0;border-radius:var(--r-md,14px);background:var(--ink-2,#151930);box-shadow:inset 0 0 0 1px var(--line-1,#2c3158);color:var(--text-1);font:var(--fw-ui-strong,700) .9375rem/1.2 var(--font-ui);cursor:pointer;text-align:left}",
    ".bph-tg small{font:var(--fw-ui,500) .8125rem/1.2 var(--font-ui);color:var(--text-2)}",
    ".bph-pan{padding:.5rem;border-radius:var(--r-md,14px);background:radial-gradient(120% 120% at 30% 20%,#4b1f56 0,#2a1233 62%,#150819 100%);box-shadow:inset 0 0 0 1.5px rgba(240,212,138,.35);overflow:hidden}",
    ".bph-pan[hidden]{display:none}",
    ".bph-pan .bgp-tote{--tc:25px;--tf:12px;gap:2px}.bph-pan .bgp-tote .bgp-tr{gap:2px}.bph-pan .bgp-tote.is-90{--tc:26px}",
    ".bph-pan .bgp-t{border-radius:5px;font-size:12px}",
    ".bph-rv{display:grid;gap:.4rem;justify-items:center}",
    ".bph-rv h2{margin:0;font:400 1.0625rem/1.2 var(--font-display);color:#f0d48a;text-align:center}",
    ".bph-rvc{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}",
    ".bph-rvc .bgp-card{padding:4px;border-radius:8px}",
    ".bph-rvc p{margin:.2rem 0 0;text-align:center;font:700 .8125rem/1.2 var(--font-ui);color:var(--text-1)}",
    ".bph-end{padding:.7rem;border-radius:var(--r-md,14px);background:var(--ink-2,#151930);box-shadow:inset 0 0 0 1px var(--line-1,#2c3158)}",
    ".bph-end h2{margin:0 0 .4rem;font:400 1.25rem/1.2 var(--font-display);color:var(--gold-100,#f3d58a)}",
    ".bph-end ol{list-style:none;margin:0;padding:0;display:grid;gap:4px}",
    ".bph-end li{display:flex;justify-content:space-between;gap:.5rem;padding:.35rem .6rem;border-radius:10px;background:rgba(255,255,255,.07);font:700 .9375rem/1.2 var(--font-ui)}",
    ".bph-end li.is-me{background:var(--accent);color:var(--accent-ink)}",
    ".bph-bar{position:fixed;left:0;right:0;bottom:0;z-index:30;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));background:linear-gradient(to top,rgba(11,10,18,.96) 62%,rgba(11,10,18,0));display:flex;justify-content:center;pointer-events:none}",
    ".bph-bingo{pointer-events:auto;width:100%;max-width:32rem;min-height:4.5rem;padding:.4rem .9rem;border:0;border-radius:18px;display:grid;align-content:center;justify-items:center;gap:.1rem;font:var(--fw-display,800) 1.5rem/1.1 var(--font-display);background:var(--accent);color:var(--accent-ink);box-shadow:0 .3rem 1rem rgba(0,0,0,.5),inset 0 0 0 3px var(--accent-bright);cursor:pointer;text-align:center}",
    ".bph-bingo small{display:block;font:var(--fw-ui-strong,700) .8125rem/1.2 var(--font-ui)}",
    ".bph-bingo.is-ask{background:var(--accent-paper);color:#fff;box-shadow:0 .3rem 1rem rgba(0,0,0,.5),inset 0 0 0 3px rgba(255,255,255,.55)}",
    ".bph-bingo.is-confirm{background:#f2b705;color:#241a00;box-shadow:0 .3rem 1rem rgba(0,0,0,.5),inset 0 0 0 3px #fff3b0;font-size:1.0625rem}",
    ".bph-bingo.is-wait,.bph-bingo.is-locked,.bph-bingo.is-over{background:#33344a;color:#d9d6e8;box-shadow:0 .3rem 1rem rgba(0,0,0,.5),inset 0 0 0 2px #55577a;cursor:default}",
    ".bph-bingo.is-between{background:var(--accent-bright);color:var(--accent-ink)}",
    ".bph-bingo:active:not(:disabled){transform:scale(.98)}",
    ".bph .afk{margin:0}",
    "@media (orientation:landscape) and (max-height:520px){.bph{max-width:62rem;grid-template-columns:19rem minmax(0,1fr);grid-template-areas:'top tabs' 'call cards' 'st cards' 'rv cards' 'tg cards' 'pan cards' 'end cards';align-items:start;column-gap:.7rem}.bph-top{grid-area:top}.bph-call{grid-area:call}.bph-st{grid-area:st}.bph-tabs{grid-area:tabs}.bph-cards{grid-area:cards}.bph-rv-w{grid-area:rv}.bph-tgw{grid-area:tg}.bph-pan{grid-area:pan}.bph-end{grid-area:end}.bph-big{font-size:72px}}",
    "@media (prefers-reduced-motion:reduce){.bph *{animation:none !important;transition:none !important}}"
  ].join("\n");
  function injectCSS() { if (document.getElementById("bph-css")) return; var st = document.createElement("style"); st.id = "bph-css"; st.textContent = CSS; document.head.appendChild(st); }
  function $(id) { return document.getElementById(id); }
  function setText(id, t) { var el = $(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = $(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function send(d) { if (!curApi) return; hooks.sent.push(JSON.parse(JSON.stringify(d))); if (hooks.sent.length > 300) hooks.sent.shift(); try { curApi.view(d); } catch (e) { hooks.errors++; } }

  function skeleton() {
    return '<div class="bph" id="bph" data-bph>' +
      '<div class="bph-top"><span class="bph-tok" id="bphTok" aria-hidden="true"></span><div style="min-width:0"><h1 id="bphName"></h1><p id="bphSub"></p></div><span id="bphPat" aria-hidden="true"></span></div>' +
      '<div id="bphAfk"></div>' +
      '<section class="bph-call" aria-label="The caller"><div class="bph-big is-empty" id="bphBig"></div><div class="bph-ct"><p class="bph-cnt" id="bphCnt"></p><div class="bph-last" id="bphLast" aria-label="The last four balls"></div></div></section>' +
      '<p class="bph-st" id="bphSt" role="status" aria-live="polite"><span id="bphStT"></span></p>' +
      '<div class="bph-rv-w" id="bphRvW"></div>' +
      '<div class="bph-tabs" id="bphTabs" role="group" aria-label="Your cards"></div>' +
      '<div class="bph-cards" id="bphCards"></div>' +
      '<div class="bph-tgw"><button type="button" class="bph-tg" id="bphTg" aria-expanded="false" aria-controls="bphPan"><span id="bphTgT">Called numbers</span><small id="bphTgS">Show</small></button></div>' +
      '<div class="bph-pan" id="bphPan" hidden></div>' +
      '<div class="bph-end" id="bphEnd" hidden></div>' +
      '<div class="bph-bar"><button type="button" class="bph-bingo" id="bphBingo"><span id="bphBL">BINGO!</span><small id="bphBS"></small></button></div></div>';
  }
  function dotOf(api) { return api.hex ? api.hex() : "#cf47dc"; }
  function drawBall(el, n, o, animate) {
    if (!el) return; var key = n + ":" + o.version; if (el._k === key) return; el._k = key; el.innerHTML = "";
    var empty = !n; el.classList.toggle("is-empty", empty);
    el.appendChild(PARTS.ball(n || (is90(o) ? 90 : 38), o, {}));
    if (empty) { var e = document.createElement("span"); e.className = "bph-eyes"; e.innerHTML = "Eyes<br>down"; el.appendChild(e); }
    else if (animate && !calm() && el.firstChild.animate) { try { el.firstChild.animate([{ transform: "translateY(-70%) scale(.5) rotate(-120deg)", opacity: 0 }, { transform: "translateY(4%) scale(1.06) rotate(8deg)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 520, easing: "ease-out" }); } catch (e2) { } }
  }
  function drawCards(api) {
    var o = V.o, uk = is90(o), host = $("bphCards"), per = V.cards.length, k, shown = uk ? V.cards.map(function (c, i) { return i; }) : [inp.cur], sz = cardSize(o, window.innerWidth || 390), dot = dotOf(api);
    var sig = (uk ? "u" : "a") + per + ":" + shown.join() + ":" + sz.cw + ":" + dot + ":" + V.round + ":" + shown.map(function (kk) { return V.cards[kk].join(","); }).join("|");
    if (host._sig !== sig) {
      host._sig = sig; host.innerHTML = "";
      shown.forEach(function (kk) {
        var wrap = document.createElement("div"); wrap.className = "bph-cw"; wrap.setAttribute("data-k", kk);
        var card = PARTS.card(o, { numbers: V.cards[kk], daubs: merged(V, inp, kk), cw: sz.cw, ch: sz.ch, fs: sz.fs, dot: dot, label: (uk ? "Ticket " : "Card ") + (kk + 1), onTap: function (i, n, el) { onCell(kk, i, n, el); } });
        if (uk) card.style.setProperty("--gap", "0px"); else card.style.setProperty("--gap", sz.gap + "px");
        wrap.appendChild(card); host.appendChild(wrap);
      });
    }
    Array.prototype.forEach.call(host.querySelectorAll(".bph-cw"), function (wrap) {
      var kk = +wrap.getAttribute("data-k"), card = wrap.firstChild, d = merged(V, inp, kk), cells = card.querySelectorAll(".bgp-c");
      wrap.classList.toggle("is-cur", uk && per > 1 && kk === inp.cur);
      Array.prototype.forEach.call(cells, function (cell) {
        var i = +cell.getAttribute("data-i"), want = V.cards[kk][i] === 0 ? !uk : !!d[i], has = cell.classList.contains("is-daub");
        if (want !== has) PARTS.cardMark(card, i, want);
      });
    });
  }
  function onCell(k, i, n, el) {
    if (!V) return; var now = epoch(), r = tapCell(V, inp, k, i, now);
    if (r.send) { send(r.send); if (el && !calm()) { } }
    render();
    if (!r.send && el && V.ph === "play" && !calm()) { try { el.classList.remove("is-nope"); void el.offsetWidth; } catch (e) { } }
  }
  function tabHTML(k) {
    var noun = is90(V.o) ? "Ticket" : "Card", left = leftOf(V, inp, k);
    return '<button type="button" class="bph-tab' + (left === 0 ? " is-ready" : "") + '" data-k="' + k + '" aria-pressed="' + (inp.cur === k) + '">' + noun + " " + (k + 1) + "<small>" + (left === 0 ? "Bingo?" : left + " to go") + "</small></button>";
  }
  function drawTabs() {
    var tabs = $("bphTabs"), per = V.cards.length, h = ""; if (per < 2) { tabs.hidden = true; tabs.innerHTML = ""; tabs._h = ""; return; }
    tabs.hidden = false; for (var k = 0; k < per; k++) h += tabHTML(k);
    if (tabs._h !== h) { tabs._h = h; tabs.innerHTML = h; Array.prototype.forEach.call(tabs.querySelectorAll(".bph-tab"), function (b) { b.onclick = function () { var kk = +b.getAttribute("data-k"); inp.cur = kk; inp.conf = -1; render(); if (is90(V.o)) { var w = document.querySelector('.bph-cw[data-k="' + kk + '"]'); if (w && w.scrollIntoView) { try { w.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); } catch (e) { } } } }; }); }
  }
  function drawRv(api) {
    var w = $("bphRvW"), rv = V.rv && V.rv.length ? V.rv : null, key = rv ? rv.map(function (r) { return r.s + "/" + r.card + "/" + r.stage; }).join(",") + ":" + V.round : "";
    if (key && key !== inp.rvKey) { inp.rvKey = key; inp.rvAt = epoch(); inp.rvOpen = null; }
    if (!rv) { inp.rvKey = ""; w.innerHTML = ""; w._h = ""; return; }
    var now = epoch(), open = inp.rvOpen != null ? inp.rvOpen : (V.ph !== "play" || now - inp.rvAt < 9000);
    var sz = is90(V.o) ? { cw: 28, ch: 34, fs: 14 } : { cw: rv.length > 1 ? 40 : 46, ch: rv.length > 1 ? 40 : 46, fs: 18 };
    var sig = key + ":" + open + ":" + V.calls.length;
    if (w._h === sig) return; w._h = sig; w.innerHTML = "";
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "bph-tg"; btn.setAttribute("aria-expanded", String(open));
    btn.innerHTML = "<span>" + esc(joinNames(namesOf(V, rv.map(function (r) { return r.s; })))) + (rv.length > 1 ? " won " : " won ") + esc(patName(V, rv[0].pat)) + "</span><small>" + (open ? "Hide" : "Show the winning " + (is90(V.o) ? "ticket" : "card")) + "</small>";
    btn.onclick = function () { inp.rvOpen = !open; w._h = ""; render(); }; w.appendChild(btn);
    if (open) {
      var box = document.createElement("div"); box.className = "bph-rv bph-pan"; var cs = document.createElement("div"); cs.className = "bph-rvc";
      var flags = PARTS.callFlags(V.o, V.calls);
      rv.slice(0, 3).forEach(function (r) {
        var d = r.nums.map(function (x) { return x > 0 && flags[x] ? 1 : 0; }), item = document.createElement("div");
        item.appendChild(PARTS.card(V.o, { numbers: r.nums, daubs: d, hl: PARTS.winCells(V.o, r.pat, r.nums, flags), cw: sz.cw, ch: sz.ch, fs: sz.fs, dot: V.players[r.s] ? (api.hex ? hexOfSeat(r.s) : "#cf47dc") : "#cf47dc", label: (V.players[r.s] ? V.players[r.s].name : "Someone") + "'s winning card" }));
        var p = document.createElement("p"); p.textContent = (V.players[r.s] ? V.players[r.s].name : "Someone") + (r.pts ? " · " + plural(r.pts, "point") : ""); item.appendChild(p); cs.appendChild(item);
      });
      box.appendChild(cs); w.appendChild(box);
    }
  }
  var COLHEX = { red: "#e23b3b", blue: "#2b7be0", green: "#27a758", yellow: "#eec21b", orange: "#f08a24", purple: "#a65bd6", teal: "#19b5b0", pink: "#e46aa4" };
  function hexOfSeat(s) { var p = V && V.players[s]; return p && COLHEX[p.color] ? COLHEX[p.color] : "#cf47dc"; }
  function drawEnd() {
    var el = $("bphEnd"); if (!V.over) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; var w = V.winners || [], uk = is90(V.o);
    var h = "<h2>" + esc(statusOf(V, inp, epoch())) + "</h2><ol>";
    V.standings.forEach(function (r) { var p = V.players[r.s]; h += '<li class="' + (r.s === V.me ? "is-me" : "") + '"><span>' + r.place + ". " + esc(p ? p.name : "?") + '</span><span>' + (uk ? plural(p.pts, "point") : plural(p.wins, "game") + " won") + "</span></li>"; });
    h += "</ol>"; if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function render(fromTick) {
    if (!V || !curApi || !root || !root.isConnected) return;
    var api = curApi, now = epoch(), o = V.o, uk = is90(o);
    settle(inp, V, now);
    var me = V.players[V.me], hex = hexOfSeat(V.me);
    root.style.setProperty("--seat", hex);
    var tk = $("bphTok"); if (tk && tk._k !== hex + me.name) { tk._k = hex + me.name; tk.style.background = hex; tk.style.color = PARTS.contrastInk(hex); tk.textContent = (me.name || "?").trim().charAt(0).toUpperCase(); }
    setText("bphName", me.name);
    var pts = uk ? E.pointsOf(o, V.pat) : 1;
    var sub = (o.rounds > 1 ? "Game " + V.round + " of " + o.rounds + " · " : "") + (uk && V.stages.length > 1 ? "Prize " + (V.sg + 1) + " of " + V.stages.length + ": " : "") + patName(V) + (uk ? " · " + plural(pts, "point") : "");
    setText("bphSub", sub);
    var pat = $("bphPat"), pk = V.pat + o.version; if (pat && pat._k !== pk) { pat._k = pk; pat.innerHTML = ""; pat.appendChild(PARTS.pattern(o, V.pat, { px: 8 })); }
    setHTML("bphAfk", V.afk ? api.afkHTML("bphTake") : ""); var tb = $("bphTake"); if (tb) tb.onclick = function () { api.take(); tb.disabled = true; };
    // the caller
    var last = V.calls.length ? V.calls[V.calls.length - 1] : 0, big = $("bphBig"), animate = big && big._n !== undefined && big._n !== last && last > 0; big._n = last;
    drawBall(big, last, o, animate);
    setHTML("bphCnt", esc(last ? "Ball " + V.calls.length + " of " + V.M : "No ball yet") + "<small>" + esc(last ? (V.M - V.calls.length) + " left" : V.M + " balls in the cage") + "</small>");
    var prev = V.calls.slice(Math.max(0, V.calls.length - 5), V.calls.length - 1).reverse(), lk = prev.join(",") + o.version, ll = $("bphLast");
    if (ll._k !== lk) { ll._k = lk; ll.innerHTML = ""; if (prev.length) { var lb = document.createElement("span"); lb.className = "bph-ls"; lb.textContent = "Before:"; ll.appendChild(lb); } prev.forEach(function (n) { ll.appendChild(PARTS.ball(n, o, {})); }); }
    // the words
    var st = statusOf(V, inp, now), stEl = $("bphSt"), pr = inp.pend && inp.pend.res && now - inp.pend.resAt < 8000 ? inp.pend.res : null;
    setText("bphStT", st); stEl.classList.toggle("is-bad", !!(pr && !pr.ok) || !!(me.locked)); stEl.classList.toggle("is-good", !!(V.cw && V.cw.seats.length) || !!(V.rv && V.rv.some(function (r) { return r.s === V.me; }) && inp.rvAt && now - inp.rvAt < 7000));
    drawRv(api);
    // the cards
    var plays = !V.over;
    $("bphCards").hidden = !plays || !V.cards.length; $("bphTabs").hidden = !plays;
    if (plays && V.cards.length) { drawTabs(); drawCards(api); }
    // the called numbers panel
    var pan = $("bphPan"), tg = $("bphTg"); pan.hidden = !inp.tote; tg.setAttribute("aria-expanded", String(!!inp.tote));
    setText("bphTgT", "Called numbers (" + V.calls.length + " of " + V.M + ")"); setText("bphTgS", inp.tote ? "Hide" : "Show");
    if (inp.tote) {
      if (!pan.firstChild || pan._o !== o.version) { pan._o = o.version; pan.innerHTML = ""; pan.appendChild(PARTS.tote(o, { called: V.calls, latest: last })); }
      else PARTS.toteUpdate(pan.firstChild, V.calls, last);
    }
    drawEnd();
    // the BINGO! button
    var b = buttonOf(V, inp, now), bt = $("bphBingo"); bt.className = "bph-bingo is-" + b.mode; bt.disabled = !!b.disabled; bt.hidden = b.mode === "over"; setText("bphBL", b.label); setText("bphBS", b.sub); bt.setAttribute("aria-label", b.label + (b.sub ? ". " + b.sub : ""));
    hooks.last = { mode: b.mode, label: b.label, sub: b.sub, status: st };
  }
  function onBingo() {
    if (!V) return; var now = epoch(), b = buttonOf(V, inp, now);
    if (b.mode === "between") { send({ a: "n" }); render(); return; }
    var pt = downAt && now - downAt < 3000 ? downAt : now; downAt = 0;
    var r = claimTap(V, inp, now, pt); if (r.send) send(r.send); render();
  }
  function bind(api) {
    root = $("bph"); if (!root || root._bound) return; root._bound = true;
    var bt = $("bphBingo"); bt.addEventListener("pointerdown", function () { downAt = epoch(); }); bt.addEventListener("click", onBingo);
    $("bphTg").onclick = function () { inp.tote = !inp.tote; render(); };
  }
  function pong(api, ping) { if (!ping || ping.id == null) return; hooks.pongs++; try { api.view({ a: "p", id: ping.id, pt: epoch() }); } catch (e) { hooks.errors++; } }

  hooks.tap = function (o) { if (!V) return false; var el = document.querySelector('.bph-cw[data-k="' + (o.card || 0) + '"] .bgp-c[data-i="' + o.cell + '"]') || document.querySelector('.bph-cw .bgp-c[data-i="' + o.cell + '"]'); if (!el) { onCell(o.card || 0, o.cell, V.cards[o.card || 0][o.cell], null); return true; } el.click(); return true; };
  hooks.claim = function () { var b = $("bphBingo"); if (b) b.click(); return hooks.last && hooks.last.mode; };
  hooks.confirm = function () { var b = $("bphBingo"); if (b) b.click(); return hooks.last && hooks.last.mode; };
  hooks.next = function () { var b = $("bphBingo"); if (b) b.click(); };
  hooks.tab = function (k) { inp.cur = k; inp.conf = -1; render(); };
  hooks.state = function () { return { V: V, input: inp, last: hooks.last }; };
  hooks.shows = function (k) { return V ? showsPattern(V, inp, k == null ? inp.cur : k) : false; };
  hooks.fresh = function () { return epoch(); };

  PG.definePhone(ID, {
    show: function (st, ask, api) { if (window.BingoPhoto && window.BingoPhoto.on() && window.BGPhoto.cur !== "bingo") window.BingoPhoto.page("ph");
      injectCSS(); curApi = api;
      if (st && st.ping != null && st.me == null) { pong(api, st.ping); return; }          // a clock measurement: answered, nothing redrawn
      if (!st || st.me == null || st.me < 0 || !st.cards) return;
      V = st; hooks.views++;
      root = $("bph"); var m = api.main;
      if (!root || !m.contains(root)) { api.put(skeleton()); root = $("bph"); bind(api); }
      else bind(api);
      render();
      if (!tickT) tickT = setInterval(function () { if (V && root && root.isConnected) render(true); else { clearInterval(tickT); tickT = 0; } }, 700);
    },
    reset: function () { if (window.BGPhoto && window.BGPhoto.cur === "bingo") window.BGPhoto.page(null); clearInterval(tickT); tickT = 0; V = null; inp = newInput(); hooks.input = inp; root = null; downAt = 0; }
  });
  try { document.addEventListener("visibilitychange", function () { if (!document.hidden && curApi && V) { try { curApi.view({ a: "hi" }); } catch (e) { } } }); } catch (e) { }
})(typeof window !== "undefined" ? window : globalThis);
