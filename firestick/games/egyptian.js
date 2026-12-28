/* EGYPTIAN WAR (Egyptian Ratscrew) in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../egyptian/engine.js: pure, plain-JSON state), the computers are its brain (../egyptian/brain.js) and
   the cards are its art (../egyptian/cards.js). This file drives them on the TV for 2 to 8 seats:
   - PART 1, SLAP FAIRNESS (window.EgyptianParty, pure, no DOM; node tests in BG_audit/games/egyptian/party/arb.test.js). Players watch the TV and
     tap Slap on their phone; the taps reach the TV through public relays with different, jittery delays. The TV (a) measures every phone's
     round trip (ping / pong through the relay layer, refreshed every 4 s and after a slap) and its clock offset (NTP style: the sample with the
     smallest round trip of the last 9), (b) turns every slap into a reaction time on the card's own clock: the phone stamps the tap with its
     own clock (pt), the TV maps it to the TV clock (pt - theta); with no usable offset it falls back to arrival - RTT/2. The reaction is
     tap - T0 (T0 = the moment the top card was fully on screen); a tap made before that is "stale" (it was for the card before): free, never a
     burn. (c) The slaps that arrive within ARB_WINDOW_MS of the first are judged together: ONE {t:"slaps", v:[{s, ms}...]}, so the engine picks
     the earliest corrected slap (exact ties: clockwise from the card's player). A computer's slap time comes from Brain.react and is on the same
     scale. (d) The next card waits for the open window and for the slowest phone's uplink, so a tap made in time is never judged on the next card.
   - PART 2, THE GAME: lobby (every Version, every House row of the engine with a one-line description), who goes first and the deal, the table
     (a ring of seat plates, the pile fanned with only the live cards face up and the burned cards face down, banners for every table event), the
     standings rail (places 1..N), phones (a huge Slap, Play on your turn, an Auto switch), computers (the brain, paced and visible). */
(function (g) {
  "use strict";
  /* ================= PART 1: the slap arbitration (pure) ================= */
  var WINDOW_MS = 250;      // ARB_WINDOW_MS: slaps arriving within this long of the first are judged together. Why 250: a tap made EARLIER than the first
                            // arrival can only arrive up to (slowest one-way delay - fastest one-way delay) later; relay paths measured 20-150 ms one way,
                            // so a spread of 130 ms plus jitter (2 x 40 ms) plus a margin of 40 ms = 250 ms. Fair for a spread up to 250 ms (RTT gap 500 ms).
  var EARLY_MS = 60;        // a tap this long before the card was on screen still counts as 0 ms (clock-offset error); earlier = stale (free)
  var DEFAULT_RTT = 160;    // ms, until a phone has answered a ping
  var KEEP = 9;             // ping samples kept per phone
  var SYNC_AGE_MS = 45000;  // a clock offset older than this is not trusted
  var MAX_STAMP_DELAY = 6000;   // a stamped tap that took longer than this to arrive is not trusted (the stamp is dropped, the arrival is used)
  var MAX_UPLINK = 500;     // cap on the uplink used for the next-card hold
  function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function mod(a, n) { return ((a % n) + n) % n; }
  /* a phone's link: {sid, samples: [{rtt, theta, at}]} (sid = that page load: a reloaded phone has a new clock, so its old samples go) */
  function newLink() { return { sid: null, samples: [] }; }
  function addSample(link, smp) {
    if (smp.sid !== link.sid) { link.sid = smp.sid; link.samples = []; }
    link.samples.push({ rtt: smp.rtt, theta: smp.theta, at: smp.at });
    if (link.samples.length > KEEP) link.samples.shift();
    return link;
  }
  function rttOf(link) { return link && link.samples.length ? median(link.samples.map(function (x) { return x.rtt; })) : DEFAULT_RTT; }
  /* the clock offset (phone clock - TV clock) of the sample with the smallest round trip (the one least bent by a slow or lopsided path) */
  function thetaOf(link, sid, now) {
    if (!link || link.sid == null || link.sid !== sid) return null;
    var best = null;
    link.samples.forEach(function (x) { if (x.theta == null || now - x.at > SYNC_AGE_MS) return; if (!best || x.rtt < best.rtt) best = x; });
    return best ? best.theta : null;
  }
  function uplinkOf(link) { return Math.min(MAX_UPLINK, rttOf(link) / 2); }
  /* where a tap happened on the TV clock. rec: {s, at (TV arrival), pt (phone stamp), theta (offset or null), rtt} or a computer's {s, ms} */
  function tapOf(rec, v0) {
    if (rec.ms != null) return { tap: v0 + rec.ms, how: "cpu" };
    var rtt = rec.rtt == null ? DEFAULT_RTT : rec.rtt, tap = rec.at - rtt / 2, how = "arrival";
    if (rec.pt != null && rec.theta != null && isFinite(rec.pt) && isFinite(rec.theta)) {
      var st = rec.pt - rec.theta, delay = rec.at - st;
      if (delay >= -EARLY_MS && delay <= MAX_STAMP_DELAY) { tap = Math.min(st, rec.at); how = "stamp"; }
    }
    return { tap: tap, how: how };
  }
  /* one window's records -> {valid: [{s, ms, tap, how}] earliest first, stale: [...]}. v0 = the TV time the top card was fully on screen.
     One record per seat (the earliest tap). A tap before v0 - EARLY_MS was for the card before: stale (free). */
  function judge(recs, v0) {
    var best = {};
    recs.forEach(function (r) {
      var t = tapOf(r, v0), x = { s: r.s, tap: t.tap, how: t.how, ms: Math.round(t.tap - v0), at: r.at };
      if (!best[r.s] || x.tap < best[r.s].tap) best[r.s] = x;
    });
    var valid = [], stale = [];
    Object.keys(best).forEach(function (k) { var x = best[k]; if (x.tap < v0 - EARLY_MS) stale.push(x); else { x.ms = Math.max(0, x.ms); valid.push(x); } });
    valid.sort(function (a, b) { return a.ms - b.ms || a.s - b.s; });
    return { valid: valid, stale: stale };
  }
  /* the engine's own order of a window (earliest ms; an exact tie: the first player clockwise after the top card's player `by`) */
  function order(list, by, n) {
    return list.slice().sort(function (a, b) { if (a.ms !== b.ms) return a.ms - b.ms; return by < 0 ? a.s - b.s : mod(a.s - by - 1, n) - mod(b.s - by - 1, n); });
  }
  /* the same grouping offline: records sorted by arrival; a window opens at the first arrival and takes everything within windowMs of it */
  function groups(recs, windowMs) {
    var W = windowMs == null ? WINDOW_MS : windowMs, a = recs.slice().sort(function (x, y) { return x.at - y.at; }), out = [], cur = null;
    a.forEach(function (r) { if (cur && r.at - cur.start <= W) cur.recs.push(r); else { cur = { start: r.at, flushAt: r.at + W, recs: [r] }; out.push(cur); } });
    return out;
  }
  /* the live window: add(rec) opens it at the first record and flushes W later (one record per seat per window). setT / clearT are injectable for tests. */
  function collector(o) {
    o = o || {};
    var W = o.windowMs == null ? WINDOW_MS : o.windowMs, setT = o.setT || setTimeout, clearT = o.clearT || clearTimeout, list = [], t = 0;
    function fire() { t = 0; var l = list; list = []; if (l.length && o.onFlush) o.onFlush(l); }
    return {
      add: function (rec) { for (var i = 0; i < list.length; i++) if (list[i].s === rec.s) return false; list.push(rec); if (!t) t = setT(fire, W); return true; },
      requeue: function (l, ms) { list = l.concat(list); if (t) clearT(t); t = setT(fire, ms == null ? 40 : ms); },
      pending: function () { return list.length > 0; },
      has: function (s) { return list.some(function (x) { return x.s === s; }); },
      flushNow: function () { if (t) { clearT(t); t = 0; } var l = list; list = []; return l; },
      clear: function () { if (t) clearT(t); t = 0; list = []; }
    };
  }
  var ARB = { WINDOW_MS: WINDOW_MS, EARLY_MS: EARLY_MS, DEFAULT_RTT: DEFAULT_RTT, KEEP: KEEP, SYNC_AGE_MS: SYNC_AGE_MS, MAX_UPLINK: MAX_UPLINK,
    median: median, newLink: newLink, addSample: addSample, rttOf: rttOf, thetaOf: thetaOf, uplinkOf: uplinkOf, tapOf: tapOf, judge: judge, order: order, groups: groups, collector: collector };
  g.EgyptianParty = ARB;
  if (typeof module !== "undefined" && module.exports) module.exports = ARB;
})(typeof window !== "undefined" ? window : globalThis);

