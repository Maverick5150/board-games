/* Bingo parts: the shared look of the Bingo balls, cards, tickets, tote boards and pattern diagrams.
   One file for the Party TV table (firestick/games/bingo.js), the Party phone (bingo-phone.js) and the solo page (bingo/index.html), so a ball and a card look the same everywhere.

   window.Bingo.Parts (and module.exports in node). Dependency-free: no DOM is touched at import; every builder makes its elements with document.createElement when it is CALLED
   (pass opt.doc to build in another document, e.g. jsdom). It does not depend on firestick/. It uses window.Bingo.Engine (letterOf, patternCells, masksOf, marksOf) when that is loaded and has local fallbacks otherwise.
   The CSS is injected once, on the first call that builds an element (Parts.inject(doc) does it by hand; Parts.CSS is the text). Class prefix bgp-. Sizes come from CSS variables you can override on any parent:
   --cw / --ch (a card cell), --fs (its number size), --gap, --dot (the daub colour), --dotink (the number colour on a daub).

   Constants
     Parts.COL, Parts.INK  per-column colours: {B,I,N,G,O} -> ball colour / text colour on it. B #3e43c5, I #cd420b, N #f4efdc, G #058b53, O #f0b264. The letter is ALWAYS written too (colour is never the only cue).
     Parts.BALL90          the one colour of a 90-ball ball (#6d44d6): British bingo has no letters.
   Looks (plain data)
     Parts.look(n, o)      {l: "B"|..|"" (no letter in uk90), bg, deep, ink, letterInk} the colours of ball n; o = the game options ({version:"us75"|"uk90"}).
     Parts.contrastInk(hex) "#1b1630" or "#ffffff": the readable text colour on a colour.
   Builders (each returns a DOM element; the *HTML twins return the same markup as a string)
     Parts.ball(n, o, {size, cls})            a round ball: column colour, white disc with the letter over the number. size = px (sets font-size, everything is in em), cls = extra class.
     Parts.ballHTML(n, o, {size, cls})
     Parts.card(o, opt)    the American 5x5 card (o.version us75) or the British 3x9 ticket (uk90), chosen by o.version. opt:
         numbers  [25] or [27]  the card (0 = the free space / a blank)         daubs   [..] 0/1 per square, or null (the free space is shown marked)
         called   flags indexed by number, or an array of called numbers, or null: a small pip on called numbers that are not daubed (leave null to show nothing)
         hl       [indexes]   squares to ring (the pattern, or the winning line)  dot     daub colour "#rrggbb" (default #cf47dc)
         cw, ch   cell width / height in px (default 56x56 card, 40x52 ticket)   fs      number size px (default 44% of ch)
         onTap    function(index, number, element) -> makes the squares real buttons (blanks and the free space are not)
         cls      extra class      label  aria-label of the whole card
       Squares: .bgp-c with .is-free .is-daub .is-called .is-hl .is-blank, data-i (index) and data-n (number). Parts.cardMark(el, i, on) marks / unmarks one square in place (and restarts the pop).
     Parts.tote(o, opt)    the tote board: us75 5 rows B I N G O x 15; uk90 9 rows of 10. opt: called (array of called numbers, or flags), latest (number to pulse), cell / fs (px; when you give neither the size comes from the CSS variables --tc (a cell, default 40px) and --tf (its number, default 22px), which you may set in rem on a parent).
         Parts.toteUpdate(el, called, latest) re-marks a board in place (called numbers lit, the latest pulsing).
     Parts.pattern(o, pat, opt)  a small diagram of a pattern (pat = engine key: line corners blackout x t frame stamp z two house): opt px (cell px, default 14), alt (draw the other lines of "line" faintly, default true).
     Parts.cellsOf(o, pat)       {hl:[indexes], alt:[indexes], cols, rows} the squares a pattern diagram lights (the same squares engine.patternCells gives; "line" lights one row and shows the rest as alt).
     Parts.winCells(o, pat, card, called) -> [indexes] the squares of the first complete pattern line of card against the called flags (what the winning card rings), [] if none.
   Pure helpers used by the pages and tests
     Parts.callFlags(o, calls)   [0/1 per number 0..M] from an array of called numbers.
     Parts.rows90()              the 9 rows of the 90-ball tote board as arrays of numbers. */
