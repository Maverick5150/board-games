/* MANCALA: the page controller: setup, the board, the pace of every move, the computers' beat, Menu, saves, TV and the Victory screen.
   The rules live in engine.js (pure: no DOM, no clock), the computers' play in brain.js and the drawing in board.js; this file drives them.
   MOVE INPUT (one rule, written down): a move sows a whole house, and one wrong house can lose the game, so on a phone a tap on a house only PICKS
   it (it lights up, its last seed's landing cell is marked and one line says what it will do: "the last seed lands in your store: you go again",
   "captures 6 seeds"); a second tap on the SAME house, or the big Sow button, sows. The setup switch "Tap once to sow" (off) makes one tap sow. The two
   arrow buttons step between the houses that can be played. Empty houses and the other side's houses cannot be picked. A mouse (hover = pick, with
   the same preview) sows with a click. The keyboard / TV remote: Left / Right (or the digit of the house) pick a house and show the preview, OK sows
   the picked house; with nothing picked yet the first OK picks the nearest house and the second sows. The pie rule's Swap is its OWN button, shown
   only when the engine offers it, and it needs two taps (the first arms it for 4 seconds).
   - play(move): apply to the engine, save, replay the engine's events seed by seed on the display board (disp.b follows the ANIMATION), redraw the
     whole board from G (sync()), then drive(). A reload or Continue draws the same board. A tap on one of the person's houses during an animation
     is picked and, with the second tap, queued (intent) and played the moment the board is free.
   - The computers: a visible thinking beat (the search runs after a short delay so the indicator paints first), then the chosen house lights up,
     then it is sown. Easy / Medium answer at once, Hard / Expert take 15 - 400 ms, so the beat waits out what is left of its time. */
(function () {
"use strict";
var MC = window.Mancala, E = MC.Engine, BR = MC.Brain, MP = window.MancalaPage, PU = MP.Pure, PB = MP.Board;
var $ = function (id) { return document.getElementById(id); };
var GAME = "mancala", CFGKEY = "mancala_cfg";
function turbo() { var t = +window.__mkTurbo; return t > 0 ? t : 1; }            // tests only: scales every animation and pause
function speedFactor() { return (({ slow: 1.75, fast: 0.5 })[window.bgGameSpeed] || 1) * turbo(); }
function sp(ms, floor) { return Math.max(Math.round((floor == null ? 120 : floor) * turbo()), Math.round(ms * speedFactor())); }   // an animation
function dl(ms) { return Math.round(ms * speedFactor()); }                       // a pause between moves
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function normSpeed(v) { return v === "slow" || v === "fast" ? v : "medium"; }
function normSkill(v) { return v === "easy" || v === "hard" || v === "expert" ? v : "medium"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function BG() { return window.BGUI || null; }
function luxe() { var B = BG(); return !!(B && B.sheet && B.effects && document.documentElement.classList.contains("mk-luxe")); }
function onTV() { return document.documentElement.hasAttribute("data-tv"); }
function icon(n) { var B = BG(); return B && B.icon ? B.icon(n) : ""; }
function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
function calm() { return reduced() || document.documentElement.getAttribute("data-effects") === "reduced" || document.hidden; }
function coarse() { try { return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function initials(name) { var m = /^(You|Player|CPU|Computer)\s*(\d*)$/.exec(String(name)); return m ? (m[1] === "You" ? "Y" : m[1].charAt(0) + m[2]) : String(name).charAt(0).toUpperCase(); }
function tokSeat(s) { return s === 1 ? 4 : 2; }                 // theme seat colours: 2 = blue (seat 0), 4 = yellow (seat 1)
function colorName(s) { return s ? "Yellow" : "Blue"; }
function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }

/* ================= registration: the new-game hooks ================= */
var GLYPHS = {
  mancalarow: '<rect x="2" y="7" width="3.6" height="10" rx="1.8"/><rect x="18.4" y="7" width="3.6" height="10" rx="1.8"/><circle cx="8.6" cy="9.5" r="1.3"/><circle cx="12" cy="9.5" r="1.3"/><circle cx="15.4" cy="9.5" r="1.3"/><circle cx="8.6" cy="14.5" r="1.3"/><circle cx="12" cy="14.5" r="1.3"/><circle cx="15.4" cy="14.5" r="1.3"/>',
  mkseed: '<circle cx="12" cy="12" r="7.6"/><path d="M8.6 9.6a4.6 4.6 0 0 1 3.2-2.2"/>',
  mkcup: '<circle cx="12" cy="12" r="8.5"/><circle cx="9.3" cy="10.3" r="1.5"/><circle cx="14.7" cy="10.3" r="1.5"/><circle cx="12" cy="14.8" r="1.5"/>'
};
var registered = false;
function register() {
  var B = BG(); if (!B || registered) return; registered = true;
  if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(GAME, "mancalarow"); }
  if (B.stage && B.stage.register) B.stage.register(GAME, { motifs: ["mancalarow", "mkseed", "mkcup", "mkseed"] });
}
/* the music: a warm, rolling dorian and minor style (marimba-like sines and triangles) with its own 10 original song titles (Sound.addStyle, sound.js) */
if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle(GAME))) {
  Sound.addStyle(GAME, { scales: ["dorian", "minor", "major", "dorian"], bpm: [84, 108], swing: 0.24, sev: false, leadVol: 0.09, waves: ["sine", "triangle", "sine"], bassKind: "bounce",
    progs: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 2, 3, 4], [0, 3, 5, 4], [0, 6, 4, 3], [0, 4, 3, 5], [0, 5, 2, 4]],
    bridge: [[3, 4, 0, 0], [5, 3, 4, 4], [2, 5, 3, 4], [3, 4, 5, 5]],
    rhythms: [[1, 0, 1, 0, 1, 1, 0, 1], [1, 1, 0, 1, 0, 1, 0, 0], [1, 0, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 0, 0, 1, 0]],
    chordSteps: [0, 2, 4],
    drums: [{ kick: [1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], sv: 0.05, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.022 }, { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.05, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.025 }, { kick: [1, 0, 1, 0, 0, 0, 1, 0], snare: [0, 0, 0, 1, 0, 0, 0, 1], sv: 0.05, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.018 }],
    titles: ["Seeds in the Sand", "Round the Board", "One Store Ahead", "Empty House, Full Hand", "Counter-Clockwise", "The Long Lap", "Twos and Threes", "Granary at Night", "Sowing Season", "Last Seed Home"] },
    { wave: "sine", reg: 0 });
}

/* ================= state ================= */
function defaults() { return { version: "kalah", over: {}, seats: ["p", "c"], speed: "medium", skill: "medium", youngest: 0, tapOnce: false }; }
var cfg = defaults();
var G = null, gen = 0, timer = null, busy = false, intent = [];
var ui = { intro: false, finished: -1, winShown: -1, result: false, cont: false, rulesOpen: false, sel: -1, selAt: 0, pre: false, mouseSel: false, hint: null, evText: "", say: null, sayT: 0, thinking: -1, cpuPick: null, cpuRun: false,
  confirmAt: 0, fpClosedAt: 0, humanActed: false, turnKey: "", log: [], ptr: "mouse", scaled: false, skipIntro: false, swapArmed: false, swapT: 0, revealGen: -1, lastP: [-1, -1] };
var disp = { b: [], cur: 0, ply: 0 };
var board = null, stats = { ms: 0 }, clock0 = 0, bannerTok = 0, mismatch = 0, counters = { steps: 0, plays: 0 };

