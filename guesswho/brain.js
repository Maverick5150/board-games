/* GUESS WHO - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the seat's own secret and flips, the PUBLIC question log (questions, answers, guesses) and the candidate lists that log
   implies; the other seat's secret and flips are never read (BG_audit/games/guesswho/brain_test.js proves it: changing the other seat's secret, its flips and the engine's RNG
   never changes a decision; a deliberately cheating brain is caught by the same test).
   Skills differ in KNOWLEDGE and depth (RULES.md); the brain asks (a question from the menu, or with House ask:"pair" a question joined from two) and guesses:
     easy    asks a random question of the menu (often one that splits nothing), guesses only when one face is left, and sometimes (when 5 or fewer are left) takes a wild early guess.
     medium  greedy: the question that splits the faces the answers still allow closest to half (the attribute counts of the remaining faces), 8% oversights (a random question),
             guesses when one face is left.
     hard    entropy over TWO questions: the question after which the best follow-up leaves the smallest expected log-size; guesses when one face is left, or when it must
             (the opponent is certain of its secret and wins next turn) or when two faces are left and the opponent is also down to two.
     expert  exact: dynamic programming over (set of faces left, turn number) against the opponent's modelled finishing time. The opponent is modelled as the exact optimal
             solitaire player (minimum expected number of questions, random among the best questions) from the faces ITS answers still allow (public) towards MY secret (my own
             card, which I may use), who gambles on a face when it sees that I am certain (its wrong guess then loses it the game); the programme maximises the probability that I name
             the face correctly before it does: it takes the guess when P(right) x P(the opponent has not won first) beats every question, and it plays bold (a question with a small
             chance of a very short finish) when behind. Memoised on (24-bit set, turn); a node budget, never a clock. With ask:"pair" (too many questions to enumerate) it picks the question that maximises 1 - E[V(opponent's faces, my faces left)] with the exact count-model
             V (any split is possible; see abstractValue). It also chooses its secret (pick:"choose") among the faces that are hardest to find.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved: its lines and, for easy, how often
   it gambles), its own RNG (b.r, an LCG: it never touches the game's G.rs), a per-device table in localStorage 'bg_ai_guesswho' (versioned, bounded, try/catch: which faces the humans on
   this device choose as their secret; a gamble among equally likely faces then names the favourite), a sanity filter (never an illegal move) and short lines. */
(function(g){
"use strict";
var GW=g.GuessWho, E=GW&&GW.Engine, KEY="bg_ai_guesswho", VER=1;
if(!E||GW.Brain) return;
var NOTE="Guess Who is a game of questions. Easy asks anything. Medium asks the question that splits the faces in half. Hard looks two questions ahead. Expert works out exactly how likely it is to name your face before you name its.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* N = nodes of the Expert programme per decision (a budget, never a clock) */
var TIER={easy:{N:0},medium:{N:0},hard:{N:0},expert:{N:900000}};
var scale=1;
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,budget:0,nodes:0,dp:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
function mix(a,b){ var h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b); h^=h>>>13; h=Math.imul(h^(b|0),0xc2b2ae35); h^=h>>>16; h=Math.imul(h,0x27d4eb2f); h^=h>>>15; return h>>>0; }
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function rfOf(b){ return function(){ return rnd(b); }; }
function pickOf(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }
var pop=E.pop, bits=E.bits;
function log2(x){ return Math.log(x)/Math.LN2; }

/* ---------- the per-device table (cross-game learning): which faces the humans here choose; bounded ---------- */
function freshTable(){ var h=[], i; for(i=0;i<24;i++) h.push(0); return {v:VER,games:0,hum:0,cpuGames:0,cpuWins:0,heat:h}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7)); t.hum=Math.floor(num(d.hum,1e4)); t.cpuGames=Math.floor(num(d.cpuGames,1e7)); t.cpuWins=Math.min(t.cpuGames,Math.floor(num(d.cpuWins,1e7)));
    if(Array.isArray(d.heat)&&d.heat.length===24){ for(var i=0;i<24;i++) t.heat[i]=Math.floor(num(d.heat[i],1e4)); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }
