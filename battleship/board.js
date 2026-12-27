/* BATTLESHIP - the solo page's helpers: the public display state and the steps that change it, the words, the two input machines (hiding a fleet, aiming) and the chart drawing.
   window.Battleship.Board, module.exports. The rules live in engine.js and the computers in brain.js; this file holds what the page needs to SHOW and INPUT a game.
   The helpers are ported from the Party plugin (firestick/games/battleship.js and battleship-phone.js, read only: the page loads nothing from firestick/) so the two tables
   show and take a game the same way.
   HIDDEN INFORMATION: the page draws ONLY from viewOf(E.snapshot(G, seat)): a seat's own ships, the public results of the shots on both grids, and (once the game is over) both
   fleets and the standings. The engine's snapshot also fills in two things that are NOT public under the plain answer rule (the sunk counts in standings / players[].st, and the
   afloat count of a plain Salvo with a fixed volley), so viewOf() cuts them: pubAfloat() = -1 means "not announced". Nothing here reads G.fleet, G.sd, G.rs or G.ai.
   Public display state D = {grids:[[0 none, 1 miss, 2 hit, 3 hit on a ship that is sunk] x2], named:[[ship index + 1 where the answers name it] x2], sunk:[[{at,ship,name,len,cells}] x2],
   placed:[bool, bool]}: grids[t] is the chart of seat t's waters (the shots fired AT seat t). */