function loadCfg() { try { var s = JSON.parse(localStorage.getItem(CFGKEY) || "null"); if (s && typeof s === "object") applyCfg(s); } catch (e) { } }
function saveCfg() { try { localStorage.setItem(CFGKEY, JSON.stringify(cfg)); } catch (e) { } }
function applyCfg(s) {
  var d = defaults();
  cfg.version = versionOf(s.version).id; cfg.over = (s.over && typeof s.over === "object") ? JSON.parse(JSON.stringify(s.over)) : {};
  cfg.seats = (Array.isArray(s.seats) && s.seats.length === 2) ? s.seats.map(function (w) { return w === "c" ? "c" : "p"; }) : d.seats;
  cfg.speed = normSpeed(s.speed); cfg.skill = normSkill(s.skill); cfg.youngest = s.youngest === 1 ? 1 : 0; cfg.tapOnce = !!s.tapOnce;
}
function versionOf(id) { return E.VERSIONS.filter(function (v) { return v.id === id; })[0] || E.VERSIONS[0]; }
function humansCfg() { var a = []; cfg.seats.forEach(function (w, i) { if (w === "p") a.push(i); }); return a; }
function rawOpts() {
  var x = {}, k; for (k in cfg.over) x[k] = cfg.over[k];
  var o = E.versionOpts(cfg.version, x), h = humansCfg();
  if (o.first === "youngest") o.youngest = h.length === 1 ? h[0] : h.length === 2 ? cfg.youngest : -1;
  return o;
}
function curOpts() { return E.normalize(rawOpts(), 2); }
function isHuman(s) { return !!(G && G.players[s] && G.players[s].human); }
function anyHuman() { return !!(G && G.players.some(function (p) { return p.human; })); }
function hotSeat() { return !!(G && G.players[0].human && G.players[1].human); }
function liveGame() { return !!(G && !G.over); }
function setupShown() { return $("setup").style.display !== "none"; }
function paused() { return liveGame() && setupShown(); }
function nm(s) { return (G && G.players[s] && G.players[s].name) || colorName(s); }
function you(s) { return nm(s) === "You"; }
function vb(s, plain, third) { return you(s) ? plain : third; }
function oware() { return !!(G && G.o.version === "oware"); }
function revealed() { return !!(G && G.over && (!busy || ui.revealGen === gen)); }     // the result may show once the last seed has landed
function again() { return !!(G && !G.over && G.last && G.last.kind === "sow" && G.last.extra && G.last.s === G.cur); }
function viewSeat() { return G && G.players[0] && !G.players[0].human && G.players[1].human ? 1 : 0; }   // one person against a computer sits at the bottom
function colOf(seat, p) { return seat === board.v ? p : G.P - 1 - p; }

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
    label: function (i, n) { return n > 1 ? colorName(humansCfg()[i]) + "'s name" : "Your name"; },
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
function startNote(v) {   // the line under "This game": the seats, and who starts
  var f = curOpts().first, base = v.id === "kalah" ? "Seats: Blue sows along the bottom row, from left to right" : "The first player to capture 25 seeds wins";
  if (f === "draw") return base + ". Each player draws a card and the highest card starts.";
  return v.id === "kalah" && f === "seat0" ? "Seats: Blue sows first, along the bottom row, from left to right." : base + ".";
}
function drawVersions() {
  var vs = $("versions");
  if (!vs.querySelector(".bg-version")) {
    vs.innerHTML = E.VERSIONS.map(function (v) { return '<button type="button" class="bg-version" role="radio" data-value="' + v.id + '" data-v="' + v.id + '" aria-checked="false"><span class="bg-version__title">' + esc(v.name) + '</span><span class="bg-version__meta">' + esc(tagText(v.tag)) + "</span></button>"; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function (d) { d.addEventListener("click", function () { if (cfg.version !== d.dataset.v) { cfg.version = d.dataset.v; cfg.over = {}; } saveCfg(); drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function (d) { var on = cfg.version === d.dataset.v; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
  var v = versionOf(cfg.version);
  $("versionDesc").innerHTML = "<b>" + esc(v.name) + ".</b> " + esc(v.desc);
  $("versionHow").innerHTML = "<b>This game:</b> " + esc(E.describe(curOpts())) + ". " + esc(startNote(v));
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
function drawSeats() {
  var hn = humanNames(), h = humansCfg(), i;
  for (i = 0; i < 2; i++) {
    var pb = $("who" + i).querySelector('button[data-w="p"]'); if (pb) pb.textContent = humLabel(i);
    segSet($("who" + i), "data-w", cfg.seats[i]);
    $("seatSub" + i).textContent = cfg.seats[i] === "p" ? hn[h.indexOf(i)] || "Person" : "Computer · " + SKILLS[cfg.skill];
  }
  if (nameUI) { nameUI.count(Math.max(1, h.length)); nameUI.refresh(); }
  $("nameCard").closest("section").hidden = !h.length;
  var tv = onTV(), note = "";
  if (h.length === 2) note = "Two people take turns on this " + (tv ? "TV (pass the remote)" : "phone (pass it after each move)") + ".";
  else if (!h.length) note = "Two computers play each other: sit back and watch.";
  else if (h[0] === 1) note = "You play Yellow, so the board is turned: your houses are along the bottom.";
  $("seatNote").textContent = note;
  var yr = $("youngRow"), raw = E.versionOpts(cfg.version, cfg.over);
  yr.hidden = !(raw.first === "youngest" && h.length === 2);
  if (!yr.hidden) {
    $("youngSeg").innerHTML = [0, 1].map(function (s) { return '<button type="button" data-y="' + s + '" aria-pressed="false">' + esc(hn[h.indexOf(s)]) + "</button>"; }).join("");
    $("youngSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.youngest = +b.dataset.y; saveCfg(); drawSeats(); }); });
    segSet($("youngSeg"), "data-y", String(cfg.youngest));
  } else if (raw.first === "youngest") {
    $("seatNote").textContent = (note ? note + " " : "") + (h.length === 1 ? "The only person here counts as the youngest, so they start." : "No person here, so Blue starts.");
  }
  $("tapRow").hidden = !h.length || tv; $("tapBtn").setAttribute("aria-checked", String(!!cfg.tapOnce));
  var nc = 2 - h.length;
  $("skillHead").closest(".bg-section").hidden = !nc; $("skillSeg").hidden = !nc; $("skillNote").hidden = !nc;
  syncStart();
}
function who(i, w) { cfg.seats[i] = w; saveCfg(); drawSetup(); }
[0, 1].forEach(function (i) { $("who" + i).querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { who(i, b.dataset.w); }); }); });
$("tapBtn").addEventListener("click", function () { cfg.tapOnce = !cfg.tapOnce; saveCfg(); $("tapBtn").setAttribute("aria-checked", String(cfg.tapOnce)); });
function setSpeedSeg() { cfg.speed = normSpeed(cfg.speed); window.bgGameSpeed = cfg.speed; segSet($("speedSeg"), "data-s", cfg.speed); }
$("speedSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.speed = b.dataset.s; setSpeedSeg(); saveCfg(); save(); }); });
function setSkillSeg() {
  cfg.skill = normSkill(cfg.skill);
  if (G) G.players.forEach(function (p) { if (!p.human) p.skill = cfg.skill; });
  segSet($("skillSeg"), "data-k", cfg.skill);
  $("skillNote").textContent = BR && BR.NOTE ? BR.NOTE : "Skill sets how far ahead the computer looks.";
}
$("skillSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.skill = b.dataset.k; setSkillSeg(); drawSeats(); saveCfg(); save(); }); });
function drawSetup() { drawVersions(); drawSeats(); drawHouse(); setSkillSeg(); syncStart(); }
function seatSummary() { var h = humansCfg().length; return h === 2 ? "2 people" : h === 1 ? "You vs Computer" : "Computer vs Computer"; }
function subParts(parts) { return parts.map(function (s, i) { return '<span class="mk-nw">' + esc(s) + (i < parts.length - 1 ? " ·" : "") + "</span>"; }).join(" "); }
function syncStart() {
  var rb = $("resumeBtn"), sb = $("startBtn"), resumable = rb.style.display !== "none";
  $("startLabel").textContent = resumable ? "New game" : "Start Mancala";
  var parts = [versionOf(cfg.version).name, seatSummary()];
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
  if (G && !G.over) s = "Move " + (G.ply + 1) + " · " + versionOf(G.o.version).name;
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
  b.classList.toggle("mk-in-setup", on); b.classList.toggle("bg-app--scene", on); b.classList.toggle("bg-app--felt", !on);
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
    focusTV($("mkGo"));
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
  if (!d || !d.G || d.G.id !== "mancala" || d.G.v !== E.VER) throw new Error("not a Mancala save");
  var bad = E.check(d.G); if (bad.length) throw new Error("save fails its check: " + bad[0]);
  gen++; clearTimeout(timer); busy = false; intent = []; resetTransient();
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
  var d = a && a.data; if (!d || !d.G || d.G.over || d.G.id !== "mancala") return false;
  ui.cont = true; $("resumeBtn").style.display = "block"; $("resumeLabel").textContent = "Continue";
  $("resumeSub").textContent = "Move " + ((+d.G.ply || 0) + 1) + " · " + versionOf(d.G.o && d.G.o.version).name + (Saves.when && a.ts ? " · " + Saves.when(a.ts) : "");
  syncStart(); return true;
}
// the new game is set before the board shows, so the old game never flashes back
$("startBtn").addEventListener("click", function () { Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function resetTransient() {
  ui.cpuRun = false; ui.thinking = -1; ui.cpuPick = null; ui.sel = -1; ui.pre = false; ui.mouseSel = false; ui.evText = ""; ui.say = null; ui.hint = null; ui.turnKey = ""; ui.swapArmed = false; clearTimeout(ui.swapT);
  ui.log = []; ui.lastP = [-1, -1]; ui.humanActed = false; ui.skipIntro = false; ui.revealGen = -1; clearTimeout(ui.sayT);
  var sy = $("mkSay"); if (sy) sy.textContent = "";   /* the last game's speech line must not survive into the next game */
}
function startGame(prev) {
  gen++; clearTimeout(timer); busy = false; intent = []; resetTransient();
  var names = seatNames(), players = cfg.seats.map(function (w, i) { var h = w === "p"; return { name: names[i], human: h, skill: h ? null : cfg.skill, color: i ? "yellow" : "blue" }; });
  G = E.newGame(curOpts(), players, null, prev || null);
  stats = { ms: 0 }; clock0 = 0; ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=recId(); ui.intro = true;
  startUI(); save();
}
function startUI() { Sound.music(GAME); buildBoard(); }
function buildBoard() {
  board.build({ P: G.P, v: viewSeat(), oware: oware(), names: [nm(0), nm(1)] });
  disp = { b: G.b.slice(), cur: G.cur, ply: G.ply };
  $("game").setAttribute("data-p", G.P);
  board.paintAll(disp.b);
}

/* ================= the board: layout, the whole redraw from G ================= */
function layoutPage() {
  var bar = document.querySelector(".bg-topbar"); if (bar) { var h = bar.getBoundingClientRect().height; if (h > 0) document.documentElement.style.setProperty("--mk-barh", Math.round(h) + "px"); }
  if (G && board && !setupShown()) board.fit($("mkArea"));
}
function sameBoard(a, b) { var i; if (a.length !== b.length) return false; for (i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
function sync() {
  if (!G || !board) return;
  if (board.P !== G.P || board.v !== viewSeat()) buildBoard();
  layoutPage();
  board.setNames([nm(0), nm(1)]);
  disp = { b: G.b.slice(), cur: G.cur, ply: G.ply };
  board.paintAll(disp.b);
  board.mark("is-cap", []); board.mark("is-bad", []); board.hideHand(); board.mark("is-win", G.over && G.winner >= 0 ? [PU.storeOf(G.P, G.winner)] : []);
  var l = G.last && G.last.kind === "sow" ? G.last : null;
  board.mark("is-from", l ? [l.i] : []); board.mark("is-to", l ? [l.end] : []);
  ui.log = G.log.filter(function (x) { return !(G.over && (x.k === "win" || x.k === "draw")) && !(ui.intro && x.k === "first"); }).slice(-3).map(function (x) { return x.t; }); ui.evText = "";
  syncControls(); renderLog();
}
var rafT = 0;
function relayout() { if (rafT) return; rafT = requestAnimationFrame(function () { rafT = 0; if (G && !setupShown()) layoutPage(); }); }
if (window.ResizeObserver) { try { new ResizeObserver(relayout).observe($("mkArea")); } catch (e) { } }
window.addEventListener("resize", relayout);
window.addEventListener("orientationchange", function () { setTimeout(relayout, 120); });

/* ================= the controls: Sow, Swap, status, turn line ================= */
function legalAll() { return (G && !G.over) ? E.legal(G, G.cur) : []; }
function legalHouses() { var out = []; legalAll().forEach(function (m) { if (m.t === "sow") out.push(m.p); }); return out; }
function swapAvail() { return legalAll().some(function (m) { return m.t === "swap"; }); }
function humanToAct() { return !!(G && !G.over && !ui.intro && !busy && !paused() && isHuman(G.cur)); }
function pickable() { return !!(G && !G.over && !ui.intro && !paused() && isHuman(G.cur)); }   // a house may be picked now, also while the seeds of the last move are still moving
function pvOf(p) { try { return p >= 0 && G && !G.over ? PU.preview(G, G.cur, p) : null; } catch (e) { return null; } }
function nearestCol(houses, t) {
  var b = -1, bd = 1e9; houses.forEach(function (p) { var d = Math.abs(colOf(G.cur, p) - t); if (d < bd) { bd = d; b = p; } }); return b;
}
function turnKey() { return gen + ":" + G.ply + ":" + G.cur; }
function ensureTurn() {
  var k = turnKey(), fresh = k !== ui.turnKey; ui.turnKey = k;
  if (fresh) { if (!ui.pre) { ui.sel = -1; ui.mouseSel = false; } ui.pre = false; disarmSwap(); }
  if (legalHouses().indexOf(ui.sel) < 0) { ui.sel = -1; ui.mouseSel = false; }
}
function goText(act) {
  if (!G) return { l: "Sow", s: "", on: false };
  if (G.over) return { l: "Game over", s: "", on: false };
  if (ui.intro) return { l: "Get ready", s: "", on: false };
  if (!act) return { l: busy ? "Wait" : isHuman(G.cur) ? "Wait" : "Waiting for " + nm(G.cur), s: "", on: false };
  if (ui.sel >= 0) { var pv = pvOf(ui.sel); if (pv) return { l: "Sow " + plural(pv.n, "seed") + (onTV() || ui.ptr === "key" ? "" : ""), s: "House " + (ui.sel + 1) + " · " + PU.shortKind(pv), on: true }; }
  return { l: "Pick a house", s: feedNote() ? "You must feed your opponent" : "", on: false };
}
function renderGo(act) {
  var t = goText(act), b = $("mkGo");
  $("mkGoL").textContent = t.l; $("mkGoS").textContent = t.s;
  b.setAttribute("aria-disabled", String(!t.on));
  var can = !!(act && legalHouses().length);
  ["mkLeft", "mkRight"].forEach(function (id) { $(id).setAttribute("aria-disabled", String(!can)); });
  $("hintOk").textContent = act ? (ui.sel >= 0 ? "Sow" : "Pick") : "Wait";
  $("hintOk").parentNode.hidden = !!G.over;
}
function renderSwap(act) {
  var el = $("mkSwap"), show = !!(act && swapAvail());
  el.hidden = !show; if (!show) { disarmSwap(); return; }
  el.classList.toggle("is-armed", ui.swapArmed);
  $("mkSwapL").textContent = ui.swapArmed ? "Tap again to swap sides" : "Swap sides";
  $("mkSwapS").textContent = ui.swapArmed ? "You take over the first player's side" : "The pie rule: instead of sowing";
}
function disarmSwap() { ui.swapArmed = false; clearTimeout(ui.swapT); }
function feedNote() { return !!(G && oware() && !G.over && G.o.feed === "must" && isHuman(G.cur) && E.sideOf(G, 1 - G.cur) === 0); }
function prompt() {
  var s = G.cur, who = hotSeat() ? nm(s) + ": " : "", tv = onTV() || ui.ptr === "key", base;
  var go = again() ? "go again: " : "";
  if (feedNote()) go = "your opponent has no seeds, so you must play a house that feeds them: ";
  if (tv) base = go + "left and right choose a house, OK sows it";
  else if (ui.ptr === "mouse") base = go + "click one of your houses to sow it";
  else if (cfg.tapOnce) base = go + "tap one of your houses to sow it";
  else base = go + "tap one of your houses to pick it";
  return cap(who + base) + ".";
}
function selLine() {
  var pv = pvOf(ui.sel); if (!pv) return "";
  var who = hotSeat() ? nm(G.cur) + ": " : "";
  return who + "House " + (ui.sel + 1) + " · " + plural(pv.n, "seed") + ". " + PU.previewText(pv, oware(), false) + (ui.ptr === "touch" && !cfg.tapOnce ? "" : "");
}
function resultLine() {
  var w = G.winner, a = G.b[PU.storeOf(G.P, 0)], c = G.b[PU.storeOf(G.P, 1)];
  if (w < 0) return "A draw: " + a + " seeds each.";
  var hi = Math.max(a, c), lo = Math.min(a, c);
  return nm(w) + vb(w, " win", " wins") + ", " + hi + " to " + lo + ".";
}
function renderStatus() {
  var el = $("mkStat"); if (!el) return;
  if (!G) { el.textContent = ""; return; }
  var html = "", hintOn = ui.hint && Date.now() < ui.hint.until;
  if (revealed()) html = esc(resultLine());
  else if (ui.intro) html = "Deciding who goes first";
  else if (paused()) html = "Paused: open the game again to carry on.";
  else if (hintOn) html = esc(ui.hint.t);
  else if (ui.cpuPick) html = esc(ui.cpuPick.t === "swap" ? nm(ui.cpuPick.s) + " swaps sides." : nm(ui.cpuPick.s) + " picks house " + (ui.cpuPick.p + 1) + ".");
  else if (ui.thinking >= 0) html = esc(nm(ui.thinking) + " is thinking") + '<span class="mk-dots"></span>' + (intent.length ? esc(" Your move is lined up.") : "");
  else if (busy) html = esc(ui.evText || "");
  else if (isHuman(G.cur) && ui.sel >= 0) html = esc(selLine());
  else if (isHuman(G.cur)) html = esc(prompt());
  else html = esc(nm(G.cur) + " is next.");
  if (el._h !== html) { el._h = html; el.innerHTML = "<span>" + html + "</span>"; }
}
function hint(t, ms) { ui.hint = { t: t, until: Date.now() + (ms || 2600) }; renderStatus(); setTimeout(renderStatus, (ms || 2600) + 60); }
function bump() { Sound.sfx("bump"); }
function turnLine(s) { if (again() && !busy) return you(s) ? "You go again" : nm(s) + " goes again"; return you(s) ? "Your turn" : nm(s) + "'s turn"; }
function renderTurn() {
  var t = $("mkTurnT"), sw = $("mkSw"); if (!G) { t.textContent = ""; return; }
  var rv = revealed(), s = rv ? (G.winner >= 0 ? G.winner : G.cur) : disp.cur;
  sw.className = "mk-sw " + (s ? "is-s1" : "is-s0");
  t.textContent = rv ? (G.winner >= 0 ? nm(G.winner) + vb(G.winner, " win", " wins") : "A draw") : ui.intro ? "Who goes first?" : turnLine(disp.cur);
  sw.style.visibility = rv && G.winner < 0 ? "hidden" : "";
}
function sideSum(s) { var t = 0, i, P = G.P; for (i = 0; i < P; i++) t += disp.b[s * (P + 1) + i]; return t; }
function metaOf(s) {
  var rv = revealed();
  if (rv) return G.winner < 0 ? "Draw" : G.winner === s ? "Winner · " + G.b[PU.storeOf(G.P, s)] : String(G.b[PU.storeOf(G.P, s)]);
  if (ui.thinking === s) return 'thinking<span class="mk-dots"></span>';
  return (oware() ? "Captured " : "Store ") + disp.b[PU.storeOf(G.P, s)] + " · " + sideSum(s) + " on side";
}
function renderStand() {
  var ul = $("mkStand"); if (!ul) return;
  if (!G) { ul.innerHTML = ""; return; }
  var h = G.players.map(function (p, s) {
    var turn = !G.over && !ui.intro && disp.cur === s;
    return '<li class="bg-player mk-pl' + (turn ? " is-turn" : "") + '" data-seat="' + tokSeat(s) + '" data-s="' + s + '"><span class="bg-token" data-seat="' + tokSeat(s) + '" aria-hidden="true">' + esc(initials(p.name)) + "</span>" +
      '<span class="bg-player__txt"><span class="bg-player__name">' + esc(p.name) + '</span><span class="bg-player__meta">' + metaOf(s) + "</span></span>" + (p.human ? "" : '<span class="bg-player__cpu" title="Computer">' + icon("cpu") + "</span>") + "</li>";
  }).join("");
  if (ul._h !== h) { ul._h = h; ul.innerHTML = h; }
}
function renderChips() {
  if (!G) return;
  $("mkVer").textContent = versionOf(G.o.version).name;
  $("mkRule").textContent = oware() ? "12 houses · first to 25" : G.P + " houses · " + G.S + " seeds" + (G.o.swap ? " · pie rule" : "");
  $("mkMove").textContent = "Move " + (disp.ply + 1);
}
/* the engine's log is written for a named player ("Mia sows ..."): the lone person's name is "You", so the verb is fixed ("You sow ...") */
var YOU = { starts: "start", sows: "sow", captures: "capture", swaps: "swap", ends: "end", moves: "move", wins: "win", cannot: "cannot" };
function youFix(t) {
  t = String(t); if (t.indexOf("You ") !== 0) return t;
  return t.replace(/^You (\w+)/, function (m, v) { return "You " + (YOU[v] || v); }).replace(/ and moves again/, " and move again").replace(/ and starts\./, " and start.");
}
function renderLog() {
  var ol = $("mkLog"); if (!ol) return;
  ol.innerHTML = ui.log.slice(-3).map(function (t) { return "<li>" + esc(youFix(t)) + "</li>"; }).join("");
}
function pushLog(t) { if (!t) return; ui.log.push(t); if (ui.log.length > 6) ui.log.shift(); renderLog(); }
function renderSay() { var el = $("mkSay"); el.textContent = ui.say ? nm(ui.say.s) + ": " + ui.say.t : ""; }
function say(s, t) { ui.say = { s: s, t: t }; renderSay(); clearTimeout(ui.sayT); ui.sayT = setTimeout(function () { ui.say = null; renderSay(); }, Math.max(3200, dl(4200))); }
/* the lit house and its landing cell: the person's pick (or the mouse), or the house a computer is about to sow */
function showSel() {
  if (!G || !board) return;
  var clear = function () { board.mark("is-sel", []); board.mark("is-hover", []); board.mark("is-land", []); };
  if (setupShown() || G.over || ui.intro) { clear(); return; }
  if (ui.cpuPick && ui.cpuPick.t === "sow") {
    var pv0 = PU.preview(G, ui.cpuPick.s, ui.cpuPick.p);
    board.mark("is-sel", []); board.mark("is-hover", [board.idx(ui.cpuPick.s, ui.cpuPick.p)]); board.mark("is-land", pv0 ? [pv0.last] : []); return;
  }
  if (busy && !ui.pre) { return; }   // the animation owns the marks
  if (pickable() && ui.sel >= 0 && !paused()) {
    var pv = pvOf(ui.sel);
    board.mark("is-hover", []); board.mark("is-sel", pv ? [board.idx(G.cur, ui.sel)] : []); board.mark("is-land", pv ? [pv.last] : []);
  } else clear();
}
function markCan() {
  board.mark("is-can", (humanToAct() || (busy && pickable())) ? legalHouses().map(function (p) { return board.idx(G.cur, p); }) : []);
}
function syncControls() {
  if (!G || !board) return;
  barTitle();
  var act = humanToAct();
  if (act || pickable()) ensureTurn();
  renderGo(act); renderSwap(act); renderStatus(); renderTurn(); renderStand(); renderChips(); showSel(); markCan();
  board.turn(G.over && revealed() ? -1 : disp.cur);
  if (act && onTV()) { var a = document.activeElement; if (!a || a === document.body) focusTV($("mkGo")); }
}

/* ================= input: picking a house, the Sow button, keys, the mouse ================= */
function whyNot(p, seat) {
  if (seat !== G.cur) return isHuman(G.cur) ? "That is " + nm(seat) + "'s side: pick one of your own houses." : "Wait for " + nm(G.cur) + ".";
  if (G.b[board.idx(seat, p)] === 0) return "House " + (p + 1) + " is empty.";
  if (oware() && G.o.feed === "must" && E.sideOf(G, 1 - seat) === 0) return "Your opponent has no seeds: play a house that feeds them.";
  if (oware() && (G.o.grand === "illegal" || G.o.grand === "awari")) return "That move would capture all their seeds, which is not allowed here.";
  return "You can't play that house.";
}
function onPick(p, seat, type, isStore) {
  if (!G || G.over || ui.intro || setupShown() || paused() || !anyHuman()) return;
  if (now() - ui.confirmAt < 300) return;   // a double tap right after the move just made
  ui.ptr = type === "touch" ? "touch" : "mouse";
  if (isStore) { hint(seat === G.cur ? "That is your store: seeds you sow into it are yours." : "That is " + nm(seat) + "'s store."); return; }
  if (!pickable()) { if (isHuman(G.cur)) return; bump(); hint("Wait for " + nm(G.cur) + "."); return; }
  var act = humanToAct(), legal = legalHouses();
  if (seat !== G.cur || legal.indexOf(p) < 0) { bump(); hint(whyNot(p, seat)); return; }
  disarmSwap(); ui.hint = null;
  if (type === "touch" && !cfg.tapOnce) {
    if (ui.sel === p && now() - ui.selAt > 250) { humanGo(); return; }
    if (ui.sel !== p) { ui.sel = p; ui.selAt = now(); ui.pre = !act; ui.mouseSel = false; Sound.sfx("tick"); syncControls(); }
    return;
  }
  ui.sel = p; ui.selAt = now(); humanGo();
}
function humanGo() {
  if (!G || G.over || ui.intro || setupShown() || paused() || !anyHuman() || !pickable()) return false;
  var act = humanToAct(), p = ui.sel;
  if (legalHouses().indexOf(p) < 0) { bump(); hint(p < 0 ? "Pick one of your houses first." : whyNot(p, G.cur)); return false; }
  ui.confirmAt = now(); ui.humanActed = true; disarmSwap();
  if (!act) { intent = [{ t: "sow", p: p }]; ui.sel = -1; ui.pre = false; syncControls(); return true; }
  var s = G.cur; ui.lastP[s] = p;
  ui.sel = -1; ui.mouseSel = false; ui.hint = null;
  play({ t: "sow", s: s, p: p });
  return true;
}
function humanSwap() {
  if (!humanToAct() || !swapAvail()) return false;
  var s = G.cur; ui.confirmAt = now(); ui.humanActed = true; disarmSwap(); ui.sel = -1;
  play({ t: "swap", s: s }); return true;
}
function stepSel(dir) {
  if (!humanToAct() && !(busy && pickable())) return false;
  var hs = legalHouses(); if (!hs.length) return false;
  var cols = hs.map(function (p) { return colOf(G.cur, p); }).sort(function (a, b) { return a - b; });
  var cur = ui.sel < 0 ? -1 : colOf(G.cur, ui.sel), c;
  if (cur < 0) c = nearestCol(hs, (ui.lastP[G.cur] >= 0 ? colOf(G.cur, ui.lastP[G.cur]) : (G.P - 1) / 2));
  else {
    var i = cols.indexOf(cur), nx = i + dir;
    if (nx < 0 || nx >= cols.length) { bump(); return true; }
    c = hs.filter(function (p) { return colOf(G.cur, p) === cols[nx]; })[0];
  }
  disarmSwap(); ui.hint = null; ui.sel = c; ui.selAt = now(); ui.mouseSel = false; ui.pre = !humanToAct(); Sound.sfx("tick"); syncControls(); return true;
}
function goClick() {
  if ($("mkGo").getAttribute("aria-disabled") === "true") {
    if (humanToAct()) {
      if (ui.sel < 0 && (onTV() || ui.ptr === "key") && legalHouses().length) { stepSel(1); return; }   // the first OK picks the nearest house, the second sows it
      bump(); hint("Pick one of your houses first.");
    }
    return;
  }
  humanGo();
}
$("mkGo").addEventListener("click", goClick);
$("mkLeft").addEventListener("click", function () { ui.ptr = "touch"; if ($("mkLeft").getAttribute("aria-disabled") !== "true") stepSel(-1); });
$("mkRight").addEventListener("click", function () { ui.ptr = "touch"; if ($("mkRight").getAttribute("aria-disabled") !== "true") stepSel(1); });
$("mkSwap").addEventListener("click", function () {
  if (!humanToAct() || !swapAvail()) return;
  if (!ui.swapArmed) {
    ui.swapArmed = true; ui.sel = -1; ui.mouseSel = false; Sound.sfx("tick"); clearTimeout(ui.swapT);
    ui.swapT = setTimeout(function () { ui.swapArmed = false; if (G && !busy) syncControls(); }, 4000);
    syncControls(); return;
  }
  humanSwap();
});
function fpOpen() { var B = BG(); return !!(B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()); }
function modalOpen() {
  var B = BG(); if (fpOpen()) return true;
  if (B && B.win && B.win.isOpen && B.win.isOpen()) return true;
  if (B && B.sheet && B.sheet.top && B.sheet.top()) return true;
  if (window.Sound && Sound.panelOpen && Sound.panelOpen()) return true;
  return false;
}
function isOk(e) { var k = e.key; return k === "Enter" || k === "Select" || e.keyCode === 13 || e.keyCode === 23 || e.keyCode === 66; }
function ctlUnder() { var a = document.activeElement; return (a && a !== document.body && a.closest) ? a.closest("button,a,input,select,textarea,summary,[role=button],[role=switch],[role=radio]") : null; }
window.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") ui.ptr = "touch"; else if (e.pointerType === "mouse" || e.pointerType === "pen") ui.ptr = "mouse"; }, true);
/* the keyboard and the remote: Left / Right pick the next house, 1..8 pick that house, OK / Enter sows (a focused control keeps its own OK) */
window.addEventListener("keydown", function (e) {
  if (!G || setupShown() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key, a = document.activeElement, free = !a || a === document.body || a === $("mkGo") || a === $("mkLeft") || a === $("mkRight") || a === $("mkSwap");
  var left = k === "ArrowLeft" || e.keyCode === 21, right = k === "ArrowRight" || e.keyCode === 22;
  if ((left || right) && free) { e.preventDefault(); e.stopPropagation(); ui.ptr = "key"; stepSel(left ? -1 : 1); return; }
  if (/^[1-9]$/.test(k) && free && !e.shiftKey) {
    var p = +k - 1;
    if (p < G.P && pickable()) {
      e.preventDefault(); e.stopPropagation(); ui.ptr = "key";
      if (legalHouses().indexOf(p) >= 0) { disarmSwap(); ui.hint = null; ui.sel = p; ui.selAt = now(); ui.mouseSel = false; ui.pre = !humanToAct(); Sound.sfx("tick"); syncControls(); } else { bump(); hint(whyNot(p, G.cur)); }
      return;
    }
  }
  if ((isOk(e) || k === " ") && !e.repeat && !ctlUnder()) {
    if (!anyHuman()) return;
    e.preventDefault(); e.stopPropagation(); ui.ptr = "key"; goClick();
  }
}, true);
board = PB.create($("mkFrame"), {
  sp: function (ms) { return sp(ms); }, calm: calm, tv: onTV, sfx: function (n) { try { Sound.sfx(n); } catch (e) { } }
});
board.onPick(onPick);
board.onHover(function (p, seat) {
  if (ui.ptr === "touch" || !G || !humanToAct()) return;
  if (p >= 0 && seat === G.cur && legalHouses().indexOf(p) >= 0) {
    if (ui.sel !== p) { ui.ptr = "mouse"; ui.hint = null; ui.sel = p; ui.mouseSel = true; showSel(); renderGo(true); renderStatus(); }
  } else if (ui.mouseSel) { ui.sel = -1; ui.mouseSel = false; showSel(); renderGo(true); renderStatus(); }
});

/* ================= the turn: queue the person's move, pace the computers ================= */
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
function sameMove(a, b) { return a && b && a.t === b.t && a.p === b.p; }
function pickCpu(s) {
  var m = null, L = E.legal(G, s);
  try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
  if (m && L.some(function (x) { return sameMove(x, m); })) return m.t === "swap" ? { t: "swap", s: s } : { t: "sow", s: s, p: m.p };
  var d = E.defaultMove(G, s, { plain: true }) || L[0];
  return d ? (d.t === "swap" ? { t: "swap", s: s } : { t: "sow", s: s, p: d.p }) : null;
}
function takeIntent() {
  if (!intent.length) return null;
  var mv = intent.shift(), L = E.legal(G, G.cur);
  if (L.some(function (x) { return sameMove(x, mv); })) return { t: "sow", s: G.cur, p: mv.p };
  bump(); hint("Your queued house " + (mv.p + 1) + " is no longer playable.");
  return null;
}
function drive() {
  clearTimeout(timer);
  if (!G || busy || ui.intro) { if (G) syncControls(); return; }
  if (G.over) { syncControls(); finishGame(); return; }
  var my = gen;
  if (paused()) { timer = setTimeout(function () { if (my === gen) drive(); }, 300); return; }
  var s = G.cur;
  if (isHuman(s)) {
    var m = takeIntent(); if (m) { play(m); return; }
    syncControls(); return;   // the person plays (the status line says so)
  }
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
    ui.cpuPick = { s: s, t: m.t, p: m.p }; syncControls(); await sleep(Math.round(480 * f)); if (my !== gen) return; await whilePaused(my); if (my !== gen) return;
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
    BR.search(G0, { depth: 8, nodes: 4000 });
    var t0 = now(); BR.search(G0, { depth: 14, nodes: 40000 }); var ms = now() - t0, ratio = 30 / Math.max(1, ms);
    stats.benchMs = Math.round(ms * 10) / 10;
    BR.setScale(ratio >= 0.75 ? 1 : clamp(ratio, 0.15, 1));
  } catch (e) { }
}

/* ================= playing a move and showing it ================= */
/* the one line for a move: "Ann sows 4 seeds from house 3, ends in the store and moves again" / "..., captures 6 seeds" */
function moveText(ev) {
  var sow = null, capt = null, extra = false, fo = null, swap = null;
  ev.forEach(function (e) { if (e.e === "sow") sow = e; else if (e.e === "capture") capt = e; else if (e.e === "extra") extra = true; else if (e.e === "forfeit") fo = e; else if (e.e === "swap") swap = e; });
  if (swap) return nm(swap.s) + vb(swap.s, " swap", " swaps") + " sides (the pie rule).";
  if (!sow) return "";
  var s = sow.s, y = you(s), parts = [];
  if (extra) parts.push(y ? "end in the store and move again" : "ends in the store and moves again");
  if (capt) parts.push((y ? "capture " : "captures ") + plural(capt.n, "seed"));
  else if (fo) parts.push("a grand slam: nothing is captured");
  return nm(s) + (y ? " sow " : " sows ") + plural(sow.n, "seed") + " from house " + (sow.p + 1) + (parts.length ? ", " + parts.join(", ") : "") + ".";
}
async function hold(my) { while (paused() && my === gen) await sleep(150); }
async function play(m) {
  if (!G || busy || G.over) return false;
  var my = gen;
  busy = true; clearTimeout(timer); ui.cpuPick = null; ui.thinking = -1; ui.hint = null; ui.pre = false; disarmSwap();
  board.mark("is-sel", []); board.mark("is-hover", []); board.mark("is-land", []); board.mark("is-can", []);
  if (!sameBoard(disp.b, G.b)) { disp.b = G.b.slice(); board.paintAll(disp.b); }
  var r = E.apply(G, m);
  if (!r.ok) {
    busy = false;
    if (!isHuman(m.s)) { var d = E.defaultMove(G, m.s, { plain: true }); if (d) { var dm = d.t === "swap" ? { t: "swap", s: m.s } : { t: "sow", s: m.s, p: d.p }; if (JSON.stringify(dm) !== JSON.stringify(m)) return play(dm); } }
    else { bump(); hint(r.msg || "That move is not allowed."); }
    drive(); return false;
  }
  counters.plays++;
  var steps = PU.stepsFor(disp.b, r.ev, G.P), line = moveText(r.ev), sp0 = null; try { sp0 = BR && BR.react ? BR.react(G, r.ev) : null; } catch (x) { sp0 = null; }
  save();
  ui.evText = line;
  try { for (var i = 0; i < steps.length; i++) { if (my !== gen) return true; await hold(my); if (my !== gen) return true; counters.steps++; await doStep(my, steps[i], steps[i + 1], line); } }
  catch (err) { try { console.error(err); } catch (x) { } }
  if (my !== gen) return true;
  var mis = !sameBoard(board.dom(), G.b) || !sameBoard(disp.b, G.b); if (mis) mismatch++;
  pushLog(line);
  busy = false;
  if (sp0 && sp0.text) say(sp0.s, sp0.text);
  sync();
  drive();
  return true;
}
var hop = 150;
async function doStep(my, st, nx, line) {
  var s = st.s, who = s != null && G.players[s] ? nm(s) : "", P = G.P, OW = oware();
  switch (st.k) {
    case "lift": {
      ui.evText = line; renderStatus();
      board.mark("is-land", []); board.mark("is-hover", []); board.mark("is-to", []); board.mark("is-from", [st.i]);
      hop = clamp(Math.round(sp(190, 0) * (st.nd > 12 ? Math.sqrt(12 / st.nd) : 1)), Math.round(40 * turbo()), 400);
      PU.applyStep(disp.b, st, P); board.paint(st.i, disp.b[st.i]); board.setHand(st.i, st.n); Sound.sfx("discard"); renderStand();
      await sleep(calm() ? 0 : sp(200, 30));
      return;
    }
    case "drop": {
      await board.flyHand(st.i, hop, st.left);
      PU.applyStep(disp.b, st, P); board.paint(st.i, disp.b[st.i]); board.pulse(st.i); Sound.sfx(st.left === 0 ? "place" : "tick");
      board.setHand(st.i, st.left); renderStand();
      if (st.left === 0) { board.hideHand(); board.mark("is-to", [st.i]); }
      else if (calm()) await sleep(20);
      return;
    }
    case "take": {
      board.hideHand();
      var ids = st.cells.map(function (c) { return c.i; });
      board.mark("is-cap", ids.concat([st.store])); Sound.sfx("coin");
      ui.evText = who + (you(s) ? " capture " : " captures ") + plural(st.n, "seed") + "."; renderStatus();
      banner(who + (you(s) ? " capture " : " captures ") + plural(st.n, "seed"), OW ? "the houses hold 2 or 3" : "the last seed and the house opposite", sp(1500), "win");
      await sleep(dl(420));
      for (var q = 0; q < st.cells.length; q++) {
        var cl = st.cells[q];
        await board.flyChip(cl.i, st.store, cl.n, sp(520, 40));
        disp.b[cl.i] -= cl.n; disp.b[st.store] += cl.n; board.paint(cl.i, disp.b[cl.i]); board.paint(st.store, disp.b[st.store]); board.pulse(st.store);
      }
      board.mark("is-cap", []); renderStand();
      await sleep(dl(300));
      return;
    }
    case "forfeit": {
      board.hideHand(); board.mark("is-bad", st.cells); Sound.sfx("discard");
      ui.evText = "A grand slam: " + who + (you(s) ? " take " : " takes ") + "nothing."; renderStatus();
      banner("A grand slam: " + who + (you(s) ? " take" : " takes") + " nothing", "it would capture every seed your opponent has", sp(1800), "calm");
      await sleep(dl(1100)); board.mark("is-bad", []);
      return;
    }
    case "extra": {
      board.hideHand(); Sound.sfx("coin"); board.pulse(PU.storeOf(P, s));
      ui.evText = who + (you(s) ? " go again." : " goes again."); renderStatus();
      banner(who + (you(s) ? " go again" : " goes again"), "the last seed landed in the store", sp(1300), "");
      await sleep(dl(650));
      return;
    }
    case "swap": {
      board.hideHand(); Sound.sfx("coin"); banner(who + (you(s) ? " swap sides" : " swaps sides"), "the pie rule: the first player's side is theirs now", sp(1800), "");
      ui.evText = who + (you(s) ? " swap sides." : " swaps sides."); renderStatus();
      board.flip(sp(560, 40));
      await sleep(calm() ? 60 : Math.round(sp(560, 40) / 2));
      PU.applyStep(disp.b, st, P); board.paintAll(disp.b); renderStand(); await sleep(dl(500));
      return;
    }
    case "sweep": {
      board.hideHand(); renderStand();
      if (!st.moves.length) return;
      banner("The seeds on the board are swept up", st.to[0] || st.to[1] ? (nm(0) + " +" + st.to[0] + " · " + nm(1) + " +" + st.to[1]) : "", sp(1800), "calm");
      ui.evText = "The seeds left on the board are swept up."; renderStatus();
      await sleep(dl(500));
      await Promise.all(st.moves.map(function (m, k) {
        return (async function () {
          await sleep(calm() ? 0 : k * sp(70, 10));
          await board.flyChip(m.i, m.to, m.n, sp(560, 40));
          disp.b[m.i] -= m.n; disp.b[m.to] += m.n; board.paint(m.i, disp.b[m.i]); board.paint(m.to, disp.b[m.to]); board.pulse(m.to);
        })();
      }));
      renderStand(); await sleep(dl(400));
      return;
    }
    case "win": {
      board.hideHand(); ui.revealGen = gen; board.mark("is-win", [PU.storeOf(P, st.s)]); Sound.sfx("win"); syncControls();
      var why = ({ empty: "a side ran out of seeds", majority: "captured 25 seeds", stuck: "the opponent could not move", cycle: "the position repeated: each keeps their side", cap: "the 600-move limit: each keeps their side", few: "only a few seeds were left", slam: "a grand slam took the rest" })[st.why] || "";
      banner(who + (you(s) ? " win!" : " wins!"), disp.b[PU.storeOf(P, st.s)] + " to " + disp.b[PU.storeOf(P, 1 - st.s)] + (why ? " · " + why : ""), sp(2400), "win");
      await sleep(dl(900));
      return;
    }
    case "draw": {
      board.hideHand(); ui.revealGen = gen; Sound.sfx("bell"); syncControls();
      banner("A draw", disp.b[PU.storeOf(P, 0)] + " each", sp(2400), "calm");
      await sleep(dl(900));
      return;
    }
    default: return;
  }
}
async function banner(title, sub, ms, kind) {
  var b = $("mkBanner"), tok = ++bannerTok;
  if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
  $("mkBannerT").textContent = title; $("mkBannerS").textContent = sub || "";
  b.className = "mk-banner is-on" + (kind ? " is-" + kind : "");
  if (!reduced() && !calm() && b.animate) {
    try {
      var a = b.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "scale(1.04)", offset: .16 }, { opacity: 1, transform: "scale(1)", offset: .26 }, { opacity: 1, transform: "scale(1)", offset: .84 }, { opacity: 0, transform: "scale(.96)" }], { duration: ms, easing: "ease-out" });
      b._a = a; await a.finished;
    } catch (e) { if (tok !== bannerTok) return; await sleep(ms); }
  } else await sleep(ms);
  if (tok === bannerTok) { b.classList.remove("is-on"); b._a = null; }
}
function clearBanner() { bannerTok++; var b = $("mkBanner"); if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; } b.classList.remove("is-on"); }

/* ================= the start: who goes first, then the moves ================= */
document.addEventListener("bgui:firstplayer", function (e) { if (e.detail && e.detail.open === false) ui.fpClosedAt = Date.now(); });
document.addEventListener("click", function (e) {   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if (!ui.fpClosedAt || Date.now() - ui.fpClosedAt > 450) return;
  var t = e.target && e.target.closest ? e.target.closest("#menuBtn, #homeBtn, #mkGo, #mkLeft, #mkRight, #mkSwap, .mk-cup") : null;
  if (t) { e.preventDefault(); e.stopPropagation(); }
}, true);
async function coinShow(f) {
  var B = BG();
  var rounds = f.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
  return B.firstPlayer({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn",
    players: G.players.map(function (p, s) { return { name: p.name, seat: tokSeat(s), token: initials(p.name) }; }), rounds: rounds, winner: f.winner,
    face: function (v) { return '<span class="mk-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
    result: function (w) { return { title: nm(w) + vb(w, " go first", " goes first"), sub: f.why }; } });
}
/* the card draw (the default): every player draws a card face down, they turn over, the highest card starts, a tie draws again. The rounds come from the engine
   (seeded, saved with the game); E.cardShow builds the shared BGUI show (the same function the Party TV calls), this page adds the players' tokens. */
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
  banner(nm(f.winner) + vb(f.winner, " go first", " goes first"), f.rule === "draw" ? E.drawNote(f, [nm(0), nm(1)]) : ({ decide: "The first seat starts, then you take turns.", youngest: "The youngest player starts.", alternate: "You take turns starting.", loser: "The loser of the last game starts.", random: "A coin toss decided it." })[f.rule] || "", dl(2200), "");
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
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:draw?"Draw \u00b7 "+r.score:r.score+(r.score===1?" seed":" seeds")}; })});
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
function whyText() {
  var w = G.winner, why = PU.WHYTXT[G.why] || "";
  return (why ? why + " " : "") + resultLine();
}
function openWin() {
  var B = BG(); if (!B || !B.win || !G || !G.over || !luxe()) return;
  ui.winShown = gen; ui.result = false; clockOff();
  var w = G.winner, ms = playMs(), min = Math.round(ms / 60000), single = G.players.filter(function (p) { return p.human; }).length === 1;
  $("winEyebrow").textContent = "Game over · " + (min < 1 ? "under a minute" : min === 1 ? "1 minute" : min + " minutes");
  $("winTitle").textContent = w < 0 ? "A draw" : (isHuman(w) && single) ? "Victory" : nm(w) + vb(w, " win", " wins");
  $("winSub").textContent = whyText();
  var rows = E.standings(G);
  $("winList").innerHTML = rows.map(function (r) {
    var place = G.winner < 0 ? 1 : r.place;
    return '<li class="' + (place === 1 ? "is-lead" : "") + '"><span class="mk-fr">' + place + '</span><span class="bg-token" data-seat="' + tokSeat(r.s) + '" aria-hidden="true">' + esc(initials(r.name)) + '</span><span class="mk-fn">' + esc(r.name) + '</span><span class="mk-fc">' +
      plural(r.score, "seed") + (oware() ? " captured" : " in store") + "</span></li>";
  }).join("");
  var caps = G.players[0].st.caps + G.players[1].st.caps, ex = G.players[0].st.extras + G.players[1].st.extras, lg = Math.max(G.players[0].st.longest, G.players[1].st.longest);
  $("winStats").innerHTML = '<li class="bg-stat"><b>' + G.ply + "</b><span>moves</span></li>" + '<li class="bg-stat"><b>' + fmtTime(ms) + "</b><span>time</span></li>" +
    '<li class="bg-stat"><b>' + caps + "</b><span>" + (caps === 1 ? "capture" : "captures") + "</span></li>" + (oware() ? "" : '<li class="bg-stat"><b>' + ex + "</b><span>" + (ex === 1 ? "extra turn" : "extra turns") + "</span></li>") +
    '<li class="bg-stat"><b>' + lg + "</b><span>longest sow</span></li>";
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
  if (!setupShown()) { $("menuBtn").click(); return "menu"; }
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
  if (B && B.back) B.back.on(backStep);
  else window.__tvBack = function () {
    if (window.Sound && Sound.panelOpen && Sound.panelOpen()) { Sound.closePanel(); return "panel"; }
    var r = backStep(); if (r) return r;
    location.href = $("homeBtn").getAttribute("href"); return "hub";
  };
  if (!B || !B.effects) return;
  document.documentElement.classList.add("mk-luxe");
  if (B.icon) document.querySelectorAll("[data-icon]").forEach(function (el) { if (!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin", B.icon(el.getAttribute("data-icon"))); });
  var hub = hubHref(); ["homeBtn", "backHub", "winHome"].forEach(function (id) { var a = $(id); if (a) a.setAttribute("href", hub); });
  saveBar.refresh(); drawSeats();
  if (ui.cont && !G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv", function () { drawSeats(); syncStart(); if (G && !setupShown()) { sync(); } });
});

ui.ptr = onTV() ? "key" : coarse() ? "touch" : "mouse";
loadCfg(); setSpeedSeg();
Sound.mountButton(); Sound.music(GAME);
drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () { }); }

/* ================= test hooks (tests only) ================= */
window.__mancala = {
  get G() { return G; }, cfg: cfg, ui: ui, play: play, drive: drive, startGame: startGame, pick: onPick, go: humanGo, swap: humanSwap, step: stepSel, intent: function () { return intent.slice(); },
  sync: function () { if (!busy && G) sync(); }, get stats() { return stats; }, counters: counters, mismatches: function () { return mismatch; },
  state: function () {
    return { busy: busy, intro: ui.intro, gen: gen, sel: ui.sel, ptr: ui.ptr, thinking: ui.thinking, cpuRun: ui.cpuRun, intent: intent.length, dom: board.dom(), cs: board.cs, lay: board.lay, P: board.P, v: board.v,
      disp: { b: disp.b.slice(), cur: disp.cur, ply: disp.ply }, over: !!(G && G.over), winShown: ui.winShown, finished: ui.finished, setup: setupShown(), say: ui.say, status: $("mkStat").textContent,
      go: $("mkGoL").textContent, goSub: $("mkGoS").textContent, goOn: $("mkGo").getAttribute("aria-disabled") !== "true", swapShown: !$("mkSwap").hidden, swapArmed: ui.swapArmed, turnText: $("mkTurnT").textContent, mismatch: mismatch };
  },
  /* set the position (the engine's own _setBoard keeps its invariants) and let the turn start from it: {b:[...], cur, first, mc:[n,n]} */
  rig: function (r) {
    if (!G || busy || G.over) return false;
    try { E._setBoard(G, r.b, { cur: r.cur }); } catch (e) { ui.rigError = String(e); return false; }
    if (r.first != null) G.first = r.first;
    if (r.mc) G.mc = r.mc.slice();
    gen++; clearTimeout(timer); resetTransient(); ui.intro = false; clearBanner();
    sync(); save(); drive(); return true;
  },
  skipShow: function () { var B = BG(); ui.skipIntro = true; if (B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()) { B.firstPlayer.skip(); B.firstPlayer.skip(); } clearBanner(); }
};
})();
