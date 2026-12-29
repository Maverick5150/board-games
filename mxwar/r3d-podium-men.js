/* MOTOCROSS WAR 3D - THE PODIUM'S PEOPLE (2026-12-27; the owner: "Stop making people look like blocks"; the brief: "three men with weight on their legs, trophies, spray, the crowd up"). VIEW ONLY.
   THE THREE: the riders in the gear they raced in (r3d-gear.js: the same layout and the same three colours as on the track, read from the same atlas: no texture more), his number on his chest, a cap and
     sunglasses (no face is drawn: the cap's shade and dark glasses), the trophy in his left hand (gold, silver, bronze), the bottle in his right.
   THE PEOPLE in front of the stage, backs to the lens: single people of their own height and build, dull clothes (a shirt, a hoodie, jeans, sneakers; hair, a cap the right way or turned round, a beanie),
     most with a phone up and its screen lit, some clapping, a fist up, a few just watching.
   BUILT as rings swept along the body: a loose jersey over the shoulders, baggy pants over the knee braces, boots with a toe box and a sole, a fist round what it holds; about 5,800 triangles a rider
     (2,900 on the FIRE TV tier), 1,700 a person. One draw call for all of them.
   JOINTED: 17 bones a body (hips, belly, chest, neck, head, each arm in three, each leg in three), skinned on the GPU (two bones a vertex, one float texture, three texels a bone, as the riders do).
   STANDING: the feet stay where they are planted; the hips sit over the leg that carries the weight and drop on the other side, the chest answers the other way, the free knee gives; arms and legs are solved
     from where the hands and feet must be (two-bone IK), so a trophy goes up in a hand: the wrist turns what it holds the way it must point, the elbow goes where an elbow goes. Nothing is allocated a frame.
   WHAT THE RIDERS DO (seconds from the show; each a little later than the one before, each his own way from his name): the trophies go up (the winner his highest, sometimes with the bottle up in the
     other hand), then down to the hip; the bottles are shaken in front of the chest, the thumb on the neck, and sprayed: the winner over the people and at the two beside him, they at him; the winner drinks.
   createMen({riders: [{name, num, color}] x 3, year, lo, gearScale, places: [{x, y, z, yaw}] x 3, fans: [{x, y, z, yaw, seed}]}) -> {mesh, mat, U, wear, frame(t), mouth(k, p, d) -> spray 0..1 (the
     bottle's mouth and where it points, podium space), hips(k, p) (where a rider stands: his shadow), phone(i, p) (person i's phone, if he holds one: its flash), dispose(), tris} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep} from "./r3d-util.js";
import {REG,CELL,COLS,ROWS,gearTexture,gearSet} from "./r3d-gear.js";
import {addModernHelmet} from "./r3d-helmet.js";   /* the helmet he raced in */
import {HPART,helmPaint} from "./r3d-brawl-look.js";   /* its paint, put in the vertices */
import {OLD} from "./r3d-olddays.js";
const PI=Math.PI;

/* ---------------- the skeleton: a body of 1.78 m at rest (x his left, y up, z forward; the arms a little out, the hands fists with the thumb forward) ---------------- */
export const NB=17;
const PEL=0,SPN=1,CHS=2,NCK=3,HED=4,RUA=5,RFA=6,RHA=7,LUA=8,LFA=9,LHA=10,RTH=11,RSH=12,RFT=13,LTH=14,LSH=15,LFT=16;
const JB=[[0,0.975,0],[0,1.075,-0.008],[0,1.27,-0.012],[0,1.495,-0.018],[0,1.60,-0.004],
  [-0.178,1.442,-0.022],[-0.212,1.162,-0.036],[-0.232,0.908,-0.014],[0.178,1.442,-0.022],[0.212,1.162,-0.036],[0.232,0.908,-0.014],
  [-0.092,0.930,-0.004],[-0.098,0.520,0.012],[-0.104,0.100,-0.012],[0.092,0.930,-0.004],[0.098,0.520,0.012],[0.104,0.100,-0.012]];
const dist=(a,b)=>Math.hypot(JB[a][0]-JB[b][0],JB[a][1]-JB[b][1],JB[a][2]-JB[b][2]);
const L_TH=dist(RTH,RSH), L_SH=dist(RSH,RFT), L_UA=dist(RUA,RFA), L_FA=dist(RFA,RHA);
const FIST=[0,-0.080,0.006];   /* the fist's middle from the wrist, at rest */
const MOUTH=0.064;             /* the bottle's mouth from the fist along what it holds */
const WU=1020/1024, WV=1-508/512;   /* the white texel of the podium's own atlas */
const K={plain:0,jersey:1,sleeve:2,pants:3,glove:4,boot:5,skin:6,metal:7,glass:8,lens:9,screen:10,shell:11};

/* ---------------- building (once a show: here things may be made): vertices, faces turned outwards, normals smoothed over seams ---------------- */
function Geo(){ const G={P:[],C:[],U:[],W:[],S:[],I:[],g:[],NX:[]};
  G.v=(p,c,uv,w,s,g)=>{ G.P.push(p[0],p[1],p[2]); G.C.push(c[0],c[1],c[2]); G.U.push(uv?uv[0]:WU,uv?uv[1]:WV); G.W.push(w[0],w[1],w[2],w[3]); G.S.push(s[0],s[1],s[2]); G.g.push(g); return G.g.length-1; };
  /* a triangle, turned so that it faces away from o (a point inside the part) */
  G.tri=(a,b,c,o)=>{ const P=G.P, ax=P[a*3], ay=P[a*3+1], az=P[a*3+2], ux=P[b*3]-ax, uy=P[b*3+1]-ay, uz=P[b*3+2]-az, vx=P[c*3]-ax, vy=P[c*3+1]-ay, vz=P[c*3+2]-az, nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    if(nx*nx+ny*ny+nz*nz<1e-16) return; const mx=(P[a*3]+P[b*3]+P[c*3])/3-o[0], my=(P[a*3+1]+P[b*3+1]+P[c*3+1])/3-o[1], mz=(P[a*3+2]+P[b*3+2]+P[c*3+2])/3-o[2];
    if(nx*mx+ny*my+nz*mz<0) G.I.push(a,c,b); else G.I.push(a,b,c); };
  /* a sweep: rings R[i] = {c (centre), X, Z (its frame), a, b (half sizes along X and Z), p (2 an ellipse, more a box), sh(t) -> [dx, dz]} at the angles t0..t1 in n steps; at(i, t, p, r) -> [colour, uv, w, s] */
  G.sweep=(R,n,t0,t1,at,g)=>{ const rows=[];
    R.forEach((r,ri)=>{ const row=[], e=2/(r.p||2);
      for(let i=0;i<=n;i++){ const t=t0+(t1-t0)*i/n, ct=Math.cos(t), st=Math.sin(t); let x=r.a*Math.sign(ct)*Math.pow(Math.abs(ct),e), z=r.b*Math.sign(st)*Math.pow(Math.abs(st),e); if(r.sh){ const d=r.sh(t,ct,st); x+=d[0]; z+=d[1]; }
        const p=[r.c[0]+r.X[0]*x+r.Z[0]*z,r.c[1]+r.X[1]*x+r.Z[1]*z,r.c[2]+r.X[2]*x+r.Z[2]*z], q=at(ri,t,p,r); row.push(G.v(p,q[0],q[1],q[2],q[3],g)); }
      rows.push(row); });
    for(let k=0;k+1<rows.length;k++){ const c0=R[k].c, c1=R[k+1].c, o=[(c0[0]+c1[0])/2,(c0[1]+c1[1])/2,(c0[2]+c1[2])/2]; for(let i=0;i<n;i++){ const a=rows[k][i], b=rows[k][i+1], c=rows[k+1][i+1], d=rows[k+1][i]; G.tri(a,b,c,o); G.tri(a,c,d,o); } }
    return rows; };
  /* a box (its own normals: every face a part of its own) from 8 corners given by f(sx, sy, sz) (signs), colours by face: col(face index 0..5 = -x +x -y +y -z +z) */
  G.box=(f,col,w,s,g)=>{ const F=[[0,-1],[0,1],[1,-1],[1,1],[2,-1],[2,1]]; F.forEach((q,fi)=>{ const ids=[]; for(let i=0;i<4;i++){ const a=i&1?1:-1, b=i&2?1:-1, sg=[0,0,0]; sg[q[0]]=q[1]; sg[(q[0]+1)%3]=a; sg[(q[0]+2)%3]=b; ids.push(G.v(f(sg[0],sg[1],sg[2]),col(fi),null,w(fi),s,g+fi)); }
      const c=f(0,0,0); G.tri(ids[0],ids[1],ids[3],c); G.tri(ids[0],ids[3],ids[2],c); }); };
  G.build=()=>{ const n=G.g.length, N=new Float32Array(n*3), P=G.P, I=G.I;
    for(let i=0;i<I.length;i+=3){ const a=I[i], b=I[i+1], c=I[i+2], ux=P[b*3]-P[a*3], uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2], vx=P[c*3]-P[a*3], vy=P[c*3+1]-P[a*3+1], vz=P[c*3+2]-P[a*3+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      for(const q of [a,b,c]){ N[q*3]+=nx; N[q*3+1]+=ny; N[q*3+2]+=nz; } }
    /* the same point of the same part (a seam, a ring's ends, a dome's tip) gets one normal */
    const key=i=>G.g[i]+":"+Math.round(P[i*3]*2e4)+","+Math.round(P[i*3+1]*2e4)+","+Math.round(P[i*3+2]*2e4), m=new Map();
    for(let i=0;i<n;i++){ const k=key(i); let s=m.get(k); if(!s){ s=[0,0,0]; m.set(k,s); } s[0]+=N[i*3]; s[1]+=N[i*3+1]; s[2]+=N[i*3+2]; }
    for(let i=0;i<n;i++){ const s=m.get(key(i)), l=Math.hypot(s[0],s[1],s[2])||1; N[i*3]=s[0]/l; N[i*3+1]=s[1]/l; N[i*3+2]=s[2]/l; }
    for(const q of G.NX){ N[q[0]*3]=q[1]; N[q[0]*3+1]=q[2]; N[q[0]*3+2]=q[3]; }   /* (the race helmet brings its own normals) */
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.BufferAttribute(N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(G.C,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(G.U,2)); g.setAttribute("aPW",new THREE.Float32BufferAttribute(G.W,4)); g.setAttribute("aPS",new THREE.Float32BufferAttribute(G.S,3)); g.setIndex(I);
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.5,4),16); return g; };
  return G; }
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const nrm=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], perp=(v,d)=>nrm(sub(v,mul(d,dot(v,d))));
const hexL=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; }, shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k], WHITE=[1,1,1];
/* a place in the gear atlas: layout lay, region reg, (qx, qy) 0..1 in it */
const gUV=(lay,reg,qx,qy)=>[((lay%COLS)*CELL+reg[0]+clamp(qx,0.004,0.996)*reg[2])/(CELL*COLS),(Math.floor(lay/COLS)*CELL+reg[1]+clamp(qy,0.004,0.996)*reg[3])/(CELL*ROWS)];
/* rings along a polyline of the rest pose: L = [[s, a, b, dz(forward), p?, sh?]...] at s metres along the path pts (X0: where the ring's X leans; Z0: its Z, or null for X x d) */
function along(pts,L,X0,Z0){ const seg=[]; let acc=0; for(let i=0;i+1<pts.length;i++){ const d=sub(pts[i+1],pts[i]), l=Math.hypot(d[0],d[1],d[2]); seg.push({a:pts[i],d:mul(d,1/l),s0:acc,l}); acc+=l; }
  return L.map(q=>{ const s=q[0]; let k=0; while(k<seg.length-1&&s>seg[k].s0+seg[k].l) k++; const S=seg[k], c=add(S.a,mul(S.d,s-S.s0)), d=S.d, X=perp(X0,d), Z=Z0?perp(perp(Z0,d),X):nrm(crs(d,X)); return {c:add(c,mul(Z,q[3]||0)),X,Z,a:q[1],b:q[2],p:q[4]||2,sh:q[5]||null,s,d}; }); }

