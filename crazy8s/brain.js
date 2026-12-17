/* CRAZY EIGHTS - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the seat's own hand, the discard pile, how many cards each other seat holds, the stock size and the public
   history of the round (G.hx: every play, every draw with the suit and rank the drawer could not follow, penalty cards, passes). Nothing hidden is ever read
   (tests/tournament.js proves it: changing the other hands, the stock order and the RNG never changes a decision).
   Skills differ in KNOWLEDGE and depth (RULES.md section 8):
     easy    a random card that plays, with a slight greed for dumping dear cards; an 8 only when nothing else plays (or 1 time in 4); a random suit
             among the suits it holds; draws only when it must; no memory.
     medium  plain heuristics from its own hand: dump the dearest card, hold 8s until late (or until an opponent is down to two cards), name the suit it
             holds most of, prefer the suit the next player just failed to follow, answer a Two with a Two. No counting.
     hard    medium + card counting (every card seen on the pile and in its hand is gone from the pool: the chance the next player holds a playable
             card is a hypergeometric number, tilted by the suits that player failed to follow) + a determinized look-ahead: it deals the unseen cards
             at random among the other hands (honouring what the public history says they cannot hold), plays each candidate and lets the table play on
             for about three laps by a fast policy, and values the position (cards held, points held); it may also choose to draw when that looks better.
     expert  determinization Monte Carlo: many more sampled deals, every candidate played to the END of the round by the fast policy, the value is going out
             first (and the points difference), common random streams for all candidates, a node budget (actions simulated), never the clock, so a seed replays exactly.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved),
   a mood from the card counts (an opponent about to go out makes it bold: it dumps its 8s), an opponent model (per seat: forced draws, 8s played; it
   tilts the sampled deals), light learning across games in localStorage 'bg_ai_crazy8s' (versioned, bounded, try/catch: which temperament wins on this
   device and the 8-holding margin), a sanity filter (never an illegal move, never a voluntary draw with nothing to gain) and short lines.
   Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var C8=g.Crazy8s, E=C8&&C8.Engine, KEY="bg_ai_crazy8s", VER=1;
if(!E||C8.Brain) return;
var NOTE="Crazy Eights is a game of tempo and 8s. Easy plays almost any card that fits. Medium dumps dear cards and keeps its 8s. Hard counts the cards and looks one lap ahead. Expert plays out hundreds of imagined deals before it moves.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* K = sampled deals, nodes = simulated actions per decision (a budget, never a clock) */
var TIER={easy:{K:0,nodes:0},medium:{K:0,nodes:0},hard:{K:60,nodes:24000},expert:{K:400,nodes:120000}};
var scale=1;
var TUNE=null;
function tune(o){ TUNE=o||null; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",filtered:0,nodes:0,worlds:0,fallback:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }

/* ---------- the per-device table (cross-game learning) ---------- */
function freshTable(){ return {v:VER,games:0,plays:[0,0,0],wins:[0,0,0],hold:0.5,rec:{rounds:0,longest:0,biggest:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){ t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.wins[i]=Math.min(t.plays[i],Math.floor(num(d.wins&&d.wins[i],1e7))); }
    var h=+d.hold; t.hold=isFinite(h)?clamp(h,0.2,0.8):0.5;
    if(d.rec){ t.rec.rounds=Math.floor(num(d.rec.rounds,1e7)); t.rec.longest=Math.floor(num(d.rec.longest,1e4)); t.rec.biggest=Math.floor(num(d.rec.biggest,1e5)); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }

/* ---------- helpers ---------- */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function rfOf(b){ return function(){ return rnd(b); }; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    /* the seed is made from what this seat can see (its own hand, the pile, the table), never from the game's RNG state G.rs */
    var sn=E.snapshot(G,s), t=readTable(), h=hash(G.players[s].name+"|"+s+"|"+G.n+"|"+sn.round+"|"+sn.hand.join(",")+"|"+sn.pile.join(",")+"|"+sn.dealer);
    var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];
    var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
    b=G.ai.b[s]={t:k,r:(h^0x9e3779b9)>>>0,mood:"balanced",said:-9,hold:t.hold,om:{}};
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}
function mod(a,n){ return ((a%n)+n)%n; }
function rank(c){ return E.rank(c); }
function suitOf(c){ return E.suitIx(c); }
function pts(c){ return E.points(c); }

/* ---------- what the snapshot tells (the only input) ---------- */
/* the cards this seat cannot see: not in its hand, not on the discard pile (they are in the stock or in the other hands) */
function unseenOf(snap){
  var mark=new Uint8Array(54*snap.nd), i, k, out=[];
  for(i=0;i<snap.hand.length;i++) mark[snap.hand[i]]=1;
  for(i=0;i<snap.pile.length;i++) mark[snap.pile[i]]=1;
  for(k=0;k<snap.nd;k++) for(i=0;i<52;i++) if(!mark[k*54+i]) out.push(k*54+i);
  return out;
}
function violates(c,r){ return suitOf(c)===r.x||rank(c)===r.r||rank(c)===8; }
/* per seat: the cards it was known to lack at some moment (a forced draw: no card of the suit, no card of the rank, no 8) and how many cards it took since */
function lackModel(snap){
  var n=snap.n, rec=[], s, i, e, prev=null, R, j;
  for(s=0;s<n;s++) rec.push([]);
  for(i=0;i<snap.hx.length;i++){
    e=snap.hx[i]; R=rec[e.s];
    if(e.k==="d"){
      var chain=prev&&prev.k==="d"&&prev.s===e.s&&prev.f===1&&prev.sx===e.sx&&prev.r===e.r;
      if(e.f===1&&!chain) R.push({x:e.sx,r:e.r,m:0});
      for(j=0;j<R.length;j++) R[j].m++;
    } else if(e.k==="x"){ for(j=0;j<R.length;j++) R[j].m+=e.n; }
    else if(e.k==="p"){ rec[e.s]=R.filter(function(r){ return !violates(e.c,r); }); }
    prev=e;
  }
  return rec;
}
/* the weight of card c in seat s's hand (1 = no objection): the public history says it could only be a card taken since */
function lackWeight(rec,c,cnt){
  var w=1, j, r;
  for(j=0;j<rec.length;j++){ r=rec[j]; if(violates(c,r)) w*=Math.min(1,r.m/Math.max(1,cnt)); }
  return w<0.02?0.02:w;
}
function nextSeat(snap){ return mod(snap.cur+snap.dir,snap.n); }

/* ---------- a sampled deal (a determinization) of everything this seat cannot see ---------- */
function sampleWorld(snap,unseen,lack,om,rf){
  var n=snap.n, me=snap.me, pool=unseen.slice(), i, j, s, h=[], order=[], need, w, tot, x, k, any=false;
  for(i=pool.length-1;i>0;i--){ j=Math.floor(rf()*(i+1)); x=pool[i]; pool[i]=pool[j]; pool[j]=x; }
  for(s=0;s<n;s++){ h.push(s===me?snap.hand.slice():[]); if(s!==me){ order.push(s); if(lack[s].length||(om&&om[s]&&om[s].dec>=0)) any=true; } }
  for(i=order.length-1;i>0;i--){ j=Math.floor(rf()*(i+1)); x=order[i]; order[i]=order[j]; order[j]=x; }
  for(i=0;i<order.length;i++){
    s=order[i]; need=snap.players[s].count;
    if(!any||(!lack[s].length&&!(om&&om[s]&&om[s].dec>=0))){ for(k=0;k<need&&pool.length;k++) h[s].push(pool.pop()); continue; }
    for(k=0;k<need&&pool.length;k++){
      tot=0; var ws=new Array(pool.length);
      for(j=0;j<pool.length;j++){ w=lackWeight(lack[s],pool[j],need); if(om&&om[s]&&om[s].dec>=0&&suitOf(pool[j])===om[s].dec&&rank(pool[j])!==8) w*=1.3; ws[j]=w; tot+=w; }
      x=rf()*tot; for(j=0;j<pool.length-1;j++){ x-=ws[j]; if(x<=0) break; }
      h[s].push(pool[j]); pool[j]=pool[pool.length-1]; pool.pop();
    }
  }
  var stock=pool.slice(0,snap.stockN);
  var W={v:1,id:"crazy8s",o:JSON.parse(JSON.stringify(snap.o)),n:n,rs:(rf()*4294967296)>>>0,nd:snap.nd,total:snap.total,per:snap.per,
    players:snap.players.map(function(p){ return {name:p.name,human:p.human,skill:p.skill,color:null,st:JSON.parse(JSON.stringify(p.st))}; }),
    h:h,stock:stock,pile:snap.pile.slice(),sx:snap.sx,dir:snap.dir,cur:snap.cur,first:snap.firstSeat,ph:snap.ph,dn:snap.dn,vol:snap.vol,dc:snap.dc,pend:snap.pend,bur:0,turns:snap.turns,
    dealer:snap.dealer,nx:snap.dealer,round:snap.round,tot:snap.tot.slice(),rd:null,rw:-1,fp:null,fp0:null,over:false,winner:-1,winners:[],why:"",hx:[],log:[],ai:null,nolog:true};
  return W;
}

/* ---------- a fast plain policy (rollouts, the look-ahead's table, the baseline's natural habit) ---------- */
function suitCounts(h,skip){ var c=[0,0,0,0], i; for(i=0;i<h.length;i++) if(h[i]!==skip&&rank(h[i])!==8) c[suitOf(h[i])]++; return c; }
function bestSuit(cnt,prefer){ var b=prefer, i; for(i=0;i<4;i++) if(cnt[i]>cnt[b]) b=i; return b; }
function rollMove(W,s,rf){
  if(W.ph==="name") return {t:"name",s:s,x:bestSuit(suitCounts(W.h[s],-1),W.sx)};
  var h=W.h[s], pl=E.playsNow(W,s), i, c, r, v, best=-1, bv=-1e9, cnt;
  if(pl.length){
    cnt=suitCounts(h,-1);
    for(i=0;i<pl.length;i++){
      c=pl[i]; r=rank(c);
      if(h.length===1){ best=c; break; }
      v=r===8?-40:(r===2&&W.pend>0)?200:pts(c)*1.2+cnt[suitOf(c)]*1.5+rf()*4;
      if(v>bv){ bv=v; best=c; }
    }
    if(rank(best)===8){ cnt=suitCounts(h,best); return {t:"play",s:s,c:best,x:bestSuit(cnt,W.sx)}; }
    return {t:"play",s:s,c:best};
  }
  if(E.drawOK(W,s)) return {t:"draw",s:s};
  return {t:"pass",s:s};
}
/* play the round out from W; returns the actions used */
function rollout(W,rf,limit){
  var used=0, s, m, r;
  while((W.ph==="play"||W.ph==="name")&&used<limit){
    s=W.ph==="name"?W.dealer:W.cur; m=rollMove(W,s,rf); r=E.apply(W,m); if(!r.ok) break; used++;
  }
  return used;
}
/* the value of a position for seat me, in [-1, 1]: when the round is over, 0.65 for going out first (or -0.65 for not) plus 0.35 for the points difference;
   else an estimate from the card counts (the fewest cards among the others against mine, whose move it is) and the points held */
function valueOf(W,me){
  var n=W.n, s, mn=99, ov=0, mv, hv=function(q){ var t=0, h=W.h[q], i; for(i=0;i<h.length;i++) t+=pts(h[i]); return t; };
  if(W.rd){
    var p=W.rd.pts, sum=0, w=W.rd.winners, win; for(s=0;s<n;s++) if(s!==me) sum+=p[s];
    win=w.indexOf(me)>=0?(w.length===1?1:0.3):-1;
    var pd=(W.o.scoring==="winner"?(p[me]-sum/(n-1)):(sum/(n-1)-p[me]))/60;
    return 0.65*win+0.35*clamp(pd,-1,1);
  }
  for(s=0;s<n;s++) if(s!==me){ if(W.h[s].length<mn) mn=W.h[s].length; ov+=hv(s); }
  ov/=(n-1); mv=hv(me);
  return 0.65*Math.tanh(0.3*(mn-W.h[me].length+(W.cur===me?0.5:-0.5)))+0.35*clamp((ov-mv)/100,-1,1);
}

/* ---------- the situation: mood from the card counts ---------- */
function readMood(snap,b){
  var mine=snap.hand.length, mn=99, s;
  for(s=0;s<snap.n;s++) if(s!==snap.me&&snap.players[s].count<mn) mn=snap.players[s].count;
  b.mood=(mn<=2&&mine>=3)?"bold":(mine<=2&&mn>=4)?"reserved":"balanced";
  return b.mood;
}
/* the opponent model: per seat, forced draws and 8s played (and the suit it named last: its probable long suit) */
function oppModel(snap,b){
  var om={}, i, e, s;
  for(s=0;s<snap.n;s++) if(s!==snap.me) om[s]={draws:0,eights:0,plays:0,dec:-1};
  for(i=0;i<snap.hx.length;i++){
    e=snap.hx[i]; if(!om[e.s]) continue;
    if(e.k==="d"&&e.f===1) om[e.s].draws++;
    else if(e.k==="p"){ om[e.s].plays++; if(e.x>=0){ om[e.s].eights++; om[e.s].dec=e.x; } else om[e.s].dec=-1; }
  }
  b.om=om; return om;
}

/* ---------- the context of one decision ---------- */
function context(snap,b,skill){
  var me=snap.me, hand=snap.hand, n=snap.n, ctx={snap:snap,me:me,hand:hand,skill:skill};
  ctx.cnt=suitCounts(hand,-1); ctx.eights=0; ctx.byRank={};
  hand.forEach(function(c){ if(rank(c)===8) ctx.eights++; ctx.byRank[rank(c)]=(ctx.byRank[rank(c)]||0)+1; });
  ctx.next=nextSeat(snap); ctx.nextCount=snap.players[ctx.next].count;
  var mn=99, s; for(s=0;s<n;s++) if(s!==me&&snap.players[s].count<mn) mn=snap.players[s].count;
  ctx.minOpp=mn;
  ctx.mood=readMood(snap,b);
  ctx.t=b.t;
  if(skill==="hard"||skill==="expert"){
    ctx.unseen=unseenOf(snap); ctx.lack=lackModel(snap); ctx.U=ctx.unseen.length;
    ctx.us=[0,0,0,0]; ctx.ur={}; ctx.u8=0;
    ctx.unseen.forEach(function(c){ var r=rank(c); ctx.us[suitOf(c)]++; ctx.ur[r]=(ctx.ur[r]||0)+1; if(r===8) ctx.u8++; });
  } else { ctx.lack=null; }
  return ctx;
}
/* the chance that the next player has a card to play on top of c (naming suit x if c is an 8) */
function pFollow(ctx,c,x){
  var snap=ctx.snap, S=rank(c)===8?x:suitOf(c), k=ctx.nextCount, A, none, i, U;
  if(ctx.unseen){
    U=ctx.U; A=ctx.us[S]+(rank(c)===8?0:(ctx.ur[rank(c)]||0)-(0))+ctx.u8;
    /* the suit and the rank overlap in one card (c's own suit and rank): the cards of suit S with c's rank are counted twice */
    if(rank(c)!==8){ var dup=0; ctx.unseen.forEach(function(q){ if(suitOf(q)===S&&rank(q)===rank(c)) dup++; }); A-=dup; }
    if(snap.o.version==="power"&&snap.pend>0) A=ctx.ur[2]||0;
    if(k>=U) return A>0?1:0;
    none=1; for(i=0;i<k;i++){ none*=Math.max(0,(U-A-i))/Math.max(1,(U-i)); if(none<=1e-9){ none=0; break; } }
    /* the next player failed to follow this suit not long ago: its cards of this suit can only be the ones it drew since */
    var R=ctx.lack[ctx.next], j;
    for(j=0;j<R.length;j++) if(R[j].x===S){ var f=Math.min(1,R[j].m/Math.max(1,k)); none=1-(1-none)*(0.5+0.5*f); }
    return 1-none;
  }
  /* medium: no counting, a crude guess from the table position */
  var lk=lastFail(ctx,S);
  return lk?0.35:0.75;
}
/* did the next player just fail to follow suit S (a forced draw on S within the last laps)? */
function lastFail(ctx,S){
  var hx=ctx.snap.hx, i, c=0;
  for(i=hx.length-1;i>=0&&c<ctx.snap.n*2;i--,c++){ var e=hx[i]; if(e.k==="d"&&e.s===ctx.next&&e.f===1&&e.sx===S) return true; }
  return false;
}
function twoOdds(ctx){ if(!ctx.unseen) return 0.4; var t=ctx.ur[2]||0, k=ctx.nextCount, U=ctx.U, none=1, i; for(i=0;i<k;i++) none*=Math.max(0,(U-t-i))/Math.max(1,(U-i)); return 1-none; }

/* ---------- the heuristic score of a play (higher = better) ---------- */
function weights(ctx,b){
  var tt=ctx.t, mood=ctx.mood, w={dump:0.5,force:7,flex:2.2,hold:50,danger:16,out:1e5,qskip:5,two:7,ace:1};
  if(tt===1){ w.hold*=0.65; w.force*=1.2; } else if(tt===2){ w.hold*=1.3; w.force*=0.9; }
  if(mood==="bold") w.hold*=0.3; else if(mood==="reserved") w.hold*=1.4;
  w.hold*=(b.hold/0.5);
  if(ctx.skill==="medium"){ w.force*=0.8; }
  if(TUNE) for(var k in TUNE) w[k]*=TUNE[k];
  return w;
}
function scorePlay(ctx,b,w,c,x){
  var snap=ctx.snap, hand=ctx.hand, r=rank(c), pw=snap.o.version==="power", S=r===8?x:suitOf(c), sc=0, i, h2;
  if(hand.length===1) return w.out;
  var rest=0, matchNext=0;
  for(i=0;i<hand.length;i++){ var q=hand[i]; if(q===c) continue; rest+=pts(q); if(rank(q)===8||suitOf(q)===S||(r!==8&&rank(q)===r)) matchNext++; }
  sc+=pts(c)*w.dump*(r===8?0.35:1);                  // dump dear cards (an 8 is dear to keep: it is wild)
  sc+=w.flex*Math.min(matchNext,3);                  // a card of mine will play again
  var pf=pFollow(ctx,c,x); sc+=w.force*(1-pf);       // the next player cannot follow: it draws
  if(r===8){
    var danger=ctx.minOpp<=2?w.danger:ctx.minOpp<=3?w.danger*0.4:0;
    var keep=w.hold*(hand.length<=2?0.1:hand.length<=3?0.5:1);
    sc-=keep; sc+=danger;
    if(ctx.cnt[x]>0) sc+=1.5*ctx.cnt[x];             // name the suit I hold
  } else sc+=0.6*ctx.cnt[suitOf(c)];                 // keep my long suits alive
  if(pw){
    var nm=snap.n;
    if(r===12){ sc+=w.qskip*(nm===2?1.6:1); }
    else if(r===2){ sc+=w.two*(1-(snap.o.stack?twoOdds(ctx):0)*0.7)+(snap.pend>0?6:0); }
    else if(r===14){ sc+=(nm===2?0:w.ace*1.5); }
  }
  return sc;
}
/* the whole table of candidates for one decision: [{m, h}] */
function candidates(ctx,b,w,legal){
  var out=[], snap=ctx.snap, i, m, seen8={}, seenKey={};
  for(i=0;i<legal.length;i++){
    m=legal[i];
    if(m.t==="play"){
      var r=rank(m.c), key=r===8?"8/"+m.x:(r+"/"+suitOf(m.c)); if(seenKey[key]) continue; seenKey[key]=1;   // equal cards (second deck) and equal 8s are the same move
      out.push({m:m,h:scorePlay(ctx,b,w,m.c,m.x)});
    } else if(m.t==="draw"){
      out.push({m:m,h:drawScore(ctx,b,w,legal)});
    } else if(m.t==="pass"){ out.push({m:m,h:-50}); }
    else out.push({m:m,h:0});
  }
  return out;
}
/* a voluntary draw: easy and medium never; hard and expert let the look-ahead judge it (it keeps an 8 for later, or looks for a better card) */
function drawScore(ctx,b,w,legal){
  var plays=legal.filter(function(m){ return m.t==="play"; });
  if(!plays.length) return 0;                                      // forced
  if(ctx.skill==="easy"||ctx.skill==="medium") return -1e6;
  return -3;
}
function bestSuitFor(ctx){ return bestSuit(ctx.cnt,ctx.snap.sx); }

/* ---------- decisions ---------- */
function decideEasy(ctx,b,legal){
  var rf=rfOf(b), plays=legal.filter(function(m){ return m.t==="play"; }), non8=plays.filter(function(m){ return rank(m.c)!==8; });
  if(plays.length){
    var pool=non8.length&&rf()>0.25?non8:plays, tot=0, ws=pool.map(function(m){ var wv=1+pts(m.c)/12; tot+=wv; return wv; }), x=rf()*tot, i;
    for(i=0;i<pool.length-1;i++){ x-=ws[i]; if(x<=0) break; }
    var m=pool[i];
    if(rank(m.c)===8){ var held=[]; for(var s=0;s<4;s++) if(ctx.cnt[s]>0) held.push(s); var sx=held.length?held[Math.floor(rf()*held.length)]:Math.floor(rf()*4); return {t:"play",s:ctx.me,c:m.c,x:sx}; }
    return m.x!=null?{t:"play",s:ctx.me,c:m.c,x:m.x}:{t:"play",s:ctx.me,c:m.c};
  }
  var d=legal.filter(function(m){ return m.t==="draw"; })[0]; if(d) return d;
  return legal[0];
}
function decideHeur(ctx,b,legal){
  var w=weights(ctx,b), cand=candidates(ctx,b,w,legal), best=null, i;
  for(i=0;i<cand.length;i++){ cand[i].v=cand[i].h; if(!best||cand[i].v>best.v) best=cand[i]; }
  return best?best.m:legal[0];
}
/* the shared Monte Carlo: sampled deals of what this seat cannot see; each candidate is played in each deal (a common random stream), the table then plays on by the fast
   policy for depth actions (depth 0 = to the end of the round), and the position is valued. Returns the mean value of each candidate. */
function monteCarlo(ctx,cand,b,budget,depth,maxWorlds){
  var snap=ctx.snap, rf=rfOf(b), om=oppModel(snap,b), used=0, sum=new Array(cand.length), cntk=0, i, k, W, C, r, seed, rf2;
  for(i=0;i<cand.length;i++) sum[i]=0;
  for(k=0;(used<budget||k<2)&&k<maxWorlds;k++){
    W=sampleWorld(snap,ctx.unseen,ctx.lack,om,rf); stats.worlds++; cntk++;
    seed=Math.floor(rf()*1e9);
    for(i=0;i<cand.length;i++){
      C=E.clone(W); rf2=L(seed); r=E.apply(C,cand[i].m); used++;
      if(!r.ok){ sum[i]-=1; continue; }
      if(C.ph==="play"||C.ph==="name") used+=rollout(C,rf2,depth>0?depth:400);
      sum[i]+=valueOf(C,snap.me);
    }
  }
  stats.nodes+=used;
  for(i=0;i<cand.length;i++) sum[i]/=Math.max(1,cntk);
  return sum;
}
function pickBest(cand,sum,hw){
  var bi=0, bv=-1e18, i, v;
  for(i=0;i<cand.length;i++){ v=sum[i]*10+cand[i].h*hw; cand[i].v=v; if(v>bv){ bv=v; bi=i; } }
  return cand[bi].m;
}
/* hard: the heuristic and card counting set the candidates and the tie-break; sampled deals played a few actions ahead (about three laps) decide */
function decideHard(ctx,b,legal,T){
  var snap=ctx.snap, w=weights(ctx,b), cand=candidates(ctx,b,w,legal).filter(function(c){ return c.h>-1e5; });
  if(cand.length<=1) return cand.length?cand[0].m:legal[0];
  var outs=cand.filter(function(c){ return c.h>=w.out; }); if(outs.length) return outs[0].m;
  var sum=monteCarlo(ctx,cand,b,Math.round(T.nodes*scale),3*snap.n+4,Math.max(3,Math.round(T.K*scale)));
  return pickBest(cand,sum,0.05);
}
function L(seed){ var a=seed>>>0; return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
/* expert: determinization Monte Carlo, every candidate played to the end of the round in many sampled deals */
function decideExpert(ctx,b,legal,T){
  var snap=ctx.snap, w=weights(ctx,b), all=candidates(ctx,b,w,legal), cand=all.filter(function(c){ return c.h>-1e5; });
  if(cand.length<=1) return cand.length?cand[0].m:legal[0];
  var out=cand.filter(function(c){ return c.h>=w.out; }); if(out.length) return out[0].m;
  /* prune: an 8 is tried with its two best suits only */
  var keep=[], n8=0;
  cand.sort(function(a,c2){ return c2.h-a.h; });
  cand.forEach(function(c){ if(c.m.t==="play"&&rank(c.m.c)===8){ n8++; if(n8>2) return; } keep.push(c); });
  var sum=monteCarlo(ctx,keep,b,Math.round(T.nodes*scale),0,T.K>0?Math.round(T.K*scale):400);
  return pickBest(keep,sum,0.01);
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s){
  var r=timed(function(){
    var snap=E.snapshot(G,s), legal=snap.legal;
    if(!legal.length) return null;
    if(legal.length===1) return legal[0];
    var f=legal[0];
    if(f.t==="deal") return f;
    var b=brainOf(G,s), skill=skillOf(G,s);
    var ctx=context(snap,b,skill);
    if(f.t==="name"){ var xs=bestSuitFor(ctx); return {t:"name",s:s,x:xs}; }
    if(skill==="easy") return decideEasy(ctx,b,legal);
    if(skill==="medium") return decideHeur(ctx,b,legal);
    if(skill==="hard") return decideHard(ctx,b,legal,TIER.hard);
    return decideExpert(ctx,b,legal,TIER.expert);
  });
  var L2=E.legal(G,s);
  if(!r||!L2.some(function(x){ return x.t===r.t&&x.c===r.c&&x.x===r.x; })){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return r;
}

/* ---------- the baseline (tournament only): a random legal move that plays when it can ---------- */
function baseline(G,s,rf){
  var L2=E.legal(G,s); if(!L2.length) return null;
  var nz=L2.filter(function(m){ return m.t!=="pass"&&m.t!=="draw"; }), P=nz.length?nz:L2;
  return P[Math.floor((rf?rf():rnd(brainOf(G,s)))*P.length)];
}

/* ---------- pacing and talk ---------- */
/* a pause factor before this computer plays (x the page's Game-speed delay) */
function think(G,s){ var b=brainOf(G,s), l=E.legal(G,s); return 0.8+rnd(b)*0.35+(l.length>6?0.1:0); }
var LINES={
  eight:[["An eight! Suit change.","Wild card.","This one's an eight."],["Eights wild, baby!","Switching it up!","Did you see that coming?"],["I'll name it quietly.","A change of suit.","If you don't mind."]],
  draw:[["Nothing to play. Drawing.","Time to draw.","Hmm, nothing."],["Ugh, again?","Give me a good one!","Come on, deck!"],["Oh well. A draw.","Nothing fits.","Patience."]],
  penalty:[["Ouch, cards for me.","Two more, thank you.","I'll take those."],["Not fair!","You'll pay for that!","Oof!"],["That hurt a little.","So it goes.","Noted."]],
  skip:[["Skipped!","Sorry, not your turn.","Missing a turn."],["Sit down!","Skip you!","Ha, missed it!"],["A quiet skip.","Pardon me.","You wait."]],
  reverse:[["Reversing.","The other way.","Switching direction."],["Turn around!","Back you go!","Other way!"],["A reversal.","Back we go.","Let's go the other way."]],
  last:[["Last card!","One card left!","Last card."],["LAST CARD! Watch out!","One left, catch me!","Down to one!"],["Last card, mind.","One card.","Almost there."]],
  win:[["I'm out! Good round.","That's the round.","Out of cards!"],["Out! Pay up!","First out again!","All mine!"],["I'm out, I believe.","Done.","That's me."]],
  lose:[["Well played.","You were quicker.","Good round."],["Next time!","Ugh, I was close!","Argh!"],["Fair enough.","Next round.","Nicely done."]],
  match:[["Good game, everyone!","I won the match!","What a game!"],["Champion!","That's the match!","Too good!"],["Thank you, all.","The match is mine.","A pleasant game."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, ro=null, mover=-1, kind=null, eight=null, pen=null, skip=null, rev=null, last=null, drew=null;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.k==="over") over=e; else if(e.k==="roundover") ro=e; else if(e.k==="play"&&mover<0) mover=e.s; else if(e.k==="suit") eight=e;
      else if(e.k==="penalty") pen=e; else if(e.k==="skip") skip=e; else if(e.k==="reverse"&&!e.none) rev=e; else if(e.k==="last") last=e; else if(e.k==="draw") drew=e; }
    if(over){ var w=over.winner; if(w>=0&&isCpu(G,w)) return {s:w,text:line(G,w,"match")}; for(var q=0;q<G.n;q++) if(q!==w&&isCpu(G,q)&&over.winners.indexOf(q)<0) return {s:q,text:line(G,q,"lose")}; return null; }
    if(ro){ var rw=ro.winner; if(isCpu(G,rw)) return {s:rw,text:line(G,rw,"win")}; for(var z=0;z<G.n;z++) if(z!==rw&&isCpu(G,z)&&rnd(brainOf(G,z))<0.5) return {s:z,text:line(G,z,"lose")}; return null; }
    if(pen&&isCpu(G,pen.s)&&pen.n>=2){ var bp=brainOf(G,pen.s); if(G.turns-bp.said>=3&&rnd(bp)<0.6){ bp.said=G.turns; return {s:pen.s,text:line(G,pen.s,"penalty")}; } }
    if(mover>=0&&isCpu(G,mover)){
      var b=brainOf(G,mover); if(G.turns-b.said<4) return null;
      if(last&&rnd(b)<0.85) kind="last"; else if(eight&&rnd(b)<0.45) kind="eight"; else if(skip&&rnd(b)<0.35) kind="skip"; else if(rev&&rnd(b)<0.4) kind="reverse";
      if(kind){ b.said=G.turns; return {s:mover,text:line(G,mover,kind)}; }
    }
    if(drew&&isCpu(G,drew.s)&&drew.dn>=3){ var bd=brainOf(G,drew.s); if(G.turns-bd.said>=4&&rnd(bd)<0.5){ bd.said=G.turns; return {s:drew.s,text:line(G,drew.s,"draw")}; } }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a match (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable(), s;
    for(s=0;s<G.n;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winners.indexOf(s)>=0) t.wins[b.t]++;
      var st=G.players[s].st; t.rec.rounds+=st.rounds; if(st.longest>t.rec.longest) t.rec.longest=st.longest;
    }
    for(s=0;s<G.n;s++) if(G.rd&&G.rd.pts&&G.rd.pts[s]>t.rec.biggest) t.rec.biggest=G.rd.pts[s];
    t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    var tw=t.wins[0]+t.wins[1]+t.wins[2], tp=t.plays[0]+t.plays[1]+t.plays[2];
    if(tp>=30){ var holdWin=t.plays[2]?t.wins[2]/t.plays[2]:0, boldWin=t.plays[1]?t.wins[1]/t.plays[1]:0; t.hold=clamp(t.hold+(holdWin>boldWin+0.03?0.01:holdWin<boldWin-0.03?-0.01:0),0.3,0.7); }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,rounds:t.rec.rounds,longest:t.rec.longest,biggest:t.rec.biggest}; }
function hasDecisions(){ return true; }

C8.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,stats:stats,
  decide:decide,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,tune:tune,
  readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  _unseen:unseenOf,_lackModel:lackModel,_sampleWorld:sampleWorld,_rollout:rollout,_rollMove:rollMove,_context:context,_pFollow:pFollow,_valueOf:valueOf,_scorePlay:scorePlay};
if(typeof module!=="undefined"&&module.exports) module.exports=C8.Brain;
})(typeof window!=="undefined"?window:globalThis);
