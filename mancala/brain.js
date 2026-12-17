/* MANCALA - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Perfect information, so the skill is search. Four levels (G.players[s].skill: easy / medium (alias normal) / hard / expert):
     Easy    a one-turn look with a noisy evaluation (it is greedy: it likes a capture or an extra turn) and a 35% chance per move of an oversight
             (a random legal move). A person who plans two turns ahead beats it; it never plays an illegal move.
     Medium  a three-turn look, a small noise and a 8% oversight.
     Hard    iterative deepening negamax alpha-beta with a transposition table, extra-turn-first and capture-first move ordering, a store-difference
             + seeds-on-side evaluation (Oware: captured seeds + exposed houses), a NODE budget (not a clock, so a game is deterministic from its seed
             and a saved game continues identically) tuned for under about 40 ms a move on the 4-core laptop; exact (perfect) play once the search
             reaches the end of the game (a few seeds left).
     Expert  the same engine with about 8x the nodes (it plays the endgame exactly from many more seeds); it never makes an oversight.
   The search runs on typed arrays through the engine's own rules core (Engine.play / gen / after), so the brain can never disagree with the engine
   about a rule. An extra turn does not use up depth. In Oware a position that comes up again inside the search ends the line the way the engine's
   cycle rule does (each player keeps their own side); positions from earlier in the real game are only looked at for the root moves.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved)
   that nudges the evaluation weights (bold values what is in its store and its extra turns, reserved values the seeds it keeps at home), a mood read
   from the last search score (behind = bold, ahead = reserved), an in-game opponent model read from the public moves (how often the opponent
   captures or takes extra turns), light learning across games in localStorage 'bg_ai_mancala' (versioned, bounded, try/catch: wins per temperament
   and how greedy the humans on this device are), a sanity filter (never an illegal move) and short lines. Each brain has its own RNG (b.r): it never
   touches the game's G.rs. */
(function(g){
"use strict";
var MC=g.Mancala, E=MC&&MC.Engine, KEY="bg_ai_mancala", VER=1;
if(!E||MC.Brain) return;
var NOTE="Mancala is a game of pure thought: Easy grabs what it can see, Medium looks three turns ahead, Hard looks far ahead, and Expert plays the endgame perfectly.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
var SC=8, WIN=20000, INF=2000000;     // 8 units a seed; a won game is WIN + 8 x the margin
/* node budgets (tuned by the speed probe in BG_audit/games/mancala/speed.js; RULES.md has the measured milliseconds) */
var TIER={
  easy:  {depth:1, nodes:400,    full:true,  noise:10, blunder:0.35},
  medium:{depth:3, nodes:5000,   full:true,  noise:4,  blunder:0.08},
  hard:  {depth:63,nodes:60000,  full:false, noise:0,  blunder:0},
  expert:{depth:63,nodes:500000, full:false, noise:0,  blunder:0}
};
var scale=1;
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over150:0,errors:0,lastError:"",nodes:0,by:{}};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
/* a page on a slow device can scale the node budgets once (a micro benchmark); tests keep the default 1 */
function setScale(x){ scale=clamp(+x||1,0.02,8); }

/* ============================ the search engine ============================ */
var TTN=1<<19, TM=TTN-1, tk=null, tg=null, tvv=null, td=null, tf=null, tm=null, gen=0;
function ttInit(){ if(tk) return; tk=new Int32Array(TTN); tg=new Int32Array(TTN); tvv=new Int32Array(TTN); td=new Int8Array(TTN); tf=new Uint8Array(TTN); tm=new Int8Array(TTN); }
function mul32(a){ return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return (t^(t>>>14))|0; }; }
function searcherFor(cf){ return cf._S||(cf._S=makeSearcher(cf)); }

