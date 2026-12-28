/* MOTOCROSS WAR 3D — THE RIDER MODEL (owner: rider): the rider's body as ONE SKINNED MESH built in code (original art: no logos, no sponsor marks,
   no real liveries; the team is the colour). A 17-bone skeleton (pelvis, lumbar, chest, neck, head, shoulders / elbows / wrists, hips / knees /
   ankles), the rest pose, and the mesh: a baggy jersey with a chest protector and a neck brace, sleeves, gloves, pants with knee braces, tall boots with
   buckles, a helmet with a peak, a chin bar, goggles and a strap, and a number patch curved over the jersey's back. Every vertex carries two bones and
   their weights (linear blend skinning), a colour, a COLOUR SLOT (0 = the team colour, 1 = the accent colour, 2 = fixed), and a cloth-flutter amount.
   buildRider(detail) -> {body, helmet, back}; detail 1 = near (about 3,000 triangles, the helmet is its own mesh: glossy), detail 0 = far pack (about
   650 triangles, the helmet is part of the body mesh). Rest pose: standing, facing +X, +Y up, +Z right, the pelvis joint at the origin; the rest rotation of
   every bone is the identity (REST[b] is the bone's joint). Pure geometry: no rendering, no DOM. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {OLD} from "./r3d-olddays.js";   /* the old seasons: open-face helmets before 1981 */
import {openJaw,openSkin,openGuard} from "./r3d-era-looks.js";   /* (the open-face helmet: the jaw and the cheeks bare, a mouth guard) */
import {lin} from "./r3d-util.js";
import {trousers,offSeat,overThigh} from "./r3d-rider-seat.js";
import {addModernHelmet} from "./r3d-helmet.js";   /* team H1: the helmet and goggles of the owner's photographs */
import {SKIN_META,SKIN_B64} from "./r3d-rider-skin.js";   /* team E7: the sculpted skin (jersey, sleeves, trousers, boots) as one baked mesh, three levels */
import {elbowFit} from "./r3d-rider-elbow.js";   /* the elbow's rings and their share of the bend */
import {addHand} from "./r3d-hand.js";   /* (2026-12-28, the CEO: "look at the hands": the glove that is a hand, its fingers bent in the shader) */
const THREE=THREE_NS;

/* ---------------- the skeleton ---------------- */
export const BN={PELVIS:0,SPINE:1,CHEST:2,NECK:3,HEAD:4,UAL:5,FAL:6,HAL:7,UAR:8,FAR:9,HAR:10,THL:11,SHL:12,FTL:13,THR:14,SHR:15,FTR:16};
export const NB=17;
export const NAMES=["pelvis","spine","chest","neck","head","uarmL","farmL","handL","uarmR","farmR","handR","thighL","shinL","footL","thighR","shinR","footR"];
/* each bone's joint in the rest pose (m; x forward, y up, z right; the pelvis joint = the origin) */
export const REST=[[0,0,0],[0,0.10,0],[0,0.26,0],[0.008,0.53,0],[0.012,0.61,0],
  [0,0.49,-0.215],[0,0.20,-0.215],[0,-0.07,-0.215],[0,0.49,0.215],[0,0.20,0.215],[0,-0.07,0.215],
  [0,-0.03,-0.095],[0,-0.46,-0.095],[0,-0.91,-0.095],[0,-0.03,0.095],[0,-0.46,0.095],[0,-0.91,0.095]];
/* bone lengths (m) */
export const LEN={UA:0.29,FA:0.27,HAND:0.075,TH:0.43,SH:0.45};

/* ---------------- a tiny indexed-geometry builder ---------------- */
function GB(){ this.P=[]; this.C=[]; this.K=[]; this.F=[]; this.G=null; this.NO=null; this.I=[]; this.n=0; this.part=0; }
/* every vertex also carries its PART of the outfit (PART.*, set with g.part before a loft): the fragment shader paints the jersey, sleeves, gloves, pants, boots and helmet from it (r3d-riders.js apparel) */
GB.prototype.vert=function(p,col,sk,fx){ this.P.push(p[0],p[1],p[2]); this.C.push(col[0],col[1],col[2]); this.K.push(sk[0],sk[1],sk[2],sk[3]); this.F.push(fx[0],fx[1],fx[2],this.part); return this.n++; };
export const PART={JERSEY:0,SLEEVE:1,GLOVE:2,PANTS:3,BOOT:4,GEAR:5,SHELL:6,TRIM:7,STRAP:8,LENS:9,CHIN:10,FRAME:11};
GB.prototype.geometry=function(){
  const n=this.n, P=new Float32Array(this.P), N=new Float32Array(n*3), I=this.I;
  for(let t=0;t<I.length;t+=3){ const a=I[t]*3, b=I[t+1]*3, c=I[t+2]*3;
    const ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    N[a]+=nx; N[a+1]+=ny; N[a+2]+=nz; N[b]+=nx; N[b+1]+=ny; N[b+2]+=nz; N[c]+=nx; N[c+1]+=ny; N[c+2]+=nz; }
  for(let i=0;i<n;i++){ const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1; N[i*3]/=l; N[i*3+1]/=l; N[i*3+2]/=l; }
  if(this.NO) for(let q=0;q<this.NO.length;q++){ const e=this.NO[q]; N[e[0]*3]=e[1]; N[e[0]*3+1]=e[2]; N[e[0]*3+2]=e[3]; }   /* (the sculpted skin brings its own normals) */
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("normal",new THREE.BufferAttribute(N,3));
  g.setAttribute("color",new THREE.BufferAttribute(new Float32Array(this.C),3));
  g.setAttribute("aSkin",new THREE.BufferAttribute(new Float32Array(this.K),4));   /* bone 0, bone 1, weight 0, weight 1 */
  g.setAttribute("aFx",new THREE.BufferAttribute(new Float32Array(this.F),4));     /* colour slot (0 team, 1 accent, 2 fixed), cloth flutter, mud weight, the outfit part (PART.*) */
  if(this.G){ const G=new Float32Array(n*4); this.G.forEach(q=>G.set(q[1],q[0]*4)); g.setAttribute("aFing",new THREE.BufferAttribute(G,4)); }   /* brief 115: the fingers that reach for a lever: how far each vertex moves from the grip to the lever (x, y, z) and which hand (+1 right, -1 left) */
  if(this.GN){ const G=new Float32Array(n*3); this.GN.forEach(q=>{ G[q[0]*3]=q[1]; G[q[0]*3+1]=q[2]; G[q[0]*3+2]=q[3]; }); g.setAttribute("aFlexN",new THREE.BufferAttribute(G,3)); }   /* (the trousers: how the surface turns between the standing and the riding shape) */
  g.setIndex(new THREE.BufferAttribute(n>65000?new Uint32Array(I):new Uint16Array(I),1));
  g.computeBoundingSphere(); return g;
};
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const sstp=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const mixv=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
/* a ring (an ellipse in the plane spanned by u and v, centre c, radii ru and rv, a superellipse of exponent n) and how its vertices are coloured / skinned:
   col (rgb or f(a) -> rgb), slot (0 | 1 | 2 or f(a)), bones [b0, b1, t] (the weight of b1), flap (cloth flutter 0..1), mud, k(a) (radial multiplier), fold (wrinkle amplitude) */
