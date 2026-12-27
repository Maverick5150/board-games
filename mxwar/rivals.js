/* MOTOCROSS WAR — RIVALRIES THAT LAST FOR YEARS (brief 95 part B; the CEO, 2026-12-23: "real competition between any 2 riders ... bad blood could exist between them for years. But all depends on
   what happens in a race"). Pure, no DOM, ES5, no random number. Node: module.exports = MXWar.Rivals; browser: window.MXWar.Rivals (load after season.js; season.js finds it lazily either way).
   ON for a season whose options say so (G.o.rivals "on", the default of a NEW season, season.js normalize). A season saved before has no key = off = everything exactly as it was.
   MADE UP BY THE GAME: every word in the book comes from what happened in the game's own races. Nothing in it is about the real riders whose names the game uses (the Menu's help line says so).

   THE BOOK. G.rv = { v:1, p:[P ...], z:[[key, key, P] ...] (pairs of whom one does not ride this season: kept by name for the year he is back), d:{ ri, key, l:[[a, b, new heat, event | null] ...] } (what the last race changed) }
     P = { a, b (rider ids), c (the clean part of the heat, 0..CMAX: respect, many good fights), m (the bad blood, 0..1: contact, going down in a fight), n (fights), w:[a won, b won] (who finished ahead after a
           fight), s:[passes a on b, b on a], f:[a went down in a fight with b, b with a], y:[year, round, city] (where it began), l:[year, round, city] (the last time), e:[E ...] (the best EVMAX reasons) }
     E = [ kind, who (0 = a, 1 = b, -1 = both), year, round, city, number ]     kinds:
         "dn" who went down fighting the other (number 1: and was out of the race) · "t1" both down in the first turn's bunch · "ti" who won the title from the other (number: points) ·
         "ll" who got by on the last lap · "tr" who took the last place through a qualifier · "sw" they traded places (number: times) · "du" who came out of a long fight ahead (number: his place; below 0 = in a qualifier)
   HEAT = c + m, 0..1. It rises with what happens and cools a little every round, about half every year (season.js nextSeason -> carry): real bad blood lasts for years, a small thing is forgotten.
   WHERE IT COMES FROM: read(R) goes over the finished race in the time model (the bikes' own positions, every 2.5 s): how long two riders ran within NEAR s of each other, how often they swapped, who was ahead
     at the last lap's line and at the flag; the falls in a fight and the man fought come from the race's own record (tm.rf, race.js fallNow). A race skipped or simmed is read the same way.
   WHAT IT DOES: seats(G, ent) hands the pairs on the gate to the race (tm.rv, beat.js fewRide): rivals go for it sooner, follow closer, give way later, and lose a little time to it. Never a card, never a fall.
   API: on read race round season carry seats top of pair heat view line note list nameOf K */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Rivals) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function BT(){ return MX.Beat||req("./beat.js"); }
function SN(){ return MX.Season||req("./season.js"); }

var K={
  dt:2500, near:1000,              /* the race is looked at every dt ms; two riders within near ms of each other, one right behind the other, are fighting */
  d1:75, s1:2, d2:160, dsw:5,      /* a FIGHT that counts: d1 s together and s1 swaps, or d2 s together, or dsw swaps */
  gain:0.17, full:300, sw:0.08,    /* what a fight adds to the clean part: gain x (seconds / full + swaps x sw, 1 at most) */
  qual:0.55, me:1.25,              /* a qualifier counts less; a fight with a person in it a little more */
  pos:[1.35,1,0.45],               /* for the podium / the top ten / further back */
  ll:0.07, tr:0.07, ti:0.30, tiR:0.035,   /* a last-lap pass, the last place through, a title decided between the two, every round the title is between them */
  dn:0.30, out:0.42, t1:0.09,      /* bad blood: went down in a fight with him, the same and out of the race, both down in the first turn */
  CMAX:0.75, cc:0.93, cm:0.97,    /* the clean part stops at CMAX; every round it cools to cc, the bad blood to cm of what it was */
  year:0.5, same:0.85,             /* a year later the heat is half; the same year's other series: a little less */
  drop:0.035, show:0.16, tell:0.24, big:0.5, bad:0.2,   /* forgotten under drop; a rivalry to speak of from show; the announcers bring it up from tell; a big one from big; bad blood is named from bad */
  max:40, away:24, evmax:4,
  open:30000                       /* the first half minute of a race everybody is bunched up: nobody is "together with his rival" yet (the chip, the announcers, the camera) */
};
var EW={dn:8,t1:4.5,ti:9,ll:6,tr:5,sw:3,du:1.5,fi:10};

