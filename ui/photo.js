/* Board Games — the photograph look (window.BGPhoto). The CEO, 2026-12-23: "I want an entire graphics update for all games to match the picture of each game on the app."
   Every board, piece and table is a photograph of a real-looking 3D model of ours (made with BG_audit/graphics/studio: our own shapes and materials, soft lights, real shadows and
   reflections), and the page lays its live squares, marks and pieces exactly over it. ONE place for the solo pages and for Party Mode's TV and phones.

   THE CAMERA. A board is seen from a chair on a TV ("tv": tilted 48 degrees) and from the hand on a phone ("ph": 27 degrees). The photograph and the page use the same numbers: a flat
   board of side --bs under  transform: perspective(P * bs) rotateX(th)  covers the photographed board to the pixel, and project() says where a point of the board is on the screen.
     BGPhoto.on()                      is the look on (yes, unless this device chose the drawn look: BGPhoto.set(false), kept as bg_look)
     BGPhoto.view()                    "tv" | "ph"
     BGPhoto.page(game, view)          the page of this game: html[data-photo=game], its table behind everything (ui/photo/<game>/table-<view>.webp); BGPhoto.page(null) = off
     BGPhoto.url(game, name, view)     the address of a photograph
     BGPhoto.project(u, v, view)       u, v = a point of the board from its middle, in boards (-0.5 .. 0.5, v down): {x, y (in boards, from the middle), k (how much nearer = bigger)}
     BGPhoto.tf(c, r, W, view)         the transform of a piece standing on column c, row r of a board of W squares (units of the piece's own size, one square)
     BGPhoto.fit(aw, ah, W, view, o)   {bs, dy}: the biggest board for an area of aw x ah px, and how far to move it so what is seen is in the middle
     BGPhoto.size(frame, {bs, dy}, W)  gives the frame that size and place (its parent is the area; --bs, --sq, --ph-dy)
     BGPhoto.board(frame, {game, pic, view})   puts the board's photograph into a frame (.ph-frame)
     BGPhoto.piece(game, name, view)   the two pictures of a standing piece: its shadow and reflection (.ph-u) and itself (.ph-b)
     BGPhoto.preload([urls]) -> Promise
   No game rules, no state. A picture that does not load leaves the drawn look of the page as it is (html[data-photo] is only set when the table has loaded). */