function makeSearcher(cf){
  var P=cf.P, N=cf.N, K=cf.k, MAXP=240, MAXM=8, i;
  var BBuf=new Int8Array((2+MAXP*MAXM)*N), V=[], MV=[];
  for(i=0;i<2+MAXP*MAXM;i++) V.push(BBuf.subarray(i*N,(i+1)*N));
  for(i=0;i<MAXP;i++) MV.push(new Int8Array(MAXM));
  var CW=new Int8Array(MAXP*MAXM), CN=new Int8Array(MAXP*MAXM), CG=new Int16Array(MAXP*MAXM), CT=new Int32Array(MAXP*MAXM), CS=new Int32Array(MAXP*MAXM), ORD=new Int8Array(MAXP*MAXM);
  var PH1=new Int32Array(MAXP), PH2=new Int32Array(MAXP), PS=new Int8Array(MAXP);
  var rf=mul32(0x4D414E+P*131+(K?1:2)*977+cf.T), z1=new Int32Array(N*128), z2=new Int32Array(N*128), S1, S2;
  for(i=0;i<N*128;i++){ z1[i]=rf(); z2[i]=rf(); } S1=rf(); S2=rf();
  var R=E.newRes(false), OUT={next:0}, CYC=new Int8Array(N);
  var nodes=0, limit=0, aborted=false, cut=false, exact=false, ws=4, wx=5, wv=4, osCycle=!K&&cf.cycle!=="off", cycNeed=cf.cycle==="three"?2:1;
  var st0=P, st1=2*P+1;

  function termVal(b,s){ var d=s===0?b[st0]-b[st1]:b[st1]-b[st0]; return d>0?WIN+d*SC:d<0?-WIN+d*SC:0; }
  function cycVal(b,s){ var j; for(j=0;j<N;j++) CYC[j]=b[j]; E.sweepOwn(cf,CYC); return termVal(CYC,s); }
  /* the static evaluation for the seat s to move, in units of 1/8 seed */
  function evalPos(b,s){
    var o=1-s, ms=s*(P+1), os=o*(P+1), sa=0, sb=0, v, p, x, vm=0, vo=0;
    for(p=0;p<P;p++){ sa+=b[ms+p]; sb+=b[os+p]; }
    v=(b[ms+P]-b[os+P])*SC;
    if(K){
      v+=ws*(sa-sb);
      for(p=0;p<P;p++){ x=b[ms+p]; if(x>0&&(x-(P-p))%(2*P+1)===0) { v+=wx; break; } }    // an extra turn is waiting (the chain is worth more, but one is a good sign)
    } else {
      v+=(ws>>1)*(sa-sb);
      for(p=0;p<P;p++){ x=b[ms+p]; if(x===1||x===2) vm++; x=b[os+p]; if(x===1||x===2) vo++; }
      v+=wv*(vo-vm);
    }
    return v;
  }
  /* negamax with alpha-beta; b = the board, s = the seat to move (the position is not over), lc = the ply of the last capture (Oware cycles) */
  function nega(depth,alpha,beta,s,b,ply,lc){
    if(++nodes>limit){ aborted=true; return 0; }
    var j, c, h1=0, h2=0, n, mv, base, i2, cb, w, sc, tv, ttMove=-1, oa=alpha, ob=beta, slot, best, bm, v, jj, a, key, t2;
    for(j=0;j<N;j++){ c=b[j]; h1^=z1[j*128+c]; h2^=z2[j*128+c]; }
    if(s){ h1^=S1; h2^=S2; }
    if(osCycle){
      PH1[ply]=h1; PH2[ply]=h2; PS[ply]=s;
      c=0; for(j=ply-1;j>=lc&&j>=0;j--) if(PH1[j]===h1&&PH2[j]===h2&&PS[j]===s) c++;
      if(c>=cycNeed) return cycVal(b,s);
    }
    if((depth<=0&&!exact)||ply>=MAXP-2){ cut=true; return evalPos(b,s); }
    slot=(h1>>>0)&TM;
    if(tg[slot]===gen&&tk[slot]===h2){
      tv=tvv[slot]; var fl=tf[slot];
      if(td[slot]>=depth||tv>=WIN-4000||tv<=-WIN+4000){
        if(fl===0) return tv;
        if(fl===1){ if(tv>alpha) alpha=tv; } else if(tv<beta) beta=tv;
        if(alpha>=beta) return tv;
      }
      ttMove=tm[slot];
    }
    mv=MV[ply]; n=E.gen(cf,b,s,mv);
    if(n===0){ cut=true; return evalPos(b,s); }
    base=ply*MAXM;
    for(i2=0;i2<n;i2++){
      cb=V[2+base+i2]; for(j=0;j<N;j++) cb[j]=b[j];
      E.play(cf,cb,s,mv[i2],R);
      w=E.after(cf,cb,s,R,OUT);
      CW[base+i2]=w; CN[base+i2]=OUT.next; CG[base+i2]=R.gain;
      sc=(R.extra?600:0)+R.gain*8+(K?mv[i2]:0)-(R.forfeit?5:0)+(mv[i2]===ttMove?5000:0);
      if(w){ tv=termVal(cb,s); CT[base+i2]=tv; sc+=tv>0?100000:tv<0?-100000:0; }
      CS[base+i2]=sc; ORD[base+i2]=i2;
    }
    for(a=1;a<n;a++){ t2=ORD[base+a]; sc=CS[base+t2]; j=a-1; while(j>=0&&CS[base+ORD[base+j]]<sc){ ORD[base+j+1]=ORD[base+j]; j--; } ORD[base+j+1]=t2; }
    best=-INF; bm=-1;
    for(jj=0;jj<n;jj++){
      i2=ORD[base+jj]; cb=V[2+base+i2];
      if(CW[base+i2]) v=CT[base+i2];
      else if(CN[base+i2]===s) v=nega(depth,alpha,beta,s,cb,ply+1,CG[base+i2]>0?ply+1:lc);
      else v=-nega(exact?depth:depth-1,-beta,-alpha,1-s,cb,ply+1,CG[base+i2]>0?ply+1:lc);
      if(aborted) return 0;
      if(v>best){ best=v; bm=mv[i2]; if(v>alpha){ alpha=v; if(alpha>=beta) break; } }
    }
    slot=(h1>>>0)&TM; tg[slot]=gen; tk[slot]=h2; td[slot]=depth>127?127:depth; tvv[slot]=best; tf[slot]=best<=oa?2:best>=ob?1:0; tm[slot]=bm;
    return best;
  }
  /* run(b0, s, pits, opt): iterative deepening over the root pits. opt {depth, nodes, full (all root scores, for the noisy levels), exact (never cut by depth),
     ws, wx, wv (evaluation weights), seen (the engine's repeat record: root moves into a repeated position end the game)}.
     Returns {score (for s, units of 1/8 seed), move (a pit), ties, scores {pit: score}, depth, nodes, exact (searched to the end of the game), proof}. */
  function runBoard(b0,s,pits,opt){
    gen++; ws=opt.ws==null?4:opt.ws; wx=opt.wx==null?5:opt.wx; wv=opt.wv==null?4:opt.wv;
    limit=opt.nodes; nodes=0; aborted=false; exact=!!opt.exact;
    var root=V[0], d, moves=pits.slice(), res={score:0,move:moves[0],ties:[moves[0]],scores:{},depth:0,nodes:0,exact:false,proof:false}, j, ci;
    if(!moves.length) return res;
    for(j=0;j<N;j++) root[j]=b0[j];
    var maxD=exact?1:opt.depth, cbuf=V[1];
    for(d=1;d<=maxD;d++){
      var best=-INF, ties=[], lo=-INF, sc={}, ok=true, v, p, lim, ww, ending;
      cut=false;
      { var h1=0, h2=0, c0; for(j=0;j<N;j++){ c0=root[j]; h1^=z1[j*128+c0]; h2^=z2[j*128+c0]; } if(s){ h1^=S1; h2^=S2; } PH1[0]=h1; PH2[0]=h2; PS[0]=s; }
      for(ci=0;ci<moves.length;ci++){
        p=moves[ci]; lim=opt.full?-INF:lo;
        for(j=0;j<N;j++) cbuf[j]=root[j];
        E.play(cf,cbuf,s,p,R); ww=E.after(cf,cbuf,s,R,OUT);
        var capd=R.gain>0, nxt=OUT.next;
        if(ww) v=termVal(cbuf,s);
        else if(osCycle&&!capd&&opt.seen&&(opt.seen[E.posKey(Array.prototype.slice.call(cbuf),nxt)]||0)>=cycNeed) v=cycVal(cbuf,s);   // this move would repeat a position of the real game: the engine ends the game there
        else if(nxt===s) v=nega(exact?100:d,lim,INF,s,cbuf,1,capd?1:0);
        else v=-nega(exact?100:d-1,-INF,-lim,1-s,cbuf,1,capd?1:0);
        if(aborted){ ok=false; break; }
        sc[p]=v;
        if(v>lo||opt.full){ if(v>best){ best=v; ties=[p]; lo=best-1; } else if(v===best) ties.push(p); }
      }
      if(!ok) break;
      res.depth=d; res.score=best; res.move=ties[0]; res.ties=ties; res.scores=sc;
      var front=ties.slice(); moves.forEach(function(x){ if(front.indexOf(x)<0) front.push(x); }); moves=front;
      if(best>=WIN-4000||best<=-WIN+4000){ res.proof=true; }
      if(!cut){ res.exact=true; break; }
      if(res.proof&&!opt.full){ break; }
    }
    res.nodes=nodes; stats.nodes+=nodes;
    return res;
  }
  function evalBoard(b,s,a,x,y){ ws=a==null?4:a; wx=x==null?5:x; wv=y==null?4:y; return evalPos(b,s); }
  return {runBoard:runBoard,evalBoard:evalBoard,termVal:termVal};
}

