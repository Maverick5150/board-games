/* CONNECT 4: the photograph look (window.Connect4Photo; ui/photo.js holds the shared part). The blue frame, the night behind it and the wet table are ONE photograph of our own 3D model, per
   board size; the page's own discs (photographs too) lie over it, and the same photograph with its holes cut out lies over the discs, so a disc falls behind the plate and is seen through the
   holes. The discs are mirrored in the wet table. Used by the solo page (board.js), the Party TV (firestick/games/connect4.js) and the Party phone (connect4-phone.js): same classes, no rules here.
     Connect4Photo.on(W, H)            the look is on and there is a photograph of a W x H board
     Connect4Photo.apply(frame, W, H, fixed columns)  a .c4-frame (strip, well, discs, rings) becomes the photographed board; false = keep the drawn one
     Connect4Photo.cell(aw, ah, W, H)  the cell size (px) for an area of aw x ah
     Connect4Photo.phone(bd, W, H)     the Party phone's small board (.c4ph-bd)
   The photograph covers 2.3 cells left and right of the holes, 2.0 above and 2.9 below. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.Connect4Photo) return;
var HAVE = { "7x6": 1, "6x5": 1, "8x7": 1, "9x7": 1, "9x6": 1 }, u = function (n) { return PH.url("connect4", n); };
/* the marks on the discs (Dec 2026): a white cross on Red, a dark ring on Yellow, so the two sides never have to be told apart by their colour alone.
   An SVG drawn over the disc as a second background, in both looks: marks() styles the drawn discs of every page, css() the photographed ones */
