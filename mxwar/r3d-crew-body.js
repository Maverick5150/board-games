/* MOTOCROSS WAR 3D - THE CREW'S BODY, CLOTH AND SKIN (2026-12-27, package 9, the art director: "crew men are pipe dolls, their flags are cards"; the owner: "up close they look like clay").
   The one figure every man beside the track is drawn with (r3d-crew.js: one instanced draw call for all of them): a head with a jaw and a chin (rings that move forward as they go down), a nose, ears, a cap with a
   curved bill or hair; shoulders with a deltoid, elbows and knees with a crease, hands with a thumb (18 cm), wide work trousers, boots of 30 cm with a sole. Every part carries its place on ONE sheet
   (art/crew-hi.webp 1024 x 1024, the Fire TV crew-lo.webp 512 x 512, our own painting, nobody real): twelve faces (absolute colour: the skin, the eyes, brows, beard, stubble, sunglasses, the hair), four
   tops (a hi-vis vest with pockets and a zip, a mesh vest, a polo, a work jacket), four trousers (jeans, khaki, black cargo, grey), four sleeves, skin, hands, gloves, boots with mud, caps; the cloth is a
   multiplier (128 = x1) over the man's own colour, with its folds, seams, the hollow of the knee, the crotch, the armpits and the hem in shadow. Until the sheet has come the men are drawn plain, as before.
   ES module (three.js r160). Nothing allocated per frame.
   crewBody(lo) -> InstancedBufferGeometry (attributes position, normal, color, aJ = joint / zone / u / v, aU = s / t / region; geometry.userData.tris)
   crewMat(U, q) -> MeshLambertMaterial (U.uT = the clock); crewSheet(lo) -> THREE.Texture (shared, never freed); SKIN, HAIR (linear colours of the twelve faces); the joints HIP, KNEE, SHO, ELB, SHZ */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin} from "./r3d-util.js";
import {lambertPeople} from "./r3d-people-light.js";   /* (the people's own light, as the spectators have it: r3d-people-light.js) */
import {crewShape} from "./r3d-crew-shape.js";
import {FACE_N,FACE_VS_PARS,FACE_VS,faceFsPars,FACE_FS,FACE_FS_LIGHT} from "./r3d-crew-face.js";   /* (2026-12-28: the faces near the lens on the better screens: eyes that look and blink, lips, the skin's light and shade) */   /* (2026-12-28, the owner: "Stop making people look like blocks"): the whole figure, head and hair and cap included, made in code there */
const PI=Math.PI, TAU=PI*2;
export const HIP=0.93, KNEE=0.50, SHO=1.44, ELB=1.15, SHZ=0.19, SPLAY=0.030, FOOTZ=0.095+SPLAY;
/* the sixteen faces' skin and hair (the sheet's own, in the same order; 2026-12-28: 0 .. 11 men from 22 to 64, 12 .. 15 women from 26 to 48) */
export const SKIN=["#e0b49a","#d7a58a","#c99376","#b98264","#a8714f","#9a6646","#83533a","#704430","#5c3726","#4b2c1f","#cfa084","#8f5e43","#e3b8a0","#bf8a6c","#6e4532","#d6a68b"].map(lin);
export const HAIR=["#3b2a1e","#6a5236","#151110","#6b5f55","#1c1612","#151110","#120e0c","#0e0b0a","#0c0a09","#0c0a09","#b4aea4","#3a302a","#6b4a2e","#1d1410","#0f0b09","#9c845e"].map(lin);
/* (2026-12-28, the owner: "eleven different builds and ages, nobody the twin of his neighbour") who the face is, in his body: [belly, broad (+) or thin (-), the stoop of the years, a woman];
   and his hair: [its fullness (m off the shell), how far it has gone back from the forehead (0 .. 1), how far up the back and the sides it still reaches (1 all, 0 shaved), 1 tied back in a ponytail, 2 loose to the shoulders]. The build (iD.y) scales him on top */
const BODY=[[0.10,0.0,0,0],[0.35,0.10,0,0],[0.20,0.30,0,0],[0.65,0.0,0.35,0],[0.0,-0.60,0,0],[0.15,0.50,0,0],[0.45,0.20,0.10,0],[0.25,0.60,0,0],[0.0,0.40,0,0],[0.40,0.30,0,0],[0.60,-0.20,0.70,0],[0.50,0.10,0.15,0],
  [0.0,-0.30,0,1],[0.10,0.0,0,1],[0.0,0.10,0,1],[0.30,0.0,0.10,1]];
/* (2026-12-28) each face's own skull and height: across, front to back, the face's length below the eyes, the jaw's width; and how tall he is (with his build's: 1.67 .. 1.95 m, a woman 1.58 .. 1.80 m).
   Twelve men on one skull with other colours read as one man */
const HV=[[1.00,1.00,1.00,0.00],[1.04,0.98,0.97,0.07],[0.95,1.03,1.05,-0.03],[1.02,1.01,1.03,0.05],[0.96,0.99,1.02,-0.02],[1.03,1.02,0.99,0.06],[1.05,1.00,1.01,0.09],[0.97,1.03,1.06,0.00],[0.95,0.98,0.99,-0.03],[1.03,1.03,1.02,0.05],[0.98,1.00,1.04,-0.02],[1.04,0.99,0.97,0.06],
  [0.98,1.00,0.99,0.00],[0.97,1.01,1.03,0.00],[1.01,0.99,0.98,0.02],[0.99,1.00,1.02,0.02]];
const HT=[1.00,1.02,1.03,0.98,1.04,1.01,0.97,1.05,1.00,0.99,0.96,1.01,1.02,0.98,1.04,0.99];
const STY=[[0,0,1,0],[0,0.15,1,0],[0.002,0,1,0],[-0.002,0.55,1,0],[0.004,0,1,0],[-0.007,0,1,0],[-0.002,0.10,1,0],[-0.007,0,1,0],[-0.008,0,1,0],[0,0,0,0],[-0.003,1.0,0.40,0],[-0.001,0.20,1,0],
  [0.006,0,1,2],[0.005,0,1,1],[0.004,0,1,1],[0.006,0,1,2]];
/* regions of the sheet (aU.z): 1 face, 2 top, 3 trousers, 4 sleeve, 5 skin, 6 hand, 7 boot, 8 cap / hair, 9 the vest's band, 10 the flag's cloth, 11 the vest or the bib over the shirt */
const R_FACE=1, R_TOP=2, R_TROU=3, R_SLV=4, R_SKIN=5, R_HAND=6, R_BOOT=7, R_CAP=8, R_FLAG=10;

/* ---------------- the figure: standing, arms hanging, facing +x (+z is his right); every vertex knows its joint, its zone of the clothes and its place on the sheet ----------------
   joints: 0 hips, 1 chest, 2 head, 3 / 4 left upper arm / forearm, 5 / 6 right, 7 / 8 left thigh / shin, 9 / 10 right; 11 what the right hand holds, 12 the camera at the eyes.
   zones: 1 top, 2 trousers, 3 flag cloth, 4 skin, 6 the board, 7 pole, 8 the camera, 9 the cap (aJ.w 1: its bill), 10 rake, 12 shovel, 13 contact shadow (aJ.w: 0 body, 1 / 2 left / right boot, 3 / 4 left / right knee),
   14 sleeves, 16 hands, 17 boots, 18 the vest (tops 0 and 1: under it zone 1 is his shirt). Proportions of a man of 1.79 m: the head 23 cm with its cap, the hands 18 cm, the boots 30 cm.
   (2026-12-27) shoulders over the deltoids 47 cm in the shirt, chest 33, waist 31, hips 35; the vest 51 cm laid flat at the chest, 44 at the waist; the arm 56 cm from the shoulder joint to the wrist. */
