/* MOTOCROSS WAR 3D - THE TWO CREW PEOPLE BEHIND THE RIDER, REAL HUMAN BEINGS (the owner: "Stop making people look like blocks.")
   who 0 = THE MECHANIC (a man of about 38, 1.80 m, cap, short beard, team work shirt, grey work trousers, boots, a rag over the shoulder, arms folded),
   who 1 = THE TEAM MANAGER (a woman of about 45, 1.70 m, dark brown hair, team polo shirt, jeans, trainers, a headset round her neck, a tablet under her arm). Both are made up and look like nobody real.
   createCrew({THREE, lite, worker, seed}) -> {root, set(who, x, y, z, heading), team(r, g, b), update(dt, t, st), dispose(), info}
   No file is loaded: every shape is a signed distance (lofts of measured rows, melted together), the skin is found by rays, the picture (1024 x 512, each person 512 x 512) is painted here, one skeleton with the bones of both moves them, one draw call.
   THE PARTS OF THE SOURCE (joined in this order they are the module):
     k1 helpers, distance shapes, the builder, the skeleton, the atlas split        k2 the body builder: one table object in, one person out
     k3 everything of THE MECHANIC (function MECH)                                  k4 everything of THE MANAGER (function BOSS)
     k5 baked shade and light, painting tools, three.js, worker, material, lamp     k6 the movement and createCrew
   THE FRAME OF ALL TABLES ("design frame"): a point is [a, y, f] in metres: a = to the person's own RIGHT, y = up from the ground, f = forward (where the person looks). The model of three.js has x = f, y = y, z = a.
   No Math.random and no Date: every choice is a hash of the seed. */
const PI=Math.PI, TAU=2*PI, D2R=PI/180;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const pause=()=>new Promise(r=>setTimeout(r,0));
const dist3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]), sub3=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]], dot3=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2], mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const cross3=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]], nrm3=p=>{ const l=Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])||1; return [p[0]/l,p[1]/l,p[2]/l]; }, go3=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l,p[2]+d[2]*l];
const rot3=(v,a,an)=>{ const c=Math.cos(an), s=Math.sin(an), dt=dot3(v,a), cr=cross3(a,v); return [v[0]*c+cr[0]*s+a[0]*dt*(1-c),v[1]*c+cr[1]*s+a[1]*dt*(1-c),v[2]*c+cr[2]*s+a[2]*dt*(1-c)]; };
const gs=(x,c,w)=>{ const u=(x-c)/w; return Math.exp(-u*u); };
/* smooth noise of one and two numbers in -1..1 (n = which one) */
const nz1=(x,n)=>{ const i=Math.floor(x), u=x-i, h=k=>{ let q=Math.imul(k+7919*(n||1),0x9E3779B1); q^=q>>>15; q=Math.imul(q,0x85EBCA77); return ((q^(q>>>13))>>>0)/2147483648-1; }; return lerp(h(i),h(i+1),u*u*(3-2*u)); };
const nz2=(x,y,n)=>{ const j=Math.floor(y), v=y-j; return lerp(nz1(x,(n||1)*131+j*17),nz1(x,(n||1)*131+j*17+17),v*v*(3-2*v)); };

/* ---------------- signed distances (metres, design frame) ---------------- */
/* an ellipsoid: middle, radii */
function sdE(x,y,z,cx,cy,cz,rx,ry,rz){ const X=(x-cx)/rx, Y=(y-cy)/ry, Z=(z-cz)/rz, k0=Math.sqrt(X*X+Y*Y+Z*Z), k1=Math.sqrt(X*X/(rx*rx)+Y*Y/(ry*ry)+Z*Z/(rz*rz)); return k0*(k0-1)/(k1||1e-9); }
function sdS(x,y,z,cx,cy,cz,r){ const X=x-cx, Y=y-cy, Z=z-cz; return Math.sqrt(X*X+Y*Y+Z*Z)-r; }
/* a capsule from a to b with the radius ra at a and rb at b */
function sdC(x,y,z,ax,ay,az,bx,by,bz,ra,rb){ const px=x-ax, py=y-ay, pz=z-az, ux=bx-ax, uy=by-ay, uz=bz-az, h=clamp((px*ux+py*uy+pz*uz)/(ux*ux+uy*uy+uz*uz),0,1), dx=px-ux*h, dy=py-uy*h, dz=pz-uz*h; return Math.sqrt(dx*dx+dy*dy+dz*dz)-(ra+(rb-ra)*h); }
/* a box: middle, half sizes, the radius of its edges */
function sdB(x,y,z,cx,cy,cz,hx,hy,hz,r){ const qx=Math.abs(x-cx)-hx+r, qy=Math.abs(y-cy)-hy+r, qz=Math.abs(z-cz)-hz+r, mx=Math.max(qx,0), my=Math.max(qy,0), mz=Math.max(qz,0); return Math.sqrt(mx*mx+my*my+mz*mz)+Math.min(Math.max(qx,qy,qz),0)-r; }
/* melted together (k = how far the melting reaches), cut out */
const smin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*0.25; }, smax=(a,b,k)=>-smin(-a,-b,k);
/* a smooth curve through rows (their first number is the height, rising), sampled finely once: c(y) the value, c.d(y) its slope */
function curve(rows,k){ const n=rows.length, ys=rows.map(r=>r[0]), vs=rows.map(r=>r[k]), N=240, y0=ys[0], y1=ys[n-1], h=(y1-y0)/N, A=new Float64Array(N+2), sl=i=>(vs[i+1]-vs[i])/(ys[i+1]-ys[i]);
  const m=vs.map((v,i)=>i===0?sl(0):i===n-1?sl(n-2):(sl(i)*(ys[i]-ys[i-1])+sl(i-1)*(ys[i+1]-ys[i]))/(ys[i+1]-ys[i-1]));
  let j=0; for(let i=0;i<N+2;i++){ const y=Math.min(y1,y0+h*i); while(j<n-2&&y>ys[j+1]) j++; const L=ys[j+1]-ys[j], t=(y-ys[j])/L, t2=t*t, t3=t2*t; A[i]=(2*t3-3*t2+1)*vs[j]+(t3-2*t2+t)*L*m[j]+(3*t2-2*t3)*vs[j+1]+(t3-t2)*L*m[j+1]; }
  const f=y=>{ const q=clamp((y-y0)/h,0,N), i=q|0; return A[i]+(A[i+1]-A[i])*(q-i); }; f.d=y=>{ if(y<=y0||y>=y1) return 0; const i=((y-y0)/h)|0; return (A[i+1]-A[i])/h; }; return f; }
/* a loft: rows [height, half width, front, back, roundness (2 = an ellipse, more = squarer), the depth where it is widest] -> a distance (x >= 0: both sides are alike) */
function loft(T){ const W=curve(T,1), F=curve(T,2), K=curve(T,3), N=curve(T,4), C=curve(T,5); let ly=NaN, w=1, c=0, n=2, vf=0, vk=0, dw=0, df=0, dk=0;   /* (rays run level most of the time: the row's numbers are kept) */
  const L=(x,y,f)=>{ if(y!==ly){ ly=y; w=W(y); c=C(y); n=N(y); vf=F(y); vk=K(y); dw=W.d(y); df=F.d(y); dk=K.d(y); } const fr=f>=c, D=fr?vf-c:c-vk, A=x/w, u=(f-c)/D, An=A>1e-4?Math.pow(A,n):0, k=Math.sqrt(An+u*u)||1e-6;
    const gx=A>1e-4?0.5*n*An/A/w/k:0, gf=u/D/k, gy=(0.5*n*An*dw/w+u*u*(fr?df:-dk)/D)/k; return (k-1)/Math.max(Math.sqrt(gx*gx+gf*gf+gy*gy),0.5/Math.max(w,D)); }; L.w=W; L.f=F; L.k=K; L.c=C; return L; }
/* the outermost crossing of a ray from (o) along (d): marched in from t0 (the shapes are solid; the skin is where the ray last leaves them) */
function hitOut(F,ox,oy,oz,dx,dy,dz,t0){ let t=t0, d=F(ox+dx*t,oy+dy*t,oz+dz*t); if(d<0) return t0;
  for(let k=0;k<400&&t>0;k++){ const st=clamp(d*0.75,0.0004,0.0120), tn=t-st, dn=F(ox+dx*tn,oy+dy*tn,oz+dz*tn);
    if(dn<0){ let lo=tn, hi=t, a=dn, b=d, m=0; for(let j=0;j<5;j++){ m=clamp((lo*b-hi*a)/(b-a),lo+(hi-lo)*0.08,hi-(hi-lo)*0.08); const e=F(ox+dx*m,oy+dy*m,oz+dz*m); if(Math.abs(e)<1.5e-5) return m; if(e<0){ lo=m; a=e; } else { hi=m; b=e; } } return (lo*b-hi*a)/(b-a); } t=tn; d=dn; }
  return 0.002; }
/* from a point inside out along (d) to the first crossing, at most qm */
function hitIn(F,ox,oy,oz,dx,dy,dz,qm){ let q=0.002, d=F(ox+dx*q,oy+dy*q,oz+dz*q); if(d>0) return q; while(q<qm){ const st=clamp(-d*0.75,0.0008,0.0100), n=Math.min(qm,q+st), e=F(ox+dx*n,oy+dy*n,oz+dz*n); if(e>0){ let lo=q, hi=n; for(let j=0;j<8;j++){ const m=(lo+hi)/2; if(F(ox+dx*m,oy+dy*m,oz+dz*m)>0) hi=m; else lo=m; } return (lo+hi)/2; } q=n; d=e; } return qm; }
function grad(F,x,y,z,o,w){ const e=w||0.0004; let gx=F(x+e,y,z)-F(x-e,y,z), gy=F(x,y+e,z)-F(x,y-e,z), gz=F(x,y,z+e)-F(x,y,z-e); const l=Math.sqrt(gx*gx+gy*gy+gz*gz)||1; o[0]=gx/l; o[1]=gy/l; o[2]=gz/l; return o; }
/* onto the surface (or off metres above it): a few steps along the gradient */
function snap(F,p,off){ const g=[0,0,0]; for(let k=0;k<7;k++){ const d=F(p[0],p[1],p[2])-(off||0); if(Math.abs(d)<4e-5) break; grad(F,p[0],p[1],p[2],g); p[0]-=g[0]*d; p[1]-=g[1]*d; p[2]-=g[2]*d; } return p; }
/* the outline of a shape in the upright half plane at the azimuth th round a line that leans with the height (its depth ax(y)): walked down from (r, y) in steps of ds until stop(r, y) */
function trace(F,th,ax,r,y,stop,ds){ const s=Math.sin(th), c=Math.cos(th), D=(q,h)=>F(s*q,h,ax(h)+c*q), out=[], e=0.0006; let tr=0, ty=-1;
  for(let k=0;k<300;k++){ let d=D(r,y), gr=(D(r+e,y)-d)/e, gy=(D(r,y+e)-d)/e, g2=gr*gr+gy*gy||1; r-=gr*d/g2; y-=gy*d/g2; d=D(r,y); g2=gr*gr+gy*gy||1; r-=gr*d/g2; y-=gy*d/g2; out.push([r,y]); if(stop(r,y)) break;
    const l=Math.sqrt(g2); let a=gy/l, b=-gr/l; if(a*tr+b*ty<0){ a=-a; b=-b; } tr=a; ty=b; r+=a*ds; y+=b*ds; } return out; }
/* n+1 places along a walked outline between two of its points (as fractions of an index), closer together where it bends (K) */
function along(L,i0,i1,n,K){ const W=[0], m=Math.max(1,Math.ceil(i1-i0)*2), at=x=>{ const i=Math.min(L.length-2,Math.max(0,x|0)), u=x-i; return [lerp(L[i][0],L[i+1][0],u),lerp(L[i][1],L[i+1][1],u)]; }, bend=x=>{ const a=at(Math.max(0,x-1.5)), b=at(x), c=at(Math.min(L.length-1,x+1.5)); const u=[b[0]-a[0],b[1]-a[1]], v=[c[0]-b[0],c[1]-b[1]], lu=Math.hypot(u[0],u[1])||1e-9, lv=Math.hypot(v[0],v[1])||1e-9; return Math.acos(clamp((u[0]*v[0]+u[1]*v[1])/(lu*lv),-1,1)); };
  for(let k=1;k<=m;k++) W.push(W[k-1]+1+K*bend(lerp(i0,i1,(k-0.5)/m))); const out=[]; let j=0; for(let k=0;k<=n;k++){ const tg=W[m]*k/n; while(j<m-1&&W[j+1]<tg) j++; const u=clamp((tg-W[j])/((W[j+1]-W[j])||1e-9),0,1); out.push(at(lerp(i0,i1,(j+u)/m))); } return out; }
/* n+1 values from a to b, closer together where dens is high */
function spread(a,b,n,dens){ const K=300, c=[0]; for(let i=1;i<=K;i++) c.push(c[i-1]+dens(lerp(a,b,(i-0.5)/K))); const tot=c[K], out=[]; let j=0; for(let i=0;i<=n;i++){ const tg=tot*i/n; while(j<K-1&&c[j+1]<tg) j++; const f=c[j+1]>c[j]?clamp((tg-c[j])/(c[j+1]-c[j]),0,1):0; out.push(lerp(a,b,(j+f)/K)); } return out; }

/* ---------------- the builder: one geometry for both people ---------------- */
class Geo{
  constructor(){ this.P=[]; this.N=[]; this.U=[]; this.C=[]; this.SI=[]; this.SW=[]; this.S=[]; this.I=[]; this.n=0; this.tag=[]; this.lit=new Map(); }   /* (lit: points that lie hidden under another skin take their light from [place, normal] on that skin: the shade must not creep out at the border) */
  /* p, n: design frame; uv; w: [[bone number, weight] ...]; s: [roughness, metalness, skin 0..1, kind] (kind -1 = hair: there the second number is not metal but how closed it is: 1 = never open, 0 = the picture's fourth number cuts it into fine points); tag: which part it is; c: colour (a linear multiplier) */
  v(p,n,uv,w,s,tag,c){ this.P.push(p[2],p[1],p[0]); this.N.push(n[2],n[1],n[0]); this.U.push(uv[0],uv[1]); if(c) this.C.push(c[0],c[1],c[2]); else this.C.push(1,1,1);
    if(w.length>1){ const m=[]; for(const e of w){ if(e[1]<=1e-4) continue; const h=m.find(x=>x[0]===e[0]); if(h) h[1]+=e[1]; else m.push([e[0],e[1]]); } m.sort((a,b)=>b[1]-a[1]); let s0=0; for(let k=0;k<4&&k<m.length;k++) s0+=m[k][1]; s0=s0||1; for(let k=0;k<4;k++){ const e=m[k]; this.SI.push(e?e[0]:0); this.SW.push(e?e[1]/s0:0); } }
    else { this.SI.push(w[0][0],0,0,0); this.SW.push(1,0,0,0); }
    this.S.push(s[0],s[1],s[2],s[3]); this.tag.push(tag|0); return this.n++; }
  tri(a,b,c){ this.I.push(a,b,c); }
  quad(a,b,c,d){ this.I.push(a,b,c,a,c,d); }
  at(i){ return [this.P[i*3+2],this.P[i*3+1],this.P[i*3]]; }          /* the place of a vertex in the design frame */
  nat(i){ return [this.N[i*3+2],this.N[i*3+1],this.N[i*3]]; }
  /* rows of vertex numbers joined to a skin; skip(j, i): leave this field out; ring: the last column is joined to the first */
  skin(R,skip){ for(let j=0;j+1<R.length;j++){ const A=R[j], B=R[j+1], n=Math.min(A.length,B.length); for(let i=0;i+1<n;i++) if(!skip||!skip(j,i)) this.quad(A[i],B[i],B[i+1],A[i+1]); } }
  /* what can never be seen: the triangles from i0 on whose corners all pass the test (design frame) are thrown away */
  cull(i0,hid){ const I=this.I, P=this.P; let o=i0; for(let k=i0;k<I.length;k+=3){ let all=true; for(let q=0;q<3&&all;q++){ const v=I[k+q]*3; all=hid(P[v+2],P[v+1],P[v]); } if(!all){ I[o]=I[k]; I[o+1]=I[k+1]; I[o+2]=I[k+2]; o+=3; } } const n=(I.length-o)/3; I.length=o; return n; }
  /* triangles without a surface (two corners at one place) are thrown away */
  tidy(i0){ const I=this.I, P=this.P, same=(a,b)=>a===b||(Math.abs(P[a*3]-P[b*3])<2e-6&&Math.abs(P[a*3+1]-P[b*3+1])<2e-6&&Math.abs(P[a*3+2]-P[b*3+2])<2e-6); let o=i0; for(let k=i0;k<I.length;k+=3){ const a=I[k], b=I[k+1], c=I[k+2]; if(same(a,b)||same(b,c)||same(a,c)) continue; I[o]=a; I[o+1]=b; I[o+2]=c; o+=3; } I.length=o; }
  /* every triangle faces the way its vertices' normals say (the builders do not have to care about the winding) */
  orient(i0){ const P=this.P, N=this.N, I=this.I; for(let k=i0;k<I.length;k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, s=nx*(N[a]+N[b]+N[c])+ny*(N[a+1]+N[b+1]+N[c+1])+nz*(N[a+2]+N[b+2]+N[c+2]); if(s<0){ const t=I[k+1]; I[k+1]=I[k+2]; I[k+2]=t; } } }
  /* where a face leans back under an edge (below the jaw) the given normals do not know its outside: there the shape D itself decides, for all faces from i0 on whose middle passes the test (both in the design frame) */
  agree(i0,D,test){ const P=this.P, I=this.I, g=[0,0,0]; for(let k=i0;k<I.length;k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, x=(P[a+2]+P[b+2]+P[c+2])/3, y=(P[a+1]+P[b+1]+P[c+1])/3, f=(P[a]+P[b]+P[c])/3; if(!test(x,y,f)) continue; const ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2]; grad(D,x,y,f,g,0.0012); if((uy*vz-uz*vy)*g[2]+(uz*vx-ux*vz)*g[1]+(ux*vy-uy*vx)*g[0]<0){ const t=I[k+1]; I[k+1]=I[k+2]; I[k+2]=t; } } }
  key(i){ const P=this.P; return Math.round(P[i*3]*20000)+50000+(Math.round(P[i*3+1]*20000)+50000)*1e5+(Math.round(P[i*3+2]*20000)+50000)*1e10; }
  /* smooth normals from the faces from i0 on (vertices at one place share one normal: no seams); keep 0..1: how much of the normal given by the builder stays */
  smooth(v0,i0,keep){ const P=this.P, N=this.N, I=this.I, n=this.n, id=new Int32Array(n-v0), mp=new Map(); let m=0; for(let i=v0;i<n;i++){ const k=this.key(i); let e=mp.get(k); if(e===undefined){ e=m++; mp.set(k,e); } id[i-v0]=e; } const A=new Float64Array(m*3);
    for(let k=i0;k<I.length;k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; for(let q=0;q<3;q++){ const i=I[k+q]; if(i<v0) continue; const e=id[i-v0]*3; A[e]+=nx; A[e+1]+=ny; A[e+2]+=nz; } }
    for(let i=v0;i<n;i++){ const e=id[i-v0]*3, l=Math.hypot(A[e],A[e+1],A[e+2]); if(l<1e-14) continue; let x=A[e]/l, y=A[e+1]/l, z=A[e+2]/l; if(keep){ x=lerp(x,N[i*3],keep); y=lerp(y,N[i*3+1],keep); z=lerp(z,N[i*3+2],keep); const q=Math.hypot(x,y,z)||1; x/=q; y/=q; z/=q; } N[i*3]=x; N[i*3+1]=y; N[i*3+2]=z; } }
}

/* ---------------- the skeleton: the same bones for each person, the second person's after the first's (name, parent); where the joints are says each person's table (J) ---------------- */
const BONES=[ ["root",-1], ["hips",0], ["spine",1], ["chest",2], ["neck",3], ["head",4], ["eyeL",5], ["eyeR",5], ["lidL",5], ["lidR",5], ["brow",5], ["mouth",5],
  ["clavL",3], ["armL",12], ["foreL",13], ["handL",14], ["clavR",3], ["armR",16], ["foreR",17], ["handR",18],
  ["thighL",1], ["shinL",20], ["footL",21], ["thighR",1], ["shinR",23], ["footR",24], ["hair",5], ["prop",3] ], NB=BONES.length;
const BI={}; BONES.forEach((b,i)=>{ BI[b[0]]=i; });
const J0=J=>BONES.map(b=>J[b[0]]||[0,0,0]);

/* ---------------- the atlas: one picture of 1024 x 512; person 0 has its left half, person 1 its right half; the places inside a half (x, y, w, h in its pixels) stand in the person's table (RC) ---------------- */
const AW=1024, AH=512;
/* (a margin inside each place: the small pictures of the far view would mix in the neighbour's colour) */
const mkUV=(who,RC)=>(name,s,t)=>{ const r=RC[name], g=Math.max(0.5,Math.min(2.5,r[2]*0.03,r[3]*0.03)); return [(who*512+r[0]+g+clamp(s,0,1)*(r[2]-2*g))/AW, 1-(r[1]+g+clamp(t,0,1)*(r[3]-2*g))/AH]; };

/* ---------------- the kinds of surface: [roughness, metalness, skin 0..1, kind]; kind 1 = team cloth (the picture's red = how much of the team's colour, green = plain grey light added), 0 = the picture's own colour, -1 = hair (the picture's fourth number = how much hair covers the place) ---------------- */
const SK={ skin:[0.62,0,1,0], lips:[0.50,0,1,0], team:[0.88,0,0,1], cloth:[0.90,0,0,0], denim:[0.88,0,0,0], leather:[0.55,0,0,0], rubber:[0.72,0,0,0], plastic:[0.42,0,0,0], metal:[0.38,0.7,0,0], glass:[0.16,0,0,0], eye:[0.20,0,0.35,0], hair:[0.56,0,0,-1] };
/* the parts (their numbers: for the counts, the shade and the light) */
const TAG={ head:1, ear:2, eye:3, hair:4, cap:5, shirt:6, collar:7, sleeve:8, arm:9, hand:10, pants:11, belt:12, shoe:13, prop:14, rag:15 };

function rgb(c,k){ k=k==null?1:k; return "rgb("+Math.round(clamp(c[0]*k,0,1)*255)+","+Math.round(clamp(c[1]*k,0,1)*255)+","+Math.round(clamp(c[2]*k,0,1)*255)+")"; }
function rgba(c,a){ return "rgba("+Math.round(clamp(c[0],0,1)*255)+","+Math.round(clamp(c[1],0,1)*255)+","+Math.round(clamp(c[2],0,1)*255)+","+a+")"; }
/* linear light -> the number in the picture */
const enc=x=>x<=0.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-0.055;

/* ======================================================================================================================== */
/* k2: THE BODY BUILDER. buildPerson(G, who, T, LITE) builds one person from his table T (k3: MECH, k4: BOSS) in the pose in which he stands (arms already folded, tablet already held); the movement (k6) only adds small turns.
   Everything that belongs to one person is in his table: measures, loft rows, joints, shapes (functions), clothes, folds, hair, props, paint, habits. This file only knows how a head, a shirt, an arm, a hand, a trouser leg, a shoe are skinned.
   THE KIT (K) that every hook of a table gets: G the builder · LITE · who · T · B(name) the number of a bone · W1(name) all weight on it · uv(place, s, t) a point of a place of the picture (RC) ·
     HF(a,y,f) the head as a distance in the HEAD's frame (origin between the ear canals, HM(a,y,f) brings it to the ground's frame) · SD(a,y,f) the shirt, PD(a,y,f) the trousers as distances (ground's frame) ·
     grid(nu, nv, fn, o) a skin of nu x nv fields: fn(u, v, i, j) -> {p, uv, w?, c?, n?} · pipe(points, radii, sides, o) a tube along points: o {up or upAt, uv or uvAt, w or wAt, s or sAt, c or cAt, tag, cap} · block(...) a box with round edges · headPx, shirtPx, legPx: places on the body -> pixels of the picture ·
     near: a list of [test, distance function] = what throws shade at close range
   THE TABLE (T), field by field (k3 and k4 fill it; every field may be a number, a row or a function of a place):
     RC the places of his picture (x, y, w, h; free room may be used) · J the joints · head {at, eye, lid, face (loft rows), skull, jaw, sock, inner, lids, nose, lips, more(x,y,f,d) = own shapes melted on, neckD, neckBase, neckAx, neckLow, rows,
       backTop, brow, jawShade = how strongly the shade under the jaw is painted, fuzz(a,y,f,th) = thickness of beard and hair, askew, hideSkin, hideEar, earUnder(a,y,f) = how far off the skull the ear may stand there (it dips under the hair), surf, ear {y, f, k = size, lean, stand = how far it stands off}} ·
     shirtD(a,y,f) the body in its shirt as a distance, shirt {y0, dome, rows, neckline, collar}, shirtFold(ph,y,q) folds that change the outline · slv {len, r, max, in, mid, melt} the sleeves, sleeveFold ·
     arm {1 right, -1 left}: l the way of the hand, p the way its palm looks, grip = a distance round which the fingers close by themselves (lim = the most each joint bends) or curl = the bends of the four fingers, hook = the least bend of each finger's last joint
       (finger tips that go round an edge), fan, thumb {d, ax, curl}, soft and round (the elbow), bend and rings (where the rings lie), plain (a hidden hand: fewer fields), hide, hideHand · armRows, elbow (its bone), hand {k size, fat, wide, wrist} ·
     pants {top, hem, crotch, mid, lx, lf, seat, legs}, hipD and legD as distances, hipFold and legFold · belt {y0, y1, th} · shoe {rows, sole, lip, out} · extra(K) everything else he wears or carries (cap, hair, rag, headset, tablet) ·
     paint(K, X, b) the picture · relief(K, field, shine) folds and seams as heights in the picture's alpha · cover the ends of the hair · shade {tag: 0..1} how dark the hollows of a part get ·
     lift(tag, a, y, f, u) 0..1 how much of the baked shade is taken away again (u, only on the head: metres below the edge of the jaw, above it negative) · pose: how he stands and what he does (k6) */
function headShape(H){
  const FL=loft(H.face), S=H.skull, E=H.eye, K=H.sock, Q=H.inner, N=H.nose, M=H.lips, J=H.jaw, nD=H.neckD, more=H.more, Re=E.R+(H.lid||0.0010), n1=1/Math.hypot(1,J[1]), n2=1/Math.hypot(1,J[3]), nb=N.bridge, no=N.body, nt=N.tip, nr=N.bar, nw=N.wing, mo=M.over, mu=M.up, ml=M.lo, top=H.face[H.face.length-1][0]-0.008;
  return (a,y,f)=>{ const x=a<0?-a:a; let d=smax(FL(x,y,f),y-top,0.020);
    d=smax(d, smax((J[0]-J[1]*f-y)*n1,(J[2]-J[3]*f-y)*n2,J[5]||0.008), J[4]);                                      // the lower edge of the jaw: from the chin to the corner under the ear, then up to the ear
    d=smin(d, sdE(x,y,f, S[0],S[1],S[2], S[3],S[4],S[5]), 0.022);
    if(f>0.030){
      if(y>-0.02&&y<0.06){ d=smax(d, -sdE(x,y,f, K[0],K[1],K[2],K[3],K[4],K[5]), 0.012); d=smax(d, -sdE(x,y,f, Q[0],Q[1],Q[2],Q[3],Q[4],Q[5]), 0.009); d=smin(d, sdS(x,y,f, E.a,E.y,E.f, Re), 0.004); }   // the eye's socket, its inner corner, the lids round the ball
      if(x<0.040&&y<0.050&&y>-0.052){ let n=sdC(x,y,f, 0,nb[0],nb[1], 0,nb[2],nb[3], nb[4],nb[5]);              // the nose: bridge, body, tip, the bar between the nostrils, the wings
        n=smin(n, sdC(x,y,f, no[0],no[1],no[2], no[3],no[4],no[5], no[6],no[7]), 0.014); n=smin(n, sdE(x,y,f, 0,nt[0],nt[1], nt[2],nt[3],nt[4]), 0.0055); n=smin(n, sdC(x,y,f, 0,nr[0],nr[1], 0,nr[2],nr[3], nr[4],nr[5]), 0.008); n=smin(n, sdE(x,y,f, nw[0],nw[1],nw[2], nw[3],nw[4],nw[5]), 0.006);
        d=smin(d, n, lerp(0.004,0.0105,sst(-0.020,-0.004,y))); }
      if(y<M.y+0.028&&y>M.y-0.026){ const f2=f+(M.arch||15)*x*x, q=Math.min(1.1,x/M.w), y2=y-M.smile*q*q;                       // the lips lie round the arch of the teeth
        d=smin(d, sdE(x,y,f2, 0,mo[0],mo[1], mo[2],mo[3],mo[4]), 0.0055); d=smin(d, sdE(x,y2,f2, 0,mu[0],mu[1], mu[2],mu[3],mu[4]), 0.0070); d=smin(d, sdE(x,y2,f2, 0,ml[0],ml[1], ml[2],ml[3],ml[4]), 0.0095);
        if(x<M.w+0.006) d=smax(d, -sdE(x,y2,f2, 0,M.y,ml[1]+0.0105, M.w-0.0024,0.0007,0.0140), 0.0018); } }
    d=more(x,y,f,d);
    return smin(d, nD(x,y,f), lerp(0.018,0.011,sst(-0.030,0.010,f))); }; }

/* where a point of the head lies in its picture: the azimuth (the front gets more room than the back), the height (the face more than the neck) */
const mOfTh=th=>{ const A=0.40, s=Math.abs(th)/PI; let m=s; for(let k=0;k<5;k++) m-=(m*(A+(1-A)*m*m)-s)/(A+3*(1-A)*m*m); return th<0?-m:m; };
const HT=[[0.120,0],[0.064,0.10],[-0.118,0.76],[-0.310,1]], tOfY=y=>{ for(let k=0;k<3;k++) if(y>=HT[k+1][0]||k===2) return lerp(HT[k][1],HT[k+1][1],clamp((HT[k][0]-y)/(HT[k][0]-HT[k+1][0]),0,1)); return 1; }, yOfT=t=>{ for(let k=0;k<3;k++) if(t<=HT[k+1][1]||k===2) return lerp(HT[k][0],HT[k+1][0],clamp((t-HT[k][1])/(HT[k+1][1]-HT[k][1]),0,1)); return HT[3][0]; };   /* (under the jaw the picture follows the WAY down the skin: a "height" there is -0.118 minus the metres of the way from the edge of the jaw) */
/* the same for a shirt */
const mOfPhi=ph=>{ const A=0.62, s=Math.abs(ph)/PI; let m=s; for(let k=0;k<5;k++) m-=(m*(A+(1-A)*m*m)-s)/(A+3*(1-A)*m*m); return ph<0?-m:m; }, phiOfM=m=>PI*m*(0.62+0.38*m*m), SHT=0.46;   /* (SHT: the part of the shirt's picture that lies above the armpits) */

