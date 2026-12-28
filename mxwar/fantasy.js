/* MOTOCROSS WAR — FANTASY TOP FIVE (brief 109; the CEO, 2026-12-23: "you can guess what your top 5 riders are going to be, and then you get ... the bonus rider ... a random place, like 6th or 23rd
   or 15th"; 2026-12-24: "everybody picks their top 5 riders, just like how AMA does it, where they show you the qualifying laps"). Pure, no DOM, ES5. Points only: nothing in here is about money.
   Node: module.exports = MXWar.Fantasy; browser: window.MXWar.Fantasy (load after season.js and quali.js; season.js finds it lazily either way).
   ON for a season whose options say so (G.o.fantasy "on", the default of a NEW season) and that has its qualifying (quali.js); a season saved before has neither = off.
   A ROUND: after qualifying everybody says who finishes 1st to 5th in the final, and who finishes exactly in the bonus place (6th to 22nd, drawn for the round). The first gate closes the sheets.
   THE FINAL is the Main Event; a Triple Crown, an outdoor national and an SMX night count their overall of the round (season.js endRound: res.cls among the riders of res.main).
   THE POINTS: exact 25 / 22 / 20 / 18 / 17, the bonus place 25 (exact only); in the top five and one place off 10; in the top five, more than one off 5; a perfect round is 127. A picked rider who
   missed the final or finished outside the top five scores nothing.
   WHO PLAYS: the people ("h0", "h1" ... in G.humans order; a season nobody rides in: "you", the person who watches), the announcers "cal" and "bram", and with one person also one fan ("fan").
   The three of them pick from what everybody can see: today's times, the last results, the results in this city, the standings.
   STATE: G.fan = { v:1, rounds:{ ri: F } }, F = { ri, bonus (0 = the final is too small for one), locked, sheets:{ key:{ name, kind:"human"|"booth"|"fan", p:[id x5], b:id|null, auto, skip } }, res:null }
     res = { byKey:{ key:{ pts, x (exact picks), rows:[{ slot 0..5, id, place (null = not in the final), pts, how:"exact"|"one off"|"in the five"|"" }] } }, best:key }
     (rounds before the last one keep only the points.)
   API: on ensure at keys pick auto skip done lock score standings slotName PTS */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Fantasy) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function QL(){ return MX.Quali||req("./quali.js"); }
function SN(){ return MX.Season||req("./season.js"); }
var EXACT=[25,22,20,18,17], BONUS=25, ONE=10, FIVE=5, LO=6, HI=22;
var FANS=["Gus Pickett","Marla Dean","Earl Tibbs","Dee Lawson","Walt Pruitt","Connie Marsh"];   /* (made up) */