function svgU(b) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + b + "</svg>") + '")'; }
var MK = {
  r: svgU('<g stroke-linecap="round"><path d="M35 35 65 65M65 35 35 65" stroke="#3a0505" stroke-opacity=".55" stroke-width="17"/><path d="M35 35 65 65M65 35 35 65" stroke="#fff" stroke-width="9.5"/></g>'),
  y: svgU('<circle cx="50" cy="50" r="15.5" fill="none" stroke="#fff8dc" stroke-opacity=".6" stroke-width="16"/><circle cx="50" cy="50" r="15.5" fill="none" stroke="#3a2600" stroke-width="9"/>')
};
function marks() {
  if (d.getElementById("c4-mk-css")) return; var s = d.createElement("style"), G = "radial-gradient(circle at 38% 32%,var(--d-hi) 0%,var(--d) 46%,var(--d-lo) 100%)", L = function (k) { return ["c4-disc", "c4-ghost", "c4-sw", "c4ph-cell", "c4ph-me", "c4ph-gh"].map(function (c) { return "." + c + ".is-" + k + ".is-" + k + ":not(.is-pop)"; }).join(","); }; s.id = "c4-mk-css";
  s.textContent = L("r") + "{background-image:" + MK.r + "," + G + ";background-size:100% 100%,auto;background-position:center,0 0;background-repeat:no-repeat}" + L("y") + "{background-image:" + MK.y + "," + G + ";background-size:100% 100%,auto;background-position:center,0 0;background-repeat:no-repeat}";
  (d.head || d.documentElement).appendChild(s);
}
marks();
function css() {
  if (d.getElementById("c4-ph-css")) return; var s = d.createElement("style"), F = ".c4-ph.c4-ph.c4-ph", pic = "background-repeat:no-repeat;background-size:calc(var(--cs) * (var(--W) + 4.6)) calc(var(--cs) * (var(--H) + 4.9));", hole = "radial-gradient(circle closest-side at 50% 50%,transparent 78%,#000 79.6%)"; s.id = "c4-ph-css";
  s.textContent = [
    /* the plate over the discs: the same photograph, its holes cut out; the top rail hides a disc as it drops in */
    ".c4-front,.c4-rail{position:absolute;z-index:2;pointer-events:none;" + pic + "}",
    ".c4-front{left:calc(var(--cs) * .3);top:calc(var(--cs) * 1.3);width:calc(var(--cs) * var(--W));height:calc(var(--cs) * var(--H));background-position:calc(var(--cs) * -2.3) calc(var(--cs) * -2);-webkit-mask-image:" + hole + ";mask-image:" + hole + ";-webkit-mask-size:var(--cs) var(--cs);mask-size:var(--cs) var(--cs)}",
    ".c4-rail{left:calc(var(--cs) * -.05);top:calc(var(--cs) * .94);width:calc(var(--cs) * (var(--W) + .7));height:calc(var(--cs) * .37);background-position:calc(var(--cs) * -1.95) calc(var(--cs) * -1.64)}",
    F + "{background:none!important;box-shadow:none!important;height:calc(var(--cs) * (var(--H) + 2.2))}",
    F + " .c4-wellbg," + F + " .c4-back{background:none}" + F + " .c4-plate{visibility:hidden}" + F + " .c4-foot{display:none}",
    F + " .c4-disc," + F + " .c4-ghost{width:var(--cs);height:var(--cs);border-radius:0;background:center/100% 100% no-repeat;box-shadow:none}",
    F + " .c4-disc{left:calc(var(--dc) * var(--cs));top:calc(var(--dr) * var(--cs))}" + F + " .c4-ghost{left:calc(var(--gc) * var(--cs));top:calc(var(--cs) * -.08)}",
    F + " .c4-disc::before," + F + " .c4-disc::after," + F + " .c4-ghost::before," + F + " .c4-ghost::after{content:none}",
    ".c4-disc.c4-flyer{background:center/100% 100% no-repeat;border-radius:0;box-shadow:none}html[data-photo='connect4'] .c4-flyer::before,html[data-photo='connect4'] .c4-flyer::after{content:none}",
    F + " .is-r,html[data-photo='connect4'] .c4-flyer.is-r{background-image:" + MK.r + ",url(" + u("disc-r-body") + ")}" + F + " .is-y,html[data-photo='connect4'] .c4-flyer.is-y{background-image:" + MK.y + ",url(" + u("disc-y-body") + ")}",
    F + " .c4-disc.is-r.is-win{background-image:" + MK.r + ",url(" + u("disc-r-hot-body") + ")}" + F + " .c4-disc.is-y.is-win{background-image:" + MK.y + ",url(" + u("disc-y-hot-body") + ")}",
    F + " .c4-disc.is-last::after{content:'';position:absolute;inset:16%;border-radius:50%;width:auto;height:auto;background:none;box-shadow:0 0 0 calc(var(--cs) * .035) rgba(255,255,255,.85),0 0 calc(var(--cs) * .16) rgba(255,255,255,.55)}",
    F + ".has-win .c4-disc:not(.is-win)," + F + " .c4-discs.has-win .c4-disc:not(.is-win){opacity:.5}",
    F + " .c4-ghost{opacity:.92}" + F + " .c4-ghost.is-held{box-shadow:none;filter:drop-shadow(0 0 calc(var(--cs) * .16) #ffe9a0)}",
    F + " .c4-colhl{z-index:3;border-radius:calc(var(--cs) * .2);background:linear-gradient(180deg,rgba(150,190,255,.34),rgba(150,190,255,.1));box-shadow:inset 0 0 0 max(2px,calc(var(--cs) * .03)) rgba(196,220,255,.5)}",
    /* the winning line shines over the plate, as on the picture */
    F + " .c4-ring:not(.is-pop){border:0;border-radius:50%;width:calc(var(--cs) * 2.5);height:calc(var(--cs) * 2.5);left:calc((var(--dc) - .75) * var(--cs));top:calc((var(--dr) - .75) * var(--cs));background:radial-gradient(circle closest-side,rgba(255,244,196,.62) 0,rgba(255,196,84,.50) 30%,rgba(255,150,40,.20) 58%,transparent 100%);box-shadow:none;mix-blend-mode:screen}",
    F + " .c4-ring.is-pop{width:calc(var(--cs) * .9);height:calc(var(--cs) * .9);left:calc((var(--dc) + .05) * var(--cs));top:calc((var(--dr) + .05) * var(--cs))}",
    /* the two slider columns of 5-in-a-Row: discs already in place, a gold line round them */
    ".c4-fixcol{position:absolute;z-index:3;pointer-events:none;top:calc(var(--cs) * 1.33);height:calc(var(--cs) * (var(--H) - .06));left:calc(var(--cs) * (.33 + var(--fc)));width:calc(var(--cs) * .94);border-radius:calc(var(--cs) * .2);box-shadow:inset 0 0 0 max(1.5px,calc(var(--cs) * .035)) rgba(240,208,140,.75),inset 0 0 calc(var(--cs) * .3) rgba(240,208,140,.16)}" + F + " .c4ph-cell.is-fix::after{content:'';position:absolute;inset:14%;border-radius:50%;box-shadow:0 0 0 2px rgba(240,208,140,.85)}",
    /* the wet table mirrors the discs (the table is .68 cells under the holes) */
    F + " .c4-discs{-webkit-box-reflect:below calc(var(--cs) * 1.36) linear-gradient(transparent 58%,rgba(0,0,0,.46))}",
    /* (not on a TV: the board fills the screen's height there, so the mirrored discs were cut by the screen's edge and lay under the words at the bottom) */
    "html[data-tv] " + F + " .c4-discs{-webkit-box-reflect:initial}",   /* ("none" is not a value Chrome takes here) */
    "html[data-photo='connect4'] .c4-sw,html[data-photo='connect4'] .c4ph-me{background:center/118% no-repeat}html[data-photo='connect4'] .c4-sw::after,html[data-photo='connect4'] .c4-sw::before{content:none}html[data-photo='connect4'] .c4-sw.is-r,html[data-photo='connect4'] .c4ph-me.is-r{background-image:" + MK.r + ",url(" + u("disc-r-body") + ")}html[data-photo='connect4'] .c4-sw.is-y,html[data-photo='connect4'] .c4ph-me.is-y{background-image:" + MK.y + ",url(" + u("disc-y-body") + ")}",
    /* the Party phone's board */
    F + ".c4ph-bd{position:relative;padding:0 0 calc(var(--cs) * 1.0);border-radius:0}" + F + " .c4ph-strip," + F + " .c4ph-cols{width:calc(var(--cs) * var(--W));margin:0 auto}",
    F + " .c4ph-strip{height:calc(var(--cs) * 1.3)}" + F + " .c4ph-gh{left:0;right:0;top:0;width:var(--cs);height:var(--cs);aspect-ratio:auto;border-radius:0;background-position:center;background-size:100% 100%;background-repeat:no-repeat;box-shadow:none;opacity:1}" + F + " .c4ph-gh.is-pop{background-image:none}",
    F + " .c4ph-col{border-radius:0}" + F + " .c4ph-col.is-sel{background:linear-gradient(180deg,rgba(140,185,255,.62),rgba(140,185,255,.30))}",
    F + " .c4ph-cell{width:var(--cs);height:var(--cs);aspect-ratio:auto;margin:0;border-radius:0;box-shadow:none}" + F + " .c4ph-cell:not(.is-r):not(.is-y){background:none}" + F + " .c4ph-cell.is-r," + F + " .c4ph-cell.is-y{background-position:center;background-size:100% 100%;background-repeat:no-repeat;box-shadow:none}",
    F + " .c4ph-cell.is-r.is-win{background-image:" + MK.r + ",url(" + u("disc-r-hot-body") + ")}" + F + " .c4ph-cell.is-y.is-win{background-image:" + MK.y + ",url(" + u("disc-y-hot-body") + ")}",
    F + " .c4ph-cell.is-last::after," + F + " .c4ph-cell.is-poptarget::after{content:'';position:absolute;inset:16%;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 7px rgba(255,255,255,.6)}",
    F + ".c4ph-bd .c4-front{left:calc(50% - var(--cs) * var(--W) / 2)}" + F + ".c4ph-bd .c4-rail{left:calc(50% - var(--cs) * (var(--W) / 2 + .35))}"
  ].join("\n"); d.head.appendChild(s);
}
function parts(box, W, H, left) {
  Array.prototype.forEach.call(box.querySelectorAll(":scope > .ph-pic, :scope > .c4-front, :scope > .c4-rail, :scope > .c4-fixcol"), function (e) { e.remove(); });
  var pic = u("board" + W + "x" + H), im = d.createElement("img"); im.className = "ph-pic"; im.alt = ""; im.setAttribute("aria-hidden", "true"); im.decoding = "async"; im.draggable = false; im.src = pic;
  im.style.cssText = "left:" + left + ";top:calc(var(--cs) * -.7);width:calc(var(--cs) * " + (W + 4.6) + ");height:calc(var(--cs) * " + (H + 4.9) + ")"; box.insertBefore(im, box.firstChild);
  ["c4-front", "c4-rail"].forEach(function (c) { var e = d.createElement("div"); e.className = c; e.setAttribute("aria-hidden", "true"); e.style.backgroundImage = "url(" + pic + ")"; box.appendChild(e); });
}
var A = {
  MK: MK,
  on: function (W, H) { return PH.on() && !!HAVE[W + "x" + H]; },
  cell: function (aw, ah, W, H) { return Math.max(12, Math.floor(Math.min(aw / (W + (aw < 520 ? 1.3 : 2.2)), ah / (H + 2.2)))); },
  apply: function (frame, W, H, fix) {
    if (!frame) return false; if (!A.on(W, H)) { frame.classList.remove("c4-ph"); Array.prototype.forEach.call(frame.querySelectorAll(":scope > .ph-pic, :scope > .c4-front, :scope > .c4-rail"), function (e) { e.remove(); }); return false; }
    PH.css(); css(); frame.classList.add("c4-ph"); frame.style.setProperty("--W", W); frame.style.setProperty("--H", H); parts(frame, W, H, "calc(var(--cs) * -2)");
    (fix || []).forEach(function (c) { var e = d.createElement("div"); e.className = "c4-fixcol"; e.style.setProperty("--fc", c); frame.appendChild(e); }); return true;
  },
  phone: function (bd, W, H) {
    if (!bd) return false; if (!A.on(W, H)) { bd.classList.remove("c4-ph"); return false; }
    PH.css(); css(); var w = bd.clientWidth || 340; bd.classList.add("c4-ph"); bd.style.setProperty("--W", W); bd.style.setProperty("--H", H); bd.style.setProperty("--cs", Math.floor(w / (W + 1.25)) + "px");
    if (bd.getAttribute("data-ph") !== W + "x" + H) { bd.setAttribute("data-ph", W + "x" + H); parts(bd, W, H, "calc(50% - var(--cs) * " + (W / 2 + 2.3) + ")"); } return true;
  }
};
g.Connect4Photo = A;
})(window);
