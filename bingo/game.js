/* BINGO (75-ball American and 90-ball British): the page controller: setup, the caller, the computers' beat, the person's marking and shouting, Menu, saves, TV and the Victory screen.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the cards / balls / tote board in parts.js, the pure helpers and the drawing in board.js; this file drives them.
   ONE person plays against 1 to 7 computers in REAL TIME (no turns, no hot seat). Seat 0 is YOU; switch seat 1 to Computer and the table is a watch-only DEMO (with a Fast-forward button).
   THE CALLER (this page is the host): a ball every 8 / 5 / 3 seconds (Slow / Normal / Fast; the Fast-forward button and window.__bingoTurbo scale it) on the page's GAME CLOCK (gt), which stops while the game is paused,
   the Menu is open, the tab is hidden or the Victory screen is up. No ball is called while a claim window is open; the window closes 1000 ms after the first valid claim (ties "first": at once).
   INPUT (one rule, written down): tap a number on your card to mark it (an uncalled number is marked too, with a gentle word); BINGO! claims the card shown (the tab / the last card you tapped). If your marks do not show
   the pattern the first press only asks "Not finished yet - call Bingo anyway?" and the second press sends the claim (a false Bingo costs you, see the House rules). Touch: tap. Mouse: click, hover. Keyboard: arrows move
   between squares, Enter or Space marks, B = BINGO!, P = Pause, Escape = back. TV remote (?tv=1): the D-pad moves a focus ring over the squares, the tabs, BINGO!, Pause; OK marks / presses; Back steps back.
   Everything on screen is drawn FROM THE ENGINE'S STATE (E.snapshot): window.__bingo.cardDiff() proves the table equals G. */
