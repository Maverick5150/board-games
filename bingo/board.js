/* BINGO solo page: the pure helpers (no DOM: the host loop, the computers' pacing, the person's input machine, the words) and the drawing (balls, cards, tote board, seats, banners, the win reveal).
   Loaded after engine.js (which loads brain.js) and parts.js; game.js is the controller. The shape of a card, a ball and a tote board is bingo/parts.js (the Party game draws the same).
   window.BingoPage = { Pure, Board }. Everything the page shows is drawn FROM THE ENGINE'S STATE (E.snapshot(G, seat)); the engine's events only drive sounds, banners, the reveal and the computers' speech.
   Pure.Table is the CALLER: it draws a ball every few seconds, closes the claim window 1000 ms after the first valid claim, deals the next game. The page is the host and the only person at the table, so
   there is no arbitration between phones (that is the Party plugin's business). Times given to the Table are the page's GAME CLOCK in ms (it stops while the game is paused or the tab is hidden).
   Input machine (Pure.newInput ...): the person taps a number to mark it (an uncalled number is marked too, with a gentle word), presses BINGO! (if the card does not show the pattern the first press only asks "Not finished yet - call Bingo anyway?" and the second sends it). */
(function (g) {
  "use strict";
  var BG0 = g.Bingo, E = BG0 && BG0.Engine, PARTS = BG0 && BG0.Parts;
  if (!E || !PARTS) throw new Error("bingo/board.js needs engine.js and parts.js");
  var ROUNDPEN = 1000000000, CONF_MS = 6000;

  /* ================= pure ================= */
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function joinNames(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function is90(o) { return !!o && o.version === "uk90"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function labelOf(n, o) { var l = E.letterOf(n, o); return l ? l + " " + n : String(n); }               // "B 7"
  var SPEEDS = [["slow", "Slow", 8000], ["normal", "Normal", 5000], ["fast", "Fast", 3000]];
  function speedOf(id) { for (var i = 0; i < SPEEDS.length; i++) if (SPEEDS[i][0] === id) return SPEEDS[i]; return SPEEDS[1]; }
  var SKILLS = ["easy", "medium", "hard", "expert"], SKILLNAME = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };
  var TXT_SKILL = "Easy, Medium, Hard and Expert computers mark and call faster and more carefully, one level after the next. Bingo is a game of luck, so every player has about an equal chance: a quicker computer wins only a little more often.";
  var COLORS = ["red", "blue", "green", "yellow", "orange", "purple", "teal", "pink"];                 // the engine's seat colours (the Party game's names)
  var SEATNO = [1, 2, 3, 4, 7, 5, 6, 8];                                                              // = the theme's seats red, blue, green, yellow, orange, purple, teal, pink
  var COLHEX = { red: "#e23b3b", blue: "#2b7be0", green: "#27a758", yellow: "#eec21b", orange: "#f08a24", purple: "#a65bd6", teal: "#19b5b0", pink: "#e46aa4" };
  var VNAME = { us75: "American Bingo", uk90: "British Bingo" };
  var VSHORT = { us75: "75-ball American", uk90: "90-ball British" };
  var VHOW = { us75: "5x5 card with a free centre. Mark the called numbers; the first full line wins.", uk90: "3x9 tickets. Mark the called numbers: a line, then two lines, then a full house." };

  function patName(o, pat) { return pat === "line" ? (is90(o) ? "Line" : "Any line") : pat === "two" ? "Two lines" : pat === "house" ? "Full house" : pat === "corners" ? "Four corners" : E.patternName(pat); }
  function lockWords(pen, count) { if (!(pen > count)) return ""; return pen >= ROUNDPEN ? "out of the claims for this game" : "cannot claim for " + plural(pen - count, "more call"); }
  function penWords(pen) { return pen < 0 || pen >= ROUNDPEN ? "No more claims this game." : pen === 0 ? "The game goes on." : "No claims for " + plural(pen, "call") + "."; }
  /* the words for an answer to a claim */
  function claimWords(why, G, s, k) {
    var o = G.o;
    switch (why) {
      case "": return "Bingo claimed on " + (is90(o) ? "ticket " : "card ") + (k + 1) + "! The caller is checking.";
      case "pattern": return "That is not a Bingo yet. " + (o.penalty === "round" ? "You are locked out for the rest of this game." : o.penalty === 0 ? "Keep going." : "You are locked out for " + plural(o.penalty, "call") + ".");
      case "late": return "Too late: in this game the last number called has to finish the pattern.";
      case "toolate": return "Too late: that prize has already been won.";
      case "locked": return "You are locked out: " + lockWords(G.pen[s], G.calls.length) + ".";
      case "dup": return "You have already claimed. Hold on, the caller is checking.";
      default: return "That claim was not accepted.";
    }
  }

  /* ---- the engine's events -> display steps (sounds, banners, the reveal); the table itself is drawn from G ---- */
  function stepsFor(ev) {
    var out = [];
    (ev || []).forEach(function (e) {
      switch (e.k) {
        case "deal": out.push({ k: "deal", round: e.round, stages: e.stages.slice(), pat: e.pat, per: e.per, M: e.M }); break;
        case "call": out.push({ k: "call", n: e.n, count: e.count, left: e.left, letter: e.letter }); break;
        case "claim": if (e.ok) out.push({ k: "claim", s: e.s, card: e.card }); else if (e.why === "late") out.push({ k: "late", s: e.s, card: e.card }); break;   // a "pattern" claim is followed by its falseclaim event
        case "falseclaim": out.push({ k: "false", s: e.s, card: e.card, pen: e.pen }); break;
        case "win": out.push({ k: "win", s: e.s, card: e.card, pat: e.pat, stage: e.stage, pts: e.pts, nums: e.nums.slice() }); break;
        case "stageover": out.push({ k: "stage", round: e.round, stage: e.stage, pat: e.pat, win: e.win.slice(), pts: e.pts, next: e.next }); break;
        case "roundover": out.push({ k: "round", round: e.round, why: e.why, win: e.win.slice(), calls: e.calls }); break;
        case "over": out.push({ k: "over", winner: e.winner, winners: e.winners.slice(), places: e.places.map(function (p) { return { s: p.s, place: p.place, score: p.score }; }) }); break;
      }
    });
    return out;
  }

  /* ---- the caller: a pure state machine on a virtual clock (the page gives it its game clock) ----
     c: {callMs, closeMs (1000), firstMs (the pause before the first ball of a game)}; tick(now) -> [result]
     result: {kind: "call"|"close"|"claim"|"daub"|"deal", s, ok, why, ev: [engine events]} */
  function Table(G, c) {
    c = c || {}; this.G = G;
    this.c = { callMs: c.callMs || 5000, closeMs: c.closeMs == null ? 1000 : c.closeMs, firstMs: c.firstMs == null ? 2500 : c.firstMs };
    var now = c.now || 0;
    this.paused = false; this.nextCallAt = now + this.c.firstMs; this.holdUntil = 0; this.cwAt = G.cw ? now : -1;
    this.st = { calls: 0, daubs: 0, claims: 0, falses: 0, wins: 0, rejected: 0, lates: 0, toolate: 0, locked: 0, dups: 0, closes: 0, deals: 0, stale: 0 };
  }
  var TP = Table.prototype;
  TP.hold = function (now, ms) { this.holdUntil = Math.max(this.holdUntil, now + ms); };
  TP.fin = function (now, res) {
    var c = this.c, G = this.G, i, e;
    for (i = 0; i < res.ev.length; i++) {
      e = res.ev[i];
      if (e.k === "deal") { this.nextCallAt = now + c.firstMs; this.cwAt = -1; this.st.deals++; }
      else if (e.k === "call") { this.nextCallAt = now + c.callMs; this.st.calls++; }
      else if (e.k === "claim" && e.ok) { this.st.claims++; if (G.cw && this.cwAt < 0) this.cwAt = now; }
      else if (e.k === "falseclaim") this.st.falses++;
      else if (e.k === "claim" && e.why === "late") this.st.lates++;
      else if (e.k === "win") this.st.wins++;
      else if (e.k === "stageover") { this.cwAt = -1; this.nextCallAt = Math.max(this.nextCallAt, now + c.callMs); }
    }
    if (!G.cw) this.cwAt = -1;
    return res;
  };
  TP.mv = function (m) { return E.apply(this.G, m); };
  TP.call = function (now) {
    var G = this.G; if (G.over || G.ph !== "play" || G.cw || !G.bag.length) return null;
    var r = this.mv({ t: "call", s: -1, n: G.calls.length });          // the stale-call guard: the engine refuses a call made for an older count
    if (!r.ok) { this.st.stale++; return { kind: "call", ok: false, why: r.msg, ev: [] }; }
    return this.fin(now, { kind: "call", ok: true, why: "", ev: r.ev });
  };
  TP.close = function (now) {
    var G = this.G; if (G.over || G.ph !== "play" || (!G.cw && G.bag.length)) return null;
    var r = this.mv({ t: "close", s: -1 }); if (!r.ok) return { kind: "close", ok: false, why: r.msg, ev: [] };
    this.st.closes++; return this.fin(now, { kind: "close", ok: true, why: "", ev: r.ev });
  };
  TP.deal = function (now) {
    var G = this.G; if (G.over || G.ph !== "between") return null;
    var r = this.mv({ t: "deal", s: -1 }); if (!r.ok) return { kind: "deal", ok: false, why: r.msg, ev: [] };
    return this.fin(now, { kind: "deal", ok: true, why: "", ev: r.ev });
  };
  TP.daub = function (now, s, k, i) {
    var G = this.G;
    if (G.over || G.ph !== "play") { this.st.rejected++; return { kind: "daub", s: s, ok: false, why: "closed", ev: [] }; }
    var r = this.mv({ t: "daub", s: s, card: k, cell: i });
    if (!r.ok) { this.st.rejected++; return { kind: "daub", s: s, ok: false, why: r.msg, ev: [] }; }   // a daub twice: harmless
    this.st.daubs++; return { kind: "daub", s: s, ok: true, why: "", ev: r.ev };
  };
  TP.claim = function (now, s, k) {
    var G = this.G, st = this.st, r, cl;
    if (G.over || G.ph !== "play") { st.toolate++; return { kind: "claim", s: s, card: k, ok: false, why: "toolate", ev: [] }; }
    if (G.pen[s] > G.calls.length) { st.locked++; return { kind: "claim", s: s, card: k, ok: false, why: "locked", ev: [] }; }
    if (G.cw && G.cw.win.some(function (w) { return w.s === s; })) { st.dups++; return { kind: "claim", s: s, card: k, ok: false, why: "dup", ev: [] }; }
    r = E.apply(G, { t: "claim", s: s, card: k });
    if (!r.ok) return { kind: "claim", s: s, card: k, ok: false, why: "refused", msg: r.msg, ev: [] };
    cl = r.ev.filter(function (e) { return e.k === "claim"; })[0];
    return this.fin(now, { kind: "claim", s: s, card: k, ok: !!(cl && cl.ok), why: cl && !cl.ok ? cl.why : "", ev: r.ev });
  };
  TP.tick = function (now) {
    var out = [], G = this.G, r;
    if (G.over) return out;
    if (G.ph === "play") {
      if (G.cw) {
        if (this.cwAt < 0) this.cwAt = now;
        if (now >= this.cwAt + this.c.closeMs) { r = this.close(now); if (r) out.push(r); }
      } else if (!this.paused && now >= this.nextCallAt && now >= this.holdUntil) {
        r = G.bag.length ? this.call(now) : this.close(now); if (r) out.push(r);
      }
    }
    return out;
  };
  /* the next moment tick() could do something (a virtual clock may jump there); Infinity = nothing is due */
  TP.nextAt = function (now) {
    var G = this.G, c = this.c, t = Infinity;
    if (G.over) return t;
    if (G.ph === "play") { if (G.cw) t = Math.min(t, (this.cwAt < 0 ? now : this.cwAt) + c.closeMs); else if (!this.paused) t = Math.min(t, Math.max(this.nextCallAt, this.holdUntil)); }
    return t;
  };

  /* ---- the computers: poll Brain.decide ONCE per seat (it keeps notes), play the move Brain.rt ms later ---- */
  function cpuPoll(B, G, seats, plan, now) {
    seats.forEach(function (s) {
      if (plan[s] || G.over || G.ph !== "play") return;
      var m = null; try { m = B.decide(G, s); } catch (e) { m = null; }
      if (m) plan[s] = { m: m, due: now + Math.max(40, Math.round(B.rt(G, s, m))), rd: G.round };
    });
    return plan;
  }
  function cpuDue(plan, now) {
    var out = [];
    Object.keys(plan).forEach(function (s) { if (plan[s].due <= now) out.push({ s: +s, m: plan[s].m, due: plan[s].due, rd: plan[s].rd }); });
    out.sort(function (a, b) { return a.due - b.due || a.s - b.s; }); out.forEach(function (x) { delete plan[x.s]; });
    return out;
  }
  /* the House rows of this Version and seat count; rows that cannot change anything are not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = clone(o), b = clone(o); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n); return a[h[0]] === b[h[0]];
  }
  function houseList(o, n) { return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }); }

  /* ---- the person's input machine (the Party phone's, without the network) ---- */
  function newInput() { return { round: -1, cur: 0, conf: -1, confAt: 0, cue: "", cueAt: 0, res: null, resAt: 0, tote: false, sent: 0 }; }
  /* settle(): a new game starts or time passes: forget what belongs to an older game, let the "call it anyway?" ask expire */
  function settle(inp, V, now) {
    if (!V || V.me == null || V.me < 0 || !V.calls) return inp;
    if (inp.round !== V.round) { inp.round = V.round; inp.cur = 0; inp.conf = -1; inp.cue = ""; inp.res = null; }
    if (inp.cur >= V.cards.length) inp.cur = 0;
    if (inp.conf >= 0 && now - inp.confAt > CONF_MS) inp.conf = -1;
    return inp;
  }
  function marksOf(V, k) { var c = V.cards[k], d = V.dbs[k], mk = [], i; for (i = 0; i < c.length; i++) mk.push(c[i] === 0 ? 1 : (d[i] ? 1 : 0)); return mk; }
  function leftOf(V, k) { return E.patternLeft(V.o, V.pat, V.cards[k], marksOf(V, k)); }
  function showsPattern(V, k) { return E.patternDone(V.o, V.pat, V.cards[k], marksOf(V, k)); }
  function called(V, n) { return V.calls.indexOf(n) >= 0; }
  /* a tap on a number: {send} the daub (or none), {cue} a gentle word */
  function tapCell(V, inp, k, i, now) {
    var out = { send: null, cue: "" }; if (!V || V.me < 0 || V.ph !== "play" || V.over) return out;
    var c = V.cards[k]; if (!c || !(i >= 0 && i < c.length)) return out;
    var n = c[i]; if (n === 0) return out;
    inp.cur = k; if (inp.conf >= 0 && inp.conf !== k) inp.conf = -1;
    if (V.dbs[k][i]) return out;                                                  // marked already: nothing (a daub twice is harmless)
    out.send = { t: "daub", s: V.me, card: k, cell: i }; inp.sent++;
    if (!called(V, n)) { out.cue = labelOf(n, V.o) + " has not been called yet. It is marked anyway."; inp.cue = out.cue; inp.cueAt = now; }
    return out;
  }
  /* the BINGO! button: mode go | ask | confirm | wait | locked | between | over | off */
  function buttonOf(V, inp, now) {
    var uk = is90(V && V.o), noun = uk ? "ticket" : "card", k = inp.cur, per = V && V.cards ? V.cards.length : 1;
    if (!V || V.me == null || V.me < 0) return { mode: "off", label: "BINGO!", sub: "You are watching", disabled: true };
    if (V.over) return { mode: "over", label: "Game over", sub: "", disabled: true };
    if (V.ph === "between") return { mode: "between", label: "Next game", sub: "Press when you are ready", disabled: false };
    var me = V.players[V.me], inWin = !!(V.cw && V.cw.seats.indexOf(V.me) >= 0);
    if (inWin) return { mode: "wait", label: "Checking...", sub: "The caller is looking at your " + noun, disabled: true };
    if (me.locked || V.pen[V.me] > V.calls.length) return { mode: "locked", label: "Locked out", sub: lockWords(V.pen[V.me], V.calls.length), disabled: true };
    var lab = "BINGO!" + (per > 1 ? " on " + noun + " " + (k + 1) : "");
    if (inp.conf === k && now - inp.confAt < CONF_MS) return { mode: "confirm", label: "Not finished yet - call Bingo anyway?", sub: "Tap again to call it, or keep marking", disabled: false };
    if (showsPattern(V, k)) return { mode: "go", label: lab, sub: "Your " + noun + " shows " + patName(V.o, V.pat).toLowerCase(), disabled: false };
    return { mode: "ask", label: lab, sub: leftOf(V, k) + " to go on this " + noun, disabled: false };
  }
  /* pressing it: {send} = the claim move when this press sends one */
  function claimTap(V, inp, now) {
    var b = buttonOf(V, inp, now), out = { send: null, mode: b.mode };
    if (b.mode === "ask") { inp.conf = inp.cur; inp.confAt = now; out.mode = "confirm"; return out; }
    if (b.mode === "go" || b.mode === "confirm") { inp.conf = -1; out.send = { t: "claim", s: V.me, card: inp.cur }; inp.sent++; }
    return out;
  }
  function namesOf(names, list) { return list.map(function (s) { return names[s] || "Someone"; }); }
  /* what the status line says, in words (never a colour alone). X: {names, note: {t, at}, paused, demo} */
  function statusOf(V, inp, now, X) {
    X = X || {}; var names = X.names || [], o = V.o, uk = is90(o), noun = uk ? "ticket" : "card", me = V.me >= 0 ? V.players[V.me] : null;
    if (V.over) {
      var w = V.winners || [];
      if (!w.length) return "All the numbers were called. Nobody won.";
      if (me && w.indexOf(V.me) >= 0) return "You win" + (o.rounds > 1 ? " the series" : "") + "!";
      return joinNames(namesOf(names, w)) + (w.length > 1 ? " win" : " wins") + (o.rounds > 1 ? " the series." : ".");
    }
    if (V.ph === "between") return "Game " + V.round + " of " + o.rounds + " is over." + (me ? " Press Next game when you are ready." : "");
    var pr = inp.res && now - inp.resAt < 8000 && !inp.res.ok ? inp.res : null;
    if (pr) return pr.text || "That claim was not accepted.";
    if (V.cw && V.cw.seats.length) {
      var nm = joinNames(namesOf(names, V.cw.seats));
      return me && V.cw.seats.indexOf(V.me) >= 0 && V.cw.seats.length === 1 ? "You shouted BINGO! The caller is checking your " + noun + "." : nm + " shouted BINGO! The caller is checking.";
    }
    if (X.note && now - X.note.at < 7000) return X.note.t;
    if (X.paused) return "Paused. Press Resume when you are ready.";
    if (!me) return V.calls.length ? "Watching the computers play. Ball " + V.calls.length + " of " + V.M + "." : "Eyes down! The first ball is coming.";
    if (me.locked || V.pen[V.me] > V.calls.length) return "You are locked out: " + lockWords(V.pen[V.me], V.calls.length) + ". Keep marking your numbers.";
    if (inp.cue && now - inp.cueAt < 3500) return inp.cue;
    if (!V.calls.length) return "Eyes down! The first ball is coming.";
    return o.auto === "on" ? "Auto-daub is on: your numbers are marked for you. Press BINGO! when your pattern is done." : "Tap a number on your " + noun + " to mark it. Press BINGO! when your pattern is done.";
  }
  /* the size of the squares. wide = false: the phone column (one card, or the tickets stacked): American 56-68 px, British 40-46 x 52. wide = true: the box is W x H and k cards share it. */
  function fitCards(o, k, W, H, wide, tv) {
    var uk = is90(o), sc = tv ? clamp(((g && g.innerWidth) || 1920) / 1920, 0.3, 1.2) : 1, minFs = tv ? 21 * sc : 12, cols = 1, rows = k, best = null, c, cw, ch, gapC = 8;
    var tvFs = tv ? 32 * sc : 0;   // the TV: the numbers at least 16 px (at 960 px wide) where the square has room for two digits
    if (!wide) {
      var avail = Math.max(0, W - 16);
      if (uk) { cw = clamp(Math.floor(avail / 9), 40, 46); return { cw: cw, ch: 52, fs: Math.max(minFs, 20), gap: 0, cols: 1 }; }
      c = clamp(Math.floor((avail - 16) / 5), 56, avail >= 560 ? 88 : 68); return { cw: c, ch: c, fs: Math.max(minFs, Math.round(c * 0.44)), gap: 4, cols: 1 };
    }
    var maxC = clamp(k, 1, 3), cc, capH = k > 1 ? (tv ? 36 : 24) * sc : 0;   // the caption (Card 2 / Ticket 2) over each card
    for (cc = 1; cc <= maxC; cc++) {
      var rr = Math.ceil(k / cc), cardW = (W - (cc - 1) * gapC) / cc, cardH = (H - (rr - 1) * gapC) / rr - capH, size;
      if (uk) { cw = Math.floor((cardW - 14) / 9); ch = Math.floor((cardH - 14) / 3); size = Math.min(cw, ch * 0.78); }
      else { c = Math.floor(Math.min((cardW - 14 - 16) / 5, (cardH - 14 - 20) / 5.5)); size = c; }
      if (!best || size > best.size) best = { size: size, cols: cc, rows: rr };
    }
    cols = best.cols; rows = best.rows;
    var cardW2 = (W - (cols - 1) * gapC) / cols, cardH2 = (H - (rows - 1) * gapC) / rows - capH;
    if (uk) {
      cw = clamp(Math.floor((cardW2 - 14) / 9), tv ? Math.round(20 * sc) : 36, tv ? Math.round(70 * sc + 6) : 70); ch = clamp(Math.floor((cardH2 - 14) / 3), tv ? Math.round(26 * sc) : 44, Math.round(cw * 1.5));
      return { cw: cw, ch: ch, fs: Math.max(minFs, Math.min(tvFs, Math.round(Math.min(ch * 0.62, cw * 0.68))), Math.round(Math.min(ch * 0.44, cw * 0.62))), gap: 0, cols: cols };
    }
    c = clamp(Math.floor(Math.min((cardW2 - 14 - 16) / 5, (cardH2 - 14 - 20) / 5.5)), tv ? Math.round(24 * sc) : 44, tv ? Math.round(110 * sc + 6) : 96);
    return { cw: c, ch: c, fs: Math.max(minFs, Math.min(tvFs, Math.round(c * 0.62)), Math.round(c * 0.44)), gap: 4, cols: cols };
  }
  function standingsOf(G) { return E.standings(G); }
  var Pure = { ROUNDPEN: ROUNDPEN, CONF_MS: CONF_MS, SPEEDS: SPEEDS, SKILLS: SKILLS, SKILLNAME: SKILLNAME, TXT_SKILL: TXT_SKILL, COLORS: COLORS, SEATNO: SEATNO, COLHEX: COLHEX, VNAME: VNAME, VSHORT: VSHORT, VHOW: VHOW,
    plural: plural, clamp: clamp, clone: clone, joinNames: joinNames, is90: is90, esc: esc, labelOf: labelOf, speedOf: speedOf, patName: patName, lockWords: lockWords, penWords: penWords, claimWords: claimWords,
    stepsFor: stepsFor, Table: Table, cpuPoll: cpuPoll, cpuDue: cpuDue, noopRow: noopRow, houseList: houseList,
    newInput: newInput, settle: settle, marksOf: marksOf, leftOf: leftOf, showsPattern: showsPattern, tapCell: tapCell, buttonOf: buttonOf, claimTap: claimTap, statusOf: statusOf, fitCards: fitCards, standingsOf: standingsOf };

  /* ================= drawing ================= */
  var Board = {};
  function calm() { try { return document.documentElement.getAttribute("data-effects") === "reduced" || (g.matchMedia && g.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function initial(name) { return (String(name || "?").trim().charAt(0) || "?").toUpperCase(); }
  Board.initial = initial;
  /* the big ball: drops in on a new call (ms = the animation length; 0 = none) */
  Board.ball = function (el, n, o, ms) {
    var key = n + ":" + o.version; if (el._k === key) return; el._k = key; el.innerHTML = "";
    var uk = is90(o), empty = !n; el.classList.toggle("is-empty", empty);
    var ball = PARTS.ball(n || (uk ? 90 : 38), o, {}); el.appendChild(ball);
    if (empty) { var e = document.createElement("span"); e.className = "bn-eyes"; e.innerHTML = "Eyes<br>down"; el.appendChild(e); }
    else if (ms > 0 && !calm() && ball.animate) { try { ball.animate([{ transform: "translateY(-80%) scale(.45) rotate(-140deg)", opacity: 0 }, { transform: "translateY(6%) scale(1.07) rotate(10deg)", opacity: 1, offset: 0.55 }, { transform: "translateY(-3%) scale(.98) rotate(-3deg)", offset: 0.78 }, { transform: "none" }], { duration: ms, easing: "ease-out" }); } catch (e2) { } }
  };
  /* the last five balls before the current one */
  Board.last = function (el, calls, o) {
    var prev = calls.slice(Math.max(0, calls.length - 6), calls.length - 1).reverse(), key = prev.join(",") + o.version; if (el._k === key) return; el._k = key; el.innerHTML = "";
    var lb = document.createElement("span"); lb.className = "bn-ls"; lb.textContent = prev.length ? "Before:" : "No earlier ball"; el.appendChild(lb);
    prev.forEach(function (n) { var s = document.createElement("span"); s.className = "bn-li"; s.appendChild(PARTS.ball(n, o, {})); el.appendChild(s); });
  };
  Board.pattern = function (el, o, pat) { var k = pat + o.version; if (el._k === k) return; el._k = k; el.innerHTML = ""; el.appendChild(PARTS.pattern(o, pat, { px: 10 })); };
  /* the prize ladder (British): the line, two lines, full house ... with the one being played and the ones won */
  Board.ladder = function (el, V) {
    var o = V.o, show = is90(o) && V.stages.length > 1, h = "";
    if (show) V.stages.forEach(function (st, k) { var cls = k === V.sg && V.ph === "play" ? " is-now" : (k < V.sg || V.ph !== "play") ? " is-done" : ""; h += '<li class="bn-rung' + cls + '" data-k="' + k + '"><span>' + esc(patName(o, st)) + (cls === " is-now" ? '<i class="bn-rx"> (now)</i>' : cls === " is-done" ? '<i class="bn-rx"> (won)</i>' : "") + "</span><b>" + plural(E.pointsOf(o, st), "point") + "</b></li>"; });
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
    el.hidden = !show;
    if (el.parentNode) el.parentNode.classList.toggle("has-lad", show);   // the TV lets the ladder stand for the prize picture (bingo/index.html)
  };
  /* the seat strip: name, colour, how many cards, the lock-out marker in words, the last action */
  Board.seats = function (el, V, X) {
    var o = V.o, uk = is90(o), top = V.standings[0], h = "", noun = uk ? "ticket" : "card", s;
    el.classList.toggle("is-many", V.n > 4);   // the TV draws 5 to 8 seats one line each (bingo/index.html)
    for (s = 0; s < V.n; s++) {
      var p = V.players[s], cls = "bn-seat", st = "", locked = p.locked && !(V.over || V.ph === "between"), claim = V.cw && V.cw.seats.indexOf(s) >= 0, you = s === V.me;
      if (X.say && X.say[s]) st = "“" + X.say[s] + "”";
      else if (claim) st = X.names[s] + " shouts BINGO!";
      else if (locked) st = "Locked out: " + lockWords(V.pen[s], V.calls.length);
      else if (X.act && X.act[s]) st = X.act[s];
      else { st = you ? "Your seat" : (SKILLNAME[p.skill || "medium"] + " computer"); cls += " is-quiet"; }
      if (locked) cls += " is-lock"; if (claim) cls += " is-claim"; if (you) cls += " is-you";
      var lead = top && top.score > 0 && p.pts === top.score;
      if (lead) cls += " is-lead";
      h += '<li class="' + cls + '" data-s="' + s + '" style="--seat:' + COLHEX[p.color] + '"><span class="bg-token" data-seat="' + SEATNO[s] + '" aria-hidden="true">' + esc(initial(X.names[s])) + '</span><span class="bn-sn">' + esc(X.names[s]) + (you ? "" : "") + "</span>" +
        '<span class="bn-sl"><span class="bn-nc">' + plural(p.nc, noun) + " · </span>" + (uk || o.rounds > 1 ? "<b>" + p.pts + "</b> " + (p.pts === 1 ? "point" : "points") : "<b>" + p.wins + "</b> " + (p.wins === 1 ? "win" : "wins")) + '</span><span class="bn-ss">' + esc(st) + "</span></li>";
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  };
  /* ---- the cards ----
     ctx: {V, inp, o, wide, tv, W, H, dot, onTap, all}: the cards are built once per signature (size, number, Version, game, the numbers) and then only marked IN PLACE (Parts.cardMark), so a card never moves when a ball drops */
  Board.cards = function (host, ctx) {
    var V = ctx.V, o = V.o, uk = is90(o), per = V.cards.length, shown = (ctx.all ? V.cards.map(function (c, i) { return i; }) : [ctx.inp.cur]), sz = fitCards(o, shown.length, ctx.W, ctx.H, ctx.wide, ctx.tv), k;
    var sig = (uk ? "u" : "a") + per + ":" + shown.join() + ":" + sz.cw + "x" + sz.ch + ":" + sz.cols + ":" + ctx.dot + ":" + V.round + ":" + shown.map(function (kk) { return V.cards[kk].join(","); }).join("|") + ":" + (ctx.wide ? "w" : "p");
    if (host._sig !== sig) {
      host._sig = sig; host.innerHTML = ""; host.style.setProperty("--bn-cols", sz.cols); host.classList.toggle("is-multi", shown.length > 1 && sz.cols > 1);
      shown.forEach(function (kk) {
        var wrap = document.createElement("div"); wrap.className = "bn-cw"; wrap.setAttribute("data-k", kk);
        var card = PARTS.card(o, { numbers: V.cards[kk], daubs: V.dbs[kk], cw: sz.cw, ch: sz.ch, fs: sz.fs, dot: ctx.dot, gap: sz.gap, label: (uk ? "Ticket " : "Card ") + (kk + 1) + " of " + per, onTap: ctx.onTap ? function (i, n, el) { ctx.onTap(kk, i, n, el); } : null });
        wrap.appendChild(card);
        if (shown.length > 1) { var tag = document.createElement("span"); tag.className = "bn-ctag"; tag.textContent = (uk ? "Ticket " : "Card ") + (kk + 1); wrap.insertBefore(tag, card); }
        host.appendChild(wrap);
      });
      host._sz = sz;
    }
    Array.prototype.forEach.call(host.querySelectorAll(".bn-cw"), function (wrap) {
      var kk = +wrap.getAttribute("data-k"), card = wrap.querySelector(".bgp-card"), d = V.dbs[kk], cells = card.querySelectorAll(".bgp-c");
      wrap.classList.toggle("is-cur", per > 1 && kk === ctx.inp.cur);
      Array.prototype.forEach.call(cells, function (cell) {
        var i = +cell.getAttribute("data-i"), want = V.cards[kk][i] === 0 ? !uk : !!d[i], has = cell.classList.contains("is-daub");
        if (want !== has) PARTS.cardMark(card, i, want);
      });
    });
    return host._sz;
  };
  Board.tabs = function (el, V, inp, onPick) {
    var per = V.cards.length, uk = is90(V.o), noun = uk ? "Ticket" : "Card", h = "", k;
    if (per < 2) { el.hidden = true; el._h = ""; el.innerHTML = ""; return; }
    el.hidden = false;
    for (k = 0; k < per; k++) { var left = leftOf(V, k); h += '<button type="button" class="bn-tab' + (left === 0 ? " is-ready" : "") + '" data-k="' + k + '" aria-pressed="' + (inp.cur === k) + '">' + noun + " " + (k + 1) + "<small>" + (left === 0 ? "Bingo?" : left + " to go") + "</small></button>"; }
    if (el._h !== h) { el._h = h; el.innerHTML = h; Array.prototype.forEach.call(el.querySelectorAll(".bn-tab"), function (b) { b.onclick = function () { onPick(+b.getAttribute("data-k")); }; }); }
  };
  /* the win reveal / the standings: spec {wins:[{s,card,nums,pat,pts}], calls, title, sub, rows:[{s,shown,pts,wins,win}], gate, final, names, hex(s), seatNo(s), remPx, o} -> the buttons made */
  Board.reveal = function (el, spec) {
    var o = spec.o, uk = is90(o), one = spec.wins.length <= 1, rem = spec.remPx || 16, cwp = Math.round(rem * (uk ? (one ? 3.2 : 2.4) : (one ? 4.4 : 3.0))), chp = uk ? Math.round(cwp * 1.25) : cwp, noun = uk ? "ticket" : "card";
    var maxW = spec.maxW || 360, two = spec.wins.length > 1 && !uk && maxW >= 640, per = two ? 2 : 1;
    if (uk) { cwp = Math.min(cwp, Math.floor((maxW - 14 - 16) / 9)); chp = Math.round(cwp * 1.25); }
    else { cwp = Math.min(cwp, Math.floor(((maxW - (two ? 24 : 0)) / per - 40) / 5)); chp = cwp; }
    el.innerHTML = '<div class="bn-rcards" id="bnRC"></div><div class="bn-rt"><h2 id="bnRT"></h2><p id="bnRS"></p><div class="bn-rd" id="bnRD"></div><ol class="bn-rl" id="bnRL"></ol></div>';
    var rc = el.querySelector("#bnRC"); if (two) rc.className += " is-row";
    var flags = PARTS.callFlags(o, spec.calls);
    spec.wins.slice(0, two ? 2 : 1).forEach(function (w) {
      var dbs = w.nums.map(function (x) { return x > 0 && flags[x] ? 1 : 0; });
      var c = PARTS.card(o, { numbers: w.nums, daubs: dbs, hl: PARTS.winCells(o, w.pat, w.nums, flags), cw: cwp, ch: chp, gap: uk ? 2 : 4, fs: Math.max(spec.minFs || 12, Math.round(Math.min(chp * 0.44, cwp * 0.6))), dot: spec.hex(w.s), label: spec.names[w.s] + "'s winning " + noun });
      var box = document.createElement("div"); box.className = "bn-rbox"; box.appendChild(c); var wh = document.createElement("p"); wh.className = "bn-rwho"; wh.textContent = spec.names[w.s] + "'s " + noun + (w.pts ? " · " + plural(w.pts, "point") : ""); box.appendChild(wh); rc.appendChild(box);
    });
    rc.hidden = !spec.wins.length;
    el.querySelector("#bnRT").textContent = spec.title; el.querySelector("#bnRS").textContent = spec.sub || "";
    var winners = spec.wins.map(function (w) { return w.s; });
    el.querySelector("#bnRL").innerHTML = spec.rows.map(function (r) {
      var hl = spec.final ? spec.top && spec.top.indexOf(r.s) >= 0 : winners.indexOf(r.s) >= 0;
      return '<li class="bn-rr' + (hl ? " is-win" : "") + '" data-s="' + r.s + '"><i>' + r.shown + '</i><span class="bg-token" data-seat="' + spec.seatNo(r.s) + '" aria-hidden="true">' + esc(initial(spec.names[r.s])) + '</span><span class="bn-rn">' + esc(spec.names[r.s]) + "</span><i>" + (uk || o.rounds > 1 ? plural(r.pts, "point") : plural(r.wins, "win")) + "</i></li>";
    }).join("");
    var rd = el.querySelector("#bnRD"), out = {};
    if (spec.gate) {
      rd.innerHTML = '<button type="button" class="bg-btn bg-btn--primary bg-btn--lg" id="bnNext" data-focus-first>Next game</button><button type="button" class="bg-btn bg-btn--secondary" id="bnRMenu">Menu</button>';
      out.next = rd.querySelector("#bnNext"); out.menu = rd.querySelector("#bnRMenu");
    } else if (spec.hold) {
      rd.innerHTML = '<button type="button" class="bg-btn bg-btn--primary" id="bnGo" data-focus-first>Continue</button>';
      out.go = rd.querySelector("#bnGo");
    }
    el.classList.add("is-on");
    return out;
  };
  Board.revealHide = function (el) { el.classList.remove("is-on"); el.innerHTML = ""; };
  Board.ban = function (el, kind, title, sub) {
    el.className = "bn-banner" + (kind ? " " + kind : ""); el.querySelector("b").textContent = title; var s = el.querySelector("span"); s.textContent = sub || ""; s.hidden = !sub; void el.offsetWidth; el.classList.add("is-on");
  };
  Board.banHide = function (el) { el.classList.remove("is-on", "is-shake"); };

  g.BingoPage = { Pure: Pure, Board: Board };
  if (typeof module !== "undefined" && module.exports) module.exports = g.BingoPage;
})(typeof window !== "undefined" ? window : globalThis);
