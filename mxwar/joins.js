/* MOTOCROSS WAR: JOINED SENTENCES (the owner, 2026-12-26, of a rider's name glued to a phrase: "That sounds terrible"; 2026-12-28: inside a sentence the
   silence between two pieces is 0.03 to 0.09 s, no loudness jump over 2 dB, never a name that ends like the end of a sentence in the middle of one, otherwise
   another whole sentence).
   Measured on every clip of Adam and Eric (11 260, decoded): a clip carries 30-50 ms of quiet before its speech and 44-154 ms after it, so the planned gaps
   (a comma 30-70 ms, a name 80-150 ms) were heard as 141 to 219 ms of silence inside "Roczen, makes the pass." (524 joins of three races, every one of them
   over 0.09 s). The overall levels of two joined pieces already match (522 of 524 within 2 dB). One level name in five said in the middle of a sentence
   ends lower than nine in ten of the speaker's own sentence ends: it sounds like a sentence of one word.
   - fit(pl, line, D)   boothclips.js, as a line of Adam or Eric starts (its packs are decoded): every join inside a sentence (the piece before ends without
                        . ! ?) is set from where the speech really ends and begins, so the silence heard is 30 to 90 ms (after a comma 55-90, between a first
                        name and its last name 30-45, else 35-70); the quiet tail after the speech is cut 40 ms after it; a piece more than 2 dB louder or
                        softer than the one before is brought to 2 dB (a name moves, not the phrase). A sentence's end keeps its breath.
   - lineOK(role, out)  announce.js, as a recorded line is chosen: a level name ("Roczen,") in the middle of a sentence whose take ends lower than the
                        speaker's sentence ends (the index's pitch at the end of the clip: Adam under 102 Hz, Eric under 96) makes the line give way to
                        another; at last a whole sentence is said.
   - stats()            what was done (for the tests). Plain ES5; nothing here runs per frame: a clip is measured once, when its line first starts. */
