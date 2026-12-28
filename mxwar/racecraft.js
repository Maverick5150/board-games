/* MOTOCROSS WAR — RACECRAFT AND THE FORM OF THE DAY (MXWar.Craft; numbers 39 and 18 of his list). Pure, no DOM, ES5. Node: module.exports = MXWar.Craft; browser: window.MXWar.Craft (before a race is made; beat.js,
   quali.js and season.js find it lazily: a page without this file rides as before).
   The CEO, 2026-12-26: "a smart rider will be patient, and wait for his move, and then boom, make his move. Wait for like a mistake or something ... the guy whose spot he just gave up, he's trying to get that spot back ...
   a lot of the times it's right at the end of the race ... You never know who's gonna win." "There's a chance that you're gonna crash ... that's what keeps the riders hesitant." "You never know how a rider is riding that day.
   That's the purpose of the qualifying."
   THE MARK: tm.rc, set when a race is made (season.js startRace -> info.rc -> beat.js init). A race saved before has none and rides exactly as it did (beat.js fewRide).
   THE DAY (day): once per rider and round, from the season's own seed: steady, sharp, flat, off, sore after last week's hard fall ...: a share of a lap for the whole round, about +-0.6 % for most and up to 1.5 %; the qualifying
   times have it in them (quali.js keeps it in Q.dy) and so has every race of the round. What is behind it is never told: these are real men's names; the words may say what is SEEN ("does not look like himself").
   THE HEAD (brain): four numbers per rider from his name (the same man is the same man every season): patience, daring, a cool head, skill (his real strength counts half).
   THE RIDE (ride; in place of beat.js fewRide): he catches a man, sits 0.2 to 0.7 s behind him and looks (R.sk), from two turns to two laps, the hothead short, the old fox long, a much quicker man shorter; the man in front makes a
   mistake now and then, more with a wheel beside him (R.mk): there it comes, in the same turn. Or he runs out of patience and chooses a KIND of try for the ground ahead: hard through the whoops, more gas over the big jump, the gas on
   the straight, the cut inside (R.at). Every try is decided when it starts: made, a near miss (he drops back and waits again) or, seldom, a fall, and that fall is one of the falls the race had planned anyway (tm.fp): trying hard
   moves a fall to the man who tried, it does not add one. Who has been passed wants it back at once (R.an): about one move in three is answered, and one or two fights a race go back and forth. Two laps to go: no more waiting.
   RACE REALISM, SECOND PASS (tm.rc.r2 = 1, set by info() for every race made from now on; season option G.o.r2 "on" for a new season; a race or season saved before has neither and rides exactly as it did):
   HOW A RACE ENDS (planEnd, holdLead): every race draws a margin it is going to end with from the series' real spread (K.fm: a photo finish, one to three seconds, three to eight, a clear win, now and then a runaway); the man in front
   does not let the gap grow far past it (he eases) and in the last laps holds it (he pushes when it is smaller), the men behind push in the last laps the less the more clear the finish is going to be (K.pm); the man who has just lost the lead
   strikes back less often (K.leadAns). HOW IT STARTS (startOrder, holeshot): who is first into turn 1 and in what order the field gets there is luck, the form of the day, the gate pick, his start and the card of the gate's hand (K.st).
   THE GATE PICK OF A SECOND MOTO is the first moto's finish (gateOrder, season.js startRace). Qualifying has more luck (quali.js K.q2) and a person's rider takes the computer skill (season.js RT.sk): Easy a front runner, Hard a mid-pack man.
   All of it by stable hashes of the race's own seed (never Math.random, never G.rs): the TV, a phone and a replay agree. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Craft) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function BT(){ return MX.Beat||req("./beat.js"); }
function CZ(){ return MX.Causes||req("./causes.js"); }
function CO(){ return MX.Course||req("./course.js"); }
function QL(){ return MX.Quali||req("./quali.js"); }
var U=100000;
var KIND=["whoops","triple","gas","inside","under","wide","outside"];   /* the kinds of a try: ... , under = the answer in the same turn, wide = he takes what the other man's mistake gives him */
var K={
  see:1.7, gap:[0.20,0.50], gs:{sx:0.85,smx:0.85,mx:1.15},          /* he stalks inside see x his following gap; the gap (s): from, and how much more, his own, changing every two laps */
  pat:[6,2.6], fast:200, first:[2,8], endP:0.40, hld:0.06,                   /* patience: hands at least, laps at most; shorter the quicker he is; on lap 1 hands; in the last two laps this share of what is left */
  mis:0.0032, misF:0.0008, misE:1.5, misT:[0.055,0.055],            /* a mistake a hand: with a man on his wheel / alone; in the last two laps; how much of his pace it costs for two hands */
  p0:0.42, pd:15, ps:0.30, pMis:0.27, pAns:0.04, pEnd:0.13,        /* a try is made: at equal pace, per share he is quicker, per skill, after a mistake, an answer, at the end */
  risk:{whoops:0.10,triple:0.10,gas:0.03,inside:0.09,under:0.05,wide:0.01,outside:0.035}, riskE:1.7, two:0.25,   /* a try that is not made ends in a fall; more at the end; both go down */
  go:0.065, give:0.045, near:0.05, up:0.03, dn:0.045, ATN:9, cool:[0.6,1.2], slow:-0.0015,   /* the pace of the move, what the other man loses of his, what a near miss costs, how quickly it comes and goes a hand, the longest move (hands), laps until he starts again; a man who is slower than that (share of a lap) sits and hopes for a mistake, he does not try */
  leadAns:0.25,                                                      /* (race realism, second pass) the man who has just lost the lead strikes back this much as often as one further back: the lead changes hands about as often as the real ones do */
  ans:[0.55,0.40], ansE:0.15, duel:0.88, duels:2, chain:5,          /* who is passed answers: at least, by his daring, at the end; the one or two fights a race that go on and on, how many changes at most */
  push:[0.008,4.5,3.1], dfw:1.12,                                   /* the last laps: who has a man within so many seconds ahead finds this much more, from so many laps to go on (the most when he is close); the day counts this much more against the luck of the hands */
  leadRL:{sx:[4.5,0.004,0.012],smx:[4.5,0.004,0.012],mx:[8,0.003,0.012]},   /* audit (a race of real lap times, tm.rl): a real leader pulls a clear lead out (a Supercross main is won by 3 to 6 s, a moto by 5 to 15), he does not ease at 1.4 s: that made nearly half of the finishes a photo finish */
  lead:{sx:[1.4,0.006,0.016],smx:[1.4,0.006,0.016],mx:[2.4,0.004,0.016]},   /* the leader manages his lead: from so many seconds on, this much of his pace a second, at most */
  out:{w:1.5,pc:0.05,ps:0.04,gv:-0.02,door:[2.2,0.25]}, ins:{gv:0.03,door:[0.35,1.5],dive:0.6,pAns:0.18,gvA:-0.02,under:0.7},   /* number 16: outside (7th kind): the weight of its option, its better odds by cool head / skill, what it gives on the exit, the man ahead on the inside (x) or the outside (x); inside: slower out, the man ahead's door, the hothead, the answer after it, his better exit, how often it is "under" */
  ln:{vin:80,vout:85,sc:0.0,jit:0.5,keep:0.3},   /* the lines: what a lap gains (1/100000) on a tight flat turn on the inside, on a long berm turn outside; how much he keeps his favourite, how much it is chosen anew every lap */
  best:260, trip:0.4,                                                         /* how much what worked and what went wrong last time changes his choice */
  /* race realism, second pass (tm.rc.r2, races made from now on): HOW A RACE ENDS and HOW IT STARTS */
  fm:{ sx:[[0.08,0.2,0.8],[0.36,1.2,3.2],[0.72,3.2,7.5],[0.88,7.5,12],[1,12,24]], smx:[[0.08,0.2,0.8],[0.36,1.2,3.2],[0.72,3.2,7.5],[0.88,7.5,12],[1,12,24]], mx:[[0.08,0.2,0.8],[0.30,0.8,3],[0.68,3,8],[0.90,8,14],[1,14,24]] },   /* the margin a race is going to end with, in seconds: [cumulative share, from, to]; photo finish, close, usual, clear, a runaway */
  pm:[1,0.8,0.45,0.2,0],   /* how hard the men behind push in the last laps, by how the race is going to end (a photo finish: all of it, a runaway: none) */
  fmK:{ late:4, loose:0.4, eK:0.006, eMax:0.025, uK:0.006, uLate:0.012, uEarly:0.018, form:2.5 },   /* the leader's hand on it: the last laps it is held (from so many laps to go), how much looser the early laps are (s a lap), how strongly he eases / pushes per second, the most (a share of his pace), the best form of the day only runs away early */
  st:{ sx:{ noise:0.95, form:0.20, gate:0.12, skill:0.10, card:0.10 }, smx:{ noise:1.15, form:0.15, gate:0.06, skill:0.08, card:0.08 }, mx:{ noise:1.1, form:0.18, gate:0.06, skill:0.08, card:0.08 } }   /* the start: the share luck / the form of the day / the gate pick / the start skill / the card of the gate's hand have in who is first into turn 1 */
};
function tune(o){ for(var k in o) K[k]=o[k]; }