function ring(c,ru,rv,o){ const r={c:c,u:X,v:Z,ru:ru,rv:rv,n:2,col:[1,1,1],slot:0,bones:[0,0,0],flap:0,mud:0,fold:0,k:null}; return Object.assign(r,o||{}); }
/* loft between consecutive rings (a surface of seg vertices a ring); caps: "t" closes the last ring, "b" the first (flat, own vertices) */
function loft(g,rings,seg,caps){
  const base=g.n, rows=rings.length, first=g.I.length, rv=[];
  for(let j=0;j<rows;j++){ const r=rings[j];
    for(let k=0;k<seg;k++){ const a=k/seg*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
      let cx=ca, sz=sa; if(r.n!==2){ const e=2/r.n; cx=Math.sign(ca)*Math.pow(Math.abs(ca),e); sz=Math.sign(sa)*Math.pow(Math.abs(sa),e); }
      let m=r.k?r.k(a):1; const ry=r.dy?r.dy(a):0; if(r.fold){ const y=r.c[1]+r.c[0]*3; m*=1+r.fold*(0.6*Math.sin(5*a+9*y)+0.4*Math.sin(11*a-17*y+1.3)); }
      const px=r.c[0]+(r.u[0]*r.ru*cx+r.v[0]*r.rv*sz)*m, py=r.c[1]+ry+(r.u[1]*r.ru*cx+r.v[1]*r.rv*sz)*m, pz=r.c[2]+(r.u[2]*r.ru*cx+r.v[2]*r.rv*sz)*m;
      const col=typeof r.col==="function"?r.col(a):r.col, slot=typeof r.slot==="function"?r.slot(a):r.slot, b=r.bones;
      g.vert([px,py,pz],col,[b[0],b[1],1-b[2],b[2]],[slot,typeof r.flap==="function"?r.flap(a):r.flap,typeof r.mud==="function"?r.mud(a):r.mud]); } }
  const T=[];
  for(let j=0;j<rows-1;j++) for(let k=0;k<seg;k++){ const a=base+j*seg+k, b=base+j*seg+(k+1)%seg, c=base+(j+1)*seg+k, d=base+(j+1)*seg+(k+1)%seg; T.push(a,c,b,b,c,d); }
  /* orient: the faces must point away from the loft's axis (the rings' centres) */
  let s=0; const P=g.P;
  for(let t=0;t<T.length;t+=3){ const a=T[t]*3, b=T[t+1]*3, c=T[t+2]*3, row=Math.floor((T[t]-base)/seg), rc=rings[Math.min(rows-1,row)].c;
    const ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, mx=(P[a]+P[b]+P[c])/3-rc[0], my=(P[a+1]+P[b+1]+P[c+1])/3-rc[1], mz=(P[a+2]+P[b+2]+P[c+2])/3-rc[2];
    s+=nx*mx+ny*my+nz*mz; }
  const flip=s<0;
  for(let t=0;t<T.length;t+=3){ if(flip) g.I.push(T[t],T[t+2],T[t+1]); else g.I.push(T[t],T[t+1],T[t+2]); }
  /* caps: a flat fan on a copy of the end ring, wound to face along the axis away from the loft */
  const cap=(j,top)=>{ const r=rings[j], mud0=typeof r.mud==="function"?r.mud(0):r.mud, cb=g.n, col0=typeof r.col==="function"?r.col(0):r.col, slot0=typeof r.slot==="function"?r.slot(0):r.slot, b=r.bones;
    for(let k=0;k<seg;k++){ const o=(base+j*seg+k)*3; g.vert([P[o],P[o+1],P[o+2]],col0,[b[0],b[1],1-b[2],b[2]],[slot0,0,mud0]); }
    const ci=g.vert(r.c,col0,[b[0],b[1],1-b[2],b[2]],[slot0,0,mud0]);
    /* the outward direction of the cap: from the neighbouring ring's centre to this one */
    const nb=rings[top?j-1:j+1]||r, dx=r.c[0]-nb.c[0], dy=r.c[1]-nb.c[1], dz=r.c[2]-nb.c[2];
    let sg=0; { const a=cb*3, b2=(cb+1)*3, c2=ci*3, ux=P[b2]-P[a], uy=P[b2+1]-P[a+1], uz=P[b2+2]-P[a+2], vx=P[c2]-P[a], vy=P[c2+1]-P[a+1], vz=P[c2+2]-P[a+2];
      sg=(uy*vz-uz*vy)*dx+(uz*vx-ux*vz)*dy+(ux*vy-uy*vx)*dz; }
    for(let k=0;k<seg;k++){ const a=cb+k, b3=cb+(k+1)%seg; if(sg>=0) g.I.push(a,b3,ci); else g.I.push(a,ci,b3); } };
  if(caps){ if(caps.indexOf("b")>=0) cap(0,false); if(caps.indexOf("t")>=0) cap(rows-1,true); }
  return base;
}
const thin=(a,on)=>on?a.filter((x,i)=>i===0||i===a.length-1||i%2===0):a;
let LITE=false;   /* (set by buildRider while it builds the lite near rider) */
const HX={BN:BN,PART:PART};   /* (r3d-hand.js: what the glove's builder needs of this file) */

/* ---------------- the colours (linear) ---------------- */
const COL={white:lin("#dfe2e8"),boot:lin("#e6e8ee"),dark:lin("#15161b"),mid:lin("#2a2c33"),glove:lin("#1a1b20"),strap:lin("#e9eaee"),sole:lin("#101114"),metal:lin("#8a8e98"),belt:lin("#6d7078"),lens:lin("#1a2234"),buckle:lin("#d3d6dc")};
const SKIN=lin("#a67b64");   /* number 30e: the face under the goggles */
const K1=[1,1,1];
const mix1=(a,b,t)=>a+(b-a)*t;
/* bones along y: the weights blend between the stops (a stop = a bone's joint height, so a ring between two joints is shared by both) */
function skinY(y,stops){ if(y>=stops[0][0]) return [stops[0][1],stops[0][1],0]; for(let i=1;i<stops.length;i++){ if(y>=stops[i][0]){ const a=stops[i-1], b=stops[i], t=(a[0]-y)/(a[0]-b[0]); return [a[1],b[1],t]; } } const l=stops[stops.length-1]; return [l[1],l[1],0]; }
const SK_TORSO=[[0.62,BN.NECK],[0.50,BN.CHEST],[0.26,BN.CHEST],[0.10,BN.SPINE],[0.0,BN.PELVIS]];
/* the jersey's surface at height y (the back number is laid on it) */
const TORSO=[[0.000,-0.010,0.160,0.198],[0.060,-0.006,0.151,0.184],[0.120,0.000,0.139,0.172],[0.190,0.006,0.139,0.175],[0.280,0.018,0.156,0.204],[0.380,0.022,0.160,0.228],[0.455,0.012,0.142,0.242],[0.500,0.006,0.118,0.232],[0.538,0.004,0.084,0.150]];   /* (the faces package: the shoulders fall 25 degrees from the collar to their point; they rose like a box at 35) */   /* (milestone 2: a loose hem, squarer shoulders over the chest protector's cups) */
function torsoAt(y){ for(let i=1;i<TORSO.length;i++) if(y<=TORSO[i][0]||i===TORSO.length-1){ const a=TORSO[i-1], b=TORSO[i], t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))), s=t*t*(3-2*t); return {cx:a[1]+(b[1]-a[1])*s,rx:a[2]+(b[2]-a[2])*s,rz:a[3]+(b[3]-a[3])*s}; } }

/* number 30f: SHADE BAKED INTO THE VERTEX COLOURS (read by the apparel shader on jersey, sleeves and pants: no extra pass): the places where cloth meets cloth stay dark, the way a real shirt has no light in its armpit, under the hem, at the collar and behind the knee */
function jerseyAO(a,y){ const ca=Math.cos(a), sa=Math.abs(Math.sin(a)); let k=1;
  k*=1-0.34*sstp(0.34,0.44,y)*(1-sstp(0.46,0.50,y))*sstp(0.55,0.95,sa);   /* under the arm */
  k*=1-0.30*(1-sstp(-0.02,0.07,y));                                         /* the hem rolls under: a dark lip */
  k*=1-0.22*sstp(0.46,0.53,y);                                              /* the collar */
  k*=1-0.10*sstp(0.0,0.20,y)*(1-sstp(0.20,0.30,y))*Math.max(0,-ca);       /* a crease at the small of the back */
  return k; }
function sleeveAO(a,y,sd){ const ca=Math.cos(a), inner=Math.max(0,-Math.sin(a)*sd); let k=1;
  k*=1-0.40*inner*sstp(0.40,0.50,y)*(1-sstp(0.54,0.57,y));                  /* the armpit */
  k*=1-0.30*Math.max(0,ca)*(1-Math.min(1,Math.abs(y-0.20)/0.07));          /* the crook of the elbow */
  k*=1-0.22*(1-sstp(-0.03,0.04,y));                                          /* the cuff over the glove */
  return k; }
function pantsAO(a,y,sd){ const ca=Math.cos(a), inner=Math.max(0,-Math.sin(a)*sd); let k=1;
  k*=1-0.40*inner*sstp(-0.28,-0.02,y);                                       /* the inner thigh against the tank and the seat */
  k*=1-0.34*Math.max(0,-ca)*(1-Math.min(1,Math.abs(y+0.455)/0.075));      /* behind the knee */
  k*=1-0.26*sstp(-0.52,-0.60,y);                                             /* the leg goes into the boot */
  return k; }

