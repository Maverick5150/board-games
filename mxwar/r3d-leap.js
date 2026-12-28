/* MOTOCROSS WAR 3D - THE LEAP: the bike between the lip and the dirt, and how it comes down (2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   VIEW ONLY. Where a rider is and when, how fast, where his flight goes and where it comes down (the arc race3d.js jumpArc plans from his speed at the lip, the kind of landing jumpHow picks) are untouched:
   this file only moves the bike's two axle points between those moments, and says when its tyres really touch.
   WHAT WAS WRONG (measured on 6 stadium and 6 outdoor tracks, some 10 000 flights): each axle flew its own copy of the arc, so the bike pointed along its path like an arrow and met the landing nose first
   (stadium: 8 deg steeper than the landing at the median, 30 deg at the worst tenth, the rear wheel slapping down after it at 3.7 rad/s; the springs at their stop in half of all landings, good ones too);
   outdoors the picture turned the bike to the landing's slope without moving its wheels (the front tyre hung 13 cm over the dirt with its fork pressed in, the rear wheel down 0.27 s before the front).
   NOW: once both wheels are off the lip the bike is ONE BODY. Its middle flies the arc (the lip's last push blends in over a tenth of a second), it keeps turning at the rate it left the lip with, and the
   rider adds one smooth correction (gas lifts the nose, the rear brake drops it, his body does the rest: a smootherstep, at most ~4.5 rad/s2) that brings it to the slope of the dirt where both tyres will
   meet it, plus what the kind of landing says (nose / tail / short: race3d.js jumpHow's H.e), by the time they get there. The first tyre that reaches the dirt ends that: from then each end is a spring
   again (race3d.js axle), the other one falling free until its own tyre touches, so the fork and the shock take what the landing gives: along the slope a little, a flat landing to the stop.
   leapStep(r, C, Co, aF, aR, gF, gR, vgF, vgR, dt, v, kg, axle): steps r.F / r.Rr for this frame when this file has the bike (true), else false (race3d.js steps them as before).
   leapOn(r): this file has the bike (race3d.js leaves out the drawn turn of brief 76 then). leapLand(r): -1 = not ours; 0 = no touch this frame; > 0 = the tyres touched this frame, the impact (m/s):
   the dust, the rider's knees and the landing's sound come at the real touch, once a flight. No allocation per frame: one small object per rider. */
import {BIKE} from "./r3d-bike-model.js";
import {clamp,sstep} from "./r3d-util.js"; import {soak} from "./r3d-mound.js";
const G=9.81, SAG=BIKE.SAG, WB=BIKE.WB, HW=BIKE.WB/2, WR=BIKE.WR, TRAVEL=BIKE.TRAVEL, HANG=BIKE.TRAVEL+BIKE.WR;
/* (second team) THE TYRES WHERE THEY ARE DRAWN: race3d.js puts the bike's middle WR + TRAVEL - SAG over the axle points' mean, and r3d-bike.js hangs the wheels from the frame (the fork along its
   own line, the rear wheel on the swingarm's arc), turned with it; with the nose 27 degrees down the drawn rear tyre hangs 8 cm under the one this file reckoned with, and touched the landing's top
   half a metre before this file's own touch. bot(ym, th): the lowest point of each drawn tyre, both springs out, for the middle at ym and the bike turned th */
const SNR=clamp((BIKE.RA.y-SAG-BIKE.PIVOT.y)/BIKE.ARM,-0.97,0.97), XRF=BIKE.PIVOT.x-BIKE.ARM*Math.sqrt(1-SNR*SNR), YRF=BIKE.PIVOT.y+SNR*BIKE.ARM, XFF=BIKE.FA.x-BIKE.UP.x*SAG, YFF=BIKE.FA.y-BIKE.UP.y*SAG, K0=-2*WR-(TRAVEL-SAG);
const botF=(ym,th)=>ym+K0+XFF*Math.sin(th)+YFF*Math.cos(th), botR=(ym,th)=>ym+K0+XRF*Math.sin(th)+YRF*Math.cos(th);
/* the turn at which both drawn tyres rest on dirt at gf (front) and gr (rear), and the middle's height there */
const XD=XFF-XRF, YD=YFF-YRF, RD=Math.hypot(XD,YD), PD=Math.atan2(YD,XD);
const thOn=(gf,gr)=>Math.asin(clamp((gf-gr)/RD,-0.95,0.95))-PD, ymOn=(gr,th)=>gr-K0-XRF*Math.sin(th)-YRF*Math.cos(th);
const TAU=0.08;      /* s: the lip's last push (the rear tyre still on the face, the shock giving back what it took) is soaked or popped by his legs this quickly */
const LEGS=16;       /* m/s2: what his legs do to the bike at the lip beyond gravity (N1) */
const AMAX=8;        /* rad/s2: the most the rider turns the bike in the air: the rear brake about 5, the gas about 3, the rest his body pushing the bike away under him (a smootherstep peaks at 5.77 x its angle / T^2) */
const RING=[-0.24,-0.12,0,0.12,0.24], RDROP=RING.map(d=>WR-Math.sqrt(WR*WR-d*d));   /* (the dirt a tyre rests on: the highest point of its circle over five points, as race3d.js wheelGround) */
const POP=0.45, phi=t=>t-TAU*(1-Math.exp(-t/TAU));      /* m/s: the most his legs add to the lip's push upward, to bring the middle down where his tyres were going (about 2 degrees of ramp at 13 m/s) */
const CLR=0.07, CLRE=0.025;   /* m: what his hanging tyres keep over the mounds under his flight, and over the landing's own top */
const LMIS=0.10;     /* rad: a good landing's bike meets the slope where it runs within about 11 degrees of his flight */
/* WHERE HIS TYRES GO FOR (race3d.js jumpPlan; to = the place jumpTo / jumpNear picked, m from the lip; g = the dirt along the lane from the lip). That place is now where the bike's MIDDLE comes
   down; the arc (the path of the tyre that leaves the lip last and meets the dirt first) is aimed half a wheelbase short of it, and plan() below brings the middle down there, the bike along the
   dirt. On the jump's own landing a good one, or one of the small mistakes (nose, tail, crook), has both tyres on the slope where it already runs with his flight (within LMIS), never on its rounded
   top (the bike came down flat there, the rear tyre first: Anaheim's 400 m double, 14 of 20): the slope under the REAR tyre, the one that meets it first, is what counts; a long one comes down deep, both tyres still on the slope, never on the flat beyond it (8 m/s
   across it); a short one is short: the rear tyre on the top's edge, and that shows */
