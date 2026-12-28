/* MOTOCROSS WAR 3D — THE HANDS (the CEO, 2026-12-28 04:42: "look at the hands ... Everybody's hands needs work. They look like pieces of paper"; "Everything on the body should be proportionate"). View only: nothing here touches the race.
   ONE GLOVE THAT IS A HAND, for every rider, built in the hand bone's own frame: a cuff with a strap over the jersey's end, a palm 10 cm long and 9 wide, 3 cm thick (4.5 over the ball of the thumb), a back with four soft knuckles under a padded panel,
   four fingers of three joints each (first 7.6 cm, middle 8.4, ring 7.9, little 6.2 from the web to the tip, 2.0 to 2.2 cm thick) and a thumb with its ball and the web of skin to the first finger. The palm is another colour than the back (the
   season's gear prints the back). EVERY POSE FROM THE SAME TRIANGLES: each finger vertex carries which finger it is and how far along it lies (the aFing attribute the levers used before: w = 3), the vertex shader bends the fingers at their joints
   by a few numbers per hand (how far each finger is closed at its knuckle and at its middle joint, the end joint follows, how far they spread, the thumb's turn across the palm, its root and its joints): grip, lever, relaxed, fist, flat on the
   body, holding, open, pointing, thumb up, pinching the goggles' film. The numbers live in a small float texture beside the bones (a rider a row, six texels: no draw call, no attribute more). Off the bars a hand has a WRIST OF ITS OWN: every
   pose says where the palm looks and the hand bends against the forearm (at most 60 degrees up or down, 25 sideways), and every change is eased (0.15 to 0.3 s). The pack keeps a mitten of 48 triangles that still has a thumb, a row of bent
   fingers and the lines between them.
   Coordinates of the hand: A along it (from the wrist joint to the fingers), R to the thumb's side, D out of its back (a right-handed frame); the RIGHT hand is built and the left one is its mirror image (z -> -z). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

/* ---------------- the hand's measures (m) ---------------- */
/* the hand's own axis is cocked to its back from the line wrist -> grip (r3d-rider-pose.js: the grip's middle lies LEN.HAND = 7.5 cm from the wrist along the bone): so the bar lies in the palm, 3.25 cm under the hand's middle plane, 2 cm short of the knuckles */
export const PHI=Math.asin(0.0325/0.075), SPH=Math.sin(PHI), CPH=Math.cos(PHI);
export const BAR={A:0.075*CPH,D:-0.0325,r:0.017};   /* the grip in the hand's frame (a bar along R) */
const WX=0, WY=-0.07, WZ=0.215;   /* the right wrist joint (r3d-rider-model.js REST[HAR]) */
/* a point of the hand (A, R, D) -> the rest pose (the left hand: sd = -1, the mirror image) */
export function rest(A,R,D,sd,o){ o=o||[0,0,0]; o[0]=WX+SPH*A+CPH*D; o[1]=WY-CPH*A+SPH*D; o[2]=sd*(WZ-R); return o; }
/* the fingers: knuckle (A, R, D), how far the finger is turned to the thumb's side (rad), the three bones (the last one with the glove's tip), its radius, its share of a spread */
export const FG=[
  [0.0850, 0.0312, 0.0010, 0.035, 0.044,0.026,0.021, 0.01075, 1.00],   /* first: 7.6 cm from the web to the tip */
  [0.0880, 0.0098, 0.0015, 0.000, 0.048,0.030,0.025, 0.01100, 0.25],   /* middle: 8.4 (the hand 19.5 from the wrist's crease to its tip, the palm 10.5) */
  [0.0855,-0.0118, 0.0010,-0.040, 0.046,0.028,0.0205,0.01050,-0.45],   /* ring: 7.9 */
  [0.0790,-0.0318,-0.0010,-0.100, 0.036,0.021,0.019, 0.00960,-1.00]];  /* little: 6.2 */
