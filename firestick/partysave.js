/* Party Mode: save a game in progress on the TV and continue it later (brief 63; the CEO: "Anything done on the solo should be done in party mode").
   ONE small helper for the TV host (firestick/index.html). Plain ES5 (the old Fire TV WebView), no DOM, no network: it only reads and writes this TV's localStorage.
   Solo pages keep their own saves under other keys (bg_auto_<game>, bg_save_<game>); this file never reads or writes those, and Party never reads theirs.

   WHAT IS KEPT. One slot per game id, key "bg_psave_<id>", one JSON text:
     { v:1, game, ts (when), ms (play time so far), gv (the game's own save format), title, vname (the Version), prog ("turn 14"),
       seats:[{c: colour key, name, human: a phone's person (they may be away now) | false: a computer}],   in the game's own seat order
       cfg: the lobby settings the game started with (the host's cfgSnap object), speed, skill,
       snap: whatever the game's snapshot() gave (plain data) }
   It is rewritten after the moves (coalesced: at most one write every ~1.5 s, and at once when the page is hidden or the player asks "Save and quit").
   A write that fails (storage full, blocked, too big) never throws and never stops the game: put() answers {ok:false, why}, saver().fails counts them. The host says
   so on the TV only when the player asked for the save.
   A finished game clears its slot (the host calls del). Nothing here ever deletes a slot of another game.

   A GAME'S TWO JOBS. snapshot() -> plain data (or null when there is nothing to keep right now); restore(snap) -> the game's state again. The built-in games (Risk, 500 Rummy, Monopoly, Trouble, Sorry!)
   have their adapters in this file (adapters.<id>: pack, check, unpack, progress) so they can be tested without a page; a plugin game opts in with
   H.saveable({snapshot, restore}) (firestick/games/README.md). A snapshot that fails the checks is refused with a plain message and removed: a corrupted, old-format
   or wrong-game save never throws and never reaches the game. */
