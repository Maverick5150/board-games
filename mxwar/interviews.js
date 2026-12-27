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
    var cal=G.cal&&G.cal[G.ri]||{};
    KEPT={ R:R, ri:G.ri, key:rd?rd.key:"", label:rd?rd.label:"", kind:rd?rd.kind:"", one:!!G.one, fin:!!(rd&&rd.st<0), roundDone:!!(RG&&RG.done), year:G.year, n:R.n|0, mem:{}, plans:null, err:null,
      city:String(cal.city||cal.venue||cal.name||""), venue:String(cal.venue||""), rn:(cal.n!=null?cal.n:(G.ri|0)+1), ctitle:String(cal.title||""), sname:String(G.seriesName||""), rounds:G.cal?G.cal.length:0, outdoor:!(G.series==="sx"||G.series==="smx") };   /* (E3: the place and the round are the RACE's: season.js moves G.ri on before the interview is shown) */
  }catch(e){ KEPT=null; }
  return KEPT;
}
function last(){ return KEPT; }
function forget(){ KEPT=null; }
function wanted(G){
  var Kp=KEPT; if(!Kp) return false;
  if(Kp.kind==="qual") return false;
  return true;   /* every race with something to tell (heat, last chance, main, moto): one interview at least (plan decides who and what) */
}

/* ---------------- the voice of a rider ---------------- */
/* (the CEO, 2026-12-27: "all the players that are playing are American") the recorded voices by their accent: American 0 1 2 3 4 7 8 (9), Australian 5, British 10 11, in between 6. A person who plays at home always
   speaks American, so does every American rider; Australian riders (the Lawrence brothers and everybody the data marks as Australian) get voice 5, British ones 10 or 11 (by the rider's own hash) */
var V_HOME=[0,1,2,4,7,3], V_US=[0,1,2,3,4,7,8], V_AU=[5], V_UK=[10,11], V_ELSE=[6,9,2,7];
function voicesFor(id,G){ var W=WD(), n=W&&W.voices?W.voices.length:12, R=G&&G.riders&&G.riders[id], c=R&&R.country?String(R.country):"", nm=R&&R.name?String(R.name):"";
  if(n<12){ var a=[], i; for(i=0;i<n;i++) a.push(i); return a; }
  if((R&&R.kind==="human")||/^h\d+$/.test(String(id))) return V_HOME;
  if(c==="Australia"||c==="New Zealand"||/Lawrence$/.test(nm)&&c==="") return V_AU;
  if(c==="United Kingdom"||c==="England"||c==="Great Britain") return V_UK;
  if(c===""||c==="United States"||c==="USA"||c==="US"||c==="Canada") return V_US;
  return V_ELSE; }
function voiceOf(id,G){ var L=voicesFor(id,G); return L[hashS("iv|"+id)%L.length]; }
/* his own playback speed, 0.96 to 1.04, the same every time */
function rateOf(id){ return Math.round((0.96+(hashS("iv|rate|"+id)%81)/1000)*1000)/1000; }

/* THE REPORTER (the lead, 2026-12-27: a woman, her own voice): speaker "L", her clips are "L|the sentence". LADY_NAME is the name in the caption. While her clips are not in the index every question is Adam's or Eric's (a switch per interview, never mixed inside one):
   Adam and Eric then only hand over to her and take back. */
