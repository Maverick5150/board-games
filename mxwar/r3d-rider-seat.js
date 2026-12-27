/* MOTOCROSS WAR 3D — THE TROUSERS (the CEO, 2026-12-27: "the butt needs to look like a butt ... everything needs to look proportional"): hips, buttocks, crotch and both legs down into the boots as ONE closed skin.
   The old hips were a box with a flat bottom and the legs two pipes that came out of its front: a skirt from behind.
   Two shapes are modelled as a few soft bodies (hips, two buttocks, two thighs, melted together: a signed distance): the man STANDING (the rest pose) and the man ON THE BIKE (the thighs bent up 76 degrees and 15 out, measured
   from the game's own poses). One grid of rings lies on both: waist, hips, the fork (the crotch's seam, shared by both legs), thighs. The vertex carries the standing shape; aFing carries the way to the riding shape (w = 2),
   which the shader adds by how far the hip is bent (r3d-riders.js: mxBd): a round seat on the bike, a standing man's seat on the podium, no box, no hole and no knick between.
   trousers(lv) -> {n, P, N, D, K, C, F, I} (lv 0 near, 1 near on the Fire TV, 2 the far pack: no D, the riding shape itself). Made once per level (a few ms). */
const PI=Math.PI, cl=(x,a,b)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); }, mx=(a,b,t)=>a+(b-a)*t, G2=(x,w)=>Math.exp(-(x*x)/(w*w));
const smin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*0.25; };
const ell=(x,y,z,c,r)=>{ const a=(x-c[0])/r[0], b=(y-c[1])/r[1], d=(z-c[2])/r[2], k0=Math.hypot(a,b,d), k1=Math.hypot(a/r[0],b/r[1],d/r[2]); return k1>1e-9?k0*(k0-1)/k1:-Math.min(r[0],r[1],r[2]); };
const cone=(x,y,z,a,b,ra,rb)=>{ const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], t=cl(((x-a[0])*ux+(y-a[1])*uy+(z-a[2])*uz)/(ux*ux+uy*uy+uz*uz),0,1); return Math.hypot(x-a[0]-ux*t,y-a[1]-uy*t,z-a[2]-uz*t)-mx(ra,rb,t); };
/* the hip joint, the riding thigh against the hips (the bone's three axes as columns: front, up, side), the turn 1-cos the shader sees there */
const HIP=[0,-0.03,0.095];
const RX=[0.281,0.948,-0.149], RY=[-0.935,0.236,-0.264], RZ=[RX[1]*RY[2]-RX[2]*RY[1],RX[2]*RY[0]-RX[0]*RY[2],RX[0]*RY[1]-RX[1]*RY[0]]; export const SEAT_BD=1-RY[1];
/* the soft bodies: q 0 standing, 1 riding */
const POSE=[
 {core:[[0.000,0.050,0],[0.114,0.200,0.163]], glu:[[-0.052,-0.066,0.077],[0.102,0.112,0.080]], th:[[0.002,-0.060,0.089],[0.004,-0.300,0.095],0.095,0.0905], und:null, fork:[[-0.045,-0.085,0],[0.050,-0.070,0],0.050], kg:0.085, kt:0.055, kc:0.050, kl:0.030},
 {core:[[0.000,0.050,0],[0.114,0.200,0.163]], glu:[[-0.053,-0.062,0.079],[0.106,0.112,0.083]], th:[[0.006,-0.036,0.093],[0.006-RY[0]*0.27,-0.036-RY[1]*0.27,0.093-RY[2]*0.27],0.098,0.0905], und:[[0.000,-0.070,0.086],[0.090,0.066,0.078]], fork:[[-0.050,-0.080,0],[0.060,-0.060,0],0.052], kg:0.085, kt:0.062, kc:0.050, kl:0.030}];
function body(x,y,z,Q){ const one=w=>{ let d=ell(x,y,w,Q.glu[0],Q.glu[1]); if(Q.und) d=smin(d,ell(x,y,w,Q.und[0],Q.und[1]),0.05); return d; }, leg=w=>cone(x,y,w,Q.th[0],Q.th[1],Q.th[2],Q.th[3]);
  const g=smin(one(z),one(-z),Q.kg), t=smin(leg(z),leg(-z),Q.kl); return smin(smin(ell(x,y,z,Q.core[0],Q.core[1]),smin(g,t,Q.kt),Q.kc),cone(x,y,z,Q.fork[0],Q.fork[1],Q.fork[2],Q.fork[2]),0.04); }