const nrm=v=>{ const l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; }, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* the thumb's way: a (A, R, D) direction from its angle in the palm's plane (al, from the first finger's line to its own side) and below it (be) */
export const tdir=(al,be)=>[Math.cos(be)*Math.cos(al),Math.cos(be)*Math.sin(al),-Math.sin(be)];
/* the thumb: its root (the saddle joint at the wrist: it turns the whole thumb, a quaternion a hand), its way at rest (35 degrees out in the palm's plane, 15 below it), the way its pad faces (the way it bends), its bones */
export const TH=(()=>{ const t1=tdir(35*Math.PI/180,15*Math.PI/180), g=[0,-0.6,-0.8], d=dot(g,t1), t2=nrm([g[0]-d*t1[0],g[1]-d*t1[1],g[2]-d*t1[2]]); return {T0:[0.0120,0.0205,-0.0105],t1:t1,t2:t2,tk:crs(t1,t2),Lm:0.046,Lp:0.032,Ld:0.029}; })();
export const HJ=0.006;   /* half the width of a joint's bend along the finger */

/* ---------------- the poses: 14 numbers a hand (degrees here, radians inside): first, middle, ring, little finger: [knuckle, middle joint] (the end joint bends 0.7 of the middle one), the spread,
   the thumb: its way in the palm's plane (al) and below it (be), its turn about itself (tw), its middle joint and its end joint ---------------- */
export const NP=14;
const D2R=Math.PI/180, deg=a=>a.map(x=>x*D2R);
export const HP={
  GRIP:  deg([75,64, 81,71, 76,69, 62,56, 0,  40,40,-60, 0,70]),     /* round the grip (3.4 cm), solved: every finger's pad within 2 mm of it, none sunk deeper than 1.5 mm; the thumb wrapped under it */
  LEVER: deg([23,55, 24,55, 76,69, 62,56, 0,  40,40,-60, 0,70]),     /* the right hand: the first and middle fingers over the brake lever 5.6 cm out, the last segment's pad on its far side (solved) */
  LEVERL:deg([24,40, 81,71, 76,69, 62,56, 0,  40,40,-60, 0,70]),     /* the left hand: the first finger over the clutch lever (it sits 7 mm lower) */
  RELAX: deg([14,20, 20,27, 27,33, 34,40, 3,  32,22,8, 14,16]),     /* hanging: softly bent, more from the first to the little finger, never straight, never alike */
  FIST:  deg([86,98, 88,100, 90,100, 92,98, 0,  6,40,30, 38,30]),
  FLAT:  deg([5,7, 4,7, 6,8, 9,9, 5,  30,6,0, 6,4]),                /* lying on the body: the fingers nearly straight, together, the thumb a little apart */
  OPEN:  deg([2,3, 2,3, 3,5, 5,6, 14,  48,4,0, 4,2]),                /* a wave, a flat hand out */
  POINT: deg([4,4, 86,98, 90,100, 92,98, 0,  6,40,30, 38,30]),
  THUMB: deg([86,98, 88,100, 90,100, 92,98, 0,  42,8,-20, 0,0]),     /* a thumb up */
  CUP:   deg([20,24, 18,24, 20,26, 24,28, 4,  28,22,10, 14,14]),     /* round a helmet, clapping */
  HOLD:  deg([52,58, 54,56, 56,54, 60,52, 0,  16,46,6, 18,24]),     /* round a bottle, a microphone, a pole (5 to 6 cm) */
  PINCH: deg([40,50, 56,68, 68,78, 74,82, 0,  14,40,20, 22,24])     /* the film's tab between the thumb and the first finger */
};
export const HKEY=Object.keys(HP);
/* the thumb root's turn (a quaternion in (A, R, D)) from al, be, tw: first about its own axis by tw, then the shortest swing from its rest way to the new one */
export function thumbQ(al,be,tw,o){ const t=TH.t1, d=tdir(al,be), c=Math.max(-1,Math.min(1,dot(t,d))), ax=crs(t,d), l=Math.hypot(ax[0],ax[1],ax[2]);
  let sx=0, sy=0, sz=0, sw=1; if(l>1e-6){ const h=Math.acos(c)/2, k=Math.sin(h)/l; sx=ax[0]*k; sy=ax[1]*k; sz=ax[2]*k; sw=Math.cos(h); }
  const h2=tw/2, k2=Math.sin(h2), tx=t[0]*k2, ty=t[1]*k2, tz=t[2]*k2, tw2=Math.cos(h2);
  let x=sw*tx+sx*tw2+sy*tz-sz*ty, y=sw*ty-sx*tz+sy*tw2+sz*tx, z=sw*tz+sx*ty-sy*tx+sz*tw2, w=sw*tw2-sx*tx-sy*ty-sz*tz; if(w<0){ x=-x; y=-y; z=-z; w=-w; }
  o=o||[0,0,0,1]; o[0]=x; o[1]=y; o[2]=z; o[3]=w; return o; }

/* ---------------- the shader: bend the fingers (the vertex shader of the near riders' body, r3d-riders.js) ---------------- */
/* uHands: four texels a hand, the left hand's first (r3d-hand.js handsCommit): [first knuckle, first middle, middle knuckle, middle middle], [ring.., little..], [spread, thumb middle, thumb end, -], [the thumb root's quaternion] */
const f5=x=>(+x).toFixed(5), v3s=v=>"vec3("+v.map(f5).join(",")+")";
export const HAND_VS=`
uniform highp sampler2D uHands;
vec3 mxHP; bool mxHD=false;
const vec4 MXH_M[4]=vec4[4](${FG.map(f=>"vec4("+[f[0],f[1],f[2],f[3]].map(f5).join(",")+")").join(",")});
const vec4 MXH_L[4]=vec4[4](${FG.map(f=>"vec4("+[f[4],f[5],f[8],0].map(f5).join(",")+")").join(",")});
vec2 mxHR(vec2 p,vec2 c,float a){ float cs=cos(a), sn=sin(a); p-=c; return c+vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs); }
void mxHand(inout vec3 p,inout vec3 n){
  float sg=p.z<0.0?-1.0:1.0; int row=int(aInstA.x+0.5), h=p.z<0.0?0:4;
  const vec3 ha=vec3(${f5(SPH)},${f5(-CPH)},0.0), hd=vec3(${f5(CPH)},${f5(SPH)},0.0), W0=vec3(${f5(WX)},${f5(WY)},${f5(WZ)});
  vec3 pc=vec3(p.x,p.y,p.z*sg)-W0, nc=vec3(n.x,n.y,n.z*sg);
  vec3 q=vec3(dot(pc,ha),-pc.z,dot(pc,hd)), m=vec3(dot(nc,ha),-nc.z,dot(nc,hd));
  int f=int(aFing.x+0.5); float s=aFing.y;
  vec4 t2=texelFetch(uHands,ivec2(h+2,row),0);
  if(f>0){ vec4 F=MXH_M[f-1], L=MXH_L[f-1], t=texelFetch(uHands,ivec2(h+(f>2?1:0),row),0); vec2 fp=(f==1||f==3)?t.xy:t.zw;
    float cf=cos(F.w), sf=sin(F.w); vec3 e1=vec3(cf,sf,0.0), k=vec3(-sf,cf,0.0);
    vec3 o=q-F.xyz; vec3 u=vec3(dot(o,e1),-o.z,dot(o,k)), w=vec3(dot(m,e1),-m.z,dot(m,k));
    float w1=smoothstep(${f5(-HJ)},${f5(HJ)},s), w2=smoothstep(L.x-${f5(HJ)},L.x+${f5(HJ)},s), w3=smoothstep(L.x+L.y-${f5(HJ)},L.x+L.y+${f5(HJ)},s), a3=fp.y*0.7*w3, a2=fp.y*w2, a1=fp.x*w1;
    u.xy=mxHR(u.xy,vec2(L.x+L.y,0.0),a3); u.xy=mxHR(u.xy,vec2(L.x,0.0),a2); u.xy=mxHR(u.xy,vec2(0.0),a1); w.xy=mxHR(w.xy,vec2(0.0),a1+a2+a3);
    o=e1*u.x-vec3(0.0,0.0,u.y)+k*u.z; m=e1*w.x-vec3(0.0,0.0,w.y)+k*w.z;
    float sp=t2.x*L.z*w1; o.xy=mxHR(o.xy,vec2(0.0),sp); m.xy=mxHR(m.xy,vec2(0.0),sp); q=F.xyz+o; }
  else { const vec3 T0=${v3s(TH.T0)}, T1=${v3s(TH.t1)}, T2=${v3s(TH.t2)}, TK=${v3s(TH.tk)};
    vec3 o=q-T0; vec3 u=vec3(dot(o,T1),dot(o,T2),dot(o,TK)), w=vec3(dot(m,T1),dot(m,T2),dot(m,TK));
    float wc=smoothstep(${f5(-HJ)},${f5(HJ)},s), wm=smoothstep(${f5(TH.Lm-HJ)},${f5(TH.Lm+HJ)},s), wi=smoothstep(${f5(TH.Lm+TH.Lp-HJ)},${f5(TH.Lm+TH.Lp+HJ)},s), ai=t2.z*wi, am=t2.y*wm;
    u.xy=mxHR(u.xy,vec2(${f5(TH.Lm+TH.Lp)},0.0),ai); u.xy=mxHR(u.xy,vec2(${f5(TH.Lm)},0.0),am); w.xy=mxHR(w.xy,vec2(0.0),ai+am);
    o=T1*u.x+T2*u.y+TK*u.z; m=T1*w.x+T2*w.y+TK*w.z;
    vec4 Q=normalize(mix(vec4(0.0,0.0,0.0,1.0),texelFetch(uHands,ivec2(h+3,row),0),wc));
    o+=2.0*cross(Q.xyz,cross(Q.xyz,o)+Q.w*o); m+=2.0*cross(Q.xyz,cross(Q.xyz,m)+Q.w*m); q=T0+o; }
  pc=ha*q.x-vec3(0.0,0.0,q.y)+hd*q.z+W0; nc=ha*m.x-vec3(0.0,0.0,m.y)+hd*m.z;
  p=vec3(pc.x,pc.y,pc.z*sg); n=vec3(nc.x,nc.y,nc.z*sg); }
`;
/* the same bend in JS (the tests; and where a hand must touch something): f the finger (0 the thumb), s how far along, q the rest point (A, R, D), P the 14 numbers (radians), Q the thumb root's quaternion */
const sst0=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }, rot2=(x,y,cx,cy,a)=>{ const c=Math.cos(a), sn=Math.sin(a), dx=x-cx, dy=y-cy; return [cx+dx*c-dy*sn,cy+dx*sn+dy*c]; };
export function bend(f,s,q,P,out,Q){
  const r=out||[0,0,0], A=q[0], R=q[1], D=q[2];
  if(f>0){ const F=FG[f-1], k0=(f-1)*2, cf=Math.cos(F[3]), sf=Math.sin(F[3]), e1=[cf,sf,0], k=[-sf,cf,0], o=[A-F[0],R-F[1],D-F[2]], u=[dot(o,e1),-o[2],dot(o,k)];
    const w1=sst0(-HJ,HJ,s), w2=sst0(F[4]-HJ,F[4]+HJ,s), w3=sst0(F[4]+F[5]-HJ,F[4]+F[5]+HJ,s);
    let t=rot2(u[0],u[1],F[4]+F[5],0,P[k0+1]*0.7*w3); t=rot2(t[0],t[1],F[4],0,P[k0+1]*w2); t=rot2(t[0],t[1],0,0,P[k0]*w1);
    let oA=e1[0]*t[0]+k[0]*u[2], oR=e1[1]*t[0]+k[1]*u[2]; const oD=-t[1], sp=P[8]*F[8]*w1, c=Math.cos(sp), sn=Math.sin(sp), a2=oA*c-oR*sn; oR=oA*sn+oR*c; oA=a2;
    r[0]=F[0]+oA; r[1]=F[1]+oR; r[2]=F[2]+oD; return r; }
  const T=TH, o=[A-T.T0[0],R-T.T0[1],D-T.T0[2]], u=[dot(o,T.t1),dot(o,T.t2),dot(o,T.tk)], wc=sst0(-HJ,HJ,s), wm=sst0(T.Lm-HJ,T.Lm+HJ,s), wi=sst0(T.Lm+T.Lp-HJ,T.Lm+T.Lp+HJ,s);
  let t=rot2(u[0],u[1],T.Lm+T.Lp,0,P[13]*wi); t=rot2(t[0],t[1],T.Lm,0,P[12]*wm);
  const v=[T.t1[0]*t[0]+T.t2[0]*t[1]+T.tk[0]*u[2],T.t1[1]*t[0]+T.t2[1]*t[1]+T.tk[1]*u[2],T.t1[2]*t[0]+T.t2[2]*t[1]+T.tk[2]*u[2]];
  Q=Q||thumbQ(P[9],P[10],P[11]); let qx=Q[0]*wc, qy=Q[1]*wc, qz=Q[2]*wc, qw=1+(Q[3]-1)*wc; const l=Math.hypot(qx,qy,qz,qw); qx/=l; qy/=l; qz/=l; qw/=l;
  const cx=qy*v[2]-qz*v[1]+qw*v[0], cy=qz*v[0]-qx*v[2]+qw*v[1], cz=qx*v[1]-qy*v[0]+qw*v[2];
  r[0]=T.T0[0]+v[0]+2*(qy*cz-qz*cy); r[1]=T.T0[1]+v[1]+2*(qz*cx-qx*cz); r[2]=T.T0[2]+v[2]+2*(qx*cy-qy*cx); return r;
}