/* ---------------- the parts ---------------- */
function addTorso(g,seg,lo){
  /* the rows (y) of the jersey: the key profile in TORSO, sampled finer where the bands and the number go */
  const Y=lo?[0.0,0.07,0.15,0.25,0.33,0.40,0.46,0.50,0.538]:[-0.024,0.0,0.06,0.12,0.19,0.25,0.30,0.345,0.40,0.455,0.50,0.538];   /* (number 30e: the first row is the hem rolled under: a soft edge over the pants' waist, no flat plate) */
  const rows=Y.map(y=>{ const t=torsoAt(y), sk=skinY(y,SK_TORSO); if(y<0){ t.rx*=0.93; t.rz*=0.94; }
    const cp=lo?0:sstp(0.22,0.32,y)*(1-sstp(0.44,0.50,y)), cu=lo?0:sstp(0.42,0.47,y)*(1-sstp(0.50,0.54,y));
    return ring([t.cx,y,0],t.rx,t.rz,{bones:sk,fold:lo?0:(y<0.02?0.040:y<0.15?0.030:y<0.35?0.014:0.005),dy:y<0.02?(a=>-0.018*Math.max(0,-Math.cos(a))+0.010*Math.sin(3*a+0.9)):null,   /* (number 30: the hem hangs loose over the trousers, longer behind, never a clean cut; the faces package: 2 cm shorter behind, the trousers' waistband, yoke and patch show over the seat) */
      flap:a=>(y<0.02?1.15:y<0.12?0.65:y<0.30?0.18:0)*(1+0.55*Math.max(0,-Math.cos(a))),mud:a=>Math.max(0,Math.cos(a))*0.42*(1-sstp(0.08,0.5,y)),
      k:(cp>0||cu>0)?(a=>1+0.045*cp*Math.pow(Math.max(0,Math.cos(a)),2)+0.05*cu*Math.pow(Math.abs(Math.sin(a)),4)):null,   /* the chest protector's plate and shoulder cups under the jersey */
      /* the jersey in the team colour; the side panels under the arms, a band across the chest and the shoulder yoke in the accent colour */
      slot:a=>y>0.45?1:(y<0.40&&Math.abs(Math.sin(a))>0.8)?4:(y>0.29&&y<0.36&&Math.cos(a)>0.15)?3:0,
      col:a=>{ let c=1; if(y<0.09) c=0.86+0.14*sstp(-0.05,0.09,y); if(y>0.20&&y<0.30&&Math.cos(a)<-0.2) c*=0.95; if(Math.abs(Math.sin(a))>0.9&&y>0.15&&y<0.45) c*=0.72; if(Math.cos(a)<-0.985&&y>0.1&&y<0.45) c*=0.86;
        if(!lo) c*=jerseyAO(a,y); return [c,c,c]; } }); });
  g.part=PART.JERSEY; loft(g,rows,seg,"t");
  addPelvis(g,seg,lo);
}
function addTrousers(g,lv){ const S=trousers(lv), b=g.n; g.NO=g.NO||[]; if(lv<2) g.G=g.G||[]; g.part=PART.PANTS;
  for(let i=0;i<S.n;i++){ const c=S.C[i], id=g.vert([S.P[i*3],S.P[i*3+1],S.P[i*3+2]],[c,c,c],[S.K[i*4],S.K[i*4+1],S.K[i*4+2],S.K[i*4+3]],[S.F[i*3],S.F[i*3+1],S.F[i*3+2]]); const nn=lv<2?S.N0:S.N; g.NO.push([id,nn[i*3],nn[i*3+1],nn[i*3+2]]); if(lv<2&&(S.D[i*3]||S.D[i*3+1]||S.D[i*3+2])){ g.G.push([id,[S.D[i*3],S.D[i*3+1],S.D[i*3+2],2]]); g.GN=g.GN||[]; g.GN.push([id,S.N[i*3]-S.N0[i*3],S.N[i*3+1]-S.N0[i*3+1],S.N[i*3+2]-S.N0[i*3+2]]); } }
  for(const t of S.I) g.I.push(b+t); }