export function leapAim(A,H,v,to,g){
  const L=A.jl; if(!H||!(v>4)||!(to>2)) return to; if(A.ct&&GOOD[H.k]) return clamp(A.ct.x+(H.k==="good"?(H.u-0.5)*0.6:0),A.ct.lo,Math.max(A.ct.lo,A.ct.hi-2*HW));   /* (a landing ramp built for this flight, r3d-catch.js: his rear tyre where it was built to meet him) */
  if(!L||to<L.edge-0.6) return Math.max(1.2,to-HW);
  const lo=L.edge+HW+0.3, hi=Math.max(lo,L.foot-HW-0.15); let m=to;
  if(H.k==="short") m=to+0.25;
  else if(H.k==="long") m=clamp(to,lo,hi);
  else { const ya=g(0); let u0=-1, best=hi, bm=9;
    for(let u=lo;u<=hi;u+=0.25){ const ut=u-HW, dn=(g(ut)-ya)/ut-G*ut/(2*v*v), sl=(g(ut+0.3)-g(ut-0.3))/0.6, k=Math.atan(sl)-Math.atan(dn); if(k<=LMIS){ u0=u; break; } if(k<bm){ bm=k; best=u; } }
    m=clamp(Math.max(to,u0>0?u0:best),lo,hi); }
  return m-HW; }
const S5=u=>u*u*u*(u*(u*6-15)+10), S5d=u=>30*u*u*(u-1)*(u-1);
const HE=u=>u*u*u*(-4+u*(7-3*u)), HEd=u=>u*u*(-12+u*(28-15*u));   /* (0 at both ends, its slope 0 then 1, no jerk at either end: how the rate at the touch is set) */
const arcY=(J,x)=>J.ya+x*J.tan-G*x*x/(2*J.v*J.v), arcD=(J,x)=>J.tan-G*x/(J.v*J.v);
/* (N1) THE DIRT UNDER ONE FLIGHT IS READ ONCE, every 6 cm from 2.4 m before the lip, and kept while he plans: the rounds below look at it some thousand times for one take-off, on a slow TV most of a picture's time. A tyre rests on the highest of five
   points (RING, RDROP: every second of these places) -> the same height as gwr() to about a millimetre */
const GS=0.06, GN=1000, GR=new Float64Array(GN), GT=new Float64Array(GN), RI=RING.map(d=>Math.round(d/GS));
function readG(Co,C,a,lat){ const s0=a-2.4; GR.fill(NaN); GT.fill(NaN);
  const raw=i=>{ let y=GR[i]; if(y!==y) y=GR[i]=Co.ground(C,s0+i*GS,lat); return y; }, top=i=>{ let m=GT[i]; if(m!==m){ m=-1e9; for(let k=0;k<5;k++){ const y=raw(i+RI[k])-RDROP[k]; if(y>m) m=y; } GT[i]=m; } return m; };
  return s=>{ const u=(s-s0)/GS, i=Math.floor(u); return i<4||i>GN-6?gwr(Co,C,s,lat):top(i)+(top(i+1)-top(i))*(u-i); }; }
