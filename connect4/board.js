/* CONNECT 4: the board. Draws the grid from the engine's own data (G.col: one array per column, bottom first, 0 / 1 = the seat that owns the disc) for
   any width 5..9, any height and any connect-N: the blue plate is one SVG path with a round hole per cell (even-odd), the discs sit behind it, the
   rings of a win sit in front. Everything is sized from one number, --cs (one cell in px), that layout() takes from the room the area has, so the
   whole board scales and never overflows. It does not know the rules and keeps no game state except the DISPLAYED columns (DC): a disc that is
   still falling is not in DC yet, so the page can count what is shown, not what the engine has already decided.
   The skeleton it draws into is in index.html (#c4Frame: .c4-strip, .c4-well, svg.c4-plate, .c4-hit); the page CSS gives it its look (c4- classes).
   Namespace: window.Connect4Page.Board.create(frame, fx) -> board
     fx = { sp(ms): an animation's length at the Game speed, calm(): true = no motion, sfx(name), wait(ms): a pause that never outlives the page,
            tokenRect(seat): the on-screen box a kept disc flies to (or null) }
   board: build({W,H,fix}), layout(area), render(cols,last), setGhost(seat,col,kind), setHeld(seat,col), setPopMark(col), setCan(cols), clearMarks(), showWin(cells),
          clearWin(), animDrop(seat,col,row,fromCol), animPop(seat,col,keep), animSwap(fix), colAt(clientX), onPick(fn), onHover(fn), dom(), cs, W, H.
   Test-visible: dom() returns what is on screen as column strings, to compare with the engine. */
