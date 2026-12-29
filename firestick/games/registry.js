/* Party Mode game plugins: the registry (firestick/games/README.md is the guide).
   One line per plugin game. index.html (the TV host) and play.html (the phones) both load this file; a plugin's own files load only when
   its game is picked (TV) or its room is joined (phone). The seven built-in Party games (Trouble, Sorry!, Monopoly, 500 Rummy, Risk, Uno,
   Scattergories) live in index.html / play.html and are not listed here.
   A line: {id, title, n:"2-6" (the badge), min, max, meta (the tile's one-liner), files:{tv:[...], phone:[...]} (paths from firestick/,
   loaded in order: the game's own engine first, then games/<id>.js or games/<id>-phone.js), and optional: colors (seat keys in seat
   order, default the 10 Party colours), palette ({key:["#hex","Name",luxeSeat]} for seats beyond the 10), thumb (tile art), felt (the
   phone's felt table background instead of the scene), pickColors (phones pick a colour in the lobby, 4 classic colours only)}. */
(function (g) {
  "use strict";
  var LIST = [
    {id:"snakes", title:"Snakes and Ladders", n:"2-6", min:2, max:6, meta:"Climb and slide", thumb:"../ui/art/thumb-snakes.jpg", colors:["red","blue","green","yellow","purple","teal"],
     files:{tv:["../snakes/boards.js","../snakes/engine.js","../snakes/brain.js","../snakes/board.js","../ui/picker.js","../ui/lit.js","../snakes/photo.js","games/snakes.js"], phone:["../ui/lit.js","../snakes/photo.js","games/snakes-phone.js"]}},
    {id:"candy", title:"Candy Land", n:"2-4", min:2, max:4, meta:"Draw a colour, hop the road", thumb:"../ui/art/thumb-candy.jpg", colors:["red","blue","green","yellow"], pickColors:true,
     files:{tv:["../candy/engine.js","../candy/brain.js","../candy/board.js","../ui/picker.js","../candy/photo.js","games/candy.js"], phone:["../candy/board.js","../candy/photo.js","games/candy-phone.js"]}},
    {id:"war", title:"War", n:"2-16", min:2, max:16, meta:"Flip, tie, declare war", thumb:"../ui/art/thumb-war.jpg", felt:true,
     colors:["red","blue","green","yellow","orange","purple","teal","pink","black","brown","lime","sky","magenta","cream","mint","coral"],
     palette:{lime:["#b6e04e","Lime",3], sky:["#7cc8ff","Sky",2], magenta:["#ea6fe0","Magenta",8], cream:["#eadcb4","Cream",4], mint:["#86ecc4","Mint",6], coral:["#ff8f80","Coral",1]},   /* war/index.html's seats 11-16 */
     files:{tv:["../war/engine.js","../war/brain.js","../war/cards.js","games/war.js"], phone:["../war/cards.js","games/war-phone.js"]}},
    {id:"egyptian", title:"Egyptian War", n:"2-8", min:2, max:8, meta:"Slap the pile", thumb:"../ui/art/thumb-egyptian.jpg", felt:true, colors:["red","blue","green","yellow","orange","purple","teal","pink"], files:{tv:["../egyptian/engine.js","../egyptian/brain.js","../egyptian/cards.js","games/egyptian.js"], phone:["../egyptian/cards.js","games/egyptian-phone.js"]}},
    {id:"connect4", title:"Connect 4", n:"2", min:2, max:2, meta:"Four in a row", thumb:"../ui/art/thumb-connect4.jpg", colors:["red","yellow"], files:{tv:["../connect4/engine.js","../connect4/brain.js","../connect4/music.js","../connect4/photo.js","games/connect4.js"], phone:["../connect4/photo.js","games/connect4-phone.js"]}},
    {id:"mancala", title:"Mancala", n:"2", min:2, max:2, meta:"Sow, capture, go again", colors:["blue","yellow"], thumb:"../ui/art/thumb-mancala.jpg", files:{tv:["../mancala/engine.js","../mancala/brain.js","../mancala/music.js","../mancala/photo.js","games/mancala.js"], phone:["../mancala/photo.js","games/mancala-phone.js"]}},
    {id:"crazy8s", title:"Crazy 8s", n:"2-8", min:2, max:8, meta:"Match it, or play an 8", thumb:"../ui/art/thumb-crazy8s.jpg", felt:true, colors:["red","blue","green","yellow","orange","purple","teal","pink"], files:{tv:["../crazy8s/engine.js","../crazy8s/brain.js","../crazy8s/cards.js","../crazy8s/music.js","games/crazy8s.js"], phone:["../crazy8s/cards.js","games/crazy8s-phone.js"]}},
    {id:"checkers", title:"Checkers", n:"2", min:2, max:2, meta:"Jump, crown, win", thumb:"../ui/art/thumb-checkers.jpg", colors:["blue","orange"], files:{tv:["../checkers/engine.js","../checkers/brain.js","games/checkers.js"], phone:["games/checkers-phone.js"]}},
    {id:"yahtzee", title:"Yahtzee", n:"1-8", min:1, max:8, meta:"Roll, hold, score", thumb:"../ui/art/thumb-yahtzee.jpg", colors:["blue","orange","pink","yellow","purple","brown","green","red"], files:{tv:["../yahtzee/engine.js","../yahtzee/brain.js","../yahtzee/photo.js","games/yahtzee.js"], phone:["../yahtzee/photo.js","games/yahtzee-phone.js"]}},
    {id:"golf", title:"Golf", n:"2-8", min:2, max:8, meta:"Swap low, pair up", thumb:"../ui/art/thumb-golf.jpg", felt:true, colors:["red","blue","green","yellow","orange","purple","teal","pink"], files:{tv:["../crazy8s/cards.js","../golf/cards.js","../golf/engine.js","../golf/brain.js","../golf/music.js","games/golf.js"], phone:["../crazy8s/cards.js","../golf/cards.js","games/golf-phone.js"]}},
    {id:"battleship", title:"Battleship", n:"2", min:2, max:2, meta:"Hide, aim, sink", colors:["yellow","purple"], thumb:"../ui/art/thumb-battleship.jpg", files:{tv:["../battleship/engine.js","../battleship/brain.js","../battleship/music.js","../battleship/photo.js","games/battleship.js"], phone:["../battleship/engine.js","../battleship/photo.js","games/battleship-phone.js"]}},
    {id:"trash", title:"Trash", n:"2-6", min:2, max:6, meta:"Fill your row first", thumb:"../ui/art/thumb-trash.jpg", felt:true, colors:["red","blue","green","yellow","orange","purple"], files:{tv:["../crazy8s/cards.js","../golf/cards.js","../trash/engine.js","../trash/brain.js","../trash/music.js","games/trash.js"], phone:["../crazy8s/cards.js","../golf/cards.js","games/trash-phone.js"]}},
    {id:"guesswho", title:"Guess Who", n:"2", min:2, max:2, meta:"Ask, flip, guess", colors:["teal","orange"], thumb:"../ui/art/thumb-guesswho.jpg", files:{tv:["../guesswho/engine.js","../guesswho/brain.js","../guesswho/faces.js","../guesswho/music.js","../guesswho/photo.js","games/guesswho.js"], phone:["../guesswho/engine.js","../guesswho/faces.js","../guesswho/photo.js","games/guesswho-phone.js"]}},
    {id:"bingo", title:"Bingo", n:"2-8", min:2, max:8, meta:"Daub, shout, win", thumb:"../ui/art/thumb-bingo.jpg", colors:["red","blue","green","yellow","orange","purple","teal","pink"], files:{tv:["../bingo/engine.js","../bingo/brain.js","../bingo/parts.js","../bingo/photo.js","games/bingo.js"], phone:["../bingo/engine.js","../bingo/parts.js","../bingo/photo.js","games/bingo-phone.js"]}},
    {id:"mxwar", title:"Motocross War", n:"1-16", min:1, max:16, meta:"A real season, race by race, Adam and Eric on the call", thumb:"../ui/art/thumb-mxwar.jpg",
     colors:["red","blue","green","yellow","orange","purple","teal","pink","black","brown","lime","sky","magenta","cream","mint","coral"],
     palette:{lime:["#b6e04e","Lime",3], sky:["#7cc8ff","Sky",2], magenta:["#ea6fe0","Magenta",8], cream:["#eadcb4","Cream",4], mint:["#86ecc4","Mint",6], coral:["#ff8f80","Coral",1]},   /* seats 11-16 as War */
     files:{tv:["../mxwar/data/index.js","../mxwar/data/bnmap.js","../mxwar/class.js","../mxwar/race.js","../mxwar/time.js","../mxwar/round.js","../mxwar/season.js","../mxwar/journal.js","../mxwar/show.js","../mxwar/show-talk.js","../mxwar/photos.js","../mxwar/show-pics.js","../mxwar/show-ui.js","../mxwar/memory.js","../mxwar/data/history.js","../mxwar/gatehold.js","../mxwar/truth.js","../mxwar/words.js","../mxwar/booth-memory.js","../mxwar/words-41.js","../mxwar/words-class.js","../mxwar/words-9.js","../mxwar/announce-lines.js","../mxwar/saynames.js","../mxwar/namebank.js","../mxwar/intensity-data.js","../mxwar/intensity.js","../mxwar/announce.js","../mxwar/brain.js","../mxwar/art.js","../mxwar/track.js","../mxwar/course.js","../mxwar/layouts.js","../mxwar/onerace.js","../mxwar/trackpick.js","../mxwar/data/tracks.js","../mxwar/data/real.js","../mxwar/data/ground.js","../mxwar/data/culture-places.js","../mxwar/data/riderlore.js","../mxwar/site.js","../mxwar/causes.js","../ui/voice.js","../mxwar/booth.js","../mxwar/boothclips.js","../ui/picker.js",/* [bcast] the broadcast's sound and the music director: the TV plays the music, the phones load none of it */"../mxwar/mxsound.js","../mxwar/mxmusic.js",/* [/bcast] */"games/mxwar-remote.js","games/mxwar.js"], phone:["../mxwar/art.js","../mxwar/saynames.js","../mxwar/sayclose.js","../mxwar/namebank.js","games/mxwar-remote.js","games/mxwar-phone.js"]}}   /* the race view: the 3D race (mxwar/race3d.js, imported by games/mxwar.js; course.js, layouts.js and data/tracks.js are the classic scripts it rides on) over track.js (the race clock and the 2D fallback); the announcers (announce*.js, ui/voice.js, booth.js) speak on the TV only: the phones never load them (ui/voice.css comes with voice.js) */
  ];
  /* mxbeat: the beat model (mxwar/beat.js, MXWar.Beat) loads right after the time model it rides (a line of its own: the files line above is shared by several sprints) */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/time.js"); if (j >= 0 && t.indexOf("../mxwar/beat.js") < 0) t.splice(j + 1, 0, "../mxwar/beat.js"); if (/every lap a War flip/.test(LIST[i].meta || "")) LIST[i].meta = "A real season, race by race, Adam and Eric on the call"; } })();
  /* fix49 (briefs 108 A, 109): qualifying (mxwar/quali.js) and the fantasy top five (mxwar/fantasy.js) load right after the season they belong to (a line of its own, as above); the phones load neither: the TV sends them the lists */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/season.js"); if (j >= 0 && t.indexOf("../mxwar/quali.js") < 0) t.splice(j + 1, 0, "../mxwar/quali.js", "../mxwar/fantasy.js"); } })();
  /* fix61 (brief 121): what the announcers know about the real tracks (mxwar/places.js) loads before them; the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/announce-lines.js"); if (j >= 0 && t.indexOf("../mxwar/places.js") < 0) t.splice(j, 0, "../mxwar/places.js"); } })();
  /* number 39: racecraft and the form of the day (mxwar/racecraft.js), as above; the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/season.js"); if (j >= 0 && t.indexOf("../mxwar/racecraft.js") < 0) t.splice(j + 1, 0, "../mxwar/racecraft.js"); } })();
  /* both classes every race day: mxwar/raceday.js (MXWar.Day) loads right after the season */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/season.js"); if (j >= 0 && t.indexOf("../mxwar/raceday.js") < 0) t.splice(j + 1, 0, "../mxwar/raceday.js"); } })();
  /* number 19: the riders' style traits (mxwar/styles.js) load before racecraft.js, as above */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/racecraft.js"); if (j >= 0 && t.indexOf("../mxwar/styles.js") < 0) t.splice(j, 0, "../mxwar/styles.js"); } })();
  /* number 19: the rider card (mxwar/rcard.js; the phones load it and the traits too, for the card they open from a name) */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/styles.js"); if (j >= 0 && t.indexOf("../mxwar/rcard.js") < 0) t.splice(j + 1, 0, "../mxwar/rcard.js"); var q = LIST[i].files.phone, k = q.indexOf("games/mxwar-phone.js"); if (k >= 0 && q.indexOf("../mxwar/rcard.js") < 0) q.splice(k, 0, "../mxwar/styles.js", "../mxwar/rcard.js"); } })();
  /* brief 95 B: the rivalries (mxwar/rivals.js), as above */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/season.js"); if (j >= 0 && t.indexOf("../mxwar/rivals.js") < 0) t.splice(j + 1, 0, "../mxwar/rivals.js"); } })();
  /* number 15: the rider interviews (mxwar/words-15.js, interviews.js, interview-ui.js; the phones never load them), as above */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/season.js"); if (j >= 0 && t.indexOf("../mxwar/interviews.js") < 0) t.splice(j + 1, 0, "../mxwar/words-15.js", "../mxwar/voices28.js", "../mxwar/interviews.js", "../mxwar/lips.js", "../mxwar/interview-ui.js"); } })();
  /* every round's own track photograph (mxwar/trackshot.js: the chooser's sharp pictures the TV draws for itself and keeps), right after trackpick.js; the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/trackpick.js"); if (j >= 0 && t.indexOf("../mxwar/trackshot.js") < 0) t.splice(j + 1, 0, "../mxwar/trackshot.js"); } })();
  /* the programme's look (mxwar/show-look.js: one family of TV graphics for the shows and the interviews), right after show-ui.js */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/show-ui.js"); if (j >= 0 && t.indexOf("../mxwar/show-look.js") < 0) t.splice(j + 1, 0, "../mxwar/show-look.js"); } })();
  /* N4: the clock of men who are not racing (mxwar/fightclock.js): FIGHT in the timing, after time.js; the phones never load it (the TV prints the words) */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/time.js"); if (j >= 0 && t.indexOf("../mxwar/fightclock.js") < 0) t.splice(j + 1, 0, "../mxwar/fightclock.js"); } })();
  /* number 11: a fight after the flag (mxwar/fights.js, the words in words-11.js) */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/rivals.js"); if (j >= 0 && t.indexOf("../mxwar/fights.js") < 0) t.splice(j + 1, 0, "../mxwar/fights.js", "../mxwar/words-11.js"); } })();
  /* 2026-12-27: what a fall costs the men behind it (mxwar/pileup.js, the model), after rivals.js; the phones never load it (a phone that draws the race for the TV loads the TV's list) */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/rivals.js"); if (j >= 0 && t.indexOf("../mxwar/pileup.js") < 0) t.splice(j + 1, 0, "../mxwar/pileup.js"); } })();
  /* number 10: rough stuff and the officials (mxwar/rough.js), after rivals.js; the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/rivals.js"); if (j >= 0 && t.indexOf("../mxwar/rough.js") < 0) t.splice(j + 1, 0, "../mxwar/rough.js", "../mxwar/rough-ui.js"); var a = t.indexOf("../mxwar/announce.js"); if (a >= 0 && t.indexOf("../mxwar/words-10.js") < 0) t.splice(a, 0, "../mxwar/words-10.js"); } })();
  /* number 9 in Party too: injuries (mxwar/injury.js), after rough-ui.js as on the solo page; only a season made from now on carries the mark (G.o.injuries), a saved one rides as before; the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/rough-ui.js"); if (t.indexOf("../mxwar/injury.js") < 0) t.splice(j >= 0 ? j + 1 : t.length, 0, "../mxwar/injury.js"); } })();
  /* the long pre-game and post-game of a round (mxwar/race-show.js), right after the talk of the shows (show-talk.js); the phones never load it */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/show-talk.js"); if (j >= 0 && t.indexOf("../mxwar/race-show.js") < 0) t.splice(j + 1, 0, "../mxwar/race-show.js"); } })();
(function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/race-show.js"); if (j >= 0 && t.indexOf("../mxwar/show-formats.js") < 0) t.splice(j + 1, 0, "../mxwar/show-formats.js"); } })();
  /* Adam and Eric together (mxwar/exchanges-28.js the texts, mxwar/exchanges.js the player, mxwar/callflow.js the flow of the call, mxwar/joins.js the joins inside a sentence): after the recorded booth's player, as on the solo page */
  (function () { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === "mxwar") { var t = LIST[i].files.tv, j = t.indexOf("../mxwar/boothclips.js"); if (j >= 0 && t.indexOf("../mxwar/exchanges.js") < 0) t.splice(j + 1, 0, "../mxwar/exchanges-28.js", "../mxwar/exchanges.js", "../mxwar/callflow.js", "../mxwar/joins.js"); } })();
  var tvDefs = {}, phoneDefs = {}, loaded = {}, loading = {};
  function get(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  function loadOne(src) {
    if (loaded[src]) return Promise.resolve();
    if (loading[src]) return loading[src];
    loading[src] = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.async = false;
      s.onload = function () { loaded[src] = true; delete loading[src]; res(); };
      s.onerror = function () { delete loading[src]; rej(new Error("could not load " + src)); };
      (document.head || document.documentElement).appendChild(s);
    });
    return loading[src];
  }
  g.PartyGames = {
    list: function () { return LIST.slice(); },
    get: get,
    has: function (id) { return !!get(id); },
    /* add a line at run time (a test, or a game page that wants to try its plugin before it is listed); a known id is replaced */
    add: function (e) { if (!e || !e.id) return; for (var i = 0; i < LIST.length; i++) if (LIST[i].id === e.id) { LIST[i] = e; return; } LIST.push(e); },
    /* the plugin files call these */
    define: function (id, def) { tvDefs[id] = def; },
    definePhone: function (id, def) { phoneDefs[id] = def; },
    tv: function (id) { return tvDefs[id] || null; },
    phone: function (id) { return phoneDefs[id] || null; },
    /* side "tv" | "phone": loads that side's files in order (each file once), resolves with the side's definition (phone: may be null =
       the phone uses the generic option buttons) */
    load: function (id, side) {
      var e = get(id); if (!e) return Promise.reject(new Error("unknown Party game " + id));
      var have = side === "phone" ? phoneDefs[id] : tvDefs[id];
      var files = (e.files && e.files[side]) || [];
      if (have && files.every(function (f) { return loaded[f]; })) return Promise.resolve(have);
      if (have && !files.length) return Promise.resolve(have);
      return files.reduce(function (p, f) { return p.then(function () { return loadOne(f); }); }, Promise.resolve()).then(function () {
        var d = side === "phone" ? phoneDefs[id] : tvDefs[id];
        if (side === "tv" && !d) throw new Error(id + ": games/" + id + ".js did not call PartyGames.define");
        return d || null;
      });
    },
    /* a plugin's seat colours added to a page's colour tables (never replaces a colour the page has) */
    palette: function (id, COL, NAME, SEATNO) {
      var e = get(id), p = e && e.palette; if (!p) return;
      Object.keys(p).forEach(function (k) { var v = p[k]; if (COL && !COL[k]) COL[k] = v[0]; if (NAME && !NAME[k]) NAME[k] = v[1]; if (SEATNO && !SEATNO[k]) SEATNO[k] = v[2] || 1; });
    }
  };
})(window);