/* the favourite among some faces (a gamble): the face the humans here choose most, after at least 8 human choices; else null (the caller picks at random) */
function favourite(ids){
  var t=readTable(); if(t.hum<8) return null;
  var best=-1, bs=-1, i; for(i=0;i<ids.length;i++){ if(t.heat[ids[i]]>bs){ bs=t.heat[ids[i]]; best=ids[i]; } }
  return bs>0?best:null;
}

/* ---------- the brain's own state ---------- */
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER||!G.ai.b) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    var sn=E.snapshot(G,s), h=hash(G.players[s].name+"|"+s+"|"+sn.size+"|"+JSON.stringify(sn.o)+"|"+sn.mine.seed);
    b={t:h%3,r:(h^0x9e3779b9)>>>0,said:-9};
    G.ai.b[s]=b;
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}

/* ---------- the questions the brain may ask (the menu, and with ask:"pair" every pair joined by and / or) ---------- */
var QL={};
function qlist(pair){
  var key=pair?"p":"m"; if(QL[key]) return QL[key];
  var out=[], Q=E.QUESTIONS, i, j, ops=["and","or"], o, a, b;
  for(i=0;i<Q.length;i++) out.push({key:String(i),q:{attr:Q[i].attr,val:Q[i].val},mask:Q[i].mask,gender:Q[i].attr==="gender"});
  if(pair) for(i=0;i<Q.length;i++) for(j=i+1;j<Q.length;j++) for(o=0;o<2;o++){
    a=Q[i]; b=Q[j];
    out.push({key:ops[o]+"|"+i+"|"+j,q:{op:ops[o],a:{attr:a.attr,val:a.val},b:{attr:b.attr,val:b.val}},mask:o===0?(a.mask&b.mask):(a.mask|b.mask),gender:a.attr==="gender"||b.attr==="gender"});
  }
  QL[key]=out; return out;
}

/* ---------- what the snapshot tells (the only input) ---------- */
function maskOfIds(ids){ var m=0, i; for(i=0;i<ids.length;i++) m|=1<<ids[i]; return m; }
function viewOf(snap){
  var me=snap.me, o=snap.o, i, e, pr, askedKeys={};
  for(i=0;i<snap.qlog.length;i++){ e=snap.qlog[i]; if(e.s===me){ pr=E.qParse({ask:"pair"},e.q); if(pr.ok) askedKeys[pr.key]=1; } }
  var left=snap.asksLeft, blockG=(o.gender==="third"&&snap.tn[me]<2), qs=[], all=qlist(o.ask==="pair");
  if(left!==0) for(i=0;i<all.length;i++){ if(askedKeys[all[i].key]) continue; if(blockG&&all[i].gender) continue; qs.push(all[i]); }
  return {me:me,o:o,snap:snap,A:maskOfIds(snap.cand.mine),B:maskOfIds(snap.cand.foe),nA:snap.cand.mine.length,nB:snap.cand.foe.length,qs:qs,left:left,tn:snap.tn[me],secret:snap.mine.secret,
    cast:o.cast,pair:o.ask==="pair",askedKeys:askedKeys,gender:o.gender==="third"};
}

/* ---------- the exact solitaire solver (one player, no opponent): minimum worst case and minimum expected number of questions; memoised on the 24-bit set ---------- */
var SOLO={};
function soloFor(castN){
  if(SOLO[castN]) return SOLO[castN];
  var cm=E.CASTMASK[castN], Q=E.QUESTIONS, masks=Q.map(function(q){ return q.mask&cm; }), nq=masks.length;
  var memoM=new Map(), memoW=new Map();
  function M(S){      // minimum total number of questions over every face of S (sum of depths)
    if((S&(S-1))===0) return 0;
    var v=memoM.get(S); if(v!==undefined) return v;
    var best=1e9, c=pop(S), k, y, n, w;
    for(k=0;k<nq;k++){ y=S&masks[k]; n=S&~masks[k]; if(!y||!n) continue; w=c+M(y)+M(n); if(w<best) best=w; }
    memoM.set(S,best); return best;
  }
  function W(S){      // minimum worst-case number of questions
    if((S&(S-1))===0) return 0;
    var v=memoW.get(S); if(v!==undefined) return v;
    var best=99, k, y, n, w;
    for(k=0;k<nq;k++){ y=S&masks[k]; n=S&~masks[k]; if(!y||!n) continue; w=1+Math.max(W(y),W(n)); if(w<best) best=w; }
    memoW.set(S,best); return best;
  }
  /* the questions that achieve the minimum expected total from S */
  function bestQs(S){
    var out=[], best=M(S), c=pop(S), k, y, n;
    for(k=0;k<nq;k++){ y=S&masks[k]; n=S&~masks[k]; if(!y||!n) continue; if(c+M(y)+M(n)===best) out.push(k); }
    return out;
  }
  return (SOLO[castN]={cast:cm,masks:masks,M:M,W:W,bestQs:bestQs,memoM:memoM,memoW:memoW});
}
/* the opponent's finishing time T (its own turns until it names the face right: the questions it still needs + 1) when it plays the optimal solitaire player (a random one of the best
   questions each time) from the faces B (its candidates) towards the face `secret`: P[t] for t = 1..; computed exactly. */