/* ---------------- the glove's shape (built for the right hand in its own (A, R, D), then put in the rest pose; the left hand is the mirror image) ---------------- */
const sgnp=(x,e)=>x<0?-Math.pow(-x,e):Math.pow(x,e), sst=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
export const AMCP=R=>0.0880-5.5*(R-0.0098)*(R-0.0098);   /* the line of the knuckles (where each finger's joint is) */
/* a ring of the hand's body: centre (A, D), the way its back looks (dA, dD: the forearm's for the cuff, the hand's own for the palm), half its width, its thickness to the back and to the palm, how square it is (n), its bumps */
function bodyRing(seg,A,D,dA,dD,W,Td,Tp,n,bump){ const P=[], e=2/n, l=Math.hypot(dA,dD)||1; dA/=l; dD/=l;
  for(let k=0;k<seg;k++){ const a=k/seg*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), r=W*sgnp(sa,e); let t=(ca>0?Td:Tp)*sgnp(ca,e); if(bump) t+=bump(r,ca); const a2=typeof A==="function"?A(r):A;
    P.push([a2+dA*t,r,D+dD*t,ca]); }
  return P; }
/* the vertices of one ring into the builder; returns the first index */
function putRing(X,g,pts,o,mir){ const b=g.n;
  for(let k=0;k<pts.length;k++){ const q=pts[k], p=rest(q[0],q[1],q[2],mir); const id=g.vert(p,o.col?o.col(q,k):[1,1,0],o.sk,[2,0,o.mud!=null?o.mud:0.45]);
    if(o.fg){ g.G=g.G||[]; g.G.push([id,[o.fg[0],o.fg[1],0,3]]); } }
  return b; }
