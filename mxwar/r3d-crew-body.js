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
import {SKIN_N,SKIN_B64,SKIN_M,SKIN_MR} from "./r3d-crew-skin.js";   /* (2026-12-27, the art director: "block men"): the body from the shoulders to the boots, sculpted and weighted to two joints a vertex */
const PI=Math.PI, TAU=PI*2;
export const HIP=0.93, KNEE=0.50, SHO=1.44, ELB=1.15, SHZ=0.19, SPLAY=0.030, FOOTZ=0.095+SPLAY;
/* the twelve faces' skin and hair (the sheet's own, in the same order) */
export const SKIN=["#e0b49a","#d7a58a","#c99376","#b98264","#a8714f","#9a6646","#83533a","#704430","#5c3726","#4b2c1f","#cfa084","#8f5e43","#e2b9a2","#c4936f","#87583d","#d8aa8a"].map(lin);   /* (12 .. 15: the women's, 2026-12-27) */
export const HAIR=["#2a1d14","#3b2a1e","#151110","#6b5a4a","#4a3526","#1c1612","#120e0c","#2b211a","#0e0b0a","#0c0a09","#8c8476","#231a14","#7d6244","#241811","#0f0b0a","#6a3420"].map(lin);
/* (2026-12-27, the owner: "Stop making people look like blocks") THE BUILDS: the man's build b = frame (0..3: a little wider or taller, as before) + 4 x shape; the shape adds the skin's four sculpted
   shapes (r3d-crew-skin.js SKIN_M: heavy, a woman, old, slim) and its own height and breadth. Twelve shapes: nobody near him has his (r3d-crew.js, pickBuild below) */
export const BUILDS=[{w:[0,0,0,0],h:1.00,g:1.00},{w:[1,0,0,0],h:1.00,g:1.02},{w:[0.45,0,0,0],h:1.045,g:1.04},{w:[0,0,0,1],h:1.03,g:0.97},{w:[0.35,0,1,0],h:0.97,g:1.00},{w:[0.65,0,0,0],h:0.94,g:1.04},
  {w:[0.15,0,0,0.35],h:1.01,g:1.01},{w:[0,0,0.8,0.6],h:0.985,g:0.98},{w:[0,1,0,0],h:0.935,g:0.96},{w:[0,1,0,0.8],h:0.945,g:0.95},{w:[0.55,1,0,0],h:0.925,g:0.99},{w:[0.25,1,0.6,0],h:0.915,g:0.97}];
const GS0=[1,0.92,1.07,1.10], HS0=[1,1.04,0.97,1];
export const bShape=b=>BUILDS[Math.min(BUILDS.length-1,Math.max(0,(b|0)>>2))];
export const bGS=b=>GS0[(b|0)&3]*bShape(b).g, bHS=b=>HS0[(b|0)&3]*bShape(b).h;   /* across and up, as the shader scales him */
export const isWoman=b=>bShape(b).w[1]>0.5;
/* which shapes each kind is: the track crew younger, security bigger, the old as marshals and medics; never the shape of a man within 10 m */
const SHAPES={post:[0,1,2,3,4,5,6,7,8,9,10,11],crew:[0,1,2,3,5,6,8,9],sec:[0,1,2,5,6,8,10],med:[0,3,4,6,8,9,10,11],photo:[0,3,4,6,7,8,9,1],usher:[0,1,2,3,5,6,8,9,10,4],team:[0,1,2,3,5,6,8,9,10],starter:[0,4,2,6]};
export function pickBuild(k,R,near){ const L=SHAPES[k]||SHAPES.post; near=near||[]; let i=(R()*L.length)|0; for(let t=0;t<L.length&&near.indexOf(L[i])>=0;t++) i=(i+1)%L.length; return L[i]; }
/* the look fitted to the build: a woman wears one of the four women's faces (12 .. 15, none of hers within 10 m) and her own hair (a hard hat stays), a man never a woman's face */
export function fitLook(lk,b,R,near){ let f=lk[0]%16, cap=(lk[0]>>4)&3; const cc=lk[0]>>6; near=near||[];
  if(isWoman(b)){ f=12+((R()*4)|0); for(let t=0;t<4&&near.some(l=>l[0]%16===f);t++) f=12+(f-11)%4; if(cap!==3) cap=1; } else if(f>=12) f%=12;
  return [f+16*cap+64*cc,lk[1]]; }
/* a shape for one of a group placed by hand (the interview, the podium): from a number of his, never the shape of the one placed before him */
export function shapeOf(k,h,prev){ const L=SHAPES[k]||SHAPES.post; let s=L[(h>>>0)%L.length]; if(s===prev) s=L[((h>>>0)+1)%L.length]; return s; }
/* regions of the sheet (aU.z): 1 face, 2 top, 3 trousers, 4 sleeve, 5 skin, 6 hand, 7 boot, 8 cap / hair, 9 the vest's band, 10 the flag's cloth, 11 the vest or the bib over the shirt */
const R_FACE=1, R_TOP=2, R_TROU=3, R_SLV=4, R_SKIN=5, R_HAND=6, R_BOOT=7, R_CAP=8, R_FLAG=10;

/* ---------------- the figure: standing, arms hanging, facing +x (+z is his right); every vertex knows its joint, its zone of the clothes and its place on the sheet ----------------
   joints: 0 hips, 1 chest, 2 head, 3 / 4 left upper arm / forearm, 5 / 6 right, 7 / 8 left thigh / shin, 9 / 10 right; 11 what the right hand holds, 12 the camera at the eyes.
   zones: 1 top, 2 trousers, 3 flag cloth, 4 skin, 6 the board, 7 pole, 8 the camera, 9 the cap (aJ.w 1: its bill), 10 rake, 12 shovel, 13 contact shadow (aJ.w: 0 body, 1 / 2 left / right boot, 3 / 4 left / right knee),
   14 sleeves, 16 hands, 17 boots, 18 the vest (tops 0 and 1: under it zone 1 is his shirt), 19 a phone or a radio, 20 the radio's aerial. Proportions of a man of 1.79 m: the head 23 cm with its cap, the hands 18 cm, the boots 30 cm.
   (2026-12-27) shoulders over the deltoids 47 cm in the shirt, chest 33, waist 31, hips 35; the vest 51 cm laid flat at the chest, 44 at the waist; the arm 56 cm from the shoulder joint to the wrist. */