(function () {
  "use strict";
  if (typeof window === "undefined") return;
  var P = window.PartyGames, EGg = window.Egyptian, E = EGg && EGg.Engine, C = EGg && EGg.Cards, ARB = window.EgyptianParty;
  if (!P || !E || !C || !ARB) return;
  var ID = "egyptian";
  var CARD_MS = 900, COLLECT_MS = 900, MIN_GAP_MS = 700;   // ms at Medium speed: between cards; the window to slap a won challenge's pile; the least a card stays alone (the phones need it)
  function BG() { return window.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function listNames(a) { return a.length <= 2 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  var RW = { 11: "Jack", 12: "Queen", 13: "King", 14: "Ace", 15: "Joker" };
  function faceWord(id) { return RW[E.rank(id)] || String(E.rank(id)); }
  function nPhrase(n) { return n + (n === 1 ? " card" : " cards"); }

  /* ---------- the game's look: icons, stage motifs and music (the same as egyptian/game.js registers on its own page) ---------- */
  var GLYPHS = {
    hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V12M17 10.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2.5 6-6 6h-1.5c-2.2 0-3.6-.9-4.9-2.5L4 14.5a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
    pyramid: '<path d="M12 3.5L21 19.5H3z"/><path d="M12 3.5v16M7.5 11.5h9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "hand"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["hand", "pyramid", "sun", "cards"] });
    } catch (e) { }
  })();
  if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle(ID))) {
    try {
      Sound.addStyle(ID, { scales: ["minor", "dorian", "minor", "mixo"], bpm: [104, 132], swing: 0.08, sev: false, leadVol: 0.08, waves: ["triangle", "square", "triangle"], bassKind: "walk",
        progs: [[0, 5, 6, 4], [0, 3, 4, 0], [0, 6, 5, 4], [0, 4, 5, 3], [0, 2, 6, 4], [0, 5, 3, 4], [0, 6, 3, 4], [0, 3, 6, 4]],
        bridge: [[5, 6, 4, 4], [3, 4, 0, 0], [2, 3, 4, 4], [6, 5, 4, 0]],
        rhythms: [[1, 0, 1, 1, 1, 0, 1, 1], [1, 1, 0, 1, 1, 0, 1, 0], [1, 0, 0, 1, 1, 0, 1, 1], [1, 0, 1, 0, 1, 1, 0, 1]],
        chordSteps: [0, 2, 4],
        drums: [{ kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.07, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.035 }, { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 0, 0], sv: 0.07, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.03 }, { kick: [1, 0, 1, 0, 1, 0, 0, 1], snare: [0, 1, 0, 0, 0, 1, 0, 1], sv: 0.06, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.035 }],
        titles: ["Slap the Sphinx", "Double Trouble on the Nile", "Sandwich of Pharaohs", "Burn One, Lose One", "The Queen's Two Chances", "Hands Like Scarabs", "Tomb Raider Tempo", "Sand in the Deck", "Under the Pyramid Moon", "Fast Hands, Slow Camel"] },
        { wave: "triangle", reg: -1 });
    } catch (e) { }
  }

  /* ---------- the CSS (scoped by html[data-pgame="egyptian"]) ---------- */
  var Q = 'html[data-pgame="egyptian"] ';
  var CSS = [
    'html[data-pgame="egyptian"], html[data-game="egyptian"] { --accent: #c0e8ff; --accent-bright: #e2f4ff; --accent-deep: #0f2433; --accent-ink: #0b1620; --accent-text: #c0e8ff; --accent-paper: #2c5578; --accent-glow: rgba(192, 232, 255, .28); --felt: #0c2c40; --felt-deep: #04121c; --felt-lite: #1b5572; --eg-num: #d6ff3c; --eg-num-glow: rgba(214, 255, 60, .38); }',
    Q + ".egt{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".egt.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".egt-table{position:relative;min-width:0;min-height:0;border-radius:1.25rem;overflow:hidden;user-select:none;background:radial-gradient(120% 90% at 50% 45%,#1b5572 0%,#0c2c40 55%,#04121c 100%);box-shadow:inset 0 0 0 2px rgba(231,202,144,.45),inset 0 0 3rem rgba(0,0,0,.55),0 .75rem 2rem rgba(0,0,0,.5)}",
    Q + ".egt-table::before{content:'';position:absolute;inset:.6rem;border-radius:.9rem;box-shadow:inset 0 0 0 1px rgba(231,202,144,.22);pointer-events:none}",
    Q + ".egt-cards{position:absolute;inset:0;pointer-events:none;z-index:3}",
    Q + ".egt-seat{position:absolute;z-index:2;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:.5rem;padding:.3rem .55rem .3rem .35rem;border-radius:var(--r-md);background:rgba(5,12,24,.72);box-shadow:inset 0 0 0 1px rgba(231,202,144,.2),inset 0 3px 0 var(--seat)}",
    Q + ".egt-seat.is-turn{background:linear-gradient(180deg,var(--seat-tint),rgba(5,12,24,.86) 130%);box-shadow:inset 0 0 0 2px var(--seat-ring),inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(192,232,255,.22)}",
    Q + ".egt-seat.is-answer{box-shadow:inset 0 0 0 2px #e8775a,inset 0 3px 0 var(--seat),0 0 1.2rem .1rem rgba(232,119,90,.3)}",
    Q + ".egt-seat.is-owner{box-shadow:inset 0 0 0 1.5px var(--gold-200),inset 0 3px 0 var(--seat)}",
    Q + ".egt-seat.is-win{box-shadow:inset 0 0 0 2px var(--gold-200),inset 0 3px 0 var(--seat),0 0 1.4rem .2rem rgba(231,202,144,.4)}",
    Q + ".egt-seat.is-bad{box-shadow:inset 0 0 0 2px #ff6a5a,inset 0 3px 0 var(--seat)}",
    Q + ".egt-seat.is-out{opacity:.55}",
    Q + ".egt-stk{position:relative;display:block;flex:none;width:var(--sw);height:calc(var(--sw) * 1.42)}",
    Q + ".egt-stk::before{content:'';position:absolute;inset:0;transform:translate(.2rem,.16rem);border-radius:calc(var(--sw) * .115);background:#0a1f38;box-shadow:inset 0 0 0 1px rgba(231,202,144,.55)}",
    Q + ".egt-stk > .ef{--cw:var(--sw);position:absolute;left:0;top:0}",
    Q + ".egt-n{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:1.5rem;padding:.05rem .35rem;border-radius:var(--r-pill);text-align:center;background:rgba(4,10,20,.86);box-shadow:0 0 0 1px rgba(231,202,144,.35);font:400 var(--fs-xl)/1.1 var(--font-display);font-variant-numeric:tabular-nums;color:var(--eg-num);text-shadow:0 0 .3em var(--eg-num-glow),0 1px 1px rgba(0,0,0,.9)}",
    Q + ".egt-n{min-width:2rem;padding:.08rem .45rem;box-shadow:0 0 0 2px rgba(231,202,144,.85);font:var(--fw-ui-strong) 1.9rem/1.1 var(--font-ui);font-variant-numeric:lining-nums tabular-nums}",   // the cards in a stack: plain bold figures, bigger, a firm ring (the CEO, 2026-12-27: "They should be bigger")
    Q + ".egt-who{display:grid;gap:.12rem;min-width:0}",
    Q + ".egt-nm{display:flex;align-items:center;gap:.3rem;min-width:0}",
    Q + ".egt-nm .bg-token{flex:none;width:1.45rem;height:1.45rem;font-size:var(--fs-micro)}",
    Q + ".egt-name{min-width:0;font:var(--fw-ui-strong) var(--fs-xs)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".egt-cpu{display:inline-grid;place-items:center;flex:none;width:.95rem;height:.95rem;color:var(--text-3)}",
    Q + ".egt-cpu .bg-ico{width:.95rem;height:.95rem}",
    Q + ".egt-cpu:empty{display:none}",
    Q + ".egt-sub{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}",   /* a computer's spoken line (\"Oh dear. That was wrong.\") wraps on the seat instead of being cut with dots */
    Q + ".egt-sub:empty{display:none}",
    Q + ".egt-seat.is-answer .egt-sub{color:#ffc9b8}",
    Q + ".egt-tkm{display:none}",
    Q + ".egt-seat:not(.is-mini) .egt-nm .bg-token{display:none}",
    Q + ".egt-seat.is-mini{grid-template-columns:auto;padding:.25rem .3rem .3rem .25rem}",
    Q + ".egt-seat.is-mini .egt-who{display:none}",
    Q + ".egt-seat.is-mini .egt-tkm{display:grid;position:absolute;right:-.3rem;top:-.5rem;width:1.4rem;height:1.4rem;font-size:var(--fs-micro);box-shadow:0 0 0 2px rgba(5,12,24,.9)}",
    Q + ".egt-chal{position:absolute;z-index:2;transform:translateX(-50%);max-width:96%;padding:.2rem .7rem;border-radius:var(--r-pill);background:rgba(5,12,24,.82);box-shadow:inset 0 0 0 1.5px #e8775a;font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:#ffd9cc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}",
    Q + ".egt-chal:empty{display:none}",
    Q + ".egt-pinfo{position:absolute;z-index:2;transform:translateX(-50%);white-space:nowrap;pointer-events:none;font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".egt-pinfo:empty{display:none}",
    Q + ".egt-banner{position:absolute;left:50%;top:50%;z-index:6;display:grid;justify-items:center;gap:.2rem;width:max-content;max-width:92%;padding:.45rem 1rem .55rem;transform:translate(-50%,0);border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(16,44,76,.96),rgba(6,18,34,.96));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .8rem 2rem rgba(0,0,0,.6);text-align:center;pointer-events:none;opacity:0;visibility:hidden}",
    Q + ".egt-banner.is-on{opacity:1;visibility:visible}",
    Q + ".egt-banner b{font:400 min(var(--fs-3xl),max(1.1rem,calc(var(--bw,16rem) / 10)))/1.05 var(--font-display);color:#ffe6a8;letter-spacing:.01em}",
    Q + ".egt-banner span{font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:#f6e9cf}",
    Q + ".egt-banner span:empty{display:none}",
    Q + ".egt-banner.is-bad{background:linear-gradient(180deg,rgba(78,16,18,.96),rgba(30,6,8,.96));box-shadow:inset 0 0 0 1.5px #ff8a78,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".egt-banner.is-bad b{color:#ffc4b6}",
    Q + ".egt-banner.is-calm{background:linear-gradient(180deg,rgba(14,17,33,.95),rgba(8,10,21,.95));box-shadow:inset 0 0 0 1px var(--line-2),0 .6rem 1.4rem rgba(0,0,0,.5)}",
    Q + ".egt-banner.is-calm b{font-size:var(--fs-xl);color:var(--gold-100)}",
    Q + ".egt-flash{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;background:radial-gradient(60% 55% at 50% 50%,rgba(255,236,170,.5),rgba(192,232,255,.22) 45%,rgba(20,60,100,0) 75%)}",
    Q + ".ecard.is-hit .ef-face{box-shadow:0 0 0 3px #f0d48a,0 0 1rem .2rem rgba(240,212,138,.7)}",
    Q + ".ecard.is-wild.is-up{border-radius:calc(var(--cw)*.115);box-shadow:0 0 0 2px var(--accent),0 0 .75rem .1rem var(--accent-glow)}",
    Q + ".egt-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".egt-meta{display:flex;flex-wrap:wrap;gap:.45rem .5rem}",
    Q + ".egt-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .8rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".egt-chip--v{color:var(--gold-100)}",
    Q + ".egt-chip.is-hot{box-shadow:inset 0 0 0 1.5px var(--gold-200);color:var(--gold-100)}",
    Q + ".egt-chip:empty{display:none}",
    Q + ".egt-rail{list-style:none;margin:0;padding:.5rem;display:grid;gap:.2rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);min-height:0}",
    Q + ".egt-rail li{position:relative;display:grid;grid-template-columns:1.9rem auto minmax(0,1fr) auto;align-items:center;gap:.5rem;height:var(--rh,2.5rem);box-sizing:border-box;overflow:hidden;padding:0 .55rem 0 .3rem;border-radius:.6rem;background:var(--ink-3)}",
    Q + ".egt-rail li.is-turn{box-shadow:inset 0 0 0 2px var(--seat)}",
    Q + ".egt-rail li.is-out{opacity:.55}",
    Q + ".egt-rk{font:var(--fw-ui-strong) var(--fs-lg)/1 var(--font-ui);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".egt-rail .bg-token{width:calc(var(--rh,2.5rem) * .72);height:calc(var(--rh,2.5rem) * .72);font:var(--fw-caps) var(--fs-micro)/1 var(--font-ui)}",
    Q + ".egt-rnm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.1 var(--font-ui);color:var(--text-1)}",
    Q + ".egt-rnm .bg-ico{width:.9em;height:.9em;margin-left:.3rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".egt-rv{font:var(--fw-ui-strong) var(--fs-md)/1 var(--font-ui);color:var(--eg-num);text-shadow:0 0 .3em var(--eg-num-glow),0 1px 1px rgba(0,0,0,.9);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".egt-bar{position:absolute;left:2.4rem;right:.55rem;bottom:.18rem;height:.18rem;border-radius:.1rem;background:rgba(255,255,255,.08);overflow:hidden}",
    Q + ".egt-bar i{display:block;width:100%;height:100%;background:var(--seat);transform-origin:0 50%}",
    Q + ".egt-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".egt-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".egt-log li:last-child{color:var(--text-1)}",
    Q + ".egt-log:empty{display:none}",
    Q + ".ef-ipip{color:inherit}",
    Q + ".bg-fp__face{--cw:4.4rem}",
    Q + ".bg-fp__face .ef{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}",
    Q + ".bg-fp__back .ef{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;--cw:4.4rem}",
    'html[data-pgame="egyptian"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".egt *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("egt-css")) return; var st = document.createElement("style"); st.id = "egt-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}} ---------- */
  function defaults() { return { version: E.VERSIONS[0].id, over: {} }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version") d.over[k] = c.over[k]; });
    return d;
  }
  /* the options the table is played with: the engine's normalize() plus the one agreement it does not cover (Last chance does nothing when nobody may slap back in) */
  function eff(c, n) { var o = E.normalize(E.versionOpts(c.version, c.over || {}), n); if (o.noSlapIn) o.lastChance = false; return o; }
  function versionOf(id) { return E.VERSIONS.filter(function (v) { return v.id === id; })[0] || E.VERSIONS[0]; }
  /* a row whose switch cannot change the options (normalize would flip it back) is not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var key = h[0], a, b;
    if (key === "lastChance" && o.noSlapIn) return true;
    a = JSON.parse(JSON.stringify(o)); b = JSON.parse(JSON.stringify(o)); a[key] = true; b[key] = false; E.normalize(a, n); E.normalize(b, n);
    return a[key] === b[key];
  }
  function choiceLabel(key, c, n, version) {
    if (key === "timeLimit") return c ? c + " minutes" : "No limit";
    if (key === "decks") { if (!c) { var a = E.deckCount({ version: version, decks: 0 }, n); return "Auto (" + plural(a, "deck") + ")"; } return plural(c, "deck"); }
    return String(c);
  }
  /* the rows api.rules draws: the engine's houseRows for this Version / player count / rules, minus the no-op rows. The engine says [.., house (1 = House), ..];
     the Party lobby's row[4] means OFFICIAL, so it is flipped. A choice row's values become [value, label] pairs. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) {
      return [h[0], h[1], h[2], h[3] ? h[3].map(function (x) { return [x, choiceLabel(h[0], x, n, o.version)]; }) : null, h[4] ? 0 : 1];
    });
  }
  function seatCount(api) { return clamp(api.players(), 2, 8); }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    var n = seatCount(api), o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^egt/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var vd = el.querySelector(".ps-sec .ps-vdesc");
    if (vd) {
      var dk = E.deckCount(o, n), tot = E.totalCards(o, n), per = Math.floor(tot / n), left = tot - per * n;
      vd.insertAdjacentHTML("beforeend", " <b>" + n + " at the table:</b> " + esc(plural(dk, "deck") + ", " + tot + " cards" + (E.jokersIn(o) ? " (with jokers)" : "") + ", " + per + " each" + (left ? " (" + left + " get one more)" : "")) + ". " +
        esc((EGg.Brain && EGg.Brain.NOTE) || "") + (E.lengthNote(o, n) ? " " + esc(E.lengthNote(o, n)) : "") +
        " Slaps from the phones are timed on the TV and corrected for each phone's delay; slaps within " + ARB.WINDOW_MS + " ms of each other are judged together, the quickest wins.");
    }
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the player count changes in the host's own rows: redraw this box (decks by the player count, the rows that need 3 players...)
    var pl = document.getElementById("players");
    lobbySig = String(seatCount(api));
    if (pl && window.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = String(seatCount(api));
        if (sig !== lobbySig) { lobbySig = sig; api.redraw(); }
      });
      lobbyObs.el = pl; lobbyObs.observe(pl, { childList: true });
    }
  }
  function versionName(c) {
    var v = versionOf(c.version), n = 0; try { n = Object.keys(c.over || {}).length; } catch (e) { }
    return v.name + (n ? " · custom rules" : "");
  }

  /* ---------- brief 79: Party save and continue ----------
     snap = {v:1, G: the engine state (plain JSON: the stacks, the pile, the challenge, every seat's record, the computers' notes G.ai, the clock G.ms)}. The game is kept ONLY on a card boundary: after a
     card and everything it caused (a slap, a collected pile) has been drawn, with no slap window open (the open window's slaps, the phones' round-trip samples, Auto switches and the table's pictures
     are not kept: they are rebuilt). unpackSave() checks a snap STRICTLY and THROWS on anything damaged, old, for another game or impossible (the engine's own check() counts every card); the host turns a
     throw into "could not be loaded". Nothing here touches the DOM. */
  var SAVEV = 1;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  function isInt(x) { return isNum(x) && Math.floor(x) === x; }
  function kind(x) { return x === null ? "null" : Array.isArray(x) ? "array" : typeof x; }
  function bad(why) { throw new Error("Egyptian War save refused: " + why); }
  function packSave(G) { return { v: SAVEV, G: clone(G) }; }
  function textOf(sn) { var G = sn && sn.G; return "card " + (((G && G.plays) | 0) || 0); }
  function unpackSave(sn, n, cfg) {
    if (!sn || typeof sn !== "object" || Array.isArray(sn)) bad("no data");
    if (sn.v !== SAVEV) bad("old format");
    if (!sn.G || typeof sn.G !== "object" || Array.isArray(sn.G)) bad("no game");
    var G = null, i, k, s; try { G = clone(sn.G); } catch (e) { bad("unreadable"); }
    if (G.id !== ID) bad("not an Egyptian War game");
    if (G.over !== false) bad("a finished game");
    if (G.aside !== undefined) bad("a test table");
    if (!isInt(n) || n < 2 || n > 8 || G.n !== n || !Array.isArray(G.players) || G.players.length !== n) bad("seats");
    if (!G.o || typeof G.o !== "object" || Array.isArray(G.o)) bad("rules");
    var want = eff(cfg || defaults(), n);   // the rules the lobby showed = the rules the saved game was played with
    var ks = {}; for (k in want) ks[k] = 1; for (k in G.o) ks[k] = 1;
    for (k in ks) if (JSON.stringify(want[k]) !== JSON.stringify(G.o[k])) bad("rules differ: " + k);
    // the shape: every field of a fresh game of this table is there with the same kind of value (null in the fresh game = anything)
    var tp = []; for (i = 0; i < n; i++) tp.push({ name: "x", human: false, skill: null, color: null });
    var T = E.newGame(clone(want), tp, 1);
    for (k in T) { if (!(k in G)) bad("missing " + k); if (T[k] !== null && kind(G[k]) !== kind(T[k])) bad("wrong kind: " + k); }
    for (i = 0; i < n; i++) {
      var p = G.players[i], tpl = T.players[0];
      if (!p || typeof p !== "object" || Array.isArray(p)) bad("player");
      for (k in tpl) { if (!(k in p)) bad("player field " + k); if (tpl[k] !== null && kind(p[k]) !== kind(tpl[k])) bad("player field kind " + k); }
      if (typeof p.name !== "string" || typeof p.human !== "boolean" || typeof p.out !== "boolean" || typeof p.why !== "string") bad("player fields");
      ["strikes", "at", "falses", "rb", "fck", "frun", "place"].forEach(function (f) { if (!isInt(p[f])) bad("player " + f); });
      for (k in T.players[0].st) if (!isNum(p.st[k]) || p.st[k] < 0) bad("player stats " + k);
    }
    for (k in T.stats) if (!isNum(G.stats[k]) || G.stats[k] < 0) bad("table stats " + k);
    if (!isInt(G.rs) || G.rs < 0 || G.rs > 4294967295) bad("counters");
    if (G.nd !== E.deckCount(want, n) || G.jk !== E.jokersIn(want) || G.total !== E.totalCards(want, n)) bad("decks");
    ["ck", "plays", "seq", "pd", "lc"].forEach(function (f) { if (!isInt(G[f]) || G[f] < 0 || G[f] > 1e9) bad("counter " + f); });
    if (!isNum(G.ms) || G.ms < 0 || G.ms > 1e10) bad("clock");
    if (!isInt(G.turn) || G.turn < 0 || G.turn >= n || !isInt(G.to) || G.to < -1 || G.to >= n) bad("turn");
    if (["play", "collect", "takeover"].indexOf(G.phase) < 0) bad("phase");
    if (typeof G.lcDone !== "boolean") bad("last chance");
    if (G.winner !== -1 || G.why !== "" || !Array.isArray(G.winners) || G.winners.length) bad("winner");
    var seatList = function (a, what, uniq) { if (!Array.isArray(a) || a.length > 64) bad(what); var seen = {}; a.forEach(function (x) { if (!isInt(x) || x < 0 || x >= n || (uniq && seen[x])) bad(what); seen[x] = 1; }); };
    seatList(G.sl, "slaps this card", true); seatList(G.outOrder, "out order", true);
    var idList = function (a, what) { if (!Array.isArray(a) || a.length > 4000) bad(what); a.forEach(function (x) { if (!isInt(x)) bad(what); }); };
    if (!Array.isArray(G.h) || G.h.length !== n || !Array.isArray(G.kq) || G.kq.length !== n) bad("stacks");
    for (i = 0; i < n; i++) { idList(G.h[i], "stack " + i); idList(G.kq[i], "known cards " + i); }
    idList(G.pile, "pile"); idList(G.pdk, "burned cards known"); seatList(G.pby, "who played the pile", false);
    if (G.won !== null && (typeof G.won !== "object" || Array.isArray(G.won) || !isInt(G.won.s) || G.won.s < 0 || G.won.s >= n || !isNum(G.won.ms) || !isInt(G.won.ck))) bad("pile just won");
    if (G.col !== null && (typeof G.col !== "object" || Array.isArray(G.col) || !isInt(G.col.s) || G.col.s < 0 || G.col.s >= n || typeof G.col.why !== "string")) bad("collect");
    if (G.chal !== null) { var ch = G.chal; if (typeof ch !== "object" || Array.isArray(ch)) bad("challenge"); ["s", "id", "n", "left", "used"].forEach(function (f) { if (!isInt(ch[f])) bad("challenge " + f); }); }
    var fp = G.fp; if (!fp || typeof fp !== "object" || Array.isArray(fp) || !isInt(fp.dealer) || fp.dealer < 0 || fp.dealer >= n || !isInt(fp.first) || fp.first < 0 || fp.first >= n || typeof fp.rule !== "string" || !Array.isArray(fp.rounds)) bad("who started");
    if (G.log.length > 60 || G.slog.length > 60) bad("log");
    G.log.forEach(function (e) { if (!e || typeof e !== "object" || typeof e.t !== "string") bad("log"); });
    G.slog.forEach(function (e) { if (!e || typeof e !== "object" || !isInt(e.s) || e.s < 0 || e.s >= n) bad("slap log"); });
    var ai = G.ai;
    if (ai !== null) {
      if (typeof ai !== "object" || Array.isArray(ai) || ai.v !== 1 || ai.done || typeof ai.b !== "object" || !ai.b || Array.isArray(ai.b)) bad("computers' notes");
      for (k in ai.b) {
        var b = ai.b[k];
        if (!isInt(+k) || +k < 0 || +k >= n || !b || typeof b !== "object" || Array.isArray(b)) bad("computer's notes");
        if (!isInt(b.t) || b.t < 0 || b.t > 2 || !isInt(b.r) || b.r < 0 || b.r > 4294967295 || !isNum(b.margin) || b.margin < 0 || b.margin > 10 || !isInt(b.said) || typeof b.mood !== "string") bad("computer's notes");
        if (!b.rk || typeof b.rk !== "object" || Array.isArray(b.rk) || !isNum(b.rk.n) || !isNum(b.rk.gain) || (b.rk.pend !== null && (typeof b.rk.pend !== "object" || Array.isArray(b.rk.pend)))) bad("computer's notes");
      }
    }
    var errs; try { errs = E.check(G); } catch (e) { bad("unreadable: " + String(e && e.message || e)); }
    if (errs && errs.length) bad("the table does not add up: " + errs[0]);
    return { G: G };
  }

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null;
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(120, Math.round(ms * f())); };   // an animation's length
    var dl = function (ms) { return Math.round(ms * f()); };
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var auto = {};      // seat colour -> the phone's Auto switch is on (the TV turns that player's cards; they still slap)
    var links = {};     // seat index -> the phone's ping link (ARB.newLink)
    var stats = window.__egyptianp = { plays: 0, slapMsgs: 0, batches: 0, slapWins: 0, falses: 0, lates: 0, stale: 0, cpuSlaps: 0, asks: 0, takes: 0, leaves: 0, reconnects: 0, views: 0,
      saves: 0, pings: 0, pongs: 0, lands: [], slapLog: [], pushes: 0, autoPlays: 0, cpuPlays: 0, phonePlays: 0, takeovers: 0, events: [], batchLog: [], seen: {}, resumed: false, arb: ARB, E: E, windowMs: ARB.WINDOW_MS };

    // ---- the players: the seats in order (phones keep their names; computers get fresh random names from the host) ----
    var players = SEATS.map(function (s) { return { name: H.name(s.color), human: H.isPhone(s.color), skill: H.isPhone(s.color) ? null : H.skill(s.color), color: s.color }; });
    // brief 79: the host's Save and continue. egLast = the last kept copy of the game (the last card boundary); a continued game gives it back here (a throw = "could not be loaded", a new game starts)
    var egLast = null, resumed = false;
    if (H.saveable({ gv: SAVEV, snapshot: function () { return egLast; }, text: function () { return textOf(egLast); },
      restore: function (sn) { var r = unpackSave(sn, n, cfg); G = r.G; egLast = packSave(G); } })) {
      resumed = true; stats.resumed = true;
      G.players.forEach(function (p, i) { p.name = players[i].name; p.human = players[i].human; p.skill = players[i].skill; p.color = players[i].color; });
    }
    if (!G) G = E.newGame(eff(cfg, n), players);
    stats.G = G; stats.auto = auto; stats.links = links;
    H.onSkill(function (k) { G.players.forEach(function (p) { if (!p.human) p.skill = k; }); });   // the Menu's Computer skill applies at once (brief 57)
    var O = G.o;

    // ---- the TV screen ----
    C.injectCSS();
    H.frame('<div class="egt" id="egt"><div class="egt-table bg-frame" id="egtTable" data-stage-solid data-toast-avoid role="img" aria-label="The Egyptian War table">' +
      '<div id="egtSeats"></div><div class="egt-cards" id="egtCards"></div><div class="egt-chal" id="egtChal"></div><div class="egt-pinfo" id="egtPinfo"></div>' +
      '<div class="egt-flash" id="egtFlash"></div><div class="egt-banner" id="egtBanner" aria-live="polite"><b id="egtBannerT"></b><span id="egtBannerS"></span></div></div>' +
      '<aside class="egt-side" aria-label="The count"><div class="egt-meta"><span class="egt-chip egt-chip--v" id="egtVer"></span><span class="egt-chip" id="egtDecks"></span><span class="egt-chip" id="egtPile"></span><span class="egt-chip" id="egtClock"></span></div>' +
      '<ol class="egt-rail" id="egtRail" aria-label="Cards held, most first"></ol><p class="egt-stat" id="egtStat" role="status"></p><ol class="egt-log" id="egtLog" aria-label="What happened"></ol></aside></div>',
      "Players: slap on your phones");
    var $ = H.$, seatEls = [], railEls = [], disp = [], GEO = null, pm = { live: [], dead: [], hid: 0, liveN: 0, deadN: 0 }, zTop = 40, bannerTok = 0;
    var busy = false, dealing = false, finished = false, timer = 0, epoch = 0, cpuT = [], intent = null, askOpen = null, evn = 0, evLine = null, say = null, clockMs = 0, clockT = 0;
    var ui = { landAt: 0, pre: null, ans: null, lastTurn: -1 };
    var pv = null;   // what the phones see of the pile: it changes only when the TV's own picture does (a phone never learns a card before the TV shows it)
    $("egtVer").textContent = versionOf(O.version).name;
    $("egtDecks").textContent = plural(G.nd, "deck") + " · " + G.total + " cards";
    H.music(ID);

    // ---- table drawing (poses, flights) ----
    function T(p) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + (p.r || 0) + "deg) scale(" + (p.k == null ? 1 : p.k) + ")"; }
    function place(el, p) { el._p = p; el.style.transform = T(p); }
    function move(el, p, ms, o) {
      o = o || {}; var from = el._p || p; place(el, p);
      if (o.front) el.style.zIndex = ++zTop;
      if (calm() || !el.animate || !ms) return Promise.resolve();
      var kf = [{ transform: T(from) }, { transform: T(p) }];
      if (o.lift) { var m = { x: (from.x + p.x) / 2, y: (from.y + p.y) / 2 - (GEO ? GEO.ch * .12 : 10), r: p.r, k: (p.k == null ? 1 : p.k) * 1.06 }; kf = [{ transform: T(from) }, { transform: T(m), offset: .5 }, { transform: T(p) }]; }
      try { return el.animate(kf, { duration: ms, delay: o.delay || 0, easing: "cubic-bezier(.22,.7,.2,1)", fill: "backwards" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function markWild(el, id) { if (el) el.classList.toggle("is-wild", id != null && !!E.isWild(G.o, id)); }
    function flipUp(el, id, ms) {
      if (id != null) { C.setFace(el, id); markWild(el, id); }
      el.classList.add("is-up");
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.firstElementChild.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }], { duration: ms, easing: "cubic-bezier(.3,.6,.25,1)" }).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    function newCard(id, up, pose) { var el = C.tableCard(id, up); if (up) markWild(el, id); el.style.zIndex = ++zTop; $("egtCards").appendChild(el); place(el, pose); return el; }
    var ZERO = { x: 0, y: 0, r: 0, k: 1 };
    function stackPose(s) {
      if (!GEO) return ZERO;
      var stk = seatEls[s].querySelector(".egt-stk"), r = stk.getBoundingClientRect(), tr = $("egtTable").getBoundingClientRect(), k = r.width / GEO.cw;
      return { x: r.left - tr.left + r.width / 2 - GEO.cw / 2, y: r.top - tr.top + r.height / 2 - GEO.ch / 2, r: 0, k: k };
    }
    function midPose() { return GEO ? { x: GEO.cx - GEO.cw / 2, y: GEO.fanTop, r: 0, k: 1 } : ZERO; }
    function fanPose(i, m) { return GEO ? { x: GEO.cx - GEO.cw / 2 + (i - (m - 1) / 2) * GEO.step, y: GEO.fanTop, r: ((i * 7 + 3) % 5 - 2) * 1.6, k: 1 } : ZERO; }
    function deadPose(j, m) { return GEO ? { x: GEO.cx - GEO.cw / 2 - (Math.max(1, m) - 1) * GEO.step / 2 - GEO.cw * .14 + j * 2.5, y: GEO.fanTop + GEO.cw * .1 - j * 2.5, r: -5 - j * 2, k: 1 } : ZERO; }

    // ---- the table geometry: a ring of seat plates, seat 0 at the bottom then clockwise; the biggest pile that fits between them ----
    var SIZES = [[12, 5.6, 0], [11, 5.3, 0], [11, 4.3, 0], [9.8, 4, 0], [8.8, 3.7, 0], [7.6, 3.4, 0], [6.4, 3.1, 0], [5.2, 2.9, 0], [3.4, 2.9, 1], [2.8, 2.5, 1]];   // plate width, height (rem), mini (no name); the first two are tall enough for the name and two lines under it
    function ring(cnt, Wd, Ht, pw, ph, pad) {
      var rx = (Wd - pw) / 2 - pad, ry = (Ht - ph) / 2 - pad, out = [], i;
      var sq = function (v) { return (v < 0 ? -1 : 1) * Math.sqrt(Math.abs(v)); };   // a squarer ring: the plates stand nearer the corners, the middle stays free for a big pile
      for (i = 0; i < cnt; i++) { var a = Math.PI + i * 2 * Math.PI / cnt, x = Wd / 2 + rx * sq(Math.sin(a)), y = Ht / 2 - ry * sq(Math.cos(a)); out.push({ x: x - pw / 2, y: y - ph / 2, w: pw, h: ph }); }
      return out;
    }
    function hits(a, b, gp) { return a.x < b.x + b.w + gp && b.x < a.x + a.w + gp && a.y < b.y + b.h + gp && b.y < a.y + a.h + gp; }
    function platesOk(rects, gp, Wd, Ht) {
      for (var i = 0; i < rects.length; i++) { var r = rects[i]; if (r.x < -1 || r.y < -1 || r.x + r.w > Wd + 1 || r.y + r.h > Ht + 1) return false; for (var j = i + 1; j < rects.length; j++) if (hits(r, rects[j], gp)) return false; }
      return true;
    }
    function fitPile(rects, Wd, Ht, rem, F, chalH, infoH, banH, dy) {
      var cx = Wd / 2, cy = Ht / 2 + (dy || 0), gp = rem * .25, hi = Math.floor(rem * 8), lo = Math.floor(rem * 2), cw, r;   // big cards (the CEO, 2026-12-27: "They should be bigger")
      for (cw = hi; cw >= lo; cw -= 2) {
        var ch = cw * 1.42, fw = cw * (1 + (F - 1) * .34), fh = ch * 1.16, rw = Math.max(fw * .8, rem * 10.5), total = chalH + fh + infoH + banH, y0 = cy - total / 2;
        var bw = Math.max(rw, Math.min(Wd * .94, rem * 14));
        var A = { x: cx - fw / 2 - cw * .2, y: y0 + chalH, w: fw + cw * .34, h: fh }, B1 = { x: cx - rw / 2, y: y0, w: rw, h: chalH }, B2 = { x: cx - bw / 2, y: y0 + chalH + fh, w: bw, h: infoH + banH }, ok = true;
        if (A.x < 0 || A.x + A.w > Wd || y0 < 0 || y0 + total > Ht) ok = false;
        for (r = 0; ok && r < rects.length; r++) if (hits(A, rects[r], gp) || hits(B1, rects[r], gp) || hits(B2, rects[r], gp)) ok = false;
        if (ok) return { cw: cw, ch: ch, fw: fw, fh: fh, rw: rw, total: total, y0: y0, ok: true };
      }
      cw = lo; var c2 = cw * 1.42, f2 = cw * (1 + (F - 1) * .34), h2 = c2 * 1.16, t2 = chalH + h2 + infoH + banH;
      return { cw: cw, ch: c2, fw: f2, fh: h2, rw: Math.max(f2 * .8, rem * 8), total: t2, y0: cy - t2 / 2, ok: false };
    }
    var DYS = [0, .05, -.05, .1, -.1, .15, -.15, .2, -.2];
    function bestPile(rects, Wd, Ht, rem, F, chalH, infoH, banH) {
      var fb = null, q;
      for (q = 0; q < DYS.length; q++) { var gg = fitPile(rects, Wd, Ht, rem, F, chalH, infoH, banH, Math.round(DYS[q] * Ht)); if (!fb || (gg.ok && !fb.ok) || (gg.ok === fb.ok && gg.cw > fb.cw + 1)) fb = gg; }
      return fb;
    }
    function layout() {
      var t = $("egtTable"), Wd = t.clientWidth, Ht = t.clientHeight;
      if (!G || !Wd || !Ht) return false;
      var rem = remPx(), pad = Math.round(rem * .35), F = 5, chalH = rem * 1.7, infoH = rem * 1.75, banH = rem * 7.5, good = rem * 6, best = null, pick = null, k;   // F: the last five cards of the pile, fanned
      for (k = 0; k < SIZES.length; k++) {
        var sz = SIZES[k], pw = Math.round(rem * sz[0]), ph = Math.round(rem * sz[1]), rects = ring(n, Wd, Ht, pw, ph, pad);
        if (!platesOk(rects, rem * .2, Wd, Ht)) continue;
        var ff = bestPile(rects, Wd, Ht, rem, F, chalH, infoH, banH), cand = { pw: pw, ph: ph, mini: !!sz[2], rects: rects, f: ff };
        if (!best || (ff.ok && !best.f.ok) || (ff.ok === best.f.ok && ff.cw > best.f.cw)) best = cand;
        if (ff.ok && ff.cw >= good) { pick = cand; break; }
      }
      var L = pick || best;
      if (!L) { var z = SIZES[SIZES.length - 1], pw2 = Math.round(rem * z[0]), ph2 = Math.round(rem * z[1]), r2 = ring(n, Wd, Ht, pw2, ph2, pad); L = { pw: pw2, ph: ph2, mini: true, rects: r2, f: bestPile(r2, Wd, Ht, rem, F, chalH, infoH, banH) }; }
      var f2 = L.f, cx = Wd / 2;
      GEO = { W: Wd, H: Ht, rem: rem, F: F, pw: L.pw, ph: L.ph, mini: L.mini, cw: f2.cw, ch: f2.ch, step: f2.cw * .34, cx: cx, fw: f2.fw, rw: f2.rw,
        chalTop: f2.y0, fanTop: f2.y0 + chalH + (f2.fh - f2.ch) / 2, infoTop: f2.y0 + chalH + f2.fh, banY: f2.y0 + chalH + f2.fh + infoH + banH / 2, rects: L.rects };
      seatEls.forEach(function (el, s) {
        var r = L.rects[s]; el.style.left = Math.round(r.x) + "px"; el.style.top = Math.round(r.y) + "px"; el.style.width = r.w + "px"; el.style.height = r.h + "px";
        el.style.setProperty("--sw", ((r.h - rem * .6) / 1.42).toFixed(1) + "px"); el.classList.toggle("is-mini", L.mini);
      });
      $("egtCards").style.setProperty("--cw", GEO.cw + "px");
      var ch = $("egtChal"), pi = $("egtPinfo"), bn = $("egtBanner");
      ch.style.left = Math.round(cx) + "px"; ch.style.top = Math.round(GEO.chalTop) + "px"; ch.style.maxWidth = Math.round(f2.rw) + "px";
      pi.style.left = Math.round(cx) + "px"; pi.style.top = Math.round(GEO.infoTop) + "px";
      var bt = GEO.banY - banH / 2, bb = GEO.banY + banH / 2, lo2 = 0, hi2 = Wd;
      L.rects.forEach(function (r) { if (r.y < bb + 2 && r.y + r.h > bt - 2) { if (r.x + r.w / 2 < cx) lo2 = Math.max(lo2, r.x + r.w + rem * .25); else hi2 = Math.min(hi2, r.x - rem * .25); } });
      var bwid = Math.round(Math.max(rem * 9, Math.min(Wd * .94, rem * 27, 2 * Math.min(cx - lo2, hi2 - cx))));
      bn.style.left = Math.round(cx) + "px"; bn.style.top = Math.round(bt) + "px"; bn.style.maxWidth = bwid + "px"; bn.style.setProperty("--bw", bwid + "px");   // the banner hangs from the top of its band: a second line grows down, never over the pile line
      sizeRail();
      return true;
    }
    function sizeRail() {
      /* the rail's rows share what the chips, the status line and the log leave of the side column (8 players still fit) */
      var rail = $("egtRail"); if (!rail || !rail.parentNode) return; var rem = remPx(), side = rail.parentNode, A = side.getBoundingClientRect(), others = 0, k = 0;
      [].forEach.call(side.children, function (ch) { k++; if (ch !== rail) others += ch.getBoundingClientRect().height; });
      var room = (A.height - others - (k - 1) * rem * .75 - rem * 1.1 - (n - 1) * rem * .2) / n, v = Math.floor(clamp(room, rem * 1.7, rem * 2.8)) + "px";
      if (rail.style.getPropertyValue("--rh") !== v) rail.style.setProperty("--rh", v);
    }

    // ---- the seats ----
    function tok(s) { return esc((G.players[s].name.trim().charAt(0) || "?").toUpperCase()); }
    function buildSeats() {
      var box = $("egtSeats"); box.innerHTML = ""; seatEls = [];
      G.players.forEach(function (p, s) {
        var el = document.createElement("div"); el.className = "egt-seat"; el.setAttribute("data-s", s); el.setAttribute("style", H.seatStyle(hex(s)));
        el.innerHTML = '<span class="egt-stk" aria-hidden="true">' + C.backHTML() + '<b class="egt-n">0</b></span><span class="egt-who"><span class="egt-nm"><span class="bg-token" aria-hidden="true"></span><span class="egt-name"></span><span class="egt-cpu"></span></span><span class="egt-sub"></span></span><span class="bg-token egt-tkm" aria-hidden="true"></span>';
        box.appendChild(el); seatEls.push(el);
      });
      var rail = $("egtRail"); rail.innerHTML = ""; railEls = [];
      G.players.forEach(function (p, s) {
        var li = document.createElement("li"); li.setAttribute("data-s", s); li.setAttribute("style", H.seatStyle(hex(s)));
        li.innerHTML = '<span class="egt-rk"></span><span class="bg-token" aria-hidden="true"></span><span class="egt-rnm"></span><span class="egt-rv"></span><span class="egt-bar" aria-hidden="true"><i></i></span>';
        rail.appendChild(li); railEls.push(li);
      });
      names();
    }
    function names() {
      var B = BG();
      G.players.forEach(function (p, s) {
        var el = seatEls[s], li = railEls[s], c = colorOf(s), cpu = !H.isPhone(c);
        if (el) { el.querySelectorAll(".bg-token").forEach(function (t) { t.innerHTML = tok(s); }); el.querySelector(".egt-name").textContent = p.name; el.querySelector(".egt-cpu").innerHTML = cpu && B && B.icon ? B.icon("cpu") : ""; el.setAttribute("aria-label", p.name); }
        if (li) { li.querySelector(".bg-token").innerHTML = tok(s); li.querySelector(".egt-rnm").innerHTML = esc(p.name) + (cpu && B && B.icon ? B.icon("cpu") : ""); }
      });
    }
    function liveCount() { return G ? G.pile.length - G.pd : 0; }
    function needSeat() { return (!G.over && !dealing) ? E.need(G)[0] : -1; }
    function subText(s) {
      var t = subBase(s), c = colorOf(s);
      if (!G.over && H.isAway(c) && H.isPhone(c) && !G.players[s].out && !dealing) return t && t !== "Away" ? "Away · " + t : "Away";   // a phone that stopped answering: the computer plays for it
      return t;
    }
    function subBase(s) {
      var p = G.players[s], c = colorOf(s);
      if (say && say.s === s && say.until > Date.now()) return say.t;
      if (p.out) return "Out";
      if (dealing) return s === G.fp.dealer ? "Dealer" : "";
      if (G.over) return G.winners.indexOf(s) >= 0 ? "Winner" : "";
      var need = E.need(G)[0];
      if (need === s) {
        if (G.phase === "play") return (G.chal && G.chal.s !== s) ? G.chal.left + (G.chal.left === 1 ? " chance" : " chances") : "Plays now";   // short: one line on the plate beside its stack
        return G.phase === "collect" ? "Collects the pile" : "Take over?";
      }
      if (G.chal && G.chal.s === s) return "Challenger";
      if (!G.h[s].length) return E.canSlap(G, s) ? "Slaps back in" : "No cards";
      if (H.isAway(c)) return "Away";
      if (auto[c] && H.isPhone(c)) return "Auto";
      return "";
    }
    function putCount(el, v) {
      if (el._tw) { if (el._tw.to === v && el._tw.end > Date.now()) return; el._tw = null; var B = BG(); if (B && B.tweenNumber) { B.tweenNumber(el, v, v, 0); return; } }
      if (el.textContent !== String(v)) el.textContent = String(v);
    }
    function setCount(s, v, tween) {
      var el = seatEls[s] && seatEls[s].querySelector(".egt-n"); if (!el) return;
      var from = disp[s]; disp[s] = v; var B = BG();
      if (tween && B && B.tweenNumber && !calm() && from !== v) { var ms = sp(420); el._tw = { to: v, end: Date.now() + ms + 120 }; B.tweenNumber(el, from, v, ms); } else putCount(el, v);
    }
    function updateSeats() {
      var need = needSeat();
      G.players.forEach(function (p, s) {
        var el = seatEls[s]; if (!el) return;
        if (!dealing && !busy) disp[s] = G.h[s].length;
        putCount(el.querySelector(".egt-n"), disp[s]);
        var sub = subText(s); el.querySelector(".egt-sub").textContent = sub;
        el.classList.toggle("is-turn", need === s && !p.out);
        el.classList.toggle("is-answer", need === s && G.phase === "play" && !!G.chal && G.chal.s !== s);
        el.classList.toggle("is-owner", !G.over && !!G.chal && G.chal.s === s && need !== s);
        el.classList.toggle("is-out", !!p.out);
        el.classList.toggle("is-win", !!(G.over && G.winners.indexOf(s) >= 0));
        el.setAttribute("aria-label", p.name + ", " + nPhrase(disp[s]) + (sub ? ", " + sub : ""));
      });
      chalChip();
    }
    function chalChip() {
      var c = $("egtChal"), t = "";
      if (G && !G.over && !dealing) {
        if (G.phase === "collect" && G.col && G.col.why === "challenge") t = nm(G.col.s) + " wins the challenge";
        else if (G.chal) t = nm(G.chal.s) + "'s " + faceWord(G.chal.id) + " · " + G.chal.left + " left";
      }
      if (c.textContent !== t) c.textContent = t;
      if (t && c.scrollWidth > c.clientWidth + 1) {   // a narrow chip: the short words (the Challenger tag on the plate says who), never cut short with dots
        var t2 = G.phase === "collect" && G.col && G.col.why === "challenge" ? nm(G.col.s) + " wins" : G.chal ? faceWord(G.chal.id) + " \u00b7 " + G.chal.left + " left" : t;
        if (c.textContent !== t2) c.textContent = t2;
      }
    }
    // ---- the standings rail: always sorted, leader first, places 1..N, never shared (mid-animation: the counts on screen) ----
    function renderRail() {
      if (!G || !railEls.length) return;
      var all = Math.max(1, G.total), rows0;
      if (!busy && !dealing) rows0 = E.standings(G);
      else { rows0 = G.players.map(function (p, s) { return { s: s, cards: disp[s] || 0, out: p.out }; }); rows0.sort(function (a, b) { return (a.out !== b.out ? (a.out ? 1 : -1) : 0) || (b.cards - a.cards) || (a.s - b.s); }); rows0.forEach(function (r, i) { r.place = i + 1; }); }
      var ul = $("egtRail"), B = BG(), before = railEls.map(function (li) { return li.getBoundingClientRect(); }), moved = false, need = needSeat();
      rows0.forEach(function (r, i) {
        var li = railEls[r.s], c = (!busy && !dealing) ? r.cards : (disp[r.s] || 0), out = G.players[r.s].out;
        li.querySelector(".egt-rk").textContent = String(r.place);
        li.querySelector(".egt-rv").textContent = out ? "Out" : String(c);
        li.querySelector(".egt-bar > i").style.transform = "scaleX(" + Math.min(1, c / all).toFixed(3) + ")";
        li.classList.toggle("is-out", !!out); li.classList.toggle("is-turn", need === r.s && !out);
        li.setAttribute("aria-label", r.place + ": " + G.players[r.s].name + ", " + (out ? "out" : nPhrase(c)));
        if (ul.children[i] !== li) { ul.insertBefore(li, ul.children[i] || null); moved = true; }
      });
      if (moved && B && B.flip && !calm()) railEls.forEach(function (li, s) { try { B.flip(li, before[s], { ms: sp(320) }); } catch (e) { } });
    }
    function renderLog() { var l = $("egtLog"); if (l) l.innerHTML = G.log.slice(n >= 7 ? -1 : n >= 5 ? -2 : -4).map(function (e) { return "<li>" + C.pipText(esc(e.t)) + "</li>"; }).join(""); }
    function chips() {
      var cl = $("egtClock"), t = "";
      if (O.timeLimit) { var left = Math.max(0, O.timeLimit * 60000 - G.ms - clockMs); t = "Time left " + fmtTime(left); cl.classList.toggle("is-hot", left < 60000); }
      if (cl.textContent !== t) cl.textContent = t;
      var np = (busy || dealing) ? pm.liveN + pm.deadN : G.pile.length, dd = (busy || dealing) ? pm.deadN : G.pd;
      var p = np ? "Pile " + np + (dd ? " · " + dd + " burned" : "") : "Pile empty";
      if ($("egtPile").textContent !== p) $("egtPile").textContent = p;
    }
    function fmtTime(ms) { var s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
    function slapLine() {
      if (!O.slaps) return "No slapping in this Version";
      var nmz = E.PATS.filter(function (k) { return k === "joker" ? O.jokers : O[k]; }).map(function (k) { return E.PNAME[k]; }), wild = [];
      if (O.wild2) wild.push("2s"); if (O.wildA) wild.push("Aces"); if (O.wildJ) wild.push("Jokers");
      return "Slap: " + (nmz.length > 4 ? nmz.slice(0, 3).join(", ") + " +" + (nmz.length - 3) + " more" : nmz.join(", ")) + (wild.length ? " · " + wild.join(", ") + " wild" : "");
    }
    function statusLine(top) {   // top = the TV's one-line header (short: no rule line, so it never wraps and moves the table)
      if (dealing) return nm(G.fp.dealer) + " deals " + G.total + " cards. " + nm(G.fp.first) + " plays first.";
      if (G.over) return G.winner >= 0 ? nm(G.winner) + " wins!" : "The game is over.";
      var s = E.need(G)[0], c = colorOf(s), st;
      if (G.phase === "play") {
        st = H.isHuman(c) && !auto[c] ? nm(s) + ": press Play on your phone" : nm(s) + " plays now";
        if (G.chal) st += top ? " · " + G.chal.left + (G.chal.left === 1 ? " chance" : " chances") : " · " + nm(G.chal.s) + "'s " + faceWord(G.chal.id) + ": " + G.chal.left + (G.chal.left === 1 ? " chance" : " chances") + " left";   // the header: short, one line (the chip and the banner name the card)
      } else if (G.phase === "collect") st = nm(G.col.s) + (G.col.why === "challenge" ? " wins the challenge" : " takes the pile");
      else st = nm(s) + ": take over the challenge?";
      return top ? st : st + " · " + slapLine();
    }
    function setStatus() { $("egtStat").textContent = statusLine(n > 4); H.status(esc(statusLine(true))); sizeRail(); }
    function sync() {
      if (!G || !layout()) return;
      renderPile(); updateSeats(); renderRail(); renderLog(); chips(); setStatus();
    }
    function syncLite() { if (!G) return; updateSeats(); renderRail(); renderLog(); chips(); setStatus(); }

    // ---- the pile: only the live cards are fanned face up; burned cards lie face down under them ----
    function clearPile() { pm.live.forEach(function (x) { x.el.remove(); }); pm.dead.forEach(function (el) { el.remove(); }); pm = { live: [], dead: [], hid: 0, liveN: 0, deadN: 0 }; }
    function renderPile() {
      clearPile(); if (!G || !GEO) return;
      var L = E.live(G), shown = L.slice(Math.max(0, L.length - GEO.F)), j;
      pm.liveN = L.length; pm.hid = L.length - shown.length; pm.deadN = G.pd;
      shown.forEach(function (id) { pm.live.push({ el: newCard(id, true, ZERO), id: id }); });
      for (j = 0; j < Math.min(3, G.pd); j++) pm.dead.push(newCard(null, false, ZERO));
      layoutPile(0);
    }
    function layoutPile(ms) {
      var m = pm.live.length;
      pm.dead.forEach(function (el, j) { el.style.zIndex = 10 + j; if (ms) move(el, deadPose(j, m), ms); else place(el, deadPose(j, m)); });
      pm.live.forEach(function (x, i) { x.el.style.zIndex = 20 + i; if (ms) move(x.el, fanPose(i, m), ms); else place(x.el, fanPose(i, m)); });
      pinfo();
    }
    function pinfo() { var pe = $("egtPinfo"); if (!pe) return; var t = pm.liveN + pm.deadN; pe.textContent = t ? nPhrase(t) + (pm.deadN ? " · " + pm.deadN + " burned" : "") : ""; }
    function hitCards(idx, on) { pm.live.forEach(function (x, i) { x.el.classList.toggle("is-hit", !!on && !!idx && idx.indexOf(i + pm.hid) >= 0); }); }
    function pushLive(el, id) {
      pm.live.push({ el: el, id: id }); pm.liveN++;
      if (pm.live.length > GEO.F) { var old = pm.live.shift(); pm.hid++; old.el.style.zIndex = 9; setTimeout(function () { old.el.remove(); }, sp(300)); }
    }
    async function burnFlight(s, ids) {
      var shown = Math.min(ids.length, 6), ps = [], i;
      for (i = 0; i < shown; i++) {
        var el = newCard(null, false, stackPose(s)), j = Math.min(2, pm.dead.length);
        pm.dead.push(el);
        if (pm.dead.length > 3) { var gone = pm.dead.shift(); setTimeout(function (gx) { gx.remove(); }.bind(null, gone), sp(360)); }
        ps.push(move(el, deadPose(j, pm.live.length), sp(320), { delay: i * Math.min(70, sp(220) / shown), lift: true }));
      }
      pm.deadN += ids.length; pinfo(); chips();
      setCount(s, Math.max(0, disp[s] - ids.length));
      H.sfx("discard");
      await Promise.all(ps);
      layoutPile(sp(140)); renderRail();
    }
    async function sweep(to, cnt) {
      var els = pm.live.map(function (x) { return x.el; }).concat(pm.dead), ps = [], pose = stackPose(to);
      var st = Math.max(6, Math.min(30, Math.round(dl(420) / Math.max(1, els.length))));
      els.forEach(function (el, i) { el.style.zIndex = ++zTop; ps.push(move(el, { x: pose.x, y: pose.y, r: 0, k: pose.k }, sp(380), { delay: i * st }).then(function () { el.remove(); })); });
      pm.live = []; pm.dead = []; pm.hid = 0; pm.liveN = 0; pm.deadN = 0; pinfo(); chips();
      H.sfx("meld");
      await Promise.all(ps);
      setCount(to, disp[to] + cnt, true); renderRail();
    }

    // ---- banners and effects (never a toast over the table) ----
    /* kind: "" (gold), "bad" (a false slap), "calm" (a plain notice). A newer banner replaces the one on screen. Every banner is also the phones' "last event" line. */
    async function banner(title, sub, ms, kind) {
      var b = $("egtBanner"); if (!b) return; var tok2 = ++bannerTok;
      evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon();
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("egtBannerT").textContent = title; $("egtBannerS").textContent = sub || "";
      b.className = "egt-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "translate(-50%,0) scale(.6)" }, { opacity: 1, transform: "translate(-50%,0) scale(1.06)", offset: .16 }, { opacity: 1, transform: "translate(-50%,0) scale(1)", offset: .26 }, { opacity: 1, transform: "translate(-50%,0) scale(1)", offset: .84 }, { opacity: 0, transform: "translate(-50%,0) scale(.96)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tok2 !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tok2 === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(title, sub, ms, kind) { banner(title, sub, ms, kind); }
    function flash() { var fl = $("egtFlash"); if (calm() || !fl.animate) return; try { fl.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: sp(700), easing: "ease-out" }); } catch (e) { } }

    // ================= the phones: a slim view of the table (counts only: nobody may look at a stack) =================
    function pileView() {
      var L = E.live(G), top = L.length ? L[L.length - 1] : null;
      return { live: L.length, dead: G.pd, top: top, topName: top != null ? E.cardName(top) : "", chal: G.chal && !G.over ? { by: G.chal.s, id: G.chal.id, left: G.chal.left, n: G.chal.n } : null, ck: G.ck, col: G.phase === "collect" && G.col ? G.col.s : -1, wild: top != null && !!E.isWild(G.o, top) };
    }
    function stepKey() { return G.ck + ":" + G.stats.piles + ":" + G.phase + ":" + G.turn + ":" + epoch; }
    function phoneSt(c, askKind) {
      var i = ixOf(c), p = G.players[i], rs = (!busy && !dealing) ? E.standings(G) : null, place = 0;
      if (rs) rs.forEach(function (r) { if (r.s === i) place = r.place; });
      if (!pv) pv = pileView();
      var need = G.over ? -1 : E.need(G)[0];
      var st = { v: 1, me: i, step: stepKey(), ph: dealing ? "deal" : G.phase, ask: askKind || null, over: G.over, winner: G.winner, ver: versionOf(O.version).name, n: n,
        ck: pv.ck, pile: pv, need: need, turn: need, auto: !!auto[c], slaps: !!O.slaps, canSlap: !!(O.slaps && E.canSlap(G, i)), out: !!p.out,
        my: { cnt: disp[i] != null ? disp[i] : G.h[i].length, place: place, hex: hex(i), name: p.name },
        pl: G.players.map(function (q, k) { var ck2 = colorOf(k); return { n: q.name, hex: hex(k), cnt: disp[k] != null ? disp[k] : G.h[k].length, out: !!q.out, cpu: !H.isPhone(ck2), away: H.isAway(ck2) }; }),
        stand: rs ? rs.map(function (r) { return r.s; }) : null, rule: slapLine(), ev: evLine, line: G.log.length ? G.log[G.log.length - 1].t : "" };
      if (askKind === "takeover" && G.chal) st.take = { by: nm(G.chal.s), left: G.chal.left, pile: G.pile.length };
      return st;
    }
    var pushT = 0;
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 120); }
    function viewNow() { pv = pileView(); }

    // ================= the link: ping / pong through the relay layer (a tiny pgs snapshot {ping:id}; the phone answers with api.view({pong, pt, sid})) =================
    var pingSeq = 0, pend = {}, lastPing = {};
    function linkOf(s) { return links[s] || (links[s] = ARB.newLink()); }
    function sendPing(c) {
      if (!H.isPhone(c) || !H.live()) return;
      var id = ++pingSeq, t = now(); pend[id] = { c: c, t: t }; lastPing[c] = t; stats.pings++;
      Object.keys(pend).forEach(function (k) { if (t - pend[k].t > 30000) delete pend[k]; });
      H.push(c, { v: 1, ping: id });
    }
    function pingAll() { SEATS.forEach(function (s) { if (H.isPhone(s.color)) sendPing(s.color); }); }
    function pingSoon(c) { if (now() - (lastPing[c] || 0) < 1200) return; setTimeout(function () { if (H.live()) sendPing(c); }, 60); }
    function onPong(c, d, t3) {
      var p = pend[d.pong]; if (!p || p.c !== c) return; delete pend[d.pong];
      var rtt = t3 - p.t, s = ixOf(c); if (s < 0 || !(rtt >= 0) || rtt > 20000) return;
      var theta = (d.pt != null && isFinite(d.pt)) ? d.pt - (p.t + t3) / 2 : null;   // phone clock - TV clock, as if the reply left at the middle of the round trip
      ARB.addSample(linkOf(s), { rtt: rtt, theta: theta, at: t3, sid: d.sid == null ? null : d.sid }); stats.pongs++;
    }
    function maxUplink() { var m = 0; SEATS.forEach(function (s, i) { if (H.isPhone(s.color) && links[i]) m = Math.max(m, ARB.uplinkOf(links[i])); }); return m; }
    var pingT = setInterval(function () { if (H.live() && !finished) pingAll(); }, 4000);
    setTimeout(pingAll, 400); setTimeout(pingAll, 900); setTimeout(pingAll, 1600);

    // ================= slaps: stamped, windowed, judged =================
    function clearCpu() { cpuT.forEach(clearTimeout); cpuT = []; }
    var col = ARB.collector({ windowMs: ARB.WINDOW_MS, onFlush: flushSlaps });
    function brainSlaps(s) { return !H.isHuman(colorOf(s)); }   // computers and away phones slap by the brain; a person's slap is their own tap
    function acceptSlap(s) { return !!(G && !G.over && !dealing && O.slaps && E.canSlapNow(G, s)); }
    /* a phone's slap message arrived (t = TV time on arrival) */
    function humanSlap(s, t, d) {
      stats.slapMsgs++; stats.slapLog.push({ s: s, at: epochNow(), pt: d.pt, ck: G.ck }); if (stats.slapLog.length > 80) stats.slapLog.shift();
      if (!acceptSlap(s) || col.has(s)) return false;
      var lk = linkOf(s), sid = d.sid == null ? null : d.sid;
      col.add({ s: s, at: t, pt: d.pt != null ? +d.pt : null, sid: sid, rtt: ARB.rttOf(lk), theta: ARB.thetaOf(lk, sid, t) });
      pingSoon(colorOf(s));
      return true;
    }
    function addCpuSlap(s, ms) { if (!acceptSlap(s) || col.has(s) || liveCount() === 0) return false; stats.cpuSlaps++; col.add({ s: s, at: now(), ms: ms }); return true; }
    /* the window is over: every valid slap goes to the engine at once (it sorts them; the earliest valid slap wins) */
    function flushSlaps(list) {
      if (!G || G.over || dealing || finished || !H.live()) return;
      if (busy) { col.requeue(list, 40); return; }
      var j = ARB.judge(list, ui.landAt), valid = j.valid.filter(function (x) { return E.canSlapNow(G, x.s); });
      j.stale.forEach(function (x) { stats.stale++; bannerNB("Too late", nm(x.s) + "'s slap was for the card before (no penalty)", sp(1000), "calm"); });
      if (!valid.length) { return; }
      if (liveCount() === 0) {   // a pile that was just taken: a straggler is "late" and free (the engine's LATE ms); a slap at nothing much later is ignored
        var won = G.won; valid = (won && !G.pile.length) ? valid.filter(function (x) { return x.ms <= won.ms + E.LATE; }) : [];
        if (!valid.length) return;
      }
      stats.batches++; var rec = { ck: G.ck, v0: Math.round(ui.landAt), v: valid.map(function (x) { return { s: x.s, ms: x.ms, how: x.how }; }), stale: j.stale.length };
      stats.batchLog.push(rec); if (stats.batchLog.length > 60) stats.batchLog.shift(); stats.lastBatch = rec;
      act({ t: "slaps", v: valid.map(function (x) { return { s: x.s, ms: x.ms }; }) });
    }
    /* the computers' slaps for the card that just landed: each reaction time from Brain.react() (or the committed Brain.pre() slap), counted from the landing */
    function planCpu() {
      clearCpu();
      var BR = EGg.Brain;
      if (!G || G.over || dealing || !O.slaps || liveCount() === 0 || !BR) return;
      G.players.forEach(function (p, s) {
        if (!brainSlaps(s) || !E.canSlapNow(G, s)) return;
        var ms = null, pre = ui.pre && ui.pre[s];
        if (pre != null) ms = pre; else { var r = null; try { r = BR.react(G, s); } catch (e) { r = null; } if (r && r.ms != null) ms = r.ms; }
        if (ms == null) return;
        var due = ui.landAt + ms - now(), ep = epoch;
        cpuT.push(setTimeout(function () { if (!H.live() || ep !== epoch) return; addCpuSlap(s, ms); }, Math.max(0, due)));
      });
      ui.pre = null;
    }
    function computePre() {
      var o = {}, BR = EGg.Brain; if (!BR || !BR.pre || !O.slaps) return o;
      G.players.forEach(function (p, s) { if (!brainSlaps(s)) return; var r = null; try { r = BR.pre(G, s); } catch (e) { r = null; } if (r && r.ms != null) o[s] = r.ms; });
      return o;
    }
    function epochNow() { return (window.performance && performance.timeOrigin) ? performance.timeOrigin + now() : Date.now(); }
    function landed() { ui.landAt = now(); stats.lands.push({ ck: G.ck, at: epochNow() }); if (stats.lands.length > 80) stats.lands.shift(); viewNow(); planCpu(); pushNow(); }   // the phones' pile view follows the TV at once (one relay trip); players are told to watch the TV, and the stimulus time is the TV's

    // ================= the turn: Play (a phone's ask), the computers paced, Auto, the House take-over, the clock =================
    function cpuMove(s) { var m = null; try { if (EGg.Brain && EGg.Brain.decide) m = EGg.Brain.decide(G, s); } catch (e) { m = null; } return m || E.defaultMove(G, s); }
    function machineMove(s) { var c = colorOf(s); if (H.isPhone(c) && auto[c] && !H.isAway(c)) { stats.autoPlays++; return E.defaultMove(G, s); } stats.cpuPlays++; return cpuMove(s); }
    function thinkOf(s) { var k = 1; try { if (EGg.Brain && EGg.Brain.think) k = EGg.Brain.think(G, s); } catch (e) { } return k || 1; }
    /* the least time a card stays alone: the game's pace, never under MIN_GAP_MS, plus the slowest phone's one-way delay (so a tap made in time arrives in time) */
    function holdFor(ms) { return Math.max(dl(ms), MIN_GAP_MS) + Math.round(maxUplink()); }
    function later(ep, fn, ms) {
      clearTimeout(timer);
      timer = setTimeout(function tick() {
        if (!H.live() || ep !== epoch || !G || G.over) return;
        if (busy) { timer = setTimeout(tick, 60); return; }
        if (col.pending()) { timer = setTimeout(tick, 40); return; }   // a slap window is always judged BEFORE the next card (on the card its maker saw)
        fn();
      }, Math.max(0, ms));
    }
    function cardDue(ms) { return Math.max(0, ui.landAt + holdFor(ms) - now()); }
    function closeAsk() { if (askOpen && askOpen.open) { askOpen.open = false; try { H.interrupt(askOpen.c); } catch (e) { } } }
    function openAsk(s, kind) {
      var c = colorOf(s), key = epoch + ":" + kind + ":" + s;
      if (askOpen && askOpen.open && askOpen.key === key) return;
      closeAsk();
      var me = { key: key, c: c, s: s, kind: kind, open: true }, ep = epoch; askOpen = me; stats.asks++;
      viewNow();
      var tk = kind === "takeover";
      H.hint(tk ? nm(s) + ": take over the challenge? Answer on your phone" : nm(s) + ": press Play on your phone");
      H.turn(c, phoneSt(c, kind), { title: tk ? "Take over the challenge?" : "Your card", sub: tk ? "The player to answer ran out of cards" : "Turn up your top card", timeoutMs: window.__egyptianTO || 0 }).then(function (r) {
        if (!H.live() || finished) return;
        me.open = false;
        if (ep !== epoch || !G || G.over) return;   // the table moved on (a slap): drive() has asked again
        var m = null;
        if (r && r.id === "play" && kind === "play") m = { t: "play", s: s };
        else if (r && r.id === "takeover" && kind === "takeover") m = { t: "takeover", s: s, yes: !!(r.data && r.data.yes) };
        if (m) { stats.phonePlays++; if (m.t === "takeover") { stats.takeovers++; act(m); } else later(ep, function () { if (E.need(G)[0] === s && G.phase === "play") act(m); else drive(); }, cardDue(CARD_MS * .8)); return; }
        drive();   // null: the phone is away now (it times out after 2 minutes), left, or switched Auto on: the computer plays this one
      });
    }
    function drive() {
      clearTimeout(timer);
      if (!G || busy || dealing || !H.live()) return;
      if (G.over) { finish(); return; }
      var s = E.need(G)[0], ph = G.phase, c = colorOf(s), ep = epoch;
      syncLite();
      if (ph === "play") {
        if (H.isHuman(c) && !auto[c]) { openAsk(s, "play"); return; }
        closeAsk();
        later(ep, function () { act(machineMove(s)); }, cardDue(CARD_MS * thinkOf(s)));
      } else if (ph === "collect") {
        closeAsk(); later(ep, function () { act({ t: "collect", s: s }); }, dl(COLLECT_MS));
      } else if (ph === "takeover") {
        if (H.isHuman(c) && !auto[c]) { openAsk(s, "takeover"); return; }
        closeAsk(); later(ep, function () { act(cpuMove(s)); }, dl(CARD_MS));
      }
    }
    async function act(m) {
      if (!G || busy || G.over || !H.live()) return false;
      busy = true; clearTimeout(timer);
      if (m.t === "play") { clearCpu(); ui.landAt = 0; ui.pre = computePre(); }
      else if (m.t === "collect" || m.t === "takeover") clearCpu();
      var r = E.apply(G, m);
      if (!r.ok) {
        busy = false;
        if (m.t !== "slaps" && m.s != null && !(H.isHuman(colorOf(m.s)) && !auto[colorOf(m.s)])) { var d = E.defaultMove(G, m.s); if (d && JSON.stringify(d) !== JSON.stringify(m)) return act(d); }
        drive(); return false;
      }
      epoch++; closeAsk();
      var BR = EGg.Brain;
      r.ev.forEach(function (e) {
        var t = null; try { t = BR && BR.talk ? BR.talk(G, e) : null; } catch (x) { t = null; }
        if (t && t.t) { say = { s: t.s, t: t.t, until: Date.now() + 2600 }; setTimeout(function () { if (G && H.live() && !dealing) updateSeats(); }, 2700); }
        if ((e.k === "slap" || e.k === "false") && e.s != null && !H.isPhone(colorOf(e.s))) { try { if (BR && BR.riskResult) BR.riskResult(G, e.s, e.k === "slap", e.n || 0); } catch (x) { } }
        stats.seen[e.k] = (stats.seen[e.k] || 0) + 1; stats.events.push(e.k); if (stats.events.length > 300) stats.events.splice(0, 150);
        if (e.k === "play") stats.plays++; else if (e.k === "slap") stats.slapWins++; else if (e.k === "false") stats.falses++; else if (e.k === "late") stats.lates++;
      });
      try { for (var i = 0; i < r.ev.length; i++) { if (!H.live()) return true; await animEvent(r.ev[i]); } }
      catch (err) { if (H.live()) { try { console.error(err); } catch (x) { } } }   // after a Back to the menu the screen is gone: not an error
      if (!H.live()) return true;
      busy = false; viewNow(); sync(); pushNow();
      if (keepNow()) H.turnDone();   // a card boundary: the card and everything it caused is drawn (kept only when no slap window is open)
      drive();
      return true;
    }
    /* brief 79: the table as it stands is a safe place to save: no card is flying, no deal, no open slap window (its slaps are not kept) and no test rig has moved cards aside */
    function keepNow() {
      if (!H.live() || finished || dealing || busy || !G || G.over || G.aside || col.pending()) return false;
      egLast = packSave(G); stats.saves++; return true;
    }
    // the House Time limit's clock: the engine adds the play time and ends the game at the bell
    function startClock() {
      var last = Date.now(); clockMs = 0;
      clockT = setInterval(function () {
        if (!H.live() || finished || !G || G.over || dealing) { last = Date.now(); return; }
        var t = Date.now(), dt = t - last;
        if (document.hidden) { last = t; return; }
        if (!O.timeLimit) { last = t; return; }
        clockMs += 0;   // (the displayed clock is G.ms; clockMs only holds the part not yet sent)
        if (busy) { chips(); return; }
        if (dt >= 1000) { last = t; var r = E.apply(G, { t: "clock", ms: Math.min(dt, 600000) }); if (r.ok && G.over) { stats.events.push("bell"); busy = false; sync(); pushNow(); drive(); } else { keepNow(); chips(); } }
        else chips();
      }, 500);
    }

    // ================= the events, in order (what the engine did, as the table shows it) =================
    async function animEvent(e) {
      var el, i;
      switch (e.k) {
        case "play": {
          var s = e.s; setCount(s, Math.max(0, disp[s] - 1)); renderRail();
          H.sfx("card");
          el = newCard(e.id, false, stackPose(s)); pushLive(el, e.id);
          var m = pm.live.length, idx = pm.live.length - 1;
          pm.live.forEach(function (x, j) { if (x.el !== el) { x.el.style.zIndex = 20 + j; move(x.el, fanPose(j, m), sp(200)); } });
          el.style.zIndex = 20 + idx;
          await Promise.all([move(el, fanPose(idx, m), sp(300), { lift: true }), flipUp(el, e.id, sp(300))]);
          pm.dead.forEach(function (d, j) { move(d, deadPose(j, m), sp(140)); });
          pinfo(); chips();
          landed();
          return;
        }
        case "answered": ui.ans = e; return;
        case "challenge": {
          var pre = ui.ans ? nm(ui.ans.s) + " answers " + nm(ui.ans.by) + ". " : ""; ui.ans = null;
          chalChip(); updateSeats();
          H.sfx("turn");
          bannerNB(faceWord(e.id) + "!", pre + nm(e.s) + " challenges " + nm(e.to) + ": " + plural(e.n, "chance"), sp(1500));
          return;
        }
        case "chance": chalChip(); bannerNB(e.left + (e.left === 1 ? " chance left" : " chances left"), nm(e.s) + " plays a number card", sp(900), "calm"); return;
        case "failed":
          chalChip();
          bannerNB("Challenge won", nm(e.s) + (e.ranOut ? " wins the pile: " + nm(e.by) + " ran out of cards" : " wins the pile: nobody answered"), sp(1300));
          return;
        case "stop": bannerNB("Stopped!", nm(e.s) + "'s 10 stops " + nm(e.by) + "'s Jack", sp(1200), "calm"); return;
        case "reverse": bannerNB("Order reversed", "A joker turns the order of play around", sp(1200), "calm"); return;
        case "empty": updateSeats(); return;
        case "void": bannerNB("Challenge void", nm(e.s) + " is out, so the challenge ends", sp(1200), "calm"); return;
        case "ask": bannerNB("Take over?", nm(e.s) + " may finish " + nm(e.by) + "'s challenge (" + plural(e.left, "chance") + " left)", sp(1200), "calm"); return;
        case "takeover": bannerNB(e.yes ? "Taking over" : "Passed", e.yes ? nm(e.s) + " takes over the challenge" : nm(e.s) + " lets " + nm(G.chal ? G.chal.s : e.s) + " have the pile", sp(1100), "calm"); return;
        case "lastChance": H.sfx("bell"); bannerNB("Last chance!", nm(e.s) + " turns " + e.n + " more cards: slap to get back in", sp(1500)); return;
        case "nocards": bannerNB("No cards left", nm(e.s) + " takes the pile", sp(1100), "calm"); return;
        case "slap": {
          hitCards(e.pat && e.pat.idx, true);
          H.sfx(e.pat && e.pat.k === "triple" ? "conquer" : "bump"); flash();
          await banner(E.patText(e.pat) + "!", nm(e.s) + " slaps in " + e.ms + " ms and takes " + nPhrase(e.n) + (e.back ? " · back in the game!" : ""), sp(1050));
          return;
        }
        case "late": bannerNB("Too late", nm(e.s) + "'s hand landed on the winner's (no penalty)", sp(1000), "calm"); return;
        case "false": {
          if (e.ignored) { bannerNB("Slap ignored", nm(e.s) + " has no cards, so nothing happens", sp(1100), "calm"); return; }
          if (e.strike) { H.sfx("pay"); bannerNB("Strike " + e.strike, nm(e.s) + " slapped with no cards", sp(1200), "bad"); return; }
          if (e.to != null) { H.sfx("pay"); seatEls[e.s].classList.add("is-bad"); bannerNB("False slap!", nm(e.s) + " slaps wrongly: " + nm(e.to) + " picks up the pile", sp(1300), "bad"); setTimeout(function () { if (seatEls[e.s]) seatEls[e.s].classList.remove("is-bad"); }, sp(1300)); return; }
          if (e.ids && e.ids.length) {
            H.sfx("pay"); seatEls[e.s].classList.add("is-bad");
            bannerNB("False slap!", nm(e.s) + " burns " + nPhrase(e.ids.length) + " under the pile", sp(1300), "bad");
            await burnFlight(e.s, e.ids);
            seatEls[e.s].classList.remove("is-bad");
          } else bannerNB("False slap!", nm(e.s) + " slapped with nothing to slap", sp(1100), "bad");
          return;
        }
        case "take": {
          hitCards(null, false);
          if (e.why === "challenge") bannerNB(nm(e.s) + " collects", nm(e.s) + " wins the challenge and takes " + nPhrase(e.n), sp(1300));
          else if (e.why === "penalty") { /* the false-slap banner just before this already says who picks the pile up */ }
          else if (e.why !== "slap") bannerNB(nm(e.s) + " takes the pile", nPhrase(e.n), sp(1100), "calm");
          seatEls.forEach(function (se, q) { se.classList.toggle("is-win", q === e.s); });
          await sweep(e.s, e.n);
          seatEls.forEach(function (se) { se.classList.remove("is-win"); });
          chalChip();
          return;
        }
        case "out": {
          H.sfx("lose"); seatEls[e.s].classList.add("is-out");
          var why = ({ false: "slapped with no cards", strikes: "has 3 strikes", five: "slapped wrongly on too many cards in a row", three: "made a third wrong slap" })[e.why] || "is out";
          bannerNB(nm(e.s) + " is out", nm(e.s) + " " + why, sp(1400), "bad");
          if (e.ids && e.ids.length) await burnFlight(e.s, e.ids);
          setCount(e.s, 0); renderRail();
          return;
        }
        default: return;
      }
    }

    // ================= the phones' own messages: Slap, the pong, the Auto switch =================
    H.onView(function (c, d) {
      var t = now(); stats.views++;
      if (!d || typeof d !== "object" || !G) return;
      var s = ixOf(c); if (s < 0) return;
      if (d.pong != null) { onPong(c, d, t); return; }
      if (d.slap) { humanSlap(s, t, d); return; }
      if (d.auto != null) { auto[c] = !!d.auto; if (auto[c]) closeAsk(); syncLite(); H.push(c, phoneSt(c, null)); if (auto[c]) H.toast(H.name(c) + " turned on Auto"); if (!busy && !dealing && !G.over) drive(); }
    });
    H.onReconnect(function () { stats.reconnects++; pushNow(); pingAll(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) { G.players[i].human = true; G.players[i].name = H.name(c); } auto[c] = false; names(); syncLite(); H.push(c, phoneSt(c, null)); sendPing(c); if (!busy && !dealing && !G.over) drive(); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c); auto[c] = false;
      if (i >= 0) { G.players[i].human = H.isPhone(c); G.players[i].name = H.name(c); G.players[i].skill = H.isPhone(c) ? null : H.skill(c); delete links[i]; }
      closeAsk(); names(); sync(); pushNow(); if (!busy && !dealing && !G.over) drive();
    });
    H.onEnd(function () { clearInterval(pingT); clearInterval(clockT); clearTimeout(timer); clearTimeout(pushT); clearCpu(); col.clear(); window.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); });
    function onResize() { if (!G) return; if (!busy && !dealing) { if (layout()) { renderPile(); } } }
    window.addEventListener("resize", onResize);

    // the Victory in the same order as E.standings (the host sorts: winner, then s, bigger first)
    H.standings(function () {
      return E.standings(G).map(function (r) { var p = G.players[r.s]; return { name: p.name, color: hex(r.s), v: r.out ? "Out" : nPhrase(r.cards), s: [n - r.place], win: r.s === G.winner, k: r.s }; });
    });
    stats.sync = function () { if (!busy && !dealing) { layout(); viewNow(); sync(); pushNow(); } };   // tests: redraw after they set up the table
    /* tests: set the table (E._rig: h [[ids top first]...], pile, pd, by, turn, chal), redraw it and let the turn start from it. */
    stats.rig = function (r) {
      if (busy || dealing) return false;
      clearTimeout(timer); clearCpu(); col.clear(); closeAsk(); E._rig(G, r); epoch++; ui.landAt = now(); stats.lands.push({ ck: G.ck, at: epochNow(), rig: true }); viewNow(); layout(); sync(); pushNow(); drive(); return true;
    };
    stats.bell = function (ms) { return act({ t: "clock", ms: ms || 600000 }); };   // tests: ring the Time-limit bell
    stats.rtt = function (c) { var i = ixOf(c); return links[i] ? ARB.rttOf(links[i]) : null; };
    stats.state = function () { return { busy: busy, dealing: dealing, epoch: epoch, phase: G.phase, turn: G.turn, ck: G.ck, live: liveCount(), over: G.over, landAt: ui.landAt, pending: col.pending(), ask: askOpen && askOpen.open ? askOpen.kind + ":" + askOpen.s : null }; };

    // ================= the deal: who deals (the first-player show), then the cards one at a time. OK skips the deal =================
    var skipDeal = false;
    function onKey(ev) { if (dealing && (ev.key === "Enter" || ev.key === " " || ev.keyCode === 13 || ev.keyCode === 23)) { skipDeal = true; ev.preventDefault(); ev.stopPropagation(); } }
    document.addEventListener("keydown", onKey, true);
    async function dealAnim() {
      var seq = E.dealSeq(G), flights = [], len = seq.length, deck = newCard(null, false, midPose()), left = len, i;
      if (!calm()) {
        for (i = 0; i < len; i++) {
          if (!H.live()) return;
          if (skipDeal) break;
          var s = seq[i], el = newCard(null, false, midPose());
          (function (el2, s2) { flights.push(move(el2, stackPose(s2), sp(260)).then(function () { el2.remove(); if (!skipDeal && H.live()) setCount(s2, disp[s2] + 1); })); })(el, s);
          left--; if (left === 0) deck.remove();
          if (i % (len > 60 ? 8 : 4) === 0) H.sfx("deal");
          await wait(len > 60 ? Math.max(8, Math.round(2400 / len)) : len > 40 ? 40 : 60);
        }
        await Promise.all(flights);
      } else await wait(700);
      if (!H.live()) return;
      if (deck.parentNode) deck.remove();
      $("egtCards").querySelectorAll(".ecard").forEach(function (x) { x.remove(); });
      dealing = false; stats.dealing = false;
      disp = G.players.map(function (p, s) { return G.h[s].length; }); viewNow(); sync(); pushNow();
    }
    async function finish() {
      if (finished) return; finished = true; stats.finished = true;
      clearTimeout(timer); clearCpu(); col.clear(); closeAsk();
      try { if (EGg.Brain && EGg.Brain.finish) EGg.Brain.finish(G); } catch (e) { }
      busy = false; viewNow(); sync(); pushNow();
      var w = G.winner >= 0 ? nm(G.winner) : "Nobody", c = G.winner >= 0 ? G.h[G.winner].length : 0;
      var why = G.why === "all" ? w + " has every card (" + G.total + ")." : G.why === "triple" ? w + " slapped a triple and wins the game." : G.why === "time" ? "At the bell, " + w + " has the most cards (" + c + ")." : G.why === "cap" ? "The table calls it: " + w + " has the most cards (" + c + ")." : w + " wins.";
      var fast = null; G.players.forEach(function (p, s) { if (p.st.fastest && (!fast || p.st.fastest < fast.ms)) fast = { s: s, ms: p.st.fastest }; });
      $("egtStat").textContent = w + " wins!"; H.status(esc(w + " wins!")); H.hint("Game over"); H.sfx("win");
      await banner(w + " wins!", why + (fast ? " Fastest slap: " + nm(fast.s) + ", " + fast.ms + " ms." : ""), dl(1800), "win");
      if (!H.live()) return;
      H.over(w, [[G.stats.plays === 1 ? "card played" : "cards played", G.stats.plays], [G.stats.slaps === 1 ? "slap won" : "slaps won", G.stats.slaps], ["biggest pile", G.stats.biggest]]);   // brief 104: the solo page's facts
      var eg = $("egt"); if (eg) { eg.classList.add("is-over"); setTimeout(function () { if (H.live() && layout()) renderPile(); }, 60); }   // the host adds New Game under the hint bar
    }

    // ---- start: the table, who goes first, the deal, then the turns ----
    buildSeats();
    await H.sleep(30);   // the table is laid out on screen first
    if (resumed) {   // a continued game: no first-player show and no deal; the table is drawn as it was saved and the turns go on
      layout(); disp = G.players.map(function (p, s) { return G.h[s].length; });
      ui.landAt = now(); stats.lands.push({ ck: G.ck, at: epochNow(), resumed: true });
      viewNow(); sync(); pushNow(); pingAll(); startClock();
      H.hint("Players: slap on your phones");
      if (keepNow()) H.turnDone();   // the first save of a continued game keeps its seats and rules at once
      planCpu(); drive();
      return;
    }
    dealing = true; stats.dealing = true;
    layout(); disp = G.players.map(function () { return 0; }); G.players.forEach(function (p, s) { setCount(s, 0); }); renderPile(); updateSeats(); renderRail(); renderLog(); chips();
    $("egtStat").textContent = statusLine(); H.status(esc(statusLine())); H.hint("Press OK to skip the deal");
    viewNow(); pushNow(); pingAll();
    var B = BG(), fp = E.firstPlayer(G);
    if (fp.mode === "card" && B && B.firstPlayer) {
      await H.first({ mode: "card", eyebrow: fp.rule === "straws" ? "Who starts?" : "Who deals?", title: fp.title, players: H.fpPlayers(), rounds: fp.rounds, winner: fp.winner,
        face: function (v) { return C.faceHTML(v); }, back: C.backHTML(), label: function (v) { return E.cardName(v); }, result: function () { return fp.result; } }, colorOf(fp.first), colorOf(fp.dealer));
    }
    if (!H.live()) return;
    await dealAnim();
    if (!H.live()) return;
    startClock();
    H.hint("Players: slap on your phones");
    if (keepNow()) H.turnDone();   // the dealt table, before the first card, is kept too
    drive();
  }

  P.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true,
    saveKit: { gv: SAVEV, pack: packSave, unpack: unpackSave, text: textOf, convertOld: null, KEY: null, defaults: defaults, eff: eff }   // brief 79: the pure save pieces (the node tests use them; the host ignores this key)
  });
})();
