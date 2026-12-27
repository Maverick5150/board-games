/* MOTOCROSS WAR 3D - THE ACTION CAMERA AT THE FINISH LINE (the CEO, 2026-12-26: "Camera work on the finishes need to be better. I said you shouldn't be following the first place guy after. You just have to set up a camera near, an action camera near
   the finish line"). One lens, planted close behind the line, low and just outside the track, that looks back at everybody who comes: they fly at it out of the last jump, between the fires, through the checkered flag, and go past it an arm's length
   away. It leans toward the next man and opens as he comes near; it never rides along with anybody. Used from 2.6 s before the winner until nobody is due for a few seconds (r3d-finish.js, r3d-director.js). No allocation. */
import {clamp,sstep} from "./r3d-util.js";
const PI=Math.PI, R2D=180/PI, lerp=(a,b,t)=>a+(b-a)*t, wr=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a, K={x:0,y:0,z:0,f:0,on:false};
/* the seconds until he is at the line (negative: he has just gone over it) */
export function due(V,r){ const L=V.C.L; let d=-(r.s||0)%L; if(d<0) d+=L; if(d>L-32) d-=L; if(r.onStart) return 1e9; return d/Math.max(4,r.v||0); }
const comes=(V,i,r)=>!!(r&&r.pos&&!r.gone&&!r.crash&&!r.ex&&!(V.exit&&V.exit.on&&V.exit.st(i)>0));
/* the next one: in how many seconds (1e9: nobody) */
export function nextIn(V){ let b=1e9; for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!comes(V,i,r)) continue; const t=due(V,r); if(t>-0.25&&t<b) b=t; } return b; }
/* a critically damped follower of o[k] (velocity in o[k+"v"]) */
function sdp(o,k,t,tau,dt){ const om=2/Math.max(0.02,tau), e=om*dt, kk=1/(1+e+0.48*e*e+0.235*e*e*e), ch=o[k]-t, v=o[k+"v"]||0, tmp=(v+om*ch)*dt; o[k+"v"]=(v-om*tmp)*kk; return t+(ch+tmp)*kk; }
export function lineRig(V,c,dt,snap,E,T,RG,first){
  E.set(c.x,c.y,c.z); const b=Math.atan2(c.lz-E.z,c.lx-E.x), dL=Math.max(3,Math.hypot(c.lx-E.x,c.lz-E.z)), e0=Math.atan2((c.ly||0)+1.35-E.y,dL); let p=null, bt=1e9;
  for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!comes(V,i,r)&&r!==first) continue; const t=due(V,r); if(t<-0.22) continue; if(t<bt){ bt=t; p=r; } }
  let a=0, e=e0, d=40, w=0; if(p&&bt<5){ const ld=(p.v||0)*0.06, x=p.pos.x+Math.cos(p.th||0)*ld, z=p.pos.z+Math.sin(p.th||0)*ld; d=Math.max(1.2,Math.hypot(x-E.x,z-E.z)); a=wr(Math.atan2(z-E.z,x-E.x)-b); e=Math.atan2(p.pos.y+0.35-E.y,d); w=1; }
  const near=sstep(25,7.5,d), am=clamp(a,-0.70,0.70)*lerp(0.94,0.74,near)*w, em=lerp(e0,clamp(e,e0-0.30,e0+0.60),0.80*w), want=w?lerp(24,55,near):52;
  const ax=E.x+Math.cos(b+am)*dL, az=E.z+Math.sin(b+am)*dL, ay=E.y+Math.tan(clamp(em,-0.7,0.9))*dL;
  if(snap||!K.on){ K.x=ax; K.y=ay; K.z=az; K.f=want; K.xv=K.yv=K.zv=K.fv=0; K.on=true; } else if(dt>0){ K.x=sdp(K,"x",ax,0.14,dt); K.y=sdp(K,"y",ay,0.14,dt); K.z=sdp(K,"z",az,0.14,dt); K.f=sdp(K,"f",want,0.24,dt); }   /* (the audit: a critically damped follower: the aim leaves the man who has gone by and takes the next one without the 8 degrees of the first frame the plain exponential made) */
  T.set(K.x,K.y,K.z); RG.fov=clamp(K.f,14,58); RG.roll=0; RG.near=0.25; RG.clr=0.5; RG.follow=true; }
