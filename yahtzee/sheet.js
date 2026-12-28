/* YAHTZEE SCORE SHEET - the paper score pad, drawn from plain data. window.Yahtzee.Sheet (alias window.YahtzeeSheet). Plain ES5, no engine and no game.js needed: the solo page
   draws it today; the Party TV table and the Party phone can draw the very same sheet (give them the same CSS variables and call update() with a snapshot model).
   It injects its own <style id="ys-style"> (every class starts with ys-) the first time render() runs. Nothing here decides a rule: it draws what it is given.

   THE LOOK. A cream paper card with dark printed ink, two framed sections (UPPER SECTION, LOWER SECTION), a "how to score" line next to every box, a score column per player
   (Triple Yahtzee: three columns per player, headed 1 2 3, like three pads side by side), the Yahtzee bonus as a row of check boxes (a tick for each bonus, 100 each), the totals the
   way the pad prints them, scores written in blue pen, the points an open box WOULD give in faint grey pencil, a zero written as 0, the player on turn marked in yellow highlighter.
   Original art only: the box names and the scoring lines are rules wording; the lettering is the page's own fonts (var(--font-ui), var(--font-display)).

   API
     Sheet.render(container, spec, opts) -> handle        (builds the DOM once per game; call it again for a new game or a new player list)
       spec = {
         version : "yahtzee" | "yatzy" | "triple"                   picks the printed texts
         cats    : [{id, name, sec:"upper"|"lower", face, how}]     = Engine.categories(version) (display order; face 1..6 for the upper boxes)
         nCols   : 1 | 3                                            columns per player (Engine.versionInfo(version).cols)
         players : [{name, seat}]                                   seat = the theme's seat colour number for data-seat (1..10), optional
         ubAt    : 63, ubVal : 35 (50 for Yatzy), ybVal : 100, showYb : true|false   the printed bonus lines (showYb: the Yahtzee bonus row; false for Yatzy or bonus off)
       }
       opts = { onPick(seat, boxId, col, event)   a person tapped an open box that update() said may be picked (col = 0..nCols-1)
                label(name) -> text               optional: the name printed in a column header (default: the player's name) }
     handle.update(model)                                      (cheap: only cells that changed are touched; call it as often as you like)
       model = {
         cur     : seat on turn, or -1                           that column header and column are highlighted
         view    : -1 = every player | a seat = that player alone  (phones: one card at a time)
         how     : "full" | "short" | "inline" | "off"           the how-to-score text: under the name | the compact words (three columns on a phone) | on the name's line | hidden
         fit     : true = the rows share the height of the container (the TV: no scrolling); false = rows keep --ys-rowh and the container scrolls
         players : [{ tot (the grand total), cols:[{ card:{boxId: score|null}, up, ub, yb, tot }] }]    one entry in cols for yahtzee / yatzy, three for triple (the snapshot's players[i].cols)
         prev    : null | { seat, on, cells:{ "<boxId>|<col>": { pts, ok, joker, why, pick } } }
                   what the seat on turn could write now (the engine's potential(): ok = the rules allow it). on = a person may tap now (the cells become buttons).
                   ok:false cells are drawn off with a dash; pick:true marks the cell the person has picked (highlighter + pen ring).
         newCell : null | {s, c, col}                            the box just written: a yellow flash
       }
     handle.el  (the sheet element), handle.cell(seat, boxId, col) -> {cell, btn, v}  (tests, hover, focus), handle.nCols, handle.n
     Sheet.modelFromSnapshot(snap, o) -> model    the engine's snapshot(G, seat) (a Party phone or TV; seat -1 = the TV): o = {view, how, fit, pick:{c,col}|null, on:true, why:"text for ok:false cells"}
     Sheet.specFromSnapshot(snap, o) -> spec      o = {seatNo(i)}: the theme seat number of player i (default: the page's eight colours)
     Sheet.text(version, cat, mode) -> the printed name / how-to-score text of a box (mode "full" | "short"); Sheet.NAMES, Sheet.HOW, Sheet.SHORT
   CSS variables the host may set on the container or an ancestor: --ys-f (font size, default 14px), --ys-lw (label column width), --ys-rowh (row height, default 2.75rem; 0 on the TV),
   --ys-cw (smallest score column width: when n x cw does not fit the sheet scrolls sideways under a sticky label column), --ys-cmax (widest score column).
   DOM: .ys-sheet > .ys-head (.ys-r--hd with .ys-h[data-s][data-seat] per player, and for Triple .ys-r--cols with .ys-hc[data-s][data-col]) + .ys-sec--upper / .ys-sec--lower
   with .ys-r rows ([data-r] = box id or sum id: utot ub up | yb low up2 tot | all) holding .ys-l (label) and .ys-c[data-s][data-col] cells; a box cell holds
   button.ys-bx[data-r][data-s][data-col] > .ys-v + .ys-w. Cell states are classes: is-done is-zero is-prev is-joker is-sel is-no is-open is-cur is-new is-hv (is-hv is the host's hover).
   A box button is enabled only for a cell that is is-prev (may be picked) while prev.on; an is-no cell is off and its label and small text say why. */
