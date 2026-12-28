/* CHECKERS in Party Mode: the phone side (firestick/games/README.md; the TV side is games/checkers.js, which holds the engine and the rules).
   SELECT, THEN CONFIRM. Tap one of YOUR pieces that can move: it lights up and the squares it can go to light up (and the same on the TV). Tap a lit square
   to put the piece there; a chain of jumps is built one landing square at a time, and after every tap only the squares that can come next are lit (when
   there is only one way on, the page follows it by itself, but still waits for you). Only the one big Move button plays the move. Tapping the piece's
   current square, or Undo step, backs up one step; Cancel clears the whole thing. Opponent squares and pieces that cannot move cannot be selected; when a
   jump is compulsory only the pieces that can jump light up and the page says so. A wrong tap costs a game, so one tap never plays unless the player switches "Tap once to move" on in the phone's Settings.
   THE BOARD is drawn from this phone's own colour: your pieces at the bottom (the Dark seat sees the board turned 180 degrees); the TV always shows Light at
   the bottom. The phone has no rules: the TV sends the legal paths with their notation, takes the answer {path} and checks it with the engine's apply(),
   whose message comes back when it refuses ("You must take the most pieces you can.").
   The pure input state machine (CheckersPhone: cellOf, movable, nextSquares, tap, undo, cancel, complete, jumped, moveText) is exported for the node test,
   which runs it against the engine. Text >= 12 px, targets >= 44 px (the board bleeds to the screen edges on a phone: 45 px squares at 360 px).
   BIG BOARDS: the board size comes from the snapshot (st.W: 8, 10 or 12), never from a constant; the CSS grid is set inline from it. International (10 x 10) and Canadian (12 x 12) squares are 39 px
   and 30 px on a 390 / 360 px phone, under 44: a finger on a square that is no target picks the NEAREST pickable square whose centre is within 44 px (mouse stays exact; the squares that can
   come next first, then another piece to pick up), and the line under the board names the lit squares. The TV sends every ROUTE of a move (st.lg), so a chain is built square by square any way round.
   Test hooks: window.__ckph. */
