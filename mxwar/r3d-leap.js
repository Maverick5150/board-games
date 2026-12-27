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
import {clamp} from "./r3d-util.js";
const G=9.81, SAG=BIKE.SAG, WB=BIKE.WB, HW=BIKE.WB/2, WR=BIKE.WR, TRAVEL=BIKE.TRAVEL, HANG=BIKE.TRAVEL+BIKE.WR;
const TAU=0.08;      /* s: the lip's last push (the rear tyre still on the face, the shock giving back what it took) is soaked or popped by his legs this quickly */
const AMAX=8;        /* rad/s2: the most the rider turns the bike in the air: the rear brake about 5, the gas about 3, the rest his body pushing the bike away under him (a smootherstep peaks at 5.77 x its angle / T^2) */
const RING=[-0.24,-0.12,0,0.12,0.24], RDROP=RING.map(d=>WR-Math.sqrt(WR*WR-d*d));   /* (the dirt a tyre rests on: the highest point of its circle over five points, as race3d.js wheelGround) */
const S5=u=>u*u*u*(u*(u*6-15)+10), S5d=u=>30*u*u*(u-1)*(u-1);
const HE=u=>u*u*u*(-4+u*(7-3*u)), HEd=u=>u*u*(-12+u*(28-15*u));   /* (0 at both ends, its slope 0 then 1, no jerk at either end: how the rate at the touch is set) */
const arcY=(J,x)=>J.ya+x*J.tan-G*x*x/(2*J.v*J.v), arcD=(J,x)=>J.tan-G*x/(J.v*J.v);
/* the plan, once, when the rear wheel leaves the lip */
function plan(P,r,C,Co,J,dt){
  const F=r.F, B=r.Rr, vx=Math.max(3,r.vi!=null?r.vi:r.v||J.v), x1=Co.wrap(C,r.s-J.a), x0=x1-vx*Math.max(0,dt);   /* (the springs' state is the last frame's: so is its place on the arc) */
  if(!(x1>=0&&x1<J.d)) return;
  const th0=Math.atan2(F.y-B.y,WB), c=Math.cos(th0), wn=-G/vx, w0=clamp((F.v-B.v)/WB*c*c,wn-0.9,wn+0.9);   /* (the rate the lip left it with: the front already flying, the back still pushed up the face) */
  /* THE BIKE'S MIDDLE: the arc is the path of the tyres (it leaves the lip's dirt and meets the landing's), the middle flies above it. It leaves the lip where it is (lo over the arc, the springs as the
     face left them), the lip's last push blends in (dv), and it climbs away from the arc evenly (a straight line in time added to a parabola: still a parabola, true gravity: the rider's pop) until at the
     arc's own touch it is the springs' full stroke over it: the hanging tyres then fly over all the arc clears and come down where it comes down */
  /* (the push is read from how fast the bike's middle really rose over the last frame, as it was drawn: on a steep face the springs sit on their stop and their own speed says little) */
  const lo=(F.y+B.y)/2-arcY(J,x0), dv=clamp((P.vD!=null?P.vD:(F.v+B.v)/2)-arcD(J,x0)*vx,-1.5,1.5), xd=Math.max(J.d,x0+0.5), Td=(xd-x0)/vx, E=1-Math.exp(-Td/TAU), cr=(HANG-lo-dv*TAU*E)/Math.max(0.05,Td-TAU*E), H=J.H||{}, e=H.e||0, lat=r.lat||0, xm=Math.max(x0+0.25,xd-2.5);
  /* (the middle's height over the arc: lo + cr t, a straight line in time on a parabola, so still the parabola of 9.81; the lip's own push dv goes over into cr within TAU: his legs) */
  const off=x=>{ const t=(x-x0)/vx; return lo+cr*t+(dv-cr)*TAU*(1-Math.exp(-t/TAU)); }, gw=s=>{ let m=-1e9; for(let k=0;k<5;k++){ const y=Co.ground(C,s+RING[k],lat)-RDROP[k]; if(y>m) m=y; } return m; };
  /* where its tyres, at full stroke under a bike turned to the dirt's own slope there (plus the kind's error), meet the landing: the first such place in the last 2.5 m before the arc's touch or after it;
     then the same with the bike turned as the plan itself turns it on the way (a rear wheel over a landing's top edge meets it sooner): that place, and the slope there, is the plan (three rounds) */
  const hit=(th)=>{ let pc=1; for(let x=xm;x<xd+HW+4;x+=0.25){ const gf=gw(J.a+x+HW), gr=gw(J.a+x-HW), t=HW*Math.tan(th?th(x):Math.atan2(gf-gr,WB)+e), y=arcY(J,x)+off(x), cl=Math.min(y+t-HANG-gf,y-t-HANG-gr);
    if(cl<=0) return x===xm?x:x-0.25+0.25*pc/Math.max(1e-6,pc-cl); pc=cl; } return -1; };
  let xt=hit(null); if(xt<0) return;
  P.x0=x0; P.vx=vx; P.th0=th0; P.w0=w0; P.hh=0;
  for(let it=0;it<3;it++){ const L=Math.max(0.3,xt-x0), T=L/vx, thT=Math.atan2(gw(J.a+xt+HW)-gw(J.a+xt-HW),WB)+e, mx=AMAX*T*T/5.77;
    /* a lip that kicks the back up harder than he can answer in the air: he answered it on the lip (the gas as the rear leaves it), up to the rate a smooth lip gives (wn); only what is
       left after that shows (a landing the race calls good is never a nose-first slap from a kick) */
    let w=w0; const nd=thT-(th0+w0*T); if(Math.abs(nd)>mx) w=clamp(w0+(nd-mx*Math.sign(nd))/T,Math.min(w0,wn),Math.max(w0,wn));
    P.w0=w; P.xt=xt; P.L=L; P.thT=thT; P.dl=clamp(thT-(th0+w*T),-mx,mx); P.hh=(H.h||0)*Math.min(1,T*T/0.25); P.wd=(GOOD[H.k]?-0.5*w:0)*T;   /* (a good landing: he also takes half the turn out of it, so the front does not slap the slope) */
    if(it===2) break; const x1=hit(x=>thAt(P,x)); if(!(x1>=0&&x1<xt-0.1)) break; xt=x1; }
  P.on=2; P.J=J; P.xd=xd; P.xm=xm; P.R=cr; P.t=0; P.lo=lo; P.dv=dv; P.now=0; P.imp=0; P.x=x0; P.cF=P.cR=false; P.lF0=P.lR0=null;
  const hit0=H.hit||1; P.hq=H.k==="perfect"?clamp(hit0*0.6,0.7,2.6):clamp(H.k==="short"?Math.max(hit0,3.4+1.6*(H.sev||0)):hit0,0.7,9);   /* (how hard, as race3d.js has always told the dust and the knees: now at the touch itself) */
  r.pO=0;
}
const GOOD={perfect:1,good:1};
/* A HOP NO JUMP PLANNED: off a roller, a rhythm mound he does not double, a jump he rolls. He soaks most of the face's push with his legs (SOAK: what is left of it over the dirt beyond),
   and what is left flies like any jump: a true parabola, one body, pitched to the dirt where it comes down (it used to fly on the springs up to a ceiling 0.6 m over the dirt and drop) */