(function (g) {
"use strict";
var YZ = g.Yahtzee = g.Yahtzee || {};
if (YZ.Sheet && YZ.Sheet.VERSION >= 1) return;

var SEATS = [2, 7, 8, 4, 5, 10, 3, 1];     // the page's eight seat colours (blue, orange, pink, yellow, purple, bronze, green, red)
var FACES = ["Ones", "Twos", "Threes", "Fours", "Fives", "Sixes"];
/* the pad's own printed lines (rules wording). Upper boxes: "Count and add only Ones". */
var NAMES = { k3: "3 of a Kind", k4: "4 of a Kind", sstraight: "Sm. Straight", lstraight: "Lg. Straight" };      // Yahtzee and Triple: the abbreviations the pad prints
var HOW = { k3: "Add total of all dice", k4: "Add total of all dice", fullhouse: "SCORE 25", sstraight: "Sequence of 4 · SCORE 30", lstraight: "Sequence of 5 · SCORE 40",
  yahtzee: "5 of a kind · SCORE 50", chance: "Score total of all 5 dice" };
var SHORT = { k3: "Add all dice", k4: "Add all dice", fullhouse: "Score 25", sstraight: "Seq. of 4 = 30", lstraight: "Seq. of 5 = 40", yahtzee: "5 alike = 50", chance: "Add all dice" };
var FACEN = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };
function isY(v) { return v !== "yatzy"; }
function text(version, cat, mode) {
  var f = FACEN[cat.id];
  if (mode === "name") return (isY(version) && NAMES[cat.id]) || cat.name;
  if (isY(version)) {
    if (f) return mode === "short" ? "Add " + f + "s" : "Count and add only " + FACES[f - 1];
    return (mode === "short" ? SHORT[cat.id] : HOW[cat.id]) || cat.how || "";
  }
  return cat.how || "";                                   // Yatzy: the engine's own lines
}

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var PIP = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[6.5, 6.5], [12, 12], [17.5, 17.5]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[6.5, 6.5], [17.5, 6.5], [12, 12], [6.5, 17.5], [17.5, 17.5]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
function dieIcon(v) {
  var s = '<svg class="ys-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="1.6" y="1.6" width="20.8" height="20.8" rx="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/>', p = PIP[v] || [], i;
  for (i = 0; i < p.length; i++) s += '<circle cx="' + p[i][0] + '" cy="' + p[i][1] + '" r="1.85" fill="currentColor"/>';
  return s + "</svg>";
}
var TICK = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3.6 11.2l4.4 4.6 8.4-11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------------- the paper ---------------- */
var CSS = [
".ys-sheet{--ys-paper:#f7f1de;--ys-paper2:#eee5c8;--ys-ink:#1c2135;--ys-ink2:#4a5166;--ys-rule:#2b3148;--ys-soft:rgba(43,49,72,.4);--ys-pen:#163a9c;--ys-pencil:#5d6373;--ys-mark:#ffe27a;--ys-mark2:#fff0b0;--ys-band:#232a45;--ys-bandtx:#f7f1de;",
"  --ys-n:1;--ys-cols:1;position:relative;box-sizing:border-box;width:100%;min-height:100%;display:flex;flex-direction:column;padding:.4em .3em .6em;",
"  background:var(--ys-paper);background-image:radial-gradient(rgba(60,50,20,.045) 1px,transparent 1.4px),linear-gradient(180deg,rgba(255,255,255,.35),rgba(120,100,40,.07));background-size:5px 5px,100% 100%;",
"  color:var(--ys-ink);font:500 var(--ys-f,14px)/1.15 var(--font-ui,system-ui,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif);text-align:left;-webkit-text-size-adjust:100%}",
".ys-sheet *,.ys-sheet *::before,.ys-sheet *::after{box-sizing:border-box}",
".ys-sheet .is-off{display:none !important}",
".ys-sheet:not(.is-fit){min-width:calc(var(--ys-lw,9.5rem) + var(--ys-n) * var(--ys-cw,0px) + .6em)}",
".ys-sheet.is-solo.is-c1{min-width:0}",
".ys-sheet.is-solo.is-c1 .ys-r{grid-template-columns:minmax(0,1fr) minmax(var(--ys-cw,5.5rem),var(--ys-cmax,9rem))}",
".ys-sheet.is-solo.is-c1 .ys-h{grid-column:2}",
/* one card (a phone): the name over the column is never cut; its cell grows to the name's width */
".ys-sheet.is-solo.is-c1 .ys-r--hd{grid-template-columns:minmax(0,1fr) minmax(var(--ys-cw,5.5rem),max-content)}.ys-sheet.is-solo.is-c1 .ys-h{padding-left:.5em;padding-right:.5em}",
".ys-head{position:sticky;top:0;z-index:5;background:var(--ys-paper);margin:0 -.3em;padding:0 .3em}",
".ys-r{display:grid;grid-template-columns:var(--ys-lw,9.5rem) repeat(var(--ys-n),minmax(var(--ys-cw,0px),var(--ys-cmax,1fr)));position:relative;min-width:0;min-height:calc(var(--ys-rowh,2.75rem) + 1px);border-top:1px solid var(--ys-rule);--ys-lbg:var(--ys-paper)}",
".ys-sec{margin:.4em 0 .2em;border:.15em solid var(--ys-rule);border-radius:.4em;background:var(--ys-paper)}",
".ys-sec .ys-r:first-child{border-top:0}",
".ys-r--hd,.ys-r--cols{border-top:0;min-height:0}",
".ys-l{position:sticky;left:0;z-index:2;display:flex;align-items:center;gap:.5em;min-width:0;padding:.2em .5em .2em .5em;background:var(--ys-lbg)}",
".ys-lt{min-width:0;flex:1 1 auto}",
".ys-ico{flex:none;width:1.85em;height:1.85em;color:var(--ys-ink)}",
".ys-ln{display:block;min-width:0;font-weight:800;font-size:.86em;letter-spacing:.04em;text-transform:uppercase;line-height:1.15;overflow-wrap:anywhere}",
".ys-sheet.is-fit.is-c3 .ys-ln{letter-spacing:0;text-transform:none}",   /* the TV, Triple Yahtzee (six score columns or more): in capitals the box names had too little room ("3 of a Kind", not "3 OF A KIND"): they stay 16 px */
".ys-sheet.is-two.is-fit.is-c3 .ys-sec .ys-r--yb{flex:0 0 auto}",
".ys-sheet.is-fit.is-c3.is-tight .ys-bx{padding:0;border-width:.1em}.ys-sheet.is-fit.is-c3.is-tight .ys-sec .ys-l{padding-left:.2em;padding-right:.2em}",   /* six narrow score columns: a 16 px "30" fits its box, the box names get the room */
".ys-sheet.is-fit.is-c3.is-tight .ys-sec .ys-c--sum .ys-v{font-size:max(1em,var(--ys-floor,.875rem));letter-spacing:-.02em}",   /* a total of three figures fits a narrow column at 16 px */   /* its two lines ("Yahtzee / Bonus") take what they need; the other rows share the rest */
".ys-ls{display:none}.ys-sheet.how-off .ys-ln.has-short .ys-lf{display:none}.ys-sheet.how-off .ys-ln.has-short .ys-ls{display:inline}",
".ys-how{display:block;min-width:0;margin-top:.12em;font-weight:600;font-size:max(.76em,12px);line-height:1.22;color:var(--ys-ink2)}",
".ys-sheet.how-off .ys-how{display:none}",
".ys-sheet.how-inline .ys-lt{display:flex;align-items:baseline;gap:.6em;white-space:nowrap;overflow:hidden}",
".ys-sheet.how-inline .ys-ln{flex:none}",
".ys-sheet.how-inline .ys-how{flex:1 1 0;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis}",
".ys-sheet.how-inline .ys-lt .ys-ln,.ys-sheet.is-fit .ys-ln{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
/* head */
".ys-r--hd .ys-l{align-items:flex-end;padding-bottom:.35em;background:var(--ys-paper)}",
".ys-title{display:block;font:400 1.5em/1 var(--font-display,Georgia,serif);color:var(--ys-ink);letter-spacing:-.01em}",
".ys-sub{display:block;margin-top:.2em;font-weight:800;font-size:max(.62em,12px);letter-spacing:.14em;text-transform:uppercase;color:var(--ys-ink2)}",
".ys-h{grid-column:span var(--ys-cols);position:relative;display:flex;align-items:center;justify-content:center;gap:.35em;min-width:0;padding:.7em .3em .35em;font-weight:800;font-size:1.02em;text-align:center;border-left:.12em solid var(--ys-rule);border-bottom:.12em solid var(--ys-rule)}",
".ys-h::before{content:\"\";position:absolute;left:.2em;right:.2em;top:.15em;height:.3em;border-radius:.15em;background:var(--seat,#888)}",
".ys-nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
".ys-tn{display:none;flex:none;border-left:.55em solid var(--ys-ink);border-top:.36em solid transparent;border-bottom:.36em solid transparent}",
".ys-h.is-cur{background:var(--ys-mark)}.ys-h.is-cur .ys-tn{display:inline-block}",
".ys-hc{display:flex;align-items:center;justify-content:center;min-width:0;padding:.15em 0;border-left:1px solid var(--ys-soft);font-weight:800;font-size:.9em;color:var(--ys-ink2);border-bottom:.12em solid var(--ys-rule)}",
".ys-hc.is-c0{border-left:.12em solid var(--ys-rule)}.ys-hc.is-cur{background:var(--ys-mark);color:var(--ys-ink)}",
".ys-r--cols .ys-l{justify-content:flex-end;font-weight:800;font-size:max(.62em,12px);letter-spacing:.14em;text-transform:uppercase;color:var(--ys-ink2);padding-top:0;padding-bottom:0}",
/* bands */
".ys-r--band{min-height:0;background:var(--ys-band);color:var(--ys-bandtx);border-top:0;--ys-lbg:var(--ys-band);border-radius:.25em .25em 0 0}",
".ys-r--band .ys-l{justify-content:space-between;padding:.35em .5em;font-weight:800;font-size:max(.7em,12px);letter-spacing:.14em;text-transform:uppercase;gap:.4em}",
".ys-r--band .ys-l span:last-child{font-size:1em;letter-spacing:.1em;opacity:.78}",
".ys-bf{grid-column:2 / -1}",
".ys-sheet.how-off .ys-r--band .ys-l span:last-child{display:none}",
/* cells */
".ys-c{position:relative;display:flex;align-items:stretch;justify-content:center;min-width:0;min-height:0;border-left:1px solid var(--ys-soft);font-variant-numeric:tabular-nums}",
".ys-c.is-c0{border-left:.12em solid var(--ys-rule)}",
".ys-c.is-cur,.ys-hc.is-cur{background-color:rgba(255,226,122,.3)}",
".ys-bx{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:.25em;min-width:0;margin:0;padding:0 .15em;border:.14em solid transparent;background:none;background-clip:padding-box;color:inherit;font:inherit;text-align:center;cursor:default;border-radius:.4em;-webkit-appearance:none;appearance:none}",
".ys-bx:not(:disabled){cursor:pointer}.ys-bx:disabled{color:inherit;opacity:1}",
".ys-v{min-width:0;white-space:nowrap;font-weight:800;font-size:1.14em;color:var(--ys-pen)}",
".ys-c--sum{align-items:center}.ys-c--sum .ys-v{flex:1;text-align:center}",
".ys-w{display:none;order:-1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:max(.7em,12px);font-style:normal;color:var(--ys-ink2)}",
".ys-sheet.is-c1:not(.is-tight) .ys-w{display:block}",
".ys-of{margin-left:.15em;font-weight:600;font-size:max(.62em,12px);color:var(--ys-ink2)}.ys-sheet.is-tight .ys-of{display:none}",
".ys-c.is-zero .ys-v{color:var(--ys-pen)}",
".ys-c.is-prev .ys-bx{color:var(--ys-pencil);font-style:italic}",
".ys-c.is-prev .ys-v{color:var(--ys-pencil);font-weight:600;text-decoration:underline dotted rgba(93,99,115,.85);text-underline-offset:.22em}",
".ys-c.is-prev.is-joker .ys-v::before{content:\"J \";font-style:normal;font-weight:800;color:var(--ys-red)}",
".ys-c.is-sel .ys-bx{font-style:normal;background:var(--ys-mark);box-shadow:inset 0 0 0 .16em var(--ys-pen)}",
".ys-c.is-sel .ys-v{color:var(--ys-ink);font-weight:800;text-decoration:none}",
".ys-c.is-no .ys-v{color:var(--ys-soft);font-weight:600;font-style:normal}",
".ys-c.is-hv .ys-bx{background:var(--ys-mark2);box-shadow:inset 0 0 0 .12em var(--ys-soft)}",
".ys-c .ys-bx.is-focus,.ys-c .ys-bx:focus-visible{outline:none;position:relative;z-index:2;background:var(--ys-mark2);box-shadow:inset 0 0 0 .18em var(--ys-ink),inset 0 0 0 .36em var(--ys-mark)}",
".ys-c.is-new{animation:ys-pop .9s ease-out 1}",
"@keyframes ys-pop{0%{background-color:rgba(255,226,122,.95)}100%{background-color:transparent}}",
/* sum rows */
".ys-r--sum .ys-ln{font-size:max(.8em,12px)}",
".ys-r--sum{min-height:calc(var(--ys-rowh,2.75rem) * .82)}",
".ys-r--sum{background:linear-gradient(180deg,rgba(120,100,40,.07),rgba(120,100,40,.03));--ys-lbg:var(--ys-paper2)}",
".ys-r--sum .ys-l{background:var(--ys-paper2)}",
".ys-r--grand{border-top:.2em double var(--ys-rule);--ys-lbg:var(--ys-paper2)}",
".ys-r--grand .ys-ln{font-size:.92em}.ys-r--grand .ys-v{font-size:1.32em}",
".ys-r--all .ys-c{grid-column:span var(--ys-cols)}",
/* yahtzee bonus ticks */
".ys-c--yb{flex-direction:column;align-items:center;justify-content:center;gap:.1em;padding:.15em .1em}",
".ys-tks{display:flex;flex-wrap:wrap;gap:.22em;justify-content:center}",
".ys-tk{display:block;width:1.25em;height:1.25em;border:.12em solid var(--ys-rule);border-radius:.2em;background:rgba(255,255,255,.5);color:var(--ys-pen)}",
".ys-tk svg{display:block;width:100%;height:100%;opacity:0}.ys-tk.is-on svg{opacity:1}",
".ys-amt{font-weight:800;font-size:max(.72em,12px);color:var(--ys-pen)}.ys-more{font-weight:800;font-size:max(.72em,12px);color:var(--ys-pen);align-self:center}",
/* the TV: rows share the height, no scrolling */
".ys-sheet.is-fit{height:100%;min-height:0;padding:.2em .25em .3em}",
".ys-sheet.is-fit .ys-head{position:static;display:flex;flex-direction:column;flex:0 0 auto;margin:0 -.25em;padding:0 .25em}",
".ys-sheet.is-fit .ys-sec{display:flex;flex-direction:column;min-height:0;margin:.2em 0 .1em}",
".ys-sheet.is-fit .ys-r{min-height:0;flex:1 1 0}",
".ys-sheet.is-fit .ys-head .ys-r{flex:0 0 auto}.ys-sheet.is-fit .ys-r--hd .ys-h{padding:.55em .2em .25em}",
".ys-sheet.is-fit .ys-r--band{flex:0 0 auto}",
".ys-sheet.is-fit .ys-l{padding:.05em .4em}.ys-sheet.is-fit .ys-ico{width:1.45em;height:1.45em}.ys-sheet.is-fit.is-tight:not(.is-two) .ys-l{padding:0 .4em}.ys-sheet.is-fit.is-tight:not(.is-two) .ys-ico{width:1.1em;height:1.1em}",   /* many columns on one page: low rows, a smaller die */
".ys-sheet.is-fit.is-tight:not(.is-two) .ys-r--sum,.ys-sheet.is-fit.is-tight:not(.is-two) .ys-r--grand{flex:1 1 0}.ys-sheet.is-fit.is-tight:not(.is-two) .ys-r--box{min-height:0}.ys-sheet.is-fit.is-tight:not(.is-two) .ys-r--hd .ys-sub{display:none}.ys-sheet.is-fit.is-tight:not(.is-two) .ys-r--hd .ys-title{font-size:1.15em}",
".ys-sheet.is-fit .ys-amt{display:none}.ys-sheet.is-fit .ys-c--yb{flex-direction:row}",
".ys-sheet.is-fit .ys-tk{width:.95em;height:.95em}.ys-sheet.is-c3.is-fit .ys-tk{width:.7em;height:.7em;border-width:.1em}.ys-sheet.is-c3.is-fit .ys-tks{flex-wrap:nowrap;gap:.12em}",
".ys-sheet.is-fit .ys-v{font-size:1.04em}.ys-sheet.is-fit .ys-r--grand .ys-v{font-size:1.15em}",
/* short windows (a phone 360 x 640, a phone sideways): a compact head so the rows keep the room */
"@media (max-height:700px){.ys-sheet:not(.is-fit) .ys-sub{display:none}.ys-sheet:not(.is-fit) .ys-title{font-size:1.2em}.ys-sheet:not(.is-fit) .ys-h{padding:.55em .3em .25em}.ys-sheet:not(.is-fit) .ys-r--band .ys-l{padding:.2em .5em}}",
/* narrow phones: the band says only the section name (the how-to-score words are under every box), and the Triple head is two lines of title */
"@media (max-width:440px){.ys-sheet:not(.is-fit) .ys-r--band .ys-l span:last-child{display:none}.ys-sheet.is-c3:not(.is-fit) .ys-sub{display:none}.ys-sheet.is-c3:not(.is-fit) .ys-title{font-size:1.2em}.ys-sheet.is-c3:not(.is-fit) .ys-h{padding:.5em .3em .25em}}",
/* the TV floor: nothing printed smaller than .875rem (21 px at 1080p) */
".ys-sheet.is-fit .ys-sub,.ys-sheet.is-fit .ys-more,.ys-sheet.is-fit .ys-of,.ys-sheet.is-fit .ys-how,.ys-sheet.is-fit .ys-w,.ys-sheet.is-fit .ys-r--band .ys-l,.ys-sheet.is-fit .ys-r--cols .ys-l{font-size:max(.7em,var(--ys-floor,.875rem))}",
".ys-sheet.is-fit .ys-ln{font-size:max(.86em,var(--ys-floor,.875rem))}.ys-sheet.is-fit .ys-r--sum .ys-ln{font-size:max(.8em,var(--ys-floor,.875rem))}.ys-sheet.is-fit .ys-r--grand .ys-ln{font-size:max(.92em,var(--ys-floor,.875rem))}",
/* the TV: a box is never lower than 1.5rem (36 px at 1080p); the sum rows take less of the height than the boxes */
".ys-sheet.is-fit .ys-r--box{min-height:1.5rem}.ys-sheet.is-fit .ys-r--sum{flex:.72 1 0}.ys-sheet.is-fit .ys-r--grand{flex:.9 1 0}",
".ys-sheet.is-fit .ys-r--band .ys-l span:last-child{font-size:1em}.ys-sheet.is-fit .ys-r--band .ys-l{padding:.15em .5em;letter-spacing:.06em}.ys-sheet.is-fit .ys-r--band .ys-l span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
/* the band cells: Triple's column numbers 1 2 3 at the top of each section on a phone (the head scrolls away there); a player's name in the band of a two-page card */
".ys-bh,.ys-bc{display:none}",
".ys-sheet:not(.is-fit) .ys-r--band.has-bc .ys-bf{display:none}",
".ys-sheet:not(.is-fit) .ys-bc{display:flex;align-items:center;justify-content:center;min-width:0;font-weight:800;font-size:max(.8em,12px);border-left:1px solid rgba(247,241,222,.3)}.ys-sheet:not(.is-fit) .ys-bc.is-c0{border-left:.12em solid rgba(247,241,222,.55)}",
/* THE TWO-PAGE CARD (a TV with one to three score columns): the upper section on the left page, the lower section on the right page, the rows twice as tall as on one page,
   so the words and the points can be big; each band carries the players' names (the head is left out: the TV's top bar names the game) */
".ys-sheet.is-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);column-gap:.45em;align-items:stretch}",
".ys-sheet.is-two .ys-head{display:none}",
".ys-sheet.is-two .ys-sec{margin:0;min-width:0}",
".ys-sheet.is-two .ys-r{grid-template-columns:minmax(0,1fr) repeat(var(--ys-n),minmax(0,var(--ys-cw2,3.4em)))}",
".ys-sheet.is-two .ys-r--band .ys-bf{display:none}.ys-sheet.is-two .ys-r--band .ys-l span:last-child{display:none}",
".ys-sheet.is-two .ys-r--band .ys-l{padding:.3em .45em;letter-spacing:.03em}",
".ys-sheet.is-two .ys-bh .ys-nm{font-weight:700;letter-spacing:-.01em}",
".ys-sheet.is-two .ys-bh{grid-column:span var(--ys-cols);position:relative;display:flex;align-items:center;justify-content:center;gap:.25em;min-width:0;padding:.42em .15em .18em;font-weight:800;font-size:max(.8em,var(--ys-floor,.875rem),var(--ys-nmin,0px));color:var(--ys-bandtx);border-left:.12em solid rgba(247,241,222,.4)}",
".ys-sheet.is-two .ys-bh::before{content:\"\";position:absolute;left:.18em;right:.18em;top:.12em;height:.24em;border-radius:.12em;background:var(--seat,#888)}",
".ys-sheet.is-two .ys-bh.is-cur{background:var(--ys-mark);color:var(--ys-ink)}.ys-sheet.is-two .ys-bh .ys-tn{display:none}",   /* the yellow cell marks the turn: the name keeps the room */
".ys-sheet.is-two .ys-bh .ys-tn{border-left-color:currentColor}",
".ys-sheet.is-two .ys-ln.has-short .ys-lf{display:none}.ys-sheet.is-two .ys-ln.has-short .ys-ls{display:inline}",
".ys-sheet.is-two.is-fit .ys-ln{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:normal}",
".ys-sheet.is-two.is-fit .ys-l{padding:.08em .45em}.ys-sheet.is-two.is-fit .ys-ico{width:1.35em;height:1.35em}",
".ys-sheet.is-two.is-fit .ys-v{font-size:1.12em}.ys-sheet.is-two.is-fit .ys-r--grand .ys-v{font-size:1.22em}",
".ys-sheet.is-two.is-fit .ys-amt{display:none}.ys-sheet.is-two.is-fit .ys-tk{width:1em;height:1em}",
".ys-fill{display:none}.ys-sheet.is-two.is-fit .ys-fill{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.1em;min-height:0;overflow:hidden;flex:var(--ys-fg,0) 1 0px;border-top:1px solid var(--ys-rule)}",
".ys-fill > *{display:none}.ys-sheet.is-two.is-fit .ys-fill.has-title:not(.has-leg) > .ys-title,.ys-sheet.is-two.is-fit .ys-fill.has-title:not(.has-leg) > .ys-sub{display:block}.ys-fill .ys-title{font-size:1.45em}.ys-fill .ys-sub{margin:0;font-size:max(.62em,var(--ys-floor,.875rem))}",
/* a name too long for its column is written out in full at the foot of the upper page, beside its seat colour */
".ys-sheet.is-two.is-fit .ys-fill.has-title.has-leg > .ys-leg{display:grid;grid-template-columns:repeat(var(--ys-legc,1),minmax(0,max-content));justify-content:center;gap:.12em 1.1em;max-width:100%;padding:0 .5em}",
".ys-lg{display:flex;align-items:center;gap:.4em;min-width:0;max-width:100%;font-weight:800;font-size:max(.86em,var(--ys-floor,.875rem),var(--ys-nmin,0px));line-height:1.2;color:var(--ys-ink)}",
".ys-lg i{flex:none;width:1.2em;height:.4em;border-radius:.2em;background:var(--seat,#888)}.ys-lg b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800}",
".ys-sheet.is-two .ys-w{display:none !important}",
/* four to six columns: the label column is narrow, so a name may take two lines (the sum rows as tall as the boxes, the band's name too) */
".ys-sheet.is-two.is-fit .ys-ln{line-height:1.04}.ys-sheet.is-two.is-many.is-fit .ys-r--sum,.ys-sheet.is-two.is-many.is-fit .ys-r--grand{flex:1 1 0}",
".ys-sheet.is-two.is-many.is-fit .ys-r--band .ys-l span{white-space:normal;line-height:1.04}",
".ys-sheet.is-two .ys-ln{letter-spacing:.02em}.ys-sheet.is-two.is-fit .ys-ico{width:1.15em;height:1.15em}.ys-sheet.is-two.is-fit .ys-r--yb{flex:1 1 0}",
".ys-sheet.is-two .ys-tks{flex-wrap:nowrap;gap:.1em}.ys-sheet.is-two.is-fit .ys-tk{width:calc(var(--ys-cw2,3em) * .26);height:calc(var(--ys-cw2,3em) * .26);border-width:.1em}.ys-sheet.is-two.is-fit .ys-c--yb{padding:.1em .04em}",   /* three ticks fill 78 % of the column */
".ys-sheet.is-two .ys-r--band .ys-bc{display:none}",
".ys-r--bnum{display:none}.ys-sheet.is-two .ys-r--bnum{display:grid;min-height:0;border-top:0;background:var(--ys-band);color:var(--ys-bandtx);--ys-lbg:var(--ys-band)}.ys-sheet.is-two.is-fit .ys-r--bnum{flex:0 0 auto}",
".ys-bn{display:flex;align-items:center;justify-content:center;min-width:0;padding:0 0 .12em;font-weight:800;font-size:max(.8em,var(--ys-floor,.875rem),var(--ys-nmin,0px));line-height:1.1;border-left:1px solid rgba(247,241,222,.3)}.ys-bn.is-c0{border-left:.12em solid rgba(247,241,222,.55)}",
"@media (prefers-reduced-motion: reduce){.ys-c.is-new{animation:none}}",
"html[data-effects=\"reduced\"] .ys-c.is-new,html[data-motion=\"reduce\"] .ys-c.is-new{animation:none}"
].join("\n");
function injectCSS() {
  var d = g.document; if (!d || d.getElementById("ys-style")) return;
  var st = d.createElement("style"); st.id = "ys-style"; st.textContent = CSS; (d.head || d.documentElement).appendChild(st);
}

/* ---------------- render ---------------- */
function render(container, spec, opts) {
  injectCSS();
  opts = opts || {};
  var d = g.document, V = spec.version || "yahtzee", C = spec.cats || [], NC = spec.nCols === 3 ? 3 : 1, P = spec.players || [], NP = P.length, ubAt = spec.ubAt || 63;
  var upper = C.filter(function (c) { return c.sec === "upper"; }), lower = C.filter(function (c) { return c.sec !== "upper"; });
  var s, k, col;
  function cellsOf(rowId, mk) { var h = ""; for (s = 0; s < NP; s++) for (col = 0; col < NC; col++) h += mk(s, col); return h; }
  function cc(s, col, extra) { return 'ys-c' + (col === 0 ? " is-c0" : "") + (extra ? " " + extra : ""); }
  function boxRow(c) {
    var f = FACEN[c.id] || (c.sec === "upper" ? c.face : 0), nm = text(V, c, "name");
    return '<div class="ys-r ys-r--box" data-r="' + esc(c.id) + '" role="row"><div class="ys-l' + (f ? " has-ico" : "") + '" role="rowheader" title="' + esc(c.how || "") + '">' + (f ? dieIcon(f) : "") +
      '<span class="ys-lt"><span class="ys-ln">' + esc(nm) + '</span><span class="ys-how"></span></span></div>' +
      cellsOf(c.id, function (s, col) {
        return '<div class="' + cc(s, col) + '" data-s="' + s + '" data-col="' + col + '" role="cell"><button type="button" class="ys-bx" data-r="' + esc(c.id) + '" data-s="' + s + '" data-col="' + col + '" disabled><span class="ys-v"></span><small class="ys-w"></small></button></div>';
      }) + "</div>";
  }
  function sumRow(id, name, how, cls, span, short) {
    return '<div class="ys-r ys-r--sum' + (cls ? " " + cls : "") + '" data-r="' + id + '" role="row"><div class="ys-l" role="rowheader"><span class="ys-lt"><span class="ys-ln' + (short ? " has-short" : "") + '"><span class="ys-lf">' + name + "</span>" + (short ? '<span class="ys-ls">' + short + "</span>" : "") + '</span><span class="ys-how">' + (how || "") + "</span></span></div>" +
      (span ? (function () { var h = ""; for (s = 0; s < NP; s++) h += '<div class="ys-c ys-c--sum is-c0" data-s="' + s + '" data-col="0" role="cell"><span class="ys-v"></span></div>'; return h; })()
        : cellsOf(id, function (s, col) { return '<div class="' + cc(s, col, "ys-c--sum") + '" data-s="' + s + '" data-col="' + col + '" role="cell"><span class="ys-v"></span></div>'; })) + "</div>";
  }
  function band(label) {   /* the dark band at the top of a section: its name, and (hidden until a layout shows them) Triple's column numbers (a phone) or the players' names
                               (two-page card; Triple's numbers then on a thin row of their own below) */
    var h = '<div class="ys-r ys-r--band' + (NC > 1 ? " has-bc" : "") + '"><div class="ys-l"><span>' + label + '</span><span>How to score</span></div><div class="ys-bf"></div>', nums = "";
    for (s = 0; s < NP; s++) {
      if (NC > 1) for (col = 0; col < NC; col++) { h += '<div class="ys-bc' + (col === 0 ? " is-c0" : "") + '" data-s="' + s + '" data-col="' + col + '" aria-hidden="true">' + (col + 1) + "</div>"; nums += '<div class="ys-bn' + (col === 0 ? " is-c0" : "") + '" data-s="' + s + '" data-col="' + col + '">' + (col + 1) + "</div>"; }
      h += '<div class="ys-bh" data-s="' + s + '" data-seat="' + (P[s].seat || SEATS[s % 8]) + '" aria-hidden="true"><span class="ys-tn"></span><span class="ys-nm">' + esc(opts.label ? opts.label(P[s].name) : P[s].name) + "</span></div>";
    }
    return h + "</div>" + (NC > 1 ? '<div class="ys-r ys-r--bnum" aria-hidden="true"><div class="ys-l"></div>' + nums + "</div>" : "");
  }
  function legend() { var h = "", k; for (k = 0; k < NP; k++) h += '<span class="ys-lg" data-s="' + k + '" data-seat="' + (P[k].seat || SEATS[k % 8]) + '"><i></i><b>' + esc(opts.label ? opts.label(P[k].name) : P[k].name) + "</b></span>"; return h; }
  function ybRow() {
    return '<div class="ys-r ys-r--sum ys-r--yb" data-r="yb" role="row"><div class="ys-l" role="rowheader"><span class="ys-lt"><span class="ys-ln">Yahtzee Bonus</span><span class="ys-how">✓ for each bonus, SCORE ' + (spec.ybVal || 100) + " per ✓</span></span></div>" +
      cellsOf("yb", function (s, col) { return '<div class="' + cc(s, col, "ys-c--sum ys-c--yb") + '" data-s="' + s + '" data-col="' + col + '" role="cell"><span class="ys-tks"></span><span class="ys-amt"></span></div>'; }) + "</div>";
  }
  var h = '<div class="ys-head"><div class="ys-r ys-r--hd" role="row"><div class="ys-l" role="columnheader"><span class="ys-lt"><span class="ys-title">' + esc(V === "yatzy" ? "Yatzy" : V === "triple" ? "Triple Yahtzee" : "Yahtzee") + '</span><span class="ys-sub">Score card</span></span></div>';
  for (s = 0; s < NP; s++) h += '<div class="ys-h" data-s="' + s + '" data-seat="' + (P[s].seat || SEATS[s % 8]) + '" role="columnheader"><span class="ys-tn" aria-hidden="true"></span><span class="ys-nm">' + esc(opts.label ? opts.label(P[s].name) : P[s].name) + "</span></div>";
  h += "</div>";
  if (NC > 1) {
    h += '<div class="ys-r ys-r--cols" role="row"><div class="ys-l" role="rowheader">Column</div>';
    for (s = 0; s < NP; s++) for (col = 0; col < NC; col++) h += '<div class="ys-hc' + (col === 0 ? " is-c0" : "") + '" data-s="' + s + '" data-col="' + col + '" role="columnheader">' + (col + 1) + "</div>";
    h += "</div>";
  }
  h += "</div>";
  h += '<section class="ys-sec ys-sec--upper" aria-label="Upper section">' + band("Upper section") + upper.map(boxRow).join("") +
    sumRow("utot", "Total score", "", "") +
    sumRow("ub", "Bonus", "If total score is " + ubAt + " or over, SCORE " + (spec.ubVal || 35), "") +
    sumRow("up", "Total of upper section", "", "", false, "Upper total") + '<div class="ys-fill" aria-hidden="true"><span class="ys-title">' + esc(V === "yatzy" ? "Yatzy" : V === "triple" ? "Triple Yahtzee" : "Yahtzee") + '</span><span class="ys-sub">Score card</span><span class="ys-leg" style="--ys-legc:' + (NP > 3 ? 2 : 1) + '">' + legend() + "</span></div></section>";
  h += '<section class="ys-sec ys-sec--lower" aria-label="Lower section">' + band("Lower section") + lower.map(boxRow).join("") +
    (spec.showYb ? ybRow() : "") + sumRow("low", "Total of lower section", "", "", false, "Lower total") + sumRow("up2", "Total of upper section", "", "", false, "Upper total") + sumRow("tot", NC > 1 ? "Column total" : "Grand total", "", "ys-r--grand", false, NC > 1 ? "Col. total" : "") +
    (NC > 1 ? sumRow("all", "All three columns", "Added together", "ys-r--grand ys-r--all", true, "All columns") : "") + '<div class="ys-fill" aria-hidden="true"></div></section>';
  container.innerHTML = '<div class="ys-sheet is-c' + NC + '" role="table" aria-label="' + esc((V === "yatzy" ? "Yatzy" : V === "triple" ? "Triple Yahtzee" : "Yahtzee") + " score card") + '">' + h + "</div>";
  var el = container.firstChild;

  /* index the DOM */
  var rows = {}, heads = [], colHeads = [], byPlayer = [], i;
  for (s = 0; s < NP; s++) byPlayer.push([]);
  Array.prototype.forEach.call(el.querySelectorAll(".ys-r[data-r]"), function (r) {
    var id = r.getAttribute("data-r"), cells = [], hw = r.querySelector(".ys-how"), cls = r.classList.contains("ys-r--sum");
    Array.prototype.forEach.call(r.querySelectorAll(".ys-c"), function (c) {
      var ps = +c.getAttribute("data-s"), cl = +c.getAttribute("data-col");
      (cells[ps] = cells[ps] || [])[cl] = { cell: c, base: c.className, btn: c.querySelector(".ys-bx"), v: c.querySelector(".ys-v"), w: c.querySelector(".ys-w"), tk: c.querySelector(".ys-tks"), amt: c.querySelector(".ys-amt"), sig: "" };
      byPlayer[ps].push(c);
    });
    rows[id] = { row: r, id: id, sum: cls, how: hw, cells: cells };
  });
  Array.prototype.forEach.call(el.querySelectorAll(".ys-h"), function (e) { var ps = +e.getAttribute("data-s"); heads[ps] = { el: e, nm: e.querySelector(".ys-nm"), sig: "" }; byPlayer[ps].push(e); });
  Array.prototype.forEach.call(el.querySelectorAll(".ys-hc"), function (e) { var ps = +e.getAttribute("data-s"); (colHeads[ps] = colHeads[ps] || [])[+e.getAttribute("data-col")] = e; byPlayer[ps].push(e); });
  var bandHeads = [];
  Array.prototype.forEach.call(el.querySelectorAll(".ys-bh,.ys-bc,.ys-bn"), function (e) { var ps = +e.getAttribute("data-s"); byPlayer[ps].push(e); if (e.classList.contains("ys-bh")) (bandHeads[ps] = bandHeads[ps] || []).push({ el: e, nm: e.querySelector(".ys-nm") }); });
  var secs = el.querySelectorAll(".ys-sec"), rowN = [0, 0];
  Array.prototype.forEach.call(secs, function (sc, k2) { rowN[k2] = sc.querySelectorAll(".ys-r").length; });

  var H = { el: el, spec: spec, nCols: NC, n: NP * NC, rows: rows, heads: heads, lay: "", fitKey: "", last: null,
    cell: function (s, id, col) { var r = rows[id]; return r && r.cells[s] ? r.cells[s][col || 0] : null; },
    update: function (m) { update(H, m, opts); } };

  /* one click handler per container: a box button that is enabled */
  if (container._ysc) container.removeEventListener("click", container._ysc);
  container._ysc = function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".ys-bx") : null;
    if (b && !b.disabled && opts.onPick) opts.onPick(+b.getAttribute("data-s"), b.getAttribute("data-r"), +b.getAttribute("data-col"), e);
  };
  container.addEventListener("click", container._ysc);
  H.byPlayer = byPlayer; H.secRows = rowN; H.secs = secs; H.bandHeads = bandHeads; H.fills = el.querySelectorAll(".ys-fill");
  H.legs = Array.prototype.map.call(el.querySelectorAll(".ys-lg"), function (e) { return { el: e, nm: e.querySelector("b") }; });
  return H;
}