var LADY_NAME="VICTORIA MYERS";
var LADYQ={"iv_open": ["L|w|I'm here with ~{last}~. Take a breath. Congratulations!", "L||~{last},~ over here! You must be exhausted. How are you feeling?", "L||{last} is with me now. Thanks for stopping, I know you just got off the bike.", "L||Okay, ~{last}~, catch your breath, then tell me everything.", "L|n|~{last},~ I know it's been a tough one. Can we talk for a moment?", "L||~{last},~ thanks for coming over. What a race that was.", "L|w|I'm here with the rider. Take a breath. Congratulations!", "L||Over here! You must be exhausted. How are you feeling?", "L||Okay, catch your breath, then tell me everything.", "L|n|I know it's been a tough one. Can we talk for a moment?", "L||Thanks for coming over. What a race that was."], "iv_q_win": ["L||You won! What was going through your head on that last lap?", "L||When did you know that this one was yours?", "L||Walk me through that race from where you were sitting.", "L||What do you say to the crowd right now? They are going wild.", "L||What won you this race?"], "iv_q_win_close": ["L||That was close! Could you hear him behind you?", "L||You held on by a whisker. What was that last lap like?"], "iv_q_win_wire": ["L||You led from start to finish. Did it feel as easy as it looked?", "L||Out front all race. How hard was it to stay there?"], "iv_q_win_back": ["L||You started way back and you won! How did you do it?", "L||From the back to the front. When did you start to believe?"], "iv_q_p2": ["L||Second place. Are you happy, or do you want more?", "L||So close to the win. Where did you lose it, or did you?"], "iv_q_p3": ["L||A podium finish! How does it feel to be up there?", "L||Third today. What was the highlight for you?"], "iv_q_p45": ["L||Just off the podium. What was missing today?", "L||So near, yet so far. How do you feel about it?"], "iv_q_mid": ["L||A tough one in the middle of the pack. What happened out there?", "L||It wasn't the day you wanted. What will you take from it?"], "iv_q_back": ["L||That was a hard day. What went wrong?", "L||Take your time. Tell me what happened out there."], "iv_q_dnf": ["L||I'm sorry about your race. What happened?", "L||That must be hard to take. Tell me what went wrong."], "iv_q_climb": ["L||You came through the field like it was nothing! How did you do that?", "L||You passed so many riders. Was there a plan?"], "iv_q_fall": ["L||I saw you go down. Are you okay?", "L||That looked like a hard fall. What happened?", "L||You got back up and kept going. What was in your head?"], "iv_q_battle": ["L||You and him went at it for so long. What was that like?", "L||That was quite a fight. Did you trust him in the corners?"], "iv_f_start": ["L||Tell me about your start. What did you see when the gate dropped?", "L||How was that first turn?", "L||How did you get off the line?"], "iv_f_pass": ["L||That pass! What were you thinking?", "L||Tell me about that move. Was it planned?", "L||You went up the inside there. Where did that come from?"], "iv_f_fall": ["L||Talk me through that crash. What did you feel?", "L||What went wrong in that corner?"], "iv_f_battle": ["L||You two swapped places so many times. Who was faster?"], "iv_f_last": ["L||Tell me about the last lap. How hard did you push?", "L||The last few laps were intense. What was going through your mind?"], "iv_f_fast": ["L||You set the fastest lap! Did you feel it?"], "iv_f_points": ["L||The points are important this year. How do you see the table?"], "iv_f_what": ["L||If you could change one thing about today, what would it be?", "L||What are you most proud of today?"], "iv_close": ["L|w|~{last},~ thank you. Go and celebrate with your crew.", "L|w|Thanks, ~{last}~. Get some rest, you earned it.", "L|n|~{last},~ thank you for talking to us. Better luck next time.", "L|w|~{last},~ thanks for your time. Enjoy the moment.", "L||All the best for the next round, ~{last}~.", "L||Take care of yourself, ~{last}~. Thank you.", "L|w|Thank you. Go and celebrate with your crew.", "L|w|Thanks. Get some rest, you earned it.", "L|n|Thank you for talking to us. Better luck next time.", "L|w|Thanks for your time. Enjoy the moment.", "L||All the best for the next round.", "L||Take care of yourself. Thank you."], "iv_go": ["L||Let's take a look at that moment.", "L||Let's go back and watch it.", "L||Here it is again."], "iv_back": ["L||Great stuff.", "L||And there's the moment."], "iv_out": ["L||Back to you in the booth.", "L||That's the word from the pits. Back to you."]}, LADYH={"handover": [["C", "Let's go down to Victoria in the pits. Victoria, who have you got?"], ["C", "Victoria is down there with the winner. Victoria, over to you."], ["A", "Victoria has been waiting by the fence. Victoria, what's the word?"], ["A", "We go down to the pits now, where Victoria has a rider with her."], ["C", "Victoria, it looks like you've caught somebody. Go ahead."], ["A", "Let's see who Victoria has found. Victoria?"]], "takeback": [["C", "Thank you, Victoria. Great stuff."], ["A", "Thanks, Victoria. Back to the booth."], ["C", "Well done, Victoria. That's the story from down there."], ["A", "Thank you, Victoria. We'll be right back."]]}, LADYR=["I bet!", "Oh, I can imagine.", "Tell me about it.", "I can only imagine.", "Wow!", "That sounds tough.", "That's great to hear.", "Really?", "I don't blame you.", "I'm sorry to hear that.", "Well, you earned it.", "That's incredible."];
function ladyHand(kind,o,seed){ var A=LADYH[kind]||[], best=null; A.forEach(function(r){ if(!okHas(o&&o.has,r[0],r[1])) return; var h=hashS(seed+"|"+r[1]), age=ageQ(r[1]); if(!best||age>best.age||(age===best.age&&h<best.h)) best={r:r,age:age,h:h}; }); if(!best) return null; if(KEPT){ (KEPT.asked||(KEPT.asked={}))[best.r[1]]=1; } return { who:best.r[0], text:best.r[1], units:[best.r[1]], key:kind, ev:null, ms:estMs(best.r[0],best.r[1]) }; }
function ladyInstall(){ var W=WD(); if(!W||!W.q||W.q.iv_open_L) return; W.q.iv_open_L=1; for(var k in LADYQ){ var A=W.q[k]||(W.q[k]=[]); LADYQ[k].forEach(function(l){ if(A.indexOf(l)<0) A.push(l); }); } }
function ladyOn(o){ ladyInstall(); if(!o||typeof o.has!=="function") return false; var n=0; for(var k in LADYQ){ if(!/^iv_(q_|f_|open|close)/.test(k)) continue; LADYQ[k].forEach(function(l){ var q=parseQ(l); if(!/\{last\}/.test(q.text)&&q.units.every(function(u){ return okHas(o.has,"L",u); })) n++; }); } return n>=24; }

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
  /* number 15B: what the sentences about the track and the way a pass was made may claim, and the man he was closing in on */
  m.stadium=!!(G&&(G.series==="sx"||G.series==="smx")); m.anyRut=false; m.anyWhoops=false; m.rough=false;
  tm.r.forEach(function(Q){ (Q.hold||[]).forEach(function(h){ var w=h[3]||""; if(w==="rut") m.anyRut=true; if(w==="whoops"||w==="swap") m.anyWhoops=true; if(w==="rut"||w==="whoops"||w==="swap"||w==="hot") m.rough=true; }); });
  m.rem=m.falls.some(function(f){ return !f.out; })&&!m.dnf;
  m.tries={ inside:{}, wide:{} }; try{ var RC=tm.rc; if(RC&&RC.L) RC.L.forEach(function(o){ if(o[1]!==seat||o[4]!==1) return; if(o[3]===3) m.tries.inside[o[2]]=1; else if(o[3]===5) m.tries.wide[o[2]]=1; }); }catch(e){}
  m.outBy=null; if(!m.dnf&&place>1&&pv&&pv.laps===row.laps&&!m.lp){ var gS=(row.t-pv.t)/1000, tA=lapT, gA=(T.progressAt(R,pv.s,tA)-T.progressAt(R,seat,tA))*p0;
    if(gS>0.15&&gS<3.5&&gA-gS>=1.0&&stateOf(R,pv.s,tA)==="run") m.outBy=pv.s; }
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
  var stClip=function(){ var t=Math.max(2200,Math.min(m.hsT||4500,9000)); return {k:"start",t0:Math.max(0,t-2400),t1:t+2000,tm:t,a:m.s,d:-1,place:m.lap1,gap:null,why:"",gen:1}; };
  var fin={k:"finish",t0:Math.max(0,m.tEnd-4500),t1:m.tEnd+1500,tm:m.tEnd,a:m.s,d:-1,place:m.place,gap:null,why:"",gen:1};
  var lateClip={k:"near",t0:m.tEnd-6000,t1:m.tEnd,tm:m.tEnd-2600,a:m.s,d:-1,place:m.place,gap:null,why:"",gen:1};
  var midP=m.passes&&m.passes.length?m.passes[Math.floor(m.passes.length/2)]:null;
  /* the start */
  if(m.hs&&m.lap1<=2) C.push({key:"s_hole",t:0,score:m.place<=3?72:44,clip:{k:"holeshot",t0:Math.max(0,(m.hsT||4500)-3500),t1:(m.hsT||4500)+1600,tm:m.hsT||4500,a:m.s,d:-1,place:1},grp:"start"});
  else if(m.lap1<=3) C.push({key:"s_top3",t:0,score:m.place<=5?30:22,clip:stClip(),grp:"start"});
  else if(m.lap1<=9) C.push({key:"s_mid",t:0,score:m.net>=4?48:18,clip:stClip(),grp:"start"});
  else C.push({key:"s_bad",t:0,score:m.net>=5?70:36,clip:stClip(),grp:"start"});
  /* the race */
  if(m.took) C.push({key:"took_lead",t:m.took.tm,score:86,clip:clipOf("lead",m.took),grp:"pass"});
  else if(m.bigPass) C.push({key:"pass",t:m.bigPass.tm,score:50+(6-m.bigPass.place)*3,clip:clipOf("pass",m.bigPass),grp:"pass"});
  if(m.net>=5&&!m.took) C.push({key:"climb",t:m.tEnd*0.5,score:74+Math.min(10,m.net),clip:midP?clipOf("pass",midP):null,grp:"pass"});
  if(m.lostPass&&m.lostPass.place<=5) C.push({key:"passed",t:m.lostPass.tm,score:36,clip:clipOf("pass",{tm:m.lostPass.tm,a:m.lostPass.a,d:m.lostPass.d,place:m.lostPass.place,t0:m.lostPass.t0,t1:m.lostPass.t1}),grp:"passed"});
  if(m.battle) C.push({key:"battle",t:m.battle.tm,score:62+Math.min(10,m.battle.laps),clip:{k:"near",t0:m.battle.tm-5000,t1:m.battle.tm+1500,tm:m.battle.tm,a:m.s,d:m.battle.w,place:m.place,gap:null,why:"",gen:1},grp:"battle"});
  if(m.alone) C.push({key:"alone",t:m.tEnd*0.5,score:24,clip:null,grp:"alone"});
  /* the falls: the worst (the one that cost the most places) tells */
  if(m.falls.length){ var f=null; m.falls.forEach(function(q){ if(!f||q.place<f.place||(q.place===f.place&&q.tm>f.tm)) f=q; });
    var key=FALLKEY[f.why]; if(key&&!f.out) C.push({key:key,t:f.tm,score:90-(f.place>10?20:0),clip:{k:"fall",t0:f.tm-4200,t1:f.tm+3800,tm:f.tm,a:m.s,d:f.o,place:f.place,why:f.why,gap:null},grp:"fall"}); }
  /* the end */
  if(m.lp) C.push({key:"l_pass",t:m.lp.tm,score:96,clip:clipOf("pass",m.lp),grp:"late"});
  else if(m.ll&&!m.dnf) C.push({key:"l_lost",t:m.ll.tm,score:70,clip:clipOf("pass",{tm:m.ll.tm,a:m.ll.a,d:m.ll.d,place:m.ll.place,t0:m.ll.t0,t1:m.ll.t1}),grp:"late"});
  else if(m.held) C.push({key:"l_held",t:m.tEnd-1500,score:m.place===1?68:60,clip:{k:"near",t0:m.tEnd-5200,t1:m.tEnd+1800,tm:m.tEnd,a:m.s,d:m.held.d,place:m.place,gap:m.held.gap,why:""},grp:"late"});
  else if(m.push>=2&&!m.dnf) C.push({key:"l_push",t:m.tEnd-4000,score:52,clip:lateClip,grp:"late"});
  if(m.outBy!=null&&!m.lp&&!m.ll) C.push({key:"l_out",t:m.tEnd-2500,score:58,clip:{k:"near",t0:m.tEnd-6000,t1:m.tEnd+1500,tm:m.tEnd,a:m.s,d:m.outBy,place:m.place,gap:m.ahead,why:""},grp:"late"});
  if(m.fast) C.push({key:"x_fast",t:m.tEnd,score:40,clip:lateClip,grp:"fast"});
  C.fin=m.dnf?null:fin;
  return C;
}
/* the follow-up question for a beat key */
var FOLLOW={s_hole:"f_start",s_top3:"f_start",s_mid:"f_start",s_bad:"f_start",took_lead:"f_pass",pass:"f_pass",climb:"q_climb",passed:"f_what",battle:"f_battle",alone:"f_more",fall_jump:"f_fall",fall_whoops:"f_fall",fall_rut:"f_fall",fall_turn:"f_fall",fall_contact:"f_fall",l_pass:"f_last",l_held:"f_last",l_lost:"f_what",l_push:"f_last",l_out:"f_last",x_fast:"f_fast"};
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
/* ---------------- the memory of the interviews (BRIEF-15B 4): its own small store beside the save, localStorage key bg_mxwar_iv, solo page and TV alike ----------------
   per voice (vn[v] = how many interviews that voice has given) which sentence was heard at which count; for the interviewer (n = interviews so far) which question; the second man of the last race.
   A sentence or question that was heard fewer than K.fresh interviews ago is not told again. */
