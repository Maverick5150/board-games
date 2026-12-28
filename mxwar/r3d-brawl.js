/* MOTOCROSS WAR 3D - THE FIST FIGHT, second version (2026-12-27; the CEO: "Fights have to be more aggressive than that. They should be able to take off their helmets and start beating each other up, showing blood";
   "physics is the #1 important thing in this game. Physics and motion. The natural flow of things"). VIEW ONLY: which two, whether at all and where is fights.js and race3d.js; the race is never read or changed here.
   The ORDER of the fight is r3d-brawl-plan.js (seeded). This file moves the two bodies and the three security men by it; r3d-brawl-look.js draws the bare heads, the helmets that come off and the blood; r3d-brawl-cam.js
   is the camera. Its face (as the first version, r3d-fight.js, now gone, had it: begin, frame, joints, bike, sec, ...): race3d.js draws the men from joints(i) and their bikes from bike(i).
   HOW A MAN STANDS AND HITS: the body of the get-up (r3d-getup.js body(): two-bone arms and legs, knees and elbows bend one way). He stands side-on, the lead foot forward, the rear foot turned out, the fists up by the chin, the
   elbows in, the knees a little bent; the feet are PLANTED and step only when the hips have gone away from them (nothing slides). A punch: the arm cocks while the hips load, then the rear heel comes up and the rear foot
   pivots, the hips turn, the shoulders turn further, the weight goes forward onto the lead leg and the fist goes out to the other man's face (straight), round to his jaw (hook), over the top (overhand), up under his chin
   (uppercut) or into his ribs, and comes back to the chin. A punch that lands snaps the head away from it (a hook turns it, a straight throws it back) and the man is knocked back a step; a big one bends his knees.
   A miss: he slips it or rolls under it, or it is short. A man who covers takes them on his arms. Shoves knock a man back two steps. The takedown: he drops his level, drives in at the hips, wraps the other man up
   and drives him down onto his back, lands astride on his knees and punches down; the man below covers, bucks and throws him off; both get up the way a fallen rider gets up (r3d-getup.js planRise / riseAt).
   THE SECURITY (three men in bright vests over black; their whole bodies are posed here like the fighters' and r3d-brawl-look.js draws them): one after the other, each from BEHIND the man he takes, at a real run: the first wraps up one fighter while the other still swings at him, the
   second wraps up the other, the third steps in between them; they drag them apart (still swinging, leaning in, shouting) and lead them off in different directions.
   Nothing is allocated per frame. ES module, no THREE. */
import {NJ,mixJ} from "./crashsim.js";
import {_C as C,_body as body,turnOf,_rot as rot,_slerp as slerp,planRise,riseAt} from "./r3d-getup.js";
import {makePlan,PUNCH} from "./r3d-brawl-plan.js";
import {createBrawlCam} from "./r3d-brawl-cam.js";
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
const HIP=0.985;   /* the pelvis joint over the dirt when he stands straight (0.955 left both knees bent 37 degrees: the legs, 0.43 + 0.45, reach 0.88; the reach test below keeps a knee never locked) */

/* ---------------- small helpers (no allocation) ---------------- */
/* a part's angles (r3d-getup.js turnOf: heading, lean, own turn) from where it faces (yaw), how far it leans forward and to its right */
function tilt(o,k,yaw,fwd,side){ if(Math.abs(fwd)+Math.abs(side)<1e-6){ o[k]=yaw; o[k+1]=0; o[k+2]=0; return; } const a=Math.atan2(side,fwd); o[k]=yaw+a; o[k+1]=Math.hypot(fwd,side); o[k+2]=a; }
const QQ=new Float64Array(16), VV=new Float64Array(6);
/* the drawn joints J: the chest's middle, the neck, the bare head's middle (skull) and its frame */
function headOf(J,out){ rot(J,10,0.008,0.27,0,VV,0); rot(J,14,0.017,0.197,0,VV,3); out[0]=J[7]+VV[0]+VV[3]; out[1]=J[8]+VV[1]+VV[4]; out[2]=J[9]+VV[2]+VV[5]; return out; }
/* a point in the frame of the head of J (forward, up, right from the skull's middle) */
function headPt(J,f,u,r,out){ headOf(J,out); rot(J,14,f,u,r,VV,0); out[0]+=VV[0]; out[1]+=VV[1]; out[2]+=VV[2]; return out; }
function chestPt(J,f,u,r,out){ rot(J,10,f,u,r,VV,0); out[0]=J[7]+VV[0]; out[1]=J[8]+VV[1]; out[2]=J[9]+VV[2]; return out; }

/* ---------------- one man ---------------- */
function newFoot(){ return {x:0,z:0,h:0,sx:0,sz:0,sh:0,tx:0,tz:0,th:0,u:-1,dur:0.26,lift:0.09}; }
function newMan(i){ return { i, P:{world:{gy:null},mem:null,mev:null,memT:null,G:null,Jw:null}, J:new Float64Array(NJ), Js:new Float64Array(NJ), Jb:new Float64Array(NJ), J0:null, has:false,
  x:0,z:0,vx:0,vz:0,f:0,h:0,y:HIP, feet:[newFoot(),newFoot()], initF:false,
  W:[new Float64Array(3),new Float64Array(3)], E:[new Float64Array(3),new Float64Array(3)], H:[new Float64Array(3),new Float64Array(3)],
  rise:0, riseT0:0, riseDur:1.9, risen:false, riseEnd:-9, gnd:false, cap:false, gx:0, gz:0,
  bike:{x:0,z:0,h:0,roll:0,y:0,m:new Float64Array(16)}, sx:0,sz:0,px0:0,pz0:0,b0x:0,b0z:0,sx0:0,sz0:0, held:-1, sec:-1, sw:0 }; }

