/* MOTOCROSS WAR 3D - THE FURNITURE OF A RACE DAY (2026-12-27, the owner: "everything that stands beside the track"): the medic post (a tent, a quad with a stretcher), the water truck, a generator with a lamp tower, pop-up tents,
   stacks of tyres, straw, bins, cable ramps, a sack barrow. Everything is plain boxes, prisms and rings in vertex colours: ONE draw call, built once when the world is built, nothing moves, nothing is allocated per frame. Every thing
   stands on its own place (the ground under all its corners is read, never on a lane, never within reach of a crew man), with dirt up its first 30 cm and a soft contact shadow (a ring of alpha under it).
   Where they stand: next to the crew (r3d-crew.js: the medics get their quad, the track crew their barrow and bin), and a few clear places along the outer side of the course. The TV's: about 3,000 triangles; above: the same, rings with
   more sides. Seeded (rngf): the same course makes the same furniture. No logos, no lettering. ES module (three.js r160).
   createSite(C, look, q, {ground(x, z) -> {y, in}, avoid: [{x, z, hw}], exit, people}) -> {mesh, stats(), items} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,rngf} from "./r3d-util.js";
import {siteUp} from "./r3d-era-looks.js";   /* (the things of the time: no pop-up tent, quad or lamp tower in the old years) */
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
const DIRT=lin("#5a4332"), DUST=lin("#7a6652");

/* ---------------- a bag of triangles with colour and alpha; every shape is placed with a frame (x, y, z, turn) ---------------- */
function Bag(){ this.P=[]; this.N=[]; this.C=[]; this.I=[]; this.tris=0; this.f=[0,0,0,1,0]; this.hi=true; }
Bag.prototype.at=function(x,y,z,th){ this.f=[x,y,z,Math.cos(th),Math.sin(th)]; return this; };
Bag.prototype.w=function(a,b,h){ const f=this.f; return [f[0]+f[3]*a-f[4]*b,f[1]+h,f[2]+f[4]*a+f[3]*b]; };   /* (a: along, b: across, h: up) */
Bag.prototype.n=function(a,b,h){ const f=this.f; return [f[3]*a-f[4]*b,h,f[4]*a+f[3]*b]; };
/* dirt up the foot: the colour of a vertex at height h over the ground is mixed with dirt */
Bag.prototype.v=function(p,n,c,a){ const h=p[1]-this.f[1], D=this.dh||0.34, k=h<D?(1-Math.max(0,h)/D)*0.55:0, l=Math.hypot(n[0],n[1],n[2])||1; this.P.push(p[0],p[1],p[2]); this.N.push(n[0]/l,n[1]/l,n[2]/l); if(a==null||a===1){ const d=this.du||0.20; c=[(c[0]+(DUST[0]-c[0])*d)*0.84,(c[1]+(DUST[1]-c[1])*d)*0.84,(c[2]+(DUST[2]-c[2])*d)*0.84]; }   /* (everything has stood in the dust of a race day) */
  this.C.push(c[0]+(DIRT[0]-c[0])*k,c[1]+(DIRT[1]-c[1])*k,c[2]+(DIRT[2]-c[2])*k,a==null?1:a); return this.P.length/3-1; };
Bag.prototype.quad=function(a,b,c,d,n,col,al){ const i=this.v(a,n,col,al); this.v(b,n,col,al); this.v(c,n,col,al); this.v(d,n,col,al); this.I.push(i,i+1,i+2,i,i+2,i+3); this.tris+=2; return this; };
/* a quad whose lower part (under 34 cm) is cut into its own band so that the dirt can climb it */
Bag.prototype.wall=function(a,b,c,d,n,col){ const h=Math.min(this.f[1]+0.34,Math.min(c[1],d[1])-0.02)-a[1]; if(c[1]-a[1]<0.45||h<0.05) return this.quad(a,b,c,d,n,col); const m1=[a[0]+(d[0]-a[0])*h/(d[1]-a[1]),a[1]+h,a[2]+(d[2]-a[2])*h/(d[1]-a[1])], m2=[b[0]+(c[0]-b[0])*h/(c[1]-b[1]),b[1]+h,b[2]+(c[2]-b[2])*h/(c[1]-b[1])]; this.quad(a,b,m2,m1,n,col); return this.quad(m1,m2,c,d,n,col); };
/* a box: a0..a1 along, b0..b1 across, h0..h1 up; the colours of the sides, the top */
Bag.prototype.box=function(a0,a1,b0,b1,h0,h1,col,top,notop){ const p=(a,b,h)=>this.w(a,b,h), t=top||col ; this.wall(p(a0,b1,h0),p(a1,b1,h0),p(a1,b1,h1),p(a0,b1,h1),this.n(0,1,0),col); this.wall(p(a1,b0,h0),p(a0,b0,h0),p(a0,b0,h1),p(a1,b0,h1),this.n(0,-1,0),col);
  this.wall(p(a1,b1,h0),p(a1,b0,h0),p(a1,b0,h1),p(a1,b1,h1),this.n(1,0,0),col); this.wall(p(a0,b0,h0),p(a0,b1,h0),p(a0,b1,h1),p(a0,b0,h1),this.n(-1,0,0),col); if(!notop) this.quad(p(a0,b1,h1),p(a1,b1,h1),p(a1,b0,h1),p(a0,b0,h1),[0,1,0],t); return this; };