let SK0=0, SK1=0, EAR0=0, EAR1=0;
export function crewBody(lo,card){
  const P=[], N=[], K=[], J=[], UV=[], I=[], AW=[], MO=[], W=[1,1,1], ZM=128+256*128+65536*128;
  const vert=(x,y,z,nx,ny,nz,c,j,zone,u,v,s,t,r)=>{ const l=Math.hypot(nx,ny,nz)||1; P.push(x,y,z); N.push(nx/l,ny/l,nz/l); K.push(c[0],c[1],c[2]); J.push(j,zone,u||0,v||0); UV.push(s||0,t||0,r||0); AW.push(j,0); MO.push(ZM,ZM,ZM,ZM); return P.length/3-1; };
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
     (r3d-crew-skin.js): the shoulders fall from the neck, the vest hangs loose from the chest with its folds and stands off the shirt, the arms come out from under the round of the shoulder, the trousers bunch
     on 31 cm work boots; every vertex is bent by two joints (the shader mixes them), so an elbow, a knee, a hip or a shoulder bends round instead of breaking. Its grey is the light the body hides from itself */
  { const L2=lo?1:0, n=SKIN_N[L2][0], nt=SKIN_N[L2][1], bin=atob(SKIN_B64[L2]), B=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) B[i]=bin.charCodeAt(i); const D=new DataView(B.buffer), b0=P.length/3, mb=SKIN_M?atob(SKIN_M[L2]):null; SK0=b0; SK1=b0+n;
    for(let i=0;i<n;i++){ const o=i*20, g=0.30+0.70*D.getUint8(o+9)/255; P.push(D.getInt16(o,true)/1e4,D.getInt16(o+2,true)/1e4,D.getInt16(o+4,true)/1e4); N.push(D.getInt8(o+6)/127,D.getInt8(o+7)/127,D.getInt8(o+8)/127); K.push(g,g,g);
      J.push(D.getUint8(o+10),D.getUint8(o+13),0,0); AW.push(D.getUint8(o+11),D.getUint8(o+12)/255); UV.push(D.getUint16(o+16,true)/65535,D.getUint16(o+18,true)/65535,D.getUint8(o+14));
      for(let k=0;k<4;k++){ if(!mb){ MO.push(ZM); continue; } const q=i*12+k*3, c=x=>((mb.charCodeAt(q+x)<<24)>>24)+128; MO.push(c(0)+256*c(1)+65536*c(2)); } }
    for(let q=0;q<nt*3;q++) I.push(b0+D.getUint16(n*20+q*2,true)); }
  const HD=[[1.556,0.043,0.047,1,0,0.004],[1.5718,0.060,0.053,0.92,0,0.028],[1.5947,0.072,0.060,1,1,0.025],[1.6194,0.083,0.067,1,0,0.018],[1.6493,0.091,0.072,1,1,0.011],[1.6810,0.095,0.074,1,0,0.006],[1.7162,0.093,0.073,1,1,0.000],[1.7496,0.081,0.066,1,0,-0.005],[1.776,0.051,0.044,1,1,-0.009]];
  const HY0=1.79, HY1=1.555; lathe(0.010,0,HD,2,4,{reg:R_FACE,y0:HY0,y1:HY1,n:lo?10:12,warp:true});   /* (no lid: the crown always covers the top of the skull) */
  { const ring=y=>{ let a=HD[0], b=HD[HD.length-1]; for(let i=0;i<HD.length-1;i++) if(y>=HD[i][0]&&y<=HD[i+1][0]){ a=HD[i]; b=HD[i+1]; break; } const u=(y-a[0])/((b[0]-a[0])||1); return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,a[5]+(b[5]-a[5])*u]; };
    const front=y=>{ const r=ring(y); return 0.010+r[2]+r[0]; }, T=y=>(HY0-y)/(HY0-HY1), Sz=(z,y)=>{ const a=Math.asin(Math.max(-1,Math.min(1,z/ring(y)[1]))); return WARP(0.5+a/TAU); };
    /* the nose: its bridge, tip, wings and the columella, normals rounded (it is lit as skin, not as a shard) */
    const br=[front(1.672)-0.002,1.672,0], tip=[front(1.634)+0.013,1.632,0], wl=[front(1.628)+0.001,1.6265,-0.0155], wr=[front(1.628)+0.001,1.6265,0.0155], bo=[front(1.626)+0.006,1.6242,0], cen=[0.01,1.65,0];
    const nB=[1,0.45,0], nT=[1,-0.05,0], nL=[0.55,-0.15,-0.82], nR=[0.55,-0.15,0.82], nO=[0.25,-1,0], st=p=>[Sz(p[2],p[1]),T(p[1])];
    triN([br,tip,wr],[nB,nT,nR],cen,W,2,4,[st(br),st(tip),st(wr)],R_FACE); triN([br,wl,tip],[nB,nL,nT],cen,W,2,4,[st(br),st(wl),st(tip)],R_FACE);
    triN([tip,bo,wr],[nT,nO,nR],cen,W,2,4,[st(tip),st(bo),st(wr)],R_FACE); triN([tip,wl,bo],[nT,nL,nO],cen,W,2,4,[st(tip),st(wl),st(bo)],R_FACE);
    /* the ears: a little shell standing off the side of the head, lit from the side */
    EAR0=P.length/3; for(const sd of [-1,1]){ const z0=sd*(ring(1.668)[1]-0.001), z1=sd*(ring(1.668)[1]+0.014), s0=sd<0?0.15:0.85, Cn=[0.01,1.668,0], ne=[-0.30,0.05,sd*0.95];
      const fa=[0.016,1.694,z0], fb=[0.020,1.642,z0], ba=[-0.012,1.700,z1], bb=[-0.006,1.648,z1];
      triN([fa,fb,ba],[ne,ne,ne],Cn,W,2,4,[[s0+sd*0.02,T(1.694)],[s0+sd*0.02,T(1.642)],[s0-sd*0.03,T(1.700)]],R_FACE); triN([ba,fb,bb],[ne,ne,ne],Cn,W,2,4,[[s0-sd*0.03,T(1.700)],[s0+sd*0.02,T(1.642)],[s0-sd*0.03,T(1.648)]],R_FACE); } EAR1=P.length/3; }
  /* the cap: a crown that sits on the skull, low at the back, at the brows in front; a bill that curves down at its sides (with his own hair, a beanie: the shader folds the bill away and shapes the crown) */
  lathe(0.010,0,[[1.692,0.102,0.081,0.9,0,0.006],[1.722,0.101,0.080,1,1,0.003],[1.752,0.090,0.073,1,0,-0.003],[1.774,0.066,0.056,1,1,-0.006],[1.788,0.026,0.022,1,0,-0.008]],2,9,{reg:R_CAP,y0:1.79,y1:1.68,cap:true,capT:0,n:lo?6:12,tilt:(a,q)=>q===0?0.012*Math.cos(a):q===1?0.006*Math.cos(a):0});
  { const nb=lo?4:6, rows=lo?1:2, V=[]; for(let k=0;k<=nb;k++){ const a=-1.05+2.1*k/nb, ca=Math.cos(a), sa=Math.sin(a), ix=0.016+0.102*ca, iz=0.081*sa, dx=ca*0.081, dz=sa*0.102, dl=Math.hypot(dx,dz), L=0.064*Math.pow(Math.max(0,Math.cos(a*0.95)),0.55)+0.006, q2=a/1.05;
      for(let w=0;w<=rows;w++){ const f=w/rows; V.push([ix+dx/dl*L*f,1.692+0.012*ca-0.010*f-0.016*q2*q2*f*(0.6+0.4*f),iz+dz/dl*L*f,k/nb,f]); } }
    const st=rows+1, n0=P.length/3; for(let k=0;k<nb;k++) for(let w=0;w<rows;w++){ const a=V[k*st+w], b=V[(k+1)*st+w], c=V[(k+1)*st+w+1], d=V[k*st+w+1], cen=[0.03,1.80,0]; qd([a[0],a[1],a[2]],[b[0],b[1],b[2]],[c[0],c[1],c[2]],[d[0],d[1],d[2]],cen,W,2,9,[[a[3],0.92],[b[3],0.92],[c[3],0.98],[d[3],0.98]],R_CAP); }
    for(let i=n0;i<P.length/3;i++) J[i*4+3]=1; }   /* (the bill: aJ.w 1) */
  /* (the arms, hands, legs and boots: in the skin above) */
  /* in the right hand: the pole and the cloth (they go on along the forearm), or the board */
  lathe(0,SHZ,[[0.96,0.012,0.012],[-0.50,0.012,0.012]],11,7,{n:3});
  { const nx=lo?8:16, ny=lo?2:4, b=P.length/3; for(let a=0;a<=nx;a++) for(let q=0;q<=ny;q++) vert(a/nx,-0.48+q/ny*0.60,SHZ,0,0,1,W,11,3,a/nx,q/ny,a/nx,1-q/ny,R_FLAG); for(let a=0;a<nx;a++) for(let q=0;q<ny;q++){ const e=b+a*(ny+1)+q; I.push(e,e+ny+1,e+1,e+1,e+ny+1,e+ny+2); } }
  { const b=[]; for(const [x,e] of [[0,0],[0.012,0.03]]) for(const q of [[-1,-1],[1,-1],[1,1],[-1,1]]) b.push(vert(x+0.03,0.56+q[1]*(0.24-e),SHZ-0.12+q[0]*(0.30-e),1,0,0,x?[0.62,0.62,0.6]:[0.02,0.02,0.025],11,6)); I.push(b[0],b[1],b[2],b[0],b[2],b[3],b[4],b[5],b[6],b[4],b[6],b[7]); }
  /* the tools: a rake (head, teeth) and a shovel (a blade) on the same pole, the arm hanging: the head on the ground */
  box(-0.17,0.17,0.0,0.045,SHZ-0.012,SHZ+0.012,11,10,W); if(!lo) for(let q=-3;q<=3;q++) box(q*0.05-0.007,q*0.05+0.007,-0.045,0.0,SHZ-0.008,SHZ+0.008,11,10,W);
  { const b=[[-0.10,0.0],[0.10,0.0],[0.085,0.27],[-0.085,0.27]].map(p=>vert(p[0],p[1],SHZ,0,0,1,W,11,12)); I.push(b[0],b[1],b[2],b[0],b[2],b[3]); }
  /* (2026-12-27, "everybody does something") a phone (item 14) or a radio (15) in the right fist: two faces 8 mm apart, 15 x 7 cm; its long way leans 26 degrees off the forearm, so that held up to film
     (r3d-crew-acts.js) it stands upright, its screen to his eyes; the radio's aerial (zone 20) */
  { const A=[0.445,-0.896,0], Nf=[0.896,0.445,0], c=[0.028,0.764,SHZ], scr=[0.16,0.21,0.27], bk=[0.022,0.022,0.026], at=(u,w,f)=>[c[0]+A[0]*u+Nf[0]*f,c[1]+A[1]*u+Nf[1]*f,c[2]+w];
    for(const [f,col] of [[0.004,scr],[-0.004,bk]]){ const b=[[-0.075,-0.036],[0.075,-0.036],[0.075,0.036],[-0.075,0.036]].map(q=>{ const v=at(q[0],q[1],f); return vert(v[0],v[1],v[2],Nf[0]*Math.sign(f),Nf[1]*Math.sign(f),0,col,11,19); }); I.push(b[0],b[1],b[2],b[0],b[2],b[3]); }
    const e=[[0.075,-0.006],[0.125,-0.004],[0.125,0.004],[0.075,0.006]].map(q=>{ const v=at(q[0],q[1]+0.024,0); return vert(v[0],v[1],v[2],Nf[0],Nf[1],0,bk,11,20); }); I.push(e[0],e[1],e[2],e[0],e[2],e[3]); }
  /* the soft shadow under him and the contact patches under each boot and each knee (zone 13; the shader keeps them on the ground whatever his hips do) */
  { const fan=(cx,cz,rx,rz,n,tag)=>{ const m=vert(cx,0.0,cz,0,1,0,W,0,13,0,tag), b=[]; for(let i=0;i<n;i++){ const a=i/n*TAU; b.push(vert(cx+Math.cos(a)*rx,0.0,cz+Math.sin(a)*rz,0,1,0,W,0,13,1,tag)); } for(let i=0;i<n;i++) I.push(m,b[(i+1)%n],b[i]); };
    const fz=0.095+SPLAY, kz=0.095+SPLAY*0.5; fan(0,0,0.50,0.42,lo?6:10,0); fan(0.07,-fz,0.19,0.085,lo?5:8,1); fan(0.07,fz,0.19,0.085,lo?5:8,2); fan(0.02,-kz,0.085,0.085,lo?4:6,3); fan(0.02,kz,0.085,0.085,lo?4:6,4); }
  const dark=lin("#17181b"), lens=lin("#3b3d40"), cylX=(x0,x1,r0,r1,c)=>{ const n=lo?6:10, b=P.length/3, st=n+1; for(const [x,r] of [[x0,r0],[x1,r1]]) for(let i=0;i<=n;i++){ const a=i/n*TAU, ca=Math.cos(a), sa=Math.sin(a); vert(x,1.675+ca*r,sa*r,0,ca,sa,c,12,8,0,0,0.5,0.5,0); }
      for(let i=0;i<n;i++){ const a=b+i; I.push(a,a+1,a+st,a+1,a+st+1,a+st); } const k0=vert(x0,1.675,0,-1,0,0,c,12,8,0,0,0.5,0.5,0), k1=vert(x1,1.675,0,1,0,0,c,12,8,0,0,0.5,0.5,0); for(let i=0;i<n;i++){ I.push(k0,b+i+1,b+i,k1,b+st+i,b+st+i+1); } };
  box(0.10,0.22,1.612,1.728,-0.07,0.07,12,8,dark); cylX(0.22,0.50,0.044,0.049,lens); if(!lo) cylX(0.50,0.56,0.054,0.056,dark);   /* (2026-12-27: the lens a round barrel: as a square box it read as a board at his hip) */   /* (package 9: a long lens, 30 cm and dark, its hood at the end: at the hip it read as a pale slab, a phone or a pistol) */
  /* the head's own shapes (not the skin's: it has them): heavy a fuller jaw, a woman's head a little smaller and finer, old forward with the stoop of his neck; the camera at his eye goes with the old man's head */
  { const q=(dx,dy,dz)=>{ const c=v=>Math.max(1,Math.min(255,Math.round(v/((SKIN_MR||0.16)/127))+128)); return c(dx)+256*c(dy)+65536*c(dz); };
    for(let i=0;i<P.length/3;i++){ if(i>=SK0&&i<SK1) continue; const j=J[i*4], z=J[i*4+1]; if(j!==2&&j!==12) continue; const x=P[i*3], y=P[i*3+1], zz=P[i*3+2], jaw=Math.max(0,Math.min(1,(1.68-y)/0.11)), hd=j===2&&z!==8;
      MO[i*4]=hd?q(0.004*jaw,0,zz*0.10*jaw):ZM; MO[i*4+1]=hd?q(-(x-0.012)*0.05,-(y-1.62)*0.05,-zz*(0.05+0.07*jaw)-(i>=EAR0&&i<EAR1?Math.sign(zz)*0.016:0)):ZM; MO[i*4+2]=q(0.030,-0.012,0); } }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("aM",new THREE.Float32BufferAttribute(MO,4)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(K,3)); g.setAttribute("aJ",new THREE.Float32BufferAttribute(J,4)); g.setAttribute("aU",new THREE.Float32BufferAttribute(UV,3)); g.setAttribute("aW",new THREE.Float32BufferAttribute(AW,2)); g.setIndex(I); g.userData.tris=I.length/3; return g; }