/* the plan, once, when the rear wheel leaves the lip */
function plan(P,r,C,Co,J,dt){
  const F=r.F, B=r.Rr, vx=Math.max(3,r.vi!=null?r.vi:r.v||J.v), x1=Co.wrap(C,r.s-J.a), x0=x1-vx*Math.max(0,dt);   /* (the springs' state is the last frame's: so is its place on the arc) */
  if(!(x1>=0&&x1<J.d)) return;
  if(!J.free&&(vx<0.6*J.v||J.d-x1<0.10*vx)) return;   /* (N1: the race's clock stands (a pause) or has just been set to another place (a race picked up again): for three pictures nobody moves, and a flight planned at that pace shot a man 80 m into the sky at 60 m/s. He keeps to his arc until he rides at his own speed; so does a man who is put down a tenth of a second before he lands) */
  const th0=Math.atan2(F.y-B.y,WB), c=Math.cos(th0), wn=-G/vx, w0=clamp((F.v-B.v)/WB*c*c,wn-0.9,wn+0.9);   /* (the rate the lip left it with: the front already flying, the back still pushed up the face) */
  /* THE BIKE'S MIDDLE: the arc is the path of the tyres (it leaves the lip's dirt and meets the landing's), the middle flies above it. It leaves the lip where it is (lo over the arc, the springs as the
     face left them), the lip's last push blends in (dv), and it climbs away from the arc evenly (a straight line in time added to a parabola: still a parabola, true gravity: the rider's pop) until at the
     arc's own touch it is the springs' full stroke over it: the hanging tyres then fly over all the arc clears and come down where it comes down */
  /* (the push is read from how fast the bike's middle really rose over the last frame, as it was drawn: on a steep face the springs sit on their stop and their own speed says little) */
  const lo=(F.y+B.y)/2-arcY(J,x0), dv=clamp((P.vD!=null?P.vD:(F.v+B.v)/2)-arcD(J,x0)*vx,-3.5,3.5), H=J.H||{}, e=(H.e||0)+(GOOD[H.k]?RB:0), lat=r.lat||0, gw=readG(Co,C,J.a,lat);
  /* (2026-12-27, second team: the arc is where his TYRES meet the landing (race3d.js jumpTo picks that place, the tyre that left the lip last meets it first), so the middle comes down half a wheelbase
     further on, over the dirt there, the bike along it: it came down where the tyres should have, the rear tyre half a wheelbase short, on the landing's rounded top: 48 of 199 good landings at
     Anaheim flat. What that asks beyond the arc is his pop at the lip (cr), never more than POP; a free hop's arc is its middle's own) */
  /* (N1: more of it takes longer: his legs give or take about one and a half g, not a clamp: what was over 1.5 m/s went out of the bike in one picture (6 g down at every short hop: he was plucked off the lip)) */
  const T0=(Math.max(J.d,x0+0.5)-x0)/vx, xd=Math.max(J.d+(J.free?0:J.A&&J.A.real&&!FAR[H.k]?outTo(J,gw):HW),x0+0.5), Td=(xd-x0)/vx; let ta=clamp(Math.abs(dv)/LEGS,TAU,0.22), E0=1-Math.exp(-T0/ta), c0=(HANG-lo-dv*ta*E0)/Math.max(0.05,T0-ta*E0), E=1-Math.exp(-Td/ta);
  const gfT=gw(J.a+xd+HW), grT=gw(J.a+xd-HW), yT=ymOn(grT,thOn(gfT,grT)+(GOOD[H.k]?RB:0)); let cr=clamp((yT-arcY(J,xd)-lo-dv*ta*E)/Math.max(0.05,Td-ta*E),c0-0.25,c0+POP);   /* (the rear tyre rests on the dirt there, the front one a little over it: RB) */
  { const t2=clamp(Math.abs(dv-cr)/LEGS,TAU,0.22); if(t2>ta+0.005){ ta=t2; E0=1-Math.exp(-T0/ta); c0=(HANG-lo-dv*ta*E0)/Math.max(0.05,T0-ta*E0); E=1-Math.exp(-Td/ta); cr=clamp((yT-arcY(J,xd)-lo-dv*ta*E)/Math.max(0.05,Td-ta*E),c0-0.25,c0+POP); } } P.ta=ta; const xm=Math.max(x0+0.25,xd-2.5), cMax=Math.max(cr,c0+POP);
  /* (the middle's height over the arc: lo + cr t, a straight line in time on a parabola, so still the parabola of 9.81; the lip's own push dv goes over into cr within TAU: his legs) */
  const off=x=>{ const t=(x-x0)/vx; return lo+cr*t+(dv-cr)*ta*(1-Math.exp(-t/ta)); };
  /* where its tyres, at full stroke under a bike turned to the dirt's own slope there (plus the kind's error), meet the landing: the first such place in the last 2.5 m before the arc's touch or after it;
     then the same with the bike turned as the plan itself turns it on the way (a rear wheel over a landing's top edge meets it sooner): that place, and the slope there, is the plan (three rounds) */
  const hit=(th)=>{ let pc=1; for(let x=xm;x<xd+HW+4;x+=0.25){ const gf=gw(J.a+x+HW), gr=gw(J.a+x-HW), a=th?th(x):thOn(gf,gr)+e, y=arcY(J,x)+off(x), cl=Math.min(botF(y,a)-gf,botR(y,a)-gr);
    if(cl<=0) return x===xm?x:x-0.25+0.25*pc/Math.max(1e-6,pc-cl); pc=cl; } return -1; };
  P.x0=x0; P.vx=vx; P.th0=th0; P.w0=w0; P.hh=0; P.Co=Co; P.C=C; P.Ja=J.a; P.lat=lat; P.e=e; P.L=1; P.thE=P.slE=P.rE=0; let xt=-1, mc=9, tc=1, xc=0, lim=false;
  /* one round of the plan for the pop cr: the touch, the turn on the way there, and how close the hanging tyres come to what lies under the flight (mc, at xc) */
  const run=()=>{ xt=hit(null); if(xt<0) return false; P.w0=w0;
  for(let it=0;it<3;it++){ const L=Math.max(0.3,xt-x0), T=L/vx, thT=thOn(gw(J.a+xt+HW),gw(J.a+xt-HW))+e, mx=AMAX*T*T/5.77;
    /* a lip that kicks the back up harder than he can answer in the air: he answered it on the lip (the gas as the rear leaves it), up to the rate a smooth lip gives (wn); only what is
       left after that shows (a landing the race calls good is never a nose-first slap from a kick). (The physicist of jumps, 2026-12-28: and a good one that leaves a rounded top turning
       down with it, faster than he can stop in a short hop, he holds flatter on the lip, down to no turn at all: a slow man who soaked a rhythm top came down in the dip behind it 7 degrees nose
       down on a face rising 3 to 7, the rear tyre 20 to 40 cm up when the front one met it, Glendale 435 m and 451 m, 21 of their 45 good landings) */
    let w=w0; const nd=thT-(th0+w0*T); if(Math.abs(nd)>mx) w=clamp(w0+(nd-mx*Math.sign(nd))/T,Math.min(w0,wn),Math.max(w0,wn,GOOD[H.k]?0:wn));
    P.w0=w; P.xt=xt; P.L=L; P.thT=thT; P.dl=clamp(thT-(th0+w*T),-mx,mx); P.hh=(H.h||0)*Math.min(1,T*T/0.25); P.wd=(GOOD[H.k]?-WD*w:0)*T; ends(P);   /* (a good landing: he also takes half the turn out of it, so the front does not slap the slope) */
    if(it===2) break; const x1=hit(x=>thAt(P,x)); if(!(x1>=0&&x1<xt-0.1)) break; xt=x1; }
    /* (second team) WHAT LIES UNDER THE FLIGHT IS CLEARED: the arc clears it by 10 cm, but the hanging tyres of a bike turned as planned can sink lower (the front one onto the next mound's face in a
       rhythm lane, the middle mound of a triple): he pops the lip that much harder (a straight line in time: still one parabola), and the touch is found again */
    /* (and over the landing's own top: a bike that is to come down on the slope beyond it, not short of it, touches nothing before its rear tyre is over the edge; it used to set the rear tyre
       on the rounded top of a rhythm mound, flat, when the flight cleared the top by a few centimetres and the bike was already turned down to the slope: Anaheim, a fast man in the lane) */
    const eg=J.A&&J.A.edge>1&&!J.free&&H.k!=="short"&&J.d>=J.A.edge-0.2?J.A.edge+HW-0.1:-1;
    mc=9; tc=1; xc=0; for(let x=Math.max(x0+0.3,WB+0.6);x<Math.max(xm-0.25,eg);x+=0.25){ const t=(x-x0)/vx, ym=arcY(J,x)+off(x), a=thAt(P,x), c=Math.min(botF(ym,a)-gw(J.a+x+HW),botR(ym,a)-gw(J.a+x-HW)); if(c<mc){ mc=c; tc=t; xc=x; } }
    lim=true; for(let u=0.25;u<xc+HW;u+=0.25) if(gw(J.a+u)<J.ya-0.15){ lim=false; break; }
    return true; };
  if(!run()) return;
  /* (third team) THE LEAST POP THAT CLEARS IT: he popped the lip harder by what the hanging tyres lacked over the time to get there (a straight line), twice; over a landing's rounded
     top, where his flight runs almost with the slope beyond it, a few centimetres more over the top carried him metres on: half the good riders at Glendale's double at 320 m flew
     over its whole slope and came down at its foot, the front wheel on the flat and the next face (lap 2, 25 of 40). Now the least pop that clears it is found (halving the range
     between the pop that does not and the most he has, four times), by CLR over a mound under the flight and by CLRE over the landing's own top, so he comes down on the slope just
     behind it. (A measured lip is rounded and its ground falls away under the rear tyre: no more push there, it only flew them past the slope; the lip's own flat top under him is not
     popped over when that would carry him more than a metre past where he was to come down: the tyres brush it instead, as before. (The physicist of jumps, 2026-12-28: a measured
     jump that r3d-catch.js gave a landing ramp is cleared like this too: the flight passes over the ramp's rounded top, and the front tyre, hanging lowest with the bike turned down to
     the ramp, clipped it a metre short: High Point's triple at 383.5 m, perfect jumps front wheel first, 3 of 20 good landings, 1 now) */
  if(mc<CLR&&cr<cMax&&!(J.A&&J.A.real&&!J.A.ct)){
    const need=J.A&&J.A.edge>1&&xc>=J.A.edge-1?CLRE:CLR, cr0=cr, xt0=xt, lim0=lim; let a=cr, b=cMax;
    cr=b; if(run()&&mc>=need){ for(let k=0;k<4;k++){ cr=(a+b)/2; if(run()&&mc>=need) b=cr; else a=cr; } cr=b; }
    if(!run()||lim0&&xt>xt0+1.2){ cr=cr0; if(!run()) return; } }
  P.on=2; P.J=J; P.xd=xd; P.xm=xm; P.R=cr; P.t=0; P.lo=lo; P.dv=dv; P.now=0; P.imp=0; P.x=x0; P.cF=P.cR=false; P.lF0=P.lR0=null;
  const hit0=H.hit||1; P.hq=H.k==="perfect"?clamp(hit0*0.6,0.7,2.6):clamp(H.k==="short"?Math.max(hit0,3.4+1.6*(H.sev||0)):hit0,0.7,9);   /* (how hard, as race3d.js has always told the dust and the knees: now at the touch itself) */
  r.pO=0;
}
const GOOD={perfect:1,good:1}, FAR={short:1,long:1};
/* (third team) a good landing has the rear tyre down a moment before the front: the bike meets the slope 1.7 degrees nose up (RB), the front tyre 4 cm over the dirt as the rear one touches.
   Square to the slope the small errors of the picture (his line across the lane, the ruts) put the front tyre down first in half of the good landings */
