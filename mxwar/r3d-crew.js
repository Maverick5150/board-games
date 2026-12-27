/* MOTOCROSS WAR 3D - THE PEOPLE WHO WORK BESIDE THE TRACK (brief 93, the CEO 2026-12-23: "Everything must move"): the starter with his flags, the marshal at a fall, the flag marshals at their posts, photographers, the
   mechanics with their pit boards. Every one is a real little figure of ten joints: he turns to watch the riders, shifts his weight, waves with a real arm, steps back from a bike that comes close, crouches
   (a photographer follows them through his lens), holds the board up as the pack comes by, runs to a fallen rider and waves the others round him. Nobody moves in step with another.
   ONE draw call for all of them, their flags, cameras and boards (an instanced mesh; the vertex shader bends the joints; about 330 triangles a man on the Fire TV, those out of the picture are not drawn). The figures
   replace the old starter and marshal of r3d-world.js (eight draw calls when both showed). No Math.random, nothing allocated per frame. ES module (three.js r160).
   createCrew(C, look, q, {ground(x, z) -> {y, in}}) -> {mesh, frame(dt, tw, T, RST, cam), flagman({marshal}) -> {grp, wave(t, amp), setTex(tex)} (the API of flaggerBuild), stats()} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,sstep,rngf} from "./r3d-util.js";
import {inTheWay} from "./r3d-props.js";
import {gateFolk} from "./r3d-gatecrew.js";   /* the people at the gate (the audit of the start) */
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
const HIP=0.93, KNEE=0.50, SHO=1.44, ELB=1.15, SHZ=0.215;
const FARB=46, FLAGS={yellow:1,white:2,green:3,checkered:4,red:5,blue:6}, CAMERA=10, BOARD=11;

/* ---------------- the figure: standing, arms hanging, facing +x; every vertex knows its joint and its part of the clothes ----------------
   joints: 0 hips, 1 chest, 2 head, 3 / 4 left upper arm / forearm, 5 / 6 right, 7 / 8 left thigh / shin, 9 / 10 right; 11 what the right hand holds, 12 the camera at the eyes. zones: 0 as painted, 1 vest, 2 trousers, 3 flag cloth, 4 skin, 5 the vest's band,
   6 the pit board, 7 pole, 8 the camera, 9 the cap, 10 tools, 12 lens, 13 contact shadow (aJ.w: 0 body, 1 / 2 left / right boot, 3 / 4 left / right knee), 14 sleeves (aJ.w 1: the forearm, bare on some), 15 the dark of the face.
   (2026-12-27, the look target: a head with a jaw, a nose, brows and a cap, a torso that narrows to the waist, legs that taper and crease at the knee, boots of 30 cm with a sole, hands of 18 cm with fingers, dust on the hems.) */