/* a ring: axis 0 stands up (a tyre, a drum): h0..h1 high; axis 1 lies along (a tank): a+h0 .. a+h1, its middle cy up; axis 2 lies across (a wheel): b+h0 .. b+h1; r the radius (r1 at the far end), n sides, top = the colour of its lid (null: open) */
Bag.prototype.drum=function(a,b,h0,h1,r,n,col,top,axis,r1,cy){ r1=r1==null?r:r1; axis=axis||0; cy=cy==null?r:cy; const P=(t,u,rr)=>{ const c=Math.cos(u)*rr, s=Math.sin(u)*rr; return axis===0?this.w(a+c,b+s,t):axis===1?this.w(a+t,b+c,cy+s):this.w(a+c,b+t,cy+s); }, N=u=>axis===0?this.n(Math.cos(u),Math.sin(u),0):axis===1?this.n(0,Math.cos(u),Math.sin(u)):this.n(Math.cos(u),0,Math.sin(u));
  for(let i=0;i<n;i++){ const u0=i/n*TAU, u1=(i+1)/n*TAU; this.quad(P(h0,u0,r),P(h0,u1,r),P(h1,u1,r1),P(h1,u0,r1),N((u0+u1)/2),col); }
  if(top!==null){ const T=top||col; for(const e of [0,1]){ const t=e?h1:h0, R=e?r1:r, nu=axis===0?[0,e?1:-1,0]:axis===1?this.n(e?1:-1,0,0):this.n(0,e?1:-1,0); if(axis===0&&!e) continue; const c0=axis===0?this.w(a,b,t):axis===1?this.w(a+t,b,cy):this.w(a,b+t,cy), k=this.v(c0,nu,T); for(let i=0;i<n;i++){ const x=this.v(P(t,i/n*TAU,R),nu,T), y=this.v(P(t,(i+1)/n*TAU,R),nu,T); if(e) this.I.push(k,x,y); else this.I.push(k,y,x); this.tris++; } } } return this; };
/* a roof or a canopy: a four-sided pyramid, its eaves at h0, its peak at h1, a valance of 12 cm */
Bag.prototype.roof=function(a0,a1,b0,b1,h0,h1,col,col2){ const pk=this.w((a0+a1)/2,(b0+b1)/2,h1), P=[this.w(a0,b0,h0),this.w(a1,b0,h0),this.w(a1,b1,h0),this.w(a0,b1,h0)];
  for(let i=0;i<4;i++){ const A=P[i], B=P[(i+1)%4], n=[(A[0]+B[0])/2-pk[0],0.9,(A[2]+B[2])/2-pk[2]], c=i%2?col2||col:col; const i0=this.v(A,n,c), i1=this.v(B,n,c), i2=this.v(pk,n,c); this.I.push(i0,i1,i2); this.tris++;
    const lo=[A[0],A[1]-0.14,A[2]], lo2=[B[0],B[1]-0.14,B[2]], nn=[(A[0]+B[0])/2-pk[0],0,(A[2]+B[2])/2-pk[2]]; this.quad(lo,lo2,B,A,nn,c); } return this; };
/* a pole between two points */
Bag.prototype.pole=function(p,q,r,col){ const dx=q[0]-p[0], dy=q[1]-p[1], dz=q[2]-p[2], l=Math.hypot(dx,dy,dz)||1, ax=Math.abs(dy/l)>0.9?[1,0,0]:[0,1,0]; let ux=dy*ax[2]-dz*ax[1], uy=dz*ax[0]-dx*ax[2], uz=dx*ax[1]-dy*ax[0]; const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul; const vx=(dy*uz-dz*uy)/l, vy=(dz*ux-dx*uz)/l, vz=(dx*uy-dy*ux)/l; const n=this.hi?5:3, A=[];
  for(let i=0;i<n;i++){ const t=i/n*TAU, c=Math.cos(t)*r, s=Math.sin(t)*r; A.push([ux*c+vx*s,uy*c+vy*s,uz*c+vz*s]); } for(let i=0;i<n;i++){ const a=A[i], b=A[(i+1)%n]; this.quad([p[0]+a[0],p[1]+a[1],p[2]+a[2]],[p[0]+b[0],p[1]+b[1],p[2]+b[2]],[q[0]+b[0],q[1]+b[1],q[2]+b[2]],[q[0]+a[0],q[1]+a[1],q[2]+a[2]],[a[0]+b[0],a[1]+b[1],a[2]+b[2]],col); } return this; };
/* the soft contact shadow: a flat ring, dark in the middle, clear at its edge (rx, rz across; y a hair over the dirt) */
Bag.prototype.shadow=function(a,b,rx,rz,al){ const n=this.hi?12:8, c=this.w(a,b,0.04), up=[0,1,0], k=this.v([c[0],c[1],c[2]],up,[0.02,0.015,0.01],al), o=[]; for(let i=0;i<n;i++){ const t=i/n*TAU; o.push(this.v(this.w(a+Math.cos(t)*rx,b+Math.sin(t)*rz,0.04),up,[0.02,0.015,0.01],0)); } for(let i=0;i<n;i++) this.I.push(k,o[(i+1)%n],o[i]); this.tris+=n; return this; };

