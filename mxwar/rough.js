/* MOTOCROSS WAR — ROUGH STUFF AND THE OFFICIALS (number 10, brief 96; the CEO, 2026-12-23: "riders intentionally sabotage each other, bad blood could exist between them for years ... suspensions and
   ejections could be possible. See the middle finger could be possible."). Pure, no DOM, ES5, no random number (stable hashes of the race: the TV, a phone and a replay agree). Node: module.exports = MXWar.Rough;
   browser: window.MXWar.Rough (load after rivals.js; beat.js, race.js and season.js find it lazily).
   MADE UP BY THE GAME out of what happens in its own races. Nothing here is about the real riders whose names the game uses. No blood, no weapons, no swearing; what is done on purpose can put a rider down, it can never end a career or a life.

   THE SWITCH: G.o.rough = "on" | "clean" (clean fights only: block passes, cutting off, brake checks, elbow to elbow, polite gestures; no take-outs, no kicks, no middle finger, no fights, no suspensions) | "off". No key = off: a season, and a race, saved before has
   none of it and rides exactly as it did. A race made with it has the MARK tm.ro (below).
   THE DATA (number 11, the fights, builds on it):
     G.ro  (season) = { v:1, w:{id: warnings}, s:{id:[first round index, last round index, why]} suspended, x:{id: round index} thrown out for that night, n:{takeouts, rulings, warns, ...}, L:[ruling ...the last 40] }
     tm.ro (race)   = { v:1, m:2|1, pr:[[seatA, seatB, heat 0..1000, bad blood 0..1000, A went down in a fight with B, B with A] ...], tp:[temper per seat 0..100], wn:[warnings per seat], hu:[1 = a person's rider],
                        st:stakes 0..1000, tk:{a,v,from,to,out,hard,done}|null (the planned take-out: who, whom, hands), cd:{pairkey:hand} (cool-down), L:[Incident ...], g:[[t ms, seat, gesture, toward seat] ...] (drawn gestures), rl:[ruling ...], raw:[ids as the bikes finished] }
     Incident = [hand, kind, seat who, seat whom, result, lap, t ms]   kind "blk" block pass, "cut" cut off, "brk" brake check, "lean" elbow to elbow, "take" deliberate take-out, "kick" kick at the bike, "fist" (a fist fight: number 11)
                result 0 time only, 1 the victim went down, 2 both down, 3 only he who did it
     gesture 0 arm up ("are you crazy?"), 1 shakes his fist, 2 taps his helmet, 3 shakes his head, 4 points at him, 5 the middle finger (mode "on" only)
     Ruling = { ri, key, id, seat, by (incident index), t:"none"|"warn"|"time"|"places"|"dsq"|"eject"|"susp", sec, pl, rounds, why, txt, sev }
   API: on level info init ride note add rule order after text help names K */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Rough) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function BT(){ return MX.Beat||req("./beat.js"); }
function RV(){ return MX.Rivals||req("./rivals.js"); }
var U=100000;
var K={
  /* the pairs: only two riders with a history. z = 1.6 x bad blood + 0.6 x the clean heat (0..1); under zmin nothing happens */
  zb:1.6, zc:0.6, zmin:0.10,
  ph:0.013,                    /* (tuned again in the browser, 6 simmed seasons = 426 races: 25% of the races have something rough, 1 in 14 a take-out, about 8 rulings a season, an ejection every other season, a suspension every few seasons; before, 3 to 12 races in 71 and no take-out) the chance a hand (about 1.3 s) of two rivals side by side that the leader does something mild: x z x his temper x the stakes */
  gapMax:0.9, gapMin:-0.25,      /* s: how far ahead / behind the other one may be (the bikes' own places) */
  cool:[40,70],                  /* hands between two incidents of one pair: from, and how many more */
  w:{ blk:0.34, cut:0.24, brk:0.20, lean:0.22 },
  pull:{ blk:[0.030,3], cut:[0.055,3], brk:[0.090,2], lean:[0.045,3], kick:[0.10,4] },   /* what the other man loses of his pace (share) and for how many hands */
  ptk:0.80,                      /* the most a race plans a take-out: x z^2 x temper x stakes (tuned: about 1 race in 20 to 25 with a rivalry on its gate) */
  both:0.28,                     /* the one who does it goes down too */
  tkw:[3,1.5],                   /* the take-out waits at most this many laps after its first hand */
  tkp:0.7,                      /* a hand with the two really side by side in a turn: it happens */
  kick:0.18,                     /* of the heat above 0.55: the kick at the bike instead of the shove */
  keep:4                         /* rounds a person's choice stays in force */
};
var SEV={ blk:0.4, cut:0.9, brk:1.1, lean:1.2, kick:2.4, take:3.0, fist:4.0 };
var SEEN={ blk:0.12, cut:0.25, brk:0.30, lean:0.30, kick:0.80, take:0.95, fist:1 };   /* the officials saw it */
var KINDS=["blk","cut","brk","lean","take","kick","fist"];
var HELP="Rough stuff: now and then two riders with a history shove, block, cut each other off or take each other out, and show how they feel; the officials rule on it with warnings, time penalties, lost places, ejections and suspensions. The game makes it all up from what happens in its own races: it says nothing about the real riders.";