/* ---------------- what a man wears: [face + 16 cap kind + 64 cap colour, top + 4 trousers + 16 sleeves + 64 gloves + 128 boots + 256 sleeve colour] (the shader reads them from iG.xy) ----------------
   tops 0 a vest with its bands, 1 a photographer's bib, 2 a polo, 3 a work jacket; trousers 0 jeans, 1 khaki, 2 black cargo, 3 grey; sleeves 0 long, 1 short (bare forearms), 2 a hoodie, 3 a jacket's;
   caps 0 a cap, 1 his own hair, 2 a beanie, 3 a hard hat. R: a seeded random; near: the looks of those already dressed within 10 m (no face, no cap twice) */
const WEAR={post:[[0],[0,3,1,0,2],[1,0,3,2],[0,1,2,0,1],0.5],usher:[[0],[0,3],[2,3,1],[0,1,0],0.3],team:[[2],[1,0,1],[2,0,2,3],[0,1,0,1],0],photo:[[1],[0,3,1,2],[0,2,1,3],[0,1,0,2,1],0.1],
  crew:[[0,3,0],[3,0,2,1],[1,0,3,1],[0,2,0,1],0.85],sec:[[0],[0,3],[2,2,3],[1,0,1],0.2],med:[[3],[3],[2,3],[1,1,0],0.5],starter:[[2],[0],[3,1],[0],0]}, CAPC=[0,1,2,3,4,6,7,0,1,7,2,4];