export function crewBody(lo,card){
  const P=[], N=[], K=[], J=[], UV=[], I=[], AW=[], W=[1,1,1];
  const vert=(x,y,z,nx,ny,nz,c,j,zone,u,v,s,t,r)=>{ const l=Math.hypot(nx,ny,nz)||1; P.push(x,y,z); N.push(nx/l,ny/l,nz/l); K.push(c[0],c[1],c[2]); J.push(j,zone,u||0,v||0); UV.push(s||0,t||0,r||0); AW.push(j,0); return P.length/3-1; };
  /* the head's sheet is warped: the front 120 degrees take s 0.2 .. 0.8 (the face gets most of its cell) */
  const WARP=s=>{ const u=(s-0.5)*2, d=Math.abs(u), g=d<1/3?1.8*d:0.6+0.6*(d-1/3); return 0.5+0.5*Math.sign(u)*g; };
  /* a lathe: rings [y, half depth (x), half width (z), colour (a number or [r, g, b]: a shade the shader multiplies onto the cloth), 1 = only on the better screens, x offset of the ring's middle];
     n + 1 columns from the back round to the back (the sheet's seam is there), s = 0.5 + angle / 2 pi (0.5 = the front; mir: mirrored, so that the inner side of a right limb lies where a left one's does),
     t = (o.y0 - y) / (o.y0 - o.y1); o.tilt(a, ring) -> a rise of that ring's vertex at angle a */
  const lathe=(x,z,R,j,zone,o)=>{ o=o||{}; const n=(o.n||(lo?8:12))*(card&&!(o.n<=3)?2:1); R=R.filter(r=>!(lo&&r[4]===1)); if(card&&R.length>2&&!o.tilt) R=smooth(R); const m=R.length, up=R[m-1][0]>=R[0][0], b=P.length/3, y0=o.y0==null?R[0][0]:o.y0, y1=o.y1==null?R[m-1][0]:o.y1, reg=o.reg||0;
    for(let q=0;q<m;q++){ const r=R[q], a0=R[Math.max(0,q-1)], a1=R[Math.min(m-1,q+1)], dy=(a1[0]-a0[0])||1e-3, ny=-((a1[1]+a1[2])-(a0[1]+a0[2]))*0.5/dy, c=r[3]==null?W:typeof r[3]==="number"?[r[3],r[3],r[3]]:r[3], xo=r[5]||0, zo=r[6]||0;
      for(let i=0;i<=n;i++){ const a=-PI+i/n*TAU, ca=Math.cos(a), sa=Math.sin(a), hx=ca*r[2], hz=sa*r[1], hl=Math.hypot(hx,hz)||1, s0=0.5+a/TAU, s=o.warp?WARP(s0):s0, yy=r[0]+(o.tilt?o.tilt(a,q):0); vert(x+xo+ca*r[1],yy,z+zo+sa*r[2],hx/hl,ny,hz/hl,c,j,zone,0,o.v||0,o.mir?1-s:s,(y0-yy)/((y0-y1)||1),reg); } }
    const st=n+1; for(let q=0;q<m-1;q++) for(let i=0;i<n;i++){ const a=b+q*st+i, d=a+1; if(up) I.push(a,a+st,d,d,a+st,d+st); else I.push(a,d,a+st,d,d+st,a+st); }
    if(o.cap){ const r=R[m-1], c=r[3]==null?W:typeof r[3]==="number"?[r[3],r[3],r[3]]:r[3], k=vert(x+(r[5]||0),r[0]+(up?0.004:-0.004),z,0,up?1:-1,0,c,j,zone,0,o.v||0,0.5,o.capT==null?(up?0:1):o.capT,reg), e=b+(m-1)*st; for(let i=0;i<n;i++) I.push(k,e+(up?i+1:i),e+(up?i:i+1)); } };
  /* (the photo cards, r3d-crew-cards.js, are drawn offline from this body with twice the sides and a ring between every two) */
  function smooth(R){ const m=R.length, out=[], at=i=>R[Math.max(0,Math.min(m-1,i))], mix=(k)=>{ const a=at(k-1), b=at(k), c=at(k+1), d=at(k+2), r=[]; for(const t of [0,1,2,5,6]){ const va=a[t]||0, vb=b[t]||0, vc=c[t]||0, vd=d[t]||0; r[t]=(9*(vb+vc)-(va+vd))/16; } r[3]=b[3]; return r; };
    for(let i=0;i<m;i++){ out.push(R[i]); if(i<m-1){ const r=mix(i); for(const t of [0,1,2,5,6]) if(r[t]===0&&R[i][t]===undefined) delete r[t]; out.push(r); } } return out; }
  const box=(x0,x1,y0,y1,z0,z1,j,zone,c,reg,uv)=>{ const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], X=[x0,x1], Y=[y0,y1], Z=[z0,z1]; uv=uv||[0.5,0.5,0.5,0.5];
    F.forEach(f=>{ const b=P.length/3, ax=f[0]?0:f[1]?1:2, s=f[ax]>0?1:0; for(let q=0;q<4;q++){ const a=q&1, d=q>>1; vert(ax===0?X[s]:X[a],ax===1?Y[s]:ax===0?Y[a]:Y[d],ax===2?Z[s]:Z[d],f[0],f[1],f[2],c,j,zone,0,0,uv[0]+(uv[2]-uv[0])*a,uv[1]+(uv[3]-uv[1])*d,reg||0); } const flip=(ax===0?1:ax===1?-1:1)*(s?1:-1); if(flip>0) I.push(b,b+1,b+3,b,b+3,b+2); else I.push(b,b+3,b+1,b,b+2,b+3); }); };
  /* a triangle with its own normals at its corners (the nose, the ears: smooth, not faceted), wound to face away from cen */
  const triN=(A3,N3,cen,c,j,zone,st,reg)=>{ const [p0,p1,p2]=A3, ux=p1[0]-p0[0], uy=p1[1]-p0[1], uz=p1[2]-p0[2], vx=p2[0]-p0[0], vy=p2[1]-p0[1], vz=p2[2]-p0[2], n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]; let o=[0,1,2];
    if(n[0]*(p0[0]-cen[0])+n[1]*(p0[1]-cen[1])+n[2]*(p0[2]-cen[2])<0) o=[0,2,1]; for(const k of o) vert(A3[k][0],A3[k][1],A3[k][2],N3[k][0],N3[k][1],N3[k][2],c,j,zone,0,0,st[k][0],st[k][1],reg); const b=P.length/3; I.push(b-3,b-2,b-1); };
  const qd=(p0,p1,p2,p3,cen,c,j,zone,st,reg)=>{ const ux=p1[0]-p0[0], uy=p1[1]-p0[1], uz=p1[2]-p0[2], vx=p2[0]-p0[0], vy=p2[1]-p0[1], vz=p2[2]-p0[2]; let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx], A=[p0,p1,p2,p3], S=st; if(n[0]*((p0[0]+p2[0])/2-cen[0])+n[1]*((p0[1]+p2[1])/2-cen[1])+n[2]*((p0[2]+p2[2])/2-cen[2])<0){ n=[-n[0],-n[1],-n[2]]; A=[p0,p3,p2,p1]; S=[st[0],st[3],st[2],st[1]]; } const b=P.length/3; for(let k=0;k<4;k++) vert(A[k][0],A[k][1],A[k][2],n[0],n[1],n[2],c,j,zone,0,0,S[k][0],S[k][1],reg); I.push(b,b+1,b+2,b,b+2,b+3); };
  /* a flat-sided hull along x: sections [x, half width, y low, y high], centred on z = zc (the boot); s along it, t from its top down */
  const hull=(zc,S,j,zone,c,wd)=>{ wd=wd||0; const cen=[0,0,zc], xa=S[0][0], xb=S[S.length-1][0], top=0.13; for(const s of S){ cen[0]+=s[0]/S.length; cen[1]+=(s[2]+s[3])/2/S.length; } const pt=(s,u,w)=>[s[0],u?s[3]:s[2],zc+w*(s[1]+wd)], st=p=>[(p[0]-xa)/(xb-xa),1-p[1]/top];
    const Q=(a,b,c2,d)=>qd(a,b,c2,d,cen,c,j,zone,[st(a),st(b),st(c2),st(d)],R_BOOT);
    for(let i=0;i<S.length-1;i++){ const a=S[i], b=S[i+1]; Q(pt(a,1,-1),pt(b,1,-1),pt(b,1,1),pt(a,1,1)); Q(pt(a,0,-1),pt(b,0,-1),pt(b,0,1),pt(a,0,1)); Q(pt(a,0,-1),pt(b,0,-1),pt(b,1,-1),pt(a,1,-1)); Q(pt(a,0,1),pt(b,0,1),pt(b,1,1),pt(a,1,1)); }
    for(const s of [S[0],S[S.length-1]]) Q(pt(s,0,-1),pt(s,0,1),pt(s,1,1),pt(s,1,-1)); };
  /* (2026-12-27, the art director: "block men": a vest like a pillow, no neck, legs two pipes with a cut at the knee, trousers that end above tiny boots) the body from the shoulders to the boots is now ONE sculpted skin
     (it was r3d-crew-skin.js; now r3d-crew-shape.js, below): the shoulders fall from the neck, the vest hangs loose from the chest with its folds and stands off the shirt, the arms come out from under the round of the shoulder, the trousers bunch
     on 31 cm work boots; every vertex is bent by two joints (the shader mixes them), so an elbow, a knee, a hip or a shoulder bends round instead of breaking. Its grey is the light the body hides from itself */
  /* (2026-12-28, the owner: "Stop making people look like blocks"; "They do not look like real humans at all") the whole figure from the boots to the crown, its hair and its cap, is made in code
     (r3d-crew-shape.js: 7.6 heads, shoulders two heads wide over the deltoids, the hands to the middle of the thigh, a neck, a waist, knees and elbows that fold, clothes with hems, a head with a face);
     every vertex is bent by two joints as before, its grey is the light the body hides from itself */
  { const S=crewShape(card?2:lo?1:0), b0=P.length/3;
    for(let v=0;v<S.verts;v++){ const g=S.G[v]; P.push(S.P[v*3],S.P[v*3+1],S.P[v*3+2]); N.push(S.N[v*3],S.N[v*3+1],S.N[v*3+2]); K.push(g,g,g); J.push(S.J[v*4],S.J[v*4+1],S.J[v*4+2],S.J[v*4+3]); AW.push(S.W[v*2],S.W[v*2+1]); UV.push(S.U[v*3],S.U[v*3+1],S.U[v*3+2]); }
    for(let q=0;q<S.I.length;q++) I.push(b0+S.I[q]); }
  /* (the arms, hands, legs and boots: in the skin above) */
  /* in the right hand: the pole and the cloth (they go on along the forearm), or the board */
  lathe(0,SHZ,[[0.96,0.012,0.012],[-0.50,0.012,0.012]],11,7,{n:lo?3:6});   /* (2026-12-28: round on the better screens; a three-sided stick in a real hand) */
  { const nx=lo?8:16, ny=lo?2:4, b=P.length/3; for(let a=0;a<=nx;a++) for(let q=0;q<=ny;q++) vert(a/nx,-0.48+q/ny*0.60,SHZ,0,0,1,W,11,3,a/nx,q/ny,a/nx,1-q/ny,R_FLAG); for(let a=0;a<nx;a++) for(let q=0;q<ny;q++){ const e=b+a*(ny+1)+q; I.push(e,e+ny+1,e+1,e+1,e+ny+1,e+ny+2); } }
  { const b=[]; for(const [x,e] of [[0,0],[0.012,0.03]]) for(const q of [[-1,-1],[1,-1],[1,1],[-1,1]]) b.push(vert(x+0.03,0.56+q[1]*(0.24-e),SHZ-0.12+q[0]*(0.30-e),1,0,0,x?[0.62,0.62,0.6]:[0.02,0.02,0.025],11,6)); I.push(b[0],b[1],b[2],b[0],b[2],b[3],b[4],b[5],b[6],b[4],b[6],b[7]); }
  /* the tools: a rake (head, teeth) and a shovel (a blade) on the same pole, the arm hanging: the head on the ground */
  /* (2026-12-28: the head and the blade across, as a rake's and a shovel's are; the shader leans the handle forward, the head on the ground before him: hanging straight down it was a blind man's cane) */
  box(-0.012,0.012,0.0,0.045,SHZ-0.17,SHZ+0.17,11,10,W); if(!lo) for(let q=-3;q<=3;q++) box(-0.008,0.008,-0.045,0.0,SHZ+q*0.05-0.007,SHZ+q*0.05+0.007,11,10,W);
  { const b=[[-0.10,0.0],[0.10,0.0],[0.085,0.27],[-0.085,0.27]].map(p=>vert(0.0,p[1],SHZ+p[0],1,0,0,W,11,12)); I.push(b[0],b[1],b[2],b[0],b[2],b[3]); }
  /* the soft shadow under him and the contact patches under each boot and each knee (zone 13; the shader keeps them on the ground whatever his hips do) */
  { const fan=(cx,cz,rx,rz,n,tag)=>{ const m=vert(cx,0.0,cz,0,1,0,W,0,13,0,tag), b=[]; for(let i=0;i<n;i++){ const a=i/n*TAU; b.push(vert(cx+Math.cos(a)*rx,0.0,cz+Math.sin(a)*rz,0,1,0,W,0,13,1,tag)); } for(let i=0;i<n;i++) I.push(m,b[(i+1)%n],b[i]); };
    const fz=0.095+SPLAY, kz=0.095+SPLAY*0.5; fan(0,0,0.50,0.42,lo?6:10,0); fan(0.07,-fz,0.19,0.085,lo?5:8,1); fan(0.07,fz,0.19,0.085,lo?5:8,2); fan(0.02,-kz,0.085,0.085,lo?4:6,3); fan(0.02,kz,0.085,0.085,lo?4:6,4); }
  const dark=lin("#17181b"), lens=lin("#3b3d40"), cylX=(x0,x1,r0,r1,c)=>{ const n=lo?6:10, b=P.length/3, st=n+1; for(const [x,r] of [[x0,r0],[x1,r1]]) for(let i=0;i<=n;i++){ const a=i/n*TAU, ca=Math.cos(a), sa=Math.sin(a); vert(x,1.675+ca*r,sa*r,0,ca,sa,c,12,8,0,0,0.5,0.5,0); }
      for(let i=0;i<n;i++){ const a=b+i; I.push(a,a+1,a+st,a+1,a+st+1,a+st); } const k0=vert(x0,1.675,0,-1,0,0,c,12,8,0,0,0.5,0.5,0), k1=vert(x1,1.675,0,1,0,0,c,12,8,0,0,0.5,0.5,0); for(let i=0;i<n;i++){ I.push(k0,b+i+1,b+i,k1,b+st+i,b+st+i+1); } };
  /* (2026-12-28) a phone in the right hand (zone 21, item 14: r3d-crew-acts.js films with it, reads it): 7 x 14.5 cm, held at its lower end as the hand hangs, turned as the hand is (r3d-crew-shape.js);
     its screen (aJ.w 1, the side toward the back of the hand: raised to film, it faces his eyes) is lit (the fragment's mode 3) */
  { const b=P.length/3, ro=0.50, c=Math.cos(ro), s=Math.sin(ro); box(0.0085,0.0175,0.640,0.785,SHZ-0.035,SHZ+0.035,11,21,lin("#141518"));
    for(let v=b;v<P.length/3;v++){ if(N[v*3]>0.5) J[v*4+3]=1; for(const A of [P,N]){ const o=A===P?0.006:0, oz=A===P?SHZ:0, x=A[v*3]-o, z=A[v*3+2]-oz; A[v*3]=o+x*c+z*s; A[v*3+2]=oz-x*s+z*c; } } }
  box(0.10,0.22,1.612,1.728,-0.07,0.07,12,8,dark); cylX(0.22,0.50,0.044,0.049,lens); if(!lo) cylX(0.50,0.56,0.054,0.056,dark);   /* (2026-12-27: the lens a round barrel: as a square box it read as a board at his hip) */   /* (package 9: a long lens, 30 cm and dark, its hood at the end: at the hip it read as a pale slab, a phone or a pistol) */
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(K,3)); g.setAttribute("aJ",new THREE.Float32BufferAttribute(J,4)); g.setAttribute("aU",new THREE.Float32BufferAttribute(UV,3)); g.setAttribute("aW",new THREE.Float32BufferAttribute(AW,2)); g.setIndex(I); g.userData.tris=I.length/3; return g; }