var SK="bg_mxwar_iv", ST=null;
function store(){ if(ST) return ST; var s=null; try{ var raw=g.localStorage&&g.localStorage.getItem(SK); if(raw) s=JSON.parse(raw); }catch(e){ s=null; }
  if(!s||s.v!==1||!s.s||!s.q) s={ v:1, n:0, vn:{}, s:{}, q:{}, lq:"", sec:"" }; ST=s; return s; }
function persist(){ try{ if(g.localStorage&&ST) g.localStorage.setItem(SK,JSON.stringify(ST)); }catch(e){} }
function resetStore(){ ST={ v:1, n:0, vn:{}, s:{}, q:{}, lq:"", sec:"" }; persist(); return ST; }
K.fresh=14; K.freshQ=1e9;   /* a question wording is never asked again once heard (the CEO: never repeat ever); riders' sentences: not inside 40 interviews of their voice */
function sid(t){ return hashS(t).toString(36); }
function strip(t){ return String(t).replace(/^\s*\[[^\]]+\]\s*/,""); }
function f3(t){ return strip(t).toLowerCase().replace(/[^a-z' ]/g," ").trim().split(/\s+/).slice(0,3).join(" "); }
function okHas(has,role,u){ if(typeof has!=="function") return true; try{ return !!has(role,u); }catch(e){ return false; } }
function ageS(v,t){ var S=store(), a=S.s[v], l=a&&a[sid(t)]; return l==null?1e9:(S.vn[v]|0)-l; }
function ageQ(t){ var S=store(), l=S.q[sid(t)]; return l==null?1e9:S.n-l; }
/* one sentence of a voice for a key and a role (1 = answers, 2 = adds): never one heard in the last K.fresh interviews of that voice, none twice in this round, no first three words twice in this round; the longest unheard first */
/* number 15 (the lead): no line says he is fine when he was hurt or carried off, and no "nothing hurt" after a hold of more than 12 s: a man who went out, or lay a long time, is never "fine" in his own words */
var FINE=/\b(nothing hurt|not hurt|unhurt|no pain|i'?m (fine|okay|ok|all good|alright|good)|everything'?s fine|i'?m like, okay, bike'?s fine|walked away)\b/i;
function hurtOf(m){ if(m.dnf) return true; var f=m.falls||[]; for(var i=0;i<f.length;i++) if(f[i].out||(f[i].t1-f[i].tm)>12000) return true; return false; }
function pickSent(ctx,v,key,r,seed){
  var W=WD(), V=W&&W.voices&&W.voices[v], A=V&&V.s&&V.s[key], list=A&&A[r-1]; if(!list||!list.length) return null;
  var best=null, role="V"+v; list.forEach(function(t){ if(ctx.used[t]||ctx.f3[f3(t)]||!okHas(ctx.has,role,t)||(ctx.hurt&&FINE.test(t))) return; var age=ageS(v,t); if(age<K.fresh) return; var h=hashS(seed+"|"+t); if(!best||age>best.age||(age===best.age&&h<best.h)) best={t:t,age:age,h:h}; });
  return best?best.t:null; }
function useSent(ctx,t){ ctx.used[t]=1; ctx.f3[f3(t)]=1; }
function hasFresh(ctx,v,key,r){ var W=WD(), V=W&&W.voices&&W.voices[v], A=V&&V.s&&V.s[key], list=A&&A[r-1]; if(!list) return false; for(var i=0;i<list.length;i++){ var t=list[i]; if(!ctx.used[t]&&!ctx.f3[f3(t)]&&okHas(ctx.has,"V"+v,t)&&!(ctx.hurt&&FINE.test(t))&&ageS(v,t)>=K.fresh) return true; } return false; }
/* an answer: 1 to 3 whole sentences of his voice, put one after the other: the one that answers (role 1), the one that adds (role 2), and what the add-ons give */
function answer(G,key,v,o,seed,ctx,more){
  ctx=ctx||newCtx(o); var s1=pickSent(ctx,v,key,1,seed); if(!s1) return null; useSent(ctx,s1); var out=[s1], ks=[key], extra=more||{};
  if(extra.two!==false){ var s2=pickSent(ctx,v,key,2,seed+"|2"); if(s2){ useSent(ctx,s2); out.push(s2); ks.push(key); } }
  (extra.add||[]).forEach(function(a){ if(out.length>=3) return; var t=pickSent(ctx,v,a[0],a[1],seed+"|"+a[0]); if(t){ useSent(ctx,t); out.push(t); ks.push(a[0]); } });
  var text=out.map(strip).join(" "), role="V"+v;
  return { who:role, text:text, units:out, ks:ks, key:key, ev:null, ms:estMs(role,text) };
}
function newCtx(o){ return { used:{}, f3:{}, has:o&&o.has, qlast:store().lq||"", repeats:0, lady:ladyOn(o) }; }
function estMs(role,text){ var P=role.charAt(0)==="V"?K.rider:K.host; return Math.round(String(text).length/P.cps*1000+P.pause); }
function parseQ(line){ var p=line.split("|"), role=p[0], tags=p[1]?p[1].split(" "):[], text=p.slice(2).join("|"); return {role:role,tags:tags,text:text,units:text.split("~").map(function(u){ return u.trim(); })}; }
/* a question for the key: units with the rider's name ({last}) and the other man's ({other}) when they can be said; the one longest unheard; none of the type just asked */
function question(G,key,m,o,seed,wantRole,other,ctx){
  var W=WD(), L=W&&W.q&&W.q["iv_"+key]; if(!L) return null; ctx=ctx||newCtx(o); if(ctx.lady&&wantRole) wantRole="L"; var qrole=ctx.lady?"L":"C";
  var good=!m.dnf&&m.place<=3, un=nameUnit(G,m.id,o&&o.has,qrole), ou=other!=null&&KEPT&&KEPT.R.r[other]?nameUnit(G,KEPT.R.r[other].id,o&&o.has,qrole):null, best=null;
  L.forEach(function(l){ var q=parseQ(l); if(wantRole&&q.role!==wantRole) return; if(!ctx.lady&&q.role==='L') return; if(ctx.lady&&!wantRole&&q.role!=='L') return; if(q.tags.indexOf("w")>=0&&!good) return; if(q.tags.indexOf("n")>=0&&good) return;
    var usesL=/\{last\}/.test(q.text), usesO=/\{other\}/.test(q.text); if(usesL&&!un||usesO&&!ou) return;
    var ln=String(un||"").replace(/[,!]$/,""), lo=String(ou||"").replace(/[,!]$/,""), units=q.units.map(function(u){ return /^\{last\}[,!]?$/.test(u)?un:/^\{other\}[,!?]?$/.test(u)?ou:u.replace(/\{last\}/g,ln).replace(/\{other\}/g,lo); }).filter(Boolean);   /* (the name in the middle of a sentence too: the caption never shows the bare mark) */
    if(!units.every(function(u){ return okHas(o&&o.has,q.role,u); })) return;
    var text=units.join(" ").replace(/,?\s+([.,!?])/g,"$1"); if(KEPT&&KEPT.asked&&KEPT.asked[text]) return; var age=ageQ(text), h=hashS(seed+"|"+text); if(!best||age>best.age||(age===best.age&&h<best.h)) best={q:q,units:units,text:text,age:age,h:h}; });
  if(!best) return null; if(best.age<K.freshQ) return null;   /* never the same question again inside the window: the host asks something else, or nothing */   /* (only when the pool has no question that was not heard lately: counted, the proof shows how often) */ if(KEPT){ (KEPT.asked||(KEPT.asked={}))[best.text]=1; } return { who:best.q.role, text:best.text, units:best.units, key:key, ev:null, ms:estMs(best.q.role,best.text) };
}
/* what the add-on sentences are for a fact (all of them true by the memory's own tests) */
function addOns(m,key,tries){
  var a=[];
  if(/^fall_/.test(key)){ if(m.rem) a.push(["remount",2]); if(key==="fall_rut"&&m.anyRut) a.push(["t_ruts",1]); else if(key==="fall_whoops"&&m.stadium&&m.anyWhoops) a.push(["t_whoops",1]); else if(m.rough&&!m.stadium) a.push(["t_rough",1]); }
  else if(key==="took_lead"||key==="pass"||key==="l_pass"){ var q=key==="l_pass"?m.lp:key==="took_lead"?m.took:m.bigPass; if(q&&tries){ if(tries.inside[q.d]) a.push(["t_in",1]); else if(tries.wide[q.d]) a.push(["t_out",1]); } }
  else if(key==="battle"){ if(m.anyRut&&!m.stadium) a.push(["t_ruts",1]); else if(m.stadium&&m.anyWhoops) a.push(["t_whoops",1]); }
  return a;
}
/* the budget of a talk and who it is about */
var SCORE={ win:84, win_close:95, win_wire:90, win_back:92, p2:60, p3:56, p45:30, mid:20, back:15, dnf:88 };
var QWIN={ win:"q_win", win_close:"q_win_close", win_wire:"q_win_wire", win_back:"q_win_back", dnf:"q_dnf", p2:"q_p2", p3:"q_p3", p45:"q_p45", mid:"q_mid", back:"q_back" };
function otherOf(m,key,c){
  if(key==="took_lead"||key==="pass"||key==="l_pass") return c.clip?c.clip.d:null; if(key==="passed"||key==="l_lost") return c.clip?c.clip.a:null;
  if(key==="battle") return m.battle?m.battle.w:null; if(key==="l_held") return m.held?m.held.d:null; if(key==="l_out") return m.outBy; if(/^fall_contact$/.test(key)){ var f=null; m.falls.forEach(function(q){ if(q.o>=0&&!f) f=q; }); return f?f.o:null; } return null; }
function talk(G,m,voice,o,ctx){
  ctx=ctx||newCtx(o); ctx.hurt=hurtOf(m); var seed=(KEPT?KEPT.key:"")+"|"+m.id+"|"+(store().n|0), head=headline(m), Cs=candidates(m), tries=m.tries, win=!m.dnf&&m.place===1;
  /* the facts of his race that his voice can tell fresh: the result first of all candidates by score, then the others */
  var facts=[]; Cs.forEach(function(c){ var cl=c.clip; if(cl&&MX.Show&&MX.Show.wasShown&&MX.Show.wasShown(cl)){ if(cl.gen) cl=null; else return; }   /* (the post-race show has played this moment: not told twice; a footage-only clip just goes) */ if(hasFresh(ctx,voice,c.key,1)) facts.push({key:c.key,t:c.t,score:c.score,clip:cl,grp:c.grp,c:c,qk:FOLLOW[c.key]||"f_more",other:otherOf(m,c.key,c)}); });
  if(hasFresh(ctx,voice,head,1)) facts.push({key:head,t:0.5,score:SCORE[head]||20,clip:Cs.fin||null,grp:"res",c:{},qk:null,other:null,res:true});
  facts.sort(function(a,b){ return b.score-a.score; });
  var h0=hashS(seed+"|n"), want=3+((h0>>1)%3); if(KEPT&&KEPT.kind!=="main"&&!KEPT.fin&&!KEPT.roundDone) want=3+(h0&1);   /* a heat: one fresh question and its answer (the pool lasts a whole season) */
  var  chosen=[], used={}, i;
  facts.forEach(function(f){ if(chosen.length>=want||used[f.grp]) return; if(f.score<28&&chosen.length>=3) return; used[f.grp]=1; chosen.push(f); });
  if(!chosen.length&&facts.length) chosen.push(facts[0]);
  if(!chosen.length) return { steps:[], head:head, beats:[], ms:0, empty:true };
  /* the order: the strongest fact first, the rest as they happened or by their strength (it differs from interview to interview) */
  var first=chosen[0], rest=chosen.slice(1); if(h0&2) rest.sort(function(a,b){ return a.t-b.t; });
  chosen=[first].concat(rest);
  var LIM=o&&o.limit||(win?45000:42000); if(KEPT&&KEPT.kind!=="main"&&!KEPT.fin&&!KEPT.roundDone) LIM=Math.min(LIM,38000);   /* (a heat: the show and the talk together stay under a minute) */
  var steps=[], ms=0, prevQ=ctx.qlast, nA=0, kept=[];
  for(i=0;i<chosen.length;i++){
    var f=chosen[i], qk=f.res?(QWIN[head]||"q_win"):f.qk; if(f.key==="climb") qk="q_climb";
    if(qk===prevQ&&i>0) continue;   /* the same kind of question twice in a row: not told */
    var wr=(i>0&&(hashS(seed+"|who"+i)&3)===0)?"A":"C", q=question(G,qk,m,o,seed+"|q"+i,wr,f.other,ctx)||(wr==="A"?question(G,qk,m,o,seed+"|q"+i,"C",f.other,ctx):null)||(f.other!=null?question(G,qk,m,o,seed+"|q"+i+"x","C",null,ctx):null);
    if(!q) continue;   /* no fresh question for this fact: it is not told (an answer with no question would be odd) */
    var ans=answer(G,f.key,voice,o,seed+"|a"+f.key,ctx,{two:(chosen.length<=3&&(hashS(seed+"|t"+i)%3)!==0),add:addOns(m,f.key,tries)}); if(!ans) continue;
    if(ms+ans.ms+(q?q.ms:0)>LIM&&kept.length) break;
    if(q){ steps.push(q); ms+=q.ms; prevQ=qk; }
    if(f.clip){ ans.ev=f.clip; ans.beat=f.key; ans.cap=captionOf(G,m,f.c); }
    ans.beat=f.key; steps.push(ans); ms+=ans.ms; kept.push(f); }
  if(!steps.length) return { steps:[], head:head, beats:[], ms:0, empty:true };
  /* she listens too: once in a talk, before her next question, a word or two that fits what he just said (only words that are recorded; a sad story never gets a glad one) */
  if(ctx.lady){ for(var ri=1;ri<steps.length;ri++){ var sa=steps[ri-1], sq=steps[ri]; if(sa.who.charAt(0)!=="V"||sq.who.charAt(0)==="V"||sa.ms<4500||(hashS(seed+"|rx"+ri)&1)) continue;
    var k0=String((sa.ks&&sa.ks[0])||sa.beat||""), md=/^(fall|dnf|s_bad|back|passed|l_lost|l_held)/.test(k0)?2:/^(win|took_lead|c_win|p2|pass$|l_pass|climb|s_hole)/.test(k0)?1:0;
    var set=LADYR.filter(function(t){ var sad=/tough|sorry|blame/i.test(t), glad=/great|earned|incredible|Wow/i.test(t); return md===2?!glad:md===1?!sad:!sad&&!glad; });
    var rb=null; set.forEach(function(t){ if(!okHas(o&&o.has,"L",t)) return; var h=hashS(seed+"|"+t), age=ageQ(t); if(!rb||age>rb.age||(age===rb.age&&h<rb.h)) rb={t:t,h:h,age:age}; });
    if(rb){ var rs={ who:"L", text:rb.t, units:[rb.t], key:"react", ev:null, ms:estMs("L",rb.t) }; if(KEPT){ (KEPT.asked||(KEPT.asked={}))[rb.t]=1; } steps.splice(ri,0,rs); ms+=rs.ms; } break; } }
  /* his last word about THIS race, on the end of his last answer; then the host's closing words */
  var lastA=null; for(i=steps.length-1;i>=0;i--) if(steps[i].who.charAt(0)==="V"){ lastA=steps[i]; break; }
  if(lastA&&lastA.units.length<3){ var cw=pickSent(ctx,voice,win?"c_win":"c_race",2,seed+"|cw"); if(cw&&ms+estMs(lastA.who,strip(cw))<=LIM){ useSent(ctx,cw); lastA.units.push(cw); lastA.ks.push(win?"c_win":"c_race"); lastA.text+=" "+strip(cw); lastA.ms=estMs(lastA.who,lastA.text); ms+=estMs(lastA.who,strip(cw)); } }
  if(m.red&&(hashS(seed+"|pt")&1)===0){ var xp=pickSent(ctx,voice,"x_points",1,seed+"|xp"); if(xp&&lastA&&lastA.units.length<3&&ms+estMs(lastA.who,strip(xp))<=LIM){ useSent(ctx,xp); lastA.units.push(xp); lastA.ks.push("x_points"); lastA.text+=" "+strip(xp); lastA.ms=estMs(lastA.who,lastA.text); } }
  var cl=question(G,"close",m,o,seed+"|close","C",null,ctx); if(cl&&ms+cl.ms<=LIM+3500){ steps.push(cl); prevQ="close"; ms+=cl.ms; }
  ctx.qlast=prevQ;
  var op=question(G,"open",m,o,seed+"|open","C",null,ctx); if(op&&ms+op.ms<=LIM+5000){ steps.unshift(op); ms+=op.ms; }   /* (E3: a real show opens with the reporter: "the winner is with us, ...") */
  return { steps:steps, head:head, beats:kept.map(function(f){ return f.key; }), ms:ms };
}
function captionOf(G,m,c){
  var cl=c.clip; if(!cl) return ""; var o=cl.d>=0&&KEPT&&KEPT.R.r[cl.d]?nm(G,KEPT.R.r[cl.d].id):"", lap=KEPT?Math.floor(TM().progressAt(KEPT.R,m.s,cl.tm))+1:0;
  switch(c.key){ case "s_hole": return "The holeshot"; case "took_lead": return "Lap "+lap+": takes the lead"+(o?" from "+o:""); case "pass": return "Lap "+lap+": passes "+(o||"for "+ord(c.clip.place)); case "passed": return "Lap "+lap+": passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):"");
    case "l_pass": return "The last lap: the pass"+(o?" on "+o:""); case "l_lost": return "The last lap: passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):""); case "l_held": return "To the line"; default: return /^fall_/.test(c.key)?"Lap "+lap+": goes down":"Lap "+lap; }
}

/* ---------------- who is interviewed ---------------- */
function teamOf(G,id){ var R=G.riders&&G.riders[id]; return R?(R.bike||R.team||""):""; }
function plan(G,o){
  o=o||{}; var Kp=KEPT; if(!Kp) return []; if(Kp.plans&&!o.fresh) return Kp.plans; Kp.asked={};
  var R=Kp.R, out=[], S=store(), ctx=newCtx(o);
  try{
    var T=TM(), rows=T.standings(R), winner=rows[0].s;
    var seats=[winner], pickScore=[];
    /* a rider with a story of THIS race: a person at home first of all, then the fall that was got up from, the great climb, the pass in the last lap, the close fight at the front; never the same second man two races in a row (but the person at home) */
    for(var i=0;i<rows.length&&i<R.n;i++){ var s=rows[i].s; if(s===winner) continue; var m=memory(G,s); if(!m) continue;
      var sc=0; if(m.human) sc+=100; if(m.falls.length&&!m.falls.every(function(f){ return f.out; })&&m.place<=12) sc+=40+(13-m.place); if(m.net>=7) sc+=45+m.net; if(m.place<=3) sc+=20; if(m.held&&m.place<=5) sc+=25; if(m.lp) sc+=30; if(m.outBy!=null) sc+=18; if(m.red) sc+=15; if(m.tries&&m.place<=8&&(Object.keys(m.tries.inside).length||Object.keys(m.tries.wide).length)) sc+=8;
      if(!m.human&&S.sec&&S.sec===m.id) sc-=500;
      pickScore.push({s:s,sc:sc}); }
    pickScore.sort(function(a,b){ return b.sc-a.sc; });
    if(pickScore.length&&pickScore[0].sc>=50) seats.push(pickScore[0].s);
    if(!o.two&&seats.length>1&&!(G.humans||[]).length&&(hashS((Kp.key||"")+"|two"+(S.n|0))&3)!==0) seats.pop();   /* the second interview is not every time: three races in four */
    if(!o.two&&!(G.humans||[]).length&&Kp.kind!=="main"&&!Kp.fin&&!Kp.roundDone&&seats.length>1) seats.length=1;   /* a heat or an early moto: the winner only */
    var usedV={};
    seats.forEach(function(s,si){
      var m=memory(G,s); if(!m) return; var v=voiceOf(m.id,G), W=WD(), VL=voicesFor(m.id,G), vq=0; while(usedV[v]&&++vq<VL.length) v=VL[(VL.indexOf(v)+1)%VL.length]; usedV[v]=1;   /* (two men in one show: two voices, each inside his own accent) */
      var t=talk(G,m,v,o,ctx); if(!t.steps.length) return;
      var tag=m.dnf?"Out of the race":m.place===1?(Kp.kind==="main"||Kp.fin?"Race winner":"Winner"):ord(m.place)+" place";
      if(m.falls.length&&!m.dnf&&m.place!==1) tag+=", fell and got back up";
      var rr=R.r[s], P=G.riders[rr.id];
      out.push({ seat:s, id:rr.id, name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), voice:v, rate:rateOf(m.id), voiceName:W&&W.voices?W.voices[v].n:"", why:t.head, beats:t.beats, tag:tag, human:!!m.human,
        lt:{ name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), tag:tag }, steps:t.steps, ms:t.ms, second:si>0, repeats:0 }); });
    var lp=out[out.length-1]; if(lp){ var lm=memory(G,lp.seat), so=lm?question(G,"out",lm,o,(Kp.key||"")+"|out",null,null,ctx):null; if(so){ lp.steps.push(so); lp.ms+=so.ms; } }
    if(ctx.lady&&out.length){ var hv=ladyHand("handover",o,(Kp.key||"")+"|hv"), tb=ladyHand("takeback",o,(Kp.key||"")+"|tb"); if(hv){ out[0].steps.unshift(hv); out[0].ms+=hv.ms; } if(tb){ lp.steps.push(tb); lp.ms+=tb.ms; } out.forEach(function(p){ p.lady=true; }); }   /* (E3: and signs off to the booth) */
    out.repeats=ctx.repeats;
  }catch(e){ Kp.err=String(e&&e.message||e); out=[]; }
  Kp.plans=out; return out;
}
/* the interviews were SHOWN (or begun): the sentences and questions are marked heard, once. The UI calls it when a plan starts; the next plan then avoids them (BRIEF-15B 4). */
function heard(plans){
  if(!plans||plans.heard) return; plans.heard=true; var S=store();
  plans.forEach(function(p){ var v=p.voice; S.vn[v]=(S.vn[v]|0)+1; var a=S.s[v]||(S.s[v]={}); S.n++;
    p.steps.forEach(function(st){ if(st.who.charAt(0)==="V") st.units.forEach(function(u){ a[sid(u)]=S.vn[v]; }); else S.q[sid(st.text)]=S.n; });
    if(p.second) S.sec=p.id; });
  var last=plans.length&&plans[plans.length-1].steps; if(last){ for(var i=last.length-1;i>=0;i--) if(last[i].key){ S.lq=last[i].key; break; } }
  /* the store stays small: the sentences and questions older than 400 interviews are forgotten */
  Object.keys(S.s).forEach(function(v){ var a=S.s[v], lim=(S.vn[v]|0)-400; Object.keys(a).forEach(function(k){ if(a[k]<lim) delete a[k]; }); }); Object.keys(S.q).forEach(function(k){ if(S.q[k]<S.n-100000) delete S.q[k]; });
  persist(); }

MX.Interviews={ ladyName:function(){ return LADY_NAME; }, rateOf:rateOf, ladyOn:ladyOn, ladyReact:function(o,seed){ var A=LADYR, b=null; A.forEach(function(t){ if(!okHas(o&&o.has,"L",t)) return; var h=hashS(seed+"|"+t); if(!b||h<b.h) b={t:t,h:h}; }); return b?b.t:null; }, heard:heard, resetStore:resetStore, store:store, prepare:prepare, keep:keep, last:last, forget:forget, wanted:wanted, plan:plan, memory:memory, talk:talk, voiceOf:voiceOf, voicesFor:voicesFor, headline:headline, candidates:candidates, question:question, answer:answer, K:K, hashS:hashS };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Interviews;
})(typeof window!=="undefined"?window:globalThis);