/* ---------------- one body (k: its figure number; 0..2 the riders by place, then the people) in the rest pose; o: what he wears and his build ---------------- */
const TOR=[[0.985,0.150,0.098,0.000],[1.045,0.156,0.102,0.002],[1.075,0.166,0.110,0.004],[1.12,0.163,0.109,0.004],[1.18,0.162,0.109,0.006],[1.24,0.168,0.113,0.010],[1.30,0.176,0.117,0.013],[1.355,0.184,0.115,0.012],[1.40,0.190,0.108,0.006],[1.435,0.186,0.098,0.000],[1.465,0.163,0.088,-0.006],[1.488,0.125,0.078,-0.010],[1.506,0.088,0.068,-0.010],[1.522,0.074,0.062,-0.008]];
const PEV=[[1.062,0.157,0.104,-0.004],[1.045,0.163,0.108,-0.004],[1.00,0.169,0.113,-0.008],[0.95,0.173,0.118,-0.012],[0.90,0.169,0.117,-0.012],[0.85,0.150,0.108,-0.010],[0.812,0.114,0.090,-0.008],[0.788,0.060,0.050,-0.006],[0.778,0.000,0.000,-0.006]];
const LEGF=[[-0.06,0.086,0.094,-0.010],[0.00,0.090,0.097,-0.012],[0.08,0.088,0.093,-0.008],[0.17,0.081,0.085,-0.002],[0.26,0.073,0.077,0.004],[0.34,0.066,0.071,0.008],[0.41,0.062,0.068,0.012],[0.50,0.057,0.062,0.006],[0.60,0.054,0.058,0.002],[0.70,0.051,0.054,0.004],[0.77,0.049,0.051,0.008],[0.80,0.047,0.049,0.010]];
const ARM=[[-0.054,0.000,0.000],[-0.047,0.030,0.028],[-0.032,0.050,0.048],[-0.010,0.061,0.057],[0.020,0.064,0.059],[0.070,0.059,0.057],[0.130,0.054,0.054],[0.190,0.051,0.051],[0.240,0.049,0.049],[L_UA,0.048,0.050],[L_UA+0.040,0.052,0.052],[L_UA+0.100,0.050,0.048],[L_UA+0.170,0.045,0.043],[L_UA+0.215,0.043,0.042],[L_UA+0.238,0.046,0.044],[L_UA+0.256,0.041,0.039]];
const HND=[[0.000,0.041,0.043,0.000],[0.015,0.037,0.042,0.004],[0.040,0.031,0.047,0.006],[0.068,0.036,0.050,0.006],[0.090,0.036,0.046,0.004],[0.104,0.029,0.038,0.002],[0.112,0.012,0.018,0.000],[0.114,0.000,0.000,0.000]];
const HD=[[1.568,0.000,0.000,0.060],[1.575,0.022,0.018,0.058],[1.590,0.042,0.040,0.044],[1.610,0.058,0.066,0.026],[1.635,0.066,0.086,0.014],[1.660,0.071,0.096,0.008],[1.690,0.075,0.100,0.004],[1.720,0.077,0.100,0.000],[1.750,0.072,0.093,-0.004],[1.772,0.058,0.076,-0.006],[1.786,0.034,0.046,-0.006],[1.792,0.000,0.000,-0.006]];
const HELM=[[1.560,0.050,0.060,0.040],[1.585,0.080,0.105,0.050],[1.620,0.098,0.130,0.035],[1.665,0.108,0.142,0.018],[1.715,0.110,0.142,0.005],[1.765,0.100,0.126,-0.002],[1.805,0.075,0.094,-0.004],[1.830,0.040,0.052,-0.005],[1.842,0.000,0.000,-0.005]];
const CAP=[[1.700,0.0835,0.1065,0.003],[1.718,0.0845,0.107,0.003],[1.745,0.0815,0.102,-0.001],[1.770,0.0715,0.088,-0.004],[1.790,0.050,0.062,-0.006],[1.802,0.024,0.030,-0.006],[1.806,0.000,0.000,-0.006]];
const BEANIE=[[1.668,0.0815,0.1035,-0.006],[1.690,0.0835,0.106,-0.006],[1.700,0.0820,0.104,-0.006],[1.735,0.0825,0.104,-0.008],[1.775,0.072,0.090,-0.010],[1.805,0.052,0.064,-0.010],[1.822,0.024,0.030,-0.010],[1.826,0.000,0.000,-0.010]];
const HAIRS=[[1.640,0.0790,0.1010,-0.010],[1.690,0.0800,0.1030,-0.004],[1.730,0.0805,0.1035,0.000],[1.760,0.0760,0.0960,-0.004],[1.782,0.0620,0.0790,-0.006],[1.797,0.0380,0.0500,-0.006],[1.802,0.000,0.000,-0.006]];
const pick=(A,ix)=>ix.map(i=>A[i]), TORF=pick(TOR,[0,2,4,6,7,8,9,10,11,13]), PEVF=pick(PEV,[0,2,3,4,5,6,8]), ARMF=pick(ARM,[0,2,4,6,8,9,11,13,15]), HNDF=pick(HND,[0,2,4,6,7]), HDF=pick(HD,[0,2,3,5,7,9,10,11]);
/* THE HELMET HE RACED IN (2026-12-28: the three wore a smooth ball with a dark band): the helmet team's shape (r3d-helmet.js: the long shell, the pointed chin bar, the peak, the goggles with their strap), its paint
   put in the vertices (r3d-brawl-look.js helmPaint: the design and the colours he wears on the track), all of it on the head bone. The module's frame is x forward, y up, z his right. */
const HCY=1.690, HCZ=0.004;
function raceHelmet(G,k,PT,lo){ const b=k*NB+HED, W=[b,b,0], NO=[], B={n:0,part:0,base:0,I:[],NO,vert:(p,col,sk,at)=>{ const x=p[0], y=p[1], z=p[2], az=Math.abs(z), pt=Math.floor(B.part), dk=!!(at&&at[0]===2), m=col||WHITE; let c, kd=K.plain;
      if(pt===HPART.LENS){ c=PT.lens; kd=K.lens; } else if(pt===HPART.STRAP) c=PT.strap; else if(pt===HPART.FRAME) c=dk?[0.030,0.030,0.034]:PT.frame; else if(pt===HPART.GEAR) c=[0.16,0.165,0.18]; else if(dk) c=[0.016,0.017,0.020];
      else if(pt===HPART.TRIM){ c=PT.peak(x,y,az); kd=K.shell; } else { const q=PT.shell(x,y,az); c=[q[0]*m[0],q[1]*m[1],q[2]*m[2]]; kd=K.shell; }
      const id=G.v([-z,HCY+y,HCZ+x],c,null,[0,0,k,kd],W,k*40+21); if(!B.n) B.base=id; return B.n++; }};
  addModernHelmet(B,lo?1:2,{PART:HPART,BN:{HEAD:4},COL:{dark:[0.015,0.016,0.020]},HC:[0,0,0]});
  for(const i of B.I) G.I.push(B.base+i); for(const q of NO) G.NX.push([B.base+q[0],-q[3],q[2],q[1]]); }