function buildPerson(G,who,T,LITE){
  const bn=who*NB, B=n=>bn+BI[n], W1=n=>[[bn+BI[n],1]], uv=mkUV(who,T.RC), J=T.J, H=T.head, HO=H.at, HM=(a,y,f)=>[a,y+HO[1],f+HO[2]], g3=[0,0,0];
  const px=(name,s,t)=>{ const q=uv(name,s,t); return [q[0]*AW-who*512,(1-q[1])*AH]; };
  const K={ G,LITE,who,T,B,W1,uv,px,HM,HO, near:[] };

  /* ---- general skins ---- */
  K.grid=(nu,nv,fn,o)=>{ const v0=G.n, i0=G.I.length, R=[], q=o.from; for(let j=0;j<=nv;j++){ const id=[]; for(let i=0;i<=nu;i++){ const e=fn(i/nu,j/nv,i,j); if(!e){ id.push(-1); continue; } const n=e.n||(q?nrm3(sub3(e.p,typeof q==="function"?q(i/nu,j/nv):q)):[0,1,0]); id.push(G.v(e.p,n,e.uv,e.w||o.w,e.s||o.s,o.tag,e.c||o.c)); } R.push(id); }
    G.skin(R,(j,i)=>R[j][i]<0||R[j][i+1]<0||R[j+1][i]<0||R[j+1][i+1]<0||(o.skip&&o.skip(j,i))); G.tidy(i0); G.orient(i0); if(!o.flat) G.smooth(v0,i0,o.keep||0); return {R,v0,i0}; };
  /* a tube along points: radii [across, up] for each point; up0: which way "up" points; ends closed when o.cap */
  K.pipe=(P,rad,ns,o)=>{ const v0=G.n, i0=G.I.length, n=P.length, R=[]; let up=o.up||[0,1,0]; for(let k=0;k<n;k++){ const t=nrm3(sub3(P[Math.min(n-1,k+1)],P[Math.max(0,k-1)])); if(o.upAt) up=o.upAt(k/(n-1)); const d=dot3(up,t); let u=nrm3([up[0]-t[0]*d,up[1]-t[1]*d,up[2]-t[2]*d]); if(!o.upAt) up=u; const s=cross3(t,u), r=typeof rad==="function"?rad(k/(n-1)):rad, id=[];
      for(let i=0;i<=ns;i++){ const an=i/ns*TAU, ca=Math.cos(an), sa=Math.sin(an), nn=nrm3([s[0]*ca*r[1]+u[0]*sa*r[0],s[1]*ca*r[1]+u[1]*sa*r[0],s[2]*ca*r[1]+u[2]*sa*r[0]]), sq=o.square?Math.pow(Math.max(Math.abs(ca),Math.abs(sa)),-0.6):1; id.push(G.v([P[k][0]+(s[0]*ca*r[0]+u[0]*sa*r[1])*sq,P[k][1]+(s[1]*ca*r[0]+u[1]*sa*r[1])*sq,P[k][2]+(s[2]*ca*r[0]+u[2]*sa*r[1])*sq],nn,o.uvAt?o.uvAt(i/ns,k/(n-1)):o.uv,o.wAt?o.wAt(k/(n-1)):o.w,o.sAt?o.sAt(k/(n-1)):o.s,o.tag,o.cAt?o.cAt(i/ns,k/(n-1)):o.c)); } R.push(id); }
    G.skin(R); if(o.cap) for(const e of [0,n-1]){ const t=nrm3(sub3(P[e],P[e?e-1:1])), m=G.v(P[e],t,o.uvAt?o.uvAt(0.5,e?1:0):o.uv,o.wAt?o.wAt(e?1:0):o.w,o.s,o.tag,o.c), id=[]; for(let i=0;i<=ns;i++){ const q=R[e][i]; id.push(G.v(G.at(q),t,o.uvAt?o.uvAt(0.5,e?1:0):o.uv,o.wAt?o.wAt(e?1:0):o.w,o.s,o.tag,o.c)); } for(let i=0;i<ns;i++) G.tri(m,id[i],id[i+1]); }
    G.orient(i0); return {R,v0,i0}; };
  /* a box with round corners seen from its flat side: middle c, axes x, y (its face) and z (out of it), half sizes, corner radius; uvF for the face (s, t in 0..1), uvE for the rim */
  K.block=(c,x,y,z,hx,hy,hz,cr,nc,o)=>{ const i0=G.I.length, L=[]; for(let q=0;q<4;q++) for(let k=0;k<=nc;k++){ const an=(q+k/nc)*PI/2, sx=q===0||q===3?1:-1, sy=q<2?1:-1; L.push([sx*(hx-cr)+Math.cos(an)*cr,sy*(hy-cr)+Math.sin(an)*cr,Math.cos(an),Math.sin(an)]); } const at=(e,d)=>[c[0]+x[0]*e[0]+y[0]*e[1]+z[0]*d,c[1]+x[1]*e[0]+y[1]*e[1]+z[1]*d,c[2]+x[2]*e[0]+y[2]*e[1]+z[2]*d];
    for(const sd of [1,-1]){ const nn=[z[0]*sd,z[1]*sd,z[2]*sd], F=sd>0?o.uvF:(o.uvB||o.uvF), m=G.v(at([0,0],hz*sd),nn,F(0.5,0.5),o.w,o.sF||o.s,o.tag,o.c), id=L.map(e=>G.v(at(e,hz*sd),nn,F(0.5+0.5*e[0]/hx,0.5-0.5*e[1]/hy),o.w,o.sF||o.s,o.tag,o.c)); for(let i=0;i<L.length;i++) G.tri(m,id[i],id[(i+1)%L.length]); }
    const a=[], b=[]; for(let i=0;i<=L.length;i++){ const e=L[i%L.length], n=[x[0]*e[2]+y[0]*e[3],x[1]*e[2]+y[1]*e[3],x[2]*e[2]+y[2]*e[3]]; a.push(G.v(at(e,hz),n,o.uvE,o.w,o.s,o.tag,o.c)); b.push(G.v(at(e,-hz),n,o.uvE,o.w,o.s,o.tag,o.c)); } G.skin([a,b]); G.orient(i0); };

  /* ================= THE HEAD ================= */
  const HF=headShape(H); K.HF=HF; const ax=y=>lerp(H.neckAx,0,sst(-0.200,-0.060,y)), E=H.eye, L=H.lids, Rm=E.R+0.0007;
  const HD=(a,y,f)=>HF(a,y-HO[1],f-HO[2]); K.HD=HD;
  const bump=(s,ex,pw)=>s<=0||s>=1?0:Math.pow(Math.sin(PI*Math.pow(s,ex)),pw), lidP=(s,up)=>{ const X=lerp(L.x0,L.x1,s), y0=lerp(L.y0,L.y1,s), Y=up?y0+L.up*bump(s,0.86,0.72):y0-L.dn*bump(s,1.16,0.94); return [E.a+X,E.y+Y,E.f+Math.sqrt(Math.max(1e-6,Rm*Rm-X*X-Y*Y))]; }; K.lidP=lidP;
  const thOf=p=>Math.atan2(p[0],p[2]-ax(p[1])), faceF=(a,y)=>-0.05+hitOut(HF,a,y,-0.05,0,0,1,0.22); K.faceF=faceF;
  K.headPx=(a,y,f)=>{ const q=f==null?faceF(a,y):f; return px("head",0.5+0.5*mOfTh(Math.atan2(a,q-ax(y))),tOfY(y)); };
  const headUV=(th,y)=>uv("head",0.5+0.5*mOfTh(th),tOfY(y)), yN=H.neckBase, Qe=H.ear, eu=[Math.cos(Qe.lean),-Math.sin(Qe.lean)], earOff=(y,f)=>{ const q=(y-Qe.y)/Qe.k, e=(f-Qe.f)/Qe.k, v=q*eu[0]+e*eu[1], w=q*eu[1]-e*eu[0]; return sst(0.78,1.08,Math.hypot((w-0.0025)/0.0143,(v-0.0020)/0.0253)); }; K.earOff=(th,y)=>earOff(y,ax(y)+Math.cos(th)*0.076);   /* (0 under the ear, 1 outside: no hair pushes through its bowl) */   /* yN(th): the height (head's frame) where the skin ends under the collar */
  const skinW=(a,y,f)=>{ const h=y+0.55*(f+0.02), wh=sst(-0.130,-0.066,h), wc=1-sst(H.neckLow-0.010,H.neckLow+0.055,y+0.25*f); return [[B("head"),wh],[B("neck"),(1-wh)*(1-wc)],[B("chest"),(1-wh)*wc]]; }; K.skinW=skinW;
  { const v0=G.n, i0=G.I.length, hc=[]; const s0=thOf(lidP(0,true)), s1=thOf(lidP(1,true)), dg=D2R;
    if(LITE){ for(const t of [0,0.37,0.73]) hc.push([s0*t,-1]); for(const s of [0,0.20,0.42,0.64,0.84,1]) hc.push([0,s]); for(const t of [7.5,18,30,44,58]) hc.push([s1+t*dg,2]); }
    else { for(const t of [0,0.25,0.5,0.76]) hc.push([s0*t,-1]); for(const s of [0,0.10,0.22,0.36,0.50,0.64,0.78,0.90,1]) hc.push([0,s]); for(const t of [4,10,17,25,34,45,58]) hc.push([s1+t*dg,2]); }
    for(const c of hc) if(c[1]>=0&&c[1]<=1) c[0]=(thOf(lidP(c[1],true))+thOf(lidP(c[1],false)))/2;
    const rows=[], add=(k,y)=>rows.push([k,y]), M=H.lips; for(const y of (LITE?H.rows.lite:H.rows.full)) add("y",y); for(const d of (LITE?[0.0046]:[0.0100,0.0062,0.0034])) add("U",d); add("U",0); add("L",0); for(const d of (LITE?[0.0036]:[0.0026,0.0060])) add("L",d);
    for(const y of (LITE?[-0.0045,-0.0130,-0.0205]:[-0.0040,-0.0095,-0.0150,-0.0195,-0.0235])) add("y",y); { const w=H.nose.wing[1], b=H.nose.bar[2]; for(const y of (LITE?[w-0.0010,b-0.0030]:[w,w-0.0045,b-0.0030,b-0.0068])) add("y",y); }
    for(const y of (LITE?[M.up[0]+0.0062]:[M.up[0]+0.0070,M.up[0]+0.0030])) add("m",y); add("m",M.y+0.0009); add("m",M.y-0.0009); for(const y of (LITE?[M.lo[0]-0.0062]:[M.lo[0],M.lo[0]-0.0055])) add("m",y); for(const q of (LITE?[0.38,0.72,1]:[0.25,0.45,0.65,0.84,1])) add("j",q);
    const yJ=th=>{ const r=lerp(0.092,0.068,Math.pow(Math.sin(Math.min(th,PI/2)),2)), f=r*Math.cos(th); return Math.max(H.jaw[0]-H.jaw[1]*f,H.jaw[2]-H.jaw[3]*f); }, NT=LITE?6:9, half=[], WY=[], shJ=rows.filter(r=>r[0]==="j").map(r=>r[1]); while(rows.length&&rows[rows.length-1][0]==="j") rows.pop(); const m0=rows.findIndex(r=>r[0]==="m");
    for(let i=0;i<hc.length;i++){ const th=hc[i][0], s=hc[i][1], sn=Math.sin(th), cs=Math.cos(th), col=[], hit=y=>{ const r=hitOut(HF,0,y,ax(y),sn,0,cs,0.150); return [sn*r,y,ax(y)+cs*r]; };
      const yc=s<0?E.y+L.y0:E.y+L.y1, U=s>=0&&s<=1?lidP(s,true):null, D=U?lidP(s,false):null, far=s===2?sst(s1,s1+0.8,th):0, wg=sst(0.45,1.25,th), jy=yJ(th), my=M.y-0.0105;
      for(const [k,y] of rows){ if(k==="y") col.push(hit(y)); else if(k==="U") col.push(y===0&&U?U:hit((U?U[1]:yc)+y)); else if(k==="L") col.push(y===0&&D?D:y===0?hit(yc):hit((D?D[1]:yc)-y)); else { const q=Math.min(1.1,Math.abs(sn*0.088)/M.w); col.push(hit(y+M.smile*q*q+0.020*wg)); } }
      /* (at the sides the rows of the mouth climb towards the ear: the rows of the nose make room, so that the net never runs back over itself) */ for(let k=m0-1,g=LITE?0.0028:0.0016,lim=col[m0][1]+g;k>0&&rows[k][0]==="y"&&col[k][1]<lim;k--,lim+=g) col[k]=hit(lim);
      const q0=Math.min(1.1,Math.abs(sn*0.088)/M.w), a0=hit(my+M.smile*q0*q0+0.020*wg), tr=trace(HF,th,ax,Math.hypot(a0[0],a0[2]-ax(a0[1])),a0[1],(r,y)=>y<yN(th)-0.004,0.0030); let e=4; while(e<tr.length-8){ const dr=tr[e][0]-tr[e-1][0], dy=tr[e][1]-tr[e-1][1]; if(tr[e][1]<jy+0.003||(tr[e][1]<jy+0.022&&dr<-0.70*Math.hypot(dr,dy))) break; e++; } half.push(col); WY.push({tr,e,th,sn,cs}); }
    /* from the lower lip to the edge of the jaw (where the skin turns back), then under the jaw and down the neck: the same share of the way in every column, so that neighbours never zigzag */
    const EY=[]; WY.forEach((c,i)=>{ const p=WY[Math.max(0,i-1)].e, n=WY[Math.min(WY.length-1,i+1)].e, e=(p+2*c.e+n)/4, at=x=>{ const i=Math.min(c.tr.length-2,x|0), u=x-i, r=lerp(c.tr[i][0],c.tr[i+1][0],u), y=lerp(c.tr[i][1],c.tr[i+1][1],u); return [c.sn*r,y,ax(y)+c.cs*r]; }, m=c.tr.length-1; let ye=0; for(const q of shJ){ const p=at(e*q); ye=p[1]; half[i].push(p); } EY.push([c.th,ye]); for(let k=1;k<=NT;k++){ const w=Math.pow(k/NT,1.15), p=at(lerp(e,m,w)); p.push(lerp(lerp(tOfY(ye),1,w),tOfY(p[1]),sst(0.95,1.35,c.th))); half[i].push(p); } });
    for(let k=0;k<shJ.length;k++) rows.push(["j",shJ[k]]); K.jawY=th=>{ const t=Math.abs(th); let i=0; while(i<EY.length-2&&EY[i+1][0]<t) i++; const u=(t-EY[i][0])/(EY[i+1][0]-EY[i][0]); return t>EY[EY.length-1][0]?EY[EY.length-1][1]+0.030*(t-EY[EY.length-1][0]):lerp(EY[i][1],EY[i+1][1],u); };
    const nR=half[0].length, iU=rows.findIndex(r=>r[0]==="U"&&r[1]===0), wL=(j)=>{ const r=rows[j]; if(!r||r[0]!=="U") return 0; return r[1]===0?1:r[1]<0.004?0.80:r[1]<0.0065?0.42:0.08; }, R=[], N=hc.length;
    for(let j=0;j<nR;j++){ const id=[]; for(let i=-(N-1);i<N;i++){ const sd=i<0?-1:1, m=Math.abs(i), th=hc[m][0]*sd, p=half[m][j], s=hc[m][1], a=p[0]*sd; let q=[a,p[1],p[2]]; const tv=p[3]!=null?p[3]:tOfY(p[1]), yv=p[3]!=null?yOfT(tv):p[1], z=H.fuzz?H.fuzz(a,yv,p[2],th)*earOff(p[1],p[2]):0; if(z) q=[q[0]+Math.sin(th)*z,q[1]-0.25*z,q[2]+Math.cos(th)*z]; if(H.askew) H.askew(q);
        let w=skinW(a,p[1],p[2]); const lw=s>=0&&s<=1?wL(j)*Math.pow(Math.sin(PI*clamp(s,0.02,0.98)),0.5):0; const br=0.85*gs(p[1],H.brow.y,0.010)*sst(0.055,0.075,p[2]); if(lw>0) w=[[B(sd<0?"lidL":"lidR"),lw],[B("brow"),br*(1-lw)],[B("head"),(1-br)*(1-lw)]]; else { if(br>0.02) w=[[B("brow"),br],[B("head"),1-br]]; const mw=0.85*gs(p[1],M.y+0.002,0.012)*gs(Math.abs(a),M.w,0.014)*sst(0.05,0.07,p[2]); if(mw>0.02) w=[[B("mouth"),mw],[B("head"),1-mw]]; }
        id.push(G.v(HM(q[0],q[1],q[2]),[Math.sin(th),0,Math.cos(th)],uv("head",0.5+0.5*mOfTh(th),tv),w,H.surf?H.surf(a,yv,p[2],th):SK.skin,TAG.head)); } R.push(id); }
    G.skin(R,(j,i)=>{ if(j!==iU) return false; const m=Math.abs(i-(N-1)+0.5)+0.5, a=hc[m-1][1], b=hc[m][1]; return a>=0&&a<=1&&b>=0&&b<=1; });
    G.tidy(i0); G.orient(i0); G.agree(i0,HD,(a,y,f)=>y<HO[1]+M.y-0.014&&f>HO[2]); G.smooth(v0,i0,0); K.headRows={rows,half,hc};
    /* below the jaw and at the sides the shape itself says which way the skin faces: no edges of triangles, no seam to the back of the head */ const own=(v,k)=>{ if(k<=0) return; const p=G.at(v); grad(HD,p[0],p[1],p[2],g3,0.0012); G.N[v*3]=lerp(G.N[v*3],g3[2],k); G.N[v*3+1]=lerp(G.N[v*3+1],g3[1],k); G.N[v*3+2]=lerp(G.N[v*3+2],g3[0],k); }; K.own=own; for(let j=0;j<nR;j++) for(let i=0;i<R[j].length;i++){ const m=Math.abs(i-(N-1)); own(R[j][i],Math.max(j>=rows.length-1?1:0,sst(N-4.5,N-1.5,m))); }
    /* the back of the head and of the neck: fewer fields; it begins a little under the front's edge */
    const NB1=LITE?4:6, NB2=LITE?8:11, thA=hc[N-1][0]-9*dg, yT=H.backTop, bk=[]; { const v1=G.n, i1=G.I.length; for(let j=0;j<=NB2;j++){ const id=[]; for(let i=-NB1;i<=NB1;i++){ const u=(i+NB1)/(2*NB1), th=lerp(thA,TAU-thA,u), y=lerp(yT,yN(th>PI?TAU-th:th)-0.002,j/NB2), r=hitOut(HF,0,y,ax(y),Math.sin(th),0,Math.cos(th),0.150), t2=th>PI?th-TAU:th, z=(H.fuzz?H.fuzz(Math.sin(th)*r,y,ax(y)+Math.cos(th)*r,t2)*earOff(y,ax(y)+Math.cos(th)*r):0)-(Math.abs(i)===NB1?0.0007:0), rr=r+z, p=[Math.sin(th)*rr,y,ax(y)+Math.cos(th)*rr];
          const u2=headUV(t2,y); if(i===0) u2[0]=headUV(PI*0.999,y)[0]; id.push(G.v(HM(p[0],p[1],p[2]),[Math.sin(th),0,Math.cos(th)],u2,skinW(p[0],p[1],p[2]),H.surf?H.surf(p[0],y,p[2],t2):SK.skin,TAG.head)); } bk.push(id); }
        /* (the two halves meet behind: the seam's column gets a second set of vertices with the other end of the picture) */ const bl=bk.map(id=>{ const q=id[NB1], p=G.at(q), u2=headUV(-PI*0.999,p[1]-HO[1]); return G.v(p,G.nat(q),u2,skinW(p[0],p[1]-HO[1],p[2]-HO[2]),H.surf?H.surf(p[0],p[1]-HO[1],p[2]-HO[2],PI):SK.skin,TAG.head); });
        G.skin(bk.map(id=>id.slice(0,NB1+1))); G.skin(bk.map((id,j)=>[bl[j]].concat(id.slice(NB1+1)))); G.tidy(i1); G.orient(i1); G.smooth(v1,i1,0); for(let v=v1;v<G.n;v++) own(v,1); }
    if(H.hideSkin) G.cull(i0,(a,y,f)=>H.hideSkin(a,y-HO[1],f-HO[2])); }

  /* ---- the eyes: the front of the ball with the painted iris ---- */
  for(const sd of [-1,1]){ const c=HM(sd*E.a,E.y,E.f), TH=LITE?[0,0.46,1.00,1.50]:[0,0.22,0.46,0.80,1.14,1.50], NU=LITE?8:12, i0=G.I.length, R=[]; for(const th of TH){ const id=[]; for(let i=0;i<=NU;i++){ const ph=i/NU*TAU, n=[Math.sin(th)*Math.sin(ph),Math.sin(th)*Math.cos(ph),Math.cos(th)]; id.push(G.v([c[0]+n[0]*E.R,c[1]+n[1]*E.R*(1-0.24*sst(0.75,1.20,th)),c[2]+n[2]*E.R+(th<0.35?0.0008:0)],n,uv("eye",0.5+n[0]*0.52,0.5-n[1]*0.52),W1(sd<0?"eyeL":"eyeR"),SK.eye,TAG.eye)); } R.push(id); } G.skin(R); G.tidy(i0); G.orient(i0);
    /* (and behind its rim a dark reddish funnel that runs out to the skin of the face: in the corners of the lids nobody looks through the head to the sky) */ const i2=G.I.length, F=[[],[]]; for(let i=0;i<=NU;i++){ const ph=i/NU*TAU, s=Math.sin(ph), k=Math.cos(ph), t=1.18, r=E.R-0.0005, pu=(j,p,m)=>F[j].push(G.v(p,[-s*0.5,-k*0.5,0.8],uv("eye",0.03,0.5),W1("head"),SK.skin,TAG.eye,[0.46*m,0.27*m,0.23*m])), o=[c[0]+s*0.0195,c[1]+k*0.0120,c[2]+0.0090]; pu(0,[c[0]+Math.sin(t)*s*r,c[1]+Math.sin(t)*k*r,c[2]+Math.cos(t)*r],1); while(K.HD(o[0],o[1],o[2])>-0.0036&&o[2]>c[2]-0.0140) o[2]-=0.0015; pu(1,o,0.55); } G.skin(F); G.orient(i2); }

  /* ---- the ears: a rolled rim, the groove, the inner fold, the bowl, the lobe; the front grows out of the cheek ---- */
  { const Q=H.ear, k=Q.k, NO=LITE?11:19, QS=LITE?[1,0.84,0.52,0]:[1,0.93,0.81,0.64,0.38,0], n1=QS.length-1, up=[Math.cos(Q.lean),-Math.sin(Q.lean)], bk=[-Math.sin(Q.lean),-Math.cos(Q.lean)], ts=spread(-PI,PI,NO,t=>(Math.abs(t)>2.55?0.55:1)*(1+0.4*gs(t,-1.5,0.55)+0.25*gs(t,1.35,0.6)));
    for(const sd of [-1,1]){ const v0=G.n, i0=G.I.length, R=[], place=(w,v)=>[Q.y+(up[0]*v+bk[0]*w)*k,Q.f+(up[1]*v+bk[1]*w)*k], skull=(w,v)=>{ const p=place(w,v); return hitOut(HF,0,p[0],p[1],1,0,0,0.110); }, bk2=[];
      for(let i=0;i<=NO;i++){ const t=ts[i], R0=earR(t), id=[]; for(let j=0;j<=n1;j++){ const q=QS[j], w=R0*q*Math.cos(t), v=R0*q*Math.sin(t), p=place(w,v), h=earH(w,v)*k, o=Math.max(0,w+0.0118), base=skull(Math.min(w,-0.0078),v)-0.0010+(o*Q.stand+0.0024*sst(0,0.005,o))*k, x0=Math.max(base+h,q<0.8?skull(w,v)+0.0022:0), x=H.earUnder?Math.min(x0,skull(w,v)+H.earUnder(x0,p[0],p[1])):x0, dk=sst(0.0005,-0.0070,h), e=earUV(w,v); id.push(G.v(HM(sd*x,p[0],p[1]),[sd,0,0.2],uv("ear",e[0],e[1]),W1("head"),SK.skin,TAG.ear,[lerp(1,0.84,dk),lerp(0.98,0.70,dk),lerp(0.96,0.67,dk)])); if(j===0){ const w2=w*0.84, v2=v*0.84, p2=place(w2,v2); bk2.push([G.at(id[0]),HM(sd*(skull(w2,v2)-0.002),p2[0],p2[1]),[0.2*sd,Math.sin(t),-Math.cos(t)]]); } } R.push(id); }
      G.skin(R); G.tidy(i0); G.orient(i0); G.smooth(v0,i0,0.15); const i1=G.I.length, pl=uv("ear",0.97,0.5); G.skin([bk2.map(e=>G.v(e[0],e[2],pl,W1("head"),SK.skin,TAG.ear,[0.95,0.86,0.84])),bk2.map(e=>G.v(e[1],e[2],pl,W1("head"),SK.skin,TAG.ear,[0.70,0.52,0.48]))]); G.orient(i1); if(H.hideEar) G.cull(i0,(a,y,f)=>H.hideEar(a,y-HO[1],f-HO[2])); } }

  /* the trousers' distance (the shirt and the belt lie on it) */
  const P=T.pants, LD=T.legD, HIP=T.hipD, c0=P.crotch-0.035, c1=P.crotch+0.040, LF=T.legFold||(()=>0), HPF=T.hipFold||(()=>0), pair=(x,y,f)=>smin(LD(x,y,f),LD(-x,y,f),0.010);
  const PD=(a,y,f)=>{ const x=a<0?-a:a; if(y<=c0) return pair(x,y,f); const h=smin(HIP(x,y,f),LD(x,y,f),lerp(0.030,0.008,sst(0.05,0.13,x))); return y>=c1?h:lerp(pair(x,y,f),h,sst(c0,c1,y)); }; K.PD=PD;

  /* ================= THE SHIRT ================= */
  const SH=T.shirt, SD=T.shirtD; K.SD=SD; const DO=SH.dome, neckl=SH.neckline, SF=T.shirtFold||(()=>0);
  /* (up to the armpits rings at one height; over the shoulders rings that rise from the line of the armpits to the neck, like the lines of latitude) */
  /* (at the shoulders the shirt already swings out toward the sleeves: UN = the shirt melted with the upper arms; its skin follows that shape until it is 10 mm above the bare trunk, there the sleeve takes over without a step) */
  const arms=[-1,1].map(sd=>{ const X=sd<0?"L":"R", h=J["arm"+X], e=J["fore"+X], t=nrm3(sub3(e,h)), q=go3(h,t,dist3(h,e)*1.02), r0=T.slv.r[0], r1=T.slv.r[1]; return (a,y,f)=>sdC(a,y,f, h[0],h[1],h[2], q[0],q[1],q[2], r0,r1); }), UN=(a,y,f)=>smin(SD(a,y,f),arms[a<0?0:1](a,y,f),T.slv.melt||0.045); K.UN=UN;
  const skinR=(y0,s,u,c)=>{ const r=hitOut(SD,0,y0,DO[1],s,u,c,0.260), a=s*r, y=y0+u*r; if(Math.abs(a)<0.07||y<T.slv.mid[1]-0.24) return r; let q=r; for(let k=0;k<5;k++){ const x=s*q, h=y0+u*q, z=DO[1]+c*q, d=UN(x,h,z); q+=-d; if(q>r+0.010){ q=r+0.010; break; } } return Math.max(r,Math.min(q,r+0.010)); };
  const elN=ph=>{ const p=neckl(ph), r=Math.hypot(p[0],p[2]-DO[1]); return Math.atan2(p[1]-DO[0],r*Math.sign(p[0]*Math.sin(ph)+(p[2]-DO[1])*Math.cos(ph)||1)); };
  const shirtUV=(ph,y,q)=>uv("shirt",0.5+0.5*mOfPhi(ph),q>0?SHT*(1-q):lerp(SHT,1,clamp((DO[0]-y)/(DO[0]-SH.y0),0,1)));
  K.shirtPx=(a,y,back)=>{ let f=0; if(y>DO[0]){ const r=hitOut(SD,a,y,DO[1],0,0,back?-1:1,0.25); f=back?-r:r; const ph=Math.atan2(a,f), el=Math.atan2(y-DO[0],Math.hypot(a,f)); return px("shirt",0.5+0.5*mOfPhi(ph),SHT*(1-clamp(el/elN(ph),0,1))); } const r=hitOut(SD,a,y,DO[1],0,0,back?-1:1,0.25); f=back?-r:r; return px("shirt",0.5+0.5*mOfPhi(Math.atan2(a,f)),lerp(SHT,1,clamp((DO[0]-y)/(DO[0]-SH.y0),0,1))); };
  K.chestW=(a,y)=>{ const w1=sst(J.hips[1]+0.02,J.spine[1]+0.05,y), w2=sst(J.spine[1]+0.02,J.chest[1]+0.05,y); return [[B("hips"),1-w1],[B("spine"),w1*(1-w2)],[B("chest"),w1*w2]]; };
  { const v0=G.n, i0=G.I.length, NC=LITE?22:36, ND=LITE?5:7, R=[], ys=LITE?SH.rows.lite:SH.rows.full, ph=[], bt=T.belt; for(let i=0;i<=NC;i++) ph.push(phiOfM(i/NC*2-1)*0.62+0.38*(i/NC*2-1)*PI); K.shPh=ph; const over=bt?ph.map(p=>hitOut((a,y,f)=>PD(a,Math.min(y,P.top-0.004),f),0,bt.y1-0.004,DO[1],Math.sin(p),0,Math.cos(p),0.240)+bt.th):null;
    const shW=(a,y)=>{ const w=K.chestW(a,y), s=0.75*sst(0.10,0.17,Math.abs(a))*sst(DO[0]-0.02,DO[0]+0.08,y); if(s>0.01){ for(const e of w) e[1]*=1-s; w.push([B(a<0?"clavL":"clavR"),s]); } return w; };
    ys.forEach((y,n)=>{ const id=[], hem=[]; ph.forEach((p,i)=>{ const s=Math.sin(p), c=Math.cos(p); let r=skinR(y,s,0,c)+SF(p,y,0); if(over) r=Math.max(r,over[i]+lerp(0.0050,-0.0300,sst(bt.y1+0.006,bt.y1+0.060,y))); const q=[s*r,y,DO[1]+c*r]; if(n===0) hem.push(G.v([s*(r-0.013),y+0.004,DO[1]+c*(r-0.013)],[s*0.3,-1,c*0.3],shirtUV(p,y,0),shW(q[0],y),SK.team,TAG.shirt,[0.25,0.25,0.25])); id.push(G.v(q,[s,0,c],shirtUV(p,y,0),shW(q[0],y),SK.team,TAG.shirt)); }); if(n===0) R.push(hem); R.push(id); });
    for(let k=1;k<=ND;k++){ const q=k/ND, id=[]; for(const p of ph){ const e=elN(p)*q, s=Math.sin(p)*Math.cos(e), c=Math.cos(p)*Math.cos(e), u=Math.sin(e); let P; if(k===ND) P=neckl(p); else { const r=skinR(DO[0],s,u,c)+SF(p,DO[0],q); P=[s*r,DO[0]+u*r,DO[1]+c*r]; } id.push(G.v(P,[s,u,c],shirtUV(p,DO[0],q),shW(P[0],P[1]),SK.team,TAG.shirt)); } R.push(id); }
    G.skin(R); G.orient(i0); G.smooth(v0,i0,0); K.shirtRange=[v0,i0,G.I.length];
    /* (where the arm grows out, sleeve and shirt face the same way: that of the melted shape) */ K.meltN=(v,k)=>{ const p=G.at(v); grad(UN,p[0],p[1],p[2],g3,0.003); G.N[v*3]=lerp(G.N[v*3],g3[2],k); G.N[v*3+1]=lerp(G.N[v*3+1],g3[1],k); G.N[v*3+2]=lerp(G.N[v*3+2],g3[0],k); const l=Math.hypot(G.N[v*3],G.N[v*3+1],G.N[v*3+2])||1; for(let e=0;e<3;e++) G.N[v*3+e]/=l; }; for(let v=v0;v<G.n;v++){ const p=G.at(v), d=arms[p[0]<0?0:1](p[0],p[1],p[2]); if(d<0.05) K.meltN(v,sst(0.05,0.02,d)); if(d<0.01&&UN(p[0],p[1],p[2])<-0.0012){ const q=snap(UN,p.slice(),0.0010), n=grad(UN,q[0],q[1],q[2],[0,0,0],0.003); G.lit.set(v,[q,n]); } } G.cull(i0,(a,y,f)=>y>T.slv.mid[1]-T.slv.len+0.040&&UN(a,y,f)<-0.0040&&arms[a<0?0:1](a,y,f)<-0.0060); }

  /* ---- the collar: the band round the neck and the leaf that falls outward over the shirt ---- */
  if(SH.collar){ const C=SH.collar, NC=LITE?16:24, v0=G.n, i0=G.I.length, R=[[],[],[],[],[],[]], In=[[],[]], E1=curve(C.edge,1), E2=curve(C.edge,2), E3=curve(C.edge,3); for(let i=0;i<=NC;i++){ const s=i/NC, ph=lerp(C.gap,TAU-C.gap,s), p2=ph>PI?ph-TAU:ph, ab=Math.abs(p2), sd=p2<0?-1:1, N0=neckl(p2), h=C.high(ab), cz=neckl(0)[2]*0.5+neckl(PI)[2]*0.5, rx=N0[0], rf=N0[2]-cz, rl=Math.hypot(rx,rf)||1, ox=rx/rl, of=rf/rl;
        const e=snap(SD,[sd*E1(ab/D2R),E2(ab/D2R),E3(ab/D2R)],C.off), fold=[rx-ox*C.lean,N0[1]+h,N0[2]-of*C.lean], mid=mix3(fold,e,0.45); const m2=SD(mid[0],mid[1],mid[2]); if(m2<C.off+0.001) snap(SD,mid,C.off+0.001); mid[0]+=ox*0.003; mid[2]+=of*0.003; mid[1]+=0.002;
        const w=[[B("chest"),0.86],[B("neck"),0.14]], nn=[ox,0.5,of], put=(j,p,n,t,c)=>R[j].push(G.v(p,n,uv("collar",s,t),w,SK.team,TAG.collar,c));
        /* (a dark floor between the neck and the band: nobody looks through the collar to the sky behind him) */ for(const [j,m,y,c] of [[0,0.70,-0.020,0.05],[1,0.990,-0.006,0.22]]) In[j].push(G.v([rx*m,N0[1]+y,cz+rf*m],[-ox*0.4,0.9,-of*0.4],uv("collar",s,0.02),w,SK.team,TAG.collar,[c,c,c]));
        put(0,[rx*0.985,N0[1]-0.006,cz+rf*0.985],[-ox,0,-of],0.02,[0.55,0.55,0.55]); put(1,[fold[0]-ox*0.0018,fold[1]-0.0030,fold[2]-of*0.0018],[-ox,0.3,-of],0.16,[0.80,0.80,0.80]); put(2,[fold[0]+ox*0.0022,fold[1]+0.0006,fold[2]+of*0.0022],[ox*0.4,1,of*0.4],0.24); put(3,mid,nn,0.60); put(4,e,nn,1); const e2=snap(SD,[e[0]-ox*0.004,e[1],e[2]-of*0.004],0.0004); put(5,e2,[ox,-0.6,of],1,[0.5,0.5,0.5]); }
    G.skin(R); G.skin(In); G.orient(i0); G.smooth(v0,i0,0.12); K.collar=R; }

  /* ================= SLEEVES, ARMS, HANDS ================= */
  K.hands={}; const AR=T.armRows, aw=curve(AR,1), ad=curve(AR,2), as=curve(AR,3);
  for(const sd of [-1,1]){ const A=T.arm[sd], X=sd<0?"L":"R", sh=J["arm"+X], el=J["fore"+X], wr=J["hand"+X], L1=dist3(sh,el), L2=dist3(el,wr), Lt=L1+L2, t1=nrm3(sub3(el,sh)), t2=nrm3(sub3(wr,el)), pn=nrm3(cross3(t1,t2)), hs=-sd;
    /* the line of the arm, bent softly at the elbow; u = the side to which the elbow bends, o = the outer side */
    const soft=A.soft||0.030, rw=A.round==null?0.034:A.round, at=s=>{ const e=s-L1; if(Math.abs(e)>=rw) return e<0?go3(sh,t1,s):go3(el,t2,e); const u=(e+rw)/(2*rw), a=rw*(1-u)*(1-u), b=rw*u*u; return [el[0]-t1[0]*a+t2[0]*b,el[1]-t1[1]*a+t2[1]*b,el[2]-t1[2]*a+t2[2]*b]; }, tan=s=>nrm3(sub3(at(Math.min(Lt+0.03,s+soft)),at(Math.max(-0.05,s-soft))));
    const frame=s=>{ const c=at(s), t=tan(s); let u=nrm3(cross3(pn,t)); if(dot3(u,s<L1?t2:t1)*(s<L1?1:-1)<0) u=[-u[0],-u[1],-u[2]]; const v=cross3(t,u); return {c,t,u,o:[v[0]*hs,v[1]*hs,v[2]*hs]}; };
    /* the hand's own frame: l along it, t to the thumb, p out of the palm */
    const lv=nrm3(A.l), pv=(()=>{ const d=dot3(A.p,lv); return nrm3([A.p[0]-lv[0]*d,A.p[1]-lv[1]*d,A.p[2]-lv[2]*d]); })(), tv=(()=>{ const c=cross3(lv,pv); return [c[0]*hs,c[1]*hs,c[2]*hs]; })(), hp=(l,t,p)=>[wr[0]+lv[0]*l+tv[0]*t+pv[0]*p,wr[1]+lv[1]*l+tv[1]*t+pv[1]*p,wr[2]+lv[2]*l+tv[2]*t+pv[2]*p], hd=(l,t,p)=>[lv[0]*l+tv[0]*t+pv[0]*p,lv[1]*l+tv[1]*t+pv[1]*p,lv[2]*l+tv[2]*t+pv[2]*p];
    /* how far the forearm is turned at the wrist: from the bending side to the palm's side */
    const Fw=frame(Lt), tw=Math.atan2(-dot3(pv,Fw.o),dot3(pv,Fw.u)), turn=s=>tw*sst(L1-0.01,Lt-0.01,s);
    K.hands[sd]={at,frame,L1,L2,Lt,H:hp,D:hd,l:lv,t:tv,p:pv,sh,el,wr,t1,t2};
    const cap0=T.slv.len, UNI=K.UN; K.hands[sd].uni=UNI;
    /* THE SLEEVE: rings round a line that comes out of the shoulder from the neck's side and bends down into the arm */
    { const NA=LITE?13:20, v0=G.n, i0=G.I.length, Q0=[sd*T.slv.in[0],T.slv.in[1],T.slv.in[2]], Q1=[sd*T.slv.mid[0],T.slv.mid[1],T.slv.mid[2]], Q2=go3(sh,t1,0.050), bz=(q,k)=>(1-q)*(1-q)*Q0[k]+2*q*(1-q)*Q1[k]+q*q*Q2[k], bd=(q,k)=>2*(1-q)*(Q1[k]-Q0[k])+2*q*(Q2[k]-Q1[k]), rg=[], SLF=T.sleeveFold||(()=>0);
      for(const q of (LITE?[0,0.28,0.50,0.70,0.86,1]:[0,0.20,0.38,0.54,0.68,0.84,1])) rg.push([[bz(q,0),bz(q,1),bz(q,2)],nrm3([bd(q,0),bd(q,1),bd(q,2)]),lerp(-0.075,0.050,q)]); for(const q of (LITE?[0.28,0.54,0.79,0.93,1]:[0.18,0.36,0.54,0.72,0.88,1])) rg.push([go3(sh,t1,lerp(0.050,cap0,q)),t1,lerp(0.050,cap0,q)]);
      const R=[]; for(const [c,t,s1] of rg){ const fr=frame(Math.max(0,s1)).u, d=dot3(fr,t), u=nrm3([fr[0]-t[0]*d,fr[1]-t[1]*d,fr[2]-t[2]*d]), cr=cross3(t,u), o=[cr[0]*hs,cr[1]*hs,cr[2]*hs], id=[], v1=(s1+0.075)/(cap0+0.075), wa=sst(-0.030,0.060,s1);
        for(let i=0;i<=NA;i++){ const an=i/NA*TAU, ca=Math.cos(an), sa=Math.sin(an), dv=[u[0]*ca+o[0]*sa,u[1]*ca+o[1]*sa,u[2]*ca+o[2]*sa], q=Math.min(hitIn(UNI,c[0],c[1],c[2],dv[0],dv[1],dv[2],T.slv.max),T.slv.max-0.002)+(s1<-0.03?-0.004:0.0010)+SLF(i/NA,v1,sd), p=go3(c,dv,q), w=K.chestW(p[0],p[1]); for(const e of w) e[1]*=(1-wa)*0.5; w.push([B("clav"+X),(1-wa)*0.5],[B("arm"+X),wa]); id.push(G.v(p,dv,uv("sleeve"+X,i/NA,v1),w,SK.team,TAG.sleeve)); } R.push(id); }
      G.skin(R); G.cull(i0,(a,y,f)=>SD(a,y,f)<0.0060); G.orient(i0); G.smooth(v0,i0,0); rg.forEach((e,j)=>{ const k=sst(0.075,0.005,e[2]); if(k>0) for(const v of R[j]) K.meltN(v,k); });
      /* the hem's edge and the dark behind it */ const lr=R[R.length-1], Fm=frame(cap0), i1=G.I.length, a1=lr.map((q,i)=>G.v(G.at(q),Fm.t,uv("sleeve"+X,i/NA,1),W1("arm"+X),SK.team,TAG.sleeve,[0.42,0.42,0.42])), b1=lr.map((q,i)=>{ const an=i/NA*TAU, p=go3(go3(Fm.c,Fm.u,Math.cos(an)*(ad(cap0/L1)-0.002)),Fm.o,Math.sin(an)*(aw(cap0/L1)-0.002)); return G.v(go3(p,Fm.t,-0.022),Fm.t,uv("sleeve"+X,i/NA,1),W1("arm"+X),SK.team,TAG.sleeve,[0.10,0.10,0.10]); }); G.skin([a1,b1]); G.orient(i1); K.hands[sd].sleeve=R; }
    /* THE ARM: rings from under the sleeve to the wrist; the elbow's bone stands out behind */
    { const NA=LITE?10:15, v0=G.n, i0=G.I.length, R=[], s0=cap0-0.026, ss=spread(s0,Lt-0.002,LITE?(A.rings||9):14,s=>1+(A.bend==null?2.2:A.bend)*gs(s,L1,0.030)+0.5*gs(s,Lt,0.03)); for(const s of ss){ const F=frame(s), k=s<L1?s/L1:1+(s-L1)/L2, an0=turn(s), c0=Math.cos(an0), s0b=Math.sin(an0), u=[F.u[0]*c0-F.o[0]*s0b,F.u[1]*c0-F.o[1]*s0b,F.u[2]*c0-F.o[2]*s0b], o=[F.o[0]*c0+F.u[0]*s0b,F.o[1]*c0+F.u[1]*s0b,F.o[2]*c0+F.u[2]*s0b], rw=aw(k), rd=ad(k), sf=as(k), wF=sst(L1-0.045,L1+0.040,s), wH=0.45*sst(Lt-0.050,Lt+0.004,s), eb=T.elbow*gs(s,L1+0.004,0.016), id=[];
        for(let i=0;i<=NA;i++){ const an=i/NA*TAU, ca=Math.cos(an), sa=Math.sin(an), back=ca<0?ca*ca*(0.35-0.65*ca):0, q1=rd*ca+sf-eb*back, q0=rw*sa*(1-0.30*back*gs(s,L1+0.004,0.022)), p=go3(go3(F.c,u,q1),o,q0), n=nrm3([u[0]*ca/rd+o[0]*sa/rw,u[1]*ca/rd+o[1]*sa/rw,u[2]*ca/rd+o[2]*sa/rw]), dk=lerp(0.62,1,sst(cap0-0.004,cap0+0.016,s)); id.push(G.v(p,n,uv("arm",i/NA,(s-s0)/(Lt-s0)),[[B("arm"+X),1-wF],[B("fore"+X),wF*(1-wH)],[B("hand"+X),wF*wH]],SK.skin,TAG.arm,[dk,dk*lerp(0.90,1,dk),dk*lerp(0.86,1,dk)])); } R.push(id); }
      G.skin(R); if(A.hide) G.cull(i0,A.hide); G.orient(i0); G.smooth(v0,i0,0); K.hands[sd].arm=R; } }
  for(const sd of [-1,1]) handSkin(K,sd);

  /* ================= THE TROUSERS ================= */
  /* a leg's picture: s = round the leg from its inner side (0) over the front (0.25), the outside (0.5) and the back (0.75) to the inner side again (1); t = down from the belt to the hem. fi = the angle round the leg: 0 in front, PI/2 outside, PI behind, -PI/2 or 3PI/2 inside */
  const legS=fi=>((fi<-PI/2-1e-6?fi+TAU:fi)+PI/2)/TAU, legUV=(sd,fi,y)=>uv(sd<0?"legL":"legR",legS(fi),(P.top-y)/(P.top-P.hem)); K.legPx=(sd,fi,y)=>px(sd<0?"legL":"legR",legS(fi),(P.top-y)/(P.top-P.hem));
  const legW=(sd,y)=>{ const w0=sst(J.thighL[1]+0.055,J.thighL[1]-0.080,y), w1=sst(J.shinL[1]+0.060,J.shinL[1]-0.060,y); return [[B("hips"),1-w0],[B(sd<0?"thighL":"thighR"),w0*(1-w1)],[B(sd<0?"shinL":"shinR"),w0*w1]]; };
  /* the seat: one ring round both legs; its two halves have their own pictures and meet in the middle in front and behind */
  { const NC=LITE?11:16, ys=LITE?P.seat.lite:P.seat.full, v0=G.n, i0=G.I.length; for(const sd of [-1,1]){ const R=[]; for(const y of ys){ const id=[], cf=P.mid(y); for(let i=0;i<=NC;i++){ const ph=i/NC*PI, s=Math.sin(ph), c=Math.cos(ph), r=hitOut(PD,0,y,cf,sd*s,0,c,0.260)+HPF(ph,y,sd), a=sd*s*r, f=cf+c*r, x=a*sd, w=legW(sd,y), k=0.5*sst(0.045,0,x); if(k>0.01){ w.push([B(sd<0?"thighR":"thighL"),w[1][1]*k]); w[1][1]*=1-k; } id.push(G.v([i===0||i===NC?0:a,y,f],[sd*s,0,c],legUV(sd,Math.atan2(x-P.lx(y),f-P.lf(y)),y),w,SK.denim,TAG.pants)); } R.push(id); } G.skin(R); }
    G.orient(i0); G.smooth(v0,i0,0); K.seatRange=[v0,G.n]; }
  /* (the columns round a leg, in degrees from the front to the outside: wider apart behind, where no lens of the game looks) */
  const LFI=(LITE?[-90,-60,-30,0,30,60,90,132,180,228,270]:[-90,-68,-46,-23,0,23,46,68,90,118,149,180,211,242,270]).map(g=>g*D2R);
  for(const sd of [-1,1]){ const NA=LFI.length-1, ys=LITE?P.legs.lite:P.legs.full, v0=G.n, i0=G.I.length, R=[], S1=W1(sd<0?"shinL":"shinR"); ys.forEach((y,j)=>{ const id=[], cx=P.lx(y), cf=P.lf(y), F=y>c0?PD:(a,yy,f)=>LD(a*sd,yy,f); for(let i=0;i<=NA;i++){ const fi=LFI[i], s=Math.sin(fi), c=Math.cos(fi); let r=hitIn(F,sd*cx,y,cf,sd*s,0,c,0.170); r+=LF(fi,y,sd)*(y>c0?0.4:1)-(j===0?0.0025:0); if(s<-1e-6) r=Math.min(r,(cx-0.0008)/-s); id.push(G.v([sd*(cx+s*r),y,cf+c*r],[sd*s,0,c],legUV(sd,fi+(i===NA?-1e-4:i===0?1e-4:0),y),legW(sd,y),SK.denim,TAG.pants)); } R.push(id); });
    G.skin(R); G.orient(i0); G.smooth(v0,i0,0); for(let j=0;j<2;j++) for(const q of R[j]){ const p=G.at(q); grad(PD,p[0],p[1],p[2],g3,0.0015); G.N[q*3]=g3[2]; G.N[q*3+1]=g3[1]; G.N[q*3+2]=g3[0]; }
    /* the inside of the hem */ const lr=R[R.length-1], y=ys[ys.length-1], i1=G.I.length, cx=sd*P.lx(y), cf=P.lf(y), u0=legUV(sd,0,y); G.skin([lr.map(q=>G.v(G.at(q),[0,-1,0],u0,S1,SK.denim,TAG.pants,[0.22,0.22,0.22])),lr.map(q=>{ const p=G.at(q); return G.v([lerp(cx,p[0],0.72),y+0.030,lerp(cf,p[2],0.72)],[0,-1,0],u0,S1,SK.denim,TAG.pants,[0.06,0.06,0.06]); })]); G.orient(i1); K["leg"+(sd<0?"L":"R")]=R; }
  { const [v0,v1]=K.seatRange, yl=(LITE?P.seat.lite:P.seat.full), yb=yl[yl.length-1]; for(let v=v0;v<v1;v++){ const p=G.at(v); if(p[1]>yb+0.004) continue; grad(PD,p[0],p[1],p[2],g3,0.0015); G.N[v*3]=g3[2]; G.N[v*3+1]=g3[1]; G.N[v*3+2]=g3[0]; } }

  /* ---- the belt ---- */
  if(T.belt){ const b=T.belt, PHS=K.shPh, NC=PHS.length-1, RR=[[b.y0,-0.001],[b.y0+0.0015,b.th],[b.y1,b.th]], BD=(a,y,f)=>PD(a,Math.min(y,P.top-0.004),f); K.grid(NC,2,(u,v,i,j)=>{ const ph=PHS[i], y=RR[j][0], s=Math.sin(ph), c=Math.cos(ph), r=hitOut(BD,0,y,DO[1],s,0,c,0.240)+RR[j][1]; return {p:[s*r,y,DO[1]+c*r],n:[s,j===0?-0.8:0,c],uv:uv("belt",0.5+ph/TAU,v),c:j===0?[0.5,0.5,0.5]:j===2?[0.62,0.62,0.62]:null}; },{w:W1("hips"),s:SK.leather,tag:TAG.belt,keep:0.4});   /* (the same directions as the shirt: its edge lies on the belt without a gap) */
    K.beltAt=(ph,y,off)=>{ const s=Math.sin(ph), c=Math.cos(ph), r=hitOut(BD,0,y,P.mid(y),s,0,c,0.240)+off; return [s*r,y,P.mid(y)+c*r]; }; }

  /* ================= THE SHOES: rings from the heel to the toe; flat below, round above ================= */
  /* (a ring, from the middle below over the outside to the middle above: share of the half width, height: below 1 = in the sole, above 1 = in the upper, and how far up in the picture) */
  { const S=T.shoe, W=curve(S.rows,1), U=curve(S.rows,2), D0=curve(S.rows,3), CX=curve(S.rows,4), NF=LITE?8:11, f0=S.rows[0][0], f1=S.rows[S.rows.length-1][0], fs=spread(f0,f1,NF,f=>1+1.6*gs(f,f0,0.022)+2.2*gs(f,f1,0.030));
    const half=LITE?[[0,0,0],[0.92,0,0.09],[1+S.lip,1,0.27],[0.96,1.44,0.54],[0.66,1.86,0.80],[0,2,1]]:[[0,0,0],[0.92,0,0.09],[1+S.lip,0.10,0.12],[1+S.lip,1,0.27],[0.97,1.06,0.30],[0.97,1.42,0.52],[0.80,1.76,0.72],[0.44,1.96,0.88],[0,2,1]], NH=half.length-1, NA=2*NH;
    for(const sd of [-1,1]){ const an0=J[sd<0?"footL":"footR"], v0=G.n, i0=G.I.length, R=[], turn=S.out*sd, ct=Math.cos(turn), st=Math.sin(turn), pl=(x,y,f)=>{ const p=[an0[0]+x*ct+f*st,y,an0[2]+f*ct-x*st], m=LITE?-0.0100:-0.0075; if(f<0.02&&y>P.hem+0.002){ const L=(a,yy,g)=>LD(a*sd,y,g); if(L(p[0],y,p[2])>m){ snap(L,p,m); p[1]=y; } } return p; }, /* (the heel stays inside the trouser leg) */ bone=W1(sd<0?"footL":"footR");
      fs.forEach((f,j)=>{ const e=j===0?-1:j===fs.length-1?1:0, w=W(f), top=U(f), low=D0(f), cx=CX(f)*sd, ym=low+S.sole, id=[]; for(let i=0;i<=NA;i++){ const h=half[i<=NH?i:NA-i], x=(i<=NH?1:-1)*h[0]*w, y=h[1]<=1?low+S.sole*h[1]:ym+(top-ym)*(h[1]-1); id.push(G.v(pl(cx+x,y,f),[Math.sign(x)*ct*(e?0.1:1)+e*st,(h[1]-0.9)*(e?0.1:1),-Math.sign(x)*st*(e?0.1:1)+e*ct],uv("shoe",(f-f0)/(f1-f0),1-h[2]),bone,SK.leather,TAG.shoe)); } R.push(id); });
      for(const r of [R[0],R[R.length-1]]) for(let i=0;i<NH;i++){ G.tri(r[i],r[i+1],r[NA-i-1]); G.tri(r[i],r[NA-i-1],r[NA-i]); }   /* (heel and toe are closed from side to side, so that the sole's line runs on) */
      G.skin(R); G.tidy(i0); G.orient(i0); G.smooth(v0,i0,0); G.cull(i0,(a,y,f)=>y>P.hem+0.030&&LD(a*sd,y,f)<-0.0060); } }   /* (what stands inside the trouser leg is not needed) */

  /* ---- what throws shade at close range: the trunk, the arms, the hands, the legs, the head ---- */
  { const N=K.near; N.push(["trunk",(a,y,f)=>y>T.slv.mid[1]-0.26?UN(a,y,f):y>P.top-0.02?SD(a,y,f):PD(a,y,f)]); for(const sd of [-1,1]){ const h=K.hands[sd], s=h.sh, e=h.el, w=h.wr, m=go3(w,h.l,0.10*T.hand.k), r=T.armRows, rf=ad(1.2), rw=(ad(2)+aw(2))/2; N.push([sd<0?"armL":"armR",(a,y,f)=>Math.min(sdC(a,y,f, e[0],e[1],e[2],w[0],w[1],w[2],rf,rw),sdC(a,y,f, w[0],w[1],w[2],m[0],m[1],m[2],rw*0.8,rw*0.55))]); } }

  /* ================= HIS OWN THINGS: the cap, the hair, the rag, the headset, the tablet ... ================= */
  if(T.extra) T.extra(K);
  return K;
}