/* ============================ the personality layer ============================ */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }   // the brain's own RNG: never the game's G.rs
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return k==="easy"||k==="hard"||k==="expert"?k:"medium"; }
function freshTable(){ return {v:VER,games:0,wins:[0,0,0],plays:[0,0,0],hm:{games:0,moves:0,greedy:0},rec:{biggest:0,longest:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,Math.floor(x)):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=num(d.games,1e7);
    for(var i=0;i<3;i++){ t.plays[i]=num(d.plays&&d.plays[i],1e7); t.wins[i]=Math.min(t.plays[i],num(d.wins&&d.wins[i],1e7)); }
    if(d.hm){ t.hm.games=num(d.hm.games,1e7); t.hm.moves=num(d.hm.moves,1e8); t.hm.greedy=Math.min(t.hm.moves,num(d.hm.greedy,1e8)); }
    if(d.rec){ t.rec.biggest=num(d.rec.biggest,999); t.rec.longest=num(d.rec.longest,9999); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }
function brainOf(G,s){
  var ai=G.ai; if(!ai||typeof ai!=="object"||!ai.b) ai=G.ai={v:VER,b:{}};
  var b=ai.b[s]; if(b&&b.om&&typeof b.t==="number") return b;
  var h=hash(G.players.map(function(q){ return q.name; }).join("|")+"|"+G.rs+"|"+G.o.version+"|"+s), t=readTable();
  var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];   // lean a little toward what has won on this device
  var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
  b=ai.b[s]={id:s,t:k,r:(h^0x9e3779b9)>>>0,om:{n:0,caps:0,extras:0},seen:0,sc:0,mood:"balanced",greedy:t.hm.moves>=40?t.hm.greedy/t.hm.moves:0.25,said:-9,bigCap:0};
  return b;
}
/* the opponent model: one public move at a time (G.last), read at this seat's own turn */
function observe(G,b){
  var L=G.last; if(!L||L.ply<=b.seen||L.s===b.id){ if(L&&L.ply>b.seen) b.seen=L.ply; return; }
  b.seen=L.ply; var m=b.om; m.n++;
  if(L.gain>0) m.caps++;
  if(L.extra) m.extras++;
}
/* mood from the last search score (behind = bold, ahead = reserved) and the temperament nudge; returns the evaluation weights */
function readStyle(G,b){
  var m=b.om, agg=m.n>=3?(m.caps+m.extras)/m.n:0.3;
  var mood=b.sc>=6*SC?"reserved":b.sc<=-6*SC?"bold":"balanced"; b.mood=mood;
  var ws=4, wx=5, wv=4;
  if(b.t===1){ ws=3; wx=6; wv=3; } else if(b.t===2){ ws=5; wx=4; wv=5; }
  if(mood==="bold"){ wx+=1; ws-=1; } else if(mood==="reserved"){ ws+=1; }
  if(agg>0.45) wv+=1;
  return {ws:ws,wx:wx,wv:wv};
}
function timed(f,skill){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.stack||e); r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>150) stats.over150++;
  var k=stats.by[skill]||(stats.by[skill]={calls:0,totalMs:0,maxMs:0,over150:0,over50:0}); k.calls++; k.totalMs+=d; if(d>k.maxMs) k.maxMs=d; if(d>150) k.over150++; if(d>50) k.over50++;
  return r;
}