function buildMan(G,k,o,lo){
  const B=b=>k*NB+b, f=k, fan=!!o.fan, n1=fan?6:(lo?10:16), nT=fan?6:(lo?8:12), lay=o.lay|0, sd=o.shape, g0=k*40, CL=(c,a)=>[c[0]*a,c[1]*a,c[2]*a], skin=o.skin, hair=o.hair;
  /* THE JERSEY (two halves: the front and the back are two regions of the atlas) or HIS SHIRT; the shoulders' tops go a little with the arms */
  const tor=(fan?TORF:TOR).map(r=>{ const up=sstep(1.22,1.40,r[0]); return {c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1]*(1+(sd.sh-1)*up)*(r[0]<1.2?sd.bulk:1),b:r[2]*(r[0]<1.2?sd.belly:sd.chest),p:2.35}; });
  const torW=(x,y)=>{ const ax=Math.abs(x); if(y>1.33&&ax>0.10) return [B(CHS),B(x<0?RUA:LUA),0.62*sstep(0.10,0.185,ax)*sstep(1.33,1.44,y)]; if(y>1.48) return [B(CHS),B(NCK),0.5*sstep(1.48,1.525,y)]; if(y>1.17) return [B(SPN),B(CHS),sstep(1.17,1.33,y)]; return [B(PEL),B(SPN),sstep(1.00,1.17,y)]; };
  const torAt=back=>(i,t,p)=>{ const u=back?2-t/PI:1-t/PI, v=(1.515-p[1])/0.60, ao=1-0.18*sstep(1.36,1.42,p[1])*sstep(0.15,0.19,Math.abs(p[0]))*(1-sstep(0.02,0.08,Math.abs(p[2])));
    return fan?[CL(p[1]>1.50&&o.hood?o.top2:o.top,ao),null,[0,0,f,K.plain],torW(p[0],p[1])]:[[ao,ao,ao],back?null:[p[0],p[1]],[...gUV(lay,back?REG.JB:REG.JF,u,v),f,K.jersey],torW(p[0],p[1])]; };
  G.sweep(tor,nT,0,PI,torAt(false),g0+1); G.sweep(tor,nT,PI,2*PI,torAt(true),g0+1);
  if(fan&&o.hood) G.sweep([[1.455,0.060,0.030],[1.50,0.095,0.050],[1.545,0.088,0.046],[1.58,0.050,0.028],[1.592,0.000,0.000]].map(r=>({c:[0,r[0],-0.090],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2]})),6,0,2*PI,()=>[CL(o.top,0.85),null,[0,0,f,K.plain],[B(CHS),B(NCK),0.5]],g0+2);   /* (the hood lying on his back) */
  /* THE PANTS: the seat (one piece to the crotch), then each leg over the knee brace into the boot (his jeans to the ankle) */
  const pTone=p=>Math.atan2(p[2],Math.abs(p[0])-0.095)/(2*PI)+0.5;
  G.sweep((fan?PEVF:PEV).map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1]*sd.bulk,b:r[2]*sd.bulk,p:2.2})),n1,0,2*PI,(i,t,p)=>{ const ax=Math.abs(p[0]), w=0.55*sstep(0.92,0.80,p[1])*sstep(0.03,0.12,ax), ao=1-0.35*sstep(0.86,0.79,p[1])*(1-sstep(0.02,0.07,ax));
    return [fan?CL(o.pants,ao):[ao,ao,ao],null,fan?[0,0,f,K.plain]:[...gUV(lay,REG.PT,pTone(p),(1.062-p[1])/0.62),f,K.pants],[B(PEL),B(p[0]<0?RTH:LTH),w]]; },g0+3);
  for(const s of [-1,1]){ const TH=s<0?RTH:LTH, SH=s<0?RSH:LSH, FT=s<0?RFT:LFT, X0=[s,0,0], Z0=[0,0,1], A=JB[FT], sg=s>0?1:0;
    const bunch=t=>{ const w=0.0045*Math.sin(t*3+s*1.3); return [Math.cos(t)*w,Math.sin(t)*w]; }, kneeF=(t,ct,st)=>[0,0.012*Math.max(0,st)*Math.max(0,st)];
    const LEG=fan?LEGF:[[-0.06,0.088,0.096,-0.010],[0.00,0.092,0.100,-0.012],[0.08,0.091,0.096,-0.008],[0.17,0.085,0.089,-0.002],[0.26,0.078,0.082,0.004],[0.33,0.072,0.078,0.010],[0.38,0.071,0.080,0.016,2,kneeF],[0.41,0.072,0.082,0.018,2,kneeF],[0.45,0.068,0.076,0.013],[0.475,0.066,0.072,0.009,2,bunch],[0.50,0.064,0.068,0.006,2,bunch],[0.53,0.060,0.064,0.006]];
    const leg=along([JB[TH],JB[SH],JB[FT]],LEG.map(q=>[q[0],q[1]*sd.bulk,q[2]*sd.bulk,q[3],q[4],q[5]]),X0,Z0);
    G.sweep(leg,n1,PI,3*PI,(i,t,p,r)=>{ const w=sstep(L_TH-0.07,L_TH+0.05,r.s), ao=1-0.22*sstep(0.40,0.47,r.s)*(1-sstep(0.48,0.53,r.s))*(0.5+0.5*Math.cos(t-PI/2))*(fan?0:1);
      return [fan?CL(o.pants,ao):[ao,ao,ao],null,fan?[0,0,f,K.plain]:[...gUV(lay,REG.PT,(t-PI)/(2*PI),(r.s+0.13)/0.62),f,K.pants],[B(TH),B(SH),w]]; },g0+4+sg);
    if(!fan){ /* the boot: the shaft from under the knee to the ankle (a flared collar on top), the foot with its toe box, the sole */
      const SHF=[[0.036,0.068,0.074,0.012],[0.040,0.077,0.084,0.014],[0.050,0.076,0.083,0.014],[0.062,0.072,0.079,0.013],[0.120,0.066,0.072,0.012],[0.200,0.061,0.068,0.012],[0.280,0.058,0.066,0.013],[0.340,0.057,0.070,0.018],[0.388,0.058,0.082,0.028],[0.415,0.056,0.086,0.030]];
      G.sweep(along([JB[SH],JB[FT],add(JB[FT],[0,-0.2,0])],SHF,X0,Z0),n1,PI,3*PI,(i,t,p,r)=>{ const w=sstep(0.36,0.42,r.s), dk=i===0?0.25:1; return [[dk,dk,dk],null,[...gUV(lay,REG.BT,(t-PI)/(2*PI),(0.475-p[1])/0.44),f,K.boot],[B(SH),B(FT),w]]; },g0+6+sg); }
    const FOOT=fan?[[-0.088,0,0,0.050],[-0.078,0.040,0.042,0.054],[-0.030,0.049,0.050,0.062],[0.060,0.052,0.040,0.054],[0.150,0.046,0.028,0.040],[0.205,0.032,0.020,0.034],[0.224,0,0,0.034]]
      :[[-0.092,0.000,0.000,0.070],[-0.089,0.034,0.038,0.070],[-0.077,0.047,0.051,0.075],[-0.040,0.055,0.060,0.085],[0.000,0.058,0.064,0.088],[0.050,0.059,0.053,0.078],[0.100,0.058,0.043,0.066],[0.150,0.055,0.036,0.058],[0.190,0.050,0.031,0.054],[0.220,0.042,0.026,0.052],[0.240,0.028,0.019,0.050],[0.252,0.000,0.000,0.050]];
    G.sweep(FOOT.map(q=>({c:[A[0]+s*0.004,q[3],A[2]+q[0]],X:[s,0,0],Z:[0,1,0],a:q[1],b:q[2],p:2.8})),n1,PI,3*PI,(i,t,p)=>{ if(fan) return [p[1]<0.02?o.sole:o.shoe,null,[0,0,f,K.plain],[B(FT),B(FT),0]];
      const lat=(p[0]-A[0])*s, a=Math.atan2(p[2]-A[2],lat)/(2*PI)+0.5; return [WHITE,null,[...gUV(lay,REG.BT,a,clamp((0.475-p[1])/0.44,0,0.98)),f,K.boot],[B(FT),B(FT),0]]; },g0+8+sg);
    const SOLE=fan?[[-0.090,0,0],[-0.088,0.038,0.008],[-0.078,0.050,0.008],[0.000,0.053,0.008],[0.140,0.052,0.008],[0.195,0.044,0.008],[0.218,0.030,0.008],[0.228,0,0]]:[[-0.098,0.000,0.000],[-0.096,0.044,0.013],[-0.085,0.058,0.013],[0.000,0.062,0.013],[0.150,0.062,0.013],[0.215,0.052,0.013],[0.245,0.034,0.012],[0.258,0.000,0.000]];
    if(!fan) G.sweep(SOLE.map(q=>({c:[A[0]+s*0.004,0.013,A[2]+q[0]],X:[s,0,0],Z:[0,1,0],a:q[1],b:q[2],p:6})),lo?8:10,0,2*PI,()=>[[0.078,0.078,0.078],null,[0,0,f,K.plain],[B(FT),B(FT),0]],g0+10+sg);
    /* THE ARM: the sleeve from the shoulder's cap over the elbow to the cuff (one sweep: the elbow bends inside it; a short sleeve ends and the arm goes on), the glove or his hand, the thumb */
    const UA=s<0?RUA:LUA, FA=s<0?RFA:LFA, HA=s<0?RHA:LHA, slv=fan?o.sleeve:9, top=sub(JB[UA],mul(nrm(sub(JB[FA],JB[UA])),0.06));
    const arm=along([top,JB[UA],JB[FA],JB[HA]],(fan?ARMF:ARM).map(q=>{ const bare=q[0]>slv+0.012, m=(bare?0.80:1)*(fan&&!bare&&slv<0.3&&q[0]>0.05?1.08:1); return [q[0]+0.06,q[1]*sd.arm*m,q[2]*sd.arm*m,0]; }),X0,Z0);
    G.sweep(arm,fan?6:n1-2,PI,3*PI,(i,t,p,r)=>{ const sgm=r.s-0.06, w=sstep(L_UA-0.045,L_UA+0.045,sgm), ao=1-0.25*sstep(L_UA-0.06,L_UA,sgm)*(1-sstep(L_UA+0.02,L_UA+0.08,sgm))*Math.max(0,Math.sin(t)), cuf=!fan&&sgm>L_UA+0.228?0.55:1, W=sgm<L_UA*0.6?[B(UA),B(UA),0]:[B(UA),B(FA),w];
      if(fan) return sgm>slv+0.006?[skin,null,[0,0,f,K.skin],W]:[CL(o.top,ao),null,[0,0,f,K.plain],W];
      return [[ao*cuf,ao*cuf,ao*cuf],null,[...gUV(lay,REG.SL,(t-PI)/(2*PI),(sgm+0.03)/0.66),f,K.sleeve],W]; },g0+12+sg);
    /* the fist (the back of the hand outwards, the fingers curled in round the grip), the cuff over the wrist */
    const W0=JB[HA], hs=fan?0.9:1;
    G.sweep((fan?HNDF:HND).map(q=>({c:[W0[0]-s*(q[0]>0.05?0.010:0.004),W0[1]-q[0]*hs,W0[2]+q[3]],X:[s,0,0],Z:[0,0,1],a:q[1]*hs,b:q[2]*hs,p:2.6})),fan?4:nT,PI,3*PI,(i,t,p)=>{ const Wt=i<2?[B(FA),B(HA),0.6]:[B(HA),B(HA),0]; if(fan) return [skin,null,[0,0,f,K.skin],Wt];
      const out=Math.cos(t)>-0.05, q=[0.5+(p[2]-W0[2])*9.5,(W0[1]-p[1])/0.115]; return [out?WHITE:[0.022,0.022,0.024],null,out?[...gUV(lay,REG.GL,q[0],q[1]),f,K.glove]:[0,0,f,K.plain],Wt]; },g0+14+sg);
    if(!fan){ const TB=[[0.000,0.014,0.014],[0.025,0.013,0.013],[0.045,0.011,0.011],[0.052,0.000,0.000]], tb0=[W0[0]-s*0.020,W0[1]-0.030,W0[2]+0.036];
      G.sweep(along([tb0,add(tb0,[-s*0.006,-0.030,0.030]),add(tb0,[-s*0.010,-0.060,0.040])],TB,[s,0,0],[0,0,1]),6,0,2*PI,()=>[[0.03,0.03,0.035],null,[0,0,f,K.plain],[B(HA),B(HA),0]],g0+16+sg); }
  }
  /* THE NECK AND HEAD: skin; a rider's cap (his team's colour) with its bill and his sunglasses; a person's hair, cap (sometimes turned round) or beanie */
  G.sweep([[1.465,0.060,0.058,-0.006],[1.52,0.056,0.055,-0.002],[1.57,0.054,0.052,0.006],[1.615,0.052,0.050,0.012]].map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2]})),nT,0,2*PI,(i,t,p)=>[shade(skin,0.86),null,[0,0,f,K.skin],p[1]<1.52?[B(CHS),B(NCK),sstep(1.47,1.52,p[1])]:[B(NCK),B(HED),sstep(1.56,1.61,p[1])]],g0+18);
  if(fan) G.sweep(HDF.map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2],p:2.2})),7,0,2*PI,(i,t,p)=>{ const bk=Math.sin(t)<0.15, hr=bk&&p[1]>1.635||p[1]>1.755, jaw=p[1]<1.64&&Math.sin(t)>-0.2?o.stub:1;
    return [hr?hair:shade(skin,jaw),null,[0,0,f,hr?K.plain:K.skin],[B(HED),B(HED),0]]; },g0+19);
  if(false) for(const s of [-1,1]) G.sweep([[1.640,0.004,0.016],[1.660,0.011,0.026],[1.688,0.010,0.022],[1.700,0.000,0.000]].map(r=>({c:[s*0.073,r[0],-0.008],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2]})),6,0,2*PI,()=>[shade(skin,0.9),null,[0,0,f,K.skin],[B(HED),B(HED),0]],g0+20);
  if(false) G.sweep([[1.646,0.012,0.010],[1.664,0.009,0.011],[1.684,0.006,0.007]].map(r=>({c:[0,r[0],0.097],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2]})),6,0,2*PI,()=>[skin,null,[0,0,f,K.skin],[B(HED),B(HED),0]],g0+20);
  /* THE MAN'S HELMET (2026-12-28: a real rider's face is never invented: he keeps his helmet and goggles on, the shell in his team's colour, a long chin bar with a dark opening, one dark mirror lens) */
  if(!fan&&o.helm) raceHelmet(G,k,o.helm,lo);
  else if(!fan) G.sweep(HELM.map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2],p:2.2})),n1,0,2*PI,(i,t,p)=>{ const fr=Math.sin(t)>0.22, ax=Math.abs(p[0]);
    if(fr&&p[1]>1.664&&p[1]<1.732&&ax<0.104) return [[0.028,0.030,0.038],null,[0,0,f,K.lens],[B(HED),B(HED),0]];
    if(fr&&p[1]<1.662&&p[1]>1.59&&ax<0.052&&Math.sin(t)>0.6) return [[0.025,0.025,0.03],null,[0,0,f,K.plain],[B(HED),B(HED),0]];
    return [p[1]<1.60?shade(o.cap,0.7):o.cap,null,[0,0,f,K.plain],[B(HED),B(HED),0]]; },g0+21);
  const hw=fan?o.hw:-1, back=hw===2?-1:1;
  if(hw===1||hw===2){ const cap=o.cap, capU=shade(o.cap,0.45);
    G.sweep(CAP.map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2],p:2.2})),fan?7:n1,0,2*PI,(i)=>[i===0?shade(cap,0.6):cap,null,[0,0,f,K.plain],[B(HED),B(HED),0]],g0+21);
    const nu=lo||fan?4:6, nw=fan?1:3, tp=[], bt=[], bill=(u,w,d)=>[0.086*u*(1-0.18*w),1.712-0.010*w-0.012*u*u+d,back*(0.096+0.074*w-0.020*u*u)];
    for(let j=0;j<=nw;j++) for(let i=0;i<=nu;i++){ const u=-1+2*i/nu, w=j/nw; tp.push(G.v(bill(u,w,0.004),cap,null,[0,0,f,K.plain],[B(HED),B(HED),0],g0+22)); bt.push(G.v(bill(u,w,0),capU,null,[0,0,f,K.plain],[B(HED),B(HED),0],g0+23)); }
    const o1=[0,1.9,back*0.13], o2=[0,1.5,back*0.13], row=nu+1;
    for(let j=0;j<nw;j++) for(let i=0;i<nu;i++){ const a=j*row+i, b=a+1, c=a+row+1, d=a+row; G.tri(tp[a],tp[b],tp[c],o2); G.tri(tp[a],tp[c],tp[d],o2); G.tri(bt[a],bt[b],bt[c],o1); G.tri(bt[a],bt[c],bt[d],o1); }
    for(let i=0;i<nu;i++){ const a=nw*row+i; G.tri(tp[a],tp[a+1],bt[a+1],[0,1.70,back*0.10]); G.tri(tp[a],bt[a+1],bt[a],[0,1.70,back*0.10]); } }
  else if(hw===3) G.sweep(BEANIE.map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1],b:r[2],p:2.2})),7,0,2*PI,(i)=>[i<3?shade(o.cap,0.8):o.cap,null,[0,0,f,K.plain],[B(HED),B(HED),0]],g0+21);
  else if(fan) G.sweep(HAIRS.map(r=>({c:[0,r[0],r[3]],X:[1,0,0],Z:[0,0,1],a:r[1]*o.hv,b:r[2]*o.hv,p:2.2})),7,0,2*PI,(i,t,p)=>{ const face=Math.sin(t)>0.2&&p[1]<1.738; return [face?skin:hair,null,[0,0,f,face?K.skin:K.plain],[B(HED),B(HED),0]]; },g0+21);
  if(false){ const lens=[0.03,0.032,0.04], nn=lo?6:10, R=[]; for(let j=0;j<2;j++){ const y=1.677+j*0.024, row=[]; for(let i=0;i<=nn;i++){ const a=-1.15+2.3*i/nn, x=Math.sin(a)*0.0805, z=0.004+Math.cos(a)*0.1035; row.push(G.v([x,y,z],lens,null,[0,0,f,K.lens],[B(HED),B(HED),0],g0+24)); } R.push(row); }
    for(let i=0;i<nn;i++) G.tri(R[0][i],R[0][i+1],R[1][i+1],[0,1.69,0]), G.tri(R[0][i],R[1][i+1],R[1][i],[0,1.69,0]); }
  /* WHAT HE HOLDS: built standing up (y along it, the grip at 0), then laid into his fist: its axis goes along the grip (the thumb's way), its front down the fingers */
  const hold=(HA,fn)=>{ const W0=JB[HA], fc=add(W0,FIST); fn(p=>[fc[0]+p[0],fc[1]-p[2],fc[2]+p[1]],B(HA)); };
  const lathe=(T,b,R,sc,col,g)=>G.sweep(R.map(q=>({c:T([0,q[0]*sc,0]),X:[1,0,0],Z:[0,-1,0],a:q[1]*sc,b:q[1]*sc})),nT,0,2*PI,(i)=>{ const c=col(i); return [c[0],null,[0,0,f,c[1]],[b,b,0]]; },g);
  if(!fan){
    hold(LHA,(T,b)=>{ const m=o.metal, sc=o.tsc;
      lathe(T,b,[[-0.135,0.000],[-0.134,0.058],[-0.128,0.064],[-0.080,0.060],[-0.074,0.052],[-0.060,0.036],[-0.056,0.000]],sc,()=>[[0.035,0.030,0.028],K.metal],g0+25);
      lathe(T,b,[[-0.060,0.020],[-0.030,0.013],[0.000,0.015],[0.022,0.013],[0.036,0.022],[0.046,0.022],[0.058,0.016],[0.064,0.024],[0.085,0.046],[0.115,0.068],[0.150,0.082],[0.200,0.090],[0.236,0.095],[0.242,0.090],[0.236,0.080],[0.205,0.070],[0.215,0.000]],sc,()=>[m,K.metal],g0+26);
      for(const q of [-1,1]){ const pts=[]; for(let i=0;i<=6;i++){ const a=-1.25+2.55*i/6; pts.push(T([q*(0.088+Math.cos(a)*0.040)*sc,(0.150+Math.sin(a)*0.050)*sc,0])); }
        G.sweep(along(pts,[[0,0.007,0.007],[0.02,0.008,0.008],[0.10,0.008,0.008],[0.135,0.007,0.007]].map(r=>[r[0]*sc,r[1]*sc,r[2]*sc,0]),[0,1,0],null),6,0,2*PI,()=>[m,null,[0,0,f,K.metal],[b,b,0]],g0+27); } });
    hold(RHA,(T,b)=>{ const R=[[-0.248,0.000],[-0.246,0.036],[-0.240,0.044],[-0.200,0.046],[-0.110,0.046],[-0.085,0.044],[-0.060,0.038],[-0.038,0.026],[-0.018,0.018],[0.040,0.0155],[0.054,0.0172],[0.060,0.0140],[0.064,0.000]];
      lathe(T,b,R,1,i=>{ const y=R[i][0]; return y>-0.03?[[0.80,0.56,0.16],K.metal]:(y<-0.105&&y>-0.205?[[0.62,0.55,0.40],K.plain]:[[0.012,0.040,0.020],K.glass]); },g0+28); }); }
  else if(o.phone) hold(o.phone===1?RHA:LHA,(T,b)=>{ const sc=o.scr; G.box((x,y,z)=>T([x*0.037,0.030+y*0.075,z*0.0045]),()=>[0.025,0.025,0.028],()=>[0,0,f,K.plain],[b,b,0],g0+28);
    /* the screen (the stage on it: brighter at the top), inside its black edge */ const q=[]; for(let j=0;j<2;j++) for(let i=0;i<2;i++) q.push(G.v(T([(i?1:-1)*0.032,0.030+(j?1:-1)*0.068,-0.0047]),shade(sc,j?1.25:0.55),null,[0,0,f,K.screen],[b,b,0],g0+35)); G.tri(q[0],q[1],q[3],T([0,0.03,0.02])); G.tri(q[0],q[3],q[2],T([0,0.03,0.02])); });   /* (the screen to him: the hand's back-of-the-fingers side) */
}

