/* MOTOCROSS WAR - THE RIDER INTERVIEWS (MXWar.Interviews; number 15, 2026-12-26). Pure, no DOM, no random draw (G.rs is never touched), ES5 (the Fire TV WebView).
   After a Main event or the last moto a rider is asked about his race and answers from what REALLY happened to him: the model's own record (R.tm: every rider's knots on the race clock, his falls with their reasons, the order at the line).
   Nothing is invented and nothing is real: the answers are the twelve voices' own words (words-15.js: no name, no number, no place, no lap, no real quote), chosen by facts of this race that this file computes from the record.
     Interviews.keep(G, R, rdef)   season.js endRace calls it in a try, once, before G.race is cleared: the finished race stays for the interview (a reference, nothing written)
     Interviews.wanted(G)          true when the kept race gets interviews (a Main event / the last moto, not a heat, and not a race that was only simulated)
     Interviews.plan(G, o)         [{seat, id, name, num, team, voice, why, lt:{name, num, team, tag}, steps:[...]}] 1 or 2 interviews (the winner; maybe one with a story, a person at home first); o.has = fn(role, unit) -> a unit that can be said (null: captions only)
     a step = {who: "C" | "A" | "V<n>", text, units, key, ev: null | a clip {k, t0, t1, tm, a, d, place, gap, why}, cap (caption of a clip), ms (estimated length)}
     Interviews.memory(G, seat)    what the rider remembers: the facts and the beat candidates (the tests)
     Interviews.voiceOf(id)        his voice 0..11, the same for the same rider id on every device
   What a key may claim (also words-15.js's list): see BG_audit/games/mxwar/n15/words/riders-src.js. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Interviews) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function TM(){ return MX.Time||req("./time.js"); }
function BT(){ return MX.Beat||req("./beat.js"); }
function SN(){ return MX.Season||req("./season.js"); }
function WD(){ return MX.InterviewWords||req("./words-15.js"); }
function hashS(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0); }
function pickBy(a,seed){ return a[hashS(seed)%a.length]; }
function ord(n){ var v=n%100, s=["th","st","nd","rd"]; return n+(s[(v-20)%10]||s[v]||s[0]); }

var K={ step:1000, samples:900, sliceMs:6, msPerChar:68, rider:{cps:13.5,pause:420}, host:{cps:15.5,pause:260}, minGap:900 };

/* ---------------- the kept race ---------------- */
var KEPT=null;
function keep(G,R,rdef){
  KEPT=null;
  try{ if(!G||!R||!R.tm||R.tm.v!==4||!TM()||!TM().progressAt) return null;
    var rd=rdef||null, RG=G.round;
    KEPT={ R:R, ri:G.ri, key:rd?rd.key:"", label:rd?rd.label:"", kind:rd?rd.kind:"", one:!!G.one, fin:!!(rd&&rd.st<0), roundDone:!!(RG&&RG.done), year:G.year, n:R.n|0, mem:{}, plans:null, err:null };
  }catch(e){ KEPT=null; }
  return KEPT;
}
function last(){ return KEPT; }
function forget(){ KEPT=null; }
function wanted(G){
  var Kp=KEPT; if(!Kp) return false;
  if(Kp.kind==="main") return true;
  if(Kp.kind==="moto") return Kp.roundDone||Kp.fin;
  return false;
}

/* ---------------- the voice of a rider ---------------- */
function voiceOf(id){ var W=WD(), n=W&&W.voices?W.voices.length:12; return hashS("iv|"+id)%n; }

