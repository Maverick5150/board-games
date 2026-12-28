/* MOTOCROSS WAR 3D - THE FIST FIGHT's camera, second version (2026-12-27; the brief: "hand-held height 1.4 m, about 4 m away, the men fill 80% of the picture's height, calm"). VIEW ONLY.
   ONE PERSON WITH A CAMERA: the eye is 1.4 m over the dirt where he stands, about 4 m from the two men, the lens never zooms (31 degrees high: a grown man is 80% of the picture at 4 m). He stands off the line between
   them, a little behind the shoulder of one, so the heads are seen from the side and from behind; when they circle he walks round with them (never faster than a man walks, never across the line between
   them), when they are dragged apart he steps back until both are in, and when they are led off he goes with one of them (the one who walks away from him on a way clear of the bikes): beside and a
   little behind him and the man who leads him, about 4 m off, at a walk, the other two walk out of the picture; no bike ever stands close in front of his lens. When a jump, a berm or a slab stands between him and the two he walks round it;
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
const FOV=31, EYE=1.4, NEAR=4.5, WALK=1.5, TURN=0.32, DF=4.8;   /* (the lead, 2026-12-28: in the blows the men fill 60 to 75% of the picture's height, the lens at shoulder height, never a head cut off) */

export function createBrawlCam(F){
  const O={base:0,gp:0,ok:false,S:null,x:0,z:0,vx:0,vz:0,y:0,tx:0,ty:0,tz:0,ux:1,uz:0,az:0,want:0,d:NEAR,dw:NEAR,chk:0,bad:0,hid:0,hold:-1,t:0,n:0,cut:-9, fk:-1,fs:-1,fsd:1,fra:0,frT:-9,fd:DF,fbad:0,ft0:0,la:0,lok:false};
  const HA=new Float64Array(3), HB=new Float64Array(3), HF=new Float64Array(3), PA={x:0,y:0,z:0}, PB={x:0,y:0,z:0}, QA={x:0,y:0,z:0}, QB={x:0,y:0,z:0}, PF={x:0,y:0,z:0}, QF={x:0,y:0,z:0}, PE={x:0,y:0,z:0}, BEST={a:0,d:0,s:0};
  let HH=0.55, GD=0, GH=0;   /* (the picture's half width over its depth; how far they are on the ground, 0 .. 1) */
  /* the ground he stands on (a hole: no lower than half a metre under the men) and whether it is a place for him: inside a stadium's wall, not up on a jump */
  const eyeY=(X,x,z,gy)=>Math.max(F.gy(x,z),gy-0.5)+EYE-0.25*GD;   /* (on the ground he bends his knees a little) */
  function inside(X,x,z){ const R=X.rect(); if(!R) return true; const cx=(R[0]+R[1])/2, cz=(R[2]+R[3])/2, rx=(R[1]-R[0])/2-2.4, rz=(R[3]-R[2])/2-2.4, dx=(x-cx)/rx, dz=(z-cz)/rz; return dx*dx*dx*dx+dz*dz*dz*dz<=1; }
  /* is a bike close in front of the lens, looking from (x, z) toward (tx, tz): inside the picture's width (and a little more), nearer than dmax? */
  function front(x,z,tx,tz,dmax){ const M=F.men(), wx=tx-x, wz=tz-z, dist=Math.hypot(wx,wz)||1e-6, vx=wx/dist, vz=wz/dist;
    for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL;
      for(let i=0;i<5;i++){ const u=i*0.5-1, px=b.x+c*u-x, pz=b.z+s*u-z, dd=px*vx+pz*vz; if(dd>0.2&&dd<dmax&&Math.abs(px*vz-pz*vx)<dd*HH*1.15+0.45) return true; } }
    return false; }
  /* after a step: he walks round a bike, never over it, and all of it at a walk (wl) from where he was (ox, oz) */
  function round(dt,wl,ox,oz,ppl){ const M=F.men();
    for(let q=0;q<2;q++){ const b=M[q].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, dl=nearSeg(O.x,O.z,b.x-c,b.z-s,b.x+c,b.z+s); if(dl<1.6&&dl>1e-4){ const mv=Math.min(1.6-dl,0.8*dt)/dl; O.x+=(O.x-NP[0])*mv; O.z+=(O.z-NP[1])*mv; } }
    /* (led off: round the other men too, never nearer than 1.3 m) */
    if(ppl) for(let j=-1;j<F.secN;j++){ let qx, qz; if(j<0){ const o=M[1-O.fk]; qx=o.x; qz=o.z; } else { const J=j===O.fs?null:F.secJ(j); if(!J) continue; qx=J[0]; qz=J[2]; }
      const dx=O.x-qx, dz=O.z-qz, dl=Math.hypot(dx,dz); if(dl<1.3&&dl>1e-4){ const mv=Math.min(1.3-dl,0.8*dt)/dl; O.x+=dx*mv; O.z+=dz*mv; } }
    let vx=(O.x-ox)/dt, vz=(O.z-oz)/dt; const sp=Math.hypot(vx,vz); if(sp>wl){ vx*=wl/sp; vz*=wl/sp; O.x=ox+vx*dt; O.z=oz+vz*dt; } O.vx=vx; O.vz=vz; }
  /* can he walk from where he stands to (x, z) without passing a bike (no nearer to one than he is now, or than 1.2 m)? */
  function wayOK(x,z){ const M=F.men(); for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, ax=b.x-c, az=b.z-s, bx=b.x+c, bz=b.z+s;
      if(segSeg(O.x,O.z,x,z,ax,az,bx,bz)<Math.min(1.2,nearSeg(O.x,O.z,ax,az,bx,bz)-0.05)) return false; } return true; }
  /* can a man at (x, z) see both, heads and bodies? */
  function clear(X,x,z,gy){ const g=F.gy(x,z); if(!(g>-1e8)||g>gy+1.3||X.floor(x,z)>g+0.5||!inside(X,x,z)) return false;
    /* the two bikes: he does not stand at one, and none lies across his view of a man (behind the men they are welcome in the picture) */
    const M=F.men(); for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, ax=b.x-c, az=b.z-s, bx=b.x+c, bz=b.z+s; if(nearSeg(x,z,ax,az,bx,bz)<1.6) return false;
      for(let j=0;j<2;j++){ const ex=x+(M[j].x-x)*0.85, ez=z+(M[j].z-z)*0.85; if(segSeg(x,z,ex,ez,ax,az,bx,bz)<0.55) return false; } }
    /* (nor close in front of the lens at the side of the picture) */
    if(front(x,z,(M[0].x+M[1].x)/2,(M[0].z+M[1].z)/2,Math.min(3.8,Math.min(Math.hypot(M[0].x-x,M[0].z-z),Math.hypot(M[1].x-x,M[1].z-z))-0.8))) return false;
    PE.x=x; PE.z=z; PE.y=eyeY(X,x,z,gy); return X.sees(PE,PA,0.12)&&X.sees(PE,PB,0.12)&&X.sees(PE,QA,0.2)&&X.sees(PE,QB,0.2); }
  /* the best place round them: as near the angle he wants and the 4 m as can be, on the ground of the men */
  function search(X,cx,cz,gy,goal,d0,far,way){ let ok=false; BEST.s=1e9;
    for(let i=0;i<3;i++){ const d=d0+i*1.1; for(let q=0;q<(far?16:7);q++){ const da=(q&1?1:-1)*Math.ceil(q/2)*0.39, a=goal+da, x=cx+Math.cos(a)*d, z=cz+Math.sin(a)*d, sc=Math.abs(da)+0.55*(d-d0)+1.2*Math.abs(F.gy(x,z)-gy)+(O.gp>0.6?4.0*Math.max(0,0.75-Math.abs(Math.sin(a-O.base))):0);   /* (never along their line when they are apart: one man hides the other; a walk a quarter of the way round costs less) */
      if(sc>=BEST.s||way&&!wayOK(x,z)||!clear(X,x,z,gy)) continue; BEST.s=sc; BEST.a=a; BEST.d=d; ok=true; } } return ok; }
  /* his feet: a damped walk to the spot (never faster than a man walks); what he looks at: a short lag behind the point */
  function step(dt,px,pz,X,gy,wl,wk){ const w=wk||1.8, e=Math.exp(-w*dt), W=wl||WALK;
    let nx=px+(O.x-px+(O.vx+w*(O.x-px))*dt)*e, nz=pz+(O.z-pz+(O.vz+w*(O.z-pz))*dt)*e, vx=(nx-O.x)/dt, vz=(nz-O.z)/dt; const sp=Math.hypot(vx,vz); if(sp>W){ vx*=W/sp; vz*=W/sp; nx=O.x+vx*dt; nz=O.z+vz*dt; }
    O.vx=vx; O.vz=vz; O.x=nx; O.z=nz; O.y+=(eyeY(X,O.x,O.z,gy)-O.y)*Math.min(1,dt*4); }
  function look(dt,snap,lx,ly,lz){ if(snap){ O.tx=lx; O.ty=ly; O.tz=lz; } else { const k=Math.min(1,dt*3.2); O.tx+=(lx-O.tx)*k; O.tz+=(lz-O.tz)*k; O.ty+=(ly-O.ty)*Math.min(1,dt*2.2); } }

  /* ---- led off: he goes with one of them ---- */
  /* can he see the man he goes with (at tx, tz, on the ground gy) from (x, z)? the ground and the stadium as above; no bike where he stands, across his view of him or close in front of the lens
     (at the side of the picture too); live: nobody else between him and them, the man who leads him not over him, and the cameras' sight test to the head and the hips (else to where the man will be) */
  function clearF(X,x,z,tx,tz,gy,live){ const g=F.gy(x,z); if(!(g>-1e8)||g>gy+1.3||X.floor(x,z)>g+0.5||!inside(X,x,z)) return false;
    const M=F.men(), wx=tx-x, wz=tz-z;
    for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL;
      if(nearSeg(x,z,b.x-c,b.z-s,b.x+c,b.z+s)<1.6||segSeg(x,z,x+wx*0.85,z+wz*0.85,b.x-c,b.z-s,b.x+c,b.z+s)<0.55) return false; }
    if(front(x,z,tx,tz,Math.min(3.8,Math.hypot(wx,wz)-0.8))) return false;
    if(live){ const o=M[1-O.fk], dn=Math.min(3.8,Math.hypot(wx,wz)-0.8); if(nearSeg(o.x,o.z,x,z,x+wx*0.92,z+wz*0.92)<0.45||close(x,z,wx,wz,o.x,o.z,dn)) return false;
      for(let j=0;j<F.secN;j++){ const J=F.secJ(j); if(!J) continue;
        if(j===O.fs){ if(nearSeg(J[7],J[9],x,z,x+wx*0.9,z+wz*0.9)<0.3) return false; continue; }   /* (the man who leads him: beside him in the picture, not over him) */
        if(nearSeg(J[0],J[2],x,z,x+wx*0.92,z+wz*0.92)<0.45||close(x,z,wx,wz,J[0],J[2],dn)) return false; } }
    else { PF.x=QF.x=tx; PF.z=QF.z=tz; PF.y=gy+1.55; QF.y=gy+1.05; }
    PE.x=x; PE.z=z; PE.y=eyeY(X,x,z,gy); return X.sees(PE,PF,0.12)&&X.sees(PE,QF,0.2); }
  /* is a man at (px, pz) close in front of the lens at (x, z), looking along (wx, wz): inside the picture's width, nearer than dmax? */
  /* is one of the other men close in front of the lens at (x, z), looking at (tx, tz)? */
  function crowd(x,z,tx,tz,s){ const M=F.men(), wx=tx-x, wz=tz-z, dn=Math.min(3.8,Math.hypot(wx,wz)-0.8), o=M[1-O.fk], ax=o.vx*(s||0), az=o.vz*(s||0); if(close(x,z,wx,wz,o.x+ax,o.z+az,dn)) return true;
    /* (s s ahead: the other man and the one who leads him walk on, the third stands where he is) */
    for(let j=0;j<F.secN;j++){ if(j===O.fs) continue; const J=F.secJ(j), lw=F.secs()[j].who>=0; if(J&&close(x,z,wx,wz,J[0]+(lw?ax:0),J[2]+(lw?az:0),dn)) return true; } return false; }
  function close(x,z,wx,wz,px,pz,dmax){ const l=Math.hypot(wx,wz)||1e-6, qx=px-x, qz=pz-z, dd=(qx*wx+qz*wz)/l; return dd>0.2&&dd<dmax&&Math.abs(qx*wz-qz*wx)/l<dd*HH*1.1+0.35; }
  /* a place for him (x, z) with the man at (tx, tz), the bikes only (cheap): not within 2 m of one, none across his view of him or close in front of the lens, and his way there from where he is not past one */
  function bikesOK(x,z,tx,tz,way){ const M=F.men(), wx=tx-x, wz=tz-z;
    for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, ax=b.x-c, az=b.z-s, bx=b.x+c, bz=b.z+s;
      if(nearSeg(x,z,ax,az,bx,bz)<2.0||segSeg(x,z,x+wx*0.85,z+wz*0.85,ax,az,bx,bz)<0.55||way&&segSeg(O.x,O.z,x,z,ax,az,bx,bz)<Math.min(1.2,nearSeg(O.x,O.z,ax,az,bx,bz)-0.05)) return false; }
    return !front(x,z,tx,tz,Math.min(3.8,Math.hypot(wx,wz)-0.8)); }
  /* the same for now and for a moment ahead (where their walk takes him and them in 1.8 s) */
  const AHEAD=1.8, okSoon=(x,z,tx,tz,vx,vz)=>bikesOK(x,z,tx,tz,true)&&bikesOK(x+vx*AHEAD,z+vz*AHEAD,tx+vx*AHEAD,tz+vz*AHEAD,false);
  /* where round them he goes: the angle from right behind them (signed: the side), the nearest to ra0 that is clear, about 4 m off or a little more; (ox, oz): where their walk takes them meanwhile */
  function findRA(X,cx,cz,gy,ra0,bh,fx,fz,ox,oz,vx,vz,way){ let ok=false; BEST.s=1e9;
    for(let i=0;i<2;i++){ const d=DF+i*1.2; for(let q=0;q<18;q++){ const ra=(q&1?-1:1)*(0.55+(q>>1)*0.25), a=bh+ra, x=cx+Math.cos(a)*d+ox, z=cz+Math.sin(a)*d+oz, sc=Math.abs(ra-ra0)+0.45*i+(Math.abs(ra)>1.9?0.5:0)+0.12*Math.hypot(x-O.x,z-O.z);   /* (nearest to where he looks from now, and to where he stands) */
      if(sc>=BEST.s||way&&(nearSeg(fx,fz,O.x,O.z,x,z)<2.5||nearSeg(fx+vx,fz+vz,O.x,O.z,x,z)<2.5)||!bikesOK(x,z,fx,fz,way)||!bikesOK(x+vx*AHEAD,z+vz*AHEAD,fx+vx*AHEAD,fz+vz*AHEAD,false)||!clearF(X,x,z,fx,fz,gy,true)||crowd(x+vx*AHEAD,z+vz*AHEAD,fx+vx*AHEAD,fz+vz*AHEAD,AHEAD)) continue; BEST.s=sc; BEST.a=ra; BEST.d=d; ok=true; } }
    return ok; }
  /* which of the two he goes with: the one who walks away from him rather than at him, whose way stays clear of the bikes, who has a man leading him (all else equal: the one who started it) */
  function pick(X,M,P,t){ let best=-1e9; const rem=1.25*Math.max(0.5,P.tEnd-t-0.4), SE=F.secs();
    for(let k=0;k<2;k++){ const m=M[k], e=F.walk(k), ce=Math.cos(e), se=Math.sin(e), dx=m.x-O.x, dz=m.z-O.z, dl=Math.hypot(dx,dz)||1, sd=wrap(Math.atan2(-dz,-dx)-e-PI)>0?1:-1, r=F.role(k);
      let sc=(ce*dx+se*dz)/dl+(r===0?0.15:0);
      for(let j=0;j<SE.length;j++) if(SE[j].on&&SE[j].who===r){ sc+=0.3; break; }
      for(let i=1;i<=3;i++){ const s=rem*i/3, px=m.x+ce*s, pz=m.z+se*s, b=e+PI+sd*1.2; if(!clearF(X,px+Math.cos(b)*DF,pz+Math.sin(b)*DF,px,pz,F.gy(px,pz),false)) sc-=0.5; }
      if(sc>best){ best=sc; O.fk=k; O.fsd=sd; } }
    O.fs=-1; const r=F.role(O.fk); for(let j=0;j<SE.length;j++) if(SE[j].on&&SE[j].who===r){ O.fs=j; break; }
    O.ft0=t; O.frT=-9; O.fbad=0; O.fd=DF; O.chk=0; O.lok=false; }
  function walkOff(dt,snap,X,t,M,P,cx,cz,gy){ let cutNow=false;
    if(O.fk<0) pick(X,M,P,t);
    const k=O.fk, m=M[k], e=F.walk(k), ce=Math.cos(e), se=Math.sin(e); F.headOf(k,HF);
    const fx=(m.x+HF[0])/2, fz=(m.z+HF[2])/2, J=O.fs>=0?F.secJ(O.fs):null, pcx=J?fx*0.7+J[0]*0.3:fx, pcz=J?fz*0.7+J[2]*0.3:fz, gyF=F.gy(fx,fz);
    PF.x=HF[0]; PF.y=HF[1]-0.10; PF.z=HF[2]; QF.x=m.x; QF.y=m.y+0.30; QF.z=m.z;
    const ffx=m.vx*1.1, ffz=m.vz*1.1, bh=e+PI, pb=Math.atan2(O.z-pcz,O.x-pcx), raN=wrap(pb-bh), ah=(F.led(t+AHEAD)-F.led(t))/AHEAD, avx=ce*ah, avz=se*ah;   /* (avx, avz: their walk ahead, from the plan) */
    /* where he wants to be: beside and a little behind them on the side he is on (46 to 100 degrees round from right behind), or where his last look round sent him; a step ahead of where they are (the walk's lag) */
    if(raN*O.fsd<-0.25) O.fsd=-O.fsd; if(t>=O.frT) O.fd=DF;
    let ra=t<O.frT?O.fra:O.fsd*clamp(O.fsd*raN,0.8,1.75), gx=pcx+Math.cos(bh+ra)*O.fd+ffx, gz=pcz+Math.sin(bh+ra)*O.fd+ffz;
    if(!O.ok||snap&&!clearF(X,O.x,O.z,fx,fz,gyF,true)){ /* the first picture of it (or a cut that finds him blocked): the clear place nearest that */
      if(findRA(X,pcx,pcz,gyF,ra,bh,fx,fz,ffx,ffz,avx,avz,false)){ ra=O.fra=BEST.a; O.frT=t+3; O.fd=BEST.d; gx=pcx+Math.cos(bh+ra)*O.fd+ffx; gz=pcz+Math.sin(bh+ra)*O.fd+ffz; if(ra*O.fsd<0) O.fsd=-O.fsd; }
      O.x=gx; O.z=gz; O.vx=O.vz=0; O.y=eyeY(X,gx,gz,gyF); O.ok=true; O.cut=t; O.n++; snap=true; }
    else { /* four times a second: is the place he walks to clear of the bikes, and can he see him from here? if not (here: half a second): the nearest clear place round them (he walks there; a cut if it is far) */
      O.chk-=dt; if(O.chk<=0){ O.chk=0.25; const go=okSoon(gx,gz,fx,fz,avx,avz)&&!crowd(gx,gz,fx,fz)&&!crowd(gx+avx*AHEAD,gz+avz*AHEAD,fx+avx*AHEAD,fz+avz*AHEAD,AHEAD), cr=crowd(O.x,O.z,fx,fz); O.fbad=clearF(X,O.x,O.z,fx,fz,gyF,true)?0:O.fbad+0.25;
        if(!go||cr||O.fbad>0.5){ const far=O.fbad>0.5, may=t-O.cut>2.5&&P.tEnd-t>1.6, walk=findRA(X,pcx,pcz,gyF,ra,bh,fx,fz,ffx,ffz,avx,avz,true);
          if(walk||may&&findRA(X,pcx,pcz,gyF,ra,bh,fx,fz,ffx,ffz,avx,avz,false)){ O.fra=BEST.a; O.frT=t+3; O.fd=BEST.d; if(O.fra*O.fsd<0) O.fsd=-O.fsd;
          ra=O.fra; gx=pcx+Math.cos(bh+ra)*O.fd+ffx; gz=pcz+Math.sin(bh+ra)*O.fd+ffz; const dS=Math.hypot(gx-O.x,gz-O.z);
          /* (a cut: when he cannot walk there (never across the man's way: not within 2.5 m of him), when it is more than 8 m off, or when he has been blocked half a second and it is far round or more than 3.5 m off) */
          if(may&&(!walk||dS>8||far&&(Math.abs(wrap(bh+ra-pb))>1.1||dS>3.5))){ O.x=gx; O.z=gz; O.vx=O.vz=0; O.y=eyeY(X,O.x,O.z,gyF); O.cut=t; O.n++; O.fbad=0; snap=true; cutNow=true; } } } } }
    /* his feet: there at a walk; never within 2 m of the other men or of a bike */
    if(!snap&&dt>0){ let px=gx, pz=gz;
      for(let j=-1;j<F.secN;j++){ let qx, qz, vx=0, vz=0; const o=M[1-k]; if(j<0){ qx=o.x; qz=o.z; vx=o.vx; vz=o.vz; } else { const Jq=j===O.fs?null:F.secJ(j); if(!Jq) continue; qx=Jq[0]; qz=Jq[2]; if(F.secs()[j].who>=0){ vx=o.vx; vz=o.vz; } }
        for(let a=0;a<2;a++){ const sx=qx+vx*a, sz=qz+vz*a, dx=px-sx, dz=pz-sz, dl=Math.hypot(dx,dz); if(dl<2.0&&dl>1e-4){ px=sx+dx/dl*2.0; pz=sz+dz/dl*2.0; } } }
      for(let q=0;q<2;q++){ const b=M[q].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, dl=nearSeg(px,pz,b.x-c,b.z-s,b.x+c,b.z+s); if(dl<2.0&&dl>1e-4){ const nx=NP[0], nz=NP[1]; px=nx+(px-nx)/dl*2.0; pz=nz+(pz-nz)/dl*2.0; } }
      for(let a=0;a<2;a++){ const sx=fx+avx*a, sz=fz+avz*a, dx=px-sx, dz=pz-sz, dl=Math.hypot(dx,dz); if(dl<2.6&&dl>1e-4){ px=sx+dx/dl*2.6; pz=sz+dz/dl*2.6; } }   /* (and never nearer him than 2.6 m) */
      const ox=O.x, oz=O.z, wl=WALK+clamp((Math.hypot(O.x-fx,O.z-fz)-O.fd-1.2)*0.35,0,0.4); step(dt,px,pz,X,gyF,wl); round(dt,wl,ox,oz,true); }
    /* what he looks at: from the middle of the two over to the man he goes with, a little ahead of him (room to walk into) */
    if(snap) O.ft0=Math.min(O.ft0,t-2.6);   /* (a cut: the new picture is on him from its first frame) */
    const u=sst(O.ft0,O.ft0+2.6,t), wk=sst(0.2,0.8,Math.hypot(m.vx,m.vz)), ly0=gy+clamp(0.5*(Math.max(HA[1],HB[1])-gy+0.14)-0.02,0.42,0.95), lyF=gyF+clamp(0.5*(HF[1]-gyF+0.14)-0.02,0.42,0.95);
    look(dt,snap,cx+(pcx+m.vx*0.31+ce*0.4*wk-cx)*u,ly0+(lyF-ly0)*u,cz+(pcz+m.vz*0.31+se*0.4*wk-cz)*u);
    /* (a calm pan: never more than 24 degrees a second) */
    { const a=Math.atan2(O.tz-O.z,O.tx-O.x), da=wrap(a-O.la), mx=0.42*dt; if(!snap&&O.lok&&Math.abs(da)>mx){ const b=O.la+(da>0?mx:-mx), d=Math.hypot(O.tx-O.x,O.tz-O.z); O.tx=O.x+Math.cos(b)*d; O.tz=O.z+Math.sin(b)*d; O.la=b; } else O.la=a; O.lok=true; }
    return cutNow; }

  function rig(dt,snap,E,T,RG,X){
    const M=F.men(), P=F.plan(), S=F.scene; if(!P||!S) return false; const t=F.T; dt=dt<0?0:Math.min(dt,0.1); O.t=t;   /* (at most a tenth of a second a frame, as the scene's own clock) */ let cutNow=false;
    F.headOf(0,HA); F.headOf(1,HB); PA.x=HA[0]; PA.y=HA[1]-0.10; PA.z=HA[2]; PB.x=HB[0]; PB.y=HB[1]-0.10; PB.z=HB[2]; QA.x=M[0].x; QA.y=M[0].y+0.30; QA.z=M[0].z; QB.x=M[1].x; QB.y=M[1].y+0.30; QB.z=M[1].z;
    /* the two men: their middle, the line between them (kept while they are on top of each other), how far apart */
    const ax=(M[0].x+HA[0])/2, az=(M[0].z+HA[2])/2, bx=(M[1].x+HB[0])/2, bz=(M[1].z+HB[2])/2; let ux=bx-ax, uz=bz-az; const gap=Math.hypot(ux,uz);
    if(O.S!==S){ O.S=S; O.ok=false; O.d=O.dw=NEAR; O.hold=-1; O.cut=-9; O.fk=-1; O.upc=0; if(gap>1e-3){ O.ux=ux/gap; O.uz=uz/gap; } }
    if(gap>0.45){ ux/=gap; uz/=gap; const k=sst(0.45,0.9,gap); O.ux+=(ux-O.ux)*k; O.uz+=(uz-O.uz)*k; const l=Math.hypot(O.ux,O.uz)||1; O.ux/=l; O.uz/=l; }
    /* on the ground (the lead, 2026-12-28): from the side of the man below (the line of his body), nearer, a little lower */
    let turn=TURN; { const D=P.down; GD=D?sst(D.tFall-0.1,D.tFall+0.6,t)*(1-sst(D.tUp0-0.8,D.tUp0+0.1,t)):0; const GA=D?sst(D.tFall-0.1,D.tFall+0.6,t)*(1-sst(D.tOff,D.tOff+0.4,t)):0;
      if(GA>0){ const kb=F.role(0)===D.bot?0:1, H=kb?HB:HA, mb=M[kb]; let bx2=H[0]-mb.x, bz2=H[2]-mb.z; const bl=Math.hypot(bx2,bz2);
        if(bl>0.3){ bx2/=bl; bz2/=bl; O.hsg=1; if(bx2*O.ux+bz2*O.uz<0){ bx2=-bx2; bz2=-bz2; O.hsg=-1; } const k=Math.min(1,dt*1.5)*GA; O.ux+=(bx2-O.ux)*k; O.uz+=(bz2-O.uz)*k; const l=Math.hypot(O.ux,O.uz)||1; O.ux/=l; O.uz/=l; } }
      if(D&&t>D.tOff&&t<D.tUp1+1.5) turn=0.55; GH=GA; }   /* (thrown off, they get up apart: he hurries round to see them side on) */
    ux=O.ux; uz=O.uz;
    const cx=(ax+bx)/2, cz=(az+bz)/2, gy=F.gy(cx,cz);
    /* how far he stands: 4 m, more when they are far apart (both in, with room either side); the picture's width from its height and the screen */
    const asp=clamp(X.asp(),0.4,3), hv=Math.tan(FOV*PI/360), hh=hv*asp; HH=hh;
    if(t>P.tWalk+0.6&&F.walk){ O.gp=0; cutNow=walkOff(dt,snap,X,t,M,P,cx,cz,gy); }   /* (led off, from their first step: he goes with one of them) */
    else { const side=Math.abs(Math.sin(O.az-Math.atan2(uz,ux)));
    let gF=gap; { const K=P.keys, tf=t+1.4; if(K&&K.length){ let i=0; while(i<K.length-1&&K[i+1][0]<tf) i++; const k0=K[i], k1=K[Math.min(K.length-1,i+1)], u=k1[0]>k0[0]?clamp((tf-k0[0])/(k1[0]-k0[0]),0,1):1; gF=Math.max(gap,k0[1]+(k1[1]-k0[1])*u); } }   /* (where the plan has them 1.4 s on: he steps back before they are dragged apart) */
    gF+=(gap-gF)*GD;   /* (on the ground: where they are, not where they will be when one is thrown off) */
    const span=gF*Math.max(0.35,side)+0.9; O.dw=Math.max(O.dw,NEAR); const dw=O.dw-(O.dw-2.5)*GD; let need=Math.max(dw,(span/2+0.35)/hh,(1.24-0.55*GD)/hv);   /* (on the ground: 2.5 m, the two fill half the picture and more) */
    /* a man who comes at him (dragged, staggering): he gives way, 3.3 m from a fighter, 2.6 m from a security man */
    { const ca=Math.cos(O.az), sa=Math.sin(O.az); for(let k=0;k<2;k++){ const up=(k?HB:HA)[1]-F.gy(M[k].x,M[k].z)>1.3; need=away(need,M[k].x-cx,M[k].z-cz,ca,sa,up?3.3:3.3-1.3*GD); }   /* (a man on his feet: 3.3 m always; one on his knees is not on his feet) */
      if(F.secJ) for(let j=0;j<3;j++){ const J=F.secJ(j); if(J) need=away(need,J[0]-cx,J[2]-cz,ca,sa,2.6); } need=Math.min(need,10); }
    O.nd=need; O.d+=(need-O.d)*Math.min(1,dt*(need>O.d?1.6:0.5+1.6*GD));   /* (they go down: he closes in on them at once) */
    /* where he wants to be: off the line, a third of the way round behind one man's shoulder, on the side he is on now */
    const base=Math.atan2(uz,ux), sd=O.ok?(wrap(O.az-base)>0?1:-1):((P.seed*13.7)%1<0.5?1:-1), back=(Math.floor(P.seed*977)%2?1:-1);
    const s0=P.sec&&P.sec.length?P.sec[0].t:P.tSep;   /* (when the security comes, side on: the men who pull stand behind each fighter, on the line, left and right in the picture) */
    const g0=base+sd*PI/2+sd*((1-GH)*back*0.42*(1-sst(s0-2.5,s0-0.5,t))-GH*(O.hsg||1)*0.75); let goal=O.hold>t?O.want:g0; O.base=base; O.gp=gap;   /* (on the ground: 43 degrees round toward the head of the man below: his face, the fists coming down; thrown off, they get up at an angle to the lens, not in a line with it) */
    if(!O.ok||snap&&!clear(X,O.x,O.z,gy)){
      /* the first frame of the fight (or a cut that finds him blocked): the best place round them */
      let a=goal, d=O.d; if(search(X,cx,cz,gy,goal,O.d,true)){ a=BEST.a; d=BEST.d; }
      O.az=a; O.dw=d; O.d=Math.max(O.d,d); O.x=cx+Math.cos(a)*O.d; O.z=cz+Math.sin(a)*O.d; O.vx=O.vz=0; O.y=eyeY(X,O.x,O.z,gy); O.tx=cx; O.tz=cz; O.ty=gy+0.95; O.ok=true; O.bad=0; O.chk=0.25; O.n++; O.cut=t; O.hold=t+2; O.want=a; snap=true; }
    else {
      /* both back on their feet after the ground, the line between them a new one: if he is not side on and near, one cut to where he would be (the phone goes round them fast) */
      if(P.down&&!O.upc&&t>=P.down.tUp1-0.1){ O.upc=1; const pa=Math.atan2(O.z-cz,O.x-cx); if((Math.abs(Math.sin(pa-base))<0.8||O.d>5.6)&&search(X,cx,cz,gy,g0,NEAR,false)){ O.az=O.want=BEST.a; O.dw=BEST.d; O.d=Math.max(NEAR,BEST.d); O.x=cx+Math.cos(O.az)*O.d; O.z=cz+Math.sin(O.az)*O.d; O.y=eyeY(X,O.x,O.z,gy); O.vx=O.vz=0; O.hid=0; O.hold=t+2; O.cut=t; O.n++; snap=true; cutNow=true; } }
      /* he walks round them slowly toward where he wants to be */
      O.az+=clamp(wrap(goal-O.az),-turn*dt,turn*dt);
      /* one man stands in front of the other (he looks along the line between them, as after they got up facing a new way): more than half a second of it and a long way round: a cut to the side */
      const pa=Math.atan2(O.z-cz,O.x-cx); O.hid=gap>0.5&&Math.abs(Math.sin(pa-base))<0.42?O.hid+dt:0;
      if(O.hid>0.6&&t-O.cut>1.5&&Math.abs(wrap(g0-pa))>0.8&&search(X,cx,cz,gy,g0,NEAR,false)){   /* (against where he would be, not where a hold keeps him) */ O.az=O.want=BEST.a; O.dw=BEST.d; O.d=Math.max(NEAR,BEST.d); O.x=cx+Math.cos(O.az)*O.d; O.z=cz+Math.sin(O.az)*O.d; O.y=eyeY(X,O.x,O.z,gy); O.vx=O.vz=0;
        O.hid=0; O.hold=t+2; O.cut=t; O.n++; snap=true; cutNow=true; }
      /* four times a second: is something between him and them? half a second blocked: the best place round them from here (walk there; a cut if it is far) */
      O.chk-=dt; if(O.chk<=0){ O.chk=0.25; if(clear(X,O.x,O.z,gy)&&(Math.hypot(O.x-cx-Math.cos(O.az)*O.d,O.z-cz-Math.sin(O.az)*O.d)<1.0||clear(X,cx+Math.cos(O.az)*O.d,cz+Math.sin(O.az)*O.d,gy))){ O.bad=0; if(O.dw>NEAR&&clear(X,cx+Math.cos(O.az)*NEAR,cz+Math.sin(O.az)*NEAR,gy)) O.dw=NEAR; } else O.bad+=0.25;
        if(O.bad>0.5){ O.bad=0; const d0=Math.max(NEAR,Math.min(need,8)), cen=O.gp>0.6&&Math.abs(Math.sin(O.az-base))<0.5?g0:O.az, walk=search(X,cx,cz,gy,cen,d0,true,true);   /* (from an end-on place: round them from where he would be) */
          if(walk||t-O.cut>3&&search(X,cx,cz,gy,cen,d0,true,false)){ O.want=BEST.a; O.dw=BEST.d; O.hold=t+3.5;
          if((!walk||Math.abs(wrap(BEST.a-O.az))>1.0||BEST.d>O.d+1.5)&&t-O.cut>3){ O.az=BEST.a; O.d=Math.max(O.d,BEST.d); O.x=cx+Math.cos(O.az)*O.d; O.z=cz+Math.sin(O.az)*O.d; O.y=eyeY(X,O.x,O.z,gy); O.vx=O.vz=0; O.cut=t; O.n++; snap=true; cutNow=true; } } } } }
    /* his feet: a damped walk to the spot (never faster than a man walks) */
    if(!snap&&dt>0){ let px=cx+Math.cos(O.az)*O.d, pz=cz+Math.sin(O.az)*O.d;
      /* (he never steps within 2 m of a bike: a step back that would end there goes round it) */
      for(let k=0;k<2;k++){ const b=M[k].bike; if(!b) continue; const c=Math.cos(b.h)*BL, s=Math.sin(b.h)*BL, dl=nearSeg(px,pz,b.x-c,b.z-s,b.x+c,b.z+s); if(dl<2.0&&dl>1e-4){ const nx=NP[0], nz=NP[1]; px=nx+(px-nx)/dl*2.0; pz=nz+(pz-nz)/dl*2.0; } }
      const ox=O.x, oz=O.z; step(dt,px,pz,X,gy,WALK*(1+0.4*GD),1.8+1.4*GD); round(dt,WALK*(1+0.4*GD),ox,oz); }   /* (they go down: two quick steps in) */
    /* what he looks at: the middle of the two, at the middle of a man's height (lower when they are on the ground) */
    const top=Math.max(HA[1],HB[1])-gy; look(dt,snap,cx,gy+clamp(0.5*(top+0.14)-0.02,0.42,0.95),cz); }
    /* never a head cut off: where the top of a head would leave the top of the picture, he tilts up (the feet may go) */
    { const hv=Math.tan(FOV*PI/360), tx=O.tx-O.x, tz=O.tz-O.z, dl=Math.hypot(tx,tz)||1e-6;
      for(let k=0;k<2;k++){ const H=k?HB:HA, dx=H[0]-O.x, dz=H[2]-O.z, al=(dx*tx+dz*tz)/dl; if(al<0.6) continue; const up=(H[1]+0.17-O.y)/al-hv*0.86; if(up>(O.ty-O.y)/dl) O.ty=O.y+up*dl; } }
    /* his hands: a slow small drift, a step's bob when he walks */
    /* (a phone in a hand: a few centimetres of slow sway, a quicker tremor, a degree or two of roll; he flinches when a big punch lands) */
    let jo=0; for(const b of P.blows){ const u=t-b.t; if(u>0&&u<0.45&&b.land===1&&b.pw>0.8) jo+=Math.exp(-u*8)*Math.sin(u*38); }
    const wk=clamp(Math.hypot(O.vx,O.vz)/1.2,0,1), hx=0.030*Math.sin(t*0.73+O.n)+0.013*Math.sin(t*1.9)+0.005*Math.sin(t*4.7+1.1), hy=0.022*Math.sin(t*0.61+1.3)+0.010*Math.sin(t*2.3)+0.005*Math.sin(t*5.3)+0.014*wk*Math.sin(t*11.0)+0.012*jo, hz=0.030*Math.sin(t*0.67+2.1)+0.013*Math.sin(t*1.7)+0.005*Math.sin(t*4.1+0.4);
    E.set(O.x+hx,O.y+hy,O.z+hz); T.set(O.tx+0.6*hz+0.020*Math.sin(t*0.9)+0.006*Math.sin(t*3.1),O.ty+0.6*hy+0.010*Math.sin(t*1.3+0.7),O.tz-0.6*hx+0.020*Math.cos(t*0.8)+0.006*Math.cos(t*2.9));
    RG.fov=FOV; RG.roll=0.034*Math.sin(t*0.53+O.n)+0.016*Math.sin(t*1.4+0.5)+0.005*Math.sin(t*3.9)+0.008*wk*Math.sin(t*5.5)+0.014*jo; RG.near=0.25; RG.clr=0.5; RG.follow=false; return cutNow; }
  return { rig, state:()=>({x:O.x,y:O.y,z:O.z,tx:O.tx,ty:O.ty,tz:O.tz,d:O.d,nd:O.nd,dw:O.dw,gd:GD,n:O.n,fk:O.fk,az:O.az,want:O.want,hid:O.hid,hold:O.hold,cut:O.cut,ux:O.ux,uz:O.uz,bad:O.bad}), pos:()=>O.ok&&O.S===F.scene?O:null };   /* (pos: where the operator stands now, for r3d-brawl.js; no copy) */
}
