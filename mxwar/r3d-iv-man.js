/* MOTOCROSS WAR 3D - THE MAN ON THE INTERVIEW STAGE (E3, 2026-12-27). View only, no THREE, nothing allocated in a frame. ES module.
   A rider standing off his bike, in the game's own rider (helmet and goggles stay on, no face is drawn): the drawn joints J (crashsim.js, 56 numbers) of a real standing body: two-bone legs with planted boots (a boot stays where it was set down and takes a step only
   when the body has gone further than a step), hips that never ride higher than two legs can carry them, a chest that breathes, a head that looks, and hands that are springs which follow goals in the frame of his shoulders (so a hand has its wind-up and its
   follow-through, and nothing is a snap). The body is r3d-getup.js body() (the one the get-up and the fight use).
     createMan(gy) -> M {x, z, h (heading, atan2(z, x)), J, goal(f,r,u) per hand, ...}; M.step(dt, T) once a frame; M.J is then ready for poseRider(R, i, bike, {J}).
   What a user sets (all of it eased by the springs): M.x/M.z/M.h (where he stands and which way he faces), M.lean (chest bent forward, rad), M.crouch (m the hips are down), M.twist (chest turned from the hips, rad), M.look (head yaw from the chest, rad), M.pitch (head down, rad),
   M.hand[0|1].t = the goal (forward, right, up from the middle of his shoulders, metres), M.hand[k].w = how fast the spring is (rad/s), M.breath (0..1, how hard he breathes), M.walk (m/s along his heading, 0 = stands). */
