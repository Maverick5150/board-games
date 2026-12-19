/* CHECKERS - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Perfect information, so the skill is search. Four levels (G.players[s].skill: easy / medium (alias normal) / hard / expert):
     Easy    random with a little greed and no foresight: a 35% chance per move of a plain random move, otherwise it likes captures (the longer chain) and, only 45% of the time, steps out of reach of an
             immediate jump. It never plays an illegal move. A person who plans two moves ahead beats it.
     Medium  a four-ply look (plus the forced jumps that follow) with a noisy evaluation and a 10% chance per move of an oversight (a random legal move).
     Hard    iterative deepening negamax alpha-beta with a transposition table, killer / history / capture-first ordering, forced-jump extension (a position with a jump pending is searched on, and a
             single reply does not use up depth), draw detection inside the search (third repetition, the 40-move counter and the Russian counters through the engine's own Engine.dstep), an
             evaluation of material (man 100, king 160), advancement, back-row guard, centre control and mobility, and a NODE budget (not a clock, so a game is deterministic from its seed and a saved game
             continues identically) tuned for under about 40 ms a move on the 4-core laptop.
     Expert  the same engine with 6x the nodes (300,000; Hard has 50,000); it never makes an oversight.
   The search runs on typed arrays through the engine's own rules core (Engine.gen / play / dstep), so the brain can never disagree with the engine about a rule. The brain reads the game ONLY through
   Engine.snapshot(G, seat) (the public table: board, colours, counters, repetition record), never G.rs or G.log.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved) that nudges the evaluation weights, a mood read
   from the last search score (behind = bold, ahead = reserved), an in-game opponent model read from the public moves (how often the opponent jumps or crowns), light learning across games in
   localStorage 'bg_ai_checkers' (versioned, bounded, try/catch: wins per temperament and how greedy the humans on this device are), a sanity filter (never an illegal move) and short lines.
   Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var CK=g.Checkers, E=CK&&CK.Engine, KEY="bg_ai_checkers", VER=1;
if(!E||CK.Brain) return;
var NOTE="Checkers is a game of pure thought: Easy grabs what it can see, Medium looks a few moves ahead, Hard looks deep, and Expert looks deeper still and rarely errs.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
var WIN=30000, INF=2000000;
/* node budgets (tuned by the speed probe in BG_audit/games/checkers/speed.js; RULES.md has the measured milliseconds) */
var TIER={
  easy:  {depth:0, nodes:0,      noise:0,  blunder:0.35},
  medium:{depth:4, nodes:4000,   noise:10, blunder:0.10},
  hard:  {depth:63,nodes:50000,  noise:0,  blunder:0},
  expert:{depth:63,nodes:300000, noise:0,  blunder:0}
};
/* the bigger boards (International 10 x 10, Canadian 12 x 12): a node costs more there (a longer evaluation, longer king lines), so the Hard and Expert budgets are multiplied by SIZEF to keep the same milliseconds a move;
   the king is worth more on a big board where it flies the whole diagonal: KINGW (units of 1/100 man). 8 x 8 keeps the original numbers exactly. Both are measured in BG_audit/games/checkers (speed.js, tournament.js). */
var SIZEF={8:1,10:0.72,12:0.60};
var KINGW={8:160,10:250,12:250};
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
var TTN=1<<18, TM=TTN-1, tk=null, tg=null, tvv=null, td=null, tf=null, tm=null, gen=0;
function ttInit(){ if(tk) return; tk=new Int32Array(TTN); tg=new Int32Array(TTN); tvv=new Int32Array(TTN); td=new Int8Array(TTN); tf=new Uint8Array(TTN); tm=new Int32Array(TTN); }
function mul32(a){ return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return (t^(t>>>14))|0; }; }
function searcherFor(cf){ return cf._S||(cf._S=makeSearcher(cf)); }
var ADV=[0,1,2,4,6,9,13,20,26,30];