export function dress(k,R,near){ const w=WEAR[k]||WEAR.post, pick=a=>a[(R()*a.length)|0]; near=near||[];
  let face=(R()*12)|0; for(let t=0;t<12&&near.some(l=>l[0]%16===face);t++) face=(face+5)%12;
  const cap=pick(w[3]); let capC=pick(CAPC); for(let t=0;t<8&&near.some(l=>(l[0]>>4)===cap+4*capC&&cap!==1);t++) capC=CAPC[(CAPC.indexOf(capC)+1)%CAPC.length];
  const top=pick(w[0]), tr=pick(w[2]), slv=pick(w[1]), gl=R()<w[4]?1:0, bt=R()<0.5?1:0; let slC=(R()*8)|0; if(slC===5&&R()<0.6) slC=4;
  return [face+16*cap+64*capC,top+4*tr+16*slv+64*gl+128*bt+256*slC]; }

/* ---------------- the sheet: loaded once a tier, shared by every world (never freed); a 1 x 1 grey stands in until it has come ---------------- */
const SHEET={};
export function crewSheet(lo){ const k=lo?"lo":"hi"; let t=SHEET[k]; if(t) return t;
  t=SHEET[k]=new THREE.Texture(); t.flipY=false; t.colorSpace=THREE.NoColorSpace; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=lo?1:4; t.userData={ok:false,n:0};
  const get=()=>{ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; t.userData.ok=true; }; im.onerror=()=>{ if(t.userData.n<4) setTimeout(get,[1000,3000,8000,20000][t.userData.n++]); }; im.src=new URL("./art/crew-"+k+".webp",import.meta.url).href; };
  try{ get(); }catch(e){} return t; }