/* THE EAR in its own plane (metres): its outline as a radius for each angle: 0 = back, 90 = up, 180 = front (at the cheek), 270 = the lobe; earUV: a place on it -> its place in the picture; earH: how high it stands out of its plane (w to the back, v up) */
const EAR_R=[0.0168,0.0226,0.0276,0.0270,0.0204,0.0142,0.0118,0.0126,0.0168,0.0236,0.0216,0.0174], earR=t=>{ const x=((t/TAU)%1+1)%1*12, i=x|0, u=x-i, g=k=>EAR_R[(k+12)%12], a=g(i-1), b=g(i), c=g(i+1), d=g(i+2); return 0.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u); };
const earUV=(w,v)=>[0.02+0.90*clamp((0.0310-v)/0.0600,0,1),0.02+0.96*clamp((w+0.0165)/0.0420,0,1)];
const EAR_F=[[-1.6,-13.4],[5.0,-10.4],[7.9,-3.4],[7.0,4.2],[3.8,9.6],[-5.5,13.0]], EAR_G=[[3.8,9.6],[2.6,18.6]], EAR_C=[[-12.0,5.2],[-6.0,1.8],[-1.0,0.9]];
function earH(w,v){ const W=w*1000, V=v*1000, t=Math.atan2(V,W), d=t/D2R, e=earR(t)*1000-Math.sqrt(W*W+V*V), hx=sst(-74,-40,d)*(1-sst(140,170,d)), g2=(cx,cy,rx,ry)=>{ const x=(W-cx)/rx, y=(V-cy)/ry; return Math.exp(-x*x-y*y); };
  const seg=L=>{ let m=99; for(let i=0;i+1<L.length;i++){ const p=L[i], q=L[i+1], ux=q[0]-p[0], uy=q[1]-p[1], k=clamp(((W-p[0])*ux+(V-p[1])*uy)/(ux*ux+uy*uy),0,1); m=Math.min(m,Math.hypot(W-p[0]-ux*k,V-p[1]-uy*k)); } return m; }, c=1-((W+3.4)/9.6)*((W+3.4)/9.6)-((V+1.6)/11.6)*((V+1.6)/11.6);
  return 0.001*(4.6*hx*gs(e,1.9,2.3)-2.0*gs(e,0,1.0)-1.2*hx*gs(e,6.4,2.2)+Math.max(3.9*gs(seg(EAR_F),0,2.7),2.8*gs(seg(EAR_G),0,3.2))-7.4*sst(0,0.72,c)+3.4*gs(seg(EAR_C),0,1.9)+5.2*g2(-10.6,-5.6,2.7,4.4)+2.4*g2(-0.4,-13.6,3.4,2.4)+2.2*g2(1.0,-18.6,8.0,5.2)); }

/* THE HAND: the palm (rings from the wrist to the knuckles) and five fingers (tubes along bent lines). The table says for each hand: grip = a distance the fingers close on until they touch it (function in the ground's frame), or curl = the bends of the four fingers, thumb = its way.
   T.hand: k = the size (1 = a hand of 17.5 cm), fat = how thick the fingers are, spread */
function handSkin(K,sd){ const {G,T,LITE,B}=K, X=sd<0?"L":"R", hx=T.hand, k=hx.k, A=T.arm[sd], h=K.hands[sd], H=h.H, D=h.D, bH=B("hand"+X), bF=B("fore"+X), NR=LITE?10:15, v0=G.n, i0=G.I.length, R=[], NL=LITE?4:6, lite=LITE||A.plain, uv=K.uv, wrist=h.arm[h.arm.length-1], flat=LITE&&!!A.grip;   /* (the first ring of the hand is the last one of the arm: no gap; flat: a hand that lies on something needs no fields on the palm's side) */
  for(let q=0;q<=NL;q++){ const end=q===NL, u=end?1:q/NL*1.10, cl=end?0.42:1, l=(lerp(0.000,0.0835,u)+(end?0.0012:0))*k, wT=lerp(hx.wrist[0],0.0332*k*hx.wide,sst(0.05,0.85,u)), wP=lerp(hx.wrist[0],0.0318*k*hx.wide,sst(0.05,0.85,u)), kn=t=>(0.0834-9.5*(t/k-0.0072)*(t/k-0.0072))*k, pb=lerp(hx.wrist[1],0.0104*k*hx.fat,sst(0,0.7,u)), pp=lerp(hx.wrist[1],0.0104*k*hx.fat,sst(0,0.8,u))+0.0044*k*gs(u,0.42,0.28), ex=lerp(1,0.74,sst(0,0.5,u)), id=[];
    for(let i=0;i<=NR;i++){ const an=i/NR*TAU, ca=Math.cos(an), sa=Math.sin(an), tt=(sa>0?sa*wT:sa*wP)*(end?0.94:1), sp=Math.sign(ca)*Math.pow(Math.abs(ca),ex), p2=ca>0?sp*pp+(sa>0.2?0.0070*k*gs(u,0.30,0.24)*sa:0):sp*pb, wh=0.45+0.55*sst(0,0.40,u); id.push(G.v(q===0?G.at(wrist[i]):H(end?kn(tt):q===NL-1?Math.min(l,kn(tt)-0.0085*k):l,tt,p2*cl),D(end?0.8:0,sa,ca),uv("hand",i/NR,0.02+0.5*u),[[bH,wh],[bF,1-wh]],SK.skin,TAG.hand)); } R.push(id); }
  G.skin(R,(q,i)=>flat&&q>0&&(i<2||i>NR-3));
  const FING=[[0.0800,0.0228,[0.0352,0.0212,0.0172],0.0080,0.0064],[0.0832,0.0074,[0.0398,0.0248,0.0182],0.0082,0.0065],[0.0806,-0.0086,[0.0370,0.0230,0.0174],0.0078,0.0062],[0.0738,-0.0236,[0.0292,0.0178,0.0154],0.0069,0.0055]], NF=lite?5:7;
  const touch=(F,p)=>{ const q=H(p[0],p[1],p[2]); return F(q[0],q[1],q[2]); };
  const close=(F,base,d0,lens,r0,r1,ax,lim)=>{ const out=[]; let d=d0, p=base; for(let j=0;j<3;j++){ const r=lerp(r0,r1,(j+1)/3); let best=lim[j]; for(let an=-0.30;an<=lim[j];an+=0.05){ const e=rot3(d,ax,-an); if(Math.min(touch(F,go3(p,e,lens[j])),touch(F,go3(p,e,lens[j]*0.55)))<=r*0.90){ best=an; break; } } out.push(best); d=rot3(d,ax,-best); p=go3(p,d,lens[j]); } return out; };
  const finger=(base,d0,curls,lens,r0,r1,ax,nx,whole)=>{ const D0=rot3(d0,ax,-curls[0]), D1=rot3(D0,ax,-curls[1]), D2=rot3(D1,ax,-curls[2]), P1=go3(base,D0,lens[0]), P2=go3(P1,D1,lens[1]), P3=go3(P2,D2,lens[2]), mx=(a,b,u)=>nrm3(mix3(a,b,u)), pts=[], put=(p,d,r,v)=>pts.push([p,d,r,v]), ra=lerp(r0,r1,0.36), rb=lerp(r0,r1,0.70), bend=(a,b,r)=>Math.min(0.0080*k,r*0.85*Math.tan(0.5*Math.acos(clamp(dot3(a,b),-1,1)))+0.0012*k), e1=bend(D0,D1,ra), e2=bend(D1,D2,rb);
    put(go3(base,d0,-0.011*k),d0,r0*0.72,0.55); put(go3(base,D0,0.0035*k),mx(d0,D0,0.58),r0*1.05,0.60); if(lite){ put(P1,mx(D0,D1,0.5),ra*1.10,0.70); put(P2,mx(D1,D2,0.5),rb*1.10,0.83); put(go3(P3,D2,-0.0040*k),D2,r1*0.92,0.94); } else { put(go3(P1,D0,-e1),mx(D0,D1,0.30),ra*1.06,0.685); put(go3(P1,D1,e1),mx(D0,D1,0.72),ra*1.05,0.715); put(go3(P2,D1,-e2),mx(D1,D2,0.30),rb*1.05,0.820); put(go3(P2,D2,e2),mx(D1,D2,0.72),rb*1.02,0.850); put(go3(P3,D2,-0.0062*k),D2,r1,0.930); put(go3(P3,D2,-0.0014*k),D2,r1*0.80,0.960); }
    const F=[], tip=pts[pts.length-1]; for(const [p,d,r,v] of pts){ const up=cross3(d,ax), id=[]; for(let i=0;i<=NF;i++){ const an=PI/2+i/NF*TAU, ca=Math.cos(an), sa=Math.sin(an), w=r*(1+0.06*ca*ca), z=r*0.92, lp=[p[0]+ax[0]*ca*w+up[0]*sa*z,p[1]+ax[1]*ca*w+up[1]*sa*z,p[2]+ax[2]*ca*w+up[2]*sa*z], q=clamp((ca>0?nx[0]:nx[1])*sst(0.35,1,Math.abs(ca))+0.55*nx[2]*sst(0.2,1,sa),0,1), m=1-0.42*q; id.push(G.v(H(lp[0],lp[1],lp[2]),D(ax[0]*ca+up[0]*sa,ax[1]*ca+up[1]*sa,ax[2]*ca+up[2]*sa),uv("hand",1-i/NF,v),[[bH,1]],SK.skin,TAG.hand,[m,m*lerp(1,0.88,q),m*lerp(1,0.84,q)])); } F.push(id); } const no=i=>flat&&!whole&&(i===0||i===NF-1); G.skin(F,(j,i)=>no(i));
    const e=G.v(H(...go3(tip[0],tip[1],tip[2]*(lite?0.62:0.75))),D(tip[1][0],tip[1][1],tip[1][2]),uv("hand",0.5,0.975),[[bH,1]],SK.skin,TAG.hand), lr=F[F.length-1]; for(let i=0;i<NF;i++) if(!no(i)) G.tri(lr[i],e,lr[i+1]); return P3; };
  const tips=[]; for(let q=0;q<4;q++){ const F=FING[q], base=[F[0]*k,F[1]*k*hx.wide,0.001], d0=nrm3([1,(A.fan==null?0.036:A.fan)*(1.5-q),0]), lens=F[2].map(x=>x*k), r0=F[3]*k*hx.fat, r1=F[4]*k*hx.fat, cu=A.grip?close(A.grip,base,d0,lens,r0,r1,[0,1,0],A.lim||[1.2,1.3,0.8]):A.curl[q]; if(A.hook) cu[2]=Math.max(cu[2],A.hook[q]); tips.push(finger(base,d0,cu,lens,r0,r1,[0,1,0],[q===0?0.25:1,q===3?0.15:1,1])); }
  { const t=A.thumb, ax=nrm3(t.ax||[0.25,-0.25,0.94]), d0=nrm3(t.d), base=[0.0200*k,0.0245*k*hx.wide,0.0080*k], lens=[0.0350*k,0.0290*k,0.0240*k], r0=0.0100*k*hx.fat, r1=0.0074*k*hx.fat, cu=t.grip?close(t.grip,base,d0,lens,r0,r1,ax,t.lim||[0.7,0.6,0.5]):t.curl; tips.push(finger(base,d0,cu,lens,r0,r1,ax,[0.3,0.3,0.8],true)); }
  if(A.hideHand) G.cull(i0,A.hideHand); G.orient(i0); G.smooth(v0,i0,0); for(let i=0;i<=NR;i++){ const a=wrist[i]*3, b=R[0][i]*3; let l=0; for(let e=0;e<3;e++){ G.N[a+e]+=G.N[b+e]; l+=G.N[a+e]*G.N[a+e]; } l=Math.sqrt(l)||1; for(let e=0;e<3;e++) G.N[b+e]=(G.N[a+e]/=l); } h.tips=tips.map(t=>H(t[0],t[1],t[2])); }

/* ======================================================================================================================== */
/* k3: THE MECHANIC (who 0). A made-up man of about 38, 1.80 m, 82 kg: team cap, short hair, short beard, tanned skin, laugh lines; team work shirt (short sleeves, collar, buttons, chest pockets), dark grey work trousers with leg pockets, belt, black work boots, a workshop rag over his right shoulder; arms folded.
   Everything that is his stands in this file. All places: [a, y, f] in metres (a = to his own right, y = up from the ground, f = forward); in head.* the origin lies between his ear canals (head.at).
   ORDER: 1 measures and shapes · 2 cap and rag (extra) · 3 paint · 4 folds (relief) · 5 how he stands and what he does (pose) */
