/* MOTOCROSS WAR 3D - THE WAY OUT (number 13 of the list of 27, the user 2026-12-23: "When the race is over, the riders need to exit like in real life").
   WHERE the riders leave the track after the flag, and what stands there: in a stadium a dark TUNNEL in the wall round the floor, outdoors a gap in the fence and a fenced LANE between the people to the pits, on a
   speedway a gap to the pit ROAD. This file finds the place (pure: the course and the ground, no picture, no random, the same on every screen) and draws it (parts merged into meshes that are drawn anyway).
   exitPlace(C, W) -> null | {kind: "tunnel" | "lane" | "road", s, D, side, P: [{x, y, z, th}...], L, gate: {x, z, y, th, w, h}, hide, lenses: [{x, y, z, lx, ly, lz, k}...] (k: 0 low beside the mouth, 1 their faces, 2 from a crane), near(x, z), yard(x, z)}
     s = the place on the lap where the way leaves the lane (D = metres after the finish line), side = the sign of lat; P = the middle of the way every 0.5 m from ON the lane (lat = side * (hw - 1.2)) to its end
     (a tunnel: 6 m past the gate, in the dark; a lane: behind the trucks); L = its length; hide = the metre from which nobody can see a rider any more; near(x, z) = how far a place is from the way's middle line
     (whatever is set beside the track keeps off it). W = the built world: its own ground gives the heights (without it: the course's own).
   ES module; the drawing half needs three.js r160, the finding half nothing. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,sstep} from "./r3d-util.js";
import {groundOf} from "./r3d-props.js";
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
export const TUN={w:4.4,h:3.2,dark:4.4,past:6,wall:-0.55};   /* the tunnel: the opening, how deep the last of the light reaches, how far the way goes in; wall = where the boards stand (r3d-stadium-bowl.js: metres out from the footprint) */
const STEP=0.5;
const m2=a=>{ a%=TAU; return a<0?a+TAU:a; }, wr=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };

/* ---------------- the shortest way between two poses with turns of radius R (arc, straight, arc): the four of them, the shortest first; none that turns more than 200 degrees in one arc ---------------- */
function ways(x0,z0,t0,x1,z1,t1,R){
  const dx=x1-x0, dz=z1-z0, D=Math.hypot(dx,dz)/R, th=Math.atan2(dz,dx), a=m2(t0-th), b=m2(t1-th), sa=Math.sin(a), sb=Math.sin(b), ca=Math.cos(a), cb=Math.cos(b), cab=Math.cos(a-b), out=[];
  const add=(k,t,p,q)=>{ if(t<3.5&&q<3.5) out.push({k,t,p,q,R,len:(t+p+q)*R}); }; let p2, w;
  p2=2+D*D-2*cab+2*D*(sa-sb); if(p2>=0){ w=Math.atan2(cb-ca,D+sa-sb); add(0,m2(-a+w),Math.sqrt(p2),m2(b-w)); }
  p2=2+D*D-2*cab+2*D*(sb-sa); if(p2>=0){ w=Math.atan2(ca-cb,D-sa+sb); add(1,m2(a-w),Math.sqrt(p2),m2(-b+w)); }
  p2=-2+D*D+2*cab+2*D*(sa+sb); if(p2>=0){ const p=Math.sqrt(p2); w=Math.atan2(-ca-cb,D+sa+sb)-Math.atan2(-2,p); add(2,m2(-a+w),p,m2(-b+w)); }
  p2=-2+D*D+2*cab-2*D*(sa+sb); if(p2>=0){ const p=Math.sqrt(p2); w=Math.atan2(ca+cb,D-sa-sb)-Math.atan2(2,p); add(3,m2(a-w),p,m2(b-w)); }
  return out.sort((u,v)=>u.len-v.len); }
/* the turn at each end: k 0 = left left, 1 = right right, 2 = left right, 3 = right left ("left" = th grows); a point every ds metres, `tail` metres straight on at the end */
function trace(w,x0,z0,t0,ds,tail){ const s1=w.k===0||w.k===2?1:-1, s2=w.k===0||w.k===3?1:-1, R=w.R, A=w.t*R, B=A+w.p*R, L=w.len, P=[], arc=(x,z,t,s,l)=>{ const u=t+s*l/R; return {x:x+(Math.sin(u)-Math.sin(t))*R*s,z:z-(Math.cos(u)-Math.cos(t))*R*s,th:u}; }, run=(p,l)=>({x:p.x+Math.cos(p.th)*l,z:p.z+Math.sin(p.th)*l,th:p.th}), a=arc(x0,z0,t0,s1,A), b=run(a,B-A), e=arc(b.x,b.z,b.th,s2,L-B);
  for(let i=0,n=Math.round((L+tail)/ds);i<=n;i++){ const l=i*ds; P.push(l<A?arc(x0,z0,t0,s1,l):l<B?run(a,l-A):l<L?arc(b.x,b.z,b.th,s2,l-B):run(e,l-L)); } return P; }/* a rider does not turn his bars in one step: the line is evened out over about 2.4 m (its two ends stay where they are and point where they pointed) */
function soften(P,n){ const N=P.length, x=P.map(p=>p.x), z=P.map(p=>p.z); for(let i=0;i<N;i++){ const r=Math.min(n,i,N-1-i); let a=0, b=0; for(let q=-r;q<=r;q++){ a+=x[i+q]; b+=z[i+q]; } P[i].x=a/(2*r+1); P[i].z=b/(2*r+1); }
  for(let i=0;i<N;i++){ const a=P[Math.max(0,i-1)], b=P[Math.min(N-1,i+1)]; if(i>0&&i<N-1) P[i].th=Math.atan2(b.z-a.z,b.x-a.x); else P[i].th=wr(P[i].th); } return P; }

/* ---------------- how deep inside a lane of the lap (in), or of the start (st), a place is; negative = metres outside its edge ---------------- */
function lanes(C){ const cell=6, M=new Map(), st=Math.max(1,Math.round(0.8/C.ds)), key=(i,j)=>(i+4096)*8192+(j+4096), put=(x,z,v)=>{ const k=key(Math.floor(x/cell),Math.floor(z/cell)); let a=M.get(k); if(!a) M.set(k,a=[]); a.push(v); };
  for(let i=0;i<C.N;i+=st) put(C.x[i],C.z[i],i); if(C.S&&C.S.n) for(let i=0;i<C.S.n;i+=st) put(C.S.x[i],C.S.z[i],-1-i);
  const O={in:0,st:0,i:0}; O.at=function(x,z,rc){ let a=-1e3, b=-1e3, bi=-1; const ci=Math.floor(x/cell), cj=Math.floor(z/cell), r=rc||2; for(let u=-r;u<=r;u++) for(let v=-r;v<=r;v++){ const L=M.get(key(ci+u,cj+v)); if(!L) continue; for(let q=0;q<L.length;q++){ const i=L[q]; if(i>=0){ const dx=C.x[i]-x, dz=C.z[i]-z, d=C.hw[i]-Math.sqrt(dx*dx+dz*dz); if(d>a){ a=d; bi=i; } } else { const j=-1-i, dx=C.S.x[j]-x, dz=C.S.z[j]-z, d=C.S.hw[j]-Math.sqrt(dx*dx+dz*dz); if(d>b) b=d; } } } O.in=a; O.st=b; O.i=bi; return O; };
  return O; }
