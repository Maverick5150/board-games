/* MOTOCROSS WAR 3D - THE HANDS OF THE PEOPLE BESIDE THE TRACK, NEAR THE LENS (2026-12-28; the owner: "look at the fucking hands. The hands need work. Everybody's hands needs work.
   They look like pieces of paper. It's ridiculous"). View only: nothing here touches the race.
   On the better screens (high, ultra) everyone of the crew within 12 m of the lens has a real hand instead of the figure's mitt (r3d-crew-shape.js, zone 16): the riders' hand (r3d-hand.js addHand:
   the palm, the thumb with its ball and the web of skin to the first finger, four fingers of three joints each, bent in the vertex shader by r3d-hand.js's own HAND_VS from fourteen numbers a hand),
   made bare: the glove's cuff becomes a wrist that goes up into the sleeve, the fingers and the palm a little slimmer than a glove's, his own skin with a paler palm (or his work glove if he wears
   one). Every hand is bent round what it holds (the flag's pole, the rake's or the shovel's handle, the camera's grip and the long lens under it, the phone), lies on his hip, rests on the other
   arm, claps, points, waves, or hangs in a natural curl when it holds nothing; the wrist turns as the hold wants it, every change eased (0.14 s).
   ONE more draw call (an instanced mesh on the crew's own instance buffers: r3d-crew.js writes the near men first), only while somebody is that near; their mitts are left out of the crew's draw
   (r3d-crew-body.js MX_HANDS). The Fire TV and "balanced" draw exactly as before. Nothing allocated per frame. ES module (three.js r160).
   crewHands(BUF, max, NH) -> {mesh, max, pose(row, p, dt, turn), commit(k), tris}; BUF: the crew's instance attributes (iP, iL, iT, iR, iQ, iC, iD, iG), NH: the crew material's uNearH */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {addHand,HAND_VS,HP,NP,thumbQ,FG,TH,SPH,CPH,rest} from "./r3d-hand.js";
import {CREW_INST,CREW_FN} from "./r3d-crew-body.js";
import {lambertPeople} from "./r3d-people-light.js";
import {eyesPose} from "./r3d-crew-face.js";   /* (the eyes of the same near men: r3d-crew-face.js) */
const THREE=THREE_NS, PI=Math.PI, sst=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };

/* ---------------- where the hand sits on the crew's arm ----------------
   The rider's hand is built in the rider's rest pose about his right wrist (r3d-hand.js: WY, WZ; A along the hand, R to the thumb's side, D out of its back). On the crew's figure (facing +x, +z his right)
   the right hand hangs from the sleeve's cuff (y 0.892, r3d-crew-shape.js): A down, R (the thumb) forward, D out to his right, and turned by RO about the upright (the palm to the back of the thigh, as the
   mitt was); CW its wrist joint, HSC its size against the rider's gloved hand (17.5 cm from the wrist's crease to the middle finger's tip; a woman's 10 % less: r3d-crew-body.js shapeP).
   The left hand is the mirror image (z -> -z) of the right one in every step. A wrist turn q (a quaternion, about CW, after RO) turns the hand as its hold wants it. */
const WY=-0.07, WZ=0.215;
export const CW=[0.007,0.900,0.193], HSC=0.95, RO=0.50;
/* a point of the rider's right hand (rest pose) -> the hand's own (A, R, D) */
export function handOf(x,y,z,o){ const dy=y-WY; o[0]=SPH*x-CPH*dy; o[1]=WZ-z; o[2]=CPH*x+SPH*dy; return o; }
const cR=Math.cos(RO), sR=Math.sin(RO);
/* (A, R, D) -> the crew's rest frame before the wrist's turn: K3 (on the rider's rest point), kb */
const K3=[sR*CPH,sR*SPH,-cR, -SPH,CPH,0, cR*CPH,cR*SPH,sR], KB=[cR*WZ-sR*SPH*WY,-CPH*WY,-sR*WZ-cR*SPH*WY];
/* a point (A, R, D) of a right hand turned by q at the wrist -> the crew's rest frame (the fitting and the tests) */
export function placeHand(A,R,D,q,o){ const x0=R*cR+D*sR, y0=-A, z0=-R*sR+D*cR; qRot(q,x0,y0,z0,o); o[0]=CW[0]+HSC*o[0]; o[1]=CW[1]+HSC*o[1]; o[2]=CW[2]+HSC*o[2]; return o; }
function qRot(q,x,y,z,o){ const qx=q[0], qy=q[1], qz=q[2], qw=q[3], tx=2*(qy*z-qz*y), ty=2*(qz*x-qx*z), tz=2*(qx*y-qy*x);
  o[0]=x+qw*tx+qy*tz-qz*ty; o[1]=y+qw*ty+qz*tx-qx*tz; o[2]=z+qw*tz+qx*ty-qy*tx; return o; }
