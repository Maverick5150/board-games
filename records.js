/* records.js - the Board Games record book (the CEO, 2026-12-19: "every game should have a date on it, wins, losses, whoever played that day").
   One shared module, plain ES5, no libraries; works as a <script> on any page and in a jsdom test. Everything is kept in THIS device's localStorage
   (key "bg_records_v1", JSON {v:1, items:[...]}, newest last, at most 3000 items: the oldest are dropped). Every storage access is wrapped:
   no function here ever throws, and a full or blocked storage never breaks a game.

   ------------------------------------------------------------------------------------------------------------------------------
   HOW A GAME RECORDS ITSELF (the contract; ONE call when a game is finished, in a try/catch, with <script src="../records.js"></script>)

     Records.add({
       game:  "golf",              // game id: trouble sorry monopoly rummy500 risk uno scatter war snakes candy egyptian connect4 mancala
                                   //   crazy8s checkers yahtzee golf trash battleship guesswho bingo mxwar (any other id string is accepted too)
       ver:   "six",               // optional: the Version / edition id
       vname: "6-card Golf",       // optional: the Version's display name
       mode:  "solo",              // "solo" (one device, against computers) | "party" (Fire TV + phones) | "hot" (hot-seat on one device)
       gid:   "golf-1766170000000",// optional but RECOMMENDED: identifies THIS game (e.g. game id + the start time). A second add with the
                                   //   same gid records nothing and returns false, so a Victory screen that re-renders never records twice
       t:     Date.now(),          // optional: when it finished (default now)
       mins:  14,                  // optional: how long it took, in minutes
       draw:  false,               // optional: true = nobody won (every player is then place 1)
       players: [                  // 1..16 players; at least one must be a human with a name (all-computer games are NOT recorded)
         { name:"Alex",  cpu:false, skill:null,   place:1, score:42, text:"42 pts" },
         { name:"Maria", cpu:true,  skill:"hard", place:2, score:57, text:"57 pts" } ]
         // place: 1 = the winner. Several players may share place 1 (a draw, or a team win: everyone on the winning team is place 1);
         //   place > 1 is a loss. score: optional number. text: optional display string ("42 pts", "3 of 4 home"). skill: "easy"|"normal"|"hard".
     })  ->  true if recorded, false if ignored (bad entry, duplicate gid, no human with a name, storage refused it)

   COPY-PASTE for a solo page's game-over function (adapt the fields; keep the try/catch, a record must never break the Victory screen):

     try { if (window.Records) Records.add({ game:"golf", ver:ver, vname:verName, mode:"solo", gid:"golf-"+startedAt, mins:Math.round((Date.now()-startedAt)/60000),
       players: players.map(function (p, i) { return { name:p.name, cpu:!!p.cpu, skill:p.cpu ? skillName : null, place:placeOf[i], score:p.total, text:p.total+" pts" }; }) }); } catch (e) {}

   What counts: WIN = place 1 in a game of 2+ players that was not shared by everybody; DRAW = every player is place 1 (or draw:true);
   LOSS = place > 1. A game with ONE player (solitaire Yahtzee) counts as played, with no win or loss. Names compare case-insensitively;
   "You" is just a name. Computers are listed under their own names, apart from humans.

   THE REST OF THE API (all safe: bad input returns false / null / [] / 0, nothing throws)
     Records.list(filter)      -> items, newest first. filter = {game, ver, mode, name, since, until, day:"YYYY-MM-DD"} (all optional; name = any
                                  player of that name; since/until are ms, inclusive; day is the player's LOCAL date). An item is
                                  {id, game, ver?, vname?, mode, gid?, t, mins?, draw?, players:[{name, cpu, skill?, place, score?, text?}]}
     Records.summary(filter)   -> {games:n, byPlayer:[{name, cpu, played, wins, losses, draws, bestScore}], byGame:[{game, played, lastT}],
                                  days:[{day:"2026-12-19", games:n, who:[human names], cpus:n}]}   humans first (most wins first), then computers;
                                  bestScore = the HIGHEST score recorded (null when none); days newest first
     Records.count(filter)     -> number of items
     Records.remove(id)        -> true if that item was deleted
     Records.clear(opts)       -> number deleted; opts {game:"golf"} clears only that game, none clears the whole book (the viewer asks twice first)
     Records.exportText(filter)-> the whole book (or the filtered part) as plain readable text, for sharing
     Records.open(opts)        -> opens the viewer screen (touch + TV remote); opts {game:"golf", onClose:fn}; returns the viewer element or null.
                                  Needs nothing but this file (uses BGUI.sheet + ui/theme.css when the page has them). Records.close() closes it.
     Records.names             -> {id: "Display name"} (the hub's names); add a line for a new game; Records.gameName(id) never returns ""
     Records.key / Records.version -> "bg_records_v1" / 1
   ------------------------------------------------------------------------------------------------------------------------------ */