function makeSearcher(cf){
  var N=cf.N, W=cf.W, SL=cf.SL, MAXP=64, CAPM=(W>8?600:80), i, X=cf.X, Y=cf.Y, SB=cf.SL;   // CAPM: moves kept per ply (a flying king on a 10 x 10 / 12 x 12 board has many more than on 8 x 8)
  var BD=[], MB=[], MS=[], DC=[], HP1=new Int32Array(MAXP+2), HP2=new Int32Array(MAXP+2), IRR=new Int16Array(MAXP+2);
  for(i=0;i<MAXP+2;i++){ BD.push(new Int8Array(N)); MB.push(new Int8Array(CAPM*SL)); MS.push(new Int32Array(CAPM)); DC.push(new Int16Array(5)); }
  var rf=mul32(0x43484B+N*977+(cf.fly?1:0)), z1=new Int32Array(N*5), z2=new Int32Array(N*5), S1, S2;
  for(i=0;i<N*5;i++){ z1[i]=rf(); z2[i]=rf(); } S1=rf(); S2=rf();
  var R=E.newRes(), nodes=0, limit=0, aborted=false, qmax=8, killer=new Int32Array((MAXP+2)*2), hist=new Int32Array(N*N), rootRep=null, useRep=cf.reps>0;
  var wAdv=3, wBack=7, wCentre=4, wMob=2, wKing=KINGW[W]||160, tmpDC=new Int16Array(5);
  var centreLo=(W>>1)-2, centreHi=(W>>1)+1;      // the 4 x 4 centre block, whatever the board size
  var mateAdj=(W>8);                              // the 8 x 8 search keeps its original transposition-table behaviour exactly (a transposed mate may then be reported a few plies off; the win itself is real); the big boards store mate distances properly
  var BKC=(W===8)?2:Math.round(W/4);              // back-row men that count for the guard: 2 on 8 x 8, 3 on 10 x 10 and 12 x 12
  var advT=new Int16Array(W);                     // advancement value by rows advanced: the 8 x 8 table as it was; a bigger board stretches the same curve over its rows (the last row is worth the same)
  for(i=0;i<W;i++){ if(W===8) advT[i]=ADV[i]; else { var ap=i*7/(W-1), alo=Math.floor(ap), ahi=alo<7?alo+1:7; advT[i]=Math.round(ADV[alo]+(ADV[ahi]-ADV[alo])*(ap-alo)); } }

  function hashOf(b,c){ var h1=0,h2=0,j,p; for(j=0;j<N;j++){ p=b[j]; if(p){ h1^=z1[j*5+p]; h2^=z2[j*5+p]; } } if(c){ h1^=S1; h2^=S2; } return [h1,h2]; }
  /* the static evaluation for colour c to move, in units of 1/100 man */
  function evalPos(b,c){
    var v=0, j, p, pc, sgn, r, x, y, backC=[0,0], mob=0, sq, d, t, centre;
    for(j=0;j<N;j++){
      p=b[j]; if(!p) continue;
      pc=(p-1)&1; sgn=(pc===c)?1:-1; x=X[j]; y=Y[j];
      centre=(x>=centreLo&&x<=centreHi&&y>=centreLo&&y<=centreHi);
      if(p<3){
        r=pc===0?y:(W-1-y);
        v+=sgn*(100+wAdv*advT[r]);
        if(r===W-1) v+=sgn*0;
        if(pc===0?y===0:y===W-1) backC[pc]++;
        if(centre) v+=sgn*wCentre;
        // mobility: free forward squares
        if(pc===0){ if(cf.NB[0][j]>=0&&b[cf.NB[0][j]]===0) mob+=sgn; if(cf.NB[1][j]>=0&&b[cf.NB[1][j]]===0) mob+=sgn; }
        else { if(cf.NB[2][j]>=0&&b[cf.NB[2][j]]===0) mob+=sgn; if(cf.NB[3][j]>=0&&b[cf.NB[3][j]]===0) mob+=sgn; }
      } else {
        v+=sgn*wKing;
        if(centre) v+=sgn*(wCentre+2);
        if(cf.fly&&x===y) v+=sgn*5;
        for(d=0;d<4;d++){ t=cf.NB[d][j]; if(t>=0&&b[t]===0) mob+=sgn; }
      }
    }
    v+=wBack*((backC[c]>BKC?BKC:backC[c])-(backC[1-c]>BKC?BKC:backC[1-c]));
    v+=wMob*mob;
    return v;
  }
  function packMove(buf,off){ var len=buf[off]; return buf[off+2]|(buf[off+1+len]<<7)|(len<<14); }
  /* negamax with alpha-beta; b = the board (not over), c = colour to move, ply from the root, h1/h2 = the position hash, irr = ply of the last irreversible move, dc = draw counters */
  function nega(depth,alpha,beta,c,b,ply,h1,h2,irr){
    if(++nodes>limit){ aborted=true; return 0; }
    var buf=MB[ply], sc=MS[ply], n, j, k, off, v, best, oa=alpha, ob=beta, slot, ttMove=-1, nd, cb, hc1, hc2, why, p, cnt, pm, a, bi, len, from, to, tmp, man, cap, m;
    // repetition
    if(useRep&&ply>0){
      HP1[ply]=h1; HP2[ply]=h2;
      for(j=ply-2;j>=irr&&j>=0;j-=2) if(HP1[j]===h1&&HP2[j]===h2) return 0;
      if(irr===0&&rootRep){ cnt=rootRep.get(h1); if(cnt!==undefined&&cnt>=2) return 0; }
    }
    if(ply>=MAXP-2){ return evalPos(b,c); }
    n=E.gen(cf,b,c,buf,CAPM);
    if(n===0){ cnt=0; for(j=0;j<N;j++){ p=b[j]; if(p&&((p-1)&1)===c) cnt++; } return (cnt>0&&!cf.stuckLoses)?0:-WIN+ply; }
    var jump=buf[1]===1;
    if(depth<=0){
      if(!jump||depth<=-qmax||ply>=MAXP-4){ return evalPos(b,c); }
      if(!cf.must){ v=evalPos(b,c); if(v>=beta) return v; if(v>alpha) alpha=v; }
    }
    slot=(h1>>>0)&TM;
    if(tg[slot]===gen&&tk[slot]===h2){
      var tv=tvv[slot], fl=tf[slot];
      if(mateAdj){ if(tv>WIN-200) tv-=ply; else if(tv<-WIN+200) tv+=ply; }   // a mate score is stored as a distance from the stored node, read back as a distance from this root
      if(td[slot]>=depth&&depth>0){
        if(fl===0) return tv;
        if(fl===1){ if(tv>alpha) alpha=tv; } else if(tv<beta) beta=tv;
        if(alpha>=beta) return tv;
      }
      ttMove=tm[slot];
    }
    // order the moves: the transposition move, longer chains, crownings, killers, history
    for(j=0;j<n;j++){
      off=j*SL; len=buf[off]; pm=packMove(buf,off); v=0;
      if(pm===ttMove) v+=1000000;
      if(buf[off+1]===1) v+=1000*(len-1);
      else {
        from=buf[off+2]; to=buf[off+3]; p=b[from];
        if(p<3&&cf.promo[c][to]) v+=5000;
        if(pm===killer[ply*2]) v+=900; else if(pm===killer[ply*2+1]) v+=800;
        v+=hist[from*N+to]>>2;
        if(p<3){ v+=(c===0?(Y[to]-Y[from]):(Y[from]-Y[to]))*3; }
      }
      sc[j]=v;
    }
    best=-INF; bi=-1;
    for(k=0;k<n;k++){
      // pick the best remaining move
      a=k; for(j=k+1;j<n;j++) if(sc[j]>sc[a]) a=j;
      if(a!==k){ tmp=sc[a]; sc[a]=sc[k]; sc[k]=tmp; var o1=k*SL, o2=a*SL, q; for(q=0;q<SL;q++){ var t2=buf[o1+q]; buf[o1+q]=buf[o2+q]; buf[o2+q]=t2; } }
      off=k*SL; cb=BD[ply+1]; for(j=0;j<N;j++) cb[j]=b[j];
      man=b[buf[off+2]]<3; E.play(cf,cb,buf,off,R); cap=R.nc;
      // child hash: lift the piece, drop it, remove the captured
      hc1=h1^S1; hc2=h2^S2;
      from=R.from; to=R.to; p=R.piece;
      hc1^=z1[from*5+p]^z1[to*5+cb[to]]; hc2^=z2[from*5+p]^z2[to*5+cb[to]];
      for(j=0;j<cap;j++){ hc1^=z1[R.cs[j]*5+R.cp[j]]; hc2^=z2[R.cs[j]*5+R.cp[j]]; }
      // draw counters
      var d0=DC[ply], d1=DC[ply+1]; for(j=0;j<5;j++) d1[j]=d0[j];
      why=E.dstep(cf,d1,cb,c,man,cap>0,R.crowned);
      if(why){ v=0; }
      else {
        nd=(n===1)?depth:depth-1;
        v=-nega(nd,-beta,-alpha,1-c,cb,ply+1,hc1,hc2,(man||cap>0)?ply+1:irr);
      }
      if(aborted) return 0;
      if(v>best){ best=v; bi=k; if(v>alpha){ alpha=v; if(alpha>=beta){
        if(buf[off+1]===0){ pm=packMove(buf,off); if(killer[ply*2]!==pm){ killer[ply*2+1]=killer[ply*2]; killer[ply*2]=pm; } hist[buf[off+2]*N+buf[off+1+buf[off]]]+=depth*depth; }
        break; } } }
    }
    slot=(h1>>>0)&TM; tg[slot]=gen; tk[slot]=h2; td[slot]=depth>127?127:(depth<0?0:depth); tvv[slot]=(mateAdj&&best>WIN-200)?best+ply:(mateAdj&&best<-WIN+200)?best-ply:best; tf[slot]=best<=oa?2:best>=ob?1:0; tm[slot]=bi>=0?packMove(buf,bi*SL):-1;
    return best;
  }
  /* run(state, opt): iterative deepening over the root moves. state = {b (array), c (colour to move), dc, seen (key -> count), L (the legal list [{path}])}.
     opt {depth, nodes, full (score every root move, for the noisy levels), w (weights), rnd}.
     Returns {score (for the mover, 1/100 man), move (index in L), ties [indexes], scores [per move], depth, nodes, proof}. */
  function run(st,opt){
    gen++; nodes=0; aborted=false; limit=opt.nodes; killer.fill?killer.fill(0):0; hist.fill?hist.fill(0):0;
    var w=opt.w||{}; wAdv=w.adv==null?3:w.adv; wBack=w.back==null?7:w.back; wCentre=w.centre==null?4:w.centre; wMob=w.mob==null?2:w.mob; wKing=w.king==null?(KINGW[W]||160):w.king;
    var c=st.c, L=st.L, nL=L.length, root=BD[0], j, d, ci, res={score:0,move:0,ties:[0],scores:[],depth:0,nodes:0,proof:false}, order=[], buf=MB[0];
    for(j=0;j<N;j++) root[j]=st.b[j];
    for(j=0;j<5;j++) DC[0][j]=st.dc[j];
    var hh=hashOf(root,c), h1=hh[0], h2=hh[1];
    HP1[0]=h1; HP2[0]=h2;
    rootRep=null;
    if(useRep&&st.seen){ rootRep=new Map(); var key; for(key in st.seen){ var bb=new Int8Array(N), q, cc=+key.charAt(key.length-1); for(q=0;q<N;q++) bb[q]=+key.charAt(q); var hk=hashOf(bb,cc); rootRep.set(hk[0],st.seen[key]); } }
    // the root moves as slots
    var slots=new Int8Array(nL*SL), pj, k2;
    for(j=0;j<nL;j++){ var pa=L[j].path; slots[j*SL]=pa.length; slots[j*SL+1]=E.isJump(cf,st.b,pa)?1:0; for(k2=0;k2<pa.length;k2++) slots[j*SL+2+k2]=pa[k2]; order.push(j); }
    var maxD=opt.depth, prev=null;
    for(d=1;d<=maxD;d++){
      var best=-INF, ties=[], lo=-INF, sc=new Array(nL), ok=true, v, lim;
      for(ci=0;ci<order.length;ci++){
        j=order[ci]; lim=opt.full?-INF:lo;
        var cb=BD[1]; for(k2=0;k2<N;k2++) cb[k2]=root[k2];
        var man=root[slots[j*SL+2]]<3, off=j*SL;
        E.play(cf,cb,slots,off,R);
        var cap=R.nc, hc1=h1^S1, hc2=h2^S2, from=R.from, to=R.to, p=R.piece, jj;
        hc1^=z1[from*5+p]^z1[to*5+cb[to]]; hc2^=z2[from*5+p]^z2[to*5+cb[to]];
        for(jj=0;jj<cap;jj++){ hc1^=z1[R.cs[jj]*5+R.cp[jj]]; hc2^=z2[R.cs[jj]*5+R.cp[jj]]; }
        var d1=DC[1]; for(jj=0;jj<5;jj++) d1[jj]=DC[0][jj];
        var why=E.dstep(cf,d1,cb,c,man,cap>0,R.crowned);
        if(why) v=0;
        else v=-nega(d-1,-INF,-lim,1-c,cb,1,hc1,hc2,(man||cap>0)?1:0);
        if(aborted){ ok=false; break; }
        sc[j]=v;
        if(v>lo||opt.full){ if(v>best){ best=v; ties=[j]; lo=best-1; } else if(v===best) ties.push(j); }
      }
      if(!ok) break;
      res.depth=d; res.score=best; res.move=ties[0]; res.ties=ties; res.scores=sc;
      var front=ties.slice(); order.forEach(function(x){ if(front.indexOf(x)<0) front.push(x); }); order=front;
      if(best>=WIN-200||best<=-WIN+200){ res.proof=true; if(!opt.full) break; }
    }
    res.nodes=nodes; stats.nodes+=nodes;
    return res;
  }
  function evalBoard(b,c,w){ w=w||{}; wAdv=w.adv==null?3:w.adv; wBack=w.back==null?7:w.back; wCentre=w.centre==null?4:w.centre; wMob=w.mob==null?2:w.mob; wKing=w.king==null?(KINGW[W]||160):w.king; return evalPos(b,c); }
  return {run:run,evalBoard:evalBoard};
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
function brainOf(G,s,snap){
  var ai=G.ai; if(!ai||typeof ai!=="object"||!ai.b) ai=G.ai={v:VER,b:{}};
  var b=ai.b[s]; if(b&&b.om&&typeof b.t==="number") return b;
  var sn=snap||E.snapshot(G,s);
  var h=hash(sn.players.map(function(q){ return q.name; }).join("|")+"|"+sn.sd+"|"+sn.o.version+"|"+s), t=readTable();
  var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];   // lean a little toward what has won on this device
  var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
  b=ai.b[s]={id:s,t:k,r:(h^0x9e3779b9)>>>0,om:{n:0,jumps:0,kings:0},seen:0,sc:0,mood:"balanced",greedy:t.hm.moves>=40?t.hm.greedy/t.hm.moves:0.25,said:-9};
  return b;
}
/* the opponent model: one public move at a time (the snapshot's last move), read at this seat's own turn */
function observe(snap,b){
  var L=snap.last; if(!L||L.ply<=b.seen||L.s===b.id){ if(L&&L.ply>b.seen) b.seen=L.ply; return; }
  b.seen=L.ply; var m=b.om; m.n++;
  if(L.caps&&L.caps.length>0) m.jumps++;
  if(L.crowned) m.kings++;
}
/* mood from the last search score (behind = bold, ahead = reserved) and the temperament nudge; returns the evaluation weights */
function readStyle(snap,b){
  var m=b.om, agg=m.n>=3?(m.jumps+m.kings)/m.n:0.3;
  var mood=b.sc>=150?"reserved":b.sc<=-150?"bold":"balanced"; b.mood=mood;
  var w={adv:3,back:7,centre:4,mob:2,king:KINGW[snap.W]||160};
  if(b.t===1){ w.adv=4; w.back=5; w.centre=5; w.mob=2; } else if(b.t===2){ w.adv=2; w.back=9; w.centre=4; w.mob=3; }
  if(mood==="bold"){ w.adv+=1; w.back-=2; } else if(mood==="reserved"){ w.back+=2; }
  if(agg>0.45) w.mob+=1;
  return w;
}
function timed(f,skill){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.stack||e); r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>150) stats.over150++;
  var k=stats.by[skill]||(stats.by[skill]={calls:0,totalMs:0,maxMs:0,over150:0,over50:0}); k.calls++; k.totalMs+=d; if(d>k.maxMs) k.maxMs=d; if(d>150) k.over150++; if(d>50) k.over50++;
  return r;
}

