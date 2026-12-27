/* GUESS WHO in Party Mode: the phone side (firestick/games/README.md section 19; the TV side is games/guesswho.js, which holds the rules, the computers and the table).
   This phone NEVER holds a game: it gets one view, built on the TV from the engine's snapshot for THIS seat (GuessWhoParty.phoneView): its own secret person, its own flipped
   faces and the public question log, and nothing of the other seat's secret, flips or pick, no seed, no RNG state. The engine file is loaded here only for its data
   (the cast, the 21 questions, qParse for a joined question's sentence); faces.js draws the cast; no game is ever created on a phone.
   ONE BIG BOARD of faces (6 x 4 for 24 faces, 5 x 4 for 20, 4 x 4 for 16; a face is about 54 px wide on a 360 px phone, its name 12 px under it) is used for everything:
   PICK (House pick:"choose"): tap a face, the big button says "My person is Dov", then "Waiting for the other player". The secret person is always shown as a small "Your person" card.
   ASK: the question menu is grouped (Woman or man, Hair colour, Hair style, Eyes, Looks); a tap SELECTS a question, the big button at the bottom says "Ask: Does your person wear glasses?"
     and is the only thing that asks; a question already asked is disabled and shows its answer. With House ask:"pair" a second page joins two questions: A, AND / OR, B, then the whole
     sentence on the big button. A SEPARATE path guesses: the "Guess who" tab, tap a face, the big button says "Guess: Is it Dov? A wrong guess loses the game" (or "you lose your next
     turn"), and a SECOND confirm ("Yes, guess Dov") sends it, because a wrong guess can end the game.
   FLIP (House flips:"hand"): the answer in big words ("YES, glasses"), the board turns into a flip board: a tap puts a face on the pile to flip down (a cross) or takes it back, "Flip down
     the ones that are ruled out" fills the pile from the answers (the TV's own suggestion), "Done" sends ONE flip move. Faces already flipped down stay down (a card back).
   Out of turn the board is read-only: "Sam is asking..." with the public log open. Game over / between games: both secret people, the winner, why, the series; Next game.
   Unsent local input (a selected question, face, pile) belongs to one ask (its `step`): a new ask or a reloaded page forgets it, by design.
   GuessWhoPhone (window.GuessWhoPhone, module.exports) holds the pure input state machine the node test checks against the engine. Test hooks: window.__gwph. */
