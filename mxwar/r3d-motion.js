/* MOTOCROSS WAR 3D - THE PICTURE MOVES LIKE A BIKE (the physics audit, 2026-12-27; the owner: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   Whole races stepped without drawing (Anaheim 1, 20 riders; Fox Raceway at Pala, 40 riders), every rider in every picture held against what a 180-190 kg bike and rider can do. Four things the picture did
   between the model's moments are repaired here, VIEW ONLY: no place, no time, no line and no fall of the model changes, a race saved before rides exactly as before, nothing flows back.
   1. THE DRAWN LINE. The course's centre-line zigzags where the stadium's lanes were evened (r3d-air.js evenLanes: a point held at its limit next to one that is not) and where two pieces of it meet: up to
      10 deg between a node's heading and the chord to the next, a node 4.5% too far from it; the stadium's start path zigzags 2 to 4 cm node to node over 18 m, and a path's own headings miss its chords
      by a little, which a rider far out in the 36 m of an outdoor start sees many times over. A rider 2 m out stepped 7 to 35 cm sideways in one picture (Anaheim, 20 riders: 4931 pictures after the start
      jerked more than 25 m/s2 off their own smooth path, 164 now; in the start 1372, 341 now). drawn(C, r, fr, o) moves the frame (the loop's or the start path's) by what a smoothed copy of the line (Taubin's lambda/mu, 40 rounds: the
      zigzag goes, every turn keeps its radius within 2%; 8 cm at most from the course's own, 4 cm outdoors, the start path's ends held) differs from the course's own there, so whatever the frame carries
      on top (the start's join, lap 1's seam) is kept.
   2. THE BACK WHEEL ON ITS LINE. The middle of the bike rides the line with the nose along the line's tangent: the back wheel then runs atan(WB k / 2) wide of where the bike points, 8 deg of slide in every
      hairpin, rolling or braking. A bike's back wheel is pushed, its front is steered: the rear cuts INSIDE the front. yaw(r, ...) turns the bike by -asin(WB k / 2) about its middle (k: the curvature of the
      way its middle goes, the lane's and the lane change's), so the rear axle moves along the bike; the slide on the power (r.slp, race3d.js) stays on top of it, the 3 to 10 deg of a real exit.
   3. THE WHEELS TURN AT THEIR ROAD SPEED. They turned at the lane's speed along the track: no sideways move, no turn, 12% and more off what each tyre really rolled in lane changes, at the start and where
      the bike turns about its middle. spin(...) turns each wheel by how far its own axle moved along its own plane (the front along its steered plane); the back's dig on the gas and its lock on the
      brakes are the caller's factor, as before. In the air, or after a jump of the picture (a restore, a placed rider), the old speed.
   4. THE START'S SIDEWAYS GIVE. r3d-apart.js moves a bike sideways where two would stand inside each other; its target can jump 0.3 to 1.4 m in one picture (26 times in a stadium start: two bikes changed
      sides). ao(r, dt, reset) draws that offset at a bike's own sideways pace (0.6 m/s plus a quarter of its speed, at most 12 m/s2, what the tyres hold): never more than 9 cm in a picture (bikes
      touching: 53 pair-pictures a stadium start before, 80 after). The bike points the way the offset moves it (yaw() reads its speed).
   ES module, pure, nothing allocated in a frame (one smoothed line per course, a few numbers on each rider). */