/* the starting gate's own ground: nobody rides over the beam and the pads */
function gateBox(C){ if(!C.S||!C.S.n) return ()=>false; const f=CO().startFrame(C,C.gateAt||2,{}), c=Math.cos(f.th), s=Math.sin(f.th), hw=f.hw+1.6; return (x,z)=>{ const dx=x-f.x, dz=z-f.z, a=dx*c+dz*s, b=-dx*s+dz*c; return a>-6&&a<3&&Math.abs(b)<hw; }; }

/* ---------------- a stadium: the wall round the floor (the same footprint as r3d-stadium-bowl.js: a superellipse, e = 6, 1.5 m outside the floor) ---------------- */
function wallRing(C){ const F=C.layout.floor||[-66,66,-48,32], cx=(F[0]+F[1])/2, cz=(F[2]+F[3])/2, rx=(F[1]-F[0])/2+1.5, rz=(F[3]-F[2])/2+1.5, W=[], e=6; let px=0, pz=0, l=0;
  for(let i=0;i<=2400;i++){ const a=i/2400*TAU, ca=Math.cos(a), sa=Math.sin(a), x=Math.sign(ca)*Math.pow(Math.abs(ca),2/e)*rx, z=Math.sign(sa)*Math.pow(Math.abs(sa),2/e)*rz; if(i) l+=Math.hypot(x-px,z-pz); px=x; pz=z; if(i&&l<2.2) continue; l=0;
    let nx=Math.sign(x)*Math.pow(Math.abs(x/rx),e-1)/rx, nz=Math.sign(z)*Math.pow(Math.abs(z/rz),e-1)/rz; const q=Math.hypot(nx,nz)||1; nx/=q; nz/=q; W.push({x:cx+x+nx*TUN.wall,z:cz+z+nz*TUN.wall,nx,nz,th:Math.atan2(nz,nx)}); }
  return {W,cx,cz,rx,rz,out:(x,z)=>Math.pow(Math.abs((x-cx)/(rx+TUN.wall)),e)+Math.pow(Math.abs((z-cz)/(rz+TUN.wall)),e)-1}; }
/* how good a distance after the line is: best 45 to 150 m */
let D0=45; const farCost=D=>D<D0?(D0-D)*0.35:D>150?(D-150)*0.12:0;
/* the first place where a rider who was racing at the line can be off it: the last jump he cannot brake for any more, then down to about 7 m/s at 4 m/s2, then eight metres to move over (part A's numbers, BRIDGE.md) */
function ready(C,hard){ const v=C.v?C.v[0]:12; let e=0; for(const A of C.arcs||[]){ const a=A.a>C.L-60?A.a-C.L:A.a; if(a<25&&a>-60) e=Math.max(e,a+A.b-A.a); } RD.e=e; return hard?e+Math.max(0,v*v-36)/11+3:e+Math.max(0,v*v-49)/8+8; }   /* (hard: harder on the brakes, 5.5 m/s2, moving over as he does) */
const RD={e:0};
/* the places on the lap, the best distances first (nearer than that only where everybody brakes for a tight turn anyway: he is slow enough there) */
function places(C,d0,step,hard){ const A=[], dMax=hard===2?C.L-60:Math.min(C.L*2/3,C.L-40), d1=Math.max(d0,ready(C,hard)); D0=clamp(d1+12,45,140); for(let D=d0;D<=dMax;D+=step) if(D>=d1||D>=RD.e+(hard?6:12)&&CO().vAt(C,D)<=(hard?9.5:8.2)) A.push(D); return A.sort((a,b)=>farCost(a)-farCost(b)||a-b); }
/* can two men abreast (1.2 and 2.4 m inside the edge, the two files of r3d-exit.js) come to the edge on this side and turn off here? From ten metres before the place on: no berm's wall under either of them, not the inside of a tight bend.
   -> the steepest step across (m on 0.7 m) */
function edgeStep(C,D,sd){ const K=CO(); let m=0; for(const e of [-10,-7,-4.5,-2,0,2]){ const s=K.wrap(C,D+e), j=Math.round(s/C.ds)%C.N, hw=C.hw[j], k=C.k[j]; if(k*sd>1/60&&1/Math.abs(k)-3.6<hw-1.2) return 9; for(const q of [hw-1.2,hw-2.4]) m=Math.max(m,Math.abs(K.ground(C,s,sd*(q+0.35))-K.ground(C,s,sd*(q-0.35)))); } return m; }
function tunnelPlan(C,fine){
  const Co=CO(), o={}, LN=lanes(C), ring=wallRing(C), box=gateBox(C), G=groundOf(C,()=>-0.16), F=C.layout.floor||[-66,66,-48,32]; let best=null;
  for(const D of places(C,22,fine?1:3,fine)){ if(best&&farCost(D)-0.7>=best.c) break; const f=Co.frame(C,D,o), i=Math.round(D/C.ds)%C.N, fx=f.x, fz=f.z, th=f.th, hw=f.hw; if(C.F[i]>0.3||f.tag==="whoops"||f.tag==="rhythm") continue;
    for(const sd of [1,-1]){ const off=edgeStep(C,D,sd); if(off>(fine===2?99:fine?0.32:0.2)) continue; const lat=sd*(hw-1.2), sn=Math.sin(th), cs=Math.cos(th), x=fx-sn*lat, z=fz+cs*lat; if(Math.min(x-F[0],F[1]-x,z-F[2],F[3]-z)>22) continue;
      { let ok=false; for(const u of [0,5,10]){ const e=sd*(hw+1.6), a=LN.at(fx-sn*e+cs*u,fz+cs*e+sn*u,1).in; if(a<-0.5){ ok=true; break; } } if(!ok) continue; }   /* (another lane right beside him all along: no way out here) */
      const T=[]; for(let k=0;k<ring.W.length;k++){ const w=ring.W[k], dx=w.x-x, dz=w.z-z, d2=dx*dx+dz*dz; if(d2>676||d2<6.8) continue; const ah=dx*cs+dz*sn, sl=(-dx*sn+dz*cs)*sd; if(ah<-1||sl<-3) continue;
        const da=wr(th-w.th); for(const q of fine?[0,0.3,0.6,0.85]:[0,0.5]){ const sk=clamp(da,-q,q); if(q&&Math.abs(sk)<q-0.3) continue; const tg=w.th+sk, bx=w.x-Math.cos(tg)*1.0, bz=w.z-Math.sin(tg)*1.0;
          for(const R of [7,5.4,4.2,3.4]){ const v=ways(x,z,th,bx,bz,tg,R)[0]; if(!v||v.len>34) continue; const turn=v.t+v.q; if(turn>2.6) continue;
            const c=farCost(D)+(v.len-10)*0.12+Math.abs(sk)*3+(R<5?(5-R)*4.5:0)+Math.max(0,turn-1.8)*4; if(!best||c<best.c) T.push({D,sd,x,z,th,tg,sk,R,v,c}); break; } } }
      T.sort((a,b)=>a.c-b.c); let n=0; for(const t of T){ if(best&&t.c>=best.c||++n>(fine?500:160)) break; const r=onGround(C,t,LN,ring,box,G); if(r&&(!best||r.c<best.c)) best=r; } } }
  if(!best) return fine===2?null:tunnelPlan(C,fine?2:true); const t=best, P=best.P, L=(P.length-1)*STEP, g=P[P.length-1-Math.round(TUN.past/STEP)];   /* (hardly ever: a second look, in finer steps; on 2 of 568 a third, where only one file can ride to the edge) */
  return {kind:"tunnel",s:t.D,D:t.D,side:t.sd,P,L,gate:{x:g.x,z:g.z,y:-0.16,th:t.tg,w:TUN.w,h:TUN.h,sk:t.sk},hide:L-0.5,R:t.R,cost:+best.c.toFixed(2),st:best.st,room:best.room}; }