function figure(lo){
  const P=[], N=[], K=[], J=[], I=[], ns=lo?6:9, dark=lin("#15161a"), pole=lin("#c9c9ce"), W=[1,1,1], BOOT=[0.022,0.018,0.015], SOLE=[0.008,0.007,0.007];
  const vert=(x,y,z,nx,ny,nz,c,j,zone,u,v)=>{ const l=Math.hypot(nx,ny,nz)||1; P.push(x,y,z); N.push(nx/l,ny/l,nz/l); K.push(c[0],c[1],c[2]); J.push(j,zone,u||0,v||0); return P.length/3-1; };
  const tube=(x,z,y0,y1,r0,r1,j,zone,c,kx,kz,cap,n)=>{ n=n||ns; kx=kx||1; kz=kz||1; const b=P.length/3; for(let q=0;q<2;q++) for(let i=0;i<n;i++){ const a=i/n*TAU+0.3, r=q?r1:r0; vert(x+Math.cos(a)*r*kx,q?y1:y0,z+Math.sin(a)*r*kz,Math.cos(a)/kx,(r0-r1)/Math.max(0.05,Math.abs(y1-y0))*(y1>y0?1:-1),Math.sin(a)/kz,c,j,zone); } for(let i=0;i<n;i++){ const a=b+i, d=b+(i+1)%n; if(y1>y0) I.push(a,a+n,d,d,a+n,d+n); else I.push(a,d,a+n,d,d+n,a+n); }
    if(cap){ const m=vert(x,y1,z,0,y1>y0?1:-1,0,c,j,zone); for(let i=0;i<n;i++) I.push(m,b+n+(y1>y0?(i+1)%n:i),b+n+(y1>y0?i:(i+1)%n)); } };
  const box=(x0,x1,y0,y1,z0,z1,j,zone,c)=>{ const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], X=[x0,x1], Y=[y0,y1], Z=[z0,z1]; F.forEach(f=>{ const b=P.length/3, ax=f[0]?0:f[1]?1:2, s=f[ax]>0?1:0; for(let q=0;q<4;q++){ const a=q&1, d=q>>1; vert(ax===0?X[s]:X[a],ax===1?Y[s]:ax===0?Y[a]:Y[d],ax===2?Z[s]:Z[d],f[0],f[1],f[2],c,j,zone); } const flip=(ax===0?1:ax===1?-1:1)*(s?1:-1)*(ax===0?1:ax===2?1:1); if(flip>0) I.push(b,b+1,b+3,b,b+3,b+2); else I.push(b,b+3,b+1,b,b+2,b+3); }); };
  /* a lathe: rings [y, half depth (x), half width (z), colour (a number or [r, g, b]), 1 = only on the better screens], the sides in order; the colour is a dust or a crease that the shader multiplies onto the cloth */
  const lathe=(x,z,R,j,zone,o)=>{ o=o||{}; const n=o.n||ns, off=o.off==null?0.3:o.off; R=R.filter(r=>!(lo&&r[4]===1)); const m=R.length, up=R[m-1][0]>=R[0][0], b=P.length/3;
    for(let q=0;q<m;q++){ const r=R[q], a0=R[Math.max(0,q-1)], a1=R[Math.min(m-1,q+1)], dy=(a1[0]-a0[0])||1e-3, ny=-((a1[1]+a1[2])-(a0[1]+a0[2]))*0.5/dy, c=r[3]==null?W:typeof r[3]==="number"?[r[3],r[3],r[3]]:r[3];
      for(let i=0;i<n;i++){ const a=i/n*TAU+off, ca=Math.cos(a), sa=Math.sin(a), hx=ca*r[2], hz=sa*r[1], hl=Math.hypot(hx,hz)||1; vert(x+ca*r[1],r[0],z+sa*r[2],hx/hl,ny,hz/hl,c,j,zone,0,o.v||0); } }
    for(let q=0;q<m-1;q++) for(let i=0;i<n;i++){ const a=b+q*n+i, d=b+q*n+(i+1)%n; if(up) I.push(a,a+n,d,d,a+n,d+n); else I.push(a,d,a+n,d,d+n,a+n); }
    if(o.cap){ const r=R[m-1], c=r[3]==null?W:typeof r[3]==="number"?[r[3],r[3],r[3]]:r[3], k=vert(x,r[0],z,0,up?1:-1,0,c,j,zone), e=b+(m-1)*n; for(let i=0;i<n;i++) I.push(k,e+(up?(i+1)%n:i),e+(up?i:(i+1)%n)); } };
  /* a flat-sided hull along x: sections [x, half width, y low, y high], centred on z = zc (the boot) */
  const qd=(p0,p1,p2,p3,cen,c,j,zone)=>{ const ux=p1[0]-p0[0], uy=p1[1]-p0[1], uz=p1[2]-p0[2], vx=p2[0]-p0[0], vy=p2[1]-p0[1], vz=p2[2]-p0[2]; let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx], A=[p0,p1,p2,p3]; if(n[0]*((p0[0]+p2[0])/2-cen[0])+n[1]*((p0[1]+p2[1])/2-cen[1])+n[2]*((p0[2]+p2[2])/2-cen[2])<0){ n=[-n[0],-n[1],-n[2]]; A=[p0,p3,p2,p1]; } const b=P.length/3; for(const p of A) vert(p[0],p[1],p[2],n[0],n[1],n[2],c,j,zone); I.push(b,b+1,b+2,b,b+2,b+3); };
  const hull=(zc,S,j,zone,c,wd)=>{ wd=wd||0; const cen=[0,0,zc]; for(const s of S){ cen[0]+=s[0]/S.length; cen[1]+=(s[2]+s[3])/2/S.length; } const pt=(s,u,w)=>[s[0],u?s[3]:s[2],zc+w*(s[1]+wd)];
    for(let i=0;i<S.length-1;i++){ const a=S[i], b=S[i+1]; qd(pt(a,1,-1),pt(b,1,-1),pt(b,1,1),pt(a,1,1),cen,c,j,zone); qd(pt(a,0,-1),pt(b,0,-1),pt(b,0,1),pt(a,0,1),cen,c,j,zone); qd(pt(a,0,-1),pt(b,0,-1),pt(b,1,-1),pt(a,1,-1),cen,c,j,zone); qd(pt(a,0,1),pt(b,0,1),pt(b,1,1),pt(a,1,1),cen,c,j,zone); }
    for(const s of [S[0],S[S.length-1]]) qd(pt(s,0,-1),pt(s,0,1),pt(s,1,1),pt(s,1,-1),cen,c,j,zone); };
  const DU=[0.74,0.68,0.60], DU2=[0.88,0.84,0.78];
  /* the trousers' top and belt, the vest (it narrows to the waist, broadens at the chest and the shoulders, a dusty hem), the collar, the reflective band */
  lathe(0,0,[[0.80,0.098,0.148,DU2],[0.90,0.112,0.160,1,1],[1.01,0.104,0.150,0.40]],0,2);
  lathe(0,0,[[0.975,0.110,0.158,DU],[1.08,0.114,0.164,DU2,1],[1.20,0.124,0.182,0.96],[1.32,0.132,0.204,1,1],[1.42,0.124,0.222],[1.49,0.088,0.150],[1.53,0.052,0.060]],1,1,{cap:!lo});
  lathe(0,0,[[1.168,0.127,0.185],[1.228,0.127,0.186]],1,5); if(!lo) lathe(0,0,[[1.045,0.116,0.168],[1.085,0.116,0.170]],1,5);
  if(!lo) lathe(0.005,0,[[1.482,0.080,0.090],[1.535,0.062,0.068]],1,14);
  tube(0.005,0,1.50,1.60,0.052,0.050,2,4,W,1,1,false,lo?3:0);
  /* the head: a jaw, cheeks, a brow, the back of the skull; a nose, brows, eyes, a mouth, ears; the cap on it with its peak */
  lathe(0.012,0,[[1.563,0.030,0.036],[1.595,0.072,0.062,1,1],[1.640,0.092,0.074,1,1],[1.690,0.101,0.079],[1.716,0.101,0.080,1,1],[1.756,0.090,0.073,1,1],[1.790,0.048,0.050]],2,4,{off:0,cap:!lo});
  if(!lo) box(0.098,0.128,1.642,1.684,-0.012,0.012,2,4,W);
  box(0.100,0.116,1.690,1.704,-0.052,0.052,2,15,W); if(!lo){ box(0.098,0.114,1.608,1.620,-0.026,0.026,2,15,W); box(-0.008,0.030,1.640,1.700,0.074,0.086,2,4,W); box(-0.008,0.030,1.640,1.700,-0.086,-0.074,2,4,W); }
  lathe(0.010,0,[[1.696,0.112,0.088,0.9],[1.742,0.109,0.087,1,1],[1.783,0.092,0.076,1,1],[1.815,0.046,0.046],[1.823,0.010,0.010]],2,9,{off:0.1,cap:!lo});
  { const b=[[0.05,-0.08],[0.20,-0.068],[0.20,0.068],[0.05,0.08]].map(p=>vert(p[0],1.706,p[1],0,1,0,W,2,9)); I.push(b[0],b[2],b[1],b[0],b[3],b[2]); const e=[[0.05,-0.08],[0.20,-0.068],[0.20,0.068],[0.05,0.08]].map(p=>vert(p[0],1.700,p[1],0,-1,0,[0.55,0.55,0.55],2,9)); I.push(e[0],e[1],e[2],e[0],e[2],e[3]); }
  for(const s of [-1,1]){ const u=s<0?3:5, t=s<0?7:9, zc=s*SHZ, zl=s*0.095;
    /* the arm: shoulder, elbow with its crease, a cuff, then the hand: palm, fingers, thumb (18 cm) */
    lathe(0,zc,[[1.468,0.064,0.068],[1.405,0.058,0.062,1,1],[1.30,0.053,0.057,1,1],[1.19,0.047,0.051,1,1],[1.156,0.046,0.049,0.66]],u,14,{n:lo?5:7});
    lathe(0,zc,[[1.150,0.046,0.049,0.66],[1.125,0.045,0.049,1,1],[1.04,0.040,0.043,1,1],[0.95,0.034,0.037,1,1],[0.895,0.031,0.034,0.74]],u+1,14,{n:lo?5:7,v:1});
    if(lo) box(-0.022,0.034,0.728,0.898,zc-0.032,zc+0.032,u+1,16,W); else { box(-0.024,0.028,0.800,0.898,zc-0.036,zc+0.036,u+1,16,W); box(-0.020,0.038,0.724,0.802,zc-0.033,zc+0.033,u+1,16,W); const tz=zc-s*0.035; box(0.014,0.042,0.774,0.856,tz-0.012,tz+0.012,u+1,16,W); }
    /* the leg: a thigh that tapers, a crease at the knee, a calf, the hem bunched on the boot with dust; the boot (30 cm, a sole) */
    lathe(0,zl,[[0.975,0.108,0.111],[0.86,0.100,0.104,1,1],[0.70,0.086,0.090,1,1],[0.58,0.072,0.075,1,1],[0.508,0.066,0.068,0.70]],t,2,{n:lo?5:7});
    lathe(0,zl,[[0.508,0.066,0.068,0.70],[0.46,0.064,0.066,1,1],[0.36,0.068,0.072,1,1],[0.24,0.054,0.058,[0.90,0.85,0.78],1],[0.135,0.050,0.054,[0.66,0.60,0.52]],[0.094,0.055,0.061,[0.52,0.46,0.40]]],t+1,2,{n:lo?5:7});
    hull(zl,lo?[[-0.075,0.052,0.0,0.095],[0.225,0.036,0.0,0.034]]:[[-0.075,0.050,0.0,0.097],[-0.02,0.054,0.0,0.102],[0.07,0.057,0.0,0.078],[0.17,0.053,0.0,0.050],[0.225,0.036,0.0,0.032]],t+1,0,BOOT);
    if(!lo) hull(zl,[[-0.078,0.050,0.0,0.026],[0.225,0.036,0.0,0.020]],t+1,0,SOLE,0.004); }
  /* in the right hand: the pole and the cloth (they go on along the forearm), or the pit board */
  tube(0,SHZ,0.96,-0.50,0.012,0.012,11,7,pole,1,1,false,3); { const nx=lo?7:12, ny=lo?2:4, b=P.length/3; for(let a=0;a<=nx;a++) for(let q=0;q<=ny;q++) vert(a/nx,-0.48+q/ny*0.60,SHZ,0,0,1,W,11,3,a/nx,q/ny); for(let a=0;a<nx;a++) for(let q=0;q<ny;q++){ const e=b+a*(ny+1)+q; I.push(e,e+ny+1,e+1,e+1,e+ny+1,e+ny+2); } }
  { const b=[]; for(const [x,g,e] of [[0,1,0],[0.012,0.82,0.03]]) for(const q of [[-1,-1],[1,-1],[1,1],[-1,1]]) b.push(vert(x*(x?1:0)+0.03,0.56+q[1]*(0.24-e),SHZ-0.12+q[0]*(0.30-e),1,0,0,x?[0.62,0.62,0.6]:[0.02,0.02,0.025],11,6)); I.push(b[0],b[1],b[2],b[0],b[2],b[3],b[4],b[5],b[6],b[4],b[6],b[7]); }
  /* the tools: a rake (head 12) and a shovel (13) on the same pole, the arm hanging: the head on the ground */ box(-0.17,0.17,0.0,0.055,SHZ-0.014,SHZ+0.014,11,10,W); if(!lo) for(let q=-3;q<=3;q++) box(q*0.05-0.008,q*0.05+0.008,-0.045,0.0,SHZ-0.01,SHZ+0.01,11,10,W); box(-0.10,0.10,0.0,0.27,SHZ-0.008,SHZ+0.008,11,12,W);
  /* the soft shadow under him and the contact patches under each boot and each knee (zone 13; the shader keeps them on the ground whatever his hips do) */
  { const fan=(cx,cz,rx,rz,n,tag)=>{ const m=vert(cx,0.0,cz,0,1,0,W,0,13,0,tag), b=[]; for(let i=0;i<n;i++){ const a=i/n*TAU; b.push(vert(cx+Math.cos(a)*rx,0.0,cz+Math.sin(a)*rz,0,1,0,W,0,13,1,tag)); } for(let i=0;i<n;i++) I.push(m,b[(i+1)%n],b[i]); };
    fan(0,0,0.50,0.42,lo?6:10,0); fan(0.07,-0.095,0.19,0.085,lo?5:8,1); fan(0.07,0.095,0.19,0.085,lo?5:8,2); fan(0.02,-0.095,0.085,0.085,lo?4:6,3); fan(0.02,0.095,0.085,0.085,lo?4:6,4); }
  box(0.10,lo?0.30:0.20,1.61,1.73,-0.075,0.075,12,8,dark); if(!lo) box(0.20,0.34,1.64,1.71,-0.035,0.035,12,8,dark);
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(K,3)); g.setAttribute("aJ",new THREE.Float32BufferAttribute(J,4)); g.setIndex(I); g.userData.tris=I.length/3; return g; }