function on(G){ return !!(G&&G.o&&G.o.rivals==="on"); }
function r3(x){ return Math.round(x*1000)/1000; }
function book(G){ if(!G.rv||G.rv.v!==1||!G.rv.p) G.rv={v:1,p:[],z:[]}; return G.rv; }
function heat(P){ var h=P?P.c+P.m:0; return h>1?1:h; }
function ix(id){ var c=String(id).charAt(0); return (c==="h"?0:c==="r"?1000:3000)+(+String(id).slice(1)||0); }
function find(bk,a,b){ if(ix(a)>ix(b)){ var t=a; a=b; b=t; } for(var i=0;i<bk.p.length;i++) if(bk.p[i].a===a&&bk.p[i].b===b) return bk.p[i]; return null; }
function pair(G,a,b){ return G&&G.rv&&G.rv.p?find(G.rv,a,b):null; }
function human(G,id){ var R=G.riders[id]; return !!(R&&R.kind==="human"); }
/* a made-up privateer has a rival only in a person (the same names come back only by chance) */
function fit(G,a,b){ var A=G.riders[a], B=G.riders[b]; if(!A||!B) return false; return (A.kind!=="privateer"&&B.kind!=="privateer")||A.kind==="human"||B.kind==="human"; }

/* ---------------- a finished race, read from its own record ---------------- */
/* { key: { a, b (seats, a < b), near (s together), sw:[a by b, b by a], pl (the best place they fought for) } } */
function read(R){
  var B=BT(), tm=R&&R.tm, out={}; if(!tm||tm.v!==4||!B) return out;
  var n=R.n, end=tm.flag!=null?tm.flag:B.winAt(tm,tm.k+1), lapMs=tm.p*1000, pr=[], ord=[], t, i, j, s;
  for(s=0;s<n;s++) ord.push(s);
  for(t=(tm.w1||10000);t<end;t+=K.dt){
    for(s=0;s<n;s++) pr[s]=B.stateAt(R,s,t)==="run"?B.progressAt(R,s,t):-1;
    for(i=1;i<n;i++){ var x=ord[i], px=pr[x]; j=i-1; while(j>=0&&pr[ord[j]]<px){ ord[j+1]=ord[j]; j--; } ord[j+1]=x; }   /* (nearly sorted already) */
    for(i=1;i<n;i++){ var f=ord[i], a=ord[i-1], d=pr[a]-pr[f]; if(pr[f]<=0) break; if(d*lapMs>K.near*2.2) continue;
      var ta=B.timeAt(R,a,pr[f]); if(ta==null||t-ta>K.near) continue;
      var lo=a<f?a:f, hi=a<f?f:a, k=lo*64+hi, e=out[k]||(out[k]={a:lo,b:hi,near:0,sw:[0,0],up:-1,tl:0,pl:i});
      e.near+=K.dt/1000; if(i<e.pl) e.pl=i;
      if(e.up>=0&&e.up!==a&&!fellIn(tm.r[f],e.tl,t)) e.sw[a===lo?0:1]++;
      e.up=a; e.tl=t; } }
  return out;
}
function fellIn(Rm,t0,t1){ for(var i=0;i<Rm.hold.length;i++) if(Rm.hold[i][1]>t0&&Rm.hold[i][0]<t1) return true; return false; }
/* the falls in a fight that really happened: [{ s, by, out, t }] (race.js writes who fought whom; a fall voided by the flag is gone from the model; the other man must have been right there) */
function falls(R){
  var B=BT(), tm=R.tm, out=[];
  (tm.rf||[]).forEach(function(q){
    var b=q[0], s=q[1], by=q[2], Rm=tm.r[s], S=B.winAt(tm,b), E=S+B.winLen(tm,b), t=null; if(by==null||by<0||!Rm) return;
    Rm.hold.forEach(function(h){ if(h[0]>=S&&h[0]<E) t=h[0]; });
    if(t==null&&Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.t>=S&&Rm.dnf.t<E) t=Rm.dnf.t;
    if(t==null) return;
    var t0=Math.max(0,t-60), iv=Math.min(B.intervalAt(R,by,s,t0),B.intervalAt(R,s,by,t0)); if(!(iv<=K.near*1.3)) return;
    out.push({s:s,by:by,out:q[3]?1:0,t:t}); });
  return out;
}