/* ---------------- outdoors and on a speedway: a gap in the fence, a straight lane between two fences, and round the front of a truck that stands across its end ----------------
   LANE.hw = half its width; the truck stands on the side h (+1 = right of the way), from 2.9 to 18 m off its middle: behind it nobody sees him any more */
export const LANE={w:5,hw:2.5,R:7,end:0.6,hook:4.6,back:8};
function lanePlan(C,W,kind,hard){
  const Co=CO(), o={}, LN=lanes(C), box=gateBox(C), hf=W&&W.hf||(()=>-0.55), bad=W&&W.bad||(()=>0), F=kind==="road"?C.layout.floor:null; let best=null;
  const inF=(x,z,m)=>!F||x>F[0]-m&&x<F[1]+m&&z>F[2]-m&&z<F[3]+m;
  for(const D of places(C,26,hard?2:4,hard)){ if(best&&farCost(D)>=best.c) break; const f=Co.frame(C,D,o), i=Math.round(D/C.ds)%C.N, fx=f.x, fz=f.z, th=f.th, hw=f.hw, y0=f.y; if(f.tag==="whoops"||f.tag==="rhythm"||C.F[i]>0.5) continue;
    for(const sd of [1,-1]){ const off=edgeStep(C,D,sd); if(off>(hard?0.32:0.2)) continue; const lat=sd*(hw-1.2), sn=Math.sin(th), cs=Math.cos(th), x=fx-sn*lat, z=fz+cs*lat;
      for(const deg of [48,62,76,35]){ const ang=deg*PI/180, tg=th+sd*ang, ca=Math.cos(tg), sa=Math.sin(tg);
        for(const R of [8,6]){ const A=ang*R, ex=x+(Math.sin(th+sd*ang)-Math.sin(th))*R*sd, ez=z-(Math.cos(th+sd*ang)-Math.cos(th))*R*sd;   /* (where the turn off the track ends) */
          /* the straight: how long is it free? */
          let ok=true, g=-1, len=0, sl=0, py=null, wood=0, st=-9; for(let l=0;l<=41;l+=1){ const px=ex+ca*l, pz=ez+sa*l, a=LN.at(px,pz,2); if(g<0){ if(a.in<=-2.0) g=l; else if(l>9){ ok=false; break; } } const m=g<0?0.02:l-g<3?-1.4:l-g<9?-3.2:-5.4; if(g>=0&&a.in>m){ ok=l-g>30; break; } if(a.st>st) st=a.st; if(a.st>-3.4&&box(px,pz)){ ok=false; break; } if(a.st>-1.5&&g>=0&&l-g>2){ ok=l-g>30; break; }
            const y=hf(px,pz), b=bad(px,pz,3.2); if(b>=1||!inF(px,pz,70)){ ok=g>=0&&l-g>30; break; } wood+=b; if(py!=null&&g>=0&&l-g>2) sl=Math.max(sl,Math.abs(y-py)); py=y; const cy=Math.abs(hf(px-sa*2.4,pz+ca*2.4)-hf(px+sa*2.4,pz-ca*2.4))/4.8; if(g>=0&&l-g>3) sl=Math.max(sl,cy*0.9); if(sl>0.3){ ok=l-g>30; if(ok) sl=0.3; break; } len=l; }
          if(!ok||g<0||len-g<26) continue; const LL=Math.min(len-4,g+36);
          /* the end: room for the trucks */
          for(const h of [sd,-sd]){ const at=(u,v)=>[ex+ca*(LL+u)-sa*v*h,ez+sa*(LL+u)+ca*v*h]; let fl=0, free=true; const yE=hf(ex+ca*LL,ez+sa*LL); for(const [u,v] of [[0,4],[0,10],[0,16],[5,0],[5,6],[5,13],[10,2],[10,9],[-1,-5],[-1,-11]]){ const p=at(u,v), a=LN.at(p[0],p[1],3); if(a.in>-5||a.st>-3||bad(p[0],p[1],3.4)>=1||!inF(p[0],p[1],76)){ free=false; break; } fl=Math.max(fl,Math.abs(hf(p[0],p[1])-yE)); } if(!free||fl>2.6) continue;
            const c=farCost(D)+Math.max(0,sl-0.08)*26+fl*1.3+wood*0.10+(R<7?1:0)+(LL-g<32?(32-(LL-g))*0.12:0)+(st>-0.5?6:0)+Math.abs(deg-58)*0.02; if(best&&c>=best.c) continue;
            const P=[]; const H=0.05; let qx=x, qz=z, qt=th, l=0; const l1=A, l2=A+LL+LANE.end, l3=l2+PI/2*LANE.hook, l4=l3+LANE.back, N2=Math.round(l4/H), e2=Math.round(STEP/H);
            for(let q=0;q<=N2;q++){ if(q%e2===0) P.push({x:qx,z:qz,th:qt}); const k=l<l1?sd/R:l<l2?0:l<l3?h/LANE.hook:0, tm=qt+k*H/2; qx+=Math.cos(tm)*H; qz+=Math.sin(tm)*H; qt+=k*H; l+=H; }
            soften(P,3); const r=laneGround(C,P,LN,box,hf); if(r==null||best&&c+r>=best.c) continue; best={D,sd,h,R,ang,tg,c:c+r,P,g:A+g,LL,sl,fl,st,ex,ez,len:LL-g}; } } } } }
  if(!best) return hard?null:lanePlan(C,W,kind,true); const t=best, P=t.P, L=(P.length-1)*STEP, gi=Math.min(P.length-1,Math.round(t.g/STEP)), g=P[gi];
  return {kind,s:t.D,D:t.D,side:t.sd,P,L,gate:{x:g.x,z:g.z,y:0,th:t.tg,w:LANE.w,h:0,i:gi},hide:L-1.5,R:t.R,cost:+t.c.toFixed(2),st:t.st,room:0,h:t.h,lane:{x0:t.ex,z0:t.ez,th:t.tg,from:t.g-t.ang*t.R,to:t.LL,h:t.h},slope:t.sl,flat:t.fl}; }