export function qMul(a,b,o){ const x=a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], y=a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], z=a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], w=a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]; o=o||[0,0,0,1]; o[0]=x; o[1]=y; o[2]=z; o[3]=w; return o; }
export function qAxis(x,y,z,a){ const l=Math.hypot(x,y,z)||1, s=Math.sin(a/2)/l; return [x*s,y*s,z*s,Math.cos(a/2)]; }
/* turned about x by a, then about z by b, then about y by c (as the crew's shader turned the mitt at the camera) */
export function qXZY(a,b,c){ return qMul(qAxis(0,1,0,c),qMul(qAxis(0,0,1,b),qAxis(1,0,0,a))); }

/* ---------------- the hand's shape: the riders' (r3d-hand.js addHand, the near rider's detail), made bare ---------------- */
export function crewHandMesh(){
  const g={n:0,P:[],C:[],I:[],G:[],part:0,vert(p,col){ this.P.push(p[0],p[1],p[2]); this.C.push(col[0],col[1],col[2]); return this.n++; }}, X={BN:{FAL:0,FAR:1,HAL:2,HAR:3},PART:{GLOVE:0}};
  addHand(g,-1,2,X); addHand(g,1,2,X);
  const n=g.n, P=g.P, C=g.C, F=new Float32Array(n*4), q=[0,0,0];
  for(const t of g.G){ const id=t[0], f=t[1]; F[id*4]=f[0]; F[id*4+1]=f[1]; F[id*4+2]=f[2]; F[id*4+3]=f[3]; }
  for(let v=0;v<n;v++){ const sd=P[v*3+2]<0?-1:1; handOf(P[v*3],P[v*3+1],P[v*3+2]*sd,q); let A=q[0], R=q[1], D=q[2];
    if(F[v*4+3]>2.5){ /* a finger or the thumb: slimmer about its own line than in a glove (the thumb's ball keeps more of its flesh) */
      const f=F[v*4]|0, s=F[v*4+1]; let a, r, d, e, w, kw, kt;   /* (the finger's axis point, its way along, its width's way; a bare finger 5 % narrower than the glove's, 15 % thinner: they lie together) */
      if(f>0){ const G=FG[f-1], L=G[4]+G[5]+G[6], c=Math.cos(G[3]), n=Math.sin(G[3]); a=G[0]+c*s; r=G[1]+n*s; d=G[2]-0.0006*sst(0,L,s); e=[c,n,0]; w=[-n,c,0]; kw=0.95; kt=0.85; }
      else { const b=1-sst(0.020,0.044,s), T=TH; a=T.T0[0]+T.t1[0]*s+T.t2[0]*0.003*b; r=T.T0[1]+T.t1[1]*s+T.t2[1]*0.003*b; d=T.T0[2]+T.t1[2]*s+T.t2[2]*0.003*b; e=T.t1; w=T.tk; kw=0.95; kt=0.86+0.08*b; }
      const oa=A-a, or=R-r, od=D-d, ue=oa*e[0]+or*e[1]+od*e[2], uw=oa*w[0]+or*w[1]+od*w[2], ut=[oa-ue*e[0]-uw*w[0],or-ue*e[1]-uw*w[1],od-ue*e[2]-uw*w[2]];
      A=a+ue*e[0]+uw*kw*w[0]+ut[0]*kt; R=r+ue*e[1]+uw*kw*w[1]+ut[1]*kt; D=d+ue*e[2]+uw*kw*w[2]+ut[2]*kt; }
    else if(C[v*3+2]>0.5){ /* the glove's cuff (three rings up the forearm): a wrist 5.5 cm across and 3.9 cm thick that goes up into the sleeve */
      const h=-CPH*A+SPH*D, t=SPH*A+CPH*D, i=h>0.045?0:h>0.02?1:2, cx=[0.002,0.001,0][i], W=[0.0452,0.0428,0.0390][i], T=[0.0468,0.0430,0.0362][i], w2=[0.0262,0.0268,0.0278][i], t2=[0.0190,0.0192,0.0198][i], tt=cx+(t-cx)*t2/T;
      A=-CPH*h+SPH*tt; R=R*w2/W; D=SPH*h+CPH*tt; C[v*3]=0.92; C[v*3+2]=0; F[v*4+3]=-1-(1-sst(0.004,0.040,h)); }   /* (how much it turns with the hand: none up in the sleeve; it stood out of the cuff as a pale wedge when the wrist bent) */
    else if(A<0.016){ A=0.006+(A-0.006)*0.85; R*=0.80; D*=0.82; }   /* (the wrist's crease) */
    else { D*=0.88; R*=0.97; }   /* (the palm thinner than a padded glove, a little narrower) */
    const r=rest(A,R,D,sd); if(F[v*4+3]<-0.5){ const h=r[1]-WY; r[0]-=SPH*h; r[1]=WY+CPH*h; }   /* (the stub stands straight up the crew's forearm, not on the rider's line: it came out through the sleeve) */
    P[v*3]=r[0]; P[v*3+1]=r[1]; P[v*3+2]=r[2]; }
  /* smooth normals (each ring's vertices are its own: no seams) */
  const N=new Float32Array(n*3), I=g.I;
  for(let t=0;t<I.length;t+=3){ const a=I[t]*3, b=I[t+1]*3, c=I[t+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    for(const k of [a,b,c]){ N[k]+=nx; N[k+1]+=ny; N[k+2]+=nz; } }
  for(let v=0;v<n;v++){ const l=Math.hypot(N[v*3],N[v*3+1],N[v*3+2])||1; N[v*3]/=l; N[v*3+1]/=l; N[v*3+2]/=l; }
  return {P:new Float32Array(P),N,C:new Float32Array(C),F,I:I.slice(),verts:n,tris:I.length/3}; }

/* ---------------- what a hand does: its fourteen numbers (r3d-hand.js HP: degrees here) and the wrist's turn ---------------- */
const D2R=PI/180, deg=a=>a.map(x=>x*D2R);
export const PZ={
  REST: deg([18,24, 24,30, 30,36, 36,42, -2,  22,30,6, 14,18]),   /* hanging: the fingers together, more curled from the first to the little, the thumb along the first finger */
  FIST:HP.FIST, FLAT:HP.FLAT, OPEN:HP.OPEN, POINT:HP.POINT, CUP:HP.CUP, GRIP:HP.GRIP, WAIST:HP.WAIST,
  POLE: deg([50,84, 76,82, 90,76, 94,54, 0,  38.5,26.5,-46.3, 31.5,80]),   /* round the flag's pole or a tool's handle (2.6 cm, across the palm from the heel under the little finger to the first finger's root): fitted, every finger's pad on it, none in deeper than 1 mm, the thumb over the first two */
  CAMR: deg([70,0, 68,0, 66,2, 52,66, 4,  3,-10,-5, 30,54]),         /* the camera at his eye: the palm on its right side, the fingers over its top (the first on the button), the thumb under it */
  CAML: deg([46,30, 46,34, 40,32, 26,24, 4,  -5,-10,-10, 14,46]),     /* under the long lens, the palm up, the fingers round its side */
  CAMH: deg([60,74, 66,8, 50,2, 52,0, 4,  40,14,3.1, 22,38.5]),       /* carrying it by its side, the lens down before him */
  PHONE:deg([88,92, 88,92, 90,94, 22,98, 4,  22,22,10, 0,0]),         /* the phone across the palm, the fingers round its far edge */
  /* (2026-12-28: CAMR, CAML, CAMH, PHONE and POLE fitted on this hand and the crew's own camera, lens, phone and pole: the palm and every finger's pad on it, nothing in deeper than 1.2 mm, the thumb 3.3 at most) */
  FOLD: deg([34,46, 38,50, 42,54, 46,56, 2,  20,12,6, 16,20]),       /* round the other arm */
  RUN:  deg([55,62, 60,66, 64,70, 68,72, 0,  20,32,10, 30,30]),      /* a loose fist, running */
  CLAP: deg([6,8, 6,8, 8,10, 10,12, 4,  10,4,0, 6,6]) };
/* the wrist's turns (quaternions, the right hand: the left is its mirror image); DEF: as the hand hangs */
/* POLE: the hand 35 degrees toward the little finger, the palm turned 45 degrees to the front (the flag's end of the pole 33 degrees off the forearm's line, forward and out: never across his face); RAKE: 39.5 and 28.5 (the rake's handle as it leans) */
export const WQ={DEF:[0,0,0,1], CAMR:[-0.1051,-0.0193,-0.2800,0.9540], CAML:[0.0732,-0.9508,-0.2530,0.1632], POLE:[0.0424,-0.5706,-0.2977,0.7642], RAKE:[-0.0840,-0.2317,-0.3273,0.9122], CAMH:[-0.1051,-0.0193,-0.2800,0.9540], PHONE:[0,-0.70711,0,0.70711],
  CLAP:[-0.2367,0.2367,0.3956,0.8553]};   /* (CLAP: the palms face each other where the hands meet before his chest, the fingers forward and up: r3d-crew-acts.js ac 2) */
/* the photographer's arms while he shoots, on the better screens (r3d-crew.js): fitted with the hands above, the right wrist off the camera's side, the left forearm under the lens (aP aA aE aT, the right then the left) */
export const SHOOT_HI=[1.6338,0.015,1.95,0.4113, 1.3138,-0.2878,1.40,0.425];
/* the line through the fist (the hand's frame: 6.6 cm from the wrist's crease, 2.66 cm under the palm's middle, 22 degrees across) in the crew's rest frame: G its middle, U its way out past the thumb */
const GA=0.066, GD=-0.0266, GW=22*D2R;
function lineOf(q){ const G=placeHand(GA,0,GD,q,[0,0,0]), u=[Math.sin(GW),Math.cos(GW),0], o=[0,0,0]; qRot(q,u[1]*cR+u[2]*sR,-u[0],-u[1]*sR+u[2]*cR,o); return {G,U:o}; }
/* what the crew's shader and r3d-crew.js need of the grips (r3d-crew-body.js crewMat, poleRest): the flag's pole moved onto that line (turned about its old place in the fist, H0), the rake's handle moved across onto it (it keeps its lean) */
export const GRIP=(()=>{ const P=lineOf(WQ.POLE), K=lineOf(WQ.RAKE), H0=[0,0.80,0.19], a=[0,-1,0], b=P.U, ax=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sn=Math.hypot(ax[0],ax[1],ax[2]), cs=a[0]*b[0]+a[1]*b[1]+a[2]*b[2], k=ax.map(x=>x/(sn||1));
  const Kx=[[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]], R=[[1,0,0],[0,1,0],[0,0,1]];
  for(let i=0;i<3;i++) for(let j=0;j<3;j++){ let k2=0; for(let m=0;m<3;m++) k2+=Kx[i][m]*Kx[m][j]; R[i][j]+=sn*Kx[i][j]+(1-cs)*k2; }
  const g=[0,0.82,0.19], ru=[Math.sin(0.5),-Math.cos(0.5),0], dv=[K.G[0]-g[0],K.G[1]-g[1],K.G[2]-g[2]], al=dv[0]*ru[0]+dv[1]*ru[1]+dv[2]*ru[2], RD=[dv[0]-al*ru[0],dv[1]-al*ru[1],dv[2]-al*ru[2]];
  const v3=v=>"vec3("+v.map(x=>(+x).toFixed(5)).join(",")+")";
  const m3=M=>"mat3("+[0,1,2].map(c=>[0,1,2].map(r=>M[r][c].toFixed(5)).join(",")).join(",")+")";
  /* the camera between the shots: from where it is at his eye to where it hangs in his right hand (the hand as on its side at the eye, the camera turned in the palm till the lens points down before him: fitted, rows) */
  const CM=[[0.28303,0.958,0.04612],[-0.90633,0.28288,-0.31392],[-0.31378,0.04704,0.94833]], CT=[-1.7214,0.5722,0.0935];
  /* the phone: turned a quarter about its screen's way (it lies across the palm) and moved into the palm (PHONE, WQ.PHONE) */
  const kp=[0.87758,0,-0.47943], PH=[[kp[0]*kp[0],kp[0]*kp[1]-kp[2],kp[0]*kp[2]+kp[1]],[kp[1]*kp[0]+kp[2],kp[1]*kp[1],kp[1]*kp[2]-kp[0]],[kp[2]*kp[0]-kp[1],kp[2]*kp[1]+kp[0],kp[2]*kp[2]]];
  return {PG:P.G,PU:P.U,PR:R,H0,RD,defs:{MX_HANDS:"",MXH_PG:v3(P.G),MXH_PR:m3(R),MXH_RD:v3(RD),MXH_CM:m3(CM),MXH_CT:v3(CT),MXH_QM:m3(PH),MXH_QO:v3([0.0121,0.7125,0.18665]),MXH_QC:v3([0.0228,0.8430,0.1843])}}; })();
/* a point of the flag's pole as the crew's shader has it on the better screens (r3d-crew-body.js poleRest): y along the old pole, w how far it is tilted (fTilt) */
export function poleHi(y,w,o){ const P=GRIP.PG, R=GRIP.PR, d=y-0.80; let x=R[0][1]*d, yy=R[1][1]*d, z=R[2][1]*d;
  if(w>0){ const a=0.72*w, c=Math.cos(a), s=Math.sin(a), x1=c*x-s*yy, y1=s*x+c*yy, b=-0.34*w, cb=Math.cos(b), sb=Math.sin(b); x=x1; yy=cb*y1-sb*z; z=sb*y1+cb*z; }
  o[0]=P[0]+x; o[1]=P[1]+yy; o[2]=P[2]+z; return o; }
/* the kinds of hands: [pose, wrist] */
const K={REST:0,POLE:1,CAMH:2,CAMR:3,CAML:4,PHONE:5,FOLD:6,HIP:7,BACK:8,POCKET:9,OPEN:10,POINT:11,THIGH:12,GRIP:13,RUN:14,FLAT:15,CUP:16,CLAP:17,RAKE:18};
export const HK=K;
const KT=[["REST","DEF"],["POLE","POLE"],["CAMH","CAMH"],["CAMR","CAMR"],["CAML","CAML"],["PHONE","PHONE"],["FOLD","DEF"],["FIST","DEF"],["CUP","DEF"],["FLAT","DEF"],["OPEN","DEF"],["POINT","DEF"],["FLAT","DEF"],["GRIP","DEF"],["RUN","DEF"],["FLAT","DEF"],["CUP","DEF"],["CLAP","CLAP"],["POLE","RAKE"]]
  .map(k=>({p:PZ[k[0]],q:WQ[k[1]]}));
/* the arm as it stands (r3d-crew.js: the six ways to stand about, the cards' arms) */
function armKind(P,A,E,T){ if(T>1.9) return K.BACK; if(T>1.15&&E>1.45) return A>0.6?K.HIP:K.FOLD; if(T>0.3&&T<0.7&&E<0.7&&P<0.06) return K.POCKET; return K.REST; }
/* both hands of p: what the arms do (r3d-crew.js live(): p.hx, the hint of what he does now), what the right hand holds wins */
/* hx: 1 open (waves them in, holds them back), 2 claps, 3 grips (a bike's bars), 4 points, 5 talks with one hand, 6 on the thighs, 7 films with the phone, 8 reads it, 9 the left up, 10 pushes, 11 holds a man flat, 12 and 15 an arm round a man, the other at his arm, 13 the starter's board, 14 holds a man's arm, 16 looks at his watch, 17 scratches his head */
const HX=[null,[K.OPEN,K.OPEN],[K.CLAP,K.CLAP],[K.GRIP,K.GRIP],[-1,K.POINT],[-1,K.OPEN],[K.THIGH,K.THIGH],[-1,K.PHONE],[K.REST,K.PHONE],[K.OPEN,-1],[K.FLAT,K.FLAT],[K.FLAT,K.FLAT],[K.CUP,K.FLAT],[K.GRIP,-1],[K.CUP,K.CUP],[K.FLAT,K.CUP],[K.REST,-1],[-1,K.CUP]];
export function kindsOf(p,o){ const it=p.help===1?0:p.item|0, h=HX[p.hx|0];
  let L=armKind(p.bP,p.bA,p.bE,p.bT), R=armKind(p.aP,p.aA,p.aE,p.aT); if(p.v>0.4) L=R=p.v>2.5?K.RUN:K.REST;
  if(h){ if(h[0]>=0) L=h[0]; if(h[1]>=0) R=h[1]; }
  if(it>0.5&&it<9.5) R=K.POLE; else if(it===12||it===13) R=K.RAKE; else if(it===10) R=K.CAMH; else if(it===14) R=K.PHONE;
  o[0]=L; o[1]=R; return o; }

/* ---------------- the shader: the riders' fingers (HAND_VS), the hand onto the crew's forearm (a 3 x 4 a hand from the texture), then the crew's own joints (r3d-crew-body.js) ---------------- */
const W=14;   /* texels a row: 0 .. 7 the fingers of both hands (r3d-hand.js), 8 .. 10 the left hand's place, 11 .. 13 the right's */
/* the hand as it hangs, no turn of the wrist (the 3 x 4 for the stub in the sleeve) */
const M0=[0,1,2].map(r=>"vec4("+[HSC*K3[r*3],HSC*K3[r*3+1],HSC*K3[r*3+2],CW[r]+HSC*KB[r]].map(x=>x.toFixed(5)).join(",")+")");
const VS=`attribute vec4 aFing; vec4 aInstA;
${CREW_INST}
${CREW_FN}
${HAND_VS}
vec3 chP; vec3 chN;
void crewHand(){ aInstA=vec4(float(gl_InstanceID),0.0,0.0,0.0); vec3 p=position, n=normal; float sg=position.z<0.0?-1.0:1.0;
  if(aFing.w>2.5) mxHand(p,n);
  int row=gl_InstanceID, b=sg<0.0?8:11; vec4 m0=texelFetch(uHands,ivec2(b,row),0), m1=texelFetch(uHands,ivec2(b+1,row),0), m2=texelFetch(uHands,ivec2(b+2,row),0), q=vec4(p.x,p.y,p.z*sg,1.0); vec3 m=vec3(n.x,n.y,n.z*sg);
  if(aFing.w<-0.5){ float w=-1.0-aFing.w; m0=mix(${M0[0]},m0,w); m1=mix(${M0[1]},m1,w); m2=mix(${M0[2]},m2,w); }   /* (the wrist up in the sleeve stays on the forearm's line) */
  p=vec3(dot(m0,q),dot(m1,q),dot(m2,q)); n=vec3(dot(m0.xyz,m),dot(m1.xyz,m),dot(m2.xyz,m)); p.z*=sg; n.z*=sg; n=normalize(n+vec3(0.0,1e-6,0.0));
  float fc=mod(floor(iG.x+0.5),16.0), j=sg<0.0?4.0:6.0; vec4 B=bodyOf(fc);
  p=shapeP(p,16.0,j,B); p=chainJ(p,j,1.0,0.0); n=chainJ(n,j,0.0,0.0);
  vec2 bs=buildOf(iD.y,B.w); p.xz*=bs.x; p.y*=bs.y*tallOf(fc);
  p.xz=cr2(p.xz,iP.w); n.xz=cr2(n.xz,iP.w); chP=p+iP.xyz; chN=n; }
`;
/* the skin: his own (the crew's sheet colours), the palm paler and warmer, the deep places between the fingers in shade (the vertex colour: r how open, g the back 1 .. the palm 0); his work glove if he wears one */
const VC=`{ float lf=floor(iG.x+0.5), lt=floor(iG.y+0.5), face=mod(lf,16.0), glv=mod(floor(lt/64.0),2.0); vec3 sk=skA(skinOf(face)), bk=glv>0.5?vec3(0.060,0.050,0.040):sk, pm=glv>0.5?vec3(0.034,0.030,0.026):min(sk*vec3(1.30,1.20,1.16),vec3(1.0));
  vColor=mix(pm,bk,smoothstep(0.28,0.66,color.g))*color.r; }`;

export function crewHands(BUF,max,NH,EY){
  const M=crewHandMesh(), geo=new THREE.InstancedBufferGeometry(), AT=["iP","iL","iT","iR","iQ","iC","iD","iG"], MAXK=max||24;
  geo.setAttribute("position",new THREE.BufferAttribute(M.P,3)); geo.setAttribute("normal",new THREE.BufferAttribute(M.N,3)); geo.setAttribute("color",new THREE.BufferAttribute(M.C,3)); geo.setAttribute("aFing",new THREE.BufferAttribute(M.F,4)); geo.setIndex(M.I);
  AT.forEach((k,i)=>geo.setAttribute(k,BUF[i])); geo.instanceCount=0;
  const data=new Float32Array(W*4*MAXK), tex=new THREE.DataTexture(data,W,MAXK,THREE.RGBAFormat,THREE.FloatType); tex.minFilter=tex.magFilter=THREE.NearestFilter; tex.generateMipmaps=false; tex.needsUpdate=true;
  const mat=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true});
  mat.onBeforeCompile=sh=>{ sh.uniforms.uHands={value:tex};
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+VS).replace("#include <beginnormal_vertex>","crewHand();\nvec3 objectNormal=chN;").replace("#include <begin_vertex>","vec3 transformed=chP;").replace("#include <color_vertex>","#include <color_vertex>\n"+VC);
    sh.fragmentShader=sh.fragmentShader.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n{ vec3 vv=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float rim=pow(1.0-clamp(abs(dot(normal,vv)),0.0,1.0),3.0)*(0.35+0.65*clamp(dot(normal,up)+0.3,0.0,1.0)); totalEmissiveRadiance+=vec3(0.060,0.061,0.064)*rim; }");   /* (the crew's thin rim of light on the edges that face up) */
    lambertPeople(sh); };
  mat.customProgramCacheKey=()=>"mx-crew-hands1";
  const mesh=new THREE.Mesh(geo,mat); mesh.name="mx-crew-hands"; mesh.frustumCulled=false; mesh.visible=false;
  /* per man (made once, the first time he comes near): the fourteen numbers of each hand as drawn, the wrists' turns as drawn, the frame he was last seen */
  const KK=[0,0], Q=[0,0,0,1], TQ=[0,0,0,1], CQ=[0,0,0,1], PP=new Float32Array(NP), G=new Float64Array(9);
  function ease(S,h,kd,k){ const o=h*NP, P=kd.p; for(let j=0;j<NP;j++) S.cur[o+j]+=(P[j]-S.cur[o+j])*k;
    const q=kd.q, b=h*4; let d=S.q[b]*q[0]+S.q[b+1]*q[1]+S.q[b+2]*q[2]+S.q[b+3]*q[3]; const sg=d<0?-1:1; let l=0;
    for(let j=0;j<4;j++){ S.q[b+j]+=(q[j]*sg-S.q[b+j])*k; l+=S.q[b+j]*S.q[b+j]; } l=1/(Math.sqrt(l)||1); for(let j=0;j<4;j++) S.q[b+j]*=l; }
  /* the camera: the right hand from its carry to its grip at the eye, the left under the lens, as far as the camera has come up (the crew's shader moves it by the same numbers: r3d-crew-body.js cg) */
  function camBlend(S,h,P1,q1,w,out,oq){ const o=h*NP; for(let j=0;j<NP;j++) out[j]=S.cur[o+j]+(P1[j]-S.cur[o+j])*w; const b=h*4; let d=0; for(let j=0;j<4;j++) d+=S.q[b+j]*q1[j]; const sg=d<0?-1:1; let l=0;
    for(let j=0;j<4;j++){ oq[j]=S.q[b+j]+(q1[j]*sg-S.q[b+j])*w; l+=oq[j]*oq[j]; } l=1/(Math.sqrt(l)||1); for(let j=0;j<4;j++) oq[j]*=l; }
  const TQ2=[0,0,0,1], TQ3=[0,0,0,1];
  function put(row,h,P,q,tw){ const d=data, t=row*W*4+h*16; if(tw>0){ qMul(qAxis(1,0,0,-0.34*tw),qAxis(0,0,1,0.72*tw),TQ3); qMul(TQ3,q,TQ2); q=TQ2; } for(let j=0;j<8;j++) d[t+j]=P[j]; d[t+8]=P[8]; d[t+9]=P[12]; d[t+10]=P[13]; d[t+11]=0; thumbQ(P[9],P[10],P[11],Q); d[t+12]=Q[0]; d[t+13]=Q[1]; d[t+14]=Q[2]; d[t+15]=Q[3];
    /* the 3 x 4: HSC * turn(q) * K3, CW + HSC * turn(q) * KB */
    const x=q[0], y=q[1], z=q[2], w=q[3]; G[0]=1-2*(y*y+z*z); G[1]=2*(x*y-w*z); G[2]=2*(x*z+w*y); G[3]=2*(x*y+w*z); G[4]=1-2*(x*x+z*z); G[5]=2*(y*z-w*x); G[6]=2*(x*z-w*y); G[7]=2*(y*z+w*x); G[8]=1-2*(x*x+y*y);
    const m=row*W*4+(h?11:8)*4; for(let r=0;r<3;r++){ for(let c=0;c<3;c++) d[m+r*4+c]=HSC*(G[r*3]*K3[c]+G[r*3+1]*K3[3+c]+G[r*3+2]*K3[6+c]); d[m+r*4+3]=CW[r]+HSC*(G[r*3]*KB[0]+G[r*3+1]*KB[1]+G[r*3+2]*KB[2]); }
    if(tw>0){ /* (turned about the pole's grip, not the wrist: the wrist's place turned by the tilt alone) */ qRot(TQ3,CW[0]-GRIP.PG[0],CW[1]-GRIP.PG[1],CW[2]-GRIP.PG[2],PV); for(let r=0;r<3;r++) d[m+r*4+3]+=GRIP.PG[r]+PV[r]-CW[r]; } }
  const PV=[0,0,0];
  function pose(row,p,dt,turn){ eyesPose(EY,row,p,dt); let S=p.HD; if(!S) S=p.HD={cur:new Float32Array(2*NP),q:new Float32Array([0,0,0,1,0,0,0,1]),t:-9};
    const k=S.t!==turn-1?1:Math.min(1,dt/0.14); S.t=turn; kindsOf(p,KK); ease(S,0,KT[KK[0]],k); ease(S,1,KT[KK[1]],k);
    const cg=(p.help===1?0:p.item|0)===10?Math.min(Math.max(0,Math.min(1,p.fl||0)),sst(0.70,0.85,p.aP)):0;
    if(cg>0){ camBlend(S,0,PZ.CAML,WQ.CAML,cg,PP,CQ); put(row,0,PP,CQ); camBlend(S,1,PZ.CAMR,WQ.CAMR,cg,PP,CQ); put(row,1,PP,CQ); }
    else { const it=p.help===1?0:p.item|0, tw=it>0.5&&it<9.5&&KK[1]===K.POLE?sst(1.6,2.3,Math.min(2.95,Math.max(0,p.aE))):0;   /* (a flag's pole tilted back and out in a fist folded up to the shoulder: r3d-crew-body.js fTilt) */
      for(let h=0;h<2;h++){ for(let j=0;j<NP;j++) PP[j]=S.cur[h*NP+j]; for(let j=0;j<4;j++) TQ[j]=S.q[h*4+j]; put(row,h,PP,TQ,h?tw:0); } } }
  function commit(k){ geo.instanceCount=k; mesh.visible=k>0; if(NH) NH.value=k; if(k) tex.needsUpdate=true; }
  return {mesh,max:MAXK,pose,commit,tris:M.tris}; }