(function (g) {
"use strict";
var KEY = "bg_records_v1", MAXN = 3000, CHUNK = 40;
var NAMES = { trouble: "Trouble", sorry: "Sorry!", monopoly: "Monopoly", rummy500: "500 Rummy", risk: "Risk", uno: "Uno", scatter: "Scattergories", war: "War", snakes: "Snakes and Ladders", candy: "Candy Land", egyptian: "Egyptian War", connect4: "Connect 4", mancala: "Mancala", crazy8s: "Crazy 8s", checkers: "Checkers", yahtzee: "Yahtzee", golf: "Golf", battleship: "Battleship", trash: "Trash", guesswho: "Guess Who", bingo: "Bingo", mxwar: "Motocross War" };
var ORDER = Object.keys(NAMES);
var MODES = { solo: "Solo", party: "Party", hot: "Hot-seat" };
function gameName(id) { id = String(id || ""); if (NAMES[id]) return NAMES[id]; return id ? id.charAt(0).toUpperCase() + id.slice(1) : "Game"; }

/* ---------- storage: one parsed copy, re-read only when the stored text changed (another tab / page wrote) ---------- */
var cacheRaw, cacheItems = [];
function store() { try { return g.localStorage || null; } catch (e) { return null; } }
function sane(it) {
  if (!it || typeof it !== "object" || typeof it.id !== "string" || !it.id || typeof it.game !== "string" || !it.game || !(it.t > 0) || !Array.isArray(it.players) || !it.players.length) return false;
  for (var i = 0; i < it.players.length; i++) { var p = it.players[i]; if (!p || typeof p.name !== "string" || !p.name || !(p.place >= 1)) return false; }
  return true;
}
function load() {
  var s = store(), raw = null;
  try { raw = s ? s.getItem(KEY) : null; } catch (e) { raw = null; }
  if (raw === undefined) raw = null;
  if (raw === cacheRaw) return cacheItems;
  var items = [];
  try { var o = raw ? JSON.parse(raw) : null; if (o && o.v === 1 && Array.isArray(o.items)) items = o.items.filter(sane); } catch (e) { items = []; }   // old or corrupt text: ignored (the next add replaces it)
  cacheRaw = raw; cacheItems = items;
  return items;
}
function save(items) {
  var s = store(); if (!s) return false;
  for (var tries = 0; tries < 4; tries++) {
    try { var txt = JSON.stringify({ v: 1, items: items }); s.setItem(KEY, txt); cacheRaw = txt; cacheItems = items; return true; }
    catch (e) { if (items.length < 2) return false; items = items.slice(Math.max(1, Math.ceil(items.length * 0.1))); }   // quota: drop the oldest tenth and try again
  }
  return false;
}

/* ---------- dates: all LOCAL time, and no Intl (old TV WebViews) ---------- */
var DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function p2(n) { return n < 10 ? "0" + n : "" + n; }
function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
function dayLabel(t) { var d = new Date(t); return DOW[d.getDay()] + ", " + MON[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); }
function timeLabel(t) { var d = new Date(t), h = d.getHours(); return (h % 12 || 12) + ":" + p2(d.getMinutes()) + " " + (h < 12 ? "AM" : "PM"); }
function relDay(key) { var now = Date.now(); if (key === dayKey(now)) return "Today"; var y = new Date(now); y.setDate(y.getDate() - 1); return key === dayKey(y.getTime()) ? "Yesterday" : ""; }
function lenLabel(m) { if (m == null) return ""; if (m < 1) return "under 1 min"; if (m < 60) return m + " min"; var h = Math.floor(m / 60), r = m % 60; return h + " h" + (r ? " " + r + " min" : ""); }
function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }

/* ---------- the entry ---------- */
function str(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").replace(/^ /, "").slice(0, n).replace(/ $/, ""); }
function makeId(items) {
  var id, n = 0, taken = {}; items.forEach(function (x) { taken[x.id] = 1; });
  do { id = Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); } while (taken[id] && ++n < 20);
  return id;
}
function clean(e) {
  if (!e || typeof e !== "object") return null;
  var game = str(e.game, 24).toLowerCase().replace(/[^a-z0-9_\-]/g, ""); if (!game) return null;
  var src = e.players; if (!Array.isArray(src) || src.length < 1 || src.length > 16) return null;
  var pl = [], named = false, i, p, name, cpu, place, sc, o;
  for (i = 0; i < src.length; i++) {
    p = src[i]; if (!p || typeof p !== "object") return null;
    cpu = !!p.cpu; name = str(p.name, 24);
    place = Math.floor(+p.place); if (!(place >= 1) || place > 99) return null;
    if (!name) name = cpu ? "Computer" : "Player " + (i + 1); else if (!cpu) named = true;
    o = { name: name, cpu: cpu, place: place };
    if (cpu && p.skill) { var sk = str(p.skill, 12); if (sk) o.skill = sk; }
    sc = (p.score === null || p.score === undefined || p.score === "" || typeof p.score === "boolean") ? NaN : +p.score;
    if (isFinite(sc) && Math.abs(sc) < 1e12) o.score = sc;
    var tx = str(p.text, 40); if (tx) o.text = tx;
    pl.push(o);
  }
  if (!named) return null;   // nobody human with a name: a computers-only game is not recorded
  var now = Date.now(), t = +e.t; if (!(t > 9e11) || t > now + 86400000) t = now;
  var it = { id: "", game: game, mode: e.mode === "party" || e.mode === "hot" ? e.mode : "solo", t: Math.round(t), players: pl };
  var ver = str(e.ver, 32), vname = str(e.vname, 48), gid = str(e.gid, 96);
  if (ver) it.ver = ver; if (vname) it.vname = vname; if (gid) it.gid = gid;
  if (e.mins !== null && e.mins !== undefined && e.mins !== "" && typeof e.mins !== "boolean") { var m = +e.mins; if (isFinite(m) && m >= 0) it.mins = Math.min(9999, Math.round(m)); }
  var all1 = pl.length > 1 && pl.every(function (x) { return x.place === 1; });
  if (pl.length > 1 && (e.draw === true || all1)) { it.draw = true; pl.forEach(function (x) { x.place = 1; }); }
  return it;
}
function add(e) {
  try {
    var it = clean(e); if (!it) return false;
    var items = load();
    if (it.gid) for (var i = items.length - 1; i >= 0; i--) if (items[i].gid === it.gid) return false;
    it.id = makeId(items);
    items = items.concat([it]);
    if (items.length > MAXN) items = items.slice(items.length - MAXN);
    return save(items);
  } catch (x) { return false; }
}

/* ---------- reading ---------- */
function hasName(it, low) { for (var i = 0; i < it.players.length; i++) if (it.players[i].name.toLowerCase() === low) return true; return false; }
function select(f) {   // the items that match, newest first (the stored objects themselves: read only)
  var items = load(), out = [], i, it;
  f = f && typeof f === "object" ? f : {};
  var gm = f.game ? String(f.game).toLowerCase() : "", nm = f.name ? String(f.name).trim().toLowerCase() : "";
  var since = f.since != null && isFinite(+f.since) ? +f.since : null, until = f.until != null && isFinite(+f.until) ? +f.until : null;
  for (i = 0; i < items.length; i++) {
    it = items[i];
    if (gm && it.game !== gm) continue;
    if (f.ver && it.ver !== f.ver) continue;
    if (f.mode && it.mode !== f.mode) continue;
    if (since !== null && it.t < since) continue;
    if (until !== null && it.t > until) continue;
    if (f.day && dayKey(it.t) !== f.day) continue;
    if (nm && !hasName(it, nm)) continue;
    out.push({ it: it, i: i });
  }
  out.sort(function (a, b) { return (b.it.t - a.it.t) || (b.i - a.i); });
  return out.map(function (x) { return x.it; });
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function list(f) { try { return select(f).map(clone); } catch (e) { return []; } }
function count(f) { try { return select(f).length; } catch (e) { return 0; } }
function outcome(it, p) { if (it.players.length < 2) return "played"; if (it.draw) return "draw"; return p.place === 1 ? "win" : "loss"; }
var RANK = { win: 3, draw: 2, loss: 1, played: 0 };
function summarize(its) {
  var P = {}, Gm = {}, D = {};
  its.forEach(function (it) {   // newest first: the first spelling of a name seen is its newest
    var G = Gm[it.game] || (Gm[it.game] = { game: it.game, played: 0, lastT: 0 }); G.played++; if (it.t > G.lastT) G.lastT = it.t;
    var dk = dayKey(it.t), Dd = D[dk] || (D[dk] = { day: dk, games: 0, who: [], cpus: 0, w: {}, c: {} }); Dd.games++;
    var seen = {};   // the same name twice in one game counts once, at its better result
    it.players.forEach(function (p) {
      var low = p.name.toLowerCase(), key = (p.cpu ? "c:" : "h:") + low, o = outcome(it, p);
      if (p.cpu) { if (!Dd.c[low]) { Dd.c[low] = 1; Dd.cpus++; } } else if (!Dd.w[low]) { Dd.w[low] = 1; Dd.who.push(p.name); }
      var s = seen[key];
      if (s) { if (RANK[o] > RANK[s.o]) s.o = o; if (typeof p.score === "number" && (s.sc === null || p.score > s.sc)) s.sc = p.score; return; }
      seen[key] = { p: p, o: o, sc: typeof p.score === "number" ? p.score : null };
    });
    Object.keys(seen).forEach(function (key) {
      var s = seen[key], r = P[key] || (P[key] = { name: s.p.name, cpu: !!s.p.cpu, played: 0, wins: 0, losses: 0, draws: 0, bestScore: null });
      r.played++; if (s.o === "win") r.wins++; else if (s.o === "loss") r.losses++; else if (s.o === "draw") r.draws++;
      if (s.sc !== null && (r.bestScore === null || s.sc > r.bestScore)) r.bestScore = s.sc;
    });
  });
  var byPlayer = Object.keys(P).map(function (k) { return P[k]; });
  byPlayer.sort(function (a, b) { return (a.cpu - b.cpu) || (b.wins - a.wins) || (b.played - a.played) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1); });
  var byGame = Object.keys(Gm).map(function (k) { return Gm[k]; }).sort(function (a, b) { return (b.played - a.played) || (a.game < b.game ? -1 : 1); });
  var days = Object.keys(D).sort().reverse().map(function (k) { var x = D[k]; return { day: x.day, games: x.games, who: x.who, cpus: x.cpus }; });
  return { games: its.length, byPlayer: byPlayer, byGame: byGame, days: days };
}
function summary(f) { try { return summarize(select(f)); } catch (e) { return { games: 0, byPlayer: [], byGame: [], days: [] }; } }

/* ---------- writing ---------- */
function remove(id) {
  try { var items = load(), keep = items.filter(function (x) { return x.id !== id; }); if (keep.length === items.length) return false; return save(keep); } catch (e) { return false; }
}
function clear(o) {
  try {
    var items = load(), gm = o && o.game ? String(o.game).toLowerCase() : "";
    var keep = gm ? items.filter(function (x) { return x.game !== gm; }) : [], n = items.length - keep.length;
    if (!n) return 0;
    if (save(keep)) return n;
    return 0;
  } catch (e) { return 0; }
}

/* ---------- plain text ---------- */
function whoLine(day, cpuWord) {
  var w = day.who.slice(0, 6), more = day.who.length - w.length, s = w.join(", ");
  if (more > 0) s += (s ? " " : "") + "+ " + more + " more";
  if (day.cpus) s += (s ? " + " : "") + plural(day.cpus, "computer");
  return s;
}
function placeText(it, p) {
  var s = p.name + (p.cpu ? " (computer" + (p.skill ? ", " + p.skill : "") + ")" : "");
  var v = p.text || (typeof p.score === "number" ? String(p.score) : "");
  return s + (v ? " " + v : "");
}
function exportText(f) {
  try {
    var its = select(f), sm = summarize(its), L = [];
    L.push("BOARD GAMES RECORD BOOK");
    L.push((f && f.game ? gameName(f.game) + " - " : "") + plural(its.length, "game") + " recorded. Written " + dayLabel(Date.now()) + ", " + timeLabel(Date.now()) + ".");
    if (!its.length) { L.push("", "No games recorded yet."); return L.join("\n"); }
    L.push("", "WINS AND LOSSES");
    var humans = sm.byPlayer.filter(function (x) { return !x.cpu; }), cpus = sm.byPlayer.filter(function (x) { return x.cpu; });
    var row = function (x, nm) { return "  " + nm + ": played " + x.played + ", won " + x.wins + ", lost " + x.losses + (x.draws ? ", drawn " + x.draws : ""); };
    humans.forEach(function (x) { L.push(row(x, x.name)); });
    if (cpus.length) { var c = { played: 0, wins: 0, losses: 0, draws: 0 }; cpus.forEach(function (x) { c.played += x.played; c.wins += x.wins; c.losses += x.losses; c.draws += x.draws; }); L.push(row(c, "Computers (all)")); }
    var dayInfo = {}; sm.days.forEach(function (d) { dayInfo[d.day] = d; });
    var last = "";
    its.forEach(function (it) {
      var dk = dayKey(it.t);
      if (dk !== last) { last = dk; var d = dayInfo[dk], rel = relDay(dk); L.push("", dayLabel(it.t) + (rel ? " (" + rel + ")" : "") + " - " + plural(d.games, "game") + " - played: " + whoLine(d)); }
      var ps = it.players.slice().sort(function (a, b) { return a.place - b.place; });
      L.push("  " + timeLabel(it.t) + "  " + gameName(it.game) + (it.vname || it.ver ? " (" + (it.vname || it.ver) + ")" : "") + ", " + (MODES[it.mode] || "Solo") + (it.mins != null ? ", " + lenLabel(it.mins) : "") + (it.draw ? ", DRAW" : ""));
      L.push("      " + ps.map(function (p) { return (it.draw || it.players.length < 2 ? "" : (p.place === 1 ? "WON " : p.place + ". ")) + placeText(it, p); }).join("; "));
    });
    return L.join("\n");
  } catch (e) { return ""; }
}

/* =====================================================================================================================
   THE VIEWER
   ===================================================================================================================== */
var V = null;   // the open viewer
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]; }); }
var CROWN = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 17.5L3 8l5 4 4-6.5 4 6.5 5-4-1 9.5z"/><path d="M4.5 20.5h15" fill="none" stroke-linecap="round"/></svg>';
var BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11"/><path d="M9.5 8.5h6"/></svg>';
var CSS = [
".rcv{position:fixed;left:0;right:0;bottom:0;z-index:61;margin:0 auto;box-sizing:border-box;color:var(--text-1,#f6f1e7);font:var(--fw-body,500) var(--fs-md,.9375rem)/1.4 var(--font-ui,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif);background:radial-gradient(120% 70% at 50% 0%,rgba(231,202,144,.1),rgba(231,202,144,0) 55%),linear-gradient(180deg,#1a1f3b,#11142a 60%);border-radius:var(--r-xl,1.75rem) var(--r-xl,1.75rem) 0 0;box-shadow:inset 0 1px 0 rgba(231,202,144,.45),0 -12px 40px rgba(0,0,0,.6);transform:translateY(105%);visibility:hidden;transition:transform .3s ease,visibility 0s linear .3s}",
".rcv.is-open{transform:none;visibility:visible;transition:transform .3s ease,visibility 0s}",
"@media (prefers-reduced-motion:reduce){.rcv,.rcv.is-open{transition:none}}html[data-motion=reduce] .rcv,html[data-motion=reduce] .rcv.is-open{transition:none}",
"section.rcv{width:min(100%,64rem);height:94vh;height:94dvh;max-height:94dvh;padding:0;overflow:hidden;display:flex;flex-direction:column}",
"section.rcv--small{height:auto;max-height:88dvh;width:min(100%,36rem);padding:.5rem var(--gutter,1rem) calc(env(safe-area-inset-bottom,0px) + 1.25rem);overflow:auto;display:block}",
".rcv__scrim{position:fixed;inset:0;z-index:60;background:var(--scrim,rgba(3,4,10,.74))}",
".rcv__head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;flex:none;padding:.9rem var(--gutter,1rem) .15rem}",
".rcv__ttl{min-width:0}",
".rcv__h{margin:0;font:400 var(--fs-2xl,1.625rem)/1.1 var(--font-display,Georgia,serif);letter-spacing:-.01em}",
".rcv__sub{margin:.25rem 0 0;font:var(--fw-body,500) var(--fs-sm,.875rem)/1.35 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc)}",
".rcv__chips{display:flex;gap:.5rem;flex:none;overflow-x:auto;overflow-y:hidden;padding:.6rem var(--gutter,1rem) .75rem;scrollbar-width:none}.rcv__chips::-webkit-scrollbar{display:none}",
".rcv__chip{flex:none;display:inline-flex;align-items:center;gap:.4rem;min-height:var(--tap,2.75rem);margin:0;padding:0 .95rem;border:0;border-radius:999px;font:var(--fw-ui,600) var(--fs-sm,.875rem)/1 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc);background:var(--ink-3,#151930);box-shadow:inset 0 0 0 1px var(--line-2,rgba(232,226,255,.16));cursor:pointer;white-space:nowrap;touch-action:manipulation;-webkit-tap-highlight-color:transparent}",
".rcv__chip i{font-style:normal;opacity:.75;font-variant-numeric:tabular-nums}",
".rcv__chip[aria-pressed=true]{color:var(--text-on-gold,#1c1407);background:var(--gold-fill,#e7ca90);box-shadow:inset 0 1px 0 rgba(255,255,255,.65)}",
".rcv__chip:focus,.rcv__body:focus{outline:none}",
".rcv__chip.is-focus,.rcv__chip:focus-visible{box-shadow:var(--focus-ring,0 0 0 3px #fff)!important;position:relative;z-index:2}",
".rcv__body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:.25rem var(--gutter,1rem) 1rem;-webkit-overflow-scrolling:touch}",
".rcv__body.is-focus,.rcv__body:focus-visible{box-shadow:inset 0 0 0 .1875rem var(--gold-200,#e7ca90)}",
".rcv__strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem;margin:.25rem 0 .6rem}",
".rcv__stat{min-width:0;padding:.5rem .65rem;border-radius:var(--r-md,.875rem);background:var(--ink-3,#151930);box-shadow:inset 0 0 0 1px var(--line-1,rgba(232,226,255,.08))}",
".rcv__stat b{display:block;font:400 var(--fs-xl,1.25rem)/1.15 var(--font-display,Georgia,serif);color:var(--gold-100,#f4e3b8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
".rcv__stat span{display:block;font:var(--fw-ui,600) var(--fs-micro,.75rem)/1.25 var(--font-ui,system-ui,sans-serif);color:var(--text-3,#aaa4bf)}",
".rcv__tbl{width:100%;border-collapse:separate;border-spacing:0 .2rem;table-layout:fixed;font-variant-numeric:tabular-nums;margin:0 0 .5rem}",
".rcv__tbl th,.rcv__tbl td{padding:.35rem .25rem;text-align:center;font:var(--fw-ui,600) var(--fs-sm,.875rem)/1.2 var(--font-ui,system-ui,sans-serif);color:var(--text-1,#f6f1e7);background:var(--ink-3,#151930)}",
".rcv__tbl thead th{background:none;font:var(--fw-caps,800) var(--fs-micro,.75rem)/1.2 var(--font-ui,system-ui,sans-serif);letter-spacing:.03em;text-transform:uppercase;color:var(--text-3,#aaa4bf)}",
".rcv__tbl tbody th{text-align:left;padding-left:.6rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
".rcv__tbl tbody th+td{}.rcv__tbl tbody tr>:first-child{border-radius:var(--r-sm,.625rem) 0 0 var(--r-sm,.625rem)}.rcv__tbl tbody tr>:last-child{border-radius:0 var(--r-sm,.625rem) var(--r-sm,.625rem) 0}",
".rcv__tbl col.c0{width:35%}",
".rcv__w{color:var(--ok-text,#4fd69c)!important;font-weight:800;font-size:1.12em}.rcv__lo{color:var(--danger-text,#ff8a98)!important;font-weight:800;font-size:1.12em}",
".rcv__tbl tr.is-cpu th,.rcv__tbl tr.is-cpu td{color:var(--text-3,#aaa4bf);opacity:.85}",
".rcv__btn{display:flex;margin:0 0 .75rem}",
".rcv__day{margin:0 0 .9rem}",
".rcv__dayh{display:grid;gap:.1rem;margin:.15rem 0 .45rem;padding:0 .1rem}",
".rcv__dayh b{font:400 var(--fs-lg,1.0625rem)/1.2 var(--font-display,Georgia,serif);color:var(--gold-100,#f4e3b8)}",
".rcv__dayh span{font:var(--fw-ui,600) var(--fs-xs,.8125rem)/1.3 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc)}",
".rcv__rows{list-style:none;margin:0;padding:0;display:grid;gap:.4rem}",
".rcv__row{display:grid;grid-template-columns:4.4rem minmax(0,1fr);gap:.1rem .6rem;padding:.55rem .7rem;border-radius:var(--r-md,.875rem);background:var(--ink-3,#151930);box-shadow:inset 0 0 0 1px var(--line-1,rgba(232,226,255,.08))}",
".rcv__t{padding-top:.1rem;font:var(--fw-ui,600) var(--fs-xs,.8125rem)/1.3 var(--font-ui,system-ui,sans-serif);color:var(--text-3,#aaa4bf);font-variant-numeric:tabular-nums;white-space:nowrap}",
".rcv__l1{display:flex;flex-wrap:wrap;align-items:baseline;gap:.1rem .5rem;min-width:0}",
".rcv__g{font:var(--fw-ui-strong,700) var(--fs-md,.9375rem)/1.25 var(--font-ui,system-ui,sans-serif);color:var(--text-1,#f6f1e7)}",
".rcv__v,.rcv__len{font:var(--fw-body,500) var(--fs-xs,.8125rem)/1.25 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc)}",
".rcv__tag{padding:.05rem .5rem;border-radius:999px;font:var(--fw-caps,800) var(--fs-micro,.75rem)/1.4 var(--font-ui,system-ui,sans-serif);letter-spacing:.04em;text-transform:uppercase;color:var(--tag-house-ink,#dccdff);background:var(--tag-house-bg,#221b3d)}",
".rcv__tag--draw{color:var(--warn-ink,#1c1405);background:var(--warn,#f5c451)}",
".rcv__pl{display:flex;flex-wrap:wrap;gap:.1rem .8rem;margin-top:.2rem}",
".rcv__p{display:inline-flex;align-items:center;gap:.3rem;font:var(--fw-ui,600) var(--fs-sm,.875rem)/1.3 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc)}",
".rcv__p.is-win{color:var(--gold-100,#f4e3b8);font-weight:800}.rcv__p.is-cpu{color:var(--text-3,#aaa4bf)}",
".rcv__p svg{width:1.1em;height:1.1em;flex:none;color:var(--gold-200,#e7ca90)}",
".rcv__n{font:var(--fw-caps,800) var(--fs-micro,.75rem)/1 var(--font-ui,system-ui,sans-serif);color:var(--text-3,#aaa4bf)}",
".rcv__sc{color:var(--text-3,#aaa4bf);font-weight:600}",
".rcv__empty{display:grid;justify-items:center;gap:.6rem;padding:2rem 1rem;text-align:center;color:var(--text-2,#cdc6dc)}.rcv__empty svg{width:3.2rem;height:3.2rem;color:var(--gold-300,#d5af6d)}.rcv__empty p{margin:0;font:var(--fw-ui,600) var(--fs-md,.9375rem)/1.4 var(--font-ui,system-ui,sans-serif);max-width:26rem}",
".rcv__foot{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;padding:.6rem var(--gutter,1rem) calc(env(safe-area-inset-bottom,0px) + .75rem);border-top:1px solid var(--line-1,rgba(232,226,255,.08))}",
".rcv__foot .bg-btn,.rcv__acts .bg-btn,.rcv__head .bg-btn{white-space:nowrap}",
".rcv__danger{color:var(--danger-text,#ff8a98)!important}",
".rcv__msg{flex:1 1 100%;margin:0;font:var(--fw-ui,600) var(--fs-sm,.875rem)/1.3 var(--font-ui,system-ui,sans-serif);color:var(--ok-text,#4fd69c)}.rcv__msg:empty{display:none}",
".rcv__acts{display:flex;flex-wrap:wrap;gap:.75rem;padding:var(--focus-room,.75rem);margin:.5rem calc(-1 * var(--focus-room,.75rem)) 0}",
".rcv__ct{margin:.25rem 0 0;font:400 var(--fs-xl,1.25rem)/1.15 var(--font-display,Georgia,serif)}",
".rcv__cp{margin:.4rem 0 0;font:var(--fw-body,500) var(--fs-md,.9375rem)/1.45 var(--font-ui,system-ui,sans-serif);color:var(--text-2,#cdc6dc)}",
".rcv__ta{display:block;width:100%;box-sizing:border-box;height:14rem;margin:.6rem 0 0;padding:.6rem;border:0;border-radius:var(--r-md,.875rem);resize:none;font:500 var(--fs-xs,.8125rem)/1.4 ui-monospace,Menlo,Consolas,monospace;color:var(--text-1,#f6f1e7);background:var(--ink-2,#0e1121);box-shadow:inset 0 0 0 1px var(--line-2,rgba(232,226,255,.16))}",
".rcv__sm{display:none}@media (max-width:30em){.rcv__lg{display:none}.rcv__sm{display:inline}.rcv__foot .bg-btn{flex:1 1 auto;padding:0 .6rem}.rcv__row{grid-template-columns:3.6rem minmax(0,1fr)}.rcv__tbl th,.rcv__tbl td{padding-left:.1rem;padding-right:.1rem}.rcv__tbl col.c0{width:28%}.rcv__tbl thead th{letter-spacing:0}}",
"html[data-tv] .rcv__foot,html[data-tv] .rcv__head{gap:1.5rem}html[data-tv] .rcv__chips{gap:1.25rem}html[data-tv] .rcv__row{grid-template-columns:5.5rem minmax(0,1fr)}"
].join("\n");
function injectCSS() {
  var d = g.document; if (!d || d.getElementById("rcvcss")) return;
  var s = d.createElement("style"); s.id = "rcvcss"; s.textContent = CSS; (d.head || d.documentElement).appendChild(s);
}

