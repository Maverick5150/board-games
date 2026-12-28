/* CONNECT 4 in Party Mode: the TV side (firestick/games/README.md is the guide; the registry line is in games/registry.js).
   The rules are the solo game's own engine (../connect4/engine.js: pure, plain-JSON state, snapshot(G, seat), House rows) and the computers are
   its brain (../connect4/brain.js: Easy / Medium / Hard / Expert). This file only drives them on the TV for exactly 2 seats (seat 0 = red, seat 1 =
   yellow), a phone or a computer in each:
   - the lobby: the four Versions (Classic, PopOut, Pop 10, 5-in-a-Row) and every House row of the engine for that Version (the rows the Version
     fixes are hidden, rows that could change nothing are hidden) each with a one-line description; an "Expert computer" switch of our own (the host's
     Computer skill row gives Easy / Normal / Hard; Normal plays the engine's Medium); "Youngest player" for the 2018 sheets' rule;
   - who goes first: the engine's own rule (the players decide, the youngest, take turns, the loser, or a coin toss), the coin toss as the shared show;
   - the table: a big lapis board with round holes and red / yellow discs that FALL from the top of their column, a pop that lets the column above
     drop one space, the winning cells pulsing, a banner for every event, the column the active phone hovers over as a ghost disc, the Pop 10 keepers;
   - computers: the Brain, with a visible "thinking" beat (the search is timed, then the move waits out the rest of the beat) and the chosen column
     shown as a ghost before the disc drops; the Brain's node budgets scale to the device (one short benchmark) so Expert never freezes a slow TV;
   - phones: select-then-confirm (a tapped column shows a ghost on the TV and the phone, Drop confirms), Pop / Put back / Swap as their own controls.
   Test hooks: window.__c4p (G, counters, rig(), state()). Never used by players. */