(function (g) {
  "use strict";
  var E = g.GuessWho && g.GuessWho.Engine;
  if (!E && typeof require === "function") { try { E = require("../../guesswho/engine.js"); } catch (e) { E = null; } }
  if (!E) return;

  /* ================= pure helpers: the input state machine (no DOM) ================= */
  var BOOLSHORT = { glasses: "glasses", hat: "a hat", beard: "a beard", moustache: "a moustache", rosy: "rosy cheeks", earrings: "earrings", bignose: "a big nose", freckles: "freckles" };
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function shortOf(attr, val) {
    if (attr === "gender") return "a woman";
    if (attr === "hair") return val === "bald" ? "bald" : val + " hair";
    if (attr === "style") return val + " hair";
    if (attr === "eyes") return val + " eyes";
    return BOOLSHORT[attr] || String(attr);
  }
  var GROUPS = [{ id: "gender", title: "Woman or man", attrs: ["gender"] }, { id: "hair", title: "Hair colour", attrs: ["hair"] }, { id: "style", title: "Hair style", attrs: ["style"] },
    { id: "eyes", title: "Eyes", attrs: ["eyes"] }, { id: "looks", title: "Looks", attrs: E.BOOLS.slice() }];
  function qk(attr, val) { return attr + "|" + val; }
  function qKeyOf(q) { var r = E.qParse({ ask: "pair" }, q); return r.ok ? r.key : ""; }
  function nameOf(id) { return E.NAMES[id] || ""; }
  /* the answer in short words: "YES, glasses" / "NO, not glasses"; a joined question: "YES: glasses and a hat" / "NO: not both glasses and a hat" */
  function answerWords(q, yes) {
    if (!q) return "";
    if (q.op) {
      var a = shortOf(q.a.attr, q.a.val), b = shortOf(q.b.attr, q.b.val);
      return q.op === "and" ? (yes ? "YES: both " + a + " and " + b : "NO: not both " + a + " and " + b) : (yes ? "YES: " + a + " or " + b : "NO: neither " + a + " nor " + b);
    }
    return yes ? "YES, " + shortOf(q.attr, q.val) : "NO, not " + shortOf(q.attr, q.val);
  }
  function modeOf(v) {
    if (!v) return "wait";
    if (v.over) return "over";
    if (v.btw) return "between";
    if (v.ph === "pick") return v.mine.picked ? "waitpick" : "pick";
    if (v.cur === v.me) return v.ph === "flip" ? "flip" : v.ph === "ask" ? "ask" : "wait";
    return "wait";
  }
  function askedMap(v) {   // the questions THIS seat has asked: key -> answer (the public log, own entries)
    var m = {}; (v.qlog || []).forEach(function (e) { if (e.s === v.me) { var k = qKeyOf(e.q); if (k) m[k] = e.a; } }); return m;
  }
  function newInput(v) {
    var S = { me: v.me, view: v, mode: modeOf(v), sub: "ask", pick: null, q: null, pairMode: false, pair: { a: null, op: "and", b: null }, guess: null, confirm: false, flips: [], look: null, msg: "" };
    if (S.mode === "ask" && v.asksLeft === 0) S.sub = "guess";
    return S;
  }
  function syncInput(S, v) { S.view = v; S.mode = modeOf(v); return S; }
  /* the questions that can be tapped now: the un-asked menu ones; when joining two (pair mode) any menu question, an asked one too (only the same JOINED question twice is refused) */
  function askable(S) {
    var o = {}, lg = S.view.lg || {};
    if (S.pairMode && lg.pair) lg.pair.from.forEach(function (q) { o[qk(q[0], q[1])] = 1; });
    else (lg.ask || []).forEach(function (q) { o[qk(q[0], q[1])] = 1; });
    return o;
  }
  function canPair(S) { return !!(S.view.lg && S.view.lg.pair); }
  function setSub(S, sub) { if (S.mode !== "ask") return false; if (sub === "ask" && S.view.asksLeft === 0) { S.msg = "You have used all your questions: guess."; return false; } S.sub = sub === "guess" ? "guess" : "ask"; S.guess = null; S.confirm = false; S.msg = ""; return true; }
  function setPairMode(S, on) { if (S.mode !== "ask" || S.sub !== "ask") return false; if (on && !canPair(S)) return false; S.pairMode = !!on; S.q = null; S.pair = { a: null, op: S.pair.op, b: null }; S.msg = ""; return true; }
  function setOp(S, op) { if (op !== "and" && op !== "or") return false; S.pair.op = op; return true; }
  function chooseQ(S, attr, val) {
    if (S.mode !== "ask" || S.sub !== "ask") return false;
    var k = qk(attr, val), ok = askable(S), asked = askedMap(S.view), one = { attr: attr, val: val };
    if (!ok[k]) { S.msg = asked[String(E.qIndex(attr, val))] != null ? "You already asked that." : attr === "gender" ? "No question about man or woman before your third turn." : "That question is not allowed now."; return false; }
    S.msg = "";
    if (!S.pairMode) { S.q = one; return true; }
    var P = S.pair, same = function (x) { return x && x.attr === attr && x.val === val; };
    if (same(P.a)) { P.a = null; return true; }
    if (same(P.b)) { P.b = null; return true; }
    if (!P.a) P.a = one; else if (!P.b) P.b = one; else P.b = one;
    return true;
  }
  function clearSlot(S, slot) { if (slot === "a") S.pair.a = null; else S.pair.b = null; return true; }
  function questionOf(S) {
    if (!S.pairMode) return S.q ? { attr: S.q.attr, val: S.q.val } : null;
    var P = S.pair; if (!P.a || !P.b) return null;
    return { op: P.op, a: { attr: P.a.attr, val: P.a.val }, b: { attr: P.b.attr, val: P.b.val } };
  }
  function questionText(S) { var q = questionOf(S); return q ? E.questionText(q) : ""; }
  function alreadyAsked(S) { var q = questionOf(S); if (!q) return false; var k = qKeyOf(q); return !!k && askedMap(S.view)[k] != null; }
  function tapFace(S, id) {
    var lg = S.view.lg || {};
    S.look = id;
    if (S.mode === "pick") { if ((lg.pick || []).indexOf(id) < 0) return false; S.pick = id; return true; }
    if (S.mode === "ask" && S.sub === "guess") { if ((lg.guess || []).indexOf(id) < 0) { S.msg = nameOf(id) + " was a wrong guess: not again."; return false; } S.guess = id; S.confirm = false; S.msg = ""; return true; }
    if (S.mode === "flip") {
      var up = (lg.flip && lg.flip.up) || []; if (up.indexOf(id) < 0) return false;
      var i = S.flips.indexOf(id); if (i >= 0) S.flips.splice(i, 1); else S.flips.push(id); S.flips.sort(function (a, b) { return a - b; }); return true;
    }
    return false;
  }
  function suggest(S) { if (S.mode !== "flip") return false; S.flips = ((S.view.lg.flip && S.view.lg.flip.suggest) || []).slice().sort(function (a, b) { return a - b; }); return true; }
  function clearFlips(S) { if (S.mode !== "flip") return false; S.flips = []; return true; }
  function cancel(S) { S.confirm = false; S.guess = S.confirm ? S.guess : S.guess; return true; }
  /* the big button: what it says, whether it is on, and what pressing it does */
  function primary(S) {
    var v = S.view, w = { label: "", sub: "", on: false, kind: "" };
    if (S.mode === "pick") {
      w.kind = "pick"; w.label = S.pick != null ? "My person is " + nameOf(S.pick) : "Choose your person"; w.sub = S.pick != null ? "Nobody else will see this" : "Tap a face first"; w.on = S.pick != null; return w;
    }
    if (S.mode === "ask" && S.sub === "ask") {
      w.kind = "ask"; var t = questionText(S);
      if (t && alreadyAsked(S)) { w.label = "You already asked that"; w.sub = "Pick another question"; }
      else if (t) { w.label = "Ask: " + t; w.sub = "The answer is always true"; w.on = true; }
      else { w.label = S.pairMode ? "Pick two questions" : "Pick a question"; w.sub = S.pairMode ? (S.pair.a ? "Now the second one" : "Tap the first question") : "Tap one below"; }
      return w;
    }
    if (S.mode === "ask" && S.sub === "guess") {
      var warn = v.o.wrong === "skip" ? "A wrong guess: you lose your next turn" : "A wrong guess loses the game";
      if (S.guess == null) { w.kind = "guess"; w.label = "Tap a face to guess"; w.sub = warn; return w; }
      if (!S.confirm) { w.kind = "guess"; w.label = "Guess: Is it " + nameOf(S.guess) + "?"; w.sub = warn; w.on = true; return w; }
      w.kind = "guessgo"; w.label = "Yes, guess " + nameOf(S.guess); w.sub = "Last chance: " + warn.toLowerCase(); w.on = true; return w;
    }
    if (S.mode === "flip") {
      w.kind = "flip"; var n = S.flips.length; w.label = n ? "Done: flip down " + n + (n === 1 ? " face" : " faces") : "Done: flip nothing"; w.sub = n ? "Faces on the pile will turn down" : "Tap faces to flip them down first"; w.on = true; return w;
    }
    if (S.mode === "between") { w.kind = "next"; w.label = "Next game"; w.sub = "Press when everyone is ready"; w.on = true; return w; }
    return w;
  }
  /* pressing the big button: returns the move to send, or null (a guess goes through its confirm step first) */
  function press(S) {
    var p = primary(S); if (!p.on) return null;
    if (p.kind === "pick") return { t: "pick", id: S.pick };
    if (p.kind === "ask") return { t: "ask", q: questionOf(S) };
    if (p.kind === "guess") { S.confirm = true; return null; }
    if (p.kind === "guessgo") return { t: "guess", id: S.guess };
    if (p.kind === "flip") return { t: "flip", ids: S.flips.slice() };
    if (p.kind === "next") return { t: "next" };
    return null;
  }
  /* the plain words why a game ended, from a view */
  function whyWords(v) {
    if (v.btw) return v.btw.text || "";
    if (!v.over || !v.reveal) return "";
    var w = v.winner, l = 1 - w, why = v.why, sec = v.reveal.secrets, nmn = function (s) { return v.pl[s].n; };
    if (why === "series") { var h = v.hist && v.hist[v.hist.length - 1]; why = h ? h.why : "guess"; }
    if (why === "wrong") { var gl = v.last && v.last.t === "guess" ? v.last.id : -1; return nmn(l) + " guessed wrong" + (gl >= 0 ? ": " + nameOf(gl) + " was not it" : ""); }
    return nmn(w) + " guessed " + nameOf(sec[l]);
  }
  var PURE = { shortOf: shortOf, cap: cap, GROUPS: GROUPS, answerWords: answerWords, modeOf: modeOf, askedMap: askedMap, newInput: newInput, syncInput: syncInput, askable: askable, canPair: canPair, setSub: setSub, setPairMode: setPairMode,
    setOp: setOp, alreadyAsked: alreadyAsked, chooseQ: chooseQ, clearSlot: clearSlot, questionOf: questionOf, questionText: questionText, tapFace: tapFace, suggest: suggest, clearFlips: clearFlips, cancel: cancel, primary: primary, press: press, whyWords: whyWords, qKeyOf: qKeyOf };
  g.GuessWhoPhone = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "guesswho", PM = PURE, curApi = null, S = null, stepOf = "", sentStep = "", live = { asking: false, why: "" }, hooks = g.__gwph = { shows: 0, taps: 0, sent: [], last: null, E: E, PM: PURE }, sig = {};
  function faces() { return g.GuessWho && g.GuessWho.Faces; }
  function face(id, o) { var F = faces(); return F ? F.svg(id, Object.assign({ title: false }, o || {})) : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function setText(id, t) { var el = $(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = $(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ord(n) { var t = n % 100; if (t >= 11 && t <= 13) return n + "th"; var d = n % 10; return n + (d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"); }
  function nm(v, i) { var p = (v.pl || [])[i]; return p ? p.n : "Someone"; }

  function css() {
    if (document.getElementById("gwph-css")) return;
    var st = document.createElement("style"); st.id = "gwph-css";
    st.textContent = [
      'html[data-game="guesswho"],html[data-pgame="guesswho"]{--accent:#a17a44;--accent-bright:#bda180;--accent-deep:#312617;--accent-ink:#1d170e;--accent-text:#af8a59;--accent-paper:#69502f;--accent-glow:rgba(161,122,68,.3)}',
      ".gwph{--gw-line:rgba(189,161,128,.4);--gw-yes:#8ee6a8;--gw-no:#ffa08f;--gw-ok:#8ee6a8;width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.5rem;text-align:center;touch-action:manipulation;padding-bottom:.5rem}",
      ".gwph [hidden]{display:none !important}",
      ".gwph-hd{display:flex;align-items:center;gap:.6rem;margin:0;text-align:left;min-height:3.6rem}",
      ".gwph-me{flex:none;display:grid;justify-items:center;gap:1px;width:3.9rem}",
      ".gwph-me .gwph-card{width:3.3rem;line-height:0;border-radius:.4rem;box-shadow:0 0 0 2px var(--mine,#888)}",
      ".gwph-me .gwph-card svg{width:100%;height:auto;display:block}",
      ".gwph-me span{font:700 16px/1.1 var(--font-ui);letter-spacing:0;color:var(--text-1);white-space:nowrap}",
      ".gwph-ttl{flex:1;min-width:0}",
      ".gwph-ttl h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);overflow-wrap:anywhere}",
      "@media (max-width:400px){.gwph-ttl h1{font-size:var(--fs-lg)}}",
      ".gwph-ttl p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
      ".gwph-cnt{flex:none;display:grid;gap:.1rem;padding:.3rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4.2rem}",
      ".gwph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--accent-text,#af8a59);font-variant-numeric:tabular-nums}",
      ".gwph-cnt span{font:var(--fw-caps) 16px/1.2 var(--font-ui);letter-spacing:.03em;text-transform:uppercase;color:var(--text-2)}",
      ".gwph-ans{display:grid;gap:.1rem;min-height:3.4rem;margin:0;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".gwph-ans b{font:800 1.45rem/1.15 var(--font-ui);color:var(--text-1)}",
      ".gwph-ans span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      ".gwph-ans span:empty{display:none}",
      ".gwph-ans.is-yes{box-shadow:inset 0 0 0 2px var(--gw-yes)}.gwph-ans.is-yes b{color:var(--gw-yes)}",
      ".gwph-ans.is-no{box-shadow:inset 0 0 0 2px var(--gw-no)}.gwph-ans.is-no b{color:var(--gw-no)}",
      ".gwph-tabs{display:grid;grid-template-columns:1fr 1fr;gap:.4rem}",
      ".gwph-tab,.gwph-btn{min-height:2.9rem;padding:.2rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);cursor:pointer}",
      ".gwph-tab[aria-pressed=true]{background:var(--accent-paper,#69502f);box-shadow:inset 0 0 0 2px var(--accent-bright,#bda180);color:#fff}",
      ".gwph-btn:disabled,.gwph-tab:disabled{opacity:.45;cursor:default}",
      ".gwph-board{display:grid;grid-template-columns:repeat(var(--cols,6),minmax(0,1fr));gap:.25rem;padding:.35rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
      "@media (max-width:400px){.gwph-board{margin-inline:-.4rem;gap:3px;padding:.25rem}}",
      "@media (max-height:760px){.gwph[data-gmode=\"pick\"] .gwph-cnt,.gwph[data-gmode=\"pick\"] .gwph-ans{display:none}}",
      ".gwph-c{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;padding:0;border:0;border-radius:.4rem;background:transparent;color:var(--text-1);cursor:pointer;font:inherit}",
      ".gwph-c svg{display:block;width:100%;height:auto}",
      ".gwph-n{display:block;max-width:100%;font:700 16.5px/1.25 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",   /* Dec 2026: 16 px, readable on a phone */
      ".gwph-c.is-down .gwph-n{color:var(--text-2);text-decoration:line-through}",
      ".gwph-c.is-sel{box-shadow:0 0 0 3px #fff3c4,0 0 0 5px var(--accent,#a17a44);z-index:1}",
      ".gwph-c.is-sel::after{content:'';position:absolute;right:-3px;top:-3px;width:1.1rem;height:1.1rem;border-radius:50%;background:var(--accent-bright,#bda180);box-shadow:0 0 0 2px #1d170e}",
      ".gwph-c.is-sel::before{content:'';position:absolute;right:.22rem;top:.0rem;width:.28rem;height:.55rem;border:solid #1d170e;border-width:0 3px 3px 0;transform:rotate(45deg);z-index:2}",
      ".gwph-c.is-hint{box-shadow:0 0 0 2px rgba(255,208,106,.7)}",
      ".gwph-c.is-look{box-shadow:0 0 0 2px var(--text-2)}",
      ".gwph-c.is-off{cursor:default}",
      ".gwph-look{margin:0;min-height:1.5rem;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      ".gwph-msg{margin:0;min-height:1.2rem;font:var(--fw-ui-strong) var(--fs-xs)/1.3 var(--font-ui);color:var(--accent-text,#af8a59)}",
      ".gwph-msg:empty{display:none}",
      ".gwph-menu{display:grid;gap:.4rem;text-align:left}",
      ".gwph-grp{margin:.2rem 0 0;font:var(--fw-caps) 12px/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--accent-text,#af8a59)}",
      ".gwph-opts{display:grid;grid-template-columns:1fr 1fr;gap:.35rem}",
      ".gwph-opt{display:flex;flex-direction:column;justify-content:center;min-height:2.9rem;padding:.2rem .6rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);text-align:left;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);cursor:pointer}",
      ".gwph-opt small{font:var(--fw-ui) 12px/1.2 var(--font-ui);color:var(--text-2)}",
      ".gwph-opt[aria-pressed=true]{background:var(--accent-paper,#69502f);box-shadow:inset 0 0 0 2px var(--accent-bright,#bda180);color:#fff}",
      ".gwph-opt[aria-pressed=true] small{color:#f3e9d2}",
      ".gwph-opt:disabled{opacity:.5;cursor:default}",
      ".gwph-opt.is-yes small{color:var(--gw-yes)}.gwph-opt.is-no small{color:var(--gw-no)}",
      ".gwph-pair{display:grid;grid-template-columns:1fr auto 1fr;gap:.35rem;align-items:center}",
      ".gwph-slot{min-height:2.9rem;padding:.2rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 2px var(--gw-line);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);cursor:pointer}",
      ".gwph-slot:empty::before{content:attr(data-ph);color:var(--text-2);font-weight:400}",
      ".gwph-ops{display:grid;gap:.25rem}",
      ".gwph-ops .gwph-btn{min-height:2.75rem;min-width:3.6rem}",
      ".gwph-ops .gwph-btn[aria-pressed=true]{background:var(--accent-paper,#69502f);box-shadow:inset 0 0 0 2px var(--accent-bright,#bda180);color:#fff}",
      ".gwph-sent{margin:0;padding:.5rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1)}",
      ".gwph-log{text-align:left;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);padding:0 .6rem}",
      ".gwph-log summary{min-height:2.9rem;display:flex;align-items:center;cursor:pointer;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".gwph-log ol{list-style:none;margin:0;padding:0 0 .5rem;display:grid;gap:.3rem}",
      ".gwph-log li{display:grid;grid-template-columns:1fr auto;gap:.1rem .5rem;align-items:center;padding:.25rem .5rem;border-radius:.4rem;background:var(--ink-3);border-left:4px solid var(--seat,#888);font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-1)}",
      ".gwph-log li b{font:800 var(--fs-sm)/1 var(--font-ui)}",
      ".gwph-log li.is-yes b{color:var(--gw-yes)}.gwph-log li.is-no b{color:var(--gw-no)}",
      ".gwph-log li span{grid-column:1}",
      ".gwph-log li em{font-style:normal;font:700 12px/1.2 var(--font-ui);color:var(--text-2);grid-column:1}",
      ".gwph-ovr{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}",
      ".gwph-sec{margin:0;display:grid;justify-items:center;gap:.2rem;padding:.4rem .3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:inset 0 0 0 3px var(--seat,#888)}",
      ".gwph-sec figcaption{font:var(--fw-ui-strong) var(--fs-xs)/1.2 var(--font-ui);color:var(--text-2)}",
      ".gwph-sec b{font:400 var(--fs-lg)/1.1 var(--font-display);color:var(--text-1)}",
      ".gwph-sec .gwph-big{width:7.5rem;line-height:0}.gwph-sec .gwph-big svg{width:100%;height:auto;display:block}",
      ".gwph-sec.is-win{box-shadow:inset 0 0 0 3px #ffd06a}",
      ".gwph-foot{margin:0;font:var(--fw-ui) 12px/1.35 var(--font-ui);color:var(--text-2)}",
      ".gwph[data-asking=\"0\"] .gwph-bar{position:static;background:none}",
      ".gwph-bar{position:sticky;bottom:0;z-index:5;display:grid;gap:.35rem;padding:.4rem 0 .3rem;background:linear-gradient(180deg,rgba(16,18,26,0),var(--ink-1,#10121a) 22%)}",
      ".gwph-go{width:100%;min-height:3.8rem;padding:.35rem .8rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1rem;text-align:center}",
      ".gwph-go small{display:block;font:var(--fw-ui) 12px/1.25 var(--font-ui);opacity:.9}",
      ".gwph-go:disabled{opacity:.5}",
      ".gwph-alt{min-height:2.9rem}",
      "@keyframes gwphIn{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}",
      ".gwph-ans.is-new{animation:gwphIn .35s ease-out both}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function skeleton(api) {
    return '<div class="pgph gwph" id="gwRoot"><div id="gwAfk"></div>' +
      '<div class="gwph-hd" id="gwHd"><div class="gwph-me" id="gwMe"><div class="gwph-card" id="gwMeCard"></div><span id="gwMeN"></span></div><div class="gwph-ttl"><h1 id="gwTitle"></h1><p id="gwSub"></p></div><div class="gwph-cnt"><b id="gwCnt">0</b><span id="gwCntL">possible</span></div></div>' +
      '<div class="gwph-ans" id="gwAns" role="status" aria-live="polite"><b id="gwAnsT"></b><span id="gwAnsS"></span></div>' +
      '<div class="gwph-tabs" id="gwTabs" hidden><button type="button" class="gwph-tab" id="gwTabAsk" aria-pressed="true">Ask a question</button><button type="button" class="gwph-tab" id="gwTabGuess" aria-pressed="false">Guess who</button></div>' +
      '<div class="gwph-board" id="gwBoard"></div><p class="gwph-look" id="gwLook"></p><p class="gwph-msg" id="gwMsg" role="status"></p>' +
      '<div id="gwFlipTools" hidden><div class="gwph-tabs"><button type="button" class="gwph-btn" id="gwSug">Flip down the ones that are ruled out</button><button type="button" class="gwph-btn" id="gwClr">Clear the pile</button></div></div>' +
      '<div class="gwph-menu" id="gwMenu" hidden></div>' +
      '<div id="gwOver" hidden></div>' +
      '<details class="gwph-log" id="gwLog"><summary id="gwLogS">Questions so far</summary><ol id="gwLogL"></ol></details>' +
      '<p class="gwph-foot" id="gwFoot"></p>' +
      '<div class="gwph-bar" id="gwBar"><button type="button" class="opt bg-btn bg-btn--block opt--seat gwph-go" data-seat="' + (api.seat() || 1) + '" id="gwGo" disabled>Wait<small>Wait for your turn</small></button><button type="button" class="gwph-btn gwph-alt" id="gwAlt" hidden>Cancel</button></div></div>';
  }
  function sendHook(m, st) { hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift(); }
  function send(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; sendHook(m, st); live.asking = false; live.why = "Sent"; repaint(); return true;
  }
  function repaint() { var st = hooks.last; if (st) draw(st); }
  function onTap(t) {
    var st = hooks.last; if (!st || !S) return;
    var b, mode = S.mode;
    if ((b = t.closest("#gwBoard .gwph-c"))) { var id = +b.getAttribute("data-id"); hooks.taps++; if (live.asking) PM.tapFace(S, id); else S.look = id; repaint(); return; }
    if (!live.asking) return;
    if (t.closest("#gwTabAsk")) { PM.setSub(S, "ask"); repaint(); return; }
    if (t.closest("#gwTabGuess")) { PM.setSub(S, "guess"); repaint(); return; }
    if ((b = t.closest(".gwph-opt[data-attr]"))) { var val = b.getAttribute("data-val"); PM.chooseQ(S, b.getAttribute("data-attr"), val === "true" ? true : val === "false" ? false : val); repaint(); return; }
    if ((b = t.closest("button[data-mode]"))) { PM.setPairMode(S, b.getAttribute("data-mode") === "pair"); repaint(); return; }
    if ((b = t.closest("button[data-op]"))) { PM.setOp(S, b.getAttribute("data-op")); repaint(); return; }
    if ((b = t.closest("button[data-slot]"))) { PM.clearSlot(S, b.getAttribute("data-slot")); repaint(); return; }
    if (t.closest("#gwSug")) { PM.suggest(S); repaint(); return; }
    if (t.closest("#gwClr")) { PM.clearFlips(S); repaint(); return; }
    if (t.closest("#gwAlt")) { S.confirm = false; repaint(); return; }
    if (t.closest("#gwGo")) { var m = PM.press(S); if (m) send(m, st); else repaint(); return; }
  }
  function bind(api) {
    var m = api.main; if (!m || m.__gwBound) return; m.__gwBound = true;
    m.addEventListener("click", function (e) { var t = e.target && e.target.closest ? e.target : null; if (!t) return; onTap(t); });
  }
  hooks.state = function () { return { asking: live.asking, mode: S && S.mode, sub: S && S.sub, step: hooks.last && hooks.last.step, sent: sentStep, pick: S && S.pick, q: S && PM.questionOf(S), guess: S && S.guess, confirm: S && S.confirm, flips: S && S.flips.slice(), pairMode: S && S.pairMode, pair: S && S.pair }; };
  hooks.cells = function () { var out = [], els = document.querySelectorAll("#gwBoard .gwph-c"); for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); out.push({ id: +els[i].getAttribute("data-id"), x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }); } return out; };

  function paintBoard(st, mode, asking) {
    var down = {}, pend = {}, hint = {}, size = st.size, cast = st.cast;
    st.mine.down.forEach(function (id) { down[id] = 1; });
    (S.flips || []).forEach(function (id) { pend[id] = 1; });
    var sel = mode === "pick" ? S.pick : mode === "ask" && S.sub === "guess" ? S.guess : null;
    var interactive = asking && (mode === "pick" || (mode === "ask" && S.sub === "guess") || mode === "flip");
    var sg = JSON.stringify([cast, st.mine.down, S.flips, sel, S.look, mode, S.sub, asking, st.mine.secret]);
    if (sig.board === sg) return; sig.board = sg;
    var html = cast.map(function (id) {
      var d = !!down[id], p = !!pend[id], cls = "gwph-c" + (d ? " is-down" : "") + (p ? " is-pend" : "") + (sel === id ? " is-sel" : "") + (S.look === id && sel !== id ? " is-look" : "") + (interactive ? "" : " is-off");
      var svg = d ? face(id, { down: true }) : p ? face(id, { dim: true }) : face(id);
      return '<button type="button" class="' + cls + '" data-id="' + id + '" aria-label="' + esc(nameOf(id) + (d ? ", flipped down" : p ? ", will flip down" : "") + (sel === id ? ", selected" : "")) + '"' + (sel === id || p ? ' aria-pressed="true"' : "") + ">" + svg + '<span class="gwph-n">' + esc(nameOf(id)) + "</span></button>";
    }).join("");
    var b = $("gwBoard"); b.style.setProperty("--cols", size / 4); b.innerHTML = html;
  }
  function logHTML(st) {
    var items = (st.qlog || []).slice().reverse().map(function (e) {
      return '<li class="is-' + (e.a ? "yes" : "no") + '" style="--seat:' + esc((st.pl[e.s] || {}).hex || "#888") + '"><em>' + esc(nm(st, e.s) + "'s " + ord(e.n) + " question") + "</em><b>" + (e.a ? "YES" : "NO") + "</b><span>" + esc(e.t) + "</span></li>";
    });
    [0, 1].forEach(function (s) { (st.wrong[s] || []).forEach(function (id) { items.unshift('<li class="is-no" style="--seat:' + esc((st.pl[s] || {}).hex || "#888") + '"><em>' + esc(nm(st, s) + "'s guess") + "</em><b>WRONG</b><span>" + esc("Is it " + nameOf(id) + "?") + "</span></li>"); }); });
    return items.join("");
  }
  function paintMenu(st, asking) {
    var el = $("gwMenu"), show = S.mode === "ask" && S.sub === "ask";
    el.hidden = !show; if (!show) { sig.menu = ""; return; }
    var ok = PM.askable(S), asked = PM.askedMap(st), pairOk = PM.canPair(S), P = S.pair;
    var sg = JSON.stringify([S.q, S.pairMode, S.pair, asking, Object.keys(ok), asked, pairOk]);
    if (sig.menu === sg) return; sig.menu = sg;
    var h = "";
    if (pairOk) {
      h += '<div class="gwph-tabs"><button type="button" class="gwph-tab" data-mode="one" aria-pressed="' + !S.pairMode + '">One question</button><button type="button" class="gwph-tab" data-mode="pair" aria-pressed="' + S.pairMode + '">Two joined</button></div>';
      if (S.pairMode) {
        var lab = function (q) { return q ? PM.cap(PM.shortOf(q.attr, q.val)) : ""; };
        h += '<div class="gwph-pair"><button type="button" class="gwph-slot" data-slot="a" data-ph="First question">' + esc(lab(P.a)) + '</button><div class="gwph-ops"><button type="button" class="gwph-btn" data-op="and" aria-pressed="' + (P.op === "and") + '">AND</button><button type="button" class="gwph-btn" data-op="or" aria-pressed="' + (P.op === "or") + '">OR</button></div><button type="button" class="gwph-slot" data-slot="b" data-ph="Second question">' + esc(lab(P.b)) + "</button></div>";
      }
    }
    PM.GROUPS.forEach(function (gr) {
      var opts = E.QUESTIONS.filter(function (q) { return gr.attrs.indexOf(q.attr) >= 0; });
      if (!opts.length) return;
      h += '<p class="gwph-grp">' + esc(gr.title) + '</p><div class="gwph-opts">';
      opts.forEach(function (q) {
        var k = PM.shortOf(q.attr, q.val), key = q.attr + "|" + q.val, a = asked[String(q.k)], was = a != null, on = !!ok[key];
        var pressed = S.pairMode ? ((P.a && P.a.attr === q.attr && P.a.val === q.val) || (P.b && P.b.attr === q.attr && P.b.val === q.val)) : (S.q && S.q.attr === q.attr && S.q.val === q.val);
        var dis = !asking || !on || (was && !S.pairMode);
        var note = was ? "Asked: " + (a ? "YES" : "NO") : !on && q.attr === "gender" ? "Not before turn 3" : "";
        h += '<button type="button" class="gwph-opt' + (was ? (a ? " is-yes" : " is-no") : "") + '" data-attr="' + esc(q.attr) + '" data-val="' + esc(String(q.val)) + '" aria-pressed="' + !!pressed + '"' + (dis ? " disabled" : "") + ">" + esc(PM.cap(k)) + (note ? "<small>" + esc(note) + "</small>" : "") + "</button>";
      });
      h += "</div>";
    });
    el.innerHTML = h;
  }
  function paintOver(st, kind) {
    var sec = kind === "between" ? st.btw.secrets : st.reveal ? st.reveal.secrets : null, win = kind === "between" ? st.btw.winner : st.winner;
    var el = $("gwOver"); el.hidden = !sec; if (!sec) return;
    var h = '<div class="gwph-ovr">';
    [0, 1].forEach(function (s) {
      h += '<figure class="gwph-sec' + (s === win ? " is-win" : "") + '" style="--seat:' + esc((st.pl[s] || {}).hex || "#888") + '"><figcaption>' + esc(nm(st, s) + "'s person") + '</figcaption><div class="gwph-big">' + face(sec[s]) + "</div><b>" + esc(nameOf(sec[s])) + "</b></figure>";
    });
    setHTML("gwOver", h + "</div>");
  }
  function draw(st) {
    var api = curApi, A = api && api.ask && api.ask.st ? api.ask : null, me = st.me;
    if (stepOf !== st.step) { stepOf = st.step; S = PM.newInput(st); sig = {}; } else { if (!S) S = PM.newInput(st); PM.syncInput(S, st); }
    var mode = S.mode, over = mode === "over";
    var asking = !st.afk && !over && !!api && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step && (mode === "pick" || mode === "ask" || mode === "flip" || mode === "between");
    live.asking = asking;
    live.why = st.afk ? "The computer is playing for you" : over ? "The game is over" : asking ? "Your move" : sentStep === st.step ? "Sent" : mode === "wait" || mode === "waitpick" ? "Wait for your turn" : "Wait a moment…";
    var root = $("gwRoot"); root.style.setProperty("--mine", (st.pl[me] || {}).hex || "#888"); root.setAttribute("data-gmode", mode); root.setAttribute("data-gsub", S.sub); root.setAttribute("data-asking", asking ? "1" : "0");
    // who am I: the small "Your person" card (own secret only)
    var sec = st.mine.secret; setHTML("gwMeCard", sec != null ? face(sec) : face(0, { down: true })); setText("gwMeN", sec != null ? nameOf(sec) : "not chosen");
    $("gwMe").setAttribute("aria-label", sec != null ? "Your person: " + nameOf(sec) : "Your person: not chosen yet");
    var foe = 1 - me, fn = nm(st, foe), title, sub, tot = st.target > 1;
    if (over) { title = st.winner === me ? "You win!" : st.winner >= 0 ? nm(st, st.winner) + " wins" : "Game over"; sub = PM.whyWords(st) + (tot ? ". Series " + st.tot[me] + " to " + st.tot[foe] + "." : "."); }
    else if (mode === "between") { title = st.btw.winner === me ? "You won game " + st.btw.n : nm(st, st.btw.winner) + " won game " + st.btw.n; var bt = st.btw.tot || st.tot; sub = st.btw.text + ". Series " + bt[me] + " to " + bt[foe] + " (first to " + st.target + ")."; }
    else if (mode === "pick") { title = "Choose your person"; sub = asking ? "Tap the face you want to be your secret person. Nobody else sees it." : "Wait a moment…"; }
    else if (mode === "waitpick") { title = "Waiting for " + fn; sub = "Your person is chosen. " + fn + " is still choosing."; }
    else if (mode === "ask") { title = asking ? "Your turn" : sentStep === st.step ? "Sent" : "Your turn"; sub = asking ? (S.sub === "guess" ? "Tap the face you think is " + fn + "'s person." : "Ask a question about " + fn + "'s person, or guess who it is.") : sentStep === st.step ? "Watch the TV for the answer." : st.busy ? "The TV is still showing the last answer." : "One moment…"; }
    else if (mode === "flip") { title = asking ? "Flip faces" : sentStep === st.step ? "Sent" : "Flip faces"; sub = asking ? "Flip down the faces the answer rules out, then press Done." : sentStep === st.step ? "Your faces are flipped." : "One moment…"; }
    else { title = fn + (st.ph === "flip" ? " is flipping faces" : st.pl[foe].cpu ? " is thinking" : " is asking") + "…"; sub = st.pl[foe].away ? "Away: the computer plays." : "Watch the TV. The questions so far are below."; }
    setText("gwTitle", title); setText("gwSub", sub);
    var left = st.left[me]; setText("gwCnt", String(left)); setText("gwCntL", left === 1 ? "face left" : "faces left");
    setHTML("gwAfk", st.afk && api ? api.afkHTML("gwTake") : "");
    var tk = $("gwTake"); if (tk && api) tk.onclick = function () { api.take(); tk.disabled = true; };
    // the answer box: the last answer in big words
    var an = $("gwAns"), last = st.last, newKey = last ? JSON.stringify([last, st.gn, st.qlog.length]) : "";
    if (over) { an.className = "gwph-ans is-" + (st.winner === me ? "yes" : "no"); setText("gwAnsT", st.winner === me ? "Victory" : "Defeat"); setText("gwAnsS", "Both secret people are shown below."); }
    else if (mode === "between") { an.className = "gwph-ans is-" + (st.btw.winner === me ? "yes" : "no"); setText("gwAnsT", st.btw.winner === me ? "You won this game" : "You lost this game"); setText("gwAnsS", "Both secret people are shown below."); }
    else if (mode === "pick" || mode === "waitpick") { an.className = "gwph-ans"; setText("gwAnsT", "Secret person"); setText("gwAnsS", (st.o.cast + " faces. " + (mode === "pick" ? "Pick one." : "Waiting for " + fn + "."))); }
    else if (last && last.t === "ask") {
      var q = last.q, yes = !!last.ans, mine = last.s === me;
      an.className = "gwph-ans is-" + (yes ? "yes" : "no") + (sig.ans !== newKey ? " is-new" : ""); sig.ans = newKey;
      setText("gwAnsT", mine ? PM.answerWords(q, yes) : nm(st, last.s) + " asked: " + (yes ? "YES" : "NO")); setText("gwAnsS", (mine ? "Your question: " : "") + last.text);
    } else if (last && last.t === "guess") { an.className = "gwph-ans is-no"; setText("gwAnsT", (last.s === me ? "You guessed " : nm(st, last.s) + " guessed ") + nameOf(last.id)); setText("gwAnsS", last.ok ? "Right!" : "Wrong."); }
    else { an.className = "gwph-ans"; setText("gwAnsT", nm(st, st.firstSeat) + " asks first"); setText("gwAnsS", "Every answer is true."); }
    // the tabs and the tools
    $("gwTabs").hidden = !(mode === "ask");
    $("gwTabAsk").setAttribute("aria-pressed", String(S.sub === "ask")); $("gwTabGuess").setAttribute("aria-pressed", String(S.sub === "guess"));
    $("gwTabAsk").disabled = !asking || st.asksLeft === 0; $("gwTabGuess").disabled = !asking;
    $("gwFlipTools").hidden = !(mode === "flip");
    $("gwSug").disabled = !asking; $("gwClr").disabled = !asking || !S.flips.length;
    // the board (or, at the end, the two secret people)
    $("gwBoard").hidden = over || mode === "between";
    if (!over && mode !== "between") paintBoard(st, mode, asking);
    paintMenu(st, asking);
    if (over) paintOver(st, "over"); else if (mode === "between") paintOver(st, "between"); else $("gwOver").hidden = true;
    var look = S.look != null && !over && mode !== "between" ? nameOf(S.look) + ": " + (faces() ? faces().describe(S.look) : "") : (mode === "ask" && S.sub === "ask" && asking ? "Tap a face to see what it looks like." : "");
    setText("gwLook", look);
    setText("gwMsg", S.msg || (mode === "ask" && st.asksLeft === 0 ? "You have used all your questions. Guess who!" : ""));
    // the big button
    var w = PM.primary(S), go = $("gwGo"), alt = $("gwAlt");
    var on = asking && w.on, lbl = w.label, sb = w.sub;
    if (!asking) {
      if (over) { lbl = st.winner === me ? "You win!" : "Game over"; sb = "Watch the TV"; }
      else if (sentStep === st.step) { lbl = "Sent"; sb = "Watch the TV"; }
      else if (mode === "wait") { lbl = "Waiting for " + fn; sb = "It is not your turn"; }
      else if (mode === "waitpick") { lbl = "Waiting for " + fn; sb = "Your person is chosen"; }
      else { lbl = "One moment…"; sb = ""; }
    }
    var gsig = lbl + "|" + sb + "|" + on + "|" + w.kind; if (go._s !== gsig) { go._s = gsig; go.innerHTML = esc(lbl) + (sb ? "<small>" + esc(sb) + "</small>" : ""); }
    go.disabled = !on; go.setAttribute("data-kind", on ? w.kind : "");
    alt.hidden = !(asking && S.mode === "ask" && S.sub === "guess" && S.confirm); alt.textContent = "No, go back";
    // the public log (open while waiting)
    var lg = logHTML(st), n = (st.qlog || []).length;
    setText("gwLogS", "Questions so far (" + n + ")"); setHTML("gwLogL", lg || '<li style="border-left-color:transparent"><span>No question yet.</span></li>');
    var det = $("gwLog"); if (det._step !== st.step) { det._step = st.step; det.open = mode === "wait" || over; }
    var ft = (st.vid === "championship" ? "Championship · game " + st.gn + " · " + nm(st, 0) + " " + st.tot[0] + " - " + st.tot[1] + " " + nm(st, 1) + " (first to " + st.target + ")" : "Classic") + " · " + st.o.cast + " faces" +
      (st.o.limit ? " · " + (st.asksLeft >= 0 && st.cur === me ? st.asksLeft + " questions left" : st.o.limit + " questions each") : "") + (st.o.wrong === "skip" ? " · a wrong guess costs a turn" : "") + (st.o.flips === "auto" ? " · faces flip by themselves" : "");
    setText("gwFoot", ft);
    var sk = st.skip && st.skip[me]; if (sk && !over && mode !== "between") setText("gwMsg", S.msg || "You lose your next turn.");
  }
  PG.definePhone(ID, {
    show: function (st, ask, api) { if (window.GuessWhoPhoto && window.GuessWhoPhoto.on() && window.BGPhoto.cur !== "guesswho") window.GuessWhoPhoto.page("ph");
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.cast || !st.mine) return;
      hooks.shows++; hooks.last = st;
      var root = $("gwRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); sig = {}; stepOf = ""; }
      draw(st);
    },
    reset: function () { if (window.BGPhoto && window.BGPhoto.cur === "guesswho") window.BGPhoto.page(null); sentStep = ""; S = null; stepOf = ""; sig = {}; live = { asking: false, why: "" }; }
  });
})(typeof window !== "undefined" ? window : globalThis);
