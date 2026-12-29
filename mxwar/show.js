/* MOTOCROSS WAR - THE SHOWS (MXWar.Show; number 14, 2026-12-26, helper B). Pure, no DOM, no random draw (G.rs is never touched), ES5 (the Fire TV WebView).
   What it does: out of the race's own record (R.tm: every rider's knots on the race clock, his falls with their reasons, the order at the line) it finds the MOMENTS of a race
   (a close finish, the pass for the lead, a pass, a fall, the holeshot, the winner's celebration) and builds the list of SEGMENTS of the three shows:
     Show.pre(G, ri, race)   the show before the gate: a title (5 s) before every race, the whole one (15 to 25 s) before the round's first race and before the Main / the first moto
     Show.post(G, moments)   the show after the flag: the highlights of this very race, then the points and what comes next (heat 10 to 15 s, Main / moto 30 to 50 s)
   Nothing is invented: every line is a fact of the model (a pass is where two riders swap places on the clock, a fall is a hold of the race record with its reason, a gap is the
   clock's). The model is never written: the show READS the race (season.js endRace calls Show.keep(G, R) in a try, once, before G.race is cleared).
   CONTRACT with the view (r3d-show.js, helper A): a moment {k, t0, t1, tm (ms of the race clock: from, to, the moment itself), a, d (seats, -1 none), place, gap (s), seen, score, why}
   is played by V.clip({t0, t1, tm, a, d, k, slow}); V.seen() says what the live picture showed (see seenFn: a function (t, seat) -> true, or an object with .at(t, seat)).
   Node: module.exports = MXWar.Show; browser: window.MXWar.Show (load after season.js and quali.js, before game.js). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Show) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function TM(){ return MX.Time||req("./time.js"); }
function BT(){ return MX.Beat||req("./beat.js"); }
function SN(){ return MX.Season||req("./season.js"); }
function RD(){ return MX.Round||req("./round.js"); }
function CA(){ return MX.Causes||req("./causes.js"); }
function QL(){ return MX.Quali||req("./quali.js"); }
function RV(){ return MX.Rivals||req("./rivals.js"); }

var K={
  step:1000,      /* ms between the samples of the scan (the places are read once a second, a swap is then found to the millisecond by halving) */
  sliceMs:7,      /* a slice of the scan on a slow chip */
  minGap:4200,    /* two highlights are at least this far apart on the race clock (unless one is the finish) */
  maxFall:4,      /* falls in a show */
  pre:{ title:5600, spot:5000, gameTitle:6000, gameSpot:8000, gate:4800, back:2800, backClip:5400, photo:3600, full:true },
  clipMs:{ finish:10800, near:9000, lead:9000, pass:8800, fall:12500, holeshot:8800, win:8000, you:6000, battle:9200, lastlap:8800, form:4600 },   /* (E2: every moment is two passes: real time, then slow motion from another camera) */
  battleGap:0.9, battleMin:8000,   /* (the clip's own length with its slow motion: r3d-show.js plans) */
  shortF:0.72   /* a heat's clips are this share of a Main's */
};
function ord(n){ var v=n%100, s=["th","st","nd","rd"]; return n+(s[(v-20)%10]||s[v]||s[0]); }
function r1(x){ return Math.round(x*10)/10; }
function fmtGap(s){ s=Math.abs(s); return s<10?s.toFixed(s<1?3:2)+" s":s.toFixed(1)+" s"; }
function nm(G,id){ var R=G&&G.riders&&G.riders[id]; return R?R.name:""; }
function pl(G,id){ var R=G&&G.riders&&G.riders[id]; return R?R.plate:""; }
function idOf(R,s){ return s>=0&&R.r[s]?R.r[s].id:null; }

/* ---------------- E2: THE MEMORY OF THE LAST SHOWS (the CEO, 2026-12-27: "It's the same camera footage every time") ----------------
   Every clip's camera set-up and the part of the track it was filmed at (a number 0..11 of the lap) is remembered for the last 8 shows (localStorage, small); the view asks memPen(cam, bucket) for what a choice costs:
   the same camera at the same part of the track in the last three shows 8, 6, 4; the same camera there twice in one show 9; the same camera another place 1.5 .. 0.6 (3.5 in one show). */
var MEMK="mxw_showmem1", MEM=null;
function memLoad(){ if(MEM) return MEM; MEM={ h:[], cur:null }; try{ var s=g.localStorage&&g.localStorage.getItem(MEMK); if(s){ var o=JSON.parse(s); if(o&&o.h&&o.h.length) MEM.h=o.h.slice(-8); } }catch(e){} return MEM; }
function memUse(cam,bucket,mk){ var M=memLoad(); if(!M.cur) M.cur={ c:[] }; M.cur.c.push([cam,bucket|0,mk||""]); }
function memEnd(){ var M=memLoad(); if(M.cur&&M.cur.c.length){ M.h.push(M.cur); if(M.h.length>8) M.h.shift(); try{ g.localStorage.setItem(MEMK,JSON.stringify({ h:M.h })); }catch(e){} } M.cur=null; }
function memPen(cam,bucket,mk){ var M=memLoad(), p=0, i, j, s, x, near=[8,6,4];
  if(M.cur) for(j=0;j<M.cur.c.length;j++){ x=M.cur.c[j]; if(x[0]===cam){ p+=x[1]===bucket?9:3.5; } else if(x[1]===bucket) p+=0.6; }
  for(i=0;i<3&&i<M.h.length;i++){ s=M.h[M.h.length-1-i]; for(j=0;j<s.c.length;j++){ x=s.c[j]; if(x[0]===cam){ if(x[1]===bucket) p+=near[i]; else p+=i===0?1.5:i===1?1:0.6; } else if(x[1]===bucket) p+=0.3; } }
  return Math.min(p,16); }
function memSet(h){ var M=memLoad(); M.h=(h||[]).slice(-8); M.cur=null; }
function memDump(){ var M=memLoad(); return { h:M.h.slice(), cur:M.cur?M.cur.c.slice():null }; }
function pickOf(list,seed,pre){ var best=null, bs=-1e9, i, v, h=0, k; for(i=0;i<list.length;i++){ k=String(seed)+"|"+list[i]; h=2166136261; for(var q=0;q<k.length;q++){ h^=k.charCodeAt(q); h=Math.imul(h,16777619)>>>0; } v=(h%1000)/1000*2-memPen((pre||"")+list[i],0,"pre")*0.5; if(v>bs){ bs=v; best=list[i]; } } return best; }

/* ---------------- the kept race ---------------- */
var KEPT=null, PREV=null;   /* PREV: the race before the kept one (the look back of the pre-race show) */
/* ---- BOTH CLASSES ON ONE RACE DAY (raceday.js = MX.Day; without it every guard below is a no-op and everything behaves as before) ----
   A record knows its own season (Kp.G) and its evening (Kp.eve): names, places and standings of a record are always read from its own G ("r5" is another man in the other class). */
function DYM(){ try{ return MX.Day&&MX.Day.cur?MX.Day:null; }catch(e){ return null; } }
function eveOf(G){ var D=DYM(); try{ return D&&G&&D.eve?D.eve(G):null; }catch(e){ return null; } }
function eveKey(G){ var e=eveOf(G); return e&&e.key?String(e.key):""; }
function isSmall(G){ var D=DYM(); try{ return !!(D&&G&&D.small&&D.small(G)); }catch(e){ return false; } }
function twoDay(){ var D=DYM(), p=null; try{ p=D&&D.cur&&D.cur.program?D.cur.program():null; }catch(e){ p=null; } return !!(p&&p.some(function(x){ return x&&x.small; })); }
function otherCls(Kp,G){ return !!(Kp&&Kp.G&&Kp.eve&&G&&Kp.G!==G&&Kp.G.sid!==G.sid&&DYM()&&Kp.eve===eveKey(G)); }   /* a record of the other class of THIS evening */
function gOf(Kp,G){ return otherCls(Kp,G)?Kp.G:G; }   /* the season a record belongs to */
function clsOf(G){ try{ var D=DYM(); return D&&D.nick?D.nick(G).cls:String(G&&G.cls||""); }catch(e){ return ""; } }
/* the pre-game belongs to the first race of the evening whose pre-show is built (a small race that was skipped quietly has none: the big class then has it) */
var PREG={ eve:"", rk:"" };
var EARLY={ K:null, done:false };   /* the small class's race of this evening, until the big class's first pre-race show has looked back at it (its first race may have been decided at once) */
function firstOfDay(G,mark){ var RG=G&&G.round, old=RG?(RG.cur|0)===0:true; if(!G||!DYM()||!twoDay()) return old;
  var k=eveKey(G), rk=(G.sid||"")+"|"+(G.rkey||"")+"|"+(RG?RG.cur|0:0); if(!k) return old;
  if(PREG.eve!==k){ if(mark){ PREG.eve=k; PREG.rk=rk; } return true; } return PREG.rk===rk; }
/* the moments the post-race show has played (the interviews tell nothing twice: they leave out a moment that was shown) */
var SHOWN=[];
function noteShown(m,Kx){ if(!m||m.tm==null) return; var q={ k:m.k, tm:m.tm, a:m.a, d:m.d }; if(!Kx||Kx===KEPT) SHOWN.push(q); Kx=Kx||KEPT; if(Kx) (Kx.used||(Kx.used=[])).push(q); }
function wasShown(c){ if(!c||c.tm==null) return false; for(var i=0;i<SHOWN.length;i++){ var s=SHOWN[i]; if(Math.abs(s.tm-c.tm)<2500&&(s.a===c.a||s.a===c.d||s.d===c.a&&s.d>=0)) return true; } return false; }
/* ---------------- THE MEMORY OF THE DAY (the CEO, 2026-12-27: "It should have a memory of all the biggest plays ... of that particular race, like whether it's Heat 1 or Heat 2, and that the announcer should be talking about it, and you should be
   watching at the same time ... right now it's just still shots of a bike") ----------------
   Every race of the round that has been run stays with its record (the one that was on the screen, and the ones that were skipped), its plays and what has been shown of it, so a show can play it again with the men who rode it (race3d.js THE CAST).
   Only references, nothing goes into a save; a page that was loaded again in the middle of a day remembers the races since then. */
