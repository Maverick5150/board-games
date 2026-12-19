/* GOLF - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the face-up cards of every grid, the whole discard pile, the card this seat holds, how many cards are left in the stock, the turn.
   Nothing hidden is ever read (brain_test.js proves it: changing the face-down cards of every seat (this one's too), the stock order and the RNG never changes a decision).
   Nobody in Golf ever knows a face-down card (the cards turned up at the deal are public), so the unknown cards are exchangeable: the pool of unseen cards (every card of the decks
   minus the face-up cards, the discard pile and the card in hand) is dealt at random into the stock and the face-down cells, and the brain counts it exactly.
   Skills differ in KNOWLEDGE and depth (RULES.md section 8):
     easy    mostly random: it takes a King, a Two or a Joker from the discard pile, swaps a cheap card into a random face-down cell (columns never enter into it), throws high
             cards away, and makes a random legal move now and then.
     medium  the average value of the unseen cards stands in for a face-down cell: it takes a low discard, swaps a high known card or a face-down cell for a low card, keeps a
             column pair that stands and completes one when it can, and goes out only when its score is low. No counting of pairs, no look at the opponents.
     hard    exact expected hole score: every unknown cell is an average over the unseen pool, with the exact chance that an unknown cell completes a column pair (or a column of
             three); it compares the known discard with the expected gain of the stock, and decides when to go out by the chance that its final score is the lowest (it estimates
             every opponent's score and the improvement the one more turn gives).
     expert  the hard choice, then determinised Monte Carlo: unseen cards sampled into the face-down cells and the stock, the best few candidate moves played out to the end of the
             hole by a fast policy in each sampled world (common random numbers), the value a margin against the opponents (on the last hole the chance of the lowest total);
             it leaves the hard choice only when the sampled worlds say another move is better. A budget of simulated moves (never the clock) bounds the work.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved: how early it goes out),
   a mood from the scores (far behind = bold), light learning across games in localStorage 'bg_ai_golf' (versioned, bounded, try/catch: which temperament wins on this device;
   a corrupt store never breaks a game), a sanity filter (never an illegal move) and short lines. Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var GF=g.Golf; if(!GF&&typeof require!=="undefined"){ try{ require("./engine.js"); GF=g.Golf; }catch(e0){} }
var E=GF&&GF.Engine, KEY="bg_ai_golf", VER=1;
if(!E||GF.Brain) return;
var NOTE="Golf is a game of counting and nerve. Easy grabs low cards. Medium swaps its high cards and watches its columns. Hard counts every card and knows the odds of a pair. Expert plays hundreds of imagined holes before it moves.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* K = sampled worlds (at most), nodes = simulated moves per decision (a budget, never a clock) */
var TIER={easy:{K:0,nodes:0},medium:{K:0,nodes:0},hard:{K:0,nodes:0},expert:{K:48,nodes:9000}};
var scale=1, TUNE=null;
function tune(o){ TUNE=o||null; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,nodes:0,worlds:0,left:0,mc:0,over:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
var cur=null;      // the tuning of the seat being decided (G.players[s].tune: tests only)
function tv(k,d){ if(cur&&cur[k]!=null) return cur[k]; return (TUNE&&TUNE[k]!=null)?TUNE[k]:d; }

/* ---------- the per-device table (cross-game learning) ---------- */
function freshTable(){ return {v:VER,games:0,plays:[0,0,0],wins:[0,0,0],og:0,rec:{holes:0,lowest:null,games:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||typeof d!=="object"||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){ t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.wins[i]=Math.min(t.plays[i],Math.floor(num(d.wins&&d.wins[i],1e7))); }
    var og=+d.og; t.og=isFinite(og)?clamp(og,-1.5,1.5):0;
    if(d.rec&&typeof d.rec==="object"){ t.rec.holes=Math.floor(num(d.rec.holes,1e7)); t.rec.games=Math.floor(num(d.rec.games,1e7)); var lo=d.rec.lowest; t.rec.lowest=(typeof lo==="number"&&isFinite(lo)&&Math.abs(lo)<1e4)?Math.floor(lo):null; }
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
    /* the seed is made from what this seat can see (its own grid, the discard pile, the table), never from the game's RNG state G.rs */
    var sn=E.snapshot(G,s), t=readTable(), h=hash(G.players[s].name+"|"+s+"|"+G.n+"|"+sn.hole+"|"+sn.dealer+"|"+sn.discard.join(",")+"|"+sn.grids.map(function(a){ return a.map(function(x){ return x.card; }).join(","); }).join("/"));
    var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];
    var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
    b=G.ai.b[s]={t:k,r:(h^0x9e3779b9)>>>0,mood:"balanced",said:-9,og:t.og};
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}
function rankOf(id){ var b=id%54; return b>=52?0:2+b%13; }
/* the id of a card of rank r, the k-th of its kind (the pool of unseen cards only needs the rank right) */
function repId(r,k){ return r===0?(k>>1)*54+52+(k&1):(k>>2)*54+(k&3)*13+(r-2); }
function phi(x){ var t=1/(1+0.2316419*Math.abs(x)), d=0.3989423*Math.exp(-x*x/2), p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return x>0?1-p:p; }

/* ---------- what the snapshot tells (the only input) ---------- */
function newCtx(snap,skill){
  var o=snap.o, vt=E.valTable(o), n=snap.n, c={snap:snap,o:o,n:n,me:snap.me,cells:snap.cells,rows:snap.rows,cols:snap.cols,skill:skill,rv:[],cnt:[],N:0,mu:5,sd2:15,np:false,opp:null,fills:null}, r, s, i, a;
  for(r=0;r<15;r++){ c.rv.push(r===1?0:vt[r===0?52:r-2]); c.cnt.push(0); }
  var per=4*snap.nd; for(r=2;r<=14;r++) c.cnt[r]=per; if(o.jokers!=="off") c.cnt[0]=2*snap.nd;
  for(s=0;s<n;s++){ a=snap.grids[s]; for(i=0;i<a.length;i++) if(a[i].up) c.cnt[rankOf(a[i].card)]--; }
  for(i=0;i<snap.discard.length;i++) c.cnt[rankOf(snap.discard[i])]--;
  if(snap.drawn>=0) c.cnt[rankOf(snap.drawn)]--;
  var N=0, sv=0, sq=0;
  for(r=0;r<15;r++){ if(c.cnt[r]<0) c.cnt[r]=0; N+=c.cnt[r]; sv+=c.cnt[r]*c.rv[r]; sq+=c.cnt[r]*c.rv[r]*c.rv[r]; }
  c.N=N; if(N>0){ c.mu=sv/N; c.sd2=Math.max(1,sq/N-c.mu*c.mu); }
  c.closed=(o.version==="six"&&(o.pairs==="column"||o.pairs==="none"))||(o.version==="nine"&&o.lines==="cols");
  c.lines=[]; c.lineOf=[]; for(i=0;i<c.cells;i++) c.lineOf.push(-1);
  if(c.closed) E.linesOf(o).forEach(function(l,j){ c.lines.push(l.cells); l.cells.forEach(function(ci){ c.lineOf[ci]=j; }); });
  c.kr=[]; for(s=0;s<n;s++){ var k=new Int8Array(c.cells); a=snap.grids[s]; for(i=0;i<c.cells;i++) k[i]=a[i].up?rankOf(a[i].card):-1; c.kr.push(k); }
  c.top=snap.discard.length?snap.discard[snap.discard.length-1]:-1;
  c.prog=(skill==="hard"||skill==="expert")?tv("prog",9):0;
  if(c.prog){
    /* the tempo of the hole: the fewer face-down cards the fastest opponent has, the sooner the hole ends and the more a known card is worth */
    var mnd=99; for(s=0;s<n;s++) if(s!==c.me){ var dd=downs(c.kr[s]); if(dd<mnd) mnd=dd; }
    var f=1-mnd/c.cells, md=downs(c.kr[c.me])/c.cells;
    c.prog*=Math.max(0.2,1+tv("pu",-1.5)*(f-0.4)+tv("pd",3)*(md-0.6));
  }
  return c;
}
function downs(kr){ var d=0, i; for(i=0;i<kr.length;i++) if(kr[i]<0) d++; return d; }

/* ---------- the expected score of a grid ---------- */
/* the expected score of one line (a column) given the known ranks (kr, -1 = unknown) with cell oi replaced by rank orr (oi = -1: none): every unknown card is an average over the
   unseen pool and the line scores 0 when all its cards have one rank; np = no chance of a pair among unknown cards (medium's view) */
function lineExp(c,ln,kr,oi,orr,np){
  var rv=c.rv, L=ln.length, sum=0, u=0, known=0, r0=-2, same=true, k, i, r, p, t, cn, N=c.N;
  for(k=0;k<L;k++){ i=ln[k]; r=(i===oi)?orr:kr[i];
    if(r<0) u++; else { sum+=rv[r]; known++; if(r0===-2) r0=r; else if(r!==r0) same=false; } }
  if(u===0) return (known>=2&&same)?0:sum;
  var base=sum+u*c.mu;
  if(np||!same||N<u) return base;
  if(known>0){
    cn=c.cnt[r0]; if(cn<u) return base;
    p=1; for(k=0;k<u;k++) p*=(cn-k)/(N-k);
    return base-p*L*rv[r0];
  }
  t=0; for(r=0;r<15;r++){ cn=c.cnt[r]; if(cn<u) continue; p=1; for(k=0;k<u;k++) p*=(cn-k)/(N-k); t+=p*rv[r]; }
  return base-L*t;
}
/* sampled expected score (pairs anywhere, nine-card rows and diagonals): fixed fills of the unknown cells, the same for every candidate (common random numbers) */
function makeFills(c,kk){
  var pool=[], r, k, f=[], j, i, a, t, x, rs=0x9e3779b9^c.N^(c.snap.turns*7919);
  var rf=function(){ rs=(rs+0x6D2B79F5)>>>0; var q=Math.imul(rs^(rs>>>15),rs|1); q^=q+Math.imul(q^(q>>>7),q|61); return ((q^(q>>>14))>>>0)/4294967296; };
  for(r=0;r<15;r++) for(k=0;k<c.cnt[r];k++) pool.push(r);
  for(j=0;j<kk;j++){
    a=new Int8Array(c.cells);
    for(i=0;i<c.cells;i++){ x=i+Math.floor(rf()*(pool.length-i)); if(x>=pool.length) x=pool.length-1; t=pool[i]; pool[i]=pool[x]; pool[x]=t; a[i]=pool[i]; }
    f.push(a);
  }
  return f;
}
function sampExp(c,kr,oi,orr){
  var F=c.fills||(c.fills=makeFills(c,24)), ids=new Array(c.cells), j, i, t=0, a;
  for(j=0;j<F.length;j++){
    a=F[j];
    for(i=0;i<c.cells;i++){ var r=(i===oi)?orr:kr[i]; if(r<0) r=a[i]; ids[i]=r===0?52:r-2; }
    t+=E.scoreCards(c.o,ids).score;
  }
  return t/F.length;
}
/* the expected score of the whole grid kr */
function expAll(c,kr,np){
  var t=0, i, j;
  if(c.closed){
    for(j=0;j<c.lines.length;j++) t+=lineExp(c,c.lines[j],kr,-1,0,np);
    for(i=0;i<c.cells;i++) if(c.lineOf[i]<0) t+=kr[i]<0?c.mu:c.rv[kr[i]];
    return t;
  }
  if(np){ for(i=0;i<c.cells;i++) t+=kr[i]<0?c.mu:c.rv[kr[i]]; return t; }
  return sampExp(c,kr,-1,0);
}
/* gain (a drop in the expected score) of putting rank r into cell i of grid kr. cache: per grid memo of the current expectation per cell / of the grid */
function gain(c,kr,i,r,cache,np){
  if(c.closed||np){
    var j=c.lineOf[i], cur, aft;
    if(j<0){ cur=kr[i]<0?c.mu:c.rv[kr[i]]; aft=c.rv[r]; }
    else {
      cur=cache.a[i]; if(cur===undefined) cur=cache.a[i]=lineExp(c,c.lines[j],kr,-1,0,np);
      aft=lineExp(c,c.lines[j],kr,i,r,np);
    }
    return cur-aft;
  }
  if(cache.s===undefined) cache.s=sampExp(c,kr,-1,0);
  return cache.s-sampExp(c,kr,i,r);
}
function newCache(){ return {a:[],s:undefined}; }
var bestI=-1;
/* gain with the tempo value of turning a face-down cell into a known card (hard and expert only) */
function gainP(c,kr,i,r,cache,np){ var g2=gain(c,kr,i,r,cache,np); return (!np&&kr[i]<0)?g2+c.prog:g2; }
/* the best cell for rank r: its gain (sets bestI). onlyDown / onlyUp restrict the cells */
function bestGain(c,kr,r,cache,np){
  var best=-1e9, i, g2;
  bestI=-1;
  for(i=0;i<kr.length;i++){ g2=gainP(c,kr,i,r,cache,np); if(g2>best+1e-9){ best=g2; bestI=i; } }
  return best;
}
/* the expected gain of a card from the stock: the best of swapping it in or the zero option (discarding; or the small value of turning a card up) */
function stockGain(c,kr,zero,cache,np){
  var t=0, r, g2, N=c.N;
  if(N<=0) return 0;
  for(r=0;r<15;r++){ if(c.cnt[r]<=0) continue; g2=bestGain(c,kr,r,cache,np); t+=c.cnt[r]*(g2>zero?g2:zero); }
  return t/N;
}
/* the value of the zero option for a stock card: discarding (0), or turning a face-down card up where the House rule asks for it (a little information) */
function zeroOption(c,kr,fin){
  var o=c.o, d=downs(kr);
  if(d===0||o.discard==="plain") return 0;
  return fin?0:tv("flip",0.25)+c.prog;
}

/* ---------- the opponents (hard and expert: when to go out) ---------- */
function oppInfo(c){
  if(c.opp) return c.opp;
  var res=[], s, kr, u, e, cache, gs, gd, rho, fin=c.snap.out>=0, top=c.top;
  for(s=0;s<c.n;s++){
    if(s===c.me) continue;
    kr=c.kr[s]; u=downs(kr); e=expAll(c,kr,false); cache=newCache();
    gs=stockGain(c,kr,0,cache,false); gd=top>=0?bestGain(c,kr,rankOf(top),cache,false):-1e9;
    rho=Math.max(0,gs,gd);
    res.push({s:s,e:e,u:u,rho:rho,m:e-(c.o.lastTurn==="one"?rho:0),sd:Math.sqrt(u*c.sd2+2.25)});
  }
  return (c.opp=res);
}
/* the chance my final score S is the lowest (ties count half), an estimate: every opponent's score is normal around its expectation after its one more turn */
function pLowest(c,S){
  var opp=oppInfo(c), p=1, i;
  for(i=0;i<opp.length;i++) p*=phi((opp[i].m-S)/opp[i].sd);
  return p;
}
/* the expected change of my score by the House rules for the player who ends the hole (a penalty or a bonus), given the chance P that it is the lowest */
function houseOut(c,S,P){
  var o=c.o, n=c.n, i, rl=[S], rn=[S];
  if(o.outPenalty==="none"&&o.outBonus==="none") return 0;
  for(i=1;i<n;i++){ rl.push(S+3); rn.push(i===1?S-3:S+3); }
  var a=E.outScores(o,rl,0)[0]-S, b=E.outScores(o,rn,0)[0]-S;
  return P*a+(1-P)*b;
}
/* the value in points of the move that ends the hole for me, with my score S: positive = go out (I am probably lowest), negative = better to wait */
function outBonus(c,b,S){
  var snap=c.snap, P=pLowest(c,S), tb=(b.t===1?0.9:b.t===2?-0.9:0), ob=tv("ob",3);
  var v=ob*(2*P-1)+tb+(b.og||0)+tv("og",0);
  if(c.o.lastTurn==="none") v*=1.3;
  return v-houseOut(c,S,P);
}

/* ---------- decisions: peek ---------- */
function decidePeek(c,b,skill,legal){
  var me=c.me, kr=c.kr[me], C=c.cols, i, m, best=legal[0], bs=-1e9, sc, col, cc, j;
  if(skill==="easy") return legal[Math.floor(rnd(b)*legal.length)];
  for(i=0;i<legal.length;i++){
    m=legal[i]; col=m.i%C; cc=0;
    for(j=0;j<kr.length;j++) if(kr[j]>=0&&j%C===col) cc++;
    sc=-cc*10-m.i*0.01;                                   // a column with no known card first
    if(sc>bs){ bs=sc; best=m; }
  }
  return best;
}

/* ---------- decisions: easy ---------- */
function decideEasy(c,b,legal){
  var snap=c.snap, me=c.me, kr=c.kr[me], rf=rfOf(b), i;
  if(rf()<0.12) return legal[Math.floor(rf()*legal.length)];            // a random move now and then
  var vOf=function(card){ return c.rv[rankOf(card)]; };
  if(snap.ph==="draw"){
    var want=c.top>=0&&vOf(c.top)<=0, can=legal.filter(function(m){ return m.from==="discard"; })[0], st=legal.filter(function(m){ return m.from==="stock"; })[0];
    if(want&&can&&rf()<0.85) return can;
    return st||can||legal[0];
  }
  var card=snap.drawn, v=vOf(card), swaps=legal.filter(function(m){ return m.t==="swap"; }), dn=swaps.filter(function(m){ return kr[m.i]<0; });
  var disc=legal.filter(function(m){ return m.t==="discard"; })[0], fl=legal.filter(function(m){ return m.t==="flip"; });
  if(v<=3&&rf()<0.85){ var pool=dn.length?dn:swaps; return pool[Math.floor(rf()*pool.length)]; }
  if(snap.from==="discard"){ var pl=dn.length?dn:swaps; return pl[Math.floor(rf()*pl.length)]; }
  if(v>=8&&(disc||fl.length)&&rf()<0.85){ return disc||fl[Math.floor(rf()*fl.length)]; }
  var any=legal; return any[Math.floor(rf()*any.length)];
}

/* ---------- decisions: medium ---------- */
function decideMedium(c,b,legal){
  var snap=c.snap, me=c.me, kr=c.kr[me], cache=newCache(), d=downs(kr);
  if(snap.ph==="draw"){
    var can=legal.filter(function(m){ return m.from==="discard"; })[0], st=legal.filter(function(m){ return m.from==="stock"; })[0];
    if(!can) return st; if(!st) return can;
    var g1=bestGain(c,kr,rankOf(c.top),cache,true);
    return g1>=tv("mdisc",3)?can:st;
  }
  var r=rankOf(snap.drawn), best=null, bu=-1e9, i, m, u, aft;
  var fin=snap.out>=0;
  for(i=0;i<legal.length;i++){
    m=legal[i];
    if(m.t==="swap"){
      u=gain(c,kr,m.i,r,cache,true);
      if(!fin&&kr[m.i]<0&&d===1){ aft=expAll(c,kr,true)-u; if(aft>tv("mout",11)*c.cells/6) u-=6; }      // not out with a poor score
    } else if(m.t==="discard") u=tv("mhold",1.2);
    else { u=tv("mhold",1.2)-0.2; if(!fin&&d===1&&kr[m.i]<0) u-=1; }
    if(u>bu+1e-9){ bu=u; best=m; }
  }
  return best;
}

/* ---------- decisions: hard (the exact expected score) ---------- */
function hardScores(c,b){
  var snap=c.snap, me=c.me, kr=c.kr[me], legal=snap.legal, cache=newCache(), d=downs(kr), fin=snap.out>=0, out=[], i, m, u, S, r;
  if(snap.ph==="draw"){
    var zero=zeroOption(c,kr,fin), gs=stockGain(c,kr,zero,cache,false), gd=c.top>=0?bestGain(c,kr,rankOf(c.top),cache,false):-1e9;
    for(i=0;i<legal.length;i++){
      m=legal[i]; u=m.from==="stock"?gs:gd; out.push({m:m,u:u});
    }
    return out;
  }
  r=rankOf(snap.drawn);
  var cur=expAll(c,kr,false);
  for(i=0;i<legal.length;i++){
    m=legal[i];
    if(m.t==="swap"){
      u=gain(c,kr,m.i,r,cache,false);
      if(!fin&&d===1&&kr[m.i]<0){ S=cur-u; u+=outBonus(c,b,S); }
      if(kr[m.i]<0) u+=c.prog;
    } else if(m.t==="discard") u=0;
    else {
      u=fin?0:tv("flip",0.25)+c.prog;
      if(!fin&&d===1&&kr[m.i]<0){ u+=outBonus(c,b,cur); }
    }
    out.push({m:m,u:u});
  }
  return out;
}
function bestOf(sc){ var bi=0, i; for(i=1;i<sc.length;i++) if(sc[i].u>sc[bi].u+1e-9) bi=i; return bi; }
function decideHard(c,b,legal){ var sc=hardScores(c,b); return sc[bestOf(sc)].m; }

/* ---------- a sampled world (a determinisation) of everything this seat cannot see ---------- */
function sampleWorld(c,rf){
  var snap=c.snap, n=c.n, pool=[], r, k, i, j, s, x, W, a, row;
  for(r=0;r<15;r++) for(k=0;k<c.cnt[r];k++) pool.push(repId(r,k));
  for(i=pool.length-1;i>0;i--){ j=Math.floor(rf()*(i+1)); x=pool[i]; pool[i]=pool[j]; pool[j]=x; }
  var grid=[];
  for(s=0;s<n;s++){ a=snap.grids[s]; row=[]; for(i=0;i<a.length;i++) row.push(a[i].up?{card:a[i].card,up:true}:{card:pool.pop(),up:false}); grid.push(row); }
  var stock=pool; if(stock.length>snap.stockN) stock.length=snap.stockN;
  W={v:E.VER,id:"golf",o:c.o,n:n,rs:(rf()*4294967296)>>>0,nd:snap.nd,total:snap.total,rows:snap.rows,cols:snap.cols,cells:snap.cells,players:c.players,
    grid:grid,stock:stock,discard:snap.discard.slice(),drawn:snap.drawn,from:snap.from,hole:snap.hole,ph:snap.ph,cur:snap.cur,first:snap.firstSeat,dealer:snap.dealer,nx:snap.dealer,
    pk:snap.pk.map(function(){ return 0; }),out:snap.out,left:snap.left,turns:snap.turns,hs:snap.hs.map(function(h){ return h.slice(); }),tot:snap.tot.slice(),rd:null,fp:null,fp0:null,
    over:false,winner:-1,winners:[],why:"",log:[],ai:null,nolog:true};
  return W;
}
function cloneW(W){
  var C={}, k;
  for(k in W) C[k]=W[k];
  C.grid=W.grid.map(function(a){ return a.map(function(x){ return {card:x.card,up:x.up}; }); });
  C.stock=W.stock.slice(); C.discard=W.discard.slice(); C.tot=W.tot.slice(); C.pk=W.pk.slice(); C.hs=W.hs.slice(); C.winners=[];
  return C;
}
/* ---------- the fast policy of the rollouts: a medium-like rule on the sampled world, reading only what the acting seat could see ---------- */
function krOf(W,s,kr){ var a=W.grid[s], i; for(i=0;i<a.length;i++) kr[i]=a[i].up?rankOf(a[i].card):-1; return kr; }
var RC=newCache();
function rollMove(W,s,c,kr){
  krOf(W,s,kr); RC.a.length=0; RC.s=undefined;
  var ph=W.ph, d=downs(kr), r, g1, i;
  if(ph==="draw"){
    var top=W.discard.length?W.discard[W.discard.length-1]:-1, canS=E.canStock(W);
    if(top>=0){
      g1=bestGain(c,kr,rankOf(top),RC,true);
      if(g1>=tv("rdisc",3)||!canS) return {t:"draw",s:s,from:"discard"};
    }
    return {t:"draw",s:s,from:"stock"};
  }
  r=rankOf(W.drawn);
  g1=bestGain(c,kr,r,RC,true); i=bestI;
  if(W.from==="discard") return {t:"swap",s:s,i:i};
  var fin=W.out>=0;
  if(!fin&&d===1&&kr[i]<0){ var aft=expAll(c,kr,true)-g1; if(aft>tv("rout",11)*c.cells/6) g1=-1; }
  if(g1>=tv("rhold",1.2)) return {t:"swap",s:s,i:i};
  if(E.discardAllowed(W,s)) return {t:"discard",s:s};
  for(i=0;i<kr.length;i++) if(kr[i]<0) return {t:"flip",s:s,i:i};
  return {t:"discard",s:s};
}
/* the value of a finished hole for seat me, in points: the margin of the totals against the opponents (half the mean, half the best); on the last hole it saturates (the chance of the lowest total) */
function valueOf(W,me,last){
  if(!W.rd) return 0;
  var n=W.n, s, mn=1e9, sum=0, mt=W.tot[me], x;
  for(s=0;s<n;s++) if(s!==me){ sum+=W.tot[s]; if(W.tot[s]<mn) mn=W.tot[s]; }
  if(last){ x=mn-mt; return 6*Math.tanh(x/6)+0.15*((sum/(n-1))-mt); }
  return 0.5*(sum/(n-1)-mt)+0.5*(mn-mt);
}
function rollout(W,c,kr,limit){
  var used=0, s, m, r;
  while(W.ph!=="between"&&W.ph!=="over"&&used<limit){
    s=W.cur; m=rollMove(W,s,c,kr); r=E.apply(W,m); if(!r.ok) break; used++;
  }
  return used;
}
function makePlayers(c){ return c.snap.players.map(function(p){ return {name:p.name,human:p.human,skill:p.skill,color:null,st:{holes:0,wins:0,best:null,cancels:0,outs:0,swaps:0,discards:0,flips:0,fromStock:0,fromDiscard:0}}; }); }

/* ---------- expert: the hard choice, checked by sampled worlds ---------- */
function decideExpert(c,b,legal,T){
  var sc=hardScores(c,b), bi=bestOf(sc), i, k;
  if(legal.length<=1) return sc[bi].m;
  /* the candidates: the best few by the hard score (the draw phase has two) */
  var idx=sc.map(function(x,j){ return j; }).sort(function(p,q){ return sc[q].u-sc[p].u; }), M=Math.min(idx.length,c.snap.ph==="draw"?2:tv("topM",4)), cand=idx.slice(0,M);
  var budget=Math.round(T.nodes*scale), maxW=Math.max(2,Math.round(T.K*scale)), used=0, rf=rfOf(b), kr=new Int8Array(c.cells), last=c.snap.hole>=c.snap.holes;
  c.players=makePlayers(c);
  var vals=[]; for(i=0;i<M;i++) vals.push([]);
  var W, C, r, seed, hix=cand.indexOf(bi), worlds=0;
  for(k=0;k<maxW&&(used<budget||k<3);k++){
    W=sampleWorld(c,rf); worlds++;
    for(i=0;i<M;i++){
      C=cloneW(W); r=E.apply(C,sc[cand[i]].m); used++;
      if(!r.ok){ vals[i].push(-99); continue; }
      used+=rollout(C,c,kr,600);
      vals[i].push(valueOf(C,c.me,last));
    }
  }
  stats.nodes+=used; stats.worlds+=worlds; stats.mc++;
  /* paired differences against the hard choice */
  var best=hix, bm=0, z=tv("z",1.0), m2, sd, se, d, j, nW=vals[0].length;
  for(i=0;i<M;i++){
    if(i===hix) continue;
    m2=0; for(j=0;j<nW;j++) m2+=vals[i][j]-vals[hix][j]; m2/=nW;
    sd=0; for(j=0;j<nW;j++){ d=vals[i][j]-vals[hix][j]-m2; sd+=d*d; } sd=Math.sqrt(sd/Math.max(1,nW-1)); se=sd/Math.sqrt(nW);
    if(m2>bm&&m2>z*se&&m2>tv("minGain",0.15)){ bm=m2; best=i; }
  }
  if(best!==hix) stats.over++;
  return sc[cand[best]].m;
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s){
  cur=(G.players[s]&&G.players[s].tune&&typeof G.players[s].tune==="object")?G.players[s].tune:null;
  var r=timed(function(){
    var snap=E.snapshot(G,s), legal=snap.legal;
    if(!legal.length) return null;
    var f=legal[0];
    if(f.t==="deal") return f;
    if(legal.length===1) return legal[0];
    var b=brainOf(G,s), skill=skillOf(G,s), c=newCtx(snap,skill);
    readMood(snap,b);
    if(f.t==="peek") return decidePeek(c,b,skill,legal);
    if(skill==="easy") return decideEasy(c,b,legal);
    if(skill==="medium") return decideMedium(c,b,legal);
    if(skill==="hard") return decideHard(c,b,legal);
    return decideExpert(c,b,legal,TIER.expert);
  });
  cur=null;
  var L2=E.legal(G,s);
  if(!r||!L2.some(function(x){ return x.t===r.t&&x.i===r.i&&x.from===r.from; })){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return clean(r);
}
function clean(m){ var o={t:m.t,s:m.s}; if(m.i!==undefined) o.i=m.i; if(m.from!==undefined) o.from=m.from; return o; }
function readMood(snap,b){
  var me=snap.me, mine=snap.tot[me], mn=1e9, s;
  for(s=0;s<snap.n;s++) if(s!==me&&snap.tot[s]<mn) mn=snap.tot[s];
  b.mood=(mine-mn>=12)?"bold":(mn-mine>=12)?"reserved":"balanced";
  return b.mood;
}

/* ---------- the baseline (tournament only): a uniform random legal move ---------- */
function baseline(G,s,rf){
  var L2=E.legal(G,s); if(!L2.length) return null;
  return L2[Math.floor((rf?rf():rnd(brainOf(G,s)))*L2.length)];
}

/* ---------- pacing and talk ---------- */
function think(G,s){ var b=brainOf(G,s), l=E.legal(G,s); return 0.8+rnd(b)*0.35+(l.length>6?0.1:0); }
var LINES={
  pair:[["A pair! That column is zero.","Matching cards, lovely.","Two of a kind, that cancels."],["Pair! Take that, high score!","Zero for that column!","Boom, a pair!"],["A pair, as hoped.","That column is settled.","Nicely matched."]],
  king:[["A King, perfect.","Zero points, thank you.","A King for me."],["A King! Yes!","Look at that, a King!","King me!"],["A King. Good.","Zero.","That will do nicely."]],
  two:[["A Two, minus two points.","Minus two, nice.","A Two, wonderful."],["A Two! Minus two!","Ha, a Two!","Take that, a Two!"],["A Two. Very good.","Minus two.","Pleasant."]],
  bad:[["Ouch, a high one.","That hurts.","Not a good card."],["Argh, a Queen!","Terrible luck!","Oof!"],["That was unfortunate.","Oh well.","It happens."]],
  out:[["I'm out. One more turn each.","All my cards are up.","That's my last card."],["I'm out! Beat that!","All up, catch me!","Out! Good luck!"],["I believe I'm done.","Everything is face up.","That is all of them."]],
  win:[["Lowest score, I think.","That hole is mine.","A good hole."],["Lowest, as usual!","Hole's mine!","Too easy!"],["A pleasant hole.","I'll take it.","Quite good."]],
  lose:[["Well played.","You had the better hole.","Good hole."],["Next hole!","Ugh, I was close!","Argh!"],["Fair enough.","On to the next.","Nicely done."]],
  match:[["Good game, everyone!","The lowest total, that's me.","What a round of golf!"],["Champion!","That's the game!","Too good!"],["Thank you, all.","The game is mine.","A pleasant round."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, ho=null, cancel=null, out=null, swap=null, flip=null;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.k==="over") over=e; else if(e.k==="holeover") ho=e; else if(e.k==="cancel"&&!cancel) cancel=e; else if(e.k==="out") out=e;
      else if(e.k==="swap"&&!swap) swap=e; else if(e.k==="flip"&&!flip) flip=e; }
    if(over){ var w=over.winner; if(w>=0&&isCpu(G,w)) return {s:w,text:line(G,w,"match")}; for(var q=0;q<G.n;q++) if(q!==w&&isCpu(G,q)&&over.winners.indexOf(q)<0) return {s:q,text:line(G,q,"lose")}; return null; }
    if(ho){ var hw=ho.winners[0]; if(isCpu(G,hw)&&ho.winners.length===1) return {s:hw,text:line(G,hw,"win")}; for(var z=0;z<G.n;z++) if(ho.winners.indexOf(z)<0&&isCpu(G,z)&&rnd(brainOf(G,z))<0.4) return {s:z,text:line(G,z,"lose")}; return null; }
    var mover=swap?swap.s:flip?flip.s:out?out.s:-1;
    if(mover>=0&&isCpu(G,mover)){
      var b=brainOf(G,mover); if(G.turns-b.said<3) return null;
      var kind=null, card=swap?swap["in"]:flip?flip.card:-1;
      if(out&&rnd(b)<0.9) kind="out";
      else if(card>=0&&rankOf(card)===13&&G.o.values!=="ladder"&&rnd(b)<0.6) kind="king";
      else if(card>=0&&rankOf(card)===2&&G.o.twos==="-2"&&rnd(b)<0.6) kind="two";
      else if(flip&&card>=0&&E.value(G.o,card)>=10&&rnd(b)<0.4) kind="bad";
      if(kind){ b.said=G.turns; return {s:mover,text:line(G,mover,kind)}; }
    }
    if(cancel&&isCpu(G,cancel.s)){ var bc=brainOf(G,cancel.s); if(G.turns-bc.said>=3&&rnd(bc)<0.5){ bc.said=G.turns; return {s:cancel.s,text:line(G,cancel.s,"pair")}; } }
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
      var st=G.players[s].st; t.rec.holes+=st.holes; if(st.best!==null&&(t.rec.lowest===null||st.best<t.rec.lowest)) t.rec.lowest=st.best;
    }
    t.games++; t.rec.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    var tp=t.plays[0]+t.plays[1]+t.plays[2];
    if(tp>=30){ var bw=t.plays[1]?t.wins[1]/t.plays[1]:0, rw=t.plays[2]?t.wins[2]/t.plays[2]:0; t.og=clamp(t.og+(bw>rw+0.03?0.02:bw<rw-0.03?-0.02:0),-1,1); }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,holes:t.rec.holes,lowest:t.rec.lowest}; }
function hasDecisions(){ return true; }

GF.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,stats:stats,
  decide:decide,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,tune:tune,
  readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  _ctx:newCtx,_lineExp:lineExp,_expAll:expAll,_gain:gain,_stockGain:stockGain,_hardScores:hardScores,_sampleWorld:sampleWorld,_rollMove:rollMove,_valueOf:valueOf,_pLowest:pLowest};
if(typeof module!=="undefined"&&module.exports) module.exports=GF.Brain;
})(typeof window!=="undefined"?window:globalThis);
