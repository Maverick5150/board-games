/* BATTLESHIP in Party Mode: the phone side (firestick/games/README.md section 17; the TV side is games/battleship.js, which holds the engine and the rules).
   This phone NEVER holds a game: it gets one view, built on the TV from the engine's snapshot for THIS seat (BattleshipParty.phoneView): its own ships,
   the public results of the shots on both grids, and nothing of the other fleet until the game is over. The engine file is loaded here only for its pure
   helpers (shipCells, readFleet, randomFleet, coord); no game is ever created on a phone.
   PLACEMENT (secret, at the same time as the other player): tap a ship in the tray, tap a square for its front end (its left or top end): a preview shows
   where it would lie, in a calm colour when it fits or a warning colour with the reason ("Overlaps the Cruiser", "Off the grid", "Touches another ship");
   Place (or a second tap on the same square) puts it there. Rotate turns the ship, a tap on a placed ship picks it up, Undo takes back the last one, Clear
   all of them, Randomize hides a whole random fleet (every tap a different one, from this seat's own seed). Ready is on only when the whole fleet is legal
   (the engine's own readFleet) and sends ONE place move; then the placed fleet is shown and the phone waits for the other player.
   FIRING: SELECT, THEN CONFIRM. A square is picked by tapping the big TARGET chart (the other player's waters: only public results) or with the four nudge
   arrows; the readout says "Target C-7"; the big Fire button (fixed place) is the only thing that fires. A square already shot cannot be picked and says so.
   Salvo: every tap picks or unpicks a square ("3 of 5 shots chosen"), Mark does the same for the square the arrows are on, Clear starts again, and Fire is on
   only when exactly as many squares are picked as shots are due. A chart of 10 columns on a 360 px phone has cells of 30 px, so a tap never fires: it only
   picks. The answers come back in order, and the other player's shots at you are shown with the ship they hit.
   BattleshipPhone (window.BattleshipPhone, module.exports) holds the pure input state machines the node test checks against the engine. Test hooks: window.__bsph. */