/* the first metres, over the edge of the dirt: no jump's shoulder, no berm he would have to climb, no step down into the grass; -> its price (null: not here) */
function laneGround(C,P,LN,box,hf){ let out=-1, si=0, c=0; for(let i=0;i<P.length;i++){ const a=LN.at(P[i].x,P[i].z,2); if(out<0){ if(a.in<=0) out=i; else { if(i*STEP>17||C.F[a.i]>0.6||C.bank[a.i]>0.9) return null; si=a.i; } } else if(a.in>0.02) return null; if(a.st>-0.6&&box(P[i].x,P[i].z)) return null; } if(out<1) return null;
  const s=si*C.ds, l=(P[out].x-C.x[si])*-Math.sin(C.th[si])+(P[out].z-C.z[si])*Math.cos(C.th[si]), e=CO().ground(C,s,Math.sign(l)*C.hw[si]); for(const m of [5,8]){ const p=P[Math.min(P.length-1,out+m)], d=Math.abs(e-hf(p.x,p.z)); if(d>1.6) return null; c=Math.max(c,Math.max(0,d-0.45)*9); } return c; }
/* is the way free and level? -> its points and its price */
function onGround(C,t,LN,ring,box,G){
  { const q=trace(t.v,t.x,t.z,t.th,(t.v.len+1)/7,0); for(const [k,m] of [[6,-0.5],[5,-0.3],[4,0.5]]) if(q[k]&&LN.at(q[k].x,q[k].z,1).in>m) return null; }   /* (seven points first: most are out at once) */
  const P=soften(trace(t.v,t.x,t.z,t.th,STEP,1.0+TUN.past),2), nG=P.length-1-Math.round(TUN.past/STEP); let out=-1, c=t.c, st=-9, room=9, py=null;
  for(let i=0;i<=nG;i++){ const p=P[i], a=LN.at(p.x,p.z), inn=a.in; if(out<0){ if(inn<=0) out=i; else if(i*STEP>17) return null; } else if(inn>0.02||(i-out>5&&inn>-0.55)) return null;
    if(out>=0&&i-out>3){ const e=-inn; if(i*STEP<nG*STEP-0.5) room=Math.min(room,Math.max(e,0)); } if(a.st>st) st=a.st; if(a.st>-0.6&&box(p.x,p.z)) return null; if(i<nG-1&&ring.out(p.x,p.z)>-0.004) return null; }
  if(out<0||out>=nG) return null; if(st>-0.4) c+=14;   /* (over the start straight only where there is no other way) */
  if(c>1e3) return null;
  /* the ground: no jump, no steep berm */
  let hi=-9, sl=0; for(let i=0;i<=nG;i++){ const p=P[i], y=G.exact(p.x,p.z).y; if(py!=null) sl=Math.max(sl,Math.abs(y-py)/STEP); py=y; if(y>hi) hi=y; if(hi>0.75||sl>0.42) return null; }
  c+=Math.max(0,hi-0.18)*16+Math.max(0,sl-0.16)*22; return {D:t.D,sd:t.sd,tg:t.tg,sk:t.sk,R:t.R,P,c,st,room,hi,sl}; }