const VS_PARS=`attribute vec4 aJ; attribute vec4 iP; attribute vec4 iL; attribute vec4 iT; attribute vec4 iR; attribute vec4 iQ; attribute vec4 iC; attribute vec4 iD; uniform float uT; varying vec3 vFl; varying float vAl; varying float vSh;
vec2 cr2(vec2 v,float a){ float c=cos(a), s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
float legH(float h,float k){ return 0.43*cos(h)+0.41*cos(k-h)+0.09; }
vec3 skinC(float ix){ float q=mod(ix,5.0); return q<0.5?vec3(0.34,0.19,0.125):q<1.5?vec3(0.27,0.135,0.07):q<2.5?vec3(0.19,0.095,0.05):q<3.5?vec3(0.09,0.045,0.025):vec3(0.40,0.245,0.18); }
vec3 cwP; vec3 cwN;
void crewBend(){ vec3 p=position, n=normal; float j=floor(aJ.x+0.5), z=floor(aJ.y+0.5), kd=floor(iQ.w+0.5); vFl=vec3(0.0); vAl=1.0; vSh=1.0;
  if(z==13.0){ float tag=floor(aJ.w+0.5); p.y=0.03+iD.x; vAl=0.36*(1.0-aJ.z);
    if(tag>0.5){ bool lf=tag==1.0||tag==3.0; float h=lf?iL.x:iL.y, k=lf?iL.z:iL.w; if(tag<2.5){ p.x+=0.43*sin(h)+0.41*sin(h-k); vAl=0.62*(1.0-aJ.z)*(1.0-smoothstep(0.0,0.10,iD.z-legH(h,k))); } else { p.x+=0.43*sin(h); vAl=0.55*(1.0-aJ.z)*(1.0-smoothstep(0.02,0.09,iD.z-0.43*cos(h))); } } }
  if(z==8.0){ float lw=1.0-clamp(iR.w,0.0,1.0); p.y-=lw*0.30; p.x+=lw*0.05; }
  bool cloth=z==3.0, on=true; if(cloth) on=kd>0.5&&kd<9.5; else if(z==7.0) on=kd>0.5&&kd<9.5||kd>11.5&&kd<13.5; else if(z==6.0) on=kd==11.0; else if(z==8.0) on=kd==10.0; else if(z==10.0) on=kd==12.0; else if(z==12.0) on=kd==13.0;
  if(kd>11.5&&z==7.0) p.y=0.96+(p.y-0.96)*0.66;
  if(cloth){ float a=iR.w, u=aJ.z, fs=1.0+4.0*(iQ.w-kd), A=min(1.0,a), w=0.35+0.65*A, ph=uT*7.4-u*14.5+aJ.w*2.1+iP.x*3.1, ph2=uT*11.3-u*23.0+iP.z*1.7+aJ.w*3.0, Lx=(0.30+0.45*A)*fs;
    float zz=(sin(ph)*0.080+sin(ph2)*0.022)*u*w, dz=((-14.5*0.080*cos(ph)-23.0*0.022*cos(ph2))*u+sin(ph)*0.080+sin(ph2)*0.022)*w/Lx;
    float big=clamp((fs-1.0)*4.0,0.0,1.0); zz*=1.0+1.4*big; dz*=1.0+1.4*big;   /* (the finish's big checkered flag, r3d-finish.js: a cloth swung round its pole, deep folds that run out to its free end, the corner lagging and sagging) */
    p.y=-0.48+(p.y+0.48)*fs; p.x=u*Lx; p.z+=zz; p.y+=sin(uT*4.6-u*4.2+iP.x)*0.05*u*a-(1.0-A)*0.22*u*u; n=normalize(vec3(-dz,0.0,1.0)); vSh=0.72+0.28*smoothstep(-0.7,0.8,sin(ph));
    if(big>0.0){ float sw=big*A*(0.80*sin(uT*6.0-1.57-1.9*u)+0.22*sin(uT*9.7-3.3*u+aJ.w*1.4)), cs=cos(sw), sn=sin(sw); vec2 q=vec2(p.x,p.z-${SHZ.toFixed(3)}); p.x=q.x*cs-q.y*sn; p.z=${SHZ.toFixed(3)}+q.x*sn+q.y*cs; n.xz=vec2(n.x*cs-n.z*sn,n.x*sn+n.z*cs); p.y-=big*u*u*(0.06+0.10*(1.0-A))*(1.0-aJ.w); vSh*=0.80+0.20*cos(sw*2.0); } if(iC.w>1.5){ float ex=p.x; p.x=p.z-${SHZ.toFixed(3)}; p.z=${SHZ.toFixed(3)}+ex; n=n.zyx; } vFl=vec3(kd,u,aJ.w); }
  if(j>6.5&&j<10.5){ float R=step(8.5,j), h=mix(iL.x,iL.y,R), k=mix(iL.z,iL.w,R); if(j==8.0||j==10.0){ p.xy=vec2(0.0,${KNEE.toFixed(2)})+cr2(p.xy-vec2(0.0,${KNEE.toFixed(2)}),-k); n.xy=cr2(n.xy,-k); } p.xy=vec2(0.0,${HIP.toFixed(2)})+cr2(p.xy-vec2(0.0,${HIP.toFixed(2)}),h); n.xy=cr2(n.xy,h); }
  else if(j>2.5&&j<11.5){ float R=step(4.5,j), sd=R*2.0-1.0, zs=sd*${SHZ.toFixed(3)}; vec3 a=mix(iQ.xyz,iR.xyz,R); if(j==4.0||j==6.0||j==11.0){ p.xy=vec2(0.0,${ELB.toFixed(2)})+cr2(p.xy-vec2(0.0,${ELB.toFixed(2)}),a.z); n.xy=cr2(n.xy,a.z); }
    vec2 q=cr2(vec2(p.y-${SHO.toFixed(2)},(p.z-zs)*sd),-a.y), m=cr2(vec2(n.y,n.z*sd),-a.y); p.y=${SHO.toFixed(2)}+q.x; p.z=zs+q.y*sd; n.y=m.x; n.z=m.y*sd; p.xy=vec2(0.0,${SHO.toFixed(2)})+cr2(p.xy-vec2(0.0,${SHO.toFixed(2)}),a.x); n.xy=cr2(n.xy,a.x); }
  if(j==2.0||j==12.0){ p.xy=vec2(0.0,1.58)+cr2(p.xy-vec2(0.0,1.58),iT.w); n.xy=cr2(n.xy,iT.w); p.xz=cr2(p.xz,iT.z); n.xz=cr2(n.xz,iT.z); }
  if((j>0.5&&j<6.5)||j>10.5){ p.xz=cr2(p.xz,iT.y); n.xz=cr2(n.xz,iT.y); p.xy=vec2(0.0,0.95)+cr2(p.xy-vec2(0.0,0.95),-iT.x); n.xy=cr2(n.xy,-iT.x); }
  { float b=iD.y, gs=b<0.5?1.0:b<1.5?0.92:b<2.5?1.07:1.14, hs=b<0.5?1.0:b<1.5?1.04:b<2.5?0.97:1.0; p.xz*=gs; p.y*=hs; }
  p.xz=cr2(p.xz,iP.w); n.xz=cr2(n.xz,iP.w); cwP=on?p+iP.xyz:vec3(0.0,-900.0,0.0); cwN=n; }
`;
function crewMat(U){ const m=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,transparent:true,forceSinglePass:true});
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=U.uT;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+VS_PARS)
      .replace("#include <color_vertex>","#include <color_vertex>\n{ float z=floor(aJ.y+0.5), ix=floor(fract(iC.w)*100.0+0.5), tr=mod(floor(iC.w),2.0); vec3 sk=skinC(ix); if(z==1.0) vColor=iC.rgb*0.78; else if(z==13.0) vColor=vec3(0.02,0.015,0.01); else if(z==2.0){ float q=mod(ix,4.0); vColor=tr<0.5?(q<0.5?vec3(0.016,0.018,0.026):q<1.5?vec3(0.02,0.03,0.07):q<2.5?vec3(0.05,0.05,0.055):vec3(0.035,0.045,0.025)):(q<1.5?vec3(0.075,0.062,0.042):q<2.5?vec3(0.02,0.035,0.085):vec3(0.04,0.04,0.042)); } else if(z==5.0) vColor=iC.w<0.5?vec3(0.62,0.64,0.62):iC.rgb*0.55;\nelse if(z==4.0) vColor=sk;\n    else if(z==16.0) vColor=mod(ix,2.0)<0.5?vec3(0.045,0.032,0.024):sk;\n    else if(z==9.0){ float q=mod(floor(ix/5.0),9.0); vColor=q<0.5?iC.rgb:q<1.5?vec3(0.02):q<2.5?vec3(0.03,0.018,0.01):q<3.5?vec3(0.35,0.22,0.08):q<4.5?vec3(0.45):q<5.5?vec3(0.62):q<6.5?vec3(0.02,0.03,0.09):q<7.5?vec3(0.4,0.03,0.03):vec3(0.08,0.045,0.02); }\n    else if(z==14.0){ float q=mod(ix,5.0); vColor=q<0.5?vec3(0.10,0.11,0.14):q<1.5?vec3(0.20,0.20,0.19):q<2.5?vec3(0.27,0.28,0.26):q<3.5?vec3(0.10,0.14,0.09):vec3(0.24,0.10,0.08); if(aJ.w>0.5&&mod(ix,3.0)<0.5) vColor=sk; if(iD.w>0.5) vColor=iC.rgb; }\n    else if(z==15.0) vColor=sk*0.26;\n    else if(z==10.0||z==12.0) vColor=vec3(0.16,0.16,0.17); else if(z==7.0&&floor(iQ.w+0.5)>11.5) vColor=vec3(0.30,0.20,0.10);\n    if(z==1.0||z==2.0||z==4.0||z==5.0||z==9.0||z==14.0||z==15.0||z==16.0) vColor*=color; }")
      .replace("#include <beginnormal_vertex>","crewBend();\nvec3 objectNormal=cwN;").replace("#include <begin_vertex>","vec3 transformed=cwP;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vFl; varying float vAl; varying float vSh;\nvec3 flagC(vec3 f){ if(f.x<1.5) return vec3(0.92,0.62,0.02); if(f.x<2.5) return vec3(0.86,0.86,0.82); if(f.x<3.5) return vec3(0.03,0.40,0.09); if(f.x<4.5) return mod(floor(f.y*7.98)+floor(f.z*5.98),2.0)<0.5?vec3(0.86,0.84,0.78):vec3(0.008); return f.x<5.5?vec3(0.62,0.02,0.03):vec3(0.03,0.09,0.55); }")
      .replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vAl;\nif(vFl.x>0.5) diffuseColor.rgb=flagC(vec3(floor(vFl.x+0.5),vFl.yz))*0.75*vSh;").replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\nif(vFl.x>0.5) totalEmissiveRadiance+=diffuseColor.rgb*0.06;"); };
  m.customProgramCacheKey=()=>"mx-crew3"; return m; }

