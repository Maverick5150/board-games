/* CHECKERS: the page controller: setup, the board, the pace of every move, the computers' beat, Menu, saves, TV and the Victory screen.
   The rules live in engine.js (pure: no DOM, no clock), the computers' play in brain.js and the drawing in board.js; this file drives them.
   MOVE INPUT (one rule, written down). A move is a PATH of squares: one square for a step, one per jump for a chain (engine.js). The page builds the path one tap at a time
   from the engine's own legal list (E.movable and E.nextSquares, in board.js Pure.tap): the first tap on a piece that can move only SELECTS it (it lights up, the squares it can reach light up);
   a tap on a lit square adds it to the path (a leg that has only one way on is added by itself); when the path is a whole legal move the big Move button shows its notation and plays it.
   "Undo step" (or a tap on the last square, or the TV remote's Back) takes the last tap back; "Cancel" clears the path. Pieces that cannot move and the other side's pieces cannot be picked (a line says why).
   When a jump is compulsory only the pieces that can jump are marked, and the status line says "You must capture". Setup switch "Tap once to move" (off): the move is played as soon as the last square is tapped.
   MOUSE: hover marks the piece or square, a click selects / adds, Enter or the Move button plays, a second click on the last square (a double click) plays too.
   KEYBOARD AND TV REMOTE: the board is one D-pad stop (the frame): the arrows move a cursor to the next selectable square in that direction (and, when there is none that way, leave the board for the buttons and the
   top bar); OK selects / adds, OK on the last square of a finished path plays the move; Back takes one step back, then deselects, then opens the Menu.
   BOARD SIZE comes from the game (G.W: 8, 10 or 12; International and Canadian are the big boards): every helper takes it from the game, nothing here is 8. The big Versions merge routes that
   take the same pieces into ONE move; the input machine runs over E.legalRoutes (every route), so a chain can be clicked square by square any way round, and the move is sent as E.canonicalPath.
   WHO STARTS: the default is a card draw (E.firstPlayer mode "card", the shared BGUI.firstPlayer show built by E.cardShow); the colour of each seat is hidden until the show is over.
   The board is drawn with the person's colour at the bottom (one person against a computer: turned 180 degrees when that colour is Dark); two people on one device: White at the bottom, or (setup switch) the side to move.
   - play(move): apply to the engine, save, replay the engine's events leg by leg on the display board (a captured piece vanishes as the leg that took it lands, a crowned man gets a flourish), redraw the whole
     board from G (sync()), then drive(). A reload or Continue draws the same board.
   - The computers: a visible thinking beat (the search runs after a short delay so the indicator paints first), then the piece lights up with its path, then it moves. */
