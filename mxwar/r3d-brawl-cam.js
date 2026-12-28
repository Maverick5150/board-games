/* MOTOCROSS WAR 3D - THE FIST FIGHT's camera, second version (2026-12-27; the brief: "hand-held height 1.4 m, about 4 m away, the men fill 80% of the picture's height, calm"). VIEW ONLY.
   ONE PERSON WITH A CAMERA: the eye is 1.4 m over the dirt where he stands, about 4 m from the two men, the lens never zooms (31 degrees high: a grown man is 80% of the picture at 4 m). He stands off the line between
   them, a little behind the shoulder of one, so the heads are seen from the side and from behind; when they circle he walks round with them (never faster than a man walks, never across the line between
   them), when they are dragged apart he steps back until both are in, and when they are led off he stays and lets them go. When a jump, a berm or a slab stands between him and the two he walks round it;
   only if that is far there is a cut. His hands move the picture a little all the time (a few centimetres, a few tenths of a degree), more when he walks.
   r3d-cams.js rigFight() hands the frame to rig() (the brawl's camRig) with X = {sees, floor, asp}: the cameras' own sight test and dirt. Nothing is allocated per frame. */
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
/* a lying bike is the line between its wheels' ends (the axles 0.74 m either side of its middle, the wheels round them): how near a point and a sight line come to it */
const BL=1.25, NP=[0,0];
function nearSeg(px,pz,ax,az,bx,bz){ const vx=bx-ax, vz=bz-az, L=vx*vx+vz*vz||1e-9; let u=((px-ax)*vx+(pz-az)*vz)/L; u=u<0?0:u>1?1:u; NP[0]=ax+u*vx; NP[1]=az+u*vz; return Math.hypot(px-NP[0],pz-NP[1]); }
const crs=(ax,az,bx,bz,cx,cz)=>(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
/* how far out along his line (ca, sa) from the middle he must stand for a man at (rx, rz) from it to be r away */
function away(need,rx,rz,ca,sa,r){ const ur=ca*rx+sa*rz, q=r*r-rx*rx-rz*rz+ur*ur; return q>0?Math.max(need,ur+Math.sqrt(q)):need; }
function segSeg(a,b,c,d,e,f,g,h){ if(crs(a,b,c,d,e,f)*crs(a,b,c,d,g,h)<0&&crs(e,f,g,h,a,b)*crs(e,f,g,h,c,d)<0) return 0; return Math.min(nearSeg(a,b,e,f,g,h),nearSeg(c,d,e,f,g,h),nearSeg(e,f,a,b,c,d),nearSeg(g,h,a,b,c,d)); }
const FOV=31, EYE=1.4, NEAR=4.0, WALK=1.5, TURN=0.32;

export function createBrawlCam(F){
  const O={ok:false,S:null,x:0,z:0,vx:0,vz:0,y:0,tx:0,ty:0,tz:0,ux:1,uz:0,az:0,want:0,d:NEAR,dw:NEAR,chk:0,bad:0,hid:0,hold:-1,t:0,n:0,cut:-9};
  const HA=new Float64Array(3), HB=new Float64Array(3), PA={x:0,y:0,z:0}, PB={x:0,y:0,z:0}, QA={x:0,y:0,z:0}, QB={x:0,y:0,z:0}, PE={x:0,y:0,z:0}, BEST={a:0,d:0,s:0};
  /* the ground he stands on (a hole: no lower than half a metre under the men) and whether it is a place for him: inside a stadium's wall, not up on a jump */
  const eyeY=(X,x,z,gy)=>Math.max(F.gy(x,z),gy-0.5)+EYE;
  function inside(X,x,z){ const R=X.rect(); if(!R) return true; const cx=(R[0]+R[1])/2, cz=(R[2]+R[3])/2, rx=(R[1]-R[0])/2-2.4, rz=(R[3]-R[2])/2-2.4, dx=(x-cx)/rx, dz=(z-cz)/rz; return dx*dx*dx*dx+dz*dz*dz*dz<=1; }
  /* can a man at (x, z) see both, heads and bodies? */
  function clear(X,x,z,gy){ const g=F.gy(x,z); if(!(g>-1e8)||g>gy+1.3||X.floor(x,z)>g+0.5||!inside(X,x,z)) return false;
    /* the two bikes: he does not stand at one, and none lies across his view of a man (behind the men they are welcome in the picture) */
    const M=F.men(); for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, ax=b.x-c, az=b.z-s, bx=b.x+c, bz=b.z+s; if(nearSeg(x,z,ax,az,bx,bz)<1.6) return false;
      for(let j=0;j<2;j++){ const ex=x+(M[j].x-x)*0.85, ez=z+(M[j].z-z)*0.85; if(segSeg(x,z,ex,ez,ax,az,bx,bz)<0.55) return false; } }
    PE.x=x; PE.z=z; PE.y=eyeY(X,x,z,gy); return X.sees(PE,PA,0.12)&&X.sees(PE,PB,0.12)&&X.sees(PE,QA,0.2)&&X.sees(PE,QB,0.2); }
  /* the best place round them: as near the angle he wants and the 4 m as can be, on the ground of the men */
  function search(X,cx,cz,gy,goal,d0,far){ let ok=false; BEST.s=1e9;
    for(let i=0;i<3;i++){ const d=d0+i*1.1; for(let q=0;q<(far?16:7);q++){ const da=(q&1?1:-1)*Math.ceil(q/2)*0.39, a=goal+da, x=cx+Math.cos(a)*d, z=cz+Math.sin(a)*d, sc=Math.abs(da)+0.55*(d-d0)+1.2*Math.abs(F.gy(x,z)-gy);
      if(sc>=BEST.s||!clear(X,x,z,gy)) continue; BEST.s=sc; BEST.a=a; BEST.d=d; ok=true; } } return ok; }
  function rig(dt,snap,E,T,RG,X){
    const M=F.men(), P=F.plan(), S=F.scene; if(!P||!S) return false; const t=F.T; if(dt<0) dt=0; O.t=t; let cutNow=false;
    F.headOf(0,HA); F.headOf(1,HB); PA.x=HA[0]; PA.y=HA[1]-0.10; PA.z=HA[2]; PB.x=HB[0]; PB.y=HB[1]-0.10; PB.z=HB[2]; QA.x=M[0].x; QA.y=M[0].y+0.30; QA.z=M[0].z; QB.x=M[1].x; QB.y=M[1].y+0.30; QB.z=M[1].z;
    /* the two men: their middle, the line between them (kept while they are on top of each other), how far apart */
    const ax=(M[0].x+HA[0])/2, az=(M[0].z+HA[2])/2, bx=(M[1].x+HB[0])/2, bz=(M[1].z+HB[2])/2; let ux=bx-ax, uz=bz-az; const gap=Math.hypot(ux,uz);
    if(O.S!==S){ O.S=S; O.ok=false; O.d=O.dw=NEAR; O.hold=-1; O.cut=-9; if(gap>1e-3){ O.ux=ux/gap; O.uz=uz/gap; } }
    if(gap>0.45){ ux/=gap; uz/=gap; const k=sst(0.45,0.9,gap); O.ux+=(ux-O.ux)*k; O.uz+=(uz-O.uz)*k; const l=Math.hypot(O.ux,O.uz)||1; O.ux/=l; O.uz/=l; }
    ux=O.ux; uz=O.uz;
    const led=t>P.tWalk+1.2, cx=(ax+bx)/2, cz=(az+bz)/2, gy=F.gy(cx,cz);
    /* how far he stands: 4 m, more when they are far apart (both in, with room either side); the picture's width from its height and the screen */
    const asp=clamp(X.asp(),0.4,3), hv=Math.tan(FOV*PI/360), hh=hv*asp, side=Math.abs(Math.sin(O.az-Math.atan2(uz,ux)));
    const span=gap*Math.max(0.35,side)+0.9; O.dw=Math.max(O.dw,NEAR); let need=Math.max(O.dw,(span/2+0.35)/hh,1.06/hv);
    /* a man who comes at him (dragged, staggering): he gives way, 3.3 m from a fighter, 2.6 m from a security man */
    { const ca=Math.cos(O.az), sa=Math.sin(O.az); for(let k=0;k<2;k++) need=away(need,M[k].x-cx,M[k].z-cz,ca,sa,3.3);
      if(F.secJ) for(let j=0;j<3;j++){ const J=F.secJ(j); if(J) need=away(need,J[0]-cx,J[2]-cz,ca,sa,2.6); } need=Math.min(need,10); }
    if(!led) O.d+=(need-O.d)*Math.min(1,dt*(need>O.d?1.6:0.5));
    /* where he wants to be: off the line, a third of the way round behind one man's shoulder, on the side he is on now */
    const base=Math.atan2(uz,ux), sd=O.ok?(wrap(O.az-base)>0?1:-1):((P.seed*13.7)%1<0.5?1:-1), back=(Math.floor(P.seed*977)%2?1:-1);
    const s0=P.sec&&P.sec.length?P.sec[0].t:P.tSep;   /* (when the security comes, side on: the men who pull stand behind each fighter, on the line, left and right in the picture) */
    let goal=base+sd*PI/2+back*sd*0.42*(1-sst(s0-2.5,s0-0.5,t)); if(O.hold>t) goal=O.want;
    if(!O.ok||snap&&!clear(X,O.x,O.z,gy)){
      /* the first frame of the fight (or a cut that finds him blocked): the best place round them */
      let a=goal, d=O.d; if(search(X,cx,cz,gy,goal,O.d,true)){ a=BEST.a; d=BEST.d; }
      O.az=a; O.dw=d; O.d=Math.max(O.d,d); O.x=cx+Math.cos(a)*O.d; O.z=cz+Math.sin(a)*O.d; O.vx=O.vz=0; O.y=eyeY(X,O.x,O.z,gy); O.tx=cx; O.tz=cz; O.ty=gy+0.95; O.ok=true; O.bad=0; O.chk=0.25; O.n++; O.cut=t; O.hold=t+2; O.want=a; snap=true; }
    else if(!led){
      /* he walks round them slowly toward where he wants to be */
      O.az+=clamp(wrap(goal-O.az),-TURN*dt,TURN*dt);
      /* one man stands in front of the other (he looks along the line between them, as after they got up facing a new way): more than half a second of it and a long way round: a cut to the side */
      const pa=Math.atan2(O.z-cz,O.x-cx); O.hid=gap>0.5&&Math.abs(Math.sin(pa-base))<0.42?O.hid+dt:0;
      if(O.hid>0.6&&t-O.cut>2.5&&Math.abs(wrap(goal-pa))>0.8&&search(X,cx,cz,gy,goal,NEAR,false)){ O.az=O.want=BEST.a; O.dw=BEST.d; O.d=Math.max(NEAR,BEST.d); O.x=cx+Math.cos(O.az)*O.d; O.z=cz+Math.sin(O.az)*O.d; O.y=eyeY(X,O.x,O.z,gy); O.vx=O.vz=0;
        O.hid=0; O.hold=t+2; O.cut=t; O.n++; snap=true; cutNow=true; }
      /* four times a second: is something between him and them? half a second blocked: the best place round them from here (walk there; a cut if it is far) */
      O.chk-=dt; if(O.chk<=0){ O.chk=0.25; if(clear(X,O.x,O.z,gy)){ O.bad=0; if(O.dw>NEAR&&clear(X,cx+Math.cos(O.az)*NEAR,cz+Math.sin(O.az)*NEAR,gy)) O.dw=NEAR; } else O.bad+=0.25;
        if(O.bad>0.5){ O.bad=0; if(search(X,cx,cz,gy,O.az,NEAR,true)){ O.want=BEST.a; O.dw=BEST.d; O.hold=t+3.5;
          if((Math.abs(wrap(BEST.a-O.az))>1.0||BEST.d>O.d+1.5)&&t-O.cut>3){ O.az=BEST.a; O.d=Math.max(O.d,BEST.d); O.x=cx+Math.cos(O.az)*O.d; O.z=cz+Math.sin(O.az)*O.d; O.y=eyeY(X,O.x,O.z,gy); O.vx=O.vz=0; O.cut=t; O.n++; snap=true; cutNow=true; } } } } }
    /* his feet: a damped walk to the spot (never faster than a man walks); led off: he stays */
    if(!snap&&dt>0){ let px=led?O.x:cx+Math.cos(O.az)*O.d, pz=led?O.z:cz+Math.sin(O.az)*O.d; const w=1.8, e=Math.exp(-w*dt);
      /* (he never steps within 2 m of a bike: a step back that would end there goes round it) */
      if(!led) for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, dl=nearSeg(px,pz,b.x-c,b.z-s,b.x+c,b.z+s); if(dl<2.0&&dl>1e-4){ const nx=NP[0], nz=NP[1]; px=nx+(px-nx)/dl*2.0; pz=nz+(pz-nz)/dl*2.0; } }
      let nx=px+(O.x-px+(O.vx+w*(O.x-px))*dt)*e, nz=pz+(O.z-pz+(O.vz+w*(O.z-pz))*dt)*e, vx=(nx-O.x)/dt, vz=(nz-O.z)/dt; const sp=Math.hypot(vx,vz); if(sp>WALK){ vx*=WALK/sp; vz*=WALK/sp; nx=O.x+vx*dt; nz=O.z+vz*dt; }
      O.vx=vx; O.vz=vz; O.x=nx; O.z=nz; O.y+=(eyeY(X,O.x,O.z,gy)-O.y)*Math.min(1,dt*4); }
    /* what he looks at: the middle of the two, at the middle of a man's height (lower when they are on the ground); led off: the man who started it, as he goes */
    let lx=cx, lz=cz; if(led){ const k=S.st===1?1:0, m=M[k], u=sst(P.tWalk+1.2,P.tWalk+4,t); lx+=(m.x-lx)*u*0.6; lz+=(m.z-lz)*u*0.6; }
    const top=Math.max(HA[1],HB[1])-gy, ly=gy+clamp(0.5*(top+0.14)-0.02,0.42,0.95);
    if(snap){ O.tx=lx; O.ty=ly; O.tz=lz; } else { const k=Math.min(1,dt*3.2); O.tx+=(lx-O.tx)*k; O.tz+=(lz-O.tz)*k; O.ty+=(ly-O.ty)*Math.min(1,dt*2.2); }
    /* his hands: a slow small drift, a step's bob when he walks */
    const wk=clamp(Math.hypot(O.vx,O.vz)/1.2,0,1), hx=0.018*Math.sin(t*0.73+O.n)+0.010*Math.sin(t*1.9), hy=0.014*Math.sin(t*0.61+1.3)+0.008*Math.sin(t*2.3)+0.012*wk*Math.sin(t*11.0), hz=0.018*Math.sin(t*0.67+2.1)+0.010*Math.sin(t*1.7);
    E.set(O.x+hx,O.y+hy,O.z+hz); T.set(O.tx+0.6*hz+0.012*Math.sin(t*0.9),O.ty+0.6*hy,O.tz-0.6*hx+0.012*Math.cos(t*0.8));
    RG.fov=FOV; RG.roll=0.006*Math.sin(t*0.53)+0.004*Math.sin(t*1.4)+0.004*wk*Math.sin(t*5.5); RG.near=0.25; RG.clr=0.5; RG.follow=false; return cutNow; }
  return { rig, state:()=>({x:O.x,y:O.y,z:O.z,tx:O.tx,ty:O.ty,tz:O.tz,d:O.d,n:O.n}), pos:()=>O.ok&&O.S===F.scene?O:null };   /* (pos: where the operator stands now, for r3d-brawl.js; no copy) */
}
