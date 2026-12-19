/* BINGO - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the seat's own cards and daubs, the numbers called so far (public), the pattern, the lock-outs and the scores. Nothing hidden is ever read
   (brain_test.js proves it: changing the other seats' cards, the bag order and the RNG never changes a decision).
   Bingo is a game of CHANCE: the cards and the order of the balls decide who is first, and no strategy changes the odds of a number being called. A computer seat therefore has nothing to search or
   count. Its skill is SPEED and ATTENTION only (RULES.md "Skills"), and that is all the four levels differ in:
     easy    misses a called number now and then (it hears it again only by chance on a later call), misses more with more cards, sometimes daubs a wrong square next to the right one,
             may shout Bingo a call or two after the card is full, and now and then shouts too soon (a false claim);
     medium  misses a number rarely, never daubs wrong, may claim one call late (1 time in 7), never claims falsely;
     hard    almost never misses a number (a missed one is noticed again very soon), claims on the call, works the card nearest to a full pattern first;
     expert  never misses a number, claims on the call, nearest card first, the fastest reaction times.
   The reaction time of every move is a number of milliseconds (Brain.rt) that the page uses to pace a computer seat and the tournament uses as a virtual clock; it is deterministic from the seat's seed.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): k = a fixed seed made from what the seat can see (never from G.rs), r = a stream for lines
   and pauses, t = a temperament (balanced / eager / dreamy: eager notices slightly more and reacts faster, dreamy the reverse), cd / tr = which claims it already saw complete / tried.
   Whether a number is noticed, whether a slip happens and how late a claim is are pure functions of (k, round, call index), so a game replays exactly and a saved game continues the same.
   Light learning across games in localStorage 'bg_ai_bingo' (versioned, bounded, try/catch: games, bingos, false claims); it never changes a decision. A brain never touches the game's G.rs. */
