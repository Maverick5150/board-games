/* GUESS WHO in Party Mode: the TV side (firestick/games/README.md is the guide, section 19 is this game; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../guesswho/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows), the computers are its brain
   (../guesswho/brain.js: Easy / Medium / Hard; Expert measured no stronger than Hard, so it is not offered) and every face is drawn by ../guesswho/faces.js.
   This file drives them on the TV for exactly 2 seats, a phone or a computer in each.
   HIDDEN INFORMATION is the whole point of this game:
   - the TV table is built ONLY from E.snapshot(G, -1): the cast, the PUBLIC question log, what the answers prove ("Mia: 14 possible faces"; a face the answers rule out is dimmed
     and crossed in that player's gallery, which is NOT what the player flipped), ready ticks. Nobody's secret person and nobody's flipped faces are drawn before the game is
     over; the TV steps drop the ids of a flip altogether. Nothing here reads G.sec, G.fl, G.sd, G.rs, G.pk or G.ai (G.ai is the Brain's own business);
   - a phone gets a view built ONLY from E.snapshot(G, its seat) (see GuessWhoParty.phoneView): its own secret person, its own flipped faces, the public log. Not the other
     seat's secret, flips or pick, no seed, no RNG state, no brain state;
   - the phones are told AFTER the TV has finished animating a move (commit()): a view is built from the snapshot taken at that moment.
   THE FLOW: who asks first (the engine's rule; a coin toss is the shared show) -> with House pick:"choose" both seats pick their secret person AT THE SAME TIME on their phones
   (one ask per human seat in parallel, a computer or a quiet phone after a short beat; the TV shows only a tick per ready seat) -> the seats take turns: ask one question (or
   guess), then flip the faces it rules out (with House flips:"auto" the game flips them). A move is drawn from the engine's EVENTS (picked, asked, flipped, guessed, skip, turn,
   game, newgame, over); the public display state is replayed from the steps (GuessWhoParty.stepsFor / applyStep) and checked against snapshot(G, -1) after every move
   (stats.mismatch must stay 0). In Championship the engine deals the NEXT game inside the same apply that ends one, so the TV holds the result (both secrets, the winner, why, the
   series) until Next game is pressed (a button, OK on the remote, or a human's phone; computers go on by themselves after a beat).
   GuessWhoParty (window.GuessWhoParty, module.exports) holds the pure helpers the node test checks against the engine. Test hooks: window.__gwp (counters, G, state(), phoneSt(c), rig),
   window.__gwSpeed (a factor on every pause and animation: tests only, 1 = the player's Game speed, 0.05 = nearly instant), window.__gwAudit (an array: when it exists every pushed
   view is recorded with the hidden facts of that moment), window.__gwTO (ask timeout ms), window.__gwSeed (a fixed game seed). Never used by players. */
