/* YAHTZEE - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: the dice on the table, the seat's own scorecard (and everyone else's, which is public), the round. Yahtzee has no hidden
   information and the dice are rolled by the engine, so the only thing a brain could cheat with is the engine's random state G.rs: tests/brain_test.js proves a brain never
   reads it (changing G.rs, the log, the other brains and the seed never changes a decision).
   The core is an EXPECTIMAX over the dice of one turn and a VALUE FUNCTION over scorecards (not minimax: the other players never block anything in this game):
     - the 252 ways five dice can fall (multisets) and the 210 ways to keep some of them are enumerated once (statics());
     - for the card in front of it the brain values every multiset at the moment of writing it in a box:  points + Yahtzee bonus + upper bonus earned now + the value of the
       card that is left (the leaf);  then it works backwards through the rolls left: the value of dice with n rolls left = the better of writing them down or keeping the
       best subset and rolling the rest (the expected value over the 6^k outcomes).  One pass is about 30 000 operations; it is cached per scorecard.
   Skills differ in the LEAF and the depth (RULES.md section 8):
     easy    mostly random: it keeps the dice of the commonest value or a random few, stops early now and then, writes a random box (or the best one half the time). It
             never wastes a Yahtzee: five alike goes in the Yahtzee box (or the dearest allowed box).
     medium  greedy: one roll of look-ahead (it ignores that it may roll twice more), the leaf is the points of the box less a little of what that box usually ends with,
             plus a little sense for the upper bonus (it likes three of each number).
     hard    full look-ahead over every roll left in the turn; the leaf is a hand-made estimate of what the open boxes will earn (the usual average of each box, the
             chance of the upper bonus given what is still needed, the chance of Yahtzee bonuses while the Yahtzee box holds 50), tuned by its temperament.
     expert  the same look-ahead, the leaf is the EXACT value of the card from a dynamic-programming table (the optimal solitaire strategy: the expected final score of
             an empty card is 254.59, Verhoeff / Yahtzee Manifesto).  The table is yahtzee/table.js, loaded on demand (about 1 MB); until it has loaded, or for the Yatzy
             scorecard, or for House rules that change the future (RULES.md D14) it plays as Hard / uses the table as an approximation of the future.
   TRIPLE YAHTZEE (three cards in one game, the move is a box AND a column): the leaf is SEPARABLE over the three columns. The value of a position = the points being written now
   (+ the Yahtzee bonus, + an upper bonus earned now) + the sum over the three columns of the value of that column's state (which boxes are filled, the upper sum, whether its
   Yahtzee box holds 50): for Expert the exact single-card table above, for Hard the hand-made estimate. The Yahtzee flag of a column is 1 only while the extra-Yahtzee bonus is LIVE
   (all three Yahtzee boxes filled and the House bonus condition met), because only then does an extra Yahtzee pay; this is the one place where the three cards interact besides the
   shared dice. The brain picks the best (box, column) cell for each roll it might get, so the column choice is simply "the column whose state gains most" (an upper box goes to the
   column whose upper bonus it helps, an open Yahtzee box takes the Yahtzee, etc.). Easy / Medium are the same knowledge-limited players as before with the columns tied by the first
   column (Easy also picks columns at random). The table is exact for ONE card; for Triple it is an approximation (the cards share turns, the Joker works across columns): RULES.md
   section 8.3 says how good it is.
   Each computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved), its own random stream b.r (it never
   touches the game's G.rs), the last line it said.  Light learning across games in localStorage 'bg_ai_yahtzee' (versioned, bounded, try/catch: which temperament scores
   best on this device, personal records).  A decision never takes more than a few milliseconds once the table is loaded (tests/speed.js). */