(function(g){
"use strict";
var KEY="bg_psave_", V=1, MAXCHARS=900000, lastWhy="";

/* ---------------- storage ---------------- */
function store(){ try{ return g.localStorage||null; }catch(e){ return null; } }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function put(game,env){
  var s=store(); if(!s){ lastWhy="blocked"; return {ok:false,why:"blocked"}; }
  var txt;
  try{ var o={}; for(var k in env) o[k]=env[k]; o.v=V; o.game=game; if(typeof o.ts!=="number") o.ts=Date.now(); txt=JSON.stringify(o); }catch(e){ lastWhy="bad"; return {ok:false,why:"bad"}; }
  if(txt.length>MAXCHARS){ lastWhy="size"; return {ok:false,why:"size",bytes:txt.length}; }
  try{ s.setItem(KEY+game,txt); }catch(e){ lastWhy="quota"; return {ok:false,why:"quota",bytes:txt.length}; }
  idbPut(game,txt); lastWhy=""; return {ok:true,bytes:txt.length};
}
function del(game){ var s=store(); if(!s) return; try{ s.removeItem(KEY+game); }catch(e){} idbPut(game,null); }
/* a second copy in IndexedDB: a page that is ended hard (the system closing the app) loses the last localStorage writes that were not on disk yet (found by ending the page at six moments of a
   Motocross War evening); a finished IndexedDB write survives. rescue(game, cb) at the start: a newer copy there is put back into localStorage, cb(true). */
function idb(fn){ try{ var q=g.indexedDB.open("bg_psave",1); q.onupgradeneeded=function(){ try{ q.result.createObjectStore("s"); }catch(e){} }; q.onsuccess=function(){ try{ fn(q.result); }catch(e){ try{ q.result.close(); }catch(e2){} } }; q.onerror=function(){}; }catch(e){} }
function idbPut(game,txt){ idb(function(db){ var tx=db.transaction("s","readwrite"); if(txt==null) tx.objectStore("s").delete(game); else tx.objectStore("s").put(txt,game); tx.oncomplete=tx.onerror=tx.onabort=function(){ try{ db.close(); }catch(e){} }; }); }
function rescue(game,cb){
  var done=false; function fin(v){ if(done) return; done=true; try{ cb&&cb(v); }catch(e){} }
  idb(function(db){ var r=db.transaction("s").objectStore("s").get(game); r.onsuccess=function(){ try{ db.close(); }catch(e){}
    var txt=r.result, s=store(); if(!txt||!s) return fin(false);
    try{ var o=JSON.parse(txt), c=s.getItem(KEY+game), oc=c?JSON.parse(c):null; if(o&&typeof o.ts==="number"&&(!oc||!(oc.ts>=o.ts))){ s.setItem(KEY+game,txt); return fin(true); } }catch(e){}
    fin(false); }; r.onerror=function(){ fin(false); }; });
  setTimeout(function(){ fin(false); },3000);
}
/* the checks every save passes before anyone reads it (not the game's own: see adapters.<id>.check) */
function shape(game,o){
  if(!o||typeof o!=="object"||Array.isArray(o)) return "bad";
  if(o.v!==V) return "old";
  if(o.game!==game) return "other";
  if(typeof o.ts!=="number"||!isFinite(o.ts)) return "bad";
  if(!Array.isArray(o.seats)||o.seats.length<1||o.seats.length>16) return "bad";   // brief 79: War seats up to 16 players (it was 12: a 13 to 16 player save would have been deleted as damaged)
  for(var i=0;i<o.seats.length;i++){ var s=o.seats[i]; if(!s||typeof s.c!=="string"||typeof s.name!=="string"||typeof s.human!=="boolean") return "bad"; }
  if(!o.snap||typeof o.snap!=="object") return "bad";
  return "";
}
var WHY={bad:"The saved game is damaged, so it was cleared.",old:"The saved game is from an older version, so it was cleared.",other:"The saved game belongs to another game, so it was cleared.",
  game:"The saved game could not be used (it does not fit this version of the game), so it was cleared.",none:"",blocked:"This TV does not let the page keep saved games."};
/* read a slot: {ok:true, env} or {ok:false, why, msg}. A slot that is damaged / old / for another game / refused by the game's own check is REMOVED (so it is never offered again) and says why in plain words */
function get(game){
  var s=store(); if(!s) return {ok:false,why:"blocked",msg:WHY.blocked};
  var txt=null; try{ txt=s.getItem(KEY+game); }catch(e){ return {ok:false,why:"blocked",msg:WHY.blocked}; }
  if(txt==null||txt==="") return {ok:false,why:"none",msg:""};
  var o=null; try{ o=JSON.parse(txt); }catch(e){ o=null; }
  var why=shape(game,o);
  if(!why){ var ad=adapters[game]; if(ad){ var r=""; try{ if(o.gv!==ad.gv) r="old"; else r=ad.check(o.snap,o)?"game":""; }catch(e){ r="game"; } if(r) why=r; } }
  if(why){ del(game); return {ok:false,why:why,msg:WHY[why]||WHY.bad}; }
  return {ok:true,env:o};
}
/* a light look for the picker (no game check, no removal): {ts, env} or null */
function peek(game){
  var s=store(); if(!s) return null; var txt=null; try{ txt=s.getItem(KEY+game); }catch(e){ return null; }
  if(!txt) return null; var o=null; try{ o=JSON.parse(txt); }catch(e){ return null; }
  return shape(game,o)?null:o;
}
function has(game){ return !!peek(game); }

/* ---------------- plain words ---------------- */
function ago(ts,now){
  var m=Math.floor(Math.max(0,(now==null?Date.now():now)-ts)/60000);
  if(m<1) return "just now";
  if(m<60) return m+" min ago";
  var h=Math.floor(m/60); if(h<24) return h+(h===1?" hour ago":" hours ago");
  var d=Math.floor(h/24); return d===1?"yesterday":d+" days ago";
}
/* "Risk, saved 20 min ago: Ann, Ben, 2 computers, turn 14" */
function describe(env,now){
  var hum=[], cpu=0; (env.seats||[]).forEach(function(s){ if(s.human) hum.push(s.name); else cpu++; });
  var who=hum.slice(); if(cpu) who.push(cpu+(cpu===1?" computer":" computers")); if(!who.length) who.push("no players");
  if(env.prog) who.push(env.prog);
  return (env.title||"Game")+", saved "+ago(env.ts,now)+": "+who.join(", ");
}

/* ---------------- a writer for the host: coalesced, never throws ----------------
   build() -> env | null (null: nothing to keep right now). note() after any move (a write at most every `gap` ms, the last one always goes out), flush() writes at once
   (Save and quit, the page being hidden), stop() ends it (nothing more is written, a waiting write is dropped), clear() = stop + delete the slot (the game is over). */
var CAP=500000, RATE=2500;   /* characters: a burst of about nine saves, then about 2.5 KB a second on average */
function saver(game,build,opt){
  var gap=(opt&&opt.gap)||1500, last=0, timer=0, dirty=false, off=false, fails=0, why="", writes=0, credit=CAP, ct=Date.now(), lastB=0, st=(opt&&opt.timers)||{set:function(f,ms){ return setTimeout(f,ms); },clear:function(t){ clearTimeout(t); }};
  function write(){
    timer=0; dirty=false; if(off) return null;
    var env=null; try{ env=build(); }catch(e){ env=null; fails++; why="build"; return {ok:false,why:"build"}; }
    if(!env) return null;
    var r=put(game,env); last=Date.now();
    if(r.ok){ writes++; lastB=r.bytes||0; credit-=lastB; } else { fails++; why=r.why; }
    return r;
  }
  return {
    note:function(){ if(off) return; var n=Date.now(), d=n-last, w=gap; credit=Math.min(CAP,credit+(n-ct)*RATE/1000); ct=n; if(credit<lastB) w=Math.max(gap,(lastB-credit)/RATE*1000);   // the browser keeps only a trickle of storage writes on disk (the rest waits for minutes, and a hard end of the app loses it): the writes stay inside a budget
      if(d>=w&&!timer){ write(); } else { dirty=true; if(!timer) timer=st.set(write,Math.max(50,w-d)); } },
    flush:function(){ if(off) return null; if(timer){ st.clear(timer); timer=0; } return write(); },
    flushIfDirty:function(){ if(off||!dirty) return null; if(timer){ st.clear(timer); timer=0; } return write(); },
    stop:function(){ off=true; dirty=false; if(timer){ st.clear(timer); timer=0; } },
    clear:function(){ off=true; dirty=false; if(timer){ st.clear(timer); timer=0; } del(game); },
    get fails(){ return fails; }, get why(){ return why; }, get writes(){ return writes; }, get off(){ return off; }
  };
}

/* ---------------- the adapters of the built-in games ----------------
   pack(G, extra) -> snap (plain data, small); check(snap, env) -> "" or a reason; unpack(snap) -> the game state again (the page then sets who is human / the names / the skill);
   progress(G, snap) -> a few plain words for the Continue line. All of them read the engines through globals at call time. */
function plain(G,skip){ return JSON.parse(JSON.stringify(G,function(k,v){ return skip[k]?undefined:v; })); }
function isNum(x){ return typeof x==="number"&&isFinite(x); }
function isInt(x){ return isNum(x)&&Math.floor(x)===x; }

/* Risk: the engine state is plain data apart from rnd; the log keeps its last 40 events (as the solo page's save does) and the number of turns played so far rides beside it */
var RK_FASE={claim:1,deploy:1,setup2p:1,hq:1,choose:1,reinforce:1,attack:1,occupy:1,fortify:1,play:1,setup:1,over:1};
function rkTurns(G,base){ var n=base||0; (G.log||[]).forEach(function(e){ if(e&&e.type==="turn") n++; }); return n; }
var risk={
  gv:1,
  turns:rkTurns,
  /* the log keeps its last 40 events, and as many more as the computers' brains have not read yet (each brain remembers how far into the log it has read: "pos"); those positions ride beside it, so a restored game plays on exactly as the saved one would have */
  pack:function(G,base){
    var c=plain(G,{log:1,rnd:1}), L=G.log||[], br=(G.ai&&G.ai.b)||{}, minPos=L.length;
    Object.keys(br).forEach(function(id){ var b=br[id], pl=G.players&&G.players[id|0]; if(b&&typeof b.pos==="number"&&pl&&pl.alive!==false&&!pl.human&&b.pos>=0&&b.pos<minPos) minPos=b.pos; });
    var keep=Math.min(L.length,Math.min(300,Math.max(40,L.length-minPos))), cut=L.length-keep, pos={};
    c.log=JSON.parse(JSON.stringify(L.slice(cut)));
    Object.keys(br).forEach(function(id){ var b=br[id]; if(b&&typeof b.pos==="number") pos[id]=Math.max(0,Math.min(keep,b.pos-cut)); });
    return {G:c,turns:rkTurns(G,base),pos:pos};
  },
  /* the turns dropped from the trimmed log: add them to the log's own count to get the game's turns again */
  base:function(snap){ var n=0; ((snap.G&&snap.G.log)||[]).forEach(function(e){ if(e&&e.type==="turn") n++; }); return Math.max(0,(snap.turns|0)-n); },
  check:function(snap,env){
    var R=g.Risk, E=R&&R.Engine, MP=R&&R.MAP; if(!E||!MP) return "Risk is not loaded";
    var G=snap&&snap.G; if(!G||typeof G!=="object") return "no game";
    if(!G.o||typeof G.o!=="object") return "no rules";
    if(G.over===true) return "finished";
    if(typeof G.phase!=="string"||!RK_FASE[G.phase]) return "phase";
    if(!Array.isArray(G.terr)||G.terr.length!==MP.n) return "board";
    for(var i=0;i<G.terr.length;i++){ var t=G.terr[i]; if(!t||!isInt(t.o)||!isInt(t.a)||t.a<0||t.o<-1) return "board"; }
    if(!Array.isArray(G.players)||G.players.length<2||G.players.length>7) return "players";
    var real=0; for(var j=0;j<G.players.length;j++){ var p=G.players[j]; if(!p||typeof p.name!=="string"||typeof p.human!=="boolean"||!Array.isArray(p.cards)) return "players"; if(!p.neutral) real++; }
    if(env&&real!==env.seats.length) return "players";
    for(var k=0;k<G.terr.length;k++) if(G.terr[k].o>=G.players.length) return "board";
    if(!isInt(G.turn)||G.turn<0||G.turn>=G.players.length) return "turn";
    if(!Array.isArray(G.deck)||!Array.isArray(G.discard)||!Array.isArray(G.log)) return "deck";
    try{ var T=JSON.parse(JSON.stringify(G)); T.rnd=Math.random; E.snapshot(T,-1); E.snapshot(T,0); }catch(e){ return "unreadable"; }
    return "";
  },
  unpack:function(snap){
    var G=snap.G; G.rnd=Math.random; try{ if(g.Risk&&g.Risk.Brain&&g.Risk.Brain.afterLoad) g.Risk.Brain.afterLoad(G); }catch(e){}
    var pos=snap.pos, br=G.ai&&G.ai.b; if(pos&&typeof pos==="object"&&br) Object.keys(pos).forEach(function(id){ var b=br[id]; if(b&&typeof b==="object"&&isInt(pos[id])&&pos[id]>=0&&pos[id]<=G.log.length) b.pos=pos[id]; });   // each brain reads the log from where it had got to
    return G;
  },
  progress:function(G,turns){ if(G.phase==="claim"||G.phase==="deploy"||G.phase==="setup2p"||G.phase==="hq"||G.phase==="setup") return "setting up"; return "turn "+Math.max(1,turns|0); }
};

/* 500 Rummy: saved at the start of a turn (the draw) or between two rounds, as the solo page does; the undo copy and the log are left out, the TV's own look (colors, logText) is the host's */
var rummy500={
  gv:1,
  mayPack:function(G){ return !!G&&!G.over&&((G.phase==="draw"&&!G.roundOver)||!!G.roundOver); },
  /* the undo copy and the TV's own look are left out; of the log only what the computers' brains have not read yet (each brain remembers how far it has read: "pos"), with those positions beside it,
     so a restored game plays on exactly as the saved one would have (the solo page drops the whole log and the brains miss those few events) */
  pack:function(G){
    var c=plain(G,{log:1,snap:1,logText:1,colors:1,rnd:1}), L=G.log||[], br=(G.ai&&G.ai.b)||{}, minPos=L.length, lastDeal=0;
    for(var q=L.length-1;q>=0;q--) if(L[q]&&L[q].type==="deal"){ lastDeal=q; break; }   // a brain made later reads the log from its start, but a "deal" resets what it learned: nothing before the last deal matters
    (G.players||[]).forEach(function(pl,id){ var b=br[id]; if(b&&typeof b.pos==="number"&&b.pos>=0){ if(b.pos<minPos) minPos=b.pos; } else if(lastDeal<minPos) minPos=lastDeal; });   // a seat with no brain yet (a person, or a computer that has not played) would start from the last deal
    var cut=Math.max(minPos,L.length-200), pos={};
    Object.keys(br).forEach(function(id){ var b=br[id]; if(b&&typeof b.pos==="number") pos[id]=Math.max(0,Math.min(L.length-cut,b.pos-cut)); });
    return {G:c,between:!!G.roundOver,log:JSON.parse(JSON.stringify(L.slice(cut))),pos:pos};
  },
  check:function(snap,env){
    var R=g.Rummy, GM=R&&R.Game; if(!R||!GM) return "500 Rummy is not loaded";
    var G=snap&&snap.G; if(!G||typeof G!=="object") return "no game";
    if(G.over===true) return "finished";
    if(!G.o||typeof G.o!=="object") return "no rules";
    if(!Array.isArray(G.players)||G.players.length<2||G.players.length>8) return "players";
    if(env&&G.players.length!==env.seats.length) return "players";
    for(var i=0;i<G.players.length;i++){ var p=G.players[i]; if(!p||typeof p.name!=="string"||typeof p.human!=="boolean"||!Array.isArray(p.hand)||!isNum(p.score)) return "players"; }
    if(!Array.isArray(G.stock)||!Array.isArray(G.discard)||!Array.isArray(G.melds)) return "cards";
    if(!isInt(G.turn)||G.turn<0||G.turn>=G.players.length) return "turn";
    if(G.phase!=="draw"&&G.phase!=="play") return "phase";
    if(!isInt(G.round)||G.round<1) return "round";
    if(!Array.isArray(G.units)||!Array.isArray(G.scores)) return "scores";
    if(G.roundOver&&(typeof G.roundOver!=="object"||!Array.isArray(G.roundOver.rows))) return "round";
    try{ var T=JSON.parse(JSON.stringify(G)); T.rnd=Math.random; T.log=[]; T.logText=[]; T.colors=T.players.map(function(){ return "#888888"; }); var P=R.Party; if(P&&P.snap){ P.snap(T,-1,{}); P.snap(T,T.turn,{}); } }catch(e){ return "unreadable"; }
    return "";
  },
  unpack:function(snap){
    var G=snap.G; G.rnd=Math.random; G.log=Array.isArray(snap.log)?snap.log:[]; G.snap=null; if(!(snap.between===true&&G.roundOver&&typeof G.roundOver==="object"&&Array.isArray(G.roundOver.rows))) G.roundOver=null;
    try{ if(g.Rummy&&g.Rummy.Brain&&g.Rummy.Brain.afterLoad) g.Rummy.Brain.afterLoad(G); }catch(e){}
    var pos=snap.pos, br=G.ai&&G.ai.b; if(pos&&typeof pos==="object"&&br) Object.keys(pos).forEach(function(id){ var b=br[id]; if(b&&typeof b==="object"&&isInt(pos[id])&&pos[id]>=0&&pos[id]<=G.log.length) b.pos=pos[id]; });   // each brain reads the log from where it had got to
    return G;
  },
  progress:function(G){ return "round "+G.round; }
};
/* Monopoly (the Party TV page's own game): the state is a set of plain tables kept by the host (cash, places, deeds, houses, the two card decks...), saved at the START of a player's turn (never in the middle of a roll, an auction or a trade).
   The host builds the snapshot itself (moPack in firestick/index.html); this file only checks that it is a whole, sensible game before anyone reads it. */
var MONO_COLS={red:1,blue:1,green:1,yellow:1,orange:1,purple:1,teal:1,pink:1};
var monopoly={
  gv:1,
  turns:function(sn){ return sn&&isInt(sn.mTurns)?sn.mTurns:0; },
  progress:function(sn){ return "turn "+(monopoly.turns(sn)+1); },
  check:function(sn,env){
    if(!sn||typeof sn!=="object") return "bad";   // check(): "" = a whole, sensible game; any other text = refuse it (as the Risk and Rummy checks do)
    var cols=sn.cols; if(!Array.isArray(cols)||cols.length<2||cols.length>8) return "bad";
    var seen={}, i, c; for(i=0;i<cols.length;i++){ c=cols[i]; if(typeof c!=="string"||!MONO_COLS[c]||seen[c]) return "bad"; seen[c]=1; }
    if(env&&Array.isArray(env.seats)){ if(env.seats.length!==cols.length) return "bad"; for(i=0;i<env.seats.length;i++) if(env.seats[i].c!==cols[i]) return "bad"; }
    var alive=0, k;
    for(i=0;i<cols.length;i++){ c=cols[i];
      if(!isNum(sn.cash&&sn.cash[c])||sn.cash[c]<-1000000||sn.cash[c]>100000000) return "bad";
      if(!isInt(sn.pos&&sn.pos[c])||sn.pos[c]<0||sn.pos[c]>39) return "bad";
      if(typeof sn.injail[c]!=="boolean"||typeof sn.bankrupt[c]!=="boolean"||typeof sn.passed[c]!=="boolean") return "bad";
      if(!isInt(sn.jailT[c])||sn.jailT[c]<0||sn.jailT[c]>3||!isInt(sn.jokers[c])||sn.jokers[c]<0||sn.jokers[c]>2) return "bad";
      if(typeof sn.tokE[c]!=="string"||sn.tokE[c].length>40) return "bad";
      if(!sn.bankrupt[c]) alive++;
    }
    if(alive<2) return "bad";                                       // a finished game is not kept
    if(sn.look!=null&&(typeof sn.look!=="object"||Array.isArray(sn.look))) return "bad";
    if(!Array.isArray(sn.owner)||!Array.isArray(sn.houses)||!Array.isArray(sn.mort)||sn.owner.length!==40||sn.houses.length!==40||sn.mort.length!==40) return "bad";
    for(i=0;i<40;i++){ if(sn.owner[i]!==null&&!seen[sn.owner[i]]) return "bad"; if(!isInt(sn.houses[i])||sn.houses[i]<0||sn.houses[i]>5) return "bad"; if(typeof sn.mort[i]!=="boolean") return "bad"; }
    if(!isInt(sn.housesLeft)||sn.housesLeft<0||sn.housesLeft>99||!isInt(sn.hotelsLeft)||sn.hotelsLeft<0||sn.hotelsLeft>99) return "bad";
    var decks=["chanceDeck","chanceDisc","chestDeck","chestDisc"]; for(k=0;k<decks.length;k++){ var d=sn[decks[k]]; if(!Array.isArray(d)||d.length>16) return "bad"; for(i=0;i<d.length;i++) if(!isInt(d[i])||d[i]<0||d[i]>15) return "bad"; }
    if(sn.chanceDeck.length+sn.chanceDisc.length>16||sn.chestDeck.length+sn.chestDisc.length>16) return "bad";
    if(!isInt(sn.turn)||sn.turn<0||sn.turn>=cols.length) return "bad";
    if(!isInt(sn.mTurns)||sn.mTurns<0||sn.mTurns>100000) return "bad";
    if(!isNum(sn.fpPool)||sn.fpPool<0||!isInt(sn.heldCh)||sn.heldCh<0||sn.heldCh>1||!isInt(sn.heldCs)||sn.heldCs<0||sn.heldCs>1) return "bad";
    if(!Array.isArray(sn.dice)||sn.dice.length!==2||!isInt(sn.dice[0])||!isInt(sn.dice[1])||sn.dice[0]<0||sn.dice[0]>6||sn.dice[1]<0||sn.dice[1]>6) return "bad";
    var ts=sn.ts; if(!ts||typeof ts!=="object"||!ts.n||typeof ts.n!=="object"||!ts.last||typeof ts.last!=="object"||!ts.own||typeof ts.own!=="object"||!Array.isArray(ts.hist)||ts.hist.length>200) return "bad";
    if(!sn.hOff||typeof sn.hOff!=="object"||Array.isArray(sn.hOff)) return "bad";
    if(!sn.R||typeof sn.R!=="object"||Array.isArray(sn.R)) return "bad";
    return "";
  }
};

/* ---------------- Trouble and Sorry! (brief 64) ----------------
   Both are the Party TV page's own games (the board logic lives in firestick/index.html), so, like Monopoly, the HOST builds the snapshot (at the TOP of every turn: before the pop / the draw, never mid-roll,
   mid-move or mid-animation) and this file only packs a plain copy, checks it and says the progress in words. A snapshot that fails check() is refused with a plain message and removed.
   What is kept: the pieces, whose turn it is (and the "pops again after a 6" / "draws again after a 2" state), the Version and the rules (Trouble), the draw pile (Sorry!: the game has no discard pile and no
   card in hand at the start of a turn), the turn and bump counters of the Victory screen, and the computers' brains (the solo pages start their brains fresh; here the saved game plays on exactly as it would have). */
function msBad(env){ return !!env&&env.ms!=null&&!(isNum(env.ms)&&env.ms>=0&&env.ms<=3.2e9); }   // the play time so far: a plain non-negative number
function isObj(x){ return !!x&&typeof x==="object"&&!Array.isArray(x); }
function seatsMatch(cols,env){ if(!env||!Array.isArray(env.seats)) return true; if(env.seats.length!==cols.length) return false; for(var i=0;i<cols.length;i++) if(env.seats[i].c!==cols[i]) return false; return true; }
function colsOk(cols,order,min,max){   // 2-4 distinct colours of the game, in the game's own play order
  if(!Array.isArray(cols)||cols.length<min||cols.length>max) return false;
  var last=-1; for(var i=0;i<cols.length;i++){ var k=typeof cols[i]==="string"?order.indexOf(cols[i]):-1; if(k<0||k<=last) return false; last=k; } return true;
}
function brainMap(b,cols,ok){   // {colour: brain} for the colours at the table; ok(brain) checks one brain's own fields
  if(b==null) return true; if(!isObj(b)) return false;
  var ks=Object.keys(b); for(var i=0;i<ks.length;i++){ if(cols.indexOf(ks[i])<0||!isObj(b[ks[i]])||!ok(b[ks[i]])) return false; } return true;
}
var BR_BASES={balanced:1,bold:1,reserved:1};
function brainCommon(b){ return typeof b.base==="string"&&BR_BASES[b.base]===1&&isInt(b.bumps)&&b.bumps>=0&&b.bumps<=1e6&&isInt(b.games)&&b.games>=0&&b.games<=1e6; }
function countMap(m,keys){ if(!isObj(m)) return false; var ks=Object.keys(m); for(var i=0;i<ks.length;i++){ if(!keys[ks[i]]||!isInt(m[ks[i]])||m[ks[i]]<0||m[ks[i]]>1e6) return false; } return true; }

var TR_ORDER=["red","green","yellow","blue"], TR_START={red:0,green:7,yellow:14,blue:21}, TR_ALL={red:1,green:1,yellow:1,blue:1};
var trouble={
  gv:1,
  /* o = {cols, pegs, turn, sixStreak, turns, bumps, ver, rules, brains}: a plain copy (the live game's objects are never shared with the saved one) */
  pack:function(o){ return JSON.parse(JSON.stringify({cols:o.cols,pegs:o.pegs,turn:o.turn,sixStreak:o.sixStreak,turns:o.turns,bumps:o.bumps,ver:o.ver,rules:o.rules,brains:o.brains||{}})); },
  unpack:function(sn){ return JSON.parse(JSON.stringify(sn)); },
  /* the turn that is about to be played (a pop after a 6 is the same turn as the 6) */
  turnNo:function(sn){ var t=sn&&isInt(sn.turns)?sn.turns:0; return Math.max(1,sn&&sn.sixStreak>0?t:t+1); },
  progress:function(sn){
    var s="turn "+trouble.turnNo(sn), TR=g.TroubleRules;
    try{ if(TR&&sn&&(sn.ver!=="classic"||TR.isCustom(sn.ver,sn.rules))) s+=", "+TR.versionName(sn.ver,sn.rules); }catch(e){}   // the Version is named when it is not plain Classic
    return s;
  },
  check:function(sn,env){
    var TR=g.TroubleRules; if(!TR||!TR.versionOf||!TR.VERSIONS) return "Trouble is not loaded";
    if(!isObj(sn)) return "bad";
    if(msBad(env)) return "time";
    if(!colsOk(sn.cols,TR_ORDER,2,4)) return "players";
    var cols=sn.cols; if(!seatsMatch(cols,env)) return "players";
    if(!isInt(sn.turn)||sn.turn<0||sn.turn>=cols.length) return "turn";
    if(!isInt(sn.sixStreak)||sn.sixStreak<0||sn.sixStreak>60) return "turn";
    if(!isInt(sn.turns)||sn.turns<0||sn.turns>100000||!isInt(sn.bumps)||sn.bumps<0||sn.bumps>100000) return "counts";
    // the Version and the three rules the game was started with: the lobby settings (env.cfg.tr, which the host puts back) must be exactly these, or the game would play other rules than the saved ones
    var vok=false; TR.VERSIONS.forEach(function(v){ if(v.id===sn.ver) vok=true; }); if(!vok) return "rules";
    var r=sn.rules; if(!isObj(r)||(r.first!=="highest"&&r.first!=="youngest")||typeof r.oneExtra!=="boolean"||typeof r.roll1!=="boolean") return "rules";
    if(env){ var cf=env.cfg&&env.cfg.tr; if(!isObj(cf)) return "rules";
      var vv=null; TR.VERSIONS.forEach(function(v){ if(v.id===cf.version) vv=v; }); if(!vv||vv.id!==sn.ver) return "rules";
      var rr=TR.rulesFor(cf.version,cf.over); if(rr.first!==r.first||!!rr.oneExtra!==r.oneExtra||!!rr.roll1!==r.roll1) return "rules"; }
    // the pegs: each colour has four, each at home (null), on the track (0-27 from its own start) or in its finish (28-31); nobody shares a space; a finished game is not kept
    if(!isObj(sn.pegs)) return "pegs"; var pk=Object.keys(sn.pegs); for(var q=0;q<pk.length;q++) if(cols.indexOf(pk[q])<0) return "pegs";
    var taken={};
    for(var i=0;i<cols.length;i++){ var c=cols[i], a=sn.pegs[c]; if(!Array.isArray(a)||a.length!==4) return "pegs";
      var own={}, fin=0;
      for(var k=0;k<4;k++){ var d=a[k]; if(d===null) continue; if(!isInt(d)||d<0||d>31||own[d]) return "pegs"; own[d]=1;
        if(d<=27){ var ab=(TR_START[c]+d)%28; if(taken[ab]) return "pegs"; taken[ab]=c; } else fin++; }
      if(fin===4) return "finished"; }
    if(!brainMap(sn.brains,cols,function(b){
      if(!brainCommon(b)||!countMap(b.bumpedBy,TR_ALL)) return false;
      if(b.last!==null){ if(!Array.isArray(b.last)||b.last.length!==4) return false; for(var z=0;z<4;z++){ var x=b.last[z]; if(x!==null&&(!isInt(x)||x<0||x>31)) return false; } }
      return true; })) return "brains";
    return "";
  }
};

var SR_ORDER=["red","blue","yellow","green"], SR_ALL={red:1,blue:1,yellow:1,green:1}, SR_DECK={1:5,2:4,3:4,4:4,5:4,7:4,8:4,10:4,11:4,12:4,sorry:4};
function srLoc(l){ if(!isObj(l)) return false; if(l.t==="start"||l.t==="home") return true; if(l.t==="ring") return isInt(l.i)&&l.i>=0&&l.i<60; if(l.t==="safe") return isInt(l.j)&&l.j>=0&&l.j<=4; return false; }
var sorry={
  gv:1,
  /* o = {cols, pawns:{colour:[loc x4]}, deck, turn, again2, turns, bumps, brains} (a pawn's id is its place in the list) */
  pack:function(o){ return JSON.parse(JSON.stringify({cols:o.cols,pawns:o.pawns,deck:o.deck,turn:o.turn,again2:!!o.again2,turns:o.turns,bumps:o.bumps,brains:o.brains||{}})); },
  unpack:function(sn){ return JSON.parse(JSON.stringify(sn)); },
  turnNo:function(sn){ var t=sn&&isInt(sn.turns)?sn.turns:0; return Math.max(1,sn&&sn.again2?t:t+1); },   // a 2 draws again: the same turn
  progress:function(sn){ return "turn "+sorry.turnNo(sn); },
  check:function(sn,env){
    if(!isObj(sn)) return "bad";
    if(msBad(env)) return "time";
    if(!colsOk(sn.cols,SR_ORDER,2,4)) return "players";
    var cols=sn.cols; if(!seatsMatch(cols,env)) return "players";
    if(!isInt(sn.turn)||sn.turn<0||sn.turn>=cols.length||typeof sn.again2!=="boolean") return "turn";
    if(!isInt(sn.turns)||sn.turns<0||sn.turns>100000||!isInt(sn.bumps)||sn.bumps<0||sn.bumps>100000) return "counts";
    // the draw pile: only the game's own cards, never more of one kind than the deck holds (a card is drawn from the end; an empty pile is made fresh by the game)
    if(!Array.isArray(sn.deck)||sn.deck.length>45) return "deck"; var cnt={};
    for(var j=0;j<sn.deck.length;j++){ var v=sn.deck[j], key=typeof v==="number"||v==="sorry"?String(v):""; if(!key||SR_DECK[key]==null) return "deck"; cnt[key]=(cnt[key]||0)+1; if(cnt[key]>SR_DECK[key]) return "deck"; }
    // the pawns: four per colour, each at Start, on the 60-space track, in its own safety zone or Home; two pawns never share a space; a finished game is not kept
    if(!isObj(sn.pawns)) return "pawns"; var pk=Object.keys(sn.pawns); for(var q=0;q<pk.length;q++) if(cols.indexOf(pk[q])<0) return "pawns";
    var ring={};
    for(var i=0;i<cols.length;i++){ var c=cols[i], a=sn.pawns[c]; if(!Array.isArray(a)||a.length!==4) return "pawns";
      var safe={}, home=0;
      for(var k=0;k<4;k++){ var l=a[k]; if(!srLoc(l)) return "pawns";
        if(l.t==="ring"){ if(ring[l.i]) return "pawns"; ring[l.i]=c; }
        else if(l.t==="safe"){ if(safe[l.j]) return "pawns"; safe[l.j]=1; }
        else if(l.t==="home") home++; }
      if(home===4) return "finished"; }
    if(!brainMap(sn.brains,cols,function(b){
      if(!brainCommon(b)||!countMap(b.retal,SR_ALL)) return false;
      if(b.last!==null){ if(!isObj(b.last)) return false; var ks=Object.keys(b.last); if(ks.length>4) return false; for(var z=0;z<ks.length;z++){ if(!/^(red|blue|yellow|green)[0-3]$/.test(ks[z])||!srLoc(b.last[ks[z]])) return false; } }
      return true; })) return "brains";
    return "";
  }
};

/* ---------------- Uno and Scattergories (brief 78) ----------------
   Both are the Party TV page's own games on top of the SOLO engines (uno/engine.js, scatter/engine.js), so the TV already holds the whole game state: every hand, the piles, the scores.
   Uno: the live engine state is kept after every move (a computer's, a phone's, a jump-in, an UNO call) and at the round table; the log is cut to what the computers' brains have not read yet.
   Scattergories: kept at two moments only, the START of the writing (the letter and the categories are decided, nobody has written yet) and the END of a scored round, never in the middle of a
   round (the timer, the answers on the phones, the referee's lookup and the challenge votes are not kept): a TV closed mid-round continues at the start of that round (same letter and categories). */
var UN_ORDER=["red","blue","green","yellow","orange","purple","teal","pink","black","brown"], SC_ORDER=["red","blue","green","yellow","orange","purple","teal","pink"];
var UN_EDITIONS={classic:1,flip:1,nomercy:1,allwild:1}, UN_PHASES={play:1,drawn:1,challenge:1,roulette:1,roundover:1}, UN_MOOD={balanced:1,bold:1,reserved:1}, UN_STACK={none:1,same:1,cross:1,mercy:1};
function strOk(s,max){ return typeof s==="string"&&s.length<=max; }
function numIn(x,a,b){ return isNum(x)&&x>=a&&x<=b; }
function intIn(x,a,b){ return isInt(x)&&x>=a&&x<=b; }
function inIdx(x,n){ return isInt(x)&&x>=0&&x<n; }
function unFace(f){ return isObj(f)&&typeof f.c==="string"&&f.c.length===1&&typeof f.v==="string"&&f.v.length>=1&&f.v.length<=12; }
/* every card of the deck exactly once (the ids 0..N-1 across both piles, the hands and the cards set aside), the light faces and the dark faces together make exactly the edition's deck */
function unDeckOk(E,o,G){
  var exp=E.buildDeck(o,function(){ return 0.5; }), N=exp.length, e0={}, e1={}, g0={}, g1={}, seen={}, n=0, bad=false, k;
  exp.forEach(function(c){ var a=c.f[0].c+"|"+c.f[0].v, b=c.f[1].c+"|"+c.f[1].v; e0[a]=(e0[a]||0)+1; e1[b]=(e1[b]||0)+1; });
  function take(c){
    if(bad) return;
    if(!isObj(c)||!intIn(c.id,0,N-1)||seen[c.id]||!Array.isArray(c.f)||c.f.length!==2||!unFace(c.f[0])||!unFace(c.f[1])){ bad=true; return; }
    if(o.edition!=="flip"&&(c.f[0].c!==c.f[1].c||c.f[0].v!==c.f[1].v)){ bad=true; return; }
    seen[c.id]=1; n++; var a=c.f[0].c+"|"+c.f[0].v, b=c.f[1].c+"|"+c.f[1].v; g0[a]=(g0[a]||0)+1; g1[b]=(g1[b]||0)+1;
  }
  G.draw.forEach(take); G.discard.forEach(take); G.setAside.forEach(take); G.players.forEach(function(p){ p.hand.forEach(take); });
  if(bad||n!==N||G.deckSize!==N) return false;
  for(k in e0) if(g0[k]!==e0[k]) return false;
  for(k in e1) if(g1[k]!==e1[k]) return false;
  return true;
}
function unBrainOk(b,id,n,logLen){
  if(!isObj(b)||b.id!==id||!intIn(b.t,0,2)||!intIn(b.s,0,4294967295)||!isObj(b.k)||!intIn(b.pos,0,logLen)||!intIn(b.lastPlay,-1,n-1)||typeof b.mood!=="string"||!UN_MOOD[b.mood]||!numIn(b.B,-20,20)) return false;
  var ks=["atk","save","lack","cv"], i, q;
  for(i=0;i<ks.length;i++) if(!numIn(b.k[ks[i]],0.69,1.41)) return false;
  if(!isObj(b.mem)||!isObj(b.ill)) return false;
  var mk=Object.keys(b.mem); if(mk.length>n) return false;
  for(i=0;i<mk.length;i++){
    if(!inIdx(+mk[i],n)) return false; var m=b.mem[mk[i]]; if(!isObj(m)||!isObj(m.lk)||!isObj(m.has)) return false;
    var lk=Object.keys(m.lk), hs=Object.keys(m.has); if(lk.length>8||hs.length>8) return false;
    for(q=0;q<lk.length;q++) if(lk[q].length!==1||!intIn(m.lk[lk[q]],0,1e6)) return false;
    for(q=0;q<hs.length;q++) if(hs[q].length!==1||m.has[hs[q]]!==1) return false;
  }
  var ik=Object.keys(b.ill); if(ik.length>n) return false;
  for(i=0;i<ik.length;i++){ if(!inIdx(+ik[i],n)) return false; var y=b.ill[ik[i]]; if(!isObj(y)||!intIn(y.y,0,1e6)||!intIn(y.n,0,1e6)) return false; }
  return true;
}
var uno={
  gv:1,
  /* o = {cols, played}: a plain copy of the live game (the draw and discard piles, every hand, direction, colour, the pending draw / challenge / roulette, the scores, the computers' brains). The log keeps
     what the computers' brains have not read yet (each brain remembers how far it has read: pos, moved with the cut), at least 120 and at most 300 events (a seat whose person is away later reads them as a new computer), so a continued game plays on exactly like the uncut one. */
  pack:function(G,o){
    var c=plain(G,{rnd:1,evq:1,log:1}), L=G.log||[], br=(G.ai&&G.ai.b)||{}, minPos=L.length;
    (G.players||[]).forEach(function(pl,id){
      if(!pl||pl.alive===false) return;
      var b=br[id];
      if(b&&typeof b.pos==="number"&&b.pos>=0){ if(b.pos<minPos) minPos=b.pos; }
      else if(!pl.human) minPos=0;   // a computer with no brain yet reads the whole log when it first moves
    });
    var keep=Math.min(L.length,Math.min(300,Math.max(120,L.length-minPos))), cut=L.length-keep;
    c.log=JSON.parse(JSON.stringify(L.slice(cut))); c.evq=[];
    if(c.ai&&c.ai.b) Object.keys(c.ai.b).forEach(function(id){ var b=c.ai.b[id]; if(b&&typeof b.pos==="number") b.pos=Math.max(0,Math.min(keep,b.pos-cut)); });
    return {cols:o.cols.slice(),played:o.played|0,G:c};
  },
  unpack:function(sn){ var G=JSON.parse(JSON.stringify(sn.G)); G.rnd=Math.random; G.evq=[]; if(!Array.isArray(G.log)) G.log=[]; return {G:G,cols:sn.cols.slice(),played:sn.played|0}; },
  progress:function(sn){ return "round "+Math.max(1,(sn&&sn.G&&sn.G.round)|0); },
  check:function(sn,env){
    var U=g.Uno, E=U&&U.Engine; if(!E||!E.buildDeck||!E.versionOpts||!E.defaultOpts||!E.colorsNow) return "Uno is not loaded";
    if(!isObj(sn)) return "bad";
    if(msBad(env)) return "time";
    var G=sn.G; if(!isObj(G)) return "no game";
    if(!colsOk(sn.cols,UN_ORDER,2,10)) return "players";
    var cols=sn.cols, n=cols.length; if(!seatsMatch(cols,env)) return "players";
    if(!intIn(sn.played,0,1e6)) return "counts";
    if(G.over!==false||G.winner!==null) return "finished";
    // the rules the game was started with: the lobby settings (env.cfg.un, which the host puts back) must give exactly these, or the game would play other rules than the saved ones
    var o=G.o, dflt=E.defaultOpts(), k; if(!isObj(o)) return "rules";
    for(k in dflt) if(typeof o[k]!==typeof dflt[k]) return "rules";
    for(k in o) if(!(k in dflt)) return "rules";
    if(!UN_EDITIONS[o.edition]||(o.startRule!=="2008"&&o.startRule!=="2022")||(o.drawRule!=="one"&&o.drawRule!=="untilPlay")||!UN_STACK[o.stack]||(o.scoring!=="winner"&&o.scoring!=="tally")) return "rules";
    if(!intIn(o.unoPenalty,1,10)||!intIn(o.mercy,0,99)||!intIn(o.target,0,100000)||!numIn(o.aiForget,0,1)) return "rules";
    if(o.teams&&n!==4) return "rules";
    if(env){
      var cf=env.cfg&&env.cfg.un; if(!isObj(cf)) return "rules";
      var vo=E.versionOpts(typeof cf.version==="string"?cf.version:"",isObj(cf.over)?cf.over:{});
      for(k in dflt){ if(k==="teams") continue; if(vo[k]!==o[k]) return "rules"; }
      if(!!o.teams!==(!!vo.teams&&n===4)) return "rules";
    }
    if(G.n!==n||!Array.isArray(G.players)||G.players.length!==n) return "players";
    var i, p, alive=0;
    for(i=0;i<n;i++){ p=G.players[i];
      if(!isObj(p)||p.id!==i||!strOk(p.name,60)||!p.name||typeof p.human!=="boolean"||typeof p.alive!=="boolean"||typeof p.called!=="boolean"||typeof p.out!=="boolean"||!Array.isArray(p.hand)||p.hand.length>200||!intIn(p.score,-1e6,1e6)) return "players";
      if(p.armed!==undefined&&typeof p.armed!=="boolean") return "players";
      if(p.alive) alive++; else if(p.hand.length||!p.out) return "players";
      if(p.alive&&p.out) return "players";
    }
    if(!intIn(G.round,1,9999)||typeof G.phase!=="string"||!UN_PHASES[G.phase]) return "round";
    var between=G.phase==="roundover";
    if(between!==isObj(G.roundOver)||(!between&&G.roundOver!==null)) return "round";
    if(G.side!==0&&G.side!==1) return "side"; if(G.side===1&&o.edition!=="flip") return "side";
    if(G.dir!==1&&G.dir!==-1) return "turn";
    if(!inIdx(G.turn,n)||!inIdx(G.dealer,n)) return "turn";
    if(G.needColor!==undefined&&typeof G.needColor!=="boolean") return "colour";
    if(G.color!==null&&(typeof G.color!=="string"||E.colorsNow({side:G.side}).indexOf(G.color)<0)) return "colour";
    if(!Array.isArray(G.draw)||!Array.isArray(G.discard)||!Array.isArray(G.setAside)||!G.discard.length||!unDeckOk(E,o,G)) return "cards";
    if(G.mercyOut!==undefined&&!intIn(G.mercyOut,0,999)) return "counts";
    // scores: one per player, or one per team (partners)
    var tm=!!o.teams, units=[]; for(i=0;i<(tm?2:n);i++) units.push(tm?[i,i+2]:[i]);
    if(JSON.stringify(G.units)!==JSON.stringify(units)||!Array.isArray(G.uscore)||G.uscore.length!==units.length) return "scores";
    for(i=0;i<units.length;i++) if(!intIn(G.uscore[i],-1e6,1e6)) return "scores";
    for(i=0;i<n;i++) if(G.players[i].score!==G.uscore[tm?i%2:i]) return "scores";
    if(between){
      var ro=G.roundOver; if(ro.over!==false||!inIdx(ro.winner,n)||!inIdx(ro.winUnit,units.length)||!Array.isArray(ro.rows)||ro.rows.length!==units.length||G.phase!=="roundover") return "round";
    } else {
      if(alive<2||!G.players[G.turn].alive) return "turn";
      for(i=0;i<n;i++) if(G.players[i].alive&&!G.players[i].hand.length) return "cards";   // somebody holding no card has gone out: the round would be over
      if(G.unoVuln!==null&&(!inIdx(G.unoVuln,n)||!G.players[G.unoVuln].alive||G.players[G.unoVuln].hand.length!==1)) return "uno";
    }
    if(between&&G.unoVuln!==null&&!inIdx(G.unoVuln,n)) return "uno";
    // a draw penalty, a challenge, a colour roulette, the card just drawn
    if(G.pen!==null&&!(isObj(G.pen)&&intIn(G.pen.n,1,500)&&strOk(G.pen.v,12)&&intIn(G.pen.last,0,50))) return "penalty";
    if(G.phase==="challenge"){ var ch=G.chal;
      if(!isObj(ch)||!inIdx(ch.by,n)||!inIdx(ch.victim,n)||ch.by===ch.victim||!G.players[ch.victim].alive||!intIn(ch.n,0,20)||typeof ch.illegal!=="boolean"||!strOk(ch.v,12)||!intIn(ch.card,0,1000)) return "challenge";
    } else if(G.chal!==null) return "challenge";
    if(G.phase==="roulette"){ var ru=G.roul; if(!isObj(ru)||!inIdx(ru.victim,n)||!inIdx(ru.by,n)||!G.players[ru.victim].alive) return "roulette"; } else if(G.roul!==null) return "roulette";
    if(G.phase==="drawn"){ var dn=false; G.players[G.turn].hand.forEach(function(c){ if(c.id===G.drawnId) dn=true; }); if(!dn) return "card"; } else if(G.drawnId!==null) return "card";
    if(G.skill!==undefined&&G.skill!=="easy"&&G.skill!=="normal"&&G.skill!=="hard") return "skill";
    if(G.aiDone!==undefined&&typeof G.aiDone!=="boolean") return "brains";
    // the log (what the brains have not read yet) and the brains
    if(!Array.isArray(G.log)||G.log.length>320) return "log";
    for(i=0;i<G.log.length;i++){ var e=G.log[i]; if(!isObj(e)||!strOk(e.type,20)||(e.text!==undefined&&!strOk(e.text,400))||(e.p!==undefined&&e.p!==null&&!inIdx(e.p,n))||(e.n!==undefined&&!intIn(e.n,0,1000))) return "log"; }
    if(G.ai!==undefined){
      if(!isObj(G.ai)||G.ai.v!==1||!isObj(G.ai.b)) return "brains";
      var bk=Object.keys(G.ai.b); for(i=0;i<bk.length;i++){ if(!inIdx(+bk[i],n)||!unBrainOk(G.ai.b[bk[i]],+bk[i],n,G.log.length)) return "brains"; }
    }
    return "";
  }
};

var SC_STR={mode:{letter:1,keyword:1},listMode:{same:1,"new":1},startRule:{must:1,bonus:1},bonus:{none:1,"double":1,extra:1},strict:{exact:1,plurals:1,fuzzy:1},judge:{ref:1,vote:1,auto:1},cpuSkill:{easy:1,normal:1,hard:1}};
function scBrainOk(b,id,n){
  if(!isObj(b)||b.id!==id||!intIn(b.t,0,2)||!intIn(b.s,0,4294967295)||!isObj(b.k)||typeof b.mood!=="string"||!UN_MOOD[b.mood]||!numIn(b.B,-20,20)||!isObj(b.mem)) return false;
  if(!numIn(b.k.thr,0.69,1.41)||!numIn(b.k.rep,0.69,1.41)) return false;
  var mk=Object.keys(b.mem); if(mk.length>200) return false;
  for(var i=0;i<mk.length;i++){ if(mk[i].length>260) return false; var m=b.mem[mk[i]]; if(!isObj(m)) return false; var ak=Object.keys(m); if(ak.length>400) return false; for(var q=0;q<ak.length;q++) if(ak[q].length>200||!intIn(m[ak[q]],0,1e6)) return false; }
  return true;
}
function scAnswersOk(A,n,slots,per){
  if(!isObj(A)) return false; var ks=Object.keys(A); if(ks.length>n) return false;
  for(var i=0;i<ks.length;i++){ if(!inIdx(+ks[i],n)) return false; var rows=A[ks[i]]; if(!Array.isArray(rows)||rows.length!==slots) return false;
    for(var r=0;r<rows.length;r++){ if(!Array.isArray(rows[r])||rows[r].length!==per) return false; for(var k=0;k<per;k++) if(!strOk(rows[r][k],60)) return false; } }
  return true;
}
var scatter={
  gv:1,
  /* o = {cols, state: "write" | "scored", G: Scatter.Engine.serialize(G), hist}: a plain copy. The referee's rulings and the challenge votes of the round just scored are not kept (the scores and the round's answers are) */
  pack:function(o){
    var c=JSON.parse(JSON.stringify({cols:o.cols,state:o.state,G:o.G,hist:o.hist||[]}));
    if(c.G){ c.G.challenges={}; c.G.refRuling=null; c.G.refBusy=false; }
    return c;
  },
  unpack:function(sn){ return JSON.parse(JSON.stringify(sn)); },
  /* "round 2 of 3", "round 2 of 3 done", "tie-break round", "round 4, first to 25 points" */
  progress:function(sn){
    var G=sn&&sn.G, o=G&&G.o, r=Math.max(1,(G&&G.round)|0), done=sn&&sn.state==="scored"?" done":"";
    if(!o) return "round "+r;
    if(o.mode==="keyword") return "round "+r+done+", first to "+(o.target|0)+" points";
    return (r>(o.rounds|0)?"tie-break round":"round "+r+" of "+(o.rounds|0))+done;
  },
  note:"Scattergories is saved at the start and at the end of every round. If the TV is closed in the middle of a round, Continue plays that round again from its start: the same letter and categories, but the answers written so far are lost.",
  check:function(sn,env){
    var S=g.Scatter, E=S&&S.Engine, BK=g.ScatterBank; if(!E||!E.versionOpts||!E.defaultOpts||!E.LETTERS||!Array.isArray(BK)) return "Scattergories is not loaded";
    if(!isObj(sn)) return "bad";
    if(msBad(env)) return "time";
    if(!colsOk(sn.cols,SC_ORDER,2,8)) return "players";
    var cols=sn.cols, n=cols.length; if(!seatsMatch(cols,env)) return "players";
    if(sn.state!=="write"&&sn.state!=="scored") return "state";
    var G=sn.G; if(!isObj(G)) return "no game";
    var o=G.o, dflt=E.defaultOpts(), k, i; if(!isObj(o)) return "rules";
    for(k in dflt) if(typeof o[k]!==typeof dflt[k]) return "rules";
    for(k in o) if(!(k in dflt)&&!(k==="overrule"&&typeof o[k]==="boolean")) return "rules";   // overrule: the Party page's own house rule ("Players can overrule a ruling")
    for(k in SC_STR) if(!SC_STR[k][o[k]]) return "rules";
    if(!intIn(o.rounds,1,99)||!intIn(o.cats,1,24)||!intIn(o.timer,10,3600)||!intIn(o.answersPer,1,3)||!intIn(o.target,0,10000)) return "rules";
    if(env){   // the lobby settings (env.cfg.sc, which the host puts back) must give exactly these rules
      var cf=env.cfg&&env.cfg.sc; if(!isObj(cf)) return "rules";
      var vo=E.versionOpts(typeof cf.version==="string"?cf.version:"",isObj(cf.over)?cf.over:{});
      for(k in vo){ if(k==="cpuSkill") continue; if(vo[k]!==o[k]) return "rules"; }
    }
    if(!Array.isArray(G.players)||G.players.length!==n) return "players";
    for(i=0;i<n;i++){ var p=G.players[i];
      if(!isObj(p)||p.id!==i||!strOk(p.name,60)||!p.name||typeof p.human!=="boolean"||!intIn(p.score,-1e6,1e6)||!Array.isArray(p.roundScores)||p.roundScores.length>200) return "players";
      for(var q=0;q<p.roundScores.length;q++) if(p.roundScores[q]!==null&&!intIn(p.roundScores[q],-1e6,1e6)) return "players"; }
    if(G.over!==false||G.winners!==undefined&&G.winners!==null) return "finished";
    if(!intIn(G.round,1,9999)||!intIn(G.roundsDone,0,9999)||G.phase!==(sn.state==="write"?"write":"scored")) return "round";
    if(G.roundsDone!==(sn.state==="write"?G.round-1:G.round)) return "round";   // a round that is being written has not been counted yet; a scored one has
    if(typeof G.tiebreak!=="boolean"||G.star) return "round";
    if(G.first!==undefined&&!inIdx(G.first,n)) return "round";
    if(G.tieIds!==undefined&&G.tieIds!==null&&(!Array.isArray(G.tieIds)||G.tieIds.length>n||G.tieIds.some(function(x){ return !inIdx(x,n); }))) return "round";
    if(G.tieActive!==undefined&&G.tieActive!==null&&(!Array.isArray(G.tieActive)||G.tieActive.length<2||G.tieActive.length>n||G.tieActive.some(function(x){ return !inIdx(x,n); }))) return "round";
    if(G.tieRounds!==undefined&&!intIn(G.tieRounds,0,10)) return "round";
    // the letter (or the key word), the lines of the round and the categories they came from
    var ids={}; BK.forEach(function(x){ if(x&&typeof x.id==="string") ids[x.id]=1; });
    if(o.mode==="keyword"){ if(typeof G.keyword!=="string"||!/^[A-Z]{4,9}$/.test(G.keyword)||G.letter!==null) return "letter"; }
    else if(typeof G.letter!=="string"||E.LETTERS.indexOf(G.letter)<0||(G.keyword!==undefined&&G.keyword!==null)) return "letter";
    if(!Array.isArray(G.slots)||!G.slots.length||G.slots.length>24||!Array.isArray(G.slotBank)||G.slotBank.length!==G.slots.length) return "categories";
    if(o.mode==="keyword"&&G.slots.length!==G.keyword.length) return "categories";
    for(i=0;i<G.slots.length;i++){ var s=G.slots[i], want=o.mode==="keyword"?G.keyword.charAt(i):G.letter;
      if(!isObj(s)||!strOk(s.label,200)||s.letter!==want||s.idx!==i||(G.slotBank[i]!==null&&(typeof G.slotBank[i]!=="string"||!ids[G.slotBank[i]]))) return "categories"; }
    var lists=[G.usedLetters,G.usedCats,G.usedWords]; for(i=0;i<3;i++){ if(!Array.isArray(lists[i])||lists[i].length>1000) return "categories"; for(var z=0;z<lists[i].length;z++) if(!strOk(lists[i][z],40)) return "categories"; }
    if(G.usedLetters.some(function(l){ return E.LETTERS.indexOf(l)<0; })) return "categories";
    if(!Array.isArray(G.listIds)||G.listIds.length>24||G.listIds.some(function(x){ return typeof x!=="string"||!ids[x]; })||(G.catId!==null&&G.catId!==undefined&&(typeof G.catId!=="string"||!ids[G.catId]))) return "categories";
    // the answers of the round (blank at the start of the writing; the finished round's when it was scored) and its result
    if(!scAnswersOk(G.answers,n,G.slots.length,o.answersPer)) return "answers";
    if(sn.state==="scored"){
      var rs=G.result; if(!isObj(rs)||!Array.isArray(rs.entries)||rs.entries.length>2000||!isObj(rs.totals)) return "answers";
      for(i=0;i<rs.entries.length;i++){ var en=rs.entries[i];
        if(!isObj(en)||!inIdx(en.p,n)||!inIdx(en.slot,G.slots.length)||!inIdx(en.k,o.answersPer)||!strOk(en.raw,60)||(en.status!=="ok"&&en.status!=="blank"&&en.status!=="invalid"&&en.status!=="dup")||!intIn(en.pts,0,60)||(en.reason!==undefined&&!strOk(en.reason,300))) return "answers"; }
      var tk=Object.keys(rs.totals); if(tk.length>n) return "answers"; for(i=0;i<tk.length;i++) if(!inIdx(+tk[i],n)||!intIn(rs.totals[tk[i]],0,1000)) return "answers";
    }
    else if(G.result!==null&&G.result!==undefined) return "answers";
    // earlier rounds: what each player wrote, the points
    if(!Array.isArray(sn.hist)||sn.hist.length>40) return "history";
    for(i=0;i<sn.hist.length;i++){ var h=sn.hist[i];
      if(!isObj(h)||!intIn(h.round,1,9999)||(h.letter!==null&&!strOk(h.letter,2))||(h.keyword!==null&&!strOk(h.keyword,12))||!isObj(h.answers)||!isObj(h.pts)) return "history"; }
    if(G.ai!==undefined){
      if(!isObj(G.ai)||G.ai.v!==1||!isObj(G.ai.b)) return "brains";
      var bk=Object.keys(G.ai.b); for(i=0;i<bk.length;i++){ if(!inIdx(+bk[i],n)||!scBrainOk(G.ai.b[bk[i]],+bk[i],n)) return "brains"; }
    }
    return "";
  }
};

/* ---------------- brief 101: one save kit for the plugin games ----------------
   The plugin games whose engines have the same shape (newGame(opts, players, seed), check(G) = [] when sound, G = plain JSON data) share these pure save pieces; a plugin only says what is its own:
     var SAVE = PartySave.kit({id, title, key: the OLD private autosave's key ("" = it never had one), E: the engine, min, max: seats, eff(cfg, n): the rules the lobby settings give, defaults(), versionName(cfg),
                               loose: {option: 1}, the options the table itself decides at the start (who starts, the youngest), text(G): the words of the Continue line, extra(G, n, bad): its own checks (optional),
                               cfgOf(G, cfg): more lobby settings out of an old save (optional)});
     SAVE.pack(G) -> snap {v, G, h}: a plain copy with its fingerprint. SAVE.unpack(snap, n, cfg) -> {G}, or it THROWS: damaged, old, another game, another table, impossible (H.saveable turns a throw into
     "could not be loaded, so this is a new game"). SAVE.text(snap). SAVE.convertOld(old, colours) -> the host's saved-game record, or null. SAVE.adopt(): the old private autosave moves into the host's slot once.
   The fingerprint refuses a copy that was cut or changed in any way; the other checks refuse one that does not fit this version of the game. No DOM. War, Crazy 8s, Yahtzee and Egyptian War have their own older copies. */
function print32(t){ var h=2166136261, i; for(i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=(h+(h<<1)+(h<<4)+(h<<7)+(h<<8)+(h<<24))>>>0; } return h; }   // FNV-1a, 32 bits
function kindOf(x){ return x===null?"null":Array.isArray(x)?"array":typeof x; }
function kit(o){
  var KV=o.v||1, E=o.E, loose=o.loose||{};
  function bad(why){ throw new Error(o.title+" save refused: "+why); }
  function pack(G){ var t=JSON.stringify(G); return {v:KV,G:JSON.parse(t),h:print32(t)}; }
  function text(sn){ try{ return sn&&sn.G?String(o.text(sn.G)||""):""; }catch(e){ return ""; } }
  function unpack(sn,n,cfg){
    var G=null, i, k, t="";
    if(!sn||typeof sn!=="object"||Array.isArray(sn)) bad("no data");
    if(sn.v!==KV) bad("old format");
    if(!sn.G||typeof sn.G!=="object"||Array.isArray(sn.G)) bad("no game");
    try{ t=JSON.stringify(sn.G); G=JSON.parse(t); }catch(e){ bad("unreadable"); }
    if(sn.h!==print32(t)) bad("damaged");
    if(G.id!==o.id) bad("not a "+o.title+" game");
    if(G.v!==E.VER) bad("another version of the engine");
    if(G.over!==false) bad("a finished game");
    if(!isInt(n)||n<o.min||n>o.max||G.n!==n||!Array.isArray(G.players)||G.players.length!==n) bad("seats");
    if(!isObj(G.o)) bad("rules");
    // the rules the lobby settings give = the rules the saved game was played with (the ones the table decided itself only have to be of the same kind)
    var want=o.eff(cfg||o.defaults(),n), ks={}; for(k in want) ks[k]=1; for(k in G.o) ks[k]=1;
    for(k in ks){ if(loose[k]){ if(k in want&&k in G.o&&want[k]!==null&&kindOf(want[k])!==kindOf(G.o[k])||typeof G.o[k]==="string"&&G.o[k].length>24) bad("rules: "+k); continue; } if(JSON.stringify(want[k])!==JSON.stringify(G.o[k])) bad("rules differ: "+k); }
    // the shape: every field a fresh game of this table has is there, with the same kind of value (null in the fresh game, or null now = anything)
    var tp=[], T; for(i=0;i<n;i++) tp.push({name:"x",human:false,skill:null,color:null});
    try{ T=E.newGame(JSON.parse(JSON.stringify(G.o)),tp,1); }catch(e){ bad("rules"); }
    for(k in T){ if(T[k]===undefined) continue; if(!(k in G)) bad("missing "+k); if(T[k]!==null&&G[k]!==null&&kindOf(G[k])!==kindOf(T[k])) bad("wrong kind: "+k); }
    for(i=0;i<n;i++){ var p=G.players[i], q=T.players[0]; if(!isObj(p)) bad("player"); for(k in q){ if(q[k]===undefined) continue; if(!(k in p)) bad("player field "+k); if(q[k]!==null&&p[k]!==null&&kindOf(p[k])!==kindOf(q[k])) bad("player field kind "+k); } if(typeof p.name!=="string"||p.name.length>80||typeof p.human!=="boolean") bad("player"); }
    if(Array.isArray(G.log)&&G.log.length>400) bad("log");
    if(o.extra) o.extra(G,n,bad);
    var errs; try{ errs=E.check(G); }catch(e){ bad("unreadable: "+String(e&&e.message||e)); }
    if(errs&&errs.length) bad("does not add up: "+errs[0]);
    return {G:G};
  }
  /* an OLD private autosave {v, G, t} as the host's saved game, or null when it cannot be used */
  function convertOld(old,colors){
    try{
      if(!old||old.v!==(o.oldV||1)||!isObj(old.G)||old.G.id!==o.id||old.G.over||!Array.isArray(old.G.players)||!isObj(old.G.o)) return null;
      var G=old.G, n=G.players.length; if(n<o.min||n>o.max||G.n!==n||!colors||n>colors.length) return null;
      var cfg=o.defaults(), base=E.defaultOpts(), bo; cfg.version=G.o.version; cfg.over={}; bo=o.eff({version:G.o.version,over:{}},n);
      if("cpu" in cfg) cfg.cpu=G.players.some(function(p){ return p&&p.skill==="expert"; })?"expert":"skill";
      Object.keys(base).forEach(function(k){ if(k!=="version"&&!loose[k]&&k in G.o&&JSON.stringify(G.o[k])!==JSON.stringify(bo[k])) cfg.over[k]=G.o[k]; });   // only what differs from the Version's own rules
      if(o.cfgOf) o.cfgOf(G,cfg);
      var sn=pack(G); unpack(sn,n,cfg);
      var cs=G.players.map(function(p){ return p&&p.color; }), sc=cs.every(function(c,i){ return typeof c==="string"&&colors.indexOf(c)>=0&&cs.indexOf(c)===i; })?cs:colors.slice(0,n);   // the seats' own colours when they are the game's, else the first n
      var sk=G.players.map(function(p){ return p&&p.skill; }).filter(function(x){ return x==="easy"||x==="medium"||x==="normal"||x==="hard"; })[0]||"medium";
      return {ts:isNum(+old.t)&&+old.t>0?+old.t:Date.now(),gv:KV,title:o.title,vname:o.versionName(cfg),prog:text(sn),
        seats:G.players.map(function(p,i){ return {c:sc[i],name:String(p.name||"Player "+(i+1)),human:!!p.human}; }),cfg:{pg:cfg},speed:"medium",skill:sk==="medium"?"normal":sk,snap:sn};
    }catch(e){ return null; }
  }
  /* one Continue offer only: a game kept by the old private autosave moves into the host's slot the first time this game is picked after the update (when the host has none yet); the old key then goes.
     A move that fails (storage full), or a save that cannot be used, leaves the old key alone (nothing reads it any more) */
  function adopt(){
    try{
      var s=store(), PGm=g.PartyGames, ent=PGm&&PGm.get&&PGm.get(o.id), raw=null; if(!o.key||!s||!ent||!ent.colors) return false;
      try{ raw=s.getItem(o.key); }catch(e){ return false; }
      if(raw==null) return false;
      if(!peek(o.id)){ var old=null; try{ old=JSON.parse(raw); }catch(e){ old=null; } var env=convertOld(old,ent.colors); if(!env) return false; var r=put(o.id,env); if(!r||!r.ok) return false; }
      s.removeItem(o.key); return true;
    }catch(e){ return false; }
  }
  return {gv:KV,pack:pack,unpack:unpack,text:text,convertOld:convertOld,adopt:adopt,KEY:o.key||"",defaults:o.defaults,eff:o.eff};
}

var adapters={risk:risk,rummy500:rummy500,monopoly:monopoly,trouble:trouble,sorry:sorry,uno:uno,scatter:scatter};

g.PartySave={V:V,KEY:KEY,rescue:rescue,put:put,get:get,peek:peek,has:has,del:del,ago:ago,describe:describe,saver:saver,kit:kit,adapters:adapters,clone:clone,
  get lastWhy(){ return lastWhy; }, why:WHY};
if(typeof module!=="undefined"&&module.exports) module.exports=g.PartySave;
})(typeof window!=="undefined"?window:globalThis);