const WHITE=lin("#d6d6d2"), GREY=lin("#6c6e72"), DARK=lin("#1c1d20"), STEEL=lin("#8a8d92"), YEL=lin("#d9aa12"), ORG=lin("#d9560f"), RED=lin("#a8231f"), BLUE=lin("#1f4a9a"), GRN=lin("#2b6b3b"), TYRE=lin("#17181a"), STRAW=lin("#9a8248"), GLASS=lin("#1d2b36");
const TENT=[[lin("#e6e6e2"),lin("#e6e6e2")],[lin("#1f4a9a"),lin("#e6e6e2")],[lin("#a8231f"),lin("#e6e6e2")],[lin("#d9560f"),lin("#17181a")],[lin("#2b6b3b"),lin("#e6e6e2")]];

/* ---------------- the things ---------------- */
function tent(B,r,sz){ const t=TENT[(r()*TENT.length)|0], h=sz*0.5, e=2.15, k=B.hi?0.05:0.06;   /* (a pop-up canopy: four legs, a low hipped roof, one side often hung with a wall) */
  for(const [a,b] of [[-h,-h],[h,-h],[h,h],[-h,h]]) B.pole(B.w(a,b,0),B.w(a,b,e),0.03,STEEL); B.roof(-h-0.2,h+0.2,-h-0.2,h+0.2,e,e+0.55,t[0],t[1]);
  if(r()<0.6) B.box(-h,h,-h-0.01,-h+0.03,0.0,e,t[1],null,true); B.shadow(0,0,h*1.3,h*1.3,0.34);
  if(r()<0.7){ B.box(-0.55,0.55,h-1.0,h-0.4,0,0.75,lin("#c9c9c4"),lin("#cfcfca")); B.box(-0.3,0.3,h-0.95,h-0.45,0.75,0.78,DARK); } }   /* (a table under it) */
function quadBike(B,r){ const rd=r()<0.5, c=rd?RED:lin("#c8c8c4"); if(B.hi) return quadHi(B,rd); B.box(-0.55,0.45,-0.36,0.36,0.30,0.62,c); B.box(0.45,0.95,-0.33,0.33,0.32,0.50,c); B.box(-0.3,0.15,-0.2,0.2,0.62,0.74,DARK); B.pole(B.w(0.2,-0.3,0.65),B.w(0.2,0.3,0.65),0.025,DARK); B.pole(B.w(0.2,0,0.65),B.w(0.2,0,0.95),0.02,DARK); B.pole(B.w(0.2,-0.3,0.95),B.w(0.2,0.3,0.95),0.025,DARK);
  for(const [a,b] of [[0.62,0.42],[0.62,-0.64],[-0.55,0.42],[-0.55,-0.64]]) B.drum(a,b-0.11,0,0.22,0.26,8,TYRE,null,2);   /* (four fat wheels) */
  B.box(-1.15,-0.1,-0.32,0.32,0.56,0.62,STEEL); B.box(-1.1,-0.2,-0.28,0.28,0.62,0.69,ORG); B.shadow(-0.1,0,1.5,0.85,0.4); }   /* (the rack behind: a stretcher on it) */
function waterTruck(B,r){ const c=r()<0.5?lin("#d8d8d4"):lin("#c8a010"); B.box(-4.0,-2.2,-1.0,1.0,0.55,2.5,c); B.box(-4.02,-3.4,-0.9,0.9,1.5,2.2,GLASS,GLASS,true);   /* (the cab, its windscreen) */
  B.drum(-2.0,0,0,5.6,1.0,12,lin("#5e5f5d"),lin("#565755"),1,1.0,1.65); B.box(3.7,3.9,-1.05,1.05,0.45,0.7,STEEL); B.box(-4.0,3.8,-1.1,1.1,0.4,0.6,DARK);   /* (the tank, the spray bar, the frame) (horizon team, review 3: "a tanker with a white-hot end": the tank was #c9c9c6, its ends #bfc0bc, white in the sun;
     dull steel now, its end no more than 0.6 on the screen in full sun, as the things of r3d-out-things.js capT) */
  for(const a of [-3.0,2.2,3.3]) for(const b of [0.9,-1.35]) B.drum(a,b,0,0.45,0.55,9,TYRE,null,2);   /* (wheels) */
  B.shadow(0,0,4.9,1.7,0.42); }
function generator(B,r){ B.box(-0.7,0.7,-0.45,0.45,0.2,1.05,ORG); B.box(-0.65,-0.3,0.46,0.5,0.4,0.9,DARK); B.pole(B.w(-0.7,-0.4,0.2),B.w(-0.7,0.4,0.2),0.03,DARK); B.pole(B.w(0.7,-0.4,0.2),B.w(0.7,0.4,0.2),0.03,DARK);
  /* the lamp tower: a mast of 6 m, a bar with four lamps; guy ropes are left out */ const mx=1.2, top=6.0; B.pole(B.w(mx,0,0.1),B.w(mx,0,top),0.045,STEEL); B.pole(B.w(mx-0.5,0.5,0.1),B.w(mx,0,1.4),0.025,STEEL); B.pole(B.w(mx-0.5,-0.5,0.1),B.w(mx,0,1.4),0.025,STEEL); B.pole(B.w(mx+0.5,0,0.1),B.w(mx,0,1.4),0.025,STEEL);
  B.box(mx-0.1,mx+0.1,-1.0,1.0,top-0.1,top+0.05,DARK); for(const b of [-0.75,-0.25,0.25,0.75]) B.box(mx+0.1,mx+0.35,b-0.18,b+0.18,top-0.22,top+0.3,lin("#e8e6d4"),lin("#dedbc8")); B.shadow(0.2,0,1.8,1.3,0.4); }