const RB=0.03, WD=0.5;   /* (WD: how much of the turn he takes out by the touch: half; all of it brought the rear tyre down harder) */
/* (outdoors the measured landings are long and many run out flat further down, a drop off a crest most of all: half a wheelbase on can put the bike where the slope has already
   flattened. There the middle comes down between half a metre before the tyres' touch and half a wheelbase after it, wherever the slope under the rear tyre and under the whole bike
   runs most with the flight) */
const OUTO=[-0.5,-0.25,0,0.25,0.5,HW];
function outTo(J,gw){ let b=HW, bc=9; for(let k=0;k<OUTO.length;k++){ const o=OUTO[k], x=J.d+o, dn=Math.atan(arcD(J,x)), aR=Math.atan((gw(J.a+x-HW+0.3)-gw(J.a+x-HW-0.3))/0.6), aC=Math.atan((gw(J.a+x+HW)-gw(J.a+x-HW))/WB), c=Math.abs(aR-dn)+0.5*Math.abs(aC-dn)-(o===HW?0.01:0);
    if(c<bc&&(o===HW||aR<-0.035)){ bc=c; b=o; } } return b; }   /* (only onto ground that falls away: on a rising face an earlier place is lower, and going there would pull the bike down harder) */
/* A HOP NO JUMP PLANNED: off a roller, a rhythm mound he does not double, a jump he rolls. He soaks most of the face's push with his legs (SOAK: what is left of it over the dirt beyond),
   and what is left flies like any jump: a true parabola, one body, pitched to the dirt where it comes down (it used to fly on the springs up to a ceiling 0.6 m over the dirt and drop) */