import {BIKE} from "./r3d-bike-model.js";
const WB=BIKE.WB, WR=BIKE.WR, PI=Math.PI, TAU=2*PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const wrapA=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
/* 1. the drawn line: Taubin's smoothing (a shrink step and a slightly bigger swell step, 40 rounds), kept as what the smoothed line differs from the course's own; the loop wraps, a path holds its ends */
const LINES=new WeakMap();
function smoothed(X0,Z0,TH0,N,loop){
  const q=loop?i=>((i%N)+N)%N:i=>i<0?0:i>=N?N-1:i, X=Float64Array.from(X0), Z=Float64Array.from(Z0), nx=new Float64Array(N), nz=new Float64Array(N), TH=new Float64Array(N);
  for(let t=0;t<40;t++) for(let p=0;p<2;p++){ const g=p?-0.53:0.5;
    for(let i=0;i<N;i++){ if(!loop&&(i<2||i>=N-2)){ nx[i]=X[i]; nz[i]=Z[i]; continue; } const a=q(i-1), b=q(i+1); nx[i]=X[i]+g*((X[a]+X[b])/2-X[i]); nz[i]=Z[i]+g*((Z[a]+Z[b])/2-Z[i]); } X.set(nx); Z.set(nz); }
  for(let i=0;i<N;i++){ const a=q(i-1), b=q(i+1); TH[i]=!loop&&(i<2||i>=N-2)?TH0[i]:Math.atan2(Z[b]-Z[a],X[b]-X[a]); }
  for(let i=0;i<N;i++){ nx[i]=X[i]-X0[i]; nz[i]=Z[i]-Z0[i]; TH[i]=wrapA(TH[i]-TH0[i]); }
  return {N:N,dx:nx,dz:nz,dh:TH};
}
function lineOf(C){ let L=LINES.get(C); if(L&&L.src===C.x&&L.N===C.N) return L; L=smoothed(C.x,C.z,C.th,C.N,true); L.src=C.x; LINES.set(C,L); return L; }
function lineOfS(C){ const S=C.S; let L=LINES.get(S); if(L&&L.src===S.x&&L.N===S.n) return L; L=smoothed(S.x,S.z,S.th,S.n,false); L.src=S.x; LINES.set(S,L); return L; }
const sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export function drawn(C,r,fr,o){
  o.x=fr.x; o.z=fr.z; o.th=fr.th;
  if(!C||r.ex>=2||C.e4&&C.even!=null&&(!r.onStart||C.S&&C.S.evn)) return o;   /* (the way out has a path of its own, r3d-exit.js. N1: a course whose line is even by itself (r3d-air.js evenLanes, r3d-straight.js, r3d-startroad.js) needs nothing here: what was left of it, 3 cm in a tight turn, stood as a step at the joint of start road and lap: every rider jumped aside there) */
  let L, A, i, j, f;
  if(r.onStart){ const S=C.S; if(!S||!S.x||!S.th||!(S.n>8)) return o; L=lineOfS(C); A=S.th; const g=clamp(Math.max(0,r.P||0)/S.ds,0,S.n-1); i=Math.floor(g); j=Math.min(S.n-1,i+1); f=g-i; }
  else { if(!C.x||!C.th||!(C.N>8)||!(C.L>0)) return o; L=lineOf(C); A=C.th; let w=(r.s||0)%C.L; if(w<0) w+=C.L; const g=w/C.ds, i0=Math.floor(g); i=i0%L.N; j=(i+1)%L.N; f=g-i0; }
  const dh=L.dh[i]+(L.dh[j]-L.dh[i])*f; let kh=1;
  /* lap 1 at the join the start lanes (race3d.js joinTh, brief 91) put the line's average heading over 20 m on the frame, faded out 14 to 24 m from the join: that part is smooth already, only the rest
     of the frame's heading is still the line's own and gets the correction (it would put the zigzag back on) */
  if(C.Ls&&r.lapN<=1&&Math.abs((r.D||0)-C.Ls)<24){ const a=A[i], raw=a+wrapA(A[j]-a)*f; if(Math.abs(wrapA(fr.th-raw))>1e-7) kh=sstep(14,24,Math.abs(r.D-C.Ls)); }
  o.x+=L.dx[i]+(L.dx[j]-L.dx[i])*f; o.z+=L.dz[i]+(L.dz[j]-L.dz[i])*f; o.th+=dh*kh; return o;
}
/* 4. the start's sideways give, as drawn (r.aoD, its speed r.aoV) */
export function ao(r,dt,reset){
  const t=r.ao||0;
  if(reset||!(dt>0)){ if(reset){ r.aoD=t; r.aoV=0; } return r.aoD!=null?r.aoD:t; }
  let a=r.aoD||0, v=r.aoV||0;
  if(t===0&&a===0){ r.aoV=0; return 0; }
  const vm=0.6+0.25*Math.max(0,r.v||0), e=t-a, vd=(e<0?-1:1)*Math.min(vm,Math.sqrt(19.2*Math.abs(e)),Math.abs(e)/dt), a0=a;   /* (19.2 = 2 x 12 m/s2 x 0.8: he can still stop on it) */
  v+=clamp((vd-v)/dt,-12,12)*dt; a+=v*dt;
  if((e>0&&a>t)||(e<0&&a<t)){ a=t; v=(t-a0)/dt; }
  if(t===0&&a<0.004&&a>-0.004){ a=0; v=0; }
  r.aoD=a; r.aoV=v; return a;
}
/* 2. the bike's yaw about its middle so the rear axle runs along it (and points the way the start's give moves it); low-passed 0.08 s (r.mYo) */
export function yaw(r,k,lat,v,dt,off){
  let T=0;
  if(!off){ const kp=k/Math.max(0.35,1-k*(lat||0))+clamp((r.alF||0)/Math.max(16,v*v),-0.2,0.2); T=-Math.asin(clamp(WB*kp/2,-0.42,0.42))+Math.atan2(r.aoV||0,Math.max(2,v)); }
  if(r.mYo==null||!(dt>0)) r.mYo=T; else r.mYo+=(T-r.mYo)*Math.min(1,dt/0.08);
  return r.mYo;
}
/* 3. the wheels: how far each axle moved along its own plane this picture (r.mFx/z, r.mRx/z: last picture's axles) */
export function spin(r,x,z,hd,steer,vw,kR,dt,free){
  const c=Math.cos(hd), sn=Math.sin(hd), h=WB/2, fx=x+c*h, fz=z+sn*h, rx=x-c*h, rz=z-sn*h;
  let vF=vw, vR=vw;
  if(dt>0&&!free&&r.mFx!=null){ const cf=Math.cos(hd+steer), sf=Math.sin(hd+steer), a=((fx-r.mFx)*cf+(fz-r.mFz)*sf)/dt, b=((rx-r.mRx)*c+(rz-r.mRz)*sn)/dt;
    if(a-vw<6&&vw-a<6&&b-vw<6&&vw-b<6){ vF=a; vR=b; } }   /* (more than 6 m/s off the lane's speed: the picture jumped, not the bike) */
  r.mFx=fx; r.mFz=fz; r.mRx=rx; r.mRz=rz;
  if(dt>0){ r.spinF+=vF*dt/WR; r.spinR+=vR*dt/WR*kR; }
}