/* ============================ the decision ============================ */
function inList(L,m){ for(var i=0;i<L.length;i++) if(L[i].t===m.t&&L[i].p===m.p&&L[i].s===m.s) return true; return false; }
function budget(T){ return Math.max(200,Math.round(T.nodes*scale)); }
function swappedBoard(G){ var P=G.P, b=G.b.slice(), i; for(i=0;i<=P;i++){ b[i]=G.b[P+1+i]; b[P+1+i]=G.b[i]; } return b; }
/* the pie rule: swap exactly when taking over the first player's side is worth clearly more than the best move */
function swapDecision(G,s,S,T,sty,pits){
  var o={depth:Math.min(T.depth,12),nodes:Math.min(budget(T),60000),full:false,ws:sty.ws,wx:sty.wx,wv:sty.wv};
  var cf=E.cfgOf(G), mine=S.runBoard(G.b,s,pits,o), sb=swappedBoard(G), buf=new Int8Array(16), n=E.gen(cf,sb,1-s,buf), ps=[], i;
  for(i=0;i<n;i++) ps.push(buf[i]);
  if(!ps.length) return false;
  var theirs=S.runBoard(sb,1-s,ps,o);
  return -theirs.score>mine.score+SC;     // as the swapper I would be on the other side of what the first player now faces
}
function chooseTie(G,s,ties,b,S,sty,cf){
  var best=ties[0], bs=-1e18, i, tmp=new Int8Array(cf.N), r=E.newRes(false), out={next:0};
  for(i=0;i<ties.length;i++){
    var j; for(j=0;j<cf.N;j++) tmp[j]=G.b[j];
    E.play(cf,tmp,s,ties[i],r); E.after(cf,tmp,s,r,out);
    var sc=S.evalBoard(tmp,s,sty.ws,sty.wx,sty.wv)+(r.extra?3:0)+(r.gain?1:0)+rnd(b)*1.5;
    if(sc>bs){ bs=sc; best=ties[i]; }
  }
  return best;
}
function searchMove(G,s,L,b,T,sk){
  var cf=E.cfgOf(G), S=searcherFor(cf), sty=readStyle(G,b), SW=null, i;
  var sows=L.filter(function(m){ return m.t==="sow"; }), pits=sows.map(function(m){ return m.p; });
  for(i=0;i<L.length;i++) if(L[i].t==="swap") SW=L[i];
  ttInit();
  if(SW&&pits.length){ if(swapDecision(G,s,S,T,sty,pits)) return SW; }
  if(!sows.length) return L[0];
  /* oversight: a random legal move, as the level allows (never at Hard / Expert, and never when only one move exists) */
  if(T.blunder&&sows.length>1&&rnd(b)<T.blunder){ b.sc=0; return sows[Math.floor(rnd(b)*sows.length)]; }
  var res=S.runBoard(G.b,s,pits,{depth:T.depth,nodes:budget(T),full:T.full,ws:sty.ws,wx:sty.wx,wv:sty.wv,seen:G.seen});
  b.sc=clamp(res.score>=WIN-4000?(res.score-WIN)+60*SC:res.score<=-WIN+4000?(res.score+WIN)-60*SC:res.score,-60*SC,60*SC);
  var p;
  if(T.full&&T.noise){   // the noisy levels: every root move has a score, add a random slip to each
    var bs=-1e18, bc=res.move, k;
    for(k in res.scores){ var sc2=res.scores[k]+(rnd(b)*2-1)*T.noise; if(sc2>bs){ bs=sc2; bc=+k; } }
    p=bc;
  } else p=res.ties.length>1?chooseTie(G,s,res.ties,b,S,sty,cf):res.move;
  for(i=0;i<sows.length;i++) if(sows[i].p===p) return sows[i];
  return sows[0];
}
function decide(G,s){
  var sk=skillOf(G,s), L=null, mv=null;
  var r=timed(function(){
    L=E.legal(G,s); if(!L.length) return null;
    var b=brainOf(G,s); observe(G,b);
    if(L.length===1) return L[0];
    return searchMove(G,s,L,b,TIER[sk],sk);
  },sk);
  mv=r;
  if(L&&L.length&&(!mv||!inList(L,mv))){ try{ mv=E.defaultMove(G,s,{plain:true})||L[0]; }catch(e){ mv=L[0]; } }
  return mv;
}
/* the baseline for the tournament: a uniformly random legal move (its own seeded stream) */
var bseed=12345;
function seedBaseline(n){ bseed=(n>>>0)||1; }
function baseline(G,s,rf){
  var L=E.legal(G,s); if(!L.length) return null;
  var x; if(rf) x=rf(); else { bseed=(Math.imul(bseed,1664525)+1013904223)>>>0; x=bseed/4294967296; }
  var nonSwap=L.filter(function(m){ return m.t!=="swap"; });
  return nonSwap.length?nonSwap[Math.floor(x*nonSwap.length)]:L[0];
}
/* exact solve for tests and the Expert endgame: the final store difference (the seat to move minus the other, sweeps included) when the whole game
   below this position was searched, else {exact:false}. nodes = the budget. */