/* ---------------- the lenses: two or three places from which the men on the way out are in plain sight (off every lane, off the way, nothing of the dirt in between) ---------------- */
function lenses(C,E,G){ const P=E.P, n=P.length, LN=lanes(C), g=E.gate, tun=E.kind==="tunnel", F=C.kind==="outdoor"?null:C.layout.floor, u=[Math.cos(g.th),Math.sin(g.th)], t=[-u[1],u[0]], nG=tun?n-1-Math.round(TUN.past/STEP):g.i, out=[];
  /* the points that have to be seen: the way from the track to where he goes out of sight */
  const see=[]; const a=Math.max(0,tun?0:g.i-8), b=tun?nG:Math.min(n-1,Math.round((E.lane.to-E.lane.from+3)/STEP)+g.i); for(let q=0;q<=6;q++) see.push(P[Math.round(a+(b-a)*q/6)]);
  const sight=(x,y,z,p,h)=>{ const dx=p.x-x, dz=p.z-z, dy=p.y+h-y, d=Math.hypot(dx,dz), m=Math.max(2,Math.ceil(d/0.9)); for(let q=1;q<m;q++){ const k=q/m; if(G.at(x+dx*k,z+dz*k).y>y+dy*k-0.10) return false; } return true; };
  const AP=[]; { const K=CO(), o={}; for(let e=-24;e<=-1;e+=1){ const s=K.wrap(C,E.D+e), f=K.frame(C,s,o), l=E.side*(f.hw-1.8); AP.push(f.x-Math.sin(f.th)*l,f.z+Math.cos(f.th)*l); } }   /* (where they come along the track) */
  const test=(x,z,h,lookI,want)=>{ if(F&&(x<F[0]-0.3||x>F[1]+0.3||z<F[2]-0.3||z>F[3]+0.3)) return null; const l=LN.at(x,z,1), hi=h>3.5; if(l.in>(hi?3:-0.7)||!hi&&l.st>-0.3) return null; let nr=1e9; for(let i=0;i<n;i++){ const dx=P[i].x-x, dz=P[i].z-z, d=dx*dx+dz*dz; if(d<nr) nr=d; } if(hi) for(let i=0;i<AP.length;i+=2){ const dx=AP[i]-x, dz=AP[i+1]-z, d=dx*dx+dz*dz; if(d<nr) nr=d; } nr=Math.sqrt(nr); if(nr<(hi?3.4:tun?2.0:3.3)) return null;
    const y=G.at(x,z).y+h; let s=0; for(let q=0;q<see.length;q++) if(sight(x,y,z,see[q],1.0)) s+=q<2?0.7:1; if(s<want) return null; const L=P[lookI]; return {x,y,z,lx:L.x,ly:L.y+1.15,lz:L.z,s,nr}; };
  const pick=(list,k)=>{ let best=null, bc=-1e9; for(const [x,z,h,c,li,w] of list){ const r=test(x,z,h,li,w); if(r&&r.s*2+c>bc){ bc=r.s*2+c; best=r; } } if(best){ delete best.s; delete best.nr; best.k=k; out.push(best); } return best; };
  const inI=i=>clamp(i,0,n-1), pm=P[inI(nG-8)], sideIn=Math.sign((pm.x-g.x)*t[0]+(pm.z-g.z)*t[1])||1;   /* (the side he comes from) */
  /* 1: low beside the mouth: he comes past and goes in (outdoors: through the gap and down the lane) */
  if(!tun){ const L=[]; for(const h of [2.1,3.8]) for(let d=9;d<=19;d+=2) for(let k=-56;k<=56;k+=8){ const an=k*PI/180, sd=Math.sign(-Math.sin(an)*sideIn)||1; L.push([g.x-Math.cos(g.th+an)*d,g.z-Math.sin(g.th+an)*d,h,-Math.abs(Math.abs(k)-24)*0.03-Math.abs(d-13)*0.09+(sd<0?0.4:0)-(h>3?0.35:0),inI(g.i+6),3.6]); } pick(L,0); }   /* (outdoors from further off, more from the front: the board over the gap, the men who ride in under it and away down the lane) */
  else { const L=[]; for(const h of [1.1,1.9]) for(let d=6;d<=12;d+=1.5) for(let k=-66;k<=66;k+=11){ const an=k*PI/180, x=g.x-Math.cos(g.th+an)*d, z=g.z-Math.sin(g.th+an)*d, sd=Math.sign(-Math.sin(an)*sideIn)||1; L.push([x,z,h,-Math.abs(Math.abs(k)-38)*0.03-Math.abs(d-8.5)*0.12+(sd<0?1:0)-(h>1.5?0.8:0),inI(tun?nG-1:nG+6),3.8]); } pick(L,0); }
  /* 2: their faces: from beside the gate, looking back at the track (outdoors: from the lane's fence, 12 to 20 m down it) */
  { const L=[]; if(tun) for(const h of [1.5,2.3]) for(const v of [3.6,4.6,5.8,-3.6,-4.6,-5.8]) for(const w of [0.9,1.8]) L.push([g.x+t[0]*v-u[0]*w,g.z+t[1]*v-u[1]*w,h,(Math.sign(v)===sideIn?0:0.8)-Math.abs(Math.abs(v)-4.4)*0.2-(h>2?0:0.3),inI(Math.round(nG*0.45)),3.4]); else for(const h of [2.5,3.2]) for(const w of [13,17,21]) for(const v of [3.7,-3.7]) L.push([g.x+u[0]*w+t[0]*v,g.z+u[1]*w+t[1]*v,h,-Math.abs(w-16)*0.05,inI(g.i),2.6]); pick(L,1); }
  /* 3: from a crane: the whole way */
  { const L=[]; for(const h of [5.2,7.5]) for(let d=11;d<=19;d+=2) for(let k=-70;k<=70;k+=14){ const an=k*PI/180; L.push([g.x-Math.cos(g.th+an)*d,g.z-Math.sin(g.th+an)*d,h,-Math.abs(Math.abs(k)-30)*0.02-Math.abs(d-14)*0.1-(h>6?0.5:0),inI(tun?nG-4:nG+8),4.5]); } pick(L,2); }
  return out; }

/* ---------------- the place ---------------- */
/* the plan: where it is (before the world is built: the wall and the fence leave room for it). W: outdoors the land {hf(x, z), bad(x, z, r)} */
export function exitPlan(C,W){ if(!C) return null; if(C.exit!==undefined) return C.exit; let E=null; try{ E=C.kind==="stadium"?tunnelPlan(C):lanePlan(C,W,C.kind==="outdoor"?"lane":"road"); }catch(e){ try{ console.warn("mxwar: no way out",e); }catch(x){} E=null; }
  if(E){ const P=E.P, n=P.length; let bx0=1e9, bx1=-1e9, bz0=1e9, bz1=-1e9; for(const p of P){ bx0=Math.min(bx0,p.x); bx1=Math.max(bx1,p.x); bz0=Math.min(bz0,p.z); bz1=Math.max(bz1,p.z); }
    E.near=function(x,z){ const ex=x<bx0?bx0-x:x>bx1?x-bx1:0, ez=z<bz0?bz0-z:z>bz1?z-bz1:0; if(ex*ex+ez*ez>900) return 99; let b=1e9; for(let i=0;i<n;i++){ const dx=P[i].x-x, dz=P[i].z-z, d=dx*dx+dz*dz; if(d<b) b=d; } return Math.sqrt(b); }; }
  if(E){ const l=E.lane, c=l?Math.cos(l.th):0, s=l?Math.sin(l.th):0; E.yard=l?(x,z)=>{ const dx=x-l.x0, dz=z-l.z0, a=dx*c+dz*s, b=(-dx*s+dz*c)*l.h; return a>l.to-7&&a<l.to+13&&b>-14&&b<20; }:()=>false; }   /* (where the trucks stand at the end of a lane) */
  return C.exit=E; }
/* the whole of it, with the heights of the ground as it is drawn (W = the built world, or {ground} | {hf, bad}) */
export function exitPlace(C,W){ if(!C) return null; if(W&&W.exit!==undefined) return W.exit; const E=exitPlan(C,W); if(!E||E.done) return E; const hf=W&&W.hf||(W&&W.ctx&&W.ctx.hf), G=W&&W.ground||W&&W.props&&W.props.ground||groundOf(C,hf?(x,z)=>hf(x,z):C.kind==="stadium"?()=>-0.16:()=>-0.55), P=E.P, n=P.length, Y=P.map(p=>G.exact(p.x,p.z).y);
  for(let i=0;i<n;i++){ const r=Math.min(3,i,n-1-i); let s=0; for(let q=-r;q<=r;q++) s+=Y[i+q]; P[i].y=Math.max(s/(2*r+1),Y[i]-0.03); }   /* (evened out over 3 m, never in the dirt) */
  const gi=E.kind==="tunnel"?n-1-Math.round(TUN.past/STEP):E.gate.i; E.gate.y=P[gi].y; if(E.kind==="tunnel") for(let i=gi-1;i<n;i++) P[i].y=Math.max(P[i].y,E.gate.y); try{ E.lenses=lenses(C,E,G); }catch(e){ E.lenses=[]; } E.done=true; return E; }

/* ================ WHAT STANDS THERE ================ */
/* a box in the way's own directions, a = metres past the gate (into the wall), b = metres to the right of the middle, y: taken out of a mesh (the wall, the boards, the net, the rows of people): a triangle that reaches into it is
   cut along the box's faces and the piece inside is left out; every attribute goes along. nT = only its first nT triangles (what was added after them stays whole) */