/* ---------------- update ---------------- */
function count(card, ids) { var n = 0; ids.forEach(function (id) { if (card[id] !== null && card[id] !== undefined) n++; }); return n; }
function pts(n) { return n + (n === 1 ? " point" : " points"); }
function setClass(ref, cls) { var want = ref.base + (ref.off ? " is-off" : "") + (cls ? " " + cls : ""); if (ref.cell.className !== want) ref.cell.className = want; }
function layout(H, m) {
  var view = m.view == null ? -1 : m.view, how = m.how || "full", fit = !!m.fit, two = !!m.two, NP = H.spec.players.length, NC = H.nCols;
  var key = view + "|" + how + "|" + fit + "|" + two;
  if (key === H.lay) return; H.lay = key;
  var el = H.el, solo = view >= 0 && view < NP, vis = solo ? 1 : NP, s;
  el.classList.toggle("is-solo", solo); el.classList.toggle("is-fit", fit); el.classList.toggle("is-tight", vis * NC >= 6); el.classList.toggle("is-two", two); el.classList.toggle("is-many", two && vis * NC >= 4);
  el.className = el.className.replace(/\bhow-\w+/g, "").replace(/\s+/g, " ").trim() + " how-" + how;
  el.style.setProperty("--ys-n", String(vis * NC)); el.style.setProperty("--ys-cols", String(NC));
  for (s = 0; s < NP; s++) {
    var off = solo && s !== view;
    H.byPlayer[s].forEach(function (e) { e.classList.toggle("is-off", off); });
    Object.keys(H.rows).forEach(function (id) { var cs = H.rows[id].cells[s]; if (cs) cs.forEach(function (ref) { if (ref.off !== off) { ref.off = off; ref.sig = ""; } }); });
  }
  if (fit && !two) { H.secs[0].style.flex = H.secRows[0] + " 1 0px"; H.secs[1].style.flex = H.secRows[1] + " 1 0px"; } else { H.secs[0].style.flex = ""; H.secs[1].style.flex = ""; }
  if (fit && two && H.fills.length === 2) {   /* both pages share the rows' unit: the shorter page gets an empty filler at its foot as tall as the rows it lacks */
    var units = [0, 0];
    Array.prototype.forEach.call(H.secs, function (sc, k) { Array.prototype.forEach.call(sc.querySelectorAll(".ys-r"), function (r) { if (!r.classList.contains("ys-r--band")) units[k] += parseFloat(getComputedStyle(r).flexGrow) || 0; }); });
    H.fills[0].style.setProperty("--ys-fg", String(Math.max(0, units[1] - units[0]))); H.fills[1].style.setProperty("--ys-fg", String(Math.max(0, units[0] - units[1])));
    H.fills[0].classList.toggle("has-title", units[1] - units[0] >= 1.6); H.fills[1].classList.toggle("has-title", units[0] - units[1] >= 1.6);
  }
  Object.keys(H.rows).forEach(function (id) {
    var r = H.rows[id], cat = null, i;
    for (i = 0; i < H.spec.cats.length; i++) if (H.spec.cats[i].id === id) cat = H.spec.cats[i];
    if (cat && r.how) { var t = how === "off" ? "" : text(H.spec.version, cat, how === "short" || (how === "inline" && fit) ? "short" : "full"); if (r.how.textContent !== t) r.how.textContent = t; }
    else if (r.how && (id === "ub" || id === "yb")) {
      var u = H.spec.ubAt || 63, sv = H.spec.ubVal || 35, yv = H.spec.ybVal || 100;
      var t2 = how === "off" ? "" : id === "ub" ? (how === "short" || (how === "inline" && fit) ? u + "+ scores " + sv : "If total score is " + u + " or over, SCORE " + sv) : (how === "short" || (how === "inline" && fit) ? "\u2713 = " + yv + " each" : "\u2713 for each bonus, SCORE " + yv + " per \u2713");
      if (r.how.textContent !== t2) r.how.textContent = t2;
    }
  });
}
function update(H, m, opts) {
  H.last = m;
  layout(H, m);
  var S = H.spec, NP = S.players.length, NC = H.nCols, cats = S.cats, V = S.version, ubAt = S.ubAt || 63, s, col, i;
  var upIds = cats.filter(function (c) { return c.sec === "upper"; }).map(function (c) { return c.id; }), loIds = cats.filter(function (c) { return c.sec !== "upper"; }).map(function (c) { return c.id; });
  var prev = m.prev && m.prev.cells ? m.prev : null, nw = m.newCell;
  for (s = 0; s < NP; s++) {
    var head = H.heads[s], on = s === m.cur, nm = S.players[s].name, hs = nm + "|" + on;
    if (head.sig !== hs) { head.sig = hs; head.el.classList.toggle("is-cur", on); head.nm.textContent = opts.label ? opts.label(nm) : nm; head.el.setAttribute("title", nm); head.el.setAttribute("aria-label", nm + (on ? ", on turn" : ""));
      (H.bandHeads[s] || []).forEach(function (b) { b.el.classList.toggle("is-cur", on); b.nm.textContent = opts.label ? opts.label(nm) : nm; });
      if (H.legs[s]) { H.legs[s].el.classList.toggle("is-cur", on); H.legs[s].nm.textContent = nm; } }
    var sc = head.el.style.getPropertyValue("--seat");   /* the caller colours the heads: the band cells and the list of names take the same colour */
    (H.bandHeads[s] || []).concat(H.legs[s] ? [H.legs[s]] : []).forEach(function (b) { if (b.sc !== sc) { b.sc = sc; if (sc) b.el.style.setProperty("--seat", sc); else b.el.style.removeProperty("--seat"); } });
  }
  var pl = m.players || [];
  for (i = 0; i < cats.length; i++) {
    var ct = cats[i], row = H.rows[ct.id]; if (!row) continue;
    for (s = 0; s < NP; s++) for (col = 0; col < NC; col++) {
      var ref = row.cells[s][col], cd = pl[s] && pl[s].cols && pl[s].cols[col], v = cd && cd.card ? cd.card[ct.id] : null, cur = s === m.cur, cls, txt = "", lab, canTap = false, sel = false, w = "";
      var who = S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "");
      if (v !== null && v !== undefined) {
        cls = (v === 0 ? "is-zero" : "is-done") + (cur ? " is-cur" : "") + (nw && nw.s === s && nw.c === ct.id && (nw.col || 0) === col ? " is-new" : "");
        txt = String(v); lab = ct.name + ", " + who + ": " + (v === 0 ? "0 points" : pts(v));
      } else {
        var p = prev && prev.seat === s ? prev.cells[ct.id + "|" + col] : null;
        if (p && p.ok) {
          sel = !!p.pick; canTap = !!prev.on; txt = String(p.pts); w = p.joker ? "Joker" : p.pts === 0 ? "scratch" : "";
          cls = "is-prev" + (p.joker ? " is-joker" : "") + (sel ? " is-sel" : "") + (cur ? " is-cur" : "");
          lab = ct.name + ", " + who + ": " + pts(p.pts) + (p.pts === 0 ? ", scratches the box" : "") + (p.joker ? ", Joker" : "") + (sel ? ", picked" : canTap ? ", press to pick" : "");
        } else if (p) {
          txt = "\u2013"; w = String(p.why || "").replace(/^Joker: /, ""); cls = "is-no" + (cur ? " is-cur" : ""); lab = ct.name + ", " + who + ": not allowed now" + (p.why ? ", " + p.why : "");
        } else { cls = "is-open" + (cur ? " is-cur" : ""); lab = ct.name + ", " + who + ": empty"; }
      }
      if (m.view != null && m.view >= 0 && m.view !== s) canTap = false;   // a card that is not shown has no live buttons
      var sig = cls + "|" + txt + "|" + canTap + "|" + sel + "|" + w + "|" + lab;
      if (ref.sig === sig) continue; ref.sig = sig;
      setClass(ref, cls); ref.v.textContent = txt; ref.w.textContent = w;
      ref.btn.disabled = !canTap; ref.btn.setAttribute("aria-label", lab); ref.btn.setAttribute("aria-pressed", String(sel));
    }
  }
  /* column heads and the sum rows */
  for (s = 0; s < NP; s++) for (col = 0; col < NC; col++) {
    var cd2 = pl[s] && pl[s].cols && pl[s].cols[col] || { card: {}, up: 0, ub: 0, yb: 0, tot: 0 }, cur2 = s === m.cur, cardx = cd2.card || {};
    var nUp = count(cardx, upIds), nLo = count(cardx, loIds), any = nUp + nLo > 0, up = cd2.up || 0, ub = cd2.ub || 0, yb = cd2.yb || 0, tot = cd2.tot || 0;
    if (H.rows.utot) {
      var cl2 = (cur2 ? "is-cur" : "");
      setSum(H.rows.utot.cells[s][col], cl2, nUp ? String(up) + '<small class="ys-of">/' + ubAt + "</small>" : "", "Total score, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + up);
      setSum(H.rows.ub.cells[s][col], cl2, ub ? String(ub) : (nUp === upIds.length && upIds.length ? "0" : ""), "Upper bonus, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + ub);
      setSum(H.rows.up.cells[s][col], cl2, nUp ? String(up + ub) : "", "Total of upper section, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + (up + ub));
      setSum(H.rows.up2.cells[s][col], cl2, nUp ? String(up + ub) : "", "Total of upper section, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + (up + ub));
      setSum(H.rows.low.cells[s][col], cl2, (nLo || yb) ? String(tot - up - ub) : "", "Total of lower section, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + (tot - up - ub));
      setSum(H.rows.tot.cells[s][col], cl2, any || yb ? String(tot) : "", (NC > 1 ? "Column total, " : "Grand total, ") + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + tot);
      if (H.rows.yb) setTicks(H.rows.yb.cells[s][col], cl2, yb, S.ybVal || 100, "Yahtzee bonus, " + S.players[s].name + (NC > 1 ? ", column " + (col + 1) : "") + ": " + yb + (yb === 1 ? " bonus, " : " bonuses, ") + yb * (S.ybVal || 100) + " points");
    }
    if (NC > 1 && H.rows.all && col === 0) {
      var any2 = false; (pl[s] && pl[s].cols || []).forEach(function (c2) { if (count(c2.card || {}, upIds) + count(c2.card || {}, loIds) > 0) any2 = true; });
      setSum(H.rows.all.cells[s][0], cur2 ? "is-cur" : "", any2 ? String(pl[s].tot || 0) : "", "All three columns, " + S.players[s].name + ": " + (pl[s] ? pl[s].tot : 0));
    }
  }
  if (NC > 1) Array.prototype.forEach.call(H.el.querySelectorAll(".ys-hc"), function (e) { e.classList.toggle("is-cur", +e.getAttribute("data-s") === m.cur); });
}
function setSum(ref, cls, html, label) {
  var sig = cls + "|" + html + "|" + label; if (ref.sig === sig) return; ref.sig = sig;
  setClass(ref, cls); ref.v.innerHTML = html; ref.cell.setAttribute("aria-label", label);
}
function setTicks(ref, cls, n, per, label) {
  var sig = cls + "|" + n + "|" + label; if (ref.sig === sig) return; ref.sig = sig;
  setClass(ref, cls);
  var slots = n <= 3 ? 3 : 6, h = "", i;
  for (i = 0; i < slots; i++) h += '<i class="ys-tk' + (i < n ? " is-on" : "") + '">' + TICK + "</i>";
  if (n > 6) h += '<b class="ys-more">+' + (n - 6) + "</b>";
  ref.tk.innerHTML = h; ref.amt.textContent = n ? "+" + n * per : ""; ref.cell.setAttribute("aria-label", label);
}

/* ---------------- the TV: the biggest text that fits ----------------
   Sheet.fit(handle, box, list, model) -> the entry of list that was kept. list = [{f, floor, cw2, lw, how, two}, ...], biggest first: each is tried in turn on the element
   that carries the sheet's variables (box: --ys-f the text size, --ys-floor the smallest text, --ys-cw2 a two-page score column, --ys-lw the label column), with
   model.how / model.two replaced, until nothing on the sheet is cut: no row taller than its share, no name, how-to line or band word cut short, the sheet no taller
   than its box (the players' names may still end in "..." in a narrow column). None fits: the last entry stays. The host keeps the entry's how and two for its updates. */
function clipped(H) {
  var el = H.el, i;
  if (el.scrollHeight > el.clientHeight + 1) return true;
  var rs = el.querySelectorAll(".ys-r:not(.ys-r--hd):not(.ys-r--cols)");   /* the head rows take the height they need */
  for (i = 0; i < rs.length; i++) if (rs[i].offsetParent !== null && rs[i].scrollHeight > rs[i].clientHeight + 1) return true;
  var ts = el.querySelectorAll(".ys-ln,.ys-how,.ys-r--band .ys-l span,.ys-v,.ys-tks,.ys-c");
  for (i = 0; i < ts.length; i++) { var t = ts[i]; if (t.offsetParent === null || !t.textContent && !t.firstChild) continue; if (t.scrollWidth > t.clientWidth + 1 || cutLine(t)) return true; }
  /* the totals to come: a sum box must hold three figures (four for Triple's all-columns total), though the game has just begun */
  var vs = el.querySelectorAll(".ys-r--sum:not(.ys-r--yb) .ys-c--sum .ys-v,.ys-r--grand .ys-c--sum .ys-v"), bad = false;
  for (i = 0; i < vs.length && !bad; i++) {
    var v = vs[i]; if (v.offsetParent === null) continue;
    var old = v.textContent; v.textContent = v.parentNode.parentNode.classList.contains("ys-r--all") ? "8888" : "888";
    bad = v.scrollWidth > v.clientWidth + 1 || v.parentNode.scrollWidth > v.parentNode.clientWidth + 1 || cutLine(v); v.textContent = old;
  }
  return bad;
}
/* a line that may not wrap and is wider than its box by a fraction of a pixel: the browser still draws its "..." (scrollWidth rounds that away) */
function cutLine(t) {
  if (!g.getComputedStyle || !g.document.createRange) return false;
  var cs = g.getComputedStyle(t); if (cs.whiteSpace.indexOf("nowrap") < 0 && cs.textOverflow !== "ellipsis") return false;
  var r = g.document.createRange(); r.selectNodeContents(t);
  var w = r.getBoundingClientRect().width, box = t.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
  return w > box + .3;
}
function fitSheet(H, box, list, model) {
  var st = box.style, i, c = null;
  function put(k, v) { if (v) st.setProperty(k, v); else st.removeProperty(k); }
  for (i = 0; i < list.length; i++) {
    c = list[i];
    put("--ys-f", c.f); put("--ys-floor", c.floor); put("--ys-cw2", c.cw2); if (c.lw) put("--ys-lw", c.lw);
    var m = {}, k; for (k in model) m[k] = model[k]; m.how = c.how || model.how; m.two = !!c.two;
    H.update(m);
    if (!clipped(H)) { widenNames(H, box, c); return c; }
  }
  return c;
}
/* a long name in the band of a two-page card: its score columns grow (by up to 1.6 em) as far as the row names still fit; a name a little too long gets smaller (to 7/8 of
   the band's size at least); a name still longer ends in "..." in the band and is written out in full at the foot of the upper page (.ys-leg) */
function widenNames(H, box, c) {
  if (!c || !c.two || !c.cw2 || !g.getComputedStyle) return;
  var el = H.el, ns = el.querySelectorAll(".ys-bh .ys-nm"), f = parseFloat(g.getComputedStyle(el).fontSize) || 16, base = parseFloat(c.cw2), need = 0, i, w;
  for (i = 0; i < ns.length; i++) ns[i].style.fontSize = "";
  if (H.nCols === 1) {
    for (i = 0; i < ns.length; i++) {
      var nm = ns[i], cell = nm.parentNode, cs; if (nm.offsetParent === null || !cell) continue;
      cs = g.getComputedStyle(cell);
      need = Math.max(need, (parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + nm.scrollWidth + 2) / f);
    }
    w = Math.min(need, base + 1.6);
    for (; w > base + .05; w -= .1) { box.style.setProperty("--ys-cw2", w.toFixed(2) + "em"); if (!clipped(H)) break; }
    if (!(w > base + .05)) box.style.setProperty("--ys-cw2", c.cw2);
  }
  var cut = false;
  for (i = 0; i < ns.length; i++) {
    var n2 = ns[i]; if (n2.offsetParent === null || n2.scrollWidth <= n2.clientWidth + 1 && !cutLine(n2)) continue;
    var fs = parseFloat(g.getComputedStyle(n2).fontSize), k = n2.clientWidth / n2.scrollWidth * .985;
    if (k >= .875) { n2.style.fontSize = (fs * k).toFixed(2) + "px"; if (n2.scrollWidth > n2.clientWidth + 1 || cutLine(n2)) cut = true; } else cut = true;   /* far too long: it keeps its size and is written out below */
  }
  if (H.fills[0]) H.fills[0].classList.toggle("has-leg", cut);
}

/* ---------------- Party: spec and model from the engine's snapshot ---------------- */
function specFromSnapshot(snap, o) {
  o = o || {}; var seatNo = o.seatNo || function (i) { return SEATS[i % 8]; }, v = snap.o && snap.o.version || "yahtzee";
  return { version: v, cats: snap.cats, nCols: snap.nCols === 3 ? 3 : 1, players: snap.players.map(function (p, i) { return { name: p.name, seat: seatNo(i) }; }),
    ubAt: snap.ubAt || 63, ubVal: snap.ubVal, ybVal: 100, showYb: v !== "yatzy" && !!(snap.o && snap.o.yBonus) };
}
function modelFromSnapshot(snap, o) {
  o = o || {};
  var m = { cur: snap.over ? -1 : snap.turn, view: o.view == null ? -1 : o.view, how: o.how || "full", fit: !!o.fit, prev: null, newCell: o.newCell || null,
    players: snap.players.map(function (p) {
      return { tot: p.tot, cols: p.cols ? p.cols.map(function (c) { return { card: c.card, up: c.up, ub: c.ub, yb: c.yb, tot: c.tot }; }) : [{ card: p.card, up: p.up, ub: p.ub, yb: p.yb, tot: p.tot }] };
    }) };
  if (snap.yourTurn && snap.rolled > 0 && snap.potential) {
    var cells = {}, pk = o.pick || null;
    snap.potential.forEach(function (x) { var col = x.col || 0; cells[x.c + "|" + col] = { pts: x.pts, ok: !!x.ok, joker: !!x.joker, why: x.ok ? "" : (o.why || ""), pick: !!(pk && pk.c === x.c && (pk.col || 0) === col) }; });
    m.prev = { seat: snap.me, on: o.on !== false, cells: cells };
  }
  return m;
}

YZ.Sheet = { VERSION: 1, render: render, fit: fitSheet, clipped: clipped, _cut: cutLine, specFromSnapshot: specFromSnapshot, modelFromSnapshot: modelFromSnapshot, text: text, NAMES: NAMES, HOW: HOW, SHORT: SHORT, css: CSS };
g.YahtzeeSheet = YZ.Sheet;
})(typeof window !== "undefined" ? window : globalThis);