/* ---------------- the book: what a race did ---------------- */
function where(G){ var c=G.cal[Math.min(G.ri,G.cal.length-1)]||{}; return [G.year,G.ri+1,c.city||c.venue||""]; }
function meet(G,bk,a,b){
  var P=find(bk,a,b); if(P) return P; if(ix(a)>ix(b)){ var t=a; a=b; b=t; }
  P={a:a,b:b,c:0,m:0,n:0,w:[0,0],s:[0,0],f:[0,0],y:where(G),l:null,e:[]}; bk.p.push(P); return P;
}
function age(G,e){ return Math.pow(0.62,Math.max(0,G.year-e[2]))*Math.pow(0.97,Math.max(0,(G.year===e[2]?G.ri+1-e[3]:G.ri))); }
/* what a fight was for: the podium says more than 14th, a final more than a qualifier (the reasons kept and shown; never the heat) */
function worth(p){ var n=Math.abs(p)||20; return (n<=3?1.5:n<=10?1.15:0.8)*(p<0?0.75:1); }
function weigh(G,e){ return (EW[e[0]]||1)*(e[0]==="dn"&&e[5]?1.25:1)*(e[0]==="sw"?1+Math.min(1,(e[5]||0)*0.12):1)*(e[0]==="du"||e[0]==="ll"?worth(e[5]):1)*age(G,e); }
function note(G,P,kind,who,num){ var w=where(G), e=[kind,who,w[0],w[1],w[2],num||0]; P.e.push(e); P.e.sort(function(x,y){ return weigh(G,y)-weigh(G,x)||(y[2]-x[2])||(y[3]-x[3]); }); if(P.e.length>K.evmax) P.e.length=K.evmax; return e; }
function addC(P,x){ P.c=r3(Math.min(K.CMAX,P.c+x*(1-0.6*P.c/K.CMAX))); }
function addM(P,x){ P.m=r3(Math.min(1,P.m+x*(1-0.5*P.m))); }
/* season.js endRace, before the race is put away: rd = its round.js entry */
function race(G,R,rd){
  if(!on(G)||!R||!R.tm||!R.res) return null;
  var bk=book(G), X=read(R), F=falls(R), fin=rd.st<0, kw=fin?1:K.qual, pl={}, w=where(G), ch={}, k; R.res.forEach(function(id,i){ pl[id]=i+1; });
  var secs=(R.tm.flag!=null?R.tm.flag:0)/1000, lf=Math.max(0.5,Math.min(1,secs/(fin?1000:360)));   /* (half-length races: a fight is shorter too) */
  function id(s){ return R.r[s].id; }
  function mark(P,e){ var q=P.a+"|"+P.b; if(!ch[q]) ch[q]=[P,e]; else if(e&&(!ch[q][1]||weigh(G,e)>weigh(G,ch[q][1]))) ch[q][1]=e; P.l=w.slice(); }
  for(k in X){ var x=X[k], A=id(x.a), B=id(x.b), sw=x.sw[0]+x.sw[1]; if(!fit(G,A,B)) continue;
    if(!((x.near>=K.d1*lf&&sw>=K.s1)||x.near>=K.d2*lf||sw>=Math.ceil(K.dsw*lf))) continue;
    var P=meet(G,bk,A,B), i0=P.a===A?0:1, best=Math.min(pl[A],pl[B]), who=(pl[P.a]<pl[P.b])?0:1, hum=human(G,A)||human(G,B);
    var q=Math.min(1,x.near/(K.full*lf)+sw*K.sw/lf)*kw*(best<=3?K.pos[0]:best<=10?K.pos[1]:K.pos[2])*(hum?K.me:1);
    addC(P,K.gain*q); P.n++; P.w[who]++; P.s[i0]+=x.sw[0]; P.s[1-i0]+=x.sw[1];
    /* the last lap: the one who was behind at its line came home in front (and the other did not fall) */
    var ra=R.tm.r[x.a], rb=R.tm.r[x.b], ev=null, L=ra.fin&&rb.fin&&ra.fin.laps===rb.fin.laps?ra.fin.laps:0, near=L>1&&Math.abs(ra.fin.t-rb.fin.t)<3000;
    if(near){ var ta=ra.T[L-2], tb=rb.T[L-2], up=ra.fin.t<rb.fin.t?x.a:x.b, lose=up===x.a?rb:ra; if((ta<tb)!==(ra.fin.t<rb.fin.t)&&!fellIn(lose,Math.min(ta,tb),lose.fin.t)){ addC(P,K.ll*kw); ev=note(G,P,"ll",id(up)===P.a?0:1,Math.min(pl[A],pl[B])); } }
    if(!ev&&!fin){ var c=cutAt(G,rd); if(c>0&&near&&Math.max(pl[A],pl[B])===c+1&&best===c){ addC(P,K.tr); ev=note(G,P,"tr",who,c); } }
    if(!ev) ev=sw>=3?note(G,P,"sw",-1,sw):note(G,P,"du",who,fin?best:-best);
    mark(P,ev); }
  F.forEach(function(f){ var a=id(f.s), b=id(f.by); if(!fit(G,a,b)) return; var P=meet(G,bk,a,b), i=P.a===a?0:1; P.f[i]++; addM(P,f.out?K.out:K.dn); mark(P,note(G,P,"dn",i,f.out)); });
  var pu=(R.pile||[]).filter(function(s){ return R.tm.r[s].hold.length&&R.tm.r[s].hold[0][0]<(R.tm.w1||10000); });
  for(var i=0;i<pu.length;i++) for(var j=i+1;j<pu.length;j++){ var a1=id(pu[i]), b1=id(pu[j]); if(!fit(G,a1,b1)) continue; var P1=meet(G,bk,a1,b1); addM(P1,K.t1); mark(P1,note(G,P1,"t1",-1,0)); }
  bk.d={ri:G.ri,key:rd.key,l:Object.keys(ch).map(function(q){ var c=ch[q]; return [c[0].a,c[0].b,r3(heat(c[0])),c[1]?c[1].slice():null]; }).sort(function(p,q){ return q[2]-p[2]; }).slice(0,8)};
  trim(G,bk); return bk.d;
}
/* number 11 (fights.js): two riders were pulled apart by security after the race: more bad blood, a reason the book keeps for years, and it is what the race changed between them (the results' sentence) */
function fight(G,a,b,who){
  if(!on(G)) return null; var bk=book(G), P=meet(G,bk,a,b), e; addM(P,0.14); P.n=P.n||0; P.l=where(G); e=note(G,P,"fi",P.a===who?0:1,0);
  if(bk.d&&bk.d.l){ var q=bk.d.l.filter(function(x){ return x[0]===P.a&&x[1]===P.b; })[0]; if(q){ q[2]=r3(heat(P)); q[3]=e.slice(); } else bk.d.l.unshift([P.a,P.b,r3(heat(P)),e.slice()]); } trim(G,bk); return e;
}
/* how many go through from this qualifier (the last place that does): straight to the final, or on to the next race */
function cutAt(G,rd){ var RG=G.round, st=RG&&RG.st&&RG.st[rd.st]; if(!st) return 0; return (st.toMain|0)||(+st.toNext|0)||0; }
/* only the hottest pairs are kept; a pair with a person in it stays longer */
function trim(G,bk){
  bk.p=bk.p.filter(function(P){ return heat(P)>=K.drop; });
  function v(P){ return heat(P)+(human(G,P.a)||human(G,P.b)?0.25:0); }
  if(bk.p.length>K.max){ bk.p.sort(function(p,q){ return v(q)-v(p)||ix(p.a)-ix(q.a)||ix(p.b)-ix(q.b); }); bk.p.length=K.max; }
}
/* the most points one round pays (a title race "hangs on it" within that) */
function maxRound(G,cal){ var F=null; try{ F=SN().calFormat(G,cal); }catch(e){} F=F||G.formats[G.fmt]||{}; var T=F.table&&F.table.length?F.table:[25]; return (T[0]||25)*(F.pointsOn==="race"&&F.finals?F.finals.races:1)*(cal&&cal.mult||1); }
/* season.js endRound (the round's result is written, G.ri still on it): everything cools a little; the title between two men keeps them warm */
function round(G){
  if(!on(G)) return; var bk=book(G);
  bk.p.forEach(function(P){ P.c=r3(P.c*K.cc); P.m=r3(P.m*K.cm); });
  var L=SN().standings(G), nx=G.cal[G.ri+1];
  if(nx&&G.ri>=2&&L.length>1&&L[1].pts>0&&L[1].gap<=maxRound(G,nx)&&fit(G,L[0].id,L[1].id)) addC(meet(G,bk,L[0].id,L[1].id),K.tiR);
  trim(G,bk);
}
/* season.js endRound, the season over: a title that was decided between two men (the gap no bigger than one round's points) */
function season(G,L){
  if(!on(G)||!L||L.length<2||!(L[1].pts>0)) return; var gap=L[0].pts-L[1].pts, mr=maxRound(G,G.cal[G.cal.length-1]); if(gap>mr*1.2||!fit(G,L[0].id,L[1].id)) return;
  var bk=book(G), ri=G.ri; G.ri=G.cal.length-1; var P=meet(G,bk,L[0].id,L[1].id); addC(P,K.ti); if(!P.l) P.l=where(G); note(G,P,"ti",P.a===L[0].id?0:1,gap); G.ri=ri;
}