export function cutMouth(geo,E,a0,a1,B,y0,y1,nT){
  const P=geo.attributes.position, n=P.count, idx=geo.index?geo.index.array:null, m=idx?idx.length:n, keys=Object.keys(geo.attributes), c=Math.cos(E.gate.th), s=Math.sin(E.gate.th), gx=E.gate.x, gz=E.gate.z, la=new Float32Array(n), lb=new Float32Array(n), out=[], add={}; let nv=n; keys.forEach(k=>add[k]=[]);
  for(let i=0;i<n;i++){ const dx=P.getX(i)-gx, dz=P.getZ(i)-gz; la[i]=dx*c+dz*s; lb[i]=-dx*s+dz*c; }
  const F=[v=>a0-v[0],v=>v[0]-a1,v=>-B-v[1],v=>v[1]-B,v=>y0-v[2],v=>v[2]-y1], lim=nT!=null?nT*3:m;   /* (over 0 = outside) */
  const read=i=>{ const v=[la[i],lb[i],P.getY(i)]; for(const k of keys){ const A=geo.attributes[k], q=A.itemSize; for(let e=0;e<q;e++) v.push(A.array[i*q+e]); } return v; }, mix=(u,v,t)=>u.map((x,i)=>x+(v[i]-x)*t);
  const put=v=>{ let o=3; for(const k of keys){ const q=geo.attributes[k].itemSize; for(let e=0;e<q;e++) add[k].push(v[o++]); } return nv++; };
  for(let t=0;t<m;t+=3){ const i=idx?idx[t]:t, j=idx?idx[t+1]:t+1, k=idx?idx[t+2]:t+2;
    if(t>=lim||Math.max(la[i],la[j],la[k])<=a0||Math.min(la[i],la[j],la[k])>=a1||Math.max(lb[i],lb[j],lb[k])<=-B||Math.min(lb[i],lb[j],lb[k])>=B||Math.max(P.getY(i),P.getY(j),P.getY(k))<=y0||Math.min(P.getY(i),P.getY(j),P.getY(k))>=y1){ out.push(i,j,k); continue; }
    let poly=[read(i),read(j),read(k)]; for(const f of F){ const I=[], O=[]; for(let q=0;q<poly.length;q++){ const u=poly[q], v=poly[(q+1)%poly.length], fu=f(u), fv=f(v); (fu>0?O:I).push(u); if((fu>0)!==(fv>0)){ const w=mix(u,v,fu/(fu-fv)); I.push(w); O.push(w); } }
      if(O.length>2){ const id=O.map(put); for(let q=1;q<id.length-1;q++) out.push(id[0],id[q],id[q+1]); } poly=I; if(poly.length<3) break; } }
  const g=new THREE.BufferGeometry(); for(const k of keys){ const A=geo.attributes[k], a=new Float32Array(A.array.length+add[k].length); a.set(A.array); a.set(add[k],A.array.length); g.setAttribute(k,new THREE.BufferAttribute(a,A.itemSize)); } g.setIndex(nv>65535?new THREE.BufferAttribute(new Uint32Array(out),1):new THREE.BufferAttribute(new Uint16Array(out),1)); g.userData=geo.userData; return g; }

/* THE TUNNEL: two padded posts with black and yellow stripes, a beam over them with the word PITS, walls, a roof between the first rows, lamps along the ceiling, the light going out over the first four metres, then the dark.
   M = the mesh builder of r3d-stadium-bowl.js (unlit vertex colours: the light is in them), pool = how warm the wall's light is here (0..1.2), dirt = the floor's colour */
const TW=TUN.w/2, TP=0.46, TT=3.95, TF=-0.36;   /* half the opening, a post's width, the top of the beam, how far the frame stands before the boards */
export const MOUTH={a0:-1.0,a1:4.32,b:TW+TP-0.02,y0:-1,y1:TT};   /* what is cut out of the wall and the first rows */
const GLY={P:[[0,0,1,5],[1,4,3,5],[1,2,3,3],[2,3,3,4]],I:[[0,0,1,5]],T:[[1,0,2,4],[0,4,3,5]],S:[[0,0,3,1],[2,1,3,2],[0,2,3,3],[0,3,1,4],[0,4,3,5]]};   /* (letters of plain strips: sharp from everywhere) */
export function tunnelParts(M,E,o){ const g=E.gate, c=Math.cos(g.th), s=Math.sin(g.th), y0=-0.16, lit=0.72+0.42*clamp(o.pool,0,1.2), H=TUN.h, D=TUN.dark, X=(a,b)=>[g.x+c*a-s*b,g.z+s*a+c*b];
  const V=(a,b,y,k)=>{ const p=X(a,b); return M.vert(p[0],y,p[1],0,0,k[0],k[1],k[2]); }, mul=(k,m)=>[k[0]*m,k[1]*m,k[2]*m], q=(p0,p1,p2,p3,k0,k1)=>{ k1=k1||k0; const a=V(p0[0],p0[1],p0[2],k0), b=V(p1[0],p1[1],p1[2],k1), d=V(p2[0],p2[1],p2[2],k0), e=V(p3[0],p3[1],p3[2],k1); M.quad(a,b,d,e); };   /* (bottom left, bottom right, top left, top right; k0 = the left two, k1 = the right two) */
  const yel=mul(lin("#e8b21c"),lit*1.05), blk=mul(lin("#17181d"),lit), navy=mul(lin("#141b38"),lit*1.15), dark=mul(lin("#191a22"),lit), conc=lin("#4a4a55"), W=TW, w1=TW+TP;
  /* the posts: stripes on the front, dark sides */
  for(const sd of [-1,1]){ const n=7, h=(H-y0)/n; for(let i=0;i<n;i++){ const ya=y0+i*h, yb=ya+h, sl=0.17, cl=y=>clamp(y,y0,H); q([TF,sd*W,cl(ya+(i?sl:0))],[TF,sd*w1,cl(ya-(i?sl:0))],[TF,sd*W,cl(yb+(i<n-1?sl:0))],[TF,sd*w1,cl(yb-(i<n-1?sl:0))],i%2?blk:yel); }
    q([TF,sd*w1,y0],[4.3,sd*w1,y0],[TF,sd*w1,TT],[4.3,sd*w1,TT],dark); }
  /* the beam and the word on it, as bright as a lit sign */
  q([TF,-w1,H],[TF,w1,H],[TF,-w1,TT],[TF,w1,TT],navy); q([TF-0.012,-w1,H],[TF-0.012,w1,H],[TF-0.012,-w1,H+0.06],[TF-0.012,w1,H+0.06],mul(lin("#d8202a"),1.3));
  { const u=0.098, word="PITS", wd={P:3,I:1,T:3,S:3}; let tot=-1; for(const ch of word) tot+=wd[ch]+1; let x=-tot*u*1.35/2; const yb=H+0.165, wh=[1.75,1.72,1.62]; for(const ch of word){ for(const r of GLY[ch]){ const b0=x+r[0]*u*1.35, b1=x+r[2]*u*1.35; q([TF-0.02,b0,yb+r[1]*u],[TF-0.02,b1,yb+r[1]*u],[TF-0.02,b0,yb+r[3]*u],[TF-0.02,b1,yb+r[3]*u],wh); } x+=(wd[ch]+1)*u*1.35; } }
  q([TF,-w1,TT],[TF,w1,TT],[4.3,-w1,TT],[4.3,w1,TT],mul(lin("#23252f"),lit));   /* (the roof, seen from the stands) */
  /* inside: the light of the lamps falls off to nothing */
  const A=[TF,0.7,1.9,3.1,D], L=[0.80,0.66,0.38,0.15,0.0], fl=o.dirt;
  for(let i=0;i<4;i++){ const a=A[i], b=A[i+1], k0=mul(conc,L[i]*lit), k1=mul(conc,L[i+1]*lit), up=0.55; for(const sd of [-1,1]) q([a,sd*W,y0],[b,sd*W,y0],[a,sd*W,H],[b,sd*W,H],k0,k1); q([a,-W,H],[b,-W,H],[a,W,H],[b,W,H],mul(k0,up),mul(k1,up)); if(b>0.95){ const f0=Math.max(a,0.95); q([f0,-W,y0+0.012],[b,-W,y0+0.012],[f0,W,y0+0.012],[b,W,y0+0.012],mul(fl,L[i]*lit*0.75),mul(fl,L[i+1]*lit*0.75)); } }
  q([D,-W,y0],[D,W,y0],[D,-W,H],[D,W,H],[0,0,0]);
  for(const sd of [-1,1]) for(let i=0;i<3;i++){ const a=0.15+i*1.15; q([a,sd*(W-0.03),H-0.42],[a+0.75,sd*(W-0.03),H-0.42],[a,sd*(W-0.10),H-0.26],[a+0.75,sd*(W-0.10),H-0.26],[3.6,3.1,2.3]); } }