(function () {
  "use strict";
  var P = window.PartyGames, C4 = window.Connect4, E = C4 && C4.Engine;
  if (!P || !E) return;
  var ID = "connect4", PREV = null;   // PREV: how the last game here ended (the House starters "take turns" and "the loser starts" read it)
  function BG() { return window.BGUI || null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
  function calm() { var B = BG(); return reduced() || !!(B && B.effects && B.effects.get && B.effects.get() === "reduced") || document.hidden; }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  var DISC = ["Red", "Yellow"];

  /* ---------- the game's look: icons and stage motifs (the music is the closest existing style, rummy500; an own style is a later job) ---------- */
  var GLYPHS = {
    disc: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.6"/>',
    grid4: '<rect x="3.5" y="4" width="17" height="15.5" rx="2.5"/><circle cx="8.5" cy="9" r="1.7"/><circle cx="15.5" cy="9" r="1.7"/><circle cx="8.5" cy="14.5" r="1.7"/><circle cx="15.5" cy="14.5" r="1.7"/>'
  };
  (function register() {
    var B = BG(); if (!B) return;
    try {
      if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { if (!B.icon.has || !B.icon.has(k)) B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(ID, "grid4"); }
      if (B.stage && B.stage.register) B.stage.register(ID, { motifs: ["disc", "grid4"] });
    } catch (e) { }
  })();

  /* ---------- the CSS (scoped by html[data-pgame="connect4"]) ---------- */
  var Q = 'html[data-pgame="connect4"] ';
  var CSS = [
    'html[data-pgame="connect4"], html[data-game="connect4"] { --accent: #9bb8ff; --accent-bright: #c9d9ff; --accent-deep: #0f1a46; --accent-ink: #0a1030; --accent-text: #b9ccff; --accent-paper: #2a4aa8; --accent-glow: rgba(120, 160, 255, .3); --c4-lapis-hi: #4a7bff; --c4-lapis: #2450c8; --c4-lapis-lo: #14307f; }',
    /* the discs: red and yellow, the same on the TV, the phones and the art */
    Q + ".is-r{--d:#e5372b;--d-hi:#ff9d8e;--d-lo:#9c150c;--d-ring:#7d0f08}",
    Q + ".is-y{--d:#ffc61a;--d-hi:#fff6b8;--d-lo:#c98306;--d-ring:#a76a04}",
    Q + ".c4-disc,.c4-ghost,.c4-sw{position:relative;border-radius:50%;background:radial-gradient(circle at 38% 32%,var(--d-hi) 0%,var(--d) 46%,var(--d-lo) 100%)}",
    Q + ".c4-disc::before,.c4-ghost::before{content:'';position:absolute;inset:17%;border-radius:50%;border:max(2px,calc(var(--cs,40px) * .045)) solid var(--d-ring);opacity:.4}",
    Q + ".c4-disc::after,.c4-ghost::after{content:'';position:absolute;left:21%;top:17%;width:22%;height:22%;border-radius:50%;background:rgba(255,255,255,.34)}",
    Q + ".c4-sw{display:inline-block;flex:none;width:1.9rem;height:1.9rem;box-shadow:inset 0 0 0 2px rgba(0,0,0,.25),0 0 0 2px rgba(255,255,255,.18)}",
    /* the screen: the board on the left, the players on the right */
    Q + ".c4t{display:grid;grid-template-columns:minmax(0,1fr) 21rem;column-gap:1.5rem;width:100%;height:calc(100vh - 10.75rem);min-height:0}",
    Q + ".c4t.is-over{height:calc(100vh - 15.5rem)}",
    Q + ".c4t-main{display:flex;flex-direction:column;min-width:0;min-height:0}",
    Q + ".c4t-turn{position:relative;flex:none;height:4.4rem;display:grid;place-items:center;text-align:center;min-width:0}",
    Q + ".c4t-idle{display:flex;align-items:center;justify-content:center;gap:.8rem;max-width:100%;font:400 var(--fs-2xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap}",
    Q + ".c4t-idle span#c4TurnT{overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room for the tails of g p y inside the clip; the margin keeps the layout */
    Q + ".c4-banner{position:absolute;inset:.1rem 0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1rem;border-radius:var(--r-lg);background:linear-gradient(180deg,rgba(18,28,76,.97),rgba(8,12,34,.97));box-shadow:inset 0 0 0 1.5px var(--gold-200),0 .6rem 1.6rem rgba(0,0,0,.55);text-align:center;pointer-events:none;opacity:0;visibility:hidden;padding:0 1rem}",
    Q + ".c4-banner.is-on{opacity:1;visibility:visible}",
    Q + ".c4-banner b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 var(--fs-2xl)/1.1 var(--font-display);color:#ffe6a8;padding:.06em 0 .2em;margin:-.06em 0 -.2em}",
    Q + ".c4-banner span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--fw-ui-strong) var(--fs-sm)/1.25 var(--font-ui);color:#f6e9cf}",
    Q + ".c4-banner span:empty{display:none}",
    Q + ".c4-banner.is-win{background:linear-gradient(180deg,rgba(84,58,10,.97),rgba(30,20,4,.97))}",
    Q + ".c4-banner.is-calm{background:linear-gradient(180deg,rgba(14,17,40,.96),rgba(8,10,24,.96));box-shadow:inset 0 0 0 1px var(--line-2),0 .5rem 1.2rem rgba(0,0,0,.45)}",
    Q + ".c4-banner.is-calm b{color:var(--gold-100)}",
    Q + ".c4-area{flex:1;min-height:0;display:grid;place-items:center;overflow:visible}",
    /* the board: everything is sized from --cs (one cell, set by layout()), --W and --H (columns, rows) */
    Q + ".c4-frame{position:relative;user-select:none;width:calc(var(--cs) * (var(--W) + .6));height:calc(var(--cs) * (var(--H) + 1.85))}",
    Q + ".c4-strip{position:absolute;left:calc(var(--cs) * .3);top:0;width:calc(var(--cs) * var(--W));height:var(--cs)}",
    Q + ".c4-well{position:absolute;left:calc(var(--cs) * .3);top:calc(var(--cs) * 1.3);width:calc(var(--cs) * var(--W));height:calc(var(--cs) * var(--H))}",
    Q + ".c4-back{position:absolute;inset:0;background:#070920}",
    Q + ".c4-discs{position:absolute;inset:0;z-index:1}",
    Q + ".c4-plate{position:absolute;left:0;top:var(--cs);width:calc(var(--cs) * (var(--W) + .6));height:calc(var(--cs) * (var(--H) + .6));z-index:2;pointer-events:none;display:block}",
    Q + ".c4-disc{position:absolute;width:calc(var(--cs) * .8);height:calc(var(--cs) * .8);left:calc((var(--dc) + .1) * var(--cs));top:calc((var(--dr) + .1) * var(--cs));will-change:transform}",
    Q + ".c4-ghost{position:absolute;width:calc(var(--cs) * .8);height:calc(var(--cs) * .8);top:calc(var(--cs) * .1);left:calc((var(--gc) + .1) * var(--cs));opacity:.6;transition:left .12s ease-out;box-shadow:0 0 calc(var(--cs) * .3) rgba(255,255,255,.35)}",
    Q + ".c4-ghost[hidden]{display:none}",
    Q + ".c4-ghost.is-held{opacity:1;box-shadow:0 0 0 calc(var(--cs) * .05) #fff6c4,0 0 calc(var(--cs) * .35) rgba(255,236,150,.7);transition:none}",
    Q + ".c4-colhl{position:absolute;z-index:3;top:0;height:100%;left:calc(var(--gc) * var(--cs));width:var(--cs);background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.07));border-radius:calc(var(--cs) * .12);pointer-events:none;transition:left .12s ease-out}",
    Q + ".c4-colhl[hidden]{display:none}",
    Q + ".c4-rings{position:absolute;inset:0;z-index:4;pointer-events:none}",
    Q + ".c4-ring{position:absolute;box-sizing:border-box;width:calc(var(--cs) * .92);height:calc(var(--cs) * .92);left:calc((var(--dc) + .04) * var(--cs));top:calc((var(--dr) + .04) * var(--cs));border-radius:50%;border:calc(var(--cs) * .07) solid #fff6c4;box-shadow:0 0 calc(var(--cs) * .3) calc(var(--cs) * .06) rgba(255,236,150,.85);animation:c4pulse .9s ease-in-out 6}",
    Q + ".c4-ring.is-pop{border-color:#cfe0ff;box-shadow:0 0 calc(var(--cs) * .25) rgba(160,200,255,.8);animation:none}",
    '@keyframes c4pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.13)}}',
    Q + ".c4-foot{position:absolute;top:calc(var(--cs) * (var(--H) + 1.55));width:calc(var(--cs) * .5);height:calc(var(--cs) * .3);border-radius:0 0 calc(var(--cs) * .1) calc(var(--cs) * .1);background:linear-gradient(180deg,var(--c4-lapis-lo),#0a1a52);z-index:1}",
    Q + ".c4-foot--l{left:calc(var(--cs) * .5)}",
    Q + ".c4-foot--r{left:calc(var(--cs) * (var(--W) + .6 - 1))}",
    /* the column numbers (Dec 2026): 26 px or more in the TV picture, light with a dark edge */
    Q + ".c4-nums{position:absolute;z-index:4;left:calc(var(--cs) * .3);top:calc(var(--cs) * (var(--H) + 1.24));width:calc(var(--cs) * var(--W));height:calc(var(--cs) * .36);display:grid;grid-template-columns:repeat(var(--W),1fr);pointer-events:none}",
    Q + ".c4-nums i.is-on{color:#ffd27a;transform:scale(1.2)}",
    Q + ".c4-nums i{display:grid;place-items:center;font:800 max(1.55rem,calc(var(--cs) * .34))/1 var(--font-ui);font-style:normal;color:#eef3ff;text-shadow:0 0 .08em #000a2e,0 0 .08em #000a2e,0 0 .18em #000a2e,0 .05em .1em #000}",
    /* the side column: the two players, the keepers, the log */
    Q + ".c4t-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;min-height:0;padding-top:.15rem}",
    Q + ".c4t-meta{display:flex;flex-wrap:wrap;gap:.4rem .5rem}",
    Q + ".c4t-chip{display:inline-flex;align-items:center;padding:.25rem .75rem;border-radius:var(--r-pill);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-micro)/1.3 var(--font-ui);color:var(--text-1);white-space:nowrap}",
    Q + ".c4t-chip--v{color:var(--gold-100)}",
    Q + ".c4t-chip:empty{display:none}",
    Q + "#c4Pl.bg-players{grid-template-columns:minmax(0,1fr);gap:.6rem;padding:.25rem 0 0}",
    Q + "#c4Pl .bg-player{padding:.5rem .8rem .6rem .5rem}",
    Q + "#c4Pl .bg-token{width:2.25rem;height:2.25rem}",
    Q + "#c4Pl .bg-badge{flex:none;min-width:2.8rem;text-align:center}",
    Q + ".c4t-keep{display:grid;gap:.4rem}",
    Q + ".c4t-keep:empty{display:none}",
    Q + ".c4t-tray{display:flex;align-items:center;flex-wrap:wrap;gap:.2rem;padding:.35rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge)}",
    Q + ".c4t-tray b{flex:none;margin-right:.35rem;font:var(--fw-ui-strong) var(--fs-micro)/1 var(--font-ui);color:var(--text-2)}",
    Q + ".c4t-pip{flex:none;width:1.1rem;height:1.1rem;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.22);background:transparent}",
    Q + ".c4t-pip.on{box-shadow:none;background:radial-gradient(circle at 38% 32%,var(--d-hi),var(--d) 46%,var(--d-lo))}",
    Q + ".c4t-stat{margin:0;font:var(--fw-ui-strong) var(--fs-md)/1.3 var(--font-ui);color:var(--text-1)}",
    Q + ".c4t-say{display:flex;align-items:center;gap:.5rem;margin:0;min-height:1.6rem;font:italic 400 var(--fs-md)/1.3 var(--font-display);color:var(--text-2)}",
    Q + ".c4t-say:empty{display:none}",
    Q + ".c4t-log{list-style:none;margin:0;padding:.6rem .85rem;display:grid;gap:.3rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2)}",
    Q + ".c4t-log li:last-child{color:var(--text-1)}",
    Q + ".c4t-log li{text-wrap:pretty}",   /* (a line that wraps takes two words with it: never "6." alone on the next line) */
    Q + ".c4t-log:empty{display:none}",
    Q + ".c4t.is-over .c4t-log li:nth-last-child(n+3){display:none}",
    /* the lobby extras */
    Q + ".c4p-sec .ps-vdesc{margin-top:.5rem}",
    Q + ".c4p-sec .bg-row__desc{color:var(--text-2)}",
    /* the first-player coin */
    Q + ".bg-fp__face .c4-coin{display:grid;place-items:center;width:100%;height:100%;font:400 var(--fs-xl)/1 var(--font-display);color:#1d1a2a}",
    'html[data-pgame="connect4"][data-tv] body.ps-ingame .bg-toast{left:calc(98vw - 10.5rem);max-width:20rem}',
    'html[data-effects="reduced"] ' + Q + ".c4t *{animation:none !important}"
  ].join("\n");
  (function addCSS() { if (document.getElementById("c4t-css")) return; var st = document.createElement("style"); st.id = "c4t-css"; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- the lobby settings: {version, over: {house rules}, cpu: "skill" | "expert", youngest: Luxe seat number of the youngest phone} ---------- */
  function defaults() { return { version: "classic", over: {}, cpu: "skill", youngest: 0 }; }
  function clean(c) {
    var d = defaults(); if (!c || typeof c !== "object") return d;
    if (E.VERSIONS.some(function (v) { return v.id === c.version; })) d.version = c.version;
    var base = E.defaultOpts();
    if (c.over && typeof c.over === "object") Object.keys(c.over).forEach(function (k) { if (base.hasOwnProperty(k) && k !== "version" && k !== "youngest") d.over[k] = c.over[k]; });
    d.cpu = c.cpu === "expert" ? "expert" : "skill";
    d.youngest = Math.max(0, Math.floor(+c.youngest) || 0);
    return d;
  }
  /* the options the table is played with: the engine's normalize() (locked Version options, a size that fits the Version...) */
  function eff(c, n, yIx) {
    var x = {}, k; for (k in (c.over || {})) x[k] = c.over[k];
    if (x.first === "youngest") x.youngest = yIx == null ? 0 : yIx;
    return E.normalize(E.versionOpts(c.version, x), n || 2);
  }
  function versionOf(id) { return E.versionOf(id) || E.VERSIONS[0]; }
  /* a row whose switch cannot change the options (normalize would flip it back) is not offered */
  function noopRow(h, o, n) {
    if (h[2] !== "bool") return false;
    var a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[h[0]] = true; b[h[0]] = false; E.normalize(a, n); E.normalize(b, n);
    return a[h[0]] === b[h[0]];
  }
  /* the rows api.rules draws: the engine's House rows for this Version and rules, minus the no-op rows. The engine says [.., house (1 = House), ..];
     the Party lobby's row[4] means OFFICIAL, so it is flipped. */
  function rows(c, n) {
    var o = eff(c, n);
    return E.houseRows(o.version, n, o).filter(function (h) { return !noopRow(h, o, n); }).map(function (h) { return [h[0], h[1], h[2], h[3], h[4] ? 0 : 1]; });
  }
  /* the phones seated in the lobby, read from the host's seat cards (the lobby api has only their count): [{seat, name}] */
  function seatedPhones() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll("#players .bg-seatcard:not(.bg-seatcard--empty)"), function (el) {
      var nm = el.querySelector(".bg-seatcard__name"); out.push({ seat: +el.getAttribute("data-seat") || 0, name: nm ? nm.textContent.trim() : "" });
    });
    return out;
  }
  var lobbyObs = null, lobbySig = "";
  function lobby(api, cfg, el) {
    if (!cfg.over) cfg.over = {};
    var n = 2, o = eff(cfg, n), B = BG(), rowList = rows(cfg, n);
    var af = document.activeElement, keepId = af && af.id && /^c4p/.test(af.id) ? af.id : null;
    api.rules({ versions: E.VERSIONS, house: rowList, opts: function (c) { return eff(c, n); } });
    // one line under each rule: the engine's own description (api.rules draws the title only)
    Array.prototype.forEach.call(el.querySelectorAll("button[data-k]"), function (b) {
      var row = rowList[+b.getAttribute("data-k")], main = b.querySelector(".bg-row__main"); if (!row || !main || main.querySelector(".bg-row__desc")) return;
      var ds = E.HDESC[row[0]]; if (ds) main.insertAdjacentHTML("beforeend", '<span class="bg-row__desc">' + esc(ds) + "</span>");
    });
    var secs = el.querySelectorAll(".ps-sec"), vsec = secs[0], rsec = secs[1], vd = vsec && vsec.querySelector(".ps-vdesc");
    if (vd) vd.insertAdjacentHTML("beforeend", " <b>This table:</b> " + esc(E.describe(o) + ". " + ((C4.Brain && C4.Brain.NOTE) || "")));
    // the Expert computer switch (the host's Computer skill row gives Easy / Normal / Hard)
    var ex = cfg.cpu === "expert";
    if (vsec) vsec.insertAdjacentHTML("afterend", '<section class="ps-sec c4p-sec"><div class="bg-section"><h2 class="bg-eyebrow" data-stage-text>Computer player</h2></div><div class="ps-rules"><div class="ps-rule"><span class="bg-tag bg-tag--house">house</span>' +
      '<button type="button" class="bg-row aibtn' + (ex ? " on" : "") + '" role="switch" aria-checked="' + ex + '" id="c4pExpert"><span class="bg-row__main"><span class="bg-row__title">Expert computer</span>' +
      '<span class="bg-row__desc">Off: a computer plays at the Computer skill row (Easy, Normal = Medium, Hard). On: every computer plays at Expert, whatever that row says. Expert plays the endgame perfectly and thinks a little longer. Only used when a computer plays.</span></span>' +
      '<span class="bg-sr">: ' + (ex ? "ON" : "off") + '</span><span class="bg-toggle" aria-hidden="true"></span></button></div></div></section>');
    // 2018 and later sheets: the youngest player goes first (computers have no age); nobody picked = the first seat
    if (o.first === "youngest" && rsec) {
      var ph = seatedPhones(), yo = ph.filter(function (p) { return p.seat === cfg.youngest; })[0];
      var row = '<div class="ps-rule"><span class="bg-tag bg-tag--official">official</span><button type="button" class="bg-row aibtn" id="c4pYoung"><span class="bg-row__main"><span class="bg-row__title">Youngest player</span></span><span class="bg-sr">: </span><span class="ps-val">' + esc(yo ? yo.name : ph.length ? "Press OK to pick" : "Waiting for phones") + '</span><span class="bg-ico-slot" aria-hidden="true" data-icon="chevron"></span></button></div>';
      var rr = null;
      Array.prototype.forEach.call(rsec.querySelectorAll(".ps-rule"), function (r) { var t = r.querySelector(".bg-row__title"); if (t && /Who starts/.test(t.textContent)) rr = r; });
      if (rr) rr.insertAdjacentHTML("afterend", row); else { var pr = rsec.querySelector(".ps-rules"); if (pr) pr.insertAdjacentHTML("afterbegin", row); }
    }
    if (api.paintIcons) api.paintIcons(el);
    var eb = el.querySelector("#c4pExpert"); if (eb) eb.onclick = function () { cfg.cpu = cfg.cpu === "expert" ? "skill" : "expert"; api.redraw(); };
    var yb = el.querySelector("#c4pYoung"); if (yb) yb.onclick = function () {
      var ph2 = seatedPhones(); if (!ph2.length) { api.toast("The youngest player joins from a phone first."); return; }
      var ix = -1; ph2.forEach(function (p, i) { if (p.seat === cfg.youngest) ix = i; });
      cfg.youngest = ph2[(ix + 1) % ph2.length].seat; api.redraw();
    };
    if (B && B.focus && keepId) { var k2 = document.getElementById(keepId); if (k2) { if (B.focus.enabled && B.focus.set) B.focus.set(k2); else try { k2.focus({ preventScroll: true }); } catch (e) { } } }
    // the seated phones change in the host's own rows: redraw this box when they do (the youngest row)
    var pl = document.getElementById("players");
    lobbySig = seatedPhones().map(function (p) { return p.seat + p.name; }).join(",");
    if (pl && window.MutationObserver && (!lobbyObs || lobbyObs.el !== pl)) {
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
    return v.name + (k ? " · custom rules" : "") + (c.cpu === "expert" ? " · Expert computer" : "");
  }

  /* ---------- brief 101: Party save and continue (partysave.js: kit). The game is kept at a safe point after every move; Continue, Save and quit and the phones coming back by name are the host's ---------- */
  var SAVE = window.PartySave && window.PartySave.kit ? window.PartySave.kit({ id: ID, title: "Connect 4", key: "", E: E, min: 2, max: 2, eff: eff, defaults: defaults, versionName: versionName, loose: { first: 1, youngest: 1 },
    text: function (G) { return "move " + G.ply; } }) : null;
  if (SAVE) SAVE.adopt();

  /* ================= the game ================= */
  async function start(H, cfg) {
    var SEATS = H.seats, n = SEATS.length, G = null, resumed = false;
    if (n !== 2) throw new Error("Connect 4 needs exactly 2 seats");
    var f = function () { return (H.pace() || 1.8) / 1.8; };                 // Medium = 1, Slow = 1.75, Fast = .5
    var sp = function (ms) { return Math.max(110, Math.round(ms * f())); };   // an animation's length
    var wait = function (ms) { return H.sleep(Math.max(0, ms) / 1.8); };      // a pause at the Game speed; never resolves after a quit
    var real = function (ms) { return H.sleep(Math.max(0, ms) / (H.pace() || 1.8)); };   // ms of real time (the thinking beat already spent some)
    var hex = function (s) { return SEATS[s].hex; };
    var colorOf = function (s) { return SEATS[s].color; };
    var ixOf = function (c) { for (var i = 0; i < n; i++) if (SEATS[i].color === c) return i; return -1; };
    var nm = function (s) { return G.players[s].name; };
    var stats = window.__c4p = { drops: 0, pops: 0, puts: 0, keeps: 0, swaps: 0, passes: 0, wins: 0, draws: 0, phoneMoves: 0, cpuMoves: 0, awayMoves: 0, thinkMs: [], hovers: 0, views: 0, takes: 0, leaves: 0, reconnects: 0,
      pushes: 0, asks: 0, rejected: 0, saves: 0, events: [], scale: 1, shows: 0, finished: false, resumed: false, E: E };

    // ---- the players: seat 0 = red, seat 1 = yellow (phones keep their names; computers get fresh random names from the host) ----
    function cpuSkill(away, c) {
      var h = H.skill(c), k = cfg.cpu === "expert" || h === "expert" ? "expert" : h === "easy" ? "easy" : h === "hard" ? "hard" : "medium";   // brief 124: this computer's own skill
      return away && k === "easy" ? "medium" : k;
    }
    function playerRec(s) { var c = colorOf(s), human = H.isHuman(c); return { name: H.name(c), human: human, skill: human ? null : cpuSkill(H.isPhone(c), c), color: c }; }
    var players = SEATS.map(function (s, i) { return playerRec(i); });
    // a phone that is away or that left plays through the Brain: keep the engine's seat records in step with the host
    function syncPlayers() { G.players.forEach(function (p, s) { var r = playerRec(s); p.name = r.name; p.human = r.human; p.skill = r.skill; }); }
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
      G = E.newGame(o, players, null, PREV && PREV.sig === sig ? { first: PREV.first, winner: PREV.winner } : null);
    }
    stats.G = G;
    var O = G.o, W = G.W, HT = G.H, version = versionOf(O.version);

    // ---- the TV screen ----
    var PHO = window.Connect4Photo && window.Connect4Photo.on(W, HT) ? window.Connect4Photo : null; if (PHO) window.BGPhoto.page(ID, "tv");
    H.frame('<div class="c4t" id="c4t"><div class="c4t-main"><div class="c4t-turn" id="c4Turn" role="status" data-stage-text><div class="c4t-idle" id="c4Idle"><span class="c4-sw is-r" id="c4Sw" aria-hidden="true"></span><span id="c4TurnT"></span></div>' +
      '<div class="c4-banner" id="c4Banner" aria-live="polite"><b id="c4BannerT"></b><span id="c4BannerS"></span></div></div>' +
      '<div class="c4-area" id="c4Area"><div class="c4-frame" id="c4Frame" data-stage-solid data-toast-avoid role="img" aria-label="The Connect 4 board">' +
      '<div class="c4-strip" id="c4Strip"><div class="c4-ghost is-r" id="c4Ghost" hidden></div><div class="c4-ghost is-r is-held" id="c4Held" hidden></div></div>' +
      '<div class="c4-well" id="c4Well"><div class="c4-back"></div><div class="c4-discs" id="c4Discs"></div>' +
      '<div class="c4-colhl" id="c4ColHl" hidden></div><div class="c4-rings" id="c4Rings"></div></div>' +
      '<svg class="c4-plate" id="c4Plate" viewBox="0 0 ' + (W + .6) + " " + (HT + .6) + '" aria-hidden="true"></svg>' +
      '<div class="c4-foot c4-foot--l"></div><div class="c4-foot c4-foot--r"></div>' + (function () { var s = "", c; for (c = 0; c < W; c++) s += "<i>" + (c + 1) + "</i>"; return '<div class="c4-nums" aria-hidden="true">' + s + "</div>"; })() + '</div></div></div>' +   // the column numbers on the foot of the frame
      '<aside class="c4t-side" aria-label="The players"><div class="c4t-meta"><span class="c4t-chip c4t-chip--v" id="c4Ver"></span><span class="c4t-chip" id="c4Rule"></span><span class="c4t-chip" id="c4Move"></span></div>' +
      '<ul class="bg-players" id="c4Pl" aria-label="Players"></ul><div class="c4t-keep" id="c4Keep"></div><p class="c4t-stat" id="c4Stat" role="status"></p><p class="c4t-say" id="c4Say" data-stage-text></p><ol class="c4t-log" id="c4Log" aria-label="What happened"></ol></aside></div>',
      "Players: use your phones");
    var $ = H.$, frame = $("c4Frame"), CS = 40, dEls = [], DC = G.col.map(function (a) { return a.slice(); }), busy = false, finished = false, epoch = 0, askSeq = 0, bannerTok = 0, evn = 0, evLine = null, say = null;
    var fpShow = !resumed, shownOver = false, hvK = {}, hover = null, dotsT = 0, dots = 0, thinking = -1, closeAskOpen = null, lastMv = null, pushT = 0;
    frame.style.setProperty("--W", W); frame.style.setProperty("--H", HT);
    $("c4Ver").textContent = version.name;
    $("c4Rule").textContent = O.version === "pop10" ? "Keep " + O.target : (O.k === 4 ? "Four" : plural(O.k, "in a row")) + " in a row".replace(/^ in a row$/, "") + (O.pop ? " · pop" : "");
    if (O.version !== "pop10") $("c4Rule").textContent = W + " x " + HT + " · " + ({ 3: "three", 4: "four", 5: "five", 6: "six" }[O.k] || O.k) + " in a row" + (O.pop ? " · pop" : "");
    else $("c4Rule").textContent = W + " x " + HT + " · keep " + O.target;
    H.music(ID);   // connect4/music.js: the solo page's own style

    // ---- the plate: one rounded blue sheet with a round hole for every cell (even-odd), drawn over the discs ----
    (function buildPlate() {
      var r = .39, R = .38, d = "M0 " + R + "A" + R + " " + R + " 0 0 1 " + R + " 0H" + (W + .6 - R) + "A" + R + " " + R + " 0 0 1 " + (W + .6) + " " + R + "V" + (HT + .6 - R) + "A" + R + " " + R + " 0 0 1 " + (W + .6 - R) + " " + (HT + .6) + "H" + R + "A" + R + " " + R + " 0 0 1 0 " + (HT + .6 - R) + "Z", c, rr, s = "";
      for (c = 0; c < W; c++) for (rr = 0; rr < HT; rr++) { var x = c + .8, y = rr + .8; d += "M" + (x + r) + " " + y + "A" + r + " " + r + " 0 1 0 " + (x - r) + " " + y + "A" + r + " " + r + " 0 1 0 " + (x + r) + " " + y + "Z"; }
      s += '<defs><linearGradient id="c4pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a7bff"/><stop offset=".45" stop-color="#2450c8"/><stop offset="1" stop-color="#14307f"/></linearGradient>' +
        '<linearGradient id="c4rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9c2ff" stop-opacity=".9"/><stop offset=".5" stop-color="#5f86ee" stop-opacity=".2"/><stop offset="1" stop-color="#0c1c55" stop-opacity=".6"/></linearGradient></defs>';
      s += '<path d="' + d + '" fill="url(#c4pl)" fill-rule="evenodd"/><path d="' + d + '" fill="url(#c4rim)" fill-rule="evenodd" opacity=".5"/>';
      for (c = 0; c < W; c++) for (rr = 0; rr < HT; rr++) s += '<circle cx="' + (c + .8) + '" cy="' + (rr + .8) + '" r="' + r + '" fill="none" stroke="#0a1650" stroke-opacity=".7" stroke-width=".05"/>';
      if (G.fix.length) G.fix.forEach(function (c2) { s += '<rect x="' + (c2 + .4) + '" y=".4" width="1" height="' + HT + '" rx=".18" fill="none" stroke="#e7ca90" stroke-opacity=".5" stroke-width=".05"/>'; });   // the 5-in-a-Row sliders
      $("c4Plate").innerHTML = s;
    })();
    if (PHO) PHO.apply(frame, W, HT, G.fix);   /* the photographed board (connect4/photo.js) */

    // ---- the board geometry: --cs is one cell (set from the room the area has) ----
    function layout() {
      var a = $("c4Area"); if (!a || !a.isConnected) return false;
      var aw = a.clientWidth, ah = a.clientHeight; if (!aw || !ah) return false;
      CS = PHO ? PHO.cell(aw, ah, W, HT) : Math.max(12, Math.floor(Math.min(aw / (W + .6), ah / (HT + 1.85))));
      frame.style.setProperty("--cs", CS + "px");
      return true;
    }
    function discEl(owner, c, r) {   // r = the row from the bottom (0 = the bottom row)
      var el = document.createElement("div"); el.className = "c4-disc " + (owner ? "is-y" : "is-r");
      el.style.setProperty("--dc", c); el.style.setProperty("--dr", HT - 1 - r); el.setAttribute("data-o", owner); el.setAttribute("data-c", c);
      return el;
    }
    function renderBoard() {   // the discs as the display state DC has them (no animation)
      var box = $("c4Discs"); box.innerHTML = ""; dEls = [];
      DC.forEach(function (col, c) {
        dEls[c] = [];
        col.forEach(function (o2, r) { var el = discEl(o2, c, r); box.appendChild(el); dEls[c].push(el); });
      });
      clearRings();
    }
    function domBoard() {   // what the screen shows, as the engine's column strings (tests compare it with G.col)
      var out = []; for (var c = 0; c < W; c++) out.push([]);
      Array.prototype.forEach.call($("c4Discs").querySelectorAll(".c4-disc:not(.is-leaving)"), function (el) { var c2 = +el.getAttribute("data-c"), r = HT - 1 - (+el.style.getPropertyValue("--dr")); out[c2][r] = +el.getAttribute("data-o"); });
      return out.map(function (a) { var s = "", r; for (r = 0; r < a.length; r++) s += a[r] === 0 || a[r] === 1 ? a[r] : "x"; return s; });
    }
    stats.domBoard = domBoard;
    stats.cols = function () { return G.col.map(function (a) { return a.join(""); }); };

    // ---- the hover ghost (the column a phone is thinking of), the held Pop 10 disc, the winning rings ----
    function setGhost(s, c, kind) {
      var g = $("c4Ghost"), h = $("c4ColHl"), pop = kind === "pop", nm = frame.querySelector(".c4-nums");
      if (nm) Array.prototype.forEach.call(nm.children, function (e, i) { e.classList.toggle("is-on", i === c && s != null && s >= 0); });   // the chosen column's number turns gold
      if (c == null || c < 0 || c >= W || s == null || s < 0) { g.hidden = true; h.hidden = true; clearPopHl(); hover = null; return; }
      hover = { s: s, c: c, kind: kind || "drop" };
      g.className = "c4-ghost " + (s ? "is-y" : "is-r"); g.style.setProperty("--gc", c); g.hidden = pop;
      h.style.setProperty("--gc", c); h.hidden = false;
      clearPopHl();
      if (pop) { var rg = document.createElement("div"); rg.className = "c4-ring is-pop"; rg.id = "c4PopHl"; rg.style.setProperty("--dc", c); rg.style.setProperty("--dr", HT - 1); $("c4Rings").appendChild(rg); }
    }
    function clearPopHl() { var x = $("c4PopHl"); if (x) x.remove(); }
    function setHeld(s, c) {
      var h = $("c4Held"); if (c == null || c < 0) { h.hidden = true; return; }
      h.className = "c4-ghost is-held " + (s ? "is-y" : "is-r"); h.style.setProperty("--gc", c); h.hidden = false;
    }
    function clearRings() { var r = $("c4Rings"); if (r) r.innerHTML = ""; if (PHO) $("c4Discs").classList.remove("has-win"); Array.prototype.forEach.call($("c4Discs").querySelectorAll(".is-win"), function (e) { e.classList.remove("is-win"); }); }
    function showWin(cells) {
      var box = $("c4Rings"); clearPopHl();
      cells.forEach(function (p) { var rg = document.createElement("div"); rg.className = "c4-ring"; rg.style.setProperty("--dc", p[0]); rg.style.setProperty("--dr", HT - 1 - p[1]); box.appendChild(rg); var wd = dEls[p[0]] && dEls[p[0]][p[1]]; if (wd) wd.classList.add("is-win"); });
      if (PHO) $("c4Discs").classList.add("has-win");
      stats.winCells = cells.length;
    }

    // ---- the banner over the turn line, the phones' "last event" line ----
    async function banner(title, sub, ms, kind) {
      var b = $("c4Banner"); if (!b) return; var tk = ++bannerTok;
      evLine = { n: ++evn, t: title, s: sub || "", k: kind || "" }; pushSoon();
      if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
      $("c4BannerT").textContent = title; $("c4BannerS").textContent = sub || "";
      b.className = "c4-banner is-on" + (kind ? " is-" + kind : "");
      if (!calm() && b.animate) {
        try { var a = b.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.04)", offset: .14 }, { opacity: 1, transform: "scale(1)", offset: .22 }, { opacity: 1, transform: "scale(1)", offset: .86 }, { opacity: 0, transform: "scale(.97)" }], { duration: ms, easing: "ease-out" }); b._a = a; await a.finished; }
        catch (e) { if (tk !== bannerTok) return; await wait(ms); }
      } else await wait(ms);
      if (tk === bannerTok) { b.classList.remove("is-on"); b._a = null; }
    }
    function bannerNB(t, s2, ms, kind) { banner(t, s2, ms, kind); }
    function reveal() { shownOver = true; setTurn(); renderSide(); H.status(esc(statusLine())); pushNow(); }   // the last disc has landed: now the result may show (the top bar, the chips, the phones)

    // ---- the turn line, the players, the keepers, the log ----
    function turnWho() { return thinking >= 0 ? thinking : G.cur; }
    function turnText() {
      if (fpShow) return "Who goes first?";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      var s = G.cur, c = colorOf(s), who = nm(s);
      if (thinking === s) return who + " is thinking" + ".....".slice(0, dots % 4);
      if (G.phase === "put") return who + " puts the disc back";
      if (G.phase === "fill") return who + " drops a disc";
      if (G.phase === "pop") return who + " pops a disc";
      if (H.isHuman(c)) return who + "'s move";
      return who + " plays next";
    }
    function setTurn() {
      var s = shownOver ? (G.winner >= 0 ? G.winner : G.cur) : G.cur, el = $("c4TurnT"); if (!el) return;
      var t = turnText(); if (el.textContent !== t) el.textContent = t;
      var sw = $("c4Sw"); sw.className = "c4-sw " + (s ? "is-y" : "is-r"); sw.style.visibility = fpShow || (shownOver && G.winner < 0) ? "hidden" : "visible";
    }
    function statusLine() {
      if (fpShow) return "Deciding who goes first…";
      if (shownOver) return G.winner >= 0 ? nm(G.winner) + " wins!" : "A draw";
      var s = G.cur, c = colorOf(s);
      if (G.phase === "put") return nm(s) + (H.isHuman(c) ? ": put the disc back on your phone" : " puts the disc back");
      if (H.isHuman(c)) return nm(s) + (G.phase === "pop" ? ": pop a disc on your phone" : ": pick a column on your phone");
      return nm(s) + (H.isPhone(c) ? " is away (the computer plays)" : " (computer) is thinking");
    }
    function discsLeft(s) { return O.version === "pop10" ? "Kept " + G.kept[s] + " of " + O.target : plural(G.hand[s], "disc") + " left"; }
    function renderSide() {
      var host = $("c4Pl"); if (!host) return;
      var cur = shownOver || fpShow ? -1 : G.cur;
      host.innerHTML = G.players.map(function (p, s) {
        var c = colorOf(s), away = H.isAway(c) && H.isPhone(c);
        return H.chipHTML({ color: hex(s), name: p.name, tok: (p.name.trim().charAt(0) || "?").toUpperCase(), meta: discsLeft(s) + (away ? " · away" : ""), cpu: !H.isPhone(c), turn: cur === s, badge: DISC[s] });
      }).join("");
      H.markTurn(host, "t" + cur + ":" + G.ply);
      var kp = $("c4Keep");
      if (O.version === "pop10") {
        kp.innerHTML = G.players.map(function (p, s) {
          var pips = ""; for (var i = 0; i < O.target; i++) pips += '<i class="c4t-pip ' + (s ? "is-y" : "is-r") + (i < G.kept[s] ? " on" : "") + '"></i>';
          return '<div class="c4t-tray" aria-label="' + esc(p.name + " has kept " + G.kept[s] + " of " + O.target) + '"><b>' + esc(p.name) + "</b>" + pips + "</div>";
        }).join("");
      } else kp.innerHTML = "";
      $("c4Move").textContent = G.ply ? "Move " + G.ply : "";
      var l = $("c4Log"); if (l) l.innerHTML = G.log.slice(-3).map(function (e) { return "<li>" + esc(e.t) + "</li>"; }).join("");
      var sy = $("c4Say"); if (sy) sy.innerHTML = say ? '<span>' + esc(nm(say.s)) + ": “" + esc(say.text) + "”</span>" : "";
      $("c4Stat").textContent = statusLine();
    }
    function sync() { setTurn(); renderSide(); H.status(esc(statusLine())); }
    function startDots(s) { thinking = s; dots = 0; clearInterval(dotsT); dotsT = setInterval(function () { if (!H.live() || thinking < 0) { clearInterval(dotsT); return; } dots++; setTurn(); }, 380); setTurn(); }
    function stopDots() { thinking = -1; clearInterval(dotsT); dotsT = 0; }
    function saveLive() {   // the game is kept after every move (the host writes it: brief 101); a finished game clears its slot through H.over
      if (!SAVE || !H.live() || !G || G.over) return;
      kept = SAVE.pack(G); stats.saves++; H.turnDone();
    }

    // ================= the phones: a slim view of the table (the whole board is public) =================
    function lgOf(i) {
      var lg = { drop: [], pop: [], swap: false };
      if (!G.over && G.cur === i) E.legal(G, i).forEach(function (m) { if (m.t === "swap") lg.swap = true; else lg[m.t].push(m.c); });
      return lg;
    }
    function stepKey() { return G.ply + ":" + G.cur + ":" + G.phase + ":" + epoch + ":" + askSeq; }
    function phoneSt(c, kind) {
      var i = ixOf(c), p = G.players[i];
      return { v: 1, me: i, step: stepKey(), ask: kind || null, over: shownOver, winner: shownOver ? G.winner : -1, why: shownOver ? G.why : "", ver: version.name, vid: O.version, W: W, H: HT, k: G.k, fix: G.fix.slice(), pop: !!O.pop, sw: !!O.swap, target: O.target,
        col: DC.map(function (a) { return a.slice(); }), cur: fpShow || G.over ? -1 : G.cur, phase: G.phase, hold: G.hold ? G.hold.c : -1, hand: G.hand.slice(), kept: G.kept.slice(),
        pl: G.players.map(function (q, s) { var c2 = colorOf(s); return { n: q.name, hex: hex(s), cpu: !H.isPhone(c2), away: H.isAway(c2) && H.isPhone(c2) }; }),
        lg: lgOf(i), last: lastMv, ev: evLine, say: say ? { s: say.s, t: say.text } : null, lines: shownOver && G.lines ? G.lines.map(function (l) { return l.map(function (q) { return q.slice(); }); }) : [],
        swapped: G.swapped, canSwap: E.canSwap(G, i), line: G.log.length ? G.log[G.log.length - 1].t : "", first: fpShow ? null : G.first, mine: p.name };
    }
    function pushNow() { clearTimeout(pushT); pushT = 0; if (!G || !H.live()) return; stats.pushes++; H.pushAll(function (c) { return phoneSt(c, null); }); }
    function pushSoon() { if (pushT) return; pushT = setTimeout(function () { pushT = 0; if (H.live()) pushNow(); }, 150); }

    // ================= animations =================
    function fly(el, keyframes, ms, opts) {
      if (calm() || !el.animate) return Promise.resolve();
      try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-in-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); } catch (e) { return Promise.resolve(); }
    }
    /* a disc falls from the top of its column (from a held disc: it first slides along the top to this column) */
    async function animDrop(s, c, r, fromCol, put) {
      var el = discEl(s, c, r); $("c4Discs").appendChild(el); dEls[c].push(el);
      var rt = HT - 1 - r, cs = CS, fall = -(rt + 1.3) * cs, dx = fromCol != null && fromCol !== c ? (fromCol - c) * cs : 0, ms = sp(230 + 62 * (rt + 1));
      if (calm()) { await wait(120); H.sfx("place"); DC[c].push(s); return; }
      var kf = [], base = dx ? .2 : 0, EA = "cubic-bezier(.5,0,.9,.6)";
      if (dx) kf.push({ transform: "translate(" + dx + "px," + fall + "px)", offset: 0, easing: "ease-in-out" }, { transform: "translate(0," + fall + "px)", offset: .2, easing: EA });
      else kf.push({ transform: "translate(0," + fall + "px)", offset: 0, easing: EA });
      kf.push({ transform: "translate(0,0)", offset: base + (1 - base) * .78, easing: "ease-out" }, { transform: "translate(0," + (-cs * .09) + "px)", offset: base + (1 - base) * .9, easing: "ease-in" }, { transform: "translate(0,0)", offset: 1 });
      await fly(el, kf, dx ? ms + sp(180) : ms, { easing: "linear" });
      H.sfx("place"); DC[c].push(s); stats.landed = (stats.landed || 0) + 1;
    }
    /* a pop: the bottom disc leaves (to the keeper tray when it is kept) and the column above drops one space */
    async function animPop(s, c, keep) {
      var els = dEls[c] || [], bottom = els.shift(), cs = CS; if (!bottom) { DC[c].shift(); return; }
      bottom.classList.add("is-leaving");
      var flight = Promise.resolve();
      if (keep && !calm()) {
        var chip = $("c4Pl").children[s], tk = chip && chip.querySelector(".bg-token"), r0 = bottom.getBoundingClientRect(), t0 = tk ? tk.getBoundingClientRect() : null;
        if (t0) {
          var gh = document.createElement("div"); gh.className = "c4-disc " + (s ? "is-y" : "is-r"); gh.style.cssText = "position:fixed;left:" + r0.left + "px;top:" + r0.top + "px;width:" + r0.width + "px;height:" + r0.height + "px;z-index:60;pointer-events:none;--cs:" + CS + "px";
          document.body.appendChild(gh); bottom.style.visibility = "hidden";
          var dx = t0.left + t0.width / 2 - (r0.left + r0.width / 2), dy = t0.top + t0.height / 2 - (r0.top + r0.height / 2);
          flight = fly(gh, [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(.4)", opacity: .9 }], sp(620), { easing: "cubic-bezier(.3,.6,.3,1)" }).then(function () { gh.remove(); });
        }
      } else flight = fly(bottom, [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(" + cs * 1.25 + "px)", opacity: 0 }], sp(420), { easing: "ease-in" });
      var shift = [];
      els.forEach(function (el) { el.style.setProperty("--dr", (+el.style.getPropertyValue("--dr")) + 1); shift.push(fly(el, [{ transform: "translateY(" + (-cs) + "px)" }, { transform: "translateY(0)" }], sp(360), { easing: "cubic-bezier(.5,0,.9,.6)", delay: sp(180) })); });
      await Promise.all([flight].concat(shift));
      bottom.remove(); DC[c].shift();
      if (els.length) H.sfx("place");
    }
    async function animSwap() {
      var all = Array.prototype.slice.call($("c4Discs").querySelectorAll(".c4-disc")), ps = [];
      all.forEach(function (el) {
        var o2 = 1 - (+el.getAttribute("data-o"));
        if (!calm() && el.animate) ps.push(el.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)", offset: .5 }, { transform: "scaleX(1)" }], { duration: sp(520), easing: "ease-in-out" }).finished.catch(function () { }));
        setTimeout(function () { el.setAttribute("data-o", o2); el.className = "c4-disc " + (o2 ? "is-y" : "is-r"); }, calm() ? 0 : sp(260));
      });
      await Promise.all(ps); if (calm()) await wait(150);
      DC = DC.map(function (a, c) { return G.fix.indexOf(c) >= 0 ? a : a.map(function (v) { return 1 - v; }); });
    }

    // ================= the events of one move, in order =================
    function mv(s, kind, c, r) { lastMv = { s: s, kind: kind, c: c, r: r, n: G.ply }; }
    async function animEvent(e, next) {
      var s = e.s, who = s != null && G.players[s] ? nm(s) : "";
      stats.events.push(e.e); if (stats.events.length > 300) stats.events.splice(0, 150);
      switch (e.e) {
        case "drop":
          stats.drops++; setGhost(null); setHeld(null, -1);
          await animDrop(s, e.c, e.r, null, false); mv(s, "drop", e.c, e.r); evLine = { n: ++evn, t: who + " dropped a disc", s: "in column " + (e.c + 1), k: "calm" }; return;
        case "put": {
          stats.puts++; var from = holdFrom; setGhost(null); setHeld(null, -1); holdFrom = null;
          bannerNB(who + " puts it back", "in column " + (e.c + 1), sp(1000), "calm");
          await animDrop(s, e.c, e.r, from, true); mv(s, "put", e.c, e.r); return;
        }
        case "pop": {
          stats.pops++; setGhost(null); var keep = next && next.e === "keep";
          H.sfx("discard");
          if (O.version === "pop10") bannerNB(who + " pops column " + (e.c + 1), keep ? "part of a four: keep it" : "not in a four: put it back", sp(1100), "calm");
          else bannerNB(who + " pops column " + (e.c + 1), "the discs above fall one space", sp(1300), "calm");
          await animPop(s, e.c, keep); mv(s, "pop", e.c, 0);
          if (O.version === "pop10" && !keep) { holdFrom = e.c; setHeld(s, e.c); }
          return;
        }
        case "keep": stats.keeps++; H.sfx("coin"); renderSide(); bannerNB(who + " keeps it", e.n + " of " + O.target, sp(1100), "calm"); await wait(500); return;
        case "swap": stats.swaps++; H.sfx("coin"); bannerNB(who + " swaps", "takes over the first disc and its colour", sp(1700), ""); await animSwap(); mv(s, "swap", -1, -1); await wait(300); return;
        case "pass": stats.passes++; H.sfx("discard"); await banner(who + " passes", "has nothing to do", sp(1300), "calm"); return;
        case "win": {
          stats.wins++; reveal();
          if (e.cells && e.cells.length) { showWin(e.cells); H.sfx("win"); bannerNB(who + (e.why === "four" ? " connects " + ({ 3: "three", 4: "four", 5: "five", 6: "six" }[G.k] || G.k) + "!" : " wins!"), e.both ? "both made four: the player whose turn it was wins" : "", sp(2400), "win"); await wait(1700); }
          else { H.sfx("win"); bannerNB(who + " wins!", e.why === "keep" ? "keeps " + G.kept[s] + " discs" : "has kept more discs", sp(2400), "win"); await wait(1500); }
          return;
        }
        case "draw": {
          stats.draws++; reveal(); H.sfx("bell");
          var why = ({ full: "The grid is full.", repeat: "The same position for the third time.", stuck: "Neither player can move.", cap: "The 500-move limit is reached.", keep: "" })[e.why] || "";
          await banner("A draw", why, sp(2400), "calm"); return;
        }
        default: return;
      }
    }
    var holdFrom = null;

    // ================= the moves =================
    function legalHas(s, m) { return E.legal(G, s).some(function (x) { return x.t === m.t && x.c === m.c; }); }
    async function applyMove(m) {
      var ep = epoch;
      var r = E.apply(G, m);
      if (!r.ok) { stats.rejected++; return false; }
      busy = true; epoch++; hover = null; var s = m.s, ev = r.ev;
      var line = null; try { if (C4.Brain && C4.Brain.react) line = C4.Brain.react(G, ev); } catch (x) { line = null; }
      say = null;
      try { for (var i = 0; i < ev.length; i++) { if (!H.live()) return true; await animEvent(ev[i], ev[i + 1]); if (ev[i].e === "drop" || ev[i].e === "put" || ev[i].e === "pop" || ev[i].e === "swap") { renderSide(); pushNow(); } } }
      catch (err) { if (H.live()) { try { console.error(err); } catch (x) { } } }
      if (!H.live()) return true;
      DC = G.col.map(function (a) { return a.slice(); });
      busy = false; if (G.over) shownOver = true; if (line && line.text) say = line;
      saveLive();
      renderSide(); sync(); pushNow();
      return true;
    }
    function pickCpu(s) {
      var BR = C4.Brain, m = null;
      try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
      if (!m || !legalHas(s, m)) m = E.defaultMove(G, s, { plain: true }) || E.legal(G, s)[0];
      return m;
    }
    /* a computer's move: the "thinking" beat is visible; the search runs after the page painted it, then the rest of the beat is waited out */
    async function cpuMove(s, c) {
      var ep = epoch, away = H.isPhone(c);
      var tf = 1; try { if (C4.Brain && C4.Brain.think) tf = C4.Brain.think(G, s) || 1; } catch (e) { tf = 1; }
      H.hint(away ? nm(s) + " is away: the computer plays" : nm(s) + " (computer) is thinking");
      startDots(s); sync(); pushNow();
      await wait(260);
      if (!H.live() || ep !== epoch) { stopDots(); return null; }
      var t0 = now(), m = pickCpu(s), dt = now() - t0; stats.thinkMs.push(Math.round(dt)); if (stats.thinkMs.length > 400) stats.thinkMs.shift();
      await real(Math.round(820 * tf * f()) - dt - Math.round(260 * f()));
      stopDots();
      if (!H.live() || ep !== epoch) return null;
      if (H.isHuman(c)) return null;   // the player took over during the beat: ask them instead
      if (m.t === "drop" || m.t === "put") { setGhost(s, m.c, "drop"); await wait(420); if (!H.live() || ep !== epoch) return null; }
      else if (m.t === "pop") { setGhost(s, m.c, "pop"); await wait(480); if (!H.live() || ep !== epoch) return null; }
      if (away) stats.awayMoves++; else stats.cpuMoves++;
      return m;
    }
    /* a person's move: one ask to their phone (select-then-confirm there); the answer is checked against the engine's legal moves */
    async function humanMove(s, c) {
      var ep = epoch; askSeq++; stats.asks++;
      H.hint(nm(s) + ": " + (G.phase === "put" ? "put the disc back" : G.phase === "pop" ? "pop a disc" : "pick a column") + " on your phone");
      var title = G.phase === "put" ? "Put the disc back" : G.phase === "pop" ? "Pop a disc" : "Your move", sub = G.phase === "put" ? "Another column" : "Pick a column, then Drop";
      sync();
      closeAskOpen = c;
      var r = await H.turn(c, phoneSt(c, "move"), { title: title, sub: sub, timeoutMs: window.__c4TO || 0 });
      closeAskOpen = null;
      if (!H.live()) return { stop: true };
      if (ep !== epoch) return { stale: true };
      if (!r || r.id !== "move") return null;
      var d = r.data || {}, m = d.t === "swap" ? { t: "swap", s: s } : (d.t === "drop" || d.t === "pop") && typeof d.c === "number" ? { t: d.t, s: s, c: d.c } : null;
      if (!m || !legalHas(s, m)) { stats.rejected++; H.toast("That move is not allowed. Try again."); return { stale: true }; }
      stats.phoneMoves++; return m;
    }
    async function loop() {
      while (H.live() && !G.over) {
        var s = G.cur, c = colorOf(s), ep = epoch, m = null;
        syncPlayers(); setGhost(null); setHeld(G.phase === "put" ? s : null, G.phase === "put" ? (G.hold ? G.hold.c : -1) : -1);
        if (G.phase === "put" && holdFrom == null && G.hold) holdFrom = G.hold.c;
        sync(); pushNow();
        if (H.isHuman(c)) {
          var r = await humanMove(s, c);
          if (!H.live() || (r && r.stop)) return;
          if (r && r.stale) continue;
          if (r) m = r;
          else if (H.isHuman(c)) { await wait(100); continue; }   // interrupted by a rejoin or a rig, the seat is a person's again: ask again
        }
        if (!m) { if (ep !== epoch) continue; m = await cpuMove(s, c); if (!H.live()) return; if (!m) { if (ep !== epoch || H.isHuman(c)) continue; await wait(100); continue; } }
        setGhost(null);
        if (!(await applyMove(m))) { H.toast("That move is not allowed."); await wait(300); }
      }
    }

    // ================= the phones' own messages and the seats =================
    H.onView(function (c, d) {
      stats.views++; if (!d || typeof d !== "object" || !G || G.over || fpShow) return;
      var s = ixOf(c); if (s < 0 || s !== G.cur || busy) return;
      if (d.hv !== undefined) {
        if (d.k != null) { if (d.k <= (hvK[s] || 0)) return; hvK[s] = d.k; }
        var col = Math.floor(+d.hv), kind = d.m === "pop" ? "pop" : "drop";
        if (!(col >= 0 && col < W) || !H.isHuman(c)) { setGhost(null); return; }
        stats.hovers++; setGhost(s, col, kind);
      }
    });
    H.onReconnect(function () { stats.reconnects++; pushNow(); });
    H.onTakeOver(function (c) { stats.takes++; var i = ixOf(c); if (i >= 0) { syncPlayers(); } sync(); H.push(c, phoneSt(c, null)); });
    H.onLeave(function (c) {
      stats.leaves++; var i = ixOf(c);
      if (i >= 0) syncPlayers();
      if (closeAskOpen === c) { try { H.interrupt(c); } catch (e) { } }
      setGhost(null); sync(); pushNow();
    });
    H.onEnd(function () { if (PHO) window.BGPhoto.page(null); clearInterval(dotsT); clearTimeout(pushT); window.removeEventListener("resize", onResize); });
    function onResize() { layout(); }
    window.addEventListener("resize", onResize);

    // the Victory rows: the winner, then the kept discs, then the longest run; a draw is shared (both "Draw", the seat order breaks the tie)
    H.standings(function () {
      return G.players.map(function (p, s) {
        var win = G.over && G.winner === s;
        return { name: p.name, color: hex(s), v: G.winner < 0 ? "Draw" : win ? (G.why === "keep" ? "Kept " + G.kept[s] : G.why === "four" ? "Connected " + ({ 3: "three", 4: "four", 5: "five", 6: "six" }[G.k] || G.k) : "Won") : (O.version === "pop10" ? "Kept " + G.kept[s] : "Best line " + E.longestRun(G, s)),
          s: [win ? 1 : 0], win: win, at: s === G.first ? 0 : 1, k: s };   // a draw is shared: equal keys, then who started, then the seat
      });
    });
    /* tests: set the position (the engine's own _setBoard keeps its invariants), redraw it and let the turn start from it */
    stats.rig = function (r) {
      if (busy || fpShow || G.over) return false;
      try { E._setBoard(G, r.cols, { cur: r.cur, phase: r.phase, kept: r.kept, hold: r.hold }); } catch (e) { stats.rigError = String(e); return false; }
      if (r.first != null) G.first = r.first;
      epoch++; DC = G.col.map(function (a) { return a.slice(); }); layout(); renderBoard(); setGhost(null); setHeld(null, -1); holdFrom = null; lastMv = null; evLine = null;
      if (r.hold) holdFrom = r.hold.c;
      sync(); pushNow(); if (closeAskOpen) { try { H.interrupt(closeAskOpen); } catch (e) { } } return true;
    };
    stats.state = function () { return { busy: busy, fpShow: fpShow, over: G.over, cur: G.cur, phase: G.phase, ply: G.ply, ask: closeAskOpen, epoch: epoch, thinking: thinking, hover: hover, resumed: resumed }; };
    stats.sync = function () { if (!busy) { layout(); renderBoard(); sync(); pushNow(); } };
    stats.shot = function () { return { cs: CS, w: frame.getBoundingClientRect().width, h: frame.getBoundingClientRect().height }; };

    // ================= the device: scale the Brain's node budgets once so Expert never freezes a slow TV =================
    function calibrate() {
      var Br = C4.Brain; if (!Br || !Br.search || !Br.setScale) return 1;
      try {
        var G0 = E.newGame({}, [{ name: "a", human: true }, { name: "b", human: true }], 1);
        Br.search(G0, { depth: 6, nodes: 4000 });   // warm up (builds the tables)
        var t0 = now(); Br.search(G0, { depth: 12, nodes: 30000 }); var ms = now() - t0;
        stats.benchMs = Math.round(ms * 10) / 10;
        var ratio = 40 / Math.max(1, ms), sc = ratio >= .75 ? 1 : clamp(ratio, .25, 1);   // 30000 nodes take about 25 ms on the 4-core laptop; 40 ms is the reference
        Br.setScale(sc); return sc;
      } catch (e) { return 1; }
    }

    // ---- start: the table, who goes first, then the moves ----
    layout(); renderBoard(); sync();
    await H.sleep(30);   // the table is laid out on screen first
    if (!H.live()) return;
    layout(); renderBoard();
    H.hint(resumed ? "The saved game continues" : "Deciding who goes first…"); setGhost(null); pushNow();
    stats.scale = calibrate();
    var fp = E.firstPlayer(G), B = BG();
    if (O.version === "pop10" && O.fill === "auto") { /* the grid is already full: say so after the show */ }
    if (resumed) {
      await banner("The saved game continues", nm(G.cur) + " to move · move " + (G.ply + 1), sp(1900), "calm");
      if (!H.live()) return;
    } else if (fp.mode === "coin" && B && B.firstPlayer) {
      var rounds = fp.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
      await H.first({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn", players: H.fpPlayers(), rounds: rounds, winner: fp.winner,
        face: function (v) { return '<span class="c4-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
        result: function (w) { return { title: nm(w) + " goes first", sub: fp.why }; } }, colorOf(fp.winner));
      if (!H.live()) return;
      fpShow = false; sync(); pushNow();
    } else {
      fpShow = false; sync(); pushNow();
      var firstBan = banner(nm(fp.winner) + " goes first", fp.why, sp(2100), "");
      if (O.version === "pop10") { await wait(300); }
      await firstBan;
      if (!H.live()) return;
    }
    if (!resumed && O.version === "pop10" && O.fill === "auto") { await banner("The grid is full", nm(G.cur) + " pops first", sp(1600), "calm"); if (!H.live()) return; }
    H.hint("Players: use your phones"); saveLive();
    await loop();
    if (!H.live()) return;

    // ---- the end ----
    finished = true; stats.finished = true; stopDots(); setGhost(null); setHeld(null, -1);
    try { if (C4.Brain && C4.Brain.finish) C4.Brain.finish(G); } catch (e) { }
    PREV = { sig: sig, first: G.first, winner: G.winner };
    sync(); pushNow(); H.hint("Game over");
    var w = G.winner >= 0 ? nm(G.winner) : "Nobody";
    $("c4Stat").textContent = G.winner >= 0 ? w + " wins!" : "A draw: nobody wins"; H.status(esc(G.winner >= 0 ? w + " wins!" : "A draw"));
    await wait(700);
    if (!H.live()) return;
    var pops = G.players[0].st.pops + G.players[1].st.pops, facts = [[G.ply === 1 ? "move" : "moves", G.ply], ["longest line", Math.max(E.longestRun(G, 0), E.longestRun(G, 1))]]; if (G.o.pop) facts.push([pops === 1 ? "pop" : "pops", pops]);   // brief 104: the solo page's facts
    H.over(w, facts);
    var tv = $("c4t"); if (tv) { tv.classList.add("is-over"); setTimeout(function () { if (H.live()) layout(); }, 60); }   // the host adds New Game under the hint bar
  }

  P.define(ID, {
    defaults: defaults,
    restore: function (s) { return clean(s); },
    versionName: versionName,
    lobby: lobby,
    start: start,
    noWait: true,
    expertSeats: true,   // brief 124: a computer of its own can play at Expert (the host's seat cards)
    saveKit: SAVE   // brief 101: the pure save pieces (the node tests use them; the host ignores this)
  });
})();