/* ---------------- what a man wears: [face + 16 cap kind + 64 cap colour, top + 4 trousers + 16 sleeves + 64 gloves + 128 boots + 256 sleeve colour] (the shader reads them from iG.xy) ----------------
   tops 0 a vest with its bands, 1 a photographer's bib, 2 a polo, 3 a work jacket; trousers 0 jeans, 1 khaki, 2 black cargo, 3 grey; sleeves 0 long, 1 short (bare forearms), 2 a hoodie, 3 a jacket's;
   caps 0 a cap, 1 his own hair, 2 a beanie, 3 a hard hat. R: a seeded random; near: the looks of those already dressed within 10 m (no face, no cap twice) */
const WEAR={post:[[0],[0,3,1,0,2],[1,0,3,2],[0,1,2,0,1],0.5],usher:[[0],[0,3],[2,3,1],[0,1,0],0.3],team:[[2],[1,0,1],[2,0,2,3],[0,1,0,1],0],photo:[[1],[0,3,1,2],[0,2,1,3],[0,1,0,2,1],0.1],
  crew:[[0,3,0],[3,0,2,1],[1,0,3,1],[0,2,0,1],0.85],sec:[[0],[0,3],[2,2,3],[1,0,1],0.2],med:[[3],[3],[2,3],[1,1,0],0.5],starter:[[2],[0],[3,1],[0],0]}, CAPC=[0,1,2,3,4,6,7,0,1,7,2,4];
/* (2026-12-28) women among them as they are at a race: a third of the marshals, the ushers and the medics, a quarter of the team people and the photographers, fewer on the track crew and the security */
const WOMEN={post:0.32,usher:0.38,team:0.26,photo:0.24,crew:0.10,sec:0.16,med:0.42,starter:0};
export function dress(k,R,near){ const w=WEAR[k]||WEAR.post, pick=a=>a[(R()*a.length)|0]; near=near||[];
  const fem=R()<(WOMEN[k]||0); let face=fem?12+((R()*4)|0):(R()*12)|0; for(let t=0;t<16&&near.some(l=>l[0]%16===face);t++) face=fem?12+(face-11)%4:(face+5)%12;
  const cap=pick(w[3]); let capC=pick(CAPC); for(let t=0;t<8&&near.some(l=>(l[0]>>4)===cap+4*capC&&cap!==1);t++) capC=CAPC[(CAPC.indexOf(capC)+1)%CAPC.length];
  const top=pick(w[0]), tr=pick(w[2]), slv=pick(w[1]), gl=R()<w[4]?1:0, bt=R()<0.5?1:0; let slC=(R()*8)|0; if(slC===5&&R()<0.6) slC=4;
  return [face+16*cap+64*capC,top+4*tr+16*slv+64*gl+128*bt+256*slC]; }

/* (2026-12-28) a man who stands in for one of the photo cards (r3d-crew.js posts()) keeps the card's clothes and cap (what shows from 20 m) but not always its face: one of the men of
   much the same skin, never the face of a man within 10 m (near), from his own number i. The two marshals of the cards were the same two men at every post down the track */
