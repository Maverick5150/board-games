/* Party Mode plugin: BINGO (TV side). games/bingo-phone.js is the phone side; the rules, cards and the computers are bingo/engine.js and bingo/brain.js; the look of balls, cards and tote boards is bingo/parts.js.
   Read games/README.md section 20 ("Notes from the Bingo plugin") first. A short map:
   - Bingo is a REAL-TIME game with no turns. The TV is the CALLER: it draws a ball every few seconds (Slow 8 s, Normal 5 s, Fast 3 s), the phones daub their own cards and shout BINGO. Every card is PRIVATE: a phone's
     view (BingoParty.viewFor) is built from E.snapshot(G, seat) only (own cards and daubs, the called numbers, public points), the TV's (tvView) from E.snapshot(G, -1) and the engine's events. A card becomes
     public only when it wins (the engine's "win" event carries its numbers). Nothing hidden (G, the bag, G.rs, G.ai, the seed, another seat's cards or daub counts) is ever sent or drawn.
   - One host loop (BingoParty.Table, pure, node-testable with a virtual clock) owns the timing: the next call, the claim window (closed 1000 ms after the first valid claim), the Next game gate, the hold while a
     banner is on screen, and the FAIRNESS rules for delayed phones (README 20): a claim carries the number of balls the phone had seen (n), the prize it was for (g) and the game (r);
       a) a claim sent before the phone saw the latest ball is judged by the balls it saw (House rule "claim on the winning number": a card that was complete on the last ball the phone had seen is not "late"),
       b) two claims on the same ball: ties "all" = every claim inside the window wins; ties "first" = the claims of the next 300 ms are ordered by the phones' corrected clocks (ping / pong, like Egyptian War),
       c) a claim for a prize that has been decided (or a game that is over) is refused politely ("Too late"), with NO penalty,
       d) a daub twice is harmless (the engine refuses the second one; nothing is shown).
   - Computers: after every event the host polls Bingo.Brain.decide for each computer seat once and plays the move Bingo.Brain.rt(G, seat, move) ms later. A computer never calls, closes or deals.
     A seat whose phone left does NOTHING (no auto-play, no auto-claim) and the TV says "Mia's phone is away"; when the phone comes back it continues with its cards and daubs.
   - The table is drawn from a display state D that is advanced by the engine's EVENTS (stepsFor / applyStep) and compared with the engine after every move (stats.mismatch must stay 0).
   BingoParty (window.BingoParty, module.exports) holds the pure helpers the node test runs against the engine: tvView, viewFor, modelOf, stepsFor, applyStep, diffModel, Table, Arb, cpuPoll, cpuDue, lockWords, claimWords, rows.
   Test hooks: window.__bingop (TV: counters, G, E, state(), pub(), phoneSt(c), rig), window.__bingoSpeed (a factor on every pause, animation and call interval: tests only; 1 = the chosen speed, 0.02 = nearly
   instant), window.__bingoTO (reserved: this game has no ask to time out, nothing reads it), window.__bingoAudit (an array: when it exists every view pushed to a phone is recorded with the hidden facts at that moment). Never used by players. */