/* ---------------- the head ---------------- */
function low(s){ return String(s||"").toLowerCase(); }
function brain(name,rt){ var Q=QL(), h=Q?Q.hs(low(name)):0, u=function(i){ return Q?Q.hu(h,i,7,461):0.5; }, r=rt==null?0.5:rt;
  return [Math.round(100*u(1)),Math.round(100*u(2)),Math.round(100*(0.55*u(3)+0.45*r)),Math.round(100*(0.5*u(4)+0.5*r))]; }   /* [patience, daring, cool head, skill] 0..100 */

/* number 19, round 2: how he rides (styles.js, the same numbers the picture takes) tilts his head: a hard, loose man dares more and keeps a cooler head less, so he tries more passes and falls more; a smooth man keeps
   a cool head and a steady hand, so at the end of a race he is the one who does not lose it. Zero in the mean (traits are taken from 0.5), 12 points at most; only a season made with o.rstyle "on" (a season saved before has no key and rides as it did) */
function tilt(G,id,b){
  if(!G||!G.o||G.o.rstyle!=="on") return b; var S=MX.Styles||(typeof require==="function"?(function(){ try{ return require("./styles.js"); }catch(e){ return null; } })():null); if(!S) return b;
  var T=S.traits(G.riders[id].name,G.sty&&G.sty[G.riders[id].name],G.year), w=T.ag-0.5, sm=T.sm-0.5, cl=function(x){ return x<0?0:x>100?100:Math.round(x); };
  var k=0.5;   /* (round 3: half of the first tilt: over 50 seasons of 17 rounds no rider's average place moved by more than the noise between two sets of seeds, 1.0) */
  return [b[0],cl(b[1]+k*(24*w*0.5+12*(0.5-sm)*0.5)-3*k),cl(b[2]+k*(16*sm-8*w)-k),cl(b[3]+k*10*sm-k)];   /* (the offsets keep the mean at zero over 200 names: +3.2, +0.9, +0.8 before) */
}