function addPelvis(g,seg,lo){
  /* the belt and the pants' waist under the jersey hem, the pelvis */
  const pel=[[-0.17,0.0,0.112,0.168],[-0.10,0.0,0.128,0.184],[-0.03,0.0,0.136,0.184],[0.04,0.0,0.132,0.176]].map(t=>ring([t[1],t[0],0],t[2],t[3],{bones:[BN.PELVIS,BN.PELVIS,0],col:[0.46,0.46,0.46],slot:a=>Math.abs(Math.sin(a))>0.9?4:5,fold:lo?0:0.012,k:a=>1+0.13*Math.max(0,-Math.cos(a))}));
  g.part=PART.PANTS; loft(g,thin(pel,lo),seg,"b");
}
function addNeckBrace(g,seg,lo){
  const nk=[[0.566,0.004,0.092,0.108],[0.590,0.008,0.078,0.088],[0.616,0.012,0.068,0.070],[0.640,0.014,0.063,0.064]].map(t=>ring([t[1],t[0],0],t[2],t[3],{bones:[BN.NECK,BN.HEAD,sstp(0.54,0.64,t[0])],col:[0.020,0.021,0.026],slot:2,n:2.3}));   /* (E6: a thick neck in a padded collar roll that flares over the shoulders: no thin pipe, no gap between jersey and helmet) */
  g.part=PART.GEAR; loft(g,lo?nk.slice(1):nk,lo?7:Math.max(8,seg-2),"");
}
function addNeck(g,seg,lo){
  /* number 30: the jersey runs up to a thin collar (painted as jersey), then a hand's width of dark neck under the helmet; it was a black brace as wide as the shoulders: the helmet seemed to float over a bib */
  const nb=[[0.500,0.006,0.106,0.176],[0.548,0.007,0.074,0.102],[0.594,0.011,0.066,0.072]].map(t=>ring([t[1],t[0],0],t[2],t[3],{bones:[BN.CHEST,BN.NECK,sstp(0.48,0.66,t[0])],col:K1,slot:1}));
  g.part=PART.JERSEY; loft(g,lo?nb.slice(1):nb,seg,"");
  const nk=[[0.586,0.011,0.062,0.0625],[0.636,0.014,0.060,0.061]].map(t=>ring([t[1],t[0],0],t[2],t[3],{bones:[BN.NECK,BN.HEAD,sstp(0.54,0.64,t[0])],col:[0.020,0.021,0.026],slot:2}));   /* (number 30f: a dark neck brace and collar roll under the helmet, no bare tan stalk) */
  g.part=PART.GEAR; loft(g,nk,lo?7:Math.max(7,seg-2),"");
}
function addArm(g,sd,seg,lo){
  const z=0.215*sd, UA=sd<0?BN.UAL:BN.UAR, FA=sd<0?BN.FAL:BN.FAR, HA=sd<0?BN.HAL:BN.HAR;
  /* the sleeve: shoulder cap, upper arm, elbow, forearm, cuff (the accent colour); the elbow gets a bulge so the bend doesn't pinch */
  const S=[[0.548,0.022,0.020,[BN.CHEST,UA,0.30],0],[0.541,0.044,0.040,[BN.CHEST,UA,0.36],0],[0.528,0.058,0.054,[BN.CHEST,UA,0.46],0],[0.505,0.063,0.059,[BN.CHEST,UA,0.58],0.003],[0.470,0.064,0.061,[BN.CHEST,UA,0.72],0.008],[0.400,0.062,0.060,[UA,UA,0],0.028],[0.300,0.058,0.056,[UA,UA,0],0.042],[0.235,0.053,0.051,[UA,FA,0.18],0.036],   /* (the faces package: the cap is a shoulder pad lying on the shoulder's slope, 3 cm proud of it, it was a ball standing on top; the upper arm 12 cm across, it was 14) */
    [0.200,0.060,0.057,[UA,FA,0.5],0.026],[0.165,0.063,0.059,[UA,FA,0.82],0.038],[0.090,0.058,0.054,[FA,FA,0],0.046],[0.010,0.048,0.046,[FA,FA,0],0.036],[-0.030,0.043,0.042,[FA,HA,0.12],0.026],[-0.050,0.036,0.037,[FA,HA,0.3],0]];   /* (number 30f: the forearm tapers to a wrist: it was a balloon) */   /* (number 30e: a round shoulder that flows into the upper arm, the sleeve one size looser) */
  const rows=thin(S,lo).map(t=>{ const y=t[0], rs=y>0.23?0.89:(y>0.5?0.92:1), ep=lo?0:(1-Math.min(1,Math.abs(y-0.200)/0.05)); return ring([0,y-0.020*sstp(0.49,0.55,y),z-sd*0.030*sstp(0.47,0.55,y)],t[1]*rs,t[2]*rs,{bones:t[3],fold:lo?0:t[4]*(y>0.08&&y<0.32?1.6:1.15),flap:y<-0.02?0.1:y<0.15?0.65:y<0.42?0.35:0,mud:y<0.1?0.35:0,slot:(y>0.29&&y<0.40)?3:y<0.03?1:0,col:lo?K1:(a=>{ const k=sleeveAO(a,y,sd); return [k,k,k]; }),
    k:ep>0?(a=>1+0.20*ep*Math.pow(Math.max(0,-Math.cos(a)),3)):null}); });   /* (milestone 2: an elbow guard under the sleeve, a bulge at the back of the elbow) */
  g.part=PART.SLEEVE; loft(g,rows,seg,"tb");
  addGlove(g,sd,seg,lo);
  if(!lo){ /* the elbow guard under the sleeve: a dark bump on the back of the elbow */ }
}
function addGlove(g,sd,seg,lo){
  const z=0.215*sd, UA=sd<0?BN.UAL:BN.UAR, FA=sd<0?BN.FAL:BN.FAR, HA=sd<0?BN.HAL:BN.HAR;
  /* the glove (milestone 2: it was a mitten 12 cm across): the near rider's hand WRAPS THE GRIP. In the hand bone's rest frame the grip is a bar along z through
     (0, -0.145): the cuff (accent colour), the back of the hand down to the knuckles over the bar, four fingers curled round the front and under the bar, the thumb
     round its back from the inside. The pack keeps a small closed fist. */
  if(lo){
    const G=[[-0.058,0.040,0.046,[FA,HA,0.5],1],[-0.092,0.030,0.044,[HA,HA,0],2],[-0.135,0.032,0.046,[HA,HA,0],2],[-0.168,0.022,0.036,[HA,HA,0],2]];
    const gr=G.map(t=>ring([0.004,t[0],z],t[1],t[2],{bones:t[3],col:t[4]===1?[0.9,0.9,0.9]:COL.glove,slot:t[4]===1?1:2,n:2.6,mud:0.45}));
    g.part=PART.GLOVE; loft(g,gr,7,"b");
  } else {
    g.part=PART.GLOVE;
    const cuff=[[-0.018,0.049,0.045,[FA,FA,0]],[-0.046,0.045,0.045,[FA,HA,0.5]],[-0.066,0.0385,0.0465,[FA,HA,0.85]],[-0.079,0.0235,0.0470,[HA,HA,0]]]   /* (number 30h: the cuff stands clear of the sleeve's end: where the two crossed, a jagged white star showed at every wrist) */.map(t=>ring([0.002,t[0],z],t[1],t[2],{bones:t[3],col:[0.9,0.9,0.9],slot:1,n:2.4,mud:0.3}));
    loft(g,cuff,10,"");
    const hand=[[-0.062,0.002,0.028,0.041],[-0.080,0.004,0.024,0.050],[-0.099,0.006,0.022,0.052],[-0.116,0.008,0.020,0.050],[-0.128,0.009,0.014,0.044]].map((t,hi)=>{ const kb=[0,0.05,0.16,0.12,0][hi]; return ring([t[1],t[0],z],t[2],t[3],{bones:[HA,HA,0],col:COL.glove,slot:2,n:2.6,mud:0.45,k:kb?(a=>1+kb*Math.pow(Math.max(0,Math.cos(a)),2)):null}); });   /* (number 30g: the knuckle guard: a padded ridge across the back of the hand) */
    loft(g,hand,10,"b");
    const GY=-0.145, R=0.0295, sd2=sd;   /* (E6 hands: a 3.4 cm grip and fingers 2.4 cm across: the fist is 10 cm wide) */
    /* brief 115: the first finger (and on the right hand the second) has a second shape: reached out over the lever, its tip hooked round it (the lever sits about 5.6 cm in front of the grip, r3d-bike-model.js CTL; the paths are in the hand's own
       frame at the angles PT.h0 / PT.hl of r3d-rider-pose.js). The shader blends the two by the rider's own hand (r3d-riders.js aInstD.y / .z): the same triangles. */
    const r0=[R*Math.cos(0.95),R*Math.sin(0.95)], reach=sd>0?[r0,[0.0300,-0.012],[0.0285,-0.044],[0.0165,-0.0665],[0.0010,-0.0600]]:[[0.0143,0.020],[0.0255,-0.014],[0.0200,-0.047],[0.0065,-0.0690],[-0.0090,-0.0610]];
    reach[0]=r0;
    [[-0.039,0.0124,-2.85],[-0.013,0.0128,-2.95],[0.013,0.0124,-2.85],[0.039,0.0112,-2.5]].forEach((f,fi)=>{
      const zf=z+sd2*f[0], n=LITE?5:7, rows=[];
      for(let k=0;k<n;k++){ const th=0.95+(f[2]-0.95)*k/(n-1), r=f[1]*(1-0.18*k/(n-1))*(1+0.09*Math.cos(k/(n-1)*Math.PI*6-Math.PI*0.5+0.4)),   /* (number 30h: the finger has three joints) */ ct=Math.cos(th), s2=Math.sin(th);
        rows.push(ring([R*ct,GY+R*s2,zf],r,r,{u:[ct,s2,0],v:Z,bones:[HA,HA,0],col:COL.glove,slot:2,mud:0.45})); }
      const b0=loft(g,rows,LITE?5:6,"t");
      if(fi===0||(fi===1&&sd>0)){ const m=reach.length-1, at=u=>{ const q=Math.min(m-1e-6,Math.max(0,u*m)), i=Math.floor(q), t=q-i, a=reach[Math.max(0,i-1)], b=reach[i], c=reach[i+1], d=reach[Math.min(m,i+2)], k=[0,0]; for(let j=0;j<2;j++) k[j]=0.5*((2*b[j])+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t); return k; };
        const r2=rows.map((r,k)=>{ const u=k/(n-1), p=at(u), p0=at(Math.max(0,u-0.02)), p1=at(Math.min(1,u+0.02)), l=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])||1, tx=(p1[0]-p0[0])/l, ty=(p1[1]-p0[1])/l; return ring([p[0],GY+p[1],zf],r.ru,r.rv,{u:[-ty,tx,0],v:Z,bones:[HA,HA,0],col:COL.glove,slot:2,mud:0.45}); });
        const T=new GB(); loft(T,r2,LITE?5:6,"t"); g.G=g.G||[]; for(let j=0;j<T.n;j++) g.G.push([b0+j,[T.P[j*3]-g.P[(b0+j)*3],T.P[j*3+1]-g.P[(b0+j)*3+1],T.P[j*3+2]-g.P[(b0+j)*3+2],sd]]); } });
    { const zt=z-sd2*0.040, n=5, rows=[];
      for(let k=0;k<n;k++){ const th=2.55+(4.55-2.55)*k/(n-1), r=0.0125*(1-0.15*k/(n-1)), ct=Math.cos(th), s2=Math.sin(th), rr=R+0.002;
        rows.push(ring([rr*ct,GY+rr*s2,zt],r,r,{u:[ct,s2,0],v:Z,bones:[HA,HA,0],col:COL.glove,slot:2,mud:0.45})); }
      loft(g,rows,6,"tb"); }
  }
}
function addLeg(g,sd,seg,lo){
  const z=0.095*sd, TH=sd<0?BN.THL:BN.THR, SH=sd<0?BN.SHL:BN.SHR, FT=sd<0?BN.FTL:BN.FTR;
  /* THE BOOT (2026-12-27: it was a pipe with a flat disc under it and a foot stuck on its front): one closed surface from the collar down the shin, round the heel and the instep to the toe, 31 cm long, 11 wide, the sole 2.5 cm.
     a row: middle x, y; half depth (along u), half width; how far the row is turned from level (0, the shaft) to upright (90, the toes); bones; colour */
  const B=[[-0.556,0.002,0.0785,0.0730],[-0.640,0.010,0.0735,0.0680],[-0.720,0.012,0.0700,0.0640],[-0.800,0.007,0.0650,0.0580],[-0.850,0.002,0.0635,0.0550]];
  const W=[[0.002,-0.556,0.0785,0.0730,0,0],[0.002,-0.572,0.0790,0.0735,0,0],[0.010,-0.640,0.0735,0.0680,0,0],[0.012,-0.720,0.0700,0.0640,0,0],[0.007,-0.800,0.0650,0.0580,0,0.3],[0.001,-0.862,0.0660,0.0550,8,0.75],[-0.002,-0.915,0.0780,0.0530,27,1],[0.036,-0.940,0.0700,0.0545,52,1],[0.092,-0.945,0.0490,0.0560,78,1],[0.150,-0.955,0.0405,0.0575,90,1],[0.202,-0.961,0.0345,0.0540,90,1],[0.229,-0.966,0.0260,0.0420,90,1]];
  const br=(lo?[0,3,5,6,8,10,11]:LITE?[0,1,3,4,5,6,7,8,9,10,11]:W.map((_,i)=>i)).map(i=>{ const t=W[i], f=t[4]*Math.PI/180, up=[Math.cos(f),Math.sin(f),0], sole=t[4]>20;
    return ring([t[0],t[1],z],t[2],t[3],{u:up,v:Z,n:sole?2.35:2.1,bones:t[5]<=0?[SH,SH,0]:t[5]>=1?[FT,FT,0]:[SH,FT,t[5]],mud:sstp(-0.5,-0.95,t[1])*0.9,slot:2,
      col:a=>{ const ca=Math.cos(a); if(t[4]>=78) return ca<-0.42?COL.sole:(t[0]>0.12&&ca>0.5?COL.mid:COL.boot); if(t[4]>20) return ca<-0.80?COL.sole:COL.boot; return i===0?COL.mid:COL.boot; },
      k:lo?null:(a=>(t[4]<20?1+0.06*Math.pow(Math.max(0,Math.cos(a)),4)*sstp(-0.57,-0.63,t[1])*sstp(-0.87,-0.80,t[1]):1))}); });   /* (the shin plate stands proud in front) */
  g.part=PART.BOOT; loft(g,br,lo?7:Math.max(8,seg),"t");
  if(!lo){ /* three slim grey straps on the outer side only, each with a buckle (number 30: four black ones right round the front read as the rungs of a ladder) */
    const so=sd;   /* the outer side */
    [-0.668,-0.786].forEach((y,i)=>{   /* (the faces package: two straps with light buckles, as the brief has the boots; the third paid for the face) */ const rr=B.find(b=>b[0]<=y)||B[B.length-1], rx=rr[2]+0.0045, rz=rr[3]+0.0045, cx=rr[1];
      const row=dy=>{ const pts=[]; for(let k=0;k<=4;k++){ const a=0.62+1.55*k/4; pts.push([cx+rx*Math.cos(a)*(1+0.07*Math.pow(Math.max(0,Math.cos(a)),4)),y+dy+0.012*(k/4-0.5),z+so*rz*Math.sin(a)]); } return pts; };
      g.part=PART.GEAR; band(g,row(-0.0048),row(0.0048),false,COL.mid,2,[SH,SH,1,0],(m,n)=>n[0]*(m[0]-cx)+n[2]*(m[2]-z)>0);
      const a=1.18, bx=cx+(rx+0.005)*Math.cos(a), bz=z+so*(rz+0.005)*Math.sin(a), ux=Math.cos(a), uz=so*Math.sin(a);
      const bk=[-1,1].map(q=>ring([bx-uz*0.014*q,y,bz+ux*0.014*q],0.0055,0.0115,{u:[ux,0,uz],v:Y,n:3,bones:[SH,SH,0],col:COL.buckle,slot:2}));
      loft(g,bk,5,"tb"); }); }
}
/* ---------------- milestone 2: THE HELMET, a real motocross shell (it was a ball with a flat 'duck bill' on top and a robot neck under it) ----------------
   a long shell (longer at the back, a flatter crown, the lower back flared out over the neck brace, the rim low enough to hide the neck), the face recessed; a CHIN
   BAR that wraps the face and juts forward into a beak with a vent; GOGGLES (a thick frame wrapped round the face with a nose cut, a dark mirrored lens, a strap round
   the shell); a VISOR that grows out of the brow over the goggles and runs back along the temples. Every vertex is on the head bone. hi = the near rider's own
   glossy mesh (about 1,700 triangles); lo = about 300 triangles inside the pack's body mesh (the goggles are painted on the shell). */
