/* GUESS WHO - the shared face drawing: window.GuessWho.Faces (also module.exports). One drawing for the Party TV, the Party phones and the solo page.
   Pure string functions, no DOM, no dependencies, nothing happens at import time. The faces are drawn from the attribute table of the ORIGINAL cast (GuessWho.Engine.ROSTER, guesswho/engine.js):
   flat, friendly, geometric vectors on one layout grid (viewBox 0 0 100 120, the eyes, nose and mouth sit in the same places on every face), so two faces differ only by what the table
   says: face shape (round / oval / square), skin tone (pale / tan / brown / dark), hair colour (black / brown / blonde / red / white) and style (short / long / curly; bald = no hair), eye
   colour (brown / blue / green), glasses, a hat, a beard, a moustache, rosy cheeks, earrings, a big nose, freckles; the gender shows in the brows, lashes, lips and hair line. Every face has its
   own shirt colour + collar and card tint, so two people who share their hair still read as two people. No ids are used inside the markup (nothing to collide with 24 faces on one page).
   Nothing here is copied from a commercial edition: the cast, the names and the drawing are this project's own.
   API
     Faces.svg(idOrRecord, opts)    -> an SVG string. idOrRecord = a cast id (0..23) or a record shaped like a ROSTER entry (tests / the hero art draw odd faces that way).
        opts.size   width in px (the height is 1.2 x); without it the SVG has no width/height and takes the size of its box (CSS)
        opts.down   true = the face is turned DOWN: a plain card back with the project's motif (a question mark on bronze), no face
        opts.dim    true = ruled out: the face is shaded and crossed (a shape as well as a shade, never colour alone); opts.cross:false leaves the cross off
        opts.cls    extra class names on the <svg>; opts.title false = no aria-label (a decorative face next to its printed name)
     Faces.inner(idOrRecord, opts)  -> the same drawing without the <svg> wrapper, in 100 x 120 units (a <g> body: the hero art places it with a transform)
     Faces.back(opts)               -> a card back (same as svg(.., {down:true}) without a face)
     Faces.describe(idOrRecord)     -> the plain words of what is drawn: "red curly hair, green eyes, freckles" (a woman / a man first)
     Faces.name(id), Faces.W, Faces.H (100, 120), Faces.setRoster(table) (use another attribute table: tests)
   Needs the ROSTER: window.GuessWho.Engine.ROSTER (the phone page loads engine.js for data only); in node it is require()d from ./engine.js on first use. */