function level(G){ var r=G&&G.o&&G.o.rough; return r==="on"?2:r==="clean"?1:0; }
function on(G){ return level(G)>0; }
function r3(x){ return Math.round(x*1000)/1000; }
function book(G){ if(!G.ro||G.ro.v!==1) G.ro={v:1,w:{},s:{},x:{},n:{},L:[]}; return G.ro; }
function hu(a,b,c,d){ var B=BT(); return B&&B.hu?B.hu(a,b,c,d):0.5; }
function zOf(p){ var z=K.zb*p[3]/1000+K.zc*Math.max(0,p[2]-p[3])/1000; return z>1.4?1.4:z; }

/* ---------------- a race on the gate: the mark (season.js startRace -> tin.ro) ---------------- */
function info(G,ent,tin){
  var L=level(G); if(!L) return null; var R1=RV(), at={}, pr=[], bk=R1&&G.rv&&G.rv.p?G.rv.p:[], i, bo0=book(G);
  ent.forEach(function(id,s){ at[id]=s; });
  for(i=0;i<bk.length;i++){ var P=bk[i], a=at[P.a], b=at[P.b]; if(a==null||b==null) continue; var h=Math.min(1,P.c+P.m);
    var f=P.f||[0,0]; pr.push(a<b?[a,b,Math.round(1000*h),Math.round(1000*P.m),f[0]|0,f[1]|0]:[b,a,Math.round(1000*h),Math.round(1000*P.m),f[1]|0,f[0]|0]); }
  var ok=ent.map(function(){ return 0; });   /* the person's choice after a race he was wronged in (G.ro.g): "Race him hard next time" (1) warms the pair, "Get him back" (2) lets HIS rider start something with him, once or twice, for a few rounds */
  if(bo0&&bo0.g) Object.keys(bo0.g).forEach(function(hid){ var c=bo0.g[hid], a=at[hid], b=at[c.a]; if(a==null||b==null||!c.l||(G.ri|0)-c.ri>K.keep) return; var q=a<b?[a,b,0,0,0,0]:[b,a,0,0,0,0], i2; for(i2=0;i2<pr.length;i2++) if(pr[i2][0]===q[0]&&pr[i2][1]===q[1]) q=pr[i2];
      if(q!==pr[i2]) pr.push(q); q[2]=Math.max(q[2],c.l>1?800:500); q[3]=Math.max(q[3],c.l>1?700:300); if(c.l>1) ok[a]=1; });
  pr=pr.filter(function(p){ return zOf(p)>=K.zmin; }).sort(function(p,q){ return zOf(q)-zOf(p)||p[0]-q[0]||p[1]-q[1]; }).slice(0,8);
  var br=tin&&tin.rc&&tin.rc.br, bo=bo0, kind=(G.race&&G.race.kind)||(tin&&tin.kind)||"";
  var tp=ent.map(function(id,s){ var b=br&&br[s]; return b?Math.round(0.6*b[1]+0.4*(100-b[2])):50; });
  var wn=ent.map(function(id){ return Math.round((bo.w[id]||0)*10)/10; });
  var hum=ent.map(function(id){ var R=G.riders[id]; return R&&R.kind==="human"?1:0; });
  var nr=Math.max(1,(G.cal&&G.cal.length)||1), late=Math.min(1,((G.ri|0)+1)/nr), fin=tin&&(tin.kind==="main"||tin.kind==="final"||tin.kind==="moto")||/main|final/i.test(kind);
  var st=Math.round(1000*(0.40+0.30*late+(fin?0.30:0)));
  return { v:1, m:L, pr:pr, tp:tp, wn:wn, hu:hum, ok:ok, st:st, tk:null, cd:{}, L:[], g:[] };
}
/* the model's own start: beat.js init (a race without the mark rides as it did). Plans the take-out: decided HERE (seeded: the race's own hash), carried out only where the two really are side by side in a turn (race.js whyFall) */
function init(G,x){
  if(!x||x.v!==1||!G.tm) return; var tm=G.tm, B=BT(); tm.ro=x;
  if(x.m<2||!x.pr.length||!tm.hz) return;
  var dH=B.dOf(tm), mB=tm.p*1000/dH, hands=Math.max(8,Math.floor(((tm.fmt?tm.fmt.min*60+(tm.fmt.plus+0.6)*tm.p:tm.L*tm.p)*1000)/dH)), i, best=null;
  for(i=0;i<x.pr.length;i++){ var p=x.pr[i], z=zOf(p); if(z<0.2) continue;
    var a=p[0], b=p[1], ta=x.hu[a]&&!x.ok[a]?-1:x.tp[a]/100, tb=x.hu[b]&&!x.ok[b]?-1:x.tp[b]/100, ag, vi;   /* the aggressor: the one who went down more in their fights (payback), then the hotter head; a person never starts anything */
    if(ta<0&&tb<0) continue; if(ta<0) { ag=b; vi=a; } else if(tb<0){ ag=a; vi=b; } else { ag=(p[4]>p[5]||(p[4]===p[5]&&ta>=tb))?a:b; vi=ag===a?b:a; }
    var tf=0.5+x.tp[ag]/100, pp=K.ptk*z*z*tf*(0.5+x.st/1000)*(1+0.3*Math.min(3,x.wn[ag]));
    var u=hu(G.cs,ag,vi,520); if(u<pp&&(!best||u/pp<best.q)) best={q:u/pp,a:ag,v:vi}; }
  if(best){ var from=Math.round(Math.max(4,1.2*mB)+hu(G.cs,best.a,best.v,521)*Math.max(2,hands-2.4*mB-Math.max(4,1.2*mB)));
    x.tk={a:best.a,v:best.v,from:from,to:from+Math.round(K.tkw[0]*mB),out:hu(G.cs,best.a,best.v,522)<0.10?1:0,hard:r3(0.35+0.5*hu(G.cs,best.a,best.v,523)),done:0}; }
}