/* ---------------- the shader: the joints bend in the vertex shader (as before), the clothes take their colour and their place on the sheet ---------------- */
const f3=v=>"vec3("+v[0].toFixed(4)+","+v[1].toFixed(4)+","+v[2].toFixed(4)+")";
const VS_PARS=`attribute vec4 aJ; attribute vec3 aU; attribute vec2 aW; attribute vec4 aM; attribute vec4 iP; attribute vec4 iL; attribute vec4 iT; attribute vec4 iR; attribute vec4 iQ; attribute vec4 iC; attribute vec4 iD; attribute vec4 iG; uniform float uT; varying vec3 vFl; varying float vAl; varying float vSh; varying vec3 vCU; varying vec3 vC1; varying vec3 vC2;
vec2 cr2(vec2 v,float a){ float c=cos(a), s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
vec3 mDec(float v){ return (vec3(mod(v,256.0),mod(floor(v/256.0),256.0),floor(v/65536.0))-128.0)*${((SKIN_MR||0.16)/127).toFixed(7)}; }
vec4 bW(float f){ ${BUILDS.map((B,i)=>(i?"else ":"")+(i<BUILDS.length-1?"if(f<"+(i+0.5)+") ":"")+"return vec4("+B.w.map(x=>x.toFixed(3)).join(",")+");").join(" ")} }
vec2 bGH(float f){ ${BUILDS.map((B,i)=>(i?"else ":"")+(i<BUILDS.length-1?"if(f<"+(i+0.5)+") ":"")+"return vec2("+B.g.toFixed(3)+","+B.h.toFixed(3)+");").join(" ")} }
vec2 bScale(){ float b=floor(iD.y+0.5), b4=mod(b,4.0); vec2 f=bGH(floor(b/4.0)); return vec2((b4<0.5?1.0:b4<1.5?0.92:b4<2.5?1.07:1.10)*f.x,(b4<0.5?1.0:b4<1.5?1.04:b4<2.5?0.97:1.0)*f.y); }
vec3 cwS;
float legH(float h,float k){ return 0.43*cos(h)+0.41*cos(k-h)+0.09; }
vec3 skA(vec3 c){ float l=dot(c,vec3(0.2126,0.7152,0.0722)), u=smoothstep(0.16,0.42,l); return max(mix(vec3(l),c,mix(1.08,1.45,u)),0.0)*mix(1.0,0.68,u); }   /* (2026-12-27: pale skin keeps its warmth in the sun, no grey-white mask: a little more colour, light tones a little darker) */
vec3 skinOf(float f){ ${SKIN.map((c,i)=>(i?"else ":"")+(i<SKIN.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f3(c)+";").join(" ")} }
vec3 hairOf(float f){ ${HAIR.map((c,i)=>(i?"else ":"")+(i<HAIR.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f3(c)+";").join(" ")} }
vec3 cwP; vec3 cwN;
vec3 bendArm(vec3 p,float j,float pv){ float R=step(4.5,j), sd=R*2.0-1.0, zs=sd*${SHZ.toFixed(3)}; vec3 a=mix(iQ.xyz,iR.xyz,R); float k=floor(a.z/3.0), E=a.z-3.0*k, tw=k/40.0;
  /* the elbow: a bend of E, in a plane turned by tw about the upper arm (0 forward, pi/2 in across the body, more: behind him): arms folded, hands on the hips, behind the back */
  if(j==4.0||j==6.0||j==11.0){ vec3 e=vec3(0.0,${ELB.toFixed(2)},zs)*pv, q=p-e; q.xz=cr2(q.xz,tw*sd); q.xy=cr2(q.xy,E); q.xz=cr2(q.xz,-tw*sd); p=e+q; }
  vec2 q=cr2(vec2(p.y-${SHO.toFixed(2)}*pv,(p.z-zs*pv)*sd),-a.y); p.y=${SHO.toFixed(2)}*pv+q.x; p.z=zs*pv+q.y*sd; vec2 o2=vec2(0.0,${SHO.toFixed(2)})*pv; p.xy=o2+cr2(p.xy-o2,a.x); return p+vec3(cwS.x,cwS.y,cwS.z*sd)*pv; }   /* (his build's shoulders: a woman's narrower, an old man's forward) */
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
void crewBend(){ vec4 mw=bW(floor(floor(iD.y+0.5)/4.0)); vec3 p=position+mDec(aM.x)*mw.x+mDec(aM.y)*mw.y+mDec(aM.z)*mw.z+mDec(aM.w)*mw.w, n=normal; cwS=vec3(0.030*mw.z,-0.010*mw.z,-0.018*mw.y); float j=floor(aJ.x+0.5), z=floor(aJ.y+0.5), kd=floor(iQ.w+0.5); vFl=vec3(0.0); vAl=1.0; vSh=1.0;
  float capT=mod(floor(floor(iG.x+0.5)/16.0),4.0), topV=mod(floor(iG.y+0.5),4.0);
  if(z==13.0){ float tag=floor(aJ.w+0.5); p.y=0.03+iD.x; vAl=0.36*(1.0-aJ.z);
    if(tag>0.5){ bool lf=tag==1.0||tag==3.0; float h=lf?iL.x:iL.y, k=lf?iL.z:iL.w, g=lf?iG.z:iG.w; p.y+=g; if(tag<2.5){ p.x+=0.43*sin(h)+0.41*sin(h-k); vAl=0.62*(1.0-aJ.z)*(1.0-smoothstep(0.0,0.10,iD.z-g-legH(h,k))); } else { p.x+=0.43*sin(h); vAl=0.60*(1.0-aJ.z)*(1.0-smoothstep(0.02,0.09,iD.z-g-0.43*cos(h))); } } }
  if(z==9.0){ float ca=cos((aU.x-0.5)*6.2832);
    if(aJ.w>0.5&&(capT>0.5&&capT<2.5)) p=vec3(0.02,1.73,0.0);   /* (his own hair, a beanie: no bill) */
    else if(aJ.w>0.5&&capT>2.5){ p.x=0.016+(p.x-0.016)*0.6; }   /* (a hard hat: a short brim) */
    else if(capT>0.5&&capT<1.5&&aU.y>0.6){ float f=smoothstep(0.6,1.0,aU.y), bk=(1.0-smoothstep(0.10,0.55,ca))*mw.y; p.y+=(0.040*pow(max(ca,0.0),1.5)*f-0.004*f)*(1.0-0.3*mw.y); p.xz*=1.0-0.04*f+(0.16+0.05*max(-ca,0.0))*f*bk; p.y=mix(p.y,1.583+0.014*max(ca+0.2,0.0),bk*f); }   /* (hair: the line high on the forehead, close to the skull; a woman's falls to her jaw at the sides and the back, over her ears) */
    else if(capT>1.5&&capT<2.5&&aU.y>0.6){ float f=smoothstep(0.6,1.0,aU.y); p.y-=0.016*f*(1.0-0.5*max(ca,0.0)); p.xz*=1.0+0.03*f; }   /* (a beanie: down over the ears) */
    else if(capT>2.5&&aJ.w<0.5){ p.xz*=1.06; p.y=1.692+(p.y-1.692)*1.10; } }   /* (a hard hat: a little bigger) */
  /* the camera: at his eye while he shoots (fl 1); between the shots it hangs in his right hand at the waist, the long lens forward (fl 0) */
  float lw=0.0; vec3 camP=vec3(0.0), camN=vec3(0.0); if(z==8.0){ lw=1.0-clamp(iR.w,0.0,1.0); vec3 c=p-vec3(0.20,1.67,0.0); camP=vec3(0.055+c.y,0.80-c.x,0.13+c.z); camN=vec3(n.y,-n.x,n.z); }
  bool cloth=z==3.0, on=true; if(cloth) on=kd>0.5&&kd<9.5; else if(z==7.0) on=kd>0.5&&kd<9.5||kd>11.5&&kd<13.5; else if(z==6.0) on=kd==11.0; else if(z==8.0) on=kd==10.0; else if(z==10.0) on=kd==12.0; else if(z==12.0) on=kd==13.0; else if(z==19.0) on=kd>13.5&&kd<15.5; else if(z==20.0) on=kd==15.0; else if(z==18.0) on=topV<1.5; if(iD.w>1.5&&z!=13.0&&!((cloth||z==7.0)&&kd>0.5&&kd<9.5)) on=false;   /* (a man drawn as a photo card, r3d-crew-cards.js: here only his shadow, and his flag: its pole and its cloth go on live over the card) */
  if(kd>11.5&&z==7.0) p.y=0.96+(p.y-0.96)*0.66;
  /* the cloth (60 x 75 cm): flying, two to three waves run along it; held ready (fl under 0.85 .. 1), it hangs from the pole with soft folds (worked out below, after the arm has moved the pole) */
  vec3 pa=vec3(0.0), pb=vec3(0.0), qa=vec3(0.0), qb=vec3(0.0); float zz=0.0, dz=0.0, fy=0.0; float hang=0.0, Lx=0.75, u=aJ.z, fold=0.0, sg=0.0;
  if(cloth){ float a=iR.w, fs=1.0+4.0*(iQ.w-kd), fbg=clamp((fs-1.0)*4.0,0.0,1.0), K1=mix(9.5,14.5,fbg), K2=mix(15.5,23.0,fbg), A=min(1.0,a), w=0.35+0.65*A, ph=uT*7.4-u*K1+aJ.w*2.1+iP.x*3.1, ph2=uT*11.3-u*K2+iP.z*1.7+aJ.w*3.0; Lx=0.75*fs; hang=1.0-smoothstep(0.85,1.0,a);   /* (2026-12-27: one and a half waves along a marshal's flag, not a zigzag of two and a half) */
    zz=(sin(ph)*0.085+sin(ph2)*0.022)*u*w; dz=((-K1*0.085*cos(ph)-K2*0.022*cos(ph2))*u+sin(ph)*0.085+sin(ph2)*0.022)*w/Lx; fy=sin(uT*4.6-u*4.2+iP.x)*0.05*u*a;
    zz*=1.0+1.4*fbg; dz*=1.0+1.4*fbg; fy-=fbg*u*u*(0.06+0.10*(1.0-A))*(1.0-aJ.w); sg=fbg*A*(0.80*sin(uT*6.0-1.57-1.9*u)+0.22*sin(uT*9.7-3.3*u+aJ.w*1.4));   /* (the finish's big checkered flag, r3d-finish.js: deeper waves, and it swings round the pole with the arm: sg, used below) */
    p.y=-0.48+(p.y+0.48)*fs; pa=vec3(0.0,-0.47+u*0.72,${SHZ.toFixed(3)}); pb=pa+vec3(0.0,0.1,0.0); qa=vec3(0.0,p.y,${SHZ.toFixed(3)}); qb=qa+vec3(0.0,0.1,0.0); p.x=u*Lx; p.z+=zz; p.y+=fy; n=normalize(vec3(-dz,0.0,1.0)); vSh=0.70+0.30*clamp(0.5-0.8*dz,0.0,1.0); vSh*=mix(1.0,(0.80+0.20*cos(sg*2.0))*1.40,fbg); if(iC.w>1.5){ float ex=p.x; p.x=p.z-${SHZ.toFixed(3)}; p.z=${SHZ.toFixed(3)}+ex; n=n.zyx; } vFl=vec3(kd,u,aJ.w); }
  /* the body (every zone but the cloth, the camera and the shadows): a mix of two joints' ways, by the vertex's weight (the skin's elbows, knees, hips, shoulders and neck bend round) */
  if(!cloth&&z!=8.0&&z!=13.0){ float j2=floor(aW.x+0.5), af=z==17.0?smoothstep(0.125,0.05,position.y):0.0; vec3 p1=chainJ(p,j,1.0,af), n1=chainJ(n,j,0.0,af); if(aW.y>0.002){ p=mix(p1,chainJ(p,j2,1.0,af),aW.y); n=normalize(mix(n1,chainJ(n,j2,0.0,af),aW.y)); } else { p=p1; n=n1; } }
  else {
  if(j>6.5&&j<10.5){ float R=step(8.5,j), h=mix(iL.x,iL.y,R), k=mix(iL.z,iL.w,R); if(j==8.0||j==10.0){ p.xy=vec2(0.0,${KNEE.toFixed(2)})+cr2(p.xy-vec2(0.0,${KNEE.toFixed(2)}),-k); n.xy=cr2(n.xy,-k); } p.xy=vec2(0.0,${HIP.toFixed(2)})+cr2(p.xy-vec2(0.0,${HIP.toFixed(2)}),h); n.xy=cr2(n.xy,h); }
  else if(j>2.5&&j<11.5){ p=bendArm(p,j,1.0); n=bendArm(n,j,0.0); if(cloth){ pa=bendArm(pa,j,1.0); pb=bendArm(pb,j,1.0); qa=bendArm(qa,j,1.0); qb=bendArm(qb,j,1.0); } }
  if(j==2.0||j==12.0){ p.xy=vec2(0.0,1.58)+cr2(p.xy-vec2(0.0,1.58),iT.w); n.xy=cr2(n.xy,iT.w); p.xz=cr2(p.xz,iT.z); n.xz=cr2(n.xz,iT.z); }
  if(lw>0.001){ p=mix(p,bendArm(camP,6.0,1.0),lw); n=normalize(mix(n,bendArm(camN,6.0,0.0),lw)); }
  if((j>0.5&&j<6.5)||j>10.5){ p=bendTop(p,1.0); n=bendTop(n,0.0); if(cloth){ pa=bendTop(pa,1.0); pb=bendTop(pb,1.0); qa=bendTop(qa,1.0); qb=bendTop(qb,1.0); } } }
  /* (package 9) the flying cloth turns about its pole toward the lens: it flies back and out from the pole and swings, but never shows the lens its edge only (the owner's crumpled yellow flag, the flat green one). Smoothly: the way back and out is turned toward the side that faces the lens, by as much as it is off it */
  vec3 cm=vec3(0.0); if(cloth){ vec2 bs=bScale(); float gs=bs.x, hs=bs.y; cm=cameraPosition-iP.xyz; cm.xz=cr2(cm.xz,-iP.w); cm.xz/=gs; cm.y/=hs; }
  if(cloth&&hang<0.999){
    vec3 d=normalize(qa-qb), vd=normalize(cm-qa); float sw=0.55*sin(uT*1.9+iP.x*1.3+iP.z*0.7); vec3 pr=vec3(-0.70*cos(sw)-0.71*sin(sw),0.25,0.71*cos(sw)-0.70*sin(sw)); vec3 ep=normalize(pr-d*dot(pr,d)+vec3(0.0,0.0,1e-4)), bb=normalize(cross(d,vd)+vec3(0.0,1e-4,0.0)), e=normalize(ep+2.2*bb*dot(bb,ep)), nn=normalize(cross(d,e)); if(abs(sg)>1e-4){ e=e*cos(sg)+nn*sin(sg); nn=normalize(cross(d,e)); }   /* (nn: the side its triangles face, so that the side toward the light is the lit one) */
    p=qa+e*(u*Lx)+nn*zz-d*fy; n=normalize(nn-e*dz); }
  /* held ready, it hangs from the pole, square to it, swaying a little, turned toward the side that faces the lens (a breeze: it shows the lens its edge only in a narrow band); sd the side its triangles face.
     Its side away from the sun is lit as its lit side, 40 % darker in the finished picture (0.36 of the light: the film curve; in the fragment the normal is mirrored across the sun's plane, so no seam where the sun grazes it) */
  if(cloth&&hang>0.001){ vec3 d=normalize(pb-pa), g=vec3(0.0,-1.0,0.0), ep=g-d*dot(g,d); ep=dot(ep,ep)>0.0025?normalize(ep):normalize(cross(d,vec3(0.0,0.0,1.0))+vec3(1e-4,0.0,0.0)); float sw2=0.22*sin(uT*0.9+iP.x*1.1+iP.z*0.6); ep=normalize(ep*cos(sw2)+cross(d,ep)*sin(sw2));
    vec3 bw=cross(d,normalize(cm-pa)), dn=normalize(ep+1.1*bw*clamp(dot(bw,ep)*6.0,-1.0,1.0)), sd=normalize(cross(d,dn)+vec3(0.0,0.0,1e-4)); float v=aJ.w, fph=u*11.0+uT*1.1+iP.x*2.0+v*0.9, fa=(0.034+0.010*sin(uT*0.7+iP.z))*(0.30+0.70*v), f=sin(fph)*fa+0.006*sin(u*22.0+uT*1.7)*v, df=(cos(fph)*fa*11.0+0.006*22.0*cos(u*22.0+uT*1.7)*v)/0.72;
    vec3 ph=pa+dn*(v*0.60*0.97)+sd*f+d*(0.03*v*v*sin(uT*1.6+iP.x)); vec3 nh=normalize(sd-d*df);
    p=mix(p,ph,hang); n=normalize(mix(n,nh,hang)); vSh=mix(vSh,0.52+0.48*clamp(0.5-0.75*df,0.0,1.0),hang); }
  { vec2 bs=bScale(); float gs=bs.x, hs=bs.y;
    if(cloth){ vec3 r=mix(qa,pa,hang), o=p-r; r.xz*=gs; r.y*=hs; p=r+o; }   /* (2026-12-27: the flag 75 x 60 cm whatever his build: only where his hand holds it moves with him) */
    else if(j==2.0||j==12.0||z==9.0){ vec3 o=bendTop(vec3(0.0,1.58,0.0),1.0); p.xz=o.xz*gs+(p.xz-o.xz)*(1.0+(gs-1.0)*0.35); p.y*=hs; }   /* (a heavy man's head is not a wide head) */
    else { p.xz*=gs; p.y*=hs; } }
  p.xz=cr2(p.xz,iP.w); n.xz=cr2(n.xz,iP.w); cwP=on?p+iP.xyz:vec3(0.0,-900.0,0.0); cwN=n; }
`;
/* the colours: vC1 the cloth's own, vC2 the second (the shirt under a vest, the dust on the trousers, the mud on the boots, bare skin under a short sleeve), silver for the bands; the sheet's
   R the shade, G the second colour's weight, B the silver's. iG.x = face + 16 cap kind + 64 cap colour, iG.y = top + 4 trousers + 16 sleeves + 64 gloves + 128 boots + 256 sleeve colour; iC: the top's colour */