/* (the phone's tiers) a stack of real tyres: a tread of blocks, round shoulders, the hole in the top one; each lies a little off the one below */
function tyresHi(B,n){ const f=B.f, N=18, R0=0.335, w=0.185, T2=lin("#26272a"), T3=lin("#0e0f10"), q0=f[0]*3.1+f[2]*1.7; B.dh=0.10; B.du=0.07;
  for(let i=0;i<n;i++){ const ox=Math.sin(q0+i*5.1)*0.028, oy=Math.cos(q0+i*3.7)*0.028, R=R0*(1+0.035*Math.sin(q0*2+i*2.3)), h=i*w, P=(u,rr,z)=>B.w(ox+Math.cos(u)*rr,oy+Math.sin(u)*rr,h+z), S=[[0.004,0.82],[0.045,1.0],[w-0.045,1.0],[w-0.004,0.82]];
    for(let j=0;j<N;j++){ const u0=j/N*TAU, u1=(j+1)/N*TAU, um=(u0+u1)/2, c=Math.cos(um), s=Math.sin(um);
      for(let k=0;k<3;k++) B.quad(P(u1,S[k][1]*R,S[k][0]),P(u0,S[k][1]*R,S[k][0]),P(u0,S[k+1][1]*R,S[k+1][0]),P(u1,S[k+1][1]*R,S[k+1][0]),B.n(c,s,k===1?0:k===0?-0.8:0.8),k===1?(j&1?TYRE:T2):TYRE);
      if(i===n-1){ B.quad(P(u1,0.82*R,w-0.004),P(u0,0.82*R,w-0.004),P(u0,0.60*R,w-0.012),P(u1,0.60*R,w-0.012),[0,1,0],TYRE); B.quad(P(u1,0.60*R,w-0.012),P(u0,0.60*R,w-0.012),P(u0,0.62*R,0.02),P(u1,0.62*R,0.02),B.n(-c,-s,0.2),T3); } }
    if(i===n-1) B.drum(ox,oy,h+0.015,h+0.02,0.62*R,10,T3,T3); }
  B.dh=0; B.du=0; B.shadow(0,0,R0*1.4,R0*1.4,0.34); }
function tyres(B,r){ const n=3+((r()*3)|0); if(B.hi) return tyresHi(B,n); const R=0.38, w=0.2, m=Math.ceil(n/2); for(let i=0;i<m;i++){ B.drum(0,0,i*2*w,Math.min(n,i*2+2)*w,R*(i%2?0.97:1),B.hi?10:8,TYRE,i===m-1?lin("#232427"):null); } if(B.hi) B.drum(0,0,n*w,n*w+0.002,R*0.45,6,DARK,DARK); B.shadow(0,0,R*1.4,R*1.4,0.34); }   /* (2026-12-27: two tyres to a drum: the same stack for half the triangles) */
function tyreRow(B,r){ const k=2+((r()*2)|0); for(let j=0;j<k;j++){ const o=B.f; B.at(o[0]+o[3]*j*0.86,o[1],o[2]+o[4]*j*0.86,Math.atan2(o[4],o[3])); tyres(B,r); B.at(o[0],o[1],o[2],Math.atan2(o[4],o[3])); } }
function straw(B,r){ const nx=2+((r()*2)|0), ny=2, c=lin(["#a08648","#8f783f","#b39a58"][(r()*3)|0]); for(let i=0;i<nx;i++) for(let j=0;j<ny;j++){ if(j&&i===nx-1&&r()<0.5) continue; B.box(i*0.92-nx*0.46,i*0.92-nx*0.46+0.9,-0.23,0.23,j*0.36,j*0.36+0.36,c,lin("#a99054")); } B.shadow(0,0,nx*0.55,0.55,0.34); }
function bin(B,r){ const c=r()<0.5?GRN:r()<0.5?GREY:lin("#1f3f6e"); B.box(-0.28,0.28,-0.3,0.3,0.05,0.95,c); B.box(-0.3,0.3,-0.32,0.32,0.95,1.02,lin("#25282b")); B.drum(0,-0.34,0.04,0.12,0.09,6,DARK,null); B.shadow(0,0,0.5,0.5,0.34); }
/* a cable ramp (round 12, the owner: "a yellow slab without a cable"): two sections of dark rubber with sloped sides and a flat lid, and the black cable out of both ends, over the dirt and back under it (each of its points
   on the ground under it). The dirt climbs only its foot. No r() here: the cable's bends come from the place, so nothing else on the course moves */