/* ---------------- to the next season (season.js nextSeason) ---------------- */
function keyOf(G,id){ var R=G.riders[id]; return R.kind==="human"?"h:"+id:R.kind==="pro"?"n:"+String(R.name).toLowerCase():null; }
function cool(P,f){ var Q=JSON.parse(JSON.stringify(P)); Q.c=r3(P.c*f); Q.m=r3(P.m*f); return Q; }
function flip(P){ var Q=P, t=Q.a; Q.a=Q.b; Q.b=t; ["w","s","f"].forEach(function(k){ Q[k].reverse(); }); Q.e.forEach(function(e){ if(e[1]>=0) e[1]=1-e[1]; }); return Q; }
/* the book goes along: half the heat a year; the riders are found by name (a person by his seat); a pair of whom one stays at home waits in z. Returns { n, away } or null */
function carry(G,G2){
  if(!G||!G2||!G.rv||!G.rv.p) return null;
  var yrs=Math.abs(G2.year-G.year), f=yrs<1?K.same:Math.pow(K.year,Math.min(4,yrs)), by={}, id, all=[], bk={v:1,p:[],z:[]};
  for(id in G2.riders){ var k=keyOf(G2,id); if(k&&by[k]==null) by[k]=id; }
  G.rv.p.forEach(function(P){ var a=keyOf(G,P.a), b=keyOf(G,P.b); if(a&&b) all.push([a,b,P]); });
  (G.rv.z||[]).forEach(function(z){ all.push(z); });
  all.forEach(function(z){ var P=cool(z[2],f); if(heat(P)<K.drop) return; var a=by[z[0]], b=by[z[1]];
    if(a==null||b==null){ bk.z.push([z[0],z[1],P]); return; }
    P.a=a; P.b=b; if(ix(a)>ix(b)) flip(P); bk.p.push(P); });
  bk.z.sort(function(p,q){ return heat(q[2])-heat(p[2]); }); bk.z=bk.z.slice(0,K.away);
  bk.p.sort(function(p,q){ return heat(q)-heat(p)||ix(p.a)-ix(q.a)||ix(p.b)-ix(q.b); }); bk.p=bk.p.slice(0,K.max);
  G2.rv=bk; return {n:bk.p.length,away:bk.z.length};
}