export const HC=[0.020,0.742,0];   /* the shell's centre: the apparel shader paints the shell by the direction from it */
function shellPt(dx,dy,dz,o){
  const rx=dx>0?0.142:0.153, ry=dy>0?0.139:0.152, rz=0.127;
  let x=HC[0]+rx*dx, y=HC[1]+ry*dy, z=HC[2]+rz*dz;
  const low=sstp(-0.25,-0.85,dy), back=sstp(0.35,-0.55,dx);
  z*=1+0.075*low*(0.55+0.45*back); x-=0.014*low*back;          /* the lower back flares out */
  const face=sstp(0.42,0.78,dx)*sstp(0.34,0.06,dy);            /* the face is recessed: the goggles and the chin bar sit in front of it */
  x-=0.040*face;
  y-=0.010*sstp(0.55,0.95,dy);                                 /* a flatter crown */
  o[0]=x; o[1]=y; o[2]=z; return o;
}
const SP=[0,0,0];
/* faces between two point rows (closed loops or open strips) of equal length; want(p, n) -> true when the face normal n at p points the way it should */
function band(g,A,B,closed,col,slot,sk,want){
  const n=A.length, ia=[], ib=[];
  for(let k=0;k<n;k++){ ia.push(g.vert(A[k],typeof col==="function"?col(k,0):col,sk,[typeof slot==="function"?slot(k,0):slot,0,0])); }
  for(let k=0;k<n;k++){ ib.push(g.vert(B[k],typeof col==="function"?col(k,1):col,sk,[typeof slot==="function"?slot(k,1):slot,0,0])); }
  const P=g.P, m=closed?n:n-1;
  for(let k=0;k<m;k++){ const k1=(k+1)%n, a=ia[k], b=ia[k1], c=ib[k], d=ib[k1];
    const ux=P[b*3]-P[a*3], uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2], vx=P[c*3]-P[a*3], vy=P[c*3+1]-P[a*3+1], vz=P[c*3+2]-P[a*3+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, mx=(P[a*3]+P[d*3])/2, my=(P[a*3+1]+P[d*3+1])/2, mz=(P[a*3+2]+P[d*3+2])/2;
    if(want([mx,my,mz],[nx,ny,nz])) g.I.push(a,b,c,b,d,c); else g.I.push(a,c,b,b,c,d); }
}
function addHelmet(g,hi){
  if(!OLD.cur().open){ addModernHelmet(g,hi?(LITE?1:2):0,{PART,BN,COL,HC}); return; }   /* (team H1: the new helmet; the open-face helmet of the old seasons below stays until step 2) */
  const OPF=OLD.cur().open, SKJ=openSkin(SKIN);
  const H=BN.HEAD, sk=[H,H,1,0], nlon=hi?(LITE?24:30):12, nlat=hi?(LITE?8:14):6, th0=-1.0, th1=Math.PI/2;   /* (the faces package: one row of latitude fewer pays for the visor's 24-cornered edge) */
  /* the shell */
  const base=g.n; g.part=PART.SHELL;
  for(let j=0;j<=nlat;j++){ const th=th0+(th1-th0)*j/nlat;
    for(let k=0;k<nlon;k++){ const ph=k/nlon*Math.PI*2, dx=Math.cos(th)*Math.cos(ph), dy=Math.sin(th), dz=Math.cos(th)*Math.sin(ph);
      shellPt(dx,dy,dz,SP);
      /* colours (the pack's helmet has no apparel shader: its stripes and the goggles are vertex colours; the near helmet repaints the shell) */
      let slot=0, col=K1;
      if(Math.abs(dz)<0.11&&dy>0.15&&dx>-0.8) slot=3;
      else if(Math.abs(dz)>0.80&&dy>-0.45&&dy<0.32&&dx<0.35&&dx>-0.55) slot=4;
      if(dx<-0.5&&dy<-0.22){ slot=2; col=COL.mid; }
      if(!hi&&dx>0.62&&dy>-0.16&&dy<0.30){ slot=2; col=COL.lens; }   /* the pack: the goggles painted on */
      if(OPF&&openJaw(dx,dy,dz)){ slot=2; col=SKJ; }   /* (an open-face helmet: below the goggles the shell is his bare jaw and cheeks) */
      g.vert([SP[0],SP[1],SP[2]],col,sk,[slot,0,0.38*sstp(0.25,0.9,dx)*(dy<0.35?1:0.35)]); } }
  const T=[]; for(let j=0;j<nlat;j++) for(let k=0;k<nlon;k++){ const a=base+j*nlon+k, b=base+j*nlon+(k+1)%nlon, cc=base+(j+1)*nlon+k, d=base+(j+1)*nlon+(k+1)%nlon; T.push(a,cc,b,b,cc,d); }
  { let s=0; const P=g.P; for(let t=0;t<T.length;t+=3){ const a=T[t]*3, b=T[t+1]*3, cc=T[t+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[cc]-P[a], vy=P[cc+1]-P[a+1], vz=P[cc+2]-P[a+2];
      s+=(uy*vz-uz*vy)*(P[a]-HC[0])+(uz*vx-ux*vz)*(P[a+1]-HC[1])+(ux*vy-uy*vx)*(P[a+2]-HC[2]); }
    for(let t=0;t<T.length;t+=3){ if(s<0) g.I.push(T[t],T[t+2],T[t+1]); else g.I.push(T[t],T[t+1],T[t+2]); } }
  /* the rim: a dark lip closing the shell over the neck (the padding) */
  { const ph0=g.n; for(let k=0;k<nlon;k++){ const o=(base+k)*3; g.vert([g.P[o],g.P[o+1],g.P[o+2]],COL.dark,sk,[2,0,0]); } const ci=g.vert([HC[0]-0.012,HC[1]-0.120,0],COL.dark,sk,[2,0,0]);
    for(let k=0;k<nlon;k++) g.I.push(ph0+k,ph0+(k+1)%nlon,ci); { const n0=g.I.length-nlon*3, P=g.P, a=g.I[n0]*3, b=g.I[n0+1]*3, cc=g.I[n0+2]*3; const ny=(P[b+2]-P[a+2])*(P[cc]-P[a])-(P[b]-P[a])*(P[cc+2]-P[a+2]); if(ny>0) for(let t=n0;t<g.I.length;t+=3){ const s2=g.I[t+1]; g.I[t+1]=g.I[t+2]; g.I[t+2]=s2; } } }
  /* the chin bar: rings round a horizontal arc that wraps the face, juts forward into a beak; a dark vent at its front */
  { const OP=OLD.cur().open;   /* (the old seasons: an open-face helmet: a thin mouth guard bar in place of the chin bar) */
    g.part=hi?PART.CHIN:PART.SHELL; const nr=hi?(LITE?11:15):8, seg=hi?(LITE?7:10):7, rows=[], spine=f=>{ const cf=Math.cos(f), beak=Math.pow(Math.max(0,cf),6), Rx=0.150+(OP?openGuard.jut:0.058)*beak; return [0.028+Rx*cf,0.626+0.030*(1-cf)-0.008*beak,0.114*Math.sin(f),beak]; };   /* (the faces package: 2.5 cm lower and slimmer: its top edge is at the mouth's line, the face shows above it) */
    for(let j=0;j<nr;j++){ const f=OP?-1.05+2.10*j/(nr-1):-1.70+3.40*j/(nr-1), P0=spine(f), Pa=spine(f-0.01), Pb=spine(f+0.01);
      let nx=Pb[2]-Pa[2], nz=-(Pb[0]-Pa[0]); const nl=Math.hypot(nx,nz)||1; nx/=nl; nz/=nl; if(nx*(P0[0]-0.028)+nz*P0[2]<0){ nx=-nx; nz=-nz; }
      const vent=!OP&&Math.abs(f)<0.22;   /* (a narrow vent: a wide black one read as a robot's mouth) */
      rows.push(ring([P0[0],P0[1]+(OP?0.038:0),P0[2]],OP?openGuard.ru:0.020,OP?openGuard.rv:0.032+0.006*P0[3],{u:[nx,0,nz],v:Y,n:2.6,bones:[H,H,0],col:a=>(vent&&Math.cos(a)>0.5&&Math.abs(Math.sin(a))<0.45)?COL.mid:K1,slot:a=>(vent&&Math.cos(a)>0.5&&Math.abs(Math.sin(a))<0.45)?2:0,mud:0.45})); }
    loft(g,rows,seg,"tb"); }
  /* the visor: grows out of the brow (on the shell) and runs back along the temples; a top sheet (team colour), a dark underside, a rim */
  { g.part=PART.TRIM; const nu=hi?(LITE?2:3):2, nv=hi?24:6, W=nv+1, p0=g.n;   /* (the faces package: the visor's edge has 24 corners; it was a polygon of 12 in every close-up) */
    for(let side=0;side<2;side++){ const off=side?0.0072:-0.0072;
      for(let i=0;i<=nu;i++){ const u=i/nu; for(let j=0;j<=nv;j++){ const v=-1+2*j/nv, ph=v*1.10, th=0.40, dx=Math.cos(th)*Math.cos(ph), dy=Math.sin(th), dz=Math.cos(th)*Math.sin(ph);
        shellPt(dx,dy,dz,SP); const ax=SP[0]+0.004*dx, ay=SP[1]+0.004*dy, az=SP[2]+0.004*dz;
        const tx=0.282-0.150*v*v, ty=0.822-0.020*v*v, tz=v*0.114;   /* (close-up round: a real peak sticks out about 12 cm, not 16) */   /* (number 30f: a deeper peak) */
        const x=ax+(tx-ax)*u, y=ay+(ty-ay)*u+0.011*Math.sin(Math.PI*u)*(1-0.6*v*v)+0.005*(1-Math.abs(v))*(1-Math.abs(v))*u, z=az+(tz-az)*u;
        g.vert([x,y+off,z],side?K1:COL.dark,sk,[side?0:2,0,0]); } } }
    const idx=(s2,i,j)=>p0+s2*(nu+1)*W+i*W+j;
    for(let s2=0;s2<2;s2++) for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){ const a=idx(s2,i,j), b=idx(s2,i,j+1), cc=idx(s2,i+1,j), d=idx(s2,i+1,j+1);
      const P=g.P, ux=P[b*3]-P[a*3], uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2], vx=P[cc*3]-P[a*3], vy=P[cc*3+1]-P[a*3+1], vz=P[cc*3+2]-P[a*3+2], ny=uz*vx-ux*vz;
      if((ny>0)===(s2===1)) g.I.push(a,b,cc,b,d,cc); else g.I.push(a,cc,b,b,cc,d); }
    const rimA=[], rimB=[]; for(let j=0;j<=nv;j++){ const a=idx(0,nu,j), b=idx(1,nu,j); rimA.push([g.P[a*3],g.P[a*3+1],g.P[a*3+2]]); rimB.push([g.P[b*3],g.P[b*3+1],g.P[b*3+2]]); }
    band(g,rimA,rimB,false,[0.55,0.55,0.55],2,sk,(m,n)=>n[0]*(m[0]-0.05)+n[2]*m[2]>0); }
  if(!hi) return;
  /* the goggles: a thick frame wrapped round the face (a nose cut at the bottom), the lens a little behind its face, the strap round the shell */
  { const N=LITE?20:28, gy=0.750, loop=(sw,sh,dx)=>{ const pts=[]; for(let k=0;k<N;k++){ const a=k/N*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), e=2/3.6;
        const z=sw*Math.sign(ca)*Math.pow(Math.abs(ca),e); let y=gy+sh*Math.sign(sa)*Math.pow(Math.abs(sa),e); if(sa<0) y+=sh*0.38*Math.pow(1-Math.abs(ca),3)*(-sa);
        pts.push([0.151-1.50*z*z+dx,y,z]); } return pts; };
    const C0=[0.151,gy,0], outF=loop(0.101,0.044,0.013), inF=loop(0.084,0.031,0.013), outB=loop(0.107,0.048,-0.014), inB=loop(0.084,0.031,0.006);
    g.part=PART.FRAME;
    band(g,outF,inF,true,K1,1,sk,(m,n)=>n[0]>0);                                                                   /* the frame's face */
    band(g,outB,outF,true,K1,1,sk,(m,n)=>n[1]*(m[1]-C0[1])+n[2]*m[2]>0);                                            /* its outer wall */
    band(g,inF,inB,true,COL.dark,2,sk,(m,n)=>n[1]*(m[1]-C0[1])+n[2]*m[2]<0);                                        /* the inner lip */
    g.part=PART.LENS;
    { const ci=g.vert([0.151+0.010,gy+0.002,0],COL.lens,sk,[2,0,0]), ids=inB.map(p=>g.vert([p[0]+0.001,p[1],p[2]],COL.lens,sk,[2,0,0]));
      for(let k=0;k<N;k++){ const a=ids[k], b=ids[(k+1)%N]; const P=g.P, uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2], vy=P[ci*3+1]-P[a*3+1], vz=P[ci*3+2]-P[a*3+2];
        if(uy*vz-uz*vy>0) g.I.push(a,b,ci); else g.I.push(a,ci,b); } }
    /* the strap: a band 4 cm wide round the back of the shell at the goggles' height, 3.5 mm proud of it */
    g.part=PART.STRAP;
    const M2=LITE?16:30, row=yy=>{ const pts=[]; for(let k=0;k<=M2;k++){ const ph=0.62+(Math.PI*2-1.24)*k/M2; let th=Math.asin(Math.max(-0.9,Math.min(0.9,(yy-HC[1])/0.145)));
        for(let it=0;it<4;it++){ shellPt(Math.cos(th)*Math.cos(ph),Math.sin(th),Math.cos(th)*Math.sin(ph),SP); th+=(yy-SP[1])/0.145; }
        const dx=SP[0]-HC[0], dy=SP[1]-HC[1], dz=SP[2]-HC[2], l=Math.hypot(dx,dy,dz)||1; pts.push([SP[0]+dx/l*0.0035,SP[1]+dy/l*0.0035,SP[2]+dz/l*0.0035]); } return pts; };
    band(g,row(gy-0.019),row(gy+0.021),false,K1,1,sk,(m,n)=>n[0]*(m[0]-HC[0])+n[1]*(m[1]-HC[1])+n[2]*m[2]>0);
    /* E6: the goggle's foam: a thick soft edge behind the frame, dark, against the face */
    if(!LITE){ g.part=PART.FRAME; band(g,loop(0.110,0.050,-0.034),outB,true,[0.030,0.030,0.034],2,sk,(m,n)=>n[1]*(m[1]-C0[1])+n[2]*m[2]>0);
    band(g,loop(0.088,0.033,-0.030),loop(0.110,0.050,-0.034),true,[0.030,0.030,0.034],2,sk,(m,n)=>n[0]<0); }
    /* the strap's clip at the back of the shell */
    if(!LITE){ g.part=PART.STRAP; loft(g,[ring([-0.136,gy,0],0.017,0.014,{u:Y,v:Z,n:3,bones:[H,H,0],col:[0.55,0.56,0.58],slot:2}),ring([-0.150,gy,0],0.017,0.014,{u:Y,v:Z,n:3,bones:[H,H,0],col:[0.55,0.56,0.58],slot:2})],6,"tb"); }
    /* the nose guard: a small dark flap under the goggles' nose cut */
    g.part=PART.FRAME; loft(g,[ring([0.176,gy-0.032,0],0.015,0.021,{bones:[H,H,0],col:COL.dark,slot:2,n:2.4}),ring([0.186,gy-0.070,0],0.011,0.013,{bones:[H,H,0],col:COL.dark,slot:2,n:2.4})],8,"tb");
    /* the visor's side bolts and the chin bar's grille, the rear spoiler and the crown's vents (shapes of the modern helmet, not a brand's) */
    g.part=PART.TRIM;
    for(let sd=-1;sd<=1;sd+=2){ shellPt(0.418,0.389,0.82*sd,SP); const bz=SP[2]+sd*0.004;
      loft(g,[ring([SP[0]-0.012,SP[1]+0.004,bz],0.0095,0.0095,{u:X,v:Y,bones:[H,H,0],col:[0.62,0.63,0.65],slot:2,n:2}),ring([SP[0]-0.012,SP[1]+0.004,bz+sd*0.006],0.0075,0.0075,{u:X,v:Y,bones:[H,H,0],col:[0.62,0.63,0.65],slot:2,n:2})],8,"tb"); }
    { const gx=0.028+0.150+0.058+0.016; for(let q=0;q<3;q++){ const gyy=0.598+0.013*q;
        loft(g,[ring([gx,gyy,0],0.005,0.026,{bones:[H,H,0],col:COL.dark,slot:2,n:3}),ring([gx,gyy+0.0055,0],0.005,0.026,{bones:[H,H,0],col:COL.dark,slot:2,n:3})],6,"tb"); } }
    g.part=PART.SHELL; if(!LITE){
    loft(g,[ring([-0.168,0.700,0],0.034,0.064,{bones:[H,H,0],col:K1,slot:0,n:3}),ring([-0.176,0.714,0],0.034,0.064,{bones:[H,H,0],col:K1,slot:0,n:3})],8,"tb");
    for(let sd=-1;sd<=1;sd+=2) for(let q=0;q<2;q++){ const vx=0.000+0.070*q, vz=sd*0.040, vy=0.8605-0.0055*q-0.0006;
      loft(g,[ring([vx,vy,vz],0.026,0.009,{bones:[H,H,0],col:COL.dark,slot:2,n:3}),ring([vx,vy+0.005,vz],0.026,0.009,{bones:[H,H,0],col:COL.dark,slot:2,n:3})],6,"tb"); } }
    }
}
function addFace(g){
  /* number 30e / 30h, the faces package: a FACE in the helmet's shade: ten rings from the chin to the goggle frame, the nose a real bump of them, the cheek pads dark at both sides (PART.GEAR, vertex
     colours); its mouth's line, the shadow under the nose, the nostrils, the nose's tip and bridge, the cheeks are painted sharp in the shader (r3d-rider-apparel.js), which also keeps most of the direct
     light off it. The chin bar sits low enough that nose, cheeks and the mouth's line show between it and the goggles */
  { g.part=PART.GEAR; const OPF=OLD.cur().open, wr=a=>{ a=a%6.2832; return a>3.1416?a-6.2832:(a<-3.1416?a+6.2832:a); }, nose=a=>Math.exp(-Math.pow(wr(a),2)/0.05);
    /* y, forward radius, side radius, the skin's brightness, the nose's bump (m) */
    const R=[[0.628,0.066,0.063,0.24,0,0],[0.646,0.074,0.068,0.32,0,0],[0.657,0.074,0.069,0.34,0,0],[0.664,0.072,0.069,0.33,0,0],[0.672,0.077,0.071,0.36,0.006,0],[0.682,0.078,0.073,0.36,0.014,0],[0.692,0.078,0.075,0.38,0.024,0],[0.704,0.077,0.076,0.36,0.014,0],[0.714,0.074,0.076,0.24,0.006,0],[0.722,0.070,0.074,0.10,0,0]];
    const fr=R.map((t,fi)=>ring([0.080,t[0],0],t[1],t[2],{bones:[BN.HEAD,BN.HEAD,0],slot:2,
      col:a=>{ const ca=Math.cos(a), w=Math.abs(wr(a)), k=t[3]*(OPF?openGuard.lit:1)*(0.70+0.30*ca*ca), q=0.96+0.08*Math.sin(a*3+fi*1.7), pad=OPF?sstp(1.25,1.55,w):sstp(0.70,0.92,w);   /* (the features are painted in the shader, r3d-rider-apparel.js; the cheek pads close the face in at both sides: dark foam) */
        return [mix1(SKIN[0]*k*q,0.020,pad),mix1(SKIN[1]*k*q*0.96,0.021,pad),mix1(SKIN[2]*k*q*0.94,0.024,pad)]; },
      k:t[4]>0?(a=>1+t[4]/t[1]*nose(a)*(wr(a)>-1.2&&wr(a)<1.2?1:0)):null}));
    loft(g,fr,LITE?8:12,"tb"); }
}
/* the number patch on the jersey's back: a curved grid 0.30 x 0.30 m laid 7 mm above the jersey; u runs to the rider's right, v up (the atlas cell: the name over the number) */
function addBack(g,hi){
  const nu=hi?(LITE?6:8):4, nv=hi?(LITE?5:7):3, w=0.150, y0=0.170, y1=0.470; const P0=g.n;   /* (milestone 2: 30 x 30 cm: the name across the shoulders, the number under it) */
  for(let j=0;j<=nv;j++){ const y=y0+(y1-y0)*j/nv, t=torsoAt(y), sk=skinY(y,SK_TORSO);
    for(let i=0;i<=nu;i++){ const z=-w+2*w*i/nu, e=Math.sqrt(Math.max(0.02,1-(z/t.rz)*(z/t.rz))); const x=t.cx-t.rx*e-0.007;
      const p=g.P; g.vert([x,y,z],K1,[sk[0],sk[1],1-sk[2],sk[2]],[2,0,0]); g.UV=g.UV||[]; g.UV.push(i/nu,j/nv); } }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=P0+j*(nu+1)+i, b=a+1, c=a+(nu+1), d=c+1; g.I.push(a,b,c,b,d,c); }
  /* the faces point back (-x) */
  { const P=g.P, a=g.I[0]*3, b=g.I[1]*3, c=g.I[2]*3, nx=(P[b+1]-P[a+1])*(P[c+2]-P[a+2])-(P[b+2]-P[a+2])*(P[c+1]-P[a+1]); if(nx>0) for(let t=0;t<g.I.length;t+=3){ const s=g.I[t+1]; g.I[t+1]=g.I[t+2]; g.I[t+2]=s; } }
}