(function(g){
"use strict";
var YZ=g.Yahtzee, E=YZ&&YZ.Engine, KEY="bg_ai_yahtzee", VER=1;
if(!E||YZ.Brain) return;
var NOTE="Yahtzee is dice, a scorecard and a little nerve. Easy keeps a few dice and writes anything down. Medium goes for the biggest score each turn. Hard weighs every box and the upper bonus. Expert has solved the whole game: it plays the best possible way.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* nothing here is sampled or timed: depth = rolls looked ahead (3 = all of them) */
var TIER={easy:{depth:0},medium:{depth:1},hard:{depth:3},expert:{depth:3}};
var scale=1, TUNE=null;
function tune(o){ TUNE=o||null; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }       // kept for the common API: every decision here is an exact computation, so it changes nothing
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,noTable:0,memoHits:0,memoMiss:0,tableMs:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
var UPPER_AT=E.UPPER_AT, FACE=E.FACE, TRI="triple", KEY_T=KEY+"_triple";
function keyOf(ver){ return ver===TRI?KEY_T:KEY; }

/* ---------- the per-device table (cross-game learning) ---------- */
function freshTable(){ return {v:VER,games:0,plays:[0,0,0],score:[0,0,0],rec:{best:0,yahtzees:0,bonuses:0,games:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(ver){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(keyOf(ver)); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){ t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.score[i]=num(d.score&&d.score[i],1e10); }
    if(d.rec){ t.rec.best=Math.floor(num(d.rec.best,ver===TRI?15000:5000)); t.rec.yahtzees=Math.floor(num(d.rec.yahtzees,1e7)); t.rec.bonuses=Math.floor(num(d.rec.bonuses,1e7)); t.rec.games=Math.floor(num(d.rec.games,1e7)); }
  }catch(e){}
  return t;
}
function writeTable(t,ver){ try{ var s=getStore(); if(s) s.setItem(keyOf(ver),JSON.stringify(t)); }catch(e){} }

/* ---------- helpers ---------- */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    /* the seed is made from what this seat can see (names, seat, the Version, the dice and card on the table), never from the game's RNG state G.rs */
    var sn=E.snapshot(G,s), t=readTable(G.o.version), h=hash(G.players[s].name+"|"+s+"|"+G.n+"|"+G.o.version+"|"+sn.round+"|"+sn.dice.join(",")+"|"+sn.firstSeat);
    var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*(t.score[i]/t.plays[i])/(G.o.version===TRI?780:260);
    var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
    b=G.ai.b[s]={t:k,r:(h^0x9e3779b9)>>>0,said:-99};
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}
function keyOfDice(d){ return d.slice().sort(function(a,b){ return a-b; }).join(""); }

/* ================= the dice: 252 multisets of five dice, 210 keeps (computed once) ================= */
var K=null;
function statics(){
  if(K) return K;
  var fact=[1,1,2,6,24,120], kpL=[], msL=[], cnt=[0,0,0,0,0,0,0], i, f, c, k, m;
  (function rec(face,left){
    if(face===7){
      var n=5-left, key="", ii, cc; for(ii=1;ii<=6;ii++) for(cc=0;cc<cnt[ii];cc++) key+=ii;
      var o={cnt:cnt.slice(),n:n,key:key}; if(n===5) msL.push(o); else kpL.push(o); return;
    }
    for(var c2=0;c2<=left;c2++){ cnt[face]=c2; rec(face+1,left-c2); }
    cnt[face]=0;
  })(1,5);
  var NK=kpL.length, NM=msL.length, msIx={}, kpIx={};
  for(m=0;m<NM;m++) msIx[msL[m].key]=m;
  for(k=0;k<NK;k++) kpIx[kpL[k].key]=k;
  var trStart=new Int32Array(NK+1), trM=[], trP=[];
  for(k=0;k<NK;k++){
    trStart[k]=trM.length; var r=5-kpL[k].n;
    for(m=0;m<NM;m++){
      var ok=true, den=1;
      for(f=1;f<=6;f++){ var d=msL[m].cnt[f]-kpL[k].cnt[f]; if(d<0){ ok=false; break; } den*=fact[d]; }
      if(ok){ trM.push(m); trP.push(fact[r]/den/Math.pow(6,r)); }
    }
  }
  trStart[NK]=trM.length;
  var subStart=new Int32Array(NM+1), subK=[];
  for(m=0;m<NM;m++){
    subStart[m]=subK.length;
    for(k=0;k<NK;k++){ var ok2=true; for(f=1;f<=6;f++) if(kpL[k].cnt[f]>msL[m].cnt[f]){ ok2=false; break; } if(ok2) subK.push(k); }
  }
  subStart[NM]=subK.length;
  var p5=new Float64Array(NM), five=new Uint8Array(NM), vals=[], ids=E.catIds("yahtzee"), np=new Int16Array(NM*13);
  for(m=0;m<NM;m++){
    var den2=1, v=[]; for(f=1;f<=6;f++){ den2*=fact[msL[m].cnt[f]]; for(c=0;c<msL[m].cnt[f];c++) v.push(f); if(msL[m].cnt[f]===5) five[m]=f; }
    p5[m]=120/den2/7776; vals.push(v);
    for(i=0;i<13;i++) np[m*13+i]=E.score("yahtzee",ids[i],v);
  }
  K={NK:NK,NM:NM,ms:msL,kp:kpL,msIx:msIx,kpIx:kpIx,trStart:trStart,trM:Int16Array.from(trM),trP:Float64Array.from(trP),subStart:subStart,subK:Int16Array.from(subK),p5:p5,five:five,vals:vals,np:np};
  return K;
}

/* ---- the turn: value of every multiset with j rerolls left.  F[0] = write it down now (given); G[j][k] = expected value of keeping k and rolling the rest with j rerolls
   left after this roll; F[j+1][m] = max(F[0][m], best G[j][k] over the keeps k inside m). ---- */
function plan(F0,R){
  var Kk=statics(), F=[F0], Gs=[], j, k, m, t, i, s;
  for(j=0;j<R;j++){
    var Fj=F[j], Gj=new Float64Array(Kk.NK);
    for(k=0;k<Kk.NK;k++){ s=0; for(t=Kk.trStart[k];t<Kk.trStart[k+1];t++) s+=Kk.trP[t]*Fj[Kk.trM[t]]; Gj[k]=s; }
    Gs.push(Gj);
    var Fn=new Float64Array(Kk.NM);
    for(m=0;m<Kk.NM;m++){ var best=F0[m]; for(i=Kk.subStart[m];i<Kk.subStart[m+1];i++){ var gv=Gj[Kk.subK[i]]; if(gv>best) best=gv; } Fn[m]=best; }
    F.push(Fn);
  }
  return {F:F,G:Gs};
}
function rootValue(pl,R){            // before the first roll, R = rerolls after it
  var Kk=statics(), s=0, m; for(m=0;m<Kk.NM;m++) s+=Kk.p5[m]*pl.F[R][m]; return s;
}

/* ================= the exact table: the optimal solitaire value of a scorecard ================= */
/* state = (S: which of the 13 boxes are filled, bit i = the i-th box in display order, u: the upper sum capped at 63 and collapsed to 0 when the bonus can no longer be
   reached, f: 1 when the Yahtzee box holds 50).  Entries are laid out S ascending, then u ascending, then f. */
var LY=null, NS=8192;
function layout(){
  if(LY) return LY;
  var off=new Int32Array(NS+1), uidx=new Uint8Array(NS*64), cu=new Uint8Array(NS*64), ul=new Array(NS), reachU=[], U, i, S, u, k;
  uidx.fill(255);
  for(U=0;U<64;U++){
    var set={0:1};
    for(i=0;i<6;i++) if(U>>i&1){ var nx={}, key; for(key in set){ for(k=0;k<=5;k++){ var v=+key+k*(i+1); nx[v>63?63:v]=1; } } set=nx; }
    reachU.push(Object.keys(set).map(Number).sort(function(a,b){ return a-b; }));
  }
  for(S=0;S<NS;S++){
    var maxRem=0; for(i=0;i<6;i++) if(!(S>>i&1)) maxRem+=5*(i+1);
    for(u=0;u<64;u++) cu[S*64+u]=u>=63?63:(u+maxRem<63?0:u);
    var seen={}, list=[]; reachU[S&63].forEach(function(r){ var c=cu[S*64+r]; if(!seen[c]){ seen[c]=1; list.push(c); } });
    list.sort(function(a,b){ return a-b; });
    for(i=0;i<list.length;i++) uidx[S*64+list[i]]=i;
    ul[S]=list; off[S+1]=off[S]+list.length*((S>>11&1)?2:1);
  }
  LY={off:off,uidx:uidx,cu:cu,ul:ul,total:off[NS]};
  return LY;
}
/* the value of the state (S, u, f) of the empty-bonus-35 official game from the loaded table, or -1 when there is none */
function tabValue(S,u,f){
  var L=LY, t=TAB.T; if(!t) return -1;
  var c=L.cu[S*64+(u>63?63:u)], ui=L.uidx[S*64+c]; if(ui===255) return -1;
  var yb=S>>11&1; return t[L.off[S]+ui*(yb?2:1)+(yb?f:0)]/TAB.scale;
}
/* the DP kernel for the OFFICIAL rules (5 dice, 3 rolls, forced Joker, Yahtzee bonus 100, upper bonus 35 at 63): the value of (S,u,f) given the values V (indexed by layout()) of
   every state with more boxes filled.  Used to BUILD the table (BG_audit/games/yahtzee/gen_table.js) and by the tests; the game itself never calls it. */
function makeKernel(mode){
  var free=mode==="free";           // free-choice Joker (Verhoeff, Wikipedia): any open box, Full House / Straights at full value once the matching upper box is filled
  var Kk=statics(), L=layout(), F0=new Float64Array(252), F1=new Float64Array(252), G0=new Float64Array(210), G1=new Float64Array(210);
  var off=L.off, uidx=L.uidx, cu=L.cu, np=Kk.np, five=Kk.five, trS=Kk.trStart, trM=Kk.trM, trP=Kk.trP, subS=Kk.subStart, subK=Kk.subK, p5=Kk.p5, NK=Kk.NK;
  return function(S,u,f,V){
    var open=(~S)&8191, m, b, t, k, s, best, pts, bonus, S2, u2, cr, f2, c2, idx, val, yb2, face, low, i, gv;
    for(m=0;m<252;m++){
      best=-1e9; face=five[m];
      if(free&&face!==0&&(S&2048)!==0){
        bonus=f?100:0; var sub=(S>>(face-1)&1)!==0;
        for(b=0;b<13;b++){
          if(!(open>>b&1)) continue;
          pts=(sub&&b>=8&&b<=10)?(b===8?25:b===9?30:40):np[m*13+b]; S2=S|(1<<b); u2=u; cr=0;
          if(b<6){ u2=u+pts; if(u<63&&u2>=63) cr=35; if(u2>63) u2=63; }
          c2=cu[S2*64+u2]; yb2=S2>>11&1; idx=off[S2]+uidx[S2*64+c2]*(yb2?2:1)+(yb2?f:0); val=pts+bonus+cr+V[idx]; if(val>best) best=val;
        }
      } else if(face!==0&&(S&2048)!==0){
        bonus=f?100:0;
        if(!(S>>(face-1)&1)){ b=face-1; pts=5*face; S2=S|(1<<b); u2=u+pts; cr=(u<63&&u2>=63)?35:0; if(u2>63) u2=63; c2=cu[S2*64+u2]; yb2=S2>>11&1; idx=off[S2]+uidx[S2*64+c2]*(yb2?2:1)+(yb2?f:0); val=pts+bonus+cr+V[idx]; if(val>best) best=val; }
        else{
          low=open&0x1FC0;
          if(low){
            for(b=6;b<13;b++) if(low>>b&1){ pts=b===8?25:b===9?30:b===10?40:5*face; S2=S|(1<<b); c2=cu[S2*64+u]; yb2=S2>>11&1; idx=off[S2]+uidx[S2*64+c2]*(yb2?2:1)+(yb2?f:0); val=pts+bonus+V[idx]; if(val>best) best=val; }
          } else {
            for(b=0;b<6;b++) if(open>>b&1){ S2=S|(1<<b); c2=cu[S2*64+u]; yb2=S2>>11&1; idx=off[S2]+uidx[S2*64+c2]*(yb2?2:1)+(yb2?f:0); val=bonus+V[idx]; if(val>best) best=val; }
          }
        }
      } else {
        for(b=0;b<13;b++){
          if(!(open>>b&1)) continue;
          pts=np[m*13+b]; S2=S|(1<<b); u2=u; cr=0; f2=f;
          if(b<6){ u2=u+pts; if(u<63&&u2>=63) cr=35; if(u2>63) u2=63; } else if(b===11) f2=pts===50?1:0;
          c2=cu[S2*64+u2]; yb2=S2>>11&1; idx=off[S2]+uidx[S2*64+c2]*(yb2?2:1)+(yb2?f2:0);
          val=pts+cr+V[idx]; if(val>best) best=val;
        }
      }
      F0[m]=best;
    }
    for(k=0;k<NK;k++){ s=0; for(t=trS[k];t<trS[k+1];t++) s+=trP[t]*F0[trM[t]]; G0[k]=s; }
    for(m=0;m<252;m++){ best=F0[m]; for(i=subS[m];i<subS[m+1];i++){ gv=G0[subK[i]]; if(gv>best) best=gv; } F1[m]=best; }
    for(k=0;k<NK;k++){ s=0; for(t=trS[k];t<trS[k+1];t++) s+=trP[t]*F1[trM[t]]; G1[k]=s; }
    var tot=0;
    for(m=0;m<252;m++){ best=F0[m]; for(i=subS[m];i<subS[m+1];i++){ gv=G1[subK[i]]; if(gv>best) best=gv; } tot+=p5[m]*best; }
    return tot;
  };
}
/* a chunkable builder: step(ms) works for about that many milliseconds and returns true when the table is complete (the browser could run it in slices, the generator does) */
function makeBuilder(V,fromS,mode){
  var L=layout(), kern=makeKernel(mode), o={V:V||new Float64Array(L.total),S:fromS==null?NS-2:fromS,done:false,states:0};
  function doS(S){
    var list=L.ul[S], yb=S>>11&1, j, f;
    for(j=0;j<list.length;j++) for(f=0;f<(yb?2:1);f++){
      var v=kern(S,list[j],f,o.V); o.V[L.off[S]+j*(yb?2:1)+(yb?f:0)]=v; o.states++;
    }
  }
  o.step=function(ms){
    var t0=now();
    while(o.S>=0){ doS(o.S); o.S--; if(now()-t0>=ms) break; }
    if(o.S<0) o.done=true;
    return o.done;
  };
  return o;
}
var TAB={state:"none",T:null,scale:128,ms:0,cbs:[],root:0,n:0};
function b64ToU16(str,n){
  var bin=(typeof atob==="function")?atob(str):Buffer.from(str,"base64").toString("binary"), out=new Uint16Array(n), i;
  if(bin.length!==2*n) throw new Error("table length "+bin.length+" vs "+(2*n));
  for(i=0;i<n;i++) out[i]=bin.charCodeAt(2*i)|(bin.charCodeAt(2*i+1)<<8);
  return out;
}
function sumOfTable(t){ var s=0, i; for(i=0;i<t.length;i++) s=(Math.imul(s,31)+t[i])>>>0; return s; }
/* install the table (yahtzee/table.js calls this when it loads, or the page does with the data object) */
function useTable(d){
  var t0=now();
  try{
    var L=layout();
    if(!d||d.v!==1||d.n!==L.total) throw new Error("table does not fit the layout ("+(d&&d.n)+" vs "+L.total+")");
    var t=b64ToU16(d.b64,d.n);
    if(sumOfTable(t)!==d.sum) throw new Error("table checksum");
    TAB.T=t; TAB.scale=d.scale||128; TAB.root=d.root||0; TAB.n=d.n; TAB.state="ready";
  }catch(e){ TAB.state="error"; TAB.T=null; stats.lastError="table: "+String(e&&e.message||e); }
  TAB.ms=now()-t0; stats.tableMs=TAB.ms;
  var cbs=TAB.cbs.splice(0); cbs.forEach(function(cb){ try{ cb(TAB.state==="ready"); }catch(e){} });
  return TAB.state==="ready";
}
function preload(){
  if(TAB.state!=="none") return TAB.state;
  TAB.state="loading";
  try{
    if(typeof document!=="undefined"&&document.createElement&&document.head!==undefined){
      var src=g.Yahtzee&&g.Yahtzee.brainSrc?g.Yahtzee.brainSrc.replace(/brain\.js(\?.*)?$/,"table.js$1"):"table.js";
      var sc=document.createElement("script"); sc.src=src; sc.async=true;
      sc.onerror=function(){ TAB.state="error"; stats.lastError="table.js did not load"; var cbs=TAB.cbs.splice(0); cbs.forEach(function(cb){ try{ cb(false); }catch(e){} }); };
      (document.head||document.documentElement).appendChild(sc);
    } else if(typeof require==="function"){
      require("./table.js");                       // sets Yahtzee.TableData and calls useTable (a cached module does not run again: install its data)
      if(TAB.state==="loading"&&YZ.TableData) useTable(YZ.TableData);
      if(TAB.state==="loading") TAB.state="error";
    } else TAB.state="error";
  }catch(e){ TAB.state="error"; stats.lastError="table: "+String(e&&e.message||e); }
  return TAB.state;
}
function ready(){ return TAB.state==="ready"; }
function whenReady(cb){ if(TAB.state==="ready"){ try{ cb(true); }catch(e){} return; } if(TAB.state==="error"){ try{ cb(false); }catch(e){} return; } TAB.cbs.push(cb); preload(); }

/* ================= one decision: the position, the leaves, the analysis ================= */
function position(snap){
  if(snap.o.version===TRI) return positionT(snap);
  var seat=snap.me, card=snap.players[seat].card, o=snap.o, ver=o.version, ids=E.catIds(ver), nc=ids.length, S=0, up=0, i, bit={}, nf=0;
  for(i=0;i<nc;i++){ bit[ids[i]]=i; var v=card[ids[i]]; if(v!==null){ S|=1<<i; nf++; if(i<6) up+=v; } }
  return {snap:snap,seat:seat,o:o,ver:ver,ids:ids,nc:nc,S:S,up:up,f:card.yahtzee===50?1:0,card:card,bit:bit,ubv:E.ubValue(o),left:snap.left,dice:snap.dice.slice(),rolls:o.rolls,
    open:nc-nf,par:E.SPEC[ver].par,last:ver==="yahtzee"?LAST:null,tw:1};
}
/* Triple: three columns, each a Yahtzee card; cols[c] = {card, S (bit i = box i filled, display order), up (upper sum), y (the Yahtzee box: null open | 0 | 50)} */
function positionT(snap){
  var seat=snap.me, p=snap.players[seat], o=snap.o, ids=E.catIds(TRI), nc=ids.length, bit={}, i, c, cols=[], cards=[];
  for(i=0;i<nc;i++) bit[ids[i]]=i;
  for(c=0;c<3;c++){
    var card=p.cols[c].card, S=0, up=0;
    for(i=0;i<nc;i++){ var v=card[ids[i]]; if(v!==null){ S|=1<<i; if(i<6) up+=v; } }
    cols.push({card:card,S:S,up:up,y:card.yahtzee}); cards.push(card);
  }
  var sc=0; if(TUNE&&TUNE.seqCols){ for(c=0;c<3;c++) if(cols[c].S!==(1<<nc)-1){ sc=c; break; } }
  return {snap:snap,seat:seat,o:o,ver:TRI,ids:ids,nc:nc,cols:cols,card:cards,bit:bit,ubv:E.ubValue(o),left:snap.left,dice:snap.dice.slice(),rolls:o.rolls,
    par:E.SPEC[TRI].par,last:LAST,tw:1,triple:true,seqCol:sc};
}
var LAST={ones:2.11,twos:4.21,threes:6.32,fours:8.43,fives:10.53,sixes:12.64,k3:15.19,k4:5.61,fullhouse:9.15,sstraight:18.48,lstraight:10.61,yahtzee:2.30,chance:23.33};   // Verhoeff: one box left, 3 rolls
/* the state after writing opt in its box: {S2, u2 (actual upper sum), f2, cross (the upper bonus earned now)} packed in P scratch fields to avoid garbage */
function after(P,opt){
  var bit=P.bit[opt.c], pts=opt.pts, u2=P.up, cr=0, f2=P.f;
  if(bit<6){ u2=P.up+pts; if(P.up<UPPER_AT&&u2>=UPPER_AT) cr=P.ubv; } else if(opt.c==="yahtzee") f2=pts===50?1:0;
  P.S2=P.S|(1<<bit); P.u2=u2; P.f2=f2; P.cr=cr;
}
function sigmoid(z){ return 1/(1+Math.exp(-z)); }
var HP={delta:4.0,sigma:2.3,jb:11.7,blend:6};
/* Hard's estimate of what the open boxes of a card will still earn (hand-made from Verhoeff's published average of each box, RULES.md section 6) */
function heurFuture(P,S2,u2,f2){
  var ids=P.ids, nc=P.nc, i, sum=0, supply=0, upOpen=0, par=P.par, last=P.last, tl=0;
  for(i=0;i<nc;i++) if(!(S2>>i&1)) tl++;
  var w=Math.min(1,Math.max(0,(tl-1)/HP.blend));
  for(i=0;i<nc;i++) if(!(S2>>i&1)){
    var id=ids[i], e=par[id]; if(last&&last[id]!==undefined) e=last[id]*(1-w)+e*w;
    sum+=e; if(i<6){ upOpen++; supply+=par[id]; }
  }
  if(u2<UPPER_AT&&upOpen>0){
    var need=UPPER_AT-u2, z=(supply-need+HP.delta*upOpen/6)/(HP.sigma*Math.sqrt(upOpen+1));
    sum+=P.tw*P.ubv*sigmoid(z);
  }
  if((P.ver==="yahtzee"||P.ver===TRI)&&P.o.yBonus&&f2===1) sum+=HP.jb*tl/13;
  return sum;
}
function leafHard(P,opt,bonus){ after(P,opt); return opt.pts+bonus+P.cr+heurFuture(P,P.S2,P.u2,P.f2); }
function leafExpert(P,opt,bonus){
  after(P,opt);
  var tv=tabValue(P.S2,P.u2,P.f2);
  if(tv<0) tv=heurFuture(P,P.S2,P.u2,P.f2);
  return opt.pts+bonus+P.cr+tv;
}
/* Triple: the value of writing opt (a cell: box + column) = points + bonus + the upper bonus earned now + the sum over the three columns of the value of the column's state.
   The Yahtzee flag of a column is 1 only while the extra-Yahtzee bonus is live (all three Yahtzee boxes filled and the House condition met): that is when an extra Yahtzee pays. */
function liveFlag(P,col,opt){
  var yF=0, y50=0, c, yv, o=P.o;
  for(c=0;c<3;c++){ yv=P.cols[c].y; if(opt&&c===col&&opt.c==="yahtzee") yv=opt.pts; if(yv!==null&&yv!==undefined){ yF++; if(yv===50) y50++; } }
  return (o.yBonus&&yF===3&&(o.ybWhen==="any"?y50>=1:y50===3))?1:0;
}
function leafT(P,opt,bonus,kind){
  var cs=P.cols, col=opt.col, bit=P.bit[opt.c], pts=opt.pts, cr=0, c, S, u, f=liveFlag(P,col,opt), tot=pts+bonus, tv;
  for(c=0;c<3;c++){
    S=cs[c].S; u=cs[c].up;
    if(c===col){ S|=1<<bit; if(bit<6){ var nu=u+pts; if(u<UPPER_AT&&nu>=UPPER_AT) cr=P.ubv; u=nu; } }
    if(kind==="x"){ tv=tabValue(S,u,f); if(tv<0) tv=heurFuture(P,S,u,f); } else tv=heurFuture(P,S,u,f);
    tot+=tv;
  }
  return tot+cr;
}
function leafHardT(P,opt,bonus){ return leafT(P,opt,bonus,"h"); }
function leafExpertT(P,opt,bonus){ return leafT(P,opt,bonus,"x"); }
var MP={upper:0.6,opp:0,zero:0};
function leafMedium(P,opt,bonus){
  var c=opt.c, pts=opt.pts, v=pts+bonus, fc=FACE[c];
  if(fc) v+=MP.upper*(pts-3*fc);                             // a little sense for the upper bonus: three of each number
  v-=MP.opp*P.par[c];                                        // and a little of what the box usually ends with
  if(pts===0) v-=MP.zero*P.par[c];
  return v;
}
/* the value of every multiset at the moment it is written down, for this card and leaf: a pure function of the card and the rules, memoised */
var MEMO={}, MEMO_N=0;
function leafFor(P,kind){ return P.triple?(kind==="x"?leafExpertT:kind==="m"?leafMedium:leafHardT):(kind==="x"?leafExpert:kind==="m"?leafMedium:leafHard); }
/* test knob (tune({seqCols:true})): Triple played as three cards one after another: only the first column that still has an open box may be written, unless the Joker rule forces another */
function restrict(P,opts){
  if(!(P.triple&&TUNE&&TUNE.seqCols)) return opts;
  var f=opts.filter(function(x){ return x.col===P.seqCol; });
  return f.length?f:opts;
}
function cardKey(P){
  if(P.triple) return P.card.map(function(cd){ return P.ids.map(function(id){ return cd[id]===null?"_":cd[id]; }).join(","); }).join("|");
  return P.ids.map(function(id){ return P.card[id]===null?"_":P.card[id]; }).join(",");
}
function turnPlan(P,kind){
  var leaf=leafFor(P,kind);
  var o=P.o, key=kind+"|"+o.version+"|"+o.joker+"|"+(o.yBonus?1:0)+"|"+(P.triple?o.ybWhen+"|"+(P.seqCol||0)+(TUNE&&TUNE.seqCols?"s":""):"")+"|"+P.ubv+"|"+o.rolls+"|"+P.tw+"|"+cardKey(P);
  var hit=MEMO[key]; if(hit){ stats.memoHits++; return hit; }
  stats.memoMiss++;
  var Kk=statics(), Gs={v:E.VER,o:o,n:1,nd:5,turn:0,rolled:1,over:false,dice:[0,0,0,0,0],card:[P.card]}, F0=new Float64Array(252), m, i, j;
  for(m=0;m<252;m++){
    var vv=Kk.vals[m]; for(j=0;j<5;j++) Gs.dice[j]=vv[j];
    var opts=restrict(P,E.options(Gs,0)), bonus=0;
    if(Kk.five[m]&&E.jokerInfo(Gs,0).bonus) bonus=E.YB;
    var best=-1e9;
    for(i=0;i<opts.length;i++){ var v=leaf(P,opts[i],bonus); if(v>best) best=v; }
    F0[m]=best;
  }
  var R=kind==="m"?1:Math.max(0,o.rolls-1), pl=plan(F0,R);
  var out={F0:F0,pl:pl,R:R,root:rootValue(pl,R)};
  if(MEMO_N>200){ MEMO={}; MEMO_N=0; }
  MEMO[key]=out; MEMO_N++;
  return out;
}
/* analyse the dice on the table for seat P.seat: the value of writing each allowed box and of keeping each distinct subset.  kind: x expert, h hard, m medium */
function analyze(P,kind){
  var Kk=statics(), tp=turnPlan(P,kind), snap=P.snap, leaf=leafFor(P,kind);
  var m=Kk.msIx[keyOfDice(P.dice)], i, bonus=0;
  if(Kk.five[m]) bonus=snap.joker&&snap.joker.bonus?E.YB:0;
  var scores=restrict(P,snap.options).map(function(op){ var r={c:op.c,pts:op.pts,joker:op.joker,v:leaf(P,op,bonus)}; if(op.col!==undefined) r.col=op.col; return r; });
  var bs=null; scores.forEach(function(sc){ if(!bs||sc.v>bs.v) bs=sc; });
  var keeps=[], bk=null;
  if(P.left>0){
    var Gj=tp.pl.G[Math.min(P.left,tp.R)-1];
    if(kind==="m") Gj=tp.pl.G[0];
    for(i=Kk.subStart[m];i<Kk.subStart[m+1];i++){ var k=Kk.subK[i], kv={key:Kk.kp[k].key,v:Gj[k]}; keeps.push(kv); if(!bk||kv.v>bk.v) bk=kv; }
  }
  var choice;
  if(bk&&(!bs||bk.v>bs.v+1e-9)) choice={act:"roll",key:bk.key,v:bk.v}; else { choice={act:"score",c:bs.c,v:bs.v}; if(bs.col!==undefined) choice.col=bs.col; }
  return {kind:kind,m:m,scores:scores,keeps:keeps,best:choice,root:tp.root};
}
/* the legal roll move that keeps exactly these dice values (a digit string), or null */
function rollFor(snap,key){
  var L=snap.legal, i; for(i=0;i<L.length;i++) if(L[i].t==="roll"&&L[i].keep&&E.sigOf(snap.dice,L[i].keep)===key) return L[i];
  return null;
}
function scoreFor(snap,c,col){ var L=snap.legal, i; for(i=0;i<L.length;i++) if(L[i].t==="score"&&L[i].c===c&&L[i].col===col) return L[i]; return null; }
function moveOf(snap,an){ return an.best.act==="roll"?rollFor(snap,an.best.key):scoreFor(snap,an.best.c,an.best.col); }

/* ---------- decisions ---------- */
function decideEasy(P,snap,b){
  var L=snap.legal, rolls=L.filter(function(m){ return m.t==="roll"; }), opts=snap.options, i, best=null;
  var alike=true; for(i=1;i<5;i++) if(P.dice[i]!==P.dice[0]) alike=false;
  opts.forEach(function(o){ if(!best||o.pts>best.pts||(o.pts===best.pts&&o.c==="yahtzee")) best=o; });
  if(alike){ var yo=opts.filter(function(o){ return o.c==="yahtzee"; })[0], pk=yo||best; return scoreFor(snap,pk.c,pk.col); }
  if(rolls.length){
    var used=snap.rolled-1, pStop=(best&&best.pts>=25)?0.7:0.12+0.1*used;
    if(!(best&&rnd(b)<pStop&&best.pts>0)){
      var cnt={}, bv=0, bc=0, d; P.dice.forEach(function(x){ cnt[x]=(cnt[x]||0)+1; });
      for(d in cnt) if(cnt[d]>bc||(cnt[d]===bc&&+d>bv)){ bc=cnt[d]; bv=+d; }
      var keepIx=[];
      if(rnd(b)<0.55&&bc>=2) P.dice.forEach(function(x,ix){ if(x===bv) keepIx.push(ix); });
      else P.dice.forEach(function(x,ix){ if(rnd(b)<0.35) keepIx.push(ix); });
      if(keepIx.length>=5) keepIx=keepIx.slice(0,4);
      var mv=rollFor(snap,E.sigOf(P.dice,keepIx)); if(mv) return mv;
      return pick(b,rolls);
    }
  }
  var sc;
  if(rnd(b)<0.5) sc=best; else { var nz=opts.filter(function(o){ return o.pts>0; }); sc=(nz.length&&rnd(b)<0.7)?pick(b,nz):pick(b,opts); }
  return scoreFor(snap,sc.c,sc.col);
}
function decideMedium(P,snap){ return moveOf(snap,analyze(P,"m")); }
function decideHard(P,snap,b){ P.tw=b.t===1?0.7:b.t===2?1.3:1; if(TUNE&&TUNE.tw) P.tw*=TUNE.tw; return moveOf(snap,analyze(P,"h")); }
function decideExpert(P,snap){
  var useTable=P.ver==="yahtzee"||P.ver===TRI;
  if(useTable&&TAB.state==="none") preload();
  if(!(useTable&&TAB.state==="ready")){ stats.noTable++; P.tw=1; return moveOf(snap,analyze(P,"h")); }
  return moveOf(snap,analyze(P,"x"));
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s){
  var r=timed(function(){
    var snap=E.snapshot(G,s), legal=snap.legal;
    if(!legal.length) return null;
    if(legal.length===1||snap.rolled===0) return legal[0];
    var b=brainOf(G,s), skill=skillOf(G,s), P=position(snap);
    if(skill==="easy") return decideEasy(P,snap,b);
    if(skill==="medium") return decideMedium(P,snap);
    if(skill==="hard") return decideHard(P,snap,b);
    return decideExpert(P,snap);
  });
  if(!r||!E.isLegalMove(G,s,r)){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return r;
}
/* the numbers behind a decision, for a hint or the tests: {kind, scores:[{c,pts,joker,v}], keeps:[{key,v}], best:{act,...}, root} (v = expected final points still to come, bonuses included) */
function evaluate(G,s,kind){
  var snap=E.snapshot(G,s); if(!snap.legal.length||snap.rolled===0) return null;
  var P=position(snap); kind=kind||(skillOf(G,s)==="expert"?"x":skillOf(G,s)==="medium"?"m":"h");
  if(kind==="x"&&!((P.ver==="yahtzee"||P.ver===TRI)&&TAB.state==="ready")) kind="h";
  return analyze(P,kind);
}

/* ---------- the baseline (tournament only): a uniformly random legal move ---------- */
function baseline(G,s,rf){
  var L2=E.legal(G,s); if(!L2.length) return null;
  return L2[Math.floor((rf?rf():rnd(brainOf(G,s)))*L2.length)];
}

/* ---------- pacing and talk ---------- */
/* a pause factor before this computer moves (x the page's Game-speed delay): a little longer to think before it writes a score down */
function think(G,s){ var b=brainOf(G,s), l=E.legal(G,s); return 0.8+rnd(b)*0.35+((l.length&&l[0].t==="score")?0.15:0); }
var LINES={
  yahtzee:[["Yahtzee!","Five of a kind!","That's a Yahtzee."],["YAHTZEE! Did you see that?","Boom! Five alike!","Fifty points, thank you!"],["A Yahtzee, as it happens.","Five alike. Lucky.","Well, that worked out."]],
  bonus:[["A Yahtzee bonus!","Another Yahtzee: 100 more.","Bonus points!"],["Another one! Hundred more!","Again?! Pay up!","Yahtzee twice!"],["A second Yahtzee, how odd.","Another hundred, apparently.","Quite unexpected."]],
  upper:[["Upper bonus: 63 reached.","That's the upper bonus.","The bonus is mine."],["Bonus unlocked!","Sixty-three, baby!","Upper section done!"],["The upper bonus, good.","Sixty-three, steady.","Bonus secured."]],
  zero:[["A zero. Oh well.","Nothing fits.","I have to scratch."],["Ugh, a zero!","Terrible roll!","Argh, scratching!"],["I'll take a zero.","A sacrifice, I think.","Scratching a box."]],
  big:[["A nice score.","Good one.","That will do."],["Look at that!","Big points!","Ha, take that!"],["Pleasant enough.","A decent score.","Fair."]],
  win:[["I won! Good game.","That's the game.","I'll take the win."],["Winner! Pay up!","Too easy!","All mine!"],["I seem to have won.","A good game.","That was close."]],
  lose:[["Well played.","You scored more.","Good game."],["Next time!","Argh, so close!","Rematch!"],["Fair enough.","Nicely done.","Well rolled."]],
  tie:[["A tie, how about that.","Level on points.","We tie."],["A tie? Rematch!","Dead even!","Tied!"],["Quite even.","A tie, then.","Level."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, sc=null, yb=null, ub=null;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.k==="over") over=e; else if(e.k==="score"&&!sc) sc=e; else if(e.k==="yahtzeeBonus") yb=e; else if(e.k==="upperBonus") ub=e; }
    if(over){
      var w=over.winner;
      if(over.winners.length>1){ for(var q=0;q<over.winners.length;q++) if(isCpu(G,over.winners[q])) return {s:over.winners[q],text:line(G,over.winners[q],"tie")}; return null; }
      if(w>=0&&isCpu(G,w)) return {s:w,text:line(G,w,"win")};
      for(var z=0;z<G.n;z++) if(z!==w&&isCpu(G,z)) return {s:z,text:line(G,z,"lose")};
      return null;
    }
    if(!sc||!isCpu(G,sc.s)) return null;
    var b=brainOf(G,sc.s), kind=null, gap=G.turns-b.said;
    if(yb&&rnd(b)<0.9) kind="bonus";
    else if(sc.c==="yahtzee"&&sc.pts===50&&rnd(b)<0.95) kind="yahtzee";
    else if(ub&&gap>=4&&rnd(b)<0.7) kind="upper";
    else if(sc.pts===0&&gap>=8&&rnd(b)<0.45) kind="zero";
    else if((sc.c==="lstraight"||sc.c==="fullhouse"&&sc.pts>=25)&&gap>=10&&rnd(b)<0.25) kind="big";
    if(kind){ b.said=G.turns; return {s:sc.s,text:line(G,sc.s,kind)}; }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var ver=G.o.version, t=readTable(ver), s;
    for(s=0;s<G.n;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; t.score[b.t]+=G.tot[s];
      if(G.tot[s]>t.rec.best) t.rec.best=G.tot[s];
      t.rec.yahtzees+=G.players[s].st.yahtzees; if(G.ub[s]>0) t.rec.bonuses++;
    }
    t.rec.games++; t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.score[i]/=2; } }
    writeTable(t,ver);
  }catch(e){}
}
function records(ver){ var t=readTable(ver); return {games:t.rec.games,best:t.rec.best,yahtzees:t.rec.yahtzees,bonuses:t.rec.bonuses}; }
function hasDecisions(){ return true; }
function info(){ return {table:TAB.state,tableMs:TAB.ms,tableStates:TAB.n,root:TAB.root}; }

YZ.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,KEY_TRIPLE:KEY_T,keyOf:keyOf,LINES:LINES,stats:stats,
  decide:decide,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,tune:tune,
  readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  preload:preload,ready:ready,whenReady:whenReady,useTable:useTable,info:info,evaluate:evaluate,
  _statics:statics,_layout:layout,_plan:plan,_rootValue:rootValue,_makeKernel:makeKernel,_makeBuilder:makeBuilder,_position:position,_turnPlan:turnPlan,_analyze:analyze,_tabValue:tabValue,
  _sumOfTable:sumOfTable,_heurFuture:heurFuture,_tab:TAB,_clearMemo:function(){ MEMO={}; MEMO_N=0; },HP:HP,MP:MP};
if(typeof module!=="undefined"&&module.exports) module.exports=YZ.Brain;
})(typeof window!=="undefined"?window:globalThis);