/* ---------------- the day ---------------- */
/* [the share of a lap in 1/100000 (+ = slower), how he is: 0 steady 1 on fire 2 sharp 3 flat 4 off 5 sore 6 far from himself]: a model's number, never shown and never named */
function day(G,id){
  var Q=QL(); if(!Q) return [0,0]; var sd=Q.seedOf(G), ri=G.ri, h=Q.hs(id), u=Q.hu(sd,ri,h,451), v=Q.hu(sd,ri,h,452), x=0, st=0, m=G.cft&&G.cft[id];
  if(m&&m.f===ri-1&&Q.hu(sd,ri,h,453)<0.6){ st=5; x=350+700*v; }
  else if(u<0.06){ st=1; x=-(650+650*v); } else if(u<0.24){ st=2; x=-(250+350*v); } else if(u<0.72){ x=400*v-200; } else if(u<0.88){ st=3; x=250+350*v; } else if(u<0.95){ st=4; x=600+400*v; } else { st=6; x=1000+500*v; }
  try{ var T=Q.track(G,id); if(T&&T.place===1) x-=150; }catch(e){}   /* (he has won here: a good place) */
  if(m&&m.h&&m.h[(G.cal[ri]||{}).venue||"?"]) x+=150;                /* (he went down hard here before) */
  return [Math.round(x<-1400?-1400:x>1500?1500:x),st];
}
/* what the race needs of the riders on this gate (season.js startRace). A round whose qualifying was built before the update: its times do not show a day, so there is none */
function info(G,ids,rts,tin){
  var q=G.ql&&G.ql[G.ri], d=ids.map(function(id){ return (q&&q.rows?(q.dy&&q.dy[id]||[0,0]):day(G,id)).slice(); });
  if(!q||!q.rows||q.dy) rts.map(function(x,i){ return i; }).sort(function(a,b){ return ((rts[b]||0)-(rts[a]||0))||(a-b); }).forEach(function(i,k){ d[i][0]+=Math.round(K.best*(2*k/Math.max(1,ids.length-1)-1)); });   /* (the best stay the best, a little: with all the rest left open) */
  return { r2:G.o&&G.o.r2==="on"?1:0, tn:tin&&tin.tn&&tin.tn.length?tin.tn:null, day:d, br:ids.map(function(id,i){ return tilt(G,id,brain(G.riders[id].name,rts[i])); }), me:ids.map(function(id){ var m=G.cft&&G.cft[id]; return m?[m.w|0,m.x|0]:[0,0]; }) };
}
function init(G,x){ var n=G.n; if(!x||!x.day||x.day.length!==n) return;
  G.tm.P.DFW=Math.min(0.95,G.tm.P.DFW*K.dfw); var v2=x.tn&&x.tn.length>0; G.tm.rc={ v:v2?2:1, day:x.day.map(function(d){ return d[0]|0; }), st:x.day.map(function(d){ return d[1]|0; }), b:x.br, me:x.me, w:x.br.map(function(){ return [0,0]; }), du:[], n:{t:0,m:0,f:0,w:0,a:0,am:0,e:0,o:0,om:0,i:0,im:0,u:0,um:0}, L:[] }; if(v2) G.tm.rc.T=x.tn; if(x.r2){ G.tm.rc.r2=1; planEnd(G); } }   /* (number 16: v 2 = the new races: the choice of the line counts; tn = the turns of the course as the model counts them) */
/* ---------------- race realism, second pass (tm.rc.r2) ---------------- */
/* HOW THIS RACE IS GOING TO END (a margin, not a result): drawn from the race's own seed by the series' real spread: a photo finish now and then, most often one to eight seconds, sometimes a runaway. Who it is that leads and who wins stays the
   race's own business: the leader's hand on his pace (ride) only keeps the gap near it in the last laps, and he does not let it grow far past it early on */
function planEnd(G){ var C=G.tm.rc, B=BT(), T=K.fm[G.tm.ser]||K.fm.sx, u=B.hu(G.cs,7,7,601), v=B.hu(G.cs,7,8,601), i=0; while(i<T.length-1&&u>=T[i][0]) i++; C.fm=Math.round((T[i][1]+(T[i][2]-T[i][1])*v)*10)/10; C.fc=i; }
/* the leader's pace for this hand as a share of it (+ = faster): null = leave him alone. lf = laps to go, gap = the seconds to the man behind, df = his place in the day's form (0 best .. 1) */
function holdLead(C,lf,gap,df,LD){ var F=K.fmK, fm=C.fm, thr=fm+Math.max(0,lf-F.late)*F.loose, w;
  if(gap>thr) return -Math.min(F.eMax,(gap-thr)*F.eK);
  if(lf<F.late&&gap<fm) return Math.min(F.uLate*(1-0.5*df),(fm-gap)*F.uK);
  if(fm>8&&gap<fm*(1-lf/(lf+14))){ w=1-F.form*df; return w>0?Math.min(F.uEarly*w,(fm-gap)*F.uK*0.5):0; }
  return 0; }
/* WHO IS FIRST INTO TURN 1 and in what order the field reaches it: a mix of luck, the form of the day, the pick of the gate (the best qualifier picked first), his start and the card of the gate's hand. The best of the day are mostly at the front, a good
   gate helps, and a long shot now and then gets it (race.js: the holeshot, beat.js: the order at turn 1) */
function startOrder(G,seats,hsw){ var tm=G.tm, C=tm&&tm.rc, B=BT(), n=G.n, S=K.st[tm&&tm.ser]||K.st.sx; if(!C||!C.r2) return null;
  var sc={}; seats.forEach(function(s){ var df=tm.r[s].df||0, br=C.b[s]||[50,50,50,50], cv=0; sc[s]=S.noise*B.hu(G.cs,s,9,611)+S.form*(1-df)+S.gate*(1-s/Math.max(1,n-1))+S.skill*br[3]/100+(s===hsw?S.card:0); });
  return seats.slice().sort(function(a,b){ return (sc[b]-sc[a])||(a-b); }); }
function holeshot(G,w){ var tm=G.tm, C=tm&&tm.rc; if(!C||!C.r2) return w; var seats=[]; for(var s=0;s<G.n;s++) seats.push(s); var o=startOrder(G,seats,w); return o?o[0]:w; }

