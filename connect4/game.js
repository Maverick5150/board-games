/* CONNECT 4 — the page controller: setup, the board, the pace of every move, the computers' beat, Menu, saves, TV and the Victory screen.
   The rules live in engine.js (pure: no DOM, no clock), the computers' play in brain.js and the drawing in board.js; this file drives them.
   MOVE INPUT (one rule, written down): on a phone a tap on a column only PICKS it (a ghost disc over the column and a big Drop button that reads
   "Drop in column N"); a second tap on the SAME column, or the Drop button, drops. A slip of the finger on a 7 or 9 column grid can lose the game, so
   a drop always takes two deliberate touches. The setup switch "Tap once to drop" (off) makes one tap drop. A mouse (hover = pick) drops with a
   click, and the keyboard / TV remote moves the ghost with Left / Right and drops with Enter / OK.
   - play(move): apply to the engine, save, play the events in order (the counts and the board follow the ANIMATION: disp), redraw the whole board
     from G (sync()), then drive(). A reload or Continue draws the same board. A tap during an animation is picked and, with the second tap, queued
     (intent) and played the moment the board is free. A refused computer move falls back to E.defaultMove.
   - The computers: a visible thinking beat (the search runs after a short delay so the indicator paints first), then the chosen column as a ghost,
     then the drop. Easy / Medium answer at once, Hard / Expert take 25 - 900 ms, so the beat waits out what is left of its time. */
(function () {
"use strict";
var C4 = window.Connect4, E = C4.Engine, BR = C4.Brain, PB = window.Connect4Page.Board;
var $ = function (id) { return document.getElementById(id); };
var GAME = "connect4", CFGKEY = "connect4_cfg";
function speedFactor() { return ({ slow: 1.75, fast: 0.5 })[window.bgGameSpeed] || 1; }
function sp(ms) { return Math.max(120, Math.round(ms * speedFactor())); }   // an animation: never under 120 ms
function dl(ms) { return Math.round(ms * speedFactor()); }                  // a pause between moves
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function normSpeed(v) { return v === "slow" || v === "fast" ? v : "medium"; }
function normSkill(v) { return v === "easy" || v === "hard" || v === "expert" ? v : "medium"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function BG() { return window.BGUI || null; }
function luxe() { var B = BG(); return !!(B && B.sheet && B.effects && document.documentElement.classList.contains("c4-luxe")); }
function onTV() { return document.documentElement.hasAttribute("data-tv"); }
function icon(n) { var B = BG(); return B && B.icon ? B.icon(n) : ""; }
function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
function calm() { return reduced() || document.documentElement.getAttribute("data-effects") === "reduced" || document.hidden; }
function coarse() { try { return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function initials(name) { var m = /^(You|Player|CPU|Computer)\s*(\d*)$/.exec(String(name)); return m ? (m[1] === "You" ? "Y" : m[1].charAt(0) + m[2]) : String(name).charAt(0).toUpperCase(); }
function tokSeat(s) { return s === 1 ? 4 : 1; }                 // theme seat colours: 1 = red, 4 = yellow
function colorName(s) { return s ? "Yellow" : "Red"; }
function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
var NUM = { 3: "three", 4: "four", 5: "five", 6: "six" };

/* ================= registration: the new-game hooks ================= */
var GLYPHS = {
  c4grid: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.5" cy="9.5" r="1.7"/><circle cx="15.5" cy="9.5" r="1.7"/><circle cx="8.5" cy="15" r="1.7"/><circle cx="15.5" cy="15" r="1.7"/>',
  c4disc: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>',
  c4drop: '<path d="M12 3.5v9M8 9l4 4 4-4"/><path d="M4.5 16.5h15v4h-15z"/>'
};
var registered = false;
function register() {
  var B = BG(); if (!B || registered) return; registered = true;
  if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(GAME, "c4grid"); }
  if (B.stage && B.stage.register) B.stage.register(GAME, { motifs: ["c4grid", "c4disc", "c4drop"] });
}
/* the music: a bright, bouncing mixolydian and dorian style with its own 10 original song titles (Sound.addStyle, sound.js) */
if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle(GAME))) {
  Sound.addStyle(GAME, { scales: ["mixo", "major", "dorian", "mixo"], bpm: [100, 126], swing: 0.18, sev: false, leadVol: 0.085, waves: ["sine", "triangle", "square"], bassKind: "walk",
    progs: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 2, 3, 4], [0, 3, 5, 4], [0, 6, 4, 3], [0, 4, 3, 5], [0, 5, 2, 4]],
    bridge: [[3, 4, 0, 0], [5, 3, 4, 4], [2, 5, 3, 4], [3, 4, 5, 5]],
    rhythms: [[1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 0, 1, 0, 1, 0, 1], [1, 0, 0, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 1, 0, 1]],
    chordSteps: [0, 2, 4],
    drums: [{ kick: [1, 0, 0, 0, 1, 0, 0, 1], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.06, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.03 }, { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 0, 0], sv: 0.06, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.025 }, { kick: [1, 0, 1, 0, 0, 1, 0, 0], snare: [0, 1, 0, 0, 0, 1, 0, 1], sv: 0.055, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.03 }],
    titles: ["Gravity Takes a Turn", "Seven Doors Down", "Red Light, Yellow Light", "The Diagonal Plan", "One Slot Short", "Blocked at Three", "Falling Into Place", "Pop the Bottom", "Stack and Slide", "Checkmate by Disc"] },
    { wave: "triangle", reg: -1 });
}

/* ================= state ================= */
function defaults() { return { version: "classic", over: {}, seats: ["p", "c"], speed: "medium", skill: "medium", youngest: 0, tapOnce: false }; }
var cfg = defaults();
var G = null, gen = 0, timer = null, busy = false, intent = [];
var ui = { intro: false, finished: -1, winShown: -1, result: false, cont: false, rulesOpen: false, sel: -1, selAt: 0, pre: false, mode: "drop", lastCol: [-1, -1], holdFrom: -1,
  evText: "", say: null, sayT: 0, hint: null, thinking: -1, cpuGhost: null, cpuRun: false, confirmAt: 0, fpClosedAt: 0, humanActed: false, turnKey: "", log: [], ptr: "mouse",
  modesFor: -1, scaled: false, skipIntro: false };
var disp = { hand: [0, 0], kept: [0, 0], cur: 0, ply: 0 };
var board = null, stats = { ms: 0 }, clock0 = 0, bannerTok = 0;

