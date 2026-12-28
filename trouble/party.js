/* Trouble in Party Mode (firestick/index.html loads this file; the solo page does not).
   The phones get the words of the solo move sheet (trouble/index.html moveText): what each move does, the best move first and
   marked; the TV shows the players beside the board, as the solo strip (name, colour, pegs out / in the finish, whose turn).
   Plain ES5, no state of its own: the host hands in what it knows (X).

   TroubleParty.words(c, mv, X)          {label, desc} for one move (X.occupantAt(c, to), X.nm(color))
   TroubleParty.options(c, moves, best, X)  the phone's buttons: [{id (the move's index), label, desc, best, color}], the best first
   TroubleParty.meta(pegs)               as the solo strip: "2 pegs out", "1/4 in finish", "All at home", "All four in finish"
   TroubleParty.panel(X, cur)            the players beside the board (X.chip = the host's chipHTML, X.active, X.human, X.name, X.pegs) */
(function (g) {
  "use strict";
  function words(c, mv, X) {
    var n = mv.peg + 1, bump = null, d = mv.to - mv.from;
    if (mv.to <= 27) { var occ = X.occupantAt(c, mv.to); if (occ && occ.color !== c) bump = occ.color; }
    var label = mv.from === null ? "Peg " + n + " out of home" : (mv.to >= 28 && mv.from < 28) ? "Peg " + n + " into the finish" : mv.from >= 28 ? "Peg " + n + " moves up the finish" : "Peg " + n + " moves " + d;
    var desc = bump ? "Lands on " + X.nm(bump) + " and sends it home." : mv.from === null ? "A 6 brings a new peg onto your start space." : mv.to >= 28 ? "Safe in your finish lane for good." : "Moves " + d + (d === 1 ? " space" : " spaces") + " along the track.";
    return { label: label, desc: desc };
  }
  function options(c, moves, best, X) {
    var idx = moves.map(function (m, i) { return i; }), b = moves.length > 1 ? moves.indexOf(best) : -1;
    if (b > 0) { idx.splice(b, 1); idx.unshift(b); }
    return idx.map(function (i) {
      var w; try { w = words(c, moves[i], X); } catch (e) { w = { label: "Peg " + (moves[i].peg + 1), desc: "" }; }
      return { id: String(i), label: w.label, desc: w.desc, best: i === b, color: c };
    });
  }
  function meta(p) {
    p = p || [];
    var fin = p.filter(function (d) { return d !== null && d >= 28; }).length, out = p.filter(function (d) { return d !== null && d < 28; }).length;
    if (fin === 4) return "All four in finish";
    if (fin) return fin + "/4 in finish" + (out ? " · " + out + " out" : "");
    if (out) return out + (out === 1 ? " peg out" : " pegs out");
    return "All at home";
  }
  function panel(X, cur) {
    return '<ul class="bg-players">' + X.active.map(function (c) {
      return X.chip({ color: (X.col && X.col[c]) || c, name: X.name(c), meta: meta(X.pegs[c]), cpu: !X.human[c], turn: c === cur, cls: "trp-" + c });   // the chip wants the seat's hex (X.col)
    }).join("") + "</ul>";
  }
  g.TroubleParty = { words: words, options: options, meta: meta, panel: panel };
})(window);