/* ---------------- who stands where ---------------- */
const VEST=["#c9541c","#c9541c","#a89a2c"], SHIRT=["#1d2a4a","#3a3d46","#7a1f24","#e8e6e0","#22543a","#5a4a86"];
/* how much the ground at (x, z) rises under him, 0.4 m to every side of his feet; more than 0.40 m (27 degrees) is too steep: the sides of the jumps are walls, nobody stands there, nobody is sent there (ground() answers with one and the same object: its number is taken at once) */
const FEET=[0.4,0,-0.4,0,0,0.4,0,-0.4], STEEP=0.40;
function rise(ground,x,z){ let a=ground(x,z).y, b=a; for(let k=0;k<8;k+=2){ const y=ground(x+FEET[k],z+FEET[k+1]).y; if(y<a) a=y; else if(y>b) b=y; } return b-a; }
function steep(ground,x,z){ return rise(ground,x,z)>STEEP; }
function posts(C,look,q,ground,avoid,exit){
  const Co=CO(), o={}, L=C.L, out=[], R=rngf(4177+Math.round(L)), outd=C.kind==="outdoor", add=(k,x,z,th,extra)=>{ out.push(Object.assign({k,x,z,th},extra||{})); };
  /* a free place beside the lane at s: `off` metres outside its edge, clear of every other lane by `room`, nobody within 7 m, ground to stand on */
  const place=(s,offs,room,near,sep)=>{ for(const off of offs) for(const sd of near||[1,-1]){ const f=Co.frame(C,s,o), lat=sd*(f.hw+off), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat, F=C.layout&&C.layout.floor; if(F&&!outd&&(x<F[0]+0.6||x>F[1]-0.6||z<F[2]+0.6||z>F[3]-0.6)) continue; const g=ground(x,z); if(-g.in<room||C.exit&&C.exit.near(x,z)<(outd?4.2:3.4)) continue; if(out.some(p=>Math.hypot(p.x-x,p.z-z)<(sep||7))||(avoid||[]).some(p=>Math.hypot(p.x-x,p.z-z)<(p.hw||0)+2.6)||steep(ground,x,z)) continue; return {x,z,th:Math.atan2(-Math.cos(f.th)*sd,Math.sin(f.th)*sd),s,sd}; } return null; };
  const n=outd?10:7; for(let i=0;i<n;i++){ for(let q2=0;q2<8;q2++){ const s=L*((i+0.35)/n)+q2*3.5, p=place(s,[1.35,1.8],1.05); if(p){ add("post",p.x,p.z,p.th,{s:p.s,sd:p.sd}); break; } } }
  const J=C.feats.filter(f=>f.k==="jump"||f.k==="step"||f.k==="rhythm").sort((a,b)=>(b.big?1:0)-(a.big?1:0)||(b.h||0)-(a.h||0)); let np=0; for(const f of J){ if(np>=(outd?5:4)) break; for(const ds of [f.to-2,f.to+4,(f.from+f.to)/2]){ const p=place(ds,[2.0,2.6,1.6],1.4); if(p){ add("photo",p.x,p.z,p.th,{s:p.s,sd:p.sd}); np++; break; } } }

  /* (2026-12-27) PEOPLE IN TWOS AND THREES: the track crew with rakes and shovels, security with folded arms, medics, photographers side by side: one stands where there is room beside the lane, the others a step along it */
  { const kinds=outd?["crew3","photo2","sec2","med2","crew2","photo2","crew3","sec2","med2"]:["crew3","photo2","sec2","med2","crew2","photo2"], ng=kinds.length, TOOL=[12,13,0,12,13]; let ti=0;
    for(let i=0;i<ng;i++){ const kd=kinds[i], n=+kd.slice(-1), base=kd.slice(0,-1); let p0=null;
      for(let q2=0;q2<10&&!p0;q2++){ const s=L*((i+0.62)/ng)+q2*5.5; p0=place(s,base==="photo"?[2.2,2.8]:[1.9,2.5,3.2],1.5,null,4.5); }
      if(!p0) continue; const sd=p0.sd, dl=base==="crew"?1.5:1.05;
      for(let j=0;j<n;j++){ let p=j?place(p0.s+j*dl*(j%2?1:-1),[1.9,2.5,3.2],1.5,[sd],0.8):p0; if(!p) continue;
        const o=base==="crew"?{it:TOOL[ti++%5]}:base==="photo"?{it:CAMERA}:{it:0}; add(base,p.x,p.z,p.th,Object.assign({s:p.s,sd:p.sd,g:base},o)); } } }
  { let nb=0; for(let s=18;s<70&&nb<0;s+=5.5){ const p=place(s,[1.5,2.0],1.2); if(p){ add("board",p.x,p.z,p.th,{s:p.s,sd:p.sd}); nb++; } } }
  /* number 13: the marshal at the way out (r3d-exitgate.js): beside the mouth, on the side they do not come from, clear of their way and of every lane, on level ground, not right before the lens that looks at them */
  if(exit){ const g=exit.gate, l=exit.lane, c=Math.cos(g.th), s=Math.sin(g.th), P=exit.P, m=P[Math.max(0,Math.round(exit.kind==="tunnel"?(exit.L-14)/0.5:g.i-8))], from=Math.sign(-(m.x-g.x)*s+(m.z-g.z)*c)||1, LE=exit.lenses||[]; let b=null;
    for(const far of [3.5,0]) for(const sd of [-from,from]) for(const [a,w] of l?[[0.4,3.3],[-0.4,3.5],[1.2,3.4],[2.2,3.4]]:[[-1.15,3.35],[-1.7,3.3],[-0.75,3.7],[-0.8,4.3],[-1.6,4.3],[-0.8,5.2],[-1.8,5.2]]){ if(b) break; const x=g.x+c*a-s*w*sd, z=g.z+s*a+c*w*sd; if(ground(x,z).in>-0.35||exit.near(x,z)<1.7||LE[0]&&Math.hypot(LE[0].x-x,LE[0].z-z)<far||far&&steep(ground,x,z)) continue; b={x,z,sd}; }
    if(b) add("usher",b.x,b.z,Math.atan2(m.z-b.z,m.x-b.x),{sd:b.sd}); }
  const KC={crew:["#c9541c","#a89a2c","#3a3d46","#22543a","#c9541c","#7a1f24"],sec:["#a89a2c","#a89a2c","#9c9428"],med:["#a8362c","#a8362c","#b8b6ae"],photo:["#c9541c","#1d2a4a","#3a3d46","#a89a2c","#7a1f24","#e8e6e0","#22543a"]};
  try{ for(const d of gateFolk(C,Co,ground,steep)) add(d.k,d.x,d.z,d.th,{s:0,sd:d.sd,fc:d.fc}); }catch(e){}
  /* (2026-12-27) no two neighbours alike: each man's colour, build, pose and stance differ from the one placed before him (a group of two or three stands within a few metres) */
  let lc=-1, lb=0, lv=0; out.forEach((p,i)=>{ const L2=KC[p.k]?KC[p.k].length:SHIRT.length; let ci=(R()*L2)|0; if(ci===lc) ci=(ci+1)%L2; lc=ci; p.jk=p.fc||p.k==="photo"?1:0; p.c=lin(p.fc||(p.k==="usher"?VEST[i%2?2:0]:p.k==="post"?VEST[i%3]:p.k==="crew"?VEST[i%2?0:2]:KC[p.k]?KC[p.k][ci]:SHIRT[ci])); p.tr=p.k==="post"||p.k==="usher"?0:R()<0.45?1:0; p.ph=R()*TAU; p.w=0.7+0.7*R(); p.sc=1; p.sk=(R()*45)|0;
    p.b=(lb+1+((R()*3)|0))%4; lb=p.b; p.pv=(lv+1+((R()*5)|0))%6; lv=p.pv; p.wt=(i%2?1:-1)*(0.45+0.55*R()); p.kn=0; }); return out; }