function on(G){ var Q=QL(); return !!(G&&G.o&&G.o.fantasy==="on"&&Q&&Q.on(G)); }
/* who plays, in the order of the tables: [{ key, name, kind }] */
function keys(G){
  var Q=QL(), out=(G.humans||[]).map(function(h,k){ return {key:"h"+k,name:G.riders[h].name,kind:"human"}; });
  if(!out.length) out.push({key:"you",name:"You",kind:"human"});
  var one=out.length===1;
  out.push({key:"cal",name:"Adam",kind:"booth"},{key:"bram",name:"Eric",kind:"booth"});
  if(one) out.push({key:"fan",name:FANS[Math.floor(Q.hu(Q.seedOf(G),1,2,501)*FANS.length)],kind:"fan"});
  return out;
}
function slotName(F,slot){ return slot<5?["1st","2nd","3rd","4th","5th"][slot]:F&&F.bonus?ordW(F.bonus):""; }
function ordW(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
function blank(){ return [null,null,null,null,null]; }

/* the sheets of the round under way (built once; the announcers and the fan have picked already) */
function ensure(G){
  if(!on(G)||G.over) return null;
  var ri=G.ri, F=G.fan&&G.fan.rounds&&G.fan.rounds[ri]; if(F) return F;
  var Q=QL(), q=Q.ensure(G); if(!q||!q.rows) return null;
  var size=G.round&&G.round.F?Math.min(G.round.F.finals.size,G.round.entry.length):q.n, top=Math.min(HI,size), k;
  if(!G.fan||!G.fan.rounds) G.fan={v:1,rounds:{}};
  for(k in G.fan.rounds) shrink(G.fan.rounds[k]);
  F=G.fan.rounds[ri]={ri:ri,bonus:top>=LO?LO+Math.floor(Q.hu(Q.seedOf(G),ri,3,502)*(top-LO+1)):0,locked:false,sheets:{},res:null};
  keys(G).forEach(function(x){ F.sheets[x.key]={name:x.name,kind:x.kind,p:blank(),b:null,auto:false}; });
  Object.keys(F.sheets).forEach(function(x){ if(F.sheets[x].kind!=="human") think(G,F,q,x); });
  return F;
}
/* a round that is long over keeps its points only (the save stays small) */
function shrink(F){
  if(!F||F.old) return; F.old=1;
  for(var k in F.sheets) F.sheets[k]={name:F.sheets[k].name,kind:F.sheets[k].kind};
  if(F.res) for(k in F.res.byKey) F.res.byKey[k]={pts:F.res.byKey[k].pts,x:F.res.byKey[k].x};
}
function at(G,ri){ return G&&G.fan&&G.fan.rounds&&G.fan.rounds[ri]||null; }
function open(G){ var F=ensure(G); return F&&!F.locked&&!F.res?F:null; }
function can(G,id){ var Q=QL(), q=G.ql&&G.ql[G.ri], r=q&&Q.rowOf(q,id); return !!(r&&!r.extra); }

/* a person's pick: slot 0..4 = 1st..5th, 5 = the bonus place; id null empties it. A rider stands in one slot only (picked again, he moves). Returns the sheet, or null when it cannot be */
function pick(G,key,slot,id){
  var F=open(G), s=F&&F.sheets[key]; slot=+slot;
  if(!s||!(slot>=0&&slot<=5)||slot!==Math.floor(slot)||(slot===5&&!F.bonus)) return null;
  if(id!=null&&!can(G,id)) return null;
  if(id!=null){ for(var i=0;i<5;i++) if(s.p[i]===id) s.p[i]=null; if(s.b===id) s.b=null; }
  if(slot===5) s.b=id==null?null:id; else s.p[slot]=id==null?null:id;
  s.auto=false; delete s.skip; return s;
}
/* "Fill in for me": the empty places take today's fastest who are not on the sheet yet (an empty sheet: the five fastest, in order), the bonus place the man who qualified in it */
function fill(G,F,s){
  var Q=QL(), q=G.ql&&G.ql[F.ri], R=Q.racers(q), has={}, i, k=0, was=s.b||s.p.some(function(x){ return x; });
  s.p.forEach(function(x){ if(x) has[x]=1; }); if(s.b) has[s.b]=1;
  if(F.bonus&&!s.b){ var b=null; for(i=0;i<R.length;i++) if(R[i].place>=F.bonus&&!has[R[i].id]){ b=R[i].id; break; }   /* (that place, or the next man of the program after it) */
    if(!b) for(i=R.length-1;i>=0;i--) if(!has[R[i].id]){ b=R[i].id; break; }
    if(b){ s.b=b; has[b]=1; } }
  for(i=0;i<5;i++) if(!s.p[i]){ while(k<R.length&&has[R[k].id]) k++; if(k<R.length){ s.p[i]=R[k].id; has[R[k].id]=1; } }
  if(!was) s.auto=true;
  return s;
}
function auto(G,key){ var F=open(G), s=F&&F.sheets[key]; if(!s) return null; delete s.skip; return fill(G,F,s); }
/* "No picks today": he sits this round out (and the first gate does not fill his sheet in) */
function skip(G,key,no){ var F=open(G), s=F&&F.sheets[key]; if(!s) return null; if(no===false) delete s.skip; else { s.p=blank(); s.b=null; s.auto=false; s.skip=true; } return s; }
/* nothing more to do for him: every place filled, or no picks today */
function done(G,key){ var F=at(G,G.ri), s=F&&F.sheets[key]; return !!(s&&(s.skip||(s.p&&s.p.every(function(x){ return !!x; })&&(s.b||!F.bonus)))); }
/* the first gate of the round: the sheets are closed; what a person left empty is filled in for him */
function lock(G){
  var F=ensure(G); if(!F||F.locked) return F;
  for(var k in F.sheets){ var s=F.sheets[k]; if(s.kind==="human"&&!s.skip&&!done(G,k)) fill(G,F,s); }
  F.locked=true; return F;
}

/* ---------------- the announcers and the fan ---------------- */
/* a rider's worth to one of them, lower = better, from what is on the sheets for everybody: today's place, the average of his last three, this city, the standings */
var MIND={ cal:{q:0.62,l:0.25,t:0.05,s:0.08,n:0.10}, bram:{q:0.42,l:0.38,t:0.12,s:0.08,n:0.14}, fan:{q:0.38,l:0.17,t:0.05,s:0.40,n:0.20} };
function think(G,F,q,key){
  var Q=QL(), R=Q.racers(q), n=Math.max(2,R.length), M=MIND[key]||MIND.fan, sd=Q.seedOf(G), st={}, i;
  if(G.results&&G.results.length) SN().standings(G).forEach(function(x){ st[x.id]=x.place; });
  var w=R.map(function(r,k){
    var L=Q.last(G,r.id,3), T=Q.track(G,r.id), qq=k/(n-1), ll=L.length?L.reduce(function(a,x){ return a+x.place; },0)/L.length/n:null, tt=T?T.place/n:null, ss=st[r.id]?Math.min(1,st[r.id]/n):null, W=M.q, v=M.q*qq;
    if(ll!=null){ v+=M.l*ll; W+=M.l; } if(tt!=null){ v+=M.t*tt; W+=M.t; } if(ss!=null){ v+=M.s*ss; W+=M.s; }
    return {id:r.id,v:v/W+M.n*(Q.hu(sd,F.ri,Q.hs(key+"|"+r.id),503)-0.5)}; });
  w.sort(function(a,b){ return a.v-b.v; });
  var s=F.sheets[key]; for(i=0;i<5;i++) s.p[i]=w[i]?w[i].id:null;
  if(F.bonus){ var at0=Math.min(w.length-1,F.bonus-1), x=w[Math.max(0,at0)]; s.b=x&&s.p.indexOf(x.id)<0?x.id:(w[5]?w[5].id:null); }
}

/* ---------------- the points ---------------- */
/* one pick: slot 0..5, the place he finished in the final (null = he was not in it) */
function points(F,slot,place){
  if(place==null) return {pts:0,how:""};
  if(slot===5) return place===F.bonus?{pts:BONUS,how:"exact"}:{pts:0,how:""};
  if(place===slot+1) return {pts:EXACT[slot],how:"exact"};
  if(place<=5) return Math.abs(place-(slot+1))===1?{pts:ONE,how:"one off"}:{pts:FIVE,how:"in the five"};
  return {pts:0,how:""};
}
/* the end of the round (season.js endRound, when its result is written down): every sheet's points */
function score(G){
  var res=G&&G.results&&G.results[G.results.length-1], F=res&&at(G,res.ri); if(!F||F.old) return null;
  if(F.res) return F.res;
  var fin=res.cls.filter(function(id){ return res.main.indexOf(id)>=0; }), pl={}, by={}, best=null, k;
  fin.forEach(function(id,i){ pl[id]=i+1; });
  for(k in F.sheets){ var s=F.sheets[k]; if(s.skip||!s.p) continue;
    var rows=[], pts=0, x=0; s.p.concat(F.bonus?[s.b]:[]).forEach(function(id,slot){ var p=id&&pl[id]?pl[id]:null, r=id?points(F,slot,p):{pts:0,how:""}; rows.push({slot:slot,id:id,place:p,pts:r.pts,how:r.how}); pts+=r.pts; if(r.how==="exact") x++; });
    by[k]={pts:pts,x:x,rows:rows}; if(best==null||pts>by[best].pts||(pts===by[best].pts&&x>by[best].x)) best=k; }
  F.locked=true; F.res={byKey:by,best:best}; return F.res;
}
/* the season's fantasy table: everybody his own place (points, then the best round, then the exact picks, then the order of the sheets) */
function standings(G){
  if(!G||!G.fan||!G.fan.rounds) return [];
  var t={}, ord=[], k;
  Object.keys(G.fan.rounds).sort(function(a,b){ return a-b; }).forEach(function(ri){ var F=G.fan.rounds[ri]; for(k in F.sheets){ if(!t[k]){ t[k]={key:k,name:k==="cal"?"Adam":k==="bram"?"Eric":F.sheets[k].name,kind:F.sheets[k].kind,pts:0,rounds:0,best:0,x:0}; ord.push(k); } }
    if(F.res) for(k in F.res.byKey){ var r=F.res.byKey[k], e=t[k]; e.pts+=r.pts; e.rounds++; e.x+=r.x|0; if(r.pts>e.best) e.best=r.pts; } });
  var L=ord.map(function(x){ return t[x]; }); L.sort(function(a,b){ return (b.pts-a.pts)||(b.best-a.best)||(b.x-a.x)||(ord.indexOf(a.key)-ord.indexOf(b.key)); });
  L.forEach(function(e,i){ var q=L[i-1]; e.place=q&&q.pts===e.pts&&q.best===e.best&&q.x===e.x?q.place:i+1; }); return L;   /* (a true tie shares its place: the seat order is no merit) */
}
MX.Fantasy={on:on,keys:keys,ensure:ensure,at:at,pick:pick,auto:auto,skip:skip,done:done,lock:lock,score:score,points:points,standings:standings,slotName:slotName,PTS:{exact:EXACT,bonus:BONUS,one:ONE,five:FIVE,perfect:127}};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Fantasy;
})(typeof window!=="undefined"?window:globalThis);