function MECH(LITE,seed){
  const T={ name:"mechanic" }, rn=rng(hash("mechanic|"+seed));

  /* ---------- the places in his 512 x 512 picture: x, y, w, h ---------- */
  T.RC={ head:[0,0,256,256], shirt:[256,0,256,192], sleeveL:[256,192,64,72], sleeveR:[320,192,64,72], arm:[384,192,128,72], collar:[256,264,128,24], belt:[256,288,128,16], hand:[384,264,128,64], legL:[0,256,128,192], legR:[128,256,128,192],
    cap:[256,304,128,80], bill:[256,384,64,64], shoe:[320,384,112,56], rag:[0,450,240,60], ear:[448,328,64,56], eye:[432,384,40,40], dark:[472,384,16,16], light:[488,384,16,16] };

  /* ---------- 1. MEASURES ---------- */
  const EYE={ a:0.0320, y:0.0136, f:0.0648, R:0.0152 };
  T.J={ hips:[0,1.000,0], spine:[0,1.110,-0.010], chest:[0,1.240,-0.020], neck:[0,1.515,-0.038], head:[0,1.640,-0.006], eyeL:[-EYE.a,1.690+EYE.y,0.012+EYE.f], eyeR:[EYE.a,1.690+EYE.y,0.012+EYE.f], brow:[0,1.722,0.080], mouth:[0,1.635,0.090],
    clavL:[-0.020,1.462,0.004], armL:[-0.178,1.438,-0.008], foreL:[-0.234,1.158,0.090], handL:[0.010,1.182,0.158], clavR:[0.020,1.462,0.004], armR:[0.178,1.438,-0.008], foreR:[0.234,1.162,0.098], handR:[-0.010,1.210,0.212],
    thighL:[-0.092,0.945,0], shinL:[-0.098,0.520,0.010], footL:[-0.104,0.100,-0.012], thighR:[0.092,0.945,0], shinR:[0.098,0.520,0.010], footR:[0.104,0.100,-0.012], hair:[0,1.760,0], prop:[0.110,1.500,-0.010] };
  T.J.lidL=T.J.eyeL; T.J.lidR=T.J.eyeR;

  /* the hair (short, below the cap) reaches down to this height at each angle (degrees from the front); the beard lies between its upper and its lower line */
  const HE=curve([[0,0.20],[56,0.090],[64,0.050],[70,0.026],[77,0.006],[83,-0.016],[92,-0.016],[100,-0.012],[112,-0.032],[130,-0.062],[150,-0.074],[180,-0.078]],1), BT=curve([[0,-0.0345],[9,-0.0350],[15,-0.0375],[20,-0.0430],[27,-0.0490],[38,-0.0480],[52,-0.0420],[66,-0.0290],[73,-0.0160],[79,0.0020],[84,0.0120],[100,0.0120]],1), BL=curve([[0,-0.128],[15,-0.123],[30,-0.108],[45,-0.097],[60,-0.088],[75,-0.075],[88,-0.056],[100,-0.036]],1);   /* (below the edge of the jaw, about -0.115 in front, a height means the way back along the skin) */
  const deg=th=>Math.abs(th)/D2R, hairM=(th,y)=>sst(-0.006,0.005,y-HE(Math.min(180,deg(th))));
  const beardM=(a,y,th)=>{ const g=deg(th); if(g>99) return 0; const x=Math.abs(a), lip=Math.hypot(a/0.0278,(y+0.0564-0.0012*Math.min(1,x/0.026))/0.0094), bare=0.55*gs(Math.hypot((x-0.0125)/0.0065,(y+0.0700)/0.0045),0,1); return sst(0.0035,-0.0035,y-BT(g))*sst(-0.006,0.006,y-BL(g))*sst(0.92,1.18,lip)*(1-bare); };
  T.hairM=hairM; T.beardM=beardM;

  T.head={ at:[0,1.690,0.012], eye:EYE, lid:0.0010,
    /* height, half width, front (without nose and lips), back, roundness, depth of the widest place */
    face:[ [-0.114,0.0300,0.0730,-0.030,2.10,0], [-0.104,0.0420,0.0880,-0.030,2.15,0], [-0.094,0.0490,0.0945,-0.030,2.18,0], [-0.082,0.0545,0.0955,-0.030,2.20,0], [-0.070,0.0585,0.0935,-0.030,2.22,0], [-0.058,0.0612,0.0932,-0.030,2.24,0.002],
      [-0.046,0.0632,0.0934,-0.030,2.26,0.005], [-0.032,0.0655,0.0922,-0.030,2.32,0.008], [-0.018,0.0682,0.0902,-0.030,2.42,0.009], [-0.004,0.0698,0.0890,-0.030,2.50,0.006], [0.010,0.0704,0.0892,-0.030,2.55,0], [0.024,0.0708,0.0925,-0.030,2.65,-0.004],
      [0.038,0.0710,0.0956,-0.030,2.70,-0.004], [0.056,0.0704,0.0945,-0.030,2.70,-0.004], [0.076,0.0665,0.0865,-0.030,2.65,-0.004], [0.096,0.0570,0.0680,-0.030,2.50,-0.004], [0.114,0.0400,0.0400,-0.030,2.30,-0.004] ],
    skull:[0,0.034,-0.012, 0.0760,0.0950,0.0915], jaw:[-0.0760,0.350,-0.0560,2.35,0.0100],
    sock:[0.0335,0.0160,0.1058, 0.0280,0.0108,0.0288], inner:[0.0178,0.0122,0.1030, 0.0060,0.0052,0.0215],
    lids:{ x0:-0.0150, x1:0.0158, y0:-0.0018, y1:0.0008, up:0.0050, dn:0.0050 },          // the opening of the eye in its front view: the inner corner, the outer corner, how far the lids rise and fall
    nose:{ bridge:[0.0170,0.0845,-0.0125,0.1045,0.0068,0.0050], body:[0.0070,0.0030,0.0745,0.0060,-0.0215,0.0930,0.0052,0.0100], tip:[-0.0205,0.1068,0.0080,0.0068,0.0078], bar:[-0.0262,0.1030,-0.0300,0.0972,0.0044,0.0042], wing:[0.0142,-0.0256,0.0885,0.0040,0.0072,0.0098] },
    lips:{ w:0.0262, y:-0.0555, smile:0.0012, arch:15, over:[-0.0405,0.0928,0.0210,0.0090,0.0065], up:[-0.0512,0.0935,0.0195,0.0040,0.0076], lo:[-0.0608,0.0920,0.0160,0.0046,0.0076] },
    more:(x,y,f,d)=>{ if(f>0.02&&y<0.05&&y>-0.115){ d=smin(d, sdC(x,y,f, 0.0070,0.0285,0.0860, 0.0420,0.0315,0.0670, 0.0080,0.0072), 0.014);      // the ridge of the brows
          d=smin(d, sdE(x,y,f, 0.0462,-0.0108,0.0570, 0.0168,0.0176,0.0184), 0.023);                                              // the cheekbone
          d=smin(d, sdE(x,y,f, 0.0110,-0.0925,0.0790, 0.0150,0.0130,0.0145), 0.016);                                              // the chin, a little square
          d=smax(d, -sdC(x,y,f, 0.0205,-0.0225,0.0920, 0.0345,-0.0480,0.0850, 0.0012,0.0008), 0.0085); }                           // the fold from the nose to the corner of the mouth
        d=smin(d, sdE(x,y,f, 0.0490,-0.0468,0.0130, 0.0140,0.0208,0.0230), 0.020);                                                // the corner of the jaw
        if(y<-0.17) d=smin(d, sdE(x,y,f, 0,-0.268,-0.012, 0.115,0.075,0.066), 0.030); return d; },                                 // the top of the chest in the open collar
    neckAx:-0.030, neckLow:-0.200,
    neckD:(x,y,f)=>{ let d=smin(sdC(x/1.04,y,f, 0,-0.050,-0.024, 0,-0.215,-0.042, 0.0555,0.0620), sdC(x,y,f, 0,-0.085,0.000, 0,-0.205,-0.008, 0.0385,0.0430), 0.026); d=smin(d, Math.min(sdC(x,y,f, 0.0530,-0.045,-0.024, 0.0400,-0.120,0.003, 0.0085,0.0095),sdC(x,y,f, 0.0400,-0.120,0.003, 0.0170,-0.196,0.0190, 0.0095,0.0080)), 0.024); return smin(d, sdE(x,y,f, 0,-0.138,0.0330, 0.0080,0.0130,0.0085), 0.016); },
    neckBase:th=>NLY(deg(th))-1.690-0.018,
    rows:{ lite:[0.055,0.041,0.030], full:[0.064,0.056,0.049,0.043,0.038,0.0335] }, backTop:0.060, jawShade:0.72, brow:{ y:0.0315 },
    fuzz:(a,y,f,th)=>0.0048*hairM(th,y)*sst(0.003,-0.008,y-capLow(th))+0.0020*beardM(a,y,th)*(0.8+0.4*nz2(th*14,y*160,3)),                                       // hair and beard have a little thickness
    hideSkin:(a,y,f)=>y>capLow(Math.atan2(a,f))+0.013,                                                                    // (the skull under the cap)
    askew:q=>{ const w=sst(0.03,0.08,q[2]); q[0]+=w*(0.0011*gs(q[1],-0.022,0.022)-0.0006*gs(q[1],-0.085,0.03)); q[1]+=w*0.0009*clamp(q[0]/0.03,-1,1)*gs(q[1],-0.055,0.02); },   // no face is the same on both sides
    ear:{ y:0.0010, f:-0.0080, k:1.10, lean:0.20, stand:0.33 } };

  /* ---------- the shirt ---------- */
  const NLY=curve([[0,1.462],[14,1.480],[32,1.502],[60,1.527],[90,1.546],[135,1.550],[180,1.544]],1);     // the height of the neck's opening at each angle (degrees from the front): open at the top button
  const SHL=loft([ [1.040,0.1665,0.1100,-0.1130,2.35,0], [1.070,0.1690,0.1150,-0.1150,2.35,0], [1.094,0.1755,0.1240,-0.1195,2.35,0.001], [1.122,0.1810,0.1330,-0.1240,2.35,0.002], [1.158,0.1820,0.1365,-0.1245,2.35,0.002], [1.200,0.1805,0.1345,-0.1215,2.35,0],
    [1.250,0.1800,0.1310,-0.1240,2.35,-0.004], [1.300,0.1820,0.1300,-0.1310,2.35,-0.008], [1.350,0.1840,0.1270,-0.1360,2.35,-0.010], [1.385,0.1815,0.1195,-0.1355,2.35,-0.012], [1.418,0.1700,0.1060,-0.1300,2.30,-0.016], [1.448,0.1480,0.0880,-0.1210,2.25,-0.022], [1.480,0.1160,0.0660,-0.1090,2.20,-0.028], [1.512,0.0840,0.0430,-0.0980,2.10,-0.032] ]);
  T.shirtD=(a,y,f)=>{ const x=a<0?-a:a; let d=smax(SHL(x,y,f),y-1.500,0.030); if(y>1.20){ d=smin(d, sdC(x,y,f, 0.0400,1.5210,-0.0340, 0.1620,1.4300,-0.0140, 0.0350,0.0490), 0.050);   // from the neck to the shoulder
      d=smin(d, sdE(x,y,f, 0.0780,1.3500,0.0540, 0.0880,0.0800,0.0660), 0.040); d=smin(d, sdE(x,y,f, 0.0850,1.3800,-0.0850, 0.0850,0.0950,0.0510), 0.050); } return d; };                    // the flat chest, the shoulder blades
  T.shirt={ y0:1.076, dome:[1.350,-0.018], rows:{ lite:[1.081,1.099,1.125,1.160,1.208,1.258,1.305,1.350], full:[1.081,1.091,1.104,1.122,1.148,1.182,1.216,1.250,1.285,1.320,1.350] },
    neckline:ph=>{ const g=deg(ph), c=Math.cos(ph); return [0.0750*Math.sin(ph),NLY(g),-0.021+(c>0?lerp(0.067,0.080,gs(g,0,16)):0.067)*c]; },
    collar:{ gap:0.20, high:ab=>lerp(0.020,0.031,sst(0.3,2.2,ab)), lean:0.0045, off:0.0042, edge:[[0,0.028,1.434,0.090],[11,0.037,1.428,0.090],[24,0.070,1.432,0.082],[44,0.086,1.458,0.062],[68,0.102,1.484,0.026],[90,0.112,1.494,-0.014],[120,0.099,1.506,-0.070],[150,0.053,1.508,-0.104],[180,0,1.506,-0.112]] } };
  /* folds that change the outline: gathered above the belt, pulled at the armpits, a long hollow down the back */
  T.shirtFold=(ph,y,q)=>{ const g=ph/D2R; if(q>0) return 0; return 0.0034*gs(y,1.104,0.026)*nz1(g/15+40,5)+0.0036*gs(y,1.145,0.045)*nz1(g/21+20,6)-0.0040*gs(Math.abs(g),180,22)*gs(y,1.22,0.09); };

  /* ---------- the arms (folded: the right one on top, its hand round the left upper arm; the left hand tucked under the right arm) ---------- */
  const J=T.J, upL=(a,y,f)=>Math.min(sdC(a,y,f, J.armL[0],J.armL[1],J.armL[2], J.foreL[0],J.foreL[1],J.foreL[2], 0.0565,0.0535),T.shirtD(a,y,f)), upR=(a,y,f)=>T.shirtD(a,y,f);
  T.arm={ [1]:{ l:[-0.915,0.190,-0.355], p:[0.05,-0.10,-1], grip:upL, lim:[0.55,1.10,0.70], fan:0.012, thumb:{ d:[0.93,0.33,0.10], ax:[0.30,-0.30,0.90], curl:[0.10,0.16,0.20] } },
          [-1]:{ l:[0.880,-0.020,-0.470], p:[0,-0.05,-1], grip:upR, lim:[0.25,0.45,0.35], plain:true, thumb:{ d:[0.90,0.36,0.10], ax:[0.30,-0.30,0.90], curl:[0.05,0.10,0.10] } } };
  /* along the arm (0 shoulder, 1 elbow, 2 wrist): half width, half depth, shift to the bending side */
  T.armRows=[ [0,0.0520,0.0560,0], [0.30,0.0500,0.0540,0.0020], [0.60,0.0480,0.0520,0.0030], [0.85,0.0440,0.0465,0.0010], [1.00,0.0435,0.0440,-0.0020], [1.10,0.0470,0.0455,0.0020], [1.22,0.0478,0.0460,0.0030], [1.40,0.0450,0.0415,0.0020], [1.60,0.0390,0.0340,0.0010], [1.80,0.0335,0.0262,0], [1.94,0.0315,0.0225,0], [2.0,0.0315,0.0215,0] ];
  T.elbow=0.0150; T.hand={ k:1.12, fat:1.14, wide:1.03, wrist:[0.0315,0.0215] };
  /* the sleeves: their length from the shoulder joint, how wide the cloth is at the top and at the hem, the line on which they come out of the shoulder */
  T.slv={ len:0.205, r:[0.0560,0.0575], max:0.086, in:[0.108,1.434,-0.014], mid:[0.172,1.446,-0.010], melt:0.050 };
  T.sleeveFold=(u,v,sd)=>{ const an=u*TAU; return 0.0042*sst(0.25,1,v)*(0.4+0.6*nz2(u*7+sd*9,v*3,21))+0.0035*gs(v,0.55,0.10)*Math.max(0,Math.cos(an))+0.0030*sst(0.80,1,v)*Math.max(0,-Math.cos(an-0.4)); };

  /* ---------- the trousers ---------- */
  const LX=curve([[0.02,0.1060],[0.10,0.1040],[0.30,0.1010],[0.52,0.0980],[0.70,0.0950],[0.86,0.0920],[1.10,0.0880]],1), LFc=curve([[0.02,-0.0080],[0.10,-0.0100],[0.30,-0.0120],[0.52,0.0040],[0.70,0.0020],[0.86,-0.0050],[1.10,-0.0080]],1);
  const LEG=loft([ [0.020,0.0710,0.0810,-0.0800,2.05,0], [0.060,0.0705,0.0745,-0.0795,2.05,0], [0.110,0.0680,0.0665,-0.0775,2.05,0], [0.180,0.0655,0.0640,-0.0770,2.05,0], [0.280,0.0668,0.0660,-0.0800,2.05,0], [0.380,0.0688,0.0700,-0.0800,2.05,0], [0.460,0.0690,0.0740,-0.0730,2.08,0], [0.520,0.0700,0.0770,-0.0710,2.10,0],
    [0.580,0.0740,0.0800,-0.0760,2.10,0], [0.660,0.0810,0.0860,-0.0860,2.10,0], [0.740,0.0875,0.0920,-0.0960,2.10,0], [0.820,0.0930,0.0960,-0.1060,2.10,0], [0.880,0.0940,0.0960,-0.1100,2.10,0], [0.940,0.0880,0.0900,-0.1050,2.10,0], [1.000,0.0780,0.0800,-0.0950,2.10,0] ]);
  T.legD=(x,y,f)=>smax(LEG(Math.abs(x-LX(y)),y,f-LFc(y)), y-0.985, 0.030);
  const HL=loft([ [0.800,0.1500,0.0900,-0.1100,2.30,-0.004], [0.860,0.1760,0.1000,-0.1280,2.35,-0.006], [0.910,0.1810,0.1050,-0.1350,2.35,-0.006], [0.960,0.1800,0.1100,-0.1340,2.35,-0.005], [1.010,0.1760,0.1130,-0.1270,2.35,-0.002], [1.050,0.1710,0.1140,-0.1200,2.35,0], [1.080,0.1680,0.1130,-0.1160,2.35,0], [1.100,0.1660,0.1120,-0.1140,2.35,0] ]);
  T.hipD=(x,y,f)=>smin(smax(HL(x,y,f),0.836-y,0.040), sdE(x,y,f, 0.0750,0.9150,-0.0720, 0.0800,0.0850,0.0640), 0.030);
  T.pants={ top:1.070, hem:0.022, crotch:0.862, mid:y=>-0.008, lx:LX, lf:LFc, seat:{ lite:[1.068,1.020,0.965,0.910,0.866], full:[1.068,1.036,1.000,0.965,0.930,0.897,0.866] },
    legs:{ lite:[0.886,0.836,0.765,0.680,0.590,0.512,0.462,0.370,0.260,0.165,0.112,0.066,0.024], full:[0.886,0.856,0.818,0.780,0.735,0.680,0.630,0.585,0.550,0.520,0.490,0.460,0.420,0.370,0.310,0.250,0.200,0.160,0.125,0.092,0.058,0.024] } };
  /* what changes the outline of a leg: the pocket on the thigh, the creases behind the knee, the cloth that breaks over the boot (fi: 0 = in front, PI/2 = outside, PI = behind) */
  const pocket=(fi,y)=>sst(50,62,fi/D2R)*sst(134,122,fi/D2R)*sst(0.618,0.630,y)*sst(0.806,0.796,y); T.pocket=pocket;
  T.legFold=(fi,y,sd)=>{ const b=Math.max(0,-Math.cos(fi)), fr=Math.max(0,Math.cos(fi)); return 0.0100*pocket(fi,y)-0.0050*b*gs(y,0.505,0.014)+0.0040*b*gs(y,0.470,0.018)-0.0030*b*gs(y,0.440,0.014)+0.0025*fr*gs(y,0.530,0.030)+gs(y,0.115,0.060)*(0.0050*Math.sin(y*118+1.6*Math.sin(fi+sd*0.9)+sd)+0.0030*nz2(fi*1.5+sd*5,y*30,31)); };
  T.belt={ y0:1.046, y1:1.084, th:0.0040 };

  /* ---------- the boots: from the heel to the toe (f from the ankle's joint): half width, height above, height below, shift to the outside ---------- */
  T.shoe={ rows:[ [-0.078,0.0240,0.0600,0.0040,0], [-0.070,0.0350,0.1000,0.0010,0], [-0.045,0.0400,0.1250,0,0], [0,0.0410,0.1280,0,0.0010], [0.045,0.0440,0.1180,0,0.0020], [0.090,0.0510,0.0920,0,0.0030], [0.135,0.0550,0.0740,0,0.0040], [0.175,0.0520,0.0650,0.0010,0.0010], [0.205,0.0410,0.0550,0.0040,-0.0040], [0.222,0.0230,0.0370,0.0100,-0.0080] ], sole:0.0270, lip:0.05, out:0.17 };

  /* ---------- 2. HIS OWN THINGS ---------- */
  /* the cap: height (head's frame), half width, front, back, roundness, depth of the widest place */
  const CAP=loft([ [0.000,0.0815,0.0985,-0.1060,2.10,-0.006], [0.030,0.0828,0.1000,-0.1075,2.15,-0.006], [0.055,0.0828,0.1010,-0.1065,2.20,-0.006], [0.080,0.0795,0.0985,-0.1000,2.20,-0.006], [0.103,0.0690,0.0865,-0.0850,2.15,-0.004], [0.122,0.0510,0.0640,-0.0610,2.10,-0.002], [0.136,0.0270,0.0340,-0.0320,2.05,0], [0.143,0.0080,0.0100,-0.0100,2.00,0] ]);
  T.capD=(a,y,f)=>smax(CAP(Math.abs(a),y,f),y-0.1410,0.012); const capLow=ph=>{ const g=deg(ph); return lerp(0.0545,0.0340,sst(6,82,g))-0.0220*sst(100,170,g); };   // its lower edge: at the forehead, over the ears, behind
  T.extra=K=>{ const {G,HM,B,W1,uv}=K, wH=W1("head"), CO=[0,0.060,-0.004], NC=LITE?20:30, NR=LITE?6:9;
    /* the crown: six panels with seams, the front ones stand up */
    const crown=(ph,q)=>{ const y0=capLow(ph), e0=Math.atan2(y0-CO[1],0.095), el=lerp(e0,PI/2,q), c=Math.cos(el), s=Math.sin(el), dx=Math.sin(ph)*c, df=Math.cos(ph)*c; if(q>0.999) return [0,CO[1]+hitOut(T.capD,CO[0],CO[1],CO[2],0,1,0,0.12),CO[2]]; const r=hitOut(T.capD,CO[0],CO[1],CO[2],dx,s,df,0.150), seam=Math.abs(((ph/TAU*6+0.0)%1+1)%1-0.5)*2; return [dx*(r-0.0008*sst(0.94,1,seam)),CO[1]+s*r,CO[2]+df*r]; };
    K.grid(NC,NR,(u,v)=>{ const p=crown((u*2-1)*PI,Math.pow(v,0.9)); return {p:HM(p[0],p[1],p[2]),uv:uv("cap",u,1-v)}; },{w:wH,s:SK.team,tag:TAG.cap,from:HM(0,0.05,0)});
    /* the inside of its edge */ K.grid(NC,1,(u,v)=>{ const ph=(u*2-1)*PI, p=crown(ph,0), k=v?0.94:1; return {p:HM(p[0]*k,p[1]+(v?0.010:0),p[2]*k),n:[-Math.sin(ph),-0.7,-Math.cos(ph)],uv:uv("cap",u,0.99),c:v?[0.10,0.10,0.10]:[0.45,0.45,0.45]}; },{w:wH,s:SK.team,tag:TAG.cap,flat:true});
    /* the bill: curved like a roof tile, a little down in front, with a thickness */
    const NB2=LITE?10:16, NL=LITE?3:4, PB=0.98, bill=(u,v,lo)=>{ const x=u*2-1, w=Math.sign(x)*(1-Math.pow(1-Math.abs(x),1.7)), ph=w*PB, b=crown(ph,0.02), len=0.0700*Math.pow(Math.max(0,1-Math.pow(Math.abs(w),2.4)),0.60)+0.0015, out=[Math.sin(ph)*0.30,0,1], l=Math.hypot(out[0],out[2]), q=v*len, z=v*sst(1,0.75,Math.abs(w)); return [b[0]*0.995+out[0]/l*q,b[1]+0.0015-q*0.16-0.0130*w*w*z-0.0050*v*v*z-(lo?0.0026:0),b[2]-0.0010+out[2]/l*q]; };
    K.grid(NB2,NL,(u,v)=>{ const p=bill(u,v,false); return {p:HM(p[0],p[1],p[2]),n:[0,1,0.2],uv:uv("bill",u,v)}; },{w:wH,s:SK.team,tag:TAG.cap}); K.grid(NB2,NL,(u,v)=>{ const p=bill(u,v,true); return {p:HM(p[0],p[1],p[2]),n:[0,-1,0],uv:uv("bill",u,v),c:[0.34,0.34,0.36]}; },{w:wH,s:SK.team,tag:TAG.cap});
    K.grid(NB2,1,(u,v)=>{ const p=bill(u,1,v>0.5), w=u*2-1; return {p:HM(p[0],p[1],p[2]),n:[w,0,1],uv:uv("bill",u,0.98),c:[0.8,0.8,0.8]}; },{w:wH,s:SK.team,tag:TAG.cap,flat:true});
    K.near.push(["cap",(a,y,f)=>{ const p=[a,y-HM(0,0,0)[1],f-HM(0,0,0)[2]]; return p[1]<0.02?9:Math.max(T.capD(p[0],p[1],p[2]),0.036-p[1]); }]);

    /* THE RAG over his right shoulder: a towel folded lengthwise; it lies over the edge of the collar and the shoulder and hangs down in front and behind (w = the way along it in metres: 0 = its lower end in front) */
    { const LA=0.125, LB=0.215, LC=0.095, LT=LA+LB+LC, cy=1.420, cf=-0.022, VS=LITE?[0,0.09,0.19,0.29,0.38,0.47,0.56,0.66,0.80,1]:null, NU=LITE?6:10, NV=LITE?9:22, base=(a,y,f)=>K.UN(a,y,f)-(y>1.38?0.0148*sst(0.160,0.108,Math.hypot(a,f+0.020)):0), mid=curve([[0,0.110],[0.29,0.131],[0.5,0.139],[0.75,0.133],[1,0.120]],1), wid=curve([[0,0.0430],[0.29,0.0390],[0.5,0.0350],[0.75,0.0390],[1,0.0420]],1), wt=p=>{ const k=sst(0.160,0.112,Math.hypot(p[0],p[2]+0.020))*sst(1.36,1.42,p[1]); return [[B("chest"),0.55+0.45*k],[B("clavR"),0.45*(1-k)]]; };   /* (on the collar it moves with the collar) */
      const at=(u,v)=>{ const x=u*2-1, w=v*LT, a=mid(v)+wid(v)*x+0.0030*nz1(v*4+x*0.5,41); let p; if(w<LA){ const y=cy-(LA-w)+(v<0.001?0.0065*x-0.0040*x*x:0), r=hitOut(base,a,y,cf,0,0,1,0.200); p=[a,y,cf+r]; } else if(w<LA+LB){ const q=(w-LA)/LB*PI, s=Math.sin(q), c=Math.cos(q), r=hitOut(base,a,cy,cf,0,s,c,0.200); p=[a,cy+s*r,cf+c*r]; } else { const y=cy-(w-LA-LB)-(v>0.999?0.006*x:0), r=hitOut(base,a,y,cf,0,0,-1,0.200); p=[a,y,cf-r]; }
        const g=grad(base,p[0],p[1],p[2],[0,0,0],0.004), off=0.0072+0.0034*Math.cos(x*5.0+1.0*nz1(v*2.2,45)+0.9)*(0.65+0.35*nz1(v*3,46))-0.0050*Math.pow(Math.abs(x),6); return {p:go3(p,g,off),g,off}; };
      K.grid(NU,NV,(u,v,i,j)=>{ if(VS) v=VS[j]; const e=at(u,v); return {p:e.p,n:e.g,uv:uv("rag",v,u),w:wt(e.p),c:u<0.02||u>0.98?[0.86,0.86,0.86]:null}; },{s:SK.cloth,tag:TAG.rag,w:W1("chest")});
      /* its edge: the thickness of the folded cloth, down to the shirt */ const ed=(n,f)=>K.grid(n,1,(q,z,i)=>{ const e=f(q,i), g=e.g, p=z?go3(e.p,g,-e.off-0.0010):e.p; return {p,n:nrm3([g[0]*0.5+e.o[0],g[1]*0.5+e.o[1],g[2]*0.5+e.o[2]]),uv:uv("rag",e.v,e.u),w:wt(p),c:z?[0.34,0.34,0.34]:[0.78,0.78,0.78]}; },{s:SK.cloth,tag:TAG.rag,w:W1("chest"),flat:true});
      for(const sd of [0,1]) ed(NV,(v,i)=>{ if(VS) v=VS[i]; return Object.assign(at(sd,v),{o:[sd?1:-1,0,0],u:sd,v}); }); ed(NU,u=>Object.assign(at(u,0),{o:[0,-1,0],u,v:0})); if(!LITE) ed(NU,u=>Object.assign(at(u,1),{o:[0,-1,0],u,v:1})); }
    /* the buckle of the belt */
    { const c=K.beltAt(0,1.065,0.0030); K.block(c,[1,0,0],[0,1,0],[0,0,1],0.0240,0.0185,0.0030,0.0040,1,{w:W1("hips"),s:SK.metal,tag:TAG.belt,uvF:(s,t)=>uv("light",0.5,0.5),uvE:uv("light",0.5,0.5),c:[0.42,0.41,0.40]}); } };

  T.lift=(tag,a,y,f,u)=>tag===TAG.ear?0.45:tag===TAG.eye?0.55:tag===TAG.head?(f>0.045&&y>1.665?0.24*sst(1.665,1.685,y):lerp(0.10,0.38,sst(-0.006,0.012,u))):tag===TAG.hand?0.15:0;

  /* ---------- 3. PAINT (X = the canvas, moved so that his own 512 x 512 pixels begin at 0, 0; b = the brushes of k5: rect, noise, clip, blot, line, band) ---------- */
  const SKIN=[0.745,0.555,0.445], RED=[0.70,0.40,0.33], SHADE=[0.46,0.29,0.225], HAIRC=[0.235,0.170,0.125], HAIRD=[0.120,0.085,0.065], TEAM=[1,0,0], WR=[0.710,0.515,0.408];   /* (WR: the skin at the wrist, where the pictures of arm and hand meet) */
  T.paint=(K,X,b)=>{ const R=T.RC, {rect,noise,clip,blot,line,band}=b, r=rng(hash("mech-paint|"+seed)), at=(th,y)=>K.px("head",0.5+0.5*mOfTh(th),tOfY(y)), h=R.head;
    /* THE HEAD */
    rect(h,rgb(SKIN)); clip(h,()=>{ const P=K.headPx, sm=1000/1.02 /* pixels to the metre, about */, dot=(a,y,rx,ry,c,al,ro)=>{ const p=P(a,y); blot(p[0],p[1],rx*sm*1.15,ry*sm*0.98,c,al,ro); }, both=(a,y,rx,ry,c,al,ro)=>{ dot(a,y,rx,ry,c,al,ro); dot(-a,y,rx,ry,c,al,ro?-ro:0); };
      both(0.050,-0.012,0.030,0.024,RED,0.34); dot(0,-0.018,0.016,0.016,RED,0.40); dot(0,0.052,0.066,0.016,SHADE,0.30); both(0.034,-0.001,0.018,0.009,SHADE,0.30); both(0.0165,0.013,0.008,0.010,SHADE,0.42); both(0.033,0.0245,0.020,0.007,SHADE,0.34); dot(0,-0.088,0.018,0.012,RED,0.22);
      { const p0=at(-PI,-0.100), p1=at(PI,-0.250), g=X.createLinearGradient(0,p0[1],0,p1[1]); g.addColorStop(0,rgba(SHADE,0)); g.addColorStop(0.35,rgba(SHADE,0.16)); g.addColorStop(1,rgba(RED,0.16)); X.fillStyle=g; X.fillRect(p0[0],p0[1],p1[0]-p0[0],p1[1]-p0[1]); }
      { const c=[h[0],h[1],h[2],196], n=[h[0],h[1]+196,h[2],h[3]-196]; noise(c,0.035,1); noise(c,0.030,3); noise(n,0.014,1,5); noise(n,0.013,2,12); }   /* (on the neck a point of the picture is five times as high as wide) */
      /* the lines of laughing: beside the eyes, under them, from the nose to the mouth */
      for(const s of [-1,1]){ const L=(pts,w,c,al)=>line(pts.map(q=>P(q[0]*s,q[1])),w,c,al), S=(pts,w,c,al)=>band(pts.map(q=>P(q[0]*s,q[1])),w,c,al);
        L([[0.0510,0.0150],[0.0560,0.0190],[0.0600,0.0215]],0.9,SHADE,0.42); L([[0.0515,0.0120],[0.0575,0.0118],[0.0620,0.0100]],0.9,SHADE,0.44); L([[0.0500,0.0090],[0.0550,0.0050],[0.0590,0.0010]],0.9,SHADE,0.34);
        S([[0.0205,-0.0200],[0.0265,-0.0320],[0.0330,-0.0470]],4.6,SHADE,0.30); L([[0.0205,-0.0215],[0.0262,-0.0325],[0.0322,-0.0450]],1.0,SHADE,0.22); S([[0.0200,0.0010],[0.0320,-0.0040],[0.0450,0.0010]],2.4,SHADE,0.30);
        /* the eyes: the lashes' line, the fold of the lid, the lower rim */
        const N=9, up=[], dn=[], cr=[]; for(let k=0;k<=N;k++){ const u=k/N, a=K.lidP(u,true), d=K.lidP(u,false); up.push(P(a[0]*s,a[1]+0.0002,a[2])); dn.push(P(d[0]*s,d[1]-0.0004,d[2])); cr.push(P((a[0]+0.0004)*s,a[1]+0.0040*Math.sin(PI*clamp(u*0.9+0.08,0,1))+0.0006,a[2])); }
        band(cr,2.6,SHADE,0.50); line(cr,0.9,[0.30,0.18,0.14],0.55); line(up,2.0,[0.10,0.065,0.05],0.92); line(up.slice(4),2.3,[0.09,0.06,0.05],0.75); line(dn,1.2,[0.33,0.19,0.15],0.60);
        /* the brow: short hairs, denser in the middle */
        for(let k=0;k<70;k++){ const u=r(), a=lerp(0.0130,0.0500,u), y=0.0288+0.0052*Math.sin(PI*Math.pow(u,0.75))+(r()-0.5)*0.0060*(1-0.60*u), l=0.0062, q=P(a*s,y), q2=P((a+l*0.9)*s,y+l*(0.30-0.55*u)); line([q,q2],1.05,HAIRD,0.62); }
        S([[0.0150,0.0290],[0.0300,0.0335],[0.0470,0.0300]],4.6,HAIRD,0.36);
        /* the nostril, the crease round the wing */
        { const p=P(0.0076*s,-0.0305); blot(p[0],p[1],3.4,1.8,[0.13,0.060,0.045],0.85,s*0.3); } L([[0.0165,-0.0180],[0.0196,-0.0240],[0.0180,-0.0300]],1.3,SHADE,0.34); }
      band([[-0.014,-0.0335],[0,-0.0345],[0.014,-0.0335]].map(q=>P(q[0],q[1])),3.0,SHADE,0.26);
      /* the lips */
      { const M=T.head.lips, my=a=>M.y+M.smile*Math.min(1.2,(a/M.w)*(a/M.w)), LC=[0.600,0.385,0.315], up=[], lo=[], mid=[]; for(let k=0;k<=12;k++){ const u=k/12*2-1, a=u*M.w*1.02, e=Math.pow(Math.max(0,1-u*u),0.7); up.push(P(a,my(a)+0.0058*e-0.0012*gs(u,0,0.16)*e)); lo.push(P(a,my(a)-0.0080*e)); mid.push(P(a,my(a))); }
        X.fillStyle=rgba(LC,0.62); X.beginPath(); up.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); lo.slice().reverse().forEach(p=>X.lineTo(p[0],p[1])); X.closePath(); X.fill(); { const p=P(0,M.y-0.0048); blot(p[0],p[1],14,2.6,[0.72,0.50,0.42],0.40); } line(mid,1.7,[0.20,0.085,0.07],0.90); for(const s of [-1,1]){ const p=P(M.w*1.03*s,M.y+0.0010); blot(p[0],p[1],3.4,2.8,[0.24,0.12,0.10],0.75); } band([[-0.013,-0.0705],[0,-0.0720],[0.013,-0.0705]].map(q=>P(q[0],q[1])),3.4,SHADE,0.45); }
      /* HAIR AND BEARD: first a soft tone, then thousands of short hairs; where the edge is they stand thinner */
      const hd=X.getImageData(0,0,256,256), d=hd.data, YY=[], TH=[], AA=[]; for(let q=0;q<256;q++){ const t=(q+0.5-2.5)/251, m=t*2-1; YY.push(yOfT(t)); TH.push(PI*m*(0.40+0.60*m*m)); AA.push(Math.sin(TH[q])*0.092); } for(let y=0;y<256;y++) for(let x=0;x<256;x++){ const th=TH[x], yy=YY[y], off=Math.abs(th)>1.0&&Math.abs(th)<2.4&&yy<0.05&&yy>-0.05?K.earOff(th,yy):1; let H=hairM(th,yy)*off, Bm=yy<0.03||off<1?beardM(AA[x],yy,th)*off:0; if(yy<-0.040&&yy>-0.075&&AA[x]<0.034&&AA[x]>-0.034){ /* (right round the lips the shaved skin is darker) */ const m=T.head.lips, my=m.y+m.smile*Math.min(1.2,(AA[x]/m.w)*(AA[x]/m.w)); Bm=Math.max(Bm,0.50*sst(0.96,1.12,Math.hypot(AA[x]/0.0268,(yy-my)/(yy>my?0.0056:0.0080)))*sst(1.12,0.95,Math.hypot(AA[x]/0.0300,(yy+0.0564)/0.0125))); } if(H<=0&&Bm<=0) continue; const n=nz2(x/2.1,y/2.6,51)*0.5+nz2(x/5,y/6,52)*0.5; H=clamp(H+0.55*n*4*H*(1-H),0,1); Bm=clamp(Bm+0.5*n*4*Bm*(1-Bm),0,1); const q=Math.max(H*(0.88+0.10*n),Bm*(0.64+0.09*n)); if(q<=0.004) continue; const i=(y*256+x)*4, c=mix3(HAIRC,HAIRD,clamp(0.45+(H>Bm?0.5:0.28)*n,0,1)); for(let k=0;k<3;k++) d[i+k]=lerp(d[i+k],c[k]*255,clamp(q,0,1)); }
      X.putImageData(hd,K.who*512,0);
      for(let k=0;k<2300;k++){ const g=r()*180, y=lerp(0.05,-0.142,r()), th=g*D2R*(r()<0.5?-1:1), a=Math.sin(th)*0.092, of=K.earOff(th,y), H=hairM(th,y)*of, Bm=Math.max(beardM(a,y,th),0.30*beardM(a,y-0.0050,th))*of; if(r()>Math.max(H,Bm)) continue; const p=at(th,y), hair=H>Bm, l=hair?4.5:3.2, dx=(hair?(th<0?-0.7:0.7):0.15*(r()-0.5))*l, dy=l*(0.55+0.4*r()); line([p,[p[0]+dx+(r()-0.5)*1.2,p[1]+dy]],0.9,r()<(hair?0.30:0.42)?[0.38,0.28,0.205]:HAIRD,hair?0.40:0.34); } });
    /* THE EAR, THE EYE */
    rect(R.ear,rgb([0.680,0.475,0.375])); clip(R.ear,()=>{ const e=R.ear; blot(e[0]+e[2]*0.45,e[1]+e[3]*0.30,e[2]*0.24,e[3]*0.26,[0.42,0.22,0.17],0.70); blot(e[0]+e[2]*0.14,e[1]+e[3]*0.6,e[2]*0.20,e[3]*0.5,RED,0.45); blot(e[0]+e[2]*0.80,e[1]+e[3]*0.45,e[2]*0.22,e[3]*0.4,RED,0.40); X.fillStyle=rgb([0.70,0.505,0.405]); X.fillRect(e[0]+e[2]*0.93,e[1],e[2]*0.07,e[3]); });
    eyePicture(X,b,R.eye,{ white:[0.80,0.765,0.72], iris:[0.300,0.330,0.300], ring:[0.10,0.115,0.11], inner:[0.42,0.40,0.31], rI:0.200, shade:0.62 });
    /* THE ARMS (dark hairs on the forearm, sun-brown, paler inside), THE HANDS (red knuckles, veins, a trace of oil) */
    rect(R.arm,rgb([0.715,0.525,0.415])); clip(R.arm,()=>{ const q=R.arm; blot(q[0]+q[2]*0.5,q[1]+q[3]*0.55,q[2]*0.30,q[3]*0.9,[0.64,0.44,0.335],0.55); blot(q[0],q[1]+q[3]*0.6,q[2]*0.18,q[3]*0.8,[0.80,0.62,0.52],0.40); blot(q[0]+q[2],q[1]+q[3]*0.6,q[2]*0.18,q[3]*0.8,[0.80,0.62,0.52],0.40); for(let k=0;k<260;k++){ const u=0.24+0.56*r(), v=0.36+0.60*r(), x=q[0]+q[2]*u, y=q[1]+q[3]*v; line([[x,y],[x+(r()-0.3)*1.8,y+1+r()*1.4]],0.7,HAIRD,0.10); } for(const u of [0.40,0.56]) band([[q[0]+q[2]*u,q[1]+q[3]*0.35],[q[0]+q[2]*(u+0.05),q[1]+q[3]*0.65],[q[0]+q[2]*(u+0.01),q[1]+q[3]]],2.6,[0.56,0.41,0.36],0.22); const g=X.createLinearGradient(0,q[1]+q[3]*0.70,0,q[1]+q[3]); g.addColorStop(0,rgba(WR,0)); g.addColorStop(0.75,rgba(WR,1)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); }); noise(R.arm,0.025,1);
    rect(R.hand,rgb([0.725,0.525,0.420])); clip(R.hand,()=>{ const q=R.hand, at2=(s,t)=>[q[0]+q[2]*s,q[1]+q[3]*t]; for(const e of [0,1]) blot(q[0]+q[2]*e,q[1]+q[3]*0.4,q[2]*0.16,q[3]*0.6,[0.80,0.60,0.51],0.60); for(const t of [0.52,0.70,0.83]){ const p=at2(0.5,t); blot(p[0],p[1],q[2]*0.17,q[3]*0.045,[0.60,0.36,0.29],0.62); } for(const s of [0.40,0.50,0.60]) band([at2(s,0.10),at2(s+0.01,0.30),at2(s-0.01,0.48)],2.2,[0.57,0.40,0.34],0.30); { const p=at2(0.5,0.945); blot(p[0],p[1],q[2]*0.10,q[3]*0.045,[0.86,0.68,0.61],0.85); } for(let k=0;k<12;k++){ const p=at2(0.25+0.5*r(),0.2+0.7*r()); blot(p[0],p[1],2+3*r(),1.5+2*r(),[0.30,0.24,0.20],0.16); } const g=X.createLinearGradient(0,q[1],0,q[1]+q[3]*0.30); g.addColorStop(0,rgba(WR,1)); g.addColorStop(0.2,rgba(WR,1)); g.addColorStop(1,rgba(WR,0)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]*0.30); }); noise(R.hand,0.025,1);
    /* THE SHIRT, plain team cloth: red = the team's colour, green = grey added. Its front edge with the buttons, the yoke's seam, two pockets with flaps, a thin grey line along the yoke */
    rect(R.shirt,rgb(TEAM)); clip(R.shirt,()=>{ const S=K.shirtPx, seam=(pts,w,al)=>line(pts.map(p=>S(p[0],p[1],p[2])),w,[0,0,0],al*0.66), F=[1.45,1.41,1.36,1.31,1.25,1.19,1.13,1.08]; for(const e of [-0.0165,0.0165]) seam(F.map(y=>[e,y]),0.9,0.28); band(F.map(y=>S(0.0205,y)),2.6,[0,0,0],0.20);
      for(const y of [1.436,1.352,1.268,1.184,1.112]){ const p=S(0,y); blot(p[0],p[1]+0.8,2.6,2.4,[0,0,0],0.55); X.fillStyle="rgb(40,150,0)"; X.beginPath(); X.arc(p[0],p[1],1.35,0,TAU); X.fill(); }
      for(const s of [-1,1]){ const c=0.092*s, w=0.052, y0=1.392, y1=1.268, q=(a,y)=>S(c+a,y), box=[[-w,y0],[w,y0],[w,y1+0.012],[w-0.014,y1],[-w+0.014,y1],[-w,y1+0.012],[-w,y0]]; line(box.map(p=>q(p[0],p[1])),0.9,[0,0,0],0.24); band([[-w,y0-0.040],[0,y0-0.052],[w,y0-0.040]].map(p=>q(p[0],p[1])),3.0,[0,0,0],0.32); line([[-w,y0],[-w,y0-0.036],[0,y0-0.048],[w,y0-0.036],[w,y0]].map(p=>q(p[0],p[1])),1.0,[0,0,0],0.28); const p=q(0,y0-0.040); X.fillStyle="rgb(40,150,0)"; X.beginPath(); X.arc(p[0],p[1],1.2,0,TAU); X.fill();
        seam([[0.045*s,1.470],[0.100*s,1.450],[0.155*s,1.430]],0.9,0.36); }
      seam([[-0.17,1.400,1],[-0.08,1.392,1],[0,1.390,1],[0.08,1.392,1],[0.17,1.400,1]],1.0,0.42); });
    for(const n of ["sleeveL","sleeveR"]){ const s=R[n]; rect(s,rgb(TEAM)); clip(s,()=>{ X.fillStyle="rgba(0,0,0,0.34)"; X.fillRect(s[0],s[1]+s[3]*0.885,s[2],1); X.fillStyle="rgba(0,0,0,0.30)"; X.fillRect(s[0],s[1]+s[3]-1.5,s[2],1.5); }); }
    { const c=R.collar; rect(c,rgb(TEAM)); X.fillStyle="rgba(0,0,0,0.30)"; X.fillRect(c[0],c[1]+c[3]*0.86,c[2],1); X.fillRect(c[0],c[1],2,c[3]); X.fillRect(c[0]+c[2]-2,c[1],2,c[3]); }
    /* THE CAP: six panels, eyelets, the bill with its rows of stitches */
    { const c=R.cap; rect(c,rgb(TEAM)); for(let k=0;k<=6;k++){ const x=c[0]+2.5+(c[2]-5)*((k/6+1/12)%1); X.fillStyle="rgba(0,0,0,0.13)"; X.fillRect(x-0.5,c[1],1,c[3]); X.fillStyle="rgba(0,0,0,0.04)"; X.fillRect(x-1.8,c[1],3.6,c[3]); } for(let k=0;k<6;k++){ const x=c[0]+2.5+(c[2]-5)*((k/6+1/6)%1); blot(x,c[1]+c[3]*0.36,1.3,1.3,[0,0,0],0.60); } X.fillStyle="rgba(0,0,0,0.30)"; X.fillRect(c[0],c[1]+c[3]*0.90,c[2],1);
      const q=R.bill; rect(q,rgb(TEAM)); X.fillStyle="rgba(0,0,0,0.20)"; for(let k=1;k<6;k++) X.fillRect(q[0],q[1]+q[3]*k/6.2,q[2],1); }
    /* THE TROUSERS: dark grey twill, paler where they rub, seams, the leg pocket with its flap, the front pocket, dust at the hem */
    const PC=[0.345,0.350,0.365]; for(const sd of [-1,1]){ const q=R[sd<0?"legL":"legR"]; rect(q,rgb(PC)); clip(q,()=>{ const L=(g,y)=>K.legPx(sd,g*D2R,y), seam=(pts,w,al)=>line(pts.map(p=>L(p[0],p[1])),w,[0.10,0.10,0.11],al), rub=(g,y,rx,ry,al)=>{ const p=L(g,y); blot(p[0],p[1],rx,ry,[0.50,0.50,0.51],al); };
        rub(4,0.52,20,16,0.42); rub(8,0.72,22,30,0.30); rub(30,0.64,10,20,0.16); rub(180,0.90,24,14,0.22); { const p=L(0,0.03); X.fillStyle=rgba([0.42,0.36,0.29],0.20); X.fillRect(q[0],p[1]-14,q[2],18); }
        seam([[92,1.06],[92,0.95],[91,0.82],[90,0.60],[90,0.40],[90,0.05]],1.0,0.62); seam([[-86,0.84],[-88,0.60],[-88,0.30],[-88,0.05]],0.9,0.40); seam([[20,1.05],[38,1.00],[70,0.955],[90,0.945]],1.1,0.72);
        const x0=58,x1=127,t0=0.800,t1=0.628; seam([[x0,t0],[x0,t1],[x1,t1],[x1,t0],[x0,t0]],1.1,0.75); band([[x0,t0-0.046],[x1,t0-0.046]].map(p=>L(p[0],p[1])),3.4,[0.08,0.08,0.09],0.75); seam([[x0-1,t0-0.040],[x1+1,t0-0.040]],1.0,0.85); band([[x0,t1],[x1,t1]].map(p=>L(p[0],p[1])),3.0,[0.08,0.08,0.09],0.50); seam([[88,t0-0.05],[88,t1]],0.8,0.45);
        if(sd>0) seam([[-34,1.06],[-30,0.97],[-42,0.90]],0.9,0.50); seam([[-88,0.052],[0,0.052],[90,0.052],[180,0.052],[268,0.052]],0.9,0.55); }); noise(q,0.060,1); noise(q,0.020,2); }
    /* BELT, BOOTS, RAG */
    rect(R.belt,rgb([0.150,0.130,0.118])); X.fillStyle="rgba(255,240,220,0.10)"; X.fillRect(R.belt[0],R.belt[1]+3,R.belt[2],1); X.fillRect(R.belt[0],R.belt[1]+R.belt[3]-4,R.belt[2],1); noise(R.belt,0.10,1); for(const g of [-150,-95,-38,38,95,150,178]){ const x=R.belt[0]+R.belt[2]*(0.5+g/360); X.fillStyle="rgba(10,10,10,0.6)"; X.fillRect(x-1.6,R.belt[1],3.2,R.belt[3]); X.fillStyle=rgb(PC,1.05); X.fillRect(x-1,R.belt[1],2,R.belt[3]); }
    { const q=R.shoe, x=k=>q[0]+q[2]*k, y=k=>q[1]+q[3]*k, yS=y(0.725); rect(q,rgb([0.165,0.140,0.125])); clip(q,()=>{ blot(x(0.90),y(0.34),q[2]*0.13,q[3]*0.36,[0.40,0.36,0.32],0.60); blot(x(0.60),y(0.20),q[2]*0.18,q[3]*0.24,[0.30,0.27,0.24],0.50); blot(x(0.12),y(0.45),q[2]*0.12,q[3]*0.30,[0.27,0.24,0.21],0.40);
      for(let k=0;k<5;k++){ line([[x(0.46+0.052*k),y(0)],[x(0.455+0.052*k),y(0.20)]],1.9,[0.42,0.39,0.35],0.9); line([[x(0.476+0.052*k),y(0)],[x(0.471+0.052*k),y(0.20)]],1.0,[0.04,0.035,0.03],0.8); } line([[x(0.44),y(0.24)],[x(0.73),y(0.24)]],1.1,[0.05,0.045,0.04],0.8);
      line([[x(0.745),y(0)],[x(0.785),y(0.34)],[x(0.745),yS]],1.5,[0.045,0.04,0.035],0.9); line([[x(0.30),y(0)],[x(0.37),y(0.36)],[x(0.33),yS]],1.2,[0.05,0.045,0.04],0.7);
      X.fillStyle=rgb([0.060,0.056,0.054]); X.fillRect(q[0],yS,q[2],q[3]); X.fillStyle=rgb([0.215,0.200,0.180]); X.fillRect(q[0],yS+1.5,q[2],3.6); X.fillStyle=rgb([0.125,0.118,0.110]); X.fillRect(q[0],yS+5.1,q[2],q[3]*0.186-5.1); for(let k=0;k<22;k++){ X.fillStyle=rgb([0.045,0.042,0.040]); X.fillRect(x((k+0.3)/22),yS+7.2,2.2,q[3]*0.186-7); } }); noise(q,0.08,1); }
    { const q=R.rag; rect(q,rgb([0.640,0.625,0.590])); clip(q,()=>{ for(let k=0;k<9;k++) blot(q[0]+q[2]*r(),q[1]+q[3]*r(),4+12*r(),3+8*r(),[0.34,0.31,0.28],0.14+0.22*r()); X.fillStyle="rgba(150,62,52,0.46)"; for(const t of [0.12,0.84]) X.fillRect(q[0],q[1]+q[3]*t,q[2],3.2); for(const e of [0,1]) X.fillRect(q[0]+q[2]*(e?0.955:0.030),q[1],3.2,q[3]); X.fillStyle="rgba(0,0,0,0.045)"; for(let k=1;k<30;k++) X.fillRect(q[0],q[1]+k*2,q[2],0.8); }); noise(q,0.020,1); }
    rect(R.dark,rgb([0.10,0.10,0.11])); rect(R.light,rgb([0.86,0.86,0.86])); };

  /* ---------- 4. THE FOLDS OF THE CLOTH (heights in the picture's fourth number, k5 bends the light with them). field(place, MX, MY, folds, period, extra, calm); a fold: [[three points], width, height, 0 pressed / 1 pulled from its first point / 2 hanging]; shine(place, x, y, rx, ry, amount) = where skin is glossier ---------- */
  T.relief=(K,field,shine)=>{ const R=T.RC, r=rng(hash("mech-folds|"+seed)), jit=e=>(r()-0.5)*e, AR=0.150, S=R.shirt, MX=new Float32Array(S[2]), MY=new Float32Array(S[3]), fo=[], Y0=T.shirt.y0, YO=T.shirt.dome[0];
    for(let x=0;x<S[2];x++) MX[x]=phiOfM(clamp((x+0.5-2.5)/(S[2]-5),0,1)*2-1)*AR; for(let y=0;y<S[3];y++){ const t=clamp((y+0.5-2.5)/(S[3]-5),0,1); MY[y]=t>SHT?lerp(YO,Y0,(t-SHT)/(1-SHT)):YO+(1-t/SHT)*0.175; }
    const add=(L,w,A,p)=>fo.push([L.map(q=>[(q[0]+jit(4))*D2R*AR,q[1]+jit(0.008)]),w*(0.9+0.2*r()),A*(0.8+0.4*r()),p]);
    for(const s of [-1,1]){ add([[88*s,1.375],[66*s,1.350],[44*s,1.356]],0.0120,0.0034,1); add([[92*s,1.345],[72*s,1.312],[50*s,1.305]],0.0110,0.0034,1); add([[95*s,1.315],[80*s,1.278],[62*s,1.262]],0.0100,0.0030,1);      // pulled from the armpits over the chest by the folded arms
      add([[30*s,1.165],[38*s,1.130],[30*s,1.095]],0.0110,0.0026,2); add([[52*s,1.170],[60*s,1.130],[56*s,1.092]],0.0100,0.0030,2); add([[12*s,1.160],[14*s,1.125],[10*s,1.095]],0.0100,0.0020,2); add([[76*s,1.180],[82*s,1.135],[78*s,1.095]],0.0110,0.0028,2);      // hanging over the belt
      add([[100*s,1.150],[122*s,1.132],[146*s,1.142]],0.0110,0.0026,0); add([[108*s,1.210],[134*s,1.186],[164*s,1.200]],0.0120,0.0024,0); add([[104*s,1.330],[126*s,1.300],[150*s,1.262]],0.0130,0.0030,1); add([[40*s,1.445],[62*s,1.420],[84*s,1.386]],0.0110,0.0018,1); }
    for(let k=0;k<15;k++){ const g=-180+360*(k+0.8*r())/15, l=0.050+0.070*r(); add([[g,1.074],[g+jit(7),1.074+l*0.5],[g+jit(18),1.074+l]],0.0100+0.004*r(),0.0011,1); }
    field("shirt",MX,MY,fo,TAU*AR,(h,W,H,fill)=>{ const S2=K.shirtPx, Y=[1.455,1.41,1.36,1.31,1.25,1.19,1.13,1.08]; fill(Y.map(y=>S2(-0.0150,y)).concat(Y.slice().reverse().map(y=>S2(0.0165,y))),0.0010); for(const s of [-1,1]){ const q=(a,y)=>S2(0.092*s+a,y); fill([q(-0.052,1.392),q(0,1.391),q(0.052,1.392),q(0.052,1.356),q(0,1.344),q(-0.052,1.356)],0.0012); fill([q(-0.050,1.390),q(0.050,1.390),q(0.050,1.282),q(0.036,1.270),q(-0.036,1.270),q(-0.050,1.282)],0.0006); } });
    /* the sleeves: u 0 = the bending side (in front), 0.25 = outside, 0.5 = behind, 0.75 = at the ribs */
    for(const n of ["sleeveL","sleeveR"]){ const s=R[n], UX=0.36, VY=T.slv.len+0.075, X1=new Float32Array(s[2]), Y1=new Float32Array(s[3]), f2=[], ad=(L,w,A,p)=>f2.push([L.map(q=>[q[0]*UX+jit(0.006),-q[1]*VY+jit(0.005)]),w,A*(0.8+0.4*r()),p]); for(let x=0;x<s[2];x++) X1[x]=(x+0.5-2.5)/(s[2]-5)*UX; for(let y=0;y<s[3];y++) Y1[y]=-(y+0.5-2.5)/(s[3]-5)*VY;
      ad([[0.80,0.44],[0.95,0.42],[1.12,0.36]],0.0120,0.0034,1); ad([[0.80,0.56],[0.97,0.58],[1.16,0.54]],0.0110,0.0040,1); ad([[0.82,0.70],[0.97,0.74],[1.14,0.74]],0.0100,0.0034,1); ad([[0.72,0.48],[0.58,0.42],[0.42,0.34]],0.0120,0.0030,1); ad([[0.72,0.62],[0.56,0.62],[0.38,0.58]],0.0110,0.0036,1); ad([[0.72,0.76],[0.58,0.80],[0.42,0.78]],0.0100,0.0026,1); ad([[0.12,0.50],[0.26,0.60],[0.40,0.56]],0.0110,0.0026,0); ad([[0.06,0.78],[0.22,0.84],[0.36,0.80]],0.0095,0.0022,0);
      field(n,X1,Y1,f2,UX,(h,W,H)=>{ for(let y=0;y<H;y++){ const v=-Y1[y]/VY, k=0.0010*sst(0.880,0.892,v); for(let x=0;x<W;x++) h[y*W+x]+=k; } }); }
    /* the legs: g = degrees round the leg (0 front, 90 outside, 180 behind) */
    for(const sd of [-1,1]){ const n=sd<0?"legL":"legR", s=R[n], RL=0.076, X1=new Float32Array(s[2]), Y1=new Float32Array(s[3]), f2=[], P=T.pants, ad=(L,w,A,p)=>f2.push([L.map(q=>[(q[0]+90+jit(8))*D2R*RL,q[1]+jit(0.012)]),w*(0.9+0.25*r()),A*(0.75+0.5*r()),p||0]); for(let x=0;x<s[2];x++) X1[x]=clamp((x+0.5-2.5)/(s[2]-5),0,1)*TAU*RL; for(let y=0;y<s[3];y++) Y1[y]=P.top-(y+0.5-2.5)/(s[3]-5)*(P.top-P.hem);
      ad([[-60,0.880],[-20,0.905],[30,0.955]],0.0150,0.0034,1); ad([[-62,0.850],[-24,0.862],[20,0.895]],0.0130,0.0030,1); ad([[-60,0.820],[-30,0.815],[6,0.835]],0.0120,0.0022,1);           // from the crotch over the thigh
      ad([[118,0.545],[180,0.532],[242,0.548]],0.0100,0.0040); ad([[110,0.515],[178,0.500],[246,0.518]],0.0095,0.0044); ad([[122,0.482],[184,0.468],[238,0.486]],0.0095,0.0036); ad([[66,0.500],[92,0.512],[122,0.532]],0.0100,0.0024,1); ad([[-52,0.500],[-26,0.512],[-6,0.526]],0.0090,0.0020,1);      // behind the knee and round it
      ad([[40,0.470],[62,0.400],[80,0.310]],0.0190,0.0016,2); ad([[-46,0.470],[-60,0.390],[-70,0.300]],0.0190,0.0015,2);
      for(let k=0;k<11;k++){ const g=-90+360*(k+r())/11, y=0.050+0.150*Math.pow(r(),1.2), w=46+40*r(), t=(r()-0.5)*0.055; ad([[g-w,y+t+0.012],[g,y],[g+w,y-t+0.010]],0.0115+0.005*r(),0.0034+0.0014*r()); }                                         // breaking over the boot
      field(n,X1,Y1,f2,0,(h,W,H)=>{ for(let y=0;y<H;y++) if(Y1[y]>0.61&&Y1[y]<0.81) for(let x=0;x<W;x++){ const fi=X1[x]/RL-PI/2, k=T.pocket(fi,Y1[y]); h[y*W+x]+=0.0010*k+0.0014*k*sst(0.750,0.757,Y1[y]); } }); }
    { const q=R.rag, X1=new Float32Array(q[2]), Y1=new Float32Array(q[3]), f2=[]; for(let x=0;x<q[2];x++) X1[x]=x/q[2]*0.435; for(let y=0;y<q[3];y++) Y1[y]=y/q[3]*0.085; for(let k=0;k<7;k++){ const x=0.38*r(), y=0.085*r(); f2.push([[[x,y],[x+0.05,y+jit(0.012)],[x+0.10+0.05*r(),y+jit(0.022)]],0.0075+0.004*r(),0.0018,0]); } field("rag",X1,Y1,f2,0,null); }
    { const c=R.cap, X1=new Float32Array(c[2]), Y1=new Float32Array(c[3]); for(let x=0;x<c[2];x++) X1[x]=x/c[2]*0.58; for(let y=0;y<c[3];y++) Y1[y]=y/c[3]*0.16; field("cap",X1,Y1,[],0,(h,W,H)=>{ for(let k=0;k<6;k++){ const x0=((k/6+1/12)%1)*W; for(let q=-5;q<=6;q++){ const x=Math.floor(x0)+q, g=0.00026*gs(x-x0,0,1.0); for(let y=0;y<H;y++) h[y*W+((x+W)%W)]-=g; } } },0.25); }
    for(const [a,y,rx,ry,al] of [[0,0.050,0.036,0.012,0.30],[0,-0.004,0.0045,0.018,0.30],[0,-0.021,0.0070,0.0060,0.34],[0.050,-0.004,0.022,0.012,0.26],[-0.050,-0.004,0.022,0.012,0.26],[0,-0.0615,0.014,0.003,0.30]]){ const p=K.headPx(a,y); shine("head",p[0],p[1],rx*1300,ry*1100,al); }
    { const q=R.arm; shine("arm",q[0]+q[2]*0.3,q[1]+q[3]*0.6,24,30,0.30); const g=R.hand; shine("hand",g[0]+g[2]*0.5,g[1]+g[3]*0.5,30,14,0.30); } };

  /* ---------- 5. HOW HE STANDS AND WHAT HE DOES (k6 reads these numbers) ---------- */
  T.pose={ leg:1, hipOut:0.022, hipTilt:0.058, chestTilt:0.050, lean:-0.018, turn:0.05, feet:[[-0.118,0.018,0.20],[0.106,-0.030,0.16]], ankle:0.100, knee:0.30,        // the leg that carries first (1 = right); how far the hip goes out and tips; the feet: across, forward, turned out
    breath:4.3, legEvery:[7,13], blink:[3.2,6.2], look:{ rider:0.70, lady:0.16, other:0.07, bike:0.07 }, bikeAt:[0.4,0.75,0.6], nodEvery:[4,10], nod:0.075, tilt:0.06, headFollow:0.62, armsEvery:[8,18], arms:0.030, smile:0.4,
    /* the small move of the folded arms: every now and then they settle a little higher or lower with a breath */ limbs:null };
  return T;
}