(function (g) {
  "use strict";
  /* ================= pure helpers (no DOM) ================= */
  var W = 8, LET = "abcdefghijkl", GEOS = {};
  /* the dark squares of a w x w board in the engine's order (rank 1 first, a1 = square 0), numbered from 0; built once per size */
  function geo(w) {
    w = w || 8; var g = GEOS[w]; if (g) return g;
    g = GEOS[w] = { W: w, N: w * w / 2, X: [], Y: [], NAMES: [], AT: [] };
    var i, sq = 0, row, j, r;
    for (i = 0; i < w * w; i++) g.AT[i] = -1;
    for (row = 0; row < w; row++) { r = w - 1 - row; for (j = 0; j < w / 2; j++) { g.X[sq] = 2 * j + (r % 2); g.Y[sq] = r; g.NAMES.push(LET.charAt(g.X[sq]) + (r + 1)); g.AT[r * w + g.X[sq]] = sq; sq++; } }
    return g;
  }
  function wOf(b) { return Math.round(Math.sqrt(b.length * 2)); }   // 32 squares = 8, 50 = 10, 72 = 12
  var G8 = geo(8), X = G8.X, Y = G8.Y, NAMES = G8.NAMES, AT = G8.AT;
  function colOf(p) { return (p - 1) & 1; }
  /* where square sq is drawn: rot 0 = Light at the bottom, rot 1 = turned 180 degrees (the Dark seat) */
  function cellOf(sq, rot, w) { w = w || 8; var g = geo(w), c = g.X[sq], r = g.Y[sq]; return rot ? { c: w - 1 - c, r: r } : { c: c, r: w - 1 - r }; }
  function sqAtCell(c, r, rot, w) { w = w || 8; var g = geo(w), x = rot ? w - 1 - c : c, y = rot ? r : w - 1 - r; return (x + y) % 2 === 0 ? g.AT[y * w + x] : -1; }
  function samePath(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function startsWith(p, pre) { if (p.length < pre.length) return false; for (var i = 0; i < pre.length; i++) if (p[i] !== pre[i]) return false; return true; }
  /* L = the legal paths, plain arrays of squares */
  function movable(L) { var out = [], i; for (i = 0; i < L.length; i++) if (out.indexOf(L[i][0]) < 0) out.push(L[i][0]); return out; }
  function nextSquares(L, prefix) {
    var out = [], done = false, i, p;
    for (i = 0; i < L.length; i++) {
      p = L[i]; if (p.length < prefix.length || !startsWith(p, prefix)) continue;
      if (p.length === prefix.length) done = true; else if (out.indexOf(p[prefix.length]) < 0) out.push(p[prefix.length]);
    }
    return { next: out, done: done };
  }
  /* the input state: {path, hist}. hist = the length of the path before each tap (Undo step goes back through it) */
  function fresh() { return { path: [], hist: [] }; }
  function tap(L, S, sq) {
    var P = S.path;
    if (!P.length) { if (movable(L).indexOf(sq) >= 0) return { S: { path: [sq], hist: [0] }, did: "select" }; return { S: S, did: "none" }; }
    var nx = nextSquares(L, P);
    if (nx.next.indexOf(sq) >= 0) {
      var path = P.concat([sq]), hist = S.hist.concat([P.length]), guard = 0, n2;
      while (guard++ < 60) { n2 = nextSquares(L, path); if (!n2.done && n2.next.length === 1) path = path.concat(n2.next); else break; }   // a forced leg: only one way on
      return { S: { path: path, hist: hist }, did: path.length > P.length + 1 ? "forced" : "extend" };
    }
    if (sq === P[P.length - 1]) return { S: undo(S), did: "back" };
    if (movable(L).indexOf(sq) >= 0) return { S: { path: [sq], hist: [0] }, did: "switch" };
    return { S: S, did: "none" };
  }
  function undo(S) { if (!S.path.length) return S; var h = S.hist[S.hist.length - 1] || 0; return { path: S.path.slice(0, h), hist: S.hist.slice(0, -1) }; }
  function cancel() { return fresh(); }
  function complete(L, S) { return S.path.length >= 2 && nextSquares(L, S.path).done; }
  /* the notation of a (partial) path: numbers 9-14, 22x15x8 in English, algebraic c3-d4, c3:e5 in Russian and Brazilian */
  function moveText(vid, path, cap) {
    var letters = vid === "russian" || vid === "brazilian", i, a = [];   // International and Canadian are numbered like English (1-50, 1-72)
    for (i = 0; i < path.length; i++) a.push(letters ? NAMES[path[i]] : String(path[i] + 1));
    return a.join(cap ? (letters ? ":" : "x") : "-");
  }
  /* the squares of the enemy pieces a path jumps over (from the board b before the move, for the piece on path[0]) */
  function jumped(b, path) {
    var w = wOf(b), g = geo(w), gx = g.X, gy = g.Y, ga = g.AT, out = [], p0 = b[path[0]], me = colOf(p0), i, a, z, dx, dy, x, y, t;
    for (i = 0; i + 1 < path.length; i++) {
      a = path[i]; z = path[i + 1]; dx = gx[z] > gx[a] ? 1 : -1; dy = gy[z] > gy[a] ? 1 : -1; x = gx[a] + dx; y = gy[a] + dy;
      while (!(x === gx[z] && y === gy[z])) { t = ga[y * w + x]; if (t >= 0 && b[t] && colOf(b[t]) !== me && out.indexOf(t) < 0) out.push(t); x += dx; y += dy; }
    }
    return out;
  }
  var PURE = { W: W, X: X, Y: Y, NAMES: NAMES, AT: AT, geo: geo, wOf: wOf, cellOf: cellOf, sqAtCell: sqAtCell, movable: movable, nextSquares: nextSquares, fresh: fresh, tap: tap, undo: undo, cancel: cancel, complete: complete, moveText: moveText, jumped: jumped, samePath: samePath, startsWith: startsWith };
  g.CheckersPhone = PURE;
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;

  var PG = g.PartyGames; if (!PG || typeof document === "undefined") return;
  var ID = "checkers", curApi = null, hvSeq = 0, sentStep = "", S = fresh(), selStep = "", bsig = "", note = "", noteT = 0, ptype = "mouse";
  var hooks = g.__ckph = { shows: 0, last: null, sent: [], hv: [], taps: 0 };
  var live = { asking: false, why: "" };
  var WHY = { captured: "Every piece was captured.", blocked: "The other player could not move.", repeat: "The same position came up three times.", moves40: "40 moves each with no man advanced and no piece taken.", kings: "15 moves each with only kings moving.", lone: "A lone king was not caught in 15 moves.", road: "A lone king on the main road was not caught in 5 moves.", balance: "The pieces have not changed for too long.", cap: "The move limit was reached.", stuck: "A blocked player draws (house rule)." };
  function css() {
    if (document.getElementById("ckph-css")) return;
    var st = document.createElement("style"); st.id = "ckph-css";
    var PB = g.BGPhoto ? g.BGPhoto.base + "checkers/" : "";
    st.textContent = [
      ".ckph{--ck-lt:#dccfa6;--ck-dk:#5b4222;--ck-dk2:#4a341a;--ck-l:#f4ecd2;--ck-lr:#a99a6e;--ck-d:#b8232f;--ck-dr:#f2d9d0;width:100%;max-width:26rem;margin:0 auto;display:grid;gap:.5rem;text-align:center;touch-action:manipulation}",
      ".ckph.ck-black{--ck-d:#2c2c34;--ck-dr:#d5d8e0}",
      ".ckph-who{display:flex;align-items:center;gap:.6rem;margin:0;text-align:left;height:3.5rem}",   /* fixed heights: nothing above the board may move it */
      ".ckph-me{flex:none;position:relative;width:2.9rem;height:2.9rem;border-radius:50%;padding:.2rem;box-sizing:border-box;box-shadow:0 0 0 .2rem var(--mine,#888)}",
      ".ckph-who.is-turn .ckph-me{box-shadow:0 0 0 .2rem var(--mine,#888),0 0 0 .4rem #fff3d1}",
      ".ckph-who > div:nth-child(2){flex:1;min-width:0}",
      ".ckph-who h1{margin:0;font:400 var(--fs-xl)/1.1 var(--font-display);color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-bottom:.16em;margin-bottom:-.16em}",   /* room for the tails of g p y inside the clip */
      ".ckph-who p{margin:.15rem 0 0;font:var(--fw-body) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".ckph-cnt{flex:none;display:grid;gap:.05rem;padding:.3rem .55rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);text-align:left;min-width:5.4rem;font:var(--fw-ui) var(--fs-xs)/1.25 var(--font-ui);color:var(--text-2)}",
      ".ckph-cnt b{font:var(--fw-ui-strong) var(--fs-sm)/1.2 var(--font-ui);color:var(--gold-100);font-variant-numeric:tabular-nums}",
      ".ckph-ev{display:grid;gap:.1rem;height:4.9rem;overflow:hidden;margin:0;padding:.3rem .75rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);align-content:center;text-align:left}",
      ".ckph-ev b{font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);color:var(--gold-100);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".ckph-ev span{font:var(--fw-ui) var(--fs-xs)/1.3 var(--font-ui);color:var(--text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".ckph-ev span:empty{display:none}",
      ".ckph-ev.is-win{box-shadow:inset 0 0 0 2px var(--gold-300)}",
      ".ckph-ev.is-pick{box-shadow:inset 0 0 0 2px #c9c15a}",
      ".ckph-ev.is-must{box-shadow:inset 0 0 0 2px #ffe08a}",
      ".ckph-ev.is-bad{box-shadow:inset 0 0 0 2px #ff9f7a}",
      /* the board bleeds to the screen edges on a phone (45 px squares at 360 px wide), centred on the page */
      ".ckph-bdw{position:relative;left:50%;width:min(100vw,30rem);margin-left:calc(min(100vw,30rem) / -2)}",
      ".ckph-bd{--n:8;--sq:calc(min(100vw,30rem) / var(--n));position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));width:100%;aspect-ratio:1;background:var(--ck-lt);box-shadow:0 0 0 3px #3a2a14,0 .5rem 1rem rgba(0,0,0,.45);overflow:hidden}",
      ".ckph-c{position:relative;display:block;min-width:0;min-height:0;aspect-ratio:1;margin:0;padding:0;border:0;border-radius:0;background:var(--ck-lt);color:inherit;font:inherit;cursor:default;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
      ".ckph-c.is-dk{background:linear-gradient(135deg,var(--ck-dk),var(--ck-dk2));cursor:pointer}",
      ".ckph-c:focus-visible{outline:none;box-shadow:inset 0 0 0 3px #fff}",
      ".ckph-c .ckph-n{position:absolute;z-index:4;left:3px;top:1px;font:800 max(16px,calc(var(--sq) * .32))/1 var(--font-ui);letter-spacing:-.02em;color:#fff3d6;text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000,0 .05em .1em #000;pointer-events:none}",
      ".ckph-c .ckph-f,.ckph-c .ckph-r{position:absolute;z-index:4;font:800 16px/1 var(--font-ui);color:#ffe7b0;text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000;pointer-events:none}",
      ".ckph-c .ckph-f{right:3px;bottom:2px}.ckph-c .ckph-r{left:3px;top:2px}",
      ".ckph-pc{position:absolute;inset:9%;display:block;pointer-events:none}",
      ".ckph.is-num .ckph-pc{inset:15% 8.5% 8.5% 15%}",
      /* International (10 x 10) and Canadian (12 x 12): the squares are 30 to 39 px on a phone, so the number is smaller, bold and edged, drawn over the piece, and the piece is a little bigger */
      ".ckph-bd[data-w='10'] .ckph-pc,.ckph-bd[data-w='12'] .ckph-pc{inset:7%}",
      ".ckph.is-num .ckph-bd[data-w='10'] .ckph-pc,.ckph.is-num .ckph-bd[data-w='12'] .ckph-pc{inset:16% 6% 6% 16%}",
      ".ckph-bd[data-w='10'] .ckph-c .ckph-n,.ckph-bd[data-w='12'] .ckph-c .ckph-n{left:2px;top:0}",
      ".ckph-bd[data-w='12'] .ckph-c.is-cap::before{font-size:18px}",
      ".ckph-pc svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 2px 2px rgba(0,0,0,.55))}",
      ".ckph-pc.is-l .rim{fill:var(--ck-lr)}.ckph-pc.is-l .top{fill:var(--ck-l)}.ckph-pc.is-l .inr{stroke:#c9b98a;stroke-width:3}.ckph-pc.is-l .hi{fill:#fff;opacity:.55}.ckph-pc.is-l .crown{fill:#8a5f10;stroke:#4a3206;stroke-width:2.5}.ckph-pc.is-l .rim2{stroke:#8a5f10;stroke-width:4}",
      ".ckph-pc.is-d .rim{fill:var(--ck-dr)}.ckph-pc.is-d .top{fill:var(--ck-d)}.ckph-pc.is-d .inr{stroke:rgba(255,255,255,.28);stroke-width:3}.ckph-pc.is-d .hi{fill:#fff;opacity:.22}.ckph-pc.is-d .crown{fill:#f6d768;stroke:#6b4a06;stroke-width:2.5}.ckph-pc.is-d .rim2{stroke:#f6d768;stroke-width:4}",
      ".ckph-me svg{display:block;width:100%;height:100%}",
      ".ckph-me.is-l .rim,.ckph-tok.is-l .rim{fill:var(--ck-lr)}.ckph-me.is-l .top,.ckph-tok.is-l .top{fill:var(--ck-l)}.ckph-me.is-l .inr{stroke:#c9b98a;stroke-width:3}.ckph-me.is-l .hi{fill:#fff;opacity:.55}",
      ".ckph-me.is-d .rim,.ckph-tok.is-d .rim{fill:var(--ck-dr)}.ckph-me.is-d .top,.ckph-tok.is-d .top{fill:var(--ck-d)}.ckph-me.is-d .inr{stroke:rgba(255,255,255,.28);stroke-width:3}.ckph-me.is-d .hi{fill:#fff;opacity:.22}",
      /* the photograph look (ui/photo.js), as on the phone page of the game */
      ".ckph-bdw.is-ph{height:var(--h,24rem);overflow-x:clip}",
      ".ckph .ph-frame .ckph-bd{position:absolute;inset:0;width:auto;aspect-ratio:auto;background:none;box-shadow:none;overflow:visible;grid-template-rows:repeat(var(--n),minmax(0,1fr))}",
      ".ckph .ph-frame .ckph-c{background:none;aspect-ratio:auto}",
      ".ckph .ph-frame .ckph-c.is-pt{background:rgba(255,226,140,.32)}",
      ".ckph .ph-frame .ckph-c.is-sel{background:rgba(255,214,120,.34);box-shadow:inset 0 0 0 3px #ffe9a8,0 0 12px rgba(255,220,130,.75)}",
      ".ckph .ph-frame .ckph-c .ckph-n{left:5%;top:auto;bottom:1%;color:#e9c987;opacity:.8;text-shadow:0 1px 1px #000}",
      ".ckph .ph-frame .ckph-c .ckph-f,.ckph .ph-frame .ckph-c .ckph-r{color:#ffe7b0;text-shadow:0 1px 1px #000,0 0 2px #000}",
      ".ckph .ph-frame .ckph-c .ckph-n,.ckph .ph-frame .ckph-c .ckph-f,.ckph .ph-frame .ckph-c .ckph-r{display:none}",
      ".ckph-nl,.ckph-el{position:absolute;left:0;top:0;width:calc(100% / var(--n,8));height:calc(100% / var(--n,8));pointer-events:none;font-style:normal}",
      ".ckph-nl b,.ckph-el{font:800 max(18.5px,calc(var(--sq) * .32))/1 var(--font-ui);letter-spacing:-.02em;color:#fff3d6;text-shadow:0 0 .08em #000,0 0 .08em #000,0 0 .16em #000,0 .05em .1em #000}",
      ".ckph-nl b{position:absolute;left:4%;bottom:calc(50% - .89 * 50% + 3%)}.ckph-nl.is-rk b{bottom:auto;top:calc(50% - .89 * 50% + 2%);color:#ffd27a}",
      ".ckph-el{display:grid;place-items:center;color:#ffd27a}",
      ".ckph-p2.is-mvp .ph-b{filter:drop-shadow(0 0 5px #ffe08a) drop-shadow(0 0 2px #fff3c4)}",
      ".ckph-c.is-mov .ckph-pc svg{filter:drop-shadow(0 0 5px #ffe08a) drop-shadow(0 0 2px #fff3c4) drop-shadow(0 2px 2px rgba(0,0,0,.55))}",
      ".ckph-pcs{position:absolute;inset:0;z-index:3;pointer-events:none}",
      ".ckph-p2{position:absolute;left:0;top:0;width:calc(100% / var(--n,8));height:calc(100% / var(--n,8));pointer-events:none}",
      ".ckph-p2.is-dim{opacity:.45}",
      ".ckph .ph-frame .ckph-c.is-cap::before{transform:translateY(-6%)}",
      ".ckph .ph-frame ~ *{position:relative}",
      "html[data-photo='checkers'] .ckph-me{background:center 54%/152% no-repeat #1a0e07}",
      "html[data-photo='checkers'] .ckph-me svg{display:none}",
      "html[data-photo='checkers'] .ckph-me.is-l{background-image:url(" + PB + "m-l-ph-body.webp)}html[data-photo='checkers'] .ckph-me.is-d{background-image:url(" + PB + "m-d-ph-body.webp)}html[data-photo='checkers'] .ck-black .ckph-me.is-d{background-image:url(" + PB + "m-b-ph-body.webp)}",
      /* the last move, the lit pieces, the selection, the squares that can come next, the pieces the move would take */
      ".ckph-c.is-from{box-shadow:inset 0 0 0 3px var(--lm,#fff)}",
      ".ckph-c.is-to{box-shadow:inset 0 0 0 4px var(--lm,#fff),inset 0 0 12px rgba(255,255,255,.3)}",
      ".ckph-c.is-mov{box-shadow:inset 0 0 0 3px rgba(255,224,138,.95)}",
      ".ckph-c.is-sel{box-shadow:inset 0 0 0 4px #fff6c4,inset 0 0 14px rgba(255,236,150,.7)}",
      ".ckph-c.is-sel .ckph-pc{transform:scale(1.1)}",
      ".ckph-c.is-pt{box-shadow:inset 0 0 0 3px rgba(255,246,196,.9);background:linear-gradient(135deg,#7a6330,#5a4620)}",
      ".ckph-c.is-nx::after{content:'';position:absolute;left:50%;top:50%;width:34%;height:34%;margin:-17% 0 0 -17%;border-radius:50%;background:#fff6c4;box-shadow:0 0 0 3px rgba(0,0,0,.35),0 0 10px rgba(255,236,150,.9)}",
      ".ckph-c.is-nx.is-jp::after{width:54%;height:54%;margin:-27% 0 0 -27%;background:transparent;border:4px dashed #fff6c4;box-sizing:border-box;box-shadow:0 0 10px rgba(255,236,150,.8)}",
      ".ckph-c.is-cap{box-shadow:inset 0 0 0 3px #ff9f7a,inset 0 0 14px rgba(255,90,60,.6)}",
      ".ckph-c.is-cap::before{content:'\\2715';position:absolute;inset:0;display:grid;place-items:center;z-index:3;font:700 24px/1 var(--font-ui);color:#fff;text-shadow:0 0 4px #000,0 0 8px #c0301a;pointer-events:none}",
      ".ckph-c.is-gh .ckph-pc{opacity:.45}",
      ".ckph-c.is-away .ckph-pc{opacity:.4}",
      /* the action bar: Undo step, Cancel, the one big Move. It sticks to the bottom of the screen when the page is taller than the phone */
      ".ckph-act{position:sticky;bottom:.4rem;z-index:5;display:grid;gap:.4rem;padding:.35rem;border-radius:var(--r-lg);background:rgba(15,14,24,.88);box-shadow:0 -.3rem 1rem rgba(0,0,0,.35)}",
      ".ckph-sm{display:grid;grid-template-columns:1fr 1fr;gap:.4rem}",
      ".ckph-b2{min-height:2.9rem;padding:.4rem .5rem;border:0;border-radius:var(--r-md);background:var(--ink-3);box-shadow:inset 0 0 0 1px var(--line-1);color:var(--text-1);font:var(--fw-ui-strong) var(--fs-md)/1.2 var(--font-ui);cursor:pointer}",
      ".ckph-b2[disabled]{opacity:.4;cursor:default}",
      ".ckph-b2:focus-visible{outline:none;box-shadow:var(--focus-ring)}",
      ".ckph-go{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;min-height:4.2rem;padding:.45rem .75rem;font-size:var(--fs-xl) !important;letter-spacing:.02em}",
      ".ckph-go small{display:block;max-width:100%;font:var(--fw-ui) var(--fs-xs)/1.2 var(--font-ui);opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".ckph-go[disabled]{opacity:.45}",
      ".ckph-foot{margin:0;font:var(--fw-ui) var(--fs-xs)/1.35 var(--font-ui);color:var(--text-2)}",
      /* a short phone (360 x 640): less above the board and a slimmer action bar, so less of the board hides under the bar (squares stay >= 44 px, text >= 12 px, buttons >= 44 px) */
      "@media (max-height:720px){.ckph{gap:.35rem}.ckph-who{height:2.9rem}.ckph-me{width:2.5rem;height:2.5rem}.ckph-who p{-webkit-line-clamp:1}.ckph-ev{height:3.1rem;padding:.2rem .75rem}.ckph-ev span{-webkit-line-clamp:1}.ckph-b2{min-height:2.75rem}.ckph-go{min-height:3.5rem;padding:.3rem .75rem}.ckph-foot{display:none}.ckph-act{gap:.3rem;padding:.3rem}}",
      /* a phone turned sideways (844 x 390, 740 x 360): the board keeps its 480 px (40 px squares on 12 x 12) on the left and the page scrolls past it; Undo / Cancel / Move stay fixed in a column on the right, so the bar never hides the board */
      "@media (orientation:landscape) and (max-height:520px){.ckph{max-width:none;margin:0}.ckph-bdw{left:0;margin-left:0;width:min(30rem,calc(100vw - 12rem))}.ckph-who,.ckph-ev{width:min(30rem,calc(100vw - 12rem));box-sizing:border-box}.ckph-act{position:fixed;right:.4rem;bottom:.4rem;width:10.5rem;box-sizing:border-box}.ckph-sm{grid-template-columns:1fr}}"
    ].join("\n");
    document.head.appendChild(st);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function setText(id, t) { var el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; return el; }
  function setHTML(id, h) { var el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } return el; }
  function nameOf(st, i) { var p = (st.pl || [])[i]; return p ? p.n : "Someone"; }
  function pieceSVG(code) {
    var k = code >= 3;
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="46"/>' + (k ? '<circle class="rim2" cx="50" cy="50" r="46" fill="none"/>' : "") + '<circle class="top" cx="50" cy="50" r="38"/><circle class="inr" cx="50" cy="50" r="29" fill="none"/>' +
      '<ellipse class="hi" cx="40" cy="36" rx="14" ry="8"/>' + (k ? '<path class="crown" d="M28 66 25 36 40 49 50 30 60 49 75 36 72 66Z"/><rect class="crown" x="28" y="68" width="44" height="7" rx="2"/>' : "") + "</svg>";
  }
  function skeleton(api) {
    return '<div class="pgph ckph" id="ckRoot"><div id="ckAfk"></div>' +
      '<div class="ckph-who" id="ckWho"><span class="ckph-me" id="ckMe" aria-hidden="true"></span><div><h1 id="ckTitle"></h1><p id="ckSub"></p></div><div class="ckph-cnt" id="ckCnt"></div></div>' +
      '<div class="ckph-bdw' + (PH() ? " is-ph" : "") + '">' + (PH() ? '<div class="ckph-fr" id="ckFr">' : "") + '<div class="ckph-bd' + (PH() ? " ph-plane" : "") + '" id="ckBd" role="group" aria-label="The board: pick one of your pieces"></div>' + (PH() ? '<div class="ckph-pcs" id="ckPcs"></div></div>' : "") + '</div>' +
      '<div class="ckph-ev" id="ckEv" role="status" aria-live="polite"><b id="ckEvT"></b><span id="ckEvS"></span></div>' +
      '<div class="ckph-act" id="ckAct"><div class="ckph-sm"><button type="button" class="ckph-b2" id="ckUndo" disabled>Undo step</button><button type="button" class="ckph-b2" id="ckCancel" disabled>Cancel</button></div>' +
      '<button type="button" class="opt bg-btn bg-btn--block opt--seat ckph-go" data-seat="' + (api.seat() || 1) + '" id="ckGo" disabled>Move<small>Wait for your turn</small></button></div>' +
      '<p class="ckph-foot" id="ckFoot"></p></div>';
  }
  /* the photograph look: the board is a photograph under clear squares, the men stand on their own layer (ui/photo.js) */
  function PH() { return g.BGPhoto && g.BGPhoto.on() ? g.BGPhoto : null; }
  function pieceName(st, p) { return (p >= 3 ? "k-" : "m-") + (colOf(p) === 0 ? "l" : st.vid === "english" ? "d" : "b"); }
  function manHTML(st, sq, p, cls) { var W = wOf(st.b), rot = st.cs[st.me] === 1 ? 1 : 0, c = cellOf(sq, rot, W); return '<i class="ckph-p2' + (cls || "") + '" data-m="' + sq + '" style="z-index:' + (2 + c.r) + ";transform:" + PH().tf(c.c, c.r, W, "ph") + '">' + PH().piece("checkers", pieceName(st, p), "ph") + "</i>"; }
  function menHTML(st) { var h = "", i; for (i = 0; i < st.b.length; i++) if (st.b[i]) h += manHTML(st, i, st.b[i]); return h + numHTML(st); }
  /* the square numbers (or the edge letters) over the men, upright (Dec 2026: 16 px or more, light with a dark edge; on the plane they were squeezed and a man hid them) */
  function numHTML(st) {
    var P = PH(), W = wOf(st.b), rot = st.cs[st.me] === 1 ? 1 : 0, h = "", i, cc, z = ';z-index:40">';
    if (numbered(st)) { for (i = 0; i < W * W / 2; i++) { cc = cellOf(i, rot, W); h += '<i class="ckph-nl" aria-hidden="true" style="transform:' + P.tf(cc.c, cc.r, W, "ph") + z + (W > 8 ? '<b style="font-size:calc(17px / ' + P.project((cc.c + .5) / W - .5, (cc.r + .5) / W - .5, "ph").k.toFixed(3) + ')">' : "<b>") + (i + 1) + "</b></i>"; } return h; }
    for (i = 0; i < W; i++) h += '<i class="ckph-el" aria-hidden="true" style="transform:' + P.tf(i, W - .27, W, "ph") + z + LET.charAt(rot ? W - 1 - i : i) + "</i>";
    for (i = 0; i < W; i++) h += '<i class="ckph-nl is-rk" aria-hidden="true" style="transform:' + P.tf(0, i, W, "ph") + z + "<b>" + (rot ? i + 1 : W - i) + "</b></i>";
    return h;
  }
  function fitPh(st) {
    var fr = document.getElementById("ckFr"), P = PH(); if (!fr || !P || !st || !st.b) return; var W = wOf(st.b), a = fr.parentNode, f = P.fit(a.clientWidth || 390, 1e4, W, "ph", { min: 20 });
    a.style.setProperty("--h", Math.round(f.bs * 1.075) + "px"); P.size(fr, f, W); fr.style.setProperty("--n", W); P.board(fr, { game: "checkers", pic: "board" + W, view: "ph" });
  }
  if (g.addEventListener) g.addEventListener("resize", function () { if (hooks.last) fitPh(hooks.last); });
  /* the board: rebuilt only when the pieces, the side, the colours or the last move change; the selection is painted on top without a rebuild */
  function boardHTML(st) {
    var rot = st.cs[st.me] === 1 ? 1 : 0, b = st.b, eng = numbered(st), h = "", r, c, sq, p, cls, W = wOf(b), NM = geo(W).NAMES;
    function edge(c, r) {   // Russian / Brazilian: the file letter under the last row, the rank on the first column (as seen from this phone)
      if (eng) return "";
      var t = "";
      if (r === W - 1) t += '<span class="ckph-f" aria-hidden="true">' + LET.charAt(rot ? W - 1 - c : c) + "</span>";
      if (c === 0) t += '<span class="ckph-r" aria-hidden="true">' + (rot ? r + 1 : W - r) + "</span>";
      return t;
    }
    for (r = 0; r < W; r++) for (c = 0; c < W; c++) {
      sq = sqAtCell(c, r, rot, W);
      if (sq < 0) { h += '<div class="ckph-c" aria-hidden="true">' + edge(c, r) + "</div>"; continue; }
      p = b[sq]; cls = "ckph-c is-dk" + (p && PH() ? " has-p" : "");
      var lab = eng ? '<span class="ckph-n" aria-hidden="true">' + (sq + 1) + "</span>" : edge(c, r);
      var al = "Square " + (eng ? (sq + 1) + " (" + NM[sq] + ")" : NM[sq]) + (p ? (colOf(p) === st.cs[st.me] ? ", your " : ", their ") + (p >= 3 ? "king" : "man") : ", empty");
      h += '<button type="button" class="' + cls + '" data-sq="' + sq + '" tabindex="-1" aria-label="' + al + '">' + lab + (p && !PH() ? '<i class="ckph-pc ' + (colOf(p) === 0 ? "is-l" : "is-d") + (p >= 3 ? " is-k" : "") + '">' + pieceSVG(p) + "</i>" : "") + "</button>";
    }
    return h;
  }
  /* the Versions written by number (English, International, Canadian) show the standard square numbers; Russian and Brazilian show file letters and ranks */
  function numbered(st) { return st.nums != null ? !!st.nums : st.vid === "english"; }
  function legalPaths(st) { return live.asking ? (st.lg || []).map(function (x) { return x.p; }) : []; }
  function entryFor(st, path) { var i, L = st.lg || []; for (i = 0; i < L.length; i++) if (samePath(L[i].p, path)) return L[i]; return null; }
  function sendHover() { if (!curApi) return; hvSeq++; var d = { hv: S.path.length ? S.path.slice() : null, k: hvSeq }; hooks.hv.push(d); if (hooks.hv.length > 60) hooks.hv.shift(); curApi.view(d); }
  function tapOnce() { try { return g.localStorage.getItem("bg_ckph_tap") === "1"; } catch (e) { return false; } }
  /* the phone's Settings sheet (play.html calls settings(el) of the game on screen): the one switch of this game, kept on this phone */
  function settingsRow(el) {
    if (!el) return;
    var on = tapOnce();
    el.innerHTML = '<button class="bg-row" type="button" role="switch" aria-checked="' + on + '" id="ckTapRow"><span class="bg-row__main"><span class="bg-row__title">Tap once to move</span><span class="bg-row__desc">Off: tap a piece, tap where it goes, then press Move. On: the move is played as soon as its last square is tapped.</span></span><span class="bg-toggle" aria-hidden="true"></span></button>';
    var b = el.firstChild; b.onclick = function () { var v = !tapOnce(); try { g.localStorage.setItem("bg_ckph_tap", v ? "1" : "0"); } catch (e) { } b.setAttribute("aria-checked", String(v)); };
  }
  function say(t) { note = t; clearTimeout(noteT); noteT = setTimeout(function () { note = ""; if (hooks.last) paint(hooks.last); }, 4500); }
  function tapSq(sq) {
    var st = hooks.last; if (!st || !live.asking) return false;
    hooks.taps++;
    var L = legalPaths(st), r = tap(L, S, sq);
    if (r.did === "none") {
      var p = st.b[sq], mine = p && colOf(p) === st.cs[st.me];
      if (S.path.length > 0 && wOf(st.b) > 8 && st.mj) {   // the big boards (as on the solo page): a square that cannot come next, said in plain words
        say(st.maj ? "You must take the most pieces (" + st.mx + "): only the lit squares lead to a capture of that many." : "A jump is compulsory: keep jumping on the lit squares.");
        paint(st);
      }
      if (S.path.length === 0 && mine) {
        if ((st.lesser || []).indexOf(sq) >= 0) say("You must take the most pieces (" + st.mx + "). That piece can only take fewer, so it cannot move.");
        else if (st.mj) say("You must capture. That piece cannot jump: pick a lit piece.");
        else say("That piece has no move right now.");
        paint(st);
      }
      return false;
    }
    note = ""; S = r.S; sendHover(); paint(st);
    if (tapOnce() && S.path.length > 1 && complete(L, S)) confirm();   // Settings > "Tap once to move" (as on the solo page): the move is sent with its last square
    return true;
  }
  /* what a finger can mean: where the piece can go next (or back to its own square), then the other pieces that can be picked up */
  function targetTiers(st) {
    var L = legalPaths(st), P = S.path, mv = movable(L);
    if (!L.length) return { a: [], b: [] };
    return P.length ? { a: nextSquares(L, P).next.concat([P[P.length - 1]]), b: mv } : { a: mv, b: [] };
  }
  /* the square a click means. The square under the finger counts when it is a target; on a board whose squares are under 40 px a touch or pen with no target under it takes the nearest target
     whose centre is within 44 px (a light square or the gap counts as "no target"); a mouse stays exact */
  function pickSq(e, st) {
    var cell = e.target && e.target.closest ? e.target.closest("#ckBd .ckph-c.is-dk") : null, sq = cell ? +cell.getAttribute("data-sq") : -1;
    var bd = document.getElementById("ckBd"); if (!bd || !st || !live.asking) return sq;
    var r = bd.getBoundingClientRect(), w = wOf(st.b), cw = r.width / w;
    if (ptype === "mouse" || !(cw < 40) || !isFinite(e.clientX) || !bd.contains(e.target)) return sq;
    var T = targetTiers(st), tiers = [T.a, T.b], rot = st.cs[st.me] === 1 ? 1 : 0, k, i, c, dx, dy, d, best, bestD;
    for (k = 0; k < 2; k++) if (sq >= 0 && tiers[k].indexOf(sq) >= 0) return sq;
    for (k = 0; k < 2; k++) {
      best = -1; bestD = 44 * 44 + 1;
      for (i = 0; i < tiers[k].length; i++) { c = cellOf(tiers[k][i], rot, w); if (PH()) { var fr = document.getElementById("ckFr").getBoundingClientRect(), pp = PH().project((c.c + .5) / w - .5, (c.r + .5) / w - .5, "ph"); dx = fr.left + fr.width * (.5 + pp.x) - e.clientX; dy = fr.top + fr.height * (.5 + pp.y) - e.clientY; } else { dx = r.left + (c.c + .5) * cw - e.clientX; dy = r.top + (c.r + .5) * cw - e.clientY; } d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = tiers[k][i]; } }
      if (best >= 0) return best;
    }
    return sq;
  }
  function doUndo() { var st = hooks.last; if (!st || !live.asking || !S.path.length) return false; S = undo(S); sendHover(); paint(st); return true; }
  function doCancel() { var st = hooks.last; if (!st || !live.asking || !S.path.length) return false; S = cancel(); sendHover(); paint(st); return true; }
  function confirm() {
    var st = hooks.last; if (!st || !live.asking || !complete(legalPaths(st), S)) return false;
    var api = curApi; if (!api || !api.act("move", { path: S.path.slice() })) return false;
    sentStep = st.step; hooks.sent.push({ path: S.path.slice(), step: st.step }); if (hooks.sent.length > 80) hooks.sent.shift();
    live.asking = false; live.why = "Sent"; S = fresh(); sendHover(); paint(st);
    return true;
  }
  /* what the selection looks like: the squares, the buttons, the box under the board (no rebuild of the board) */
  function paint(st) {
    var L = legalPaths(st), P = S.path, nx = P.length ? nextSquares(L, P) : { next: [], done: false }, mv = !P.length ? movable(L) : [], i, el;
    var cells = document.querySelectorAll("#ckBd .ckph-c.is-dk"), caps = P.length > 1 ? jumped(st.b, P) : [], end = P.length > 1 ? P[P.length - 1] : -1, last = st.last, jp = {};
    nx.next.forEach(function (q) { var e = entryFor(st, P.concat([q])), any = false; (st.lg || []).forEach(function (x) { if (startsWith(x.p, P.concat([q])) && x.j) any = true; }); jp[q] = any; });
    for (i = 0; i < cells.length; i++) {
      el = cells[i]; var sq = +el.getAttribute("data-sq"), cl = el.classList, own = st.b[sq] && colOf(st.b[sq]) === st.cs[st.me];
      cl.toggle("is-mov", mv.indexOf(sq) >= 0); cl.toggle("is-sel", P.length > 0 && sq === P[0] && P.length < 2 || P.length > 1 && sq === P[0]);
      cl.toggle("is-nx", nx.next.indexOf(sq) >= 0); cl.toggle("is-jp", nx.next.indexOf(sq) >= 0 && !!jp[sq]);
      cl.toggle("is-pt", P.length > 1 && P.indexOf(sq) > 0); cl.toggle("is-cap", caps.indexOf(sq) >= 0); cl.toggle("is-gh", sq === end);
      cl.toggle("is-from", !!last && last.from === sq && !st.over); cl.toggle("is-to", !!last && last.to === sq && !st.over);
      el.tabIndex = (mv.indexOf(sq) >= 0 || nx.next.indexOf(sq) >= 0 || (P.length && sq === P[P.length - 1])) ? 0 : -1;
      var gp = el.querySelector(".ckph-pc"); if (gp) gp.style.opacity = sq === end ? "" : "";
    }
    if (PH()) Array.prototype.forEach.call(document.querySelectorAll("#ckPcs .ckph-p2"), function (e) { var q = +e.getAttribute("data-m"), on = P.length > 0 && q === P[0]; e.classList.toggle("is-lift", on && P.length < 2); e.classList.toggle("is-dim", caps.indexOf(q) >= 0 || on && P.length > 1); e.classList.toggle("is-mvp", mv.indexOf(q) >= 0); });
    // the ghost: the piece shown on the square it would end on
    var old = document.querySelector("#ckBd .ckph-ghost, #ckPcs .ckph-ghost"); if (old) old.remove();
    if (end >= 0 && PH()) { var pl2 = document.getElementById("ckPcs"), s2 = st.b[P[0]]; if (pl2 && s2) pl2.insertAdjacentHTML("beforeend", manHTML(st, end, s2, " ckph-ghost")); }
    else if (end >= 0) {
      var ge = document.querySelector('#ckBd [data-sq="' + end + '"]'), src = st.b[P[0]];
      if (ge && src) { var gh = document.createElement("i"); gh.className = "ckph-pc ckph-ghost " + (colOf(src) === 0 ? "is-l" : "is-d") + (src >= 3 || end >= 0 && false ? " is-k" : ""); gh.style.opacity = ".7"; gh.innerHTML = pieceSVG(src); ge.appendChild(gh); }
    }
    var done = complete(L, S), ent = done ? entryFor(st, P) : null, vid = st.vid;
    var pend = P.length && !done ? entryFor(st, (function () { var k, x = st.lg || []; for (k = 0; k < x.length; k++) if (startsWith(x[k].p, P)) return x[k].p; return P; })()) : null;
    var capFlag = ent ? !!ent.j : pend ? !!(st.lg || []).filter(function (x) { return startsWith(x.p, P); })[0].j : false;
    var ptxt = P.length ? (ent ? ent.t : moveText(vid, P, capFlag)) : "";
    var go = document.getElementById("ckGo");
    if (go) {
      go.disabled = !(live.asking && done);
      go.firstChild.nodeValue = done ? "Move " + ptxt : "Move";
      var sm = go.querySelector("small");
      if (sm) sm.textContent = done ? (ent && ent.n ? "Takes " + plural(ent.n, "piece") + (ent.k ? " and crowns" : "") : ent && ent.k ? "Crowns a king" : "Press to play it") : P.length ? (nx.next.length ? "Tap a lit square to go on" : "") : live.asking ? "Pick a piece first" : (live.why || "Wait for your turn");
    }
    var u = document.getElementById("ckUndo"), c = document.getElementById("ckCancel");
    if (u) u.disabled = !(live.asking && P.length > 0); if (c) c.disabled = !(live.asking && P.length > 0);
    var ev = document.getElementById("ckEv");
    if (ev) {
      var evd = st.ev, cls = "ckph-ev";
      if (live.asking && P.length) {
        cls += " is-pick";
        if (note) { cls += " is-bad"; setText("ckEvT", ptxt + "…"); setText("ckEvS", note); }   // a refused tap in the middle of a chain: say why (the big boards)
        else if (done) { setText("ckEvT", "Move " + ptxt); setText("ckEvS", (ent && ent.n ? "Takes " + plural(ent.n, "piece") : "A plain move") + (ent && ent.k ? " and crowns a king" : "") + (wOf(st.b) > 8 ? ". Press Move to play it." : ". Press Move to play it, or Undo step.")); }   // the big boards sit on short lines on a 360 x 640 phone: one line, nothing cut
        else { setText("ckEvT", ptxt + "…"); setText("ckEvS", nx.next.length ? (capFlag ? "Keep jumping: tap " + (wOf(st.b) > 8 ? "a" : "the next") + " lit square" : "Tap a lit square to put the piece there") + litNames(st, nx.next) + "." : ""); }
      } else if (live.asking && note) { cls += " is-bad"; setText("ckEvT", st.mj ? "You must capture" : "Not that one"); setText("ckEvS", note); }
      else if (live.asking && st.rej) { cls += " is-bad"; setText("ckEvT", "That move was refused"); setText("ckEvS", st.rej.msg); }
      else if (live.asking && st.mj) { cls += " is-must"; setText("ckEvT", "You must capture"); setText("ckEvS", "A jump is compulsory" + (st.maj ? ", and you must take the most pieces (" + st.mx + ")" : "") + ". Pick a lit piece."); }
      else if (live.asking && st.cj) { setText("ckEvT", "You may jump"); setText("ckEvS", "A jump is optional here. Pick one of your pieces, tap where it goes, then Move."); }
      else if (live.asking) { setText("ckEvT", "Your move"); setText("ckEvS", "Pick one of your pieces, tap where it goes, then press Move."); }
      else { cls += evd && evd.k === "win" ? " is-win" : ""; setText("ckEvT", evd && evd.t ? evd.t : st.ver); setText("ckEvS", evd && evd.t ? evd.s || "" : st.say ? nameOf(st, st.say.s) + ": " + st.say.t : (st.first != null && !st.ply ? nameOf(st, st.first) + " starts" : st.rule || "")); }
      ev.className = cls;
    }
  }
  /* the big boards have small squares: the line under the board names the lit ones, " (26, 28 or 30)" (up to 6) */
  function litNames(st, nx) {
    if (wOf(st.b) <= 8 || !nx.length || nx.length > 6) return "";
    var NM = geo(wOf(st.b)).NAMES, n = nx.map(function (q) { return numbered(st) ? String(q + 1) : NM[q]; });
    return " (" + (n.length > 1 ? n.slice(0, -1).join(", ") + " or " + n[n.length - 1] : n[0]) + ")";
  }
  function bind(api) {
    var m = api.main; if (!m || m.__ckBound) return; m.__ckBound = true;
    m.addEventListener("pointerdown", function (e) { ptype = e.pointerType === "touch" ? "touch" : e.pointerType === "pen" ? "pen" : "mouse"; }, true);
    m.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      if (t.closest("#ckBd")) { var q = pickSq(e, hooks.last); if (q >= 0) tapSq(q); return; }
      if (t.closest("#ckUndo")) { doUndo(); return; }
      if (t.closest("#ckCancel")) { doCancel(); return; }
      if (t.closest("#ckGo")) { confirm(); return; }
    });
  }
  hooks.tap = function (sq) { return tapSq(sq); };
  hooks.undo = function () { return doUndo(); };
  hooks.cancel = function () { return doCancel(); };
  hooks.confirm = function () { return confirm(); };
  hooks.sendRaw = function (path) { var st = hooks.last; if (!st || !live.asking || !curApi) return false; return !!curApi.act("move", { path: path.slice() }); };   /* test only: sends a path the state machine would never build (the TV must refuse it) */
  hooks.state = function () { return { asking: live.asking, path: S.path.slice(), hist: S.hist.slice(), step: hooks.last && hooks.last.step, sent: sentStep, done: !!hooks.last && complete(legalPaths(hooks.last), S) }; };
  hooks.board = function () { var o = {}; [].forEach.call(document.querySelectorAll("#ckBd .ckph-c.is-dk"), function (e) { var pc = e.querySelector(".ckph-pc:not(.ckph-ghost)"); o[+e.getAttribute("data-sq")] = pc ? (pc.classList.contains("is-l") ? 1 : 2) + (pc.classList.contains("is-k") ? 2 : 0) : 0; }); var a = []; var n = hooks.last && hooks.last.b ? hooks.last.b.length : 32; for (var i = 0; i < n; i++) a.push(o[i] || 0); return a; };
  hooks.pick = function (e) { return pickSq(e, hooks.last); };   // tests: the square a click would mean

  PG.definePhone(ID, {
    settings: settingsRow,
    show: function (st, ask, api) {
      css(); curApi = api; bind(api);
      if (!st || st.me == null || !st.b) return;
      hooks.shows++; hooks.last = st;
      var me = st.me, A = api.ask && api.ask.st ? api.ask : null;
      var asking = !st.afk && !st.over && st.cur === me && api.asking() && !!A && A.st.step === st.step && sentStep !== st.step;
      live.asking = asking; live.why = st.afk ? "The computer is playing for you" : st.over ? "The game is over" : st.cur === me ? "Wait a moment…" : "Wait for your turn";
      if (selStep !== st.step) { S = fresh(); selStep = st.step; note = ""; }
      if (PH() && PH().cur !== "checkers") PH().page("checkers", "ph");
      var root = document.getElementById("ckRoot");
      if (!root || !api.main.contains(root)) { api.put(skeleton(api)); root = document.getElementById("ckRoot"); bsig = ""; }
      root.classList.toggle("ck-black", st.vid !== "english"); root.classList.toggle("is-num", numbered(st));
      var hm = (st.pl[me] || {}).hex || "#888"; root.style.setProperty("--mine", hm);
      var lm = st.last ? (st.pl[st.last.s] || {}).hex : null; root.style.setProperty("--lm", lm || "#fff");
      var sg = JSON.stringify([st.b, me, st.cs, st.over ? 1 : 0, st.vid]);
      if (sg !== bsig) { bsig = sg; var bd = document.getElementById("ckBd"); if (bd) { var bw = wOf(st.b); bd.style.setProperty("--n", bw); bd.setAttribute("data-w", bw); bd.innerHTML = boardHTML(st); if (PH()) { document.getElementById("ckPcs").innerHTML = menHTML(st); fitPh(st); } } }
      var mc = st.cs[me], isMe = st.cur === me, tk = st.tk || [0, 0];
      var meEl = document.getElementById("ckMe"); if (meEl) { var mk = "ckph-me " + (mc === 0 ? "is-l" : "is-d"); if (meEl.className !== mk) { meEl.className = mk; meEl.innerHTML = pieceSVG(1); } }
      var title, sub;
      if (st.over) { title = st.winner === me ? "You win!" : st.winner >= 0 ? nameOf(st, st.winner) + " wins" : "A draw"; sub = (st.wt || WHY[st.why] || "") + (st.winner < 0 ? " Nobody wins this one." : ""); }
      else if (st.cur < 0) { title = "Who goes first?"; sub = "Watch the TV."; }
      else if (asking) { title = st.mj ? "You must capture" : "Your move"; sub = (st.ev && st.ev.t ? st.ev.t + ". " : "") + "You play " + st.cn[mc] + "."; }
      else if (isMe) { title = sentStep === st.step ? "Sent" : "Your turn"; sub = sentStep === st.step ? "Watch your piece on the TV." : st.busy ? "The pieces are still moving." : "One moment…"; }
      else { title = nameOf(st, st.cur) + "'s turn"; sub = st.pl && st.pl[st.cur] && st.pl[st.cur].cpu ? "The computer is playing." : st.pl && st.pl[st.cur] && st.pl[st.cur].away ? "Away: the computer plays." : "You play " + st.cn[mc] + ". Watch the TV."; }
      var who = document.getElementById("ckWho"); if (who) who.classList.toggle("is-turn", asking);
      setText("ckTitle", title); setText("ckSub", sub);
      setHTML("ckCnt", "<b>You took " + tk[me] + "</b><span>" + esc(nameOf(st, 1 - me)) + " took " + tk[1 - me] + "</span>");
      setHTML("ckAfk", st.afk ? api.afkHTML("ckTake") : "");
      var tkb = document.getElementById("ckTake"); if (tkb) tkb.onclick = function () { api.take(); tkb.disabled = true; };
      paint(st);
      setText("ckFoot", st.ver + " · " + (st.rule || ""));
    },
    reset: function () { if (PH() && PH().cur === "checkers") PH().page(null); S = fresh(); sentStep = ""; selStep = ""; live = { asking: false, why: "" }; bsig = ""; note = ""; }
  });
})(typeof window !== "undefined" ? window : globalThis);