(function (g) {
  "use strict";
  var GW = g.GuessWho, E = GW && GW.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var FULL = E.FULL;
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ord(n) { var t = n % 100; if (t >= 11 && t <= 13) return n + "th"; var d = n % 10; return n + (d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function numSort(a, b) { return a - b; }
  function nameOfId(id) { return E.NAMES[id] || "nobody"; }
  function maskOfQ(o, q) { var r = E.qParse(o, q); return r.ok ? r.mask >>> 0 : 0; }
  /* what the PUBLIC log proves, per seat: the faces seat s still has to consider (= the candidates for the OTHER player's secret): every answer s has been given and every wrong guess of s.
     It uses the question log and the wrong guesses of the snapshot, nothing else (the engine's own snap.left says the same, the node test checks it). A 24-bit mask per seat. */
  function candMasks(snap) {
    var base = E.maskOf(snap.cast) >>> 0, out = [base, base];
    snap.qlog.forEach(function (e) { var m = maskOfQ(snap.o, e.q); out[e.s] = ((e.ans ? out[e.s] & m : out[e.s] & ~m) & FULL) >>> 0; });
    [0, 1].forEach(function (s) { (snap.wrong[s] || []).forEach(function (id) { out[s] = (out[s] & ~(1 << id)) >>> 0; }); });
    return out;
  }
  /* the PUBLIC display state of the table, from snapshot(G, -1) (or a seat's snapshot: the public parts are the same) */
  function publicOf(snap) {
    var cm = candMasks(snap);
    return { gn: snap.gn, tot: snap.tot.slice(), picked: snap.players.map(function (p) { return !!p.picked; }),
      qlog: snap.qlog.map(function (e) { return { s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0 }; }),
      wrong: [snap.wrong[0].slice().sort(numSort), snap.wrong[1].slice().sort(numSort)], skip: snap.skip.slice(), cm: cm, left: [E.pop(cm[0]), E.pop(cm[1])],
      over: !!snap.over, winner: snap.over ? snap.winner : -1 };
  }
  function ctxOf(G) { return { o: copy(G.o), cast: G.cast.slice(), size: G.cast.length }; }
  /* one step changes the displayed state; stepsFor() turns the events of ONE move into steps, applyStep() plays one step on a display state.
     A flip step carries the seat and nothing else: the ids of a flip never leave the engine except to the flipping seat's own phone. */
  function applyStep(D, st, SC) {
    switch (st.k) {
      case "picked": D.picked[st.s] = true; break;
      case "ask":
        D.qlog.push({ s: st.s, n: st.n, t: st.t, a: st.a });
        D.cm[st.s] = ((st.a ? D.cm[st.s] & st.m : D.cm[st.s] & ~st.m) & FULL) >>> 0; D.left[st.s] = E.pop(D.cm[st.s]); break;
      case "wrong":
        D.wrong[st.s].push(st.id); D.wrong[st.s].sort(numSort); D.cm[st.s] = (D.cm[st.s] & ~(1 << st.id)) >>> 0; D.left[st.s] = E.pop(D.cm[st.s]); D.skip[st.s] = 1; break;
      case "skip": D.skip[st.s] = 0; break;
      case "game": D.tot = st.tot.slice(); break;
      case "newgame": {
        var base = E.maskOf(SC.cast) >>> 0, pk = SC.o.pick === "deal";
        D.gn = st.n; D.qlog = []; D.wrong = [[], []]; D.skip = [0, 0]; D.cm = [base, base]; D.left = [SC.size, SC.size]; D.picked = [pk, pk]; D.over = false; D.winner = -1; break;
      }
      case "over": D.over = true; D.winner = st.winner; D.tot = st.tot.slice(); break;
    }
    return D;
  }
  function stepsFor(ev, SC) {
    var out = [], hasEnd = ev.some(function (e) { return e.e === "game" || e.e === "over"; });
    ev.forEach(function (e) {
      switch (e.e) {
        case "picked": out.push({ k: "picked", s: e.s }); break;
        case "asked": out.push({ k: "ask", s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0, m: maskOfQ(SC.o, e.q), q: copy(e.q) }); break;
        case "flipped": out.push({ k: "flip", s: e.s, auto: !!e.auto }); break;
        case "guessed": out.push({ k: "guess", s: e.s, id: e.id, ok: !!e.ok }); if (!e.ok && !hasEnd) out.push({ k: "wrong", s: e.s, id: e.id }); break;
        case "skip": out.push({ k: "skip", s: e.s }); break;
        case "turn": out.push({ k: "turn", s: e.s, ph: e.ph }); break;
        case "game": out.push({ k: "game", n: e.n, winner: e.winner, why: e.why, secrets: e.secrets.slice(), tot: e.tot.slice() }); break;
        case "newgame": out.push({ k: "newgame", n: e.n, first: e.first }); break;
        case "over": out.push({ k: "over", winner: e.winner, why: e.why, secrets: e.secrets.slice(), tot: e.tot.slice() }); break;
      }
    });
    return out;
  }
  /* the plain-words lines of ONE move (public facts only), in order: [{t, k}] with k = ask | guess | skip | ready | flip | game */
  function linesFor(ev, nm) {
    var out = [];
    ev.forEach(function (e) {
      switch (e.e) {
        case "picked": out.push({ t: nm(e.s) + " has chosen a secret person.", k: "ready" }); break;
        case "asked": out.push({ t: nm(e.s) + " asked: " + e.text + " " + (e.ans ? "Yes." : "No."), k: "ask" }); break;
        case "flipped": out.push({ t: nm(e.s) + " flipped down some faces.", k: "flip" }); break;
        case "guessed": out.push({ t: nm(e.s) + " guessed " + nameOfId(e.id) + (e.ok ? ": right!" : ": wrong."), k: "guess" }); break;
        case "skip": out.push({ t: nm(e.s) + " misses a turn.", k: "skip" }); break;
        case "game": out.push({ t: nm(e.winner) + " wins game " + e.n + ".", k: "game" }); break;
        case "over": out.push({ t: nm(e.winner) + (e.why === "series" ? " wins the series " + Math.max(e.tot[0], e.tot[1]) + " to " + Math.min(e.tot[0], e.tot[1]) + "." : " wins."), k: "game" }); break;
      }
    });
    return out;
  }
  /* the one-line reason a game ended: "Sam guessed Dov", "Mia guessed wrong: Ada was not it" (a: the guess that ended it; secrets: both secrets, public once the game is over) */
  function whyText(nm, winner, why, guessId, secrets) {
    var loser = 1 - winner;
    if (why === "wrong") return nm(loser) + " guessed wrong: " + nameOfId(guessId) + " was not it";
    return nm(winner) + " guessed " + nameOfId(secrets ? secrets[loser] : guessId);
  }
  /* the legal moves of the asking seat as the phone needs them: ids and [attr, val] pairs only (own seat's snapshot, never anybody else's) */
  function legalBrief(list) {
    var lg = { pick: [], ask: [], pair: null, guess: [], flip: null };
    (list || []).forEach(function (m) {
      if (m.t === "pick") lg.pick.push(m.id);
      else if (m.t === "guess") lg.guess.push(m.id);
      else if (m.t === "ask" && m.pair) lg.pair = { ops: m.ops.slice(), from: m.from.map(function (q) { return [q.attr, q.val]; }) };
      else if (m.t === "ask") lg.ask.push([m.q.attr, m.q.val]);
      else if (m.t === "flip") lg.flip = { up: m.up.slice(), suggest: m.suggest.slice() };
    });
    return lg;
  }
  /* what a PHONE is told: built ONLY from snapshot(G, seat). x = {pl:[{hex,cpu,away}], step, ask, busy, say, between}. The seat's own secret, own flipped faces and the public log;
     never the other seat's secret, flips or pick, never a seed. While two games of a series are apart (between) the new game's own secret is not sent either. */
  var PHONE_KEYS = ["v", "me", "step", "ask", "busy", "vid", "o", "cast", "size", "ph", "cur", "need", "gn", "tot", "target", "firstSeat", "pl", "qlog", "wrong", "skip", "asked", "tn", "left",
    "mine", "asksLeft", "last", "lg", "over", "winner", "why", "reveal", "hist", "say", "btw", "afk"];
  function phoneView(snap, x) {
    x = x || {};
    var me = snap.me, o = snap.o, mine = snap.mine, over = !!snap.over, btw = x.between || null;
    var v = { v: 1, me: me, step: x.step, ask: x.ask || null, busy: !!x.busy, vid: o.version,
      o: { pick: o.pick, ask: o.ask, wrong: o.wrong, limit: o.limit, flips: o.flips, gender: o.gender, cast: o.cast, first: o.first },
      cast: snap.cast.slice(), size: snap.size, ph: snap.ph, cur: snap.cur, need: snap.need.slice(), gn: snap.gn, tot: snap.tot.slice(), target: snap.target, firstSeat: snap.firstSeat,
      pl: snap.players.map(function (p, i) { var q = (x.pl && x.pl[i]) || {}; return { n: p.name, hex: q.hex || "#888", cpu: !!q.cpu, away: !!q.away, picked: !!p.picked }; }),
      qlog: snap.qlog.map(function (e) { return { s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0, q: copy(e.q) }; }),
      wrong: [snap.wrong[0].slice(), snap.wrong[1].slice()], skip: snap.skip.slice(), asked: snap.asked.slice(), tn: snap.tn.slice(), left: snap.left.slice(),
      mine: { secret: btw ? null : mine.secret, picked: btw ? false : mine.picked, down: btw ? [] : mine.down.slice(), up: btw ? snap.cast.slice() : mine.up.slice(), suggest: btw ? [] : mine.suggest.slice() },
      asksLeft: snap.asksLeft, last: snap.last ? copy(snap.last) : null, lg: btw ? legalBrief([]) : legalBrief(snap.legal),
      over: over, winner: snap.winner, why: snap.why, say: x.say || null,
      hist: snap.hist.map(function (h) { return { n: h.n, winner: h.winner, why: h.why, secrets: h.secrets.slice() }; }) };
    if (btw) v.btw = { n: btw.n, winner: btw.winner, why: btw.why, text: btw.text, secrets: btw.secrets.slice(), tot: btw.tot.slice(), first: btw.first, final: !!btw.final };
    if (over && snap.reveal) v.reveal = { secrets: snap.reveal.secrets.slice(), down: [snap.reveal.down[0].slice(), snap.reveal.down[1].slice()] };
    return v;
  }
  /* what the TV table is built from: snapshot(G, -1) and nothing else; the secrets only when the game is over */
  var TV_KEYS = ["o", "cast", "size", "ph", "cur", "need", "gn", "tot", "target", "firstSeat", "pl", "qlog", "wrong", "skip", "asked", "left", "last", "over", "winner", "why", "reveal", "hist", "log"];
  function tvView(snap) {
    var v = { o: copy(snap.o), cast: snap.cast.slice(), size: snap.size, ph: snap.ph, cur: snap.cur, need: snap.need.slice(), gn: snap.gn, tot: snap.tot.slice(), target: snap.target, firstSeat: snap.firstSeat,
      pl: snap.players.map(function (p) { return { n: p.name, picked: !!p.picked }; }),
      qlog: snap.qlog.map(function (e) { return { s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0, q: copy(e.q) }; }),
      wrong: [snap.wrong[0].slice(), snap.wrong[1].slice()], skip: snap.skip.slice(), asked: snap.asked.slice(), left: snap.left.slice(), last: snap.last ? copy(snap.last) : null,
      over: !!snap.over, winner: snap.winner, why: snap.why, reveal: null, hist: snap.hist.map(function (h) { return { n: h.n, winner: h.winner, why: h.why, secrets: h.secrets.slice() }; }), log: snap.log.slice() };
    if (snap.over && snap.reveal) v.reveal = { secrets: snap.reveal.secrets.slice() };
    return v;
  }
  var PURE = { plural: plural, ord: ord, candMasks: candMasks, publicOf: publicOf, ctxOf: ctxOf, applyStep: applyStep, stepsFor: stepsFor, linesFor: linesFor, whyText: whyText, legalBrief: legalBrief,
    phoneView: phoneView, tvView: tvView, PHONE_KEYS: PHONE_KEYS, TV_KEYS: TV_KEYS, nameOfId: nameOfId };
  g.GuessWhoParty = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "guesswho", PREV = null, KEY = "party-guesswho-live";   // PREV: how the last game here ended (the House starters "alternate" and "the loser starts" read it). KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function BG() { return g.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (g.performance && performance.now) ? performance.now() : Date.now(); }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 24; }
  function spd() { return g.__gwSpeed > 0 ? +g.__gwSpeed : 1; }   // tests only: a factor on every pause and animation
  function faces() { return GW.Faces; }
  function face(id, size, o) { var F = faces(); return F ? F.svg(id, Object.assign({ size: size, title: false }, o || {})) : ""; }

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500) ---------- */
  var GLYPHS = {
    gwface: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.1"/><circle cx="15" cy="10" r="1.1"/><path d="M8 14.5c1.6 2.2 6.4 2.2 8 0"/>',
    gwlens: '<circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/><path d="M8 8.5c.8-1.2 2.2-1.6 3.4-1.2"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "gwlens"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["gwface", "gwlens"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="guesswho"]); every text of the table is at least 21 px ---------- */
  var Q = 'html[data-pgame="guesswho"] ';
  var CSS = [
    'html[data-pgame="guesswho"], html[data-game="guesswho"] { --accent: #a17a44; --accent-bright: #bda180; --accent-deep: #312617; --accent-ink: #1d170e; --accent-text: #af8a59; --accent-paper: #69502f; --accent-glow: rgba(161, 122, 68, .3); --gw-line: rgba(189, 161, 128, .42); --gw-yes: #8ee6a8; --gw-no: #ffa08f; --gw-ink: #1d170e; }',
    Q + ".gw-sw{display:inline-block;flex:none;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.25),0 0 0 2px rgba(255,255,255,.2);background:var(--sw,#888)}",
    Q + ".gw-sw.is-b{border-radius:7px}",
    Q + ".gw-t{position:relative;display:flex;flex-direction:column;gap:10px;width:100%;height:calc(100vh - 10.75rem);min-height:0;overflow:hidden}",
    Q + ".gw-t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".gw-top{flex:none;display:flex;align-items:center;gap:30px;min-height:70px}",
    Q + ".gw-turn{flex:none;display:flex;align-items:center;gap:14px;min-height:56px;max-width:47%;font:400 32px/1.1 var(--font-display);color:var(--text-1);white-space:nowrap}",
    Q + ".gw-turn span#gwTurnT{overflow:hidden;text-overflow:ellipsis}",
    Q + ".gw-call{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:18px;min-height:64px;margin:0;padding:4px 28px;box-sizing:border-box;border-radius:14px;background:rgba(29,23,14,.82);box-shadow:inset 0 0 0 2px var(--gw-line);text-align:center;max-width:100%}",
    Q + ".gw-call b{font:700 46px/1.05 var(--font-ui);letter-spacing:.02em;color:var(--accent-bright);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:.06em 0 .2em;margin:-.06em 0 -.2em}",   /* the padding keeps the tails of g p y inside the clip ("flips", "game" lost them); the margin keeps the layout */
    Q + ".gw-call span{font:600 30px/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".gw-call span:empty{display:none}",
    Q + ".gw-call.is-yes{box-shadow:inset 0 0 0 3px var(--gw-yes);background:rgba(12,52,28,.86)}",
    Q + ".gw-call.is-yes b{color:var(--gw-yes);font-size:58px}",
    Q + ".gw-call.is-no{box-shadow:inset 0 0 0 3px var(--gw-no);background:rgba(66,22,14,.86)}",
    Q + ".gw-call.is-no b{color:var(--gw-no);font-size:58px}",
    Q + ".gw-call.is-win{box-shadow:inset 0 0 0 3px #ffd06a;background:rgba(60,44,6,.88)}",
    Q + ".gw-call.is-win b{color:#ffe08f}",
    Q + ".gw-main{flex:1;min-height:0;display:grid;grid-template-columns:var(--sw,560px) minmax(0,1fr) var(--sw,560px);column-gap:22px;align-items:start}",
    Q + ".gw-main[hidden],.gw-pickp[hidden],.gw-end[hidden],.gw-foot[hidden]{display:none}",
    Q + ".gw-side{display:flex;flex-direction:column;gap:8px;min-width:0}",
    Q + ".gw-hd{display:flex;align-items:center;gap:12px;min-height:44px;font:700 38px/1.1 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".gw-hd h2{margin:0;font:inherit;min-width:0;overflow:hidden;text-overflow:ellipsis;padding-bottom:.15em;margin-bottom:-.15em}",
    Q + ".gw-side.is-turn .gw-hd h2{text-decoration:underline;text-decoration-color:var(--seat);text-decoration-thickness:4px;text-underline-offset:6px}",
    Q + ".gw-side.is-turn .gw-hd::after{content:'';flex:none;border-left:20px solid var(--seat);border-top:12px solid transparent;border-bottom:12px solid transparent}",
    Q + ".gw-cnt{margin:0;font:700 38px/1.1 var(--font-ui);color:var(--accent-bright);white-space:nowrap;min-height:42px}",
    Q + ".gw-gal{display:grid;grid-template-columns:repeat(var(--cols,6),var(--fw,88px));gap:8px var(--gg,8px);justify-content:start;padding:8px calc(8px + var(--gx,0px));border-radius:12px;background:rgba(29,23,14,.7);box-shadow:inset 0 0 0 3px var(--seat,#bda180)}",
    Q + ".gw-f{position:relative;display:flex;flex-direction:column;align-items:center;width:var(--fw,88px);transition:opacity .45s,filter .45s}",
    Q + ".gw-f svg{display:block;width:var(--fw,88px);height:calc(var(--fw,88px) * 1.2)}",
    Q + ".gw-f .gw-n{font:700 37px/1.02 var(--font-ui);margin-top:2px;letter-spacing:-.03em;color:var(--text-1);white-space:nowrap;max-width:calc(100% + var(--gg,8px) - 4px);margin-inline:calc(2px - var(--gg,8px) / 2);overflow:hidden;text-overflow:clip;padding-bottom:.2em;margin-bottom:-.2em}",   /* Dec 2026: 26 px or more in the TV picture; the columns are spread so two names never touch; the padding keeps the tail of the g in "Hugo" */
    Q + ".gw-f.is-out{opacity:.3;filter:grayscale(.85)}",
    Q + ".gw-f.is-out::after{content:'';position:absolute;left:6%;top:3%;width:88%;height:calc(var(--fw,88px) * 1.2 * .94);pointer-events:none;background:linear-gradient(45deg,transparent 46%,#f6efdc 46% 54%,transparent 54%),linear-gradient(-45deg,transparent 46%,#f6efdc 46% 54%,transparent 54%)}",
    Q + ".gw-f.is-out .gw-n{text-decoration:line-through;text-decoration-thickness:3px}",
    Q + ".gw-mid{display:flex;flex-direction:column;gap:8px;min-width:0;height:100%;min-height:0}",
    Q + ".gw-qh{margin:0;display:flex;align-items:center;min-height:44px;font:700 32px/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".gw-log{flex:1;min-height:0;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;overflow:hidden}",
    Q + ".gw-q{flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;row-gap:2px;align-items:center;padding:8px 18px 10px;border-radius:14px;background:rgba(29,23,14,.78);box-shadow:inset 6px 0 0 var(--seat,#888),inset 0 0 0 2px var(--gw-line);animation:gwIn .45s ease-out both}",
    Q + ".gw-qw{grid-column:1;font:700 24px/1.2 var(--font-ui);color:var(--seat,#fff);display:flex;align-items:center;gap:10px;white-space:nowrap}",
    Q + ".gw-qt{grid-column:1;font:600 31px/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".gw-qa{grid-column:2;grid-row:1 / span 2;font:800 44px/1 var(--font-ui);letter-spacing:.03em;padding:6px 18px;border-radius:12px;white-space:nowrap}",
    Q + ".gw-q.is-yes .gw-qa{color:#0c3420;background:var(--gw-yes)}",
    Q + ".gw-q.is-no .gw-qa{color:#4a1208;background:var(--gw-no)}",
    Q + ".gw-q.is-right .gw-qa{color:#3d2a00;background:#ffd06a}",
    Q + ".gw-q.is-wrong .gw-qa{color:#4a1208;background:var(--gw-no)}",
    Q + ".gw-q.is-skip{box-shadow:inset 6px 0 0 var(--seat,#888),inset 0 0 0 2px var(--gw-line);opacity:.92}",
    Q + ".gw-q.is-skip .gw-qt{font-size:27px;color:var(--text-2)}",
    Q + ".gw-empty{flex:none;margin:0;padding:18px;border-radius:14px;box-shadow:inset 0 0 0 2px var(--gw-line);font:600 32px/1.3 var(--font-ui);color:var(--text-2);text-align:center}",
    "@keyframes gwIn{from{transform:translateY(-14px) scale(.96);opacity:0}to{transform:none;opacity:1}}",
    Q + ".gw-foot{flex:none;margin:0;padding:2px 8px;font:500 32px/1.12 var(--font-ui);color:var(--text-2);text-align:center}",
    Q + ".gw-say{flex:none;margin:0;min-height:30px;font:600 24px/1.25 var(--font-ui);color:var(--accent-bright);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".gw-say:empty{visibility:hidden}",
    Q + ".gw-pickp{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center}",
    Q + ".gw-pickp h2{margin:0;font:400 54px/1.1 var(--font-display);color:var(--text-1)}",
    Q + ".gw-pickp p{margin:0;font:600 30px/1.3 var(--font-ui);color:var(--text-2);max-width:1200px}",
    Q + ".gw-ready{list-style:none;margin:0;padding:0;display:flex;gap:50px;justify-content:center;align-items:center;font:700 38px/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".gw-ready li{display:flex;align-items:center;gap:16px;padding:12px 30px;border-radius:16px;background:rgba(29,23,14,.78);box-shadow:inset 0 0 0 3px var(--gw-line)}",
    Q + ".gw-ready li.is-ready{box-shadow:inset 0 0 0 4px var(--accent-bright);color:var(--accent-bright)}",
    Q + ".gw-tick{flex:none;width:44px;height:44px;border-radius:50%;box-shadow:inset 0 0 0 4px var(--gw-line);position:relative}",
    Q + ".gw-ready li.is-ready .gw-tick{background:var(--accent);box-shadow:none}",
    Q + ".gw-ready li.is-ready .gw-tick::after{content:'';position:absolute;left:14px;top:6px;width:11px;height:22px;border:solid #fff;border-width:0 5px 5px 0;transform:rotate(45deg)}",
    Q + ".gw-end{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px 30px;box-sizing:border-box;background:#17120a;border-radius:18px;text-align:center;box-shadow:inset 0 0 0 3px var(--gw-line)}",
    Q + ".gw-end h2{margin:0;font:400 62px/1.05 var(--font-display);color:var(--accent-bright)}",
    Q + ".gw-why{margin:0;font:700 36px/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".gw-secs{display:flex;gap:70px;justify-content:center;align-items:flex-start}",
    Q + ".gw-sec{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 26px 12px;border-radius:16px;background:rgba(43,34,22,.9);box-shadow:inset 0 0 0 4px var(--seat,#888)}",
    Q + ".gw-sec figcaption{font:700 28px/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".gw-sec b{font:700 40px/1.1 var(--font-ui);color:var(--accent-bright)}",
    Q + ".gw-sec.is-win{box-shadow:inset 0 0 0 4px #ffd06a,0 0 36px rgba(255,208,106,.4)}",
    Q + ".gw-series{margin:0;font:700 34px/1.2 var(--font-ui);color:var(--accent-bright)}",
    Q + ".gw-next{min-height:72px;padding:10px 44px;border:0;border-radius:16px;cursor:pointer;font:800 36px/1.1 var(--font-ui);color:var(--accent-ink);background:var(--accent-bright);box-shadow:0 0 0 4px #fff3c4,0 8px 24px rgba(0,0,0,.5)}",
    Q + ".gw-next[hidden]{display:none}",
    Q + ".gw-next:focus{outline:4px solid #fff;outline-offset:3px}",
    Q + ".gw-meta{margin:0;font:600 24px/1.3 var(--font-ui);color:var(--text-2)}",
    /* the lobby extras */
    Q + ".gwp-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".gwp-sec .bg-row__desc,.gwp-res .bg-row__desc{color:var(--text-2)}",
    Q + ".bg-fp__face .gw-coin{display:grid;place-items:center;width:100%;height:100%;font:400 var(--fs-xl)/1 var(--font-display);color:#1d170e}",
    'html[data-pgame="guesswho"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".gw-t *{animation:none !important;transition:none !important}"
  ].join("\n").replace(/(-?\d*\.?\d+)px/g, function (m, v) { v = +v; return Math.abs(v) <= 1 ? m : Math.round(v / 24 * 1e4) / 1e4 + "rem"; });   // (drawn in px on a 1920 x 1080 page, where 1rem = 24px; as rem the 960 x 540 page of a Fire TV app shows the very same table)
  (function addCSS() { if (document.getElementById("gwt-css")) return; var st = document.createElement("style"); st.id = "gwt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, youngest: Luxe seat number of the youngest phone} ---------- */
  function defaults() { return { version: "classic", over: {}, youngest: 0 }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version" && k !== "youngest") d.over[k] = c.over[k]; });
    d.youngest = Math.max(0, Math.floor(+c.youngest) || 0);
    return d;
  }
  /* the options the table is played with: the engine's normalize() */
  function eff(c, n, yIx) {
    var x = {}, k; for (k in (c.over || {})) x[k] = c.over[k];
    if (x.first === "youngest") x.youngest = yIx == null ? 0 : yIx;
    return E.normalize(E.versionOpts(c.version, x), n || 2);
  }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* the rows api.rules draws: the engine's House rows for this Version and rules. The engine says [.., house (1 = House), ..]; the Party lobby's row[4] means OFFICIAL, so it is flipped. */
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
  var STRENGTH = "Computer players, as measured over thousands of games: Easy beats a player who asks at random about 19 games in 20, Medium beats Easy about 4 in 5, Hard beats Medium about 3 in 5. There is no Expert setting: it measured no stronger than Hard.";
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = 2, o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^gwp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], rsec = secs[1], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>This table:</b> " + esc(E.describe(o) + ". " + STRENGTH));
    // the youngest player goes first (computers have no age); nobody picked = the first seat
    if (o.first === "youngest" && rsec) {
      var ph = seatedPhones(), yo = ph.filter(function (p) { return p.seat === cfg.youngest; })[0];
      var row = '<div class="ps-rule"><span class="bg-tag bg-tag--official">official</span><button type="button" class="bg-row aibtn" id="gwpYoung"><span class="bg-row__main"><span class="bg-row__title">Youngest player</span></span><span class="bg-sr">: </span><span class="ps-val">' + esc(yo ? yo.name : ph.length ? "Press OK to choose" : "Join from a phone first") + "</span></button></div>";
      var rr = null;
      Array.prototype.forEach.call(rsec.querySelectorAll(".ps-rule"), function (r) { var t = r.querySelector(".bg-row__title"); if (t && /Who starts/.test(t.textContent)) rr = r; });
      if (rr) rr.insertAdjacentHTML("afterend", row); else { var pr = rsec.querySelector(".ps-rules"); if (pr) pr.insertAdjacentHTML("afterbegin", row); }
    }
    if (api.paintIcons) api.paintIcons(el);
    var yb = el.querySelector("#gwpYoung"); if (yb) yb.onclick = function () {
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
    return v.name + (k ? " · custom rules" : "");
  }

  /* ---------- brief 101: Party save and continue (partysave.js: kit). The game is kept at a safe point after every move; Continue, Save and quit and the phones coming back by name are the host's ---------- */
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Guess Who", key: KEY, E: E, min: 2, max: 2, eff: eff, defaults: defaults, versionName: versionName, loose: { first: 1, youngest: 1 },
    text: function (G) { return "game " + G.gn + ", " + plural(G.turns, "turn"); } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n !== 2) throw new Error("Guess Who needs exactly 2 seats");
    var f = function () { return (H.pace() || 1.8) / 1.8; };                                    // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(30, Math.round(ms * f() * spd())); };               // an animation's length
    var wait = function (ms) { return H.sleep(Math.max(0, ms) * spd() / 1.8); };                 // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) * spd() / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = g.__gwp = { moves: 0, asks: 0, answers: 0, flips: 0, guesses: 0, wrongs: 0, skips: 0, picks: 0, games: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, askOpen: 0, rejected: 0, mismatch: 0, saves: 0, events: [], scale: 1, finished: false, resumed: false, reveals: 0, errors: 0, nexts: 0, E: E, PURE: PURE };

    // ---- the players: seat 0 = left gallery, seat 1 = right gallery (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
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
      G = E.newGame(o, players, g.__gwSeed != null ? g.__gwSeed >>> 0 : null, PREV && PREV.sig === sig ? { first: PREV.first, winner: PREV.winner } : null);
    }
    stats.G = G;
    var O = G.o, SIZE = G.cast.length, COLS = SIZE / 4, CHOOSE = O.pick === "choose", SC = PURE.ctxOf(G);

    // ---- the TV screen ----
    H.frame('<div class="gw-t" id="gwt"><div class="gw-top"><div class="gw-turn" id="gwTurn" role="status" data-stage-text><span class="gw-sw" id="gwSw" aria-hidden="true"></span><span id="gwTurnT"></span></div>' +
      '<div class="gw-call" id="gwCall" aria-live="polite" data-stage-text><b id="gwCallT"></b><span id="gwCallS"></span></div></div>' +
      '<div class="gw-main" id="gwMain"></div>' +
      '<div class="gw-pickp" id="gwPickP" hidden><h2>Choose a secret person</h2><p>Each player secretly chooses one person on their own phone. Nobody sees anybody else\'s choice.</p><ul class="gw-ready" id="gwReady" aria-label="Who is ready"></ul></div>' +
      '<p class="gw-say" id="gwSay" aria-live="polite"></p>' +
      '<p class="gw-foot" id="gwFoot">Dimmed faces are ruled out by the answers a player has been given. That is what the answers prove, not what a player flipped down.</p>' +
      '<div class="gw-end" id="gwEnd" hidden></div></div>', "Players: use your phones");
    var $ = H.$, root = $("gwt"), FW = 88, D = PURE.publicOf(E.snapshot(G, -1)), TV = PURE.tvView(E.snapshot(G, -1)), busy = false, finished = false, epoch = 0;
    var fpShow = !resumed, shownOver = false, dotsT = 0, dots = 0, pushT = 0, callTok = 0, pickTok = 0, chain = Promise.resolve();
    var askOpen = {}, askN = [0, 0], SNAP = [null, null], mv = null, ent = [], btw = null, gateRes = null, gateTv = false, lastGuess = null, say = null;
    function ph() { return busy && mv ? mv.kind : G.ph; }                       // the phase the table shows (the engine is a move ahead while a move is animated)
    function curSeat() { return busy && mv ? mv.s : G.cur; }
    H.music(ID);   // guesswho/music.js: the solo page's own style

    // ---- the two galleries (built once; a face is dimmed from the display state D) ----
    (function build() {
      var h = "", t, i;
      for (t = 0; t < 2; t++) {
        h += '<section class="gw-side" id="gwSide' + t + '" style="--seat:' + hex(t) + '"><div class="gw-hd"><span class="gw-sw' + (t ? " is-b" : "") + '" style="--sw:' + hex(t) + '" aria-hidden="true"></span><h2><span id="gwName' + t + '">' + esc(G.players[t].name) + '</span>\'s board</h2></div>' +
          '<p class="gw-cnt" id="gwCnt' + t + '"></p><div class="gw-gal" id="gwGal' + t + '" role="group" aria-label="The faces ' + esc(G.players[t].name) + ' still has to consider">';
        for (i = 0; i < SIZE; i++) h += '<div class="gw-f" data-f="' + G.cast[i] + '">' + face(G.cast[i], FW) + '<span class="gw-n">' + esc(E.NAMES[G.cast[i]]) + "</span></div>";
        h += "</div></section>";
        if (t === 0) h += '<section class="gw-mid"><h2 class="gw-qh" id="gwQH">Questions and answers</h2><ol class="gw-log" id="gwLog" aria-label="Questions and answers, newest first"></ol></section>';
      }
      $("gwMain").innerHTML = h;
      root.style.setProperty("--cols", COLS);
    })();
    var cellEl = [{}, {}];
    [0, 1].forEach(function (t) { var els = $("gwGal" + t).querySelectorAll(".gw-f"); for (var i = 0; i < els.length; i++) cellEl[t][+els[i].getAttribute("data-f")] = els[i]; });
    function paintGal(t) {
      var cm = D.cm[t];
      for (var i = 0; i < SIZE; i++) { var id = G.cast[i], el = cellEl[t][id], out = !((cm >> id) & 1); if (el && el._o !== out) { el._o = out; el.classList.toggle("is-out", out); } }
      var c = $("gwCnt" + t), tx = nm(t) + ": " + plural(D.left[t], "possible face"); if (c.textContent !== tx) c.textContent = tx;
    }
    function domOut(t) { var out = []; for (var i = 0; i < SIZE; i++) if (cellEl[t][G.cast[i]].classList.contains("is-out")) out.push(G.cast[i]); return out; }
    stats.domOut = domOut;

    // ---- the log: every public question, its answer, newest on top ----
    function entHtml(e) {
      var w = nm(e.s), sw = '<span class="gw-sw' + (e.s ? " is-b" : "") + '" style="--sw:' + hex(e.s) + ';width:.9167rem;height:.9167rem" aria-hidden="true"></span>';
      if (e.k === "ask") return '<li class="gw-q is-ask ' + (e.a ? "is-yes" : "is-no") + '" style="--seat:' + hex(e.s) + '" data-n="' + e.n + '"><span class="gw-qw">' + sw + esc(w + "'s " + PURE.ord(e.n) + " question") + '</span><span class="gw-qt">' + esc(e.t) + '</span><b class="gw-qa">' + (e.a ? "YES" : "NO") + "</b></li>";
      if (e.k === "guess") return '<li class="gw-q is-guess ' + (e.ok ? "is-right" : "is-wrong") + '" style="--seat:' + hex(e.s) + '"><span class="gw-qw">' + sw + esc(w + "'s guess") + '</span><span class="gw-qt">' + esc("Is it " + E.NAMES[e.id] + "?") + '</span><b class="gw-qa">' + (e.ok ? "RIGHT" : "WRONG") + "</b></li>";
      return '<li class="gw-q is-skip" style="--seat:' + hex(e.s) + '"><span class="gw-qw">' + sw + esc(w) + '</span><span class="gw-qt">' + esc(w + " misses a turn") + "</span></li>";
    }
    function renderLog() {
      var l = $("gwLog"); if (!l) return;
      var html = ent.length ? ent.slice(-12).reverse().map(entHtml).join("") : '<li class="gw-empty">No question yet</li>';
      if (l._h !== html) { l._h = html; l.innerHTML = html; }
      fitLog(l);
    }
    function fitLog(l) {   // only whole entries: the oldest ones that do not fit are dropped from the end (newest is on top)
      var guard = 0; while (l.children.length > 1 && l.scrollHeight > l.clientHeight + 1 && guard++ < 40) l.removeChild(l.lastElementChild);
    }
    function addEnt(e) { ent.push(e); if (ent.length > 60) ent.splice(0, 20); renderLog(); }
    function rebuildEnt() {   // a resumed game: the questions asked so far, then the wrong guesses (the engine's log does not say how they interleaved)
      var sn = E.snapshot(G, -1); ent = sn.qlog.map(function (e) { return { k: "ask", s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0 }; });
      [0, 1].forEach(function (s) { sn.wrong[s].forEach(function (id) { ent.push({ k: "guess", s: s, id: id, ok: false }); }); });
    }

    // ---- the ready ticks of the secret-pick phase (a tick per seat, never a face) ----
    function renderReady() {
      var pick = ph() === "pick" && !fpShow && !shownOver && !btw, el = $("gwReady");
      var was = $("gwPickP").hidden; $("gwPickP").hidden = !pick; $("gwMain").hidden = pick; $("gwFoot").hidden = pick;
      if (was !== $("gwPickP").hidden) layoutBoard();
      if (!pick) return;
      el.innerHTML = [0, 1].map(function (t) { var rd = !!D.picked[t]; return '<li class="' + (rd ? "is-ready" : "") + '" data-ready="' + (rd ? 1 : 0) + '"><span class="gw-tick" aria-hidden="true"></span><span>' + esc(rd ? nm(t) + ": ready" : "Waiting for " + nm(t)) + "</span></li>"; }).join("");
    }
    function layoutBoard() {
      var a = $("gwMain"); if (!a || !a.isConnected || a.hidden) return false;
      var aw = a.clientWidth, ah = a.clientHeight; if (!aw || !ah) return false;
      var u = remPx() / 24, dp = Math.max(1, Math.round(g.devicePixelRatio || 1));   // u: the page's size against 1920 x 1080 (a Fire TV app's page is 960 x 540)
      var gap = 22 * u, pad = 16 * u, gp = 8 * u, hd = (44 + 42 + 16 + 16) * u, NW = 102 * u, NP = NW + 4 * u;   // NW: the widest name ("Soren" in 37 px is 101 px), NP: the narrowest column it needs (Dec 2026)
      var midW = clamp(Math.floor(aw * .24), 340 * u, 600 * u), sideW = Math.floor((aw - midW - 2 * gap) / 2);
      var fwW = (sideW - pad - (COLS - 1) * gp) / COLS, fwH = ((ah - hd - 3 * gp) / 4 - 40 * u) / 1.2;
      FW = Math.max(36 * u, Math.floor(Math.min(fwW, fwH) * dp) / dp);
      var gg = Math.max(gp, Math.ceil((NP - FW) * dp) / dp), gx = Math.max(0, Math.ceil(((NW - FW) / 2 - 6 * u) * dp) / dp);   // a face plus its gap is never narrower than a name; the outer names stay on the board
      if (COLS * FW + (COLS - 1) * gg + pad + 2 * gx > sideW) FW = Math.max(36 * u, Math.floor((sideW - pad - 2 * gx - (COLS - 1) * gg) / COLS * dp) / dp);
      var gw = COLS * FW + (COLS - 1) * gg + pad + 2 * gx;
      root.style.setProperty("--fw", FW + "px"); root.style.setProperty("--sw", gw + "px"); root.style.setProperty("--gg", gg + "px"); root.style.setProperty("--gx", gx + "px");
      return true;
    }

    // ---- the turn line, the call-out, the status ----
    function turnText() {
      if (fpShow) return "Who asks first?";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "";
      if (btw) return "Game " + btw.n + " is over";
      if (busy && mv && mv.txt) return mv.txt;
      if (ph() === "pick") { var w = [0, 1].filter(function (t) { return !D.picked[t]; }); return w.length === 2 ? "Choosing secret people" : w.length === 1 ? nm(w[0]) + " is choosing a secret person" : "Both secret people are chosen"; }
      var s = curSeat(), who = nm(s);
      if (ph() === "flip") return who + " is flipping faces";
      return who + " is thinking" + ".....".slice(0, dots % 4);
    }
    function setTurn() {
      var el = $("gwTurnT"); if (!el) return;
      var t = turnText(); if (el.textContent !== t) el.textContent = t;
      var s = shownOver ? (G.winner >= 0 ? G.winner : G.cur) : curSeat(), sw = $("gwSw");
      sw.style.setProperty("--sw", hex(clamp(s, 0, 1))); sw.classList.toggle("is-b", clamp(s, 0, 1) === 1); sw.style.visibility = fpShow || ph() === "pick" || btw ? "hidden" : "visible";
    }
    function statusLine() {
      if (fpShow) return "Deciding who asks first…";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "Game over";
      if (btw) return "Game " + btw.n + " is over: press OK for the next game";
      if (ph() === "pick") return "Choose a secret person on your phone";
      if (busy && mv && mv.txt) return mv.txt;
      var s = curSeat(), c = colorOf(s);
      if (H.isHuman(c)) return nm(s) + (ph() === "flip" ? ": flip faces on your phone" : ": ask on your phone");
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is thinking");
    }
    function callOut(title, sub, kind) {
      var b = $("gwCall"); if (!b) return; var tk = ++callTok;
      $("gwCallT").textContent = title; $("gwCallS").textContent = sub || ""; b.className = "gw-call" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) { try { b.animate([{ transform: "scale(.82)", opacity: .2 }, { transform: "scale(1.06)", opacity: 1, offset: .35 }, { transform: "scale(1)", opacity: 1 }], { duration: sp(380), easing: "ease-out" }); } catch (e) { } }
      return tk;
    }
    function idleCall() {
      if (fpShow) return callOut("Who asks first?", "", "calm");
      if (shownOver || btw) return;
      if (ph() === "pick") return callOut("Secret people", "Each player chooses on their own phone", "calm");
      var last = TV.last;
      if (!last) return callOut(nm(G.first) + " asks first", "Ask a yes or no question about the other player's person", "calm");
      if (last.t === "ask") return callOut(last.ans ? "YES" : "NO", nm(last.s) + ": " + last.text, last.ans ? "yes" : "no");
    }
    function sync() {
      [0, 1].forEach(function (t) { var e = $("gwName" + t); if (e && e.textContent !== nm(t)) e.textContent = nm(t); });
      setTurn(); renderReady(); renderLog(); H.status(esc(statusLine()));
    }
    function renderAll() { [0, 1].forEach(paintGal); renderLog(); renderReady(); }
    function startDots() { clearInterval(dotsT); dots = 0; dotsT = setInterval(function () { if (!H.live()) { clearInterval(dotsT); return; } dots++; if (!busy && !btw) setTurn(); }, 380); }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }

    // ================= the phones: a view built ONLY from snapshot(G, seat), told after the TV has finished a move =================
    function commit() { SNAP = [E.snapshot(G, 0), E.snapshot(G, 1)]; TV = PURE.tvView(E.snapshot(G, -1)); }
    function stepKey(i) {
      if (btw) return "b" + btw.n + ":" + epoch + ":" + askN[i];
      return G.ph === "pick" ? "pk" + i + ":" + askN[i] : "g" + G.gn + ":" + G.ph + ":" + G.ply + ":" + G.cur + ":" + epoch + ":" + askN[i];
    }
    function plInfo(i) { var c = colorOf(i); return { hex: hex(i), cpu: !H.isPhone(c), away: H.isAway(c) && H.isPhone(c) }; }
    function phoneSt(c, kind) {
      var i = ixOf(c), snap = SNAP[i] || E.snapshot(G, i);
      var v = PURE.phoneView(snap, { pl: [plInfo(0), plInfo(1)], step: stepKey(i), ask: kind || null, busy: busy, say: say ? { s: say.s, t: say.text } : null, between: btw });
      if (g.__gwAudit && g.__gwAudit.push) {   // tests only: what this push carried, and what was hidden at that moment (never read by the page)
        g.__gwAudit.push({ seat: i, json: JSON.stringify(v), ph: G.ph, over: G.over, sec: G.sec.slice(), fl: [G.fl[0].slice(), G.fl[1].slice()], pk: G.pk.slice(), sd: G.sd, rs: G.rs, btw: !!btw, gn: G.gn, ask: kind || null, t: Date.now() });
        if (g.__gwAudit.length > 6000) g.__gwAudit.splice(0, 2000);
      }
      return v;
    }
    function pushNow(force) {   // while a move is still being told (busy) the phones keep what they have: its end pushes the new view; only the Next game gate pushes inside a move
      clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; if (busy && !force) { stats.deferred = (stats.deferred || 0) + 1; return; } stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }

    // ================= animations =================
    function flash(el, kf, ms) {
      if (calm() || !el || !el.animate) return Promise.resolve();
      try { return el.animate(kf, { duration: ms, easing: "ease-out", fill: "backwards" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function pulseGal(t) { return flash($("gwGal" + t), [{ transform: "scale(1)" }, { transform: "scale(1.03)", offset: .3 }, { transform: "scale(1)" }], sp(520)); }
    async function doStep(st) {
      var who = st.s != null && G.players[st.s] ? nm(st.s) : "";
      switch (st.k) {
        case "picked": stats.picks++; PURE.applyStep(D, st, SC); H.sfx("place"); renderReady(); setTurn(); await wait(260); return;
        case "ask":
          stats.asks++; mv.txt = who + " asks a question"; setTurn();
          callOut(who + " asks", st.t, "calm"); H.sfx("coin"); await wait(1300);
          PURE.applyStep(D, st, SC); stats.answers++; addEnt({ k: "ask", s: st.s, n: st.n, t: st.t, a: st.a });
          H.sfx(st.a ? "conquer" : "discard"); callOut(st.a ? "YES" : "NO", who + ": " + st.t, st.a ? "yes" : "no");
          mv.txt = "Answer: " + (st.a ? "YES" : "NO"); setTurn(); paintGal(st.s); pulseGal(st.s);
          await wait(1700); return;
        case "flip":
          stats.flips++; mv.txt = who + " flips faces"; setTurn();
          if (!st.auto) { callOut(who + " flips faces", "", "calm"); await wait(650); } else await wait(250);
          return;
        case "guess":
          stats.guesses++; lastGuess = { s: st.s, id: st.id, ok: st.ok }; mv.txt = who + " makes a guess"; setTurn();
          callOut(who + " guesses...", "Is it " + E.NAMES[st.id] + "?", "calm"); H.sfx("coin");
          if (!calm()) flash($("gwCall"), [{ transform: "translateX(-6px)" }, { transform: "translateX(6px)", offset: .25 }, { transform: "translateX(-6px)", offset: .5 }, { transform: "translateX(6px)", offset: .75 }, { transform: "translateX(0)" }], sp(900));
          await wait(2100);
          addEnt({ k: "guess", s: st.s, id: st.id, ok: st.ok });
          if (st.ok) { H.sfx("win"); callOut("RIGHT!", who + " found " + E.NAMES[st.id], "win"); } else { stats.wrongs++; H.sfx("discard"); callOut("WRONG!", E.NAMES[st.id] + " is not " + nm(1 - st.s) + "'s person", "no"); }
          await wait(1500); return;
        case "wrong": PURE.applyStep(D, st, SC); paintGal(st.s); pulseGal(st.s); await wait(200); return;
        case "skip": stats.skips++; PURE.applyStep(D, st, SC); addEnt({ k: "skip", s: st.s }); callOut(who + " misses a turn", "A wrong guess costs your next turn", "calm"); H.sfx("bump"); await wait(1400); return;
        case "game": await gameGate(st); return;
        case "newgame": {
          PURE.applyStep(D, st, SC); ent = []; btw = null; lastGuess = null; stats.games++; epoch++; commit();   // the phones' snapshot is the new game's from here on (a view built between this and the end of the move must not carry the old game)
          renderAll(); layoutBoard(); mv.txt = ""; callOut("Game " + st.n, nm(st.first) + " asks first", "calm"); sync(); await wait(500); return;
        }
        case "over": PURE.applyStep(D, st, SC); await finalScreen(st); return;
        default: return;
      }
    }

    // ---- the end of a game of a series: both secrets, the winner, why, the series; Next game (a button, OK, or a phone) ----
    function resultHtml(info) {
      var win = info.winner, why = PURE.whyText(nm, win, info.why === "series" ? info.lastWhy : info.why, info.guessId, info.secrets);
      var h = '<h2>' + esc(info.final ? (G.o.version === "championship" ? nm(win) + " wins the series!" : nm(win) + " wins!") : nm(win) + " wins game " + info.n) + "</h2><p class=\"gw-why\">" + esc(why) + "</p><div class=\"gw-secs\">";
      [0, 1].forEach(function (s) {
        h += '<figure class="gw-sec' + (s === win ? " is-win" : "") + '" style="--seat:' + hex(s) + '" data-sec="' + s + '"><figcaption>' + esc(nm(s) + "'s person") + "</figcaption>" + face(info.secrets[s], Math.round(214 * remPx() / 24)) + "<b>" + esc(E.NAMES[info.secrets[s]]) + "</b></figure>";
      });
      h += "</div>";
      if (G.o.version === "championship") h += '<p class="gw-series">' + esc("Series: " + nm(0) + " " + info.tot[0] + " - " + info.tot[1] + " " + nm(1) + "  (first to " + G.o.target + ")") + "</p>";
      h += '<button type="button" class="gw-next" id="gwNext"' + (info.final ? " hidden" : "") + ">" + esc("Next game: " + (info.first != null ? nm(info.first) : "the other player") + " starts") + "</button>";
      return h;
    }
    function showResult(info) {
      var e = $("gwEnd"); e.innerHTML = resultHtml(info); e.hidden = false; stats.reveals++;
      var nb = $("gwNext"); if (nb && !info.final) { nb.addEventListener("click", function () { pressNext(); }); try { nb.focus({ preventScroll: true }); } catch (x) { } }
    }
    function hideResult() { var e = $("gwEnd"); if (e) { e.hidden = true; e.innerHTML = ""; } }
    function pressNext() {
      if (!btw || gateTv) return false;
      gateTv = true; stats.nexts++;
      if (gateRes) gateRes("tv");
      Object.keys(askOpen).forEach(function (c) { if (askOpen[c] === "next") { try { H.interrupt(c); } catch (e) { } } });
      return true;
    }
    function onKey(e) {
      if (!H.live() || !btw || btw.final) return;
      var k = e.key, kc = e.keyCode, ok = k === "Enter" || k === " " || k === "Spacebar" || kc === 13 || kc === 32 || kc === 23;
      if (!ok) return;
      if (document.activeElement === $("gwNext")) return;   // the button takes it (its own click)
      e.preventDefault(); e.stopPropagation(); pressNext();
    }
    document.addEventListener("keydown", onKey, true);
    async function gameGate(st) {
      var guess = lastGuess;
      btw = { n: st.n, winner: st.winner, why: st.why, secrets: st.secrets.slice(), tot: st.tot.slice(), first: null, final: false, text: "" };
      PURE.applyStep(D, st, SC); callOut(nm(st.winner) + " wins game " + st.n, "", "win"); H.sfx("win");
      // a series' next game: who asks first is already known to the engine, in the same apply
      btw.first = G.o.version === "championship" && !G.over ? G.first : null; btw.final = !!G.over;
      btw.guessId = guess ? guess.id : -1; btw.text = PURE.whyText(nm, st.winner, st.why, btw.guessId, st.secrets);
      if (btw.final) { mv.txt = ""; return; }   // the series is over too: the end screen (the next step) takes it from here
      mv.txt = ""; setTurn(); sync();
      await wait(1500); if (!H.live()) return;
      showResult({ n: st.n, winner: st.winner, why: st.why, guessId: btw.guessId, secrets: st.secrets, tot: st.tot, first: btw.first, final: false });
      H.hint("Press OK for the next game"); pushNow(true);
      gateTv = false; var humans = [0, 1].filter(function (s) { return H.isHuman(colorOf(s)); });
      await new Promise(function (res) {
        var done = false, timer = 0;
        function fin(v) { if (done) return; done = true; gateRes = null; clearInterval(timer); res(v); }
        gateRes = fin;
        [0, 1].forEach(function (s) {
          var c = colorOf(s); if (!H.isHuman(c)) return;
          askN[s]++; askOpen[c] = "next"; stats.askOpen++;
          H.turn(c, phoneSt(c, "next"), { title: "Next game", sub: "Press OK when everyone is ready", timeoutMs: g.__gwTO || 0 }).then(function (r) {
            delete askOpen[c];
            if (r && r.id === "move" && r.data && r.data.t === "next") { gateTv = true; stats.nexts++; fin("phone"); }
          });
        });
        // nobody to press it (two computers, or the phones are away): go on by themselves after a beat
        var idle = 0;
        timer = setInterval(function () {
          if (!H.live()) { fin("quit"); return; }
          var any = [0, 1].some(function (s) { return H.isHuman(colorOf(s)); });
          idle = any ? 0 : idle + 250;
          if (idle >= 4200 * spd() * f()) fin("time");
        }, 250);
      });
      Object.keys(askOpen).forEach(function (c) { if (askOpen[c] === "next") { try { H.interrupt(c); } catch (e) { } } });
      hideResult(); gateTv = false;
    }
    async function finalScreen(st) {
      // the game (and a series) is over: the winner first, then both secrets and why
      var guess = lastGuess, winner = st.winner, series = G.o.version === "championship";
      var lastWhy = st.why === "series" ? (G.hist.length ? G.hist[G.hist.length - 1].why : "guess") : st.why;
      shownOver = true; btw = null; mv.txt = ""; sync();
      var gid = guess ? guess.id : -1;
      callOut(nm(winner) + " wins" + (series ? " the series" : "") + "!", PURE.whyText(nm, winner, lastWhy, gid, st.secrets), "win"); H.sfx("win");
      await wait(1800); if (!H.live()) return;
      showResult({ n: G.gn, winner: winner, why: st.why, lastWhy: lastWhy, guessId: gid, secrets: st.secrets, tot: st.tot, first: null, final: true });
      stats.finalShown = true;
    }

    // ================= the moves =================
    function mismatchNow() { return JSON.stringify(D) !== JSON.stringify(PURE.publicOf(E.snapshot(G, -1))); }
    async function doApply(m) {
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; stats.lastReject = r.msg; return false; }
      var s = m.s, ev = r.ev, steps = PURE.stepsFor(ev, SC), lines = PURE.linesFor(ev, nm), line = null;
      mv = { s: s, kind: m.t === "pick" ? "pick" : m.t === "flip" ? "flip" : "ask", txt: "" }; busy = true; epoch++;
      try { if (GW.Brain && GW.Brain.react) line = GW.Brain.react(G, ev); } catch (x) { line = null; }
      say = null; stats.moves++; stats.events.push(ev.map(function (e) { return e.e; }).join(">")); if (stats.events.length > 300) stats.events.splice(0, 150);
      saveLive();
      try { for (var i = 0; i < steps.length; i++) { if (!H.live()) return true; await doStep(steps[i]); } } catch (err) { stats.errors++; stats.lastError = String(err && err.stack || err); if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      if (mismatchNow()) { stats.mismatch++; D = PURE.publicOf(E.snapshot(G, -1)); renderAll(); }
      if (line && line.text) { say = line; var se = $("gwSay"); if (se) se.textContent = nm(line.s) + ": " + line.text; }
      else { var se2 = $("gwSay"); if (se2) se2.textContent = ""; }
      commit(); busy = false; mv = null;
      if (m.t === "ask" || m.t === "guess") lines.forEach(function (l) { if (l.k === "ask") H.hint(l.t); });
      sync(); pushNow();
      return true;
    }
    function applyMove(m) { var p = chain.then(function () { return doApply(m); }); chain = p.then(function () { }, function () { }); return p; }   // one move at a time, in the order they came in
    function moveFromData(s, d) {
      if (!d || typeof d !== "object") return null;
      if (d.t === "pick") return { t: "pick", s: s, id: d.id };
      if (d.t === "ask") return { t: "ask", s: s, q: d.q };
      if (d.t === "guess") return { t: "guess", s: s, id: d.id };
      if (d.t === "flip") return { t: "flip", s: s, ids: Array.isArray(d.ids) ? d.ids.slice() : [] };
      return null;
    }
    function pickCpu(s) {
      var c = colorOf(s), m = null;
      if (H.isPhone(c)) return E.defaultMove(G, s, { plain: true });   // a phone that is away: the plain move (a seeded pick, the best splitting question, the answers' flips)
      try { if (GW.Brain && GW.Brain.decide) m = GW.Brain.decide(G, s); } catch (e) { m = null; }
      if (!m || !E.moveOk(G, m)) m = E.defaultMove(G, s, { plain: true });
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the search runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c), tf = 1; try { if (GW.Brain && GW.Brain.think && !away) tf = GW.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is thinking");
      sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) return null;
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round((G.ph === "flip" ? 520 : 1100) * tf * f()) - dt - Math.round(260 * f()));
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (select, then confirm, there); the answer is checked by the engine */
    async function humanMove(s, c) {
      var ep = epoch, kind = G.ph === "flip" ? "flip" : "ask"; askN[s]++; stats.askOpen++;
      H.hint(nm(s) + (kind === "flip" ? ": flip faces on your phone" : ": ask on your phone"));
      sync(); askOpen[c] = kind;
      var r = await H.turn(c, phoneSt(c, kind), { title: kind === "flip" ? "Flip faces" : "Your turn", sub: kind === "flip" ? "Flip down the faces the answer rules out" : "Ask a question or guess who", timeoutMs: g.__gwTO || 0 });
      delete askOpen[c];
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var m = moveFromData(s, r.data);
      if (!m || (kind === "flip" ? m.t !== "flip" : m.t !== "ask" && m.t !== "guess") || !E.moveOk(G, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    // ---- the pick phase (House pick:"choose"): every seat chooses at the same time, in secret ----
    async function pickSeat(s, tk) {
      var c = colorOf(s), first = true;
      while (H.live() && tk === pickTok && G.ph === "pick" && !G.pk[s]) {
        var m = null;
        if (H.isHuman(c)) {
          askN[s]++; stats.askOpen++; askOpen[c] = "pick"; sync();
          var r = await H.turn(c, phoneSt(c, "pick"), { title: "Choose your person", sub: "Tap a face, then confirm", timeoutMs: g.__gwTO || 0 });
          delete askOpen[c];
          if (!H.live() || tk !== pickTok) return;
          if (r && r.id === "move") {
            var pm = moveFromData(s, r.data);
            if (!pm || pm.t !== "pick" || !E.moveOk(G, pm)) { stats.rejected++; H.toast("That choice is not allowed. Try again."); continue; }
            m = pm; stats.phoneMoves++;
          } else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted (a rejoin, a rig): the seat is a person's again, ask again
          else continue;
        } else {
          // a computer, or a phone that is away: a short random beat, so the seats are ready at different times
          var away = H.isPhone(c);
          await wait((first ? 700 : 400) + Math.random() * (away ? 1800 : 1200)); first = false;
          if (!H.live() || tk !== pickTok || G.ph !== "pick" || G.pk[s]) return;
          if (H.isHuman(c)) continue;
          m = pickCpu(s); if (!m) return;
          if (away) stats.awayMoves++; else stats.cpuMoves++;
        }
        if (m && !(await applyMove(m))) await wait(100);
      }
    }
    async function pickPhase() {
      var tk = ++pickTok, loops = [], s;
      for (s = 0; s < n; s++) if (!G.pk[s]) loops.push(pickSeat(s, tk));
      await Promise.all(loops);
      await chain;
    }
    async function loop() {
      while (H.live() && !G.over) {
        syncPlayers();
        if (G.ph === "pick") { sync(); pushNow(); await pickPhase(); if (!H.live()) return; if (G.ph === "ask") { renderAll(); layoutBoard(); callOut(nm(G.first) + " asks first", "Both secret people are chosen", "calm"); await wait(1300); } continue; }
        var s = G.cur, c = colorOf(s), ep = epoch, m = null;
        startDots(); sync(); pushNow();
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
    H.onView(function () { stats.views++; });   // nothing travels this way in Guess Who: a phone only answers its ask
    H.onReconnect(function () { stats.reconnects++; if (!busy) commit(); pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) syncPlayers(); sync(); if (askOpen[c] && askOpen[c] !== "next") { try { H.interrupt(c); } catch (e) { } } H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      if (askOpen[c]) { try { H.interrupt(c); } catch (e) { } }
      sync(); pushNow();
    });
    if (window.GuessWhoPhoto && window.GuessWhoPhoto.on()) window.GuessWhoPhoto.page("tv");
    H.onEnd(function () { if (window.BGPhoto) window.BGPhoto.page(null); clearInterval(dotsT); clearTimeout(pushT); g.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });
    function onResize() { if (!H.live()) return; layoutBoard(); var l = $("gwLog"); if (l) { l._h = ""; renderLog(); } }
    g.addEventListener("resize", onResize);

    // the Victory rows: the winner first, then the other player
    H.standings(function () {
      var rows = G.over ? E.standings(G) : null, ser = G.o.version === "championship";
      return G.players.map(function (p, s) {
        var r = rows ? rows.filter(function (x) { return x.s === s; })[0] : null, win = !!r && r.win;
        return { name: p.name, color: hex(s), v: r ? (win ? "Wins" : "Did not find it") + (ser ? " · " + G.tot[s] + " games" : "") + " · " + plural(r.asked, "question") : "", s: [win ? 1 : 0, G.tot[s], -(r ? r.asked : 0)], win: win, at: s === G.first ? 0 : 1, k: s };
      });
    });
    /* tests: put the secrets by hand (the engine's own _setSecrets keeps its invariants) and let the turn start from them (only before the first question of a game) */
    stats.rig = function (r) {
      if (busy || fpShow || G.over || btw) return false;
      try { E._setSecrets(G, r.sec, { cur: r.cur != null ? r.cur : G.cur }); } catch (e) { stats.rigError = String(e); return false; }
      if (r.first != null) { G.first = r.first; G.cur = r.cur != null ? r.cur : r.first; }
      epoch++; pickTok++; commit(); D = PURE.publicOf(E.snapshot(G, -1)); ent = []; renderAll(); sync(); pushNow();
      Object.keys(askOpen).forEach(function (c) { try { H.interrupt(c); } catch (e) { } }); return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, ph: G.ph, cur: G.cur, ply: G.ply, turns: G.turns, gn: G.gn, ask: Object.keys(askOpen).map(function (c) { return c + ":" + askOpen[c]; }), epoch: epoch, resumed: resumed, shownOver: shownOver, btw: !!btw, picked: D.picked.slice(), left: D.left.slice(), tot: G.tot.slice(), nEnt: ent.length }; };
    stats.sync = function () { if (!busy) { layoutBoard(); commit(); D = PURE.publicOf(E.snapshot(G, -1)); renderAll(); sync(); pushNow(); } };
    stats.shot = function () { var r = $("gwGal0").getBoundingClientRect(); return { fw: FW, w: r.width, h: r.height }; };
    stats.phoneSt = function (c) { return phoneSt(c, null); };
    stats.publicNow = function () { return { D: D, real: PURE.publicOf(E.snapshot(G, -1)) }; };
    stats.tvText = function () { return root.innerText; };

    // ================= the device: scale the Brain's budgets once so Hard never freezes a slow TV =================
    function calibrate() {
      var Br = GW.Brain; if (!Br || !Br.decide || !Br.setScale) return 1;
      if (!G.players.some(function (p) { return p.skill === "hard" || p.skill === "expert"; })) return 1;
      try {
        var G0 = E.newGame({ version: "classic" }, [{ name: "a", skill: "hard" }, { name: "b", skill: "hard" }], 11), q, m0;
        for (q = 0; q < 4 && !G0.over; q++) { m0 = E.defaultMove(G0, G0.cur, { plain: true }); if (!m0 || !E.apply(G0, m0).ok) break; if (G0.ph === "flip") { m0 = E.defaultMove(G0, G0.cur, { plain: true }); E.apply(G0, m0); } }
        var t0 = now(); Br.decide(G0, G0.cur); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var sc = ms <= 400 ? 1 : clamp(400 / ms, .15, 1);
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- start: the table, who asks first, the secret people, then the questions ----
    layoutBoard(); renderAll(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    layoutBoard(); renderAll();
    H.hint(resumed ? "The saved game continues" : "Deciding who asks first…");
    stats.scale = calibrate();
    commit(); pushNow();
    if (resumed) {
      fpShow = false; rebuildEnt(); renderAll(); sync(); pushNow();
      callOut("The saved game continues", G.ph === "pick" ? "The secret people are being chosen" : nm(G.cur) + (G.ph === "flip" ? " is flipping faces" : " is asking next"), "calm");
      await wait(1500);
      if (!H.live()) return;
    } else {
      var fp = E.firstPlayer(G), B = BG();
      callOut("Who asks first?", "", "calm");
      if (fp.mode === "coin" && B && B.firstPlayer) {
        var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
        await H.first({ mode: "flip", layout: "peek", eyebrow: "Who asks first?", title: "Flip a coin to ask first", players: H.fpPlayers(), rounds: rounds, winner: fp.winner,
          face: function (v) { return '<span class="gw-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads asks first" : "Tails"; },
          result: function (w) { return { title: nm(w) + " asks first", sub: fp.why }; } }, colorOf(fp.winner));
        if (!H.live()) return;
      }
      fpShow = false; sync(); idleCall();
    }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; clearInterval(dotsT); await chain;
    try { if (GW.Brain && GW.Brain.finish) GW.Brain.finish(G); } catch (e) { }
    saveLive();
    PREV = { sig: sig, first: G.first, winner: G.winner };
    var w = nm(G.winner);
    shownOver = true; sync(); H.hint("Game over"); H.status(esc(w + " wins!")); pushNow();
    await wait(7000);
    var tv = $("gwt"); if (tv) tv.classList.add("is-over");   // the host adds New Game under the hint bar: leave it room
    if (!H.live()) return;
    var gr = E.standings(G), wr = gr.filter(function (r) { return r.win; })[0] || gr[0], lr = gr.filter(function (r) { return !r.win; })[0] || gr[1];   // brief 104: the solo page's facts
    H.over(w, [["questions, " + String(nm(wr.s)).slice(0, 12), wr.asked], ["questions, " + String(nm(lr.s)).slice(0, 12), lr.asked], [wr.left === 1 ? "face left" : "faces left", wr.left]]);
  }

  PG.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true,
    saveKit: SAVE   // brief 101: the pure save pieces (the node tests use them; the host ignores this)
  });
})(typeof window !== "undefined" ? window : globalThis);
