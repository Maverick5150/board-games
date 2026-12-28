/* MOTOCROSS WAR 3D — THE RIDER'S POSE (owner: rider): the skeleton driven every frame. No THREE objects, plain arrays (40 riders must stay cheap on a Fire TV).
   Riding: the pelvis, the torso's pitch / roll and the head are DAMPED SPRINGS in the bike's frame that chase the stance (seated, standing, crouched, extended in the
   air, forward on the tank in a flat turn) and feel the bike's own acceleration (a landing pushes the pelvis down through the legs, a hard brake throws the shoulders
   forward, the air takes the weight off so the legs extend); the arms and legs are two-bone IK to the grips and the pegs with elbows up and out and knees forward;
   a reach constraint keeps the hands on the bars and the feet on the pegs whatever the springs do. A crash (the script in race3d.js gives a body frame and limb
   parameters): the hands and feet are under-damped springs in the WORLD frame (limbs lag and flop behind the tumbling body). The result: per bone a 3 x 4 skinning
   matrix (world) written into the rider's row of the bone texture (r3d-riders.js). Bike frame: +X forward, +Y up, +Z right; angles in radians. */
import {BN,NB,REST,LEN} from "./r3d-rider-model.js";
import {BIKE,KICK,kickTip,steerOf,steerXYZ,gripAt,barShake} from "./r3d-bike.js";
import {traitsOf,poseStyle} from "./r3d-style.js";   /* number 19: his own riding style */
import {newGateLife,gateStep,gateFeet,gv,GC,GATE} from "./r3d-rider-gate.js";   /* package 4: how twenty men wait at the gate */
import {neckIn} from "./r3d-hand.js";   /* how far his helmet sits down on his shoulders (one rule for the pose and for the microphone in front of the chin bar) */

const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const lerp=(a,b,t)=>a+(b-a)*t;

/* ---------------- 3 x 3 (row-major, columns = the frame's axes) ---------------- */
function Rx(m,a){ const c=Math.cos(a), s=Math.sin(a); m[0]=1; m[1]=0; m[2]=0; m[3]=0; m[4]=c; m[5]=-s; m[6]=0; m[7]=s; m[8]=c; }
function Rz(m,a){ const c=Math.cos(a), s=Math.sin(a); m[0]=c; m[1]=-s; m[2]=0; m[3]=s; m[4]=c; m[5]=0; m[6]=0; m[7]=0; m[8]=1; }
function Ry(m,a){ const c=Math.cos(a), s=Math.sin(a); m[0]=c; m[1]=0; m[2]=s; m[3]=0; m[4]=1; m[5]=0; m[6]=-s; m[7]=0; m[8]=c; }
function mm(A,B,o){ for(let r=0;r<3;r++) for(let c=0;c<3;c++) o[r*3+c]=A[r*3]*B[c]+A[r*3+1]*B[3+c]+A[r*3+2]*B[6+c]; return o; }
const T1=new Float64Array(9), T2=new Float64Array(9), T3=new Float64Array(9);
/* the rotation for a body part: roll about x, then pitch forward about z (the parent's frame times Rx(roll) times Rz(-pitch), then a yaw) */
function body(o,parent,pitch,roll,yaw){ Rz(T1,-pitch); Rx(T2,roll); mm(T2,T1,T3); if(yaw){ Ry(T1,yaw); mm(T3,T1,T2); T3.set(T2); } return mm(parent,T3,o); }
function mulv(R,x,y,z,o){ o[0]=R[0]*x+R[1]*y+R[2]*z; o[1]=R[3]*x+R[4]*y+R[5]*z; o[2]=R[6]*x+R[7]*y+R[8]*z; }