/* THE GATE PICK OF THE SECOND MOTO (and of a later main of a night): the order of the one before, as the real rule has it; a rider who is not in that result keeps the place he had */
function gateOrder(G,RG,r,ent){ if(!r||!(r.st<0)||!(r.i>0)||!ent) return null; var pv=null, k; for(k=0;k<RG.races.length;k++){ var q=RG.races[k]; if(q.st<0&&q.i===r.i-1&&q.res) pv=q; } if(!pv) return null;
  var out=[], u={}; pv.res.forEach(function(id){ if(ent.indexOf(id)>=0&&!u[id]){ u[id]=1; out.push(id); } }); ent.forEach(function(id){ if(!u[id]){ u[id]=1; out.push(id); } }); return out.length===ent.length?out:null; }
/* after the race: what he takes with him to the next one (what worked, what put him down, a hard fall) */
function after(G,R){ var tm=R&&R.tm, C=tm&&tm.rc; if(!C) return; var M=G.cft||(G.cft={}), v=(G.cal[G.ri]||{}).venue||"?";
  tm.r.forEach(function(Rm,s){ var id=R.r[s].id, w=C.w[s], hard=(Rm.dnf&&Rm.dnf.why==="crash")||Rm.hold.some(function(h){ return h[1]-h[0]>1000*tm.P.FH[2]; }); if(!w[0]&&!w[1]&&!hard) return;
    var m=M[id]||(M[id]={}); if(w[0]) m.w=w[0]; if(w[1]) m.x=w[1]; if(hard){ m.f=G.ri; (m.h||(m.h={}))[v]=1; } }); }


/* ---------------- number 16: the turns and the line through them ---------------- */
function sst(a,b,x){ var t=(x-a)/(b-a); t=t<0?0:t>1?1:t; return t*t*(3-2*t); }
/* the turns of a built course (Course.build), in the order r3d-lines.js finds them (the view uses this very list): [{a, b, k, len, sg, R, turn, apex, hw, bank, pre, nx, ua, ub}]
   a, b = metres of the lap (start, end), len = metres, k = 1/R (tightness), R = radius at the tightest (m), sg = +1/-1 the side, turn = the angle (rad), apex = where its tightest part is (0..1), hw = half width, bank = the berm (m),
   pre / nx = metres to the last touch before it / to the next jump's foot; ua, ub = the same place as the model counts it (share of a lap's TIME in 1/100000; ub > ua, past 100000 when the turn crosses the line) */
function turns(C){ var Co=CO(), T=[]; if(!Co||!C||!C.k||!(C.N>0)) return T; var N=C.N, ds=C.ds, L=C.L, q=function(i){ return ((i%N)+N)%N; }, i0=0, a, b, e;
  while(i0<N&&Math.abs(C.k[i0])>1/30) i0++; if(i0>=N) return T;
  for(a=0;a<N;a++){ var k0=C.k[q(i0+a)]; if(Math.abs(k0)<=1/30) continue; var sg=k0>0?1:-1, gap=0, turn=0, kM=0, m=0, mw=0, bk=0; e=a;
    for(b=a;b<a+N;b++){ var k=C.k[q(i0+b)]*sg; if(k>1/30){ e=b; gap=0; } else if(k<-1/30||(gap+=ds)>3) break; var w=Math.max(0,k); turn+=w*ds; m+=w*(b-a)*ds; mw+=w; if(k>kM) kM=k; bk=Math.max(bk,C.bank[q(i0+b)]); }
    if(turn>0.35){ var s0=q(i0+a)*ds, len=(e-a)*ds, K={a:s0,b:Co.wrap(C,s0+len),len:len,sg:sg,turn:turn,R:1/kM,k:kM,apex:mw>0?m/mw/Math.max(1,len):0.5,hw:C.hw[q(i0+((a+e)>>1))],bank:bk,pre:60,nx:60};
      if(C.Tlap>0&&Co.tAt){ K.ua=Math.round(Co.tAt(C,K.a)/C.Tlap*U); K.ub=Math.round(Co.tAt(C,K.b)/C.Tlap*U); if(K.ub<K.ua) K.ub+=U; } T.push(K); }
    a=e; }
  T.forEach(function(K){ (C.arcs||[]).forEach(function(A){ var u=Co.wrap(C,K.a-A.b); if(u<K.pre&&u<L/2) K.pre=u;
    var f=0; while(f<9&&C.F[q(Math.round((A.a-f)/ds))]>0.08) f+=0.5; var d=Co.wrap(C,A.a-Math.max(3,f)-4.5-K.b+8)-8; if(d<K.nx) K.nx=d; }); });
  return T; }
/* what the race keeps of the turns (tm.rc.T; small numbers, saved with the race) */
function turnsU(C){ return turns(C).filter(function(K){ return K.ua!=null; }).map(function(K,i){ return { i:i, ua:K.ua, ub:K.ub, R:Math.round(K.R*10)/10, tn:Math.round(K.turn*100)/100, bk:Math.round(K.bank*100)/100, len:Math.round(K.len), sg:K.sg, ap:Math.round(K.apex*100)/100 }; }); }
/* the turn the model's place x (units, laps x U) is in or just before (within pre units), else -1 */
function turnAt(C,x,pre){ var T=C&&C.T; if(!T) return -1; var u=((x%U)+U)%U, j, K; pre=pre||0; for(j=0;j<T.length;j++){ K=T[j]; if((u>=K.ua-pre&&u<=K.ub)||(K.ub>U&&u+U>=K.ua-pre&&u+U<=K.ub)) return j; } return -1; }
function shape(K){ var tight=1-sst(11,26,K.R), long=sst(1.1,2.2,K.tn), berm=sst(0.15,0.9,K.bk); return [tight,long,berm]; }
/* what each way is worth to a rider alone in this turn, in 1/100000 of a lap (+ = gains), [outside, middle, inside]: tight and flat: the inside is quicker; long with a berm: the outside; the middle is the zero */
function wayValues(K){ var s=shape(K), t=s[0], l=s[1], b=s[2], ln=K_ln();
  return [ Math.round(ln.vout*l*b*(1-0.5*t)-35*t*(1-b)-6), 0, Math.round(ln.vin*t*(1-b)-34*l*b*(1-0.4*t)-6) ]; }