function oppDist(solo,B,secret){
  var memo=new Map();
  function dist(S){
    if((S&(S-1))===0) return {p:[0,1],g:[0,0]};
    var v=memo.get(S); if(v) return v;
    var qs=solo.bestQs(S), p=[0], g=[0,1/pop(S)], k, j, d, br;
    for(k=0;k<qs.length;k++){
      br=((solo.masks[qs[k]]>>secret)&1)?(S&solo.masks[qs[k]]):(S&~solo.masks[qs[k]]);
      d=dist(br);
      for(j=0;j<d.p.length;j++) p[j+1]=(p[j+1]||0)+d.p[j]/qs.length;
      for(j=0;j<d.g.length;j++) g[j+1]=(g[j+1]||0)+d.g[j]/qs.length;
    }
    for(j=0;j<p.length;j++) if(p[j]===undefined) p[j]=0;
    for(j=0;j<g.length;j++) if(g[j]===undefined) g[j]=0;
    v={p:p,g:g}; memo.set(S,v); return v;
  }
  return dist(B);
}

/* ---------- the count model (any split is possible): V(n, m) = the chance the player to move wins when it has n faces left for the other's secret and the other has m left for its,
   a guess costs a turn and a wrong guess loses. V(n,m) = max(1/n, max over b of 1 - (b/n) V(m,b) - ((n-b)/n) V(m,n-b)). Exact; 24 x 24. ---------- */
var AV=null;
function abstractTable(){
  if(AV) return AV;
  var N=24, V=[], n, m, s, b, best, x;
  for(n=0;n<=N;n++){ V.push([]); for(m=0;m<=N;m++) V[n].push(0); }
  for(s=2;s<=2*N;s++) for(n=1;n<=N;n++){
    m=s-n; if(m<1||m>N) continue;
    if(n===1){ V[n][m]=1; continue; }
    best=1/n;
    for(b=1;b<n;b++){ x=1-(b/n)*V[m][b]-((n-b)/n)*V[m][n-b]; if(x>best) best=x; }
    V[n][m]=best;
  }
  AV=V; return V;
}
function abstractValue(n,m){ var V=abstractTable(); return (n>=1&&n<=24&&m>=1&&m<=24)?V[n][m]:NaN; }

/* ---------- picking among equals ---------- */
function best(list,score,rf,lowest){
  var bs=null, out=[], i, sc;
  for(i=0;i<list.length;i++){ sc=score(list[i]); if(bs===null||(lowest?sc<bs-1e-12:sc>bs+1e-12)){ bs=sc; out=[list[i]]; } else if(Math.abs(sc-bs)<=1e-12) out.push(list[i]); }
  return out.length?out[Math.floor(rf()*out.length)]:null;
}
function useful(v,qs){ var out=[], i, y; for(i=0;i<qs.length;i++){ y=pop(qs[i].mask&v.A); if(y>0&&y<v.nA) out.push(qs[i]); } return out; }
function guessId(v,rf,skill){
  var ids=v.snap.cand.mine, f=(skill==="hard"||skill==="expert")&&ids.length>1?favourite(ids):null;
  return f!=null?f:ids[Math.floor(rf()*ids.length)];
}

