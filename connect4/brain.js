/* CONNECT 4 - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Perfect information, so the skill is search. Four levels (G.players[s].skill: easy / medium (alias normal) / hard / expert):
     Easy    depth 2, a full-width look at every move with a noisy evaluation, and a 28% chance per move of an oversight (a random legal move).
             A person who sets up a double threat beats it; it never plays an illegal move.
     Medium  depth 4, a small noise and a 6% oversight.
     Hard    iterative deepening alpha-beta with a transposition table, centre-first and threat-first move ordering, forced-block and
             poisoned-column pruning, an open-threes/twos evaluation, a NODE budget (not a clock, so a game is deterministic from its seed and a
             saved game continues identically) tuned to stay under about 150 ms a move on the 4-core laptop; exact (perfect) play once the search
             reaches the end of the game.
     Expert  the same engine with about 8x the nodes (it plays the endgame exactly from many more empty cells); it never loses a won position
             that its search can see through to the end, and never makes an oversight.
   Engines: a bitboard-free windows engine (every k-window keeps a disc count per colour, the evaluation and the win test are incremental) for
   Classic, 5-in-a-Row and every grid size and connect-N; the same engine with pops (a column shift) for PopOut and 5-in-a-Row + PopOut; Pop 10 has
   its own short search over keeps (a keeper chain) because it is a different game. The solver reproduces Pascal Pons' exact scores (score = the
   number of discs the winner still holds when the game ends, +1; 0 draw, negative a loss).
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold /
   reserved) that nudges the evaluation weights (bold values its own open threes, reserved values blocking), a mood read from the last search score
   (behind = bold, ahead = reserved), an in-game opponent model read from the public moves (how often the opponent makes threats, plays the centre,
   pops), light learning across games in localStorage 'bg_ai_connect4' (versioned, bounded, try/catch: wins per temperament, and how often a human
   on this device missed a one-move block, which makes Hard and Expert prefer moves that set a one-move trap), a sanity filter (never an illegal
   move, a won position is always taken) and short lines. Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var C4=g.Connect4, E=C4&&C4.Engine, KEY="bg_ai_connect4", VER=1;
if(!E||C4.Brain) return;
var NOTE="Connect 4 is a game of pure thought: Easy slips often, Medium looks four moves ahead, Hard looks far ahead, and Expert plays the endgame perfectly.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
var WIN=1000, INF=30000;
/* node budgets (tuned by the speed probe in BG_audit/games/connect4/speed.js; RULES.md section 7 has the measured milliseconds) */
var TIER={
  easy:  {depth:2, nodes:4000,   full:true,  noise:26, blunder:0.28},
  medium:{depth:4, nodes:30000,  full:true,  noise:4,  blunder:0.06},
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

/* ============================ the search engine (windows, incremental) ============================ */
var CFG={};
var TTN=1<<19, TM=TTN-1, tk=null, tg=null, tvv=null, td=null, tf=null, tm=null, gen=0;
function ttInit(){ if(tk) return; tk=new Int32Array(TTN); tg=new Int32Array(TTN); tvv=new Int16Array(TTN); td=new Int8Array(TTN); tf=new Uint8Array(TTN); tm=new Int16Array(TTN); }
function mul32(a){ return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return (t^(t>>>14))|0; }; }
function buildCfg(W,H,K){
  var N=W*H, DX=[1,0,1,1], DY=[0,1,1,-1], wins=[], c, r, d, i, cnt=new Int32Array(N+1);
  for(c=0;c<W;c++) for(r=0;r<H;r++) for(d=0;d<4;d++){
    var ec=c+(K-1)*DX[d], er=r+(K-1)*DY[d]; if(ec<0||ec>=W||er<0||er>=H) continue;
    var cl=[]; for(i=0;i<K;i++) cl.push((c+i*DX[d])*H+(r+i*DY[d]));
    wins.push(cl); cl.forEach(function(x){ cnt[x]++; });
  }
  var NW=wins.length, wOff=new Int32Array(N+1), wList=new Int16Array(wins.length*K), fill=new Int32Array(N);
  for(i=0;i<N;i++) wOff[i+1]=wOff[i]+cnt[i];
  wins.forEach(function(cl,w){ cl.forEach(function(x){ wList[wOff[x]+fill[x]++]=w; }); });
  var V=new Int32Array(K+2); V[1]=1; for(i=2;i<K;i++) V[i]=V[i-1]*5; V[K]=0; V[K+1]=0;
  var ORD=new Int8Array(W), cols=[]; for(c=0;c<W;c++) cols.push(c);
  cols.sort(function(a,b){ var da=Math.abs(2*a-(W-1)), db=Math.abs(2*b-(W-1)); return da-db||a-b; });
  for(c=0;c<W;c++) ORD[c]=cols[c];
  var rf=mul32(0xC4C4+W*131+H*17+K), z1=new Int32Array(2*N), z2=new Int32Array(2*N);
  for(i=0;i<2*N;i++){ z1[i]=rf(); z2[i]=rf(); }
  var cfg={W:W,H:H,K:K,N:N,NW:NW,wOff:wOff,wList:wList,V:V,ORD:ORD,z1:z1,z2:z2,S1:rf(),S2:rf()};
  cfg.S=makeSearcher(cfg);
  return cfg;
}
function cfgFor(G){ var key=G.W+"x"+G.H+"k"+G.k; return CFG[key]||(CFG[key]=buildCfg(G.W,G.H,G.k)); }