const KIN=[[0,1,2],[1,0,2],[2,1,0,3],[3,10],[4],[5,6,11],[6,5,11],[7,8,9],[8,7,9],[9,8,7],[10,3],[11,6,5]];
export function kin(lk,i,near){ near=near||[]; const f=lk[0]&15, K=KIN[f]; if(!K||K.length<2) return lk; let k=(i*7+3)%K.length;
  for(let t=0;t<K.length&&near.some(l=>(l[0]&15)===K[k]);t++) k=(k+1)%K.length; return [lk[0]-f+K[k],lk[1]]; }
/* (2026-12-28) for the processor (r3d-crew.js): his height for his face (the crouch that keeps his feet on the ground), and the point at height y of the pole in his
   right hand before the arm moves it (x, y, z from x 0, z SHZ), tilted as the figure's shader tilts it (fTilt), so that a far card's flag leaves the fist as the figure's does */
export function tallLk(lk){ return lk?HT[lk[0]&15]:1; }
const PRS=[0,0,0];   /* (one array, written each call: nothing is made anew each frame) */
export function poleRest(item,aE,y,hi){ const e=Math.min(2.95,Math.max(0,aE)), u=Math.min(1,Math.max(0,(e-1.6)/0.7)), w=item>0.5&&item<9.5?u*u*(3-2*u):0; if(hi&&item>0.5&&item<9.5){ hi(y,w,PRS); PRS[2]-=SHZ; return PRS; }   /* (hi: r3d-crew-hands.js poleHi, the better screens' pole across the fist) */ if(!w){ PRS[0]=0; PRS[1]=y; PRS[2]=0; return PRS; }
  const d=y-0.80, a=0.72*w, b=-0.34*w, yy=Math.cos(a)*d; PRS[0]=-Math.sin(a)*d; PRS[1]=0.80+Math.cos(b)*yy; PRS[2]=Math.sin(b)*yy; return PRS; }

/* ---------------- the sheet: loaded once a tier, shared by every world (never freed); a 1 x 1 grey stands in until it has come ---------------- */
const SHEET={};
export function crewSheet(lo){ const k=lo?"lo":"hi"; let t=SHEET[k]; if(t) return t;
  t=SHEET[k]=new THREE.Texture(); t.flipY=false; t.colorSpace=THREE.NoColorSpace; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=lo?1:4; t.userData={ok:false,n:0};
  const get=()=>{ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; t.userData.ok=true; }; im.onerror=()=>{ if(t.userData.n<4) setTimeout(get,[1000,3000,8000,20000][t.userData.n++]); }; im.src=new URL("./art/crew-"+k+".webp?g=145",import.meta.url).href; };
  try{ get(); }catch(e){} return t; }