const SOAK=0.35, FREEH={k:"good",e:0,h:0,hit:1,sev:0};
function planFree(P,r,C,Co,dt,gF,gR,vgF,vgR){
  const F=r.F, B=r.Rr; if(F.y+F.v*dt-gF-WR<TRAVEL||B.y+B.v*dt-gR-WR<TRAVEL||P.vD==null) return;   /* (N1: where the wheels are in this picture: down a slope it took a front tyre still on the dirt for one in the air, and the bike went on nose down on it, the back wheel 90 cm up) */
  const v=Math.max(3,r.vi!=null?r.vi:r.v||0); if(v<6) return;
  const vz=Math.min(P.vD,v); if(vz-(vgF+vgR)/2<1) return;   /* (rising off the dirt, not riding over it) */
  const lat=r.lat||0, sb=(Co.ground(C,r.s+3,lat)-Co.ground(C,r.s+1,lat))/2, vgB=sb*v; const tk=soak(C,Co,r.s,lat,v,vz); let ve=Math.max(vgB+SOAK*(vz-vgB),vz-tk);   /* (N1: his legs take 1.5 m/s out of it, no more: that goes over within a tenth of a second (dv in plan). At RedBud's brow it was 3 m/s in one picture, every rider was pulled down there) */
  const J=P.FJ||(P.FJ={a:0,ya:0,tan:0,v:1,d:1,H:FREEH,bad:0,free:1});
  J.a=r.s-v*dt; J.ya=(F.y+B.y)/2-HANG+(vz-ve)*clamp((vz-ve)/LEGS,TAU,0.22); J.tan=ve/v; J.v=v;   /* (the way he goes on once his legs have done their part) */
  let d=-1; for(let q=0;q<2;q++){ d=-1; let pc=1; for(let x=0.5;x<30;x+=0.25){ const c=arcY(J,x)-gwr(Co,C,J.a+x,lat); if(c<=0){ d=x-0.25+0.25*pc/Math.max(1e-6,pc-c); break; } pc=c; }
    /* (N1: a hilltop with a long way down behind it: where the landing would be hard he pulls the bike up under him harder: 2.4 m/s at most) */
    if(q||d<1.2) break; const wl=v*((gwr(Co,C,J.a+d+0.5,lat)-gwr(Co,C,J.a+d-0.5,lat))-arcD(J,d)), v2=Math.max(vgB+SOAK*(vz-vgB),vz-clamp(tk+(wl-4.5),tk,Math.max(tk,2.4))); if(!(v2<ve-0.05)) break; ve=v2; J.ya=(F.y+B.y)/2-HANG+(vz-ve)*clamp((vz-ve)/LEGS,TAU,0.22); J.tan=ve/v; }
  if(d<1.2) return; J.d=d; plan(P,r,C,Co,J,dt);
}
function gwr(Co,C,s,lat){ let m=-1e9; for(let k=0;k<5;k++){ const y=Co.ground(C,s+RING[k],lat)-RDROP[k]; if(y>m) m=y; } return m; }
/* (third team) PAST THE PLANNED TOUCH the bike no longer turns on at the lip's rate till a tyre finds the dirt: where the dirt stands lower than the plan reckoned (the lip's dirt lifted him and that
   is given back late; a drop runs on steeper) it went 32 degrees nose down onto a 20-degree slope and the front wheel came down 17 cm before the rear (Unadilla's drop at 1801 m). He holds the bike to
   the dirt under it now, from the turn and the rate he had at the planned touch, within about a tenth of a second (HOLD) */
const HOLD=0.1;
const thSl=(P,x)=>thOn(gwr(P.Co,P.C,P.Ja+x+HW,P.lat),gwr(P.Co,P.C,P.Ja+x-HW,P.lat))+P.e;
function ends(P){ const xt=P.x0+P.L, sl=thSl(P,xt); P.thE=P.th0+P.w0*P.L/P.vx+P.dl; P.slE=sl; P.rE=P.w0/P.vx+(P.wd-P.hh*Math.PI)/P.L-(thSl(P,xt+0.25)-sl)/0.25; }
function thAt(P,x){ const u=clamp((x-P.x0)/P.L,0,1); if(u<1||!P.Co) return P.th0+P.w0*(x-P.x0)/P.vx+P.dl*S5(u)+P.wd*HE(u)+P.hh*Math.sin(Math.PI*u);
  const dx=x-P.x0-P.L, lm=HOLD*P.vx, A=P.thE-P.slE; return thSl(P,x)+(A+(P.rE+A/lm)*dx)*Math.exp(-dx/lm); }