/* ---------------- the ride: what two rivals side by side do to each other, a hand at a time (beat.js, just before the riders' own traffic rule) ---------------- */
function ride(G,tm,act,ord,PL,X0,b,S,E,ev){
  var C=tm.ro; if(!C) return; var i, pos={}; ord.forEach(function(s,k){ pos[s]=k; });
  if(tm.flag==null) mine(G,tm,C,ord,PL,X0,b,S,pos);   /* the person's own choice, and the offers (a person at home) */
  if(!C.pr.length) return;
  for(i=0;i<C.pr.length;i++){ var p=C.pr[i], a=p[0], d=p[1]; if(pos[a]==null||pos[d]==null||Math.abs(pos[a]-pos[d])!==1) continue;
    var lead=pos[a]<pos[d]?a:d, tr=lead===a?d:a; if(!(PL[lead].riding>0)||!(PL[tr].riding>0)||PL[lead].cw||PL[tr].cw) continue; if(C.hu[lead]&&!C.ok[lead]) continue;   /* a person's rider never starts anything by himself (only after his own choice: G.ro.g) */
    var xl=X0[lead], xt=X0[tr]; if(xl<U||tm.flag!=null) continue; var ms=1000*Math.max(1e-9,PL[tr].v), gap=(xl-xt)/ms; if(gap>K.gapMax||gap<K.gapMin) continue;
    var key=a*64+d, z=zOf(p); if(z<K.zmin) continue; if(C.cd[key]!=null&&b<C.cd[key]) continue;
    var R=tm.r[tr]; if(R.gv&&b<=R.gv[0]) continue; if(R.dnf||tm.r[lead].dnf) continue;
    var tf=0.5+C.tp[lead]/100, ps=0.5+C.st/1000, pw=K.ph*z*tf*ps*(1+0.25*Math.min(3,C.wn[lead]));
    C.q=(C.q||0)+pw/K.ph;   /* (what a hand like this is worth at a rate of 1: the tuning's sum) */
    if(hu(G.cs,b,key,501)>=pw) continue;
    var u=hu(G.cs,b,key,502), k=u<K.w.blk?"blk":u<K.w.blk+K.w.cut?"cut":u<K.w.blk+K.w.cut+K.w.brk?"brk":"lean";
    var q=K.pull[k]; R.gv=[b+q[1],q[0]]; C.cd[key]=b+K.cool[0]+Math.round(K.cool[1]*hu(G.cs,b,key,503));
    note(G,k,lead,tr,0,S,xl);
  }
}
/* ---------------- THE PERSON'S CHOICE (number 10): "Ride clean / Lean on him / Take him out" ----------------
   An offer comes up when a person's rider is hit hard or knocked down by a rival (note), or has a rival just ahead in the last laps (mine). The page shows a strip for a few seconds; no answer = clean.
   pick() only writes the answer (tm.ro.an, tm.ro.hc); the model takes it at the next beat (mine): "Lean on him" = for a while his rider shoves, blocks and cuts on that man whenever they are side by side; "Take him out" = the race
   plans ONE take-out (the same one rough.js plans for the rivals: it needs the two really side by side in a turn, it can fail, and it can put him down too). His rider is then ruled on like everybody (rule). */