/* two-bone IK: root a, target t, lengths l1 l2, pole p -> the middle joint in out; returns the clamped distance */
function ik2(a,t,l1,l2,p,out){
  let dx=t[0]-a[0], dy=t[1]-a[1], dz=t[2]-a[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;
  const dmax=l1+l2-0.002, dmin=Math.abs(l1-l2)+0.03;
  if(d>dmax){ const k=dmax/d; dx*=k; dy*=k; dz*=k; d=dmax; } else if(d<dmin){ const k=dmin/d; dx*=k; dy*=k; dz*=k; d=dmin; }
  const ex=dx/d, ey=dy/d, ez=dz/d, x=(l1*l1-l2*l2+d*d)/(2*d), h=Math.sqrt(Math.max(0,l1*l1-x*x));
  const pd=p[0]*ex+p[1]*ey+p[2]*ez; let nx=p[0]-pd*ex, ny=p[1]-pd*ey, nz=p[2]-pd*ez, nl=Math.sqrt(nx*nx+ny*ny+nz*nz);
  if(nl<1e-6){ nx=-ex*ey; ny=1-ey*ey; nz=-ez*ey; nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1; }
  out[0]=a[0]+ex*x+nx/nl*h; out[1]=a[1]+ey*x+ny/nl*h; out[2]=a[2]+ez*x+nz/nl*h; return d;
}
/* a bone frame for a limb pointing along d (child direction): +Y = -d (so the rest pose, hanging down, is the identity), +X = the hint made perpendicular, +Z = X x Y */
function frameDir(R,dx,dy,dz,hx,hy,hz){
  const l0=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; const yx=-dx/l0, yy=-dy/l0, yz=-dz/l0;
  const d=hx*yx+hy*yy+hz*yz; let xx=hx-d*yx, xy=hy-d*yy, xz=hz-d*yz, l=Math.sqrt(xx*xx+xy*xy+xz*xz);
  if(l<1e-4){ xx=-yy; xy=yx; xz=0; l=Math.sqrt(xx*xx+xy*xy)||1; }
  xx/=l; xy/=l; xz/=l;
  const zx=xy*yz-xz*yy, zy=xz*yx-xx*yz, zz=xx*yy-xy*yx;
  R[0]=xx; R[3]=xy; R[6]=xz; R[1]=yx; R[4]=yy; R[7]=yz; R[2]=zx; R[5]=zy; R[8]=zz;
}
/* a critically-ish damped spring step (x, v: the state in a[i], a[i+1]) */
function spring(S,i,target,w,z,dt,extra){
  const n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n; let x=S[i], v=S[i+1];
  for(let k=0;k<n;k++){ const a=w*w*(target-x)-2*z*w*v+extra; v+=a*h; x+=v*h; }
  S[i]=x; S[i+1]=v; return x;
}

/* ---------------- the rider's state (one per rider) ---------------- */
/* milestone 2: every rider has his own STYLE (deterministic from his index: no two riders in a pack ride alike): how wide his elbows go, how high he
   carries them, how deep he crouches, how far forward he leans, how quickly he gets up on the pegs, where he looks, how far back his hips sit */
function riderStyle(i){
  const h=k=>{ const x=Math.sin((i+1)*12.9898+k*78.233)*43758.5453; return x-Math.floor(x); };
  return {flare:0.78+0.44*h(1), crouch:(h(2)-0.5)*0.10*PT.sp, pitch:(h(3)-0.5)*0.16*PT.sp+PT.bar, lag:0.05+0.17*h(4), head:(h(5)-0.5)*0.10, up:0.85+0.30*h(6), hip:(h(7)-0.5)*0.07*PT.sp, knee:(h(8)-0.5)*0.10*PT.sp,
    absorb:0.88+0.24*h(9), shift:0.80+0.40*h(10), bob:0.7+0.6*h(11), look:0.04+0.07*h(12), fwdSit:(h(13)-0.5)*0.06*PT.fsk,
    stO:(h(14)-0.5)*0.5, rch:(h(15)-0.5)*0.07, eLR:(h(16)-0.5)*0.05, hLk:(h(17)-0.5)*0.10, hRo:(h(18)-0.5)*0.10, tro:(h(19)-0.5)*0.05};   /* (package 4: see poseStyle in r3d-style.js) */   /* brief 87: absorb = how much the legs and arms take out of a bump, shift = how far the body swings with the bike's acceleration, bob / look = the idle life, fwdSit = where he sits on the seat */
}
/* (number 19: a rider without a name keeps the old index style; the new numbers are neutral) */
const NEUTRAL={whB:0.07,whD:0.04,inF:0.04,sitK:1,hbZ:0.03,legK:1.0,legQ:1.0,loose:1.0,pre:1.0,air:1.0,airH:0,airP:0,tire:0.5};
export function newRig(i,name,dev,year){
  return {init:false, S:new Float64Array(24),   /* springs: [x,v] pairs: 0 pelvis x, 2 y, 4 z, 6 pitch, 8 roll, 10 head pitch, 12 head yaw, 14 shoulder sway, 16 stand */
    pp:[0,0,0], pv:[0,0,0], a:[0,0,0], afx:0, afy:0, pL:0, airP:false, sfv:0, hr:0, ph:i*1.7+0.3, tw:0, fl:new Float64Array(12), flv:new Float64Array(12), fl0:false, w:0, hand:[0,0,0,0,0,0], foot:[0,0,0,0,0,0], err:{hand:0,foot:0},
    sty:name!=null&&name!==""?poseStyle(traitsOf(name,dev,year),name,PT):Object.assign(riderStyle(i),NEUTRAL), sf:0, mode:"", bl:null, to:newTear(i), wk:newWork(i), eph:[0,0], ephOk:false, gl:newGateLife(i,name)};
}
/* ---------------- brief 82 THE TEAR-OFF (the CEO, 2026-12-23: "have the riders rip off their tear strips on their goggles when it collects too much dirt"; VIEW ONLY: the bike, its line, speed and clock are untouched, only the left arm moves) ----------------
   The lens dirt is st.lens 0..1 (r3d-fx.js grows it with the roost thrown at him, speed and a wet track; r3d-riders.js hands it to the shader). When it passes HIS threshold (0.60-0.85, seeded by his index) and the moment is SAFE
   (race3d.js st.toOK: a straight, on the ground, none of the jumps, whoops, rollers or the start about, no braking zone or turn in the next 30 m, nobody right in front of him, 0.7 s of calm behind him) the LEFT hand lets go of the
   grip (the right stays on the throttle), goes up to the goggles in 0.28 s, pulls the film off in 0.17 s (the film leaves the hand at 0.36 s and the lens is clean), and the hand is back on the grip 0.35 s later: 0.8 s in all. The
   hand is the whole of it: o.toA 0..1 blends its target from the grip to the lens, o.toP is the pull. Each rider carries a stack of 5-8 films (seeded): when it is empty the lens keeps getting dirty, no penalty. If the moment stops
   being safe (the air, a fall) the hand comes back to the grip in 0.2 s and the film is not used. rig.to.ev = 1 on the frame the film comes off: r3d-riders.js clears the lens and lets the film go. */
const TO_UP=0.34, TO_GRAB=0.44, TO_OFF=0.56, TO_PULL=0.66, TO_END=1.08, TO_COOL=3.6;   /* (E5, 2026-12-27: slower and readable on the TV: up to the goggles' outer edge 0.34 s, a grip 0.1 s, the rip sideways with the elbow out 0.22 s (the film leaves at 0.56 s), back to the grip 0.42 s) */
function newTear(i){
  const h=k=>{ const x=Math.sin((i+1)*7.3137+k*41.173)*24634.6345; return x-Math.floor(x); };
  return {on:false,off:false,stg:0,u:0,A:0,P:0,ru:0,rA:0,rP:0,rd:0.35,ev:0,cnt:0,abort:0,stack:5+Math.min(3,Math.floor(h(1)*4)),thr:0.60+0.25*h(2),cool:0,lens0:0,hx:0,hy:0,hz:0,spin:h(3)};
}
function tearStep(rig,st,dt,air,teleport){
  const to=rig.to; to.ev=0;
  if(teleport||!(dt>0)){ if(teleport){ to.on=false; to.stg=0; to.A=0; to.P=0; } return; }
  if(to.cool>0) to.cool-=dt;
  const hold=!air&&(st.toHold===true||(to.on&&(to.cmd||to.seen)&&st.toHoldL===true));
  if(!to.on){
    if(to.cool<=0&&to.stack>0&&((st.lens||0)>=to.thr||((st.toSee>0||st.toCmd)&&(st.lens||0)>=0.26))&&st.toOK===true&&!air){ to.on=true; to.stg=1; to.u=0; to.lens0=st.lens; to.seen=st.toSee>0||st.toCmd?1:0; to.cmd=st.toCmd?1:0; st.toCmd=false; }   /* (E5: a man who is seen, or asked by the tear shot, tears off at a lens of 0.26) */
    else { to.A=0; to.P=0; return; }
  }
  if(to.stg<3&&!hold){ to.stg=3; to.ru=0; to.rA=to.A; to.rP=to.P; to.rd=0.2; to.abort++; to.cool=1.0; }   /* (not safe any more: back to the grip, the film is not used) */
  if(to.stg===1){ to.u+=dt; to.A=sst(0,1,to.u/TO_UP); to.P=0; if(to.u>=TO_UP){ to.stg=2; to.A=1; } }
  else if(to.stg===2){ to.u+=dt; to.A=1; to.P=sst(0,1,(to.u-TO_GRAB)/(TO_PULL-TO_GRAB));
    if(to.u>=TO_OFF&&!to.off){ to.off=true; to.ev=1; to.stack--; to.cnt++; }
    if(to.u>=TO_PULL){ to.stg=3; to.ru=0; to.rA=1; to.rP=1; to.rd=TO_END-TO_PULL; to.A=1; to.P=1; } }
  else if(to.stg===3){ to.ru+=dt; const k=1-clamp(to.ru/to.rd,0,1), e=k*k*(3-2*k); to.A=to.rA*e; to.P=to.rP*e;
    if(to.ru>=to.rd){ to.on=false; to.stg=0; to.A=0; to.P=0; to.cool=Math.max(to.cool,to.off?TO_COOL:1.0); to.off=false; } }   /* (the film's own life is 2.4 s: the next tear-off is not before 3.6 s) */
}
/* ---------------- brief 115 THE RIDER WORKS THE BIKE (the CEO, 2026-12-24: "You should see them hitting the throttle. You see them hitting the clutch, the brake, turning into how the human body works"; VIEW ONLY: it reads the
   drawn state, nothing flows back) ----------------
   One set of signals per rider and frame, from what the bike really does: its speed, its acceleration now and a quarter of a second ahead on the model's own schedule (st.aP, race3d.js: the hand acts BEFORE the bike answers), the slope, the
   jump and the time left in the air (st.tl), the wheelspin throttle of the dirt and the engine sound (st.throttle, r3d-fx.js) and the engine sound's own five gears (GV and the 1.5 m/s of hysteresis = mxsound.js gearRpm: the foot shifts
   when the ear hears it). wk.thr the throttle 0..1, brF the front brake, brR the rear brake, clu the clutch, shf the gear lever (+1 up, -1 down), cvR / cvL a finger lying on the brake / clutch lever, bk the body braced for the brakes,
   gas the body going forward with the power. Every one is a damped spring (a hand has a speed), every rider has his own lag, finger and habit (seeded by his index). r3d-riders.js runs it before the bike is posed: the levers, the pedals and
   the grip in the bike's shader and the hands and feet below read the same numbers. */
const GV=[6.5,11.5,17.0,23.5];
function newWork(i){ const h=k=>{ const x=Math.sin((i+1)*5.7321+k*27.619)*17453.2917; return x-Math.floor(x); };
  return {on:false,t:0,S:new Float64Array(20),aS:0,aH:0,thr:0,brF:0,brR:0,clu:0,shf:0,cvR:0,cvL:0,bk:0,gas:0,g:0,sT:9,sD:0,air:0,land:9,gT:9,hot:0,slT:9,slN:2+(h(1)<0.5?1:0),slC:0,
    lag:0.85+0.45*h(2),rt:20-13*h(7),cov:h(4)<0.55?1:0,ph:h(5)*6.283,push:0.85+0.3*h(6)}; }
const bump=(u,a,p,b)=>u<=a||u>=b?0:u<p?sst(a,p,u):1-sst(p,b,u);
export function workStep(rig,st,dt){
  const w=rig.wk, v=st.v||0, gate=!!st.gate, air=!!st.air&&!gate, S=w.S; let g=w.g;
  while(g<4&&v>GV[g]+0.15) g++; while(g>0&&v<GV[g-1]-1.5) g--;
  if(!w.on||!rig.init){ w.on=true; w.g=g; w.aS=w.aH=0; w.sT=9; w.air=0; w.land=9; w.hot=0; w.slT=9; w.slC=0; w.gT=9; S.fill(0); S[12]=gate?1:0; }
  if(!(dt>0)) return w;
  w.t+=dt; const acc=clamp(st.acc||0,-14,14); w.aS+=(acc-w.aS)*Math.min(1,dt*10);
  const aP=st.aP!=null?clamp(st.aP,-12,12):w.aS; w.aH+=(aP-w.aH)*Math.min(1,dt*w.rt);   /* (rt: his own reaction, 0.05 to 0.14 s) */
  const aH=w.aH, kA=Math.abs(st.k||0), sl=st.slo||0, hill=9.81*sl/Math.sqrt(1+sl*sl), aD=aH+hill;   /* (aD: his own part of it: a bike slowed by a jump's face is not braking) */
  if(g!==w.g){ if(!air&&!gate&&v>1){ w.sT=0; w.sD=g>w.g?1:-1; } w.g=g; } w.sT+=dt;
  let thr=0, bf=0, br=0, cl=0, gs=0, cR=0, cL=w.cov, bk=0, gas=0;
  if(gate){   /* the gate: the clutch pulled in, the engine held up on the throttle with short stabs, chest over the bars */
    const q=(w.t*0.62+w.ph)%1; w.gT=0; cl=1; cL=1; thr=0.34+0.07*Math.sin(w.t*2.1+w.ph)+0.45*bump(q,0,0.10,0.26); gas=1.1; }
  else if(air){   /* off the lip the gas shuts for a moment (the engine sound does the same), then a stab or two, open again for the landing */
    w.air+=dt; w.land=0; const u=w.air, tl=st.tl!=null?st.tl:0.4; thr=Math.max(u<0.12?0.15:0.22+0.55*bump((u-0.12)%0.62,0,0.16,0.42),0.85*(1-sst(0.10,0.26,tl))); if(tl+u<0.45) thr=Math.max(thr,0.55); gas=0.25*(1-sst(0.12,0.3,tl)); }
  else { w.air=0; w.land+=dt;
    /* the throttle: what the bike needs now (its acceleration, the hill, the dirt and the air it pushes) against what the engine has at this speed, never less than the wheelspin the dirt shows */
    const Am=Math.max(2.4,7.0-0.24*v), need=aD+0.45+0.0036*v*v;
    thr=clamp(need/(0.60*Am),0,1); if(aD>-1) thr=Math.max(thr,0.75*(st.throttle||0),0.9*sst(0.18,0.42,sl)); if(aD<-1) thr*=clamp(2+aD,0,1);   /* (up a jump's face: wide open) */
    if(v>1.5){ bf=clamp((-aD-1.3)/4.2,0,1); br=clamp((-aD-0.8)/3.2,0,1); if(st.lean&&Math.abs(st.lean)>0.25&&aH<0.3&&v<13) br=Math.max(br,0.35*clamp((0.3-aH)/1.5,0,1)); }   /* (the rear brake is trailed into the turn) */
    cR=aD<-0.7||aP+hill<-1.4?1:(w.cov&&thr<0.7?1:0); if(kA>1/16||cL) cL=1;
    bk=sst(1.2,4.6,-aD); gas=sst(1.0,4.2,aD);
    if(w.gT<3){ w.gT+=dt; if(aD<-1.2&&w.gT>0.4||v>21) w.gT=3; }   /* (package 4: the launch is over once he brakes or is up to speed: the view's step is capped at 0.05 s, so at a low frame rate it ran on into the first turn, wide open with no brake and the chest over the bars as the bike slowed) */
    if(w.gT<3){ const q=Math.max(w.gT,v/7.5); thr=Math.max(thr,1-sst(1.6,2.6,q)); cL=1; cl=Math.max(clamp(1-(q-0.02)/0.22,0,1)*0.9,0.5*bump(q,0.20,0.34,0.52),0.3*bump(q,0.55,0.68,0.85)); bf=br=0; gas=1.7-0.7*sst(1.2,2.4,q); }   /* the drop: wide open, the clutch let go and felt twice */
    else {
      if(kA>1/14&&v<10.5) w.hot=0.5; else if(w.hot>0) w.hot-=dt;
      if(w.slC>0) w.slC-=dt; if(w.hot>0&&w.slC<=0&&aH>1.0&&v<10.5){ w.slT=0; w.slC=2.0; }
      if(w.slT<w.slN*0.20){ const n=Math.floor(w.slT/0.20), q=(w.slT-n*0.20)/0.20; cl=Math.max(cl,(0.95-0.2*n)*bump(q,0,0.35,0.95)); cL=1; w.slT+=dt; }   /* out of a tight turn the clutch is slipped: two or three quick pulls */
      if(w.sT<0.26){ const u=w.sT; cL=1; if(w.sD>0){ gs=bump(u,0,0.08,0.22); cl=Math.max(cl,0.8*bump(u,0,0.07,0.17)); thr*=1-0.8*bump(u,0,0.07,0.17); } else { gs=-bump(u,0,0.08,0.22); cl=Math.max(cl,0.9*bump(u,0,0.08,0.22)); thr=Math.max(thr,0.55*bump(u,0.03,0.11,0.22)); } }   /* a gear: the clutch dabbed, the gas shut (up) or blipped (down), the left toe */
      if(w.land<0.22&&aH>-1.5) thr=Math.max(thr,0.75); }
  }
  if(gate&&rig.gl.live){ const G=rig.gl; if(gv(G,GC.TL)+gv(G,GC.HANG)+gv(G,GC.GG)>0.1){ cl=0; cL=0; } if(gv(G,GC.TR)>0.1){ thr=0; cR=0; } }   /* (package 4: a hand off the bars pulls no lever and turns no throttle) */
  if(rig.to.on||st.ges&&st.ges.e>0.02&&st.ges.k!==4&&st.ges.k!==5&&st.ges.k!==8){ cl=0; cL=0; }   /* (the left hand is at his goggles) */
  w.thr=clamp(spring(S,0,thr,18,0.95,dt,0),0,1); w.brF=clamp(spring(S,2,bf,19,1,dt,0),0,1); w.brR=clamp(spring(S,4,br,15,1,dt,0),0,1); w.shf=clamp(spring(S,8,gs,30,0.9,dt,0),-1,1); w.cvR=clamp(spring(S,10,Math.max(cR,bf>0.02?1:0),17,1,dt,0),0,1);
  w.clu=clamp(spring(S,12,cl,27,0.95,dt,0),0,1); w.cvL=clamp(spring(S,14,cl>0.02?1:cL,17,1,dt,0),0,1); w.bk=clamp(spring(S,16,bk,8.6/w.lag,0.9,dt,0),0,1.1); w.gas=clamp(spring(S,18,gas,8.0/w.lag,0.85,dt,0),0,1.8);
  return w;
}
export const DBG={on:false,rows:[],err:[],errf:[],id:0};   /* test bench only */
export const TRK={fn:null};   /* number 12: the winner's trick after the flag (r3d-finish.js puts it here): fn(P, Rp, o, st.trk) moves the pelvis, its frame and the targets of the hands and feet, all in the bike's frame; o.rel [L, R] = how far a hand is off its grip, o.relT its place, o.relP its elbow's side */
/* number 13: THE MEN RIDE HOME (r3d-exit.js says what and when; view only). g = {k: 1 a wave to the stands, 2 a fist, 3 the arm hangs and is shaken out, 4 a look back over a shoulder (s: + right), 5 he hangs his head, 6 a hand over to the man beside him on the
   left, 7 the left hand rests on his thigh; e 0..1 how far; t its seconds; rx 0..1 he has sat up; hon: the winner on the pegs}. The left hand: the right one stays on the gas. Up and sideways are the world's (o.uy, o.uz: the leaned bike's own view of it) */
function gesHand(o,e,f,up,rt,p0,p1,p2){ o.rel[0]=e; o.relS[0]=1; o.relT[0]=f; o.relT[1]=up*o.uy-rt*o.uz; o.relT[2]=up*o.uz+rt*o.uy; o.relP[0]=p0; o.relP[1]=p1; o.relP[2]=p2; }
function gesture(P,Rp,o,g,stand){
  const e=g.e*g.e*(3-2*g.e), t=g.t, k=g.k; if(!(e>0.001)) return; let pt=o.pitch;
  if(k>=20&&TRK.joy) pt=TRK.joy(P,o,g,e,stand,pt);   /* (number 31: r3d-joy.js) */
  if(k===1){ const w=Math.sin(t*8.8); gesHand(o,e,0.10,0.50-0.05*w*w,-0.25+0.17*w,-0.30,-0.35,-1); pt=lerp(pt,0.30,e*(0.45+0.25*stand)); o.hpitch-=0.16*e; o.hyaw+=0.45*e; }
  else if(k===2){ const w=Math.sin(t*8.2); gesHand(o,e,0.10,0.53+0.075*w,-0.04,-0.35,-0.2,-1); pt=lerp(pt,0.30,e*(0.45+0.25*stand)); P[1]+=0.02*e; o.hpitch-=0.20*e; o.hyaw+=0.12*e*g.s; }
  else if(k===40){ const w=Math.abs(Math.sin(t*12)); gesHand(o,e,0.12,0.44+0.045*w,-0.08,-0.35,-0.2,-1); pt=lerp(pt,0.32,e*0.5); o.hpitch+=0.06*e; o.hyaw+=0.10*e*g.s; }   /* number 10 (rough.js): "are you crazy?": a tap on the helmet */
  else if(k===41){ gesHand(o,e,0.05,0.12,-0.45,-0.3,-0.3,-0.6); o.hyaw+=0.40*Math.sin(t*9.5)*e; o.hpitch+=0.05*e; pt=lerp(pt,0.34,e*0.4); }   /* the head shaken, the hand out and open */
  else if(k===42){ gesHand(o,e,0.42,0.20,-0.22,-0.3,-0.3,-0.6); o.hyaw=lerp(o.hyaw,-g.s*0.95,e); o.yaw=lerp(o.yaw,-g.s*0.20,e); pt=lerp(pt,0.36,e*0.5); }   /* he points at the other man */
  else if(k===43){ const w=Math.sin(t*5.0)*0.02; gesHand(o,e,0.24+w,0.60,-0.14,-0.3,-0.2,-1); o.hyaw=lerp(o.hyaw,-g.s*0.85,e); o.hpitch-=0.04*e; pt=lerp(pt,0.32,e*0.5); }   /* the arm up, held, the head turned to him (the glove's finger is not drawn at the Fire TV tier: the arm and the look are what is seen) */
  else if(k===3){ const w=Math.sin(t*30), b=sst(0.35,0.6,t); gesHand(o,e,-0.05+0.03*Math.sin(t*30+1.4)*b,-0.50+0.025*w*b,-0.17+0.06*w*b,-1,-0.1,-0.5); pt=lerp(pt,0.36,e*0.6); o.hyaw+=0.40*e; o.hpitch+=0.22*e; }
  else if(k===4){ o.hyaw=lerp(o.hyaw,-g.s*1.12,e); o.yaw=lerp(o.yaw,-g.s*0.42,e); pt=lerp(pt,0.42,e*0.5); o.hpitch+=0.05*e; }
  else if(k===8){ o.hyaw=lerp(o.hyaw,-g.a,e); o.hpitch+=0.10*e; }   /* (r3d-pile.js: he looks at the ones who lie there) */
  else if(k===5){ o.hpitch+=0.80*e; o.hyaw+=0.17*Math.sin(t*4.0)*sst(0.5,0.9,t)*(1-sst(2.2,2.8,t))*e; pt+=0.13*e; o.shU-=0.02*e; }
  else if(k===6){ const w=Math.sin(t*13)*sst(0.45,0.6,t)*(1-sst(1.0,1.2,t)); gesHand(o,e,0.07,-0.02+0.045*w,-0.60,-0.30,-0.35,-0.6); pt=lerp(pt,0.36,e*0.5); o.hyaw+=0.85*e; o.roll-=0.13*e; }
  else if(k===7){ o.rel[0]=e; o.relS[0]=0; o.relT[0]=lerp(P[0],o.knee[0],0.58); o.relT[1]=lerp(P[1],o.knee[1],0.58)+0.085; o.relT[2]=-0.165; o.relP[0]=-0.6; o.relP[1]=0.0; o.relP[2]=-1; pt=lerp(pt,0.26,e*0.7); }
  if(pt!==o.pitch){ o.hpitch-=(pt-o.pitch)*0.9; o.pitch=pt; Rz(T1,-pt*o.pvS); Rx(T2,o.roll*0.30); mm(T2,T1,Rp); } }
/* scratch */
const Rp=new Float64Array(9), Rs=new Float64Array(9), Rc=new Float64Array(9), Rn=new Float64Array(9), Rh=new Float64Array(9);
const O=new Float64Array(NB*3), RR=new Float64Array(NB*9);   /* every bone's frame (local space): origin and rotation */
const v3=()=>new Float64Array(3);
const P=v3(), Os=v3(), Oc=v3(), On=v3(), Oh=v3(), tv=v3(), SL=v3(), SRr=v3(), HL=v3(), HR=v3(), E=v3(), W=v3(), Kn=v3(), A=v3(), G=v3(), pole=v3(), tmp=v3(), Wt=v3(), WL=v3(), WR=v3();
const RA=new Float64Array(9), RB=new Float64Array(9);
function put(b,R,o){ RR.set(R,b*9); O[b*3]=o[0]; O[b*3+1]=o[1]; O[b*3+2]=o[2]; }
function off(b,par){ return [REST[b][0]-REST[par][0],REST[b][1]-REST[par][1],REST[b][2]-REST[par][2]]; }
const OFF_SP=off(BN.SPINE,BN.PELVIS), OFF_CH=off(BN.CHEST,BN.SPINE), OFF_NK=off(BN.NECK,BN.CHEST), OFF_HD=off(BN.HEAD,BN.NECK);
const SHO_L=off(BN.UAL,BN.CHEST), SHO_R=off(BN.UAR,BN.CHEST), HIP_L=REST[BN.THL], HIP_R=REST[BN.THR];
/* THE HELMET SITS ON HIS SHOULDERS (2026-12-28, the interview's pictures: 8 to 10 cm of bare dark neck between the collar and the shell: a man on a stalk; a real shell's rim is 3 to 5 cm over the collar). The rest skeleton keeps its
   joints (the skin is bound to them); the pose sets the head NKS lower along the neck when he is upright and looks ahead, NKB when the head is bent back over the bars (the shell's tail would press into his back), and nothing for a man
   whose helmet comes off (neckOf below, called by r3d-riders.js: the fist fight has bare heads of its own). micSpot in r3d-hand.js reckons with the same number: neckIn(). */
let NKE=1;

/* the skeleton: a pelvis (origin P, frame Rp), the torso's angles, the head, and the hand and foot targets (all in one space) -> every bone's frame.
   o = {pitch, roll, hpitch, hyaw, hand: [gLx,gLy,gLz,gRx,gRy,gRz], foot: [aLx..aRz] (ankle targets), fwdX: the hint for hands / feet, elbow: pole mix, toe: [pitch L, R], toeOut}.
   brief 115: o.grip 1 = the hands are ON THE GRIPS: each hand is a piece of its own, square to its bar (o.bx forward / o.by up / o.bz along the bars, as they are turned) at the angle o.al [L, R] round it (0 = the knuckles level in front of the
   wrist, - = the wrist high over the grip, the gas shut; + = the wrist low, the gas open), and the arm's two bones reach the WRIST: before, hand and forearm were one stick aimed at the grip, and no throttle could be seen. o.yaw = the chest's
   turn (+ left), o.ed [L, R] = how far each elbow hangs under its shoulder (m, against the horizon). */
function skeleton(Pp,Rpel,o){
  put(BN.PELVIS,Rpel,Pp);
  const sp=o.pitch, ro=o.roll;
  const yw=o.yaw||0; body(Rs,Rpel,sp*o.bS,ro*0.32,yw*0.4); mulv(Rpel,OFF_SP[0],OFF_SP[1],OFF_SP[2],tv); Os[0]=Pp[0]+tv[0]; Os[1]=Pp[1]+tv[1]; Os[2]=Pp[2]+tv[2]; put(BN.SPINE,Rs,Os);
  body(Rc,Rs,sp*o.bC,ro*0.38,yw*0.6); mulv(Rs,OFF_CH[0],OFF_CH[1],OFF_CH[2],tv); Oc[0]=Os[0]+tv[0]; Oc[1]=Os[1]+tv[1]; Oc[2]=Os[2]+tv[2]; put(BN.CHEST,Rc,Oc);
  /* the neck and head: they look ahead: the neck takes back the torso's lean, the head turns */
  body(Rn,Rc,o.hpitch*PT.nkS,(o.hroll||0)*0.5,o.hyaw*0.4); body(Rh,Rn,o.hpitch*(1-PT.nkS),(o.hroll||0)*0.5,o.hyaw*0.6); const nk=NKE*neckIn(Rc[1]*Rh[1]+Rc[4]*Rh[4]+Rc[7]*Rh[7]);
  mulv(Rc,OFF_NK[0],OFF_NK[1]-0.35*nk,OFF_NK[2],tv); On[0]=Oc[0]+tv[0]; On[1]=Oc[1]+tv[1]; On[2]=Oc[2]+tv[2]; put(BN.NECK,Rn,On); mulv(Rn,OFF_HD[0],OFF_HD[1]-0.65*nk,OFF_HD[2],tv); Oh[0]=On[0]+tv[0]; Oh[1]=On[1]+tv[1]; Oh[2]=On[2]+tv[2]; put(BN.HEAD,Rh,Oh);
  /* the arms: shoulders on the chest, two-bone IK to the grips (elbows out and up), then the hand on the bar */
  const hint=o.fwdX;
  for(let sd=-1;sd<=1;sd+=2){
    const L=sd<0, S=L?SL:SRr, so=L?SHO_L:SHO_R, UA=L?BN.UAL:BN.UAR, FA=L?BN.FAL:BN.FAR, HA=L?BN.HAL:BN.HAR, h=L?0:3;
    mulv(Rc,so[0]+(o.shF||0),so[1]+(o.shU||0),so[2],tv); S[0]=Oc[0]+tv[0]; S[1]=Oc[1]+tv[1]; S[2]=Oc[2]+tv[2];   /* (milestone 2: the shoulders roll forward and up toward the bars when he rides: o.shF, o.shU) */
    G[0]=o.hand[h]; G[1]=o.hand[h+1]; G[2]=o.hand[h+2];
    if(o.grip&&PT.prM>0){ const gx=G[0]-S[0], gy=G[1]-S[1], gz=G[2]-S[2], dg=Math.sqrt(gx*gx+gy*gy+gz*gz)||1, e=dg-PT.prR; if(e>0){ const k=PT.prM*Math.tanh(e*PT.prK/PT.prM)/dg; S[0]+=gx*k; S[1]+=gy*k; S[2]+=gz*k; } }   /* (package 4: a far grip draws his shoulder blade toward it, as a man's does: the inside arm on the brakes into a turn and the arm of a turned bar stood straight with the elbow on its line, 10 cm under the shoulder) */
    if(L&&o.toA>0.0005){   /* (brief 82: the tear-off: the left hand's target goes from the grip to the goggles' left edge (3 cm in front of the lens, in the head's own frame) and, in the pull, forward and out) */
      const a=o.toA, p=o.toP||0; mulv(Rh,0.17+0.07*p,0.150-0.030*p,-0.108-0.19*p,tv);   /* (E5: the hand takes hold at the goggles' OUTER edge (10.8 cm out of the middle) and rips sideways, 19 cm out, forward 7 cm) */
      G[0]=lerp(G[0],Oh[0]+tv[0],a); G[1]=lerp(G[1],Oh[1]+tv[1],a); G[2]=lerp(G[2],Oh[2]+tv[2],a); o.toG[0]=G[0]; o.toG[1]=G[1]; o.toG[2]=G[2]; }
    const rl=o.grip?o.rel[L?0:1]:0; if(rl>0.0005){ const q=o.relS[L?0:1]; G[0]=lerp(G[0],o.relT[h]+q*S[0],rl); G[1]=lerp(G[1],o.relT[h+1]+q*S[1],rl); G[2]=lerp(G[2],o.relT[h+2]+q*S[2],rl); }   /* (number 12: a hand off the bars; relS 1: measured from his own shoulder) */
    /* the pole: out to the side and up in the chest's frame, a little back */
    pole[0]=-o.elbowBack; pole[1]=o.elbowUp*(o.elbowAdapt?clamp((S[1]-G[1]-0.17)/0.17,0.25,1):1); pole[2]=sd*o.elbowOut;   /* out to the side and up, in the bike's frame (milestone 2: less up when the shoulders are low over the bars, so the elbows never rise over the shoulders: the gate's 'scarecrows') */
    const ta=Math.max(rl,o.grip&&L&&o.toA>0.0005?o.toA:0);
    if(L&&o.toA>0.0005&&!o.grip){ const a=o.toA; pole[0]=lerp(pole[0],0.05,a); pole[1]=lerp(pole[1],-0.12-0.2*(o.toP||0),a); pole[2]=lerp(pole[2],-1.35-0.5*(o.toP||0),a); }   /* (E5: the elbow goes out sideways, level with the shoulder, wider in the rip) */   /* (brief 82: reaching the goggles the elbow goes out and down, not up over the helmet) */
    let hx=0, hy=0, hz=0, zx=0, zy=0, zz=0;
    if(o.grip){   /* brief 115: the hand on its bar, then the arm to the WRIST, the elbow out to the side at a height of its own under the shoulder (o.ed, m, measured against the horizon: o.uy / o.uz is the world's up in the leaned bike's frame):
         the old fixed pole leaned with the bike and stood the outside elbow over the helmet in every turn */
      const bx=o.bx, by=o.by, bz=o.bz, sI=L?0:1, uy=o.uy, uz=o.uz; let al=o.al[sI], lt=0; zx=bz[0]; zy=bz[1]; zz=bz[2];
      for(let pass=0;pass<2;pass++){
        const ca=Math.cos(al), sa=Math.sin(al); hx=bx[0]*ca+by[0]*sa; hy=bx[1]*ca+by[1]*sa; hz=bx[2]*ca+by[2]*sa;
        if(pass){ hx+=bz[0]*lt; hy+=bz[1]*lt; hz+=bz[2]*lt; const l=1/Math.sqrt(1+lt*lt); hx*=l; hy*=l; hz*=l; }   /* (the elbows are out: the palm lies a little askew on the bar, half of the forearm's own angle to it) */
        if(ta>0){ let ex=G[0]-S[0], ey=G[1]-S[1], ez=G[2]-S[2]; const l0=Math.sqrt(ex*ex+ey*ey+ez*ez)||1; hx=lerp(hx,ex/l0,ta); hy=lerp(hy,ey/l0,ta); hz=lerp(hz,ez/l0,ta); const l=Math.sqrt(hx*hx+hy*hy+hz*hz)||1; hx/=l; hy/=l; hz/=l; }
        Wt[0]=G[0]-hx*LEN.HAND; Wt[1]=G[1]-hy*LEN.HAND; Wt[2]=G[2]-hz*LEN.HAND;
        let ex=Wt[0]-S[0], ey=Wt[1]-S[1], ez=Wt[2]-S[2], d=Math.sqrt(ex*ex+ey*ey+ez*ez)||1e-6; ex/=d; ey/=d; ez/=d; d=clamp(d,0.08,LEN.UA+LEN.FA-0.004);
        /* the elbow's way: out to the side along the horizon and a little back (O), square to the arm's line, then lifted or let down (m: what is left of the world's up beside it) until it hangs o.ed under the shoulder. Where the arm itself stands
           upright no lift is left and none is asked for: nothing flips (a rider's inside arm does in every deep turn) */
        const x=(LEN.UA*LEN.UA-LEN.FA*LEN.FA+d*d)/(2*d), h=Math.max(0.08,Math.sqrt(Math.max(1e-4,LEN.UA*LEN.UA-x*x))), ue=uy*ey+uz*ez, o0=-(o.eBk!=null?o.eBk:PT.eBk), o1=-sd*uz, o2=sd*uy, oe=o0*ex+o1*ey+o2*ez;
        let a0=o0-oe*ex, a1=o1-oe*ey, a2=o2-oe*ez; const la=Math.sqrt(a0*a0+a1*a1+a2*a2)||1; a0/=la; a1/=la; a2/=la; const au=a1*uy+a2*uz;
        const m0=-ue*ex-au*a0, m1=uy-ue*ey-au*a1, m2=uz-ue*ez-au*a2, lm=m0*m0+m1*m1+m2*m2;
        if(PT.eX){   /* package 4: the elbow EXACTLY at its height on the circle it can be on (the soft lift below reached about two thirds of it: the previous fix had to shrug the shoulders up to the helmet), on the circle's outer side;
             where the arm's own line stands upright the height is not asked for (w): nothing flips */
          const gW=-ue*d, eq=o.ed[sI], eb=gW-o.eg[sI], edE=0.5*(eq+eb-Math.sqrt((eq-eb)*(eq-eb)+PT.eGk*PT.eGk));   /* (and never so low that the forearm climbs to its grip: the outside one in a deep turn, the bike laid over, stands up high in the world; eGw = the wrist at least that far under the elbow) */
          /* (the circle's third axis is n = a x e, which turns smoothly with the arm: m, the world's up left over beside the arm, flips to the other side of the arm when the up passes through the plane of the arm and its outward axis,
             as it does where the shoulder stands right over the grip in a deep turn: the elbow jumped 20 cm from behind the arm to in front of it in one picture. mu = the up along n, signed; the angle is kept on the side it was on) */
          const n0=sd*(a1*ez-a2*ey), n1=sd*(a2*ex-a0*ez), n2=sd*(a0*ey-a1*ex), mu=n1*uy+n2*uz, Rr=Math.sqrt(au*au+mu*mu), T=(-edE-x*ue)/h; let p0=Math.atan2(mu,au)-Math.acos(clamp(T/Math.max(1e-6,Rr),-1,1)); if(p0<-Math.PI) p0+=2*Math.PI;
          let ph=sst(0.10,0.28,Rr)*(p0<0?-PT.ePhD*Math.tanh(-p0/PT.ePhD):Math.min(p0,PT.ePh));   /* (ePhD, rad, soft: where the arm's line is steep (a man standing over the bars) the last 2 cm of the hang swung the elbow 60 to 77 degrees round, behind him and in against his ribs: out 1 to 9 cm instead of 13 to 17) */
          if(o.ephD>=0) ph=clamp(ph,o.eph[sI]-o.ephD,o.eph[sI]+o.ephD); o.ephN[sI]=ph;   /* (and never round faster than PT.ephW rad/s, from his last picture: where the arm goes nearly straight the circle shrinks to nothing, the height asked for is out of reach and the elbow swung from out-and-back to straight down in one picture: the upper arm, forearm and wrist twisted at 20 to 30 rad/s) */
          const c=Math.cos(ph), s=Math.sin(ph);   /* (ePh: never round to the inside of the arm's line, into his own ribs) */
          pole[0]=a0*c+n0*s; pole[1]=a1*c+n1*s; pole[2]=a2*c+n2*s; }
        else { const b=PT.eMx*Math.tanh((-o.ed[sI]-x*ue-h*au)/(h*(lm+PT.eG))/PT.eMx); pole[0]=a0+b*m0; pole[1]=a1+b*m1; pole[2]=a2+b*m2; }
        if(ta>0){ const p0=L?0:3, wa=L?o.toA||0:0, tp=o.toP||0, q=rl>0.0005?rl/(rl+wa):0; pole[0]=lerp(pole[0],lerp(0.05,o.relP[p0],q),ta); pole[1]=lerp(pole[1],lerp(-0.12-0.2*tp,o.relP[p0+1],q),ta); pole[2]=lerp(pole[2],lerp(-1.35-0.5*tp,o.relP[p0+2],q),ta); }   /* (E5: the elbow goes out sideways, level with the shoulder, wider in the rip) */   /* (brief 82: reaching the goggles the elbow goes out and down) */
        ik2(S,Wt,LEN.UA,LEN.FA,pole,E); if(pass) break;
        const fx=Wt[0]-E[0], fy=Wt[1]-E[1], fz=Wt[2]-E[2], fu=fx*by[0]+fy*by[1]+fz*by[2], ff=fx*bx[0]+fy*bx[1]+fz*bx[2], fl=fx*bz[0]+fy*bz[1]+fz*bz[2], fa=Math.atan2(fu,ff), df=al-fa;
        al+=(fa+PT.wmax*Math.tanh(df/PT.wmax)-al)*(1-ta); lt=PT.wlat*fl/Math.max(0.10,Math.sqrt(fu*fu+ff*ff)); lt=0.8*Math.tanh(lt/0.8)*(1-ta); }   /* (a wrist bends about 60 deg each way: near its end the hand gives way on the grip) */
      const WS=L?WL:WR; WS[0]=Wt[0]; WS[1]=Wt[1]; WS[2]=Wt[2]; }
    else ik2(S,G,LEN.UA,LEN.FA+LEN.HAND,pole,E);
    if(DBG.on) DBG.rows.push([DBG.id,sd,S[0],S[1],S[2],E[0],E[1],E[2],(o.grip?Wt:G)[0],(o.grip?Wt:G)[1],(o.grip?Wt:G)[2],o.uy,o.uz]);   /* (test bench only: DBG.on is off in the game) */
    let dx=E[0]-S[0], dy=E[1]-S[1], dz=E[2]-S[2];
    /* brief 87 (the elbow is a HINGE): the old forearm frame took the upper arm's X axis as its hint; with the arm reaching forward-down that axis lies along the forearm, the frame spun (forearm twist over 1000 deg/s in 5% of the
       frames: a flicker at the elbow). Now both bones share the hinge: the upper arm's X looks along the way the forearm bends (f, half-weight with the chest's X for the shoulder's own roll), the forearm's X is the upper arm's
       direction turned back (-u), so the elbow's axis is the same on both sides (a pure bend, no wrap-around twist); a straight arm fades to the old frames (the projected extra term vanishes with sin of the bend). */
    const ul=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, ux=dx/ul, uy=dy/ul, uz=dz/ul;
    let fx=(o.grip?Wt[0]:G[0])-E[0], fy=(o.grip?Wt[1]:G[1])-E[1], fz=(o.grip?Wt[2]:G[2])-E[2]; const fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
    const ha=PT.ha, hb=PT.hb;
    frameDir(RA,dx,dy,dz,Rc[0]+ha*fx,Rc[3]+ha*fy,Rc[6]+ha*fz); put(UA,RA,S);
    dx=fx; dy=fy; dz=fz;
    frameDir(RB,dx,dy,dz,RA[0]-hb*ux,RA[3]-hb*uy,RA[6]-hb*uz); put(FA,RB,E);
    W[0]=E[0]+dx*LEN.FA; W[1]=E[1]+dy*LEN.FA; W[2]=E[2]+dz*LEN.FA;
    if(o.grip){ dx=hx; dy=hy; dz=hz; const d=zx*dx+zy*dy+zz*dz; let ax=zx-d*dx, ay=zy-d*dy, az=zz-d*dz; const l=Math.sqrt(ax*ax+ay*ay+az*az)||1; ax/=l; ay/=l; az/=l;   /* (Y = back up the hand, Z = along the bar, X = Y x Z: the knuckles' side) */
      RA[1]=-dx; RA[4]=-dy; RA[7]=-dz; RA[2]=ax; RA[5]=ay; RA[8]=az; RA[0]=-dy*az+dz*ay; RA[3]=-dz*ax+dx*az; RA[6]=-dx*ay+dy*ax; }
    else frameDir(RA,dx,dy,dz,hint[0],hint[1],hint[2]);
    put(HA,RA,W);
    const ex=G[0]-(W[0]+dx*LEN.HAND), ey=G[1]-(W[1]+dy*LEN.HAND), ez=G[2]-(W[2]+dz*LEN.HAND); o.herr=Math.max(o.herr||0,Math.sqrt(ex*ex+ey*ey+ez*ez));
  }
  /* the legs: hips on the pelvis, two-bone IK to the ankles (knees forward and a little out), the foot flat on the peg, toes a little out */
  for(let sd=-1;sd<=1;sd+=2){
    const L=sd<0, H=L?HL:HR, ho=L?HIP_L:HIP_R, TH=L?BN.THL:BN.THR, SH=L?BN.SHL:BN.SHR, FT=L?BN.FTL:BN.FTR, h=L?0:3;
    mulv(Rpel,ho[0],ho[1],ho[2],tv); H[0]=Pp[0]+tv[0]; H[1]=Pp[1]+tv[1]; H[2]=Pp[2]+tv[2];
    A[0]=o.foot[h]; A[1]=o.foot[h+1]; A[2]=o.foot[h+2];
    const dsd=o.dabSide===sd;   /* (fix5: the leg that is out: the knee goes out and up, and lets go of the shroud) */
    mulv(Rpel,1-o.kneeB-(dsd?o.kneeF:0),0.12+o.kneeU+(dsd?o.kneeUp:0),sd*(o.kneeOut+(dsd?o.kneeX:0)),pole);
    if(o.kneeAim>0){ const kx=o.knee[0]-H[0], ky=o.knee[1]-H[1], kz=sd*o.knee[2]-H[2], kl=Math.sqrt(kx*kx+ky*ky+kz*kz)||1, w=o.kneeAim*(dsd?1-o.kneeRel:1)*(1-0.8*(o.kg?o.kg[L?0:1]:0)), pm=Math.sqrt(pole[0]*pole[0]+pole[1]*pole[1]+pole[2]*pole[2])||1;   /* the pole turns toward the bike's knee point */
      pole[0]=pole[0]*(1-w)+kx/kl*pm*w; pole[1]=pole[1]*(1-w)+ky/kl*pm*w; pole[2]=pole[2]*(1-w)+kz/kl*pm*w; }
    ik2(H,A,LEN.TH,LEN.SH,pole,Kn);
    if(DBG.on){ const ex=A[0]-H[0], ey=A[1]-H[1], ez=A[2]-H[2]; DBG.errf.push(Math.max(0,Math.sqrt(ex*ex+ey*ey+ez*ez)-(LEN.TH+LEN.SH))); }
    let dx=Kn[0]-H[0], dy=Kn[1]-H[1], dz=Kn[2]-H[2];
    /* brief 87: the knee is a hinge too (see the elbow): the thigh's X looks to the front of the knee (away from where the shin goes), the shin's X is the thigh's direction turned back */
    const tl=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, tux=dx/tl, tuy=dy/tl, tuz=dz/tl;
    let sfx=A[0]-Kn[0], sfy=A[1]-Kn[1], sfz=A[2]-Kn[2]; const sfl=Math.sqrt(sfx*sfx+sfy*sfy+sfz*sfz)||1; sfx/=sfl; sfy/=sfl; sfz/=sfl;
    const ka=PT.ka, kb=PT.kb;
    frameDir(RA,dx,dy,dz,Rpel[0]-ka*sfx,Rpel[3]-ka*sfy,Rpel[6]-ka*sfz); put(TH,RA,H);
    frameDir(RB,sfx,sfy,sfz,RA[0]+kb*tux,RA[3]+kb*tuy,RA[6]+kb*tuz); put(SH,RB,Kn);
    /* the foot: forward turned out about the up axis, toe pitched (down +) */
    const to=o.toeOut*sd, tp=o.toe[L?0:1], cp=Math.cos(tp), sp2=Math.sin(tp), cy=Math.cos(to), sy=Math.sin(to);
    const fx=cp*cy, fy=-sp2, fz=cp*sy*1;   /* forward */
    /* up = world up made perpendicular to forward */
    let ux=-fx*fy, uy=1-fy*fy, uz=-fz*fy, ul=Math.sqrt(ux*ux+uy*uy+uz*uz)||1; ux/=ul; uy/=ul; uz/=ul;
    const zx=fy*uz-fz*uy, zy=fz*ux-fx*uz, zz=fx*uy-fy*ux;
    RA[0]=fx; RA[3]=fy; RA[6]=fz; RA[1]=ux; RA[4]=uy; RA[7]=uz; RA[2]=zx; RA[5]=zy; RA[8]=zz; put(FT,RA,A);
  }
}
/* the bone frames (local space) -> skinning matrices in the world: row-major 3 x 4 per bone, M = B * [R | o - R * rest] (B = a column-major 4 x 4: THREE.Matrix4.elements) */
function emit(Bm,out,base){
  const b00=Bm[0], b10=Bm[1], b20=Bm[2], b01=Bm[4], b11=Bm[5], b21=Bm[6], b02=Bm[8], b12=Bm[9], b22=Bm[10], tx=Bm[12], ty=Bm[13], tz=Bm[14];
  for(let b=0;b<NB;b++){
    const r=b*9, rx=REST[b][0], ry=REST[b][1], rz=REST[b][2];
    const R0=RR[r], R1=RR[r+1], R2=RR[r+2], R3=RR[r+3], R4=RR[r+4], R5=RR[r+5], R6=RR[r+6], R7=RR[r+7], R8=RR[r+8];
    const t0=O[b*3]-(R0*rx+R1*ry+R2*rz), t1=O[b*3+1]-(R3*rx+R4*ry+R5*rz), t2=O[b*3+2]-(R6*rx+R7*ry+R8*rz);
    const o=base+b*12;
    out[o]=b00*R0+b01*R3+b02*R6; out[o+1]=b00*R1+b01*R4+b02*R7; out[o+2]=b00*R2+b01*R5+b02*R8; out[o+3]=b00*t0+b01*t1+b02*t2+tx;
    out[o+4]=b10*R0+b11*R3+b12*R6; out[o+5]=b10*R1+b11*R4+b12*R7; out[o+6]=b10*R2+b11*R5+b12*R8; out[o+7]=b10*t0+b11*t1+b12*t2+ty;
    out[o+8]=b20*R0+b21*R3+b22*R6; out[o+9]=b20*R1+b21*R4+b22*R7; out[o+10]=b20*R2+b21*R5+b22*R8; out[o+11]=b20*t0+b21*t1+b22*t2+tz;
  }
}
const IDM=new Float64Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);