/* ======================================================================================================================== */
/* k4: THE TEAM MANAGER (who 1). A made-up woman of about 45, 1.70 m, normal build: dark brown hair drawn back into a ponytail, light brown skin, a calm, friendly face; team polo shirt, dark blue jeans, belt, light trainers, a radio headset round her neck; a tablet held against her front with the left arm, the right arm hangs easy.
   Everything that is hers stands in this file. All places: [a, y, f] in metres (a = to her own right, y = up from the ground, f = forward); in head.* the origin lies between her ear canals (head.at).
   ORDER: 1 measures and shapes · 2 hair, headset, tablet (extra) · 3 paint · 4 folds (relief) · 5 how she stands and what she does (pose) */
function BOSS(LITE,seed){
  const T={ name:"manager" }, rn=rng(hash("manager|"+seed));

  /* ---------- the places in her 512 x 512 picture: x, y, w, h ---------- */
  T.RC={ head:[0,0,256,256], shirt:[256,0,256,192], sleeveL:[256,192,64,64], sleeveR:[320,192,64,64], arm:[384,192,128,64], collar:[256,256,128,24], belt:[256,280,128,16], hand:[384,256,128,64], legL:[0,256,128,192], legR:[128,256,128,192],
    hair:[256,320,192,136], tail:[448,320,64,136], shoe:[0,452,112,56], ear:[112,452,64,56], eye:[176,452,40,40], tablet:[216,452,40,56], cup:[256,456,52,52], dark:[308,456,16,16], light:[324,456,16,16] };

  /* ---------- 1. MEASURES ---------- */
  const EYE={ a:0.0312, y:0.0128, f:0.0622, R:0.0154 }, Y0=1.600;
  T.J={ hips:[0,0.945,0], spine:[0,1.050,-0.010], chest:[0,1.170,-0.018], neck:[0,1.430,-0.036], head:[0,1.553,-0.008], eyeL:[-EYE.a,Y0+EYE.y,0.010+EYE.f], eyeR:[EYE.a,Y0+EYE.y,0.010+EYE.f], brow:[0,1.631,0.076], mouth:[0,1.550,0.086],
    clavL:[-0.018,1.380,0.002], armL:[-0.156,1.358,-0.012], foreL:[-0.222,1.096,0.068], handL:[-0.018,1.114,0.158], clavR:[0.018,1.380,0.002], armR:[0.156,1.358,-0.012], foreR:[0.200,1.088,-0.030], handR:[0.214,0.856,0.036],
    thighL:[-0.088,0.895,0], shinL:[-0.090,0.490,0.008], footL:[-0.092,0.088,-0.012], thighR:[0.088,0.895,0], shinR:[0.090,0.490,0.008], footR:[0.092,0.088,-0.012], hair:[0,1.612,-0.092], prop:[0,1.430,0] };
  T.J.lidL=T.J.eyeL; T.J.lidR=T.J.eyeR; const J=T.J, deg=th=>Math.abs(th)/D2R;

  /* the line where the hair begins, as a height (head's frame) at each angle (degrees from the front): the forehead, the temple, a small lock before the ear, over the ear, behind it, the nape */
  const HLY=curve([[0,0.0830],[14,0.0825],[28,0.0775],[40,0.0660],[50,0.0500],[58,0.0340],[66,0.0180],[73,0.0020],[79,-0.0090],[84,0.0060],[90,0.0240],[98,0.0280],[106,0.0120],[116,-0.0160],[130,-0.0480],[150,-0.0680],[180,-0.0730]],1); T.hairline=HLY;
  /* the lower edge of the combed hair itself: the same line, but it lies in a flat bow over the upper half of the ear */
  const HLE=curve([[0,0.0830],[14,0.0825],[28,0.0775],[40,0.0660],[50,0.0500],[58,0.0340],[66,0.0180],[73,0.0030],[80,-0.0020],[88,0.0030],[96,0.0060],[104,0.0015],[112,-0.0120],[121,-0.0310],[130,-0.0480],[150,-0.0680],[180,-0.0730]],1);
  /* (the same edge where it crosses the ear: behind it the hair falls away, the ear stands in front of it) */ const HOE=(a,f)=>{ const g=deg(Math.atan2(Math.abs(a),f)); return g<92?HLE(g):Math.max(HLE(Math.min(180,g)),0.0040); };

  T.head={ at:[0,Y0,0.010], eye:EYE, lid:0.0010,
    face:[ [-0.0969,0.0245,0.0730,-0.030,2.00,-0.004], [-0.0894,0.0322,0.0832,-0.030,2.02,-0.004], [-0.0811,0.0380,0.0884,-0.030,2.04,-0.004], [-0.0717,0.0434,0.0898,-0.030,2.06,-0.004], [-0.0625,0.0485,0.0886,-0.030,2.06,-0.002], [-0.0532,0.0530,0.0886,-0.030,2.08,0.001],
      [-0.044,0.0573,0.0888,-0.030,2.12,0.005], [-0.032,0.0610,0.0876,-0.030,2.20,0.008], [-0.020,0.0640,0.0856,-0.030,2.34,0.009], [-0.008,0.0656,0.0846,-0.030,2.46,0.008], [0.004,0.0660,0.0843,-0.030,2.50,0.004], [0.018,0.0662,0.0850,-0.030,2.55,-0.002],
      [0.032,0.0664,0.0884,-0.030,2.65,-0.004], [0.046,0.0660,0.0896,-0.030,2.68,-0.004], [0.064,0.0645,0.0868,-0.030,2.68,-0.004], [0.084,0.0588,0.0752,-0.030,2.65,-0.004], [0.102,0.0480,0.0530,-0.030,2.50,-0.004], [0.114,0.0330,0.0300,-0.030,2.20,-0.004] ],
    skull:[0,0.032,-0.010, 0.0715,0.0890,0.0880], jaw:[-0.0670,0.273,-0.0450,2.43,0.0115,0.023],
    sock:[0.0325,0.0162,0.1014, 0.0278,0.0100,0.0268], inner:[0.0174,0.0114,0.0985, 0.0058,0.0050,0.0210],
    lids:{ x0:-0.0150, x1:0.0162, y0:-0.0018, y1:0.0014, up:0.0058, dn:0.0052 },
    nose:{ bridge:[0.0140,0.0803,-0.0125,0.0985,0.0058,0.0040], body:[0.0065,0.0026,0.0705,0.0055,-0.0200,0.0880,0.0047,0.0089], tip:[-0.0190,0.1000,0.0064,0.0054,0.0066], bar:[-0.0240,0.0968,-0.0266,0.0930,0.0040,0.0039], wing:[0.0126,-0.0240,0.0838,0.0033,0.0064,0.0088] },
    lips:{ w:0.0252, y:-0.0508, smile:0.0032, arch:15, over:[-0.0370,0.0890,0.0195,0.0082,0.0062], up:[-0.0464,0.0896,0.0188,0.0044,0.0084], lo:[-0.0564,0.0882,0.0152,0.0050,0.0082] },
    more:(x,y,f,d)=>{ if(f>0.02&&y<0.05&&y>-0.110){ d=smin(d, sdC(x,y,f, 0.0100,0.0275,0.0812, 0.0400,0.0300,0.0628, 0.0058,0.0055), 0.014); d=smin(d, sdE(x,y,f, 0.0442,-0.0106,0.0552, 0.0164,0.0184,0.0174), 0.024);
          d=smin(d, sdE(x,y,f, 0,-0.0795,0.0768, 0.0165,0.0105,0.0125), 0.014); d=smax(d, -sdC(x,y,f, 0.0190,-0.0215,0.0870, 0.0320,-0.0440,0.0800, -0.0006,-0.0008), 0.0090); }
        d=smin(d, sdE(x,y,f, 0.0403,-0.0388,0.0130, 0.0115,0.0160,0.0220), 0.022); if(y<-0.16) d=smin(d, sdE(x,y,f, 0,-0.252,-0.014, 0.100,0.066,0.058), 0.030); return d; },
    neckAx:-0.026, neckLow:-0.190,
    neckD:(x,y,f)=>{ const d=smin(sdC(x/1.02,y,f, 0,-0.052,-0.0225, 0,-0.200,-0.0370, 0.0466,0.0522), sdC(x,y,f, 0,-0.080,-0.0030, 0,-0.190,-0.0115, 0.0335,0.0375), 0.024); return smin(d, Math.min(sdC(x,y,f, 0.0455,-0.0400,-0.0190, 0.0345,-0.112,0.0005, 0.0068,0.0074),sdC(x,y,f, 0.0345,-0.112,0.0005, 0.0145,-0.182,0.0140, 0.0074,0.0062)), 0.024); },
    neckBase:th=>NLY(deg(th))-Y0-0.018, rows:{ lite:[0.092,0.074,0.056,0.041,0.030], full:[0.094,0.085,0.076,0.067,0.058,0.050,0.043,0.037,0.0325] }, backTop:0.034, jawShade:0.66, brow:{ y:0.0305 },
    hideSkin:(a,y,f)=>y>HLY(Math.min(180,deg(Math.atan2(a,f))))+0.028, surf:(a,y,f,th)=>y>HLY(Math.min(180,deg(th)))-0.0010?[1,0,0.02,0]:SK.skin,   /* (under the hair the skin is painted as hair and does not shine) */ askew:q=>{ const w=sst(0.03,0.08,q[2]); q[0]+=w*0.0008*gs(q[1],-0.020,0.022); q[1]-=w*0.0009*clamp(q[0]/0.03,-1,1)*gs(q[1],-0.050,0.02); },
    ear:{ y:0.0005, f:-0.0075, k:0.95, lean:0.21, stand:0.25 },
    /* (the hair lies over the upper part of the ear and presses it to the head: how far off the skull the ear may stand there) */ earUnder:(a,y,f)=>clamp(0.0030+1.5*(HOE(a,f)-y),0.0015,0.05), hideEar:(a,y,f)=>y>HOE(a,f)+0.0060 };   /* (what of the ear lies under the hair) */

  /* ---------- the polo shirt ---------- */
  const NLY=curve([[0,1.366],[14,1.386],[32,1.410],[60,1.437],[90,1.456],[135,1.462],[180,1.457]],1);
  const SHL=loft([ [0.985,0.1500,0.1010,-0.1045,2.30,0], [1.016,0.1518,0.1045,-0.1060,2.30,0], [1.040,0.1555,0.1120,-0.1085,2.30,0], [1.068,0.1580,0.1185,-0.1100,2.30,0], [1.100,0.1560,0.1190,-0.1080,2.30,0], [1.140,0.1525,0.1172,-0.1050,2.30,0], [1.185,0.1540,0.1190,-0.1060,2.30,-0.002],
    [1.225,0.1580,0.1225,-0.1080,2.25,-0.004], [1.260,0.1610,0.1215,-0.1110,2.20,-0.006], [1.292,0.1605,0.1140,-0.1130,2.15,-0.010], [1.326,0.1525,0.0980,-0.1110,2.12,-0.016], [1.358,0.1350,0.0790,-0.1060,2.10,-0.020], [1.390,0.1080,0.0590,-0.0980,2.08,-0.024], [1.422,0.0770,0.0390,-0.0900,2.05,-0.028] ]);
  T.shirtD=(a,y,f)=>{ const x=a<0?-a:a; let d=smax(SHL(x,y,f),y-1.412,0.030); if(y>1.12){ d=smin(d, sdC(x,y,f, 0.0360,1.4320,-0.0340, 0.1420,1.3520,-0.0160, 0.0290,0.0400), 0.046);
      d=smin(d, sdE(x,y,f, 0.0640,1.2560,0.0560, 0.0660,0.0640,0.0600), 0.050); d=smin(d, sdE(x,y,f, 0.0720,1.3050,-0.0720, 0.0730,0.0850,0.0430), 0.050); } return d; };
  T.shirt={ y0:1.020, dome:[1.280,-0.018], rows:{ lite:[1.025,1.042,1.066,1.098,1.142,1.190,1.236,1.280], full:[1.025,1.034,1.046,1.064,1.090,1.122,1.154,1.186,1.218,1.250,1.280] },
    neckline:ph=>{ const g=deg(ph), c=Math.cos(ph); return [0.0665*Math.sin(ph),NLY(g),-0.023+(c>0?lerp(0.059,0.075,gs(g,0,16)):0.059)*c]; },
    collar:{ gap:0.17, high:ab=>lerp(0.016,0.027,sst(0.3,2.2,ab)), lean:0.0040, off:0.0038, edge:[[0,0.024,1.344,0.080],[10,0.034,1.340,0.080],[24,0.061,1.350,0.072],[44,0.075,1.376,0.050],[68,0.090,1.402,0.016],[90,0.099,1.410,-0.018],[120,0.087,1.422,-0.066],[150,0.047,1.424,-0.094],[180,0,1.421,-0.100]] } };
  T.shirtFold=(ph,y,q)=>{ const g=ph/D2R; if(q>0) return 0; return 0.0028*gs(y,1.052,0.024)*nz1(g/15+60,7)+0.0026*gs(y,1.095,0.045)*nz1(g/18+30,8)-0.0050*gs(Math.abs(g),180,20)*gs(y,1.15,0.08); };

  /* ---------- the arms: the left one holds the tablet against her front, the right one hangs ---------- */
  /* the tablet: its middle, its own axes (across, up, out of its face), half sizes */
  const TB={ c:[0.038,1.140,0.1340], z:nrm3([-0.10,-0.070,0.99]), h:[0.0880,0.1210,0.0050] }; TB.y=(()=>{ const u=[0.13,0.99,0.03], d=dot3(u,TB.z); return nrm3([u[0]-TB.z[0]*d,u[1]-TB.z[1]*d,u[2]-TB.z[2]*d]); })(); TB.x=(()=>{ const c=cross3(TB.y,TB.z); return c[0]<0?[-c[0],-c[1],-c[2]]:c; })(); T.tablet=TB;
  const tabD=(a,y,f)=>{ const q=[a-TB.c[0],y-TB.c[1],f-TB.c[2]]; return sdB(dot3(q,TB.x),dot3(q,TB.y),dot3(q,TB.z),0,0,0,TB.h[0],TB.h[1],TB.h[2],0.004); };
  T.arm={ [1]:{ l:[0.020,-0.955,0.295], p:[-0.94,0.02,-0.34], curl:[[0.26,0.40,0.22],[0.32,0.46,0.26],[0.38,0.52,0.30],[0.44,0.58,0.32]], thumb:{ d:[0.88,0.36,0.32], curl:[0.10,0.16,0.18] }, bend:1.0, rings:8, soft:0.060, round:0.080 },
          [-1]:{ l:[0.996,0.030,-0.060], p:[0.10,0.07,-0.99], grip:tabD, hook:[0.80,1.05,1.05,0.55], lim:[0.95,1.25,0.95], fan:0.012, thumb:{ d:[0.90,0.42,0.06], curl:[0.04,0.12,0.18] } } };
  T.armRows=[ [0,0.0405,0.0430,0], [0.30,0.0395,0.0420,0.0015], [0.60,0.0375,0.0400,0.0020], [0.85,0.0345,0.0362,0.0005], [1.00,0.0342,0.0348,-0.0014], [1.10,0.0360,0.0354,0.0012], [1.22,0.0362,0.0350,0.0018], [1.40,0.0335,0.0312,0.0010], [1.60,0.0296,0.0262,0], [1.80,0.0264,0.0212,0], [1.94,0.0258,0.0188,0], [2.0,0.0258,0.0184,0] ];
  T.elbow=0.0050; T.hand={ k:1.00, fat:1.06, wide:1.00, wrist:[0.0258,0.0184] };
  T.slv={ len:0.165, r:[0.0460,0.0470], max:0.070, in:[0.094,1.352,-0.016], mid:[0.150,1.364,-0.013], melt:0.046 };
  T.sleeveFold=(u,v,sd)=>{ const an=u*TAU; return 0.0036*sst(0.25,1,v)*(0.4+0.6*nz2(u*6+sd*11,v*3,23))+0.0022*sst(0.75,1,v)*Math.max(0,-Math.cos(an-0.5)); };

  /* ---------- the jeans ---------- */
  const LX=curve([[0.02,0.0940],[0.10,0.0920],[0.30,0.0900],[0.49,0.0890],[0.66,0.0890],[0.82,0.0900],[1.06,0.0860]],1), LFc=curve([[0.02,-0.0100],[0.10,-0.0120],[0.30,-0.0140],[0.49,0.0030],[0.66,0.0020],[0.82,-0.0040],[1.06,-0.0060]],1);
  const LEG=loft([ [0.018,0.0570,0.0650,-0.0670,2.05,0], [0.055,0.0535,0.0585,-0.0625,2.05,0], [0.100,0.0515,0.0520,-0.0600,2.05,0], [0.170,0.0520,0.0520,-0.0640,2.05,0], [0.260,0.0555,0.0560,-0.0710,2.05,0], [0.350,0.0585,0.0610,-0.0720,2.05,0], [0.430,0.0580,0.0650,-0.0650,2.08,0], [0.490,0.0595,0.0680,-0.0630,2.10,0],
    [0.550,0.0640,0.0715,-0.0680,2.10,0], [0.630,0.0720,0.0790,-0.0790,2.10,0], [0.710,0.0800,0.0860,-0.0900,2.10,0], [0.780,0.0860,0.0900,-0.1000,2.10,0], [0.840,0.0890,0.0920,-0.1060,2.10,0], [0.900,0.0850,0.0880,-0.1020,2.10,0], [0.960,0.0740,0.0780,-0.0900,2.10,0] ]);
  T.legD=(x,y,f)=>smax(LEG(Math.abs(x-LX(y)),y,f-LFc(y)), y-0.940, 0.030);
  const HL=loft([ [0.750,0.1500,0.0900,-0.1080,2.30,-0.004], [0.815,0.1780,0.1010,-0.1270,2.35,-0.006], [0.860,0.1850,0.1060,-0.1320,2.35,-0.006], [0.905,0.1830,0.1090,-0.1290,2.35,-0.005], [0.950,0.1720,0.1090,-0.1200,2.35,-0.002], [0.990,0.1580,0.1060,-0.1110,2.35,0], [1.018,0.1520,0.1040,-0.1060,2.35,0], [1.045,0.1490,0.1030,-0.1040,2.35,0] ]);
  T.hipD=(x,y,f)=>smin(smax(HL(x,y,f),0.790-y,0.040), sdE(x,y,f, 0.0720,0.8580,-0.0660, 0.0820,0.0820,0.0660), 0.030);
  T.pants={ top:1.016, hem:0.020, crotch:0.816, mid:y=>-0.008, lx:LX, lf:LFc, seat:{ lite:[1.014,0.970,0.915,0.862,0.820], full:[1.014,0.982,0.950,0.915,0.880,0.850,0.820] },
    legs:{ lite:[0.840,0.792,0.725,0.640,0.555,0.482,0.434,0.345,0.240,0.150,0.100,0.060,0.022], full:[0.840,0.810,0.772,0.730,0.680,0.630,0.585,0.548,0.516,0.486,0.456,0.422,0.375,0.325,0.270,0.215,0.170,0.135,0.103,0.072,0.046,0.022] } };
  T.legFold=(fi,y,sd)=>{ const b=Math.max(0,-Math.cos(fi)), fr=Math.max(0,Math.cos(fi)); return -0.0036*b*gs(y,0.478,0.012)+0.0030*b*gs(y,0.446,0.016)-0.0022*b*gs(y,0.418,0.012)+0.0018*fr*gs(y,0.500,0.028)+gs(y,0.095,0.050)*(0.0036*Math.sin(y*132+1.5*Math.sin(fi+sd*1.1)+sd*1.7)+0.0022*nz2(fi*1.5+sd*7,y*34,33)); };
  T.belt={ y0:0.994, y1:1.028, th:0.0034 };

  /* ---------- the trainers ---------- */
  T.shoe={ rows:[ [-0.068,0.0220,0.0640,0.0060,0], [-0.060,0.0305,0.0880,0.0020,0], [-0.035,0.0350,0.0980,0,0], [0,0.0360,0.0980,0,0.0010], [0.040,0.0385,0.0890,0,0.0020], [0.080,0.0440,0.0720,0,0.0030], [0.120,0.0470,0.0590,0,0.0030], [0.155,0.0445,0.0510,0.0020,0], [0.182,0.0345,0.0430,0.0060,-0.0040], [0.197,0.0185,0.0300,0.0120,-0.0070] ], sole:0.0240, lip:0.045, out:0.15 };

  /* ---------- 2. HER OWN THINGS ---------- */
  T.extra=K=>{ const {G,HM,B,W1,uv,HF}=K, wH=W1("head");
    /* THE HAIR: every strand starts at the hairline and runs over the head to the tie at the back; the skin of the hair is a net of such ways, lifted off the head: a little at the edge, most at the crown */
    { const C=[0,0.030,-0.010], RT=nrm3([0,-0.017,-0.090]), NU=LITE?28:44, NV=LITE?7:11, sl=(a,b,t)=>{ const o=Math.acos(clamp(dot3(a,b),-1,1)); if(o<1e-4) return a.slice(); const s=Math.sin(o), p=Math.sin((1-t)*o)/s, q=Math.sin(t*o)/s; return [a[0]*p+b[0]*q,a[1]*p+b[1]*q,a[2]*p+b[2]*q]; }, ths=spread(-180,180,NU,g=>1+0.9*gs(Math.abs(g),75,28)-0.35*sst(120,180,Math.abs(g))), R=[], v0=G.n, i0=G.I.length;
      const strand=(g,v)=>{ const th=g*D2R, ab=Math.abs(g), over=gs(ab,93,13), y=HLE(ab), r=hitOut(HF,0,y,0,Math.sin(th),0,Math.cos(th),0.150), P0=nrm3([Math.sin(th)*r-C[0],y-C[1],Math.cos(th)*r-C[2]]), s1=sst(25,85,ab), W=nrm3([Math.sin(th)*lerp(0.80,1.0,s1),lerp(1.05,0.36,s1),lerp(-0.10,-0.42,s1)]), nk=sst(100,135,ab), mid=nrm3([lerp(W[0],(P0[0]+RT[0])/2,nk),lerp(W[1],(P0[1]+RT[1])/2,nk),lerp(W[2],(P0[2]+RT[2])/2,nk)]), e=lerp(0.005,0.985,v), d=nrm3(sl(sl(P0,mid,e),sl(mid,RT,e),e));
        const h=hitOut(HF,C[0],C[1],C[2],d[0],d[1],d[2],0.170), top=sst(0.2,0.95,d[1]), lock=0.0012*Math.sin(g*0.42+3*nz1(g/23,61))*sst(0.05,0.3,v)*(1-sst(0.8,1,v))*(1-sst(78,104,ab)), z=0.0007+(0.0074+0.0082*top+0.0030*sst(-0.2,-0.9,d[2]))*sst(0,0.24,v)+lock+0.0052*over*(1-sst(0.10,0.45,v))-0.0022*gs(g,-22,7)*sst(0.02,0.2,v)*(1-sst(0.45,0.8,v)); return {p:[C[0]+d[0]*(h+z),C[1]+d[1]*(h+z),C[2]+d[2]*(h+z)],d}; }; T.strand=strand;
      for(let j=0;j<=NV;j++){ const v=Math.pow(j/NV,1.35), id=[]; for(let i=0;i<=NU;i++){ const e=strand(ths[i],v), p=e.p; id.push(G.v(HM(p[0],p[1],p[2]),e.d,uv("hair",Math.abs(i/NU*2-1),v),wH,[lerp(1,SK.hair[0],sst(0.01,0.20,v)*(1-0.9*sst(84,106,Math.abs(ths[i])))),sst(0.05,0.12,v),0,-1],TAG.hair,[1,1,1].map(x=>x*lerp(0.78,1,sst(0,0.20,v))))); } R.push(id); } G.skin(R); G.orient(i0); G.smooth(v0,i0,0.35);   /* (the hair of the neck, below the way over the ear, does not shine: its strands turn too fast there) */
      /* a dark cap inside the hair before the tie, its face to the front: where the net folds over itself no sky shines through */
      { const n=LITE?10:16, i1=G.I.length, D=[0.5,0.5,0.5], S=[1,1,0,-1], q=0.092, neg=d=>d.map(x=>-x), m=G.v(HM(C[0]+RT[0]*q,C[1]+RT[1]*q,C[2]+RT[2]*q),neg(RT),uv("hair",0.5,0.9),wH,S,TAG.hair,D), id=[]; for(let i=0;i<=n;i++){ const e=strand(-180+360*i/n,0.55), p=e.p.map((x,k)=>C[k]+(x-C[k])*0.95); id.push(G.v(HM(p[0],p[1],p[2]),neg(e.d),uv("hair",Math.abs(i/n*2-1),0.9),wH,S,TAG.hair,D)); } for(let i=0;i<n;i++) G.tri(m,id[i],id[i+1]); G.orient(i1); }
      /* two loose strands before the ears: from the temple down along the cheek, away from the skin, thin at the end */
      for(const s of [-1,1]){ const ns=LITE?4:6, S=[[56,0.0480,0.0020],[64,0.0270,0.0070],[71,0.0020,0.0110],[73,-0.0250,0.0105],[70,-0.0500,0.0075],[64,-0.0720,0.0060]].map(([g,y,o],k)=>{ const th=(g+(s<0?1.5*Math.sin(k*1.3):0))*s*D2R, yy=Math.max(y,-0.0360), r=hitOut(HF,0,yy,0,Math.sin(th),0,Math.cos(th),0.150)+o; return HM(Math.sin(th)*r,y-(s<0?0.006*k/5:0),Math.cos(th)*r); }), wd=curve([[0,0.0035],[0.25,0.0062],[0.6,0.0054],[1,0.0022]],1);
        K.pipe(S,k=>[wd(k),0.0024],ns,{up:[s,0,0.35],uvAt:(q,k)=>uv("tail",0.18+0.45*Math.abs(q*2-1),lerp(0.22,1,k)),w:wH,s:SK.hair,tag:TAG.hair,c:[1.45,1.42,1.40]}); }
      /* the tie and the tail: it swings out a little and falls beside the neck on her left */
      const wT=k=>[[B("hair"),sst(0,0.25,k)],[B("head"),1-sst(0,0.25,k)]]; K.pipe([[0,0.0135,-0.0990],[0,0.0115,-0.1110]].map(p=>HM(p[0],p[1],p[2])),[0.0160,0.0160],LITE?7:12,{uv:uv("dark",0.5,0.5),w:wH,s:SK.cloth,tag:TAG.hair});
      const TP=[[0,0.0120,-0.1080],[-0.0020,0.0060,-0.1260],[-0.0070,-0.0150,-0.1370],[-0.0150,-0.0480,-0.1400],[-0.0240,-0.0860,-0.1385],[-0.0320,-0.1220,-0.1380],[-0.0380,-0.1540,-0.1390],[-0.0420,-0.1830,-0.1400]], rt=curve([[0,0.0125],[0.12,0.0195],[0.35,0.0245],[0.62,0.0230],[0.85,0.0165],[1,0.0080]],1);
      K.pipe(TP.map(p=>HM(p[0],p[1],p[2])),k=>[rt(k),rt(k)*0.74],LITE?8:12,{up:[0,1,0],uvAt:(s,k)=>uv("tail",s,k),wAt:wT,sAt:k=>[SK.hair[0],1-sst(0.42,0.60,k),0,-1],tag:TAG.hair}); }

    /* THE HEADSET round her neck: the band lies on the collar behind, the two cups rest on the collar bones, a thin arm with the microphone */
    { const w=[[B("prop"),1]], SD=K.SD, ns=LITE?5:10, PT=[]; for(let k=0;k<=(LITE?8:18);k++){ const u=k/(LITE?8:18), ph=lerp(-2.02,2.02,u), n=[Math.sin(PI+ph),0,Math.cos(PI+ph)], q=[0.092*n[0],1.448+0.020*Math.cos(ph)-0.004,-0.026+0.088*n[2]]; PT.push(q); }
      K.pipe(PT,[0.0085,0.0030],ns,{upAt:k=>{ const ph=lerp(-2.02,2.02,k); return [Math.sin(PI+ph)*0.75,0.66,Math.cos(PI+ph)*0.75]; },uv:uv("dark",0.5,0.5),w,s:[0.66,0,0,0],tag:TAG.prop,cap:true});
      for(const s of [-1,1]){ const ax=nrm3([s*0.42,0.30,0.86]), c=snap(SD,[s*0.083,1.398,0.075],0.0150), up=nrm3(cross3(ax,[1,0,0])), rt2=cross3(up,ax), NC=LITE?11:16, i0=G.I.length, v0=G.n, MT=[0.62,0,0,0], prof=LITE?[[0.0300,-0.0110,0.50,0],[0.0335,-0.0035,0.85,0],[0.0318,0.0045,1,0.95],[0.0270,0.0075,1,0.80],[0,0.0085,1,0]]:[[0.0230,-0.0115,0.45,0],[0.0320,-0.0100,0.60,0],[0.0340,-0.0045,0.85,0],[0.0322,0.0010,0.55,0],[0.0325,0.0045,1,0.97],[0.0290,0.0075,1,0.86],[0.0170,0.0084,1,0.50],[0,0.0088,1,0]], R=[]; prof.forEach(([r,h,m,q0],j)=>{ const face=h>0.004, id=[]; for(let i=0;i<=NC;i++){ const an=i/NC*TAU, ca=Math.cos(an), sa=Math.sin(an), S1=sa*1.10, d=[up[0]*S1+rt2[0]*ca,up[1]*S1+rt2[1]*ca,up[2]*S1+rt2[2]*ca], q=h>0.007?9:face?1.2:h>-0.004?0.1:-0.8; id.push(G.v([c[0]+d[0]*r+ax[0]*h,c[1]+d[1]*r+ax[1]*h,c[2]+d[2]*r+ax[2]*h],nrm3([d[0]+ax[0]*q,d[1]+ax[1]*q,d[2]+ax[2]*q]),face?uv("cup",0.5+0.5*q0*ca*s,0.5-0.5*q0*sa):uv("dark",0.5,0.5),w,face?MT:SK.rubber,TAG.prop,[m,m,m])); } R.push(id); }); G.skin(R); G.tidy(i0); G.orient(i0);
        /* the link from the band to the cup */ const e=PT[s<0?PT.length-1:0], bs=[e,[lerp(e[0],c[0],0.6)+s*0.010,lerp(e[1],c[1],0.5),lerp(e[2],c[2],0.5)],[c[0]+ax[0]*0.006+up[0]*0.030,c[1]+ax[1]*0.006+up[1]*0.030,c[2]+ax[2]*0.006+up[2]*0.030]]; K.pipe(bs,[0.0060,0.0026],LITE?4:8,{up:ax,uv:uv("dark",0.5,0.5),w,s:[0.70,0,0,0],tag:TAG.prop,c:[1.25,1.25,1.30]});
        if(s<0){ const m=[[c[0]+0.026,c[1]-0.012,c[2]+0.010],[c[0]+0.046,c[1]-0.034,c[2]+0.018],[c[0]+0.074,c[1]-0.042,c[2]+0.024]]; K.pipe(m,[0.0018,0.0018],LITE?3:6,{uv:uv("dark",0.5,0.5),w,s:SK.plastic,tag:TAG.prop}); K.pipe([m[2],[m[2][0]+0.009,m[2][1],m[2][2]+0.002],[m[2][0]+0.019,m[2][1],m[2][2]+0.002]],k=>k<0.3?[0.0040,0.0040]:k<0.7?[0.0066,0.0066]:[0.0045,0.0045],LITE?4:8,{uv:uv("dark",0.5,0.5),w,s:SK.rubber,tag:TAG.prop,cap:true,c:[0.8,0.8,0.8]}); } } }

    /* THE TABLET in its dark cover */
    K.block(TB.c,TB.x,TB.y,TB.z,TB.h[0],TB.h[1],TB.h[2],0.0120,LITE?2:4,{w:W1("handL"),s:SK.rubber,sF:SK.leather,tag:TAG.prop,uvF:(s,t)=>uv("tablet",s,t),uvE:uv("tablet",0.5,0.02),c:null}); K.near.push(["tab",tabD]);
    /* the buckle */
    { const c=K.beltAt(0,1.011,0.0026); K.block(c,[1,0,0],[0,1,0],[0,0,1],0.0200,0.0155,0.0026,0.0060,LITE?1:2,{w:W1("hips"),s:SK.metal,tag:TAG.belt,uvF:()=>uv("light",0.5,0.5),uvE:uv("light",0.5,0.5),c:[0.50,0.46,0.38]}); } };

  T.lift=(tag,a,y,f,u)=>tag===TAG.ear?0.45:tag===TAG.eye?0.45:tag===TAG.head?(y>1.60&&f>0.05?0.14:lerp(0.06,0.44,sst(-0.006,0.012,u))):tag===TAG.hand?0.15:0;

  /* ---------- 3. PAINT ---------- */
  const SKIN=[0.725,0.548,0.435], RED=[0.70,0.41,0.34], SHADE=[0.45,0.29,0.22], HC=[0.185,0.125,0.092], HD=[0.105,0.071,0.054], HL2=[0.300,0.208,0.150], TEAM=[1,0,0], WR=[0.705,0.525,0.417];   /* (WR: the skin at the wrist, where the pictures of arm and hand meet) */
  T.paint=(K,X,b)=>{ const R=T.RC, {rect,noise,clip,blot,line,band}=b, r=rng(hash("boss-paint|"+seed)), at=(th,y)=>K.px("head",0.5+0.5*mOfTh(th),tOfY(y)), h=R.head;
    /* THE HEAD */
    rect(h,rgb(SKIN)); clip(h,()=>{ const P=K.headPx, sm=980, dot=(a,y,rx,ry,c,al,ro)=>{ const p=P(a,y); blot(p[0],p[1],rx*sm*1.15,ry*sm*0.98,c,al,ro); }, both=(a,y,rx,ry,c,al,ro)=>{ dot(a,y,rx,ry,c,al,ro); dot(-a,y,rx,ry,c,al,ro?-ro:0); };
      both(0.044,-0.015,0.030,0.022,RED,0.30); dot(0,-0.018,0.012,0.012,RED,0.22); dot(0,0.056,0.046,0.020,[0.80,0.63,0.51],0.45); both(0.033,-0.002,0.017,0.008,[0.80,0.62,0.50],0.35); both(0.0160,0.012,0.008,0.010,SHADE,0.34); both(0.032,0.0225,0.019,0.007,[0.52,0.34,0.27],0.42); dot(0,-0.078,0.014,0.010,RED,0.14);
      { const p0=at(-PI,-0.100), p1=at(PI,-0.250), g=X.createLinearGradient(0,p0[1],0,p1[1]); g.addColorStop(0,rgba(SHADE,0)); g.addColorStop(0.35,rgba(SHADE,0.13)); g.addColorStop(1,rgba(RED,0.12)); X.fillStyle=g; X.fillRect(p0[0],p0[1],p1[0]-p0[0],p1[1]-p0[1]); }
      { const c=[h[0],h[1],h[2],196], n=[h[0],h[1]+196,h[2],h[3]-196]; noise(c,0.030,1); noise(c,0.025,3); noise(n,0.012,1,5); noise(n,0.011,2,12); }   /* (on the neck a point of the picture is five times as high as wide) */
      for(const s of [-1,1]){ const L=(pts,w,c,al)=>line(pts.map(q=>P(q[0]*s,q[1])),w,c,al), S=(pts,w,c,al)=>band(pts.map(q=>P(q[0]*s,q[1])),w,c,al);
        L([[0.0505,0.0152],[0.0548,0.0178],[0.0588,0.0192]],0.9,SHADE,0.36); L([[0.0512,0.0120],[0.0565,0.0117],[0.0603,0.0108]],0.9,SHADE,0.36); L([[0.0500,0.0084],[0.0545,0.0060],[0.0578,0.0040]],0.9,SHADE,0.27); S([[0.0188,-0.0200],[0.0232,-0.0290],[0.0282,-0.0375],[0.0310,-0.0440]],5.4,SHADE,0.23); L([[0.0188,-0.0205],[0.0230,-0.0285],[0.0268,-0.0345],[0.0292,-0.0392]],1.0,SHADE,0.20); S([[0.0185,0.0010],[0.0215,-0.0012],[0.0250,-0.0029],[0.0290,-0.0039],[0.0330,-0.0041],[0.0370,-0.0034],[0.0405,-0.0019]],2.8,SHADE,0.17); S([[0.0262,-0.0598],[0.0270,-0.0640],[0.0266,-0.0680]],3.6,SHADE,0.09);
        const N=9, up=[], dn=[], cr=[]; for(let k=0;k<=N;k++){ const u=k/N, a=K.lidP(u,true), d=K.lidP(u,false); up.push(P(a[0]*s,a[1]+0.0002,a[2])); dn.push(P(d[0]*s,d[1]-0.0004,d[2])); cr.push(P((a[0]+0.0004)*s,a[1]+0.0044*Math.sin(PI*clamp(u*0.9+0.08,0,1))+0.0006,a[2])); }
        band(cr,3.0,[0.40,0.25,0.20],0.52); line(cr,0.9,[0.27,0.16,0.125],0.60); line(up,2.3,[0.075,0.048,0.04],0.95); line(up.slice(3),2.8,[0.065,0.042,0.036],0.85); line(dn,1.1,[0.24,0.14,0.115],0.60);
        for(let k=0;k<64;k++){ const u=r(), a=lerp(0.0128,0.0485,u), y=0.0266+0.0054*Math.sin(PI*Math.pow(u,0.82)*0.94)+(r()-0.5)*0.0056*(1-0.55*u), l=0.0056, q=P(a*s,y), q2=P((a+l*0.95)*s,y+l*(0.36-0.75*u)); line([q,q2],0.95,[0.155,0.105,0.080],0.44); } S([[0.0145,0.0272],[0.0300,0.0318],[0.0465,0.0288]],4.4,[0.155,0.105,0.080],0.36);
        { const p=P(0.0068*s,-0.0278); blot(p[0],p[1],3.4,1.9,[0.12,0.055,0.045],0.92,s*0.3); blot(p[0],p[1],2.5,1.4,[0.08,0.035,0.03],0.92,s*0.3); } L([[0.0148,-0.0170],[0.0178,-0.0225],[0.0160,-0.0285]],1.1,SHADE,0.48); }
      band([[-0.012,-0.0305],[0,-0.0315],[0.012,-0.0305]].map(q=>P(q[0],q[1])),2.6,SHADE,0.32); for(const [y,al] of [[0.0490,0.13],[0.0580,0.11]]) band([[-0.032,y-0.0012],[-0.010,y+0.0010],[0.012,y+0.0006],[0.032,y-0.0014]].map(q=>P(q[0],q[1])),1.7,SHADE,al);   /* (two soft lines on the forehead) */
      { const M=T.head.lips, my=a=>M.y+M.smile*Math.min(1.2,(a/M.w)*(a/M.w)), LC=[0.605,0.375,0.325], up=[], lo=[], mid=[]; for(let k=0;k<=12;k++){ const u=k/12*2-1, a=u*M.w*1.02, e=Math.pow(Math.max(0,1-u*u),0.7); up.push(P(a,my(a)+0.0070*e-0.0016*gs(u,0,0.16)*e)); lo.push(P(a,my(a)-0.0092*e)); mid.push(P(a,my(a))); }
        X.fillStyle=rgba(LC,0.80); X.beginPath(); up.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); lo.slice().reverse().forEach(p=>X.lineTo(p[0],p[1])); X.closePath(); X.fill(); { const p=P(0,M.y-0.0052); blot(p[0],p[1],14,3.0,[0.76,0.49,0.44],0.60); } line(mid,1.6,[0.24,0.095,0.085],0.88); for(const s of [-1,1]){ const p=P(M.w*1.03*s,M.y+0.0024); blot(p[0],p[1],2.8,2.2,[0.32,0.18,0.15],0.52); } band([[-0.012,-0.0650],[0,-0.0665],[0.012,-0.0650]].map(q=>P(q[0],q[1])),3.0,SHADE,0.32); }
      /* where the hair begins: the skin under it is painted as hair already, with strands that run back; at the edge they stand thin and uneven, fine hairs grow out of the skin before it */
      const hd=X.getImageData(K.who*512,0,256,256), d=hd.data, YY=[], GG=[], SG=[], LN=[]; for(let q=0;q<256;q++){ const t=(q+0.5-2.5)/251, m=t*2-1, th=PI*m*(0.40+0.60*m*m); YY.push(yOfT(t)); GG.push(Math.min(180,Math.abs(th)/D2R)); SG.push(th); LN.push(HLY(GG[q])); }
      for(let y=0;y<256;y++) for(let x=0;x<256;x++){ const over=YY[y]-LN[x]; if(over<-0.012) continue; const g=GG[x], sl=g<60?0:g<110?0.9:0.35, u=(x-128)*(x<128?-1:1)-sl*(128-y)*0.9, n=nz1(u/1.25,53)*0.62+nz1(u/3.1,54)*0.38, off=g>58&&g<135&&YY[y]<0.05&&YY[y]>-0.05?K.earOff(SG[x],YY[y]):1, q=sst(-0.0055,0.0070,over+0.0042*n)*off; if(q<=0.004) continue; const i=(y*256+x)*4, c=0.5+0.5*n; for(let k=0;k<3;k++) d[i+k]=lerp(d[i+k],lerp(HD[k],HC[k]*1.12,c)*255*lerp(0.95,0.62,sst(0,0.006,over)),q*0.97); } X.putImageData(hd,K.who*512,0);
      for(let k=0;k<460;k++){ const g=k<300?r()*75:75+r()*105, sd=r()<0.5?-1:1, th=g*D2R*sd, y=HLY(g)-0.0040*r()+0.002, p=at(th,y), l=4+6*r(); if(K.earOff(th,y)<0.5) continue; const dx=(g<50?0.10+g*0.006:0.85)*sd*l, dy=(g<50?-1:g<110?-0.45:-0.9)*l; line([p,[p[0]+dx*0.5+(r()-0.5)*1.0,p[1]+dy*0.55],[p[0]+dx+(r()-0.5)*1.6,p[1]+dy]],0.7,r()<0.3?HL2:HD,0.30); }
      /* a few loose hairs before the ears, drawn on the skin */ for(const sd of [-1,1]) for(let k=0;k<3;k++){ const g0=71+4*r(), y0=0.012-0.005*k, a=at(g0*D2R*sd,y0), b2=at((g0+1+2*r())*D2R*sd,y0-0.010), c=at((g0+1-2*r())*D2R*sd,y0-0.019-0.006*r()); line([a,b2,c],0.7,HD,0.15); } });
    rect(R.ear,rgb([0.665,0.470,0.368])); clip(R.ear,()=>{ const e=R.ear; blot(e[0]+e[2]*0.45,e[1]+e[3]*0.30,e[2]*0.24,e[3]*0.26,[0.42,0.23,0.18],0.65); blot(e[0]+e[2]*0.14,e[1]+e[3]*0.6,e[2]*0.20,e[3]*0.5,RED,0.32); blot(e[0]+e[2]*0.80,e[1]+e[3]*0.45,e[2]*0.22,e[3]*0.4,RED,0.28); X.fillStyle=rgb([0.69,0.50,0.40]); X.fillRect(e[0]+e[2]*0.93,e[1],e[2]*0.07,e[3]); X.fillStyle="rgb(214,206,190)"; X.beginPath(); X.arc(e[0]+e[2]*0.86,e[1]+e[3]*0.46,1.5,0,TAU); X.fill(); });
    eyePicture(X,b,R.eye,{ white:[0.83,0.80,0.76], iris:[0.260,0.165,0.105], ring:[0.085,0.050,0.035], inner:[0.40,0.25,0.14], rI:0.198, shade:0.58 });
    rect(R.arm,rgb([0.710,0.535,0.425])); clip(R.arm,()=>{ const q=R.arm; blot(q[0]+q[2]*0.5,q[1]+q[3]*0.6,q[2]*0.30,q[3]*0.8,[0.655,0.475,0.37],0.45); for(const e of [0,1]) blot(q[0]+q[2]*e,q[1]+q[3]*0.6,q[2]*0.18,q[3]*0.8,[0.79,0.62,0.515],0.40); const g=X.createLinearGradient(0,q[1]+q[3]*0.70,0,q[1]+q[3]); g.addColorStop(0,rgba(WR,0)); g.addColorStop(0.75,rgba(WR,1)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); }); noise(R.arm,0.022,1);
    rect(R.hand,rgb([0.710,0.525,0.415])); clip(R.hand,()=>{ const q=R.hand, at2=(s,t)=>[q[0]+q[2]*s,q[1]+q[3]*t]; for(const e of [0,1]) blot(q[0]+q[2]*e,q[1]+q[3]*0.4,q[2]*0.16,q[3]*0.6,[0.79,0.60,0.50],0.60); for(const t of [0.52,0.70,0.83]){ const p=at2(0.5,t); blot(p[0],p[1],q[2]*0.15,q[3]*0.040,[0.60,0.38,0.31],0.50); } for(const s of [0.42,0.52,0.60]) band([at2(s,0.10),at2(s+0.01,0.30),at2(s-0.01,0.48)],2.0,[0.58,0.42,0.35],0.18); { const p=at2(0.5,0.945); blot(p[0],p[1],q[2]*0.09,q[3]*0.05,[0.74,0.45,0.39],0.80); } const g=X.createLinearGradient(0,q[1],0,q[1]+q[3]*0.30); g.addColorStop(0,rgba(WR,1)); g.addColorStop(0.2,rgba(WR,1)); g.addColorStop(1,rgba(WR,0)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]*0.30); }); noise(R.hand,0.022,1);
    /* THE POLO SHIRT: red = the team's colour, green = grey added; a short button band, a pale line along the edge of the collar and the sleeves */
    rect(R.shirt,rgb(TEAM)); clip(R.shirt,()=>{ const S=K.shirtPx, seam=(pts,w,al)=>line(pts.map(p=>S(p[0],p[1],p[2])),w,[0,0,0],al*0.70), F=[1.365,1.330,1.300,1.270,1.245]; for(const e of [-0.0145,0.0145]) seam(F.map(y=>[e,y]),0.9,0.40); seam([[-0.0145,1.245],[0.0145,1.245]],1.0,0.45); seam([[-0.0145,1.252],[0.0145,1.252]],0.8,0.30); band(F.map(y=>S(-0.0185,y)),2.4,[0,0,0],0.24);
      for(const y of [1.342,1.302,1.264]){ const p=S(0,y); blot(p[0],p[1]+0.7,2.4,2.2,[0,0,0],0.50); X.fillStyle="rgb(30,170,0)"; X.beginPath(); X.arc(p[0],p[1],1.25,0,TAU); X.fill(); }
      for(const s of [-1,1]) seam([[0.050*s,1.385],[0.095*s,1.366],[0.140*s,1.344]],0.8,0.28); seam([[-0.14,1.318,1],[0,1.310,1],[0.14,1.318,1]],0.9,0.30); });
    for(const n of ["sleeveL","sleeveR"]){ const s=R[n]; rect(s,rgb(TEAM)); X.fillStyle="rgb(60,120,0)"; X.fillRect(s[0],s[1]+s[3]*0.875,s[2],1.6); X.fillStyle="rgba(0,0,0,0.30)"; X.fillRect(s[0],s[1]+s[3]*0.85,s[2],1); X.fillRect(s[0],s[1]+s[3]-1.4,s[2],1.4); }
    { const c=R.collar; rect(c,rgb(TEAM)); X.fillStyle="rgb(60,120,0)"; X.fillRect(c[0],c[1]+c[3]*0.84,c[2],1.6); X.fillStyle="rgba(0,0,0,0.25)"; X.fillRect(c[0],c[1],1.6,c[3]); X.fillRect(c[0]+c[2]-1.6,c[1],1.6,c[3]); }
    /* THE JEANS: dark blue denim, paler on the thigh and the knee, golden seams, pockets */
    const DN=[0.165,0.205,0.315]; for(const sd of [-1,1]){ const q=R[sd<0?"legL":"legR"]; rect(q,rgb(DN)); clip(q,()=>{ const L=(g,y)=>K.legPx(sd,g*D2R,y), seam=(pts,w,c,al)=>line(pts.map(p=>L(p[0],p[1])),w,c,al), rub=(g,y,rx,ry,al)=>{ const p=L(g,y); blot(p[0],p[1],rx,ry,[0.36,0.42,0.54],al); }, GO=[0.50,0.36,0.20], DK=[0.07,0.09,0.15];
        rub(4,0.68,20,40,0.46); rub(2,0.49,18,14,0.40); rub(178,0.86,24,14,0.24); rub(180,0.60,18,26,0.18); rub(0,0.25,14,30,0.16); seam([[90,1.0],[90,0.80],[90,0.50],[90,0.05]],1.4,DK,0.55); seam([[93,1.0],[93,0.80],[93,0.50],[93,0.05]],0.7,GO,0.30); seam([[-86,0.79],[-88,0.50],[-88,0.05]],1.2,DK,0.45);
        seam([[18,0.985],[36,0.945],[66,0.915],[90,0.910]],1.3,DK,0.80); seam([[18,0.980],[36,0.939],[66,0.909],[90,0.904]],0.7,GO,0.45); { const bx=[[128,0.935],[200,0.930],[200,0.835],[166,0.815],[130,0.840],[128,0.935]]; seam(bx,1.1,DK,0.55); seam(bx.map(p=>[p[0]+1.5,p[1]-0.004]),0.6,GO,0.32); } if(sd<0) seam([[-32,1.0],[-28,0.92],[-42,0.855]],1.0,DK,0.6); if(sd<0) seam([[-24,1.0],[-20,0.92],[-38,0.850]],0.7,GO,0.36);
        for(const y of [0.036,0.046]) seam([[-88,y],[0,y],[90,y],[180,y],[268,y]],0.7,y<0.04?DK:GO,0.42); }); noise(q,0.085,1); noise(q,0.030,2); }
    rect(R.belt,rgb([0.270,0.180,0.125])); X.fillStyle="rgba(255,230,200,0.12)"; X.fillRect(R.belt[0],R.belt[1]+3,R.belt[2],1); X.fillRect(R.belt[0],R.belt[1]+R.belt[3]-4,R.belt[2],1); noise(R.belt,0.09,1);
    { const q=R.shoe, x=k=>q[0]+q[2]*k, y=k=>q[1]+q[3]*k, yS=y(0.725), poly=(L,c,al)=>{ X.fillStyle=rgba(c,al); X.beginPath(); L.forEach((p,i)=>i?X.lineTo(x(p[0]),y(p[1])):X.moveTo(x(p[0]),y(p[1]))); X.closePath(); X.fill(); }; rect(q,rgb([0.520,0.525,0.545])); clip(q,()=>{ poly([[0,0.06],[0.15,0.10],[0.20,0.45],[0.15,0.73],[0,0.73]],[0.175,0.205,0.290],1); poly([[0.30,0.73],[0.46,0.22],[0.53,0.22],[0.40,0.73]],[0.175,0.205,0.290],0.92); blot(x(0.90),y(0.30),q[2]*0.12,q[3]*0.34,[0.64,0.645,0.66],0.70);
      line([[x(0.755),y(0)],[x(0.80),y(0.34)],[x(0.77),yS]],1.2,[0.27,0.28,0.31],0.75); poly([[0.44,0],[0.73,0],[0.73,0.20],[0.44,0.20]],[0.40,0.41,0.44],0.9); for(let k=0;k<5;k++) line([[x(0.47+0.052*k),y(0)],[x(0.465+0.052*k),y(0.19)]],1.9,[0.80,0.80,0.79],0.95);
      X.fillStyle=rgb([0.235,0.24,0.255]); X.fillRect(q[0],yS-0.6,q[2],1.4); X.fillStyle=rgb([0.760,0.755,0.735]); X.fillRect(q[0],yS+0.8,q[2],q[3]); X.fillStyle=rgb([0.55,0.55,0.54]); X.fillRect(q[0],yS+5.4,q[2],1.1); X.fillStyle=rgb([0.30,0.295,0.29]); X.fillRect(q[0],y(0.885),q[2],q[3]); }); noise(q,0.05,1); }
    /* THE HAIR: strands along the ways; the picture's fourth number says how much hair covers the place: at the hairline it begins in fine points, the tail ends in points */
    const strands=(q,n,lo,wid)=>{ rect(q,rgb(HC)); clip(q,()=>{ for(let k=0;k<n;k++){ const x=q[0]+q[2]*r(), t=r(), c=t<0.45?HD:t<0.82?mix3(HC,HL2,0.35+0.4*r()):HL2, w=wid*(0.6+r()), a=0.30+0.35*r(), dx=(r()-0.5)*4; line([[x,q[1]-2],[x+dx*0.5,q[1]+q[3]*0.5],[x+dx,q[1]+q[3]+2]],w,c,a); } }); };
    strands(R.hair,560,0,1.0); clip(R.hair,()=>{ const q=R.hair; for(let k=0;k<34;k++){ const x=q[0]+q[2]*(0.24+0.24*r()), dx=(r()-0.5)*3, l=q[3]*(0.35+0.55*r()); line([[x,q[1]+3],[x+dx*0.5,q[1]+3+l*0.5],[x+dx,q[1]+3+l]],0.8,[0.56,0.51,0.47],0.34); } });   /* (first grey hairs at the temples) */
    clip(R.hair,()=>{ const q=R.hair, g=X.createLinearGradient(0,q[1],0,q[1]+q[3]); g.addColorStop(0,rgba(HD,0.30)); g.addColorStop(0.12,rgba(HD,0)); g.addColorStop(0.80,rgba(HD,0)); g.addColorStop(1,rgba(HD,0.75)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); }); strands(R.tail,170,0,1.2); clip(R.tail,()=>{ const q=R.tail, g=X.createLinearGradient(0,q[1],0,q[1]+q[3]); g.addColorStop(0,rgba(HD,0.75)); g.addColorStop(0.18,rgba(HD,0)); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); });
    /* the tablet's cover: dark, a lens in the corner, an elastic band */
    { const q=R.tablet; rect(q,rgb([0.275,0.290,0.325])); clip(q,()=>{ const g=X.createLinearGradient(q[0],q[1],q[0]+q[2],q[1]+q[3]); g.addColorStop(0,"rgba(255,255,255,0.07)"); g.addColorStop(1,"rgba(0,0,0,0.10)"); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); X.fillStyle="rgb(12,13,16)"; X.beginPath(); X.arc(q[0]+q[2]*0.86,q[1]+q[3]*0.10,1.7,0,TAU); X.fill(); X.strokeStyle="rgba(255,255,255,0.10)"; X.lineWidth=1; X.strokeRect(q[0]+1.5,q[1]+1.5,q[2]-3,q[3]-3); }); noise(q,0.05,1); }
    /* the shell of a cup: matt dark grey, a pale thin ring, a rubber edge */
    { const q=R.cup, cx=q[0]+q[2]/2, cy=q[1]+q[3]/2, w=q[2]/2, disc=(k,c)=>{ X.fillStyle=c; X.beginPath(); X.arc(cx,cy,w*k,0,TAU); X.fill(); }; rect(q,rgb([0.125,0.128,0.140])); disc(0.93,rgb([0.235,0.240,0.255])); disc(0.80,rgb([0.42,0.43,0.45])); disc(0.745,rgb([0.180,0.185,0.200])); blot(cx-w*0.10,cy-w*0.30,w*0.55,w*0.36,[0.36,0.37,0.39],0.55); disc(0.20,rgb([0.27,0.275,0.29])); }
    rect(R.dark,rgb([0.135,0.138,0.150])); rect(R.light,rgb([0.86,0.86,0.86])); };

  /* how much hair covers a place of the hair's pictures (0..1), as a grain of points: called by k5 for each pixel (s across, t along) */
  T.cover={ hair:(s,t)=>sst(0,1,t/0.030+(0.16*nz1(s*37,71)+0.62*nz1(s*96,74))*(1-sst(0.010,0.050,t))), tail:(s,t)=>1-sst(0,1,(t-0.80)/0.20+0.75*nz1(s*46,72)*sst(0.55,0.8,t)) };

  /* ---------- 4. THE FOLDS OF THE CLOTH (see k3) ---------- */
  T.relief=(K,field,shine)=>{ const R=T.RC, r=rng(hash("boss-folds|"+seed)), jit=e=>(r()-0.5)*e, AR=0.130, S=R.shirt, MX=new Float32Array(S[2]), MY=new Float32Array(S[3]), fo=[], Y1=T.shirt.y0, YO=T.shirt.dome[0];
    for(let x=0;x<S[2];x++) MX[x]=phiOfM(clamp((x+0.5-2.5)/(S[2]-5),0,1)*2-1)*AR; for(let y=0;y<S[3];y++){ const t=clamp((y+0.5-2.5)/(S[3]-5),0,1); MY[y]=t>SHT?lerp(YO,Y1,(t-SHT)/(1-SHT)):YO+(1-t/SHT)*0.150; }
    const add=(L,w,A,p)=>fo.push([L.map(q=>[(q[0]+jit(4))*D2R*AR,q[1]+jit(0.008)]),w*(0.9+0.2*r()),A*(0.8+0.4*r()),p]);
    for(const s of [-1,1]){ add([[86*s,1.305],[68*s,1.280],[48*s,1.274]],0.0100,0.0026,1); add([[92*s,1.275],[78*s,1.246],[62*s,1.232]],0.0095,0.0028,1); add([[95*s,1.245],[84*s,1.214],[70*s,1.198]],0.0090,0.0022,1); add([[50*s,1.170],[62*s,1.125],[84*s,1.090]],0.0120,0.0024,2); add([[28*s,1.165],[36*s,1.112],[52*s,1.062]],0.0130,0.0024,2); add([[72*s,1.110],[94*s,1.098],[120*s,1.106]],0.0090,0.0024,0); add([[66*s,1.078],[92*s,1.070],[124*s,1.080]],0.0085,0.0022,0);
      add([[104*s,1.140],[130*s,1.118],[160*s,1.126]],0.0100,0.0022,0); add([[108*s,1.100],[140*s,1.084],[174*s,1.092]],0.0095,0.0020,0); add([[106*s,1.262],[128*s,1.226],[152*s,1.196]],0.0110,0.0024,1); }
    for(let k=0;k<13;k++){ const g=-180+360*(k+0.8*r())/13, l=0.045+0.060*r(); add([[g,1.018],[g+jit(7),1.018+l*0.5],[g+jit(18),1.018+l]],0.0092+0.004*r(),0.0010,1); }
    field("shirt",MX,MY,fo,TAU*AR,(h,W,H,fill)=>{ const S2=K.shirtPx, Y=[1.365,1.335,1.305,1.275,1.246]; fill(Y.map(y=>S2(-0.0140,y)).concat(Y.slice().reverse().map(y=>S2(0.0140,y))),0.0013); });
    for(const n of ["sleeveL","sleeveR"]){ const s=R[n], UX=0.29, VY=T.slv.len+0.075, X1=new Float32Array(s[2]), Yy=new Float32Array(s[3]), f2=[], ad=(L,w,A,p)=>f2.push([L.map(q=>[q[0]*UX+jit(0.005),-q[1]*VY+jit(0.004)]),w,A*(0.8+0.4*r()),p]); for(let x=0;x<s[2];x++) X1[x]=(x+0.5-2.5)/(s[2]-5)*UX; for(let y=0;y<s[3];y++) Yy[y]=-(y+0.5-2.5)/(s[3]-5)*VY;
      ad([[0.80,0.46],[0.94,0.43],[1.10,0.36]],0.0100,0.0026,1); ad([[0.80,0.60],[0.96,0.60],[1.13,0.55]],0.0095,0.0030,1); ad([[0.82,0.74],[0.96,0.76],[1.10,0.75]],0.0085,0.0022,1); ad([[0.71,0.50],[0.58,0.44],[0.44,0.36]],0.0100,0.0024,1); ad([[0.71,0.64],[0.56,0.63],[0.40,0.58]],0.0095,0.0028,1); ad([[0.71,0.78],[0.58,0.80],[0.46,0.78]],0.0085,0.0018,1); ad([[0.14,0.60],[0.26,0.68],[0.38,0.64]],0.0090,0.0020,0);
      field(n,X1,Yy,f2,UX,(h,W,H)=>{ for(let y=0;y<H;y++){ const v=-Yy[y]/VY, k=0.0010*sst(0.845,0.860,v); for(let x=0;x<W;x++) h[y*W+x]+=k; } }); }
    for(const sd of [-1,1]){ const n=sd<0?"legL":"legR", s=R[n], RL=0.068, X1=new Float32Array(s[2]), Yy=new Float32Array(s[3]), f2=[], P=T.pants, ad=(L,w,A,p)=>f2.push([L.map(q=>[(q[0]+90+jit(8))*D2R*RL,q[1]+jit(0.010)]),w*(0.9+0.25*r()),A*(0.75+0.5*r()),p||0]); for(let x=0;x<s[2];x++) X1[x]=clamp((x+0.5-2.5)/(s[2]-5),0,1)*TAU*RL; for(let y=0;y<s[3];y++) Yy[y]=P.top-(y+0.5-2.5)/(s[3]-5)*(P.top-P.hem);
      ad([[-60,0.835],[-22,0.856],[26,0.900]],0.0120,0.0028,1); ad([[-60,0.806],[-26,0.816],[14,0.846]],0.0110,0.0026,1); ad([[-58,0.776],[-30,0.772],[0,0.786]],0.0100,0.0018,1); ad([[120,0.512],[180,0.500],[240,0.514]],0.0085,0.0034); ad([[112,0.486],[180,0.473],[246,0.488]],0.0080,0.0038); ad([[124,0.456],[184,0.444],[238,0.458]],0.0080,0.0030); ad([[68,0.474],[94,0.484],[122,0.500]],0.0085,0.0020,1); ad([[-52,0.474],[-28,0.486],[-8,0.498]],0.0080,0.0018,1); ad([[150,0.800],[180,0.786],[214,0.800]],0.0100,0.0020);
      for(let k=0;k<11;k++){ const g=-90+360*(k+r())/11, y=0.044+0.120*Math.pow(r(),1.2), w=44+36*r(), t=(r()-0.5)*0.045; ad([[g-w,y+t+0.010],[g,y],[g+w,y-t+0.008]],0.0095+0.004*r(),0.0027+0.0013*r()); } field(n,X1,Yy,f2,0,null); }
    for(const [a,y,rx,ry,al] of [[0,0.052,0.034,0.014,0.32],[0,0.000,0.0040,0.017,0.28],[0,-0.0190,0.0058,0.0052,0.28],[0.048,-0.004,0.022,0.012,0.28],[-0.048,-0.004,0.022,0.012,0.28],[0,-0.0570,0.014,0.0036,0.50],[0,-0.084,0.010,0.006,0.16]]){ const p=K.headPx(a,y); shine("head",p[0],p[1],rx*1300,ry*1100,al); }
    { const q=R.arm; shine("arm",q[0]+q[2]*0.3,q[1]+q[3]*0.6,24,30,0.28); const g=R.hand; shine("hand",g[0]+g[2]*0.5,g[1]+g[3]*0.5,30,14,0.28); } };

  /* ---------- 5. HOW SHE STANDS AND WHAT SHE DOES (k6 reads these numbers) ---------- */
  T.pose={ leg:-1, hipOut:0.026, hipTilt:0.075, chestTilt:0.055, lean:-0.022, turn:-0.06, feet:[[-0.086,-0.020,0.14],[0.108,0.030,0.24]], ankle:0.088, knee:0.34, breath:3.9, legEvery:[6,12], blink:[2.8,5.4], look:{ rider:0.66, lady:0.20, other:0.07, bike:0.07 }, bikeAt:[0.4,0.75,0.6], nodEvery:[3,8], nod:0.070, tilt:0.09, headFollow:0.60, armsEvery:[7,15], arms:0.022, smile:0.6 };
  return T;
}

