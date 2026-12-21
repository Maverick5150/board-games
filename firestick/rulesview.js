/* The rules in play, in one place for both sides of Party Mode (brief 56; the CEO's rule: "Anything done on the solo should be done in party mode").
   firestick/index.html (the TV host) builds ONE summary of the running game's rules from its lobby's own data when the game starts:
     {title: "Hasbro 2022 · custom rules" / "Standard rules", ref: the Version's name (or "the standard rules"), desc: the Version's description,
      lines: [{name, val: "On" / "Off" / the chosen value, text: the one-line explanation the lobby / solo page shows, changed: differs from the Version}]}
   and shows it (the TV Menu's "Rules in play" sheet); the phone gets the same summary as a small {t:"rules"} message (only rule text, no hands or hidden
   information) and shows it from its Settings sheet. This file is the shared part: the wire format, the markup of the list and its look, so the TV and a
   phone word the rules the same way. Plain ES5 (the Fire TV WebView is old). window.PartyRules; node can require() it too (the tests do). */
(function (g) {
"use strict";

var MAX_LINES = 60;   // the longest rule list of a Party game today is 26 rows (Egyptian War)
function str(x, n) { x = x == null ? "" : String(x).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim(); return x.length > n ? x.slice(0, n - 1) + "…" : x; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

/* a summary as the page keeps it -> the small message the phones get (lines as arrays: name, value, text, changed) */
function toWire(sum) {
  if (!sum || !sum.lines) return null;
  return { t: "rules", title: str(sum.title, 120), ref: str(sum.ref, 120), desc: str(sum.desc, 900),
    l: sum.lines.slice(0, MAX_LINES).map(function (x) { return [str(x.name, 120), str(x.val, 200), str(x.text, 900), x.changed ? 1 : 0]; }) };
}
/* a received message -> a summary (anything odd is cut or left out; null when it is not a summary) */
function fromWire(m) {
  if (!m || m.t !== "rules" || !(m.l instanceof Array)) return null;
  var lines = [];
  m.l.slice(0, MAX_LINES).forEach(function (a) { if (a instanceof Array && a.length) lines.push({ name: str(a[0], 120), val: str(a[1], 200), text: str(a[2], 900), changed: !!a[3] }); });
  return { title: str(m.title, 120), ref: str(m.ref, 120), desc: str(m.desc, 900), lines: lines, rs: m.rs == null ? "" : String(m.rs) };
}
function counts(sum) { var n = 0; ((sum && sum.lines) || []).forEach(function (l) { if (l.changed) n++; }); return { changed: n, total: sum && sum.lines ? sum.lines.length : 0 }; }

function row(l, focus) {
  var off = /^(off|no)$/i.test(l.val);
  return '<li class="bg-row bg-row--static pr-row' + (l.changed ? " is-changed" : "") + '"' + (focus ? ' tabindex="0"' : "") + '>' +
    '<span class="bg-row__main"><span class="bg-row__title">' + esc(l.name) + (l.changed ? '<span class="bg-tag bg-tag--house">changed</span>' : "") + '</span>' +
    (l.text ? '<span class="bg-row__desc">' + esc(l.text) + '</span>' : "") + '</span>' +
    (l.val ? '<span class="pr-val' + (off ? " is-off" : "") + '">' + esc(l.val) + '</span>' : "") + '</li>';
}
var REST_MORE = 6;   // more unchanged rules than this are folded behind one button (a 20-rule game stays short)
/* the list: the changed rules first, then the rest (folded when there are many); opt.focus = every row can take the TV's D-pad focus (so the list scrolls) */
function html(sum, opt) {
  opt = opt || {};
  if (!sum || !sum.lines) return '<p class="pr-none" role="status">Rules not available</p><p class="pr-ver">The rules show here once the host has started the game.</p>';
  var ch = [], rest = [], ref = sum.ref || "the standard rules", out = '<div class="pr' + (opt.focus ? " pr--tv" : "") + '">';
  sum.lines.forEach(function (l) { (l.changed ? ch : rest).push(l); });
  if (sum.desc) out += '<p class="pr-ver"><b>' + esc(sum.ref || sum.title) + '.</b> ' + esc(sum.desc) + '</p>';
  if (!sum.lines.length) return out + '<p class="pr-none" role="status">This game has no rule switches: it is played with its standard rules.</p></div>';
  if (ch.length) out += '<h3 class="bg-eyebrow pr-h">' + ch.length + (ch.length === 1 ? " rule" : " rules") + ' changed from ' + esc(ref) + '</h3><ul class="bg-rows pr-list pr-changed">' + ch.map(function (l) { return row(l, opt.focus); }).join("") + '</ul>';
  else out += '<p class="pr-none" role="status">No rules changed: every rule is as in ' + esc(ref) + '.</p>';
  if (rest.length) {
    var fold = rest.length > REST_MORE;
    out += fold ? '<button type="button" class="bg-btn bg-btn--secondary pr-more" aria-expanded="false" data-n="' + rest.length + '" data-ref="' + esc(ref) + '">' + moreText(rest.length, ref, false) + '</button>'
      : '<h3 class="bg-eyebrow pr-h">As in ' + esc(ref) + '</h3>';
    out += '<ul class="bg-rows pr-list pr-rest"' + (fold ? " hidden" : "") + '>' + rest.map(function (l) { return row(l, opt.focus); }).join("") + '</ul>';
  }
  return out + '</div>';
}
function moreText(n, ref, open) { return open ? "Hide the " + n + " other rules" : "Show " + n + " more rules as in " + esc(ref); }
/* the fold button of a list drawn by html(): shows / hides the unchanged rules (the focus stays on the button) */
function wire(root) {
  Array.prototype.forEach.call((root || document).querySelectorAll(".pr-more"), function (b) {
    b.onclick = function () {
      var open = b.getAttribute("aria-expanded") !== "true", list = b.nextElementSibling;
      b.setAttribute("aria-expanded", open ? "true" : "false");
      if (list) { if (open) list.removeAttribute("hidden"); else list.setAttribute("hidden", ""); }
      b.innerHTML = moreText(+b.getAttribute("data-n"), b.getAttribute("data-ref"), open);
    };
  });
}

var CSS = ".pr{display:grid;gap:.75rem;min-width:0}" +
  ".pr--tv{padding:var(--focus-room);margin:calc(-1 * var(--focus-room))}" +
  ".pr-ver{margin:0;font:var(--fw-body) var(--fs-sm)/1.4 var(--font-ui);color:var(--text-2)}" +
  ".pr-ver b{color:var(--text-1)}" +
  ".pr-h{margin:.25rem 0 0}" +
  ".pr-list{list-style:none;margin:0;padding:0}" +
  ".pr-row{align-items:flex-start;cursor:default}" +
  ".pr-row .bg-row__title .bg-tag{margin-left:.1rem}" +
  ".pr-row .bg-row__desc{font-size:var(--fs-sm);color:var(--text-2)}" +
  ".pr-val{flex:none;max-width:45%;text-align:right;font:var(--fw-ui-strong) var(--fs-md)/1.25 var(--font-ui);color:var(--gold-100)}" +
  ".pr-val.is-off{color:var(--text-2)}" +
  ".pr-none{margin:0;padding:.75rem 1rem;border-radius:var(--r-md);background:var(--ink-2);box-shadow:var(--well-edge);font:var(--fw-ui-strong) var(--fs-sm)/1.3 var(--font-ui);color:var(--text-1)}" +
  ".pr-more{justify-self:start;text-align:left;height:auto;min-height:var(--tap)}" +
  ".pr [hidden]{display:none !important}";
try { if (g.document && g.document.head && !g.document.getElementById("pr-css")) { var st = g.document.createElement("style"); st.id = "pr-css"; st.textContent = CSS; g.document.head.appendChild(st); } } catch (e) { }

var api = { toWire: toWire, fromWire: fromWire, html: html, wire: wire, counts: counts, CSS: CSS, REST_MORE: REST_MORE };
g.PartyRules = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : this);