/* ---------------- riding ---------------- */
const HINT=v3(); HINT[0]=1;
/* brief 87 (tuned in the lab, mxwar fix32): zw / zc = the hips' tracking filter's speed and how much of the bike's vertical SPEED it is given (1 = follows a ramp exactly, less = the legs and arms pump the slow bumps too),
   zlim = the absorber's soft end (m), zk0 / zk1 = how much of the bump the legs take (seated / standing), lcw / lcz / lck = the landing's compression spring (speed, damping, push), popK / popM = the take-off's extension,
   accK = the torso's lean against the bike's acceleration (rad per m/s2), sdy / sdp / sdx = how much deeper and more forward the standing crouch sits (m, rad, m), ha / hb (arms) and ka / kb (legs) = how hard the hinge frames follow the bend,
   xf / tf = how far the hips / the torso swing with the bike's forward acceleration (xf above 0.55 folds the dabbed knee in hard turns), fsk / bkk = the seat's forward offset per rider / the brakes' hip shift scale, dzp / dzn = how much the hips' bump absorber is held off (up / down) while a foot is dabbing,
   headK / kpit / tpit = the head's / the hips' / the torso's hold against the bump's pitch (off: 0, they did not help in the lab), sp = the style spread scale. */
export const PT={zw:3.0,zc:0.4,zlim:0.14,zk0:0.20,zk1:0.40,lcw:6,lcz:0.55,lck:0.10,headK:0.0,kpit:0,tpit:0,popK:0.045,popM:1.1,accK:0.014,sp:1.0,sdy:0.06,sdp:0.05,sdx:0.01,ha:6,hb:8,ka:6,kb:8,xf:0.55,tf:0.9,fsk:0.5,bkk:1,dzp:0.8,dzn:0.8,
  /* brief 115: wmax = how far a wrist bends (rad, soft), wlat = how much of the forearm's own slant across the bar the palm takes, h0 / h1 = the right hand's angle round the grip with the gas shut and how far it rolls to wide open, hl = the left hand's; bkx / bkp = braking: the hips back (m), the chest up (rad: the arms reach out and
     brace); sitUp = how much more upright he sits through a turn (rad); gx / gp = the power: the hips forward on the seat, the chest over the bars; eBk = how far back the elbows point, eDr = how far they hang under the shoulders (m), eOut / eIn = the outside one's lift in a turn and the inside one's drop, eTh = the right one's drop from shut to wide open;
     yB / yT = how much of the bars' turn and of the lean the chest follows; tB / tS = the boot's turn on the brake pedal and the gear lever; airM / airL = the hips' height in the middle of a flight and just before the landing;
     legX = how much further forward the inside boot goes in a deep turn (m), legO / legU / legF = its knee's way out / up / and how much less it points forward, legW = how quickly the leg stretches out once it is off the peg (rad/s), legM = from which hip to ankle distance on it gives (m) */
  wmax:1.05,wlat:0.62,h0:-0.86,h1:0.98,hl:-0.62,bkx:0.20,bkp:0.33,sitUp:0.22,gx:0.04,gp:0.12,eBk:0.70,eG:0.30,eMx:2.5,eDr:0.22,shUp:0.10,tpUp:0.17,shFb:-0.11,hipB:0.05,eOut:0.035,eIn:0.05,eTh:0.09,yB:0.35,yT:0.10,tB:0.30,tS:0.24,airM:-0.07,airL:0.05,legX:0.35,legO:0.70,legU:0.12,legF:1.0,legW:8,legM:0.74};