var DAYS={ key:"", list:[], by:{} };
function roundKey(G){ return (G&&G.sid||"")+"|"+(G&&G.year||"")+"|"+(G&&G.ri|0)+"|"+(G&&G.one?1:0); }
function dayAdd(G,Kp){ var k=roundKey(G), i; if(DAYS.key!==k){ DAYS.key=k; DAYS.list=DAYS.by[k]||(DAYS.by[k]=[]); var ks=Object.keys(DAYS.by); if(ks.length>5) delete DAYS.by[ks[0]]; } for(i=0;i<DAYS.list.length;i++) if(DAYS.list[i].key===Kp.key){ DAYS.list.length=i; break; } DAYS.list.push(Kp); if(DAYS.list.length>6) DAYS.list.shift(); }
function day(G){ var DL=G?DAYS.by[roundKey(G)]:null; if(!DL) return []; var RG=G.round, cur=RG&&!RG.done?RG.cur|0:99; return DL.filter(function(Kp){ return !(Kp.idx>=cur); }); }
function alive(Kp){ if(Kp===KEPT||Kp===PREV||DAYS.list.indexOf(Kp)>=0) return true; for(var k in DAYS.by) if(DAYS.by[k].indexOf(Kp)>=0) return true; return false; }
/* the riders of a record as the 3D view takes them (V.setRace / V.clip's cast): the same words on the solo page and the Party TV */
function cast(G,Kp){ if(!Kp||!Kp.R||Kp.ride) return null; if(Kp.cast) return Kp.cast; G=gOf(Kp,G); var A=MX.Art, S=SN(), red=null, hum={}; try{ red=S.redPlate(G); }catch(e){} (G.humans||[]).forEach(function(h){ hum[h]=1; });
  Kp.cast=Kp.R.r.map(function(q,s){ var Rd=G.riders[q.id]||{}, m=A&&A.mk?A.mk(Rd.bike):["#c62828","#f2f2f6"]; return { s:s, color:m[0], accent:m[0]==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6"), num:Rd.plate, name:Rd.name, dev:S&&S.styDev?S.styDev(G,Rd.name):null, red:Rd.id===red, me:!!hum[Rd.id] }; }); return Kp.cast; }
/* THE RIDE: a second, quiet copy of the race at the gate, run to the flag with other luck in short slices: it gives every man of this race a ride on today's track (his qualifying ride) for the pictures before the race. The race itself is only read. */
var RIDE={ key:"", K:null };
function ride(G){ var R0=G&&G.race, key=roundKey(G)+"|"+(G&&G.rkey||""), RC=MX.Race||req("./race.js"); if(!R0||!R0.r||!R0.tm||R0.tm.v!==4||R0.phase!=="gate"||!RC||!TM()) return null; if(RIDE.key===key) return RIDE.K;
  var Kp={ ride:true, key:"ride|"+key, ri:G.ri, label:"Qualifying", kind:"ride", year:G.year, R:null, rows:null, moments:[], ready:false, used:[] }; RIDE.key=key; RIDE.K=Kp;
  try{ var c=JSON.parse(JSON.stringify(R0)), n=0; c.rs=((c.rs>>>0)^0x5bd1e995)>>>0; RC.apply(c,{t:"drop"}); (function tick(){ if(RIDE.K!==Kp) return; var t0=Date.now(); try{ while(!c.over&&n++<60000&&Date.now()-t0<K.sliceMs+3) RC.step(c); if(!c.over&&n<60000){ setTimeout(tick,4); return; } Kp.rows=TM().standings(c); Kp.R=c; Kp.endT=Kp.rows&&Kp.rows.length?Kp.rows[0].t:0; Kp.ready=!!(Kp.rows&&Kp.rows.length); }catch(e){ Kp.err=String(e&&e.message||e); } })(); }catch(e){ Kp.err=String(e&&e.message||e); }
  return Kp; }
function keep(G,R,rdef){
  if(DYM()&&MX.Day.quiet) return null;   /* (a race simulated quietly in the background is not remembered) */
  SHOWN.length=0;
  if(KEPT&&KEPT.R) PREV=KEPT;
  KEPT=null;
  try{
    if(!G||!R||!R.tm||R.tm.v!==4||!TM()||!TM().progressAt) return null;
    var rd=rdef||null;
    KEPT={ photos:[], R:R, ri:G.ri, key:rd?rd.key:(G.rkey||""), label:rd?rd.label:"", kind:rd?rd.kind:"", year:G.year, ready:false, started:false, moments:null, cbs:[], err:null, n:R.n|0, used:[], idx:G.round&&G.round.races&&rd?G.round.races.indexOf(rd):-1, lr:G.last&&rd&&G.last.key===rd.key?G.last:null, G:G, eve:eveKey(G) };
    dayAdd(G,KEPT);
    if(isSmall(G)){ prepOne(KEPT,G,false); if(!EARLY.K||EARLY.K.eve!==KEPT.eve) EARLY={ K:KEPT, done:false }; }   /* (once an evening: its first small race) */   /* (a race of the smaller class is looked through at once, also when it was skipped: the big class's first show plays its finish and its biggest play) */
  }catch(e){ KEPT=null; }
  return KEPT;
}
/* the page asks for the scan when a race it WATCHED is over (a simulated race keeps the record and never scans); sync = one go (tests) */
function prepare(G,sync){ return prepOne(KEPT,G,sync); }
function prepDay(G){ day(G).forEach(function(Kp){ prepOne(Kp,G,false); }); return !day(G).some(function(Kp){ return !Kp.ready; }); }   /* -> true when every race of the day has its plays (a race that was skipped is looked through now) */
function prepOne(Kp,G,sync){ if(!Kp||Kp.started) return Kp; G=gOf(Kp,G); Kp.started=true; Kp.sync=!!sync; try{ scan(Kp,G); }catch(e){ Kp.err=String(e&&e.message||e); finish(Kp,G,[],0); } return Kp; }
function last(){ return KEPT; }
function forget(){ KEPT=null; PREV=null; }
function prevClose(){ var P=KEPT; if(!P||!P.rows||P.rows.length<2) return false; return P.rows[0].laps===P.rows[1].laps&&(P.rows[1].t-P.rows[0].t)<600; }
function prev(){ return PREV; }

/* the order at a time: seats best first (progress, ties by seat) */
function orderAt(R,t,out){
  var T=TM(), n=R.n, i, p=out.p||(out.p=[]), o=out.o||(out.o=[]);
  o.length=0; for(i=0;i<n;i++){ p[i]=T.progressAt(R,i,t); o.push(i); }
  o.sort(function(a,b){ return (p[b]-p[a])||(a-b); });
  return o;
}
function stateOf(R,s,t){ var B=BT(); try{ return B&&B.stateAt?B.stateAt(R,s,t):"run"; }catch(e){ return "run"; } }

function scan(Kp,G){
  var R=Kp.R, T=TM(), n=R.n, tm=R.tm, rows=null, i;
  try{ rows=T.standings(R); }catch(e){ rows=null; }
  if(!rows||!rows.length){ finish(Kp,G,[],0); return; }
  var endT=rows[0].t; Kp.endT=endT; Kp.rows=rows;
  var passes=[], prev=null, pos={}, t=K.step, buf={ p:[], o:[] }, pend=[], bat={}, battles=[], lapT=0; try{ var pe=T.progressAt(R,rows[0].s,endT); lapT=pe>0?endT/pe:0; }catch(e){ lapT=0; }
  function closeBat(q){ if(q.t1-q.t0>=K.battleMin&&q.pl<=8) battles.push(q); }
  function step(){
    var t0=Date.now(), lim=Kp.sync?1e9:K.sliceMs;
    if(!alive(Kp)) return;   /* (nobody remembers this race any more) */
    while(t<endT-800&&Date.now()-t0<lim){
      var o=orderAt(R,t,buf), now={}, a, d, j;
      for(j=0;j<o.length;j++) now[o[j]]=j;
      if(prev){
        for(j=0;j<o.length;j++){ a=o[j];
          if(prev[a]!=null&&now[a]<prev[a]){
            for(i=0;i<o.length;i++){ d=o[i]; if(d===a) continue; if(prev[d]!=null&&prev[d]<prev[a]&&now[d]>now[a]) pend.push([a,d,t-K.step,t]); } } }
      }
      if(lapT>0) for(j=0;j<o.length-1&&j<8;j++){ var A=o[j], B=o[j+1], key=A+"|"+B, dp=buf.p[A]-buf.p[B], bq=bat[key]; if(dp<K.battleGap/lapT){ if(!bq) bq=bat[key]={ a:A, d:B, t0:t, t1:t, pl:j+1 }; bq.t1=t; } else if(bq){ closeBat(bq); delete bat[key]; } }
      prev=now; t+=K.step;
    }
    if(t<endT-800){ if(Kp.sync) step(); else setTimeout(step,0); return; }
    /* the exact moments of the swaps */
    pend.forEach(function(q){ var a=q[0], d=q[1], lo=q[2], hi=q[3], k;
      for(k=0;k<12;k++){ var mid=(lo+hi)/2; if(T.progressAt(R,a,mid)>T.progressAt(R,d,mid)) hi=mid; else lo=mid; }
      var tp=Math.round(hi); if(stateOf(R,d,tp)!=="run"||stateOf(R,a,tp)!=="run") return;   /* a man who stopped on the track is not passed, he is gone */
      var o2=orderAt(R,tp+30,buf), pa=0; for(k=0;k<o2.length;k++) if(o2[k]===a){ pa=k+1; break; }
      passes.push({ a:a, d:d, tm:tp, place:pa });
    });
    for(var bk in bat) closeBat(bat[bk]); Kp.battles=battles;
    finish(Kp,G,passes,endT);
  }
  step();
}

function finish(Kp,G,passes,endT){
  try{ Kp.moments=build(Kp,G,passes,endT); }catch(e){ Kp.err=String(e&&e.message||e); Kp.moments=[]; }
  Kp.ready=true; var c=Kp.cbs.splice(0); c.forEach(function(f){ try{ f(Kp.moments); }catch(e){} });
}

/* ---------------- the moments ---------------- */
function lapOf(R,s,t){ var pr=TM().progressAt(R,s,t); return Math.floor(pr)+1; }
function reasonWords(why,o,G,R){
  var C=CA(); if(!C||!why) return "";
  var oN=""; if(o!=null&&o>=0&&R.r[o]) oN=nm(G,R.r[o].id);
  try{ return C.brief?C.brief(why,oN):""; }catch(e){ return ""; }
}
function build(Kp,G,passes,endT){
  var R=Kp.R, tm=R.tm, T=TM(), rows=Kp.rows, M=[], hum={}, i;
  (G.humans||[]).forEach(function(h){ hum[h]=1; });
  var isH=function(s){ return s>=0&&R.r[s]&&hum[R.r[s].id]; };
  var fin=rows.filter(function(r){ return !r.dnf; }), winFirst=false;
  var long=Kp.kind==="main"||Kp.kind==="moto", qual=Kp.kind==="heat"||Kp.kind==="semi"||Kp.kind==="lcq"||Kp.kind==="qual";
  /* the finish and the close ones behind it */
  if(fin.length){
    var w=fin[0], sec=fin[1], mg=sec&&sec.laps===w.laps?(sec.t-w.t)/1000:null;
    if(mg!=null&&mg<1.0) M.push({ k:"finish", t0:w.t-6000, t1:w.t+1800, tm:w.t, a:w.s, d:sec&&sec.laps===w.laps?sec.s:-1, place:1, gap:mg, lap:lapOf(R,w.s,w.t-400), why:"wins by "+fmtGap(mg), score:mg<0.3?150:95 });
    else { winFirst=true; M.push({ k:"win", first:1, t0:w.t-5000, t1:w.t+4800, tm:w.t, lap:lapOf(R,w.s,w.t-400), a:w.s, d:sec&&sec.laps===w.laps?sec.s:-1, place:1, gap:mg, why:mg!=null?"wins by "+fmtGap(mg):"wins", score:140 }); }   /* (a win by a margin: the winner himself, in the picture before the line and after it, with the winner's words; "the live picture missed it" is only for a close finish) */
    var cut=0; try{ var lr=Kp.lr||G.last||{}; cut=Math.max(0,((lr.toMain&&lr.toMain.length)||0)); }catch(e){ cut=0; }
    for(i=1;i<fin.length&&i<10;i++){ var x=fin[i-1], y=fin[i]; if(x.laps!==y.laps) continue; var gp=(y.t-x.t)/1000;
      if(gp<0.6){ var atCut=qual&&cut>0&&i===cut;   /* i = the place of the man ahead (1 based: fin[i-1] is place i) */
        if(i===1) continue;   /* (the win is the finish moment) */
        M.push({ k:"near", t0:y.t-5200, t1:y.t+1800, tm:y.t, a:x.s, d:y.s, place:i, gap:gp, cut:atCut?1:0, lap:lapOf(R,x.s,x.t-400),
          why:ord(i)+" by "+fmtGap(gp)+(atCut?", the last spot in the Main":""), score:60+(0.6-gp)*80+(i<=3?25:0)+(atCut?45:0) }); } }
  }
  /* the holeshot */
  if(tm.hs>=0&&R.r[tm.hs]){ var hs=tm.hs, h1=tm.r[hs].t1>0?tm.r[hs].t1:4500; M.push({ k:"holeshot", t0:Math.max(0,h1-3500), t1:h1+1600, tm:h1, a:hs, d:-1, place:1, gap:null, lap:1, why:"takes the holeshot", score:(long?44:26) }); }
  /* passes and lead changes */
  passes.forEach(function(p){
    var late=endT-p.tm<Math.min(60000,endT*0.22), top=p.place<=1?100:p.place<=3?58:p.place<=6?30:p.place<=10?14:5, lap=lapOf(R,p.a,p.tm);
    var sc=top+(late?22:0)+(isH(p.a)||isH(p.d)?10:0);
    M.push({ k:p.place===1?"lead":"pass", t0:p.tm-3800, t1:p.tm+2400, tm:p.tm, a:p.a, d:p.d, place:p.place, lap:lap, gap:null, late:late?1:0,
      why:(p.place===1?"takes the lead from ":"passes ")+nm(G,idOf(R,p.d))+(p.place===1?"":" for "+ord(p.place))+" on lap "+lap, score:sc });
  });
  /* falls: the holds of the record, with the reason the model gave */
  R.r.forEach(function(rr,s){ var Rm=tm.r[s]; (Rm.hold||[]).forEach(function(h){
    var t0=h[0], o=orderAt(R,t0,{}), pa=0, k; for(k=0;k<o.length;k++) if(o[k]===s){ pa=k+1; break; }
    var out=Rm.dnf&&Rm.dnf.t<=h[1]+50&&Rm.dnf.why==="crash", con=h[5]!=null&&h[5]>=0, lap=lapOf(R,s,t0);
    var sc=(pa<=1?100:pa<=3?72:pa<=6?46:pa<=10?26:9)+(con?18:0)+(out?24:0)+(isH(s)?12:0);
    var why=reasonWords(h[3],h[5],G,R);
    M.push({ k:"fall", t0:t0-4200, t1:Math.min(t0+3800,endT+3000), tm:t0, a:s, d:con?h[5]:-1, place:pa, lap:lap, gap:null, why:"goes down"+(why?" ("+why+")":"")+", running "+ord(pa)+" on lap "+lap, out:out?1:0, cause:h[3]||"", score:sc });
  }); });
  /* E2: a battle that did not end (two men within 0.9 s of each other for 8 s or more, in the first eight places) and the start of the last lap */
  (Kp.battles||[]).forEach(function(q){ var mid=Math.round((q.t0+q.t1)/2), dup=false; M.forEach(function(x){ if((x.k==="pass"||x.k==="lead")&&Math.abs(x.tm-mid)<3000) dup=true; }); if(dup) return;
    var dur=(q.t1-q.t0)/1000, top=q.pl<=1?90:q.pl<=3?56:q.pl<=6?30:14, lap=lapOf(R,q.a,mid);
    M.push({ k:"battle", t0:mid-3200, t1:mid+2600, tm:mid, a:q.a, d:q.d, place:q.pl, lap:lap, gap:null, dur:dur, why:"battle for "+ord(q.pl)+" for "+Math.round(dur)+" s", score:top+Math.min(18,(dur-8)*2.4)+(isH(q.a)||isH(q.d)?10:0) }); });
  if(fin.length&&fin[0].laps>=3){ var w0=fin[0], prF=T.progressAt(R,w0.s,w0.t), lo=0, hi=w0.t, kk; for(kk=0;kk<14;kk++){ var md=(lo+hi)/2; if(T.progressAt(R,w0.s,md)<prF-1) lo=md; else hi=md; }
    var tl=Math.round(hi); if(w0.t-tl>12000){ var ol=orderAt(R,tl,{}), s2=ol[0]===w0.s?ol[1]:ol[0], lg=null; try{ var lpT=w0.t/prF; lg=Math.abs(T.progressAt(R,ol[0],tl)-T.progressAt(R,ol[1],tl))*lpT/1000; }catch(e){ lg=null; }   /* (N5: who really leads at the white flag, and by how many seconds: the lines of the clip say only that) */
    M.push({ k:"lastlap", t0:tl-2600, t1:tl+3600, tm:tl, a:w0.s, d:s2, place:1, lap:lapOf(R,w0.s,tl+500), gap:null, ld:ol[0], sd:ol[1], lgap:lg, why:"starts the last lap", score:46 }); } }
  /* the winner's celebration */
  /* (no celebration clip after a close finish: the winner is in the finish clip and in the interviews) */
  M.sort(function(a,b){ return a.tm-b.tm; });
  return M;
}

/* the first moment of the post-race show (the winner, or the finish) from the record's standings alone, before the scan is done: the view searches its lens while the riders come in (ShowUI.warm) */
function head(G){
  var Kp=KEPT; if(!Kp||!Kp.R||!TM()) return null; var rows=Kp.rows, R=Kp.R;
  if(!rows){ try{ rows=TM().standings(R); }catch(e){ return null; } }
  if(!rows||!rows.length) return null; var fin=rows.filter(function(r){ return !r.dnf; }); if(!fin.length) return null;
  var w=fin[0], sec=fin[1], same=sec&&sec.laps===w.laps, mg=same?(sec.t-w.t)/1000:null;
  if(mg!=null&&mg<1.0) return { k:"finish", t0:w.t-6000, t1:w.t+1800, tm:w.t, a:w.s, d:sec.s, place:1, gap:mg };
  return { k:"win", first:1, t0:w.t-5000, t1:w.t+4800, tm:w.t, a:w.s, d:same?sec.s:-1, place:1, gap:mg };
}

/* what the live picture showed: a function (t, seat) -> true, or an object with .at(t, seat); null = nothing known (nothing is "seen") */
function seenFn(seen){
  if(!seen) return null;
  if(typeof seen==="function") return seen;
  if(typeof seen.at==="function") return function(t,s){ return seen.at(t,s); };
  return null;
}
function markSeen(ms,seen){
  if(seen&&typeof seen.share==="function"){   /* helper A: seen.share(seatA, seatB, t0, t1) = the share (0..1) of that time in which both were in the live frame */
    ms.forEach(function(m){ m.seen=false; try{ m.seen=seen.share(m.a,m.d>=0?m.d:m.a,m.tm-1500,m.tm+1500)>=0.5; }catch(e){} }); return ms; }
  var f=seenFn(seen); ms.forEach(function(m){ m.seen=false; if(!f) return; try{ m.seen=!!(f(m.tm,m.a)&&(m.d<0||f(m.tm,m.d))); }catch(e){ m.seen=false; } });
  return ms;
}

/* Show.moments(G, seen): the moments of the kept race (all of them, with the score); seen marks the ones the live picture showed. null until the scan is done: use Show.ready(fn) */
function moments(G,seen){
  if(!KEPT||!KEPT.ready) return null;
  return markSeen(KEPT.moments.map(function(m){ var c={}; for(var k in m) c[k]=m[k]; return c; }),seen);
}
function ready(fn,Gx){ var Kp=KEPT; if(!Kp){ fn(null); return; } if(Kp.ready){ fn(Kp.moments); return; } Kp.cbs.push(fn); }

/* ---------------- the choice of a show's highlights ---------------- */
function pick(ms,count,fast){
  var cands=ms.map(function(m){ var c={}; for(var k in m) c[k]=m[k]; var s=m.score; if(m.seen&&m.k!=="finish"&&m.k!=="win"&&!m.first) s-=(m.k==="near"?60:34); c.rank=s; return c; });
  var chosen=[], must=cands.filter(function(m){ return m.k==="finish"||m.first; });
  cands.filter(function(m){ return m.k==="near"&&m.gap<0.5&&m.place<=9; }).sort(function(a,b){ return a.gap-b.gap; }).slice(0,2).forEach(function(m){ must.push(m); });   /* (two men within half a second at the line: the clip from the line is always in the show, the live picture may have missed it) */
  must=must.filter(function(m,i){ if(m.k!=="near") return true; for(var j=0;j<i;j++){ if(must[j].k==="near"&&Math.abs(must[j].tm-m.tm)<2500) return false; } return true; });   /* (two photo finishes from one crossing are one clip) */
  must.forEach(function(m){ chosen.push(m); });
  var wins=cands.filter(function(m){ return m.k==="win"&&!m.first; });
  /* the best people-moment (the person at home) is a candidate with a bonus */
  var rest=cands.filter(function(m){ return m.k!=="finish"&&m.k!=="win"&&!m.first; }).sort(function(a,b){ return b.rank-a.rank||a.tm-b.tm; });
  var falls=0;
  for(var i=0;i<rest.length&&chosen.length<count;i++){ var m=rest[i];
    if(m.rank<(m.k==="holeshot"?20:12)) continue;
    if(m.k==="fall"&&falls>=K.maxFall) continue;
    var near=chosen.some(function(c){ return Math.abs(c.tm-m.tm)<K.minGap; }); if(near) continue;
    chosen.push(m); if(m.k==="fall") falls++; }
  if(wins.length&&!fast&&chosen.length<count+1) chosen.push(wins[0]);
  chosen.sort(function(a,b){ return a.tm-b.tm; });
  /* a close finish is never cut from the front of the show: it goes first when it is a photo finish and the live picture did not show it */
  return chosen;
}

/* the lower third of a clip */
function lower(G,R,m,qual){
  var id=idOf(R,m.a), rd=G.riders[id]||{}, id2=m.d>=0?idOf(R,m.d):null;
  var l1="#"+(rd.plate||"")+"  "+(rd.name||""), l2="";
  switch(m.k){
    case "finish": l2=(m.d>=0&&m.gap!=null?"Wins by "+fmtGap(m.gap)+" over "+nm(G,id2):"Wins")+(m.lap?" \u00b7 lap "+m.lap:"");break;
    case "near": l2=ord(m.place)+" by "+fmtGap(m.gap)+" over "+nm(G,id2)+(m.lap?" \u00b7 lap "+m.lap:"")+(m.cut?" · the last spot in the Main":"");break;
    case "lead": l2="Takes the lead from "+nm(G,id2)+" · lap "+m.lap;break;
    case "pass": l2="Passes "+nm(G,id2)+" for "+ord(m.place)+" · lap "+m.lap;break;
    case "fall": l2="Goes down"+(m.cause?" ("+reasonWords(m.cause,m.d,G,R)+")":"")+" · lap "+m.lap+", running "+ord(m.place);break;
    case "holeshot": l2="Takes the holeshot \u00b7 lap 1";break;
    case "battle": l2="Battle for "+ord(m.place)+" with "+nm(G,id2)+" \u00b7 lap "+m.lap;break;
    case "lastlap": l2="Starts the last lap"+(id2?(m.ld!=null&&m.ld!==m.a?" \u00b7 "+nm(G,id2)+" leads":" \u00b7 "+nm(G,id2)+" behind"):"");break;
    case "form": l2="On his way to the win";break;
    case "win": l2=m.first?(m.d>=0&&m.gap!=null?"Wins by "+fmtGap(m.gap)+" over "+nm(G,id2):"Wins"):"The winner's celebration";break;
  }
  return { n:rd.plate||"", name:rd.name||"", l1:l1, l2:l2, id:id, id2:id2 };
}
var TAG={ finish:"The finish", near:"Close finish", lead:"The lead", pass:"A pass", fall:"A fall", holeshot:"The start", win:"The winner", battle:"The battle", lastlap:"Last lap", form:"The winner" };

/* E2: THE STORY OF A RACE (the CEO: "there should be a post race show at the end of every race where they talk about the riders and that race and show all of the highlights ... just like on TV"):
   the start (the holeshot), the moments that decided it by weight (the lead, passes, the battle that did not end, the fall that mattered, the last lap) in the order they happened, the close finishes the live picture missed,
   and the finish last. A person at home is in it whenever something happened to him. A cold open before all of it: the winner riding, at a time no other moment of the show uses. */
function story(ms,G,Kp,long,fast,sd){
  var R=Kp.R, hum={}; (G.humans||[]).forEach(function(h){ hum[h]=1; });
  var isH=function(s){ return s>=0&&R.r[s]&&hum[R.r[s].id]; };
  var cnt=long?(fast?3:5):(fast?2:4); if(sd) cnt=2; if(long&&!fast&&!sd&&!G.one&&(!G.round||G.round.done)) cnt=MX.RaceShow?10:8;   /* N5: the last race of a round: the long post-game show has the room (about four minutes) */
  var cands=ms.map(function(m){ var c={}; for(var k in m) c[k]=m[k]; var s=m.score; if(m.seen&&m.k!=="finish"&&m.k!=="win"&&!m.first) s-=(m.k==="near"?60:34); c.rank=s; return c; });
  var fm=null, nears=[], chosen=[], capK=cnt>=10?{ fall:3, pass:3, lead:2, battle:2, holeshot:1, lastlap:1 }:{ fall:2, pass:2, lead:2, battle:1, holeshot:1, lastlap:1 }, nk={};   /* (2026-12-28: the long post-game of a round has room for more of the race: race-show.js) */
  cands.forEach(function(m){ if(m.k==="finish"||m.first) fm=fm||m; });
  cands.filter(function(m){ return m.k==="near"&&m.gap<0.5&&m.place<=9; }).sort(function(a,b){ return a.gap-b.gap; }).forEach(function(m){ if(nears.length<2&&!nears.some(function(x){ return Math.abs(x.tm-m.tm)<2500; })) nears.push(m); });   /* (two men within half a second at the line: the clip from the line is always in the show: the live picture may have missed it) */
  var rest=cands.filter(function(m){ return m.k!=="finish"&&m.k!=="near"&&m.k!=="win"&&!m.first; }).sort(function(a,b){ return b.rank-a.rank||a.tm-b.tm; });
  function room(m){ return !chosen.some(function(c){ return Math.abs(c.tm-m.tm)<K.minGap; })&&!(fm&&Math.abs(fm.tm-m.tm)<K.minGap)&&(nk[m.k]|0)<(capK[m.k]||1); }
  function add(m){ chosen.push(m); nk[m.k]=(nk[m.k]|0)+1; }
  /* the start: the first beat of the story (a Main always opens on it) */
  var hs=rest.filter(function(m){ return m.k==="holeshot"; })[0]; if(hs&&long&&hs.rank>=20&&room(hs)) add(hs);
  /* the person at home: his best moment, when it was worth a clip */
  var hm=rest.filter(function(m){ return (isH(m.a)||isH(m.d))&&m.rank>=14&&m.k!=="holeshot"; })[0]; if(hm&&room(hm)&&chosen.length<cnt) add(hm);
  /* then by weight, one of each kind before a second of any */
  var seenK={}; chosen.forEach(function(c){ seenK[c.k]=1; });
  [0,1].forEach(function(pass2){ for(var i=0;i<rest.length&&chosen.length<cnt;i++){ var m=rest[i]; if(chosen.indexOf(m)>=0) continue; if(!pass2&&seenK[m.k]) continue; if(m.rank<(m.k==="holeshot"?20:m.k==="lastlap"?30:12)) continue; if(!room(m)) continue; add(m); seenK[m.k]=1; } });
  chosen.sort(function(a,b){ return a.tm-b.tm; });
  nears.sort(function(a,b){ return a.tm-b.tm; });
  return { fin:fm, story:chosen, nears:nears, cands:cands };
}
/* the winner's cold open: a time of his ride that no other moment of the show uses (he leads there, clear of the next man) */
function formMoment(R,rows,chosen,fm,endT){
  if(!rows||!rows.length||endT<20000) return null; var w=rows[0], fr=[0.62,0.5,0.7,0.38,0.8], i, tf, j, ok;
  for(i=0;i<fr.length;i++){ tf=Math.round(endT*fr[i]); ok=tf>9000&&tf<endT-9000; for(j=0;ok&&j<chosen.length;j++) if(Math.abs(chosen[j].tm-tf)<6500) ok=false; if(fm&&Math.abs(fm.tm-tf)<8000) ok=false; if(ok) return { k:"form", t0:tf-2600, t1:tf+2600, tm:tf, a:w.s, d:-1, place:1, gap:null, lap:lapOf(R,w.s,tf), why:"riding to the win", score:0, cold:1 }; }
  return null;
}
/* ---------------- Show.post(G, moments, opts) ---------------- */
function raceKind(G,kp){ return (kp&&kp.kind)||""; }
function post(G,ms,o){
  o=o||{}; var Kp=KEPT; if(!Kp) return [];
  G=gOf(Kp,G);
  var R=Kp.R, kind=Kp.kind, long=kind==="main"||kind==="moto", fast=!!o.fast, one=!!G.one;
  var brief=isSmall(G)&&twoDay()&&!fast;   /* THE SMALL CLASS'S SHORT SHOW (60 to 90 s with the winner's interview): the finish first, the play that decided it, the winner, its own standings, "now the big class" */
  var shortDay=dayShort(G), segs=[], lr=G.last||{}, rows=Kp.rows||[];
  var winId=rows.length?R.r[rows[0].s].id:(lr.order&&lr.order[0])||null, label=Kp.label||lr.label||"The race"; if(brief) label=clsOf(G)+" "+label;
  var c=G.cal&&G.cal[Kp.ri]||{};
  var S=story(ms||[],G,Kp,long&&!brief,fast,shortDay||brief), fm=S.fin, endT=Kp.endT||(rows.length?rows[0].t:0);
  var cold=winId&&!brief?formMoment(R,rows,S.story,fm,endT):null;
  var ttl={ big:label, small:(c.city||c.venue||"")+(winId?" \u00b7 "+nm(G,winId)+" wins":"") };
  function clipSeg(m,extra){ var lt=lower(G,R,m), sg={ k:"clip", ms:clipLen(m,false), m:m, tag:TAG[m.k]||"", lt:lt, slow:true, seen:!!m.seen, title:null };
    if(m.k==="form"&&winId) sg.lt={ n:pl(G,winId), name:nm(G,winId), l1:"#"+pl(G,winId)+"  "+nm(G,winId), l2:"Wins "+(/^the /i.test(label)?"the "+label.slice(4):/\d$/.test(label)?label:"the "+label)+(c.city?" \u00b7 "+c.city:""), id:winId, id2:null };   /* ("Wins the Main Event", "Wins Heat 1": it read "Wins Main Event") */
    if(extra) for(var k in extra) sg[k]=extra[k]; return sg; }
  var list=[]; if(cold) list.push(clipSeg(cold,{ cold:1, one:1, slow:false, title:ttl }));
  S.story.forEach(function(m){ list.push(clipSeg(m)); });
  S.nears.slice(0,brief?1:9).forEach(function(m){ list.push(clipSeg(m)); });
  if(fm){ var fs=clipSeg(fm,{ last:1 }); if(winId&&fm.k==="win"||winId&&fm.k==="finish") fs.lt=lower(G,R,fm); list.push(fs); }
  if(brief&&fm&&list.length>1){ var fl=list.pop(); fl.last=0; fl.brief=1; fl.slow=false; list.unshift(fl); list.forEach(function(x,j){ x.brief=1; if(j>0){ x.slow=true; } }); }   /* (not the long show's order: the finish opens it, then the play that decided it) */
  if(list.length&&!list[0].title){ list[0].title=ttl; }
  if(!list.length) segs.push({ k:"title", ms:long?3400:2000, tag:"HIGHLIGHTS", big:label, small:ttl.small, ids:winId?[winId]:[] });
  list.forEach(function(x){ segs.push(x); });
  /* what it means: the places that moved on (a qualifier), the points (a championship), what is next */
  var tail="", names=null;
  if(lr&&lr.toMain&&lr.toMain.length&&(kind==="heat"||kind==="semi"||kind==="lcq")){ tail="Through to the Main"; names=lr.toMain.map(function(id){ var f=nm(G,id).split(" "); return f[f.length-1]; }); }
  if(!one&&G.results&&G.results.length&&long){
    var L=null; try{ L=SN().standings(G); }catch(e){ L=null; }
    var midR=!!(G.round&&!G.round.done&&Kp.ri>=0);   /* (N5: in the middle of a round the points are those of the rounds before it: the card says so, and the first round has none yet) */
    var fin9=!!G.over&&!midR;   /* (2026-12-29: the season's last show: the card crowns the champion, it read "Points after round 16" under "That lead is nothing. One bad weekend, and it's gone.") */
    if(L&&L.length&&!(midR&&Kp.ri<1)) segs.push({ k:"points", ms:long?5200:3000, tag:fin9?"FINAL STANDINGS":"STANDINGS", big:(brief?clsOf(G)+" \u00b7 ":"")+(fin9?G.year+" champion: "+nm(G,L[0].id):midR?"Points after round "+Kp.ri+"":"Points after round "+(Kp.ri+1)), rows:L.slice(0,5).map(function(r){ return { p:r.place, id:r.id, pts:r.pts, n:nm(G,r.id), plate:pl(G,r.id), d:r.place>1?L[0].pts-r.pts:0 }; }) });
  }
  var nx=null; try{ nx=SN().next(G); }catch(e){ nx=null; }
  var dn=twoDay()?dayNext(G,nx):null; if(dn) nx=dn;   /* (a day of two classes: the race that really comes next) */
  var nxt=tail||(nx&&nx.label?nextWords(G,nx,Kp):"");   /* (the card's own tag says NEXT: it read "NEXT / NEXT: ROUND 2") */
  if(one&&long&&!brief) nxt="";
  if((brief||isSmall(G)&&twoDay())&&!dn){ var hm=null; try{ hm=MX.Day.nick(MX.Day.home()); }catch(e){ hm=null; } segs.push({ k:"next", ms:2800, tag:"NEXT", big:"Now the "+(hm&&hm.many||"big class"), small:"", names:null, m:null, nk:"", dayEv:"day_hand" }); }
  else if(nxt){ segs.push({ k:"next", ms:names?Math.max(3600,Math.min(5400,2200+names.length*300)):(long?2800:2200), tag:"NEXT", big:nxt, small:"", names:names, m:null, nk:(nx&&nx.label)||"" }); }   /* (nk: the next race's own label, which the booth reads to say what comes next: a place with "Motocross" in its name must not read as a moto) */
  fit(segs,brief?40000:long?(fast?52000:((!G.round||G.round.done)&&!one?(MX.RaceShow&&!shortDay?150000:118000):(MX.ShowFormats?90000:70000))):(fast?36000:(MX.ShowFormats?80000:60000)));   /* (2026-12-28: a play is now 2 to 4 shots; the page holds a show between two races to 60 to 120 s, show-formats.js short) */
  /* N5: the conversation over the pictures (show-talk.js): the result, the interview, the round in the points, the wrap; a fast game (or a day the people skipped) keeps the old short show */
  var endR=(!G.round||!!G.round.done)&&long&&!brief;
  if(MX.ShowTalk&&MX.ShowTalk.plan&&!fast&&!shortDay&&!one){ try{ MX.ShowTalk.plan("post",G,segs,{ brief:brief, endRound:endR, kind:kind, ri:Kp.ri, label:label, where:c.city||c.venue||"", ms:ms, slot:long&&!!(MX.InterviewUI&&MX.Interviews&&MX.Interviews.wanted&&MX.Interviews.wanted(G)) }); }catch(e){} }
  if(!segs.len&&MX.ShowFormats&&MX.ShowFormats.short&&!fast&&!shortDay&&!one&&!brief) try{ MX.ShowFormats.short(G,segs,"post",{ label:label, ms:ms }); }catch(e){}   /* (2026-12-28: a show between two races: 60 to 120 s, never in the order of the last one) */
  return segs;
}

/* the card after a round's last race: the next race is at another place, so it says where (never "Next: Heat 1" with no place) */
function nextWords(G,nx,Kp){
  var c0=G.cal&&G.cal[Kp.ri]||{}, c1=nx.round||(G.cal&&G.cal[G.ri])||{}, w1=c1.city||c1.venue||"";
  if(nx.round&&G.cal&&G.cal.indexOf(nx.round)!==Kp.ri&&G.cal.indexOf(nx.round)>=0&&w1) return "Round "+(G.cal.indexOf(nx.round)+1)+" \u00b7 "+w1+" \u00b7 "+nx.label;
  return nx.label;
}
/* (2026-12-29, the owner: Party's show after the big Main ended on "Next: Round 2 · Houston · Heat 1", and the 125 West Main Event is that night's first race. On a day of two classes the card
   names the small race due before the big class's next one (raceday.js D.due); after a small race with none due it hands over to the big class, at every game speed) */
function dayNext(G,nx){ var C=DYM()&&MX.Day.cur, d=null; if(!C||!C.due) return null; try{ d=C.due(); }catch(e){ d=null; } return d&&d.label&&d.G!==G?{ label:d.cls+" "+d.label, round:C.G===G&&nx?nx.round:null }:null; }
/* ---------------- Show.pre(G, ri, race) ---------------- */
function qualRow(G,ri,id){ var Q=G.ql&&G.ql[ri]; if(!Q||!Q.rows) return null; for(var i=0;i<Q.rows.length;i++) if(Q.rows[i].id===id) return Q.rows[i]; return null; }
/* ---- the day: when everybody skips the first two shows of a day the next ones are short (a third of the length) that day ---- */
var DAY={ key:"", n:0, sk:0, short:false };
function dayKey(G){ return (G&&G.year||"")+"|"+(G&&G.ri|0)+"|"+(G&&G.one?1:0); }
function dayShort(G){ return DAY.key===dayKey(G)&&DAY.short; }
function noteEnd(G,why){ var k=dayKey(G); if(DAY.key!==k){ DAY.key=k; DAY.n=0; DAY.sk=0; DAY.short=false; } if(DAY.n<2){ DAY.n++; if(why==="skip") DAY.sk++; if(DAY.n===2&&DAY.sk===2) DAY.short=true; } }

function lastBackBig(b){ return b&&b.length; }
/* the look back of a pre-race show: the race before this one. The same day (same track): clips of its own record (V.clip with rec); another place: the stills taken while its show played, else its facts in words */
function lookBack(G,ri,long,fast){
  var E=EARLY.K; if(E&&!EARLY.done&&!isSmall(G)&&otherCls(E,G)){ EARLY.done=true; return earlyBack(G,E); }
  var P=KEPT; if(!P||!P.R) return null;   /* (the race that was kept last = the one just before this one) */
  if(otherCls(P,G)) return earlyBack(G,P);   /* (the other class of this evening: its own names, its own clips) */
  if(P.G&&DYM()&&P.G!==G&&P.G.sid!==G.sid&&P.eve!==eveKey(G)) return null;
  var c=G.cal&&G.cal[P.ri]||{}, where=c.city||c.venue||"", same=P.ri===ri&&P.year===G.year, out=[];
  var lr=G.last&&G.last.key===P.key?G.last:null, winId=P.rows&&P.rows.length?idOf(P.R,P.rows[0].s):(lr&&lr.order&&lr.order[0])||null;
  var plabel=P.label||(lr&&lr.label)||"The last race";
  out.push({ k:"title", ph:"back", ms:K.pre.back, tag:"LOOK BACK", eyebrow:same?"Earlier today":"Last time out", big:plabel, small:where+(winId?" \u00b7 "+nm(G,winId)+" wins":""), ids:winId?[winId]:[] });
  /* no clip, no picture: the facts */
  var gp=null; if(P.rows&&P.rows.length>1&&P.rows[1].laps===P.rows[0].laps) gp=(P.rows[1].t-P.rows[0].t)/1000;
  out.push({ k:"spot", ph:"backfacts", ms:K.pre.spot, tag:"LAST RACE", big:winId?nm(G,winId):plabel, small:(winId?"Won ":"")+plabel+(where?" \u00b7 "+where:"")+(gp!=null?" \u00b7 by "+fmtGap(gp):""), ids:winId?[winId]:[], plate:winId?pl(G,winId):"", back:true });
  return out;
}

/* THE LOOK BACK AT THE OTHER CLASS ("Earlier tonight": the small class's finish in the big class's first pre-race show): the title, then its finish and its biggest play as MOVING clips of that record with ITS riders (K and G are the record's);
   when the record has no plays yet, a card with its winner (names always from the record's own season, never a still picture passed off as a replay) */
function earlyBack(G,P){
  var PG=P.G, c=PG.cal&&PG.cal[P.ri]||{}, where=c.city||c.venue||"", out=[], cn=clsOf(PG), lbl=cn+" "+(P.label||"race"), nk=null, w=P.rows&&P.rows.length?idOf(P.R,P.rows[0].s):null;
  try{ nk=MX.Day.nick(PG); }catch(e){ nk=null; }
  var T={ k:"title", ph:"back", ms:K.pre.back, tag:"EARLIER", eyebrow:"Earlier "+(nk&&nk.in||"today"), big:lbl, small:where+(w?" \u00b7 "+nm(PG,w)+" wins":""), ids:[], G:PG, dayEv:"day_early" };
  out.push(T);
  var pl2=(P.ready&&P.moments&&P.moments.length)?plays(PG,P,2):[];
  if(pl2.length){ pl2.forEach(function(m,j){ out.push(backClip(G,P,m,null)); }); }
  else out.push({ k:"spot", ph:"backfacts", ms:K.pre.spot, tag:"EARLIER", big:w?nm(PG,w):lbl, small:(w?"Won ":"")+lbl+(where?" \u00b7 "+where:""), ids:[], back:true, G:PG });
  return out;
}

/* ---- the plays of a race, for the shows after it ---- *//* ---- the plays of a race, for the shows after it ---- */
function copy(m){ var c={}, k; for(k in m) c[k]=m[k]; return c; }
function wasUsed(Kp,m){ var u=Kp.used||[], i; for(i=0;i<u.length;i++) if(Math.abs(u[i].tm-m.tm)<2500&&(u[i].a===m.a||u[i].k===m.k)) return true; return false; }
/* the biggest plays of one race, in the order they happened: by their weight, one of each kind before a second of any; what a show has shown already today comes after what it has not; the finish is the last one */
function plays(G,Kp,n){
  var c=(Kp.moments||[]).map(function(m){ var x=copy(m); x.rank=m.score-(wasUsed(Kp,m)?38:0); return x; }), out=[], nk={}, cap={ fall:3, pass:2, lead:2, battle:2, near:1, holeshot:1, lastlap:1 }, fm=null, i;
  c.forEach(function(m){ if(m.k==="finish"||m.first) fm=fm||m; });
  c=c.filter(function(m){ return m!==fm&&m.k!=="win"; }).sort(function(x,y){ return y.rank-x.rank||x.tm-y.tm; });
  function room(m){ return !out.concat(fm?[fm]:[]).some(function(q){ return Math.abs(q.tm-m.tm)<K.minGap; })&&(nk[m.k]|0)<(cap[m.k]||1); }
  [0,1].forEach(function(round){ for(i=0;i<c.length&&out.length<n-(fm?1:0);i++){ var m=c[i]; if(out.indexOf(m)>=0||!round&&nk[m.k]||m.rank<8||!room(m)) continue; out.push(m); nk[m.k]=(nk[m.k]|0)+1; } });
  var big=out.slice().sort(function(x,y){ return y.rank-x.rank; }).slice(0,2); out.forEach(function(m){ m.big=big.indexOf(m)>=0; });
  out.sort(function(x,y){ return x.tm-y.tm; }); if(fm){ fm.big=true; out.push(fm); } return out; }
function placeOf(G,Kp){ G=gOf(Kp,G); var c=G.cal&&G.cal[Kp.ri]||{}; return c.city||c.venue||""; }
/* a play as a segment: K = its race (show-ui.js plays it with that race's riders, show-talk.js tells it from that race's facts); the two biggest of a race in two passes (real time, then slow), the others once */
/* the time a play is on the screen: its shots added up (show-formats.js: 2 to 4 shots from different places), else the old two passes */
function clipLen(m,one){ var F=MX.ShowFormats; if(F&&F.wall) try{ return Math.round(F.wall(m.k,m.k==="finish"||!!m.first||(m.score|0)>=90,!!one)*1000)+(one?400:500); }catch(e){} return one?K.pre.backClip:(K.clipMs[m.k]||8800); }
function backClip(G,Kp,m,extra){ var oc=otherCls(Kp,G); G=gOf(Kp,G); var lt=lower(G,Kp.R,m), one=!m.big, sg={ k:"clip", K:Kp, ms:clipLen(m,one), m:m, tag:(oc?clsOf(G)+" ":"")+Kp.label, lt:lt, slow:!one, one:one?1:0, seen:false, title:null, back:true, ph:"back", where:placeOf(G,Kp)+(Kp.label?" \u00b7 "+(oc?clsOf(G)+" ":"")+Kp.label:""), G:oc?G:undefined }, k; if(extra) for(k in extra) sg[k]=extra[k]; return sg; }
/* the look back of today: every race of the day so far, one after the other, each with its biggest plays */
function backToday(G,D,long){ var out=[], n=D.length===1?6:D.length===2?4:3; if(long&&D.length<=2) n++;
  D.forEach(function(Kp){ var w=Kp.rows&&Kp.rows.length?idOf(Kp.R,Kp.rows[0].s):null; plays(G,Kp,n).forEach(function(m,j){ out.push(backClip(G,Kp,m,j?null:{ title:{ big:Kp.label, small:(w?nm(G,w)+" wins":placeOf(G,Kp)) } })); }); }); return out; }
/* who to watch in the race that comes, each in his own best play of today (a race whose riders have ridden today: the last chance, the Main, the second moto) */
function watchToday(G,D,ids,n,done){ var c=[], got={}; D.forEach(function(Kp){ var w=Kp.rows&&Kp.rows.length?idOf(Kp.R,Kp.rows[0].s):null; if(w) c.push(w); }); var L=null; try{ L=SN().standings(G); }catch(e){ L=null; } if(L&&L.length&&L[0].pts>0) c.push(L[0].id); (G.humans||[]).forEach(function(h){ c.push(h); });
  var out=[]; c.forEach(function(id){ if(out.length>=n||got[id]||ids.indexOf(id)<0) return; got[id]=1; var q=reel(G,"pre",{ ids:[id] },done); if(!q||q.K.ride) return; var place=0; (q.K.rows||[]).forEach(function(r,j){ if(idOf(q.K.R,r.s)===id) place=j+1; });
    out.push({ k:"spot", ms:7000, ph:"back", tag:"ONE TO WATCH", big:nm(G,id), small:place?(place===1?"Won ":ord(place)+" in ")+q.K.label:"", plate:true, ids:[id], say:{ k:"lead", lead:"form", aId:id } }); });   /* (a card: his own plays of today run under it, one after the other: show-ui.js THE REEL) */ return out; }
/* ---- THE REEL: the moving picture under every card of a show that is talked over ----
   reel(G, kind, seg, used) -> { K, m, key } or null: the men the card is about (seg.ids) in their own plays of today, else riding; a card about nobody: the day's plays this show has not shown, then the leaders riding. Before the first race of a day: the men of the race at
   the gate on their qualifying rides (K.ride: one man on the track). */
function reelKey(Kp,m){ return Kp.key+"|"+m.k+"|"+Math.round(m.tm/2500)+"|"+m.a; }
function rideAt(G,Kp,seat,used,solo){ var R=Kp.R, rw=null, fr=[0.42,0.66,0.3,0.55,0.78,0.24,0.86,0.5,0.36,0.72], i, tf, end; (Kp.rows||[]).forEach(function(r){ if(r.s===seat) rw=r; }); if(!rw) return null; end=Math.min(rw.t||0,Kp.endT||rw.t||0); if(!(end>16000)) return null;
  for(i=0;i<fr.length;i++){ tf=Math.round(end*fr[(i+(seat%fr.length))%fr.length]); if(tf<9000||tf>end-5000||stateOf(R,seat,tf-2600)!=="run"||stateOf(R,seat,tf)!=="run"||stateOf(R,seat,tf+2600)!=="run") continue; var m={ k:"form", t0:tf-2600, t1:tf+2600, tm:tf, a:seat, d:-1, place:0, gap:null, lap:lapOf(R,seat,tf), why:"riding", score:0, cold:1, solo:solo?1:0 }; if(!used[reelKey(Kp,m)]) return m; }
  return null; }
var FIELDTAG=/^(THE FIELD|THE MEN TO WATCH|THE QUALIFYING|THE PICKS|YOUR RIDER|FASTEST IN QUALIFYING|AT THE GATE|ONE TO WATCH)$/;
function reel(G,kind,seg,used){
  used=used||{}; var D=(kind==="post"?[KEPT].concat(day(G).filter(function(Kp){ return Kp!==KEPT; }).reverse()):day(G).slice().reverse()).filter(function(Kp){ return Kp&&Kp.R&&Kp.rows&&Kp.rows.length&&Kp.moments&&!otherCls(Kp,G); }), ids=seg&&seg.ids||[], i, best=null, bs=12, q;
  var RD0=kind==="pre"?ride(G):null, field=kind==="pre"&&RD0&&RD0.ready&&(!D.length||!ids.length&&FIELDTAG.test(String(seg&&seg.tag||"")));
  function seatsOf(Kp){ var a=[]; Kp.R.r.forEach(function(r,s){ if(ids.indexOf(r.id)>=0) a.push(s); }); return a; }
  if(!field) for(i=0;i<D.length;i++){ (function(Kp){ var st=ids.length?seatsOf(Kp):null; if(st&&!st.length) return; Kp.moments.forEach(function(m){ if(m.k==="win"&&!m.first||used[reelKey(Kp,m)]||st&&st.indexOf(m.a)<0&&st.indexOf(m.d)<0) return; var s=m.score-i*14-(wasUsed(Kp,m)?30:0)-(st&&st.indexOf(m.a)<0?30:0)-(m.k==="fall"&&ids.length?25:0); if(s>bs){ bs=s; best={ K:Kp, m:copy(m) }; } }); })(D[i]); }
  if(!best&&!field) for(i=0;i<D.length&&!best;i++){ var st=ids.length?seatsOf(D[i]):D[i].rows.slice(0,6).map(function(r){ return r.s; }); for(var j=0;j<st.length&&!best;j++){ q=rideAt(G,D[i],st[j],used); if(q) best={ K:D[i], m:q }; } }
  if(!best&&RD0&&RD0.ready){ var L=[], Q=G.ql&&G.ql[G.ri]; if(ids.length) L=seatsOf(RD0); else { if(Q&&Q.rows) Q.rows.forEach(function(r){ RD0.R.r.forEach(function(x,s){ if(x.id===r.id) L.push(s); }); }); RD0.rows.forEach(function(r){ if(L.indexOf(r.s)<0) L.push(r.s); }); L=L.slice(0,12); }
    var lo=1e9; L.forEach(function(s,j){ var c=(used["man|"+s]|0)*100+j; if(c<lo){ q=rideAt(G,RD0,s,used,true); if(q){ lo=c; best={ K:RD0, m:q }; } } }); }
  if(best) best.key=reelKey(best.K,best.m); return best; }
function reelTake(q,used){ if(!q) return; used[q.key]=1; if(q.K.ride) used["man|"+q.m.a]=(used["man|"+q.m.a]|0)+1; }

function pre(G,ri,race,o){
  o=o||{};
  var segs=[], c=G.cal&&G.cal[ri]||{}, rd=null; try{ rd=RD().current(G.round); }catch(e){ rd=null; }
  function stretch(a,i0,i1,want){ var tot=0, fix=0, j; for(j=i0;j<i1;j++){ if(a[j].k==='clip') fix+=a[j].ms; else tot+=a[j].ms; } if(tot<=0||tot+fix>=want) return; var f=Math.min(1.8,(want-fix)/tot); for(j=i0;j<i1;j++) if(a[j].k!=='clip') a[j].ms=Math.round(a[j].ms*f); }
  var label=rd?rd.label:"", kind=rd?rd.kind:"", RG=G.round, cur=RG?(RG.cur|0):0, firstOfRound=o.firstOfDay!=null?!!o.firstOfDay:firstOfDay(G,true), long=kind==="main"||kind==="moto", one=!!G.one, fast=!!o.fast, sh=dayShort(G);
  var startOfDay=(one||ri===0)&&kind==="heat"&&cur<2&&!(twoDay()&&!firstOfRound);   /* (a heat after the small class's race has its short pre-race show, with the look back at that race) */   /* the first two heats of a season have no pre-race show (the CEO); the pre-game still opens the round */
  var where=(c.venue||c.city||"")+(c.city&&c.venue&&c.city!==c.venue?" \u00b7 "+c.city+(c.state?", "+c.state:""):"");
  var eyebrow=one?"One race \u00b7 "+G.year:"Round "+(ri+1)+" of "+G.cal.length+" \u00b7 "+G.year;
  var ids=[]; if(race&&race.r) race.r.forEach(function(p){ ids.push(p.id); });
  var Q=G.ql&&G.ql[ri], used={};
  function spotLeader(ms){ var L=null; if(!one&&G.results&&G.results.length){ try{ L=SN().standings(G); }catch(e){ L=null; } }
    if(L&&L.length&&L[0].pts>0){ var ld=L[0]; segs.push({ k:"spot", ph:"game", ms:ms, tag:"POINTS LEADER", big:nm(G,ld.id), small:ld.pts+" points"+(L[1]?(ld.pts-L[1].pts>0?" \u00b7 "+(ld.pts-L[1].pts)+" clear of "+nm(G,L[1].id):" \u00b7 level with "+nm(G,L[1].id)):""), ids:[ld.id], plate:pl(G,ld.id), cam:"rider" }); used[ld.id]=1; } }
  function spotQual(ms){ if(Q&&Q.best&&G.riders[Q.best]){ var qr=qualRow(G,ri,Q.best), F=QL(); segs.push({ k:"spot", ph:"game", ms:ms, tag:"FASTEST IN QUALIFYING", big:nm(G,Q.best), small:(qr&&qr.best&&F&&F.fmt?F.fmt(qr.best)+" \u00b7 ":"")+"fastest of "+(Q.n||ids.length)+" riders", ids:[Q.best], plate:pl(G,Q.best), cam:"rider" }); used[Q.best]=1; } }
  function spotRival(ms){ var Rv=RV(); if(Rv&&Rv.on&&Rv.on(G)&&ids.length){ try{ var tp=Rv.top(G,1,{ids:ids}); if(tp&&tp[0]){ var vw=Rv.view(G,tp[0],null,false); if(vw&&vw.why) segs.push({ k:"spot", ms:ms, tag:"RIVALS", big:vw.A+" and "+vw.B, small:vw.why, ids:[vw.a,vw.b], cam:"pair" }); } }catch(e){} } }
  function spotYou(ms){ if(race&&race.r&&G.humans&&G.humans.length){ var hs=-1; race.r.forEach(function(p,s){ if(hs<0&&p.human) hs=s; });
    if(hs>=0){ var hid=race.r[hs].id, qh=qualRow(G,ri,hid); segs.push({ k:"spot", ms:ms, tag:"YOUR RIDER", big:nm(G,hid), small:"Gate "+(hs+1)+(qh&&qh.place&&qh.place!==hs+1?" (not the qualifying order)":"")+(qh&&qh.place?" \u00b7 "+(qh.place===1?"fastest":ord(qh.place))+" in qualifying":""), ids:[hid], plate:pl(G,hid), cam:"rider" }); } } }
  function spotPicks(ms){ if(isSmall(G)) return; try{ var Fa=MX.Fantasy||req("./fantasy.js"); if(Fa&&Fa.on&&Fa.on(G)) segs.push({ k:"spot", ph:"picks", ms:ms, tag:"THE PICKS", big:"The picks are in", small:"Top five and the bonus place", ids:[], cam:"gate" }); }catch(e){} }
  /* ROUND ONE of a season (the lead, 2026-12-26: "round one is too thin"): the place, last year's champion and the two behind him, each his own shot. EVERYTHING here is last year's, from the history book (data/history.js,
     seasons that were over before this round's date) or from the game's own carried-over season (G.carry): never a real result of the season being raced */
  function lastYear(){
    var H=null; try{ H=g.MXWarHistory||req("./data/history.js")||g.MXWarHistory; }catch(e){ H=null; } var date=c.date||"", out=null;
    function idOf(name){ var k=String(name||"").toLowerCase().trim(), r; if(!k) return null; for(var q=0;q<(G.roster||[]).length;q++){ r=G.riders[G.roster[q]]; if(r&&String(r.name||"").toLowerCase().trim()===k) return G.roster[q]; } return null; }
    function wins(r){ return r&&r.w!=null?r.w|0:0; }
    if(G.carry&&G.carry.champion&&G.carry.from&&G.carry.champion.name){ out={ year:G.carry.from.year, top:[{ name:G.carry.champion.name, id:idOf(G.carry.champion.name), pos:1, w:G.carry.champion.wins|0 }], carry:true }; }
    if(H&&H.seasons&&date&&!G.tier){ var best=-1, i;   /* (class2: the history book is the premier class's; a season of the smaller class only knows its own carried-over champion) */ for(i=0;i<H.seasons.length;i++){ var x=H.seasons[i]; if(x[1]===G.series&&x[0]!==G.sid&&x[2]<=G.year&&x[4]&&x[4]<date&&(best<0||x[4]>H.seasons[best][4])) best=i; }
      if(best>=0&&!out){ var X=H.seasons[best], top=[]; H.rs.forEach(function(r){ if(r[1]===best&&r[2]>=1&&r[2]<=10){ var nm0=H.s[H.p[r[0]]]; top[r[2]-1]={ name:nm0, id:idOf(nm0), pos:r[2], w:wins({w:r[3]}) }; } });
        out={ year:X[2], top:top.filter(Boolean) }; } }
    return out; }
  function roundOne(){
    var hasPl=false, fact="", PL=null; try{ PL=MX.Places||req("./places.js"); var key=PL&&PL.forVenue?PL.forVenue(c.venue||""):null; if(key){ var fs=PL.facts(key,G.year); if(fs&&fs.length){ var L0=(fs[0].L&&fs[0].L[0])||""; fact=String(L0).replace(/^[A-Z]\|[^|]*\|/,"").replace(/\{[a-z0-9]+\}/g,"").replace(/\s+/g," ").trim(); if(fact.length>150) fact=""; } } }catch(e){ fact=""; }
    segs.push({ k:"spot", ph:"game", ms:6500, tag:"THE PLACE", big:c.venue||c.city||"The track", small:fact||((c.city?c.city+(c.state?", "+c.state:""):"")+" \u00b7 round 1 of "+G.cal.length), ids:[], cam:"gate" });
    segs.push({ k:"spot", ph:"game", ms:6500, tag:"THE CROWD", big:(c.city||c.venue||"Today")+" opens the season", small:"The season starts here, in front of the people", ids:[], cam:"crowd" });
    var LY=lastYear(); if(!LY||!LY.top||!LY.top.length) return;
    function line(t){ var R=t.id&&G.riders[t.id], bike=R&&R.bike&&R.bike!=="Privateer"?R.bike+" \u00b7 ":""; return bike+(t.pos===1?"Champion in "+LY.year:ord(t.pos)+" in the "+LY.year+" championship")+(t.w>0?" \u00b7 "+t.w+(t.w===1?" win":" wins"):""); }
    /* only men who are here today: in this race, or (a stadium heat) in the qualifying of the round. A champion who stays at home hurt is not "the one to watch" */
    function inRace0(x){ return ids.indexOf(x)>=0; } function here(x){ return inRace0(x)||!!qualRow(G,ri,x); }
    var ch=LY.top[0];
    if(ch&&ch.pos===1&&ch.id&&here(ch.id)){ segs.push({ k:"spot", ph:"game", ms:8000, tag:"LAST YEAR'S CHAMPION", big:ch.name, small:"The man everybody wants to beat \u00b7 "+line(ch), ids:[ch.id], plate:pl(G,ch.id), cam:inRace0(ch.id)?"rider":"gate", cv:1 }); used[ch.id]=1; }
    var inRace={}; ids.forEach(function(x){ inRace[x]=1; });
    var fav=0; LY.top.filter(function(t){ return t&&t.pos>1&&t.id&&here(t.id); }).sort(function(a,b){ return (inRace[b.id]?1:0)-(inRace[a.id]?1:0)||a.pos-b.pos; }).forEach(function(t){ if(fav>=2) return; fav++; segs.push({ k:"spot", ph:"game", ms:7000, tag:fav===1?"THE FAVOURITE":"THE CHALLENGER", big:t.name, small:line(t), ids:[t.id], plate:pl(G,t.id), cam:inRace[t.id]?"rider":"gate", cv:fav===1?2:1 }); used[t.id]=1; });
  }
  /* 1. THE PRE-GAME SHOW: once per round, first of all (45 to 75 s): the place, the points, the stories of the day, the picks */
  if(firstOfRound){
    segs.push({ k:"title", ph:"game", ms:sh?K.pre.title:K.pre.gameTitle, tag:"PRE-GAME", big:c.city||c.venue||label||"Today", small:where, eyebrow:eyebrow, venue:true, ids:[] });
    if(sh){ spotLeader(K.pre.spot); }
    else if(ri===0&&!one){ roundOne(); spotRival(K.pre.gameSpot+500); spotYou(K.pre.gameSpot); spotPicks(K.pre.gameSpot-1500); }   /* (round one of a season: like on TV: the place, last year's champion, the favourites) */
    else { spotLeader(K.pre.gameSpot); spotQual(K.pre.gameSpot); spotRival(K.pre.gameSpot+500); spotYou(K.pre.gameSpot); spotPicks(K.pre.gameSpot-1500); }
    segs[segs.length-1].endGame=true;
    /* one programme (number 14): the pre-game is at most about 30 s; the gate's own opening and introductions follow it */
  }
  /* 2. THE PRE-RACE SHOW: before every race but the first two heats of a season: the look back at the last race, then what is coming */
  var DK=o.mv&&!sh&&!startOfDay&&!firstOfRound?day(G).filter(function(Kp){ return Kp.ready&&Kp.R&&Kp.moments&&Kp.moments.length&&Kp.rows&&Kp.rows.length; }):[];
  if(DK.length){   /* THE LOOK BACK MOVES: where we are (short), every race of today in its biggest plays, the men to watch in their best play of today, the gate */
    var done0={}; segs.push({ k:"title", ph:"race", ms:3800, tag:"COMING UP", big:label||"Next race", small:where, eyebrow:eyebrow, venue:true, ids:[], scene:pickOf(["air","high","lap","crowd"],G.year+"|"+ri+"|"+cur+"|w","pre:") });
    var E0=EARLY.K; if(E0&&!EARLY.done&&!isSmall(G)&&otherCls(E0,G)){ EARLY.done=true; earlyBack(G,E0).forEach(function(x){ segs.push(x); }); }   /* (the big class's first show after a race decided at once: the small class's race first, once) */
    var bk=backToday(G,DK,long); if(bk[0]) bk[0].first=1; bk.forEach(function(x){ done0[reelKey(x.K,x.m)]=1; segs.push(x); });
    if(kind!=="heat") watchToday(G,DK,ids,long?3:2,done0).forEach(function(x){ segs.push(x); });
    segs.push({ k:"spot", ms:3400, tag:"AT THE GATE", big:(race&&race.n?race.n:ids.length)+" riders", small:label+" \u00b7 "+(c.city||c.venue||""), ids:[], cam:"gate", cv:+pickOf(["0","1","2"],G.year+"|"+ri+"|"+cur+"|g","pre:gate") });
  } else if(!startOfDay){
    /* E2: FOUR PARTS in an order the story and the memory choose: WHERE we are (the place from the air, the high ground, a lap over the track, the crowd, the crews, the line), BACK (the last race), WATCH (who to watch: the rivals, the person at home),
       the GATE. The pictures of a part are never the ones of the last shows (pickOf: the scene is the one the memory has used least) and the parts do not come in the same order two shows running. */
    var seed=G.year+"|"+ri+"|"+cur+"|"+label+"|"+(race&&race.n||0), lb=sh?null:lookBack(G,ri,long,fast), keep0=segs, backS=lb||[], watchS, whereS, gateS;
    segs=[]; if(!sh&&!firstOfRound&&long){ spotRival(K.pre.spot+500); spotYou(K.pre.spot); } else if(!sh&&!firstOfRound&&kind!=="heat"){ spotYou(K.pre.spot); } else if(!sh&&!firstOfRound&&(ri>0||one)){ spotRival(K.pre.spot); } if(!sh&&long&&!one){ var w0=segs.length; spotLeader(K.pre.spot); spotQual(K.pre.spot); var added=segs.splice(w0), take=null; added.forEach(function(x){ if(!take&&x.ids&&x.ids.length&&ids.indexOf(x.ids[0])>=0&&!segs.some(function(y){ return y.ids&&y.ids[0]===x.ids[0]; })){ take=x; } }); if(take){ take.ph=undefined; segs.push(take); } }   /* (E2: two riders to watch, each his own clip: the person at home or the rivals, and the leader or the fastest in qualifying) */
    watchS=segs; segs=keep0;
    whereS=[{ k:"title", ph:"race", ms:K.pre.title+600, tag:"COMING UP", big:label||"Next race", small:where, eyebrow:eyebrow, venue:true, ids:[], scene:pickOf(["air","high","lap","crowd","crew","line"],seed+"|w","pre:") }];
    var sc1=whereS[0].scene; whereS.push({ k:"spot", ms:K.pre.spot, tag:"THE TRACK", big:(c.venue||c.city||"The track"), small:"Round "+(ri+1)+" \u00b7 "+where, ids:[], cam:"venue", scene:pickOf(["air","high","lap","crowd","crew","line"].filter(function(s){ return s!==sc1; }),seed+"|w2","pre:") });
    gateS=[{ k:"spot", ms:K.pre.gate, tag:"AT THE GATE", big:(race&&race.n?race.n:ids.length)+" riders", small:label+" \u00b7 "+(c.city||c.venue||""), ids:[], cam:"gate", cv:+pickOf(["0","1","2"],seed+"|g","pre:gate") }];
    watchS.forEach(function(x){ if(x.cam==="rider"||x.cam==="pair") x.cv=+pickOf(["0","1","2"],seed+"|"+(x.ids&&x.ids[0]),"pre:rider"); });
    var PATS=[["W","B","V","G"],["B","W","V","G"],["W","V","B","G"],["V","W","B","G"]], hv=0, q; for(q=0;q<seed.length;q++) hv=(hv*31+seed.charCodeAt(q))>>>0;
    var pat=PATS[hv%4]; if(backS.length&&lastBackBig(backS)&&MX.Show.prevClose&&MX.Show.prevClose()) pat=PATS[1];   /* (the last race ended on a close one: it opens the show) */
    var byL={ W:whereS, B:backS, V:watchS, G:gateS }, prevL="";
    pat.forEach(function(L){ var part=byL[L]; if(!part||!part.length) return; if(L==="W"&&prevL==="B") part[0].ph="fwd"; prevL=L; part.forEach(function(x){ segs.push(x); }); });
  }
  if(o.flown&&firstOfRound){ var kept=segs.filter(function(x){ return !(x.k==="title"&&x.ph!=="back"||x.tag==="THE PLACE"||x.tag==="THE CROWD"||x.tag==="AT THE GATE"); }); if(kept.length>=2){ segs=kept; segs.forEach(function(x){ x.endGame=false; }); segs[segs.length-1].endGame=true; } }   /* (the flight over the place came just before: the riders only, then the gate) */
  var longGame=firstOfRound&&MX.RaceShow&&!fast&&!sh&&!one;   /* (2026-12-28: the long pre-game, race-show.js, keeps every card of the day: the talk decides how long each one is) */
  if(firstOfRound&&!longGame) fit(segs,o.flown?38000:46000); else if(firstOfRound) fit(segs,300000); else if(!startOfDay&&!DK.length) fit(segs,long?44000:34000); else if(DK.length&&MX.ShowFormats) fit(segs,100000);   /* (the look back of the day: two minutes at most on the screen, show-formats.js short) */
  try{ if(MX.Show){ MX.Show.progFirst=!!firstOfRound; MX.Show.skipGate=false; } }catch(e){}
  segs.raceLabel=label;
  /* N5: the conversation over the pictures (show-talk.js): the pre-game of a round is about five minutes of the place, the season, the qualifying, the picks and the rivals; a pre-race show gets its field */
  if(MX.ShowTalk&&MX.ShowTalk.plan&&!fast&&!sh&&!one&&(firstOfRound||!startOfDay)){ try{ MX.ShowTalk.plan("pre",G,segs,{ first:firstOfRound, kind:kind, ri:ri, label:label, where:c.city||c.venue||"", venue:c.venue||c.city||"", race:race, flown:!!o.flown }); }catch(e){} }
  if(!segs.len&&!firstOfRound&&!startOfDay&&MX.ShowFormats&&MX.ShowFormats.short&&!fast&&!sh&&!one) try{ MX.ShowFormats.short(G,segs,"pre",{ label:label }); }catch(e){}   /* (2026-12-28: a show between two races: 60 to 120 s) */
  /* (the owner: the welcome to the round only before the first race of the day: the title card of a later show says the race that is next; after the pre-game's own welcome it is a quiet title, the gate's card says the race, show-talk.js) */
  var opened=false; segs.forEach(function(x){ if(!x||x.k!=="title") return; if(x.ph==="game") opened=true; else if(x.ph!=="back"&&x.ph!=="fwd"&&(!firstOfRound||opened)) x.later=opened?2:1; });
  return segs;
}

/* the longest a show may be (the CEO's wish for a TV evening): a heat's pre-race show 25 s, after a heat 35 s, after the Main 100 s. Over it, the least valuable middle segment goes (clips by their score, then cards), the rest keeps its order. */
function fit(segs,maxMs){
  var guard=0;
  while(total(segs)>maxMs&&guard++<30){
    var best=-1, bs=1e9, i, sg, sc;
    for(i=1;i<segs.length-1;i++){ sg=segs[i]; if(sg.title||sg.k==="title"||sg.k==="next"||sg.ph==="gate"||sg.tag==="AT THE GATE"||(sg.m&&(sg.m.first||sg.m.k==="finish"))) continue;
      sc=sg.k==="clip"?(sg.m&&sg.m.score!=null?sg.m.score:50):(sg.k==="photo"?30:sg.k==="spot"?20:10);
      if(sc<bs){ bs=sc; best=i; } }
    if(best<0) break; segs.splice(best,1); }
  return segs; }
function total(segs){ var s=0; (segs||[]).forEach(function(x){ s+=x.ms||0; }); return s; }

MX.Show={ firstOfDay:firstOfDay, day:day, prepDay:prepDay, cast:cast, ride:ride, plays:plays, reel:reel, reelKey:reelKey, reelTake:reelTake, K:K, prevClose:prevClose, memUse:memUse, memEnd:memEnd, memPen:memPen, memSet:memSet, memDump:memDump, pickOf:pickOf, story:story, head:head, noteShown:noteShown, wasShown:wasShown, keep:keep, prev:prev, noteEnd:noteEnd, dayShort:dayShort, prepare:prepare, last:last, forget:forget, ready:ready, moments:moments, markSeen:markSeen, pick:pick, pre:pre, post:post, total:total, lower:lower, ord:ord, fmtGap:fmtGap };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Show;
})(typeof window!=="undefined"?window:typeof globalThis!=="undefined"?globalThis:this);