/* ======================================================================================================================== */
/* k5: what both people share after they are built: the shade of the hollows and the light of the sky baked into the vertices, the painting tools and the relief of the cloth, the three.js mesh, the worker, the material, the TV crew's lamp (40 % of the reporter's). */
const now0=()=>typeof performance!=="undefined"?performance.now():0;

/* ---------------- the brushes for the picture (each person paints in his own 512 x 512 pixels) ---------------- */
/* the grain of skin and cloth: each pixel (or block of sw x sz) a little toward black or white, by a seeded hash */
function grain(d,w,h,sw,sz,amp,seed){ const m=amp/32767.5; for(let y=0,i=0;y<h;y++){ const by=Math.imul(((y/sz)|0)+7,0x85EBCA77)^seed; for(let x=0,n=0,b=0,a=1;x<w;x++,i+=4){ if(n--===0){ n=sw-1; let k=(Math.imul(++b,0x9E3779B1)^by)>>>0; k=Math.imul(k^(k>>>16),0x7feb352d); k=Math.imul(k^(k>>>15),0x846ca68b); k=(k^(k>>>16))>>>0; a=1-amp+(k&0xffff)*m; } d[i]*=a; d[i+1]*=a; d[i+2]*=a; } } }
function brushes(X,who,seed){ const r=rng(hash("grain|"+who+"|"+seed)), ox=who*512;
  const rect=(q,c)=>{ X.fillStyle=c; X.fillRect(q[0],q[1],q[2],q[3]); };
  /* a fine grain; size = the height of a grain in points of the picture, wide = its width (if it is another) */ const noise=(q,amp,size,wide)=>{ const w=q[2]|0, h=q[3]|0, D=X.getImageData(ox+q[0],q[1],w,h); grain(D.data,w,h,Math.max(1,(wide||size)|0),Math.max(1,size|0),amp,(r()*4294967296)|0); X.putImageData(D,ox+q[0],q[1]); };
  const clip=(q,f)=>{ X.save(); X.beginPath(); X.rect(q[0],q[1],q[2],q[3]); X.clip(); f(); X.restore(); };
  const blot=(x,y,rx,ry,c,a,rot)=>{ X.save(); X.translate(x,y); if(rot) X.rotate(rot); X.scale(Math.max(0.01,rx),Math.max(0.01,ry)); const g=X.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,rgba(c,a)); g.addColorStop(0.55,rgba(c,a*0.42)); g.addColorStop(1,rgba(c,0)); X.fillStyle=g; X.beginPath(); X.arc(0,0,1,0,TAU); X.fill(); X.restore(); };
  const line=(pts,w,c,al)=>{ X.strokeStyle=rgba(c,al); X.lineWidth=w; X.lineCap="round"; X.lineJoin="round"; X.beginPath(); for(let i=0;i<pts.length;i++) i?X.lineTo(pts[i][0],pts[i][1]):X.moveTo(pts[i][0],pts[i][1]); X.stroke(); };
  /* a soft band along a line: a few strokes over each other, wide and faint to narrow and full */
  const band=(pts,w,c,al)=>{ for(let k=0;k<4;k++) line(pts,w*(1-k*0.22),c,al*0.30); };
  return {rect,noise,clip,blot,line,band}; }