/* triangles between rings (each ring seg vertices), faces turned away from the tube's axis (centres c[j]); a fan to a tip vertex at the end */
function bands(X,g,starts,seg,cent,tipIdx){ const T=[];
  for(let j=0;j<starts.length-1;j++) for(let k=0;k<seg;k++){ const a=starts[j]+k, b=starts[j]+(k+1)%seg, c=starts[j+1]+k, d=starts[j+1]+(k+1)%seg; T.push(a,c,b,b,c,d); }
  if(tipIdx!=null){ const L=starts[starts.length-1]; for(let k=0;k<seg;k++) T.push(L+k,tipIdx,L+(k+1)%seg); }
  let s=0; const P=g.P;
  for(let t=0;t<T.length;t+=3){ const a=T[t]*3, b=T[t+1]*3, c=T[t+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2];
    let j=0; while(j<starts.length-1&&T[t]>=starts[j+1]) j++; const rc=cent[Math.min(j,cent.length-1)];
    s+=(uy*vz-uz*vy)*((P[a]+P[b]+P[c])/3-rc[0])+(uz*vx-ux*vz)*((P[a+1]+P[b+1]+P[c+1])/3-rc[1])+(ux*vy-uy*vx)*((P[a+2]+P[b+2]+P[c+2])/3-rc[2]); }
  for(let t=0;t<T.length;t+=3){ if(s<0) g.I.push(T[t],T[t+2],T[t+1]); else g.I.push(T[t],T[t+1],T[t+2]); } }