(function () {
"use strict";
var BG0 = window.Bingo, E = BG0.Engine, PARTS = BG0.Parts, BP = window.BingoPage, PU = BP.Pure, PB = BP.Board;
function BR() { return BG0.Brain || null; }
var $ = function (id) { return document.getElementById(id); };
var GAME = "bingo", CFGKEY = "bingo_cfg";
function turbo() { var t = +window.__bingoTurbo; return t > 0 ? t : 1; }                 // tests only: scales every pause, animation and call interval
function K() { return turbo() * (ui.ff ? 4 : 1); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function wait(ms) { return sleep(ms / K()); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function BGU() { return window.BGUI || null; }
function luxe() { var B = BGU(); return !!(B && B.sheet && B.effects && document.documentElement.classList.contains("bn-luxe")); }
function onTV() { return document.documentElement.hasAttribute("data-tv"); }
function icon(n) { var B = BGU(); return B && B.icon ? B.icon(n) : ""; }
function calm() { var rm = false; try { rm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { } return rm || document.documentElement.getAttribute("data-effects") === "reduced" || document.hidden; }
function coarse() { try { return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
var plural = PU.plural, joinNames = PU.joinNames, SKILLS = PU.SKILLS, SKILLNAME = PU.SKILLNAME, SEATNO = PU.SEATNO;

/* ================= registration: the new-game hooks ================= */
var GLYPHS = {   // a bingo card, strokes only (24 x 24): a rounded square, a 3 x 3 grid and a daub in the centre
  bingocard: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3.2"/><path d="M3.6 9.2h16.8M3.6 14.8h16.8M9.2 3.6v16.8M14.8 3.6v16.8"/><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/>'
};
var registered = false;
function register() {
  var B = BGU(); if (!B || registered) return; registered = true;
  if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(GAME, "bingocard"); }
  if (B.stage && B.stage.register) B.stage.register(GAME, { motifs: ["bingocard", "star", "bingocard", "dice"] });
}

/* ================= state ================= */
function defaults() { return { version: "us75", over: {}, n: 4, you: true, skills: ["medium", "medium", "medium", "medium", "medium", "medium", "medium", "medium"], speed: "normal" }; }
var cfg = defaults();
var G = null, T = null, inp = PU.newInput(), plan = {}, cpuDirty = true, gen = 0, gt = 0, lastReal = 0, pkTick = 0;
var ui = { cont: false, rulesOpen: false, fxBusy: 0, fxChain: Promise.resolve(), epoch: 0, say: {}, sayT: {}, act: {}, note: null, rvDone: null, rvKind: "", ff: false, finished: -1, winShown: -1, result: false, ptr: "mouse",
  manualPause: false, wide: false, short: false, claimers: [], lastWin: null, balls: 0, mismatch: 0, mmText: "", names: [], ball: 0, banT: 0, loopOn: true, hintShown: "", lastFit: "" };
var counters = { calls: 0, taps: 0, daubs: 0, claims: 0, falses: 0, wins: 0, cpuMoves: 0, errors: 0, saves: 0, deals: 0, toolate: 0 };
var stats = { ms: 0 }, clock0 = 0, nameUI = null, saveT = 0;

function loadCfg() { try { var s = JSON.parse(localStorage.getItem(CFGKEY) || "null"); if (s && typeof s === "object") applyCfg(s); } catch (e) { } }
function saveCfg() { try { localStorage.setItem(CFGKEY, JSON.stringify(cfg)); } catch (e) { } }
function normSpeed(v) { return v === "slow" || v === "fast" ? v : "normal"; }
function versionOf(id) { return E.VERSIONS.filter(function (v) { return v.id === id; })[0] || E.VERSIONS[0]; }
function applyCfg(s) {
  var d = defaults(), i;
  cfg.version = versionOf(s.version).id; cfg.over = (s.over && typeof s.over === "object") ? JSON.parse(JSON.stringify(s.over)) : {};
  cfg.n = clamp(+s.n | 0 || d.n, E.MINP, E.MAXP); cfg.you = s.you !== false;
  for (i = 0; i < 8; i++) cfg.skills[i] = (s.skills && SKILLS.indexOf(s.skills[i]) >= 0) ? s.skills[i] : d.skills[i];
  cfg.speed = normSpeed(s.speed);
}
function rawOpts() { var x = {}, k; for (k in cfg.over) x[k] = cfg.over[k]; return E.versionOpts(cfg.version, x); }
function curOpts() { return E.normalize(rawOpts(), cfg.n); }
function hs() { return G && G.players[0] && G.players[0].human ? 0 : -1; }          // the person's seat (0) or -1 in a watch-only demo
function liveGame() { return !!(G && !G.over); }
function setupShown() { return $("setup").style.display !== "none"; }
function paused() { return liveGame() && setupShown(); }
function nm(s) { return (G && G.players[s] && G.players[s].name) || "Player " + (s + 1); }
function names() { return G ? G.players.map(function (p) { return p.name; }) : []; }
function hexOf(s) { return PU.COLHEX[G && G.players[s] ? G.players[s].color : "red"] || "#cf47dc"; }
function uk() { return !!(G && PU.is90(G.o)); }
function noun() { return uk() ? "ticket" : "card"; }
function winOpen() { var B = BGU(); return !!(B && B.win && B.win.isOpen && B.win.isOpen()); }
function you(s) { return s === hs(); }
function vb(s, plain, third) { return you(s) ? plain : third; }
function who(s) { return you(s) ? "You" : nm(s); }

/* the play clock (Victory's time): it runs while the table is on screen */
function clockOn() { clock0 = (liveGame() && !document.hidden && !setupShown()) ? Date.now() : 0; }
function clockOff() { if (clock0) { stats.ms += Math.max(0, Date.now() - clock0); clock0 = 0; } }
function playMs() { return stats.ms + (clock0 ? Math.max(0, Date.now() - clock0) : 0); }
function fmtTime(ms) { var s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(x).padStart(2, "0"); }

function toast(m, o) {
  var t = $("toast"); t.textContent = m; var B = BGU();
  if (luxe() && B.toast) { B.toast(m, Object.assign({ icon: "info", ms: 2600 }, o || {})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
}
function focusIn(el) { var B = BGU(); if (!el) return; if (B && B.focus && B.focus.enabled) B.focus.set(el); else { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }
function focusTV(el) { var B = BGU(); if (el && B && B.focus && B.focus.enabled && onTV()) setTimeout(function () { if (el.isConnected && !el.hidden && el.getClientRects().length && !el.disabled && el.getAttribute("aria-disabled") !== "true") B.focus.set(el); }, 0); }
function armBack() { var B = BGU(); if (B && B.back && B.back.arm) B.back.arm(); }
function hubHref() { var B = BGU(); return B && B.back && B.back.hub ? B.back.hub() : "../index.html"; }

/* ================= names and seats (setup) ================= */
function humanNames(n) { var B = BGU(); if (!n) return []; return nameUI && B && B.names ? B.names.list(n, nameUI.values()) : null; }
function mountNames() {
  var B = BGU(); if (!B || !B.names || nameUI) return;
  nameUI = B.names.mount("#nameCard", { count: 1, seat: function () { return SEATNO[0]; }, label: function () { return "Your name"; }, onChange: function () { drawSeats(); } });
}
function cpuNames(n, human) { var a = []; try { if (window.Names && n > 0) a = window.Names.pick(n, (human || []).concat(["You"])) || []; } catch (e) { } while (a.length < n) a.push("Computer " + (a.length + 1)); return a; }
function seatLabels() {
  var hn = cfg.you ? (humanNames(1) || ["You"]) : [], out = [], i;
  for (i = 0; i < cfg.n; i++) out.push(i === 0 && cfg.you ? hn[0] : "Computer");
  return out;
}
function initials(s) { return PB.initial(s); }

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box, attr, fn) {
  var a = document.activeElement, k = (a && a !== document.body && box.contains(a)) ? a.getAttribute(attr) : null;
  fn();
  if (k === null) return;
  focusIn(box.querySelector("[" + attr + '="' + k + '"]:not([disabled])') || box.querySelector("button.on:not([disabled])") || box.querySelector("button:not([disabled]), select, input"));
}
function tagHTML(house) { return house ? '<span class="bg-tag bg-tag--house">house</span>' : '<span class="bg-tag bg-tag--official">official</span>'; }
function drawVersions() {
  var vs = $("versions");
  if (!vs.querySelector(".bg-version")) {
    vs.innerHTML = E.VERSIONS.map(function (v) { return '<button type="button" class="bg-version" role="radio" data-value="' + v.id + '" data-v="' + v.id + '" aria-checked="false"><span class="bg-version__title">' + esc(PU.VSHORT[v.id] || v.name) + '</span><span class="bg-version__meta">' + esc(PU.VHOW[v.id] || v.tag) + "</span></button>"; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function (d) { d.addEventListener("click", function () { if (cfg.version !== d.dataset.v) { cfg.version = d.dataset.v; cfg.over = {}; } saveCfg(); drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function (d) { var on = cfg.version === d.dataset.v; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
  var v = versionOf(cfg.version), o = curOpts();
  $("versionDesc").innerHTML = "<b>" + esc(PU.VNAME[v.id] || v.name) + ".</b> " + esc(v.desc);
  $("versionHow").innerHTML = "<b>This game:</b> " + esc(E.describe(o, cfg.n)) + ".";
}
function stepper(box, label, get, set, lo, hi) {
  if (!box.querySelector(".bg-stepper__btn")) {
    box.innerHTML = '<button type="button" class="bg-stepper__btn" data-step="-1" aria-label="Fewer ' + esc(label) + '">' + (icon("minus") || "&minus;") + '</button><output class="bg-stepper__val" aria-live="polite"></output><button type="button" class="bg-stepper__btn" data-step="1" aria-label="More ' + esc(label) + '">' + (icon("plus") || "+") + "</button>";
    box.querySelectorAll(".bg-stepper__btn").forEach(function (b) { b.addEventListener("click", function () { if (b.disabled) return; set(get() + (+b.dataset.step)); saveCfg(); drawSetup(); }); });
  }
  var v = get(), bs = box.querySelectorAll(".bg-stepper__btn"), a = document.activeElement;
  if (!bs[0].querySelector("svg") && icon("minus")) { bs[0].innerHTML = icon("minus"); bs[1].innerHTML = icon("plus"); }   // the icons arrive with ui.js (deferred)
  box.querySelector("output").textContent = String(v);
  bs[0].disabled = v <= lo; bs[1].disabled = v >= hi;
  bs[0].setAttribute("aria-label", "Fewer " + label + " (" + v + ")"); bs[1].setAttribute("aria-label", "More " + label + " (" + v + ")");
  if (a && a.disabled && box.contains(a)) focusIn(a === bs[0] ? bs[1] : bs[0]);   // never leave the focus on a disabled button
}
function drawSeats() {
  var n = cfg.n, tv = onTV(), nh = cfg.you ? 1 : 0, nc = n - nh;
  stepper($("seatSeg"), "players at the table", function () { return cfg.n; }, function (v) { cfg.n = clamp(v, E.MINP, E.MAXP); }, E.MINP, E.MAXP);
  if (nameUI) { nameUI.count(1); nameUI.refresh && nameUI.refresh(); }
  $("namesSec").hidden = !cfg.you;
  var labels = seatLabels(), list = $("seatList");
  keepFocus(list, "data-fk", function () {
    list.innerHTML = labels.map(function (lab, i) {
      var cpu = !(i === 0 && cfg.you);
      return '<li class="bn-srow" data-i="' + i + '"><span class="bg-token" data-seat="' + SEATNO[i] + '" aria-hidden="true">' + esc(initials(lab)) + '</span><span class="bn-slab">Seat ' + (i + 1) + "<small>" + esc(cpu ? "Computer · " + SKILLNAME[cfg.skills[i]] : lab + " · you") + "</small></span>" +
        (i === 0 ? '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat 1 is">' + ["you", "cpu"].map(function (x) { var on = (x === "you") === cfg.you; return '<button type="button" data-r="' + x + '" data-fk="r' + x + '" class="' + (on ? "on" : "") + '" aria-pressed="' + on + '">' + (x === "you" ? "You" : "Computer (watch)") + "</button>"; }).join("") + "</div>" : "") +
        '<label class="bn-skill"' + (cpu ? "" : " hidden") + "><span>Skill</span><select class=\"bg-select\" data-fk=\"s" + i + '" data-s="' + i + '" aria-label="Seat ' + (i + 1) + ' computer skill">' + SKILLS.map(function (k) { return '<option value="' + k + '"' + (cfg.skills[i] === k ? " selected" : "") + ">" + SKILLNAME[k] + "</option>"; }).join("") + "</select></label></li>";
    }).join("");
    list.querySelectorAll(".bn-srow").forEach(function (li) {
      var i = +li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function (b) { b.addEventListener("click", function () { cfg.you = b.dataset.r === "you"; saveCfg(); drawSetup(); }); });
      var sel = li.querySelector("select"); if (sel) sel.addEventListener("change", function () { cfg.skills[i] = sel.value; saveCfg(); drawSetup(); });
    });
  });
  $("seatTokens").innerHTML = labels.map(function (x, i) { return '<span class="bg-token" data-seat="' + SEATNO[i] + '" aria-hidden="true">' + esc(initials(x)) + "</span>"; }).join("");
  var o = curOpts();
  $("seatHead").textContent = nh ? "You + " + plural(nc, "computer") : n + " computers · watch only";
  $("seatNote").textContent = (nh ? "You play against the computers in real time. " : "Nobody plays: watch the computers, and use Fast-forward. ") + plural(o.per, noun0(o)) + " each · a ball every " + (PU.speedOf(cfg.speed)[2] / 1000) + " seconds";
  $("seatDesc").textContent = "2 to 8 seats. Seat 1 is you; the others are computers" + (tv ? "" : ". Switch seat 1 to Computer to just watch") + ".";
  $("skillNote").hidden = !nc;
  $("skillNote").textContent = nc ? PU.TXT_SKILL : "";
  syncStart();
}
function noun0(o) { return PU.is90(o) ? "ticket" : "card"; }
/* a short rules reminder, from the options in force */
function drawHow() {
  var o = curOpts(), u = PU.is90(o), h = [];
  if (u) {
    h.push("<b>Your tickets:</b> " + plural(o.per, "ticket") + ", each with 15 numbers from 1 to 90 on three rows. A full strip of six holds every number once.");
    h.push("<b>Three prizes:</b> " + (o.stages === "house" ? "only the full house is played." : "a line (one row), then two lines (two rows of one ticket), then a full house (all 15)." + (o.stages === "corners" ? " Four corners comes first." : "")));
  } else {
    h.push("<b>Your cards:</b> " + plural(o.per, "card") + " with B-I-N-G-O columns" + (o.free === "on" ? " and a free centre square" : "") + ". The caller draws balls from 1 to 75.");
    h.push("<b>To win:</b> " + (o.pattern === "mix" ? "a different pattern each game" : PU.patName(o, o.pattern).toLowerCase()) + ".");
  }
  h.push("<b>Marking:</b> " + (onTV() ? "move to a number with the arrows and press OK when it is called" : "tap a number when it is called") + (o.auto === "on" ? " (auto-daub is on: the game marks them for you)." : ". Be quick: the computers mark and shout at their own speed."));
  h.push("<b>Shouting:</b> " + (onTV() ? "move down to the big BINGO! button and press OK when" : "press the big BINGO! button when") + " your pattern is complete. Too early and " + (o.penalty === "round" ? "you are out of the claims for the game." : o.penalty === 0 ? "nothing happens." : "you cannot claim for " + plural(o.penalty, "call") + "."));
  h.push("<b>The end:</b> " + (o.rounds > 1 ? o.rounds + " games; the most " + (u ? "points" : "games won") + " wins." : "one game: the first Bingo wins."));
  $("howList").innerHTML = h.map(function (x) { return "<li>" + x + "</li>"; }).join("");
}
function houseList(o, n) { return PU.houseList(o, n); }
function drawHouse() {
  var o = curOpts(), n = cfg.n, box = $("houseRules");
  keepFocus(box, "data-k", function () {
    box.innerHTML = "";
    houseList(o, n).forEach(function (h) {
      var key = h[0], tag = tagHTML(h[4]), row, ds = E.HDESC[key] || "";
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
function changedRules() {
  var n = cfg.n, base = E.normalize(E.versionOpts(cfg.version, {}), n), o = curOpts();
  return houseList(o, n).filter(function (h) { return String(o[h[0]]) !== String(base[h[0]]); }).length;
}
function syncRules() {
  var n = changedRules(), v = versionOf(cfg.version), open = ui.rulesOpen;
  $("rulesDesc").textContent = n ? n + (n === 1 ? " rule" : " rules") + " changed from " + (PU.VNAME[v.id] || v.name) : "As in " + (PU.VNAME[v.id] || v.name) + ". Open it to change cards, pattern, prizes, claims and more.";
  $("rulesToggle").setAttribute("aria-expanded", String(open)); $("houseRules").hidden = !open; $("rulesLegend").hidden = !open;
}
$("rulesToggle").addEventListener("click", function () { ui.rulesOpen = !ui.rulesOpen; syncRules(); });
function segSet(box, attr, val) { box.querySelectorAll("button").forEach(function (x) { var on = x.getAttribute(attr) === val; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); }); }
function setSpeedSeg() {
  cfg.speed = normSpeed(cfg.speed); segSet($("speedSeg"), "data-s", cfg.speed);
  var ms = PU.speedOf(cfg.speed)[2] / 1000;
  $("speedNote").textContent = "The caller draws a ball every " + ms + " seconds (Slow 8, Normal 5, Fast 3). You can pause during the game.";
}
$("speedSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.speed = b.dataset.s; setSpeedSeg(); saveCfg(); drawSeats(); save(); }); });
function drawSetup() { drawVersions(); drawSeats(); drawHouse(); drawHow(); setSpeedSeg(); syncStart(); }
function seatSummary() { var n = cfg.n; return cfg.you ? "you + " + plural(n - 1, "computer") : n + " computers (watch only)"; }
function subParts(parts) { return parts.map(function (s, i) { return '<span class="bn-nw">' + esc(s) + (i < parts.length - 1 ? " ·" : "") + "</span>"; }).join(" "); }
function syncStart() {
  var rb = $("resumeBtn"), sb = $("startBtn"), resumable = rb.style.display !== "none";
  $("startLabel").textContent = resumable ? "New game" : "Start " + (PU.VNAME[cfg.version] || "Bingo");
  var parts = [seatSummary()];
  if (resumable) parts.unshift(PU.VNAME[cfg.version]);
  if (!resumable && changedRules()) parts.push("custom rules");
  $("startSub").innerHTML = subParts(parts);
  sb.setAttribute("aria-label", (resumable ? "New game " : "Start " + (PU.VNAME[cfg.version] || "Bingo") + " ") + "- " + seatSummary() + (!resumable && changedRules() ? ", custom rules" : ""));
  $("startDock").classList.toggle("has-resume", resumable);
  sb.classList.toggle("bg-btn--primary", !resumable); sb.classList.toggle("bg-btn--secondary", resumable);
  rb.classList.toggle("bg-btn--primary", resumable); rb.classList.toggle("bg-btn--secondary", !resumable);
}
function resultDue() { var B = BGU(); return !!(G && G.over && ui.winShown !== gen && B && B.win && luxe() && ui.finished === gen); }
function resumeText() {
  if (ui.result) return;
  var s = "Back to the game";
  if (G && !G.over) s = (G.o.rounds > 1 ? "Game " + G.round + " of " + G.o.rounds + " · " : "") + "ball " + G.calls.length + " · " + (PU.VNAME[G.o.version]);
  $("resumeLabel").textContent = "Resume"; $("resumeSub").textContent = s;
}
function menuResult() {
  if (!resultDue()) return;
  ui.result = true; $("resumeBtn").style.display = "block";
  $("resumeLabel").textContent = "See the result"; $("resumeSub").textContent = G.winners.length ? (G.winners.indexOf(0) >= 0 && hs() === 0 ? "You won" : joinNames(G.winners.map(nm)) + (G.winners.length > 1 ? " won" : " won")) : "Nobody won";
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on, resume) {
  var s = $("setup"), b = document.body, se = document.scrollingElement || document.documentElement, y = se.scrollTop;
  if (on) { clockOff(); }
  s.style.display = on ? "" : "none";
  b.classList.toggle("bn-in-setup", on); b.classList.toggle("bg-app--scene", on); b.classList.toggle("bg-app--felt", !on);
  $("menuBtn").hidden = on;
  if (on) { closeWin(); syncStart(); }
  if (y) se.scrollTop = 0;
  if (!on && G) {
    layoutPage(); render(); clockOn(); armBack(); tvFocus(true);
    if (resume && ui.result) { ui.result = false; setTimeout(function () { if (G && G.over && !setupShown()) openWin(); }, 250); }
  }
  barTitle();
  var B = BGU(); if (luxe() && B.toast && B.toast.place) B.toast.place();
}
function barTitle() {
  var e = $("barEyebrow"); if (!e) return;
  var t = paused() ? "Paused" : setupShown() ? (liveGame() ? "Game in progress" : (ui.result ? "Game over" : "New game")) : (!G ? "New game" : G.over ? "Game over" : ui.manualPause ? "Paused" : (G.o.rounds > 1 ? "Game " + G.round + " of " + G.o.rounds : PU.VNAME[G.o.version]));
  if (e.textContent !== t) e.textContent = t;
}

/* ================= saving ================= */
function pack() { if (!G) return null; return { G: JSON.parse(JSON.stringify(G)), cfg: JSON.parse(JSON.stringify(cfg)), stats: { ms: Math.round(playMs()), balls: ui.balls } }; }
function save() {
  if (!G) return; if (G.over) { Saves.del(GAME, "auto"); return; }
  try { if (E.check(G).length) return; } catch (e) { return; }                       // never write a save Resume would refuse
  var pk = pack(); if (pk) { counters.saves++; Saves.auto(GAME, pk); }
}
function saveSoon() { if (saveT) return; saveT = setTimeout(function () { saveT = 0; save(); }, 500); }
function loadSaved(d) {
  if (!d || !d.G || d.G.id !== "bingo" || d.G.v !== E.VER) throw new Error("not a Bingo save");
  var bad = E.check(d.G); if (bad.length) throw new Error("save fails its check: " + bad[0]);
  gen++; resetTransient();
  G = d.G; if (d.cfg) applyCfg(d.cfg);
  setSpeedSeg();
  stats = { ms: Math.max(0, +((d.stats || {}).ms) || 0) }; ui.balls = Math.max(0, +((d.stats || {}).balls) || G.calls.length); clock0 = 0;
  ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=G.over?"":recId();
  newTable(); closeWin(); startUI(); showSetup(false); drawSetup(); clockOn(); armBack();
}
function dressSaveBar() {
  var B = BGU(), IC = { ss: "save", ls: "load", std: "reset", sg: "save", lg: "load", au: "resume" };
  document.querySelectorAll("#svbar button[data-a]").forEach(function (b) {
    if (b.getAttribute("data-lux")) return; b.setAttribute("data-lux", "1");
    var t = b.firstChild; if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/^[^A-Za-z]+/, "");
    b.classList.add("bg-btn", "bg-btn--secondary");
    if (B && B.icon) b.insertAdjacentHTML("afterbegin", B.icon(IC[b.getAttribute("data-a")] || "save"));
  });
}
if (window.MutationObserver) {
  new MutationObserver(dressSaveBar).observe($("svbar"), { childList: true });
  new MutationObserver(function () { var B = BGU(), m = $("svtoast").textContent; if (luxe() && B.toast && m) B.toast(m, { icon: "save", ms: 2400 }); }).observe($("svtoast"), { childList: true, characterData: true, subtree: true });
}
function applySettings(s) { applyCfg(s || {}); setSpeedSeg(); saveCfg(); drawSetup(); }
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
/* a fresh page with an unfinished game saved: the dock offers Continue next to New game, so it is on screen without scrolling */
function contOffer() {
  ui.cont = false; if (G) return false;
  var a = null; try { a = Saves.get ? Saves.get(GAME, "auto") : null; } catch (e) { a = null; }
  var d = a && a.data; if (!d || !d.G || d.G.over || d.G.id !== "bingo") return false;
  ui.cont = true; $("resumeBtn").style.display = "block"; $("resumeLabel").textContent = "Continue saved game";
  $("resumeSub").textContent = (PU.VNAME[d.G.o && d.G.o.version] || "Bingo") + " · " + ((+d.G.o.rounds > 1) ? "game " + d.G.round + " of " + d.G.o.rounds + " · " : "") + (d.G.calls ? d.G.calls.length : 0) + " balls" + (Saves.when && a.ts ? " · " + Saves.when(a.ts) : "");
  syncStart(); return true;
}
$("startBtn").addEventListener("click", function () { Sound.skip(); closeWin(); startGame(); showSetup(false); armBack(); });

/* ================= a new game ================= */
function resetTransient() {
  plan = {}; cpuDirty = true; ui.say = {}; ui.act = {}; ui.note = null; ui.claimers = []; ui.ff = false; ui.manualPause = false; ui.lastWin = null; ui.ball = 0; ui.ban = null;
  Object.keys(ui.sayT).forEach(function (k) { clearTimeout(ui.sayT[k]); }); ui.sayT = {};
  ui.epoch++; ui.rvDone = null; ui.rvKind = ""; ui.fxBusy = 0; ui.fxChain = Promise.resolve();
  inp = PU.newInput(); window.__bingo && (window.__bingo.inp = inp);
  var rv = $("bnRev"); if (rv) PB.revealHide(rv); var bn = $("bnBan"); if (bn) PB.banHide(bn);
  var tw = $("bnPan"); if (tw) { tw.innerHTML = ""; }
  $("bnBig")._k = null; $("bnLast")._k = null; $("bnSeats")._h = null; $("bnCards")._sig = null; $("bnLadder")._h = null; $("bnPat")._k = null;
}
function newTable() { T = new PU.Table(G, { callMs: PU.speedOf(cfg.speed)[2], closeMs: 1000, firstMs: 2500, now: gt }); if (G.cw) T.cwAt = gt; }
function startGame() {
  gen++; resetTransient();
  var n = cfg.n, nh = cfg.you ? 1 : 0, hn = humanNames(nh) || (nh ? ["You"] : []), cn = cpuNames(n - nh, hn), ci = 0, i, players = [];
  for (i = 0; i < n; i++) { var h = i === 0 && cfg.you; players.push({ name: h ? hn[0] : cn[ci++], human: h, skill: h ? null : cfg.skills[i], color: PU.COLORS[i] }); }
  G = E.newGame(curOpts(), players, null);
  stats = { ms: 0 }; ui.balls = 0; clock0 = 0; ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=recId();
  newTable(); startUI(); save();
  Sound.sfx("deal");
}
function startUI() {
  Sound.music("rummy500");
  var o = G.o, big = $("bnPan"); big.innerHTML = ""; big._o = null;
  ui.names = names();
  updateMode(); layoutPage(); clockOn(); cpuDirty = true;
  render();
  var tvEl = $("bnBingo"); tvFocus(true);
}

/* ================= layout ================= */
function updateMode() {
  var wide = false, short = false; try { wide = !!(window.matchMedia && matchMedia("(orientation: landscape) and (min-width: 40em)").matches); short = !!(window.matchMedia && matchMedia("(max-height: 31.25em)").matches); } catch (e) { }
  var ch = wide !== ui.wide || short !== ui.short; ui.wide = wide; ui.short = short;
  var h = document.documentElement.classList; h.toggle("bn-wide", wide); h.toggle("bn-short", short && wide); h.toggle("bn-tall", wide && !short);
  return ch;
}
function layoutPage() {
  var bar = document.querySelector(".bg-topbar"); if (bar) { var h = bar.getBoundingClientRect().height; if (h > 0) document.documentElement.style.setProperty("--bn-bar", Math.round(h) + "px"); }
  updateMode(); if (G && !setupShown()) render();
}
var rafT = 0;
function relayout() { if (rafT) return; rafT = requestAnimationFrame(function () { rafT = 0; layoutPage(); }); }
if (window.ResizeObserver) { try { new ResizeObserver(relayout).observe(document.documentElement); new ResizeObserver(relayout).observe($("bnCardBox")); } catch (e) { } }
window.addEventListener("resize", relayout);
window.addEventListener("orientationchange", function () { setTimeout(relayout, 120); });

/* ================= drawing the table from the engine's state ================= */
function viewH() { return E.snapshot(G, hs()); }
function viewCards() { return hs() >= 0 ? viewH() : E.snapshot(G, 0); }
function dotOf() { return hexOf(hs() >= 0 ? 0 : 0); }
function rnow() { return nowMs(); }
function render() {
  if (!G || setupShown()) return;
  var V = viewH(), VC = viewCards(), now = rnow(), o = G.o, u = PU.is90(o), me = V.me, demo = me < 0;
  PU.settle(inp, V, now);
  barTitle();
  // the caller
  var last = V.calls.length ? V.calls[V.calls.length - 1] : 0;
  PB.ball($("bnBig"), last, o, 0);
  $("bnCnt").innerHTML = last ? "Ball " + V.calls.length + " of " + V.M + "<small>" + (V.M - V.calls.length) + " left · " + esc(PU.labelOf(last, o)) + "</small>" : "No ball yet<small>" + V.M + " balls in the cage</small>";
  PB.last($("bnLast"), V.calls, o);
  // the prize
  $("bnGame").textContent = (o.rounds > 1 ? "Game " + V.round + " of " + o.rounds : PU.VNAME[o.version]) + (u && V.stages.length > 1 ? " · Prize " + (V.sg + 1) + " of " + V.stages.length : "");
  PB.pattern($("bnPat"), o, V.pat);
  $("bnPName").innerHTML = esc(PU.patName(o, V.pat)) + "<small>" + (u ? plural(E.pointsOf(o, V.pat), "point") : (V.pat === "line" ? "A row, column or diagonal" : esc(E.PDESC[V.pat] || ""))) + "</small>";
  PB.ladder($("bnLadder"), V);
  // the words
  var st = tvw(PU.statusOf(V, inp, now, { names: ui.names, note: ui.note, paused: ui.manualPause }));
  var stEl = $("bnStatus"), pr = inp.res && now - inp.resAt < 8000 && !inp.res.ok;
  if ($("bnStatusT").textContent !== st) $("bnStatusT").textContent = st;
  stEl.classList.toggle("is-bad", !!pr || !!(!demo && V.players[me].locked && !V.over));
  stEl.classList.toggle("is-good", !!(V.cw && V.cw.seats.length));
  stEl.classList.toggle("is-idle", !pr && !(V.cw && V.cw.seats.length) && /^(Eyes down|Tap a number on your|Press OK on a number|Auto-daub is on|Watching the computers play)/.test(st) && !ui.manualPause);
  stEl.classList.remove("is-nofit"); if (onTV() && stEl.classList.contains("is-idle") && stEl.getBoundingClientRect().bottom > $("bnCall").getBoundingClientRect().bottom - 4) stEl.classList.add("is-nofit");
  // the seats
  PB.seats($("bnSeats"), V, { names: ui.names, say: ui.say, act: ui.act });
  // the cards
  var per = VC.cards.length, wideTall = ui.wide && !ui.short, all = u ? true : (wideTall && per > 1), fitWide = u ? wideTall : ui.wide, box = $("bnCardBox");
  var W = Math.max(0, box.clientWidth - 8), H = Math.max(0, box.clientHeight - 4);
  var cs = getComputedStyle(box); W = Math.max(0, box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)); H = Math.max(0, box.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0));
  var vc = { cards: VC.cards, dbs: VC.dbs, o: o, round: VC.round };
  PB.cards($("bnCards"), { V: vc, inp: inp, o: o, wide: fitWide, tv: onTV(), W: W, H: H, dot: dotOf(), all: all, onTap: demo ? null : tapCellUI });
  $("bnCards").classList.toggle("is-demo", demo);
  var tabsShow = !demo && per > 1 && (u ? !wideTall : !(wideTall)); $("bnTabs").hidden = !tabsShow;
  if (tabsShow) PB.tabs($("bnTabs"), VC, inp, pickTab);
  $("bnWho").hidden = !demo; if (demo) $("bnWho").textContent = nm(0) + "'s " + noun() + " (the computers play; you watch)";
  // the tote board: a collapsible panel on a phone, always shown on a wide screen
  var pan = $("bnPan"), tg = $("bnTg"), always = ui.wide && !ui.short, open = always || inp.tote;
  pan.hidden = !open; tg.hidden = always; tg.setAttribute("aria-expanded", String(!!open));
  $("bnTgT").textContent = "Called numbers (" + V.calls.length + " of " + V.M + ")"; $("bnTgS").textContent = open ? "Hide" : "Show";
  if (open) { if (!pan.firstChild || pan._o !== o.version) { pan._o = o.version; pan.innerHTML = ""; pan.appendChild(PARTS.tote(o, { called: V.calls, latest: last })); } else PARTS.toteUpdate(pan.firstChild, V.calls, last); }
  if (open && onTV()) fitTote(pan);
  // the buttons
  var b = PU.buttonOf(V, inp, now), bt = $("bnBingo"); if (onTV()) b.sub = tvw(b.sub);
  bt.className = "bn-bingo is-" + b.mode; bt.disabled = !!b.disabled && b.mode !== "locked" && b.mode !== "wait" && b.mode !== "off" && b.mode !== "over" ? true : false; bt.setAttribute("aria-disabled", String(!!b.disabled));
  bt.hidden = false; setText("bnBL", b.label); setText("bnBS", b.sub); bt.setAttribute("aria-label", b.label + (b.sub ? ". " + b.sub : ""));
  ui.btn = b;
  var pz = $("bnPause"); setText("bnPauseT", ui.manualPause ? "Resume" : "Pause"); pz.setAttribute("aria-pressed", String(ui.manualPause)); pz.disabled = !!G.over;
  var ff = $("bnFf"); ff.hidden = !demo; ff.setAttribute("aria-pressed", String(ui.ff)); setText("bnFfT", ui.ff ? "Normal speed" : "Fast-forward");
  var hb = $("hintOk"); var hint = b.mode === "between" ? "Next game" : "Mark / press"; if (hb && hb.textContent !== hint) hb.textContent = hint;
}
/* the TV: the called numbers take the side column's free height (each row 1.35 to 2.4 rem high), so their 16 px numbers have room */
function fitTote(pan) {
  var t = pan.firstChild, side = $("bnSide"), c0 = t && t.querySelector(".bgp-t"); if (!c0 || !side) return;
  var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 12, rows = t.classList.contains("is-90") ? 9 : 10;
  var cur = c0.getBoundingClientRect().height, gaps = t.getBoundingClientRect().height - rows * cur;
  var avail = side.getBoundingClientRect().bottom - t.getBoundingClientRect().top - (parseFloat(getComputedStyle(pan).paddingBottom) || 0) - 2;
  var tc = Math.max(Math.round(1.35 * rem), Math.min(Math.round(2.4 * rem), Math.floor((avail - gaps) / rows)));
  if (t._tc === tc) return;
  t._tc = tc; t.style.setProperty("--tc", tc + "px"); t.style.setProperty("--tf", Math.min(Math.round(1.3334 * rem), tc) + "px");
}
/* the wording on a TV has no taps: the same sentences, said for a remote */
function tvw(s) { if (!onTV() || !s) return s; return s.replace(/^Tap a number on your (card|ticket) to mark it\. Press BINGO! when your pattern is done\.$/, "Press OK on a number to mark it. When your pattern is done, press OK on BINGO!").replace("Tap again to call it", "Press OK again to call it"); }
function setText(id, t) { var el = $(id); if (el && el.textContent !== t) el.textContent = t; return el; }
function pickTab(k) { inp.cur = k; inp.conf = -1; render(); if (uk()) { var w = document.querySelector('.bn-cw[data-k="' + k + '"]'); if (w && w.scrollIntoView) { try { w.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }); } catch (e) { } } } }

/* TV: the focus is always on something that does the next thing (the BINGO! button, a Next game button); a lost focus returns there */
function tvFocus(force) {
  if (!onTV() || !G || setupShown() || winOpen()) return;
  var B = BGU(); if (!B || !B.focus || !B.focus.enabled) return;
  var a = document.activeElement;
  var bad = !a || a === document.body || a.disabled || a.getAttribute("aria-disabled") === "true" || !a.isConnected || a.hidden || !a.getClientRects().length;
  if (!force && !bad) return;
  var rv = $("bnRev").classList.contains("is-on"), pick = [rv ? $("bnNext") : null, rv ? $("bnGo") : null, $("bnBingo"), $("bnPause")];
  var t = pick.filter(function (e) { return e && e.isConnected && !e.hidden && !e.disabled && e.getAttribute("aria-disabled") !== "true" && e.getClientRects().length; })[0];
  if (t) focusTV(t);
}

/* ================= input: squares, the big button, keys, the mouse ================= */
function bump() { Sound.sfx("bump"); }
function blocked() { return !G || setupShown() || winOpen(); }
function tapCellUI(k, i, n, el) {
  if (blocked() || G.over || hs() < 0) return;
  var V = viewH(), r = PU.tapCell(V, inp, k, i, rnow());
  counters.taps++;
  if (r.send) { var res = T.daub(gt, hs(), k, i); if (res.ok) { counters.daubs++; Sound.sfx("click"); } handle(res); }
  else if (V.ph === "play") Sound.sfx("tick");
  render();
}
function onBingo() {
  if (blocked() || hs() < 0) return;
  var V = viewH(), now = rnow(), b = PU.buttonOf(V, inp, now);
  if (b.mode === "between") { doDeal(); return; }
  if (b.disabled || b.mode === "off" || b.mode === "over") { bump(); render(); return; }
  var r = PU.claimTap(V, inp, now);
  if (r.send) {
    var res = T.claim(gt, hs(), r.send.card);
    inp.res = { ok: !!res.ok, why: res.why || "", text: PU.claimWords(res.ok ? "" : res.why, G, hs(), r.send.card), at: now }; inp.resAt = now;
    handle(res);
  } else if (r.mode === "confirm") Sound.sfx("tick");
  render();
}
$("bnBingo").addEventListener("click", onBingo);
$("bnTg").addEventListener("click", function () { inp.tote = !inp.tote; render(); if (inp.tote) setTimeout(function () { try { $("bnPan").scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }); } catch (e) { } }, 30); });
$("bnPause").addEventListener("click", function () { togglePause(); });
$("bnFf").addEventListener("click", function () { ui.ff = !ui.ff; render(); });
function togglePause(on) {
  if (!G || G.over) return; ui.manualPause = on == null ? !ui.manualPause : !!on; if (T) T.paused = ui.manualPause;
  Sound.sfx("tick"); barTitle(); render();
}
function modalOpen() {
  var B = BGU();
  if (winOpen()) return true;
  if (B && B.sheet && B.sheet.top && B.sheet.top()) return true;
  if (window.Sound && Sound.panelOpen && Sound.panelOpen()) return true;
  return false;
}
window.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") ui.ptr = "touch"; else if (e.pointerType === "mouse" || e.pointerType === "pen") ui.ptr = "mouse"; }, true);
function focusables() { return Array.prototype.filter.call(document.querySelectorAll("#game button.bgp-c, #game .bn-tab, #bnBingo, #bnPause, #bnFf, #bnTg, #bnRev button"), function (e) { return !e.disabled && !e.hidden && e.getClientRects().length && !e.closest("[hidden]"); }); }
function moveFocus(dir) {   // arrows on a keyboard: the nearest control in that direction (the TV remote has the same in BGUI.focus)
  var cur = document.activeElement, list = focusables(); if (!list.length) return false;
  if (!cur || list.indexOf(cur) < 0) { focusIn(list.filter(function (e) { return e.classList.contains("bgp-c"); })[0] || list[0]); return true; }
  var a = cur.getBoundingClientRect(), acx = a.left + a.width / 2, acy = a.top + a.height / 2, best = null, bs = Infinity;
  list.forEach(function (el) {
    if (el === cur) return; var b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, dx = cx - acx, dy = cy - acy, main, cross;
    if (dir === "left") { if (dx > -2) return; main = -dx; cross = Math.abs(dy); } else if (dir === "right") { if (dx < 2) return; main = dx; cross = Math.abs(dy); }
    else if (dir === "up") { if (dy > -2) return; main = -dy; cross = Math.abs(dx); } else { if (dy < 2) return; main = dy; cross = Math.abs(dx); }
    var sc = cross * 2.2 + main; if (sc < bs) { bs = sc; best = el; }
  });
  if (best) { focusIn(best); try { best.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { } return true; }
  return false;
}
window.addEventListener("keydown", function (e) {
  if (!G || setupShown() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key, a = document.activeElement, tag = a && a.tagName ? a.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "select" || tag === "textarea") return;
  if (k === "Enter" || k === "Select" || e.keyCode === 13 || e.keyCode === 23 || (k === " " && tag === "button")) ui.ptr = "key";
  if (onTV()) return;   // the TV remote: the D-pad focus and OK (a click) do everything
  if ((k === "b" || k === "B") && !e.repeat) { e.preventDefault(); onBingo(); return; }
  if ((k === "p" || k === "P") && !e.repeat) { e.preventDefault(); togglePause(); return; }
  if (k === "Escape" && !e.repeat) { e.preventDefault(); backStep(); return; }
  var dir = k === "ArrowLeft" ? "left" : k === "ArrowRight" ? "right" : k === "ArrowUp" ? "up" : k === "ArrowDown" ? "down" : "";
  if (dir && !e.repeat || (dir && e.repeat)) { if (moveFocus(dir)) e.preventDefault(); }
}, true);

/* ================= the caller's clock, the computers ================= */
function cpuSeats() { var a = [], s; for (s = 0; s < G.n; s++) if (!G.players[s].human) a.push(s); return a; }
function cpuMove(s, m) {
  if (G.over || G.ph !== "play") return;
  var res; counters.cpuMoves++;
  if (m.t === "daub") res = T.daub(gt, s, m.card, m.cell);
  else if (m.t === "claim") res = T.claim(gt, s, m.card);
  if (res) handle(res);
}
function runningNow() { return !!(G && T && !setupShown() && !document.hidden && !ui.manualPause && !winOpen()); }
function loop() {
  var real = nowMs(), dt = lastReal ? Math.min(250, Math.max(0, real - lastReal)) : 0; lastReal = real;
  if (!runningNow()) return;
  gt += dt * K();
  T.c.callMs = PU.speedOf(cfg.speed)[2]; T.paused = ui.manualPause;
  if (ui.fxBusy > 0 && !G.cw) T.hold(gt, 220);
  var B = BR();
  if (B && !G.over) {
    PU.cpuDue(plan, gt).forEach(function (x) { if (x.rd === G.round) cpuMove(x.s, x.m); else cpuDirty = true; });
    if (cpuDirty && G.ph === "play" && !G.over) { cpuDirty = false; PU.cpuPoll(B, G, cpuSeats(), plan, gt); }
  }
  var rs = T.tick(gt); rs.forEach(function (r) { handle(r); });
  if (++pkTick % 100 === 0) save();
}
var loopT = setInterval(loop, 50);
setInterval(function () { if (G && !setupShown() && !document.hidden) { render(); tvFocus(false); } }, 500);

/* ================= one engine result -> sounds, banners, the reveal ================= */
function sayLine(s, text) {
  if (!text) return; ui.say[s] = text; clearTimeout(ui.sayT[s]);
  ui.sayT[s] = setTimeout(function () { delete ui.say[s]; if (G && !setupShown()) render(); }, Math.round(4200 / K()));
}
function fx(job) { var ep = ui.epoch; ui.fxBusy++; ui.fxChain = ui.fxChain.then(function () { return ep === ui.epoch ? job() : null; }).catch(function (e) { counters.errors++; try { console.warn(e); } catch (x) { } }).then(function () { ui.fxBusy--; }); return ui.fxChain; }
function setBan(kind, title, sub) { var b = $("bnBan"); if (!b) return; PB.ban(b, kind, title, sub); }
function hideBan() { var b = $("bnBan"); if (b) PB.banHide(b); }
function bannerJob(kind, title, sub, ms) { return function () { setBan(kind, title, sub); var b = $("bnBan"); if (kind === "is-bad" && !calm()) b.classList.add("is-shake"); return wait(ms).then(hideBan); }; }
function showClaim() {
  var nmz = ui.claimers.map(function (s) { return who(s) === "You" ? "You shout" : nm(s) + " shouts"; });
  var t = ui.claimers.length > 1 ? joinNames(ui.claimers.map(function (s) { return you(s) ? "You" : nm(s); })) + " shout BINGO!" : (you(ui.claimers[0]) ? "You shout BINGO!" : nm(ui.claimers[0]) + " shouts BINGO!");
  setBan("", t, "Checking the " + noun() + "...");
}
function remPx() { return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }
function revealJob(spec) {
  return function () {
    return new Promise(function (done) {
      var rev = $("bnRev"), tmr; rev.classList.add("is-on");   // shown first, so its width can be measured
      hideBan();
      spec.o = G.o; spec.names = names(); spec.hex = hexOf; spec.seatNo = function (s) { return SEATNO[s]; }; spec.remPx = remPx(); spec.maxW = Math.max(200, rev.clientWidth - 28); spec.minFs = onTV() ? Math.round(0.875 * remPx()) : 12;
      var btns = PB.reveal(rev, spec);
      var fin = function () { if (ui.rvDone !== fin) return; ui.rvDone = null; ui.rvKind = ""; clearTimeout(tmr); PB.revealHide(rev); done(); };
      ui.rvDone = fin; ui.rvKind = spec.gate ? "gate" : "hold";
      if (spec.gate) {
        btns.next.onclick = function () { doDeal(); }; btns.menu.onclick = function () { $("menuBtn").click(); };
        if (hs() < 0) wait(spec.ms || 3600).then(function () { if (ui.rvDone === fin) doDeal(); });
      } else {
        if (btns.go) btns.go.onclick = fin;
        wait(spec.ms || 5200).then(fin);
      }
      if (btns.next || btns.go) focusTV(btns.next || btns.go);
    });
  };
}
function doDeal() { if (!G || G.over || G.ph !== "between") return; var res = T.deal(gt); if (res) { counters.deals++; handle(res); } }
function stdRows() {
  var sd = E.standings(G), shown = 0;
  return sd.map(function (r, k) { var sh = (k > 0 && sd[k - 1].score === r.score && sd[k - 1].wins === r.wins) ? shown : k + 1; shown = sh; return { s: r.s, shown: sh, pts: r.score, wins: r.wins }; });
}
function applySteps(steps, res) {
  var wins = [], stg = null, rnd = null, ov = null;
  steps.forEach(function (st) {
    switch (st.k) {
      case "deal": ui.epoch++; ui.claimers = []; ui.act = {}; ui.note = null; plan = {}; cpuDirty = true; hideBan(); if (ui.rvDone) ui.rvDone(); PB.revealHide($("bnRev")); inp.round = -1; $("bnCards")._sig = null; Sound.sfx("deal"); newGameLog(); break;
      case "call": counters.calls++; ui.balls++; ui.ball = st.n; PB.ball($("bnBig"), st.n, G.o, Math.round(760 / K())); Sound.sfx("tick"); break;
      case "claim": ui.claimers.push(st.s); counters.claims++; ui.act[st.s] = "Shouted BINGO!"; showClaim(); Sound.sfx("bell"); break;
      case "false": counters.falses++; ui.claimers = []; ui.act[st.s] = "Called too soon"; fx(bannerJob("is-bad", "Not a Bingo!", (you(st.s) ? "You" : nm(st.s)) + " called too soon. " + PU.penWords(st.pen < 0 ? -1 : st.pen), 2600)); Sound.sfx("bump"); break;
      case "late": fx(bannerJob("is-bad", "Too late, " + who(st.s), "In this game the last number called has to finish the pattern.", 2600)); Sound.sfx("bump"); break;
      case "win": wins.push({ s: st.s, card: st.card, nums: st.nums, pat: st.pat, pts: st.pts, stage: st.stage }); counters.wins++; break;
      case "stage": stg = st; break;
      case "round": rnd = st; break;
      case "over": ov = st; break;
    }
  });
  if (res.kind === "claim" && !res.ok && res.why !== "pattern" && res.s === hs() && res.why) {   // a claim the table refused politely (too late / locked / twice)
    if (res.why === "toolate") counters.toolate++;
  }
  if (wins.length) {
    ui.claimers = []; ui.lastWin = wins[0];
    var nmz = wins.map(function (w) { return you(w.s) ? "You" : nm(w.s); }), many = wins.length > 1, pname = PU.patName(G.o, wins[0].pat), u = uk();
    var title = joinNames(nmz) + (many || nmz[0] === "You" && nmz.length === 1 ? " win " : " wins ") + pname + "!", sub = u ? plural(wins[0].pts, "point") + " each" : (G.o.rounds > 1 ? "A point for the series" : "");
    wins.forEach(function (w) { ui.act[w.s] = "Won " + pname; });
    ui.note = { t: joinNames(nmz) + (nmz[0] === "You" && nmz.length === 1 ? " won " : many ? " won " : " won ") + pname + "!" + (stg && stg.next ? " The next prize is " + PU.patName(G.o, stg.next) + "." : ""), at: rnow() };
    var anyYou = wins.some(function (w) { return you(w.s); });
    Sound.sfx(anyYou ? "win" : "bell"); hideBan();
    var spec0 = { wins: wins, calls: G.calls.slice(), rows: stdRows(), title: title, sub: sub };
    if (ov) {
      var top = ov.winners.slice(), fin = ov.winners.length ? joinNames(top.map(function (s) { return you(s) ? "You" : nm(s); })) + (top.length > 1 ? " win the series!" : (top[0] === hs() ? " win the series!" : " wins the series!")) : "All the numbers were called";
      fx(revealJob(Object.assign(spec0, { sub: (G.o.rounds > 1 ? "Game " + rnd.round + " of " + G.o.rounds + " is over. " + fin : "Game over."), final: true, top: top, ms: 4800 }))).then(function () { finishGame(); });
    } else if (rnd) fx(revealJob(Object.assign(spec0, { sub: "Game " + rnd.round + " of " + G.o.rounds + " is over.", gate: true })));
    else fx(revealJob(Object.assign(spec0, { sub: sub + (stg && stg.next ? " · next prize: " + PU.patName(G.o, stg.next) : ""), hold: true, ms: 5200 })));
  } else if (rnd || ov) {
    var rows = stdRows();
    if (ov) fx(revealJob({ wins: [], calls: G.calls.slice(), rows: rows, title: "No winner", sub: "All " + G.M + " numbers were called and nobody claimed.", final: true, top: [], ms: 4200 })).then(function () { finishGame(); });
    else fx(revealJob({ wins: [], calls: G.calls.slice(), rows: rows, title: "No winner this game", sub: "All " + G.M + " numbers were called and nobody claimed.", gate: true }));
  }
}
function newGameLog() { }
function handle(res) {
  if (!res || !G) return;
  try {
    var ev = res.ev || [];
    if (res.kind === "claim" && !res.ok && res.s !== hs() && res.why && res.why !== "pattern" && res.why !== "late") { /* a computer's refused claim: nothing to show */ }
    var steps = PU.stepsFor(ev);
    if (steps.length) applySteps(steps, res);
    var B = BR();
    if (B && ev.length) { var line = B.react(G, ev); if (line && line.text && G.players[line.s] && !G.players[line.s].human) sayLine(line.s, line.text); }
    if (ev.length) { cpuDirty = true; saveSoon(); }
    render(); compare();
    return;
  } catch (e) { counters.errors++; try { console.warn(e); } catch (x) { } }
  render();
}
function compare() {
  try { var d = cardDiff(true); if (d.length) { ui.mismatch++; ui.mmText = d.slice(0, 3).join("; "); } } catch (e) { counters.errors++; }
}

/* ================= the end: Victory with places ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    var pl=function(n,w){ return n+" "+w+(n===1?"":"s"); }, u90=uk(), none=!G.winners.length;
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return none||r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:u90?pl(r.score,"point"):pl(r.wins,"game")+" won", score:u90?r.score:null}; })});
  }catch(e){}
}
function finishGame() {
  if (ui.finished === gen) return; ui.finished = gen; recordGame();
  try { var br = BR(); if (br && br.finish) br.finish(G); } catch (e) { }
  Saves.del(GAME, "auto"); clockOff(); hideBan();
  var my = gen;
  setTimeout(function () { if (my !== gen) return; if (setupShown()) { menuResult(); return; } openWin(); }, Math.round(500 / turbo()));
  render();
}
function openWin() {
  var B = BGU(); if (!B || !B.win || !G || !G.over || !luxe()) return;
  ui.winShown = gen; ui.result = false; clockOff();
  var ms = playMs(), min = Math.round(ms / 60000), rows = E.standings(G), ws = G.winners, u = uk(), mine = hs() >= 0 && ws.indexOf(0) >= 0, many = ws.length > 1;
  $("winEyebrow").textContent = "Game over · " + (min < 1 ? "under a minute" : min === 1 ? "1 minute" : min + " minutes");
  $("winTitle").textContent = !ws.length ? "No winner" : mine ? (many ? "A shared win" : "Victory") : joinNames(ws.map(nm)) + (many ? " win" : " wins");
  $("winSub").textContent = !ws.length ? "All the numbers were called and nobody claimed." : (G.o.rounds > 1 ? "After " + G.o.rounds + " games" : "In one game") + ": " + (mine ? "you " : joinNames(ws.map(nm)) + " ") + (mine ? "win" : many ? "win" : "wins") + (u || G.o.rounds > 1 ? " with " + plural(rows[0].score, "point") : "") + ".";
  // the winning card of the last prize
  var wc = $("winCard"); wc.innerHTML = "";
  var lw = G.hist.length ? G.hist[G.hist.length - 1] : null;
  if (lw && lw.win.length) {
    var w0 = lw.win[0], nums = G.cards[w0.s][w0.card], fl = PARTS.callFlags(G.o, G.calls), dbs = nums.map(function (x) { return x > 0 && fl[x] ? 1 : 0; });
    var tvc = onTV(), rsc = tvc ? remPx() / 24 : 1, cwp = tvc ? 56 : u ? 26 : 30, chp = tvc ? 48 : u ? 32 : 30;
    var cEl = PARTS.card(G.o, { numbers: nums, daubs: dbs, hl: PARTS.winCells(G.o, lw.pat, nums, fl), cw: tvc ? Math.round((u ? 42 : 56) * rsc) : u ? 30 : cwp, ch: tvc ? Math.round((u ? 52 : 48) * rsc) : u ? 36 : chp, fs: Math.max(onTV() ? Math.round((u ? 1.25 : 1.3334) * remPx()) : 12, u ? 14 : 13), dot: hexOf(w0.s), label: nm(w0.s) + "'s winning " + noun() });
    wc.appendChild(cEl); var cap = document.createElement("p"); cap.textContent = (you(w0.s) ? "Your" : nm(w0.s) + "'s") + " winning " + noun() + " · " + PU.patName(G.o, lw.pat); wc.appendChild(cap);
  }
  wc.hidden = !wc.firstChild;
  $("winList").innerHTML = rows.map(function (r) {
    var shared = rows.filter(function (x) { return x.rank === r.rank; }).length > 1, mark = r.rank + (shared ? "=" : "");
    return '<li class="' + (r.win ? "is-lead" : "") + '" data-s="' + r.s + '"><span class="bn-fr">' + mark + '</span><span class="bg-token" data-seat="' + SEATNO[r.s] + '" aria-hidden="true">' + esc(initials(r.name)) + '</span><span class="bn-fn">' + esc(r.s === hs() ? r.name + " (you)" : r.name) + '</span><span class="bn-fc">' + plural(r.score, u || G.o.rounds > 1 ? "point" : "win") + (u ? " · " + plural(r.wins, "prize") + " won" : "") + "</span></li>";
  }).join("");
  var fa = G.players[0].st.falses;
  $("winStats").innerHTML = '<li class="bg-stat"><b>' + G.round + "</b><span>" + (G.round === 1 ? "game" : "games") + '</span></li><li class="bg-stat"><b>' + ui.balls + "</b><span>balls called</span></li>" +
    '<li class="bg-stat"><b>' + fmtTime(ms) + "</b><span>time</span></li>" + (hs() >= 0 ? '<li class="bg-stat"><b>' + fa + "</b><span>" + (fa === 1 ? "false Bingo" : "false Bingos") + "</span></li>" : "");
  $("winBox").classList.toggle("is-many", rows.length > 2);
  B.win.open($("winBox"), { focus: "#winAgain" });
  if (B.celebrate && (mine || hs() < 0)) B.celebrate();
  barTitle();
}
function closeWin() { var B = BGU(); if (B && B.win && B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click", function () { closeWin(); Sound.skip(); startGame(); showSetup(false); armBack(); });
$("winMenu").addEventListener("click", function () { closeWin(); $("menuBtn").click(); });
document.addEventListener("keydown", function (e) {
  var B = BGU(); if (!B || !B.win || !B.win.isOpen()) return;
  if (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack" || e.keyCode === 27 || e.keyCode === 4) { e.preventDefault(); closeWin(); }
});

/* ================= Back, the clock, the page ================= */
function backStep() {
  if (!setupShown()) {
    if (G && inp.conf >= 0) { inp.conf = -1; render(); return "undo"; }
    if (ui.rvDone && ui.rvKind === "hold") { ui.rvDone(); return "reveal"; }
    $("menuBtn").click(); return "menu";
  }
  if (G && $("resumeBtn").style.display !== "none") { $("resumeBtn").click(); return "resume"; }
  return false;
}
document.addEventListener("visibilitychange", function () { if (document.hidden) { clockOff(); save(); } else { clockOn(); lastReal = 0; if (G && !setupShown()) { relayout(); render(); } } });
window.addEventListener("pagehide", function () { save(); });

document.addEventListener("DOMContentLoaded", function () {
  register();
  mountNames(); drawSeats();
  var B = BGU();
  if (window.BingoPhoto && BingoPhoto.on()) try { BingoPhoto.page(); } catch (e) { }   /* the photograph look */
  if (B && B.stage) B.stage(GAME, {}); else if (window.Skins && Skins.apply) { try { Skins.apply(GAME); } catch (e) { } }
  if (B && B.back) B.back.on(backStep);
  else window.__tvBack = function () {
    if (window.Sound && Sound.panelOpen && Sound.panelOpen()) { Sound.closePanel(); return "panel"; }
    var r = backStep(); if (r) return r;
    location.href = $("homeBtn").getAttribute("href"); return "hub";
  };
  if (!B || !B.effects) return;
  document.documentElement.classList.add("bn-luxe");
  if (B.icon) document.querySelectorAll("[data-icon]").forEach(function (el) { if (!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin", B.icon(el.getAttribute("data-icon"))); });
  var hub = hubHref(); ["homeBtn", "backHub", "winHome"].forEach(function (id) { var a = $(id); if (a) a.setAttribute("href", hub); });
  saveBar.refresh(); drawSeats(); layoutPage();
  if (ui.cont && !G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv", function () { drawSeats(); syncStart(); updateMode(); if (G && !setupShown()) render(); });
});

ui.ptr = onTV() ? "key" : coarse() ? "touch" : "mouse";
loadCfg(); setSpeedSeg(); updateMode();
Sound.mountButton(); Sound.music("rummy500");
drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () { }); }

/* ================= test hooks (tests only) ================= */
/* the table as drawn against the engine's state: [] = the same. quick = skip the layout-dependent parts */
function cardDiff(quick) {
  var d = [];
  if (!G || setupShown() || !$("bnBig")) return d;
  var o = G.o, last = G.calls.length ? G.calls[G.calls.length - 1] : 0;
  var big = $("bnBig").querySelector(".bgp-ball__n"), bn = big && !$("bnBig").classList.contains("is-empty") ? +big.textContent : 0;
  if (bn !== last) d.push("ball " + bn + "/" + last);
  var lit = Array.prototype.map.call($("bnPan").querySelectorAll(".bgp-t.is-on"), function (e) { return +e.getAttribute("data-n"); }).sort(function (a, b) { return a - b; });
  if (!$("bnPan").hidden && lit.join() !== G.calls.slice().sort(function (a, b) { return a - b; }).join()) d.push("tote " + lit.length + "/" + G.calls.length);
  var seat = hs() >= 0 ? 0 : 0;
  Array.prototype.forEach.call(document.querySelectorAll("#bnCards .bn-cw"), function (w) {
    var k = +w.getAttribute("data-k"), cells = w.querySelectorAll(".bgp-c");
    Array.prototype.forEach.call(cells, function (c) {
      var i = +c.getAttribute("data-i"), want = G.cards[seat][k][i] === 0 ? !PU.is90(o) : !!G.db[seat][k][i], has = c.classList.contains("is-daub");
      if (want !== has) d.push("card " + k + " cell " + i + " " + has + "/" + want);
      if (G.cards[seat][k][i] !== +c.getAttribute("data-n")) d.push("card " + k + " number " + i);
    });
  });
  var txt = $("bnCnt").textContent; if (last && txt.indexOf("Ball " + G.calls.length + " of " + G.M) !== 0) d.push("count '" + txt + "'");
  return d;
}
function domState() {
  var cells = Array.prototype.map.call(document.querySelectorAll("#bnCards .bn-cw"), function (w) { return Array.prototype.map.call(w.querySelectorAll(".bgp-c"), function (c) { return c.classList.contains("is-daub") ? 1 : 0; }); });
  return { cards: cells, count: $("bnCnt").textContent, status: $("bnStatusT").textContent, bingo: $("bnBL").textContent, bingoSub: $("bnBS").textContent, mode: ui.btn ? ui.btn.mode : "",
    seats: Array.prototype.map.call(document.querySelectorAll("#bnSeats .bn-seat"), function (e) { return e.textContent; }), tab: Array.prototype.map.call(document.querySelectorAll("#bnTabs .bn-tab"), function (e) { return e.textContent; }) };
}
window.__bingo = {
  get G() { return G; }, get T() { return T; }, inp: inp, ui: ui, cfg: cfg, counters: counters, get stats() { return stats; }, get gt() { return gt; },
  tap: function (k, i) { var V = viewH(); return tapCellUI(k || 0, i, V.cards[k || 0][i], null); },
  claim: onBingo, next: doDeal, pause: togglePause, ff: function (on) { ui.ff = on == null ? !ui.ff : !!on; render(); },
  startGame: startGame, render: render, cardDiff: cardDiff, domState: domState, mismatches: function () { return ui.mismatch; }, mismatchText: function () { return ui.mmText; },
  step: function (ms) { gt += ms; loop(); },
  state: function () {
    return { over: !!(G && G.over), ph: G ? G.ph : "", round: G ? G.round : 0, calls: G ? G.calls.length : 0, cw: !!(G && G.cw), busy: ui.fxBusy > 0, rev: $("bnRev").classList.contains("is-on"), gate: ui.rvKind === "gate", rvKind: ui.rvKind, paused: ui.manualPause,
      ff: ui.ff, setup: setupShown(), winShown: ui.winShown, finished: ui.finished, gen: gen, wide: ui.wide, short: ui.short, mode: ui.btn ? ui.btn.mode : "", conf: inp.conf, cur: inp.cur, planned: Object.keys(plan).length, nextIn: T ? Math.round(T.nextCallAt - gt) : -1, gt: Math.round(gt), tv: onTV(), me: hs(), sg: G ? G.sg : 0 };
  },
  /* set the position (the engine's own _rig keeps its invariants) and let the table go on from it: see engine.js _rig */
  rig: function (r) {
    if (!G || G.over) return false;
    try { E._rig(G, r); } catch (e) { ui.rigError = String(e && e.message || e); return false; }
    gen++; plan = {}; cpuDirty = true; ui.claimers = []; ui.act = {}; ui.note = null; inp.cur = 0; inp.conf = -1; inp.res = null; if (T) { T.cwAt = G.cw ? gt : -1; T.nextCallAt = gt + (r.callIn != null ? r.callIn : PU.speedOf(cfg.speed)[2]); }
    $("bnCards")._sig = null; ui.names = names(); render(); save(); return true;
  },
  callNow: function () { var r = T.call(gt); if (r) handle(r); return r; }
};
})();