(function (g) {
  "use strict";
  var GW = g.GuessWho = g.GuessWho || {};
  var ROSTER = null;
  function roster() {
    if (ROSTER) return ROSTER;
    var E = GW.Engine; if (E && E.ROSTER) return (ROSTER = E.ROSTER);
    if (typeof require === "function") { try { var e = require("./engine.js"); if (e && e.ROSTER) return (ROSTER = e.ROSTER); } catch (x) { } }
    return [];
  }
  function n1(x) { return Math.round(x * 10) / 10; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- the palettes ---------- */
  var SKIN = { pale: { f: "#f7dcc8", s: "#dca98a", n: "#eeb596" }, tan: { f: "#e9bd8f", s: "#c18a5b", n: "#d9a074" }, brown: { f: "#b97d4f", s: "#8d5832", n: "#a56a3f" }, dark: { f: "#7f4e32", s: "#573220", n: "#6c3f27" } };
  var HAIR = { black: { f: "#25212b", s: "#0f0d13", b: "#25212b" }, brown: { f: "#7a4526", s: "#4b2812", b: "#5e3419" }, blonde: { f: "#f0c24d", s: "#b98a1f", b: "#c4912a" }, red: { f: "#c8481c", s: "#7d2a0c", b: "#a3380f" }, white: { f: "#f2f2f7", s: "#8f8da2", b: "#a9a7ba" } };
  var BALD = { f: "#4a3426", s: "#2c1f16", b: "#4a3426" };   // brows, moustache and beard of a face with no hair on top
  var IRIS = { brown: "#7b4a1f", blue: "#2f80e2", green: "#2fa24f" };
  var SHIRT = ["#d9534f", "#2f6fbd", "#3b9b5a", "#8a4fb8", "#e08a1e", "#2d3e55", "#1fa0a0", "#c4427d"];
  var COLLAR = ["#fff4d6", "#ffd45c", "#bfe3ff"];
  var TINT = ["#ffe9c9", "#d7ecff", "#e0f5dc", "#f6dcee", "#fff3b8", "#e6e0fb"];
  var HATC = ["#c0392b", "#2b6cb6", "#2e8b57", "#8e44ad", "#e67e22", "#2c3e50", "#16a085", "#d4488a"];
  var INK = "#2a2230";

  /* the photograph look (photo.js): a picture of the person instead of the drawing; opts.drawn asks for the drawing */
  function photo(o) { var P = g.GuessWhoPhoto; return P && !(o && o.drawn) && P.on() ? P : null; }
  function rec(x) { return (typeof x === "number" || typeof x === "string") ? (roster()[+x] || null) : x; }
  function mouthShape(r, parts) {
    if (r.gender === "female") parts.push('<path d="M42.5 73 Q50 69.5 57.5 73 Q50 81 42.5 73 Z" fill="#c8485c"/><path d="M43.5 73.2 Q50 71 56.5 73.2" fill="none" stroke="#8f2a3c" stroke-width="1" stroke-linecap="round"/>');
    else parts.push('<path d="M42 72.5 Q50 79 58 72.5" fill="none" stroke="#4a2a22" stroke-width="2.6" stroke-linecap="round"/>');
  }
  /* the body of one face, in 100 x 120 units */
  function inner(x, o) {
    var r = rec(x); o = o || {};
    if (o.down || !r) return backInner(o);
    var ph = photo(o), pic = ph && roster()[r.id] === r ? ph.face(r.id) : ""; if (pic) return pic + (o.dim ? dimInner(o) : "");
    var id = r.id | 0, sk = SKIN[r.skin] || SKIN.tan, hc = r.hair === "bald" ? BALD : (HAIR[r.hair] || HAIR.brown), P = [], bald = r.hair === "bald" || r.style === "none", female = r.gender === "female";
    var shirt = SHIRT[id % 8], collar = COLLAR[Math.floor(id / 8) % 3], cv = (id + Math.floor(id / 8)) % 3, tint = TINT[id % 6], hatc = HATC[(id * 3 + 1) % 8];
    var hstroke = ' stroke="' + hc.s + '" stroke-width="1.4" stroke-linejoin="round"';
    /* card */
    P.push('<rect x="1" y="1" width="98" height="118" rx="9" fill="' + tint + '" stroke="#00000040" stroke-width="1.6"/>');
    /* long hair behind everything */
    if (!bald && r.style === "long") P.push('<path d="M17 58 Q13 19 50 15 Q87 19 83 58 L86 96 L14 96 Z" fill="' + hc.f + '"' + hstroke + '/>');
    /* neck + shoulders + collar */
    P.push('<rect x="42.5" y="76" width="15" height="22" fill="' + sk.s + '"/>');
    P.push('<path d="M9 119 L9 114 Q12 96 38 92 L62 92 Q88 96 91 114 L91 119 Z" fill="' + shirt + '" stroke="#00000030" stroke-width="1.2"/>');
    if (cv === 0) P.push('<path d="M39.5 92 Q50 108 60.5 92 Z" fill="' + sk.s + '"/><path d="M39 92 Q50 108 61 92" fill="none" stroke="' + collar + '" stroke-width="4" stroke-linecap="round"/>');
    else if (cv === 1) P.push('<path d="M38 92 L50 110 L62 92 Z" fill="' + sk.s + '"/><path d="M36 91 L50 111 L64 91" fill="none" stroke="' + collar + '" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>');
    else P.push('<path d="M40 92 L50 101 L60 92 Z" fill="' + sk.s + '"/><path d="M38 90 L50 102 L40 99 Z M62 90 L50 102 L60 99 Z" fill="' + collar + '" stroke="#00000028" stroke-width="1"/><path d="M50 103 L50 119" stroke="' + collar + '" stroke-width="2.2"/><circle cx="50" cy="108" r="1.7" fill="' + collar + '"/><circle cx="50" cy="114" r="1.7" fill="' + collar + '"/>');
    /* ears (+ earrings) */
    P.push('<ellipse cx="22.5" cy="56" rx="5" ry="6.5" fill="' + sk.f + '" stroke="' + sk.s + '" stroke-width="1.4"/><ellipse cx="77.5" cy="56" rx="5" ry="6.5" fill="' + sk.f + '" stroke="' + sk.s + '" stroke-width="1.4"/>');
    if (r.earrings) P.push('<circle cx="22" cy="64.5" r="3.4" fill="#f4c542" stroke="#8a6a10" stroke-width="1.2"/><circle cx="78" cy="64.5" r="3.4" fill="#f4c542" stroke="#8a6a10" stroke-width="1.2"/>');
    /* the head: round / oval / square */
    var head = r.face === "oval" ? '<ellipse cx="50" cy="56" rx="22.8" ry="31.5"' : r.face === "square" ? '<rect x="23" y="27" width="54" height="58" rx="12"' : '<ellipse cx="50" cy="56" rx="28.5" ry="27.5"';
    P.push(head + ' fill="' + sk.f + '" stroke="' + sk.s + '" stroke-width="1.6"/>');
    /* rosy cheeks */
    if (r.rosy) P.push('<circle cx="34" cy="65" r="6.2" fill="#ff4f6d" opacity=".5"/><circle cx="66" cy="65" r="6.2" fill="#ff4f6d" opacity=".5"/>');
    /* beard (behind the mouth) */
    if (r.beard) P.push('<path d="M24 58 Q23 94 50 95.5 Q77 94 76 58 Q73 70 66 69.5 Q50 62 34 69.5 Q27 70 24 58 Z" fill="' + hc.f + '"' + hstroke + '/>');
    /* nose */
    if (r.bignose) P.push('<ellipse cx="50" cy="62" rx="8" ry="9" fill="' + sk.n + '" stroke="' + sk.s + '" stroke-width="1.5"/><circle cx="46.6" cy="66" r="1.5" fill="' + sk.s + '"/><circle cx="53.4" cy="66" r="1.5" fill="' + sk.s + '"/><ellipse cx="47.5" cy="58" rx="2" ry="2.8" fill="#ffffff" opacity=".4"/>');
    else P.push('<path d="M50 56 L47.6 63.5 Q50 66 52.4 63.5" fill="none" stroke="' + sk.s + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
    /* mouth (a beard gets a little skin patch to sit on) */
    if (r.beard) P.push('<ellipse cx="50" cy="75" rx="9.5" ry="4.8" fill="' + sk.f + '"/>');
    mouthShape(r, P);
    if (r.moustache) P.push('<path d="M35.5 71 Q42 62.5 50 67 Q58 62.5 64.5 71 Q57 72.5 50 70.4 Q43 72.5 35.5 71 Z" fill="' + hc.f + '"' + hstroke + '/>');
    /* eyes + brows */
    var ic = IRIS[r.eyes] || IRIS.brown;
    [37, 63].forEach(function (cx, k) {
      P.push('<ellipse cx="' + cx + '" cy="52" rx="8" ry="6.8" fill="#ffffff" stroke="' + INK + '" stroke-width="1.4"/><circle cx="' + (cx + (k ? -0.6 : 0.6)) + '" cy="52.4" r="4.9" fill="' + ic + '"/><circle cx="' + (cx + (k ? -0.6 : 0.6)) + '" cy="52.4" r="2.1" fill="#14101a"/><circle cx="' + (cx + 1.8) + '" cy="50.6" r="1.1" fill="#ffffff"/>');
      if (female) P.push('<path d="M' + (k ? cx + 7.6 : cx - 7.6) + " 50.4 L" + (k ? cx + 11 : cx - 11) + ' 47.6 M' + (k ? cx + 6 : cx - 6) + " 48 L" + (k ? cx + 8.6 : cx - 8.6) + ' 44.8" fill="none" stroke="' + INK + '" stroke-width="1.5" stroke-linecap="round"/>');
    });
    P.push(female ? '<path d="M28.5 43.5 Q37 37.5 45.5 42.5 M54.5 42.5 Q63 37.5 71.5 43.5" fill="none" stroke="' + hc.b + '" stroke-width="2.4" stroke-linecap="round"/>'
      : '<path d="M28.5 44 Q37 39.5 46 43 M54 43 Q63 39.5 71.5 44" fill="none" stroke="' + hc.b + '" stroke-width="3.8" stroke-linecap="round"/>');
    /* freckles */
    if (r.freckles) { var fc = r.skin === "dark" ? "#d49a6c" : "#9a5530", fp = [[43, 60.4], [46.5, 62.4], [53.5, 62.4], [57, 60.4], [39.5, 63.6], [60.5, 63.6], [43.5, 66.4], [56.5, 66.4]]; P.push(fp.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.35" fill="' + fc + '"/>'; }).join("")); }
    /* glasses */
    if (r.glasses) P.push('<rect x="26" y="44.2" width="22" height="16" rx="6.5" fill="#cfe9ff" fill-opacity=".28" stroke="#23242c" stroke-width="2.5"/><rect x="52" y="44.2" width="22" height="16" rx="6.5" fill="#cfe9ff" fill-opacity=".28" stroke="#23242c" stroke-width="2.5"/><path d="M48 51 L52 51 M26 50 L23 52 M74 50 L77 52" fill="none" stroke="#23242c" stroke-width="2.4" stroke-linecap="round"/>');
    /* hair on top */
    if (!bald) {
      if (r.style === "curly") {
        var cs = "", a, cxs, cys;
        for (a = 0; a < 9; a++) { var t = (a / 8) * Math.PI; cxs = 50 - Math.cos(t) * 29; cys = 47 - Math.sin(t) * 25; cs += '<circle cx="' + n1(cxs) + '" cy="' + n1(cys) + '" r="9.4" fill="' + hc.f + '"' + hstroke + '/>'; }
        cs += '<circle cx="20.5" cy="55" r="7.6" fill="' + hc.f + '"' + hstroke + '/><circle cx="79.5" cy="55" r="7.6" fill="' + hc.f + '"' + hstroke + '/>';
        P.push(cs + '<path d="M22 56 Q20 36 50 30 Q80 36 78 56 Q74 44 66 40 Q50 34 34 40 Q26 44 22 56 Z" fill="' + hc.f + '"/>');
      } else if (r.style === "long") {
        P.push('<path d="M20.5 62 Q16 24 50 19 Q84 24 79.5 62 Q76 47 66 40 Q56 33 40 36 Q28 41 20.5 62 Z" fill="' + hc.f + '"' + hstroke + '/>');
      } else if (female) {   // short, swept fringe
        P.push('<path d="M21 57 Q18 24 50 20 Q82 24 79 57 Q78 46 72 41 Q58 44 44 36 Q36 44 27 44 Q22 48 21 57 Z" fill="' + hc.f + '"' + hstroke + '/>');
      } else {               // short crop
        P.push('<path d="M21.5 56 Q17 23 50 19.5 Q83 23 78.5 56 Q77.5 44 70 38.5 Q50 33 30 38.5 Q22.5 44 21.5 56 Z" fill="' + hc.f + '"' + hstroke + '/>');
      }
    } else P.push('<path d="M36 32 Q50 26 64 32" fill="none" stroke="#ffffff" stroke-opacity=".38" stroke-width="3" stroke-linecap="round"/>');
    /* hat */
    if (r.hat) {
      var hs = shade(hatc, -0.28);
      P.push('<path d="M29 37 Q27 11 50 11 Q73 11 71 37 Z" fill="' + hatc + '" stroke="' + hs + '" stroke-width="1.5" stroke-linejoin="round"/><rect x="28.6" y="29" width="42.8" height="6.6" fill="' + hs + '"/><ellipse cx="50" cy="37.4" rx="31" ry="6.4" fill="' + hatc + '" stroke="' + hs + '" stroke-width="1.5"/><path d="M40 16 Q46 13 54 13" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="2.4" stroke-linecap="round"/>');
    }
    if (o.dim) P.push(dimInner(o));
    return P.join("");
  }
  function shade(hex, k) {   // k < 0 darker, k > 0 lighter
    var v = [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); });
    return "#" + v.map(function (c) { c = k < 0 ? Math.round(c * (1 + k)) : Math.round(c + (255 - c) * k); return ("0" + Math.max(0, Math.min(255, c)).toString(16)).slice(-2); }).join("");
  }
  function dimInner(o) {
    return '<rect x="1" y="1" width="98" height="118" rx="9" fill="#0d1017" fill-opacity=".66"/>' + (o.cross === false ? "" : '<path d="M20 24 L80 96 M80 24 L20 96" fill="none" stroke="#f2e8d4" stroke-opacity=".78" stroke-width="5.5" stroke-linecap="round"/>');
  }
  function backInner(o) {
    var ph = photo(o); if (ph) return ph.back() + (o && o.dim ? dimInner(o) : "");
    var d = "", i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) d += '<path d="M' + (22 + i * 28) + " " + (18 + j * 26) + 'l5 5l-5 5l-5 -5z" fill="#a17a44" fill-opacity=".34"/>';
    return '<rect x="1" y="1" width="98" height="118" rx="9" fill="#2b2216" stroke="#a17a44" stroke-width="2"/><rect x="7.5" y="7.5" width="85" height="105" rx="5.5" fill="none" stroke="#a17a44" stroke-width="1.5" stroke-opacity=".8"/>' + d +
      '<circle cx="50" cy="60" r="26" fill="#2b2216" stroke="#a17a44" stroke-width="2"/><path d="M39 52 Q39 38 50 38 Q61 38 61 50 Q61 58 51 62.5 Q49 64 49 70" fill="none" stroke="#e1cba3" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="49" cy="80" r="4" fill="#e1cba3"/>' + (o && o.dim ? dimInner(o) : "");
  }
  function wrap(body, o, label) {
    o = o || {};
    var sz = +o.size, dims = sz > 0 ? ' width="' + n1(sz) + '" height="' + n1(sz * 1.2) + '"' : "";
    return '<svg class="gwf' + (o.down ? " is-down" : "") + (o.dim ? " is-dim" : "") + (o.cls ? " " + esc(o.cls) : "") + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"' + dims + ' focusable="false"' + (label && o.title !== false ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ">" + body + "</svg>";
  }
  function svg(x, o) {
    o = o || {}; var r = rec(x);
    return wrap(inner(x, o), o, o.down ? "A face turned down" : (r ? r.name + (o.dim ? ", ruled out" : "") : ""));
  }
  function back(o) { o = o || {}; return wrap(backInner(o), Object.assign({}, o, { down: true }), "A face turned down"); }
  var HAIRW = { black: "black", brown: "brown", blonde: "blonde", red: "red", white: "white" };
  function describe(x) {
    var r = rec(x); if (!r) return "";
    var p = [], hair = r.hair === "bald" ? "bald" : (HAIRW[r.hair] || r.hair) + " " + r.style + " hair";
    p.push(hair, r.eyes + " eyes");
    [["glasses", "glasses"], ["hat", "a hat"], ["beard", "a beard"], ["moustache", "a moustache"], ["rosy", "rosy cheeks"], ["earrings", "earrings"], ["bignose", "a big nose"], ["freckles", "freckles"]].forEach(function (k) { if (r[k[0]]) p.push(k[1]); });
    return (r.gender === "female" ? "woman" : "man") + ": " + p.join(", ");
  }
  var Faces = { svg: svg, inner: inner, back: back, describe: describe, name: function (id) { var r = rec(id); return r ? r.name : ""; }, W: 100, H: 120, setRoster: function (t) { ROSTER = t || null; }, INK: INK };
  GW.Faces = Faces;
  if (typeof module !== "undefined" && module.exports) module.exports = Faces;
})(typeof window !== "undefined" ? window : globalThis);
