/* YAHTZEE (the Scandinavian Yatzy and Triple Yahtzee too): the page controller: setup, the table, the pace of every move, the computers' beat, Menu, saves, TV and the Victory screen.
   The rules live in engine.js (pure: no DOM, no clock), the computers' play in brain.js, the dice and the pure helpers in board.js and the paper score sheet in sheet.js; this file drives them.
   TURN INPUT (one rule, written down). A turn is: Roll, then up to (rolls - 1) more rolls keeping the dice you hold, then one box of the scorecard.
   - HOLD: tap a die (click it, press 1 to 5, or OK on it on the TV) to hold it: a held die is raised, ringed in gold AND labelled "HELD". Holds are local until "Roll again", which sends keep = the held dice.
     All five held: the button is off ("Pick a box"); a hold change clears the picked box.
   - SCORE: tap a box (a click, OK on the TV) and it LIGHTS UP and the big button reads "Score 25 in Full House" (a zero warns: "Score 0 in Ones", red); the button writes it in (a double click on the box,
     OK on the lit box on the TV, Enter on a desktop do the same). Another tap on a box moves the pick, a tap on the lit box (a touch) or Cancel clears it. A box the Joker rule forbids is off and says why.
     Triple Yahtzee: the same, with the box IN A COLUMN ("Score 40 in Large Straight, column 2"); the move carries the column (col 0..2).
   - Desktop: Space or R rolls, 1-5 hold, Enter scores the picked box, hovering a box marks it and tells its points. TV: the D-pad moves between the dice, the buttons and the open boxes; Back = undo the pick,
     then clear the holds, then Menu.
   - Phones show one scorecard at a time (the player on turn) with a strip of everybody's totals above it; tap a name to look at another card (the turn does not change).
     The same goes for Triple Yahtzee with more than three players on a window that is not the TV (three columns each).
   - play(move): apply to the engine, save, replay the engine's events on the display state (the rolled dice tumble, a score pops in), redraw everything from G (sync()), then drive(). A reload or Continue draws the same table.
   - The computers: a visible thinking beat (the search runs after a short delay so the indicator paints first), then the kept dice are marked HELD, then they roll. */