/* the dark itself: thin veils across the tunnel, one behind the other; whoever rides in goes out like a light. One draw call, only while the lens is near enough to see it (dark.near(cam)) */
export function darkMesh(E){ const g=E.gate, n=8, P=[], I=[], c=Math.cos(g.th), s=Math.sin(g.th), W=TW-0.005, y0=-0.15, y1=TUN.h-0.005; for(let i=0;i<n;i++){ const a=TUN.dark-0.06-i*(TUN.dark-0.75)/(n-1), b=i*4; for(const [v,y] of [[-W,y0],[W,y0],[W,y1],[-W,y1]]) P.push(g.x+c*a-s*v,y,g.z+s*a+c*v); I.push(b,b+1,b+2,b,b+2,b+3); }   /* (the deepest first: seen from the floor they lie back to front) */
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); geo.setIndex(I); geo.computeBoundingSphere(); const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.25,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false})); m.name="mx-tunnel-dark"; m.renderOrder=4; m.matrixAutoUpdate=false; return m; }

/* THE LANE outdoors, in plain strips on the sheet of r3d-outdoor.js (S = its Soup, kit = {car, tent, flag, FENCE}): the track's own fence bends in to the gap, a board with the word PITS over it, a fence down both sides, at the end a race truck
   across one half and a motorhome across the other, one more behind them that closes the view: he rides round the front of the first and is gone */
export function laneParts(S,E,hf,kit,yr,rnd,lo,rows){ const l=E.lane, c=Math.cos(l.th), s=Math.sin(l.th), h=l.h, at=(a,b)=>[l.x0+c*a-s*b,l.z0+s*a+c*b], y=p=>hf(p[0],p[1])-0.04, era=yr<1984?0:yr<2004?1:2, wood=lin(era?"#a07a50":"#8a6a48"), steel=lin("#d8d8d4"), F=kit.FENCE[era===0?"rope":era===1?"snow":"banner"], F2=kit.FENCE[era===2?"white":era===1?"orange":"rope"], a0=l.from+0.2, a1=l.to-3.2, st=lo?3.6:2.8, n=Math.max(4,Math.round((a1-a0)/st)), n0=S.P.length/9;
  for(const sd of [-1,1]){ let p=null, dist=0; const pts=[]; /* from the last post of the track's fence to the gap, then down the lane */ const R=rows&&rows[sd>0?1:0]; if(R) pts.push([R.x,R.z,R.y]); for(let i=0;i<=n;i++){ const q=at(a0+(a1-a0)*i/n,sd*LANE.hw); pts.push([q[0],q[1],hf(q[0],q[1])]); }
    pts.forEach((q,i)=>{ S.piece(q[0],q[1],q[2]+1.1,2.0,true); S.lows[S.lows.length-1].ex=true; if(i%(lo?2:1)===0||i===1) S.post(q[0],q[2]-0.1,q[1],1.3,0.042,era===2?steel:wood); if(p){ const K=i<=1?F2:i%6<4?F:F2, len=Math.hypot(q[0]-p[0],q[1]-p[1]), uw=K.r[2], du=len/K.m*uw, u0=Math.min((sd>0?1-((dist+len)/K.m)%1:(dist/K.m)%1)*uw,uw<512?uw-du:1e9), u1=u0+du, y0=K.y||0.02, nx=-(q[1]-p[1])/len*sd, nz=(q[0]-p[0])/len*sd, col=[0.97,0.97,0.97], fl=sd<0, A=[p[0],p[2]+y0,p[1]], B=[q[0],q[2]+y0,q[1]], Tp=[q[0],q[2]+y0+K.h,q[1]], Q=[p[0],p[2]+y0+K.h,p[1]]; S.w=[0.04,0.04,0.8,0.8,0]; if(fl) S.quad(A,B,Tp,Q,[-nx*0.6,0.7,-nz*0.6],col,[u0,K.r[1],u1,K.r[3]]); else S.quad(B,A,Q,Tp,[-nx*0.6,0.7,-nz*0.6],col,[u0,K.r[1],u1,K.r[3]]); S.w=null; dist+=len; } p=q; }); }
  /* the board over the gap */
  { const g=a0+0.5, pl=at(g,-LANE.hw-0.1), pr=at(g,LANE.hw+0.1), yb=Math.max(hf(pl[0],pl[1]),hf(pr[0],pr[1])), m=at(g,0); S.piece(m[0],m[1],yb+4.4,2.8).tall[S.tall.length-1].keep=true; for(const p of [pl,pr]) S.box(p[0],y(p)-0.2,p[1],l.th,0.16,yb+4.35-y(p),0.16,steel); const q3=(b0,b1,y0,y1,e,col)=>{ const A=at(g-0.05-e,b0), B=at(g-0.05-e,b1); S.quad([A[0],yb+y0,A[1]],[B[0],yb+y0,B[1]],[B[0],yb+y1,B[1]],[A[0],yb+y1,A[1]],[-c,0.35,-s],col,null); }; q3(-LANE.hw,LANE.hw,3.35,4.25,0,lin("#1a2550")); q3(-LANE.hw,LANE.hw,3.27,3.37,0.01,lin("#d8202a"));
    const u=0.125, wd={P:3,I:1,T:3,S:3}, k=1.3; let x=-13*u*k/2; for(const ch of "PITS"){ for(const r of GLY[ch]) q3(x+r[0]*u*k,x+r[2]*u*k,3.49+r[1]*u,3.49+r[3]*u,0.02,[1.15,1.14,1.08]); x+=(wd[ch]+1)*u*k; } }
  /* the end */
  const T1=at(l.to-0.9,h*9.2), T2=at(l.to-0.9,-h*8.0), T3=at(l.to+10.6,h*2.5), big=era===0?"home":"truck"; kit.car(S,T1[0],y(T1),T1[1],l.th+h*PI/2,big,rnd,yr); if(era===0){ const p=at(l.to-0.9,h*16.4); kit.car(S,p[0],y(p),p[1],l.th+h*PI/2,"van",rnd,yr); } kit.car(S,T2[0],y(T2),T2[1],l.th-h*PI/2,"home",rnd,yr); kit.car(S,T3[0],y(T3),T3[1],l.th-h*PI/2,big,rnd,yr);
  { const p=at(l.to-4.6,h*8.4); kit.tent(S,p[0],y(p),p[1],l.th,3.1,era===2?6:3.4,lin(["#d62828","#1f4fc4","#f2c21c"][era])); const q=at(l.to-4.4,-h*7.6); if(!lo) kit.tent(S,q[0],y(q),q[1],l.th,3.1,3.4,lin("#f2f0ea")); }
  for(const sd of [-1,1]){ const p=at(a0+0.5,sd*(LANE.hw+0.9)); kit.flag(S,p[0],y(p),p[1],5.4,1.8,false,sd>0?lin("#d62828"):null,2.1); } return S.P.length/9-n0; }