/* ---------------- team E7: THE SCULPTED SKIN ----------------
   jersey, sleeves, trousers and boots as ONE baked mesh (offline: a signed-distance sculpture in the riding pose, ring grids shrink-wrapped onto it, inverse-skinned to the rest pose; r3d-rider-skin.js).
   Decoded once per level (0 near, 1 near on the Fire TV, 2 the far pack) and copied into the builder: the vertex's rest position, its own normal, bones and weights, colour slot, flutter, mud and part. */
const SKIN_CACHE=[];
function skinDecode(l){
  if(SKIN_CACHE[l]) return SKIN_CACHE[l];
  if(!SKIN_CACHE.raw){ const bin=atob(SKIN_B64), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); SKIN_CACHE.raw=u; }
  const u=SKIN_CACHE.raw, dv=new DataView(u.buffer); let o=0;
  for(let q=0;q<l;q++){ const n=SKIN_META[q][0], t=SKIN_META[q][1]; o+=n*6+n*3+n+n*3+n*4+t*6; }
  const n=SKIN_META[l][0], t=SKIN_META[l][1], r={n:n,P:new Float32Array(n*3),N:new Float32Array(n*3),col:new Float32Array(n),sk:u.subarray(0,0),fx:null,I:new Uint16Array(t*3)};
  for(let i=0;i<n*3;i++) r.P[i]=dv.getInt16(o+i*2,true)/20000; o+=n*6;
  for(let i=0;i<n*3;i++) r.N[i]=dv.getInt8(o+i)/127; o+=n*3;
  for(let i=0;i<n;i++) r.col[i]=u[o+i]/255; o+=n;
  r.sk=u.slice(o,o+n*3); o+=n*3; r.fx=u.slice(o,o+n*4); o+=n*4;
  for(let i=0;i<t*3;i++) r.I[i]=dv.getUint16(o+i*2,true);
  return (SKIN_CACHE[l]=r);
}
/* the sleeve on the sculpted arm, metres along its own normal by the height y in the rest pose: 14 to 15 cm across at the biceps and 14 at the forearm as a racer's jersey is (the sculpture alone: 12 to 13); its first ring goes under the jersey's shoulder and its last one into the glove's cuff (both lay ON the other surface: a ragged seam) */
function sleeveFit(y,l){ const e=(c,w)=>Math.exp(-(y-c)*(y-c)/(w*w)); let d=0.0095*e(0.315,0.075)+0.003*e(0.10,0.07); if(l<2&&y>0.462) d-=0.011*sstp(0.462,0.485,y); if(y<0.0) d-=0.0075*sstp(0.0,-0.03,y); return d; }
/* the shirt's hem hangs OVER the seat (it cut through the buttocks: a torn edge): every vertex of its last rows goes out, level, until it lies this far off the trousers; the very last row turns under */
function hemFit(x,y,z){ if(y<0.045) y=y>0?y*0.62+0.017*sstp(0,0.045,y):y*0.62; const r=Math.hypot(x+0.01,z)||1, ux=(x+0.01)/r, uz=z/r, want=y<-0.024?0.002:mixn(0.004,0.011,sstp(0.070,0.0,y)); for(let i=0;i<8;i++){ const d=offSeat(x,y,z); if(d>=want) break; x+=ux*(want-d); z+=uz*(want-d); } return [x,y,z]; }
const mixn=(a,b,t)=>a+(b-a)*t;
function addSkin(g,l,keep){   /* keep: the outfit parts taken from the skin (PART.*); all of them when it is left out */
  const S=skinDecode(l), at=new Int32Array(S.n).fill(-1); g.NO=g.NO||[];
  for(let i=0;i<S.n;i++){ const part=S.fx[i*4+3], c=S.col[i]; if(keep&&keep.indexOf(part)<0) continue; g.part=part;
    let col=[c,c,c];
    if(part===PART.BOOT){ const b=COL.boot; col=[b[0]*c,b[1]*c,b[2]*c]; }
    const w=S.sk[i*3+2]/255, nx=S.N[i*3], ny=S.N[i*3+1], nz=S.N[i*3+2], nl=Math.hypot(nx,ny,nz)||1;
    const d=part===PART.SLEEVE?sleeveFit(S.P[i*3+1],l):0;
    let px=S.P[i*3]+nx/nl*d, py=S.P[i*3+1]+ny/nl*d, pz=S.P[i*3+2]+nz/nl*d; if(part===PART.JERSEY){ const wa=Math.exp(-(py-0.13)*(py-0.13)/0.0081); pz*=1-0.085*wa; if(px<0) px*=1-0.05*wa; } const hem=part===PART.JERSEY&&py<0.075;
    if(hem){ const q=hemFit(px,py,pz); px=q[0]; py=q[1]; pz=q[2]; }
    const e=part===PART.SLEEVE?elbowFit(px,py,pz,S.sk[i*3],S.sk[i*3+1],w,pz<0?BN.UAL:BN.UAR,pz<0?BN.FAL:BN.FAR):null; if(e){ px=e[0]; py=e[1]; pz=e[2]; }   /* (r3d-rider-elbow.js: the rings at the elbow share its bend) */
    const id=g.vert([px,py,pz],col,e?[e[3],e[4],1-e[5],e[5]]:[S.sk[i*3],S.sk[i*3+1],1-w,w],[S.fx[i*4],S.fx[i*4+1]/127,S.fx[i*4+2]/255]);
    if(part===PART.JERSEY&&l<2&&px>-0.03&&py<0.09&&Math.abs(pz)>0.012){ const o=overThigh([px,py,pz],0.008+0.05*Math.max(0,py)); if(Math.abs(o[0])+Math.abs(o[1])+Math.abs(o[2])>0.001){ g.G=g.G||[]; g.G.push([id,[o[0],o[1],o[2],2]]); const j=id*4; g.K[j]=0; g.K[j+1]=pz<0?BN.THL:BN.THR; g.K[j+2]=0.998; g.K[j+3]=0.002; } }
    at[i]=id; if(!hem) g.NO.push([id,nx/nl,ny/nl,nz/nl]); }
  for(let k=0;k<S.I.length;k+=3){ const a=at[S.I[k]], b=at[S.I[k+1]], c=at[S.I[k+2]]; if(a>=0&&b>=0&&c>=0) g.I.push(a,b,c); }
}