/* ---------------- the shader: the joints bend in the vertex shader (as before), the clothes take their colour and their place on the sheet ---------------- */
const f3=v=>"vec3("+v[0].toFixed(4)+","+v[1].toFixed(4)+","+v[2].toFixed(4)+")", f4=v=>"vec4("+v.map(x=>(+x).toFixed(4)).join(",")+")";
/* (2026-12-28) the man's numbers (one instance each) and the functions that bend him, shared with his hands near the lens (r3d-crew-hands.js) */
export const CREW_INST="attribute vec4 iP; attribute vec4 iL; attribute vec4 iT; attribute vec4 iR; attribute vec4 iQ; attribute vec4 iC; attribute vec4 iD; attribute vec4 iG;";
export const CREW_FN=`vec2 cr2(vec2 v,float a){ float c=cos(a), s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
float legH(float h,float k){ return 0.43*cos(h)+0.41*cos(k-h)+0.09; }
vec3 skA(vec3 c){ float l=dot(c,vec3(0.2126,0.7152,0.0722)), u=smoothstep(0.16,0.42,l); return max(mix(vec3(l),c,mix(1.08,1.45,u)),0.0)*mix(1.0,0.68,u); }   /* (2026-12-27: pale skin keeps its warmth in the sun, no grey-white mask: a little more colour, light tones a little darker) */
vec3 skinOf(float f){ ${SKIN.map((c,i)=>(i?"else ":"")+(i<SKIN.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f3(c)+";").join(" ")} }
vec3 hairOf(float f){ ${HAIR.map((c,i)=>(i?"else ":"")+(i<HAIR.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f3(c)+";").join(" ")} }
vec4 bodyOf(float f){ ${BODY.map((c,i)=>(i?"else ":"")+(i<BODY.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f4(c)+";").join(" ")} }
vec4 headOf(float f){ ${HV.map((c,i)=>(i?"else ":"")+(i<HV.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f4(c)+";").join(" ")} }
float tallOf(float f){ ${HT.map((c,i)=>(i?"else ":"")+(i<HT.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+c.toFixed(3)+";").join(" ")} }
vec4 styleOf(float f){ ${STY.map((c,i)=>(i?"else ":"")+(i<STY.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f4(c)+";").join(" ")} }
/* (2026-12-28) his build: across and up (iD.y: four builds; a woman a little narrower and 7 % shorter) */
vec2 buildOf(float b,float fem){ float gs=b<0.5?1.0:b<1.5?0.92:b<2.5?1.07:1.10, hs=b<0.5?1.0:b<1.5?1.04:b<2.5?0.97:1.0; return vec2(gs*(1.0-0.08*fem),hs*(1.0-0.07*fem)); }
/* (2026-12-28) the body of who he is, on the one figure, before the joints bend it: a belly over the belt, a broad chest and arms or a thin frame, the shoulders and the head come forward with the years;
   a woman: the bust, the waist, the hips, the seat, a narrower neck, smaller hands and feet. B = bodyOf(face) */
vec3 shapeP(vec3 p,float z,float j,vec4 B){ float bel=B.x, brd=B.y, stp=B.z, fem=B.w, az=abs(p.z), sd=p.z<0.0?-1.0:1.0;
  if(z==1.0||z==18.0||(z==2.0&&j<0.5)){ float fx=smoothstep(-0.03,0.09,p.x), bk=smoothstep(0.0,-0.07,p.x);
    p.x+=bel*0.060*exp(-pow((p.y-1.09)/0.10,2.0))*fx*(1.0-0.5*smoothstep(0.08,0.17,az));
    p.z*=1.0+bel*0.06*exp(-pow((p.y-1.04)/0.12,2.0))+brd*0.06*smoothstep(1.10,1.40,p.y)-fem*0.10*exp(-pow((p.y-1.10)/0.07,2.0))+fem*0.08*exp(-pow((p.y-0.90)/0.07,2.0));
    p.x*=1.0+brd*0.05*smoothstep(1.10,1.35,p.y);
    p.x+=fem*0.036*exp(-pow((p.y-1.272)/0.050,2.0))*exp(-pow((az-0.066)/0.040,2.0))*fx-fem*0.018*exp(-pow((p.y-0.90)/0.06,2.0))*bk;
    p.x+=stp*(0.020*smoothstep(1.20,1.48,p.y)-0.014*exp(-pow((p.y-1.36)/0.09,2.0))*bk); }
  else if(z==14.0||z==16.0){ vec2 ax=vec2(0.006,sd*0.19); p.xz=ax+(p.xz-ax)*(z==14.0?1.0+brd*0.09+bel*0.04-fem*0.06:1.0-fem*0.10); if(z==16.0) p.y=0.91+(p.y-0.91)*(1.0-fem*0.10); p.x+=stp*0.020; }
  else if(z==2.0){ vec2 ax=vec2(0.010,sd*0.105); p.xz=ax+(p.xz-ax)*(1.0+brd*0.05+bel*0.05+fem*0.03); }
  else if(z==17.0){ p.x*=1.0-fem*0.10; p.z=sd*0.125+(p.z-sd*0.125)*(1.0-fem*0.08); }
  else if(z==4.0&&j<1.5){ vec2 o=vec2(-0.008,0.0); float k=smoothstep(1.46,1.60,p.y); p.xz=o+(p.xz-o)*(1.0+brd*0.08+bel*0.03-fem*0.12); p.x+=stp*0.028*k; p.y-=stp*0.008*k; }
  if(j==2.0||j==12.0){ p.x+=stp*0.028; p.y-=stp*0.008; if(z==4.0&&fem>0.5){ float lw=smoothstep(1.665,1.585,p.y); p.z*=1.0-0.09*lw; p.x-=0.005*lw*smoothstep(0.03,0.09,p.x); } }   /* (her jaw narrower, her chin smaller) */
  return p; }
vec3 bendArm(vec3 p,float j,float pv){ float R=step(4.5,j), sd=R*2.0-1.0, zs=sd*${SHZ.toFixed(3)}; vec3 a=mix(iQ.xyz,iR.xyz,R); float k=floor(a.z/3.0), E=a.z-3.0*k, tw=k/40.0;
  /* the elbow: a bend of E, in a plane turned by tw about the upper arm (0 forward, pi/2 in across the body, more: behind him): arms folded, hands on the hips, behind the back */
  if(j==4.0||j==6.0||j==11.0){ vec3 e=vec3(0.0,${ELB.toFixed(2)},zs)*pv, q=p-e; q.xz=cr2(q.xz,tw*sd); q.xy=cr2(q.xy,E); q.xz=cr2(q.xz,-tw*sd); p=e+q; }
  vec2 q=cr2(vec2(p.y-${SHO.toFixed(2)}*pv,(p.z-zs*pv)*sd),-a.y); p.y=${SHO.toFixed(2)}*pv+q.x; p.z=zs*pv+q.y*sd; vec2 o2=vec2(0.0,${SHO.toFixed(2)})*pv; p.xy=o2+cr2(p.xy-o2,a.x); return p; }
/* (2026-12-28) a flag's pole in a fist folded up to the shoulder (elbow past 1.6): it leaves the fist upright, a little back and out, past his ear; on along the forearm it went forward and in, across his face */
vec3 fTilt(vec3 p,float pv,float w){
#ifdef MX_HANDS
  vec3 h=MXH_PG*pv, q=p-h;   /* (on the better screens the pole lies across the fist, r3d-crew-hands.js: it tilts about its grip there) */
#else
  vec3 h=vec3(0.0,0.80,${SHZ.toFixed(3)})*pv, q=p-h;
#endif
  q.xy=cr2(q.xy,0.72*w); vec2 r=cr2(q.yz,-0.34*w); return h+vec3(q.x,r); }
vec3 bendTop(vec3 p,float pv){ p.xz=cr2(p.xz,iT.y); vec2 o=vec2(0.0,0.95)*pv; p.xy=o+cr2(p.xy-o,-iT.x); return p; }
/* (2026-12-27) a point carried by joint j: the leg (hip, knee), the arm (shoulder, elbow) and the head, then the chest's lean and turn (pv 0: a normal) */
vec3 chainJ(vec3 p,float j,float pv,float af){
  if(j>6.5&&j<10.5){ float R=step(8.5,j), h=mix(iL.x,iL.y,R), k=mix(iL.z,iL.w,R); vec2 kn=vec2(0.0,${KNEE.toFixed(2)})*pv, hp=vec2(0.0,${HIP.toFixed(2)})*pv;
    if(j==8.0||j==10.0){ if(af>0.0){ vec2 an=vec2(0.0,0.09)*pv; p.xy=an+cr2(p.xy-an,clamp(k-h,-0.35,0.60)*af); } p.xy=kn+cr2(p.xy-kn,-k); }   /* (the ankle: the foot keeps its sole on the ground as the shin leans, as far as an ankle goes; kneeling, the toes stay bent under) */
    p.xy=hp+cr2(p.xy-hp,h); return p; }
  if(j>2.5&&j<11.5) p=bendArm(p,j,pv);
  if(j==2.0||j==12.0){ vec2 o=vec2(0.0,1.58)*pv; p.xy=o+cr2(p.xy-o,iT.w); p.xz=cr2(p.xz,iT.z); }
  if((j>0.5&&j<6.5)||j>10.5) p=bendTop(p,pv);
  return p; }
`;
const VS_PARS=`attribute vec4 aJ; attribute vec3 aU; attribute vec2 aW; ${CREW_INST} uniform float uT; varying vec3 vFl; varying float vAl; varying float vSh; varying vec3 vCU; varying vec3 vC1; varying vec3 vC2;
${CREW_FN}vec3 cwP; vec3 cwN;
#ifdef MX_HANDS
uniform float uNearH;
#endif
void crewBend(){ vec3 p=position, n=normal; float j=floor(aJ.x+0.5), z=floor(aJ.y+0.5), kd=floor(iQ.w+0.5); vFl=vec3(0.0); vAl=1.0; vSh=1.0;
  float capT=mod(floor(floor(iG.x+0.5)/16.0),4.0), topV=mod(floor(iG.y+0.5),4.0), fc=mod(floor(iG.x+0.5),16.0); vec4 B=bodyOf(fc);
  /* (2026-12-28) his hair (zone 19, aJ.z: 0 its line .. 1 the crown): fuller or cropped; gone back from the forehead, gone from the top, shaved; a woman's covers the tops of her ears */
  if(z==19.0){ vec4 S=styleOf(fc); vec3 hc=vec3(0.014,1.668,0.0); vec2 hq=vec2(p.x-hc.x,p.z); float ca=hq.x/max(length(hq),1e-4), f=aJ.z, fr=smoothstep(0.15,0.85,ca), vol=capT>0.5&&capT<1.5?S.x:min(S.x,-0.005);   /* (under a cap the hair lies flat) */
    bool gone=f<S.y*fr-0.001||f>S.z+0.001; p+=n*vol*smoothstep(0.0,0.45,f); if(S.w>0.5&&f<0.3) p.y-=0.010*(1.0-smoothstep(0.0,0.6,abs(ca)))*(1.0-f/0.3);
    if(S.w>1.5&&f<0.36){ float k=pow(1.0-f/0.36,1.6), bk=smoothstep(0.35,-0.5,ca); p.y-=0.17*k*bk; p.x-=0.030*k*bk*smoothstep(-0.2,-0.9,ca); p.z*=1.0+0.25*k*bk*(1.0-abs(ca)); }   /* (her hair loose: it falls behind the ears and the neck to the shoulders) */
    if(gone) p=hc+(p-hc)*0.86; }
  if(z==16.0){ float sh=p.z>0.0?1.0:-1.0, zc=sh*${SHZ.toFixed(3)}, e=mod(sh>0.0?iR.z:iQ.z,3.0), t=max(max(smoothstep(1.25,1.75,e)*1.30,sh>0.0&&kd>0.5?1.10:0.0),0.42)*smoothstep(0.815,0.785,p.y), cg=kd==10.0?min(clamp(iR.w,0.0,1.0),smoothstep(0.70,0.85,iR.x)):0.0; t=mix(t,(sh>0.0?0.98:0.94)*smoothstep(0.815,0.785,p.y),cg);   /* (2026-12-28: the fingers close into a fist while the elbow is bent (arms folded, hands on the hips, a phone up) and round what the right hand holds; hanging, a little curled; straight they stood out of a folded arm like sticks and hung like carrots) */
    if(t>0.0){ float c=cos(0.5*sh), s=sin(0.5*sh), ct=cos(t), st=sin(t); vec3 q=vec3((p.x-0.006)*c-(p.z-zc)*s,p.y-0.800,(p.x-0.006)*s+(p.z-zc)*c), m=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);
      q=vec3(q.x,-sh*q.z*st+q.y*ct,q.z*ct+sh*q.y*st); m=vec3(m.x,-sh*m.z*st+m.y*ct,m.z*ct+sh*m.y*st);
      p=vec3(0.006+q.x*c+q.z*s,q.y+0.800,zc-q.x*s+q.z*c); n=vec3(m.x*c+m.z*s,m.y,-m.x*s+m.z*c); }
    if(cg>0.0){ float wf=cg*smoothstep(0.915,0.895,position.y), th=sh*(sh>0.0?-0.78:-0.715)*wf, D=(sh>0.0?-0.32:-0.364)*wf, R=(sh>0.0?0.20:2.80)*wf, c1=cos(th), s1=sin(th), c2=cos(D), s2=sin(D), c3=cos(R), s3=sin(R); vec3 W=vec3(0.006,0.905,zc), q=p-W, m=n;   /* (2026-12-28: the camera at his eye: the right palm flat on the camera's right side, the fingers over its top; the left turned palm up under the long lens, the fingers round its side, the thumb forward, its elbow tucked in under it. Fitted on this mesh: the palms 2 to 7 mm off, nothing deeper in than 4 mm. r3d-crew.js puts the arms there) */
      q.yz=vec2(q.y*c1-q.z*s1,q.y*s1+q.z*c1); m.yz=vec2(m.y*c1-m.z*s1,m.y*s1+m.z*c1); q.xy=vec2(q.x*c2-q.y*s2,q.x*s2+q.y*c2); m.xy=vec2(m.x*c2-m.y*s2,m.x*s2+m.y*c2); q.xz=vec2(q.x*c3+q.z*s3,-q.x*s3+q.z*c3); m.xz=vec2(m.x*c3+m.z*s3,-m.x*s3+m.z*c3); p=W+q; n=m; } }
  if(z!=3.0&&z!=8.0&&z!=13.0) p=shapeP(p,z,j,B);
  if(j==2.0&&z!=3.0&&z!=8.0&&z!=13.0){ vec4 H=headOf(fc); vec3 o=vec3(0.014+B.z*0.028,1.668-B.z*0.008,0.0), q=p-o; q.z*=H.x*(1.0+H.w*smoothstep(-0.03,-0.10,q.y)); q.x*=H.y; if(q.y<0.0) q.y*=H.z; p=o+q; }   /* (his own skull, his own jaw) */
  if(z==13.0){ float tag=floor(aJ.w+0.5); p.y=0.03+iD.x; vAl=0.36*(1.0-aJ.z);
    if(tag>0.5){ bool lf=tag==1.0||tag==3.0; float h=lf?iL.x:iL.y, k=lf?iL.z:iL.w, g=lf?iG.z:iG.w; p.y+=g; if(tag<2.5){ p.x+=0.43*sin(h)+0.41*sin(h-k); vAl=0.62*(1.0-aJ.z)*(1.0-smoothstep(0.0,0.10,iD.z-g-legH(h,k))); } else { p.x+=0.43*sin(h); vAl=0.60*(1.0-aJ.z)*(1.0-smoothstep(0.02,0.09,iD.z-g-0.43*cos(h))); } } }
  if(z==9.0){ vec2 hq=vec2(p.x-0.014,p.z); float ca=hq.x/max(length(hq),1e-4);   /* (2026-12-28: the cap is a shell of its own over the hair, r3d-crew-shape.js; aU.y 0 its crown .. 1 its band) */
    if(aJ.w>0.5&&capT>1.5&&capT<2.5) p=vec3(0.014,1.70,0.0);   /* (a beanie: no bill) */
    else if(aJ.w>0.5&&capT>2.5){ p.x=0.014+(p.x-0.014)*0.62; p.y+=0.004; }   /* (a hard hat: a short brim) */
    else if(capT>1.5&&capT<2.5){ float f=smoothstep(0.45,1.0,aU.y); p.y-=0.026*f*(1.0-0.7*max(ca,0.0)); p.xz=vec2(0.014,0.0)+(p.xz-vec2(0.014,0.0))*(1.0+0.05*f); p.y+=0.008*(1.0-aU.y); }   /* (a beanie: down over the ears, a little high on the crown) */
    else if(capT>2.5){ vec3 o=vec3(0.014,1.668,0.0); p=o+(p-o)*vec3(1.08,1.07,1.09)+vec3(0.0,0.006,0.0); } }   /* (a hard hat: a shell over the head) */
  /* the camera: at his eye while he shoots (fl 1); between the shots it hangs in his right hand at the waist, the long lens forward (fl 0); and in his hand whenever that arm is not up at his eye (2026-12-28: it stood in the air by his shoulder while he folded his arms) */
  float lw=0.0; vec3 camP=vec3(0.0), camN=vec3(0.0); if(z==8.0){ lw=max(1.0-clamp(iR.w,0.0,1.0),smoothstep(0.85,0.70,iR.x));
#ifdef MX_HANDS
    camP=MXH_CM*p+MXH_CT; camN=MXH_CM*n;   /* (the better screens: it hangs by its side in his real hand, the lens down before him, r3d-crew-hands.js) */
#else
    vec3 c=p-vec3(0.20,1.67,0.0); camP=vec3(0.055+c.y,0.80-c.x,0.13+c.z); camN=vec3(n.y,-n.x,n.z);
#endif
  }
#ifdef MX_HANDS
  if(z==21.0){ p=MXH_QC+MXH_QM*(p-MXH_QO); n=MXH_QM*n; }   /* (the phone across his real palm) */
#endif
  bool cloth=z==3.0, on=true; if(cloth) on=kd>0.5&&kd<9.5; else if(z==7.0) on=kd>0.5&&kd<9.5||kd>11.5&&kd<13.5; else if(z==6.0) on=kd==11.0; else if(z==8.0) on=kd==10.0; else if(z==10.0) on=kd==12.0; else if(z==12.0) on=kd==13.0; else if(z==21.0) on=kd==14.0; else if(z==18.0) on=topV<1.5; else if(z==9.0) on=capT<0.5||capT>1.5; else if(z==20.0){ float tw=styleOf(fc).w; on=tw>0.5&&tw<1.5; } if(iD.w>1.5&&z!=13.0&&!((cloth||z==7.0)&&kd>0.5&&kd<9.5)) on=false;   /* (a man drawn as a photo card, r3d-crew-cards.js: here only his shadow, and his flag: its pole and its cloth go on live over the card) */
#ifdef MX_HANDS
  if(z==16.0&&float(gl_InstanceID)<uNearH) on=false;   /* (2026-12-28: the first uNearH men stand within 12 m of the lens: their hands are real ones, r3d-crew-hands.js, the mitt is left out) */
#endif
  if(kd>11.5&&(z==7.0||z==10.0||z==12.0)){ if(z==7.0) p.y=1.38-(0.96-p.y)*1.027; else p.y-=0.12; vec2 g=vec2(0.0,0.82); p.xy=g+cr2(p.xy-g,0.50); n.xy=cr2(n.xy,0.50);
#ifdef MX_HANDS
    p+=MXH_RD;   /* (2026-12-28, the better screens: the handle through the middle of the real fist, r3d-crew-hands.js) */
#endif
  }
#ifdef MX_HANDS
  else if(z==7.0&&kd>0.5&&kd<9.5){ p=MXH_PG+MXH_PR*(p-vec3(0.0,0.80,${SHZ.toFixed(3)})); n=MXH_PR*n; }   /* (the flag's pole across the fist, not on along the forearm through the wrist) */
#endif   /* (a rake or a shovel: 1.5 m of handle through his fist, leaning 29 degrees, the head on the ground 45 cm before him, the top behind his shoulder) */
  float ftw=kd>0.5&&kd<9.5?smoothstep(1.6,2.3,mod(iR.z,3.0)):0.0; if(z==7.0&&ftw>0.0){ p=fTilt(p,1.0,ftw); n=fTilt(n,0.0,ftw); }
  /* the cloth (60 x 75 cm): flying, two to three waves run along it; held ready (fl under 0.85 .. 1), it hangs from the pole with soft folds (worked out below, after the arm has moved the pole) */
  vec3 pa=vec3(0.0), pb=vec3(0.0), qa=vec3(0.0), qb=vec3(0.0); float zz=0.0, dz=0.0, fy=0.0; float hang=0.0, Lx=0.75, u=aJ.z, fold=0.0, sg=0.0;
  if(cloth){ float a=iR.w, fs=1.0+4.0*(iQ.w-kd), fbg=clamp((fs-1.0)*4.0,0.0,1.0), K1=mix(9.5,14.5,fbg), K2=mix(15.5,23.0,fbg), A=min(1.0,a), w=0.35+0.65*A, ph=uT*7.4-u*K1+aJ.w*2.1+iP.x*3.1, ph2=uT*11.3-u*K2+iP.z*1.7+aJ.w*3.0; Lx=0.75*fs; hang=1.0-smoothstep(0.85,1.0,a);   /* (2026-12-27: one and a half waves along a marshal's flag, not a zigzag of two and a half) */
    zz=(sin(ph)*0.085+sin(ph2)*0.022)*u*w; dz=((-K1*0.085*cos(ph)-K2*0.022*cos(ph2))*u+sin(ph)*0.085+sin(ph2)*0.022)*w/Lx; fy=sin(uT*4.6-u*4.2+iP.x)*0.05*u*a;
    zz*=1.0+1.4*fbg; dz*=1.0+1.4*fbg; fy-=fbg*u*u*(0.06+0.10*(1.0-A))*(1.0-aJ.w); sg=fbg*A*(0.80*sin(uT*6.0-1.57-1.9*u)+0.22*sin(uT*9.7-3.3*u+aJ.w*1.4));   /* (the finish's big checkered flag, r3d-finish.js: deeper waves, and it swings round the pole with the arm: sg, used below) */
    p.y=-0.48+(p.y+0.48)*fs; pa=vec3(0.0,-0.47+u*0.72,${SHZ.toFixed(3)}); pb=pa+vec3(0.0,0.1,0.0); qa=vec3(0.0,p.y,${SHZ.toFixed(3)}); qb=qa+vec3(0.0,0.1,0.0);
#ifdef MX_HANDS
    { vec3 h0=vec3(0.0,0.80,${SHZ.toFixed(3)}); pa=MXH_PG+MXH_PR*(pa-h0); pb=MXH_PG+MXH_PR*(pb-h0); qa=MXH_PG+MXH_PR*(qa-h0); qb=MXH_PG+MXH_PR*(qb-h0); }   /* (along the pole where the fist holds it) */
#endif
    p.x=u*Lx; p.z+=zz; p.y+=fy; n=normalize(vec3(-dz,0.0,1.0)); vSh=0.70+0.30*clamp(0.5-0.8*dz,0.0,1.0); vSh*=mix(1.0,(0.80+0.20*cos(sg*2.0))*1.40,fbg); if(iC.w>1.5){ float ex=p.x; p.x=p.z-${SHZ.toFixed(3)}; p.z=${SHZ.toFixed(3)}+ex; n=n.zyx; } vFl=vec3(kd,u,aJ.w); }
  /* the body (every zone but the cloth, the camera and the shadows): a mix of two joints' ways, by the vertex's weight (the skin's elbows, knees, hips, shoulders and neck bend round) */
  if(!cloth&&z!=8.0&&z!=13.0){ float j2=floor(aW.x+0.5), af=z==17.0?smoothstep(0.125,0.05,position.y):0.0; vec3 p1=chainJ(p,j,1.0,af), n1=chainJ(n,j,0.0,af); if(aW.y>0.002){ p=mix(p1,chainJ(p,j2,1.0,af),aW.y); n=normalize(mix(n1,chainJ(n,j2,0.0,af),aW.y)); } else { p=p1; n=n1; } }
  else {
  if(j>6.5&&j<10.5){ float R=step(8.5,j), h=mix(iL.x,iL.y,R), k=mix(iL.z,iL.w,R); if(j==8.0||j==10.0){ p.xy=vec2(0.0,${KNEE.toFixed(2)})+cr2(p.xy-vec2(0.0,${KNEE.toFixed(2)}),-k); n.xy=cr2(n.xy,-k); } p.xy=vec2(0.0,${HIP.toFixed(2)})+cr2(p.xy-vec2(0.0,${HIP.toFixed(2)}),h); n.xy=cr2(n.xy,h); }
  else if(j>2.5&&j<11.5){ p=bendArm(p,j,1.0); n=bendArm(n,j,0.0); if(cloth){ if(ftw>0.0){ pa=fTilt(pa,1.0,ftw); pb=fTilt(pb,1.0,ftw); qa=fTilt(qa,1.0,ftw); qb=fTilt(qb,1.0,ftw); } pa=bendArm(pa,j,1.0); pb=bendArm(pb,j,1.0); qa=bendArm(qa,j,1.0); qb=bendArm(qb,j,1.0); } }
  if(j==2.0||j==12.0){ p.xy=vec2(0.0,1.58)+cr2(p.xy-vec2(0.0,1.58),iT.w); n.xy=cr2(n.xy,iT.w); p.xz=cr2(p.xz,iT.z); n.xz=cr2(n.xz,iT.z); }
  if(lw>0.001){ p=mix(p,bendArm(camP,6.0,1.0),lw); n=normalize(mix(n,bendArm(camN,6.0,0.0),lw)); }
  if((j>0.5&&j<6.5)||j>10.5){ p=bendTop(p,1.0); n=bendTop(n,0.0); if(cloth){ pa=bendTop(pa,1.0); pb=bendTop(pb,1.0); qa=bendTop(qa,1.0); qb=bendTop(qb,1.0); } } }
  /* (package 9) the flying cloth turns about its pole toward the lens: it flies back and out from the pole and swings, but never shows the lens its edge only (the owner's crumpled yellow flag, the flat green one). Smoothly: the way back and out is turned toward the side that faces the lens, by as much as it is off it */
  vec3 cm=vec3(0.0); if(cloth){ vec2 bs=buildOf(iD.y,B.w); float gs=bs.x, hs=bs.y*(iD.w>1.5?1.0:tallOf(fc)); cm=cameraPosition-iP.xyz; cm.xz=cr2(cm.xz,-iP.w); cm.xz/=gs; cm.y/=hs; }
  if(cloth&&hang<0.999){
    vec3 d=normalize(qa-qb), vd=normalize(cm-qa); float sw=0.55*sin(uT*1.9+iP.x*1.3+iP.z*0.7); vec3 pr=vec3(-0.70*cos(sw)-0.71*sin(sw),0.25,0.71*cos(sw)-0.70*sin(sw)); vec3 ep=normalize(pr-d*dot(pr,d)+vec3(0.0,0.0,1e-4)), bb=normalize(cross(d,vd)+vec3(0.0,1e-4,0.0)), e=normalize(ep+2.2*bb*dot(bb,ep)), nn=normalize(cross(d,e)); if(abs(sg)>1e-4){ e=e*cos(sg)+nn*sin(sg); nn=normalize(cross(d,e)); }   /* (nn: the side its triangles face, so that the side toward the light is the lit one) */
    p=qa+e*(u*Lx)+nn*zz-d*fy; n=normalize(nn-e*dz); }
  /* held ready, it hangs from the pole, square to it, swaying a little, turned toward the side that faces the lens (a breeze: it shows the lens its edge only in a narrow band); sd the side its triangles face.
     Its side away from the sun is lit as its lit side, 40 % darker in the finished picture (0.36 of the light: the film curve; in the fragment the normal is mirrored across the sun's plane, so no seam where the sun grazes it) */
  if(cloth&&hang>0.001){ vec3 d=normalize(pb-pa), g=vec3(0.0,-1.0,0.0), ep=g-d*dot(g,d); ep=dot(ep,ep)>0.0025?normalize(ep):normalize(cross(d,vec3(0.0,0.0,1.0))+vec3(1e-4,0.0,0.0)); float sw2=0.22*sin(uT*0.9+iP.x*1.1+iP.z*0.6); ep=normalize(ep*cos(sw2)+cross(d,ep)*sin(sw2));
    vec3 bw=cross(d,normalize(cm-pa)), dn=normalize(ep+1.1*bw*clamp(dot(bw,ep)*6.0,-1.0,1.0)), sd=normalize(cross(d,dn)+vec3(0.0,0.0,1e-4)); float v=aJ.w, fph=u*11.0+uT*1.1+iP.x*2.0+v*0.9, fa=(0.034+0.010*sin(uT*0.7+iP.z))*(0.30+0.70*v), f=sin(fph)*fa+0.006*sin(u*22.0+uT*1.7)*v, df=(cos(fph)*fa*11.0+0.006*22.0*cos(u*22.0+uT*1.7)*v)/0.72;
    vec3 ph=pa+dn*(v*0.60*0.97)+sd*f+d*(0.03*v*v*sin(uT*1.6+iP.x)); vec3 nh=normalize(sd-d*df);
    p=mix(p,ph,hang); n=normalize(mix(n,nh,hang)); vSh=mix(vSh,0.52+0.48*clamp(0.5-0.75*df,0.0,1.0),hang); }
  { vec2 bs=buildOf(iD.y,B.w); float gs=bs.x, hs=bs.y*(iD.w>1.5?1.0:tallOf(fc));   /* (over his photo card his flag and shadow keep the card's height) */
    if(cloth){ vec3 r=mix(qa,pa,hang), o=p-r; r.xz*=gs; r.y*=hs; p=r+o; }   /* (2026-12-27: the flag 75 x 60 cm whatever his build: only where his hand holds it moves with him) */
    else if(j==2.0||j==12.0||z==9.0||z>18.5){ vec3 o=bendTop(vec3(0.0,1.58,0.0),1.0); p.xz=o.xz*gs+(p.xz-o.xz)*(1.0+(gs-1.0)*0.35); p.y*=hs; }   /* (a heavy man's head is not a wide head) */
    else { p.xz*=gs; p.y*=hs; } }
  p.xz=cr2(p.xz,iP.w); n.xz=cr2(n.xz,iP.w); cwP=on?p+iP.xyz:vec3(0.0,-900.0,0.0); cwN=n; }
`;
/* the colours: vC1 the cloth's own, vC2 the second (the shirt under a vest, the dust on the trousers, the mud on the boots, bare skin under a short sleeve), silver for the bands; the sheet's
   R the shade, G the second colour's weight, B the silver's. iG.x = face + 16 cap kind + 64 cap colour, iG.y = top + 4 trousers + 16 sleeves + 64 gloves + 128 boots + 256 sleeve colour; iC: the top's colour */