function makeSearcher(cfg){
  var W=cfg.W,H=cfg.H,K=cfg.K,N=cfg.N,NW=cfg.NW,wOff=cfg.wOff,wList=cfg.wList,V=cfg.V,ORD=cfg.ORD,z1=cfg.z1,z2=cfg.z2,S1=cfg.S1,S2=cfg.S2,KM1=K-1,KM2=K-2;
  var cells=new Int8Array(N), hts=new Int8Array(W), cnt=new Int8Array(2*NW), lines=new Int32Array(2), onb=new Int32Array(2), qn=new Int32Array(2), fixd=new Uint8Array(W), ee=new Int32Array(2);
  var h1=0, h2=0, cap=0, nodes=0, limit=0, aborted=false, popMode=false, wa=1, wd=1;
  var mvc=new Int16Array(80*24), mvs=new Int32Array(80*24), psv=new Int8Array(4096), psp=0;

  function put(idx,p){
    cells[idx]=p+1; h1^=z1[p*N+idx]; h2^=z2[p*N+idx];
    var o=p*NW, qq=(1-p)*NW, e=wOff[idx+1], i, w, a, b;
    for(i=wOff[idx];i<e;i++){
      w=wList[i]; a=cnt[o+w]; b=cnt[qq+w];
      if(b===0) ee[p]+=V[a+1]-V[a]; else if(a===0) ee[1-p]-=V[b];
      cnt[o+w]=a+1; if(a+1===K) lines[p]++;
    }
  }
  function clear(idx,p){
    cells[idx]=0; h1^=z1[p*N+idx]; h2^=z2[p*N+idx];
    var o=p*NW, qq=(1-p)*NW, e=wOff[idx+1], i, w, a, b;
    for(i=wOff[idx];i<e;i++){
      w=wList[i]; a=cnt[o+w]; b=cnt[qq+w];
      if(a===K) lines[p]--;
      if(b===0) ee[p]+=V[a-1]-V[a]; else if(a===1) ee[1-p]+=V[b];
      cnt[o+w]=a-1;
    }
  }
  function winsAt(idx,p){ var o=p*NW, e=wOff[idx+1]; for(var i=wOff[idx];i<e;i++) if(cnt[o+wList[i]]===KM1) return true; return false; }
  /* ordering gain of a disc of p at idx: new open threes of its own (x4) and open threes of the opponent it covers (x2) */
  function gain(idx,p){
    var o=p*NW, qq=(1-p)*NW, e=wOff[idx+1], s=0, w;
    for(var i=wOff[idx];i<e;i++){ w=wList[i]; if(cnt[o+w]===KM2&&cnt[qq+w]===0) s+=4; else if(cnt[qq+w]===KM2&&cnt[o+w]===0) s+=2; }
    return s;
  }
  function staticEval(p){ var v=Math.round(wa*ee[p]-wd*ee[1-p]); return v>800?800:v<-800?-800:v; }
  function popApply(c,p){
    var base=c*H, h=hts[c], r;
    psv[psp++]=h; for(r=0;r<h;r++) psv[psp++]=cells[base+r];
    for(r=0;r<h;r++) clear(base+r,cells[base+r]-1);
    for(r=1;r<h;r++) put(base+r-1,psv[psp-h+r]-1);
    hts[c]=h-1; onb[p]--;
  }
  function popUndo(c,p){
    var base=c*H, h=hts[c]+1, r, start=psp-(h+1);
    for(r=0;r<h-1;r++) clear(base+r,cells[base+r]-1);
    for(r=0;r<h;r++) put(base+r,psv[start+1+r]-1);
    hts[c]=h; onb[p]++; psp=start;
  }
  function ttProbe(k1,k2){ var slot=(k1>>>0)&TM; return (tg[slot]===gen&&tk[slot]===k2)?slot:-1; }

  /* ----- drop-only search (Classic, 5-in-a-Row): forced blocks, poisoned columns, Pons scoring ----- */
  function sDrop(depth,alpha,beta,p,nb,ply){
    if(++nodes>limit){ aborted=true; return 0; }
    if(nb>=cap) return 0;
    var qq=1-p, i, c, h, idx, thr=0, thrC=-1, base=ply*24, n=0, oa=alpha, ob=beta;
    for(i=0;i<W;i++){ c=ORD[i]; h=hts[c]; if(h<H&&winsAt(c*H+h,p)) return WIN+((cap+1-nb)>>1); }
    for(i=0;i<W;i++){ c=ORD[i]; h=hts[c]; if(h<H&&winsAt(c*H+h,qq)){ thr++; thrC=c; } }
    if(thr>1) return -(WIN+((cap-nb)>>1));
    if(depth<=0) return staticEval(p);
    var k1=h1^(p?S1:0), k2=h2^(p?S2:0), slot=ttProbe(k1,k2), ttMove=-1;
    if(slot>=0){
      var tv=tvv[slot], fl=tf[slot];
      if(td[slot]>=depth||tv>=WIN||tv<=-WIN){
        if(fl===0) return tv;
        if(fl===1){ if(tv>alpha) alpha=tv; } else if(tv<beta) beta=tv;
        if(alpha>=beta) return tv;
      }
      ttMove=tm[slot];
    }
    if(thr===1){ mvc[base]=thrC; mvs[base]=0; n=1; }
    else for(i=0;i<W;i++){
      c=ORD[i]; h=hts[c]; if(h>=H) continue;
      if(h+1<H&&winsAt(c*H+h+1,qq)) continue;                     // a poisoned column: the opponent wins on top of it
      idx=c*H+h; mvc[base+n]=c; mvs[base+n]=gain(idx,p)*8+(W-Math.abs(2*c-(W-1)))+(c===ttMove?1000:0); n++;
    }
    if(n===0) return -(WIN+((cap-nb)>>1));
    var a, b2, cc, ss;
    for(a=1;a<n;a++){ cc=mvc[base+a]; ss=mvs[base+a]; b2=a-1; while(b2>=0&&mvs[base+b2]<ss){ mvc[base+b2+1]=mvc[base+b2]; mvs[base+b2+1]=mvs[base+b2]; b2--; } mvc[base+b2+1]=cc; mvs[base+b2+1]=ss; }
    var best=-INF, bm=-1, v, j;
    for(j=0;j<n;j++){
      c=mvc[base+j]; idx=c*H+hts[c];
      put(idx,p); hts[c]++;
      v=-sDrop(depth-1,-beta,-alpha,qq,nb+1,ply+1);
      hts[c]--; clear(idx,p);
      if(aborted) return 0;
      if(v>best){ best=v; bm=c; if(v>alpha){ alpha=v; if(alpha>=beta) break; } }
    }
    slot=(k1>>>0)&TM; tg[slot]=gen; tk[slot]=k2; td[slot]=depth>127?127:depth; tvv[slot]=best; tf[slot]=best<=oa?2:best>=ob?1:0; tm[slot]=bm;
    return best;
  }

  /* ----- pop search (PopOut): drops and pops, no forced-move shortcuts (a pop can undo a threat) ----- */
  function sPop(depth,alpha,beta,p,ply){
    if(++nodes>limit){ aborted=true; return 0; }
    var qq=1-p, i, c, h, idx, base=ply*24, n=0, oa=alpha, ob=beta, canDrop=qn[p]-onb[p]>0;
    if(canDrop) for(i=0;i<W;i++){ c=ORD[i]; h=hts[c]; if(h<H&&!fixd[c]&&winsAt(c*H+h,p)) return WIN+depth; }
    if(depth<=0) return staticEval(p);
    var k1=h1^(p?S1:0), k2=h2^(p?S2:0), slot=ttProbe(k1,k2), ttMove=-1;
    if(slot>=0){
      var tv=tvv[slot], fl=tf[slot];
      if(td[slot]>=depth){
        if(fl===0) return tv;
        if(fl===1){ if(tv>alpha) alpha=tv; } else if(tv<beta) beta=tv;
        if(alpha>=beta) return tv;
      }
      ttMove=tm[slot];
    }
    if(canDrop) for(i=0;i<W;i++){ c=ORD[i]; h=hts[c]; if(h>=H||fixd[c]) continue; idx=c*H+h; mvc[base+n]=c; mvs[base+n]=gain(idx,p)*8+(W-Math.abs(2*c-(W-1)))+(c===ttMove?1000:0); n++; }
    for(i=0;i<W;i++){ c=ORD[i]; if(fixd[c]||hts[c]===0||cells[c*H]!==p+1) continue; mvc[base+n]=100+c; mvs[base+n]=(W-Math.abs(2*c-(W-1)))-6+(100+c===ttMove?1000:0); n++; }
    if(n===0) return 0;
    var a, b2, cc, ss;
    for(a=1;a<n;a++){ cc=mvc[base+a]; ss=mvs[base+a]; b2=a-1; while(b2>=0&&mvs[base+b2]<ss){ mvc[base+b2+1]=mvc[base+b2]; mvs[base+b2+1]=mvs[base+b2]; b2--; } mvc[base+b2+1]=cc; mvs[base+b2+1]=ss; }
    var best=-INF, bm=-1, v, j, code;
    for(j=0;j<n;j++){
      code=mvc[base+j];
      if(code<100){
        c=code; idx=c*H+hts[c]; put(idx,p); hts[c]++; onb[p]++;
        v=-sPop(depth-1,-beta,-alpha,qq,ply+1);
        onb[p]--; hts[c]--; clear(idx,p);
      } else {
        c=code-100; popApply(c,p);
        if(lines[p]>0) v=WIN+depth;
        else if(lines[qq]>0) v=-(WIN+depth);
        else v=-sPop(depth-1,-beta,-alpha,qq,ply+1);
        popUndo(c,p);
      }
      if(aborted) return 0;
      if(v>best){ best=v; bm=code; if(v>alpha){ alpha=v; if(alpha>=beta) break; } }
    }
    slot=(k1>>>0)&TM; tg[slot]=gen; tk[slot]=k2; td[slot]=depth>127?127:depth; tvv[slot]=best; tf[slot]=best<=oa?2:best>=ob?1:0; tm[slot]=bm;
    return best;
  }

  function load(G){
    cells.fill(0); hts.fill(0); cnt.fill(0); lines[0]=0; lines[1]=0; onb[0]=0; onb[1]=0; ee[0]=0; ee[1]=0; h1=0; h2=0; psp=0;
    var c, r, nfix=0, p;
    for(c=0;c<W;c++){ fixd[c]=G.fix.indexOf(c)>=0?1:0; if(fixd[c]) nfix++; }
    for(c=0;c<W;c++){ for(r=0;r<G.col[c].length;r++){ p=G.col[c][r]; put(c*H+r,p); if(!fixd[c]) onb[p]++; } hts[c]=G.col[c].length; }
    cap=(W-nfix)*H; qn[0]=G.q[0]; qn[1]=G.q[1]; popMode=!!G.o.pop;
  }
  /* run(G, L, opt): iterative deepening over the root moves in L (drops and pops; a swap is ignored here).
     opt {depth, nodes, full (a full window for every root move: all scores, for the noisy levels), wa, wd (evaluation weights)}.
     Returns {score (for the mover), move (a code: c, or 100 + c for a pop), ties [codes with the best score], scores {code: score},
     depth, nodes, exact, proof}. */
  function run(G,L,opt){
    load(G); gen++;
    var p=G.cur, nb=onb[0]+onb[1], moves=[], i, c, d;
    for(i=0;i<L.length;i++){ var m=L[i]; if(m.t==="drop") moves.push(m.c); else if(m.t==="pop") moves.push(100+m.c); }
    wa=opt.wa||1; wd=opt.wd||1; limit=opt.nodes; nodes=0; aborted=false;
    var res={score:0,move:moves[0],ties:[moves[0]],scores:{},depth:0,nodes:0,exact:false,proof:false};
    if(!moves.length) return res;
    moves.sort(function(a,b){ var ca=a%100, cb=b%100, da=Math.abs(2*ca-(W-1))+(a>=100?100:0), db=Math.abs(2*cb-(W-1))+(b>=100?100:0); return da-db||a-b; });
    var canDrop=popMode?qn[p]-onb[p]>0:true;
    if(canDrop) for(i=0;i<moves.length;i++){ c=moves[i]; if(c<100&&winsAt(c*H+hts[c],p)){ res.score=WIN+(popMode?64:((cap+1-nb)>>1)); res.move=c; res.ties=[c]; res.proof=true; res.exact=true; res.scores[c]=res.score; return res; } }
    var maxD=popMode?opt.depth:Math.min(opt.depth,cap-nb);
    for(d=1;d<=maxD;d++){
      var best=-INF, ties=[], lo=-INF, sc={}, ok=true, v, code, w;
      for(i=0;i<moves.length;i++){
        code=moves[i];
        var lim=opt.full?-INF:lo;
        if(code<100){
          c=code; var idx=c*H+hts[c]; put(idx,p); hts[c]++; if(popMode) onb[p]++;
          w=popMode?sPop(d-1,-INF,-lim,1-p,1):sDrop(d-1,-INF,-lim,1-p,nb+1,1);
          if(popMode) onb[p]--; hts[c]--; clear(idx,p);
          v=-w;
        } else {
          c=code-100; popApply(c,p);
          if(lines[p]>0) v=WIN+d; else if(lines[1-p]>0) v=-(WIN+d); else v=-sPop(d-1,-INF,-lim,1-p,1);
          popUndo(c,p);
        }
        if(aborted){ ok=false; break; }
        sc[code]=v;
        if(v>lo||opt.full){ if(v>best){ best=v; ties=[code]; lo=best-1; } else if(v===best) ties.push(code); }
      }
      if(!ok) break;
      res.depth=d; res.score=best; res.move=ties[0]; res.ties=ties; res.scores=sc;
      var front=ties.slice(); moves.forEach(function(x){ if(front.indexOf(x)<0) front.push(x); }); moves=front;
      if(best>=WIN||best<=-WIN){ res.proof=true; if(!popMode) res.exact=true; break; }
      if(!popMode&&d>=cap-nb){ res.exact=true; break; }
    }
    res.nodes=nodes; stats.nodes+=nodes;
    return res;
  }
  /* the number of columns where seat p could complete a window right now (own immediate wins) */
  function threatCount(G,p){ load(G); var n=0, c; for(c=0;c<W;c++){ if(hts[c]<H&&!fixd[c]&&winsAt(c*H+hts[c],p)) n++; } return n; }
  /* the evaluation (open threes / twos) from seat p's view with weights */
  function evalFor(G,p,a,b){ load(G); wa=a||1; wd=b||1; return staticEval(p); }
  return {run:run,threatCount:threatCount,evalFor:evalFor};
}