function offerPush(C,seat,vs,why,t){ var of=C.of||(C.of=[]), n=0, i; for(i=0;i<of.length;i++){ if(of[i].seat===seat){ n++; if(of[i].vs===vs&&of[i].why===why) return null; if(why==="ahead"&&of[i].why==="ahead") return null; } } if(n>=3) return null;
  var o={id:of.length+1,t:Math.round(t),seat:seat,vs:vs,why:why}; of.push(o); return o; }
function mine(G,tm,C,ord,PL,X0,b,S,pos){
  var B=BT(), i, k;
  if(C.hc) for(k in C.hc){ var h=C.hc[k]; if(!h.pend) continue; h.pend=0; h.until=b+24; var a=+k;
    if(h.lvl>=2&&(!C.tk||C.tk.done)&&C.m>=2){ var mB=Math.max(8,tm.p*1000/B.dOf(tm)); C.tk={a:a,v:h.vs,from:b+1,to:b+Math.round(1.2*mB),out:0,hard:0.6,done:0,hu:1}; h.take=1; } else h.lvl=1; }
  if(C.hc) for(k in C.hc){ var q=C.hc[k], ag=+k, vc=q.vs; if(q.lvl!==1||b>q.until) continue; if(pos[ag]==null||pos[vc]==null||Math.abs(pos[ag]-pos[vc])!==1) continue;
    if(!(PL[ag].riding>0)||!(PL[vc].riding>0)||PL[ag].cw||PL[vc].cw||tm.r[ag].dnf||tm.r[vc].dnf) continue; var xa=X0[ag], xv=X0[vc]; if(xa<U) continue; var gap=Math.abs(xa-xv)/(1000*Math.max(1e-9,PL[vc].v)); if(gap>0.6) continue;
    var key=ag*64+vc; if(C.cd[key]!=null&&b<C.cd[key]) continue; var Rv=tm.r[vc]; if(Rv.gv&&b<=Rv.gv[0]) continue;
    if(hu(G.cs,b,key,531)>=0.25) continue; var u=hu(G.cs,b,key,532), kd=u<0.30?"blk":u<0.55?"cut":u<0.80?"brk":"lean", qq=K.pull[kd];
    Rv.gv=[b+qq[1],qq[0]]; C.cd[key]=b+14+Math.round(14*hu(G.cs,b,key,533)); note(G,kd,ag,vc,0,S,xa); }
  var lap0=tm.L>0?tm.L-1:0; if(!lap0||!C.hu) return;
  for(i=0;i<C.hu.length;i++){ if(!C.hu[i]||pos[i]==null||pos[i]<1||!(PL[i].riding>0)||tm.r[i].dnf) continue; var rv=ord[pos[i]-1]; if(C.hu[rv]||!(PL[rv].riding>0)||tm.r[rv].dnf) continue;
    var lp=Math.floor(X0[i]/U)+1; if(lp<lap0) continue; var gp=(X0[rv]-X0[i])/(1000*Math.max(1e-9,PL[i].v)); if(gp<0||gp>0.7) continue; offerPush(C,i,rv,"ahead",S); }
}
function ask(G,seat,now){ var C=G&&G.tm&&G.tm.ro, of=C&&C.of; if(!of||C.m<2||G.tm.flag!=null) return null; var i, an=C.an||{};
  for(i=of.length-1;i>=0;i--){ var o=of[i]; if(o.seat!==seat||an[o.id]!=null) continue; if(now-o.t>7000) return null; if(now<o.t) return null; var R=G.r&&G.r[o.vs];
    return {id:o.id,vs:o.vs,name:R?R.name:"him",why:o.why,left:Math.max(0,7000-(now-o.t))}; } return null; }