(function (g) {
  "use strict";
  var E = g.Battleship && g.Battleship.Engine;
  if (!E && typeof require === "function") { try { E = require("../../battleship/engine.js"); } catch (e) { E = null; } }
  if (!E) return;

  /* ================= pure helpers: the input state machines (no DOM) ================= */
  var LET = "ABCDEFGHIJ";
  function cn(r, c) { return LET.charAt(r) + "-" + (c + 1); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function mix(a, b) { return E._mix ? E._mix(a, b) : (((a | 0) ^ Math.imul((b | 0) + 1, 0x9e3779b1)) >>> 0); }

  /* ----- placement ----- */
  function optsOf(S) { return { size: S.size, fleet: S.o.fleet, touch: S.o.touch }; }
  function newPlace(view) {
    var S = { size: view.size, o: { fleet: view.o.fleet, touch: view.o.touch }, defs: view.defs.map(function (d) { return { id: d.id, name: d.name, len: d.len }; }), pos: {}, hist: [], sel: null, dir: "h", cur: null, rnd: 0, seed: ((view.mine && view.mine.seed) || 0) >>> 0, last: "" };
    S.defs.forEach(function (d) { S.pos[d.id] = null; });
    S.sel = S.defs[0] ? S.defs[0].id : null;
    return S;
  }
  function defOf(S, id) { for (var i = 0; i < S.defs.length; i++) if (S.defs[i].id === id) return S.defs[i]; return null; }
  function occOf(S) {   // per cell the index+1 of the placed ship on it
    var occ = [], i; for (i = 0; i < S.size * S.size; i++) occ.push(0);
    S.defs.forEach(function (d, k) { var p = S.pos[d.id]; if (!p) return; var cells = E.shipCells(S.size, d.len, p.r, p.c, p.dir); if (cells) cells.forEach(function (ci) { occ[ci] = k + 1; }); });
    return occ;
  }
  function shipAt(S, r, c) { var k = occOf(S)[r * S.size + c]; return k ? S.defs[k - 1].id : null; }
  function nextUnplaced(S) { for (var i = 0; i < S.defs.length; i++) if (!S.pos[S.defs[i].id]) return S.defs[i].id; return null; }
  function placedCount(S) { return S.defs.filter(function (d) { return !!S.pos[d.id]; }).length; }
  /* what would the selected ship do at the cursor: null, or {id, name, r, c, dir, cells (the part on the grid), ok, kind: ok | off | overlap | touch, msg} */
  function preview(S) {
    if (!S.sel || !S.cur) return null;
    var d = defOf(S, S.sel), r = S.cur.r, c = S.cur.c, dir = S.dir, size = S.size, all = E.shipCells(size, d.len, r, c, dir), cells = [], i, occ = occOf(S), res;
    for (i = 0; i < d.len; i++) { var rr = dir === "h" ? r : r + i, cc = dir === "h" ? c + i : c; if (rr < size && cc < size) cells.push([rr, cc]); }
    res = { id: d.id, name: d.name, len: d.len, r: r, c: c, dir: dir, cells: cells, ok: false, kind: "off", msg: "Off the grid" };
    if (!all) return res;
    for (i = 0; i < all.length; i++) if (occ[all[i]]) { res.kind = "overlap"; res.msg = "Overlaps the " + S.defs[occ[all[i]] - 1].name; return res; }
    if (S.o.touch === "no") {
      for (i = 0; i < all.length; i++) {
        var br = Math.floor(all[i] / size), bc = all[i] % size, dr, dc;
        for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) { var xr = br + dr, xc = bc + dc; if ((dr || dc) && xr >= 0 && xc >= 0 && xr < size && xc < size && occ[xr * size + xc]) { res.kind = "touch"; res.msg = "Touches another ship"; return res; } }
      }
    }
    res.ok = true; res.kind = "ok"; res.msg = "The " + d.name + " fits: " + cn(all.length ? Math.floor(all[0] / size) : r, all[0] % size) + " to " + cn(Math.floor(all[all.length - 1] / size), all[all.length - 1] % size);
    return res;
  }
  function pickUp(S, id) {
    var p = S.pos[id]; if (!p) return false;
    S.pos[id] = null; S.hist = S.hist.filter(function (x) { return x !== id; }); S.sel = id; S.dir = p.dir; S.cur = { r: p.r, c: p.c }; return true;
  }
  function tapShip(S, id) {
    if (!defOf(S, id)) return false;
    if (S.pos[id]) return pickUp(S, id);
    S.sel = id; S.cur = null; return true;
  }
  /* a tap on the grid: "pickup" (a placed ship, nothing selected), "preview" (the square is the new front end), "commit" (a second tap on a fitting preview) or "none" */
  function tapCell(S, r, c) {
    if (!S.sel) { var id = shipAt(S, r, c); if (id) { pickUp(S, id); return "pickup"; } return "none"; }
    if (S.cur && S.cur.r === r && S.cur.c === c) { var p = preview(S); if (p && p.ok) { place(S); return "commit"; } return "preview"; }
    S.cur = { r: r, c: c }; return "preview";
  }
  function rotate(S) { S.dir = S.dir === "h" ? "v" : "h"; return preview(S); }
  function place(S) {
    var p = preview(S); if (!p || !p.ok) return false;
    S.pos[p.id] = { r: p.r, c: p.c, dir: p.dir }; S.hist.push(p.id); S.sel = nextUnplaced(S); S.cur = null; return true;
  }
  function undo(S) { var id = S.hist[S.hist.length - 1]; if (!id) return false; S.pos[id] = null; S.hist.pop(); S.sel = id; S.cur = null; return true; }
  function clear(S) { S.defs.forEach(function (d) { S.pos[d.id] = null; }); S.hist = []; S.sel = S.defs[0] ? S.defs[0].id : null; S.cur = null; return true; }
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
    S.sel = null; S.cur = null; return true;
  }
  /* the whole fleet, checked by the engine's own readFleet: {ok, fleet, msg} */
  function complete(S) {
    var fl = fleetOf(S); if (!fl) return { ok: false, fleet: null, msg: "Place all " + S.defs.length + " ships." };
    var rf = E.readFleet(optsOf(S), fl); return { ok: rf.ok, fleet: rf.ok ? fl : null, msg: rf.ok ? "" : rf.msg };
  }
  function placeWords(S) {
    var p = preview(S), left = S.defs.length - placedCount(S);
    if (p) return { kind: p.ok ? "ok" : "bad", msg: p.ok ? p.msg + ". Tap Place, or tap the same square again." : p.msg + ". Tap another square." };
    if (S.sel) { var d = defOf(S, S.sel); return { kind: "info", msg: "Tap a square for the front of the " + d.name + " (" + d.len + " long, its " + (S.dir === "h" ? "left" : "top") + " end)." }; }
    return left ? { kind: "info", msg: "Pick a ship from the tray." } : { kind: "ok", msg: "Your whole fleet is hidden. Press Ready, or tap a ship to move it." };
  }

  /* ----- firing ----- */
  function newFire(view) {
    var size = view.size, shot = view.tgt.slice(), free = 0, i; for (i = 0; i < shot.length; i++) if (!shot[i]) free++;
    var k = view.vid === "salvo" ? Math.max(0, Math.min(view.k || 0, free)) : 1;
    return { size: size, k: k, salvo: view.vid === "salvo", shot: shot, picks: [], cur: null, msg: "" };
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
  /* the next free square from (r0, c0) going (dr, dc): straight along the row or column first (shot squares are skipped); with none that way, on to the next row (Left / Right: reading order) or the
     next column (Up / Down) at its first free square, so that repeated presses of one arrow visit EVERY free square (a square alone in its row and column is still reachable by the arrows) */
  function nextFree(F, r0, c0, dr, dc) {
    var size = F.size, d, r, c;
    for (d = 1; d < size; d++) { r = r0 + d * dr; c = c0 + d * dc; if (r < 0 || c < 0 || r >= size || c >= size) break; if (isFree(F, r, c)) return [r, c]; }
    if (dc) { for (r = r0 + dc; r >= 0 && r < size; r += dc) for (d = 0; d < size; d++) { c = dc > 0 ? d : size - 1 - d; if (isFree(F, r, c)) return [r, c]; } }
    else { for (c = c0 + dr; c >= 0 && c < size; c += dr) for (d = 0; d < size; d++) { r = dr > 0 ? d : size - 1 - d; if (isFree(F, r, c)) return [r, c]; } }
    return null;
  }
  /* the nudge arrows: from the cursor to the next free square in that direction (shot squares are skipped); with no cursor yet, the free square nearest the middle */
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
  function fireMove(F) {
    if (!fireReady(F)) return null;
    if (!F.salvo) return { t: "fire", r: F.picks[0][0], c: F.picks[0][1] };
    return { t: "fire", shots: F.picks.map(function (p) { return [p[0], p[1]]; }) };
  }
  function fireWords(F) {
    var read, btn;
    if (!F.salvo) { read = F.picks.length ? "Target " + cn(F.picks[0][0], F.picks[0][1]) : "No target yet"; btn = F.picks.length ? "Fire at " + cn(F.picks[0][0], F.picks[0][1]) : "Pick a square"; }
    else { read = F.picks.length + " of " + F.k + " shots chosen" + (F.cur ? " · cursor " + cn(F.cur.r, F.cur.c) : ""); btn = fireReady(F) ? "Fire " + F.k + " shots" : "Choose " + F.k + " shots"; }
    return { read: read, btn: btn, can: fireReady(F), msg: F.msg };
  }

  /* ----- what the answers say (from the public last move and this seat's own ships) ----- */
  function ownShipAt(view, r, c) {
    var ships = (view.mine && view.mine.ships) || [], i, j;
    for (i = 0; i < ships.length; i++) for (j = 0; j < ships[i].cells.length; j++) if (ships[i].cells[j][0] === r && ships[i].cells[j][1] === c) return ships[i];
    return null;
  }
  function nameOf(view, i) { var p = (view.pl || [])[i]; return p ? p.n : "Someone"; }
  /* {head, chips:[{t,k}], sunk:[text]} for the last move, or null */
  function answersFor(view) {
    var last = view.last; if (!last || !last.shots || !last.shots.length) return null;
    var me = view.me, chips = [], sunk = [], head, hits = 0;
    if (last.s === me) {
      last.shots.forEach(function (sh) {
        var nmd = sh.ship && view.defs.filter(function (d) { return d.id === sh.ship; })[0], nn = nmd ? nmd.name : "";
        if (sh.res !== "miss") hits++;
        chips.push({ t: cn(sh.r, sh.c) + ": " + (sh.res === "miss" ? "miss" : sh.res === "sunk" ? "hit, sunk!" : "hit" + (nn ? " (" + nn + ")" : "")), k: sh.res });
        if (sh.res === "sunk") sunk.push("You sank the " + nn + "!");
      });
      head = sunk.length ? sunk[0] : last.shots.length === 1 ? chips[0].t : plural(hits, "hit") + " in " + plural(last.shots.length, "shot");
      if (sunk.length > 1) head = sunk.length + " ships sunk!";
    } else {
      var seen = {};
      last.shots.forEach(function (sh) {
        var sp = ownShipAt(view, sh.r, sh.c);
        if (sp) { hits++; chips.push({ t: cn(sh.r, sh.c) + ": hit your " + sp.name, k: "hit" }); if (sp.sunk && !seen[sp.id]) { seen[sp.id] = 1; sunk.push("They sank your " + sp.name + "."); } }
        else chips.push({ t: cn(sh.r, sh.c) + ": miss", k: "miss" });
      });
      head = sunk.length ? sunk[0] : last.shots.length === 1 ? nameOf(view, last.s) + " fired at " + chips[0].t.replace(": ", ": ") : nameOf(view, last.s) + " fired " + last.shots.length + " shots: " + plural(hits, "hit");
      if (sunk.length > 1) head = "They sank " + sunk.length + " of your ships.";
    }
    return { head: head, chips: chips, sunk: sunk, mine: last.s === me };
  }
  var PM = { LET: LET, cn: cn, newPlace: newPlace, preview: preview, tapShip: tapShip, tapCell: tapCell, rotate: rotate, place: place, undo: undo, clear: clear, randomize: randomize, complete: complete, fleetOf: fleetOf,
    placeWords: placeWords, placedCount: placedCount, shipAt: shipAt, pickUp: pickUp, occOf: occOf, newFire: newFire, tapFire: tapFire, nudge: nudge, markCur: markCur, clearPicks: clearPicks, fireReady: fireReady,
    fireMove: fireMove, fireWords: fireWords, answersFor: answersFor, ownShipAt: ownShipAt };
  g.BattleshipPhone = PM;
  if (typeof module !== "undefined" && module.exports) module.exports = PM;

  var PG = g.PartyGames;
  if (!PG || typeof document === "undefined") return;
  var ID = "battleship", curApi = null, sentStep = "", PS = null, FS = null, stepOf = "", bsig = {}, fitT = 0;
  var hooks = g.__bsph = { shows: 0, last: null, sent: [], taps: 0 };
  var live = { asking: false, why: "" };

  function css() {
    if (document.getElementById("bsph-css")) return;
    var st = document.createElement("style"); st.id = "bsph-css";
    st.textContent = [
      ".bsph{--bs-sea:#0b3a30;--bs-hi:#14594a;--bs-line:rgba(142,193,171,.38);--bs-hit:#e6402b;--bs-ring:#f4fbf8;--bs-ok:#8ee0b6;--bs-warn:#ffb15c;width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.5rem;text-align:center;touch-action:manipulation}",
      ".bsph [hidden]{display:none !important}",
      ".bsph-who{display:flex;align-items:center;gap:.65rem;margin:0;text-align:left;height:3.4rem}",
      ".bsph-me{flex:none;width:2.6rem;height:2.6rem;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fff7 0%,var(--mine,#888) 55%,#0006 130%);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1)}",
      ".bsph-who.is-turn .bsph-me{box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 0 0 2px var(--ink-1),0 0 0 4px #fff3d1}",
      ".bsph-who>div:nth-child(2){flex:1;min-width:0}",
      ".bsph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* the y of "Shots away" was cut */
      ".bsph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".bsph-cnt{flex:none;display:grid;gap:.1rem;padding:.3rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:center;min-width:4rem}",
      ".bsph-cnt b{font:400 var(--fs-xl)/1 var(--font-display);color:var(--accent-text,#70ad94);font-variant-numeric:tabular-nums}",
      ".bsph-cnt span{font:var(--fw-caps) var(--fs-micro)/1.2 var(--font-ui);letter-spacing:.05em;text-transform:uppercase;color:var(--text-2)}",
      ".bsph-ev{display:grid;gap:.15rem;min-height:3.6rem;margin:0;padding:.35rem .7rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center}",
      ".bsph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1)}",
      ".bsph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      ".bsph-ev span:empty{display:none}",
      ".bsph-ev.is-hit{box-shadow:inset 0 0 0 2px var(--bs-hit)}.bsph-ev.is-sunk{box-shadow:inset 0 0 0 2px #ffd06a}.bsph-ev.is-miss{box-shadow:inset 0 0 0 2px var(--bs-line)}",
      ".bsph-ans{display:flex;flex-wrap:wrap;gap:.25rem;justify-content:center;margin:.1rem 0 0}",
      ".bsph-ans:empty{display:none}",
      ".bsph-ans i{font-style:normal;padding:.1rem .5rem;border-radius:999px;background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);font:var(--fw-ui-strong) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-1);animation:bsphIn .35s ease-out both}",
      ".bsph-ans i.is-hit,.bsph-ans i.is-sunk{box-shadow:inset 0 0 0 2px var(--bs-hit)}",
      "@keyframes bsphIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}",
      /* the chart */
      ".bsph-board{margin:0 auto;width:100%}",
      ".bsph-grid{position:relative;display:grid;grid-template-columns:.7fr repeat(var(--n),1fr);gap:0;padding:0;border-radius:6px}",
      ".bsph-lab{display:grid;place-items:center;aspect-ratio:auto;min-height:.9rem;font:700 var(--fs-xs)/1 var(--font-ui);color:var(--accent-text,#70ad94)}",
      /* Dec 2026: the coordinates and the small board, 16 px or more */
      ".bsph-lab{font:800 17px/1.15 var(--font-ui);text-shadow:0 0 .08em #000,0 0 .08em #000,0 .05em .1em #000}",
      ".bsph-c{position:relative;display:block;min-width:0;aspect-ratio:1;padding:0;margin:0;border:1px solid var(--bs-line);border-radius:0;background:linear-gradient(135deg,var(--bs-hi),var(--bs-sea) 60%,#062119);color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      ".bsph-c:focus-visible{outline:none;box-shadow:var(--focus-ring);z-index:3}",
      ".bsph-c[disabled]{cursor:default}",
      ".bsph-c i{position:absolute;inset:0;display:block;pointer-events:none}",
      ".bsph-c i::before,.bsph-c i::after{content:'';position:absolute;pointer-events:none}",
      '.bsph-c[data-v="1"] i::before{inset:26%;border-radius:50%;border:max(2px,.14em) solid var(--bs-ring);box-sizing:border-box}',
      '.bsph-c[data-v="2"] i::before,.bsph-c[data-v="3"] i::before{inset:14%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#ffcab8,var(--bs-hit) 52%,#9c1a0e)}',
      '.bsph-c[data-v="2"] i::after,.bsph-c[data-v="3"] i::after{inset:30%;background:linear-gradient(45deg,transparent 40%,#fff 40% 60%,transparent 60%),linear-gradient(-45deg,transparent 40%,#fff 40% 60%,transparent 60%)}',
      '.bsph-c[data-v="3"]{background:#5a1a12}',
      ".bsph-c.has-ship{background:linear-gradient(180deg,#d9e2e6,#8fa3ad);border-color:#1a272e}",
      ".bsph-c.has-ship.is-sunkship{background:linear-gradient(180deg,#9b8f8c,#5d514e)}",
      ".bsph-c.is-pick{box-shadow:inset 0 0 0 3px #fff3c4,0 0 .5rem rgba(255,236,160,.9);z-index:2}",
      ".bsph-c.is-cur{outline:2px dashed #fff3c4;outline-offset:-3px;z-index:2}",
      ".bsph-c.is-new{box-shadow:inset 0 0 0 2px #ffd06a}",
      ".bsph-c.is-ok{background:linear-gradient(180deg,#8ee0b6,#3f9d77);border-color:#0b3a30}",
      ".bsph-c.is-bad{background:linear-gradient(180deg,#ffc58a,#d9742b);border-color:#5a2a08}",
      ".bsph-c.is-bad::after,.bsph-c.is-ok::after{content:'';position:absolute;inset:0}",
      ".bsph-c.is-bad i::before{inset:30%;border-radius:0;background:linear-gradient(45deg,transparent 40%,#3a1604 40% 60%,transparent 60%),linear-gradient(-45deg,transparent 40%,#3a1604 40% 60%,transparent 60%)}",
      ".bsph-c.is-ok i::before{inset:34% 22% 34% 38%;border:0;border-radius:0;background:none;border-left:3px solid #0b3a30;border-bottom:3px solid #0b3a30;transform:rotate(-45deg) scale(.7)}",
      ".bsph-msg{margin:0;min-height:2.6rem;padding:.35rem .6rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1);display:grid;align-items:center}",
      ".bsph-msg.is-ok{box-shadow:inset 0 0 0 2px var(--bs-ok);color:#d5f7e6}",
      ".bsph-msg.is-bad{box-shadow:inset 0 0 0 2px var(--bs-warn);color:#ffe2c2}",
      /* the tray and the buttons: every one at least 44 px */
      ".bsph-tray{display:grid;grid-template-columns:repeat(3,1fr);gap:.3rem}",
      ".bsph-ship{display:grid;gap:.15rem;justify-items:center;align-content:center;min-height:2.9rem;padding:.25rem .3rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-xs)/1.15 var(--font-ui);cursor:pointer}",
      ".bsph-ship span{display:flex;gap:2px}.bsph-ship span i{display:block;width:.7rem;height:.7rem;border-radius:2px;background:#8fa3ad;box-shadow:inset 0 0 0 1px #1a272e}",
      ".bsph-ship.is-sel{box-shadow:inset 0 0 0 3px #fff3c4;background:var(--ink-2)}",
      ".bsph-ship.is-placed{opacity:.72}.bsph-ship.is-placed span i{background:var(--bs-ok)}",
      ".bsph-ship:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".bsph-r2{display:grid;grid-template-columns:1fr 1fr;gap:.35rem}.bsph-r3{display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:.35rem}",
      ".bsph-btn{min-height:2.9rem;padding:.3rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);cursor:pointer}",
      ".bsph-btn[disabled]{opacity:.4;cursor:default}",
      ".bsph-btn:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".bsph-pad{display:grid;grid-template-columns:repeat(4,1fr) 1.5fr;gap:.3rem}",
      ".bsph-arr{min-width:2.9rem;min-height:3rem;font:400 var(--fs-xl)/1 var(--font-display);padding:0}",
      ".bsph-rd{display:grid;grid-template-columns:1fr auto;gap:.35rem;align-items:center}",
      ".bsph-rd p{margin:0;min-height:2.9rem;display:grid;place-items:center;padding:.2rem .5rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--text-1)}",
      ".bsph-rd p.is-bad{box-shadow:inset 0 0 0 2px var(--bs-warn)}",
      ".bsph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:3.6rem;padding:.4rem .75rem;font-size:var(--fs-xl) !important;letter-spacing:.02em}",
      ".bsph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".bsph-go[disabled]{opacity:.45}",
      ".bsph-own{display:grid;grid-template-columns:10.5rem 1fr;gap:.6rem;align-items:center;text-align:left}",
      ".bsph-mini .bsph-grid{grid-template-columns:repeat(var(--n),1fr)}.bsph-mini .bsph-lab{display:none}",
      ".bsph-mini .bsph-c{cursor:default;border-width:.5px}",
      ".bsph-mini .bsph-c.is-sunkship i::before{inset:14%;border-radius:50%;background:none}",
      ".bsph-info{margin:0;font:var(--fw-ui) 16px/1.4 var(--font-ui);color:var(--text-2)}",
      ".bsph-info b{color:var(--text-1);font-weight:var(--fw-ui-strong)}",
      ".bsph-ovr{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}",
      ".bsph-ovr h2{margin:0 0 .2rem;font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--text-1)}",
      ".bsph-ovr p{margin:.2rem 0 0;font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2)}",
      ".bsph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      /* a short phone (360 x 640): while the fleet is placed the rules box and the footer repeat what the tray says, so they step aside and the stack is tighter */
      "@media (max-height:720px){.bsph{gap:.35rem}.bsph[data-mode=\"place\"] .bsph-ev,.bsph[data-mode=\"place\"] .bsph-foot{display:none}.bsph[data-mode=\"place\"] .bsph-who{height:2.8rem}.bsph[data-mode=\"place\"] .bsph-who p{display:none}.bsph[data-mode=\"place\"] .bsph-me{width:2.2rem;height:2.2rem}}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function $(id) { return document.getElementById(id); }
  function skeleton(api) {
    return '<div class="pgph bsph" id="bsRoot"><div id="bsAfk"></div>' +
      '<div class="bsph-who" id="bsWho"><span class="bsph-me" id="bsMe" aria-hidden="true"></span><div><h1 id="bsTitle"></h1><p id="bsSub"></p></div><div class="bsph-cnt"><b id="bsCnt">0</b><span id="bsCntL">afloat</span></div></div>' +
      '<div class="bsph-ev" id="bsEv" role="status" aria-live="polite"><b id="bsEvT"></b><span id="bsEvS"></span><div class="bsph-ans" id="bsAns"></div></div>' +
      '<section id="bsPlace" hidden><div class="bsph-board" id="bsPB"></div><p class="bsph-msg" id="bsPMsg" role="status"></p><div class="bsph-tray" id="bsTray"></div>' +
      '<div class="bsph-r2"><button type="button" class="bsph-btn" id="bsRot">Rotate</button><button type="button" class="bsph-btn" id="bsPut">Place</button></div>' +
      '<div class="bsph-r3"><button type="button" class="bsph-btn" id="bsUndo">Undo</button><button type="button" class="bsph-btn" id="bsClear">Clear</button><button type="button" class="bsph-btn" id="bsRnd">Randomize</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat bsph-go" data-seat="' + (api.seat() || 1) + '" id="bsReadyBtn" disabled>Ready<small>Place every ship first</small></button></section>' +
      '<section id="bsFire" hidden><div class="bsph-board" id="bsTB"></div><div class="bsph-rd"><p id="bsRead" role="status"></p><button type="button" class="bsph-btn" id="bsClr">Clear</button></div>' +
      '<div class="bsph-pad"><button type="button" class="bsph-btn bsph-arr" id="bsL" aria-label="One square left">&#9664;</button><button type="button" class="bsph-btn bsph-arr" id="bsU" aria-label="One square up">&#9650;</button><button type="button" class="bsph-btn bsph-arr" id="bsD" aria-label="One square down">&#9660;</button><button type="button" class="bsph-btn bsph-arr" id="bsR" aria-label="One square right">&#9654;</button><button type="button" class="bsph-btn" id="bsMark">Mark</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat bsph-go" data-seat="' + (api.seat() || 1) + '" id="bsGo" disabled>Fire<small>Wait for your turn</small></button>' +
      '<div class="bsph-own"><div class="bsph-board bsph-mini" id="bsOwn"></div><p class="bsph-info" id="bsInfo"></p></div></section>' +
      '<section id="bsOver" hidden><div class="bsph-ovr"><div><h2 id="bsOvA"></h2><div class="bsph-board bsph-mini" id="bsOvBA"></div><p id="bsOvPA"></p></div><div><h2 id="bsOvB"></h2><div class="bsph-board bsph-mini" id="bsOvBB"></div><p id="bsOvPB"></p></div></div></section>' +
      '<p class="bsph-foot" id="bsFoot"></p></div>';
  }
  function gridHTML(size, cellFn, cls) {
    var h = '<div class="bsph-grid ' + (cls || "") + '" style="--n:' + size + '" role="group"><span class="bsph-lab"></span>', r, c;
    for (c = 0; c < size; c++) h += '<span class="bsph-lab" aria-hidden="true">' + (c + 1) + "</span>";
    for (r = 0; r < size; r++) { h += '<span class="bsph-lab" aria-hidden="true">' + LET.charAt(r) + "</span>"; for (c = 0; c < size; c++) h += cellFn(r, c); }
    return h + "</div>";
  }
  function miniHTML(size, cellFn) {
    var h = '<div class="bsph-grid" style="--n:' + size + '" role="img" aria-label="Small chart">', r, c;
    for (r = 0; r < size; r++) for (c = 0; c < size; c++) h += cellFn(r, c);
    return h + "</div>";
  }
  function cell(r, c, cls, v, label, btn) {
    return '<' + (btn ? 'button type="button"' : "div") + ' class="bsph-c' + (cls ? " " + cls : "") + '" data-r="' + r + '" data-c="' + c + '" data-v="' + (v || 0) + '" aria-label="' + esc(label) + '"><i></i></' + (btn ? "button" : "div") + ">";
  }
  /* ----- painting ----- */
  function shipCellsMap(ships) { var m = {}; (ships || []).forEach(function (sh) { sh.cells.forEach(function (q) { m[q[0] * 100 + q[1]] = sh; }); }); return m; }
  function hulls(el, list) { var P = window.BattleshipPhoto; if (P && P.on()) P.hulls(el, list); }   /* the photograph look: a ship is one picture, not squares */
  function paintPlace(st, asking, locked) {
    var S = PS, size = st.size, pv = asking ? PM.preview(S) : null, ghost = {};
    if (pv) pv.cells.forEach(function (q) { ghost[q[0] * 100 + q[1]] = pv.ok ? "is-ok" : "is-bad"; });
    var occ = PM.occOf(S), sig = JSON.stringify([size, S.pos, S.sel, S.cur, S.dir, pv && pv.ok, locked, locked ? st.mine.ships.map(function (x) { return [x.r, x.c, x.dir, x.hits.length]; }) : 0]);
    if (bsig.pb !== sig) {
      bsig.pb = sig;
      var mineMap = locked ? shipCellsMap(st.mine.ships) : null;
      var html = gridHTML(size, function (r, c) {
        var cls = "", lab = cn(r, c);
        if (locked) { var sh = mineMap[r * 100 + c]; if (sh) { cls = "has-ship" + (sh.sunk ? " is-sunkship" : ""); lab += ", your " + sh.name; } }
        else { var k = occ[r * size + c]; if (k) { cls = "has-ship"; lab += ", your " + S.defs[k - 1].name; } }
        var gh = ghost[r * 100 + c]; if (gh) cls += " " + gh;
        return cell(r, c, cls, 0, lab, !locked);
      });
      var el = $("bsPB"); el.innerHTML = html; el._h = html;
      hulls(el, locked ? st.mine.ships : S.defs.filter(function (d) { return S.pos[d.id]; }).map(function (d) { var p = S.pos[d.id]; return { id: d.id, len: d.len, r: p.r, c: p.c, dir: p.dir }; }));
    }
    var w = PM.placeWords(S); var m = $("bsPMsg"); if (m) { m.className = "bsph-msg is-" + (asking ? w.kind : "info"); setText("bsPMsg", asking ? w.msg : ""); }
    var tray = S.defs.map(function (d) {
      var boxes = ""; for (var q = 0; q < d.len; q++) boxes += "<i></i>";
      return '<button type="button" class="bsph-ship' + (S.sel === d.id ? " is-sel" : "") + (S.pos[d.id] ? " is-placed" : "") + '" data-ship="' + d.id + '" aria-pressed="' + (S.sel === d.id) + '"' + (asking ? "" : " disabled") + ">" + esc(d.name) + "<span>" + boxes + "</span></button>";
    }).join("");
    setHTML("bsTray", tray);
    var comp = PM.complete(S), ready = $("bsReadyBtn");
    $("bsRot").disabled = !(asking && S.sel); $("bsPut").disabled = !(asking && pv && pv.ok); $("bsUndo").disabled = !(asking && S.hist.length); $("bsClear").disabled = !(asking && PM.placedCount(S)); $("bsRnd").disabled = !asking;
    if (ready) { ready.disabled = !(asking && comp.ok); var sm = ready.querySelector("small"); if (sm) sm.textContent = asking ? (comp.ok ? "Hide the fleet and wait" : comp.msg) : (locked ? "Fleet sent" : ""); }
    var rot = $("bsRot"); rot.textContent = S.dir === "h" ? "Rotate (across)" : "Rotate (down)";
  }
  function paintFire(st, asking) {
    var F = FS, size = st.size, picked = {}, sig, last = st.last && st.last.s === st.me ? st.last.shots : [], isNew = {};
    F.picks.forEach(function (p) { picked[p[0] * 100 + p[1]] = 1; }); last.forEach(function (x) { isNew[x.r * 100 + x.c] = 1; });
    sig = JSON.stringify([size, st.tgt, F.picks, F.cur, asking, last.length]);
    if (bsig.tb !== sig) {
      bsig.tb = sig;
      var html = gridHTML(size, function (r, c) {
        var v = st.tgt[r * size + c], cls = (picked[r * 100 + c] ? "is-pick" : "") + (F.cur && F.cur.r === r && F.cur.c === c ? " is-cur" : "") + (isNew[r * 100 + c] ? " is-new" : "");
        var lab = cn(r, c) + (v === 1 ? ", miss" : v >= 2 ? ", hit" : picked[r * 100 + c] ? ", chosen" : "");
        return cell(r, c, cls, v, lab, true);
      });
      var el = $("bsTB"); el.innerHTML = html; el._h = html;
    }
    var wd = PM.fireWords(F), rd = $("bsRead");
    if (rd) { rd.className = F.msg ? "is-bad" : ""; setText("bsRead", F.msg || wd.read); }
    $("bsClr").disabled = !(asking && (F.picks.length || F.cur));
    ["bsL", "bsU", "bsD", "bsR"].forEach(function (id) { $(id).disabled = !asking; });
    var mk = $("bsMark"); mk.hidden = !F.salvo; mk.disabled = !(asking && F.salvo);
    var go = $("bsGo"); go.disabled = !(asking && wd.can);
    go.firstChild.nodeValue = asking ? wd.btn : "Fire";
    var sm = go.querySelector("small"); if (sm) sm.textContent = asking ? (wd.can ? (F.salvo ? "All shots are called together" : "Calls the shot") : (F.salvo ? "Pick exactly " + F.k : "Pick a square on the chart")) : live.why;
    // your own fleet, small
    var ships = st.mine.ships || [], map = shipCellsMap(ships), osig = JSON.stringify([size, st.own, ships.map(function (x) { return [x.r, x.c, x.dir, x.sunk]; })]);
    if (bsig.own !== osig) {
      bsig.own = osig;
      var oh = miniHTML(size, function (r, c) { var sh = map[r * 100 + c], v = st.own[r * size + c]; return cell(r, c, sh ? "has-ship" + (sh.sunk ? " is-sunkship" : "") : "", v, cn(r, c) + (sh ? ", your " + sh.name : "") + (v === 1 ? ", they missed" : v >= 2 ? ", hit" : ""), false); });
      var oe = $("bsOwn"); oe.innerHTML = oh; oe._h = oh; hulls(oe, ships);
    }
    var def = st.defs.length, hide = st.o.announce === "plain";
    var foeLine = hide ? (st.vid === "salvo" && st.foe.afloat >= 0 ? "Their volley: " + plural(st.foe.afloat, "shot") : "not announced") : st.foe.afloat + " of " + def;
    setHTML("bsInfo", "Your fleet<br>Ships afloat: <b>" + st.mine.afloat + " of " + def + "</b><br>Theirs: <b>" + esc(foeLine) + "</b>" + (st.vid === "salvo" && st.cur === st.me ? "<br>Your volley: <b>" + plural(st.k, "shot") + "</b>" : ""));
  }
  function paintOver(st) {
    var size = st.size, rows = st.rows || [];
    [0, 1].forEach(function (t) {
      var fl = (st.fleets || [])[t] || [], map = shipCellsMap(fl), grid = t === st.me ? st.own : st.tgt;
      var h = miniHTML(size, function (r, c) { var sh = map[r * 100 + c], v = grid[r * size + c]; return cell(r, c, sh ? "has-ship" + (sh.sunk ? " is-sunkship" : "") : "", v, cn(r, c) + (sh ? ", " + sh.name : ""), false); });
      var bd = $(t === 0 ? "bsOvBA" : "bsOvBB"); if (bd && bd._h !== h) { bd._h = h; bd.innerHTML = h; hulls(bd, fl); }
      var who = t === st.me ? "Your fleet" : nameOf(st, t) + "'s fleet", r0 = rows.filter(function (x) { return x.s === t; })[0];
      setText(t === 0 ? "bsOvA" : "bsOvB", who);
      setText(t === 0 ? "bsOvPA" : "bsOvPB", r0 ? r0.shots + " shots, " + r0.hits + " hits, " + plural(r0.afloat, "ship") + " left" : "");
    });
  }
  /* the big button must always be on the screen: when the stack is taller than the phone (the host's bars, the away box, a short phone), the target chart gets
     narrower (down to 14.5 rem) and the controls keep their size; room again = the chart grows back */
  function fit() {
    var root = $("bsRoot"); if (!root || !root.offsetParent) return;
    var board = st_mode === "place" ? $("bsPB") : st_mode === "fire" ? $("bsTB") : null, btn = st_mode === "place" ? $("bsReadyBtn") : st_mode === "fire" ? $("bsGo") : null;
    if (!board || !btn || !board.offsetParent) return;
    var margin = 12, doc = function () { return btn.getBoundingClientRect().bottom + (window.pageYOffset || 0) + margin - window.innerHeight; };
    if (board.style.maxWidth) { board.style.maxWidth = ""; board.style.marginLeft = ""; board.style.marginRight = ""; }
    var over = doc(); if (over <= 0) return;
    var w0 = board.offsetWidth, h0 = board.offsetHeight; if (!w0 || !h0) return;
    var nw = Math.max(232, Math.floor(w0 - over * w0 / h0));
    if (nw < w0) { board.style.maxWidth = nw + "px"; board.style.marginLeft = "auto"; board.style.marginRight = "auto"; }
  }
  var st_mode = "";
  function sendHook(m, st) { hooks.sent.push({ m: m, step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift(); }
  function send(m, st) {
    var api = curApi; if (!api || !api.act("move", m)) return false;
    sentStep = st.step; sendHook(m, st); live.asking = false; live.why = "Sent"; repaint(); return true;
  }
  function repaint() { var st = hooks.last; if (st) draw(st); }
  function onTapPlace(t) {
    var st = hooks.last; if (!st || !live.asking || st.ph !== "place" || !PS) return;
    var b;
    if ((b = t.closest("#bsPB .bsph-c"))) { PM.tapCell(PS, +b.getAttribute("data-r"), +b.getAttribute("data-c")); hooks.taps++; repaint(); return; }
    if ((b = t.closest(".bsph-ship"))) { PM.tapShip(PS, b.getAttribute("data-ship")); repaint(); return; }
    if (t.closest("#bsRot")) { PM.rotate(PS); repaint(); return; }
    if (t.closest("#bsPut")) { PM.place(PS); repaint(); return; }
    if (t.closest("#bsUndo")) { PM.undo(PS); repaint(); return; }
    if (t.closest("#bsClear")) { PM.clear(PS); repaint(); return; }
    if (t.closest("#bsRnd")) { PM.randomize(PS); repaint(); return; }
    if (t.closest("#bsReadyBtn")) { var cp = PM.complete(PS); if (cp.ok) send({ t: "place", fleet: cp.fleet }, st); return; }
  }
  function onTapFire(t) {
    var st = hooks.last; if (!st || !live.asking || st.ph !== "fire" || !FS) return;
    var b;
    if ((b = t.closest("#bsTB .bsph-c"))) { PM.tapFire(FS, +b.getAttribute("data-r"), +b.getAttribute("data-c")); hooks.taps++; repaint(); return; }
    if (t.closest("#bsL")) { PM.nudge(FS, 0, -1); repaint(); return; }
    if (t.closest("#bsR")) { PM.nudge(FS, 0, 1); repaint(); return; }
    if (t.closest("#bsU")) { PM.nudge(FS, -1, 0); repaint(); return; }
    if (t.closest("#bsD")) { PM.nudge(FS, 1, 0); repaint(); return; }
    if (t.closest("#bsMark")) { PM.markCur(FS); repaint(); return; }
    if (t.closest("#bsClr")) { PM.clearPicks(FS); repaint(); return; }
    if (t.closest("#bsGo")) { var m = PM.fireMove(FS); if (m) send(m, st); return; }
  }
  function bind(api) {
    var m = api.main; if (!m || m.__bsBound) return; m.__bsBound = true;
    window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit);
    if (!fitT) fitT = setInterval(fit, 700);   // the host's bars come and go outside this view
    m.addEventListener("click", function (e) { var t = e.target && e.target.closest ? e.target : null; if (!t) return; onTapPlace(t); onTapFire(t); });
  }
  hooks.fleetOf = function () { return PS ? PM.fleetOf(PS) : null; };
  hooks.state = function () { return { asking: live.asking, mode: st_mode, step: hooks.last && hooks.last.step, sent: sentStep, place: PS && { pos: PS.pos, sel: PS.sel, cur: PS.cur, dir: PS.dir, rnd: PS.rnd }, fire: FS && { picks: FS.picks, cur: FS.cur, k: FS.k, msg: FS.msg } }; };
  hooks.cells = function (id) { var out = [], els = document.querySelectorAll("#" + id + " .bsph-c"); for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); out.push({ r: +els[i].getAttribute("data-r"), c: +els[i].getAttribute("data-c"), x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }); } return out; };

  function draw(st) {
    var me = st.me, api = curApi, A = api && api.ask && api.ask.st ? api.ask : null;
    var over = !!st.over, mode = over ? "over" : st.ph === "place" ? "place" : "fire";
    var asking = !st.afk && !over && !!api && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step && (mode === "place" ? !st.mine.placed : st.cur === me);
    live.asking = asking;
    live.why = st.afk ? "The computer is playing for you" : over ? "The game is over" : mode === "place" ? (st.mine.placed ? "Fleet sent" : "Wait a moment…") : st.cur === me ? (sentStep === st.step ? "Shots away" : "Wait a moment…") : "Wait for your turn";
    if (stepOf !== st.step) {   // a new ask or a new turn: what was picked on this phone belongs to the old one and is forgotten
      stepOf = st.step;
      if (mode === "place") PS = PM.newPlace(st); else PS = null;
      if (mode === "fire") FS = PM.newFire(st); else FS = null;
      bsig = {};
    } else if (mode === "place" && !PS) { PS = PM.newPlace(st); bsig = {}; }
    else if (mode === "fire" && !FS) { FS = PM.newFire(st); bsig = {}; }
    st_mode = mode;
    var root = $("bsRoot"); root.style.setProperty("--mine", (st.pl[me] || {}).hex || "#888"); root.setAttribute("data-mode", mode);
    $("bsPlace").hidden = mode !== "place"; $("bsFire").hidden = mode !== "fire"; $("bsOver").hidden = mode !== "over";
    var foe = 1 - me, title, sub, isMe = st.cur === me;
    if (over) { title = st.winner === me ? "You win!" : st.winner >= 0 ? nameOf(st, st.winner) + " wins" : "Game over"; sub = st.winner === me ? "You sank every ship of " + nameOf(st, foe) + "'s fleet." : "Every ship of your fleet is sunk."; }
    else if (mode === "place") {
      if (st.mine.placed) { title = "Fleet hidden"; var oth = st.pl[foe] && st.pl[foe].placed; sub = oth ? "Both fleets are ready." : "Waiting for the other player (" + nameOf(st, foe) + ")."; }
      else { title = "Place your fleet"; sub = asking ? "Hide your ships in secret, then press Ready." : "Wait a moment…"; }
    } else if (asking) { title = st.again ? "Fire again!" : "Your turn"; sub = st.vid === "salvo" ? "Pick " + st.k + " shots, then press Fire." : "Pick a square, then press Fire."; }
    else if (isMe) { title = sentStep === st.step ? "Shots away" : "Your turn"; sub = sentStep === st.step ? "Watch the TV for the answers." : st.busy ? "The TV is still showing the last answer." : "One moment…"; }
    else { title = "Waiting for " + nameOf(st, st.cur); sub = st.pl && st.pl[st.cur] && st.pl[st.cur].cpu ? "The computer is aiming." : st.pl && st.pl[st.cur] && st.pl[st.cur].away ? "Away: the computer plays." : "Watch the TV."; }
    $("bsWho").classList.toggle("is-turn", asking);
    setText("bsTitle", title); setText("bsSub", sub);
    if (mode === "place") { setText("bsCnt", (st.mine.placed ? st.defs.length : PS ? PM.placedCount(PS) : 0) + "/" + st.defs.length); setText("bsCntL", "placed"); } else { setText("bsCnt", String(st.mine.afloat)); setText("bsCntL", "afloat"); }
    setHTML("bsAfk", st.afk && api ? api.afkHTML("bsTake") : "");
    var tk = $("bsTake"); if (tk && api) tk.onclick = function () { api.take(); tk.disabled = true; };
    // the box under the title: the last answers (in order), or what to do
    var ev = $("bsEv"), ans = PM.answersFor(st), kind = ans && ans.sunk.length ? "sunk" : ans && ans.chips.some(function (c) { return c.k !== "miss"; }) ? "hit" : ans ? "miss" : "";
    if (over) { ev.className = "bsph-ev is-sunk"; setText("bsEvT", st.winner === me ? "Victory" : "Defeat"); setText("bsEvS", "Both fleets are shown below."); setHTML("bsAns", ""); }
    else if (mode === "place") { ev.className = "bsph-ev"; setText("bsEvT", st.vid === "salvo" ? "Salvo" : "Classic"); setText("bsEvS", "Ships: " + st.defs.map(function (d) { return d.name + " " + d.len; }).join(", ") + (st.o.touch === "no" ? ". Ships may not touch." : "")); setHTML("bsAns", ""); }
    else if (ans) {
      ev.className = "bsph-ev is-" + kind; setText("bsEvT", ans.head); setText("bsEvS", ans.sunk.length > 1 || (ans.sunk.length === 1 && ans.head !== ans.sunk[0]) ? ans.sunk.join(" ") : "");
      setHTML("bsAns", ans.chips.length > 1 ? ans.chips.map(function (c) { return '<i class="is-' + c.k + '">' + esc(c.t) + "</i>"; }).join("") : "");
    } else { ev.className = "bsph-ev"; setText("bsEvT", nameOf(st, st.first) + " fires first"); setText("bsEvS", "Both fleets are hidden."); setHTML("bsAns", ""); }
    if (mode === "place") paintPlace(st, asking, !!st.mine.placed);
    else if (mode === "fire") paintFire(st, asking);
    else paintOver(st);
    setText("bsFoot", (st.vid === "salvo" ? "Salvo" : "Classic") + " · " + st.size + " x " + st.size + " · " + plural(st.defs.length, "ship") + (st.o.touch === "no" ? " · no touching" : "") + (st.o.announce === "plain" ? " · hit or miss only" : st.o.announce === "named" ? " · hits name the ship" : ""));
    fit();
  }
  PG.definePhone(ID, {
    show: function (st, ask, api) { if (window.BattleshipPhoto && window.BattleshipPhoto.on() && window.BGPhoto.cur !== "battleship") window.BattleshipPhoto.page("ph");
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.size || !st.mine) return;
      hooks.shows++; hooks.last = st;
      var root = $("bsRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); bsig = {}; stepOf = ""; }
      draw(st);
    },
    reset: function () { if (window.BGPhoto && window.BGPhoto.cur === "battleship") window.BGPhoto.page(null); sentStep = ""; PS = null; FS = null; stepOf = ""; bsig = {}; live = { asking: false, why: "" }; st_mode = ""; }
  });
})(typeof window !== "undefined" ? window : globalThis);