/* ---------------- the whole rider ---------------- */
/* detail 1: the near rider (own helmet mesh, buckles, folds); 0: the far pack (one mesh, thin rings). Returns the geometries and the triangle counts */
/* lite (milestone 2): the near rider of the FIRE TV tier / Reduce effects: the same shapes with fewer segments (about 3,900 triangles, the old near rider's cost) */
export function buildRider(detail,lite){
  const hi=detail>0, seg=hi?(lite?10:20):7, lo=!hi, body=new GB(), ls=hi?(lite?7:12):6;   /* (brief 99 fix 1: the thin rider is still round, 8 sides on the torso, 6 on the arms, 7 on the legs, a 14 x 7 helmet shell, about 1,150 triangles; the Fire TV full rider 10 sides, 7 on the limbs, a 16 x 8 helmet, a 6 x 5 number patch: about 3,200 [was 1,500 / 4,100]) */
  LITE=!!lite&&hi;
  addSkin(body,hi?(lite?1:0):2,[PART.JERSEY,PART.SLEEVE]); addTrousers(body,hi?(lite?1:0):2); addLeg(body,-1,hi?ls:7,lo); addLeg(body,1,hi?ls:7,lo); addNeckBrace(body,seg,lo); if(hi) addFace(body); addHand(body,-1,hi?(lite?1:2):0,HX); addHand(body,1,hi?(lite?1:2):0,HX);   /* (team E7: the sculpted skin replaces the lofted torso and sleeves (v133: shoulders, chest, back and arms of a real man, 13 to 15 cm of sleeve at the biceps; the CEO, 2026-12-27: "the arms ... look too skinny, too small"); the trousers and boots stay the lofted ones until the skin's knees are right standing up) */
  let helmet=null;
  if(hi){ const h=new GB(); addHelmet(h,true); helmet=h.geometry(); } else addHelmet(body,false);
  const gb=body.geometry();
  const b=new GB(); addBack(b,hi); LITE=false; const back=b.geometry(); back.setAttribute("uv",new THREE.BufferAttribute(new Float32Array(b.UV),2));
  return {body:gb,helmet:helmet,back:back,tris:{body:gb.index.count/3,helmet:helmet?helmet.index.count/3:0,back:back.index.count/3}};
}