function solve(G,nodes){
  ttInit(); var cf=E.cfgOf(G), S=searcherFor(cf), s=G.cur, pits=E.legalPits(G,s);
  if(!pits.length) return {score:null,nodes:0,exact:false,move:-1};
  var r=S.runBoard(G.b,s,pits,{depth:99,nodes:nodes||2e7,full:false,exact:true,seen:G.seen});
  if(!r.exact) return {score:null,nodes:r.nodes,exact:false,move:r.move};
  var v=r.score, d=v>=WIN-4000?(v-WIN)/SC:v<=-WIN+4000?(v+WIN)/SC:0;
  return {score:d,nodes:r.nodes,exact:true,move:r.move,ties:r.ties};
}
/* the exact value of EVERY legal move: {pit: final difference for the mover} (tests: Rawlings' first-move tables); null entries when the budget ran out */
function solveMoves(G,nodes){
  ttInit(); var cf=E.cfgOf(G), S=searcherFor(cf), s=G.cur, pits=E.legalPits(G,s), out={}, i;
  for(i=0;i<pits.length;i++){
    var r=S.runBoard(G.b,s,[pits[i]],{depth:99,nodes:nodes||2e7,full:true,exact:true,seen:G.seen});
    var v=r.score; out[pits[i]]=r.exact?(v>=WIN-4000?(v-WIN)/SC:v<=-WIN+4000?(v+WIN)/SC:0):null;
  }
  return out;
}
/* a raw search for probes: {depth, nodes, full} */
function search(G,opt){
  ttInit(); var cf=E.cfgOf(G), S=searcherFor(cf), pits=E.legalPits(G,G.cur);
  return S.runBoard(G.b,G.cur,pits,{depth:opt.depth||8,nodes:opt.nodes||1e6,full:!!opt.full,ws:opt.ws,wx:opt.wx,wv:opt.wv,exact:!!opt.exact,seen:G.seen});
}