function K_ln(){ return K.ln; }
/* THE LINE of a rider alone in a turn: [way, share] (way -1 outside, 0 middle, 1 inside; share = what the lap gains (+) or costs (-) of its time, in 1/100000; zero on the average of a rider's choices). A pure function of the race's seed, his head,
   the turn's shape and the lap (most laps he keeps his favourite, now and then he chooses anew): the same for the TV, a phone and a replay. G = the race (G.tm.rc.T) or the record tm.rc itself; seat = rider; lap = lap number (1 = the first); turn = index in Craft.turns(C) */
function lineP(G,seat,lap,turn,way){ var C=G&&(G.tm?G.tm.rc:G.rc||G), K=C&&C.T&&C.T[turn]; if(!K||!C.b) return [0,0];
  var hu=BT().hu, cs=G.cs!=null?G.cs:(G.tm&&G.tm.cs)||0, br=C.b[seat]||[50,50,50,50], dar=br[1]/100, cool=br[2]/100, sk=br[3]/100, v=wayValues(K), beta=0.7+1.6*sk, jn=K_ln().jit, sc=seat*131+turn, p=[0,0,0], z=0, i;
  var pref=[ 1.0*(cool-0.5)+jn*(hu(cs,sc,7,501)-0.5), 0.35+jn*(hu(cs,sc,8,501)-0.5), 1.0*(dar-0.5)+jn*(hu(cs,sc,9,501)-0.5) ];
  for(i=0;i<3;i++){ p[i]=Math.exp(beta*v[i]/50+pref[i]); z+=p[i]; } for(i=0;i<3;i++) p[i]/=z;
  var fresh=hu(cs,sc,lap|0,503)<K_ln().keep, u=fresh?hu(cs,sc,lap|0,502):hu(cs,sc,7,502), w=u<p[0]?0:u<p[0]+p[1]?1:2, mean=p[0]*v[0]+p[1]*v[1]+p[2]*v[2], g=way!=null?way+1:w;
  return [g-1, Math.round((v[g]-mean)*(0.6+0.8*sk))]; }
function line(G,seat,lap,turn){ return lineP(G,seat,lap,turn,null); }

/* ---------------- the ground ahead ---------------- */
/* the places of the course in [x0, x1] (units): [[mask, start, end, rest from, rest to] ...] */
function ahead(tm,x0,x1){ var hz=tm.hz, C=CZ(), out=[], n0=Math.floor(x0/U)+1, n, i; if(!hz||!C) return out;
  for(n=n0;n<=n0+1;n++) for(i=0;i<hz.length;i++){ var a=C.xOf(hz[i],1,n); if(a!=null&&a>=x0&&a<=x1) out.push([hz[i][0],a,C.xOf(hz[i],2,n),C.xOf(hz[i],3,n),C.xOf(hz[i],4,n)]); }
  return out; }
function kindsOf(mask){ var I=CZ().IX, o=[]; if(mask&((1<<I.whoops)|(1<<I.swap))) o.push(0); if(mask&((1<<I.over)|(1<<I.nose)|(1<<I.crook))) o.push(1); if(mask&((1<<I.contact)|(1<<I.hot)|(1<<I.rut))) o.push(3); return o; }
var WHY=[["swap","whoops"],["over","crook","nose"],["hot"],["contact","hot"],["contact","hot"],["hot"],["rut","hot"]];
/* a try that goes wrong: the next fall the race has planned becomes his, at the next place where this kind of try can end like that; false = no fall left, or no such place: a near miss. race.js whyRun lets it happen */
function arm(G,tm,a,d,kind,x,v,xd,vd,b,S,dH){
  var C=CZ(), B=BT(), i, j, w, e=null, ei=-1, pf=tm.pf||(tm.pf=[]); if(!tm.hz||!C||tm.flag!=null||G.r[a].crashes) return false;
  for(i=0;i<tm.fp.length;i++) if(!tm.fp[i][4]&&!tm.fp[i][6]){ e=tm.fp[i]; ei=i; break; } if(!e||pf.some(function(p){ return p[0]===a||p[4]===a||p[0]===d||p[4]===d; })) return false;
  var P=ahead(tm,x+v*300,x+v*5.5*dH), lo=x+v*(2*dH+80);
  for(w=0;w<WHY[kind].length;w++) for(j=0;j<P.length;j++){ var why=WHY[kind][w], p=P[j]; if(!(p[0]&(1<<C.IX[why]))||p[3]==null||p[4]<lo) continue;
    var c=Math.max(p[3],lo), xs=c+(p[4]-c)*(0.25+0.5*B.hu(G.cs,b,a,331)), xf=xs-((p[3]-p[1])+(p[4]-p[2]))/2; xf=xf<p[1]?p[1]:xf>p[2]?p[2]:xf; var o=why==="contact"?d:-1;
    e[4]=b; e[5]=why; pf.push([a,why,Math.round(xs),Math.round(xf),o,e[1]?1:0,e[2],ei,b]);
    if(o>=0&&!G.r[d].crashes&&B.hu(G.cs,b,d,333)<K.two){ var e2=null, k2; for(k2=0;k2<tm.fp.length;k2++) if(!tm.fp[k2][4]&&!tm.fp[k2][6]){ e2=tm.fp[k2]; break; }
      if(e2){ var t=(xf-x)/v, f2=xd+vd*t; e2[4]=b; e2[5]=why; pf.push([d,why,Math.round(f2+(xs-xf)*1.06),Math.round(f2),a,e2[1]?1:0,e2[2],k2,b]); } }   /* (both of them: the next fall of the plan too) */
    return true; }
  return false; }