/* the vertex colour of the glove is data for its paint (r3d-hand.js HAND_FS): r = how open the place is (shade), g = how far it faces the back of the hand (the palm is another colour; the seam where they meet), b = 1 the cuff, 0.5 the pack's mitten */
export function addHand(g,sd,lv,X){
  const BN=X.BN, FA=sd<0?BN.FAL:BN.FAR, HA=sd<0?BN.HAL:BN.HAR, mir=sd<0?-1:1; g.part=X.PART.GLOVE;
  if(lv===0) return mitten(g,FA,HA,mir);
  const full=lv>1, seg=full?14:10, fs=full?7:6, ts=full?7:6;
  /* THE CUFF AND THE HAND: one tube from the cuff's edge over the sleeve to the knuckles (no seam at the wrist) */
  const fa=[SPH,CPH];   /* (the forearm's back in the hand's (A, D)) */
  const cuffAt=(h,cx)=>[SPH*cx-CPH*h,CPH*cx+SPH*h];   /* a point of the forearm's axis h above the wrist joint, cx in front of it */
  const knk=(r,ca)=>ca>0.2?0.0032*ca*ca*[0.0312,0.0098,-0.0118,-0.0318].reduce((m,R)=>m+Math.exp(-((r-R)/0.0085)*((r-R)/0.0085)),0):0;   /* four soft knuckles under the padding */
  const rows=[], skin=[], col=[], cent=[];
  const ring=(pts,t,colf,c)=>{ rows.push(pts); skin.push(t); col.push(colf); cent.push(c); };
  const C=(h,cx,W,T,t,edge)=>{ const c=cuffAt(h,cx); ring(bodyRing(seg,c[0],c[1],fa[0],fa[1],W,T,T*1.02,2.3,null),t,(q)=>[edge?0.80:0.95,0.5+0.5*q[3],1],[c[0],0,c[1]]); };
  C(0.054,0.002,0.0452,0.0468,0,true);
  if(full) C(0.031,0.001,0.0428,0.0430,0.18);
  C(0.012,0.000,0.0390,0.0362,0.55);
  { const m=0.5, dA=fa[0]*(1-m), dD=fa[1]*(1-m)+m; ring(bodyRing(seg,0.006,0.0,dA,dD,0.0358,0.0228,0.0238,2.4,null),0.9,(q)=>[0.9,0.5+0.5*q[3],0],[0.006,0,0]); }
  const H=(A,W,Td,Tp,bump,sh,c)=>ring(bodyRing(seg,A,0.0,0,1,W,Td,Tp,2.5,bump),1,(q)=>[sh*(q[3]<-0.3?0.92:1),0.5+0.5*q[3],0],[c,0,0]);
  if(full) H(0.024,0.0410,0.0172,0.0212,null,1,0.024);
  H(0.045,0.0455,0.0158,0.0182,null,1,0.045);
  if(full) H(0.064,0.0472,0.0152,0.0153,null,1,0.064);
  H(r=>AMCP(r)-0.006,0.0470,0.0152,0.0142,knk,1,0.080);
  H(r=>AMCP(r)+0.005,0.0440,0.0118,0.0098,knk,0.9,0.090);
  const tip=g.vert(rest(0.0985,0.0,0.0012,mir),[0.85,0.6,0],[HA,HA,1,0],[2,0,0.45]);
  const starts=rows.map((pts,j)=>putRing(X,g,pts,{sk:skin[j]>=1?[HA,HA,1,0]:[FA,HA,1-skin[j],skin[j]],col:col[j]},mir));
  bands(X,g,starts,seg,cent.map(c=>rest(c[0],c[1],c[2],mir)),tip);
  /* THE FINGERS: rings round each finger's axis; every vertex says which finger and how far along it is (s, from the knuckle's joint): the shader bends it */
  FG.forEach((F,fi)=>{ const L=F[4]+F[5]+F[6], r0=F[7], cf=Math.cos(F[3]), sf=Math.sin(F[3]), P1=F[4], P2=F[4]+F[5];
    const S=full?[-0.011,-0.0045,0.0020,0.0080,P1*0.55,P1-0.0045,P1+0.0015,P1+0.0070,P2-0.0040,P2+0.0045,L-0.0085,L-0.0035]:[-0.011,0.0000,0.0085,P1-0.0050,P1+0.0020,P2-0.0030,P2+0.0050,L-0.0060];
    const prof=s=>{ const j=(c,w)=>Math.exp(-((s-c)/w)*((s-c)/w)); return r0*(1-0.10*sst(0.0,L,s)+0.045*j(0.0,0.008)+0.04*j(P1,0.006)+0.03*j(P2,0.005)-0.06*sst(L-0.012,L,s)); };
    const st=[], ce=[];
    S.forEach(s=>{ const r=prof(s), pts=[], cA=F[0]+cf*s, cR=F[1]+sf*s, cD=F[2]-0.0006*sst(0,L,s);
      for(let k=0;k<fs;k++){ const a=k/fs*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), rd=r*(ca>0?0.93:1.04), rl=r*1.03;
        pts.push([cA-sf*sa*rl,cR+cf*sa*rl,cD+ca*rd,ca]); }
      const sh=s<0.004?0.62+0.38*sst(-0.011,0.006,s):1;   /* (the deep places between the fingers' roots) */
      st.push(putRing(X,g,pts,{sk:[HA,HA,1,0],fg:[fi+1,s],col:(q)=>[sh,0.5+0.5*q[3],0]},mir)); ce.push(rest(cA,cR,cD,mir)); });
    const t=g.vert(rest(F[0]+cf*L,F[1]+sf*L,F[2]-0.0025,mir),[0.95,0.45,0],[HA,HA,1,0],[2,0,0.45]); g.G.push([t,[fi+1,L,0,3]]);
    bands(X,g,st,fs,ce,t); });
  /* THE THUMB: the ball at its root (it lies under the palm's edge on the bar), its joints, the web of skin to the first finger (the palm's edge over the ball) */
  { const T=TH, L=T.Lm+T.Lp+T.Ld, nb=[-T.t2[0],-T.t2[1],-T.t2[2]], S=full?[-0.008,0.006,0.020,0.034,T.Lm-0.0045,T.Lm+0.0040,T.Lm+T.Lp-0.0040,T.Lm+T.Lp+0.0040,L-0.0080,L-0.0030]:[-0.008,0.010,0.030,T.Lm+0.0010,T.Lm+T.Lp-0.0030,T.Lm+T.Lp+0.0045,L-0.0060];
    const prof=s=>{ const j=(c,w)=>Math.exp(-((s-c)/w)*((s-c)/w)); return 0.0118+0.0058*(1-sst(0.012,0.042,s))-0.0016*sst(T.Lm,L,s)+0.0012*j(T.Lm,0.006)+0.0008*j(T.Lm+T.Lp,0.005)-0.0012*sst(L-0.010,L,s); };
    const st=[], ce=[];
    S.forEach(s=>{ const r=prof(s), ball=1-sst(0.020,0.044,s), c=[T.T0[0]+T.t1[0]*s+T.t2[0]*0.0030*ball,T.T0[1]+T.t1[1]*s+T.t2[1]*0.0030*ball,T.T0[2]+T.t1[2]*s+T.t2[2]*0.0030*ball], pts=[];
      for(let k=0;k<ts;k++){ const a=k/ts*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), rd=r*(ca>0?0.92:1.0+0.18*ball), rl=r*(1+0.10*ball);
        pts.push([c[0]+nb[0]*ca*rd+T.tk[0]*sa*rl,c[1]+nb[1]*ca*rd+T.tk[1]*sa*rl,c[2]+nb[2]*ca*rd+T.tk[2]*sa*rl,ca*0.85+0.15*nb[2]]); }
      st.push(putRing(X,g,pts,{sk:[HA,HA,1,0],fg:[0,s],col:(q)=>[s<0.004?0.8:1,0.5+0.5*q[3],0]},mir)); ce.push(rest(c[0],c[1],c[2],mir)); });
    const tp=g.vert(rest(T.T0[0]+T.t1[0]*L,T.T0[1]+T.t1[1]*L,T.T0[2]+T.t1[2]*L,mir),[0.95,0.45,0],[HA,HA,1,0],[2,0,0.45]); g.G.push([tp,[0,L,0,3]]);
    bands(X,g,st,ts,ce,tp); }
}
/* the pack's mitten (48 triangles a hand, as many as its old fist): the cuff, the back of the hand, the row of fingers curled over the front of the grip and under it, a thumb's bulge on the inside; the gaps between the fingers are painted */
function mitten(g,FA,HA,mir){
  const seg=6, B=BAR, rows=[
    {c:[SPH*0.002-CPH*0.030,CPH*0.002+SPH*0.030],d:[SPH,CPH],W:0.042,T:0.042,t:0.3,cf:1},
    {c:[0.093,-0.006],d:[0.55,0.83],W:0.0440,T:0.0150,t:1,th:0.6},
    {c:[B.A+0.0255,B.D-0.0170],d:[1,0.10],W:0.0415,T:0.0115,t:1},
    {c:[B.A-0.0040,B.D-0.0300],d:[0.15,-1],W:0.0370,T:0.0100,t:1},
    {c:[B.A-0.0215,B.D-0.0200],d:[-0.9,-0.4],W:0.0300,T:0.0040,t:1}];
  const st=[], ce=[];
  rows.forEach(o=>{ const l=Math.hypot(o.d[0],o.d[1]), dA=o.d[0]/l, dD=o.d[1]/l, pts=[];
    for(let k=0;k<seg;k++){ const a=(k+0.5)/seg*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), r=o.W*sgnp(sa,0.8); let t=(ca>0?o.T:(o.Tp||o.T))*sgnp(ca,0.8);
      if(o.th&&sa>0.3&&ca<0.2) t-=0.010*o.th;   /* (the thumb's ball under the bar on the inside) */
      pts.push([o.c[0]+dA*t,r,o.c[1]+dD*t,ca]); }
    st.push(putRing(null,g,pts,{sk:o.t>=1?[HA,HA,1,0]:[FA,HA,1-o.t,o.t],col:(q)=>[o.cf?0.95:(o.t>=1?1:0.9),0.5+0.5*q[3],o.cf?1:0.5],mud:0.45},mir)); ce.push(rest(o.c[0],0,o.c[1],mir)); });
  bands(null,g,st,seg,ce,null);
}