/* ---------------- the material: Lambert (cheap on every tier), skinned from the bone texture, the gear painted from the atlas, metal and glass that catch the lamps, lit screens ---------------- */
const VS_HEAD=`attribute vec4 aPW; attribute vec3 aPS; uniform highp sampler2D uBone; uniform vec3 uPC[27]; varying vec4 vPW; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec2 vPN;
mat4 pmBone(float i){ int j=int(i+0.5)*3, w=textureSize(uBone,0).x; ivec2 q=ivec2(j%w,j/w); vec4 a=texelFetch(uBone,q,0), b=texelFetch(uBone,ivec2((j+1)%w,(j+1)/w),0), c=texelFetch(uBone,ivec2((j+2)%w,(j+2)/w),0); return mat4(a.x,b.x,c.x,0.0,a.y,b.y,c.y,0.0,a.z,b.z,c.z,0.0,a.w,b.w,c.w,1.0); }`;
const VS_SKIN=`mat4 pmA=pmBone(aPS.x), pmB=pmBone(aPS.y); vec3 objectNormal=normalize(mix(mat3(pmA)*normal,mat3(pmB)*normal,aPS.z));
{ vPW=aPW; vPN=uv; int f=min(int(aPW.z+0.5),2); float kd=aPW.w; int s=(kd>2.5&&kd<3.5)?1:((kd>4.5&&kd<5.5)?2:0); vC1=uPC[f*9+s*3]; vC2=uPC[f*9+s*3+1]; vC3=uPC[f*9+s*3+2]; }
#ifdef USE_TANGENT
vec3 objectTangent=vec3(tangent.xyz);
#endif`;
const FS_HEAD=`uniform sampler2D uGear; uniform vec4 uNum; uniform vec3 uKey; uniform float uPodLit; uniform float uFanLit; uniform float uFanDim; varying vec4 vPW; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec2 vPN;`;
/* after color_fragment: the gear's weights in his colours (the vertex colour is the cloth's own shade), the number on his chest from the podium's atlas */
const FS_GEAR=`{ float kd=vPW.w;
  if(kd>0.5&&kd<5.5){ vec4 g=texture2D(uGear,vPW.xy); vec3 c=(vC1*g.r+vC2*g.g+vC3*g.b)*0.84+vec3(0.70,0.71,0.73)*g.a+vec3(0.0085);
    diffuseColor.rgb=c*vColor;
#ifdef USE_MAP
    if(kd<1.5){ vec2 q=(vPN-uNum.xy)/uNum.zw; if(q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0){ float f=floor(vPW.z+0.5); vec4 t=texture2D(map,vec2((512.0+f*170.0+q.x*170.0)/1024.0,1.0-(384.0+(1.0-q.y)*128.0)/512.0)); diffuseColor.rgb=mix(diffuseColor.rgb,t.rgb*0.9,t.a); } }
#endif
  }
  if(kd>6.5&&kd<10.5) diffuseColor.rgb*=kd<7.5?0.30:(kd<9.5?0.55:0.2); }`;