/* a sheet layer: BGUI.sheet when the page has it (focus trap, the remote's Back, the TV focus ring), else a small one of our own */
var FB = [], fbOn = false;
function fbKey(e) {
  if (!FB.length || e.defaultPrevented) return;
  var top = FB[FB.length - 1], k = e.key, el = top.el, t = e.target;
  var field = t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset)$/i.test(t.type || "text")));
  if (k === "Escape" || k === "Esc" || k === "GoBack" || k === "BrowserBack" || e.keyCode === 27 || ((k === "Backspace" || e.keyCode === 8) && !field)) { e.preventDefault(); e.stopPropagation(); layerClose(el, "back"); return; }
  if (k === "Tab" && el.contains(t)) {
    var tb = [].slice.call(el.querySelectorAll("button,[tabindex],textarea,a[href]")).filter(function (x) { return !x.disabled && x.getAttribute("tabindex") !== "-1" && (!x.getClientRects || x.getClientRects().length); });
    if (!tb.length) return;
    var i = tb.indexOf(t), n = tb.length, j = e.shiftKey ? (i <= 0 ? n - 1 : i - 1) : (i < 0 || i >= n - 1 ? 0 : i + 1);
    e.preventDefault(); tb[j].focus();
  }
}
function bgui() { var B = g.BGUI; return B && B.sheet && typeof B.sheet.open === "function" ? B : null; }
function focusEl(el) {
  if (!el) return; var B = g.BGUI;
  try { if (B && B.focus && B.focus.enabled && B.focus.set) { B.focus.set(el); return; } } catch (e) { }
  try { el.focus({ preventScroll: true }); } catch (e2) { try { el.focus(); } catch (e3) { } }
}
function layerOpen(el, o) {
  var B = bgui(), d = g.document;
  if (B) { el._bg = true; B.sheet.open(el, { focus: o.focus, onClose: o.onClose }); return; }
  el._bg = false; el.classList.add("is-open"); el.setAttribute("tabindex", "-1");
  var sc = d.createElement("div"); sc.className = "rcv__scrim"; sc.addEventListener("click", function () { layerClose(el, "scrim"); }); d.body.insertBefore(sc, el);
  FB.push({ el: el, scrim: sc, onClose: o.onClose, opener: d.activeElement });
  if (!fbOn) { fbOn = true; d.addEventListener("keydown", fbKey, true); }
  el.style.zIndex = String(61 + 2 * FB.length); sc.style.zIndex = String(60 + 2 * FB.length);
  var first = (o.focus && el.querySelector(o.focus)) || el.querySelector("button,[tabindex='0']") || el; try { first.focus(); } catch (e) { }
}
function layerClose(el, why) {
  if (!el) return;
  var B = bgui();
  if (el._bg && B) { B.sheet.close(el, why || "close"); return; }
  for (var i = FB.length - 1; i >= 0; i--) if (FB[i].el === el) {
    var f = FB.splice(i, 1)[0]; el.classList.remove("is-open"); if (f.scrim && f.scrim.parentNode) f.scrim.parentNode.removeChild(f.scrim);
    try { if (f.opener && f.opener.focus && g.document.body.contains(f.opener)) f.opener.focus(); } catch (e) { }
    if (f.onClose) { try { f.onClose(why || "close"); } catch (e2) { } }
    break;
  }
  if (!FB.length && fbOn) { fbOn = false; g.document.removeEventListener("keydown", fbKey, true); }
}
function layerEl(cls, html) { var el = g.document.createElement("section"); el.className = "bg-sheet rcv " + cls; el.innerHTML = html; g.document.body.appendChild(el); return el; }
function dropEl(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }

