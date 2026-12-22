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
  lastWhy=""; return {ok:true,bytes:txt.length};
}
function del(game){ var s=store(); if(!s) return; try{ s.removeItem(KEY+game); }catch(e){} }
/* the checks every save passes before anyone reads it (not the game's own: see adapters.<id>.check) */
function shape(game,o){
  if(!o||typeof o!=="object"||Array.isArray(o)) return "bad";
  if(o.v!==V) return "old";
  if(o.game!==game) return "other";
  if(typeof o.ts!=="number"||!isFinite(o.ts)) return "bad";
  if(!Array.isArray(o.seats)||o.seats.length<1||o.seats.length>12) return "bad";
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
function saver(game,build,opt){
  var gap=(opt&&opt.gap)||1500, last=0, timer=0, dirty=false, off=false, fails=0, why="", writes=0, st=(opt&&opt.timers)||{set:function(f,ms){ return setTimeout(f,ms); },clear:function(t){ clearTimeout(t); }};
  function write(){
    timer=0; dirty=false; if(off) return null;
    var env=null; try{ env=build(); }catch(e){ env=null; fails++; why="build"; return {ok:false,why:"build"}; }
    if(!env) return null;
    var r=put(game,env); last=Date.now();
    if(r.ok) writes++; else { fails++; why=r.why; }
    return r;
  }
  return {
    note:function(){ if(off) return; var d=Date.now()-last; if(d>=gap&&!timer){ write(); } else { dirty=true; if(!timer) timer=st.set(write,Math.max(50,gap-d)); } },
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

var adapters={risk:risk,rummy500:rummy500,monopoly:monopoly,trouble:trouble,sorry:sorry};

g.PartySave={V:V,KEY:KEY,put:put,get:get,peek:peek,has:has,del:del,ago:ago,describe:describe,saver:saver,adapters:adapters,clone:clone,
  get lastWhy(){ return lastWhy; }, why:WHY};
if(typeof module!=="undefined"&&module.exports) module.exports=g.PartySave;
})(typeof window!=="undefined"?window:globalThis);