function pick(G,id,lvl){ var C=G&&G.tm&&G.tm.ro, of=C&&C.of; if(!of) return false; var i, o=null; for(i=0;i<of.length;i++) if(of[i].id===id) o=of[i]; if(!o) return false;
  C.an=C.an||{}; if(C.an[id]!=null) return false; lvl=lvl>=2?2:lvl===1?1:0; C.an[id]=lvl; if(lvl>0){ (C.hc=C.hc||{})[o.seat]={lvl:lvl,vs:o.vs,pend:1,until:0}; C.ok[o.seat]=1; } return true; }
/* a gesture: small, short, rare: at most two in a race (one of them the finger), and each one has its reason (the incident: [4]) in the memory of that pair (after) */
function gpush(C,g){ C.gn=C.gn|0; if(C.gn>=2||(g[2]===5&&C.gf)) return; C.gn++; if(g[2]===5) C.gf=1; C.g.push(g); }
/* the record of an incident; its gesture (the one who was wronged shows it a little later, on a calm stretch: the view decides where). t = the race clock (ms) */
function note(G,kind,a,v,res,t,x){
  var C=G.tm&&G.tm.ro; if(!C) return null; var lap=Math.floor((x||0)/U)+1, I=[(G.tm.k|0)+1,kind,a,v,res,lap,Math.round(t)]; C.L.push(I);
  var heavy=SEV[kind]>=2, u=hu(G.cs,C.L.length,a*64+v,510);
  var gk, e=heavy?0.80:0.45; if(u<e){ var w=hu(G.cs,C.L.length,v*64+a,511); gk=heavy?(w<0.22&&C.m>=2?5:w<0.45?1:w<0.65?2:w<0.82?4:0):(w<0.5?3:w<0.8?0:2); if(C.m<2&&gk===5) gk=1;
    gpush(C,[Math.round(t+1500+2500*hu(G.cs,C.L.length,v,512)),v,gk,a,kind]); }
  if(heavy&&hu(G.cs,C.L.length,a,513)<0.35&&C.m>=2) gpush(C,[Math.round(t+2200+2500*hu(G.cs,C.L.length,a,514)),a,hu(G.cs,C.L.length,a,515)<0.5?3:0,v,kind]);   /* (and he, the one who did it, shrugs: "he was in my way") */
  if(C.hu[v]&&!C.hu[a]&&(SEV[kind]>=0.9||res===1)) offerPush(C,v,a,"hit",t);   /* a person was hit hard or knocked down: the strip for a few seconds */
  return I;
}
/* number 11 (and anything after the flag): an incident of a kind of its own */
function add(G,kind,a,v,res,t){ var C=G.tm&&G.tm.ro; if(!C) return null; return note(G,kind,a,v,res|0,t||0,0); }