(function (g) {
"use strict";
var BG = g.Bingo = g.Bingo || {};
var COL = { B: "#3e43c5", I: "#cd420b", N: "#f4efdc", G: "#058b53", O: "#f0b264" };
var INK = { B: "#ffffff", I: "#ffffff", N: "#1b1630", G: "#ffffff", O: "#1b1630" };
var DEEP = { B: "#262a86", I: "#8a2a05", N: "#cbc3a8", G: "#03573a", O: "#b9822c" };
var LINK = { B: "#3e43c5", I: "#c23c06", N: "#5a5340", G: "#047a49", O: "#8f5f0c" };   // the letter on the white disc
var BALL90 = "#6d44d6", DEEP90 = "#40298a", LET = "BINGO";
function is90(o) { return !!o && o.version === "uk90"; }
function dc(opt) { return (opt && opt.doc) || g.document; }
function letterOf(n, o) {
  if (is90(o)) return "";
  var en = BG.Engine; if (en && en.letterOf) return en.letterOf(n, o);
  return LET.charAt(Math.max(0, Math.min(4, Math.ceil(n / 15) - 1)));
}
function look(n, o) { var l = letterOf(n, o); if (!l) return { l: "", bg: BALL90, deep: DEEP90, ink: "#ffffff", letterInk: "#40298a" }; return { l: l, bg: COL[l], deep: DEEP[l], ink: INK[l], letterInk: LINK[l] }; }
function lum(hex) { var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function contrastInk(hex) { var y = lum(/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#cf47dc"); return 1.05 / (y + 0.05) >= (y + 0.05) / 0.0585 ? "#ffffff" : "#1b1630"; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function el(html, opt) { var t = dc(opt).createElement("div"); t.innerHTML = html; return t.firstChild; }

/* ---------- css ---------- */
var CSS = [
  ".bgp-ball{position:relative;display:inline-block;width:1em;height:1em;border-radius:50%;flex:none;vertical-align:middle;line-height:1;color:#17142a;",
  " background:radial-gradient(circle at 33% 26%,rgba(255,255,255,.62) 0,rgba(255,255,255,0) 34%),radial-gradient(circle at 50% 56%,var(--bc) 52%,var(--bd) 100%);box-shadow:0 .05em .1em rgba(0,0,0,.5),inset 0 -.05em .09em rgba(0,0,0,.28)}",
  ".bgp-ball__disc{position:absolute;left:19%;top:19%;width:62%;height:62%;border-radius:50%;background:radial-gradient(circle at 40% 30%,#fff 0,#f6f2e6 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:inset 0 0 0 .012em rgba(0,0,0,.18)}",
  ".bgp-ball__l{font:800 .19em/1 system-ui,'Segoe UI',Roboto,sans-serif;color:var(--bl);letter-spacing:.02em;margin-bottom:.01em}",
  ".bgp-ball__n{font:800 .33em/1 system-ui,'Segoe UI',Roboto,sans-serif;color:#17142a;font-variant-numeric:tabular-nums}",
  ".bgp-ball.is-90 .bgp-ball__n{font-size:.38em}",
  ".bgp-card{display:inline-block;--cw:56px;--ch:56px;--gap:4px;--dot:#cf47dc;--dotink:#ffffff;--ds:min(var(--cw),var(--ch));color:#1b1630;background:#fbf6e8;border-radius:10px;padding:6px;box-shadow:0 2px 8px rgba(0,0,0,.35),inset 0 0 0 1px rgba(60,40,10,.18);max-width:100%;box-sizing:border-box}",
  ".bgp-hdr{display:grid;grid-template-columns:repeat(5,var(--cw));gap:var(--gap);margin-bottom:var(--gap)}",
  ".bgp-hdr b{display:grid;place-items:center;height:calc(var(--ch) * .5);border-radius:6px;font:800 calc(var(--ch) * .34)/1 system-ui,'Segoe UI',Roboto,sans-serif;letter-spacing:.04em}",
  ".bgp-grid{display:grid;gap:var(--gap)}",
  ".bgp-us .bgp-grid{grid-template-columns:repeat(5,var(--cw))}",
  ".bgp-uk .bgp-grid{grid-template-columns:repeat(9,var(--cw))}",
  ".bgp-c{position:relative;display:grid;place-items:center;width:var(--cw);height:var(--ch);margin:0;padding:0;border:0;border-radius:6px;background:#fffdf5;color:#1b1630;box-shadow:inset 0 0 0 1.5px rgba(60,40,10,.22);font:inherit;overflow:hidden;-webkit-tap-highlight-color:transparent}",
  "button.bgp-c{cursor:pointer;touch-action:manipulation}",
  ".bgp-n{position:relative;z-index:2;font:800 var(--fs,calc(var(--ch) * .44))/1 system-ui,'Segoe UI',Roboto,sans-serif;font-variant-numeric:tabular-nums}",
  ".bgp-c .bgp-dot{position:absolute;left:50%;top:50%;width:var(--dw,var(--ds));height:var(--dh,var(--ds));margin:calc(var(--dh,var(--ds)) / -2) 0 0 calc(var(--dw,var(--ds)) / -2);border-radius:var(--dr,50%);z-index:1;opacity:0;transform:scale(.3);",
  " background:radial-gradient(circle at 36% 30%,rgba(255,255,255,.55) 0,rgba(255,255,255,0) 40%),var(--dot);box-shadow:0 0 0 2px rgba(0,0,0,.28),0 1px 3px rgba(0,0,0,.35);transition:transform .16s cubic-bezier(.3,1.5,.5,1),opacity .1s}",
  ".bgp-c.is-daub .bgp-dot{opacity:.94;transform:scale(var(--dz,.86))}",
  /* (Dec 2026) a ticket square is narrow: its daub is the square's own shape, a little smaller, so the white figure never runs off a round daub onto the paper */
  ".bgp-uk{--dw:var(--cw);--dh:min(var(--ch),calc(var(--cw) * 1.3));--dr:34%;--dz:.96}",
  ".bgp-c.is-daub .bgp-n{color:var(--dotink)}",
  ".bgp-c.is-pop .bgp-dot{animation:bgp-pop .32s cubic-bezier(.3,1.6,.5,1)}",
  "@keyframes bgp-pop{0%{transform:scale(1.6);opacity:.2}100%{transform:scale(var(--dz,.86));opacity:.94}}",
  ".bgp-c.is-free .bgp-n{font-size:calc(var(--ch) * .27);letter-spacing:.04em}",
  ".bgp-card .bgp-c.is-free .bgp-n.bgp-star{display:block;width:calc(var(--ds) * .56);height:calc(var(--ds) * .56);font-size:0;letter-spacing:0}.bgp-star svg{display:block;width:100%;height:100%}",   /* a small card: a star, as many printed cards have (the word FREE no longer fits at a readable size) */
  ".bgp-c.is-blank{background:repeating-linear-gradient(135deg,#efe7cf 0 5px,#e6dcbd 5px 10px);box-shadow:inset 0 0 0 1.5px rgba(60,40,10,.12)}",
  ".bgp-c.is-called:not(.is-daub)::after{content:'';position:absolute;right:3px;top:3px;width:calc(var(--ch) * .16);height:calc(var(--ch) * .16);border-radius:50%;background:var(--dot);opacity:.9;z-index:2}",
  ".bgp-c.is-hl{box-shadow:inset 0 0 0 3px #f2b705,0 0 0 2px rgba(242,183,5,.55)}",
  ".bgp-c.is-nope{animation:bgp-nope .32s}@keyframes bgp-nope{20%{transform:translateX(-3px)}60%{transform:translateX(3px)}}",
  ".bgp-card.is-pend .bgp-c:not(.is-daub):not(.is-blank){opacity:1}",
  ".bgp-tote{display:grid;gap:3px;--tc:40px;--tf:22px;color:#e8e2f2}",
  ".bgp-tr{display:grid;gap:3px;align-items:stretch}",
  ".bgp-tl{display:grid;place-items:center;border-radius:8px;font:800 calc(var(--tc) * .62)/1 system-ui,'Segoe UI',Roboto,sans-serif;width:var(--tc)}",
  ".bgp-t{display:grid;place-items:center;height:var(--tc);border-radius:7px;font:700 var(--tf)/1 system-ui,'Segoe UI',Roboto,sans-serif;font-variant-numeric:tabular-nums;color:#a9a3c4;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}",
  ".bgp-t.is-on{color:var(--tk);background:var(--tb);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25),0 1px 3px rgba(0,0,0,.4);font-weight:800}",
  /* the latest ball: a white rim in the gap round its own square that brightens and dims; it never grows over the numbers beside it (Dec 2026) */
  ".bgp-t.is-latest{animation:bgp-pulse 1.1s ease-in-out infinite;box-shadow:0 0 0 3px #fff,inset 0 0 0 1px rgba(0,0,0,.3);position:relative;z-index:2}",
  "@keyframes bgp-pulse{50%{filter:brightness(1.3) saturate(1.1)}}",
  ".bgp-pat{display:inline-grid;gap:2px;--px:14px;vertical-align:middle}",
  ".bgp-p{width:var(--px);height:var(--px);border-radius:3px;background:rgba(255,255,255,.1)}",
  ".bgp-p.is-hl{background:#f2b705;box-shadow:0 0 0 1px rgba(255,255,255,.5)}",
  ".bgp-p.is-alt{background:rgba(242,183,5,.3)}",
  ".bgp-p.is-gap{background:transparent}",
  "@media (prefers-reduced-motion:reduce){.bgp-t.is-latest,.bgp-c.is-pop .bgp-dot,.bgp-c.is-nope{animation:none}.bgp-c .bgp-dot{transition:none}}"
].join("\n");
function inject(doc) { doc = doc || g.document; if (!doc || !doc.head || doc.getElementById("bgp-css")) return; var s = doc.createElement("style"); s.id = "bgp-css"; s.textContent = CSS; doc.head.appendChild(s); }
function prep(opt) { var d = dc(opt); if (d) inject(d); }

/* ---------- balls ---------- */
function ballHTML(n, o, opt) {
  opt = opt || {}; var k = look(n, o);
  return '<span class="bgp-ball' + (is90(o) ? " is-90" : "") + (opt.cls ? " " + esc(opt.cls) : "") + '" role="img" aria-label="' + (k.l ? k.l + " " : "") + n + '" style="--bc:' + k.bg + ";--bd:" + k.deep + ";--bl:" + k.letterInk + (opt.size ? ";font-size:" + opt.size + "px" : "") + '">' +
    '<span class="bgp-ball__disc">' + (k.l ? '<b class="bgp-ball__l">' + k.l + "</b>" : "") + '<b class="bgp-ball__n">' + n + "</b></span></span>";
}
function ball(n, o, opt) { prep(opt); return el(ballHTML(n, o, opt), opt); }

/* ---------- cards ---------- */
function flagsOf(called, M) { var f = [], i; if (!called) return null; if (called.length === M + 1) return called; for (i = 0; i <= M; i++) f.push(0); called.forEach(function (n) { if (n >= 1 && n <= M) f[n] = 1; }); return f; }
function callFlags(o, calls) { var M = is90(o) ? 90 : 75, f = [], i; for (i = 0; i <= M; i++) f.push(0); (calls || []).forEach(function (n) { if (n >= 1 && n <= M) f[n] = 1; }); return f; }
var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3 5.6 21l1.6-7.1L1.8 9.1 9 8.4z" fill="currentColor" stroke="rgba(0,0,0,.25)" stroke-width=".8" stroke-linejoin="round"/></svg>';
function card(o, opt) {
  opt = opt || {}; prep(opt);
  var uk = is90(o), nums = opt.numbers || [], dbs = opt.daubs || null, M = uk ? 90 : 75, fl = opt.called ? flagsOf(opt.called, M) : null, hl = {}, i, html = "";
  (opt.hl || []).forEach(function (x) { hl[x] = 1; });
  var cw = opt.cw || (uk ? 40 : 56), ch = opt.ch || (uk ? 52 : 56), dot = opt.dot || "#cf47dc";
  html += '<div class="bgp-card ' + (uk ? "bgp-uk" : "bgp-us") + (opt.cls ? " " + esc(opt.cls) : "") + '" role="group" aria-label="' + esc(opt.label || (uk ? "Bingo ticket" : "Bingo card")) + '" style="--cw:' + cw + "px;--ch:" + ch + "px;--dot:" + dot + ";--dotink:" + contrastInk(dot) + (opt.fs ? ";--fs:" + opt.fs + "px" : "") + (opt.gap != null ? ";--gap:" + opt.gap + "px" : "") + '">';
  if (!uk) { html += '<div class="bgp-hdr">'; for (i = 0; i < 5; i++) html += '<b style="background:' + COL[LET[i]] + ";color:" + INK[LET[i]] + '">' + LET[i] + "</b>"; html += "</div>"; }
  html += '<div class="bgp-grid">';
  for (i = 0; i < nums.length; i++) {
    var n = nums[i], blank = n === 0 && uk, free = n === 0 && !uk, on = free ? true : !!(dbs && dbs[i]), cls = "bgp-c" + (blank ? " is-blank" : "") + (free ? " is-free" : "") + (on && !blank ? " is-daub" : "") + (!on && fl && n > 0 && fl[n] ? " is-called" : "") + (hl[i] ? " is-hl" : "");
    var tag = opt.onTap && !blank && !free ? "button" : "div";
    html += "<" + tag + (tag === "button" ? ' type="button"' : "") + ' class="' + cls + '" data-i="' + i + '" data-n="' + n + '"' + (blank ? ' aria-hidden="true"' : ' aria-label="' + (free ? "Free space" : (letterOf(n, o) ? letterOf(n, o) + " " : "") + n + (on ? ", marked" : "")) + '"') + ">" + (blank ? "" : '<i class="bgp-dot"></i>' + (free && ch < 42 ? '<span class="bgp-n bgp-star">' + STAR + "</span>" : '<span class="bgp-n">' + (free ? "FREE" : n) + "</span>")) + "</" + tag + ">";
  }
  html += "</div></div>";
  var c = el(html, opt);
  if (opt.onTap) c.addEventListener("click", function (ev) { var t = ev.target && ev.target.closest ? ev.target.closest("button.bgp-c") : null; if (t && c.contains(t)) opt.onTap(+t.getAttribute("data-i"), +t.getAttribute("data-n"), t); });
  return c;
}
function cardMark(c, i, on) {
  var cell = c.querySelector('.bgp-c[data-i="' + i + '"]'); if (!cell) return null;
  var was = cell.classList.contains("is-daub"); cell.classList.toggle("is-daub", !!on);
  var lab =cell.getAttribute("aria-label") || ""; cell.setAttribute("aria-label", lab.replace(/, marked$/, "") + (on ? ", marked" : ""));
  if (on && !was) { cell.classList.remove("is-pop"); void cell.offsetWidth; cell.classList.add("is-pop"); }
  return cell;
}

/* ---------- tote board ---------- */
function rows90() { var r = [], a, i, j; for (i = 0; i < 9; i++) { a = []; for (j = 1; j <= 10; j++) a.push(i * 10 + j); r.push(a); } return r; }
function tote(o, opt) {
  opt = opt || {}; prep(opt);
  var uk = is90(o), cell = opt.cell || 40, fs = opt.fs || Math.round(cell * 0.55), M = uk ? 90 : 75, html = "", r, c, n;
  html += '<div class="bgp-tote ' + (uk ? "is-90" : "is-75") + '" role="group" aria-label="Called numbers"' + (opt.cell || opt.fs ? ' style="--tc:' + cell + "px;--tf:" + fs + 'px"' : "") + ">";
  for (r = 0; r < (uk ? 9 : 5); r++) {
    html += '<div class="bgp-tr" style="grid-template-columns:' + (uk ? "" : "var(--tc) ") + "repeat(" + (uk ? 10 : 15) + ',minmax(0,1fr))">';
    if (!uk) html += '<b class="bgp-tl" style="height:var(--tc);background:' + COL[LET[r]] + ";color:" + INK[LET[r]] + '">' + LET[r] + "</b>";
    for (c = 0; c < (uk ? 10 : 15); c++) {
      n = uk ? r * 10 + c + 1 : r * 15 + c + 1; var k = look(n, o);
      html += '<span class="bgp-t" data-n="' + n + '" style="--tb:' + k.bg + ";--tk:" + k.ink + '">' + n + "</span>";
    }
    html += "</div>";
  }
  html += "</div>";
  var t = el(html, opt); toteUpdate(t, opt.called || [], opt.latest || 0, opt); return t;
}
function toteUpdate(t, called, latest, opt) {
  var uk = t.classList.contains("is-90"), fl = flagsOf(called || [], uk ? 90 : 75), cells = t.querySelectorAll(".bgp-t"), i, n;
  for (i = 0; i < cells.length; i++) { n = +cells[i].getAttribute("data-n"); cells[i].classList.toggle("is-on", !!(fl && fl[n])); cells[i].classList.toggle("is-latest", n === latest && !!(fl && fl[n])); }
  return t;
}

/* ---------- pattern diagrams ---------- */
var US = (function () {
  var m = {}, r, c, a, L = [];
  for (r = 0; r < 5; r++) { a = []; for (c = 0; c < 5; c++) a.push(r * 5 + c); L.push(a); }
  for (c = 0; c < 5; c++) { a = []; for (r = 0; r < 5; r++) a.push(r * 5 + c); L.push(a); }
  L.push([0, 6, 12, 18, 24]); L.push([4, 8, 12, 16, 20]);
  m.line = L; m.corners = [[0, 4, 20, 24]]; a = []; for (r = 0; r < 25; r++) a.push(r); m.blackout = [a];
  m.x = [[0, 4, 6, 8, 12, 16, 18, 20, 24]]; m.t = [[0, 1, 2, 3, 4, 7, 12, 17, 22]]; m.frame = [[0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24]]; m.stamp = [[3, 4, 8, 9]]; m.z = [[0, 1, 2, 3, 4, 8, 12, 16, 20, 21, 22, 23, 24]];
  return m;
})();
var CANON = [[0, 1, 3, 5, 7], [1, 2, 4, 6, 8], [0, 2, 4, 6, 8]];   // a sample ticket: which of the 9 columns hold a number in each row
function canonTicket() { var t = [], r, c; for (r = 0; r < 3; r++) for (c = 0; c < 9; c++) t.push(CANON[r].indexOf(c) >= 0 ? 1 : 0); return t; }
function ticketLines(pat) {
  var rows = [[], [], []], r, c, t = canonTicket();
  for (r = 0; r < 3; r++) for (c = 0; c < 9; c++) if (t[r * 9 + c]) rows[r].push(r * 9 + c);
  if (pat === "line") return rows;
  if (pat === "two") return [rows[0].concat(rows[1])];
  if (pat === "house") return [rows[0].concat(rows[1], rows[2])];
  if (pat === "corners") return [[rows[0][0], rows[0][rows[0].length - 1], rows[2][0], rows[2][rows[2].length - 1]]];
  return [];
}
function cellsOf(o, pat) {
  var uk = is90(o), hl, alt = [], m, seen;
  if (uk) { var L = ticketLines(pat); hl = (pat === "line" ? L[1] : (L[0] || [])).slice(); return { hl: hl, alt: [], cols: 9, rows: 3, ticket: canonTicket() }; }
  var en = BG.Engine, all = (en && en.patternCells) ? en.patternCells(o, pat, null) : null;
  if (pat === "line") { hl = US.line[2].slice(); seen = {}; hl.forEach(function (x) { seen[x] = 1; }); (all || [].concat.apply([], US.line)).forEach(function (x) { if (!seen[x]) { seen[x] = 1; alt.push(x); } }); alt.sort(function (a, b) { return a - b; }); return { hl: hl, alt: alt, cols: 5, rows: 5 }; }
  if (!all) { all = []; seen = {}; (US[pat] || US.line).forEach(function (mm) { mm.forEach(function (x) { if (!seen[x]) { seen[x] = 1; all.push(x); } }); }); all.sort(function (a, b) { return a - b; }); }
  return { hl: all.slice(), alt: [], cols: 5, rows: 5 };
}
function pattern(o, pat, opt) {
  opt = opt || {}; prep(opt);
  var cs = cellsOf(o, pat), hl = {}, alt = {}, html = "", i, n = cs.cols * cs.rows;
  cs.hl.forEach(function (x) { hl[x] = 1; }); if (opt.alt !== false) cs.alt.forEach(function (x) { alt[x] = 1; });
  html += '<span class="bgp-pat" role="img" aria-label="' + esc((BG.Engine && BG.Engine.PNAME && BG.Engine.PNAME[pat]) || pat) + '" style="--px:' + (opt.px || 14) + "px;grid-template-columns:repeat(" + cs.cols + ',var(--px))">';
  for (i = 0; i < n; i++) html += '<i class="bgp-p' + (hl[i] ? " is-hl" : alt[i] ? " is-alt" : "") + (cs.ticket && !cs.ticket[i] ? " is-gap" : "") + '"></i>';
  html += "</span>";
  return el(html, opt);
}
function winCells(o, pat, nums, called) {
  var en = BG.Engine, fl = flagsOf(called || [], is90(o) ? 90 : 75), mk = [], i, ms, m, ok;
  if (!en || !en.masksOf) return [];
  for (i = 0; i < nums.length; i++) mk.push(nums[i] === 0 ? 1 : (fl && fl[nums[i]] ? 1 : 0));
  ms = en.masksOf(o, pat, nums);
  for (m = 0; m < ms.length; m++) { ok = true; for (i = 0; i < ms[m].length; i++) if (!mk[ms[m][i]]) { ok = false; break; } if (ok) return ms[m].slice(); }
  return [];
}

var Parts = { VERSION: 1, COL: COL, INK: INK, BALL90: BALL90, CSS: CSS, look: look, contrastInk: contrastInk, inject: inject, ball: ball, ballHTML: ballHTML, card: card, cardMark: cardMark, tote: tote, toteUpdate: toteUpdate, pattern: pattern, cellsOf: cellsOf, winCells: winCells, callFlags: callFlags, rows90: rows90 };
BG.Parts = Parts;
if (typeof module !== "undefined" && module.exports) module.exports = Parts;
})(typeof window !== "undefined" ? window : globalThis);