(function () {
"use strict";
var YZ = window.Yahtzee, E = YZ.Engine, YP = window.YahtzeePage, PU = YP.Pure, PB = YP.Board, SH = YZ.Sheet;
function BR() { return YZ.Brain || null; }
var $ = function (id) { return document.getElementById(id); };
var GAME = "yahtzee", CFGKEY = "yahtzee_cfg";
var SEATNO = [2, 7, 8, 4, 5, 10, 3, 1];   // the theme's seat colours: blue, orange, pink, yellow, purple, bronze, green, red (the Party game's eight)
function turbo() { var t = +window.__yzTurbo; return t > 0 ? t : 1; }            // tests only: scales every animation and pause
function speedFactor() { return (({ slow: 1.75, fast: 0.5 })[window.bgGameSpeed] || 1) * turbo(); }
function sp(ms, floor) { return Math.max(Math.round((floor == null ? 120 : floor) * turbo()), Math.round(ms * speedFactor())); }   // an animation
function dl(ms) { return Math.round(ms * speedFactor()); }                       // a pause between moves
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function normSpeed(v) { return v === "slow" || v === "fast" ? v : "medium"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function BG() { return window.BGUI || null; }
function luxe() { var B = BG(); return !!(B && B.sheet && B.effects && document.documentElement.classList.contains("yz-luxe")); }
function onTV() { return document.documentElement.hasAttribute("data-tv"); }
function icon(n) { var B = BG(); return B && B.icon ? B.icon(n) : ""; }
function reduced() { var B = BG(); return document.documentElement.getAttribute("data-motion") === "reduce" || !!(B && B.reducedMotion && B.reducedMotion()); }
function calm() { var rm = false; try { rm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { } return rm || reduced() || document.documentElement.getAttribute("data-effects") === "reduced" || document.hidden; }
function coarse() { try { return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } }
function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
var initials = PU.initials;

/* ================= registration: the new-game hooks ================= */
var GLYPHS = {   // a die showing five, strokes only (the icon style: 24 x 24, round caps)
  yahtzeedice: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4.2"/><circle cx="8.6" cy="8.6" r=".95"/><circle cx="15.4" cy="8.6" r=".95"/><circle cx="12" cy="12" r=".95"/><circle cx="8.6" cy="15.4" r=".95"/><circle cx="15.4" cy="15.4" r=".95"/>'
};
var registered = false;
function register() {
  var B = BG(); if (!B || registered) return; registered = true;
  if (B.icon && B.icon.add) { Object.keys(GLYPHS).forEach(function (k) { B.icon.add(k, GLYPHS[k]); }); if (B.icon.seal && B.icon.seal.set) B.icon.seal.set(GAME, "yahtzeedice"); }
  if (B.stage && B.stage.register) B.stage.register(GAME, { motifs: ["yahtzeedice", "star", "yahtzeedice", "dice"] });
}

/* ================= state ================= */
var ROLES = ["you", "friend", "cpu"], SKILLS = ["easy", "medium", "hard", "expert"], SKILLNAME = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };
function defaults() { return { version: "yahtzee", over: {}, n: 2, roles: ["you", "cpu", "cpu", "cpu", "cpu", "cpu", "cpu", "cpu"], skills: ["medium", "medium", "medium", "medium", "medium", "medium", "medium", "medium"], speed: "medium" }; }
var cfg = defaults();
var G = null, D = null, gen = 0, timer = null, busy = false;
var ui = { intro: false, finished: -1, winShown: -1, result: false, cont: false, rulesOpen: false, S: PU.fresh(5), held: [], view: 0, viewKey: "", hv: "", ptr: "mouse", one: false, jk: "", fpClosedAt: 0, log: [], msg: { t: "", k: "" },
  say: null, sayT: 0, cpuRun: false, thinking: -1, turnKey: "", cmp: false, humanActed: false, confirmAt: 0, tapAt: 0, hint: null, newCell: null, anim: false, cueTok: 0, tableWait: false, cat: [], pot: null, potKey: "", lastFocusKey: "" };
var dice = null, card = null, cats = [], mismatch = 0, mmText = "", counters = { steps: 0, plays: 0, taps: 0 }, stats = { ms: 0, maxThink: 0 }, clock0 = 0, nameUI = null, lastRolls = -1;

function loadCfg() { try { var s = JSON.parse(localStorage.getItem(CFGKEY) || "null"); if (s && typeof s === "object") applyCfg(s); } catch (e) { } }
function saveCfg() { try { localStorage.setItem(CFGKEY, JSON.stringify(cfg)); } catch (e) { } }
function applyCfg(s) {
  var d = defaults(), i;
  cfg.version = versionOf(s.version).id; cfg.over = (s.over && typeof s.over === "object") ? JSON.parse(JSON.stringify(s.over)) : {};
  cfg.n = clamp(+s.n | 0 || d.n, E.MINP, E.MAXP);
  for (i = 0; i < 8; i++) {
    cfg.roles[i] = (s.roles && ROLES.indexOf(s.roles[i]) >= 0) ? s.roles[i] : d.roles[i];
    cfg.skills[i] = (s.skills && SKILLS.indexOf(s.skills[i]) >= 0) ? s.skills[i] : d.skills[i];
  }
  cfg.speed = normSpeed(s.speed); fixRoles();
}
function versionOf(id) { return E.VERSIONS.filter(function (v) { return v.id === id; })[0] || E.VERSIONS[0]; }
function fixRoles() {
  cfg.n = clamp(cfg.n | 0, E.MINP, E.MAXP);
  var seen = false, i;
  for (i = 0; i < 8; i++) {
    if (ROLES.indexOf(cfg.roles[i]) < 0) cfg.roles[i] = "cpu";
    if (SKILLS.indexOf(cfg.skills[i]) < 0) cfg.skills[i] = "medium";
    if (i < cfg.n && cfg.roles[i] === "you") { if (seen) cfg.roles[i] = "friend"; seen = true; }
  }
}
function humanSeatsCfg() { var a = [], i; for (i = 0; i < cfg.n; i++) if (cfg.roles[i] !== "cpu") a.push(i); return a; }
function rawOpts() { var x = {}, k; for (k in cfg.over) x[k] = cfg.over[k]; return E.versionOpts(cfg.version, x); }
function curOpts() { return E.normalize(rawOpts(), cfg.n); }
function isHuman(s) { return !!(G && G.players[s] && G.players[s].human); }
function nHumans() { return G ? G.players.filter(function (p) { return p.human; }).length : 0; }
function anyHuman() { return nHumans() > 0; }
function hotSeat() { return nHumans() > 1; }
function liveGame() { return !!(G && !G.over); }
function setupShown() { return $("setup").style.display !== "none"; }
function paused() { return liveGame() && setupShown(); }
function nm(s) { return (G && G.players[s] && G.players[s].name) || "Player " + (s + 1); }
function you(s) { return nm(s) === "You"; }
function vb(s, plain, third) { return you(s) ? plain : third; }
function word() { return G && G.o.version === "yatzy" ? "Yatzy" : "Yahtzee"; }
function isTriple() { return !!(G && G.o.version === E.TRIPLE); }
function nCols() { return G && G.o.version === E.TRIPLE ? E.NCOLS : 1; }
function humanToAct() { return !!(G && !G.over && !ui.intro && !busy && !paused() && isHuman(G.turn)); }

/* the play clock (Victory's time): it runs while the table is on screen */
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
function focusTV(el) { var B = BG(); if (el && B && B.focus && B.focus.enabled && onTV()) setTimeout(function () { if (el.isConnected && !el.hidden && el.getClientRects().length && !el.disabled && el.getAttribute("aria-disabled") !== "true") B.focus.set(el); }, 0); }
function armBack() { var B = BG(); if (B && B.back && B.back.arm) B.back.arm(); }
function hubHref() { var B = BG(); return B && B.back && B.back.hub ? B.back.hub() : "../index.html"; }

/* ================= names and seats (setup) ================= */
function humanNames(n) { var B = BG(); if (!n) return []; return nameUI && B && B.names ? B.names.list(n, nameUI.values()) : null; }
function mountNames() {
  var B = BG(); if (!B || !B.names || nameUI) return;
  nameUI = B.names.mount("#nameCard", { count: Math.max(1, humanSeatsCfg().length),
    seat: function (i) { var h = humanSeatsCfg(); return SEATNO[h[i] != null ? h[i] : i]; },
    label: function (i, n) { var h = humanSeatsCfg(); return n > 1 ? "Player " + ((h[i] != null ? h[i] : i) + 1) + "'s name" : "Your name"; },
    onChange: function () { drawSeats(); } });
}
function cpuNames(n, human) { var a = []; try { if (window.Names && n > 0) a = window.Names.pick(n, (human || []).concat(["You"])) || []; } catch (e) { } while (a.length < n) a.push("Computer " + (a.length + 1)); return a; }
function seatLabels() {
  var hs = humanSeatsCfg(), hn = humanNames(hs.length) || hs.map(function (x, k) { return hs.length === 1 ? "You" : "Player " + (k + 1); }), out = [], i;
  for (i = 0; i < cfg.n; i++) { var k = hs.indexOf(i); out.push(k >= 0 ? hn[k] : "Computer"); }
  return out;
}

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box, attr, fn) {
  var a = document.activeElement, k = (a && a !== document.body && box.contains(a)) ? a.getAttribute(attr) : null;
  fn();
  if (k === null) return;
  focusIn(box.querySelector("[" + attr + '="' + k + '"]:not([disabled])') || box.querySelector("button.on:not([disabled])") || box.querySelector("button:not([disabled]), select, input"));
}
function tagText(s) { return String(s).replace(/ - /g, " · "); }
function tagHTML(house) { return house ? '<span class="bg-tag bg-tag--house">house</span>' : '<span class="bg-tag bg-tag--official">official</span>'; }
function drawVersions() {
  var vs = $("versions");
  if (!vs.querySelector(".bg-version")) {
    vs.innerHTML = E.VERSIONS.map(function (v) { return '<button type="button" class="bg-version" role="radio" data-value="' + v.id + '" data-v="' + v.id + '" aria-checked="false"><span class="bg-version__title">' + esc(v.name) + '</span><span class="bg-version__meta">' + esc(tagText(v.tag)) + "</span></button>"; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function (d) { d.addEventListener("click", function () { if (cfg.version !== d.dataset.v) { cfg.version = d.dataset.v; var f = cfg.over.first, r = cfg.over.rolls; cfg.over = {}; if (f) cfg.over.first = f; if (r) cfg.over.rolls = r; } saveCfg(); drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function (d) { var on = cfg.version === d.dataset.v; d.classList.toggle("on", on); d.setAttribute("aria-checked", String(on)); });
  var v = versionOf(cfg.version), o = curOpts();
  $("versionDesc").innerHTML = "<b>" + esc(v.name) + ".</b> " + esc(v.desc);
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
  fixRoles();
  var n = cfg.n, hs = humanSeatsCfg(), nh = hs.length, tv = onTV();
  stepper($("seatSeg"), "players at the table", function () { return cfg.n; }, function (v) { cfg.n = clamp(v, E.MINP, E.MAXP); }, E.MINP, E.MAXP);
  if (nameUI) { nameUI.count(Math.max(1, nh)); nameUI.refresh && nameUI.refresh(); }
  $("namesSec").hidden = nh === 0;
  var labels = seatLabels(), list = $("seatList");
  keepFocus(list, "data-fk", function () {
    list.innerHTML = labels.map(function (lab, i) {
      var r = cfg.roles[i], cpu = r === "cpu";
      return '<li class="yz-srow" data-i="' + i + '"><span class="bg-token" data-seat="' + SEATNO[i] + '" aria-hidden="true">' + esc(initials(lab)) + '</span><span class="yz-slab">Seat ' + (i + 1) + "<small>" + esc(cpu ? "Computer · " + SKILLNAME[cfg.skills[i]] : lab + (r === "friend" ? " · a friend on this " + (tv ? "TV" : "device") : "")) + "</small></span>" +
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat ' + (i + 1) + ' is">' + ROLES.map(function (x) { var on = r === x; return '<button type="button" data-r="' + x + '" data-fk="r' + i + x + '" class="' + (on ? "on" : "") + '" aria-pressed="' + on + '">' + (x === "you" ? "You" : x === "friend" ? "Friend" : "Computer") + "</button>"; }).join("") + "</div>" +
        '<label class="yz-skill"' + (cpu ? "" : " hidden") + "><span>Skill</span><select class=\"bg-select\" data-fk=\"s" + i + '" data-s="' + i + '" aria-label="Seat ' + (i + 1) + ' computer skill">' + SKILLS.map(function (k) { return '<option value="' + k + '"' + (cfg.skills[i] === k ? " selected" : "") + ">" + SKILLNAME[k] + "</option>"; }).join("") + "</select></label></li>";
    }).join("");
    list.querySelectorAll(".yz-srow").forEach(function (li) {
      var i = +li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function (b) { b.addEventListener("click", function () { cfg.roles[i] = b.dataset.r; saveCfg(); drawSetup(); }); });
      var sel = li.querySelector("select"); if (sel) sel.addEventListener("change", function () { cfg.skills[i] = sel.value; saveCfg(); drawSetup(); });
    });
  });
  $("seatTokens").innerHTML = labels.map(function (x, i) { return '<span class="bg-token" data-seat="' + SEATNO[i] + '" aria-hidden="true">' + esc(initials(x)) + "</span>"; }).join("");
  var o = curOpts();
  $("seatHead").textContent = n === 1 ? "Solitaire: one player" : n + " at the table" + (nh === 0 ? " · watch mode" : nh > 1 ? " · " + nh + " share this " + (tv ? "TV" : "device") : "");
  $("seatNote").textContent = (n === 1 ? "You play alone and try to beat your best score. " : "") + plural(E.versionInfo(o.version).rounds, "round") + " · " + plural(o.rolls, "roll") + " a turn" + (nh > 1 ? " · pass the " + (tv ? "remote" : "device") + " on each turn" : "");
  $("seatDesc").textContent = "1 to 8 players. Each seat is you, a friend on this " + (tv ? "TV" : "device") + ", or a computer. 0 people = watch the computers play.";
  drawFirst();
  var nc = n - nh;
  $("skillNote").hidden = !nc;
  $("skillNote").textContent = nc ? ((YZ.Brain && YZ.Brain.NOTE) || "Skill sets how well the computer plays.") + (o.version === "yatzy" ? " In Yatzy, Expert plays like Hard." : "") + (o.version === E.TRIPLE ? " In Triple Yahtzee the computers choose the column too." : "") : "";
  syncStart();
}
var FIRSTDESC = { roll: "Everyone rolls all five dice and the highest total goes first (a tie is rolled again by the tied players). Play then passes to the left.", seat0: "Player 1 goes first and play passes to the left.", rotate: "The start passes to the next player each game." };
function drawFirst() {
  var box = $("firstBox"), n = cfg.n, o = curOpts();
  var row = n >= 2 ? E.houseRows(o.version, n, o).filter(function (h) { return h[0] === "first"; })[0] : null;
  box.hidden = !row; if (!row) return;
  var sel = $("firstSel"), h = "";
  row[3].forEach(function (c) { h += '<option value="' + esc(c[0]) + '"' + (String(o.first) === String(c[0]) ? " selected" : "") + ">" + esc(c[1]) + "</option>"; });
  if (sel.innerHTML !== h) sel.innerHTML = h;
  sel.value = String(o.first);
  $("firstTitle").innerHTML = esc(row[1]) + " " + tagHTML(row[4]);
  $("firstDesc").textContent = FIRSTDESC[o.first] || "";
  if (!sel._w) { sel._w = 1; sel.addEventListener("change", function () { cfg.over.first = sel.value; saveCfg(); drawSetup(); }); }
}
/* a short rules reminder, from the options in force */
function drawHow() {
  var o = curOpts(), v = o.version, y = v === "yatzy", t3 = v === E.TRIPLE, vi = E.versionInfo(v), nb = vi.boxes, ub = E.ubValue(o), h = [];
  h.push("<b>A turn:</b> roll the five dice. Tap dice to <b>hold</b> them and roll the rest again, up to " + plural(o.rolls, "roll") + " in all. Then write the dice in <b>one box</b> of your score card" + (t3 ? ", in any of its three columns" : "") + ".");
  h.push("<b>Boxes:</b> " + nb + " boxes, one a turn, " + vi.rounds + " rounds. A box can only be used once; if nothing fits you must <b>scratch</b> a box for 0.");
  h.push("<b>Upper section:</b> Ones to Sixes count the dice of that number. " + E.UPPER_AT + " or more there earns a <b>" + ub + "-point bonus</b>" + (t3 ? " in that column" : "") + ".");
  if (t3) h.push("<b>Three columns:</b> every column is a whole Yahtzee card at face value, with its own total and its own upper bonus. You add the three totals for your grand total. The three Yahtzee boxes are your three Yahtzees" + (o.yBonus ? "; after all three are filled each extra Yahtzee is a <b>Joker</b> and earns <b>100 more</b> when " + (o.ybWhen === "any" ? "at least one of them holds 50" : "all three hold 50") : "") + ".");
  else if (y) h.push("<b>" + "Yatzy:" + "</b> five of a kind is 50. One Pair and Two Pairs add up the pairs. Small Straight is 1-2-3-4-5 (15), Large Straight 2-3-4-5-6 (20). No Jokers and no extra bonus.");
  else h.push("<b>Yahtzee:</b> five of a kind is 50" + (o.yBonus ? ", and <b>100 more</b> for every extra Yahtzee" : "") + (o.joker === "forced" ? ". A second Yahtzee is a <b>Joker</b> and must go where the rules say." : o.joker === "free" ? ". A second Yahtzee is a Joker you may place in any open box." : ".") + "");
  h.push("<b>The end:</b> after the last round the highest " + (t3 ? "grand total" : "total") + " wins" + (cfg.n > 1 ? "; ties share a place." : "."));
  $("howList").innerHTML = h.map(function (x) { return "<li>" + x + "</li>"; }).join("");
}
function noopRow(h, o, n) {
  if (h[2] !== "bool") return false;
  var key = h[0], a = JSON.parse(JSON.stringify(o)), b = JSON.parse(JSON.stringify(o)); a[key] = true; b[key] = false; E.normalize(a, n); E.normalize(b, n);
  return a[key] === b[key];
}
function houseList(o, n) { return E.houseRows(o.version, n, o).filter(function (h) { return h[0] !== "first" && !noopRow(h, o, n); }); }
function drawHouse() {
  var o = curOpts(), n = cfg.n, box = $("houseRules");
  keepFocus(box, "data-k", function () {
    box.innerHTML = "";
    houseList(o, n).forEach(function (h) {
      var key = h[0], tag = tagHTML(h[4]), row, ds = E.houseDesc(o.version, key) || "";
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
  return houseList(o, n).filter(function (h) { return String(o[h[0]]) !== String(base[h[0]]); }).length + (n >= 2 && o.first !== base.first ? 1 : 0);
}
function syncRules() {
  var n = changedRules(), v = versionOf(cfg.version), open = ui.rulesOpen;
  $("rulesDesc").textContent = n ? n + (n === 1 ? " rule" : " rules") + " changed from " + v.name : "As in " + v.name + ". Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded", String(open)); $("houseRules").hidden = !open; $("rulesLegend").hidden = !open;
}
$("rulesToggle").addEventListener("click", function () { ui.rulesOpen = !ui.rulesOpen; syncRules(); });
function segSet(box, attr, val) { box.querySelectorAll("button").forEach(function (x) { var on = x.getAttribute(attr) === val; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); }); }
function setSpeedSeg() { cfg.speed = normSpeed(cfg.speed); window.bgGameSpeed = cfg.speed; segSet($("speedSeg"), "data-s", cfg.speed); }
$("speedSeg").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { cfg.speed = b.dataset.s; setSpeedSeg(); saveCfg(); save(); }); });
function drawSetup() { drawVersions(); drawSeats(); drawHouse(); drawHow(); setSpeedSeg(); syncStart(); }
function seatSummary() { var h = humanSeatsCfg().length, n = cfg.n; return n === 1 ? (h ? "1 player" : "1 computer") : h === 0 ? n + " computers" : h === n ? n + " people" : h + (h === 1 ? " person" : " people") + " + " + (n - h) + (n - h === 1 ? " computer" : " computers"); }
function subParts(parts) { return parts.map(function (s, i) { return '<span class="yz-nw">' + esc(s) + (i < parts.length - 1 ? " ·" : "") + "</span>"; }).join(" "); }
function syncStart() {
  var rb = $("resumeBtn"), sb = $("startBtn"), resumable = rb.style.display !== "none";
  $("startLabel").textContent = resumable ? "New game" : "Start " + versionOf(cfg.version).name;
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
  if (G && !G.over) s = "Round " + Math.min(G.round, G.R) + " of " + G.R + " · " + versionOf(G.o.version).name;
  $("resumeLabel").textContent = "Resume"; $("resumeSub").textContent = s;
}
function joinNames(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function resultLine() {
  var ws = G.winners || [], best = G.tot[ws[0]];
  if (ws.length > 1) return joinNames(ws.map(nm)) + " tie with " + best + ".";
  return nm(G.winner) + vb(G.winner, " win", " wins") + " with " + best + ".";
}
function menuResult() {
  if (!resultDue()) return;
  ui.result = true; $("resumeBtn").style.display = "block";
  $("resumeLabel").textContent = "See the result"; $("resumeSub").textContent = G.n === 1 ? "You scored " + G.tot[0] : G.winners.length > 1 ? "A tie at the top" : nm(G.winner) + vb(G.winner, " win", " wins");
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on, resume) {
  var s = $("setup"), b = document.body, se = document.scrollingElement || document.documentElement, y = se.scrollTop;
  if (on) { clockOff(); }
  s.style.display = on ? "" : "none";
  b.classList.toggle("yz-in-setup", on); b.classList.toggle("bg-app--scene", on); b.classList.toggle("bg-app--felt", !on);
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
    tvFocus(true);
  }
  barTitle();
  var B = BG(); if (luxe() && B.toast && B.toast.place) B.toast.place();
}
function barTitle() {
  var e = $("barEyebrow"); if (!e) return;
  var t = paused() ? "Paused" : setupShown() ? (liveGame() ? "Game in progress" : (ui.result ? "Game over" : "New game")) : (!G ? "New game" : (G.over && (!busy)) ? "Game over" : ui.intro ? "Who goes first?" : "Round " + Math.min(D ? D.round : G.round, G.R) + " of " + G.R);
  if (e.textContent !== t) e.textContent = t;
}

/* ================= saving ================= */
function pack() { if (!G) return null; return { G: JSON.parse(JSON.stringify(G)), cfg: JSON.parse(JSON.stringify(cfg)), stats: { ms: Math.round(playMs()) } }; }
function save() { if (!G) return; if (G.over) { Saves.del(GAME, "auto"); return; } var pk = pack(); if (pk) Saves.auto(GAME, pk); }
function loadSaved(d) {
  if (!d || !d.G || d.G.id !== "yahtzee" || d.G.v !== E.VER) throw new Error("not a Yahtzee save");
  var bad = E.check(d.G); if (bad.length) throw new Error("save fails its check: " + bad[0]);
  gen++; clearTimeout(timer); busy = false; resetTransient();
  G = d.G; if (d.cfg) applyCfg(d.cfg);
  setSpeedSeg();
  stats = { ms: Math.max(0, +((d.stats || {}).ms) || 0), maxThink: 0 }; clock0 = 0;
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
/* a fresh page with an unfinished game saved: the dock offers Continue (gold) next to New game, so it is on screen without scrolling */
function contOffer() {
  ui.cont = false; if (G) return false;
  var a = null; try { a = Saves.get ? Saves.get(GAME, "auto") : null; } catch (e) { a = null; }
  var d = a && a.data; if (!d || !d.G || d.G.over || d.G.id !== "yahtzee") return false;
  ui.cont = true; $("resumeBtn").style.display = "block"; $("resumeLabel").textContent = "Continue";
  $("resumeSub").textContent = "Round " + Math.min(+d.G.round || 1, +d.G.R || 13) + " of " + (+d.G.R || 13) + " · " + versionOf(d.G.o && d.G.o.version).name + (Saves.when && a.ts ? " · " + Saves.when(a.ts) : "");
  syncStart(); return true;
}
// the new game is set before the table shows, so the old game never flashes back
$("startBtn").addEventListener("click", function () { Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function resetTransient() {
  ui.cpuRun = false; ui.thinking = -1; ui.S = PU.fresh(5); ui.held = []; ui.hv = ""; ui.hint = null; ui.turnKey = ""; ui.msg = { t: "", k: "" }; ui.say = null; ui.log = []; ui.humanActed = false;
  ui.newCell = null; ui.anim = false; ui.pot = null; ui.potKey = ""; ui.viewKey = ""; clearTimeout(ui.sayT); ui.cueTok++;
  var cu = $("yzCue"); if (cu) { cu.style.opacity = ""; }
}
function startGame(prev) {
  gen++; clearTimeout(timer); busy = false; resetTransient();
  fixRoles();
  var n = cfg.n, hs = humanSeatsCfg(), hn = humanNames(hs.length) || hs.map(function (x, k) { return hs.length === 1 ? "You" : "Player " + (k + 1); }), cn = cpuNames(n - hs.length, hn), hi = 0, ci = 0, i, players = [];
  for (i = 0; i < n; i++) { var h = cfg.roles[i] !== "cpu"; players.push({ name: h ? hn[hi++] : cn[ci++], human: h, skill: h ? null : cfg.skills[i], color: String(i) }); }
  G = E.newGame(curOpts(), players, null, prev || null);
  stats = { ms: 0, maxThink: 0 }; clock0 = 0; ui.winShown = -1; ui.result = false; ui.finished = -1; ui.rid=recId(); ui.intro = true;
  var br = BR();
  if (br && br.preload && (G.o.version === "yahtzee" || G.o.version === E.TRIPLE) && players.some(function (p) { return !p.human && p.skill === "expert"; })) { try { br.preload(); } catch (e) { } }
  startUI(); save();
}
function startUI() {
  Sound.music("rummy500");
  cats = E.categories(G.o.version);
  dice = PB.dice($("yzDice"), G.nd, function (i) { tapDie(i); });
  updateCmp();
  card = SH.render($("yzCard"), { version: G.o.version, cats: cats, nCols: nCols(), players: G.players.map(function (p, s) { return { name: p.name, seat: SEATNO[s] }; }), ubAt: E.UPPER_AT, ubVal: E.ubValue(G.o), ybVal: E.YB,
    showYb: G.o.version !== "yatzy" && !!G.o.yBonus }, { onPick: function (s, id, col) { tapBox(id, s, col); } });
  card._key = ""; ui.tvKey = ""; ui.tvPick = null; $("yzCardBox").scrollTop = 0;   /* a new game starts at the top of the card */
  D = PU.publicOf(G); ui.S = PU.fresh(G.nd); ui.held = []; lastRolls = -1;
  buildStrip(); buildRolls();
  $("yzVer").textContent = versionOf(G.o.version).name;
  renderAll();
}

/* ================= layout ================= */
/* cmp = a phone (upright or sideways): one scorecard at a time under a strip of players. one = the same on a window that is not a phone when Triple Yahtzee has too many columns (more than three players) */
function updateCmp() {
  var c = false; try { c = !onTV() && !!(window.matchMedia && matchMedia("(max-width: 36em), (max-height: 31.25em)").matches); } catch (e) { c = false; }
  var one = c;
  if (!one && !onTV() && G) {   // a window that is not a phone: one sheet at a time when every column would not fit the card box
    var cells = nCols() * G.n, bw = $("yzCardBox").clientWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    var need = (cells <= 2 ? 16 : cells <= 3 ? 12 : 9.5) + cells * (nCols() > 1 ? 3.4 : 4.2) + .6;
    one = bw > 0 ? bw < need * rem : cells > 9;
  }
  var ch = c !== ui.cmp || one !== ui.one; ui.cmp = c; ui.one = one;
  document.documentElement.classList.toggle("yz-cmp", c); document.documentElement.classList.toggle("yz-one", one);
  return ch;
}
function layoutPage() {
  var bar = document.querySelector(".bg-topbar"); if (bar) { var h = bar.getBoundingClientRect().height; if (h > 0) document.documentElement.style.setProperty("--yz-bar", Math.round(h) + "px"); }
  if (updateCmp() && G && card) { card._key = ""; renderCard(); renderStrip(); }
  else if (G && card && D) renderCard();   /* the TV fits the card again when its box changed size; a phone keeps a row at the end of the card's box */
}
var rafT = 0;
function relayout() { if (rafT) return; rafT = requestAnimationFrame(function () { rafT = 0; layoutPage(); }); }
if (window.ResizeObserver) { try { new ResizeObserver(relayout).observe(document.documentElement); } catch (e) { } }
window.addEventListener("resize", relayout);
window.addEventListener("orientationchange", function () { setTimeout(relayout, 120); });

/* ================= drawing the table from the display state ================= */
function dKey() { return gen + ":" + (D ? D.round + ":" + D.cur + ":" + (D.over ? 1 : 0) : ""); }
function viewSeat() {
  if (!D) return 0;
  if (ui.viewKey === dKey() && ui.view >= 0 && ui.view < G.n) return ui.view;
  return D.over ? (G.winner >= 0 ? G.winner : 0) : D.cur;
}
function heldNow(i) { return humanToAct() ? !!ui.S.holds[i] : !!ui.held[i]; }
function curPot() {
  if (!G || busy || G.over || G.rolled < 1) return null;
  var k = gen + ":" + G.turns + ":" + G.turn + ":" + G.rolled;
  if (ui.potKey !== k) { ui.potKey = k; try { ui.pot = PU.potMap(G, G.turn); } catch (e) { ui.pot = null; } }
  return ui.pot;
}
function renderTop() {
  if (!G || !D) return;
  var over = D.over, s = over ? (G.winner >= 0 ? G.winner : 0) : D.cur;
  var tok = $("yzTok"), ini = initials(nm(s));
  if (tok.getAttribute("data-seat") !== String(SEATNO[s])) tok.setAttribute("data-seat", String(SEATNO[s]));
  if (tok.textContent !== ini) tok.textContent = ini;
  var t = over ? (G.n === 1 ? "Final score " + G.tot[0] : G.winners.length > 1 ? "A tie at the top" : nm(G.winner) + vb(G.winner, " win", " wins")) : ui.intro ? "Who goes first?" : (you(s) ? "Your turn" : nm(s) + "'s turn");
  var sub = over ? "All " + G.R + " rounds are played" : (G.n === 1 ? "Round " : "Round ") + Math.min(D.round, D.R) + " of " + D.R + (D.rolled ? " · roll " + D.rolled + " of " + D.rolls : "");
  if ($("yzTurnT").textContent !== t) $("yzTurnT").textContent = t;
  if ($("yzTurnS").textContent !== sub) $("yzTurnS").textContent = sub;
  $("yzRnd").textContent = over ? "Game over" : "Round " + Math.min(D.round, D.R) + " of " + D.R;
}
function renderMsg() {
  var el = $("yzMsg"), m = ui.say ? { t: nm(ui.say.s) + ": “" + ui.say.t + "”", k: "" } : ui.msg;
  if (el.textContent !== m.t) el.textContent = m.t;
  el.classList.toggle("is-win", m.k === "win"); el.classList.toggle("is-bad", m.k === "bad");
  /* the dice of a line stay together ("3\u00a04\u00a05"); on the TV a line wraps once, and the oldest lines go while the column beside the card has no room for them */
  var ol = $("yzLog"), h = (ui.say ? ui.log.slice(-4) : ui.log.slice(-4, -1)).map(function (x) { return '<li class="' + (x.k ? "is-" + x.k : "") + '">' + esc(x.t).replace(/(\d) (?=\d)/g, "$1\u00a0") + "</li>"; }).join("");
  if (ol._h !== h) { ol._h = h; ol.innerHTML = h; }
  logRoom();
}
function logRoom() {
  var ol = $("yzLog"), left = ol && ol.parentNode; if (!onTV() || !left || !left.lastElementChild || !left.clientHeight) return;
  var lb = left.getBoundingClientRect().bottom + 1;
  while (ol.children.length && left.lastElementChild.getBoundingClientRect().bottom > lb) { var li = ol.querySelectorAll("li"), k; for (k = 0; k < li.length; k++) if (li[k].offsetParent !== null) break; if (k >= li.length) break; ol.removeChild(li[k]); }
}
function renderDice() {
  if (!G || !D || !dice) return;
  var act = humanToAct(), canH = act && PU.canToggle(G, G.turn), i;
  for (i = 0; i < G.nd; i++) { if (!ui.anim) dice.face(i, D.dice[i]); dice.held(i, heldNow(i)); dice.enabled(i, canH); }
}
function buildRolls() {
  var h = "", i; for (i = 0; i < G.o.rolls; i++) h += '<span class="yz-rp" aria-hidden="true"></span>';
  $("yzRolls").innerHTML = h + '<span class="yz-rt"></span>'; lastRolls = -1;
}
function renderRolls() {
  if (!G || !D) return;
  var el = $("yzRolls"), dots = el.querySelectorAll(".yz-rp"), i, left = D.rolls - D.rolled;
  for (i = 0; i < dots.length; i++) dots[i].classList.toggle("is-used", i < D.rolled);
  var t = D.over ? "" : D.rolled === 0 ? plural(D.rolls, "roll") + " this turn" : left > 0 ? plural(left, "roll") + " left" : "No rolls left";
  var tx = el.querySelector(".yz-rt"); if (tx && tx.textContent !== t) tx.textContent = t;
}
function hintText() {
  if (!G) return "";
  if (ui.hint && Date.now() < ui.hint.until) return ui.hint.t;
  var act = humanToAct();
  if (!G.over && ui.tableWait) return "Loading the Expert brain...";
  if (!G.over && ui.thinking >= 0 && !busy) return nm(ui.thinking) + (you(ui.thinking) ? " are" : " is") + " thinking...";
  if (act && ui.hv && !ui.S.pick) { var pot = curPot(), p = pot && pot[ui.hv]; if (p && p.ok) return PU.boxName(G.o.version, p.c) + (isTriple() ? ", column " + ((p.col || 0) + 1) : "") + ": " + p.pts + (p.pts === 1 ? " point" : " points") + (p.pts === 0 ? " (this scratches the box)" : "") + (p.joker ? " (Joker)" : ""); }
  var tap = (onTV() || ui.ptr === "key") ? "press OK on" : ui.ptr === "mouse" ? "click" : "tap";
  var t = PU.hintFor(ui.S, G, { act: act, name: nm(G.turn), busy: busy, intro: ui.intro, hot: hotSeat(), tap: tap });
  if (act && G.rolled > 0) { var jw = PU.jokerWhy(G, G.turn); if (jw) t = jw + ". " + t; }
  return t;
}
function renderHint() { var el = $("yzHint"), t = hintText(); if (el.textContent !== t) el.textContent = t; }
function hint(t, ms) { ui.hint = { t: t, until: Date.now() + (ms || 2800) }; renderHint(); setTimeout(renderHint, (ms || 2800) + 60); }
function renderCtl() {
  if (!G || !D) return;
  var act = humanToAct();
  var gs = PU.goState(ui.S, G, { act: act, name: nm(G.turn), busy: busy, intro: ui.intro });
  var go = $("yzGo"), L = $("yzGoL"), S = $("yzGoS");
  if (L.textContent !== gs.label) L.textContent = gs.label;
  if (S.textContent !== gs.sub) S.textContent = gs.sub;
  go.setAttribute("aria-disabled", String(!gs.on)); go.classList.toggle("is-zero", !!gs.warn); go.setAttribute("data-mode", gs.mode);
  $("yzCancel").setAttribute("aria-disabled", String(!(act && ui.S.pick)));
  renderHint(); hintBar(); renderJoker();
}
function hintBar() {
  var a = document.activeElement, ok = "Select", back = "Menu", act = humanToAct();
  if (a && a.classList && a.classList.contains("yz-die")) ok = ui.S.holds[+a.getAttribute("data-i")] ? "Release" : "Hold";
  else if (a && a.id === "yzGo") { var m = a.getAttribute("data-mode"); ok = m === "score" ? "Score it" : m === "roll" || m === "again" ? "Roll" : "Wait"; }
  else if (a && a.classList && a.classList.contains("ys-bx")) ok = PU.isPicked(ui.S, a.getAttribute("data-r"), +a.getAttribute("data-col")) ? "Score it" : "Pick box";
  else if (a && a.id === "yzCancel") ok = "Cancel";
  if (!setupShown() && act) back = ui.S.pick ? "Undo pick" : PU.nHeld(ui.S) ? "Clear holds" : "Menu";
  var o1 = $("hintOk"), o2 = $("hintBack"); if (o1.textContent !== ok) o1.textContent = ok; if (o2.textContent !== back) o2.textContent = back;
  o1.parentNode.hidden = !!(G && G.over);
}
function buildStrip() {
  var el = $("yzStrip");
  el.innerHTML = G.players.map(function (p, s) { return '<button type="button" class="yz-pill" data-s="' + s + '"><span class="bg-token" data-seat="' + SEATNO[s] + '" aria-hidden="true">' + esc(initials(p.name)) + '</span><span class="yz-pill__n">' + esc(p.name) + '</span><span class="yz-pill__t"></span></button>'; }).join("");
  el.hidden = G.n < 2;
  el.querySelectorAll(".yz-pill").forEach(function (b) { b.addEventListener("click", function () { ui.view = +b.dataset.s; ui.viewKey = dKey(); Sound.sfx("tick"); renderCard(); renderStrip(); }); });
}
function renderStrip() {
  if (!G || !D) return;
  var vw = viewSeat();
  $("yzStrip").querySelectorAll(".yz-pill").forEach(function (b) {
    var s = +b.dataset.s, t = b.querySelector(".yz-pill__t"), tx = D.tot[s] + " pts";
    if (t.textContent !== tx) t.textContent = tx;
    b.classList.toggle("is-view", s === vw); b.classList.toggle("is-turn", !D.over && s === D.cur);
    b.setAttribute("aria-pressed", String(s === vw));
    b.setAttribute("aria-label", nm(s) + ", " + D.tot[s] + " points" + (!D.over && s === D.cur ? ", on turn" : "") + (s === vw ? ", scorecard shown" : ", show scorecard"));
  });
  var strip = $("yzStrip"), cur = strip.querySelector(".is-view");   // 5+ players on a phone: the strip scrolls sideways, keep the shown player's pill in view
  if (cur && strip.scrollWidth > strip.clientWidth + 1) {
    var sr = strip.getBoundingClientRect(), pr = cur.getBoundingClientRect();
    if (pr.left < sr.left) strip.scrollLeft += pr.left - sr.left - 6; else if (pr.right > sr.right) strip.scrollLeft += pr.right - sr.right + 6;
  }
}
/* the sheet layout for this window: the TV fits every player's columns on one screen (rows share the height, how-to-score lines left out unless there is room); a phone shows one player;
   a wide window shows everybody and scrolls inside the sheet box when it must */
function sheetLayout() {
  var NC = nCols(), n = G.n, cells = NC * n, tv = onTV(), one = ui.one, how, lwTv = 0;
  if (tv) {   // the sheet is about 46rem wide beside the dice: the how-to-score words only where the label column can be about 19.5rem or more
    var room = 46 - cells * (NC > 1 ? 2.95 : 4.4) - .5;
    how = room >= 19.5 ? "inline" : "off"; lwTv = how === "inline" ? Math.min(22, room) : Math.max(9, Math.min(13, room));
  }
  else if (one) how = NC > 1 ? "short" : "full";
  else how = cells <= 2 ? "inline" : NC > 1 || n > 4 ? "off" : "inline";
  return { view: one ? viewSeat() : -1, how: how, fit: tv, lwTv: lwTv };
}
function sheetFont(lay) {
  var NC = nCols(), n = G.n, tv = onTV(), f;
  if (tv) f = n * NC <= 3 ? "var(--fs-lg)" : n * NC <= 6 ? "var(--fs-md)" : n * NC <= 12 ? "var(--fs-sm)" : "var(--fs-micro)";
  else if (ui.one) f = NC > 1 ? "16px" : "19px";   /* a phone: the box names 16 px (14 px in Triple's narrow label column), the points 22 px (18 px) */
  else f = n * NC <= 3 ? "var(--fs-md)" : n * NC <= 5 ? "var(--fs-sm)" : "var(--fs-xs)";
  var st = $("yzCard").style, cw = tv ? (NC > 1 ? "2.95rem" : "0px") : (ui.one ? (NC > 1 ? "0px" : "5.5rem") : (NC > 1 ? "3.4rem" : "0px"));
  var lw = tv ? lay.lwTv + "rem" : ui.one ? (NC > 1 ? "6.4rem" : "") : (lay.how === "inline" ? "16rem" : n * NC <= 3 ? "12rem" : "9.5rem");
  st.setProperty("--ys-f", f); st.setProperty("--ys-cw", cw); if (lw) st.setProperty("--ys-lw", lw); else st.removeProperty("--ys-lw");
  if (!tv && ui.one && NC === 1) st.setProperty("--ys-cmax", "6.5rem"); else st.removeProperty("--ys-cmax");
  if (tv) { st.setProperty("--ys-rowh", "0px"); st.setProperty("--ys-nmin", "1.3334rem"); } else { st.removeProperty("--ys-rowh"); st.removeProperty("--ys-nmin"); }   /* the TV: the players' names and Triple's column numbers never under 16 px */
  if (!tv) ["--ys-floor", "--ys-cw2"].forEach(function (k) { st.removeProperty(k); });
}
/* the TV: the biggest text that fits the card box (sheet.js Sheet.fit tries the list in order). Up to six score columns (six players, or Triple Yahtzee for two) the card is laid out
   as two pages, the upper section on the left and the lower on the right: the rows are twice as tall. First every size with nothing under 16 px (1.3334 rem at 960 x 540),
   then, if none fits, the smaller sizes with the small words at 86 % of the row's size */
function tvList(lay) {
  var NC = nCols(), n = G.n, cells = NC * n, F = [2.1, 2, 1.9, 1.8, 1.7, 1.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1, .9, .8], list = [], k, p, q;
  function fl(f, pass) { return (pass ? Math.min(1.3334, f * .86) : 1.3334).toFixed(4) + "rem"; }
  var two = cells <= 6, many = cells >= 4, CW = many ? ["2.6em", "2.4em", "2.2em", "2em"].concat(cells >= 6 && NC > 1 ? ["1.9em", "1.85em"] : []) : [NC > 1 ? "2.5em" : { 1: "4.2em", 2: "3em", 3: "2.5em" }[n] || "2.5em"];
  for (p = 0; p < 2; p++) for (k = two ? 0 : 3; k < F.length; k++) {
    if (p === 0 && F[k] < 1.3 || p === 1 && F[k] * .86 >= 1.3334) continue;
    if (two) {
      if (n === 1 && NC === 1 && F[k] >= 1.6) list.push({ f: F[k] + "rem", floor: fl(F[k], p), cw2: CW[0], how: "short", two: true });
      for (q = 0; q < CW.length; q++) list.push({ f: F[k] + "rem", floor: fl(F[k], p), cw2: CW[q], how: "off", two: true });
    } else { if (lay.how === "inline") list.push({ f: F[k] + "rem", floor: fl(F[k], p), how: "inline" }); list.push({ f: F[k] + "rem", floor: fl(F[k], p), how: "off" }); }
  }
  return list;
}
function tvFit(lay, m) {
  var el = $("yzCard"), k = G.o.version + ":" + G.n + ":" + el.clientWidth + "x" + el.clientHeight;
  if (k === ui.tvKey || el.clientHeight < 40 || !SH.fit) return;
  ui.tvKey = k; sheetFont(lay);
  ui.tvPick = SH.fit(card, el, tvList(lay), m) || null;
  stats.tvFit = ui.tvPick ? { f: ui.tvPick.f, floor: ui.tvPick.floor, cw2: ui.tvPick.cw2 || "", how: ui.tvPick.how, two: !!ui.tvPick.two } : null;
}
function renderCard() {
  if (!G || !D || !card) return;
  var act = humanToAct(), pot = curPot(), lay = sheetLayout(), tv = onTV();
  document.documentElement.classList.toggle("yz-wide", tv && nCols() * G.n >= 4);   /* four columns and more: the card gets the room of a narrower column of dice and buttons */
  var m = PU.sheetModel(D, { view: lay.view, how: lay.how, fit: lay.fit, G: G, pot: pot, S: ui.S, on: act, newCell: ui.newCell });
  if (tv) { tvFit(lay, m); if (ui.tvPick) { m.how = ui.tvPick.how || m.how; m.two = !!ui.tvPick.two; } }
  else sheetFont(lay);
  card.update(m);
  if (!tv) snapCard();
}
/* a phone (one card at a time): its box stops with a whole row at the top (scroll snapping in the page's style), at the end too: the card gets the few pixels of foot room
   that put a row there. A row cut at the top once the box stood still for a moment (something changed height) is shown whole. */
var snapT = 0, boxScroll = 0;
function snapCard() {
  var box = $("yzCardBox"), el = $("yzCard"); if (!box || !el) return;
  var on = !!ui.one && !onTV(), cur = parseFloat(el.style.paddingBottom) || 0, pad = 0, rows = [], i, t, bt = 0, maxTop;
  if (on) {
    rows = box.querySelectorAll(".ys-head,.ys-sec,.ys-sec .ys-r:not(:first-child)"); bt = box.getBoundingClientRect().top + box.clientTop;
    maxTop = box.scrollHeight - cur - box.clientHeight;
    if (maxTop > 1) for (i = 0; i < rows.length; i++) { if (rows[i].offsetParent === null) continue; t = rows[i].getBoundingClientRect().top - bt + box.scrollTop; if (t >= maxTop - 1) { pad = Math.max(0, Math.ceil(t - maxTop)); break; } }
  }
  if (Math.abs(pad - cur) > 1 || !pad && cur) el.style.paddingBottom = pad ? pad + "px" : "";
  if (!on || box.scrollTop <= 1 || Date.now() - boxScroll < 700) return;
  var above = null, j, tt;
  for (j = 0; j < rows.length; j++) { if (rows[j].offsetParent === null) continue; tt = rows[j].getBoundingClientRect().top - bt; if (tt > -.5) break; above = tt; }
  if (above !== null && above < -1 && j < rows.length && rows[j].getBoundingClientRect().top - bt > 1) box.scrollTop += Math.floor(above);
}
(function () {
  var box = $("yzCardBox"); if (!box) return;
  box.addEventListener("scroll", function () { boxScroll = Date.now(); if (snapT) clearTimeout(snapT); snapT = setTimeout(function () { snapT = 0; if (ui.one && !onTV()) snapCard(); }, 750); }, { passive: true });
})();
function renderJoker() {
  var el = $("yzJoker"), t = humanToAct() && G.rolled > 0 ? PU.jokerNote(G, G.turn) : "";
  if (el.textContent !== t) { el.textContent = t; }
  el.hidden = !t;
}
function renderAll() { if (!G || !D) return; renderTop(); renderMsg(); renderDice(); renderRolls(); renderCtl(); renderJoker(); renderStrip(); renderCard(); logRoom(); }
function ensureTurn() {
  var k = gen + ":" + G.round + ":" + G.turn + ":" + (G.over ? 1 : 0);
  if (k !== ui.turnKey) { ui.turnKey = k; ui.S = PU.fresh(G.nd); ui.hv = ""; ui.held = []; }
  if (G.rolled >= G.o.rolls && ui.S.holds.some(Boolean)) PU.clearHolds(ui.S);   /* holds mean nothing once the last roll is made */
}
function sync() {
  if (!G) return;
  D = PU.publicOf(G); ensureTurn(); syncControls();
}
function syncControls() {
  if (!G || !D) return;
  barTitle(); renderAll();
  if (humanToAct()) tvFocus(false);
}
/* TV: the focus is always on something that does the next thing (the button, else a die, else a box); a lost focus returns there */
function tvFocus(force) {
  if (!onTV() || !G || setupShown() || !humanToAct()) return;
  var B = BG(); if (!B || !B.focus || !B.focus.enabled) return;
  var a = document.activeElement;
  var bad = !a || a === document.body || a.disabled || a.getAttribute("aria-disabled") === "true" || !a.isConnected || a.hidden || !a.getClientRects().length;
  if (!force && !bad) return;
  var go = $("yzGo"), t = null;
  if (go.getAttribute("aria-disabled") !== "true") t = go;
  else t = document.querySelector("#yzDice .yz-die:not(:disabled)") || document.querySelector("#yzCard .ys-bx:not(:disabled)") || $("yzCancel");
  focusTV(t);
}

/* ================= input: dice, boxes, the big button, keys, the mouse ================= */
function bump() { Sound.sfx("bump"); }
function tapDie(i) {
  if (!G || G.over || setupShown() || ui.intro || busy) return;
  if (!humanToAct()) { bump(); hint("Wait for " + nm(G.turn) + "."); return; }
  if (G.rolled === 0) { bump(); hint("Roll the dice first."); return; }
  if (G.rolled >= G.o.rolls) { bump(); hint("No rolls left: pick a box to score."); return; }
  if (PU.toggle(ui.S, G, G.turn, i)) { counters.taps++; ui.held = ui.S.holds.slice(); Sound.sfx("tick"); renderDice(); renderCtl(); renderCard(); }
}
function tapBox(id, s, col) {
  if (!G || G.over || ui.intro || setupShown() || paused()) return;
  col = isTriple() ? (col || 0) : 0;
  if (!humanToAct()) { bump(); hint("Wait for " + nm(G.turn) + "."); return; }
  if (s !== G.turn) { bump(); hint("That is " + nm(s) + "'s scorecard."); return; }
  if (now() - ui.confirmAt < 300) return;   // a double tap right after the score just written
  var pot = curPot(), b = PU.boxState(G, s, id, pot, col);
  if (b.k === "no") { bump(); hint(b.w || "The rules do not allow that box now."); return; }
  if (b.k !== "ok") return;
  counters.taps++;
  if (PU.isPicked(ui.S, id, col) && (ui.ptr === "key" || (ui.ptr === "mouse" && now() - ui.tapAt < 450))) { humanGo(); return; }   // OK on the lit box / a double click scores it
  PU.select(ui.S, G, s, id, pot, col); ui.tapAt = now(); ui.hint = null; Sound.sfx("tick");
  renderCtl(); renderCard(); renderJoker();
}
function humanGo() {
  if (!humanToAct()) return false;
  var s = G.turn, st = PU.goState(ui.S, G, { act: true, name: nm(s) });
  if (!st.on) { bump(); hint(st.mode === "pickonly" ? "Pick a box to score." : "Nothing to do yet."); return false; }
  ui.confirmAt = now(); ui.humanActed = true; ui.hint = null; ui.hv = ""; ui.viewKey = "";
  if (st.mode === "score") { var c = ui.S.pick, cl = ui.S.col; ui.S.pick = null; ui.S.col = null; play(PU.scoreMove(G, s, c, cl)); return true; }
  var m = PU.rollMove(ui.S, G, s); ui.S.pick = null; ui.S.col = null; play(m); return true;
}
function rollKey() {   // Space or R on a desktop: roll (a picked box is let go)
  if (!humanToAct()) return false;
  if (!PU.rollAllowed(ui.S, G, G.turn)) { bump(); hint(G.rolled >= G.o.rolls ? "No rolls left: pick a box to score." : "All five held: pick a box to score."); return true; }
  ui.confirmAt = now(); ui.humanActed = true; ui.hint = null; ui.hv = ""; ui.viewKey = "";
  var m = PU.rollMove(ui.S, G, G.turn); ui.S.pick = null; ui.S.col = null; play(m); return true;
}
function cancelPick() { if (!humanToAct() || !ui.S.pick) return false; ui.S.pick = null; ui.S.col = null; ui.hint = null; Sound.sfx("tick"); renderCtl(); renderCard(); return true; }
$("yzGo").addEventListener("click", function () {
  if ($("yzGo").getAttribute("aria-disabled") === "true") { if (humanToAct()) { bump(); hint(G.rolled > 0 ? "Pick a box to score." : "Nothing to do yet."); } return; }
  humanGo();
});
$("yzCancel").addEventListener("click", function () { if ($("yzCancel").getAttribute("aria-disabled") !== "true") cancelPick(); });
function fpOpen() { var B = BG(); return !!(B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()); }
function modalOpen() {
  var B = BG(); if (fpOpen()) return true;
  if (B && B.win && B.win.isOpen && B.win.isOpen()) return true;
  if (B && B.sheet && B.sheet.top && B.sheet.top()) return true;
  if (window.Sound && Sound.panelOpen && Sound.panelOpen()) return true;
  return false;
}
window.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") ui.ptr = "touch"; else if (e.pointerType === "mouse" || e.pointerType === "pen") ui.ptr = "mouse"; }, true);
window.addEventListener("keydown", function (e) {
  if (!G || setupShown() || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key, a = document.activeElement, tag = a && a.tagName ? a.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "select" || tag === "textarea") return;
  if (k === "Enter" || k === "Select" || e.keyCode === 13 || e.keyCode === 23 || (k === " " && tag === "button")) ui.ptr = "key";
  if (onTV()) return;   // the TV remote: the D-pad focus and OK (a click) do everything
  if (/^[1-5]$/.test(k) && !e.repeat) { if (humanToAct()) { e.preventDefault(); tapDie(+k - 1); } return; }
  if ((k === "r" || k === "R") && !e.repeat) { if (humanToAct()) { e.preventDefault(); rollKey(); } return; }
  if (k === " " && !e.repeat && tag !== "button" && tag !== "a") { if (humanToAct()) { e.preventDefault(); rollKey(); } return; }
  if (k === "Enter" && !e.repeat && (!a || a === document.body || a === document.documentElement) && humanToAct() && ui.S.pick) { e.preventDefault(); humanGo(); }
}, true);
/* hover: a box lights up and its points are told (desktop) */
$("yzCard").addEventListener("mouseover", function (e) {
  if (ui.ptr === "touch") return;
  var b = e.target.closest ? e.target.closest(".ys-bx") : null, id = b && !b.disabled ? PU.pk(b.getAttribute("data-r"), +b.getAttribute("data-col")) : "";
  if (id === ui.hv) return;
  ui.hv = id; $("yzCard").querySelectorAll(".ys-c.is-hv").forEach(function (c) { c.classList.remove("is-hv"); });
  if (b && id) b.parentNode.classList.add("is-hv");
  renderHint();
});
$("yzCard").addEventListener("mouseleave", function () { if (!ui.hv) return; ui.hv = ""; $("yzCard").querySelectorAll(".ys-c.is-hv").forEach(function (c) { c.classList.remove("is-hv"); }); renderHint(); });
document.addEventListener("focusin", hintBar);

/* ================= the turn: pace the computers ================= */
function thinkOf(s) { var k = 1; try { var br = BR(); if (br && br.think) k = br.think(G, s); } catch (e) { } return k || 1; }
function pickCpu(s) {
  var m = null, br = BR();
  try { if (br && br.decide) m = br.decide(G, s); } catch (e) { m = null; }
  if (m && E.isLegalMove(G, s, m)) return m;
  return E.defaultMove(G, s, { plain: true });
}
async function whilePaused(my) { while (paused() && my === gen) await sleep(200); }
function waitTable(ms) {
  return new Promise(function (res) {
    var br = BR(), done = false, fin = function () { if (!done) { done = true; res(); } };
    if (!br || !br.whenReady || br.ready()) return res();
    setTimeout(fin, ms); try { br.whenReady(fin); } catch (e) { fin(); }
  });
}
function drive() {
  clearTimeout(timer);
  if (!G || busy || ui.intro) { if (G) syncControls(); return; }
  if (G.over) { syncControls(); finishGame(); return; }
  var my = gen;
  if (paused()) { timer = setTimeout(function () { if (my === gen) drive(); }, 300); return; }
  var s = G.turn;
  if (isHuman(s)) { syncControls(); return; }   // the person plays (the hint line says so)
  syncControls();
  if (ui.cpuRun) return;
  ui.cpuRun = true; cpuTurn(my, s);
}
async function cpuTurn(my, s) {
  try {
    ui.thinking = s; renderHint();
    var f = speedFactor(), tf = thinkOf(s), quick = ui.humanActed ? 0.8 : 1; ui.humanActed = false;
    var br = BR();
    if (G.players[s].skill === "expert" && (G.o.version === "yahtzee" || G.o.version === E.TRIPLE) && br && br.ready && !br.ready() && br.info && br.info().table !== "error") {
      ui.tableWait = true; renderHint(); await waitTable(9000); ui.tableWait = false; if (my !== gen) return;
    }
    await sleep(Math.round(220 * f)); if (my !== gen) return;
    var t0 = now(), m = pickCpu(s), dt = now() - t0;   // the search runs after the indicator has painted
    stats.lastThink = Math.round(dt); stats.maxThink = Math.max(stats.maxThink || 0, Math.round(dt));
    var beat = m && m.t === "score" ? 760 : G.rolled === 0 ? 380 : 620;
    await sleep(Math.max(0, Math.round(beat * tf * f * quick) - dt)); if (my !== gen) return;
    await whilePaused(my); if (my !== gen) return;
    ui.thinking = -1; ui.cpuRun = false;
    if (!m) { renderHint(); return; }
    play(m);
  } catch (err) { ui.cpuRun = false; ui.thinking = -1; ui.tableWait = false; try { console.error(err); } catch (x) { } }
}

/* ================= playing a move and showing it ================= */
async function hold(my) { while (paused() && my === gen) await sleep(150); }
function boolsOf(list) { var a = [], i; for (i = 0; i < G.nd; i++) a.push(list.indexOf(i) >= 0); return a; }
function tumble(idx, finals, ms) {
  return new Promise(function (res) {
    if (!idx.length) return res();
    if (calm()) { idx.forEach(function (i) { dice.face(i, finals[i]); }); setTimeout(res, Math.round(60 * turbo())); return; }
    ui.anim = true;
    /* the photograph look: the die itself tumbles (photo.js), then shows its value */
    if (window.YahtzeePhoto && YahtzeePhoto.on()) {
      idx.forEach(function (i, k) { dice.els[i].v = -2; YahtzeePhoto.roll(dice.els[i].face, ms + k * 40, k); setTimeout(function () { dice.face(i, finals[i]); }, Math.round((ms + k * 40) * .9)); });
      setTimeout(function () { idx.forEach(function (i) { dice.face(i, finals[i]); }); ui.anim = false; res(); }, ms + idx.length * 40); return;
    }
    var iv = setInterval(function () { idx.forEach(function (i) { dice.face(i, 1 + Math.floor(Math.random() * 6)); }); }, 85), tot = ms + idx.length * 40;
    idx.forEach(function (i, k) {
      var el = dice.els[i].face, dir = (i + k) % 2 ? 1 : -1;
      if (el.animate) { try { el.animate([{ transform: "translateY(0) rotate(0deg)" }, { transform: "translateY(-1.1rem) rotate(" + (dir * 180) + "deg)", offset: .45 }, { transform: "translateY(0) rotate(" + (dir * 360) + "deg)" }], { duration: ms + k * 40, easing: "ease-in-out" }); } catch (e) { } }
    });
    setTimeout(function () { clearInterval(iv); idx.forEach(function (i) { dice.face(i, finals[i]); }); ui.anim = false; res(); }, tot);
  });
}
async function cue(title, sub, kind, ms) {
  var el = $("yzCue"), tok = ++ui.cueTok;
  $("yzCueT").textContent = title; $("yzCueS").textContent = sub || ""; el.className = "yz-cue" + (kind ? " is-" + kind : "");
  if (calm() || !el.animate) { el.style.opacity = "1"; await sleep(Math.min(ms, Math.round(500 * turbo()))); if (tok === ui.cueTok) el.style.opacity = ""; return; }
  try { var a = el.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "scale(1.05)", offset: .18 }, { opacity: 1, transform: "scale(1)", offset: .8 }, { opacity: 0, transform: "scale(1)" }], { duration: ms, easing: "ease-out" }); await a.finished; } catch (e) { await sleep(ms); }
}
function pushLog(x) { if (!x || !x.t) return; ui.log.push({ t: x.t, k: x.k || "" }); if (ui.log.length > 8) ui.log.shift(); }
function say(s, t) { ui.say = { s: s, t: t }; renderMsg(); clearTimeout(ui.sayT); ui.sayT = setTimeout(function () { ui.say = null; renderMsg(); }, Math.max(3200, dl(4200))); }
async function play(m) {
  if (!G || busy || G.over) return false;
  var my = gen;
  busy = true; clearTimeout(timer); ui.thinking = -1; ui.hint = null; ui.hv = ""; ui.say = null; D = PU.publicOf(G); if (m.t === "roll") ui.held = m.keep ? boolsOf(m.keep) : []; renderAll();
  var r = E.apply(G, m);
  if (!r.ok) {
    busy = false;
    if (!isHuman(m.s)) { var d = E.defaultMove(G, m.s, { plain: true }); if (d && JSON.stringify(d) !== JSON.stringify(m)) return play(d); }
    else { bump(); hint(r.msg || "That is not allowed."); }
    drive(); return false;
  }
  counters.plays++;
  var steps = PU.stepsFor(r.ev), line = PU.lineFor(r.ev, nm, G.o.version), sp0 = null;
  try { var br = BR(); sp0 = br && br.react ? br.react(G, r.ev) : null; } catch (x) { sp0 = null; }
  save();
  try { for (var i = 0; i < steps.length; i++) { if (my !== gen) return true; await hold(my); if (my !== gen) return true; counters.steps++; await doStep(my, steps[i], line); } }
  catch (err) { try { console.error(err); } catch (x2) { } }
  if (my !== gen) return true;
  var diff = PU.pubDiff(D, PU.publicOf(G)); if (diff.length) { mismatch++; mmText = diff.join("; "); }
  if (line) { ui.msg = { t: line.t + (line.s ? " " + line.s : ""), k: line.k }; pushLog({ t: line.t + (line.s ? " " + line.s : ""), k: line.k }); }
  busy = false;
  if (sp0 && sp0.text) say(sp0.s, sp0.text);
  sync();
  drive();
  return true;
}
async function doStep(my, st, line) {
  switch (st.k) {
    case "roll": {
      ui.held = boolsOf(st.kept); renderDice(); renderHint();
      if (st.n > 1 && st.kept.length && !isHuman(st.s) && !calm()) await sleep(dl(420));
      if (my !== gen) return;
      Sound.sfx("dice");
      await tumble(st.rolled, st.dice, sp(580, 140));
      if (my !== gen) return;
      PU.applyStep(D, st); renderAll();
      if (line && line.k === "win" && st.five) { ui.msg = { t: line.t, k: "win" }; renderMsg(); Sound.sfx("bell"); await cue(word().toUpperCase() + "!", "Five of a kind", "", sp(1200, 200)); }
      else if (line) { ui.msg = { t: line.t, k: line.k }; renderMsg(); await sleep(dl(120)); }
      return;
    }
    case "score": {
      PU.applyStep(D, st); ui.newCell = { s: st.s, c: st.c, col: st.col || 0 }; ui.held = [];
      if (line) { ui.msg = { t: line.t, k: line.k }; }
      renderAll(); Sound.sfx(st.zero ? "tick" : "coin");
      var ctx = isTriple() && st.col != null ? ", column " + (st.col + 1) : "";
      if (st.joker) await cue("JOKER!", PU.boxName(G.o.version, st.c) + ctx + ": " + st.pts, "", sp(900, 160));
      else if (st.zero) await cue("0 in " + PU.boxName(G.o.version, st.c) + ctx, "Scratched", "bad", sp(700, 140));
      else await sleep(dl(260));
      return;
    }
    case "yb": {
      PU.applyStep(D, st); renderAll(); Sound.sfx("bell");
      await cue(word().toUpperCase() + " BONUS", "+" + st.pts + " points" + (isTriple() && st.col != null ? " · column " + (st.col + 1) : ""), "", sp(1100, 200));
      return;
    }
    case "ub": {
      PU.applyStep(D, st); renderAll(); Sound.sfx("bell");
      await cue("UPPER BONUS", "+" + st.pts + " points · " + E.UPPER_AT + " reached" + (isTriple() && st.col != null ? " · column " + (st.col + 1) : ""), "calm", sp(1100, 200));
      return;
    }
    case "turn": {
      var fresh = st.rolled === 0;
      PU.applyStep(D, st);
      if (fresh) { ui.held = []; if (isHuman(st.s) && (hotSeat() || G.players.some(function (p) { return !p.human; }))) Sound.sfx("turn"); }
      renderAll();
      return;
    }
    case "over": {
      PU.applyStep(D, st); ui.held = []; renderAll();
      var hw = G.winners.some(function (w) { return isHuman(w); });
      Sound.sfx(hw || !anyHuman() ? "win" : "lose");
      await sleep(dl(500));
      return;
    }
    default: return;
  }
}

/* ================= the start: who goes first, then the moves ================= */
document.addEventListener("bgui:firstplayer", function (e) { if (e.detail && e.detail.open === false) ui.fpClosedAt = Date.now(); });
document.addEventListener("click", function (e) {   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if (!ui.fpClosedAt || Date.now() - ui.fpClosedAt > 450) return;
  var t = e.target && e.target.closest ? e.target.closest("#menuBtn, #homeBtn, #yzGo, #yzCancel, .ys-bx, .yz-die, .yz-pill") : null;
  if (t) { e.preventDefault(); e.stopPropagation(); }
}, true);
function diceShow(f) {
  var B = BG();
  var rounds = f.rounds.map(function (r) { var vals = {}; r.who.forEach(function (w) { vals[w] = r.dice[w]; }); return { who: r.who, vals: vals, top: r.top }; });
  return B.firstPlayer({ mode: "dice", dice: G.nd, eyebrow: "Who goes first?", title: f.title,
    players: G.players.map(function (p, s) { return { name: p.name, seat: SEATNO[s], token: initials(p.name) }; }), rounds: rounds, winner: f.winner, result: function () { return f.result; } });
}
async function intro(my) {
  ui.intro = true; await sleep(30);
  if (my !== gen || !G) return;
  layoutPage(); sync(); renderTop();
  var B = BG(), f = E.firstPlayer(G);
  if (f.mode === "dice" && B && B.firstPlayer && luxe()) {
    try { await diceShow(f); } catch (e) { }
    if (my !== gen || !G) return;
  }
  ui.intro = false;
  if (G.n > 1) { ui.msg = { t: nm(f.winner) + (you(f.winner) ? " go first." : " goes first."), k: "" }; pushLog(ui.msg); }
  sync(); clockOn(); drive();
}

/* ================= the end: Victory with places ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    var ordn=function(n){ return n+(n%10===1&&n!==11?"st":n%10===2&&n!==12?"nd":n%10===3&&n!==13?"rd":"th"); };
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":"")+(G.players.some(function(p){ return !p.human&&p.skill==="expert"; })?" \u00b7 Expert computer":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:(r.cols?r.cols.map(function(c){ return c.total; }).join(" + ")+" = "+r.total:r.total+(r.total===1?" point":" points"))+(rows.filter(function(x){ return x.place===r.place; }).length>1?" \u00b7 tied "+ordn(r.place):""), score:r.total}; })});
  }catch(e){}
}
/* one player alone: the best score this player had before in this Version, from the record book (null = none yet); read before this game goes into the book. The words are the engine's: the Party TV says the same */
function bestBefore() {
  var b = null; try { if (G.n === 1 && isHuman(0) && window.Records && Records.summary) Records.summary({ game: GAME, ver: G.o.version }).byPlayer.forEach(function (x) { if (!x.cpu && x.name.toLowerCase() === String(G.players[0].name).trim().toLowerCase() && typeof x.bestScore === "number") b = x.bestScore; }); } catch (e) { }
  return b;
}
function finishGame() {
  if (ui.finished === gen) return; ui.finished = gen; ui.bestWas = bestBefore(); recordGame();
  try { var br = BR(); if (br && br.finish) br.finish(G); } catch (e) { }
  Saves.del(GAME, "auto"); clockOff(); ui.cpuRun = false; ui.thinking = -1;
  syncControls();
  var my = gen;
  setTimeout(function () { if (my !== gen) return; if (setupShown()) { menuResult(); return; } openWin(); }, dl(1200));
}
function openWin() {
  var B = BG(); if (!B || !B.win || !G || !G.over || !luxe()) return;
  ui.winShown = gen; ui.result = false; clockOff();
  var ms = playMs(), min = Math.round(ms / 60000), rows = E.standings(G), ws = G.winners, single = nHumans() === 1, tied = ws.length > 1;
  $("winEyebrow").textContent = "Game over · " + (min < 1 ? "under a minute" : min === 1 ? "1 minute" : min + " minutes");
  $("winTitle").textContent = G.n === 1 ? "Final score " + G.tot[0] : tied ? "A tie at the top" : (isHuman(G.winner) && single) ? "Victory" : nm(G.winner) + vb(G.winner, " win", " wins");
  $("winSub").textContent = "All " + G.R + " boxes are filled" + (G.n === 1 ? ". " + nm(0) + vb(0, " scored ", " scored ") + G.tot[0] + "." + (isHuman(0) && E.soloWords ? " " + E.soloWords(G.tot[0], ui.bestWas == null ? null : ui.bestWas) : "") : ": the highest total wins. " + resultLine());
  $("winList").classList.toggle("is-t3", isTriple());
  $("winList").innerHTML = rows.map(function (r) {
    var shared = rows.filter(function (x) { return x.place === r.place; }).length > 1, mark = r.place + (shared ? "=" : "");
    return '<li class="' + (r.win ? "is-lead" : "") + '" data-s="' + r.s + '"><span class="yz-fr">' + mark + '</span><span class="bg-token" data-seat="' + SEATNO[r.s] + '" aria-hidden="true">' + esc(initials(r.name)) + '</span><span class="yz-fn">' + esc(r.name) + '</span><span class="yz-fc">' + (r.cols ? esc(PU.totalsText(r)).replace(/ = (\d+)$/, ' = <b>$1</b>') : r.total + " pts") + "</span></li>";
  }).join("");
  var yz = 0, ubn = 0, zr = 0; rows.forEach(function (r) { yz += r.yahtzees; if (r.upperBonus) ubn++; zr += r.zeros; });
  $("winStats").innerHTML = '<li class="bg-stat"><b>' + G.R + "</b><span>rounds</span></li>" + '<li class="bg-stat"><b>' + fmtTime(ms) + "</b><span>time</span></li>" +
    '<li class="bg-stat"><b>' + yz + "</b><span>" + (yz === 1 ? word() : word() + "s") + "</span></li>" + '<li class="bg-stat"><b>' + ubn + "</b><span>" + (ubn === 1 ? "upper bonus" : "upper bonuses") + "</span></li>" +
    '<li class="bg-stat"><b>' + zr + "</b><span>" + (zr === 1 ? "zero" : "zeros") + "</span></li>";
  B.win.open($("winBox"), { focus: "#winAgain" });
  if (B.celebrate && (tied || isHuman(G.winner) || !anyHuman())) B.celebrate();
  barTitle();
}
function closeWin() { var B = BG(); if (B && B.win && B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click", function () {   // Play again: the same setup, the House starter rules look at the last game
  closeWin(); Sound.skip();
  var prev = G ? { first: G.first } : null;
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
    if (humanToAct() && ui.S.pick) { cancelPick(); return "undo"; }
    if (humanToAct() && PU.nHeld(ui.S) && G.rolled < G.o.rolls) { PU.clearHolds(ui.S); ui.held = ui.S.holds.slice(); Sound.sfx("tick"); renderDice(); renderCtl(); renderCard(); return "holds"; }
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
  if (window.YahtzeePhoto && YahtzeePhoto.on()) try { YahtzeePhoto.page(); } catch (e) { }   /* the photograph look: the teal mist behind the page */
  if (B && B.stage) B.stage(GAME, {}); else if (window.Skins && Skins.apply) { try { Skins.apply(GAME); } catch (e) { } }
  if (B && B.back) B.back.on(backStep);
  else window.__tvBack = function () {
    if (window.Sound && Sound.panelOpen && Sound.panelOpen()) { Sound.closePanel(); return "panel"; }
    var r = backStep(); if (r) return r;
    location.href = $("homeBtn").getAttribute("href"); return "hub";
  };
  if (!B || !B.effects) return;
  document.documentElement.classList.add("yz-luxe");
  if (B.icon) document.querySelectorAll("[data-icon]").forEach(function (el) { if (!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin", B.icon(el.getAttribute("data-icon"))); });
  var hub = hubHref(); ["homeBtn", "backHub", "winHome"].forEach(function (id) { var a = $(id); if (a) a.setAttribute("href", hub); });
  saveBar.refresh(); drawSeats(); layoutPage();
  if (ui.cont && !G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv", function () { drawSeats(); syncStart(); updateCmp(); if (G && !setupShown()) { sync(); } });
});

ui.ptr = onTV() ? "key" : coarse() ? "touch" : "mouse";
loadCfg(); setSpeedSeg();
Sound.mountButton(); Sound.music("rummy500");
drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(function () { }); }

/* ================= test hooks (tests only) ================= */
function domCard() {
  var out = { rows: {}, sums: {}, heads: [] };
  if (!card) return out;
  Object.keys(card.rows).forEach(function (id) {
    var flat = [];
    card.rows[id].cells.forEach(function (cs) { if (cs) cs.forEach(function (c) { flat.push(c.v ? c.v.textContent : c.amt ? c.amt.textContent : ""); }); });
    (card.rows[id].sum ? out.sums : out.rows)[id] = flat;
  });
  out.heads = card.heads.map(function (h) { return h.nm.textContent; });
  return out;
}
window.__yahtzee = {
  get G() { return G; }, get D() { return D; }, cfg: cfg, ui: ui, play: play, drive: drive, startGame: startGame, intro: intro, counters: counters, domCard: domCard,
  tapDie: tapDie, tapBox: function (id, s, col) { return tapBox(id, s == null && G ? G.turn : s, col || 0); }, go: humanGo, cancel: cancelPick, roll: rollKey, sync: function () { if (!busy && G) sync(); },
  get stats() { return stats; }, mismatches: function () { return mismatch; }, mismatchText: function () { return mmText; }, cards: function () { return { dice: dice, card: card }; },
  state: function () {
    return { busy: busy, intro: ui.intro, gen: gen, cmp: ui.cmp, ptr: ui.ptr, thinking: ui.thinking, cpuRun: ui.cpuRun, over: !!(G && G.over), winShown: ui.winShown, finished: ui.finished, setup: setupShown(),
      pick: ui.S.pick, holds: ui.S.holds.slice(), held: ui.held.slice(), view: D ? viewSeat() : -1, msg: ui.msg.t, hint: $("yzHint").textContent, go: $("yzGoL").textContent, goSub: $("yzGoS").textContent,
      goOn: $("yzGo").getAttribute("aria-disabled") !== "true", cancelOn: $("yzCancel").getAttribute("aria-disabled") !== "true", mode: $("yzGo").getAttribute("data-mode"), turnText: $("yzTurnT").textContent, act: humanToAct(), mismatch: mismatch, anim: ui.anim };
  },
  /* set the position (the engine's own _rig keeps its invariants) and let the turn start from it: see engine.js _rig */
  rig: function (r) {
    if (!G || busy || G.over) return false;
    try { E._rig(G, r); } catch (e) { ui.rigError = String(e); return false; }
    gen++; clearTimeout(timer); resetTransient(); ui.intro = false; ui.turnKey = "";
    D = PU.publicOf(G); sync(); save(); drive(); return true;
  },
  skipShow: function () { var B = BG(); if (B && B.firstPlayer && B.firstPlayer.isOpen && B.firstPlayer.isOpen()) { B.firstPlayer.skip(); B.firstPlayer.skip(); } }
};
})();