/* ---------------- the officials ---------------- */
function lastOf(n){ var R1=RV(); return R1&&R1.lastOf?R1.lastOf(n):String(n||""); }
function plate(G,s){ var R=G.riders&&G.riders[G.r[s].id]; return R&&R.plate!=null?"number "+R.plate:lastOf(G.r[s].name); }
/* the rulings of a race: a pure function of its incidents and of what each rider had on his record when it began. sev: what he did (SEV), more with every warning he already had; the officials saw it by SEEN */
function rule(G,st){
  var tm=G.tm, C=tm&&tm.ro; if(!C) return []; var out=[], per={}, ri=G.ri|0, key=G.rkey||"", n=C.L.length;
  C.L.forEach(function(I,i){ var a=I[2], v=I[3], k=I[1]; if(C.hu[a]&&!C.ok[a]) return;   /* (a person is ruled on only for what he chose) */
    if(hu(G.cs,i,a*64+v,530)>=(SEEN[k]||0.3)*(C.m>=2?1:0.8)) return;
    var s=SEV[k]+(I[4]===1||I[4]===2?0.5:0)+0.9*Math.min(4,C.wn[a])+0.3*(per[a]?per[a].length:0);
    (per[a]=per[a]||[]).push([i,s]); });
  Object.keys(per).forEach(function(sa){ var a=+sa, L=per[a], m=L.reduce(function(q,e){ return e[1]>q[1]?e:q; },L[0]), s=m[1]+0.4*(L.length-1), I=C.L[m[0]], v=I[3], k=I[1], id=G.r[a].id, who=plate(G,v), why, rl;
    var what=k==="take"?"took out "+who:k==="kick"?"kicked at "+who+"'s bike":k==="fist"?"fought with "+who:k==="brk"?"slowed in the turn to stack up "+who:k==="cut"?"cut off "+who:k==="lean"?"leaned on "+who+" too hard":"blocked "+who+" too hard";
    rl={ ri:ri, key:key, id:id, seat:a, by:m[0], t:"none", sec:0, pl:0, rounds:0, sev:Math.round(s*10)/10 };
    if(C.m<2&&s>=2.0) s=1.9;   /* (clean fights only: a warning at the most) */
    if(s<0.9){ rl.t="none"; }
    else if(s<2.0){ rl.t="warn"; rl.txt="Warning: "+what; }
    else if(s<3.0){ rl.t="time"; rl.sec=5; rl.txt="+5 s: "+what; }
    else if(s<3.7){ rl.t="time"; rl.sec=10; rl.txt="+10 s: "+what; }
    else if(s<4.3){ rl.t="places"; rl.pl=3; rl.txt="Three places lost: "+what; }
    else if(s<4.9){ rl.t="dsq"; rl.txt="Thrown out of the race: "+what; }
    else if(s<5.6){ rl.t="eject"; rl.txt="Thrown out for the night: "+what; }
    else { rl.t="susp"; rl.rounds=s<6.4?1:2; rl.txt="Suspended for "+rl.rounds+(rl.rounds>1?" rounds":" round")+": "+what; }
    if(C.hu[a]&&rl.t==="susp"){ rl.t="eject"; rl.rounds=0; rl.txt="Thrown out for the night: "+what; }   /* (a person always races the next round) */
    rl.why=what; if(rl.t!=="none") out.push(rl); });
  out.sort(function(p,q){ return p.seat-q.seat; });
  return out;
}
/* the finishing order with the rulings in it (beat.js result: order = ids, st = its standings rows). The bikes' own order stays in tm.ro.raw */
function order(G,ord,st){
  var C=G.tm&&G.tm.ro; if(!C) return ord; C.raw=ord.slice(); var rl=C.rl=rule(G,st); if(!rl.length) return ord;
  var row={}, pen={}, pls={}, dq={}; st.forEach(function(r){ row[G.r[r.s].id]=r; });
  rl.forEach(function(q){ var r=row[q.id]; if(!r) return; if(q.t==="dsq"||q.t==="eject"||q.t==="susp"){ dq[q.id]=1; } else if(r.dnf){ return; } else if(q.t==="time") pen[q.id]=q.sec*1000; else if(q.t==="places") pls[q.id]=q.pl; });
  var fin=ord.filter(function(id){ return !row[id].dnf&&!dq[id]; }), dn=ord.filter(function(id){ return row[id].dnf&&!dq[id]; }), dd=ord.filter(function(id){ return dq[id]; });
  var idx={}; ord.forEach(function(id,i){ idx[id]=i; });
  fin.sort(function(p,q){ var a=row[p], b=row[q]; return (b.laps-a.laps)||((a.t+(pen[p]||0))-(b.t+(pen[q]||0)))||(idx[p]-idx[q]); });
  Object.keys(pls).forEach(function(id){ var i=fin.indexOf(id), j=Math.min(fin.length-1,i+pls[id]); if(i>=0&&j>i){ fin.splice(i,1); fin.splice(j,0,id); } });
  return fin.concat(dn,dd);
}
/* the person wronged in this race: [[his rider's id, the other's id, his name, what it was]] (the results sheet asks him once what to do; no answer = let it go) */
function wronged(G,R){ var C=R&&R.tm&&R.tm.ro, out=[]; if(!C||C.m<2) return out;
  C.L.forEach(function(I){ if(!C.hu[I[3]]||C.hu[I[2]]||!(I[4]===1||I[4]===2||I[1]==="kick")) return; var h=R.r[I[3]].id, o=R.r[I[2]].id; if(!out.some(function(x){ return x[0]===h&&x[1]===o; })) out.push([h,o,R.r[I[2]].name,I[1]]); }); return out; }