(function () {
  "use strict";
  var NS = window.Connect4Page = window.Connect4Page || {};
  var SVGNS = "http://www.w3.org/2000/svg";
  function fly(el, keyframes, ms, fx, opts) {
    if (fx.calm() || !el.animate) return Promise.resolve();
    try { return el.animate(keyframes, Object.assign({ duration: ms, easing: "ease-in-out", fill: "backwards" }, opts || {})).finished.then(function () { }, function () { }); }
    catch (e) { return Promise.resolve(); }
  }
  function create(frame, fx) {
    var q = function (sel) { return frame.querySelector(sel); };
    var strip = q(".c4-strip"), well = q(".c4-well"), discsEl = q(".c4-discs"), ghostEl = q(".c4-ghost:not(.is-held)"), heldEl = q(".c4-ghost.is-held"),
      colhl = q(".c4-colhl"), ringsEl = q(".c4-rings"), plate = q(".c4-plate"), hit = q(".c4-hit");
    var b = { W: 0, H: 0, fix: [], cs: 40, DC: [], dEls: [], frame: frame }, pickCb = null, hoverCb = null, lastType = "", popMark = -1;

    function discEl(owner, c, r) {   // r = the row from the bottom (0 = the bottom row)
      var el = document.createElement("div");
      el.className = "c4-disc " + (owner ? "is-y" : "is-r");
      el.style.setProperty("--dc", c); el.style.setProperty("--dr", b.H - 1 - r);
      el.setAttribute("data-o", owner); el.setAttribute("data-c", c);
      return el;
    }

    /* ---- the plate: one rounded blue sheet with a round hole for every cell (even-odd), drawn over the discs ---- */
    b.build = function (spec) {
      b.W = spec.W; b.H = spec.H; b.fix = (spec.fix || []).slice(); b.DC = []; b.dEls = []; popMark = -1;
      var W = b.W, H = b.H, r = .39, R = .38, c, rr, s = "", d;
      frame.style.setProperty("--W", W); frame.style.setProperty("--H", H);
      plate.setAttribute("viewBox", "0 0 " + (W + .6) + " " + (H + .6));
      d = "M0 " + R + "A" + R + " " + R + " 0 0 1 " + R + " 0H" + (W + .6 - R) + "A" + R + " " + R + " 0 0 1 " + (W + .6) + " " + R + "V" + (H + .6 - R) + "A" + R + " " + R + " 0 0 1 " + (W + .6 - R) + " " + (H + .6) + "H" + R + "A" + R + " " + R + " 0 0 1 0 " + (H + .6 - R) + "Z";
      for (c = 0; c < W; c++) for (rr = 0; rr < H; rr++) { var x = c + .8, y = rr + .8; d += "M" + (x + r) + " " + y + "A" + r + " " + r + " 0 1 0 " + (x - r) + " " + y + "A" + r + " " + r + " 0 1 0 " + (x + r) + " " + y + "Z"; }
      s += '<defs><linearGradient id="c4pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a7bff"/><stop offset=".45" stop-color="#2450c8"/><stop offset="1" stop-color="#14307f"/></linearGradient>' +
        '<linearGradient id="c4rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9c2ff" stop-opacity=".9"/><stop offset=".5" stop-color="#5f86ee" stop-opacity=".2"/><stop offset="1" stop-color="#0c1c55" stop-opacity=".6"/></linearGradient></defs>';
      s += '<path d="' + d + '" fill="url(#c4pl)" fill-rule="evenodd"/><path d="' + d + '" fill="url(#c4rim)" fill-rule="evenodd" opacity=".5"/>';
      for (c = 0; c < W; c++) for (rr = 0; rr < H; rr++) s += '<circle cx="' + (c + .8) + '" cy="' + (rr + .8) + '" r="' + r + '" fill="none" stroke="#0a1650" stroke-opacity=".7" stroke-width=".05"/>';
      b.fix.forEach(function (c2) {   // the sliders of 5-in-a-Row: discs already in place that count in lines but never move
        s += '<rect x="' + (c2 + .4) + '" y=".4" width="1" height="' + H + '" rx=".18" fill="#e7ca90" fill-opacity=".1" stroke="#e7ca90" stroke-opacity=".6" stroke-width=".05" stroke-dasharray=".16 .1"/>';
      });
      plate.innerHTML = s;
      /* the column numbers on the foot of the frame, under their columns (Dec 2026: the log and the TV keys name columns by number) */
      var nums = q(".c4-nums"), nh = "";
      if (!nums) { nums = document.createElement("div"); nums.className = "c4-nums"; nums.setAttribute("aria-hidden", "true"); frame.appendChild(nums); }
      for (c = 0; c < W; c++) nh += "<i>" + (c + 1) + "</i>"; nums.innerHTML = nh;
      discsEl.innerHTML = ""; ringsEl.innerHTML = ""; ghostEl.hidden = true; heldEl.hidden = true; colhl.hidden = true; frame.classList.remove("has-win");
      for (c = 0; c < W; c++) { b.DC[c] = []; b.dEls[c] = []; }
      if (window.Connect4Photo) Connect4Photo.apply(frame, W, H, b.fix);   /* the photographed board (photo.js): the plate, the night and the wet table */
    };

    /* ---- the room: --cs is one cell, the biggest that fits the area (the strip above the plate takes 1.3 cells, the plate H + .6) ---- */
    b.layout = function (area) {
      if (!area || !area.isConnected || !b.W) return false;
      var aw = area.clientWidth, ah = area.clientHeight; if (!aw || !ah) return false;
      b.cs = window.Connect4Photo && Connect4Photo.on(b.W, b.H) ? Connect4Photo.cell(aw, ah, b.W, b.H) : Math.max(12, Math.floor(Math.min(aw / (b.W + .6), ah / (b.H + 1.85))));
      frame.style.setProperty("--cs", b.cs + "px");
      return true;
    };

    /* ---- the discs as the display columns have them (no animation); last = {c, r} gets the last-move ring ---- */
    b.render = function (cols, last) {
      discsEl.innerHTML = ""; b.dEls = []; b.DC = [];
      cols.forEach(function (col, c) {
        b.dEls[c] = []; b.DC[c] = col.slice();
        col.forEach(function (o, r) { var el = discEl(o, c, r); if (last && last.c === c && last.r === r) el.classList.add("is-last"); discsEl.appendChild(el); b.dEls[c].push(el); });
      });
      b.clearWin();
    };
    b.dom = function () {   // what is on screen, as one string per column (tests compare it with G.col)
      var out = [], c; for (c = 0; c < b.W; c++) out.push([]);
      Array.prototype.forEach.call(discsEl.querySelectorAll(".c4-disc:not(.is-leaving)"), function (el) { var c2 = +el.getAttribute("data-c"), r = b.H - 1 - (+el.style.getPropertyValue("--dr")); out[c2][r] = +el.getAttribute("data-o"); });
      return out.map(function (a) { var s = "", r; for (r = 0; r < a.length; r++) s += a[r] === 0 || a[r] === 1 ? a[r] : "x"; return s; });
    };
    b.discCount = function () { return discsEl.querySelectorAll(".c4-disc:not(.is-leaving)").length; };

    /* ---- the ghost over a column (the person's pick, a computer's choice), the held Pop 10 disc, the pop mark, the win rings ---- */
    b.setGhost = function (s, c, kind) {
      var nm = q(".c4-nums"); if (nm) Array.prototype.forEach.call(nm.children, function (e, i) { e.classList.toggle("is-on", i === c); });   // the chosen column's number turns gold
      if (c == null || c < 0 || c >= b.W || s == null || s < 0) { ghostEl.hidden = true; colhl.hidden = true; b.setPopMark(-1); return; }
      var pop = kind === "pop";
      ghostEl.className = "c4-ghost " + (s ? "is-y" : "is-r") + (kind === "cpu" ? " is-cpu" : ""); ghostEl.style.setProperty("--gc", c); ghostEl.hidden = pop;
      colhl.style.setProperty("--gc", c); colhl.hidden = false;
      b.setPopMark(pop ? c : -1);
    };
    b.setPopMark = function (c) {
      var x = ringsEl.querySelector(".is-popmark"); if (x) x.remove(); popMark = c;
      if (c == null || c < 0) return;
      var rg = document.createElement("div"); rg.className = "c4-ring is-pop is-popmark"; rg.style.setProperty("--dc", c); rg.style.setProperty("--dr", b.H - 1); ringsEl.appendChild(rg);
    };
    /* the bottom discs a person may pop: rings in the layer ABOVE the plate (a glow on the disc itself would sit under the plate and not show) */
    b.setCan = function (cols) {
      Array.prototype.forEach.call(ringsEl.querySelectorAll(".is-canmark"), function (e) { e.remove(); });
      (cols || []).forEach(function (c) { var rg = document.createElement("div"); rg.className = "c4-ring is-pop is-canmark"; rg.style.setProperty("--dc", c); rg.style.setProperty("--dr", b.H - 1); ringsEl.appendChild(rg); });
    };
    b.setHeld = function (s, c) {
      if (c == null || c < 0) { heldEl.hidden = true; return; }
      heldEl.className = "c4-ghost is-held " + (s ? "is-y" : "is-r"); heldEl.style.setProperty("--gc", c); heldEl.hidden = false;
    };
    b.clearMarks = function () { b.setGhost(null); b.setHeld(null, -1); };
    b.clearWin = function () {
      var x = ringsEl.querySelectorAll(".c4-ring:not(.is-popmark):not(.is-canmark)"); Array.prototype.forEach.call(x, function (e) { e.remove(); });
      Array.prototype.forEach.call(discsEl.querySelectorAll(".is-win"), function (e) { e.classList.remove("is-win"); });
      frame.classList.remove("has-win");
    };
    b.showWin = function (cells) {
      b.setPopMark(-1); frame.classList.add("has-win");
      cells.forEach(function (p) {
        var rg = document.createElement("div"); rg.className = "c4-ring"; rg.style.setProperty("--dc", p[0]); rg.style.setProperty("--dr", b.H - 1 - p[1]); ringsEl.appendChild(rg);
        var d = b.dEls[p[0]] && b.dEls[p[0]][p[1]]; if (d) d.classList.add("is-win");
      });
    };
    b.markLast = function (c, r) {
      Array.prototype.forEach.call(discsEl.querySelectorAll(".is-last"), function (e) { e.classList.remove("is-last"); });
      var d = c >= 0 && b.dEls[c] ? b.dEls[c][r] : null; if (d) d.classList.add("is-last");
    };

    /* ---- animations ---- */
    /* a disc falls from the top of its column (a held disc first slides along the top to this column) */
    b.animDrop = async function (s, c, r, fromCol) {
      var el = discEl(s, c, r); discsEl.appendChild(el); b.dEls[c].push(el);
      var rt = b.H - 1 - r, cs = b.cs, fall = -(rt + 1.3) * cs, dx = fromCol != null && fromCol !== c ? (fromCol - c) * cs : 0, ms = fx.sp(230 + 62 * (rt + 1));
      if (fx.calm()) { await fx.wait(120); fx.sfx("place"); b.DC[c].push(s); return; }
      var kf = [], base = dx ? .2 : 0, EA = "cubic-bezier(.5,0,.9,.6)";
      if (dx) kf.push({ transform: "translate(" + dx + "px," + fall + "px)", offset: 0, easing: "ease-in-out" }, { transform: "translate(0," + fall + "px)", offset: .2, easing: EA });
      else kf.push({ transform: "translate(0," + fall + "px)", offset: 0, easing: EA });
      kf.push({ transform: "translate(0,0)", offset: base + (1 - base) * .78, easing: "ease-out" }, { transform: "translate(0," + (-cs * .09) + "px)", offset: base + (1 - base) * .9, easing: "ease-in" }, { transform: "translate(0,0)", offset: 1 });
      await fly(el, kf, dx ? ms + fx.sp(180) : ms, fx, { easing: "linear" });
      fx.sfx("place"); b.DC[c].push(s);
      // the pop: a short bounce of the landed disc (the disc "pops" into its place) and a ripple ring on the cell
      if (!fx.calm() && el.animate) { try { el.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: .4 }, { transform: "scale(1)" }], { duration: fx.sp(190), easing: "ease-out" }); } catch (e) { } }
    };
    /* a pop: the bottom disc leaves (to the keeper token when it is kept) and the column above drops one space */
    b.animPop = async function (s, c, keep) {
      var els = b.dEls[c] || [], bottom = els.shift(), cs = b.cs; if (!bottom) { b.DC[c].shift(); return; }
      bottom.classList.add("is-leaving");
      var flight = Promise.resolve(), tr = keep && !fx.calm() && fx.tokenRect ? fx.tokenRect(s) : null;
      if (tr) {
        var r0 = bottom.getBoundingClientRect(), gh = document.createElement("div");
        gh.className = "c4-disc c4-flyer " + (s ? "is-y" : "is-r"); gh.style.cssText = "position:fixed;left:" + r0.left + "px;top:" + r0.top + "px;width:" + r0.width + "px;height:" + r0.height + "px;z-index:60;pointer-events:none;--cs:" + cs + "px";
        document.body.appendChild(gh); bottom.style.visibility = "hidden";
        var dx = tr.left + tr.width / 2 - (r0.left + r0.width / 2), dy = tr.top + tr.height / 2 - (r0.top + r0.height / 2);
        flight = fly(gh, [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(.4)", opacity: .9 }], fx.sp(620), fx, { easing: "cubic-bezier(.3,.6,.3,1)" }).then(function () { gh.remove(); });
      } else flight = fly(bottom, [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(" + cs * 1.25 + "px)", opacity: 0 }], fx.sp(420), fx, { easing: "ease-in" });
      var shift = [];
      els.forEach(function (el) { el.style.setProperty("--dr", (+el.style.getPropertyValue("--dr")) + 1); shift.push(fly(el, [{ transform: "translateY(" + (-cs) + "px)" }, { transform: "translateY(0)" }], fx.sp(360), fx, { easing: "cubic-bezier(.5,0,.9,.6)", delay: fx.sp(180) })); });
      if (fx.calm()) await fx.wait(150);
      await Promise.all([flight].concat(shift));
      bottom.remove(); b.DC[c].shift();
      if (els.length) fx.sfx("place");
    };
    /* the swap rule: every disc changes colour, the sliders (fixed columns) stay as they are */
    b.animSwap = async function () {
      var all = Array.prototype.slice.call(discsEl.querySelectorAll(".c4-disc")), ps = [];
      all.forEach(function (el) {
        var c = +el.getAttribute("data-c"); if (b.fix.indexOf(c) >= 0) return;
        var o2 = 1 - (+el.getAttribute("data-o"));
        if (!fx.calm() && el.animate) ps.push(el.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)", offset: .5 }, { transform: "scaleX(1)" }], { duration: fx.sp(520), easing: "ease-in-out" }).finished.catch(function () { }));
        setTimeout(function () { el.setAttribute("data-o", o2); el.className = "c4-disc " + (o2 ? "is-y" : "is-r"); }, fx.calm() ? 0 : fx.sp(260));
      });
      await Promise.all(ps); if (fx.calm()) await fx.wait(150);
      b.DC = b.DC.map(function (a, c) { return b.fix.indexOf(c) >= 0 ? a : a.map(function (v) { return 1 - v; }); });
    };

    /* ---- pointer: a column from a screen x; taps and clicks, the mouse hovering ---- */
    b.colAt = function (x) {
      var r = hit.getBoundingClientRect(); if (!r.width || !b.W) return -1;
      var c = Math.floor((x - r.left) / (r.width / b.W)); return c < 0 ? 0 : c >= b.W ? b.W - 1 : c;
    };
    b.onPick = function (fn) { pickCb = fn; };
    b.onHover = function (fn) { hoverCb = fn; };
    hit.addEventListener("pointerdown", function (e) { lastType = e.pointerType || ""; });
    hit.addEventListener("pointermove", function (e) { if (hoverCb && (e.pointerType === "mouse" || e.pointerType === "pen")) hoverCb(b.colAt(e.clientX)); });
    hit.addEventListener("pointerleave", function (e) { if (hoverCb && (e.pointerType === "mouse" || e.pointerType === "pen")) hoverCb(-1); });
    hit.addEventListener("click", function (e) {
      if (!pickCb) return;
      var t = lastType || (e.pointerType || (e.detail === 0 ? "key" : "mouse")); lastType = "";
      pickCb(b.colAt(e.clientX), t);
    });
    return b;
  }
  NS.Board = { create: create, version: 1 };
})();