/* the turns whose start lies in [x0, x1] (units): [[index, start, end] ...] (a race of the new kind only) */
function turnsAhead(C,x0,x1){ var T=C.T, out=[], n0=Math.floor(x0/U)-1, n, j, a; for(n=n0;n<=n0+2;n++) for(j=0;j<T.length;j++){ a=n*U+T[j].ua; if(a>=x0&&a<=x1) out.push([j,a,n*U+T[j].ub]); } return out; }
/* the pace of a rider for this hand from the lines: a multiplier of his time (< 1 = quicker): the share of the turn he is in, as the line he rides there (his own, or the way of the try he is in) gains or costs; zero over a lap on the average */
function pace(G,tm,s,x0,adv){ var C=tm.rc; if(!C||C.v!==2||x0<U||!(adv>0)) return 1; var T=C.T, lap=Math.floor(x0/U)+1, u=x0-(lap-1)*U, hi=u+adv, g=0, j, k, K, o, w, at=tm.r[s].at, way;
  for(j=0;j<T.length;j++){ K=T[j]; w=K.ub-K.ua; if(!(w>0)) continue; for(k=-1;k<=1;k++){ o=Math.min(hi,K.ub+k*U)-Math.max(u,K.ua+k*U); if(o<=0) continue;
    way=null; if(at&&at[8]===j) way=at[2]===3?1:at[2]===6?-1:null;
    g+=lineP(G,s,lap+k+(k>0?0:0),j,way)[1]*Math.min(1,o/w); } }
  var f=1-g/adv; return f<0.97?0.97:f>1.03?1.03:f; }