/* the seat and the contact points of the bike, read at every call (the bike's constants can change): the grips and pegs from BIKE */
function bikePts(){
  const g=BIKE.GRIP, p=BIKE.PEG, s=BIKE.SEAT||null, k=BIKE.KNEE||null;
  return {gx:g.x,gy:g.y,gz:g.z,px:p.x,py:p.y,pz:p.z,sx:s?s.x:-0.20,sy:s?s.y:1.00,kx:k?k.x:0.14,ky:k?k.y:0.84,kz:k?k.z:0.15};
}
/* package 4: NEVER INTO THE SEAT: the pelvis stays at least PT.sFl over the seat's top (and over the fender rising behind it, PT.sFr a metre behind PT.sFx), with a soft end (PT.sFk): the legs' absorber in a dip between two jumps, on the
   brakes, sank a standing rider's pelvis to 0.88 m, 18 cm into the seat and the fender, and the arms' pull to the bars dragged it down further */
function seatFloor(Pp,sy){ const yF=sy+PT.sFl+(Pp[0]<PT.sFx?PT.sFr*(PT.sFx-Pp[0]):0), d=Pp[1]-yF, k=PT.sFk; if(d<6*k) Pp[1]=yF+(d>-12*k?k*Math.log(1+Math.exp(d/k)):0); }
/* brief 116: THE RIDER ON THE NEW BIKE. Its bars are where a real 450's are: 18 cm nearer to him and 10 cm higher than the old ones, so he sits 10 cm further back (BIKE.SEAT) and more upright (bar: rad, for every stance), and stands with his hips
   back over the seat (sdx) and his chest as low as before (sdp gives the standing torso its lean back) */
Object.assign(PT,{bar:-0.20,sdx:0.15,sdp:0.18});
/* package 4 (the art director: "from behind, every rider holds his arms straight out like a scarecrow"): eX = the elbow's exact solve (skeleton), ePh its limit round the arm's line (rad), shUp / shFb = the shoulders' own place (was 0.10 / -0.11: shrugged),
   tpUp / hipB = the torso a little more upright and the hips 5 cm further back (the arms were folded to 80 degrees without the shrug), eDr / eSt / eSy = the elbows' hang (m: seated, more standing, the style's spread), eOut / eIn / eTh = the turn's and the
   throttle's share, rvX / rvY / rvP = the revs at the gate (forward on the seat, into its foam, the chest down), trK = the torso's roll against the bike's lean */
Object.assign(PT,{eX:1,ePh:1.35,shUp:-0.005,shFb:0.0,tpUp:0.25,hipB:0.07,eDr:0.225,eSt:0,eSy:0.05,eOut:0.025,eIn:0.03,eTh:0.035,rvX:0.06,rvY:0.01,rvP:0.12,trK:0.22});
/* package 4: THE ARMS' REACH SETS HOW FAR HE LEANS. A man bends over the bars only as far as his arms let him keep them bent like a rider's: the shoulder stays rLo (rLoS standing) to rHi (rHb more on the brakes, the arms
   braced) from the wrist on its grip, about 95 to 140 degrees at the elbow (a style that crouched deep with the chest far forward folded the arms to 50 degrees and put the shoulders at the grips' height; at the gate 64). shReach = that
   distance for a pelvis at x, y (the bike frame's side view) and a torso pitch tp shared up the spine as skeleton() shares it; reachTp = the pitch that keeps it inside (three Newton steps, the target only: the springs smooth it) */
Object.assign(PT,{rLo:0.38,rLoS:0.33,rHi:0.43,rHb:0.05,bkx:0.14,tpUs:0.26,sdy:-0.15,eGw:0.02,eGk:0.02,crS:0.05,eFl:0.04,gtX:0.05,gtP:0.12,rLoG:0.36,eGt:0.02,lcMx:0.14,lcK:0.04,lcH:0.10,lcD:0.20,lcW:13,lcP:0.3,aYm:12,lcTp:0,ephW:6,lcZ:0.25,lcR:1,tAir:0.06,eGo:0.02,zvT:0.35,rcLo:0.36,rcHi:0.45,rcMx:0.40,rcW:3,lgMx:0.850,lgK:0.012,zAv:1.8,rcN:0.015,rAir:0.03,sFl:0.05,sFk:0.015,sFx:-0.50,sFr:0.30,zaf:1,rHiS:0.42,rcLoS:0.32,rcHiS:0.41,sdx:0.11,zlg:0.12,edLo:0.22,edHi:0.255,aYm:6,prR:0.47,prK:0.6,prM:0.05,bkS:0.30,bkC:0.42,nkS:0.35,hLk:0.26,stSh:1,bkS2:0.17,bkC2:0.25,hgS:1,hgB:0.8,ePhD:0.80,rHb2:0.10,bkY:0.03,hgG:0.7,aTau:0.09,gHd:0.75,lgW:14,aTaY:0.045,ndX:0.19,ndY:0.13,ndP:0.18,ndR:0.11,ndG:0.4,hdP:0.7,hUp:1.15,zlD:0.10,zlU:0.11,rGs:0.04,gx:-0.05,gp:0.30,gtX:0.0,rvX:0,rLoG:0.36});
/* package 4, after a look by fresh eyes ("sitting up like on a chair, the back a flat plank, the helmet on top looking at the horizon; the elbows should drop because the chest tips forward, not because the arms swing down from an upright
   body"): bkS / bkC = the lower back's and the upper back's shares of his lean (the pelvis takes the rest: the upper back rounds over the bars), nkS = the neck's share of the head's look back up (the rest is the head's own: the chin
   comes forward over the bars), hLk = how far below the horizon he looks (rad: down the track, not at the sky) */
/* (package 4, a second look by fresh eyes: "on an invisible chair, a straight upright board": a man sitting slumps into the seat, his back a C; standing, and on the brakes, he HINGES AT THE HIPS: the pelvis tips forward with the back
   (bkS2 / bkC2: the smaller shares left to the lower and the upper back), his seat goes out behind him, the chest comes up and his name on the back stands up to be read. h = 0 sitting .. 1 hinged; hgS / hgB = how much standing and braking ask for) */
function spineShares(o,h){ o.bS=lerp(PT.bkS,PT.bkS2,h); o.bC=lerp(PT.bkC,PT.bkC2,h); o.pvS=1-o.bS-o.bC; }
function shReach(x,y,tp,shF,shU){
  const a=tp*SKO.pvS, b=tp*(1-SKO.bC), h=0.23+shU, sx=x+0.10*Math.sin(a)+0.16*Math.sin(b)+h*Math.sin(tp)+shF*Math.cos(tp), sy=y+0.10*Math.cos(a)+0.16*Math.cos(b)+h*Math.cos(tp)-shF*Math.sin(tp), g=BIKE.GRIP, dx=g.x-0.072-sx, dy=g.y+0.017-sy, dz=Math.abs(g.z)+0.01-0.215;
  return Math.sqrt(dx*dx+dy*dy+dz*dz); }
function reachTp(x,y,tp,shF,shU,lo,hi){
  for(let it=0;it<4;it++){ const d=shReach(x,y,tp,shF,shU), e=d<lo?d-lo:d>hi?d-hi:0; if(e===0) break; const dd=(shReach(x,y,tp+0.02,shF,shU)-d)/0.02; tp-=dd<-0.05?clamp(e/dd,-0.35,0.35):e<0?0.35:-0.2; }   /* (a shoulder already past the wrist: no slope to follow, he sits up a step) */
  return tp; }
/* package 4: the leg out as a leg moves: it starts and stops softly (st.dab is a straight ramp of a third of a second: the knee opened at 15 to 20 rad/s where a bike stood up out of the turn while the boot was still on its way out) */
function legOut(rig,st,dt,snap){ const S=rig.S, d=st.dab||0; if(snap||st.gate){ S[22]=d; S[23]=0; return d; } if(dt>0) spring(S,22,d,PT.lgW,1,dt,0); return d===0&&Math.abs(S[22])<0.012?0:S[22]; }
/* package 4: at the gate: a hand on his thigh (on the thigh as it was a picture ago: hip, knee), the left arm hanging, the boots on the dirt or on their way up to the pegs after the drop (r3d-rider-gate.js) */
function gateLimbs(g,o,st,Bm,v,dt){
  const tl=gv(g,GC.TL), hg=gv(g,GC.HANG), tr=gv(g,GC.TR); mulv(Rp,HIP_L[0],HIP_L[1],HIP_L[2],tv); HL[0]=P[0]+tv[0]; HL[1]=P[1]+tv[1]; HL[2]=P[2]+tv[2]; mulv(Rp,HIP_R[0],HIP_R[1],HIP_R[2],tv); HR[0]=P[0]+tv[0]; HR[1]=P[1]+tv[1]; HR[2]=P[2]+tv[2];
  if(st.gate&&g.knOk) for(let j=0;j<2;j++){ const a=j?tr:tl, b=j?0:hg, w=Math.min(1,Math.max(0,a)+Math.max(0,b)), f=j*3, H=j?HR:HL, s=j?1:-1; if(w<0.001) continue;
    let dx=g.kn[f]-H[0], dy=g.kn[f+1]-H[1], dz=g.kn[f+2]-H[2]; const l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, u=dy/l; let nx=-u*dx/l, ny=1-u*dy/l, nz=-u*dz/l+0.25*s; const n=Math.sqrt(nx*nx+ny*ny+nz*nz)||1, t=lerp(0.60,0.34,sst(0.35,0.80,-u)), q=0.105/n, k=Math.max(0,a)/(Math.max(0,a)+Math.max(0,b)||1);
    o.rel[j]=w; o.relS[j]=0; o.relT[f]=lerp(g.sh[0]-0.05,H[0]+dx*t+nx*q,k); o.relT[f+1]=lerp(g.sh[1]-0.55,H[1]+dy*t+ny*q,k); o.relT[f+2]=lerp(g.sh[2]-0.09,H[2]+dz*t+nz*q,k); o.relP[f]=-0.75; o.relP[f+1]=-0.10; o.relP[f+2]=s*0.75;
    const c=1-w+(j?0:0.55*clamp(o.toA||0,0,1)); o.relT[f]+=0.40*c; o.relT[f+2]+=s*0.26*c; }   /* (on its way there and back the hand goes round in front of him, never past his own armpit) */
  gateFeet(g,o,HL,HR,Bm,st.tF!=null&&st.tR!=null?(st.tF+st.tR)/2-Bm[13]:0,v,dt,!!st.gate,g.gT); }