/* ---------- the questions of each skill: return {q} (ask), {guess:true} or null (nothing to ask) ---------- */
function easyAsk(v,b){
  var rf=rfOf(b);
  if(!v.qs.length) return null;
  return v.qs[Math.floor(rf()*v.qs.length)];
}
function mediumAsk(v,b){
  var rf=rfOf(b);
  if(rnd(b)<0.08&&v.qs.length) return v.qs[Math.floor(rf()*v.qs.length)];      // an oversight
  var u=useful(v,v.qs);
  return best(u,function(q){ return Math.abs(2*pop(q.mask&v.A)-v.nA); },rf,true);
}
/* hard: the expected log2 size of the faces left after this question and the best follow-up question (2 plies of entropy) */
function hardAsk(v,b){
  var rf=rfOf(b), u=useful(v,v.qs); if(!u.length) return null;
  function after(S,n){          // the best follow-up from the set S (n faces): the expected log2 size after one question; 0 when one is left
    if(n<=1) return 0;
    var bs=log2(n), i, y, e, m;
    for(i=0;i<u.length;i++){ m=u[i].mask; y=pop(S&m); if(y===0||y===n) continue; e=(y/n)*log2(y)+((n-y)/n)*log2(n-y); if(e<bs) bs=e; }
    return bs;
  }
  return best(u,function(q){
    var y=pop(q.mask&v.A), n=v.nA, nn=n-y;
    return (y/n)*after(q.mask&v.A,y)+(nn/n)*after(v.A&~q.mask,nn);
  },rf,true);
}

/* expert (menu): dynamic programme over (faces left, my turn number) against the opponent's modelled finishing time */
function expertAsk(v,b,N){
  var solo=soloFor(v.cast), rf=rfOf(b), od=oppDist(solo,v.B,v.secret), P=od.p, Gm=od.g, S=[0,1], k, tot=0, T=P.length-1;
  for(k=1;k<=T;k++) tot+=P[k];
  var acc=0; for(k=1;k<=T;k++){ S[k]=Math.max(0,tot-acc); acc+=P[k]; }
  S[T+1]=0;
  var qs=v.qs, nq=qs.length, memo=new Map(), nodes=0, o=v.o;
  var gend=v.gender, tn=v.tn, left=v.left;
  function ok(q,kk){ return !(gend&&q.gender&&tn+kk-1<2); }
  function U(Sm,kk){
    var sk=kk<=T?S[kk]:0; if(sk<=1e-15) return 0;
    var n=pop(Sm), key=Sm*16+kk, v0=memo.get(key); if(v0!==undefined) return v0;
    if(n===1&&kk>=2){ var gv1=Math.max(0,sk-(kk-1<Gm.length?Gm[kk-1]:0)); memo.set(key,gv1); return gv1; }       // I am certain: on its turn kk-1 the opponent gambles on one of its faces (a wrong guess loses it the game)
    if(++nodes>N) throw new Error("budget");
    var bv=sk/n, i, q, y, w, nn;
    if(n>1&&(left<0||kk-1<left)&&kk+1<=T){
      for(i=0;i<nq;i++){
        q=qs[i]; if(!ok(q,kk)) continue;
        y=pop(Sm&q.mask); if(y===0||y===n) continue; nn=n-y;
        w=(y/n)*U(Sm&q.mask,kk+1)+(nn/n)*U(Sm&~q.mask,kk+1);
        if(w>bv) bv=w;
      }
    }
    memo.set(key,bv); return bv;
  }
  var n0=v.nA, gv=S[1]/n0, bestV=-1, cand=[], i, q, y, w, nn;
  if(n0>1&&left!==0&&T>=2){
    for(i=0;i<nq;i++){
      q=qs[i]; y=pop(v.A&q.mask); if(y===0||y===n0) continue; nn=n0-y;
      w=(y/n0)*U(v.A&q.mask,2)+(nn/n0)*U(v.A&~q.mask,2);
      if(w>bestV+1e-12){ bestV=w; cand=[q]; } else if(Math.abs(w-bestV)<=1e-12) cand.push(q);
    }
  }
  stats.nodes+=nodes; stats.dp++;
  if(!cand.length||gv>=bestV-1e-12) return {guess:true,value:gv};
  return cand[Math.floor(rf()*cand.length)];
}
/* expert alone (no race): the question that minimises the expected number of questions (exact, memoised on the set); a guess when one face is left */
function soloAsk(v,b){
  if(v.pair||v.nA<=1||v.left===0||v.gender) return v.nA<=1?{guess:true}:(v.pair?expertPair(v,b):hardAsk(v,b)||{guess:true});
  var solo=soloFor(v.cast), rf=rfOf(b), cand=solo.bestQs(v.A).filter(function(k){ return !v.askedKeys[String(k)]; });
  if(!cand.length) return hardAsk(v,b)||{guess:true};
  var key=String(cand[Math.floor(rf()*cand.length)]);
  return v.qs.filter(function(q){ return q.key===key; })[0]||hardAsk(v,b)||{guess:true};
}
/* expert, ask:"pair": one ply of the count model over every question */
function expertPair(v,b){
  var rf=rfOf(b), V=abstractTable(), n=v.nA, m=Math.max(1,v.nB), bs=1/n, cand=[], i, q, y, w;
  for(i=0;i<v.qs.length;i++){
    q=v.qs[i]; y=pop(q.mask&v.A); if(y===0||y===n) continue;
    w=1-(y/n)*V[m][y]-((n-y)/n)*V[m][n-y];
    if(w>bs+1e-12){ bs=w; cand=[q]; } else if(cand.length&&Math.abs(w-bs)<=1e-12) cand.push(q);
  }
  if(!cand.length) return {guess:true};
  return cand[Math.floor(rf()*cand.length)];
}