/* 2026-12-26 (after a fall): THE AIDS: the marshals and medics who come to a man whose race is over (r3d-after.js menOf says where each of them is and what he does at this moment of the race): their poses. aid(k, colour, x, y, z, heading, speed, metres walked, since, what, his number, the clock) -> the figure */
const NAID=12, AIDC={m:lin("#c9541c"),d:lin("#b4b6b0"),s:lin("#a89a2c")};   /* (s: number 11, security in plain bright vests) */
function aidPose(p,col,x,y,z,h,v,g,since,act,ph,t){ p.x=x; p.y=y; p.z=z; p.th=h; p.c=AIDC[col]||AIDC.m; p.tr=0; p.side=0; p.ph=ph; p.v=v; p.gait=g*(v>2.5?2.7:3.9); p.item=0; p.fl=0; p.hp=-0.2; const s=Math.sin(p.gait)*Math.min(1,v/2), a=Math.sin(t*2.3+ph), b=Math.sin(t*1.7+2*ph), w=sstep(0,0.6,since), run=clamp((v-1.2)/3,0,1);
  let aP=0.10+0.04*a, aA=0.10, aE=0.30, bP=0.10-0.04*a, bA=0.10, bE=0.30, lean=0.04, cr=0, hy=0.35*Math.sin(t*0.4+ph), tw=0;
  if(act==="go"){ lean=0.06+0.18*run; aP=s*0.9; bP=-s*0.9; aE=bE=0.4+0.95*run; hy=0; }
  else if(act==="push"){ lean=0.42; aP=1.30; bP=1.30; aE=bE=0.30; aA=bA=0.02; hy=0; p.hp=0.1; }
  else if(act==="bars"){ lean=0.24; aP=0.95; aE=0.45; aA=-0.10; bP=1.15; bE=0.25; bA=-0.05; hy=0; }
  else if(act==="lift"){ const u=0.5+0.5*Math.cos(Math.min(PI,since*1.35)); lean=0.18+0.55*u*w; cr=0.42*u*w; aP=0.9+0.3*u; bP=0.9+0.3*u; aE=bE=0.2; hy=0; p.hp=-0.35; }
  else if(act==="ready"){ lean=0.14; aP=0.75+0.1*a; bP=0.7-0.1*a; aE=bE=0.6; hy=0; }
  else if(act==="kneel"){ cr=0.80*w; lean=0.34*w; aP=0.85+0.14*a; aE=0.55+0.2*b; bP=0.70+0.16*b; bE=0.70+0.18*a; aA=bA=0.02; hy=0.12*b; p.hp=-0.45; }
  else if(act==="help"){ cr=0.16; lean=0.34; aP=1.0; bP=1.0; aE=bE=0.35; hy=0; p.hp=-0.3; }
  else if(act==="esc0"||act==="esc1"){ lean=0.08; const inR=act==="esc0"; if(inR){ aP=0.55; aA=0.55; aE=0.65; bP=1.0; bE=1.2; } else { bP=0.55; bA=0.55; bE=0.65; aP=1.0; aE=1.2; } hy=inR?0.4:-0.4; }
  else if(act==="wrap"){ lean=0.30; aP=bP=1.15; aA=bA=-0.20; aE=bE=0.55; hy=0; p.hp=-0.1; }   /* (number 11: both arms round the man from behind) */
  else if(act==="pull"){ lean=-0.20; aP=bP=1.05; aA=bA=-0.15; aE=bE=0.50; hy=0; p.hp=-0.1; cr=0.10; }
  else if(act==="hold"){ lean=-0.06; aP=0.85; bP=0.80; aA=bA=-0.10; aE=bE=0.55; hy=0.25*Math.sin(t*0.9+ph); }
  else if(act==="block"){ lean=0.05; aP=1.20; bP=1.20; aA=bA=0.55; aE=bE=0.20; hy=0.3*Math.sin(t*1.3+ph); }   /* (the marshal between them, arms out) */
  else if(act==="lead"){ lean=0.0; aP=0.70; bP=0.55; aA=bA=-0.05; aE=bE=0.60; hy=0.2*Math.sin(t*0.7+ph); }
  else if(act==="flag"){ aP=0.62; aE=1.35; aA=0.18; bP=0.25; hy=0.55*Math.sin(t*0.5+ph); p.item=FLAGS.yellow; p.fl=0.5; if(since<26){ const q=t*4.6+ph; aP=2.55+0.12*Math.sin(q*0.5); aA=0.18+0.7*Math.sin(q); aE=0.25+0.18*Math.sin(q+0.8); p.fl=1.1; } }
  p.lean=lean; p.cr=cr; p.aP=aP; p.aA=aA; p.aE=aE; p.bP=bP; p.bA=bA; p.bE=bE; p.hy=hy; p.tw=tw; }