function cableRamp(B,r,ground){ const RB=lin("#2c2c30"), LID=lin("#303035"), CAB=lin("#0d0d0f"), hb=0.31, hl=0.11, H=0.085, rc=0.016, f=B.f, p=(a,b,h)=>B.w(a,b,h); B.dh=0.035; B.du=0.05;   /* (black rubber under a little dust: 0.25 on the screen) */
  for(const [a0,a1] of [[-0.46,-0.006],[0.006,0.46]]){ B.quad(p(a0,hb,0),p(a1,hb,0),p(a1,hl,H),p(a0,hl,H),B.n(0,H,hb-hl),RB); B.quad(p(a1,-hb,0),p(a0,-hb,0),p(a0,-hl,H),p(a1,-hl,H),B.n(0,-H,hb-hl),RB); B.quad(p(a0,hl,H),p(a1,hl,H),p(a1,-hl,H),p(a0,-hl,H),[0,1,0],LID);
    B.quad(p(a1,hb,0),p(a1,-hb,0),p(a1,-hl,H),p(a1,hl,H),B.n(1,0,0),RB); B.quad(p(a0,-hb,0),p(a0,hb,0),p(a0,hl,H),p(a0,-hl,H),B.n(-1,0,0),RB); }
  const gy=(a,b)=>{ const q=B.w(a,b,0); return (ground?ground(q[0],q[2]).y:f[1]+0.03)-f[1]; };
  for(const s of [1,-1]){ const hs=Math.sin(f[0]*12.9898+f[2]*78.233+s*4.1)*43758.5453, u=hs-Math.floor(hs)<0.5?-1:1, A=[[0.40,0,-1],[0.50,0,0],[0.72,0.04,0],[0.98,0.15,0],[1.22,0.33,0],[1.40,0.52,1]];
    let q0=null; for(const [a,b,e] of A){ const h=e<0?0.046:e>0?gy(s*a,u*b)-0.03:Math.max(gy(s*a,u*b),0.03)+rc, q=p(s*a,u*b,h); if(q0) B.pole(q0,q,rc,CAB); q0=q; } }
  B.dh=0; B.du=0; B.shadow(0,0,0.62,0.42,0.30); }
/* THE PHONE'S TIERS (the PS5 look, 2026-12-28): the track crew's barrow was a red box on a six-sided log and the medics' quad four boxes on drums. Here they are built like the real ones: round wheels with a rim, a bent tray with dirt
   in it, tubes, a rounded hull. No more r() than before: nothing else on the course moves. (The TV keeps its own) */
function wheel(B,a,b,r,w,n,rim){ const h=w/2, s=r*0.80; B.drum(a,b,-h*0.55,h*0.55,r,n,TYRE,null,2,r,r); B.drum(a,b,h*0.55,h,r,n,TYRE,null,2,s,r); B.drum(a,b,-h,-h*0.55,s,n,TYRE,null,2,r,r); B.drum(a,b,-h*0.86,h*0.86,s,n,lin("#101113"),lin("#101113"),2,s,r); B.drum(a,b,-h*0.94,h*0.94,r*0.52,n,rim,rim,2,r*0.52,r); }
function tube(B,P,r,c){ for(let i=1;i<P.length;i++) B.pole(B.w(P[i-1][0],P[i-1][1],P[i-1][2]),B.w(P[i][0],P[i][1],P[i][2]),r,c); }
/* a rounded hull along a: sections [a, half width, foot, top] */
function hull(B,S,c,n){ n=n||8; const R=S.map(s=>{ const o=[]; for(let i=0;i<=n;i++){ const t=i/n*PI, cb=Math.cos(t), sh=Math.sin(t); o.push([B.w(s[0],s[1]*Math.sign(cb)*Math.pow(Math.abs(cb),0.6),s[2]+(s[3]-s[2])*Math.pow(sh,0.6)),B.n(0,cb,0.15+sh)]); } return o; }), K=R.map(o=>o.map(p=>B.v(p[0],p[1],c)));
  for(let j=1;j<K.length;j++) for(let i=0;i<n;i++){ const p=K[j-1][i], q=K[j-1][i+1], u=K[j][i], v=K[j][i+1]; if(S[j][0]>S[j-1][0]) B.I.push(p,u,v,p,v,q); else B.I.push(p,v,u,p,q,v); B.tris+=2; }
  for(const e of [0,K.length-1]){ const k=K[e], up=(e===0)===(S[0][0]>S[1][0]), nn=B.n(up?1:-1,0,0), m=B.v(B.w(S[e][0],0,S[e][2]),nn,c), o=R[e].map(p=>B.v(p[0],nn,c)); for(let i=0;i<n;i++){ if(up) B.I.push(m,o[i+1],o[i]); else B.I.push(m,o[i],o[i+1]); B.tris++; } } }