/* ---------------- the hands at work: what each hand does, eased, and the texture the shader reads ---------------- */
/* per rider: hd.cur (2 hands x NP numbers, as drawn), hd.tg (the pose asked for), hd.w (how far each hand is off its grip, eased), hd.ws (the wrist's own angles: twist, flex, sideways, eased), hd.kind (what each hand does now), hd.ck (the hand bones as posed live: a replay that wrote other bones shows the grip and the recorded levers) */
export function handsInit(n){
  const data=new Float32Array(n*32), tex=new THREE.DataTexture(data,8,n,THREE.RGBAFormat,THREE.FloatType); tex.minFilter=tex.magFilter=THREE.NearestFilter; tex.generateMipmaps=false; tex.needsUpdate=true;
  const hd={n:n,data:data,tex:tex,cur:new Float32Array(n*2*NP),tg:new Float32Array(n*2*NP),w:new Float32Array(n*2),ws:new Float32Array(n*6),kind:new Int8Array(n*2),ck:new Float64Array(n),live:new Uint8Array(n),q:[0,0,0,1],t:0};
  for(let i=0;i<n*2;i++){ hd.cur.set(HP.GRIP,i*NP); hd.tg.set(HP.GRIP,i*NP); }
  return hd; }
const KIND={GRIP:0,RELAX:1,FIST:2,FLAT:3,OPEN:4,POINT:5,THUMB:6,CUP:7,HOLD:8,PINCH:9};
const KP=[HP.GRIP,HP.RELAX,HP.FIST,HP.FLAT,HP.OPEN,HP.POINT,HP.THUMB,HP.CUP,HP.HOLD,HP.PINCH];
/* a hand's pose from what it does: an asked pose (st.hands: [left, right], each a name of HP or a number of KIND), the gesture of a rider on his bike, the tear-off, a hand released from the bars */
function askOf(st,h,o,rel,ride){
  const a=st.hands; if(a){ const k=a[h]; if(k!=null) return typeof k==="string"?(KIND[k]!=null?KIND[k]:KIND.RELAX):k; }
  if(!ride) return KIND.RELAX;
  if(h===0&&o&&o.toA>0.02) return KIND.PINCH;
  const g=st.ges; if(g&&g.e>0.02&&h===0){ const k=g.k; return k===1||k===6||k===41?KIND.OPEN:k===2?KIND.FIST:k===40?KIND.CUP:k===42||k===43?KIND.POINT:k===7?KIND.FLAT:k===3?KIND.RELAX:k>=20?KIND.FIST:KIND.RELAX; }
  return rel>0.02?KIND.OPEN:KIND.GRIP; }
