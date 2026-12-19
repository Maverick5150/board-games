/* GUESS WHO - the page's words and its two pure helpers: the PUBLIC display state (replayed from the engine's events, checked against snapshot(G,-1)), the whitelisted VIEW of
   a seat (built ONLY from E.snapshot(G, seat): the seat's own secret and flips, the public log, never G / G.sd / G.rs / G.sec / G.fl) and the INPUT MACHINE (what a person has chosen
   but not yet sent: a question, a face to guess, the faces of the flip pile). No DOM here: game.js draws, board.js decides what a tap means.
   window.GuessWho.Board (also module.exports). The helpers follow firestick/games/guesswho.js and guesswho-phone.js (Party Mode) so the two pages say the same things; they are copied
   here because a solo page never loads a firestick file.
   THE INPUT FLOW: ASK = tap a menu question (it is only SELECTED), the big button says "Ask: Does your person wear glasses?" and is the only thing that asks; the other path, GUESS,
   is a separate tab: tap a face, the big button says "Guess: Is it Dov?", and a SECOND confirm ("Yes, guess Dov") sends it, because a wrong guess can end the game.
   FLIP (House flips:"hand"): the answer in big words, tap faces to put them on the pile to flip down, "Flip down the ones that are ruled out" fills the pile, Done sends ONE move. */