export function createBrawl(o){
  const gyOf=o.gy, dirtOf=o.dirt||null, M=[newMan(0),newMan(1)], SEC=[];
  for(let k=0;k<3;k++) SEC.push({x:0,z:0,h:0,v:0,g:0,act:"stand",on:false,col:"s",ph:k*1.7+0.4,since:0,sx:0,sz:0,hide:true,t:0,who:-1,k:"wrap",px:0,pz:0,side:1,st:false,stx:0,stz:0,
    P:{world:{gy:o.gy},mem:null,mev:null,memT:null,G:null,Jw:null}, J:new Float64Array(NJ), posed:false, ph2:0, lx:0, lz:0,
    W:[new Float64Array(3),new Float64Array(3)], E:[new Float64Array(3),new Float64Array(3)], H:[new Float64Array(3),new Float64Array(3)],
    HP:new Float64Array(8), PN:new Float64Array(6), PG:new Float64Array(2), PW:new Float64Array(2)});   /* (HP: per hand the way the palm faces and how far it is closed, for the look) */
  let S=null, T=0, on=false;
  M.forEach(m=>{ m.P.world.gy=gyOf; });
  const role=k=>S.st===1?1-k:k, manOf=r=>S.st===1?1-r:r, ledDist=u=>1.25*sst(0,1.2,u)*Math.max(0,u-0.6);   /* (ledDist: how far each is led off, u s after it starts) */

  /* ---------------- the place: where they stand, where the bikes go, where security comes from ---------------- */
  function setup(oo){
    S={a:oo.a,b:oo.b,st:oo.st===1?1:0,place:oo.place||"exit",gate:oo.gate||null,rollEnd:oo.rollEnd||1.34,cap:{}}; T=0; on=true;
    for(let k=0;k<2;k++){ const m=M[k]; let b=oo.bikes[k]; const h=b.h, c=Math.cos(h), s=Math.sin(h), dv=S.place==="exit"?clamp((b.v||0)*0.55,0,6):0; m.b0x=b.x; m.b0z=b.z; b={x:b.x+c*dv,z:b.z+s*dv,h:h};
      m.has=true; m.bike.x=b.x; m.bike.z=b.z; m.sx0=b.x; m.sz0=b.z; m.bike.h=h; m.bike.roll=0; m.bike.y=gyOf(b.x,b.z); m.sx=b.x+s*0.62; m.sz=b.z-c*0.62; m.J0=oo.J0&&oo.J0[k]||null;
      m.rise=0; m.risen=false; m.riseEnd=-9; m.gnd=false; m.cap=false; m.P.G=null; m.P.mem=null; m.P.mev=null; m.P.memT=null; m.initF=false; m.held=-1; m.sw=0; }
    let ux=M[1].sx-M[0].sx, uz=M[1].sz-M[0].sz, d=Math.hypot(ux,uz); if(d<2.4){ if(d<1e-3){ ux=1; uz=0; d=1; } const q=2.4/d; M[1].sx=M[0].sx+ux*q; M[1].sz=M[0].sz+uz*q; ux*=q; uz*=q; d=2.4; }
    S.ux=ux/d; S.uz=uz/d; S.d=d; S.ox=(M[0].sx+M[1].sx)/2; S.oz=(M[0].sz+M[1].sz)/2; S.pre=0;
    S.plan=makePlan(oo.seed==null?0.37:oo.seed,{place:S.place,course:oo.course}); S.tEnd=S.plan.tEnd;
    for(let k=0;k<2;k++){ M[k].px0=M[k].sx; M[k].pz0=M[k].sz; }
    if(oo.rest){ const dd0=S.place==="pits"?2.4:2.4; let dd=0; for(let k=0;k<2;k++){ const m=M[k], w=Math.hypot(oo.rest.x-m.sx,oo.rest.z-m.sz); if(w>dd) dd=w; } S.ox=oo.rest.x; S.oz=oo.rest.z; S.d=dd0;
      M[0].sx=S.ox-S.ux*dd0/2; M[0].sz=S.oz-S.uz*dd0/2; M[1].sx=S.ox+S.ux*dd0/2; M[1].sz=S.oz+S.uz*dd0/2; S.pre=S.place!=="pits"?clamp(dd/2.0+0.8,1.2,8):0;   /* (they stride over fast: angry men, never a stroll of ten seconds) */
      if(S.place==="pits"){ for(let k=0;k<2;k++){ const m=M[k], sg=k?1:-1; m.px0=m.sx; m.pz0=m.sz; m.b0x=m.sx0=m.sx+S.ux*sg*1.9; m.b0z=m.sz0=m.sz+S.uz*sg*1.9; m.bike.h=Math.atan2(S.ux,-S.uz); m.bike.x=m.sx0; m.bike.z=m.sz0; m.bike.y=gyOf(m.sx0,m.sz0); } } }
    S.drop=S.place==="infield"||S.place==="pits"?[-9,-9]:S.pre>0?[-S.pre+0.9,-S.pre+1.15]:[0.9,1.15];
    /* where each is led off at the end: the starter to the way out, the other the other way */
    S.eA=Math.atan2(S.uz,S.ux)+PI+0.75; S.eB=Math.atan2(S.uz,S.ux)-0.55;
    if(oo.gate){ const gx=oo.gate.x-S.ox, gz=oo.gate.z-S.oz, ang=Math.atan2(gz,gx); S.eA=ang; S.eB=ang+PI*0.78*(wrap(ang-Math.atan2(S.uz,S.ux))>0?1:-1); }
    for(let k=0;k<2;k++){ const m=M[k]; m.x=S.pre>0?m.px0:m.sx; m.z=S.pre>0?m.pz0:m.sz; m.vx=m.vz=0; m.f=Math.atan2(k?-S.uz:S.uz,k?-S.ux:S.ux); m.h=m.f; m.y=gyOf(m.x,m.z)+HIP; for(const W of m.W){ W[0]=m.x; W[1]=m.y; W[2]=m.z; } }
    for(const q of SEC){ q.on=false; q.hide=true; q.set=false; q.posed=false; q.st=false; }
    S.plan.sec.forEach((s,j)=>{ const q=SEC[j]; if(!q) return; q.on=true; q.t=s.t; q.who=s.who; q.k=s.k; q.set=false; q.since=0; q.g=0; q.v=0; q.act="stand"; });
    T=-S.pre; }

  /* ---------------- the plan, read at T ---------------- */
  const KV=new Float64Array(3);
  function keysAt(t){ const K=S.plan.keys; if(t<=K[0][0]){ KV[0]=K[0][1]; KV[1]=K[0][2]; KV[2]=K[0][3]; return KV; } let i=1; while(i<K.length-1&&t>K[i][0]) i++; const a=K[i-1], b=K[i], u=sst(a[0],b[0],t); KV[0]=lerp(a[1],b[1],u); KV[1]=lerp(a[2],b[2],u); KV[2]=lerp(a[3],b[3],u); return KV; }
  /* the envelope of a punch at u = T - its arrival: the hips and shoulders load (a little the other way), turn into it, and come back */
  function drive(b,u){ const pre=PUNCH[b.kind].pre, post=PUNCH[b.kind].post; if(u<-pre||u>post) return 0; if(u<-0.6*pre) return -0.18*Math.sin(PI*(u+pre)/(0.4*pre)); if(u<0) return Math.pow((u+0.6*pre)/(0.6*pre),1.4); if(u<0.06) return 1; return 1-sst(0.06,post,u); }
  /* the snap of a head that is hit (fast out, a slower way back with a little overshoot) */
  const snap=u=>u<0?0:u<0.06?u/0.06:Math.exp(-(u-0.06)/0.20)*Math.cos((u-0.06)*5.2);
  const knock=u=>u<0?0:u<0.32?sst(0,0.32,u):1-sst(0.6,1.5,u);   /* (the step back after a punch: out, then the plan brings him back) */

  /* ---------------- the feet: planted until the hips have gone away from them ---------------- */
  const RS=new Float64Array(4);
  function footRest(m,f,st,fw,out){   /* where boot f wants to be: side by side (0.11 m off the middle), or in the stance (the lead boot forward and in, the rear back and out, turned out) */
    const sg=f?1:-1, c=Math.cos(m.f), s=Math.sin(m.f), lead=(st>0?0:1)===f;
    const fwd=fw*(lead?0.25:-0.26), side=lerp(0.11,lead?0.13:0.19,fw)*sg, hd=m.f+fw*(lead?-0.12*st:0.50*st)+(1-fw)*sg*0.06;
    out[0]=m.x+c*fwd-s*side; out[1]=m.z+s*fwd+c*side; out[2]=hd; return out; }
  function feetStep(m,st,fw,dt,pin){
    for(let k=0;k<2;k++){ const F=m.feet[k]; if(F.u>=0){ F.u+=dt/F.dur; if(F.u>=1){ F.u=-1; F.x=F.tx; F.z=F.tz; F.h=F.th; } } }
    if(pin) return; const sp=Math.hypot(m.vx,m.vz);
    /* one boot at a time; when he is thrown about the next one may go when the first is half way (a stagger is quick short steps) */
    const free=k=>m.feet[k].u<0, half=k=>m.feet[k].u<0||m.feet[k].u>(sp>0.9?0.45:0.92);
    let best=-1, bd=0.11;
    for(let k=0;k<2;k++){ const F=m.feet[k]; if(!free(k)||!half(1-k)) continue; footRest(m,k,st,fw,RS); const d=Math.hypot(RS[0]-F.x,RS[1]-F.z)+0.22*Math.abs(wrap(RS[2]-F.h)); if(d>bd){ bd=d; best=k; } }
    if(best<0) return; const F=m.feet[best]; footRest(m,best,st,fw,RS); const look=Math.min(0.42,0.30*sp), ux=sp>0.05?m.vx/sp:0, uz=sp>0.05?m.vz/sp:0;
    F.sx=F.x; F.sz=F.z; F.sh=F.h; F.tx=RS[0]+ux*look; F.tz=RS[1]+uz*look; F.th=RS[2]; F.u=0; F.dur=clamp(0.30-0.07*sp,0.15,0.30); F.lift=clamp(0.05+0.05*Math.hypot(F.tx-F.sx,F.tz-F.sz),0.05,0.11); }
  function footNow(F,out){ if(F.u<0){ out[0]=F.x; out[1]=F.z; out[2]=F.h; out[3]=0; return out; } const e=sst(0,1,F.u); out[0]=lerp(F.sx,F.tx,e); out[1]=lerp(F.sz,F.tz,e); out[2]=F.sh+wrap(F.th-F.sh)*e; out[3]=F.lift*Math.sin(PI*F.u); return out; }

  /* ---------------- the arms: wrist goals in the world, the way the elbows point, the way the fists point ---------------- */
  const SH=[new Float64Array(3),new Float64Array(3)], CH=new Float64Array(3), QP=new Float64Array(12), TG=new Float64Array(3), CK=new Float64Array(3), GD=new Float64Array(3), HQ=new Float64Array(3), A3=new Float64Array(3);
  /* the shoulders and the chest's middle that body() will make of these channels (the same arithmetic as r3d-getup.js chest()) */
  function shoulders(){ turnOf(QP,0,C[3],C[4],C[5]); turnOf(QP,4,C[6],C[7],C[8]); slerp(QP,8,QP,0,QP,4,0.5); rot(QP,0,0,0.10,0,VV,0); rot(QP,8,0,0.16,0,VV,3); CH[0]=C[0]+VV[0]+VV[3]; CH[1]=C[1]+VV[1]+VV[4]; CH[2]=C[2]+VV[2]+VV[5];
    for(let s=0;s<2;s++){ rot(QP,4,0,0.23,0.215*(s?1:-1),VV,0); SH[s][0]=CH[0]+VV[0]; SH[s][1]=CH[1]+VV[1]; SH[s][2]=CH[2]+VV[2]; } }
  /* a point in the frame of the chest (forward, up, right of its middle; the shoulders are 0.23 up) */
  function cPt(f,u,r,out){ rot(QP,4,f,u,r,VV,0); out[0]=CH[0]+VV[0]; out[1]=CH[1]+VV[1]; out[2]=CH[2]+VV[2]; return out; }
  function cDir(f,u,r,out){ rot(QP,4,f,u,r,out,0); return out; }
  function setArm(m,h,x,y,z,px,py,pz,dx,dy,dz){ const W=m.W[h], E=m.E[h], H=m.H[h]; W[0]=x; W[1]=y; W[2]=z; E[0]=px; E[1]=py; E[2]=pz; H[0]=dx; H[1]=dy; H[2]=dz; }
  function mixArm(m,h,w,x,y,z,px,py,pz,dx,dy,dz){ if(w<=0) return; if(w>=1){ setArm(m,h,x,y,z,px,py,pz,dx,dy,dz); return; } const W=m.W[h], E=m.E[h], H=m.H[h]; W[0]=lerp(W[0],x,w); W[1]=lerp(W[1],y,w); W[2]=lerp(W[2],z,w); E[0]=lerp(E[0],px,w); E[1]=lerp(E[1],py,w); E[2]=lerp(E[2],pz,w); H[0]=lerp(H[0],dx,w); H[1]=lerp(H[1],dy,w); H[2]=lerp(H[2],dz,w); }

  /* the headlock on at T, if any: {k: the role who has it, hand}; LKE how far in (0 .. 1) */
  const LKO={k:0,hand:0}; let LKE=0;
  function lockOf(){ const A=S.plan.lock; LKE=0; if(!A) return null; for(const w of A){ const e=sst(w.t0,w.t0+0.35,T)*(1-sst(w.t1-0.2,w.t1+0.05,T)); if(e>LKE){ LKE=e; LKO.k=w.who; LKO.hand=w.hand; } } return LKE>0?LKO:null; }
  /* ---------------- one man standing (walking up, fighting, held, led off) ---------------- */
  const FT=new Float64Array(4), FT2=new Float64Array(4), OH=new Float64Array(3), OF=new Float64Array(3), MH=new Float64Array(3);
  function stand(m,q,k,dt){
    const PL=S.plan, r=role(k), ro=1-r, st=PL.st[r], lead=PL.lead[r], rear=1-lead, sgS=k?1:-1;
    /* ---- where the hips go: the plan's gap, shift and circling, the knocks of the punches, the drive of his own ---- */
    let tx, tz, walkDir=null;
    if(T<0){ const u=sst(-S.pre,0,T), f0=k?S.d/2:-S.d/2; tx=lerp(m.px0,S.ox+S.ux*f0,u); tz=lerp(m.pz0,S.oz+S.uz*f0,u); }
    else { const kv=keysAt(T), gap=kv[0], shift=kv[1], phi=kv[2], c=Math.cos(phi), s=Math.sin(phi), ux=S.ux*c-S.uz*s, uz=S.ux*s+S.uz*c; let off=sgS*gap/2+shift;
      tx=S.ox+ux*off; tz=S.oz+uz*off; m.lux=ux; m.luz=uz;
      /* the punches: his own drive him in, the other man's knock him back */
      let push=0;
      for(const b of PL.blows){ const u=T-b.t; if(u<-0.5||u>1.6) continue; if(b.who===r){ if(!b.air) push-=(b.kind==="hook"||b.kind==="over"||b.kind==="upper"||b.kind==="body"?0.17:0.07)*drive(b,u);   /* (a hook or an overhand is thrown from close: he steps in, the arm still bent when it lands) */ if(b.land===0&&!b.air) push-=0.30*sst(-0.05,0.30,u)*(1-sst(0.55,1.2,u)); } else if(b.land===1||b.land===2) push+=(0.22+0.20*b.pw)*knock(u); else if(b.land===3) push+=0.07*knock(u); }
      for(const w of PL.shove){ const u=T-w.t; if(u<-0.3||u>1.8) continue; if(w.who===r) push-=0.12*sst(-0.25,0.05,u)*(1-sst(0.2,0.7,u)); else push+=0.75*sst(0.0,0.62,u)*(1-sst(0.75,1.4,u)); }
      tx+=ux*sgS*push; tz+=uz*sgS*push;
      for(const w of PL.hold){ const e=sst(w.t0,w.t0+0.3,T)*(1-sst(w.t1-0.25,w.t1+0.1,T)); if(e>0){ tx+=-uz*sgS*0.12*e; tz+=ux*sgS*0.12*e; } }   /* (in the clinch each head goes past the other's, over his shoulder: from the side two heads, crossed, never one lump) */
      { const L=lockOf(r); if(L&&L.k!==r&&LKE>0){ const sd=PL.lead[L.k]?1:-1; tx+=-uz*sd*sgS*0.34*LKE; tz+=ux*sd*sgS*0.34*LKE; } }   /* (held in a headlock: pulled in beside the other man's hip: his head under the arm, beside the chest, never in it) */
      /* led off */
      if(T>PL.tWalk){ const e=k===manOf(0)?S.eA:S.eB, dist=ledDist(T-PL.tWalk); tx+=Math.cos(e)*dist; tz+=Math.sin(e)*dist; walkDir=e; } }
    /* the hips follow (critically damped, never faster than a man moves) */
    if(dt>0){ const w=T<0||walkDir!=null?6:9, e=Math.exp(-w*dt); let nx=tx+(m.x-tx+(m.vx+w*(m.x-tx))*dt)*e, nz=tz+(m.z-tz+(m.vz+w*(m.z-tz))*dt)*e; let vx=(nx-m.x)/dt, vz=(nz-m.z)/dt; const sp=Math.hypot(vx,vz), mx=3.2; if(sp>mx){ vx*=mx/sp; vz*=mx/sp; nx=m.x+vx*dt; nz=m.z+vz*dt; } m.vx=vx; m.vz=vz; m.x=nx; m.z=nz; }
    /* where he faces: the other man; walking up or led off: where he goes */
    let want=Math.atan2(q.z-m.z,q.x-m.x); { const L=T>0?lockOf(r):null; if(L&&L.k!==r&&LKE>0&&m.lux!=null) want+=wrap(Math.atan2(-sgS*m.luz,-sgS*m.lux)-want)*LKE; }   /* (held in a headlock: bent double along the line, not at the other man's middle: his head comes out under the arm, beside him) */
    const spd=Math.hypot(m.vx,m.vz); if(T<0&&spd>0.4) want=Math.atan2(m.vz,m.vx); if(walkDir!=null) want=lerp(want,want+wrap(walkDir-want),sst(PL.tWalk+0.3,PL.tWalk+1.4,T));
    if(dt>0) m.f+=clamp(wrap(want-m.f),-5*dt,5*dt); m.h=m.f;
    const fw=T<0?0:sst(PL.tGuard-0.5,PL.tGuard+0.3,T)*(1-sst(PL.tWalk-0.6,PL.tWalk+0.6,T));   /* (in his fighting stance) */
    const held=m.held>=0&&T>=SEC[m.held].t?sst(SEC[m.held].t,SEC[m.held].t+0.5,T):0;
    /* ---- the body's turn and lean: the stance, the punches, the hits ---- */
    let pY=0.42*st*fw, cY=0.30*st*fw, lean=0.05+0.09*fw, side=0, cLean=0.05+0.20*fw, cSide=0, crouch=0.010*fw, fwdP=0, hY=0, hP=0, hR=0, rearToe=0, rearPiv=0, leadPiv=0;
    const tired=T>0?clamp((T-PL.tGuard)/16,0,1):0;
    crouch+=fw*(0.012*Math.sin(T*9.4+k*2)+0.008)*(1-0.5*tired);   /* (light on his feet: a small bounce) */
    cLean+=0.015*Math.sin(T*(2.2+1.4*tired)+k);                    /* (he breathes hard) */
    for(const b of PL.blows){ const u=T-b.t, pre=PUNCH[b.kind].pre; if(u<-pre-0.05||u>1.2) continue;
      if(b.who===r){ const d=drive(b,u), rh=b.hand===rear, hs=b.hand?1:-1;
        if(b.kind==="jab"){ cY+=0.14*st*d; pY+=0.05*st*d; cLean+=0.06*d; fwdP+=0.05*d; }
        else if(b.kind==="cross"){ cY-=0.62*st*d; pY-=0.42*st*d; cLean+=0.12*d; fwdP+=0.10*d; crouch+=0.02*d; rearToe+=0.55*Math.max(0,d); rearPiv-=0.55*st*Math.max(0,d); }
        else if(b.kind==="over"||b.kind==="down"){ cY-=0.75*st*d; pY-=0.48*st*d; cLean+=0.22*d; cSide-=0.12*st*d; fwdP+=0.11*d; crouch+=0.04*d; rearToe+=0.6*Math.max(0,d); rearPiv-=0.6*st*Math.max(0,d); }
        else if(b.kind==="hook"){ if(rh){ cY-=0.70*st*d; pY-=0.45*st*d; rearToe+=0.5*Math.max(0,d); rearPiv-=0.5*st*Math.max(0,d); } else { cY-=0.62*st*d; pY-=0.38*st*d; leadPiv-=0.35*st*Math.max(0,d); } cSide+=hs*0.06*d; cLean+=0.06*d; fwdP+=0.04*d; }
        else if(b.kind==="upper"){ const dip=u<0?sst(-pre,-0.3*pre,u)*(1-sst(-0.3*pre,0,u)):0; crouch+=0.09*dip; cY-=(rh?0.45:-0.25)*st*d; pY-=(rh?0.30:-0.15)*st*d; cLean-=0.05*Math.max(0,d)-0.12*dip; rearToe+=rh?0.45*Math.max(0,d):0; }
        else if(b.kind==="body"){ crouch+=0.06*Math.abs(d); cSide+=hs*0.14*d; cLean+=0.16*d; cY-=(rh?0.55:0.45)*st*d; pY-=0.30*st*d; fwdP+=0.05*d; if(rh) rearToe+=0.4*Math.max(0,d); }
        else if(b.kind==="air"){ cY-=0.6*st*d; pY-=0.3*st*d; cLean+=0.18*d; }
        if(b.land===0&&b.kind!=="air"){ const ov=sst(-0.02,0.12,u)*(1-sst(0.45,0.9,u)); cLean+=0.20*ov; crouch+=0.03*ov; cSide+=(b.hand?1:-1)*0.10*ov; }   /* (over-reached: the weight goes on after the fist) */
      } else {
        /* the other man's punch: it lands, he covers, or he slips it */
        const hs=b.hand?1:-1;   /* (his left / right hand: it comes in on this man's right / left) */
        if(b.land===1){ const s=snap(u)*(0.70+0.40*b.pw);
          if(b.kind==="hook"||b.kind==="over"){ hY+=-hs*0.80*s; hR+=-hs*0.42*s; hP-=0.18*s; cY+=-hs*0.38*s; cLean-=0.22*s; cSide+=-hs*0.10*s; crouch+=0.05*Math.abs(s); }   /* (the head whips round and up, the shoulders go with it, the knees dip) */
          else if(b.kind==="upper"){ hP-=0.55*s; cLean-=0.16*s; }
          else if(b.kind==="jab"){ hP-=0.30*s; hY+=-hs*0.10*s; cLean-=0.06*s; }
          else if(b.kind!=="down"&&b.kind!=="air"){ hP-=0.45*s; hY+=-hs*0.16*s; cLean-=0.14*s; }
          if(b.pw>0.85&&b.kind!=="jab"){ const kn=u>0&&u<0.9?Math.sin(PI*u/0.9):0; crouch+=0.05*kn; cSide+=-hs*0.10*kn; } }
        else if(b.land===2){ const s=u>0&&u<0.9?Math.sin(PI*Math.min(1,u/0.9)):0; cLean+=0.30*s; crouch+=0.04*s; lean+=0.12*s; }
        else if(b.land===0&&b.kind!=="air"&&b.kind!=="down"){ const s=u>-0.22&&u<0.35?Math.sin(PI*(u+0.22)/0.57):0; if(b.kind==="hook"||b.kind==="over"){ crouch+=0.07*s; cLean+=0.30*s; } else { cSide+=hs*0.22*s; hR+=hs*0.10*s; } } } }
    /* shoves: the man who shoves leans into it, the other is thrown back */
    for(const w of PL.shove){ const u=T-w.t; if(u<-0.4||u>1.2) continue; if(w.who===r){ const e=sst(-0.35,0.0,u)*(1-sst(0.15,0.6,u)); cLean+=0.30*e; lean+=0.10*e; } else { const e=u>0?Math.exp(-u*3.2)*Math.sin(Math.min(PI,u*7)):0; cLean-=0.35*e; hP-=0.25*e; } }
    /* the chest bump: both lean in, heads close */
    for(const w of PL.bump){ const e=sst(w.t0,w.t0+0.3,T)*(1-sst(w.t1-0.2,w.t1+0.1,T)); cLean+=0.28*e; lean+=0.10*e; hP+=0.15*e+0.05*Math.sin(T*11)*e; }
    /* the helmets: the man whose helmet is pulled is jerked about */
    for(const h of PL.helm){ if(h.k!=="yank"||h.who!==r) continue; const u=(T-h.t0)/(h.t1-h.t0); if(u<0.15||u>0.75) continue; const j=Math.sin((u-0.15)/0.6*PI*4)*sst(0.15,0.25,u)*(1-sst(0.6,0.75,u)); cLean+=0.22*j; hP+=0.30*j; lean+=0.08*j; }
    /* jawing: head forward, a shake of the head */
    let jaw=0; for(const p of PL.point) if(p.who===r&&T>p.t0&&T<p.t1) jaw=Math.max(jaw,sst(p.t0,p.t0+0.3,T)*(1-sst(p.t1-0.3,p.t1,T)));
    hY+=0.10*jaw*Math.sin(T*7.3+k); hP+=0.10*jaw; cLean+=0.06*jaw;
    /* held from behind and dragged off: leaning in at the other man, straining */
    if(held>0){ const drag=sst(PL.tDrag0,PL.tDrag0+0.6,T)*(1-sst(PL.tDrag1+0.5,PL.tDrag1+1.5,T)); cLean+=0.22*held*(0.6-1.2*drag); crouch+=0.04*held; }   /* (dragged: pulled back off his balance) */
    /* the headlock: the man who has it leans over the other, the man held is bent double, his head under the arm */
    { const L=lockOf(r); if(L){ if(L.k===r){ const ck=Math.max(0,Math.sin(T*5.7)); cLean+=(0.55+0.06*ck)*LKE; crouch+=0.12*LKE; cY+=-st*(0.35+0.10*ck)*LKE; }   /* (bent over his man, cranking the neck in jerks) */ else { cLean+=1.05*LKE; lean+=0.42*LKE; crouch+=0.17*LKE; hP+=0.50*LKE; hY+=0; } } }
    /* the clinch: the man held has his head pulled down, bent at the waist; the man holding leans on him */
    for(const w of PL.hold){ const e=sst(w.t0,w.t0+0.3,T)*(1-sst(w.t1-0.25,w.t1+0.1,T)); if(e<=0) continue; if(w.who===r){ cLean+=0.30*e; } else { hP+=0.32*e; cLean+=0.40*e; lean+=0.08*e; crouch+=0.04*e; } }
    /* the covered man: chin down */
    let cov=0; for(const w of PL.cover) if(w.who===r) cov=Math.max(cov,sst(w.t0-0.15,w.t0+0.1,T)*(1-sst(w.t1-0.1,w.t1+0.2,T))); hP+=0.18*cov; crouch+=0.03*cov; cLean+=0.08*cov;
    m.sw=walkDir!=null?1:0;
    /* ---- the feet ---- */
    if(!m.initF){ for(let f=0;f<2;f++){ footRest(m,f,st,fw,RS); const F=m.feet[f]; F.x=F.sx=F.tx=RS[0]; F.z=F.sz=F.tz=RS[1]; F.h=F.sh=F.th=RS[2]; F.u=-1; } m.initF=true; }
    feetStep(m,st,fw,dt,false);
    /* ---- the channels ---- */
    const c=Math.cos(m.f), s=Math.sin(m.f);
    const px=m.x+c*fwdP, pz=m.z+s*fwdP;
    for(let f=0;f<2;f++){ const F=footNow(m.feet[f],f?FT2:FT), isRear=(st>0?1:0)===f, isLead=!isRear, o=30+f*3; C[o]=F[0]; C[o+1]=gyOf(F[0],F[1])+0.09+F[3]; C[o+2]=F[1];
      const hd=F[2]+(isRear?rearPiv*fw:0)+(isLead?leadPiv*fw:0), toe=(F.u>=0?0:0)+(isRear?clamp(rearToe*fw,0,0.7):0); C[42+f*2]=hd; C[43+f*2]=m.feet[f].u>=0?0.35*Math.sin(PI*m.feet[f].u):toe;
      const kx=Math.cos(hd), kz=Math.sin(hd), sg=f?1:-1; C[36+f*3]=kx-s*sg*0.12; C[37+f*3]=0.05; C[38+f*3]=kz+c*sg*0.12; }   /* (the knees over the toes and a little out: never knock-kneed) */
    /* the hips: as low as the crouch asks, never higher than both legs reach */
    let y=gyOf(px,pz)+HIP-crouch;
    for(let f=0;f<2;f++){ const sg=f?1:-1, hx=px-s*0.095*sg, hz=pz+c*0.095*sg, dx=C[30+f*3]-hx, dz=C[32+f*3]-hz, top=C[31+f*3]+0.03+Math.sqrt(Math.max(0.05,0.874*0.874-dx*dx-dz*dz)), q2=(top-y)/0.012; y=q2>30?y:q2<-30?top:y-0.012*Math.log(1+Math.exp(-q2)); }
    m.y=y; C[0]=px; C[1]=y; C[2]=pz;
    tilt(C,3,m.f+pY,lean*0.6,side); tilt(C,6,m.f+cY,cLean,cSide);
    /* the head: at the other man's face (turned in the chest, a little down), the snaps of the punches */
    headOf(q.J,OH); const hx=OH[0]-px, hz=OH[2]-pz, look=Math.atan2(hz,hx), lk=clamp(wrap(look-(m.f+cY)),-1.1,1.1), pitch=clamp(Math.atan2(OH[1]-(y+0.72),Math.hypot(hx,hz)),-0.6,0.6);
    const hYaw=m.f+cY+(T<0||walkDir!=null?lk*0.35:lk)+hY; tilt(C,9,hYaw,0.10+0.12*fw-pitch*0.8+hP+0.05*Math.sin(T*2.7+k),hR);
    /* ---- the arms ---- */
    shoulders(); arms(m,q,k,r,st,lead,rear,fw,held,cov,jaw,walkDir,tired);
    for(let h=0;h<2;h++){ const o=12+h*3; C[o]=m.W[h][0]; C[o+1]=m.W[h][1]; C[o+2]=m.W[h][2]; C[18+h*3]=m.E[h][0]; C[19+h*3]=m.E[h][1]; C[20+h*3]=m.E[h][2]; C[24+h*3]=m.H[h][0]; C[25+h*3]=m.H[h][1]; C[26+h*3]=m.H[h][2]; }
    body(m.P,m.J,T+100); }

  /* the arms of a standing man: the hands hang (walking up), come up into the guard, point, cover, hold a jersey, shove, take helmets off, punch */
  function arms(m,q,k,r,st,lead,rear,fw,held,cov,jaw,walkDir,tired){
    const PL=S.plan, f=m.f, c=Math.cos(f), s=Math.sin(f);
    for(let h=0;h<2;h++){ const hs=h?1:-1, isLead=h===lead, gw=fw;
      /* hanging: the arm down, a little swing as he walks */
      const swing=clamp(Math.hypot(m.vx,m.vz)/1.5,0,1)*0.16*Math.sin(T*7.5+(h?PI:0));
      cPt(0.06+swing,-0.36,hs*0.26,TG); const ex=-c*0.6, ez=-s*0.6;
      setArm(m,h,TG[0],TG[1],TG[2],ex-s*hs*0.3,-0.3,ez+c*hs*0.3,0,-1,0);
      /* the guard: fists up by the chin (the lead one a little forward), elbows in and down; lower as he tires */
      if(gw>0){ const lw=isLead?1:0; cPt(0.20+0.10*lw,0.36-0.06*tired-0.03*lw,hs*(0.095+0.02*lw),TG); cDir(0.25,0.9,-hs*0.18,GD); cDir(-0.25,-1,hs*0.45,A3); mixArm(m,h,gw,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); }
      /* pointing and shouting (the right hand) */
      /* squaring up before the first contact (the hands not in the guard yet): arms out from the sides, palms open, "come on then": now and then he throws them wider */
      { const sq=(1-gw)*(T>0?sst(0.2,0.8,T):0)*(1-sst(PL.tGuard-0.6,PL.tGuard,T)); if(sq>0){ const wd=Math.max(0,Math.sin(T*2.6+k*2.1+h*0.4)); cPt(0.22+0.08*wd,-0.20+0.14*wd,hs*(0.42+0.12*wd),TG); mixArm(m,h,sq,TG[0],TG[1],TG[2],-c*0.2-s*hs*0.5,-1,-s*0.2+c*hs*0.5,c-s*hs*0.6,0.5,s+c*hs*0.6); } }
      /* the finger jabbed at his face, the elbow bent, in time with the words */
      if(jaw>0&&h===1){ headOf(q.J,OH); const d0=Math.hypot(OH[0]-SH[h][0],OH[2]-SH[h][2])||1, jb=Math.max(0,Math.sin(T*15.7+k)), rch=Math.min(0.46,d0-0.25)*(0.68+0.32*jb); const dx=(OH[0]-SH[h][0])/d0, dz=(OH[2]-SH[h][2])/d0; mixArm(m,h,jaw*(1-0.3*held),SH[h][0]+dx*rch,lerp(SH[h][1]+0.04,OH[1]-0.05,0.55)+0.03*jb,SH[h][2]+dz*rch,-dz*hs*0.5,-1,dx*hs*0.5,dx,0.1,dz); }
      /* covering up: forearms in front of the face, fists at the temples */
      if(cov>0){ cPt(0.18,0.40,hs*0.08,TG); cDir(0.6,-0.6,hs*0.2,A3); cDir(0.1,1,-hs*0.1,GD); mixArm(m,h,cov,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); }
    }
    /* the headlock: the lead arm round the other man's neck (the wrist at the far side of his head), the other hand on his own wrist between the uppercuts; the man held has both arms round the other's waist */
    { const L=lockOf(r); if(L&&LKE>0){ if(L.k===r){ const h=L.hand, hs=h?1:-1; headPt(q.J,0.05,-0.095,hs*0.10,TG); cDir(-0.1,0.35,hs*0.9,A3); mixArm(m,h,LKE,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],-c,-0.4,-s); const o=1-h; headPt(q.J,0.06,-0.10,hs*0.01,CK); cDir(-0.2,-0.6,-hs*0.6,A3);   /* (the forearm under his chin, round his neck; the other hand on the wrist) */ mixArm(m,o,LKE,CK[0],CK[1],CK[2],A3[0],A3[1],A3[2],0,-1,0); }
      else for(let h=0;h<2;h++){ const hs=h?1:-1; chestPt(q.J,-0.04,-0.30,hs*0.17,TG); cDir(0.1,-0.4,hs*0.8,A3); mixArm(m,h,LKE,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],-c*0.3,0,-s*0.3); } } }
    /* a fistful of the other man's jersey, at his shoulder */
    /* the clinch: the lead hand behind the other man's neck, pulling his head down onto the punches; the man held pushes at the other's chest with both hands */
    for(const w of PL.hold){ const e=sst(w.t0,w.t0+0.25,T)*(1-sst(w.t1-0.2,w.t1,T)); if(e<=0) continue;
      if(w.who===r){ const h=w.hand, hs=h?1:-1; headPt(q.J,-0.06,-0.12,-hs*0.06,TG); headOf(q.J,OH); cDir(0.2,0.4,hs*0.9,A3); mixArm(m,h,e,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],OH[0]-TG[0]+(q.J[7]-OH[0])*0.3,-0.3,OH[2]-TG[2]+(q.J[9]-OH[2])*0.3); }
      else { let pun=0; for(const b of PL.blows) if(b.who===r&&T>b.t-PUNCH[b.kind].pre&&T<b.t+PUNCH[b.kind].post) pun=1; if(pun) continue;
        for(let h=0;h<2;h++){ const hs=h?1:-1; chestPt(q.J,0.15,0.05+0.04*h,hs*0.11,TG); cDir(-0.2,-0.8,hs*0.6,A3); mixArm(m,h,e*0.9,TG[0],TG[1]+0.015*Math.sin(T*7+h),TG[2],A3[0],A3[1],A3[2],q.J[7]-TG[0],0.2,q.J[9]-TG[2]); } } }
    /* shoves: both hands on the other man's chest */
    for(const w of PL.shove){ if(w.who!==r) continue; const u=T-w.t; if(u<-0.45||u>0.7) continue; const e=sst(-0.45,-0.2,u)*(1-sst(0.25,0.7,u)), ext=sst(-0.15,0.05,u);
      for(let h=0;h<2;h++){ const hs=h?1:-1; chestPt(q.J,0.13,0.10,hs*-0.14*(k?1:1),TG); cPt(0.30,0.02,hs*0.14,CK); mixArm(m,h,e,lerp(CK[0],TG[0],ext),lerp(CK[1],TG[1],ext),lerp(CK[2],TG[2],ext),-s*hs*0.6,-1,c*hs*0.6,c,0.5,s); } }
    /* the helmets */
    for(const hm of PL.helm){ const d=hm.t1-hm.t0, u=(T-hm.t0)/d; if(u<-0.15||u>1.1) continue;
      if(hm.k!=="yank"&&hm.who===r){ /* his own: both hands under the chin bar, up over the head, the right hand swings it down and throws it (or both slam it down) */
        const e=sst(-0.15,0.08,u)*(1-sst(0.95,1.1,u));
        for(let h=0;h<2;h++){ const hs=h?1:-1; let fx,fu,fr;
          if(u<0.30){ const g=sst(0,0.3,u); fx=0.10+0.10*g; fu=0.33+0.12*g; fr=hs*0.10; }
          else if(u<0.55){ const g=sst(0.3,0.55,u); fx=0.20-0.10*g; fu=0.45+0.28*g; fr=hs*(0.10+0.02*g); }
          else if(hm.k==="slam"){ const g=sst(0.55,0.70,u), g2=sst(0.70,0.82,u); fx=0.10+0.25*g2; fu=0.73+0.10*g-0.75*g2; fr=hs*0.12; }
          else if(h===1){ const g=sst(0.55,0.72,u), g2=sst(0.72,0.86,u); fx=lerp(0.10,-0.15,g)+0.55*g2; fu=lerp(0.73,0.40,g)-0.25*g2; fr=lerp(0.12,0.35,g)+(hm.dir>0?0.10:-0.25)*g2; }
          else { const g=sst(0.55,0.75,u); fx=lerp(0.10,0.25,g); fu=lerp(0.73,0.15,g); fr=hs*lerp(0.12,0.12,g); }
          cPt(fx,fu,fr,TG); cDir(-0.2,-0.9,hs*0.6,A3); cDir(0.1,1,-hs*0.3,GD); mixArm(m,h,e,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); } }
      else if(hm.k==="yank"&&hm.by===r){ /* the other man's: both hands on his chin bar, two yanks, off over the top, thrown (the hands go out only when he is near enough) */
        const e=sst(-0.15,0.06,u)*(1-sst(0.95,1.1,u))*sst(1.30,0.95,Math.hypot(q.x-m.x,q.z-m.z));
        for(let h=0;h<2;h++){ const hs=h?1:-1;
          if(u<0.62){ const yk=u>0.18&&u<0.50?0.06*Math.sin((u-0.18)/0.32*PI*2):0; headPt(q.J,0.12-yk,-0.10+yk*0.5,hs*0.07,TG); if(u>0.5){ const g=sst(0.5,0.62,u); TG[1]+=0.22*g; } }
          else if(h===1){ const g=sst(0.62,0.76,u), g2=sst(0.76,0.88,u); cPt(lerp(0.35,-0.10,g)+0.6*g2,lerp(0.40,0.45,g)-0.30*g2,lerp(0.10,0.35,g)+(hm.dir>0?0.1:-0.3)*g2,TG); }
          else cPt(0.28,0.10,hs*0.12,TG);
          cDir(-0.2,-0.8,hs*0.6,A3); cDir(0.5,0.2,-hs*0.6,GD); mixArm(m,h,e,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); } }
      else if(hm.k==="yank"&&hm.who===r){ /* his own is being pulled: his hands go to the other man's wrists */
        const e=sst(0.0,0.2,u)*(1-sst(0.55,0.75,u)); for(let h=0;h<2;h++){ const hs=h?1:-1; cPt(0.32,0.32,hs*0.13,TG); cDir(0.2,-1,hs*0.5,A3); mixArm(m,h,e,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],c,0.3,s); } } }
    /* the punches */
    for(const b of PL.blows){ if(b.who!==r) continue; const u=T-b.t, pk=PUNCH[b.kind], pre=pk.pre*(1+0.25*tired), post=pk.post; if(u<-pre||u>post) continue; const h=b.hand, hs=h?1:-1, rh=h===rear;
      /* where it goes: his face, his jaw, under his chin, his ribs, the arm he covers with; or past him (the air) */
      if(b.kind==="air"){ headOf(q.J,OH); const dx=OH[0]-SH[h][0], dz=OH[2]-SH[h][2], dl=Math.hypot(dx,dz)||1; TG[0]=SH[h][0]+dx/dl*0.62; TG[1]=SH[h][1]+0.02; TG[2]=SH[h][2]+dz/dl*0.62; }
      else if(b.land===0) headPt(q.J,-0.06,0.03,-hs*0.19,TG);   /* (clearly past: beside the ear and on behind him) */
      else if(b.land===2||b.kind==="body") chestPt(q.J,0.12,-0.14,-hs*0.08,TG);
      else if(b.land===3) headPt(q.J,0.07,0.0,-hs*0.085,TG);
      else if(b.kind==="hook"||b.kind==="over") headPt(q.J,0.055,-0.05,-hs*0.07,TG);
      else if(b.kind==="upper") headPt(q.J,0.085,-0.115,0,TG);
      else headPt(q.J,0.10,-0.02,0,TG);
      /* the wrist stops a fist's length short of it (the knuckles touch); a miss goes past */
      let dx=TG[0]-SH[h][0], dy=TG[1]-SH[h][1], dz=TG[2]-SH[h][2]; const dl=Math.hypot(dx,dy,dz)||1; dx/=dl; dy/=dl; dz/=dl; const back=b.land===0?-0.10:0.085; TG[0]-=dx*back; TG[1]-=dy*back; TG[2]-=dz*back;
      /* the cocked fist */
      if(b.kind==="hook") cPt(0.08,0.26,hs*0.32,CK); else if(b.kind==="over"||b.kind==="down") cPt(-0.04,0.34,hs*0.26,CK); else if(b.kind==="upper") cPt(0.16,-0.18,hs*0.10,CK); else if(b.kind==="body") cPt(0.12,-0.10,hs*0.26,CK); else cPt(0.14,0.30,hs*0.12,CK);
      cPt(h===lead?0.30:0.20,h===lead?0.33:0.36,hs*0.10,GD);   /* (the guard it comes back to) */
      let x,y,z; const sp=0.6*pre;
      if(u<-sp){ const g=sst(-pre,-sp,u); x=lerp(GD[0],CK[0],g); y=lerp(GD[1],CK[1],g); z=lerp(GD[2],CK[2],g); }
      else if(u<=0.05){ const g=u>=0?1:Math.pow((u+sp)/sp,1.35), a=Math.sin(PI*Math.min(1,g)); x=lerp(CK[0],TG[0],g); y=lerp(CK[1],TG[1],g); z=lerp(CK[2],TG[2],g);
        if(b.kind==="hook"||b.kind==="air"){ cDir(0.05,0.02,hs*1,A3); x+=A3[0]*0.12*a; y+=0.02*a; z+=A3[2]*0.12*a; } else if(b.kind==="over"||b.kind==="down") { y+=0.12*a; cDir(0,0,hs,A3); x+=A3[0]*0.06*a; z+=A3[2]*0.06*a; } else if(b.kind==="upper") y-=0.06*a; }
      else { const g=sst(0.05,post,u); x=lerp(TG[0],GD[0],g); y=lerp(TG[1],GD[1],g); z=lerp(TG[2],GD[2],g); }
      /* the elbow: up and out for a hook or an overhand, down for a straight one, back and down for an uppercut */
      if(b.kind==="hook"||b.kind==="air") cDir(-0.25,0.10,hs,A3); else if(b.kind==="over"||b.kind==="down") cDir(-0.2,0.45,hs*0.8,A3); else if(b.kind==="upper") cDir(-0.4,-1,hs*0.15,A3); else cDir(-0.15,-0.8,hs*0.55,A3);
      const ext=u<-sp?0:u<=0.05?1:1-sst(0.05,post,u), fx=x-SH[h][0], fy=y-SH[h][1], fz=z-SH[h][2], fl=Math.hypot(fx,fy,fz)||1;
      cDir(0.2,0.9,-hs*0.15,GD); const hdx=lerp(GD[0],fx/fl,ext), hdy=lerp(GD[1],fy/fl+(b.kind==="upper"?0.5:0),ext), hdz=lerp(GD[2],fz/fl,ext);
      setArm(m,h,x,y,z,A3[0],A3[1],A3[2],hdx,hdy,hdz); }
    /* held from behind: the vest has his arm at the elbow on that side: it does not go far */
    if(held>0&&T<PL.tWalk+0.4){ /* held from behind: one arm reaches for the other man over the security man's arms (the hand open, at his face), the other hand tears at the arms round his chest */
      const e=held*(1-sst(PL.tWalk-0.5,PL.tWalk+0.4,T)), hr=jaw>0?0:lead, ho=1-hr; headOf(q.J,OH); const dx=OH[0]-SH[hr][0], dz=OH[2]-SH[hr][2], dl=Math.hypot(dx,dz)||1, rch=Math.min(0.56,dl-0.2)*(0.86+0.14*Math.sin(T*3.7+k));
      mixArm(m,hr,e,SH[hr][0]+dx/dl*rch,SH[hr][1]+0.06+0.05*Math.sin(T*5.9+k),SH[hr][2]+dz/dl*rch,-dz/dl*(hr?1:-1)*0.4,-1,dx/dl*(hr?1:-1)*0.4,dx/dl,0.15,dz/dl);
      if(!(jaw>0&&ho===1)){ const hs=ho?1:-1; chestPt(m.J,0.16,0.06,hs*0.06,TG); cDir(0.3,-1,hs*0.5,A3); mixArm(m,ho,e*0.9,TG[0],TG[1]+0.02*Math.sin(T*8.3),TG[2],A3[0],A3[1],A3[2],0,-0.6,0); } }
    void walkDir; void jaw; }

  /* ---------------- the takedown: down on his back, astride him, punches down, thrown off ---------------- */
  const TK=new Float64Array(3), BH=new Float64Array(3), BC=new Float64Array(3), AW=new Float64Array(3);
  function ground(m,q,k,dt){
    const PL=S.plan, D=PL.down, r=role(k), top=r===D.top, t=T-D.t0;
    if(!S.cap.d){ /* the frame of the takedown: U from the man on top to the man below, G = where the man below lands; the man on top is thrown off to the side away from the lens (he gets up there, not in its face).
         Never onto a bike: when the man below would land on one of the bikes down on the dirt, the two turn (up to 40 degrees, round the middle of them, while they grapple) so that he lands clear of it; the man on top is thrown off to a side that is clear */
      const A=M[manOf(D.top)], B=M[manOf(D.bot)]; let ux=B.x-A.x, uz=B.z-A.z; const ul=Math.hypot(ux,uz)||1; ux/=ul; uz/=ul; const mx=(A.x+B.x)/2, mz=(A.z+B.z)/2, h0=ul/2+0.95;
      let rr=0, best=-9; for(const q of [0,0.35,-0.35,0.70,-0.70]){ const c=Math.cos(q), s=Math.sin(q), wx=ux*c-uz*s, wz=ux*s+uz*c, cl=bikeClear(mx+wx*h0,mz+wz*h0,wx,wz,-1.15,1.05), sc=Math.min(cl,1.3)-0.25*Math.abs(q); if(sc>best){ best=sc; rr=q; } }
      S.cap.d={u0x:ux,u0z:uz,rr:rr,mx:mx,mz:mz,h0:h0,ux:ux,uz:uz,gx:B.x+ux*0.95,gz:B.z+uz*0.95,sg:D.side};
      { const c=Math.cos(rr), s=Math.sin(rr), wx=ux*c-uz*s, wz=ux*s+uz*c, gx=mx+wx*h0, gz=mz+wz*h0; const cp=CAM.pos(); if(cp){ const w=(cp.x-gx)*(-wz)+(cp.z-gz)*wx; S.cap.d.sg=w>0?-1:1; }
        const side=g=>bikeClear(gx+(-wz)*g*0.85-wx*0.2,gz+wx*g*0.85-wz*0.2,wx,wz,-0.5,0.5); if(side(S.cap.d.sg)<0.85&&side(-S.cap.d.sg)>side(S.cap.d.sg)) S.cap.d.sg=-S.cap.d.sg; } }
    { const d=S.cap.d, q=d.rr*sst(0,0.9,T-D.t0), c=Math.cos(q), s=Math.sin(q); d.ux=d.u0x*c-d.u0z*s; d.uz=d.u0x*s+d.u0z*c; d.gx=d.mx+d.ux*d.h0; d.gz=d.mz+d.uz*d.h0; }   /* (the frame turns while they grapple) */
    const sg=S.cap.d.sg, G=S.cap.d, ux=G.ux, uz=G.uz, vx=-uz, vz=ux, L=(a,b,out)=>{ out[0]=G.gx+ux*a+vx*b; out[2]=G.gz+uz*a+vz*b; out[1]=gyOf(out[0],out[2]); return out; };
    const yawA=Math.atan2(uz,ux), yawB=yawA+PI; let e;
    if(!top){ /* ---- the man below ---- */
      /* his hips: driven back, the legs go, down on his back; he bucks (up) and rolls to throw the other man off */
      const bk=sst(0.30,0.95,t), dn=sst(0.45,0.98,t), buck=D.tOff-D.t0, bu=sst(buck,buck+0.25,t)*(1-sst(buck+0.35,buck+0.75,t)), roll=sst(buck+0.15,buck+0.75,t);
      L(lerp(-0.95,0.0,bk)+0.03*dn,0,TK); const py=TK[1]+lerp(HIP-0.03,0.135,dn)+0.21*bu, px=TK[0], pz=TK[2];
      m.x=px; m.z=pz; m.f=yawB; m.h=yawB;
      const ln=-lerp(0.12,1.48,sst(0.30,0.98,t))*(1-0.25*roll), twist=-roll*sg*0.45;   /* (he bucks and turns away from the side the other man falls to: out from under him, never into him) */
      C[0]=px; C[1]=py; C[2]=pz; C[3]=yawB+PI; C[4]=-ln; C[5]=PI+twist; C[6]=yawB+PI; C[7]=-ln*0.92; C[8]=PI+twist*1.3;   /* (leaning back: tilted toward behind him, turned round so he still faces the other man) */
      /* the head: lifted a little off the dirt (he looks at the man on him), snapped aside by the punches that land */
      let hs=0; for(const b of PL.blows){ if(b.kind!=="down"||b.land!==1) continue; const u=T-b.t; hs+=(b.hand?1:-1)*0.86*(u<0?0:u<0.05?u/0.05:u<0.13?1:Math.exp(-(u-0.13)/0.28)); }
      C[9]=yawB+PI; C[10]=lerp(0.1,-ln-0.55,dn); C[11]=PI+twist*1.3+hs;
      /* the legs: back-pedalling, then the knees up, the boots flat on the dirt */
      for(let f=0;f<2;f++){ const s2=f?1:-1, o=30+f*3; L(lerp(-0.95+0.20*(f?1:-1)*0,-0.52,bk)-0.08*(1-dn)*Math.sin(t*14+f*PI)*0.5,s2*lerp(0.11,0.20,dn),AW); C[o]=AW[0]; C[o+1]=AW[1]+0.09+0.05*bk*(1-dn)*Math.max(0,Math.sin(t*14+f*PI)); C[o+2]=AW[2];
        C[36+f*3]=lerp(-ux,0,dn)*0.3+vx*s2*0.25; C[37+f*3]=lerp(0.2,1,dn); C[38+f*3]=lerp(-uz,0,dn)*0.3+vz*s2*0.25; C[42+f*2]=yawB+s2*0.2; C[43+f*2]=lerp(0,-0.25,dn); }
      /* the arms: flung out as he goes down, then up in front of his face against the punches, then pushing the man off */
      shoulders(); headOf(m.J,BH); const A=M[manOf(D.top)];
      for(let h=0;h<2;h++){ const hs=h?1:-1; let x,y,z;
        if(t<0.95){ /* driven back: first both hands on the other man's shoulders and back (he tries to hold him off), then flung out wide and back, down for the dirt, to break the fall */
          const g1=sst(0.0,0.30,t), g2=sst(0.42,0.85,t); chestPt(A.J,-0.10,0.12,hs*0.18,TG); const gx=TG[0], gy2=TG[1], gz=TG[2]; cPt(-0.18,-0.08,hs*0.52,TG);
          x=lerp(lerp(m.W[h][0],gx,g1),TG[0],g2); y=lerp(lerp(m.W[h][1],gy2,g1),TG[1],g2); z=lerp(lerp(m.W[h][2],gz,g1),TG[2],g2); }
        else if(t<buck){ /* covering: both forearms over his face, the fists at his brow, the elbows down on his chest; a punch that lands knocks the hand on its side off his face */ x=BH[0]+ux*0.03+vx*hs*0.07; y=BH[1]+0.10; z=BH[2]+uz*0.03+vz*hs*0.07; const blk=PL.blows.some(b=>b.kind==="down"&&T>b.t-0.3&&T<b.t+0.2)?1:0; y+=0.03*blk;
          for(const b of PL.blows){ if(b.kind!=="down"||b.land!==1||(b.hand?1:-1)!==hs) continue; const u=T-b.t, kk=u>-0.10&&u<0.45?Math.sin(PI*(u+0.10)/0.55):0; if(kk>0){ x+=vx*hs*0.13*kk; z+=vz*hs*0.13*kk; y-=0.05*kk; } } }
        else { /* both hands on his hip and chest: push him over */ chestPt(A.J,0.0,-0.15+0.1*h,0,TG); x=TG[0]+vx*sg*-0.12; y=TG[1]; z=TG[2]+vz*sg*-0.12; }
        const ww=sst(0,0.2,t), cv=t>=0.95&&t<buck?1:0; mixArm(m,h,1,lerp(m.W[h][0],x,ww),lerp(m.W[h][1],y,ww),lerp(m.W[h][2],z,ww),cv?-ux*0.6+vx*hs*0.35:ux*0.2+vx*hs*0.6,cv?0.22:-0.6,cv?-uz*0.6+vz*hs*0.35:uz*0.2+vz*hs*0.6,0,1,0); }
      for(let h=0;h<2;h++){ const o=12+h*3; C[o]=m.W[h][0]; C[o+1]=m.W[h][1]; C[o+2]=m.W[h][2]; C[18+h*3]=m.E[h][0]; C[19+h*3]=m.E[h][1]; C[20+h*3]=m.E[h][2]; C[24+h*3]=m.H[h][0]; C[25+h*3]=m.H[h][1]; C[26+h*3]=m.H[h][2]; }
      body(m.P,m.J,T+100); return; }
    /* ---- the man on top ---- */
    const lvl=sst(0.0,0.25,t), shoot=sst(0.2,0.95,t), knees=sst(0.85,1.25,t), mount=sst(1.25,D.tMount-D.t0,t), off=D.tOff-D.t0, thrown=sst(off+0.1,off+0.75,t), land=sst(off+0.45,off+0.80,t);
    let a=lerp(-1.95,-0.95,shoot), b=0; a=lerp(a,-0.30,knees); a=lerp(a,0.30,mount); a=lerp(a,0.0,thrown); b=lerp(0,sg*0.85,thrown);
    L(a,b,TK); let py=TK[1]+lerp(HIP-0.02,0.66,lvl*0.6+0.4*shoot*lvl); py=lerp(py,TK[1]+0.50,knees); py=lerp(py,TK[1]+0.365,mount); py+=0.10*sst(off-0.05,off+0.20,t)*(1-sst(off+0.25,off+0.55,t)); py=lerp(py,TK[1]+0.16,land);
    m.x=TK[0]; m.z=TK[2]; m.f=yawA; m.h=yawA;
    let fl=lerp(0.08,0.95,lvl); fl=lerp(fl,1.00,knees); fl=lerp(fl,0.60,mount); fl=lerp(fl,1.05,sst(off-0.05,off+0.22,t)); fl=lerp(fl,0.30,sst(off+0.22,off+0.72,t)); const sl=sg*(0.50*sst(off+0.12,off+0.45,t)+0.75*land);   /* (bucked: the hips under him heave, he is pitched forward onto his hands, then rolled off to the side, not through the man below) */
    /* the punches down: the shoulders turn into each */
    let dY=0; for(const bl of PL.blows){ if(bl.who!==r||bl.kind!=="down") continue; const d=drive(bl,T-bl.t); dY+=-0.50*d*(bl.hand?1:-1); fl+=0.16*Math.max(0,d); }   /* (his whole upper body drops into each one) */
    C[0]=TK[0]; C[1]=py; C[2]=TK[2]; tilt(C,3,yawA,fl*0.7,sl*0.8); tilt(C,6,yawA+dY,fl,sl);
    headOf(M[manOf(D.bot)].J,BH); tilt(C,9,yawA+0.4*(1-knees)*sg+dY*0.3,0.3+0.6*(1-knees)*lvl+0.42*mount*(1-thrown),sl*0.5);   /* (astride: he looks down at the face he hits) */
    /* the legs: steps as he drives, then down on his knees astride, the shins flat behind; thrown: on his side */
    for(let f=0;f<2;f++){ const s2=f?1:-1, o=30+f*3, stp=Math.sin(t*9+(f?PI:0)); let fa=lerp(-2.0,-1.2,shoot)+0.18*stp*shoot*(1-knees), fb=s2*0.13;
      fa=lerp(fa,-0.72,knees); fb=lerp(fb,s2*0.32,knees); fa=lerp(fa,0.14,mount); fb=lerp(fb,s2*0.31,mount); fa=lerp(fa,-0.25+0.2*s2*sg,land); fb=lerp(fb,sg*0.85+s2*0.25,land);
      L(fa,fb,AW); C[o]=AW[0]; C[o+1]=AW[1]+0.09+0.05*Math.max(0,stp)*shoot*(1-knees); C[o+2]=AW[2];
      C[36+f*3]=ux*lerp(lerp(1,0.55,knees),0.95,mount)+vx*s2*lerp(0.35*knees,0.50,mount); C[37+f*3]=lerp(lerp(0.1,-0.75,knees),-0.40,mount)*(1-land)+0.3*land; C[38+f*3]=uz*lerp(lerp(1,0.55,knees),0.95,mount)+vz*s2*lerp(0.35*knees,0.50,mount); C[42+f*2]=yawA+s2*0.15*knees; C[43+f*2]=lerp(0,1.1,knees)*(1-land); }
    /* the arms: wrapped round his hips, then on his chest; astride: the lead hand has his jersey, the other punches down */
    shoulders(); const B=M[manOf(D.bot)], lead=PL.lead[r], rear=1-lead;
    for(let h=0;h<2;h++){ const hs=h?1:-1;
      if(t<1.25){ chestPt(B.J,-0.16,-0.25,hs*0.16,TG); const g=sst(0.15,0.45,t); cPt(0.35,-0.15,hs*0.20,CK); mixArm(m,h,1,lerp(CK[0],TG[0],g),lerp(CK[1],TG[1],g),lerp(CK[2],TG[2],g),vx*hs*0.7,0.3,vz*hs*0.7,ux,-0.2,uz); }
      else if(h===lead){ chestPt(B.J,0.09,0.21,hs*0.03,TG); mixArm(m,h,sst(1.25,1.5,t),TG[0],TG[1],TG[2],vx*hs*0.7,-0.2,vz*hs*0.7,0,-1,0); }   /* (a fistful of his collar) */
      else { cPt(0.22,0.20,hs*0.14,TG); mixArm(m,h,sst(1.25,1.5,t),TG[0],TG[1],TG[2],vx*hs*0.7,0.2,vz*hs*0.7,0,-1,0); }
      if(t>off){ const g=sst(off,off+0.18,t), g2=sst(off+0.30,off+0.62,t); L(1.02,hs*0.30,TG); TG[1]+=0.06; L(0.10,sg*0.85+hs*0.35,CK); CK[1]+=0.10;   /* (posted on the dirt past his head, then down to the side he is rolled to) */
        mixArm(m,h,g,lerp(TG[0],CK[0],g2),lerp(TG[1],CK[1],g2),lerp(TG[2],CK[2],g2),-ux*0.3+vx*hs*0.4,0.3,-uz*0.3+vz*hs*0.4,0,-1,0); } }
    for(const bl of PL.blows){ if(bl.who!==r||bl.kind!=="down") continue; const u=T-bl.t, pre=PUNCH.down.pre, post=PUNCH.down.post; if(u<-pre||u>post) continue; const h=bl.hand, hs=h?1:-1;
      headOf(B.J,BH); TG[0]=BH[0]+vx*hs*0.035; TG[1]=BH[1]+0.155; TG[2]=BH[2]+vz*hs*0.035; cPt(-0.08,0.42,hs*0.20,CK); cPt(0.22,0.20,hs*0.14,GD);   /* (cocked: the fist back by his own ear, the elbow up and out) */ let x,y,z; const sp=0.16;   /* (the wrist a fist above his cheek: the knuckles on it) */
      if(u<-sp){ const g=sst(-pre,-sp,u); x=lerp(GD[0],CK[0],g); y=lerp(GD[1],CK[1],g); z=lerp(GD[2],CK[2],g); } else if(u<=0.08){ const g=u>=0?1:Math.pow((u+sp)/sp,1.3); x=lerp(CK[0],TG[0],g); y=lerp(CK[1],TG[1],g)+0.06*Math.sin(PI*g); z=lerp(CK[2],TG[2],g); } else { const g=sst(0.08,post,u); x=lerp(TG[0],GD[0],g); y=lerp(TG[1],GD[1],g); z=lerp(TG[2],GD[2],g); }
      setArm(m,h,x,y,z,vx*hs*0.8,0.4,vz*hs*0.8,TG[0]-x,TG[1]-y,TG[2]-z); }
    for(let h=0;h<2;h++){ const o=12+h*3; C[o]=m.W[h][0]; C[o+1]=m.W[h][1]; C[o+2]=m.W[h][2]; C[18+h*3]=m.E[h][0]; C[19+h*3]=m.E[h][1]; C[20+h*3]=m.E[h][2]; C[24+h*3]=m.H[h][0]; C[25+h*3]=m.H[h][1]; C[26+h*3]=m.H[h][2]; }
    void e; void lead; void rear; body(m.P,m.J,T+100); }

  /* how far a man (the line from (cx, cz) + u*l0 to + u*l1) stays clear of the two bikes down on the dirt (each a footprint 2 m long, 1 m wide, on the side it fell to); less his half width and the bike's */
  function bikeClear(cx,cz,ux,uz,l0,l1){ let best=9;
    for(let k=0;k<2;k++){ const m=M[k]; if(!m.has) continue; const B=m.bike, c=Math.cos(B.h), s=Math.sin(B.h), ox=B.x-s*0.45, oz=B.z+c*0.45;
      for(let i=0;i<=8;i++){ const a=l0+(l1-l0)*i/8, px=cx+ux*a, pz=cz+uz*a; for(let j=0;j<=8;j++){ const b=-0.95+1.9*j/8, d=Math.hypot(px-(ox+c*b),pz-(oz+s*b)); if(d<best) best=d; } } }
    return best-0.85; }
  /* ---------------- both get up the way a fallen rider does (r3d-getup.js) ---------------- */
  function riseStep(m,q,k){
    const D=S.plan.down, r=role(k), t0=D.tUp0+(r===D.top?0:0.35), dur=D.dur[r===D.top?0:1];
    if(!m.rise){ m.P.Jw=Float64Array.from(m.J); const fw=Math.atan2(q.z-m.z,q.x-m.x); try{ planRise(m.P,fw,0.37+0.2*k,dur); }catch(e){ m.P.G=null; } m.rise=1; m.riseT0=t0; m.riseDur=dur; }
    if(!m.P.G){ m.risen=true; return; }
    const u=clamp((T-m.riseT0)/m.riseDur,0,1); riseAt(m.P,u,m.J,T+100); m.x=m.J[0]; m.z=m.J[2]; m.f=m.P.G.st[2]; m.h=m.f;
    if(u>=1){ m.risen=true; m.riseEnd=T; for(let f=0;f<2;f++){ const F=m.feet[f], a=36+f*10; F.x=F.sx=F.tx=m.J[a+3]; F.z=F.sz=F.tz=m.J[a+5]; F.h=F.sh=F.th=m.f; F.u=-1; } m.P.G=null; m.vx=m.vz=0; m.Jb.set(m.J); } }

  /* ---------------- one man, one frame ---------------- */
  function frameMan(m,q,k,dt){
    const D=S.plan.down, r=D?role(k):0;
    if(D&&T>=D.t0&&!m.risen){ if(!m.gnd){ m.gnd=true; m.gT=T; m.Jb.set(m.J); } const t0=D.tUp0+(r===D.top?0:0.35); if(T<t0) ground(m,q,k,dt); else riseStep(m,q,k); if(T-m.gT<0.25) mixJ(m.Jb,0,m.J,0,sst(0,0.25,T-m.gT),m.J); return; }
    stand(m,q,k,dt);
    if(m.riseEnd>0&&T-m.riseEnd<0.4){ const u=sst(0,0.4,T-m.riseEnd); mixJ(m.Jb,0,m.J,0,u,m.J); } }

  /* ---------------- the security: three men, one after the other, from behind ---------------- */
  const AT=new Float64Array(2);
  function grabAt(j,out){ const q=SEC[j]; if(q.who<0){ /* (the man between them; once they are led off he stays where he is and watches them go) */
      if(q.st){ out[0]=q.stx; out[1]=q.stz; return out; }
      /* (he takes on the man who is freer (nobody has him yet; both held: the one who started it): in front of him, between the two, both hands on his chest) */
      { const fr=k=>{ const m=M[k]; return m.held>=0&&T>=SEC[m.held].t?0:1; }, f0=fr(0), f1=fr(1); if(f0!==f1) q.tk=f0?0:1; else if(q.tk==null) q.tk=manOf(S.plan.win); }
      const a=M[q.tk], b=M[1-q.tk], ux=b.x-a.x, uz=b.z-a.z, ul=Math.hypot(ux,uz)||1, dd=Math.min(0.56,ul*0.5); out[0]=a.x+ux/ul*dd-uz/ul*0.10*q.side; out[1]=a.z+uz/ul*dd+ux/ul*0.10*q.side;
      if(T>S.plan.tWalk+0.4){ q.st=true; q.stx=out[0]; q.stz=out[1]; } return out; }
    const m=M[manOf(q.who)], c=Math.cos(m.f), s=Math.sin(m.f), J=m.Js; if(m.gnd&&!m.risen){ out[0]=m.x-c*0.42; out[1]=m.z-s*0.42; return out; }
    /* pressed to his back, so that the arms round him bend at the elbows (a man who drags leans back: closer), never into his seat */
    const D=q.act==="pull"?0.20:q.act==="hold"?0.40:q.act==="lead"?0.36:0.28, bx=J[7]-m.x, bz=J[9]-m.z, la=-bx*s+bz*c, b=Math.min(bx*c+bz*s-D,-0.22);
    out[0]=m.x+c*b-s*la; out[1]=m.z+s*b+c*la; return out; }
  function stepSec(dt){
    const PL=S.plan;
    for(let j=0;j<SEC.length;j++){ const q=SEC[j]; if(!q.on) continue;
      grabAt(j,AT); const run=4.6;
      if(!q.set){ /* where he starts: 11 m behind the man he takes (the line through the two men), or from the side for the man who steps between them */
        if(T<q.t-4.5) { q.hide=true; continue; }
        const kv=keysAt(q.t), phi=kv[2], c=Math.cos(phi), s=Math.sin(phi), ux=S.ux*c-S.uz*s, uz=S.ux*s+S.uz*c; let sx, sz;
        if(q.who<0){ /* (the man between them comes from the side away from the camera: he never runs past the lens, and faces it when he is there) */
          let side=(S.plan.seed*7.3%1)<0.5?1:-1; const cp=CAM.pos(); if(cp) side=(cp.x-S.ox)*(-uz)+(cp.z-S.oz)*ux>0?-1:1; q.side=side; sx=S.ox-uz*side*10; sz=S.oz+ux*side*10; }
        else { const k=manOf(q.who), sg=k?1:-1, lat=(j-1)*1.4; sx=S.ox+ux*sg*(kv[0]/2+10.5)-uz*lat; sz=S.oz+uz*sg*(kv[0]/2+10.5)+ux*lat;
          /* (never past the lens: a run that would come within 2.4 m of the camera starts further round) */
          const cp=CAM.pos(); if(cp) for(let it=0;it<3;it++){ const ax=AT[0], az=AT[1], wx=sx-ax, wz=sz-az, L2=wx*wx+wz*wz||1, u=clamp(((cp.x-ax)*wx+(cp.z-az)*wz)/L2,0,1); if(Math.hypot(ax+wx*u-cp.x,az+wz*u-cp.z)>2.4) break;
            const a=(wx*(cp.z-az)-wz*(cp.x-ax)>0?-1:1)*0.5, c2=Math.cos(a), s2=Math.sin(a); sx=ax+wx*c2-wz*s2; sz=az+wx*s2+wz*c2; } }
        q.sx=sx; q.sz=sz; q.x=sx; q.z=sz; q.px=sx; q.pz=sz; q.set=true; q.t0=q.t-Math.hypot(AT[0]-sx,AT[1]-sz)/run-0.45; q.h=Math.atan2(AT[1]-sz,AT[0]-sx); }
      if(T<q.t0){ q.hide=true; q.x=q.sx; q.z=q.sz; q.v=0; q.act="stand"; continue; } q.hide=false;
      const px=q.x, pz=q.z;
      if(T<q.t){ /* the run in: from where he is to the man, never faster than a man runs; the last steps slower */ const rem=Math.hypot(AT[0]-q.x,AT[1]-q.z), tl=Math.max(0.05,q.t-T), need=rem/tl, sp=Math.min(need,6.0), mv=Math.min(rem,sp*dt); if(rem>1e-4){ q.x+=(AT[0]-q.x)/rem*mv; q.z+=(AT[1]-q.z)/rem*mv; } }
      else { const w=Math.min(1,dt*10); q.x+=(AT[0]-q.x)*w; q.z+=(AT[1]-q.z)*w; }
      const dx=q.x-px, dz=q.z-pz, d=Math.hypot(dx,dz); q.v=dt>0?Math.min(d/dt,6.5):0; q.g+=d;
      let want=q.h; if(T<q.t-0.3&&d>1e-4) want=Math.atan2(dz,dx); else if(q.who>=0) want=M[manOf(q.who)].f; else { const a=M[q.tk!=null?q.tk:0]; want=Math.atan2(a.z-q.z,a.x-q.x); }
      if(dt>0) q.h+=clamp(wrap(want-q.h),-6*dt,6*dt);
      const w=T-q.t; q.since=Math.max(0,w);
      q.act=T<q.t-0.25?(q.v>1.2?"go":"ready"):q.who<0?(T<PL.tWalk?"block":"lead"):w<0.7?"wrap":T<PL.tDrag1?"pull":T<PL.tWalk?"hold":"lead";
      if(q.who>=0){ const m=M[manOf(q.who)]; if(T>=q.t-0.1) m.held=j; } } }
  function sec(put){ if(api.secOwn) return;   /* (r3d-brawl-look.js draws them itself: whole men, not the crew's figures) */
    for(let j=0;j<SEC.length;j++){ const q=SEC[j]; if(!q.on||q.hide||T>S.tEnd+TAIL) continue; put(null,q.col,q.x,gyOf(q.x,q.z),q.z,q.h,q.v,q.g,q.since,q.act,q.ph,T); } }

  /* ---------------- the security men's bodies (r3d-brawl-look.js draws them): a man at a run (a real stride, a planted boot, the arms against the legs), then his arms round the fighter from behind,
     braced, leaning back as he drags him off; one hand on his arm and one on his back as he leads him away; the man between them has an arm out to each ---------------- */
  const SP=new Float64Array(3);
  function secPose(q,j,dt){
    const h=q.h, c=Math.cos(h), s=Math.sin(h);
    if(!q.posed){ q.lx=q.x; q.lz=q.z; q.ph2=j*0.37; q.posed=true; q.P.mem=null; q.P.mev=null; q.P.memT=null; }
    const along=(q.x-q.lx)*c+(q.z-q.lz)*s; q.lx=q.x; q.lz=q.z;
    const v=q.v, runK=clamp((v-2.0)/2.6,0,1), stride=lerp(1.40,3.0,runK), beta=lerp(0.62,0.36,runK), mv=sst(0.12,0.55,v);
    q.ph2+=along/stride;
    const act=q.act, grip=act==="wrap"||act==="pull"||act==="hold"||act==="lead", tgt=q.who>=0?M[manOf(q.who)]:null;
    /* the boots: planted while they carry him, a swing forward between (one cycle = two steps); standing: braced, one boot back */
    for(let f=0;f<2;f++){ const sg=f?1:-1; let p=(q.ph2+f*0.5)%1; if(p<0) p+=1; let rel, lift=0, toe=0;
      if(p<beta) rel=stride*beta*(0.5-p/beta); else { const u=(p-beta)/(1-beta); rel=stride*beta*(-0.5+sst(0,1,u)); lift=(0.07+0.12*runK)*Math.sin(PI*u); toe=0.35*Math.sin(PI*u); }
      const br=act==="pull"?(f===0?0.30:-0.16):act==="wrap"?(f===0?0.20:-0.26):act==="block"?(f===0?0.18:-0.30):0;
      const fwd=lerp(br,rel,mv), side=sg*lerp(act==="block"?0.17:0.13,0.10,mv), hd=h+sg*lerp(0.18,0.05,mv);
      const ax=q.x+c*fwd-s*side, az=q.z+s*fwd+c*side, o=30+f*3; C[o]=ax; C[o+1]=gyOf(ax,az)+0.09+lift*mv; C[o+2]=az;
      C[42+f*2]=hd; C[43+f*2]=toe*mv; C[36+f*3]=Math.cos(hd); C[37+f*3]=0.05; C[38+f*3]=Math.sin(hd); }
    /* the hips and the chest: forward at a run (the hips turn with the legs, the shoulders against them), braced and leaning back when he drags */
    let lean=0.05+0.15*runK*mv, crouch=0.02*mv+0.05*runK; const twist=0.16*mv*Math.sin(q.ph2*TAU), bob=(0.012+0.025*runK)*mv*Math.cos(q.ph2*2*TAU);
    if(act==="ready"){ lean=0.16; crouch=0.06; } else if(act==="wrap"){ lean=0.26; crouch=0.07; } else if(act==="pull"){ lean=-0.20+0.06*Math.sin(T*5.3+j); crouch=0.18; }   /* (sitting back over the rear boot, the front leg braced) */ else if(act==="hold"){ lean=0.0; crouch=0.07; } else if(act==="block"){ lean=0.24+0.04*Math.sin(T*4.1); crouch=0.07; }   /* (the man between them leans into the one he holds back) */
    let y=gyOf(q.x,q.z)+HIP+0.025-crouch+bob;   /* (a little taller than a rider in his boots: he stands, he does not squat) */
    if((act==="wrap"||act==="pull")&&tgt){ const J=tgt.Js, tc=Math.cos(tgt.f), ts=Math.sin(tgt.f), px=J[7]-tc*0.25-q.x, pz=J[9]-ts*0.25-q.z, py=J[8]-(y+0.05), fw=px*c+pz*s;   /* (his chest on the rider's back: the lean that puts it there, braced in the legs) */
      const w=sst(q.t-0.1,q.t+0.3,T); lean=lerp(lean,clamp(Math.atan2(fw,Math.max(0.2,py)),-0.30,0.55),w); }
    for(let f=0;f<2;f++){ const sg=f?1:-1, hx=q.x-s*0.095*sg, hz=q.z+c*0.095*sg, dx=C[30+f*3]-hx, dz=C[32+f*3]-hz, top=C[31+f*3]+0.03+Math.sqrt(Math.max(0.05,0.868*0.868-dx*dx-dz*dz)), q2=(top-y)/0.012; y=q2>30?y:q2<-30?top:y-0.012*Math.log(1+Math.exp(-q2)); }
    C[0]=q.x; C[1]=y; C[2]=q.z; tilt(C,3,h+twist,lean*0.5,0); tilt(C,6,h-twist*0.8,lean,0);
    /* the head: at the man he is after (the one between them: at one, then the other) */
    headOf((tgt||M[Math.sin(T*0.9+j)>0?0:1]).Js,OH);
    const hx=OH[0]-q.x, hz=OH[2]-q.z, lk=clamp(wrap(Math.atan2(hz,hx)-(h-twist*0.8)),-1.0,1.0), pitch=clamp(Math.atan2(OH[1]-(y+0.72),Math.hypot(hx,hz)),-0.5,0.5);
    tilt(C,9,h-twist*0.8+lk,0.08-pitch*0.8+(act==="pull"?0.10:0),0);
    /* the arms: elbows bent and swinging against the legs at a run, hanging when he stands; then on the man */
    shoulders();
    for(let a=0;a<2;a++){ const hs=a?1:-1, sw=Math.sin(q.ph2*TAU+(a?0:PI))*mv;
      cPt(0.08+(0.16+0.12*runK)*sw,lerp(-0.31,-0.08+0.08*runK,Math.max(mv*0.6,runK))+0.06*Math.abs(sw)*runK,hs*0.235,TG);   /* (standing: the hand by his thigh, the elbow a little bent, never locked) */ cDir(-0.5,-1,hs*0.3,A3); cDir(0.3,lerp(-1,0.3,runK),-hs*0.2,GD);
      setArm(q,a,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); }
    const PN=q.PN, PG=q.PG, PW=q.PW; PW[0]=PW[1]=0;   /* (per hand: what the palm is on, how far the hand closes round it, how much) */
    if(tgt&&(act==="ready"||grip)){ const J=tgt.Js, w=sst(q.t-0.35,q.t+0.05,T)*(act==="ready"?0.5:1);
      for(let a=0;a<2;a++){ const hs=a?1:-1, p=a*3; let g=0.8; cDir(0.2,0,-hs,GD);
        if(act==="lead"&&a===1){ chestPt(J,-0.12,-0.06,0.08,TG); rot(J,10,1,0,0,VV,0); PN[p]=VV[0]; PN[p+1]=VV[1]; PN[p+2]=VV[2]; g=0.12; }   /* (a flat hand on his back) */
        else if(act==="hold"&&a===1||act==="lead"&&a===0){ /* (his upper arm, from behind: the palm on the back of it, the fingers round the outside) */
          const e=a?27:18; chestPt(J,0,0.23,0.215*hs,SP); const ax=(SP[0]+J[e])/2, ay=(SP[1]+J[e+1])/2, az=(SP[2]+J[e+2])/2; rot(J,10,-0.065,-0.01,0.02*hs,VV,0);
          TG[0]=ax+VV[0]; TG[1]=ay+VV[1]; TG[2]=az+VV[2]; PN[p]=-VV[0]; PN[p+1]=-VV[1]; PN[p+2]=-VV[2]; rot(J,10,0.75,-0.1,0.65*hs,GD,0); g=0.85; }
        else if(act==="hold"){ chestPt(J,-0.085,0.295,0.17*hs,TG); rot(J,10,0.94,-0.34,0,GD,0); rot(J,10,0.25,-0.97,0,VV,0); PN[p]=VV[0]; PN[p+1]=VV[1]; PN[p+2]=VV[2]; g=0.7; }   /* (his other shoulder, the hand over the top of it) */
        else { chestPt(J,0.13,act==="pull"?0.12:0.08,0.06*hs,TG); PN[p]=J[7]-TG[0]; PN[p+1]=J[8]-TG[1]; PN[p+2]=J[9]-TG[2]; }   /* (both arms round his chest, the hands locked in front of it, the palms on it) */
        cDir(-0.1,-0.4,hs,A3); mixArm(q,a,w,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]); PW[a]=w; PG[a]=g; } }
    if(act==="block"){ const bw=sst(q.t-0.2,q.t+0.3,T), BJ=M[q.tk!=null?q.tk:0].Js; for(let a=0;a<2;a++){ const hs=a?1:-1;
        /* both palms flat on the chest of the man he holds back, the elbows bent, leaning into him; out of reach: palms out to him ("easy, easy") */
        const tx=q.x-BJ[7], tz=q.z-BJ[9], tl=Math.hypot(tx,tz)||1; TG[0]=BJ[7]+tx/tl*0.13+(-tz/tl)*hs*0.11; TG[1]=BJ[8]+0.10+0.03*a; TG[2]=BJ[9]+tz/tl*0.13+(tx/tl)*hs*0.11;
        const rw=sst(0.78,0.58,Math.hypot(TG[0]-SH[a][0],TG[1]-SH[a][1],TG[2]-SH[a][2])); cPt(0.34,0.14,hs*0.17,SP); TG[0]=lerp(SP[0],TG[0],rw); TG[1]=lerp(SP[1],TG[1],rw); TG[2]=lerp(SP[2],TG[2],rw);
        cDir(-0.3,-0.7,hs*0.75,A3); cDir(0.2,0.95,hs*0.1,GD); mixArm(q,a,bw,TG[0],TG[1],TG[2],A3[0],A3[1],A3[2],GD[0],GD[1],GD[2]);
        const p=a*3; PN[p]=BJ[7]-TG[0]; PN[p+1]=BJ[8]-TG[1]; PN[p+2]=BJ[9]-TG[2]; PW[a]=bw; PG[a]=0.10; } }
    for(let a=0;a<2;a++){ const o=12+a*3; C[o]=q.W[a][0]; C[o+1]=q.W[a][1]; C[o+2]=q.W[a][2]; C[18+a*3]=q.E[a][0]; C[19+a*3]=q.E[a][1]; C[20+a*3]=q.E[a][2]; C[24+a*3]=q.H[a][0]; C[25+a*3]=q.H[a][1]; C[26+a*3]=q.H[a][2]; }
    body(q.P,q.J,T);
    /* the hands, for the look (r3d-brawl-look.js): the way each palm faces (to his leg; to what it is on) and how far each hand is closed (loose fists at a run) */
    for(let a=0;a<2;a++){ const hs=a?1:-1, o=a*4, w=PW[a], p=a*3; cDir(0,0,-hs,SP); let x=SP[0], y=SP[1], z=SP[2];
      if(w>0){ const l=Math.hypot(PN[p],PN[p+1],PN[p+2])||1; x=lerp(x,PN[p]/l,w); y=lerp(y,PN[p+1]/l,w); z=lerp(z,PN[p+2]/l,w); }
      q.HP[o]=x; q.HP[o+1]=y; q.HP[o+2]=z; q.HP[o+3]=lerp(lerp(0.30,0.58,runK*mv),PG[a],w); } }

  /* ---------------- the bikes: down on their sides (or on their stands in the pits) ---------------- */
  function bikeMat(B){ const e=B.m, h=B.h, c=Math.cos(h), s=Math.sin(h), cr=Math.cos(B.roll), sr=Math.sin(B.roll);
    e[0]=c; e[1]=0; e[2]=s; e[3]=0; e[4]=(-s)*sr; e[5]=cr; e[6]=c*sr; e[7]=0; e[8]=(-s)*cr; e[9]=-sr; e[10]=c*cr; e[11]=0; e[12]=B.x; e[13]=B.y; e[14]=B.z; e[15]=1; }
  function bikeStep(m,k){ const B=m.bike, u=T-S.drop[k], rl=S.rollEnd; let roll=0; if(u>0){ const a=sst(0,0.55,u); roll=rl*a+(u>0.55?0.05*Math.exp(-(u-0.55)*7)*Math.sin((u-0.55)*17):0); }
    const sl=S.place==="exit"?sst(-S.pre,-S.pre+1.1,T):sst(0,1.1,T); B.x=m.b0x+(m.sx0-m.b0x)*sl; B.z=m.b0z+(m.sz0-m.b0z)*sl; B.roll=roll; B.y=gyOf(B.x,B.z)+0.02; bikeMat(B); }

  /* ---------------- a place to have it out (race3d.js fgOk asks): in a stadium 5 m inside the wall's round (room for the camera), and no dirt of a jump or a berm round it (the men would stand in it) ---------------- */
  function spotOk(px,pz,F,kind){
    if(F&&kind==="stadium"){ const cx=(F[0]+F[1])/2, cz=(F[2]+F[3])/2, rx=(F[1]-F[0])/2-7, rz=(F[3]-F[2])/2-7; if(rx<2||rz<2) return false; const dx=(px-cx)/rx, dz=(pz-cz)/rz; if(dx*dx*dx*dx+dz*dz*dz*dz>1) return false; }
    if(!dirtOf) return true; const g=gyOf(px,pz); if(!(g>-1e8)) return false; if(dirtOf(px,pz)>g+0.35) return false;
    let n=0; for(let k=0;k<4;k++){ const a=k*PI/2, y=dirtOf(px+Math.cos(a)*3.5,pz+Math.sin(a)*3.5); if(y<=g+0.45) n++; } return n>=3; }

  /* ---------------- the clock ---------------- */
  function frame(dt){ if(!on||!S) return; dt=Math.min(dt,0.1); if(dt>0) T+=dt; if(T>S.tEnd+TAIL){ finish(); return; }
    stepSec(dt); frameMan(M[0],M[1],0,dt); frameMan(M[1],M[0],1,dt);
    for(let k=0;k<2;k++){ const m=M[k]; bikeStep(m,k); const u=S.pre>0?sst(0,1.4,T+S.pre-(k?0.3:0)):sst(0.0,1.2,T-(k?0.25:0)); if(m.J0&&u<1) mixJ(m.J0,0,m.J,0,u,m.Js); else m.Js.set(m.J); }
    for(let j=0;j<SEC.length;j++){ const q=SEC[j]; if(q.on&&!q.hide&&T<=S.tEnd+TAIL) secPose(q,j,dt); } }
  /* (the scene runs TAIL s past the plan's end, the men still walking off; the security men with them till the last frame) */
  const TAIL=1.5;
  function finish(){ on=false; M[0].has=M[1].has=false; }
  function reset(){ on=false; S=null; T=0; M[0].has=M[1].has=false; }
  const MID={x:0,z:0,ux:0,uz:0,gate:null};
  const api={ begin:setup, frame, reset, sec, finish, v:2, spotOk, gy:gyOf,
    get on(){ return on; }, get T(){ return T; }, set T(v){ T=v; }, get scene(){ return S; }, has:i=>on&&S&&(M[0].has&&S.a===i||M[1].has&&S.b===i), who:i=>S?(S.a===i?0:S.b===i?1:-1):-1,
    joints:i=>S?(S.a===i?M[0].Js:S.b===i?M[1].Js:null):null, bike:i=>S?(S.a===i?M[0].bike.m:S.b===i?M[1].bike.m:null):null,
    plan:()=>S?S.plan:null, role:k=>S?role(k):k, tEnd:()=>S?S.tEnd:0, men:()=>M, secs:()=>SEC, walk:k=>S?(k===manOf(0)?S.eA:S.eB):0, led:t=>S?ledDist(t-S.plan.tWalk):0,   /* (walk: where man k is led off to, an angle; led: how far by time t) */
    mid:()=>{ if(!S) return null; MID.x=S.ox; MID.z=S.oz; MID.ux=S.ux; MID.uz=S.uz; MID.gate=S.gate||null; return MID; },   /* (one object, filled each call: nothing made per frame) */
    headOf:(k,out)=>headOf(M[k].Js,out), secN:SEC.length, secJ:j=>{ const q=SEC[j]; return S&&q&&q.on&&!q.hide&&q.posed&&T<=S.tEnd+TAIL?q.J:null; }, secHand:j=>{ const q=SEC[j]; return S&&q&&q.on&&!q.hide&&q.posed&&T<=S.tEnd+TAIL?q.HP:null; }, secOwn:false };
  /* the camera of the fight (r3d-brawl-cam.js; r3d-cams.js rigFight hands it the frame) */
  const CAM=createBrawlCam(api); api.camRig=CAM.rig; api.camState=CAM.state;
  return api;
}