/* ---------- choosing a secret (pick:"choose"): how hard is a face to find? the mean number of questions the greedy half-split player needs for it (random ties, a fixed seed) ---------- */
var HARD={};
function hardness(castN){
  if(HARD[castN]) return HARD[castN];
  var cm=E.CASTMASK[castN], Q=E.QUESTIONS, masks=Q.map(function(q){ return q.mask&cm; }), ids=bits(cm), sum={}, f, t, S, qs, k, y, c, bs, ties, pick, r=E._stream(0x6A6A);
  ids.forEach(function(id){ sum[id]=0; });
  for(f=0;f<ids.length;f++) for(t=0;t<60;t++){
    S=cm; var d=0;
    while((S&(S-1))!==0){
      c=pop(S); bs=1e9; ties=[];
      for(k=0;k<masks.length;k++){ y=pop(S&masks[k]); if(y===0||y===c) continue; var sc=Math.abs(2*y-c); if(sc<bs){ bs=sc; ties=[k]; } else if(sc===bs) ties.push(k); }
      pick=ties[Math.floor(r()*ties.length)];
      S=((masks[pick]>>ids[f])&1)?(S&masks[pick]):(S&~masks[pick]); d++;
    }
    sum[ids[f]]+=d;
  }
  var out={}; ids.forEach(function(id){ out[id]=sum[id]/60; });
  HARD[castN]=out; return out;
}
function choose(snap,b,skill){
  var cast=snap.cast, rf=rfOf(b);
  if(skill==="easy"||skill==="medium") return cast[Math.floor(rf()*cast.length)];
  var h=hardness(snap.o.cast), list=cast.slice().sort(function(a,c){ return h[c]-h[a]||a-c; });
  var top=skill==="expert"?Math.max(3,Math.round(cast.length/5)):Math.round(cast.length/2);
  return list[Math.floor(rf()*top)];
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s,opt){
  var solo=!!(opt&&opt.solo);        // solo: play as if nobody else were racing (tests, hints): Expert then minimises the expected number of questions
  var r=timed(function(){
    var snap=E.snapshot(G,s);
    if(!snap.legal.length) return null;
    var f=snap.legal[0], b=brainOf(G,s), skill=skillOf(G,s);
    if(f.t==="pick") return {t:"pick",s:s,id:choose(snap,b,skill)};
    if(f.t==="flip") return {t:"flip",s:s,ids:snap.mine.suggest.slice()};
    var v=viewOf(snap), rf=rfOf(b), pick=null, wantGuess=false, nA=v.nA, nB=solo?99:v.nB;
    if(nA<=1) wantGuess=true;
    else if(skill==="easy"){
      var gam=b.t===1?0.16:b.t===2?0.07:0.11;
      if(nA<=5&&rnd(b)<gam) wantGuess=true; else { pick=easyAsk(v,b); if(!pick) wantGuess=true; }
    }
    else if(skill==="medium"){ pick=mediumAsk(v,b); if(!pick) wantGuess=true; }
    else if(skill==="hard"){
      if(nB<=1||(nA===2&&nB<=2)) wantGuess=true;
      else { pick=hardAsk(v,b); if(!pick) wantGuess=true; }
    }
    else {
      var N=Math.max(2000,Math.round(TIER.expert.N*scale)), res=null;
      if(solo) res=soloAsk(v,b);
      else if(v.pair||(opt&&opt.model==='count')) res=expertPair(v,b);       // the count model (any split) with the exact recurrence V: House pair questions, and a test hook
      else { try{ res=expertAsk(v,b,N); }catch(e){ if(String(e&&e.message)!=="budget") throw e; stats.budget++; res=null; } }
      if(res&&res.guess) wantGuess=true;
      else if(res) pick=res;
      else { pick=hardAsk(v,b); if(!pick) wantGuess=true; }
    }
    if(wantGuess||!pick){
      if(!snap.legal.some(function(x){ return x.t==="guess"; })) return null;
      return {t:"guess",s:s,id:guessId(v,rf,skill)};
    }
    return {t:"ask",s:s,q:JSON.parse(JSON.stringify(pick.q))};
  });
  if(!r||!acceptable(G,s,r)){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return r;
}
/* the sanity filter, from the public state only */
function acceptable(G,s,m){
  var snap=E.snapshot(G,s), f=snap.legal[0], i;
  if(!f||m.t!==f.t&&!(f.t==="ask"&&m.t==="guess")||m.s!==s) return false;
  if(m.t==="pick") return snap.legal.some(function(x){ return x.t==="pick"&&x.id===m.id; });
  if(m.t==="flip") return Array.isArray(m.ids)&&m.ids.every(function(id){ return snap.mine.up.indexOf(id)>=0; });
  if(m.t==="guess") return snap.legal.some(function(x){ return x.t==="guess"&&x.id===m.id; });
  if(m.t==="ask"){
    var pr=E.qParse(snap.o,m.q); if(!pr.ok||snap.asksLeft===0) return false;
    if(snap.o.gender==="third"&&pr.gender&&snap.tn[s]<2) return false;
    for(i=0;i<snap.qlog.length;i++){ var e=snap.qlog[i]; if(e.s===s){ var pe=E.qParse({ask:"pair"},e.q); if(pe.ok&&pe.key===pr.key) return false; } }
    return true;
  }
  return false;
}
/* the score of every question for the seat to act (for tests and hints): [{q, key, y (faces that answer yes among the candidates), score}], score by the skill's own criterion (higher = better) */
function search(G,s,skill){
  var snap=E.snapshot(G,s), sk=skill||skillOf(G,s);
  if(!snap.legal.length||snap.legal[0].t!=="ask"&&snap.legal[0].t!=="guess") return [];
  var v=viewOf(snap), out=[];
  v.qs.forEach(function(q){ var y=pop(q.mask&v.A); out.push({q:q.q,key:q.key,y:y,score:y>0&&y<v.nA?-Math.abs(2*y-v.nA):-1e9}); });
  return out;
}

/* ---------- the baseline (tournament only): a random legal move (uniform over the questions and guesses the engine lists) ---------- */
function baseline(G,s,rf){
  var snap=E.snapshot(G,s), L=snap.legal.filter(function(x){ return !x.free; });
  if(!snap.legal.length) return null;
  if(snap.legal[0].t==="flip") return {t:"flip",s:s,ids:snap.mine.suggest.slice()};
  rf=rf||rfOf(brainOf(G,s));
  if(!L.length) return null;
  return JSON.parse(JSON.stringify(L[Math.floor(rf()*L.length)]));
}

/* ---------- pacing and talk ---------- */
function think(G,s){ var b=brainOf(G,s), l=E.snapshot(G,s).legal; return 0.8+rnd(b)*0.35+(l.length&&l[0].t==="pick"?0.4:0); }
var LINES={
  yes:[["Good to know.","Aha.","That helps."],["Yes! Now we're getting somewhere!","Ooh, interesting!","Ha, yes!"],["Noted.","That narrows it.","Mm."]],
  no:[["Hm, not that.","Okay, no.","I see."],["Aww, no!","Not that one!","Darn!"],["Ruled out.","Fine.","So not that."]],
  close:[["I think I'm close.","Only a few left.","Getting warm."],["I can almost see who it is!","Nearly there!","Not long now!"],["It is narrowing.","A short list now.","A few possibilities."]],
  right:[["I knew it.","Got you.","Right, then."],["Yes! I knew it!","Got you!","Ha!"],["As I thought.","That is the one.","Correct."]],
  wrong:[["Oh. That was wrong.","I was mistaken.","Oops."],["Argh! Wrong!","No way!","Oops!"],["Hm, a mistake.","I misjudged.","Wrong face."]],
  ouch:[["You are getting close.","You've narrowed it.","Careful."],["Hey, you're close!","Uh oh!","You're onto me!"],["I see you are close.","That was a good question.","Hm."]],
  win:[["I win. Good game.","That was it.","Thank you."],["Victory! I knew it!","I win!","Too easy!"],["Good game. I have won.","That is the game.","Well played."]],
  lose:[["Well played. You win.","You found me.","Good game."],["You got me! Rematch!","Next time!","Argh!"],["Fair enough.","You won.","Nicely done."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pickOf(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} (public events only) */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, asked=null, guessed=null;
    for(i=0;i<ev.length;i++){ e=ev[i]; if(e.e==="over") over=e; else if(e.e==="asked") asked=e; else if(e.e==="guessed") guessed=e; }
    if(over){ var w=over.winner; if(w>=0&&isCpu(G,w)) return {s:w,text:line(G,w,"win")}; if(w>=0&&isCpu(G,1-w)) return {s:1-w,text:line(G,1-w,"lose")}; return null; }
    if(guessed){
      var gs=guessed.s; if(isCpu(G,gs)) return {s:gs,text:line(G,gs,guessed.ok?"right":"wrong")};
      return null;
    }
    if(asked){
      var qs=asked.s, ans=1-qs, bq=isCpu(G,qs)?brainOf(G,qs):null, ba=isCpu(G,ans)?brainOf(G,ans):null;
      var lf=E.snapshot(G,-1).left, nq=lf[qs];        // how many faces the asker has left (public)
      if(bq&&G.turns-bq.said>=2&&nq<=3&&rnd(bq)<0.6){ bq.said=G.turns; return {s:qs,text:line(G,qs,"close")}; }
      if(ba&&G.turns-ba.said>=3&&nq<=2&&rnd(ba)<0.6){ ba.said=G.turns; return {s:ans,text:line(G,ans,"ouch")}; }
      if(bq&&G.turns-bq.said>=4&&rnd(bq)<0.22){ bq.said=G.turns; return {s:qs,text:line(G,qs,asked.ans?"yes":"no")}; }
    }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||G.ai&&G.ai.done) return;
    if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
    G.ai.done=true;
    var t=readTable(), s, i;
    for(s=0;s<2;s++){
      var p=G.players[s]; if(!p) continue;
      if(!p.human){ t.cpuGames++; if(G.winner===s) t.cpuWins++; }
      else if(G.o.pick==="choose"){
        for(i=0;i<G.hist.length;i++){ var sc=G.hist[i].secrets[s]; if(sc>=0&&sc<24){ t.hum++; t.heat[sc]++; } }
      }
    }
    t.games++;
    if(t.hum>400){ t.hum=Math.floor(t.hum/2); for(i=0;i<24;i++) t.heat[i]=Math.floor(t.heat[i]/2); }
    if(t.cpuGames>5000){ t.cpuGames>>=1; t.cpuWins>>=1; }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,human:t.hum,cpuGames:t.cpuGames,cpuWins:t.cpuWins}; }
function hasDecisions(){ return true; }

GW.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,stats:stats,
  decide:decide,search:search,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,
  setStore:setStore,setScale:setScale,readTable:readTable,brainOf:brainOf,skillOf:skillOf,abstractValue:abstractValue,
  solo:soloFor,oppDist:oppDist,hardness:hardness,
  _view:viewOf,_acceptable:acceptable,_qlist:qlist,_favourite:favourite};
if(typeof module!=="undefined"&&module.exports) module.exports=GW.Brain;
})(typeof window!=="undefined"?window:globalThis);