function choose(G,hid,oid,lvl){ var bk=book(G); if(!bk.g) bk.g={}; if(!(lvl>0)){ delete bk.g[hid]; return; } bk.g[hid]={a:oid,l:lvl>1?2:1,ri:G.ri|0}; }
/* the season's book: warnings, thrown out for the night, suspensions (once a race, season.js endRace) */
function after(G,R,r){
  var C=R&&R.tm&&R.tm.ro; if(!C||C.ap) return; C.ap=1; var bk=book(G), ri=G.ri|0;
  (C.rl||[]).forEach(function(q){ bk.n.rulings=(bk.n.rulings|0)+1; bk.n[q.t]=(bk.n[q.t]|0)+1;
    bk.w[q.id]=(bk.w[q.id]||0)+(q.t==="warn"?0.5:1);
    if(q.t==="eject") bk.x[q.id]=ri; if(q.t==="susp"){ bk.s[q.id]=[ri+1,ri+q.rounds,q.why]; }
    if(!(bk.n.rulings>1)&&q.txt) q.txt+=" (made up by the game from what happens in the race)";   /* the first ruling of a season says it plainly */
    bk.L.push({ri:ri,key:q.key,id:q.id,t:q.t,sec:q.sec,pl:q.pl,rounds:q.rounds,txt:q.txt}); if(bk.L.length>40) bk.L.shift(); });
  C.L.forEach(function(I){ if(I[1]==="take") bk.n.takeouts=(bk.n.takeouts|0)+1; });
  if(!bk.gm) bk.gm=[]; (C.g||[]).forEach(function(g){ var A=R&&R.r&&R.r[g[1]], Bq=R&&R.r&&R.r[g[3]]; if(A&&Bq){ bk.gm.push({ri:ri,id:A.id,to:Bq.id,k:g[2],why:g[4]||""}); if(bk.gm.length>40) bk.gm.shift(); } });   /* (the memory of the pair: who showed what to whom, and why) */
}
/* who is not riding this round (a suspension): season.js startRound leaves him out of the field; "back at round N" for the entry list */
function away(G,id){ var s=G&&G.ro&&G.ro.s&&G.ro.s[id]; return s&&(G.ri|0)>=s[0]&&(G.ri|0)<=s[1]?s:null; }
/* the round (1-based) he is back at while a suspension is still to run (until it is over: 0); the season sheet marks him "suspended, back at round N" */
function back(G,id){ var s=G&&G.ro&&G.ro.s&&G.ro.s[id]; return s&&(G.ri|0)<=s[1]?s[1]+2:0; }
function text(G,R){ var C=R&&R.tm&&R.tm.ro; return C&&C.rl?C.rl.map(function(q){ return q.txt; }).filter(Boolean):[]; }
function names(G,R){ var C=R&&R.tm&&R.tm.ro; return C?{rl:C.rl||[],raw:C.raw||null}:null; }