const VS_COL=`{ float z=floor(aJ.y+0.5), reg=floor(aU.z+0.5), lf=floor(iG.x+0.5), face=mod(lf,16.0), capT=mod(floor(lf/16.0),4.0), capC=floor(lf/64.0), lt=floor(iG.y+0.5), topT=mod(lt,4.0), trT=mod(floor(lt/4.0),4.0), slT=mod(floor(lt/16.0),4.0), glv=mod(floor(lt/64.0),2.0), bt=mod(floor(lt/128.0),2.0), slC=floor(lt/256.0);
  vec3 sk=skA(skinOf(face)), top=iC.rgb*0.78; float q8=mod(slC,8.0); vec4 cl=vec4(0.0); float md=1.0;
  vec3 shirt=q8<0.5?vec3(0.045,0.057,0.110):q8<1.5?vec3(0.110,0.110,0.105):q8<2.5?vec3(0.045,0.075,0.045):q8<3.5?vec3(0.072,0.019,0.024):q8<4.5?vec3(0.036,0.036,0.039):q8<5.5?vec3(0.40,0.39,0.37):q8<6.5?vec3(0.060,0.090,0.150):vec3(0.110,0.075,0.045);
  if(mod(iD.w,2.0)>0.5||topT>1.5) shirt=top*1.05;   /* (a polo's or a jacket's sleeves are of the garment) */
  vC1=vec3(1.0); vC2=vec3(1.0); vColor=color;
  if(z==4.0&&floor(aJ.x+0.5)==2.0&&(capT<0.5||capT>2.5)){ float bf=smoothstep(0.030,0.085,position.x)*smoothstep(1.612,1.676,position.y); vColor*=1.0-(capT>2.5?0.26:0.42)*bf; }   /* (2026-12-28: the brow and the eyes in the shade of his cap's bill or of a hard hat's brim) */
  if(z==1.0){ vC1=topT<1.5?shirt:top; vC2=topT<1.5?shirt*0.8:shirt; }   /* (under a vest or a bib: his shirt) */
  else if(z==18.0){ vC1=top; vC2=shirt; }   /* the vest's own colour; the second: the shirt seen through its armholes and its V */
  else if(z==13.0){ vColor=vec3(0.02,0.015,0.01); md=0.0; }
  else if(z==2.0){ float q=mod(slC+trT,3.0); vC1=trT<0.5?(q<0.5?vec3(0.052,0.064,0.098):q<1.5?vec3(0.068,0.076,0.098):vec3(0.042,0.050,0.074)):trT<1.5?(q<0.5?vec3(0.150,0.118,0.072):q<1.5?vec3(0.115,0.098,0.062):vec3(0.092,0.086,0.060)):trT<2.5?vec3(0.050,0.050,0.053):(q<0.5?vec3(0.092,0.095,0.098):vec3(0.070,0.074,0.078));   /* (2026-12-27: the dark ones lighter: black trousers were holes in the picture, half as bright as the crowd's) */ vC2=vec3(0.150,0.115,0.078); }
  else if(z==4.0){ vC1=sk; vC2=sk; }
  else if(z==16.0){ vC1=glv>0.5?vec3(0.060,0.050,0.040):sk; vC2=glv>0.5?vec3(0.030,0.026,0.022):min(sk*1.35,vec3(1.0)); }
  else if(z==17.0){ vC1=bt<0.5?vec3(0.068,0.044,0.026):vec3(0.026,0.025,0.024); vC2=vec3(0.15,0.125,0.098); vColor*=1.0-0.35*max(normal.y,0.0); }   /* (the instep's top in the light from above: creased leather, not a lit shelf) */
  else if(z==9.0){ float q=mod(capC,8.0); vC1=capT>0.5&&capT<1.5?hairOf(face):capT>2.5?(q<3.5?vec3(0.42,0.33,0.02):vec3(0.55,0.20,0.03)):q<0.5?vec3(0.020,0.022,0.030):q<1.5?vec3(0.035,0.045,0.090):q<2.5?vec3(0.150,0.130,0.090):q<3.5?vec3(0.30,0.04,0.035):q<4.5?vec3(0.045,0.075,0.040):q<5.5?vec3(0.40,0.40,0.38):q<6.5?top:vec3(0.10,0.10,0.10); vC2=vC1*0.55; }
  else if(z==14.0){ vC1=shirt; vC2=slT>0.5&&slT<1.5?sk:shirt*0.6; }
  else if(z>18.5){ vC1=hairOf(face); if(z<19.5){ vec4 S=styleOf(face); vec2 hq=vec2(position.x-0.014,position.z); float fr=smoothstep(0.15,0.85,hq.x/max(length(hq),1e-4)), r0=S.y*fr; vC1=mix(sk*0.92,vC1,smoothstep(r0,r0+0.34,aJ.z)*(1.0-smoothstep(S.z-0.20,S.z,aJ.z)*step(S.z,0.99))); } vC2=vC1*0.55; }   /* (2026-12-28: the hair and the ponytail, r3d-crew-shape.js; the hairline thins into the skin) */
  else if(z==3.0){ vC1=vec3(1.0); vC2=vec3(1.0); }
  else if(z==21.0) md=0.0;
  else { md=0.0; if(z==10.0||z==12.0) vColor=vec3(0.16,0.16,0.17); else if(z==7.0&&floor(iQ.w+0.5)>11.5) vColor=vec3(0.30,0.20,0.10); }
  /* its place on the sheet (u0, v0, du, dv) */
  if(reg<0.5) md=0.0;
  else if(reg<1.5){ cl=vec4(mod(face,8.0)*0.125,floor(face/8.0)*0.125,0.125,0.125); md=2.0; }
  else if(reg<2.5) cl=vec4(topT*0.25,0.25,0.25,0.25);
  else if(reg<3.5) cl=vec4(trT*0.125,0.5,0.125,0.25);
  else if(reg<4.5) cl=vec4(0.5+slT*0.125,0.5,0.125,0.25);
  else if(reg<5.5) cl=vec4(0.0,0.75,0.25,0.125);
  else if(reg<6.5) cl=vec4(0.25+glv*0.125,0.75,0.125,0.125);
  else if(reg<7.5) cl=vec4(0.5+bt*0.125,0.75,0.125,0.125);
  else if(reg<8.5) cl=vec4(0.75+mod(capT,2.0)*0.125,0.75+floor(capT/2.0)*0.0625,0.125,0.0625);
  else if(reg>10.5) cl=vec4(0.25+topT*0.25,0.875,0.25,0.125);
  else cl=vec4(0.0,0.875,0.25,0.125);
  if(z>18.5) cl=vec4(0.875,0.75,0.125,0.0625);   /* (the hair is the hair's whatever he wears on it) */
  if(z==21.0&&aJ.w>0.5) md=3.0;   /* (the phone's screen: lit while it is up, to film or read, by the bend of his right elbow; dark glass while it hangs) */
  vCU=vec3(cl.xy+(0.006+clamp(aU.xy,0.0,1.0)*0.988)*cl.zw,md); if(md>2.5) vCU.x=smoothstep(1.1,1.6,mod(iR.z,3.0)); if(uRdy<0.5&&md>0.5&&md<2.5){ vCU.z=0.5; if(md>1.5){ vC1=sk; } } }`;