(function (g) {
  "use strict";
  var BS = g.Battleship = g.Battleship || {};
  var E = BS.Engine || (typeof require === "function" && typeof module !== "undefined" ? (function () { try { return require("./engine.js"); } catch (e) { return null; } })() : null);
  if (!E) return;
  var LET = "ABCDEFGHIJ";
  function cn(r, c) { return LET.charAt(r) + "-" + (c + 1); }                               // the board's name of a square: row letter, column number
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function copy(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function mix(a, b) { return E._mix ? E._mix(a, b) : (((a | 0) ^ Math.imul((b | 0) + 1, 0x9e3779b1)) >>> 0); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(a) { return Math.round((a || 0) * 100) + "%"; }

  /* ================= the public display state ================= */
  function ctxOf(o) {   // what the pure helpers need: the fleet's ids, names, lengths, the announce rule, the size
    var defs = {}, ids = E.fleetIds(o);
    E.shipDefs(o).forEach(function (d) { defs[d.id] = { name: d.name, len: d.len }; });
    return { ids: ids.slice(), defs: defs, announce: o.announce, size: o.size, version: o.version, volley: o.volley };
  }
  function sunkRec(x) { return { at: x.at, ship: x.ship, name: x.name, len: x.len, cells: x.cells.map(function (q) { return [q[0], q[1]]; }) }; }
  /* the count of ships afloat of a seat, as far as the rules make it public. The engine's snapshot also fills it in for a "plain" Salvo with a FIXED volley, where it is NOT public
     (it would tell how many ships were sunk): cut here, -1 = not announced. Public: any answer rule but plain, and a plain Salvo whose volley is one shot per ship afloat. */
  function pubAfloat(o, a) { return o.announce !== "plain" || (o.version === "salvo" && o.volley === "ships") ? a : -1; }
  function publicOf(snap) {
    return { grids: [snap.grids[0].slice(), snap.grids[1].slice()], named: [snap.named[0].slice(), snap.named[1].slice()],
      sunk: [snap.side[0].sunk.map(sunkRec), snap.side[1].sunk.map(sunkRec)], placed: snap.players.map(function (p) { return !!p.placed; }) };
  }
  function applyStep(D, st, size) {
    var idx;
    switch (st.k) {
      case "placed": D.placed[st.s] = true; break;
      case "shot": idx = st.r * size + st.c; D.grids[st.t][idx] = st.res === "miss" ? 1 : 2; if (st.named) D.named[st.t][idx] = st.at + 1; break;
      case "sunk":
        st.cells.forEach(function (q) { var i = q[0] * size + q[1]; D.grids[st.of][i] = 3; D.named[st.of][i] = st.at + 1; });
        if (!D.sunk[st.of].some(function (x) { return x.at === st.at; })) { D.sunk[st.of].push(sunkRec(st)); D.sunk[st.of].sort(function (a, b) { return a.at - b.at; }); }
        break;
    }
    return D;
  }
  function stepsFor(ev, SC) {
    var out = [], shots = ev.filter(function (e) { return e.e === "shot"; }), si = 0;
    ev.forEach(function (e) {
      var d;
      switch (e.e) {
        case "placed": out.push({ k: "placed", s: e.s }); break;
        case "salvo": out.push({ k: "call", s: e.s, n: e.n, cells: shots.map(function (x) { return [x.r, x.c]; }) }); break;
        case "shot": d = e.ship ? SC.defs[e.ship] : null;
          out.push({ k: "shot", s: e.s, t: 1 - e.s, r: e.r, c: e.c, res: e.res, ship: e.ship || null, name: d ? d.name : "", at: e.ship ? SC.ids.indexOf(e.ship) : -1, i: si++, n: shots.length, named: !!(e.ship && e.res === "hit" && SC.announce === "named") });
          break;
        case "sunk": d = SC.defs[e.ship]; out.push({ k: "sunk", s: e.s, of: e.of, ship: e.ship, name: d.name, len: d.len, at: SC.ids.indexOf(e.ship), cells: e.cells.map(function (q) { return [q[0], q[1]]; }) }); break;
        case "again": out.push({ k: "again", s: e.s }); break;
        case "over": out.push({ k: "over", winner: e.winner, why: e.why }); break;
      }
    });
    return out;
  }
  /* the differences between a display state and the engine's public state (an empty list = they agree) */
  function pubDiff(D, real) {
    var out = [], t, i, n;
    for (t = 0; t < 2; t++) {
      n = real.grids[t].length;
      for (i = 0; i < n; i++) { if (D.grids[t][i] !== real.grids[t][i]) out.push("grid " + t + " cell " + i + ": shown " + D.grids[t][i] + ", engine " + real.grids[t][i]); if (D.named[t][i] !== real.named[t][i]) out.push("named " + t + " cell " + i); }
      if (JSON.stringify(D.sunk[t]) !== JSON.stringify(real.sunk[t])) out.push("sunk list of seat " + t);
      if (!!D.placed[t] !== !!real.placed[t]) out.push("placed flag of seat " + t);
    }
    return out;
  }

  /* what the page may draw from: a seat's snapshot cut to the public parts and the seat's own ships (me = -1: the neutral view of the TV / a watch). No standings, no per-player
     statistics, no seed except this seat's own placement seed while it still has to place, and the real fleets only once the game is over. */
  var VIEW_KEYS = ["size", "o", "defs", "ph", "cur", "k", "over", "winner", "why", "first", "me", "pl", "grids", "named", "side", "mine", "last", "log", "fleets", "rows"];
  function viewOf(snap) {
    var o = snap.o, me = snap.me, over = !!snap.over, mine = snap.mine, v = {
      size: snap.size, o: { version: o.version, announce: o.announce, touch: o.touch, again: !!o.again, volley: o.volley, fleet: o.fleet }, defs: snap.ships.map(function (d) { return { id: d.id, name: d.name, len: d.len }; }),
      ph: snap.ph, cur: snap.cur, k: snap.k, over: over, winner: snap.winner, why: snap.why, first: snap.firstSeat, me: me,
      pl: snap.players.map(function (p) { return { n: p.name, human: !!p.human, skill: p.skill || null, color: p.color, placed: !!p.placed }; }),
      grids: [snap.grids[0].slice(), snap.grids[1].slice()], named: [snap.named[0].slice(), snap.named[1].slice()],
      side: snap.side.map(function (x) { return { afloat: pubAfloat(o, x.afloat), sunk: x.sunk.map(sunkRec), placed: !!x.placed }; }),
      mine: mine ? { ships: copy(mine.ships), placed: !!mine.placed, seed: snap.ph === "place" && !mine.placed ? mine.seed : null } : null,
      last: snap.last ? copy(snap.last) : null, log: (snap.log || []).slice(-6), fleets: null, rows: null };
    if (over) {
      v.fleets = copy(snap.fleets);
      v.rows = snap.standings.map(function (r) { return { s: r.s, name: r.name, human: !!r.human, afloat: r.afloat, shots: r.shots, hits: r.hits, misses: r.misses, sunk: r.sunk, turns: r.turns, acc: r.acc, best: r.best, win: r.win, place: r.place }; });
    }
    return v;
  }

  /* ================= the words ================= */
  /* the line for ONE shot (a "shot" step), as seen by viewer (a seat, or -1 for nobody in particular). own(r, c) = the viewer's own ship on that square (or null); ownSunk(ship) = it is
     sunk by the shots shown so far. Returns {head, sub, k} with k = miss | hit | sunk. */
  function shotWords(st, viewer, nm, SC, own, ownSunk) {
    var at = cn(st.r, st.c), who = nm(st.s), d = st.ship ? SC.defs[st.ship] : null, sp;
    if (viewer === st.s) {
      if (st.res === "miss") return { head: at + ": miss", sub: "", k: "miss" };
      if (st.res === "sunk") return { head: "You sank the " + d.name + "!", sub: at + ": hit and sunk", k: "sunk" };
      return { head: at + ": HIT" + (d ? " (" + d.name + ")" : ""), sub: "", k: "hit" };
    }
    if (viewer === st.t) {
      sp = own ? own(st.r, st.c) : null;
      if (st.res === "miss") return { head: who + " fired at " + at + ": miss", sub: "", k: "miss" };
      if (sp && (st.res === "sunk" || (ownSunk && ownSunk(sp)))) return { head: who + " sank your " + sp.name + "!", sub: at + ": hit", k: "sunk" };
      return { head: who + " fired at " + at + ": HIT" + (sp ? " your " + sp.name : ""), sub: "", k: "hit" };
    }
    if (st.res === "miss") return { head: who + " fired at " + at + ": miss", sub: "", k: "miss" };
    if (st.res === "sunk") return { head: who + " fired at " + at + ": hit, the " + d.name + " is sunk", sub: "", k: "sunk" };
    return { head: who + " fired at " + at + ": hit" + (d ? " (" + d.name + ")" : ""), sub: "", k: "hit" };
  }
  /* the line for a whole move (a Salvo volley is one move of several shots): {head, sub, k} */
  function moveWords(shots, viewer, nm, SC, own, ownSunk) {
    if (!shots.length) return null;
    if (shots.length === 1) return shotWords(shots[0], viewer, nm, SC, own, ownSunk);
    var s = shots[0].s, hits = shots.filter(function (x) { return x.res !== "miss"; }).length, sunk = shots.filter(function (x) { return x.res === "sunk"; }).map(function (x) { return SC.defs[x.ship].name; });
    var chips = shots.map(function (x) { return cn(x.r, x.c) + (x.res === "miss" ? " miss" : " HIT"); }).join(" · ");
    if (viewer === s) return { head: sunk.length ? "You sank the " + sunk.join(" and the ") + "!" : plural(hits, "hit") + " in " + plural(shots.length, "shot"), sub: chips, k: sunk.length ? "sunk" : hits ? "hit" : "miss" };
    if (viewer === 1 - s) {
      var lost = [];
      shots.forEach(function (x) { var sp = own ? own(x.r, x.c) : null; if (sp && ownSunk && ownSunk(sp) && lost.indexOf(sp.name) < 0) lost.push(sp.name); });
      return { head: nm(s) + " fired " + plural(shots.length, "shot") + ": " + plural(hits, "hit") + (lost.length ? ", sinking your " + lost.join(" and your ") : ""), sub: chips, k: lost.length ? "sunk" : hits ? "hit" : "miss" };
    }
    return { head: nm(s) + " fired " + plural(shots.length, "shot") + ": " + plural(hits, "hit") + (sunk.length ? ", sinking the " + sunk.join(" and the ") : ""), sub: chips, k: sunk.length ? "sunk" : hits ? "hit" : "miss" };
  }
  /* the one line for the move that has just been played, as an "event" line for the log */
  function lineFor(ev, nm, SC) {
    var shots = ev.filter(function (e) { return e.e === "shot"; }), sunk = ev.filter(function (e) { return e.e === "sunk"; }), placed = ev.filter(function (e) { return e.e === "placed"; });
    var over = null, again = null; ev.forEach(function (e) { if (e.e === "over") over = e; else if (e.e === "again") again = e; });
    if (!shots.length) return placed.length ? { t: nm(placed[0].s) + (nm(placed[0].s) === "You" ? " are ready." : " is ready."), k: "place" } : null;
    var s = shots[0].s, who = nm(s), t, k = "miss", e0 = shots[0], hits = shots.filter(function (e) { return e.res !== "miss"; }).length;
    if (shots.length === 1) {
      var a = e0.res === "miss" ? "a miss" : e0.res === "sunk" ? "a hit, and the " + SC.defs[e0.ship].name + " is sunk" : e0.ship ? "a hit on the " + SC.defs[e0.ship].name : "a hit";
      t = who + " fired at " + cn(e0.r, e0.c) + ": " + a + "."; k = e0.res;
    } else {
      t = who + " fired " + shots.length + " shots: " + plural(hits, "hit") + (sunk.length ? ", sinking the " + sunk.map(function (x) { return SC.defs[x.ship].name; }).join(" and the ") : "") + ".";
      k = sunk.length ? "sunk" : hits ? "hit" : "miss";
    }
    if (again) t += " " + who + " shoots again.";
    if (over) { var wn = nm(over.winner); t += " " + wn + (wn === "You" ? " win." : " wins."); }
    return { t: t, k: k };
  }

  /* ================= placement (hiding a fleet) ================= */
  function optsOf(S) { return { size: S.size, fleet: S.o.fleet, touch: S.o.touch }; }
  function newPlace(view) {
    var S = { size: view.size, o: { fleet: view.o.fleet, touch: view.o.touch }, defs: view.defs.map(function (d) { return { id: d.id, name: d.name, len: d.len }; }), pos: {}, hist: [], sel: null, dir: "h", cur: null, rnd: 0, seed: ((view.mine && view.mine.seed) || 0) >>> 0, last: "" };
    S.defs.forEach(function (d) { S.pos[d.id] = null; });
    S.sel = S.defs[0] ? S.defs[0].id : null;
    return S;
  }
  function defOf(S, id) { for (var i = 0; i < S.defs.length; i++) if (S.defs[i].id === id) return S.defs[i]; return null; }
  function occOf(S) {   // per cell the index + 1 of the placed ship on it
    var occ = [], i; for (i = 0; i < S.size * S.size; i++) occ.push(0);
    S.defs.forEach(function (d, k) { var p = S.pos[d.id]; if (!p) return; var cells = E.shipCells(S.size, d.len, p.r, p.c, p.dir); if (cells) cells.forEach(function (ci) { occ[ci] = k + 1; }); });
    return occ;
  }
  function shipAt(S, r, c) { var k = occOf(S)[r * S.size + c]; return k ? S.defs[k - 1].id : null; }
  function nextUnplaced(S) { for (var i = 0; i < S.defs.length; i++) if (!S.pos[S.defs[i].id]) return S.defs[i].id; return null; }
  function placedCount(S) { return S.defs.filter(function (d) { return !!S.pos[d.id]; }).length; }
  /* what would the selected ship do at the cursor: null, or {id, name, len, r, c, dir, cells (the part on the grid), ok, kind: ok | off | overlap | touch, msg} */
  function preview(S) {
    if (!S.sel || !S.cur) return null;
    var d = defOf(S, S.sel), r = S.cur.r, c = S.cur.c, dir = S.dir, size = S.size, all = E.shipCells(size, d.len, r, c, dir), cells = [], i, occ = occOf(S), res;
    for (i = 0; i < d.len; i++) { var rr = dir === "h" ? r : r + i, cc = dir === "h" ? c + i : c; if (rr < size && cc < size) cells.push([rr, cc]); }
    res = { id: d.id, name: d.name, len: d.len, r: r, c: c, dir: dir, cells: cells, ok: false, kind: "off", msg: "The " + d.name + " does not fit there: it would hang off the grid" };
    if (!all) return res;
    for (i = 0; i < all.length; i++) if (occ[all[i]]) { res.kind = "overlap"; res.msg = "The " + d.name + " would overlap the " + S.defs[occ[all[i]] - 1].name; return res; }
    if (S.o.touch === "no") {
      for (i = 0; i < all.length; i++) {
        var br = Math.floor(all[i] / size), bc = all[i] % size, dr, dc;
        for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) { var xr = br + dr, xc = bc + dc; if ((dr || dc) && xr >= 0 && xc >= 0 && xr < size && xc < size && occ[xr * size + xc]) { res.kind = "touch"; res.msg = "The " + d.name + " would touch another ship (this table plays with no touching)"; return res; } }
      }
    }
    res.ok = true; res.kind = "ok"; res.msg = "The " + d.name + " fits: " + cn(Math.floor(all[0] / size), all[0] % size) + " to " + cn(Math.floor(all[all.length - 1] / size), all[all.length - 1] % size);
    return res;
  }
  function pickUp(S, id) {
    var p = S.pos[id]; if (!p) return false;
    S.pos[id] = null; S.hist = S.hist.filter(function (x) { return x !== id; }); S.sel = id; S.dir = p.dir; S.cur = null; S.last = ""; return true;
  }
  function tapShip(S, id) {
    if (!defOf(S, id)) return false;
    S.last = "";
    if (S.pos[id]) return pickUp(S, id);
    S.sel = id; S.cur = null; return true;
  }
  /* a tap on a square of the grid: "pickup" (a placed ship is lifted), "placed" (the selected ship now lies there), "bad" (it does not fit: S.last says why and the preview stays) or "none" */
  function tapCell(S, r, c) {
    var id = shipAt(S, r, c);
    if (id) { pickUp(S, id); return "pickup"; }
    if (!S.sel) { S.last = ""; return "none"; }
    S.cur = { r: r, c: c };
    var p = preview(S);
    if (p && p.ok) { place(S); return "placed"; }
    S.last = p ? p.msg + ". Tap another square." : "";
    return "bad";
  }
  function hover(S, r, c) { if (!S.sel) { S.cur = null; return false; } if (S.cur && S.cur.r === r && S.cur.c === c) return false; S.cur = { r: r, c: c }; S.last = ""; return true; }
  function rotate(S) { S.dir = S.dir === "h" ? "v" : "h"; S.last = ""; return preview(S); }
  function place(S) {
    var p = preview(S); if (!p || !p.ok) return false;
    S.pos[p.id] = { r: p.r, c: p.c, dir: p.dir }; S.hist.push(p.id); S.sel = nextUnplaced(S); S.cur = null; S.last = ""; return true;
  }
  function undo(S) { var id = S.hist[S.hist.length - 1]; if (!id) return false; S.pos[id] = null; S.hist.pop(); S.sel = id; S.cur = null; S.last = ""; return true; }
  function clear(S) { S.defs.forEach(function (d) { S.pos[d.id] = null; }); S.hist = []; S.sel = S.defs[0] ? S.defs[0].id : null; S.cur = null; S.last = ""; return true; }
  function fleetOf(S) {
    if (placedCount(S) !== S.defs.length) return null;
    return S.defs.map(function (d) { var p = S.pos[d.id]; return { ship: d.id, r: p.r, c: p.c, dir: p.dir }; });
  }
  function randomize(S) {
    var before = JSON.stringify(fleetOf(S)), fl = null, tries = 0;
    while (tries++ < 8) {
      S.rnd++; fl = E.randomFleet(mix(S.seed, S.rnd), optsOf(S));
      if (fl && JSON.stringify(fl) !== before) break;
    }
    if (!fl) return false;
    S.defs.forEach(function (d) { S.pos[d.id] = null; }); S.hist = [];
    fl.forEach(function (x) { S.pos[x.ship] = { r: x.r, c: x.c, dir: x.dir }; S.hist.push(x.ship); });
    S.sel = null; S.cur = null; S.last = ""; return true;
  }
  /* the whole fleet, checked by the engine's own readFleet: {ok, fleet, msg} */
  function complete(S) {
    var fl = fleetOf(S); if (!fl) return { ok: false, fleet: null, msg: "Place all " + S.defs.length + " ships." };
    var rf = E.readFleet(optsOf(S), fl); return { ok: rf.ok, fleet: rf.ok ? fl : null, msg: rf.ok ? "" : rf.msg };
  }
  function placeWords(S) {
    var p = preview(S), left = S.defs.length - placedCount(S);
    if (S.last) return { kind: "bad", msg: S.last };
    if (p) return { kind: p.ok ? "ok" : "bad", msg: p.ok ? p.msg + ". Tap to place it." : p.msg + "." };
    if (S.sel) { var d = defOf(S, S.sel); return { kind: "info", msg: "Tap a square for the " + (S.dir === "h" ? "left" : "top") + " end of the " + d.name + " (" + d.len + " long)." }; }
    return left ? { kind: "info", msg: "Pick a ship from the tray." } : { kind: "ok", msg: "Your whole fleet is hidden. Press Ready, or tap a ship to move it." };
  }

  /* ================= aiming (select, then confirm) ================= */
  function newFire(view) {
    var size = view.size, shot = view.grids[1 - view.me].slice(), free = 0, i; for (i = 0; i < shot.length; i++) if (!shot[i]) free++;
    var k = view.o.version === "salvo" ? Math.max(0, Math.min(view.k || 0, free)) : 1;
    return { size: size, k: k, salvo: view.o.version === "salvo", shot: shot, picks: [], cur: null, msg: "" };
  }
  function isFree(F, r, c) { return r >= 0 && c >= 0 && r < F.size && c < F.size && !F.shot[r * F.size + c]; }
  function pickIx(F, r, c) { for (var i = 0; i < F.picks.length; i++) if (F.picks[i][0] === r && F.picks[i][1] === c) return i; return -1; }
  function tapFire(F, r, c) {
    if (!isFree(F, r, c)) { F.msg = "You already fired at " + cn(r, c) + "."; return "shot"; }
    F.cur = { r: r, c: c }; F.msg = "";
    if (!F.salvo) { F.picks = [[r, c]]; return "pick"; }
    var ix = pickIx(F, r, c);
    if (ix >= 0) { F.picks.splice(ix, 1); return "unpick"; }
    if (F.picks.length >= F.k) { F.msg = "All " + F.k + " shots are chosen. Tap a chosen square to take it back."; return "full"; }
    F.picks.push([r, c]); return "pick";
  }
  /* the next free square from (r0, c0) going (dr, dc): straight along the row or column first (shot squares are skipped); with none that way, on to the next row (Left / Right: reading order)
     or the next column (Up / Down) at its first free square, so repeated presses of one arrow visit EVERY free square */
  function nextFree(F, r0, c0, dr, dc) {
    var size = F.size, d, r, c;
    for (d = 1; d < size; d++) { r = r0 + d * dr; c = c0 + d * dc; if (r < 0 || c < 0 || r >= size || c >= size) break; if (isFree(F, r, c)) return [r, c]; }
    if (dc) { for (r = r0 + dc; r >= 0 && r < size; r += dc) for (d = 0; d < size; d++) { c = dc > 0 ? d : size - 1 - d; if (isFree(F, r, c)) return [r, c]; } }
    else { for (c = c0 + dr; c >= 0 && c < size; c += dr) for (d = 0; d < size; d++) { r = dr > 0 ? d : size - 1 - d; if (isFree(F, r, c)) return [r, c]; } }
    return null;
  }
  /* the nudge arrows: from the cursor to the next free square that way; with no cursor yet, the free square nearest the middle */
  function nudge(F, dr, dc) {
    var r, c, best = null, bd = 1e9, mid = (F.size - 1) / 2;
    if (!F.cur) {
      for (r = 0; r < F.size; r++) for (c = 0; c < F.size; c++) if (isFree(F, r, c)) { var d = Math.abs(r - mid) + Math.abs(c - mid); if (d < bd) { bd = d; best = [r, c]; } }
      if (!best) return false;
      F.cur = { r: best[0], c: best[1] }; F.msg = ""; if (!F.salvo) F.picks = [[best[0], best[1]]]; return true;
    }
    var nx = nextFree(F, F.cur.r, F.cur.c, dr, dc);
    if (!nx) { F.msg = "No free square that way."; return false; }
    F.cur = { r: nx[0], c: nx[1] }; F.msg = ""; if (!F.salvo) F.picks = [[nx[0], nx[1]]];
    return true;
  }
  function markCur(F) {   // Salvo: pick or unpick the square the cursor is on
    if (!F.salvo) return false;
    if (!F.cur) { F.msg = "Move the cursor with the arrows first."; return false; }
    return tapFire(F, F.cur.r, F.cur.c) !== "shot";
  }
  function clearPicks(F) { F.picks = []; F.cur = null; F.msg = ""; return true; }
  function fireReady(F) { return F.k > 0 && F.picks.length === F.k; }
  function fireMove(F, s) {
    if (!fireReady(F)) return null;
    if (!F.salvo) return { t: "fire", s: s, r: F.picks[0][0], c: F.picks[0][1] };
    return { t: "fire", s: s, shots: F.picks.map(function (p) { return [p[0], p[1]]; }) };
  }
  function fireWords(F) {
    var read, btn, sub = "";
    if (!F.salvo) { read = F.picks.length ? "Target " + cn(F.picks[0][0], F.picks[0][1]) : "No target yet"; btn = F.picks.length ? "Fire at " + cn(F.picks[0][0], F.picks[0][1]) : "Pick a square"; sub = F.picks.length ? "" : "Tap a square on the chart"; }
    else { read = F.picks.length + " of " + F.k + " shots chosen" + (F.cur ? " · cursor " + cn(F.cur.r, F.cur.c) : ""); btn = fireReady(F) ? "Fire " + plural(F.k, "shot") : "Choose " + plural(F.k, "shot"); sub = fireReady(F) ? "" : (F.k - F.picks.length) + " more to choose"; }
    return { read: read, btn: btn, sub: sub, can: fireReady(F), msg: F.msg };
  }

  /* ================= the charts (DOM) ================= */
  /* an empty chart of n x n squares: row and column labels, one square per cell (a <button> when it can be tapped). Cells are painted by paintChart. */
  function chartHTML(o) {
    var n = o.n, btn = o.cells === "button", tag = btn ? "button" : "div", r, c, h = '<div class="bs-chart' + (o.cls ? " " + o.cls : "") + '" id="' + o.id + '" style="--n:' + n + '" role="group" aria-label="' + esc(o.aria || "Chart") + '">';
    if (!o.mini) { h += '<span class="bs-lab" aria-hidden="true"></span>'; for (c = 0; c < n; c++) h += '<span class="bs-lab" aria-hidden="true">' + (c + 1) + "</span>"; }
    for (r = 0; r < n; r++) {
      if (!o.mini) h += '<span class="bs-lab" aria-hidden="true">' + LET.charAt(r) + "</span>";
      for (c = 0; c < n; c++) h += "<" + tag + (btn ? ' type="button"' : "") + ' class="bs-c" data-r="' + r + '" data-c="' + c + '" data-v="0"><i></i></' + tag + ">";
    }
    return h + "</div>";
  }
  function occMap(ships, n) {   // cell index -> ship index + 1
    var occ = {}; (ships || []).forEach(function (sh, k) { sh.cells.forEach(function (q) { occ[q[0] * n + q[1]] = k + 1; }); }); return occ;
  }
  var STATE_WORDS = ["not shot yet", "miss", "hit", "hit, ship sunk"];
  /* paint a chart from a spec: {n, grid, named, ships (drawn as hulls), sunkTags, picks, cur, prev:{cells, ok}, last:[[r,c]], interactive}. Only what changed is touched. */
  function paintChart(el, sp) {
    if (!el) return;
    var n = sp.n, cells = el._cells, i, pick = {}, prev = {}, last = {}, cur = sp.cur ? sp.cur.r * n + sp.cur.c : -1;
    if (!cells) { cells = el._cells = []; var q = el.querySelectorAll(".bs-c"); for (i = 0; i < q.length; i++) cells[+q[i].getAttribute("data-r") * n + +q[i].getAttribute("data-c")] = q[i]; }
    (sp.picks || []).forEach(function (p) { pick[p[0] * n + p[1]] = 1; });
    if (sp.prev) sp.prev.cells.forEach(function (p) { prev[p[0] * n + p[1]] = sp.prev.ok ? "ok" : "bad"; });
    (sp.last || []).forEach(function (p) { last[p[0] * n + p[1]] = 1; });
    var occ = sp.ships ? occMap(sp.ships, n) : null;
    for (i = 0; i < n * n; i++) {
      var c = cells[i]; if (!c) continue;
      var v = sp.grid ? sp.grid[i] || 0 : 0, r0 = Math.floor(i / n), c0 = i % n;
      var key = v + "|" + (pick[i] ? 1 : 0) + (cur === i ? 1 : 0) + (prev[i] || "-") + (last[i] ? 1 : 0) + (occ && occ[i] ? 1 : 0) + (sp.interactive ? 1 : 0);
      if (c._k === key) continue;
      c._k = key;
      c.className = "bs-c" + (pick[i] ? " is-pick" : "") + (cur === i ? " is-cur" : "") + (prev[i] ? " is-" + prev[i] : "") + (last[i] ? " is-last" : "") + (occ && occ[i] ? " has-ship" : "");
      c.setAttribute("data-v", v);
      if (c.tagName === "BUTTON") {
        var why = prev[i] === "ok" ? "the ship would lie here" : prev[i] === "bad" ? "the ship cannot lie here" : occ && occ[i] ? "your ship" : pick[i] ? "chosen to fire at" : STATE_WORDS[v] || "";
        c.setAttribute("aria-label", cn(r0, c0) + ", " + why);
      }
    }
    // the ships: one hull each (own fleet, or both fleets once the game is over)
    var hs = sp.ships ? sp.ships.map(function (sh, k) { return sh.id + ":" + sh.cells[0] + ":" + sh.cells.length + ":" + (sh.sunkNow ? 1 : 0); }).join(",") : "";
    if (el._hs !== hs) {
      el._hs = hs; Array.prototype.forEach.call(el.querySelectorAll(".bs-hull"), function (x) { x.remove(); });
      (sp.ships || []).forEach(function (sh) {
        var a = sh.cells[0], b = sh.cells[sh.cells.length - 1], h = a[0] === b[0] && sh.cells.length > 1, x = document.createElement("i");
        x.className = "bs-hull " + (sh.cells.length === 1 || h ? "is-h" : "is-v") + (sh.sunkNow ? " is-sunk" : ""); x.setAttribute("data-ship", sh.id);
        x.style.cssText = "--r:" + a[0] + ";--c:" + a[1] + ";--len:" + sh.cells.length; el.appendChild(x);
      });
    }
    // the names of ships the answers have named as sunk, on the chart they were sunk on (Dec 2026: big enough to read, along the ship, turned for an upright one;
    // a name longer than its ship leans toward the open water at one end; none on the small chart, where a name would cover half the sea: its fleet list names them)
    var mini = el.classList.contains("bs-chart--mini"), ts = mini ? "" : (sp.tags || []).map(function (x) { return x.ship + ":" + x.cells[0] + ":" + tagEnds(x.cells, n, sp.grid); }).join(",");
    if (el._ts !== ts || (ts && el._tcs !== (cells[0] && cells[0].offsetWidth))) {
      el._ts = ts; el._tcs = cells[0] && cells[0].offsetWidth; Array.prototype.forEach.call(el.querySelectorAll(".bs-tag"), function (x) { x.remove(); });
      if (!mini) (sp.tags || []).forEach(function (sh) {
        var e = tagEnds(sh.cells, n, sp.grid), x = document.createElement("span"), o = .7, len = sh.cells.length, cx = o + (e.c0 + e.c1 + 1) / 2, cy = o + (e.r0 + e.r1 + 1) / 2;
        x.className = "bs-tag" + (e.v ? " is-v" : ""); x.setAttribute("data-sunk", sh.ship); x.textContent = sh.name;
        x.style.cssText = "--tx:" + cx + ";--ty:" + cy; el.appendChild(x);
        var cs = cells[0] ? cells[0].offsetWidth : 0, w = cs ? x.offsetWidth / cs : 0, over = (w - len) / 2; if (!w || over <= .05) return;
        var mv = e.free === 2 ? over : e.free === 1 ? -over : 0, lo = o + w / 2, hi = o + n - w / 2;
        if (e.v) cy = Math.max(lo, Math.min(hi, cy + mv)); else cx = Math.max(lo, Math.min(hi, cx + mv));
        x.style.cssText = "--tx:" + cx + ";--ty:" + cy;
      });
    }
  }
  /* a sunk ship's ends: its first and last row and column, upright or not, and which end has open water past it (0 both or neither, 1 before, 2 after) */
  function tagEnds(cells, n, grid) {
    var r0 = n, r1 = -1, c0 = n, c1 = -1; cells.forEach(function (q) { r0 = Math.min(r0, q[0]); r1 = Math.max(r1, q[0]); c0 = Math.min(c0, q[1]); c1 = Math.max(c1, q[1]); });
    var v = r1 > r0, open = function (r, c) { return r >= 0 && c >= 0 && r < n && c < n && !(grid && grid[r * n + c]); };
    var f1 = v ? open(r0 - 1, c0) : open(r0, c0 - 1), f2 = v ? open(r1 + 1, c0) : open(r0, c1 + 1);
    return { r0: r0, r1: r1, c0: c0, c1: c1, v: v, free: f1 === f2 ? 0 : f2 ? 2 : 1, toString: function () { return this.free + (v ? "v" : "h"); } };
  }
  function cellSize(W, H, n, lo, hi) { var k = Math.floor(Math.min(W, H) / (n + .7)); return Math.max(lo || 16, Math.min(hi || 120, k)); }

  var PURE = { LET: LET, cn: cn, plural: plural, copy: copy, esc: esc, pct: pct, ctxOf: ctxOf, sunkRec: sunkRec, pubAfloat: pubAfloat, publicOf: publicOf, applyStep: applyStep, stepsFor: stepsFor, pubDiff: pubDiff,
    viewOf: viewOf, VIEW_KEYS: VIEW_KEYS, shotWords: shotWords, moveWords: moveWords, lineFor: lineFor,
    newPlace: newPlace, preview: preview, tapShip: tapShip, tapCell: tapCell, hover: hover, rotate: rotate, place: place, undo: undo, clear: clear, randomize: randomize, complete: complete, fleetOf: fleetOf,
    placeWords: placeWords, placedCount: placedCount, shipAt: shipAt, pickUp: pickUp, occOf: occOf, nextUnplaced: nextUnplaced, defOf: defOf,
    newFire: newFire, tapFire: tapFire, nudge: nudge, markCur: markCur, clearPicks: clearPicks, fireReady: fireReady, fireMove: fireMove, fireWords: fireWords, isFree: isFree,
    chartHTML: chartHTML, paintChart: paintChart, cellSize: cellSize, occMap: occMap };
  BS.Board = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;
})(typeof window !== "undefined" ? window : globalThis);