/* the picture of an eye: the white (never white: pink corners, the shade of the upper lid), the iris with its dark ring, the pupil, the light of a lamp in it */
function eyePicture(X,b,q,o){ b.rect(q,rgb(o.white)); b.clip(q,()=>{ const cx=q[0]+q[2]/2, cy=q[1]+q[3]/2, w=q[2], R=o.rI*w, disc=(r,c)=>{ X.fillStyle=c; X.beginPath(); X.arc(cx,cy,r,0,TAU); X.fill(); };
  for(const s of [-1,1]) b.blot(cx+s*w*0.38,cy,w*0.18,w*0.26,[0.62,0.36,0.31],0.60); disc(R*1.06,rgba(o.ring,0.55)); disc(R,rgb(o.ring)); { const g=X.createRadialGradient(cx,cy,0,cx,cy,R*0.92); g.addColorStop(0,rgb(o.inner)); g.addColorStop(0.55,rgb(mix3(o.inner,o.iris,0.6))); g.addColorStop(0.85,rgb(o.iris)); g.addColorStop(1,rgba(o.ring,0.9)); disc(R*0.92,g); }
  disc(R*0.44,"rgb(12,9,8)"); { const g=X.createLinearGradient(0,cy-w*0.30,0,cy+w*0.10); g.addColorStop(0,"rgba(34,20,16,"+o.shade+")"); g.addColorStop(0.45,"rgba(34,20,16,"+o.shade*0.72+")"); g.addColorStop(1,"rgba(34,20,16,0)"); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]); }
  b.blot(cx-R*0.36,cy-R*0.40,R*0.42,R*0.36,[1,1,1],0.95); b.blot(cx+R*0.30,cy+R*0.42,R*0.45,R*0.30,o.inner,0.35); }); }

/* ---------------- THE RELIEF OF THE CLOTH: a fold is a ridge with a soft side and a steep one and a hollow beside it; all of them together are heights, kept in the picture's fourth number (0.5 = flat, 12 mm from 0 to 1). The shader bends the light with them; here the hollows only grow a little darker ---------------- */
const PROF=[[3.6,0.52],[1.9,0.40]].map(([a,b])=>Float32Array.from({length:513},(_,i)=>{ const z=(i-256)/64; return (z>0?Math.exp(-z*z):Math.exp(-z*z*a))-b*Math.exp(-(z+1.05)*(z+1.05)*2.8); }));   /* (the shape of a fold across, in half widths: -4 .. 4) */
/* (the loops over the pixels stand by themselves: small functions, so the machine makes them fast at once) */
/* one row of a net of random heights, made round over the pixels of a row: A, B = the net's rows above and below */
function netRow(h,o,W,A,B,ix,i0,ux,vv){ for(let x=0;x<W;x++,o++){ const i=ix[x]-i0, u=ux[x], a0=A[i]+(A[i+1]-A[i])*u, b0=B[i]+(B[i+1]-B[i])*u; h[o]+=a0+(b0-a0)*vv; } }
/* one straight piece of a fold: every pixel it can reach keeps the nearest place of the line (k + how far along; the sign = the side) */
function foldNear(BD,BT,MX,MY,W,k,ax,ay,ex,ey,sh,far,xa,xb,ya,yb){ const il=1/(ex*ex+ey*ey||1e-12); for(let y=ya;y<yb;y++){ const ry=MY[y]-ay; for(let x=xa,o=y*W+xa;x<xb;x++,o++){ const rx=MX[x]-sh-ax; let u=(rx*ex+ry*ey)*il; u=u<0?0:u>1?1:u; const dx=rx-ex*u, dy=ry-ey*u, dd=dx*dx+dy*dy; if(dd<far&&dd<BD[o]){ BD[o]=dd; BT[o]=(ex*ry-ey*rx)*ex>=0?k+u+0.001:-(k+u)-0.001; } } } }
/* ... and the fold itself: its height there by the profile across it */
function foldPut(h,BD,BT,EN,WI,PR,W,xa,xb,ya,yb){ for(let y=ya;y<yb;y++) for(let x=xa,o=y*W+xa;x<xb;x++,o++){ if(BD[o]>1e8) continue; const t=BT[o], e=((t<0?-t:t)*4+0.5)|0, z=((t<0?-1:1)*Math.sqrt(BD[o])*WI[e]+256.5)|0; BD[o]=1e9; h[o]+=EN[e]*PR[z<0?0:z>512?512:z]; } }
/* the heights into the picture's fourth number; the hollows (lower than what is round them: bl) a little darker, the ridges a little lighter */
function heightRow(d,i,h,bl,k,W){ for(let x=0;x<W;x++,k++,i+=4){ const v=(bl[k]-h[k])/0.0011, q=1-0.16*(v<0?0:v>1?1:v)+0.030*(v>0?0:v<-1?1:-v), z=0.5+h[k]/0.012; d[i]=d[i]*q; d[i+1]=d[i+1]*q; d[i+2]=d[i+2]*q; d[i+3]=Math.round(255*(z<0?0:z>1?1:z)); } }
/* how much of a pixel lies inside an outline (four samples) */
function inside4(pts,x,y){ let c=0; for(let q=0;q<4;q++){ const X=x+0.25+0.5*(q&1), Y=y+0.25+0.5*(q>>1); let inn=false; for(let i=0,j=pts.length-1;i<pts.length;j=i++){ const a=pts[i], b=pts[j]; if((a[1]>Y)!==(b[1]>Y)&&X<(b[0]-a[0])*(Y-a[1])/(b[1]-a[1])+a[0]) inn=!inn; } if(inn) c+=0.25; } return c; }
function reliefTools(d,who,T,seed){ const rs=rng(hash("folds|"+who+"|"+seed)), RC=T.RC, ox=who*512;
  const field=(name,MX,MY,folds,per,ext,calm)=>{ const rc=RC[name], W=rc[2], H=rc[3], h=new Float32Array(W*H), N=8, k0=calm==null?1:calm;
    /* the soft unevenness of cloth on a body: two nets of random heights */ for(const [cell,amp] of [[0.047,0.00055],[0.020,0.00022]]){ const nx=per?Math.max(1,Math.round(per/cell)):0, cx=nx?per/nx:cell, id=(rs()*9999)|0, ix=new Int32Array(W), ux=new Float32Array(W); for(let x=0;x<W;x++){ const a=MX[x]/cx, i=Math.floor(a), u=a-i; ix[x]=i; ux[x]=u*u*(3-2*u); }
      const i0=ix[0], n=ix[W-1]-i0+2, row=j=>{ const A=new Float32Array(n); for(let i=0;i<n;i++){ let p=i0+i; if(nx) p=((p%nx)+nx)%nx; let z=Math.imul(p+id,0x9E3779B1)^Math.imul(j+31,0x85EBCA77); z^=z>>>15; z=Math.imul(z,0x2C1B3C6D); A[i]=k0*amp*(((z^(z>>>12))>>>0)/2147483648-1); } return A; }; let ja=1e9, A=null, B=null;
      for(let y=0,o=0;y<H;y++){ const b=MY[y]/cell, j=Math.floor(b), v=b-j, vv=v*v*(3-2*v); if(j!==ja){ A=row(j); B=row(j+1); ja=j; } netRow(h,o,W,A,B,ix,i0,ux,vv); o+=W; } }
    /* the folds: bent lines with a rounded ridge and a small hollow on its far side; each pixel takes the nearest place of the line (piece by piece, only where a piece can reach) */
    const X0=new Float64Array(N+1), Y0=new Float64Array(N+1), EN=new Float64Array(N*4+1), WI=new Float64Array(N*4+1), BD=new Float32Array(W*H).fill(1e9), BT=new Float32Array(W*H), up=MY[H-1]>MY[0], NY=up?MY:MY.map(v=>-v), first=(M,n,v)=>{ let a=0, b=n; while(a<b){ const c=(a+b)>>1; if(M[c]<v) a=c+1; else b=c; } return a; };
    for(const [pts,w,A,pull] of folds){ const a=pts[0], m=pts[1], b=pts[2], c0=2*m[0]-(a[0]+b[0])/2, c1=2*m[1]-(a[1]+b[1])/2, wb=(rs()-0.5)*0.7*w, wq=1.5+rs()*1.5, wp=rs()*TAU, mg=w*2.6, far=mg*mg, long=per>0.5, PR=PROF[pull===2?1:0]; let ly=1e9, hy=-1e9, lx=1e9, hx=-1e9;
      for(let k=0;k<=N;k++){ const t=k/N, q=1-t; X0[k]=q*q*a[0]+2*q*t*c0+t*t*b[0]; Y0[k]=q*q*a[1]+2*q*t*c1+t*t*b[1]+wb*Math.sin(wp+t*wq*TAU); lx=Math.min(lx,X0[k]); hx=Math.max(hx,X0[k]); ly=Math.min(ly,Y0[k]); hy=Math.max(hy,Y0[k]); }
      for(let k=0;k<=N*4;k++){ const t=k/(N*4); EN[k]=A*(pull===1?sst(0,long?0.42:0.12,t)*(1-sst(long?0.42:0.30,1,t)):pull===2?sst(0,0.42,t)*(1-sst(0.50,1,t)):Math.pow(Math.sin(PI*t),1.1)); WI[k]=64/(w*(pull===1?0.75+0.9*t:pull===2?1.25-0.45*t:0.8+0.35*Math.sin(PI*t))); }
      const rowsOf=(l,h2)=>up?[first(NY,H,l),first(NY,H,h2)]:[first(NY,H,-h2),first(NY,H,-l)];
      for(let q=per?-1:0;q<=(per?1:0);q++){ const sh=q*per; if(hx+mg+sh<MX[0]||lx-mg+sh>MX[W-1]) continue;
        for(let k=0;k<N;k++){ const ax=X0[k], ay=Y0[k], ex=X0[k+1]-ax, ey=Y0[k+1]-ay, xa=first(MX,W,Math.min(ax,ax+ex)-mg+sh), xb=first(MX,W,Math.max(ax,ax+ex)+mg+sh), [ya,yb]=rowsOf(Math.min(ay,ay+ey)-mg,Math.max(ay,ay+ey)+mg); foldNear(BD,BT,MX,MY,W,k,ax,ay,ex,ey,sh,far,xa,xb,ya,yb); }
        const xa=first(MX,W,lx-mg+sh), xb=first(MX,W,hx+mg+sh), [ya,yb]=rowsOf(ly-mg,hy+mg); foldPut(h,BD,BT,EN,WI,PR,W,xa,xb,ya,yb); } }
    /* a raised piece of cloth sewn on (button band, pocket): its outline in his pixels, how high it lies */ const fill=(pts,A)=>{ let y0=H,y1=0,x0=W,x1=0; for(const p of pts){ x0=Math.min(x0,p[0]-rc[0]); x1=Math.max(x1,p[0]-rc[0]); y0=Math.min(y0,p[1]-rc[1]); y1=Math.max(y1,p[1]-rc[1]); } for(let y=Math.max(0,Math.floor(y0)-1);y<=Math.min(H-1,Math.ceil(y1)+1);y++) for(let x=Math.max(0,Math.floor(x0)-1);x<=Math.min(W-1,Math.ceil(x1)+1);x++){ const c=inside4(pts,x+rc[0],y+rc[1]); if(c) h[y*W+x]=h[y*W+x]*(1-0.5*c)+A*c; } };
    if(ext) ext(h,W,H,fill);
    /* the hollows: lower than what is round them */ const R=5, n=2*R+1, bl=new Float32Array(W*H), t=new Float32Array(W*H), xi=new Int32Array(W+2*R+1), yi=new Int32Array(H+2*R+1); for(let x=-R;x<=W+R;x++) xi[x+R]=per?((x%W)+W)%W:clamp(x,0,W-1); for(let y=-R;y<=H+R;y++) yi[y+R]=clamp(y,0,H-1)*W;
    for(let y=0;y<H;y++){ const o=y*W; let q=0; for(let x=0;x<n;x++) q+=h[o+xi[x]]; for(let x=0;x<W;x++){ t[o+x]=q/n; q+=h[o+xi[x+n]]-h[o+xi[x]]; } } for(let x=0;x<W;x++){ let q=0; for(let y=0;y<n;y++) q+=t[yi[y]+x]; for(let y=0;y<H;y++){ bl[y*W+x]=q/n; q+=t[yi[y+n]+x]-t[yi[y]+x]; } }
    for(let y=0;y<H;y++) heightRow(d,((rc[1]+y)*AW+ox+rc[0])*4,h,bl,y*W,W); };
  /* on skin the fourth number says how matt it is (1 = matt): spots that shine, everywhere a little uneven */
  const skins=["head","arm","hand","ear"]; for(const n of skins){ const q=RC[n]; if(!q) continue; for(let y=q[1];y<q[1]+q[3];y++) for(let x=ox+q[0];x<ox+q[0]+q[2];x++) d[(y*AW+x)*4+3]=Math.round(255*(1-0.10*rs())); }
  const shine=(name,cx,cy,rx,ry,am)=>{ const q=RC[name], x0=Math.max(q[0],Math.floor(cx-rx)), x1=Math.min(q[0]+q[2]-1,Math.ceil(cx+rx)), y0=Math.max(q[1],Math.floor(cy-ry)), y1=Math.min(q[1]+q[3]-1,Math.ceil(cy+ry)); for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const u=(x-cx)/rx, v=(y-cy)/ry, k=1-u*u-v*v; if(k>0){ const i=(y*AW+ox+x)*4+3; d[i]=Math.max(8,d[i]-255*0.95*am*k*k); } } };
  /* on hair it says how much of the place the hair covers */
  const cover=(name,fn)=>{ const q=RC[name]; for(let y=0;y<q[3];y++) for(let x=0;x<q[2];x++) d[((q[1]+y)*AW+ox+q[0]+x)*4+3]=Math.round(255*clamp(fn(clamp((x+0.5-2.5)/(q[2]-5),0,1),clamp((y+0.5-2.5)/(q[3]-5),0,1)),0,1)); };
  return {field,shine,cover}; }

/* the shade under the jaw, painted into the skin: strongest just behind the edge of the jaw, thinner down the neck (T.head.jawShade: how strong) */
function jawShade(K,X,who){ const s=K.T.head.jawShade, q=K.T.RC.head; if(!s) return; const y0=Math.floor(q[3]*0.44), W=q[2], h=q[3]-y0, im=X.getImageData(who*512+q[0],q[1]+y0,W,h), d=im.data; for(let x=0;x<W;x++){ const m=clamp((x+0.5-2.5)/(W-5),0,1)*2-1, th=PI*m*(0.40+0.60*m*m), a=Math.abs(th), e=K.jawY(th), f=s*(1-sst(1.45,2.2,a)); if(f<=0) continue;
    for(let y=0;y<h;y++){ const v=e-yOfT(clamp((y+y0+0.5-2.5)/(q[3]-5),0,1)); if(v<-0.008) continue; const k=f*sst(-0.007,0.012,v)*(1-0.84*sst(0.022,0.095,v)), i=(y*W+x)*4; d[i]*=1-0.35*k; d[i+1]*=1-0.44*k; d[i+2]*=1-0.48*k; } } X.putImageData(im,who*512+q[0],q[1]+y0); }

/* ---------------- THE SHADE OF THE HOLLOWS, baked once into the colour: the shapes as one distance, sampled out along each normal ---------------- */
function hollows(G,K,v0,v1){ const near=K.near.map(e=>e[1]), HD=K.HD, yH=K.T.J.neck[1]-0.09, m=near.length, amt=K.T.shade||{}, A0={1:0.36,2:0.30,4:0.40,5:0.42,6:0.46,7:0.46,8:0.46,9:0.52,10:0.50,11:0.46,12:0.46,13:0.30,14:0.40,15:0.42};
  const P=G.P, N=G.N, C=G.C, stp=[0.006,0.012,0.022,0.036,0.055], wt=[1,0.5,0.25,0.125,0.0625], NR=new Int32Array(m+1);
  /* (the shapes near a point: only these can shade it, so only these are asked along its normal) */ const F0=(a,y,f)=>{ let d=9, n=0; for(let k=0;k<m;k++){ const e=near[k](a,y,f); if(e<d) d=e; if(e<0.16) NR[n++]=k; } if(y>yH-0.06){ const e=HD(a,y,f); if(y>yH&&e<d) d=e; if(e<0.16) NR[n++]=m; } nr=n; return d; }, F1=(a,y,f)=>{ let d=9; for(let q=0;q<nr;q++){ const k=NR[q]; if(k===m){ if(y>yH){ const e=HD(a,y,f); if(e<d) d=e; } } else { const e=near[k](a,y,f); if(e<d) d=e; } } return d; }; let nr=0;
  for(let i=v0;i<v1;i++){ const t=G.tag[i], am=amt[t]!=null?amt[t]:A0[t]; if(!am) continue; const li=G.lit.get(i), f=li?li[0][2]:P[i*3], y=li?li[0][1]:P[i*3+1], a=li?li[0][0]:P[i*3+2], nf=li?li[1][2]:N[i*3], ny=li?li[1][1]:N[i*3+1], na=li?li[1][0]:N[i*3+2], b=Math.min(0,F0(a,y,f)), far=F1(a+na*0.055,y+ny*0.055,f+nf*0.055)-b; if(far>=0.0545) continue;   /* (free all round: no shade) */
    let occ=wt[4]*clamp((0.055-far)/0.055,0,1); for(let k=3;k>=0;k--){ const h=stp[k], e=h-F1(a+na*h,y+ny*h,f+nf*h)+b; if(e<-0.002) break; if(e>0) occ+=wt[k]*Math.min(1,e/h); }   /* (from far to near: where one place is free, the nearer ones are free too) */
    const ao=clamp(1-am*occ/1.9375,0.20,1); if(G.S[i*4+2]>0.5){ C[i*3]*=Math.pow(ao,0.78); C[i*3+1]*=Math.pow(ao,1.06); C[i*3+2]*=Math.pow(ao,1.12); } else { C[i*3]*=ao; C[i*3+1]*=ao; C[i*3+2]*=ao; } } }   /* (skin goes red, not grey, in its own shade) */

/* ---------------- WHERE THE LIGHT REACHES THEM. The Fire TV draws no shadows, so they are worked out here, once: from 13 sides of the sky the figure is drawn into two small maps of heights (the whole of it, and the head finer); then every point
   knows from which sides it is seen, kept as one number and one direction (seen from the side d = w + xyz.d): whatever light a track has, the cap shades the eyes, the chin the neck, the arms the belly ---------------- */
const SKY=(()=>{ const D=[]; for(const [el,n,o0] of [[21,6,0.15],[49,5,0.5],[78,2,0.2]]) for(let k=0;k<n;k++){ const e=el*D2R, z=o0+k/n*TAU; D.push([Math.cos(e)*Math.cos(z),Math.sin(e),Math.cos(e)*Math.sin(z)]); } return D; })();
/* one triangle into a map of heights: the highest one stays (corners in cells: x, y; h = how far toward the light) */
function heights(m,S,ax,ay,ah,bx,by,bh,cx,cy,ch){ const ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax); if(ar<1e-7) return; const x0=Math.max(1,Math.ceil(ax<bx?(ax<cx?ax:cx):(bx<cx?bx:cx))), x1=Math.min(S-2,Math.floor(ax>bx?(ax>cx?ax:cx):(bx>cx?bx:cx))), y0=Math.max(1,Math.ceil(ay<by?(ay<cy?ay:cy):(by<cy?by:cy))), y1=Math.min(S-2,Math.floor(ay>by?(ay>cy?ay:cy):(by>cy?by:cy))); if(x0>x1||y0>y1) return; const ia=1/ar;
  for(let y=y0;y<=y1;y++){ let e=y*S+x0; for(let x=x0;x<=x1;x++,e++){ const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))*ia, w=((bx-ax)*(y-ay)-(by-ay)*(x-ax))*ia; if(u<-0.002||w<-0.002||u+w>1.002) continue; const h=ah+(bh-ah)*u+(ch-ah)*w; if(h>m[e]) m[e]=h; } } }
/* how much of a place is seen: 3 x 3 cells, the outer ones by their share (a soft edge) */
function seenAt(m,S,fi,fj,h){ let i=Math.floor(fi), j=Math.floor(fj); const a=fi-i, b=fj-j; if(i<2||j<2||i>S-4||j>S-4) return 1; const e=(j-1)*S+i-1; let s=0, r=e; const a1=1-a;
  s+=(1-b)*((m[r]<=h?a1:0)+(m[r+1]<=h?1:0)+(m[r+2]<=h?1:0)+(m[r+3]<=h?a:0)); r+=S; s+=(m[r]<=h?a1:0)+(m[r+1]<=h?1:0)+(m[r+2]<=h?1:0)+(m[r+3]<=h?a:0); r+=S; s+=(m[r]<=h?a1:0)+(m[r+1]<=h?1:0)+(m[r+2]<=h?1:0)+(m[r+3]<=h?a:0); r+=S; s+=b*((m[r]<=h?a1:0)+(m[r+1]<=h?1:0)+(m[r+2]<=h?1:0)+(m[r+3]<=h?a:0)); return s/9; }
/* (again small functions for the long loops: they are fast from the first person on) every point as the light sees it: across (A1, A2, in cells) and toward the light (A3) */
function asSeen(P,nV,cB,d,u0,u2,w0,w1,w2,CB,mid,A1,A2,A3){ const dx=d[0], dy=d[1], dz=d[2]; for(let v=0;v<nV;v++){ const x=P[v*3], y=P[v*3+1]-cB, z=P[v*3+2]; A1[v]=(x*u0+z*u2)/CB+mid; A2[v]=(x*w0+y*w1+z*w2)/CB+mid; A3[v]=x*dx+y*dy+z*dz; } }
function mapBody(m,S,T,A1,A2,A3){ for(let k=0;k<T.length;k+=3){ const a=T[k], b=T[k+1], c=T[k+2]; heights(m,S,A1[a],A2[a],A3[a],A1[b],A2[b],A3[b],A1[c],A2[c],A3[c]); } }
/* (from the map of the body to that of the head: the cells are smaller, the middle is another one) */
function mapHead(m,S,T,hd,A1,A2,A3,kc,o1,o2,oh){ for(let k=0,t=0;k<T.length;k+=3,t++) if(hd[t]){ const a=T[k], b=T[k+1], c=T[k+2]; heights(m,S,A1[a]*kc+o1,A2[a]*kc+o2,A3[a]+oh,A1[b]*kc+o1,A2[b]*kc+o2,A3[b]+oh,A1[c]*kc+o1,A2[c]*kc+o2,A3[c]+oh); } }
/* the best number and direction for one point (the sides it faces count most): M = the sums of the least squares, solved in place */
function fitSky(vis,O,M,v,nQ,n0,n1,n2){ M.fill(0); for(let q=0;q<nQ;q++){ const y=vis[v*nQ+q]; if(y<0) continue; const d=SKY[q], a=d[0], b=d[1], c=d[2], k=0.12+Math.max(0,a*n0+b*n1+c*n2); M[0]+=k*a*a; M[1]+=k*a*b; M[2]+=k*a*c; M[3]+=k*a; M[4]+=k*a*y; M[6]+=k*b*b; M[7]+=k*b*c; M[8]+=k*b; M[9]+=k*b*y; M[12]+=k*c*c; M[13]+=k*c; M[14]+=k*c*y; M[18]+=k; M[19]+=k*y; }
  M[5]=M[1]; M[10]=M[2]; M[11]=M[7]; M[15]=M[3]; M[16]=M[8]; M[17]=M[13]; M[0]+=0.12; M[6]+=0.12; M[12]+=0.12; for(let i=0;i<4;i++){ const p=M[i*5+i]||1e-9; for(let j=i;j<5;j++) M[i*5+j]/=p; for(let k=0;k<4;k++) if(k!==i){ const f=M[k*5+i]; for(let j=i;j<5;j++) M[k*5+j]-=f*M[i*5+j]; } } for(let i=0;i<4;i++) O[v*4+i]=M[i*5+4]; }
/* one step of smoothing over the skin: each point halfway to its neighbours (sk: only these, if it is given) */
function calmStep(A,S,Z,E,m,sk){ S.fill(0); Z.fill(0); for(let k=0;k<E.length;k+=2){ const a=E[k], b=E[k+1], x=a*4, y=b*4; S[x]+=A[y]; S[x+1]+=A[y+1]; S[x+2]+=A[y+2]; S[x+3]+=A[y+3]; S[y]+=A[x]; S[y+1]+=A[x+1]; S[y+2]+=A[x+2]; S[y+3]+=A[x+3]; Z[a]++; Z[b]++; } for(let e=0;e<m;e++) if(Z[e]&&(!sk||sk[e])) for(let i=0;i<4;i++) A[e*4+i]=A[e*4+i]*0.5+S[e*4+i]/Z[e]*0.5; }
function lightBake(G,V,v0,v1,i0,i1,HO,LITE,lift,jawY){ const yHead=HO[1], I=G.I, nV=v1-v0, nQ=SKY.length, yn=yHead-0.215, MB=224, MH=120, CB=0.0090, CH=0.0039, cB=0.90, cH=yHead-0.045, P=new Float32Array(nV*3), N=new Float32Array(nV*3), A1=new Float32Array(nV), A2=new Float32Array(nV), A3=new Float32Array(nV), vis=new Float32Array(nV*nQ), mb=new Float32Array(MB*MB), mh=new Float32Array(MH*MH);
  for(let v=0;v<nV*3;v++){ P[v]=G.P[v0*3+v]; N[v]=G.N[v0*3+v]; } const T=new Int32Array(i1-i0), hd=new Uint8Array((i1-i0)/3); for(let k=i0;k<i1;k++){ T[k-i0]=I[k]-v0; if(P[(I[k]-v0)*3+1]>yn-0.01) hd[((k-i0)/3)|0]=1; }
  /* (points that lie hidden under another skin look out from that skin) */ const LP=P.slice(), LN=N.slice(); for(const [i,e] of G.lit) if(i>=v0&&i<v1) for(let q=0;q<3;q++){ LP[(i-v0)*3+q]=e[0][2-q]; LN[(i-v0)*3+q]=e[1][2-q]; }
  for(let q=0;q<nQ;q++){ const d=SKY[q], dx=d[0], dy=d[1], dz=d[2], u=nrm3([dz,0,-dx]), w=cross3(d,u), u0=u[0], u2=u[2], w0=w[0], w1=w[1], w2=w[2]; mb.fill(-9); mh.fill(-9);
    asSeen(P,nV,cB,d,u0,u2,w0,w1,w2,CB,MB/2-0.5,A1,A2,A3); const kc=CB/CH, dc=cH-cB, o2=-(dc*w1)/CH+MH/2-0.5-(MB/2-0.5)*kc, o1=MH/2-0.5-(MB/2-0.5)*kc, oh=-dc*dy;
    mapBody(mb,MB,T,A1,A2,A3); mapHead(mh,MH,T,hd,A1,A2,A3,kc,o1,o2,oh);
    for(let v=0;v<nV;v++){ const n0=LN[v*3], n1=LN[v*3+1], n2=LN[v*3+2], o=v*nQ+q; if(n0*dx+n1*dy+n2*dz<-0.40){ vis[o]=-1; continue; } const h=LP[v*3+1]>yn+0.01, off=h?0.0042:0.0100, x=LP[v*3]+n0*off, y=LP[v*3+1]+n1*off-(h?cH:cB), z=LP[v*3+2]+n2*off, e=x*dx+y*dy+z*dz; vis[o]=h?seenAt(mh,MH,(x*u0+z*u2)/CH+MH/2-0.5,(x*w0+y*w1+z*w2)/CH+MH/2-0.5,e+0.0022):seenAt(mb,MB,(x*u0+z*u2)/CB+MB/2-0.5,(x*w0+y*w1+z*w2)/CB+MB/2-0.5,e+0.0050); } }
  const O=new Float32Array(nV*4), M=new Float64Array(20); for(let v=0;v<nV;v++) fitSky(vis,O,M,v,nQ,LN[v*3],LN[v*3+1],LN[v*3+2]);
  /* a little smoothed over the skin (points at one place together; the neck further, or it looks blotchy) */ const id=new Int32Array(nV), mp=new Map(); let m=0; for(let v=0;v<nV;v++){ const k=G.key(v+v0); let e=mp.get(k); if(e===undefined){ e=m++; mp.set(k,e); } id[v]=e; }
  /* (how far a place of the head lies under the edge of the jaw) */ const under=v=>jawY(Math.atan2(P[v*3+2]-HO[0],P[v*3]-HO[2]))-(P[v*3+1]-yHead);
  const A=new Float32Array(m*4), W=new Float32Array(m), sk=new Uint8Array(m); for(let v=0;v<nV;v++){ const e=id[v]; for(let i=0;i<4;i++) A[e*4+i]+=O[v*4+i]; W[e]++; if(G.tag[v+v0]===TAG.head&&under(v)>-0.004) sk[e]=1; } for(let e=0;e<m;e++) for(let i=0;i<4;i++) A[e*4+i]/=W[e];
  const S=new Float32Array(m*4), Z=new Float32Array(m), N1=LITE?2:4, N2=LITE?4:8, E=new Int32Array((i1-i0)*2); for(let k=0;k<T.length;k+=3) for(let q=0;q<3;q++){ E[(k+q)*2]=id[T[k+q]]; E[(k+q)*2+1]=id[T[k+(q+1)%3]]; } for(let it=0;it<N2;it++) calmStep(A,S,Z,E,m,it<N1?null:sk);
  /* (T.lift: places into which the pale ground and the crew's lamps throw light: never as dark as the map says) */ for(let v=0;v<nV;v++){ const w=v+v0, t=G.tag[w], k=lift?lift(t,P[v*3+2],P[v*3+1],P[v*3],t===TAG.head?under(v):0):0, e=id[v]*4; for(let i=0;i<3;i++) V[w*4+i]=A[e+i]*(1-k); V[w*4+3]=A[e+3]*(1-k)+k; } }

/* ---------------- WHERE THE SLEEVES GROW OUT OF THE SHIRT: there the sleeve takes the shade and the light of the shirt's own place under it, or the edge between the two would show as a step ---------------- */
function seamless(G,V,K,i0,i1){ const P=G.P, C=G.C, I=G.I, T=[], SD=K.SD, lo=K.T.slv.mid[1]-0.16, seen=new Set(); for(let k=i0;k<i1;k+=3){ const a=I[k], b=I[k+1], c=I[k+2]; if(G.tag[a]===TAG.shirt&&G.tag[b]===TAG.shirt&&G.tag[c]===TAG.shirt&&Math.max(P[a*3+1],P[b*3+1],P[c*3+1])>lo&&Math.max(Math.abs(P[a*3+2]),Math.abs(P[b*3+2]),Math.abs(P[c*3+2]))>0.055) T.push(a,b,c); else for(const v of [a,b,c]) if(G.tag[v]===TAG.sleeve) seen.add(v); }
  const q=[0,0,0]; for(const v of seen){ const x=P[v*3], y=P[v*3+1], z=P[v*3+2], k=sst(0.032,0.012,SD(z,y,x)); if(k<=0||y<lo) continue; let bd=9, bt=-1, b0=0, b1=0, b2=0;
    for(let t=0;t<T.length;t+=3){ const a=T[t]*3, b=T[t+1]*3, c=T[t+2]*3; if((P[a+2]>0)!==(z>0)) continue; const d=nearTri(q,x,y,z,P[a],P[a+1],P[a+2],P[b],P[b+1],P[b+2],P[c],P[c+1],P[c+2]); if(d<bd){ bd=d; bt=t; b0=q[0]; b1=q[1]; b2=q[2]; } }
    if(bt<0||bd>0.030*0.030) continue; const a=T[bt], b=T[bt+1], c=T[bt+2]; for(let e=0;e<3;e++) C[v*3+e]=lerp(C[v*3+e],C[a*3+e]*b0+C[b*3+e]*b1+C[c*3+e]*b2,k); for(let e=0;e<4;e++) V[v*4+e]=lerp(V[v*4+e],V[a*4+e]*b0+V[b*4+e]*b1+V[c*4+e]*b2,k); } }
/* the place of a triangle nearest to a point: its three shares in q, the distance squared comes back */
function nearTri(q,x,y,z,ax,ay,az,bx,by,bz,cx,cy,cz){ const e0=bx-ax,e1=by-ay,e2=bz-az,f0=cx-ax,f1=cy-ay,f2=cz-az,p0=x-ax,p1=y-ay,p2=z-az, ee=e0*e0+e1*e1+e2*e2, ef=e0*f0+e1*f1+e2*f2, ff=f0*f0+f1*f1+f2*f2, pe=p0*e0+p1*e1+p2*e2, pf=p0*f0+p1*f1+p2*f2, dt=ee*ff-ef*ef||1e-12; let u=(ff*pe-ef*pf)/dt, w=(ee*pf-ef*pe)/dt;
  if(u<0||w<0||u+w>1){ let best=1e9, bu=0, bw=0; const tr=(s,t)=>{ const d=(p0-e0*s-f0*t)**2+(p1-e1*s-f1*t)**2+(p2-e2*s-f2*t)**2; if(d<best){ best=d; bu=s; bw=t; } }; tr(clamp(pe/ee,0,1),0); tr(0,clamp(pf/ff,0,1)); const g=clamp(((p0-e0)*(f0-e0)+(p1-e1)*(f1-e1)+(p2-e2)*(f2-e2))/(ee-2*ef+ff||1e-12),0,1); tr(1-g,g); u=bu; w=bw; }
  q[0]=1-u-w; q[1]=u; q[2]=w; return (p0-e0*u-f0*w)**2+(p1-e1*u-f1*w)**2+(p2-e2*u-f2*w)**2; }

/* ---------------- both people as plain arrays (in the worker or on the page) ---------------- */
async function buildCrew(o){ const LITE=!!o.lite, seed=o.seed||7, PH=[], TT=[MECH(LITE,seed),BOSS(LITE,seed)], G=new Geo(), K=[], R=[]; let work=0, tp=now0();
  const step=async n=>{ const t=now0(); PH.push(n+" "+Math.round(t-tp)); work+=t-tp; await pause(); tp=now0(); };
  for(let k=0;k<2;k++){ const v0=G.n, i0=G.I.length; K.push(buildPerson(G,k,TT[k],LITE)); R.push([v0,G.n,i0,G.I.length]); await step(TT[k].name); }
  for(let k=0;k<2;k++) hollows(G,K[k],R[k][0],R[k][1]); await step("hollows");
  const V=new Float32Array(G.n*4); for(let k=0;k<2;k++) lightBake(G,V,R[k][0],R[k][1],R[k][2],R[k][3],TT[k].head.at,LITE,TT[k].lift,K[k].jawY); for(let k=0;k<2;k++) seamless(G,V,K[k],R[k][2],R[k][3]); await step("light");
  const cv=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(AW,AH):document.createElement("canvas"); cv.width=AW; cv.height=AH; const X=cv.getContext("2d",{willReadFrequently:true}); X.fillStyle="#808080"; X.fillRect(0,0,AW,AH);
  for(let k=0;k<2;k++){ X.save(); X.translate(k*512,0); X.beginPath(); X.rect(0,0,512,512); X.clip(); TT[k].paint(K[k],X,brushes(X,k,seed)); X.restore(); jawShade(K[k],X,k); await step("paint"); }
  const px=X.getImageData(0,0,AW,AH).data; for(let i=3;i<px.length;i+=4) px[i]=128; for(let k=0;k<2;k++){ const t=reliefTools(px,k,TT[k],seed); TT[k].relief(K[k],t.field,t.shine); const c=TT[k].cover; if(c) for(const n in c) t.cover(n,c[n]); await step("relief"); } cv.width=1; cv.height=1;
  const cnt=[{},{}], nm=Object.keys(TAG); for(let k=0;k<2;k++){ for(let i=R[k][2];i<R[k][3];i+=3){ const t=nm.find(n=>TAG[n]===G.tag[G.I[i]])||"?"; cnt[k][t]=(cnt[k][t]||0)+1; } cnt[k].all=(R[k][3]-R[k][2])/3; }
  return { lite:LITE, seed, P:new Float32Array(G.P), N:new Float32Array(G.N), U:new Float32Array(G.U), C:new Float32Array(G.C), SI:new Uint8Array(G.SI), SW:new Float32Array(G.SW), S:new Float32Array(G.S), V, I:G.n>65535?new Uint32Array(G.I):new Uint16Array(G.I), tag:new Uint8Array(G.tag), n:G.n, px, parts:PH.join(", "), count:cnt, work:Math.round(work) }; }

/* ---------------- making them: in a worker (the page's picture runs on while they are built), else here in short pieces ---------------- */
function viaWorker(opt){ return new Promise((res,rej)=>{ let w=null; try{ w=new Worker(new URL(import.meta.url),{type:"module"}); }catch(e){ rej(e); return; }
  const end=()=>{ clearTimeout(to); try{ w.terminate(); }catch(e){} }, to=setTimeout(()=>{ end(); rej(new Error("slow")); },60000);
  w.onmessage=e=>{ end(); const m=e.data||{}; if(m.ok&&m.d) res(m.d); else rej(new Error(m.err||"worker")); };
  w.onerror=e=>{ end(); try{ e.preventDefault(); }catch(x){} rej(new Error("worker failed")); };
  w.postMessage(opt); }); }
if(typeof document==="undefined"&&typeof self!=="undefined"&&typeof WorkerGlobalScope!=="undefined"&&self instanceof WorkerGlobalScope){
  self.onmessage=async e=>{ try{ const d=await buildCrew(e.data||{}), tr=[]; for(const k in d) if(d[k]&&d[k].buffer&&!tr.includes(d[k].buffer)) tr.push(d[k].buffer); self.postMessage({ok:true,d:d},tr); }
    catch(err){ self.postMessage({ok:false,err:String(err&&err.stack||err)}); } }; }