/* (moved here from the first version of the fight, r3d-fight.js, 2026-12-28: race3d.js finds the place of a fight and puts a man on his bike into the world with these) */
/* a place for the scene off every lane: the nearest point to (x, z) that is 3.5 m outside every lane and level (ground = props.ground.exact: {y, in}; in > 0 inside a lane); ok(x, z) adds the tests of the place (floor, props, people). Returns out {x, z} or null */
export function findSpot(ground,x,z,ok,out,rmax){
  for(let r=0;r<=(rmax||52);r+=r<8?2:4){ const n=r===0?1:Math.max(8,Math.round(r*0.9)); for(let k=0;k<n;k++){ const a=k/n*TAU+r*0.7, px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r; let g=ground(px,pz); if(g.in>-3.5) continue; const y=g.y; let bad=false;
      for(let q=0;q<4&&!bad;q++){ g=ground(px+(q===0?1.6:q===1?-1.6:0),pz+(q===2?1.6:q===3?-1.6:0)); if(g.in>-2.4||Math.abs(g.y-y)>0.45) bad=true; }
      if(bad||(ok&&!ok(px,pz))) continue; out.x=px; out.z=pz; return out; } }
  return null; }

/* the drawn joints of a man on his bike (jointsOf: in the bike's frame) -> the world, by the bike's matrix e (16, column-major). out may be J itself */
const QM=new Float64Array(4);
export function toWorld(J,e,out){
  const t=e[0]+e[5]+e[10]; let x,y,z,w;
  if(t>0){ const s=Math.sqrt(t+1)*2; w=s/4; x=(e[6]-e[9])/s; y=(e[8]-e[2])/s; z=(e[1]-e[4])/s; }
  else if(e[0]>e[5]&&e[0]>e[10]){ const s=Math.sqrt(1+e[0]-e[5]-e[10])*2; w=(e[6]-e[9])/s; x=s/4; y=(e[1]+e[4])/s; z=(e[8]+e[2])/s; }
  else if(e[5]>e[10]){ const s=Math.sqrt(1+e[5]-e[0]-e[10])*2; w=(e[8]-e[2])/s; x=(e[1]+e[4])/s; y=s/4; z=(e[6]+e[9])/s; }
  else { const s=Math.sqrt(1+e[10]-e[0]-e[5])*2; w=(e[1]-e[4])/s; x=(e[8]+e[2])/s; y=(e[6]+e[9])/s; z=s/4; }
  QM[0]=x; QM[1]=y; QM[2]=z; QM[3]=w;
  const P=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2]; out[k]=e[0]*a+e[4]*b+e[8]*c+e[12]; out[k+1]=e[1]*a+e[5]*b+e[9]*c+e[13]; out[k+2]=e[2]*a+e[6]*b+e[10]*c+e[14]; };
  const D=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2]; out[k]=e[0]*a+e[4]*b+e[8]*c; out[k+1]=e[1]*a+e[5]*b+e[9]*c; out[k+2]=e[2]*a+e[6]*b+e[10]*c; };
  const Q=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2], d=J[k+3]; out[k]=QM[3]*a+QM[0]*d+QM[1]*c-QM[2]*b; out[k+1]=QM[3]*b+QM[1]*d+QM[2]*a-QM[0]*c; out[k+2]=QM[3]*c+QM[2]*d+QM[0]*b-QM[1]*a; out[k+3]=QM[3]*d-QM[0]*a-QM[1]*b-QM[2]*c; };
  P(0); Q(3); P(7); Q(10); Q(14);
  for(let s=0;s<2;s++){ const a=18+s*9; P(a); P(a+3); D(a+6); }
  for(let s=0;s<2;s++){ const l=36+s*10; P(l); P(l+3); Q(l+6); }
  return out; }