/* THE PIT ROAD of a speedway: a packed strip, concrete walls in red and white, the board, trucks at its end: plain painted boxes (geometries with colours, for a merge) */
export function roadParts(E,box){ const l=E.lane, c=Math.cos(l.th), s=Math.sin(l.th), h=l.h, out=[], P=E.P, y0=E.gate.y, at=(a,b)=>[l.x0+c*a-s*b,l.z0+s*a+c*b], near=(x,z)=>{ let b=1e9, k=0; for(let i=0;i<P.length;i++){ const d=(P[i].x-x)*(P[i].x-x)+(P[i].z-z)*(P[i].z-z); if(d<b){ b=d; k=i; } } return P[k].y; };
  const put=(a,b,y,L,H,W,col,turn)=>{ const g=paintBox(L,H,W,lin(col)); g.rotateY(-(l.th+(turn||0))); const p=at(a,b); g.translate(p[0],y+H/2,p[1]); out.push(g); };
  { const i0=Math.max(1,E.gate.i-5), pos=[], nor=[], col=[], k1=lin("#3f4046"), k2=lin("#4b4a4c"), tone=i=>{ const u=0.5+0.5*Math.sin(i*0.37)*Math.sin(i*0.11+1.3); return [k1[0]+(k2[0]-k1[0])*u,k1[1]+(k2[1]-k1[1])*u,k1[2]+(k2[2]-k1[2])*u]; }; let pv=null; for(let i=i0;i<P.length;i+=4){ const p=P[i], w=i<E.gate.i+3?3.2:2.6, a=[p.x+Math.sin(p.th)*w,p.y+0.035,p.z-Math.cos(p.th)*w], b=[p.x-Math.sin(p.th)*w,p.y+0.035,p.z+Math.cos(p.th)*w]; if(pv){ const ka=tone(i-4), kb=tone(i); [pv[0],pv[1],a,pv[1],b,a].forEach((v,j)=>{ pos.push(v[0],v[1],v[2]); nor.push(0,1,0); const k=j===2||j>3?kb:ka; col.push(k[0],k[1],k[2]); }); } pv=[a,b]; } const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(col,3)); out.push(g); }
  const a0=l.from+0.2, a1=l.to-3.2, n=Math.round((a1-a0)/5.4), d=(a1-a0)/n; for(const sd of [-1,1]) for(let i=0;i<n;i++){ const a=a0+(i+0.5)*d, p=at(a,sd*(LANE.hw+0.2)); put(a,sd*(LANE.hw+0.2),near(p[0],p[1])-0.1,d-0.12,0.95,0.42,i%2?"#c9c9c6":"#b3262c"); }
  { const g=a0+0.5; for(const sd of [-1,1]) put(g,sd*(LANE.hw+0.2),y0-0.2,0.2,4.55,0.2,"#c8c8cc"); put(g,0,y0+3.35,0.1,0.9,5.2,"#1a2550"); const u=0.125, wd={P:3,I:1,T:3,S:3}, k=1.3; let x=-13*u*k/2; for(const ch of "PITS"){ for(const r of GLY[ch]){ const b0=x+r[0]*u*k, b1=x+r[2]*u*k; put(g-0.07,(b0+b1)/2,y0+3.5+r[1]*u,0.03,(r[3]-r[1])*u,b1-b0,"#ffffff"); } x+=(wd[ch]+1)*u*k; } }
  const truck=(a,b,turn,col)=>{ const e=at(a,b), y=near(e[0],e[1])-0.1, ct=Math.cos(turn), sn=Math.sin(turn); put(a,b,y+0.95,12.5,2.9,2.5,col,turn); put(a,b,y+0.1,12,0.9,2.2,"#141414",turn); put(a+ct*8,b+sn*8,y+0.5,2.6,2.5,2.4,"#c8141e",turn); }; truck(l.to-0.9,h*9.2,h*PI/2,"#f0f0f0"); truck(l.to-0.9,-h*9.6,-h*PI/2,"#1f4fc4"); truck(l.to+10.6,h*2.5,-h*PI/2,"#e8e8ea"); return out; }
function paintBox(L,H,W,rgb){ const g=new THREE.BoxGeometry(L,H,W).toNonIndexed(), n=g.attributes.position.count, c=new Float32Array(n*3); for(let i=0;i<n;i++){ c[i*3]=rgb[0]; c[i*3+1]=rgb[1]; c[i*3+2]=rgb[2]; } g.setAttribute("color",new THREE.BufferAttribute(c,3)); g.deleteAttribute("uv"); return g; }