/* ---------------- THREE: one skeleton with the bones of both, one skinned mesh, one material, one picture ---------------- */
function assemble(THREE,D){ const LITE=!!D.lite, T=[MECH(LITE,D.seed),BOSS(LITE,D.seed)], root=new THREE.Group(), bones=[], BA=(a,k,n)=>new THREE.BufferAttribute(a,k,!!n); root.name="mx-crew";
  for(let w=0;w<2;w++){ const J=J0(T[w].J); BONES.forEach((b,i)=>{ const o=new THREE.Bone(), p=J[i], q=b[1]<0?[0,0,0]:J[b[1]]; o.name="cr"+w+"-"+b[0]; o.position.set(p[2]-q[2],p[1]-q[1],p[0]-q[0]); (b[1]<0?root:bones[w*NB+b[1]]).add(o); bones.push(o); }); }
  root.updateMatrixWorld(true); const skel=new THREE.Skeleton(bones);
  const tex=new THREE.DataTexture(new Uint8Array(D.px.buffer),AW,AH,THREE.RGBAFormat); tex.flipY=true; tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=LITE?2:8; tex.generateMipmaps=true; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.magFilter=THREE.LinearFilter; tex.needsUpdate=true;
  const ge=new THREE.BufferGeometry(); ge.setAttribute("position",BA(D.P,3)); ge.setAttribute("normal",BA(D.N,3)); ge.setAttribute("uv",BA(D.U,2)); ge.setAttribute("color",BA(D.C,3)); ge.setAttribute("skinIndex",BA(D.SI,4)); ge.setAttribute("skinWeight",BA(D.SW,4)); ge.setAttribute("aSurf",BA(D.S,4)); ge.setAttribute("aVis",BA(D.V,4)); ge.setIndex(BA(D.I,1)); ge.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),1e4);
  const LU={ lampA:{value:new THREE.Vector4(0,1,0,0)}, lampB:{value:new THREE.Vector4(0,1,0,0)}, gain:{value:new THREE.Vector2(1,1)}, team:{value:new THREE.Vector3(0.02,0.09,0.50)} }, mat=crewMaterial(THREE,tex,LITE,LU), mesh=new THREE.SkinnedMesh(ge,mat), lamp=crewLamps(THREE,LU,bones,LITE);
  mesh.name="mx-crew-both"; mesh.frustumCulled=false; root.add(mesh); mesh.bind(skel,new THREE.Matrix4()); mesh.castShadow=!LITE; mesh.receiveShadow=false; mesh.onBeforeRender=lamp;   /* (their own shade is worked out already: the shadow map would lay blots on them) */
  return { root,bones,skel,tex,ge,mat,mesh,LU,T }; }

/* ---------------- the material ---------------- */
/* THE LIGHT ON THEM is the reporter's own method (her file, the same strengths): the lamps of the place, a breath of the camera's lamp, the sky, the bright edge from the light banks behind, the brown light from the dirt; mxSeen: how much of the light from the side d reaches this point (baked).
   Two things are different: the TV crew's lamp reaches them at 40 % only, and the lens's iris holds them a little under her brightness: they stand behind and must never draw the eye. */
const LAMP={d:"0.500",f:"0.028",a:"0.330",r:"0.150",b:"0.100"}, CREW=0.40, UNDER=0.86;
function crewLamps(THREE,LU,bones,lite){ const lum=c=>0.3*c.r+0.6*c.g+0.1*c.b, V=()=>new THREE.Vector3(), a=V(), b=V(), fx=V(), v=V(), n1=V(), n2=V(), d=V(), T0=lite?1.00:1.10, T1=(lite?1.36:1.26)*UNDER; let list=null, of=null, far=null; far=o=>{ if(o.isDirectionalLight||o.isHemisphereLight) list.push(o); };
  return function(r,scene,cam){ if(of!==scene){ of=scene; list=[]; scene.traverse(far); }
    for(let w=0;w<2;w++){ const m=bones[w*NB].matrixWorld.elements; fx.set(m[0],0,m[2]).normalize(); v.setFromMatrixPosition(cam.matrixWorld); v.x-=m[12]; v.z-=m[14]; v.y=0; if(v.lengthSq()<1e-6) continue; v.normalize();
      n1.copy(fx).addScaledVector(v,0.40); n1.y=0.1; n1.normalize(); n2.copy(fx).multiplyScalar(0.45).addScaledVector(v,0.90); n2.y=0.1; n2.normalize();
      let key=0, sum=0, sky=0; for(let i=0;i<list.length;i++){ const o=list[i]; if(!o.visible||!(o.intensity>0)) continue; const e=lum(o.color)*o.intensity; if(o.isHemisphereLight){ const g=lum(o.groundColor)*o.intensity; sky+=g+(e-g)*0.55; continue; }
        d.setFromMatrixPosition(o.matrixWorld).sub(a.setFromMatrixPosition(o.target.matrixWorld)).normalize(); sum+=e; key+=e*0.5*(Math.max(0,(n1.dot(d)+0.42)/1.42)+Math.max(0,(n2.dot(d)+0.42)/1.42)); }
      const ex=r.toneMappingExposure||1, k=key*ex*+LAMP.d, q=ex*(sky*0.85*+LAMP.a+sum*0.9*+LAMP.f), lamp=clamp(T0-k-q,0,0.80)*CREW, g=clamp(T1/Math.max(k+q+lamp,1e-3),0.40,1); if(w) LU.gain.value.y=g; else LU.gain.value.x=g;
      b.copy(v).multiplyScalar(0.75).addScaledVector(fx,0.50); b.y=0.55; b.normalize().transformDirection(cam.matrixWorldInverse); (w?LU.lampB:LU.lampA).value.set(b.x,b.y,b.z,lamp/(0.80*ex)); } }; }
/* what goes from the corners to the picture points is taken INSIDE the triangle (centroid): else the points on an outline would guess on past the edge and light up as single bright dots when the sun stands behind, or take a colour from the neighbour on the painted picture.
   mxTex: the painted picture at a place; where a body turns away its smaller copies are never read further than 1/12, there neighbours on the picture run into each other */
const CENT=`#if __VERSION__ >= 300
#define mxCent centroid
#else
#define mxCent
#endif
`;
function crewMaterial(THREE,tex,lite,LU){ const K=LAMP, C=THREE.ShaderChunk, inside=s=>CENT+s.replace("varying vec3 vNormal","mxCent varying vec3 vNormal").replace("varying vec3 vColor","mxCent varying vec3 vColor"), m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,metalness:0,envMapIntensity:0.15}); m.alphaToCoverage=true; m.polygonOffset=true; m.polygonOffsetFactor=0.3; m.polygonOffsetUnits=0;   /* (triangles seen edge-on step back a little: none of them shines through from behind at a single point. Measured with tools/prof/edge.py: more makes the shirt shine through the rag, none at all is worse too) */
  m.onBeforeCompile=sh=>{ sh.uniforms.mxLampA=LU.lampA; sh.uniforms.mxLampB=LU.lampB; sh.uniforms.mxGains=LU.gain; sh.uniforms.mxTeam=LU.team;
    sh.vertexShader=sh.vertexShader.replace("#include <common>",`#include <common>
${CENT}attribute vec4 aSurf; mxCent varying vec4 vSurf;
attribute vec4 aVis; mxCent varying vec4 vVis; mxCent varying vec2 vPlace;`).replace("#include <normal_pars_vertex>",inside(C.normal_pars_vertex)).replace("#include <color_pars_vertex>",inside(C.color_pars_vertex)).replace("#include <skinnormal_vertex>",`#include <skinnormal_vertex>
	vec3 mxV = aVis.xyz;
	#ifdef USE_SKINNING
	mxV = ( skinMatrix * vec4( mxV, 0.0 ) ).xyz;
	#endif
	vVis = vec4( ( modelViewMatrix * vec4( mxV, 0.0 ) ).xyz, aVis.w ); vSurf = aSurf; vPlace = vMapUv;`);
    /* one lamp of the place: it wraps round skin (which warms where the light ends) and round hair; hair shines along its strands in two bands */
    let pd=C.lights_physical_pars_fragment; const a="\tfloat dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;", b="reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );";
    if(pd.indexOf(a)>=0) pd=pd.replace(a,`
	vec3 mxC = mxWhite( directLight.color, 0.4 ) * ( ${K.d} * mxSeen( directLight.direction ) );
	if( vSurf.z < 0.01 && vSurf.w > -0.5 ) mxC *= smoothstep( -0.05, 0.10, dot( mxFlat, directLight.direction ) );   // (a seam or a fold never catches a lamp that stands behind the cloth)
	float dotNLr = dot( geometryNormal, directLight.direction ), dotNL = saturate( dotNLr );
	vec3 irradiance = dotNL * mxC * 1.5, mxIrr = dotNL * mxC;
	float mxW = vSurf.z * 0.42;
	if( mxW > 0.0 ) { float wd = saturate( ( dotNLr + mxW ) / ( 1.0 + mxW ) ), tm = saturate( wd * ( 1.0 - wd ) * 4.0 ); mxIrr = mxC * wd * mix( vec3( 1.0 ), vec3( 1.0, 0.62, 0.50 ), tm * tm * vSurf.z * 0.50 ); }
	else if( vSurf.w < -0.5 ) { float wd = saturate( ( dotNLr + 0.35 ) / 1.35 ); mxIrr = mxC * wd * 0.80; irradiance *= 0.25; vec3 mxH = normalize( directLight.direction + geometryViewDir );
		float t1 = dot( mxTan, normalize( mxH + geometryNormal * ( 0.22 + mxJit ) ) ), t2 = dot( mxTan, normalize( mxH - geometryNormal * ( 0.18 - mxJit ) ) );
		reflectedLight.directSpecular += mxC * saturate( ( dotNLr + 0.45 ) / 1.45 ) * saturate( ( 1.0 - vSurf.x ) * 2.3 ) * ( 0.022 * pow( sqrt( max( 0.0, 1.0 - t1 * t1 ) ), 80.0 ) + 0.034 * pow( sqrt( max( 0.0, 1.0 - t2 * t2 ) ), 22.0 ) * vec3( 1.0, 0.74, 0.54 ) ); }`).replace(b,"reflectedLight.directDiffuse += mxIrr * BRDF_Lambert( material.diffuseColor );");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
${CENT}mxCent varying vec4 vSurf; mxCent varying vec4 vVis; mxCent varying vec2 vPlace; uniform vec4 mxLampA; uniform vec4 mxLampB; uniform vec2 mxGains; uniform vec3 mxTeam;
#if __VERSION__ >= 300
#define mxTex( p ) textureGrad( map, p, mxGx, mxGy )
#else
#define mxTex( p ) texture2D( map, p )
#endif
vec2 mxGx = vec2( 0.0 ), mxGy = vec2( 0.0 ); vec4 mxCrew = vec4( 0.0 ); float mxGain = 1.0, mxJit = 0.0; vec3 mxTan = vec3( 0.0, 1.0, 0.0 ), mxFlat = vec3( 0.0 );
float mxSeen( const in vec3 d ) { return smoothstep( 0.06, 0.94, vVis.w + dot( vVis.xyz, d ) ); }
vec3 mxWhite( const in vec3 c, const in float k ) { return mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), k ); }`)
      .replace("#include <normal_pars_fragment>",inside(C.normal_pars_fragment)).replace("#include <color_pars_fragment>",inside(C.color_pars_fragment))
      /* the picture: the left half is the mechanic's, the right half the manager's; team cloth: red = how much of the team's colour, green = grey added */
      .replace("#include <map_fragment>",`bool mxB = vPlace.x >= 0.5; mxCrew = mxB ? mxLampB : mxLampA; mxGain = mxB ? mxGains.y : mxGains.x;
	{ vec2 a = dFdx( vMapUv ), b = dFdy( vMapUv ), s = vec2( ${AW}.0, ${AH}.0 ); float k = min( 1.0, 12.0 / max( length( a * s ), length( b * s ) + 1e-6 ) ); mxGx = a * k; mxGy = b * k; }
	vec4 sampledDiffuseColor = mxTex( vPlace );
	if( vSurf.w > 0.5 ) diffuseColor.rgb = mxTeam * sampledDiffuseColor.r + vec3( sampledDiffuseColor.g ); else diffuseColor.rgb *= sampledDiffuseColor.rgb;
	mxJit = min( sampledDiffuseColor.g * 4.0 - 0.07, 0.12 );   // (the painted strands: lighter and darker ones tip the light their own way)`)
      /* the ends of the hair: how much of a pixel the hairs cover goes to the several samples of the pixel; everything else is closed */
      .replace("#include <alphatest_fragment>",`if( vSurf.w < -0.5 ) { float mxA = mix( saturate( ( sampledDiffuseColor.a - 0.16 ) / 0.60 ), 1.0, vSurf.y ); if( mxA < 0.06 ) discard; diffuseColor.a = mxA; } else diffuseColor.a = 1.0;`)
      .replace("#include <roughnessmap_fragment>","float roughnessFactor = vSurf.x * mix( 0.52, 1.0, vSurf.z > 0.5 ? sampledDiffuseColor.a : 1.0 );").replace("#include <metalnessmap_fragment>","float metalnessFactor = vSurf.w < -0.5 ? 0.0 : vSurf.y;")
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
	{ mxFlat = normal; vec2 mxU = dFdx( vMapUv ), mxW = dFdy( vMapUv ); vec3 mxSx = dFdx( - vViewPosition ), mxSy = dFdy( - vViewPosition );
	if( vSurf.w < -0.5 ) { float mxD = mxU.x * mxW.y - mxU.y * mxW.x; mxTan = ( mxSy * mxU.x - mxSx * mxW.x ) * sign( mxD ); mxTan = normalize( mxTan - normal * dot( mxTan, normal ) + vec3( 0.0, 1e-9, 0.0 ) );
	vec3 mxE0 = normalize( vViewPosition ), mxFa = cross( mxSx, mxSy ), mxAw = mxE0 - normal * dot( mxE0, normal ); float mxQ = smoothstep( 0.06, 0.28, abs( dot( mxFa, mxE0 ) ) / ( length( mxFa ) + 1e-12 ) );   // (0 where the hair turns away from the lens: a thread-thin triangle no longer tells which way the strands run; there they run away from the lens)
	normal = normalize( normal + cross( mxTan, normal ) * ( clamp( mxJit * 3.0, -0.5, 0.5 ) * mxQ ) ); mxTan = normalize( mix( mxAw / ( length( mxAw ) + 1e-4 ), dot( mxTan, mxAw ) < 0.0 ? - mxTan : mxTan, mxQ ) + vec3( 0.0, 1e-9, 0.0 ) ); }
	else if( vSurf.z < 0.01 ) { vec2 mxDh = ( vec2( mxTex( vPlace + mxU ).a, mxTex( vPlace + mxW ).a ) - sampledDiffuseColor.a ) * 0.012;
	vec3 mxR1 = cross( mxSy, normal ), mxR2 = cross( normal, mxSx ); float mxDe = dot( mxSx, mxR1 ); mxDh *= smoothstep( 0.15, 0.55, abs( mxDe ) / ( length( cross( mxSx, mxSy ) ) + 1e-12 ) );   // (where the face and its normal differ much, the relief would tear)
	normal = normalize( abs( mxDe ) * normal - sign( mxDe ) * ( mxDh.x * mxR1 + mxDh.y * mxR2 ) + normal * 1e-12 ); } }`)
      /* the sky's light, the camera's lamp, the crew's lamp, after the lamps are done; on skin the light that comes up from the clothes and the ground */
      .replace("#include <lights_fragment_begin>",`#include <lights_fragment_begin>
	{ vec3 mxN = geometryNormal, mxE = geometryViewDir, mxUp = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; float mxSky = 0.42 + 0.58 * mxSeen( normalize( mxN + 0.6 * mxUp ) );
	irradiance = mxWhite( irradiance, 0.3 ) * ${K.a} * mxSky;
	#if ( NUM_DIR_LIGHTS > 0 )
	vec3 mxSum = vec3( 0.0 ); for( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) mxSum += directionalLights[ i ].color;
	float mxFr = saturate( dot( mxN, mxE ) ), mxNu = dot( mxN, mxUp );
	vec3 mxWs = mxWhite( mxSum, 0.6 ), mxBk = normalize( mxUp - 0.80 * mxE ), mxL = normalize( mxE + 0.42 * mxUp ); float mxBn = saturate( dot( mxN, mxBk ) ) * mxSeen( mxBk ), mxDn = saturate( 0.30 - 0.70 * mxNu );
	irradiance += mxWs * ( ${K.f} * ( 0.45 + 0.55 * mxFr ) * ( 0.35 + 0.65 * mxSeen( mxE ) ) + ${K.r} * mxBn ) + mxWs * vec3( 1.16, 0.96, 0.76 ) * ( ${K.b} * mxDn );
	irradiance += vec3( 1.02, 1.0, 0.95 ) * ( mxCrew.w * saturate( ( dot( mxN, mxCrew.xyz ) + 0.30 ) / 1.30 ) * mxSeen( mxCrew.xyz ) );
	reflectedLight.directSpecular += mxWs * ( ${K.f} * 0.75 * saturate( dot( mxN, mxL ) ) * ( 0.35 + 0.65 * mxSeen( mxL ) ) * BRDF_GGX( mxL, mxE, mxN, material ) + ${K.r} * mxBn * BRDF_GGX( mxBk, mxE, mxN, material ) );
	irradiance *= mix( vec3( 1.0 ), vec3( 1.10, 1.035, 0.955 ), vSurf.z );
	irradiance += mxWhite( mxSum, 0.55 ) * 0.048 * saturate( 0.25 - mxNu ) * vSurf.z * vec3( 1.08, 0.92, 0.80 );
	#endif
	}`).replace("#include <lights_fragment_maps>","#include <lights_fragment_maps>\n\t#if defined( USE_ENVMAP ) && defined( STANDARD )\n\tiblIrradiance = vec3( 0.0 );\n\t#endif").replace("#include <opaque_fragment>","gl_FragColor = vec4( outgoingLight * mxGain, diffuseColor.a );").replace("#include <lights_physical_pars_fragment>",pd).replace("#include <lights_physical_fragment>",C.lights_physical_fragment.replace("material.roughness += geometryRoughness;","material.roughness += min( geometryRoughness, 0.18 );")); };   /* (the last: on an outline the normal jumps from point to point; without a limit the shine goes out there at single points) */
  m.customProgramCacheKey=()=>"mx-crew-1"+(lite?"-lo":""); return m; }

/* ======================================================================================================================== */
/* k6: how they stand and move, and createCrew. The numbers of each person (which leg carries, how far the hip goes out, how often he blinks and nods, where he looks) stand in his table: T.pose (k3, k4). Nothing is allocated in a frame; every start time and size comes from the seeded rng, so nothing runs in step.
   He is built in the pose in which he stands (arms folded, tablet held); a bone's turn here is always a turn away from that. Model axes: x = forward, y = up, z = his right. */
function mover(THREE,w,bones,T,seed){
  const V=()=>new THREE.Vector3(), Qn=()=>new THREE.Quaternion(), P=T.pose, J=J0(T.J), o0=w*NB, N=NB, rest=J.map(p=>new THREE.Vector3(p[2],p[1],p[0])), off=BONES.map((b,i)=>b[1]<0?rest[i].clone():rest[i].clone().sub(rest[b[1]]));
  const Qw=[], Pw=[], tv=[]; for(let i=0;i<N;i++){ Qw.push(Qn()); Pw.push(V()); } for(let i=0;i<10;i++) tv.push(V());
  const r=rng(hash("move|"+T.name+"|"+seed)), rr=a=>a[0]+(a[1]-a[0])*r(), B=BI, bone=i=>bones[o0+i], ph=r()*9;
  const S={ t:0, init:false, leg:P.leg, legT:2+rr(P.legEvery)*0.8, look:0, lookT:0.5+r()*2, bT:0.6+r()*2.5, bL:0, bD:0, bl:0, sx:0, sy:0, sacT:0.3, nod:0, nodA:0, nodN:0, nodT:1.5+rr(P.nodEvery), tilt:0, tiltT:1+r()*3, armT:3+rr(P.armsEvery), arm:0, hy:0, hyv:0, hp:0, hpv:0, ex:0, ey:0, ez:0, ga:0, ge:0, gl:3, smile:0, brow:0, ty:0, tyv:0, tr:0, trv:0, qn:0 };
  const G=new Float32Array(16), glide=(i,goal,k,dt)=>{ const x=G[i]-goal, n=G[i+1]+k*x, e=Math.exp(-k*dt); G[i]=goal+(x+n*dt)*e; G[i+1]=(G[i+1]-k*n*dt)*e; return G[i]; };   // a soft way to a goal: starts and ends gently, never swings over
  const noise=(t,a)=>Math.sin(t*0.37+a+ph)*0.5+Math.sin(t*0.61+a*2.1+ph*1.7)*0.3+Math.sin(t*1.13+a*0.7+ph*0.6)*0.2;
  const e3=new THREE.Euler(), qi=Qn(), qa=Qn(), qb=Qn(), qh=Qn(), hinv=Qn(), X1=new THREE.Vector3(1,0,0);
  /* a turn: about the upright axis (+ = to his left), then a lean (+ = his right side goes down), then the nose up */
  const eul=(q,yaw,roll,pitch)=>{ e3.set(roll,yaw,pitch,"YXZ"); return q.setFromEuler(e3); };
  const mA=new THREE.Matrix4(), mB=new THREE.Matrix4(), bx=V(), by=V(), bz=V();
  function basis(m,d,ref){ bx.copy(d).normalize(); by.copy(ref).addScaledVector(bx,-ref.dot(bx)); if(by.lengthSq()<1e-8) by.set(0,1,0).addScaledVector(bx,-bx.y); by.normalize(); bz.crossVectors(bx,by); return m.makeBasis(bx,by,bz); }
  function frameQ(out,d0,r0,d1,r1){ basis(mA,d0,r0); basis(mB,d1,r1); mA.transpose(); mB.multiply(mA); return out.setFromRotationMatrix(mB); }
  /* set a bone from its turn in his own space (parents first) */
  function put(i,q){ const p=BONES[i][1], b=bone(i); Qw[i].copy(q); qi.copy(Qw[p]).invert(); b.quaternion.copy(qi).multiply(q); Pw[i].copy(b.position).applyQuaternion(Qw[p]).add(Pw[p]); }
  const move=(i,x,y,z)=>bone(i).position.set(off[i].x+x,off[i].y+y,off[i].z+z), same=(i,p)=>put(i,Qw[p]), add=(i,p,q)=>{ qa.multiplyQuaternions(Qw[p],q); put(i,qa); };
  const LEG=[[B.thighL,B.shinL,B.footL],[B.thighR,B.shinR,B.footR]].map((L,k)=>({ h:L[0], n:L[1], f:L[2], L1:rest[L[1]].distanceTo(rest[L[0]]), L2:rest[L[2]].distanceTo(rest[L[1]]), d1:rest[L[1]].clone().sub(rest[L[0]]), d2:rest[L[2]].clone().sub(rest[L[1]]), an:new THREE.Vector3(P.feet[k][1]+rest[L[2]].x,rest[L[2]].y,P.feet[k][0]), out:(k?-1:1)*(P.feet[k][2]-T.shoe.out), pole:new THREE.Vector3(Math.cos(P.feet[k][2]),0,(k?1:-1)*Math.sin(P.feet[k][2])), hp:V(), kn:V() }));
  const other=V(), wrap=x=>x>PI?x-TAU:x<-PI?x+TAU:x, api={ S, T, other, eul, put, add, move, same, Qw, Pw, B, glide, noise };
  /* one step; rider, lady, mate: where the others' faces are, in his own space */
  api.step=(dt,rider,lady,mate,talk,ask)=>{ const first=!S.init; S.t+=dt; const t=S.t; if(first){ G[0]=S.leg; }
    /* THE WEIGHT: on one leg, now and then on the other: the standing hip goes out and up, the shoulders tilt the other way, the free knee gives */
    if(t>S.legT){ S.leg=-S.leg; S.legT=t+rr(P.legEvery); } const wl=glide(0,S.leg,2.7,dt), br=Math.sin(t*TAU/P.breath+ph), hipY=P.turn*0.6+0.030*noise(t,4)-0.030*wl;
    Pw[0].set(0,0,0); Qw[0].identity(); const hb=bone(B.hips), lat=P.hipOut*wl+0.004*noise(t,2), fw=(P.hipFwd||0)+0.005*noise(t,1); eul(qa,hipY,-P.hipTilt*wl+0.006*noise(t,3),(P.hipPitch||0)+0.006*noise(t,5)); hb.position.set(rest[B.hips].x+fw,rest[B.hips].y+0.004+0.0008*br,rest[B.hips].z+lat); put(B.hips,qa);
    { let l0=0, l1=0; for(let k=0;k<2;k++){ const L=LEG[k]; L.hp.copy(off[L.h]).applyQuaternion(Qw[B.hips]).add(Pw[B.hips]); const dx=L.hp.x-L.an.x, dz=L.hp.z-L.an.z, m=(L.L1+L.L2)*0.9985, top=L.an.y+Math.sqrt(Math.max(0.01,m*m-dx*dx-dz*dz)); if(k) l1=L.hp.y-top; else l0=L.hp.y-top; } const low=smax(smax(l0,l1,0.012),0,0.006); /* (so low that the straighter leg just reaches the ground; rounded, or the knee would start with a jerk) */ hb.position.y-=low; Pw[B.hips].y-=low; for(let k=0;k<2;k++) LEG[k].hp.y-=low; }
    /* THE TRUNK: over the hips again, breathing, a little turned to where he looks */
    const cy=P.turn+0.22*S.hy*0.5+0.016*noise(t,7); eul(qa,lerp(hipY,cy,0.5),-0.30*P.hipTilt*wl,P.lean*0.6+0.003*br); put(B.spine,qa); eul(qa,cy,P.chestTilt*wl+0.008*noise(t,6),P.lean+0.007*br+0.006*noise(t,8)); put(B.chest,qa); same(B.prop,B.chest);
    /* THE ARMS keep the pose in which they are built and move with the chest; now and then they settle a little; both joints lie on one line, so folded arms turn about it together and stay folded */
    if(t>S.armT){ S.arm=(r()*2-1); S.armT=t+rr(P.armsEvery); } const am=glide(2,S.arm*P.arms,1.6,dt)+0.0035*br;
    for(let k=0;k<2;k++){ const sg=k?1:-1; eul(qb,0,-sg*0.012*(br+0.4*noise(t,11+k)),0); add(k?B.clavR:B.clavL,B.chest,qb); eul(qb,0,0,P.apart?(k?0.6:0.5)*am+0.006*noise(t,21+k):am); add(k?B.armR:B.armL,P.apart?(k?B.clavR:B.clavL):B.chest,qb); same(k?B.foreR:B.foreL,k?B.armR:B.armL); same(k?B.handR:B.handL,k?B.foreR:B.foreL); }
    /* WHERE HE LOOKS: while the rider talks at him, while she asks mostly at her, now and then at his colleague or at the bike; small jumps of the eyes */
    if(t>S.lookT){ const L=P.look, a=L.rider*(ask>0.5?0.35:1), b=L.lady*(ask>0.5?4:1), c=S.look===2||S.look===3?0:L.other, d=S.look===2||S.look===3?0:L.bike; let u=r()*(a+b+c+d); S.look=(u-=a)<0?0:(u-=b)<0?1:(u-=c)<0?2:3; S.lookT=t+(S.look<2?2.2+r()*5:0.9+r()*1.3); if(r()<0.6&&t-S.bL>2.2) S.bT=Math.min(S.bT,t+0.05); }
    if(t>S.sacT){ S.sx=(r()-0.5)*0.05; S.sy=(r()-0.5)*0.035; S.sacT=t+0.5+r()*1.9; }
    const goal=tv[0].copy(S.look===1?lady:S.look===2?mate:rider); if(S.look===3){ goal.y=P.bikeAt[1]; goal.z+=P.bikeAt[0]; goal.x-=P.bikeAt[2]; } goal.y+=S.sy; goal.z+=S.sx;
    /* the nods while the rider talks; the head tilts now and then */
    if(t>S.nodT){ if(talk>0.4){ S.nod=0.001; S.nodA=P.nod*(0.7+0.6*r()); S.nodN=r()<0.45?1:0; } S.nodT=t+rr(P.nodEvery); } if(S.nod>0){ S.nod+=dt/0.60; if(S.nod>=1){ if(S.nodN>0){ S.nodN=0; S.nod=0.001; S.nodA*=0.65; } else S.nod=0; } } const nd=S.nod>0?S.nodA*Math.sin(S.nod*PI)*Math.sin(S.nod*PI):0;
    if(t>S.tiltT){ S.tilt=(r()-0.5)*2*P.tilt; S.tiltT=t+3+r()*6; } const ti=glide(4,S.tilt,2.0,dt);
    /* THE HEAD follows the eyes late and only a part of the way */
    const hp=tv[1].copy(rest[B.head]).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]); hp.y+=0.05; { const dx=goal.x-hp.x, dy=goal.y-hp.y, dz=goal.z-hp.z, az=wrap(Math.atan2(-dz,dx)), el=Math.atan2(dy,Math.hypot(dx,dz)), gl=Math.hypot(dx,dy,dz), F=P.headFollow, ga=clamp(az*lerp(F,0.80,sst(0.2,0.9,Math.abs(az)))+0.02*noise(t,9),-0.95,0.95), gp=clamp(el*0.55,-0.40,0.25); if(first){ S.hy=ga; S.hp=gp; }
      /* (the eyes jump to the new place, but never faster than real eyes: about 500 degrees a second; the direction turns, the place they look at does not run through the head) */ { const k=first?1:Math.min(1,dt*18), m=first?9:9*dt; S.ga+=clamp(wrap(az-S.ga)*k,-m,m); S.ge+=clamp((el-S.ge)*k,-m,m); S.gl+=(gl-S.gl)*k; const c=Math.cos(S.ge)*S.gl; S.ex=hp.x+Math.cos(S.ga)*c; S.ey=hp.y+Math.sin(S.ge)*S.gl; S.ez=hp.z-Math.sin(S.ga)*c; }
      const W=5.2; S.hyv+=(W*W*(ga-S.hy)-2*W*S.hyv)*dt; S.hy+=S.hyv*dt; S.hpv+=(W*W*(gp-S.hp)-2*W*S.hpv)*dt; S.hp+=S.hpv*dt; }
    eul(qh,S.hy,ti+0.35*P.chestTilt*wl+0.012*noise(t,10),S.hp-nd+0.010*noise(t,12)+(P.headPitch||0)); qa.slerpQuaternions(Qw[B.chest],qh,0.45); put(B.neck,qa); put(B.head,qh);
    /* THE FACE: a friendly half smile that comes and goes, the brows, the blink every few seconds, the lids follow the eyes */
    S.smile+=(clamp(P.smile+0.5*noise(t,13)+(S.nod>0?0.25:0),0,1)-S.smile)*Math.min(1,dt*2); S.brow+=((ask>0.5?0.6:0.2)+0.6*noise(t*1.4,15)-S.brow)*Math.min(1,dt*3); move(B.mouth,-0.0010*S.smile,0.0016*S.smile,0); same(B.mouth,B.head); move(B.brow,0,0.0011*S.brow,0); same(B.brow,B.head);
    if(t>S.bT){ S.bD=0.0001; S.bL=t; S.bT=t+rr(P.blink); if(r()<0.12) S.bT=t+0.36; } let bl=0; if(S.bD>0){ S.bD+=dt; const q=S.bD; bl=q<0.075?q/0.075:q<0.115?1:q<0.25?1-(q-0.115)/0.135:0; if(q>=0.25) S.bD=0; } S.bl=bl;
    hinv.copy(Qw[B.head]).invert(); let ep=0; for(let k=0;k<2;k++){ const e=k?B.eyeR:B.eyeL; move(e,-0.0018*bl,0,0); const p=tv[2].copy(off[e]).applyQuaternion(Qw[B.head]).add(Pw[B.head]), d=tv[3].set(S.ex,S.ey,S.ez).sub(p).applyQuaternion(hinv), a=clamp(Math.atan2(-d.z,d.x),-0.50,0.50); ep=clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)),-0.42,0.30); eul(qb,a,0,ep); add(e,B.head,qb); }
    { const lo=Math.min(0,ep)*0.70+Math.max(0,ep)*0.55-0.030*S.smile-(P.lidLow||0), q=lo+(-0.735-lo)*bl; eul(qb,0,0,q); add(B.lidL,B.head,qb); add(B.lidR,B.head,qb); }
    /* loose hair follows a turn of the head late and sways */
    { const rel=clamp(S.hyv,-2,2); S.tyv+=(46*(-0.10*S.hy-0.05*rel-S.ty)-5*S.tyv)*dt; S.ty=clamp(S.ty+S.tyv*dt,-0.25,0.25); S.trv+=(40*(0.020*Math.sin(t*0.7+ph)-0.6*ti-S.tr)-5*S.trv)*dt; S.tr=clamp(S.tr+S.trv*dt,-0.18,0.18); eul(qb,S.ty,S.tr,0.6*S.hp+0.5*nd); add(B.hair,B.head,qb); }
    /* THE LEGS: the feet stay where they stand; the knees point the way of the feet */
    for(let k=0;k<2;k++){ const L=LEG[k], d=tv[4].copy(L.an).sub(L.hp), D=clamp(d.length(),0.05,L.L1+L.L2-1e-4); d.normalize(); const ca=clamp((L.L1*L.L1+D*D-L.L2*L.L2)/(2*L.L1*D),-1,1), sa=Math.sqrt(1-ca*ca), pv=tv[5].copy(L.pole).addScaledVector(d,-L.pole.dot(d)).normalize(); L.kn.copy(L.hp).addScaledVector(d,L.L1*ca).addScaledVector(pv,L.L1*sa);
      frameQ(qa,L.d1,X1,tv[6].copy(L.kn).sub(L.hp),L.pole); put(L.h,qa); frameQ(qa,L.d2,X1,tv[6].copy(L.an).sub(L.kn),L.pole); put(L.n,qa); eul(qa,L.out,0,0); put(L.f,qa); }
    if(P.limbs) P.limbs(api,dt,t); S.init=true; if(first) api.step(0,rider,lady,mate,talk,ask); /* (once more: the trunk now knows where the head looks) */ };
  /* back to the pose in which he was built */
  api.rest=()=>{ for(let i=1;i<N;i++){ bone(i).position.copy(off[i]); bone(i).quaternion.identity(); } };
  return api; }

/* ---------------- what the game calls ----------------
   root stays at the world's origin without turning; set(who, x, y, z, heading): his feet, and the way he faces as atan2(z, x) in the world; team(r, g, b): the linear colour of the shirts and the cap;
   update(dt, t, st): st = {rider:[x,y,z], lady:[x,y,z], talk:0..1, ask:0..1} */
export async function createCrew(o){ o=o||{}; const THREE=o.THREE, T0=now0(), opt={lite:!!o.lite,seed:o.seed||7}; let D=null, how="page";
  if(o.worker!==false&&typeof Worker!=="undefined"&&typeof OffscreenCanvas!=="undefined"&&typeof document!=="undefined"){ try{ D=await viaWorker(opt); how="worker"; }catch(e){ D=null; } }
  if(!D) D=await buildCrew(opt);
  const A=assemble(THREE,D), M=[mover(THREE,0,A.bones,A.T[0],opt.seed),mover(THREE,1,A.bones,A.T[1],opt.seed)], at=[[0,0,-1,0],[0,0,1,0]], V=()=>new THREE.Vector3(), rider=[V(),V()], lady=[V(),V()], mate=[V(),V()], seen={r:[2.4,1.6,0],l:[2.8,1.56,-0.6]}; let warned=0, still=true;
  const to=(v,p,q)=>{ const c=Math.cos(p[3]), s=Math.sin(p[3]), x=q[0]-p[0], z=q[2]-p[2]; return v.set(c*x+s*z,q[1]-p[1],c*z-s*x); };                               // from the world into his own space
  const tall=[A.T[0].head.at[1],A.T[1].head.at[1]], mt=[0,0,0], info={ name:"crew", tris:D.I.length/3, calls:1, verts:D.n, bones:A.bones.length, how, work:D.work, parts:D.parts, count:D.count, tags:D.tag, texMB:+(AW*AH*4*1.33/1048576).toFixed(1), ms:0 };
  const place=k=>{ const p=at[k], b=A.bones[k*NB]; b.position.set(p[0],p[1],p[2]); b.rotation.set(0,-p[3],0); };
  const step=(dt,st)=>{ const R=st&&st.rider||seen.r, L=st&&st.lady||seen.l; for(let k=0;k<2;k++){ const q=at[1-k]; to(rider[k],at[k],R); to(lady[k],at[k],L); mt[0]=q[0]; mt[1]=q[1]+tall[1-k]; mt[2]=q[2]; to(mate[k],at[k],mt); M[k].step(dt,rider[k],lady[k],mate[k],st&&+st.talk||0,st&&+st.ask||0); } };
  const C={ root:A.root, info, mesh:A.mesh, bones:A.bones,
    set(who,x,y,z,heading){ const p=at[who?1:0]; p[0]=x; p[1]=y; p[2]=z; p[3]=heading||0; place(who?1:0); if(still){ M[0].S.init=M[1].S.init=false; step(0,null); } },
    team(r,g,b){ const q=(v,d)=>clamp(isFinite(v)?v:d,0.018,0.62); A.LU.team.value.set(q(r,0.02),q(g,0.09),q(b,0.5)); },
    update(dt,t,st){ try{ if(still){ still=false; M[0].S.init=M[1].S.init=false; } step(clamp(dt||0,0,0.1),st); }catch(e){ if(!warned){ warned=1; try{ console.warn("crew",e); }catch(x){} } } },
    bind(){ for(const m of M) m.rest(); },
    dispose(){ if(A.root.parent) A.root.parent.remove(A.root); A.ge.dispose(); A.mat.dispose(); A.tex.dispose(); A.skel.dispose&&A.skel.dispose(); } };
  place(0); place(1); step(0,null); info.ms=Math.round(now0()-T0); A.root.userData.info=info; return C; }