/* after the skeleton (r3d-riders.js poseRider): the hands' poses, and the wrist of its own for a hand that is off its grip */
const M3=new Float64Array(9), V=[0,0,0], V2=[0,0,0];
export function handsPose(R,i,st,SKO){
  const hd=R.hd; if(!hd) return; const rig=R.rig[i], ride=rig.mode==="ride"||rig.mode==="kick", dt=R.dt>0?R.dt:0, k=Math.min(1,dt/0.075), kw=Math.min(1,dt/0.09), B=R.bones, base=i*17*12;
  for(let h=0;h<2;h++){
    const rel=ride&&SKO?Math.max(SKO.rel[h]||0,h===0?SKO.toA||0:0):1, kind=askOf(st,h,ride?SKO:null,rel,ride), off=ride?(kind===KIND.GRIP?0:Math.min(1,Math.max(rel,0))):1;
    hd.kind[i*2+h]=kind; const o=(i*2+h)*NP, tg=hd.tg, cur=hd.cur, P=KP[kind];
    for(let j=0;j<NP;j++){ tg[o+j]=HP.GRIP[j]+(P[j]-HP.GRIP[j])*off; cur[o+j]+=(tg[o+j]-cur[o+j])*k; }
    hd.w[i*2+h]+=(off-hd.w[i*2+h])*(dt>0?kw:1);
    if(hd.w[i*2+h]>0.002) wrist(R,i,h,kind,hd.w[i*2+h],kw,base); }
  let s=0; for(const b of [7,10]) for(let j=0;j<12;j++) s+=B[base+b*12+j]*(j+1); hd.ck[i]=s; hd.live[i]=1;
}
/* the wrist: the hand turned from the forearm's own frame to the way its pose wants it (the palm toward the body hanging, onto a surface, out for a wave), within what a wrist can do */
const WR=[ /* per kind: twist toward the palm facing in (1) or forward (0) .., flex (+ to the palm), sideways (+ toward the little finger) in degrees */
  [0,0,0],[1,14,8],[0.6,4,4],[0.9,-6,2],[0,-30,0],[0.4,0,-4],[0.9,0,-8],[0.8,10,0],[0.7,-10,6],[0.3,6,0]];
function wrist(R,i,h,kind,w,kw,base){
  const B=R.bones, sd=h?1:-1, fa=base+(h?9:6)*12, ha=base+(h?10:7)*12, ch=base+2*12, hd=R.hd, ws=hd.ws, so=(i*2+h)*3;
  const fx=-B[fa+1], fy=-B[fa+5], fz=-B[fa+9], Xx=B[fa], Xy=B[fa+4], Xz=B[fa+8];   /* the forearm: its way to the wrist, its X (the elbow's hinge) */
  const lx=B[ch+2]*sd, ly=B[ch+6]*sd, lz=B[ch+10]*sd;   /* out of the body on this side (the chest's z) */
  const sp=WR[kind]; let px=lx-(lx*fx+ly*fy+lz*fz)*fx, py=ly-(lx*fx+ly*fy+lz*fz)*fy, pz=lz-(lx*fx+ly*fy+lz*fz)*fz; const pl=Math.hypot(px,py,pz);
  /* the twist that turns the back of the hand (now along X) out from the body: as much of it as the pose asks */
  let tw=0; if(pl>0.2){ px/=pl; py/=pl; pz/=pl; const c=px*Xx+py*Xy+pz*Xz, s=(Xy*pz-Xz*py)*fx+(Xz*px-Xx*pz)*fy+(Xx*py-Xy*px)*fz; tw=Math.atan2(s,c)*sp[0]; }
  tw=Math.max(-1.7,Math.min(1.7,tw)); const fl=sp[1]*Math.PI/180, dv=sp[2]*Math.PI/180;
  ws[so]+=(tw-ws[so])*kw; ws[so+1]+=(fl-ws[so+1])*kw; ws[so+2]+=(dv-ws[so+2])*kw;
  const T=ws[so], F=ws[so+1], Dv=ws[so+2]*sd, cT=Math.cos(T), sT=Math.sin(T);   /* (the forearm's z: the little finger's side of the right hand, the thumb's of the left) */
  /* the turned X: X cos + (f x X) sin */
  const cx=fy*Xz-fz*Xy, cy=fz*Xx-fx*Xz, cz=fx*Xy-fy*Xx, X2x=Xx*cT+cx*sT, X2y=Xy*cT+cy*sT, X2z=Xz*cT+cz*sT, Yx=fy*X2z-fz*X2y, Yy=fz*X2x-fx*X2z, Yz=fx*X2y-fy*X2x;
  /* the hand's way (A) and its back (D): flexed toward the palm (-X2) by F, sideways toward Y by Dv */
  const cF=Math.cos(F), sF=Math.sin(F), cD=Math.cos(Dv), sD=Math.sin(Dv);
  let Ax=(fx*cF-X2x*sF)*cD+Yx*sD, Ay=(fy*cF-X2y*sF)*cD+Yy*sD, Az=(fz*cF-X2z*sF)*cD+Yz*sD, Dx=X2x*cF+fx*sF, Dy=X2y*cF+fy*sF, Dz=X2z*cF+fz*sF;
  const dd=Ax*Dx+Ay*Dy+Az*Dz; Dx-=dd*Ax; Dy-=dd*Ay; Dz-=dd*Az; const dl=Math.hypot(Dx,Dy,Dz)||1; Dx/=dl; Dy/=dl; Dz/=dl;
  const Zx=Ay*Dz-Az*Dy, Zy=Az*Dx-Ax*Dz, Zz=Ax*Dy-Ay*Dx;   /* (A x D: the rest pose's z) */
  /* the bone's turn = [A D Z] [a d z]^T, a = (S,-C,0), d = (C,S,0) */
  const S=SPH, C=CPH;
  M3[0]=Ax*S+Dx*C; M3[1]=-Ax*C+Dx*S; M3[2]=Zx; M3[3]=Ay*S+Dy*C; M3[4]=-Ay*C+Dy*S; M3[5]=Zy; M3[6]=Az*S+Dz*C; M3[7]=-Az*C+Dz*S; M3[8]=Zz;
  /* blend with the skeleton's own hand (still on its grip) by w, keep the wrist where it is */
  const wx=WX, wy=WY, wz=WZ*sd, px0=B[ha]*wx+B[ha+1]*wy+B[ha+2]*wz+B[ha+3], py0=B[ha+4]*wx+B[ha+5]*wy+B[ha+6]*wz+B[ha+7], pz0=B[ha+8]*wx+B[ha+9]*wy+B[ha+10]*wz+B[ha+11];
  for(let r=0;r<3;r++) for(let c=0;c<3;c++) B[ha+r*4+c]+=(M3[r*3+c]-B[ha+r*4+c])*w;
  orth(B,ha);
  B[ha+3]=px0-(B[ha]*wx+B[ha+1]*wy+B[ha+2]*wz); B[ha+7]=py0-(B[ha+4]*wx+B[ha+5]*wy+B[ha+6]*wz); B[ha+11]=pz0-(B[ha+8]*wx+B[ha+9]*wy+B[ha+10]*wz);
}
/* re-square a bone's 3 x 3 (after a blend): columns 0 and 1 kept as near as can be */
function orth(B,o){ let ax=B[o], ay=B[o+4], az=B[o+8]; let l=Math.hypot(ax,ay,az)||1; ax/=l; ay/=l; az/=l; let bx=B[o+1], by=B[o+5], bz=B[o+9]; const d=ax*bx+ay*by+az*bz; bx-=d*ax; by-=d*ay; bz-=d*az; l=Math.hypot(bx,by,bz)||1; bx/=l; by/=l; bz/=l;
  B[o]=ax; B[o+4]=ay; B[o+8]=az; B[o+1]=bx; B[o+5]=by; B[o+9]=bz; B[o+2]=ay*bz-az*by; B[o+6]=az*bx-ax*bz; B[o+10]=ax*by-ay*bx; }