/* a mudguard: a strip bent round the wheel */
function guard(B,a,b0,b1,R,cy,t0,t1,c){ const n=7; for(let i=0;i<n;i++){ const u0=t0+(t1-t0)*i/n, u1=t0+(t1-t0)*(i+1)/n, um=(u0+u1)/2, P=(u,b)=>B.w(a+Math.cos(u)*R,b,cy+Math.sin(u)*R); B.quad(P(u0,b0),P(u1,b0),P(u1,b1),P(u0,b1),B.n(Math.cos(um),0,Math.sin(um)),c); } }
function barrowHi(B){ const f=B.f, hs=Math.abs(Math.sin(f[0]*12.9898+f[2]*78.233)*43758.5453)%1, c=lin(["#39453c","#55585a","#5a3024"][(hs*3)|0]), c2=c.map(v=>v*1.35), TB=lin("#4b4d50"), SOIL=lin("#33261b"), p=(a,b,h)=>B.w(a,b,h);
  wheel(B,-0.64,0,0.19,0.09,14,lin("#6a6c6e"));
  const bo=[p(-0.30,-0.15,0.33),p(0.14,-0.15,0.33),p(0.14,0.15,0.33),p(-0.30,0.15,0.33)], to=[p(-0.56,-0.31,0.66),p(0.36,-0.31,0.60),p(0.36,0.31,0.60),p(-0.56,0.31,0.66)], nr=[[0,-0.87,-0.5],[0.77,0,-0.6],[0,0.87,-0.5],[-0.77,0,-0.6]], md=(u,v,k)=>[u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k,u[2]+(v[2]-u[2])*k], inn=to.map((t,i)=>md(t,bo[i],0.22));
  for(const [i,j,q] of [[1,0,0],[2,1,1],[3,2,2],[0,3,3]]){ const n=B.n(nr[q][0],nr[q][1],nr[q][2]); B.quad(bo[i],bo[j],to[j],to[i],n,c); B.quad(to[i],to[j],inn[j],inn[i],[-n[0],-n[1],-n[2]],c2); B.pole(to[i],to[j],0.012,c2); } B.quad(bo[0],bo[1],bo[2],bo[3],[0,-1,0],c);
  { const E=[], M=[], m=8; for(let i=0;i<m;i++){ const t=i/m*TAU, ca=Math.cos(t), sa=Math.sin(t), sq=1/Math.max(Math.abs(ca),Math.abs(sa)), h=Math.sin(i*2.7+hs*9)*0.5+0.5; E.push(B.v(p(-0.10+ca*sq*0.40,sa*sq*0.275,0.58-0.02*ca*sq),B.n(ca*0.4,sa*0.4,0.9),SOIL)); M.push(B.v(p(-0.10+ca*0.20,sa*0.14,0.655+0.035*h),B.n(ca*0.35,sa*0.35,0.93),SOIL)); }
    const k=B.v(p(-0.10,0.01,0.715),[0,1,0],SOIL); for(let i=0;i<m;i++){ const j=(i+1)%m; B.I.push(E[j],E[i],M[i],E[j],M[i],M[j],M[j],M[i],k); B.tris+=3; } }   /* (a load of dirt) */
  for(const s of [-1,1]){ tube(B,[[-0.64,0.065*s,0.19],[-0.28,0.14*s,0.31],[0.30,0.21*s,0.36],[0.90,0.262*s,0.555]],0.016,TB); tube(B,[[0.86,0.258*s,0.542],[1.02,0.274*s,0.594]],0.024,lin("#141416")); tube(B,[[-0.64,0.055*s,0.19],[-0.52,0.12*s,0.56]],0.010,TB); tube(B,[[0.14,0.19*s,0.35],[0.27,0.24*s,0.0]],0.014,TB); }
  tube(B,[[0.27,-0.24,0.02],[0.27,0.24,0.02]],0.014,TB); B.shadow(0,0,0.8,0.4,0.3); }
function quadHi(B,red){ const c=red?lin("#7d221c"):lin("#a9a9a4"), SEAT=lin("#1b1c1e"), TB=lin("#33353a"), BLK=lin("#1c1d20"), RIM=lin("#46484a");
  for(const [a,w] of [[0.64,0.23],[-0.62,0.27]]) for(const s of [-1,1]) wheel(B,a,s*0.44,0.30,w,14,RIM);
  B.box(-0.52,0.52,-0.16,0.16,0.24,0.44,BLK); B.box(-0.18,0.22,-0.20,0.20,0.32,0.58,lin("#2b2c2e")); for(const s of [-1,1]){ B.box(-0.22,0.30,s>0?0.20:-0.44,s>0?0.44:-0.20,0.29,0.32,BLK); tube(B,[[0.64,s*0.12,0.34],[0.64,s*0.36,0.30]],0.03,BLK); tube(B,[[-0.62,s*0.12,0.34],[-0.62,s*0.34,0.30]],0.035,BLK);
    guard(B,0.64,s*0.44-0.16,s*0.44+0.16,0.395,0.33,0.25,2.75,c); guard(B,-0.62,s*0.44-0.18,s*0.44+0.18,0.41,0.33,0.40,2.95,c); }
  hull(B,[[1.02,0.13,0.50,0.60],[0.88,0.27,0.46,0.74],[0.58,0.25,0.48,0.88],[0.30,0.17,0.50,0.92],[0.10,0.14,0.52,0.82]],c); hull(B,[[0.14,0.10,0.62,0.80],[0.00,0.15,0.62,0.83],[-0.36,0.18,0.62,0.83],[-0.66,0.16,0.62,0.86]],SEAT); hull(B,[[-0.44,0.24,0.50,0.70],[-0.80,0.27,0.52,0.70],[-1.00,0.20,0.54,0.66]],c);
  tube(B,[[0.44,0,0.84],[0.36,0,1.02]],0.026,BLK); tube(B,[[0.28,-0.37,1.07],[0.35,-0.13,1.03],[0.35,0.13,1.03],[0.28,0.37,1.07]],0.014,TB); for(const s of [-1,1]){ tube(B,[[0.305,s*0.27,1.055],[0.27,s*0.40,1.075]],0.021,BLK); B.box(0.92,0.99,s>0?0.10:-0.22,s>0?0.22:-0.10,0.55,0.64,lin("#8a8b86")); }
  tube(B,[[1.02,-0.26,0.34],[1.10,-0.18,0.52],[1.10,0.18,0.52],[1.02,0.26,0.34]],0.017,TB); for(const b of [-0.30,-0.10,0.10,0.30]) tube(B,[[-0.52,b,0.82],[-1.12,b,0.82]],0.011,TB); for(const a of [-0.54,-1.10]) tube(B,[[a,-0.32,0.82],[a,0.32,0.82]],0.012,TB); for(const s of [-1,1]) for(const a of [-0.58,-1.02]) tube(B,[[a,s*0.24,0.62],[a,s*0.28,0.82]],0.012,TB);
  B.box(-1.10,-0.66,-0.23,0.23,0.83,1.03,lin("#7a3414"),lin("#74310f")); B.box(-0.92,-0.85,-0.235,0.235,0.825,1.036,BLK);   /* (the medics' bag on the rack, its strap) */ B.shadow(-0.05,0,1.4,0.85,0.4); }