export function createCrew(C,look,q,opt){
  const ground=opt.ground, PR=opt.props||null, CLAIM=new Set(), SEENAT=new Map(), lo=!!q.lo, U={uT:{value:0}}, geo=figure(lo), mat=crewMat(U), A=posts(C,look,q,ground,opt.avoid,opt.exit), MAXN=A.length+2+NAID, AT=["iP","iL","iT","iR","iQ","iC","iD"], BUF=AT.map(k=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXN*4),4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k,a); return a; });
  const mesh=new THREE.Mesh(geo,mat); mesh.name="mx-crew"; mesh.frustumCulled=false; geo.instanceCount=0; const PXM=13, Co=CO(), ST={drawn:0,runs:0,steps:0};
  /* a person: home, where he is now, his pose (every number is eased toward what he wants) */
  const API={ex:null};   /* (number 13: ex() -> VIEW.exit, who comes to the way out next: r3d-cams.js sets it) */
  const mk=(d,i)=>({k:d.k,x0:d.x,z0:d.z,th0:d.th,x:d.x,z:d.z,y:0,th:d.th,s:d.s||0,sd:d.sd||1,c:d.c,tr:d.tr||0,ph:d.ph||0,w:d.w||1,v:0,gait:0,cr:0,crT:0,lean:0,tw:0,hy:0,hp:0,aP:0.1,aA:0.12,aE:0.25,bP:0.1,bA:0.12,bE:0.25,fl:0,flT:0,item:d.it!=null?d.it:d.k==="photo"?CAMERA:d.k==="board"?BOARD:d.k==="post"?FLAGS.yellow:0,near:-1,nd:99,sk:d.sk|0,job:null,tx:d.x,tz:d.z,hop:0,wait:0,up:0,i:i,on:true,yG:NaN,r:d.k==="photo"||d.k==="board"?1.6:2.6,see:-1,b:d.b|0,jk:d.jk|0,pv:d.pv|0,wt:d.wt||0,kn:0});
  const P=A.map(mk), F=[]; for(const p of P) p.yG=ground(p.x,p.z).y;
  const AID=[]; for(let i=0;i<NAID;i++){ const p=mk({k:"aid",x:0,z:0,th:0,c:AIDC.m},90+i); p.r=2.2; p.on=false; AID.push(p); } let nAid=0;
  API.aid=(M,col,x,y,z,h,v,g,since,act,ph,t)=>{ if(nAid<NAID) aidPose(AID[nAid++],col,x,y,z,h,v,g,since,act,ph,t); };   /* (said anew for every picture: race3d.js crashPose) */
  /* the starter on his stand and the marshal at a fall: race3d.js places and waves them as before */
  function flagman(o){ o=o||{}; const p=mk({k:o.marshal?"fall":"starter",x:0,z:0,th:0,c:lin(o.marshal?"#c9541c":"#b8b6b0"),tr:0,ph:0.4},P.length+F.length); p.item=FLAGS[o.marshal?"yellow":"white"]; p.amp=0; p.t=0; p.side=2; const grp=new THREE.Object3D(); p.grp=grp; F.push(p); /* (flag.scale.set(k, k, 1): a bigger cloth, up to 2.8 times: r3d-finish.js, the checkered flag at the winner) */ const flag={scale:{x:1,y:1,z:1,set(x,y,z){ this.x=x; this.y=y; this.z=z; p.fs=clamp((x-1)/4,0,0.45); }},position:{x:0,y:0,z:0}};
    return {grp,arm:null,flag,wave(t,a){ p.t=t; p.amp=a; },look(x,z){ p.lk=x!=null; if(p.lk){ p.lx=x; p.lz=z; } },setTex(t){ const k=t&&t.userData&&t.userData.flag; p.item=FLAGS[k]||FLAGS.red; }}; }
  const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
  /* the legs (2026-12-27): both soles always on the ground. Walking: the lowest foot is the ground. Standing: the weight on one leg, the other a step ahead with a bent knee, both feet planted (hip height H, each knee solved to reach it). Kneeling (a photographer when the riders are near, a man at a fallen rider): the front foot flat, the other knee and toes on the dirt, not a seat on thin air */
  const REACH=h=>0.43*Math.cos(h)+0.5, LEG=(h,k)=>0.43*Math.cos(h)+0.41*Math.cos(k-h)+0.09, PLANT=(h,k,f)=>{ const v=(f-0.43*Math.cos(h)-0.09)/0.41; return v>=1?k:h+(k>=h?1:-1)*Math.acos(Math.max(-1,v)); };
  function legs(p,k,i){ const a=BUF[1].array, D=BUF[6].array, o=i*4; let hL,hR,kL,kR,H;
    if(p.v>0.15){ const run=clamp((p.v-1.2)/3.4,0,1), A1=0.42+0.42*run, g=p.gait, s=Math.sin(g), c=Math.cos(g), b=(0.55+0.75*run); hL=s*A1+0.12*run; hR=-s*A1+0.12*run; kL=0.12+b*Math.max(0,c); kR=0.12+b*Math.max(0,-c); H=Math.max(LEG(hL,kL),LEG(hR,kR)); }
    else { const cr=clamp(p.cr,0,0.3), h0=cr*1.62, k0=cr*2.45, sh=0.03*Math.sin(p.ph+k*0.31*p.w), w=p.wt||0, aw=Math.abs(w), kn=Math.max(p.kn||0,clamp((p.cr-0.25)/0.45,0,1)), L=w>0;
      const hS=0.03+sh+h0, kS=0.05+k0, hX=0.02+0.15*aw+h0*0.9, kX=hX+0.08+k0*0.2; hL=L?hS:hX; kL=L?kS:kX; hR=L?hX:hS; kR=L?kX:kS;
      H=Math.min(LEG(L?hL:hR,L?kL:kR),REACH(L?hR:hL)-0.01);
      if(kn>0.01){ const fl=p.ph<PI, hF=1.62, kF=1.35, hB=0, kB=1.92; hL+=((fl?hF:hB)-hL)*kn; hR+=((fl?hB:hF)-hR)*kn; kL+=((fl?kF:kB)-kL)*kn; kR+=((fl?kB:kF)-kR)*kn; H+=(LEG(hF,kF)-H)*kn;
        const bk=clamp((kn-0.1)/0.4,0,1), fl2=fl; kL=fl2?PLANT(hL,kL,H):kL+(PLANT(hL,kL,H)-kL)*(1-bk); kR=fl2?kR+(PLANT(hR,kR,H)-kR)*(1-bk):PLANT(hR,kR,H); }
      else { kL=PLANT(hL,kL,H); kR=PLANT(hR,kR,H); } }
    a[o]=hL; a[o+1]=hR; a[o+2]=kL; a[o+3]=kR; D[o]=HIP-H; D[o+1]=p.b|0; D[o+2]=H; D[o+3]=p.jk|0; return H-HIP; }
  function write(p,i,tw){ let o=i*4, a=BUF[0].array; const dy=legs(p,tw,i); a[o]=p.x; a[o+1]=p.y+dy; a[o+2]=p.z; a[o+3]=p.th; a=BUF[2].array; a[o]=p.lean; a[o+1]=p.tw; a[o+2]=p.hy; a[o+3]=p.hp; a=BUF[3].array; a[o]=p.aP; a[o+1]=p.aA; a[o+2]=p.aE; a[o+3]=p.fl; a=BUF[4].array; a[o]=p.bP; a[o+1]=p.bA; a[o+2]=p.bE; a[o+3]=p.item+(p.fs||0); a=BUF[5].array; a[o]=p.c[0]; a[o+1]=p.c[1]; a[o+2]=p.c[2]; a[o+3]=p.tr+(p.side||0)+0.01*(p.sk|0); }   /* (side 2: his cloth hangs out to the side of the pole, not to the front) */
  /* can he walk from here to there without setting foot on a lane (the last metre does not count) and without climbing the side of a jump (nothing steeper than 39 degrees)? */
  function freeWay(x0,z0,x1,z1){ const d=Math.hypot(x1-x0,z1-z0), n=Math.ceil(d/0.8); let y=ground(x0,z0).y; for(let k=1;k<=n;k++){ const u=k/n, g=ground(x0+(x1-x0)*u,z0+(z1-z0)*u); if((1-u)*d>=1.0&&g.in>-0.35||Math.abs(g.y-y)>0.8*d/n) return false; y=g.y; } return true; }
  let turn=0, SEEN=new Map();
  function jobs(RST){ /* a fall: the nearest marshal who can get there runs to the edge of the lane beside him */
    for(let i=0;i<RST.length;i++){ const st=RST[i], cr=st&&st.crash; if(!cr){ if(SEEN.has(i)) SEEN.delete(i); continue; } if(SEEN.has(i)||cr.t<0.5||cr.t>5) continue; SEEN.set(i,1); let b=null; for(let g=0,lo2=0;g<2&&!b;g++){ let p=null, d=34; for(const c of P){ if(c.k!=="post"||c.job) continue; const q2=Math.hypot(cr.hx-c.x,cr.hz-c.z); if(q2<d&&q2>Math.max(2,lo2+1e-6)){ d=q2; p=c; } } if(!p) break; lo2=d; const dx=cr.hx-p.x, dz=cr.hz-p.z;   /* (the two nearest are asked) */ let u=0, x=0, z=0; for(let k=20;k>0;k--){ const w=k/20; if(ground(p.x+dx*w,p.z+dz*w).in>=-0.45) continue; x=p.x+dx*w*(1-1.1/d); z=p.z+dz*w*(1-1.1/d); if(!steep(ground,x,z)){ u=w; break; } } if(u===0||d*(1-u)>5.5||!freeWay(p.x,p.z,x,z)) continue; b=p; b.jx=x; b.jz=z; } if(b){ b.job={i:i}; b.tx=b.jx; b.tz=b.jz; b.wait=0.3; ST.runs++; } }
    for(const p of P) if(p.job){ const st=RST[p.job.i], cr=st&&st.crash; if(!cr||cr.t>16){ p.job=null; p.tx=p.x0; p.tz=p.z0; p.wait=0.8; } } }
  const E=(a,b,k)=>a+(b-a)*k;
  /* the track crew set a block that a rider has knocked out of its row back on its place: one that lies still for 14 s, outside the lanes, with no rider within 12 m: the nearest man walks to it, bends, sets it back, walks home */
  function fixer(p,dt,tw,RST){ const f=p.fx; const near=(x,z)=>{ if(RST) for(let i=0;i<RST.length;i++){ const st=RST[i]; if(st&&st.visible!==false&&Math.hypot(st.x-x,st.z-z)<12) return true; } return false; };
    if(!f){ if((turn+p.i)%24!==0||p.wait>0||p.hop>0||p.job||!RST) return; const b=PR.stray(p.x0,p.z0,26); if(b<0||CLAIM.has(b)) return; const q2=PR.pose(b), g=ground(q2.x,q2.z); if(g.in>0.9||near(q2.x,q2.z)){ SEENAT.delete(b); return; }
      if(!SEENAT.has(b)){ SEENAT.set(b,tw); return; } if(tw-SEENAT.get(b)<14) return; const dx=p.x-q2.x, dz=p.z-q2.z, l=Math.hypot(dx,dz)||1, a0=Math.atan2(dz,dx); let x=0, z=0, ok=false; for(const da of [0,0.9,-0.9,1.8,-1.8,PI]){ x=q2.x+Math.cos(a0+da)*0.95; z=q2.z+Math.sin(a0+da)*0.95; const gg=ground(x,z); if(gg.in<-0.25&&!steep(ground,x,z)&&freeWay(p.x,p.z,x,z)){ ok=true; break; } } if(!ok){ SEENAT.set(b,tw+30); return; }
      p.fx={b:b,ph:0,t:0,x:q2.x,z:q2.z}; CLAIM.add(b); p.tx=x; p.tz=z; p.wait=0; return; }
    if(near(f.x,f.z)&&f.ph===0){ CLAIM.delete(f.b); SEENAT.delete(f.b); p.fx=null; p.tx=p.x0; p.tz=p.z0; p.wait=1.5; return; }
    if(f.ph===0){ if(Math.hypot(p.tx-p.x,p.tz-p.z)<0.3){ f.ph=1; f.t=0; } }
    else { f.t+=dt; p.tx=p.x; p.tz=p.z; if(f.t>1.9){ PR.putBack(f.b); CLAIM.delete(f.b); SEENAT.delete(f.b); p.fx=null; p.tx=p.x0; p.tz=p.z0; p.wait=1.2; } } }
  function live(p,dt,tw,RST){
    if(PR&&p.k==="crew") fixer(p,dt,tw,RST);
    /* who comes by: the nearest rider, looked for every fourth frame */
    if(RST&&(turn+p.i)%4===0){ let b=-1, bd=1e9; for(let i=0;i<RST.length;i++){ const st=RST[i]; if(!st||st.visible===false) continue; const cr=st.crash, dx=(cr?cr.hx:st.x)-p.x, dz=(cr?cr.hz:st.z)-p.z; let d=dx*dx+dz*dz; if(p.job&&i===p.job.i) d*=0.04; else if(!cr){ const ap=-(dx*Math.cos(st.th)+dz*Math.sin(st.th)); if(ap<0) d*=2.2; } if(d<bd){ bd=d; b=i; } } p.near=b; p.nd=Math.sqrt(bd); }
    /* (2026-12-26, the blue flag: a man about to be lapped comes up to this post: he is shown it until he is by. The colour changes while the cloth hangs rolled) */
    if(p.k==="post"&&RST&&(turn+p.i)%4===0){ let b=-1, bd=FARB*FARB; if(!p.job) for(let i=0;i<RST.length;i++){ const st=RST[i]; if(!st||!st.blue||st.visible===false||st.crash) continue; const dx=st.x-p.x, dz=st.z-p.z, d=dx*dx+dz*dz; if(d<bd&&CO().wrap(C,p.s+2-st.s)<FARB+2){ bd=d; b=i; } } if(b>=0){ p.near=b; p.nd=Math.sqrt(bd); p.bl=1.2; } }
    if(p.bl>0) p.bl-=dt;
    if(p.k==="usher"){ const X=API.ex?API.ex():null, n2=X&&X.on?X.next():-1; if(n2>=0&&RST&&RST[n2]&&RST[n2].visible!==false){ p.near=n2; p.go=1; } else p.go=0; }   /* (who comes next is his man) */
    const st=RST&&p.near>=0?RST[p.near]:null, tx=st?(st.crash?st.crash.hx:st.x):p.x+Math.cos(p.th0)*9, tz=st?(st.crash?st.crash.hz:st.z):p.z+Math.sin(p.th0)*9, ty=st?st.y+0.9:p.y+1.4, dx=tx-p.x, dz=tz-p.z, d=Math.sqrt(dx*dx+dz*dz);
    /* walking: to a job, back home, a step back from a bike that comes too close */
    if(p.hop>0){ p.hop-=dt; if(p.hop<=0&&!p.job){ p.tx=p.x0; p.tz=p.z0; } } else if(st&&!st.crash&&!p.job&&d<2.7&&st.v>5&&Math.abs(-dx*Math.sin(st.th)+dz*Math.cos(st.th))<1.75){ p.hop=1.3+0.5*p.w; ST.steps++; const l=d||1, bx=p.x-dx/l*0.95, bz=p.z-dz/l*0.95; if(ground(bx,bz).in<-0.6&&!steep(ground,bx,bz)){ p.tx=bx; p.tz=bz; } }
    if(p.wait>0) p.wait-=dt; const wx=p.tx-p.x, wz=p.tz-p.z, wd=Math.sqrt(wx*wx+wz*wz), go=wd>0.12&&p.wait<=0, vT=go?Math.min(p.job||p.run?5.2:p.hop>0?2.6:1.5,wd*3):0; p.v=E(p.v,vT,Math.min(1,dt*6)); let face; if(p.v>0.1&&wd>1e-3){ const m=Math.min(wd,p.v*dt); p.x+=wx/wd*m; p.z+=wz/wd*m; p.gait+=m*(p.v>2.5?2.7:3.9)*(p.hop>0&&!p.job?-1:1); const g=ground(p.x,p.z).y; p.yG=p.yG!==p.yG?g:E(p.yG,g,Math.min(1,dt*12)); face=p.hop>0&&!p.job?Math.atan2(dz,dx):Math.atan2(wz,wx); } else { const a=Math.atan2(dz,dx), da=wrap(a-p.th0); face=p.job||p.run===1?a:p.th0+clamp(da,-1.15,1.15)*(d<40?1:0.3); if(p.k==="usher"&&p.go) face=a; }
    if(p.yG!==p.yG) p.yG=ground(p.x,p.z).y; p.y=p.yG; { const df=wrap(face-p.th), r=(p.v>0.6?7:p.k==="photo"?3.4:2.2)*dt; p.th=wrap(p.th+clamp(df*Math.min(1,dt*7),-r,r)); }
    const seen=wrap(Math.atan2(dz,dx)-p.th), k6=Math.min(1,dt*7), k3=Math.min(1,dt*3.2), idle=Math.sin(tw*0.43*p.w+p.ph), id2=Math.sin(tw*0.27*p.w+p.ph*2.1); p.hy=E(p.hy,clamp(seen,-1.15,1.15)*(d<60?0.86:0.2)+0.12*id2,k6); p.hp=E(p.hp,clamp(Math.atan2(ty-p.y-1.65,Math.max(1,d)),-0.6,0.6),k3); p.tw=E(p.tw,clamp(seen*0.32,-0.4,0.4),k3);
    const walk=p.v>0.4, sw=Math.sin(p.gait)*Math.min(1,p.v/2);
    let aP=0.10+0.05*idle, aA=0.10, aE=0.30, bP=0.08-0.05*idle, bA=0.10, bE=0.30, lean=0.03+0.02*id2, cr=0, fl=0, kn=0;
    if(p.k==="post"){ const fallen=!!p.job, danger=st&&(st.crash&&d<42); fl=0.55+0.25*idle; aP=0.62; aE=1.35+0.1*idle; aA=0.18;   /* the flag held ready in front of him */
      const blue=p.bl>0&&!fallen&&!danger&&!walk, col=blue?FLAGS.blue:FLAGS.yellow; if(p.item!==col){ if(p.fl<0.16||fallen||danger) p.item=col; else fl=-0.3; }
      if(blue&&p.item===col){ const t=tw*3.6+p.ph; aP=2.05+0.10*Math.sin(t*0.5); aA=0.30+0.62*Math.sin(t); aE=0.30+0.16*Math.sin(t+0.8); fl=1.1; bP=0.2; lean=0.12; ST.blue=(ST.blue||0)+1; }
      if(fallen&&!walk||danger&&!walk){ const t=tw*5.1+p.ph; aP=2.75+0.12*Math.sin(t*0.5); aA=0.18+0.78*Math.sin(t); aE=0.22+0.18*Math.sin(t+0.8); fl=1.15; bP=1.0+0.5*Math.sin(t*0.6+1); bA=0.55; bE=0.5; if(fallen&&wd<0.3) cr=0.16; lean=0.10; }
      else if(st&&d<9&&!walk) lean=-0.05; }
    else if(p.k==="photo"){ const close=st&&d<26; cr=0.03; kn=close?1:0; fl=close?1:0; aP=close?1.42:0.55; aE=close?1.78:1.5; aA=0.10; bP=close?1.50:0.6; bE=close?1.62:1.4; bA=-0.10; lean=close?0.20:0.10; p.hp*=0.8; }
    else if(p.k==="board"){ if(st&&!st.crash&&d<24&&d>3) p.up=2.2; if(p.up>0) p.up-=dt; const u=p.up>0; aP=u?2.72+0.10*Math.sin(tw*3.1+p.ph):0.12; aE=u?0.20:0.22; aA=u?0.05:0.12; bP=u?0.5:0.9; bE=u?1.0:1.3; bA=0.25; lean=u?0.10:0.03; if(p.run===1&&!walk&&wd<0.4){ const t=tw*7.3+p.ph; aP=2.62+0.22*Math.sin(t); aE=0.25; bP=1.30+0.30*Math.sin(t*0.8); bA=0.10; bE=0.30; lean=0.16; } }   /* (number 31: his rider has won: r3d-joy.js sent him; the board up, a hand on his man's back) */
    else if(p.k==="usher"&&p.go&&d<46&&!walk){ /* the near arm sweeps from the rider to the mouth: this way, in; the other one is up and keeps them coming */ const u0=(tw*0.78+p.ph)%1, u=u0<0.62?sstep(0,0.62,u0):1-sstep(0.62,1,u0), sP=1.62*(1-u)+0.12, sA=0.16+1.28*u, sE=0.14+0.55*Math.sin(u*PI)*(u0<0.62?0.5:1), w=tw*4.4+p.ph, hP=2.35+0.35*Math.sin(w), hA=0.28+0.16*Math.sin(w*0.5), hE=0.45+0.40*Math.sin(w+0.9); if(p.sd>0){ aP=sP; aA=sA; aE=sE; bP=hP; bA=hA; bE=hE; } else { bP=sP; bA=sA; bE=sE; aP=hP; aA=hA; aE=hE; } lean=0.05+0.05*u; p.tw=E(p.tw,(p.sd>0?1:-1)*0.45*u,k6); }
    else if(p.fx&&p.fx.ph===1){ const u=Math.sin(Math.min(1,p.fx.t/1.9)*PI); lean=0.18+0.5*u; cr=0.45*u; aP=0.9+0.4*u; bP=0.9+0.4*u; aE=bE=0.25; aA=bA=0.02; p.hy=0; p.hp=-0.4; }   /* (bent over the block) */
    else if(p.k==="crew"||p.k==="sec"||p.k==="med"){ const rk=st&&!st.crash&&d<30, fold=p.k!=="crew"||p.item<12, hips=p.k==="med"&&p.sk%2===0;   /* (arms folded or on the hips; a rake or a shovel in one hand that is worked now and then while nobody comes) */
      if(fold){ const pv=p.pv, sw2=Math.sin(tw*0.9*p.w+p.ph*3);   /* (six ways to stand about, never the same as the man beside him) */
        if(pv===0){ aP=0.50; aA=-0.22; aE=1.55; bP=0.46; bA=-0.22; bE=1.6; }
        else if(pv===1||hips&&pv===3){ aP=0.12; aA=0.50; aE=0.95; bP=0.12; bA=0.50; bE=0.95; }
        else if(pv===2){ aP=0.52; aA=-0.22; aE=1.5; bP=1.05+0.05*sw2; bA=-0.08; bE=2.05; }
        else if(pv===3){ aP=0.30; aA=0.10; aE=1.0; bP=0.12; bA=0.06; bE=0.25; }
        else if(pv===4){ aP=0.12; aA=0.50; aE=0.95; bP=1.55; bA=0.04; bE=1.9; }
        else { aP=0.22; aA=0.08; aE=0.35; bP=1.30+0.12*sw2; bA=0.30; bE=0.30+0.15*sw2; }
        lean=-0.02+0.03*idle+(pv===3?0.05:0); if(p.k==="med"&&!rk) p.hp-=0.25; }
      else { const w=Math.sin(tw*0.6*p.w+p.ph), dig=w>0.55&&!rk?(w-0.55)/0.45:0, sw=Math.sin(tw*3.2+p.ph)*dig; aP=0.40+0.5*dig+0.3*sw; aE=0.35+0.5*dig; aA=0.14; bP=0.30+0.5*dig; bE=0.6+0.4*dig; bA=-0.08; lean=0.03+0.26*dig; cr=0.10*dig; if(rk&&d<14){ aP=0.15; aE=0.25; lean=0.02; } } }
    if(p.hop>0&&!p.job&&p.k!=="photo"){ bP=1.1; bA=0.7; bE=0.5; lean=-0.16; }
    if(walk){ lean=p.v>2.5?0.24:0.07; bP=-sw*0.9; bE=p.v>2.5?1.35:0.4; bA=0.12; if(p.k!=="board"&&p.k!=="photo"){ aP=sw*0.8+0.2; aE=p.v>2.5?1.35:0.8; } cr=0; }
    p.aP=E(p.aP,aP,Math.min(1,dt*(fl>1?16:7))); p.aA=E(p.aA,aA,Math.min(1,dt*(fl>1?18:7))); p.aE=E(p.aE,aE,k6); p.bP=E(p.bP,bP,k6); p.bA=E(p.bA,bA,k6); p.bE=E(p.bE,bE,k6); p.lean=E(p.lean,lean,k6); p.cr=E(p.cr,cr,k3); p.kn=E(p.kn||0,kn,k3); p.fl=E(p.fl,fl,k3); }
  /* the starter and the marshal at a fall: they stand where race3d.js puts them and wave with its clock */
  function waveMan(p,dt,tw){ const g=p.grp, a=Math.min(1.3,p.amp), t=p.t, mar=p.k==="fall", k=Math.min(1,dt*12); p.x=mar?p.bx:g.position.x; p.y=mar?p.by:g.position.y; p.z=mar?p.bz:g.position.z; p.th=PI/2-g.rotation.y; const s=Math.sin(t*(mar?5.2:6)), c=Math.sin(t*(mar?5.2:6)+0.9);
    p.aP=E(p.aP,a>0.2?2.72+0.14*Math.sin(t*2.6):0.75,k); p.aA=E(p.aA,a>0.2?0.16+(mar?0.82:0.70)*s*a:0.16,Math.min(1,dt*20)); p.aE=E(p.aE,a>0.2?0.26+0.2*c*a:1.3,k); p.fl=0.35+0.85*a; p.tw=0.16*s*a; p.lean=0.05+0.04*c*a; p.bP=0.25+0.18*Math.sin(t*1.3)+(mar?0.7*a:0); p.bA=mar?0.5*a:0.12; p.bE=0.5; p.hy=p.lk?E(p.hy,clamp(wrapA(Math.atan2(p.lz-p.z,p.lx-p.x)-p.th),-1.3,1.3),Math.min(1,dt*7)):0.25*Math.sin(tw*0.5); if(p.lk) p.tw+=0.3*p.hy; p.hp=-0.05; p.v=0; p.cr=0.03; }   /* (look(x, z): his head follows the rider coming to his flag: r3d-finish.js) */
  const wrapA=a=>{ a=(a+PI)%TAU; return (a<0?a+TAU:a)-PI; };
  /* the marshal at a fall comes running from as far as six metres outside (as far as there is room and no wall of dirt), his flag up, and waves from the edge of the lane */
  const FL=C.kind!=="outdoor"&&C.layout&&C.layout.floor||null, wall=(x,z)=>FL!==null&&(x<FL[0]+0.7||x>FL[1]-0.7||z<FL[2]+0.7||z>FL[3]-0.7), SIDE=[0,PI/4,-PI/4,PI/2,-PI/2];
  /* race3d.js names his place 1.5 m outside the edge, whatever the dirt does there (on the side of a jump he stood in it up to the waist): he stands on the nearest ground that bears a man, out along his way first, then to the sides (mostly half a metre away, between two jumps up to six; nowhere: the least steep place), no nearer to a lane than 0.8 m or than he was; and on the ground, not on a height worked out for a slope. Beside a tunnel jump ground() is the bridge above him: more than 1.5 m over or under the height of his lane does not count */
  function bears(x,z,y){ return Math.abs(ground(x,z).y-y)>1.5?9:rise(ground,x,z); }
  function foot(p,g){ let b=bears(g.x,g.z,g.y); const lim=Math.max(-0.8,ground(g.x,g.z).in+0.1); p.bx=g.x; p.bz=g.z; for(let k=0;k<80&&b>STEEP;k++){ const r=0.5+0.5*Math.floor(k/5), a=SIDE[k%5], c=Math.cos(a), s=Math.sin(a), x=g.x+(p.ux*c-p.uz*s)*r, z=g.z+(p.uz*c+p.ux*s)*r; if(ground(x,z).in>lim||wall(x,z)) continue; const h=bears(x,z,g.y); if(h<b){ b=h; p.bx=x; p.bz=z; } } p.by=b<9?ground(p.bx,p.bz).y:g.y; }
  function runIn(p,dt){ const g=p.grp.position, th=PI/2-p.grp.rotation.y, far=p.vis!==1||Math.hypot(g.x-p.gx,g.z-p.gz)>3; if(far||g.x!==p.nx||g.z!==p.nz){ p.nx=g.x; p.nz=g.z; p.ux=-Math.cos(th); p.uz=-Math.sin(th); foot(p,g); }
    if(far){ p.vis=1; p.gx=g.x; p.gz=g.z; let m=0, y0=p.by; for(let q=1;q<=6;q++){ const x=p.bx+p.ux*q, z=p.bz+p.uz*q, h=ground(x,z), y=h.y; if(h.in>-0.5||Math.abs(y-y0)>0.8||wall(x,z)) break; m=q; y0=y; } p.off=m; ST.runs+=m>1?1:0; }
    if(!(p.off>0.05)){ p.off=0; return false; } const st=Math.min(p.off,5.0*dt); p.off-=st; p.gait+=st*2.7; p.v=p.off>0.4?4.6:1.6; p.x=p.bx+p.ux*p.off; p.z=p.bz+p.uz*p.off; p.y=ground(p.x,p.z).y; p.th=Math.atan2(-p.uz,-p.ux); const s=Math.sin(p.gait); p.lean=0.26; p.aP=E(p.aP,2.35+0.2*s,Math.min(1,dt*14)); p.aA=0.25; p.aE=0.45; p.bP=-s*0.9; p.bA=0.12; p.bE=1.35; p.fl=1.1; p.tw=0; p.hy=0; p.hp=0; p.cr=0; return true; }
  /* who is in the picture: a ball round him with all he holds (p.r; the pole and the cloth reach 2.2 m from his shoulder, a bigger cloth further) against the four sides of the picture as the lens draws it now (its shift in the start shot too); smaller than PXM of
     720 lines or in the lens (under 2.5 m) he is not drawn. Everybody else is, two or three men on average. (Never again "at most eight, the nearest": it counted those beside the picture, and men in plain view came and went in the middle of a shot; nor 24 lines on the TV:
     there the small ones came and went with every zoom) */
  let VM=null, cX=0, cY=0, cZ=0, far2=0, kx=1, ky=1, sx=0, sy=0, nR=1, nL=1, nU=1, nD=1;
  function lens(cam){ cam.updateMatrixWorld(); VM=cam.matrixWorldInverse.elements; const M=cam.projectionMatrix.elements, f=1.75*360/PXM*M[5]; cX=cam.position.x; cY=cam.position.y; cZ=cam.position.z; far2=f*f; kx=M[0]; ky=M[5]; sx=M[8]; sy=M[9]; nR=Math.sqrt(kx*kx+(1+sx)*(1+sx)); nL=Math.sqrt(kx*kx+(1-sx)*(1-sx)); nU=Math.sqrt(ky*ky+(1+sy)*(1+sy)); nD=Math.sqrt(ky*ky+(1-sy)*(1-sy)); }
  function inPic(p){ const dx=p.x-cX, dy=p.y+1-cY, dz=p.z-cZ, d2=dx*dx+dy*dy+dz*dz; if(d2>=far2||d2<=6.3) return false; const r=p.r+3.9*(p.fs||0), y=p.y+1.3, X=VM[0]*p.x+VM[4]*y+VM[8]*p.z+VM[12], Y=VM[1]*p.x+VM[5]*y+VM[9]*p.z+VM[13], D=-(VM[2]*p.x+VM[6]*y+VM[10]*p.z+VM[14]);
    return D>-r&&kx*X-(1+sx)*D<r*nR&&-kx*X-(1-sx)*D<r*nL&&ky*Y-(1+sy)*D<r*nU&&-ky*Y-(1-sy)*D<r*nD; }
  function frame(dt,tw,T,RST,cam){ U.uT.value=tw%600; turn++; dt=Math.min(dt,0.12); let n=0; lens(cam);
    if(dt>0&&RST) jobs(RST); for(const p of P){ if(dt>0||p.first!==1){ p.first=1; live(p,dt>0?dt:0.001,tw,RST); } p.see=p.hid!==1&&inPic(p)?1:-1; if(p.see>0) write(p,n++,tw); }
    for(const p of F){ if(!p.grp.visible){ p.vis=0; continue; } if(p.k!=="fall"||!runIn(p,dt)) waveMan(p,dt||0.016,tw); if(inPic(p)) write(p,n++,tw); }
    for(let i=0;i<nAid;i++) if(inPic(AID[i])) write(AID[i],n++,tw); nAid=0;
    geo.instanceCount=n; mesh.visible=n>0; ST.drawn=n; if(n) for(const a of BUF){ a.clearUpdateRanges(); a.addUpdateRange(0,n*4); a.needsUpdate=true; } }
  /* at a cut: whoever stands between the lens and the riders, or right before a lens that stands still (7 m: a man's back), is left out for this whole shot (nobody pops in or out during one) */
  function clear(e,way){ let n=0; const still=!!(way&&way.n); for(const p of P){ if(p.mine===1){ p.hid=0; continue; } if(p.k==="usher"){ p.hid=(p.x-e.x)*(p.x-e.x)+(p.z-e.z)*(p.z-e.z)<6.8?1:0; n+=p.hid; continue; }   /* (number 13: he belongs in the picture of the way out: he stands on the side nobody comes from) */ p.hid=still&&(p.x-e.x)*(p.x-e.x)+(p.z-e.z)*(p.z-e.z)<49||inTheWay(e,way,p.x,p.z,p.k==="post"?0.6:0.45,p.y,p.y+(p.k==="post"||p.k==="board"?2.35:1.85))?1:0; n+=p.hid; } ST.hid=n; return n; }
  function reset(){ SEEN.clear(); CLAIM.clear(); SEENAT.clear(); for(const p of P) p.fx=null; for(const p of P){ p.hid=0; p.x=p.x0; p.z=p.z0; p.th=p.th0; p.tx=p.x0; p.tz=p.z0; p.job=null; p.hop=0; p.v=0; p.yG=ground(p.x,p.z).y; p.up=0; } }
  return Object.assign(API,{mesh,frame,flagman,reset,clear,people:P,flagmen:F,free:freeWay,stats:()=>({people:P.length,drawn:ST.drawn,tris:geo.userData.tris,runs:ST.runs,steps:ST.steps,hid:ST.hid||0,blue:ST.blue||0})}); }