/* the crew's shadow (used when the photo cards are baked: the same joints, only the depth) */
export function crewDepth(U){ const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=U.uT; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+VS_PARS).replace("#include <begin_vertex>","crewBend();\nvec3 transformed=cwP;"); }; m.customProgramCacheKey=()=>"mx-crew-depth"; return m; }
/* (2026-12-28) hands: the better screens draw the hands near the lens apart (r3d-crew-hands.js): m.userData.NH.value = how many of the first men have theirs there (their mitts are left out here) */
export function crewMat(U,q,hands){ const lo=!!(q&&(q.lo||(q.texMax||2048)<=512)), map=crewSheet(lo), RD={value:0}, NH={value:0}, EY={value:new Float32Array(4*FACE_N)};
  const m=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,transparent:true,forceSinglePass:true}); if(hands) m.defines=Object.assign({},hands);   /* (hands: r3d-crew-hands.js GRIP.defs: MX_HANDS and where the fists hold the pole and the handle) */
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=U.uT; sh.uniforms.uCrewMap={value:map}; sh.uniforms.uRdy=RD; if(hands){ sh.uniforms.uNearH=NH; sh.uniforms.uEye=EY; }
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform float uRdy;\n"+VS_PARS+FACE_VS_PARS)
      .replace("#include <color_vertex>","#include <color_vertex>\n"+VS_COL+FACE_VS)
      .replace("#include <beginnormal_vertex>","crewBend();\nvec3 objectNormal=cwN;").replace("#include <begin_vertex>","vec3 transformed=cwP;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform sampler2D uCrewMap; uniform float uRdy;\nvec3 skA(vec3 c){ float l=dot(c,vec3(0.2126,0.7152,0.0722)), u=smoothstep(0.16,0.42,l); return max(mix(vec3(l),c,mix(1.08,1.45,u)),0.0)*mix(1.0,0.68,u); }\nvarying vec3 vFl; varying float vAl; varying float vSh; varying vec3 vCU; varying vec3 vC1; varying vec3 vC2;\nvec3 flagC(vec3 f){ if(f.x<1.5) return vec3(0.92,0.62,0.02); if(f.x<2.5) return vec3(0.86,0.86,0.82); if(f.x<3.5) return vec3(0.02,0.26,0.06); if(f.x<4.5) return mod(floor(f.y*7.98)+floor(f.z*5.98),2.0)<0.5?vec3(0.86,0.84,0.78):vec3(0.008); return f.x<5.5?vec3(0.62,0.02,0.03):vec3(0.03,0.09,0.55); }\n"+faceFsPars(SKIN,HAIR))
      .replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vAl;\nif(vFl.x>0.5) diffuseColor.rgb=flagC(vec3(floor(vFl.x+0.5),vFl.yz))*0.75*vSh*(1.0-0.24*max(smoothstep(0.93,0.995,vFl.y),max(smoothstep(0.07,0.01,vFl.z),smoothstep(0.93,0.99,vFl.z))));\nfloat tapeW=0.0; if(vCU.z>2.5) diffuseColor.rgb*=0.2; else if(vCU.z>0.75){ vec3 tx=texture2D(uCrewMap,vCU.xy).rgb; tapeW=vCU.z>1.5?0.0:tx.b; diffuseColor.rgb*=vCU.z>1.5?skA(pow(tx,vec3(2.2))):mix(mix(vC1,vC2,tx.g),vec3(0.46,0.47,0.45),tx.b)*max(1.0+(tx.r*2.0-1.0)*1.5,0.25); } else if(vCU.z>0.25) diffuseColor.rgb*=vC1;"+FACE_FS)
      .replace("#include <lights_fragment_end>",FACE_FS_LIGHT+"#include <lights_fragment_end>")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n#if NUM_DIR_LIGHTS > 0\nif(vFl.x>0.5){ float kl=dot(normal,directionalLights[0].direction); diffuseColor.rgb*=mix(0.36,1.0,smoothstep(-0.12,0.12,kl)); if(kl<0.0) normal-=2.0*kl*directionalLights[0].direction; }\n#endif")
      .replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(0.022,0.022,0.021)*tapeW; if(vCU.z>2.5) totalEmissiveRadiance+=vec3(0.46,0.53,0.66)*vCU.x; { vec3 vv=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float rim=pow(1.0-clamp(abs(dot(normal,vv)),0.0,1.0),3.0)*(0.35+0.65*clamp(dot(normal,up)+0.3,0.0,1.0)); totalEmissiveRadiance+=vec3(0.060,0.061,0.064)*rim*(1.0-step(0.5,vFl.x))*vAl; }");   /* (the tape sends the floodlight back toward the lens; a thin rim of light on the edges that face up) */
    lambertPeople(sh);
    const upd=()=>{ RD.value=map.userData.ok?1:0; }; upd(); m.userData.rdy=upd; };
  m.userData.sheet=map; m.userData.RD=RD; m.userData.NH=NH; m.userData.EY=EY; m.customProgramCacheKey=()=>hands?"mx-crew20h":"mx-crew19"; return m; }