/* ============================ the personality layer ============================ */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }   // the brain's own RNG: never the game's G.rs
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return k==="easy"||k==="hard"||k==="expert"?k:"medium"; }
function freshTable(){ return {v:VER,games:0,wins:[0,0,0],plays:[0,0,0],hm:{games:0,missed:0,forks:0},rec:{fastest:0,longest:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,Math.floor(x)):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=num(d.games,1e7);
    for(var i=0;i<3;i++){ t.plays[i]=num(d.plays&&d.plays[i],1e7); t.wins[i]=Math.min(t.plays[i],num(d.wins&&d.wins[i],1e7)); }
    if(d.hm){ t.hm.games=num(d.hm.games,1e7); t.hm.missed=Math.min(t.hm.games,num(d.hm.missed,1e7)); t.hm.forks=Math.min(t.hm.games,num(d.hm.forks,1e7)); }
    if(d.rec){ t.rec.fastest=num(d.rec.fastest,999); t.rec.longest=num(d.rec.longest,999); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }
function brainOf(G,s){
  var ai=G.ai; if(!ai||typeof ai!=="object"||!ai.b) ai=G.ai={v:VER,b:{}};
  var b=ai.b[s]; if(b&&b.om&&typeof b.t==="number") return b;
  var p=G.players[s], h=hash(G.players.map(function(q){ return q.name; }).join("|")+"|"+G.rs+"|"+G.o.version+"|"+s), t=readTable();
  var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];   // lean a little toward what has won on this device
  var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
  b=ai.b[s]={id:s,t:k,r:(h^0x9e3779b9)>>>0,om:{n:0,thr:0,centre:0,pops:0},seen:0,sc:0,mood:"balanced",weak:t.hm.games>=5?t.hm.missed/t.hm.games:0.3,said:-9,myThr:0};
  return b;
}
/* the opponent model: one public move at a time (G.last), read at this seat's own turn */
function observe(G,b){
  var L=G.last; if(!L||L.ply<=b.seen||L.s===b.id){ if(L&&L.ply>b.seen) b.seen=L.ply; return; }
  b.seen=L.ply; var m=b.om; m.n++;
  if(L.kind==="drop"||L.kind==="put"){ if(Math.abs(L.c-(G.W-1)/2)<=1) m.centre++; }
  if(L.kind==="pop") m.pops++;
  if(E.winCols(G,L.s).length>0&&!G.over) m.thr++;
}
/* mood from the last search score (behind = bold, ahead = reserved) and the temperament nudge; returns the evaluation weights */
function readStyle(G,b){
  var m=b.om, agg=m.n>=3?m.thr/m.n:0.3;
  var mood=b.sc>=60?"reserved":b.sc<=-60?"bold":"balanced"; b.mood=mood;
  var wa=1, wd=1;
  if(b.t===1){ wa*=1.25; wd*=0.85; } else if(b.t===2){ wa*=0.85; wd*=1.25; }
  if(mood==="bold"){ wa*=1.1; wd*=0.92; } else if(mood==="reserved"){ wa*=0.92; wd*=1.1; }
  if(agg>0.4) wd*=1.08;
  return {wa:Math.round(wa*100)/100,wd:Math.round(wd*100)/100};
}
function timed(f,skill){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.stack||e); r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>150) stats.over150++;
  var k=stats.by[skill]||(stats.by[skill]={calls:0,totalMs:0,maxMs:0,over150:0,over50:0}); k.calls++; k.totalMs+=d; if(d>k.maxMs) k.maxMs=d; if(d>150) k.over150++; if(d>50) k.over50++;
  return r;
}