export function leapOn(r){ return !!(r.jLP&&r.jLP.on); }
/* (N1) a hop no jump planned that lasts a third of a second and more is a flight like any other: no steering, no gas, no brakes, up on the pegs (race3d.js r.air) */
export function hopOn(r){ const P=r.jLP; return !!(P&&P.on===2&&P.J&&P.J.free&&P.t>0.03&&P.L>0.33*P.vx); }
/* THE SPRINGS ANSWER A LANDING (the physicist of jumps, 2026-12-28): fork and shock sink in, the knees and elbows take the rest (r3d-rider-pose.js, by st.impact), the springs come back past
   their ride height ONCE, further and twice after a hard one, and settle. race3d.js axle() damps the rebound at 0.9 of critical (no return: the scale team's cure for a bike that bobbed
   after every landing); after a touch its first rebound (the first two after a 4 m/s one) is damped at RZ: 0.55 of critical after a soft one (a return of 1 to 3 cm), 0.38 after a hard one
   (3 to 4 cm, and a second one; measured at Pittsburgh, Daytona and Anaheim 1, 60 s of the field: before, 1.5 to 3 cm after a hard one). It never lifts a tyre
   (reb: the damper takes it all again before the spring could run out of travel; faceOn: none where the next face comes up under him first), so the second bounces stay as few
   as they were without it (Pittsburgh, Anaheim 1 and Daytona 117 in 60 s, 111 without it; 154 before reb and faceOn held it).
   Never in the whoops, at the gate or on the start (leapStep's free is off there). The dust, the clods and the knees are told how hard the tyre REALLY came down (P.imp, m/s square to the
   dirt), not only what the race made of the jump: a perfect jump onto flat dirt lands hard, and a good one that the slope met softly throws little dirt and hardly bends his
   knees (a mistake still lands at least as hard as the race says). Over a race that is less dirt than before, not more: Anaheim 1, 40 s, a camera beside one rider, triangles
   median 148.8k live, 143.8k now, draw calls the same (39, 48 at most) */
const RZ=[0.55,0.04,0.38], RT=1.2, RX=TRAVEL-SAG+0.02, RV=0.06;   /* rebound damping ratio at 0 m/s, less a m/s, at least; s at most it lasts; the drawn spring's length past which the damper takes it all again, and the s of rise its speed still carries */
function sink(A,m){ m=clamp(m||0,0,5); A.zr=Math.max(RZ[2],RZ[0]-RZ[1]*m); A.zn=m>=4?2:1; A.zt=RT; A.zp=-1; }
/* (no return where a face comes up under the bike before the first return is over, RF s at his pace: a rhythm lane, the next jump right after a landing. Up a face
   the spring barely stretches, so the damper hardly slows the bike, and the little speed the return adds carries it past full travel at the top: Pittsburgh's 464 m, a 4.6 m/s
   landing, the fork 34 cm out against its 30, and a hop off the crest behind it) */