/* ---------------- who is a rival of whom ---------------- */
/* the pairs worth speaking of, the hottest first (o.ids: both of these riders; o.id: with this rider; o.min) */
function top(G,n,o){
  if(!on(G)||!G.rv||!G.rv.p) return []; o=o||{}; var min=o.min!=null?o.min:K.show, has=null; if(o.ids){ has={}; o.ids.forEach(function(x){ has[x]=1; }); }
  var L=G.rv.p.filter(function(P){ return heat(P)>=min&&G.riders[P.a]&&G.riders[P.b]&&(!has||(has[P.a]&&has[P.b]))&&(o.id==null||P.a===o.id||P.b===o.id); });
  L.sort(function(p,q){ return heat(q)-heat(p)||ix(p.a)-ix(q.a)||ix(p.b)-ix(q.b); }); return n?L.slice(0,n):L;
}
/* a rider's rivals, the biggest first */
function of(G,id,n){ return top(G,n,{id:id}); }
/* the pairs on this gate as the race takes them: [[seat, seat, heat] ...] */
function seats(G,ent){
  if(!on(G)) return null; var at={}; ent.forEach(function(id,s){ at[id]=s; });
  return top(G,24,{ids:ent}).map(function(P){ var a=at[P.a], b=at[P.b]; return [Math.min(a,b),Math.max(a,b),Math.round(heat(P)*100)/100]; });
}