/* ---------------- what he remembers ---------------- */
function nm(G,id){ var R=G&&G.riders&&G.riders[id]; return R?R.name:""; }
function orderAt(R,t,o){ var T=TM(), n=R.n, i, p=o.p||(o.p=[]), q=o.o||(o.o=[]); q.length=0; for(i=0;i<n;i++){ p[i]=T.progressAt(R,i,t); q.push(i); } q.sort(function(a,b){ return (p[b]-p[a])||(a-b); }); return q; }
function stateOf(R,s,t){ var B=BT(); try{ return B&&B.stateAt?B.stateAt(R,s,t):"run"; }catch(e){ return "run"; } }
function rankIn(o,s){ for(var i=0;i<o.length;i++) if(o[i]===s) return i+1; return o.length; }
/* THE GRID: every rider's progress once a second (once for the whole race, in slices of a few ms so a Fire TV never stalls: prepare()); the memories read it */
function gridOf(Kp){ if(Kp.grid&&Kp.grid.done) return Kp.grid; buildGrid(Kp,true); return Kp.grid; }
function buildGrid(Kp,sync,cb){
  var R=Kp.R, T=TM(), n=R.n, rows=T.standings(R), W0=rows[0], end=W0.t, step=K.step; if(end/step>K.samples) step=Math.ceil(end/K.samples/100)*100;
  var gr=Kp.grid||(Kp.grid={ step:step, n:n, ts:[], P:[], done:false, end:end, next:step, cbs:[] }); if(cb) gr.cbs.push(cb); if(gr.done){ if(cb) cb(gr); return; } if(gr.running&&!sync) return; gr.running=true;
  function slice(){
    var t0=Date.now(), lim=sync?1e9:K.sliceMs;
    while(gr.next<end-300&&Date.now()-t0<lim){ var t=gr.next, a=new Float32Array(n), i; for(i=0;i<n;i++) a[i]=T.progressAt(R,i,t); gr.ts.push(t); gr.P.push(a); gr.next+=gr.step; }
    if(gr.next<end-300){ if(sync) slice(); else setTimeout(slice,0); return; }
    gr.done=true; gr.running=false; var c=gr.cbs.splice(0); c.forEach(function(f){ try{ f(gr); }catch(e){} });
  }
  slice();
}
function prepare(G,cb){ var Kp=KEPT; if(!Kp){ if(cb) cb(null); return null; } try{ buildGrid(Kp,false,cb); }catch(e){ Kp.err=String(e&&e.message||e); if(cb) cb(null); } return Kp; }
function rankAt(P,s,n){ var r=1, ps=P[s], i; for(i=0;i<n;i++){ if(i===s) continue; if(P[i]>ps||(P[i]===ps&&i<s)) r++; } return r; }
/* a fall's cause group: the picture's own words are in the answers' keys */
var FALLKEY={over:"fall_jump",short:"fall_jump",nose:"fall_jump",crook:"fall_jump",whoops:"fall_whoops",swap:"fall_whoops",rut:"fall_rut",hot:"fall_turn",contact:"fall_contact"};