const E=0.0015, grad=(p,Q)=>{ const x=p[0], y=p[1], z=p[2], a=body(x+E,y,z,Q)-body(x-E,y,z,Q), b=body(x,y+E,z,Q)-body(x,y-E,z,Q), c=body(x,y,z+E,Q)-body(x,y,z-E,Q), l=Math.hypot(a,b,c)||1; return [a/l,b/l,c/l]; };
const onto=(p,Q,n)=>{ for(let i=0;i<n;i++){ const d=body(p[0],p[1],p[2],Q); if(Math.abs(d)<2e-4) break; const g=grad(p,Q); p[0]-=g[0]*d*0.9; p[1]-=g[1]*d*0.9; p[2]-=g[2]*d*0.9; } return p; };
/* the legs below the thigh: height, middle, half depth, half width (a racer's trousers over a knee brace: thigh 18.5 cm, knee 17, the cloth bagging over the boot's top) and the knee's bones */
const LEG=[[-0.280,0.004,0.0930,0.0905,0],[-0.345,0.005,0.0895,0.0860,0.06],[-0.400,0.007,0.0870,0.0815,0.25],[-0.455,0.010,0.0880,0.0800,0.5],[-0.505,0.006,0.0840,0.0785,0.8],[-0.536,0.004,0.0825,0.0770,1],[-0.553,0.003,0.0745,0.0690,1],[-0.585,0.004,0.0670,0.0610,1]];   /* (the last two rows go down INSIDE the boot's collar: the cloth bags a little over it) */
/* per level: vertices round the outside of a half ring - 1 (M) and on the crotch's seam (K), the heights of the hips' rows, of the thigh's rows, which rows of LEG */
const LV=[{M:11,K:3,py:[0.060,0.018,-0.022,-0.062],ty:[-0.152,-0.205],leg:[0,1,2,3,4,5,6,7]},{M:7,K:2,py:[0.055,-0.005,-0.058],ty:[-0.165],leg:[0,2,3,5,6,7]},{M:6,K:1,py:[0.045,-0.035],ty:[],leg:[0,3,4,7]}];
/* the shirt over a lifted thigh: where a point of its front has to go so that it lies c metres on the riding body */
export const overThigh=(p,c)=>{ const q=[p[0],p[1],Math.abs(p[2])]; for(let i=0;i<14;i++){ const d=body(q[0],q[1],q[2],POSE[1])-c; if(d>-2e-4) break; const g=grad(q,POSE[1]); q[0]-=g[0]*d*0.8; q[1]-=g[1]*d*0.8; q[2]-=g[2]*d*0.8; } return [q[0]-p[0],q[1]-p[1],(p[2]<0?-q[2]:q[2])-p[2]]; };
/* how far a point lies outside the trousers in both shapes (the shirt's hem hangs on them: r3d-rider-model.js) */
export const offSeat=(x,y,z)=>{ const a=body(x,y,z,POSE[0]); return x<-0.02?Math.min(a,body(x,y,z,POSE[1])):a; };   /* (in front only the standing man: the lifted thighs are not the hem's) */
const CACHE=[];
export function trousers(lv){ if(CACHE[lv]) return CACHE[lv];
  const L=LV[lv], M=L.M, K=L.K, S=M+1+K, rows=[], step=2*PI/S, a0=PI/2-step*M/2;
  /* the standing grid, right side: a row = S vertices, 0 the middle of the front, M the middle of the back, then the seam from back to front (above the fork: none) */
  const half=k=>{ const t=k/M; return PI*(t+0.075*Math.sin(PI*t)); };   /* (closer together behind: the buttocks) */
  for(const y of L.py) rows.push({y,kind:"hip",v:Array.from({length:S},(_,k)=>k<=M?[0.118*Math.cos(half(k)),y,0.172*Math.sin(half(k))]:null)});
  rows.push({y:-0.105,kind:"fork",v:Array.from({length:S},(_,k)=>k<=M?[0.112*Math.cos(half(k)),-0.100-0.010*Math.sin(half(k)),0.178*Math.sin(half(k))]:[mx(-0.080,0.062,(k-M)/(K+1)),-0.140,0])});
  for(const y of L.ty) rows.push({y,kind:"leg",v:Array.from({length:S},(_,k)=>{ const a=a0+k*step; return [0.002+0.096*Math.cos(a),y,0.093+0.093*Math.sin(a)]; })});
  const Q0=POSE[0], Q1=POSE[1]; for(const r of rows) r.v=r.v.map(p=>p&&onto(p,Q0,24));
  for(const q of L.leg){ const e=LEG[q]; rows.push({y:e[0],q,kind:"low",kn:e[4],v:Array.from({length:S},(_,k)=>{ const a=a0+k*step, c=Math.cos(a), s=Math.sin(a), kp=G2(e[0]+0.455,0.055); const m=1+0.10*kp*Math.pow(Math.max(0,c),2)-0.05*kp*Math.pow(Math.max(0,-c),2); return [e[1]+e[2]*c*m,e[0],0.095+e[3]*s*m]; })}); }
  /* how much a vertex goes with the thigh: the fold of the groin high in front, the seat low behind, the seam not at all */
  const wt=(p,r)=>{ if(r.kind==="low") return 1; const c=(p[0]-0.002)/Math.hypot(p[0]-0.002,p[2]-0.095,1e-4), f=Math.max(0,c), b=Math.max(0,-c), yc=-0.055-0.070*b, hw=0.055+0.045*b; let w=ss(yc+hw,yc-hw,p[1]); w*=mx(1,ss(0.0,0.060,p[2]),ss(-0.20,-0.13,p[1])); return w; };
  for(const r of rows){ r.w=r.v.map(p=>p?wt(p,r):0); if(r.kind==="fork") for(let k=M+1;k<S;k++) r.w[k]=0; if(r.kind!=="leg"&&r.kind!=="low"){ r.w[0]=0; r.w[M]=0; } }
  /* the same grid on the bike: carried there by the two bones, laid on the riding body, evened out */
  const turn=(p,w)=>{ const x=p[0]-HIP[0], y=p[1]-HIP[1], z=p[2]-HIP[2]; const q=[HIP[0]+RX[0]*x+RY[0]*y+RZ[0]*z,HIP[1]+RX[1]*x+RY[1]*y+RZ[1]*z,HIP[2]+RX[2]*x+RY[2]*y+RZ[2]*z]; return [mx(p[0],q[0],w),mx(p[1],q[1],w),mx(p[2],q[2],w)]; };
  const mid=(r,k)=>(r.kind==="hip"||r.kind==="fork")&&(k===0||k===M||k>M);
  for(const r of rows) r.b=r.v.map((p,k)=>p&&(r.kind==="low"?turn(p,1):onto(turn(p,r.w[k]),Q1,30)));
  for(let it=0;it<6;it++){ const nw=rows.map(r=>r.b.map(p=>p&&p.slice())); for(let j=1;j<rows.length;j++){ const r=rows[j]; if(r.kind==="low") break; for(let k=0;k<S;k++){ if(!r.b[k]) continue; const up=rows[j-1].b[k]||null, dn=rows[j+1].b[k], hip=r.kind==="hip"; const nb=[]; if(up) nb.push(up); if(dn) nb.push(dn);
        if(hip){ if(k>0) nb.push(r.b[k-1]); if(k<M) nb.push(r.b[k+1]); if(k===0||k===M){ const m=r.b[k===0?1:M-1]; nb.push([m[0],m[1],-m[2]]); } } else { nb.push(r.b[(k+1)%S],r.b[(k+S-1)%S]); }
        const q=[0,1,2].map(d=>nb.reduce((s,n)=>s+n[d],0)/nb.length); for(let d=0;d<3;d++) nw[j][k][d]=mx(r.b[k][d],q[d],0.45); if(mid(r,k)) nw[j][k][2]=0; } }
    rows.forEach((r,j)=>{ if(r.kind!=="low"&&j>0) r.b=nw[j].map((p,k)=>{ if(!p) return p; onto(p,Q1,12); if(mid(r,k)) p[2]=0; return p; }); }); }
  for(const r of rows) if(r.kind!=="low") r.v.forEach((p,k)=>{ if(p&&mid(r,k)) for(let d=0;d<2;d++) p[d]=r.b[k][d]=mx(p[d],r.b[k][d],0.75); });   /* (the seam in the middle belongs to both legs and to no thigh: the same place whatever each leg does, never a slit) */
  /* back into the rest pose: what the shader has to start from so that the blended bones carry it onto the riding body */
  const inv=(w)=>{ const m=[[mx(1,RX[0],w),w*RY[0],w*RZ[0]],[w*RX[1],mx(1,RY[1],w),w*RZ[1]],[w*RX[2],w*RY[2],mx(1,RZ[2],w)]]; const [a,b,c]=m, d=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]); return [[(b[1]*c[2]-b[2]*c[1])/d,(a[2]*c[1]-a[1]*c[2])/d,(a[1]*b[2]-a[2]*b[1])/d],[(b[2]*c[0]-b[0]*c[2])/d,(a[0]*c[2]-a[2]*c[0])/d,(a[2]*b[0]-a[0]*b[2])/d],[(b[0]*c[1]-b[1]*c[0])/d,(a[1]*c[0]-a[0]*c[1])/d,(a[0]*b[1]-a[1]*b[0])/d]]; };
  const ap=(m,x,y,z)=>[m[0][0]*x+m[0][1]*y+m[0][2]*z,m[1][0]*x+m[1][1]*y+m[1][2]*z,m[2][0]*x+m[2][1]*y+m[2][2]*z];
  const out={n:0,P:[],N:[],N0:[],D:[],K:[],C:[],F:[],I:[],S:S};
  for(const sd of [1,-1]){ const TH=sd<0?11:14, SH=sd<0?12:15, base=out.n, at=rows.map(()=>new Array(S).fill(-1));
    rows.forEach((r,j)=>{ for(let k=0;k<S;k++){ const p=r.v[k]; if(!p) continue; const w=r.w[k]; let P=p, D=[0,0,0], n, n0;
        if(r.kind==="low"){ const a=a0+k*step, e=LEG[r.q], c=Math.cos(a)/e[2], s=Math.sin(a)/e[3], l=Math.hypot(c,s); const dn=r.q===6?0.55:0; n=n0=[c/l*(1-dn*0.3),-dn,s/l*(1-dn*0.3)]; }
        else { const m=inv(w), q=r.b[k], o=ap(m,q[0]-HIP[0]*1,q[1]-HIP[1],q[2]-HIP[2]); const f=[o[0]+HIP[0],o[1]+HIP[1],o[2]+HIP[2]]; const g=ap(m,...grad(q,Q1)), l=Math.hypot(g[0],g[1],g[2])||1; n=[g[0]/l,g[1]/l,g[2]/l]; n0=grad(p,Q0); D=[f[0]-p[0],f[1]-p[1],f[2]-p[2]]; if(lv===2){ P=f; } }
        const c=(P[0]-0.002)/Math.hypot(P[0]-0.002,P[2]-0.095,1e-4), back=Math.max(0,-c), y=p[1], zc=p[2]; let ao=0.46;
        if(r.kind!=="low"){ ao*=1-0.42*G2(zc,0.018)*(p[0]<0?ss(0.03,-0.03,y):0.6*ss(0.0,-0.06,y)); ao*=1-0.30*ss(-0.030,0.030,y); if(r.kind==="fork"&&k>M) ao*=0.72; if(r.kind==="leg") ao*=1-0.36*Math.max(0,-Math.sin(a0+k*step))*ss(-0.26,-0.14,y); }
        else ao*=1-0.36*ss(0.2,1,back)*G2(y+0.455,0.05)-0.0*w, ao*=1-0.45*ss(-0.535,-0.570,y);
        at[j][k]=out.n; out.n++; out.P.push(P[0],P[1],P[2]*sd); out.N.push(n[0],n[1],n[2]*sd); out.N0.push(n0[0],n0[1],n0[2]*sd); out.D.push(D[0],D[1],D[2]*sd); out.C.push(ao);
        if(r.kind==="low"){ const kn=r.kn; out.K.push(kn>=1?SH:TH,SH,kn>=1?1:1-kn,kn>=1?0:kn); } else { const w1=Math.max(w,(Math.abs(D[0])+Math.abs(D[1])+Math.abs(D[2])>0.0008&&lv<2)?0.002:0); out.K.push(0,TH,1-w1,w1); }
        out.F.push(5,r.kind==="low"?0.20:0.06,ss(-0.30,-0.62,y)*0.6); } });
    for(let j=0;j<rows.length-1;j++){ const A=at[j], B=at[j+1], hip=rows[j].kind==="hip"; for(let k=0;k<S;k++){ if(hip&&k>=M) break; const k2=(k+1)%S, a=A[k], b=A[k2], c=B[k], d=B[k2]; if(a<0||b<0||c<0||d<0) continue; if(sd>0) out.I.push(a,b,c,b,d,c); else out.I.push(a,c,b,b,c,d); } } }
  return (CACHE[lv]=out); }