const RF=0.6, RH=0.1;
function faceOn(r,C,Co,v){ const lat=r.lat||0, D=HW+Math.max(3,v||0)*RF; let lo=1e9; for(let d=-HW;d<=D;d+=0.5){ const y=gwr(Co,C,r.s+d,lat); if(y<lo) lo=y; else if(y-lo>RH) return true; } return false; }
export function reb(A,h,ZR,dv,Ls){ if(!(A.zn>0)) return ZR; A.zt-=h; if(dv<0&&A.zp>=0) A.zn--; A.zp=dv; if(!(A.zt>0)) A.zn=0; return A.zn>0&&Ls+(A.zq||0)+RV*Math.max(0,dv)<=RX?A.zr:ZR; }   /* (a rebound is over when the spring turns to compress again. RX: once the spring as it is drawn, with the rise its speed still carries, would stand 2 cm past its ride height (A.zq: what the brakes or the gas have moved onto or off this end, race3d.js r.wf / r.wr) the damper catches it: braking after a landing already stretches the rear 9 cm, and the return on top of that ran the shock out of travel and lifted the tyre 4 to 20 cm, 0.3 s after one landing in six) */
export function leapLand(r){ const P=r.jLP; if(!P||!P.on) return -1; const q=P.now?P.hq:0; P.now=0; if(P.on===3&&!r.air) P.on=0; return q; }
export function leapStep(r,C,Co,aF,aR,gF,gR,vgF,vgR,dt,v,kg,axle,free){
  if(!free){ r.F.zn=0; r.Rr.zn=0; }   /* (no landing's return in the whoops, at the gate, on the start) */
  r.F.zq=-clamp(r.wf||0,-0.09,0.12); r.Rr.zq=clamp(r.wr||0,-0.06,0.09);   /* (as race3d.js draws them: the weight on each end) */
  let P=r.jLP;
  if(!P) P=r.jLP={yP:null,dtP:0,vD:null,ta:TAU,on:0,J:null,x0:0,xt:0,xd:1,xm:0,R:0,L:1,vx:1,t:0,th0:0,w0:0,lo:0,dv:0,thT:0,dl:0,hh:0,wd:0,hq:0,now:0,imp:0,x:0,cF:false,cR:false};
  { const ym=(r.F.y+r.Rr.y)/2; P.vD=P.yP!=null&&P.dtP>0?(ym-P.yP)/P.dtP:null; P.yP=ym; P.dtP=dt; }   /* (the middle's real rise over the last frame) */
  if(P.on&&r.jF&&r.jF!==P.J){ P.on=0; P.now=0; }   /* (a new flight began under it) */
  /* the flight begins where the rear tyre really leaves the dirt: the jump's lip as the race reads it can stand up to a metre before the face's crest, and while the dirt under the rear still rises
     faster than the flight would, the face is still pushing it */
  if(P.on===0){ const J=r.jF; if(aF&&aR&&J&&J===r.jR&&J.H&&!J.bad&&!r.roll&&!r.crashPlan&&J!==P.J&&vgR<=arcD(J,Co.wrap(C,r.s-J.a))*Math.max(3,r.vi!=null?r.vi:v||J.v)+0.3) plan(P,r,C,Co,J,dt);
    else if(free&&!aF&&!aR&&!r.roll&&!r.crashPlan&&!r.air) planFree(P,r,C,Co,dt,gF,gR,vgF,vgR);
    if(P.on===0) return false; }
  const F=r.F, B=r.Rr;
  if(P.on===2){ const J=P.J, vx=Math.max(3,r.vi!=null?r.vi:v||P.vx), x=Co.wrap(C,r.s-J.a); P.t+=dt; P.x=x;
    const u=clamp((x-P.x0)/P.L,0,1), tx=(x-P.x0)/P.vx, q=Math.exp(-tx/P.ta); let ym=arcY(J,x)+P.lo+P.R*tx+(P.dv-P.R)*P.ta*(1-q), vm=arcD(J,x)*vx+(P.R+(P.dv-P.R)*q)*vx/P.vx;
    const th=thAt(P,x), dth=x>P.x0+P.L&&P.Co?(thAt(P,x+0.05)-thAt(P,x-0.05))*10*vx:(P.w0/P.vx+(P.dl*S5d(u)+P.wd*HEd(u)+P.hh*Math.PI*Math.cos(Math.PI*u))/P.L)*vx;
    const tq=Math.tan(th), s2=(1+tq*tq)*HW*dth, vF=vm+s2, vR=vm-s2; let yF=ym+HW*tq, yR=ym-HW*tq, lF=yF-gF-WR, lR=yR-gR-WR;
    if(P.lF0==null){ P.lF0=lF; P.lR0=lR; }
    /* a tyre not yet off the dirt (the rear on the lip and the table's top after it) is never pressed into it deeper than it was at the lip: the dirt holds the bike up, and his soak ends there */
    /* (second team: and what the dirt lifts is given back before the touch, which stays where it was planned: a man too fast for a small table, his flight a few centimetres over its flat top,
       used to be carried along the top and then flew off its far end 3 to 4 m past the landing into the bottom: Anaheim, a quarter of the passes over that table) */
    { const dF=P.cF?0:Math.min(P.lF0,TRAVEL-SAG)-lF, dR=P.cR?0:Math.min(P.lR0,TRAVEL-SAG)-lR, d=Math.max(dF,dR,0);
      if(d>0){ const k=phi((P.xd-P.x0)/P.vx)-phi(tx), dc=k>0.12?-d/k:0; P.lo+=d-dc*phi(tx); P.R+=dc; ym+=d; yF+=d; yR+=d; lF+=d; lR+=d; } }
    const kF=botF(ym,th)-gF, kR=botR(ym,th)-gR;   /* (the drawn tyres over their dirt) */
    if(kF>=0) P.cF=true; if(kR>=0) P.cR=true; const stuck=J.free?P.t>0.1&&!(P.cF&&P.cR):P.t>0.12&&!P.cF||P.t>0.3&&!P.cR;   /* (N1: a hop with one tyre still on the dirt is none; nor is a jump: a slow man who came down right on the next lip kept his front wheel on the dirt, and the plan turned the bike about it, the back wheel two metres up) */   /* (a tyre touches only once it has been off the dirt: the rear one starts on the lip) */
    const lz=x>=P.xm-0.25, tF=P.cF&&(lz&&kF<0||lF<0.05), tR=P.cR&&(lz&&kR<0||lR<0.05);   /* (before the landing a tyre that brushes a top is taken by its spring as it is drawn: wheelExt; the flight goes on) */
    if(!tF&&!tR&&!stuck&&x<P.xt+6){ F.y=yF; F.v=vF; B.y=yR; B.v=vR; F.fly=B.fly=1; F.lo=B.lo=null; return true; }
    /* a tyre is on the dirt: from the state of the last frame both ends go on as springs (the one still up falls free till it touches) */
    P.on=3; P.now=1; P.imp=Math.max(tF?vgF-F.v:0,tR?vgR-B.v:0,0); P.hq=GOOD[J.H&&J.H.k]?clamp(P.imp,0.7,9):Math.max(P.hq,Math.min(9,P.imp)); if(!faceOn(r,C,Co,v)){ sink(F,P.imp); sink(B,P.imp); } }
  const sub=Math.max(1,Math.ceil(dt/(1/120))), h=dt/sub;
  for(let k=0;k<sub;k++){ axle(F,null,gF,vgF,h,v,kg); axle(B,null,gR,vgR,h,v,kg); }
  return true;
}
/* A MAN TOO SLOW FOR THE JUMP (race3d.js jumpNear, 17b: in the pack of the first lap or after a fall he does not try it; he comes down on the back of a mound on the way that he can reach). The place
   used to be chosen by the arc that would end there, but the flight he really flies must clear the lip's own rounded top first and then ends further on: at Anaheim it ended in the flat a metre and a
   half before the next mound and the front wheel went into that mound's face (6 to 10 m/s across the dirt, one landing in ten of the slow ones). Now every place is tried with the flight he would
   really fly (fl: race3d.js flightOf), and the one whose landing runs most with the dirt, under the rear tyre and under the whole bike, is his. g: the dirt, metres from the lip */
