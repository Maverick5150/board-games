/* Sorry! in Party Mode (firestick/index.html, playSorry): what the solo page's move sheet says, for the phones and the TV.
   SorryParty.words(c, a, X)   the words of one legal move for player c: {label, desc}, as sorry/index.html moveText (label: what moves,
                               desc: where it lands, the slides it rides, who it bumps). X is the Party game's own board:
                               {pawns, allP, outcome(a), travel(c, loc, n, dir), slideTri(i), START_EXIT, nm(color), cname}
   SorryParty.order(acts, score) the order of the options: the best move (the solo page's own pick, the old scorer) first
   SorryParty.panel(X, cur)    the players beside the board: every seat with its name, colour and pawns out / Home, as the solo strip
                               (X.chip = the host's chipHTML, X.active, X.human, X.name(color)); the turn on cur
   Words and looks only: no rule, move or save changes here. */
(function (g) {
  "use strict";
  if (g.SorryParty) return;
  function sq(X, c, loc) {   // a square as player c sees it: space 1 is their start square
    if (loc.t === "start") return "Start";
    if (loc.t === "home") return "Home";
    if (loc.t === "safe") return "safety " + (loc.j + 1);
    return "space " + ((loc.i - X.START_EXIT[c] + 60) % 60 + 1);
  }
  function fromTo(X, c, a, b) { var x = sq(X, c, a), y = sq(X, c, b); return (/^space /.test(x) && /^space /.test(y)) ? x + " to " + y.slice(6) : x + " to " + y; }
  function who(X, p, c) { return p.color === c ? "Pawn " + (p.id + 1) : X.nm(p.color) + " (" + X.cname[p.color] + ") " + (p.id + 1); }
  function andList(xs) { return xs.length < 3 ? xs.join(" and ") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; }
  function landsOn(X, c, a, p) {   // where p lands, before any slide
    if (a.k === "out") return { t: "ring", i: X.START_EXIT[c] };
    if (a.k === "fwd") return X.travel(c, p.loc, a.n, 1);
    if (a.k === "back") return X.travel(c, p.loc, a.n, -1);
    if (a.k === "split") return X.travel(c, p.loc, p === a.A ? a.a : a.b, 1);
    if (a.k === "swap" || a.k === "sorry") return a.target.loc;
    return p.loc;
  }
  function slideNote(X, c, land, end, w) {
    if (!land || land.t !== "ring" || !end || end.t !== "ring" || end.i === land.i) return "";
    var sl = X.slideTri(land.i);
    return (w ? w + " lands" : "Lands") + " on " + (sl ? X.cname[sl.color] + "'s" : "a") + " slide and slides to " + sq(X, c, end) + ".";
  }
  function words(c, a, X) {
    if (a.k === "pass") return { label: "Don't swap", desc: "Every pawn stays where it is; your turn ends." };
    var L = X.outcome(a), end = function (p) { return L.get(p) || p.loc; };
    var movers = a.k === "split" ? (a.first === "B" ? [a.B, a.A] : [a.A, a.B]) : [a.p], p = movers[0], n = p.id + 1, notes = [], label = "", lead = "", e;
    if (a.k === "out") { label = "Pawn " + n + " leaves Start"; lead = "Onto your start square."; }
    else if (a.k === "fwd") { e = end(p); label = "Pawn " + n + " moves " + a.n; lead = e.t === "home" ? "Into Home." : e.t === "safe" ? (p.loc.t === "safe" ? "Up your safety zone." : "Into your safety zone.") : fromTo(X, c, p.loc, landsOn(X, c, a, p) || e) + "."; }
    else if (a.k === "back") { label = "Pawn " + n + " moves back " + a.n; lead = fromTo(X, c, p.loc, landsOn(X, c, a, p) || end(p)) + "."; }
    else if (a.k === "swap") { label = "Pawn " + n + " swaps with " + who(X, a.target, c); lead = "Trades places: to " + sq(X, c, end(p)) + "."; }
    else if (a.k === "sorry") { label = "Sorry! Bump " + who(X, a.target, c); lead = "Pawn " + n + " jumps from Start onto that square."; }
    else if (a.k === "split") {
      var x = a.first === "B" ? a.b : a.a, y = a.first === "B" ? a.a : a.b;
      label = "Pawn " + n + " moves " + x + (a.order ? " first, then " : ", ") + "Pawn " + (movers[1].id + 1) + " moves " + y;
      lead = movers.map(function (m) { return "Pawn " + (m.id + 1) + ": " + fromTo(X, c, m.loc, end(m)); }).join(" · ") + ".";
    }
    movers.forEach(function (m) { var s = slideNote(X, c, landsOn(X, c, a, m), end(m), movers.length > 1 ? "Pawn " + (m.id + 1) : ""); if (s) notes.push(s); });
    if (a.k === "swap") { var s2 = slideNote(X, c, a.p.loc, end(a.target), who(X, a.target, c)); if (s2) notes.push(s2); }
    var sent = X.allP().filter(function (q) { return q.loc.t !== "start" && end(q).t === "start"; });
    var rivals = sent.filter(function (q) { return q.color !== c; }).map(function (q) { return who(X, q, c); }), own = sent.filter(function (q) { return q.color === c; }).map(function (q) { return "pawn " + (q.id + 1); });
    if (rivals.length) notes.push((a.k === "sorry" ? "Sends " : "Bumps ") + andList(rivals) + " back to Start.");
    if (own.length) notes.push("Your " + andList(own) + (own.length > 1 ? " go" : " goes") + " back to Start too.");
    if (X.pawns[c].every(function (q) { return end(q).t === "home"; })) notes.push("That wins the game!");
    return { label: label, desc: [lead].concat(notes).join(" ") };
  }
  function ownBack(X, c, a) {   // how many of c's own pawns the move sends back to Start (a slide over them)
    if (a.k === "split" || a.k === "pass") return 0;
    var L = X.outcome(a); return X.pawns[c].filter(function (q) { return q.loc.t !== "start" && (L.get(q) || q.loc).t === "start"; }).length;
  }
  function order(acts, score, X, c) {   // indexes, the best first (the old scorer, never a move that slides over our own pawn while there is another); the rest keep their order
    var idx = acts.map(function (a, i) { return i; }), best = 0, bs = -1e9;
    if (acts.length < 2) return { idx: idx, best: -1 };
    acts.forEach(function (a, i) { var v = -1e9; try { v = score(a) - (X ? ownBack(X, c, a) * 150 : 0); } catch (e) { } if (v > bs) { bs = v; best = i; } });
    idx.splice(best, 1); idx.unshift(best);
    return { idx: idx, best: best };
  }
  function meta(ps) {   // as the solo strip: "2 out · 1 Home", "All in Start", "All four Home"
    var home = ps.filter(function (p) { return p.loc.t === "home"; }).length, out = ps.filter(function (p) { return p.loc.t === "ring" || p.loc.t === "safe"; }).length, parts = [];
    if (home === 4) return "All four Home";
    if (out) parts.push(out + " out"); if (home) parts.push(home + " Home");
    return parts.length ? parts.join(" · ") : "All in Start";
  }
  function panel(X, cur) {
    return '<ul class="bg-players">' + X.active.map(function (c) {
      return X.chip({ color: (X.col && X.col[c]) || c, name: X.name(c), meta: meta(X.pawns[c] || []), cpu: !X.human[c], turn: c === cur, cls: "srp-" + c });   // the chip wants the seat's hex (X.col)
    }).join("") + "</ul>";
  }
  g.SorryParty = { words: words, order: order, panel: panel, meta: meta };
})(window);
