/* MOTOCROSS WAR — INJURIES (MXWar.Injury; number 9 of his list, brief 92 part C). Pure, no DOM, ES5, no Math.random. Node: module.exports = MXWar.Injury; browser: window.MXWar.Injury (before a season is made; season.js finds it lazily).
   The CEO, 2026-12-23: "Super rare occasions there could be a career ending injury or even death. Would have to be really bad." Everything here is MADE UP by the game out of the falls of its own races (beat.js: the hold and the
   crash-out of every fall, the reason it had). Nothing says that a real man was hurt: the words (words-9.js) are generic, short and level, and no detail of any fall is ever told.
   THE MARK: G.o.injuries === "on" (a NEW season; a season saved before has no key and rides exactly as it did) and not a single race (G.one). A race made without few falls (tm.P.few) has no hold to read and hurts nobody.
   WHAT HAPPENS (race(): after a race, from its record; never inside a race: the race itself, its lap times, places and saved records are not touched):
     a fall has a HARDNESS r 0..1: how long he was down against the model's own quick / normal / hard bands (tm.P.FH), a crash-out (he did not get back on), the reason (over-gassed, front dropped and crooked landings
     are harder than a rut or the whoops). A stable hash of the season's seed, the round, the race and the rider then says: nothing (0), shaken (1), hurt (2: a sore wrist, ankle ... he rides the next round a little slow),
     serious (3: out for a round or two) or long (4: out for two or three rounds). Falls per race and rounds missed are tuned (n9\sim9.js) so that most falls cost nothing and a rider misses a round now and then.
   WHAT IT COSTS: a rider who is out is not on the gate (season.js startRound: the next rider of the list takes the place, as for any rider the research does not list); the round he comes back he is RUSTY: a share of a lap
     slower for three rounds (1.1 %, 0.55 %, 0.25 %: tin.rc.day, the same machinery as the form of the day). A rider a PERSON plays never misses a round (nobody is made to sit out his own game): he rides on with the same dip.
   THE VERY WORST (G.o.worst === "on", default Off until the stopped-race picture exists): only from a crash-out with the hardest fall, never from a contact, never for a person's rider, never for a real name (the game makes
     only its made-up privateers retire or die: a real rider can be spared by name here later, SPARE; until the list exists no real name is ever retired), at most one in a season. Rates: tune and print with n9\sim9.js.
   All names the words use are the game's: a rider who retires is dropped from this season's gates and from the next season's (G.carry.inj), his points stay in the table. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Injury) return;
var K={
  /* the chance of each severity at hardness r: a + b * r^e (cumulative: hurt 2+, serious 3+, long 4) */
  p1:[0.40,0.30,1], p2:[0.12,0.35,1.4], p3:[0.06,0.30,1.8], p4:[0.018,0.10,2.2],
  why:{over:0.14,nose:0.11,crook:0.09,hot:0.08,short:0.05,swap:0.03,contact:0.04,whoops:0.0,rut:-0.03},
  rust:[1100,550,250], sore:[450],           /* the share of a lap (1/100000) he is slower: the rounds after he is back / the round after a sore one */
  miss:{c3:[1,1,2],c4:[2,3,3]},            /* rounds out, by class (picked by hash) */
  worstR:0.93, worstP:0.5, endShare:0.88,   /* a fall is a candidate from r; the share of the candidates that is the very worst; of those a career end (the rest: death) */
  spare:[]                                  /* real names (lower case) the very worst never touches: to be filled from public sources; in doubt: spare */
};
var CLS={
  1:["shaken up","bruised"],
  2:["a sore wrist","a sore ankle","a sore shoulder","a stinger","a sore knee"],
  3:["a broken collarbone","a broken wrist","a concussion","a dislocated shoulder","a broken hand"],
  4:["a broken leg","a broken ankle","a back injury","broken ribs"]
};
var C3MISS={"a concussion":1};
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function hs(s){ var h=0x811C9DC5, i; s=String(s); for(i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function hu(a,b,c,d){ var h=(0x9E3779B1^a)>>>0; h=Math.imul(h^(b|0),0x85EBCA6B); h^=h>>>13; h=Math.imul(h^(c|0),0xC2B2AE35); h^=h>>>16; h=Math.imul(h^(d|0),0x27D4EB2F); h^=h>>>15; h=Math.imul(h^(a|0),0x165667B1); h^=h>>>16; return (h>>>0)/4294967296; }
function on(G){ return !!(G&&G.o&&G.o.injuries==="on"&&!G.one); }
function worstOn(G){ return on(G)&&G.o.worst==="on"; }
function book(G){ var I=G.inj; if(!I){ I=G.inj={sd:(G.qs!=null?G.qs:G.rs)>>>0,h:{},ended:{},log:[],nr:null}; } return I; }
function isHuman(G,id){ return !!(G.riders[id]&&G.riders[id].kind==="human"); }
function first(a){ return a&&a.length?a[0]:null; }

/* ---------------- one fall: how hard, and what it did ---------------- */
function hardness(tm,hold,out,why,u){
  var FH=(tm.P&&tm.P.FH)||[7.5,10.5,17,27], b;
  if(out) b=0.75+0.25*u; else b=clamp((hold-FH[0])/Math.max(1,FH[3]-FH[0]),0,1);
  return clamp(0.8*b+0.2*u*(out?0:1)+(K.why[why]||0),0,1);
}
function curve(c,r){ return c[0]+c[1]*Math.pow(r,c[2]); }
/* the severity of a fall of hardness r, from a hash u in 0..1 (0 none 1 shaken 2 hurt 3 serious 4 long) */
function severity(r,u){ return u<curve(K.p4,r)?4:u<curve(K.p3,r)?3:u<curve(K.p2,r)?2:u<curve(K.p1,r)?1:0; }
function classOf(sev,seed,id,ri){ var L=CLS[sev]; return L?L[Math.floor(hu(seed,id,ri,41)*L.length)]:""; }
function missOf(sev,cls,u){ if(sev===3){ if(C3MISS[cls]) return 1; var a=K.miss.c3; return a[Math.floor(u*a.length)]; } if(sev===4){ var b=K.miss.c4; return b[Math.floor(u*b.length)]; } return 0; }
function dips(sev,miss,human){
  if(sev<2) return [];
  if(sev===2) return K.sore.slice();
  var d=K.rust.slice(); if(human||miss<1) return d.map(function(x){ return Math.round(x*(human?0.8:1)); });   /* (a person's rider rides on with the dip; the same dip, a little lighter) */
  return d;
}

/* the falls of a finished race, from the model's own record: [{s, id, out, hold (s), why, o}] */
function fallsOf(R){
  var tm=R&&R.tm, out=[]; if(!tm||!tm.r||!tm.P||!tm.P.few) return out;
  tm.r.forEach(function(Rm,s){
    (Rm.hold||[]).forEach(function(h,k){ out.push({s:s,id:R.r[s].id,out:false,hold:(h[1]-h[0])/1000,why:h[3]||"",o:h[5]!=null?h[5]:-1,k:k}); });
    if(Rm.dnf&&Rm.dnf.why==="crash"){ var z=Rm.dnf.cz||[]; out.push({s:s,id:R.r[s].id,out:true,hold:0,why:z[0]||"",o:z[2]!=null?z[2]:-1,k:9}); } });
  return out;
}

/* after a race (season.js endRace): who was hurt and how. Returns the list put on G.last.inj; the book is G.inj. */
/* every rider's worst fall of a race from the model's record, as best[id]={id,sev,r,out,why,o,u} (nothing is written: race() and peek() read the same draws) */
function worst(G,R,keyStr){
  var I=book(G), F=fallsOf(R), best={}, key=keyStr?hs(keyStr):0, ri=G.ri|0;
  F.forEach(function(f){
    var u=hu(I.sd,hs(f.id),ri*64+key%64,f.k+7), r0=hardness(R.tm,f.hold,f.out,f.why,hu(I.sd,hs(f.id),ri*64+key%64,f.k+3));
    var sev=severity(r0,u); if(sev<1) return;
    var b=best[f.id]; if(!b||sev>b.sev||(sev===b.sev&&r0>b.r)) best[f.id]={id:f.id,sev:sev,r:r0,out:f.out,why:f.why,o:f.o,u:u}; });
  return best;
}
/* what the booth may know while the race is on: the same draws as race() (the race is decided from its start), only for riders who fall out; null when the rule is off */
function peek(G,R,keyStr){ if(!on(G)||!R||!R.tm) return null; var b=worst(G,R,keyStr||G.rkey||""), o={}; Object.keys(b).forEach(function(id){ if(b[id].sev>=2) o[id]={sev:b[id].sev,out:!!b[id].out,why:b[id].why}; }); return o; }

/* the picture asks for one rider of the race on the track (seat s): {sev 2..4, out, why} when the model has him hurt in a fall of his own, else null (the view of a fall that ends his race; the same draws as race()) */
function seat(G,R,s){ if(!on(G)||!R||!R.tm||!R.r||!R.r[s]) return null; var pk=peek(G,R,G.rkey||""); return pk&&pk[R.r[s].id]||null; }

function race(G,R,r){
  if(!on(G)) return null;
  var I=book(G), best=worst(G,R,r&&r.key), ri=G.ri|0, ids=[];
  Object.keys(best).sort().forEach(function(id){ var b=best[id]; ids.push(id); });
  var list=[];
  ids.forEach(function(id){
    var b=best[id], human=isHuman(G,id), cls=classOf(b.sev,I.sd,hs(id),ri), miss=missOf(b.sev,cls,hu(I.sd,hs(id),ri,43)), e={id:id,sev:b.sev,cls:cls,miss:human?0:miss,r:Math.round(b.r*1000)/1000};
    if(b.sev<2){ list.push(e); return; }   /* (shaken: told, nothing follows) */
    var old=I.h[id]; if(old&&!old.end&&ri<=old.ri+old.miss&&old.miss>=e.miss) { e.kept=1; list.push(e); return; }   /* (already out for longer) */
    var h={ri:ri,sev:b.sev,cls:cls,miss:e.miss,d:dips(b.sev,e.miss,human),end:0};
    /* THE VERY WORST: only from a crash-out of the hardest kind, never from a contact (nothing that may be somebody's doing), never for a person, never for a real name */
    if(worstOn(G)&&b.out&&b.r>=K.worstR&&b.why!=="contact"&&!human&&G.riders[id]&&G.riders[id].kind==="privateer"&&K.spare.indexOf(String(G.riders[id].name).toLowerCase())<0&&!G.inj.worstDone){
      var w=hu(I.sd,hs(id),ri,47);
      if(w<K.worstP){ h.end=hu(I.sd,hs(id),ri,49)<K.endShare?1:2; h.miss=999; h.d=[]; h.cls=h.end===1?"he will not race again":"died"; e.end=h.end; e.cls=""; G.inj.worstDone=ri+1; } }
    I.h[id]=h; if(h.end&&!I.ended[G.riders[id].name]) I.ended[G.riders[id].name]={ri:ri,end:h.end,y:G.year};
    I.log.push([ri,id,h.sev,h.cls,h.miss,h.end]); if(I.log.length>60) I.log.shift();
    list.push(e); });
  return list;
}

/* is rider id missing the round ri? (a rider who will not race again is missing every round after his) */
function absent(G,id,ri){ var I=G.inj, h=I&&I.h[id]; if(!h||!on(G)||isHuman(G,id)) return false; if(ri==null) ri=G.ri; return ri>h.ri&&(h.end>0||ri<=h.ri+h.miss); }
function ended(G,id){ var I=G.inj, h=I&&I.h[id]; return !!(h&&h.end>0); }
/* a name that the last season's very worst took out of the game */
function goneByName(G,name){ var I=G.inj; return !!(I&&I.ended&&I.ended[name]); }
function gone(G,id){ var R=G.riders[id]; return !!(R&&on(G)&&(ended(G,id)||goneByName(G,R.name))); }
/* the list of riders a round's gate may take: the missing ones and those who will not race again are left out */
function keep(G,list){ if(!on(G)||!G.inj) return list; return list.filter(function(id){ return !absent(G,id,G.ri)&&!gone(G,id); }); }
/* the round the sheets are about: the one to be raced next (G.ri while it is not finished, the one after it once it is) */
function nextRi(G){ var ri=G.ri|0; return (G.results&&G.results.length>ri)?ri+1:ri; }
/* the riders who are out for the next round, for the season sheet and the gate list: [{id, back}] with back = the number (1 to N) of the round he is due back at, 0 = not this season. Never the ones who will not race again. */
function outList(G){ if(!on(G)||!G.inj) return []; var ri=nextRi(G), n=(G.cal&&G.cal.length)||0, out=[], id; for(id in G.inj.h){ var h=G.inj.h[id]; if(!h||h.end||!G.riders[id]||!absent(G,id,ri)) continue; var b=h.ri+h.miss+2; out.push({id:id,back:n&&b>n?0:b,sev:h.sev}); } out.sort(function(a,b){ return (b.sev-a.sev)||(a.id<b.id?-1:1); }); return out; }
function outOf(G,id){ var L=outList(G), i; for(i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; }
function outText(o){ return o?(o.back?"out, back at round "+o.back:"out for the season"):""; }
/* the dip of rider id in round ri (1/100000 of a lap, + = slower) */
function dip(G,id,ri){ var I=G.inj, h=I&&I.h[id]; if(!h||!on(G)||!h.d||!h.d.length||h.end) return 0; if(ri==null) ri=G.ri; var k=ri-(h.ri+(h.miss>0&&!isHuman(G,id)?h.miss:0)+1); return k>=0&&k<h.d.length?h.d[k]:0; }
/* season.js startRace: put the dips into the race's form of the day (tin.rc.day[i] = [share, state]) */
function rust(G,ids,rc){
  if(!on(G)||!G.inj||!rc||!rc.day||rc.day.length!==ids.length) return 0;
  var n=0; ids.forEach(function(id,i){ var d=dip(G,id,G.ri); if(d){ rc.day[i][0]=(rc.day[i][0]|0)+d; n++; } }); return n;
}
/* what the gate says at the start of a round: who is missing, who is back, who has retired (G.inj.nr; the announcers and the news read it) */
function round(G){
  if(!on(G)||!G.inj) return null; var I=G.inj, ri=G.ri|0, nr={ri:ri,miss:[],back:[],end:[],gone:[]}, id;
  for(id in I.h){ var h=I.h[id]; if(!h) continue;
    if(h.end&&ri===h.ri+1){ (h.end===2?nr.gone:nr.end).push(id); continue; }
    if(!h.end&&h.miss>0&&!isHuman(G,id)){ if(ri>h.ri&&ri<=h.ri+h.miss) nr.miss.push(id); else if(ri===h.ri+h.miss+1) nr.back.push(id); } }
  ["miss","back","end","gone"].forEach(function(k){ nr[k].sort(); });
  I.nr=nr; return nr;
}
/* the plain sentence for the results after a race (the solo page and the Party TV say the same) */
function after(G){
  var L=G&&G.last&&G.last.inj; if(!on(G)||!L||!L.length) return "";
  var P=L.filter(function(e){ return e.sev>=2&&G.riders[e.id]; }); if(!P.length) return "";
  var one=P.slice(0,3).map(function(e){ var R=G.riders[e.id], w=R.kind==="pro"?"":" ("+e.cls+")";   /* (a real name gets no detail: only that the game made him miss a round) */
    return R.name+(e.end?" was taken to hospital":e.miss>0?" will miss "+(e.miss===1?"the next round":"the next "+e.miss+" rounds")+w:" was hurt"+w); });
  return one.join(". ")+(P.length>3?". And "+(P.length-3)+" more.":".")+" Injuries are made up by the game from the falls of its own races.";
}
/* the next season: who has retired goes along by name (nextSeason, season.js) */
function carry(G,G2){
  if(!on(G)||!G.inj) return null; var out={ended:{}}, k, n=0; for(k in G.inj.ended){ out.ended[k]=G.inj.ended[k]; n++; } if(!n) return null; return out; }
function adopt(G2,c){ if(!c||!c.ended) return; var I=book(G2), k; for(k in c.ended) I.ended[k]=c.ended[k]; }
/* a news line for the season's log */
function news(G,nr){
  var out=[]; if(!nr) return out; function nm(id){ return G.riders[id]?G.riders[id].name:id; }
  nr.miss.slice(0,3).forEach(function(id){ out.push(nm(id)+" is out for this round."); });
  nr.back.slice(0,3).forEach(function(id){ out.push(nm(id)+" is back after time away."); });
  nr.end.forEach(function(id){ out.push(nm(id)+" will not race again."); });
  nr.gone.forEach(function(id){ out.push(nm(id)+" has died after the crash at the last round."); });
  return out;
}
var HELP="Rarely, a rider who goes down hard is hurt: he misses a round or two, and is a little slow when he comes back. The game makes it up from the falls of its own races; it says nothing about the real riders.";
MX.Injury={K:K,CLS:CLS,HELP:HELP,on:on,worstOn:worstOn,book:book,hardness:hardness,severity:severity,fallsOf:fallsOf,race:race,peek:peek,seat:seat,outList:outList,outOf:outOf,outText:outText,nextRi:nextRi,absent:absent,ended:ended,gone:gone,keep:keep,dip:dip,rust:rust,round:round,after:after,carry:carry,adopt:adopt,news:news,hu:hu,hs:hs};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Injury;
})(typeof window!=="undefined"?window:globalThis);