/* (the physicist of jumps, 2026-12-28: dirt that rises into his flight counts twice what falls away under it: in a rhythm lane the slow ones came down on the next mound's face, the rear tyre
   30 to 40 cm up when the front one met it (Glendale 435 m and 451 m, 22 of the 23 good landings there that came down front first); now they single it, on the back of the mound they can reach) */
const FACE=x=>x>0?2*x:-x;
export function leapNear(A,v,to,g,fl){
  const ya=g(0); if(!(to>5)||!(v>3)||(g(to)-ya)/to+G*to/(2*v*v)<A.tan+0.13) return to;
  let best=to, bc=1e9;
  for(let u=to;u>=2;u-=0.5){ const p=fl(u); if(!p||!(p.d>1)) continue;
    const d=p.d, dn=Math.atan(p.tan-G*d/(p.v*p.v)), aR=Math.atan((g(d+0.3)-g(d-0.3))/0.6), aC=Math.atan((g(d+WB)-g(d))/WB), c=Math.max(FACE(aR-dn),FACE(aC-dn))+0.012*Math.abs(to-d);
    if(c<bc-0.002){ bc=c; best=u; } }
  return best; }
/* THE WHOOPS' WAY IN AND OUT (second team; race3d.js ride(): rs = the skim line under this wheel as it was, g = its dirt, s = its place, off = where it sits on the bike, v = his speed).
   IN: the skim line rose from the dirt onto the tops over the first whoop and a half; at the 10 to 12 m/s riders bring into a stadium's whoops that ramp threw the bike 40 cm over the tops with
   the nose 22 to 27 degrees up, every rider, every lap (Anaheim). Now the bike leaves the first, lower whoop's face the way it leaves a lip, just steep enough that its middle tops out over the
   tops' line, and floats onto it: one parabola of 9.81 (the face that stands above that line is taken by the springs and his legs, ABS at most; the rest of the face pushes as before).
   OUT: it left the last top along a line that fell faster than any bike can, and dropped nose first; now it leaves the last top level and comes down on a parabola, both wheels together.
   IN, 2026-12-28 (the physicist of jumps): the parabola still threw the bike: the springs that took the face gave it back as it left, and the axles flew on 0.2 to 0.45 m over the tops' line (every
   rider at Pittsburgh, where the field comes in at 13 to 19 m/s and still on the gas), came down two tops later and bounced; the head rose 20 to 35 cm and the body was thrown into its jump pose.
   Now the line he rides climbs from the dirt WIN metres before the first top onto the tops' line at the second, one smootherstep (at 19 m/s it slows its climb at just under 1 g, so the springs never
   let go of it); the first, lower top pokes through it ABS at most, as every top does; over the second top it hands over to the line of the middle. Measured 60 s at Pittsburgh, Anaheim 1, Glendale:
   bike and head over the line on the way in 20 to 42 cm before, 4 to 6 now; the head's quickest climb 2.8 to 3.7 m/s before, 1.9 now. */
const ABS=0.16, FO={};
/* THE WHOOPS SKIMMED AT HIS PACE (the physicist of jumps, 2026-12-28; race3d.js ride() and whoopW()). Foxborough's whoops are Anaheim's (0.7 m, 4.7 m apart) but they come out of a slow turn:
   the field reaches them at 7 to 14 m/s, Anaheim's at 14 to 19. Below 14 m/s the line the springs ride used to sag deeper into each trough and every top pushed harder, and below 9 m/s it
   went over to the dirt itself: at 7 to 10 m/s the springs threw the bike off one top over the next and it hopped every second whoop, 0.4 to 0.8 m up and down with the nose 20 to 27 degrees up
   and down, the head 20 cm (Anaheim: 4). A man skims the tops at any pace he can: the slower he goes, the longer each whoop takes and the nearer it comes to the springs' own beat (1.6 Hz), so
   the less of each top they are given (WQ: all of the line's sag and push at 14 m/s and over, (v/14)^2 of it below); the drawn wheels go on working the dirt under him (wheelExt). He rides the
   dirt only below 3.5 m/s (a remount at a walk), skims from 6.5 (WP) */
const WP=[3.5,6.5], WQ=14, WIN=6;
export function whoopPace(v){ return sstep(WP[0],WP[1],v); }
export function whoopK(v){ const q=v/WQ; return q>=1?1:q>0?q*q:0; }
export function whoopIn(C,Co,s,off,v,lat,g,rs,skd){
  const L=C.feats; let f=null; for(let k=0;k<L.length;k++){ const q=L[k]; if(q.k==="whoops"&&q.crests&&q.crests.length>2&&s>q.from-WIN&&s<q.to+9){ f=q; break; } }
  if(!f||!(v>5)) return rs;
  const cr=f.crests, c1=cr[0], c2=cr[1], cn=cr[cr.length-1];
  if(s<c2[0]+1){ const a=c1[0]-WIN; if(s<a) return rs;   /* IN (2026-12-28) */
    const y0=Co.frame(C,a,FO).y, L=Co.frame(C,s,FO).y+c2[1]-skd, R=Math.max(y0+(L-y0)*S5(Math.min(1,(s-a)/(c2[0]-a))),g-ABS); return R+(rs-R)*sstep(c2[0]-1,c2[0]+1,s); }
  if(s>cn[0]-1){ const sm=s-off, u=Math.max(0,sm-cn[0]), X=Co.frame(C,cn[0],FO).y+cn[1]-skd+0.05-G*u*u/(2*v*v); return Math.max(X,g-ABS*clamp(1-(s-cn[0])/2.5,0,1)); }   /* (the last top's poke is the springs', as on the way in: it no longer kicks the rear up as he leaves) */
  return rs; }