const VS_COL=`{ float z=floor(aJ.y+0.5), reg=floor(aU.z+0.5), lf=floor(iG.x+0.5), face=mod(lf,16.0), capT=mod(floor(lf/16.0),4.0), capC=floor(lf/64.0), lt=floor(iG.y+0.5), topT=mod(lt,4.0), trT=mod(floor(lt/4.0),4.0), slT=mod(floor(lt/16.0),4.0), glv=mod(floor(lt/64.0),2.0), bt=mod(floor(lt/128.0),2.0), slC=floor(lt/256.0);
  vec3 sk=skA(skinOf(face)), top=iC.rgb*0.78; float q8=mod(slC,8.0); vec4 cl=vec4(0.0); float md=1.0;
  vec3 shirt=q8<0.5?vec3(0.045,0.057,0.110):q8<1.5?vec3(0.110,0.110,0.105):q8<2.5?vec3(0.045,0.075,0.045):q8<3.5?vec3(0.140,0.040,0.035):q8<4.5?vec3(0.036,0.036,0.039):q8<5.5?vec3(0.40,0.39,0.37):q8<6.5?vec3(0.060,0.090,0.150):vec3(0.110,0.075,0.045);
  if(mod(iD.w,2.0)>0.5||topT>1.5) shirt=top*1.05;   /* (a polo's or a jacket's sleeves are of the garment) */
  vC1=vec3(1.0); vC2=vec3(1.0); vColor=color;
  if(z==1.0){ vC1=topT<1.5?shirt:top; vC2=topT<1.5?shirt*0.8:shirt; }   /* (under a vest or a bib: his shirt) */
#ifdef CREW_LO
  if(z==1.0&&topT<1.5){ vC1=top; vC2=shirt; reg=11.0; }   /* (2026-12-27: the TV's figure has no vest standing off the shirt, the vest is painted on it: the same triangles as the old body) */
#endif
  else if(z==18.0){ vC1=top; vC2=shirt; }   /* the vest's own colour; the second: the shirt seen through its armholes and its V */
  else if(z==13.0){ vColor=vec3(0.02,0.015,0.01); md=0.0; }
  else if(z==2.0){ float q=mod(slC+trT,3.0); vC1=trT<0.5?(q<0.5?vec3(0.052,0.064,0.098):q<1.5?vec3(0.068,0.076,0.098):vec3(0.042,0.050,0.074)):trT<1.5?(q<0.5?vec3(0.150,0.118,0.072):q<1.5?vec3(0.115,0.098,0.062):vec3(0.092,0.086,0.060)):trT<2.5?vec3(0.050,0.050,0.053):(q<0.5?vec3(0.092,0.095,0.098):vec3(0.070,0.074,0.078));   /* (2026-12-27: the dark ones lighter: black trousers were holes in the picture, half as bright as the crowd's) */ vC2=vec3(0.150,0.115,0.078); }
  else if(z==4.0){ vC1=sk; vC2=sk; }
  else if(z==16.0){ vC1=glv>0.5?vec3(0.060,0.050,0.040):sk; vC2=glv>0.5?vec3(0.030,0.026,0.022):min(sk*1.35,vec3(1.0)); }
  else if(z==17.0){ vC1=bt<0.5?vec3(0.068,0.044,0.026):vec3(0.026,0.025,0.024); vC2=vec3(0.15,0.125,0.098); vColor*=1.0-0.35*max(normal.y,0.0); }   /* (the instep's top in the light from above: creased leather, not a lit shelf) */
  else if(z==9.0){ float q=mod(capC,8.0); vC1=capT>0.5&&capT<1.5?hairOf(face):capT>2.5?(q<3.5?vec3(0.42,0.33,0.02):vec3(0.55,0.20,0.03)):q<0.5?vec3(0.020,0.022,0.030):q<1.5?vec3(0.035,0.045,0.090):q<2.5?vec3(0.150,0.130,0.090):q<3.5?vec3(0.30,0.04,0.035):q<4.5?vec3(0.045,0.075,0.040):q<5.5?vec3(0.40,0.40,0.38):q<6.5?top:vec3(0.10,0.10,0.10); vC2=vC1*0.55; }
  else if(z==14.0){ vC1=shirt; vC2=slT>0.5&&slT<1.5?sk:shirt*0.6; }
  else if(z==3.0){ vC1=vec3(1.0); vC2=vec3(1.0); }
  else { md=0.0; if(z==10.0||z==12.0) vColor=vec3(0.16,0.16,0.17); else if(z==7.0&&floor(iQ.w+0.5)>11.5) vColor=vec3(0.30,0.20,0.10); else if(z==19.0&&floor(iQ.w+0.5)>14.5) vColor=vec3(0.022,0.022,0.026); }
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
  vCU=vec3(cl.xy+(0.006+clamp(aU.xy,0.0,1.0)*0.988)*cl.zw,md); if(uRdy<0.5&&md>0.5){ vCU.z=0.5; if(md>1.5){ vC1=sk; } } }`;