(function (g) {
  "use strict";
  var MX = g.MXWar = g.MXWar || {};
  var FLOOR = { C: 102, A: 96 };   /* Hz: 9 in 10 of the speaker's sentences (". ") end higher (measured on the index: Adam 2573, Eric 1883 of them) */
  var SIL = { comma: [55, 90], pair: [30, 45], word: [35, 70] };   /* ms of silence heard (the owner: 30 to 90 inside a sentence) */
  var KEEP = 0.04;   /* s of the quiet tail kept after the speech (the end of its last sound; the player fades the last 12 ms) */
  var STEP = 2;      /* dB */
  var memo = {}, memoN = 0, st = { lines: 0, joins: 0, moved: 0, gain: 0, low: 0 };
  function hsh(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function W(w) { return w === "b" || w === "A" ? "A" : w === "a" || w === "C" ? "C" : null; }
  /* where the speech of a clip begins and ends, and how loud it is (10 ms frames; speech = within 30 dB of its loudest frame and above -55 dBFS) */
  function measure(it, D) {
    var key = it.key + "|" + (it.take | 0); if (memo[key]) return memo[key];
    var o = null;
    if (typeof J._edges === "function") { try { o = J._edges(it.key, it.take | 0); } catch (e) { o = null; } }   /* (the tests: the measure made offline of the same clips) */
    if (!o) {
      var p = D && D.packs && D.packs[it.piece || it.pack]; if (!p || p.state !== "ready" || !p.pcm || !(p.rate > 0)) return null;
      var rate = p.rate, pcm = p.pcm, s0 = Math.round(it.off / 1000 * rate) + (p.shift | 0), n = Math.round(it.dur * rate), hop = Math.round(rate * 0.01), nf = Math.floor(n / hop);
      if (nf < 10) return null;
      var db = [], top = -200, i, j, a = -1, z = -1, pw = 0, pn = 0;
      for (i = 0; i < nf; i++) { var s = 0, b = s0 + i * hop; for (j = 0; j < hop; j++) { var q = b + j, v = q >= 0 && q < pcm.length ? pcm[q] / 32768 : 0; s += v * v; } var d = 10 * Math.log(s / hop + 1e-12) / Math.LN10; db.push(d); if (d > top) top = d; }
      var lo = Math.max(top - 30, -55);
      for (i = 0; i < nf; i++) if (db[i] > lo) { if (a < 0) a = i; z = i; pw += Math.pow(10, db[i] / 10); pn++; }
      if (a < 0) return null;
      o = { lead: a * 10, trail: (nf - 1 - z) * 10 + Math.max(0, Math.round((n - nf * hop) / rate * 1000)), body: 10 * Math.log(pw / pn) / Math.LN10 };
    }
    if (memoN > 3000) { memo = {}; memoN = 0; } memoN++;
    return (memo[key] = o);
  }
  function fit(pl, line, D) {
    var w = W(line && line.who); if (!w || !pl || !pl.items || pl.items.length < 2) return false;
    var it = pl.items, shift = 0, any = false, i, say = line.unitsSay && line.unitsSay.length === it.length ? line.unitsSay : null;
    st.lines++;
    for (i = 1; i < it.length; i++) {
      var A = it[i - 1], B = it[i]; B.at += shift;
      if ((A.pr || 1) !== 1 || (B.pr || 1) !== 1) continue;
      var raw = String(A.unit), u = raw.replace(/\u2060/g, ""), last = u.slice(-1), sw = say ? String(say[i - 1]).replace(/\u2060/g, "").replace(/\s+$/, "") : "";
      if (/[.!?]/.test(last) || /[.!?]$/.test(sw)) continue;   /* a sentence ends there: its breath stays ("Clason." is said with the take of "Clason," where only that one is recorded) */
      var ma = measure(A, D), mb = measure(B, D); if (!ma || !mb) continue;
      st.joins++;
      var r = /\u2060$/.test(raw) ? SIL.pair : last === "," ? SIL.comma : SIL.word, tgt = r[0] + (hsh(u + "|" + B.unit + "|" + i) % 1000) / 1000 * (r[1] - r[0]);
      var end = A.at + A.dur - ma.trail / 1000;   /* where the speech of the piece before ends */
      if (ma.trail / 1000 > KEEP) A.dur = Math.max(0.05, A.dur - (ma.trail / 1000 - KEEP));
      var want = Math.max(A.at + 0.05, end + tgt / 1000 - mb.lead / 1000), dd = want - B.at;
      if (Math.abs(dd) > 0.002) { B.at = want; shift += dd; st.moved++; any = true; }
      var la = ma.body + (A.gain || 0), lb = mb.body + (B.gain || 0), df = lb - la;
      if (Math.abs(df) > STEP) {
        var fix = (Math.abs(df) - STEP) * (df > 0 ? 1 : -1); fix = Math.max(-4, Math.min(4, fix));
        if (A.kind === 1 && B.kind !== 1) A.gain = (A.gain || 0) + fix; else B.gain = (B.gain || 0) - fix;   /* (the name moves to the phrase; else the next piece to the one before) */
        st.gain++; any = true;
      }
    }
    var e = it[it.length - 1]; pl.total = Math.max(0.05, e.at + e.dur);
    return any;
  }
  /* a level name that ends like the end of a sentence, said in the middle of one */
  function lowEnd(w, key) {
    var BC = MX.BoothClips, D = BC && BC._D, c = D && D.idx && D.idx.clips, e = c && c[w + "|" + key];
    return !!(e && e[4] === 1 && e[6] > 0 && e[6] < FLOOR[w]);
  }
  function lineOK(role, out) {
    var w = W(role), us = out && out.units; if (!w || !us || us.length < 2) return true;
    for (var i = 0; i < us.length - 1; i++) {
      var x = us[i]; if (!x || !x.nm) continue;
      var cap = String(x.c || ""), key = String(x.key || x.c || "").replace(/\u2060/g, "");
      if (!/,$/.test(key) || /[.!?]$/.test(cap)) continue;   /* (the level take, "Roczen," however the caption writes it; a closing or a shouted name ends its sentence) */
      if (lowEnd(w, key)) { st.low++; return false; }
    }
    return true;
  }
  var J = MX.Joins = { fit: fit, lineOK: lineOK, lowEnd: lowEnd, stats: function () { return { lines: st.lines, joins: st.joins, moved: st.moved, gain: st.gain, low: st.low }; }, _measure: measure, _edges: null };
})(typeof window !== "undefined" ? window : this);
