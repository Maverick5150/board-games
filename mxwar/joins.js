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
  /* (2026-12-28) a level name "ends like the end of a sentence" when its last 0.25 s does both: the pitch sinks under the man's floor (above) AND the loudness
     falls off at least as much as his own sentences' ends typically do (Adam 5.1 dB, Eric 5.5 dB under the body of the take; measured from every recording).
     The pitch alone flagged 42% of Adam's names, while his own comma phrases end that low as often as his sentences (11% and 10%): the riders those names
     belong to were named half as often (Prado 159 times in twenty races, 70 with the pitch alone). The loudness is only known once a pack is decoded, which the
     television does at the moment a line is played, so the measure ships here, the same on every screen: "name:end pitch" (the pitch tells the take).
     A take measured on another index (a new recording) and a name added later by the name bank are judged by their pitch alone. */
  var FALLS_VER = "20261227190617", FALLS = {
    C: "Aaron:84|Adam:79|Adams:72|Alan:82|Alarcon:80|Albers:77|Albertyn:73|Alldredge:78|Allen:82|Alves:90|Amerine:74|Anden:88|Andrews:93|Andy:81|Ann:77|Anthony:80|Antunez:73|Armstrong:75|Ashburn:80|Assuncao:74|Astaykin:85|Augustin:81|Axthelm:72|Ayers:76|Baines:81|Banks:95|Barnes:86|Baron:75|Barr:77|Bayles:83|Behrens:77|Ben:84|Benjamin:78|Bereman:74|Bhethys:83|Biese:90|Birdwell:85|Bitterman:74|Blackburn:78|Blose:84|Boaz:80|Bond:84|Boron:79|Bragg:82|Brand:82|Brandon:80|Braun:73|Brian:82|Brodsky:100|Brothers:96|Brouillard:78|Browne:98|Browning:79|Bryan:83|Buehl:73|Burns:81|Burton:77|Butron:75|Cairoli:100|Calathes:82|Callies:81|Chamberlain:98|Champion:79|Chatfield:72|Clayton:85|Clemence:93|Coenen:90|Cohrs:77|Coleman:79|Coppins:76|Crane:77|Creed:86|Crine:74|Cros:72|Cruz:100|Cunningham:80|Dan:72|Dave:86|Day:79|Dayton:74|DeSimone:84|Dehaan:74|Dehn:73|Delnicki:85|Desalle:93|Desrosiers:88|Devane:84|Diane:94|Dickens:77|Don:74|Dougherty:91|Downs:79|Draycott:83|Eales:75|Eidenberger:99|Eigenmann:83|Eli:82|Ellens:78|Englund:76|Eubank:95|Evans:75|Felong:74|Fernandez:83|Fleming:97|Founds:87|Freeberg:73|Freiberger:90|Freistat:80|Frisz:79|Gaines:74|Garrison:82|George:92|Ginolfi:79|Gobbi:96|Goerke:80|Gragg:89|Graham:77|Gratton:92|Graves:98|Green:77|Grove:75|Groves:86|Gutierres:80|Hageman:93|Hahn:101|Hames:72|Handy:94|Harlan:95|Hartranft:85|Hartwig:92|Hastings:81|Hawkins:97|Hawthorne:94|Hayes:87|Haynes:94|Heidorn:91|Herlings:86|Higgins:85|Hines:94|Hoag:88|Hodges:89|Holland:72|Hopkins:97|Hughes:75|Humphries:76|Impens:72|Ingelbretson:81|Ivanoff:75|Izoird:80|James:84|Jaynes:86|Jenkins:81|Jennings:97|Jeremy:81|Jerles:81|John:88|Jon:81|Jones:92|Jordan:85|Jorski:88|Jurin:79|Kamm:93|Kapitan:74|Karlsen:74|Karnow:80|Karsmakers:100|Kellogg:86|Ken:78|Kilbarger:89|King:76|Kirchmeyer:74|Kirschbaum:76|Knighton:82|Krestinov:73|Kring:85|Kroll:77|Kullas:74|Kyne:82|Lagman:80|Lamborn:79|Lane:87|Lange:73|Larsen:74|Lauren:77|Lauterborn:82|Le Gad:75|Lemoine:86|Lenz:86|Lesage:79|Likens:82|Liles:80|Lind:77|Lippman:75|Loberg:75|Lopez:80|Lords:87|Lorenz:73|Lundy:85|Lymburner:97|Lyons:83|Macdonald:73|Macintyre:75|Madison:100|Mages:78|Malaval:72|Manderscheid:73|Mann:88|Marley:82|Marsalisi:90|Martens:83|Martindale:101|Martinez:90|Masciangelo:81|Matthews:98|May:80|Mayers:82|Mayes:88|McClain:76|McDonald:80|McIntyre:85|McLean:76|McMahon:93|Merriam:75|Millican:76|Mills:75|Millsaps:82|Mom:74|Monroe:88|Moranz:96|Morgan:76|Morrison:89|Mull:72|Musgrave:76|Myers:91|Narel:80|Nathan:83|Neiderhiser:95|Newcome:77|Newswanger:91|Nicholls:88|Nighman:78|Nolan:82|Nunn:84|O'Brien:73|Oiike:86|Olberding:83|Ortiz:91|Osburn:86|Oveland:80|Owen:83|Owens:75|Page:87|Parsons:75|Paturel:96|Pene:75|Pepoon:74|Perkins:87|Perron:82|Phil Lawrence:77|Pichon:89|Picone:74|Praus:76|Priehs:80|Pugmire:90|Pugrab:84|Purdon:79|Quinn:79|Raines:87|Rall:84|Ramsey:94|Regal:73|Reid:84|Reyes:79|Reynard:88|Rhoades:97|Rhodes:98|Rhyan:74|Robbins:84|Rockwell:84|Rodman:87|Rogers:86|Rolando:91|Rossi:85|Runkles:79|Runyard:73|Sanders:84|Sands:81|Sawdey:95|Sayles:79|Scevenels:89|Schellenberger:88|Schilling:88|Schlag:81|Sean:72|Sellards:90|Semmens:73|Shane:78|Shedden:84|Sheridan:75|Shive:88|Sigmund:74|Simmonds:73|Simmons:94|Simons:86|Sims:95|Sirjane:91|Slavens:90|Snorteland:73|Sorby:83|Squires:79|Steinke:76|Stephens:92|Steve:82|Stevens:92|Stiles:78|Stone:79|Story:92|Stratton:80|Summers:85|Sutton:76|Swan:78|Symons:73|Takagi:98|Tannenbaum:73|Teasdale:96|Tehel:87|Thain:73|The Beta rider:88|The GasGas rider:91|The Honda rider:95|The Husqvarna rider:94|The KTM rider:96|The Kawasaki rider:91|The Maico rider:92|The Suzuki rider:83|The Triumph rider:96|The Yamaha rider:92|Thurman:81|Tolleson:77|Tom:75|Tomfeld:83|Udall:79|Valade:93|Van der Westhuizen:93|Velky:90|Verhaeghe:74|Vilardi:86|Vohland:79|Vollenweider:83|Vonlossberg:79|Wallin:82|Walters:79|Walton:86|Warren:81|Wayne:75|Weigand:74|Wells:91|Wentland:72|Westmoreland:78|Wey:90|Wharton:76|Wiggins:73|Wilkins:86|Willbrandt:91|Wise:79|Wong:96|Woodring:78|Woskob:76|Wozney:85|Wynn:75|Years:86|Zortman:99|Zumstein:82|Östlund:83",
    A: "Andrews:92|Atkinson:87|Barnes:90|Beaton:89|Berchem:81|Boruff:89|Chapman:91|Clermont:92|Cokinos:91|Elizabeth:91|Ethan:89|Fields:89|George:87|Ginolfi:91|Groves:94|Hammond:92|Hanson:91|Hawthorne:89|Haynes:95|Hines:95|Holland:95|Holmes:93|Hopkins:88|Impens:88|James:89|Jessica:92|Jones:94|Krestinov:92|Kullas:87|Loberg:91|Luhovey:92|Merriam:90|Nancy:87|Nordstrom:91|Oehlhof:93|Olson:88|Peterson:91|Ramsey:94|Ron:95|Sorensen:95|Stephens:92|Stephenson:90|The KTM rider:95|Tichenor:88|Vohland:86|Wang:89|Washington:89|Wentland:95|Wilkins:90|Williams:85|Woods:83"
  }, FT = null;
  function fades(w, name, f0) {
    if (!FT) { FT = {}; for (var k in FALLS) { var t = FT[k] = {}; FALLS[k].split("|").forEach(function (x) { var i = x.lastIndexOf(":"); t[x.slice(0, i)] = +x.slice(i + 1); }); } }
    var v = FT[w] && FT[w][name]; return v != null && Math.abs(v - f0) < 1;
  }
  function lowEnd(w, key) {
    var BC = MX.BoothClips, D = BC && BC._D, c = D && D.idx && D.idx.clips, e = c && c[w + "|" + key];
    if (!(e && e[4] === 1 && e[6] > 0 && e[6] < FLOOR[w])) return false;
    if (e[7] == null || String(D.idx.ver) !== FALLS_VER) return true;   /* (not measured: by its pitch alone) */
    return fades(w, String(key).replace(/,$/, ""), e[6]);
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