function loadCfg() {
  try { var s = JSON.parse(localStorage.getItem(CFGKEY) || "null"); if (s && typeof s === "object") applyCfg(s); } catch (e) { }
}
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
function drawVersions() {
  var vs = $("versions");
  if (!vs.querySelector(".bg-version")) {
    vs.innerHTML = E.VERSIONS.map(function (v) { return '<button type="button" class="bg-version" role="radio" data-value="' + v.id + '" data-v="' + v.id + '" aria-checked="false"><span class="bg-version__title">' + esc(shortName(v)) + '</span><span class="bg-version__meta">' + esc(v.tag) + "</span></button>"; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function (d) { d.addEventListener("click", function () { if (cfg.version !== d.dataset.v) { cfg.version = d.dataset.v; cfg.over = {}; } saveCfg(); drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function (d) { var on = cfg.version === d.dataset.v; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
  var v = versionOf(cfg.version);
  $("versionDesc").innerHTML = "<b>" + esc(v.name) + ".</b> " + esc(v.desc);
}
function shortName(v) { return v.id === "pop10" ? "Pop 10" : v.name; }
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
function drawSeats() {
  var hn = humanNames(), h = humansCfg(), i;
  for (i = 0; i < 2; i++) {
    segSet($("who" + i), "data-w", cfg.seats[i]);
    $("seatSub" + i).textContent = cfg.seats[i] === "p" ? hn[h.indexOf(i)] || "Person" : "Computer · " + SKILLS[cfg.skill];
  }
  if (nameUI) { nameUI.count(Math.max(1, h.length)); nameUI.refresh(); }
  $("nameCard").closest("section").hidden = !h.length;
  var tv = onTV(), note = "";
  if (h.length === 2) note = "Hot seat: two people take turns on this " + (tv ? "TV (pass the remote)" : "phone (pass it after each move)") + ".";
  else if (!h.length) note = "Two computers play each other: sit back and watch.";
  $("seatNote").textContent = note;
  var yr = $("youngRow"), raw = E.versionOpts(cfg.version, cfg.over);
  yr.hidden = !(raw.first === "youngest" && h.length === 2);
  if (!yr.hidden) {
    $("youngSeg").innerHTML = [0, 1].map(function (s) { return '<button type="button" data-y="' + s + '" aria-pressed="false">' + esc(hn[h.indexOf(s)]) + "</button>"; }).join("");
    $("youngSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.youngest = +b.dataset.y; saveCfg(); drawSeats(); }); });
    segSet($("youngSeg"), "data-y", String(cfg.youngest));
  } else if (raw.first === "youngest") {
    $("seatNote").textContent = (note ? note + " " : "") + (h.length === 1 ? "The only person here counts as the youngest, so they start." : "No person here, so Red starts.");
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
function seatSummary() { var h = humansCfg().length; return h === 2 ? "2 people" : h === 1 ? "Person vs Computer" : "Computer vs Computer"; }
function subParts(parts) { return parts.map(function (s, i) { return '<span class="c4-nw">' + esc(s) + (i < parts.length - 1 ? " ·" : "") + "</span>"; }).join(" "); }
function syncStart() {
  var rb = $("resumeBtn"), sb = $("startBtn"), resumable = rb.style.display !== "none";
  $("startLabel").textContent = resumable ? "New game" : "Start Connect 4";
  var parts = [shortName(versionOf(cfg.version)), seatSummary()];
  if (!resumable && changedRules()) parts.push("custom rules");
  $("startSub").innerHTML = subParts(parts);
  $("startDock").classList.toggle("has-resume", resumable);
  sb.classList.toggle("bg-btn--primary", !resumable); sb.classList.toggle("bg-btn--secondary", resumable);
  rb.classList.toggle("bg-btn--primary", resumable); rb.classList.toggle("bg-btn--secondary", !resumable);
}
function resultDue() { var B = BG(); return !!(G && G.over && ui.winShown !== gen && B && B.win && luxe()); }
function resumeText() {
  if (ui.result) return;
  var s = "Back to the game";
  if (G && !G.over) s = "Move " + (G.ply + 1) + " · " + shortName(versionOf(G.o.version));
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
  b.classList.toggle("c4-in-setup", on); b.classList.toggle("bg-app--scene", on); b.classList.toggle("bg-app--felt", !on);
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
    focusTV($("c4Go"));
  }
  barTitle();
  var B = BG(); if (luxe() && B.toast && B.toast.place) B.toast.place();
}
function barTitle() {
  var e = $("barEyebrow"); if (!e) return;
  var t = paused() ? "Paused" : setupShown() ? (liveGame() ? "Game in progress" : (ui.result ? "Game over" : "New game")) : (!G ? "New game" : G.over ? "Game over" : ui.intro ? "Who goes first?" : "Move " + (G.ply + 1));
  if (e.textContent !== t) e.textContent = t;
}

/* ================= saving ================= */
function pack() { if (!G) return null; return { G: JSON.parse(JSON.stringify(G)), cfg: JSON.parse(JSON.stringify(cfg)), stats: { ms: Math.round(playMs()) } }; }
function save() { if (!G) return; if (G.over) { Saves.del(GAME, "auto"); return; } var pk = pack(); if (pk) Saves.auto(GAME, pk); }
function loadSaved(d) {
  if (!d || !d.G || d.G.id !== "connect4" || d.G.v !== E.VER) throw new Error("not a Connect 4 save");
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
  var d = a && a.data; if (!d || !d.G || d.G.over || d.G.id !== "connect4") return false;
  ui.cont = true; $("resumeBtn").style.display = "block"; $("resumeLabel").textContent = "Continue";
  $("resumeSub").textContent = "Move " + ((+d.G.ply || 0) + 1) + " · " + shortName(versionOf(d.G.o && d.G.o.version)) + (Saves.when && a.ts ? " · " + Saves.when(a.ts) : "");
  syncStart(); return true;
}
// the new game is set before the board shows, so the old game never flashes back
$("startBtn").addEventListener("click", function () { Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function resetTransient() {
  ui.cpuRun = false; ui.thinking = -1; ui.cpuGhost = null; ui.sel = -1; ui.pre = false; ui.mode = "drop"; ui.holdFrom = -1; ui.evText = ""; ui.say = null; ui.hint = null; ui.turnKey = "";
  ui.log = []; ui.lastCol = [-1, -1]; ui.humanActed = false; ui.skipIntro = false; clearTimeout(ui.sayT);
  var sy = $("c4Say"); if (sy) sy.textContent = "";   /* the last game's speech line must not survive into the next game */
}
function startGame(prev) {
  gen++; clearTimeout(timer); busy = false; intent = []; resetTransient();
  var names = seatNames(), players = cfg.seats.map(function (w, i) { var h = w === "p"; return { name: names[i], human: h, skill: h ? null : cfg.skill, color: i ? "yellow" : "red" }; });
  G = E.newGame(curOpts(), players, null, prev || null);
  stats = { ms: 0 }; clock0 = 0; ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=recId(); ui.intro = true;
  startUI(); save();
}
function startUI() { Sound.music(GAME); buildBoard(); }
function buildBoard() { board.build({ W: G.W, H: G.H, fix: G.fix }); disp = { hand: G.hand.slice(), kept: G.kept.slice(), cur: G.cur, ply: G.ply }; }

/* ================= the board: layout, the whole redraw from G ================= */
function layoutPage() {
  var bar = document.querySelector(".bg-topbar"); if (bar) { var h = bar.getBoundingClientRect().height; if (h > 0) document.documentElement.style.setProperty("--c4-barh", Math.round(h) + "px"); }
  if (G && board && !setupShown()) board.layout($("c4Area"));
}
function sync() {
  if (!G || !board) return;
  layoutPage();
  if (board.W !== G.W || board.H !== G.H || JSON.stringify(board.fix) !== JSON.stringify(G.fix)) buildBoard();
  var last = (G.last && (G.last.kind === "drop" || G.last.kind === "put")) ? { c: G.last.c, r: G.last.r } : null;
  board.render(G.col, last);
  if (G.over && G.lines && G.lines.length) {
    var seen = {}, cells = []; G.lines.forEach(function (l) { l.forEach(function (p) { var k = p[0] + "," + p[1]; if (!seen[k]) { seen[k] = 1; cells.push(p); } }); }); board.showWin(cells);
  }
  disp.hand = G.hand.slice(); disp.kept = G.kept.slice(); disp.cur = G.cur; disp.ply = G.ply;
  ui.holdFrom = (G.phase === "put" && G.hold) ? G.hold.c : -1;
  ui.log = G.log.filter(function (x) { return !(G.over && (x.k === "win" || x.k === "draw")); }).slice(-3).map(function (x) { return x.t; }); ui.evText = "";
  syncControls(); renderLog();
}
var rafT = 0;
function relayout() { if (rafT) return; rafT = requestAnimationFrame(function () { rafT = 0; if (G && !setupShown()) layoutPage(); }); }
if (window.ResizeObserver) { try { new ResizeObserver(relayout).observe($("c4Area")); } catch (e) { } }
window.addEventListener("resize", relayout);
window.addEventListener("orientationchange", function () { setTimeout(relayout, 120); });

/* ================= the controls: modes, Drop, status, turn line ================= */
function legalMoves() { return (G && !G.over) ? E.legal(G, G.cur) : []; }
function avail() { var a = { drop: false, pop: false, swap: false }; legalMoves().forEach(function (m) { a[m.t] = true; }); return a; }
function legalCols(mode) { var t = mode === "pop" ? "pop" : "drop", out = []; legalMoves().forEach(function (m) { if (m.t === t) out.push(m.c); }); return out; }
function looseDropCols() { var out = [], c; for (c = 0; c < G.W; c++) if (!E.isFixed(G, c) && !E.columnFull(G, c)) out.push(c); return out; }
function humanToAct() { return !!(G && !G.over && !ui.intro && !busy && !paused() && isHuman(G.cur)); }
function nearest(cols, t) { var b = -1, bd = 1e9; cols.forEach(function (c) { var d = Math.abs(c - t); if (d < bd) { bd = d; b = c; } }); return b; }
function needModes() { return !!(G && G.o.version !== "pop10" && (G.o.pop || G.o.swap)); }
function turnKey() { return gen + ":" + G.ply + ":" + G.cur + ":" + G.phase; }
function ensureTurn() {
  var k = turnKey(), fresh = k !== ui.turnKey; ui.turnKey = k;
  var a = avail();
  if (fresh) ui.mode = a.drop ? "drop" : a.pop ? "pop" : a.swap ? "swap" : "drop";
  else if (!a[ui.mode]) ui.mode = a.drop ? "drop" : a.pop ? "pop" : a.swap ? "swap" : "drop";
  if (ui.mode === "swap") { ui.sel = -1; return; }
  var cols = legalCols(ui.mode);
  if (fresh && ui.ptr !== "key" && !ui.pre) ui.sel = -1;   // a touch or a mouse starts each turn with nothing picked; the keyboard and the remote start on a column
  if (fresh) ui.pre = false;
  if (cols.indexOf(ui.sel) < 0) {
    if (ui.ptr === "key" && cols.length) { var from = ui.lastCol[G.cur] >= 0 ? ui.lastCol[G.cur] : (G.W - 1) / 2; ui.sel = nearest(cols, from); }
    else ui.sel = -1;
  }
}
function modeLabel(m) { return m === "pop" ? "Pop" : m === "swap" ? "Swap" : G.phase === "put" ? "Put back" : "Drop"; }
function renderModes(act) {
  var box = $("c4Modes"), need = needModes();
  box.hidden = !need; if (!need) return;
  if (ui.modesFor !== gen) {
    ui.modesFor = gen;
    var ms = ["drop"]; if (G.o.pop) ms.push("pop"); if (G.o.swap) ms.push("swap");
    box.innerHTML = ms.map(function (m) { return '<button type="button" data-m="' + m + '" aria-pressed="false">' + modeLabel(m) + "</button>"; }).join("");
    box.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.m); }); });
  }
  var a = act ? avail() : { drop: false, pop: false, swap: false };
  box.querySelectorAll("button").forEach(function (b) {
    var m = b.dataset.m, on = act && ui.mode === m, off = !a[m];
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-disabled", String(off)); b.textContent = modeLabel(m);
  });
}
function setMode(m) {
  if (!humanToAct()) return; var a = avail(); if (!a[m]) { Sound.sfx("bump"); return; }
  if (ui.mode === m) return;
  ui.mode = m; Sound.sfx("click");
  if (m === "swap") ui.sel = -1;
  else { var cols = legalCols(m); if (cols.indexOf(ui.sel) < 0) ui.sel = (ui.ptr !== "touch" && cols.length) ? nearest(cols, ui.sel >= 0 ? ui.sel : (G.W - 1) / 2) : -1; }
  syncControls();
}
function goText(act) {
  if (!G) return { l: "Drop", on: false };
  if (G.over) return { l: "Game over", on: false };
  if (ui.intro) return { l: "Get ready", on: false };
  if (!act) return { l: busy ? "Wait" : isHuman(G.cur) ? "Wait" : "Waiting for " + nm(G.cur), on: false };
  var n = ui.sel + 1;
  if (ui.mode === "swap") return { l: "Swap sides", on: true };
  if (ui.mode === "pop") return ui.sel >= 0 ? { l: "Pop column " + n, on: true } : { l: "Pick a disc to pop", on: false };
  if (G.phase === "put") return ui.sel >= 0 ? { l: "Put back in column " + n, on: true } : { l: "Pick a column", on: false };
  return ui.sel >= 0 ? { l: "Drop in column " + n, on: true } : { l: "Pick a column", on: false };
}
function renderGo(act) {
  var t = goText(act), b = $("c4Go");
  $("c4GoL").textContent = t.l; $("c4GoS").textContent = "";
  b.setAttribute("aria-disabled", String(!t.on));
  ["c4Left", "c4Right"].forEach(function (id) { $(id).setAttribute("aria-disabled", String(!(act && ui.mode !== "swap"))); });
  $("hintOk").textContent = act ? (ui.mode === "pop" ? "Pop" : ui.mode === "swap" ? "Swap" : G.phase === "put" ? "Put back" : "Drop") : "Wait";
  $("hintOk").parentNode.hidden = !!G.over;
}
function prompt() {
  var s = G.cur, who = hotSeat() ? nm(s) + ": " : "", tv = onTV() || ui.ptr === "key", base, n = ui.sel + 1;
  if (ui.mode === "swap") base = "swap sides, or choose Drop and move as usual";
  else if (ui.mode === "pop") base = tv ? "choose one of your glowing bottom discs with the left and right keys, then OK pops it" : ui.sel >= 0 ? "column " + n + " is picked: tap Pop, or tap the same column again" : "tap one of your glowing bottom discs to pick it";
  else {
    var put = G.phase === "put", fill = G.phase === "fill", what = put ? (onlyHome() ? "the only free space is the column it came from: put the disc back there" : "put the disc back in a different column") : fill ? "fill the grid, dropping in a column with the fewest discs" : "drop a disc";
    if (tv) base = what + ": left and right choose a column, OK drops";
    else if (ui.ptr === "mouse") base = what + ": click a column";
    else if (cfg.tapOnce) base = what + ": tap a column";
    else base = ui.sel >= 0 ? "column " + n + " is picked: tap Drop, or tap the same column again" : what + ": tap a column to pick it";
  }
  return cap(who + base) + ".";
}
function resultLine() {
  var w = G.winner;
  if (w < 0) return { full: "The grid is full: a draw.", repeat: "The same position came up three times: a draw.", stuck: "Nobody can move: a draw.", cap: "The move limit was reached: a draw." }[G.why] || "A draw.";
  if (G.why === "keep") return nm(w) + vb(w, " keep ", " keeps ") + G.kept[w] + " discs and" + vb(w, " win!", " wins!");
  if (G.why === "stuck" || G.why === "cap") return nm(w) + " kept the most discs" + (G.why === "cap" ? " when the limit was reached" : "") + " and" + vb(w, " win.", " wins.");
  return nm(w) + vb(w, " connect ", " connects ") + (NUM[G.k] || G.k) + " and" + vb(w, " win!", " wins!");
}
function renderStatus() {
  var el = $("c4Stat"); if (!el) return;
  if (!G) { el.textContent = ""; return; }
  var html = "", hintOn = ui.hint && Date.now() < ui.hint.until;
  if (G.over) html = esc(resultLine());
  else if (ui.intro) html = "Deciding who goes first";
  else if (paused()) html = "Paused: open the game again to carry on.";
  else if (hintOn) html = esc(ui.hint.t);
  else if (ui.cpuGhost) html = esc(nm(G.cur) + " picks column " + (ui.cpuGhost.c + 1) + (ui.cpuGhost.kind === "pop" ? " and pops it" : G.phase === "put" ? " to put the disc back" : "") + ".");
  else if (ui.thinking >= 0) html = esc(nm(ui.thinking) + (G.phase === "pop" ? " is choosing a disc to pop" : " is thinking")) + '<span class="c4-dots"></span>' + (intent.length ? esc(" Your move is lined up.") : "");
  else if (busy) html = esc(ui.evText || "");
  else if (isHuman(G.cur)) html = esc(prompt());
  else html = esc(nm(G.cur) + " is next.");
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function hint(t, ms) { ui.hint = { t: t, until: Date.now() + (ms || 2400) }; renderStatus(); setTimeout(renderStatus, (ms || 2400) + 60); }
function bump() { Sound.sfx("bump"); }
function turnLine(s) { return you(s) ? "Your turn" : nm(s) + "'s turn"; }
function renderTurn() {
  var t = $("c4TurnT"), sw = $("c4Sw"); if (!G) { t.textContent = ""; return; }
  var s = G.over ? (G.winner >= 0 ? G.winner : G.cur) : disp.cur;
  sw.className = "c4-sw " + (s ? "is-y" : "is-r");
  t.textContent = G.over ? (G.winner >= 0 ? nm(G.winner) + vb(G.winner, " win", " wins") : "A draw") : ui.intro ? "Who goes first?" : turnLine(disp.cur);
  sw.style.visibility = G.over && G.winner < 0 ? "hidden" : "";
}
function metaOf(s) {
  if (G.over) return G.winner < 0 ? "Draw" : G.winner === s ? "Winner" : "";
  if (ui.thinking === s) return 'thinking<span class="c4-dots"></span>';
  if (G.o.version === "pop10") return G.phase === "fill" ? disp.hand[s] + " to place" : "kept " + disp.kept[s] + " of " + G.o.target;
  return disp.hand[s] + (disp.hand[s] === 1 ? " disc left" : " discs left");
}
function renderStand() {
  var ul = $("c4Stand"); if (!ul) return;
  if (!G) { ul.innerHTML = ""; return; }
  var h = G.players.map(function (p, s) {
    var turn = !G.over && !ui.intro && disp.cur === s;
    return '<li class="bg-player c4-pl' + (turn ? " is-turn" : "") + '" data-seat="' + tokSeat(s) + '" data-s="' + s + '"><span class="bg-token" data-seat="' + tokSeat(s) + '" aria-hidden="true">' + esc(initials(p.name)) + "</span>" +
      '<span class="bg-player__txt"><span class="bg-player__name">' + esc(p.name) + '</span><span class="bg-player__meta">' + metaOf(s) + "</span></span>" + (p.human ? "" : '<span class="bg-player__cpu" title="Computer">' + icon("cpu") + "</span>") + "</li>";
  }).join("");
  if (ul._h !== h) { ul._h = h; ul.innerHTML = h; }
}
function renderChips() {
  if (!G) return;
  $("c4Ver").textContent = shortName(versionOf(G.o.version));
  $("c4Rule").textContent = G.W + " x " + G.H + " · connect " + G.k;
  $("c4Move").textContent = G.o.version === "pop10" ? "First to keep " + G.o.target : "Move " + (disp.ply + 1);
}
/* the engine's log is written for a named player ("Mia drops ..."): the lone person's name is "You", so the verb is fixed ("You drop ...") */
var YOU = { starts: "start", drops: "drop", puts: "put", pops: "pop", keeps: "keep", swaps: "swap", connects: "connect", wins: "win", has: "have", passes: "pass" };
function youFix(t) {
  t = String(t); if (t.indexOf("You ") !== 0) return t;
  return t.replace(/^You (\w+)/, function (m, v) { return "You " + (YOU[v] || v); }).replace(/ and (wins|passes)\b/g, function (m, v) { return " and " + YOU[v]; });
}
function renderLog() {
  var ol = $("c4Log"); if (!ol) return;
  ol.innerHTML = ui.log.slice(-3).map(function (t) { return "<li>" + esc(youFix(t)) + "</li>"; }).join("");
}
function pushLog(t) { ui.log.push(t); if (ui.log.length > 6) ui.log.shift(); renderLog(); }
function renderSay() { var el = $("c4Say"); el.textContent = ui.say ? nm(ui.say.s) + ": " + ui.say.t : ""; }
function say(s, t) { ui.say = { s: s, t: t }; renderSay(); clearTimeout(ui.sayT); ui.sayT = setTimeout(function () { ui.say = null; renderSay(); }, Math.max(3200, dl(4200))); }
function showSel() {
  if (!G || !board) return;
  if (setupShown() || G.over || ui.intro) { board.setGhost(null); return; }
  if (ui.cpuGhost) { board.setGhost(ui.cpuGhost.s, ui.cpuGhost.c, ui.cpuGhost.kind === "pop" ? "pop" : "drop"); return; }
  if (busy) { board.setGhost(null); return; }
  var s = G.cur;
  if (isHuman(s) && !paused() && ui.mode !== "swap" && ui.sel >= 0) board.setGhost(s, ui.sel, ui.mode === "pop" ? "pop" : "drop"); else board.setGhost(null);
  if (G.phase === "put" && G.hold) board.setHeld(G.cur, G.hold.c); else board.setHeld(null, -1);
}
function markPoppable() {
  board.setCan([]);
  if (!G || G.over || ui.intro || busy || !humanToAct() || ui.mode !== "pop") return;
  board.setCan(legalCols("pop"));
}
function syncControls() {
  if (!G || !board) return;
  barTitle();
  var act = humanToAct();
  if (act) ensureTurn();
  renderModes(act); renderGo(act); renderStatus(); renderTurn(); renderStand(); renderChips(); showSel(); markPoppable();
  if (act && onTV()) { var a = document.activeElement; if (!a || a === document.body) focusTV($("c4Go")); }
}

/* ================= input: picking a column, the Drop button, keys, the mouse ================= */
/* Pop 10: after a pop from a full grid the only free cell can be the one just emptied: the engine then lets the disc go back there */
function onlyHome() { var l = G.phase === "put" && G.hold ? legalCols("drop") : []; return l.length === 1 && l[0] === G.hold.c; }
function whyNot(c, mode) {
  if (G.fix && G.fix.indexOf(c) >= 0) return "The golden columns are fixed: use one of the " + (G.W - G.fix.length) + " in the middle.";
  if (mode === "pop") return "Pop one of your own discs from the bottom row: yours glow.";
  if (G.phase === "fill") return "Fill the grid one row at a time: use a column with the fewest discs.";
  if (G.phase === "put") return onlyHome() ? "Put the disc back where it came from." : "Put the disc back in a different column.";
  if (E.columnFull(G, c)) return "Column " + (c + 1) + " is full.";
  return "You can't drop there.";
}
function onPick(c, type) {
  if (!G || G.over || ui.intro || setupShown() || paused() || !anyHuman()) return;
  if (now() - ui.confirmAt < 300) return;   // a double tap right after the move just made
  var act = humanToAct();
  ui.ptr = type === "touch" ? "touch" : "mouse";
  var mode = act ? ui.mode : "drop";
  if (mode === "swap") { hint("Choose Drop to play a disc, or press Swap sides."); return; }
  var cols = act ? legalCols(mode) : looseDropCols();
  if (cols.indexOf(c) < 0) { bump(); hint(whyNot(c, mode)); return; }
  if (type === "touch" && !cfg.tapOnce) {
    if (ui.sel === c && now() - ui.selAt > 250) { humanGo(); return; }
    if (ui.sel !== c) { ui.sel = c; ui.selAt = now(); ui.pre = !act; Sound.sfx("tick"); syncControls(); }
    return;
  }
  ui.sel = c; ui.selAt = now(); humanGo();
}
function humanGo() {
  if (!G || G.over || ui.intro || setupShown() || paused() || !anyHuman()) return false;
  var act = humanToAct(), mode = act ? ui.mode : "drop", mv;
  if (mode === "swap") { if (!act) return false; mv = { t: "swap" }; }
  else {
    var c = ui.sel, cols = act ? legalCols(mode) : looseDropCols();
    if (cols.indexOf(c) < 0) { bump(); hint(c < 0 ? (mode === "pop" ? "Pick one of your discs first." : "Pick a column first.") : whyNot(c, mode)); return false; }
    mv = { t: mode === "pop" ? "pop" : "drop", c: c };
  }
  ui.confirmAt = now(); ui.humanActed = true;
  if (!act) { intent = [mv]; ui.sel = -1; ui.pre = false; syncControls(); return true; }
  var s = G.cur; if (mv.c != null) ui.lastCol[s] = mv.c;
  ui.sel = -1; ui.hint = null;
  play(Object.assign({ s: s }, mv));
  return true;
}
function stepSel(dir) {
  if (!humanToAct() || ui.mode === "swap") return false;
  var cols = legalCols(ui.mode); if (!cols.length) return false;
  var c = ui.sel;
  if (c < 0) c = nearest(cols, (G.W - 1) / 2);
  else { var nx = c + dir; while (nx >= 0 && nx < G.W && cols.indexOf(nx) < 0) nx += dir; if (nx < 0 || nx >= G.W) { bump(); return true; } c = nx; }
  ui.sel = c; ui.selAt = now(); Sound.sfx("tick"); syncControls(); return true;
}
$("c4Go").addEventListener("click", function () {
  if ($("c4Go").getAttribute("aria-disabled") === "true") { if (humanToAct()) { bump(); hint(ui.mode === "pop" ? "Pick one of your discs first." : "Pick a column first."); } return; }
  humanGo();
});
$("c4Left").addEventListener("click", function () { ui.ptr = "touch"; if ($("c4Left").getAttribute("aria-disabled") !== "true") stepSel(-1); });
$("c4Right").addEventListener("click", function () { ui.ptr = "touch"; if ($("c4Right").getAttribute("aria-disabled") !== "true") stepSel(1); });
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
/* the keyboard and the remote: Left / Right move the ghost, 1..9 pick a column, OK / Enter drops (a focused control keeps its own OK) */
window.addEventListener("keydown", function (e) {
  if (!G || setupShown() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key, a = document.activeElement, free = !a || a === document.body || a === $("c4Go") || a === $("c4Left") || a === $("c4Right") || a.id === "c4Hit";
  var left = k === "ArrowLeft" || e.keyCode === 21, right = k === "ArrowRight" || e.keyCode === 22;
  if ((left || right) && free) { e.preventDefault(); e.stopPropagation(); ui.ptr = "key"; stepSel(left ? -1 : 1); return; }
  if (/^[1-9]$/.test(k) && free && !e.shiftKey) {
    var c = +k - 1; if (c < G.W && humanToAct() && ui.mode !== "swap") { e.preventDefault(); e.stopPropagation(); ui.ptr = "key"; if (legalCols(ui.mode).indexOf(c) >= 0) { ui.sel = c; ui.selAt = now(); Sound.sfx("tick"); syncControls(); } else { bump(); hint(whyNot(c, ui.mode)); } return; }
  }
  if ((isOk(e) || k === " ") && !e.repeat && !ctlUnder()) {
    if (!anyHuman()) return;
    e.preventDefault(); e.stopPropagation(); humanGo();
  }
}, true);
board = PB.create($("c4Frame"), {
  sp: sp, calm: calm, sfx: function (n) { try { Sound.sfx(n); } catch (e) { } }, wait: function (ms) { return sleep(ms); },
  tokenRect: function (s) { var el = $("c4Stand").querySelector('[data-s="' + s + '"] .bg-token'); return el ? el.getBoundingClientRect() : null; }
});
board.onPick(onPick);
board.onHover(function (c) {
  if (c < 0 || ui.ptr === "touch" || !humanToAct() || ui.mode === "swap") return;
  if (legalCols(ui.mode).indexOf(c) >= 0 && ui.sel !== c) { ui.ptr = "mouse"; ui.sel = c; showSel(); renderGo(true); renderStatus(); }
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
function sameMove(a, b) { return a && b && a.t === b.t && a.c === b.c; }
function pickCpu(s) {
  var m = null, L = E.legal(G, s);
  try { if (BR && BR.decide) m = BR.decide(G, s); } catch (e) { m = null; }
  if (m && L.some(function (x) { return sameMove(x, m); })) return m;
  return E.defaultMove(G, s, { plain: true });
}
function takeIntent() {
  if (!intent.length) return null;
  var mv = intent.shift(), L = E.legal(G, G.cur);
  if (L.some(function (x) { return sameMove(x, mv); })) return Object.assign({ s: G.cur }, mv);
  bump(); hint(mv.c != null ? "Your queued move in column " + (mv.c + 1) + " is no longer possible." : "Your queued move is no longer possible.");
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
    ui.thinking = s; ui.cpuGhost = null; syncControls();
    var f = speedFactor(), tf = thinkOf(s), quick = ui.humanActed ? 0.8 : 1; ui.humanActed = false;
    await sleep(Math.round(260 * f)); if (my !== gen) return;
    var t0 = now(), m = pickCpu(s), dt = now() - t0;   // the search runs after the indicator has painted
    await sleep(Math.max(0, Math.round(820 * tf * f * quick) - dt - Math.round(260 * f))); if (my !== gen) return;
    await whilePaused(my); if (my !== gen) return;
    if (!m) { ui.cpuRun = false; ui.thinking = -1; return; }
    ui.thinking = -1;
    if (m.t === "drop" || m.t === "pop") { ui.cpuGhost = { s: s, c: m.c, kind: m.t }; syncControls(); await sleep(Math.round((m.t === "pop" ? 480 : 420) * f)); if (my !== gen) return; await whilePaused(my); if (my !== gen) return; }
    ui.cpuGhost = null; ui.cpuRun = false;
    play(m);
  } catch (err) { ui.cpuRun = false; ui.thinking = -1; ui.cpuGhost = null; try { console.error(err); } catch (x) { } }
}
/* the calibration: scale the Brain's node budgets once so Expert never freezes a slow TV (one short benchmark, as the Party game does) */
function calibrate() {
  if (ui.scaled) return; ui.scaled = true;
  try {
    if (!BR || !BR.search || !BR.setScale) return;
    var G0 = E.newGame({}, [{ name: "a", human: true }, { name: "b", human: true }], 1);
    BR.search(G0, { depth: 6, nodes: 4000 });
    var t0 = now(); BR.search(G0, { depth: 12, nodes: 30000 }); var ms = now() - t0, ratio = 40 / Math.max(1, ms);
    BR.setScale(ratio >= 0.75 ? 1 : clamp(ratio, 0.25, 1));
  } catch (e) { }
}

/* ================= playing a move and showing it ================= */
function evText(e) {
  switch (e.e) {
    case "drop": return nm(e.s) + " dropped a disc in column " + (e.c + 1) + ".";
    case "put": return nm(e.s) + " put the disc back in column " + (e.c + 1) + ".";
    case "pop": return nm(e.s) + " popped a disc out of column " + (e.c + 1) + ".";
    case "keep": return nm(e.s) + " kept it (" + e.n + " of " + G.o.target + ").";
    case "swap": return nm(e.s) + " swapped: took over the first disc.";
    case "pass": return nm(e.s) + " had nothing to do and passed.";
    default: return "";
  }
}
async function play(m) {
  if (!G || busy || G.over) return false;
  var my = gen;
  busy = true; clearTimeout(timer); ui.cpuGhost = null; ui.thinking = -1; ui.hint = null; board.setGhost(null);
  var r = E.apply(G, m);
  if (!r.ok) {
    busy = false;
    if (!isHuman(m.s)) { var d = E.defaultMove(G, m.s, { plain: true }); if (d && JSON.stringify(d) !== JSON.stringify(m)) return play(d); }
    else { bump(); hint(r.msg || "That move is not allowed."); }
    drive(); return false;
  }
  var sp0 = null; try { sp0 = BR && BR.react ? BR.react(G, r.ev) : null; } catch (x) { sp0 = null; }
  save();
  try { for (var i = 0; i < r.ev.length; i++) { if (my !== gen) return true; await animEvent(my, r.ev[i], r.ev[i + 1]); } }
  catch (err) { try { console.error(err); } catch (x) { } }
  if (my !== gen) return true;
  busy = false;
  if (sp0 && sp0.text) say(sp0.s, sp0.text);
  sync();
  drive();
  return true;
}
async function animEvent(my, e, nx) {
  switch (e.e) {
    case "drop": case "put": {
      var from = e.e === "put" ? ui.holdFrom : null; board.setHeld(null, -1); ui.holdFrom = -1;
      ui.evText = (e.e === "put" ? "Putting the disc back in column " : "Dropping in column ") + (e.c + 1) + "."; renderStatus();
      await board.animDrop(e.s, e.c, e.r, from);
      if (my !== gen) return;
      if (e.e === "drop") disp.hand[e.s]--;
      board.markLast(e.c, e.r); disp.ply++; pushLog(evText(e)); renderStand(); renderChips();
      return;
    }
    case "pop": {
      var keep = !!(nx && nx.e === "keep");
      board.setHeld(null, -1); ui.evText = "Popping column " + (e.c + 1) + "."; renderStatus(); Sound.sfx("discard");
      await board.animPop(e.s, e.c, keep);
      if (my !== gen) return;
      if (G.o.version !== "pop10") disp.hand[e.s]++;
      disp.ply++; pushLog(evText(e)); renderStand(); renderChips();
      if (!keep && G.o.version === "pop10" && G.phase === "put" && G.hold) { ui.holdFrom = e.c; board.setHeld(e.s, e.c); }
      return;
    }
    case "keep": {
      disp.kept[e.s] = e.n; Sound.sfx("coin"); pushLog(evText(e)); renderStand();
      await sleep(dl(240)); return;
    }
    case "swap": {
      ui.evText = "Swapping sides."; renderStatus(); banner(nm(e.s) + vb(e.s, " swap", " swaps"), "takes over the first disc", dl(1500), "");
      await board.animSwap(); if (my !== gen) return;
      disp.hand.reverse(); disp.ply++; Sound.sfx("coin"); pushLog(evText(e)); renderStand(); renderChips();
      await sleep(dl(300)); return;
    }
    case "pass": {
      banner(nm(e.s) + vb(e.s, " pass", " passes"), "nothing to do", dl(1500), "calm"); pushLog(evText(e)); await sleep(dl(700)); return;
    }
    case "turn": { disp.cur = e.s; renderStand(); renderTurn(); return; }
    case "win": {
      if (e.cells && e.cells.length) board.showWin(e.cells);
      var ttl, sb = nm(e.s) + vb(e.s, " win", " wins") + " the game";
      if (e.why === "keep") { ttl = nm(e.s) + vb(e.s, " keep ", " keeps ") + G.kept[e.s] + " discs"; sb = "and" + vb(e.s, " win", " wins") + " the game"; }
      else if (e.why === "four") { ttl = cap(NUM[G.k] || G.k) + " in a row!"; if (e.both) sb = "a double: the player who pops wins"; }
      else { ttl = nm(e.s) + vb(e.s, " win", " wins"); sb = "the most discs kept"; }
      banner(ttl, sb, dl(2200), "win");
      return;
    }
    case "draw": {
      Sound.sfx("bell");
      banner("A draw", ({ full: "The grid is full", repeat: "The same position three times", stuck: "Nobody can move", cap: "The move limit was reached" })[e.why] || "", dl(2200), "calm");
      return;
    }
    default: return;
  }
}
async function banner(title, sub, ms, kind) {
  var b = $("c4Banner"), tok = ++bannerTok;
  if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; }
  $("c4BannerT").textContent = title; $("c4BannerS").textContent = sub || "";
  b.className = "c4-banner is-on" + (kind ? " is-" + kind : "");
  if (!reduced() && !calm() && b.animate) {
    try {
      var a = b.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "scale(1.04)", offset: .16 }, { opacity: 1, transform: "scale(1)", offset: .26 }, { opacity: 1, transform: "scale(1)", offset: .84 }, { opacity: 0, transform: "scale(.96)" }], { duration: ms, easing: "ease-out" });
      b._a = a; await a.finished;
    } catch (e) { if (tok !== bannerTok) return; await sleep(ms); }
  } else await sleep(ms);
  if (tok === bannerTok) { b.classList.remove("is-on"); b._a = null; }
}
function clearBanner() { bannerTok++; var b = $("c4Banner"); if (b._a) { try { b._a.cancel(); } catch (e) { } b._a = null; } b.classList.remove("is-on"); }

/* ================= the start: who goes first, then the moves ================= */
document.addEventListener("bgui:firstplayer", function (e) { if (e.detail && e.detail.open === false) ui.fpClosedAt = Date.now(); });
document.addEventListener("click", function (e) {   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if (!ui.fpClosedAt || Date.now() - ui.fpClosedAt > 450) return;
  var t = e.target && e.target.closest ? e.target.closest("#menuBtn, #homeBtn, #c4Go, #c4Left, #c4Right, #c4Modes button, .c4-hit") : null;
  if (t) { e.preventDefault(); e.stopPropagation(); }
}, true);
async function coinShow(f) {
  var B = BG();
  var rounds = f.rounds.map(function (r) { var vals = {}; r.who.forEach(function (x, i) { vals[x] = r.vals[i]; }); return { who: r.who.slice(), vals: vals, top: r.who.filter(function (x, i) { return r.vals[i] === r.top; }) }; });
  return B.firstPlayer({ mode: "flip", layout: "peek", eyebrow: "Who goes first?", title: "Flip a coin for the first turn",
    players: G.players.map(function (p, s) { return { name: p.name, seat: tokSeat(s), token: initials(p.name) }; }), rounds: rounds, winner: f.winner,
    face: function (v) { return '<span class="c4-coin">' + (v === 2 ? "Heads" : "Tails") + "</span>"; }, label: function (v) { return v === 2 ? "Heads goes first" : "Tails"; },
    result: function (w) { return { title: nm(w) + vb(w, " go first", " goes first"), sub: f.why }; } });
}
async function intro(my) {
  ui.intro = true; await sleep(30);
  if (my !== gen || !G) return;
  layoutPage(); sync(); renderTurn();
  if (G.players.some(function (p) { return !p.human && (p.skill === "hard" || p.skill === "expert"); })) calibrate();
  var B = BG(), f = E.firstPlayer(G);
  if (f.mode === "coin" && B && B.firstPlayer && luxe()) {
    try { await coinShow(f); } catch (e) { }
    if (my !== gen || !G) return;
    ui.intro = false; sync(); drive(); return;
  }
  ui.intro = false;
  var full = G.o.version === "pop10" && G.o.fill === "auto";
  banner(full ? "The grid is full" : nm(f.winner) + vb(f.winner, " go first", " goes first"), full ? nm(G.cur) + vb(G.cur, " pop first", " pops first") : ({ decide: "The first seat starts, then you take turns.", youngest: "The youngest player starts.", alternate: "You take turns starting.", loser: "The loser of the last game starts." })[f.rule] || "", dl(2200), full ? "calm" : "");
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
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:draw?"Draw":r.win?(G.why==="keep"?"Kept "+G.kept[r.s]:G.why==="four"?"Connected "+({3:"three",4:"four",5:"five",6:"six"}[G.k]||G.k):"Won"):(G.o.version==="pop10"?"Kept "+G.kept[r.s]:"Best line "+r.best)}; })});
  }catch(e){}
}
function finishGame() {
  if (ui.finished === gen) return; ui.finished = gen; recordGame();
  try { if (BR && BR.finish) BR.finish(G); } catch (e) { }
  Saves.del(GAME, "auto"); clockOff(); ui.cpuRun = false; ui.thinking = -1; ui.cpuGhost = null;
  var hw = G.winner >= 0 && isHuman(G.winner);
  Sound.sfx(G.winner < 0 ? "bell" : (hw || !anyHuman()) ? "win" : "lose");
  syncControls();
  var my = gen;
  setTimeout(function () { if (my !== gen) return; if (setupShown()) { menuResult(); return; } openWin(); }, dl(1700));
}
function whyText() {
  var w = G.winner;
  if (w < 0) return resultLine();
  if (G.why === "keep") return nm(w) + vb(w, " kept ", " kept ") + G.kept[w] + " discs and" + vb(w, " win", " wins") + ".";
  if (G.why === "stuck" || G.why === "cap") return resultLine();
  return nm(w) + vb(w, " connected ", " connected ") + (NUM[G.k] || G.k) + " in a row.";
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
    return '<li class="' + (place === 1 ? "is-lead" : "") + '"><span class="c4-fr">' + place + '</span><span class="bg-token" data-seat="' + tokSeat(r.s) + '" aria-hidden="true">' + esc(initials(r.name)) + '</span><span class="c4-fn">' + esc(r.name) + '</span><span class="c4-fc">' +
      (G.o.version === "pop10" ? "kept " + r.kept : "line of " + r.best) + "</span></li>";
  }).join("");
  var best = Math.max(E.longestRun(G, 0), E.longestRun(G, 1)), pops = G.players[0].st.pops + G.players[1].st.pops;
  $("winStats").innerHTML = '<li class="bg-stat"><b>' + G.ply + "</b><span>moves</span></li>" + '<li class="bg-stat"><b>' + fmtTime(ms) + "</b><span>time</span></li>" +
    '<li class="bg-stat"><b>' + best + "</b><span>longest line</span></li>" + (G.o.pop ? '<li class="bg-stat"><b>' + pops + "</b><span>" + (pops === 1 ? "pop" : "pops") + "</span></li>" : "");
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
  if (B && B.stage) B.stage(GAME, { frames: "#c4Plate" }); else if (window.Skins && Skins.apply) { try { Skins.apply(GAME); } catch (e) { } }
  if (B && B.back) B.back.on(backStep);
  else window.__tvBack = function () {
    if (window.Sound && Sound.panelOpen && Sound.panelOpen()) { Sound.closePanel(); return "panel"; }
    var r = backStep(); if (r) return r;
    location.href = $("homeBtn").getAttribute("href"); return "hub";
  };
  if (!B || !B.effects) return;
  document.documentElement.classList.add("c4-luxe");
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
window.__connect4 = {
  get G() { return G; }, cfg: cfg, ui: ui, play: play, drive: drive, startGame: startGame, pick: onPick, go: humanGo, setMode: setMode, intent: function () { return intent.slice(); },
  sync: function () { if (!busy && G) sync(); },
  state: function () {
    return { busy: busy, intro: ui.intro, gen: gen, sel: ui.sel, mode: ui.mode, ptr: ui.ptr, thinking: ui.thinking, cpuRun: ui.cpuRun, intent: intent.length, dom: board.dom(), discs: board.discCount(),
      disp: { hand: disp.hand.slice(), kept: disp.kept.slice(), cur: disp.cur, ply: disp.ply }, cs: board.cs, W: board.W, H: board.H, over: !!(G && G.over), winShown: ui.winShown, finished: ui.finished,
      setup: setupShown(), say: ui.say, holdFrom: ui.holdFrom, status: $("c4Stat").textContent, go: $("c4GoL").textContent, goOn: $("c4Go").getAttribute("aria-disabled") !== "true" };
  },
  /* set the position (the engine's own _setBoard keeps its invariants) and let the turn start from it: {cols:["0101",...], cur, phase, kept, hold, first} */
  rig: function (r) {
    if (!G || busy || G.over) return false;
    try { E._setBoard(G, r.cols, { cur: r.cur, phase: r.phase, kept: r.kept, hold: r.hold }); } catch (e) { ui.rigError = String(e); return false; }
    if (r.first != null) G.first = r.first;
    gen++; clearTimeout(timer); resetTransient(); ui.intro = false; clearBanner();
    sync(); save(); drive(); return true;
  },
  skipShow: function () { var B = BG(); ui.skipIntro = true; if (B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()) { B.firstPlayer.skip(); B.firstPlayer.skip(); } clearBanner(); }
};
})();