(function (g) {
"use strict";
if (g.BGPhoto) return;
var d = g.document, KEY = "bg_look", SRC = "", BASE = "../ui/photo/";
try { SRC = d.currentScript && d.currentScript.src || ""; if (SRC) BASE = SRC.replace(/photo\.js(\?.*)?$/, "photo/"); } catch (e) { }
/* th = the tilt, P = the eye's distance in boards, pic = what the photograph covers (boards, from the middle: left, right, top, bottom), see = the board with its frame as it is seen (half width at the front, top, bottom) */
var RIG = { tv: { th: 48, P: 2.5, pic: [-.86, .86, -.52, .64], see: [.695, -.352, .468] }, ph: { th: 27, P: 2.6, pic: [-.80, .80, -.66, .78], see: [.648, -.468, .585] } };
Object.keys(RIG).forEach(function (k) { var r = RIG[k], a = r.th * Math.PI / 180; r.c = Math.cos(a); r.s = Math.sin(a); });
function store(k, v) { try { if (v === undefined) return g.localStorage.getItem(k); if (v === null) g.localStorage.removeItem(k); else g.localStorage.setItem(k, v); } catch (e) { } return null; }
function isTV() { try { return !!g.AndroidTV || /[?&]tv=1(&|$)/.test(g.location.search) || d.documentElement.hasAttribute("data-tv"); } catch (e) { return false; } }
var B = {
  RIG: RIG, base: BASE, cur: null, css: css, css: css, css: css, css: css,
  on: function () { return store(KEY) !== "drawn"; },
  set: function (on) { store(KEY, on ? null : "drawn"); },
  view: function () { return isTV() ? "tv" : "ph"; },
  url: function (game, name, view) { return BASE + game + "/" + name + (view ? "-" + view : "") + ".webp"; },
  project: function (u, v, view) { var r = RIG[view] || RIG.ph, z = v * r.s, k = r.P / (r.P - z); return { x: u * k, y: v * r.c * k, k: k }; },
  tf: function (c, r, W, view) { var p = B.project((c + .5) / W - .5, (r + .5) / W - .5, view), n = function (x) { return Math.round(x * 1e3) / 1e3; }; return "translate(" + n((W / 2 - .5 + p.x * W) * 100) + "%," + n((W / 2 - .5 + p.y * W) * 100) + "%) scale(" + n(p.k) + ")"; },
  fit: function (aw, ah, W, view, o) {
    o = o || {}; var r = RIG[view] || RIG.ph, half = view === "tv" ? r.see[0] : .5 * r.P / (r.P - .5 * r.s) + .012, H = r.see[2] - r.see[1];   /* on a phone the squares fill the width and the frame runs off the sides, like a close photograph */
    var bs = Math.min((aw - 2 * (o.pad || 0)) / (2 * half), ah / H); bs = Math.max(W * (o.min || 16), Math.floor(bs / W) * W); return { bs: bs, dy: -(r.see[1] + r.see[2]) / 2 * bs };
  },
  size: function (frame, f, W) { var s = frame.style; s.setProperty("--bs", f.bs + "px"); s.setProperty("--pad", "0px"); s.setProperty("--sq", (f.bs / W) + "px"); s.setProperty("--ph-dy", Math.round(f.dy) + "px"); },
  /* the photograph lies UNDER everything that is written on the page (z-index -1, like the table), the squares and the men keep their place in the page */
  board: function (frame, o) {
    css(); var r = RIG[o.view] || RIG.ph, im = frame.querySelector(":scope > .ph-pic"); frame.classList.add("ph-frame"); frame.setAttribute("data-phv", o.view);
    frame.style.setProperty("--ph-th", r.th + "deg"); frame.style.setProperty("--ph-p", r.P);
    if (frame.parentNode && frame.parentNode.classList) frame.parentNode.classList.add("ph-area");
    if (!im) { im = d.createElement("img"); im.className = "ph-pic"; im.alt = ""; im.setAttribute("aria-hidden", "true"); im.decoding = "async"; im.draggable = false; frame.insertBefore(im, frame.firstChild); }
    im.style.left = "calc(50% + var(--bs) * " + r.pic[0] + ")"; im.style.top = "calc(50% + var(--bs) * " + r.pic[2] + ")"; im.style.width = "calc(var(--bs) * " + (r.pic[1] - r.pic[0]) + ")"; im.style.height = "calc(var(--bs) * " + (r.pic[3] - r.pic[2]).toFixed(3) + ")";
    var u = B.url(o.game, o.pic, o.view); if (im.getAttribute("src") !== u) im.src = u; return im;
  },
  piece: function (game, name, view) { return '<i class="ph-u" style="background-image:url(' + B.url(game, name, view + "-under") + ')"></i><i class="ph-b" style="background-image:url(' + B.url(game, name, view + "-body") + ')"></i>'; },
  preload: function (list) { return Promise.all(list.map(function (u) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(true); }; i.onerror = function () { res(false); }; i.src = u; }); })).then(function (a) { return a.every(Boolean); }); },
  /* the shared die (.bg-die, BGUI.dice) in the photographs of the Yahtzee dice: a game asks for it when it dresses its page; seat-coloured and gold dice stay as they are */
  dice: function () {
    if (d.getElementById("ph-dice")) return; var s = d.createElement("style"), D = "html[data-photo] .bg-die[data-value]:not(.bg-die--seat):not(.bg-die--gold)", t = D + "{background:none;box-shadow:none}" + D + ">svg{opacity:0}" + D + "::before{content:'';position:absolute;inset:-23%;background:center/100% 100% no-repeat;pointer-events:none}", l = [B.url("yahtzee", "roll-body")], i; s.id = "ph-dice";
    for (i = 1; i <= 6; i++) { l.push(B.url("yahtzee", "d" + i + "-body"), B.url("yahtzee", "d" + i + "-under")); t += D + "[data-value='" + i + "']::before{background-image:url(" + l[l.length - 2] + "),url(" + l[l.length - 1] + ")}"; }
    s.textContent = t + D + ".is-rolling::before{background:url(" + l[0] + ") 0 0/1200% 100% no-repeat;animation:ph-die .44s steps(12) infinite}@keyframes ph-die{to{background-position:109.0909% 0}}"; d.head.appendChild(s); B.preload(l);
  },
  page: function (game, view, o) {   /* o (the card games): {src: another picture for behind the page, shade: how dark it is} */
    var h = d.documentElement, t = d.getElementById("phTable");
    if (!game || !B.on()) { B.cur = null; h.removeAttribute("data-photo"); if (t) t.remove(); return Promise.resolve(false); }
    css(); view = view || B.view(); B.cur = game; var u = o && o.src || B.url(game, "table", g.innerWidth > g.innerHeight ? "tv" : "ph");   /* (the table alone: the wide one in a wide window) */
    return B.preload([u]).then(function (ok) {
      if (B.cur !== game) return false; if (!ok) { B.cur = null; return false; }
      var e = d.getElementById("phTable"); if (!e) { e = d.createElement("div"); e.id = "phTable"; e.setAttribute("aria-hidden", "true"); d.body.insertBefore(e, d.body.firstChild); }
      e.style.backgroundImage = (o && o.shade ? "linear-gradient(rgba(0,0,0," + o.shade + "),rgba(0,0,0," + o.shade + "))," : "") + "url(" + u + ")"; h.setAttribute("data-photo", game); return true; });
  }
};
function css() {
  if (d.getElementById("ph-css")) return; var s = d.createElement("style"); s.id = "ph-css";
  s.textContent =
    "#phTable{position:fixed;inset:0;z-index:-1;pointer-events:none;background:#0d0704 center/cover no-repeat}" +
    "html[data-photo] .bg-ambient,html[data-photo] #bgskin{display:none!important}" +
    "html[data-photo] body.bg-app--felt::before,html[data-photo] body.bg-app--scene::before{display:none!important}" +
    "html[data-photo],html[data-photo] body.bg-app{background:transparent!important}" +
    ".ph-frame.ph-frame{background:none!important;box-shadow:none!important;border:0!important;outline-offset:0;border-radius:0!important;padding:0!important;position:absolute!important;left:calc(50% - var(--bs) / 2)!important;top:calc(50% - var(--bs) / 2 + var(--ph-dy,0px))!important;right:auto!important;bottom:auto!important;margin:0!important;width:var(--bs)!important;height:var(--bs)!important;overflow:visible!important}" +
    ".ph-area{position:relative}html[data-photo] body{overflow-x:hidden}@supports(overflow-x:clip){html[data-photo] body,html[data-photo] #main{overflow-x:clip}}" +   /* the photograph runs off the sides of a phone: the page never scrolls sideways for it */
    "html[data-photo][data-pgame]{overflow:hidden}" +   /* the Party TV page of a game is one screen: a photograph that runs off its foot must not make it scroll */
    ".ph-pic{position:absolute;z-index:-1;max-width:none!important;pointer-events:none;user-select:none;-webkit-user-select:none}" +
    ".ph-plane{position:absolute;inset:0;z-index:1;transform:perspective(calc(var(--bs) * var(--ph-p,2.5))) rotateX(var(--ph-th,30deg));transform-origin:50% 50%}" +
    ".ph-u,.ph-b{position:absolute;left:-12%;top:-18%;width:124%;height:124%;background:center/100% 100% no-repeat;pointer-events:none;transition:transform .16s ease-out,opacity .16s ease-out}" +
    ".is-lift>.ph-b{transform:translateY(-15%)}.is-lift>.ph-u{opacity:.6;transform:translateY(5%) scale(1.05)}";
  (d.head || d.documentElement).appendChild(s);
}
g.BGPhoto = B;
})(window);