function barrow(B,r){ if(B.hi) return barrowHi(B); B.box(-0.45,0.35,-0.28,0.28,0.3,0.58,lin("#a82a1f")); B.pole(B.w(0.35,-0.2,0.4),B.w(0.95,-0.22,0.55),0.02,DARK); B.pole(B.w(0.35,0.2,0.4),B.w(0.95,0.22,0.55),0.02,DARK); B.drum(-0.5,0,0.0,0.3,0.17,6,TYRE,null,1); B.shadow(0,0,0.8,0.4,0.3); }
function stretcherStack(B,r){ B.box(-0.92,0.92,-0.21,0.21,0.0,0.05,ORG); for(const x of [-0.55,0.0,0.5]) B.box(x-0.03,x+0.03,-0.22,0.22,0.02,0.062,DARK); B.shadow(0,0,1.1,0.42,0.28); }   /* (one orange back board with its black straps: it was a white slab in the dirt) */
function flagMast(B,r,col){ B.pole(B.w(0,0,0),B.w(0,0,3.6),0.03,STEEL); const a=B.w(0,0.02,3.5), b=B.w(1.1,0.02,3.5), c=B.w(1.1,0.02,2.8), d=B.w(0,0.02,2.8); B.quad(a,b,c,d,[0,1,0],col||BLUE); B.quad(b,a,d,c,[0,-1,0],col||BLUE); }