/* ============================ Pop 10 (its own short search over keeper chains) ============================ */
function mini(G,cols){ return {W:G.W,H:G.H,k:G.k,col:cols}; }
function cloneCols(cols){ return cols.map(function(a){ return a.slice(); }); }
/* the most discs seat s can keep by popping now (a depth-limited DFS: each keeper shifts its column) */
function chain(M,s,depth){
  if(depth<=0) return 0; var best=0, c;
  for(c=0;c<M.W;c++){
    if(!M.col[c].length||M.col[c][0]!==s||E.runsThrough(M,c,0,s).length===0) continue;
    var save=M.col[c].slice(); M.col[c].shift(); var v=1+chain(M,s,depth-1); M.col[c]=save; if(v>best) best=v;
  }
  return best;
}
/* worth of a grid for seat s after its turn: what it could keep later minus three times what the opponent can keep at once */
function p10score(cols,G,s){ var M=mini(G,cols); return chain(M,s,3)-3*chain(M,1-s,4); }
function pop10(G,s,L,b,T){
  var ph=G.phase, best=null, bs=-1e9, i, sk=skillOf(G,s), rnd0=sk==="easy"?0.35:sk==="medium"?0.08:0;
  if(rnd0&&rnd(b)<rnd0) return L[Math.floor(rnd(b)*L.length)];
  function noise(){ return sk==="easy"?rnd(b)*6:sk==="medium"?rnd(b)*0.8:rnd(b)*0.01; }
  for(i=0;i<L.length;i++){
    var m=L[i], sc=0, cols;
    if(ph==="fill"||ph==="put"){
      cols=cloneCols(G.col); cols[m.c].push(s);
      sc=p10score(cols,G,s)+(ph==="fill"?-Math.abs(m.c-(G.W-1)/2)*0.05:0);
    } else {   // pop: a keeper chain first, else the best (pop, put-back) turn
      var M=mini(G,cloneCols(G.col)), keeper=E.runsThrough(M,m.c,0,s).length>0;
      M.col[m.c].shift();
      if(keeper) sc=100+10*(1+chain(M,s,4));
      else {
        var bp=-1e9, pc;
        for(pc=0;pc<G.W;pc++){ if(M.col[pc].length>=G.H) continue; if(pc===m.c&&G.col.some(function(a,ci){ return ci!==m.c&&a.length<G.H; })) continue;
          var c2=cloneCols(M.col); c2[pc].push(s); var v=p10score(c2,G,s); if(v>bp) bp=v; }
        sc=bp===-1e9?-50:bp;
      }
    }
    sc+=noise();
    if(sc>bs){ bs=sc; best=m; }
  }
  return best;
}