/* into the texture (r3d-riders.js commit, after the levers are known): the lever fingers between grip and lever by how far each finger is on its lever; a rider whose bones a replay wrote holds his grips */
export function handsCommit(R,nh,I){
  const hd=R.hd; if(!hd) return; const B=R.bones, d=hd.data, cur=hd.cur, Q=hd.q;
  for(let s=0;s<nh;s++){ const i=I.A.array[s*4]|0, base=i*17*12; let c=0; for(const b of [7,10]) for(let j=0;j<12;j++) c+=B[base+b*12+j]*(j+1);
    const live=hd.live[i]&&Math.abs(c-hd.ck[i])<1e-6;
    for(let h=0;h<2;h++){ const o=(i*2+h)*NP, t=i*32+h*16, lv=I.D.array[s*4+(h?1:2)], P=live?cur:HP.GRIP, po=live?o:0, gw=live?1-hd.w[i*2+h]:1, lw=Math.max(0,Math.min(1,lv))*gw;
      for(let j=0;j<8;j++){ const L=(h?HP.LEVER:HP.LEVERL)[j], G=HP.GRIP[j], isL=j<2||(h===1&&j<4); d[t+j]=P[po+j]+(isL?(L-G)*lw:0); }
      d[t+8]=P[po+8]; d[t+9]=P[po+12]; d[t+10]=P[po+13]; d[t+11]=0; thumbQ(P[po+9],P[po+10],P[po+11],Q); d[t+12]=Q[0]; d[t+13]=Q[1]; d[t+14]=Q[2]; d[t+15]=Q[3]; }
    hd.live[i]=0; }
  hd.tex.needsUpdate=true;
}

/* ---------------- the paint (r3d-rider-apparel.js, the glove's part): the back in the season's print (the atlas's glove cell: the padded panel, its strip, the four knuckle pads), the palm in a light suede, a stitched seam where they meet
   down each finger's sides and round the hand's edge, the cuff with its strap; the vertex colour is the data (r: how open the place is, g: how far it faces the back, b: 1 the cuff, 0.5 the pack's mitten) ---------------- */
export function handPaint(reg){ return `
  { float sg=P.z<0.0?-1.0:1.0; vec2 pw=vec2(P.x,P.y+0.07); float hA=dot(pw,vec2(${f5(SPH)},${f5(-CPH)})), hR=0.215-abs(P.z);
    float bk=vc.g, cf=vc.b, gw=max(fwidth(bk),0.004);
    vec2 q=vec2(0.5-hR*10.0*sg,(hA+0.0063)/0.114);
    vec3 back=apMix(apTex(${reg},q,dd,lay),C1,C2,C3);
    vec3 palm=vec3(0.255,0.245,0.228)*(0.94+0.06*sin(hA*900.0)*sin(hR*900.0));
    vec3 col=mix(palm,back,smoothstep(0.5-gw,0.5+gw,bk));
    float sm=1.0-smoothstep(0.018,0.018+gw*1.5,abs(bk-0.5)); col*=1.0-0.60*sm;   /* (the seam) */
    if(cf>0.7){ float y=P.y, bkS=smoothstep(-0.004,0.010,P.x);
      vec3 cuf=mix(vec3(0.022,0.022,0.024),apMix(apTex(${reg},vec2(q.x,0.04),dd,lay),C1,C2,C3),0.85*bkS);
      float st=smoothstep(-0.0605,-0.0590,y)*(1.0-smoothstep(-0.0455,-0.0440,y))*bkS; cuf=mix(cuf,vec3(0.018),st);   /* the strap across the back of the wrist */
      cuf=mix(cuf,vec3(0.55,0.55,0.57),smoothstep(-0.0215,-0.0195,y));   /* the binding at its edge */
      col=mix(col,cuf,smoothstep(0.7,0.95,cf)); }
    if(cf>0.3&&cf<0.7&&hA>0.07){ float g1=min(min(abs(hR-0.0205),abs(hR+0.0010)),abs(hR+0.0220)); col*=1.0-0.65*(1.0-smoothstep(0.0012,0.0030,g1)); }   /* (the pack's mitten: the gaps between its fingers) */
    c=col*mix(1.0,vc.r,0.9); }
`; }