/* ---------------- where they stand ---------------- */
export function createSite(C,look,q,opt){
  opt=opt||{}; const ground=opt.ground, outd=C.kind==="outdoor", lo=!!q.lo, Co=CO(), o={}, L=C.L, r=rngf(9091+Math.round(L)), B=new Bag(), F=C.layout&&C.layout.floor, items=[]; B.hi=!lo;
  const people=opt.people||[], avoid=opt.avoid||[], exit=opt.exit, IT=[], YR=look&&look.year;
  /* the start straight is the riders' ground too: nothing may lie on it or stick out from under its edge */
  const SP=C.S, onStart=(x,z,rad)=>{ if(SP&&SP.n) for(let i=0;i<SP.n;i+=4) if(Math.hypot(SP.x[i]-x,SP.z[i]-z)<SP.hw[i]+rad+1.2) return true; return false; };
  const free=(x,z,rad)=>{ if(onStart(x,z,rad)) return false; if(F&&!outd&&(x<F[0]+rad+0.8||x>F[1]-rad-0.8||z<F[2]+rad+0.8||z>F[3]-rad-0.8)) return false; const g=ground(x,z); if(g.in>-(rad+1.6)) return false; if(exit&&exit.near&&exit.near(x,z)<rad+4) return false;
    for(const p of items) if(Math.hypot(p.x-x,p.z-z)<p.r+rad+0.3) return false; for(const p of people) if(Math.hypot(p.x0-x,p.z0-z)<rad+1.0) return false; for(const p of avoid) if(Math.hypot(p.x-x,p.z-z)<(p.hw||0)+2.6+rad) return false;
    let a=g.y, b=g.y; for(let k=0;k<8;k++){ const aa=k/8*TAU, y=ground(x+Math.cos(aa)*rad*0.8,z+Math.sin(aa)*rad*0.8).y; if(y<a) a=y; if(y>b) b=y; } return b-a<0.22+rad*0.06; };
  const put=(fn,x,z,th,rad,extra)=>{ const g=ground(x,z); let y=g.y; for(let k=0;k<8;k++){ const aa=k/8*TAU, h=ground(x+Math.cos(aa)*rad*0.7,z+Math.sin(aa)*rad*0.7).y; if(h>y) y=h; } B.at(x,y-0.03,z,th); const v0=B.P.length/3; fn(B,r,extra); for(let i=v0;i<B.P.length/3;i++) IT.push(x,z,rad); items.push({x,z,r:rad}); };
  /* a place beside the lane at s, off m outside its edge, anywhere along s .. s+span */
  const spot=(s0,span,offs,rad)=>{ for(let t=0;t<8;t++){ const s=Co.wrap(C,s0+(t%4)*span/4); for(const off of offs) for(const sd of (t<4?[1,-1]:[-1,1])){ const f=Co.frame(C,s,o), lat=sd*(f.hw+off+rad), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; if(free(x,z,rad)) return {x,z,th:f.th+(sd>0?0:PI)+(r()-0.5)*0.4,s,sd}; } } return null; };
  /* the medics' post: next to the first medics, their quad and a tent; the track crew: a barrow and a bin */
  const meds=people.filter(p=>p.k==="med"), crews=people.filter(p=>p.k==="crew");
  if(meds.length){ const m=meds[0], th=m.th0; for(const k of [3.4,4.4,5.4]) for(const sg of [1,-1]){ const dx=-Math.sin(th)*sg*1.8, dz=Math.cos(th)*sg*1.8, x=m.x0-Math.cos(th)*k+dx, z=m.z0-Math.sin(th)*k+dz; if(free(x,z,1.3)&&!items.length&&siteUp("quad",YR)){ put(quadBike,x,z,th+PI/2+(sg>0?0:PI),1.3); } }
    if(outd) for(const k of [3.0,4.5,6.0]) for(const sg of [1,-1,2,-2]){ const x=m.x0-Math.cos(th)*k-Math.sin(th)*sg*2.6, z=m.z0-Math.sin(th)*k+Math.cos(th)*sg*2.6; if(items.length<2&&siteUp("tent",YR)&&free(x,z,2.1)){ put(tent,x,z,th,2.1,3.0); } } }   /* (2026-12-27: no tent and no bin on the floor of a stadium: they stand outdoors only) */
  for(const c of crews.slice(0,outd?4:3)){ const th=c.th0, k=2.6; const x=c.x0-Math.cos(th)*k, z=c.z0-Math.sin(th)*k; r(); if(free(x,z,0.7)) put(barrow,x,z,th+(r()-0.5)*1.0,0.7); }
  /* (package 9) no bin anywhere inside the course (a green bin stood at the top of the riders' introductions), and on a stadium floor only what a supercross floor has: cable ramps and the medics' stretchers (the tyre stacks read as bins) */
  const plan=outd?[["tent",4,2.6],["gen",2,2],["truck",1,4.8],["tyre",4,1.3],["straw",3,1.4],["ramp",2,0.8],["quad",1,1.4],["stretch",1,1.1]]
    :[["ramp",2,0.8],["stretch",1,1.1]];
  for(let k=plan.length-1;k>=0;k--) if(!siteUp(plan[k][0],YR)) plan.splice(k,1);
  const FN={tent:(B2,r2)=>tent(B2,r2,3.0),gen:generator,truck:waterTruck,tyre:tyreRow,straw:straw,bin:bin,ramp:(B2,r2)=>cableRamp(B2,r2,ground),quad:quadBike,flag:(B2,r2)=>flagMast(B2,r2,[BLUE,RED,GRN,ORG][(r2()*4)|0]),stretch:stretcherStack};
  /* a back board lies ready behind a medic, or nowhere */
  const byMedic=rad=>{ for(const m of meds) for(const k of [2.2,2.8,3.6]) for(const sg of [1,-1]){ const c=Math.cos(m.th0), n=Math.sin(m.th0), x=m.x0-c*k-n*sg*0.8, z=m.z0-n*k+c*sg*0.8; if(free(x,z,rad)) return {x,z,th:m.th0+PI/2+(r()-0.5)*0.5}; } return null; };
  const spots=(outd?24:12); let si=0; for(const [kd,n,rad] of plan) for(let j=0;j<n;j++){ const s0=L*((si++*0.6180339+0.13)%1); const sp=kd==="stretch"?byMedic(rad):spot(s0,40,kd==="truck"||kd==="gen"?[4,6,9]:[2.4,3.4,5,7],rad); if(sp) put(FN[kd],sp.x,sp.z,kd==="truck"?sp.th:sp.th+PI/2*(r()<0.3?1:0),rad); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(B.P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(B.N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(B.C,4)); g.setAttribute("aIt",new THREE.Float32BufferAttribute(IT,3)); g.setIndex(B.I);
  const mat=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,transparent:true,forceSinglePass:true,side:THREE.DoubleSide,depthWrite:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}), mesh=new THREE.Mesh(g,mat); mat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec3 aIt;").replace("#include <project_vertex>","#include <project_vertex>\n{ vec2 dI=cameraPosition.xz-aIt.xy; if(dot(dI,dI)<(aIt.z+2.4)*(aIt.z+2.4)) gl_Position=vec4(2.0,2.0,2.0,1.0); }   /* (the lens stands in it or right beside it: a truck's side filled the whole picture) */"); }; mat.customProgramCacheKey=()=>"mx-site2"; mesh.name="mx-site"; mesh.frustumCulled=false; mesh.castShadow=!lo; mesh.receiveShadow=!lo; mesh.userData.tris=B.tris;
  return {mesh,items,stats:()=>({items:items.length,tris:B.tris})}; }