/* B = the bike's world matrix elements (column-major, 16), st = the per-rider state (CONTRACT.md section 5), dt the last step (s) */
export function poseRide(rig,Bm,st,dt,out,base){
  DBG.id=rig.ph;
  const bp=bikePts(), S=rig.S;
  const px=Bm[12], py=Bm[13], pz=Bm[14];
  /* the bike's own acceleration in its frame (world position differences, filtered): a landing, a bump, the brakes, a turn */
  let teleport=false, jump=false;
  if(rig.init){ const dx=px-rig.pp[0], dy=py-rig.pp[1], dz=pz-rig.pp[2], d2=dx*dx+dy*dy+dz*dz; if(d2>9) teleport=true; else if(dt>0&&d2>Math.pow(Math.max(0.45,dt*32),2)) jump=true; }   /* (a jump of the bike faster than 32 m/s, e.g. the remount putting him back on his line, is not an acceleration the body feels) */
  if(!rig.init||teleport||jump){ rig.pp[0]=px; rig.pp[1]=py; rig.pp[2]=pz; if(!jump){ rig.pv[0]=rig.pv[1]=rig.pv[2]=0; } rig.a[0]=rig.a[1]=rig.a[2]=0; }
  else if(dt>=1/240){
    /* (package 4: a tracking filter (place, speed and acceleration together, aTau s along the ground, aTaY up and down): the frame's own time and the race clock differ by a few thousandths of a second from picture to picture, at 15 m/s a few centimetres, and twice
       divided by the frame's time that was 30 to 60 m/s2 of noise: it pushed his hips 10 cm and his chest 7 degrees back and forth on a straight at 20 to 30 pictures a second) */
    for(let c=0;c<3;c++){ const th=Math.exp(-dt/(c===1?PT.aTaY:PT.aTau)), e=(c===0?px:c===1?py:pz)-rig.pp[c]-rig.pv[c]*dt, dv=(1-th)*(1-th)/dt*e; rig.pp[c]+=rig.pv[c]*dt+(1-th*th)*e; rig.pv[c]+=dv; rig.a[c]=clamp(dv/dt,-60,60); } }
  const ax=rig.a[0], ay=rig.a[1], az=rig.a[2];
  const aLx=ax*Bm[0]+ay*Bm[1]+az*Bm[2], aLy=ax*Bm[4]+ay*Bm[5]+az*Bm[6], aLz=ax*Bm[8]+ay*Bm[9]+az*Bm[10];
  if(dt>0) rig.tw+=dt;
  /* brief 87: the body's swing with the bike's acceleration (a slower copy, 0.12 s), and the slow part of the bike's pitch (0.3 s): what is left (the bump's own pitch) is what the body holds level */
  if(!rig.init||teleport){ rig.afx=aLx; rig.afy=aLy; rig.pL=st.pitch||0; }   /* (package 4: a frame without time (R.dt 0) keeps the filters: it snapped them to their targets, a stand-up of 0.3 in one picture) */
  else { const kk=Math.min(1,dt*8); rig.afx+=(aLx-rig.afx)*kk; rig.afy+=(aLy-rig.afy)*kk; rig.pL+=((st.pitch||0)-rig.pL)*Math.min(1,dt/0.30); }
  /* the stance (milestone 2: the real ATTACK position: standing, the hips back over the pegs and low, the chest forward, the head over the bars, the arms
     bent; seated forward on the seat in a flat turn; each rider with his own style (rig.sty) and his own timing getting up on the pegs) */
  const sy=rig.sty;
  let standIn=clamp(st.stand||0,0,1); if(!st.gate){ standIn=lerp(standIn,standIn*standIn*(3-2*standIn),PT.stSh); standIn=clamp(standIn+(sy.stO||0)*4*standIn*(1-standIn),0,1); }   /* (package 4, a second look by fresh eyes: "hovering over the seat as if on an invisible chair": a man sits or stands, he does not hold the half-way squat the model's middle values (0.75 on the start straight) asked for: stSh sharpens them toward one or the other) */   /* (package 4: "20 men at the start, not two alike": the model has them all at 0.75 on the start straight; one stands tall, the next half sits) */
  if(!rig.init||teleport){ rig.sf=standIn; rig.sfv=0; }
  else { const w=3.2/(0.10+sy.lag*1.1*(1+0.5*(st.tir||0)*sy.tire)), n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n; for(let k=0;k<n;k++){ rig.sfv+=(w*w*(standIn-rig.sf)-2*w*rig.sfv)*h; rig.sf+=rig.sfv*h; } rig.sf=clamp(rig.sf,0,1); }   /* (a pack does not stand up on the same instant; brief 87: a critically damped filter, he eases up and down) */
  const stand=st.gate?standIn:rig.sf, crouch=clamp((st.crouch||0)*(st.gate||st.air?1:sy.pre),0,0.8), lean=st.lean||0, dab=legOut(rig,st,dt,!rig.init||teleport), adab=Math.abs(dab), pitchB=st.pitch||0, v=st.v||0, acc=st.acc||0;
  const air=!!st.air, kk=st.k||0, turn=clamp(Math.abs(kk)*14,0,1), wh=clamp(st.whoop||0,0,1);   /* (fix5) wh: deep in a whoop section at pace */
  const gl=gateStep(rig,st,dt,v,!rig.init||teleport), glw=gl?(st.gate?1:1-sst(0,0.5,rig.wk.gT)):0;   /* package 4: the men at the gate (r3d-rider-gate.js): gl = this man's own numbers while he waits and until his boots are up, glw = how much of the head's look is still his */
  const sit=1-stand, wk=rig.wk;   /* (brief 115: what his hands and feet do this frame: workStep above) */
  /* HB = how hard the bike is laid over, seated (0 under 23 deg, 1 from 54 deg). (Brief 82 sent the body in further than the bike; brief 115, the CEO: "leaning in too hard", "natural": he sits up on the outer edge of the seat and lets the bike go down
     under him.) */
  const hb=air?0:sst(0.40,0.95,Math.abs(lean))*sit, lsg=lean<0?-1:1;
  /* targets in the bike frame */
  const airY=(st.tl!=null?lerp(PT.airM,PT.airL,(1-sst(0.12,0.42,st.tl))):0.05)+sy.airH*(st.tl!=null?sst(0.05,0.3,st.tl):1);   /* (number 19: a tall, safe man keeps his hips up in the air, an all-in one folds over the bike) */   /* (brief 115: in the air he draws the bike up under him, knees bent; the legs reach out again for the landing) */
  let tx=lerp(bp.sx+0.10,-0.10-PT.sdx+sy.hip,stand)+sy.inF*turn*sit+0.03*adab+0.02*hb, ty=lerp(bp.sy+0.10,1.25-PT.sdy+(sy.crouch>0?0.4:1)*sy.crouch,stand)-crouch*(PT.crS*sit+0.20*stand)+(air?airY:0), tz=0.045*Math.sign(dab)*adab-sy.hbZ*hb*lsg;   /* (brief 115, the CEO 2026-12-24: natural turns: he sits on the outer edge of the seat and pushes the bike down under him, he does not hang off the inside) */   /* (fix5: hips a little further to the inside with the leg out; brief 82: and with the lean) */
  tx-=sy.whB*wh; ty-=sy.whD*wh; tx-=PT.hipB;   /* (number 19: a man who skims them sits further back and lower) */
  const rvv=st.gate?st.rev||0:0, lw=st.gate?1:wk.gT<3?1-sst(0.3,1.4,Math.max(wk.gT,v/9)):0; if(rvv>0){ ty-=PT.rvY*rvv; tx+=PT.rvX*rvv; } tx+=PT.gtX*lw;   /* (package 4: lw, the gate's forward stance, fades over the launch's first 1.4 s: it switched off at the drop, the hips slid back 14 cm and the arms snapped straight in two pictures) */   /* brief 91 round 1: on the revs he drops over the bars (package 4: forward onto the front of the seat and into its foam, 3 cm; the 12 cm of before sank him through the seat and folded his arms to 35 degrees) */
  /* brief 87: THE WEIGHT SWINGS WITH THE BIKE. Hard on the brakes: the hips are pushed back over the rear fender and the chest drops over the bars (the arms brace); on the gas: the chest drives forward over the bars, the hips are left behind a little (the arms take the pull). The passive part is the spring's own forcing below (aLx). */
  /* (brief 115: he does it himself and a little BEFORE the bike does (wk.bk, wk.gas): on the brakes the hips go back over the rear fender and the arms brace, nearly straight, the chest held up against the stop; with the power he slides up to
     the tank and puts his chest over the bars) */
  tx+=sy.fwdSit*sit+(-PT.bkx*wk.bk*(0.60+0.40*stand)+PT.gx*wk.gas*(sit-0.3*stand)*wk.push)*sy.shift; ty-=PT.bkY*wk.bk*stand;
  tx+=0.012*Math.sin(rig.tw*0.9+rig.ph*0.7)*sy.bob*(0.4+0.6*stand);   /* (the weight drifts a little back and forth) */   /* (fix5: the whoops: the hips back over the rear fender, the knees a little more bent, the weight off the front wheel) */
  tx-=st.mB||0; ty+=st.mU||0;   /* (brief 98: a mistake before a fall: his hips thrown back, up off the bike) */
  const nd=sst(0.06,0.50,-(air?pitchB:rig.pL))*(air?1:PT.ndG)*(0.4+0.6*stand); tx-=PT.ndX*nd; ty-=PT.ndY*nd;   /* nose down on the way down: the hips go back (package 4: and he lets the bars go away from him: longer arms, the chest up against the world. With the hips 7 cm back and his arms as short as on the flat he lay head first over the bars before every landing, his eyes on the front wheel) */
  let tp=lerp(0.90-PT.tpUp,1.12+PT.sdp-PT.tpUs,stand)+sy.pitch+0.22*crouch*(st.gate?0.4:1)-PT.sitUp*sy.sitK*sst(0.12,0.50,Math.abs(lean))*(air?0:sit)+(PT.gp*wk.gas*(1-0.35*stand)*wk.push-PT.bkp*wk.bk)*sy.shift-clamp(rig.afx*0.005,-0.05,0.05)*(air?0.3:1)+pitchB*(air?0.78:0.5)+0.05*wh+0.012*Math.sin(rig.tw*2.45*sy.bob+rig.ph*1.9)+0.02*Math.sin(rig.tw*0.62+rig.ph*2.3)*sy.bob*(1-0.5*clamp(v/14,0,1))+clamp(rig.sfv*0.045,-0.08,0.10);   /* torso pitch forward (in the air he holds his body against the bike's pitch) */
  tp+=PT.rvP*rvv+PT.gtP*lw-PT.ndP*nd; if(st.ges) tp-=st.ges.rx*(0.32*sit+(st.ges.hon?0.42*stand:0.10*stand));   /* (number 13: the race is over: he sits up) */
  if(air&&Math.abs(pitchB)<0.02) tp-=0.06; tp+=st.mP||0; if(air) tp+=sy.airP;
  if(gl){ tx+=gv(gl,GC.PX); ty+=gv(gl,GC.PY); if(st.gate) tp=lerp(gv(gl,GC.TP)+sy.pitch-PT.bar,tp,gl.rd); }
  spineShares(SKO,clamp(PT.hgS*stand+(PT.hgB*wk.bk+PT.hgG*Math.max(lw,wk.gas))*sit,0,1)*(1-(st.trk?clamp(st.trk.a||0,0,1):0)));
  if(gl&&st.gate) spineShares(SKO,lerp(gv(gl,GC.HG),PT.hgG,gl.rd));
  const rBk=PT.rHb*wk.bk+PT.rHb2*sst(0.6,1,wk.bk)*(0.5+0.5*stand);   /* (package 4: how much further his arms may stretch on the brakes: a little with the first touch, to about 140 degrees at the elbow when they bite: he pushes himself back off the bars, chest up) */
  const rcF=Math.max(-PT.rcN,sy.rch||0)+PT.rAir*(rig.upB||0);   /* (package 4: the folded end of his reach: a man who rides close to his bars has 1.5 cm less, never the 3.5 cm that folded his arms to 55 degrees; and a little longer arms in the air, the bike hanging loose under him) */
  const shFv=PT.shFb+0.012*stand+0.010*wk.gas-0.020*wk.bk+0.012*rvv, shUv=PT.shUp+0.004*stand+0.006*wk.gas+0.012*wk.bk+(gl?gv(gl,GC.SHU):0), gLo=gl&&st.gate?lerp(0.35,GATE.lo+0.03*(gl.u-0.5),gl.rd)-0.30*Math.max(gv(gl,GC.TL)*gv(gl,GC.TR),0):-1, gHi=gl&&st.gate?lerp(0.525,PT.rHi,gl.rd)+0.4*gv(gl,GC.TL)*gv(gl,GC.TR):-1;   /* (package 4: the shoulders' own place on the chest, below) */
  if(!st.ges&&!st.trk){ const lc0=clamp(S[18],-0.06,0.26)*(0.55+0.45*stand)*PT.lcR; tp=reachTp(tx-0.30*lc0,ty-lc0,tp,shFv,shUv,gLo>0?gLo:lerp(lerp(PT.rLo-PT.rGs*Math.min(1,wk.gas),PT.rLoS,stand),PT.rLoG,lw)+rcF,gHi>0?gHi:lerp(PT.rHi,PT.rHiS,stand*(1-lw))+rBk+PT.ndR*nd+(sy.rch||0)); }   /* (package 4: with the landing's compression as it is (S[18], last picture's): his chest stays up as the hips go down, the elbows bend no further than the arms' reach allows) */   /* (package 4: the arms' reach sets how far he leans, above) */
  const tnS=air?0:clamp(lean/0.62,-1,1);   /* (brief 115: how deep in a turn, + = to the right) */
  let tr=-(air?0.62:PT.trK)*lean+(air?0:(sy.tro||0))+(gl?gv(gl,GC.ROLL):0);   /* (package 4: trK, a fifth more upright than the bike: with a third the outside shoulder sat so low against the outside grip that the outside arm stood level from behind) */   /* (brief 115: his shoulders stay about a third more upright than the bike in every turn, as a motocross rider's do; brief 82 had rolled them in past the bike) */   /* torso roll relative to the bike: more upright than the bike on the straights and in the air (he stays upright while the bike is whipped under him), brief 82: in a hard turn the shoulders go IN past the bike's own lean (+0.15 rad), was 26 deg more upright than the bike */
  /* idle life: the rider works on the bike: shifts a little, faster with speed */
  const sw=Math.sin(rig.tw*(2.3+0.05*v)+rig.ph)*0.7+Math.sin(rig.tw*(5.1+0.1*v)+rig.ph*2.1)*0.3, spd=clamp(v/14,0,1);
  const lz=sy.loose*(1+0.6*(st.tir||0)*sy.tire); tr+=sw*0.025*lz*(0.4+spd); tp+=Math.sin(rig.tw*3.7+rig.ph*1.3)*0.012*lz*(0.4+spd);   /* (number 19: a tired man is looser) */
  const kEff=st.kE!=null?0.25*kk+0.30*clamp(st.kP||0,-0.25,0.25)+0.45*clamp(st.kE,-0.25,0.25):0.45*kk+0.55*clamp(st.kP||0,-0.25,0.25), hyT=clamp(-kEff*11+sy.head*(1-turn)+Math.sin(rig.tw*0.37+rig.ph*1.3)*sy.look*(1-turn)*(1-0.5*spd),-0.62,0.62), pDev=clamp(pitchB-rig.pL,-0.45,0.45), hpT=Math.max(-PT.hUp,-tp+0.02+(PT.hLk+(sy.hLk||0))*(air?0.5:1)+PT.hdP*(air?pitchB:rig.pL)+PT.headK*pDev*(air?0:1));   /* (package 4: hdP: his eyes stay on the ground ahead however the bike stands: level up a jump's face, a little down before the landing (they followed the bike: up into the sky, then down at the front wheel); hUp = a neck bends back so far (rad)) */   /* brief 87: the head also looks about a little on a straight, and holds the bump's pitch out of the eyes' level */   /* brief 82: the head turns INTO the turn, toward the exit (it turned to the outside: +k * 9, a positive yaw looks left), half on the bend he is in, half on the one 0.5 s ahead */
  const hyG=gl?lerp(hyT,gv(gl,GC.HY)+0.4*hyT,glw):hyT, hpG=gl?lerp(hpT,Math.max(-PT.hUp,-tp+gv(gl,GC.HP)),glw):hpT;   /* (package 4: at the gate he looks where he likes) */
  if(!rig.init||teleport){ S[0]=tx; S[1]=0; S[2]=ty; S[3]=0; S[4]=tz; S[5]=0; S[6]=tp; S[7]=0; S[8]=tr; S[9]=0; S[10]=hpG; S[11]=0; S[12]=hyG; S[13]=0; S[14]=0; S[15]=0; S[16]=lean; S[17]=0; S[20]=0; S[21]=0; S[18]=0; S[19]=0; rig.init=true; }
  rig.fl0=false;
  if(dt>0){
    const w1=11.5, z1=0.72;
    if(st.landed){ const im=st.impact||0; rig.lcA=Math.min(PT.lcMx,PT.lcK*im)*(0.5+0.5*Math.max(stand,crouch>0.15?1:0)); rig.lcT=0; S[7]+=Math.min(0.9,0.05*im)*PT.lcP; }   /* (package 4: the knees and elbows TAKE IT IN OVER A QUARTER OF A SECOND: a depth by the impact (st.impact, m/s; 4 cm a m/s, 14 cm at most) that the critically damped spring S[18] goes to in about 0.25 s, holds 0.1 s and gives back over half a second. Before, a kick of speed into S[18], the absorber's lag and the bike's own stop pushing the springs all came at once: the hips fell 42 cm in two pictures, the elbows folded to 53 degrees, the knees to 61) */   /* brief 87: the landing: the hips and shoulders go down through the bent legs and arms (S[18]: how far, S[19]: how fast) and come back up over half a second */
    if(air&&!rig.airP&&stand>0.3) S[3]+=Math.min(PT.popM,PT.popK*v)*(0.4+0.6*stand);   /* the take-off: the legs push up off the lip */
    if(rig.lcA>0){ rig.lcT+=dt; if(rig.lcT>PT.lcH+6*PT.lcD) rig.lcA=0; }
    spring(S,18,rig.lcA>0?rig.lcA*(rig.lcT<PT.lcH?1:Math.exp(-(rig.lcT-PT.lcH)/PT.lcD)):0,PT.lcW,1,dt,0);
    const own=aLx>0?1-PT.gHd*Math.min(1,wk.gas):1;   /* (package 4: gHd: the push he makes himself with the throttle does not swing him back: he leans into it before it comes. Out of the gate it had stood him up from 40 to 28 degrees) */
    spring(S,0,tx,w1,z1,dt,-aLx*(air?0.55:PT.xf*sy.shift*own)); spring(S,2,ty,w1,z1,dt,-clamp(aLy*0.9*(1-(rig.zk||0)),-PT.aYm,PT.aYm)*(rig.lcA>0?sst(PT.lcZ*0.5,PT.lcZ*1.5,rig.lcT):1)); spring(S,4,tz,w1*0.9,z1,dt,-aLz*0.4);   /* (scale: on the ground the legs' absorber below takes the bike's bobbing; the spring keeps the stance, a landing's kick and the air's lift) */
    spring(S,6,tp+PT.tpit*pDev*(air?0:1)+PT.lcTp*S[18],9.5,0.8,dt,air?0:-aLx*PT.tf*sy.shift*own); spring(S,8,tr,8.0,0.8,dt,0);
    spring(S,16,air?0.5*lean:lean,13,1,dt,0);   /* (brief 115: the lean as his arms know it: no jump at a take-off) */
    spring(S,14,-(PT.yB*steerOf(st)+PT.yT*tnS)*(air?0.5:1)+(gl?gv(gl,GC.YAW):0),9,0.9,dt,0);   /* (brief 115: the shoulders turn with the bars) */
  }
  rig.airP=air;
  /* the head looks into the turn and keeps its eyes on the road ahead whatever the torso does */
  if(dt>0){ spring(S,10,hpG,12,0.8,dt,0); spring(S,12,hyG,7,0.9,dt,0); }
  /* (scale, 2026-10-19: the CEO, "the suspension needs to be better") THE LEGS AND ARMS ABSORB: the hips follow the bike's SMOOTH path in the world (a tracking filter: it
     follows a ramp or a jump face exactly, but not the bumps: 0.7 Hz, critically damped, so the whoops' 3 Hz chatter, braking bumps and the kick of a landing are left out of it); the legs take the
     difference (the hips held down when the bike pops up under him, held up when it drops), the arms reach the bars by themselves (IK). Standing: most of it; seated: a part (the
     seat carries him); in the air: none (he flies with the bike). Measured in the whoops (milestone 2): the head moved 1.16 x the chassis */
  let zAb=0;
  { const yb=Bm[13];
    if(!rig.zOn||teleport||jump){ rig.zy=yb; rig.zv=0; rig.zp=yb; rig.zk=0; rig.zvb=0; rig.zOn=true; }
    else if(dt>0){ const vb=(yb-rig.zp)/dt, w=PT.zw, n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n, zb0=rig.zvb||0; rig.zp=yb; rig.zvb=zb0+(vb-zb0)*Math.min(1,dt/PT.zvT); const aff=clamp(PT.zaf*(rig.zvb-zb0)/dt,-15,15);   /* (aff: and the smooth climb's own change: the bike gathering speed down the hill of mx-2026-8's start left the tracker 13 to 25 cm above it and the hips on stilts; at the dip at the bottom it was 80 cm behind) */   /* (package 4: zvb, the bike's climb or fall smoothed over a third of a second: the tracker takes that whole and only zc of the quick part, so it FOLLOWS a slope (on the downhill start of mx-2026-8 it lagged 40 cm behind, held every rider's hips 14 cm up and his arms locked straight) and still lets the bumps go) */
      if(rig.lcA>0&&rig.lcT<PT.lcZ){ rig.zy=yb; rig.zv=st.landed?0:vb; rig.zvb=rig.zv; }   /* (package 4: for the landing's first quarter second the tracker sits on the bike: the landing's compression is S[18]'s alone. The flight's fall carried in the tracker, the bike's stop pushing the spring and S[18] all came at once) */
      else if(air){ const ka=Math.min(1,dt*10); rig.zy+=(yb-rig.zy)*ka; rig.zv+=(vb-rig.zv)*ka; }   /* (brief 87: through the air the tracker goes to the bike (as fast as the legs let go): no lag to carry into the landing) */
      else { for(let k=0;k<n;k++){ const a=w*w*(yb-rig.zy)+2*w*(PT.zc*vb+(1-PT.zc)*rig.zvb-rig.zv)+aff; rig.zv+=a*h; rig.zy+=rig.zv*h; }
        const e=rig.zy-yb, m=PT.zlg; if(e>m||e<-m){ rig.zy=yb+(e>0?m:-m); rig.zv+=(vb-rig.zv)*Math.min(1,dt*8); } }   /* (package 4: never further from the bike than the legs could make up: in the dip at the foot of mx-2026-8's start hill the tracker was 40 to 60 cm below the bike and held every rider squashed onto the seat for half a second) */
      rig.zk+=((air?0:Math.min(0.96,(PT.zk0+PT.zk1*stand+0.14*wh)*sy.absorb))-rig.zk)*Math.min(1,dt*12); }   /* (how much the legs take: eased in and out over about 0.1 s) */
    { const x=(yb-rig.zy)*rig.zk*Bm[5], lim=(x>0?lerp(PT.zlim,PT.zlD,stand):PT.zlU)+0.05*wh; zAb=lim*Math.tanh(x/lim);   /* (the dabbing leg's foot is on the ground: the hips take less of a bump then, or the leg is stretched / folded past its reach) */ if(zAb>0) zAb*=(1-PT.dzp*Math.min(1,adab*1.5)); else zAb*=(1-PT.dzn*Math.min(1,adab*1.5));
      if(rig.zAo&&!teleport&&!jump){ const q=rig.zAs||0, m=PT.zAv*Math.max(0,dt); zAb=q+clamp(zAb-q,-m,m); } rig.zAo=true; rig.zAs=zAb; } }   /* (package 4: zAv, m/s: legs and arms have a speed: at the foot of a steep face the hips dropped 15 cm in one picture) */   /* (brief 87: the legs and arms take up to 17 cm of a bump, with a soft end (was a hard +-7 cm)) */
  /* the pelvis position, clamped so the legs always reach the pegs and never fold flat */
  const Px=clamp(S[0],tx-0.20,tx+0.20), Py=clamp(S[2]-zAb,ty-0.26,ty+0.20), Pz=clamp(S[4],tz-0.15,tz+0.15);
  { const lcE=clamp(S[18],-0.06,0.26)*(0.55+0.45*stand), kp=air?0:(0.35*PT.kpit/0.45+PT.kpit*stand)*sy.absorb, ph=-pDev*kp, c=Math.cos(ph), s2=Math.sin(ph), fx0=bp.px-0.095, fy0=bp.py+0.115, rx=Px-0.30*lcE-fx0, ry=Py-lcE-fy0;
    P[0]=fx0+rx*c-ry*s2; P[1]=fy0+rx*s2+ry*c; P[2]=Pz; }   /* brief 87: the landing's compression, and the hips kept where they were in the WORLD against the bump's own pitch (they turn about the pegs, the legs take it up) */
  /* the pelvis frame: the torso's pitch is shared up the spine; the pelvis takes a part, rolled a little */
  let pitch=S[6]; const roll=S[8];
  { let pC=0; if(!st.ges&&!st.trk&&dt>0){ const sk=stand*(1-lw), p2=reachTp(P[0],P[1],pitch,shFv,shUv,gLo>0?gLo-0.015:lerp(PT.rcLo-PT.rGs*Math.min(1,wk.gas),PT.rcLoS,sk)+rcF,gHi>0?gHi+0.01:lerp(PT.rcHi,PT.rcHiS,sk)+rBk+PT.ndR*nd+(sy.rch||0)); pC=clamp(p2-pitch,-PT.rcMx,PT.rcMx); }
    const q=rig.pC||0; rig.pC=dt>0?q+clamp(pC-q,-PT.rcW*dt,PT.rcW*dt):q; pitch+=rig.pC; }   /* package 4: THE ARMS AS HE IS: where the legs' absorber, a landing or the bike's own pitch have put the hips (P), the chest leans over the bars before the arms lock straight and sits up before they fold flat (the reach rcLo to rcHi: 91 to 126 degrees at the elbow), at most rcW rad/s; the head keeps its look (below). Over the rollers of an outdoor start the arms went from 70 to 149 degrees and back */
  Rz(T1,-pitch*SKO.pvS); Rx(T2,roll*0.30); mm(T2,T1,Rp);
  /* the contact targets: hands on the grips, the ankles over the pegs (the boot's ball on the peg; the inside foot out in a flat turn) */
  const o=SKO; o.pitch=pitch; o.roll=roll; o.yaw=S[14]; o.hpitch=S[10]-rig.pC; o.hyaw=S[12]-S[14]; o.hroll=clamp(-0.36*(lean+S[8])+(sy.hRo||0)+(gl?gv(gl,GC.HR):0),-0.6,0.6)*(air?0.4:1);   /* brief 82: the head stays nearer upright than the bike and the torso (the neck takes 36% of the lean back: the eyes level) */ o.fwdX=HINT; o.herr=0;
  tearStep(rig,st,dt,air,teleport); o.toA=rig.to.A; o.toP=rig.to.P; if(o.toA>0.0005){ o.hyaw+=0.17*o.toA*(1-0.35*o.toP); o.hroll+=0.10*o.toA; o.hpitch+=0.05*o.toA; }   /* (E5 round 2: the head turns a little towards the hand that pulls, his left, and tips) */
  if(gl&&!rig.to.on){ o.toA=clamp(gv(gl,GC.GG),0,1); o.toP=0.12*o.toA; }   /* brief 82: the left hand's trip to the goggles (above) */
  /* the hands are on the grips AS THE BARS ARE TURNED (r3d-bike.js steerOf / steerXYZ: the same turn the bike draws), so the arms follow the steering */
  { const D=st.dm|0, dl=steerOf(st)+barShake(D,st); gripAt(D,0,o.hand,0); gripAt(D,1,o.hand,3); if(dl>1e-4||dl<-1e-4) for(let k=0;k<6;k+=3) steerXYZ(o.hand[k],o.hand[k+1],o.hand[k+2],dl,o.hand,k);   /* (number 8: bent bars: his hands are where the grips are now) */
    /* brief 115: the bars as they are turned (along them, forward, up) and each hand's angle round its grip: the right one rolls with the throttle, a finger on a lever lifts the knuckles a little */
    const bz=o.bz, bx=o.bx, by=o.by, h=o.hand; bz[0]=h[3]-h[0]; bz[1]=h[4]-h[1]; bz[2]=h[5]-h[2]; const l=Math.sqrt(bz[0]*bz[0]+bz[1]*bz[1]+bz[2]*bz[2])||1; bz[0]/=l; bz[1]/=l; bz[2]/=l;
    const q=Math.sqrt(1-bz[0]*bz[0])||1; bx[0]=q; bx[1]=-bz[0]*bz[1]/q; bx[2]=-bz[0]*bz[2]/q; by[0]=bz[1]*bx[2]-bz[2]*bx[1]; by[1]=bz[2]*bx[0]-bz[0]*bx[2]; by[2]=bz[0]*bx[1]-bz[1]*bx[0];
    o.grip=1; o.al[0]=PT.hl-0.05*wk.cvL; o.al[1]=PT.h0+PT.h1*wk.thr*wk.push; }
  o.knee[0]=bp.kx; o.knee[1]=bp.ky; o.knee[2]=bp.kz; o.kneeAim=clamp(0.78*(1-stand)+0.55*stand+sy.knee,0,1);   /* the knees press on the shrouds (BIKE.KNEE): the leg's IK bends toward that point (standing too: he grips the bike with his knees) */
  o.foot[0]=bp.px-0.095; o.foot[1]=bp.py+0.115; o.foot[2]=-bp.pz; o.foot[3]=bp.px-0.095; o.foot[4]=bp.py+0.115; o.foot[5]=bp.pz;
  o.dabSide=0; o.kneeX=0; o.kneeUp=0; o.kneeF=0; o.kneeRel=0;
  /* brief 115: THE BOOTS WORK: the right one turns down on the rear brake pedal, the left one hooks the gear lever up or treads it down, both about the ball of the foot on its peg (the heel goes the other way) */
  { const tR=PT.tB*wk.brR*(1-clamp(dab*2.5,0,1)), tL=-PT.tS*wk.shf*(1-clamp(-dab*2.5,0,1)); o.toeW[0]=tL; o.toeW[1]=tR;
    let c=Math.cos(tL), n=Math.sin(tL); o.foot[0]=bp.px-0.095*c+0.115*n; o.foot[1]=bp.py+0.095*n+0.115*c; c=Math.cos(tR); n=Math.sin(tR); o.foot[3]=bp.px-0.095*c+0.115*n; o.foot[4]=bp.py+0.095*n+0.115*c; }
  o.kg[0]=o.kg[1]=0;
  if(adab>0.01&&!(gl&&st.gate)){
    /* fix5 THE LEG OUT (the CEO, "maybe put their leg out as they're turning"): the inside foot comes off the peg UP first, then out and forward, and hangs a hand over the dirt, as a motocross rider's does in a
       flat corner: the target is a place over the DIRT (0.8 m in from the bike's ground line, 0.17 m over the dirt there: st.gl is the dirt's slope across the lane), turned into the bike's own frame by
       the lean it has now: the old target was a fixed point of the bike (0.30, 0.52, 0.46), which at 50 deg of lean is AT the dirt (the boot went through it, the leg dangled). The knee goes out and up. */
    const R=dab>0, k=adab, i=R?3:0, s=R?1:-1, ph=clamp(lean*s,0,1.1), gin=clamp((st.gl||0)*s,-1,1), dh=clamp(st.dabH||0,0,1), dF0=0.35+(0.80+0.14*dh-0.35)*sst(0.10,0.75,Math.abs(lean)), hF0=Math.max(0.06,(st.gFt!=null?st.gFt:gin*dF0)+0.14-0.11*dh)+0.09,   /* (brief 82: harder = further out and lower; st.gFt = the dirt's real height under the boot, 0.7-1.1 m inside the lane, over the lane's own) */
      /* (the place over the dirt is low-passed at 70 ms (the dirt under the boot steps with every bump): no foot speed from the sampling) */
      dF=rig.dFon&&dt>0?(rig.dFs+=(dF0-rig.dFs)*Math.min(1,dt*14)):(rig.dFs=dF0), hF=rig.dFon&&dt>0?(rig.hFs+=(hF0-rig.hFs)*Math.min(1,dt*14)):(rig.hFs=hF0),
      cp=Math.cos(ph), sp=Math.sin(ph), zl=dF*cp-hF*sp, yl=dF*sp+hF*cp, kx=sst(0.12,1,k), ku=sst(0,0.65,k), kz=sst(0.25,1,k);
    if(dt>0) spring(S,20,k*sst(0.20,0.60,Math.abs(lean)),PT.legW*sy.legQ,1,dt,0); const u=clamp(S[20],0,1);
    o.foot[i]=lerp(o.foot[i],0.24+PT.legX*sy.legK*u,kx);   /* (brief 115: the leg reaches FORWARD, toward the front axle, as a motocross rider's: folded up beside the tank its knee stood in his own hand) */ o.foot[i+1]=lerp(o.foot[i+1],yl,ku); o.foot[i+2]=lerp(o.foot[i+2],s*zl,kz);
    { const hx=P[0], hy=P[1]-0.03, hz=P[2]+s*0.095, dx=o.foot[i]-hx, dy=o.foot[i+1]-hy, dz=o.foot[i+2]-hz, d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, m=PT.legM; if(d>m){ const q=1+sst(0,0.35,k)*((m+0.07*Math.tanh((d-m)/0.07))/d-1); o.foot[i]=hx+dx*q; o.foot[i+1]=hy+dy*q; o.foot[i+2]=hz+dz*q; } }   /* (never a locked knee: the leg stays a little bent however far the dirt is) */
    o.dabSide=s; o.kneeX=lerp(0.38,PT.legO,u)*k; o.kneeUp=lerp(0.55,PT.legU,u)*k; o.kneeF=PT.legF*u*k; o.kneeRel=0.9*k; rig.dFon=true; } else { rig.dFon=false; S[20]*=0.8; S[21]=0; }
  if(dt>0) rig.tAir=(rig.tAir||0)+((air?sst(0.02,0.25,st.tl!=null?st.tl:1):0)-(rig.tAir||0))*Math.min(1,dt*10); else if(rig.tAir==null) rig.tAir=0;
  o.toe[0]=o.toe[1]=0.12+PT.tAir*rig.tAir-0.1*stand;   /* (package 4: in the air the toes drop a little, eased in and out over 0.1 s and flat again before the landing (st.tl): the 0.28 rad of before switched on and off in one picture (the ankle at 15 rad/s at every take-off and landing) and stood the ball of the boot 4 to 5 cm off its peg all through the flight) */ o.toe[0]+=o.toeW[0]; o.toe[1]+=o.toeW[1]; if(adab>0.01&&!(gl&&st.gate)){ const k=adab; if(dab>0) o.toe[1]=lerp(o.toe[1],-0.35,k); else o.toe[0]=lerp(o.toe[0],-0.35,k); }
  /* the elbows (milestone 2; they were a straight 'wing' out to the side from behind): OUT and a little BACK with the arm visibly bent, as the cover's
     riders: from behind the upper arm drops about 30 degrees from the shoulder to the elbow, the forearm comes back in and down to the grip; each rider
     carries them his own way (rig.sty.flare, rig.sty.up) */
  o.toeOut=0.12+0.15*adab; o.kneeOut=0.20+0.06*stand; o.elbowOut=(0.62+0.06*turn)*sy.flare; o.elbowUp=(sy.up-1.0)*0.5-0.04+0.05*stand; o.elbowBack=0.30; o.elbowAdapt=false;
  /* package 4: THE SHOULDERS where a man's are (they were shrugged 10 to 13 cm up the spine and back: the jersey's shoulders stood at the helmet's chin, the head sank between them and the arms came out level from behind): reaching for the bars they
     come forward round the chest (shF), a little more standing and on the gas, back when the arms brace on the brakes, which lifts them a touch (shU) */
  o.shF=shFv; o.shU=shUv;
  /* brief 115: the two elbows: about level with the shoulders, each rider his own way; the outside one comes up in a turn (he pushes the bars down with it), the inside one drops; the right one sinks as the wrist rolls the gas open and rises as it shuts */
  /* (package 4: they HANG under the shoulders, seated 20 cm, standing 22 cm, each man 3 cm either way (sy.up: the ones who ride with them high); the exact solve in skeleton() puts them there) */
  { const ln=S[16], tn=clamp(ln/0.62,-1,1), a=tn*tn*(3-2*Math.abs(tn)), l=tn>0, b=PT.eDr+PT.eSt*stand-PT.eSy*(sy.up-1)-PT.eFl*(sy.flare-1.1)-0.012*wk.gas+0.025*(st.tir||0)*sy.tire+PT.eGt*lw+(gl?gv(gl,GC.ED):0);   /* (number 19: and his elbows sag) */ const eHi=PT.edHi+(gl?Math.max(0,gv(gl,GC.ED)):0), bL=clamp(b+(sy.eLR||0),PT.edLo,eHi), bR=clamp(b+PT.eTh*(wk.thr-0.4)-(sy.eLR||0),PT.edLo,eHi); o.eBk=PT.eBk+(gl?gv(gl,GC.EB):0); o.ed[0]=bL+(l?-PT.eOut:PT.eIn)*a; o.ed[1]=bR+(l?PT.eIn:-PT.eOut)*a;   /* (package 4: edLo / edHi: the upper arm 43 to 58 degrees under the level outside the turns, whatever the man (the brief: 45 to 55); a sum of all a man's own numbers hung one arm 64 degrees down, a stick from the side) */ o.eg[0]=PT.eGw-(l?PT.eGo*a:0); o.eg[1]=PT.eGw-(l?0:PT.eGo*a);   /* (package 4: deep in a turn the outside grip stands as high as his shoulder: there its forearm may rise to it a little (eGo) and the elbow stays level with the shoulder; it stood 5 to 12 cm over it on the brakes into a turn) */ rig.upB=(rig.upB||0)+((air?1:0)-(rig.upB||0))*Math.min(1,dt*8); const lu=lerp(lean,ln,rig.upB); o.uy=Math.cos(lu); o.uz=-Math.sin(lu); }   /* (package 4: on the ground his elbows hang against the bike's true lean (gravity is felt at once): against the lean spring's lagging copy they rode 4 cm high on one side and low on the other whenever the bike flicked from one side to the other; in the air (no weight to hang by) against the body's own, as before, eased over an eighth of a second at the take-off and the landing) */
  o.rel[0]=o.rel[1]=0; o.relS[0]=o.relS[1]=0; o.trk=0; o.kneeU=0; o.kneeB=0; if(st.trk&&TRK.fn) TRK.fn(P,Rp,o,st.trk); else if(st.ges&&st.ges.k) gesture(P,Rp,o,st.ges,stand);   /* (number 12: the winner's trick, his fist in the air) */
  if(gl) gateLimbs(gl,o,st,Bm,v,dt);
  /* the reach: the pelvis is pulled / pushed along the line to the pegs so the legs neither overstretch nor fold flat */
  { const hx=P[0], hy=P[1]-0.03, hz=P[2], ax=(o.foot[0]+o.foot[3])*0.5, ay=(o.foot[1]+o.foot[4])*0.5, az=(o.foot[2]+o.foot[5])*0.5;
    let dx=ax-hx, dy=ay-hy, dz=az-hz, d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
    const lmax=adab>0.5?0.80:0.855, lmin=0.34; let c=0; if(d>lmax) c=d-lmax; else if(d<lmin) c=d-lmin;
    if(c!==0){ c*=1-o.trk; P[0]+=dx/d*c; P[1]+=dy/d*c; P[2]+=dz/d*c; }
    /* package 4: and each leg from its own hip (the middle of the two let one leg of a rider standing in a turn, his hips over to one side and rolled, lock straight at 172 deg: then the boot leaving its peg for the leg out came up 7 cm in one
       picture); the leg that goes out lets go of this as it leaves (its own limit, PT.legM, takes over) */
    for(let j=0;j<2;j++){ const ho=j?HIP_R:HIP_L, f=j*3, wo=adab>0.01&&(j?dab>0:dab<0)?1-sst(0,0.35,adab):1; mulv(Rp,ho[0],ho[1],ho[2],tv);
      const lx=o.foot[f]-P[0]-tv[0], ly=o.foot[f+1]-P[1]-tv[1], lz=o.foot[f+2]-P[2]-tv[2], l=Math.sqrt(lx*lx+ly*ly+lz*lz)||1, u=(l-PT.lgMx)/PT.lgK, e=(u>-5?PT.lgK*(u>20?u:Math.log(1+Math.exp(u))):0)*wo*(1-o.trk); if(e>0){ P[0]+=lx/l*e; P[1]+=ly/l*e; P[2]+=lz/l*e; } }   /* (package 4: a soft end, the knee never straighter than about 150 degrees: down the back of a jump the hips rose until both legs stood locked, and at the bottom the knees went from 159 to 110 degrees in two pictures) */
    if(!o.trk) seatFloor(P,bp.sy); }
  /* the arms: if the shoulders are further from the grips than the arms are long, the whole upper body moves toward the bars (a little) */
  o.eph=rig.eph; o.ephD=rig.ephOk&&!teleport?PT.ephW*Math.max(0,dt):-1;
  skeleton(P,Rp,o);
  for(let it=0;it<3;it++){ const lmax=LEN.UA+LEN.FA-0.022; let dxs=0, dys=0, dzs=0, cm=0;   /* (brief 115: to the wrists; asked again when one pull is not enough: the inside arm in the deepest turns) */
    for(let sd=0;sd<2;sd++){ if(o.rel[sd]>0.35) continue; const S0=sd?SRr:SL, W0=sd?WR:WL, dx=W0[0]-S0[0], dy=W0[1]-S0[1], dz=W0[2]-S0[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; if(d-lmax>cm){ cm=d-lmax; dxs=dx/d; dys=dy/d; dzs=dz/d; } }
    if(!(cm>1e-4)) break; const c=Math.min(0.12,cm); P[0]+=dxs*c; P[1]+=dys*c*0.7; P[2]+=dzs*c*0.6; if(!o.trk) seatFloor(P,bp.sy); o.herr=0; skeleton(P,Rp,o); }
  rig.eph[0]=o.ephN[0]; rig.eph[1]=o.ephN[1]; rig.ephOk=true; o.ephD=-1; o.eBk=null;
  if(gl){ const k=gl.kn; for(let c=0;c<3;c++){ k[c]=O[BN.SHL*3+c]; k[3+c]=O[BN.SHR*3+c]; gl.sh[c]=SL[c]; } if(!gl.knOk){ gl.knOk=true; gateLimbs(gl,o,st,Bm,v,0); skeleton(P,Rp,o); } }   /* (his first picture: the hand finds the thigh at once) */
  rig.err.hand=o.herr; if(DBG.on) DBG.err.push(o.herr); if(DBG.cb) DBG.cb(rig.ph,O);   /* (E4: the test bench reads the bones' places in the bike's frame; null in the game) */
  if(rig.to.ev===1){ rig.to.hx=o.toG[0]; rig.to.hy=o.toG[1]; rig.to.hz=o.toG[2]; }   /* (where the film leaves the hand, in the bike's frame) */
  emit(Bm,out,base);
}
const SKO={kg:[0,0],eBk:null,bS:0.30,bC:0.42,pvS:0.28,rel:[0,0],relS:[0,0],relT:[0,0,0,0,0,0],relP:[0,0,0,0,0,0],trk:0,kneeU:0,kneeB:0,grip:0,bx:v3(),by:v3(),bz:v3(),al:[0,0],yaw:0,ed:[0,0],uy:1,uz:0,toeW:[0,0],toA:0,toP:0,toG:[0,0,0],pitch:0,roll:0,hpitch:0,hyaw:0,fwdX:HINT,hand:[0,0,0,0,0,0],foot:[0,0,0,0,0,0],toe:[0,0],toeOut:0.12,kneeOut:0.28,elbowOut:0.9,elbowUp:0.55,elbowBack:0.25,herr:0,eph:null,ephD:-1,ephN:[0,0],eg:[0.02,0.02],knee:[0.14,0.84,0.15],kneeAim:0,dabSide:0,kneeX:0,kneeUp:0,kneeF:0,kneeRel:0};

/* ---------------- a crash: the body frame (a world matrix: origin the hip, +Y up the spine, +X the chest's front, +Z right) and limb parameters ---------------- */
const BF=new Float64Array(16), BI=new Float64Array(9), wp=v3(), lp=v3();
export function poseBody(rig,body,lim,dt,out,base){
  const L=lim||{}, spread=L.spread||0, walk=L.walk||0, ph=L.phase||0, stand=L.stand||0, reach=L.reach||0, gyG=L.gy!=null?L.gy:-1e9, prop=L.prop||0, hold=L.hold||0;   /* (fix46d: gy = the dirt under him: no limb is ever below it; prop = hands pushing on the dirt as he gets up; hold = a hand on the opposite shoulder) */
  if(rig.gl){ rig.gl.live=false; rig.gl.knOk=false; }
  rig.init=false; rig.ephOk=false; rig.pC=0;   /* (riding starts afresh when he is back on the bike) */
  { const to=rig.to; to.on=false; to.stg=0; to.A=0; to.P=0; to.off=false; to.ev=0; }   /* (brief 82: a fall ends a tear-off: the hand is where the fall puts it) */
  const e=body.elements; for(let i=0;i<16;i++) BF[i]=e[i];
  /* the body frame's rotation (columns) and its transpose */
  const R=[BF[0],BF[4],BF[8], BF[1],BF[5],BF[9], BF[2],BF[6],BF[10]];
  for(let r=0;r<3;r++) for(let c=0;c<3;c++) BI[r*3+c]=R[c*3+r];
  const spine=0.12*(1-spread)+0.25*spread*Math.sin(ph*0.5), lk=0.25;
  /* targets in the body's frame (as the old crash pose): hands by the sides when standing, flung out when tumbling, the feet under the hip; the shoulders sit 0.52 above the hip */
  const sh=0.5, tg=rig.tgt||(rig.tgt=new Float64Array(12));
  tg[0]=0.12+0.1*Math.sin(ph)*walk+reach*0.45; tg[1]=sh-0.45+0.5*spread; tg[2]=-0.25-0.35*spread-0.0;
  tg[3]=0.12-0.1*Math.sin(ph)*walk+reach*0.45; tg[4]=sh-0.45+0.5*spread; tg[5]=0.25+0.35*spread;
  tg[6]=0.25*Math.sin(ph)*walk+0.10*spread-0.10; tg[7]=-0.86+0.1*spread*(1-stand)+0.05; tg[8]=-0.14-0.3*spread-0.0;
  tg[9]=-0.25*Math.sin(ph)*walk-0.05*spread-0.10; tg[10]=-0.86+0.1*spread*(1-stand)+0.05; tg[11]=0.14+0.3*spread;
  if(L.kick>0){ tg[9]+=0.34*L.kick; tg[10]+=0.30*L.kick; }   /* the kick-start: the right boot stomps forward and up */
  if(hold>0){ tg[0]+=(0.16-tg[0])*hold; tg[1]+=(0.50-tg[1])*hold; tg[2]+=(0.13-tg[2])*hold; }   /* a hand across to the other shoulder */
  /* the effectors are springs in the WORLD frame: the limbs trail the tumbling body */
  const ox=BF[12], oy=BF[13], oz=BF[14];
  for(let k=0;k<4;k++){ const a=tg[k*3], b=tg[k*3+1], c=tg[k*3+2];
    const wx=ox+R[0]*a+R[1]*b+R[2]*c, wz=oz+R[6]*a+R[7]*b+R[8]*c, i=k*3; let wy=oy+R[3]*a+R[4]*b+R[5]*c;
    if(prop>0&&k<2) wy+=(gyG+0.05-wy)*prop;
    if(wy<gyG+(k<2?0.04:0.06)) wy=gyG+(k<2?0.04:0.06);
    if(!rig.fl0||dt<=0||(Math.abs(rig.fl[i]-wx)+Math.abs(rig.fl[i+1]-wy)+Math.abs(rig.fl[i+2]-wz))>3){ rig.fl[i]=wx; rig.fl[i+1]=wy; rig.fl[i+2]=wz; rig.flv[i]=rig.flv[i+1]=rig.flv[i+2]=0; }
    else { const w=k<2?13:15, z=k<2?0.38:0.46, n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n;
      for(let s=0;s<n;s++){ const g=[wx,wy,wz]; for(let q=0;q<3;q++){ const a2=w*w*(g[q]-rig.fl[i+q])-2*z*w*rig.flv[i+q]; rig.flv[i+q]+=a2*h; rig.fl[i+q]+=rig.flv[i+q]*h; } if(rig.fl[i+1]<gyG+0.03){ rig.fl[i+1]=gyG+0.03; if(rig.flv[i+1]<0) rig.flv[i+1]=0; } } } }
  rig.fl0=true;
  /* back into the body's frame */
  const loc=rig.loc||(rig.loc=new Float64Array(12));
  for(let k=0;k<4;k++){ const dx=rig.fl[k*3]-ox, dy=rig.fl[k*3+1]-oy, dz=rig.fl[k*3+2]-oz; loc[k*3]=BI[0]*dx+BI[1]*dy+BI[2]*dz; loc[k*3+1]=BI[3]*dx+BI[4]*dy+BI[5]*dz; loc[k*3+2]=BI[6]*dx+BI[7]*dy+BI[8]*dz; }
  const o=SKO; o.pitch=spine; o.roll=0; o.hpitch=-spine*0.6+0.1*spread; o.hyaw=0.3*Math.sin(ph*0.7)*spread; o.fwdX=HINT; o.herr=0; o.hroll=0; o.toA=0; o.toP=0; o.grip=0; o.yaw=0; rig.wk.on=false;
  o.hand[0]=loc[0]; o.hand[1]=loc[1]; o.hand[2]=loc[2]; o.hand[3]=loc[3]; o.hand[4]=loc[4]; o.hand[5]=loc[5];
  o.foot[0]=loc[6]; o.foot[1]=loc[7]; o.foot[2]=loc[8]; o.foot[3]=loc[9]; o.foot[4]=loc[10]; o.foot[5]=loc[11];
  o.toe[0]=o.toe[1]=0.25-0.4*spread; o.toeOut=0.15; o.kneeOut=0.35; o.elbowOut=0.8; o.elbowUp=0.2; o.elbowBack=0.4; o.kneeAim=0; o.elbowAdapt=false; o.shF=0; o.shU=0; o.dabSide=0; o.kneeX=0; o.kneeUp=0; o.kneeRel=0; o.kneeU=0; o.kneeB=0;
  P[0]=P[1]=P[2]=0; spineShares(o,0);
  body_id(Rp);
  skeleton(P,Rp,o);
  emit(e,out,base);
}
/* ---------------- number 8: A POSE FROM ITS JOINTS (crashsim.js J: the falling body and the get-up: the same function draws both, so nothing jumps from one to the other) ----------------
   J in the world: the pelvis and the chest (their joints and turns), the head's turn, elbows, wrists and hands, knees, ankles and boots. The spine and the neck are half way between their neighbours; the limbs' frames share their hinge as in skeleton() (brief 87). */
const JM=[new Float64Array(9),new Float64Array(9),new Float64Array(9),new Float64Array(9)];
function qR(q,k,R){ const x=q[k], y=q[k+1], z=q[k+2], w=q[k+3]; R[0]=1-2*(y*y+z*z); R[1]=2*(x*y-w*z); R[2]=2*(x*z+w*y); R[3]=2*(x*y+w*z); R[4]=1-2*(x*x+z*z); R[5]=2*(y*z-w*x); R[6]=2*(x*z-w*y); R[7]=2*(y*z+w*x); R[8]=1-2*(x*x+y*y); return R; }
const QH=new Float64Array(4);
function qHalf(q,a,b,R){ const s=q[a]*q[b]+q[a+1]*q[b+1]+q[a+2]*q[b+2]+q[a+3]*q[b+3]<0?-1:1; let l=0; for(let k=0;k<4;k++){ QH[k]=q[a+k]+s*q[b+k]; l+=QH[k]*QH[k]; } l=1/(Math.sqrt(l)||1); for(let k=0;k<4;k++) QH[k]*=l; return qR(QH,0,R); }
/* (rig, off, dt): off = 1 while his helmet is off or comes off: the neck at its full length; it goes there and back in a third of a second */
export function neckOf(rig,off,dt){ const g=off?0:1; if(rig.nkE==null) rig.nkE=g; rig.nkE+=(g-rig.nkE)*Math.min(1,(dt||0)*6); NKE=rig.nkE; }
export function poseJoints(rig,J,out,base){
  rig.init=false; rig.fl0=false; rig.wk.on=false; { const to=rig.to; to.on=false; to.stg=0; to.A=0; to.P=0; to.off=false; to.ev=0; }
  P[0]=J[0]; P[1]=J[1]; P[2]=J[2]; qR(J,3,Rp); put(BN.PELVIS,Rp,P);
  qHalf(J,3,10,Rs); mulv(Rp,OFF_SP[0],OFF_SP[1],OFF_SP[2],tv); Os[0]=P[0]+tv[0]; Os[1]=P[1]+tv[1]; Os[2]=P[2]+tv[2]; put(BN.SPINE,Rs,Os);
  Oc[0]=J[7]; Oc[1]=J[8]; Oc[2]=J[9]; qR(J,10,Rc); put(BN.CHEST,Rc,Oc);
  qHalf(J,10,14,Rn); qR(J,14,Rh); const nk=NKE*neckIn(Rc[1]*Rh[1]+Rc[4]*Rh[4]+Rc[7]*Rh[7]);
  mulv(Rc,OFF_NK[0],OFF_NK[1]-0.35*nk,OFF_NK[2],tv); On[0]=Oc[0]+tv[0]; On[1]=Oc[1]+tv[1]; On[2]=Oc[2]+tv[2]; put(BN.NECK,Rn,On); mulv(Rn,OFF_HD[0],OFF_HD[1]-0.65*nk,OFF_HD[2],tv); Oh[0]=On[0]+tv[0]; Oh[1]=On[1]+tv[1]; Oh[2]=On[2]+tv[2]; put(BN.HEAD,Rh,Oh);
  for(let s=0;s<2;s++){ const L=s===0, S=L?SL:SRr, so=L?SHO_L:SHO_R, k=18+s*9, UA=L?BN.UAL:BN.UAR, FA=L?BN.FAL:BN.FAR, HA=L?BN.HAL:BN.HAR;
    mulv(Rc,so[0],so[1],so[2],tv); S[0]=Oc[0]+tv[0]; S[1]=Oc[1]+tv[1]; S[2]=Oc[2]+tv[2]; E[0]=J[k]; E[1]=J[k+1]; E[2]=J[k+2]; W[0]=J[k+3]; W[1]=J[k+4]; W[2]=J[k+5];
    let dx=E[0]-S[0], dy=E[1]-S[1], dz=E[2]-S[2]; const ul=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, ux=dx/ul, uy=dy/ul, uz=dz/ul; let fx=W[0]-E[0], fy=W[1]-E[1], fz=W[2]-E[2]; const fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
    frameDir(RA,dx,dy,dz,Rc[0]+PT.ha*fx,Rc[3]+PT.ha*fy,Rc[6]+PT.ha*fz); put(UA,RA,S); frameDir(RB,fx,fy,fz,RA[0]-PT.hb*ux,RA[3]-PT.hb*uy,RA[6]-PT.hb*uz); put(FA,RB,E); frameDir(RA,J[k+6],J[k+7],J[k+8],RB[0],RB[3],RB[6]); put(HA,RA,W); }
  for(let s=0;s<2;s++){ const L=s===0, H=L?HL:HR, ho=L?HIP_L:HIP_R, k=36+s*10, TH=L?BN.THL:BN.THR, SH=L?BN.SHL:BN.SHR, FT=L?BN.FTL:BN.FTR;
    mulv(Rp,ho[0],ho[1],ho[2],tv); H[0]=P[0]+tv[0]; H[1]=P[1]+tv[1]; H[2]=P[2]+tv[2]; Kn[0]=J[k]; Kn[1]=J[k+1]; Kn[2]=J[k+2]; A[0]=J[k+3]; A[1]=J[k+4]; A[2]=J[k+5];
    const dx=Kn[0]-H[0], dy=Kn[1]-H[1], dz=Kn[2]-H[2], tl=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; let fx=A[0]-Kn[0], fy=A[1]-Kn[1], fz=A[2]-Kn[2]; const fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
    frameDir(RA,dx,dy,dz,Rp[0]-PT.ka*fx,Rp[3]-PT.ka*fy,Rp[6]-PT.ka*fz); put(TH,RA,H); frameDir(RB,fx,fy,fz,RA[0]+PT.kb*dx/tl,RA[3]+PT.kb*dy/tl,RA[6]+PT.kb*dz/tl); put(SH,RB,Kn); put(FT,qR(J,k+6,JM[0]),A); }
  emit(IDM,out,base);
}
/* the drawn joints read back from his row of the bone texture (what was on the screen last frame), into the frame of B (a column-major 4 x 4 of turn and place): how a fall starts from exactly the pose he had on the bike */
export function jointsOf(out,base,B,J){
  const bx=[B[0],B[1],B[2]], by=[B[4],B[5],B[6]], bz=[B[8],B[9],B[10]], R9=JM[1], o=[0,0,0];
  const at=(b,x,y,z)=>{ const k=base+b*12, r=REST[b], X=r[0]+x, Y=r[1]+y, Z=r[2]+z, wx=out[k]*X+out[k+1]*Y+out[k+2]*Z+out[k+3]-B[12], wy=out[k+4]*X+out[k+5]*Y+out[k+6]*Z+out[k+7]-B[13], wz=out[k+8]*X+out[k+9]*Y+out[k+10]*Z+out[k+11]-B[14]; o[0]=bx[0]*wx+bx[1]*wy+bx[2]*wz; o[1]=by[0]*wx+by[1]*wy+by[2]*wz; o[2]=bz[0]*wx+bz[1]*wy+bz[2]*wz; return o; };
  const turnOf=(b,k)=>{ const m=base+b*12; for(let c=0;c<3;c++){ const x=out[m+c], y=out[m+4+c], z=out[m+8+c]; R9[c]=bx[0]*x+bx[1]*y+bx[2]*z; R9[3+c]=by[0]*x+by[1]*y+by[2]*z; R9[6+c]=bz[0]*x+bz[1]*y+bz[2]*z; } m2q(R9,QH); J[k]=QH[1]; J[k+1]=QH[2]; J[k+2]=QH[3]; J[k+3]=QH[0]; };
  const pt=(b,k,y)=>{ const q=at(b,0,y||0,0); J[k]=q[0]; J[k+1]=q[1]; J[k+2]=q[2]; };
  if(out[base]===0&&out[base+5]===0&&out[base+10]===0) return false;
  pt(BN.PELVIS,0); turnOf(BN.PELVIS,3); pt(BN.CHEST,7); turnOf(BN.CHEST,10); turnOf(BN.HEAD,14);
  for(let s=0;s<2;s++){ const k=18+s*9, h=s?BN.HAR:BN.HAL; pt(s?BN.FAR:BN.FAL,k); pt(h,k+3); const x=J[k+3], y=J[k+4], z=J[k+5], q=at(h,0,-0.1,0); J[k+6]=(q[0]-x)*10; J[k+7]=(q[1]-y)*10; J[k+8]=(q[2]-z)*10; const l=36+s*10; pt(s?BN.SHR:BN.SHL,l); pt(s?BN.FTR:BN.FTL,l+3); turnOf(s?BN.FTR:BN.FTL,l+6); }
  for(let k=0;k<56;k++) if(!isFinite(J[k])) return false; return true;
}
function body_id(R){ R[0]=1; R[1]=0; R[2]=0; R[3]=0; R[4]=1; R[5]=0; R[6]=0; R[7]=0; R[8]=1; }

/* ---------------- brief 100: THE KICK-START (the CEO: "show them kick starting the bike") ----------------
   He stands astride the upright bike (it leans a little to his left), the LEFT foot flat on the dirt, the right boot on the kick lever's foot bar. Everything is in the bike's frame (the pose is drawn from the bike's own matrix: it leans, dips and rocks with it); the left ankle is found
   on the dirt from the bike's matrix and the ground height under it (st.kk.gy); the hips ride the left leg's length (a leg that is nearly straight at the top of the hip rise and bent at the bottom of the drive: the hips go up KUP and down KDN, r3d-crash.js), the right ankle is kickTip(s) (the same function the lever's shader is
   built on) plus the boot's own height, so the boot is on the bar through the whole stroke. st.kk = {sw (the swing over, 0..1), ks (the lever's stroke), kf (its bar out), kh (the hips above the rest, m), kb (bent over the bars), kfoot (the right boot to its peg), kseat, kleft (the left foot to its peg), kgl (a glance back), gy (the dirt's height), lean (the bike's roll)}. */
const GR2=[0,0,0], K_S0={x:-0.17,z:-0.60}, KAS={x:-0.15,z:-0.01}, KTMP=[0,0,0];
const kz3=v3();
export function poseKick(rig,Bm,st,dt,out,base){
  const k=st.kk, bp=bikePts(), sw=k.sw, e1=sst(0.0,0.92,sw), lean=st.lean||0;
  rig.init=false; rig.ephOk=false; rig.pC=0; { const to=rig.to; to.on=false; to.stg=0; to.A=0; to.P=0; to.off=false; to.ev=0; }
  /* the left ankle: planted on the dirt at (xL, zL) in the bike's frame; before the swing is far on he steps in (the foot is up while it moves) */
  const step=sst(0.0,0.35,sw), xL=lerp(0.02,-0.10,step), zL=lerp(-0.62,-0.24,step), up=clamp(k.kh/KICK_UP,0,1), lift=0.07*Math.sin(Math.PI*step)*(sw<0.35?1:0)+0.05*up;
  const gAnk=k.gy+0.10+lift;
  let yL=(gAnk-Bm[13]-Bm[1]*xL-Bm[9]*zL)/Math.max(0.5,Bm[5]);
  /* ...and after the engine fires it goes to its peg */
  const lp=k.kleft; const pegX=bp.px-0.095, pegY=bp.py+0.115, pegZ=bp.pz;
  const ax=lerp(xL,pegX,lp), ay=lerp(yL,pegY,lp), az=lerp(zL,-pegZ,lp);
  /* the pelvis: from beside the bike (over it, then astride, a little over his left foot); its height from the left leg's length */
  const dL=clamp(lerp(0.88,0.865,sst(0.15,1,sw))+k.kh,0.5,0.88), bend=k.kb;
  let Px=lerp(K_S0.x,KAS.x,e1)-0.035*bend-0.07*clamp(-k.kh/KICK_DN,0,1)*e1, Pz=lerp(K_S0.z,KAS.z,e1);   /* (astride: his pelvis is to the left of the seat, the bike leans toward him) */
  const hx=Px-xL, hz=(Pz-0.095)-zL, hh=Math.max(0.04,dL*dL-hx*hx-hz*hz);
  let Py=yL+Math.sqrt(hh)+0.03;
  const sq=k.kseat; Px=lerp(Px,bp.sx+0.10-0.02,sq); Pz=lerp(Pz,0,sq); Py=lerp(Py,bp.sy+0.10,sq);
  P[0]=Px; P[1]=Py; P[2]=Pz;
  /* the torso: forward over the bars (more when he bends to catch his breath, a little more in the drive), the shoulders roughly level with the world (the bike leans) */
  const tp=0.50+0.30*bend+0.06*(1-sst(0,0.3,k.ks))*0+0.10*clamp(-k.kh/KICK_DN,0,1)+(0.35-0.50)*sq*0, tr=-0.85*lean;
  const o=SKO; spineShares(o,0); Rz(T1,-tp*o.pvS); Rx(T2,tr*0.30); mm(T2,T1,Rp);
  o.pitch=tp; o.roll=tr; o.hpitch=-tp+0.02+0.25*(1-k.kgl)*Math.min(1,sw); o.hyaw=-0.18*Math.min(1,sw)*(1-k.kgl)-0.80*k.kgl; o.hroll=0; o.fwdX=HINT; o.herr=0; o.toA=0; o.toP=0; o.grip=0; o.yaw=0; rig.wk.on=false;
  /* the hands: the left reaches the left grip at once, the right goes over the tank to the right grip */
  /* (number 8: they are on the bike already: the left one lifted it by the grip and stays there, the right one comes from the tail (r3d-getup.js liftAt)) */
  const e3=sst(0.0,0.55,sw), e4=sst(0.45,1.0,sw);
  gripAt(st.dm|0,0,o.hand,0); gripAt(st.dm|0,1,GR2,0);
  { const wx=0.16, wy=1.20, wz=-0.02, ux=lerp(-0.44,wx,e3), uy=lerp(0.96,wy,e3), uz=lerp(-0.05,wz,e3);
    o.hand[3]=lerp(ux,GR2[0],e4); o.hand[4]=lerp(uy,GR2[1],e4); o.hand[5]=lerp(uz,GR2[2],e4); }
  o.knee[0]=bp.kx; o.knee[1]=bp.ky; o.knee[2]=bp.kz; o.kneeAim=0.55*sst(0.5,1,sw);
  o.foot[0]=ax; o.foot[1]=ay; o.foot[2]=az;
  /* the right boot: over the seat and onto the lever's foot bar (swing), riding the bar through the stroke, then to its peg */
  kickTip(k.ks,KTMP);
  const fo=0.115+KICK.BAR, bx=KTMP[0]-0.085, by=KTMP[1]+fo+0.5*0.0, bz=KTMP[2];
  { const r0x=-0.32, r0z=-0.54, r0y=(k.gy+0.10-Bm[13]-Bm[1]*r0x-Bm[9]*r0z)/Math.max(0.5,Bm[5]), tip0=kickTip(0,kz3);
    const ex=sst(0.08,0.97,sw), tx0=tip0[0]-0.085, ty0=tip0[1]+fo, tz0=tip0[2];
    let rx=lerp(r0x,tx0,ex)-0.34*Math.sin(Math.PI*ex), ry=lerp(r0y,ty0,ex)+0.78*Math.sin(Math.PI*ex)*(1-sst(0.9,1,sw)*0), rz=lerp(r0z,tz0,ex);
    if(sw>=1){ rx=bx; ry=by; rz=bz; }
    const fp=k.kfoot, px0=bp.px-0.095, py0=bp.py+0.115;
    o.foot[3]=lerp(rx,px0,fp); o.foot[4]=lerp(ry,py0,fp); o.foot[5]=lerp(rz,bp.pz,fp); }
  o.toe[0]=0.06+0.45*up*(1-lp); o.toe[1]=0.12+0.30*k.ks*(1-k.kfoot);
  o.dabSide=1; o.kneeX=1.2*sst(0.15,0.3,sw)*(1-sst(0.8,1,sw)); o.kneeF=0; o.kneeUp=0; o.kneeRel=0; o.kneeU=0; o.kneeB=0; o.toeOut=0.12; o.kneeOut=0.22; o.elbowOut=0.62;   /* (the swing over: the RIGHT knee goes out over the seat as the hip opens, and the boot passes over the back of the seat; with the knee's aim straight ahead it spun from in front to behind in one picture as the boot passed the hip: crash physics 2026-12-27) */ o.elbowUp=0.0; o.elbowBack=0.30; o.elbowAdapt=false; o.shF=0.03; o.shU=0.01;
  { const lmax=LEN.UA+LEN.FA+LEN.HAND-0.025; let dxs=0, dys=0, dzs=0, cm=0;
    skeleton(P,Rp,o);
    for(let sd=0;sd<2;sd++){ const S0=sd?SRr:SL, g=sd*3, dx=o.hand[g]-S0[0], dy=o.hand[g+1]-S0[1], dz=o.hand[g+2]-S0[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; if(d-lmax>cm){ cm=d-lmax; dxs=dx/d; dys=dy/d; dzs=dz/d; } }
    if(cm>0){ const c=Math.min(0.12,cm); P[0]+=dxs*c; P[1]+=dys*c; P[2]+=dzs*c*0.3; o.herr=0; skeleton(P,Rp,o); } }
  rig.err.hand=o.herr;
  emit(Bm,out,base);
}
const KICK_UP=0.015, KICK_DN=0.025;
/* ---------------- milestone 2: a BLEND between two poses (the remount: from walking to the bike into the riding pose; the fall: from riding into the
   tumble), so nothing pops in one frame. blendStart takes the pose the rider showed LAST frame (his row of skinning matrices, still in `out`), expressed in
   the frame of reference of the new pose (the bike, or the crash body): it moves with that frame while it fades. blendStep (after the new pose has been
   written) mixes every bone: rotations by quaternion (nlerp), origins linearly, eased over `dur` seconds. ---------------- */
function m2q(R,q){ const t=R[0]+R[4]+R[8]; let w,x,y,z;
  if(t>0){ const s=Math.sqrt(t+1)*2; w=0.25*s; x=(R[7]-R[5])/s; y=(R[2]-R[6])/s; z=(R[3]-R[1])/s; }
  else if(R[0]>R[4]&&R[0]>R[8]){ const s=Math.sqrt(1+R[0]-R[4]-R[8])*2; w=(R[7]-R[5])/s; x=0.25*s; y=(R[1]+R[3])/s; z=(R[2]+R[6])/s; }
  else if(R[4]>R[8]){ const s=Math.sqrt(1+R[4]-R[0]-R[8])*2; w=(R[2]-R[6])/s; x=(R[1]+R[3])/s; y=0.25*s; z=(R[5]+R[7])/s; }
  else { const s=Math.sqrt(1+R[8]-R[0]-R[4])*2; w=(R[3]-R[1])/s; x=(R[2]+R[6])/s; y=(R[5]+R[7])/s; z=0.25*s; }
  q[0]=w; q[1]=x; q[2]=y; q[3]=z; }
function q2m(q,R){ const w=q[0], x=q[1], y=q[2], z=q[3];
  R[0]=1-2*(y*y+z*z); R[1]=2*(x*y-w*z); R[2]=2*(x*z+w*y); R[3]=2*(x*y+w*z); R[4]=1-2*(x*x+z*z); R[5]=2*(y*z-w*x); R[6]=2*(x*z-w*y); R[7]=2*(y*z+w*x); R[8]=1-2*(x*x+y*y); }
const BQa=new Float64Array(4), BQb=new Float64Array(4), BR=new Float64Array(9), BW2=new Float64Array(9);
/* Bm: the new pose's frame of reference (a column-major 4 x 4: the bike's matrix, or the crash body's) */
export function blendStart(rig,out,base,Bm,dur){
  const bl=rig.bl||(rig.bl={rel:new Float64Array(NB*12),t:0,dur:0.4});
  const ax=[Bm[0],Bm[1],Bm[2]], ay=[Bm[4],Bm[5],Bm[6]], az=[Bm[8],Bm[9],Bm[10]], tx=Bm[12], ty=Bm[13], tz=Bm[14];
  let ok=true;
  for(let b=0;b<NB;b++){ const o=base+b*12, r=REST[b];
    /* the bone's world frame from its skinning matrix: rotation R, origin = M * rest joint */
    const R0=out[o],R1=out[o+1],R2=out[o+2],R3=out[o+4],R4=out[o+5],R5=out[o+6],R6=out[o+8],R7=out[o+9],R8=out[o+10];
    const wx=R0*r[0]+R1*r[1]+R2*r[2]+out[o+3], wy=R3*r[0]+R4*r[1]+R5*r[2]+out[o+7], wz=R6*r[0]+R7*r[1]+R8*r[2]+out[o+11];
    if(!(isFinite(wx)&&isFinite(wy)&&isFinite(wz))||(R0===0&&R4===0&&R8===0)){ ok=false; break; }
    /* into the reference frame: rel R = B^T R, rel o = B^T (o - t) */
    const q=bl.rel, k=b*12, dx=wx-tx, dy=wy-ty, dz=wz-tz;
    q[k]=ax[0]*R0+ax[1]*R3+ax[2]*R6; q[k+1]=ax[0]*R1+ax[1]*R4+ax[2]*R7; q[k+2]=ax[0]*R2+ax[1]*R5+ax[2]*R8;
    q[k+3]=ay[0]*R0+ay[1]*R3+ay[2]*R6; q[k+4]=ay[0]*R1+ay[1]*R4+ay[2]*R7; q[k+5]=ay[0]*R2+ay[1]*R5+ay[2]*R8;
    q[k+6]=az[0]*R0+az[1]*R3+az[2]*R6; q[k+7]=az[0]*R1+az[1]*R4+az[2]*R7; q[k+8]=az[0]*R2+az[1]*R5+az[2]*R8;
    q[k+9]=ax[0]*dx+ax[1]*dy+ax[2]*dz; q[k+10]=ay[0]*dx+ay[1]*dy+ay[2]*dz; q[k+11]=az[0]*dx+az[1]*dy+az[2]*dz; }
  if(!ok){ rig.blOn=false; return; }
  bl.t=0; bl.dur=dur; rig.blOn=true;
}
export function blendStep(rig,out,base,Bm,dt){
  const bl=rig.bl; if(!rig.blOn||!bl) return;
  bl.t+=Math.max(0,dt||0); if(bl.t>=bl.dur){ rig.blOn=false; return; }
  const u=sst(0,1,bl.t/bl.dur), wF=1-u;
  const a00=Bm[0],a10=Bm[1],a20=Bm[2],a01=Bm[4],a11=Bm[5],a21=Bm[6],a02=Bm[8],a12=Bm[9],a22=Bm[10], tx=Bm[12], ty=Bm[13], tz=Bm[14];
  for(let b=0;b<NB;b++){ const o=base+b*12, r=REST[b], q=bl.rel, k=b*12;
    /* the old pose, carried by the reference frame: B * rel */
    for(let c=0;c<3;c++){ const x=q[k+c], y=q[k+3+c], z=q[k+6+c]; BW2[c]=a00*x+a01*y+a02*z; BW2[3+c]=a10*x+a11*y+a12*z; BW2[6+c]=a20*x+a21*y+a22*z; }
    const ox=a00*q[k+9]+a01*q[k+10]+a02*q[k+11]+tx, oy=a10*q[k+9]+a11*q[k+10]+a12*q[k+11]+ty, oz=a20*q[k+9]+a21*q[k+10]+a22*q[k+11]+tz;
    /* the new pose (just written): rotation and origin */
    BR[0]=out[o]; BR[1]=out[o+1]; BR[2]=out[o+2]; BR[3]=out[o+4]; BR[4]=out[o+5]; BR[5]=out[o+6]; BR[6]=out[o+8]; BR[7]=out[o+9]; BR[8]=out[o+10];
    const nx=BR[0]*r[0]+BR[1]*r[1]+BR[2]*r[2]+out[o+3], ny=BR[3]*r[0]+BR[4]*r[1]+BR[5]*r[2]+out[o+7], nz=BR[6]*r[0]+BR[7]*r[1]+BR[8]*r[2]+out[o+11];
    m2q(BW2,BQa); m2q(BR,BQb);
    const dq=BQa[0]*BQb[0]+BQa[1]*BQb[1]+BQa[2]*BQb[2]+BQa[3]*BQb[3], sg=dq<0?-1:1;
    let qw=BQa[0]*wF+BQb[0]*u*sg, qx=BQa[1]*wF+BQb[1]*u*sg, qy=BQa[2]*wF+BQb[2]*u*sg, qz=BQa[3]*wF+BQb[3]*u*sg; const ql=Math.sqrt(qw*qw+qx*qx+qy*qy+qz*qz)||1;
    BQa[0]=qw/ql; BQa[1]=qx/ql; BQa[2]=qy/ql; BQa[3]=qz/ql; q2m(BQa,BR);
    const px=ox*wF+nx*u, py=oy*wF+ny*u, pz=oz*wF+nz*u;
    out[o]=BR[0]; out[o+1]=BR[1]; out[o+2]=BR[2]; out[o+3]=px-(BR[0]*r[0]+BR[1]*r[1]+BR[2]*r[2]);
    out[o+4]=BR[3]; out[o+5]=BR[4]; out[o+6]=BR[5]; out[o+7]=py-(BR[3]*r[0]+BR[4]*r[1]+BR[5]*r[2]);
    out[o+8]=BR[6]; out[o+9]=BR[7]; out[o+10]=BR[8]; out[o+11]=pz-(BR[6]*r[0]+BR[7]*r[1]+BR[8]*r[2]); }
}
/* the bone frames as the last pose left them (tests) */
export function lastFrames(){ return {O:O,RR:RR}; }
export {skeleton,emit,ik2,KICK_UP,KICK_DN,frameDir,P as _P,SL as _SL,SRr as _SR,HL as _HL,HR as _HR,SKO as _SKO};