/* ---------------- one hand of the ride ---------------- */
var RVS={ q:0.5, g:0.45, t:0.0035 };   /* rivals (rivals.js, tm.rv): less patience, closer, a little time lost while they fight */
function ride(G,tm,P,act,ord,PL,X0,S,E,crash,heldBy,fF,ys,b,ev,stateAt,inSection){
  var B=BT(), hu=B.hu, C=tm.rc, dH=E-S, mB=tm.p*1000/dH, cs=G.cs, i, known=!tm.fmt||tm.Lf!=null;
  act.forEach(function(a){ PL[a].xEnd=Math.round(PL[a].xFree); heldBy[a]=null; });
  var rvM=null; if(tm.rv&&tm.rv.length){ rvM={}; tm.rv.forEach(function(x){ rvM[x[0]*64+x[1]]=rvM[x[1]*64+x[0]]=x[2]; }); }
  function hot(a,d){ return rvM?rvM[a*64+d]||0:0; }
  function yel(x){ return ys.some(function(y){ return inSection(x,y); }); }
  function left(a){ return known?Math.max(0,tm.L-X0[a]/U):Math.max(0,(tm.fmt.min*60000-S)/(tm.p*1000)+tm.fmt.plus+0.5); }   /* laps to go (a timed race before its clock is out: about) */
  function tell(a,q,r){ var o=[b,a,q[0],q[2],r,q[4],q[5],q[6]]; C.L.push(o); if(C.L.length>24) C.L.shift(); if(r===1) C.w[a][0]=q[2]+1; else if(r===2) C.w[a][1]=q[2]+1; if(C.v===2&&r<2){ var kn=q[2]===3?"i":q[2]===6?"o":q[2]===4?"u":""; if(kn&&r===1) C.n[kn+"m"]++; } ev.push(C.v===2?{ e:"try", a:a, d:q[0], kind:KIND[q[2]], res:r, t:S, t0:q[4], x:q[5], wait:q[6], tn:q[8]==null?-1:q[8] }:{ e:"try", a:a, d:q[0], kind:KIND[q[2]], res:r, t:S, t0:q[4], x:q[5], wait:q[6] }); }
  var runs={}, pos={}; act.forEach(function(a){ runs[a]=!crash[a]&&!PL[a].cw&&stateAt(G,a,S)==="run"&&stateAt(G,a,E-1)==="run"; }); ord.forEach(function(a,k){ pos[a]=k; });   /* (cw: he creeps past a pile-up: no traffic, he has his turn, pileup.js) */
  for(i=0;i<ord.length;i++){
    var a=ord[i], pa=PL[a], R=tm.r[a], d0=R.dl||0, br=C.b[a]; if(!(pa.riding>0||pa.fw)||crash[a]){ R.dl=0; R.at=R.sk=R.an=R.gv=null; continue; }
    var st0=Math.round(pa.fw?pa.x0:pa.xRide0), xf=Math.round(pa.xFree), adv=Math.max(0,xf-st0-(pa.dX||0)), v=Math.max(1e-9,pa.v), ms=1000*v, x=X0[a], lf=left(a), end=lf<2.6, lap1=x<U, at=R.at, by=-1, lim=Infinity, d, j;
    /* ---- the end of a try ---- */
    if(at){ d=at[0]; var ab=X0[d]-x;
      if(!runs[d]||ab>2.5*ms){ R.at=at=null; R.ac=b+2; }
      else if(ab<-0.12*ms){ tell(a,at,1); C.n.m++; if(at[7]) C.n.am++; if(end) C.n.e++; var Rd=tm.r[d], bd=C.b[d], ch=(at[7]|0)+1, pk=Math.min(a,d)*64+Math.max(a,d), du=C.du.indexOf(pk)>=0;
        if(!du&&ch===2&&C.du.length<K.duels&&hu(cs,pk,1,471)<0.6){ C.du.push(pk); du=true; }
        var pA=K.ans[0]+K.ans[1]*bd[1]/100+(end?K.ansE:0)+0.2*hot(a,d)+(C.v===2&&at[2]===3?K.ins.pAns:0); if(du&&!(C.r2&&i===0)) pA=K.duel; if(C.r2&&i===0) pA*=K.leadAns; if(ch>K.chain) pA=0;
        Rd.sk=null; if(C.v===2){ if(at[2]===3){ R.gv=[b+3,K.ins.gv]; Rd.gv=[b+3,K.ins.gvA]; } else if(at[2]===6) R.gv=[b+3,K.out.gv]; }   /* (number 16: round the inside he is slower out and the man he passed has the better exit; round the outside he carries his speed) */
        if(hu(cs,b,d,472)<pA&&!(fF[d]>fF[a]*1.02)){ Rd.an=[a,b+Math.max(4,Math.round(0.5*mB)),ch,at[2],at[8]==null?-1:at[8]]; Rd.ac=0; } else { Rd.an=null; Rd.ac=b+Math.round(mB*(K.cool[0]+K.cool[1]*hu(cs,b,d,473))*(end?0.12:1)); }
        R.at=at=null; R.an=R.sk=null; R.ac=b+1; }
      else if(b>at[1]){ if(at[3]===0) tell(a,at,0); R.at=at=null; R.an=null; R.sk=null; R.gv=[b+2,K.near]; R.ac=b+Math.round(mB*(K.cool[0]+K.cool[1]*hu(cs,b,a,474))*(end?0.12:1)); } }
    if(R.an&&(b>R.an[1]||!runs[R.an[0]]||X0[R.an[0]]<x)) R.an=null;
    /* ---- his own mistake: a wheel beside him makes it likelier ---- */
    if(!R.mk||b>R.mk[1]+6){ var bh=ord[i+1], press=bh!=null&&runs[bh]&&x-X0[bh]<0.75*ms, cool=br[2]/100, stt=C.st[a], qm=(press?K.mis:K.misF)*Math.sqrt(40/Math.max(20,mB))*(1.7-1.3*cool)*(end&&press?K.misE:1)*(stt===1?0.6:stt>=4?1.4:1);
      if(!at&&!lap1&&runs[a]&&hu(cs,b,a,475)<qm){ var pl=ahead(tm,x,x+v*2*dH)[0], mk=pl?kindsOf(pl[0]):[]; R.mk=[b,b+1,K.misT[0]+K.misT[1]*hu(cs,b,a,476),mk.length?mk[0]:3]; C.n.w++; ev.push(C.v===2?{ e:"wide", s:a, t:S, kind:KIND[R.mk[3]], press:press?1:0, tn:turnAt(C,x,0) }:{ e:"wide", s:a, t:S, kind:KIND[R.mk[3]], press:press?1:0 }); } }
    /* ---- the traffic: how close he follows, whom he looks at ---- */
    var g0=(K.gap[0]+K.gap[1]*hu(cs,a,Math.floor(x/U/2),317))*(K.gs[tm.ser]||1)*ms, look=hu(cs,b>>1,a,477)<0.22, ga=look?0.55*g0:g0, first=true;
    for(j=i-1;j>=0&&j>=i-6;j--){ d=ord[j]; var pd=PL[d], sep=X0[d]-x; if(sep>3*ms) break; if(!runs[d]||pa.cw) continue;
      if(first&&!at){ first=false; var Rq=tm.r[d], h=hot(a,d), df=fF[d]/fF[a]-1, slip=Rq.mk&&b<=Rq.mk[1]+1, an=R.an&&R.an[0]===d;
        if(sep<K.see*g0||(slip&&sep<1.2*ms)){
          if(!R.sk||R.sk[0]!==d){ var N=K.pat[0]+(K.pat[1]*mB-K.pat[0])*Math.pow(br[0]/100,1.2); N*=0.6+0.8*hu(cs,b,a,478); if(R.cr>0) N*=1.3; if(df>0) N/=1+K.fast*df; N*=1-RVS.q*h; if(lap1) N=K.first[0]+K.first[1]*hu(cs,b,a,479); R.sk=[d,b,b+Math.round(N)]; }
          if(end) R.sk[2]=Math.min(R.sk[2],R.sk[1]+2+Math.round(K.endP*mB*2*hu(cs,a,d,480)),b+Math.round(Math.max(0,lf-0.35)*mB*0.7));
          var free=!yel(X0[d])&&!yel(x)&&!yel(x+3*dH*v)&&tm.r[d].at==null&&runs[a];
          if(free&&((slip&&sep<1.2*ms&&b>=(R.ac|0)-4)||(an&&b>R.sk[1])||(b>=(R.ac|0)&&b>=R.sk[2]&&sep<1.5*g0&&(df>K.slow||end&&df>14*K.slow||h>0)))){
            /* BOOM: which way? the ground ahead says it, and what he likes */
            var kd=2, xs=x+v*dH, chn=an?R.an[2]:0; if(slip) kd=5; else { var L=ahead(tm,x+v*0.3*dH,x+v*2.6*dH), T=[], tot=0; L.forEach(function(p){ kindsOf(p[0]).forEach(function(k){ T.push([k,p[1]]); }); }); T.push([2,xs]);
              if(C.v===2) turnsAhead(C,x+v*0.3*dH,x+v*2.6*dH).forEach(function(q2){ var sh=shape(C.T[q2[0]]), lb=sh[1]*sh[2]; if(lb>0.12) T.push([6,q2[1],0,q2[0],lb]); });   /* (number 16: a long turn with a berm offers the outside) */
              T.forEach(function(t){ var w=t[0]===3?1.1:t[0]===2?0.40:0.5+0.9*br[1]/100, tj, dw;
                if(C.v===2){ if(t[0]===3){ w*=0.6+0.8*br[1]/100; tj=turnAt(C,t[1],2500); if(tj>=0){ dw=lineP(G,d,Math.floor(t[1]/U)+1,tj)[0]; if(dw===1) w*=K.ins.door[0]; else if(dw===-1) w*=K.ins.door[1]; } }
                  else if(t[0]===6){ dw=lineP(G,d,Math.floor(t[1]/U)+1,t[3])[0]; w=K.out.w*(0.3+1.4*t[4])*(0.35+0.9*br[2]/100)*(0.4+0.9*br[3]/100)*(dw===1?K.out.door[0]:dw===-1?K.out.door[1]:1); } }
                if(C.me[a][0]===t[0]+1) w*=1+K.trip; if(C.me[a][1]===t[0]+1||C.w[a][1]===t[0]+1) w*=1-K.trip; t[2]=w; tot+=w; });
              var u=hu(cs,b,a,481)*tot; for(var q=0;q<T.length;q++){ u-=T[q][2]; if(u<0||q===T.length-1){ kd=T[q][0]; xs=T[q][1]; break; } } if(an&&kd===3) kd=4; if(C.v===2&&an&&R.an[3]===3&&hu(cs,b,a,484)<K.ins.under){ kd=4; var ta=turnsAhead(C,x+v*0.2*dH,x+v*2.6*dH)[0]; if(ta) xs=ta[2]; } }
            var up=K.pd*df, p=K.p0+(up>0.3?0.3:up<-0.25?-0.25:up)+K.ps*(br[3]-C.b[d][3])/100+(slip?K.pMis:0)+(an?K.pAns:0)+(end?K.pEnd:0)-0.05*h+(kd===6?K.out.pc+K.out.ps*((br[2]+br[3])/100-1):0); p=p<0.1?0.1:p>0.93?0.93:p;
            var ur=hu(cs,b,a*64+d,482), rk=K.risk[KIND[kd]]*(0.55+0.9*br[1]/100)*(end?K.riskE:1)*(i<4?0.6:1)*(1.3-0.6*br[3]/100), res=ur<p?1:0;
            if(!res&&hu(cs,b,a*64+d,483)<rk/(1-Math.min(0.9,p))*0.55&&arm(G,tm,a,d,kd,x,v,X0[d],Math.max(1e-9,pd.v),b,S,dH)){ res=2; C.n.f++; }
            at=R.at=[d,b+(res===1?K.ATN:res===2?7:3),kd,res,S,Math.round(xs),Math.round((b-R.sk[1])*dH),chn,C.v===2?turnAt(C,xs,kd===3||kd===4?2500:0):-1]; C.n.t++; if(chn) C.n.a++; if(C.v===2){ if(kd===3) C.n.i++; else if(kd===6) C.n.o++; else if(kd===4) C.n.u++; } if(res===2) tell(a,at,2);
            if(res===1) Rq.gv=[b+4,K.give]; } }
        else if(R.sk&&(R.sk[0]!==d||sep>2.6*g0)) R.sk=null; }
      if(at&&at[0]===d&&at[3]===1&&!yel(x)) continue;
      var h3=hot(a,d), gg=at&&at[0]===d?(yel(x)?0.15*ms:0.02*ms):at?Math.min(ga,0.15*ms):h3>0?ga*(1-RVS.g*h3):ga, cap=pd.xEnd-gg; if(cap<lim){ lim=cap; by=d; } }
    if(first&&R.sk) R.sk=null;
    var want=at?K.go:0; if(!at&&lf<K.push[2]&&i>0){ var ah=(X0[ord[i-1]]-x)/ms; if(ah>0&&ah<K.push[1]&&runs[ord[i-1]]) want=K.push[0]*(1-ah/K.push[1]/2)*(0.6+0.8*br[1]/100)*(C.r2?K.pm[C.fc|0]:1); }
    if(C.r2&&i===0&&!lap1&&ord.length>1&&!at&&runs[ord[1]]){ var hl=holdLead(C,lf,(x-X0[ord[1]])/ms,tm.r[a].df||0); if(hl!=null) want=hl; }
    else if(i===0&&!end&&!lap1&&ord.length>1&&!at){ var LD=(tm.rl?K.leadRL:K.lead)[tm.ser]||K.lead.sx, gl=(x-X0[ord[1]])/ms-LD[0]; if(gl>0) want=-Math.min(LD[2],gl*LD[1]); } if(at&&yel(x)){ want=0; at[1]++; } if(rvM&&(at?hot(a,at[0]):R.sk?hot(a,R.sk[0]):0)>0) want-=RVS.t; if(R.gv){ if(b<=R.gv[0]) want-=R.gv[1]; else R.gv=null; } if(R.mk&&b<=R.mk[1]) want-=R.mk[2];
    if(xf+want*adv>lim) want=adv>0?Math.min(want,Math.max(-K.hld,(lim-xf)/adv)):0; else by=-1;
    var dl=want>d0+K.up?d0+K.up:want<d0-K.dn?d0-K.dn:want; dl=Math.round(dl*1e4)/1e4; R.dl=dl;
    pa.xEnd=Math.max(st0,xf+Math.round(dl*adv)); if(by>=0&&dl<0) heldBy[a]=by; }
}
function stats(R){ var n=R.tm.rc.n; return { tries:n.t, made:n.m, fell:n.f, mistakes:n.w, answers:n.a, answered:n.am, endmoves:n.e, inside:n.i||0, insideMade:n.im||0, outside:n.o||0, outsideMade:n.om||0, under:n.u||0, underMade:n.um||0 }; }

MX.Craft={gateOrder:gateOrder,startOrder:startOrder,holeshot:holeshot,holdLead:holdLead,K:K,KIND:KIND,tune:tune,brain:brain,day:day,info:info,init:init,after:after,ride:ride,stats:stats,turns:turns,turnsU:turnsU,turnAt:turnAt,line:line,lineP:lineP,pace:pace};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Craft;
})(typeof window!=="undefined"?window:globalThis);