function memory(G,seat){
  var Kp=KEPT; if(!Kp||Kp.R==null) return null; if(Kp.mem[seat]) return Kp.mem[seat];
  var R=Kp.R, T=TM(), tm=R.tm, n=R.n, rows=T.standings(R), i, j, k, m={ s:seat, id:R.r[seat].id, n:n, ok:false };
  var row=null, place=0; for(i=0;i<rows.length;i++) if(rows[i].s===seat){ row=rows[i]; place=i+1; break; }
  if(!row) return null;
  var W0=rows[0], p0=(tm.p||90), L=W0.laps||tm.L||0;
  m.place=place; m.dnf=!!row.dnf; m.laps=L; m.lapS=p0; m.end=W0.t;
  /* the margin to the man behind (same laps) and the man ahead */
  var nx=rows[place], pv=rows[place-2]; m.behind=nx&&!nx.dnf&&nx.laps===row.laps?(nx.t-row.t)/1000:null; m.ahead=pv&&pv.laps===row.laps?(row.t-pv.t)/1000:null;
  m.marg=place===1?m.behind:null;
  /* lap 1: his place when the first rider has done the first lap, and the holeshot */
  var t1=[], best=1e12; for(i=0;i<n;i++){ var x=T.timeAt(R,i,1); t1.push(x); }
  var cnt=1, mine=t1[seat]; if(mine==null) m.lap1=n; else { for(i=0;i<n;i++) if(i!==seat&&t1[i]!=null&&(t1[i]<mine||(t1[i]===mine&&i<seat))) cnt++; m.lap1=cnt; }
  m.hs=tm.hs===seat; m.hsT=tm.r[seat].t1>0?tm.r[seat].t1:4500;
  /* the laps he led at their ends */
  var ledN=0, first1=0; for(k=1;k<=L;k++){ var tb=1e12, who=-1; for(i=0;i<n;i++){ var tx=T.timeAt(R,i,k); if(tx!=null&&tx<tb){ tb=tx; who=i; } } if(who===seat){ ledN++; if(k===1) first1=1; } }
  m.led=ledN; m.wire=ledN===L&&L>0&&!m.dnf;
  m.fast=!!(tm.best&&tm.best.s===seat);
  /* the places once a second, from the gate to his own end (the grid) */
  var GR=gridOf(Kp), tEnd=row.dnf?(R.tm.r[seat].dnf?R.tm.r[seat].dnf.t:W0.t):row.t, buf={ p:[], o:[] }, ev=[], t, gi, step=GR.step;
  var lapT=T.timeAt(R,seat,Math.max(0,L-1)); if(lapT==null) lapT=Math.max(0,tEnd-p0*1000);
  m.lastLapT=lapT; m.tEnd=tEnd;
  var run=0, runWith=-1, bestRun=0, bestRunWith=-1, bestRunAt=0, alone=0, tot=0, prevP=null;
  for(gi=0;gi<GR.ts.length;gi++){
    t=GR.ts[gi]; if(t>=tEnd-300) break; var P=GR.P[gi];
    if(prevP){ var ps0=prevP[seat], ps1=P[seat];
      for(j=0;j<n;j++){ if(j===seat) continue; var wasAhead=prevP[j]>ps0||(prevP[j]===ps0&&j<seat), isAhead=P[j]>ps1||(P[j]===ps1&&j<seat);
        if(wasAhead&&!isAhead) ev.push({k:"pass",a:seat,d:j,t0:t-step,t1:t});
        else if(!wasAhead&&isAhead) ev.push({k:"passed",a:j,d:seat,t0:t-step,t1:t}); } }
    prevP=P;
    var ps=P[seat], close=-1, cd=1e9; for(i=0;i<n;i++){ if(i===seat) continue; var dd=Math.abs(P[i]-ps)*p0; if(dd<cd){ cd=dd; close=i; } }
    tot++;
    if(cd<1.2&&stateOf(R,seat,t)==="run"&&stateOf(R,close,t)==="run"){ if(close===runWith) run+=step; else { run=step; runWith=close; } if(run>bestRun){ bestRun=run; bestRunWith=close; bestRunAt=t; } } else { run=0; runWith=-1; }
    if(cd>3.0) alone++;
  }
  /* a pass is only a pass when both ran (a man who stopped on the track is not passed) and the swap is found to the millisecond */
  m.passes=[]; m.passedBy=[];
  ev.forEach(function(q){
    var a=q.a, d=q.d, lo=q.t0, hi=q.t1, kk, ok=true; for(kk=0;kk<12;kk++){ var mid=(lo+hi)/2; if(T.progressAt(R,a,mid)>T.progressAt(R,d,mid)) hi=mid; else lo=mid; }
    var tp=Math.round(hi); if(stateOf(R,a,tp)!=="run"||stateOf(R,d,tp)!=="run") return;
    var o2=orderAt(R,tp+30,buf), pa=rankIn(o2,a), rec={ a:a, d:d, tm:tp, place:pa, t0:tp-3800, t1:tp+2400 };
    if(q.k==="pass") m.passes.push(rec); else m.passedBy.push(rec); });
  /* falls: the holds of the record (their reasons are the model's) */
  m.falls=[]; var Rm=tm.r[seat]; (Rm.hold||[]).forEach(function(h){ var t0=h[0], o3=orderAt(R,t0,buf), pa=rankIn(o3,seat), why=h[3]||""; m.falls.push({ tm:t0, t1:h[1], why:why, o:(h[5]!=null&&h[5]>=0)?h[5]:-1, place:pa, lap:Math.floor(T.progressAt(R,seat,t0))+1, out:!!(Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.t<=h[1]+50) }); });
  /* the closing lap: a pass he made, a place he lost, the places he gained in the last third */
  m.lp=null; m.ll=null; m.push=0; var lateStart=tEnd*0.66;
  m.passes.forEach(function(q){ if(q.tm>=lapT-200&&(!m.lp||q.place<m.lp.place)) m.lp=q; if(q.tm>=lateStart) m.push++; });
  m.passedBy.forEach(function(q){ if(q.tm>=lapT-200&&(!m.ll||q.place>m.ll.place)) m.ll=q; if(q.tm>=lateStart) m.push--; });
  /* the lead he took by a pass before the last lap */
  m.took=null; m.passes.forEach(function(q){ if(q.place===1&&q.tm<lapT-200&&!m.took) m.took=q; });
  /* the pass he remembers: the best place gained before the last lap */
  m.bigPass=null; m.passes.forEach(function(q){ if(q.tm>=lapT-200) return; if(q.place<=5&&(!m.bigPass||q.place<m.bigPass.place||(q.place===m.bigPass.place&&q.tm>m.bigPass.tm))) m.bigPass=q; });
  m.lostPass=null; m.passedBy.forEach(function(q){ if(q.tm>=lapT-200) return; if(q.place<=6&&(!m.lostPass||q.place<m.lostPass.place)) m.lostPass=q; });
  m.net=m.lap1-place;   /* places gained from the first lap to the line */
  m.battle=bestRun>=2.5*p0*1000?{ w:bestRunWith, ms:bestRun, laps:Math.round(bestRun/(p0*1000)), tm:bestRunAt }:null;
  m.alone=tot>12&&alone/tot>0.7&&place<=6;
  /* held off a man who was close behind him at the line */
  m.held=m.behind!=null&&m.behind<1.0&&!m.dnf&&place<=10?{ d:nx.s, gap:m.behind }:null;
  /* the standing facts the lines may use */
  m.red=false; m.next=false;
  try{ var S0=SN(); if(S0&&!Kp.one&&G){ var L2=S0.standings(G); m.red=!!(L2&&L2[0]===m.id&&(G.pts&&G.pts[m.id]>0)); m.next=!G.over&&!Kp.one&&!Kp.roundDone; } }catch(e){}
  var hum={}; (G.humans||[]).forEach(function(h){ hum[h]=1; }); m.human=!!hum[m.id];
  m.ok=true; Kp.mem[seat]=m; return m;
}