(function (g) {
  "use strict";
  var GW = g.GuessWho = g.GuessWho || {};
  var E = GW.Engine;
  if (!E && typeof require === "function") { try { E = require("./engine.js"); } catch (e) { E = null; } }
  if (!E) return;
  var FULL = E.FULL;

  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function numSort(a, b) { return a - b; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ord(n) { var t = n % 100; if (t >= 11 && t <= 13) return n + "th"; var d = n % 10; return n + (d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"); }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function nameOf(id) { return E.NAMES[id] || ""; }
  function maskOfQ(o, q) { var r = E.qParse(o, q); return r.ok ? r.mask >>> 0 : 0; }

  /* ================= the public display state ================= */
  /* what the PUBLIC log proves, per seat: the faces seat s still has to consider (every answer s has been given and every wrong guess of s). A 24-bit mask per seat. */
  function candMasks(snap) {
    var base = E.maskOf(snap.cast) >>> 0, out = [base, base];
    snap.qlog.forEach(function (e) { var m = maskOfQ(snap.o, e.q); out[e.s] = ((e.ans ? out[e.s] & m : out[e.s] & ~m) & FULL) >>> 0; });
    [0, 1].forEach(function (s) { (snap.wrong[s] || []).forEach(function (id) { out[s] = (out[s] & ~(1 << id)) >>> 0; }); });
    return out;
  }
  function publicOf(snap) {
    var cm = candMasks(snap);
    return { gn: snap.gn, tot: snap.tot.slice(), picked: snap.players.map(function (p) { return !!p.picked; }),
      qlog: snap.qlog.map(function (e) { return { s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0 }; }),
      wrong: [snap.wrong[0].slice().sort(numSort), snap.wrong[1].slice().sort(numSort)], skip: snap.skip.slice(), cm: cm, left: [E.pop(cm[0]), E.pop(cm[1])],
      over: !!snap.over, winner: snap.over ? snap.winner : -1 };
  }
  function ctxOf(G) { return { o: copy(G.o), cast: G.cast.slice(), size: G.cast.length }; }
  /* one step changes the displayed state; stepsFor() turns the events of ONE move into steps, applyStep() plays one step on a display state. A flip step carries the seat and nothing else. */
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
  /* the differences between a display state and the engine's own public state (a list of words, [] = they agree) */
  function pubDiff(D, P) {
    var d = [];
    if (D.gn !== P.gn) d.push("game number " + D.gn + " vs " + P.gn);
    if (JSON.stringify(D.tot) !== JSON.stringify(P.tot)) d.push("series " + D.tot + " vs " + P.tot);
    if (JSON.stringify(D.picked) !== JSON.stringify(P.picked)) d.push("picked " + D.picked + " vs " + P.picked);
    if (JSON.stringify(D.qlog) !== JSON.stringify(P.qlog)) d.push("the question log differs (" + D.qlog.length + " vs " + P.qlog.length + ")");
    if (JSON.stringify(D.wrong) !== JSON.stringify(P.wrong)) d.push("wrong guesses");
    if (JSON.stringify(D.skip) !== JSON.stringify(P.skip)) d.push("skips " + D.skip + " vs " + P.skip);
    if (JSON.stringify(D.cm) !== JSON.stringify(P.cm)) d.push("candidate masks");
    if (JSON.stringify(D.left) !== JSON.stringify(P.left)) d.push("faces left " + D.left + " vs " + P.left);
    if (D.over !== P.over || D.winner !== P.winner) d.push("over/winner");
    return d;
  }

  /* ================= the view of a seat: built ONLY from snapshot(G, seat) ================= */
  /* the legal moves of the asking seat as the input machine needs them: ids and [attr, val] pairs only */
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
  var VIEW_KEYS = ["me", "vid", "o", "cast", "size", "ph", "cur", "need", "gn", "tot", "target", "firstSeat", "pl", "qlog", "wrong", "skip", "asked", "tn", "left", "mine", "asksLeft", "last", "lg", "over", "winner", "why", "reveal", "hist"];
  function viewOf(snap) {
    var me = snap.me, o = snap.o, mine = snap.mine, over = !!snap.over;
    var v = { me: me, vid: o.version,
      o: { version: o.version, pick: o.pick, ask: o.ask, wrong: o.wrong, limit: o.limit, flips: o.flips, gender: o.gender, cast: o.cast, first: o.first, target: o.target },
      cast: snap.cast.slice(), size: snap.size, ph: snap.ph, cur: snap.cur, need: snap.need.slice(), gn: snap.gn, tot: snap.tot.slice(), target: snap.target, firstSeat: snap.firstSeat,
      pl: snap.players.map(function (p) { return { n: p.name, human: !!p.human, picked: !!p.picked }; }),
      qlog: snap.qlog.map(function (e) { return { s: e.s, n: e.n, t: e.text, a: e.ans ? 1 : 0, q: copy(e.q) }; }),
      wrong: [snap.wrong[0].slice(), snap.wrong[1].slice()], skip: snap.skip.slice(), asked: snap.asked.slice(), tn: snap.tn.slice(), left: snap.left.slice(),
      mine: mine ? { secret: mine.secret, picked: !!mine.picked, down: mine.down.slice(), up: mine.up.slice(), suggest: mine.suggest.slice() } : null,
      asksLeft: snap.asksLeft, last: snap.last ? copy(snap.last) : null, lg: me >= 0 ? legalBrief(snap.legal) : legalBrief([]),
      over: over, winner: snap.winner, why: snap.why, reveal: null,
      hist: snap.hist.map(function (h) { return { n: h.n, winner: h.winner, why: h.why, secrets: h.secrets.slice() }; }) };
    if (over && snap.reveal) v.reveal = { secrets: snap.reveal.secrets.slice(), down: [snap.reveal.down[0].slice(), snap.reveal.down[1].slice()] };
    return v;
  }

  /* ================= words ================= */
  var BOOLSHORT = { glasses: "glasses", hat: "a hat", beard: "a beard", moustache: "a moustache", rosy: "rosy cheeks", earrings: "earrings", bignose: "a big nose", freckles: "freckles" };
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
  /* the answer in short words: "YES, glasses" / "NO, not glasses"; a joined question: "YES: both glasses and a hat" */
  function answerWords(q, yes) {
    if (!q) return "";
    if (q.op) {
      var a = shortOf(q.a.attr, q.a.val), b = shortOf(q.b.attr, q.b.val);
      return q.op === "and" ? (yes ? "YES: both " + a + " and " + b : "NO: not both " + a + " and " + b) : (yes ? "YES: " + a + " or " + b : "NO: neither " + a + " nor " + b);
    }
    return yes ? "YES, " + shortOf(q.attr, q.val) : "NO, not " + shortOf(q.attr, q.val);
  }
  /* the plain words why a game ended, from a view (reveal) or from the event of a finished game: why = "guess" | "wrong" | "series" */
  function whyLine(nm, winner, why, guessId, secrets) {
    var loser = 1 - winner;
    if (why === "wrong") return nm(loser) + " guessed wrong" + (guessId != null && guessId >= 0 ? ": " + nameOf(guessId) + " was not it" : "");
    return nm(winner) + " guessed " + nameOf(secrets[loser]);
  }

  /* ================= the input machine (no DOM) ================= */
  function modeOf(v) {
    if (!v || v.me == null || v.me < 0) return "watch";
    if (v.over) return "over";
    if (v.ph === "pick") return v.mine && v.mine.picked ? "waitpick" : "pick";
    if (v.cur === v.me) return v.ph === "flip" ? "flip" : v.ph === "ask" ? "ask" : "wait";
    return "wait";
  }
  function askedMap(v) {   // the questions THIS seat has asked: key -> answer
    var m = {}; (v.qlog || []).forEach(function (e) { if (e.s === v.me) { var k = qKeyOf(e.q); if (k) m[k] = e.a; } }); return m;
  }
  function firstGroup(S) {
    var ok = askable(S), i, j, qs;
    for (i = 0; i < GROUPS.length; i++) { qs = E.QUESTIONS.filter(function (q) { return GROUPS[i].attrs.indexOf(q.attr) >= 0; }); for (j = 0; j < qs.length; j++) if (ok[qk(qs[j].attr, qs[j].val)]) return GROUPS[i].id; }
    return GROUPS[0].id;
  }
  function newInput(v) {
    var S = { me: v.me, view: v, mode: modeOf(v), sub: "ask", grp: "", pick: null, q: null, pairMode: false, pair: { a: null, op: "and", b: null }, guess: null, confirm: false, flips: [], look: null, msg: "" };
    if (S.mode === "ask" && v.asksLeft === 0) S.sub = "guess";
    S.grp = firstGroup(S);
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
  function setSub(S, sub) {
    if (S.mode !== "ask") return false;
    if (sub === "ask" && S.view.asksLeft === 0) { S.msg = "You have used all your questions: guess."; return false; }
    S.sub = sub === "guess" ? "guess" : "ask"; S.guess = null; S.confirm = false; S.msg = ""; return true;
  }
  function setGroup(S, id) { if (!GROUPS.some(function (x) { return x.id === id; })) return false; S.grp = id; return true; }
  function setPairMode(S, on) { if (S.mode !== "ask" || S.sub !== "ask") return false; if (on && !canPair(S)) return false; S.pairMode = !!on; S.q = null; S.pair = { a: null, op: S.pair.op, b: null }; S.msg = ""; return true; }
  function setOp(S, op) { if (op !== "and" && op !== "or") return false; S.pair.op = op; return true; }
  function chooseQ(S, attr, val) {
    if (S.mode !== "ask" || S.sub !== "ask") return false;
    var k = qk(attr, val), ok = askable(S), asked = askedMap(S.view), one = { attr: attr, val: val };
    if (!ok[k]) { S.msg = asked[String(E.qIndex(attr, val))] != null ? "You already asked that." : attr === "gender" ? "No question about man or woman before your third turn." : "That question is not allowed now."; return false; }
    S.msg = ""; S.confirm = false;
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
    if (S.mode === "ask" && S.sub === "guess") {
      if ((lg.guess || []).indexOf(id) < 0) { S.msg = nameOf(id) + " was a wrong guess: not again."; return false; }
      S.guess = id; S.confirm = false; S.msg = ""; return true;
    }
    if (S.mode === "flip") {
      var up = (lg.flip && lg.flip.up) || []; if (up.indexOf(id) < 0) return false;
      var i = S.flips.indexOf(id); if (i >= 0) S.flips.splice(i, 1); else S.flips.push(id); S.flips.sort(numSort); return true;
    }
    return false;
  }
  function suggest(S) { if (S.mode !== "flip") return false; S.flips = ((S.view.lg.flip && S.view.lg.flip.suggest) || []).slice().sort(numSort); return true; }
  function clearFlips(S) { if (S.mode !== "flip") return false; S.flips = []; return true; }
  /* something chosen but not sent (the remote's Back and Escape take it back one step): returns what was undone, or "" */
  function stepBack(S) {
    if (S.mode === "ask" && S.sub === "guess" && S.confirm) { S.confirm = false; return "confirm"; }
    if (S.mode === "ask" && S.sub === "guess" && S.guess != null) { S.guess = null; return "guess"; }
    if (S.mode === "ask" && S.sub === "ask" && (S.q || S.pair.a || S.pair.b)) { S.q = null; S.pair.a = null; S.pair.b = null; return "question"; }
    if (S.mode === "flip" && S.flips.length) { S.flips = []; return "pile"; }
    if (S.mode === "pick" && S.pick != null) { S.pick = null; return "pick"; }
    return "";
  }
  function hasChoice(S) {
    return !!(S && ((S.mode === "ask" && S.sub === "guess" && (S.guess != null || S.confirm)) || (S.mode === "ask" && S.sub === "ask" && (S.q || S.pair.a || S.pair.b)) || (S.mode === "flip" && S.flips.length) || (S.mode === "pick" && S.pick != null)));
  }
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
    return w;
  }
  /* pressing the big button: returns the move to send (without the seat), or null (a guess goes through its confirm step first) */
  function press(S) {
    var p = primary(S); if (!p.on) return null;
    if (p.kind === "pick") return { t: "pick", id: S.pick };
    if (p.kind === "ask") return { t: "ask", q: questionOf(S) };
    if (p.kind === "guess") { S.confirm = true; return null; }
    if (p.kind === "guessgo") return { t: "guess", id: S.guess };
    if (p.kind === "flip") return { t: "flip", ids: S.flips.slice() };
    return null;
  }

  var PURE = { copy: copy, numSort: numSort, plural: plural, ord: ord, cap: cap, nameOf: nameOf, candMasks: candMasks, publicOf: publicOf, ctxOf: ctxOf, applyStep: applyStep, stepsFor: stepsFor, pubDiff: pubDiff,
    legalBrief: legalBrief, viewOf: viewOf, VIEW_KEYS: VIEW_KEYS, shortOf: shortOf, GROUPS: GROUPS, answerWords: answerWords, whyLine: whyLine, modeOf: modeOf, askedMap: askedMap, newInput: newInput, syncInput: syncInput,
    askable: askable, canPair: canPair, setSub: setSub, setGroup: setGroup, setPairMode: setPairMode, setOp: setOp, alreadyAsked: alreadyAsked, chooseQ: chooseQ, clearSlot: clearSlot, questionOf: questionOf, questionText: questionText,
    tapFace: tapFace, suggest: suggest, clearFlips: clearFlips, stepBack: stepBack, hasChoice: hasChoice, primary: primary, press: press, qKeyOf: qKeyOf, firstGroup: firstGroup };
  GW.Board = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;
})(typeof window !== "undefined" ? window : globalThis);