/* ---------------- the words (the solo page, the Party TV and the phones say the same) ---------------- */
var PART=/^(van|von|de|del|der|den|di|du|la|le|st\.?|mc|mac|o)$/i, SUF=/^(jr\.?|sr\.?|ii|iii|iv)$/i;
function lastOf(name){ var w=String(name||"").replace(/\s*\([^)]*\)/g,"").trim().split(/\s+/), s=""; if(w.length<2) return w[0]||""; if(SUF.test(w[w.length-1])) s=" "+w.pop(); var i=w.length-1; while(i>1&&PART.test(w[i-1])) i--; return w.slice(i).join(" ")+s; }
var NC={k:null,m:null};
/* a rider's name as the lines say it: a person as he typed it; a rider by his last name, or the whole name when two of them share it */
function nameOf(G,id){
  var R=G.riders[id]; if(!R) return ""; if(R.kind==="human") return R.name;
  if(NC.k!==G.riders){ var c={}; for(var x in G.riders){ var l=lastOf(G.riders[x].name).toLowerCase(); c[l]=(c[l]|0)+1; } NC={k:G.riders,m:c}; }
  var n=lastOf(R.name); return NC.m[n.toLowerCase()]>1?R.name:n;
}
var YOU=null;   /* (a phone speaks to its own rider: view(G, P, me, true) says "You" for him) */
function you(G,id){ var R=G.riders[id]; return YOU!=null?id===YOU:!!(R&&R.kind==="human"&&/^you$/i.test(R.name)); }
function sub(G,id,mid){ return you(G,id)?(mid?"you":"You"):nameOf(G,id); }
function ord(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
/* one reason as a sentence without its full stop; G.year: this year's reasons need no year. (On the screens it is a "battle", never a "fight": the names are real men's, and nobody may read a brawl into it)
   named: the sentence stands alone (after(): the results, the phone): both riders by name, "Croft and Tripes" / "You and Webb"; on a card the names stand above it: "They" / "You" */
function line(G,P,e,named){
  if(!e) return ""; var a=e[1]===1?P.b:P.a, b=e[1]===1?P.a:P.b, A=sub(G,a), B=sub(G,b,true), yr=e[2]!==G.year?" in "+e[2]:"", at=" in "+e[4]+yr, yb=you(G,P.b), both=named?sub(G,yb?P.b:P.a)+" and "+sub(G,yb?P.a:P.b,true):yb||you(G,P.a)?"You":"They";
  switch(e[0]){
    case "dn": return A+" went down in a battle with "+B+at+(e[5]?" and "+(you(G,a)?"were":"was")+" out of the race":"");
    case "t1": return both+" went down together in the first turn"+at;
    case "ti": return A+" beat "+B+" to the "+e[2]+" title by "+plural(e[5],"point");
    case "ll": return A+" got by "+B+" on the last lap"+at;
    case "tr": return A+" took the last place through from "+B+at;
    case "fi": return A+" and "+B+" had to be pulled apart after the race"+at;
    case "sw": return both+" traded places "+e[5]+" times"+at;
    default: return A+" beat "+B+" to "+(e[5]===1?"the win":Math.abs(e[5])===1?"a heat win":ord(Math.abs(e[5]))+(e[5]<0?" in a qualifier":""))+at+" after a long battle";
  }
}
/* what stands out most between them now: the reasons, the best one first */
function reasons(G,P){ return P.e.slice().sort(function(x,y){ return weigh(G,y)-weigh(G,x); }); }
function why(G,P){ return reasons(G,P)[0]||null; }
function kindOf(P){ return P.m>=K.bad&&P.m>=P.c*0.5?"blood":"clean"; }
function word(P,G){ var h=heat(P); return kindOf(P)==="blood"?"Bad blood":h>=K.big?"Big rivals":G&&P.y[0]<G.year?"Old rivals":h>=0.28?"Rivals":"New rivals"; }   /* (old: it came along from an earlier season) */
function score(G,P){
  if(!P.n) return ""; var a=P.w[0], b=P.w[1]; if(P.n===1) return sub(G,a?P.a:P.b)+" won the only battle so far"; if(a===b) return "Level at "+a+"-"+b+" in "+plural(P.n,"battle");
  var w=a>b?P.a:P.b; return sub(G,w)+(you(G,w)?" lead ":" leads ")+Math.max(a,b)+"-"+Math.min(a,b)+" in "+plural(P.n,"battle");
}
/* the same, short, for a narrow place: ["Ward leads 3-1", "since round 4"] */
function brief(G,P){
  var a=P.w[0], b=P.w[1], w=a>b?P.a:P.b; return [!P.n?"":a===b?"Level at "+a+"-"+b:sub(G,w)+(you(G,w)?" lead ":" leads ")+Math.max(a,b)+"-"+Math.min(a,b),P.y[0]===G.year?"since round "+P.y[1]:"since "+P.y[0]];
}
function cap(t){ return t.charAt(0).toUpperCase()+t.slice(1); }   /* (no score before it: the line begins with "Since") */
function since(G,P){ return P.y[0]===G.year?"since round "+P.y[1]+(P.y[2]?" ("+P.y[2]+")":""):"since "+P.y[0]+(P.y[2]?" ("+P.y[2]+")":""); }
/* everything a screen needs about one pair: { a, b, A, B, h (0..100), kind, word, why, since, score, brief [score, since] (short), all [every reason kept] }; me: his side first */
function view(G,P,me,asYou){ if(asYou){ YOU=me; try{ return view1(G,P,me); } finally { YOU=null; } } return view1(G,P,me); }
function view1(G,P,me){
  var a=P.a, b=P.b; if(me!=null&&b===me){ a=P.b; b=P.a; } var y=why(G,P);
  return {a:a,b:b,A:sub(G,a),B:sub(G,b),h:Math.round(heat(P)*100),kind:kindOf(P),word:word(P,G),why:y?line(G,P,y)+".":"",since:P.n?since(G,P):cap(since(G,P)),score:score(G,P),brief:P.n?brief(G,P):["",cap(brief(G,P)[1])],
    all:P.e.slice().sort(function(p,q){ return (q[2]-p[2])||(q[3]-p[3]); }).map(function(e){ return line(G,P,e)+"."; })};
}
/* what the race just run did between two riders: the biggest change, a person's first (the results' one line); "" = nothing to tell */
function after(G,ids,me){ if(me!=null){ YOU=me; try{ return after1(G,ids); } finally { YOU=null; } } return after1(G,ids); }
function after1(G,ids){
  var d=on(G)&&G.rv&&G.rv.p&&G.rv.d; if(!d||!d.l||!d.l.length) return ""; var L=d.l.filter(function(x){ return x[2]>=K.show&&x[3]&&x[3][0]!=="du"&&(!ids||ids.indexOf(x[0])>=0||ids.indexOf(x[1])>=0); });
  L.sort(function(p,q){ var hp=human(G,p[0])||human(G,p[1]), hq=human(G,q[0])||human(G,q[1]); return (hq-hp)||(EW[q[3][0]]*q[2]-EW[p[3][0]]*p[2]); });
  if(!L.length) return ""; var P=pair(G,L[0][0],L[0][1]); return P?line(G,P,L[0][3],true)+".":"";
}
var HELP="Two riders who keep battling each other on the track, or who go down in a battle, become rivals: they race each other harder, the announcers know it, and real bad blood lasts for years. The game makes it all up from what happens in its own races: it says nothing about the real riders.";

MX.Rivals={K:K,HELP:HELP,on:on,read:read,falls:falls,race:race,fight:fight,round:round,season:season,carry:carry,seats:seats,top:top,of:of,pair:pair,heat:heat,view:view,brief:brief,line:line,why:why,reasons:reasons,kindOf:kindOf,word:word,score:score,since:since,after:after,nameOf:nameOf,lastOf:lastOf,sub:sub,maxRound:maxRound};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Rivals;
})(typeof window!=="undefined"?window:globalThis);