/* ---------------- which keys are true (the one place the answers' claims are decided) ---------------- */
function headline(m){
  if(m.dnf) return "dnf";
  if(m.place===1){ if(m.marg!=null&&m.marg<1.5) return "win_close"; if(m.wire&&!m.took) return "win_wire"; if(m.lap1>=5) return "win_back"; return "win"; }
  if(m.place===2) return "p2"; if(m.place===3) return "p3"; if(m.place<=5) return "p45"; if(m.place<=10) return "mid"; return "back";
}
/* the candidates: {key, t (race time ms: the order of the telling), score, clip (the moment to cut to) or null, grp (two of one group never together)} */
function candidates(m){
  var C=[], T1=0, clipOf=function(k,q,ms){ return q?{k:k,t0:q.t0!=null?q.t0:q.tm-(ms&&ms[0]||3800),t1:q.t1!=null?q.t1:q.tm+(ms&&ms[1]||2400),tm:q.tm,a:q.a,d:q.d!=null?q.d:-1,place:q.place||m.place,gap:null,why:""}:null; };
  /* the start */
  if(m.hs&&m.lap1<=2) C.push({key:"s_hole",t:0,score:m.place<=3?72:44,clip:{k:"holeshot",t0:Math.max(0,(m.hsT||4500)-3500),t1:(m.hsT||4500)+1600,tm:m.hsT||4500,a:m.s,d:-1,place:1},grp:"start"});
  else if(m.lap1<=3) C.push({key:"s_top3",t:0,score:m.place<=5?30:22,clip:null,grp:"start"});
  else if(m.lap1<=9) C.push({key:"s_mid",t:0,score:m.net>=4?48:18,clip:null,grp:"start"});
  else C.push({key:"s_bad",t:0,score:m.net>=5?70:36,clip:null,grp:"start"});
  /* the race */
  if(m.took) C.push({key:"took_lead",t:m.took.tm,score:86,clip:clipOf("lead",m.took),grp:"pass"});
  else if(m.bigPass) C.push({key:"pass",t:m.bigPass.tm,score:50+(6-m.bigPass.place)*3,clip:clipOf("pass",m.bigPass),grp:"pass"});
  if(m.net>=5&&!m.took) C.push({key:"climb",t:m.tEnd*0.5,score:74+Math.min(10,m.net),clip:null,grp:"pass"});
  if(m.lostPass&&m.lostPass.place<=5) C.push({key:"passed",t:m.lostPass.tm,score:36,clip:clipOf("pass",{tm:m.lostPass.tm,a:m.lostPass.a,d:m.lostPass.d,place:m.lostPass.place,t0:m.lostPass.t0,t1:m.lostPass.t1}),grp:"passed"});
  if(m.battle) C.push({key:"battle",t:m.battle.tm,score:62+Math.min(10,m.battle.laps),clip:null,grp:"battle"});
  if(m.alone) C.push({key:"alone",t:m.tEnd*0.5,score:24,clip:null,grp:"alone"});
  /* the falls: the worst (the one that cost the most places) tells */
  if(m.falls.length){ var f=null; m.falls.forEach(function(q){ if(!f||q.place<f.place||(q.place===f.place&&q.tm>f.tm)) f=q; });
    var key=FALLKEY[f.why]; if(key&&!f.out) C.push({key:key,t:f.tm,score:90-(f.place>10?20:0),clip:{k:"fall",t0:f.tm-4200,t1:f.tm+3800,tm:f.tm,a:m.s,d:f.o,place:f.place,why:f.why,gap:null},grp:"fall"}); }
  /* the end */
  if(m.lp) C.push({key:"l_pass",t:m.lp.tm,score:96,clip:clipOf("pass",m.lp),grp:"late"});
  else if(m.ll&&!m.dnf) C.push({key:"l_lost",t:m.ll.tm,score:70,clip:clipOf("pass",{tm:m.ll.tm,a:m.ll.a,d:m.ll.d,place:m.ll.place,t0:m.ll.t0,t1:m.ll.t1}),grp:"late"});
  else if(m.held) C.push({key:"l_held",t:m.tEnd-1500,score:m.place===1?68:60,clip:{k:"near",t0:m.tEnd-5200,t1:m.tEnd+1800,tm:m.tEnd,a:m.s,d:m.held.d,place:m.place,gap:m.held.gap,why:""},grp:"late"});
  else if(m.push>=2&&!m.dnf) C.push({key:"l_push",t:m.tEnd-4000,score:52,clip:null,grp:"late"});
  if(m.fast) C.push({key:"x_fast",t:m.tEnd,score:40,clip:null,grp:"fast"});
  return C;
}
/* the follow-up question for a beat key */
var FOLLOW={s_hole:"f_start",s_top3:"f_start",s_mid:"f_start",s_bad:"f_start",took_lead:"f_pass",pass:"f_pass",climb:"q_climb",passed:"f_what",battle:"f_battle",alone:"f_more",fall_jump:"f_fall",fall_whoops:"f_fall",fall_rut:"f_fall",fall_turn:"f_fall",fall_contact:"f_fall",l_pass:"f_last",l_held:"f_last",l_lost:"f_what",l_push:"f_last",x_fast:"f_fast"};
function questionKey(m,head,beats){
  var hasFall=m.falls.length&&!m.falls.every(function(f){ return f.out; });
  if(head==="dnf") return "q_dnf";
  if(head==="win_close") return "q_win_close"; if(head==="win_wire") return "q_win_wire"; if(head==="win_back") return "q_win_back"; if(head==="win") return "q_win";
  if(hasFall&&m.place>3) return "q_fall";
  if(head==="p2") return "q_p2"; if(head==="p3") return "q_p3"; if(head==="p45") return "q_p45";
  if(m.net>=6) return "q_climb";
  if(head==="mid") return m.battle?"q_battle":"q_mid"; return "q_back";
}