/* after emissivemap_fragment: the stage's lamps (front, above: the riders), the metal's and the glass's shine (a studio of lamps reflected), the skin's warmth, the screens */
const FS_LIT=`{ float kd=vPW.w; vec3 nV=normal, vV=normalize(vViewPosition); float l=max(0.0,dot(nV,uKey)), fan=step(2.5,vPW.z); diffuseColor.rgb*=mix(1.0,uFanDim,fan);
  totalEmissiveRadiance+=diffuseColor.rgb*mix(uPodLit*(0.22+0.78*l),uFanLit*(0.35+0.65*pow(1.0-max(0.0,dot(nV,vV)),2.0)),fan);
  if((kd>6.5&&kd<9.5)||kd>10.5){ vec3 r=reflect(-vV,nV); float up=r.y, band=smoothstep(0.55,0.9,up)*(0.6+0.4*sin(r.x*9.0+1.3)*sin(r.x*9.0+1.3)), hz=exp(-pow((up-0.08)*7.0,2.0))*0.35, fr=pow(1.0-max(0.0,dot(nV,vV)),3.0), sp=pow(max(0.0,dot(r,uKey)),48.0);
    vec3 env=vec3(0.02)+vec3(1.0,0.96,0.88)*(band*1.6+hz)+vec3(1.0)*sp*3.0;
    if(kd>10.5) totalEmissiveRadiance+=env*(0.030+0.26*fr)+vec3(1.0)*sp*0.45;   /* (the painted shell: a hard gloss) */
    else if(kd<7.5) totalEmissiveRadiance+=vColor*env*1.1+vColor*fr*0.4;
    else if(kd<8.5) totalEmissiveRadiance+=env*(0.03+0.30*fr)*vec3(0.75,0.9,0.8)+vec3(1.0)*sp*1.2;
    else totalEmissiveRadiance+=env*mix(vec3(0.55,0.65,0.85),vColor*3.2,step(0.07,max(vColor.r,max(vColor.g,vColor.b))))*(0.18+0.5*fr); }
  if(kd>5.5&&kd<6.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(0.06,0.025,0.015);
  if(kd>9.5&&kd<10.5) totalEmissiveRadiance+=vColor*0.5; }`;