/* number 11: THE OFFICIALS ON A FIST FIGHT AFTER THE FLAG (fights.js record() asks). Each man gets a warning, is thrown out for the night (only while there is a later race tonight he could start), or is suspended for 1 or 2 rounds;
   the starter is ruled on harder than the man who answered. Nothing is made of places or time (the race is over). Deterministic: the same fight gives the same ruling on every screen. The rulings go into the season's book
   (G.ro: warnings, x thrown out for the night, s suspended, L the list) exactly like after(); a person's rider is never in a fight. rec = {key, ri, a, b, start, m, at}; fin = this race is the last of the night.
   Returns { l: [{id, t:"warn"|"eject"|"susp", rounds, txt}], ej: [ids thrown out for the night], text } */
function hashOf(s){ var h=2166136261>>>0; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } h^=h>>>13; h=Math.imul(h,0x5bd1e995)>>>0; h^=h>>>15; return (h>>>0)/4294967296; }
function ruleFight(G,R,rec,fin){
  if(!G||!rec||level(G)<2) return null; var bk=book(G), ri=G.ri|0, R1=RV(), ids=[rec.start,rec.start===rec.a?rec.b:rec.a], out={l:[],ej:[],text:""}, prior={};
  ((G.ft&&G.ft.l)||[]).forEach(function(x){ if(x.key===rec.key||x.yr!==G.year) return; prior[x.a]=(prior[x.a]|0)+1; prior[x.b]=(prior[x.b]|0)+1; });
  var nm=function(id){ return R1&&R1.nameOf?R1.nameOf(G,id):String(id); };
  ids.forEach(function(id,k){
    var s=(k===0?3.0:2.0)+1.1*(rec.m||0)+0.9*Math.min(3,bk.w[id]|0)+0.8*(prior[id]|0)+1.2*(hashOf(rec.key+"|ruling|"+id)-0.5), q={id:id,t:"warn",rounds:0,txt:"",why:"fighting with "+nm(ids[1-k])};
    if(s<3.0) { q.t="warn"; q.txt="Warning"; }
    else if(s<4.1&&!fin&&G.round){ q.t="eject"; q.txt="Thrown out for the night"; }
    else if(s<4.1){ q.t="warn"; q.txt="Warning"; }
    else { q.t="susp"; q.rounds=s<5.0?1:2; q.txt="Suspended for "+q.rounds+(q.rounds>1?" rounds":" round"); }
    q.txt+=": fighting with "+nm(ids[1-k]); q.n=nm(id);
    out.l.push(q); });
  out.l.forEach(function(q){ bk.n.rulings=(bk.n.rulings|0)+1; bk.n[q.t]=(bk.n[q.t]|0)+1; bk.n.fights=(bk.n.fights|0)+1; bk.w[q.id]=(bk.w[q.id]||0)+(q.t==="warn"?0.5:1);
    if(q.t==="eject"){ bk.x[q.id]=ri; out.ej.push(q.id); } if(q.t==="susp") bk.s[q.id]=[ri+1,ri+q.rounds,q.why];
    bk.L.push({ri:ri,key:rec.key,id:q.id,t:q.t,sec:0,pl:0,rounds:q.rounds,txt:q.txt}); if(bk.L.length>40) bk.L.shift(); });
  out.text=out.l.map(function(q){ return q.n+": "+q.txt.split(":")[0].toLowerCase(); }).join("; ")+".";
  return out;
}
MX.Rough={ruleFight:ruleFight,ask:ask,pick:pick,back:back,wronged:wronged,choose:choose,K:K,SEV:SEV,KINDS:KINDS,HELP:HELP,level:level,on:on,info:info,init:init,ride:ride,note:note,add:add,rule:rule,order:order,after:after,away:away,text:text,names:names,zOf:zOf,book:book};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Rough;
})(typeof window!=="undefined"?window:globalThis);