const SOAK=0.35, FREEH={k:"good",e:0,h:0,hit:1,sev:0};
function planFree(P,r,C,Co,dt,gF,gR,vgF,vgR){
  const F=r.F, B=r.Rr; if(F.y-gF-WR<TRAVEL-0.02||B.y-gR-WR<TRAVEL-0.02||P.vD==null) return;
  const v=Math.max(3,r.vi!=null?r.vi:r.v||0); if(v<6) return;
  const vz=P.vD; if(vz-(vgF+vgR)/2<1) return;   /* (rising off the dirt, not riding over it) */
  const lat=r.lat||0, sb=(Co.ground(C,r.s+3,lat)-Co.ground(C,r.s+1,lat))/2, vgB=sb*v, ve=vgB+SOAK*(vz-vgB);
  const J=P.FJ||(P.FJ={a:0,ya:0,tan:0,v:1,d:1,H:FREEH,bad:0,free:1});
  J.a=r.s-v*dt; J.ya=(F.y+B.y)/2-HANG; J.tan=ve/v; J.v=v;
  let d=-1, pc=1; for(let x=0.5;x<30;x+=0.25){ const c=arcY(J,x)-gwr(Co,C,J.a+x,lat); if(c<=0){ d=x-0.25+0.25*pc/Math.max(1e-6,pc-c); break; } pc=c; }
  if(d<1.2) return; J.d=d; plan(P,r,C,Co,J,dt);
}
function gwr(Co,C,s,lat){ let m=-1e9; for(let k=0;k<5;k++){ const y=Co.ground(C,s+RING[k],lat)-RDROP[k]; if(y>m) m=y; } return m; }
function thAt(P,x){ const u=clamp((x-P.x0)/P.L,0,1); return P.th0+P.w0*(x-P.x0)/P.vx+P.dl*S5(u)+P.wd*HE(u)+P.hh*Math.sin(Math.PI*u); }
export function leapOn(r){ return !!(r.jLP&&r.jLP.on); }
export function leapLand(r){ const P=r.jLP; if(!P||!P.on) return -1; const q=P.now?P.hq:0; P.now=0; if(P.on===3&&!r.air) P.on=0; return q; }
export function leapStep(r,C,Co,aF,aR,gF,gR,vgF,vgR,dt,v,kg,axle,free){
  let P=r.jLP;
  if(!P) P=r.jLP={yP:null,dtP:0,vD:null,on:0,J:null,x0:0,xt:0,xd:1,xm:0,R:0,L:1,vx:1,t:0,th0:0,w0:0,lo:0,dv:0,thT:0,dl:0,hh:0,wd:0,hq:0,now:0,imp:0,x:0,cF:false,cR:false};
  { const ym=(r.F.y+r.Rr.y)/2; P.vD=P.yP!=null&&P.dtP>0?(ym-P.yP)/P.dtP:null; P.yP=ym; P.dtP=dt; }   /* (the middle's real rise over the last frame) */
  if(P.on&&r.jF&&r.jF!==P.J){ P.on=0; P.now=0; }   /* (a new flight began under it) */
  /* the flight begins where the rear tyre really leaves the dirt: the jump's lip as the race reads it can stand up to a metre before the face's crest, and while the dirt under the rear still rises
     faster than the flight would, the face is still pushing it */
  if(P.on===0){ const J=r.jF; if(aF&&aR&&J&&J===r.jR&&J.H&&!J.bad&&!r.roll&&!r.crashPlan&&J!==P.J&&vgR<=arcD(J,Co.wrap(C,r.s-J.a))*Math.max(3,r.vi!=null?r.vi:v||J.v)+0.3) plan(P,r,C,Co,J,dt);
    else if(free&&!aF&&!aR&&!r.roll&&!r.crashPlan&&!r.air) planFree(P,r,C,Co,dt,gF,gR,vgF,vgR);
    if(P.on===0) return false; }
  const F=r.F, B=r.Rr;
  if(P.on===2){ const J=P.J, vx=Math.max(3,r.vi!=null?r.vi:v||P.vx), x=Co.wrap(C,r.s-J.a); P.t+=dt; P.x=x;
    const u=clamp((x-P.x0)/P.L,0,1), tx=(x-P.x0)/P.vx, q=Math.exp(-tx/TAU); let ym=arcY(J,x)+P.lo+P.R*tx+(P.dv-P.R)*TAU*(1-q), vm=arcD(J,x)*vx+(P.R+(P.dv-P.R)*q)*vx/P.vx;
    const th=thAt(P,x), dth=(P.w0/P.vx+(P.dl*S5d(u)+P.wd*HEd(u)+P.hh*Math.PI*Math.cos(Math.PI*u))/P.L)*vx;
    const tq=Math.tan(th), s2=(1+tq*tq)*HW*dth, vF=vm+s2, vR=vm-s2; let yF=ym+HW*tq, yR=ym-HW*tq, lF=yF-gF-WR, lR=yR-gR-WR;
    if(P.lF0==null){ P.lF0=lF; P.lR0=lR; }
    /* a tyre not yet off the dirt (the rear on the lip and the table's top after it) is never pressed into it deeper than it was at the lip: the dirt holds the bike up, and his soak ends there */
    { const dF=P.cF?0:Math.min(P.lF0,TRAVEL-SAG)-lF, dR=P.cR?0:Math.min(P.lR0,TRAVEL-SAG)-lR, d=Math.max(dF,dR,0); if(d>0){ P.lo+=d; ym+=d; yF+=d; yR+=d; lF+=d; lR+=d; } }
    if(lF>=TRAVEL) P.cF=true; if(lR>=TRAVEL) P.cR=true;   /* (a tyre touches only once it has been off the dirt: the rear one starts on the lip) */
    const lz=x>=P.xm-0.25, tF=P.cF&&(lz&&lF<TRAVEL||lF<0.05), tR=P.cR&&(lz&&lR<TRAVEL||lR<0.05);   /* (before the landing a tyre that brushes a top is taken by its spring as it is drawn: wheelExt; the flight goes on) */
    if(!tF&&!tR&&x<P.xt+6){ F.y=yF; F.v=vF; B.y=yR; B.v=vR; F.fly=B.fly=1; F.lo=B.lo=null; return true; }
    /* a tyre is on the dirt: from the state of the last frame both ends go on as springs (the one still up falls free till it touches) */
    P.on=3; P.now=1; P.imp=Math.max(tF?vgF-F.v:0,tR?vgR-B.v:0,0); }
  const sub=Math.max(1,Math.ceil(dt/(1/120))), h=dt/sub;
  for(let k=0;k<sub;k++){ axle(F,null,gF,vgF,h,v,kg); axle(B,null,gR,vgR,h,v,kg); }
  return true;
}