/* ---------------- who they are, from a name or a seat (the same man looks the same every time) ---------------- */
const hsh=s=>{ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619)>>>0; h^=h>>>13; h=Math.imul(h,1540483477)>>>0; return (h^h>>>15)>>>0; };
const SKIN=["#d7a58a","#c99376","#b98264","#e0b49a","#a8714f","#cf9f86","#8f5e43","#c08a6a","#6e4632","#e3bca2"], HAIR=["#2a1d14","#3b2a1e","#151110","#6b5a4a","#4a3526","#8a6a44","#1c1612","#a08766"];
const TOPS=["#1c1d21","#2a2d33","#3b3f46","#1f2a3d","#4a3b2c","#3c4a2f","#5a1f22","#6b6f75","#2e3f5c","#8a8d91","#cfcfcc","#24344f","#2b2b2e","#5b4a3a"], FTOPS=TOPS.filter(c=>!/^#(8a8d91|cfcfcc|6b6f75)$/.test(c)), PANTS=["#1d2738","#232323","#3a3a3a","#4a4234","#263248","#2f2f33","#1f2c44"];
const SHOES=["#d9d9d6","#1b1b1d","#5a5d62","#2b2b2e","#8c8f94"], CAPS=["#151517","#1e2b45","#7a1c1c","#cfcfcf","#2d3b2a","#3a2a1e","#16233a"];

export function createMen(o){
  const lo=!!o.lo, yr=o.year||2025, riders=o.riders, fans=o.fans||[], G=Geo(), U={};
  const wear=gearSet(riders.map(r=>r?{name:r.name,num:String(r.num),color:r.color}:{name:"-",num:"999",color:"#888888"}),yr);
  const PC=[]; for(let i=0;i<27;i++) PC.push(new THREE.Color(0.5,0.5,0.5));
  const FIG=[];
  for(let k=0;k<3;k++){ const r=riders[k]; if(!r){ FIG.push(null); continue; } const w=wear[k], h=hsh(r.name+"|"+r.num), sty=w.sty, bt=(sty>>8)&3, sw=((sty>>12)&1)===1;
    const C=w.c.map(c=>new THREE.Color(c[0],c[1],c[2])), m=new THREE.Color(0.0116,0.0103,0.0103), e=bt===0?new THREE.Color(0.030,0.028,0.028):bt===1?new THREE.Color(0.052,0.052,0.056):(bt===2?new THREE.Color(0.02,0.02,0.02).lerp(C[2],0.30):new THREE.Color(0.02,0.02,0.02).lerp(C[1],0.30));
    [C[0],C[1],C[2],sw?C[1]:C[0],sw?C[0]:C[1],C[2],m,e,C[2]].forEach((c,i)=>PC[k*9+i].copy(c));
    const capC=(h>>>3)%3===0?[0.85,0.85,0.86]:(h>>>3)%3===1?[0.03,0.03,0.035]:[C[0].r,C[0].g,C[0].b];
    const helm=(OLD.cur()||{}).open?null:helmPaint(w.sty,w.c[0],w.c[1],w.c[2],yr);   /* (the open-face years keep the plain one) */
    buildMan(G,k,{helm,lay:w.lay,skin:hexL(SKIN[h%8]),hair:hexL(HAIR[(h>>>5)%7]),stub:0.86+0.12*((h>>>9)%4)/3,cap:capC,metal:k===0?[1.0,0.70,0.22]:k===1?[0.80,0.82,0.86]:[0.74,0.42,0.20],tsc:k===0?1.12:k===1?1.0:0.94,
      shape:{sh:0.97+0.07*((h>>>12)%5)/4,bulk:0.96+0.08*((h>>>15)%5)/4,belly:0.97+0.06*((h>>>18)%3)/2,chest:0.98+0.05*((h>>>20)%3)/2,arm:0.97+0.06*((h>>>22)%3)/2}},lo);
    FIG.push({k,h,fan:false,helm:!!helm,style:(h>>>24)%3,scale:0.955+0.075*((h>>>26)%5)/4,energy:0.75+0.25*((h>>>28)%4)/3,lean:(h>>>14)&1?1:-1,pl:o.places[k]}); }
  fans.forEach((fn,i)=>{ const k=3+i, h=hsh("fan|"+(fn.seed|0)+"|"+i), pick=(a,sh)=>a[(h>>>sh)%a.length], top=hexL(pick(FTOPS,2)), hood=((h>>>6)&3)===0, hwq=(h>>>8)%10, hw=hwq<4?0:hwq<7?1:hwq<9?2:3;
    const type=((h>>>12)%20), ty=type<9?0:type<12?1:type<15?3:type<17?2:type<19?4:5;   /* 0 films, 1 films high, 2 a fist, 3 claps, 4 watches, 5 both arms up */
    buildMan(G,k,{fan:true,skin:hexL(pick(SKIN,16)),hair:hexL(pick(HAIR,19)),stub:0.95,hv:0.98+0.04*((h>>>22)&1),top,top2:shade(top,0.9),hood,pants:hexL(pick(PANTS,23)),shoe:hexL(pick(SHOES,26)),sole:((h>>>27)&1)?[0.8,0.8,0.78]:[0.06,0.06,0.06],
      sleeve:hood||((h>>>28)&1)?9:0.19,hw,cap:hexL(pick(CAPS,29)),phone:ty<2?(((h>>>30)&1)&&ty===0?2:1):0,scr:[[0.16,0.24,0.50],[0.40,0.30,0.18],[0.14,0.18,0.30],[0.30,0.34,0.52]][(h>>>4)&3],
      shape:{sh:0.95+0.10*((h>>>3)%5)/4,bulk:0.94+0.20*((h>>>9)%5)/4,belly:0.96+0.16*((h>>>13)%4)/3,chest:0.97+0.08*((h>>>17)%3)/2,arm:0.95+0.10*((h>>>21)%3)/2}},true);
    FIG.push({k,h,fan:true,type:ty,phone:ty<2?(((h>>>30)&1)&&ty===0?2:1):0,scale:[0.85,0.90,0.94,0.97,1.0,1.02,1.05,1.08][(h>>>24)&7],energy:0.6+0.4*((h>>>11)%4)/3,lean:(h>>>15)&1?1:-1,pl:fn}); });
  const geo=G.build(), NF=FIG.length;
  /* the bones: 3 texels (the rows of a 3 x 4 matrix) a bone, 17 a body, rows of at most 1023 */
  const NBT=NF*NB, TW=Math.min(NBT*3,1023), TH=Math.ceil(NBT*3/TW), bd=new Float32Array(TW*TH*4), bt=new THREE.DataTexture(bd,TW,TH,THREE.RGBAFormat,THREE.FloatType); bt.minFilter=bt.magFilter=THREE.NearestFilter; bt.generateMipmaps=false; bt.needsUpdate=true;
  for(let i=0;i<NBT;i++){ bd[i*12]=1; bd[i*12+5]=1; bd[i*12+10]=1; }
  const gear=gearTexture(yr,o.gearScale||1);
  Object.assign(U,{uBone:{value:bt},uPC:{value:PC},uGear:{value:gear},uNum:{value:new THREE.Vector4(-0.098,1.225,0.196,0.150)},uKey:{value:new THREE.Vector3(0,0.5,0.86)},uPodLit:{value:0.2},uFanLit:{value:0.10},uFanDim:{value:o.dark?0.34:0.55}});
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,map:o.map||null});
  mat.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+VS_HEAD).replace("#include <beginnormal_vertex>",VS_SKIN).replace("#include <begin_vertex>","vec3 transformed=mix((pmA*vec4(position,1.0)).xyz,(pmB*vec4(position,1.0)).xyz,aPS.z);");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+FS_HEAD).replace("#include <map_fragment>","").replace("#include <color_fragment>","#include <color_fragment>\n"+FS_GEAR).replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n"+FS_LIT); };
  mat.customProgramCacheKey=()=>"mx-podium-men4";
  const mesh=new THREE.Mesh(geo,mat); mesh.name="mx-podium-men"; mesh.frustumCulled=false;

  /* ---------------- the pose: nothing is made here, every vector and turn is one of these, written in place ---------------- */
  const V=()=>[0,0,0], Mx=()=>[1,0,0,0,1,0,0,0,1];
  const vset=(o,x,y,z)=>{ o[0]=x; o[1]=y; o[2]=z; return o; }, vcp=(o,a)=>vset(o,a[0],a[1],a[2]), vadd=(o,a,b)=>vset(o,a[0]+b[0],a[1]+b[1],a[2]+b[2]), vsub=(o,a,b)=>vset(o,a[0]-b[0],a[1]-b[1],a[2]-b[2]), vmul=(o,a,s)=>vset(o,a[0]*s,a[1]*s,a[2]*s);
  const vlen=a=>Math.hypot(a[0],a[1],a[2]), vnrm=(o,a)=>{ const l=vlen(a)||1; return vset(o,a[0]/l,a[1]/l,a[2]/l); }, vcrs=(o,a,b)=>vset(o,a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const vperp=(o,v,d)=>{ const k=dot(v,d); vset(o,v[0]-d[0]*k,v[1]-d[1]*k,v[2]-d[2]*k); return vnrm(o,o); }, vmix=(o,a,b,w)=>vset(o,a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w);
  const mmul=(o,A,B)=>{ const a=A[0]*B[0]+A[1]*B[3]+A[2]*B[6], b=A[0]*B[1]+A[1]*B[4]+A[2]*B[7], c=A[0]*B[2]+A[1]*B[5]+A[2]*B[8], d=A[3]*B[0]+A[4]*B[3]+A[5]*B[6], e=A[3]*B[1]+A[4]*B[4]+A[5]*B[7], f=A[3]*B[2]+A[4]*B[5]+A[5]*B[8], g=A[6]*B[0]+A[7]*B[3]+A[8]*B[6], h=A[6]*B[1]+A[7]*B[4]+A[8]*B[7], i=A[6]*B[2]+A[7]*B[5]+A[8]*B[8];
    o[0]=a; o[1]=b; o[2]=c; o[3]=d; o[4]=e; o[5]=f; o[6]=g; o[7]=h; o[8]=i; return o; };
  const mvec=(o,A,v)=>vset(o,A[0]*v[0]+A[1]*v[1]+A[2]*v[2],A[3]*v[0]+A[4]*v[1]+A[5]*v[2],A[6]*v[0]+A[7]*v[1]+A[8]*v[2]);
  const mset=(o,a,b,c,d,e,f,g,h,i)=>{ o[0]=a; o[1]=b; o[2]=c; o[3]=d; o[4]=e; o[5]=f; o[6]=g; o[7]=h; o[8]=i; return o; };
  const ER=[Mx(),Mx(),Mx()], meul=(o,y,p,r)=>{ const cy=Math.cos(y), sy=Math.sin(y), cp=Math.cos(p), sp=Math.sin(p), cr=Math.cos(r), sr=Math.sin(r);
    mset(ER[0],cy,0,sy,0,1,0,-sy,0,cy); mset(ER[1],1,0,0,0,cp,-sp,0,sp,cp); mset(ER[2],cr,-sr,0,sr,cr,0,0,0,1); mmul(o,ER[0],ER[1]); return mmul(o,o,ER[2]); };
  const mcols=(o,a,b,c)=>mset(o,a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2]);
  /* the rest frames of the limbs: bone, hinge (crs(bone, forward)), the frame's transpose for each of the two bones */
  const basis=(o,d,h,e1,e2,e3)=>{ vnrm(e2,d); vperp(e1,h,e2); vcrs(e3,e1,e2); return mcols(o,e1,e2,e3); };
  const REST={}; for(const [a,b,c] of [[RUA,RFA,RHA],[LUA,LFA,LHA],[RTH,RSH,RFT],[LTH,LSH,LFT]]){ const d0=nrm(sub(JB[b],JB[a])), d1=nrm(sub(JB[c],JB[b])), h=nrm(crs(d0,[0,0,1])), B0=Mx(), B1=Mx();
    basis(B0,d0,h,V(),V(),V()); basis(B1,d1,h,V(),V(),V()); const T0=mset(Mx(),B0[0],B0[3],B0[6],B0[1],B0[4],B0[7],B0[2],B0[5],B0[8]), T1=mset(Mx(),B1[0],B1[3],B1[6],B1[1],B1[4],B1[7],B1[2],B1[5],B1[8]); REST[a]={T0,T1,sg:dot(crs(d0,d1),h)<0?-1:1}; }
  const t1=V(),t2=V(),t3=V(),t4=V(),t5=V(),t6=V(),t7=V(),e1=V(),e2=V(),e3=V(),h1=V(),h2=V(),h3=V(),MB=Mx(),Z0=[0,0,-1];
  /* two bones from S to T (lengths a, b), the middle joint towards the pole: Mo, Eo */
  function ik(Mo,Eo,S,T,a,b,pole){ vsub(t1,T,S); let l=vlen(t1); if(l>1e-6) vmul(t1,t1,1/l); else vset(t1,0,-1,0); l=clamp(l,Math.abs(a-b)+0.01,a+b-0.002);
    const ca=clamp((a*a+l*l-b*b)/(2*a*l),-1,1), sa=Math.sqrt(1-ca*ca); vperp(t2,pole,t1); vset(Mo,S[0]+(t1[0]*ca+t2[0]*sa)*a,S[1]+(t1[1]*ca+t2[1]*sa)*a,S[2]+(t1[2]*ca+t2[2]*sa)*a); vset(Eo,S[0]+t1[0]*l,S[1]+t1[1]*l,S[2]+t1[2]*l); }
  /* one limb: root joint a at P0, to the target T past the pole: the bones a and a+1 (the rest frame turned onto the posed one about one hinge: no twist), Eo the end */
  function limb(q,a,P0,T,pole,L1,L2,Eo){ const RS=REST[a]; ik(t3,Eo,P0,T,L1,L2,pole); vsub(t4,t3,P0); vnrm(t4,t4); vsub(t5,Eo,t3); vnrm(t5,t5); vcrs(t6,t4,t5); if(vlen(t6)<1e-4){ vperp(t7,pole,t4); vcrs(t6,t4,t7); } vnrm(t6,t6); vmul(t6,t6,RS.sg);
    basis(MB,t4,t6,e1,e2,e3); mmul(q.R[a],MB,RS.T0); vcp(q.T[a],P0); basis(MB,t5,t6,e1,e2,e3); mmul(q.R[a+1],MB,RS.T1); vcp(q.T[a+1],t3); return Eo; }
  /* the hand: what it holds points along ax; the fingers as near the forearm's way as that lets them */
  function hand(q,hb,W,F,ax){ vnrm(h3,ax); const k=dot(F,h3); vset(h2,F[0]-h3[0]*k,F[1]-h3[1]*k,F[2]-h3[2]*k); if(vlen(h2)<1e-3) vperp(h2,Z0,h3); vnrm(h2,h2); vmul(h2,h2,-1); vcrs(h1,h2,h3); mcols(q.R[hb],h1,h2,h3); vcp(q.T[hb],W); }
  const ph=(t,a,b)=>sstep(a,b,t);
  /* the plan: where the hands go in the chest's frame (origin at the chest joint) with the axis of what they hold and the elbow's pole; the turn, the lean and the bounce of the body */
  const P={pL:V(),aL:V(),poL:V(),pR:V(),aR:V(),poR:V(),up:0,shake:0,spray:0,drink:0,yaw:0,bob:0,look:0,nod:0}, w1=V(), w2=V(), w3=V();
  const C_REST=[0.11,0.00,0.28], C_HIP=[0.27,-0.36,0.10], C_SIDE=[-0.24,-0.43,0.08], C_VUP=[-0.10,0.78,0.12], C_VUPH=[-0.25,0.75,0.12], A_REST=[0.05,1,0.25], A_SIDE=[0.1,0.45,0.89], A_UP=[0,1,0.2], A_SPRAY=[0,0.62,1], A_DRINK=[0.05,-0.42,-0.9];
  const PO_REST=[0.9,-0.6,-0.4], PO_UPW=[1,0.15,0.35], PO_UPO=[1,-0.4,0.1], PO_SIDE=[-0.3,-1,-0.6], PO_V=[-1,0.2,0.3], PO_SH=[-0.8,-1,-0.1], PO_SP=[-0.7,-1,0], PO_DR=[-1,-0.4,0.4];
  function planRider(M,t){ const s=M.style, en=M.energy, k=M.k, d=k===0?0:k===1?0.35:0.65;
    const up=ph(t,0.55+d,1.35+d)*(1-ph(t,2.35+d*0.5,2.9+d*0.5)), pump=up*ph(t,1.5+d,1.7+d)*Math.sin((t-1.5-d)*7.5)*0.05*en, two=k===0&&s===1?up:0;
    const shake=ph(t,2.45+d*0.4,2.75+d*0.4)*(1-ph(t,3.15+d*0.3,3.35+d*0.3)), spray=ph(t,3.15+d*0.3,3.45+d*0.3)*(1-ph(t,k===0?6.15:6.9,k===0?6.45:7.2)), drink=k===0&&!M.helm?ph(t,6.2,6.6):0, cheer=k===0&&M.helm?ph(t,6.3,6.9):0, VU=M.helm?C_VUPH:C_VUP;   /* (a man in his helmet does not drink: the bottle goes up beside the trophy, clear of the shell) */
    M.spray=spray*(drink>0.5?0:1);
    /* the trophy: at his chest, up (the winner over his head, the others up and out to the side), then down to his hip while the bottle works */
    if(k===0) vset(w1,M.helm?0.22:0.06,(M.helm?0.77:0.80)+pump,0.10); else vset(w1,0.30,0.62+pump*0.6,0.10);
    vmix(P.pL,C_REST,w1,up); vmix(P.pL,P.pL,C_HIP,ph(t,2.35+d*0.5,2.9+d*0.5));
    if(k===0) vset(w2,0.06,1,0.08); else vset(w2,0.25,1,0.10); vmix(P.aL,A_REST,w2,up); vnrm(P.aL,P.aL); vmix(P.poL,PO_REST,k===0?PO_UPW:PO_UPO,up); vnrm(P.poL,P.poL);
    /* the bottle: at his side (the winner's V: up with the trophy), shaken in front of the chest, sprayed forward and up along his look, to the mouth */
    vmix(P.pR,C_SIDE,VU,two); vset(w1,-0.05,0.02+Math.sin(t*41)*0.055*shake*en,0.33); vmix(P.pR,P.pR,w1,shake); vset(w1,-0.24,0.20+0.06*Math.sin(t*2.3+k),0.44); vmix(P.pR,P.pR,w1,spray); vset(w1,-0.01,0.36,0.19); vmix(P.pR,P.pR,w1,drink); vmix(P.pR,P.pR,VU,cheer);
    vmix(P.aR,A_SIDE,A_UP,two); vnrm(P.aR,P.aR); vset(w1,0.12,0.95+0.15*Math.sin(t*41),0.25); vmix(P.aR,P.aR,w1,shake); vnrm(P.aR,P.aR); vmix(P.aR,P.aR,A_SPRAY,spray); vnrm(P.aR,P.aR); vmix(P.aR,P.aR,A_DRINK,drink); vnrm(P.aR,P.aR); vmix(P.aR,P.aR,A_UP,cheer); vnrm(P.aR,P.aR);
    vmix(P.poR,PO_SIDE,PO_V,two); vmix(P.poR,P.poR,PO_SH,shake); vmix(P.poR,P.poR,PO_SP,spray); vmix(P.poR,P.poR,PO_DR,drink); vmix(P.poR,P.poR,PO_V,cheer); vnrm(P.poR,P.poR);
    P.up=up; P.shake=shake; P.spray=spray; P.drink=drink;
    /* where he turns while he sprays: the winner over the people and to each side, the others at him; the knees with the shaking */
    P.yaw=k===0?spray*Math.sin((t-3.3)*0.55*PI)*0.55:spray*((k===1?0.71:-0.71)+0.25*Math.sin((t-3.3)*1.7+k)); P.yaw+=0.06*Math.sin(t*0.7+k*2.1);
    P.bob=0.022*shake*en*(0.5+0.5*Math.sin(t*41))+0.03*spray*(0.5+0.5*Math.sin(t*3.1+k))+0.012*up;
    P.look=(k===0?0:(k===1?0.5:-0.5))*(1-spray)*(1-up)*sstep(0.6,1.0,Math.sin(t*0.5+k*1.7)); P.nod=-0.32*up*(k===0?1:0.6)-0.55*drink+0.05; }
  const F_SIDE_R=[-0.22,-0.42,0.06], F_SIDE_L=[0.22,-0.42,0.06], F_AX=[0,0.25,1], F_PO_R=[-0.3,-1,-0.5], F_PO_L=[0.3,-1,-0.5];
  function planFan(M,t){ const ty=M.type, en=M.energy, k=M.k, ph0=(M.h>>>4)%100*0.0628, beat=Math.sin(t*(2.2+0.6*en)+ph0);
    vcp(P.pR,F_SIDE_R); vcp(P.pL,F_SIDE_L); vcp(P.aR,F_AX); vcp(P.aL,F_AX); vcp(P.poR,F_PO_R); vcp(P.poL,F_PO_L); P.up=0; P.shake=0; P.spray=0; P.drink=0; P.bob=0; M.spray=0;
    const ph1=M.phone===2?P.pL:P.pR, pa=M.phone===2?P.aL:P.aR, po=M.phone===2?P.poL:P.poR, sd=M.phone===2?1:-1;
    if(ty===0){ vset(ph1,sd*0.07,0.40+0.015*Math.sin(t*0.9+ph0),0.34); vset(pa,sd*0.08,1,-0.12); vset(po,sd*0.9,-0.6,-0.2); }   /* (filming: the phone held up in front of his face, the screen to him) */
    else if(ty===1){ vset(ph1,sd*0.05,0.74,0.22); vset(pa,0,1,-0.18); vset(po,sd*1,0.1,0.25); }                                         /* (filming over the heads in front) */
    else if(ty===2){ vset(P.pR,-0.16,0.66+0.07*Math.max(0,beat)*en,0.14); vset(P.poR,-1,0,0.3); P.bob=0.02*Math.max(0,beat); }         /* (a fist up, pumping) */
    else if(ty===3){ const c=0.5+0.5*Math.sin(t*(4.2+en*1.5)+ph0), sep=0.025+0.07*c; vset(P.pR,-sep,0.10,0.30); vset(P.pL,sep,0.10,0.30); vset(P.aR,0.3,1,0.2); vset(P.aL,-0.3,1,0.2); vset(P.poR,-0.7,-1,0); vset(P.poL,0.7,-1,0); }   /* (clapping) */
    else if(ty===5){ vset(P.pR,-0.22,0.70+0.05*beat,0.10); vset(P.pL,0.22,0.70-0.05*beat,0.10); vset(P.poR,-1,0,0.2); vset(P.poL,1,0,0.2); P.bob=0.025*Math.max(0,beat); }   /* (both arms up: the odd one) */
    else { if((M.h>>>7)&1){ vset(P.pL,0.20,-0.20,-0.02); vset(P.poL,1,-0.2,-0.6); } }   /* (watching; a hand on the hip) */
    vnrm(P.aR,P.aR); vnrm(P.aL,P.aL); vnrm(P.poR,P.poR); vnrm(P.poL,P.poL);
    P.yaw=0.10*Math.sin(t*0.4+ph0); P.look=0.08*Math.sin(t*0.6+ph0*2); P.nod=ty===1||ty===5?-0.12:0.04; }
  /* the bodies' solved joints (local), each kept */
  const Q=FIG.map(()=>{ const q={R:[],T:[],mouth:V(),dir:[0,0,1],hip:V(),wMouth:V(),wDir:V(),wHip:V(),spray:0}; for(let b=0;b<NB;b++){ q.R.push(Mx()); q.T.push(V()); } return q; });
  const RP=Mx(), MS=Mx(), fR=V(), fL=V(), At=V(), Hp=V(), pole=V(), pel=V(), S0=V(), Fc=V(), W=V(), E=V(), Fd=V(), ax=V(), po=V(), jo=V();
  function poseBody(M,t){ const q=Q[M.k], en=M.energy, lean=M.lean; if(M.fan) planFan(M,t); else planRider(M,t);
    const wt=lean*(0.55+0.45*Math.sin(t*0.35+M.k*1.3));   /* (where his weight is: -1 his right leg, 1 his left) */
    /* the feet, planted where he stands (the free one a little forward and turned out) */
    const fw=0.150+0.03*((M.h>>>6)&3)/3; vset(fR,-fw,0,lean>0?0.05:-0.01); vset(fL,fw,0,lean>0?-0.01:0.05); const yR=-0.16, yL=0.16;
    /* the hips: over the leg that carries him, dropped on the other side, turned a third of the way to where he looks; as high as that leg allows, less what the knees give */
    const sx=wt*0.035, pr=wt*0.065, pp=0.04-0.05*P.up-0.03*P.drink; meul(RP,P.yaw*0.30,pp,pr);
    const wl=wt<0?RTH:LTH, ol=wt<0?LTH:RTH, wf=wt<0?fR:fL, of=wt<0?fL:fR, DL=(L_TH+L_SH)*0.993;
    vsub(jo,JB[wl],JB[PEL]); mvec(jo,RP,jo); const hx=sx+jo[0], hz=0.012+jo[2], dy=Math.sqrt(Math.max(0.2,DL*DL-(hx-wf[0])*(hx-wf[0])-(hz-wf[2])*(hz-wf[2])));
    let py=JB[RFT][1]+dy-jo[1]-P.bob; vsub(jo,JB[ol],JB[PEL]); mvec(jo,RP,jo); const d2=Math.hypot(sx+jo[0]-of[0],py+jo[1]-JB[RFT][1],0.012+jo[2]-of[2]); if(d2>DL) py-=d2-DL;
    vset(pel,sx,py,0.012); for(let i=0;i<9;i++) q.R[PEL][i]=RP[i]; vcp(q.T[PEL],pel);
    /* the belly and the chest: the rest of the turn, the answer to the hips' tilt, a lean back under the trophy and when he drinks, breathing */
    const br=0.012*Math.sin(t*1.9+M.k);
    meul(MS,P.yaw*0.30,-0.05-0.04*P.up+0.02*P.shake,-pr*0.55); mmul(q.R[SPN],RP,MS); vsub(jo,JB[SPN],JB[PEL]); mvec(jo,RP,jo); vadd(q.T[SPN],pel,jo);
    meul(MS,P.yaw*0.40,-0.04-0.06*P.up-0.08*P.drink+br,-pr*0.45+0.05*P.spray*Math.sin(t*2.3)); mmul(q.R[CHS],q.R[SPN],MS); vsub(jo,JB[CHS],JB[SPN]); mvec(jo,q.R[SPN],jo); vadd(q.T[CHS],q.T[SPN],jo);
    /* the head: where the plan looks */
    meul(MS,P.look*0.4,P.nod*0.4,0); mmul(q.R[NCK],q.R[CHS],MS); vsub(jo,JB[NCK],JB[CHS]); mvec(jo,q.R[CHS],jo); vadd(q.T[NCK],q.T[CHS],jo);
    meul(MS,P.look*0.6,P.nod*0.6,0.03*Math.sin(t*0.9+M.k)); mmul(q.R[HED],q.R[NCK],MS); vsub(jo,JB[HED],JB[NCK]); mvec(jo,q.R[NCK],jo); vadd(q.T[HED],q.T[NCK],jo);
    /* the legs: the knees go forward and a little out; the feet flat, turned out */
    for(let s=-1;s<=1;s+=2){ const TH=s<0?RTH:LTH, F=s<0?fR:fL, fy=s<0?yR:yL; vsub(jo,JB[TH],JB[PEL]); mvec(jo,RP,jo); vadd(Hp,pel,jo); vset(At,F[0],JB[RFT][1],F[2]);
      vset(pole,s*0.25,0,1); mvec(pole,RP,pole); pole[0]+=Math.sin(fy)*0.3; vnrm(pole,pole);
      limb(q,TH,Hp,At,pole,L_TH,L_SH,E); const c=Math.cos(fy), sn=Math.sin(fy); mset(q.R[TH+2],c,0,sn,0,1,0,-sn,0,c); vcp(q.T[TH+2],E); }
    /* the arms: the shoulder from the chest (it rises with the arm), the fist where the plan says, the wrist turned for what it holds; twice: first to the fist with a straight wrist, then to the wrist the turned hand leaves */
    const RC=q.R[CHS], C0=q.T[CHS];
    for(let s=-1;s<=1;s+=2){ const UA=s<0?RUA:LUA, HA=UA+2, pl=s<0?P.pR:P.pL, raise=sstep(0.15,0.75,pl[1]); mvec(ax,RC,s<0?P.aR:P.aL); mvec(po,RC,s<0?P.poR:P.poL);
      vsub(jo,JB[UA],JB[CHS]); jo[0]+=s*-0.008*raise; jo[1]+=0.035*raise; mvec(jo,RC,jo); vadd(S0,C0,jo); mvec(jo,RC,pl); vadd(Fc,C0,jo);
      limb(q,UA,S0,Fc,po,L_UA,L_FA+0.075,E); vsub(Fd,E,q.T[UA+1]); vnrm(Fd,Fd); hand(q,HA,E,Fd,ax);
      mvec(jo,q.R[HA],FIST); vsub(W,Fc,jo); limb(q,UA,S0,W,po,L_UA,L_FA,E); vsub(Fd,E,q.T[UA+1]); vnrm(Fd,Fd); hand(q,HA,E,Fd,ax);
      if(M.fan?M.phone===(s<0?1:2):s<0){ const d=M.fan?0.088:MOUTH; mvec(jo,q.R[HA],FIST); vadd(jo,E,jo); vset(q.mouth,jo[0]+ax[0]*d,jo[1]+ax[1]*d,jo[2]+ax[2]*d); vcp(q.dir,ax); } }   /* (the bottle's mouth; a person's phone: where its flash is) */
    q.spray=M.spray||0; vset(q.hip,pel[0],0,pel[2]); }
  /* the bone texture: his place (block top or the floor, turned, his size), then each bone's rotation and its joint: p' = R s (p - rest joint) + joint */
  const RY=Mx(), RW=Mx(), TT=V(), JS=V();
  function upload(M){ const q=Q[M.k], pl=M.pl, s=M.scale, c=Math.cos(pl.yaw||0), sn=Math.sin(pl.yaw||0); mset(RY,c,0,sn,0,1,0,-sn,0,c);
    for(let b=0;b<NB;b++){ mmul(RW,RY,q.R[b]); vmul(TT,q.T[b],s); mvec(TT,RY,TT); TT[0]+=pl.x; TT[1]+=pl.y; TT[2]+=pl.z; vmul(JS,JB[b],s); mvec(JS,RW,JS); const i=(M.k*NB+b)*12;
      for(let r=0;r<3;r++){ bd[i+r*4]=RW[r*3]*s; bd[i+r*4+1]=RW[r*3+1]*s; bd[i+r*4+2]=RW[r*3+2]*s; bd[i+r*4+3]=TT[r]-JS[r]; } }
    if(!M.fan||M.phone){ vmul(TT,q.mouth,s); mvec(q.wMouth,RY,TT); q.wMouth[0]+=pl.x; q.wMouth[1]+=pl.y; q.wMouth[2]+=pl.z; mvec(q.wDir,RY,q.dir); vmul(TT,q.hip,s); mvec(q.wHip,RY,TT); q.wHip[0]+=pl.x; q.wHip[1]+=pl.y; q.wHip[2]+=pl.z; } }
  function frame(t){ for(let i=0;i<NF;i++){ const M=FIG[i]; if(M){ poseBody(M,t); upload(M); } } bt.needsUpdate=true; }
  frame(0);
  return {mesh,mat,U,wear,frame,
    mouth:(k,p,d)=>{ const q=Q[k]; if(!FIG[k]) return 0; p.set(q.wMouth[0],q.wMouth[1],q.wMouth[2]); d.set(q.wDir[0],q.wDir[1],q.wDir[2]); return q.spray; },
    hips:(k,p)=>{ const q=Q[k]; if(!FIG[k]) return false; p.set(q.wHip[0],q.wHip[1],q.wHip[2]); return true; },
    phone:(i,p)=>{ const M=FIG[3+i], q=Q[3+i]; if(!M||!M.phone) return false; p.set(q.wMouth[0],q.wMouth[1],q.wMouth[2]); return true; },
    dispose:()=>{ geo.dispose(); mat.dispose(); bt.dispose(); }, tris:geo.index.count/3};
}