/* ---------------- the words ---------------- */
function lastOf(raw){ var s=String(raw||"").replace(/\s*\([^)]*\)/g," ").replace(/\s+/g," ").trim(); s=s.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i,""); var p=s.split(" "); return p.length?p[p.length-1]:s; }
function nameUnit(G,id,has,whoRole){
  var R=G.riders&&G.riders[id]; if(!R||R.kind==="human"||R.human) return null;
  var AR=MX.AnnounceRec, raw=R.name, last=lastOf(raw);
  if(AR&&AR.RecSame&&AR.RecSame[last]) last=AR.RecSame[last];
  var whole=AR&&AR.RecWhole&&AR.RecWhole[raw]===1; if(whole) last=raw;
  var u=last+","; if(typeof has==="function"){ var ok=false; try{ ok=!!has(whoRole,u); }catch(e){ ok=false; } if(!ok) return null; }
  return u;
}
function estMs(role,text){ var P=role.charAt(0)==="V"?K.rider:K.host; return Math.round(String(text).length/P.cps*1000+P.pause); }
function parseQ(line){ var p=line.split("|"), role=p[0], tags=p[1]?p[1].split(" "):[], text=p.slice(2).join("|"); return {role:role,tags:tags,text:text,units:text.split("~").map(function(u){ return u.trim(); })}; }
/* a question for the key (Adam first; Eric sometimes): units with the rider's name when it can be said, else a nameless one */
function question(G,key,m,o,seed,wantRole){
  var W=WD(), L=W&&W.q&&W.q["iv_"+key], pool=[]; if(!L) return null;
  var good=!m.dnf&&m.place<=3;
  L.forEach(function(l){ var q=parseQ(l); if(wantRole&&q.role!==wantRole) return; if(q.tags.indexOf("w")>=0&&!good) return; if(q.tags.indexOf("n")>=0&&good) return; pool.push(q); });
  if(!pool.length&&wantRole) return null; if(!pool.length) return null;
  var un=nameUnit(G,m.id,o&&o.has,"C"), named=pool.filter(function(q){ return /\{last\}/.test(q.text); }), plain=pool.filter(function(q){ return !/\{last\}/.test(q.text); });
  var use=un!=null&&named.length?named:plain; if(!use.length) return null;
  var q=pickBy(use,seed), units=q.units.map(function(u){ return /^\{last\}[,!]$/.test(u)?un:u; }).filter(Boolean);
  if(typeof (o&&o.has)==="function"){ var good=true; units.forEach(function(u){ var ok2=false; try{ ok2=!!o.has(q.role,u); }catch(e){ ok2=false; } if(!ok2) good=false; }); if(!good) return null; }
  return { who:q.role, text:units.join(" "), units:units, key:key, ev:null, ms:estMs(q.role,units.join(" ")) };
}
/* a rider's answer: his voice's words for the key (a second one when there are two and the seed says so); null when the voice has none or the recording lacks it */
function answer(G,key,v,o,seed){
  var W=WD(), V=W&&W.voices&&W.voices[v], A=V&&V.a&&V.a[key]; if(!A||!A.length) return null;
  var has=o&&o.has, role="V"+v, pool=A.filter(function(t){ if(typeof has!=="function") return true; var ok=false; try{ ok=!!has(role,t); }catch(e){ ok=false; } return ok; });
  if(!pool.length) return null; var t=pickBy(pool,seed+"|"+key);
  return { who:role, text:t, units:[t], key:key, ev:null, ms:estMs(role,t) };
}