/* ============================ the decision ============================ */
function moveCode(m){ return m.t==="drop"?m.c:100+m.c; }
function inList(L,m){ for(var i=0;i<L.length;i++) if(L[i].t===m.t&&L[i].c===m.c&&L[i].s===m.s) return true; return false; }
function fromCode(L,code){ for(var i=0;i<L.length;i++) if(L[i].t!=="swap"&&moveCode(L[i])===code) return L[i]; return null; }
function budget(T){ return Math.max(200,Math.round(T.nodes*scale)); }
/* the opening swap (House pie rule): swap exactly when the position after the first disc is worse for the mover than for the mover's opponent */
function swapDecision(G,s,S,T,sty){
  var L2=E.legal(G,s).filter(function(m){ return m.t!=="swap"; });
  var r=S.run(G,L2,{depth:Math.min(T.depth,10),nodes:Math.min(budget(T),60000),full:false,wa:sty.wa,wd:sty.wd});
  return r.score<-25;
}
function searchMove(G,s,L,b,T,sk){
  var cfg=cfgFor(G), S=cfg.S, sty=readStyle(G,b), SW=null, i;
  var drops=L.filter(function(m){ return m.t!=="swap"; });
  for(i=0;i<L.length;i++) if(L[i].t==="swap") SW=L[i];
  if(SW){ if(swapDecision(G,s,S,T,sty)) return SW; }
  if(!drops.length) return L[0];
  ttInit();
  /* oversight: a random legal move, as the level allows (never at Hard / Expert, and never when only one move exists) */
  if(T.blunder&&drops.length>1&&rnd(b)<T.blunder){ b.sc=0; return drops[Math.floor(rnd(b)*drops.length)]; }
  var res=S.run(G,drops,{depth:T.depth,nodes:budget(T),full:T.full,wa:sty.wa,wd:sty.wd});
  b.sc=res.score>=WIN?500:res.score<=-WIN?-500:clamp(res.score,-500,500);
  var code;
  if(T.full&&T.noise){   // the noisy levels: every root move has a score, add a random slip to each
    var bs=-1e9, bc=res.move, k;
    for(k in res.scores){ var sc=res.scores[k]+(rnd(b)*2-1)*T.noise; if(sc>bs){ bs=sc; bc=+k; } }
    code=bc;
  } else code=res.ties.length>1?chooseTie(G,s,res.ties,b,S,sty,sk):res.move;
  var m=fromCode(drops,code);
  return m||drops[0];
}
/* among equally good moves: style (the weighted evaluation after the move) plus a trap bonus when this device's humans miss blocks */
function chooseTie(G,s,ties,b,S,sty,sk){
  var best=ties[0], bs=-1e9, i;
  var wk=(sk==="hard"||sk==="expert")?b.weak:0;
  for(i=0;i<ties.length;i++){
    var code=ties[i], H1=E.clone(G), r=E.apply(H1,code<100?{t:"drop",s:s,c:code}:{t:"pop",s:s,c:code-100});
    if(!r.ok) continue;
    var sc=(H1.over&&H1.winner===s)?1e6:S.evalFor(H1,s,sty.wa,sty.wd);
    if(!H1.over) sc+=wk*40*S.threatCount(H1,s);                 // a one-move threat is a trap for a player who misses blocks
    sc+=rnd(b)*0.5;
    if(sc>bs){ bs=sc; best=code; }
  }
  return best;
}
function decide(G,s){
  var sk=skillOf(G,s), L=null, mv=null;
  var r=timed(function(){
    L=E.legal(G,s); if(!L.length) return null;
    var b=brainOf(G,s); observe(G,b);
    if(L.length===1) return L[0];
    if(G.o.version==="pop10") return pop10(G,s,L,b,TIER[sk]);
    return searchMove(G,s,L,b,TIER[sk],sk);
  },sk);
  mv=r;
  if(L&&L.length&&(!mv||!inList(L,mv))){ try{ mv=E.defaultMove(G,s,{plain:true})||L[0]; }catch(e){ mv=L[0]; } }
  if(mv&&G.ai&&G.ai.b[s]){ var br=G.ai.b[s]; if(mv.t==="drop"||mv.t==="pop"){ try{ var H1=E.clone(G); E.apply(H1,mv); br.myThr=H1.over?0:E.winCols(H1,s).length; }catch(e){} } }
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
/* exact solve for tests and the Expert endgame: the Pons score for the seat to move (drop-only games), or null when the node budget ran out */
function solve(G,nodes){
  ttInit(); var cfg=cfgFor(G), S=cfg.S, L=E.legal(G,G.cur).filter(function(m){ return m.t!=="swap"; });
  var r=S.run(G,L,{depth:99,nodes:nodes||2e7,full:false,wa:1,wd:1});
  if(!r.exact) return {score:null,nodes:r.nodes,exact:false,move:r.move};
  var v=r.score; return {score:v>=WIN?v-WIN:v<=-WIN?v+WIN:0,nodes:r.nodes,exact:true,move:r.move,ties:r.ties};
}
/* a raw search for probes: {depth, nodes, full} */
function search(G,opt){
  ttInit(); var cfg=cfgFor(G), S=cfg.S, L=E.legal(G,G.cur).filter(function(m){ return m.t!=="swap"; });
  return S.run(G,L,{depth:opt.depth||8,nodes:opt.nodes||1e6,full:!!opt.full,wa:opt.wa||1,wd:opt.wd||1});
}

/* ============================ presentation: the pause before a move, and lines ============================ */
function think(G,s){
  try{
    if(!isCpu(G,s)) return 1;
    var b=brainOf(G,s), t=b.mood==="reserved"?1.25:b.mood==="bold"?0.85:1;
    if(E.winCols(G,s).length||E.winCols(G,1-s).length) t*=1.15;
    return t;
  }catch(e){ return 1; }
}
var LINES={
  threat:[["I smell a win.","That might hurt.","Careful, now."],["Block that if you can!","Got you cornered!","Three... and counting!"],["Hmm. A little pressure.","I'll just leave that there.","Something to think about."]],
  win:[["Four in a row! Good game.","That's the one. Well played.","I win - nice game!"],["Connected! Told you!","Four! Too easy!","Another one for the board!"],["Oh. That's four. How nice.","Good game, thank you.","A quiet finish."]],
  lose:[["You got me. Well done.","Nicely played.","That was a fine four."],["No! Rematch!","I let you have that one.","Ugh, I missed it."],["Fair enough.","Good game.","I should have seen that."]],
  draw:[["A draw. Well fought.","The grid is full.","Even game."],["A draw?! Again!","Close one!","Nobody wins."],["A quiet draw.","Evenly matched.","So it ends."]],
  pop:[["A pop. Nice and tidy.","Down they go.","Rearranging."],["Pop! Watch them fall!","Surprise!","Down goes the column!"],["A careful pop.","Let's change things a little.","Pop."]],
  swap:[["I'll take that position.","Swapping, thank you.","That looked good."],["Mine now! Swap!","Yoink!","Thanks for the opening!"],["I think I prefer that side.","A swap, if I may.","Switching."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* at most one short line per move from a computer seat, or null; ev = the events of the move that was just played */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, win=null, over=null, mover=-1, k;
    for(i=0;i<ev.length;i++){ e=ev[i]; if(e.e==="win") win=e; if(e.e==="over") over=e; if((e.e==="drop"||e.e==="pop"||e.e==="swap"||e.e==="put")&&mover<0) mover=e.s; }
    if(over){
      if(over.winner>=0){ var w=over.winner, l=1-w; if(isCpu(G,w)) return {s:w,text:line(G,w,"win")}; if(isCpu(G,l)) return {s:l,text:line(G,l,"lose")}; return null; }
      var cs=isCpu(G,0)?0:isCpu(G,1)?1:-1; return cs>=0?{s:cs,text:line(G,cs,"draw")}:null;
    }
    if(mover<0||!isCpu(G,mover)) return null;
    var b=brainOf(G,mover); if(G.ply-b.said<4) return null;
    var kind=null; e=ev[0];
    if(e.e==="swap") kind="swap"; else if(e.e==="pop"&&rnd(b)<0.5) kind="pop"; else if(!G.over&&G.phase==="play"&&E.winCols(G,mover).length&&rnd(b)<0.6) kind="threat";
    if(!kind) return null;
    b.said=G.ply; return {s:mover,text:line(G,mover,kind)};
  }catch(e2){ return null; }
}

/* ============================ learning at the end of a game (guarded) ============================ */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable(), s, humanLoss=false;
    for(s=0;s<2;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winner===s) t.wins[b.t]++;
      if(G.winner===s&&G.why==="four"&&G.players[1-s].human){
        t.hm.games++;
        if(b.myThr>0) t.hm.missed++;       // the cpu had a threat on the board and the person did not block it
        else t.hm.forks++;                 // the person lost to a double threat (or a threat made by the winning move itself)
      }
    }
    if(G.winner>=0&&G.why==="four"){ var plies=G.ply; if(!t.rec.fastest||plies<t.rec.fastest) t.rec.fastest=plies; }
    if(G.ply>t.rec.longest) t.rec.longest=G.ply;
    t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    if(t.hm.games>1000){ t.hm.games>>=1; t.hm.missed>>=1; t.hm.forks>>=1; }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,fastest:t.rec.fastest,longest:t.rec.longest,humanMisses:t.hm.missed,humanGames:t.hm.games}; }
function hasDecisions(){ return true; }

C4.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,WIN:WIN,stats:stats,
  decide:decide,baseline:baseline,seedBaseline:seedBaseline,solve:solve,search:search,think:think,react:react,line:line,finish:finish,records:records,
  hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,readTable:readTable,brainOf:brainOf,observe:observe,readStyle:readStyle,skillOf:skillOf,_cfgFor:cfgFor};
if(typeof module!=="undefined"&&module.exports) module.exports=C4.Brain;
})(typeof window!=="undefined"?window:globalThis);