/* ============================ the decision ============================ */
function samePath(a,b){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++) if(a[i]!==b[i]) return false; return true; }
function inList(L,m){ for(var i=0;i<L.length;i++) if(L[i].t===m.t&&L[i].s===m.s&&samePath(L[i].path,m.path)) return true; return false; }
/* a rule set with flying kings costs about 20% more time per node (long diagonal scans), so the Hard and Expert budgets are smaller by that much (Medium's 4000 are a cap it rarely meets): the same milliseconds a move in every Version */
function budget(T,cf){ return Math.max(300,Math.round(T.nodes*scale*((cf&&cf.fly&&T.nodes>=20000)?0.82:1)*((cf&&T.nodes>=20000)?(SIZEF[cf.W]||1):1))); }
function stateOf(snap){
  var cf=E.cfgFor(snap.o), b=new Int8Array(snap.N), i; for(i=0;i<snap.N;i++) b[i]=snap.b[i];
  return {cf:cf,b:b,c:snap.col[snap.me],dc:snap.dc,seen:snap.seen,L:snap.legal};
}
/* Easy: a plain random move now and then, otherwise greed (jump chains, crowning) and a look at what can be jumped at once, which it heeds only part of the time */
function easyMove(snap,b,T){
  var L=snap.legal, st=stateOf(snap), cf=st.cf;
  if(rnd(b)<T.blunder) return L[Math.floor(rnd(b)*L.length)];
  var care=rnd(b)<0.45, best=null, bs=-1e9, i, nb=new Int8Array(cf.N), buf=new Int8Array(cf.SL*80), r=E.newRes(), sl=new Int8Array(cf.SL+2), k, n, exposed;
  for(i=0;i<L.length;i++){
    var pa=L[i].path, v=0, jj;
    sl[0]=pa.length; sl[1]=E.isJump(cf,st.b,pa)?1:0; for(jj=0;jj<pa.length;jj++) sl[2+jj]=pa[jj];
    for(k=0;k<cf.N;k++) nb[k]=st.b[k];
    E.play(cf,nb,sl,0,r);
    v+=r.nc*10+(r.crowned?6:0)+rnd(b)*4;
    if(care){ n=E.gen(cf,nb,1-st.c,buf,80); exposed=(n>0&&buf[1]===1)?(buf[0]-1):0; v-=exposed*8; }
    if(v>bs){ bs=v; best=L[i]; }
  }
  return best||L[0];
}
function searchMove(snap,b,T,sk){
  var L=snap.legal;
  if(sk==="easy") return easyMove(snap,b,T);
  var st=stateOf(snap), S=searcherFor(st.cf), sty=readStyle(snap,b), i;
  ttInit();
  if(T.blunder&&L.length>1&&rnd(b)<T.blunder){ b.sc=0; return L[Math.floor(rnd(b)*L.length)]; }
  var noisy=T.noise>0;
  var res=S.run(st,{depth:T.depth,nodes:budget(T,st.cf),full:noisy,w:sty});
  b.sc=clamp(res.score>=WIN-200?5000:res.score<=-WIN+200?-5000:res.score,-5000,5000);
  var mi;
  if(noisy){   // the noisy level: every root move has a score; add a random slip to each
    var bs=-1e18, bc=res.move, k;
    for(k=0;k<res.scores.length;k++){ if(res.scores[k]===undefined) continue; var sc2=res.scores[k]+(rnd(b)*2-1)*T.noise; if(sc2>bs){ bs=sc2; bc=k; } }
    mi=bc;
  } else mi=res.ties.length>1?res.ties[Math.floor(rnd(b)*res.ties.length)]:res.move;
  return L[mi]||L[0];
}
function decide(G,s){
  var sk=skillOf(G,s), L=null, mv=null;
  var r=timed(function(){
    var snap=E.snapshot(G,s); L=snap.legal; if(!L.length) return null;
    if(!snap.yourTurn) return null;
    var b=brainOf(G,s,snap); observe(snap,b);
    if(L.length===1) return {t:"move",s:s,path:L[0].path.slice()};
    var m=searchMove(snap,b,TIER[sk],sk);
    return {t:"move",s:s,path:m.path.slice()};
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
  return L[Math.floor(x*L.length)];
}
/* a raw search for probes and tests: {depth, nodes, full, w}; returns {score, move (the path), ties (paths), depth, nodes, scores {path text: score}} */
function search(G,opt){
  ttInit(); var snap=E.snapshot(G,G.cur), st=stateOf(snap), S=searcherFor(st.cf);
  var r=S.run(st,{depth:opt.depth||8,nodes:opt.nodes||1e6,full:!!opt.full,w:opt.w});
  var scores={}, i; for(i=0;i<snap.legal.length;i++) if(r.scores[i]!==undefined) scores[E.moveText(G.o,snap.legal[i].path,E.isJump(st.cf,st.b,snap.legal[i].path))]=r.scores[i];
  return {score:r.score,move:snap.legal.length?snap.legal[r.move].path.slice():null,ties:r.ties.map(function(j){ return snap.legal[j].path.slice(); }),depth:r.depth,nodes:r.nodes,proof:r.proof,scores:scores};
}
/* the static evaluation of the position for the seat to move (units of 1/100 man): for tests */
function evaluate(G){ var snap=E.snapshot(G,G.cur), st=stateOf(snap), S=searcherFor(st.cf); return S.evalBoard(st.b,st.c); }

/* ============================ presentation: the pause before a move, and lines ============================ */
function think(G,s){
  try{
    if(!isCpu(G,s)) return 1;
    var b=brainOf(G,s), t=b.mood==="reserved"?1.25:b.mood==="bold"?0.85:1;
    return t;
  }catch(e){ return 1; }
}
var LINES={
  jump:[["Got it.","Thank you for that.","Mine."],["Gotcha!","Jumped!","That one's mine!"],["A small capture.","Quietly done.","I'll take that."]],
  big:[["That was a long jump.","A good capture.","I'll take those."],["BOOM! Look at that chain!","All of them, mine!","What a jump!"],["A tidy chain, I think.","Those will be missed.","Nicely collected."]],
  king:[["Crowned.","A king, thank you.","I'll take the crown."],["King me!","Look who got crowned!","Royalty!"],["A quiet crowning.","Kinged.","So it goes."]],
  win:[["Good game. I take it.","That's the one. Well played.","I win - nice game!"],["Mine! Told you!","Checkmate - er, checkers!","Another win for me!"],["A quiet win. Thank you.","Good game, thank you.","So it ends."]],
  lose:[["You got me. Well done.","Nicely played.","That was a fine game."],["No! Rematch!","I let you have that one.","Ugh, I misjudged it."],["Fair enough.","Good game.","I should have seen that."]],
  draw:[["A draw. Well fought.","Level. Good game.","Even game."],["A draw?! Again!","So close!","Nobody wins."],["A quiet draw.","Evenly matched.","So it ends."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* at most one short line per move from a computer seat, or null; ev = the events of the move that was just played */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, mover=-1, nCap=0, king=false;
    for(i=0;i<ev.length;i++){ e=ev[i]; if(e.e==="over") over=e; if(e.e==="move"&&mover<0){ mover=e.s; nCap=e.n||0; } if(e.e==="king") king=true; }
    if(over){
      if(over.winner>=0){ var w=over.winner, l=1-w; if(isCpu(G,w)) return {s:w,text:line(G,w,"win")}; if(isCpu(G,l)) return {s:l,text:line(G,l,"lose")}; return null; }
      var cs=isCpu(G,0)?0:isCpu(G,1)?1:-1; return cs>=0?{s:cs,text:line(G,cs,"draw")}:null;
    }
    if(mover<0||!isCpu(G,mover)) return null;
    var b=brainOf(G,mover); if(G.ply-b.said<4) return null;
    var kind=null;
    if(nCap>=3&&rnd(b)<0.8) kind="big";
    else if(nCap>0&&rnd(b)<0.3) kind="jump";
    else if(king&&rnd(b)<0.5) kind="king";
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
      if(G.players[1-s].human){ t.hm.games++; t.hm.moves+=b.om.n; t.hm.greedy+=b.om.jumps+b.om.kings; }
    }
    var big=0; G.players.forEach(function(p){ if(p.st.longest>big) big=p.st.longest; });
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

CK.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,WIN:WIN,SIZEF:SIZEF,KINGW:KINGW,stats:stats,
  decide:decide,baseline:baseline,seedBaseline:seedBaseline,search:search,evaluate:evaluate,think:think,react:react,line:line,finish:finish,records:records,
  hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,readTable:readTable,brainOf:brainOf,observe:observe,readStyle:readStyle,skillOf:skillOf,_searcherFor:searcherFor};
if(typeof module!=="undefined"&&module.exports) module.exports=CK.Brain;
})(typeof window!=="undefined"?window:globalThis);