/* ---------------- the talk ---------------- */
function talk(G,m,voice,o){
  var seed=(KEPT?KEPT.key:"")+"|"+m.id, head=headline(m), C=candidates(m), steps=[], have=function(key){ return !!answer(G,key,voice,o,seed); };
  /* the headline answer first (what he feels about the result), then the best beats by score, each of its own group, told in the order they happened */
  var hl=answer(G,head,voice,o,seed);
  C=C.filter(function(c){ return have(c.key); });
  C.sort(function(a,b){ return b.score-a.score; });
  var chosen=[], used={}; C.forEach(function(c){ if(chosen.length>=2||used[c.grp]) return; if(c.score<28&&chosen.length>=1) return; used[c.grp]=1; chosen.push(c); });
  /* a thin race (a quiet start and nothing else) is a short talk: one beat */
  chosen.sort(function(a,b){ return a.t-b.t; });
  /* the budget of a talk: 15 to 25 seconds; the headline and the first beat always, then the follow-up with the second beat, then his last word, as far as they fit */
  var LIM=o&&o.limit||23000, ms=0, add=function(st){ steps.push(st); ms+=st.ms; };
  var qk=questionKey(m,head,chosen), q1=question(G,qk,m,o,seed+"|q1","C"); if(q1) add(q1);
  if(hl) add(hl);
  /* the best beat always; the second one (with the question that leads into it) only when it fits; told in the order they happened */
  var pri=chosen.slice().sort(function(a,b){ return b.score-a.score; }), inc=[], ans={}, j;
  pri.forEach(function(c){ ans[c.key]=answer(G,c.key,voice,o,seed); if(ans[c.key]){ ans[c.key].ev=c.clip; ans[c.key].beat=c.key; if(c.clip) ans[c.key].cap=captionOf(G,m,c); } });
  if(pri[0]&&ans[pri[0].key]) inc.push(pri[0]);
  if(pri[1]&&ans[pri[1].key]&&inc.length){ var late=pri[1].t>=pri[0].t?pri[1]:pri[0], fk=FOLLOW[late.key], q2t=fk?question(G,fk,m,o,seed+"|q2","C"):null;
    if(ms+ans[pri[0].key].ms+ans[pri[1].key].ms+(q2t?q2t.ms:0)<=LIM) inc.push(pri[1]); }
  inc.sort(function(a,b){ return a.t-b.t; });
  inc.forEach(function(c,i){
    if(i===1){ var fk2=FOLLOW[c.key], q2=fk2?question(G,fk2,m,o,seed+"|q2",(hashS(seed+"|who")&3)===0?"A":"C"):null; if(q2) add(q2); }
    add(ans[c.key]); });
  chosen=inc;
  /* his last word: the next race, or thanks, then the host's thanks */
  var tail=null; if(m.red&&have("x_points")) tail="x_points"; else if(m.next&&have("x_next")&&(hashS(seed+"|nx")&1)===0) tail="x_next"; else if(have("x_thanks")) tail="x_thanks";
  if(tail){ var tl=answer(G,tail,voice,o,seed); if(tl&&ms+tl.ms<=LIM) add(tl); }
  var cl=question(G,"close",m,o,seed+"|close","C"); if(cl&&ms+cl.ms<=LIM+3500) add(cl);
  return { steps:steps, head:head, beats:inc.map(function(c){ return c.key; }), ms:ms };
}
function captionOf(G,m,c){
  var cl=c.clip; if(!cl) return ""; var o=cl.d>=0&&KEPT&&KEPT.R.r[cl.d]?nm(G,KEPT.R.r[cl.d].id):"", lap=KEPT?Math.floor(TM().progressAt(KEPT.R,m.s,cl.tm))+1:0;
  switch(c.key){ case "s_hole": return "The holeshot"; case "took_lead": return "Lap "+lap+": takes the lead"+(o?" from "+o:""); case "pass": return "Lap "+lap+": passes "+(o||"for "+ord(c.clip.place)); case "passed": return "Lap "+lap+": passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):"");
    case "l_pass": return "The last lap: the pass"+(o?" on "+o:""); case "l_lost": return "The last lap: passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):""); case "l_held": return "To the line"; default: return /^fall_/.test(c.key)?"Lap "+lap+": goes down":"Lap "+lap; }
}

/* ---------------- who is interviewed ---------------- */
function teamOf(G,id){ var R=G.riders&&G.riders[id]; return R?(R.bike||R.team||""):""; }
function plan(G,o){
  o=o||{}; var Kp=KEPT; if(!Kp) return []; if(Kp.plans&&!o.fresh) return Kp.plans;
  var R=Kp.R, out=[];
  try{
    var T=TM(), rows=T.standings(R), winner=rows[0].s;
    var seats=[winner], pickScore=[];
    /* a rider with a story: a person at home first of all, then the fall that was got up from, the great climb, the close fight at the front */
    for(var i=0;i<rows.length&&i<R.n;i++){ var s=rows[i].s; if(s===winner) continue; var m=memory(G,s); if(!m) continue;
      var sc=0; if(m.human) sc+=100; if(m.falls.length&&!m.falls.every(function(f){ return f.out; })&&m.place<=12) sc+=40+(13-m.place); if(m.net>=7) sc+=45+m.net; if(m.place<=3) sc+=20; if(m.held&&m.place<=5) sc+=25; if(m.lp) sc+=30; if(m.red) sc+=15;
      pickScore.push({s:s,sc:sc}); }
    pickScore.sort(function(a,b){ return b.sc-a.sc; });
    if(pickScore.length&&pickScore[0].sc>=50) seats.push(pickScore[0].s);
    if(!o.two&&seats.length>1&&!(G.humans||[]).length&&(hashS((Kp.key||"")+"|two")&3)!==0) seats.pop();   /* the second interview is not every time: three races in four */
    var usedV={};
    seats.forEach(function(s){
      var m=memory(G,s); if(!m) return; var v=voiceOf(m.id), W=WD(), nv=W&&W.voices?W.voices.length:12; while(usedV[v]) v=(v+1)%nv; usedV[v]=1;
      var t=talk(G,m,v,o); if(!t.steps.length) return;
      var tag=m.dnf?"Out of the race":m.place===1?(Kp.kind==="main"||Kp.fin?"Race winner":"Winner"):ord(m.place)+" place";
      if(m.falls.length&&!m.dnf&&m.place!==1) tag+=", fell and got back up";
      var rr=R.r[s], P=G.riders[rr.id];
      out.push({ seat:s, id:rr.id, name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), voice:v, voiceName:W&&W.voices?W.voices[v].n:"", why:t.head, beats:t.beats, tag:tag, human:!!m.human,
        lt:{ name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), tag:tag }, steps:t.steps, ms:t.ms }); });
  }catch(e){ Kp.err=String(e&&e.message||e); out=[]; }
  Kp.plans=out; return out;
}

MX.Interviews={ prepare:prepare, keep:keep, last:last, forget:forget, wanted:wanted, plan:plan, memory:memory, talk:talk, voiceOf:voiceOf, headline:headline, candidates:candidates, question:question, answer:answer, K:K, hashS:hashS };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Interviews;
})(typeof window!=="undefined"?window:globalThis);