(function (g) {
  "use strict";
  var BG0 = g.Bingo, E = BG0 && BG0.Engine;
  if (!E) return;

  /* ================= pure helpers (no DOM; the node test runs them against the engine) ================= */
  var ID = "bingo", KEY = "party-bingo-live", ROUNDPEN = 1000000000;   // KEY: the OLD private autosave (moved into the host's slot once by SAVE.adopt, never written any more)
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function joinNames(a) { return a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function is90(o) { return o.version === "uk90"; }
  function labelOf(n, o) { var l = E.letterOf(n, o); return l ? l + " " + n : String(n); }          // "B 7" (the engine's labelOf says "B-7")
  var SPEEDS = [["slow", "Slow", 8000], ["normal", "Normal", 5000], ["fast", "Fast", 3000]];
  var SKILLS = ["easy", "medium", "hard", "expert"], SKILLNAME = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };
  var TXT_SKILL = "Easy, Medium, Hard and Expert computers mark and call faster and more carefully, one level after the next. Bingo is a game of luck, so every player has about an equal chance: a quicker computer wins only a little more often.";

  /* ---- views: what leaves the TV ---- */
  var PUBK = ["v", "o", "n", "M", "round", "ph", "calls", "last", "count", "left", "stages", "sg", "pat", "pname", "cw", "pen", "hist", "rd", "over", "winner", "winners", "why"];
  function pubOf(snap) {
    var v = {};
    PUBK.forEach(function (k) { v[k] = clone(snap[k] === undefined ? null : snap[k]); });
    v.players = snap.players.map(function (p) { return { s: p.s, name: p.name, color: p.color, human: p.human, skill: p.skill, nc: p.nc, pts: p.pts, wins: p.wins, locked: p.locked }; });   // NOT p.st (it holds daub counts)
    v.standings = snap.standings.map(function (r) { return { s: r.s, place: r.place, rank: r.rank, score: r.score, wins: r.wins, tie: r.tie, win: r.win }; });
    return v;
  }
  function tvView(snap) { var v = pubOf(snap); v.me = -1; return v; }
  function viewFor(snap) { var v = pubOf(snap); v.me = snap.me; v.cards = clone(snap.cards); v.dbs = clone(snap.dbs); v.canClaim = !!snap.canClaim; return v; }
  var VIEWKEYS = PUBK.concat(["players", "standings", "me", "cards", "dbs", "canClaim", "rv", "fb", "a", "ping", "afk", "sp", "pz"]);

  /* ---- the display state D: the public table, advanced by the engine's events ---- */
  function modelOf(snap) {
    var n = snap.n, D = { n: n, round: snap.round, ph: snap.ph, stages: snap.stages.slice(), sg: snap.sg, pat: snap.pat, calls: snap.calls.slice(), cw: snap.cw ? snap.cw.seats.slice() : [], pen: snap.pen.slice(),
      pts: snap.players.map(function (p) { return p.pts; }), wins: snap.players.map(function (p) { return p.wins; }), stamp: [], stampN: 0, over: snap.over, winner: snap.winner, winners: snap.winners.slice(), why: snap.why, places: [] }, i;
    for (i = 0; i < n; i++) D.stamp.push(0);
    snap.standings.forEach(function (r) { if (r.wins > 0) D.stamp[r.s] = r.place; }); D.stampN = n;
    if (snap.over) D.places = snap.standings.map(function (r) { return { s: r.s, place: r.place, score: r.score }; });
    return D;
  }
  function copyModel(D) { return clone(D); }
  /* one step changes D; stepsFor() turns the events of one engine move into steps */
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
  function applyStep(D, st) {
    var i;
    switch (st.k) {
      case "deal":
        D.round = st.round; D.stages = st.stages.slice(); D.sg = 0; D.pat = st.pat; D.calls = []; D.cw = []; D.ph = "play";
        for (i = 0; i < D.n; i++) D.pen[i] = 0;
        break;
      case "call": D.calls.push(st.n); break;
      case "claim": D.cw.push(st.s); break;
      case "false": D.pen[st.s] = st.pen < 0 ? ROUNDPEN : D.calls.length + st.pen; break;
      case "win": D.pts[st.s] += st.pts; D.wins[st.s]++; D.stamp[st.s] = ++D.stampN; break;
      case "stage": D.cw = []; if (st.next) { D.sg++; D.pat = st.next; } break;
      case "round": D.cw = []; D.ph = "between"; break;
      case "over": D.ph = "over"; D.over = true; D.winner = st.winner; D.winners = st.winners.slice(); D.why = st.winners.length ? "rounds" : "empty"; D.places = st.places.slice(); break;
    }
    return D;
  }
  function seatsLocked(D) { return D.pen.map(function (p) { return p > D.calls.length; }); }
  /* the model against the engine's public view: [] = the same */
  function diffModel(D, v) {
    var d = [], i;
    if (D.round !== v.round) d.push("round " + D.round + "/" + v.round);
    if (D.ph !== v.ph) d.push("ph " + D.ph + "/" + v.ph);
    if (D.sg !== v.sg) d.push("sg " + D.sg + "/" + v.sg);
    if (D.pat !== v.pat) d.push("pat " + D.pat + "/" + v.pat);
    if (D.stages.join() !== v.stages.join()) d.push("stages");
    if (D.calls.join() !== v.calls.join()) d.push("calls " + D.calls.length + "/" + v.calls.length);
    if (D.cw.join() !== (v.cw ? v.cw.seats : []).join()) d.push("cw " + D.cw.join() + "/" + (v.cw ? v.cw.seats.join() : ""));
    if (D.over !== v.over) d.push("over");
    if (D.winners.join() !== v.winners.join()) d.push("winners");
    for (i = 0; i < D.n; i++) {
      if (D.pts[i] !== v.players[i].pts) d.push("pts " + i + " " + D.pts[i] + "/" + v.players[i].pts);
      if (D.wins[i] !== v.players[i].wins) d.push("wins " + i);
      if ((D.pen[i] > D.calls.length) !== v.players[i].locked) d.push("locked " + i);
      if (D.ph !== "between" && D.ph !== "over" && D.pen[i] !== v.pen[i]) d.push("pen " + i + " " + D.pen[i] + "/" + v.pen[i]);
    }
    return d;
  }
  /* the table order: points, games won, who won last (an earlier win ranks first), seat */
  function rankRows(D, names) {
    var rows = [], i;
    for (i = 0; i < D.n; i++) rows.push({ s: i, name: names ? names[i] : String(i), pts: D.pts[i], wins: D.wins[i], stamp: D.stamp[i] || 1e9 });
    rows.sort(function (a, b) { return b.pts - a.pts || b.wins - a.wins || a.stamp - b.stamp || a.s - b.s; });
    rows.forEach(function (r, k) { r.place = k + 1; r.rank = k + 1; if (k > 0 && rows[k - 1].pts === r.pts && rows[k - 1].wins === r.wins) r.rank = rows[k - 1].rank; });
    rows.forEach(function (r) { r.tie = rows.some(function (q) { return q !== r && q.rank === r.rank; }); });
    return rows;
  }

  /* ---- words ---- */
  function lockWords(pen, count) {
    if (!(pen > count)) return "";
    return pen >= ROUNDPEN ? "out of the claims for this game" : "cannot claim for " + plural(pen - count, "more call");
  }
  function penWords(pen) { return pen < 0 ? "No more claims this game." : pen === 0 ? "" : "No claims for " + plural(pen, "call") + "."; }
  /* the phone's answer to a claim: {q, ok, why, text} (the TV builds it from the host's verdict) */
  function claimWords(res, G, s, k) {
    var o = G.o;
    switch (res.why) {
      case "": return "Bingo claimed on card " + (k + 1) + "! The caller is checking.";
      case "pattern": { var pen = o.penalty; return "That is not a Bingo yet. " + (pen === "round" ? "No more claims this game." : pen === 0 ? "Keep going." : "No claims for " + plural(pen, "call") + "."); }
      case "late": return "Too late: in this game the last number called has to finish the pattern.";
      case "toolate": return "Too late: that prize has already been won.";
      case "locked": return "You are locked out: " + lockWords(G.pen[s], G.calls.length) + ".";
      case "dup": return "You have already claimed. Hold on, the caller is checking.";
      default: return "That claim was not accepted.";
    }
  }

  /* ---- the clocks of the phones (ping / pong, as Egyptian War): theta = the phone's clock minus the TV's ---- */
  var Arb = {
    newLink: function () { return { ss: [] }; },
    addSample: function (l, ts, pt, tr) { var rtt = tr - ts; if (!(rtt >= 0) || rtt > 8000) return; l.ss.push({ rtt: rtt, th: pt - (ts + rtt / 2) }); if (l.ss.length > 6) l.ss.shift(); },
    best: function (l) { var b = null; l.ss.forEach(function (x) { if (!b || x.rtt < b.rtt) b = x; }); return b; },
    toTv: function (l, pt) { var b = l && Arb.best(l); return b && typeof pt === "number" ? pt - b.th : null; }
  };

  /* ---- the host loop: a pure state machine with a virtual clock ----
     c: {callMs, closeMs (1000), arbMs (300: only with "the first claim wins"), firstMs (the pause before the first ball of a game), now}
     tick(now) -> [result]  result: {kind: "call"|"close"|"claim"|"daub"|"deal", s, ok, why, ev:[engine events], pending, forgiven} ; the TV turns result.ev into steps. */
  function Table(En, G, c) {
    c = c || {}; this.E = En; this.G = G;
    this.c = { callMs: c.callMs || 5000, closeMs: c.closeMs == null ? 1000 : c.closeMs, arbMs: c.arbMs == null ? 300 : c.arbMs, firstMs: c.firstMs == null ? 2500 : c.firstMs };
    var now = c.now || 0;
    this.paused = false; this.nextCallAt = now + this.c.firstMs; this.holdUntil = 0; this.cwAt = G.cw ? now : -1; this.buf = []; this.bufAt = 0;
    this.st = { calls: 0, daubs: 0, claims: 0, falses: 0, wins: 0, rejected: 0, lates: 0, toolate: 0, forgiven: 0, dups: 0, locked: 0, arb: 0, closes: 0, deals: 0, stale: 0 };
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
  TP.mv = function (m) { return this.E.apply(this.G, m); };
  TP.call = function (now) {
    var G = this.G; if (G.over || G.ph !== "play" || G.cw || !G.bag.length) return null;
    var r = this.mv({ t: "call", s: -1, n: G.calls.length });   // the stale-call guard: the engine refuses a call made for an older count
    if (!r.ok) { this.st.stale++; return { kind: "call", ok: false, why: r.msg, ev: [] }; }
    return this.fin(now, { kind: "call", ok: true, why: "", ev: r.ev });
  };
  TP.callNow = function (now) { if (this.buf.length) return null; return this.call(now); };
  TP.close = function (now) {
    var G = this.G; if (G.over || G.ph !== "play" || (!G.cw && G.bag.length)) return null;
    var r = this.mv({ t: "close", s: -1 }); if (!r.ok) return { kind: "close", ok: false, why: r.msg, ev: [] };
    this.st.closes++; return this.fin(now, { kind: "close", ok: true, why: "", ev: r.ev });
  };
  TP.deal = function (now, s) {
    var G = this.G; if (G.over || G.ph !== "between") return null;
    var r = this.mv({ t: "deal", s: s == null ? -1 : s }); if (!r.ok) return { kind: "deal", ok: false, why: r.msg, ev: [] };
    return this.fin(now, { kind: "deal", ok: true, why: "", ev: r.ev });
  };
  /* m: {k: card, i: cell, n: balls seen} (the phone's own words); the host fills in the seat */
  TP.daub = function (now, s, m) {
    var G = this.G;
    if (G.over || G.ph !== "play") { this.st.rejected++; return { kind: "daub", s: s, ok: false, why: "closed", ev: [] }; }
    var r = this.mv({ t: "daub", s: s, card: m.k, cell: m.i });
    if (!r.ok) { this.st.rejected++; return { kind: "daub", s: s, ok: false, why: r.msg, ev: [] }; }   // a daub twice: harmless
    this.st.daubs++; return { kind: "daub", s: s, ok: true, why: "", ev: r.ev };
  };
  /* the pseudo state of the table as the phone saw it (n balls): just what claimCheck reads */
  TP.seenState = function (n) {
    var G = this.G, cs = [], i; for (i = 0; i <= G.M; i++) cs.push(0);
    var calls = G.calls.slice(0, n); calls.forEach(function (b) { cs[b] = 1; });
    return { o: G.o, cards: G.cards, cs: cs, pat: G.pat, calls: calls };
  };
  /* m: {k, n, g (prize index), r (game), pt (phone clock)}; ct = its time on the TV's clock (corrected) or null */
  TP.claim = function (now, s, m, ct) {
    var G0 = this.G;
    if (G0.over || G0.ph !== "play" || (m.r != null && m.r !== G0.round) || (m.g != null && m.g !== G0.sg)) return this.claimNow(now, s, m);   // for a prize that has been decided: answered at once ("Too late"), never held
    if (G0.o.ties === "first" && this.c.arbMs > 0) {
      if (!this.buf.length) this.bufAt = now;
      this.buf.push({ s: s, m: m, ct: ct == null ? now : ct, at: now });
      return { kind: "claim", s: s, ok: true, pending: true, why: "", ev: [] };
    }
    return this.claimNow(now, s, m);
  };
  TP.claimNow = function (now, s, m) {
    var G = this.G, En = this.E, st = this.st, r, cl, Gx;
    if (G.over || G.ph !== "play" || (m.r != null && m.r !== G.round) || (m.g != null && m.g !== G.sg)) { st.toolate++; return { kind: "claim", s: s, q: m.q, ok: false, why: "toolate", ev: [] }; }
    if (G.pen[s] > G.calls.length) { st.locked++; return { kind: "claim", s: s, q: m.q, ok: false, why: "locked", ev: [] }; }
    if (G.cw && G.cw.win.some(function (w) { return w.s === s; })) { st.dups++; return { kind: "claim", s: s, q: m.q, ok: false, why: "dup", ev: [] }; }
    var seen = typeof m.n === "number" ? clamp(Math.floor(m.n), 0, G.calls.length) : G.calls.length, forgiven = false;
    if (seen < G.calls.length && G.o.late === "last" && En.claimCheck(this.seenState(seen), s, m.k).ok) {
      /* sent before the phone saw the latest ball, and complete on the last ball it did see: judge it as it was (the late rule is switched off for this one claim, on a copy) */
      Gx = En.clone(G); Gx.o.late = "ok"; r = En.apply(Gx, { t: "claim", s: s, card: m.k }); Gx.o.late = G.o.late;
      if (r.ok) { this.G = Gx; forgiven = true; st.forgiven++; }
    } else r = En.apply(G, { t: "claim", s: s, card: m.k });
    if (!r.ok) return { kind: "claim", s: s, q: m.q, ok: false, why: "refused", msg: r.msg, ev: [] };
    cl = r.ev.filter(function (e) { return e.k === "claim"; })[0];
    return this.fin(now, { kind: "claim", s: s, q: m.q, card: m.k, ok: !!(cl && cl.ok), why: cl && !cl.ok ? cl.why : "", ev: r.ev, forgiven: forgiven });
  };
  TP.tick = function (now) {
    var out = [], G = this.G, self = this, r;
    if (G.over) return out;
    if (this.buf.length && now >= this.bufAt + this.c.arbMs) {
      var b = this.buf.splice(0); b.sort(function (x, y) { return x.ct - y.ct || x.at - y.at; }); this.st.arb += b.length;
      b.forEach(function (x) { out.push(self.claimNow(now, x.s, x.m)); });
    }
    G = this.G; if (G.over) return out;
    if (G.ph === "play") {
      if (G.cw) {
        if (this.cwAt < 0) this.cwAt = now;
        if (now >= this.cwAt + this.c.closeMs) { r = this.close(now); if (r) out.push(r); }
      } else if (!this.buf.length && !this.paused && now >= this.nextCallAt && now >= this.holdUntil) {
        r = G.bag.length ? this.call(now) : this.close(now); if (r) out.push(r);
      }
    }
    return out;
  };

  /* the next moment tick() could do something (the virtual clock of a test jumps there; the TV just polls every 50 ms); Infinity = nothing is due */
  TP.nextAt = function (now) {
    var G = this.G, c = this.c, t = Infinity;
    if (G.over) return t;
    if (this.buf.length) t = Math.min(t, this.bufAt + c.arbMs);
    if (G.ph === "play") {
      if (G.cw) t = Math.min(t, (this.cwAt < 0 ? now : this.cwAt) + c.closeMs);
      else if (!this.buf.length && !this.paused) t = Math.min(t, Math.max(this.nextCallAt, this.holdUntil));
    }
    return t;
  };

  /* ---- the computers: poll Brain.decide ONCE per seat (it keeps notes), play the move rt ms later ---- */
  function cpuPoll(B, G, seats, plan, now, k) {
    seats.forEach(function (s) {
      if (plan[s] || G.over || G.ph !== "play") return;
      var m = null; try { m = B.decide(G, s); } catch (e) { m = null; }
      if (m) plan[s] = { m: m, due: now + Math.max(40, Math.round(B.rt(G, s, m) * (k == null ? 1 : k))), rd: G.round };
    });
    return plan;
  }
  function cpuDue(plan, now) {
    var out = [];
    Object.keys(plan).forEach(function (s) { if (plan[s].due <= now) out.push({ s: +s, m: plan[s].m, due: plan[s].due, rd: plan[s].rd }); });
    out.sort(function (a, b) { return a.due - b.due || a.s - b.s; }); out.forEach(function (x) { delete plan[x.s]; });
    return out;
  }
  /* the rows of the House box for this Version and seat count (the engine says house = 1; the Party lobby's row[4] means OFFICIAL, so it is flipped); rows that cannot change anything are not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = clone(o), b = clone(o); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n); return a[h[0]] === b[h[0]];
  }
  function eff(c, n) { return E.normalize(E.versionOpts(c.version, c.over || {}), n || 2); }
  function rows(c, n) { var o = eff(c, n); return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; }); }

  var P = { ID: ID, KEY: KEY, SPEEDS: SPEEDS, SKILLS: SKILLS, SKILLNAME: SKILLNAME, TXT_SKILL: TXT_SKILL, PUBK: PUBK, VIEWKEYS: VIEWKEYS, ROUNDPEN: ROUNDPEN,
    tvView: tvView, viewFor: viewFor, modelOf: modelOf, copyModel: copyModel, stepsFor: stepsFor, applyStep: applyStep, diffModel: diffModel, rankRows: rankRows, seatsLocked: seatsLocked,
    lockWords: lockWords, penWords: penWords, claimWords: claimWords, labelOf: labelOf, joinNames: joinNames, plural: plural, Arb: Arb, Table: Table, cpuPoll: cpuPoll, cpuDue: cpuDue, rows: rows, eff: eff, noopRow: noopRow };
  g.BingoParty = P;
  if (typeof module !== "undefined" && module.exports) module.exports = P;
  var PG = g.PartyGames, PARTS = BG0.Parts;
  if (!PG || typeof document === "undefined" || !PARTS) return;

  /* ================= the browser part ================= */
  var Q = 'html[data-pgame="bingo"] ';
  function spd() { var f = +g.__bingoSpeed; return f > 0 ? f : 1; }
  function calm() { try { return document.documentElement.getAttribute("data-effects") === "reduced" || (g.matchMedia && g.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* the accent of the game (hub block): orchid magenta; see README 20 for the contrast numbers */
  var ACC = 'html[data-pgame="bingo"], html[data-game="bingo"]{--accent:#cf47dc;--accent-bright:#fbaaff;--accent-deep:#361c38;--accent-ink:#1d151e;--accent-text:#e666f1;--accent-paper:#76417a;--accent-glow:rgba(207,71,220,.3);--bg-felt:#2a1233;--bg-felt-deep:#150819;--bg-felt-lite:#4b1f56;--bg-gold:#f0d48a}';
  var CSS = ACC + "\n" + `
§.bgt{position:relative;display:grid;grid-template-rows:minmax(0,1fr) auto;row-gap:.9rem;width:100%;height:calc(100vh - 10.75rem);min-height:0;color:var(--text-1);user-select:none}
§.bgt-top{display:grid;grid-template-columns:15.5rem minmax(0,1fr) 17rem;column-gap:1rem;min-height:0}
§.bgt-pan{position:relative;min-width:0;min-height:0;border-radius:1.1rem;background:radial-gradient(120% 90% at 50% 35%,var(--bg-felt-lite) 0%,var(--bg-felt) 58%,var(--bg-felt-deep) 100%);box-shadow:inset 0 0 0 2px rgba(240,212,138,.4),inset 0 0 2.5rem rgba(0,0,0,.5),0 .6rem 1.6rem rgba(0,0,0,.45)}
§.bgt-call{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:.7rem .4rem .6rem}
§.bgt-lab{margin:0;font:var(--fw-caps,700) 1.3334rem/1 var(--font-ui);letter-spacing:.12em;text-transform:uppercase;color:var(--bg-gold)}
§.bgt-bigwrap{position:relative;width:12.4rem;height:12.4rem;display:grid;place-items:center}
§.bgt-big{font-size:12rem;display:block;line-height:0}
§.bgt-big.is-empty .bgp-ball{opacity:.16;filter:grayscale(1)}
§.bgt-hello{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font:var(--fw-ui-strong,700) 1.5rem/1.1 var(--font-display);color:var(--bg-gold);pointer-events:none}
§.bgt-lastrow{display:flex;justify-content:center;gap:.28rem;min-height:4.2rem}
§.bgt-li{display:grid;justify-items:center;gap:.12rem;width:2.8rem}
§.bgt-li .bgp-ball{font-size:2.8rem}
§.bgt-li .bgp-ball__l{display:none}
§.bgt-li .bgp-ball__n{font-size:.48em}
§.bgt-lt{font:800 1.3334rem/1 var(--font-ui);color:var(--text-1);min-height:1.3334rem}
§.bgt-count{margin:0;font:var(--fw-ui-strong,700) 1.3334rem/1.15 var(--font-ui);text-align:center;color:var(--text-1)}
§.bgt-count small{display:block;font:var(--fw-ui,500) 1.3334rem/1.2 var(--font-ui);color:var(--text-2)}
§.bgt-board{display:grid;align-content:center;padding:.7rem .8rem}
§.bgt-board .bgp-tote{--tc:3.3rem;--tf:1.5rem;color:#fff}
§.bgt-board .bgp-tote.is-90{--tc:2.45rem;--tf:1.35rem}
§.bgt-board .bgp-t{border-radius:.4rem}
§.bgt-board .bgp-tl{font-size:1.5rem;border-radius:.5rem}
§.bgt-info{display:flex;flex-direction:column;gap:.55rem;padding:.7rem .8rem}
§.bgt-game{margin:0;font:var(--fw-ui-strong,700) 1.4rem/1.1 var(--font-display);color:var(--bg-gold)}
§.bgt-prize{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.7rem;align-items:center}
§.bgt-pname{margin:0;font:var(--fw-ui-strong,700) 1.4rem/1.1 var(--font-ui);color:var(--text-1)}
§.bgt-pname small{display:block;margin-top:.15rem;font:var(--fw-ui,500) 1.3334rem/1.15 var(--font-ui);color:var(--text-2)}
§.bgt-pat .bgp-pat{--px:.8rem}
§.bgt-ladder{list-style:none;margin:0;padding:0;display:grid;gap:.3rem}
§.bgt-pname.is-lad small{display:none}
§.bgt-rung{display:flex;justify-content:space-between;gap:.5rem;padding:.12rem .55rem;border-radius:.55rem;background:rgba(255,255,255,.07);font:600 1.3334rem/1.2 var(--font-ui);color:var(--text-2)}
§.bgt-rung b{font-weight:800}
§.bgt-rung.is-now{background:var(--accent);color:var(--accent-ink);box-shadow:0 0 0 .14rem var(--accent-bright)}
§.bgt-rung.is-done{opacity:.8;text-decoration:line-through;text-decoration-thickness:1px}
§.bgt-rule{margin:0;font:var(--fw-ui,500) 1.3334rem/1.25 var(--font-ui);color:var(--text-2)}
§.bgt-ctl{margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:.45rem}
§.bgt-ctl .bg-btn{min-height:3rem;padding-left:.4rem;padding-right:.4rem;font-size:1.3334rem;white-space:nowrap}
§.bgt-ctl .bgt-spd{grid-column:1 / -1}
§.bgt-ctl .bg-btn[hidden]{display:none}
§.bgt-seats{list-style:none;margin:0;padding:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:.55rem}
§.bgt-seat{position:relative;min-width:0;display:grid;align-content:start;gap:.18rem;padding:.55rem .6rem .5rem;border-radius:.9rem;background:var(--seat-tint,#1d2240);box-shadow:inset 0 0 0 2px var(--seat-ring,#34396a)}
§.bgt-sh{display:flex;align-items:center;gap:.45rem;min-width:0}
§.bgt-seats.is-many{gap:.35rem}
§.bgt-seats.is-many .bgt-seat{padding-left:.35rem;padding-right:.35rem}
§.bgt-seats.is-many .bgt-sh{gap:.25rem}
§.bgt-seats.is-many .bgt-seat .bg-token{width:2rem;height:2rem}
§.bgt-seat .bg-token{width:2.3rem;height:2.3rem;font-size:1.3334rem}
§.bgt-sn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong,700) 1.3334rem/1.1 var(--font-ui);color:var(--text-1)}
§.bgt-sl{margin:0;min-width:0;font:var(--fw-ui,600) 1.3334rem/1.2 var(--font-ui);color:var(--text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
§.bgt-sl b{color:var(--text-1);font-weight:800}
§.bgt-ss{margin:0;min-height:2.1rem;font:700 1.3334rem/1.15 var(--font-ui);color:var(--bg-gold);overflow:hidden}
§.bgt-seat.is-lock{box-shadow:inset 0 0 0 2px #e6402b}
§.bgt-seat.is-lock .bgt-ss{color:#ffa08f}
§.bgt-seat.is-away{opacity:.62}
§.bgt-seat.is-away .bgt-ss{color:#ffd9a0}
§.bgt-seat.is-claim{box-shadow:0 0 0 .2rem #f2b705,inset 0 0 0 2px var(--seat-ring,#34396a);animation:bgt-glow 1s ease-in-out infinite}
§.bgt-seat.is-lead::after{content:"";position:absolute;right:.45rem;top:.45rem;width:.7rem;height:.7rem;border-radius:50%;background:var(--bg-gold);box-shadow:0 0 .6rem var(--bg-gold)}
@keyframes bgt-glow{50%{box-shadow:0 0 0 .38rem rgba(242,183,5,.7),inset 0 0 0 2px var(--seat-ring,#34396a)}}
§.bgt-banner{position:absolute;left:50%;top:44%;z-index:4;max-width:62rem;min-width:24rem;padding:1.1rem 2.2rem;border-radius:1.4rem;text-align:center;background:var(--accent);color:var(--accent-ink);box-shadow:0 1rem 3rem rgba(0,0,0,.6),0 0 0 .22rem var(--accent-bright);opacity:0;pointer-events:none;transform:translate(-50%,-50%) scale(.85)}
§.bgt-banner.is-on{opacity:1;transform:translate(-50%,-50%) scale(1);transition:transform .22s cubic-bezier(.3,1.4,.5,1),opacity .15s}
§.bgt-banner.is-bad{background:#7a1f12;color:#fff;box-shadow:0 1rem 3rem rgba(0,0,0,.6),0 0 0 .22rem #ffa08f}
§.bgt-banner.is-quiet{background:var(--ink-3,#151930);color:var(--text-1);box-shadow:0 1rem 3rem rgba(0,0,0,.6),0 0 0 .18rem var(--line-2,#3a4070)}
§.bgt-banner.is-shake{animation:bgt-shake .5s}
@keyframes bgt-shake{15%{transform:translate(-52%,-50%) scale(1)}35%{transform:translate(-48%,-50%) scale(1)}55%{transform:translate(-51.5%,-50%) scale(1)}75%{transform:translate(-48.5%,-50%) scale(1)}}
§.bgt-banner b{display:block;font:var(--fw-display,800) 3rem/1.05 var(--font-display)}
§.bgt-banner span{display:block;margin-top:.35rem;font:var(--fw-ui-strong,700) 1.4rem/1.2 var(--font-ui)}
§.bgt-rev{position:absolute;inset:0;z-index:5;display:none;border-radius:1.2rem;padding:1.1rem 1.5rem;background:#0e0614;box-shadow:inset 0 0 0 2px rgba(240,212,138,.5),0 1rem 3rem rgba(0,0,0,.6)}
§.bgt-rev.is-on{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:1.8rem;align-items:center}
§.bgt-rcards{display:flex;flex-direction:column;gap:.7rem;align-items:center}
§.bgt-rcards.is-row{flex-direction:row;align-items:flex-start;gap:1.1rem}
§.bgt-rcards .bgp-card{padding:.4rem;border-radius:.8rem}
§.bgt-rwho{margin:.2rem 0 0;font:700 1.3334rem/1.1 var(--font-ui);color:var(--text-1);text-align:center}
§.bgt-rt{display:grid;gap:.55rem;min-width:0;align-content:center}
§.bgt-rt h2{margin:0;font:var(--fw-display,800) 2.6rem/1.05 var(--font-display);color:var(--bg-gold)}
§.bgt-rt p{margin:0;font:var(--fw-ui-strong,700) 1.4rem/1.25 var(--font-ui);color:var(--text-1)}
§.bgt-rl{list-style:none;margin:.2rem 0 0;padding:0;display:grid;gap:.3rem}
§.bgt-rr{display:grid;grid-template-columns:2rem 2.2rem minmax(0,1fr) auto;gap:.6rem;align-items:center;padding:.3rem .7rem;border-radius:.7rem;background:rgba(255,255,255,.07);font:700 1.3334rem/1.1 var(--font-ui)}
§.bgt-rr .bg-token{width:2rem;height:2rem;font-size:1.3334rem}
§.bgt-rr i{font-style:normal;color:var(--bg-gold);font-weight:800}
§.bgt-rr.is-win{background:var(--accent);color:var(--accent-ink)}
§.bgt-rr.is-win i{color:var(--accent-ink)}
§.bgt-rn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
§.bgt-rd{display:flex;gap:.7rem;align-items:center;margin-top:.3rem;font:600 1.3334rem/1.2 var(--font-ui);color:var(--text-2)}
§.bgt-rd .bg-btn{min-height:3rem}
§.bgt-seat .bgt-say{display:block}
@media (prefers-reduced-motion:reduce){§.bgt-seat.is-claim,§.bgt-banner.is-shake{animation:none}}
html[data-effects="reduced"] §.bgt *{animation:none !important}
§.bgp-sec .bg-row__desc{color:var(--text-2)}
§.bgp-sec .ps-val b{font-weight:800}
§.bgp-warn{margin:.5rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--gold-100)}
html[data-pgame="bingo"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}
`.replace(/§/g, Q);
  (function addCSS() { if (document.getElementById("bgt-bingo-css")) return; var st = document.createElement("style"); st.id = "bgt-bingo-css"; st.textContent = CSS; document.head.appendChild(st); })();   // its own id: ui/tokens.js installs a "bgt-css" of its own (12-27), and that one kept this page bare

  /* ---------- the lobby settings: {version, over: {house rules}, speed, skills: [per computer]} ---------- */
  function defaults() { return { version: "us75", over: {}, speed: "normal", skills: [] }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    if (SPEEDS.some(function (x) { return x[0] === c.speed; })) d.speed = c.speed;
    if (Array.isArray(c.skills)) d.skills = c.skills.slice(0, 7).map(function (x) { return SKILLS.indexOf(x) >= 0 ? x : ""; });
    return d;
  }
  function versionOf(id) { for (var i = 0; i < E.VERSIONS.length; i++) if (E.VERSIONS[i].id === id) return E.VERSIONS[i]; return E.VERSIONS[0]; }
  function speedOf(id) { for (var i = 0; i < SPEEDS.length; i++) if (SPEEDS[i][0] === id) return SPEEDS[i]; return SPEEDS[1]; }
  function seatCount(api) { return clamp(api.players(), 2, 8); }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    if (!cfg.speed) cfg.speed = "normal"; if (!Array.isArray(cfg.skills)) cfg.skills = [];
    if (cfg.skills.some(Boolean) && api.skills) { api.skills(cfg.skills.map(function (x) { return x === "medium" ? "normal" : x; })); cfg.skills = []; }   // brief 124: a list kept by this game's older lobby moves to the seat cards
    var n = seatCount(api), o = eff(cfg, n), B = api.BG ? api.BG() : null, rowList = rows(cfg, n), cpus = Math.max(0, api.players() - api.seated());
    var af = document.activeElement, keepId = af && af.id && /^bgp/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {          // one line under each rule: the engine's own description
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>" + n + " at the table:</b> " + esc(E.describe(o, n) + ". The TV is the caller: it draws a ball every few seconds and shows the numbers on a big board. Your phone holds your own " + (is90(o) ? "tickets" : "cards") + " and nobody else sees them: tap a number to mark it, then press BINGO! when your pattern is complete. A false Bingo costs you " + (o.penalty === 0 ? "nothing" : o.penalty === "round" ? "your claims for the rest of the game" : plural(o.penalty, "call")) + ". " + (cpus ? TXT_SKILL : "")));
    var sp = speedOf(cfg.speed);
    var h = '<section class="ps-sec bgp-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>The caller</h2></div><div class="ps-rules">' +
      '<div class="ps-rule"><span class="bg-tag bg-tag--house">house</span><button type="button" class="bg-row aibtn" id="bgpSpeed"><span class="bg-row__main"><span class="bg-row__title">Calling speed</span><span class="bg-row__desc">How often the caller draws a ball: Slow 8 seconds, Normal 5, Fast 3. You can change it, pause and call the next ball yourself during the game.</span></span><span class="bg-sr">: </span><span class="ps-val">' + esc(sp[1] + " (" + sp[2] / 1000 + " s)") + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>';
    h += "</div>" + (cpus ? '<p class="ps-legend" data-stage-text>' + esc(TXT_SKILL) + "</p>" : "") + "</section>";   // brief 124: each computer's skill is on its seat card (the host's), the same place in every game
    el.insertAdjacentHTML("beforeend", h);
    if (api.paintIcons) api.paintIcons(el);
    var sb = el.querySelector("#bgpSpeed"); if (sb) sb.onclick = function () { var i = 0; SPEEDS.forEach(function (x, j) { if (x[0] === cfg.speed) i = j; }); cfg.speed = SPEEDS[(i + 1) % SPEEDS.length][0]; api.redraw(); };
    if (B && B.focus && keepId) { var k3 = document.getElementById(keepId); if (k3) { if (B.focus.enabled && B.focus.set) B.focus.set(k3); else try { k3.focus({ preventScroll: true }); } catch (e) { } } }
    var pl = document.getElementById("players");        // the seat count changes in the host's own rows: redraw this box
    lobbySig = String(seatCount(api)) + "/" + api.seated();
    if (pl && g.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = String(seatCount(api)) + "/" + api.seated();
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
  var SAVE = g.PartySave && g.PartySave.kit ? g.PartySave.kit({ id: ID, title: "Bingo", key: KEY, E: E, min: 2, max: 8, eff: eff, defaults: defaults, versionName: versionName,
    text: function (G) { return (G.o.rounds > 1 ? "game " + G.round + " of " + G.o.rounds + ", " : "") + (G.ph === "between" ? "between games" : plural(G.calls.length, "ball") + " called"); },
    cfgOf: function (G, cfg) { cfg.skills = G.players.filter(function (p) { return p && !p.human; }).map(function (p) { return SKILLS.indexOf(p.skill) >= 0 ? p.skill : ""; }); } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, Brain = BG0.Brain, hasBrain = !!(Brain && Brain.decide);
    if (n < 2 || n > 8) throw new Error("Bingo needs 2 to 8 seats");
    cfg = clean(cfg); var $ = H.$, resumed = false, finished = false, epoch = 0;
    var wait = function (ms) { return H.sleep(Math.max(0, ms) * spd() / 1.8); };             // a pause at the Game speed (Medium = 1); never resolves after a quit
    var sp = function (ms) { return Math.max(20, Math.round(ms * spd())); };                 // an animation's length
    var clock = function () { return Date.now(); };
    var colorOf = function (s) { return SEATS[s].color; }, hexOf = function (s) { return SEATS[s].hex; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var seenName = {};   // the name a phone's player had while the phone sat there: a player who leaves keeps their own name on the table (the host gives the empty seat a computer's name)
    var nameOf = function (s) { var c = colorOf(s), nm = H.name(c); if (SEATS[s].phone) { if (H.isPhone(c)) seenName[s] = nm; else if (seenName[s]) return seenName[s]; } return nm; };
    var cpuSeats = []; SEATS.forEach(function (x, i) { if (!x.phone) cpuSeats.push(i); });
    var stats = g.__bingop = { calls: 0, daubs: 0, claims: 0, falses: 0, wins: 0, phoneMoves: 0, cpuMoves: 0, rejected: 0, mismatch: 0, mismatchLog: [], errors: 0, saves: 0, reconnects: 0, leaves: 0, takeovers: 0, pushes: 0,
      toolate: 0, forgiven: 0, deals: 0, pings: 0, pongs: 0, finished: false, resumed: false, E: E, P: P, events: [], banners: [] };
    function skillFor(s) {
      var k = cpuSeats.indexOf(s), sk = cfg.skills && cfg.skills[k]; if (SKILLS.indexOf(sk) >= 0) return sk;
      var h = H.skill(colorOf(s)); return h === "easy" || h === "hard" || h === "expert" ? h : "medium";
    }
    function playerRec(s) { var human = !!SEATS[s].phone; return { name: nameOf(s), human: human, skill: human ? null : skillFor(s), color: colorOf(s) }; }
    function syncPlayers() { if (!T || !T.G) return; T.G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; }); }
    var G = null;
    // brief 101: the host's Save and continue. kept = the last kept copy of the game; a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var kept = null;
    if (SAVE && H.saveable({ gv: SAVE.gv, snapshot: function () { return kept; }, text: function () { return SAVE.text(kept); }, restore: function (sn) { G = SAVE.unpack(sn, n, cfg).G; kept = SAVE.pack(G); } })) {
      resumed = true; stats.resumed = true;
    }
    if (!G) G = E.newGame(eff(cfg, n), SEATS.map(function (x, i) { return playerRec(i); }), null);
    else G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; p.color = r.color; });
    var O = G.o, uk = is90(O), M = G.M, NOUN = uk ? "ticket" : "card", callBase = function () { return speedOf(cfg.speed)[2]; };
    var T = new Table(E, G, { callMs: callBase() * spd(), closeMs: Math.max(250, Math.round(1000 * spd())), arbMs: Math.max(60, Math.round(300 * spd())), firstMs: Math.round(2500 * spd()), now: clock() });
    Object.defineProperty(stats, "G", { get: function () { return T.G; }, enumerable: true });
    var D = modelOf(E.snapshot(T.G, -1));

    // ---- the TV screen ----
    H.frame('<div class="bgt" id="bgt"><div class="bgt-top">' +
      '<section class="bgt-pan bgt-call" aria-label="The caller"><p class="bgt-lab">Now calling</p><div class="bgt-bigwrap"><div class="bgt-big is-empty" id="bgtBig"></div><div class="bgt-hello" id="bgtHello">Eyes<br>down</div></div>' +
      '<div><div class="bgt-lastrow" id="bgtLast" aria-label="The last five balls"></div></div><p class="bgt-count" id="bgtCount" role="status"></p></section>' +
      '<section class="bgt-pan bgt-board" aria-label="The called numbers"><div id="bgtTote"></div></section>' +
      '<aside class="bgt-pan bgt-info" aria-label="The game"><p class="bgt-game" id="bgtGame"></p><div class="bgt-prize"><span class="bgt-pat" id="bgtPat"></span><p class="bgt-pname" id="bgtPName"></p></div>' +
      '<ol class="bgt-ladder" id="bgtLadder" aria-label="The prizes"></ol><p class="bgt-rule" id="bgtRule"></p>' +
      '<div class="bgt-ctl"><button type="button" class="bg-btn bg-btn--secondary" id="bgtPause">Pause</button><button type="button" class="bg-btn bg-btn--secondary" id="bgtNow" hidden>Call now</button><button type="button" class="bg-btn bg-btn--ghost bgt-spd" id="bgtSpd"></button></div></aside></div>' +
      '<ol class="bgt-seats" id="bgtSeats" aria-label="The players"></ol>' +
      '<div class="bgt-banner" id="bgtBan" aria-live="assertive"><b id="bgtBT"></b><span id="bgtBS"></span></div><div class="bgt-rev" id="bgtRev" role="group" aria-label="Result"></div></div>',
      "Players: use your phones. Press OK on Pause to hold the caller.");
    H.music("rummy500");
    var PAT_NAMES = { line: uk ? "Line" : "Any line", two: "Two lines", house: "Full house", corners: "Four corners" };
    var patName = function (p) { return PAT_NAMES[p] || E.patternName(p); };
    var toteEl = PARTS.tote(O, { called: D.calls, latest: D.calls.length ? D.calls[D.calls.length - 1] : 0 }); $("bgtTote").appendChild(toteEl);
    var fxBusy = 0, fxChain = Promise.resolve(), claimers = [], say = {}, sayT = {}, plan = {}, cpuDirty = true, seatQ = [], fb = [], rv = null, links = [], pingT = 0, pingId = 0, pushT = 0, saveT = 0, gateDone = null, banT = 0, lastDraw = null;
    var i0; for (i0 = 0; i0 < n; i0++) { seatQ.push(0); fb.push(null); links.push(Arb.newLink()); }
    var remPx = function () { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; };
    function absent(s) { return !!SEATS[s].phone && (!H.isPhone(colorOf(s)) || H.isAway(colorOf(s))); }
    function phoneSeat(s) { return !!SEATS[s].phone && H.isPhone(colorOf(s)); }
    function seatBack(s) { if (s >= 0 && !SEATS[s].phone && H.isPhone(colorOf(s))) { SEATS[s].phone = true; delete plan[s]; } }   // brief 101: a saved person whose phone was not there at Continue comes back: the seat is theirs again, the computer stops playing it

    // ---- drawing ----
    function lastBall() { return D.calls.length ? D.calls[D.calls.length - 1] : 0; }
    function drawCall(animate) {
      var big = $("bgtBig"), b = lastBall(), hello = $("bgtHello");
      big.innerHTML = ""; big.classList.toggle("is-empty", !b); hello.hidden = !!b;
      var ball = PARTS.ball(b || (uk ? 90 : 38), O, {}); big.appendChild(ball);
      if (animate && b && !calm() && ball.animate) { try { ball.animate([{ transform: "translateY(-80%) scale(.45) rotate(-140deg)", opacity: 0 }, { transform: "translateY(6%) scale(1.07) rotate(10deg)", opacity: 1, offset: .55 }, { transform: "translateY(-3%) scale(.98) rotate(-3deg)", offset: .78 }, { transform: "none" }], { duration: sp(760), easing: "ease-out" }); } catch (e) { } }
      var row = $("bgtLast"), prev = D.calls.slice(Math.max(0, D.calls.length - 6), D.calls.length - 1).reverse(), h = "";
      row.innerHTML = ""; prev.forEach(function (x) { var li = document.createElement("div"); li.className = "bgt-li"; li.appendChild(PARTS.ball(x, O, {})); var lt = document.createElement("i"); lt.className = "bgt-lt"; lt.textContent = E.letterOf(x, O) || " "; li.appendChild(lt); row.appendChild(li); });
      $("bgtCount").innerHTML = b ? "Ball " + D.calls.length + " of " + M + "<small>" + (M - D.calls.length) + " left" + (b ? " · " + esc(labelOf(b, O)) : "") + "</small>" : "No ball yet<small>" + M + " balls in the cage</small>";
      PARTS.toteUpdate(toteEl, D.calls, b);
    }
    function drawInfo() {
      var tot = O.rounds;
      $("bgtGame").textContent = tot > 1 ? "Game " + D.round + " of " + tot : "Game " + D.round;
      var pat = D.pat, pn = patName(pat);
      $("bgtPat").innerHTML = ""; $("bgtPat").appendChild(PARTS.pattern(O, pat, { px: Math.round(remPx() * .8) }));
      var pts = uk ? E.pointsOf(O, pat) : 1;
      $("bgtPName").innerHTML = esc(pn) + "<small>" + (uk ? "Prize " + (D.sg + 1) + " of " + D.stages.length + " · " + plural(pts, "point") : (pat === "line" ? "A row, a column or a diagonal" : esc(E.PDESC[pat] || ""))) + "</small>";
      var lad = $("bgtLadder"); lad.innerHTML = "";
      if (uk && D.stages.length > 1) D.stages.forEach(function (st, k) { var li = document.createElement("li"); li.className = "bgt-rung" + (k === D.sg && D.ph === "play" ? " is-now" : k < D.sg || D.ph !== "play" ? " is-done" : ""); li.innerHTML = "<span>" + esc(patName(st)) + "</span><b>" + E.pointsOf(O, st) + "</b>"; lad.appendChild(li); });
      lad.hidden = !(uk && D.stages.length > 1);
      $("bgtPName").classList.toggle("is-lad", !lad.hidden);   // the ladder already says "prize 1 of 3, 1 point": the right column keeps its room for Pause and the speed
      $("bgtRule").textContent = E.describe(O, n) + ".";
      var sp0 = speedOf(cfg.speed); $("bgtSpd").textContent = "Calling speed: " + sp0[1];
      var pb = $("bgtPause"); pb.textContent = T.paused ? "Resume" : "Pause"; $("bgtNow").hidden = !T.paused || D.ph !== "play";
    }
    function drawSeats() {
      var G2 = T.G, host = $("bgtSeats"), h = "", top = rankRows(D, null)[0], locked = seatsLocked(D), many = n > 5;
      host.classList.toggle("is-many", many);   // 6 to 8 seats in one row: narrower boxes, "0 won" (CSS below)
      for (var s = 0; s < n; s++) {
        var p = G2.players[s], isAbs = absent(s), st = "", cls = "bgt-seat";
        if (isAbs) { st = esc(nameOf(s)) + "’s phone is away"; cls += " is-away"; }
        else if (say[s]) st = "“" + esc(say[s]) + "”";
        else if (locked[s]) { st = "Can’t claim for " + (D.pen[s] >= ROUNDPEN ? "this game" : plural(D.pen[s] - D.calls.length, "more call")); cls += " is-lock"; }
        else if (D.cw.indexOf(s) >= 0) { st = "Shouted BINGO!"; cls += " is-claim"; }
        else if (!SEATS[s].phone) st = SKILLNAME[p.skill || "medium"] + " computer";
        if (D.cw.indexOf(s) >= 0 && !isAbs) cls += " is-claim";
        var lead = top && top.pts > 0 && D.pts[s] === top.pts && D.round >= 1 && (uk || O.rounds > 1);
        h += '<li class="' + cls + (lead ? " is-lead" : "") + '" style="' + H.seatStyle(hexOf(s)) + '" data-s="' + s + '"><div class="bgt-sh"><span class="bg-token" aria-hidden="true">' + esc(nameOf(s).charAt(0).toUpperCase()) + '</span><span class="bgt-sn">' + esc(nameOf(s)) + '</span></div>' +
          '<p class="bgt-sl">' + plural(O.per, NOUN) + (O.auto === "on" && SEATS[s].phone ? " · auto-daub" : "") + (many ? '</p><p class="bgt-sl">' : " · ") + (uk ? "<b>" + D.pts[s] + "</b> " + (D.pts[s] === 1 ? "point" : "points") : "<b>" + D.wins[s] + "</b> " + (many ? "won" : D.wins[s] === 1 ? "game won" : "games won")) + '</p><p class="bgt-ss">' + st + "</p></li>";
      }
      host.innerHTML = h;
    }
    function drawAll(anim) { drawCall(!!anim); drawInfo(); drawSeats(); }
    function sayLine(s, text) { if (!text) return; say[s] = text; drawSeats(); clearTimeout(sayT[s]); sayT[s] = setTimeout(function () { delete say[s]; if (H.live()) drawSeats(); }, 4200); }

    // ---- banners and the result sheet (they hold the caller; the claim window does not wait for them) ----
    function setBan(kind, title, sub) { var b = $("bgtBan"); if (!b) return; b.className = "bgt-banner" + (kind ? " " + kind : ""); $("bgtBT").textContent = title; $("bgtBS").textContent = sub || ""; $("bgtBS").hidden = !sub; void b.offsetWidth; b.classList.add("is-on"); stats.banners.push(title); if (stats.banners.length > 30) stats.banners.shift(); }
    function hideBan() { var b = $("bgtBan"); if (b) b.classList.remove("is-on", "is-shake"); }
    function fx(job) { var ep = epoch; fxBusy++; fxChain = fxChain.then(function () { return ep === epoch ? job() : null; }).catch(function (e) { stats.errors++; try { console.warn(e); } catch (x) { } }).then(function () { fxBusy--; }); return fxChain; }
    function bannerJob(kind, title, sub, ms) { return function () { setBan(kind, title, sub); var b = $("bgtBan"); if (kind === "is-bad" && !calm()) { b.classList.add("is-shake"); } return wait(ms).then(hideBan); }; }
    function showClaim() {
      var nm = claimers.map(function (s) { return nameOf(s); });
      setBan("", nm.length > 1 ? joinNames(nm) + " shout BINGO!" : nm[0] + " shouts BINGO!", "Checking the card…");
    }
    function revCardsHTML(wins, calls) {
      var rem = remPx(), one = wins.length === 1, cw = Math.round(rem * (uk ? (one ? 3.0 : 2.6) : (one ? 4.2 : 3.0))), ch = uk ? Math.round(cw * 1.2) : cw;
      return wins.map(function (w, k) { return '<div class="bgt-rc" data-k="' + k + '"></div>'; }).join("") + "";
    }
    function revealJob(spec) {
      return function () {
        return new Promise(function (done) {
          var rev = $("bgtRev"), rem = remPx(), one = spec.wins.length <= 1, cwp = Math.round(rem * (uk ? (one ? 3.6 : 2.8) : (one ? 5.0 : 3.3))), chp = uk ? Math.round(cwp * 1.25) : cwp;
          rev.innerHTML = '<div class="bgt-rcards" id="bgtRC"></div><div class="bgt-rt"><h2 id="bgtRT"></h2><p id="bgtRS"></p><ol class="bgt-rl" id="bgtRL"></ol><div class="bgt-rd" id="bgtRD"></div></div>';
          hideBan();
          var rc = $("bgtRC"); if (!uk && spec.wins.length > 1) rc.className += " is-row"; spec.wins.slice(0, 2).forEach(function (w) {
            var flags = PARTS.callFlags(O, spec.calls), dbs = w.nums.map(function (x) { return x > 0 && flags[x] ? 1 : 0; });
            var c = PARTS.card(O, { numbers: w.nums, daubs: dbs, hl: PARTS.winCells(O, w.pat, w.nums, flags), cw: cwp, ch: chp, dot: H.hex(colorOf(w.s)), label: nameOf(w.s) + "’s winning " + NOUN });
            var box = document.createElement("div"); box.className = "bgt-rbox"; box.appendChild(c); var wh = document.createElement("p"); wh.className = "bgt-rwho"; wh.textContent = nameOf(w.s) + "’s " + NOUN; box.appendChild(wh); rc.appendChild(box);
          });
          if (!spec.wins.length) rc.hidden = true;
          $("bgtRT").textContent = spec.title; $("bgtRS").textContent = spec.sub || "";
          var rows2 = spec.places ? spec.places.map(function (pl) { return { s: pl.s, place: pl.place, pts: pl.score, wins: spec.D.wins[pl.s], win: false }; }) : rankRows(spec.D, null).map(function (r) { return { s: r.s, place: r.place, pts: r.pts, wins: r.wins }; });
          rows2.forEach(function (r, k) { r.shown = (k > 0 && rows2[k - 1].pts === r.pts && rows2[k - 1].wins === r.wins) ? rows2[k - 1].shown : k + 1; });
          var winners = spec.wins.map(function (w) { return w.s; });
          $("bgtRL").innerHTML = rows2.map(function (r) { return '<li class="bgt-rr' + (winners.indexOf(r.s) >= 0 && !spec.final ? " is-win" : spec.final && spec.top && spec.top.indexOf(r.s) >= 0 ? " is-win" : "") + '" style="' + H.seatStyle(hexOf(r.s)) + '"><i>' + r.shown + '</i><span class="bg-token" aria-hidden="true">' + esc(nameOf(r.s).charAt(0).toUpperCase()) + '</span><span class="bgt-rn">' + esc(nameOf(r.s)) + "</span><i>" + (uk ? plural(r.pts, "point") : plural(r.wins, "game") + " won") + "</i></li>"; }).join("");
          rev.classList.add("is-on");
          var fin = function () { gateDone = null; rev.classList.remove("is-on"); rev.innerHTML = ""; done(); };
          if (spec.gate) {
            var rd = $("bgtRD"); rd.innerHTML = '<button type="button" class="bg-btn bg-btn--accent bg-btn--lg" id="bgtNext">Next game</button><span>Press OK, or tap Next game on a phone.</span>';
            var btn = $("bgtNext"); btn.onclick = function () { doDeal(); }; gateDone = fin;
            var idle = 0, gt = setInterval(function () { if (!H.live() || gateDone !== fin) { clearInterval(gt); return; } idle = SEATS.some(function (x) { return H.isHuman(x.color); }) ? 0 : idle + 500; if (idle >= 9000 * spd()) { clearInterval(gt); doDeal(); } }, 500);   // brief 124: nobody on a phone (the computers are being watched): the next game starts by itself
            var B = H.BG(); setTimeout(function () { try { if (B && B.focus && B.focus.enabled && B.focus.set) B.focus.set(btn); else btn.focus(); } catch (e) { } }, 60);
          } else wait(spec.ms || 6000).then(fin);
        });
      };
    }
    function doDeal() { if (finished) return; var res = T.deal(clock(), -1); if (res) { stats.deals++; handle(res); } }

    // ---- one engine move -> steps -> the display (D is advanced by the events) ----
    function applySteps(steps, ev, kind) {
      var wins = [], stg = null, rnd = null, ov = null, calls0 = D.calls.slice();
      steps.forEach(function (st) {
        P.applyStep(D, st);
        switch (st.k) {
          case "deal": epoch++; claimers = []; rv = null; hideBan(); if (gateDone) gateDone(); $("bgtRev").classList.remove("is-on"); drawAll(false); H.sfx("deal"); break;
          case "call": stats.calls++; drawCall(true); drawInfo(); H.sfx("tick"); break;
          case "claim": claimers.push(st.s); stats.claims++; showClaim(); drawSeats(); H.sfx("bell"); break;
          case "false": stats.falses++; claimers = []; fx(bannerJob("is-bad", "Not a Bingo!", nameOf(st.s) + " called too soon. " + (st.pen < 0 ? "No more claims this game." : st.pen === 0 ? "The game goes on." : "No claims for " + plural(st.pen, "call") + "."), 2600)); drawSeats(); H.sfx("bump"); break;
          case "late": fx(bannerJob("is-bad", "Too late, " + nameOf(st.s), "In this game the last number called has to finish the pattern.", 2600)); H.sfx("bump"); break;
          case "win": wins.push({ s: st.s, card: st.card, nums: st.nums, pat: st.pat, pts: st.pts, stage: st.stage }); stats.wins++; break;
          case "stage": stg = st; break;
          case "round": rnd = st; break;
          case "over": ov = st; break;
        }
      });
      if (wins.length) {
        rv = wins.map(function (w) { return { s: w.s, card: w.card, nums: w.nums, pat: w.pat, stage: w.stage, pts: w.pts }; });
        claimers = []; var names = wins.map(function (w) { return nameOf(w.s); });
        var Dc = P.copyModel(D), pname = patName(wins[0].pat), many = wins.length > 1;
        var title = joinNames(names) + (many ? " win " : " wins ") + pname + "!", sub = uk ? plural(wins[0].pts, "point") + " each" : (O.rounds > 1 ? "A point for the series" : "");
        H.sfx("win"); hideBan();
        if (ov) {
          var top = ov.winners.slice(); var fin = ov.winners.length ? joinNames(top.map(nameOf)) + (top.length > 1 ? " win the series!" : " wins the series!") : "All the numbers were called";
          fx(revealJob({ wins: wins, calls: calls0.concat([]), D: Dc, title: title, sub: "Game " + rnd.round + " of " + O.rounds + " is over. " + (O.rounds > 1 ? fin : ""), places: ov.places, final: true, top: top, ms: 7000 })).then(function () { finishGame(); });
        } else if (rnd) fx(revealJob({ wins: wins, calls: D.calls.slice(), D: Dc, title: title, sub: "Game " + rnd.round + " of " + O.rounds + " is over.", gate: true }));
        else fx(revealJob({ wins: wins, calls: D.calls.slice(), D: Dc, title: title, sub: sub + (stg && stg.next ? " · next prize: " + patName(stg.next) : ""), ms: 5200 }));
      } else if (rnd || ov) {
        var Dc2 = P.copyModel(D);
        if (ov) fx(revealJob({ wins: [], calls: D.calls.slice(), D: Dc2, title: "No winner", sub: "All " + M + " numbers were called and nobody claimed.", places: ov.places, final: true, top: [], ms: 6000 })).then(function () { finishGame(); });
        else fx(revealJob({ wins: [], calls: D.calls.slice(), D: Dc2, title: "No winner this game", sub: "All " + M + " numbers were called and nobody claimed.", gate: true }));
      }
      if (stg || rnd || ov) { claimers = []; drawAll(false); }
    }
    function compare() {
      try {
        var d = diffModel(D, tvView(E.snapshot(T.G, -1)));
        if (d.length) { stats.mismatch++; if (stats.mismatchLog.length < 8) stats.mismatchLog.push(d.slice(0, 4)); }
      } catch (e) { stats.errors++; }
    }
    function handle(res, defer) {
      if (!res || finished) return;
      try {
        var ev = res.ev || [];
        if (res.kind === "claim" && !res.pending && res.s >= 0) {
          if (res.forgiven) stats.forgiven++;
          if (res.why === "toolate") { stats.toolate++; fx(bannerJob("is-quiet", nameOf(res.s) + " was a moment too late", "", 1500)); }
          if (phoneSeat(res.s) && res.q != null) { seatQ[res.s] = Math.max(seatQ[res.s], res.q); fb[res.s] = { q: res.q, ok: !!res.ok, why: res.why || "", text: claimWords({ why: res.ok ? "" : res.why }, T.G, res.s, res.card || 0), at: ev.length ? T.G.calls.length : T.G.calls.length }; pushSeat(res.s); }
        } else if (res.kind === "daub" && !res.ok && phoneSeat(res.s)) { stats.rejected++; pushSeat(res.s); }
        if (res.kind === "close" && !res.ok) { stats.errors++; }
        var steps = stepsFor(ev);
        if (steps.length) { applySteps(steps, ev, res.kind); if (!defer) compare(); }
        if (hasBrain && ev.length && !res.pending) { var line = Brain.react(T.G, ev); if (line && line.text) sayLine(line.s, line.text); }
        if (ev.length) { cpuDirty = true; pushSoon(res.kind === "call" ? 20 : 40); saveSoon(); }
        if (stats.events.length < 400) stats.events.push(res.kind + (res.ok ? "" : "!") + ":" + (res.s == null ? "" : res.s));
      } catch (e) { stats.errors++; try { console.warn(e); } catch (x) { } }
    }

    // ---- the phones: a view per seat (E.snapshot(G, seat) through viewFor: the whitelist), pushed after every change ----
    function viewOf(s) {
      var v = viewFor(E.snapshot(T.G, s)); v.rv = rv; v.fb = fb[s]; v.a = seatQ[s]; v.sp = speedOf(cfg.speed)[0]; v.pz = !!T.paused;
      return v;
    }
    function audit(s, v) {
      if (!g.__bingoAudit) return;
      var G2 = T.G; g.__bingoAudit.push({ seat: s, json: JSON.stringify(v), rs: G2.rs, bag: G2.bag.slice(), calls: G2.calls.length, cards: G2.cards.map(function (a) { return a.map(function (c) { return c.slice(); }); }), ph: G2.ph, round: G2.round });
    }
    function pushSeat(s) { if (!phoneSeat(s) || finished) return; var v = viewOf(s); stats.pushes++; audit(s, v); H.push(colorOf(s), v); }
    function pushAll() { for (var s = 0; s < n; s++) if (phoneSeat(s)) pushSeat(s); }
    function pushSoon(ms) { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live() && !finished) pushAll(); }, ms == null ? 40 : ms); }
    function saveNow() { if (!SAVE || finished || T.G.over || !H.live()) return; try { if (E.check(T.G).length) { if (T.G.cw) saveSoon(); return; } } catch (e) { }   /* never overwrite a save that Continue would refuse: a delayed claim forgiven under "last number must finish" sits in the open window and E.check calls it late; the window closes within a second and the next save is clean */
      kept = SAVE.pack(T.G); stats.saves++; H.turnDone(); }
    function saveSoon() { if (saveT) return; saveT = setTimeout(function () { saveT = 0; saveNow(); }, 500); }
    function pingAll(t) { for (var s = 0; s < n; s++) if (phoneSeat(s)) { var id = ++pingId; links[s].last = { id: id, at: t }; stats.pings++; H.push(colorOf(s), { v: 1, ping: { id: id, at: t } }); } }

    // ---- what the phones say: {a:"d",k,i,n,q} daub | {a:"c",k,n,g,r,q,pt} claim | {a:"n"} next game | {a:"p",id,pt} pong | {a:"hi"} (a phone that wants its view) ----
    H.onView(function (c, d) {
      var s = ixOf(c); if (s < 0 || !d || typeof d !== "object" || finished) return;
      var t = clock();
      switch (d.a) {
        case "d": if (!isFinite(+d.k) || !isFinite(+d.i)) return; stats.phoneMoves++; seatQ[s] = Math.max(seatQ[s], +d.q || 0); { var r = T.daub(t, s, { k: +d.k, i: +d.i, n: +d.n }); handle(r); } break;
        case "c": if (!isFinite(+d.k)) return; stats.phoneMoves++; { var ct = Arb.toTv(links[s], d.pt); var r2 = T.claim(t, s, { k: +d.k, n: d.n, g: d.g, r: d.r, q: +d.q || 0 }, ct); if (r2.pending) { seatQ[s] = Math.max(seatQ[s], +d.q || 0); } else handle(r2); } break;
        case "n": if (T.G.ph === "between") doDeal(); break;
        case "p": { var L = links[s].last; if (L && L.id === d.id) { stats.pongs++; Arb.addSample(links[s], L.at, +d.pt, t); } } break;
        case "hi": pushSeat(s); break;
      }
    });
    H.onReconnect(function () { stats.reconnects++; syncPlayers(); drawSeats(); pushAll(); });
    H.onLeave(function (c) { stats.leaves++; syncPlayers(); drawSeats(); });
    H.onTakeOver(function (c) { stats.takeovers++; seatBack(ixOf(c)); syncPlayers(); drawSeats(); var s = ixOf(c); if (s >= 0) pushSeat(s); });
    H.onRejoin(function (c) { stats.takeovers++; seatBack(ixOf(c)); syncPlayers(); drawSeats(); var s = ixOf(c); if (s >= 0) pushSeat(s); });
    H.standings(function () {
      var rows3 = rankRows(D, null);
      return rows3.map(function (r) { return { name: nameOf(r.s), color: hexOf(r.s), k: r.s, win: D.winners.indexOf(r.s) >= 0, s: [r.pts, r.wins], v: uk ? plural(r.pts, "point") : plural(r.wins, "game") + " won", at: r.stamp }; });
    });

    // ---- buttons ----
    $("bgtPause").onclick = function () { T.paused = !T.paused; drawInfo(); pushSoon(); };
    $("bgtNow").onclick = function () { var r = T.callNow(clock()); if (r) handle(r); };
    $("bgtSpd").onclick = function () { var k = 0; SPEEDS.forEach(function (x, j) { if (x[0] === cfg.speed) k = j; }); cfg.speed = SPEEDS[(k + 1) % SPEEDS.length][0]; drawInfo(); pushSoon(); };

    // ---- the caller's clock and the computers ----
    function cpuMove(s, m) {
      if (T.G.over || T.G.ph !== "play") return;
      var t = clock(), res; stats.cpuMoves++;
      if (m.t === "daub") res = T.daub(t, s, { k: m.card, i: m.cell, n: T.G.calls.length });
      else if (m.t === "claim") res = T.claim(t, s, { k: m.card, n: T.G.calls.length, g: T.G.sg, r: T.G.round, q: 0 }, null);
      handle(res);
    }
    function loop() {
      if (!H.live() || finished) return;
      var t = clock();
      T.c.callMs = Math.max(200, callBase() * spd()); T.c.closeMs = Math.max(250, Math.round(1000 * spd())); T.c.arbMs = Math.max(60, Math.round(300 * spd()));
      if (fxBusy > 0 && !T.G.cw) T.hold(t, 220);
      if (hasBrain && cpuSeats.length) {
        P.cpuDue(plan, t).forEach(function (x) { if (x.rd === T.G.round && !SEATS[x.s].phone) cpuMove(x.s, x.m); else cpuDirty = true; });
        if (cpuDirty && T.G.ph === "play" && !finished) { cpuDirty = false; P.cpuPoll(Brain, T.G, cpuSeats.filter(function (s) { return !SEATS[s].phone; }), plan, t, spd()); }
      }
      var rs = T.tick(t); rs.forEach(function (r) { handle(r, true); }); if (rs.length) compare();      // the engine has done every result of this tick: the model is compared once, after them all
      if (t - pingT > 4000 && !finished) { pingT = t; pingAll(t); }
    }
    var loopT = setInterval(loop, 50);

    // ---- the end of the game ----
    function finishGame() {
      if (finished) return; finished = true; stats.finished = true; hideBan();
      try { if (hasBrain && Brain.finish) Brain.finish(T.G); } catch (e) { }
      clearInterval(loopT);
      pushAll();
      var G2 = T.G, nm2 = G2.winners.length ? joinNames(G2.winners.map(nameOf)) : "Nobody";
      var bar = document.querySelector(".bgt"); if (bar) bar.classList.add("is-over");
      var balls = 0, seenR = {}; G2.hist.forEach(function (h) { seenR[h.round] = Math.max(seenR[h.round] || 0, h.at | 0); }); seenR[G2.round] = G2.calls.length; Object.keys(seenR).forEach(function (r) { balls += seenR[r]; });   // brief 104: every ball of every game
      H.over(nm2, [[G2.round === 1 ? "game" : "games", G2.round], [balls === 1 ? "ball called" : "balls called", balls]]);
    }
    if (window.BingoPhoto && window.BingoPhoto.on()) window.BingoPhoto.page("tv");
    H.onEnd(function () { if (window.BGPhoto) window.BGPhoto.page(null); clearInterval(loopT); clearTimeout(pushT); clearTimeout(saveT); Object.keys(sayT).forEach(function (k) { clearTimeout(sayT[k]); }); if (lobbyObs) { lobbyObs.disconnect(); lobbyObs = null; } });

    // ---- test hooks (documented in README 20; players never use them) ----
    stats.state = function () { return { busy: fxBusy > 0, paused: T.paused, ph: T.G.ph, calls: T.G.calls.length, cw: !!T.G.cw, round: T.G.round, sg: T.G.sg, over: T.G.over, nextIn: T.nextCallAt - clock(), gate: !!gateDone, claimers: claimers.slice(), planned: Object.keys(plan).length, rev: $("bgtRev") ? $("bgtRev").classList.contains("is-on") : false }; };
    stats.pub = function () { return tvView(E.snapshot(T.G, -1)); };
    stats.phoneSt = function (c) { var s = typeof c === "number" ? c : ixOf(c); return s >= 0 ? viewOf(s) : null; };
    stats.D = function () { return D; };
    stats.table = T;
    stats.names = function () { return SEATS.map(function (x, s) { return nameOf(s); }); };
    stats.rig = function (r) { try { E._rig(T.G, r); D = modelOf(E.snapshot(T.G, -1)); plan = {}; cpuDirty = true; claimers = []; drawAll(false); pushAll(); return true; } catch (e) { stats.rigError = String(e && e.message || e); return false; } };
    stats.speed = function (id) { cfg.speed = id; drawInfo(); };
    stats.doDeal = doDeal;
    stats.say = function (s, t) { sayLine(s, t); };

    drawAll(false); syncPlayers();
    if (resumed) {   // brief 101: everyone gets a moment to find their cards; a game saved between two games shows the scores and the Next game button again
      T.hold(clock(), Math.round(6000 * spd()));
      if (T.G.ph === "between") fx(revealJob({ wins: [], calls: D.calls.slice(), D: P.copyModel(D), title: "The saved game continues", sub: "Game " + D.round + " of " + O.rounds + " is over.", gate: true }));
      else fx(bannerJob("is-quiet", "The saved game continues", D.calls.length ? "Ball " + D.calls.length + " was the last one called. The next one comes in a moment" : "Eyes down", 3200));
    }
    pushAll(); saveSoon();
  }

  PG.define(ID, { defaults: defaults, restore: function (s) { return clean(s); }, versionName: versionName, lobby: lobby, start: start, noWait: true, expertSeats: true, saveKit: SAVE });   // saveKit (brief 101): the pure save pieces (the node tests use them; the host ignores this)
})(typeof window !== "undefined" ? window : globalThis);