(function(g){
"use strict";
var BG=g.Bingo, E=BG&&BG.Engine, KEY="bg_ai_bingo", VER=1;
if(!E||BG.Brain) return;
var NOTE="Bingo is a game of chance, so the computer's skill is speed and attention. Easy misses numbers, daubs the wrong square now and then and may shout too soon. Medium rarely misses. Hard and Expert catch every number and shout the moment the card is full.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","eager","dreamy"];
/* miss = the chance a called number is not heard at first (per card), rn = the chance it is noticed again at each later call, card = the miss chance grows by this fraction for every card beyond the first,
   slip = a wrong daub per call, rash = a too-early claim per call (only when one number is missing), dly = cumulative chances of claiming 0, 1, 2 calls late, dm / cm = ms to daub / to claim */
var P0={
  easy:  {miss:0.12,rn:0.25,card:0.20,slip:0.015,rash:0.012,dly:[0.5,0.8,1],dm:800,cm:1500},
  medium:{miss:0.05,rn:0.45,card:0.12,slip:0,rash:0,dly:[0.85,1],dm:550,cm:1000},
  hard:  {miss:0.015,rn:0.75,card:0.06,slip:0,rash:0,dly:[1],dm:380,cm:650},
  expert:{miss:0,rn:1,card:0,slip:0,rash:0,dly:[1],dm:250,cm:380}
};
var TIER={easy:{K:0,nodes:0},medium:{K:0,nodes:0},hard:{K:0,nodes:0},expert:{K:0,nodes:0}};   // no search in this game: kept so a page can read TIER like the other games
var TUNE=null, scale=1, IDLE={idle:1};
function tune(o){ TUNE=o||null; }
function params(sk){ var p={}, k, base=P0[sk]; for(k in base) p[k]=base[k]; if(TUNE&&TUNE[sk]) for(k in TUNE[sk]) p[k]=TUNE[sk][k]; return p; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,idle:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }

/* ---------- the per-device table (cross-game learning, records only) ---------- */
function freshTable(){ return {v:VER,games:0,plays:[0,0,0],wins:[0,0,0],rec:{rounds:0,bingos:0,falses:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){ t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.wins[i]=Math.min(t.plays[i],Math.floor(num(d.wins&&d.wins[i],1e7))); }
    if(d.rec){ t.rec.rounds=Math.floor(num(d.rec.rounds,1e7)); t.rec.bingos=Math.floor(num(d.rec.bingos,1e7)); t.rec.falses=Math.floor(num(d.rec.falses,1e7)); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }

/* ---------- helpers ---------- */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
/* a pure random number in [0,1) from a seed and three small integers (never advances any stream) */
function hm(a,b,c,d){
  var h=(a^0x9e3779b9)>>>0;
  h=Math.imul(h^((b+0x7f4a7c15)|0),0x85ebca6b); h^=h>>>13;
  h=Math.imul(h^((c+0x165667b1)|0),0xc2b2ae35); h^=h>>>16;
  h=Math.imul(h^((d+0x27d4eb2f)|0),0x85ebca6b); h^=h>>>15;
  h=Math.imul(h,0xc2b2ae35); h^=h>>>16;
  return (h>>>0)/4294967296;
}
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    /* the seed is made from what this seat can see (its own cards), never from the game's RNG state G.rs */
    var sn=E.snapshot(G,s), h=hash(G.players[s].name+"|"+s+"|"+G.n+"|"+sn.round+"|"+sn.cards.map(function(c){ return c.join(","); }).join("/"));
    b=G.ai.b[s]={t:h%3,k:(h^0x9e3779b9)>>>0,r:(Math.imul(h,2654435761)+12345)>>>0,said:-9,rd:0,cd:{},tr:{}};
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}
function tmul(b,key){
  if(b.t===1) return key==="miss"?0.8:key==="rt"?0.9:key==="rash"?1.5:1;
  if(b.t===2) return key==="miss"?1.25:key==="rt"?1.15:key==="rash"?0.7:1;
  return 1;
}

/* ---------- what the snapshot tells (the only input) ---------- */
function marksOfSeat(sn,k){ var c=sn.cards[k], d=sn.dbs[k], m=new Array(c.length), i; for(i=0;i<c.length;i++) m[i]=c[i]===0?1:d[i]; return m; }
function callIndex(sn){ var ix=new Array(sn.M+1), i; for(i=0;i<=sn.M;i++) ix[i]=-1; for(i=0;i<sn.calls.length;i++) ix[sn.calls[i]]=i; return ix; }
/* the chance the seat misses call number ci on card k (per card), from its skill, the number of cards and its temperament */
function missChance(b,P,nc){ return clamp(P.miss*tmul(b,"miss")*(1+P.card*(nc-1)),0,0.7); }
/* is call ci noticed on card k by now (count calls were made)? pure and monotone in count: once noticed it stays noticed */
function noticed(b,P,sn,ci,k,count){
  if(P.miss<=0) return true;
  var pm=missChance(b,P,sn.cards.length), key=ci*8+k;
  if(hm(b.k,sn.round,key,1)>=pm) return true;
  for(var j=ci+1;j<count;j++) if(hm(b.k,sn.round,key,100+j)<P.rn) return true;
  return false;
}
/* a wrong daub next to the call (easy only): {k,i} or null; a pure function of the calls so far and the cards, so it is made once */
function slipOf(b,P,sn,ci,ix){
  if(!(P.slip>0)||hm(b.k,sn.round,ci,7)>=P.slip) return null;
  var nc=sn.cards.length, k=Math.floor(hm(b.k,sn.round,ci,8)*nc), card=sn.cards[k], col=E.colOf(sn.o,sn.calls[ci]), cand=[], i, v;
  if(k>=nc) k=nc-1;
  for(i=0;i<card.length;i++){ v=card[i]; if(v>0&&E.colOf(sn.o,v)===col&&(ix[v]<0||ix[v]>ci)) cand.push(i); }
  if(!cand.length) return null;
  return {k:k,i:cand[Math.floor(hm(b.k,sn.round,ci,9)*cand.length)]};
}
/* how many calls late this seat claims a card that has just filled up (0 = at once): a pure function of the seed */
function delayOf(b,P,sn,key){
  var u=hm(b.k,sn.round,key,11), i; for(i=0;i<P.dly.length;i++) if(u<P.dly[i]) return i;
  return P.dly.length-1;
}
/* the pattern was already complete before the last call (House late "last": a claim now is too late) */
function wasCompleteBefore(sn,k){
  if(!sn.calls.length) return false;
  var cs=new Array(sn.M+1), i; for(i=0;i<=sn.M;i++) cs[i]=0; for(i=0;i<sn.calls.length;i++) cs[sn.calls[i]]=1;
  return E.patternDone(sn.o,sn.pat,sn.cards[k],E.marksOf(sn.cards[k],cs,sn.last));
}
function newRound(b,sn){ if(b.rd!==sn.round){ b.rd=sn.round; b.cd={}; b.tr={}; } }

/* ---------- the move the engine needs from this seat (null = nothing to do now: poll again after the next call) ---------- */
function think1(G,s){
  var sn=E.snapshot(G,s);
  if(sn.me<0||sn.ph!=="play"||!sn.cards.length) return IDLE;
  var b=brainOf(G,s), sk=skillOf(G,s), P=params(sk), k, i, ci, v, cand=[], ix=callIndex(sn), count=sn.calls.length, nc=sn.cards.length;
  newRound(b,sn);
  /* 1. the cards this seat believes are full: its OWN daubs complete the pattern */
  var claims=[];
  for(k=0;k<nc;k++){
    var mk=marksOfSeat(sn,k);
    if(E.patternDone(sn.o,sn.pat,sn.cards[k],mk)){
      var key=sn.sg+":"+k; if(b.cd[key]==null) b.cd[key]=count;
      claims.push({k:k,key:key});
    }
  }
  if(sn.canClaim){
    for(i=0;i<claims.length;i++){
      var c=claims[i];
      if(count<b.cd[c.key]+delayOf(b,P,sn,sn.sg*16+c.k)) continue;
      if(b.tr[c.key]===count) continue;                                  // already tried on this call (a late claim stays refused until the next call)
      if((sk==="hard"||sk==="expert")&&sn.o.late==="last"&&wasCompleteBefore(sn,c.k)) continue;   // it knows it is too late
      b.tr[c.key]=count;
      return {t:"claim",s:s,card:c.k};
    }
  }
  /* 2. the daubs still to make: every called number on a card that this seat noticed and has not marked yet, and its slips */
  for(ci=0;ci<count;ci++){
    v=sn.calls[ci];
    for(k=0;k<nc;k++){
      var card=sn.cards[k], at=-1;
      for(i=0;i<card.length;i++) if(card[i]===v){ at=i; break; }
      if(at>=0&&!sn.dbs[k][at]&&noticed(b,P,sn,ci,k,count)) cand.push({ci:ci,k:k,i:at,pr:(sk==="hard"||sk==="expert")?sn.leftBy[k]:0});
    }
    var sl=slipOf(b,P,sn,ci,ix);
    if(sl&&!sn.dbs[sl.k][sl.i]) cand.push({ci:ci,k:sl.k,i:sl.i,pr:99});
  }
  if(cand.length){
    var best=cand[0];
    for(i=1;i<cand.length;i++){ var q=cand[i]; if(q.pr<best.pr||(q.pr===best.pr&&q.ci<best.ci)) best=q; }
    return {t:"daub",s:s,card:best.k,cell:best.i};
  }
  /* 3. a rash claim (easy only): one number short, and it shouts anyway */
  if(P.rash>0&&sn.canClaim&&count>0&&hm(b.k,sn.round,count,13)<P.rash*tmul(b,"rash")){
    var bk=-1, bl=99; for(k=0;k<nc;k++){ var l=E.patternLeft(sn.o,sn.pat,sn.cards[k],marksOfSeat(sn,k)); if(l===1&&l<bl){ bl=l; bk=k; } }
    if(bk>=0){ var rk=sn.sg+":"+bk; if(b.tr[rk]!==count){ b.tr[rk]=count; return {t:"claim",s:s,card:bk}; } }
  }
  return IDLE;
}
/* a move the engine accepts (the slips are daubs of uncalled numbers: not in legal(), but allowed) */
function accepted(G,s,m){
  if(!m) return false;
  if(m.t==="claim"){ return E.legal(G,s).some(function(x){ return x.t==="claim"&&x.card===m.card; }); }
  if(m.t==="daub"){ var c=G.cards[s]&&G.cards[s][m.card]; return !!c&&m.cell>=0&&m.cell<c.length&&c[m.cell]>0&&!G.db[s][m.card][m.cell]; }
  return false;
}
function decide(G,s){
  var r=timed(function(){ return think1(G,s); });
  if(r===IDLE){ stats.idle++; return null; }
  if(!r||!accepted(G,s,r)){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return r;
}
/* the move a computer seat would make with nothing to lose: a flawless plain player (the tournament's reference) */
function baseline(G,s){ return E.defaultMove(G,s,{plain:true}); }

/* ---------- time: how long this seat takes over a move (ms), deterministic ---------- */
function rt(G,s,m){
  var sk=skillOf(G,s), P=params(sk), b=brainOf(G,s), base=(m&&m.t==="claim")?P.cm:P.dm;
  var u=hm(b.k,G.round,G.calls.length*16+(m&&m.card||0),(m&&m.t==="claim"?5000:0)+(m&&m.cell||0));
  return Math.round(base*tmul(b,"rt")*(0.75+0.5*u)*scale);
}
/* a pause factor before this computer plays (x the page's Game-speed delay) */
function think(G,s){ var b=brainOf(G,s); return 0.8+rnd(b)*0.35; }
/* a raw probe for a page's calibrate(): there is nothing to search, so it times one decision */
function search(G,opt){ var t=now(), s=(opt&&opt.s!=null)?opt.s:0, m=null; try{ m=decide(G,s); }catch(e){} return {nodes:1,depth:0,full:true,ms:now()-t,move:m}; }

var LINES={
  bingo:[["Bingo! I have a line!","Bingo!","That's a Bingo!"],["BINGO! Check my card!","Yes! Bingo!","Got it, Bingo!"],["Bingo, I believe.","I think that is Bingo.","Bingo, if you please."]],
  oops:[["Oops, too soon!","Oh, that was not a Bingo.","My mistake."],["Argh, I jumped the gun!","Too eager!","Whoops!"],["I shouldn't have said that.","A little early, it seems.","Never mind."]],
  late:[["Oh, too late.","I was a call behind.","A call too slow."],["Ugh, a call late!","Too slow!","So close!"],["Not on the last number, then.","Too late, I see.","Noted."]],
  near:[["One more to go.","Just one number missing.","Almost there."],["One away! Come on!","One more, one more!","So close!"],["I need just one.","One to go.","Nearly there."]],
  lose:[["Well done.","Good Bingo.","Congratulations."],["Next time!","Ugh, I was close!","Argh!"],["Fair enough.","Nicely done.","You were quicker."]],
  match:[["Good game, everyone!","I won the series!","What a game!"],["Champion!","That's the series!","Too good!"],["Thank you, all.","The series is mine.","A pleasant game."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, win=null, fc=null, late=null, over=null, call=null, s, b;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.k==="win"&&!win) win=e; else if(e.k==="falseclaim"&&!fc) fc=e; else if(e.k==="claim"&&e.ok===false&&e.why==="late"&&!late) late=e; else if(e.k==="over") over=e; else if(e.k==="call") call=e; }
    if(over&&over.winner>=0){ if(isCpu(G,over.winner)) return {s:over.winner,text:line(G,over.winner,"match")}; return null; }
    if(win){
      if(isCpu(G,win.s)){ b=brainOf(G,win.s); b.said=G.seq; return {s:win.s,text:line(G,win.s,"bingo")}; }
      for(s=0;s<G.n;s++) if(s!==win.s&&isCpu(G,s)&&rnd(brainOf(G,s))<0.4) return {s:s,text:line(G,s,"lose")};
      return null;
    }
    if(fc&&isCpu(G,fc.s)){ b=brainOf(G,fc.s); if(G.seq-b.said>=2){ b.said=G.seq; return {s:fc.s,text:line(G,fc.s,"oops")}; } }
    if(late&&isCpu(G,late.s)){ b=brainOf(G,late.s); if(G.seq-b.said>=2){ b.said=G.seq; return {s:late.s,text:line(G,late.s,"late")}; } }
    if(call&&G.ph==="play"){
      for(s=0;s<G.n;s++){
        if(!isCpu(G,s)) continue; b=brainOf(G,s); if(G.seq-b.said<12) continue;
        var near=false; for(i=0;i<G.cards[s].length;i++) if(E.cardLeft(G,s,i)===1) near=true;
        if(near&&rnd(b)<0.12){ b.said=G.seq; return {s:s,text:line(G,s,"near")}; }
      }
    }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable(), s;
    for(s=0;s<G.n;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winners.indexOf(s)>=0) t.wins[b.t]++;
      t.rec.bingos+=G.players[s].st.wins; t.rec.falses+=G.players[s].st.falses; t.rec.rounds+=G.players[s].st.rounds;
    }
    t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,rounds:t.rec.rounds,bingos:t.rec.bingos,falses:t.rec.falses}; }
function hasDecisions(){ return true; }

BG.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,PARAMS:P0,KEY:KEY,LINES:LINES,stats:stats,
  decide:decide,baseline:baseline,rt:rt,think:think,search:search,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,tune:tune,params:params,
  readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  _noticed:noticed,_slipOf:slipOf,_delayOf:delayOf,_hm:hm,_missChance:missChance};
if(typeof module!=="undefined"&&module.exports) module.exports=BG.Brain;
})(typeof window!=="undefined"?window:globalThis);
