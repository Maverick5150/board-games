/* MOTOCROSS WAR in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js; the phones:
   games/mxwar-phone.js).
   SAME GAME, SAME ENGINE: the rules are the phone game's own files, loaded by the registry line (../mxwar/data/index.js, race.js, round.js,
   season.js, brain.js, art.js, track.js), and every season file comes on demand from ../mxwar/data/<sid>.js exactly as mxwar/game.js
   loadSeason() does. Nothing of the engine is copied here: a rule or data fix on the phone side reaches Party by itself.
   - The lobby: the series (Supercross / Motocross / SMX Playoffs) and the season year (BGUI.picker with the BIG PREVIEW of the highlighted
     season: its track drawn big, its year and series, its calendar and its top riders), Real / Half length, the War version and the phone
     game's house rules, Fill the gate, the rounds that paid no points, the races without phones, Continue the saved season.
   - The sign-up (the first screen after Start): every phone is a rider: its name (the phone's BGUI.names name), a number free that season
     (the season's real riders keep theirs; two phones never share one; the phone shows the taken numbers) and a team (the makes that
     season raced). The host's computer seats sign up as riders too (their fresh random names, the robot badge). The rest of the field
     is that season's real riders, exactly as the phone game fills it (season.js); the heats are balanced by team by the engine (round.js).
   - The race: the starting gate (War has no first player: race.js firstPlayer is the gate show), the holeshot (the first lap's winner),
     every lap one War flip on every phone at once (queued until the leader starts the lap, as on the phone game; a phone that is late
     at the line is flipped for after a grace), the timing tower (places 1..N, the plate in the team colour, the card each rider turned
     this lap, the cards held, the gap), the war in a SMALL WINDOW IN THE CORNER (3 down + the 4th up), crashes (a lost double war =
     down and remount, a lost triple war = out) and the yellow flag, the red plate on the points leader, the white and checkered flags.
   - After each race: the results (who advances, the points); after each round: the PODIUM (1st, 2nd, 3rd) and the season standings
     (places 1..N, never shared); at the end of the season: the champion's podium and the Victory (H.standings + H.over).
   - The race view is created and driven through ONE adapter (raceView below): the 3D race (mxwar/race3d.js, the phone game's own view, mxlive
     2026-10-18) draws the race on the TV wherever WebGL2 works, at the FIRE TV quality by default (the TV; a device's own Graphics choice in the phone
     game's Menu wins); it rides THE race clock of the time model, which mxwar/track.js keeps in model mode (the 2D track: the clock, the events, and the
     fallback drawing: no WebGL2, Graphics = Classic 2D, a lost GPU, a device too slow for 3D). The phones stay controllers (their YOU card and timing list).
   - Save and quit / Continue last game (brief 120): the host's one saved game (H.saveable, firestick/partysave.js), kept after every race, at every
     screen between races, about every 12 s of a race and at the moment the player asks; SAVE below packs and checks it. People get their own riders
     back by name, a missing person's rider is ridden by the computer until he joins, a new person may take a computer's rider (openSeats). The old
     private autosave ("party-mxwar-live", the same number of riders only) is moved over once. A phone that reloads gets its view back (onReconnect);
     a phone that leaves is ridden by the computer (Auto) and gets it back by Take over or the host's invite.
   - mxtime (the CEO, 2026-10-17: "the cards decide REAL lap times"): the TV is the authority. Every battle is one lap with real seconds (mxwar/time.js);
     the track rides the race clock (track.js model mode), the timing tower lists every rider live with the gap in seconds and the last lap, the log says
     what a lap was worth to each phone's rider, and every phone gets the same standings (all riders, gaps, laps down) and its YOU readout in its snapshot
     (phoneSt: race.tw, race.you), computed here from G.tm: a phone never recomputes a lap. */
(function () {
  "use strict";
  var P = window.PartyGames, MX = window.MXWar, IDX = window.MXWarIndex;
  if (!P || !MX || !MX.Season || !MX.Race || !MX.Round || !MX.Art || !IDX) return;
  var S = MX.Season, RC = MX.Race, RD = MX.Round, BR = MX.Brain || null, A = MX.Art;
  var DATA = window.MXWarData = window.MXWarData || {};
  var ID = "mxwar", OLDKEY = "party-mxwar-live", SAVEV = 1;   /* OLDKEY: the private autosave of the versions before brief 120 (read once: SAVE.adopt); SAVEV: the format of what the host keeps for this game */
  var LONG = { sx: "AMA Supercross", mx: "AMA Pro Motocross", smx: "SuperMotocross Playoffs" };
  var SHORTS = { sx: "Supercross", mx: "Motocross", smx: "SMX Playoffs" };
  /* the rules a new Party season starts with: the CEO's FIVE changes from Three-card War (his War rules screen, 2026-12-20; the same as mxwar/game.js DEF_WAR): out of
     cards in a war = you lose, Jokers shuffled in and wild, Deuces wild, Aces wild. STD_WAR is Three-card War as published: only what the lobby counts the changes against */
  var STD_WAR = { version: "three", onlyTied: true, outLoses: false, noDown: false, deucesWild: false, acesWild: false, jokersWild: false, wildAs: "top", form: false, real: "real", fg: "on", cards: "auto" };
  var DEF_WAR = { version: "three", onlyTied: true, outLoses: true, noDown: false, deucesWild: true, acesWild: true, jokersWild: true, wildAs: "top", form: false, real: "real", fg: "on", cards: "auto" };   /* (real: "Real riders' strength", brief 65/77, as mxwar/game.js: Realistic for a new season, not counted as a changed War rule) */
  function BG() { return window.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ord(n) { var t = n % 100; return n + ((t >= 11 && t <= 13) ? "th" : (["th", "st", "nd", "rd"][n % 10] || "th")); }
  function listNames(a) { return a.length <= 2 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
  function reduced() { var B = BG(), h = document.documentElement; return h.getAttribute("data-motion") === "reduce" || h.getAttribute("data-effects") === "reduced" || !!(B && B.reducedMotion && B.reducedMotion()) || document.hidden; }
  function setFocus(el) { var B = BG(); if (!el) return; if (B && B.focus && B.focus.enabled && B.focus.set) B.focus.set(el); else try { el.focus({ preventScroll: true }); } catch (e) { } }
  function warWordP(n) { return n === 2 ? "Double war" : n === 3 ? "Triple war" : "War x" + n; }
  var RNAME = { 11: "Jack", 12: "Queen", 13: "King", 14: "Ace", 15: "Joker" };
  function rankPlural(r) { return r === 15 ? "Jokers" : r === 6 ? "6s" : RNAME[r] ? RNAME[r] + "s" : r + "s"; }
  function fmtDate(s) { try { var d = new Date(s + "T12:00:00"); if (isNaN(d)) return s || ""; return d.toLocaleDateString([], { month: "short", day: "numeric" }); } catch (e) { return s || ""; } }

  /* ---------- the game's look: icons, stage motifs and music (the same as mxwar/game.js registers on its own page) ---------- */
  var GLYPHS = {
    helmet: '<path d="M4 14a8 8 0 0 1 16-1.5V15h-6.5L12 18H6.5A2.5 2.5 0 0 1 4 15.5z"/><path d="M13.5 12.5H20"/><path d="M8 8.5l3 1"/>',
    wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v5.8M12 14.2V20M4 12h5.8M14.2 12H20"/>',
    checkflag: '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/><path d="M9 4v8M13 4v8M5 8h11"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "helmet"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["helmet", "wheel", "checkflag", "helmet"] });
    } catch (e) { }
  })();
  if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle(ID))) {
    try {
      Sound.addStyle(ID, { scales: ["mixo", "minor", "dorian"], bpm: [132, 156], swing: 0, sev: true, leadVol: 0.08, waves: ["sawtooth", "square", "square"], bassKind: "pulse",
        progs: [[0, 6, 3, 4], [0, 3, 4, 4], [0, 5, 6, 4], [0, 4, 6, 5], [0, 3, 6, 4], [0, 6, 4, 3], [0, 4, 3, 0], [0, 5, 3, 4]],
        bridge: [[3, 4, 5, 5], [6, 5, 4, 4], [3, 6, 4, 4], [5, 4, 3, 4]],
        rhythms: [[1, 1, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 1, 0, 1, 1, 0, 1], [1, 0, 1, 0, 1, 1, 1, 1]],
        chordSteps: [0, 4, 7],
        drums: [{ kick: [1, 0, 0, 1, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.09, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.035 }, { kick: [1, 0, 1, 0, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 1, 0], sv: 0.08, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.04 }, { kick: [1, 1, 0, 0, 1, 0, 1, 0], snare: [0, 0, 1, 1, 0, 0, 1, 1], sv: 0.07, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.04 }],
        titles: ["Gate Drop", "Holeshot Highway", "Whoop Section", "Last Chance Qualifier", "Main Event Lights", "Berm Burner", "Thirty Seconds to Gate", "Checkered at Midnight", "Two-Stroke Thunder", "Podium Spray"] },
        { wave: "sawtooth", reg: -1 });
    } catch (e) { }
  }

  /* ---------- the season files: one per year, on demand (the same path rule as mxwar/game.js loadSeason, from firestick/) ---------- */
  var loading = {}, trkLoad = {};
  /* brief 119: the season's own Supercross tracks (mxwar/data/tracks-<season>.js) come with the season's file, as on the phone page (mxwar/game.js loadTracks): none, or one that does not load = the template, never an error */
  function loadTracks(id) {
    if (MX.Class) id = MX.Class.baseId(id) || id;   /* a smaller-class season rides its premier twin's tracks */
    var f = null; try { f = MX.Layouts && MX.Layouts.trackFile ? MX.Layouts.trackFile(id) : null; } catch (e) { f = null; }
    if (!f || (window.MXWarTracksSX && window.MXWarTracksSX[id])) return Promise.resolve();
    if (!trkLoad[id]) trkLoad[id] = new Promise(function (res) {
      var s = document.createElement("script"), t = setTimeout(res, 6000); s.src = "../mxwar/" + f; s.async = true;
      s.onload = function () { clearTimeout(t); res(); }; s.onerror = function () { clearTimeout(t); delete trkLoad[id]; s.remove(); res(); };
      document.head.appendChild(s);
    });
    return trkLoad[id];
  }
  function loadSeason(id) {
    var tr = loadTracks(id), withTracks = function (D) { return tr.then(function () { return D; }); };
    if (DATA[id]) return withTracks(DATA[id]);
    return seasonFile(id).then(withTracks);
  }
  function seasonFile(id) {
    if (loading[id]) return loading[id];
    loading[id] = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = "../mxwar/data/" + id + ".js"; s.async = true;
      s.onload = function () { if (DATA[id]) res(DATA[id]); else { delete loading[id]; rej(new Error("no data")); } };
      s.onerror = function () { delete loading[id]; s.remove(); rej(new Error("could not load the " + id + " season")); };
      document.head.appendChild(s);
    });
    return loading[id];
  }
  function seasonsOf(series) { if (MX.Class) return MX.Class.years(IDX, series, "p");   /* both classes race every day (brief DAY): the year list is the premier class only */ return IDX.seasons.filter(function (s) { return s.series === series; }).sort(function (a, b) { return b.year - a.year; }); }
  function seasonInfo(id) { return IDX.seasons.filter(function (s) { return s.id === id; })[0] || null; }
  function progWords(F) {
    if (!F) return "";
    var parts = [];
    if (F.direct) parts.push("the top " + F.direct + " seeds straight to the motos");
    F.qual.forEach(function (s) {
      var t = (s.races > 1 ? s.races + " " + s.label.toLowerCase() + (/s$/.test(s.label) ? "" : "s") + " of " + s.size : (s.label === "LCQ" ? "an LCQ of " + s.size : "a " + s.label.toLowerCase() + " of " + s.size));
      if (s.toMain) t += ", the top " + s.toMain + (s.races > 1 ? " of each" : "") + " to the " + (F.finals.kind === "moto" ? "motos" : F.finals.label);
      parts.push(t);
    });
    var f = F.finals;
    parts.push(f.kind === "moto" ? (f.races > 1 ? f.races + " motos with a " + f.size + "-rider gate" : "one moto with a " + f.size + "-rider gate") : (f.races > 1 ? f.races + " " + f.label.toLowerCase() + "s of " + f.size : "a " + f.size + "-rider " + f.label));
    return parts.join("; ");
  }
  function pointsWords(F) { if (!F || !F.table) return ""; var t = F.table, n = t.filter(function (x) { return x > 0; }).length; return "Points " + t.slice(0, 3).join("-") + "... down to the " + ord(n) + (F.pointsOn === "overall" ? " (paid on the night's overall)" : F.finals.kind === "moto" ? " (in every moto)" : "") + "."; }
  /* the makes a season raced (the sign-up's teams): its riders' bikes, most riders first; the modern makes when the data has none */
  function makesOf(D) {
    var cnt = {}, out = [];
    ((D && D.riders) || []).forEach(function (r) { var b = r.bike; if (!b || b === "Privateer") return; cnt[b] = (cnt[b] || 0) + 1; });
    Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); }).forEach(function (b) { out.push(b); });
    return out.length ? out : A.MODERN.slice();
  }

  /* ---------- the CSS (scoped by html[data-pgame="mxwar"]) ---------- */
  var Q = 'html[data-pgame="mxwar"] ';
  var CSS = [
    /* plates, makes and cards (as mxwar/index.html) */
    Q + ".mx-mk{display:inline-flex;align-items:center;flex:none;padding:.05rem .4rem;border-radius:var(--r-xs);font:var(--fw-caps) var(--fs-micro)/1.25 var(--font-ui);letter-spacing:.02em;color:var(--mk-ink,#fff);background:var(--mk,#3a3a44);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);white-space:nowrap}",
    Q + ".mx-pl{display:inline-grid;place-items:center;flex:none;min-width:2.6em;padding:.1rem .3rem .1rem .55em;border-radius:var(--r-xs);font:800 var(--fs-micro)/1.1 var(--font-ui);font-variant-numeric:tabular-nums;color:#121216;background:#f4f1e8;box-shadow:inset .3em 0 0 var(--mk,#3a3a44),inset 0 0 0 1px rgba(0,0,0,.4)}",
    Q + ".mx-pl.is-red{color:#fff;background:#c8101c;box-shadow:inset .3em 0 0 var(--mk,#3a3a44),inset 0 0 0 1px rgba(255,255,255,.35),0 0 0 1px rgba(200,16,28,.55)}",
    Q + ".mx-pl.is-gen{font-style:italic}",
    Q + ".mx-card{width:var(--cw);height:calc(var(--cw) * 1.4);perspective:60rem}",
    Q + ".mx-ci{position:relative;width:100%;height:100%;transform-style:preserve-3d}",
    Q + ".mx-cf," + Q + ".mx-cb{position:absolute;inset:0;border-radius:calc(var(--cw) * .1);backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 .3rem .8rem rgba(0,0,0,.5)}",
    Q + ".mx-cf{background:linear-gradient(180deg,#fffdf7,#ece2cb);color:#1d1a24;transform:rotateY(0deg)}",
    Q + ".mx-cf.is-red{color:#b3202a}",
    Q + ".mx-card:not(.is-up) .mx-cf{transform:rotateY(180deg)}",
    Q + ".mx-card:not(.is-up) .mx-cb{transform:rotateY(0deg)}",
    Q + ".mx-card.is-up .mx-cb{transform:rotateY(-180deg)}",
    Q + ".mx-cb{background:repeating-conic-gradient(#1d1b22 0 25%,#34313b 0 50%) 0 0/calc(var(--cw) * .22) calc(var(--cw) * .22);box-shadow:inset 0 0 0 calc(var(--cw) * .05) #2a2730,inset 0 0 0 calc(var(--cw) * .065) #c99f5e,0 .3rem .8rem rgba(0,0,0,.5)}",
    Q + ".mx-ck{position:absolute;left:calc(var(--cw) * .07);top:calc(var(--cw) * .05);display:grid;justify-items:center;line-height:1}",
    Q + ".mx-ck.is-b{left:auto;top:auto;right:calc(var(--cw) * .07);bottom:calc(var(--cw) * .05);transform:rotate(180deg)}",
    Q + ".mx-ck b{font:800 max(var(--fs-micro), calc(var(--cw) * .26))/1 var(--font-ui);letter-spacing:-.02em}",
    Q + ".mx-ck svg{width:max(.7rem, calc(var(--cw) * .17));height:max(.7rem, calc(var(--cw) * .17))}",
    Q + ".mx-cs{position:absolute;left:50%;top:50%;width:calc(var(--cw) * .48);height:calc(var(--cw) * .48);transform:translate(-50%,-50%)}",
    Q + ".mx-cf.is-jk .mx-cs{color:#c99f5e}",
    Q + ".mx-card.is-win .mx-cf{box-shadow:0 0 0 3px #f0d48a,0 0 0 5px #0b0a12,0 .5rem 1.2rem rgba(0,0,0,.6)}",
    Q + ".mx-card.is-empty .mx-cb," + Q + ".mx-card.is-empty .mx-cf{background:rgba(0,0,0,.25);box-shadow:inset 0 0 0 2px rgba(231,202,144,.28)}",
    Q + ".mx-card.is-empty .mx-cf > *{display:none}",
    Q + ".mx-tw__c{justify-self:center;display:inline-flex;align-items:center;gap:.1rem;min-width:2.2rem;justify-content:center;padding:.12rem .25rem;border-radius:.3rem;font:800 var(--fs-micro)/1 var(--font-ui);color:#1d1a24;background:#f3ead6}",
    Q + ".mx-tw__c.is-red{color:#b3202a}",
    Q + ".mx-tw__c:empty{visibility:hidden}",
    Q + ".mx-tw__c svg{width:.75em;height:.75em}",
    /* the lobby: the season row (its picture, the year big), the series and length segments, the preview in the picker */
    Q + ".mxp-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}",
    Q + ".mxp-seg--2{grid-template-columns:repeat(2,minmax(0,1fr))}",
    Q + "#players .bg-seatcard.is-out{display:none}",   /* (16 seats: only the taken ones and the computers) */
    Q + ".mxp-gh{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:1rem;width:100%;margin:0;padding:.7rem 1rem;text-align:left;border-radius:var(--r-lg);background:var(--panel-fill);box-shadow:var(--panel-edge),var(--elev-1)}", Q + ".mxp-gh .mxp-chev{transition:transform .18s ease}", Q + ".mxp-gh[aria-expanded=true] .mxp-chev{transform:rotate(90deg)}",
    Q + ".mxp-gs{display:grid;gap:.75rem;margin-top:.75rem;min-width:0}", Q + ".mxp-gb{display:grid;gap:.6rem;min-width:0;padding:.25rem .25rem 1rem}", Q + ".mxp-gb[hidden]," + Q + ".mxp-gs[hidden]," + Q + ".mxp-out[hidden]," + Q + ".mxp-shut{display:none !important}", Q + "#svbar [data-a=std]," + Q + "#pmRulesBtn{display:none}", Q + ".mxp-gh.mxp-get{background:linear-gradient(90deg,#1d5fb8,#27408f)}", Q + ".mxp-set>.mxp-sett{min-height:4rem}",
    Q + ".mxp-year{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:1rem;width:100%;margin-top:1.5rem;text-align:left}",
    Q + ".mxp-ythumb{position:relative;display:block;width:9rem;height:5.4rem;border-radius:var(--r-md);overflow:hidden;background:#140f0c;box-shadow:inset 0 0 0 1px rgba(231,202,144,.35)}",
    Q + ".mxp-ythumb svg{position:absolute;inset:0;width:100%;height:100%}",
    Q + ".mxp-ythumb b{position:absolute;left:.4rem;bottom:.25rem;font:400 var(--fs-2xl)/1 var(--font-display);color:var(--gold-100);text-shadow:0 1px 3px #000}",
    Q + ".mxp-chev{display:inline-flex;width:1.4rem;height:1.4rem;color:var(--gold-200)}",
    Q + ".mxp-lseg{margin-top:1.5rem}",
    ".mx-pv{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr);width:100%;height:100%;overflow:hidden;border-radius:var(--r-md);color:var(--text-1);background:linear-gradient(180deg,#1a1620,#100d14);font-size:var(--pv-fs,12px)}",
    ".mx-pv__band{position:relative;display:flex;align-items:flex-end;gap:.6em;min-height:5.2em;padding:.5em .8em .45em;overflow:hidden}",
    ".mx-pv__art{position:absolute;inset:0;z-index:0}",
    ".mx-pv__art svg{display:block;width:100%;height:100%}",
    ".mx-pv__band::after{content:'';position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(16,13,20,0) 25%,rgba(16,13,20,.92))}",
    ".mx-pv__y{position:relative;z-index:2;font:400 2.6em/1 var(--font-display);color:var(--gold-100)}",
    ".mx-pv__h{position:relative;z-index:2;display:grid;gap:.15em;min-width:0;padding-bottom:.2em}",
    ".mx-pv__s{font:var(--fw-ui-strong) 1.08em/1.2 var(--font-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mx-pv__c{font:var(--fw-ui) 1em/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".mx-pv__body{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:.4em .9em;min-height:0;padding:.45em .8em .6em;overflow:hidden}",
    ".mx-pv__lab{font:var(--fw-caps) 1em/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--gold-200)}",
    ".mx-pv__col{display:flex;flex-direction:column;gap:.25em;min-width:0;min-height:0;overflow:hidden}",
    ".mx-pv__cities{display:flex;flex-wrap:wrap;align-content:flex-start;gap:.25em .3em;min-height:0;overflow:hidden}",
    ".mx-pv__city{padding:.08em .4em;border-radius:var(--r-pill);font:var(--fw-ui) 1em/1.3 var(--font-ui);color:var(--text-1);background:rgba(255,255,255,.07);white-space:nowrap}",
    ".mx-pv__city b{color:var(--gold-100);font-weight:800}",
    ".mx-pv__more{font:var(--fw-ui-strong) 1em/1.3 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    ".mx-pv__riders{display:grid;gap:.22em;margin:0;padding:0;list-style:none;min-height:0;overflow:hidden}",
    ".mx-pv__riders li{display:flex;align-items:center;gap:.4em;min-width:0;font:var(--fw-ui-strong) 1em/1.25 var(--font-ui);white-space:nowrap}",
    ".mx-pv__riders .mx-pl{font-size:1em;min-width:2.3em}",
    ".mx-pv__riders .mx-mk{font-size:.95em}",
    ".mx-pv__nm{min-width:0;overflow:hidden;text-overflow:ellipsis}",
    ".mx-pv__rk{flex:none;min-width:1.1em;color:var(--text-2)}",
    ".mx-pv__load{grid-column:1 / -1;align-self:center;justify-self:center;font:var(--fw-ui) 1.05em/1.3 var(--font-ui);color:var(--text-2)}",
    ".mx-pv.is-narrow .mx-pv__riders .mx-mk{display:none}",
    ".mx-pv.is-narrow .mx-pv__body{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)}",
    /* the game screen: the race (left) and the timing tower (right) */
    Q + ".mxp{position:relative;display:grid;grid-template-columns:minmax(0,1fr) var(--tw,19.5rem);column-gap:1rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".mxp.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".mxp-main{position:relative;min-width:0;min-height:0;border-radius:1.1rem;overflow:hidden;background:#140f0c;box-shadow:inset 0 0 0 2px rgba(231,202,144,.45),0 .75rem 2rem rgba(0,0,0,.5)}",
    Q + ".mxp-lane{position:absolute;inset:0;overflow:hidden}",
    Q + ".mxp-lane canvas{position:absolute;left:0;top:0;display:block}",
    /* the 3D race (raceView): its picture over the lane (the 2D track keeps the clock under it); the corner window moves to the top right (the hero camera keeps the
       person's rider low in the right third), the 2D gate rests; a war flashes across the top (08_WAR_EVENT_FLASH) */
    Q + ".mxp-v3{position:absolute;inset:0;z-index:2;display:none;overflow:hidden;pointer-events:none;background:#05060a}",
    Q + ".mxp-v3 canvas{display:block}",
    Q + ".mxp.is-3d .mxp-v3{display:block}",
    Q + ".mxp.is-3d .mxp-lane{visibility:hidden}",
    Q + ".mxp.is-3d .mxp-gate," + Q + ".mxp.is-3d .mxp-dust{display:none !important}",
    Q + ".mxp.is-3d .mxp-pip{right:auto;left:1rem;bottom:1rem;top:auto}",   /* (the hero chase keeps the person's rider at about 71% across, 64% down: the window takes the bottom-left corner, the 2D gate rests) */
    /* the 3D race getting ready (raceView holding(): its world in short tasks, then its shaders while nothing draws; the gate and the clock wait): a quiet card over the picture,
       its light bar moved by the compositor (it keeps moving while the TV builds) */
    Q + ".mxp-v3hold{display:none}",
    Q + ".mxp-main.is-3dback .gh-ph{display:none}",
    Q + ".mxp-main.is-3dhold .mxp-v3hold{display:flex;position:absolute;inset:0;z-index:4;align-items:flex-end;justify-content:center;padding:0 1rem 10%;pointer-events:none;background:radial-gradient(120% 70% at 50% 108%,rgba(123,74,43,.55),rgba(9,12,18,0) 62%),radial-gradient(80% 50% at 50% -10%,rgba(236,185,103,.16),rgba(9,12,18,0) 70%),#090c12}",
    Q + ".mxp-v3hold__card{display:flex;flex-direction:column;align-items:center;gap:.6rem;min-width:22rem;padding:.8rem 1.4rem .9rem;border-radius:1rem;background:rgba(13,17,27,.86);box-shadow:inset 0 0 0 1px rgba(236,185,103,.38)}",
    Q + ".mxp-v3hold__t{color:#ecb967;font-weight:700;font-size:1.05rem;letter-spacing:.14em;text-transform:uppercase;text-align:center}",
    Q + ".mxp-v3hold__bar{position:relative;width:100%;height:3px;border-radius:2px;overflow:hidden;background:rgba(240,241,243,.12)}",
    Q + ".mxp-v3hold__bar::after{content:'';position:absolute;top:0;bottom:0;left:0;width:38%;border-radius:2px;background:linear-gradient(90deg,rgba(247,45,46,0),#f72d2e 45%,#ecb967);animation:mxpHoldSweep 1.6s cubic-bezier(.45,.05,.35,1) infinite;will-change:transform}",
    "@keyframes mxpHoldSweep{from{transform:translateX(-100%)}to{transform:translateX(265%)}}",
    "@media (prefers-reduced-motion: reduce){" + Q + ".mxp-v3hold__bar::after{animation:none;width:100%;opacity:.6}}",
    Q + ".mxp-banner.is-war{background:linear-gradient(180deg,rgba(24,22,28,.97),rgba(12,11,15,.97));box-shadow:inset 0 0 0 2px #f72d2e,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".mxp-banner.is-war b{color:#f72d2e}",
    Q + ".mxp-banner.is-war span{color:#ecb967;letter-spacing:.04em;text-transform:uppercase}",
    /* brief 118: the place's name while the lens flies over it: small, lower left */
    Q + ".mxp-fly{position:absolute;left:1.6rem;bottom:1.6rem;z-index:9;display:flex;flex-wrap:wrap;align-items:baseline;gap:.1rem .7rem;max-width:min(60%,34rem);padding:.6rem 1.2rem .65rem;border-left:.3rem solid #e0001b;border-radius:.3rem;background:rgba(8,9,14,.72);color:#f4efe2;opacity:0;pointer-events:none;transition:opacity .35s ease}",
    Q + ".mxp-fly.is-on{opacity:1}", Q + ".mxp-fly b{flex:0 0 100%;font:700 1.55rem/1.15 var(--font-ui,system-ui)}", Q + ".mxp-fly span," + Q + ".mxp-fly i{font:600 1rem/1.25 var(--font-ui,system-ui);font-style:normal;color:rgba(244,239,226,.86)}", Q + ".mxp-fly i{color:rgba(244,239,226,.6)}",
    Q + ".mxp-gate{position:absolute;z-index:3;pointer-events:none;transform-origin:50% 100%}",
    Q + ".mxp-gate svg{display:block;width:100%;height:100%}",
    Q + ".mxp-dust{position:absolute;z-index:3;pointer-events:none;opacity:0;background:radial-gradient(50% 50% at 30% 60%,rgba(214,180,140,.55),rgba(214,180,140,0))}",
    Q + ".mxp-chips{position:absolute;left:.75rem;top:.6rem;right:.75rem;z-index:4;display:flex;flex-wrap:wrap;gap:.4rem;pointer-events:none}",
    Q + ".mxp-chip{display:inline-flex;align-items:center;gap:.35rem;padding:.25rem .7rem;border-radius:var(--r-pill);background:rgba(10,8,14,.82);box-shadow:inset 0 0 0 1px rgba(231,202,144,.35);font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".mxp-chip:empty{display:none}",
    /* fix46b: the Camera button over the 3D picture (the solo page's camera button on the TV; bottom-right, the corner window sits bottom-left in 3D) */
    Q + ".mxp-cambtn{position:absolute;right:1rem;bottom:1rem;z-index:6;display:inline-flex;align-items:center;gap:.55rem;min-height:2.9rem !important;padding:0 1.05rem !important;border-radius:var(--r-pill) !important;font:var(--fw-ui-strong) var(--fs-xs)/1.1 var(--font-ui) !important;background:rgba(8,6,4,.78) !important;box-shadow:inset 0 0 0 1px rgba(231,202,144,.5) !important;color:var(--gold-100) !important;white-space:nowrap}",
    Q + ".mxp-cambtn[hidden]{display:none !important}",
    Q + ".mxp-cambtn small{font:var(--fw-ui) var(--fs-micro)/1 var(--font-ui);color:var(--text-2);letter-spacing:.04em}",
    Q + ".mxp-cambtn:focus-visible{outline:3px solid var(--gold-100);outline-offset:2px}",
    Q + ".mxp-chip .mx-flag{width:1.6rem;height:1.1rem}",

    Q + ".mxp-chip.is-yellow{background:#ffd21f;color:#1a1408;box-shadow:inset 0 0 0 1px #6b5200}",
    Q + ".mxp-chip.is-hot{color:var(--gold-100)}",
    Q + ".mxp-chip.is-hot.is-white," + Q + ".mxp-chip.is-white{background:#f4f1e8;color:#121216}",
    Q + ".mxp-banner{position:absolute;left:50%;top:3.4rem;z-index:8;display:grid;justify-items:center;gap:.3rem;width:max-content;max-width:80%;padding:.6rem 1.4rem .75rem;transform:translate(-50%,0);border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(60,14,10,.95),rgba(22,6,6,.95));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .8rem 2rem rgba(0,0,0,.6);text-align:center;pointer-events:none;opacity:0;visibility:hidden}",
    Q + ".mxp-banner.is-on{opacity:1;visibility:visible}",
    Q + ".mxp-banner b{font:400 var(--fs-3xl)/1.05 var(--font-display);color:var(--gold-100)}",
    Q + ".mxp-banner span{font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:#f6e9cf}",
    Q + ".mxp-banner .mx-flag{display:block;width:3.4rem;height:2.3rem;margin:0 auto .15rem}",
    Q + ".mxp-banner.is-calm{background:linear-gradient(180deg,rgba(24,20,36,.96),rgba(10,9,18,.96))}",
    Q + ".mxp-banner.is-yellow{background:linear-gradient(180deg,rgba(84,66,6,.97),rgba(36,28,2,.97));box-shadow:inset 0 0 0 1.5px #ffd21f,0 .8rem 2rem rgba(0,0,0,.6)}",
    Q + ".mxp-banner.is-yellow b{color:#ffe58a}",
    Q + ".mxp-banner.is-flag{background:linear-gradient(180deg,rgba(30,30,36,.97),rgba(8,8,12,.97))}",
    /* the corner window (the CEO: "wars will be in a tiny box window ... Put it in a corner") */
    Q + ".mxp-pip{position:absolute;right:1rem;bottom:1rem;width:var(--pip-w,15rem);height:var(--pip-h,9.4rem);z-index:5;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(16,13,20,.92),rgba(8,7,11,.95));box-shadow:inset 0 0 0 1.5px rgba(231,202,144,.5),0 .5rem 1.4rem rgba(0,0,0,.55)}",
    /* NO CARDS ON THE RACE PICTURE (the CEO, 2026-12-21: "the card box on the bottom left of the screen ... the cards shouldn't be on the screen at all"): over the 3D race the corner
       window (the duel / hand-result card, the war cards, its note) is not shown; the clock chip, the tower, the banners and the camera stay. fix19 (2026-12-22, "I don't want the cards shown"): the flat 2D view hides it too. */
    Q + ".mxp-pip{display:none !important}",
    Q + ".mxp-duel{position:absolute;inset:.45rem .6rem;display:grid;grid-template-columns:auto auto minmax(0,1fr);align-items:center;gap:.6rem}",
    Q + ".mxp-duel[hidden]{display:none}",
    Q + ".mxp-duel.is-two{grid-template-columns:auto auto minmax(0,1fr);gap:.5rem}",
    Q + ".mxp-duel.is-two .mxp-lapbig{display:none}",   /* the two-card window: the rider's name needs the room (the lap is on the clock chip) */
    /* fix15 (the CEO, 2026-12-21: "show my card vs the top card every time and say win or loss or if I'm part of a war"): ONE big word, green WIN / red LOSE / amber WAR */
    Q + ".mxp-duel.is-two .mxp-dwho em{font:400 var(--fs-3xl)/1 var(--font-display);letter-spacing:.03em;color:var(--gold-100)}",
    Q + ".mxp-duel.is-two .mxp-dwho em.is-long{font-size:var(--fs-lg);line-height:1.1}",
    Q + ".mxp-duel.is-two.is-won .mxp-dwho em{color:#46d17c}",
    Q + ".mxp-duel.is-two.is-lost .mxp-dwho em{color:#ff5a4d}",
    Q + ".mxp-duel.is-two.is-war .mxp-dwho em{color:#f5b53d}",
    Q + ".mxp-duel.is-two.is-won{box-shadow:inset 0 0 0 2px #46d17c;border-radius:var(--r-lg)}",
    Q + ".mxp-duel.is-two.is-lost{box-shadow:inset 0 0 0 2px #ff5a4d;border-radius:var(--r-lg)}",
    Q + ".mxp-duel.is-two.is-war{box-shadow:inset 0 0 0 2px #f5b53d;border-radius:var(--r-lg)}",
    Q + ".mxp-duel.is-two .mxp-dwho > span:last-child{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:var(--fs-micro)}",
    Q + ".mxp-lapbig{display:grid;justify-items:center;gap:.1rem;min-width:3.4rem}",
    Q + ".mxp-lapbig b{font:400 var(--fs-2xl)/1 var(--font-display);color:var(--gold-100);white-space:nowrap}",
    Q + ".mxp-lapbig span{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    Q + ".mxp-dwho{display:grid;gap:.25rem;min-width:0}",
    Q + ".mxp-dwho > span{display:flex;align-items:center;gap:.3rem;min-width:0;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden}",
    Q + ".mxp-dwho em{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);font-style:normal;letter-spacing:.04em;text-transform:uppercase;color:var(--gold-200)}",
    Q + ".mxp-sn{min-width:0;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-war{position:absolute;inset:.4rem .5rem 2.2rem;display:flex;justify-content:center;align-items:stretch;gap:.45rem}",
    Q + ".mxp-war:empty{display:none}",
    Q + ".mxp-fight{position:relative;flex:1 1 0;max-width:7rem;min-width:0;display:grid;grid-template-rows:auto minmax(0,1fr);justify-items:center;gap:.15rem;text-align:center}",
    Q + ".mxp-fight__who{display:flex;align-items:center;gap:.2rem;max-width:100%;overflow:hidden;font:var(--fw-ui-strong) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".mxp-fight__pile{position:relative;width:var(--cw);height:calc(var(--cw) * 1.4);margin-left:calc(var(--cw) * .3)}",
    Q + ".mxp-fight__pile .mx-card{position:absolute;left:0;top:0}",
    Q + ".mxp-fight.is-win .mxp-fight__who{color:var(--gold-100)}",
    Q + ".mxp-fight.is-win .mx-card.is-top .mx-cf{box-shadow:0 0 0 3px #f0d48a,0 0 0 5px #0b0a12}",
    Q + ".mxp-fight.is-lose{opacity:.6}",
    Q + ".mxp-more{align-self:center;font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2);white-space:nowrap}",
    Q + ".mxp-note{position:absolute;left:50%;bottom:.35rem;z-index:2;display:none;max-width:94%;padding:.12rem .6rem;transform:translateX(-50%);border-radius:var(--r-pill);background:#2a1d12;box-shadow:inset 0 0 0 1px rgba(231,202,144,.5);font:var(--fw-ui-strong) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-note.is-on{display:block}",
    Q + ".mxp-note b{color:var(--gold-100)}",
    Q + ".mxp-note.is-hot{background:#5a0f12;box-shadow:inset 0 0 0 1px #ff9d8a}",
    Q + ".mxp-flash{position:absolute;inset:0;z-index:6;pointer-events:none;opacity:0;background:radial-gradient(60% 60% at 70% 80%,rgba(255,157,138,.35),rgba(255,157,138,0))}",
    /* the timing tower */
    Q + ".mxp-side{display:flex;flex-direction:column;gap:.55rem;min-width:0;min-height:0}",
    Q + ".mxp-head{display:flex;align-items:center;gap:.6rem;min-width:0}",
    Q + ".mxp-head > div{flex:1 1 auto;min-width:0}",
    Q + ".mxp-head b{display:block;font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-head span{display:block;font:var(--fw-ui) var(--fs-micro)/1.25 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-skip{flex:none;min-height:3rem !important;padding:0 .9rem !important;font-size:var(--fs-micro) !important}",
    Q + ".mxp-tower{list-style:none;margin:0;padding:.4rem;display:grid;grid-auto-flow:column;grid-template-rows:repeat(var(--rows,20),var(--rh,1.6rem));grid-template-columns:repeat(var(--cols,1),minmax(0,1fr));gap:.15rem .5rem;align-content:start;flex:1 1 auto;min-height:0;overflow:hidden;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
    Q + ".mxp-tower li{position:relative;display:grid;grid-template-columns:1.5rem auto minmax(0,1fr) 4.2rem 4.4rem;align-items:center;gap:.3rem;height:var(--rh,1.6rem);box-sizing:border-box;padding:0 .35rem 0 .25rem;border-radius:.45rem;background:var(--ink-3);overflow:hidden;font:var(--fw-ui-strong) var(--fs-micro)/1 var(--font-ui);color:var(--text-1)}",
    Q + ".mxp-cutrule{margin:0 .4rem .1rem;padding:.12rem .5rem;border-radius:.4rem;font:var(--fw-ui) var(--fs-micro)/1.3 var(--font-ui);color:#f0d48a;background:rgba(240,212,138,.1);box-shadow:inset 0 0 0 1px rgba(240,212,138,.3)}",
    Q + ".mxp-cutrule[hidden]{display:none}",
    Q + ".mxp-tower li.is-cut{border-bottom:2px solid #f0d48a;border-radius:.45rem .45rem 0 0}",
    Q + ".mxp-tower li.is-cut2{border-bottom-color:#9fd6ff;border-bottom-style:dashed}",
    Q + ".mxp-tower li.is-cut[data-cut]::after{content:attr(data-cut);position:absolute;right:.3rem;bottom:-.62rem;z-index:2;padding:0 .4rem;border-radius:99px;font:var(--fw-caps) .62rem/1.25 var(--font-ui);letter-spacing:.03em;color:#0b0a12;background:#f0d48a;pointer-events:none;white-space:nowrap}",
    Q + ".mxp-tower li.is-cut2[data-cut]::after{background:#9fd6ff}",
    Q + ".mxp-tower li.is-me{box-shadow:inset .3rem 0 0 var(--seat,#e7ca90)}",
    Q + ".mxp-tower li.is-need{box-shadow:inset .3rem 0 0 var(--seat,#e7ca90),inset 0 0 0 2px var(--seat,#e7ca90)}",
    Q + ".mxp-tower li.is-win{background:#3a2c10}",
    Q + ".mxp-tower li.is-fight{background:#4a1418}",
    Q + ".mxp-tower li.is-out{opacity:.55}",
    Q + ".mxp-tower li.is-down{background:#4a1f14;box-shadow:inset 0 0 0 2px #e8775a}",
    Q + ".mxp-tower li.is-down .mxp-tg{color:#ffb4a3;font-weight:800;letter-spacing:.04em}",
    Q + ".mxp-tower li.is-fight .mxp-tg{color:#ffb4a3;font-weight:800;letter-spacing:.04em}",
    Q + ".mxp-tower li.is-fl .mxp-tl{color:#d9b3ff;font-weight:800}",
    Q + ".mxp-tower.is-cols2 li{grid-template-columns:1.5rem auto minmax(0,1fr) 3.8rem 4.6rem;gap:.25rem}",   /* (mxfix1: the gap column holds "+1:54.002"; the last lap "2:30.304" needs less than it had) */
    Q + ".mxp-ts{display:none}",
    Q + ".mxp-tower li.is-short .mxp-tf{display:none}",   /* mxfix1: the short name (art.js shortNames) on a row where the whole name would be cut */
    Q + ".mxp-tower li.is-short .mxp-ts{display:inline}",
    Q + ".mxp-tower.is-cols2 .mx-tw__c{display:none}",
    Q + ".mx-tw__c{display:none !important}",   /* fix19: the card column is gone in every view */   /* NO CARDS ON THE RACE PICTURE (the CEO, 2026-12-21): the tower has no card column over the 3D race: place, name, last lap, gap */
    Q + ".mxp.is-3d .mxp-tower:not(.is-cols2) li{grid-template-columns:1.5rem auto minmax(0,1fr) 4.2rem 4.4rem}",
    Q + ".mxp-rt{flex:none;margin-left:auto;padding-left:.5rem;font:var(--fw-ui) max(15px,min(1.1rem,calc(var(--rh,1.7rem) * .7)))/1.2 var(--font-ui);color:var(--text-2);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".mxp-tl{text-align:right;white-space:nowrap;color:var(--text-2);font-variant-numeric:tabular-nums}",
    Q + ".mxp-tower li.is-sep{background:none;height:.2rem}",
    Q + ".mxp-tp{font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".mxp-tn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    Q + ".mxp-tn .bg-ico{width:.9em;height:.9em;margin-left:.25rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".mxp-tk{text-align:right;color:var(--gold-100);font-variant-numeric:tabular-nums}",
    Q + ".mxp-tg{text-align:right;color:var(--text-1);font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".mxp-log{list-style:none;margin:0;padding:.5rem .75rem;display:grid;gap:.25rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".mxp-log li{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-log li:last-child{color:var(--text-1)}",
    Q + ".mxp-log:empty{display:none}",
    Q + ".mxp.is-many .mxp-log{display:none}",
    /* the panels over the screen: sign-up, results, podium, standings */
    Q + ".mxp-panel{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;gap:.6rem;padding:1.1rem 1.5rem 1.2rem;border-radius:1.1rem;background:linear-gradient(180deg,rgba(22,18,32,.98),rgba(10,9,16,.99));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 1rem 2.5rem rgba(0,0,0,.6)}",
    Q + ".mxp-panel[hidden]{display:none}",
    Q + ".mxp.is-panel > .mxp-main," + Q + ".mxp.is-panel > .mxp-side{visibility:hidden}",   /* a panel stands alone: nothing behind it shows through or takes the focus */
    Q + ".mxp-ph{display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;flex-wrap:wrap}",
    Q + ".mxp-ph h2{margin:.1rem 0 0;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--text-1)}",
    Q + ".mx-tag--real{display:inline-block;vertical-align:middle;margin-left:.4rem;padding:.05rem .5rem;border-radius:var(--r-pill);font:var(--fw-caps) var(--fs-micro)/1.35 var(--font-ui);letter-spacing:0;text-transform:none;white-space:nowrap;color:#0b0a12;background:#8fe0b0}",   /* brief 119: the course is the real one */
    Q + ".mxp-ph p{margin:.2rem 0 0;font:var(--fw-ui) var(--fs-sm)/1.35 var(--font-ui);color:var(--text-2)}",
    Q + ".mxp-ph p .mxp-winline{color:var(--gold-100);font-weight:var(--fw-ui-strong)}",   /* mxfix1: a table player's win or podium, said like one */
    Q + ".mxp-sum{display:flex;flex-wrap:wrap;gap:.4rem}",
    Q + ".mxp-fgl{margin:.45rem 0 0;font-size:1.05rem;line-height:1.3;color:var(--text-1)}",
    Q + ".mxp-fgl b{color:var(--gold-100)}",
    Q + ".mxp-pbody{position:relative;flex:1 1 auto;min-height:0;overflow:hidden}",
    Q + ".mxp-acts{display:flex;flex-wrap:wrap;gap:1.5rem;padding:.5rem .25rem .25rem}",
    Q + ".mxp-acts .bg-btn small{display:block;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);opacity:.9}",
    Q + ".mxp-ttl{list-style:none;margin:0;padding:0;display:grid;gap:.5rem}", Q + ".mxp-ttl li{padding:.55rem .8rem;border-radius:.6rem;background:var(--ink-3);font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui)}", Q + ".mxp-ttl small{font:var(--fw-ui) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".mxp-res{list-style:none;margin:0;padding:0;display:grid;grid-auto-flow:column;grid-template-rows:repeat(var(--rows,10),var(--rh,1.7rem));grid-template-columns:repeat(var(--cols,1),minmax(0,1fr));gap:.2rem 1.25rem;align-content:start}",
    Q + ".mxp-res li{display:flex;align-items:center;gap:.45rem;height:var(--rh,1.7rem);min-width:0;padding:0 .5rem 0 .3rem;border-radius:.45rem;background:var(--ink-3);overflow:hidden;font:var(--fw-ui-strong) max(15px,min(1.25rem,calc(var(--rh,1.7rem) * .78)))/1 var(--font-ui);color:var(--text-1);white-space:nowrap}",   /* (the CEO: nothing under 15 px on the TV: names at 15 px where the rows are tall enough, smaller only when 40 riders crowd them) */
    Q + ".mxp-res li.is-me{box-shadow:inset .3rem 0 0 var(--seat,#e7ca90);background:#262038}",
    Q + ".mxp-res li.is-sep{background:none;justify-content:center;color:var(--text-2)}",
    Q + ".mxp-rp{flex:none;min-width:1.6rem;font:400 var(--fs-md)/1 var(--font-display);color:var(--gold-100);text-align:center}",
    Q + ".mxp-rn{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}",
    /* mxfix1 (review fix): the condensed face ships with the game (mxwar/assets/fonts/, SIL OFL 1.1; the same files and family name as mxwar/index.html) */
    '@font-face{font-family:"MXW Barlow Condensed";src:url("../mxwar/assets/fonts/barlowcondensed-600-latin.woff2") format("woff2");font-weight:600;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}',
    '@font-face{font-family:"MXW Barlow Condensed";src:url("../mxwar/assets/fonts/barlowcondensed-700-latin.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}',
    Q + ".mxp-rn.is-cond{font-family:\"MXW Barlow Condensed\",\"Barlow Condensed\",\"Roboto Condensed\",\"sans-serif-condensed\",\"Arial Narrow\",\"Avenir Next Condensed\",\"Bahnschrift Condensed\",sans-serif;letter-spacing:.01em}",   /* mxfix1: fitPanel */
    Q + ".mxp-out{flex:none;margin-left:.5rem;font-size:.7rem;opacity:.8;white-space:nowrap}",
    Q + ".mxp-out2{font-size:.8rem;opacity:.85}",
    Q + ".mxp-rx{flex:none;color:var(--gold-100);font-variant-numeric:tabular-nums}",
    Q + ".mxp-tag{flex:none;padding:.12rem .45rem;border-radius:var(--r-pill);font:var(--fw-caps) var(--fs-micro)/1.1 var(--font-ui);letter-spacing:.03em;color:#14110a;background:#e7ca90}",
    Q + ".mxp-tag--next{background:#9fd3ff}",
    Q + ".mxp-tag--out{background:#8b93a8}",
    Q + ".mxp-tag--k{background:#3a3a44;color:#fff;font-variant-numeric:tabular-nums}",
    Q + ".mxp-tag--dnf{background:#ff9d8a}",
    Q + "li.is-tight > .mxp-rn{letter-spacing:0;font-size:max(14px,.92em)}" + Q + "li.is-tight > .mxp-tag{padding-left:.22rem;padding-right:.22rem;letter-spacing:0}" + Q + "li.is-tight > .mxp-rt{padding-left:.3rem}",   /* (fitPanel: a name still cut after its initials) */
    Q + ".mxp-tag--cr{background:#ffd21f}",
    Q + ".mxp-tag--pts{background:#9fe0a8}",
    Q + ".mxp-pod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:1rem;width:min(100%,46rem);margin:0 auto}",
    Q + ".mxp-pod__c{display:grid;justify-items:center;gap:.35rem;min-width:0;text-align:center}",
    Q + ".mxp-pod__bike{width:6rem;height:4rem}",
    Q + ".mxp-pod__bike svg{display:block;width:100%;height:100%}",
    Q + ".mxp-pod__nm{max-width:100%;font:var(--fw-ui-strong) var(--fs-md)/1.25 var(--font-ui);color:var(--text-1);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:break-word;text-wrap:balance}",   /* mxfix1: a second line, never an ellipsis on a podium name */
    Q + ".mxp-pod__x{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2)}",
    Q + ".mxp-pod__step{display:grid;place-items:center;width:100%;border-radius:var(--r-md) var(--r-md) 0 0;font:400 var(--fs-3xl)/1 var(--font-display);color:#1a1408;box-shadow:inset 0 3px 0 var(--mk,#c99f5e)}",
    Q + ".mxp-pod__c[data-p='1'] .mxp-pod__step{height:7rem;background:linear-gradient(180deg,#fbeec8,#c99f5e)}",
    Q + ".mxp-pod__c[data-p='2'] .mxp-pod__step{height:5rem;background:linear-gradient(180deg,#eef0f4,#9aa0ac)}",
    Q + ".mxp-pod__c[data-p='3'] .mxp-pod__step{height:3.8rem;background:linear-gradient(180deg,#f1c79b,#a8693a)}",
    Q + ".mxp-pod__c.is-me .mxp-pod__nm{color:var(--gold-100)}",
    Q + ".mxp-podwrap{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:1.5rem;align-items:end;height:100%}",
    Q + ".mxp-podwrap .mxp-res{align-self:center}",
    Q + ".mxp-su{display:grid;grid-template-columns:repeat(var(--cols,4),minmax(0,1fr));gap:.6rem 1rem;align-content:start}",
    Q + ".mxp-suc{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;align-items:center;gap:.25rem .6rem;padding:.55rem .7rem;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1)}",
    Q + ".mxp-suc.is-ready{box-shadow:inset 0 0 0 2px var(--seat,#e7ca90)}",
    Q + ".mxp-tok{grid-row:1 / span 2;display:grid;place-items:center;width:2.6rem;height:2.6rem;border-radius:50%;background:var(--seat,#e7ca90);color:var(--seat-ink,#0b0a12);font:var(--fw-caps) var(--fs-md)/1 var(--font-ui)}",
    Q + ".mxp-suc b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
    Q + ".mxp-suc b .bg-ico{width:.9em;height:.9em;margin-left:.3rem;vertical-align:-.1em;color:var(--text-2)}",
    Q + ".mxp-suc > span:not(.mxp-tok){display:flex;align-items:center;gap:.35rem;min-width:0;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden}",
    Q + ".mxp-teams{display:flex;flex-wrap:wrap;gap:.35rem .5rem;margin:.1rem 0 0}",
    Q + ".mxp-cnt{font:var(--fw-ui-strong) var(--fs-micro)/1 var(--font-ui);color:var(--text-1)}",
    /* (2026-12-28, the owner: the riders' list of the sign-up bigger, no big empty room under it: the cards share the panel's height, about 125 px at most, and their
       letters grow with the room a card has, 15 px at least) */
    Q + ".mxp-su{height:min(100%,calc(var(--rows,1) * 10.4rem));grid-template-rows:repeat(var(--rows,1),minmax(0,1fr));align-content:stretch;--su-f:clamp(1.25rem,calc(4.4rem / var(--rows,1)),2rem);--fs-sm:var(--su-f);--fs-md:calc(var(--su-f) * 1.1);--fs-micro:max(1.25rem,calc(var(--su-f) * .85))}",
    Q + ".mxp-su .mxp-suc{align-content:center;padding:.4rem 1rem;column-gap:calc(var(--su-f) * .6)}",
    Q + ".mxp-su .mxp-tok{width:calc(var(--su-f) * 2.2);height:calc(var(--su-f) * 2.2)}",
    /* the heat line-up before the round's first gate (as mxwar/game.js openLineup): a column per heat, its team counts, its riders */
    Q + ".mxp-lu{display:grid;grid-template-columns:repeat(var(--lu-cols,2),minmax(0,1fr));gap:.6rem 1.5rem;height:100%}",
    Q + ".mxp-lu__col{display:flex;flex-direction:column;gap:.35rem;min-width:0;min-height:0}",
    Q + ".mxp-lu__h{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-lu__h span{font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);color:var(--text-2)}",
    Q + ".mxp-lu__tm{display:flex;flex-wrap:wrap;gap:.3rem .4rem;margin:0}",
    Q + ".mxp-lu__col .mxp-res{flex:1 1 auto;min-height:0;overflow:hidden}",
    Q + ".mxp-lu__col .mxp-res .mx-mk{margin-left:auto}",
    Q + ".mxp-lu__col .mxp-res.is-4 .mx-mk{display:none}",
    Q + ".mxp-lu__tm{display:none}",
    /* the announcers (mxwar/booth.js, ui/voice.js): a caption band under the race (and under the panels), three lines of captions high; the tower keeps its whole
       height (it spans both rows), the race and the panels sit above the band, so a caption never covers the cards window, the tower, the buttons or a rider. Off: no band. */
    Q + ".mxp-cap{display:none;grid-column:1;grid-row:2;position:relative;align-items:center;margin-top:.6rem;height:var(--cap-h,4.9rem);overflow:hidden;border-radius:.9rem;background:linear-gradient(180deg,rgba(26,18,11,.97),rgba(14,10,7,.99));box-shadow:inset 0 0 0 1px rgba(231,202,144,.3)}",
    Q + ".mxp.has-cap{grid-template-rows:minmax(0,1fr) auto}",
    Q + ".mxp.has-cap > .mxp-main{grid-row:1}",
    Q + ".mxp.has-cap > .mxp-side{grid-row:1 / span 2}",
    Q + ".mxp.has-cap > .mxp-cap{display:flex}",
    Q + ".mxp.has-cap > .mxp-panel{bottom:calc(var(--cap-h,4.9rem) + .6rem)}",
    Q + ".mxp.has-cap.is-panel > .mxp-panel{right:0}",
    Q + ".mxp.has-cap.is-panel.is-list > .mxp-cap{display:none}",   /* list 27, number 25: the long lists (standings, line-up) take the announcers' box too: every place is on the screen at 960x540 */
    Q + ".mxp.has-cap.is-panel.is-list > .mxp-panel{bottom:0}",
    Q + ".mxp-cap .bgv-cap{--bgv-left:.8rem; --bgv-right:.8rem; position:relative; left:auto; bottom:auto; flex-direction:row; align-items:baseline; gap:.6rem; margin:0 .8rem; max-width:calc(100% - 1.6rem); max-height:calc(var(--cap-h,4.9rem) - .5rem); padding:.25rem .9rem .3rem .8rem}",
    Q + ".mxp-cap .bgv-cap__text{font-size:var(--fs-sm);line-height:1.25;-webkit-line-clamp:3}",
    Q + ".mxp-cap .bgv-cap__who{font-size:var(--fs-micro)}",
    /* the 15 px floor on this TV: every size of this game's screens starts at 15 px at 960x540 (the shared TV scale starts at 10.5) */
    "html[data-pgame=\"mxwar\"][data-tv]{--fs-micro:1.25rem;--fs-xs:1.25rem;--fs-sm:1.25rem;--fs-md:1.3rem;--fs-lg:1.45rem}",
    Q + ".mxp-capidle{position:absolute;left:.8rem;right:.8rem;top:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font:var(--fw-ui) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--text-3);opacity:.75;transition:opacity 220ms ease-out 420ms}",
    Q + ".mxp-cap .bgv-cap.is-on ~ .mxp-capidle{opacity:0;transition:none}",
    Q + ".mxp-cap.is-spk .mxp-capidle{opacity:0;transition:none}",   /* (the caption element can be made after the idle line, so the sibling rule above misses: the cap box says it is speaking) */
    /* THE RACE FILLS THE TV (brief 113; the CEO, 2026-12-24: "on the TV, the race should take up the entire screen. And then the rider's seconds, the rider's time and everything, all the other information
       should be displayed on everybody's phone ... make this look like a legit motocross race that you could watch on TV"): from the gate to the flag the picture has the whole screen; only a small race
       clock and, for a moment, a line at the bottom left, as on TV. Any key of the remote brings the buttons and the top bar for a few seconds (.mx-ctl). The old split screen: "Times on the TV" */
    Q + ".mxp.is-full{display:block;position:fixed;inset:0;z-index:15;width:100vw;height:100vh;background:#000}",
    Q + ".mxp.is-full > .mxp-main{position:absolute;inset:0;border-radius:0;box-shadow:none}",
    Q + ".mxp.is-full > .mxp-side," + Q + ".mxp.is-full > .mxp-cap{display:none}",
    Q + ".mxp.is-full .mxp-chips{left:1.5rem;top:1rem;right:auto;gap:.4rem}",
    Q + ".mxp.is-full .mxp-chip{padding:.28rem .8rem;background:rgba(8,9,14,.62);box-shadow:none;font-size:var(--fs-md)}",
    Q + ".mxp.is-full .mxp-chip.is-yellow{background:#ffd21f}",
    Q + ".mxp.is-full .mxp-chip.is-white{background:#f4f1e8}",
    Q + ".mxp.is-full #mxpHsC," + Q + ".mxp.is-full #mxpFieldC," + Q + ".mxp.is-full .mxp-cambtn{display:none !important}",
    Q + ".mxp.is-full .mxp-banner{left:1.5rem;top:auto;bottom:1.5rem;transform:none;display:flex;align-items:center;gap:.8rem;max-width:62%;padding:.5rem 1.1rem .55rem .9rem;border-radius:.35rem;border-left:.35rem solid #e0001b;background:rgba(8,9,14,.82);box-shadow:none}",
    Q + ".mxp.is-full .mxp-banner b{display:flex;align-items:center;gap:.6rem;font:800 var(--fs-lg)/1.1 var(--font-ui);color:#fff;white-space:nowrap}",
    Q + ".mxp.is-full .mxp-banner b br{display:none}",
    Q + ".mxp.is-full .mxp-banner span{font-size:var(--fs-sm);color:#e9e4d6}",
    Q + ".mxp.is-full .mxp-banner .mx-flag{width:2.1rem;height:1.4rem;margin:0}",
    Q + ".mxp.is-full .mxp-banner.is-yellow{border-left-color:#ffd21f}",
    Q + ".mxp.is-full .mxp-banner{max-width:min(36rem,62%);padding:.3rem .9rem .35rem .8rem;gap:.5rem;flex-wrap:wrap}",
    Q + ".mxp.is-full .mxp-banner b{font:800 var(--fs-md)/1.15 var(--font-ui)}",
    Q + ".mxp.is-full .mxp-banner span:not(:empty)::before{content:\"\\00b7\";margin-right:.5rem;opacity:.7}",
    Q + ".mxp.is-full .mxp-banner.is-top{left:50%;top:1rem;bottom:auto;transform:translateX(-50%)}",
    'body.mxp-yelb ' + Q + ".mxp.is-full #mxpYelC{display:none}",
    Q + ".mxp-ctl{position:absolute;left:50%;bottom:1.6rem;z-index:12;display:flex;gap:.9rem;padding:.8rem 1rem;transform:translateX(-50%);border-radius:var(--r-lg);background:rgba(8,9,14,.86);box-shadow:0 .5rem 2rem rgba(0,0,0,.5)}",
    Q + ".mxp-ctl[hidden]{display:none}",
    Q + ".mxp-ctl .bg-btn{min-height:3rem;white-space:nowrap}",
    'html[data-pgame="mxwar"] body.mx-full .bg-topbar,html[data-pgame="mxwar"] body.mx-full .bg-hintbar{display:none}',
    'html[data-pgame="mxwar"] body.mx-full.mx-ctl .bg-topbar{display:flex;position:fixed;left:0;right:0;top:0;background:rgba(8,9,14,.86)}',
    'html[data-pgame="mxwar"][data-tv] body.ps-ingame.mx-full .bg-toast{left:50%;bottom:6.5rem}',
    /* toasts stay over the tower's foot, clear of the race and the corner window */
    'html[data-pgame="mxwar"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',   /* (2026-12-29: the announcers' caption (#mxpCap, data-toast-avoid) is a band the toast stands above: "125 West Main Event: John Dowd wins." covered the end of Adam's line) */
    /* reduced effects: nothing moves */
    'html[data-effects="reduced"] ' + Q + ".mxp *{animation:none !important;transition:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("mxp-css")) return; var st = document.createElement("style"); st.id = "mxp-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* fix49 (briefs 108 A / 109): qualifying, the picks and the fantasy points: a css block of their own, for those three panels only. They take the caption band's room too (the band sits inside the first two, beside the button: fix61). Nothing in them
     is under 14 px on the 960x540 page a Fire TV gives (1rem = 12 px there: 1.17rem is the floor) */
  var FKIND = ["quali", "picks", "fantasy"];
  function fk(sel) { return FKIND.map(function (k) { return Q + '#mxpPanel[data-kind="' + k + '"]' + (sel ? " " + sel : ""); }).join(","); }
  var FCSS = [
    fk("") + "{bottom:0;right:0;gap:.5rem;padding:.9rem 1.4rem 1rem}",
    fk(".bg-eyebrow") + "{font-size:1.25rem;letter-spacing:.12em}",
    fk(".mxp-ph") + "{flex-wrap:nowrap;align-items:flex-start;gap:1.5rem}",
    fk(".mxp-ph > div:first-child") + "{flex:1 1 auto;min-width:0}",
    fk(".mxp-ph h2") + "{font-size:2.1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    fk(".mxp-ph p") + "{margin-top:.25rem;font-size:1.25rem;line-height:1.3;color:var(--text-1)}",
    fk(".mxp-ph p b") + "{color:var(--gold-100)}",
    fk(".mxp-acts") + "{padding:.35rem .4rem .2rem}",
    fk(".mxp-acts .bg-btn small") + "{font-size:1.25rem}",
    Q + ".mxpf-mine{flex:0 1 auto;max-width:46%;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.35rem .5rem;padding-top:.15rem}",
    Q + ".mxpf-me{display:inline-flex;align-items:center;gap:.4rem;padding:.2rem .75rem;border-radius:var(--r-pill);background:#262038;box-shadow:inset 0 0 0 .14rem var(--seat,#e7ca90);font:var(--fw-ui-strong) 1.25rem/1.25 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".mxpf-me b{color:var(--gold-100)}",
    Q + ".mxpf-me.is-more{box-shadow:none;background:none;color:var(--text-2)}",
    /* fix61: the announcers talk over the qualifying and the picks: these panels use the whole height, so the announcers' band sits inside them, to the right of the one button (it never covers it) */
    Q + ".mxp.has-cap.is-annshow > .mxp-cap{position:absolute;grid-area:auto;left:auto;right:1.4rem;bottom:.45rem;width:calc(50% - 2rem);height:4.9rem;margin:0;z-index:21}",
    Q + ".mxp.is-annshow > .mxp-cap .bgv-cap{margin:0 .3rem;max-width:calc(100% - .6rem);max-height:calc(100% - .3rem)}",
    Q + ".mxp.is-annshow > .mxp-cap .bgv-cap__text{font-size:1.25rem;line-height:1.2}",
    Q + ".mxp.is-annshow > .mxp-panel .mxp-acts .bg-btn small{min-width:0;white-space:normal;text-align:left;line-height:1.15}",
    Q + ".mxp.has-cap.is-annshow > .mxp-panel .mxp-acts{max-width:calc(50% - .4rem)}",
    Q + ".mxp.has-cap.is-annshow > .mxp-panel .mxp-acts .bg-btn{max-width:100%}",
    /* the fastest ten: two columns of five */
    Q + ".mxpf-ten{list-style:none;margin:0;padding:0;height:calc(100% - 2rem);display:grid;grid-auto-flow:column;grid-template-rows:repeat(5,minmax(0,1fr));grid-template-columns:repeat(2,minmax(0,1fr));gap:.28rem 1.1rem}",
    Q + ".mxpf-ten li," + Q + ".mxpf-list li," + Q + ".mxpf-tab li{display:grid;grid-template-columns:2.2rem auto minmax(0,1fr) auto;align-items:center;gap:.7rem;min-width:0;min-height:0;padding:0 .8rem 0 .3rem;border-radius:.55rem;background:var(--ink-3);overflow:hidden;color:var(--text-1)}",
    Q + ".mxpf-ten li.is-me," + Q + ".mxpf-list li.is-me," + Q + ".mxpf-tab li.is-me{background:#262038;box-shadow:inset .35rem 0 0 var(--seat,#e7ca90)}",
    Q + ".mxpf-p{font:400 1.85rem/1 var(--font-display);color:var(--gold-100);text-align:center;font-variant-numeric:tabular-nums}",
    Q + ".mxpf-ten .mx-pl{font-size:1.4rem}",
    Q + ".mxpf-n{display:grid;min-width:0}",
    Q + ".mxpf-n b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) 1.5rem/1.28 var(--font-ui)}",
    Q + ".mxpf-n span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui) 1.25rem/1.25 var(--font-ui);color:var(--text-2);font-variant-numeric:tabular-nums}",
    Q + ".mxpf-t{display:grid;gap:.12rem;justify-items:end;font-variant-numeric:tabular-nums;white-space:nowrap}",
    Q + ".mxpf-t b{font:800 1.7rem/1.05 var(--font-ui);color:var(--gold-100)}",
    Q + ".mxpf-t span{font:var(--fw-ui) 1.25rem/1.15 var(--font-ui);color:var(--text-2)}",
    Q + ".mxpf-cut{display:flex;justify-content:space-between;gap:1.2rem;margin:.35rem 0 0;font:var(--fw-ui) 1.25rem/1.35 var(--font-ui);color:var(--text-2);white-space:nowrap;overflow:hidden}",
    Q + ".mxpf-cut span{color:var(--text-3)}",
    /* who is ready (left), today's fastest ten small (right) */
    Q + ".mxpf-pk{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:1.3rem;height:100%}",
    Q + ".mxpf-pk section{display:flex;flex-direction:column;gap:.7rem;min-width:0;min-height:0}",
    Q + ".mxpf-who{flex:0 1 auto;display:grid;grid-auto-flow:column;grid-template-columns:repeat(var(--cols,1),minmax(0,1fr));grid-template-rows:repeat(var(--rows,4),minmax(1.9rem,2.9rem));gap:.3rem .7rem;min-height:0}",
    Q + ".mxpf-w{display:flex;align-items:center;gap:.6rem;min-width:0;padding:0 .8rem 0 .35rem;border-radius:.55rem;background:var(--ink-3);color:var(--text-1);overflow:hidden}",
    Q + ".mxpf-w i{flex:none;display:grid;place-items:center;width:1.75rem;height:1.75rem;border-radius:50%;background:var(--seat,#e7ca90);color:var(--seat-ink,#0b0a12);font:var(--fw-caps) 1.25rem/1 var(--font-ui);font-style:normal}",
    Q + ".mxpf-w b{flex:1 1 auto;display:flex;align-items:center;min-width:0;font:var(--fw-ui-strong) 1.35rem/1.3 var(--font-ui)}",
    Q + ".mxpf-w b > span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    Q + ".mxpf-w b .bg-ico{flex:none;width:1em;height:1em;margin-left:.35rem;color:var(--text-2)}",
    Q + ".mxpf-w em{flex:none;font:var(--fw-ui) 1.25rem/1.1 var(--font-ui);font-style:normal;color:var(--text-2);white-space:nowrap}",
    Q + ".mxpf-w.is-in em{color:#9fe0a8}",
    Q + ".mxpf-how{margin:0;font:var(--fw-ui) 1.25rem/1.4 var(--font-ui);color:var(--text-2)}",
    Q + ".mxpf-how[hidden]{display:none}",
    Q + ".mxpf-list{list-style:none;margin:0;padding:0;display:grid;grid-template-rows:repeat(10,minmax(0,1fr));gap:.18rem;min-height:0}",
    Q + ".mxpf-list li{gap:.6rem}",
    Q + ".mxpf-list .mxpf-p{font-size:1.4rem}",
    Q + ".mxpf-list .mx-pl{font-size:1.25rem;line-height:1}",
    Q + ".mxpf-list .mxpf-n b{font-size:1.3rem}",
    Q + ".mxpf-list .mxpf-t b{font-size:1.3rem}",
    /* the points: how it ended on top, then the round and the season */
    Q + ".mxpf-fan{display:grid;grid-template-rows:auto minmax(0,1fr);gap:.6rem;height:100%}",
    Q + ".mxpf-key{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(var(--n,6),minmax(0,1fr));gap:.5rem}",
    Q + ".mxpf-key li{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.15rem .45rem;padding:.35rem .6rem .4rem;border-radius:.55rem;background:#241d12;box-shadow:inset 0 0 0 .1rem rgba(231,202,144,.4);min-width:0}",
    Q + ".mxpf-key li > span:first-child{grid-column:1 / -1;font:var(--fw-caps) 1.25rem/1.1 var(--font-ui);color:var(--gold-200)}",
    Q + ".mxpf-key .mx-pl{font-size:1.25rem;line-height:1.05;min-width:2.2em}",
    Q + ".mxpf-key b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) 1.25rem/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".mxpf-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.4rem;min-height:0}",
    Q + ".mxpf-two section{display:flex;flex-direction:column;min-width:0;min-height:0}",
    Q + ".mxpf-two h3{margin:0 0 .3rem;font:var(--fw-caps) 1.25rem/1.15 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--gold-200)}",
    Q + ".mxpf-tab{flex:1 1 auto;list-style:none;margin:0;padding:0;display:grid;grid-auto-flow:column;grid-template-columns:repeat(var(--cols,1),minmax(0,1fr));grid-template-rows:repeat(var(--rows,4),minmax(0,2.7rem));gap:.22rem .6rem;min-height:0}",
    Q + ".mxpf-tab li{grid-template-columns:2rem minmax(0,1fr) auto auto}",
    Q + ".mxpf-tab .mxpf-p{font-size:1.4rem}",
    Q + ".mxpf-tab .mxpf-n b{font-size:1.35rem}",
    Q + ".mxpf-tab .mxpf-t b{font-size:1.45rem}",
    Q + ".mxpf-tab em{font:var(--fw-ui) 1.25rem/1.1 var(--font-ui);font-style:normal;color:var(--text-2);white-space:nowrap}",
    Q + ".mxpf-tab li.is-top{box-shadow:inset 0 0 0 .14rem var(--gold-300)}",
    Q + ".mxpf-tab li.is-top.is-me{box-shadow:inset .35rem 0 0 var(--seat,#e7ca90),inset 0 0 0 .14rem var(--gold-300)}",
    Q + ".mxpf-tab.is-two em{display:none}",
    Q + ".mxpf-tab.is-two li{gap:.4rem;padding-right:.5rem;grid-template-columns:1.7rem minmax(0,1fr) auto}",
    Q + ".mxpf-tab.is-two .mxpf-p{font-size:1.25rem}",
    Q + ".mxpf-tab.is-two .mxpf-n b," + Q + ".mxpf-tab.is-two .mxpf-t b{font-size:1.25rem}",
    fk("[data-fit].is-cond") + "{font-family:\"MXW Barlow Condensed\",\"Barlow Condensed\",\"Roboto Condensed\",\"sans-serif-condensed\",\"Arial Narrow\",sans-serif;font-weight:700;letter-spacing:.01em}",
    /* the champion's screen: the fantasy winner's own line, on the right of the title */
    Q + '#mxpPanel[data-kind="season"] .mxp-ph{position:relative;padding-right:15.5rem}',
    Q + '#mxpPanel .mxp-pic{position:absolute;right:0;top:0;width:14.5rem;aspect-ratio:16/9;object-fit:cover;border-radius:.6rem}',
    Q + '#mxpPanel .mxp-pic[hidden]{display:none}',
    Q + '#mxpPanel[data-kind="final"] .mxp-ph{flex-wrap:nowrap}',
    Q + '#mxpPanel[data-kind="final"] .mxp-ph > div:first-child{flex:1 1 auto;min-width:0}',
    Q + ".mxpf-champ{flex:0 0 auto;align-self:center;max-width:40%;padding:.45rem 1rem;border-radius:var(--r-lg);background:#46340f;box-shadow:inset 0 0 0 .14rem #f0d48a;font:var(--fw-ui-strong) 1.25rem/1.25 var(--font-ui);color:#f6e2b4}"
  ].join("\n");
  /* brief 95 B: the rivalries: beside the standings (as many as fit), a panel of their own, the strip of the line-up, the mark in the tower, the chip in the race. Nothing under 14 px on the 960x540 page (1.17rem) */
  var RCSS = [
    Q + ".mxp-rvw{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.12fr);gap:1.4rem;height:100%}",
    Q + ".mxp-rvw > .mxp-res{min-height:0;overflow:hidden}", Q + ".mxp-rvw.is-alone{grid-template-columns:minmax(0,1fr)}",   /* (2026-12-29: the rivalries could not hold one card and stand away: the calendar takes the row) */
    Q + ".mxp-rvs{display:flex;flex-direction:column;gap:.45rem;min-width:0;min-height:0;overflow:hidden}",
    Q + ".mxp-rvs h3{margin:0;font:var(--fw-caps) 1.25rem/1.15 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--gold-200)}",
    /* beside the calendar the card is narrow: the two names have the first line to themselves, the chip stands at the end of the last one */
    Q + ".mxp-rvs .mxp-rv__who{grid-column:1 / -1;flex-wrap:wrap}",
    Q + ".mxp-rvs .mxp-rv__s{grid-column:1;order:4}", Q + ".mxp-rvs .mxp-rv__w{grid-column:2;order:5;align-self:end}", Q + ".mxp-rvs .mxp-rv.is-short > .mxp-rv__s," + Q + ".mxp-rvs .mxp-rv.is-short > .mxp-rv__w{display:none}",
    Q + ".mxp-rvg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem 1.2rem;align-content:start;height:100%}",
    Q + ".mxp-rv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.18rem .7rem;align-items:center;align-content:start;min-width:0;padding:.45rem .8rem .5rem;border-radius:.6rem;background:var(--ink-3);box-shadow:inset 0 0 0 .1rem rgba(231,202,144,.28);font:var(--fw-ui) 1.25rem/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".mxp-rv.is-me{background:#262038;box-shadow:inset .35rem 0 0 var(--seat,#e7ca90)}",
    Q + ".mxp-rv__who{display:flex;align-items:center;gap:.4rem;min-width:0;font:var(--fw-ui-strong) 1.4rem/1.25 var(--font-ui);white-space:nowrap;overflow:hidden}",
    Q + ".mxp-rv__who .mx-pl{flex:none;font-size:1.25rem;line-height:1.05}",
    Q + ".mxp-rv__m{display:inline-flex;align-items:center;gap:.4rem;min-width:0;max-width:100%}",
    Q + ".mxp-rv__m > span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}",
    Q + ".mxp-rv .is-cond{font-family:\"MXW Barlow Condensed\",\"Barlow Condensed\",\"Roboto Condensed\",\"sans-serif-condensed\",\"Arial Narrow\",sans-serif;letter-spacing:.01em}",   /* (fitRiv) */
    Q + ".mxp-rv__who i{flex:none;font-style:normal;font-weight:var(--fw-ui);font-size:1.25rem;color:var(--text-2)}",
    Q + ".mxp-rv__w{justify-self:end;padding:.12rem .6rem .16rem;border-radius:var(--r-pill);background:rgba(231,202,144,.16);box-shadow:inset 0 0 0 .1rem rgba(231,202,144,.5);font:var(--fw-ui-strong) 1.25rem/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap}",
    Q + ".mxp-rv.is-blood > .mxp-rv__w{background:#4a1016;box-shadow:inset 0 0 0 .1rem #ff8d86;color:#ffd3cf}",
    Q + ".mxp-rv__h{grid-column:1 / -1;position:relative;height:.32rem;border-radius:var(--r-pill);background:rgba(255,255,255,.12);overflow:hidden}",
    Q + ".mxp-rv__h i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:linear-gradient(90deg,var(--gold-300),var(--gold-100))}",
    Q + ".mxp-rv.is-blood > .mxp-rv__h i{background:linear-gradient(90deg,#a3151f,#ff6a5e)}",
    Q + ".mxp-rv__y{grid-column:1 / -1}",
    Q + ".mxp-rv__s{grid-column:1 / -1;font-size:1.25rem;color:var(--text-2)}",
    Q + ".mxp-rv__s b{color:var(--gold-100);font-weight:var(--fw-ui-strong)}",
    Q + ".mxp-rv__t{grid-column:1 / -1;min-width:0}", Q + ".mxp-rv__t > span{display:block}", Q + ".mxp-rv.is-run .mxp-rv__t > span{display:inline}",
    Q + ".mxp-rvh .mxp-rv__h{display:none}",
    Q + ".mxp-rvh{flex:0 0 39rem;min-width:0;align-self:flex-start}",
    Q + '#mxpPanel[data-kind="standings"] .mxp-ph,' + Q + '#mxpPanel[data-kind="lineup"] .mxp-ph{flex-wrap:nowrap}',
    Q + '#mxpPanel[data-kind="standings"] .mxp-ph > div:first-child,' + Q + '#mxpPanel[data-kind="lineup"] .mxp-ph > div:first-child{flex:1 1 auto;min-width:0}',
    Q + ".mxp-rvh .mxp-rv{padding:.28rem .8rem .32rem;gap:.08rem .7rem}",
    /* the results: the sentence about two rivals stands in the free room beside the title, over the chips (fitRiv: its left edge): the head is as tall as without it, the list keeps every row */
    Q + '#mxpPanel[data-kind="results"] .mxp-ph{position:relative}',
    Q + ".mxp-ph .mxp-rvl{position:absolute;top:0;right:0;left:45%;margin:0;font-size:1.25rem;line-height:1.25;text-align:right;text-wrap:balance;color:var(--text-1)}",
    Q + ".mxp-ph .mxp-rvl b{color:var(--gold-100)}",
    Q + ".mxp-out{margin-left:.5rem;font-size:.72em;opacity:.8;white-space:nowrap}",   /* number 9: out, back at round N */
    Q + ".mxp-out2{margin:.3rem 0 0;font-size:1.05rem;line-height:1.25;color:var(--text-1);opacity:.9}",
    Q + ".mxp-tower li.is-rival .mxp-tf::after," + Q + ".mxp-tower li.is-rival .mxp-ts::after{content:\" rival\";font-weight:800;color:#ff9d94}",
    Q + ".mxp-chip.is-rival{background:rgba(74,16,22,.9);box-shadow:inset 0 0 0 .1rem #ff8d86;color:#ffd3cf}",
    Q + ".mxp.is-full .mxp-chip.is-rival{background:rgba(74,16,22,.86);color:#ffe3e0}"
  ].join("\n");
  (function addRivCSS() { if (document.getElementById("mxp-riv-css")) return; var st = document.createElement("style"); st.id = "mxp-riv-css"; st.textContent = RCSS; document.head.appendChild(st); })();
  (function addFanCSS() { if (document.getElementById("mxp-fan-css")) return; var st = document.createElement("style"); st.id = "mxp-fan-css"; st.textContent = FCSS; document.head.appendChild(st); })();

  /* ---------- the Party audit (2026-12-27): what the first look at the TV found. The announcers' captions were NEVER on the TV while the race picture fills it (the band
     was display:none in full-screen mode and on the long lists), so the pre-race show, the talk in the race and the post-race show could not be read; they are a slim
     strip at the bottom of the screen now, over the picture, only while a line is on air (never a box that takes room). Text on the TV is never under 15 px. ---------- */
  var ACSS = [
    'html[data-pgame="mxwar"]{--fs-micro:1.25rem;--fs-xs:1.25rem;--fs-sm:1.25rem;--fs-md:1.3rem}',
    "html[data-tv] .bg-topbar__title{max-width:38rem}",
    Q + ".mxp.has-cap{grid-template-rows:minmax(0,1fr)}",
    Q + ".mxp.has-cap > .mxp-side{grid-row:1}",
    Q + ".mxp.has-cap > .mxp-panel{bottom:0}",
    Q + ".mxp.has-cap > .mxp-cap," + Q + ".mxp.has-cap.is-annshow > .mxp-cap," + Q + ".mxp.has-cap.is-full > .mxp-cap," + Q + ".mxp.has-cap.is-panel.is-list > .mxp-cap{display:flex;position:fixed;grid-area:auto;left:50%;right:auto;top:auto;bottom:.45rem;width:max-content;max-width:92vw;height:auto;margin:0;transform:translateX(-50%);z-index:60;background:none;box-shadow:none;overflow:visible;pointer-events:none;min-height:3.6rem;align-items:flex-end}",   /* (2026-12-29: min-height: the band of a two-line caption stays, empty or not, so a toast that comes before the line stands above it as well) */
    Q + ".mxp-cap .bgv-cap{position:relative;left:auto;bottom:auto;margin:0;max-width:92vw;max-height:none;padding:.3rem 1rem .35rem .8rem;background:rgba(12,9,6,.93)}",
    Q + ".mxp-cap .bgv-cap__text," + Q + ".mxp.is-annshow > .mxp-cap .bgv-cap__text{font-size:1.25rem;line-height:1.25;-webkit-line-clamp:2}",
    Q + ".mxp-cap .bgv-cap__who{font-size:1.25rem}",
    Q + ".mxp-capidle{display:none}",
    Q + ".mxp.is-full .mxp-banner{bottom:4.6rem}",
    /* results: the head is a small grid (the eyebrow and the rivals, the title and the holeshot / fastest lap chips, then the line of who won): nothing wraps under or over another */
    Q + '#mxpPanel[data-kind="results"] .mxp-ph{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:1rem;row-gap:.1rem;align-items:end}',
    Q + '#mxpPanel[data-kind="results"] .mxp-ph > div:first-child{display:contents}',
    Q + '#mxpPanel[data-kind="results"] .mxp-ph .bg-eyebrow{grid-area:1/1;white-space:nowrap}',
    Q + '#mxpPanel[data-kind="results"] .mxp-ph h2{grid-area:2/1}',
    Q + '#mxpPanel[data-kind="results"] .mxp-ph > div:first-child > p{grid-area:3/1/4/3;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    Q + '#mxpPanel[data-kind="results"] .mxp-ph .mxp-rvl{position:static !important;grid-area:1/2;margin:0;text-align:right;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:1.15;overflow:hidden;font-size:var(--fs-sm)}',   /* (the audit: the rivals' sentence was cut after one line: two lines now) */
    Q + '#mxpPanel[data-kind="results"] .mxp-sum{grid-area:2/2;justify-content:flex-end;flex-wrap:nowrap;min-width:0}',
    Q + '#mxpPanel[data-kind="results"] .mxp-sum .mxp-chip{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:var(--fs-sm)}',
    Q + ".mxp-res{gap:.12rem 1.25rem}",
    Q + ".mxp-acts .bg-btn small{white-space:nowrap}",
    Q + "#relayhint{display:none}",
    Q + "#startBtn:disabled .bg-btn__sub,html[data-pgame=\"mxwar\"] #startBtn[disabled] .bg-btn__sub{opacity:1;color:var(--text-2)}",
    Q + ".bg-motifs{display:none !important}",   /* the party hub draws dice, boxes and two overlapping playing cards behind the lobby: not in this game */
    "body.mx-capon .bg-hintbar{visibility:hidden}",
    Q + ".mxp-res li{line-height:1.2;font-size:var(--fs-micro)}"
  ].join("\n");
  (function addAuditCSS() { if (document.getElementById("mxp-audit-css")) return; var st = document.createElement("style"); st.id = "mxp-audit-css"; st.textContent = ACSS; document.head.appendChild(st); })();
  /* ================= the lobby =================
     cfg = {version, over: {the War rows + fill, nonTitle, others}, keep: {fill, nonTitle, others} (kept across a Version change, which
     clears cfg.over), series, sid, length, resume} */
  var KEEPK = ["fill", "nonTitle", "others", "quali", "fantasy", "rivals", "rough", "ruts"];
  function defaults() { return { version: "three", over: {}, keep: { fill: "full", nonTitle: true, others: "ask" }, series: "sx", sid: null, length: "real", resume: false }; }
  function fixSeason(c) {
    if (!LONG[c.series]) c.series = "sx";
    var si = seasonInfo(c.sid);
    if (si && si.tier && MX.Class) { var bs = MX.Class.baseId(c.sid); if (bs && bs !== c.sid && seasonInfo(bs)) { c.sid = bs; si = seasonInfo(bs); } }   /* a stored small-class id goes to its premier (a running save of a small-class season, G.tier, still opens by its own G) */
    if (!si || si.series !== c.series) { var list = seasonsOf(c.series); c.sid = list.length ? list[0].id : null; }
    c.length = RD.MODE_OF[c.length] || "real";
  }
  function keep(c) {
    if (!c.over) c.over = {}; if (!c.keep) c.keep = {};
    KEEPK.forEach(function (k) { if (c.over[k] != null) c.keep[k] = c.over[k]; else if (c.keep[k] != null) c.over[k] = c.keep[k]; });
  }
  function clean(x) {
    var d = defaults(); if (!x || typeof x !== "object") return d;
    x = JSON.parse(JSON.stringify(x));
    if (RC.VERSIONS.some(function (v) { return v.id === x.version; })) d.version = x.version;
    if (x.over && typeof x.over === "object") Object.keys(x.over).forEach(function (k) { if (DEF_WAR.hasOwnProperty(k) || KEEPK.indexOf(k) >= 0) d.over[k] = x.over[k]; });
    if (x.keep && typeof x.keep === "object") KEEPK.forEach(function (k) { if (x.keep[k] != null) d.keep[k] = x.keep[k]; });
    if (LONG[x.series]) d.series = x.series;
    if (seasonInfo(x.sid)) d.sid = x.sid;
    if (x.length) d.length = x.length;
    if (x.one) { d.one = true; d.oneN = +x.oneN || null; d.oneW = x.oneW || ""; }   /* number 36: one race */
    fixSeason(d); keep(d);   /* (resume stays false: the host's Continue last game took its place, brief 120) */
    return d;
  }
  function warOpts(c) { var o = {}, k, v = c.over || {}; for (k in DEF_WAR) o[k] = DEF_WAR[k]; o.version = c.version || "three"; for (k in v) if (DEF_WAR.hasOwnProperty(k) && k !== "version") o[k] = v[k];
    if (v.real === undefined && v.form !== undefined) o.real = v.form ? "form" : "off";   /* (Real riders' strength: a lobby setting saved with the old "Real form" switch keeps its meaning: off = Off, on = the old edges) */
    o.form = o.real === "form"; return o; }
  function effOpts(c) {
    var wo = warOpts(c), w = RC.normalize(RC.mergeOpts(wo), 22), o = {};
    for (var k in DEF_WAR) o[k] = w[k];
    o.fg = w.fg || "off";   /* (brief 91: race.js keeps no key for Off) */
    o.real = w.real || (wo.real === "form" ? "form" : "off");   /* (race.js keeps no key for Off) */
    o.version = c.version; o.cards = warOpts(c).cards === "auto" ? "auto" : w.cards;   /* mxtime: Auto = 52 cards in a stadium race of more than 16 laps, else 26 (season.js) */
    o.fill = (c.over && c.over.fill) || (c.keep && c.keep.fill) || "full";
    o.nonTitle = (c.over && c.over.nonTitle != null) ? !!c.over.nonTitle : (c.keep && c.keep.nonTitle != null) ? !!c.keep.nonTitle : true;
    o.others = (c.over && c.over.others) || (c.keep && c.keep.others) || "ask";
    if (MX.Quali) { o.quali = keptOn(c, "quali"); if (MX.Fantasy) o.fantasy = keptOn(c, "fantasy"); }   /* fix49 */
    if (MX.Rivals) o.rivals = keptOn(c, "rivals");   /* brief 95 B */
    if (MX.Rough) o.rough = ((c.over && c.over.rough) || (c.keep && c.keep.rough)) === "off" ? "off" : "on";   /* number 10: rough stuff: on | clean | off (the same default as the solo page) */
    o.ruts = !(c.over && c.over.ruts === false) && !(c.keep && c.keep.ruts === false);   /* number 20: ruts that remember (On unless the lobby turned it Off) */
    return o;
  }
  function keptOn(c, k) { if (k === "quali" || k === "fantasy" || k === "rivals") return true;   /* (the CEO, 2026-12-26: "no fantasy picks in party mode": the TV had kept Off from a season of before; the rule rows are gone, so a new season always has them) */ return (c.over && c.over[k] != null) ? !!c.over[k] : (c.keep && c.keep[k] != null) ? !!c.keep[k] : true; }   /* fix49: qualifying and fantasy picks are On for a new season (not in defaults(): a changed default would make the TV forget its last lobby) */
  function fillOf(c) { return (c.over && c.over.fill) || (c.keep && c.keep.fill) || "full"; }
  function nonTitleOf(c) { return (c.over && c.over.nonTitle != null) ? !!c.over.nonTitle : (c.keep && c.keep.nonTitle != null) ? !!c.keep.nonTitle : true; }
  var HDESC = {
    onlyTied: "On (the usual way): only the riders tied for the top card go to war. Off: everyone joins the war (Pagat).",
    outLoses: "Official (off): your last card plays for the whole war. On: too few cards for a war and you are out of the race.",
    quali: "Before every round all the riders do two timed sessions on that track. The TV shows the fastest ten, every phone how everybody did. A rider who is quick today is quick in the race too.",
    fantasy: "After qualifying everybody picks on their own phone, in secret, who finishes 1st to 5th and who takes the bonus place. Points for every round, against the two announcers too.",
    rivals: MX.Rivals ? MX.Rivals.HELP : "",   /* brief 95 B */
    rough: MX.Rough ? MX.Rough.HELP : "",   /* number 10 */
    ruts: "The dirt is smooth at the first gate. Every bike digs where it really rides, so after a few laps the corners are cut up on the lines most riders took, and the Main's track is not the heat's. Off: the old fixed ruts. Only how the track looks and where riders choose their line; no lap time or result changes.",   /* number 20, brief 81 */
    fg: "On (the standard): the gate drops and everybody goes at the same moment, full gas, like a real start; the pack goes into turn 1 together and strings out on the first lap. Off: the old start, the back of the field leaves slowly. A race already under way keeps its start.",
    real: "Realistic (the standard): the riders who finished best that real year usually fight for the wins. Still War: luck decides, anyone can crash, and every player rides at a good top-10 rider's level, so anybody can win. Light: half as much. Strong: the stars win more often. Off: every rider equal."
  };
  var VERS = RC.VERSIONS.map(function (v) { return { id: v.id, name: v.name, tag: v.tag, desc: v.id === "three" ? "The CEO's War: 3 face down, the 4th decides every war. Falls are few, as in a real race: about one in a heat, two or three in a main, about five in an outdoor moto of forty. Every fall has a reason you can see: too much gas on a jump, a bad landing, the whoops, a bad rut, too fast into a turn, or contact with another rider. A rider who falls loses real time and places, and a hard one ends his race. Every fall brings out the yellow flag." : "1 face down, the next card decides. Falls as in Three-card War: few, and they cost real time." }; });
  function rows(c) {
    var legacy = !!c && warOpts(c).real === "form";   /* (a setting saved with the old Real form on shows it until another strength is picked) */
    var out = RC.HOUSE.map(function (h) { return [h[0], h[1], h[2], h[0] === "real" && legacy ? h[3].concat([["form", "The old Real form"]]) : h[3], h[4] ? 0 : 1]; });   /* race.js row[4] = House; the Party lobby's row[4] = official */
    out.push(["fill", "Fill the gate", "choice", [["full", "The year's full program"], ["roster", "Real riders only (smaller races)"]], 1]);
    out.push(["nonTitle", "Race the rounds that paid no points", "bool", null, 1]);
    out.push(["others", "Races without phones", "choice", [["ask", "Ask: watch or sim"], ["sim", "Sim them to results"], ["watch", "Watch them"]], 0]);
    if (MX.Quali) { out.push(["quali", "Qualifying laps", "bool", null, 1]); if (MX.Fantasy) out.push(["fantasy", "Fantasy top five", "bool", null, 0]); }   /* fix49 (briefs 108 A / 109) */
    if (MX.Rivals) out.push(["rivals", "Rivalries", "bool", null, 0]);   /* brief 95 B */
    out.push(["ruts", "Ruts remember the riders", "bool", null, 0]);   /* number 20, brief 81 */
    return out;
  }
  /* ================= SAVE AND CONTINUE (brief 120) =================
     What the host keeps for this game: {v, G, ann, at, ms0}. ms0 = the play clock when this season began. G = the whole season, plain JSON, a race under way included (the solo page saves the same: it goes on at the hand it was saved at, with the same
     cards, so the same race); ann = the announcers' memory; at = the screen the evening was left at {k: the panel, sim}. Pure pieces, no DOM (tests: PartyGames.tv("mxwar").saveKit). A save that is
     damaged, of another format or not of this table is refused by a throw: the host then says so and starts a new season. */
  var SAVE = (function () {
    var PANELS = /^(season|standings|quali|picks|lineup|results|podium|fantasy|final)$/;
    function bad(why) { throw new Error("Motocross War save refused: " + why); }
    function obj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
    /* the words of the Continue line: "1998 Motocross, round 5 of 12, Moto 2 under way" */
    function text(sn) {
      try {
        var G = sn.G, r = G.race && G.round ? G.round.races.filter(function (x) { return x.key === G.rkey; })[0] : null;
        return G.year + " " + SHORTS[G.series] + (G.tier ? " " + G.cls : "") + (G.over ? ", season over" : ", round " + Math.min(G.ri + 1, G.cal.length) + " of " + G.cal.length + (r ? ", " + r.label + (G.race.phase === "gate" ? " on the gate" : " under way") : ""));
      } catch (e) { return ""; }
    }
    function unpack(sn, n) {
      if (!obj(sn)) bad("no data"); if (sn.v !== SAVEV) bad("another format");
      var G = sn.G, errs = null; if (!obj(G)) bad("no season");
      if (G.id !== ID || G.v !== S.VER) bad("not a season of this game");
      if (!LONG[G.series] || !obj(G.o) || !obj(G.riders) || !obj(G.pts) || !obj(G.st) || !Array.isArray(G.cal) || !G.cal.length || !Array.isArray(G.results) || !Array.isArray(G.roster) || !Array.isArray(G.log) || !Array.isArray(G.humans) || !G.humans.length) bad("not a whole season");
      if (n != null && G.humans.length !== n) bad(G.humans.length + " riders of the table, not " + n);
      try {   /* everything the screens read is read once here, and a race under way turns one hand on a copy: what cannot be played never reaches the game */
        S.upgrade(G); errs = S.check(G);
        if (!errs.length) {
          var nx = S.next(G); S.standings(G); S.redPlate(G); S.nextChoices(G, IDX);
          G.cal.forEach(function (c) { S.calFormat(G, c).finals.kind.length; }); G.humans.forEach(function (h) { if (!G.riders[h].name) throw new Error("a rider without a name"); });
          if (!G.over && !(nx && nx.t === "race" && nx.round)) errs = ["nothing comes next"];
          if (G.round) { S.cuts(G); if (!G.race && !RD.entrants(G.round).length) errs = ["an empty race"]; }
          if (G.race) { RC.standings(G.race); if (!G.round || !G.round.races.some(function (r) { return r.key === G.rkey; }) || !G.rmap.every(function (id) { return !!G.riders[id]; })) errs = ["the race under way"]; else if (!G.race.over) RC.step(JSON.parse(JSON.stringify(G.race))); }
          if (MX.Fantasy && G.fan) MX.Fantasy.standings(G);
          if (MX.Rivals && G.rv) try { MX.Rivals.top(G, 0, { min: 0 }).forEach(function (P) { MX.Rivals.view(G, P); }); } catch (e) { delete G.rv; }   /* brief 95 B: a damaged rivalry book costs the book, never the season */
        }
      } catch (e) { bad("unreadable: " + String(e && e.message || e)); }
      if (errs && errs.length) bad("does not add up: " + errs[0]);
      return { G: G, day: obj(sn.day) ? sn.day : null, ann: obj(sn.ann) && sn.ann.v === 1 ? sn.ann : null, at: obj(sn.at) && PANELS.test(String(sn.at.k)) ? { k: String(sn.at.k), sim: sn.at.sim ? 1 : 0 } : null, ms0: +sn.ms0 > 0 ? +sn.ms0 : 0 };
    }
    /* the lobby settings of a season (an old save kept none): its year, length and rules */
    function cfgOf(G) {
      var c = defaults(), w = G.o.war || {}, k; c.version = w.version || "three"; c.series = G.series; c.sid = G.sid; c.length = G.o.length;
      for (k in DEF_WAR) if (k !== "version" && k !== "form" && w[k] !== undefined && String(w[k]) !== String(DEF_WAR[k])) c.over[k] = w[k];
      c.keep.fill = G.o.fill; c.keep.nonTitle = G.o.nonTitle; c.keep.quali = G.o.quali === "on"; c.keep.fantasy = G.o.fantasy === "on"; c.keep.rivals = G.o.rivals === "on"; if (G.o.rough) c.keep.rough = G.o.rough; c.keep.ruts = G.o.ruts === "on";
      return clean(c);
    }
    /* the old private autosave {v: 1, G, t, ann} as the host's saved game, or null. It never said who was a person: the phones sit down first, so the computers are the last seats, and their names are from names.js */
    function convertOld(old, colors) {
      try {
        if (!obj(old) || old.v !== 1 || !obj(old.G) || !Array.isArray(old.G.humans) || !colors || old.G.humans.length > colors.length) return null;
        var sn = { v: SAVEV, G: old.G, ann: old.ann || null, at: null }, G = sn.G, n = G.humans.length, k = n, N = window.Names; unpack(sn, n);
        while (k > 1 && N && N.has && N.has(G.riders[G.humans[k - 1]].name)) k--;
        var cfg = cfgOf(G);
        return { ts: +old.t > 0 ? +old.t : Date.now(), gv: SAVEV, title: "Motocross War", vname: versionName(cfg), prog: text(sn), seats: G.humans.map(function (h, i) { return { c: colors[i], name: String(G.riders[h].name), human: i < k }; }),
          cfg: { cpu: n - k, pg: cfg }, speed: "medium", skill: G.o.skill || "normal", snap: sn };
      } catch (e) { return null; }
    }
    /* once: the first time the game is picked after the update. A host save wins; a move that fails (storage full) or a save that cannot be used leaves the old key alone (nothing else reads it) */
    function adopt() {
      try {
        var PS = window.PartySave, ent = P.get && P.get(ID), raw = localStorage.getItem(OLDKEY); if (raw == null || !PS || !PS.put || !ent || !ent.colors) return false;
        if (!PS.peek(ID)) { var env = convertOld(JSON.parse(raw), ent.colors), r = env && PS.put(ID, env); if (!r || !r.ok) return false; }
        localStorage.removeItem(OLDKEY); return true;
      } catch (e) { return false; }
    }
    return { gv: SAVEV, text: text, unpack: unpack, cfgOf: cfgOf, convertOld: convertOld, adopt: adopt };
  })();
  /* the season's BIG PREVIEW (the picker): its track drawn big, the year, the series, the calendar and the year's top riders (as mxwar/game.js preview) */
  var pvSeq = 0;
  function preview(id) {
    var si = seasonInfo(id), el = document.createElement("div"); el.className = "mx-pv";
    if (!si) return el;
    var F = IDX.formats[si.format];
    el.innerHTML = '<div class="mx-pv__band"><div class="mx-pv__art">' + A.track(si.series === "mx" ? "outdoor" : "stadium", "mxp" + (++pvSeq)) + '</div><span class="mx-pv__y">' + si.year + '</span>' +
      '<span class="mx-pv__h"><span class="mx-pv__s">' + esc(LONG[si.series] + " · " + si.cls) + '</span><span class="mx-pv__c">' + esc(plural(si.rounds, "round") + " · " + (F && F.finals.kind === "moto" ? "motos and overall" : F && F.qual.length ? F.qual.map(function (q) { return q.label; }).join(", ") + ", " + F.finals.label : "Main")) + '</span></span></div>' +
      '<div class="mx-pv__body"><span class="mx-pv__load">Loading the season...</span></div>';
    loadSeason(id).then(function (D) { fillPreview(el, D); }, function () { var l = el.querySelector(".mx-pv__load"); if (l) l.textContent = "Offline: this season loads when you are online."; });
    return el;
  }
  function fillPreview(el, D) {
    var body = el.querySelector(".mx-pv__body"); if (!body) return;
    var top = D.riders.filter(function (r) { return r.pos != null; }).sort(function (a, b) { return a.pos - b.pos; }).slice(0, 8);
    body.innerHTML = '<div class="mx-pv__col"><span class="mx-pv__lab">' + (D.series === "mx" ? "Tracks" : "Cities") + '</span><div class="mx-pv__cities">' +
      D.rounds.map(function (r) { return '<span class="mx-pv__city"><b>' + r.n + "</b> " + esc(r.city || r.venue) + "</span>"; }).join("") + '</div></div>' +
      '<div class="mx-pv__col"><span class="mx-pv__lab">Top riders</span><ol class="mx-pv__riders">' +
      top.map(function (r) { return '<li><span class="mx-pv__rk">' + r.pos + '</span><span class="mx-pl' + (r.ns === "a" ? " is-gen" : "") + '" style="' + A.mkStyle(r.bike) + '">' + (r.num != null ? r.num : "-") + '</span><span class="mx-pv__nm">' + esc(r.name) + '</span>' + (r.bike ? '<span class="mx-mk" style="' + A.mkStyle(r.bike) + '">' + esc(r.bike) + "</span>" : "") + "</li>"; }).join("") + "</ol></div>";
    if (el._fit) fitPreview(el, el._fit);
  }
  function fitPreview(pic, o) {
    var el = pic.classList && pic.classList.contains("mx-pv") ? pic : pic.querySelector && pic.querySelector(".mx-pv"); if (!el || !o) return;
    el._fit = o;
    el.classList.toggle("is-narrow", o.width < 520);
    el.style.setProperty("--pv-fs", Math.max(15, Math.min(o.width / 26, 16.5)).toFixed(1) + "px");
    var box = el.querySelector(".mx-pv__cities");
    if (box) {   /* the cities that don't fit are counted, never squeezed under the floor */
      var chips = [].slice.call(box.querySelectorAll(".mx-pv__city")), more = box.querySelector(".mx-pv__more"), n = chips.length;
      chips.forEach(function (c) { c.hidden = false; }); if (more) more.remove(); more = null;
      while (n > 1 && box.scrollHeight > box.clientHeight + 1) { n--; chips[n].hidden = true; if (!more) { more = document.createElement("span"); more.className = "mx-pv__more"; box.appendChild(more); } more.textContent = "+" + (chips.length - n) + " more"; }
    }
    var ol = el.querySelector(".mx-pv__riders");
    if (ol) { var li = [].slice.call(ol.children), m = li.length; li.forEach(function (x) { x.hidden = false; }); while (m > 1 && ol.scrollHeight > ol.clientHeight + 1) { m--; li[m].hidden = true; } }
  }
  /* number 36 (the CEO, 2026-12-26: "exhibition or just a single race"): the whole season or one race of it, picked by its track (mxwar/onerace.js, the same as on the phone page) */
  function oneHTML(cfg) { var O = MX.OneRace, D = window.MXWarData && window.MXWarData[cfg.sid]; if (!O) return ""; var r = cfg.one && D ? O.find(D, cfg.oneN) : null, x = r ? O.words(D, r) : null; if (r) { cfg.oneN = r.n; cfg.oneW = x.name; }
    return '<div class="bg-seg mxp-seg mxp-seg--2" role="group" aria-label="The whole season or one race">' + [["0", "Whole season"], ["1", "One race"]].map(function (s) { var on = (s[0] === "1") === !!cfg.one; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxone="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      (cfg.one ? '<button type="button" class="bg-row aibtn mxp-year" id="mxpRound" aria-label="Race: ' + esc(x ? x.name : "choose") + '. Choose the race"><span class="bg-row__main"><span class="bg-row__title">' + esc(x ? x.name : "Choose the race") + '</span><span class="bg-row__desc">' + esc(x ? x.sub : "loading the season") + '</span></span><span class="mxp-chev" aria-hidden="true" data-icon="chevron"></span></button>' : ""); }
  function openRounds(api, cfg) { var B = BG(), O = MX.OneRace, id = cfg.sid; if (!B || !B.picker || !O) { api.toast("The race list didn't load."); return; }
    loadSeason(id).then(function (D) { var r = O.find(D, cfg.oneN); var old = function () { B.picker.open({ eyebrow: "Choose the race", title: D.year + " " + LONG[D.series], sub: "One race of that season, with the real riders of that year.", groups: [{ head: plural(D.rounds.length, "race"), items: O.items(D) }], chosen: String(r.n), aspect: 4 / 3,
      render: function (n) { return O.pic(D, n); }, pickLabel: "Race here", keepLabel: "Keep this race", refocus: "#mxpRound", onPick: function (n) { cfg.oneN = +n; api.redraw(); } }); };
      if (MX.TrackPick) MX.TrackPick.rounds({ D: D, chosen: r.n, long: LONG, onPick: function (n) { cfg.oneN = +n; api.redraw(); }, refocus: "#mxpRound" }).then(function (ok) { if (!ok) old(); }, old); else old(); }, function () { api.toast("Couldn't load that season (offline?)."); }); }
  function openYears(api, cfg) {
    var B = BG(); if (!B || !B.picker) { api.toast("The year list didn't load."); return; }
    fixSeason(cfg);
    var list = seasonsOf(cfg.series), groups = [], byDec = {};
    list.forEach(function (s) {
      var d = Math.floor(s.year / 10) * 10; if (!byDec[d]) { byDec[d] = { head: d + "s", items: [] }; groups.push(byDec[d]); }
      byDec[d].items.push({ id: s.id, name: String(s.year), meta: s.cls + " · " + plural(s.rounds, "round"), desc: "The real calendar and riders", detail: s.riders + " riders", tags: [] });
    });
    var oldY = function () { B.picker.open({ eyebrow: "Choose the year", title: LONG[cfg.series], sub: "Every season from " + list[list.length - 1].year + " to " + list[0].year + ": the real calendar and the real " + (list[0].cls || "premier") + " riders of that year.",
      groups: groups, chosen: cfg.sid, aspect: 4 / 3, render: function (id) { return preview(id); }, fit: function (pic, id, o) { pic._fit = o; fitPreview(pic, o); },
      pickLabel: "Race this season", keepLabel: "Keep this season", refocus: "#mxpYear",
      onPick: function (id) { cfg.sid = id; api.redraw(); } }); };
    if (MX.TrackPick) MX.TrackPick.years({ list: list, chosen: cfg.sid, long: LONG, onPick: function (id) { cfg.sid = id; api.redraw(); }, refocus: "#mxpYear" }).then(function (ok) { if (!ok) oldY(); }, oldY); else oldY();
  }
  var lobbyObs = null, lobbySig = "";
  /* the announcers (mxwar/booth.js): the TV speaks and shows captions, the phones are silent; the choice is kept on this device (as in the phone game's Menu) */
  /* fix46b: the lobby says in plain words whether the TV can SPEAK ("Voice: ON, male English voice Aaron." / "Voice: OFF because this TV has no English speech voice installed. Captions only."),
     from BGVoice.status() (ui/voice.js) for the stored mode, and has a Test voice button. The line is refreshed when the voice engine says it is ready (it starts asynchronously on a Fire TV). */
  /* (v48) the lobby also asks BGVoice to use the voice picked here (kept on this TV), so the status line and the Test voice are in the picked voice before any race exists */
  function annApplyPick() { try { var s = MX.Booth.stored(); if (window.BGVoice && BGVoice.setVoice) { BGVoice.setVoice("a", s.a || ""); BGVoice.setVoice("b", s.b || ""); } } catch (e) { } }
  function annStatus() { try { if (recOn() && MX.Booth.stored().mode === "voice") return MX.Booth.voiceStatus("voice"); annApplyPick(); return window.BGVoice && BGVoice.status ? BGVoice.status({ mode: MX.Booth.stored().mode }) : null; } catch (e) { return null; } }
  function annWhyHTML() { var st = annStatus(); var rec = false; try { rec = recOn() && MX.Booth.stored().mode === "voice"; } catch (e) { } return "<b>Announcers:</b> " + esc(st ? st.text : "Voice: starting.") + (rec ? " Adam calls the race and Eric adds the colour, out loud and in captions on the TV; the phones stay silent." : " Two commentators, Adam and Eric, call every race on the TV, out loud and in captions; the phones stay silent."); }
  var annWatched = false;
  function annWatch() {
    if (annWatched || !window.BGVoice || !BGVoice.onReady) return; annWatched = true;
    BGVoice.onReady(function () { var w = document.getElementById("mxpAnnWhy"); if (w && w.isConnected) w.innerHTML = annWhyHTML(); var d = document.getElementById("mxpAnnVoiceD"); if (d && d.isConnected) d.textContent = annVoiceDesc(); });
  }
  /* (v48) "Announcer voice": Auto (the best quality voice this TV has) then every English voice it has, best first; OK / click goes to the next one and plays a short
     sample in it (the choice is kept on this TV). The Fire TV app picks its own voice (the page cannot choose it): the row says so. */
  function annVoiceList() { try { var v = window.BGVoice ? BGVoice.voices() : null; return v && (v.engine === "speech" || (v.engine === "native" && v.canPick)) && v.list ? v.list : []; } catch (e) { return []; } }
  function annVoiceDesc() {
    var V = window.BGVoice, v = null, pick = MX.Booth.stored().a, lab = MX.Booth.voiceLabel;
    try { v = V.voices(); annApplyPick(); v = V.voices(); } catch (e) { return "Looking for this TV's voices."; }
    if (v.engine === "native" && !v.canPick) return "The Fire TV app chooses its own voice (" + (v.a ? v.a.label || v.a.name : "the TV's speech engine") + "). A newer app will let you choose one here.";
    if (v.engine !== "speech" && v.engine !== "native") { var r = V.ready(); return r && r.ready ? "This TV has no speech voice, so there is nothing to choose." : "Looking for this TV's voices."; }
    var list = v.list, names = list.map(function (x) { return x.name; }), i = pick ? names.indexOf(pick) : -1;
    if (!list.length) return "Looking for this TV's voices.";
    if (i < 0) return "Auto: " + (v.a ? lab(v.a) : "the best voice") + (list.length > 1 ? ". Press OK to try the next of " + list.length + " voices." : ". This TV has only this one English voice.");
    return "Chosen: " + lab(list[i]) + ". Voice " + (i + 1) + " of " + list.length + ". Press OK for the next one; after the last, back to Auto.";
  }
  function annVoiceNext() {
    var V = window.BGVoice, list = annVoiceList(); if (!V || !list.length) return;
    var names = list.map(function (x) { return x.name; }), cur = MX.Booth.stored().a, i = cur ? names.indexOf(cur) : -1;
    var next = i + 1 >= names.length ? "" : names[i + 1];   /* Auto, voice 1, voice 2 ... the last, Auto */
    try { MX.Booth.store({ a: next }); V.setVoice("a", next); } catch (e) { }
    var d = document.getElementById("mxpAnnVoiceD"); if (d) d.textContent = annVoiceDesc();
    var w = document.getElementById("mxpAnnWhy"); if (w) w.innerHTML = annWhyHTML();
    if (MX.Booth.stored().mode === "voice") { try { V.mode("voice"); V.stop(); V.speak("Adam here, and this is how I sound. Ready when you are.", { who: "a", interrupt: true, ttl: 15000, tier: "T1" }); } catch (e) { } }
  }
  function annTest() {
    var V = window.BGVoice, d = document.getElementById("mxpAnnTestD"), m = MX.Booth.stored().mode; if (!V || !V.test || !d) return;
    if (m !== "voice") { d.textContent = m === "off" ? "The announcers are Off: choose Announcers on, then press Test voice." : "Captions only is selected, so nothing is spoken: choose Announcers on, then press Test voice."; return; }
    try { V.mode("voice"); V.stop(); } catch (e) { }
    if (recOn()) { var rh = MX.BoothClips.hear({ onLine: function (i, text) { var x = document.getElementById("mxpAnnTestD"); if (x && x.isConnected) x.textContent = "Now: " + text; } }); d.textContent = rh.queued ? "Playing: " + rh.said : "Nothing recorded to play yet."; return rh; }
    var r = V.test(); d.textContent = "Playing: Adam here. This is a test of the announcers, and I'm glad you could join us. Can you hear me?";
    setTimeout(function () {
      var st = V.status({ mode: m }), x = document.getElementById("mxpAnnTestD"), w = document.getElementById("mxpAnnWhy"); if (w && w.isConnected) w.innerHTML = annWhyHTML();
      if (x && x.isConnected) x.textContent = (st.lastText ? st.lastText + " " : "") + (st.ok ? "If you heard nothing, turn the TV up or check its speech settings." : st.text);
    }, 2200);
    return r;
  }
  /* (fix10) Hear the rider names: the caller says 8 hard names one after another (what he says in a race: the table, else the rules), each shown here as it is spoken */
  function annNames() {
    var V = window.BGVoice, d = document.getElementById("mxpAnnNamesD"), m = MX.Booth.stored().mode; if (!V || !MX.Booth.hearNames || !d) return;
    if (m !== "voice") { d.textContent = m === "off" ? "The announcers are Off: choose Announcers on, then press Hear the rider names." : "Captions only is selected, so nothing is spoken: choose Announcers on, then press Hear the rider names."; return; }
    try { V.mode("voice"); V.stop(); } catch (e) { }
    var r = MX.Booth.hearNames({
      onName: function (i, e, n) { var x = document.getElementById("mxpAnnNamesD"); if (x && x.isConnected) x.textContent = "Name " + (i + 1) + " of " + n + ": " + e.name + " (said as: " + e.say + ")"; },
      done: function (n, cut) { var x = document.getElementById("mxpAnnNamesD"); if (x && x.isConnected && !cut) x.textContent = "Done: " + n + " names. Did one sound wrong? Tell us which name and how it should sound."; }
    });
    if (!r.queued) d.textContent = r.status && r.status.text ? r.status.text : "The announcers are off.";
    return r;
  }
  /* brief 71 (the CEO 2026-12-22 "the announcers should show enthusiasm in their voice when anything major happens"): the same two controls as the solo Menu's Announcers section, kept on this TV
     (MX.Booth.store({energy})): Announcer energy Calm / Lively / Fired up, and "Hear a big moment" (a crash call, the analyst's answer, a win call; the crowd swells under each) */
  var ENW = { calm: "Every call in the same even voice, no crowd swell.", lively: "Big moments get a quicker, higher, louder call, and the crowd lifts a little.", fired: "Big moments are shouted: quick, rising, loud calls, and the crowd roars with them." };
  function annBig() {
    var V = window.BGVoice, d = document.getElementById("mxpAnnBigD"), m = MX.Booth.stored().mode; if (!V || !MX.Booth.bigMoment || !d) return;
    if (m !== "voice") { d.textContent = m === "off" ? "The announcers are Off: choose Announcers on, then press Hear a big moment." : "Captions only is selected, so nothing is spoken: choose Announcers on, then press Hear a big moment."; return; }
    try { V.mode("voice"); V.stop(); } catch (e) { }
    var r = MX.Booth.bigMoment({
      onLine: function (i, text) { var x = document.getElementById("mxpAnnBigD"); if (x && x.isConnected) x.textContent = "Now: " + text; },
      done: function (n, cut) { var x = document.getElementById("mxpAnnBigD"); if (x && x.isConnected && !cut) x.textContent = "Done. Change Announcer energy above to hear the difference."; }
    });
    if (!r.queued) d.textContent = r.status && r.status.text ? r.status.text : "The announcers are off.";
    return r;
  }
  /* number 28: "Announcers' voices": Adam and Eric (recorded) / this TV's voice; the row exists only when mxwar/audio/booth/index.json is there (MXWar.BoothClips); the same row as the solo Menu's */
  function recOn() { var BC = MX.BoothClips; try { return !!(BC && BC.on && BC.on()); } catch (e) { return false; } }
  /* number 28: the recorded announcers know 236 first names, names.js has 518: two of three computers at home were only "the Kawasaki rider", and hardly spoken of (Avery, second behind the leader the whole race). While Adam and Eric are on, this
     game's computers get their names out of those the two can say (176 of the 518). A phone's own name stays what it is; every other game draws as before */
  (function () {
    var N = window.Names; if (!N || !N.pick || N.__mxRec) return; N.__mxRec = 1; var pick0 = N.pick;
    N.pick = function (count, exclude) {
      var ok = null; try { ok = document.documentElement.getAttribute("data-pgame") === ID && recOn() && MX.AnnounceRec && MX.AnnounceRec.RecNames || null; } catch (e) { ok = null; } if (!ok) return pick0(count, exclude);
      var ex = (exclude || []).slice(), out = [], turn = 0; while (out.length < count && turn++ < 60) pick0(count, ex).forEach(function (n) { ex.push(n); if (out.length < count && ok[String(n).toLowerCase()]) out.push(n); });
      return out.length < count ? out.concat(pick0(count - out.length, (exclude || []).concat(out))) : out;
    };
  })();
  /* a phone saved how its person's name is said (the CEO, 2026-12-26: "a save button, and it will literally save your name into the game right there and then"): kept on this TV at once; in the lobby Adam says it out loud
     (never over a race), and the phone hears back what they will call the person */
  window.MXSay = function (name, d, reply, again) {
    if (MX.NameBank && !again) { MX.NameBank.ensure([d]).then(function () { window.MXSay(name, d, reply, true); }); return; }   /* number 40: his name out of the big bank first */
    var S = MX.SayNames, c = S && S.clean(d); if (!c || !MX.Booth || !MX.Booth.say || !MX.Booth.say.setProf) return;
    MX.Booth.say.setProf(name, c); var v = S.voice(c), what = S.spoken(c), C = MX.BoothClips; if (reply) reply({ ok: 1, call: what });
    if (!v.call || document.getElementById("mxpCap")) return;
    try { if (recOn() && C.sayUnits) C.sayUnits(v.first && v.last ? [v.first + ",", v.last + "!"] : [v.call + "!"], v.first && v.last ? c.f + " " + what : what); } catch (e) { }
    try { if (window.BGUI && BGUI.toast) BGUI.toast("Adam and Eric will call you " + what, { ms: 3500 }); } catch (e) { }
  };
  function recRow() {
    var BC = MX.BoothClips; if (!(BC && BC.available && BC.available())) return "";
    var on = BC.on();
    return '<div class="bg-seg mxp-seg mxp-seg--2 mxp-vseg" id="mxpAnnRec" role="group" aria-label="Announcers\' voices">' + [["rec", "Adam and Eric (recorded)"], ["device", "This TV's voice"]].map(function (s) { var cur = (s[0] === "rec") === on; return '<button type="button" class="aibtn' + (cur ? " on" : "") + '" aria-pressed="' + cur + '" data-mxv="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpAnnRecD"><b>Announcers\' voices:</b> ' + (on ? "Recorded once, the same on every device. The first call of a race may show as a caption while its sound loads." : "the announcers use this TV's own speech voice.") + "</p>";
  }
  function announcersRow() {
    if (!(MX.Booth && MX.Announce && window.BGVoice)) return "";
    var m = MX.Booth.stored().mode, en = MX.Booth.stored().energy;
    return '<div class="bg-seg mxp-seg mxp-aseg" role="group" aria-label="Announcers">' + [["voice", "Announcers on"], ["captions", "Captions only"], ["off", "Off"]].map(function (s) { var on = s[0] === m; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxa="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpAnnWhy" role="status">' + annWhyHTML() + "</p>" + recRow() +
      '<div class="bg-seg mxp-seg mxp-eseg" role="group" aria-label="Announcer energy">' + [["calm", "Calm"], ["lively", "Lively"], ["fired", "Fired up"]].map(function (s) { var on = s[0] === en; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxe="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpAnnEnD"><b>Announcer energy:</b> ' + esc(ENW[en] || "") + "</p>" +
      /* the second look (solo has them): how often the announcers talk, and how loud */
      '<p class="ps-vdesc"><b>Talk and volume:</b> how often Adam and Eric speak, and how loud they are.</p>' +
      '<div class="bg-seg mxp-seg mxp-eseg" role="group" aria-label="How much the announcers talk">' + [["less", "Talk less"], ["normal", "Normal"], ["more", "Talk more"]].map(function (s) { var on = s[0] === MX.Booth.stored().chatter; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxc="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<div class="bg-seg mxp-seg mxp-eseg" role="group" aria-label="Announcer volume">' + [["0.45", "Soft"], ["0.75", "Medium"], ["1", "Loud"]].map(function (s) { var cv = [0.45, 0.75, 1].reduce(function (b, x) { var v = MX.Booth.stored().vol; return Math.abs(x - v) < Math.abs(b - v) ? x : b; }, 1), on = +s[0] === cv; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxo="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      (recOn() && m === "voice" ? "" : '<button type="button" class="bg-row aibtn mxp-cred" id="mxpAnnVoice"><span class="bg-row__main"><span class="bg-row__title">Announcer voice</span><span class="bg-row__desc" id="mxpAnnVoiceD">' + esc(annVoiceDesc()) + "</span></span></button>") +
      (recOn() && m === "voice" && !(MX.BoothClips.canHear && MX.BoothClips.canHear()) ? "" : '<button type="button" class="bg-row aibtn mxp-cred" id="mxpAnnTest"><span class="bg-row__main"><span class="bg-row__title">Test voice</span><span class="bg-row__desc" id="mxpAnnTestD">Plays two lines through the TV: the caller, then the analyst</span></span></button>') +
      '<button type="button" class="bg-row aibtn mxp-cred" id="mxpAnnBig"><span class="bg-row__main"><span class="bg-row__title">Hear a big moment</span><span class="bg-row__desc" id="mxpAnnBigD">A crash call and a win call, shouted the way the energy above says, with the crowd</span></span></button>' +
      (recOn() && m === "voice" ? "" : '<button type="button" class="bg-row aibtn mxp-cred" id="mxpAnnNames"><span class="bg-row__main"><span class="bg-row__title">Hear the rider names</span><span class="bg-row__desc" id="mxpAnnNamesD">The caller says 8 hard rider names, one after another, and each shows here as it is spoken</span></span></button>');
  }
  /* brief 59 (the CEO 2026-12-21): the TV's "Bike sounds" On / Off, the same row as the solo Menu's (mxwar/mxsound.js MXWar.Engine keeps it on this TV, default On); the engines play on the TV only, the phones stay silent */
  function bikeRow() {
    var EN = MX.Engine; if (!(EN && EN.set)) return "";
    var on = EN.enabled();
    return '<div class="bg-seg mxp-seg mxp-seg--2 mxp-bseg" role="group" aria-label="Bike sounds">' + [["on", "Bike sounds on"], ["off", "Off"]].map(function (s) { var cur = (s[0] === "on") === on; return '<button type="button" class="aibtn' + (cur ? " on" : "") + '" aria-pressed="' + cur + '" data-mxk="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpBikeWhy"><b>Bike sounds:</b> ' + (on ? "the bikes' engines in the 3D race: the leader and the nearest few, the pack's roar, the gate drop, the jumps and the slow-motion replays. The TV's Effects volume sets the level." : "no engine sounds. The flags and the crash sounds stay.") + "</p>";
  }
  /* fix2: the Party TV's Graphics (kept on this TV only, never the phone game's choice): Auto = FIRE TV, stepping down to FIRE TV LITE by itself on a slow TV (it
     never leaves the 3D race because it is slow); Classic 2D only when picked here, or when the TV has no WebGL2 at all. The line under it says what the 3D view did
     the last time (raceView diag) */
  var TVGFXK = "bg_mxwar_tvgfx", TVGFX = [["auto", "Auto"], ["lite", "Fire TV Lite"], ["firetv", "Fire TV"], ["balanced", "Balanced"], ["high", "High"], ["2d", "Classic 2D"]];
  function tvGfx() { try { var v = localStorage.getItem(TVGFXK); return /^(2d|lite|firetv|balanced|high)$/.test(v || "") ? v : "auto"; } catch (e) { return "auto"; } }
  /* fix46b: this TV's CAMERA mode (the Camera button's choice; default Director = "auto"), kept on this TV only: applied to every 3D view this page makes */
  var TVCAMK = "bg_mxwar_tvcam";
  /* (fix 7, 2026-12-20) the Director (TV style, follows the action) is the default; a camera saved before this version (no marker) was often an accidental stop of the camera button (Chase follows the person's rider), so
     it is dropped once; a camera chosen after this version carries the marker and is kept. Same rule as the solo page (mxwar/game.js camSaved). */
  function tvCam() { try { var v = localStorage.getItem(TVCAMK); if (localStorage.getItem(TVCAMK + "_v") !== "2") { localStorage.setItem(TVCAMK + "_v", "2"); if (v) { localStorage.removeItem(TVCAMK); v = null; } } return /^[a-z]{3,16}$/.test(v || "") ? v : "auto"; } catch (e) { return "auto"; } }
  function saveTvCam(id) { try { localStorage.setItem(TVCAMK + "_v", "2"); if (id && id !== "auto") localStorage.setItem(TVCAMK, id); else localStorage.removeItem(TVCAMK); } catch (e) { } }
  function graphicsRow() {
    var g = tvGfx(), last = null; try { last = JSON.parse(localStorage.getItem("bg_mxwar_tvdiag") || "null"); } catch (e) { last = null; }
    var nogl = !window.WebGL2RenderingContext;
    return '<div class="bg-seg mxp-seg mxp-gseg" role="group" aria-label="Graphics">' + TVGFX.map(function (s) { var on = s[0] === g; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxg="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpGfxWhy"><b>Graphics:</b> ' + (nogl ? "this TV's browser has no WebGL2, so the race is drawn as the 2D track map." : g === "2d" ? "Classic 2D: the race is drawn as the 2D track map (chosen on this TV)." : "the 3D race. Auto starts at Fire TV and steps down to Fire TV Lite by itself if this TV is slow; it never drops to the 2D map for being slow.") +
      (last && last.text ? " Last race: " + esc(last.text) + "." : "") + "</p>";
  }
  /* brief 72 (the CEO 2026-12-22 "There should be occasional instant replays"): the TV's "Instant replays" Off / Sometimes / Often, the same row (and the same key) as the solo Menu's
     (mxwar/game.js rpSet), kept on this TV. In the race: the replay plays on the TV only; OK / Back skips it; Rewind on the remote (or a phone's Replay button) shows the last big moment */
  var RPK = "bg_mxwar_replay";
  function rpSet() { try { var v = localStorage.getItem(RPK); return v === "off" || v === "often" ? v : "some"; } catch (e) { return "some"; } }
  var RPW = { off: "no replays: the race stays live.", some: "now and then a big moment (a crash up front, a pass for the lead, the finish) is shown again in slow motion while the race clock runs on. OK skips it; Rewind on the remote, or Replay on a phone, shows the last big moment.", often: "more replays, big jumps too, at most one every 30 seconds of race. OK skips one; Rewind on the remote, or Replay on a phone, shows the last big moment." };
  /* number 15: the rider interviews on the TV (the same On/Off as the solo page's Rules row; default On) */
  function ivRow() { var on = !MX.InterviewUI || MX.InterviewUI.on(); return '<p class="ps-vdesc"><b>Rider interviews:</b> after a race the winner and a rider with a story talk beside the track, in his own words, with the moments of the race under them. Made up by the game from the race results.</p><div class="bg-seg mxp-seg mxp-iseg" role="group" aria-label="Rider interviews">' + [["on", "Interviews on"], ["off", "Interviews off"]].map(function (s) { var a = (s[0] === "on") === on; return '<button type="button" class="aibtn' + (a ? " on" : "") + '" aria-pressed="' + a + '" data-mxiv="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>"; }
  function replayRow() {
    var cur = rpSet();
    return '<div class="bg-seg mxp-seg mxp-rseg" role="group" aria-label="Instant replays">' + [["off", "No replays"], ["some", "Replays sometimes"], ["often", "Replays often"]].map(function (s) { var on = s[0] === cur; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxr="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc" id="mxpRpWhy"><b>Instant replays:</b> ' + esc(RPW[cur]) + " (In the 3D race only.)</p>";
  }
  /* [bcast] the broadcast's music (mxshow S0): the lobby's Music credits row and its sheet (the tracks, their authors and licences: MXWar.Music, mxwar/mxmusic.js) */
  var bcRuns = 0;
  function bcCredRow() {
    if (!(MX.Music && window.Sound && Sound.show)) return "";
    return '<button type="button" class="bg-row aibtn mxp-cred" id="mxpCred" aria-haspopup="dialog"><span class="bg-row__main"><span class="bg-row__title">Music credits</span><span class="bg-row__desc">The music plays on the TV (the phones stay silent): the tracks, their authors and their licences</span></span></button>';
  }
  function bcCredSheet() {
    var B = BG(); if (!B || !B.sheet || !MX.Music) return;
    MX.Music.credits("base").then(function (list) {
      var old = document.getElementById("mxpCredSheet"); if (old && old.parentNode) { try { if (B.sheet.isOpen(old)) B.sheet.close(old); } catch (e) { } old.parentNode.removeChild(old); }
      var el = document.createElement("section"); el.className = "bg-sheet ps-rj"; el.id = "mxpCredSheet"; el.setAttribute("aria-labelledby", "mxpCredT"); document.body.appendChild(el);
      el.innerHTML = '<div class="bg-sheet__grip" aria-hidden="true"></div><div class="bg-sheet__head"><div><span class="bg-eyebrow">Music</span><h2 class="bg-sheet__title" id="mxpCredT">Music credits</h2>' +
        '<p class="bg-sheet__sub">Every track you hear in Motocross War, by its author and under its licence.</p></div></div>' + MX.Music.creditsHTML(list, { tv: true }) +
        '<div class="pm-acts"><button type="button" class="bg-btn bg-btn--primary bg-btn--lg" id="mxpCredClose" data-autofocus>Close</button></div>';
      var close = function () { if (B.sheet.isOpen(el)) B.sheet.close(el); };
      document.getElementById("mxpCredClose").onclick = close;
      B.sheet.open(el, { dismissible: true, focus: "#mxpCredClose", onClose: function () { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); var cb = document.getElementById("mxpCred"); if (cb) setFocus(cb); }, 0); } });
    });
  }
  /* [/bcast] */
  /* THE SETTINGS IN ONE DROP-DOWN (the CEO, 2026-12-26: "There's too many settings on there ... organized in like maybe a drop-down screen"): the lobby shows the table, the season and Start; "Settings" opens its groups,
     one open at a time. The rows are the old ones; the last two groups open the page's own rows (computers, speed and skill; save and load), which stand under the plugin's box. */
  var setOn = false, setG = "";
  function setHead(id, title, sub, open, extra) { return '<button type="button" class="bg-row aibtn mxp-gh' + (extra || "") + '" id="' + id + '" aria-expanded="' + !!open + '"><span class="bg-row__main"><span class="bg-row__title">' + title + "</span>" + (sub ? '<span class="bg-row__desc">' + esc(sub) + "</span>" : "") + '</span><span class="mxp-chev" aria-hidden="true" data-icon="chevron"></span></button>'; }
  function setGroup(k, title, sub, body) { var o = setG === k; return setHead("mxpG_" + k, title, sub, o) + '<div class="mxp-gb"' + (o ? "" : " hidden") + ' id="mxpB_' + k + '">' + body + "</div>"; }
  /* the page's own two rows (outside this box, made once per lobby): a head in front of each, shown with the settings */
  function setOuter(api) {
    var rc = document.querySelector(".lobby .rcol"), two = rc && rc.querySelector(".ps-two"), sv = rc && document.getElementById("svbar"), sec = sv && sv.closest ? sv.closest(".ps-sec") : null; if (!rc) return;
    [["cpu", "Computers and speed", two], ["save", "Save and load", sec]].forEach(function (x) {
      var k = x[0], n = x[2], h = document.getElementById("mxpG_" + k); if (!n) return;
      if (!h) { var d = document.createElement("div"); d.className = "mxp-out"; d.innerHTML = setHead("mxpG_" + k, x[1], "", false); n.parentNode.insertBefore(d, n); h = d.firstChild; h.onclick = function () { setG = setG === k ? "" : k; api.redraw(); }; if (api.paintIcons) api.paintIcons(d); }
      h.parentNode.hidden = !setOn; h.setAttribute("aria-expanded", String(setOn && setG === k)); n.classList.toggle("mxp-shut", !(setOn && setG === k));
      h.parentNode.style.order = k === "cpu" ? 2 : 4; n.style.order = k === "cpu" ? 3 : 5;
    });
    var pb = document.getElementById("pgbox"); if (pb) pb.style.order = 1;
    if (!document.getElementById("mxpGet")) {   /* "Put this game on your phone": iPhone or Android, then the QR code (ui/getapp.js) */
      var g = document.createElement("div"); g.className = "mxp-getsec"; g.style.order = 9;
      g.innerHTML = '<button type="button" class="bg-row aibtn mxp-gh mxp-get" id="mxpGet"><span class="bg-row__main"><span class="bg-row__title">Get this game on a phone</span><span class="bg-row__desc">iPhone or Android: the link and the QR code</span></span><span class="mxp-chev" aria-hidden="true" data-icon="qr"></span></button>';
      rc.appendChild(g); if (api.paintIcons) api.paintIcons(g);
      g.firstChild.onclick = function () { if (window.BGGet) BGGet.open({ name: "Motocross War", page: "mxwar/index.html", tv: true, back: function () { var x = document.getElementById("mxpGet"); if (x) setFocus(x); } }); };
    }
  }
  function lobby(api, cfg, el) {
    fixSeason(cfg); keep(cfg);
    var B = BG(), af = document.activeElement, keepSel = af && af.getAttribute && (af.id && /^mxp/.test(af.id) ? "#" + af.id : af.getAttribute("data-mxs") ? '[data-mxs="' + af.getAttribute("data-mxs") + '"]' : af.getAttribute("data-mxl") ? '[data-mxl="' + af.getAttribute("data-mxl") + '"]' : af.getAttribute("data-mxa") ? '[data-mxa="' + af.getAttribute("data-mxa") + '"]' : af.getAttribute("data-mxg") ? '[data-mxg="' + af.getAttribute("data-mxg") + '"]' : af.getAttribute("data-mxk") ? '[data-mxk="' + af.getAttribute("data-mxk") + '"]' : af.getAttribute("data-mxr") ? '[data-mxr="' + af.getAttribute("data-mxr") + '"]' : null);
    var rowsL = rows(cfg);
    api.rules({ versions: VERS, house: rowsL, opts: function (c) { keep(c); return effOpts(c); }, show: function (h, o) { return h[0] === "fantasy" ? !!o.quali : h[0] !== "wildAs" || !!(o.deucesWild || o.acesWild || o.jokersWild); } });
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) { var row = rowsL[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (row && main && (row[0] === "quali" || row[0] === "fantasy" || row[0] === "rivals" || row[0] === "fg")) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(HDESC[row[0]]) + "</span>"); });   /* fix49: the help line under these rows (Rules in play quotes it; brief 91: Fast gate start too) */
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0];
    if (vsec) {   /* "5 rules changed from Three-card War": the lobby counts against the published rules (not against the new defaults) */
      var eo = effOpts(cfg), nch = 0, kk, fr = fillOf(cfg); for (kk in STD_WAR) if (kk !== "cards" && kk !== "version" && String(eo[kk]) !== String(STD_WAR[kk])) nch++; if (eo.jokersWild && !STD_WAR.jokersWild) nch++; /* (his War screen counts Jokers shuffled in and Jokers wild as two: 5 as on his screen) */ if (fr !== "full") nch++; if (!nonTitleOf(cfg)) nch++;
      vsec.insertAdjacentHTML("beforeend", '<p class="ps-vdesc" id="mxpChg" data-stage-text>' + esc(nch ? nch + (nch === 1 ? " rule" : " rules") + " changed from Three-card War" : "Three-card War as published") + "</p>");
    }
    var si = seasonInfo(cfg.sid), F = si && IDX.formats[si.format], n = Math.max(1, api.players());
    var fieldN = F ? RD.fieldSize(F) : 0;
    var ssec = '<section class="ps-sec mxp-ssec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Season</h2></div>' +
      '<div class="bg-seg mxp-seg" role="group" aria-label="Series">' + [["sx", "Supercross"], ["mx", "Motocross"], ["smx", "SMX Playoffs"]].map(function (s) { var on = s[0] === cfg.series; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxs="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      (si ? '<button type="button" class="bg-row aibtn mxp-year" id="mxpYear" aria-label="Season ' + si.year + " " + esc(LONG[si.series]) + '. Choose the year">' +
        '<span class="mxp-ythumb" aria-hidden="true">' + A.track(si.series === "mx" ? "outdoor" : "stadium", "mxpy" + (++pvSeq)) + "<b>" + si.year + "</b></span>" +
        '<span class="bg-row__main"><span class="bg-row__title">' + esc(si.year + " " + LONG[si.series] + " · " + si.cls) + '</span><span class="bg-row__desc">' + esc(plural(si.rounds, "round") + " · " + si.riders + " real riders") + "</span></span>" +
        '<span class="mxp-chev" aria-hidden="true" data-icon="chevron"></span></button>' +
        oneHTML(cfg) : '<p class="ps-vdesc">No season for this series.</p>') + "</section>";
    var raceB = (si ? '<p class="ps-vdesc"><b>A night' + (si.series === "mx" ? " outdoors" : " in the stadium") + ":</b> " + esc(progWords(F)) + ". " + esc(pointsWords(F)) + " " +
        esc(n + (n === 1 ? " rider" : " riders") + " from this table race every round against the real riders of " + si.year + (fieldN ? "; a night needs " + fieldN + " riders" + (si.riders + n < fieldN ? ", so labelled privateers fill the gate" : "") : "") + ".") + "</p>" : "") +
      '<div class="bg-seg mxp-seg mxp-seg--2 mxp-lseg" role="group" aria-label="Race length">' + [["real", "Real length"], ["half", "Half length"]].map(function (s) { var on = s[0] === cfg.length; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxl="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ps-vdesc"><b>Real time:</b> every lap takes the round\'s real lap time (Supercross about a minute, outdoors about two), whatever the Game speed (it paces the banners and results). ' + (cfg.length === "half" ? "<b>Half length:</b> half of each race's real laps." : "<b>Real length:</b> every race runs the laps its real race ran.") + " Every race runs on the real clock, and the places when the flag falls are the result; riders crashed out finish behind everyone still racing. The season saves after every lap.</p>" +
      (MX.Rough ? '<p class="ps-vdesc"><b>Rough stuff</b> (riders get rough, the officials rule on it; the game makes it up from the race)</p><div class="bg-seg mxp-seg mxp-seg--2" role="group" aria-label="Rough stuff">' + [["on", "On"], ["off", "Off"]].map(function (s) { var on = s[0] === effOpts(cfg).rough; return '<button type="button" class="aibtn' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-mxrough="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" : "") +   /* number 10: the one switch, here only */
      '<p class="ps-vdesc">' + esc(BR && BR.skillNote ? "Computer skill: " + BR.skillNote.charAt(0).toLowerCase() + BR.skillNote.slice(1) : "") + "</p>";
    var am = MX.Booth ? MX.Booth.stored().mode : "off", gn = (TVGFX.filter(function (x) { return x[0] === tvGfx(); })[0] || ["", "Auto"])[1], rs = rpSet(), lenW = cfg.length === "half" ? "Half length" : "Real length", annW = am === "voice" ? (recOn() ? "Adam and Eric" : "This TV's voice") : am === "off" ? "Off" : "Captions only";
    var picW = gn + " · Replays " + (rs === "off" ? "off" : rs === "often" ? "often" : "sometimes");
    var sset = '<section class="ps-sec mxp-set">' + setHead("mxpSet", "Settings", lenW + " · " + annW + " · Picture " + gn, setOn, " mxp-sett") + '<div class="mxp-gs"' + (setOn ? "" : " hidden") + ">" + setGroup("race", "Race length", lenW, raceB) + setGroup("ann", "Announcers and sound", annW, announcersRow() + bikeRow() + /* [bcast] */ bcCredRow() /* [/bcast] */) + setGroup("pic", "Picture and replays", picW, graphicsRow() + replayRow() + ivRow()) + "</div></section>";
    var rsec = [].slice.call(el.children).filter(function (x) { return x !== vsec && x.classList.contains("ps-sec"); })[0];   /* the box's own Rules section */
    if (vsec) vsec.insertAdjacentHTML("beforebegin", ssec + sset); else el.insertAdjacentHTML("beforeend", ssec + sset);
    [vsec, rsec].forEach(function (x) { if (x) x.classList.add("mxp-shut"); });   /* the CEO, 2026-12-26: "Take the rule setting out of there. Nobody even needs to know about that. It plays perfect right now." (kept in the page, not shown: the kept choices work on) */
    var yth = el.querySelector(".mxp-ythumb"); if (yth && MX.TrackPick && MX.TrackPick.ready) MX.TrackPick.ready().then(function (ix) { var q = ix && MX.TrackPick.info(cfg.sid, 0); if (q && yth.isConnected && !yth.querySelector("img")) { var im = new Image(); im.alt = ""; im.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover"; im.onload = function () { var sv = yth.querySelector("svg"); if (sv) sv.style.display = "none"; yth.insertBefore(im, yth.firstChild); }; im.src = q.small; } }, function () { });   /* the second look: the real photograph of the opening round, not a drawing */
    var stb = el.querySelector("#mxpSet"); if (stb) stb.onclick = function () { setOn = !setOn; if (!setOn) setG = ""; api.redraw(); };
    ["race", "ann", "pic"].forEach(function (k) { var h = el.querySelector("#mxpG_" + k); if (h) h.onclick = function () { setG = setG === k ? "" : k; api.redraw(); }; });
    setOuter(api);
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxa]"), function (b) { b.onclick = function () { try { MX.Booth.store({ mode: b.getAttribute("data-mxa") }); } catch (e) { } api.redraw(); }; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxg]"), function (b) { b.onclick = function () { try { var v = b.getAttribute("data-mxg"); if (v === "auto") localStorage.removeItem(TVGFXK); else localStorage.setItem(TVGFXK, v); } catch (e) { } api.redraw(); }; });   /* fix2: this TV's Graphics */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxk]"), function (b) { b.onclick = function () { try { MX.Engine.set(b.getAttribute("data-mxk") === "on"); } catch (e) { } api.redraw(); }; });   /* brief 59: Bike sounds */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxr]"), function (b) { b.onclick = function () { try { localStorage.setItem(RPK, b.getAttribute("data-mxr")); } catch (e) { } api.redraw(); }; });   /* brief 72: Instant replays */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxiv]"), function (b) { b.onclick = function () { try { if (MX.InterviewUI) MX.InterviewUI.setOn(b.getAttribute("data-mxiv") === "on"); } catch (e) { } api.redraw(); }; });   /* number 15: Rider interviews */
    var atb = el.querySelector("#mxpAnnTest"); if (atb) atb.onclick = annTest; annWatch();
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxv]"), function (b) { b.onclick = function () { try { MX.BoothClips.setOn(b.getAttribute("data-mxv") === "rec"); } catch (e) { } api.redraw(); }; });   /* number 28: Announcers' voices */
    if (MX.BoothClips && MX.BoothClips.init && !el.querySelector("#mxpAnnRec")) MX.BoothClips.init().then(function (ok) { if (ok && document.getElementById("mxpAnnWhy") && !document.getElementById("mxpAnnRec")) api.redraw(); });   /* the index came after the lobby was drawn: draw the row */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxe]"), function (b) { b.onclick = function () { try { MX.Booth.store({ energy: b.getAttribute("data-mxe") }); } catch (e) { } api.redraw(); }; });   /* brief 71: Announcer energy */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxc]"), function (b) { b.onclick = function () { try { MX.Booth.store({ chatter: b.getAttribute("data-mxc") }); } catch (e) { } api.redraw(); }; });   /* the second look: Chatter */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxo]"), function (b) { b.onclick = function () { try { MX.Booth.store({ vol: +b.getAttribute("data-mxo") }); } catch (e) { } api.redraw(); }; });   /* the second look: Volume */
    var abg = el.querySelector("#mxpAnnBig"); if (abg) abg.onclick = annBig;   /* brief 71: Hear a big moment */
    var anb = el.querySelector("#mxpAnnNames"); if (anb) anb.onclick = annNames;   /* (fix10) Hear the rider names */
    var avb = el.querySelector("#mxpAnnVoice"); if (avb) avb.onclick = annVoiceNext;   /* (v48) Announcer voice */   /* fix46b: Test voice, and the status line follows the voice engine */
    /* [bcast] */ var cbtn = el.querySelector("#mxpCred"); if (cbtn) cbtn.onclick = bcCredSheet; /* [/bcast] */
    if (api.paintIcons) api.paintIcons(el);
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxs]"), function (b) { b.onclick = function () { var s = b.getAttribute("data-mxs"); if (s === cfg.series) return; var y = (seasonInfo(cfg.sid) || {}).year; cfg.series = s; var same = seasonsOf(s).filter(function (x) { return x.year === y; })[0]; cfg.sid = same ? same.id : null; fixSeason(cfg); api.redraw(); }; });
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxrough]"), function (b) { b.onclick = function () { var v = b.getAttribute("data-mxrough"); keep(cfg); cfg.over.rough = v; cfg.keep.rough = v; api.redraw(); }; });   /* number 10: Rough stuff */
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxl]"), function (b) { b.onclick = function () { cfg.length = b.getAttribute("data-mxl"); api.redraw(); }; });
    var yb = el.querySelector("#mxpYear"); if (yb) yb.onclick = function () { openYears(api, cfg); };
    Array.prototype.forEach.call(el.querySelectorAll("[data-mxone]"), function (b) { b.onclick = function () { cfg.one = b.getAttribute("data-mxone") === "1"; api.redraw(); }; });   /* number 36 */
    var rb1 = el.querySelector("#mxpRound"); if (rb1) rb1.onclick = function () { openRounds(api, cfg); };
    if (cfg.one && cfg.sid && !(window.MXWarData && window.MXWarData[cfg.sid])) { var sid1 = cfg.sid; loadSeason(sid1).then(function () { if (cfg.sid === sid1 && cfg.one && document.getElementById("mxpRound")) api.redraw(); }, function () { }); }
    if (keepSel) { var k2 = el.querySelector(keepSel); if (k2) setFocus(k2); }
    if (si) loadSeason(si.id).then(function () { }, function () { });   /* warm the season file */
    var pl = document.getElementById("players");
    lobbySig = String(api.players());
    if (pl && window.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
      if (lobbyObs) lobbyObs.disconnect();
      lobbyObs = new MutationObserver(function () {
        if (!pl.isConnected || document.documentElement.getAttribute("data-pgame") !== ID) { lobbyObs.disconnect(); lobbyObs = null; return; }
        var sig = String(api.players()); if (sig !== lobbySig) { lobbySig = sig; api.redraw(); }
      });
      lobbyObs.el = pl; lobbyObs.observe(pl, { childList: true });
    }
  }
  function versionName(c) {
    fixSeason(c);
    var si = seasonInfo(c.sid), bits = [];
    if (si) bits.push(si.year + " " + SHORTS[si.series] + (si.tier ? " " + si.cls : ""));
    return bits.join(" · ");   /* (the audit: the top bar said "Motocross War · Room X · 2026 Supercross · Half length" and ran under the buttons at 15 px: the length is a Settings row, not a title) */
  }

  /* ================= THE RACE VIEW ADAPTER =================
     The one place that knows the renderer. mxwar/track.js (2D: MX.Track.create(el)) is always made: it keeps THE race clock of a time-model race
     (model mode: the clock, its limit at the next line, the events in clock order) and draws the race when there is no 3D. The 3D race (mxwar/race3d.js,
     loaded by a dynamic import made at run time; the classic scripts it rides on, course.js / layouts.js / data/tracks.js, are in the registry's tv files)
     draws it over the lane wherever WebGL2 works, riding the 2D track's clock (V3.setModel). Every call below is what the race needs: the track (series +
     venue key) and the 3D race (race3D: the round, the riders), the riders (team colours, plates, the red plate, the people), the pace (the real lap and
     first lap), the corner hole, the gate, each lap's standings and laps decided, crashes, the yellow flag, the flags, the riding clock. */
  /* the TV's Menu (firestick/index.html #pmMenu) pauses a race as the solo Menu does: the race clock and the announcers wait while it is open */
  function menuUp() { var el = document.getElementById("pmMenu"), B = window.BGUI; try { return !!(el && B && B.sheet && B.sheet.isOpen(el)); } catch (e) { return false; } }
  var rvFight = null;   /* number 11: the fight's plain line and its moments go to the game (its log, the phones, the announcers: start() sets it) */
  var rvLive = false;   /* a race is on the TV: the Menu's line says the race waits (menuNote below) */
  function raceView(host, host3) {
    var T = null, nop = function () { };
    try { T = MX.Track ? MX.Track.create(host) : null; } catch (e) { T = null; }
    if (!T) return { ok: false, kind: "none", is3D: function () { return false; }, holding: function () { return false; }, gateWait: function () { return 0; }, flight: function () { return null; }, flightStop: nop, onRelease: nop, prepare: nop, race3D: nop, hold: nop, onShown: nop, focus: nop, onMode: nop, camNext: function () { return null; }, camName: function () { return ""; }, camId: function () { return ""; }, camModes: function () { return []; }, camSet: function () { return null; }, state3D: function () { return "off"; }, setModel: nop, modelOn: function () { return false; }, rows: function () { return null; }, onEvent: nop, setRate: nop, setWait: nop, setTrack: nop, setHole: nop, size: nop, setRiders: nop, pace: nop, gate: nop, gateRect: function () { return null; }, drop: nop, resume: nop, standings: nop, lap: nop, crash: nop, yellow: nop, yellowOn: function () { return false; }, flag: nop, setRed: nop, ready: function () { return -1; }, untilLine: function () { return 0; }, onLap: nop, live: nop, destroy: nop, noHold: nop, running: function () { return false; }, onLive: nop, tick: function () { return 0; }, frameMs: function () { return 0; }, diag: function () { return "3D view: OFF because the race view could not start"; } };
    /* ---- the 3D race on the TV ---- */
    var lostHold = false, V3 = null, st3 = "off", live = false, race = null, model = null, shownFn = null, modeFn = null, relFn = null, dead = false, loadT = 0, LOADMAX = 25000, gen3 = 0, prep = false;
    var noHold = false, liveFn = null, wasLive = null;   /* mxbeat: after a beat race's drop the clock never waits for the 3D picture (the CEO's addendum); liveFn hears the clock start / stop (the phones' rings freeze with it) */
    /* fix2: the Party TV's OWN Graphics choice (its lobby row: tvGfx()); the phone game's bg_mxwar_gfx on the same origin (a "Classic 2D" picked on the solo page, or a
       past test) no longer decides the TV's picture */
    var gfx = tvGfx;
    function gl2() { try { return !/[?&]gl=0(&|$)/.test(location.search) && !!window.WebGL2RenderingContext; } catch (e) { return false; } }   /* (no probe context: the view's own supported() decides when it loads) */
    function is3() { return st3 === "on" && !!V3 && !V3.lost && !!race; }
    /* fix2: WHY the TV shows what it shows. diag(state, why) keeps a ring of the last 20 changes in window.__mxpDiag (tests read it) and the last word on this TV
       (the lobby shows it); diagText() = "3D view: ON (FIRE TV, 31 ms/frame, 960x540)" or "3D view: OFF because ..." */
    var DG = window.__mxpDiag = window.__mxpDiag || { ring: [], slow: null };
    function diag(state, why) {
      var e = { t: Date.now(), state: state, why: why || "" }; DG.ring.push(e); if (DG.ring.length > 20) DG.ring.shift(); DG.state = state; DG.why = why || "";
      try { localStorage.setItem("bg_mxwar_tvdiag", JSON.stringify({ t: e.t, text: diagText() })); } catch (x) { }
    }
    function diagText() {
      if (st3 === "on" && V3 && !V3.lost) {
        var q = null; try { q = V3.quality ? V3.quality() : null; } catch (e) { q = null; }
        if (!q) return "3D view: ON";
        var sz = Math.round((host3.clientWidth || 0) * (q.pr || 1)) + "x" + Math.round((host3.clientHeight || 0) * (q.pr || 1));
        return "3D view: ON (" + (q.label || q.tier) + ", " + (q.ladderMean ? Math.round(q.ladderMean) + " ms/frame, " : "") + sz + (DG.slow ? "; slow: " + DG.slow : "") + ")";
      }
      if (st3 === "loading") return "3D view: loading";
      return "3D view: OFF because " + (DG.why || st3);
    }
    DG.text = diagText; DG.st = function () { return st3; };
    /* THE WARM HOLD (race3d.js): a new 3D race draws nothing until V3.warm() has compiled its shaders in parallel; the race waits with it (holding(): the
       race clock does not run, the gate does not drop, no lap's cards turn) while the view loads (at most LOADMAX) or warms; onRelease(fn) says when it goes on */
    /* number 32 (games/mxwar-remote.js): A PHONE DRAWS. RM = the link to the phone; R3 = the view that answers from it; L3 = this TV's own 3D view, asleep while R3 is the picture (built a while after the phone's
       picture runs, so it is there at once when the phone leaves). V3 is the one that counts; everything below works on V3 as before */
    var RM = window.MXRemote && window.MXRemote.tv || null, R3 = null, L3 = null, lRace = null, lOn = false, genL = 0, rTry = 0, offRM = null, lastRp = null, lastGate = null, lastFlag = null, lastRed = null, standT = 0, backT = 0, noBack = null;
    var injF = null;   /* number 9: who of this race is hurt in a fall (the game's answer, set once: rv.injury) */
    function far() { return !!R3 && V3 === R3; }
    /* (the CEO, 2026-12-26: "The entire app just shut off on the Fire Stick", in a race his phone was drawing: the phone's film AND a sleeping 3D race of the TV's own were too much for its memory) LEAN = a Fire TV: it keeps ONE of the two:
       its own view is let go when a phone draws, and made again when the phone leaves */
    var LEAN = window.__mxLean != null ? !!window.__mxLean : /AFT[A-Z0-9]*[ ;)]|Fire ?TV/i.test(navigator.userAgent || "");
    function rest3() { if (!L3) return; try { if (L3.replayStop) L3.replayStop(); L3.show(false); } catch (e) { } if (!LEAN) return; var l = L3; L3 = null; lRace = null; lOn = false; genL++; clearTimeout(standT); try { l.dispose(); } catch (e) { } }
    function eyes() { if (MX.Causes) MX.Causes.eyes = function () { return is3() ? V3 : null; }; if (shownFn) try { shownFn("replayEnd"); } catch (e) { } }   /* (and the picture changing hands ends a replay: the view that showed it never says its end, so REPLAY stood over the live race) */   /* (number 8: the words of a fall follow the picture: the flag's line, the log, the phones) */
    function dress(v) { v.injOf = injF; try { var cm = tvCam(); if (cm !== "auto" && v.camMode) v.camMode(cm); } catch (e) { } try { if (lastRp != null && v.replaySet) v.replaySet(lastRp); if (lastGate && v.replayGate) v.replayGate(lastGate); if (lastFlag) v.setFlag(lastFlag); if (lastRed != null) v.setRed(lastRed); } catch (e) { } }
    function farView() { if (!R3) R3 = RM.view(host3, { shown: function (k, i) { if (shownFn && far()) try { shownFn(k, i); } catch (e) { } }, lost: fell }); else if (R3.lost) R3.again(); return R3.lost ? null : R3; }
    /* before a race: the phone when it is there */
    function pick() {
      rTry++; if (far() && !R3.lost) return; if (!RM || !RM.usable() || !farView()) return; rest3();
      gen3++; prep = false; V3 = R3; st3 = "on"; window.__mxpv3 = V3; eyes(); dress(R3); diag("on", "drawn by a phone"); if (RM.say) RM.say("The picture comes from " + R3.name + "'s phone");
    }
    /* in a race the TV draws itself: the phone gets ready behind the picture, then it takes over */
    function comeBack() {
      if (dead || !RM || !RM.usable() || far() || race && noBack === race) return; if (!race || !live) { if (!race && st3 !== "loading") { pick(); released(); } return; } if (st3 === "loading" || holding()) { clearTimeout(backT); backT = setTimeout(comeBack, 3000); return; } if (!farView()) return;
      var t = ++rTry, r0 = race, go = function () { if (t !== rTry || dead || race !== r0 || R3.lost) return; if (!R3.flowing()) { setTimeout(go, 200); return; }
        rest3(); gen3++; prep = false; V3 = R3; st3 = "on"; window.__mxpv3 = V3; eyes(); diag("on", "drawn by a phone"); show(); stand(20000); if (RM.say) RM.say("The picture comes from " + R3.name + "'s phone"); };
      try { R3.setRace(race); dress(R3); if (model) R3.setModel(model, { clock: clock }); R3.quiet(); R3.warm().then(go, function () { }); } catch (e) { }
    }
    /* the phone's picture is gone (the hook of the far view): the TV's own at once; the race clock never waited for it */
    function fell(why, name) {
      if (/^(slow|dead|late|nopic|error)$/.test(why)) noBack = race;   /* (a phone that could not hold the picture is not taken again in this race, as it says: every new try made a Fire TV throw its own picture away and build it again, a hold card each time; the next race tries it again, lighter. A phone that slept or came back keeps coming back) */
      if (!far()) return; rTry++; gen3++; prep = false; clearTimeout(standT); V3 = L3 && !L3.lost ? L3 : null; window.__mxpv3 = V3; eyes();
      if (RM.say && why !== "off" && why !== "bump") RM.say("The TV draws the picture again: " + (why === "sleep" ? name + "'s phone went to sleep" : why === "slow" ? name + "'s phone was too slow" : name + "'s phone is gone"));
      diag("on", "the phone's picture ended: " + why);
      if (V3 && race && lRace === race && lOn) { st3 = "on"; dress(V3); try { V3.setModel(model, { clock: clock }); V3.resize(); } catch (e) { } released(); setTimeout(function () { if (R3 && !far()) R3.thaw(); }, 250); return; }
      if (R3) R3.thaw(); if (V3) { st3 = "on"; if (race) { apply3(); show(); } else released(); } else { st3 = "off"; load(); show(); }
    }
    /* the TV's own view, asleep: loaded and built for this race while the phone draws */
    function stand(ms) {
      clearTimeout(standT); if (LEAN) return; standT = setTimeout(function () {
        if (dead || !far() || !race || gfx() === "2d" || !gl2()) return; if (!L3) { load(true); return; } if (L3.lost || lRace === race) return;
        var g = ++genL, r = race; lOn = false; lRace = null; Promise.resolve(L3.prepareWorld ? L3.prepareWorld(r) : null).then(function () { return new Promise(function (z) { setTimeout(z, 50); }); }).then(function () {
          if (g !== genL || dead || !far() || race !== r) return; L3.injOf = injF; L3.setRace(r); if (model) L3.setModel(model, { clock: clock }); lRace = r; return L3.warm ? L3.warm() : null; }).then(function () { if (g === genL && lRace === r) lOn = true; }).catch(function (e) { try { console.warn("mxwar party: the TV's own view", e); } catch (x) { } });
      }, ms);
    }
    if (RM && RM.onChange) offRM = RM.onChange(function () { if (!dead) comeBack(); });
    function holding() { if (st3 === "loading") return !!race && Date.now() - loadT < LOADMAX; return is3() && (prep || !!V3.warming && V3.warming()); }
    function released() { relAt = Date.now(); show(); if (relFn) try { relFn(); } catch (e) { } }
    /* the riders stand at the gate a moment once the picture shows them (GATE3D ms after a hold), so the drop is seen and the picture's first frames are behind it */
    var relAt = 0, GATE3D = 1500;
    function gateWait() { return is3() ? Math.max(0, relAt + GATE3D - Date.now()) : 0; }
    function clock() { return T.tick ? T.tick() : T.clock(); }   /* the 2D track's model clock brought up to now: the 3D view asks every frame */
    var freshT = 0, lostT = 0;
    function show() {
      var a = is3(), hd = holding(), fr = false; if (lostHold && (st3 === "failed" || far() || (st3 === "on" && a && !hd))) lostHold = false; if (lostHold) { clearTimeout(lostT); lostT = setTimeout(function () { if (!dead) show(); }, 400); }   /* (L8: the card stays over the race window from the moment the browser takes the 3D away until the picture is back; the clock is not held by it) */
 try { fr = !!(a && !hd && live && V3.fresh && V3.fresh()); } catch (e) { } if (fr) { clearTimeout(freshT); freshT = setTimeout(function () { if (!dead) show(); }, 90); }   /* (fr: the first pictures of this race are still being drawn: the loading picture stays, never a black screen) */
      T.setLive(live && !document.hidden && !menuUp() && (noHold || !hd && !fr));   /* (fr too: a race picked up again ran on behind its loading card while the TV drew its first pictures: 2 s nobody saw) */ rvLive = live && !dead;
      if (wasLive !== !!T.live) { wasLive = !!T.live; if (liveFn) try { liveFn(wasLive); } catch (e) { } } T.show(live && !a && !(st3 === "loading" && hd)); if (V3) { try { V3.show(live && a); } catch (e) { } }
      var mn = host3 && host3.parentNode; if (mn && mn.classList) mn.classList.toggle("is-3dhold", !!(live && (hd || fr || lostHold))); if (mn && live && (hd || fr || lostHold) && window.MXWar && MXWar.GateHold) { MXWar.GateHold.cal(mn.querySelector(".mxp-v3hold"), race && race.cal || {}, !!race && race.series === "mx", race ? { series: race.series, year: race.year || 0, round: race.round || (race.cal && race.cal.n) || 1 } : null); }
      var ht = model && model.phase && mn && live && (hd || fr || lostHold) && mn.querySelector(".mxp-v3hold__t"), hw = model && model.phase === "gate" ? "The riders roll up to the gate" : lostHold ? "The 3D race is getting ready" : "Back to the race"; if (ht && ht.textContent !== hw) ht.textContent = hw; if (mn && mn.classList) mn.classList.toggle("is-3dback", !!ht && hw === "Back to the race");   /* (is-3dback: in a race the card has no photo of riders parked at the gate under the live calls, only the drawn place) (the card in the race, while this TV makes its picture again after the phone's ended: it said the riders roll up to the gate) */
      if (modeFn) try { modeFn(a); } catch (e) { }
    }
    function apply3() {
      if (!V3 || !race || dead) return; if (V3 === L3) { lRace = race; lOn = true; genL++; }
      var g = ++gen3, done = false, fin = function () { if (done) return; done = true; if (g === gen3 && !dead) { released(); if (far()) stand(5000); } };
      var fail = function (e) { prep = false; st3 = "failed"; try { console.warn("mxwar party: the 3D race", e); } catch (x) { } setTimeout(fin, 0); };
      if (!noHold) T.setLive(false);   /* the build takes a few tasks and the warm a few seconds: the race clock waits (released() starts it again; mxbeat: never once a beat race's clock has run after its drop) */
      /* the world first, over several short tasks (V3.prepareWorld: nothing when this layout is built already), then the riders in one task, so nothing blocks the TV long */
      prep = true;
      var pw = null; try { pw = V3.prepareWorld ? V3.prepareWorld(race) : null; } catch (e) { pw = null; }
      Promise.resolve(pw).then(function () { return new Promise(function (r) { setTimeout(r, 0); }); }).then(function () {   /* (the riders in a task of their own) */
        if (g !== gen3 || dead) return; prep = false;
        if (!V3 || V3.lost || st3 !== "on") { setTimeout(fin, 0); return; }
        try {
          V3.injOf = injF; V3.setRace(race); if (model) V3.setModel(model, { clock: clock });
          var w = V3.warm ? V3.warm() : null;   /* in THIS task, right after setRace (the view's warm hold needs it) */
          if (w && w.then) w.then(fin, fin); else setTimeout(fin, 0);
        } catch (e) { fail(e); return; }
        setTimeout(function chk() { if (done) return; if (g === gen3 && !dead && V3 && V3.warming && V3.warming()) { setTimeout(chk, 1000); return; } fin(); }, 32000);   /* (a safety: the view ends its hold after 30 s, later only while its shaders still compile: race3d.js [hook:live] V.warm) */
      });
    }
    document.addEventListener("visibilitychange", show);   /* mxbeat: the TV in the background: the race clock stops (no shot clock runs out there) */
    function load(quiet) {   /* quiet: the phone draws; this TV's own view is made and sleeps (number 32) */
      if (quiet) { if (LEAN) return; if (!host3 || gfx() === "2d" || !gl2()) return; var iq = null; try { iq = new Function("u", "return import(u)"); } catch (e) { return; } setTier(); iq(new URL("../mxwar/race3d.js", location.href).href).then(function (m) { if (dead || L3 || !far() || !m || !m.supported || !m.supported()) return; L3 = make(m); stand(500); }).catch(function () { }); return; }
      if (!host3) { diag("off", "no 3D area on this screen"); return; }
      if (gfx() === "2d") { st3 = "off"; diag("off", "Graphics is set to Classic 2D in this TV's lobby"); return; }
      if (/[?&]gl=0(&|$)/.test(location.search)) { diag("off", "the page was opened with ?gl=0"); return; }
      if (!gl2()) { diag("off", "this TV's browser has no WebGL2 (3D graphics); a newer Fire TV or Silk/WebView update is needed"); return; }
      var imp = null; try { imp = new Function("u", "return import(u)"); } catch (e) { diag("off", "this TV's browser cannot load modules"); return; }
      st3 = "loading"; loadT = Date.now(); diag("loading", "");
      setTimeout(function () { if (st3 === "loading" && !dead) { diag("loading", "the 3D view took over " + Math.round(LOADMAX / 1000) + " s to load: the race goes on in 2D until it is ready"); released(); } }, LOADMAX + 50);   /* a load that hangs holds the race no longer: the 2D track rides on */
      setTier();
      imp(new URL("../mxwar/race3d.js", location.href).href).then(function (m) {
        if (dead) return; if (far()) { if (!LEAN && !L3 && m && m.supported && m.supported()) { L3 = make(m); stand(4000); } return; }   /* (the phone took over while this TV's view loaded) */
        if (!m || !m.supported || !m.supported()) { st3 = "failed"; diag("off", "this TV could not make a WebGL2 (3D) picture"); released(); return; }
        eyes(); V3 = L3 = make(m);
        window.__mxpv3 = V3; st3 = "on";
        try { var cm0 = tvCam(); if (cm0 !== "auto" && V3.camMode) V3.camMode(cm0); } catch (e) { }   /* fix46b: this TV's remembered camera */
        diag("on", "");
        if (race) apply3(); else released();
        show(); if (is3()) try { V3.resize(); } catch (e) { }
      }).catch(function (e) { if (far()) return; st3 = "failed"; diag("off", "the 3D view did not load (" + String(e && e.message || e).slice(0, 80) + ")"); try { console.warn("mxwar party: the 3D race did not load", e); } catch (x) { } released(); });
    }
    function setTier() { var g = gfx(), de = document.documentElement; de.setAttribute("data-quality", g === "auto" ? (lowered ? "lite" : "firetv") : g);   /* the TV: the FIRE TV quality unless this TV picked one */
      if (g === "auto") de.setAttribute("data-quality-src", "auto"); else de.removeAttribute("data-quality-src"); }   /* (fix2: an automatic FIRE TV may step down to FIRE TV LITE) */
    /* 2026-12-27 (the Fire Stick: "The entire app just shut off"): a lost graphics context is no longer the end of the 3D picture. The dead view is let go (its canvas, its textures, the page's
       caches' hold on it) and one is made again, twice at most, at FIRE TV LITE (smaller picture, fewer spectators; mxwar/r3d-guard.js); the race rides on in 2D until it is there. `lowered` also
       holds for the next view of this evening (the guard stepped down, or a context was lost): the memory that ran out once is not asked for again */
    var lowered = false, lostN = 0;
    function gone(v) {
      if (v && far()) { if (L3 === v) { L3 = null; lRace = null; } try { v.dispose(); } catch (e) { } return; }
      lowered = true; lostN++; if (!far()) { lostHold = true; try { show(); } catch (e) { } }
      if (V3 === v) V3 = null; if (L3 === v) L3 = null; if (window.__mxpv3 === v) window.__mxpv3 = null; try { v.dispose(); } catch (e) { }   /* (the dead view goes first, also when no new one is made: its canvas, world and textures) */
      if (dead || lostN > 2) { st3 = "failed"; diag("off", "the TV's graphics chip dropped the 3D picture (WebGL context lost)"); released(); return; }
      st3 = "off"; diag("loading", "the graphics chip dropped the 3D picture: made again, smaller"); released(); show();
      setTimeout(function () { if (!dead && st3 === "off" && !far()) { load(); show(); } }, 400);
    }
    function make(m) {
        var mv = m.create(host3, { onLap: nop, onFinish: nop, fight: function (t) { if (rvFight) rvFight("log", t); }, fightEv: function (ev, a, b) { if (rvFight) rvFight(ev, a, b); }, lost: function () { gone(mv); },
          guard: function (i) { lowered = true; diag("on", "stepped down quietly: " + ((i && i.why) || "")); },   /* (the view's own guard: frames over 60 ms for 5 s, or the heap near its limit) */
          /* fix2: TOO SLOW NEVER LEAVES 3D ON THE TV. The quality ladder has already stepped down to FIRE TV LITE; the view keeps drawing at its lowest cost and the
             race clock stays on real time (the clock is the 2D track's, never the frame rate): only the diagnostic records it */
          slow: function (info) { DG.slow = (info && info.why) || "frames run long"; diag("on", "slow: " + DG.slow); },
          shown: function (k, i) { if (shownFn && is3() && !far()) try { shownFn(k, i); } catch (e) { } } });
        /* the picture's free part for the camera guard: the chips on the top left and the caption at the bottom are kept clear of the rider */
        try { mv.setSafeFn(function () { var c = host3 && host3.getBoundingClientRect(); if (!c || !(c.width > 300 && c.height > 200)) return null; var r = { l: 0.03, r: 0.985, t: 0.1, b: 0.92 }, q = document.querySelector(".mxp-chips"), k = document.getElementById("mxpCap"), w = document.querySelector(".mx-tw");
          if (q) { var a = q.getBoundingClientRect(); if (a.width > 20 && a.height > 10) { r.t = Math.max(r.t, Math.min(0.3, (a.bottom + 8 - c.top) / c.height)); } }
          if (k && !k.hidden) { var d = k.getBoundingClientRect(); if (d.width > 20 && d.height > 8 && d.top > c.top + c.height * 0.6) r.b = Math.min(r.b, Math.max(0.6, (d.top - 8 - c.top) / c.height)); }
          if (w) { var e = w.getBoundingClientRect(); if (e.width > 20 && e.height > 20 && e.left < c.left + c.width * 0.5) r.l = Math.max(r.l, Math.min(0.42, (e.right + 10 - c.left) / c.width)); }
          return r; }); } catch (e) { }
        return mv;
    }
    if (RM && RM.usable()) { pick(); if (!far()) load(); else released(); } else load();
    var menuWas = false, menuIv = setInterval(function () { var m = menuUp(); if (m !== menuWas && !dead) { menuWas = m; show(); } }, 250);   /* (the Menu opened or closed: the clock stops or goes on) */
    var diagIv = setInterval(function () { if (!dead && st3 === "on") try { localStorage.setItem("bg_mxwar_tvdiag", JSON.stringify({ t: Date.now(), text: diagText() })); } catch (e) { } }, 15000);   /* (the lobby's line shows the latest numbers) */
    return {
      ok: true, get kind() { return is3() ? "3d" : "2d"; }, is3D: is3, state3D: function () { return st3; },
      /* brief 118: the flight over the place before the first race of a round (the same view call the solo page makes: race3d.js V.flight): done(why) when it is over; null = none here */
      flight: function (done) { try { return is3() && !holding() && V3.flight ? V3.flight({ done: function (why) { relAt = Date.now(); done(why); } }) : null; } catch (e) { return null; } },
      /* number 15: the rider interviews on the TV's own 3D picture (mxwar/interview-ui.js): done() when they are over or skipped; resolves at once when there are none here (a picture drawn by a phone has no stage: PARITY.md) */
      interview: function (G, stepFn) { return new Promise(function (res) { var ok = false;   /* (the game is passed in: raceView lives outside the scope where G is, the old call read an undefined G, threw, and every Party race went on to the results without an interview) */ try { var why = !is3() ? "no3d" : !V3.interview ? "noV3.interview" : far() ? "far(phone-drawn picture)" : !MX.InterviewUI ? "noUI" : !MX.Interviews ? "noInterviews" : !MX.Interviews.wanted(G) ? "not wanted (kept kind " + (MX.Interviews.last() ? MX.Interviews.last().kind : "none") + ")" : ""; try { (window.__ivlog = window.__ivlog || []).push("rv.interview " + (why || "go") + " t=" + Math.round(performance.now())); } catch (e2) { } if (!why) ok = !!MX.InterviewUI.play(G, { V: V3, host: host3 || host, onStep: function () { try { if (stepFn) stepFn(); } catch (e) { } }, done: function () { try { MX.Interviews.forget(); } catch (e) { } res(); } }); } catch (e) { ok = false; try { (window.__ivlog = window.__ivlog || []).push("rv.interview EXCEPTION " + (e && e.message || e)); } catch (e6) { } } if (!ok) res(); }); },
      flightStop: function (why) { try { return !!(V3 && V3.flightStop && V3.flightStop(why || "skip")); } catch (e) { return false; } },
      view: function () { return V3 && st3 === "on" && !V3.lost && !far() ? V3 : null; },   /* number 14: the 3D view for the shows (V.clip / V.seen); null = none (the shows play as stills) */
      holding: holding, gateWait: gateWait, onRelease: function (fn) { relFn = fn; },                  /* the 3D picture is loading or warming: the race waits (and the callback when it goes on) */
      prepare: function (o) { if (!V3 || st3 !== "on" || V3.lost || prep || !V3.prepareWorld || !o) return; try { if (!(V3.worldReady && V3.worldReady(o))) V3.prepareWorld(o); } catch (e) { } },   /* the next race's world, built over short tasks while a panel shows (V3.prepareWorld) */
      injury: function (f) { injF = f; if (V3) V3.injOf = f; if (R3) R3.injOf = f; },
      race3D: function (o) { race = o || null; model = null; if (race) pick(); apply3(); show(); },   /* {series, year, round, cal, len, lapT, riders: [{s, color, accent, num, name, red, me}]}; rv.setModel(rc) follows (the race clock) */
      hold: function (o) { if (is3()) try { V3.hold(o || null); } catch (e) { } },  /* a war: the director looks at its riders */
      onShown: function (fn) { shownFn = fn; },                                   /* the moments the 3D picture shows (the announcers) */
      storyReady: function (id) { if (!is3() || !V3.storyReady) return true; try { return V3.storyReady(id); } catch (e) { return true; } },   /* E1 (v131): the picture has gone to what the line is about (the voice waits up to 0.6 s) */
      voiceStart: function (id) { if (is3() && V3.voiceStart) try { V3.voiceStart(id); } catch (e) { } },
      picture: { reach: function (seats) { if (!is3() || !V3.canSeat) return 1; var all = 2, i, c; for (i = 0; i < seats.length; i++) { try { c = V3.canSeat(seats[i]); } catch (e) { c = 1; } if (c <= 0) return 0; try { if (!V3.see(seats[i])) all = 1; } catch (e) { } } return all; }, replaying: function () { try { return !!(is3() && V3.replaying && V3.replaying()); } catch (e) { return false; } }, age: function () { try { return is3() && V3.shotAge ? V3.shotAge() : 99; } catch (e) { return 99; } }, crash: function () { try { return !!(is3() && V3.crashOn && V3.crashOn()); } catch (e) { return false; } }, tear: function () { try { return is3() && V3.tearNow ? V3.tearNow() : null; } catch (e) { return null; } } },
      focus: function (st) { if (is3() && V3.focus) try { return V3.focus(st); } catch (e) { } return false; },   /* the camera goes where the announcers talk: the booth's story of the line being said (the same director the solo page has: r3d-cams.js) */
      onMode: function (fn) { modeFn = fn; },                                     /* 3D on / off (the layout) */
      camNext: function () { if (!is3() || !V3.camNext) return null; var id = V3.camNext(), l = V3.camModes().filter(function (x) { return x.id === id; })[0]; return l ? l.name : id; },
      /* fix46b: the camera button's tools (the same view calls the solo page's button makes: race3d.js V.camModes / camMode / camNext / camState) */
      camId: function () { try { return is3() && V3.camState ? V3.camState().mode : ""; } catch (e) { return ""; } },
      camName: function () { try { if (!is3() || !V3.camState) return ""; var id = V3.camState().mode, l = V3.camModes().filter(function (x) { return x.id === id; })[0]; return l ? l.name : id; } catch (e) { return ""; } },
      camModes: function () { try { return is3() && V3.camModes ? V3.camModes() : []; } catch (e) { return []; } },
      camSet: function (id) { try { if (!is3() || !V3.camMode) return null; var m = V3.camMode(id), l = V3.camModes().filter(function (x) { return x.id === m; })[0]; return l ? l.name : m; } catch (e) { return null; } },
      /* brief 72: the instant replays (the same view calls the solo page makes: race3d.js V.replaySet / replayGate / replayStop / camReplay) */
      far: far, poke: function () { if (far()) R3.poke(); },   /* number 32: a phone draws; what just changed goes to it now */
      replaySet: function (s) { lastRp = s; try { if (V3 && V3.replaySet) return V3.replaySet(s); } catch (e) { } return null; },
      replayGate: function (fn) { lastGate = fn; try { if (V3 && V3.replayGate) V3.replayGate(fn); } catch (e) { } },
      replayStop: function () { try { return !!(is3() && V3.replayStop && V3.replayStop()); } catch (e) { return false; } },
      replayNow: function () { try { return !!(is3() && V3.camReplay && V3.camReplay()); } catch (e) { return false; } },
      replaying: function () { try { return !!(is3() && V3.camState && V3.camState().replay); } catch (e) { return false; } },
      setModel: function (rc) { if (T.setModel) T.setModel(rc); model = rc && rc.tm ? rc : null; if (V3 && race && !prep) try { V3.injOf = injF; V3.setModel(model, { clock: clock }); } catch (e) { } },   /* mxtime: the race clock of the time model rides the field (a 3D race still being built takes it with its riders: apply3) */
      modelOn: function () { return !!(T.model && T.model()); },
      rows: function () { return T.rows ? T.rows() : null; },                      /* the live timing tower at the race clock */
      clock: function () { return T.clock ? T.clock() : 0; },
      onEvent: function (fn) { T.onEvent = fn; },                                  /* the events of the clock: a line, a fall, the yellow flag, a pass ... */
      setRate: function (x) { if (T.setRate) T.setRate(x); },
      setWait: function (on) { if (T.setWait) T.setWait(on); },
      setTrack: function (series, key) { T.setLayout(series === "mx" ? "outdoor" : "stadium", key); },
      setHole: function (w, h) { T.setHole({ w: w, h: h }); T.resize(true); },
      size: function () { T.resize(); if (is3()) try { V3.resize(); } catch (e) { } },
      setRiders: function (list) { T.setRiders(list); },                         /* [{s, color, accent, plate, red, me}] in gate order */
      pace: function (lapMs, firstMs) { T.setPace(lapMs); if (T.setFirst) T.setFirst(firstMs || 0); },
      gate: function (on) { T.gate(on); },
      gateRect: function () { return T.gateRect(); },
      gateBoard: function (n) { if (V3 && V3.gateBoard && is3()) V3.gateBoard(n); },   /* the starter's 30-second board on the 3D gate (mxwar/r3d-gatesteel.js) */
      revUp: function (ms) { return is3() ? (V3 && V3.revUp && V3.revUp(ms) ? true : "wait") : holding() ? "wait" : false; },   /* brief 91: the engines rev before the drop (the 3D view and its sound; false = nothing to rev) */
      drop: function (len) { T.gate(false); T.lap(0, len); if (is3()) try { V3.drop(); } catch (e) { } },
      resume: function (laps, len, parked, yel) { T.gate(false); T.setLaps(laps, len); (parked || []).forEach(function (p) { T.park(p.s, p.sector); }); if (yel) T.setYellow(yel.lap, yel.s, yel.sector); },
      standings: function (order, cnt, outs) { T.update(order, cnt, outs); },
      lap: function (k, len) { T.lap(k, len); },
      crash: function (s, kind) { T.crash(s, kind); },
      yellow: function (lap, s, sector) { T.setYellow(lap, s, sector); },
      yellowOn: function () { return T.yellowOn(); },
      flag: function (f) { lastFlag = f; T.setFlag(f); if (is3()) try { V3.setFlag(f); } catch (e) { } },
      setRed: function (s) { lastRed = s; T.setRed(s); if (is3()) try { V3.setRed(s); } catch (e) { } },
      ready: function () { return T.ready(); },                                   /* ms until the next lap's cards may turn; -1 = no riding clock */
      untilLine: function (k) { return T.untilLine(k); },                         /* ms until the leader ends lap k (the checkered flag) */
      onLap: function (fn) { T.onLap = fn; },
      live: function (on) { live = !!on; show(); },                              /* (show: the clock runs while live and the 3D picture is not holding) */
      noHold: function (on) { noHold = !!on; show(); },                          /* mxbeat: a beat race after its drop: the clock never waits for the picture */
      running: function () { return !!T.live; }, onLive: function (fn) { liveFn = fn; },
      tick: function () { return T.tick ? T.tick() : T.clock(); },
      diag: diagText,
      frameMs: function () { if (!is3()) return 0; try { var q = V3.quality(); return Math.min(1000, q && q.ladderMean || 0); } catch (e) { return 0; } },   /* fix2: the 3D picture's mean frame (the early lock) */
      destroy: function () { dead = true; rvLive = false; clearInterval(diagIv); clearInterval(menuIv); document.removeEventListener("visibilitychange", show); try { T.stop(); } catch (e) { } if (offRM) offRM(); clearTimeout(standT); clearTimeout(backT); if (R3) { try { R3.dispose(); } catch (e) { } if (V3 === R3) V3 = null; R3 = null; } if (L3 && L3 !== V3) { try { L3.dispose(); } catch (e) { } } L3 = null; if (V3) { try { V3.dispose(); } catch (e) { } V3 = null; } st3 = "off"; }
    };
  }

  /* ================= the game ================= */
  async function start(H, cfg) {
    cfg = clean(cfg);
    var SEATS = H.seats, n = SEATS.length, G = null, D = null;
    var f = function () { return (H.pace() || 1.8) / 1.8; };                   /* Medium = 1, Slow = 1.75, Fast = .5 (the phone game's speedFactor) */
    var sp = function (ms) { return Math.max(120, Math.round(ms * f())); };
    var dl = function (ms) { return Math.round(ms * f()); };
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };        /* a pause at the Game speed */
    var raw = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   /* a real-time pause (the riding clock) */
    var auto = {};                                                              /* seat colour -> the phone's Auto switch */
    var ui = { ph: "load", rc: null, lastCards: {}, war: null, warCards: {}, order: [], lap: 0, hs: null, lastWin: null, lapAt: 0, log: [], step: null, intents: {}, need: [], pinfo: null, pendRound: null, pendSeason: null, lastDone: null, crashQ: [], skipArm: 0, white: null, label: "", picks: null, su: null };
    var disp = null, skipQ = false, panelT = 0, pushT = 0;
    var stats = window.__mxp = { card: function (k) { return cardsPanel(S.standings(G), k || 0); }, times: function () { return timesPanel(); }, standings: function (w) { return standingsPanel(w); },  laps: 0, races: 0, simmed: 0, rounds: 0, asks: 0, phoneActs: 0, lateFlips: 0, autoActs: 0, wars: 0, crashes: 0, yellows: 0, holeshots: 0, podiums: 0, panels: [], reconnects: 0, takes: 0, leaves: 0, views: 0, saves: 0, pushes: 0, resumed: false, events: {}, errors: [] };
    stats.ui = ui; stats.auto = auto; stats.H = H;
    try { Object.defineProperty(stats, "G", { get: function () { return G; } }); } catch (e) { }
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var hex = function (k) { return SEATS[k] ? SEATS[k].hex : "#888"; };

    /* ---- brief 120: save and continue. The host asks for the season whenever it writes (a moment after save(), at once for Save and quit); `where` = the panel the TV shows between two races, so a
       continued evening opens on the same screen; a race whose flag has fallen but whose results are not up yet counts as its results. True = this is a continued season: G is there, no sign-up ---- */
    /* ---- BOTH CLASSES EVERY RACE DAY (mxwar/raceday.js = MX.Day, brief DAY): the small class races first (the 125s, the Lites ...), then the premier class. The companion seasons live in DAY.D; while a small race is on, the variable G IS
       its season (every screen and every race routine reads G), DAY.home is the person's season, and everything that belongs to the person or to the season (the save, the career book, the phones' me / season / fantasy) goes through homeG() ---- */
    var DAY = { D: null, att: false, home: null, on: false, d: null, off: false };
    function homeG() { return DAY.on && DAY.home ? DAY.home : G; }
    var where = { k: "" }, back = null, ms0 = 0;   /* ms0: the host's play clock when THIS season began: a season handed on has its own minutes in the record book, as on the solo page */
    function whereNow() { return DAY.on || !G || G.race ? null : ui.rc ? { k: "results", sim: 0 } : where.k ? { k: where.k, sim: where.sim ? 1 : 0 } : null; }
    var cont = H.saveable({ gv: SAVEV, text: function () { return SAVE.text({ G: homeG() }); },
      snapshot: function () { var Gh = homeG(); return Gh ? { v: SAVEV, G: Gh, day: dayPack(), ann: booth ? booth.state() : back ? back.ann : null, at: whereNow(), ms0: ms0 } : null; },   /* (the HOME season always, and the day's companions beside it) */   /* (the live season: the host turns it into text at once) */
      cfg: function () { var c = clean(cfg), Gh = homeG(); if (Gh) { c.series = Gh.series; c.sid = Gh.sid; } return c; },   /* a season handed on to the next year comes back as that year */
      restore: function (sn) { var r = SAVE.unpack(sn, n); G = r.G; back = r; ms0 = r.ms0; if (r.at) where = r.at; } });

    /* ---- the season file ---- */
    try { D = await loadSeason(cont ? G.sid : cfg.sid); } catch (e) { if (!cont) throw new Error("Couldn't load the season (offline?). Pick another year or go online once."); }
    if (!H.live()) return;

    /* ---- the TV screen ---- */
    H.frame('<div class="mxp" id="mxp">' +
      '<div class="mxp-main" id="mxpMain" data-stage-solid data-toast-avoid>' +
      '<div class="mxp-lane bg-frame" id="mxpLane" role="img" aria-label="The race on the track"></div><div class="mxp-v3" id="mxpV3" aria-hidden="true"></div>' +
      '<div class="mxp-v3hold" aria-hidden="true"><div class="mxp-v3hold__card"><span class="mxp-v3hold__t">The riders roll up to the gate</span><span class="mxp-v3hold__bar"></span></div></div>' +
      '<div class="mxp-gate" id="mxpGate" aria-hidden="true"></div><div class="mxp-dust" id="mxpDust" aria-hidden="true"></div>' +
      '<div class="mxp-chips"><span class="mxp-chip is-hot" id="mxpLapC"></span><span class="mxp-chip is-rival" id="mxpRvC" hidden></span><span class="mxp-chip" id="mxpHsC"></span><span class="mxp-chip" id="mxpYelC"></span><span class="mxp-chip" id="mxpFieldC"></span></div>' +
      '<div class="mxp-banner" id="mxpBanner" aria-live="polite"><b id="mxpBannerT"></b><span id="mxpBannerS"></span></div>' +
      '<div class="mxp-flash" id="mxpFlash"></div>' +
      '<button type="button" class="bg-btn bg-btn--secondary mxp-cambtn" id="mxpCam" aria-label="Camera: Director. Press OK to change the camera." hidden><span>Camera: <b id="mxpCamN">Director</b></span><small>C / Play</small></button>' +
      '<div class="mxp-pip" id="mxpPip" hidden aria-hidden="true"><div class="mxp-duel" id="mxpDuel"></div><div class="mxp-war" id="mxpWar"></div><div class="mxp-note" id="mxpNote"></div></div>' +
      "</div>" +
      '<aside class="mxp-side" aria-label="The timing tower"><div class="mxp-head"><div><b id="mxpTitle"></b><span id="mxpSub"></span></div><button type="button" class="bg-btn bg-btn--secondary mxp-skip" id="mxpSkip">Skip to the finish</button><button type="button" class="bg-btn bg-btn--secondary mxp-skip" id="mxpBig">Race on the whole screen</button></div>' +
      '<p class="mxp-cutrule" id="mxpCut" hidden></p><ol class="mxp-tower" id="mxpTower" aria-label="Timing: places, gaps, last laps"></ol><ol class="mxp-log" id="mxpLog" aria-label="What happened"></ol></aside>' +
      '<div class="mxp-ctl" id="mxpCtl" role="group" aria-label="The race" hidden><button type="button" class="bg-btn bg-btn--secondary" id="mxpCtlSkip">Skip to the finish</button><button type="button" class="bg-btn bg-btn--secondary" id="mxpCtlCam">Camera</button><button type="button" class="bg-btn bg-btn--secondary" id="mxpCtlRp">Replay</button><button type="button" class="bg-btn bg-btn--secondary" id="mxpCtlTimes">Times on the TV</button></div>' +
      '<div class="mxp-cap" id="mxpCap" aria-label="The announcers" data-toast-avoid></div><div class="mxp-panel" id="mxpPanel" hidden></div></div>', "Players: watch the TV");
    var $ = H.$;
    /* [bcast] the broadcast's music (mxshow S0): the CEO's picks through mxwar/mxmusic.js, the same director and the same moments as the game page (the TV
       plays them; the phones load none of it). The broadcast mixer while Motocross War is up, today's chain again when it ends. Without the package files:
       today's synthesized playlist. */
    var BCM = null, bcRun = ++bcRuns;
    if (MX.Music && window.Sound && Sound.mix && Sound.show) { try { Sound.mix.profile("broadcast"); BCM = MX.Music.create({ pkg: "base", game: ID }); } catch (e) { BCM = null; } }
    if (BCM) H.onEnd(function () { try { BCM.at("off"); } catch (e) { } try { Sound.mix.profile(null); } catch (e) { } }); else H.music(ID);
    stats.bcm = BCM;
    function bcNew() { return G && !G.over && !G.race && !(G.round && G.round.races.some(function (r) { return r.res; })) ? bcRun + "|" + G.sid + "|" + G.ri : null; }
    function bcPanel(kind) {   /* the panel on the TV is the moment: sign-up = the Menu; season, line-up and standings with the next race = the season screen */
      if (!BCM) return;
      try {
        if (kind === "signup") BCM.at("menu");
        else if (kind === "results" || (kind === "standings" && ui.pendRound)) BCM.at("results", { last: !!ui.pendRound, G: G });   /* (the standings looked at from the round's last results: the post-race music goes on) */
        else if (kind === "podium") { var rs = G.results[G.results.length - 1]; BCM.at("podium", { round: bcRun + "|" + G.sid + "|" + (rs ? rs.ri : G.ri) }); }
        else if (kind === "final") BCM.at("over");
        else BCM.at("season", { round: bcNew() });
      } catch (e) { }
    }
    function bcFlag(fx) { if (!BCM) { H.sfx(fx); return; } var rc = ui.rc, fin = !!rc && (rc.kind === "main" || !G.round); BCM.at("flag"); BCM.flag(fin, fx); }
    /* [/bcast] */
    if (window.MXRemote) window.MXRemote.tv.say = H.toast;   /* number 32: who draws the picture */
    var rv = raceView($("mxpLane"), $("mxpV3")); stats.rv = rv;
    rv.injury(function (k) { var I = MX.Injury; return I && G && ui.rc ? I.seat(G, ui.rc, k) : null; });   /* number 9: the picture shows who is hurt in his fall */
    rv.onMode(function (on) { var p = $("mxp"); if (p) p.classList.toggle("is-3d", on); try { camBtn(); } catch (e) { } });
    $("mxpGate").innerHTML = A.gate();

    /* ---------- the announcers: the TV calls the race (the phones never load the voice: they stay silent). Same booth, same calls as mxwar/game.js ---------- */
    var booth = null;
    rvFight = function (ev, a, b) { try { if (ev === "log") { logLine(a); pushSoon(); } else if (booth && booth.phase && G) booth.phase("fight", { ev: ev, a: a, b: b }); } catch (e) { } };
    function annOn() { return !!(booth && booth.callsRace()); }
    function annFeed(ev) { if (ev && ev.length && ev[0] && ev[0].e === "gate" && typeof beatOn === "function" && beatOn()) { bInit(); ev = bt.bb.beat(ui.rc, ev); }   /* mxbeat: the drop of a beat race reaches the booth through the bridge */
      if (booth && G) try { booth.feed(G, ev); } catch (e) { } }
    function annShown(kind, info) { if (booth) try { booth.shown(kind, info); } catch (e) { } }
    function skipSheetUp() { var B = BG(), el = document.getElementById("mxpSkipSheet"); return !!(el && B && B.sheet && B.sheet.isOpen && B.sheet.isOpen(el)); }
    function annBand() {
      var on = annOn(), p = $("mxp"); if (!p) return;
      if (on !== p.classList.contains("has-cap")) { p.classList.toggle("has-cap", on); setTimeout(function () { try { onResize(); } catch (e) { } }, 0); }
      annIdle();
    }
    /* fix46b: the band's idle line says whether the TV can speak ("... · Voice ON · Aaron" / "... · Voice OFF · no speech voice · captions only"), refreshed when the voice engine is ready */
    function annIdle() {
      var cap = $("mxpCap"), i = cap && cap.querySelector(".mxp-capidle"); if (!i || !booth) return;
      var st = null; try { st = booth.voiceStatus(); } catch (e) { st = null; }
      i.textContent = "Adam and Eric on the call" + (st && st.short && st.short !== "Adam and Eric" ? " · " + st.short : "");
    }
    /* fix46b: the CAMERA button over the 3D picture: OK / a click (and C, Play/Pause) cycles the view's own list (Director, Chase, Broadcast, ... rv.camModes()); the choice is
       kept on this TV (tvCam) and applied to every new 3D view; a phone's "TV camera" asks for a mode the same way (camSetBy) and the TV says who. Hidden in the 2D fallback. */
    function camBtn() {
      var b = $("mxpCam"); if (!b) return;
      var on = rv.is3D() && (ui.ph === "race" || ui.ph === "gate"), nm = on ? rv.camName() : "";
      if (b.hidden === !on && (!on || b.getAttribute("data-n") === nm)) return;
      b.hidden = !on; if (!on) return;
      b.setAttribute("data-n", nm); $("mxpCamN").textContent = nm; b.setAttribute("aria-label", "Camera: " + nm + ". Press OK to change the camera.");
    }
    /* brief 113: the whole screen for the race; the buttons on demand */
    var FKEY = "bg_mxwar_tvtimes", ctlT = 0;
    function timesOnTv() { try { return localStorage.getItem(FKEY) === "1"; } catch (e) { return false; } }
    function fullOn() { var b = $("mxp"); return !!(b && b.classList.contains("is-full")); }
    function fullSync() {
      var b = $("mxp"), pn = $("mxpPanel"); if (!b || !pn) return;
      var on = !timesOnTv() && !!ui.rc && (ui.ph === "race" || ui.ph === "gate") && pn.hidden && !b.classList.contains("is-over");
      if (on === fullOn()) return;
      b.classList.toggle("is-full", on); document.body.classList.toggle("mx-full", on); if (!on) ctlShow(false);
      try { layoutPip(); layoutTower(); rv.size(); if (ui.rc && ui.rc.phase === "gate") placeGate(); } catch (e) { }
    }
    function sheetOpen() { var B = BG(); try { return !!(B && B.sheet && B.sheet.isOpen && B.sheet.isOpen()); } catch (e) { return false; } }
    function ctlOn() { var c = $("mxpCtl"); return !!(c && !c.hidden); }
    function ctlShow(on) {
      var c = $("mxpCtl"); if (!c) return; clearTimeout(ctlT);
      if (on) {
        var nm = rv.is3D() ? rv.camName() : ""; $("mxpCtlCam").textContent = "Camera: " + nm; $("mxpCtlCam").hidden = !nm; $("mxpCtlRp").hidden = !rv.is3D() || rpSet() === "off"; $("mxpCtlSkip").hidden = !ui.rc || ui.rc.over;
        var was = c.hidden; c.hidden = false; document.body.classList.add("mx-ctl"); ctlT = setTimeout(function again() { if (sheetOpen()) { ctlT = setTimeout(again, 3000); return; } ctlShow(false); }, 7000);
        if (was) { var f = $("mxpCtlSkip").hidden ? $("mxpCtlTimes") : $("mxpCtlSkip"), B = BG(); try { if (B && B.dpad && B.dpad.focus) B.dpad.focus(f); else f.focus(); } catch (e) { f.focus(); } }
      } else { var a = document.activeElement; c.hidden = true; document.body.classList.remove("mx-ctl"); if (a && a !== document.body && (c.contains(a) || (a.closest && a.closest(".bg-topbar"))) && !sheetOpen()) { try { a.blur(); } catch (e) { } } }
    }
    function camCycle() {
      if (!rv.is3D() || (ui.ph !== "race" && ui.ph !== "gate")) return false;
      var nm = rv.camNext(); if (!nm) return false;
      saveTvCam(rv.camId()); camBtn(); H.toast("Camera: " + nm); pushSoon(); return true;
    }
    function camSetBy(c, id) {
      if (!rv.is3D() || typeof id !== "string") return false;
      var nm = rv.camSet(id); if (!nm) return false;
      saveTvCam(rv.camId()); camBtn(); H.toast("Camera: " + nm + " (set by " + H.name(c) + ")"); pushSoon(); return true;
    }
    function camInfo() { var on = rv.is3D(), o = { on: on, id: on ? rv.camId() : "", name: on ? rv.camName() : "", modes: on ? rv.camModes() : [] }; if (on && typeof RPV !== "undefined") { if (RPV.on) o.rp = 1; if (rpSet() !== "off") o.rpOk = 1; } return o; }   /* brief 72: rp = a replay on the TV now; rpOk = the phone's Replay button works */
    if (MX.Booth && MX.Announce && window.BGVoice) {
      try {
        booth = MX.Booth.create({ sayNames: function () { return MX.Booth.say.all(); }, speed: function () { return H.speed ? H.speed() : "medium"; }, ctx: function () { return { hold: menuUp(), quiet: skipSheetUp() }; }, onChange: annBand,
          onStory: function (st) { try { rv.focus(st); } catch (e) { } }, picture: rv.picture, cutReady: function (id) { return rv.storyReady(id); }, onVoice: function (id) { rv.voiceStart(id); },   /* what the line is about: the director's picture follows it (solo and Party share r3d-cams.js) */
          clock: function () { return modelOn() ? { t: rv.clock(), rate: modelRate(ui.rc) } : null; },
          career: function (n) { try { return MX.Journal ? MX.Journal.career(null, n) : []; } catch (e) { return []; } } });   /* mxann4: the people's earlier seasons on this TV */   /* the race clock the picture is at: the commentator reads the race at that moment */
        var capEls = booth.attach({ band: $("mxpCap") });
        if (capEls && capEls.band) { var idle = document.createElement("span"); idle.className = "mxp-capidle"; idle.textContent = "Adam and Eric on the call"; $("mxpCap").appendChild(idle);
          try { var capBox = $("mxpCap"); new MutationObserver(function () { capBox.classList.toggle("is-spk", !!capBox.querySelector(".bgv-cap.is-on")); }).observe(capBox, { attributes: true, subtree: true, childList: true, attributeFilter: ["class"] }); } catch (e) { } }
        annBand(); try { window.BGVoice.onReady(function () { annIdle(); }); } catch (e) { }
      } catch (e) { booth = null; }
    }
    stats.booth = booth;
    /* the audit: while a caption is on the screen the hint line under the panels is not (they shared the bottom edge and read as one jumbled line) */
    try { var capBox = $("mxpCap"); if (capBox && window.MutationObserver) { var capMo = new MutationObserver(function () { document.body.classList.toggle("mx-capon", !!capBox.querySelector(".bgv-cap.is-on")); }); capMo.observe(capBox, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true }); H.onEnd(function () { capMo.disconnect(); document.body.classList.remove("mx-capon"); }); } } catch (e) { }
    var hs3 = { seen: false, wait: [] };   /* the holeshot into turn 1 on the 3D picture (the banner waits for it) */
    /* ---------- brief 72: INSTANT REPLAYS on the TV (the same view and director as the solo page: r3d-cams.js picks the true moments and plays them in slow motion; the race clock
       runs on). The TV shows the INSTANT REPLAY badge and the LIVE ribbon (the live leader and his lead), OK / Back skips, Rewind (or a phone's Replay) shows the last big moment;
       the phones show "Replay on the TV" (st.cam.rp) ---------- */
    var RPV = { on: false, t: 0, iv: 0, by: "" };
    function rpEl() {
      var el = $("mxpRp"); if (el) return el;
      var host = $("mxpMain"); if (!host) return null;
      if (!document.getElementById("mxpRpCss")) { var st = document.createElement("style"); st.id = "mxpRpCss";
        st.textContent = ".mxp-rp{position:absolute;top:1rem;right:1.5rem;z-index:9;pointer-events:none;opacity:0;transition:opacity .22s ease}" +
          ".mxp-rp.is-on{opacity:1}" +
          ".mxp-rp__b{font:800 max(15px,.95rem)/1 system-ui,'Segoe UI',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#fff;background:rgba(200,0,24,.88);padding:.35rem .7rem;border-radius:.25rem;display:flex;align-items:center;gap:.45rem}" +
          ".mxp-rp__b i{display:inline-block;width:0;height:0;border-style:solid;border-width:.36em 0 .36em .55em;border-color:transparent transparent transparent #fff;transform:scaleX(-1)}" +
          ".mxp-rp__l{font:700 1.15rem/1 system-ui,'Segoe UI',sans-serif;color:#fff;background:rgba(8,10,14,.84);padding:.45rem .8rem;border-radius:4px;display:flex;gap:.55rem;align-items:center;white-space:nowrap}" +
          ".mxp-rp__l b{color:#ff3b3b;letter-spacing:.08em}.mxp-rp__d{width:.7rem;height:.7rem;border-radius:50%;background:#ff2a2a;flex:none;animation:mxpRpBl 1s steps(2,start) infinite}" +
          ".mxp-rp__s{font:600 max(15px,.95rem)/1 system-ui,sans-serif;color:rgba(255,255,255,.85);background:rgba(8,10,14,.6);padding:.35rem .6rem;border-radius:4px}" +
          "@keyframes mxpRpBl{to{visibility:hidden}}@media (prefers-reduced-motion:reduce){.mxp-rp{transition:none}.mxp-rp__d{animation:none}}";
        document.head.appendChild(st); }
      el = document.createElement("div"); el.id = "mxpRp"; el.className = "mxp-rp"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<div class="mxp-rp__b"><i></i>Replay</div><span id="mxpRpLive" hidden></span><span id="mxpRpSkip" hidden></span>';
      host.appendChild(el); return el;
    }
    function rpLive() {
      var t = $("mxpRpLive"); if (!t) return;
      var rows = null; try { rows = liveRows(); } catch (e) { rows = null; }
      var w = "";
      if (rows && rows.length) { var Rx = riderOfS(rows[0].s), c2 = rows[1] ? MX.Time.towerCells(rows[1]) : null, g = c2 && c2.gap ? String(c2.gap).replace(/^\+/, "") : "";
        w = (Rx ? "#" + Rx.plate + " " + Rx.name + " leads" : "") + (g && /^[0-9.:]+$/.test(g) ? " by " + g + (g.indexOf(":") < 0 ? "s" : "") : ""); }
      if (t.textContent !== w) t.textContent = w;
    }
    function rpShown(k) {
      var el = rpEl(); if (!el) return;
      if (k === "replay") { RPV.on = true; RPV.t = Date.now(); $("mxpRpSkip").textContent = RPV.by ? "Replay for " + RPV.by + " · OK to skip" : "OK to skip"; RPV.by = ""; rpLive(); el.classList.add("is-on");
        clearInterval(RPV.iv); RPV.iv = setInterval(function () { if (!RPV.on) { clearInterval(RPV.iv); return; } rpLive(); }, 500); }
      else { RPV.on = false; clearInterval(RPV.iv); el.classList.remove("is-on"); }
      pushSoon();   /* (the phones: "Replay on the TV") */
    }
    function rpGate() { return rv.is3D() && ui.ph === "race" && !!ui.rc && !ui.rc.over && !skipSheetUp() && $("mxpPanel").hidden && !document.hidden; }
    function rpSync() { rv.replaySet(rpSet()); rv.replayGate(rpGate); }
    function rpNow(by) {
      if (!rv.is3D() || ui.ph !== "race") return false;
      if (RPV.on) { rv.replayStop(); return true; }
      if (rpSet() === "off") { H.toast("Instant replays are Off (the lobby's Instant replays row)"); return false; }
      RPV.by = by || ""; var ok = rv.replayNow(); if (!ok) { RPV.by = ""; H.toast("Nothing to replay just yet"); } return ok;
    }
    H.onEnd(function () { clearInterval(RPV.iv); });
    rv.onShown(function (k, i) { if (k === "replay" || k === "replayEnd") rpShown(k); annShown(k, i); if (k === "holeshot") { hs3.seen = true; hs3.wait.splice(0).forEach(function (f) { try { f(); } catch (e) { } }); } });
    function seenHs(ms) { return new Promise(function (res) { if (hs3.seen) { res(); return; } var done = false, f = function () { if (!done) { done = true; res(); } }; hs3.wait.push(f); setTimeout(f, ms); }); }

    /* ---------- helpers on the season ---------- */
    /* the race seats of the race on show: kept from its start (season.js endRace clears G.rmap while the last lap's show still plays) */
    function rmap() { return (ui.rc && ui.rmap) || (G && G.rmap) || null; }
    function kOfId(id) { return G ? G.humans.indexOf(id) : -1; }
    function sOfK(k) { var m = rmap(); return m && G.humans[k] ? m.indexOf(G.humans[k]) : -1; }
    function kOfS(s) { var m = rmap(); return m ? kOfId(m[s]) : -1; }
    function riderOfS(s) { return G.riders[rmap()[s]]; }
    function nm(s) { return riderOfS(s).name; }
    function whoList(seats) { return seats.length <= 3 ? listNames(seats.map(nm)) : seats.length + " riders"; }
    var redK = "", redV = null;
    function redId() { if (!G) return null; var k = G.sid + "|" + G.results.length + "|" + G.ri + "|" + (G.over ? 1 : 0); if (redK !== k) { redK = k; redV = S.redPlate(G); } return redV; }   /* (brief-47 F2: keyed by the season too, so a save loaded in the same session never shows the last game's red plate) */
    stats.stFor = function (k) { var c = SEATS[k] && SEATS[k].color; return c ? safeSt(c, null) : null; };   /* tests: the snapshot the phone of seat k would get */
    stats.beatCount = function () { return bt.show | 0; };   /* tests: how many beat shows ran */
    stats.drawTower = function () { renderTower(null); };
    if (MX.FightClock && MX.FightClock.on && !MX.FightClock.__tv) { MX.FightClock.__tv = 1; MX.FightClock.on(function () { try { renderTower(null); pushSoon(); } catch (e) { } }); }   /* N4: the timing changes the moment a fight starts or ends */   /* tests: patch the tower now (brief 70: the DOM order against the rows of this instant) */
    stats.resetRed = function () { redK = ""; cutK = ""; if (typeof TWK !== "undefined" && TWK) TWK.key = ""; };   /* tests: forget the cached red plate and cut line and rebuild the tower rows */
    function plateHTML(R) { var red = R.id === redId(), gen = R.plateGen && R.kind !== "human"; return '<span class="mx-pl' + (gen ? " is-gen" : "") + (red ? " is-red" : "") + '" style="' + A.mkStyle(R.bike) + '">' + (R.plate != null ? R.plate : "-") + "</span>"; }
    function cpuIco() { var B = BG(); return B && B.icon ? B.icon("cpu") : ""; }
    function isCpuRider(R) { if (!R || R.kind !== "human") return false; var k = kOfId(R.id); return k >= 0 && !H.isPhone(SEATS[k].color); }
    /* a PERSON's rider. The table's computers are riders of the table too (kind "human" in the season), but nobody's. A person who is only away stays one: he left, or he is not back yet on a continued evening, and the
       computer rides for him. (A host page left open over an update cannot tell that: there, whoever holds a phone.) */
    function isPerson(id) { var k = kOfId(id), c = SEATS[k] && SEATS[k].color; return !!c && (H.isPerson ? H.isPerson(c) : H.isPhone(c)); }
    function nameHTML(R) { return esc(R.name) + (R.kind === "privateer" ? " (privateer)" : "") + (isCpuRider(R) ? cpuIco() : ""); }
    function lapMs() { var o = +window.__mxpLap; if (o > 0) return o; try { return Math.round(S.lapOf(G) * 1000); } catch (e) { return 55000; } }
    function firstMs() { if (+window.__mxpLap > 0) return 0; try { var x = S.firstLapOf(G); return x > 0 ? Math.round(x * 1000) : 0; } catch (e) { return 0; } }
    function raceLabel() { if (!G || !G.round) return ""; var r = G.round.races.filter(function (x) { return x.key === G.rkey; })[0]; return r ? r.label : ""; }
    /* the night's wear for the 3D race (race3d.js V.setRace night; the phone game's night3D, mxwar/game.js): this race's place in the round's program and every
       race's laps, from the round: the first heat on a groomed track, the ruts deeper race by race, the Main the deepest (the same numbers on the TV and the phones) */
    function night3D() { var RG = G && G.round; if (!RG || !RG.races || !RG.races.length) return null; var key = ui.rkey || G.rkey, k = -1; RG.races.forEach(function (r, i) { if (r.key === key) k = i; }); if (k < 0) k = Math.min(RG.cur || 0, RG.races.length - 1); return { k: k, lens: RG.races.map(function (r) { return r.len || 0; }) }; }
    /* the audit: a one-race evening is not "Round 1 of 17" */
    function roundOf(ri) { return G && G.one ? "One race" : "Round " + (ri + 1) + " of " + G.cal.length; }
    function cal() { return ui.rc && ui.cal ? ui.cal : G.cal[Math.min(G.ri, G.cal.length - 1)]; }
    function machine(k) { var c = SEATS[k].color; return !H.isHuman(c) || !!auto[c]; }
    /* fix19 (the CEO, 2026-12-22: "I don't want the cards shown"): no card word ever reaches the TV. noCards() drops the parts of a line that talk about cards, flips, wars or decks
       (a parenthesis, a " · " part, a sentence) and keeps the rest; a line left empty is not shown. The engine and its events are unchanged: only what is written. */
    var CARDRE = /\b(?:cards?|decks?|flip(?:s|ped|ping)?|dealt|shuffl\w*|kitty|wars?|jokers?)\b|[\u2660-\u2667]/i;
    function noCards(t) {
      if (t == null || t === "") return ""; t = String(t); if (!CARDRE.test(t)) return t;
      t = t.replace(/\s*\([^)]*\)/g, function (m) { return CARDRE.test(m) ? "" : m; });
      var keep = [];
      t.split(" \u00B7 ").forEach(function (p) {
        if (!CARDRE.test(p)) { keep.push(p); return; }
        var ss = p.match(/[^.!?:;]+[.!?:;]*\s*/g) || [], ks = ss.filter(function (x) { return !CARDRE.test(x); }).join("").replace(/[:;]\s*$/, "").replace(/^\s+|\s+$/g, "");
        if (ks) keep.push(ks);
      });
      return keep.join(" \u00B7 ").replace(/\s{2,}/g, " ").replace(/^\s+|\s+$/g, "");
    }
    function logLine(t) { t = noCards(t); if (!t || ui.log[ui.log.length - 1] === t) return; ui.log.push(t);   /* (never the same line twice in a row: every phone once showed "#61 Ann passes #51 Justin Barcia for 6th." twice) */ if (ui.log.length > 12) ui.log.shift(); var l = $("mxpLog"); if (l) l.innerHTML = ui.log.slice(-3).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join(""); }
    function say(e) { try { var t = BR && BR.react(G, e); if (t) logLine(t); } catch (x) { } }
    function status(t) { H.status(esc(t)); }

    /* ---------- the phones: each one's rider and the race, slim (nothing is private in a race: snapshot(G, seat) hides nothing) ---------- */
    /* brief 113: what the announcers are saying now, for the phones (the caption band's own words) */
    function sayNow() { var cp = $("mxpCap"), el = cp && cp.querySelector(".bgv-cap.is-on"); if (!el) return null; var w = el.querySelector(".bgv-cap__who"), t = el.querySelector(".bgv-cap__text"); return t && t.textContent ? [w ? w.textContent : "", t.textContent] : null; }
    if (window.MutationObserver && $("mxpCap")) { var sayL = "", sayO = new MutationObserver(function () { var s = sayNow(), k = s ? s.join("|") : ""; if (k && k !== sayL && ui.rc) { sayL = k; pushSoon(); } }); sayO.observe($("mxpCap"), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] }); H.onEnd(function () { sayO.disconnect(); }); }
    /* number 19: every rider's form for the cards (name -> [word, last results]), kept until another round has been ridden */
    var fmK = "", fmV = null;
    function formMap() {
      var k = (G.sid || "") + "|" + G.results.length + "|" + (G.rkey || ""); if (k === fmK && fmV) return fmV; var o = {}, L = S.standings(G).slice(0, 44).map(function (r) { return { id: r.id }; });
      (G.rmap || []).forEach(function (id) { if (!L.some(function (r) { return r.id === id; })) L.push({ id: id }); });   /* (and everybody on this gate) */
      L.forEach(function (r) { var R = G.riders[r.id]; if (R) { var f = MX.RCard.formOf(G, r.id), d = []; if (rvOn()) MX.Rivals.of(G, r.id, 2).forEach(function (P) { var v = MX.Rivals.view(G, P, r.id, false); if (v) d.push((P.a === r.id ? v.B : v.A) + ": " + v.word + (v.brief && v.brief[0] ? " (" + v.brief[0] + ")" : "")); }); o[R.name] = [f.w, f.t, d]; } });
      fmK = k; fmV = o; return o;
    }
    function raceSt(st, c, k, rc, id, R) {   /* the race on the TV, for phone c (G is the race's season: the companion's while a small race is on, where nobody of the table rides) */
        var s = sOfK(k), RS = RC.standings(rc), cnt = disp ? disp.cnt : rc.r.map(function (p) { return p.pk.length; }), mine = null, order = ui.order.length ? ui.order : RS.map(function (r) { return r.s; });
        if (s >= 0) mine = rc.r[s];
        var top = order.slice(0, 5).map(function (x, i) { var Rx = riderOfS(x); return { p: i + 1, pl: Rx.plate, mk: A.mk(Rx.bike), nm: Rx.name, k: rc.r[x].out ? -1 : cnt[x], me: x === s, red: Rx.id === redId() }; });
        var myPlace = s >= 0 ? order.indexOf(s) + 1 : 0;
        if (s >= 0 && myPlace > 5) top.push({ p: myPlace, pl: R.plate, mk: A.mk(R.bike), nm: R.name, k: mine.out ? -1 : cnt[s], me: true, red: R.id === redId() });
        var w = s >= 0 ? ui.warCards[s] : null;
        var rows = liveRows(), tw = null, you = null, fl = "";
        if (rows) {
          var T = MX.Time, pre = rc.phase === "gate" || rc.tm.k === 0;
          var sn = shortsOf(rc);   /* mxfix1: [10] the compact board's gap ("+2.09", "+1:10.3"), [11] the short name (art.js shortNames, the same rule as everywhere) */
          tw = rows.map(function (r) { var c = T.towerCells(r), Rx = riderOfS(r.s); return [r.s, r.place, Rx.plate, Rx.name, pre ? "" : c.gap, c.tag, pre ? "" : (r.lastK === 1 && c.last ? "L1 " : "") + c.last, r.fl && r.lastK === r.bestK ? 1 : 0, A.mk(Rx.bike), Rx.id === redId() ? 1 : 0, pre ? "" : c.short, sn[r.s] || ""]; });
          rows.forEach(function (r) { if (r.fl) fl = "#" + riderOfS(r.s).plate + " " + T.fmtLap(r.best); });
          var mr = s >= 0 ? rows.filter(function (r) { return r.s === s; })[0] : null;
          if (mr) { var mc = T.towerCells(mr), yy = youK[s] || null; myPlace = mr.place;
            you = { place: mr.place, of: rows.length, gap: pre ? "" : mc.gap, tag: mc.tag, last: mr.last != null ? T.fmtLap(mr.last) : "", l1: mr.last != null && mr.lastK === 1 ? 1 : 0, best: mr.best != null ? T.fmtLap(mr.best) : "", fl: mr.fl ? 1 : 0, int: pre || mr.int == null ? null : mr.int,
              line: noCards(yy ? yy.line : pre ? T.RULES : ""), why: yy ? yy.reasons.filter(function (q) { return !!noCards(q.text); }).slice(0, 4).map(function (q) { return [noCards(q.text), Math.abs(q.sec) >= 0.05 ? (q.sec > 0 ? "+" : "-") + T.secText(q.sec) : "", q.sec > 0.04 ? 1 : q.sec < -0.04 ? -1 : 0]; }) : [] }; }
        }
        var bt4 = !!(rc.tm && rc.tm.v === 4), lenNow = bt4 ? (rc.tm.L || rc.o.len) : rc.o.len, lapNow = rows && rows[0] && bt4 && !(rc.phase === "gate") ? Math.max(1, Math.min(rows[0].lap | 0, lenNow)) : Math.min(Math.max(ui.lap, 1), rc.o.len);   /* (brief 70: the phone's lap box is the leader's lap on the track now, the same as the TV's head) */
        st.race = { label: ui.label, city: cal().city || cal().venue, lap: lapNow, len: lenNow, gate: rc.phase === "gate", over: rc.over, pz: menuUp() && !rc.over ? 1 : 0, n: rc.n, inRace: s >= 0, meS: s, place: myPlace, cnt: s >= 0 ? cnt[s] : 0, tw: tw, you: you, fl: fl,
          last: s >= 0 && ui.lastCards[s] != null ? ui.lastCards[s] : null, out: !!(mine && mine.out), dnf: mine && mine.dnf ? mine.dnf.why : null, cr: mine ? mine.crashes | 0 : 0,
          war: w ? { n: w.n, down: w.down, up: w.up, won: w.won, lost: w.lost } : null, warOn: !!(ui.war && s >= 0 && ui.war.seats.indexOf(s) >= 0), warN: ui.war ? ui.war.n : 0,
          phase: rc.phase, need: s >= 0 && ui.need.indexOf(s) >= 0 && !ui.intents[s], hs: ui.hs != null ? nm(ui.hs) : "", yellow: !!(rc.yellow && !rc.over), top: top,
          cut: (function () { var cz = cutNow(); return cz && cz.lines && cz.lines.length ? { rule: cz.rule, ls: cz.lines.map(function (l) { return [l.at, l.text, l.to === "next" ? 1 : 0]; }) } : null; })(),   /* brief-47 F1: the advance lines */
          red: (function () { var rid = redId(); if (!rid || !G.riders[rid]) return null; var Rr = G.riders[rid]; return { n: Rr.name, pl: Rr.plate, mk: A.mk(Rr.bike), me: rid === id ? 1 : 0 }; })() };   /* brief-47 F2: the red plate (null: nobody yet) */
        if (s >= 0 && MX.Rough && MX.Rough.ask && rc.tm && rc.tm.ro) { var ra = MX.Rough.ask(rc, s, rv.clock()); if (ra) st.rg = { id: ra.id, nm: ra.name, why: ra.why, ms: ra.left }; }   /* number 10: the person's choice (the strip on his phone) */
        st.cam = camInfo();   /* fix46b: the TV camera control on the phones (on = the TV shows the 3D race) */
        if (typeof FLY !== "undefined" && FLY && FLY.on) st.fly = { k: FLY.info && FLY.info.kind === "camp" ? "camp" : "over", at: cal().venue || cal().city || "" };   /* brief 118: the TV flies over the place: any phone may end it */
        beatPhoneSt(st, c, s);   /* mxbeat: the beat it flips for, the TV's race clock and the lock (the ring), down, his locked card, the beat line */
    }
    function phoneSt(c, ask) {
      if (!DAY.on || !DAY.home) return phoneSt0(c, ask, false);
      /* a small race is on: the person's own things (me, season, fantasy, rivals, career) from the home season, the race from the companion's, and a class word with what comes next */
      var Gc = G, st;
      G = DAY.home; try { st = phoneSt0(c, ask, true); } finally { G = Gc; }
      try {
        var d = DAY.d, big = dayBig(), nx = null; try { G = DAY.home; nx = S.next(G); } catch (e1) { } finally { G = Gc; }
        var nl = nx && nx.label ? (nx.kind === "heat" ? "heat" : nx.label) : "race";   /* ("Your 250 heat is next": which heat is the line-up's, after the small race) */
        st.cls = { many: d ? d.nick : "", cls: d ? d.cls : "", next: "Your " + big.replace(/s$/, "") + " " + nl + " is next.", line: "The " + (d ? d.nick : "small class") + " are racing. Your " + big.replace(/s$/, "") + " " + nl + " is next." };
        if (MX.RCard) { st.yr = G.year; st.fm = formMap(); }
        if (ui.rc && (ui.ph === "race" || ui.ph === "gate")) raceSt(st, c, ixOf(c), ui.rc, null, null);
      } catch (e2) { stats.errors.push("phoneSt day: " + (e2 && e2.message || e2)); }
      return st;
    }
    function phoneSt0(c, ask, ho) {
      var k = ixOf(c), st = { v: 1, step: ui.step || "", ph: ui.ph, ask: ask || null, auto: !!auto[c], n: n, line: ui.log.length ? ui.log[ui.log.length - 1] : "", lines: ui.log.slice(-3), say: sayNow() };
      try { var ivn = MX.InterviewUI && MX.InterviewUI.NOW && MX.InterviewUI.NOW.cur; if (ivn) st.iv = { w: ivn.who, t: ivn.text }; } catch (e4) { }   /* number 15: the interview on the TV: its words on the phones, with Skip */
      if (G && MX.RCard) { st.yr = G.year; st.fm = formMap(); }   /* (a small race on: the cards of its riders: formMap is read again in the race pass) */   /* number 19: the year and each rider's form, for the card a phone opens from a name */
      if (ui.ph === "signup" && ui.su) {
        var pk = ui.picks[k] || {};
        st.step = "su:" + (pk.askN || 0);
        st.su = { year: ui.su.year, series: ui.su.series, makes: ui.su.makes, taken: takenList(k), mine: { num: pk.num, bike: pk.bike, ready: !!pk.ready, err: pk.err || "" },
          riders: ui.picks.map(function (p, j) { return { n: p.name, num: p.ready ? p.num : null, bike: p.bike, ready: !!p.ready, cpu: !H.isPhone(SEATS[j].color), hex: hex(j) }; }) };
        st.me = { name: pk.name || H.name(c), plate: pk.ready ? pk.num : null, bike: pk.bike, mk: A.mk(pk.bike), hex: hex(k) };
        return st;
      }
      if (!G) return st;
      var id = G.humans[k], R = id ? G.riders[id] : null; if (!R) return st;
      st.me = { name: R.name, plate: R.plate, bike: R.bike, mk: A.mk(R.bike), red: R.id === redId(), hex: hex(k) };
      var L = S.standings(G), my = L.filter(function (r) { return r.id === id; })[0];
      var shR = !ho && !G.round && G.results.length && (ui.rc || ui.pinfo && /^(results|podium|fantasy)$/.test(ui.pinfo.kind)) ? G.results[G.results.length - 1].ri : G.ri, shC = G.cal[shR] || cal();   /* (a finished round's last race, its interviews, results, podium and points: the phones said round 2 of 17 and the next city under Anaheim's Main Event, while the TV said round 1) */
      st.season = { year: G.year, name: SHORTS[G.series] + (G.tier ? " " + G.cls : ""), ri: Math.min(shR + 1, G.cal.length), nr: G.cal.length, city: (shC.city || shC.venue), place: my ? my.place : 0, pts: my ? my.pts : 0, of: L.length, leader: L.length && L[0].pts > 0 ? L[0].name : "", over: G.over, one: G.one ? 1 : 0, pic: (!G.over && !G.one && MX.TrackPick && MX.TrackPick.info(G.sid, G.ri) || {}).small || "" };   /* (the next round's little photograph for the phone) */
      var rc = ho ? null : ui.rc;
      if (rc && (ui.ph === "race" || ui.ph === "gate")) raceSt(st, c, k, rc, id, R);
      if (ui.pinfo) st.panel = ui.pinfo;
      if (typeof SHW !== "undefined" && SHW && SHW.on) st.show = { k: SHW.kind, cap: SHW.cap, i: SHW.i, n: SHW.n, f: (MX.ShowUI && MX.ShowUI.now && (MX.ShowUI.now() || {}).name) || "" };   /* number 14: a show is on the TV: one line and a Skip button */
      try { rivSt(st, id); } catch (e) { stats.errors.push("rivSt: " + (e && e.message || e)); }   /* brief 95 B: this rider's rivals */
      try { fanSt(st, c, k); } catch (e) { stats.errors.push("fanSt: " + (e && e.message || e)); }   /* fix49: the qualifying list, this phone's own picks and points */
      if (G.carry && !G.results.length && !G.over) { var cw = S.carryWords(G, id), cp = G.carry.people && G.carry.people[id]; st.carry = { plate: [cw.plate].concat(cw.swap).filter(Boolean).join(" "), me: cp ? S.careerLine(cp) : "" }; }   /* brief 107: the first round of a season handed on: the plate and this rider's career */
      return st;
    }
    function safeSt(c, ask) { try { return phoneSt(c, ask); } catch (e) { stats.errors.push("phoneSt: " + (e && e.message || e)); return null; } }
    stats.phoneSt = function (c) { return safeSt(c, null); };   /* test hook: the snapshot a phone gets (the Party round-trip test compares it with what the phone received) */
    function pushNow() { if (rv.poke) rv.poke(); clearTimeout(pushT); pushT = 0; stats.pushes++; H.pushAll(function (c) { return safeSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 450); }
    H.onReconnect(function () { stats.reconnects++; pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; auto[c] = false; seatName(ixOf(c)); renderTower(null); fanSeat(c, true); if (G) save(); H.push(c, safeSt(c, null)); });
    H.onLeave(function (c) { stats.leaves++; auto[c] = false; renderTower(null); renderSignup(); fanSeat(c, false); pushNow(); });
    H.onView(function (c, d) {
      stats.views++; if (!d || typeof d !== "object") return;
      if (d.nx != null) { var pb = ui.ph === "over" && $("mxpPanel") && !$("mxpPanel").hidden ? $("mxpPanel").querySelector('[data-pb="' + String(d.nx).replace(/[^a-z]/g, "") + '"]') : null; if (pb) { stats.nxPress = (stats.nxPress || 0) + 1; pb.click(); } return; }   /* brief 107: any phone can press Next season (or The Victory) */
      if (d.fan) { fanView(c, d.fan); return; }   /* fix49: fantasy picks */
      if (beatView(c, d)) return;   /* mxbeat: a stamped flip, the Auto of a beat race */
      if (d.iv === "skip") { try { var nw = MX.InterviewUI && MX.InterviewUI.NOW; if (nw && nw.skip) nw.skip(); } catch (e5) { } return; }   /* number 15: Skip on a phone */
      if (d.rg && typeof d.rg === "object") { var rs0 = sOfK(ixOf(c)); if (ui.rc && rs0 >= 0 && MX.Rough && MX.Rough.ask) { var ra0 = MX.Rough.ask(ui.rc, rs0, rv.clock()); if (ra0 && ra0.id === (d.rg.id | 0)) MX.Rough.pick(ui.rc, ra0.id, d.rg.l | 0); } rgSig = "x"; H.push(c, safeSt(c, null)); return; }   /* number 10: "Ride clean / Lean on him / Take him out": the model takes it at its next beat */
      if (d.fly === "skip") { flySkip(H.name(c)); return; }   /* brief 118: "Skip the flight" on any phone */
      if (d.show === "skip") { if (MX.ShowUI) MX.ShowUI.skip(); return; }   /* number 14: "Skip" on any phone ends the show */
      if (d.cam === "replay") { stats.rpAsks = (stats.rpAsks || 0) + 1; rpNow(H.name(c)); H.push(c, safeSt(c, null)); return; }   /* brief 72: a phone's Replay button (the camera message: no new protocol) */
      if (d.cam != null) { stats.camSets = (stats.camSets || 0) + 1; if (camSetBy(c, String(d.cam))) H.push(c, safeSt(c, null)); return; }   /* fix46b: "TV camera" on a phone */
      if (d.auto != null) { auto[c] = !!d.auto; if (auto[c]) { H.interrupt(c); H.toast(H.name(c) + " turned on Auto"); } renderTower(null); H.push(c, safeSt(c, null)); }
    });
    var rgSig = "";
    function roughPush() {   /* number 10: a new offer (or an old one gone) goes to the phone within a quarter of a second */
      if (!H.live() || ui.ph !== "race" || !ui.rc || ui.rc.over || !ui.rc.tm || !ui.rc.tm.ro || !ui.rc.tm.ro.of || !MX.Rough) return;
      var t = rv.clock(), sig = ""; ui.rc.r.forEach(function (p, s) { if (p.human) { var a = MX.Rough.ask(ui.rc, s, t); if (a) sig += s + ":" + a.id + ","; } });
      if (sig !== rgSig) { rgSig = sig; pushNow(); }
    }
    twTimer = setInterval(function () { try { roughPush(); } catch (e) { }  if (ui.rc && (ui.ph === "race" || ui.ph === "gate") && !document.hidden && ui.rc.tm) { try { renderTower(null); } catch (e) { } try { placePush(); } catch (e) { } try { clockChip(); } catch (e) { } } }, 250);
    function clockChip() { var rc = ui.rc; if (!beatOn() || ui.ph !== "race" || rc.phase === "gate") return; if ($("mxpLapC").getAttribute("data-h") !== (rc.over && !ui.flagged ? "Checkered flag" : MX.Beat.clockHead(rc, rv.clock()))) chips(); }   /* (the chip was only redrawn at the end of a hand: the first hand after the drop is several seconds long, so the TV said 3:00 while the phones said 2:55) */
    /* ONE TRUTH (brief 70): a person's place on the track changed: the phones hear it within about a second (the 5 s push alone left a phone's place up to 5 s behind the TV tower) */
    var placeSig = "", placeAt = 0;
    function placePush() {
      if (!H.live() || ui.ph !== "race" || !ui.rc || ui.rc.over || ui.rc.tm.v !== 4) return;
      var rows = liveRows(); if (!rows) return;
      var sig = rows.filter(function (r) { return riderOfS(r.s).kind === "human"; }).map(function (r) { return r.s + ":" + r.place; }).join(",") + "|" + (rows[0] ? rows[0].lap : 0);   /* (and the leader's lap: the phone's lap box) */
      if (sig === placeSig) return;
      var now = Date.now(); if (now - placeAt < 900) return;
      placeSig = sig; placeAt = now; pushSoon();
    }
    pushTick = setInterval(function () { if (H.live() && ui.rc && ui.ph === "race" && !ui.rc.over && ui.rc.tm && !pushT) pushNow(); }, 5000);
    var camIv = setInterval(function () { try { fullSync(); } catch (e) { } try { camBtn(); } catch (e) { } try { rpSync(); } catch (e) { } }, 400);   /* (brief 72: the replay setting and its gate follow the 3D view) */   /* fix46b: the Camera button follows the phase and the 3D view */
    $("mxpCam").onclick = function () { camCycle(); };
    $("mxpCtlSkip").onclick = function () { ctlShow(false); $("mxpSkip").onclick(); };
    $("mxpCtlCam").onclick = function () { camCycle(); ctlShow(true); };
    $("mxpCtlRp").onclick = function () { ctlShow(false); rpNow(""); };
    $("mxpCtlTimes").onclick = function () { try { localStorage.setItem(FKEY, "1"); } catch (e) { } fullSync(); H.toast("The times are on the TV. \"Race on the whole screen\" brings the big picture back."); };
    $("mxpBig").onclick = function () { try { localStorage.removeItem(FKEY); } catch (e) { } fullSync(); };
    function onPoint() { if (fullOn() && !ctlOn()) ctlShow(true); }
    document.addEventListener("pointerdown", onPoint, true);
    H.onEnd(function () { try { if (MX.ShowUI) MX.ShowUI.skip(); } catch (e) { } try { var ivE = MX.InterviewUI && MX.InterviewUI.NOW; if (ivE && ivE.skip) ivE.skip(); } catch (e) { }   /* (the room closed mid show or interview: the overlay and its key trap must not outlive the game) */
      clearInterval(camIv); clearInterval(twTimer); clearInterval(pushTick); clearTimeout(pushT); clearInterval(panelT); window.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey, true); document.removeEventListener("pointerdown", onPoint, true); clearTimeout(ctlT); document.body.classList.remove("mx-full", "mx-ctl"); closeSkipSheet(); rv.destroy(); if (booth) try { booth.destroy(); } catch (e) { } });

    /* ---------- the Victory: the season's top 16 (places 1..N, never shared: season.js standings break every tie) ---------- */
    H.standings(function () {
      if (!G) return [];
      var all = S.standings(G), low = all.slice(16).filter(function (r) { return kOfId(r.id) >= 0; }).slice(0, 6), top = all.slice(0, 16 - low.length).concat(low);   /* (the audit: a person at home who ran 20th or lower was not on the Victory at all) */
      var sn = top.length > 10 && A.shortNames ? A.shortNames(top.map(function (r) { return String(G.riders[r.id].name || ""); })) : null;   /* (2026-12-29: sixteen rows in two columns on the TV's Victory cut "#2 J. McGr...", "#5 M. LaRo...": a pro's surname alone, one who shares it keeps more) */
      return top.map(function (r, i) { var R = G.riders[r.id], k = kOfId(r.id); return { name: "#" + R.plate + " " + (k < 0 && sn && sn[i] ? sn[i] : k < 0 && R.name.length > 9 && A.initialName ? A.initialName(R.name) : R.name), color: k >= 0 ? hex(k) : A.mk(R.bike)[0], v: plural(r.pts, "pt"), s: [1000 - r.place], win: r.place === 1, k: r.place }; });
    });
    /* the record book (brief 107): the host records a game only when it ends (H.over), and its own rows carry the plate ("#77 Ann"), which it takes for computers.
       A season that goes on to the next one never ends there, so each finished season is entered here: the people (a person who is only away too) cpu:false, the table's computers and the pros cpu:true with the
       season's skill, names without the plate, and the minutes this season was played. */
    /* number 40: the names of the people at home out of the big bank (mxwar/namebank.js) */
    function bankNames() { try { if (MX.NameBank && G) MX.NameBank.ensure(G.humans.map(function (id) { var n = G.riders[id].name; return (MX.Booth && MX.Booth.say.prof ? MX.Booth.say.prof(n) : null) || n; })); } catch (e) { } }
    /* number 36: the one race's name and its winner */
    function oneNm() { var c = G.cal[Math.max(0, Math.min(G.cal.length - 1, G.ri - (G.over ? 1 : 0)))]; return MX.OneRace ? MX.OneRace.name({ series: G.series, rounds: G.cal }, c) : c.city || c.venue || ""; }
    function oneWin() { return G.results.length ? G.results[G.results.length - 1].winner : S.standings(G)[0].id; }
    function recordPartySeason() {
      try {
        if (!window.Records || !G || !G.over) return;
        var L = S.standings(G), take = [], o = G.o || {}, war = o.war || {}, sk = o.skill === "easy" || o.skill === "hard" ? o.skill : "normal";
        L.forEach(function (r) { if (r.human) take.push(r); });
        L.forEach(function (r) { if (!r.human && take.length < 16) take.push(r); });
        take.sort(function (a, b) { return a.place - b.place; });
        var bits = [(G.one ? oneNm() + " " : "") + G.year + " " + SHORTS[G.series] + (G.tier ? " " + G.cls : ""), o.length === "half" ? "Half length" : "Real length"];
        if (war.version && war.version !== "three") bits.push("Classic War");
        var fch = fanFirst(); if (fch) bits.push("Fantasy: " + fch.name);   /* fix49, as the solo page writes it */
        var ok = window.Records.add({ game: ID, ver: String(war.version || "three"), vname: bits.join(" \u00b7 "), mode: "party", gid: "mxwar-party-" + (G.jr && G.jr.id ? G.jr.id : G.sid + "-" + G.rs), mins: H.playMs ? Math.round(Math.max(0, H.playMs() - ms0) / 60000) : undefined,
          players: take.map(function (r) { var cpu = !isPerson(r.id); return { name: G.riders[r.id].name, cpu: cpu, skill: cpu ? sk : null, place: Math.min(99, r.place), score: r.pts, text: plural(r.pts, "pt") + (r.human ? fanText(r.id) : "") }; }) });
        stats.records = (stats.records || 0) + (ok ? 1 : 0);
      } catch (e) { stats.errors.push("record: " + (e && e.message || e)); }
    }
    function save(now) { if (!G) return; try { if (MX.Journal) MX.Journal.keep(homeG()); } catch (e) { }   /* mxann4: the career book (the people's seasons on this TV), as the phone page keeps it */
      stats.saves++; H.turnDone(now === true); }   /* (the host writes: at most every 1.5 s, one text of the season) brief 107: a season that is over and not yet continued stays saved (the champion's panel comes back with the same buttons) */
    /* ================= BOTH CLASSES EVERY RACE DAY: the small class's race, the swap, the saves (brief DAY) =================
       The engine (mxwar/raceday.js, MX.Day) owns the companion seasons: it says which small race is due before the person's next race (due), prepares and simulates (prep, skip), and hands the page the companion G (open) and
       takes it back (close). The page swaps its one variable G to the companion for the length of that race, its results and its podium, and back; nothing of the person's season is touched meanwhile. Every failure
       leaves the premier class alone: the day just goes on without the small class. */
    function dayPack() { try { var Dy = DAY.D; return Dy && DAY.att && !DAY.off ? Dy.pack() : undefined; } catch (e) { stats.errors.push("day pack: " + (e && e.message || e)); return undefined; } }
    function dayOn() { return !!(DAY.D && DAY.att && !DAY.off && MX.Day); }
    function dayDue() {
      if (!dayOn() || DAY.on || !G || G.over || G.race) return null;
      try { return DAY.D.due() || null; } catch (e) { stats.errors.push("day due: " + (e && e.message || e)); return null; }
    }
    function smCls() { try { return MX.Day.nick(G).cls || G.cls || ""; } catch (e) { return G.cls || ""; } }   /* the small race's class in the same words as the season panel and the phones: "125 West" */
    function dayBig() { try { return MX.Day.nick(homeG()).many || "main class"; } catch (e) { return "main class"; } }
    function dayLine(d) { return (dayW() === "today" ? "Today" : "Tonight") + ": the " + d.cls + " " + d.label + ", then the " + dayBig() + "."; }
    function firstDay() { try { return MX.Show && MX.Show.firstOfDay ? !!MX.Show.firstOfDay(G) : (G.round ? (G.round.cur | 0) === 0 : true); } catch (e) { return G.round ? (G.round.cur | 0) === 0 : true; } }   /* the flight and the pre-game belong to the first race of the day (show.js firstOfDay: the small class's, or the big class's when the small one was skipped quietly) */
    /* the companions of this home season (a new season, a continued one, the next year): none when the engine is not there or anything fails */
    async function dayAttach(saved) {
      DAY.att = false;
      if (!MX.Day || !MX.Day.create || !G) { DAY.D = null; return false; }
      try {
        if (!DAY.D) DAY.D = MX.Day.create(IDX, loadSeason);
        var ok = await DAY.D.attach(G, saved || null);
        DAY.att = !!ok && !!H.live(); DAY.off = false;
        if (DAY.att) try { DAY.D.sync(); } catch (e) { }
        return DAY.att;
      } catch (e) { stats.errors.push("day attach: " + (e && e.message || e)); DAY.att = false; return false; }
    }
    /* the swap: G is the companion (or the person's season again); the caches of the race on the screen start over, and nothing of the small race's round or season end reaches the big class's branches */
    function useG(Gx) {
      G = Gx; redK = ""; cutK = ""; fmK = ""; fmV = null; luCols = null; TWK.key = ""; snMemo = { rc: null, a: null }; youK = {}; factsK = {}; factK = 0;
      ui.pendRound = null; ui.pendSeason = null; ui.lastDone = null; ui.noIv = false; ui.log = []; ui.order = []; ui.pinfo = null;
    }
    function dayBack() {
      var Dy = DAY.D; try { if (Dy && DAY.on) Dy.close(); } catch (e) { stats.errors.push("day close: " + (e && e.message || e)); }
      var h = DAY.home; DAY.on = false; DAY.home = null; DAY.d = null;
      if (h) useG(h);
      ui.rc = null; ui.ph = "panel"; ui.pendRound = null; ui.pendSeason = null; ui.lastDone = null; ui.pinfo = null; where = { k: "" };
    }
    /* what the second line of a small race's last panel says: the next small race of the day, or the big class */
    function dayNowWord(d) { try { var pr = DAY.D.program() || [], i = -1, j; for (j = 0; j < pr.length; j++) if (pr[j].small && !pr[j].done && pr[j].label === d.label && pr[j].cls === d.cls) { i = j; break; } for (j = i + 1; i >= 0 && j < pr.length; j++) if (pr[j].small && !pr[j].done) return pr[j].cls + " " + pr[j].label; } catch (e) { } return dayBig(); }
    async function daySmall(d, sim, resume) {
      var Dy = DAY.D, big = dayBig();
      if (sim) {   /* "Go to the 250s": the small race is decided at once, quietly */
        try { await Dy.skip(d); } catch (e) { stats.errors.push("day skip: " + (e && e.message || e)); DAY.off = true; }
        if (!H.live()) return;
        try { var Lw = d.G.last; if (Lw && Lw.order && d.G.riders[Lw.order[0]]) H.toast(d.cls + " " + d.label + ": " + d.G.riders[Lw.order[0]].name + " wins."); } catch (e) { }
        save(); return;
      }
      status("The " + d.nick + " roll up to the gate"); try { await Dy.prep(d); } catch (e) { stats.errors.push("day prep: " + (e && e.message || e)); }
      if (!H.live()) return;
      DAY.home = G; DAY.on = true; DAY.d = d; stats.dayRaces = (stats.dayRaces || 0) + 1;
      var fail = null;
      try {
        useG(Dy.open(d)); where = { k: "" };
        var fresh = !G.race;
        if (fresh) { var ev0 = S.startRace(G); annFeed(ev0); FLY.arm = G.race && G.round && !G.round.done && firstDay() ? G.race : null; }
        ui.preShowDue = !!(fresh && G.race); save();
        var done = await raceShow(); if (!H.live()) return;
        if (done) {
          if (!ui.noShow && MX.Show && MX.Show.last && MX.Show.last() && MX.Show.last().key === done.key) { var pw = ""; try { pw = await tvShow("post"); } catch (e) { stats.errors.push("post show: " + (e && e.message || e)); } if (!H.live()) return; if (pw === "skip") ui.noIv = true; }
          if (typeof rv !== "undefined" && rv && rv.interview && !ui.showOwnsInterviews && !ui.noIv) { try { await rv.interview(G, function () { try { pushSoon(); } catch (e7) { } }); } catch (e) { } if (!H.live()) return; }
          ui.noIv = false;
          var nowW = dayNowWord(d);
          await resultsPanel(done, false, { now: nowW }); if (!H.live()) return;
          if (ui.pendRound) { await podiumPanel({ now: nowW }); if (!H.live()) return; }
        }
      } catch (e) { fail = e; stats.errors.push("small race: " + (e && e.message || e)); }
      if (!H.live()) return;
      dayBack();
      if (fail) { DAY.off = true; H.toast("The " + d.nick + " race could not be shown. On with the " + big + "."); }
      pushNow(); save();
    }
    async function dayRun(sim) {   /* every small race that comes before the person's next race, in the engine's order */
      var d, guard = 0;
      while (H.live() && guard++ < 6 && (d = dayDue())) { await daySmall(d, sim, false); if (DAY.off) break; }
    }
    async function dayResume() {   /* a continued evening that was left in the middle of a small race */
      var Dy = DAY.D; if (!dayOn() || !Dy.now) return;
      var nw = Dy.now; Dy.now = null; var d = dayDue();   /* (due() says nothing while a small race is open) */
      if (d && nw.k === d.k && (nw.f | 0) === (d.f | 0)) await daySmall(d, false, true); else { try { Dy.close(); } catch (e) { } }
    }
    stats.day = function () { var Dy = DAY.D; return { att: DAY.att, on: DAY.on, off: DAY.off, now: Dy && Dy.now || null, comps: Dy && Dy.comps ? Dy.comps.map(function (c) { return c.k + ":" + c.G.sid + ":" + c.G.ri + "/" + c.G.results.length; }) : [], due: (function () { var d = dayDue(); return d ? d.cls + " " + d.label : null; })(), sid: G && G.sid, home: homeG() && homeG().sid, packLen: (function () { var s = dayPack(); return s ? JSON.stringify(s).length : 0; })(), errs: stats.errors.slice(-4) }; };   /* test hook */
    /* the TV goes to sleep, or the page is left: written now, up to this moment of the race (else the last save is up to 12 s old) */
    function onHide(ev) { if (H.live() && !H.isOver() && (document.hidden || ev.type === "pagehide")) save(true); }
    document.addEventListener("visibilitychange", onHide); window.addEventListener("pagehide", onHide);
    H.onEnd(function () { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onHide); });
    /* the rider of seat k has his player's name: a new person took a computer's rider (on Continue, or with a seat code during the season) */
    function seatName(k) {
      var c = SEATS[k] && SEATS[k].color, id = G && G.humans[k]; if (!id || !H.isPhone(c)) return;
      var now = String(H.name(c)).trim().toLowerCase(), was = String(G.riders[id].name).toLowerCase(); if (!now || now === was || (was.indexOf(now + " ") === 0 && /^\d+$/.test(was.slice(now.length + 1)))) return;   /* ("Ann 2": the second Ann of the table) */
      S.rename(G, id, H.name(c)); snMemo = { rc: null, a: null }; TWK.key = "";
    }

    /* ---------- layout: the tower's rows and columns, the corner window, the gate ---------- */
    function layoutTower() {
      var tw = $("mxpTower"), rc = ui.rc; if (!tw) return;
      var rowsN = tw.children.length || 1, rem = remPx(), cols = rowsN > 22 ? 2 : 1;
      $("mxp").style.setProperty("--tw", cols === 2 ? "41rem" : "25rem"); tw.classList.toggle("is-cols2", cols === 2);
      $("mxp").classList.toggle("is-many", rowsN > 15);
      var per = Math.ceil(rowsN / cols), room = tw.clientHeight - rem * .8 - (per - 1) * rem * .15;
      var rh = clamp(Math.floor(room / per), Math.round(rem * 1.2), Math.round(rem * 2.1));
      tw.style.setProperty("--cols", String(cols)); tw.style.setProperty("--rows", String(per)); tw.style.setProperty("--rh", rh + "px");
      fitTower(tw);
      if (rc) rv.size();
    }
    /* mxfix1: the whole name where it fits, the short name (the one rule) where the whole one would be cut (the CEO's 40-rider gate: 9 whole names cut in two columns) */
    function fitTower(tw) {
      TWK.short = {}; TWK.cells = {};
      var lis = [].slice.call(tw.children);
      lis.forEach(function (li) { li.classList.remove("is-short"); });
      lis.forEach(function (li) { var f = li.querySelector(".mxp-tf"); if (f && f.getClientRects().length && f.getBoundingClientRect().width > f.parentNode.clientWidth + 0.5) TWK.short[li.getAttribute("data-s")] = 1; });
      lis.forEach(function (li) { if (TWK.short[li.getAttribute("data-s")]) li.classList.add("is-short"); });
    }
    function layoutPip() {
      var rem = remPx(), pip = $("mxpPip"), w = Math.round(rem * 15), h = Math.round(rem * 9.4);
      pip.style.setProperty("--pip-w", w + "px"); pip.style.setProperty("--pip-h", h + "px");
      rv.setHole(0, 0);   /* fix19: no corner window: the course keeps the whole lane */
    }
    function placeGate() {
      var r = rv.gateRect(), gt = $("mxpGate"), du = $("mxpDust"); if (!r) { gt.style.display = "none"; return; }
      gt.style.left = Math.round(r.x - r.w / 2) + "px"; gt.style.top = Math.round(r.y) + "px"; gt.style.height = Math.round(r.h) + "px"; gt.style.width = Math.round(r.w) + "px";
      du.style.left = Math.round(r.x - r.h * .2) + "px"; du.style.top = Math.round(r.y - r.h * .2) + "px"; du.style.height = Math.round(r.h * 1.4) + "px"; du.style.width = Math.round(r.h * 3) + "px";
    }
    function onResize() { layoutPip(); layoutTower(); if (ui.rc && ui.rc.phase === "gate") placeGate(); if (!$("mxpPanel").hidden) { fitPanel(); fitNames(); } }
    window.addEventListener("resize", onResize);

    /* ---------- the chips, the tower, the corner window ---------- */
    function chips() {
      var rc = ui.rc; if (!rc) { ["mxpLapC", "mxpHsC", "mxpYelC", "mxpFieldC"].forEach(function (x) { $(x).innerHTML = ""; }); return; }
      if (beatChips()) return;   /* mxbeat: the race clock head */
      var lp = Math.min(Math.max(ui.lap, 1), rc.o.len), last = rc.phase !== "gate" && !rc.over && lp === rc.o.len && rc.o.len > 1;
      var dcl = DAY.on ? esc(smCls()) + " · " : "";   /* (the small race says its class, as on the solo page: "125 West · Lap 1 of 8") */
      $("mxpLapC").innerHTML = dcl + (rc.phase === "gate" ? "On the gate · " + plural(rc.o.len, "lap") : rc.over ? A.flag() + "Checkered flag" : (last ? A.wflag() : "") + "Lap " + lp + " of " + rc.o.len + (last ? " · last lap" : ""));
      $("mxpLapC").classList.toggle("is-white", last);
      $("mxpHsC").innerHTML = ui.hs != null ? "Holeshot: " + esc(nm(ui.hs)) : "";
      var yon = !rc.over && rc.phase !== "gate" && (!!(rc.yellow && rc.yellow.lap >= Math.min(rc.battle + 1, rc.o.len)) || (rv.ok && rv.ready() >= 0 && rv.yellowOn()));   /* the engine's yellow (G.yellow: the lap after the crash) or the track's */
      $("mxpYelC").innerHTML = yon ? A.yflag() + "Yellow flag" : ""; $("mxpYelC").classList.toggle("is-yellow", !!yon);
      $("mxpFieldC").textContent = fieldWords();
    }
    function fieldWords() {
      var rc = ui.rc; if (!rc || !G.round) return rc ? plural(rc.n, "rider") : "";
      var RG = G.round, r = RG.races.filter(function (x) { return x.key === ui.rkey; })[0], st = r && r.st >= 0 ? RG.st[r.st] : null, t = rc.n + " riders";
      if (st) { if (st.toMain) t += " · top " + st.toMain + " to the " + (RG.F.finals.kind === "moto" ? "motos" : RG.F.finals.label); else if (st.toNext && st.toNext !== "rest") t += " · top " + st.toNext + " move on"; }
      else if (r && r.st < 0) { var tb = RG.F.table || []; t += " · points to the top " + tb.filter(function (x) { return x > 0; }).length; }
      return t;
    }
    /* mxtime: the TIMING TOWER, every rider in the order of the race clock with the gap in seconds, the last lap and the card turned this lap. The rows are
       made once per race, patched four times a second, and the DOM order is the running order. Without a model (never now) the old cards tower. */
    var TWK = { key: "", els: {}, ord: "", cells: {} }, youK = {}, factsK = {}, factK = 0, twMark = null, twTimer, pushTick;
    function modelOn() { return !!(rv.ok && rv.modelOn() && ui.rc && ui.rc.tm && MX.Time); }
    function nameOfSeat(s) { var R = riderOfS(s); return "#" + R.plate + " " + R.name; }
    var snMemo = { rc: null, a: null };
    function shortsOf(rc) { if (!snMemo || snMemo.rc !== rc || !snMemo.a) { var a = []; for (var s = 0; s < rc.n; s++) a.push(String(riderOfS(s).name || "")); snMemo = { rc: rc, a: A.shortNames ? A.shortNames(a) : a }; } return snMemo.a; }   /* mxfix1: this race's short names, once */
    function modelRate(rc) { return Math.max(0.05, (rc.tm.p0 || rc.tm.p || 55) / Math.max(0.5, lapMs() / 1000)); }   /* (p0: the researched lap, before the race's pace: the race clock runs at one second a second) */
    var rowsMemo = { t: -1, k: -1, rows: null };
    function liveRows() {   /* one computation per clock instant: a push to every phone reads it once */
      if (!modelOn() || ui.noShow && ui.rc.over) return null;   /* (skipped to the finish: the picture's clock stays where the skip came, so its rows are that moment's order; the model's finish (ui.order) is the truth: a phone said "12th of 20" while the TV called its rider 6th) */
      var t = rv.clock(), k = ui.rc.tm.k;
      if (rowsMemo.rows && rowsMemo.t === t && rowsMemo.k === k) return rowsMemo.rows;
      var rws = rv.rows(), rm = rmap(); if (rws && rm && rws.length !== rm.length) rws = null;   /* the picture still holds the race before (a Main of 22, then a heat of 20): its rows are not this race's */
      rowsMemo = { t: t, k: k, rows: rws }; return rowsMemo.rows;
    }
    /* THE CUT LINE (brief-47 F1): the advance line of a heat / semi / LCQ / qualifier in the live order (season.js cuts(G), the stage's own numbers), as the solo page */
    var cutK = "", cutV = null;
    function cutNow() {
      if (!G || !ui.rc || !G.round || !S.cuts) return null;
      var k = G.ri + "|" + G.round.cur + "|" + G.results.length + "|" + (ui.rc.n | 0);
      if (cutK !== k) { cutK = k; try { cutV = S.cuts(G); } catch (e) { cutV = null; } }
      return cutV;
    }
    function cutMap() { var c = cutNow(), m = {}; if (c && c.lines) c.lines.forEach(function (l) { m[l.at] = l; }); return m; }
    function renderTower(mark) {
      var rc = ui.rc, tw = $("mxpTower"); if (!rc || !tw) return;
      if (mark) twMark = { win: mark.win, fight: mark.fight, until: Date.now() + 1800 };
      var rows = liveRows(); if (!rows) { legacyTower(mark); return; }
      var n = rows.length, key = G.ri + "|" + ui.rkey + "|" + n, T = MX.Time, i, r, e, c;
      if (TWK.key !== key) {
        TWK.key = key; TWK.els = {}; TWK.cells = {}; TWK.ord = ""; TWK.short = {}; var sn = shortsOf(rc);
        tw.innerHTML = rows.slice().sort(function (a, b) { return a.s - b.s; }).map(function (x) { var R = riderOfS(x.s), k = kOfId(R.id);
          return '<li data-s="' + x.s + '"' + (k >= 0 ? ' style="--seat:' + hex(k) + '"' : "") + '><span class="mxp-tp"></span>' + plateHTML(R) + '<span class="mxp-tn"><span class="mxp-tf">' + nameHTML(R) + '</span><span class="mxp-ts">' + esc(sn[x.s] || R.name) + (isCpuRider(R) ? cpuIco() : "") + '</span></span><span class="mxp-tl"></span><span class="mxp-tg"></span></li>'; }).join("");
        Array.prototype.forEach.call(tw.children, function (li) { TWK.els[+li.getAttribute("data-s")] = { li: li, p: li.querySelector(".mxp-tp"), l: li.querySelector(".mxp-tl"), g: li.querySelector(".mxp-tg") }; });
        layoutTower();
      }
      var mk = twMark && twMark.until > Date.now() ? twMark : null, sig = rows.map(function (x) { return x.s; }).join(","), pre = rc.phase === "gate" || rc.tm.k === 0, cm = cutMap(), rvR = rivRace(); rivChip(rows, rvR);
      { var ctv = cutNow(), cel = $("mxpCut"), crt = ctv && ctv.rule ? ctv.rule : ""; if (cel) { if (cel.textContent !== crt) cel.textContent = crt; cel.hidden = !crt; } }   /* the advance rule in one line above the tower */
      if (sig !== TWK.ord) { TWK.ord = sig; for (i = 0; i < n; i++) tw.appendChild(TWK.els[rows[i].s].li); }
      for (i = 0; i < n; i++) {
        r = rows[i]; e = TWK.els[r.s]; c = T.towerCells(r); if (pre) { c.gap = ""; c.last = ""; } else if (r.lastK === 1 && c.last) c.last = "L1 " + c.last;   /* (lap 1 starts at the gate: it never counts as a best lap, so it is marked, not read as faster than the fastest lap) */
        var R = riderOfS(r.s), k = kOfId(R.id), card = ui.lastCards[r.s], out = c.tag === "out" || c.tag === "pits";
        var cls = (k >= 0 ? " is-me" : "") + (k >= 0 && ui.need.indexOf(r.s) >= 0 && !ui.intents[r.s] && !machine(k) ? " is-need" : "") + (out ? " is-out" : "") + (r.status === "down" ? " is-down" : "") + (c.tag === "fight" ? " is-fight" : "") + (r.fl && r.lastK === r.bestK ? " is-fl" : "") + (mk && mk.win === r.s ? " is-win" : "") + (mk && mk.fight && mk.fight.indexOf(r.s) >= 0 ? " is-fight" : "") + (TWK.short && TWK.short[r.s] ? " is-short" : "") + (rvR && rvR.mark[r.s] ? " is-rival" : "");
        var cl = cm[i + 1]; if (cl) cls += " is-cut" + (cl.to === "next" ? " is-cut2" : "");
        var v = r.place + "|" + c.gap + "|" + c.last + "|" + cls + "|" + (card == null ? "" : card) + "|" + (out ? 1 : 0) + "|" + (cl ? cl.text : "");
        if (TWK.cells[r.s] === v) continue;
        TWK.cells[r.s] = v; e.p.textContent = r.place; e.g.textContent = c.gap; e.l.textContent = c.last; e.li.className = cls.trim(); if (cl) e.li.setAttribute("data-cut", cl.text); else e.li.removeAttribute("data-cut");
        e.li.setAttribute("aria-label", ord(r.place) + ": " + R.name + ", " + (c.gap || "on the gate") + (c.last ? ", previous lap " + c.last : ""));
      }
    }
    /* the old tower (a race without a model): the order of the cards */
    function legacyTower(mark) {
      var rc = ui.rc, tw = $("mxpTower"); if (!rc || !tw) return;
      var order = ui.order.length ? ui.order : rc.r.map(function (p, s) { return s; }), counts = disp ? disp.cnt : rc.r.map(function (p) { return p.pk.length; }), lead = counts[order[0]] || 0;
      TWK.key = "";
      tw.innerHTML = order.map(function (s, i) {
        var R = riderOfS(s), k = kOfId(R.id), out = rc.r[s].out, c = ui.lastCards[s];
        var cls = (k >= 0 ? " is-me" : "") + (k >= 0 && ui.need.indexOf(s) >= 0 && !ui.intents[s] && !machine(k) ? " is-need" : "") + (out ? " is-out" : "") + (mark && mark.win === s ? " is-win" : "") + (mark && mark.fight && mark.fight.indexOf(s) >= 0 ? " is-fight" : "");
        return '<li class="' + cls.trim() + '"' + (k >= 0 ? ' style="--seat:' + hex(k) + '"' : "") + '><span class="mxp-tp">' + (i + 1) + "</span>" + plateHTML(R) + '<span class="mxp-tn">' + nameHTML(R) + "</span>" +
          '<span class="mxp-tl">' + (out ? (rc.r[s].dnf && rc.r[s].dnf.why === "crash" ? "DNF" : "out") : "") + '</span><span class="mxp-tg"></span></li>';   /* fix19: no cards held, no gap in cards */
      }).join("");
      layoutTower();
    }
    /* mxtime: what each phone's rider's cards were worth, read right after the battle (the data is gone by the time he ends the lap) */
    function captureFacts() {
      var rc = ui.rc; if (!rc || !rc.tm || !MX.Time || rc.tm.k <= factK) return;
      factK = rc.tm.k;
      rc.r.forEach(function (p, s) { if (kOfS(s) < 0) return; var f = MX.Time.facts(rc, s); if (f) (factsK[s] = factsK[s] || {})[f.k] = f; });
    }
    /* a person's rider ends a lap: the readout (the phone shows it, the TV logs one line) */
    function youLap(s, k) {
      var rc = ui.rc, kk = kOfS(s); if (!rc || !rc.tm || !MX.Time || kk < 0) return;
      var y; try { y = MX.Time.you(rc, s, k, factsK[s] && factsK[s][k] || null, nameOfSeat); } catch (x) { return; }
      youK[s] = y; logLine(nm(s) + ": " + y.line); pushSoon();
    }
    /* the events of the race clock, in order: a lap ended, a bike goes down, gets up, the yellow flag, a pass, a lapped rider, the fastest lap */
    function onTrackEvent(e) {
      var rc = ui.rc; if (!rc || !G || !rc.tm || !MX.Time) return;
      beatTrackEvent(e);   /* mxbeat */
      var T = MX.Time, me = function (s) { return kOfS(s) >= 0; };
      switch (e.e) {
        case "line": if (me(e.s)) youLap(e.s, e.k); break;
        case "down": if (!rv.is3D()) annShown("crash", { s: e.s }); H.sfx(e.kind === "out" ? "lose" : "bump"); logLine(T.eventLine(rc, e, nameOfSeat, me)); twMark = { fight: [e.s], until: Date.now() + 2500 }; renderTower(null); pushSoon(); break;
        case "up": logLine(T.eventLine(rc, e, nameOfSeat, me)); renderTower(null); pushSoon(); break;
        case "yellowOn": {
          stats.yellows++; chips();
          var by = (e.by || []).filter(function (x) { return rc.r[x]; }), outN = by.filter(function (x) { return rc.tm.r[x].dnf && rc.tm.r[x].dnf.why === "crash"; }).length, who = by.map(function (x) { var R = riderOfS(x); return "#" + R.plate + " " + R.name; });
          logLine(T.eventLine(rc, e, nameOfSeat, me)); pushSoon();
          var yw = MX.Causes && MX.Causes.flagWhy ? MX.Causes.flagWhy(rc, by, e.t, nameOfSeat) : "";   /* (brief 98: why he is down, in the flag's own line, as on the solo page) */
          banner("Yellow flag", (who.length > 2 ? who.length + " riders" : listNames(who)) + (yw ? (who.length > 1 ? " are " : " is ") + (outN ? "out of the race: " : "down: ") + yw : (outN ? (who.length > 1 ? " are" : " is") + " out of the race" : (who.length > 1 ? " go down and remount" : " goes down and remounts")) + (beatOn() ? " · no passing there" : " · no passing there next lap")), dl(1500), "is-yellow", A.yflag());
          break; }
        case "yellowOff": chips(); pushSoon(); break;
        case "pass": if (e.pos <= 10 && !e.crash && !rv.is3D()) annShown("pass", { s: e.a, d: e.d, pos: e.pos }); { var pl = T.eventLine(rc, e, nameOfSeat, me); if (pl) logLine(pl); } break;
        case "lapped": if (!rv.is3D()) annShown("lapped", { s: e.s, by: e.by }); if (me(e.s) || me(e.by)) logLine(T.eventLine(rc, e, nameOfSeat, me)); break;
        case "fastest": if (e.k >= 3) logLine(T.eventLine(rc, e, nameOfSeat, me)); break;
      }
    }
    /* fix19 (the CEO, 2026-12-22: "I don't want the cards shown"): the corner window, the war cards and the card flips are gone from the TV, flat or 3D. The engine's hands and wars still
       run underneath (the places and the times are the same); only what is DRAWN is removed. These keep their names so every call in the race flow stays valid; none draws a card. */
    function cardHTML() { return ""; }
    function flipEl() { return Promise.resolve(); }
    function pipCw() { return 0; }
    function drawDuel2() { drawDuel(); return false; }
    function drawDuel() { var el = $("mxpDuel"), w = $("mxpWar"); if (el) { el.innerHTML = ""; el.hidden = true; } if (w) w.innerHTML = ""; }
    function drawWar() { drawDuel(); }
    function colOf() { return null; }
    function addBack() { }
    function pipNote(t, ms) { return t && ms ? wait(ms) : Promise.resolve(); }
    function flash() { var fl = $("mxpFlash"); if (reduced() || !fl.animate) return; try { fl.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: sp(700), easing: "ease-out" }); } catch (e) { } }
    var bannerQ = Promise.resolve();
    function banner(t, s, ms, cls, icon) { t = noCards(t); s = noCards(s); if (!t) return Promise.resolve(); if (fullOn() && (/is-white/.test(cls || "") || /^\d laps? to go/i.test(t))) return Promise.resolve(); var p = bannerQ.then(function () { return banner1(t, s, ms, cls, icon); }); bannerQ = p.then(null, function () { }); return p; }
    /* package 14: one message at a time, 4 seconds at most, in the corner where no rider the camera follows is; names short; the yellow chip is silent while the yellow message stands (the words once) */
    function slimNames(t) { if (!t || !G || !A.shortName) return t; t = String(t).replace(/#\d+ /g, ""); Object.keys(G.riders).forEach(function (k) { var R = G.riders[k]; if (R && R.name && R.name.indexOf(" ") > 0 && t.indexOf(R.name) >= 0) t = t.split(R.name).join(A.shortName(R.name)); }); return t; }
    function bannerSlot() {
      var V = window.__mxpv3, P = null, sub = -1, top = 0, bl = 0;
      try { P = V && V.screenPts ? V.screenPts() : null; var st = V.state(); if (st && st.shot && st.shot.subj != null && st.riders && st.riders[st.shot.subj]) sub = st.riders[st.shot.subj].s; } catch (e) { }
      if (!P || !P.length) return "bl";
      P.forEach(function (q) { var w = q[0] === sub ? 6 : 1, x = q[1], y = q[2]; if (x > .3 && x < .8 && y < .14) top += w; if (x < .55 && y > .78) bl += w; });
      return top < bl ? "top" : "bl";
    }
    function banner1(t, s, ms, cls, icon) {
      var b = $("mxpBanner"); if (!b) return Promise.resolve();
      var full = fullOn(), slot = "bl"; if (full) { ms = Math.min(ms, 4000); s = slimNames(s); slot = bannerSlot(); }
      document.body.classList.toggle("mxp-yelb", full && /is-yellow/.test(cls || ""));
      $("mxpBannerT").innerHTML = (icon ? icon + "<br>" : "") + esc(t); $("mxpBannerS").textContent = s || "";
      b.className = "mxp-banner is-on" + (cls ? " " + cls : "") + (full && slot === "top" ? " is-top" : "");
      if (!reduced() && b.animate) try { b.animate([fullOn() ? { opacity: 0, transform: "translateX(-1.5rem)" } : { opacity: 0, transform: "translate(-50%,0) scale(.85)" }, fullOn() ? { opacity: 1, transform: "none" } : { opacity: 1, transform: "translate(-50%,0) scale(1)" }], { duration: sp(220), easing: "cubic-bezier(.2,.8,.3,1.2)" }); } catch (e) { }
      return wait(ms).then(function () { b.className = "mxp-banner"; document.body.classList.remove("mxp-yelb"); });
    }
    function trackSync() {
      var rc = ui.rc; if (!rc) return;
      if (rv.ok && rv.modelOn()) return;   /* the clock places the riders */
      var counts = disp ? disp.cnt : rc.r.map(function (p) { return p.pk.length; }), outs = {};
      rc.r.forEach(function (p, s) { if (p.out && (!disp || disp.cnt[s] === 0)) outs[s] = 1; });
      rv.standings(ui.order.length ? ui.order : rc.r.map(function (p, s) { return s; }), counts, outs);
    }
    function head() {
      if (!G) { $("mxpTitle").textContent = D ? D.year + " " + LONG[D.series] : "Motocross War"; $("mxpSub").textContent = D ? D.cls + " · sign-up" : ""; $("mxpSkip").hidden = true; return; }
      var c = cal(), rc = ui.rc;
      $("mxpTitle").textContent = (c.city || c.venue) + (rc ? " · " + ui.label : "");
      $("mxpSub").textContent = "Round " + Math.min((rc ? ui.rnum : G.ri) + 1, G.cal.length) + " of " + G.cal.length + " · " + G.year + " " + SHORTS[G.series] + (G.tier ? " " + G.cls : "") + (rc ? " · " + rc.n + " riders" : "");
      $("mxpSkip").hidden = !rc || rc.over || ui.ph === "panel";
    }

    /* ---------- the race view for this race: the track, the riders in team colours, the red plate, the pace ---------- */
    function setupRace() {
      var rc = ui.rc, c = cal(), red = redId();
      rv.setTrack(G.series, (c.venue || "") + "|" + (c.city || "") + "|" + G.year);
      layoutPip();
      rv.setRiders(rc.r.map(function (p, s) { var R = riderOfS(s), m = A.mk(R.bike); return { s: s, color: m[0], accent: m[0] === "#f2f4f8" ? "#183a8c" : "#f2f2f6", plate: R.plate, red: R.id === red, me: kOfId(R.id) >= 0 }; }));
      hs3.seen = rc.phase !== "gate";
      try { if (window.MXWar && MXWar.GateHold && MXWar.GateHold.warm) MXWar.GateHold.warm(c, { series: G.series, year: G.year, round: c.n || (G.ri + 1) }); } catch (e) { }   /* (the loading picture of this round, before the 3D build) */
      rv.race3D(rc.tm ? { series: G.series, year: G.year, round: c.n || (G.ri + 1), cal: c, len: rc.o.len, lapT: rc.tm.p || lapMs() / 1000, rl: rc.tm.rl ? 1 : 0, night: night3D(), ruts: G.o && G.o.ruts === "on" ? undefined : "off", season: function () { return G; },
        riders: rc.r.map(function (p, s) { var R = riderOfS(s), m = A.mk(R.bike); return { s: s, color: m[0], accent: m[0] === "#f2f4f8" ? "#183a8c" : (m[1] === "#0b0a12" ? "#16161c" : "#f2f2f6"), num: R.plate, name: R.name, dev: MX.Season.styDev(G, R.name), red: R.id === red, me: kOfId(R.id) >= 0 }; }) } : null);   /* the 3D race rides the time model's clock only */
      rv.pace(lapMs(), firstMs());
      rv.onLap(leaderLap);
      rv.onEvent(onTrackEvent);
      rv.noHold(false);   /* mxbeat: a beat race waits for its 3D picture before its drop, and once when it is picked up again; from the moment its clock runs, never (rv.onLive) */
      rv.live(true);
      TWK.key = ""; factK = rc.tm ? rc.tm.k : 0; factsK = {}; youK = {};
      if (rc.phase === "gate") { rv.gate(true); if (rc.tm) rv.setModel(rc); $("mxpGate").style.display = ""; $("mxpGate").style.transform = ""; placeGate(); }
      else {
        $("mxpGate").style.display = "none";
        var parked = [], yel = null; rc.r.forEach(function (p, s) { if (p.dnf && p.dnf.why === "crash") parked.push({ s: s, sector: p.dnf.sector }); });
        if (rc.yellow && rc.yellow.lap >= rc.battle + 1) yel = { lap: rc.yellow.lap, s: rc.yellow.s && rc.yellow.s.length ? rc.yellow.s[0] : null, sector: rc.yellow.sector };
        rv.resume(rc.battle, rc.o.len, parked, yel); if (rc.tm) rv.setModel(rc); trackSync();
        rv.flag(rc.over ? "checkered" : rc.battle + 1 === rc.o.len ? "white" : null);
      }
      if (rc.tm) rv.setRate(modelRate(rc));
      ui.white = rc.phase !== "gate" && rc.battle + 1 >= rc.o.len ? raceKey() : null;
    }
    function raceKey() { return ui.rnum + "|" + ui.rkey; }
    function leaderLap(k) {
      var rc = ui.rc; if (!rc || rc.over) return;
      if (beatOn()) { beatLap(k); return; }   /* mxbeat: the white flag is the model's own board */
      var lp = Math.min(k, rc.o.len); if (lp > ui.lap) ui.lap = lp;
      chips();
      if (k === rc.o.len && rc.o.len > 1 && ui.white !== raceKey()) { ui.white = raceKey(); rv.flag("white"); H.sfx("bell"); logLine("White flag: last lap!"); banner("White flag", "Last lap · " + k + " of " + rc.o.len, dl(1100), "is-calm", A.wflag()); }
    }
    /* ms until the next lap's cards turn: the riding clock, else (reduced motion) the plain clock from the last lap's turn */
    function lapWait() {
      var rc = ui.rc, T = rv.ready();
      if (T >= 0) return rv.modelOn() ? Math.max(0, T - (rv.is3D() ? Math.max(1500, dl(6000)) : 350)) : T > 0 ? T + Math.round(Math.min(lapMs() * .03, 1500)) : 0;   /* mxtime: the cards turn a moment before the leader's line, so the clock never waits for them (3D: a few seconds before: a war's cards take that long) */
      if (!ui.lapAt) return 0;
      var fm = rc.battle <= 1 ? firstMs() : 0; return Math.max(0, Math.round(ui.lapAt + (fm > 0 ? fm : lapMs()) - Date.now()));
    }

    /* ---------- the gate (War has no first player: the opening show of every race is the starting gate) ---------- */
    var skipGate = false;
    function onKey(ev) {
      var ok = ev.key === "Enter" || ev.key === " " || ev.keyCode === 13 || ev.keyCode === 23;
      var onCam = document.activeElement && document.activeElement.id === "mxpCam";   /* fix46b: OK on the focused Camera button changes the camera, it does not drop the gate */
      var rew = ev.key === "MediaRewind" || ev.keyCode === 227 || ev.keyCode === 412 || ev.key === "r" || ev.key === "R";
      if (RPV.on && !rew && !/^(Shift|Control|Alt|Meta)$/.test(ev.key) && !ev.repeat) { if (Date.now() - RPV.t > 350) rv.replayStop(); ev.preventDefault(); ev.stopPropagation(); return; }   /* brief 72: any key (OK, Back, an arrow) skips the replay, and does only that */
      if (FLY.on && !/^(Shift|Control|Alt|Meta)$/.test(ev.key) && !ev.repeat) { flySkip(); ev.preventDefault(); ev.stopPropagation(); return; }   /* brief 118: any key ends the flight, and does only that */
      if (rew && rv.is3D() && ui.ph === "race") { rpNow(""); ev.preventDefault(); return; }   /* brief 72: Rewind on the remote (R on a keyboard): the last big moment again */
      if (fullOn() && !sheetOpen() && !ev.repeat) {   /* brief 113: the big picture: an arrow or OK brings the buttons (at the gate OK drops it, as before), Back puts them away */
        var arrow = /^Arrow/.test(ev.key) || /^(Left|Right|Up|Down)$/.test(ev.key), bk = ev.key === "Escape" || ev.key === "GoBack" || ev.key === "BrowserBack" || ev.key === "Backspace";
        if (ctlOn()) { if (bk) { ctlShow(false); ev.preventDefault(); ev.stopPropagation(); return; } if (arrow || ok) ctlShow(true); if (ok) return; }
        else if (arrow || (ok && ui.ph === "race")) { ctlShow(true); ev.preventDefault(); ev.stopPropagation(); return; }
      }
      if (ui.ph === "gate" && ok && !onCam) { skipGate = true; ev.preventDefault(); ev.stopPropagation(); return; }
      if ((ev.key === "c" || ev.key === "C" || ev.key === "MediaPlayPause" || ev.keyCode === 179) && rv.is3D() && (ui.ph === "race" || ui.ph === "gate")) { camCycle(); ev.preventDefault(); return; }   /* the 3D race's camera presets (also saved on this TV, announced to the phones) */
      if (panelT && !/^(Shift|Control|Alt|Meta)$/.test(ev.key)) stopCountdown();
    }
    document.addEventListener("keydown", onKey, true);
    /* the Fire TV app's Back is window.__tvBack(), no key at all: onKey above never sees it. The same three steps for it (replay, flight, the buttons), before the host's "Press Back again to quit" */
    H.back(function () {
      if (RPV.on) { if (Date.now() - RPV.t > 350) rv.replayStop(); return "replay"; }
      if (FLY.on) { flySkip(); return "flight"; }
      if (fullOn() && !sheetOpen() && ctlOn()) { ctlShow(false); return "buttons"; }
      return false;
    });
    function teamLine(rc) { var cnt = {}; rc.r.forEach(function (p, s) { var b = riderOfS(s).bike || "Privateer"; cnt[b] = (cnt[b] || 0) + 1; }); return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); }).map(function (b) { return b + " " + cnt[b]; }).join(" · "); }
    /* brief 118: THE FLIGHT BEFORE THE RACE (the CEO, 2026-12-24: "For Unadilla, the cameras should, before the race, they should point to everybody who's camping out"): at the first race of a round at a
       real outdoor place the picture opens with one flight that ends in the gate's own picture (mxwar/r3d-flight.js; the solo page has the same: game.js flyWait). OK or any key on the remote, a tap on the
       TV's page or "Skip the flight" on any phone ends it at once (st.fly on the phones). Not for Continue, a later race of the round, or without the 3D picture. */
    var FLY = { on: false, at: 0, arm: null, n: 0 };
    /* ---- number 14: the shows on the TV (mxwar/show.js builds them, show-ui.js draws them over the TV page; the same code as the solo page): pre = before the gate, post = after the flag, before the results.
       The phones get one line (SHW) and a Skip button; OK on the remote, a tap or Skip on any phone ends the show at once. */
    var SHW = { on: false, kind: "", cap: "", i: 0, n: 0 };
    function showCap(seg) { var l2 = seg.lt && seg.lt.l2 ? seg.lt.l2.charAt(0).toLowerCase() + seg.lt.l2.slice(1) : "";   /* (one sentence on the phones: "Chloe takes the lead", not "Chloe Takes"; a look back says so: before the LCQ, "Heat 1: ..." read as if Heat 1 came next) */
      return seg.k === "clip" ? (seg.tag ? (seg.back ? "Look back at " : "") + seg.tag + ": " : "") + (seg.lt ? seg.lt.name + " " + l2 : "") : (seg.k === "photo" && seg.lt ? (seg.tag || "Last week") + ": " + seg.lt.name : (seg.big || seg.tag || "")); }
    async function tvShow(kind, flown) {
      if (!MX.ShowUI || !MX.Show || !H.live() || SHW.on) return "none";
      try { var w3 = Date.now(); while (rv.state3D && rv.state3D() === "loading" && H.live() && Date.now() - w3 < 20000) await raw(150); } catch (e) { }   /* (the 3D picture is still loading: the show waits for it, it is never played on dark cards) */
      var V = null; try { V = rv.view ? rv.view() : null; } catch (e) { V = null; }
      SHW.on = true; SHW.kind = kind; SHW.cap = ""; SHW.i = 0; SHW.n = 0; if (kind === "post") ui.showOwnsInterviews = false;
      var why = "none";
      try {
        why = await MX.ShowUI.run(kind, G, { V: V, ready: function () { try { if (rv.holding && rv.holding()) return false; return kind !== "pre" || !V || !(V.mode !== "gate" || !(V.rs && V.rs.length)); } catch (e) { return true; } }, fast: !!(H.speed && H.speed() === "fast"), tv: true, race: G.race || ui.rc, flown: !!flown,
          seg: function (seg, i, n) { SHW.cap = showCap(seg); SHW.i = i; SHW.n = n; pushNow(); if (booth && booth.showSeg) try { return booth.showSeg(seg, i, n, kind); } catch (e) { } return true; },
          end: function (w) { if (booth && booth.showEnd) try { booth.showEnd(w, kind); } catch (e) { } },
          slot: function (seg, done) { try { if (kind !== "post" || !rv.interview || !MX.InterviewUI || !MX.Interviews || !MX.Interviews.wanted || !MX.Interviews.wanted(G)) return false; ui.showOwnsInterviews = true; rv.interview(G, function () { try { pushSoon(); } catch (e7) { } }).then(function () { done(); }); return true; } catch (e) { return false; } } });   /* N5: the interview slot of the long post-game show (the same call the room makes after the show, number 15) */
      } catch (e) { stats.errors.push("show: " + (e && e.message || e)); }
      SHW.on = false; pushNow(); return why;
    }
    function flyCap(info) {
      var el = $("mxpFly"); if (!el) { if (!info || !$("mxpMain")) return; el = document.createElement("div"); el.id = "mxpFly"; el.className = "mxp-fly"; $("mxpMain").appendChild(el); }
      if (!info) { el.classList.remove("is-on"); return; }
      var c = cal(); el.innerHTML = "<b>" + esc(c.venue || c.city) + "</b><span>" + esc([c.city, c.state].filter(Boolean).join(", ") + (info.kind === "camp" ? " \u00b7 The campground" : "")) + "</span><i>OK or any phone: skip</i>"; el.classList.add("is-on");
    }
    function flySkip(by) { if (!FLY.on || Date.now() - FLY.at < 350) return false; FLY.by = by || ""; return rv.flightStop("skip"); }
    async function flyShow() {
      var rc = ui.rc; if (FLY.arm !== rc) return; FLY.arm = null;
      if (rv.holding()) { status("The riders roll up to the gate..."); while (rv.holding() && H.live() && !skipGate) await raw(150); }
      if (!H.live() || skipGate || !rv.is3D()) return;   /* (OK while the picture still loads: straight to the gate, as before) */
      var over = null, info = rv.flight(function (why) { over = why || "end"; }); if (!info) return;
      FLY.on = true; FLY.at = Date.now(); FLY.n++; FLY.info = info; flyCap(info); status(info.kind === "camp" ? "Over the campground, then to the gate" : "Over the track, to the gate"); H.hint("OK: skip the flight"); pushNow();
      if (annOn() && booth.flight) try { booth.flight(Object.assign({ venue: cal().venue || cal().city }, info), G.year); } catch (e) { }
      while (!over && H.live() && Date.now() - FLY.at < info.ms + 8000) { if (skipGate) { skipGate = false; flySkip(); } await raw(60); }
      if (!over) rv.flightStop("late");
      FLY.over = over; FLY.on = false; skipGate = false; flyCap(null); if (booth && booth.flightEnd) try { booth.flightEnd(over !== "end"); } catch (e) { } pushNow();
    }
    document.addEventListener("pointerdown", flyTap, true); H.onEnd(function () { document.removeEventListener("pointerdown", flyTap, true); });
    function flyTap(ev) { if (FLY.on && !(ev.target && ev.target.closest && ev.target.closest("button"))) flySkip(); }
    async function gateShow() {
      var rc = ui.rc; ui.ph = "gate"; skipGate = !!ui.toGate; ui.toGate = false; if (skipGate) try { MX.Show.skipGate = true; } catch (e) { } pushNow();
      try { await flyShow(); } catch (e) { FLY.on = false; rv.flightStop("error"); try { flyCap(null); booth.flightEnd(true); } catch (x) { } }   /* brief 118 (whatever goes wrong in it: the gate's picture and the commentator are back) */
      if (!H.live()) return;
      status(ui.label + ": " + rc.n + " riders behind the gate");
      H.hint("OK: drop the gate now");
      logLine((cal().city || cal().venue) + " " + ui.label + ": " + rc.n + " riders behind the gate.");
      try { var rb = realBit(S.next(G)); if (rb) logLine(rb); } catch (e) { }
      H.sfx("bell");
      var b = banner(ui.label + " · on the gate", teamLine(rc), dl(2200), "is-calm");
      var gd = null, dropped = false;
      if (annOn()) {
        /* the announcers call the start (booth.js): the opening, the 30-second board, the board sideways, the drop; OK skips ahead (a second OK drops the gate at once) */
        gd = booth.gate({ G: G, label: ui.label, people: false, rev: function (ms) { return rv.revUp(ms); }, drop: function () { if (rv.holding() || rv.gateWait() > 0) return false; dropped = true; return true; },   /* (the 3D picture is not ready yet, or has shown the gate only a moment: the booth asks again at its next tick) */
          stage: function (n) { try { if (rv.gateBoard) rv.gateBoard(n); } catch (e) { } if (n === "board") banner("30-second board", "The riders are on the gate", dl(1700), "is-calm"); else if (n === "side") banner("Board sideways", "The gate drops any moment", dl(1500), "is-calm"); } });
        H.hint("OK: skip ahead to the gate drop");
      }
      if (gd) {
        while (!dropped && H.live()) { if (skipGate) { skipGate = false; gd.go(); } await raw(100); }
      } else {
        for (var t = 0; t < 26 && !skipGate && H.live(); t++) await wait(100);
        await b;
        if (!skipGate) { banner("30-second board", "The gate drops", dl(1200), "is-calm"); for (t = 0; t < 14 && !skipGate && H.live(); t++) await wait(100); }
      }
      if (rv.holding()) { status("The riders roll up to the gate..."); while (rv.holding() && H.live()) await raw(150); }
      if (!gd && !dropped && H.live()) { var ru = rv.revUp(2200); for (var rw = 0; ru === "wait" && rw < 80 && H.live(); rw++) { await raw(250); ru = rv.revUp(2200); } if (ru === true) { status("The engines are revving..."); await raw(2240); } }   /* brief 91: with the announcers Off the same revs come before the drop (with them the booth timed them) */   /* the 3D picture loads or warms its shaders: the gate drops once it can show it */
      while (rv.gateWait() > 0 && H.live()) await raw(Math.min(250, rv.gateWait() + 20));   /* (and once it has shown the riders at the gate a moment) */
      if (!H.live()) return;
      ui.ph = "race";
      var pre = rc.r.map(function (p) { return p.pk.length; });
      var r = S.apply(G, { t: "drop" });
      annFeed(r.ev || []);
      save();
      disp = { cnt: pre };
      if (beatOn()) {   /* mxbeat: the riders leave as the gate drops; the drop's show plays on while the race runs (never awaited: the first beat's show cuts it) */
        var dd = disp, my = bt.show; await playEvents((r.ev || []).filter(function (e) { return e.e === "gate"; }));
        playEvents((r.ev || []).filter(function (e) { return e.e !== "gate"; }), function () { return bt.show !== my || disp !== dd; }).then(function () { if (disp === dd) disp = null; });
        return;
      }
      await playEvents(r.ev || []);
      disp = null;
    }

    /* ---------- one lap (or one war): every rider at once. Phones: H.turn each (Flip, queued until the leader starts the lap); the
         computer seats, Auto and away phones flip by themselves; a phone still out at the line gets a grace, then its card turns ---------- */
    function keyOf(rc) { return rc.battle + ":" + rc.phase + ":" + rc.warN; }
    async function lapStep() {
      var rc = ui.rc, ph = rc.phase, need = RC.need(rc).slice(), key = keyOf(rc), intents = {}, asked = [];
      ui.step = G.ri + ":" + G.rkey + ":" + key; ui.need = need; ui.intents = intents;
      var stepNow = ui.step;
      need.forEach(function (s) {
        var k = kOfS(s); if (k < 0) { intents[s] = 1; return; }
        var c = SEATS[k].color;
        if (machine(k)) { intents[s] = 1; stats.autoActs++; return; }
        asked.push(c); stats.asks++;
        H.turn(c, phoneSt(c, ph === "war" ? "war" : "flip"), { title: "Your turn", sub: "Lap " + Math.min(rc.battle + 1, rc.o.len) + " of " + rc.o.len, timeoutMs: window.__mxpTO || 0 }).then(function (r) {
          if (ui.step !== stepNow || !H.live()) return;
          if (r && r.id === "flip") stats.phoneActs++;
          intents[s] = 1; renderTower(null); pushSoon();
        });
      });
      renderTower(null); pushNow();
      var people = need.filter(function (s) { return !intents[s]; });
      H.hint(people.length ? "Players: take your turn on your phones" : "The riders ride the lap");
      var graceAt = 0, grace = Math.max(6000, dl(ph === "war" ? 9000 : 8000));
      for (;;) {
        if (!H.live()) return;
        if (rv.holding() && !skipQ && !rc.over) { if (!graceAt) status("The 3D race is getting ready: it goes on in a moment"); await raw(200); continue; }   /* a new 3D picture mid-race (a race picked up again): no lap's cards turn until it shows the race (its clock waits too) */
        rv.setWait(rv.is3D() || people.some(function (s) { return !intents[s]; }));   /* (3D: the clock always eases into a wait) */
        if (skipQ || rc.over) break;
        var rdy = ph === "flip" ? lapWait() : 0, all = need.every(function (s) { return intents[s]; });
        if (rdy <= 0 && all) break;
        if (rdy <= 0) {
          if (!graceAt) { graceAt = Date.now(); var late = need.filter(function (s) { return !intents[s]; }); status("Waiting for " + (late.length <= 3 ? listNames(late.map(nm)) : late.length + " riders") + " to take their turn"); }
          if (Date.now() - graceAt >= grace) break;
        }
        await raw(Math.max(60, Math.min(250, rdy > 0 ? rdy : 250)));
      }
      var late2 = need.filter(function (s) { return !intents[s]; });
      ui.step = null;
      asked.forEach(function (c) { H.interrupt(c); });
      if (skipQ) return;
      late2.forEach(function (s) { var k = kOfS(s); if (k >= 0) { stats.lateFlips++; H.info(SEATS[k].color, "Auto took your turn at the line"); } });
      var pre = rc.r.map(function (p) { return p.pk.length; }), ev = [];
      need.forEach(function (s) { if (rc.over || keyOf(rc) !== key) return; if (intents[s] && RC.need(rc).indexOf(s) >= 0) { var r = S.apply(G, { t: "flip", s: s }); if (r.ok) ev = ev.concat(r.ev); } });
      if (!rc.over && keyOf(rc) === key) ev = ev.concat(S.step(G));
      try { if (BR) BR.observe(G, ev); } catch (e) { }
      captureFacts(); rv.setWait(false);
      annFeed(ev);   /* the booth hears the SAME events the screen now plays */
      ui.need = []; ui.intents = {};
      save();
      disp = { cnt: pre };
      await playEvents(ev);
      disp = null;
      if (!rc.over) { ui.order = RC.standings(rc).map(function (r) { return r.s; }); renderTower(null); chips(); }
      pushNow();
    }

    /* ---------- mxbeat: THE BEAT ON THE TV (ACTION-PLAN-v3.md step 8; the CEO: "Every 10 seconds, there needs to be a card flip"). The TV's race clock
         decides and never waits for a phone: every 10 s (the LOCK, 1 s before each window) every card turns at once (S.step). A phone's flip carries its
         beat ({flip: k}, a view message) and counts as the rider's own whenever it arrives before the NEXT lock (the card turned at the lock anyway: War
         has no decisions; it only records that he flipped). Every push carries the TV's race clock (race.clk) and the lock, so a phone's ring is the TV's
         shot clock and freezes with it; the phone turns its own Auto on when its ring runs out ({auto: true, clock: true}); a phone that says nothing
         for a beat gets Auto at lock + 5 s (taken back if its stamped flip still comes). The board plays the best-placed person's war. ---------- */
    var bt = { rc: null, flips: {}, msg: {}, clockOut: {}, fallback: {}, bb: null, show: 0 };
    function beatOn() { var rc = ui.rc; return !!(rc && rc.tm && rc.tm.v === 4 && MX.Beat); }
    function fastB() { var rc = ui.rc; return !!(rc && rc.tm && MX.Beat && MX.Beat.fast && MX.Beat.fast(rc.tm)); }   /* fast hands: the cards turn by themselves (no Flip, no shot clock, no Auto switch on a phone) */
    function handWord() { var rc = ui.rc; return rc && rc.tm && MX.Beat.handWord ? MX.Beat.handWord(rc.tm) : "every 10 seconds"; }
    function flipMs() { return Math.max(250, Math.min(400, sp(320))); }   /* the card's flip in fast hands: 0.25 to 0.4 s */
    function bInit() { var rc = ui.rc; if (bt.rc !== rc) { bt.rc = rc; bt.flips = {}; bt.msg = {}; bt.clockOut = {}; bt.fallback = {}; bt.bb = MX.Beat.bridge(); } }
    function bWalk(s, t) { var w = null; try { w = MX.Beat.walker(ui.rc); w.at(s, t); } catch (e) { w = null; } return w; }
    function bDownLeft(s, t) { var w = bWalk(s, t); return w && w.state === "down" ? Math.max(1, Math.ceil((w.h1 - t) / 1000)) : 0; }
    /* YOU vs the TOP CARD for a phone (the CEO 2026-12-20: "always show your rider versus the top card, unless there's a war"): the rider's last hand from the shared
       engine (race.js handView: the same words on the solo page); it stays until the next hand turns. Plain JSON: names and plates resolved here. */
    function handSt(s) {
      var rc = ui.rc, h = null; if (!rc || !RC.handView) return null;
      try { h = RC.handView(rc, s); } catch (e) { return null; } if (!h) return null;
      var o = { b: h.b, none: h.none ? 1 : 0, why: h.why || "", c: h.c, top: h.top, res: h.res, war: h.war | 0, tied: h.tied ? 1 : 0, before: h.before, after: h.after, n: h.tab.length };
      if (h.topS >= 0 && h.top != null) { var Rt = riderOfS(h.topS); o.topN = Rt.name; o.topPl = Rt.plate; o.topMk = A.mk(Rt.bike); o.topRed = Rt.id === redId() ? 1 : 0; }
      { var Rm = riderOfS(s); o.mePl = Rm.plate; o.meMk = A.mk(Rm.bike); o.meRed = Rm.id === redId() ? 1 : 0; }   /* brief-47 F2: your own plate on the YOU side (red when you lead the points) */
      if (h.elsewhere) o.el = { n: h.elsewhere.n, nm: h.elsewhere.seats.map(nm) };
      var lw = rc.lastLap && rc.lastLap.w ? rc.lastLap.w[s] : null;   /* the war cards from the engine's own record (the gate drop and the skipped beats have no show to read them from) */
      if (h.war > 0 && lw && lw.length) { var dn = 0, up = null; lw.forEach(function (x) { dn += x[0] | 0; if (x[1] != null) up = x[1]; }); if (up != null) o.wc = { n: h.war, down: dn, up: up, won: h.res === "win" ? true : h.res === "lose" ? false : undefined }; }
      return o;
    }
    /* the beat part of a phone's snapshot: the beat it flips for (k), the lock and the TV's race clock (its ring), down, his locked card, the beat line */
    function beatPhoneSt(st, c, s) {
      var rc = ui.rc, R = st.race; if (!R || !beatOn()) return; bInit();
      var ct = rv.clock(), lk = MX.Beat.nextLock(rc);
      R.beat = 1; if (fastB()) { R.fast = 1; R.hz = MX.Beat.dOf(rc.tm); R.hw = handWord(); } R.k = rc.battle + 1; R.lock = isFinite(lk) ? Math.round(lk) : -1; R.clk = { t: Math.round(ct), run: !!(rv.running() && ui.ph === "race" && !rc.over), rate: +modelRate(rc).toFixed(4) };
      R.head = MX.Beat.clockHead(rc, ct); R.len = rc.tm.L; R.lap = rc.over || rc.tm.flag != null && ct >= rc.tm.flag ? rc.tm.L : Math.max(1, ui.lap);   /* (from the flag on: the race's laps, all of them; the leader over the line after it is no lap more, and a skipped timed race ran to its own count: the phones read "5 lap of 4", "10 lap of 11") */
      if (s >= 0) { var wn = MX.Causes && MX.Beat.whyNow ? MX.Causes.now(rc, s, ct) : null; R.dw = wn ? MX.Causes.brief(wn.why, wn.o >= 0 ? nameOfSeat(wn.o) : "") : ""; }   /* brief 98: why he is down (or out), as the solo page's own line says it */
      if (s >= 0) { var w4 = bWalk(s, ct); R.downTo = w4 && w4.state === "down" ? Math.round(w4.h1) : 0; R.down = bDownLeft(s, ct); R.fin = !!rc.tm.r[s].fin; R.mine = rc.pick[s] && rc.r[s].pk.length ? rc.r[s].pk[0] : null; R.need = RC.need(rc).indexOf(s) >= 0 && !rc.pick[s];
        var bl = MX.Beat.beatLine(rc, s, nameOfSeat); R.bline = bl ? bl.text : ""; R.pile = !!(rc.pile && rc.pile.indexOf(s) >= 0 && rc.battle <= 2); R.own = rc.r[s].own | 0; R.autoN = rc.r[s].auto | 0; R.hand = handSt(s); }
    }
    /* a phone's message in a beat race: its stamped flip, its Auto (the switch, or its ring ran out: clock) */
    function beatView(c, d) {
      if (!beatOn() || ui.ph !== "race") return false;
      var kk = ixOf(c), s = kk >= 0 ? sOfK(kk) : -1, rc = ui.rc; if (s < 0) return false;
      bInit();
      var nk = rc.battle + 1;
      if (d.auto != null) {
        auto[c] = !!d.auto; (bt.msg[s] = bt.msg[s] || {})[d.k != null ? +d.k : nk] = 1;
        if (auto[c]) { delete bt.fallback[s]; if (d.clock) { bt.clockOut[s] = d.k != null ? +d.k : nk; if (rc.r[s].aon == null && d.k != null && +d.k < nk) rc.r[s].aon = +d.k; H.toast(H.name(c) + ": 10 seconds ran out, Auto is on"); } else H.toast(H.name(c) + " turned on Auto"); }
        if (d.flip == null) { renderTower(null); H.push(c, safeSt(c, null)); return true; }
      }
      if (d.flip != null) {
        var fk = +d.flip; (bt.msg[s] = bt.msg[s] || {})[fk] = 1; stats.phoneActs++;
        if (fk === nk) { if (RC.need(rc).indexOf(s) >= 0 && !rc.pick[s]) { var r = S.apply(G, { t: "flip", s: s }); if (r && r.ok) (bt.flips[fk] = bt.flips[fk] || {})[s] = 1; } }
        else if (fk === nk - 1 && !(bt.flips[fk] && bt.flips[fk][s])) {   /* a flip for the beat just locked, late on the relay: his card turned anyway; the record says he flipped it */
          (bt.flips[fk] = bt.flips[fk] || {})[s] = 1; var p = rc.r[s]; p.own = (p.own | 0) + 1; if (p.auto > 0) p.auto--; stats.lateFlips++;
          if (bt.fallback[s] === fk) { auto[c] = false; delete bt.fallback[s]; if (p.aon === fk) p.aon = null; }   /* (the silent-phone Auto taken back) */
        }
        renderTower(null); H.push(c, safeSt(c, null));
        return true;
      }
      return false;
    }
    /* one beat: the lock on the TV's race clock (rv.ready: ms to it), every card at once, the record, the save, the push, the show (never awaited) */
    async function beatStep() {
      var rc = ui.rc; bInit();
      var k = rc.battle + 1;
      ui.step = G.ri + ":" + G.rkey + ":b" + k; ui.need = RC.need(rc).slice(); ui.intents = {};
      ui.need.forEach(function (s) { if (rc.pick[s]) ui.intents[s] = 1; });
      for (;;) {
        if (!H.live() || rc.over || skipQ || rc.battle + 1 !== k) return;
        rv.tick();   /* fix2: the clock brought up to NOW first. With the 3D picture on, the 2D track's clock only moved when the 3D view drew a frame: on a slow TV (4-10 fps) the
                        lock was seen up to a frame late while the clock already sat at its limit (the end of the last window decided), i.e. the race stood still: slow motion */
        var ms = rv.ready();
        /* fix2 (the CEO: "the riders slow down"): the clock may only run to the end of the last window decided (1 s of race clock past the lock), so a TV whose lock
           work (the step, the save, the push) and frames take longer than that held the race still at every beat. The lock now comes early by what this TV
           needs (the last lock's own cost + one frame of the 3D picture, in race ms at the clock's rate; at most 3 s): the cards are the same whenever they turn,
           and a phone's flip that arrives after the lock is recorded as his own flip (beatView, the late-on-the-relay path) */
        var rate = modelRate(rc), lead = Math.min(3000, Math.max(0, ((bt.cost || 0) + rv.frameMs()) * rate - MX.Beat.lkOf(rc.tm)));   /* (lkOf: the lock's own lead on the clock: 1 s in a race before the fast hands, 2.5 s after) */
        if (ms === 0 && rv.clock() >= MX.Beat.nextLock(rc) - 1) break;   /* (the lock's time) */
        if (ms >= 0 && lead > 0 && rv.clock() >= MX.Beat.nextLock(rc) - lead) { stats.earlyLocks = (stats.earlyLocks || 0) + 1; break; }
        await raw(ms < 0 ? 250 : Math.max(16, Math.min(250, ms - lead / rate)));
      }
      var tc0 = Date.now(), ct = rv.clock(), asked = [], clock = [];
      RC.need(rc).forEach(function (s) { var kk = kOfS(s); if (kk < 0) return; var c = SEATS[kk].color; if (!H.isPhone(c) || auto[c] || fastB() || bDownLeft(s, ct) > 0) { if (bt.clockOut[s] === k) clock.push(s); return; } asked.push(s); });
      var ev = S.step(G, { clock: clock });
      try { if (BR) BR.observe(G, ev); } catch (e) { }
      captureFacts();
      var fin = ev.some(function (e) { return e.e === "raceDone"; });
      annFeed(bt.bb ? (fin ? bt.bb.end(rc, ev) : bt.bb.beat(rc, ev)) : ev);
      if (rc.battle % (fastB() ? 10 : 3) === 0 || fin || ev.some(function (e) { return e.e === "crash" || e.e === "flag" || (!fastB() && e.e === "war" && e.seats.some(function (x) { return kOfS(x) >= 0; })); })) save();   /* (fast hands: a save about every 12 s of race) */
      ui.need = []; ui.intents = {}; ui.step = null;
      /* the silent phones: no flip and no word for beat k by lock + 5 s of race clock: Auto on (the toast on that phone); its stamped flip takes it back */
      var silent = asked.filter(function (s) { return !(bt.msg[s] && bt.msg[s][k]); });
      if (silent.length) setTimeout(function () { if (!H.live() || ui.rc !== rc || rc.over) return;
        silent.forEach(function (s) { var kk = kOfS(s); if (kk < 0) return; var c = SEATS[kk].color; if (auto[c] || (bt.msg[s] && bt.msg[s][k])) return;
          auto[c] = true; bt.fallback[s] = k; if (rc.r[s].aon == null) rc.r[s].aon = k; H.info(c, "Auto is on: it plays your turns " + handWord() + ". Tap the button to take over."); H.push(c, safeSt(c, null)); });
        renderTower(null); }, Math.round(5000 / Math.max(0.05, modelRate(rc))));
      beatShow(ev).then(null, function (e) { stats.errors.push("beat show: " + (e && e.message || e)); });
      if (fastB() && !ev.some(function (e) { return e.e === "crash" || e.e === "raceDone" || e.e === "flag"; })) pushSoon(); else pushNow();   /* (fast hands: a hand a second; the phones are pushed at most every 450 ms, a fall or the flag at once) */
      var tc = Date.now() - tc0; bt.cost = bt.cost ? bt.cost * 0.7 + tc * 0.3 : tc; stats.lockMs = Math.round(bt.cost);   /* fix2: the lock's own cost on this TV (the early lock above) */
      if (fin) await beatEnd(rc);
    }
    /* the race is decided (the last rider in): the field rides on to the line on the clock, then the results */
    async function beatEnd(rc) {
      var lastIn = 0; rc.tm.r.forEach(function (R) { var t = R.fin ? R.fin.t : R.dnf ? R.dnf.t : 0; if (t > lastIn) lastIn = t; });
      for (var i = 0; i < 2400; i++) { if (!H.live() || skipQ) return; var c = rv.tick(); if (c >= lastIn + 600) break; await raw(Math.min(250, Math.max(30, lastIn + 600 - c))); }
      for (var k = 0; k < 640; k++) { var fv = null; try { fv = rv.view ? rv.view() : null; } catch (e) { fv = null; } if (!H.live() || skipQ || !fv || !fv.fightBusy || !fv.fightBusy()) break; await raw(250); }   /* (number 11: a fight after the flag is seen whole before the ruling and the results) */
      if (MX.RoughUI && !skipQ && ui.lastDone && ui.lastDone.rough) { try { await MX.RoughUI.rulings(ui.lastDone, G, banner); } catch (x) { } }   /* number 10: the officials' ruling in the race's graphics */
      pushNow();
    }
    /* the TV's show of a beat: the card chips on the tower, the board plays the best-placed person's war (else the leader's table), the phones' war cards */
    async function beatShow(ev) {
      var rc = ui.rc, my = ++bt.show; function stale() { return bt.show !== my || ui.rc !== rc || !H.live(); }
      var rev = null; ui.warCards = {}; ui.war = null;
      ev.forEach(function (e) {
        if (e.e === "reveal" && e.w === 0) rev = e;
        if (e.e === "raceDone") ui.lastDone = e; if (e.e === "roundDone") ui.pendRound = e; if (e.e === "seasonOver") ui.pendSeason = e;
        if (e.e === "crash") { stats.crashes++; var wc = ui.warCards[e.s]; if (wc) wc.lost = e.kind; }
        if (e.e === "war" && e.n === 1) stats.wars++;
        if (e.e === "reveal" && e.w > 0) e.cards.forEach(function (x) { var w = ui.warCards[x.s] || (ui.warCards[x.s] = { n: e.w, down: 0, up: null }); w.n = e.w; w.down += x.down; w.up = x.c; });
        if (e.e === "win" && e.war > 0) Object.keys(ui.warCards).forEach(function (x) { if (rc.lastLap && rc.lastLap.tabs[e.tab] && rc.lastLap.tabs[e.tab].s.indexOf(+x) >= 0) ui.warCards[x].won = +x === e.s; });
        if (e.e === "out") logLine(whoList(e.seats) + (e.seats.length > 1 ? " are" : " is") + " out of the race.");
      });
      if (rev) { rev.cards.forEach(function (x) { ui.lastCards[x.s] = x.c; }); stats.laps++; }
      ui.order = RC.standings(rc).map(function (r) { return r.s; }); renderTower(null); chips(); pushSoon();
      var L0 = rc.lastLap || {}, tabs = L0.tabs || [], ppl = [], warTab = -1;
      rc.r.forEach(function (p, s) { if (kOfS(s) >= 0) ppl.push(s); });
      ppl.sort(function (a, b) { return (ui.order.indexOf(a) + 1 || 99) - (ui.order.indexOf(b) + 1 || 99); });
      var warS = -1;
      for (var i = 0; i < ppl.length && warTab < 0; i++) tabs.forEach(function (t, ti) { if (warTab < 0 && t.war > 0 && t.s.indexOf(ppl[i]) >= 0) { warTab = ti; warS = ppl[i]; } });
      var fm = fastB() ? flipMs() : sp(300);   /* (fast hands: the flip is 0.25 to 0.4 s) */
      if (warTab < 0 || fastB()) {   /* fast hands: a war is the same duel panel (WAR, who won, the stack), a cannon and the crash line; no staged war: the next hand is a second away */
        if (warTab >= 0) { if (Date.now() - (bt.wSfx | 0) > 2500) { bt.wSfx = Date.now(); H.sfx("cannon"); }
          ev.forEach(function (e) { if (e.e === "crash" && e.tab === warTab) { var Rc0 = riderOfS(e.s); logLine("Crash! #" + Rc0.plate + " " + Rc0.name + (e.kind === "out" ? " is out of the race." : " goes down and remounts.")); } }); }
        var t0 = tabs.filter(function (t) { return t.s.indexOf(ui.order[0]) >= 0; })[0]; ui.lastWin = t0 && t0.win >= 0 ? t0.win : null;
        var fol = warS >= 0 && fastB() ? warS : ppl.length ? ppl[0] : (ui.order.length ? ui.order[0] : -1); ui.follow = fol;   /* the followed rider: the best-placed person, else the leader */
        if (drawDuel2(fol)) { var tcs = Array.prototype.slice.call($("mxpDuel").querySelectorAll(".mx-card")); await Promise.all(tcs.map(function (tcx, qi) { var id = qi === 0 ? RC.handView(rc, fol).c : RC.handView(rc, fol).top; return id != null ? flipEl(tcx, id, fm, false) : Promise.resolve(); })); return; }
        pipNote(null); drawDuel(ui.lastWin); var tc = $("mxpDuel").querySelector(".mx-card"); if (tc && ui.lastWin != null) await flipEl(tc, ui.lastCards[ui.lastWin], fm, false); return; }
      var wev = ev.filter(function (e) { return e.tab === warTab && (e.e === "war" || (e.e === "reveal" && e.w > 0) || e.e === "win" || e.e === "crash"); });
      for (var j = 0; j < wev.length; j++) { var e = wev[j]; if (stale()) return;
        if (e.e === "war") { H.sfx("cannon"); flash(); ui.war = { n: e.n, seats: e.seats.slice(), tied: e.tied.slice() }; drawWar(e.seats, true); renderTower({ fight: e.seats }); pushNow(); if (rv.is3D()) rv.hold({ war: e.seats });
          await pipNote(e.n === 1 ? "War!" : e.n === 2 ? "Double war!|crash, remount" : e.n === 3 ? "Triple war!|crash out" : warWordP(e.n) + "!|crash out", e.n > 1 ? 520 : 420, e.n > 1); }
        else if (e.e === "reveal") { for (var d = 0; d < 3; d++) { var any = false; e.cards.forEach(function (x) { var col = colOf(x.s); if (col && d < x.down) { addBack(col, d); any = true; } }); if (any) { await wait(110); if (stale()) return; } }
          var steps = []; e.cards.forEach(function (x) { var col = colOf(x.s); if (col && !x.held) { var top = col.querySelector(".mxp-fight__pile .is-top"); if (top) steps.push(flipEl(top, x.c, sp(360), true)); } }); await Promise.all(steps); }
        else if (e.e === "win") { var col = colOf(e.s); if (col) col.classList.add("is-win"); Array.prototype.forEach.call($("mxpWar").querySelectorAll(".mxp-fight"), function (x) { if (x !== col) x.classList.add("is-lose"); });
          var bl = null; try { bl = BR && BR.react(G, e); } catch (x) { } logLine(bl || nm(e.s) + " wins the war and " + plural(e.n, "card") + "."); pushSoon(); }
        else if (e.e === "crash") { var Rc = riderOfS(e.s); logLine("Crash! #" + Rc.plate + " " + Rc.name + (e.kind === "out" ? " is out of the race." : " goes down and remounts.")); }
      }
      if (rv.is3D()) rv.hold(null);
    }
    /* the race clock's own moments of a beat race (track.js): the boards, the flags, the gate-drop pile-up, the announcers fed with the picture */
    function beatTrackEvent(e) {
      var rc = ui.rc; if (!beatOn()) return; bInit();
      var T = MX.Time, me = function (s) { return kOfS(s) >= 0; };
      switch (e.e) {
        case "timeup": logLine(T.eventLine(rc, e, nameOfSeat, me)); var tmBn = MX.Beat && MX.Beat.timeBanner ? MX.Beat.timeBanner(rc, e) : ["Time's up!", ""]; banner(tmBn[0], tmBn[1], dl(1300), "is-calm"); chips(); pushSoon(); break;
        case "twotogo": logLine(T.eventLine(rc, e, nameOfSeat, me)); banner("2 laps to go", "", dl(1100), "is-calm"); chips(); pushSoon(); break;
        case "lastlap": rv.flag("white"); H.sfx("bell"); logLine("White flag: last lap!"); banner("White flag", "Last lap", dl(1100), "is-calm", A.wflag()); chips(); pushSoon(); break;
        case "flagfall": { rv.flag("checkered"); if (!rv.is3D()) annShown("checkered", { s: e.s }); annFeed(bt.bb.flag(rc, e.t)); ui.flagged = true;
          var w = e.s, hw = w >= 0 && me(w); H.sfx(hw ? "win" : "conquer"); logLine(T.eventLine(rc, e, nameOfSeat, me)); if (w >= 0) { drawDuel(w); banner("Checkered flag", MX.Beat && MX.Beat.flagText ? MX.Beat.flagText(rc, w, nm(w)) : nm(w) + " wins", dl(1500), "is-flag", A.flag()); } chips(); renderTower({ win: w }); pushNow(); break; }
        case "down": { annFeed(bt.bb.down(rc, e.s));
          if (rc.pile && rc.pile.indexOf(e.s) >= 0 && e.k === 1 && e.t < MX.Beat.w1Of(rc.tm) && bt.pileSaid !== rc) { bt.pileSaid = rc; var all = rc.pile.map(function (x) { var Rx = riderOfS(x); return "#" + Rx.plate + " " + Rx.name; });
            banner("Trouble in turn one!", (all.length > 2 ? all.length + " riders" : listNames(all)) + (all.length > 1 ? " are" : " is") + " down in the pack", dl(1500), "is-yellow", A.yflag()); logLine("Trouble in turn one: " + listNames(all) + " down in the pack."); }
          break; }
        case "pass": if (e.pos === 1 && !e.crash) annFeed(bt.bb.lead(rc, e.a, e.d)); break;
      }
    }
    function beatLap(k) { var rc = ui.rc; if (!rc) return; bInit(); if (k > ui.lap) ui.lap = k; chips(); annFeed(bt.bb.lap(rc, k)); }
    function beatChips() {
      if (!beatOn()) return false; var rc = ui.rc, ct = rv.clock();
      var head = rc.phase === "gate" ? "On the gate · " + (rc.tm.fmt ? rc.tm.fmt.min + " min + " + plural(rc.tm.fmt.plus, "lap") : plural(rc.tm.L, "lap")) : rc.over && !ui.flagged ? "Checkered flag" : MX.Beat.clockHead(rc, ct), last = /^Last lap/.test(head), ck = /^Checkered/.test(head);
      var el = $("mxpLapC"); if (el.getAttribute("data-h") !== head) { el.setAttribute("data-h", head); el.innerHTML = (DAY.on ? esc(smCls()) + " · " : "") + (ck ? A.flag() : last ? A.wflag() : "") + esc(head); }   /* (the small race says its class, as on the solo page: "125 West · Lap 1 of 8") */
      el.classList.toggle("is-white", last);
      $("mxpHsC").innerHTML = ui.hs != null ? "Holeshot: " + esc(nm(ui.hs)) : "";
      var yon = !rc.over && rc.phase !== "gate" && rv.ok && rv.yellowOn();
      $("mxpYelC").innerHTML = yon ? A.yflag() + "Yellow flag" : ""; $("mxpYelC").classList.toggle("is-yellow", !!yon);
      $("mxpFieldC").textContent = fieldWords();
      return true;
    }
    rv.onLive(function (on) { if (on && beatOn() && ui.rc && ui.rc.phase !== "gate") rv.noHold(true); if (beatOn() && ui.ph === "race") pushNow(); });   /* the TV's clock stops or starts: every phone's ring freezes / goes on with it (a beat race whose clock has run never waits for the picture again) */

    /* ---------- the events of a batch, in order (mxwar/game.js animEvent, on this screen) ---------- */
    async function playEvents(evs, cut) {
      for (var i = 0; i < evs.length; i++) { if (!H.live() || (cut && cut())) return; var e = evs[i]; stats.events[e.e] = (stats.events[e.e] || 0) + 1; try { await animEvent(e); } catch (x) { stats.errors.push(String(x && x.message || x)); } }
    }
    function bestOf(cards) { var rc = ui.rc, best = -1, out = []; cards.forEach(function (x) { var v = RC.val(rc, x.c); if (v > best) { best = v; out = [x.s]; } else if (v === best) out.push(x.s); }); return out; }
    async function animEvent(e) {
      var rc = ui.rc; if (!rc) return;
      switch (e.e) {
        case "gate": {
          if (beatOn()) { rv.noHold(true); rv.drop(rc.o.len); }   /* mxbeat: the riders leave as the gate drops (the CEO's addendum); no 3D hold after it */
          H.sfx("jail"); logLine("The gate drops!");
          var gt = $("mxpGate"), du = $("mxpDust");
          if (!reduced() && gt.animate) {
            try { gt.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-84deg)" }], { duration: sp(320), easing: "cubic-bezier(.55,0,.85,.35)", fill: "forwards" }); } catch (x) { }
            try { du.animate([{ opacity: 0, transform: "translateX(0)" }, { opacity: .95, offset: .3 }, { opacity: 0, transform: "translateX(30%)" }], { duration: sp(900), easing: "ease-out" }); } catch (x) { }
            await wait(340);
          }
          gt.style.display = "none"; if (gt.getAnimations) gt.getAnimations().forEach(function (a) { a.cancel(); });
          ui.lap = 1; if (!beatOn()) rv.drop(rc.o.len); chips(); drawDuel(); pushNow();
          await wait(250); return;
        }
        case "acted": return;
        case "reveal": {
          if (e.w === 0) {
            ui.lapAt = Date.now(); ui.lastWin = null; ui.war = null; ui.warCards = {}; pipNote(null); rv.hold(null);
            e.cards.forEach(function (x) { ui.lastCards[x.s] = x.c; disp.cnt[x.s] = Math.max(0, disp.cnt[x.s] - 1); });
            stats.laps++;   /* (brief 59, the CEO 2026-12-21: the cards go quiet: no card, discard, coin, slide or tick on a hand) */
            drawDuel(null);
            var best = bestOf(e.cards), topEl = $("mxpDuel").querySelector(".mx-card");
            renderTower(null);
            if (topEl) await flipEl(topEl, ui.lastCards[best[0]], sp(360), false);
            await wait(best.length > 1 ? 260 : 200);
          } else {
            e.cards.forEach(function (x) { disp.cnt[x.s] = Math.max(0, disp.cnt[x.s] - (x.down + (x.held ? 0 : 1))); ui.lastCards[x.s] = x.c; var w = ui.warCards[x.s] || (ui.warCards[x.s] = { n: e.w, down: 0, up: null }); w.n = e.w; w.down += x.down; w.up = x.c; });
            for (var d = 0; d < 3; d++) { var any = false; e.cards.forEach(function (x) { var col = colOf(x.s); if (col && d < x.down) { addBack(col, d); any = true; } }); if (any) { await wait(150); } }
            renderTower({ fight: e.cards.map(function (x) { return x.s; }) }); pushSoon();
            await wait(220);
            var steps = []; e.cards.forEach(function (x) { var col = colOf(x.s); if (col && !x.held) { var top = col.querySelector(".mxp-fight__pile .is-top"); if (top) steps.push(flipEl(top, x.c, sp(420), true)); } });
            await Promise.all(steps); await wait(260);
          }
          return;
        }
        case "war": {
          stats.wars++; H.sfx("cannon"); flash();
          var tiedR = e.tied.length && ui.lastCards[e.tied[0]] != null ? A.info(ui.lastCards[e.tied[0]]).r : 0;
          ui.war = { n: e.n, seats: e.seats.slice(), tied: e.tied.slice() };
          drawWar(e.seats, true); renderTower({ fight: e.seats }); pushNow();
          if (rv.is3D()) { rv.hold({ war: e.seats }); banner(e.n === 1 ? "War!" : e.n === 2 ? "Double war!" : e.n === 3 ? "Triple war!" : warWordP(e.n) + "!", e.n === 1 ? "Card event · the winner gains time" : e.n === 2 ? "The loser crashes and remounts" : "The loser crashes out", dl(1300), "is-war"); }
          await pipNote(e.n === 1 ? "War!" : e.n === 2 ? "Double war!|crash, remount" : e.n === 3 ? "Triple war!|crash out" : warWordP(e.n) + "!|crash out", e.n > 1 ? 900 : 850, e.n > 1);
          return;
        }
        case "kitty": logLine(nm(e.s) + " also takes " + plural(e.n, "left-over card") + "."); return;
        case "crash": {
          stats.crashes++; var Rc = riderOfS(e.s);
          if (e.kind === "out") disp.cnt[e.s] = 0;
          ui.crashQ.push({ s: e.s, kind: e.kind, depth: e.depth });
          if (modelOn()) { var wc0 = ui.warCards[e.s]; if (wc0) wc0.lost = e.kind; renderTower({ fight: [e.s] }); pushSoon(); return; }   /* mxtime: the bike goes down on the clock (onTrackEvent) */
          rv.crash(e.s, e.kind); annShown("crash", { s: e.s });
          H.sfx(e.kind === "out" ? "lose" : "bump");
          logLine("Crash! #" + Rc.plate + " " + Rc.name + (e.kind === "out" ? " is out of the race." : " goes down and remounts."));
          var wc = ui.warCards[e.s]; if (wc) wc.lost = e.kind;
          renderTower({ fight: [e.s] }); trackSync(); pushSoon();
          return;
        }
        case "crashCards": disp.cnt[e.s] += e.n; logLine(nm(e.s) + " takes the " + plural(e.n, "card") + " the crashed rider held."); renderTower(null); trackSync(); return;
        case "yellow": {
          var q = ui.crashQ; ui.crashQ = [];
          if (modelOn()) { chips(); return; }   /* mxtime: the flag comes out on the clock (onTrackEvent) */
          rv.yellow(e.lap, e.s, e.sector); chips();
          if (!q.length) return;
          stats.yellows++;
          var outN = q.filter(function (x) { return x.kind === "out"; }).length, who = q.map(function (x) { var R = riderOfS(x.s); return "#" + R.plate + " " + R.name; });
          logLine("Yellow flag: no passing there until the end of lap " + e.lap + ".");
          pushSoon();
          await banner("Yellow flag", (who.length > 2 ? who.length + " riders" : listNames(who)) + (outN ? (who.length > 1 ? " are" : " is") + " out of the race" : (who.length > 1 ? " go down and remount" : " goes down and remounts")) + " · no passing there", dl(1500), "is-yellow", A.yflag());
          return;
        }
        case "dnf": if (e.why === "crash") renderTower(null); return;
        case "short": e.seats.forEach(function (s) { disp.cnt[s] = 0; }); logLine(whoList(e.seats) + (e.seats.length > 1 ? " don't" : " doesn't") + " have enough cards for the war."); return;
        case "deadlock": rv.lap(ui.lap, rc.o.len); logLine(whoList(e.seats) + " tie with their last cards: " + plural(e.n, "card") + " set aside."); await banner("Dead heat", plural(e.n, "card") + " set aside", dl(800), "is-calm"); return;
        case "win": {
          disp.cnt[e.s] += e.n; ui.lastWin = e.s;
          var me = kOfS(e.s) >= 0;
          if (e.war) {
            var col = colOf(e.s); if (col) col.classList.add("is-win");
            Array.prototype.forEach.call($("mxpWar").querySelectorAll(".mxp-fight"), function (x) { if (x !== col) x.classList.add("is-lose"); });
            Object.keys(ui.warCards).forEach(function (s) { ui.warCards[s].won = +s === e.s; });
            var bl = null; try { bl = BR && BR.react(G, e); } catch (x) { } logLine(bl || nm(e.s) + " wins the war and " + plural(e.n, "card") + ".");
          } else {
            var tc = $("mxpDuel").querySelector(".mx-card"); if (tc) tc.classList.add("is-win");
            var dw = $("mxpDuel").querySelector(".mxp-dwho"); if (dw) dw.innerHTML = "<em>Top card</em><span>" + plateHTML(riderOfS(e.s)) + '<span class="mxp-sn">' + esc(nm(e.s)) + "</span></span>";
          }
          /* (quiet: no coin, slide or tick on a battle's result) */
          ui.order = RC.standings(rc).map(function (r) { return r.s; });
          renderTower({ win: e.s }); trackSync(); rv.lap(ui.lap, rc.o.len);
          await wait(e.war ? 520 : 300); return;
        }
        case "holeshot": {
          stats.holeshots++;
          var hl = null; try { hl = BR && BR.react(G, e); } catch (x) { }
          var R = riderOfS(e.s);
          if (rv.is3D()) { var hsS = e.s, rcH = rc; seenHs(12000).then(function () { if (!H.live() || ui.rc !== rcH || skipQ) return; ui.hs = hsS; chips(); H.sfx("bell"); logLine(hl || "Holeshot: " + nm(hsS) + "!"); pushSoon(); banner("Holeshot!", "#" + R.plate + " " + R.name + (R.bike ? " · " + R.bike : ""), dl(1100), "is-calm"); }); return; }   /* 3D: as the leader takes turn 1 on the picture (it calls the announcers itself) */
          ui.hs = e.s; chips(); H.sfx("bell"); annShown("holeshot", { s: e.s });
          logLine(hl || "Holeshot: " + nm(e.s) + "!");
          pushSoon();
          await banner("Holeshot!", "#" + R.plate + " " + R.name + (R.bike ? " · " + R.bike : ""), dl(1100), "is-calm"); return;
        }
        case "out": e.seats.forEach(function (s) { disp.cnt[s] = 0; }); logLine(whoList(e.seats) + (e.seats.length > 1 ? " are" : " is") + " out of the race."); if (e.seats.length === 1) say(e); renderTower(null); trackSync(); return;
        case "lead": say(e); return;
        case "next": {
          if (rv.ok && rv.ready() >= 0) return;   /* riding: the leader's own lap moves the counter and brings the white flag (leaderLap) */
          ui.lap = e.b; chips();
          if (e.b === rc.o.len && rc.o.len > 1 && ui.white !== raceKey()) { ui.white = raceKey(); rv.flag("white"); H.sfx("bell"); logLine("White flag: last lap!"); await banner("White flag", "Last lap · " + e.b + " of " + rc.o.len, dl(900), "is-calm", A.wflag()); }
          return;
        }
        case "flag": {
          /* the last lap's cards turned as it started: the field rides it out and the flag falls as the leader crosses the line */
          if (!skipQ) {
            status("Last lap: the riders ride to the flag.");
            for (var gi = 0; gi < 4800; gi++) { if (!H.live() || skipQ) break; if (rv.holding()) { await raw(250); continue; } var ms = rv.ok && rv.ready() >= 0 ? rv.untilLine(e.b) : ui.lapAt ? ui.lapAt + lapMs() - Date.now() : 0; if (ms <= 0) break; await raw(Math.min(ms, 250)); }   /* (holding: the 3D picture is getting ready and the clock waits with it) */
          }
          ui.lap = Math.min(e.b, rc.o.len); rv.lap(e.b, rc.o.len); rv.flag("checkered"); if (!rv.is3D()) annShown("checkered", { s: e.order[0] });   /* (3D: the picture calls it as the winner crosses the line) */
          var w = e.order[0], hw = kOfS(w) >= 0;
          ui.order = e.order.slice(); chips(); renderTower({ win: w }); drawDuel(w);
          /* [bcast] the checkered fanfare (MX War Theme) on a Main or the round's last race; a heat keeps today's effect */ bcFlag(hw ? "win" : "conquer"); /* [/bcast] */ pushNow();
          await banner("Checkered flag", nm(w) + " wins", dl(1500), "is-flag", A.flag());
          return;
        }
        case "raceDone": { ui.lastDone = e; try { if (MX.Show && MX.Show.prepare) MX.Show.prepare(G); if (MX.ShowUI && MX.ShowUI.warm) MX.ShowUI.warm(G, rv.view ? rv.view() : null); } catch (x) { }   /* number 14: the scan for the highlights runs while the riders come in */ var rl = null; try { rl = BR && BR.react(G, e); } catch (x) { } logLine(rl ? rl + " (" + e.label + ")" : (G.riders[e.order[0]] || {}).name + " wins " + e.label + "."); return; }
        case "roundDone": ui.pendRound = e; return;
        case "seasonOver": ui.pendSeason = e; return;
      }
    }

    /* brief 120: a beat race picked up again: its lap and its flag are the model's at the race clock (as the solo page: game.js bFlagNow), never the count of the hands; the words of its clock ("12:34 + 2 laps") */
    function beatBack(rc) {
      var t = rv.clock(), tm = rc.tm, k = 0, l, f; for (;;) { l = MX.Beat.leaderLine(rc, k + 1); if (l == null || l > t) break; k++; }
      ui.lap = Math.max(1, Math.min(k + 1, tm.L || k + 1)); f = tm.flag != null && t >= tm.flag ? "checkered" : tm.white != null && t >= tm.white ? "white" : null;
      ui.white = f ? raceKey() : null; ui.flagged = f === "checkered"; rv.flag(f); chips(); return MX.Beat.clockHead(rc, t);
    }
    /* ---------- a race: the gate, the laps, the flag ---------- */
    async function raceShow() {
      var rc = G.race; ui.noShow = false; ui.rmap = G.rmap.slice(); ui.cal = G.cal[G.ri]; ui.rc = rc; ui.label = raceLabel(); ui.rnum = G.ri; ui.rkey = G.rkey; ui.hs = rc.hs >= 0 ? rc.hs : null; ui.lastCards = {}; ui.war = null; ui.warCards = {}; ui.lastWin = null; ui.lapAt = 0; ui.lastDone = null; ui.crashQ = []; skipQ = false; disp = null;
      ui.order = RC.standings(rc).map(function (r) { return r.s; }); ui.lap = rc.phase === "gate" ? 0 : Math.min(rc.battle + 1, rc.o.len); ui.need = []; ui.intents = {};
      if (rc.lastLap && rc.lastLap.c) Object.keys(rc.lastLap.c).forEach(function (s) { ui.lastCards[s] = rc.lastLap.c[s]; });
      hidePanel(); ui.ph = rc.phase === "gate" ? "gate" : "race"; ui.pinfo = null; stats.races++; fullSync();
      /* [bcast] no music from the gate to the flag (the booth runs the start procedure; engines and the booth only) */ if (BCM) BCM.at("race"); /* [/bcast] */
      head(); renderTower(null); layoutTower(); setupRace(); chips();
      if (rc.phase === "war" && rc.part && rc.part.length) { ui.war = { n: rc.warN, seats: rc.part.slice(), tied: [] }; drawWar(rc.part, false); } else { $("mxpWar").innerHTML = ""; pipNote(null); drawDuel(); }
      var hold0 = $("mxp") && $("mxp").querySelector(".mxp-v3hold__t"); if (hold0) hold0.textContent = rc.phase === "gate" ? "The riders roll up to the gate" : "Back to the race";   /* brief 120: the card while the 3D picture loads */
      pushNow();
      /* number 14: one programme: first the place from the air (outdoors, once a round), then the show with the riders, then the gate; one press anywhere in it leads to the gate */
      ui.toGate = false; if (rc.phase === "gate") { var nf = FLY.n; skipGate = false; try { await flyShow(); } catch (e) { FLY.on = false; rv.flightStop("error"); try { flyCap(null); booth.flightEnd(true); } catch (x) { } } if (!H.live()) return null; var flown = FLY.n > nf; if (skipGate || flown && FLY.over === "skip") { ui.preShowDue = false; ui.toGate = true; } }   /* (skipGate: OK while the picture was still loading) */
      if (rc.phase === "gate" && ui.preShowDue) { ui.preShowDue = false; try { var w4 = Date.now(); while (rv.holding && rv.holding() && H.live() && Date.now() - w4 < 20000) await raw(150); if (await tvShow("pre", flown) === "skip") ui.toGate = true; } catch (e) { stats.errors.push("pre show: " + (e && e.message || e)); } if (!H.live()) return null; }
      if (rc.phase === "gate") await gateShow();
      else { var wb = "lap " + ui.lap + " of " + rc.o.len; if (beatOn()) wb = beatBack(rc);
        annFeed([]);   /* (2026-12-28: the booth knows the race that goes on and calls it at once, not only after the next lap) */
        status("Welcome back: " + ui.label + ", " + wb.charAt(0).toLowerCase() + wb.slice(1)); await banner("Welcome back", ui.label + " · " + wb, dl(1400), "is-calm"); }
      var fails = 0;
      while (H.live() && !rc.over) {
        if (skipQ) {
          skipQ = false; ui.ph = "race"; ui.noShow = true;   /* (skipped to the finish: no picture of it, so no show) */
          var ev = beatOn() && S.simRaceAsync ? await S.simRaceAsync(G) : S.simRace(G); if (!H.live()) return null; try { if (BR) BR.observe(G, ev); } catch (e) { } annFeed(ev); save();   /* (mxbeat: a beat race runs to the flag in short slices: the TV stays live) */
          ui.order = RC.standings(rc).map(function (r) { return r.s; }); ui.lap = rc.o.len; disp = null; renderTower(null); chips(); rv.flag("checkered");
          await playEvents(ev.filter(function (e) { return e.e === "raceDone" || e.e === "roundDone" || e.e === "seasonOver"; }));
          var w = ui.order[0]; drawDuel(w); await banner("Checkered flag", nm(w) + " wins (skipped to the finish)", dl(1300), "is-flag", A.flag());
          break;
        }
        try { if (beatOn()) await beatStep(); else await lapStep(); }   /* mxbeat: a beat race locks on the TV's race clock */
        catch (x) { stats.errors.push("lap: " + (x && x.message || x)); try { console.warn("mxwar party: a lap failed", x); } catch (y) { } if (++fails > 2) skipQ = true; else await wait(400); }
      }
      if (!H.live()) return null;
      $("mxpSkip").hidden = true; closeSkipSheet();
      return ui.lastDone;
    }
    /* "Skip to the finish" asks on a sheet (as the phone game does: a real-length race is long, one press must not throw it away):
       Keep watching is the main button; Back or the scrim closes it. Without BGUI.sheet it falls back to a second press. */
    function skipNow() { if (!ui.rc || ui.rc.over || ui.ph === "panel" || ui.ph === "signup") return; ui.skipArm = 0; skipQ = true; $("mxpSkip").textContent = "Skipping..."; status("Skipping to the finish..."); }
    function closeSkipSheet() { var B = window.BGUI, el = document.getElementById("mxpSkipSheet"); if (!el) return; try { if (B && B.sheet && B.sheet.isOpen(el)) B.sheet.close(el); } catch (e) { } if (el.parentNode) el.parentNode.removeChild(el); }
    /* the audit: a timed race says what its own clock says ("9:43 + 1 lap to go"), the question used to count laps of a different count ("2 laps to go" ten minutes from the flag) */
    function beatLeft(rc) { try { if (!beatOn()) return ""; var h = MX.Beat.clockHead(rc, rv.clock()); return /^\d/.test(h) ? h + " to go" : /^Last lap/.test(h) ? "The last lap" : ""; } catch (e) { return ""; } }
    function openSkipSheet() {
      var B = window.BGUI, rc = ui.rc; if (!B || !B.sheet || !rc) return false;
      closeSkipSheet();
      var el = document.createElement("section"); el.className = "bg-sheet ps-rj"; el.id = "mxpSkipSheet"; el.setAttribute("aria-labelledby", "mxpSkipT"); document.body.appendChild(el);
      var c = cal(), left = Math.max(0, rc.o.len - rc.battle), mine = rc.r.some(function (p, s) { return riderOfS(s).kind === "human"; });
      el.innerHTML = '<div class="bg-sheet__grip" aria-hidden="true"></div><div class="bg-sheet__head"><div><span class="bg-eyebrow">' + esc((c.city || c.venue) + " · " + ui.label) + '</span><h2 class="bg-sheet__title" id="mxpSkipT">Skip to the finish?</h2>' +
        '<p class="bg-sheet__sub">' + (rc.phase === "gate" ? "The whole race" : beatLeft(rc) || plural(left, "lap") + " to go") + ". The race is decided at once" + (mine ? ", your rides too" : "") + ", and everyone sees the result.</p></div></div>" +
        '<div class="pm-acts"><button type="button" class="bg-btn bg-btn--primary bg-btn--lg" id="mxpSkipNo" data-autofocus>Keep watching</button><button type="button" class="bg-btn bg-btn--secondary bg-btn--lg" id="mxpSkipYes">Skip to the finish</button></div>';
      var close = function () { if (B.sheet.isOpen(el)) B.sheet.close(el); };
      document.getElementById("mxpSkipNo").onclick = close;
      document.getElementById("mxpSkipYes").onclick = function () { close(); skipNow(); };
      B.sheet.open(el, { dismissible: true, focus: "#mxpSkipNo" });
      return true;
    }
    $("mxpSkip").onclick = function () {
      var rc = ui.rc; if (!rc || rc.over || ui.ph === "panel" || ui.ph === "signup") return;
      if (openSkipSheet()) return;
      if (Date.now() - ui.skipArm > 4000) { ui.skipArm = Date.now(); $("mxpSkip").textContent = "Press again to skip"; H.toast("Skip to the finish? The rest of " + ui.label + " is decided at once. Press again to skip."); setTimeout(function () { if ($("mxpSkip")) $("mxpSkip").textContent = "Skip to the finish"; }, 4000); return; }
      skipNow();
    };

    /* ---------- the panels: sign-up, results, podium, standings (focusable buttons; a countdown picks the main one) ---------- */
    var panelRes = null;
    /* the next race's 3D world (the course, the stadium, the track) is built while a panel shows (rv.prepare: short tasks), so the next gate only adds the riders */
    var prepT = 0;
    function prepNext() {
      clearTimeout(prepT);
      prepT = setTimeout(function () {
        if (!G || G.over || ui.rc || !H.live()) return;
        var nx = null; try { nx = S.next(G); } catch (e) { nx = null; } if (!nx || nx.t !== "race") return;
        var c = G.cal[Math.min(G.ri, G.cal.length - 1)];
        rv.prepare({ series: G.series, year: G.year, round: c.n || (G.ri + 1), cal: c, lapT: nx.lapS || lapMs() / 1000, rl: S.rlOf(G) });
      }, 1500);
    }
    function hidePanel() { stopCountdown(); var p = $("mxpPanel"); if (p) { p.hidden = true; p.innerHTML = ""; } if ($("mxp")) $("mxp").classList.remove("is-panel"); panelRes = null; }
    function stopCountdown() { if (!panelT) return; clearInterval(panelT); panelT = 0; var b = $("mxpPanel") && $("mxpPanel").querySelector("[data-cd]"); if (b) { var s = b.querySelector("small"); if (s) s.textContent = b.getAttribute("data-sub") || ""; } }
    function panel(o) {
      stopCountdown();
      /* [bcast] */ bcPanel(o.kind); /* [/bcast] */
      var p = $("mxpPanel"); ui.ph = o.ph || "panel"; ui.pinfo = o.info || null; ui.rc = o.keepRace ? ui.rc : null; stats.panels.push(o.kind);
      if (G && !o.stay) { where = { k: o.kind, sim: o.sim ? 1 : 0 }; save(); }   /* brief 120: every screen between two races is a place the evening can be left at (stay: a look at another list, the screen under it counts) */
      if (!o.keepRace) { rv.live(false); chips(); prepNext(); }
      p.innerHTML = '<div class="mxp-ph"><div><span class="bg-eyebrow" data-stage-text>' + esc(o.eyebrow || "") + (o.real ? ' <span class="mx-tag mx-tag--real">Real track</span>' : "") + '</span><h2 id="mxpPTitle">' + esc(o.title || "") + "</h2>" + (o.sub ? "<p>" + o.sub + "</p>" : "") + "</div>" + (o.sum || "") + "</div>" +
        '<div class="mxp-pbody" id="mxpPBody">' + (o.body || "") + "</div>" +
        '<div class="mxp-acts">' + (o.buttons || []).map(function (b, i) { return '<button type="button" class="bg-btn bg-btn--lg ' + (i === 0 ? "bg-btn--primary" : "bg-btn--secondary") + '" data-pb="' + esc(b.id) + '"' + (i === 0 && o.countdown ? ' data-cd="1"' : "") + ' data-sub="' + esc(b.sub || "") + '">' + esc(b.label) + (b.sub || (i === 0 && o.countdown) ? "<small>" + esc(b.sub || "") + "</small>" : "") + "</button>"; }).join("") + "</div>";
      p.hidden = false; p.setAttribute("data-kind", o.kind || ""); $("mxp").classList.add("is-panel"); $("mxp").classList.toggle("is-list", o.kind === "standings" || o.kind === "lineup" || o.kind === "rivals"); fullSync();
      if (H.paintIcons) H.paintIcons(p);
      fitPanel();
      head(); $("mxpSkip").hidden = true; closeSkipSheet();
      status(o.status || o.title || ""); H.hint(o.hint || "");   /* (the audit: "OK: Next: Qualifying" said it twice, the bar's own OK key already says Choose) */
      pushNow();
      return new Promise(function (res) {
        panelRes = res;
        Array.prototype.forEach.call(p.querySelectorAll("[data-pb]"), function (b) { b.onclick = function () { if (panelRes !== res) return; var id = b.getAttribute("data-pb"); if (o.onClick && o.onClick(id) === false) return; panelRes = null; stopCountdown(); res(id); }; });
        var first = p.querySelector("[data-pb]"); setTimeout(function () { if (first && first.isConnected) setFocus(first); }, 60);
        [500, 1500].forEach(function (ms) { setTimeout(function () { if (first && first.isConnected && panelRes === res && !p.contains(document.activeElement) && !sheetOpen()) setFocus(first); }, ms); });   /* a sheet that was just closed (the picks) or the race view going away gives the focus back to nothing a moment later: the remote's OK must still find the button */
        if (o.countdown && first && !reduced()) {
          var left = Math.max(5, Math.round(dl(o.countdown) / 1000));
          var tick = function () { var sm = first.querySelector("small"); if (sm) sm.textContent = (first.getAttribute("data-sub") ? first.getAttribute("data-sub") + " · " : "") + "in\u00a0" + left + "\u00a0s"; };   /* (the button never breaks "in 88 s" over two lines) */
          tick(); fitPanel();   /* (2026-12-29: "in 20 s" makes the first button wider, the second one goes to a row of its own and the lists have less room: they are fitted again, the heats of Houston showed 7 and a half rows of 10) */
          panelT = setInterval(function () { if (!H.live() || panelRes !== res) { stopCountdown(); return; } if (document.hidden) return; left--;
            if (left <= 0 && left > -10 && o.hold && o.hold()) { var sm = first.querySelector("small"); if (sm) sm.textContent = first.getAttribute("data-sub") || ""; return; }   /* fix61: its time is up, but a line is still to be said over it (10 s at most) */
            tick(); if (left <= 0) { stopCountdown(); first.click(); } }, 1000);
        } else if (o.countdown && first) {
          var more = 0, due = function () { if (!H.live() || panelRes !== res) { stopCountdown(); return; } if (more < 10 && o.hold && o.hold()) { if (!more++) { clearInterval(panelT); panelT = setInterval(due, 1000); } return; } stopCountdown(); first.click(); };
          panelT = setInterval(due, dl(o.countdown));
        }
      });
    }
    /* (2026-12-29: is a name cut? art.js measures the text to a fraction of a pixel: "Jeremy McGrath" on the fantasy panel was drawn "Jeremy McGra..." and counted as whole) */
    function cutW(n) { return A.cut ? A.cut(n) : n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 0.5; }
    /* lists in the panel: as many rows as fit (the rows' height from the room), in 1-3 columns */
    function fitPanel() {
      var body = $("mxpPBody"); if (!body) return; var rem = remPx(); fitRiv();   /* (fitRiv, brief 95 B: the rivals' names, before the room under them is measured) */
      if (body.querySelector("[data-lu]")) { fitLineup(); return; }
      { var rs0 = body.querySelector(".mxp-rvs"); if (rs0) { rs0.style.display = ""; if (rs0.parentNode.classList.contains("is-alone")) { rs0.parentNode.classList.remove("is-alone"); var ol0 = rs0.parentNode.querySelector(".mxp-res[data-cols]"); if (ol0) ol0.setAttribute("data-cols", "2"); } var cs0 = [].slice.call(rs0.querySelectorAll(".mxp-rv")); cs0.forEach(function (x) { x.hidden = false; x.style.display = ""; x.classList.remove("is-short"); });
        var ac0 = $("mxpPanel").querySelector(".mxp-acts"), over0 = function () { if (rs0.scrollHeight > rs0.clientHeight + 1) return true; var a = ac0 ? ac0.getBoundingClientRect() : null, l = cs0[cs0.length - 1], lr = l ? l.getBoundingClientRect() : null; return !!(a && lr && a.height > 1 && a.top > rs0.getBoundingClientRect().top && lr.bottom > a.top - rem * .4); };   /* (2026-12-29: the buttons sit over the bottom of the body: on the rider card they covered the second duel and the first one's last row) */
        while (cs0.length > 1 && over0()) cs0.pop().style.display = "none";
        if (cs0.length && over0()) cs0[0].classList.add("is-short");
        if (over0()) { if (cs0.length) cs0[0].classList.remove("is-short"); rs0.style.display = "none"; rs0.parentNode.classList.add("is-alone"); var ol1 = rs0.parentNode.querySelector(".mxp-res[data-cols]"); if (ol1) ol1.setAttribute("data-cols", "3"); } } }   /* (2026-12-29: the first panel of 1999 cut its only rivalry through the sentence, under the long carry-over: a box that cannot hold one card stays away; All rivalries and the phones have it) */   /* (brief 95 B: as many rivalries as fit) */
      Array.prototype.forEach.call(body.querySelectorAll(".mxp-res"), function (ol) {
        [].slice.call(ol.querySelectorAll("li[data-more]")).forEach(function (x) { ol.removeChild(x); });   /* (the mark of an earlier fit) */
        var rowsN = ol.children.length; if (!rowsN) return;
        var room = (ol.getAttribute("data-room") ? +ol.getAttribute("data-room") * body.clientHeight : body.clientHeight) - 2;
        var acts = $("mxpPanel").querySelector(".mxp-acts"); if (acts) { var ar = acts.getBoundingClientRect(), orr = ol.getBoundingClientRect(); if (ar.height > 1 && ar.top > orr.top) room = Math.min(room, Math.floor(ar.top - orr.top - rem * .9)); }   /* (the buttons sit over the bottom of the body: the rows end above them) */
        if (ol.parentNode && ol.parentNode.classList.contains("mxp-podwrap")) room -= Math.round(rem * 1.5);   /* (the final standings sit centred beside the podium: their box is taller than the room it is drawn in) */
        var maxCols = +(ol.getAttribute("data-cols") || 3), rh = rem * (body.querySelector(".mxp-res") && $("mxpPanel").getAttribute("data-kind") === "results" ? 1.38 : 1.45), cols = 1;   /* (the audit: 20 riders in two columns missed by a pixel and became three columns of initials) */   /* (the audit: two columns whenever 20 riders can be read in them: a third column cut the names to initials) */
        while (cols < maxCols && Math.ceil(rowsN / cols) * (rh + rem * .12) > room) cols++;
        var per = Math.ceil(rowsN / cols);
        rh = clamp(Math.floor((room - (per - 1) * rem * .12) / per), Math.round(rem * 1.35), Math.round(rem * 2));
        var cap = Math.max(3, Math.floor((room + rem * .12) / (rh + rem * .12))), kids = ol.children;   /* (the 15 px rows: a row that would be cut in half under the buttons is left out whole) */
        for (var q = 0; q < kids.length; q++) kids[q].style.display = "";
        if (per > cap) { per = cap; var keep = per * cols - 1, nMore = kids.length - keep; for (q = keep; q < kids.length; q++) kids[q].style.display = "none";
          var mo = document.createElement("li"); mo.className = "is-sep is-more"; mo.setAttribute("data-more", "1"); mo.textContent = "and " + nMore + " more"; ol.appendChild(mo); }   /* (2026-12-29: "16 rounds" over a calendar of 9, and nothing said that 7 more follow: the last place says it) */
        ol.style.setProperty("--cols", String(cols)); ol.style.setProperty("--rows", String(per)); ol.style.setProperty("--rh", rh + "px");
      });
      /* mxfix1: on the results and the podium a name its row would cut takes the condensed face first, then the first name as an initial ("A. Pocorobba Jr.",
         the whole name in the title), as the phone game's fitCond does; one that still does not fit keeps its ellipsis */
      var kind = $("mxpPanel").getAttribute("data-kind");
      if (kind === "season" && body.querySelector(".mxp-rvs")) Array.prototype.forEach.call(body.querySelectorAll(".mxp-rn"), function (n) { n.classList.remove("is-cond"); if (cutW(n)) n.classList.add("is-cond"); });   /* (brief 95 B: the calendar beside the rivalries: a long place takes the condensed face) */
      if (kind === "results" || kind === "podium" || kind === "final" || kind === "standings" || kind === "fantasy") Array.prototype.forEach.call(body.querySelectorAll(".mxp-rn"), function (n) {
        var t = n.firstChild, cut = function () { return cutW(n); };
        if (t && t.nodeType === 3 && n.hasAttribute("data-full")) { t.nodeValue = n.getAttribute("data-full"); n.removeAttribute("data-full"); n.removeAttribute("title"); }
        n.classList.remove("is-cond"); if (n.parentNode) n.parentNode.classList.remove("is-tight"); if (!cut()) return;
        n.classList.add("is-cond"); if (!cut() || !t || t.nodeType !== 3 || !A.initialName) return;
        var full = t.nodeValue, k = full.indexOf(" ("), head = k >= 0 ? full.slice(0, k) : full.replace(/\s+$/, ""), ini = A.initialName(head) + full.slice(head.length);
        if (ini !== full) { n.setAttribute("data-full", full); n.setAttribute("title", full.trim()); t.nodeValue = ini; }
        var ot = cut() && n.parentNode ? n.parentNode.querySelector(".mxp-out") : null, om = ot && /^out, back at round (\d+)$/.exec(ot.textContent); if (om) ot.textContent = "back at round " + om[1];   /* (the name keeps its room: the standings showed "J. Co..." beside "out, back at round 3") */
        if (cut() && n.parentNode) n.parentNode.classList.add("is-tight");   /* (then slimmer tags beside the name, and the last name alone: 40 riders outdoors showed "B. He..." and "J. Rodri..." beside "crashed") */
        if (cut() && A.shortName && n.hasAttribute("data-full")) t.nodeValue = A.shortName(head) + full.slice(head.length);
      });
      /* review fix: measured again once the condensed face (mxwar/assets/fonts/) has loaded: a fallback face measured first can take an initial for nothing */
      if ((kind === "results" || kind === "podium" || kind === "final" || kind === "standings") && document.fonts && document.fonts.load) try {
        var need = ['600 1em "MXW Barlow Condensed"', '700 1em "MXW Barlow Condensed"'].filter(function (c) { return !document.fonts.check(c); });
        if (need.length) Promise.all(need.map(function (c) { return document.fonts.load(c); })).then(function () { if ($("mxpPBody") === body && body.isConnected) fitPanel(); }, function () {});
      } catch (e) {}
    }
    /* number 9: a rider who is out for the next round (season sheet, gate list) */
    function outTagTV(id) { var I = MX.Injury, o = I && I.on(G) ? I.outOf(G, id) : null; return o ? '<span class="mxp-out">' + esc(I.outText(o)) + "</span>" : ""; }
    function outPlain() { var I = MX.Injury, L = I && I.on(G) ? I.outList(G) : []; return L.length ? "Out: " + L.slice(0, 3).map(function (o) { return G.riders[o.id].name + " (" + (o.back ? "back at round " + o.back : "out for the season") + ")"; }).join(", ") + (L.length > 3 ? " and " + (L.length - 3) + " more" : "") + "." : ""; }   /* (the same for the phones' one line) */
    function outLineTV() { var I = MX.Injury, L = I && I.on(G) ? I.outList(G) : []; if (!L.length) return ""; return '<p class="mxp-out2">Out: ' + L.slice(0, 6).map(function (o) { return esc(G.riders[o.id].name) + " (" + (o.back ? "back at round " + o.back : "out for the season") + ")"; }).join(", ") + (L.length > 6 ? " and " + (L.length - 6) + " more" : "") + ".</p>"; }
    function resLi(id, place, extra) { var R = G.riders[id], k = kOfId(id); return '<li class="' + (k >= 0 ? "is-me" : "") + '"' + (k >= 0 ? ' style="--seat:' + hex(k) + '"' : "") + '><span class="mxp-rp">' + place + "</span>" + plateHTML(R) + '<span class="mxp-rn">' + nameHTML(R) + "</span>" + (extra && extra.indexOf("mxp-rx") >= 0 ? outTagTV(id) : "") + (extra || "") + "</li>"; }
    /* the results and the standings on every phone too (the owner: the TV shows the race, "all the other information ... on everybody's phone"): place, plate, name, the row's last words */
    function phRows(list, right) { return list.map(function (x) { if (x.sep) return null; var R = G.riders[x.id], k = kOfId(x.id); return { p: x.p, pl: R.plate, mk: A.mk(R.bike), nm: R.name, c: k >= 0 ? SEATS[k].color : "", red: R.id === redId(), x: right(x.id, x.p, x) }; }); }
    function tagTxt(h) { return String(h || "").replace(/mxp-tag--pts">\+(\d+)</g, '">+$1 pts<').replace(/<\/span>/g, " ").replace(/<[^>]*>/g, "").replace(/\bto the /g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim(); }
    /* a long list: the rows that fit, then the table's riders below them (their real place kept) */
    function capRows(ids, max) {
      if (ids.length <= max) return ids.map(function (id, i) { return { id: id, p: i + 1 }; });
      var out = ids.slice(0, max - 1).map(function (id, i) { return { id: id, p: i + 1 }; }), shown = {}; out.forEach(function (x) { shown[x.id] = 1; });
      var mine = []; ids.forEach(function (id, i) { if (!shown[id] && kOfId(id) >= 0) mine.push({ id: id, p: i + 1 }); });
      if (mine.length) { out = out.slice(0, Math.max(1, max - 1 - mine.length)); out.push({ sep: true }); out = out.concat(mine); }
      return out;
    }
    /* a continued evening shows its results from G.last, which keeps the officials' rulings as {rl, raw, n, wr} and the fight as its record: read them as the race's own raceDone event has them
       (season.js; the rulings as a list was a TypeError that sent a whole saved evening back to the games, every time it was continued on its results) */
    function lastAsDone(L) { if (!L) return L; var o = {}, k; for (k in L) o[k] = L[k]; if (L.rough && !Array.isArray(L.rough)) o.rough = L.rough.rl && L.rough.rl.length ? L.rough.rl : null; if (L.fight && !L.fight.l) o.fight = { key: L.fight.key, l: L.fight.rule && L.fight.rule.l || [], at: L.fight.at }; return o; }
    function resultTags(e, id, p) {
      var t = "";   /* fix19: no cards held shown (was brief-47's tag) */
      if (e.toMain && e.toMain.indexOf(id) >= 0) t += '<span class="mxp-tag">' + (e.kind === "main" || e.kind === "moto" ? "Main" : "to the " + (roundFinals(e) === "moto" ? "motos" : "Main")) + "</span>";
      else if (e.toNext && e.toNext.indexOf(id) >= 0) t += '<span class="mxp-tag mxp-tag--next">to the ' + esc(nextStage(e)) + "</span>";
      else if (e.out && e.out.indexOf(id) >= 0) t += '<span class="mxp-tag mxp-tag--out">out</span>';
      if (e.dnf && e.dnf[id] && e.dnf[id].why === "crash") t += '<span class="mxp-tag mxp-tag--dnf">DNF lap ' + e.dnf[id].lap + "</span>";
      else if (e.crashes && e.crashes[id]) t += '<span class="mxp-tag mxp-tag--cr">' + (e.crashes[id] > 1 ? e.crashes[id] + " crashes" : "crashed") + "</span>";
      var pts = racePoints(e, p); if (pts) t += '<span class="mxp-tag mxp-tag--pts">+' + pts + "</span>";
      if (e.fight && e.fight.l) { var fq = e.fight.l.filter(function (x) { return x.id === id && x.txt; })[0]; if (fq) t += '<span class="mxp-tag mxp-tag--dnf">' + esc(fq.txt) + "</span>"; }   /* number 11: the officials' ruling after a fight */
      if (e.rough) { var rq = e.rough.filter(function (x) { return x.id === id && x.txt; })[0]; if (rq && MX.RoughUI) t += '<span class="mxp-tag mxp-tag--dnf">' + esc(MX.RoughUI.tag(rq)) + "</span>"; }   /* number 10: the officials' ruling, in plain words (rough.js) */
      return t;
    }
    function nextStage(e) { try { var F = S.calFormat(G, G.cal[e.ri]), qi = -1; F.qual.forEach(function (q, i) { if (q.kind === e.kind) qi = i; }); var nx = F.qual[qi + 1]; return nx ? nx.label : "next race"; } catch (x) { return "next race"; } }
    function roundFinals(e) { try { return S.calFormat(G, G.cal[e.ri]).finals.kind; } catch (x) { return G.formats[G.fmt].finals.kind; } }
    function racePoints(e, p) { if (e.kind !== "main" && e.kind !== "moto") return 0; var c = G.cal[e.ri]; if (!c || !c.title) return 0; var F = S.calFormat(G, c); if (F.pointsOn !== "race") return 0; return ((F.table || [])[p] || 0) * (c.mult || 1); }
    /* the next race: its label, the people in it (the phones), and what the buttons offer (watch / sim) */
    /* brief 107: a season handed on says where it came from: the number 1 plate, then the people's careers (the same words as the solo page, season.js carryWords) */
    function carryTxt() { var cw = G && G.carry ? S.carryWords(G) : null; if (!cw) return ""; var t = [cw.plate].concat(cw.swap, cw.lines.slice(0, 3)).filter(Boolean).join(" "); return t ? " " + t : ""; }
    function nextRace() {
      if (G.over) return null;
      if (!G.round) { S.startRound(G); stats.rounds++; save(); }
      var nx = S.next(G), RG = G.round, ent = RD.entrants(RG) || [];
      var phones = ent.filter(function (id) { var k = kOfId(id); return k >= 0 && H.isPhone(SEATS[k].color); }).length;
      var final = nx.kind === "main" || nx.kind === "moto", c = nx.round;
      var watch = phones > 0 || final || effOpts(cfg).others !== "sim";
      var sub = (c.city || c.venue) + " · " + plural(nx.len, "lap") + (nx.lapS ? " · about " + Math.max(1, Math.round(nx.len * nx.lapS / 60)) + " min" : "") + (phones ? " · " + plural(phones, "phone") + " in it" : " · no phones in it");
      var btns = [];
      if (watch) btns.push({ id: "watch", label: (phones || final ? "Next: " : "Watch ") + nx.label, sub: sub });
      if (!phones) btns.push({ id: "sim", label: "Sim " + nx.label, sub: watch ? "The race is decided at once" : sub });
      if (!watch) btns.reverse();
      var dd = dayDue();   /* the small class's race comes first: "Watch the 125s" or "Go to the 250s" (the small race decided at once; then the evening goes on as ever) */
      if (dd) { var bgN = dayBig(); btns = [{ id: "watch", label: "Watch the " + dd.nick, sub: dd.cls + " " + dd.label + " first, then the " + bgN }, { id: "sim", label: "Go to the " + bgN, sub: "The " + dd.nick + " race is decided at once" }]; }
      return { nx: nx, phones: phones, final: final, buttons: btns, sub: sub };
    }
    function annLeave(keep) { if (booth && booth.leave) try { booth.leave(keep || ""); } catch (e) { } }   /* brief 106: the race is over and the TV has moved on: the announcers stop at once (keep: "round" the podium, "season" the champion) */
    /* fix61: is this line of the announcers still to come, or being said right now? */
    function annWaits(ev) { try { if (!booth || !booth.callsRace()) return false; var h = booth.history(), l = h[h.length - 1]; return booth.queue().some(function (x) { return x.ev === ev; }) || !!(l && l.ev === ev && booth._inflight() > 0); } catch (e) { return false; } }
    async function goNext(choice) {
      annLeave();
      if (choice === "sim") {
        var ev = S.simRaceAsync ? await S.simRaceAsync(G) : S.simRace(G); if (!H.live()) return { done: null, simmed: true }; try { if (BR) BR.observe(G, ev); } catch (e) { } stats.simmed++; annFeed(ev);   /* (mxbeat: in short slices, the TV stays live) */
        var done = null; ev.forEach(function (e) { if (e.e === "raceDone") done = e; if (e.e === "roundDone") ui.pendRound = e; if (e.e === "seasonOver") ui.pendSeason = e; });
        where = { k: "results", sim: 1 }; save(); return { done: done, simmed: true };
      }
      var fresh0 = !G.race;
      if (!G.race) { var ev0 = S.startRace(G); annFeed(ev0); save(); FLY.arm = G.race && G.round && !G.round.done && firstDay() ? G.race : null; }
      ui.preShowDue = !!(fresh0 && G.race);   /* number 14: the show before the gate runs in raceShow, once the race screen and the 3D gate are up (the pictures of the show are the live 3D gate) */
      /* number 14: the show before the gate (a race picked up again has none): the race event opens the show; brief 118: the flight once a round, before its first gate */
      var d2 = await raceShow(); return { done: d2, simmed: false };
    }
    /* mxfix1: the results line says a table player's win like a win ("Ann wins Moto 2!") and a podium like a podium, as the phone game does */
    function resultLine(e) {
      var fin = e.kind === "main" || e.kind === "moto", wid = e.order[0], won = kOfId(wid) >= 0;
      var mine = e.order.map(function (id, i) { return kOfId(id) >= 0 && i > 0 ? G.riders[id].name + " " + ord(i + 1) + (fin && i < 3 ? " (podium)" : "") : null; }).filter(Boolean);
      var t = G.riders[wid].name + (won ? " wins " + e.label + "!" : " wins") + (mine.length ? " · " + mine.join(" · ") : "");
      return won || (fin && e.order.slice(1, 3).some(function (id) { return kOfId(id) >= 0; })) ? '<b class="mxp-winline">' + esc(t) + "</b>" : esc(t);
    }
    async function resultsPanel(e, simmed, sm) {   /* sm: the small class's race of the day (G is its season): no next race, no podium of the person's night, "Now the 250s" */
      var c = G.cal[e.ri], last = G.last || {}, rt = (sm ? smCls() + " " : "") + e.label + " results";
      ui.lastRes = { label: e.label, order: e.order.slice(), city: c.city || c.venue };
      var TX = e.tm || last.tm || null, Tt = MX.Time, tmap = {}, topT = null;
      if (TX && Tt) TX.rows.forEach(function (r) { tmap[r[0]] = { laps: r[1], t: r[2], dnf: !!r[3] }; if (topT == null && !r[3]) topT = r; });
      function timeCell(id, i) { var x = tmap[id]; if (!x || !topT) return ""; if (x.dnf) return e.dnf && e.dnf[id] && e.dnf[id].why === "crash" ? "" : "DNF"; if (i === 0)   /* (a fall's DNF has its own tag, "DNF lap 1": the row said DNF twice) */ return Tt.fmtRace(x.t); var dl0 = topT[1] - x.laps; return dl0 > 0 ? "+" + dl0 + (dl0 > 1 ? " Laps" : " Lap") : Tt.fmtGap((x.t - topT[2]) / 1000); }
      var fastTxt = TX && TX.best ? "Fastest lap: #" + G.riders[TX.best.id].plate + " " + String(G.riders[TX.best.id].name || "").split(" ").pop() + " " + Tt.fmtLap(TX.best.t) + " (lap " + TX.best.k + ")" : "";
      var rowsX = capRows(e.order, 40).map(function (x) { var tc = x.sep ? "" : timeCell(x.id, x.p - 1); return x.sep ? '<li class="is-sep" aria-hidden="true">...</li>' : resLi(x.id, x.p, (tc ? '<span class="mxp-rt">' + esc(tc) + "</span>" : "") + resultTags(e, x.id, x.p - 1)); }).join("");
      var nxt = sm || ui.pendRound ? null : nextRace(), rvT = rvOn() ? MX.Rivals.after(G) : "", ijT = MX.Injury ? MX.Injury.after(G) : "";   /* brief 95 B: what the race did between two rivals */
      var btns = ui.pendRound ? [{ id: "podium", label: "The podium", sub: (c.city || c.venue) + ": 1st, 2nd and 3rd" }] : sm ? [{ id: "go", label: "Now the " + sm.now }] : nxt ? nxt.buttons : [];
      btns.push({ id: "stand", label: "Season standings" });
      for (;;) {
        var ch = await panel({ kind: "results", sim: simmed, eyebrow: roundOf(e.ri) + " · " + (c.city || c.venue) + (simmed ? " · skipped" : ""), title: rt,
          sub: resultLine(e),
          sum: (MX.RoughUI && e.rough ? MX.RoughUI.sheet(e, G, "mxp-rule") : "") + (rvT || ijT ? '<p class="mxp-rvl"' + (rvT && ijT ? ' style="-webkit-line-clamp:3"' : "") + ">" + (rvT ? "<b>Rivals:</b> " + esc(rvT) + (ijT ? " " : "") : "") + esc(ijT) + "</p>" : "") /* (one box for the rivals and the injury news: in two boxes they stood on the same spot, one over the other) */ + '<div class="mxp-sum"><span class="mxp-chip is-hot">Holeshot: ' + esc(e.hs != null ? G.riders[e.hs].name : "none") + '</span>' + (TX && topT ? "" : '<span class="mxp-chip">' + plural(last.battles || 0, "lap") + "</span>") + (fastTxt ? '<span class="mxp-chip">' + esc(fastTxt) + "</span>" : "") + "</div>" + fightP(),
          body: '<ol class="mxp-res" aria-label="Results">' + rowsX + "</ol>", buttons: btns, countdown: 20000,
          info: { kind: "results", title: rt, res: resultsFor(e), rows: phRows(capRows(e.order, 22), function (id, p) { return (timeCell(id, p - 1) + " " + tagTxt(resultTags(e, id, p - 1))).trim(); }) } });   /* (resultTags counts places from 0, as the TV's rows: the phones showed every rider the points of the place behind him) */
        if (ch !== "stand") { annLeave(ui.pendRound && !sm ? "round" : ""); return ch; }   /* brief 106: the results are closed: nothing more is said about that race */
        await standingsPanel(false);
      }
    }
    function resultsFor(e) { var out = {}; e.order.forEach(function (id, i) { var k = kOfId(id); if (k >= 0) { var tg = e.toMain && e.toMain.indexOf(id) >= 0 ? (e.kind === "main" || e.kind === "moto" ? "" : "to the " + (roundFinals(e) === "moto" ? "motos" : "Main")) : e.toNext && e.toNext.indexOf(id) >= 0 ? "to the " + nextStage(e) : e.out && e.out.indexOf(id) >= 0 ? "out of the night" : ""; out[SEATS[k].color] = { p: i + 1, of: e.order.length, tag: tg, dnf: !!(e.dnf && e.dnf[id] && e.dnf[id].why === "crash"), pts: racePoints(e, i), cards: null }; } }); return { label: e.label, win: G.riders[e.order[0]].name, wc: null, mine: out, fin: e.kind === "main" || e.kind === "moto" }; }
    function bikeBox(R) { var m = A.mk(R.bike); return '<span class="mxp-pod__bike">' + A.bike(m[0], m[0] === "#f2f4f8" ? "#183a8c" : "#f2f2f6") + "</span>"; }
    function podiumHTML(ids, sub) {
      return [1, 0, 2].map(function (k) { var id = ids[k]; if (!id) return '<div class="mxp-pod__c"></div>'; var R = G.riders[id];
        return '<div class="mxp-pod__c' + (kOfId(id) >= 0 ? " is-me" : "") + '" data-p="' + (k + 1) + '" style="' + A.mkStyle(R.bike) + '">' + bikeBox(R) + plateHTML(R) + '<span class="mxp-pod__nm">' + nameHTML(R) + '</span><span class="mxp-pod__x">' + esc(sub(id, k)) + '</span><span class="mxp-pod__step">' + (k + 1) + "</span></div>"; }).join("");
    }
    async function podiumPanel(sm) {   /* sm: the small class's podium: its own championship's top five, then "Now the 250s" */
      ui.pendRound = null; stats.podiums++;
      var res = G.results[G.results.length - 1]; if (!res) return;
      var p3 = MX.Pod3D ? MX.Pod3D.show(G, res) : 0; if (p3 > 0) { await Promise.race([wait(reduced() ? Math.min(p3, 2500) : p3), new Promise(function (r) { MX.Pod3D.skip(r); })]); MX.Pod3D.skip(null); }   /* (Skip: OK or a key ends it at once) */   /* (2026-12-27: the 3D podium first: mxwar/r3d-podium.js) */
      var c = G.cal[res.ri], L = S.standings(G), top = L.length ? L[0].pts : 0;
      /* [bcast] the podium's music (Megasong's finish) plays instead of the old fanfare when the package is on */ if (!(BCM && BCM.plays())) H.sfx("win"); /* [/bcast] */
      var B = BG(); if (B && B.celebrate && !reduced()) try { B.celebrate(); } catch (e) { }
      var tops = '<ol class="mxp-res" data-cols="1" aria-label="Season standings">' + L.slice(0, 5).map(function (r) { return resLi(r.id, r.place, '<span class="mxp-rx">' + r.pts + (r.place > 1 && top > r.pts ? " · -" + (top - r.pts) : " pts") + "</span>"); }).join("") + "</ol>";
      await panel({ kind: "podium", eyebrow: roundOf(res.ri) + " · " + (c.venue || c.city), title: (c.city || c.venue) + (sm ? " " + smCls() : "") + " podium",
        sub: esc(G.riders[res.cls[0]].name + " wins the night" + (c.title ? "" : " (no points: an exhibition)") + (sm ? ". The " + smCls() + " championship: the top five." + (G.over ? " " + G.riders[S.standings(G)[0].id].name + " is the " + smCls() + " champion." : "") : "")),
        body: '<div class="mxp-podwrap"><div class="mxp-pod">' + podiumHTML(res.cls, function (id) { return res.pts[id] ? "+" + res.pts[id] + " pts" : (c.title ? "" : "exhibition"); }) + "</div>" + tops + "</div>",
        buttons: [{ id: "go", label: sm ? "Now the " + sm.now : fanLast() ? "Fantasy points" : G.over ? (G.one ? "The winner" : "The champion") : "Season standings" }], countdown: 15000, hold: function () { return annWaits("fan_best"); },   /* (nobody presses, Game speed Fast: whose sheet was the best is still heard) */
        info: { kind: "podium", title: (c.city || c.venue) + (sm ? " " + smCls() : "") + " podium", pod: res.cls.slice(0, 3).map(function (id) { return G.riders[id].name; }) } });
      if (MX.Pod3D) MX.Pod3D.hide(); annLeave(G.over && !sm ? "season" : "");   /* the podium is closed */
    }
    function susText() { try { if (!MX.Rough || !G.ro || !G.ro.s) return ""; var a = Object.keys(G.ro.s).filter(function (id) { return MX.Rough.back(G, id) && G.riders[id]; }).slice(0, 2).map(function (id) { return G.riders[id].name + " suspended, back at round " + MX.Rough.back(G, id); }); return a.join(" · "); } catch (x) { return ""; } }   /* number 10: for the phones' line */
    /* the second look: every race of the round on now, its laps and lap time, and what the real race was (the solo page's "Race times of this round") */
    function lapWords(sec) { sec = +sec || 0; if (sec < 60) return (Math.round(sec * 10) / 10).toFixed(1) + " s"; var m = Math.floor(sec / 60), r = Math.round((sec - m * 60) * 10) / 10; if (r >= 60) { m++; r = 0; } return m + ":" + (r < 10 ? "0" : "") + r.toFixed(1); }
    async function timesPanel() {
      var c = cal(), list = []; try { list = S.roundRaces(G) || []; } catch (e) { }
      var rows = list.map(function (x) {
        var R = x.real, real = R && (R.l > 0 || R.t) ? "Real race: " + [R.l > 0 ? plural(R.l, "lap") : "", R.t ? "won in " + String(R.t).replace(/\.\d+$/, "") : ""].filter(Boolean).join(", ") : "Raced by the " + G.year + " rules";
        return '<li class="mxp-tt"><b>' + esc(x.label) + "</b> · " + esc(plural(x.len, "lap")) + " · " + esc(lapWords(x.lap)) + " a lap" + (x.done ? " · raced" : x.live ? " · on now" : "") + "<br><small>" + esc(real) + "</small></li>";
      }).join("");
      await panel({ kind: "times", stay: true, eyebrow: G.year + " " + LONG[G.series] + " \u00b7 " + (c.city || c.venue), title: "Race times", sub: "Round " + (G.ri + 1) + (c.date ? " \u00b7 " + fmtDate(c.date) : "") + (G.o && G.o.length === "half" ? ". Half length: half of each race's real laps." : ""),
        body: '<ul class="mxp-ttl" aria-label="Race times">' + rows + "</ul>", buttons: [{ id: "back", label: "Back to the standings" }], countdown: 0, info: { kind: "standings", title: "Race times", next: "" } });
    }
    async function standingsPanel(withNext) {
      var L = S.standings(G), top = L.length ? L[0].pts : 0, nxt = withNext ? nextRace() : null;
      var rvH = rivHead(), rowsX = capRows(L.map(function (r) { return r.id; }), 48).map(function (x) { if (x.sep) return '<li class="is-sep" aria-hidden="true">...</li>'; var r = L[x.p - 1]; return resLi(r.id, r.place, (MX.Rough && MX.Rough.back && MX.Rough.back(G, r.id) ? '<span class="mxp-tag mxp-tag--dnf">suspended, back at round ' + MX.Rough.back(G, r.id) + "</span>" : "") + '<span class="mxp-rx">' + r.pts + (r.place > 1 && top > r.pts ? " · -" + (top - r.pts) : " pts") + "</span>"); }).join("");
      var btns = nxt ? roundButtons(nxt) : [{ id: "back", label: "Back to the results" }];
      if (nxt && fanLast()) btns.push({ id: "fan", label: "Fantasy points" });   /* fix49: the season's fantasy table again */
      if (rvH) btns.push({ id: "riv", label: "All rivalries" });   /* brief 95 B */
      if (G && !G.over && S.roundRaces && btns.length < 4) btns.push({ id: "times", label: "Race times" });   /* the second look: the solo page's Race times of this round */
      if (MX.RCard && L.length) btns.push({ id: "cards", label: "Rider cards" });   /* number 19: a card with his picture for each of the top riders */
      var info = { kind: "standings", title: "Season standings", next: nxt ? roundNext(nxt) : "", sus: susText(), out: outPlain(), rows: !(top > 0) ? null : phRows(capRows(L.map(function (r) { return r.id; }), 22).map(function (x) { return x.sep ? x : { id: x.id, p: L[x.p - 1].place, pts: L[x.p - 1].pts }; }), function (id, p, x) { return x.pts + " pts"; }) };
      for (;;) {
      var chS = await panel({ kind: "standings", stay: !withNext, eyebrow: G.year + " " + LONG[G.series] + " · " + G.cls, title: "Season standings", sub: esc((G.results.length ? "After " + plural(G.results.length, "round") + " of " + G.cal.length : "Nobody has points yet: the first ones are paid after round 1 of " + G.cal.length) + (L.length && L[0].pts > 0 ? " · the red plate: " + L[0].name : "")), sum: rvH,
        body: '<ol class="mxp-res" aria-label="Season standings">' + rowsX + "</ol>", buttons: btns, countdown: nxt ? 20000 : 0, info: info });
      if ((chS !== "fan" && chS !== "riv" && chS !== "cards" && chS !== "times") || !H.live()) return chS;
      if (chS === "times") await timesPanel(); else if (chS === "riv") await rivalsPanel(); else if (chS === "cards") await cardsPanel(L, 0); else await fantasyPanel(true);
      if (!H.live()) return chS;
      }
    }
    /* a race in real life, one line (the phone game's realLine, short): its laps, the winner, the winning time */
    function realBit(nx) {
      var R = nx && nx.real; if (!R || !(R.l > 0 || R.t)) return "";
      var t = [], tm = R.t ? String(R.t).replace(/\.\d+$/, "") : "";
      if (R.l > 0) t.push(plural(R.l, "lap"));
      if (tm) t.push("won in " + tm);
      return nx.label + " in real life: " + t.join(", ") + ".";
    }
    /* ================= brief 95 B: THE RIVALRIES (mxwar/rivals.js: the book and every word; the solo page says the same) =================
       The CEO (2026-12-23): "real competition between any 2 riders ... bad blood could exist between them for years". Beside the standings: the hottest ones, the people's own first; a panel with all of
       them; on the line-up the rivals who race tonight; in the race a chip when two rivals are wheel to wheel; every phone shows its own rider's rivals. A season saved before has no key: nothing of it. */
    function rvOn() { return !!(G && MX.Rivals && MX.Rivals.on(G)); }
    function rvList(n, o) {
      if (!rvOn()) return []; var L = MX.Rivals.top(G, 0, o), out = [], seen = {};
      G.humans.forEach(function (h) { if (out.length >= 2) return; var P = L.filter(function (x) { return x.a === h || x.b === h; })[0]; if (P && out.indexOf(P) < 0 && !seen[h]) { seen[h] = 1; out.push(P); } });   /* (a rival of each of the first two people who have one) */
      L.forEach(function (P) { if (out.indexOf(P) < 0) out.push(P); }); return n ? out.slice(0, n) : out;
    }
    /* o: w = other words for the chip (where they meet tonight: [the words, the same shorter]), more = this many reasons more, brief = the short score */
    function rvCard(P, o) {
      o = o || {}; var more = o.more | 0;
      var ka = kOfId(P.a), kb = kOfId(P.b), k = ka >= 0 ? ka : kb, v = MX.Rivals.view(G, P, k === kb && ka < 0 ? P.b : P.a), rest = more ? v.all.filter(function (t) { return t !== v.why; }).slice(0, more) : [], sc = o.brief ? v.brief[0] : v.score;
      return '<div class="mxp-rv' + (v.kind === "blood" ? " is-blood" : "") + (k >= 0 ? " is-me" : "") + '"' + (k >= 0 ? ' style="--seat:' + hex(k) + '"' : "") + '><span class="mxp-rv__who"><span class="mxp-rv__m">' + plateHTML(G.riders[v.a]) + "<span>" + esc(v.A) + '</span></span><i>and</i><span class="mxp-rv__m">' + plateHTML(G.riders[v.b]) + "<span>" + esc(v.B) + '</span></span></span><span class="mxp-rv__w"' + (o.w ? ' data-w="' + esc(o.w.join("|")) + '"' : "") + ">" + esc(o.w ? o.w[0] : v.word) + "</span>" +
        '<span class="mxp-rv__h"><i style="width:' + Math.max(4, v.h) + '%"></i></span>' + (o.head ? '<span class="mxp-rv__t">' : "") + (v.why ? '<span class="mxp-rv__y">' + esc([v.why].concat(rest).join(" ")) + "</span> " : "") + '<span class="mxp-rv__s">' + (sc ? "<b>" + esc(sc) + "</b> · " : "") + esc(o.brief ? v.brief[1] : v.since) + "</span>" + (o.head ? "</span>" : "") + (more && MX.Styles ? [v.a, v.b].map(function (id) { var R = G.riders[id], c = R && R.kind !== "human" ? MX.Styles.card(R.name, MX.Season.styDev(G, R.name)) : null; return c ? '<span class="mxp-rv__y"><b>' + esc(MX.Rivals.nameOf(G, id)) + ":</b> " + esc(c.line) + "</span> " : ""; }).join("") : "") + "</div>";   /* (number 19: how each of the two rides, from styles.js: the same sentence as the solo page's rider card) */
    }
    function rivSide() { var L = rvList(4); return L.length ? '<section class="mxp-rvs" aria-label="Rivalries"><h3>Rivalries</h3>' + L.map(function (P) { return rvCard(P, { brief: 1 }); }).join("") + "</section>" : ""; }
    /* in the head of a panel, on the right: the rivalry of the people of this table first, else the hottest; the list under it keeps its whole height (number 25: every place, every rider) */
    function rivHead(o, w) { var L = rvList(1, o); return L.length ? '<div class="mxp-rvh" aria-label="Rivals">' + rvCard(L[0], { brief: 1, head: 1, w: w ? w(L[0]) : null }) + "</div>" : ""; }
    /* two long names on one card: they take the condensed face, then the words beside them their short form ("Different heats"): a name is never cut. The card in the head has three lines, never a fourth (the
       standings under it would lose places): a sentence too long for its line runs on into the score */
    function fitRiv(again) {
      var p = $("mxpPanel"), cond = false; if (!p) return;
      var rl = p.querySelector(".mxp-rvl"); if (rl) { var hd = rl.parentNode, rg = document.createRange(), x = 0; Array.prototype.forEach.call(hd.querySelectorAll(".bg-eyebrow,h2"), function (n) { rg.selectNodeContents(n); x = Math.max(x, rg.getBoundingClientRect().right); }); rl.style.left = Math.ceil(x - hd.getBoundingClientRect().left + remPx() * 1.5) + "px"; }   /* the results' sentence: from the end of the title to the right edge */
      Array.prototype.forEach.call(p.querySelectorAll(".mxp-rv"), function (c) {
        var N = [].slice.call(c.querySelectorAll(".mxp-rv__m > span:last-child")), w = c.querySelector(".mxp-rv__w[data-w]"), W = w ? w.getAttribute("data-w").split("|") : null, cut = function () { return N.some(cutW); };
        var t = c.querySelector(".mxp-rv__t"), tall = function () { return t.getBoundingClientRect().height > 2.5 * parseFloat(getComputedStyle(t).lineHeight); };
        if (t) { c.classList.remove("is-run"); t.classList.remove("is-cond"); if (tall()) c.classList.add("is-run"); if (tall()) { t.classList.add("is-cond"); cond = true; } }
        if (w) w.textContent = W[0]; N.forEach(function (n) { n.classList.remove("is-cond"); }); if (!cut()) return;
        cond = true; N.forEach(function (n) { n.classList.add("is-cond"); }); if (w && W[1] && cut()) w.textContent = W[1];
      });
      if (cond && !again && document.fonts && document.fonts.load) try { if (!document.fonts.check('700 1em "MXW Barlow Condensed"')) document.fonts.load('700 1em "MXW Barlow Condensed"').then(function () { fitRiv(true); }, function () { }); } catch (e) { }
    }
    /* number 19: THE RIDER CARDS (mxwar/rcard.js: the picture of the man on his bike made by the 3D view, five bars, a sentence, his form; the solo page and the phones show the same card): the top riders one after the other, OK goes on to the next */
    async function cardsPanel(L, from) {
      var n = Math.min(L.length, 12), i = from || 0, ch; stats.cards = (stats.cards || 0) + 1;
      for (;;) {
        var r = L[i], R = G.riders[r.id], m = A.mk(R.bike), RVs = rvOn() ? MX.Rivals.of(G, r.id, 2) : [];
        var pr = panel({ kind: "rcard", stay: true, eyebrow: (i + 1) + " of " + n + " · " + ord(r.place) + " with " + plural(r.pts, "point"), title: "Rider card",
          body: '<div class="mxp-rcw"><div id="mxpCard"></div>' + (RVs.length ? '<section class="mxp-rvs mxp-rcd" aria-label="Duels"><h3>The duels</h3>' + RVs.map(function (P) { return rvCard(P, { brief: 1 }); }).join("") + "</section>" : "") + "</div>",
          buttons: [{ id: "next", label: "Next rider", sub: i + 2 <= n ? G.riders[L[i + 1].id].name : G.riders[L[0].id].name }, { id: "prev", label: "Previous rider" }, { id: "back", label: "Back to the standings" }], countdown: 0, info: { kind: "standings", title: "Rider card", next: "" } });
        MX.RCard.mount($("mxpCard"), { name: R.name, num: R.plate, color: m[0], accent: m[0] === "#f2f4f8" ? "#183a8c" : (m[1] === "#0b0a12" ? "#16161c" : "#f2f2f6"), bike: R.bike, year: G.year, dev: MX.Season.styDev(G, R.name), form: MX.RCard.formOf(G, r.id) }, { w: 800 });
        fitPanel();   /* (2026-12-29: the panel was fitted before the card stood in it: the card pushed the duels under the buttons, the second one out of sight) */
        ch = await pr; if (ch === "back" || !H.live()) return; i = (i + (ch === "prev" ? n - 1 : 1)) % n;
      }
    }
    function rivWith(ol, side) { return side ? '<div class="mxp-rvw">' + ol + side + "</div>" : ol; }
    function fitRvg() { var g = document.querySelector("#mxpPBody .mxp-rvg"); if (!g) return; var ys = [].slice.call(g.querySelectorAll(".mxp-rv__y")).filter(function (y) { return y.querySelector("b"); }).reverse(), i; for (i = 0; i < ys.length; i++) ys[i].style.display = ""; for (i = 0; i < ys.length && g.scrollHeight > g.clientHeight + 1; i++) ys[i].style.display = "none"; }   /* how each rides is the first thing to go when four cards do not fit */
    async function rivalsPanel(back) {
      /* four at a time, the people of this table first, then the hottest: OK goes on to the next four, the last page goes back */
      var all = rvList(0), n = all.length, i = 0; stats.rivals = (stats.rivals || 0) + 1;
      for (;;) {
        var L = all.slice(i, i + 4), more = i + 4 < n, btns = [{ id: "back", label: back || "Back to the standings" }]; if (more) btns.unshift({ id: "more", label: "More rivalries", sub: (i + 5) + (n > i + 5 ? " to " + Math.min(n, i + 8) : "") + " of " + n });
        var pr = panel({ kind: "rivals", stay: true, eyebrow:G.year + " " + LONG[G.series] + " · " + G.cls, title: "Rivalries", sub: esc((n > 4 ? (i + 1 === i + L.length ? (i + 1) + "" : (i + 1) + " to " + (i + L.length)) + " of " + n + ". " : "") + "All made up by the game from what happened in its own races."),
          body: '<div class="mxp-rvg">' + L.map(function (P) { return rvCard(P, { more: 1 }); }).join("") + "</div>", buttons: btns, countdown: 0, hint: "Phones: your own rivals", info: { kind: "standings", title: "Rivalries", next: "" } });
        fitRvg(); setTimeout(fitRvg, 500); var ch = await pr;   /* (the audit: the second row of rivalries ran under the buttons, a sentence cut in the middle) */
        if (ch !== "more" || !H.live()) return; i += 4;
      }
    }
    /* the line-up: the rivals who race tonight, and where they meet */
    function rivLine(cols) {
      if (!rvOn()) return ""; var ids = [], at = {}; cols.forEach(function (c, i) { c.ids.forEach(function (x) { ids.push(x); at[x] = i; }); });
      return rivHead({ ids: ids }, function (P) { var b = at[P.a] === at[P.b] ? cols[at[P.a]].label : ""; return cols.length < 2 ? null : b ? ["Rivals, both in " + b, "Both in " + b] : ["Rivals, in different heats", "Different heats"]; });
    }
    /* the race on now (tm.rv: the rivals on this gate): the seats of the people's rivals, and who is whose */
    var rvRc = null, rvK = null, rvCT = 0;
    function rivRace() {
      var rc = ui.rc; if (!rvOn() || !rc || !rc.tm || !rc.tm.rv || !rc.tm.rv.length) return null; if (rvRc === rc) return rvK;
      var mark = {}, my = {}; rc.tm.rv.forEach(function (x) { [[x[0], x[1]], [x[1], x[0]]].forEach(function (q) { if (kOfS(q[0]) >= 0 && my[q[0]] == null) { my[q[0]] = q[1]; mark[q[1]] = 1; } }); });
      rvRc = rc; rvK = { mark: mark, my: my, L: rc.tm.rv }; return rvK;
    }
    /* two rivals within a second of each other: a small line beside the race clock says who, for as long as it lasts */
    function rivChip(rows, K) {
      var el = $("mxpRvC"); if (!el) return; var t = "", at = {}, i; if (K && ui.rc.phase !== "gate" && !ui.rc.over && rv.clock() >= MX.Rivals.K.open) {   /* (not while the whole field is still bunched up after the start) */
        rows.forEach(function (r, j) { at[r.s] = j; });
        for (i = 0; i < K.L.length && !t; i++) { var p = at[K.L[i][0]], q = at[K.L[i][1]]; if (p == null || q == null || Math.abs(p - q) !== 1 || (K.my[K.L[i][0]] == null && K.my[K.L[i][1]] == null && (K.L[i][2] < MX.Rivals.K.tell || Math.min(p, q) > 9))) continue; var a = rows[Math.min(p, q)], f = rows[Math.max(p, q)]; if (a.status !== "run" || f.status !== "run" || !(f.int != null && f.int <= 1)) continue; t = "Rivals: " + MX.Rivals.nameOf(G, riderOfS(a.s).id) + " and " + MX.Rivals.nameOf(G, riderOfS(f.s).id) + ", " + ord(a.place) + " and " + ord(f.place); } }
      if (t) { rvCT = Date.now(); if (el.textContent !== t) el.textContent = t; el.hidden = false; } else if (!el.hidden && Date.now() - rvCT > 1500) { el.hidden = true; el.textContent = ""; }
    }
    /* a phone's own rivals: st.rv = [[name, plate, make colours, red plate, heat 0..100, bad blood 0/1, the word, why, the score, since when, the other reasons] ...] (between the races the first three, in a race the
       first one that is on the track), st.rvS = that rider's seat in the race, st.rvR = what the last race did between them */
    /* number 11: the fight after the flag and the officials' ruling (fights.js), one plain sentence on the results */
    function fightP() { var F = MX.Fights, t = F && F.sheet && G ? F.sheet(G) : null; return t && t.text ? '<p class="mxp-fgl"><b>Fight:</b> ' + esc(t.text) + "</p>" : ""; }
    function rivSt(st, id) {
      if (!rvOn() || G.over && !st.panel) return; var V = MX.Rivals, inR = !!st.race, K = inR ? rivRace() : null, s = K ? sOfK(kOfId(id)) : -1, o = K && s >= 0 && K.my[s] != null ? K.my[s] : null, L = V.of(G, id, 3);
      if (inR) { if (o == null) return; var P0 = V.pair(G, id, riderOfS(o).id); L = P0 ? [P0] : []; st.rvS = o; }
      if (!L.length) return;
      st.rv = L.map(function (P) { var v = V.view(G, P, id, true), Rb = G.riders[v.b]; return [v.B, Rb.plate, A.mk(Rb.bike), Rb.id === redId() ? 1 : 0, v.h, v.kind === "blood" ? 1 : 0, v.word, v.why, v.score, v.since, inR ? [] : v.all.filter(function (t) { return t !== v.why; })]; });
      if (st.panel && st.panel.kind === "results") { var t = V.after(G, [id], id); if (t && !sameRv(t, st.rv[0][7])) st.rvR = t; }
    }
    /* (2026-12-29: the phone's results said "You and your rival: You and Ward traded places 9 times in Los Angeles." and the rival's card under it "You traded places 9 times in Los Angeles.": the same race is told once, on the card) */
    function sameRv(t, w) { var n = function (s) { return String(s || "").replace(/^You and .+? (traded places|went down together)/, "You $1"); }; return !!w && n(t) === n(w); }
    /* ---------- the heat line-up before the round's first gate (mxwar/game.js openLineup; the CEO ~18:25: "at the start of the heat races,
         there has to be an equal amount of teams"): tonight's heats as round.js balanced them by team, each with its team counts and riders ---------- */
    function lineupDue() { var RG = G && G.round; return !!(RG && !G.over && !G.race && !(RG.cur > 0) && !RG.races.some(function (r) { return r.res; }) && ui.lineSeen !== G.ri); }
    var luCols = null;
    function fitLineup() {
      var body = $("mxpPBody"); if (!body || !luCols) return; var rem = remPx(), gap = rem * .12;
      Array.prototype.forEach.call(body.querySelectorAll("ol[data-lu]"), function (ol) {
        var col = luCols[+ol.getAttribute("data-lu")]; if (!col) return;
        ol.innerHTML = ""; ol.style.removeProperty("--rows");
        var room = ol.clientHeight - Math.round(rem * .9), cols = +(ol.getAttribute("data-cols") || 1), per = Math.max(3, Math.floor((room + gap) / (rem * 1.3 + gap)));
        var maxC = cols === 3 ? 5 : cols === 2 ? 3 : 2; while (cols < maxC && col.ids.length > per * cols) cols++; ol.classList.toggle("is-4", cols >= (+ol.getAttribute("data-cols") === 3 ? 4 : 3));   /* (the 15 px rows: forty riders in five columns when four will not hold them) */   /* brief 95 B: forty riders on one gate: four columns without the make's name (the plate has its colour), so every rider is on the screen */
        var rowsX = capRows(col.ids, per * cols), nOut = col.ids.length - rowsX.filter(function (x) { return !x.sep; }).length;
        if (nOut > 0 && rowsX.length < per * cols && !rowsX.some(function (x) { return x.sep; })) rowsX.push({ sep: true, more: nOut });   /* (2026-12-29: "Heat 1 · 20 riders" showed 17 and a free slot: the slot says how many more ride it) */
        var shown = Math.ceil(rowsX.length / cols);
        var rh = clamp(Math.floor((room - (shown - 1) * gap) / Math.max(1, shown)), Math.round(rem * 1.2), Math.round(rem * 1.9));
        ol.style.setProperty("--cols", String(cols)); ol.style.setProperty("--rows", String(shown)); ol.style.setProperty("--rh", rh + "px");
        ol.innerHTML = rowsX.map(function (x) { if (x.sep) return x.more ? '<li class="is-sep is-more">and ' + x.more + " more</li>" : '<li class="is-sep" aria-hidden="true">...</li>'; var R = G.riders[x.id]; return resLi(x.id, x.p, ""); }).join("");
        /* the audit: the surname only (the plate has the team's colour): 15 px names in four columns were cut ("Joey Sa...", "Ma...") */
        try { var sn = A.shortNames ? A.shortNames(col.ids.map(function (id) { return String(G.riders[id].name || ""); })) : null; if (sn) [].forEach.call(ol.querySelectorAll("li"), function (li, i) { var x = rowsX[i], n = li.querySelector(".mxp-rn"); if (!x || x.sep || !n || !n.firstChild || n.firstChild.nodeType !== 3) return; var at = col.ids.indexOf(x.id); if (at >= 0 && sn[at]) n.firstChild.nodeValue = sn[at]; }); } catch (e) { }
      });
    }
    /* brief 119: is this round's course the real one (traced on the official map, or measured)? The same tag as on the phone page (mxwar/game.js realOn): never where this TV draws the race in the classic 2D picture */
    function realOf(c, i) { try { var st = rv.state3D ? rv.state3D() : "off"; return (st === "on" || st === "loading") && !!(MX.Layouts && MX.Layouts.realTrack(G.series, G.year, c.n || (i + 1), c)); } catch (e) { return false; } }
    async function lineupPanel(ch) {
      ui.lineSeen = G.ri;
      var RG = G.round, c = G.cal[G.ri], F = RG.F, heats = RG.races.filter(function (r) { return r.st === 0 && r.ent; }), cols = [];
      if (heats.length) { var sp = RD.teamSplit(RG, 0); heats.forEach(function (r, i) { cols.push({ label: r.label, ids: r.ent.slice(), teams: (sp[i] || {}).teams || {}, rule: RG.st[0].toMain ? "top " + RG.st[0].toMain + " to the " + (F.finals.kind === "moto" ? "motos" : F.finals.label) : RG.st[0].toNext && RG.st[0].toNext !== "rest" ? "top " + RG.st[0].toNext + " move on" : "" }); }); }
      else { var t = {}; (RG.fin || []).forEach(function (id) { var m = G.riders[id].bike || "Privateer"; t[m] = (t[m] || 0) + 1; }); cols.push({ label: (RG.races[0] || {}).label || "The gate", ids: (RG.fin || []).slice(), teams: t, rule: F.finals.kind === "moto" ? "the motos, the overall by points" : "" }); }
      luCols = cols;
      var per = cols.length === 1 ? 3 : cols.length === 2 ? 2 : 1, mine = {}, mineW = [];
      G.humans.forEach(function (h, k) { var col = cols.filter(function (x) { return x.ids.indexOf(h) >= 0; })[0], lab = col ? col.label : F.direct ? "seeded to the motos" : ""; if (lab) { mine[SEATS[k].color] = lab; mineW.push(G.riders[h].name + ": " + lab); } });
      var body = '<div class="mxp-lu" style="--lu-cols:' + cols.length + '">' + cols.map(function (col, i) {
        var tm = Object.keys(col.teams).sort(function (a, b) { return col.teams[b] - col.teams[a] || (a < b ? -1 : 1); });
        return '<section class="mxp-lu__col"><h3 class="mxp-lu__h">' + esc(col.label) + " <span>" + esc(plural(col.ids.length, "rider") + (col.rule ? " · " + col.rule : "")) + "</span></h3>" +
          '<p class="mxp-lu__tm">' + tm.map(function (m) { return '<span class="mx-mk" style="' + A.mkStyle(m) + '">' + esc(m + " " + col.teams[m]) + "</span>"; }).join("") + "</p>" +
          '<ol class="mxp-res" data-lu="' + i + '" data-cols="' + per + '" aria-label="' + esc(col.label) + '"></ol></section>';
      }).join("") + "</div>";
      var nx = nextRace(), btns = nx.buttons.slice().sort(function (a, b) { return (a.id === ch ? 0 : 1) - (b.id === ch ? 0 : 1); }), rb = realBit(nx.nx);
      var rv1 = rivLine(cols);   /* brief 95 B: the rivals who race tonight */
      var tn = dayW() === "today" ? "Today's " : "Tonight's ", title = heats.length > 1 ? tn + "heats" : heats.length ? tn + heats[0].label : "The gate";
      var p = panel({ kind: "lineup", real: realOf(c, G.ri), eyebrow: roundOf(G.ri) + " · " + (c.city || c.venue), title: title,
        sub: esc((heats.length > 1 ? "Each team's riders are shared out evenly between the heats." : "In gate-pick order: the fastest in qualifying picks first.") + (mineW.length ? " " + (mineW.length > 3 ? plural(mineW.length, "rider") + " from this table" : mineW.join(" · ")) + "." : "") + (rb ? " " + rb : "")),
        sum: (rv1 || "") + outLineTV(), body: body, buttons: btns, countdown: 20000, info: { kind: "lineup", title: title, mine: mine, out: outPlain(), next: (c.city || c.venue) + " · " + nx.nx.label } });
      var res = await p; luCols = null; return res;
    }

    /* ---------- the sign-up: every phone picks a team and a free number (the computer seats get theirs) ---------- */
    function takenList(k) {
      var out = [];
      Object.keys(ui.su.taken).forEach(function (num) { out.push([+num, ui.su.taken[num]]); });
      ui.picks.forEach(function (p, j) { if (j !== k && p.ready && p.num != null) out.push([p.num, p.name + " (this table)"]); });
      return out.sort(function (a, b) { return a[0] - b[0]; });
    }
    function numFree(num, k) {
      if (!(num >= 0 && num <= 999)) return "Pick a number from 0 to 999.";
      if (ui.su.taken[num]) return "#" + num + " is taken in " + ui.su.year + ": " + ui.su.taken[num] + " rides it.";
      for (var j = 0; j < ui.picks.length; j++) if (j !== k && ui.picks[j].ready && ui.picks[j].num === num) return "#" + num + " is " + ui.picks[j].name + "'s number.";
      return "";
    }
    function freeNum(k, near) {
      var used = {}, j; Object.keys(ui.su.taken).forEach(function (x) { used[x] = 1; }); for (j = 0; j < ui.picks.length; j++) if (j !== k && ui.picks[j].num != null) used[ui.picks[j].num] = 1;
      if (near >= 0 && near <= 999 && !used[near]) return near;
      for (var t = 0; t < 400; t++) { var x = 2 + Math.floor(Math.random() * 98); if (!used[x]) return x; }
      for (x = 2; x < 1000; x++) if (!used[x]) return x; return 999;
    }
    function suHint() { var w = SEATS.filter(function (s, j) { return H.isPhone(s.color) && ui.picks[j] && !ui.picks[j].ready; }).map(function (s) { return H.name(s.color); }); if (ui.ph === "signup" && w.length) H.hint("Waiting for " + (w.length > 3 ? w.length + " riders" : listNames(w)) + " · on your phones"); }   /* (the host's ask() names the last phone it asked: "Waiting for Cat" while Ann and Ben chose too) */
    function renderSignup() {
      if (ui.ph !== "signup") return;
      suHint(); var box = $("mxpSu"); if (!box) return;
      var cols = n > 12 ? 4 : n > 6 ? 3 : n > 2 ? 2 : Math.max(1, n); box.style.setProperty("--cols", String(cols)); box.style.setProperty("--rows", String(Math.max(1, Math.ceil(n / cols))));   /* (rows: the cards share the panel's height) */
      box.innerHTML = ui.picks.map(function (p, j) {
        var c = SEATS[j].color, cpu = !H.isPhone(c), tok = esc((p.name.trim().charAt(0) || "?").toUpperCase());
        return '<div class="mxp-suc' + (p.ready ? " is-ready" : "") + '" style="' + H.seatStyle(hex(j)) + '"><span class="mxp-tok" aria-hidden="true">' + tok + "</span><b>" + esc(p.name) + (cpu ? cpuIco() : "") + "</b>" +
          "<span>" + (p.ready ? '<span class="mx-pl" style="' + A.mkStyle(p.bike) + '">' + p.num + "</span>" : "") + (p.bike && p.ready ? '<span class="mx-mk" style="' + A.mkStyle(p.bike) + '">' + esc(p.bike) + "</span>" : "") + (p.ready ? "" : cpu ? "Computer" : H.isAway(c) ? "Away: picked for them" : "Choosing" + (ui.suLeft != null ? " · " + ui.suLeft + " s" : "...")) + "</span></div>";
      }).join("");
    }
    async function signup() {
      var makes = makesOf(D), taken = {};
      D.riders.forEach(function (r) { if (r.num != null && r.ns !== "a" && !taken[r.num]) taken[r.num] = r.name + (r.bike ? " (" + r.bike + ")" : ""); });
      ui.su = { year: D.year, series: SHORTS[D.series] + (D.tier ? " " + D.cls : ""), makes: makes, taken: taken };
      ui.picks = SEATS.map(function (s, j) { return { name: H.name(s.color), num: null, bike: makes[j % makes.length], ready: false, err: "" }; });
      ui.ph = "signup";
      SEATS.forEach(function (s, j) { if (!H.isPhone(s.color)) { var p = ui.picks[j]; p.bike = makes[Math.floor(Math.random() * Math.min(makes.length, 7))]; p.num = freeNum(j, -1); p.ready = true; } });
      var done = false, resolveAll = null, allIn = new Promise(function (r) { resolveAll = r; });
      function check() { if (!done && ui.picks.every(function (p) { return p.ready; })) { setTimeout(function () { if (!done) resolveAll("all"); }, dl(1400)); } }
      function autoPick(j) { var p = ui.picks[j]; if (p.ready) return; p.num = freeNum(j, p.want); p.ready = true; p.err = ""; }
      function askSeat(j) {
        var c = SEATS[j].color; if (done || !H.isHuman(c)) { autoPick(j); renderSignup(); pushSoon(); check(); return; }
        ui.picks[j].askN = (ui.picks[j].askN || 0) + 1; ui.step = "signup"; stats.asks++;
        H.turn(c, phoneSt(c, "signup"), { title: "Your bike", sub: "Pick a team and a number", timeoutMs: window.__mxpSuTO || 90000 }).then(function (r) {
          if (done || !H.live()) return;
          var p = ui.picks[j];
          if (r && r.id === "ready") {
            var d = r.data || {}, num = d.num === "" || d.num == null ? null : Math.floor(+d.num);
            if (d.bike && makes.indexOf(d.bike) >= 0) p.bike = d.bike;
            try { if (d.say && MX.Booth && MX.Booth.say.setProf) MX.Booth.say.setProf(p.name, d.say); if (d.say && MX.NameBank) MX.NameBank.ensure([d.say]); } catch (e) { }   /* number 33: how this person's name is said (kept on this TV by the typed name) */
            if (num == null) { p.num = freeNum(j, -1); p.ready = true; p.err = ""; }
            else { var bad = numFree(num, j); if (bad) { p.err = bad; p.want = null; renderSignup(); askSeat(j); return; } p.num = num; p.ready = true; p.err = ""; }
            stats.phoneActs++;
          } else autoPick(j);
          renderSignup(); pushNow(); check();
        });
        suHint();
      }
      var phonesN = SEATS.filter(function (s) { return H.isPhone(s.color); }).length;
      var pr = panel({ kind: "signup", ph: "signup", eyebrow: D.year + " " + LONG[D.series] + " · " + D.cls + " · sign-up", title: "Riders, pick your number and team",
        sub: esc("On your phones: a " + D.year + " team and a free number."),   /* (2026-12-28, the owner: one short line instead of a paragraph, no counters per team) */
        body: '<div class="mxp-su" id="mxpSu"></div>', buttons: [{ id: "go", label: "Start the season", sub: phonesN ? "It starts by itself when every rider is ready" : "" }],
        hint: "Players: pick your number and team on your phones", info: { kind: "signup" } });
      var suEnd = Date.now() + (window.__mxpSuTO || 90000), suIv = setInterval(function () { if (done || ui.ph !== "signup") { clearInterval(suIv); return; } var l = Math.max(0, Math.ceil((suEnd - Date.now()) / 1000)); if (l !== ui.suLeft) { ui.suLeft = l; renderSignup(); } }, 1000);   /* (the audit: a phone that never answers kept "Choosing on the phone..." with no end in sight: the seconds that are left show) */
      renderSignup();
      SEATS.forEach(function (s, j) { if (H.isPhone(s.color)) askSeat(j); });
      check();
      var why = await Promise.race([pr, allIn]);
      done = true; ui.step = null; clearInterval(suIv); ui.suLeft = null;
      SEATS.forEach(function (s, j) { if (!ui.picks[j].ready) { H.interrupt(s.color); autoPick(j); } });
      renderSignup();
      try { localStorage.setItem("bg_mxwar_party_last", JSON.stringify({ sid: cfg.sid, n: n })); } catch (e) { }
      return ui.picks.map(function (p) { return { name: p.name, num: p.num, bike: p.bike }; });
    }
    /* season.js takes up to 8 people (Season.MAXH); the Party seats 9 to 16 join the season the way newSeason adds its people: a free
       number (an ASSIGNED number of a real rider is free to take: that rider gets another), their name and team, kind "human". */
    function addRiders(Gs, list) {
      var used = {}, names = {}, id;
      for (id in Gs.riders) { var R = Gs.riders[id]; if (R.plate != null) used[R.plate] = id; if (R.kind === "human") names[R.name.toLowerCase()] = 1; }
      function free() { for (var t = 0; t < 500; t++) { var x = 2 + Math.floor(Math.random() * 998); if (used[x] == null) return x; } for (x = 2; x < 1000; x++) if (used[x] == null) return x; return 999; }
      list.forEach(function (h) {
        var k = Gs.humans.length, hid = "h" + k, name = String(h.name || "Rider " + (k + 1)).trim().slice(0, 60) || "Rider " + (k + 1), base = name, j = 2;
        while (names[name.toLowerCase()]) name = base + " " + (j++);
        names[name.toLowerCase()] = 1;
        var num = Math.floor(+h.num); if (!(num >= 0 && num <= 999)) num = null;
        if (num != null && used[num] != null) { var o = Gs.riders[used[num]]; if (o && o.kind === "pro" && o.plateGen) { o.plate = null; delete used[num]; var nn = free(); o.plate = nn; used[nn] = o.id; } else num = null; }
        var gen = num == null; if (gen) num = free();
        Gs.riders[hid] = { id: hid, name: name, kind: "human", seat: k, plate: num, plateGen: gen, bike: h.bike ? String(h.bike).slice(0, 20) : null, country: null, pos: null };
        used[num] = hid; Gs.humans.push(hid);
      });
    }

    /* ================= QUALIFYING LAPS and FANTASY PICKS (fix49, briefs 108 A / 109; the CEO, 2026-12-24: "everybody picks their top 5 riders ... where they show you the qualifying laps and how
       everybody did ... This way people can get an idea of who the top 5 riders could be") =================
       mxwar/quali.js and mxwar/fantasy.js own the laps, the sheets and the points (the solo page uses the same two files). Here: before the round's first race the TV shows the fastest ten, then who is
       ready; every phone shows the whole list and makes its picks in secret (api.view({fan: ...}): the way the camera and Next season already go); after the podium the points of the round and the season's
       table. All of it lives in the season (G.ql, G.fan): the autosave keeps it, and a phone that comes back gets its screen again. The long list goes to a phone ONCE a round, then only its key (a phone
       without the list asks for it): every phone's keep-alive makes the TV push to all of them. A season without the two options shows nothing of this. */
    var qSent = {}, fanSaveT = 0, qSeen = "";   /* qSent: seat colour -> the key of the qualifying list that phone was sent; qSeen: the round whose qualifying was on the screen */
    function qOn() { return !!(G && MX.Quali && MX.Quali.on(G)); }
    function fOn() { return !!(qOn() && MX.Fantasy && MX.Fantasy.on(G)); }
    function dayW() { return G.series === "mx" ? "today" : "tonight"; }
    function finalW(ri) { try { var F = S.calFormat(G, G.cal[ri]).finals; return F.races > 1 ? "the overall of the " + (F.races === 2 ? "two " : F.races === 3 ? "three " : "") + (F.kind === "moto" ? "motos" : "Mains") : F.kind === "moto" ? "the moto" : "the " + (F.label || "Main Event"); } catch (e) { return "the final"; } }   /* what the picks count for (the solo page's words: game.js finalWords) */
    function missW(ri) { try { var F = S.calFormat(G, G.cal[ri]).finals; return F.kind === "moto" ? "not in the motos" : F.races > 1 ? "not in the Mains" : "not in the " + (F.label || "Main Event"); } catch (e) { return "not in the final"; } }
    function qualiDue() { return qOn() && lineupDue() && qSeen !== G.sid + "|" + G.ri && !!MX.Quali.ensure(G); }   /* before the round's first race only (qSeen: shown in the morning already, qualiStep) */
    function morning(dd) { try { return !!(dd && DAY.D && DAY.D.morning && DAY.D.morning(dd) && qualiDue()); } catch (e) { return false; } }   /* a new race day: the big class's qualifying before the day's first small race (raceday.js D.morning) */
    function roundButtons(nx) { var dd = dayDue(), mo = morning(dd); if (dd && !mo || !qualiDue()) return nx.buttons.slice(); var c = G.cal[G.ri], t = MX.Quali.ensure(G).title, b = [{ id: "watch", label: "Next: " + t, sub: (c.city || c.venue) + ", then " + (dd ? "the " + dd.cls + " " + dd.label : nx.nx.label) }];
      if (mo) nx.buttons.forEach(function (x) { if (x.id === "sim") b.push({ id: "sim", label: x.label, sub: t + " first, then the " + dd.nick + " race is decided at once" }); });   /* (the morning: the small race can still be decided at once, after the qualifying) */
      return b; }
    function roundNext(nx) { var c = nx.nx.round, dd = dayDue(); if (dd) return (c.city || c.venue) + " · " + (morning(dd) ? MX.Quali.ensure(G).title + ", then the " : "") + dd.cls + " " + dd.label + ", then the " + dayBig(); return (c.city || c.venue) + " · " + (qualiDue() ? MX.Quali.ensure(G).title : nx.nx.label); }
    function fanBegin() {
      var Q = MX.Quali.ensure(G), F = fOn() ? MX.Fantasy.ensure(G) : null; if (F && (F.locked || F.res)) F = null;
      var f = ui.fan = { ri: G.ri, key: [G.sid, MX.Quali.seedOf(G), G.ri].join("|"), q: Q, f: F, open: !!F, ready: [], seq: [], ses: [], allIn: null, wire: null }; qSent = {};
      if (F) G.humans.forEach(function (h, k) { var ph = SEATS[k] && H.isPhone(SEATS[k].color);
        if (!ph) { if (!MX.Fantasy.done(G, "h" + k)) fanCpu(k); f.ready[k] = "cpu"; } else if (MX.Fantasy.done(G, "h" + k)) f.ready[k] = F.sheets["h" + k].skip ? "skip" : "in"; });   /* a seat without a phone is filled in; a saved season's sheets are still there */
      return f;
    }
    /* a seat without a phone picks by itself, from today's times, each with a mind of its own (three computers never hand in the same sheet); the same numbers after a reload (quali.js hu, never Math.random) */
    function fanCpu(k) {
      var key = "h" + k, QL = MX.Quali, sd = QL.seedOf(G), bn = ui.fan.f.bonus, i, w = QL.racers(ui.fan.q).map(function (r, j) { return { id: r.id, v: j + 6 * QL.hu(sd, G.ri, QL.hs(key + "|" + r.id), 521) }; }).sort(function (a, b) { return a.v - b.v; });
      for (i = 0; i < 5 && w[i]; i++) MX.Fantasy.pick(G, key, i, w[i].id); if (bn && w[bn - 1]) MX.Fantasy.pick(G, key, 5, w[bn - 1].id); MX.Fantasy.auto(G, key);
    }
    function fanAll() { var f = ui.fan; return !!(f && f.open && SEATS.every(function (s, k) { return !!f.ready[k] || !H.isHuman(s.color); })); }
    function fanCheck() { var f = ui.fan; if (!fanAll()) return; setTimeout(function () { if (ui.fan === f && f.open && f.allIn && fanAll()) f.allIn("all"); }, dl(1400)); }
    function fanSaveSoon() { if (fanSaveT) return; fanSaveT = setTimeout(function () { fanSaveT = 0; if (H.live()) save(); }, 2500); }
    /* the whole sheet as the phone shows it: a message that got lost is made good by the next one */
    function fanSet(key, p, b) {
      var F = ui.fan.f, s = F.sheets[key], i, want = [0, 1, 2, 3, 4].map(function (j) { return p && p[j] != null ? String(p[j]) : null; }); want.push(b != null && F.bonus ? String(b) : null);
      if (!s || s.p.concat([s.b]).every(function (x, j) { return (x || null) === want[j]; })) return;
      for (i = 0; i < 6; i++) MX.Fantasy.pick(G, key, i, null);
      for (i = 0; i < 6; i++) if (want[i]) MX.Fantasy.pick(G, key, i, want[i]);
    }
    /* a phone's picks: {r: the round, s: the phone's page, n: its counter, p: [5], b, auto: fill the empty places in, done, skip} or {want: 1} (it has no list) */
    function fanView(c, d) {
      var k = ixOf(c), f = ui.fan, FA = MX.Fantasy; if (k < 0 || !d || typeof d !== "object") return;
      stats.fanMsgs = (stats.fanMsgs || 0) + 1;
      if (d.want) { delete qSent[c]; H.push(c, safeSt(c, null)); return; }
      var n = +d.n || 0, key = "h" + k, was = f && f.ready[k];
      if (!f || !f.open || !f.f || f.f.locked || +d.r !== f.ri || (d.s === f.ses[k] && n <= (f.seq[k] || 0))) { H.push(c, safeSt(c, null)); return; }   /* too late, or said twice: the phone gets what the TV has */
      f.ses[k] = d.s; f.seq[k] = n;
      if (d.skip) FA.skip(G, key); else { FA.skip(G, key, false); fanSet(key, d.p, d.b); if (d.auto) FA.auto(G, key); }
      f.ready[k] = d.skip ? "skip" : d.done && FA.done(G, key) ? "in" : "";
      if (f.ready[k] && !was) stats.fanDone = (stats.fanDone || 0) + 1;
      if (f.ready[k]) save(); else fanSaveSoon();
      renderPicks(); H.push(c, safeSt(c, null)); fanCheck();
    }
    function fanSeat(c, back) {   /* a phone left (the computer fills its sheet in at the end) or somebody took the seat (a sheet the computer filled is his to change) */
      var k = ixOf(c), f = ui.fan; if (k < 0 || !f || !f.open) return;
      if (back) { delete qSent[c]; if (f.ready[k] === "cpu") f.ready[k] = ""; }
      else if (!f.ready[k] && !H.isPhone(c)) { MX.Fantasy.auto(G, "h" + k); f.ready[k] = "cpu"; }
      renderPicks(); fanCheck();
    }
    function fanClose() {   /* the TV goes on: whatever a person left empty is filled in for him (No picks today stays empty) */
      var f = ui.fan; if (!f || !f.open) return; f.open = false;
      G.humans.forEach(function (h, k) { if (!f.ready[k] && !MX.Fantasy.done(G, "h" + k)) MX.Fantasy.auto(G, "h" + k); });
      save();
    }
    /* ---- what a phone gets ---- */
    function qWire(f) {
      var Q = f.q, T = MX.Quali.fmt, red = redId();
      return { t: Q.title, w: Q.kind || "", s: Q.ses, cut: Q.cut, rows: Q.rows.map(function (r) {
        var x = [r.id, r.place, r.plate, r.name, r.bike || "", r.t1 == null ? "" : T(r.t1), r.t2 == null ? "" : T(r.t2), T(r.best), r.place === 1 ? "" : MX.Time.fmtGap(r.gap / 1000), r.extra ? 2 : r.prov ? 1 : 0, r.town || "", r.extra ? "" : MX.Quali.story(G, r.id)];
        if (r.id === red) x.push(1); return x; }) };
    }
    function fanMine(k, ri) {   /* this phone's scoring sheet */
      var F = MX.Fantasy.at(G, ri), s = F && F.sheets["h" + k], r = F && F.res && F.res.byKey["h" + k]; if (!s) return null; if (!r) return { skip: 1 };
      return { pts: r.pts, x: r.x, au: s.auto ? 1 : 0, rows: (r.rows || []).map(function (q) { var R = q.id && G.riders[q.id]; return [MX.Fantasy.slotName(F, q.slot), R ? R.plate : "", R ? R.name : "", R ? R.bike : "", q.place, q.how, q.pts, q.slot === 5 ? 1 : 0]; }) };
    }
    function fanMini(k) {   /* the closed sheet, small, while the round is raced: [[place, plate, name, bike, red]] */
      if (!fOn() || !G.round || G.round.done || (ui.fan && ui.fan.open)) return null;
      var F = MX.Fantasy.at(G, G.ri), s = F && !F.res && F.sheets["h" + k]; if (!s || s.skip || !s.p) return null;
      return s.p.concat(F.bonus ? [s.b] : []).map(function (id, i) { var R = id && G.riders[id]; return R ? [MX.Fantasy.slotName(F, i), R.plate, R.name, R.bike, R.id === redId() ? 1 : 0] : null; }).filter(Boolean);
    }
    function fanSt(st, c, k) {
      var f = ui.fan, pn = st.panel, kd = pn ? pn.kind : "";
      if (f && (kd === "quali" || kd === "picks")) {
        st.mid = G.humans[k]; st.q = { k: f.key }; if (qSent[c] !== f.key) { qSent[c] = f.key; st.q.d = f.wire || (f.wire = qWire(f)); }
        var s = f.f && f.f.sheets["h" + k];
        if (s) st.fan = { r: f.ri, o: f.open ? 1 : 0, bn: f.f.bonus, p: s.p, b: s.b, d: f.ready[k] || "", n: f.seq[k] || 0, s: f.ses[k] || "" };
      } else if (kd === "fantasy") { st.mid = "h" + k; st.fan = { res: fanMine(k, pn.ri) }; }
      else if (kd !== "season" && kd !== "podium" && kd !== "final") { var m = fanMini(k); if (m && m.length) st.fan = { m: m }; }
    }
    /* ---- the TV ---- */
    function qPlate(r) { return '<span class="mx-pl' + (r.id === redId() ? " is-red" : "") + '" style="' + A.mkStyle(r.bike) + '">' + (r.plate != null ? r.plate : "-") + "</span>"; }
    /* a name its row would cut: the condensed face first, then the first name as an initial, then the last name alone (as fitPanel does for the results; measured again once the face has loaded) */
    function fitNames(again) {
      var p = $("mxpPanel"), cond = false; if (!p || p.hidden) return;
      Array.prototype.forEach.call(p.querySelectorAll("[data-fit]"), function (n) {
        var full = n.getAttribute("data-fit"), cut = function () { return cutW(n); }; if (n.textContent !== full) n.textContent = full; n.classList.remove("is-cond"); if (!cut()) return;
        n.classList.add("is-cond"); cond = true; if (cut() && A.initialName) n.textContent = A.initialName(full); if (cut() && A.shortName) n.textContent = A.shortName(full);
      });
      if (cond && !again && document.fonts && document.fonts.load) try { if (!document.fonts.check('700 1em "MXW Barlow Condensed"')) document.fonts.load('700 1em "MXW Barlow Condensed"').then(function () { fitNames(true); }, function () { }); } catch (e) { }
    }
    function qLi(r, small) {
      var k = kOfId(r.id), T = MX.Quali.fmt, lap = function (t) { return t == null ? "crashed" : T(t); };
      return '<li class="' + (k >= 0 ? "is-me" : "") + '"' + (k >= 0 ? ' style="--seat:' + hex(k) + '"' : "") + '><span class="mxpf-p">' + r.place + "</span>" + qPlate(r) + '<span class="mxpf-n"><b data-fit="' + esc(r.name) + '">' + esc(r.name) + "</b>" +
        (small ? "" : '<span>' + esc((r.bike || "Privateer") + " · " + lap(r.t1) + " · " + lap(r.t2)) + "</span>") + '</span><span class="mxpf-t"><b>' + T(r.best) + "</b>" + (small ? "" : "<span>" + (r.place === 1 ? "fastest" : esc(MX.Time.fmtGap(r.gap / 1000))) + "</span>") + "</span></li>";
    }
    function qualiPanel(picks) {
      var f = ui.fan, Q = f.q, c = G.cal[G.ri], b = Q.rows[0], T = MX.Quali.fmt, last = Q.rows[Q.cut - 1], out = Q.rows.filter(function (r) { return r.extra; }).length;
      var mine = G.humans.map(function (h, k) { return { k: k, r: MX.Quali.rowOf(Q, h) }; }).filter(function (x) { return x.r; }).sort(function (x, y) { return x.r.place - y.r.place; }), more = mine.length > 6 ? mine.length - 5 : 0;
      var chips = (more ? mine.slice(0, 5) : mine).map(function (x) { return '<span class="mxpf-me" style="--seat:' + hex(x.k) + '"><b>' + ord(x.r.place) + "</b> " + esc(x.r.name) + (x.r.prov ? " (provisional)" : "") + "</span>"; }).join("") + (more ? '<span class="mxpf-me is-more">+' + more + " more on the phones</span>" : "");
      var p = panel({ kind: "quali", eyebrow: roundOf(G.ri) + " · " + (Q.kind || c.venue || ""), title: Q.title + " · " + Q.city,
        sub: "Fastest today: <b>#" + esc(b.plate) + " " + esc(b.name) + "</b>, " + esc(T(b.best)), sum: '<div class="mxpf-mine">' + chips + "</div>",
        body: '<ol class="mxpf-ten" aria-label="The ten fastest">' + Q.rows.slice(0, 10).map(function (r) { return qLi(r); }).join("") + '</ol><p class="mxpf-cut">' + esc("The fastest " + Q.cut + " ride " + dayW() + "." + (last ? " Last one in: #" + last.plate + " " + last.name + ", " + T(last.best) + "." : "") + (out ? " " + plural(out, "rider") + (out === 1 ? " goes home." : " go home.") : "")) + "<span>" + esc("Times: " + Q.ses.map(function (x) { return x.toLowerCase(); }).join(", ")) + "</span></p>",
        buttons: [picks ? { id: "go", label: "Pick your top five", sub: "on your phones" } : { id: "go", label: "Next: the line-up" }], countdown: 30000, status: Q.title + ": " + Q.city, hint: picks ? "Phones: the whole list, and your picks" : "",
        info: { kind: "quali", title: Q.title, city: Q.city, w: Q.kind || "", dw: dayW(), fw: finalW(G.ri) } });
      fitNames(); return p;
    }
    function fanWho() {
      var f = ui.fan, of = f.f.bonus ? 6 : 5, out = G.humans.map(function (h, k) { var c = SEATS[k].color, s = f.f.sheets["h" + k] || { p: [] }, n = s.p.filter(Boolean).length + (s.b ? 1 : 0), rd = f.ready[k];
        return { n: G.riders[h].name, hex: hex(k), cpu: !H.isPhone(c), rd: !!rd, t: rd === "skip" ? "No picks" : rd ? "Ready" : H.isAway(c) ? "Away" : n ? n + " of " + of : "Choosing" }; });
      Object.keys(f.f.sheets).forEach(function (key) { var s = f.f.sheets[key]; if (s.kind !== "human") out.push({ n: s.name, hex: "#c99f5e", rd: true, t: s.kind === "booth" ? "Commentator" : "Ready" });   /* (Adam and Eric pick too: said so, they read as two more players) */ });
      return out;
    }
    function renderPicks() {
      var box = $("mxpfWho"), f = ui.fan; if (!box || !f || !f.f) return;
      var L = fanWho(), cols = L.length > 6 ? 2 : 1;
      box.style.setProperty("--cols", String(cols)); box.style.setProperty("--rows", String(Math.ceil(L.length / cols)));
      box.innerHTML = L.map(function (x) { return '<div class="mxpf-w' + (x.rd ? " is-in" : "") + '" style="' + H.seatStyle(x.hex) + '"><i aria-hidden="true">' + esc((x.n.trim().charAt(0) || "?").toUpperCase()) + '</i><b><span data-fit="' + esc(x.n) + '">' + esc(x.n) + "</span>" + (x.cpu ? cpuIco() : "") + "</b><em>" + esc(x.t) + "</em></div>"; }).join("");
      var hw = $("mxpfHow"); if (hw) hw.hidden = L.length > 8; fitNames();
    }
    function picksPanel() {
      var f = ui.fan, Q = f.q, bn = f.f.bonus, P0 = MX.Fantasy.PTS, ph = SEATS.filter(function (s) { return H.isPhone(s.color); }).length;
      var p = panel({ kind: "picks", eyebrow: "Fantasy top five · round " + (G.ri + 1) + " · " + Q.city, title: "Pick your top five",
        sub: esc("On your phones, in secret: who finishes 1st to 5th in " + finalW(G.ri) + "?" + (bn ? " And who finishes exactly " + ord(bn) + "?" : "")),
        body: '<div class="mxpf-pk"><section><div class="mxpf-who" id="mxpfWho"></div><p class="mxpf-how" id="mxpfHow">' + esc("The exact place: " + P0.exact.slice(0, 4).join(", ") + " or " + P0.exact[4] + " points. One place off: " + P0.one + ". Somewhere else in the top five: " + P0.five + "." + (bn ? " The bonus place, " + ord(bn) + ": " + P0.bonus + "." : "")) + '</p></section><ol class="mxpf-list" aria-label="The ten fastest">' + Q.rows.slice(0, 10).map(function (r) { return qLi(r, true); }).join("") + "</ol></div>",
        buttons: [{ id: "go", label: "Close the picks", sub: "closes when " + (ph > 1 ? "everybody is" : "you are") + " ready" }], countdown: Math.round(90000 / f0()), onClick: fanSure, status: "Fantasy top five", hint: "Players: pick your top five on your phones",
        info: { kind: "picks", title: "Pick your top five", city: Q.city, w: Q.kind || "", dw: dayW(), fw: finalW(G.ri) } });
      renderPicks(); return p;
    }
    function f0() { return f() || 1; }   /* (the 90 s are 90 s at every Game speed) */
    /* OK pressed while somebody is still choosing: once more, please (OK pressed twice on the lap times must not close the picks); the end of the 90 s (panelT is 0 then) asks nobody */
    function fanSure() {
      var f = ui.fan, now = Date.now(), who; if (!panelT || !f || !f.open || fanAll()) return true;
      if (now - (f.arm || 0) < 8000 && now - f.arm > 600) return true; f.arm = now;
      who = SEATS.map(function (s, k) { return !f.ready[k] && H.isHuman(s.color) ? G.riders[G.humans[k]].name : ""; }).filter(Boolean);
      H.toast((who.length > 3 ? who.length + " riders are" : listNames(who) + (who.length > 1 ? " are" : " is")) + " still choosing. Press OK again to close the picks."); stats.fanSure = (stats.fanSure || 0) + 1; return false;
    }
    /* fix61 (brief 121): the announcers talk over the qualifying screen and the picks screen (the same calls as the solo page: game.js annShow; announce.js show61). When the picks are closed they
       may finish what they are saying over the line-up, but nobody is asked for a pick any more */
    function annShow(kind) { var bx = $("mxp"); if (bx) bx.classList.toggle("is-annshow", !!kind); if (booth && booth.phase && G) try { booth.phase(kind || "showend", { G: G, keep: !kind }); } catch (e) { } }
    async function qualiStep() {
      if (!qualiDue()) return;
      var f1 = fanBegin(); save();
      var people = !!f1.f && SEATS.some(function (s) { return H.isHuman(s.color); }), allIn = new Promise(function (r) { f1.allIn = r; }), qp = qualiPanel(people); annShow("quali"); var why = await Promise.race([qp, allIn]); if (!H.live()) return;
      stats.quali = (stats.quali || 0) + 1;
      if (people && why !== "all" && !fanAll()) { var pp = picksPanel(); annShow("picks"); await Promise.race([pp, allIn]); if (!H.live()) return; }
      annShow(""); fanClose();
    }
    /* ---- the points of the round and the season's table ---- */
    function fanLast() { if (!fOn()) return null; var rs = G.results[G.results.length - 1], F = rs && MX.Fantasy.at(G, rs.ri); return F && F.res && !F.old ? { rs: rs, F: F } : null; }
    function fanHex(key) { return /^h\d+$/.test(key) ? hex(+key.slice(1)) : "#c99f5e"; }
    function fanTab(rows, lab) {   /* rows: [{key, name, place, pts, x}] */
      var cols = rows.length > 8 ? 2 : 1, per = Math.ceil(rows.length / cols);
      return '<ol class="mxpf-tab' + (cols > 1 ? " is-two" : "") + '" style="--cols:' + cols + ";--rows:" + per + '" aria-label="' + esc(lab) + '">' + rows.map(function (r) {
        return '<li class="' + (/^h/.test(r.key) ? "is-me" : "") + (r.place === 1 ? " is-top" : "") + '" style="--seat:' + fanHex(r.key) + '"><span class="mxpf-p">' + r.place + '</span><span class="mxpf-n"><b data-fit="' + esc(r.name) + '">' + esc(r.name) + '</b></span><em>' + esc(r.x) + '</em><span class="mxpf-t"><b>' + esc(r.pts) + "</b></span></li>"; }).join("") + "</ol>";
    }
    async function fantasyPanel(back) {
      var X = fanLast(); if (!X) return;
      var F = X.F, rs = X.rs, c = G.cal[rs.ri], by = F.res.byKey, ks = Object.keys(F.sheets), FA = MX.Fantasy;
      var tn = ks.filter(function (k) { return by[k]; }).sort(function (a, b) { return by[b].pts - by[a].pts || by[b].x - by[a].x || ks.indexOf(a) - ks.indexOf(b); }).map(function (k, i) { return { key: k, name: F.sheets[k].name, place: i + 1, pts: by[k].pts, x: by[k].x ? by[k].x + " exact" : "" }; });
      tn.forEach(function (r, i) { var q = tn[i - 1]; if (q && q.pts === r.pts && by[q.key].x === by[r.key].x) r.place = q.place; });   /* (a tie shares its place: three players on 65 were 1st, 2nd and 3rd by their seats) */
      var sz = FA.standings(G).map(function (r) { return { key: r.key, name: r.name, place: r.place, pts: r.pts, x: r.rounds > 1 ? "best " + r.best : "" }; });
      var fin = rs.cls.filter(function (id) { return rs.main.indexOf(id) >= 0; }), slots = [0, 1, 2, 3, 4].concat(F.bonus ? [5] : []);
      var key = '<ol class="mxpf-key" style="--n:' + slots.length + '" aria-label="How it ended">' + slots.map(function (s) { var id = fin[s < 5 ? s : F.bonus - 1], R = id && G.riders[id]; return '<li class="' + (s === 5 ? "is-bn" : "") + '"><span>' + esc(FA.slotName(F, s) + (s === 5 ? " (bonus)" : "")) + "</span>" + (R ? plateHTML(R) + '<b data-fit="' + esc(R.name) + '">' + esc(R.name) + "</b>" : "<b>-</b>") + "</li>"; }).join("") + "</ol>";
      var w = tn[0], wn = tn.filter(function (r) { return r.place === 1; }).map(function (r) { return "<b>" + esc(r.name) + "</b>"; }), none = ks.filter(function (k) { return !by[k]; }).map(function (k) { return F.sheets[k].name; });
      stats.fanPanels = (stats.fanPanels || 0) + 1;
      var bxF = $("mxp"); if (bxF) bxF.classList.add("is-annshow");   /* this panel takes the whole height: the announcers' box sits inside it beside the button (as on the qualifying and picks panels), not over it */
      var p = panel({ kind: "fantasy", stay: !!back, eyebrow: roundOf(rs.ri) + " · " + (c.city || c.venue), title: "Fantasy points",
        sub: w && w.pts ? "Best of the round: " + listNames(wn) + ", with " + plural(w.pts, "point") + (wn.length > 1 ? " each" : "") + (w.pts >= FA.PTS.perfect ? ": a perfect round!" : ".") + (none.length ? " " + esc(listNames(none)) + ": no picks this round." : "") : "No points in this round.",
        body: '<div class="mxpf-fan">' + key + '<div class="mxpf-two"><section><h3>' + (dayW() === "today" ? "Today" : "Tonight") + "</h3>" + fanTab(tn, "Points of this round") + "</section><section><h3>The season, " + plural(G.results.length, "round") + "</h3>" + fanTab(sz, "The season's fantasy table") + "</section></div></div>",
        buttons: [{ id: "go", label: back ? "Back to the standings" : G.over ? (G.one ? "The winner" : "The champion") : "Season standings" }], countdown: 20000, status: "Fantasy points", hint: "Phones: your own sheet",
        info: { kind: "fantasy", title: "Fantasy points", ri: rs.ri, city: c.city || c.venue, dw: dayW(), ms: missW(rs.ri), of: tn.length, tn: tn.map(function (r) { return [r.key, r.place, r.pts]; }), sz: sz.map(function (r) { return [r.key, r.place, r.name, r.pts, by[r.key] ? by[r.key].pts : null]; }) } });
      fitNames(); try { await p; } finally { if (bxF) bxF.classList.remove("is-annshow"); }
    }
    function fanFirst() { if (!G || !G.over || !fOn()) return null; var T = MX.Fantasy.standings(G); return T.length && T[0].pts > 0 ? T[0] : null; }
    function fanChampion() { var w = fanFirst(); return w ? "Fantasy top five: " + w.name + " wins with " + plural(w.pts, "point") + "." : ""; }   /* (the same words on the solo page's champion screen) */
    function fanText(id) { if (!fOn()) return ""; var r = MX.Fantasy.standings(G).filter(function (x) { return x.key === id; })[0]; return r && r.rounds ? ", fantasy " + r.pts : ""; }

    /* ---------- brief 120: THE SEASON IN NUMBERS for the Victory (as the other games show theirs; the solo page: rounds, your place, wins, holeshots) ----------
       A person: his place, his titles (every season handed on counts), wins, podiums, his best place when he won nothing, his fantasy points, his holeshots. The TV: the rounds and the numbers of the best-placed PERSON at
       the table (who is only away counts too), with his name when there are more people; a computer's, always with his name, only when nobody is a person; every phone: its own rider's. */
    function numsOf(id) {
      var r = S.standings(G).filter(function (x) { return x.id === id; })[0]; if (!r) return [];
      var p = G.carry && G.carry.people && G.carry.people[id], t = (p ? p.titles | 0 : 0) + (G.over && r.place === 1 ? 1 : 0), w = r.wins | 0, pd = r.pod | 0, out = [["place", ord(r.place)]];
      if (t) out.push([t === 1 ? "title" : "titles", t]); if (w) out.push([w === 1 ? "win" : "wins", w]); out.push([pd === 1 ? "podium" : "podiums", pd]); if (!w && r.best) out.push(["best place", ord(r.best)]);
      if (fOn()) { var f = MX.Fantasy.standings(G).filter(function (x) { return x.key === id; })[0]; if (f && f.rounds) out.push([f.pts === 1 ? "fantasy point" : "fantasy points", f.pts]); }
      return out;
    }
    function minesOf() { var o = {}; G.humans.forEach(function (h, k) { if (SEATS[k]) { var l = numsOf(h); if (l.length) { var q = (G.st[h] || {}).hsAll | 0; l[0] = ["your place", l[0][1]]; if (q && l.length < 6) l.push([q === 1 ? "holeshot" : "holeshots", q]); o[SEATS[k].color] = l; } } }); return o; }
    function tvNums() {
      var table = S.standings(G).filter(function (x) { return x.human; }), men = table.filter(function (x) { return isPerson(x.id); }), best = men[0] || table[0], nr = G.one ? 1 : G.cal.length, out = [[nr === 1 ? "round" : "rounds", nr]]; if (!best) return out;
      var many = men.length > 1, named = many || !men.length, l = numsOf(best.id).slice(1), nm0 = G.riders[best.id].name; if (l.length > 3) l = l.filter(function (x) { return x[0] !== "best place"; });
      if (l.length > 3) out = []; l.forEach(function (x) { out.push([named ? x[0].replace("fantasy points", "fantasy").replace("fantasy point", "fantasy") + ", " + nm0 : x[0], x[1]]); }); return out.slice(0, 4);
    }

    /* ================= start ================= */
    layoutPip();
    var at = null;   /* brief 120: the screen a continued season opens on */
    if (cont) {
      redK = ""; cutK = ""; stats.resumed = true; at = back.at;
      if (booth) booth.newSeason(back.ann);   /* the announcers: a fresh commentator with what the saved season remembered */
      try { if (D && S.attachTiming) S.attachTiming(G, D); else S.upgrade(G); } catch (e) { }
      if (G.lenNote) {   /* an old save's race under way now runs its real length (season.js): said once, as mxwar/game.js lenWords does */
        var ln = G.lenNote; delete G.lenNote;
        var lw = ln.half ? "half its real length" : "its real length";
        setTimeout(function () { if (H.live()) H.toast(ln.done >= ln.real ? "This race now runs " + lw + ": " + plural(ln.real, "lap") + ". " + ln.done + " are done, so the checkered flag falls this lap." : "This race now runs " + lw + ": " + plural(ln.len, "lap") + (ln.done > 0 ? " (" + ln.done + " done)" : "") + "."); }, 2600);
      }
      G.humans.forEach(function (hid, k) { seatName(k); }); bankNames();   /* (a new person on a computer's rider: his name; everybody else is called what he was) */
      G.o.skill = H.skill();
      ui.ph = "panel"; head(); await dayAttach(back && back.day); if (!H.live()) return; save();   /* (an old save gets its companions here; the small class's earlier rounds are simulated quietly) */
    } else {
      var humans = await signup(); if (!H.live()) return;
      if (cfg.one && MX.OneRace) { var r1 = MX.OneRace.find(D, cfg.oneN); cfg.oneN = r1 ? r1.n : null; }
      var opts = { one: cfg.one ? cfg.oneN : null, length: cfg.length, war: warOpts(cfg), fill: effOpts(cfg).fill, nonTitle: effOpts(cfg).nonTitle, skill: H.skill(), quali: effOpts(cfg).quali ? "on" : "off", fantasy: effOpts(cfg).quali && effOpts(cfg).fantasy ? "on" : "off", rivals: MX.Rivals && effOpts(cfg).rivals ? "on" : "off", rough: MX.Rough ? effOpts(cfg).rough : "off", injuries: MX.Injury ? "on" : "off", ruts: effOpts(cfg).ruts === false ? "off" : "on" }, MAXH = S.MAXH || 8;
      G = S.newSeason(D, IDX, opts, humans.slice(0, MAXH)); bankNames(); redK = ""; cutK = "";
      if (humans.length > MAXH) addRiders(G, humans.slice(MAXH));
      var chk = S.check(G); if (chk.length) stats.errors.push("check: " + chk.join("; "));
      await dayAttach(null); if (!H.live()) return;
      save();
    }
    head(); pushNow();
    /* the season: race (or sim) -> its results -> (the round's last race) the podium and the standings -> the next race */
    var learnedOver = !!(cont && G.over && !(at && /^(results|podium|fantasy)$/.test(at.k)));   /* a finished season picked up again from the save was learned from when it finished */
    for (;;) {   /* brief 107: one season after another: after the champion the same table goes on to the next season */
    var pend = null, from = "", straight = false;
    if (at && !G.race) {   /* brief 120: back to the screen the evening was left at (when it still fits the season: else the standings, as always) */
      var Lr = G.last, shown = !!(Lr && Lr.order && Lr.ri === (G.round ? G.ri : G.ri - 1) && (!G.round || G.round.cur > 0)), ended = !G.round && G.results.length > 0 && G.results[G.results.length - 1].ri === G.ri - 1;
      if (at.k === "results" && shown && (G.round || ended)) from = "results"; else if ((at.k === "podium" || at.k === "fantasy") && ended) from = at.k;
      else if (/^(quali|picks|lineup)$/.test(at.k) && lineupDue()) { pend = "watch"; straight = at.k === "lineup"; }   /* (the picks: the lap times first, once more) */
    }
    if (!from && !G.race && dayOn() && DAY.D.now) { await dayResume(); if (!H.live()) return; }   /* a continued evening left in the middle of a small race */
    while (H.live() && (!G.over || from)) {
      var r;
      if (from) r = { done: lastAsDone(G.last), simmed: !!(at && at.sim) };
      else if (G.race) r = { done: await raceShow(), simmed: false };
      else {
        var ch = pend; pend = null;
        if (!ch) {
          if (!G.results.length && !(G.round && G.round.races.some(function (x) { return x.res; }))) {
            var nx0 = nextRace(), cl = G.one ? [G.cal[G.ri]] : G.cal;   /* (the audit: one race shows its own track, not the 17-round calendar) */
            var rvS0 = rivSide(), bt0 = roundButtons(nx0); if (rvS0 && MX.Rivals.top(G, 2).length > 1) bt0.push({ id: "riv", label: "All rivalries" });   /* brief 95 B: the rivalries that came along from last season */
            setTimeout(function () { var h = document.querySelector("#mxpPanel .mxp-ph"); if (!h || !MX.TrackPick || h.querySelector(".mxp-pic")) return; var im = document.createElement("img"); im.className = "mxp-pic"; h.appendChild(im); MX.TrackPick.fill(im, G.sid, G.ri, false, G.cal.length); }, 0);   /* the next round's photograph beside the heading (mxwar/trackpick.js) */
            for (;;) {
            ch = await panel({ kind: "season", eyebrow: G.year + " " + LONG[G.series] + " · " + G.cls, title: G.one ? "One race: " + oneNm() : plural(cl.length, "round") + ", " + G.roster.length + " real riders",
              sub: esc((G.one ? "" : "Round 1: ") + (cl[0].city || cl[0].venue) + (cl[0].date ? ", " + fmtDate(cl[0].date) : "") + ". " + (dayW() === "today" ? "Today" : "Tonight") + ": " + progWords(G.round.F) + "." + (dayDue() ? " First: " + (morning(dayDue()) ? MX.Quali.ensure(G).title.toLowerCase() + ", then " : "") + "the " + dayDue().cls + " " + dayDue().label + "." : "") + carryTxt()),
              body: rivWith('<ol class="mxp-res"' + (rvS0 ? ' data-cols="2"' : "") + ' aria-label="The calendar">' + cl.map(function (c, i) { return '<li><span class="mxp-rp">' + (G.one ? G.ri + 1 : i + 1) + '</span><span class="mxp-rn">' + esc(c.city || c.venue) + '</span><span class="mxp-rx">' + esc(c.date ? fmtDate(c.date) : "") + (c.title || G.one ? "" : " · no points") + "</span></li>"; }).join("") + "</ol>", rvS0),   /* (the city and the date, as on the solo TV page: "City · Stadium" was cut with "..." in 9 of 17 rows; the stadium is named when its race comes up) */
              buttons: bt0, countdown: 20000, info: { kind: "season", title: G.year + " " + SHORTS[G.series] + (G.tier ? " " + G.cls : ""), next: roundNext(nx0) } });
            if (ch !== "riv" || !H.live()) break;
            await rivalsPanel("Back to the calendar"); if (!H.live()) return; }
          } else ch = await standingsPanel(true);
        }
        if (!H.live()) return;
        if (ch !== "sim") ch = "watch";
        if (dayOn()) { try { await DAY.D.sync(); } catch (e) { } if (!H.live()) return; }   /* (the smaller class's rounds that lie before this race, quietly: a round with no twin in the big class's calendar) */
        if (morning(dayDue())) { await qualiStep(); if (!H.live()) return; qSeen = G.sid + "|" + G.ri; }   /* (2026-12-28, the owner: "in real life both classes practise in the morning": on a race day made from now on the big class's qualifying and picks come before the day's first small race) */
        if (dayDue()) { var smallSim = ch === "sim"; ch = "watch"; await dayRun(smallSim); if (!H.live()) return; if (DAY.off) H.toast("On with the " + dayBig() + "."); }   /* the small class's race first (a Moto 2 too): watched, or decided at once with "Go to the 250s" */
        if (lineupDue()) { if (!straight) await qualiStep(); straight = false; if (!H.live()) return;   /* fix49: qualifying and the picks before the round's first line-up */
          var lc = await lineupPanel(ch); if (!H.live()) return; if (lc === "sim" || lc === "watch") ch = lc; }
        r = await goNext(ch);
      }
      if (!H.live()) return;
      if (!r.done) continue;
      var after = "", now = from || "results"; if (from && !G.round) ui.pendRound = { e: "roundDone", ri: G.ri - 1 }; from = "";
      if (now === "results" && !r.simmed && !ui.noShow && r.done && MX.Show && MX.Show.last && MX.Show.last() && MX.Show.last().key === r.done.key) { var pw = ""; try { pw = await tvShow("post"); } catch (e) { stats.errors.push("post show: " + (e && e.message || e)); } if (!H.live()) return; if (pw === "skip") ui.noIv = true; }   /* (OK or Skip on the show: straight to the results) */   /* number 14: the show after the flag: this race's highlights, then the results */
      try { (window.__ivlog = window.__ivlog || []).push("site now=" + now + " simmed=" + !!r.simmed + " rv=" + (typeof rv !== "undefined" && !!rv) + " hasIv=" + !!(typeof rv !== "undefined" && rv && rv.interview) + " owns=" + !!ui.showOwnsInterviews); } catch (e3) { }
      if (now === "results" && !r.simmed && typeof rv !== "undefined" && rv && rv.interview && !ui.showOwnsInterviews && !ui.noIv) { try { await rv.interview(G, function () { try { pushSoon(); } catch (e7) { } }); } catch (e) { } if (!H.live()) return; }   /* number 15: the winner and a rider with a story, on the stage, before the results */
      ui.noIv = false;
      if (now === "results") after = await resultsPanel(r.done, r.simmed);
      if (!H.live()) return;
      if (ui.pendRound) {
        if (now !== "fantasy") await podiumPanel(); ui.pendRound = null; if (!H.live()) return;
        await fantasyPanel(); if (!H.live()) return;   /* fix49: the picks' points */
        if (G.over) break;
        pend = await standingsPanel(true); if (!H.live()) return;
      } else pend = after === "sim" ? "sim" : "watch";
    }
    if (!H.live()) return;
    at = null;
    /* ---- the season's end: the champion's podium, then the next season (brief 107) or the Victory ---- */
    try { if (BR && BR.learn && !learnedOver) BR.learn(G); } catch (e) { }
    learnedOver = false;
    save();   /* (the finished season stays saved until it is continued or the Victory is shown) */
    var L = S.standings(G), ch0 = G.riders[G.one ? oneWin() : L[0].id];
    recordPartySeason();   /* the record book: ONE entry for every finished season (its own id: a second pass, a retry or the Victory writes nothing more) */
    ui.ph = "over";
    H.sfx("win"); var Bc = BG(); if (Bc && Bc.celebrate && !reduced()) try { Bc.celebrate(); } catch (e) { }
    var nxC = S.nextChoices(G, IDX), NW = S.nextWords(nxC), fbtn = [];
    if (nxC.next) fbtn.push({ id: "next", label: NW.main, sub: NW.note || "same riders, same rules" });
    if (nxC.other) fbtn.push({ id: "other", label: NW.other });
    fbtn.push({ id: "go", label: "The Victory" });
    var goOn = false;
    for (;;) {   /* the champion's panel: a failed download of the next year's file leaves it up (the finished season stays saved; only The Victory ends it) */
      var pick = await panel({ kind: "final", ph: "over", eyebrow: G.one ? "One race · " + G.year + " " + LONG[G.series] : G.year + " " + LONG[G.series] + " · " + G.cls + " · season over", title: G.one ? ch0.name + " wins " + oneNm() : ch0.name + " is the " + G.year + " champion",
        sub: esc(G.one ? "#" + ch0.plate + (ch0.bike ? ", " + ch0.bike : "") + " · " + oneNm() + ", " + G.year : "#" + ch0.plate + (ch0.bike ? ", " + ch0.bike : "") + " · " + plural(L[0].pts, "point") + " and " + plural(L[0].wins || 0, "win") + " in " + plural(G.cal.length, "round") + "." + (NW.note ? " " + NW.note : "")), sum: fanChampion() ? '<div class="mxpf-champ">' + esc(fanChampion()) + "</div>" : "",
        body: '<div class="mxp-podwrap"><div class="mxp-pod">' + podiumHTML(L.slice(0, 3).map(function (r) { return r.id; }), function (id) { var x = L.filter(function (q) { return q.id === id; })[0]; return plural(x.pts, "pt"); }) + "</div>" +
          '<ol class="mxp-res" data-cols="2" aria-label="Final standings">' + capRows(L.map(function (r) { return r.id; }), 16).map(function (x) { if (x.sep) return '<li class="is-sep" aria-hidden="true">...</li>'; var r = L[x.p - 1]; return resLi(r.id, r.place, '<span class="mxp-rx">' + r.pts + "</span>"); }).join("") + "</ol></div>",
        buttons: fbtn, countdown: nxC.next ? 20000 : 12000, hint: nxC.next ? "OK: " + NW.main + " (or any phone)" : "",
        info: { kind: "final", title: ch0.name + (G.one ? " wins " + oneNm() : " is the champion"), fc: fanChampion(), mine: minesOf(), pod: L.slice(0, 3).map(function (r) { return G.riders[r.id].name; }), nx: fbtn.map(function (x) { return { id: x.id, label: x.label }; }) } });
      if (!H.live()) return;
    if (pick === "next" || pick === "other") {
      var tgt = pick === "other" ? nxC.other : nxC.next, D2 = null, G2 = null;
      try { D2 = await loadSeason(tgt.id); } catch (e) { D2 = null; }
      if (!D2) { H.toast("Couldn't load the " + tgt.year + " season (offline?). Try again, or press The Victory."); ui.ph = "over"; continue; }
      if (!H.live()) return;
      if (D2) { try { G2 = S.nextSeason(G, D2, IDX); } catch (e) { stats.errors.push("nextSeason: " + (e && e.message || e)); H.toast("The next season can't be raced. Try again, or press The Victory."); ui.ph = "over"; continue; } }
      if (G2) {
        G = G2; D = D2; redK = ""; cutK = ""; where = { k: "" }; ms0 = H.playMs ? H.playMs() : 0; G.o.skill = H.skill(); stats.nextSeasons = (stats.nextSeasons || 0) + 1;
        ui.rc = null; ui.pendRound = null; ui.pendSeason = null; ui.lastDone = null; ui.lineSeen = null; ui.fan = null; ui.log = []; ui.order = []; ui.pinfo = null; ui.ph = "panel"; luCols = null;
        if (booth) booth.newSeason(null);   /* the announcers: a fresh commentator for the new season (the career book keeps what the people did) */
        var chk2 = S.check(G); if (chk2.length) stats.errors.push("check: " + chk2.join("; "));
        await dayAttach(null); if (!H.live()) return;
        save(); head(); pushNow();
        goOn = true;
      }
    }
    break;
    }
    if (goOn) continue;
    break;
    }   /* (the end of the loop of seasons) */
    /* (2026-12-29: the board behind the Victory is the champion's panel, its buttons gone (the game is over: the host's Play again and New Game stand under it). "See the board"
       showed the race view left behind: an empty leader board, the flat track and a grey box) */
    stopCountdown(); panelRes = null; var pEnd = $("mxpPanel"), aEnd = pEnd && !pEnd.hidden ? pEnd.querySelector(".mxp-acts") : null; if (aEnd) aEnd.parentNode.removeChild(aEnd); else hidePanel();
    ui.pinfo = { kind: "final", title: ch0.name + " is the champion", mine: minesOf(), pod: L.slice(0, 3).map(function (r) { return G.riders[r.id].name; }) };
    status(ch0.name + " is the " + G.year + " champion"); H.hint("Season over");
    pushNow();
    H.over(ch0.name, tvNums(), minesOf());   /* (the host clears the saved game: a finished season is never offered again) */
    var mp = $("mxp"); if (mp) mp.classList.add("is-over");
    if (aEnd) { fitPanel(); fitNames(); }   /* (the lists take the room the buttons left, in the end's shorter frame) */
  }

  P.define(ID, {
    defaults: defaults,
    restore: clean,
    openSeats: "rider",   /* brief 120: when a saved season is continued a new person may take a rider the computer rode (the host's word for a seat) */
    saveKit: SAVE,
    ownRecords: true,   /* brief 120: recordPartySeason writes the record book, once for every finished season (the host's own entry at the Victory was a second one) */
    versionName: versionName,
    lobby: lobby,
    start: start,
    menuNote: function () { return rvLive ? "the race waits while this is open" : ""; },   /* the host's Menu line (the Menu pauses a race: menuUp) */
    noWait: true
  });
  SAVE.adopt();   /* the old private autosave moves into the host's saved game, once */
})();