/* the crew's shadow (used when the photo cards are baked: the same joints, only the depth) */
export function crewDepth(U){ const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=U.uT; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+VS_PARS).replace("#include <begin_vertex>","crewBend();\nvec3 transformed=cwP;"); }; m.customProgramCacheKey=()=>"mx-crew-depth2"; return m; }
export function crewMat(U,q){ const lo=!!(q&&(q.lo||(q.texMax||2048)<=512)), map=crewSheet(lo), RD={value:0};
  const m=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,transparent:true,forceSinglePass:true});
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=U.uT; sh.uniforms.uCrewMap={value:map}; sh.uniforms.uRdy=RD;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+(lo?"#define CREW_LO 1\n":"")+"uniform float uRdy;\n"+VS_PARS)
      .replace("#include <color_vertex>","#include <color_vertex>\n"+VS_COL)
      .replace("#include <beginnormal_vertex>","crewBend();\nvec3 objectNormal=cwN;").replace("#include <begin_vertex>","vec3 transformed=cwP;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform sampler2D uCrewMap; uniform float uRdy;\nvec3 skA(vec3 c){ float l=dot(c,vec3(0.2126,0.7152,0.0722)), u=smoothstep(0.16,0.42,l); return max(mix(vec3(l),c,mix(1.08,1.45,u)),0.0)*mix(1.0,0.68,u); }\nvarying vec3 vFl; varying float vAl; varying float vSh; varying vec3 vCU; varying vec3 vC1; varying vec3 vC2;\nvec3 flagC(vec3 f){ if(f.x<1.5) return vec3(0.92,0.62,0.02); if(f.x<2.5) return vec3(0.86,0.86,0.82); if(f.x<3.5) return vec3(0.02,0.26,0.06); if(f.x<4.5) return mod(floor(f.y*7.98)+floor(f.z*5.98),2.0)<0.5?vec3(0.86,0.84,0.78):vec3(0.008); return f.x<5.5?vec3(0.62,0.02,0.03):vec3(0.03,0.09,0.55); }")
      .replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=vAl;\nif(vFl.x>0.5) diffuseColor.rgb=flagC(vec3(floor(vFl.x+0.5),vFl.yz))*0.75*vSh*(1.0-0.24*max(smoothstep(0.93,0.995,vFl.y),max(smoothstep(0.07,0.01,vFl.z),smoothstep(0.93,0.99,vFl.z))));\nfloat tapeW=0.0; if(vCU.z>0.75){ vec3 tx=texture2D(uCrewMap,vCU.xy).rgb; tapeW=vCU.z>1.5?0.0:tx.b; diffuseColor.rgb*=vCU.z>1.5?skA(pow(tx,vec3(2.2))):mix(mix(vC1,vC2,tx.g),vec3(0.46,0.47,0.45),tx.b)*(tx.r*2.0); } else if(vCU.z>0.25) diffuseColor.rgb*=vC1;")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n#if NUM_DIR_LIGHTS > 0\nif(vFl.x>0.5){ float kl=dot(normal,directionalLights[0].direction); diffuseColor.rgb*=mix(0.36,1.0,smoothstep(-0.12,0.12,kl)); if(kl<0.0) normal-=2.0*kl*directionalLights[0].direction; }\n#endif")
      .replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(0.022,0.022,0.021)*tapeW; { vec3 vv=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float rim=pow(1.0-clamp(abs(dot(normal,vv)),0.0,1.0),3.0)*(0.35+0.65*clamp(dot(normal,up)+0.3,0.0,1.0)); totalEmissiveRadiance+=vec3(0.060,0.061,0.064)*rim*(1.0-step(0.5,vFl.x))*vAl; }");   /* (the tape sends the floodlight back toward the lens; a thin rim of light on the edges that face up) */
    lambertPeople(sh);
    const upd=()=>{ RD.value=map.userData.ok?1:0; }; upd(); m.userData.rdy=upd; };
  m.userData.sheet=map; m.userData.RD=RD; m.customProgramCacheKey=()=>"mx-crew9"+(lo?"l":""); return m; }