/* ============================ presentation: the pause before a move, and lines ============================ */
function think(G,s){
  try{
    if(!isCpu(G,s)) return 1;
    var b=brainOf(G,s), t=b.mood==="reserved"?1.25:b.mood==="bold"?0.85:1;
    return t;
  }catch(e){ return 1; }
}
var LINES={
  extra:[["Again!","One more turn.","Right back to me."],["Extra turn! Watch this!","Yes! Go again!","And another!"],["Ah. Again, then.","I'll take that turn.","Nicely placed."]],
  capture:[["That's mine now.","Thank you for those.","Captured."],["Got them! All mine!","Snatched!","Into my store they go!"],["A small capture.","I'll keep those safe.","Quietly done."]],
  big:[["That was a big one.","A good capture.","I'll take those."],["BOOM! Look at that haul!","Everything, mine!","What a capture!"],["A tidy capture, I think.","Those will be missed.","Nicely collected."]],
  win:[["Good game. I take it.","That's the one. Well played.","I win - nice game!"],["Mine! Told you!","The stores don't lie!","Another win for me!"],["A quiet win. Thank you.","Good game, thank you.","So it ends."]],
  lose:[["You got me. Well done.","Nicely played.","That was a fine game."],["No! Rematch!","I let you have that one.","Ugh, I misjudged it."],["Fair enough.","Good game.","I should have seen that."]],
  draw:[["A draw. Well fought.","Level. Good game.","Even game."],["A draw?! Again!","So close!","Nobody wins."],["A quiet draw.","Evenly matched.","So it ends."]],
  swap:[["I'll take that side.","Swapping, thank you.","That side looked better."],["Mine now! Swap!","Yoink!","Thanks for the opening!"],["I think I prefer that side.","A swap, if I may.","Switching."]],
  slam:[["Nothing to take there.","A grand slam captures nothing.","Not this time."],["Aw, no capture!","So close!","They stay on the board."],["Hm. Nothing.","As the rules say.","Pity."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* at most one short line per move from a computer seat, or null; ev = the events of the move that was just played */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, mover=-1, cap=null, extra=false, slam=false, swap=false;
    for(i=0;i<ev.length;i++){ e=ev[i]; if(e.e==="over") over=e; if((e.e==="sow"||e.e==="swap")&&mover<0) mover=e.s; if(e.e==="capture") cap=e; if(e.e==="extra") extra=true; if(e.e==="forfeit") slam=true; if(e.e==="swap") swap=true; }
    if(over){
      if(over.winner>=0){ var w=over.winner, l=1-w; if(isCpu(G,w)) return {s:w,text:line(G,w,"win")}; if(isCpu(G,l)) return {s:l,text:line(G,l,"lose")}; return null; }
      var cs=isCpu(G,0)?0:isCpu(G,1)?1:-1; return cs>=0?{s:cs,text:line(G,cs,"draw")}:null;
    }
    if(mover<0||!isCpu(G,mover)) return null;
    var b=brainOf(G,mover); if(G.ply-b.said<4) return null;
    var kind=null;
    if(swap) kind="swap";
    else if(cap&&cap.n>=6&&rnd(b)<0.8) kind="big";
    else if(cap&&rnd(b)<0.35) kind="capture";
    else if(slam&&rnd(b)<0.7) kind="slam";
    else if(extra&&rnd(b)<0.3) kind="extra";
    if(!kind) return null;
    b.said=G.ply; return {s:mover,text:line(G,mover,kind)};
  }catch(e2){ return null; }
}

/* ============================ learning at the end of a game (guarded) ============================ */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable(), s;
    for(s=0;s<2;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winner===s) t.wins[b.t]++;
      if(G.players[1-s].human){ t.hm.games++; t.hm.moves+=b.om.n; t.hm.greedy+=b.om.caps+b.om.extras; }
    }
    var big=0; G.log.forEach(function(e){ var m=/captures (\d+) seed/.exec(e.t||""); if(m&&+m[1]>big) big=+m[1]; });
    if(big>t.rec.biggest) t.rec.biggest=big;
    if(G.ply>t.rec.longest) t.rec.longest=G.ply;
    t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    if(t.hm.moves>100000){ t.hm.moves>>=1; t.hm.greedy>>=1; t.hm.games>>=1; }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,biggest:t.rec.biggest,longest:t.rec.longest,humanMoves:t.hm.moves,humanGreedy:t.hm.greedy}; }
function hasDecisions(){ return true; }

MC.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,WIN:WIN,SC:SC,stats:stats,
  decide:decide,baseline:baseline,seedBaseline:seedBaseline,solve:solve,solveMoves:solveMoves,search:search,think:think,react:react,line:line,finish:finish,records:records,
  hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,readTable:readTable,brainOf:brainOf,observe:observe,readStyle:readStyle,skillOf:skillOf,_searcherFor:searcherFor};
if(typeof module!=="undefined"&&module.exports) module.exports=MC.Brain;
})(typeof window!=="undefined"?window:globalThis);