(function () {
"use strict";
var CK = window.Checkers, E = CK.Engine, BR = CK.Brain, CP = window.CheckersPage, PU = CP.Pure, PB = CP.Board;
var $ = function (id) { return document.getElementById(id); };
var GAME = "checkers", CFGKEY = "checkers_cfg";
var SEATHEX = ["#5f95ff", "#ff8c45"];   // the theme's seat 2 (blue) and seat 7 (orange), as in the Party game
function turbo() { var t = +window.__ckTurbo; return t > 0 ? t : 1; }            // tests only: scales every animation and pause
function speedFactor() { return (({ slow: 1.75, fast: 0.5 })[window.bgGameSpeed] || 1) * turbo(); }
function sp(ms, floor) { return Math.max(Math.round((floor == null ? 120 : floor) * turbo()), Math.round(ms * speedFactor())); }   // an animation
function dl(ms) { return Math.round(ms * speedFactor()); }                       // a pause between moves
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function normSpeed(v) { return v === "slow" || v === "fast" ? v : "medium"; }
function normSkill(v) { return v === "easy" || v === "hard" || v === "expert" ? v : "medium"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function BG() { return window.BGUI || null; }
function luxe() { var B = BG(); return !!(B && B.sheet && B.effects && document.documentElement.classList.contains("ck-luxe")); }
function onTV() { return document.documentElement.hasAttribute("data-tv"); }
function icon(n) { var B = BG(); return B && B.icon ? B.icon(n) : ""; }
function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
function calm() { return reduced() || document.documentElement.getAttribute("data-effects") === "reduced" || document.hidden; }
function coarse() { try { return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function initials(name) { var m = /^(You|Player|CPU|Computer)\s*(\d*)$/.exec(String(name)); return m ? (m[1] === "You" ? "Y" : m[1].charAt(0) + m[2]) : String(name).charAt(0).toUpperCase(); }
function tokSeat(s) { return s === 1 ? 7 : 2; }                 // theme seat colours: 2 = blue (seat 0), 7 = orange (seat 1)
function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
function pieceDisc(colour) { return '<span class="ck-tok ' + (colour === 1 ? "is-d" : "is-l") + '">' + PU.pieceSVG(1) + "</span>"; }

/* ================= registration: the new-game hooks ================= */
var GLYPHS = {
  checkerspiece: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5.4"/><path d="M9.7 13.6 9.1 10.7l1.9 1.5.9-2 .9 2 1.9-1.5-.6 2.9z"/>'
};
var registered = false;
function register() {
  var B = BG(); if (!B || registered) return; registered = true;
  if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(GAME, "checkerspiece"); }
  if (B.stage && B.stage.register) B.stage.register(GAME, { motifs: ["checkerspiece", "crown", "checkerspiece", "crown"] });
}

/* ================= state ================= */
function defaults() { return { version: "english", over: {}, seats: ["p", "c"], speed: "medium", skill: "medium", sk: [], youngest: 0, tapOnce: false, nums: null, flip: false }; }
var cfg = defaults();
var G = null, gen = 0, timer = null, busy = false, lc = { k: "" };
var ui = { intro: false, finished: -1, winShown: -1, result: false, cont: false, rulesOpen: false, S: PU.fresh(), cur: -1, hv: -1, tapAt: 0, tapHead: -1, hint: null, evText: "", say: null, sayT: 0, thinking: -1, cpuPick: null, cpuRun: false,
  confirmAt: 0, fpClosedAt: 0, humanActed: false, turnKey: "", log: [], ptr: "mouse", scaled: false, revealGen: -1, lastCur: [-1, -1], via: [] };
var disp = { b: [], cur: 0, ply: 0 };
var board = null, stats = { ms: 0 }, clock0 = 0, bannerTok = 0, mismatch = 0, counters = { steps: 0, plays: 0, taps: 0 };

function loadCfg() { try { var s = JSON.parse(localStorage.getItem(CFGKEY) || "null"); if (s && typeof s === "object") applyCfg(s); } catch (e) { } }
function saveCfg() { try { localStorage.setItem(CFGKEY, JSON.stringify(cfg)); } catch (e) { } }
function applyCfg(s) {
  var d = defaults();
  cfg.version = versionOf(s.version).id; cfg.over = (s.over && typeof s.over === "object") ? JSON.parse(JSON.stringify(s.over)) : {};
  cfg.seats = (Array.isArray(s.seats) && s.seats.length === 2) ? s.seats.map(function (w) { return w === "c" ? "c" : "p"; }) : d.seats;
  cfg.speed = normSpeed(s.speed); cfg.skill = normSkill(s.skill); cfg.sk = skList(s.sk); cfg.youngest = s.youngest === 1 ? 1 : 0; cfg.tapOnce = !!s.tapOnce;
  cfg.nums = (s.nums === true || s.nums === false) ? s.nums : null; cfg.flip = !!s.flip;
}
function versionOf(id) { return E.VERSIONS.filter(function (v) { return v.id === id; })[0] || E.VERSIONS[0]; }
function humansCfg() { var a = []; cfg.seats.forEach(function (w, i) { if (w === "p") a.push(i); }); return a; }
function rawOpts() {
  var x = {}, k; for (k in cfg.over) x[k] = cfg.over[k];
  if (x.reps === "3") x.reps = 3;
  var o = E.versionOpts(cfg.version, x), h = humansCfg();
  if (o.first === "youngest") o.youngest = h.length === 1 ? h[0] : h.length === 2 ? cfg.youngest : -1;
  return o;
}
function curOpts() { return E.normalize(rawOpts(), 2); }
function numsFor(version) { return cfg.nums == null ? E.versionInfo(version).numbering === "numbers" : !!cfg.nums; }
function numbered(version) { return E.versionInfo(version || (G && G.o.version)).numbering === "numbers"; }   // English, International, Canadian are written by number (the Russian and Brazilian by letter and rank)
function famOf() { return G ? E.cfgOf(G).fam : 0; }
function hideStart() { return !!(G && ui.intro && G.fp && G.fp.rule === "draw"); }   // the card draw / the toss is on screen: nobody may see the colours yet
function isHuman(s) { return !!(G && G.players[s] && G.players[s].human); }
function anyHuman() { return !!(G && G.players.some(function (p) { return p.human; })); }
function hotSeat() { return !!(G && G.players[0].human && G.players[1].human); }
function liveGame() { return !!(G && !G.over); }
function setupShown() { return $("setup").style.display !== "none"; }
function paused() { return liveGame() && setupShown(); }
function colName(s) { return G ? E.colorNames(G.o.version)[G.col[s]] : ""; }
function nm(s) { return (G && G.players[s] && G.players[s].name) || "Player " + (s + 1); }
function you(s) { return nm(s) === "You"; }
function vb(s, plain, third) { return you(s) ? plain : third; }
function english() { return !!(G && G.o.version === "english"); }
function revealed() { return !!(G && G.over && (!busy || ui.revealGen === gen)); }     // the result may show once the last move has landed
/* the person at the bottom: one person against a computer sits with their colour at the bottom (turned 180 degrees for Dark); two people: White, or the side to move (setup switch) */
function wantRot() {
  if (!G || hideStart()) return 0;   // the draw decides the colours: the board stays upright until it is over
  var h = []; G.players.forEach(function (p, s) { if (p.human) h.push(s); });
  if (h.length === 1) return G.col[h[0]] === 1 ? 1 : 0;
  if (h.length === 2 && cfg.flip) return G.col[G.over ? G.last ? G.last.s : G.cur : G.cur] === 1 ? 1 : 0;
  return 0;
}

/* the play clock (Victory's time): it runs while the board is on screen */
function clockOn() { clock0 = (liveGame() && !document.hidden && !setupShown()) ? Date.now() : 0; }
function clockOff() { if (clock0) { stats.ms += Math.max(0, Date.now() - clock0); clock0 = 0; } }
function playMs() { return stats.ms + (clock0 ? Math.max(0, Date.now() - clock0) : 0); }
function fmtTime(ms) { var s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(x).padStart(2, "0"); }

function toast(m, o) {
  var t = $("toast"); t.textContent = m; var B = BG();
  if (luxe() && B.toast) { B.toast(m, Object.assign({ icon: "info", ms: 2600 }, o || {})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
}
function focusIn(el) { var B = BG(); if (!el) return; if (B && B.focus && B.focus.enabled) B.focus.set(el); else { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }
function focusTV(el) { var B = BG(); if (el && B && B.focus && B.focus.enabled && onTV()) setTimeout(function () { if (el.isConnected && !el.hidden && el.getClientRects().length) B.focus.set(el); }, 0); }
function armBack() { var B = BG(); if (B && B.back && B.back.arm) B.back.arm(); }
function hubHref() { var B = BG(); return B && B.back && B.back.hub ? B.back.hub() : "../index.html"; }

/* ================= names ================= */
var nameUI = null;
function humanNames() {
  var B = BG(), n = humansCfg().length; if (!n) return [];
  if (nameUI && B && B.names) return B.names.list(n, nameUI.values());
  return n === 1 ? ["You"] : ["Player 1", "Player 2"];
}
function mountNames() {
  var B = BG(); if (!B || !B.names || nameUI) return;
  nameUI = B.names.mount("#nameCard", { count: Math.max(1, humansCfg().length),
    seat: function (i) { return tokSeat(humansCfg()[i]); },
    label: function (i, n) { return n > 1 ? "Player " + (humansCfg()[i] + 1) + "'s name" : "Your name"; },
    onChange: function () { drawSeats(); } });
}
function cpuNames(n, human) { var a = []; try { if (window.Names && n > 0) a = window.Names.pick(n, (human || []).concat(["You"])) || []; } catch (e) { } while (a.length < n) a.push("Computer " + (a.length + 1)); return a; }
function seatNames() {
  var hn = humanNames(), cn = cpuNames(2 - hn.length, hn), hi = 0, ci = 0;
  return cfg.seats.map(function (w) { return w === "p" ? hn[hi++] : cn[ci++]; });
}
var SKILLS = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box, attr, fn) {
  var a = document.activeElement, k = (a && a !== document.body && box.contains(a)) ? a.getAttribute(attr) : null;
  fn();
  if (k === null) return;
  focusIn(box.querySelector("[" + attr + '="' + k + '"]:not([disabled])') || box.querySelector("button.on:not([disabled])") || box.querySelector("button:not([disabled]), select, input"));
}
function tagText(s) { return String(s).replace(/ - /g, " · "); }
/* who moves first and in which colour, as far as the setup can tell (alternate / loser / coin toss are decided when the game starts) */
function firstColour(o) { return ((o.version === "english") ? 1 : 0) ^ ((o.starts === "swap") ? 1 : 0); }
function firstSeatCfg(o) { return o.first === "seat0" ? 0 : (o.first === "youngest" ? (o.youngest >= 0 ? o.youngest : 0) : -1); }
function drawVersions() {
  var vs = $("versions");
  if (!vs.querySelector(".bg-version")) {
    vs.innerHTML = E.VERSIONS.map(function (v) { return '<button type="button" class="bg-version" role="radio" data-value="' + v.id + '" data-v="' + v.id + '" aria-checked="false"><span class="bg-version__title">' + esc(v.name) + '</span><span class="bg-version__meta">' + esc(tagText(v.tag)) + '</span><span class="bg-version__meta ck-vsize">' + esc(E.versionInfo(v.id).label) + "</span></button>"; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function (d) { d.addEventListener("click", function () { if (cfg.version !== d.dataset.v) { cfg.version = d.dataset.v; cfg.over = {}; } saveCfg(); drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function (d) { var on = cfg.version === d.dataset.v; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
  var v = versionOf(cfg.version), o = curOpts(), cn = E.colorNames(o.version);
  $("versionDesc").innerHTML = "<b>" + esc(v.name) + ".</b> " + esc(v.desc);
  var vi = E.versionInfo(o.version);
  $("versionHow").innerHTML = "<b>This game:</b> " + esc(E.describe(o)) + ". " + esc(vi.label + ". " + cn[firstColour(o)] + " moves first" + (o.first === "draw" ? " (each player draws a card; the highest card starts and takes it)" : "") + ". A jump is " + (o.capture === "must" ? "compulsory." : "optional."));
}
function noopRow(h, o) {
  if (h[2] !== "bool") return false;
  var key = h[0], a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[key] = true; b[key] = false; E.normalize(a, 2); E.normalize(b, 2);
  return a[key] === b[key];
}
function houseList(o) { return E.houseRows(o.version, 2, o).filter(function (h) { return !noopRow(h, o); }); }
function drawHouse() {
  var o = curOpts(), box = $("houseRules");
  keepFocus(box, "data-k", function () {
    box.innerHTML = "";
    houseList(o).forEach(function (h) {
      var key = h[0], tag = h[4] ? '<span class="bg-tag bg-tag--house">house</span>' : '<span class="bg-tag bg-tag--official">official</span>', row, ds = E.HDESC[key] || "";
      if (h[2] === "bool") {
        row = document.createElement("label"); row.className = "bg-row";
        row.innerHTML = '<span class="bg-row__main"><span class="bg-row__title">' + esc(h[1]) + " " + tag + "</span>" + (ds ? '<span class="bg-row__desc">' + esc(ds) + "</span>" : "") + '</span><input type="checkbox" class="bg-toggle" data-k="' + key + '"' + (o[key] ? " checked" : "") + ">";
        row.querySelector("input").addEventListener("change", function (e) { cfg.over[key] = e.target.checked; saveCfg(); drawSetup(); });
      } else {
        row = document.createElement("div"); row.className = "bg-row bg-row--static";
        row.innerHTML = '<span class="bg-row__main"><span class="bg-row__title">' + esc(h[1]) + " " + tag + "</span>" + (ds ? '<span class="bg-row__desc">' + esc(ds) + "</span>" : "") + '</span><select class="bg-select" data-k="' + key + '" aria-label="' + esc(h[1]) + '">' +
          h[3].map(function (c) { return '<option value="' + esc(c[0]) + '"' + (String(o[key]) === String(c[0]) ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join("") + "</select>";
        row.querySelector("select").addEventListener("change", function (e) { var m = h[3].filter(function (c) { return String(c[0]) === e.target.value; })[0]; cfg.over[key] = m ? m[0] : e.target.value; saveCfg(); drawSetup(); });
      }
      box.appendChild(row);
    });
  });
  syncRules();
}
function changedRules() { var base = E.normalize(E.versionOpts(cfg.version, {}), 2), o = curOpts(); return houseList(o).filter(function (h) { return String(o[h[0]]) !== String(base[h[0]]); }).length; }
function syncRules() {
  var n = changedRules(), v = versionOf(cfg.version), open = ui.rulesOpen;
  $("rulesDesc").textContent = n ? n + (n === 1 ? " rule" : " rules") + " changed from " + v.name : "As in " + v.name + ". Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded", String(open)); $("houseRules").hidden = !open; $("rulesLegend").hidden = !open;
}
$("rulesToggle").addEventListener("click", function () { ui.rulesOpen = !ui.rulesOpen; syncRules(); });
function segSet(box, attr, val) { box.querySelectorAll("button").forEach(function (x) { var on = x.getAttribute(attr) === val; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); }); }
function humLabel(i) { return humansCfg().length === 2 && i === 1 ? "Friend" : "You"; }
function seatColourText(o, i) {
  var f = firstSeatCfg(o), cn = E.colorNames(o.version), fc = firstColour(o);
  if (f < 0) return o.first === "draw" ? "colour decided by the card draw" : "colour decided when the game starts";
  return "plays " + cn[i === f ? fc : 1 - fc] + (i === f ? " and moves first" : "");
}
function drawSeats() {
  var hn = humanNames(), h = humansCfg(), i, o = curOpts();
  for (i = 0; i < 2; i++) {
    var pb = $("who" + i).querySelector('button[data-w="p"]'); if (pb) pb.textContent = humLabel(i);
    segSet($("who" + i), "data-w", cfg.seats[i]);
    $("seatSub" + i).textContent = (cfg.seats[i] === "p" ? hn[h.indexOf(i)] || "Person" : "Computer · " + SKILLS[skAt(i)]) + " · " + seatColourText(o, i);
  }
  if (nameUI) { nameUI.count(Math.max(1, h.length)); nameUI.refresh(); }
  $("nameCard").closest("section").hidden = !h.length;
  var tv = onTV(), note = "";
  if (h.length === 2) note = "Two people take turns on this " + (tv ? "TV (pass the remote)" : "phone (pass it after each move)") + ".";
  else if (!h.length) note = "Two computers play each other: sit back and watch.";
  else {
    var f0 = firstSeatCfg(o), fc = firstColour(o);
    if (f0 >= 0) { var mine = h[0] === f0 ? fc : 1 - fc; if (mine === 1) note = "You play " + E.colorNames(o.version)[1] + ", so the board is turned: your pieces start at the bottom."; }
  }
  $("seatNote").textContent = note;
  var yr = $("youngRow"), raw = E.versionOpts(cfg.version, cfg.over);
  yr.hidden = !(raw.first === "youngest" && h.length === 2);
  if (!yr.hidden) {
    $("youngSeg").innerHTML = [0, 1].map(function (s) { return '<button type="button" data-y="' + s + '" aria-pressed="false">' + esc(hn[h.indexOf(s)]) + "</button>"; }).join("");
    $("youngSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.youngest = +b.dataset.y; saveCfg(); drawSeats(); }); });
    segSet($("youngSeg"), "data-y", String(cfg.youngest));
  } else if (raw.first === "youngest") {
    $("seatNote").textContent = (note ? note + " " : "") + (h.length === 1 ? "The only person here counts as the youngest, so they start." : "No person here, so Player 1 starts.");
  }
  $("tapRow").hidden = !h.length || tv; $("tapRow").setAttribute("aria-checked", String(!!cfg.tapOnce));
  $("numRow").setAttribute("aria-checked", String(numsFor(cfg.version)));
  var vin = E.versionInfo(cfg.version);
  $("numDesc").textContent = "Shows the standard numbers 1 to " + vin.N + " on the dark squares (on by default for " + (vin.numbering === "numbers" ? vin.name + ", whose moves are written in them" : "the versions written by number: English, International and Canadian") + ").";
  $("flipRow").hidden = h.length !== 2; $("flipRow").setAttribute("aria-checked", String(!!cfg.flip));
  var nc = 2 - h.length;
  $("skillHead").closest(".bg-section").hidden = !nc; $("skillSeg").hidden = !nc; $("skillNote").hidden = !nc;
  syncStart();
}
function who(i, w) { cfg.seats[i] = w; saveCfg(); drawSetup(); }
[0, 1].forEach(function (i) { $("who" + i).querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { who(i, b.dataset.w); }); }); });
$("tapRow").addEventListener("click", function () { cfg.tapOnce = !cfg.tapOnce; saveCfg(); $("tapRow").setAttribute("aria-checked", String(cfg.tapOnce)); });
$("numRow").addEventListener("click", function () { cfg.nums = !numsFor(cfg.version); saveCfg(); $("numRow").setAttribute("aria-checked", String(numsFor(cfg.version))); });
$("flipRow").addEventListener("click", function () { cfg.flip = !cfg.flip; saveCfg(); $("flipRow").setAttribute("aria-checked", String(cfg.flip)); });
function setSpeedSeg() { cfg.speed = normSpeed(cfg.speed); window.bgGameSpeed = cfg.speed; segSet($("speedSeg"), "data-s", cfg.speed); }
$("speedSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.speed = b.dataset.s; setSpeedSeg(); saveCfg(); save(); }); });
/* brief 124: EACH COMPUTER ITS OWN SKILL. cfg.sk = ["", "hard", ...] for the 1st, 2nd ... computer ("" = the Computer skill row, "all the same"). The buttons under that row are BGUI.eachSkill (ui/ui.js); Party Mode has the same on its seat cards */
function skList(a){ return (Array.isArray(a)?a:[]).slice(0,16).map(function(v){ return v?normSkill(v):""; }); }
function skIn(g){ var k=0, a=cfg.sk||[]; g.players.forEach(function(p){ if(p.human||p.neutral) return; p.skill=a[k++]||cfg.skill; }); }   // every brain reads the player's own skill first
function skAt(i){ return (cfg.sk&&cfg.sk[cfg.seats.slice(0,i).filter(function(w){ return w!=="p"; }).length])||cfg.skill; }   // seat i
function skEach(){ var B=BG(); if(!B||!B.eachSkill) return;
  B.eachSkill({seg:"#skillSeg",n:cfg.seats.filter(function(w){ return w!=="p"; }).length,all:cfg.skill,list:cfg.sk,names:G&&!G.over?G.players.filter(function(p){ return !p.human&&!p.neutral; }).map(function(p){ return p.name; }):null,
    on:function(l,a){ cfg.sk=l; cfg.skill=a; setSkillSeg(); drawSeats(); saveCfg(); save(); }}); }
function setSkillSeg() {
  cfg.skill = normSkill(cfg.skill);
  if (G) skIn(G);
  segSet($("skillSeg"), "data-k", cfg.skill); skEach();
  $("skillNote").textContent = BR && BR.NOTE ? BR.NOTE : "Skill sets how far ahead the computer looks.";
}
$("skillSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.skill = b.dataset.k; cfg.sk = []; setSkillSeg(); drawSeats(); saveCfg(); save(); }); });
function drawSetup() { drawVersions(); drawSeats(); drawHouse(); setSkillSeg(); syncStart(); }
function seatSummary() { var h = humansCfg().length; return h === 2 ? "2 people" : h === 1 ? "You vs Computer" : "Computer vs Computer"; }
function subParts(parts) { return parts.map(function (s, i) { return '<span class="ck-nw">' + esc(s) + (i < parts.length - 1 ? " ·" : "") + "</span>"; }).join(" "); }
function syncStart() {
  segSet($("skillSeg"), "data-k", cfg.skill); skEach();
  var rb = $("resumeBtn"), sb = $("startBtn"), resumable = rb.style.display !== "none";
  $("startLabel").textContent = resumable ? "New game" : "Start Checkers";
  var parts = [versionOf(cfg.version).name.replace(" draughts", ""), seatSummary()];
  if (!resumable && changedRules()) parts.push("custom rules");
  $("startSub").innerHTML = subParts(parts);
  $("startDock").classList.toggle("has-resume", resumable);
  sb.classList.toggle("bg-btn--primary", !resumable); sb.classList.toggle("bg-btn--secondary", resumable);
  rb.classList.toggle("bg-btn--primary", resumable); rb.classList.toggle("bg-btn--secondary", !resumable);
}
function resultDue() { var B = BG(); return !!(G && G.over && !busy && ui.winShown !== gen && B && B.win && luxe()); }
function resumeText() {
  if (ui.result) return;
  var s = "Back to the game";
  if (G && !G.over) s = "Move " + (G.ply + 1) + " · " + versionOf(G.o.version).name.replace(" draughts", "");
  $("resumeLabel").textContent = "Resume"; $("resumeSub").textContent = s;
}
function menuResult() {
  if (!resultDue()) return;
  ui.result = true; $("resumeBtn").style.display = "block";
  $("resumeLabel").textContent = "See the result"; $("resumeSub").textContent = G.winner >= 0 ? nm(G.winner) + vb(G.winner, " win", " wins") : "A draw";
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on, resume) {
  var s = $("setup"), b = document.body, se = document.scrollingElement || document.documentElement, y = se.scrollTop;
  if (on) { clockOff(); }
  s.style.display = on ? "" : "none";
  b.classList.toggle("ck-in-setup", on); b.classList.toggle("bg-app--scene", on); b.classList.toggle("bg-app--felt", !on);
  $("menuBtn").hidden = on;
  if (on) { closeWin(); syncStart(); }
  if (y) se.scrollTop = 0;
  if (!on && G) {
    layoutPage();
    if (!busy) sync();
    clockOn();
    if (resume) {
      if (ui.result) { ui.result = false; setTimeout(function () { if (G && G.over && !setupShown()) openWin(); }, 250); }
      else drive();
    }
    armBack();
    focusTV($("ckFrame"));
  }
  barTitle();
  var B = BG(); if (luxe() && B.toast && B.toast.place) B.toast.place();
}
function barTitle() {
  var e = $("barEyebrow"); if (!e) return;
  var t = paused() ? "Paused" : setupShown() ? (liveGame() ? "Game in progress" : (ui.result ? "Game over" : "New game")) : (!G ? "New game" : revealed() ? "Game over" : G.over ? "Last move" : ui.intro ? "Who goes first?" : "Move " + (G.ply + 1));
  if (e.textContent !== t) e.textContent = t;
}

/* ================= saving ================= */
function pack() { if (!G) return null; return { G: JSON.parse(JSON.stringify(G)), cfg: JSON.parse(JSON.stringify(cfg)), stats: { ms: Math.round(playMs()) } }; }
function save() { if (!G) return; if (G.over) { Saves.del(GAME, "auto"); return; } var pk = pack(); if (pk) Saves.auto(GAME, pk); }
function loadSaved(d) {
  if (!d || !d.G || d.G.id !== "checkers" || d.G.v !== E.VER) throw new Error("not a Checkers save");
  var bad = E.check(d.G); if (bad.length) throw new Error("save fails its check: " + bad[0]);
  gen++; clearTimeout(timer); busy = false; resetTransient();
  G = d.G; if (d.cfg) applyCfg(d.cfg);
  setSpeedSeg(); setSkillSeg();
  stats = { ms: Math.max(0, +((d.stats || {}).ms) || 0) }; clock0 = 0;
  ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=G.over?"":recId(); ui.intro = false;
  closeWin(); startUI(); showSetup(false); drawSetup(); clockOn(); armBack(); drive();
}
function dressSaveBar() {
  var B = BG(), IC = { ss: "save", ls: "load", std: "reset", sg: "save", lg: "load", au: "resume" };
  document.querySelectorAll("#svbar button[data-a]").forEach(function (b) {
    if (b.getAttribute("data-lux")) return; b.setAttribute("data-lux", "1");
    var t = b.firstChild; if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/^[^A-Za-z]+/, "");
    b.classList.add("bg-btn", "bg-btn--secondary");
    if (B && B.icon) b.insertAdjacentHTML("afterbegin", B.icon(IC[b.getAttribute("data-a")] || "save"));
  });
}
if (window.MutationObserver) {
  new MutationObserver(dressSaveBar).observe($("svbar"), { childList: true });
  new MutationObserver(function () { var B = BG(), m = $("svtoast").textContent; if (luxe() && B.toast && m) B.toast(m, { icon: "save", ms: 2400 }); }).observe($("svtoast"), { childList: true, characterData: true, subtree: true });
}
function applySettings(s) { applyCfg(s || {}); setSpeedSeg(); setSkillSeg(); saveCfg(); drawSetup(); }
var saveBar = Saves.bar({ game: GAME, el: $("svbar"), version: 1, snapNote: "exactly as it is now", saveToast: "Game saved",
  getSettings: function () { return JSON.parse(JSON.stringify(cfg)); },
  applySettings: applySettings,
  standard: function () { applySettings({}); },
  getSnapshot: function () { return (G && !G.over) ? pack() : null; }, loadSnapshot: loadSaved });

/* ================= Menu, Resume, Start ================= */
$("menuBtn").addEventListener("click", function () {
  var result = resultDue();
  saveBar.refresh(); $("resumeBtn").style.display = ((G && !G.over) || result) ? "block" : "none";
  ui.result = false; resumeText();
  drawSetup(); showSetup(true);
  if (result) menuResult();
  focusTV($("resumeBtn").style.display !== "none" ? $("resumeBtn") : $("startBtn"));
});
$("resumeBtn").addEventListener("click", function () {
  if (!G && ui.cont) {   // a fresh page: Continue the last game (the same path as "Continue last game" under Save and load)
    var au = document.querySelector("#svbar button[data-a=au]"); if (au && !au.disabled) au.click();
    if (!G) { ui.cont = false; $("resumeBtn").style.display = "none"; syncStart(); }
    return;
  }
  showSetup(false, true);
});
/* a fresh page with an unfinished game saved: the dock offers Continue (gold) next to New game, so it is on screen without scrolling */
function contOffer() {
  ui.cont = false; if (G) return false;
  var a = null; try { a = Saves.get ? Saves.get(GAME, "auto") : null; } catch (e) { a = null; }
  var d = a && a.data; if (!d || !d.G || d.G.over || d.G.id !== "checkers") return false;
  ui.cont = true; $("resumeBtn").style.display = "block"; $("resumeLabel").textContent = "Continue";
  $("resumeSub").textContent = "Move " + ((+d.G.ply || 0) + 1) + " · " + versionOf(d.G.o && d.G.o.version).name.replace(" draughts", "") + (Saves.when && a.ts ? " · " + Saves.when(a.ts) : "");
  syncStart(); return true;
}
// the new game is set before the board shows, so the old game never flashes back
$("startBtn").addEventListener("click", function () { Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function resetTransient() {
  ui.cpuRun = false; ui.thinking = -1; ui.cpuPick = null; ui.S = PU.fresh(); ui.cur = -1; ui.hv = -1; ui.evText = ""; ui.say = null; ui.hint = null; ui.turnKey = ""; ui.via = [];
  ui.log = []; ui.lastCur = [-1, -1]; ui.humanActed = false; ui.revealGen = -1; clearTimeout(ui.sayT); lc = { k: "" };
  var sy = $("ckSay"); if (sy) sy.textContent = "";   /* the last game's speech line must not survive into the next game */
}
function startGame(prev) {
  gen++; clearTimeout(timer); busy = false; resetTransient();
  var names = seatNames(), players = cfg.seats.map(function (w, i) { var h = w === "p"; return { name: names[i], human: h, skill: h ? null : skAt(i), color: i ? "orange" : "blue" }; });
  G = E.newGame(curOpts(), players, null, prev || null);
  stats = { ms: 0 }; clock0 = 0; ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=recId(); ui.intro = true;
  startUI(); save();
}
function startUI() { Sound.music("rummy500"); document.documentElement.classList.toggle("ck-black", G.o.version !== "english"); buildBoard(); }
function buildBoard() {
  board.build({ rot: wantRot(), nums: numsFor(G.o.version), W: G.W });
  disp = { b: G.b.slice(), cur: G.cur, ply: G.ply };
  board.paintAll(disp.b);
}

/* ================= the board: layout, the whole redraw from G ================= */
function layoutPage() {
  var bar = document.querySelector(".bg-topbar"); if (bar) { var h = bar.getBoundingClientRect().height; if (h > 0) document.documentElement.style.setProperty("--ck-barh", Math.round(h) + "px"); }
  if (G && board && !setupShown()) { var a = $("ckArea"), w = a.clientWidth; board.fit(a, { pad: onTV() ? 14 : w <= 420 ? 0 : w < 700 ? 6 : 12 }); }
}
function sameBoard(a, b) { var i; if (a.length !== b.length) return false; for (i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
/* the last move's tint is the mover's seat colour (rgba steps computed here: no color-mix on an old TV browser) */
function setLm(seat) {
  var h = String(SEATHEX[seat === 1 ? 1 : 0]).replace("#", ""), fr = $("ckFrame");
  var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), a = function (x) { return "rgba(" + r + "," + g + "," + b + "," + x + ")"; };
  fr.style.setProperty("--lm", "#" + h); fr.style.setProperty("--lm28", a(.28)); fr.style.setProperty("--lm38", a(.38)); fr.style.setProperty("--lm70", a(.7));
}
function markLast() {
  var l = G && G.last;
  board.mark("is-from", l ? [l.from] : []); board.mark("is-to", l ? [l.to] : []); board.mark("is-via", l ? l.path.slice(1, -1) : []);
  if (l) setLm(l.s);
}
function sync() {
  if (!G || !board) return;
  lc = { k: "" };
  if (board.rot !== wantRot() || board.nums !== numsFor(G.o.version) || board.W !== G.W) buildBoard();
  layoutPage();
  disp = { b: G.b.slice(), cur: G.cur, ply: G.ply };
  board.paintAll(disp.b); board.clearLift();
  board.mark("is-cap", []); board.mark("is-bad", []);
  markLast();
  ui.log = G.log.filter(function (x) { return !(G.over && (x.k === "win" || x.k === "draw")) && !(ui.intro && x.k === "first"); }).slice(-3).map(function (x) { return x.t; }); ui.evText = ""; ui.via = [];
  syncControls(); renderLog();
}
var rafT = 0;
function relayout() { if (rafT) return; rafT = requestAnimationFrame(function () { rafT = 0; if (G && !setupShown()) layoutPage(); }); }
if (window.ResizeObserver) { try { new ResizeObserver(relayout).observe($("ckArea")); } catch (e) { } }
window.addEventListener("resize", relayout);
window.addEventListener("orientationchange", function () { setTimeout(relayout, 120); });

/* ================= the legal moves, the input state, the controls ================= */
function L() {
  if (!G || G.over) return [];
  var k = gen + ":" + G.ply + ":" + G.cur + ":" + G.b.join("");
  if (lc.k !== k) {
    var list = E.legal(G, G.cur), must = !!(list.length && G.o.capture === "must" && E.isJump(E.cfgOf(G), G.b, list[0].path));
    /* the input machine runs over every ROUTE (International / Canadian list one move per set of pieces taken; a person may click the chain any way round); the same list as legal() on 8 x 8 */
    lc = { k: k, L: E.cfgOf(G).merge ? E.legalRoutes(G, G.cur) : list, must: must, lesser: null, max: 0 };
    if (must && G.o.maj) { try { lc.max = E.moveInfo(G, list[0]).caps.length; } catch (e) { lc.max = 0; } }
  }
  return lc.L;
}
function mustJump() { L(); return !!lc.must; }
/* Brazilian: the pieces that could jump if the most-pieces rule were off, but may not */
function lesserPieces() {
  L(); if (!lc.must || !G.o.maj) return [];
  if (lc.lesser) return lc.lesser;
  var G2 = Object.assign({}, G, { o: Object.assign({}, G.o, { maj: false }) }), mv = E.movable(lc.L), out = [];
  try { E.movable(E.legal(G2, G.cur)).forEach(function (q) { if (mv.indexOf(q) < 0) out.push(q); }); } catch (e) { out = []; }
  lc.lesser = out; return out;
}
function humanToAct() { return !!(G && !G.over && !ui.intro && !busy && !paused() && isHuman(G.cur)); }
function ensureTurn() {
  var k = gen + ":" + G.ply + ":" + G.cur, fresh = k !== ui.turnKey; ui.turnKey = k;
  if (fresh) { ui.S = PU.fresh(); ui.hv = -1; ui.cur = -1; }
  var Lg = L(), P = ui.S.path;
  if (P.length && !Lg.some(function (m) { return PU.startsWith(m.path, P); })) { ui.S = PU.fresh(); }
}
function head() { var P = ui.S.path; return P.length ? P[P.length - 1] : -1; }
function complete() { return PU.complete(L(), ui.S); }
function sqText(sq) { return numbered() ? (sq + 1) + " (" + E.sqName(G.W, sq) + ")" : E.sqName(G.W, sq); }
function pathText(P) {
  if (!P.length) return "";
  if (P.length === 1) return numbered() ? String(P[0] + 1) : E.sqName(G.W, P[0]);
  return E.moveText(G.o, P, E.isJump(E.cfgOf(G), G.b, P));
}
/* the squares a TV / keyboard cursor can stand on: the pieces that can move, the squares the path can go on to, and the end of the path (to take it back or play it) */
function targets() {
  if (!humanToAct()) return [];
  var Lg = L(), P = ui.S.path, out = E.movable(Lg).slice();
  if (P.length) { E.nextSquares(Lg, P).next.forEach(function (q) { if (out.indexOf(q) < 0) out.push(q); }); if (out.indexOf(head()) < 0) out.push(head()); }
  return out;
}
function startCursor() {
  var T = targets(), best = -1, bd = 1e9, rot = board.rot, W = G.W;
  if (ui.S.path.length) return head();
  if (ui.lastCur[G.cur] >= 0 && T.indexOf(ui.lastCur[G.cur]) >= 0) return ui.lastCur[G.cur];
  T.forEach(function (t) { var c = PU.cellOf(t, rot, W), d = Math.abs(c.c - (W - 1) / 2) + (W - 1 - c.r) * 1.2; if (d < bd) { bd = d; best = t; } });
  return best;
}
var DIRV = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function cursorMove(from, dir) {
  var T = targets(), v = DIRV[dir], fc = PU.cellOf(from, board.rot, G.W), best = -1, bs = 1e9;
  T.forEach(function (t) {
    if (t === from) return;
    var c = PU.cellOf(t, board.rot, G.W), dx = c.c - fc.c, dy = c.r - fc.r, along = dx * v[0] + dy * v[1], perp = Math.abs(dx * v[1]) + Math.abs(dy * v[0]);
    if (along <= 0 || perp > along) return;
    var sc = along + perp * .75; if (sc < bs) { bs = sc; best = t; }
  });
  return best;
}
function turnLine(s) { return you(s) ? "Your turn" : nm(s) + "'s turn"; }
function mustText() { var n = lc.max; return G.o.maj ? "You must take the most pieces (" + n + ")" : "You must capture"; }
function prompt() {
  var s = G.cur, who = hotSeat() ? nm(s) + ": " : "", tv = onTV() || ui.ptr === "key", must = mustJump();
  var tail = tv ? "move the cursor to a piece and press OK" : ui.ptr === "mouse" ? "click a piece to move it" : "tap a piece to move it";
  if (must) return (hotSeat() ? nm(s) + ": " : "") + mustText() + (tv ? ": press OK on a marked piece." : ": " + (ui.ptr === "mouse" ? "click" : "tap") + " a marked piece.");
  return cap(who + tail) + ".";
}
function litNames() {   // " (26, 28 or 30)": the squares that can come next, in the notation of the Version (up to 6)
  var nx = E.nextSquares(L(), ui.S.path).next;
  if (!nx.length || nx.length > 6) return ".";
  var n = nx.map(function (q) { return numbered() ? String(q + 1) : E.sqName(G.W, q); });
  return " (" + (n.length > 1 ? n.slice(0, -1).join(", ") + " or " + n[n.length - 1] : n[0]) + ").";
}
function selLine() {
  var P = ui.S.path, who = hotSeat() ? nm(G.cur) + ": " : "", tv = onTV() || ui.ptr === "key", n = 0, txt, comp = complete();
  if (P.length > 1) { try { n = PU.jumped(G.b, P).length; } catch (e) { n = 0; } }
  txt = P.length === 1 ? "Piece on " + sqText(P[0]) + "." : pathText(P) + (n ? " · takes " + n : "") + ".";
  if (comp) return who + txt + (tv ? " Press OK on the last square to play it." : cfg.tapOnce ? "" : " Press Move to play it.");
  var tail = tv ? "press OK on a lit square." : (ui.ptr === "mouse" ? "click" : "tap") + " a lit square.";
  if (G.W > 8) tail = tail.replace(/\.$/, litNames());   // the big boards have small squares: the line names the lit ones too
  return who + txt + (P.length === 1 ? (mustJump() ? " It must jump: " + tail : " " + cap(tail)) : " Keep jumping: " + tail);
}
function resultLine() {
  var w = G.winner;
  if (w < 0) return "A draw: nobody wins.";
  return nm(w) + vb(w, " win", " wins") + " (" + colName(w) + ").";
}
function renderGo(act) {
  var b = $("ckGo"), Lg = act ? L() : [], P = ui.S.path, comp = act && PU.complete(Lg, ui.S), lab = "Move", sub = "";
  if (!G) { lab = "Move"; sub = ""; }
  else if (G.over) { lab = "Game over"; }
  else if (ui.intro) { lab = "Get ready"; }
  else if (!act) { lab = "Wait"; sub = busy ? "" : isHuman(G.cur) ? "" : nm(G.cur) + " is playing"; }
  else if (comp) sub = pathText(P);
  else sub = P.length ? "Pick the next square" : mustJump() ? "Pick a piece that can jump" : "Pick a piece";
  $("ckGoL").textContent = lab; $("ckGoS").textContent = sub;
  b.setAttribute("aria-disabled", String(!comp));
  var can = !!(act && P.length);
  ["ckUndo", "ckCancel"].forEach(function (id) { $(id).setAttribute("aria-disabled", String(!can)); });
  var ok = !act ? "Wait" : comp ? "Play the move" : P.length ? "Next square" : "Select";
  $("hintOk").textContent = ok; $("hintBack").textContent = !setupShown() && act && P.length ? (P.length > 1 ? "Undo step" : "Deselect") : "Menu";
  $("hintOk").parentNode.hidden = !!(G && G.over);
}
function renderStatus() {
  var el = $("ckStat"); if (!el) return;
  if (!G) { el.textContent = ""; return; }
  var html = "", hintOn = ui.hint && Date.now() < ui.hint.until, must = false;
  if (revealed()) html = esc((PU.whyLong(G.why, famOf()) ? PU.whyLong(G.why, famOf()) + " " : "") + resultLine());
  else if (ui.intro) html = "Deciding who goes first";
  else if (paused()) html = "Paused: open the game again to carry on.";
  else if (hintOn) html = esc(ui.hint.t);
  else if (ui.cpuPick) html = esc(nm(ui.cpuPick.s) + " plays " + pathText(ui.cpuPick.path) + ".");
  else if (ui.thinking >= 0) html = esc(nm(ui.thinking) + " is thinking") + '<span class="ck-dots"></span>';
  else if (busy) html = esc(ui.evText || "");
  else if (isHuman(G.cur) && ui.S.path.length) html = esc(selLine());
  else if (isHuman(G.cur)) { html = esc(prompt()); must = mustJump(); }
  else html = esc(nm(G.cur) + " is next.");
  el.classList.toggle("is-must", must);
  if (el._h !== html) { el._h = html; el.innerHTML = "<span>" + html + "</span>"; }
}
function hint(t, ms) { ui.hint = { t: t, until: Date.now() + (ms || 2800) }; renderStatus(); setTimeout(renderStatus, (ms || 2800) + 60); }
function bump() {
  Sound.sfx("bump");
  var fr = $("ckFrame"); if (fr && !calm()) { fr.classList.remove("is-bump"); void fr.offsetWidth; fr.classList.add("is-bump"); setTimeout(function () { fr.classList.remove("is-bump"); }, 260); }
}
function renderTurn() {
  var t = $("ckTurnT"), sw = $("ckSw"); if (!G) { t.textContent = ""; return; }
  var rv = revealed(), s = rv ? (G.winner >= 0 ? G.winner : G.cur) : disp.cur, c = G.col[s];
  sw.className = "ck-tok " + (c === 1 ? "is-d" : "is-l"); if (sw._c !== c) { sw._c = c; sw.innerHTML = PU.pieceSVG(1); }
  t.textContent = rv ? (G.winner >= 0 ? nm(G.winner) + vb(G.winner, " win", " wins") : "A draw") : ui.intro ? "Who goes first?" : turnLine(disp.cur) + " · " + colName(disp.cur);
  sw.style.visibility = rv && G.winner < 0 ? "hidden" : "";
}
function metaOf(s) {
  var rv = revealed(), cn = PU.countsOf(disp.b), c = G.col[s], left = cn[c].n, taken = G.men - cn[1 - c].n;
  if (hideStart()) return esc("waiting for the card draw");
  var base = pieceDisc(c) + esc(colName(s));
  if (rv) return base + " · " + (G.winner < 0 ? "Draw" : G.winner === s ? "Winner" : "Lost") + " · " + left + " left";
  if (ui.thinking === s) return base + ' · thinking<span class="ck-dots"></span>';
  return base + " · " + left + " left · " + taken + " taken";
}
function renderStand() {
  var ul = $("ckStand"); if (!ul) return;
  if (!G) { ul.innerHTML = ""; return; }
  var h = G.players.map(function (p, s) {
    var turn = !G.over && !ui.intro && disp.cur === s;
    return '<li class="bg-player ck-pl' + (turn ? " is-turn" : "") + '" data-seat="' + tokSeat(s) + '" data-s="' + s + '"><span class="bg-token" data-seat="' + tokSeat(s) + '" aria-hidden="true">' + esc(initials(p.name)) + "</span>" +
      '<span class="bg-player__txt"><span class="bg-player__name">' + esc(p.name) + '</span><span class="bg-player__meta">' + metaOf(s) + "</span></span>" + (p.human ? "" : '<span class="bg-player__cpu" title="Computer">' + icon("cpu") + "</span>") + "</li>";
  }).join("");
  if (ul._h !== h) { ul._h = h; ul.innerHTML = h; }
}
function renderChips() {
  if (!G) return;
  $("ckVer").textContent = versionOf(G.o.version).name;
  $("ckRule").textContent = G.o.capture !== "must" ? "Jumps optional" : G.o.maj ? "Take the most pieces" : "Jumps compulsory";
  $("ckMove").textContent = "Move " + (disp.ply + 1);
}
/* the engine's log is written for a named player ("Mia plays 22x15 ..."): the lone person's name is "You", so the verb is fixed ("You play ...") */
var YOU = { starts: "start", plays: "play", wins: "win", has: "have", is: "are" };
function youFix(t) {
  t = String(t); if (t.indexOf("You ") !== 0) return t;
  return t.replace(/^You (\w+)/, function (m, v) { return "You " + (YOU[v] || v); }).replace(/ and is crowned/, " and are crowned").replace(/ and starts as /, " and start as ");
}
function renderLog() {
  var ol = $("ckLog"); if (!ol) return;
  ol.innerHTML = ui.log.slice(-3).map(function (t) { return "<li>" + esc(youFix(t)) + "</li>"; }).join("");
}
function pushLog(t) { if (!t) return; ui.log.push(t); if (ui.log.length > 6) ui.log.shift(); renderLog(); }
function renderSay() { var el = $("ckSay"); el.textContent = ui.say ? nm(ui.say.s) + ": " + ui.say.t : ""; }
function say(s, t) { ui.say = { s: s, t: t }; renderSay(); clearTimeout(ui.sayT); ui.sayT = setTimeout(function () { ui.say = null; renderSay(); }, Math.max(3200, dl(4200))); }
/* the input marks on the board: the pieces that can move, the lit piece with the squares it can reach, the path so far, the pieces it would take, the cursor */
function showInput() {
  if (!G || !board) return;
  var fr = $("ckFrame"), act = humanToAct(), mv = [], nx = [], pt = [], sel = [], jp = [], gh = -1, P = ui.S.path, Lg;
  board.clearGhost(); board.clearLift();
  if (setupShown() || G.over || ui.intro) { /* nothing */ }
  else if (ui.cpuPick) {
    var cp = ui.cpuPick.path; sel = [cp[0]]; pt = cp.slice(1); try { jp = PU.jumped(G.b, cp); } catch (e) { jp = []; }
    gh = cp[cp.length - 1]; if (gh === cp[0]) gh = -1;
  } else if (act) {
    Lg = L(); mv = E.movable(Lg);
    if (P.length) {
      sel = [P[0]]; pt = P.slice(1); nx = E.nextSquares(Lg, P).next; jp = PU.jumped(G.b, P);
      mv = mv.filter(function (q) { return q !== P[0]; });
      if (P.length > 1) gh = head();
    }
  }
  board.mark("is-mov", mv); board.mark("is-sel", sel); board.mark("is-nx", nx); board.mark("is-pt", pt); board.markPieces("is-jp", jp); board.markPieces("is-mvp", mv);   // the men that can move glow
  if (sel.length) { board.lift(sel[0], true); if (gh >= 0 && G.b[sel[0]]) board.setGhost(gh, G.b[sel[0]]); }
  var hv = (act && ui.hv >= 0 && targets().indexOf(ui.hv) >= 0) ? [ui.hv] : [];
  board.mark("is-hv", hv);
  board.mark("is-cur", act && ui.cur >= 0 ? [ui.cur] : []);
  fr.classList.toggle("is-must", !!(act && mustJump()));
}
function syncControls() {
  if (!G || !board) return;
  barTitle();
  var act = humanToAct();
  if (act) ensureTurn();
  if (act && onTV() && ui.cur < 0) ui.cur = startCursor();   /* the TV cursor starts on a piece that can move, every turn */
  renderGo(act); renderStatus(); renderTurn(); renderStand(); renderChips(); showInput();
  if (act && onTV()) {
    var a = document.activeElement, go = $("ckGo");
    if (!a || a === document.body || (a === go && go.getAttribute("aria-disabled") === "true")) focusTV($("ckFrame"));
  }
}

/* ================= input: tapping squares, the Move button, keys, the mouse ================= */
function whyNot(sq) {
  var p = G.b[sq], me = G.col[G.cur];
  if (!p) return ui.S.path.length ? (mustJump() ? (G.o.maj ? "You must take the most pieces (" + lc.max + "): only the lit squares lead to a capture of that many." : "A jump is compulsory: keep jumping on the lit squares.") : "That piece cannot go there.") : "Pick one of your own pieces first.";
  if (PU.colOf(p) !== me) return "That is " + nm(1 - G.cur) + "'s piece: pick one of your own.";
  if (mustJump()) { if (lesserPieces().indexOf(sq) >= 0) return "You must take the most pieces (" + lc.max + "): that piece can only take fewer."; return "You must capture: that piece has no jump."; }
  return "That piece is blocked: it has no move.";
}
function tapSq(sq, type) {
  if (!G || G.over || ui.intro || setupShown() || paused() || !anyHuman()) return;
  if (now() - ui.confirmAt < 300) return;   // a double tap right after the move just made
  ui.ptr = type === "touch" || type === "pen" ? "touch" : type === "key" ? "key" : "mouse";
  if (!isHuman(G.cur)) { bump(); hint("Wait for " + nm(G.cur) + "."); return; }
  if (busy) { hint("Wait: the last move is still being played."); return; }
  var Lg = L(), P = ui.S.path;
  if (type === "mouse" && P.length > 1 && PU.complete(Lg, ui.S) && sq === head() && ui.tapHead === sq && now() - ui.tapAt < 450) { humanGo(); return; }   // a double click on the last square plays
  var r = PU.tap(Lg, ui.S, sq);
  if (r.did === "none") { bump(); hint(whyNot(sq)); if (type === "key" || type === "mouse") ui.cur = sq; showInput(); return; }
  counters.taps++;
  ui.hint = null; ui.S = r.S; ui.tapAt = now(); ui.tapHead = head(); ui.cur = ui.S.path.length ? head() : sq; ui.lastCur[G.cur] = ui.S.path.length ? ui.S.path[0] : sq;
  Sound.sfx(r.did === "back" ? "tick" : r.did === "switch" ? "tick" : "tick");
  syncControls();
  if (cfg.tapOnce && ui.S.path.length > 1 && PU.complete(L(), ui.S)) humanGo();
}
function humanGo() {
  if (!humanToAct()) return false;
  var Lg = L(), S = ui.S;
  if (!PU.complete(Lg, S)) { bump(); hint(S.path.length ? "Pick the next square first." : "Pick a piece first."); return false; }
  var s = G.cur, path = (E.canonicalPath(G, S.path) || S.path).slice();   // International / Canadian: the listed route of the same move
  ui.confirmAt = now(); ui.humanActed = true; ui.hint = null; ui.lastCur[s] = path[path.length - 1];
  ui.S = PU.fresh(); ui.cur = -1; ui.hv = -1;
  play({ t: "move", s: s, path: path });
  return true;
}
function undoStep() {
  if (!humanToAct() || !ui.S.path.length) return false;
  ui.S = PU.undo(ui.S); ui.hint = null; ui.cur = ui.S.path.length ? head() : (ui.cur >= 0 ? ui.cur : -1); Sound.sfx("tick"); syncControls(); return true;
}
function cancelPath() {
  if (!humanToAct() || !ui.S.path.length) return false;
  ui.S = PU.fresh(); ui.hint = null; Sound.sfx("tick"); syncControls(); return true;
}
$("ckGo").addEventListener("click", function () {
  if ($("ckGo").getAttribute("aria-disabled") === "true") { if (humanToAct()) { bump(); hint(ui.S.path.length ? "Pick the next square first." : "Pick a piece first."); } return; }
  humanGo();
});
$("ckUndo").addEventListener("click", function () { ui.ptr = ui.ptr === "key" ? "key" : "touch"; if ($("ckUndo").getAttribute("aria-disabled") !== "true") undoStep(); });
$("ckCancel").addEventListener("click", function () { ui.ptr = ui.ptr === "key" ? "key" : "touch"; if ($("ckCancel").getAttribute("aria-disabled") !== "true") cancelPath(); });
function fpOpen() { var B = BG(); return !!(B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()); }
function modalOpen() {
  var B = BG(); if (fpOpen()) return true;
  if (B && B.win && B.win.isOpen && B.win.isOpen()) return true;
  if (B && B.sheet && B.sheet.top && B.sheet.top()) return true;
  if (window.Sound && Sound.panelOpen && Sound.panelOpen()) return true;
  return false;
}
function isOk(e) { var k = e.key; return k === "Enter" || k === "Select" || e.keyCode === 13 || e.keyCode === 23 || e.keyCode === 66; }
function dirOf(e) {
  var k = e.key, c = e.keyCode;
  if (k === "ArrowLeft" || k === "Left" || c === 37 || c === 21) return "left";
  if (k === "ArrowRight" || k === "Right" || c === 39 || c === 22) return "right";
  if (k === "ArrowUp" || k === "Up" || c === 38 || c === 19) return "up";
  if (k === "ArrowDown" || k === "Down" || c === 40 || c === 20) return "down";
  return null;
}
window.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") ui.ptr = "touch"; else if (e.pointerType === "mouse" || e.pointerType === "pen") ui.ptr = "mouse"; }, true);
/* OK on the board: on the end of a finished path it plays the move; anywhere else it is a tap on the cursor's square */
function okAction() {
  if (!humanToAct()) return;
  if (ui.S.path.length > 1 && complete() && (ui.cur < 0 || ui.cur === head())) { ui.ptr = "key"; humanGo(); return; }
  if (ui.cur < 0) ui.cur = startCursor();
  if (ui.cur >= 0) tapSq(ui.cur, "key");
}
/* the keyboard and the remote. The board frame is one D-pad stop: while it (or nothing) has the focus the arrows move the cursor to the next selectable square that way;
   when there is none that way the key is left alone, so the page's own D-pad navigation can leave the board for the buttons or the top bar. A focused control keeps its own OK. */
window.addEventListener("keydown", function (e) {
  if (!G || setupShown() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  var a = document.activeElement, fr = $("ckFrame"), free = !a || a === document.body || a === fr, dir = dirOf(e);
  if (dir && free) {
    if (!humanToAct()) return;
    ui.ptr = "key";
    if (ui.cur < 0 || targets().indexOf(ui.cur) < 0) { ui.cur = startCursor(); if (a !== fr) focusIn(fr); showInput(); e.preventDefault(); e.stopPropagation(); renderStatus(); return; }
    var n = cursorMove(ui.cur, dir);
    if (n >= 0) { ui.cur = n; Sound.sfx("tick"); if (a !== fr) focusIn(fr); showInput(); e.preventDefault(); e.stopPropagation(); }
    return;
  }
  if ((isOk(e) || e.key === " ") && !e.repeat && free) {
    if (!anyHuman()) return;
    e.preventDefault(); e.stopPropagation(); ui.ptr = "key"; okAction();
  }
}, true);
board = PB.create($("ckFrame"), {
  sp: function (ms) { return sp(ms); }, calm: calm, sfx: function (n) { try { Sound.sfx(n); } catch (e) { } }
});
board.onSquare(function (sq, type) { tapSq(sq, type); });
board.onTargets(function () {   // a finger on a small square (under 40 px) picks the nearest of these within 44 px: where the piece can go first, then another piece to pick up
  if (!(G && !G.over && !setupShown() && humanToAct())) return [];
  var Lg = L(), P = ui.S.path, mv = E.movable(Lg);
  return P.length ? { a: E.nextSquares(Lg, P).next.concat([head()]), b: mv } : { a: mv, b: [] };
});
board.onHover(function (sq) {
  if (ui.ptr === "touch" || !G || !humanToAct()) { if (ui.hv >= 0) { ui.hv = -1; showInput(); } return; }
  var h = sq >= 0 && targets().indexOf(sq) >= 0 ? sq : -1;
  if (h !== ui.hv) { ui.ptr = "mouse"; ui.hv = h; showInput(); }
});
$("ckFrame").addEventListener("focus", function () { $("ckFrame").classList.add("has-cur"); showInput(); });
$("ckFrame").addEventListener("blur", function () { $("ckFrame").classList.remove("has-cur"); });

/* ================= the turn: pace the computers ================= */
function later(my, fn, ms) {
  clearTimeout(timer);
  timer = setTimeout(function tick() {
    if (my !== gen || !G || G.over) return;
    if (paused()) { barTitle(); timer = setTimeout(tick, 250); return; }
    if (busy) { timer = setTimeout(tick, 60); return; }
    fn();
  }, Math.max(0, ms));
}
function thinkOf(s) { var k = 1; try { if (BR && BR.think) k = BR.think(G, s); } catch (e) { } return k || 1; }
function pickCpu(s) {
  var m = null, Lg = E.legal(G, s);
  try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
  if (m && Lg.some(function (x) { return PU.samePath(x.path, m.path); })) return { t: "move", s: s, path: m.path.slice() };
  var d = E.defaultMove(G, s, { plain: true }) || Lg[0];
  return d ? { t: "move", s: s, path: d.path.slice() } : null;
}
function drive() {
  clearTimeout(timer);
  if (!G || busy || ui.intro) { if (G) syncControls(); return; }
  if (G.over) { syncControls(); finishGame(); return; }
  var my = gen;
  if (paused()) { timer = setTimeout(function () { if (my === gen) drive(); }, 300); return; }
  var s = G.cur;
  if (isHuman(s)) { syncControls(); return; }   // the person plays (the status line says so)
  syncControls();
  if (ui.cpuRun) return;
  ui.cpuRun = true; cpuTurn(my, s);
}
async function whilePaused(my) { while (paused() && my === gen) await sleep(200); }
async function cpuTurn(my, s) {
  try {
    ui.thinking = s; ui.cpuPick = null; syncControls();
    var f = speedFactor(), tf = thinkOf(s), quick = ui.humanActed ? 0.8 : 1; ui.humanActed = false;
    await sleep(Math.round(260 * f)); if (my !== gen) return;
    var t0 = now(), m = pickCpu(s), dt = now() - t0;   // the search runs after the indicator has painted
    stats.lastThink = Math.round(dt); stats.maxThink = Math.max(stats.maxThink || 0, Math.round(dt));
    await sleep(Math.max(0, Math.round(820 * tf * f * quick) - dt - Math.round(260 * f))); if (my !== gen) return;
    await whilePaused(my); if (my !== gen) return;
    if (!m) { ui.cpuRun = false; ui.thinking = -1; return; }
    ui.thinking = -1;
    ui.cpuPick = { s: s, path: m.path.slice() }; syncControls(); await sleep(Math.round(480 * f)); if (my !== gen) return; await whilePaused(my); if (my !== gen) return;
    ui.cpuPick = null; ui.cpuRun = false;
    play(m);
  } catch (err) { ui.cpuRun = false; ui.thinking = -1; ui.cpuPick = null; try { console.error(err); } catch (x) { } }
}
/* the calibration: scale the Brain's node budgets once so Expert never freezes a slow TV (one short benchmark, as the Party game does) */
function calibrate() {
  if (ui.scaled) return; ui.scaled = true;
  try {
    if (!BR || !BR.search || !BR.setScale) return;
    var G0 = E.newGame({}, [{ name: "a", human: true }, { name: "b", human: true }], 1);
    BR.search(G0, { depth: 6, nodes: 3000 });
    var t0 = now(); BR.search(G0, { depth: 63, nodes: 40000 }); var ms = now() - t0, ratio = 50 / Math.max(1, ms);
    stats.benchMs = Math.round(ms * 10) / 10;
    BR.setScale(ratio >= 0.75 ? 1 : clamp(ratio, 0.15, 1));
  } catch (e) { }
}

/* ================= playing a move and showing it ================= */
/* the lines for a move: "Ann plays 22x15x8, taking 2" and, when a man is crowned, "Ann crowns a king on a1" */
function moveLine(info, s) { var y = you(s); return nm(s) + (y ? " play " : " plays ") + info.text + (info.caps.length ? ", taking " + info.caps.length : "") + "."; }
function crownLine(s, sq) { var y = you(s); return nm(s) + (y ? " crown" : " crowns") + " a king on " + E.sqName(G.W, sq) + "."; }
async function hold(my) { while (paused() && my === gen) await sleep(150); }
async function play(m) {
  if (!G || busy || G.over) return false;
  var my = gen;
  busy = true; clearTimeout(timer); ui.cpuPick = null; ui.thinking = -1; ui.hint = null; ui.via = []; lc = { k: "" };
  board.mark("is-sel", []); board.mark("is-nx", []); board.mark("is-pt", []); board.mark("is-mov", []); board.mark("is-hv", []); board.mark("is-cur", []); board.markPieces("is-jp", []); board.markPieces("is-mvp", []); board.clearGhost();
  if (!sameBoard(disp.b, G.b)) { disp.b = G.b.slice(); board.paintAll(disp.b); }
  renderGo(false);   /* the Move / Undo / Cancel buttons rest while the move is played */
  var info = null; try { info = E.moveInfo(G, m); } catch (e) { info = null; }
  var r = E.apply(G, m);
  if (!r.ok) {
    busy = false;
    if (!isHuman(m.s)) { var d = E.defaultMove(G, m.s, { plain: true }); if (d && JSON.stringify({ t: "move", s: m.s, path: d.path }) !== JSON.stringify(m)) return play({ t: "move", s: m.s, path: d.path.slice() }); }
    else { bump(); hint(r.msg || "That move is not allowed."); }
    drive(); return false;
  }
  counters.plays++;
  var steps = PU.stepsFor(disp.b, r.ev), line = info ? moveLine(info, m.s) : "", sp0 = null; try { sp0 = BR && BR.react ? BR.react(G, r.ev) : null; } catch (x) { sp0 = null; }
  save();
  ui.evText = line;
  try { for (var i = 0; i < steps.length; i++) { if (my !== gen) return true; await hold(my); if (my !== gen) return true; counters.steps++; await doStep(my, steps[i], steps[i + 1], line); } }
  catch (err) { try { console.error(err); } catch (x) { } }
  if (my !== gen) return true;
  var mis = !sameBoard(board.domBoard(), G.b) || !sameBoard(disp.b, G.b); if (mis) mismatch++;
  pushLog(line);
  busy = false;
  if (sp0 && sp0.text) say(sp0.s, sp0.text);
  sync();
  drive();
  return true;
}
var hopMs = 260;
async function doStep(my, st, nx, line) {
  var s = st.s, who = s != null && G.players[s] ? nm(s) : "";
  switch (st.k) {
    case "lift": {
      ui.evText = line; ui.via = []; renderStatus();
      board.mark("is-to", []); board.mark("is-via", []); board.mark("is-from", [st.sq]); board.mark("is-cap", []); setLm(st.s);
      hopMs = clamp(Math.round(sp(300, 0) * (st.legs > 3 ? Math.sqrt(3 / st.legs) : 1)), Math.round(60 * turbo()), 520);
      board.lift(st.sq, true); Sound.sfx("tick");
      await sleep(calm() ? 0 : sp(160, 20));
      return;
    }
    case "hop": {
      var d = board.dist(st.from, st.to), ms = Math.round(hopMs * (1 + Math.min(4, Math.max(0, d - 1)) * .22));
      await board.slide(st.from, st.to, ms);
      PU.applyStep(disp.b, st); board.paintAll(disp.b); Sound.sfx("place");
      if (st.last) board.mark("is-to", [st.to]); else { ui.via.push(st.to); board.mark("is-via", ui.via); }
      if (calm()) await sleep(20);
      return;
    }
    case "capture": {
      board.mark("is-cap", [st.sq]); Sound.sfx("discard"); renderStand();
      await board.vanish(st.sq, sp(320, 30));
      PU.applyStep(disp.b, st); board.paintAll(disp.b); board.mark("is-cap", []); renderStand();
      return;
    }
    case "king": {
      var code = disp.b[st.sq] + 2; if (code > 4) code = disp.b[st.sq];
      Sound.sfx("coin");
      var line2 = crownLine(s, st.sq); ui.evText = line2; renderStatus(); pushLog(line2);
      banner(line2.replace(/\.$/, ""), "", sp(1500), "win");
      await board.crownFx(st.sq, code);
      PU.applyStep(disp.b, st); board.paintAll(disp.b); renderStand();
      await sleep(dl(380));
      return;
    }
    case "win": {
      ui.revealGen = gen; board.clearLift(); Sound.sfx(isHuman(s) || !anyHuman() ? "win" : "lose"); syncControls();
      banner(who + (you(s) ? " win!" : " wins!"), PU.whyShort(G.why, famOf()) ? cap(PU.whyShort(G.why, famOf())) : "", sp(2400), "win");
      await sleep(dl(900));
      return;
    }
    case "draw": {
      ui.revealGen = gen; board.clearLift(); Sound.sfx("bell"); syncControls();
      banner("A draw", PU.whyShort(st.why, famOf()) ? cap(PU.whyShort(st.why, famOf())) : "", sp(2400), "calm");
      await sleep(dl(900));
      return;
    }
    default: return;
  }
}
async function banner(title, sub, ms, kind) {
  var b = $("ckBanner"), tok = ++bannerTok;
  if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
  $("ckBannerT").textContent = title; $("ckBannerS").textContent = sub || "";
  b.className = "ck-banner is-on" + (kind ? " is-" + kind : "");
  if (!reduced() && !calm() && b.animate) {
    try {
      var a = b.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "scale(1.04)", offset: .16 }, { opacity: 1, transform: "scale(1)", offset: .26 }, { opacity: 1, transform: "scale(1)", offset: .84 }, { opacity: 0, transform: "scale(.96)" }], { duration: ms, easing: "ease-out" });
      b._a = a; await a.finished;
    } catch (e) { if (tok !== bannerTok) return; await sleep(ms); }
  } else await sleep(ms);
  if (tok === bannerTok) { b.classList.remove("is-on"); b._a = null; }
}
function clearBanner() { bannerTok++; var b = $("ckBanner"); if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; } b.classList.remove("is-on"); }

/* ================= the start: who goes first, then the moves ================= */
document.addEventListener("bgui:firstplayer", function (e) { if (e.detail && e.detail.open === false) ui.fpClosedAt = Date.now(); });
document.addEventListener("click", function (e) {   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if (!ui.fpClosedAt || Date.now() - ui.fpClosedAt > 450) return;
  var t = e.target && e.target.closest ? e.target.closest("#menuBtn, #homeBtn, #ckGo, #ckUndo, #ckCancel, .ck-sq") : null;
  if (t) { e.preventDefault(); e.stopPropagation(); }
}, true);
async function coinShow(f) {
  var B = BG();
  var rounds = f.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
  return B.firstPlayer({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn",
    players: G.players.map(function (p, s) { return { name: p.name, seat: tokSeat(s), token: initials(p.name) }; }), rounds: rounds, winner: f.winner,
    face: function (v) { return '<span class="ck-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
    result: function (w) { return { title: nm(w) + vb(w, " go first", " goes first"), sub: f.why }; } });
}
/* the card draw (the default): every player draws a card face down, they turn over, the highest card starts, a tie draws again. The rounds come from the engine (seeded, saved with the game);
   E.cardShow builds the shared BGUI show (the same function the Party TV calls), this page adds the players' tokens. */
async function cardShow(f) {
  var o = E.cardShow(f, [nm(0), nm(1)]);
  o.players = G.players.map(function (p, s) { return { name: p.name, seat: tokSeat(s), token: initials(p.name) }; });
  return BG().firstPlayer(o);
}
async function intro(my) {
  ui.intro = true; await sleep(30);
  if (my !== gen || !G) return;
  layoutPage(); sync(); renderTurn();
  if (G.players.some(function (p) { return !p.human && (p.skill === "hard" || p.skill === "expert"); })) calibrate();
  var B = BG(), f = E.firstPlayer(G);
  if ((f.mode === "coin" || f.mode === "card") && B && B.firstPlayer && luxe()) {
    try { await (f.mode === "card" ? cardShow(f) : coinShow(f)); } catch (e) { }
    if (my !== gen || !G) return;
    ui.intro = false; sync(); drive(); return;
  }
  ui.intro = false;
  /* no show (the plain theme, no ui.js): the banner names the cards, "Mia drew a King, Max drew a 7" */
  var cl = E.colorNames(G.o.version)[f.colour] + " moves first.";
  banner(nm(f.winner) + vb(f.winner, " go first", " goes first"), f.rule === "draw" ? E.drawNote(f, [nm(0), nm(1)]) + " " + cl : cl, dl(2200), "");
  sync(); drive();
}

/* ================= the end: Victory with places ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    var draw=G.winner<0;
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return draw||r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":"")+(G.players.some(function(p){ return !p.human&&p.skill==="expert"; })?" \u00b7 Expert computer":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:(draw?"Draw":r.win?"Won":"Lost")+" \u00b7 "+r.pieces+" left \u00b7 took "+r.caps}; })});
  }catch(e){}
}
function finishGame() {
  if (ui.finished === gen) return; ui.finished = gen; recordGame();
  try { if (BR && BR.finish) BR.finish(G); } catch (e) { }
  Saves.del(GAME, "auto"); clockOff(); ui.cpuRun = false; ui.thinking = -1; ui.cpuPick = null;
  var hw = G.winner >= 0 && isHuman(G.winner);
  if (!ui.revealGen || ui.revealGen !== gen) Sound.sfx(G.winner < 0 ? "bell" : (hw || !anyHuman()) ? "win" : "lose");
  syncControls();
  var my = gen;
  setTimeout(function () { if (my !== gen) return; if (setupShown()) { menuResult(); return; } openWin(); }, dl(1200));
}
function whyText() { var why = PU.whyLong(G.why, famOf()); return (why ? why + " " : "") + resultLine(); }
function openWin() {
  var B = BG(); if (!B || !B.win || !G || !G.over || !luxe()) return;
  ui.winShown = gen; ui.result = false; clockOff();
  var w = G.winner, ms = playMs(), min = Math.round(ms / 60000), single = G.players.filter(function (p) { return p.human; }).length === 1;
  $("winEyebrow").textContent = "Game over · " + (min < 1 ? "under a minute" : min === 1 ? "1 minute" : min + " minutes");
  $("winTitle").textContent = w < 0 ? "A draw" : (isHuman(w) && single) ? "Victory" : nm(w) + vb(w, " win", " wins");
  $("winSub").textContent = whyText();
  var rows = E.standings(G);
  $("winList").innerHTML = rows.map(function (r) {
    var mark = G.winner < 0 ? "=" : String(r.place);
    return '<li class="' + (r.win ? "is-lead" : "") + '"><span class="ck-fr">' + mark + '</span><span class="bg-token" data-seat="' + tokSeat(r.s) + '" aria-hidden="true">' + esc(initials(r.name)) + '</span><span class="ck-fn">' + esc(r.name) + '</span><span class="ck-fc">' +
      (G.winner < 0 ? "drawn · " : "") + esc(E.colorNames(G.o.version)[r.colour]) + " · " + r.pieces + " left</span></li>";
  }).join("");
  var caps = G.players[0].st.caps + G.players[1].st.caps, kg = G.players[0].st.kings + G.players[1].st.kings, lg = Math.max(G.players[0].st.longest, G.players[1].st.longest);
  $("winStats").innerHTML = '<li class="bg-stat"><b>' + G.ply + "</b><span>moves</span></li>" + '<li class="bg-stat"><b>' + fmtTime(ms) + "</b><span>time</span></li>" +
    '<li class="bg-stat"><b>' + caps + "</b><span>" + (caps === 1 ? "piece taken" : "pieces taken") + "</span></li>" + '<li class="bg-stat"><b>' + kg + "</b><span>" + (kg === 1 ? "king made" : "kings made") + "</span></li>" +
    '<li class="bg-stat"><b>' + lg + "</b><span>longest jump</span></li>";
  B.win.open($("winBox"), { focus: "#winAgain" });
  if (B.celebrate && (w < 0 || isHuman(w) || !anyHuman())) B.celebrate();
  barTitle();
}
function closeWin() { var B = BG(); if (B && B.win && B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click", function () {   // Play again: the same setup, the House starter rules look at the last game
  closeWin(); Sound.skip();
  var prev = G ? { first: G.first, winner: G.winner } : null;
  startGame(prev); showSetup(false); armBack(); intro(gen);
});
$("winMenu").addEventListener("click", function () { closeWin(); $("menuBtn").click(); });
document.addEventListener("keydown", function (e) {
  var B = BG(); if (!B || !B.win || !B.win.isOpen()) return;
  if (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack" || e.keyCode === 27 || e.keyCode === 4) { e.preventDefault(); closeWin(); }
});

/* ================= Back, the clock, the page ================= */
function backStep() {
  if (!setupShown()) {
    if (humanToAct() && ui.S.path.length) { undoStep(); return "undo"; }
    $("menuBtn").click(); return "menu";
  }
  if (G && $("resumeBtn").style.display !== "none") { $("resumeBtn").click(); return "resume"; }
  return false;
}
var tk = 0;
setInterval(function () { if (!G || G.over || setupShown()) return; tk++; if (tk % 5 === 0) save(); }, 1000);
document.addEventListener("visibilitychange", function () { if (document.hidden) { clockOff(); save(); } else { clockOn(); if (G && !setupShown()) relayout(); } });

document.addEventListener("DOMContentLoaded", function () {
  register();
  mountNames(); drawSeats();
  var B = BG();
  if (B && B.stage) B.stage(GAME, {}); else if (window.Skins && Skins.apply) { try { Skins.apply(GAME); } catch (e) { } }
  if (window.BGPhoto) try { BGPhoto.page(GAME); } catch (e) { }   /* the photograph look: the table behind the page */
  if (B && B.back) B.back.on(backStep);
  else window.__tvBack = function () {
    if (window.Sound && Sound.panelOpen && Sound.panelOpen()) { Sound.closePanel(); return "panel"; }
    var r = backStep(); if (r) return r;
    location.href = $("homeBtn").getAttribute("href"); return "hub";
  };
  if (!B || !B.effects) return;
  document.documentElement.classList.add("ck-luxe");
  if (B.icon) document.querySelectorAll("[data-icon]").forEach(function (el) { if (!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin", B.icon(el.getAttribute("data-icon"))); });
  var hub = hubHref(); ["homeBtn", "backHub", "winHome"].forEach(function (id) { var a = $(id); if (a) a.setAttribute("href", hub); });
  saveBar.refresh(); drawSeats();
  if (ui.cont && !G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv", function () { drawSeats(); syncStart(); if (G && !setupShown()) { sync(); } });
});

ui.ptr = onTV() ? "key" : coarse() ? "touch" : "mouse";
loadCfg(); setSpeedSeg();
Sound.mountButton(); Sound.music("rummy500");
drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () { }); }

/* ================= test hooks (tests only) ================= */
window.__checkers = {
  get G() { return G; }, cfg: cfg, ui: ui, play: play, drive: drive, startGame: startGame, tap: tapSq, go: humanGo, undo: undoStep, cancel: cancelPath, legal: function () { return L(); },
  sync: function () { if (!busy && G) sync(); }, get stats() { return stats; }, counters: counters, mismatches: function () { return mismatch; }, board: function () { return board; },
  state: function () {
    return { busy: busy, intro: ui.intro, gen: gen, path: ui.S.path.slice(), cur: ui.cur, ptr: ui.ptr, thinking: ui.thinking, cpuRun: ui.cpuRun, dom: board.domBoard(), bs: board.bs, sq: board.sq, rot: board.rot, nums: board.nums,
      disp: { b: disp.b.slice(), cur: disp.cur, ply: disp.ply }, over: !!(G && G.over), winShown: ui.winShown, finished: ui.finished, setup: setupShown(), say: ui.say, status: $("ckStat").textContent,
      go: $("ckGoL").textContent, goSub: $("ckGoS").textContent, goOn: $("ckGo").getAttribute("aria-disabled") !== "true", turnText: $("ckTurnT").textContent, mismatch: mismatch, must: !!(G && !G.over && mustJump()) };
  },
  /* set the position (the engine's own _setBoard keeps its invariants) and let the turn start from it: {b:[...], cur, first} */
  rig: function (r) {
    if (!G || busy || G.over) return false;
    try { E._setBoard(G, r.b, { cur: r.cur }); } catch (e) { ui.rigError = String(e); return false; }
    if (r.first != null) G.first = r.first;
    gen++; clearTimeout(timer); resetTransient(); ui.intro = false; clearBanner();
    sync(); save(); drive(); return true;
  },
  skipShow: function () { var B = BG(); if (B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()) { B.firstPlayer.skip(); B.firstPlayer.skip(); } clearBanner(); }
};
})();
