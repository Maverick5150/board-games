/* CANDY LAND: the photograph look (window.CandyPhoto; ui/photo.js holds the shared part): each of the two boards is one photograph of our own little world of sweets (hard-candy squares on a gingerbread road with
   piped icing, sprinkles, gumdrops, lollipops, canes, the spun-sugar spire), taken so that every square lies exactly where board.js puts it: the movers, the gold rings, the glows and the landmark pictures stay
   the board's own drawing on top. The cards show photographed hard candy on paper, the movers are glossy gingerbread men in the seat's colour. Used by the solo page, the Party TV and the Party phone (cards).
   board.js asks: dress(state) after it has built a board, card(cd, cls) and back(cls) for the cards. No rules here. */
(function (g) {
"use strict";
var PH = g.BGPhoto, d = g.document; if (!PH || !d || g.CandyPhoto) return;
var u = function (n) { return PH.url("candy", n); }, ice = "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#fffaf2" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M43 26.5q7 5.5 14 0M18 34.6q2.6 5.4-.6 10.6M23.6 34q2.6 5.4-.4 10.4M82 34.6q-2.6 5.4.6 10.6M76.4 34q-2.6 5.4.4 10.4M27.4 80q5 5.6 12.2 5.8M72.6 80q-5 5.6-12.2 5.8"/><g fill="#fffaf2" stroke="none"><circle cx="44" cy="19.5" r="2.3"/><circle cx="56" cy="19.5" r="2.3"/></g></svg>') + "\")";
function css() {
  if (d.getElementById("cd-ph-css")) return; var s = d.createElement("style"), H = "html[data-photo='candy'] "; s.id = "cd-ph-css";
  s.textContent = [
    ".cd-lit{position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;user-select:none;-webkit-user-select:none}",
    [".cd-svg>rect", ".cd-svg>path", ".cd-scenery", ".cd-spire>:not(.cd-spireglow)", ".cd-shorts", ".cd-sq>rect", ".cd-sq.is-rainbow>*", ".cd-sq.is-sticky>g:not(.cd-warn)", ".cd-start>circle"].map(function (x) { return ".is-lit " + x; }).join(",") + "{display:none}",
    ".is-lit .cd-spireglow{opacity:.10}", ".is-lit .cd-sq.is-pic>g{filter:drop-shadow(0 1px 1px rgba(110,10,60,.55))}",
    H + ".cd-board{background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 30%,rgba(60,0,16,.45)),repeating-linear-gradient(45deg,#d9142e 0 .6rem,#fff3f0 .6rem 1.2rem);padding:.4rem;box-shadow:inset 0 0 0 1px rgba(255,255,255,.45),inset 0 0 .35rem rgba(80,0,20,.6),0 .9rem 2.2rem rgba(0,0,0,.7)}",
    /* the movers: one white photograph (its shade and its shine) in the colour of the seat */
    H + ".cd-gb .cd-gbody," + H + ".cd-gb .cd-gice{display:none}",
    H + ".cd-hopw::before{content:'';position:absolute;z-index:1;inset:-24% -17% -10%;background:url(" + u("man-shine") + ") center/100% 100%,url(" + u("man-shade") + ") center/100% 100%,var(--seat);background-blend-mode:screen,multiply;-webkit-mask:url(" + u("man-shade") + ") center/100% 100% no-repeat;mask:url(" + u("man-shade") + ") center/100% 100% no-repeat}",
    H + ".cd-hopw::after{content:'';position:absolute;z-index:2;inset:-24% -17% -10%;background:" + ice + " center/100% 100% no-repeat}",
    H + ".cd-hopw::before," + H + ".cd-hopw::after{pointer-events:none}" + H + ".cd-gb{inset:-24% -17% -10%;width:134%;height:134%;background:url(" + u("man-rim") + ") center/100% 100% no-repeat}",   /* a cream icing edge and his shadow */
    H + ".cd-toks .cd-tok .cd-gb," + H + ".cd-toks .cd-tok.is-turn .cd-gb{z-index:0}" + H + ".cd-tok.is-turn .cd-hopw::before{z-index:3}" + H + ".cd-tok.is-turn .cd-hopw::after{z-index:4}",   /* the rim under the bodies (z 1, the turn's z 3), every letter z 6 (index.html) */
    H + ".cd-tok .cd-ini{transform:translateY(-11%)}",   /* the photographed man's chest is higher */
    ".cd-cardsvg.is-photo{border-radius:8%/6%;box-shadow:0 0 0 .5px rgba(60,40,12,.5),0 1px 2px rgba(0,0,0,.5),0 .25rem .6rem rgba(0,0,0,.45)}"
  ].join("\n"); d.head.appendChild(s);
}
var N = 0, stock = PH.url("cards", "stock-white");
function img(n, x, y, w, h, more) { return '<image href="' + n + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"' + (more || "") + "/>"; }
var A = {
  on: function () { return PH.on(); },
  page: function (view) { if (!PH.on()) return; css(); PH.page("candy", view); PH.preload(["r", "p", "y", "b", "o", "g"].map(function (c) { return u("block-" + c); }).concat([stock, u("man-shade"), u("man-shine"), u("man-rim")])); },
  /* the photograph of the board goes under the drawing; until it has come the drawn board is there */
  dress: function (st) {
    var h = st && st.host; if (!h || !PH.on() || PH.cur !== "candy" || !h.isConnected) return; css(); h.classList.remove("is-lit"); var i = new Image(), was = h.querySelector(".cd-lit"); if (was) was.remove();
    i.className = "cd-lit"; i.alt = ""; i.setAttribute("aria-hidden", "true"); i.onload = function () { if (st.host === h && st.svg && h.contains(st.svg)) { h.insertBefore(i, h.firstChild); h.classList.add("is-lit"); } }; i.src = u(st.bd === "b84" ? "board-84" : "board-04");
  },
  card: function (cd, cls, pics) {
    css(); var b = function (x, y, s, c) { return img(u("block-" + c.toLowerCase()), x, y, s, s); }, body, id = "cdph" + (++N);
    if (cd.pic != null) body = '<rect x="11" y="13" width="78" height="114" rx="8" fill="#ffcfe2"/><rect x="11" y="13" width="78" height="114" rx="8" fill="none" stroke="#f277ab" stroke-width="2"/><g transform="translate(13 31) scale(.74)">' + pics[cd.pic] + '</g><path d="M50 113l-4-4a3 3 0 0 1 4-4 3 3 0 0 1 4 4z" fill="#f277ab"/>';
    else body = cd.n === 2 ? b(20, 8, 60, cd.c) + b(20, 72, 60, cd.c) : b(12, 32, 76, cd.c);
    return '<svg class="' + (cls || "cd-cardsvg") + ' is-photo" viewBox="0 0 100 140" aria-hidden="true" focusable="false"><defs><clipPath id="' + id + '"><rect width="100" height="140" rx="8"/></clipPath></defs><g clip-path="url(#' + id + ')">' + img(stock, 0, 0, 100, 140) + '<rect x="5.5" y="5.5" width="89" height="129" rx="6" fill="none" stroke="#e58aa8" stroke-width="1.4" stroke-opacity=".9"/>' + body + "</g></svg>";
  },
  /* the back: the board's own candy stripe with the paper's light over it */
  back: function (svg) { css(); return svg.replace('class="', 'class="is-photo ').replace("</svg>", img(stock, 0, 0, 100, 140, ' style="mix-blend-mode:multiply" opacity=".85"') + "</svg>"); }
};
g.CandyPhoto = A;
})(window);