import {NJ} from "./crashsim.js";
import {_C as C,_body as body} from "./r3d-getup.js";
const PI=Math.PI, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, wrap=a=>{ a=(a+PI)%(2*PI); if(a<0) a+=2*PI; return a-PI; };
const cd=(H,c,t,w,dt)=>{ const x=H.x[c]-t, v=H.v[c], e=Math.exp(-w*dt), k=v+w*x; H.x[c]=t+(x+k*dt)*e; H.v[c]=(v-w*k*dt)*e; };
const SC=new Float64Array(3);
export function createMan(gy,seed){
  const M={ x:0,z:0,h:0,y:1,lean:0,crouch:0,twist:0,look:0,pitch:0,tilt:0,breath:0.6,walk:0,J:new Float64Array(NJ),P:{world:{gy:gy},mem:null,mev:null,memT:null,G:null},T:0,ph:(seed||1)%7,
    f:[{x:0,z:0,h:0,sx:0,sz:0,tx:0,tz:0,u:-1},{x:0,z:0,h:0,sx:0,sz:0,tx:0,tz:0,u:-1}], hand:[{x:[0,0,0],v:[0,0,0],t:[0.03,-0.23,-0.58],w:9},{x:[0,0,0],v:[0,0,0],t:[0.03,0.23,-0.58],w:9}], init:false, sway:0, stepAt:3+((seed||1)%5), wide:0.10, gait:0, hc:0, hh:0, fwx:0, fwz:0 };
  const rel=(f,sg)=>{ const c=Math.cos(M.h), s=Math.sin(M.h); return [M.x+c*f-s*sg*(M.wide+0.5*0.0), M.z+s*f+c*sg*M.wide]; };
  function restFoot(f,out){ const sg=f?1:-1, c=Math.cos(M.h), s=Math.sin(M.h), fw=f?0.02:-0.04; out[0]=M.x+c*fw-s*sg*M.wide; out[1]=M.z+s*fw+c*sg*M.wide; return out; }
  const RS=[0,0];
  /* his feet and where the hips are */
  function feet(dt){
    if(!M.init){ for(let f=0;f<2;f++){ restFoot(f,RS); const F=M.f[f]; F.x=F.sx=F.tx=RS[0]; F.z=F.sz=F.tz=RS[1]; F.h=M.h; F.u=-1; } M.init=true; }
    const c=Math.cos(M.h), s=Math.sin(M.h);
    if(M.walk>0.05){ M.gait+=dt*M.walk*2.1; }
    for(let f=0;f<2;f++){ const F=M.f[f], sg=f?1:-1; let stepGo=false;
      if(F.u>=0){ F.u+=dt/(M.walk>0.05?0.46:0.55); if(F.u>=1){ F.u=-1; F.x=F.tx; F.z=F.tz; F.h=M.h; } else { const e=F.u*F.u*(3-2*F.u); F.x=lerp(F.sx,F.tx,e); F.z=lerp(F.sz,F.tz,e); } continue; }
      /* where this boot wants to stand: beside the hips, a half stride ahead when he walks */
      restFoot(f,RS); const ah=M.walk>0.05?0.30:0, wx=RS[0]+c*ah, wz=RS[1]+s*ah, d=Math.hypot(F.x-RS[0],F.z-RS[1]), other=M.f[1-f];
      const behind=(F.x-M.x)*c+(F.z-M.z)*s;
      if(other.u<0&&((M.walk>0.05&&behind<-0.17-(f?0:0.0))||d>0.34||(Math.abs(wrap(F.h-M.h))>0.9&&d>0.05))){ stepGo=true; F.sx=F.x; F.sz=F.z; F.tx=wx; F.tz=wz; F.u=0; }
      else if(M.shuffle&&M.shuffle.f===f&&M.T>=M.shuffle.t&&other.u<0){ stepGo=true; F.sx=F.x; F.sz=F.z; F.tx=F.x+c*M.shuffle.a+(-s)*M.shuffle.b; F.tz=F.z+s*M.shuffle.a+c*M.shuffle.b; F.u=0; M.shuffle=null; }
      void stepGo; }
  }
  M.step=function(dt,T){ dt=Math.min(dt,0.1); M.T=T; if(M.walk>0.05){ M.x+=Math.cos(M.h)*M.walk*dt; M.z+=Math.sin(M.h)*M.walk*dt; }
    feet(dt); const br=M.breath, bt=Math.sin(T*(2.6+2.2*br)+M.ph), bt2=Math.sin(T*(2.6+2.2*br)*0.5+M.ph*1.7);
    /* the hips: never higher than two boots can carry them, the weight shifts from one boot to the other */
    let y=gy(M.x,M.z)+0.955-M.crouch; M.sway+=((Math.sin(T*0.37+M.ph)*0.5+0.5)*0.0-M.sway)*0; for(let f=0;f<2;f++){ const sg=f?1:-1, F=M.f[f], hx=M.x+(-Math.sin(M.h))*sg*0.095, hz=M.z+Math.cos(M.h)*sg*0.095, dx=F.x-hx, dz=F.z-hz, d2=dx*dx+dz*dz, top=gy(F.x,F.z)+0.09+(F.u>=0?0.12*Math.sin(PI*F.u):0)+0.03+Math.sqrt(Math.max(0.05,0.868*0.868-d2)); const q2=(top-y)/0.012; y=q2>30?y:q2<-30?top:y-0.012*Math.log(1+Math.exp(-q2)); }
    if(M.walk>0.05) y-=0.025*Math.abs(Math.sin(M.gait*PI+M.ph)); M.y=y; const A=C, h=M.h, lean=M.lean+0.018*br*bt+0.006*bt2, hc=h+M.twist; M.hc=hc;
    for(let f=0;f<2;f++){ const F=M.f[f], sg=f?1:-1, o=30+f*3, lift=F.u>=0?0.12*Math.sin(PI*F.u):0; A[o]=F.x; A[o+1]=gy(F.x,F.z)+0.09+lift; A[o+2]=F.z; const a=lerp(h,F.h,0.5); A[36+f*3]=Math.cos(a)-Math.sin(a)*sg*0.10; A[37+f*3]=0.02; A[38+f*3]=Math.sin(a)+Math.cos(a)*sg*0.10; A[42+f*2]=F.h; A[43+f*2]=F.u>=0?(F.u<0.4?0.55*(1-F.u/0.4):0):0; }
    A[0]=M.x; A[1]=y; A[2]=M.z; A[3]=h+M.twist*0.2; A[4]=(M.lean+M.tilt*0)*0.6+0.5*0.012*br*bt; A[5]=M.tilt; A[6]=hc+M.twist*0.8; A[7]=lean+0.03; A[8]=M.tilt*0.5;
    A[9]=hc+M.look; A[10]=0.14-M.pitch*0.8+0.05*br*Math.sin(T*(2.6+2.2*br)+M.ph+0.7); A[11]=-M.tilt*0.3;
    /* the middle of his shoulders, bent over by his lean */
    const fw=0.5*Math.sin(lean+0.03), cc=Math.cos(hc), sc=Math.sin(hc); SC[0]=M.x+cc*fw; SC[1]=y+0.5*Math.cos(lean+0.03)+0.012*br*bt; SC[2]=M.z+sc*fw;
    for(let hn=0;hn<2;hn++){ const H=M.hand[hn], sg=hn?1:-1, o=12+hn*3, g=H.t, wx=SC[0]+cc*g[0]-sc*g[1], wy=SC[1]+g[2], wz=SC[2]+sc*g[0]+cc*g[1];
      if(!H.init){ H.x[0]=wx; H.x[1]=wy; H.x[2]=wz; H.v[0]=H.v[1]=H.v[2]=0; H.init=true; } cd(H,0,wx,H.w,dt); cd(H,1,wy,H.w,dt); cd(H,2,wz,H.w,dt);
      const gh=gy(H.x[0],H.x[2])+0.07; if(H.x[1]<gh) H.x[1]=gh;
      A[o]=H.x[0]; A[o+1]=H.x[1]; A[o+2]=H.x[2]; const fx=cc, fz=sc, ox=-fz*sg, oz=fx*sg; A[18+hn*3]=ox*0.85-fx*0.30; A[19+hn*3]=-0.62; A[20+hn*3]=oz*0.85-fz*0.30;
      const ex=H.x[0]-SC[0], ey=H.x[1]-SC[1], ez=H.x[2]-SC[2], el=Math.hypot(ex,ey,ez)||1; A[24+hn*3]=ex/el*0.6; A[25+hn*3]=ey/el*0.6-0.5; A[26+hn*3]=ez/el*0.6; }
    body(M.P,M.J,T); return M.J; };
  /* a quiet step of one boot now and then (the weight goes from one boot to the other) */
  M.shuf=function(f,a,b,t){ M.shuffle={f:f,a:a,b:b,t:t}; };
  /* put the shoulders' goal of a hand */
  M.goal=function(hn,f,r,u,w){ const t=M.hand[hn].t; t[0]=f; t[1]=r; t[2]=u; if(w) M.hand[hn].w=w; };
  /* where a hand is, in the world (what a prop he holds follows) */
  M.handAt=function(hn,out){ const H=M.hand[hn]; out[0]=H.x[0]; out[1]=H.x[1]; out[2]=H.x[2]; return out; };
  M.headAt=function(out){ const lean=M.lean+0.03, hc=M.hc; out[0]=M.x+Math.cos(hc)*(0.5*Math.sin(lean)+0.16*Math.sin(lean+0.05)+0.04); out[1]=M.y+0.50*Math.cos(lean)+0.20; out[2]=M.z+Math.sin(hc)*(0.5*Math.sin(lean)+0.16*Math.sin(lean+0.05)+0.04); return out; };
  return M; }