function open(o) { try { return openViewer(o && typeof o === "object" ? o : {}); } catch (e) { try { if (g.console) g.console.warn("Records.open", e); } catch (x) { } return null; } }
function close() { try { if (V) layerClose(V.el, "close"); } catch (e) { } }
function openViewer(o) {
  var d = g.document; if (!d || !d.body) return null;
  if (V) {
    if (V.el.parentNode && V.el.classList.contains("is-open")) { V.game = o.game ? String(o.game).toLowerCase() : ""; paint(); return V.el; }
    var dead = V; V = null;   // a viewer something else closed without telling us (a page that hides every sheet): forget it and open a fresh one
    dead.layers.slice().concat([dead.el]).forEach(function (l) { try { layerClose(l, "stale"); } catch (e) { } dropEl(l); });   // layerClose lets BGUI.sheet forget it too (no scrim left behind)
    for (var i = FB.length - 1; i >= 0; i--) if (FB[i].el === dead.el || dead.layers.indexOf(FB[i].el) >= 0) { if (FB[i].scrim) dropEl(FB[i].scrim); FB.splice(i, 1); }
  }
  injectCSS();
  var el = layerEl("rcv--main",
    '<div class="rcv__head"><div class="rcv__ttl"><h2 class="rcv__h" id="rcvT">Records</h2><p class="rcv__sub" id="rcvSub"></p></div><button type="button" class="bg-btn bg-btn--secondary bg-btn--sm" data-a="close" aria-label="Close the records">Close</button></div>' +
    '<div class="rcv__chips" id="rcvChips" role="group" aria-label="Show games"></div>' +
    '<div class="rcv__body" id="rcvBody" tabindex="0" data-focus role="region" aria-label="Records list"></div>' +
    '<div class="rcv__foot" id="rcvFoot"></div>');
  el.id = "rcv"; el.setAttribute("aria-labelledby", "rcvT");
  V = { el: el, game: o.game ? String(o.game).toLowerCase() : "", items: [], shown: 0, lastDay: "", curOl: null, days: {}, allPl: false, layers: [], onClose: o.onClose };
  el.addEventListener("click", onClick); el.addEventListener("keydown", onKey);
  paint();
  var sel = '.rcv__chip[aria-pressed="true"]';
  layerOpen(el, { focus: sel, onClose: function () {
    var v = V; V = null; if (!v) return;
    v.layers.slice().forEach(function (l) { layerClose(l, "close"); dropEl(l); });
    dropEl(v.el);
    if (typeof v.onClose === "function") { try { v.onClose(); } catch (e) { } }
  } });
  return el;
}
function $(s) { return V ? V.el.querySelector(s) : null; }
function filterNow() { return V && V.game ? { game: V.game } : {}; }
function say(msg) { var m = $("#rcvMsg"); if (!m) return; m.textContent = msg; clearTimeout(V.mt); V.mt = setTimeout(function () { var x = $("#rcvMsg"); if (x) x.textContent = ""; }, 4500); }
function paint() {
  if (!V) return;
  var all = summary({}), f = filterNow(), sm = summary(f), its = select(f);
  V.items = its; V.shown = 0; V.lastDay = ""; V.curOl = null; V.days = {}; sm.days.forEach(function (x) { V.days[x.day] = x; });
  // header line
  $("#rcvSub").textContent = (V.game ? gameName(V.game) + ": " : "") + (its.length ? plural(its.length, "game") + " recorded" + (sm.days.length > 1 ? " on " + sm.days.length + " days" : "") : "nothing recorded yet");
  // the game picker: All + every game that has records (hub order), and the chosen game even when it has none
  var have = {}, counts = {}; all.byGame.forEach(function (x) { have[x.game] = 1; counts[x.game] = x.played; });
  if (V.game) have[V.game] = 1;
  var ids = ORDER.filter(function (k) { return have[k]; }).concat(Object.keys(have).filter(function (k) { return ORDER.indexOf(k) < 0; }).sort());
  $("#rcvChips").innerHTML = '<button type="button" class="rcv__chip" data-g="" aria-pressed="' + (!V.game) + '">All games <i>' + all.games + '</i></button>' +
    ids.map(function (k) { return '<button type="button" class="rcv__chip" data-g="' + esc(k) + '" aria-pressed="' + (V.game === k) + '">' + esc(gameName(k)) + ' <i>' + (counts[k] || 0) + '</i></button>'; }).join("");
  // the body: a summary strip, the players' table, then the dated list in chunks
  var b = $("#rcvBody"), h = "";
  if (!its.length) {
    h = '<div class="rcv__empty">' + BOOK + '<p>' + (V.game ? "No " + esc(gameName(V.game)) + " games recorded yet. Finish one and it shows up here." : "No games recorded yet. Finish a game and it shows up here.") + '</p></div>';
  } else {
    var humans = sm.byPlayer.filter(function (x) { return !x.cpu; }), cpus = sm.byPlayer.filter(function (x) { return x.cpu; });
    var top = humans.filter(function (x) { return x.wins > 0; })[0];
    h += '<div class="rcv__strip"><div class="rcv__stat"><b>' + its.length + '</b><span>' + (its.length === 1 ? "game" : "games") + '</span></div><div class="rcv__stat"><b>' + sm.days.length + '</b><span>' + (sm.days.length === 1 ? "day played" : "days played") + '</span></div>' +
      '<div class="rcv__stat"><b>' + (top ? esc(top.name) : "-") + '</b><span>' + (top ? "most wins (" + top.wins + ")" : "most wins") + '</span></div></div>';
    var cap = V.allPl ? humans.length : 8, rate = function (x) { var n = x.wins + x.losses + x.draws; return n ? Math.round(100 * x.wins / n) + "%" : "-"; };
    var tr = function (nm, x, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : "") + '><th scope="row">' + nm + '</th><td>' + x.played + '</td><td class="rcv__w">' + x.wins + '</td><td class="rcv__lo">' + x.losses + '</td><td>' + x.draws + '</td><td>' + rate(x) + '</td></tr>'; };
    h += '<table class="rcv__tbl"><caption class="bg-sr" style="position:absolute;left:-9999px">Wins and losses</caption><colgroup><col class="c0"></colgroup><thead><tr><th scope="col">Player</th><th scope="col"><span class="rcv__lg">Played</span><span class="rcv__sm">Games</span></th><th scope="col"><span class="rcv__lg">Wins</span><span class="rcv__sm">Won</span></th><th scope="col"><span class="rcv__lg">Losses</span><span class="rcv__sm">Lost</span></th><th scope="col"><span class="rcv__lg">Draws</span><span class="rcv__sm">Tied</span></th><th scope="col">Win %</th></tr></thead><tbody>' +
      humans.slice(0, cap).map(function (x) { return tr(esc(x.name), x); }).join("");
    if (cpus.length) { var c = { played: 0, wins: 0, losses: 0, draws: 0 }; cpus.forEach(function (x) { c.played += x.played; c.wins += x.wins; c.losses += x.losses; c.draws += x.draws; }); h += tr("Computers", c, "is-cpu"); }
    h += '</tbody></table>';
    if (humans.length > 8) h += '<button type="button" class="bg-btn bg-btn--secondary bg-btn--sm rcv__btn" data-a="allpl">' + (V.allPl ? "Show fewer players" : "Show all " + humans.length + " players") + '</button>';
    h += '<div id="rcvList"></div><div id="rcvMoreBox"></div>';
  }
  b.innerHTML = h; b.scrollTop = 0;
  if (its.length) renderMore();
  // the footer actions
  var gc = V.game ? counts[V.game] || 0 : 0;
  $("#rcvFoot").innerHTML = '<p class="rcv__msg" id="rcvMsg" role="status" aria-live="polite"></p>' +
    '<button type="button" class="bg-btn bg-btn--secondary bg-btn--sm" data-a="share"' + (its.length ? "" : " disabled") + '><span class="rcv__lg">Share / copy as text</span><span class="rcv__sm">Share / copy</span></button>' +
    (V.game && gc ? '<button type="button" class="bg-btn bg-btn--secondary bg-btn--sm rcv__danger" data-a="clearg"><span class="rcv__lg">Clear ' + esc(gameName(V.game)) + ' records</span><span class="rcv__sm">Clear ' + esc(gameName(V.game)) + '</span></button>' : "") +
    (all.games ? '<button type="button" class="bg-btn bg-btn--secondary bg-btn--sm rcv__danger" data-a="clear"><span class="rcv__lg">Clear all records</span><span class="rcv__sm">Clear all</span></button>' : "");
}
function rowHTML(it) {
  var ps = it.players.slice().sort(function (a, b) { return a.place - b.place; }), solo = it.players.length < 2;
  var pl = ps.map(function (p) {
    var win = !solo && !it.draw && p.place === 1, v = p.text || (typeof p.score === "number" ? String(p.score) : "");
    return '<span class="rcv__p' + (win ? " is-win" : "") + (p.cpu ? " is-cpu" : "") + '">' + (win ? CROWN : (solo || it.draw ? "" : '<span class="rcv__n">' + p.place + '</span>')) + esc(p.name) + (p.cpu ? " (computer" + (p.skill ? ", " + esc(p.skill) : "") + ")" : "") + (v ? ' <span class="rcv__sc">' + esc(v) + '</span>' : "") + '</span>';
  }).join("");
  return '<li class="rcv__row"><span class="rcv__t">' + timeLabel(it.t) + '</span><div><div class="rcv__l1"><b class="rcv__g">' + esc(gameName(it.game)) + '</b>' + (it.vname || it.ver ? '<span class="rcv__v">' + esc(it.vname || it.ver) + '</span>' : "") +
    '<span class="rcv__tag">' + (MODES[it.mode] || "Solo") + '</span>' + (it.draw ? '<span class="rcv__tag rcv__tag--draw">Draw</span>' : "") + (it.mins != null ? '<span class="rcv__len">' + lenLabel(it.mins) + '</span>' : "") + '</div><div class="rcv__pl">' + pl + '</div></div></li>';
}
function renderMore() {
  if (!V) return; var list = $("#rcvList"); if (!list) return;
  var end = Math.min(V.items.length, V.shown + CHUNK), groups = [], i, it, dk;
  for (i = V.shown; i < end; i++) {
    it = V.items[i]; dk = dayKey(it.t);
    if (!groups.length || groups[groups.length - 1].dk !== dk) groups.push({ dk: dk, t: it.t, rows: "" });
    groups[groups.length - 1].rows += rowHTML(it);
  }
  groups.forEach(function (gp, gi) {
    if (gi === 0 && gp.dk === V.lastDay && V.curOl) V.curOl.insertAdjacentHTML("beforeend", gp.rows);
    else {
      var info = V.days[gp.dk] || { games: 0, who: [], cpus: 0 }, rel = relDay(gp.dk);
      list.insertAdjacentHTML("beforeend", '<section class="rcv__day"><header class="rcv__dayh"><b>' + dayLabel(gp.t) + '</b><span>' + (rel ? rel + " · " : "") + plural(info.games, "game") + (info.who.length || info.cpus ? " · played: " + esc(whoLine(info)) : "") + '</span></header><ol class="rcv__rows">' + gp.rows + '</ol></section>');
      V.curOl = list.lastElementChild.querySelector("ol");
    }
    V.lastDay = gp.dk;
  });
  V.shown = end;
  var left = V.items.length - V.shown;
  $("#rcvMoreBox").innerHTML = left > 0 ? '<button type="button" class="bg-btn bg-btn--secondary rcv__btn" data-a="more">Show more (' + left + ' left)</button>' : "";
}
function openConfirm(kind) {
  if (!V) return;
  var all = kind === "clear", n = all ? count({}) : count({ game: V.game }), nm = gameName(V.game);
  var el = layerEl("rcv--small", '<h3 class="rcv__ct" id="rcvCT">' + (all ? "Delete all " + n + " records?" : "Delete the " + n + " " + esc(nm) + " records?") + '</h3>' +
    '<p class="rcv__cp">' + (all ? "Every game in the record book on this device will be removed." : "Every " + esc(nm) + " game in the record book on this device will be removed.") + ' This cannot be undone.</p>' +
    '<div class="rcv__acts"><button type="button" class="bg-btn bg-btn--primary" data-a="keep" id="rcvKeep">Keep them</button><button type="button" class="bg-btn bg-btn--secondary rcv__danger" data-a="del" data-k="' + kind + '">Yes, delete ' + (n === 1 ? "it" : n) + '</button></div>');
  el.setAttribute("role", "alertdialog"); el.setAttribute("aria-labelledby", "rcvCT");
  el.addEventListener("click", onClick);
  V.layers.push(el);
  layerOpen(el, { focus: "#rcvKeep", onClose: function () { var i = V ? V.layers.indexOf(el) : -1; if (i >= 0) V.layers.splice(i, 1); dropEl(el); } });
}
function showText(text) {
  if (!V) return;
  var el = layerEl("rcv--small", '<h3 class="rcv__ct">Copy this text</h3><p class="rcv__cp">Select it and copy it, or read it here.</p><textarea class="rcv__ta" id="rcvTA" readonly aria-label="The record book as text"></textarea><div class="rcv__acts"><button type="button" class="bg-btn bg-btn--secondary" data-a="sel">Select all</button><button type="button" class="bg-btn bg-btn--primary" data-a="keep" id="rcvDone">Done</button></div>');
  el.querySelector("#rcvTA").value = text;
  el.addEventListener("click", onClick);
  V.layers.push(el);
  layerOpen(el, { focus: "#rcvDone", onClose: function () { var i = V ? V.layers.indexOf(el) : -1; if (i >= 0) V.layers.splice(i, 1); dropEl(el); } });
}
function share() {
  var f = filterNow(), text = exportText(f), n = count(f), nav = g.navigator || {};
  var tv = !!(g.document.documentElement.hasAttribute("data-tv")), touch = false;
  try { touch = !!(g.matchMedia && g.matchMedia("(pointer: coarse)").matches); } catch (e) { }
  var copyIt = function () {
    try { if (nav.clipboard && typeof nav.clipboard.writeText === "function") { nav.clipboard.writeText(text).then(function () { say("Copied " + plural(n, "game") + " to the clipboard."); }, function () { showText(text); }); return; } } catch (e) { }
    showText(text);
  };
  if (!tv && touch && typeof nav.share === "function") {
    try { nav.share({ title: "Board Games record book", text: text }).then(function () { say("Shared."); }, function (err) { if (err && err.name === "AbortError") return; copyIt(); }); return; } catch (e2) { }
  }
  copyIt();
}
function onClick(e) {
  if (!V) return;
  var t = e.target, b = t && t.closest ? t.closest("[data-a],[data-g]") : null; if (!b || b.disabled) return;
  var a = b.getAttribute("data-a");
  if (a === null && b.hasAttribute("data-g")) { V.game = b.getAttribute("data-g") || ""; paint(); focusEl($('.rcv__chip[aria-pressed="true"]')); return; }
  if (a === "close") { close(); return; }
  if (a === "more") { renderMore(); focusEl($("#rcvBody")); return; }
  if (a === "allpl") { V.allPl = !V.allPl; var bt = $("#rcvBody").scrollTop; paint(); $("#rcvBody").scrollTop = bt; focusEl($('[data-a="allpl"]') || $("#rcvBody")); return; }
  if (a === "share") { share(); return; }
  if (a === "clearg" || a === "clear") { openConfirm(a); return; }
  if (a === "keep") { var l = b.closest(".rcv"); if (l) layerClose(l, "back"); return; }
  if (a === "sel") { var ta = b.closest(".rcv").querySelector("textarea"); if (ta) { try { ta.focus(); ta.select(); } catch (x) { } } return; }
  if (a === "del") {
    var kind = b.getAttribute("data-k"), n = clear(kind === "clear" ? {} : { game: V.game }), l2 = b.closest(".rcv");
    if (l2) layerClose(l2, "back");
    if (kind === "clear") V.game = ""; else if (!count({ game: V.game })) V.game = "";
    paint(); say(n ? "Deleted " + plural(n, "record") + "." : "Nothing was deleted.");
    focusEl($('.rcv__chip[aria-pressed="true"]'));
  }
}
function onKey(e) {
  if (!V || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  var k = e.key, dir = (k === "ArrowDown" || k === "Down") ? "d" : (k === "ArrowUp" || k === "Up") ? "u" : (k === "ArrowLeft" || k === "Left") ? "l" : (k === "ArrowRight" || k === "Right") ? "r" : "";
  if (!dir) return;
  var t = e.target, body = $("#rcvBody"), B = g.BGUI, tvNav = !!(B && B.focus && B.focus.enabled);
  if (t === body && (dir === "d" || dir === "u")) {   // the list scrolls by the remote / keys; at its end Down shows the next chunk, then leaves for the footer
    if (dir === "d") {
      if (body.scrollTop + body.clientHeight < body.scrollHeight - 2) { e.preventDefault(); body.scrollTop += Math.max(40, Math.round(body.clientHeight * 0.6)); return; }
      if (V.shown < V.items.length) { e.preventDefault(); renderMore(); body.scrollTop += Math.max(40, Math.round(body.clientHeight * 0.6)); return; }
    } else if (body.scrollTop > 2) { e.preventDefault(); body.scrollTop -= Math.max(40, Math.round(body.clientHeight * 0.6)); return; }
  }
  if (t === body && (dir === "l" || dir === "r")) {   // a long list: Right jumps to the buttons below it, Left back up to the games (no need to scroll through hundreds of rows)
    var target = dir === "r" ? V.el.querySelector(".rcv__foot button:not([disabled])") : V.el.querySelector('.rcv__chip[aria-pressed="true"]');
    if (target) { e.preventDefault(); focusEl(target); }
    return;
  }
  if (tvNav) return;   // the page's D-pad (BGUI.focus) moves between the buttons, the chips and the list
  var zs = [].slice.call(V.el.querySelectorAll(".rcv__head button")), z = [zs, [].slice.call(V.el.querySelectorAll(".rcv__chip")), [body], [].slice.call(V.el.querySelectorAll(".rcv__foot button:not([disabled])"))], zi = -1, i;
  for (i = 0; i < 4; i++) if (z[i].indexOf(t) >= 0) zi = i;
  if (zi < 0) return;
  if (dir === "l" || dir === "r") { var j = z[zi].indexOf(t) + (dir === "r" ? 1 : -1); if (j >= 0 && j < z[zi].length) { e.preventDefault(); focusEl(z[zi][j]); } return; }
  var step = dir === "d" ? 1 : -1, nz = zi + step;
  while (nz >= 0 && nz < 4 && !z[nz].length) nz += step;
  if (nz < 0 || nz > 3) return;
  e.preventDefault();
  focusEl(nz === 1 ? ($('.rcv__chip[aria-pressed="true"]') || z[1][0]) : z[nz][0]);
}

g.Records = { add: add, list: list, summary: summary, count: count, remove: remove, clear: clear, exportText: exportText, open: open, close: close, isOpen: function () { return !!V; },
  names: NAMES, gameName: gameName, key: KEY, version: 1 };
})(typeof window !== "undefined" ? window : globalThis);
