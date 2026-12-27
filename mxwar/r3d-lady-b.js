/* MOTOCROSS WAR 3D - THE LADY REPORTER, A REAL HUMAN BEING (team B, 2026-12-27; the owner: "Stop making people look like blocks. The interview process, like, it should be a lady standing there interviewing, lady's voice interviewing.")
   VICTORIA MYERS, a made-up woman of about thirty (no likeness to anybody real), a TV reporter in the paddock: 5 foot 5, 115 pounds, a 29 inch waist, straight blonde hair, blue eyes; a white V-neck T-shirt, black yoga pants, ankle boots, a pass on a cord,
   a small ear piece, a hand microphone and a few cue cards.
   Everything is made here, by code, when she is first needed: no file is loaded, no model is downloaded.
   HOW SHE IS MADE: every part of the body is a smooth shape given by a signed distance: the face and the trunk are lofts (at each height a width, a front, a back and a roundness, taken from the measures of a real figure), the features (lids, nose, lips, cheekbones, chin, neck, bust,
   shoulders, seat, thighs, knees, calves, boots) are melted into them; the skin is found by casting rays from inside the part and keeping the outermost crossing, ring by ring (no boxes, no cylinders, no hard joints); the arms and fingers are tubes of real cross sections.
   The measures (cm): shoulders 40, waist 26.5 wide, hips 34.5, upper arm 8.2, forearm 7, wrist 5.2, hand 17, thigh 17, knee 11, ankle 7, head 22 high and 14.5 wide, neck 10 wide and 8 to be seen, inside leg 78.
   The face: eyeballs (white, iris, pupil, a cornea that catches the light), lids cut as an almond with their rows of vertices along the margins (the upper lid closes in a blink), lashes, brows, a nose with nostrils, lips that open with her voice (a jaw), a smile (the corners,
   the cheeks and the upper lip move), teeth, ears.
   One skeleton moves it all on the graphics chip (a SkinnedMesh): one draw call for the body and its clothes, one for the hair (sheets and strands that move a little) and one for the soft shadow under her feet. Textures are drawn here on a 1024 canvas.
   Light: the skin wraps the light round its edges and warms in the shade (a little of what skin does), the eyes and lips are wet, the hair has its own sheen along the strands, the cloth is matt; the hollows carry their own shade, baked once from the shapes, so the
   Fire TV picture (no real shadows) still has depth; on the better pictures she casts and receives the real shadows.
   createLady({THREE, lite, kind, seed}) -> {root, update(dt, t, st), hand, dispose(), ownMic:true, info}
     root: stands on the ground at the origin and looks along +x (her right is +z); hand: the object at the grip of her microphone (it is drawn in her hand: ownMic tells the stage not to draw its own);
     st = {ask: she speaks 0..1, talk: he speaks 0..1, level: the loudness of the voice now 0..1, go: 0 microphone at her mouth .. 1 at his, mouth: [x, y, z] his mouth in the world, nod}.
   What she does: like a reporter on TV she stands half turned between him and the lens (the lens does not move: she turns; seen from the other side she is her own mirror image, so the microphone is always in the hand next to him), the weight on one leg; she breathes,
   blinks every 3 to 6 s, looks at his face (small jumps of the eyes) and, when the lens is on her, now and then into it, smiles, nods and tilts her head while he talks, raises her brows and opens her lips with her own voice, and carries the microphone from her chin to
   his mouth and back in one smooth arc. Nothing is allocated in a frame; the model, the race and the saved races are never touched; every choice is a hash of the seed (no Math.random). */
const PI=Math.PI, TAU=2*PI, D2R=PI/180;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const pause=()=>new Promise(r=>setTimeout(r,0));
const dist3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]), sub3=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]], dot3=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
const cross3=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]], nrm3=p=>{ const l=Math.hypot(p[0],p[1],p[2])||1; return [p[0]/l,p[1]/l,p[2]/l]; };
const gs=(x,c,w)=>{ const u=(x-c)/w; return Math.exp(-u*u); };

/* ---------------- signed distances (metres; a design frame: x = across (+ her right), y = up, z = forward) ---------------- */
function sdE(x,y,z,cx,cy,cz,rx,ry,rz){ const X=(x-cx)/rx, Y=(y-cy)/ry, Z=(z-cz)/rz, k0=Math.sqrt(X*X+Y*Y+Z*Z), k1=Math.sqrt(X*X/(rx*rx)+Y*Y/(ry*ry)+Z*Z/(rz*rz)); return k0*(k0-1)/(k1||1e-9); }
function sdS(x,y,z,cx,cy,cz,r){ const X=x-cx, Y=y-cy, Z=z-cz; return Math.sqrt(X*X+Y*Y+Z*Z)-r; }
function sdC(x,y,z,ax,ay,az,bx,by,bz,ra,rb){ const px=x-ax, py=y-ay, pz=z-az, ux=bx-ax, uy=by-ay, uz=bz-az, h=clamp((px*ux+py*uy+pz*uz)/(ux*ux+uy*uy+uz*uz),0,1), dx=px-ux*h, dy=py-uy*h, dz=pz-uz*h; return Math.sqrt(dx*dx+dy*dy+dz*dz)-(ra+(rb-ra)*h); }
function sdB(x,y,z,cx,cy,cz,hx,hy,hz,r){ const qx=Math.abs(x-cx)-hx+r, qy=Math.abs(y-cy)-hy+r, qz=Math.abs(z-cz)-hz+r, mx=Math.max(qx,0), my=Math.max(qy,0), mz=Math.max(qz,0); return Math.sqrt(mx*mx+my*my+mz*mz)+Math.min(Math.max(qx,qy,qz),0)-r; }
const smin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*0.25; }, smax=(a,b,k)=>-smin(-a,-b,k);
/* a smooth curve through rows (their first number is the height, rising), sampled finely once: c(y) the value, c.d(y) its slope */
function curve(rows,k){ const n=rows.length, ys=rows.map(r=>r[0]), vs=rows.map(r=>r[k]), N=400, y0=ys[0], y1=ys[n-1], h=(y1-y0)/N, A=new Float64Array(N+2), sl=i=>(vs[i+1]-vs[i])/(ys[i+1]-ys[i]);
  const m=vs.map((v,i)=>i===0?sl(0):i===n-1?sl(n-2):(sl(i)*(ys[i]-ys[i-1])+sl(i-1)*(ys[i+1]-ys[i]))/(ys[i+1]-ys[i-1]));
  let j=0; for(let i=0;i<N+2;i++){ const y=Math.min(y1,y0+h*i); while(j<n-2&&y>ys[j+1]) j++; const L=ys[j+1]-ys[j], t=(y-ys[j])/L, t2=t*t, t3=t2*t; A[i]=(2*t3-3*t2+1)*vs[j]+(t3-2*t2+t)*L*m[j]+(3*t2-2*t3)*vs[j+1]+(t3-t2)*L*m[j+1]; }
  const f=y=>{ const q=clamp((y-y0)/h,0,N), i=q|0; return A[i]+(A[i+1]-A[i])*(q-i); }; f.d=y=>{ if(y<=y0||y>=y1) return 0; const i=((y-y0)/h)|0; return (A[i+1]-A[i])/h; }; return f; }
/* a loft: rows [height, half width, front, back, roundness (2 = an ellipse, more = squarer), the depth where it is widest] -> a distance (x >= 0: both sides are alike) */
function loft(T){ const W=curve(T,1), F=curve(T,2), K=curve(T,3), N=curve(T,4), C=curve(T,5);
  return (x,y,f)=>{ const w=W(y), c=C(y), n=N(y), fr=f>=c, D=fr?F(y)-c:c-K(y), A=x/w, u=(f-c)/D, An=A>1e-4?Math.pow(A,n):0, k=Math.sqrt(An+u*u)||1e-6;
    const gx=A>1e-4?0.5*n*An/A/w/k:0, gf=u/D/k, gy=(0.5*n*An*W.d(y)/w+u*u*(fr?F.d(y):-K.d(y))/D)/k; return (k-1)/Math.max(Math.sqrt(gx*gx+gf*gf+gy*gy),0.5/Math.max(w,D)); }; }
/* the outermost crossing of a ray from (o) along (d): marched in from t0 (the shapes are solid; the skin is where the ray last leaves them) */
function hitOut(F,ox,oy,oz,dx,dy,dz,t0){ let t=t0, d=F(ox+dx*t,oy+dy*t,oz+dz*t); if(d<0) return t0;
  for(let k=0;k<600&&t>0;k++){ const st=clamp(d*0.8,0.0003,0.0045), tn=t-st, dn=F(ox+dx*tn,oy+dy*tn,oz+dz*tn);
    if(dn<0){ let lo=tn, hi=t; for(let j=0;j<12;j++){ const m=(lo+hi)/2; if(F(ox+dx*m,oy+dy*m,oz+dz*m)<0) lo=m; else hi=m; } return (lo+hi)/2; } t=tn; d=dn; }
  return 0.002; }
/* from a point inside out along (d) to the first crossing, at most qm */
function hitIn(F,ox,oy,oz,dx,dy,dz,qm){ let q=0.002, d=F(ox+dx*q,oy+dy*q,oz+dz*q); if(d>0) return q; while(q<qm){ const st=clamp(-d*0.8,0.0006,0.005), n=Math.min(qm,q+st); const e=F(ox+dx*n,oy+dy*n,oz+dz*n); if(e>0){ let lo=q, hi=n; for(let j=0;j<11;j++){ const m=(lo+hi)/2; if(F(ox+dx*m,oy+dy*m,oz+dz*m)>0) hi=m; else lo=m; } return (lo+hi)/2; } q=n; d=e; } return qm; }
function grad(F,x,y,z,o,w){ const e=w||0.00025; let gx=F(x+e,y,z)-F(x-e,y,z), gy=F(x,y+e,z)-F(x,y-e,z), gz=F(x,y,z+e)-F(x,y,z-e); const l=Math.sqrt(gx*gx+gy*gy+gz*gz)||1; o[0]=gx/l; o[1]=gy/l; o[2]=gz/l; return o; }
/* onto the surface: a few Newton steps along the gradient */
function snap(F,p,off){ const g=[0,0,0]; for(let k=0;k<8;k++){ const d=F(p[0],p[1],p[2])-(off||0); if(Math.abs(d)<2e-5) break; grad(F,p[0],p[1],p[2],g); p[0]-=g[0]*d; p[1]-=g[1]*d; p[2]-=g[2]*d; } return p; }
/* the outline of a shape in the upright half plane at the azimuth th round a line that leans with the height (its depth ax(y)): walked down from (r, y) in steps of ds until stop(r, y) */
function trace(F,th,ax,r,y,stop,ds){ const s=Math.sin(th), c=Math.cos(th), D=(q,h)=>F(s*q,h,ax(h)+c*q), out=[], e=0.0006; let tr=0, ty=-1;
  for(let k=0;k<420;k++){ let d=D(r,y), gr=(D(r+e,y)-d)/e, gy=(D(r,y+e)-d)/e, g2=gr*gr+gy*gy||1; r-=gr*d/g2; y-=gy*d/g2; d=D(r,y); g2=gr*gr+gy*gy||1; r-=gr*d/g2; y-=gy*d/g2; out.push([r,y]); if(stop(r,y)) break;
    const l=Math.sqrt(g2); let a=gy/l, b=-gr/l; if(a*tr+b*ty<0){ a=-a; b=-b; } tr=a; ty=b; r+=a*ds; y+=b*ds; } return out; }
/* n+1 places along a walked outline between two of its points (as fractions of an index), closer together where it bends (K) */
function along(L,i0,i1,n,K){ const W=[0], m=Math.max(1,Math.ceil(i1-i0)*2), at=x=>{ const i=Math.min(L.length-2,Math.max(0,x|0)), u=x-i; return [lerp(L[i][0],L[i+1][0],u),lerp(L[i][1],L[i+1][1],u)]; }, bend=x=>{ const a=at(Math.max(0,x-2)), b=at(x), c=at(Math.min(L.length-1,x+2)); const u=[b[0]-a[0],b[1]-a[1]], v=[c[0]-b[0],c[1]-b[1]], lu=Math.hypot(u[0],u[1])||1e-9, lv=Math.hypot(v[0],v[1])||1e-9; return Math.acos(clamp((u[0]*v[0]+u[1]*v[1])/(lu*lv),-1,1)); };
  for(let k=1;k<=m;k++) W.push(W[k-1]+1+K*bend(lerp(i0,i1,(k-0.5)/m))); const out=[]; let j=0; for(let k=0;k<=n;k++){ const tg=W[m]*k/n; while(j<m-1&&W[j+1]<tg) j++; const u=clamp((tg-W[j])/((W[j+1]-W[j])||1e-9),0,1); out.push(at(lerp(i0,i1,(j+u)/m))); } return out; }
/* n+1 values from a to b, closer together where dens is high */
function spread(a,b,n,dens){ const K=600, c=[0]; for(let i=1;i<=K;i++) c.push(c[i-1]+dens(lerp(a,b,(i-0.5)/K))); const tot=c[K], out=[]; let j=0; for(let i=0;i<=n;i++){ const tg=tot*i/n; while(j<K-1&&c[j+1]<tg) j++; const f=c[j+1]>c[j]?clamp((tg-c[j])/(c[j+1]-c[j]),0,1):0; out.push(lerp(a,b,(j+f)/K)); } return out; }

/* ---------------- the builder: one geometry, every attribute the body needs ---------------- */
class Geo{
  constructor(){ this.P=[]; this.N=[]; this.U=[]; this.C=[]; this.SI=[]; this.SW=[]; this.S=[]; this.T=[]; this.I=[]; this.n=0; this.tag=[]; }
  /* p, n: model space; uv; c colour (linear multiplier); w: [[bone, weight] ...]; s: [roughness, metalness, skin]; tg: a strand's direction (hair) */
  v(p,n,uv,c,w,s,tg,tag){ this.P.push(p[0],p[1],p[2]); this.N.push(n[0],n[1],n[2]); this.U.push(uv[0],uv[1]); this.C.push(c[0],c[1],c[2]);
    const q=w.filter(e=>e[1]>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4); let s0=0; for(const e of q) s0+=e[1]; s0=s0||1; for(let k=0;k<4;k++){ const e=q[k]; this.SI.push(e?e[0]:0); this.SW.push(e?e[1]/s0:0); }
    this.S.push(s[0],s[1],s[2]); if(tg) this.T.push(tg[0],tg[1],tg[2]); else this.T.push(0,1,0); this.tag.push(tag|0); return this.n++; }
  tri(a,b,c){ this.I.push(a,b,c); }
  quad(a,b,c,d){ this.I.push(a,b,c,a,c,d); }
  /* what can never be seen: the triangles from i0 to i1 whose corners all pass the test (in the body's own frame: across, up, forward) are thrown away */
  cull(i0,i1,hid){ const I=this.I, P=this.P, out=[]; for(let k=i0;k<i1;k+=3){ let all=true; for(let q=0;q<3&&all;q++){ const v=I[k+q]*3; all=hid(P[v+2],P[v+1],P[v]); } if(!all) out.push(I[k],I[k+1],I[k+2]); } const n=i1-i0-out.length; if(n){ const rest=I.slice(i1); I.length=i0; for(const v of out) I.push(v); for(const v of rest) I.push(v); } return n; }
  /* every triangle faces the way its vertices' normals say (the builders do not have to care about the winding) */
  orient(i0){ const P=this.P, N=this.N, I=this.I; for(let k=i0;k<I.length;k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, s=nx*(N[a]+N[b]+N[c])+ny*(N[a+1]+N[b+1]+N[c+1])+nz*(N[a+2]+N[b+2]+N[c+2]); if(s<0){ const t=I[k+1]; I[k+1]=I[k+2]; I[k+2]=t; } } }
  /* points that lie within a few hundredths of a millimetre of each other become one place that moves as one (the two ends of a ring, the corners of the mouth): no pinholes */
  weld(){ const P=this.P, m=new Map(), e=3e-5, c=1e-4, K=(i,j,k)=>i*73856093^j*19349663^k*83492791; for(let v=0;v<this.n;v++){ const x=P[v*3], y=P[v*3+1], z=P[v*3+2], i=Math.floor(x/c), j=Math.floor(y/c), k=Math.floor(z/c); let q=-1;
      for(let a=-1;a<=1&&q<0;a++) for(let b=-1;b<=1&&q<0;b++) for(let d=-1;d<=1&&q<0;d++){ const L=m.get(K(i+a,j+b,k+d)); if(L) for(const w of L) if(Math.abs(P[w*3]-x)<e&&Math.abs(P[w*3+1]-y)<e&&Math.abs(P[w*3+2]-z)<e&&(this.tag[w]===this.tag[v]||(this.tag[w]===1&&this.tag[v]===18))){ q=w; break; } }
      if(q>=0){ for(let a=0;a<3;a++) P[v*3+a]=P[q*3+a]; for(let a=0;a<4;a++){ this.SI[v*4+a]=this.SI[q*4+a]; this.SW[v*4+a]=this.SW[q*4+a]; } } else { const h=K(i,j,k), L=m.get(h); if(L) L.push(v); else m.set(h,[v]); } } }
  /* smooth normals from the faces (vertices at one place share one normal: no seams) */
  smooth(v0,i0){ const P=this.P, N=this.N, I=this.I, key=new Map(), acc=new Map();
    const kOf=i=>Math.round(P[i*3]*20000)+","+Math.round(P[i*3+1]*20000)+","+Math.round(P[i*3+2]*20000);
    for(let k=i0;k<I.length;k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      for(const i of [I[k],I[k+1],I[k+2]]){ if(i<v0) continue; let kk=key.get(i); if(!kk){ kk=kOf(i); key.set(i,kk); } let s=acc.get(kk); if(!s){ s=[0,0,0]; acc.set(kk,s); } s[0]+=nx; s[1]+=ny; s[2]+=nz; } }
    for(let i=v0;i<this.n;i++){ const s=acc.get(key.get(i)||kOf(i)); if(!s) continue; const l=Math.hypot(s[0],s[1],s[2])||1; N[i*3]=s[0]/l; N[i*3+1]=s[1]/l; N[i*3+2]=s[2]/l; } }
}

/* ---------------- the atlas (one 1024 canvas; rects in its pixels: x, y, w, h) ---------------- */
const AT=1024;
const RC={ head:[0,0,512,512], lash:[512,224,256,32],
  hair:[512,0,512,224], cardS:[512,896,512,128],
  strap:[768,224,256,16], dark:[768,240,64,16], white:[832,240,64,16], eye:[512,256,128,128], teeth:[640,256,128,48], mouth:[640,304,64,16], skin:[640,320,128,64], pass:[768,256,128,128], mic:[896,256,128,64], boot:[896,320,128,64],
  chest:[512,384,256,256], arm:[768,384,128,256], cards:[896,384,128,96], nail:[896,480,64,32], shirt:[0,512,512,288], pants:[512,640,512,256], sleeve:[0,800,256,96], rib:[256,800,256,32], hand:[0,896,256,128] };
/* (a margin inside each rect: the small pictures of the far view would mix in the neighbour's colour) */
const UV=(r,s,t)=>{ const g=Math.max(0.5,Math.min(3,r[2]*0.03,r[3]*0.03)); return [(r[0]+g+clamp(s,0,1)*(r[2]-2*g))/AT, 1-(r[1]+g+clamp(t,0,1)*(r[3]-2*g))/AT]; };

/* ---------------- who she is: measures and colours (sRGB) ---------------- */
function personOf(kind,seed){
  const r=rng(hash("lady-b|"+kind+"|"+seed));
  return { kind:kind||"reporter", seed:seed|0, r:r,
    skin:[0.820,0.640,0.545], cheek:[0.875,0.505,0.465], shade:[0.60,0.40,0.32], lite:[0.95,0.82,0.72],
    lip:[0.815,0.475,0.460], brow:[0.50,0.375,0.255],
    iris:[0.215,0.400,0.610], irisIn:[0.460,0.650,0.800],

    hairC:[0.790,0.645,0.445], hairHi:[0.960,0.880,0.700], hairLo:[0.520,0.385,0.245],

    shirt:[0.845,0.845,0.858], pants:[0.255,0.258,0.285], boot:[0.41,0.27,0.175], strap:[0.10,0.22,0.50], flag:[0.92,0.92,0.94] }; }

/* ---------------- the skeleton: joints in model space (x forward, y up, z her right); she is built with the arms half way to where she holds them: the right one half raised, both elbows bent ---------------- */
const H0=[0.0,1.527,0.0];   /* the middle between the ear canals: the head's design origin */
/* the eye: how far from the middle, how high, how far forward its centre is, its radius */
const EYE={ a:0.0322, y:0.0122, f:0.0620, R:0.0159 };
const BONES=[ // name, parent, joint
  ["root",-1,[0,0,0]], ["hips",0,[0,0.930,0]], ["spine",1,[-0.010,1.035,0]], ["chest",2,[-0.016,1.165,0]], ["neck",3,[-0.032,1.375,0]], ["head",4,[-0.012,1.497,0]],
  ["jaw",5,[0.010,1.515,0]], ["eyeL",5,[EYE.f,H0[1]+EYE.y,-EYE.a]], ["eyeR",5,[EYE.f,H0[1]+EYE.y,EYE.a]], ["lidL",5,[EYE.f,H0[1]+EYE.y,-EYE.a]], ["lidR",5,[EYE.f,H0[1]+EYE.y,EYE.a]], ["brow",5,[0.075,1.559,0]],
  ["clavL",3,[0.004,1.349,-0.018]], ["armL",12,[-0.010,1.305,-0.155]], ["foreL",13,[0.0046,1.0312,-0.2132]], ["handL",14,[0.1689,0.8669,-0.1784]],
  ["clavR",3,[0.004,1.349,0.018]], ["armR",16,[-0.010,1.305,0.155]], ["foreR",17,[0.1750,1.0995,0.1998]], ["handR",18,[0.4093,1.0873,0.1880]],
  ["thighL",1,[0.0,0.872,-0.086]], ["shinL",20,[0.006,0.468,-0.0715]], ["footL",21,[-0.006,0.078,-0.069]],
  ["thighR",1,[0.0,0.872,0.086]], ["shinR",23,[0.006,0.468,0.0715]], ["footR",24,[-0.006,0.078,0.069]],
  ["smL",5,[0.080,1.4775,-0.0255]], ["smR",5,[0.080,1.4775,0.0255]], ["ckL",5,[0.068,1.515,-0.037]], ["ckR",5,[0.068,1.515,0.037]], ["lipU",5,[0.095,1.482,0]],
  ["pass",3,[0.150,1.165,0]],
  ["hairF",3,[0.030,1.352,0.090]], ["hairK",3,[-0.095,1.362,0]] ];
const B={}; BONES.forEach((b,i)=>{ B[b[0]]=i; });

/* ---------------- the head (design frame round H0: x = her right, y up, z forward) ---------------- */
/* the opening of the eye between the lid margins, in the eye's front view: mm on a sphere of ERS mm round the eye's centre (X outward, Y up). s 0 = the inner corner, 1 = the outer one, which sits 3 mm higher;
   the upper lid covers the top of the iris by about a millimetre, the lower lid just touches its bottom */
const ERS=17.6, EM={ x0:-15.6, x1:16.0, y0:-1.7, y1:2.7, up:6.7, dn:5.5 };
function bumpOf(s,ex,pw){ if(s<=0) return 3*s; if(s>=1) return 3*(1-s); return Math.pow(Math.sin(PI*Math.pow(s,ex)),pw); }
function lidY(s,up){ const y0=lerp(EM.y0,EM.y1,s); return up?y0+EM.up*bumpOf(s,0.88,0.74):y0-EM.dn*bumpOf(s,1.14,1.0); }
/* how far a point (eye-local metres: x outward, y up, z forward) is outside the opening, in mm of the front view (negative inside); and where it is along it (s) */
function eyeOpen(xl,yl,zl){ const r=Math.sqrt(xl*xl+yl*yl+zl*zl)||1e-9, X=xl/r*ERS, Y=yl/r*ERS, s=(X-EM.x0)/(EM.x1-EM.x0); return Math.max(Y-lidY(s,true), lidY(s,false)-Y); }
function eyeS(xl,yl,zl){ const r=Math.sqrt(xl*xl+yl*yl+zl*zl)||1e-9; return [(xl/r*ERS-EM.x0)/(EM.x1-EM.x0), yl/r*ERS]; }
/* the line of the mouth: its corners a little up (she is friendly at rest) */
const MW=0.0250, mouthY=a=>{ const q=Math.min(1.10,Math.abs(a)/MW); return -0.0517+0.0021*q*q; };
const sOfThP=th=>{ let lo=-1, hi=1; for(let k=0;k<26;k++){ const m=(lo+hi)/2; if(PI*m*(0.40+0.60*m*m)<th) lo=m; else hi=m; } return (lo+hi)/2; };
/* the face as a loft: height over the ear canal, half width, the middle's depth (without the nose and the lips), back, roundness, the depth where it is widest */
const FACE=[ [-0.106,0.0136,0.0630,-0.030,2.00,-0.004], [-0.097,0.0212,0.0806,-0.030,2.02,-0.004], [-0.088,0.0282,0.0880,-0.030,2.04,-0.004], [-0.078,0.0346,0.0902,-0.030,2.06,-0.004], [-0.068,0.0406,0.0886,-0.030,2.06,-0.002], [-0.058,0.0466,0.0895,-0.030,2.08,0.001],
  [-0.048,0.0520,0.0905,-0.030,2.12,0.005], [-0.036,0.0578,0.0895,-0.030,2.20,0.008], [-0.024,0.0618,0.0876,-0.030,2.34,0.009], [-0.012,0.0642,0.0858,-0.030,2.46,0.008], [0.000,0.0658,0.0852,-0.030,2.50,0.004], [0.014,0.0664,0.0866,-0.030,2.62,-0.002],
  [0.028,0.0670,0.0893,-0.030,2.85,-0.004], [0.042,0.0674,0.0893,-0.030,2.95,-0.004], [0.060,0.0662,0.0850,-0.030,2.95,-0.004], [0.080,0.0600,0.0738,-0.030,2.80,-0.004], [0.100,0.0480,0.0520,-0.030,2.50,-0.004], [0.112,0.0330,0.0300,-0.030,2.20,-0.004] ];
/* the neck (head frame), the same shape for the head and the trunk */
const neckD=(x,y,f)=>{ let d=sdC(x/1.04,y,f, 0,-0.055,-0.022, 0,-0.190,-0.036, 0.0452,0.0490); d=smin(d, sdC(x,y,f, 0.0418,-0.046,-0.0145, 0.0300,-0.112,0.0006, 0.0080,0.0082), 0.012); d=smin(d, sdC(x,y,f, 0.0300,-0.112,0.0006, 0.0122,-0.178,0.0046, 0.0082,0.0072), 0.012); return d; };   // (the two cords from behind the ears to the breast bone: they stand out when she turns her head)
/* the head as one distance; cav: with the openings of the eyes and the mouth; plain: without the line of the mouth (for the walk down the front) */
function headSDF(cav,plain){
  const ea=EYE.a, ey=EYE.y, ef=EYE.f, Re=EYE.R, FL=loft(FACE);
  return function(a,y,f){ const x=a<0?-a:a; let d;
    d=smax(FL(x,y,f), y-0.106, 0.020);
    d=smax(d, (-0.0580-0.4900*f-y)*0.8980, 0.0130);                              // the jaw's lower edge, from the ear down to the chin
    d=smin(d, sdE(x,y,f, 0,0.034,-0.010, 0.0722,0.0912,0.0865), 0.022);          // the skull
    if(f>-0.01){
      d=smin(d, sdE(x,y,f, 0.0355,-0.0170,0.0612, 0.0210,0.0195,0.0190), 0.020); // the cheeks
      d=smin(d, sdC(x,y,f, 0.0440,-0.0010,0.0480, 0.0580,0.0010,0.0140, 0.0082,0.0072), 0.018);   // the cheekbones
      if(f>0.035){
        d=smin(d, sdE(x,y,f, 0,-0.0815,0.0766, 0.0122,0.0108,0.0142), 0.018);    // the chin
        d=smax(d, -sdE(x,y,f, ea+0.0020,ey-0.0005,0.1022, 0.0245,0.0152,0.0300), 0.0130);         // the eye's socket
        d=smin(d, sdS(x,y,f, ea,ey,ef, Re+0.0013), 0.0050);                       // the lids round the eyeball
        d=smin(d, sdC(x,y,f, 0,0.0100,0.0755, 0,-0.0210,0.0875, 0.0052,0.0086), 0.0095);         // the body of the nose
        d=smin(d, sdC(x,y,f, 0,0.0190,0.0812, 0,-0.0140,0.0998, 0.0042,0.0049), 0.0085);         // its bridge
        d=smin(d, sdS(x,y,f, 0.0011,-0.0182,0.1034, 0.0051), 0.0085);             // its tip
        d=smin(d, sdE(x,y,f, 0.0093,-0.0252,0.0900, 0.0039,0.0049,0.0080), 0.0090); // its wings
        d=smin(d, sdE(x,y,f, 0,-0.0272,0.0955, 0.0036,0.0040,0.0080), 0.0070);   // the columella
        /* (the nostrils are painted: at the lens' distance they are two or three pixels) */
        if(y<-0.030&&y>-0.075){ const f2=f+13.75*x*x, q=Math.min(1.10,x/MW), y2=y-0.0021*q*q;     // (the lips lie round the arch of the teeth, their corners a little up)
          d=smin(d, sdE(x,y,f2, 0,-0.0385,0.0900, 0.0125,0.0075,0.0060), 0.0070);  // above the lip
          d=smin(d, sdE(x,y2,f2, 0,-0.0464,0.0905, 0.0244,0.0067,0.0074), 0.0045); // the upper lip
          d=smin(d, sdE(x,y2,f2, 0,-0.0580,0.0892, 0.0208,0.0074,0.0080), 0.0046); // the lower lip
          if(!plain) d=smax(d, -sdE(x,y2,f2, 0,-0.0517,0.0995, 0.0228,0.0006,0.0140), 0.0016); }              // the line of the mouth
      } }
    d=smin(d, sdC(x/1.25,y,f, 0,-0.0770,0.0560, 0,-0.0690,0.0060, 0.0165,0.0200), 0.016);         // the soft floor between the two sides of the jaw
    d=smin(d, neckD(x,y,f), lerp(0.016,0.011,sst(-0.030,0.010,f)));              // the neck
    if(cav&&f>0.05){
      /* the eyes' openings: from the lid margins in to 4 mm inside the eyeball */
      for(let side=-1;side<=1;side+=2){ const xl=(a-side*ea)*side, yl=y-ey, zl=f-ef; if(zl<-0.004||yl>0.016||yl<-0.016||xl>0.020||xl<-0.020) continue; const r=Math.sqrt(xl*xl+yl*yl+zl*zl);
        d=smax(d,-Math.max(eyeOpen(xl,yl,zl)*0.001*r/(ERS*0.001), (Re-0.004)-r, r-(Re+0.0062), -zl-0.003),0.0006); }
      /* the mouth: a slot between the lips, 2.5 cm deep */
      if(x<0.03&&y<-0.040&&y>-0.062&&f>0.066) d=smax(d,-Math.max(Math.abs(y-mouthY(a))-0.00025, x-0.0222, 0.0700-f),0.0008);
    }
    return d; }; }

/* ---------------- the trunk (frame: x across, y up from the ground, z forward) ---------------- */
const HEMY=0.983, YBAND=1.004, SLV=0.104;   /* the hem of the shirt; the top of the pants under it (their waistband ends 4 cm below the hem); the length of the sleeve */
const TRUNK=[ [0.80,0.1580,0.0820,-0.0920,2.20,-0.006], [0.84,0.1670,0.0890,-0.1000,2.25,-0.006], [0.88,0.1668,0.0940,-0.1020,2.30,-0.006], [0.92,0.1625,0.0960,-0.1000,2.30,-0.005], [0.96,0.1495,0.0955,-0.0955,2.30,-0.003], [1.00,0.1365,0.0940,-0.0910,2.30,0.000],
  [1.04,0.1326,0.0948,-0.0906,2.30,0.000], [1.08,0.1312,0.0935,-0.0930,2.30,-0.002], [1.12,0.1360,0.0950,-0.1000,2.20,-0.004], [1.16,0.1405,0.0945,-0.1065,2.10,-0.008], [1.20,0.1430,0.0905,-0.1105,2.05,-0.012], [1.24,0.1435,0.0815,-0.1110,2.05,-0.016],
  [1.28,0.1410,0.0650,-0.1055,2.05,-0.020], [1.31,0.1330,0.0490,-0.0965,2.05,-0.022], [1.335,0.1130,0.0320,-0.0850,2.05,-0.026] ];
const TL=loft(TRUNK);
/* a leg as a loft (height, half width, front, back, roundness, the depth where it is widest) round a line that comes in a little toward the foot */
const LEG=[ [0.060,0.0335,0.0285,-0.0435,2.05,-0.008], [0.100,0.0342,0.0290,-0.0448,2.05,-0.008], [0.135,0.0346,0.0298,-0.0462,2.05,-0.009], [0.170,0.0362,0.0312,-0.0492,2.05,-0.010], [0.210,0.0402,0.0334,-0.0552,2.05,-0.011], [0.250,0.0452,0.0360,-0.0618,2.05,-0.012], [0.300,0.0510,0.0402,-0.0688,2.05,-0.013],
  [0.345,0.0534,0.0446,-0.0708,2.05,-0.012], [0.385,0.0526,0.0492,-0.0662,2.05,-0.008], [0.420,0.0518,0.0546,-0.0590,2.10,-0.002], [0.450,0.0530,0.0612,-0.0535,2.15,0.004], [0.475,0.0546,0.0650,-0.0510,2.20,0.007], [0.500,0.0558,0.0668,-0.0518,2.15,0.008], [0.530,0.0584,0.0692,-0.0548,2.10,0.008], [0.580,0.0650,0.0745,-0.0610,2.10,0.006],
  [0.640,0.0726,0.0802,-0.0690,2.10,0.004], [0.700,0.0788,0.0846,-0.0762,2.10,0.002], [0.760,0.0836,0.0862,-0.0832,2.10,0.000], [0.800,0.0852,0.0850,-0.0876,2.10,-0.002], [0.840,0.0850,0.0800,-0.0880,2.10,-0.004], [0.880,0.0800,0.0700,-0.0800,2.10,-0.005], [0.910,0.0700,0.0550,-0.0650,2.10,-0.005] ];
const LEGX=curve([[0.060,0.0690],[0.170,0.0697],[0.345,0.0712],[0.470,0.0716],[0.600,0.0762],[0.700,0.0800],[0.800,0.0866],[0.880,0.0880],[0.910,0.0880]],1), LGL=loft(LEG);
/* the leg and the seat of one side (x may be negative: the inner side) */
const sideD=(x,y,f)=>{ let d=smax(LGL(Math.abs(x-LEGX(y)),y,f), y-0.905, 0.030); if(y>0.70) d=smin(d, sdE(x,y,f, 0.0690,0.862,-0.0610, 0.0745,0.0800,0.0790), 0.030); return d; };
const hipD=(x,y,f)=>{ let d=smax(TL(x,y,f), 0.850-y, 0.040); d=smin(d, sdE(x,y,f, 0,0.872,-0.006, 0.145,0.090,0.094), 0.026); d=smin(d, sideD(x,y,f), 0.026); d=smin(d, sdE(x,y,f, 0.0570,0.930,-0.0450, 0.0690,0.0600,0.0500), 0.026);
  d=smin(d, sdE(x,y,f, 0,0.880,-0.0560, 0.0420,0.0660,0.0500), 0.030); d=smin(d, sdE(x,y,f, 0,0.842,0.0200, 0.066,0.070,0.066), 0.034); return d; };   // (between the two sides the cloth spans)
/* the pants: the seat above, the two legs below, one skin */
const pantsD=(a,y,f)=>{ const x=a<0?-a:a; if(y>=0.868) return hipD(x,y,f)-0.0010; const s=smin(sideD(x,y,f),sideD(-x,y,f),0.022); if(y<=0.790) return s-0.0010; return lerp(s,hipD(x,y,f),sst(0.790,0.868,y))-0.0010; };
/* the trunk without the neck: skin (cloth 0) or under a tight shirt (cloth 1: it spans between and below the bust) */
function trunkSDF(cloth){ return (a,y,f)=>{ const x=a<0?-a:a; let d=y<1.03?hipD(x,y,f):smax(TL(x,y,f),y-1.328,0.030);
    if(y>1.06){
      d=smin(d, sdS(x,y,f, 0.1500,1.298,-0.0100, 0.0455), 0.040);                                  // the shoulder
      d=smin(d, sdC(x,y,f, 0,1.392,-0.0400, 0.1440,1.329,-0.0170, 0.0360,0.0240), 0.040);          // from the neck to the shoulder
      d=smin(d, sdE(x,y,f, 0.0420,1.318,-0.0660, 0.0800,0.0600,0.0360), 0.040);                     // the muscle from the neck to the back
      d=smin(d, sdE(x,y,f, 0.0600,1.272,0.0200, 0.0600,0.0520,0.0440), 0.040);                      // the chest above the bust
      d=smin(d, sdC(x,y,f, 0.0140,1.3430,0.0235, 0.1330,1.3490,-0.0085, 0.0085,0.0080), 0.024);    // the collar bone
      d=smax(d, -sdE(x,y,f, 0,1.3540,0.0350, 0.0105,0.0120,0.0110), 0.020);                         // the pit of the neck
      const I=sdE(x,y,f, 0.0400,1.2180,0.0760, 0.0402,0.0500,0.0480);                               // the inner side of the bust
      if(cloth){ d=smin(d, I, 0.030); d=smin(d, sdE(x,y,f, 0.0700,1.183,0.0940, 0.0640,0.0610,0.0680), 0.034); d=smin(d, sdE(x,y,f, 0.0620,1.226,0.0640, 0.0560,0.0590,0.0450), 0.034); d=smin(d, sdE(x,y,f, 0,1.190,0.0880, 0.0660,0.0460,0.0560), 0.040); d=smin(d, sdE(x,y,f, 0.0450,1.134,0.0740, 0.0780,0.0460,0.0450), 0.040); }
      else { d=smin(d, I, 0.012); d=smin(d, sdE(x,y,f, 0.0690,1.183,0.0940, 0.0650,0.0610,0.0680), 0.020); d=smin(d, sdE(x,y,f, 0.0610,1.226,0.0640, 0.0570,0.0590,0.0450), 0.018); } }
    return cloth?d-0.0022:d; }; }

/* ---------------- painting helpers ---------------- */
function rgb(c,k){ k=k==null?1:k; return "rgb("+Math.round(clamp(c[0]*k,0,1)*255)+","+Math.round(clamp(c[1]*k,0,1)*255)+","+Math.round(clamp(c[2]*k,0,1)*255)+")"; }
function rgba(c,a,k){ k=k==null?1:k; return "rgba("+Math.round(clamp(c[0]*k,0,1)*255)+","+Math.round(clamp(c[1]*k,0,1)*255)+","+Math.round(clamp(c[2]*k,0,1)*255)+","+a+")"; }
function mix3(a,b,t){ return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]; }

/* ======================================================================================================================== */
async function buildLady(o){
  o=o||{}; const LITE=!!o.lite, P=personOf(o.kind||"reporter",o.seed||7), INW=typeof document==="undefined";
  const now=()=>typeof performance!=="undefined"?performance.now():Date.now(), PH=[]; let tPh=now(), work=0;
  const step=async n=>{ const t=now(); PH.push(n+" "+Math.round(t-tPh)); work+=t-tPh; if(!INW) await pause(); tPh=now(); };   /* (a pause between the parts: the picture keeps running while she is built) */
  const G=new Geo(), HG=new Geo();   /* the body, the hair */
  const HF=headSDF(false), HP=headSDF(false,true), SK0=trunkSDF(0), SH0=trunkSDF(1), Y0=H0[1];
  const M=(a,y,f)=>[f,y,a];                                  /* body design frame -> model */
  const HM=(a,y,f)=>[H0[0]+f,Y0+y,H0[2]+a];                  /* head design frame -> model */
  const J=i=>BONES[i][2], pt=(F,i)=>[F.P[i*3],F.P[i*3+1],F.P[i*3+2]];
  const SK={ skin:[0.52,0,1], lip:[0.36,0,0.8], wet:[0.22,0,0.6], sclera:[0.14,0,0.35], cornea:[0.05,0,0], cloth:[0.86,0,0], yoga:[0.62,0,0], leather:[0.42,0,0], metal:[0.38,0.75,0], plastic:[0.30,0,0], gloss:[0.12,0,0], nail:[0.24,0,0.4], teeth:[0.22,0,0.2], hair:[0.5,0,0], paper:[0.9,0,0] };
  const W1=b=>[[b,1]], ONE=[1,1,1], g3=[0,0,0], g4=[0,0,0];

  /* ===== THE HEAD ===== */
  const HO=[0,0.006,0.004];
  const EL0=84*D2R, EL1=-56*D2R, hv=el=>(EL0-el)/(EL0-EL1)*0.80;     /* the head's texture: u round the head, v down from the crown */
  const thOf=s=>PI*s*(0.40+0.60*s*s);
  const hUVs=(a,y,f)=>{ const dx=a-HO[0], dy=y-HO[1], dz=f-HO[2]; return [(sOfThP(Math.atan2(dx,dz))+1)/2, hv(Math.atan2(dy,Math.hypot(dx,dz)))]; };
  /* where the hair begins: the elevation (seen from HO) at each azimuth */
  const HLT=[[0,48],[26,45],[42,39.3],[56,30.3],[68,19.5],[78,11],[88,7.5],[100,5],[118,-3],[135,-20],[150,-30],[181,-35]];
  const hairline=th=>{ const d=Math.abs(th)/D2R; let k=0; while(k<HLT.length-2&&d>HLT[k+1][0]) k++; return lerp(HLT[k][1],HLT[k+1][1],clamp((d-HLT[k][0])/(HLT[k+1][0]-HLT[k][0]),0,1))*D2R; };
  /* the weights: the jaw (below the line of the mouth, sharp at the lips and soft in the cheeks), the brows, the upper lids, the corners of the mouth, the cheeks, the upper lip, the neck and the chest */
  function lidW(a,y,f,side){ const xl=(a-side*EYE.a)*side, yl=y-EYE.y, zl=f-EYE.f, r=Math.sqrt(xl*xl+yl*yl+zl*zl); if(r>0.025||zl<-0.006) return 0; const sy=eyeS(xl,yl,zl), s=sy[0], Y=sy[1]; if(s<-0.02||s>1.03) return 0;
    const m=(lidY(clamp(s,0,1),true)+lidY(clamp(s,0,1),false))/2; if(Y<m-0.05) return 0; return (1-sst(0.8,6.5,Y-lidY(clamp(s,0,1),true)))*sst(-0.02,0.12,s)*sst(1.03,0.88,s); }
  function headW(a,y,f,lip){ const x=Math.abs(a), ym=mouthY(a), w=0.0003+0.016*sst(0.022,0.044,x), wn=sst(-0.092,-0.150,y), wc=sst(-0.142,-0.185,y), front=sst(0.045,0.07,f);
    let wj=lip===1?0:lip===-1?1:sst(ym+w*0.3,ym-w,y); if(lip&&x>MW*0.86) wj=lerp(wj,0.2,sst(MW*0.86,MW,x)); wj*=(1-wn)*sst(-0.020,0.028,f)*(1-sst(-0.098,-0.122,y)*0.6);
    const sd=a<0?0:1, wsm=(1-wn)*front*0.92*gs(x,0.0255,0.0100)*gs(y,-0.0497,0.0098), wck=(1-wn)*front*0.80*gs(x,0.0355,0.0180)*gs(y,-0.0115,0.0150), wlu=(lip===-1||(lip!==1&&y<ym))?0:(1-wn)*front*0.85*gs(x,0,0.0150)*gs(y,-0.0462,0.0062);
    const wb=(1-wn)*gs(x,0.032,0.024)*gs(y,0.034,0.012)*front, lL=lidW(a,y,f,-1), lR=lidW(a,y,f,1), k=Math.max(0,1-wsm-wck-wlu-wb-lL-lR), rest=Math.max(0,1-wj);
    return [[B.head,k*rest*(1-wn)],[B.neck,k*rest*wn*(1-wc)],[B.chest,k*rest*wn*wc],[B.jaw,k*wj],[B.brow,wb],[B.lidL,lL],[B.lidR,lR],[sd?B.smR:B.smL,wsm],[sd?B.ckR:B.ckL,wck],[B.lipU,wlu]]; }
  /* the trunk's weights (the skin of the chest and the shirt over it move as one) */
  const torsoW=(a,y)=>{ const x=Math.abs(a), sh=sst(0.100,0.170,x)*sst(1.19,1.29,y), ar=0, cl=sh*0.45+sst(0.045,0.12,x)*sst(1.28,1.35,y)*0.42*(1-sh), wh=1-sst(0.92,1.04,y), wch=sst(1.07,1.18,y), wsp=(1-wh)*(1-wch), rest=Math.max(0,1-ar-cl);
    return [[B.hips,wh*rest],[B.spine,wsp*rest],[B.chest,wch*rest],[a<0?B.armL:B.armR,ar],[a<0?B.clavL:B.clavR,cl]]; };
  /* the red of the lips, in the front view */
  const lipTop=a=>{ const x=Math.abs(a), u=Math.min(1,x/MW); return mouthY(a)+0.0078*(1-0.17*gs(x,0,0.0030)+0.05*gs(x,0.0056,0.0040))*Math.pow(Math.max(0,1-u*u),0.62); }, lipBot=a=>{ const u=Math.min(1,Math.abs(a)/0.0238); return mouthY(a)-0.0106*Math.pow(Math.max(0,1-Math.pow(u,2.3)),0.70); };
  const lipIn=(a,y)=>Math.abs(a)<MW&&y>lipBot(a)&&y<lipTop(a), skinOf=(a,y,f)=>f>0.075&&lipIn(a,y)?SK.lip:SK.skin;

  /* ---- THE FACE: a fine patch seen from the front; its rows run along the margins of the lids and the line of the mouth, its columns pass through their corners ---- */
  const KE=0.982e-3, eIn=EYE.a+EM.x0*KE, eOut=EYE.a+EM.x1*KE;
  const cols=(()=>{ const sg=(a,b,n)=>{ const r=[]; for(let k=1;k<=n;k++) r.push(lerp(a,b,k/n)); return r; }, h=[0].concat(LITE?[0.0034,0.0068,0.0104,0.0140,eIn]:[0.0020,0.0040,0.0062,0.0086,0.0110,0.0134,0.0156,eIn], LITE?[lerp(eIn,MW,0.30),lerp(eIn,MW,0.64),MW]:sg(eIn,MW,6), LITE?[0.0283,0.0317,0.0351,0.0385,0.0418,0.0447,eOut]:sg(MW,eOut,13), LITE?[0.0508,0.0555,0.0610,0.0668]:sg(eOut,0.0668,7));
    return h.slice(1).reverse().map(v=>-v).concat(h); })();
  /* a row: [kind, value]: y = a height; u/l = so many mm above the upper / below the lower lid's margin; U/L = the margin's inner edge (on the eyeball); m = a height from the line of the mouth; c = inside the mouth */
  const rowsF=[]; { const R=(k,l)=>l.forEach(v=>rowsF.push([k,v]));
    R("y",LITE?[0.0745,0.0640,0.0535,0.0435,0.0360,0.0300]:[0.0745,0.0705,0.0660,0.0610,0.0560,0.0510,0.0465,0.0425,0.0390,0.0358,0.0328,0.0300]);
    R("u",LITE?[7.2,4.6,2.4,0.8,0]:[8.0,6.6,5.4,4.4,3.5,2.6,1.7,0.9,0.35,0]); R("U",[0]); R("L",[0]); R("l",LITE?[0,0.9,2.8,5.8]:[0,0.4,1.0,1.9,3.0,4.4,6.0,7.8]);
    R("y",LITE?[-0.0035,-0.0085,-0.0128,-0.0166,-0.0198,-0.0226,-0.0252,-0.0278,-0.0304,-0.0332,-0.0370]:[-0.0022,-0.0045,-0.0068,-0.0091,-0.0113,-0.0134,-0.0155,-0.0175,-0.0194,-0.0212,-0.0229,-0.0246,-0.0262,-0.0278,-0.0294,-0.0310,-0.0326,-0.0343,-0.0362,-0.0383,-0.0405]);
    R("m",LITE?[0.0094,0.0070,0.0046,0.0022,0.0002]:[0.0094,0.0082,0.0070,0.0058,0.0046,0.0034,0.0022,0.0011,0.0002]); R("c",[1,2,-2,-1]); R("m",LITE?[-0.0002,-0.0026,-0.0056,-0.0086,-0.0114]:[-0.0002,-0.0011,-0.0023,-0.0037,-0.0053,-0.0070,-0.0087,-0.0104,-0.0122]);
    R("y",LITE?[-0.0685,-0.0745,-0.0810,-0.0875,-0.0930,-0.0980]:[-0.0665,-0.0695,-0.0725,-0.0755,-0.0785,-0.0815,-0.0843,-0.0870,-0.0895,-0.0920,-0.0943,-0.0965,-0.0985,-0.1005]); }
  const PX=cols.length-1, PY=rowsF.length-1, NXp=PX+1, pP=new Array((PY+1)*NXp), pId=new Int32Array((PY+1)*NXp).fill(-1), pOk=new Uint8Array((PY+1)*NXp);
  const fz=(a,y)=>-0.06+hitOut(HF,a,y,-0.06,0,0,1,0.26);
  for(let j=0;j<=PY;j++) for(let i=0;i<=PX;i++){ const a=cols[i], x=Math.abs(a), sd=a<0?-1:1, rk=rowsF[j][0], rv=rowsF[j][1], k=j*NXp+i, s=clamp((((x-EYE.a)/KE)-EM.x0)/(EM.x1-EM.x0),0,1), open=x>eIn+1e-6&&x<eOut-1e-6; let y, p;
    if(rk==="y") y=rv;
    else if(rk==="u") y=EYE.y+(rv+lerp(lidY(s,true),4.2,sst(1.6,8.0,rv)))*KE;
    else if(rk==="l") y=EYE.y+(-rv+lerp(lidY(s,false),-3.6,sst(1.6,8.0,rv)))*KE;
    else if(rk==="m"){ const u=Math.min(1,x/MW), near=Math.abs(rv)<0.0003; y=mouthY(a)+(near?rv*(1-u*u):rv); }
    if(y!=null){ p=[a,y,fz(a,y)]; }
    else if(rk==="U"||rk==="L"){ const up=rk==="U", Y=lidY(s,up)+(open?(up?-0.35:0.40):0), y1=EYE.y+Y*KE, f1=fz(a,y1); if(!open) p=[a,y1,f1]; else { const q=[(a-sd*EYE.a),y1-EYE.y,f1-EYE.f], l=Math.hypot(q[0],q[1],q[2]), r=(EYE.R+0.0004)/l; p=[sd*EYE.a+q[0]*r,EYE.y+q[1]*r,EYE.f+q[2]*r]; } }
    else { const u=Math.min(1,x/MW), dp=Math.sqrt(1-u*u), lv=Math.abs(rv), sg=rv<0?-1:1, y1=mouthY(a), f1=fz(a,y1+0.0002*sg*(1-u*u)); p=[a*(1-0.10*dp*(lv-1)),y1+sg*dp*(lv===1?0.0034:0.0085),f1-dp*(lv===1?0.0036:0.0150)]; }
    pP[k]=p; grad(HF,p[0],p[1],p[2],g4,0.0012); pOk[k]=(rk==="U"||rk==="L"||rk==="c")?pOk[k-NXp]:(g4[2]>0.24&&p[2]>(p[1]<-0.045?0.034:0.004)&&(a/0.0665)*(a/0.0665)+((p[1]+0.012)/0.092)*((p[1]+0.012)/0.092)<1.0)?1:0; }
  const same=(k,l)=>dist3(pP[k],pP[l])<1e-6;
  /* the cells of the patch: in each row one run from the left to the right */
  const mid=PX>>1, runP=[]; for(let j=0;j<PY;j++){ const ok=i=>{ const k=j*NXp+i, l=k+NXp; if(!(i>=0&&i<PX&&pOk[k]&&pOk[k+1]&&pOk[l]&&pOk[l+1])) return false; if(Math.min(Math.abs(cols[i]),Math.abs(cols[i+1]))<0.038) return true;
      /* (no cell across a step in the depth, where the side of the head begins) */ const st=(q,r)=>Math.abs(pP[q][2]-pP[r][2])<0.0012+2.4*Math.hypot(pP[q][0]-pP[r][0],pP[q][1]-pP[r][1]); return st(k,k+1)&&st(l,l+1)&&st(k,l)&&st(k+1,l+1); }; if(!ok(mid)||!ok(mid-1)){ runP.push(null); continue; } let lo=mid-1, hi=mid; while(ok(lo-1)) lo--; while(ok(hi+1)) hi++; runP.push([lo,hi]); }
  const cellOk=(i,j)=>j>=0&&j<PY&&!!runP[j]&&i>=runP[j][0]&&i<=runP[j][1];
  /* the edge of a block of runs as one closed line of [column, row]: along the top, down the right side, back along the bottom, up the left side */
  const rimOf=(run,j0,j1)=>{ const L=[]; for(let i=run[j0][0];i<=run[j0][1]+1;i++) L.push([i,j0]); for(let j=j0;j<=j1;j++){ const x=run[j][1]+1; L.push([x,j+1]); if(j<j1){ const n=run[j+1][1]+1, st=Math.sign(n-x); for(let q=x+st;st&&q!==n+st;q+=st) L.push([q,j+1]); } }
    for(let i=run[j1][1];i>=run[j1][0];i--) L.push([i,j1+1]); for(let j=j1;j>=j0;j--){ const x=run[j][0]; if(!(j===j0)) L.push([x,j]); if(j>j0){ const n=run[j-1][0], st=Math.sign(n-x); for(let q=x+st;st&&q!==n+st;q+=st) L.push([q,j]); } } return L; };
  const pVert=(i,j)=>{ const k=j*NXp+i; if(pId[k]>=0) return pId[k]; const p=pP[k], a=p[0], y=p[1], f=p[2], rk=rowsF[j][0], rv=rowsF[j][1]; let c=ONE, sk=skinOf(a,y,f), tag=1, uv=hUVs(a,y,f), lip=0; const n=[0,0,0], x0=Math.abs(cols[i]);
    if(rk==="U"||rk==="L"){ const sd=a<0?-1:1, q=[a-sd*EYE.a,y-EYE.y,f-EYE.f], l=Math.hypot(q[0],q[1],q[2])||1, up=rk==="U"?-1:1; n[0]=q[0]/l*0.5; n[1]=q[1]/l*0.5+up*0.75; n[2]=q[2]/l*0.5; c=rk==="U"?[0.40,0.26,0.24]:[0.98,0.74,0.72]; sk=SK.wet; tag=18; }
    else if(rk==="c"){ const d=Math.abs(rv)===1; n[0]=0; n[1]=rv>0?-1:1; n[2]=0.3; c=d?[0.60,0.30,0.28]:[0.10,0.03,0.03]; sk=SK.lip; tag=18; lip=x0>=MW*0.999?0:rv>0?1:-1; }
    else { grad(HF,a,y,f,n,(LITE?0.0013:0.0008)+0.0024*Math.max(sst(0.034,0.052,x0),sst(-0.064,-0.080,y))); if(rk==="m"&&x0<MW*0.999) lip=rv>0?1:-1; if(rk==="m"&&Math.abs(rv)<0.0003&&Math.abs(a)<MW*0.985){ n[1]+=(rv>0?-0.5:0.5)*Math.sqrt(1-(a/MW)*(a/MW)); const l=Math.hypot(n[0],n[1],n[2]); n[0]/=l; n[1]/=l; n[2]/=l; c=[0.72,0.60,0.60]; } }
    return pId[k]=G.v(HM(a,y,f),[n[2],n[1],n[0]],UV(RC.head,uv[0],uv[1]),c,headW(a,y,f,lip),sk,null,tag); };
  { const i0=G.I.length; for(let j=0;j<PY;j++) for(let i=0;i<PX;i++) if(cellOk(i,j)){ const k=j*NXp+i, xm=Math.abs(cols[i]+cols[i+1])/2, r0=rowsF[j][0], r1=rowsF[j+1][0];
      if(r0==="U"&&r1==="L"&&xm>eIn&&xm<eOut){ /* (the opening of the eye: the eyeball shows; only the corners are closed, with their pink) */
        const c0=Math.min(Math.abs(cols[i]),Math.abs(cols[i+1])), c1=Math.max(Math.abs(cols[i]),Math.abs(cols[i+1])), at=v=>Math.abs(Math.abs(cols[i])-v)<1e-6?i:i+1; if(Math.abs(c0-eIn)<1e-6||Math.abs(c1-eOut)<1e-6){ const e=at(Math.abs(c0-eIn)<1e-6?eIn:eOut), o1=e===i?i+1:i; G.tri(pVert(e,j),pVert(o1,j),pVert(o1,j+1)); } continue; }
      if(same(k,k+NXp)&&same(k+1,k+NXp+1)) continue;                                  /* (rows that lie on each other beyond the corners) */
      const v00=pVert(i,j), v10=pVert(i+1,j), v01=pVert(i,j+1), v11=pVert(i+1,j+1), t=(a,b,c)=>{ const p=pt(G,a), q=pt(G,b), r=pt(G,c); if(dist3(p,q)<2e-6||dist3(q,r)<2e-6||dist3(p,r)<2e-6) return; G.tri(a,b,c); };
      if(dist3(pP[k],pP[k+NXp+1])<dist3(pP[k+NXp],pP[k+1])){ t(v00,v01,v11); t(v00,v11,v10); } else { t(v00,v01,v10); t(v10,v01,v11); } }
    G.orient(i0); }
  await step("face");

  /* ---- THE REST OF THE HEAD, THE NECK AND THE CHEST: rays from inside the skull, ring by ring (where the face patch lies, this one is left out; where the hair lies thick, too), on down the neck, over the collar bones to the neckline of the shirt (its edge lies under the neck band) ---- */
  const SKN=(a,y,f)=>{ const h=y-Y0, d=SK0(a,y,f); if(y<1.29) return d; return smin(h<-0.112?neckD(a<0?-a:a,h,f):HP(a,h,f), d, 0.0002+0.030*sst(1.412,1.372,y)); };
  /* the neckline: the hole of the shirt seen from above, a radius for each azimuth round the neck's axis (0, -0.030): in front it follows a straight V (seen from the front) from the breast bone up to the slope of the shoulder, behind it runs round the neck */
  const SHN=(a,y,f)=>Math.min(SH0(a,y,f),SKN(a,y,f)-0.0022), topY=(F,a,f)=>1.185+hitOut(F,a,1.185,f,0,1,0,0.240), VB=1.214, VW=0.0800, YS=topY(SHN,VW,-0.030), NKT=[];
  for(let k=0;k<=20;k++){ const a=VW*k/20, y=VB+(YS-VB)*Math.pow(k/20,1.12); let lo=-0.030, hi=0.160; for(let i=0;i<16;i++){ const m=(lo+hi)/2; if(topY(SHN,a,m)>y) lo=m; else hi=m; } const f=k===20?-0.030:(lo+hi)/2; NKT.push([Math.atan2(a,f+0.030),Math.hypot(a,f+0.030)]); }
  const neckR=th=>{ const t=Math.abs(th), e=NKT[20]; if(t>=e[0]) return lerp(e[1],0.0620,sst(e[0],165*D2R,t)); let k=0; while(k<19&&NKT[k+1][0]<t) k++; return lerp(NKT[k][1],NKT[k+1][1],clamp((t-NKT[k][0])/((NKT[k+1][0]-NKT[k][0])||1e-6),0,1)); };
  const inHole=(a,y,f)=>y>1.190&&Math.hypot(a,f+0.030)<neckR(Math.atan2(a,f+0.030)), neckPt=th=>{ const R=neckR(th), a=Math.sin(th)*R, f=-0.030+Math.cos(th)*R; return [a,topY(SKN,a,f),f]; };
  const chestE=[], chestY=[], NA=LITE?40:64, ths=[]; for(let i=0;i<=NA;i++) ths.push(thOf(i/NA*2-1));
  { const dens=e=>{ const d=e/D2R; return 0.30+1.15*gs(d,6,9)+0.8*gs(d,20,7)+1.0*gs(d,-20,8)+0.45*gs(d,36,12); }, EL2=-22*D2R, NE=LITE?17:28, N1=LITE?10:18, N2=LITE?8:14, YN=-0.128;
    const els=spread(EL0,EL2,NE,dens), rows=[], rowV=[], cUV=[];
    for(const el of els){ const ce=Math.cos(el), se=Math.sin(el); rows.push(ths.map(th=>{ const dx=Math.sin(th)*ce, dy=se, dz=Math.cos(th)*ce, t=hitOut(HP,HO[0],HO[1],HO[2],dx,dy,dz,0.19); return [HO[0]+dx*t,HO[1]+dy*t,HO[2]+dz*t]; })); rowV.push(hv(el)); }
    const HS=(a,h,f)=>SKN(a,h+Y0,f), ax=h=>lerp(HO[2],-0.030,sst(-0.040,-0.112,h)), last=rows[rows.length-1], low=[]; for(let k=0;k<N1+N2;k++){ low.push([]); cUV.push([]); }
    const half=NA/2; for(let i=0;i<=half;i++){ /* (one half; the other is its mirror image) */ const th=ths[i], p=last[i], r0=Math.hypot(p[0],p[2]-ax(p[1])), eR=neckR(th), eY=topY(SHN,Math.sin(th)*eR,-0.030+Math.cos(th)*eR)-Y0, under=(r,h)=>r>eR+0.003||(h<eY-0.022&&h<-0.150), L=trace(HS,th,ax,r0,p[1],(r,h)=>h<-0.150&&(r>eR+0.018||h<eY-0.030),0.003); let iN=0, iE=0, i50=-1;
      for(let k=1;k<L.length;k++){ if(!iN&&L[k][1]<YN) iN=k-1+(YN-L[k-1][1])/((L[k][1]-L[k-1][1])||1e-9); if(iN&&!iE&&under(L[k][0],L[k][1])) iE=k-0.5; }
      if(!iN) iN=L.length*0.5; if(!iE) iE=L.length-1.5; const A=along(L,0,iN,N1,3.0), C1=along(L,iN,iE,N2,1.2), all=A.slice(1).concat(C1.slice(1));
      { let v=1; for(let k=N1;k<all.length;k++){ const q=all[k]; if(q[0]>eR-0.0095||q[1]<eY+0.0075){ v=0.9*(k-N1+0.5)/N2; break; } } chestE[i]=chestE[NA-i]=v; if(i===half) for(let k=N1;k<all.length;k++) chestY.push([0.9*(k-N1+1)/N2,all[k][1]+Y0]); }   /* (for the painter: where the neck band lies on the skin; the heights down the middle) */
      all.forEach((q,k)=>{ const mk=t=>[Math.sin(t)*q[0],q[1],ax(q[1])+Math.cos(t)*q[0]], P0=mk(th); if(k===all.length-1){ grad(HS,P0[0],P0[1],P0[2],g3); P0[0]-=g3[0]*0.0020; P0[1]-=g3[1]*0.0020; P0[2]-=g3[2]*0.0020; } low[k][i]=P0; low[k][NA-i]=[-P0[0],P0[1],P0[2]]; if(k<N1){ const e2=Math.atan2(P0[1]-HO[1],Math.hypot(P0[0],P0[2]-HO[2])); if(i50<0&&(e2<-50*D2R||(k>0&&hv(e2)<=cUV[k-1][i]))) i50=k; const v=i50<0?hv(e2):lerp(i50>0?cUV[i50-1][i]:hv(EL2),1,(k-i50+1)/(N1-i50)); cUV[k][i]=cUV[k][NA-i]=v; } }); }
    const allRows=rows.concat(low), nHead=rows.length+N1, nR=allRows.length-1, i0=G.I.length;
    const chestW=(a,y,e)=>{ const wn=(1-sst(1.390,1.352,y))*sst(0,0.55,e); return [[B.neck,wn]].concat(torsoW(a,y).map(e=>[e[0],e[1]*(1-wn)])); };
    /* the hole in the rings where the face patch sits: every cell that touches the patch's edge or lies inside it */
    let j0=0; while(!runP[j0]) j0++; let j1=j0; while(j1+1<PY&&runP[j1+1]) j1++; const rimP=rimOf(runP,j0,j1), run=new Array(nR).fill(null), put=(r,i)=>{ if(r<0||r>=nHead) return; i=clamp(i,0,NA-1); if(!run[r]) run[r]=[i,i]; else { run[r][0]=Math.min(run[r][0],i); run[r][1]=Math.max(run[r][1],i); } };
    for(const e of rimP){ const p=pP[e[1]*NXp+e[0]]; let bd=9, br=0, bi=0; for(let r=0;r<=nHead;r++) for(let i=NA*0.2|0;i<=NA*0.8;i++){ const d=dist3(p,allRows[r][i]); if(d<bd){ bd=d; br=r; bi=i; } } for(const r of [br-1,br]) for(const i of [bi-1,bi]) put(r,i); }
    let r0=0; while(!run[r0]) r0++; let r1=nR-1; while(!run[r1]) r1--; for(let r=r0;r<=r1;r++) if(!run[r]) run[r]=run[r-1].slice(); for(let it=0;it<2;it++) for(let r=r0+1;r<r1;r++){ run[r][0]=Math.min(run[r][0],Math.max(run[r-1][0],run[r+1][0])); run[r][1]=Math.max(run[r][1],Math.min(run[r-1][1],run[r+1][1])); } for(let it=0;it<2;it++) for(let r=r0;r<r1;r++){ const A1=run[r], B1=run[r+1]; if(B1[0]>A1[1]-1||B1[1]<A1[0]+1){ B1[0]=Math.min(B1[0],A1[1]-1); B1[1]=Math.max(B1[1],A1[0]+1); } }
    const inHoleR=(r,i)=>!!run[r]&&i>=run[r][0]&&i<=run[r][1], hid=(r,i)=>r<rows.length-1&&[i,i+1].every(q=>els[r+1]>hairline(ths[q])+0.17), idR=allRows.map(()=>new Int32Array(NA+1).fill(-1));
    const vR=(r,i,neckEnd)=>{ if(!neckEnd&&idR[r][i]>=0) return idR[r][i]; const p=allRows[r][i], ch=r>=nHead||neckEnd; grad(r>=rows.length?HS:HP,p[0],p[1],p[2],g3,r<rows.length?(LITE?0.0013:0.0008)+0.0024*sst(0.45,1.0,Math.abs(ths[i])):lerp(0.0037,0.0120,sst(N1*0.35,N1+1,r-rows.length))); const h=hUVs(p[0],p[1],p[2]), k=r-rows.length, uB=lerp(h[0],i/NA,Math.max(sst(2.0,2.8,Math.abs(ths[i])),sst(0.35*N1,0.8*N1,k)));
      const id=G.v(HM(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],ch?UV(RC.chest,i/NA,neckEnd?0:r===nR?1:0.9*(r-nHead+1)/N2):UV(RC.head,uB,k<0?rowV[r]:cUV[k][i]),ONE,ch&&!neckEnd?chestW(p[0],p[1]+Y0,(nR-r)/N2):headW(p[0],p[1],p[2]),ch?SK.skin:skinOf(p[0],p[1],p[2]),null,ch?6:1); if(!neckEnd) idR[r][i]=id; return id; };
    /* (the chest's first ring lies on the neck's last one, with the chest's own place in the texture) */
    const seam=allRows[nHead-1].map((p,i)=>vR(nHead-1,i,true));
    const underBand=(r,i)=>r>=nHead&&0.9*(r-nHead-0.6)/N2>Math.max(chestE[i],chestE[i+1]);   /* (the skin that lies wholly under the neck band is not built) */
    for(let r=0;r<nR;r++) for(let i=0;i<NA;i++){ if(inHoleR(r,i)||hid(r,i)||underBand(r,i)) continue; const top=r===nHead-1?[seam[i],seam[i+1]]:[vR(r,i),vR(r,i+1)]; G.quad(top[0],vR(r+1,i),vR(r+1,i+1),top[1]); }
    /* the two edges are laced together: one skin */
    { const A1=rimP.map(e=>pVert(e[0],e[1])), B1=rimOf(run,r0,r1).map(e=>vR(e[1],e[0])), n=A1.length, m=B1.length, P1=A1.map(i=>pt(G,i)), Q1=B1.map(i=>pt(G,i)); let i=0, j=0, best=9, s0=0; for(let q=0;q<m;q++){ const d=dist3(P1[0],Q1[q]); if(d<best){ best=d; s0=q; } }
      /* (the lacing with the smallest sum of squared stitches of all: a table over both edges) */
      const w=(x,y)=>{ const p=P1[x%n], q=Q1[(s0+y)%m], dx=p[0]-q[0], dy=p[1]-q[1], dz=p[2]-q[2]; return dx*dx+dy*dy+dz*dz; }, D=new Float64Array((n+1)*(m+1)); for(let x=0;x<=n;x++) for(let y=0;y<=m;y++){ const k=x*(m+1)+y; D[k]=w(x,y)+(x||y?Math.min(x?D[k-m-1]:1e9,y?D[k-1]:1e9):0); }
      i=n; j=m; while(i>0||j>0){ const k=i*(m+1)+j; if(j===0||(i>0&&D[k-m-1]<=D[k-1])){ G.tri(A1[(i-1)%n],B1[(s0+j)%m],A1[i%n]); i--; } else { G.tri(A1[i%n],B1[(s0+j-1)%m],B1[(s0+j)%m]); j--; } } }
    G.orient(i0); }
  await step("skull");

  /* ===== THE EYES: the front of the eyeball with a cornea (the lids are the face's own), the pink of the inner corner, the lashes ===== */
  for(const side of [-1,1]){ const c=HM(side*EYE.a,EYE.y,EYE.f), bone=side<0?B.eyeL:B.eyeR, Re=EYE.R, NU=LITE?12:24, NV=LITE?8:16, i0=G.I.length, ids=[];
    /* forward is +x (model); the cornea bulges in front (the light's spot lands there) */
    for(let j=0;j<=NV;j++){ const th=Math.pow(j/NV,1.15)*1.80, id=[]; for(let i=0;i<=NU;i++){ const ph=i/NU*TAU, dx=Math.cos(th), sy=Math.sin(th)*Math.cos(ph), sz=Math.sin(th)*Math.sin(ph);
        const cr=th<0.62?Math.cos(th/0.62*PI*0.5):0, r=Re+0.0010*cr*cr, p=[c[0]+dx*r,c[1]+sy*r,c[2]+sz*r], uv=dx>0?UV(RC.eye,0.5+sz*side*0.49,0.5-sy*0.49):UV(RC.eye,0.02,0.5); id.push(G.v(p,[dx,sy,sz],uv,ONE,W1(bone),th<0.50?SK.cornea:SK.sclera,null,2)); } ids.push(id); }
    for(let j=0;j<NV;j++) for(let i=0;i<NU;i++) G.quad(ids[j][i],ids[j+1][i],ids[j+1][i+1],ids[j][i+1]);
    if(!LITE){ const NC=8, NR=5, q0=[side*(EYE.a-0.0126),EYE.y-0.0012,EYE.f+0.0062], cd=[]; for(let j=0;j<=NR;j++){ const th=j/NR*1.7, id=[]; for(let i=0;i<=NC;i++){ const ph=i/NC*TAU, n=[Math.sin(th)*Math.cos(ph),Math.sin(th)*Math.sin(ph),Math.cos(th)]; id.push(G.v(HM(q0[0]+n[0]*0.0036,q0[1]+n[1]*0.0026,q0[2]+n[2]*0.0034),[n[2],n[1],n[0]],UV(RC.skin,0.5,0.5),[0.98,0.60,0.58],W1(B.head),SK.wet,null,18)); } cd.push(id); }
      for(let j=0;j<NR;j++) for(let i=0;i<NC;i++) G.quad(cd[j][i],cd[j+1][i],cd[j+1][i+1],cd[j][i+1]); }
    G.orient(i0);
    /* the lashes: from just above the margin, out and curling up (the hair's material: see-through strands); below only a few on the better pictures */
    const lash=(up,len0)=>{ const NS=LITE?9:18, L0=HG.n; for(let k=0;k<=NS;k++){ const s=lerp(up?0.06:0.30,up?1.0:0.97,k/NS), X=lerp(EM.x0,EM.x1,s), a=side*(EYE.a+X*KE), y=EYE.y+(lidY(s,up)+(up?0.25:-0.25))*KE, f=fz(a,y), rp=[a,y,f]; grad(HF,rp[0],rp[1],rp[2],g3); g3[1]*=0.4;
        const len=len0*(0.55+0.62*Math.sin(PI*Math.pow(s,1.45)))*(s<0.25?0.45+s/0.25*0.55:1), dv=up?1:-1, ox=side*0.35*(s-0.35), mid=[rp[0]+(g3[0]*0.8+ox)*len*0.5,rp[1]+(g3[1]*0.8+0.20*dv)*len*0.5,rp[2]+g3[2]*0.95*len*0.5], tip=[mid[0]+(g3[0]*0.45+ox*1.4)*len*0.5,mid[1]+0.62*dv*len*0.5,mid[2]+g3[2]*0.80*len*0.5];
        const wl=up?lidW(rp[0],rp[1],rp[2],side):0, w=[[side<0?B.lidL:B.lidR,wl],[B.head,1-wl]], n=[g3[2],0.3,g3[0]], tg=[tip[2]-rp[2],tip[1]-rp[1],tip[0]-rp[0]];
        HG.v(HM(rp[0],rp[1],rp[2]),n,UV(RC.lash,k/NS,0.98),ONE,w,SK.hair,tg); HG.v(HM(mid[0],mid[1],mid[2]),n,UV(RC.lash,k/NS,0.5),ONE,w,SK.hair,tg); HG.v(HM(tip[0],tip[1],tip[2]),n,UV(RC.lash,k/NS,0.02),ONE,w,SK.hair,tg); }
      for(let k=0;k<NS;k++){ const a=L0+k*3; HG.quad(a,a+3,a+4,a+1); HG.quad(a+1,a+4,a+5,a+2); } };
    lash(true,0.0046); if(!LITE) lash(false,0.0022); }

  /* ===== THE TEETH: a row behind each lip (seen when the lips part and when she smiles) ===== */
  for(const lo of [false,true]){ const N=LITE?8:14, i0=G.I.length, ids=[]; for(let k=0;k<=N;k++){ const ph=lerp(-1.22,1.22,k/N), a=0.0212*Math.sin(ph), f=(lo?0.0866:0.0898)-0.0170*(1-Math.cos(ph)), dk=lerp(1,0.34,sst(0.45,1.0,Math.abs(ph)/1.22)), id=[];   /* (the arch goes back into the dark of the cheeks; the edge of the upper row follows the lower lip) */
      for(const h of lo?[-0.0546,-0.0620]:[-0.0432,-0.0549]) id.push(G.v(HM(a,h+(lo?0.0012:0.0024)*(1-Math.cos(ph)),f),[Math.cos(ph),0,Math.sin(ph)],UV(RC.teeth,k/N,(h===-0.0432||h===-0.0546)?0.04:0.96),(lo?[0.56,0.52,0.50]:[0.93,0.90,0.87]).map((c,q)=>c*Math.pow(dk,1+0.12*q)),W1(lo?B.jaw:B.head),SK.teeth,null,4)); ids.push(id); }
    for(let k=0;k<N;k++) G.quad(ids[k][0],ids[k+1][0],ids[k+1][1],ids[k][1]); G.orient(i0); }

  /* ===== THE EAR on the lens's side (the hair is behind it; the other ear lies under the hair): the curled rim, the ridge inside it, the bowl, the little flap in front of the hole, the lobe; its front grows out of the cheek, its rear edge stands off the head ===== */
  { const side=-1, NO=LITE?18:32, NRr=LITE?7:13, i0=G.I.length, ids=[], Cy=-0.0030, Cf=-0.0075, upE=[0.978,-0.208], bkE=[-0.208,-0.978], wF=-0.0118;
    const angD=(p,q)=>{ const d=Math.abs(p-q)%TAU; return d>PI?TAU-d:d; };
    /* the outline as a radius for each angle: 0 = back, 90 = up, 180 = front (at the cheek), 270 = the lobe */
    const RT=[0.0172,0.0232,0.0288,0.0266,0.0190,0.0136,0.0118,0.0128,0.0182,0.0256,0.0268,0.0208], rad=t=>{ const x=((t/TAU)%1+1)%1*12, i=x|0, u=x-i, g=k=>RT[(k+12)%12], a=g(i-1), b=g(i), c=g(i+1), d=g(i+2); return 0.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u); };
    const high=(q,t)=>{ const lob=gs(angD(t,-PI*0.48),0,0.60), fr=gs(angD(t,PI),0,0.70), rim=0.0056*gs(q,0.89,0.13)*(1-0.88*lob)*(1-0.85*fr), rdg=0.0046*gs(q,0.56,0.13)*sst(1.95,1.2,angD(t,0.25))*(1-lob), bowl=-0.0075*sst(0.54,0.18,q)*(1-0.6*lob), flap=0.0046*gs(q,0.55,0.18)*gs(angD(t,PI*1.03),0,0.45);
      return rim+rdg+bowl+flap+0.0030*lob*sst(0.25,0.75,q)*sst(1.02,0.85,q)-0.0015*gs(q,0.73,0.08)*(1-lob); };
    const place=(w,v)=>[Cy+upE[0]*v+bkE[0]*w,Cf+upE[1]*v+bkE[1]*w], cheek=v=>{ const p=place(wF,v); return hitOut(HF,0,p[0],p[1],1,0,0,0.10); }, off=(w,v,q,t)=>cheek(v)-0.0010+Math.max(0,w-wF)*0.46+0.0016*sst(0,0.004,w-wF)+high(q,t);
    for(let k=0;k<=NO;k++){ const t=k/NO*TAU-PI, R0=rad(t), id=[]; for(let j=0;j<=NRr;j++){ const q=1-j/NRr*0.985, w=R0*q*Math.cos(t), v=R0*q*Math.sin(t), p=place(w,v), x=off(w,v,q,t), dk=sst(-0.0010,-0.0065,high(q,t)), gr=gs(q,0.73,0.09)*(1-gs(angD(t,-PI*0.48),0,0.6));
        id.push(G.v(HM(side*x,p[0],p[1]),[0,0,side],UV(RC.skin,0.2+0.6*(0.5+0.45*q*Math.cos(t)),0.5+0.42*q*Math.sin(t)),[lerp(1,0.66,dk)*(1-0.10*gr),lerp(0.93,0.44,dk)*(1-0.16*gr),lerp(0.91,0.40,dk)*(1-0.17*gr)],W1(B.head),SK.skin,null,5)); } ids.push(id); }
    for(let k=0;k<NO;k++) for(let j=0;j<NRr;j++) G.quad(ids[k][j],ids[k+1][j],ids[k+1][j+1],ids[k][j+1]);
    G.orient(i0); G.smooth(ids[0][0],i0);
    /* its back: from the rim down to the skull */
    { const i1=G.I.length, bk=[]; for(let k=0;k<=NO;k++){ const t=k/NO*TAU-PI, R0=rad(t)*0.86, w=R0*Math.cos(t), v=R0*Math.sin(t), p=place(w,v), hx=hitOut(HF,0,p[0],p[1],1,0,0,0.10)-0.002, p0=pt(G,ids[k][0]), n=[-Math.cos(t),Math.sin(t),side*0.2]; bk.push([G.v(p0,n,UV(RC.skin,0.2,0.5),[0.94,0.82,0.80],W1(B.head),SK.skin,null,5),G.v(HM(side*hx,p[0],p[1]),n,UV(RC.skin,0.1,0.5),[0.55,0.38,0.35],W1(B.head),SK.skin,null,5)]); }
      for(let k=0;k<NO;k++) G.quad(bk[k][0],bk[k][1],bk[k+1][1],bk[k+1][0]); G.orient(i1); } }
  await step("eyes-ears");

  const cardSh=[], cloth=[0,0]; let clothD=SH0;   /* (which triangles are the shirt; the shirt with the arms in it as one shape) */
  /* how far out along n, from p, the finished cloth lies (at most h either way; -1: nowhere) */
  const onCloth=(p,n,h)=>{ const I=G.I, P=G.P, o=[p[0]-n[0]*h,p[1]-n[1]*h,p[2]-n[2]*h]; let best=-1; for(let k=cloth[0];k<cloth[1];k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, dy=P[a+1]-p[1]; if(dy>0.08||dy<-0.08) continue; const e1=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]], e2=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]], q=cross3(n,e2), dt=dot3(e1,q); if(dt>-1e-12&&dt<1e-12) continue;
      const t0=[o[0]-P[a],o[1]-P[a+1],o[2]-P[a+2]], u=dot3(t0,q)/dt; if(u<0||u>1) continue; const r=cross3(t0,e1), v=dot3(n,r)/dt; if(v<0||u+v>1) continue; const t=dot3(e2,r)/dt; if(t>best&&t<2*h) best=t; } return best<0?-1:best-h; };
  /* ===== THE T-SHIRT: a tight one, a V at the neck; columns round the body, each from the hem up to the exact edge of the V ===== */
  { const NT=LITE?36:54, tth=[]; for(let i=0;i<=NT;i++){ const s=i/NT*2-1; tth.push(PI*s*(0.58+0.42*s*s)); }
    const YH=HEMY, YT=1.215, hem=YH;
    const UA1=[J(B.armL),J(B.armR)], UA2=[J(B.foreL),J(B.foreR)], SHA=(a,y,f)=>{ const d=SH0(a,y,f); if(y<1.14||(a<0?-a:a)<0.07) return d; const u=UA1[a<0?0:1], w=UA2[a<0?0:1]; return smin(d, sdC(a,y,f, u[2],u[1],u[0], w[2],w[1],w[0], 0.0458,0.0385), 0.028); }; clothD=SHA;   /* (the shoulder with the arm in it: for the light on the seam of the sleeve) */
    const at=(th,t)=>{ if(t<=1){ const y=lerp(YH,YT,t), f0=-0.006, dx=Math.sin(th), dz=Math.cos(th), h=hitOut(SH0,0,y,f0,dx,0,dz,0.21); return [dx*h,y,f0+dz*h]; } const e=(t-1)*84*D2R, ce=Math.cos(e), dx=Math.sin(th)*ce, dz=Math.cos(th)*ce, dy=Math.sin(e), h=hitOut(SH0,0,YT,-0.006,dx,dy,dz,0.23); return [dx*h,YT+dy*h,-0.006+dz*h]; };
    const over=p=>inHole(p[0],p[1],p[2])?1:-1;
    const rowsLow=spread(0,1,LITE?11:19,t=>{ const y=lerp(YH,YT,t); return 1+0.9*gs(y,1.15,0.06)+0.4*gs(y,HEMY+0.01,0.02); }), NUp=LITE?9:15, ids=[], tE=[]; for(let j=0;j<=rowsLow.length-1+NUp;j++) ids.push([]);
    const i0=G.I.length, edge=[];
    for(let i=0;i<=NT;i++){ const th=tth[i]; if(i===NT){ tE.push(tE[0]); }
      else { let lo=1, hi=1.98; if(over(at(th,1.0))>0){ lo=0.8; hi=1.0; } for(let k=0;k<15;k++){ const m=(lo+hi)/2; if(over(at(th,m))<0) lo=m; else hi=m; } tE.push((lo+hi)/2); }
      const ts=rowsLow.map(t=>t*Math.min(1,tE[i]-0.02)); for(let k=1;k<=NUp;k++) ts.push(lerp(Math.min(1,tE[i]-0.02),tE[i],Math.pow(k/NUp,0.9)));
      ts.forEach((t,j)=>{ const p=at(th,t); grad(SH0,p[0],p[1],p[2],g4); grad(SHA,p[0],p[1],p[2],g3); { const k=sst(0.10,0.75,dot3(g3,g4)); for(let q=0;q<3;q++) g3[q]=lerp(g4[q],g3[q],k); const l=Math.hypot(g3[0],g3[1],g3[2])||1; g3[0]/=l; g3[1]/=l; g3[2]/=l; }   /* (inside the arm the arm's own outside points the wrong way) */
        ids[j].push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.shirt,i/NT,1-t/2),ONE,torsoW(p[0],p[1]),SK.cloth,null,7)); if(j===ts.length-1) edge.push([p,[g3[0],g3[1],g3[2]]]); }); }
    for(let r=0;r+1<ids.length;r++) for(let i=0;i<NT;i++) G.quad(ids[r][i],ids[r+1][i],ids[r+1][i+1],ids[r][i+1]);
    /* the neck band: a rib 1.3 cm wide lying on the skin inside the edge, its own thickness turned in */
    { const BS=(a,y,f)=>SHN(a,y,f)+0.0022, bands=[[0,0.0010],[0.0032,0.0016],[0.0078,0.0012],[0.0098,-0.0006],[0.0084,-0.0024]], bid=bands.map(()=>[]), bq=bands.map(()=>[]); for(let i=0;i<=NT;i++){ const e0=edge[i][0], n=edge[i][1], eA=edge[(i+NT-1)%NT][0], eB=edge[(i+1)%NT][0], tg=nrm3(sub3(eB,eA)); let inw=nrm3(cross3(n,tg)); const c=[0,1.40,-0.03]; if(dot3(inw,[c[0]-e0[0],(c[1]-e0[1])*0.5,c[2]-e0[2]])<0) inw=[-inw[0],-inw[1],-inw[2]];
        bands.forEach((b,k)=>{ const q=[e0[0]+inw[0]*b[0],e0[1]+inw[1]*b[0],e0[2]+inw[2]*b[0]]; snap(BS,q,0.0022+b[1]); if(k===0){ q[0]=e0[0]; q[1]=e0[1]; q[2]=e0[2]; } const nn=k<3?n:nrm3([n[0]*0.3+inw[0],n[1]*0.3+inw[1],n[2]*0.3+inw[2]]); bq[k].push([q,nn]); }); }
      bands.forEach((b,k)=>{ const L=bq[k]; if(k) for(let it=0;it<3;it++){ const c=L.map(e=>e[0].slice()); for(let i=0;i<NT;i++){ const u=c[(i+NT-1)%NT], w=c[(i+1)%NT], q=L[i][0]; for(let z=0;z<3;z++) q[z]=c[i][z]*0.5+(u[z]+w[z])*0.25; if(k<4&&BS(q[0],q[1],q[2])<0.0022+b[1]) snap(BS,q,0.0022+b[1]); } L[NT][0]=L[0][0].slice(); }
        L.forEach(([q,nn],i)=>bid[k].push(G.v(M(q[0],q[1],q[2]),[nn[2],nn[1],nn[0]],UV(RC.rib,i/NT*0.999,b[0]/0.0105),k<4?ONE:[0.55,0.55,0.55],torsoW(q[0],q[1]),SK.cloth,null,8))); });
      for(let k=0;k+1<bands.length;k++) for(let i=0;i<NT;i++) G.quad(bid[k][i],bid[k+1][i],bid[k+1][i+1],bid[k][i+1]); }
    /* the hem turns in */
    { const inr=[]; for(let i=0;i<=NT;i++){ const q=pt(G,ids[0][i]); inr.push(G.v([q[0]*0.965,q[1]+0.004,q[2]*0.975],[0,-1,0],UV(RC.shirt,i/NT,1),[0.45,0.45,0.45],torsoW(q[2],q[1]),SK.cloth,null,8)); } for(let i=0;i<NT;i++) G.quad(ids[0][i],inr[i],inr[i+1],ids[0][i+1]); }
    { const UPR=(a,y,f)=>{ const k=a<0?0:1, u=UA1[k], w=UA2[k]; return sdC(a,y,f, u[2],u[1],u[0], w[2],w[1],w[0], 0.0445,0.0385); }; G.cull(i0,G.I.length,(a,y,f)=>UPR(a,y,f)<-0.0055); }
    G.orient(i0); cloth[0]=i0; cloth[1]=G.I.length; void hem; }
  await step("shirt");

  /* ===== THE ARMS: bare, one skin from under the short sleeve to the palm (real cross sections along the bones); THE HANDS, the microphone, the cards ===== */
  const handFrames={};
  for(const side of [-1,1]){ const sh=J(side<0?B.armL:B.armR), el=J(side<0?B.foreL:B.foreR), wr=J(side<0?B.handL:B.handR), bU=side<0?B.armL:B.armR, bF=side<0?B.foreL:B.foreR, bH=side<0?B.handL:B.handR, bC=side<0?B.clavL:B.clavR;
    const L1=dist3(sh,el), L2=dist3(el,wr), Ltot=L1+L2;
    const at=s=>{ if(s<=L1){ const u=s/L1; return [lerp(sh[0],el[0],u),lerp(sh[1],el[1],u),lerp(sh[2],el[2],u)]; } const u=(s-L1)/L2; return [lerp(el[0],wr[0],u),lerp(el[1],wr[1],u),lerp(el[2],wr[2],u)]; };
    const tan=s=>{ const a=at(Math.max(-0.03,s-0.030)), b=at(Math.min(Ltot,s+0.030)); return nrm3(sub3(b,a)); };
    /* down the arm: the half width across (toward the palm's side), front-back, and how far the middle moves to the front (the biceps, the elbow) */
    const AR=[[-0.035,0.0360,0.0385,0],[0.000,0.0435,0.0460,0],[0.040,0.0445,0.0465,0.0010],[0.090,0.0415,0.0445,0.0020],[0.140,0.0402,0.0432,0.0025],[0.200,0.0378,0.0400,0.0020],[0.250,0.0350,0.0368,0.0005],[0.282,0.0345,0.0362,-0.0020],[0.310,0.0356,0.0367,0.0004],[0.340,0.0353,0.0365,0.0014],[0.390,0.0307,0.0330,0.0008],[0.440,0.0248,0.0282,0],[0.485,0.0205,0.0257,0],[0.516,0.0197,0.0260,0]];
    const a1=curve(AR,1), a2=curve(AR,2), a3=curve(AR,3);
    const frame=s=>{ const c=at(Math.max(0,s)), t=tan(s), fw=nrm3([-t[1],t[0],0]) /* (the front of the arm: where the elbow bends to) */, cr=cross3(t,fw), sd=[-side*cr[0],-side*cr[1],-side*cr[2]]; return {c:s<0?[c[0]+t[0]*s,c[1]+t[1]*s,c[2]+t[2]*s]:c,t:t,fw:fw,sd:sd}; };
    /* THE SLEEVE: rings round a line that comes out of the shoulder from the neck's side and bends down into the arm; their skin is the smooth union of the shirt and the arm; the first rings lie a little inside the shirt (its seam) */
    { const NAr=LITE?14:24, i0=G.I.length, ids=[], AX=[sh[2],sh[1],sh[0]], ad=nrm3([el[2]-sh[2],el[1]-sh[1],el[0]-sh[0]]), UNI=(a,y,f)=>smin(SH0(a,y,f), sdC(a,y,f, sh[2],sh[1],sh[0], el[2],el[1],el[0], 0.0438,0.0388), 0.030);
      const armR=(s,dv)=>{ const Fm=frame(s), dm=[dv[2],dv[1],dv[0]], ca=dot3(dm,Fm.fw), sa=dot3(dm,Fm.sd), q1=ca/a2(s), q0=sa/a1(s); return 1/Math.sqrt(q1*q1+q0*q0||1e-9)+a3(s)*ca; };   /* (how thick the arm in it is, that way) */
      const Q0=[side*0.0960,1.3260,-0.0150], Q1=[side*0.1560,1.3270,-0.0115], Q2=[AX[0]+ad[0]*0.045,AX[1]+ad[1]*0.045,AX[2]+ad[2]*0.045], bz=(q,k)=>(1-q)*(1-q)*Q0[k]+2*q*(1-q)*Q1[k]+q*q*Q2[k], bd=(q,k)=>2*(1-q)*(Q1[k]-Q0[k])+2*q*(Q2[k]-Q1[k]);
      const rg=[]; for(const q of (LITE?[0,0.23,0.40,0.54,0.67,0.79,0.90,1]:[0,0.13,0.25,0.36,0.46,0.55,0.64,0.73,0.82,0.91,1])) rg.push([[bz(q,0),bz(q,1),bz(q,2)],nrm3([bd(q,0),bd(q,1),bd(q,2)]),q*0.045-0.045+0.045*q]); for(const s1 of (LITE?[0.062,0.084,SLV]:[0.056,0.068,0.080,0.092,SLV])) rg.push([[AX[0]+ad[0]*s1,AX[1]+ad[1]*s1,AX[2]+ad[2]*s1],ad,s1]);
      rg.forEach((R1,ri)=>{ const c=R1[0], t=R1[1], s1=R1[2], k=t[2], fw=nrm3([-t[0]*k,-t[1]*k,1-t[2]*k]), sd=cross3(fw,t), id=[], ins=ri===0?-0.0045:-0.0022; for(let i=0;i<=NAr;i++){ const an=i/NAr*TAU, ca=Math.cos(an), sa=Math.sin(an)*side, dv=[fw[0]*ca+sd[0]*sa,fw[1]*ca+sd[1]*sa,fw[2]*ca+sd[2]*sa], q=hitIn(UNI,c[0],c[1],c[2],dv[0],dv[1],dv[2],0.066), fl=lerp(0.0012,0.0023,sst(-0.030,0.050,s1)), rA=s1>0.02?armR(s1,dv):0, r0=q>0.0655?0.058:q+(ri<2?ins:fl), r1=s1>0.02?clamp(r0,rA+0.0034*sst(0.02,0.055,s1),lerp(0.07,rA+0.0066,sst(0.045,0.075,s1))):r0, p=[c[0]+dv[0]*r1,c[1]+dv[1]*r1,c[2]+dv[2]*r1]; grad(UNI,c[0]+dv[0]*q,c[1]+dv[1]*q,c[2]+dv[2]*q,g3); { const k=sst(0.05,0.60,dot3(g3,dv)); for(let z=0;z<3;z++) g3[z]=lerp(dv[z],g3[z],k); const l=Math.hypot(g3[0],g3[1],g3[2])||1; g3[0]/=l; g3[1]/=l; g3[2]/=l; }
          const wa=sst(-0.020,0.055,s1), tw=torsoW(p[0],p[1]).map(e=>[e[0],e[1]*(1-wa)]); tw.push([bU,wa]); const mg=[]; for(const e of tw){ const m=mg.find(x=>x[0]===e[0]); if(m) m[1]+=e[1]; else mg.push([e[0],e[1]]); }
          id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.sleeve,i/NAr,clamp((s1+0.045)/(SLV+0.045),0,1)),ONE,mg,SK.cloth,null,10)); } ids.push(id); });
      for(let k=0;k+1<ids.length;k++) for(let i=0;i<NAr;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
      { const lr=ids[ids.length-1], Fm=frame(SLV), rim=[], inr=[]; for(let i=0;i<=NAr;i++){ const q=pt(G,lr[i]), v=nrm3(sub3(q,Fm.c)), ra=armR(SLV-0.010,[v[2],v[1],v[0]])-0.0012; rim.push(G.v(q,Fm.t,UV(RC.sleeve,i/NAr,1),[0.50,0.46,0.46],W1(bU),SK.cloth,null,8)); inr.push(G.v([Fm.c[0]+v[0]*ra-Fm.t[0]*0.010,Fm.c[1]+v[1]*ra-Fm.t[1]*0.010,Fm.c[2]+v[2]*ra-Fm.t[2]*0.010],Fm.t,UV(RC.sleeve,i/NAr,1),[0.20,0.16,0.16],W1(bU),SK.cloth,null,8)); } for(let i=0;i<NAr;i++) G.quad(rim[i],inr[i],inr[i+1],rim[i+1]); }
      G.cull(i0,G.I.length,(a,y,f)=>SH0(a,y,f)<-0.0030&&(side<0||(a-AX[0])*ad[0]+(y-AX[1])*ad[1]+(f-AX[2])*ad[2]<-0.004)); G.orient(i0); }   /* (the arm that lifts the microphone shows more of its sleeve) */
    /* THE HAND's own frame at the wrist: l along the hand, t to the thumb, p out of the palm */
    const Fw=frame(Ltot), lv=Fw.t, tv=Fw.fw, pv=Fw.sd;
    const H=(l,t,p)=>[wr[0]+lv[0]*l+tv[0]*t+pv[0]*p, wr[1]+lv[1]*l+tv[1]*t+pv[1]*p, wr[2]+lv[2]*l+tv[2]*t+pv[2]*p];
    const Hd=(l,t,p)=>[lv[0]*l+tv[0]*t+pv[0]*p, lv[1]*l+tv[1]*t+pv[1]*p, lv[2]*l+tv[2]*t+pv[2]*p];
    handFrames[side]={l:lv,t:tv,p:pv,w:wr,H:H};
    /* THE ARM and the palm: rings from under the sleeve to the knuckles, the same places round each ring */
    { const NR=LITE?12:18, i0=G.I.length, v0=G.n, ids=[], wr0=[], ss=spread(SLV-0.030,Ltot-0.004,LITE?13:22,s=>1+1.9*gs(s,L1+0.004,0.036)+0.6*gs(s,Ltot,0.03));
      for(const s of ss){ const Fm=frame(s), id=[], r0=a1(s), r1=a2(s), off=a3(s), wF=sst(L1-0.050,L1+0.042,s), wH=0.45*sst(Ltot-0.055,Ltot+0.004,s), elb=gs(s,L1+0.006,0.019);
        for(let i=0;i<=NR;i++){ const an=i/NR*TAU, ca=Math.cos(an), sa=Math.sin(an), back=ca<0?-ca:0; const q1=r1*ca+off-0.0062*elb*back*back, q0=r0*sa, p=[Fm.c[0]+Fm.fw[0]*q1+Fm.sd[0]*q0,Fm.c[1]+Fm.fw[1]*q1+Fm.sd[1]*q0,Fm.c[2]+Fm.fw[2]*q1+Fm.sd[2]*q0], n=nrm3([Fm.fw[0]*ca/r1+Fm.sd[0]*sa/r0,Fm.fw[1]*ca/r1+Fm.sd[1]*sa/r0,Fm.fw[2]*ca/r1+Fm.sd[2]*sa/r0]);
          const k=s<SLV+0.02?lerp(0.55,1,sst(SLV-0.002,SLV+0.018,s)):1; id.push(G.v(p,n,UV(RC.arm,i/NR,(s-SLV+0.03)/(Ltot-SLV+0.03)),[k,k*lerp(0.93,1,k),k*lerp(0.90,1,k)],[[bU,(1-wF)],[bF,wF*(1-wH)],[bH,wF*wH]],SK.skin,null,11)); } ids.push(id); }
      const NL=LITE?5:8; for(let k=0;k<=NL;k++){ const end=k===NL, u=end?1:k/NL*1.11, cl=end?0.42:1, l=lerp(0.006,0.0835,u)+(end?0.0012:0), wT=lerp(0.0258,0.0332,sst(0.05,0.85,u)), wP=lerp(0.0255,0.0318,sst(0.05,0.85,u)), kn=t=>0.0834-9.5*(t-0.0072)*(t-0.0072), pb=lerp(0.0170,0.0098,sst(0,0.7,u)), pp=lerp(0.0178,0.0098,sst(0,0.8,u))+0.0042*gs(u,0.42,0.28), ex=lerp(1,0.72,sst(0,0.5,u)), id=[];
        for(let i=0;i<=NR;i++){ const an=i/NR*TAU, ca=Math.cos(an), sa=Math.sin(an), tt=(ca>0?ca*wT:ca*wP)*(end?0.94:1), sp=Math.sign(sa)*Math.pow(Math.abs(sa),ex), p2=sa>0?sp*pp+(ca>0.2?0.0070*gs(u,0.30,0.24)*ca:0):sp*pb, wh=0.45+0.55*sst(0,0.40,u);
          id.push(G.v(H(end?kn(tt):k===NL-1?Math.min(l,kn(tt)-0.0085):l,tt,p2*cl),Hd(end?0.8:0,ca,sa),UV(RC.hand,i/NR,0.02+0.5*u),ONE,[[bH,wh],[bF,1-wh]],SK.skin,null,11)); if(k===0) wr0.push(G.v(H(l,tt,p2),Hd(0,ca,sa),UV(RC.arm,i/NR,1),ONE,[[bH,wh],[bF,1-wh]],SK.skin,null,11)); } if(k===0) ids.push(wr0); ids.push(id); }
      for(let k=0;k+1<ids.length;k++) if(ids[k]!==wr0) for(let i=0;i<NR;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
      G.orient(i0); G.smooth(v0,i0); }
    const grip=side>0;   /* the hand next to the rider holds the microphone, the other the cards */
    const hand0=G.I.length, hv0=G.n;
    /* the fingers: tubes along their bent lines; the nail on the back of the last bone */
    const FING=[[0.0800,0.0226,[0.0352,0.0212,0.0172],0.0080,0.0064],[0.0832,0.0072,[0.0398,0.0248,0.0182],0.0082,0.0065],[0.0806,-0.0086,[0.0370,0.0230,0.0174],0.0078,0.0062],[0.0738,-0.0234,[0.0292,0.0178,0.0154],0.0069,0.0055]];
    const curl=grip?[[0.54,1.36,0.66],[1.22,1.46,0.42],[1.58,1.16,0.42],[1.62,0.98,0.36]]:   /* (the handle lies across the palm from the root of the first finger to the heel of the hand: the little finger closes most) */[[0.30,0.50,0.30],[0.38,0.60,0.36],[0.46,0.68,0.40],[0.54,0.76,0.42]];
    const rot=(v,a,an)=>{ const c=Math.cos(an), s=Math.sin(an), dt=dot3(v,a), cr=cross3(a,v); return [v[0]*c+cr[0]*s+a[0]*dt*(1-c),v[1]*c+cr[1]*s+a[1]*dt*(1-c),v[2]*c+cr[2]*s+a[2]*dt*(1-c)]; };
    const fingerTube=(base,dir0,curls,lens,r0,r1,ax,nx)=>{ const NRf=LITE?6:9, pts=[], way=Array.isArray(curls[0]); const D0=way?nrm3(curls[0]):rot(dir0,ax,-curls[0]), D1=way?nrm3(curls[1]):rot(D0,ax,-curls[1]), D2=way?nrm3(curls[2]):rot(D1,ax,-curls[2]), go=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l,p[2]+d[2]*l], mixD=(a,b,u)=>nrm3([lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)]), put=(p,d,r,seg,v)=>pts.push({p:p,d:d,r:r,seg:seg,v:v});   /* dir0 in (l,t,p); bends toward the palm about the axis across the finger */
      const P1=go(base,D0,lens[0]), P2=go(P1,D1,lens[1]), P3=go(P2,D2,lens[2]), bend=(a,b,r)=>Math.min(0.0075,r*0.85*Math.tan(0.5*Math.acos(clamp(dot3(a,b),-1,1)))+0.0012), ra=lerp(r0,r1,0.36), rb=lerp(r0,r1,0.70), e1=bend(D0,D1,ra), e2=bend(D1,D2,rb);
      put(go(base,dir0,-0.011),dir0,r0*0.70,0,0.55); put(go(base,D0,0.0035),mixD(dir0,D0,0.58),r0*1.05,0,0.60); put(go(P1,D0,-e1),mixD(D0,D1,0.30),ra*1.06,0,0.685); put(go(P1,D1,e1),mixD(D0,D1,0.72),ra*1.05,1,0.715); put(go(P2,D1,-e2),mixD(D1,D2,0.30),rb*1.05,1,0.820); put(go(P2,D2,e2),mixD(D1,D2,0.72),rb*1.02,2,0.850); put(go(P3,D2,-0.0062),D2,r1,2,0.930); put(go(P3,D2,-0.0014),D2,r1*0.80,2,0.960);
      const idsF=[], tip=pts[pts.length-1], side1=(ca,sa,k)=>{ const q=clamp((ca>0?nx[0]:nx[1])*sst(0.35,1,Math.abs(ca))+0.55*nx[2]*sst(0.2,1,sa),0,1), m=1-0.46*q; return [m,m*lerp(1,0.88,q),m*lerp(1,0.84,q)]; };   /* (between two fingers and on their inner side little light gets in: red shade) */
      for(let k=0;k<pts.length;k++){ const e=pts[k], up1=cross3(e.d,ax), id=[]; for(let i=0;i<=NRf;i++){ const an=i/NRf*TAU, ca=Math.cos(an), sa=Math.sin(an), w=e.r*(1+0.06*ca*ca), h=e.r*0.90, lp=[e.p[0]+ax[0]*ca*w+up1[0]*sa*h,e.p[1]+ax[1]*ca*w+up1[1]*sa*h,e.p[2]+ax[2]*ca*w+up1[2]*sa*h], nd=Hd(ax[0]*ca+up1[0]*sa,ax[1]*ca+up1[1]*sa,ax[2]*ca+up1[2]*sa);
          const nail=e.seg===2&&k>=pts.length-3&&sa<-0.45; id.push(G.v(H(lp[0],lp[1],lp[2]),nd,UV(RC.hand,i/NRf,e.v),nail?[1.10,0.90,0.94]:side1(ca,sa,k),W1(bH),nail?SK.nail:SK.skin,null,11)); } idsF.push(id); }
      for(let k=0;k+1<idsF.length;k++) for(let i=0;i<NRf;i++) G.quad(idsF[k][i],idsF[k+1][i],idsF[k+1][i+1],idsF[k][i+1]);
      const td=tip.d, tid=G.v(H(tip.p[0]+td[0]*tip.r*0.75,tip.p[1]+td[1]*tip.r*0.75,tip.p[2]+td[2]*tip.r*0.75),Hd(td[0],td[1],td[2]),UV(RC.hand,0.5,0.96),ONE,W1(bH),SK.skin,null,11), lr=idsF[idsF.length-1]; for(let i=0;i<NRf;i++) G.tri(lr[i],tid,lr[i+1]); return pts; };
    for(let fi=0;fi<4;fi++){ const F=FING[fi], fp=fingerTube([F[0],F[1],0.001],nrm3([1,0.036*(fi-1.5),0]),curl[fi],F[2],F[3],F[4],[0,1,0],[fi===0?0.25:1,fi===3?0.15:1,1]); if(!grip) cardSh.push(fp.map(e=>{ const l=e.p[0]-0.050, t=e.p[1]-0.022, c=Math.cos(-0.055), s=Math.sin(-0.055); return [0.5+0.5*((-l*s+t*c)+0.070)/0.140, 1-((l*c+t*s)+0.012)/0.110]; })); }   /* (their lines on the first card, for the painter) */
    /* the thumb: from the root of the palm, across, folding over */
    if(grip) fingerTube([0.0200,0.0245,0.0080],nrm3([0.82,0.24,0.46]),[[0.839,0.086,0.536],[0.774,0.522,0.358],[0.785,0.605,0.134]],[0.0336,0.0265,0.0224],0.0100,0.0074,nrm3([-0.54,0.248,0.805]),[0.5,0.5,0.8]);   /* (along the handle, on the near side of it) */
    else fingerTube([0.0200,0.0245,0.0080],nrm3([0.72,0.60,0.34]),[0.20,0.30,0.30],[0.0350,0.0270,0.0230],0.0098,0.0070,nrm3([0.25,-0.25,0.94]),[0.3,0.3,0.8]);
    G.orient(hand0); G.smooth(hv0,hand0);
    if(grip){ /* THE MICROPHONE across the fist: the handle, the flag, the round grille; its grip point is the stage's "hand" */
      const gc=[0.0640,0.0,0.0272], MT=0.733, ms=Math.sin(MT), mc=Math.cos(MT), Mp=(x,s,z)=>H(gc[0]+mc*x+ms*s,gc[1]-ms*x+mc*s,gc[2]+z), Mn=(x,s,z)=>Hd(mc*x+ms*s,-ms*x+mc*s,z), k0=G.I.length, NRm=LITE?9:18, DK=[0.20,0.20,0.21];
      const tube=rows=>{ let p=null; for(const [tt,rr] of rows){ const id=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU, ca=Math.cos(an), sa=Math.sin(an); id.push(G.v(Mp(ca*rr,tt,sa*rr),Mn(ca,0,sa),UV(RC.dark,0.5,0.5),DK,W1(bH),SK.plastic,null,12)); } if(p) for(let i=0;i<NRm;i++) G.quad(p[i],id[i],id[i+1],p[i+1]); p=id; } return p; };
      tube([[0.030,0.0158],[-0.088,0.0142],[-0.093,0.0118]].reverse()); tube([[0.030,0.0158],[0.058,0.0172]]); tube([[0.099,0.0178],[0.110,0.0200]]);
      { const bc=G.v(Mp(0,-0.094,0),Mn(0,-1,0),UV(RC.dark,0.5,0.5),DK,W1(bH),SK.plastic,null,12), rg=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU; rg.push(G.v(Mp(Math.cos(an)*0.0118,-0.093,Math.sin(an)*0.0118),Mn(0,-1,0),UV(RC.dark,0.5,0.5),DK,W1(bH),SK.plastic,null,12)); } for(let i=0;i<NRm;i++) G.tri(rg[i+1],bc,rg[i]); }
      /* its flag: a square sleeve with softened edges, the same picture on all four sides */
      { const HWf=0.0262, CHf=0.0050, T0f=0.0570, T1f=0.1000, fa=[]; for(let f=0;f<4;f++){ const an=f*PI/2, c=Math.round(Math.cos(an)), d=Math.round(Math.sin(an)), id=[]; for(const e of [-1,1]) for(const tt of [T0f,T1f]) id.push(G.v(Mp(c*HWf-d*(HWf-CHf)*e,tt,d*HWf+c*(HWf-CHf)*e),Mn(c,0,d),UV(RC.mic,e<0?0.54:0.96,tt===T0f?0.02:0.98),ONE,W1(bH),SK.plastic,null,12)); G.quad(id[0],id[2],id[3],id[1]); fa.push(id); }
        for(let f=0;f<4;f++){ const A1=fa[f], B1=fa[(f+1)%4]; G.quad(A1[2],B1[0],B1[1],A1[3]); }
        for(const e of [0,1]){ const tt=e?T1f:T0f, c0=G.v(Mp(0,tt,0),Mn(0,e?1:-1,0),UV(RC.white,0.5,0.5),[0.80,0.80,0.82],W1(bH),SK.plastic,null,12), L=[]; for(let f=0;f<4;f++) for(const w of [0,2]) L.push(G.v(pt(G,fa[f][w+e]),Mn(0,e?1:-1,0),UV(RC.white,0.5,0.5),[0.80,0.80,0.82],W1(bH),SK.plastic,null,12)); for(let i=0;i<8;i++) G.tri(L[i],c0,L[(i+1)%8]); } }
      const gcz=0.1285, RG=0.0250, NG=LITE?6:12, gid=[];
      for(let j=0;j<=NG;j++){ const th=j/NG*PI, id=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU, sy=Math.cos(th), sr=Math.sin(th); id.push(G.v(Mp(Math.cos(an)*sr*RG,gcz+sy*RG*1.05,Math.sin(an)*sr*RG),Mn(Math.cos(an)*sr,sy,Math.sin(an)*sr),UV(RC.mic,0.03+0.44*i/NRm,0.05+0.9*j/NG),ONE,W1(bH),SK.cloth,null,12)); } gid.push(id); }
      for(let j=0;j<NG;j++) for(let i=0;i<NRm;i++) G.quad(gid[j][i],gid[j+1][i],gid[j+1][i+1],gid[j][i+1]);
      G.orient(k0); handFrames.mic={gc:gc,head:[gc[0]+ms*gcz,gc[1]+mc*gcz,gc[2]]};
    } else { /* THE CUE CARDS: three, a little fanned, held between the thumb and the fingers */
      for(let c=0;c<3;c++){ const ang=(c-1)*0.055, off=0.0014*c, corners=[[-0.012,-0.070],[0.098,-0.070],[0.098,0.070],[-0.012,0.070]].map(e=>{ const l=e[0]*Math.cos(ang)-e[1]*Math.sin(ang), t=e[0]*Math.sin(ang)+e[1]*Math.cos(ang); return [0.050+l,0.022+t,0.0205+off]; });
        for(const fr of [1,-1]){ const base=G.n; corners.forEach((e,i)=>G.v(H(e[0],e[1],e[2]+fr*0.0004),Hd(0,0,fr),UV(RC.cards,(fr>0?0:0.5)+0.5*((i>=2)?0.99:0.01),(i===1||i===2)?0:1),ONE,W1(bH),SK.paper,null,13)); if(fr>0) G.quad(base,base+1,base+2,base+3); else G.quad(base,base+3,base+2,base+1); } } } }
  await step("arms");

  /* ===== THE PASS on its cord: over the shoulders under the hair, down to a card that hangs free in front ===== */
  const strapPts=[];
  { const TS=(a,y,f)=>Math.min(SH0(a,y,f),SKN(a,y,f)), i0=G.I.length, PB=1.128, PF=0.1655;
    for(const side of [-1,1]){ /* its way: round the neck on the shirt, a finger's breadth outside the neckline, then down over the bust to the clip; even steps */
      const nk=[172,150,128,107,88,70,53].map(g=>{ const th=g*D2R, R=neckR(th)+0.0105; return [Math.sin(th)*R,topY(SH0,Math.sin(th)*R,-0.030+Math.cos(th)*R),-0.030+Math.cos(th)*R]; }), way=nk.concat([[0.0575,1.300,0.060],[0.0420,1.255,0.110],[0.0240,1.205,0.150],[0.0090,1.165,PF],[0.0020,PB+0.006,PF]]).map(p=>[p[0]*side,p[1],p[2]]), N=LITE?26:36, fine=[], ps=[], ids=[], cum=[0];
      for(let i=0;i+1<way.length;i++) for(let q=0;q<6;q++){ const u=q/6, a=way[Math.max(0,i-1)], b=way[i], c=way[i+1], d=way[Math.min(way.length-1,i+2)], p=[0,1,2].map(z=>0.5*(2*b[z]+(c[z]-a[z])*u+(2*a[z]-5*b[z]+4*c[z]-d[z])*u*u+(3*b[z]-a[z]-3*c[z]+d[z])*u*u*u)), free=p[1]<1.200;
        for(let z=0;z<4;z++){ const g=TS(p[0],p[1],p[2])-0.0024; if(g<0||(!free&&g>0.0002)){ grad(TS,p[0],p[1],p[2],g3); p[0]-=g3[0]*g; p[1]-=g3[1]*g; p[2]-=g3[2]*g; } } fine.push(p); } fine.push(way[way.length-1]);
      for(let i=1;i<fine.length;i++) cum.push(cum[i-1]+dist3(fine[i],fine[i-1])); { let j=0; for(let k=0;k<=2*N;k++){ const tg=cum[cum.length-1]*k/(2*N); while(j<cum.length-2&&cum[j+1]<tg) j++; const u=clamp((tg-cum[j])/((cum[j+1]-cum[j])||1e-9),0,1); ps.push([0,1,2].map(z=>lerp(fine[j][z],fine[j+1][z],u))); } }
      strapPts.push(ps.map(p=>p.slice()));
      /* (lifted off the cloth as it is made: flat pieces; looked at twice as often as the cord has rows) */
      const fr=ps.map((p,k)=>{ const t=nrm3(sub3(ps[Math.min(2*N,k+1)],ps[Math.max(0,k-1)])); grad(TS,p[0],p[1],p[2],g3); const n=p[1]<1.185?[0,0,1]:nrm3(g3), sd=nrm3(cross3(t,n)); let up=0; if(p[1]>1.185){ for(const e of [-1,0,1]) up=Math.max(up,onCloth(M(p[0]+sd[0]*0.006*e,p[1]+sd[1]*0.006*e,p[2]+sd[2]*0.006*e),[n[2],n[1],n[0]],0.012)); } return [n,sd,up]; });
      for(let k=0;k<=N;k++){ const p=ps[2*k], [n,sd]=fr[2*k], up=Math.max(fr[Math.max(0,2*k-1)][2],fr[2*k][2],fr[Math.min(2*N,2*k+1)][2])+(p[1]>1.185?0.0014:0), w=0.0060, wp=sst(1.23,1.16,p[1]), nM=[n[2],n[1],n[0]], id=[];
        for(const e of [-1,1]) id.push(G.v(M(p[0]+sd[0]*w*e+n[0]*up,p[1]+sd[1]*w*e+n[1]*up,p[2]+sd[2]*w*e+n[2]*up),nM,UV(RC.strap,k/N,0.5+0.45*e),ONE,torsoW(p[0],p[1]).map(q=>[q[0],q[1]*(1-wp)]).concat([[B.pass,wp]]),SK.cloth,null,20)); ids.push(id); }
      for(let k=0;k<N;k++) G.quad(ids[k][0],ids[k+1][0],ids[k+1][1],ids[k][1]); }
    const cw=0.0330, ch=0.092, base=G.n; for(const fr of [1,-1]) for(const e of [[-cw,PB],[-cw,PB-ch],[cw,PB-ch],[cw,PB]]) G.v(M(e[0],e[1],PF+0.0004+fr*0.0009),[fr,0,0],UV(RC.pass,e[0]>0?1:0,(PB-e[1])/ch),ONE,W1(B.pass),SK.plastic,null,20);
    G.quad(base,base+1,base+2,base+3); G.quad(base+4,base+7,base+6,base+5);
    const cl=G.n; for(const e of [[-0.006,PB+0.012],[-0.006,PB-0.004],[0.006,PB-0.004],[0.006,PB+0.012]]) G.v(M(e[0],e[1],PF+0.0026),[1,0,0],UV(RC.white,0.5,0.5),[0.40,0.40,0.42],W1(B.pass),SK.metal,null,20); G.quad(cl,cl+1,cl+2,cl+3);
    G.orient(i0); }

  /* ===== THE YOGA PANTS: the seat, two legs, one skin (the seat's last ring lies on the legs); THE ANKLE BOOTS ===== */
  const YSEAT=0.792, legTop=[]; let seatEnd=null;
  { const ys=spread(YBAND,YSEAT,LITE?11:17,y=>1+0.9*gs(y,0.80,0.03)+0.5*gs(y,0.87,0.04)), NP=LITE?30:46, i0=G.I.length, ids=[]; for(const y of ys){ const id=[]; for(let i=0;i<=NP;i++){ const th=-PI+TAU*i/NP, dx=Math.sin(th), dz=Math.cos(th), t=hitOut(pantsD,0,y,-0.006,dx,0,dz,0.21), p=[dx*t,y,-0.006+dz*t], ins=0.0052*sst(HEMY-0.010,HEMY+0.006,y); grad(pantsD,p[0],p[1],p[2],g3); p[0]-=g3[0]*ins; p[2]-=g3[2]*ins;
        const wt=sst(0.93,0.79,y)*sst(0.004,0.070,Math.abs(p[0])), wu=sst(0.915,0.940,y); id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.pants,i/NP*0.5,(YBAND-y)/(YBAND-0.786)),ONE,[[B.hips,(1-wt*0.80)*(1-wu)],[p[0]<0?B.thighL:B.thighR,wt*0.80*(1-wu)]].concat(wu>0?torsoW(p[0],y).map(e=>[e[0],e[1]*wu]):[]),SK.yoga,null,14)); } ids.push(id); }
    for(let r=0;r+1<ids.length;r++) for(let i=0;i<NP;i++) G.quad(ids[r][i],ids[r+1][i],ids[r+1][i+1],ids[r][i+1]); G.orient(i0); seatEnd=ids[ids.length-1]; }
  for(const side of [-1,1]){ const bT=side<0?B.thighL:B.thighR, bS=side<0?B.shinL:B.shinR, bFt=side<0?B.footL:B.footR, an=J(bFt);
    const LF=(a,y,f)=>{ const x=a*side; return Math.max(sideD(x,y,f)-0.0010,0.0010-x); }, NL=LITE?10:20, ys=[0.808].concat(spread(YSEAT,0.166,LITE?10:20,y=>1+0.8*gs(y,0.47,0.06)+0.5*gs(y,0.34,0.08)+0.5*gs(y,0.78,0.03)),[0.147,0.128]), i0=G.I.length, ids=[], czz=y=>lerp(-0.008,0.004,sst(0.20,0.50,y));
    ys.forEach((y,r)=>{ const c=[LEGX(y)*side,czz(y)], id=[], wS=sst(0.530,0.415,y), wH=0.20*sst(0.76,0.80,y); for(let i=0;i<=NL;i++){ const th=i/NL*TAU, dx=Math.sin(th), dz=Math.cos(th), t=hitOut(LF,c[0],y,c[1],dx,0,dz,0.17)-(r===0?0.0075*sst(-0.75,0.05,dx*side):y<0.130?0.0085:y<0.150?0.0050:0), p=[c[0]+dx*t,y,c[1]+dz*t]; grad(LF,p[0],p[1],p[2],g3);
        const h0=wH*(1-sst(0.004,0.070,p[0]*side)*0.5); id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.pants,0.5+(side<0?0:0.25)+0.25*i/NL,(0.84-y)/0.75),ONE,[[bT,(1-wS)*(1-h0)],[bS,wS],[B.hips,(1-wS)*h0]],SK.yoga,null,15)); } ids.push(id); });
    for(let k=0;k+1<ids.length;k++) for(let i=0;i<NL;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
    G.orient(i0); legTop.push(ids[1].map(v=>pt(G,v)));
    /* THE ANKLE BOOT: a sole, a low heel, the foot, a short shaft, melted into one; rings round a line that comes down the ankle and bends forward to the toe */
    const yaw=side*7*D2R, cy=Math.cos(yaw), sy=Math.sin(yaw), BF=(a,y,f)=>{ /* its frame: x across, y up, z toward the toe */ let d=sdE(a,y,f, 0,0.010,0.080, 0.0430,0.0170,0.0760); d=smin(d, sdE(a,y,f, 0,0.012,-0.026, 0.0315,0.0190,0.0400), 0.016);
        d=smin(d, sdE(a,y,f, 0,0.034,0.066, 0.0380,0.0300,0.0880), 0.016); d=smin(d, sdE(a,y,f, 0,0.044,-0.030, 0.0310,0.0440,0.0360), 0.016); d=smin(d, sdE(a,y,f, 0,0.066,0.016, 0.0320,0.0420,0.0440), 0.020); d=smin(d, sdC(a/0.93,y,f, 0,0.070,-0.0075, 0,0.160,-0.0085, 0.0410,0.0432), 0.020); return smax(smax(d,y-0.146,0.004),0.0005-y,0.004); };
    const toM=(a,y,f)=>[an[0]+0.004+f*cy-a*sy,y,an[2]+f*sy+a*cy], NBa=LITE?9:16, BR=(LITE?[[-0.0085,0.1435,0],[-0.0080,0.118,2],[-0.0065,0.094,9],[-0.003,0.074,26],[0.001,0.062,45],[0.012,0.050,66],[0.034,0.041,82],[0.066,0.034,87],[0.100,0.028,89],[0.130,0.023,90],[0.147,0.020,90]]:[[-0.0085,0.1438,0],[-0.0082,0.124,1],[-0.0074,0.105,4],[-0.006,0.089,12],[-0.003,0.074,26],[0.001,0.063,42],[0.007,0.054,57],[0.018,0.047,72],[0.038,0.040,83],[0.064,0.035,87],[0.090,0.030,88],[0.114,0.026,90],[0.134,0.022,90],[0.146,0.020,90],[0.1525,0.019,90]]), j0=G.I.length, bids=[];
    for(const R1 of BR){ const A1=R1[2]*D2R, n1=[-Math.cos(A1),-Math.sin(A1)], id=[]; for(let i=0;i<=NBa;i++){ const th=i/NBa*TAU, ca=Math.cos(th), sa=Math.sin(th), d=[sa,n1[1]*ca,n1[0]*ca], q=hitIn(BF,0,R1[1],R1[0],d[0],d[1],d[2],0.12), p=[d[0]*q,R1[1]+d[1]*q,R1[0]+d[2]*q]; grad(BF,p[0],p[1],p[2],g3);
        const ws=sst(0.070,0.120,p[1])*0.80; id.push(G.v(toM(p[0],p[1],p[2]),[g3[2]*cy-g3[0]*sy,g3[1],g3[2]*sy+g3[0]*cy],UV(RC.boot,i/NBa,1-clamp(p[1]/0.146,0,1)),ONE,[[bFt,1-ws],[bS,ws]],p[1]<0.014?SK.cloth:SK.leather,null,16)); } bids.push(id); }
    for(let k=0;k+1<bids.length;k++) for(let i=0;i<NBa;i++) G.quad(bids[k][i],bids[k+1][i],bids[k+1][i+1],bids[k][i+1]);
    { const lr=bids[bids.length-1], z1=hitIn(BF,0,0.018,0.140,0,0,1,0.05), tp=G.v(toM(0,0.018,0.140+z1),[cy,0,sy],UV(RC.boot,0.5,0.87),ONE,W1(bFt),SK.leather,null,16); for(let i=0;i<NBa;i++) G.tri(lr[i],tp,lr[i+1]); }
    G.orient(j0); }
  for(const v of seatEnd){ const p=pt(G,v), o=[-0.006,0], d=[p[0]-o[0],p[2]-o[1]], l=Math.hypot(d[0],d[1])||1e-6; d[0]/=l; d[1]/=l; let b=0; for(const L of legTop) for(let i=0;i+1<L.length;i++){ const a=[L[i][0]-o[0],L[i][2]-o[1]], e=[L[i+1][0]-L[i][0],L[i+1][2]-L[i][2]], q=d[0]*e[1]-d[1]*e[0]; if(Math.abs(q)<1e-9) continue; const t=(a[0]*e[1]-a[1]*e[0])/q, u=(a[0]*d[1]-a[1]*d[0])/q; if(u>=-0.001&&u<=1.001&&t>b) b=t; }
    const m=1-sst(0.004,0.040,Math.abs(p[2])); if(b>0.02&&Math.abs(b-l)<0.02) l===0||(G.P[v*3]=o[0]+d[0]*(b+0.0004),G.P[v*3+2]=o[1]+d[1]*(b+0.0004)); G.P[v*3+1]+=0.003*m; const k=1-0.72*m; for(let z=0;z<3;z++) G.C[v*3+z]*=k; }
  await step("legs");

  /* ===== THE EAR PIECE: a small bud in the ear on the lens's side, a clear tube over it, behind it and down into the shirt ===== */
  { const pts=[[-0.0762,0.0002,0.0004],[-0.0786,0.0105,-0.0024],[-0.0772,0.0236,-0.0098],[-0.0730,0.0256,-0.0195],[-0.0690,0.0120,-0.0290],[-0.0640,-0.0120,-0.0350],[-0.0570,-0.0400,-0.0480],[-0.0480,-0.0700,-0.0600]], NR=LITE?3:5, i0=G.I.length, ids=[], NK=(a,y,f)=>HF(a,y,f), clear=[0.60,0.45,0.38];
    pts.forEach((q,k)=>{ if(k>4){ const d=NK(q[0],q[1],q[2])-0.0014; grad(NK,q[0],q[1],q[2],g3); q[0]-=g3[0]*d; q[1]-=g3[1]*d; q[2]-=g3[2]*d; } });
    for(let k=0;k<pts.length;k++){ const e=pts[k], t=nrm3(sub3(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)])), d1=t[1], u=nrm3([-t[0]*d1,1-t[1]*d1,-t[2]*d1]), v=cross3(t,u), r=0.0010, wn=sst(-0.09,-0.15,e[1]), id=[];
      for(let i=0;i<=NR;i++){ const an=i/NR*TAU, ca=Math.cos(an), sa=Math.sin(an), n=[u[0]*ca+v[0]*sa,u[1]*ca+v[1]*sa,u[2]*ca+v[2]*sa]; id.push(G.v(HM(e[0]+n[0]*r,e[1]+n[1]*r,e[2]+n[2]*r),[n[2],n[1],n[0]],UV(RC.white,0.5,0.5),clear,[[B.head,1-wn],[B.neck,wn*0.4],[B.chest,wn*0.6]],SK.gloss,null,17)); } ids.push(id); }
    for(let k=0;k+1<ids.length;k++) for(let i=0;i<NR;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
    { const NB=LITE?7:12, c=[-0.0766,-0.0038,0.0006], r0=[], r1=[]; for(let i=0;i<=NB;i++){ const an=i/NB*TAU, ca=Math.cos(an), sa=Math.sin(an); r0.push(G.v(HM(c[0]+0.0050,c[1]+ca*0.0044,c[2]+sa*0.0040),[sa*0.9,ca*0.9,-0.4],UV(RC.white,0.5,0.5),[0.46,0.33,0.28],W1(B.head),SK.gloss,null,17)); r1.push(G.v(HM(c[0],c[1]+ca*0.0038,c[2]+sa*0.0035),[sa*0.6,ca*0.6,-0.8],UV(RC.white,0.5,0.5),[0.70,0.56,0.49],W1(B.head),SK.gloss,null,17)); }
      const cp=G.v(HM(c[0]-0.0009,c[1],c[2]),[0,0,-1],UV(RC.white,0.5,0.5),[0.74,0.61,0.54],W1(B.head),SK.gloss,null,17); for(let i=0;i<NB;i++){ G.quad(r0[i],r1[i],r1[i+1],r0[i+1]); G.tri(r1[i],cp,r1[i+1]); } }
    G.orient(i0); }
  await step("bits");

  /* ===== THE HAIR: long, straight, blonde. A parting; from it two sheets run over the skull. On the lens's side it goes behind the ear and down her back; on the other it falls in front of the shoulder.
     A grid of columns (each one strand's way from the parting to its end, hung over the shoulders and the back) carries the body of the hair and every loose strand over it. ===== */
  const HC=[0,0.030,-0.010], hairBody=[0,0], lockPts=[];
  { const rh=rng(hash("hair|"+P.seed)), dirC=p=>nrm3(sub3(p,HC)), slerp=(p,q,t)=>{ const c=clamp(dot3(p,q),-1,1), A=Math.acos(c); if(A<1e-4) return p.slice(); const s=Math.sin(A), a=Math.sin((1-t)*A)/s, b=Math.sin(t*A)/s; return [p[0]*a+q[0]*b,p[1]*a+q[1]*b,p[2]*a+q[2]*b]; };
    const spline=(P0,x)=>{ const n=P0.length-1, q=clamp(x,0,1)*n, i=Math.min(n-1,q|0), u=q-i, a=P0[Math.max(0,i-1)], b=P0[i], c=P0[i+1], d=P0[Math.min(n,i+2)]; return [0,1,2].map(k=>0.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u)); };
    /* everything the hair lies on, in the head's frame */
    const BD=(a,y,f)=>{ const w=y+Y0; let d=HF(a,y,f); if(w<1.43) d=Math.min(d,SH0(a,w,f)-0.0010); return d; };
    /* the front edge follows the line where the hair begins; [right: over the ear and down in front, left: over the top of the ear and behind it] */
    const FE={ 1:[[-0.010,0.0785,0.0690],[0.018,0.0790,0.0675],[0.040,0.0725,0.0600],[0.0555,0.0590,0.0480],[0.0640,0.0390,0.0360],[0.0695,0.0160,0.0290],[0.0725,-0.0080,0.0240]],
              "-1":[[-0.010,0.0785,0.0690],[-0.030,0.0762,0.0650],[-0.0475,0.0660,0.0562],[-0.0600,0.0490,0.0450],[-0.0690,0.0320,0.0290],[-0.0725,0.0205,0.0040],[-0.0700,0.0060,-0.0300]] };
    const Sf=dirC([-0.010,0.0785,0.0690]), Sc=dirC([-0.005,0.1240,-0.0450]), Eaz={1:[72,180],"-1":[-119,-180]};
    /* how a strand goes on below the ears: for each side, at some places u from the front edge (0) to the middle of the back (1), the points it passes (the head's frame) */
    const FALL={ 1:[ [0.00,[[0.0755,-0.055,0.0270],[0.0735,-0.110,0.0350],[0.0670,-0.165,0.0560],[0.0610,-0.220,0.0960],[0.0580,-0.290,0.1400],[0.0560,-0.372,0.1520]]],
                     [0.20,[[0.0835,-0.055,0.0050],[0.0825,-0.110,0.0120],[0.0805,-0.165,0.0380],[0.0790,-0.220,0.0820],[0.0780,-0.290,0.1300],[0.0775,-0.388,0.1480]]],
                     [0.42,[[0.0800,-0.055,-0.0250],[0.0870,-0.110,-0.0160],[0.0990,-0.165,0.0100],[0.1030,-0.220,0.0500],[0.1030,-0.290,0.1000],[0.1010,-0.362,0.1220]]],
                     [0.425,[[0.0760,-0.055,-0.0340],[0.0800,-0.110,-0.0480],[0.0880,-0.165,-0.0720],[0.0920,-0.220,-0.1060],[0.0910,-0.290,-0.1200],[0.0890,-0.402,-0.1180]]],
                     [0.70,[[0.0490,-0.055,-0.0830],[0.0510,-0.110,-0.0900],[0.0550,-0.165,-0.1010],[0.0570,-0.220,-0.1160],[0.0560,-0.290,-0.1240],[0.0550,-0.425,-0.1200]]],
                     [1.00,[[0.0000,-0.055,-0.1010],[0.0000,-0.110,-0.1020],[0.0000,-0.165,-0.1070],[0.0000,-0.220,-0.1170],[0.0000,-0.290,-0.1230],[0.0000,-0.436,-0.1190]]] ],
      "-1":[ [0.00,[[-0.0690,-0.055,-0.0430],[-0.0720,-0.110,-0.0520],[-0.0820,-0.165,-0.0720],[-0.0890,-0.220,-0.1040],[-0.0890,-0.290,-0.1190],[-0.0870,-0.398,-0.1170]]],
             [0.50,[[-0.0480,-0.055,-0.0820],[-0.0510,-0.110,-0.0890],[-0.0550,-0.165,-0.1010],[-0.0570,-0.220,-0.1160],[-0.0560,-0.290,-0.1240],[-0.0550,-0.424,-0.1200]]],
             [1.00,[[0.0000,-0.055,-0.1010],[0.0000,-0.110,-0.1020],[0.0000,-0.165,-0.1070],[0.0000,-0.220,-0.1170],[0.0000,-0.290,-0.1230],[0.0000,-0.436,-0.1190]]] ] };
    const NCAP=LITE?11:16, NFAL=LITE?15:26, NV=NCAP+NFAL, sideIx={1:0,"-1":1};
    const colOfHair=(sd,uu)=>{ const u=Math.abs(uu-0.425)<1e-6?0.42:uu;   /* (where the hair parts at the shoulder, both parts begin at one line) */
      const FEp=FE[sd], pts=[], S=nrm3([lerp(Sf[0],Sc[0],Math.pow(u,0.8)),lerp(Sf[1],Sc[1],Math.pow(u,0.8)),lerp(Sf[2],Sc[2],Math.pow(u,0.8))]);
      const azE=lerp(Eaz[sd][0],Eaz[sd][1],u)*D2R, yE=lerp(sd>0?-0.008:0.008,0.012,sst(0,0.6,u)), eE=nrm3([Math.sin(azE)*0.075,yE-HC[1],Math.cos(azE)*(Math.cos(azE)<0?0.092:0.085)]), wF=1-sst(0,0.42,u);
      for(let k=0;k<=NCAP;k++){ const v=k/NCAP, gd=slerp(S,eE,v), fd=dirC(spline(FEp,v)), d=nrm3([lerp(gd[0],fd[0],wF),lerp(gd[1],fd[1],wF),lerp(gd[2],fd[2],wF)]), t=hitOut(HF,HC[0],HC[1],HC[2],d[0],d[1],d[2],0.2), p=[HC[0]+d[0]*t,HC[1]+d[1]*t,HC[2]+d[2]*t]; grad(HF,p[0],p[1],p[2],g3);
        let o1=0.0012+0.0112*sst(0,0.26,u)*lerp(0.42,1,sst(0,0.28,v))+0.0024*sst(0,0.10,u)+0.0040*gs(v,0.42,0.26)*sst(0.10,0.45,u); const az=Math.atan2(p[0],p[2]+0.004)/D2R; if(sd>0) o1+=0.0100*sst(0.55,0.92,v)*gs(az,96,34); else o1+=0.0120*sst(0.50,0.80,v)*gs(az,-98,24)*(1-sst(0.12,0.50,u))+0.0020*sst(0.55,0.9,v)*(1-sst(0.2,0.5,u));
        pts.push([p[0]+g3[0]*o1,p[1]+g3[1]*o1,p[2]+g3[2]*o1]); }
      /* below: the points between, then down on the shoulders and the back */
      const T=FALL[sd]; let i=0; while(i<T.length-2&&uu>T[i+1][0]) i++; const w=clamp((uu-T[i][0])/(T[i+1][0]-T[i][0]),0,1), way=[pts[NCAP-1],pts[NCAP]].concat(T[i][1].map((p,k)=>{ const q=T[i+1][1][k]; return [lerp(p[0],q[0],w),lerp(p[1],q[1],w),lerp(p[2],q[2],w)]; })), n=way.length-1;
      for(let k=1;k<=NFAL;k++){ const p=spline(way,lerp(1/n,1,k/NFAL)), off=0.0055+0.0030*sst(0.2,0.7,k/NFAL); for(let z=0;z<5;z++){ const d=BD(p[0],p[1],p[2])-off; if(d>=0) break; grad(BD,p[0],p[1],p[2],g3); p[0]-=g3[0]*d*(z<2?1:1.2); p[1]-=g3[1]*d*0.35; p[2]-=g3[2]*d*(z<2?1:1.2); } pts.push(p); }
      return pts; };
    /* the grid of columns: right side front lock, right side back, left side back */
    const SPL=0.42, uR1=LITE?[0,0.05,0.11,0.18,0.25,0.33,0.38,SPL]:[0,0.03,0.06,0.10,0.14,0.18,0.22,0.26,0.30,0.34,0.38,SPL], uR2=LITE?[0.425,0.50,0.58,0.67,0.77,0.88,1]:[0.425,0.46,0.50,0.55,0.60,0.65,0.70,0.76,0.82,0.88,0.94,1], uL=LITE?[0,0.07,0.16,0.27,0.39,0.52,0.66,0.82,1]:[0,0.03,0.07,0.12,0.18,0.24,0.31,0.38,0.46,0.54,0.62,0.71,0.80,0.90,1];
    const grp=[[1,uR1],[1,uR2],[-1,uL]].map(g=>({sd:g[0],us:g[1],cols:g[1].map(u=>colOfHair(g[0],u))}));
    await step("hair-ways");
    /* smooth along each fall and across the sheet (the cloth of the shoulders does not print through) */
    for(const g of grp) for(let it=0;it<2;it++) for(let c=0;c<g.cols.length;c++){ const C0=g.cols[c], cp=C0.map(p=>p.slice()); for(let k=NCAP-1;k<NV;k++) for(let q=0;q<3;q++) C0[k][q]=cp[k][q]*0.5+(cp[k-1][q]+cp[k+1][q])*0.25; }
    /* (smoothing pulls a line that bends round the shoulder or the bust into them: out again, with room for the flat pieces of the cloth) */
    for(let it=0;it<3;it++) grp.forEach((g,gi)=>g.cols.forEach(C0=>{ if(it) for(let k=NCAP+3;k<NV;k++) for(let q=0;q<3;q++) C0[k][q]=C0[k][q]*0.6+(C0[k-1][q]+C0[k+1][q])*0.2; for(let k=NCAP+2;k<=NV;k++){ const p=C0[k], w=p[1]+Y0; if(w>1.40) continue; const off=(gi===0?0.0125:0.0085)*sst(1.40,1.34,w)+0.0020; for(let z=0;z<4;z++){ const d=SH0(p[0],p[1]+Y0,p[2])-off; if(d>=0) break; grad(SH0,p[0],p[1]+Y0,p[2],g3); p[0]-=g3[0]*d*1.05; p[1]-=g3[1]*d*0.3; p[2]-=g3[2]*d*1.05; } } }));
    grp[0].cols.forEach(C0=>lockPts.push(C0.filter(p=>p[1]+Y0<1.34).map(p=>[p[0],p[1]+Y0,p[2]])));
    /* clumps: straight hair falls in broad soft strands; they grow towards the ends, and the ends are not cut to a line */
    const cl=hash("clump|"+P.seed)%1000/1000*TAU, rip=(sd,u,v)=>{ const x=(sd>0?u:2-u)*TAU, k=sd>0&&u<0.43?1.7:1; return k*(0.0022*Math.sin(x*6.0+cl+v*0.9)+0.0015*Math.sin(x*11.0+cl*2.3+v*2.2))*sst(0.10,0.55,v); };
    const outN=(p,g,c,k)=>{ const C0=g.cols, a=C0[Math.max(0,c-1)][k], b=C0[Math.min(C0.length-1,c+1)][k], q=C0[c][Math.max(0,k-1)], r=C0[c][Math.min(NV,k+1)], n=nrm3(cross3(sub3(b,a),sub3(r,q))), ax=[p[0],p[1]>0?p[1]-0.03:0,p[2]+(p[1]>-0.03?0.010:p[1]>-0.15?0.030:0.0)]; return dot3(n,ax)<0?[-n[0],-n[1],-n[2]]:n; };
    for(const g of grp){ g.N=g.cols.map((C0,c)=>C0.map((p,k)=>outN(p,g,c,k))); g.T=g.cols.map(C0=>C0.map((p,k)=>nrm3(sub3(C0[Math.min(NV,k+1)],C0[Math.max(0,k-1)])))); }
    grp.forEach((g,gi)=>{ if(gi===0){ /* the lock in front turns its outside to the front and the side */ g.N.forEach(Nc=>Nc.forEach((n,k)=>{ if(k>NCAP+4&&n[2]<0){ n[0]=-n[0]; n[1]=-n[1]; n[2]=-n[2]; } })); } });
    /* the weights: the head above, the shoulders below, two springs for the hanging parts */
    const hw=(p,fr)=>{ const wH=sst(-0.160,-0.030,p[1]), sp=sst(-0.10,-0.22,p[1])*0.80; return [[B.head,wH],[B.chest,(1-wH)*(1-sp)],[fr?B.hairF:B.hairK,(1-wH)*sp]]; };
    const toM=p=>HM(p[0],p[1],p[2]), toMn=n=>[n[2],n[1],n[0]], uTex=(sd,u)=>sd>0?0.01+0.49*u:0.99-0.49*u;
    const shade=(v,k)=>{ const s=lerp(0.88,1.03,sst(0,0.14,v))*lerp(1,1.04,sst(0.6,1,v))*k; return [s,s,s]; };
    /* the body of the hair: the outer sheet; behind the hanging parts an inner one, closed along both edges, so that no edge is a sheet of paper */
    hairBody[0]=HG.I.length;
    grp.forEach((g,gi)=>{ const fr=gi===0, i0=HG.I.length, v0=HG.n, nC=g.cols.length, out=[]; for(let c=0;c<nC;c++){ const id=[]; for(let k=0;k<=NV;k++){ const p=g.cols[c][k], n=g.N[c][k], v=k/NV, o1=rip(g.sd,g.us[c],v), q=[p[0]+n[0]*o1,p[1]+n[1]*o1*0.4,p[2]+n[2]*o1]; id.push(HG.v(toM(q),toMn(n),UV(RC.hair,uTex(g.sd,g.us[c]),0.01+0.98*v),shade(v,1),hw(q,fr),SK.hair,toMn(g.T[c][k]))); } out.push(id); }
      for(let c=0;c+1<nC;c++) for(let k=0;k<NV;k++) HG.quad(out[c][k],out[c][k+1],out[c+1][k+1],out[c+1][k]);
      HG.orient(i0); HG.smooth(v0,i0);
      const i1=HG.I.length, k0=NCAP-1, KS=LITE?2:1, inn=[], ks=[]; for(let k=k0;k<=NV;k+=KS) ks.push(k); if(ks[ks.length-1]!==NV) ks.push(NV);
      for(let c=0;c<nC;c++){ const id=[]; for(const k of ks){ const p=g.cols[c][k], n=g.N[c][k], v=k/NV, e=Math.min(1,Math.min(c,nC-1-c)/1.6), th=(fr?0.0150:0.0110)*Math.sqrt(0.25+0.75*e)*lerp(0.35,1,sst(k0/NV,k0/NV+0.12,v))*lerp(1,0.35,sst(0.75,1,v)), q=[p[0]-n[0]*th,p[1]-n[1]*th*0.3,p[2]-n[2]*th]; { const d=BD(q[0],q[1],q[2])-0.0014; if(d<0){ grad(BD,q[0],q[1],q[2],g3); q[0]-=g3[0]*d; q[2]-=g3[2]*d; } } id.push(HG.v(toM(q),toMn([-n[0],-n[1],-n[2]]),UV(RC.hair,uTex(g.sd,g.us[c]),0.01+0.98*v),shade(v,lerp(0.84,0.94,sst(0.70,0.95,v))),hw(q,fr),SK.hair,toMn(g.T[c][k]))); } inn.push(id); }
      for(let c=0;c+1<nC;c++) for(let k=0;k+1<ks.length;k++) HG.quad(inn[c][k],inn[c][k+1],inn[c+1][k+1],inn[c+1][k]);
      for(const c of (gi===0?[0,nC-1]:gi===1?[0]:[0])) for(let k=0;k+1<ks.length;k++) HG.quad(out[c][ks[k]],out[c][ks[k+1]],inn[c][k+1],inn[c][k]);
      void i1; });
    hairBody[1]=HG.I.length;
    await step("hair-body");
    /* the loose strands over it: thin see-through ribbons, each on its own way between two columns, a little off the sheet, some a little longer than it */
    const sampleG=(g,x,k)=>{ const c=Math.min(g.cols.length-2,x|0), u=x-c, k1=Math.min(NV-1,k|0), w=k-k1, L4=(A)=>[0,1,2].map(q=>lerp(lerp(A[c][k1][q],A[c][k1+1][q],w),lerp(A[c+1][k1][q],A[c+1][k1+1][q],w),u)); return [L4(g.cols),nrm3(L4(g.N)),nrm3(L4(g.T)),lerp(g.us[c],g.us[c+1],u)]; };
    const NS=LITE?[19,14,21]:[60,52,80], SEG=LITE?8:15, W0=LITE?0.0060:0.0042;
    grp.forEach((g,gi)=>{ const fr=gi===0; for(let s=0;s<NS[gi];s++){ const x=(s+0.15+0.7*rh())/NS[gi]*(g.cols.length-1), v0=rh()<0.48?0:0.24+0.34*rh(), v1=rh()<0.75?1:0.80+0.18*rh(), lift=0.0008+0.0028*rh()*rh(), fly=rh()<0.16?0.0008+0.0018*rh():0, ext=0.004+0.024*rh(), W=W0*(0.70+0.55*rh()), col=(rh()*6)|0, tone=0.93+0.14*rh(), wv=(rh()-0.5)*(fr&&rh()<0.45?1.5:0.45), ph=rh()*TAU, base=HG.n, ps=[];
        for(let j=0;j<=SEG;j++){ const u=j/SEG, v=lerp(v0,v1,u), e=sampleG(g,clamp(x+wv*Math.sin(v*5+ph)*sst(0.3,1,v),0,g.cols.length-1.001),v*NV), p=e[0], n=e[1], o1=rip(g.sd,e[3],v)+lift*lerp(-0.3,1.6,sst(0,0.24,u))+fly*Math.sin(PI*Math.min(1,u*1.15)), tl=v>0.97&&v1===1?ext:0; ps.push([[p[0]+n[0]*o1+e[2][0]*tl,p[1]+n[1]*o1+e[2][1]*tl,p[2]+n[2]*o1+e[2][2]*tl],n,e[2],v]); }   /* (it rises out of the sheet slowly: no strand begins in the open) */
        for(let j=0;j<=SEG;j++){ const [p,n,t,v]=ps[j], u=j/SEG, sd=nrm3(cross3(t,n)), w=W*lerp(0.12,1,sst(0,0.26,u))*lerp(1,0.35,sst(0.70,1,u)), c0=shade(v,tone); for(const q of [-1,1]) HG.v(toM([p[0]+sd[0]*w*0.5*q,p[1]+sd[1]*w*0.5*q,p[2]+sd[2]*w*0.5*q]),toMn(n),UV(RC.cardS,(col+0.5+0.47*q)/8,0.02+0.96*u),c0,hw(p,fr),SK.hair,toMn(t)); }
        for(let j=0;j<SEG;j++){ const a=base+j*2; HG.quad(a,a+2,a+3,a+1); } } });
    void sideIx; }
  await step("hair");

  G.weld();

  /* ===== THE SHADE OF THE HOLLOWS, baked once: the shapes as one distance, sampled out along each normal ===== */
  { const TRK=(a,y,f)=>{ let d=y<1.45?SH0(a,y,f):9; if(y<1.0) d=Math.min(d,pantsD(a,y,f)); if(y>1.33) d=Math.min(d,HF(a,y-Y0,f)); return d; }, SKH=(a,y,f)=>Math.min(y>1.33?HF(a,y-Y0,f):9,y<1.46?SKN(a,y,f):9);
    const stp=[0.006,0.012,0.022,0.036,0.055], Pp=G.P, Nn=G.N, Cc=G.C, use={1:SKH,6:SKH,5:SKH,7:TRK,10:(a,y,f)=>clothD(a,y,f),14:TRK,15:TRK}, amt={1:0.34,6:0.28,5:0.55,7:0.42,10:0.42,14:0.5,15:0.5};
    for(let i=0;i<G.n;i++){ const t=G.tag[i], F=use[t]; if(!F) continue; const f=Pp[i*3], y=Pp[i*3+1], a=Pp[i*3+2], nf=Nn[i*3], ny=Nn[i*3+1], na=Nn[i*3+2], base=Math.min(0,F(a,y,f)); let occ=0, ws=0;
      for(let k=0;k<stp.length;k++){ const h=stp[k], d=F(a+na*h,y+ny*h,f+nf*h)-base, w=1/(1<<k); occ+=w*clamp((h-d)/h,0,1); ws+=w; }
      let ao=clamp(1-amt[t]*occ/ws,0.22,1);
      /* skin goes red, not grey, in its own shade */
      if(t===1||t===6||t===5){ Cc[i*3]*=Math.pow(ao,0.78); Cc[i*3+1]*=Math.pow(ao,1.06); Cc[i*3+2]*=Math.pow(ao,1.12); } else { Cc[i*3]*=ao; Cc[i*3+1]*=ao; Cc[i*3+2]*=ao; } }
  }
  await step("shade");

  /* ===== WHERE THE LIGHT REACHES HER. The Fire TV draws no shadows, so they are worked out here, once: from 17 sides of the sky the figure is drawn into two small maps of heights (the whole of her, and the head finer); then every point
     knows from which sides it is seen, kept as one number and one direction (seen from the side d = w + xyz.d): whatever light a track has, the chin shades the neck, the hair the cheek, the bust the ribs ===== */
  { const DR=[]; for(const [el,n,o0] of [[20,7,0],[46,6,0.4],[72,4,0.2]]) for(let k=0;k<n;k++){ const e=el*D2R, z=o0+k/n*TAU; DR.push([Math.cos(e)*Math.cos(z),Math.sin(e),Math.cos(e)*Math.sin(z)]); }
    /* points spread over all that throws shade (not the forearms, the hands, the microphone and the cards: they move) */
    const SP=[], HD=[], solid={1:1,5:1,6:1,7:1,8:1,10:1,14:1,15:1,16:1}, spread3=(F,k0,k1,tagOk)=>{ const I=F.I, Q=F.P; for(let k=k0;k<k1;k+=3){ const a=I[k], b=I[k+1], c=I[k+2]; if(tagOk&&!solid[F.tag[a]]) continue; const A=[Q[a*3],Q[a*3+1],Q[a*3+2]], U=[Q[b*3]-A[0],Q[b*3+1]-A[1],Q[b*3+2]-A[2]], W=[Q[c*3]-A[0],Q[c*3+1]-A[1],Q[c*3+2]-A[2]], hd=A[1]>1.36, st=hd?0.0036:0.0088;
      const n=Math.min(40,Math.max(1,Math.ceil(Math.max(Math.hypot(U[0],U[1],U[2]),Math.hypot(W[0],W[1],W[2]),Math.hypot(U[0]-W[0],U[1]-W[1],U[2]-W[2]))/st))); for(let i=0;i<=n;i++) for(let j=0;i+j<=n;j++){ const u=i/n, w=j/n, x=A[0]+U[0]*u+W[0]*w, y=A[1]+U[1]*u+W[1]*w, z=A[2]+U[2]*u+W[2]*w; if(hd) HD.push(x,y,z); if(!hd||((i+j)&1)===0) SP.push(x,y,z); } } };
    spread3(G,0,G.I.length,true); spread3(HG,hairBody[0],hairBody[1],false);
    const nH=HG.n, nG=G.n, vis=[new Float32Array(nG*17),new Float32Array(nH*17)], MB=224, MH=120, CB=0.0090, CH=0.0039, mb=new Float32Array(MB*MB), mh=new Float32Array(MH*MH), cB=[0,0.86,0], cH=[0,1.50,0];
    const arm=i=>{ const t=G.tag[i]; if(t===11){ let w=0; for(let k=0;k<4;k++){ const b=G.SI[i*4+k]; if(b===B.foreL||b===B.foreR||b===B.handL||b===B.handR) w+=G.SW[i*4+k]; } return w>0.35; } return !(solid[t]||t===20); };
    DR.forEach((d,q)=>{ const u=nrm3([d[2],0,-d[0]]), w=cross3(d,u); mb.fill(-9); mh.fill(-9);
      const put=(L,m,N,C,c)=>{ for(let k=0;k<L.length;k+=3){ const x=L[k]-c[0], y=L[k+1]-c[1], z=L[k+2]-c[2], i=((x*u[0]+y*u[1]+z*u[2])/C+N/2)|0, j=((x*w[0]+y*w[1]+z*w[2])/C+N/2)|0; if(i<0||j<0||i>=N||j>=N) continue; const h=x*d[0]+y*d[1]+z*d[2], e=j*N+i; if(h>m[e]) m[e]=h; } };
      put(SP,mb,MB,CB,cB); put(HD,mh,MH,CH,cH);
      const look=(F,o,skip)=>{ for(let v=0;v<F.n;v++){ if(skip&&skip(v)){ o[v*17+q]=1; continue; } if(F.N[v*3]*d[0]+F.N[v*3+1]*d[1]+F.N[v*3+2]*d[2]<-0.40){ o[v*17+q]=-1; continue; } const hd=F.P[v*3+1]>1.385, m=hd?mh:mb, N=hd?MH:MB, C=hd?CH:CB, c=hd?cH:cB, off=hd?0.0042:0.0100, x=F.P[v*3]+F.N[v*3]*off-c[0], y=F.P[v*3+1]+F.N[v*3+1]*off-c[1], z=F.P[v*3+2]+F.N[v*3+2]*off-c[2], fi=(x*u[0]+y*u[1]+z*u[2])/C+N/2-0.5, fj=(x*w[0]+y*w[1]+z*w[2])/C+N/2-0.5, i0=Math.floor(fi), j0=Math.floor(fj), a=fi-i0, b=fj-j0, h=x*d[0]+y*d[1]+z*d[2]+(hd?0.0022:0.0050); let s0=0;
          /* (a soft edge: 3 x 3 places, the outer ones by their share) */ for(let dj=-1;dj<=2;dj++) for(let di=-1;di<=2;di++){ const i=i0+di, j=j0+dj, k=(di===-1?1-a:di===2?a:1)*(dj===-1?1-b:dj===2?b:1); if(i<0||j<0||i>=N||j>=N||m[j*N+i]<=h) s0+=k; } o[v*17+q]=s0/9; } };
      look(G,vis[0],arm); look(HG,vis[1],null); });
    /* the best number and direction for each point (the sides it faces count most) */
    const fit=(F,V)=>{ const O=new Float32Array(F.n*4), M=new Float64Array(20); for(let v=0;v<F.n;v++){ M.fill(0); const n=[F.N[v*3],F.N[v*3+1],F.N[v*3+2]]; for(let q=0;q<17;q++){ const d=DR[q], k=0.12+Math.max(0,d[0]*n[0]+d[1]*n[1]+d[2]*n[2]), r=[d[0],d[1],d[2],1], y=V[v*17+q]; if(y<0) continue; for(let i=0;i<4;i++){ for(let j=0;j<4;j++) M[i*5+j]+=k*r[i]*r[j]; M[i*5+4]+=k*r[i]*y; } }
        for(let i=0;i<3;i++) M[i*5+i]+=0.12; for(let i=0;i<4;i++){ const p=M[i*5+i]||1e-9; for(let j=i;j<5;j++) M[i*5+j]/=p; for(let k=0;k<4;k++) if(k!==i){ const f=M[k*5+i]; for(let j=i;j<5;j++) M[k*5+j]-=f*M[i*5+j]; } } for(let i=0;i<4;i++) O[v*4+i]=M[i*5+4]; }
      /* a little smoothed over the skin (points at one place together) */ const id=new Int32Array(F.n), mp=new Map(); let m=0; for(let v=0;v<F.n;v++){ const k=Math.round(F.P[v*3]*4000)*73856093^Math.round(F.P[v*3+1]*4000)*19349663^Math.round(F.P[v*3+2]*4000)*83492791; let e=mp.get(k); if(e==null){ e=m++; mp.set(k,e); } id[v]=e; }
      const A=new Float32Array(m*4), W=new Float32Array(m); for(let v=0;v<F.n;v++){ for(let i=0;i<4;i++) A[id[v]*4+i]+=O[v*4+i]; W[id[v]]++; } for(let e=0;e<m;e++) for(let i=0;i<4;i++) A[e*4+i]/=W[e];
      for(let it=0;it<2;it++){ const S=new Float32Array(m*4), T=new Float32Array(m); for(let k=0;k<F.I.length;k+=3) for(let q=0;q<3;q++){ const a=id[F.I[k+q]], b=id[F.I[k+(q+1)%3]]; for(let i=0;i<4;i++){ S[a*4+i]+=A[b*4+i]; S[b*4+i]+=A[a*4+i]; } T[a]++; T[b]++; } for(let e=0;e<m;e++) if(T[e]) for(let i=0;i<4;i++) A[e*4+i]=A[e*4+i]*0.5+S[e*4+i]/T[e]*0.5; }
      for(let v=0;v<F.n;v++) for(let i=0;i<4;i++) O[v*4+i]=A[id[v]*4+i]; return O; };
    G.V=fit(G,vis[0]); HG.V=fit(HG,vis[1]); }
  await step("light");

  /* ===== THE ATLAS, drawn by code ===== */
  const cv=(typeof document!=="undefined")?document.createElement("canvas"):new OffscreenCanvas(AT,AT); cv.width=AT; cv.height=AT; const X=cv.getContext("2d",{willReadFrequently:true});
  paintAtlas(X,P,{headUV:(a,y,f)=>{ const u=hUVs(a,y,f), q=UV(RC.head,u[0],u[1]); return [q[0]*AT,(1-q[1])*AT]; }, hairline:hairline, HO:HO, HF:HF, lipTop:lipTop, lipBot:lipBot, KE:KE, LITE:LITE, strap:strapPts, lock:lockPts, chestE:chestE, chestY:chestY, cardSh:cardSh});
  const px=atlasData(X,P); skinShine(px,P,(a,y)=>{ const f=-0.06+hitOut(HF,a,y,-0.06,0,0,1,0.26), u=hUVs(a,y,f), q=UV(RC.head,u[0],u[1]); return [q[0]*AT,(1-q[1])*AT]; }); clothRelief(px,P); cv.width=1; cv.height=1;
  await step("atlas");
  const pack=g=>({P:new Float32Array(g.P),N:new Float32Array(g.N),U:new Float32Array(g.U),C:new Float32Array(g.C),SI:new Uint16Array(g.SI),SW:new Float32Array(g.SW),S:new Float32Array(g.S),T:new Float32Array(g.T),V:g.V,I:g.n>65535?new Uint32Array(g.I):new Uint16Array(g.I),n:g.n});
  const hf={mic:handFrames.mic}; for(const sd of [-1,1]){ const f=handFrames[sd]; hf[sd]={l:f.l,t:f.t,p:f.p,w:f.w}; }
  const cnt={}; { const I=G.I; for(let k=0;k<I.length;k+=3){ const t=G.tag[I[k]]; cnt[t]=(cnt[t]||0)+1; } cnt.hair=HG.I.length/3; }
  return {G:pack(G),HG:pack(HG),px:px,hf:hf,lite:LITE,kind:o.kind||"reporter",seed:o.seed||7,parts:PH.join(", "),count:cnt,work:Math.round(work)};
}

/* ---------------- THREE: the skeleton, the two skinned meshes, the shadow, the person (on the page's own thread) ---------------- */
function assemble(THREE,D,T0,how){
  const LITE=!!D.lite, P=personOf(D.kind,D.seed), G=D.G, HG=D.HG, J=i=>BONES[i][2];
  const handFrames={mic:D.hf.mic}; for(const sd of [-1,1]){ const f=D.hf[sd], lv=f.l, tv=f.t, pv=f.p, wr=f.w; handFrames[sd]={l:lv,t:tv,p:pv,w:wr,H:(l,t,p)=>[wr[0]+lv[0]*l+tv[0]*t+pv[0]*p, wr[1]+lv[1]*l+tv[1]*t+pv[1]*p, wr[2]+lv[2]*l+tv[2]*t+pv[2]*p]}; }
  const root=new THREE.Group(); root.name="mx-lady-b";
  /* (she herself, inside the root: her own mirror image when the lens stands on the other side) */
  const self=new THREE.Group(); self.name="mx-lady-self"; root.add(self);
  const bones=BONES.map(b=>{ const o=new THREE.Bone(); o.name="lb-"+b[0]; return o; });
  BONES.forEach((b,i)=>{ const p=b[2]; if(b[1]<0){ bones[i].position.set(p[0],p[1],p[2]); self.add(bones[i]); } else { const q=BONES[b[1]][2]; bones[i].position.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]); bones[b[1]].add(bones[i]); } });
  root.updateMatrixWorld(true);
  const skel=new THREE.Skeleton(bones);
  const tex=new THREE.DataTexture(new Uint8Array(D.px.buffer),AT,AT,THREE.RGBAFormat); tex.flipY=true; tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=LITE?2:8; tex.generateMipmaps=true; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.magFilter=THREE.LinearFilter; tex.needsUpdate=true;
  const BA=(a,k)=>new THREE.BufferAttribute(a,k);
  const mkGeo=(g,tang)=>{ const ge=new THREE.BufferGeometry(); ge.setAttribute("position",BA(g.P,3)); ge.setAttribute("normal",BA(g.N,3)); ge.setAttribute("uv",BA(g.U,2));
    ge.setAttribute("color",BA(g.C,3)); ge.setAttribute("skinIndex",BA(g.SI,4)); ge.setAttribute("skinWeight",BA(g.SW,4)); if(!tang) ge.setAttribute("aSurf",BA(g.S,3)); ge.setAttribute("aVis",BA(g.V,4));
    if(tang) ge.setAttribute("aTan",BA(g.T,3)); ge.setIndex(BA(g.I,1)); ge.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),2.5); return ge; };
  const bodyM=skinMaterial(THREE,tex,LITE), hairM=hairMaterial(THREE,tex,LITE,P);
  const body=new THREE.SkinnedMesh(mkGeo(G,false),bodyM), hair=new THREE.SkinnedMesh(mkGeo(HG,true),hairM);
  for(const m of [body,hair]){ m.frustumCulled=false; self.add(m); m.bind(skel,new THREE.Matrix4()); m.castShadow=!LITE; m.receiveShadow=!LITE; }
  body.name="mx-lady-body"; hair.name="mx-lady-hair"; hair.renderOrder=1;
  /* the soft shadow under her (a painted blob on the ground, no light needed) */
  const sc=(typeof document!=="undefined")?document.createElement("canvas"):new OffscreenCanvas(128,128); sc.width=128; sc.height=128; { const s=sc.getContext("2d"); s.clearRect(0,0,128,128);
    const blob=(x,y,rx,ry,a)=>{ s.save(); s.translate(x,y); s.scale(rx,ry); const g=s.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,"rgba(0,0,0,"+a+")"); g.addColorStop(0.5,"rgba(0,0,0,"+(a*0.5)+")"); g.addColorStop(1,"rgba(0,0,0,0)"); s.fillStyle=g; s.beginPath(); s.arc(0,0,1,0,TAU); s.fill(); s.restore(); };
    blob(64,64,62,58,0.42); blob(66,42,30,15,0.55); blob(66,86,30,15,0.55); }
  const stex=new THREE.CanvasTexture(sc); stex.colorSpace=THREE.SRGBColorSpace;
  const shM=new THREE.MeshBasicMaterial({map:stex,color:0xffffff,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,opacity:LITE?0.9:0.6});
  const shG=new THREE.PlaneGeometry(0.56,0.52); shG.rotateX(-PI/2); const shadow=new THREE.Mesh(shG,shM); shadow.position.set(0.03,0.004,0); shadow.renderOrder=0; shadow.name="mx-lady-shadow"; self.add(shadow);
  /* the stage's microphone point: the grip */
  const hand=new THREE.Object3D(); hand.name="mx-lady-hand"; { const f=handFrames[1], g=handFrames.mic.gc, w=f.H(g[0],g[1],g[2]), wr=J(B.handR); hand.position.set(w[0]-wr[0],w[1]-wr[1],w[2]-wr[2]); bones[B.handR].add(hand); }

  /* ===== THE PERSON: how she stands and moves ===== */
  const A=createPose(THREE,self,bones,handFrames,P,shadow);
  /* the lens: where the camera stood when she was last drawn (she looks into it now and then) */
  body.onBeforeRender=function(r,s,cam){ A.cam.setFromMatrixPosition(cam.matrixWorld); A.camOk=true; };
  const info={ name:"Victoria Myers", tris:(G.I.length+HG.I.length)/3+2, calls:3, verts:G.n+HG.n, ms:Math.round(now0()-T0), work:D.work, parts:D.parts, count:D.count, how:how, texMB:+((AT*AT*4*1.33+128*128*4*1.33)/1048576).toFixed(1) };
  const L={ root:root, hand:hand, ownMic:true, info:info, body:body, hairMesh:hair, bones:bones, pose:A,
    update:function(dt,t,st){ try{ A.step(root,dt,t,st||{}); }catch(e){ if(!L._warned){ L._warned=1; try{ console.warn("lady-b",e); }catch(x){} } } },
    dispose:function(){ if(root.parent) root.parent.remove(root); body.geometry.dispose(); hair.geometry.dispose(); bodyM.dispose(); hairM.dispose(); tex.dispose(); stex.dispose(); shM.dispose(); shG.dispose(); skel.dispose&&skel.dispose(); } };
  return L;
}

/* ---------------- making her: in a worker (the page's picture runs on while she is built), else here in short pieces ---------------- */
const now0=()=>typeof performance!=="undefined"?performance.now():Date.now();
function viaWorker(opt){ return new Promise((res,rej)=>{ let w=null; try{ w=new Worker(new URL(import.meta.url),{type:"module"}); }catch(e){ rej(e); return; }
  const end=()=>{ clearTimeout(to); try{ w.terminate(); }catch(e){} }, to=setTimeout(()=>{ end(); rej(new Error("slow")); },60000);
  w.onmessage=e=>{ end(); const m=e.data||{}; if(m.ok&&m.d) res(m.d); else rej(new Error(m.err||"worker")); };
  w.onerror=e=>{ end(); try{ e.preventDefault(); }catch(x){} rej(new Error("worker failed")); };
  w.postMessage(opt); }); }
export async function createLady(o){
  o=o||{}; const T0=now0(), opt={lite:!!o.lite,kind:o.kind||"reporter",seed:o.seed||7}; let D=null, how="page";
  if(o.worker!==false&&typeof Worker!=="undefined"&&typeof OffscreenCanvas!=="undefined"&&typeof document!=="undefined"){ try{ D=await viaWorker(opt); how="worker"; }catch(e){ D=null; } }
  if(!D) D=await buildLady(opt);
  return assemble(o.THREE,D,T0,how);
}
if(typeof document==="undefined"&&typeof self!=="undefined"&&typeof WorkerGlobalScope!=="undefined"&&self instanceof WorkerGlobalScope){
  self.onmessage=async e=>{ try{ const d=await buildLady(e.data||{}), tr=[]; for(const g of [d.G,d.HG]) for(const k in g) if(g[k]&&g[k].buffer) tr.push(g[k].buffer);
      tr.push(d.px.buffer); self.postMessage({ok:true,d:d},tr); }
    catch(err){ self.postMessage({ok:false,err:String(err&&err.message||err)}); } };
}

/* ---------------- the materials ---------------- */
/* THE LIGHT ON HER. The lamps of the place (their colours and their sides are the game's own) and, as at every interview on television, a soft lamp on the camera that opens the shade; the camera's white balance takes a part of the lamps' orange away.
   mxSeen: how much of the light from the side d reaches this point (worked out when she was built). KD, KF, KA: how strong the lamps, the camera's lamp and the sky are on her: the game's film makes a small step in the light a big one, a face needs small steps */
const KD=0.24, KF=0.095, KA=0.75;
const LIT_V=[`#include <common>
attribute vec4 aVis; varying vec4 vVis;`,`#include <skinnormal_vertex>
	vec3 mxV = aVis.xyz;
	#ifdef USE_SKINNING
	mxV = ( skinMatrix * vec4( mxV, 0.0 ) ).xyz;
	#endif
	vVis = vec4( ( modelViewMatrix * vec4( mxV, 0.0 ) ).xyz, aVis.w );`];
const LIT_F=`varying vec4 vVis;
	float mxSeen( const in vec3 d ) { return smoothstep( 0.06, 0.94, vVis.w + dot( vVis.xyz, d ) ); }
	vec3 mxWhite( const in vec3 c, const in float k ) { return mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), k ); }`;
/* the sky's light and the camera's lamp, after the lamps are done */
const litEnd=shine=>`#include <lights_fragment_begin>
	{ vec3 mxN = geometryNormal, mxE = geometryViewDir; float mxSky = 0.42 + 0.58 * mxSeen( normalize( mxN + 0.6 * ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
	irradiance = mxWhite( irradiance, 0.3 ) * ${KA.toFixed(3)} * mxSky;
	#if ( NUM_DIR_LIGHTS > 0 )
	vec3 mxSum = vec3( 0.0 ); for( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) mxSum += directionalLights[ i ].color;
	float mxFr = saturate( dot( mxN, mxE ) );
	irradiance += mxWhite( mxSum, 0.6 ) * ${KF.toFixed(3)} * ( 0.45 + 0.55 * mxFr ) * ( 0.35 + 0.65 * mxSeen( mxE ) );${shine?`
	vec3 mxL = normalize( mxE + 0.42 * ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
	reflectedLight.directSpecular += mxWhite( mxSum, 0.6 ) * ${(KF*0.75).toFixed(3)} * saturate( dot( mxN, mxL ) ) * ( 0.35 + 0.65 * mxSeen( mxL ) ) * BRDF_GGX( mxL, mxE, mxN, material );`:""}
	#endif
	}`;
/* the body: one physically based material; each vertex says how rough it is, whether it is metal and how much it is skin (the light wraps round skin and warms in its shade) */
const SKIN_DIRECT=`
	vec3 mxC = mxWhite( directLight.color, 0.4 ) * ( ${KD.toFixed(3)} * mxSeen( directLight.direction ) );
	float dotNLr = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( dotNLr );
	vec3 irradiance = dotNL * mxC * 1.5;
	float mxW = vSurf.z * 0.42;
	vec3 mxIrr = dotNL * mxC;
	if( mxW > 0.0 ) { float wd = saturate( ( dotNLr + mxW ) / ( 1.0 + mxW ) ); float tm = saturate( wd * ( 1.0 - wd ) * 4.0 ); mxIrr = mxC * wd * mix( vec3( 1.0 ), vec3( 1.0, 0.62, 0.50 ), tm * tm * vSurf.z * 0.50 ); }`;
function patchDirect(chunk,body){ const a="\tfloat dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;"; if(chunk.indexOf(a)<0) return null; return chunk.replace(a,body); }
function litVertex(vs){ return vs.replace("#include <common>",LIT_V[0]).replace("#include <skinnormal_vertex>",LIT_V[1]); }
function skinMaterial(THREE,tex,lite){
  const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,metalness:0,envMapIntensity:0.55});
  m.polygonOffset=true; m.polygonOffsetFactor=1; m.polygonOffsetUnits=0;   /* (triangles seen edge-on step back a little: none of them shines through from behind at a single point) */
  m.onBeforeCompile=sh=>{
    sh.vertexShader=litVertex(sh.vertexShader).replace("attribute vec4 aVis;","attribute vec3 aSurf;\nvarying vec3 vSurf;\nattribute vec4 aVis;").replace("#include <begin_vertex>","#include <begin_vertex>\nvSurf = aSurf;");
    let pd=patchDirect(THREE.ShaderChunk.lights_physical_pars_fragment,SKIN_DIRECT);
    if(pd) pd=pd.replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );","reflectedLight.directDiffuse += mxIrr * BRDF_Lambert( material.diffuseColor );");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vSurf;\n"+LIT_F).replace("#include <roughnessmap_fragment>","float roughnessFactor = vSurf.x * mix( 0.52, 1.0, vSurf.z > 0.01 ? sampledDiffuseColor.a : 1.0 );   // (the picture's fourth number: on skin where it shines, on cloth the height of its folds)")
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
	{ vec2 mxU = dFdx( vMapUv ), mxW = dFdy( vMapUv ); vec3 mxSx = dFdx( - vViewPosition ), mxSy = dFdy( - vViewPosition );
	vec2 mxDh = ( vec2( texture2D( map, vMapUv + mxU ).a, texture2D( map, vMapUv + mxW ).a ) - sampledDiffuseColor.a ) * 0.012 * step( vSurf.z, 0.01 );
	vec3 mxR1 = cross( mxSy, normal ), mxR2 = cross( normal, mxSx ); float mxDe = dot( mxSx, mxR1 );
	normal = normalize( abs( mxDe ) * normal - sign( mxDe ) * ( mxDh.x * mxR1 + mxDh.y * mxR2 ) + normal * 1e-12 ); }`).replace("#include <metalnessmap_fragment>","float metalnessFactor = vSurf.y;").replace("#include <lights_fragment_begin>",litEnd(true));
    if(pd) sh.fragmentShader=sh.fragmentShader.replace("#include <lights_physical_pars_fragment>",pd);
  };
  m.customProgramCacheKey=()=>"mx-lady-b6-skin"+(lite?"-lo":"");
  return m; }
/* the hair: strands (see-through at their edges), their own sheen along the strand (two bands: a white one and a coloured one further down) and the light that comes through them from behind */
function hairMaterial(THREE,tex,lite,P){
  const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:0.62,metalness:0,side:THREE.DoubleSide,alphaTest:0.34,envMapIntensity:0.35});
  m.alphaToCoverage=true; m.polygonOffset=true; m.polygonOffsetFactor=1; m.polygonOffsetUnits=0;
  const hc=P.hairHi;
  m.onBeforeCompile=sh=>{
    sh.vertexShader=litVertex(sh.vertexShader).replace("attribute vec4 aVis;","attribute vec3 aTan;\nvarying vec3 vTanV;\nattribute vec4 aVis;").replace("vVis = vec4(","vec3 mxT = aTan;\n\t#ifdef USE_SKINNING\n\tmxT = ( skinMatrix * vec4( aTan, 0.0 ) ).xyz;\n\t#endif\n\tvTanV = normalize( ( modelViewMatrix * vec4( mxT, 0.0 ) ).xyz );\n\tvVis = vec4(");
    let lp=THREE.ShaderChunk.lights_physical_pars_fragment;
    const a="\treflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );";
    if(lp.indexOf(a)>=0) lp=lp.replace(a,`\tvec3 mxTt = normalize( vTanV ); vec3 mxH = normalize( directLight.direction + geometryViewDir );
	float mxT1 = dot( mxTt, normalize( mxH + geometryNormal * ( 0.22 + mxJit ) ) ), mxT2 = dot( mxTt, normalize( mxH - geometryNormal * ( 0.18 - mxJit ) ) );
	float mxS1 = pow( sqrt( max( 0.0, 1.0 - mxT1 * mxT1 ) ), 90.0 ), mxS2 = pow( sqrt( max( 0.0, 1.0 - mxT2 * mxT2 ) ), 24.0 );
	float mxWr = saturate( ( dot( geometryNormal, directLight.direction ) + 0.45 ) / 1.45 );
	reflectedLight.directSpecular += mxC * mxWr * ( 0.060 * mxS1 + 0.090 * mxS2 * vec3( ${hc[0].toFixed(3)}, ${hc[1].toFixed(3)}, ${hc[2].toFixed(3)} ) );
	reflectedLight.directDiffuse += mxC * pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 6.0 ) * 0.25 * material.diffuseColor;`);
    const pd=patchDirect(lp,"\tvec3 mxC = mxWhite( directLight.color, 0.4 ) * ( "+KD.toFixed(3)+" * mxSeen( directLight.direction ) );\n\tfloat dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.35 ) / 1.35 );\n\tvec3 irradiance = dotNL * mxC;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vTanV;\nfloat mxJit = 0.0;   // (each strand tips the light its own way)\n"+LIT_F.replace("return smoothstep(","return 0.24 + 0.76 * smoothstep(")).replace("#include <map_fragment>","#include <map_fragment>\n\tmxJit = ( sampledDiffuseColor.g - 0.37 ) * 0.55;").replace("#include <lights_fragment_begin>",litEnd(false)).replace("#include <lights_physical_pars_fragment>",pd||lp);
  };
  m.customProgramCacheKey=()=>"mx-lady-b5-hair"+(lite?"-lo":"");
  return m; }

/* ---------------- the atlas: every colour she wears, drawn by code ---------------- */
function paintAtlas(X,P,o){
  const r=rng(hash("paint|"+P.seed)), R=RC, LITE=o.LITE;
  X.fillStyle="#808080"; X.fillRect(0,0,AT,AT);
  const rect=(rc,c)=>{ X.fillStyle=c; X.fillRect(rc[0],rc[1],rc[2],rc[3]); };
  /* the grain of skin and cloth: each pixel (or block of size) a little toward black or white (or col), by a seeded hash */
  const noise=(rc,amp,size,col)=>{ const x0=rc[0]|0, y0=rc[1]|0, w=rc[2]|0, h=rc[3]|0, Dd=X.getImageData(x0,y0,w,h), d=Dd.data, sz=Math.max(1,Math.round(size)), seed=(r()*4294967296)>>>0, tc=col?[col[0]*255,col[1]*255,col[2]*255]:null;
    for(let y=0;y<h;y++){ const by=Math.imul(((y/sz)|0)+7,0x85EBCA77); for(let x=0;x<w;x++){ let k=(Math.imul(((x/sz)|0)+1,0x9E3779B1)^by^seed)>>>0; k=Math.imul(k^(k>>>16),0x7feb352d); k=Math.imul(k^(k>>>15),0x846ca68b); k=(k^(k>>>16))>>>0;
      const a=amp*((k&0xffff)/65535), i=(y*w+x)*4; let tr,tg,tb; if(tc){ tr=tc[0]; tg=tc[1]; tb=tc[2]; } else { tr=tg=tb=(k>>>16)&1?255:0; }
      d[i]+=(tr-d[i])*a; d[i+1]+=(tg-d[i+1])*a; d[i+2]+=(tb-d[i+2])*a; } }
    X.putImageData(Dd,x0,y0); };
  const clip=(rc,f)=>{ X.save(); X.beginPath(); X.rect(rc[0],rc[1],rc[2],rc[3]); X.clip(); f(); X.restore(); };
  const blot=(x,y,rx,ry,c,a,rot)=>{ X.save(); X.translate(x,y); if(rot) X.rotate(rot); X.scale(rx,ry); const g=X.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,rgba(c,a)); g.addColorStop(0.55,rgba(c,a*0.42)); g.addColorStop(1,rgba(c,0)); X.fillStyle=g; X.beginPath(); X.arc(0,0,1,0,TAU); X.fill(); X.restore(); };
  const line=(pts,w,c,al)=>{ X.strokeStyle=rgba(c,al); X.lineWidth=w; X.lineCap="round"; X.lineJoin="round"; X.beginPath(); pts.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); X.stroke(); };
  /* a soft band along a line: a few strokes over each other, wide and faint to narrow and full */
  const band=(pts,w,c,al)=>{ for(let k=0;k<4;k++) line(pts,w*(1-k*0.22),c,al*0.30); };
  rect(R.white,"#ffffff"); rect(R.dark,"#2a2a2c"); rect(R.mouth,"#3a1412");
  /* the teeth: even, a natural white, each a little rounded, a soft line between two, small dark corners below, the gum's shade above */
  { const t=R.teeth, g=X.createLinearGradient(0,t[1],0,t[1]+t[3]); g.addColorStop(0,"#c9a69c"); g.addColorStop(0.16,"#e6ddd2"); g.addColorStop(0.55,"#f3ede3"); g.addColorStop(0.90,"#ebe5dc"); g.addColorStop(1,"#cfc7bd"); X.fillStyle=g; X.fillRect(t[0],t[1],t[2],t[3]); const E=[0]; for(let k=1;k<=5;k++) E.push(E[k-1]+[11.5,9.6,10.4,9.2,8.4][k-1]); const kx=62/E[5];
    for(let k=0;k<=5;k++) for(const sd of k?[-1,1]:[1]){ const x=t[0]+t[2]*0.5+sd*E[k]*kx, a=0.20+0.05*k; for(const [w,al] of [[5,a*0.30],[2.6,a*0.45],[1.1,a]]){ X.fillStyle="rgba(120,92,80,"+al+")"; X.fillRect(x-w/2,t[1]+3,w,t[3]-3); } X.fillStyle="rgba(58,22,20,0.85)"; X.beginPath(); X.moveTo(x-2.6,t[1]+t[3]+1); X.lineTo(x,t[1]+t[3]*(0.86-0.01*k)); X.lineTo(x+2.6,t[1]+t[3]+1); X.closePath(); X.fill(); } }

  /* ---- THE HEAD: skin, a TV make-up (soft contour, light and blush), the eyes' lines, the brows, the lips, the hair over the scalp ---- */
  const S=P.skin, KE=o.KE;
  clip(R.head,()=>{
    const hd=R.head; rect(hd,rgb(S));
    const sf=(a,y)=>-0.06+hitOut(o.HF,a,y,-0.06,0,0,1,0.26), U=(a,y)=>o.headUV(a,y,sf(a,y));
    /* a soft spot on the face: its place and its size in metres (seen from the front) */
    const bm=(a,y,rx,ry,c,al,rot)=>{ const e=0.003, p=U(a,y), q=U(a+(a>0?-e:e),y), s=U(a,y-e), kx=clamp(Math.hypot(q[0]-p[0],q[1]-p[1])/e,600,3200), ky=clamp(Math.hypot(s[0]-p[0],s[1]-p[1])/e,600,3200); blot(p[0],p[1],rx*kx,ry*ky,c,al,rot); };
    /* what colour skin has where: the forehead a little golden, the cheeks, the nose, the chin and the lids rosier, the jaw and the neck cooler and paler */
    for(let i=0;i<110;i++){ const x=hd[0]+r()*hd[2], y=hd[1]+r()*hd[3]; blot(x,y,8+r()*26,8+r()*26,[[0.80,0.57,0.49],[0.91,0.75,0.65],[0.84,0.59,0.53],[0.80,0.66,0.55]][(r()*4)|0],0.05+r()*0.05); }
    bm(0,0.0520,0.0480,0.0240,[0.865,0.700,0.575],0.42); bm(0,0.048,0.026,0.014,P.lite,0.16); bm(0,0.006,0.0040,0.017,P.lite,0.20); bm(0,-0.0170,0.0052,0.0044,P.lite,0.20); bm(0,-0.0225,0.0125,0.0085,P.cheek,0.24); bm(0,-0.0820,0.0130,0.0090,P.cheek,0.14); bm(0,-0.0820,0.0085,0.0050,P.lite,0.14); bm(0,-0.0690,0.0130,0.0040,P.shade,0.16); bm(0,-0.0385,0.0024,0.0050,P.shade,0.10);
    for(const sd of [-1,1]){
      bm(sd*0.0580,0.0300,0.0120,0.0220,[0.735,0.565,0.490],0.16); bm(sd*0.0440,-0.0640,0.0200,0.0150,[0.765,0.600,0.525],0.30,sd*0.5); bm(sd*0.0415,-0.0120,0.0230,0.0160,P.cheek,0.24,sd*-0.35); bm(sd*0.0370,-0.0160,0.0130,0.0095,P.cheek,0.16); bm(sd*0.0440,0.0015,0.0125,0.0056,P.lite,0.24,sd*-0.25);
      bm(sd*0.0285,-0.0010,0.0125,0.0046,[0.690,0.480,0.450],0.26,sd*-0.12); bm(sd*0.0300,-0.0085,0.0130,0.0060,P.lite,0.16);
      bm(sd*0.0205,-0.0330,0.0030,0.0110,P.shade,0.17,sd*0.42); bm(sd*0.0258,-0.0300,0.0050,0.0110,P.lite,0.10,sd*0.42); bm(sd*0.0272,-0.0500,0.0042,0.0046,P.shade,0.17);
      for(let k=0;k<6;k++) bm(sd*lerp(0.0082,0.0114,k/5),lerp(0.0170,-0.0150,k/5),0.0034,0.0068,P.shade,0.030);
      bm(sd*0.0146,-0.0255,0.0024,0.0050,[0.62,0.36,0.30],0.20); bm(sd*0.0056,-0.0332,0.0030,0.0016,[0.30,0.12,0.10],0.70); }
    /* a few pale freckles over the nose and the cheeks */
    for(let i=0;i<64;i++){ const a=(r()+r()-1)*0.052, y=-0.0060-0.018*r()+0.010*r(), q=U(a,y); X.fillStyle="rgba(158,98,72,"+(0.07+0.13*r())+")"; X.beginPath(); X.arc(q[0],q[1],0.5+0.45*r(),0,TAU); X.fill(); }
    noise(hd,0.020,1.0); noise(hd,0.012,3.0);
    /* round the eyes */
    for(const sd of [-1,1]){ const E=(s,mm,up)=>{ const Xm=lerp(EM.x0,EM.x1,s); return U(sd*(EYE.a+Xm*KE),EYE.y+(lidY(clamp(s,0,1),up)+mm)*KE); }, row=(s0,s1,f,up)=>{ const L=[]; for(let k=0;k<=18;k++){ const s=lerp(s0,s1,k/18); L.push(E(s,f(s),up)); } return L; };
      for(let h=0;h<9;h++) line(row(0.08,1.03,s=>0.4+h*0.66,true),3.4,[0.56,0.37,0.31],0.115*(1-h/10)); for(let h=0;h<5;h++) line(row(0.50,1.05,s=>0.4+h*0.66,true),3.0,[0.42,0.27,0.22],0.085*(1-h/6));
      line(row(0.06,1.00,s=>3.0+1.5*Math.sin(PI*s),true),1.5,[0.46,0.28,0.24],0.40); line(row(0.10,0.98,s=>4.0+1.5*Math.sin(PI*s),true),1.6,[0.93,0.77,0.67],0.20);
      bm(sd*(EYE.a-0.0140),EYE.y-0.0010,0.0032,0.0028,P.lite,0.26); bm(sd*(EYE.a+0.0010),EYE.y+0.0150,0.0110,0.0026,P.lite,0.20);
      /* the lash line: fine at the inner corner, fuller outward, running out softly */
      { const L=row(0.07,1.0,s=>0.20,true); for(let k=0;k<L.length-1;k++) line([L[k],L[k+1]],lerp(0.8,2.1,k/(L.length-1)),[0.150,0.095,0.075],0.84); const e=E(1.0,0.2,true), w=U(sd*(EYE.a+(EM.x1+1.9)*KE),EYE.y+(EM.y1+1.2)*KE); line([L[L.length-2],e,w],1.2,[0.17,0.11,0.085],0.55); }
      line(row(0.40,1.0,s=>-0.45,false),1.2,[0.40,0.25,0.20],0.40); line(row(0.10,0.6,s=>-0.4,false),1.0,[0.60,0.38,0.33],0.30); line(row(0.10,0.92,s=>-2.6,false),2.2,[0.93,0.76,0.66],0.18); }
    /* the brows: a soft shade first, then many short hairs that stand up a little at the inner end, where they are few, and lie along the arch */
    for(const sd of [-1,1]){ const by=u=>0.0318+0.0050*sst(0,0.68,u)-0.0058*sst(0.60,1.04,u), ba=u=>sd*lerp(0.0142,0.0552,u), th=u=>lerp(0.0044,0.0034,sst(0,0.5,u))*lerp(1,0.24,sst(0.55,1,u)), full=u=>sst(-0.10,0.24,u);
      const L=[]; for(let k=0;k<=14;k++) L.push(U(ba(k/14),by(k/14))); for(let k=0;k<14;k++){ const u=(k+0.5)/14; line([L[k],L[k+1]],th(u)*1900,P.brow,0.10*full(u)); line([L[k],L[k+1]],th(u)*1200,P.brow,0.16*full(u)); }
      for(let i=0;i<(LITE?420:640);i++){ const u=Math.pow(r(),0.90); if(r()>full(u)) continue; const a=ba(u), y=by(u)+(r()+r()-1)*0.62*th(u), p=U(a,y), up=lerp(0.85,-0.40,sst(0.0,0.92,u))+(r()-0.5)*0.40, l=(0.0024+0.0018*r())*lerp(1,0.75,u), q=U(a+sd*Math.cos(up)*l,y+Math.sin(up)*l); X.strokeStyle=rgba(mix3(P.brow,r()<0.45?[0.33,0.22,0.14]:P.hairC,0.45*r()),0.18+0.30*r()); X.lineWidth=0.5+0.5*r(); X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(q[0],q[1]); X.stroke(); } }
    /* the lips: rose, fuller light in the middle of the lower one, a soft edge */
    { const N=28, top=[], bot=[], mid=[]; for(let k=0;k<=N;k++){ const a=lerp(-0.0249,0.0249,k/N); top.push(U(a,o.lipTop(a)+0.0003)); bot.push(U(a,o.lipBot(a)-0.0003)); mid.push(U(a,mouthY(a))); }
      const path=()=>{ X.beginPath(); top.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); for(let k=N;k>=0;k--) X.lineTo(bot[k][0],bot[k][1]); X.closePath(); };
      path(); X.fillStyle=rgb(P.lip); X.fill(); X.strokeStyle=rgba(mix3(P.lip,S,0.45),0.40); X.lineWidth=2.4; X.stroke(); X.strokeStyle=rgba(P.lip,0.30,0.90); X.lineWidth=1.2; X.stroke();
      X.save(); path(); X.clip(); bm(0,-0.0585,0.0110,0.0036,[0.95,0.69,0.66],0.42); bm(0,-0.0478,0.0085,0.0022,[0.92,0.63,0.60],0.24); for(const sd of [-1,1]) bm(sd*0.0215,-0.0510,0.0065,0.0065,[0.62,0.30,0.29],0.35);
      for(let i=0;i<46;i++){ const a=(r()*2-1)*0.021, y0=mouthY(a), lo=r()<0.6; const p=U(a,lo?y0-0.001:y0+0.001), q=U(a*1.04,lo?o.lipBot(a)+0.0012:o.lipTop(a)-0.001); X.strokeStyle="rgba(120,45,45,"+(0.05+0.08*r())+")"; X.lineWidth=0.7; X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(q[0],q[1]); X.stroke(); } X.restore();
      line(mid,1.3,[0.46,0.18,0.17],0.55); }
    /* the hair over the scalp: its colour above the hairline, strokes running back; the line itself is soft and uneven */
    { const ys=hd[1], h=hd[3], uvOf=(th,el)=>[hd[0]+((sOfThP(th)+1)/2)*hd[2], ys+((84*D2R-el)/(140*D2R))*0.80*h];
      X.save(); X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+0.6*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); }
      X.lineTo(hd[0]+hd[2],ys); X.lineTo(hd[0],ys); X.closePath(); X.fillStyle=rgb(mix3(P.hairC,P.hairLo,0.45)); X.fill(); X.restore();
      for(let i=0;i<(LITE?1000:1700);i++){ const th=-PI+TAU*r(), el=o.hairline(th)+r()*70*D2R, p=uvOf(th,el); X.strokeStyle=rgba(r()<0.55?P.hairC:r()<0.6?P.hairHi:P.hairLo,0.25+0.35*r()); X.lineWidth=0.6+r()*0.8; X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(p[0]+(r()-0.5)*3,p[1]-4-r()*8); X.stroke(); }
      /* the edge melts into the skin: a soft veil first, then fine hairs that grow out of the skin in front of the line and lie back over it, few far out, many close to it */
      for(const [d0,w0,al] of [[0.2,5,0.34],[-0.5,6,0.22],[-1.3,7,0.13],[-2.2,8,0.07]]){ X.strokeStyle=rgba(mix3(P.hairC,P.hairLo,0.35),al); X.lineWidth=w0; X.lineJoin="round"; X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+d0*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); } X.stroke(); }
      for(let i=0;i<2600;i++){ const th=-PI+TAU*r(), at=Math.abs(th)/D2R, sg=th<0?-1:1, d0=5.6*Math.pow(r(),1.7), back=sst(14,46,at), l=(3.5+6*r())*(1-0.05*d0), dth=sg*l*lerp(0.35+0.5*r(),0.90+0.2*r(),back)*D2R, del=l*lerp(0.95,-0.10+0.35*r(),back)*D2R, e0=o.hairline(th)-d0*D2R, p=uvOf(th,e0), m=uvOf(th+dth*0.45,e0+del*0.62), q=uvOf(th+dth,e0+del); if(Math.abs(p[0]-q[0])>60) continue; X.strokeStyle=rgba(r()<0.6?mix3(P.hairC,P.hairLo,0.45*r()):mix3(P.hairC,S,0.30),(0.30+0.34*r())*(1-0.10*d0)); X.lineWidth=0.45+0.45*r(); X.beginPath(); X.moveTo(p[0],p[1]); X.quadraticCurveTo(m[0],m[1],q[0],q[1]); X.stroke(); } }
  });
  /* ---- the eye: the white (greyer and warmer towards the corners, the upper lid's shade), the blue iris (fibres, a light ring round the pupil, a dark rim), the pupil, the light in it ---- */
  clip(R.eye,()=>{ const e=R.eye, cx=e[0]+64, cy=e[1]+64; X.fillStyle="#ddd6d1"; X.fillRect(e[0],e[1],e[2],e[3]);
    let g=X.createRadialGradient(cx,cy,26,cx,cy,62); g.addColorStop(0,"rgba(120,78,72,0)"); g.addColorStop(0.55,"rgba(140,92,86,0.20)"); g.addColorStop(1,"rgba(150,88,82,0.62)"); X.fillStyle=g; X.fillRect(e[0],e[1],e[2],e[3]);
    for(let i=0;i<9;i++){ const side=r()<0.5?-1:1, an=(side<0?PI:0)+(r()-0.5)*0.9, r0=36+r()*10; X.strokeStyle="rgba(176,80,78,"+(0.08+0.09*r())+")"; X.lineWidth=0.6; X.beginPath(); X.moveTo(cx+Math.cos(an)*64,cy+Math.sin(an)*64); X.quadraticCurveTo(cx+Math.cos(an+0.15)*(r0+12),cy+Math.sin(an+0.15)*(r0+12),cx+Math.cos(an+0.08)*r0,cy+Math.sin(an+0.08)*r0); X.stroke(); }
    /* the iris: 12.4 mm across; its rim melts into the white */
    const ir=25; g=X.createRadialGradient(cx,cy,ir-3.5,cx,cy,ir+2.2); g.addColorStop(0,"rgba(38,58,88,0.85)"); g.addColorStop(0.55,"rgba(38,58,88,0.45)"); g.addColorStop(1,"rgba(38,58,88,0)"); X.fillStyle=g; X.beginPath(); X.arc(cx,cy,ir+2.2,0,TAU); X.fill();
    g=X.createRadialGradient(cx,cy,5,cx,cy,ir); g.addColorStop(0,rgb(P.irisIn,0.82)); g.addColorStop(0.42,rgb(P.irisIn,0.94)); g.addColorStop(0.68,rgb(mix3(P.iris,P.irisIn,0.42))); g.addColorStop(0.88,rgb(P.iris,0.84)); g.addColorStop(1,rgb(P.iris,0.52)); X.fillStyle=g; X.beginPath(); X.arc(cx,cy,ir-0.8,0,TAU); X.fill();
    for(let i=0;i<230;i++){ const an=r()*TAU, a0=8.5+r()*4, a1=Math.min(ir-1.8,a0+5+r()*12); X.strokeStyle=r()<0.5?rgba(P.iris,0.34,0.62):rgba(P.irisIn,0.34,1.12); X.lineWidth=0.5+r()*0.6; X.beginPath(); X.moveTo(cx+Math.cos(an)*a0,cy+Math.sin(an)*a0); X.lineTo(cx+Math.cos(an+0.05)*a1,cy+Math.sin(an+0.05)*a1); X.stroke(); }
    g=X.createRadialGradient(cx,cy,8,cx,cy,13.5); g.addColorStop(0,"rgba(150,128,84,0.42)"); g.addColorStop(1,"rgba(150,128,84,0)"); X.fillStyle=g; X.beginPath(); X.arc(cx,cy,13.5,0,TAU); X.fill();
    X.fillStyle="#0a0b0e"; X.beginPath(); X.arc(cx,cy,9.0,0,TAU); X.fill();
    /* the shade of the upper lid and its lashes over the top of the ball, a little of the lower lid's below */
    g=X.createLinearGradient(0,cy-28,0,cy+5); g.addColorStop(0,"rgba(44,26,24,0.80)"); g.addColorStop(0.40,"rgba(44,26,24,0.42)"); g.addColorStop(1,"rgba(44,26,24,0)"); X.fillStyle=g; X.fillRect(e[0],e[1],e[2],70); g=X.createLinearGradient(0,cy+17,0,cy+30); g.addColorStop(0,"rgba(120,70,62,0)"); g.addColorStop(1,"rgba(120,70,62,0.42)"); X.fillStyle=g; X.fillRect(e[0],cy+17,e[2],47);
    /* the light: a window high on one side, a weak one low on the other */
    blot(cx-7.0,cy-7.5,4.6,4.2,[1,1,1],0.85); X.fillStyle="rgba(255,255,255,0.90)"; X.beginPath(); X.ellipse(cx-7.0,cy-7.5,2.5,2.2,0.4,0,TAU); X.fill(); blot(cx+8,cy+9,6,5,[0.72,0.84,0.95],0.26); });
  /* ---- the lashes: a dense dark root line, then curved hairs thinning to the tips, on a see-through strip ---- */
  X.clearRect(R.lash[0],R.lash[1],R.lash[2],R.lash[3]);
  clip(R.lash,()=>{ const l=R.lash, b=l[1]+l[3]; X.fillStyle="rgba(38,24,18,1)"; X.beginPath(); X.moveTo(l[0],b); for(let k=0;k<=32;k++) X.lineTo(l[0]+l[2]*k/32,b-l[3]*(0.20+0.22*sst(0.1,0.75,k/32))); X.lineTo(l[0]+l[2],b); X.closePath(); X.fill();
    for(let i=0;i<95;i++){ const u=(i+0.2+0.6*r())/95, x=l[0]+u*l[2], len=(0.50+0.50*Math.sin(PI*Math.min(1,0.12+u*0.86)))*l[3]*(0.72+0.28*r()), dx=(u-0.35)*16+(r()-0.5)*5; X.fillStyle="rgba(38,24,18,"+(0.75+0.25*r())+")"; X.beginPath(); X.moveTo(x-1.5,b); X.quadraticCurveTo(x-0.5+dx*0.2,b-len*0.6,x+dx,b-len); X.quadraticCurveTo(x+0.9+dx*0.2,b-len*0.55,x+1.5,b); X.closePath(); X.fill(); } });

  /* ---- skin: the ear, the neck and chest, the arms, the hands, the nails ---- */
  const skinBase=(rc,n)=>{ rect(rc,rgb(S)); for(let i=0;i<n;i++) blot(rc[0]+r()*rc[2],rc[1]+r()*rc[3],8+r()*24,8+r()*24,r()<0.5?[0.80,0.57,0.49]:[0.91,0.75,0.65],0.03+r()*0.035); };
  clip(R.skin,()=>{ skinBase(R.skin,16); X.fillStyle=rgba(P.cheek,0.26); X.fillRect(R.skin[0],R.skin[1],R.skin[2],R.skin[3]); });
  clip(R.chest,()=>{ const c=R.chest; skinBase(c,40); blot(c[0]+c[2]*0.5,c[1]+c[3]*0.50,c[2]*0.22,c[3]*0.30,[0.90,0.60,0.52],0.10);
    /* the shade the neck band lays on the skin (where it lies: worked out for every column), darker under the cloth; in the middle of the V the soft line where the two sides of the bust meet, a little light on each */
    const E=o.chestE||[1,1], Y=o.chestY||[[0,1.4],[1,1.2]], n=E.length-1, px=u=>c[0]+3+u*(c[2]-6), py=v=>c[1]+3+v*(c[3]-6), vOf=y=>{ let k=0; while(k<Y.length-2&&Y[k+1][1]>y) k++; return lerp(Y[k][0],Y[k+1][0],clamp((Y[k][1]-y)/((Y[k][1]-Y[k+1][1])||1e-6),0,1)); };
    X.lineJoin="round"; X.fillStyle=rgba(P.shade,0.55); X.beginPath(); X.moveTo(px(0),py(1.1)); for(let i=0;i<=n;i++) X.lineTo(px(i/n),py(E[i])+3); X.lineTo(px(1),py(1.1)); X.fill(); for(const [w,a] of [[26,0.07],[17,0.09],[10,0.12],[5,0.14]]){ X.strokeStyle=rgba(P.shade,a); X.lineWidth=w; X.beginPath(); for(let i=0;i<=n;i++) X.lineTo(px(i/n),py(E[i])+2); X.stroke(); }
    for(const sd of [-1,1]) blot(px(0.5+sd*0.062),py(vOf(1.262)),13,16,P.lite,0.20);
    for(let y=1.272;y>1.205;y-=0.004){ const k=sst(1.274,1.242,y); for(const [w,a] of [[15,0.05],[9,0.09],[4.5,0.17],[2,0.26]]) line([[px(0.5),py(vOf(y))],[px(0.5),py(vOf(y-0.0042))]],w,[0.56,0.32,0.26],a*k); } });
  clip(R.arm,()=>{ const a=R.arm, at=(u,v,rx,ry,c,al)=>{ for(const q of [-1,0,1]) blot(a[0]+a[2]*(u+q),a[1]+a[3]*v,rx,ry,c,al); }, E=(0.2801-SLV+0.03)/(0.5150-SLV+0.03); skinBase(a,44);
    /* (u 0 = its front, 0.5 = its back; v down the arm: the elbow, rosy at its point, two fine lines in its crook; the inner side paler, the outer one a little browner; the wrist's two cords) */
    at(0.5,E,20,16,P.cheek,0.34); at(0.5,E+0.012,11,9,[0.70,0.45,0.38],0.22); at(0.5,E-0.065,15,7,P.lite,0.16); at(0.30,0.62,22,70,[0.86,0.68,0.58],0.30); at(0.72,0.60,22,80,[0.745,0.560,0.460],0.26); at(0.02,0.20,24,40,P.lite,0.12);
    for(const [dv,al] of [[-0.010,0.30],[0.012,0.22]]) line([[a[0]-2,a[1]+a[3]*(E+dv)],[a[0]+a[2]*0.10,a[1]+a[3]*(E+dv+0.006)],[a[0]+a[2]*0.20,a[1]+a[3]*(E+dv-0.004)]],1.4,[0.60,0.38,0.31],al); for(const [dv,al] of [[-0.010,0.26],[0.012,0.20]]) line([[a[0]+a[2]+2,a[1]+a[3]*(E+dv)],[a[0]+a[2]*0.90,a[1]+a[3]*(E+dv+0.006)],[a[0]+a[2]*0.80,a[1]+a[3]*(E+dv-0.004)]],1.4,[0.60,0.38,0.31],al);
    for(const u of [0.055,0.115]) line([[a[0]+a[2]*u,a[1]+a[3]*0.80],[a[0]+a[2]*(u+0.01),a[1]+a[3]]],3,P.lite,0.10); at(0.62,0.955,7,7,P.lite,0.26); at(0.62,0.985,8,5,P.shade,0.16); for(let i=0;i<5;i++) line([[a[0]+a[2]*(0.18+0.03*i),a[1]+a[3]*0.70],[a[0]+a[2]*(0.20+0.03*i),a[1]+a[3]]],2,[0.72,0.55,0.52],0.05); });
  clip(R.hand,()=>{ const h=R.hand; skinBase(h,34);
    /* (v 0 .. 0.52 the palm and its back, u 0.75 the middle of the back: the knuckles rosy with a little light between them, the cords running to them; 0.55 .. 0.97 a finger: rosy joints with two fine creases, the nail on its back) */
    for(let k=0;k<4;k++){ const u=0.60+0.10*k; blot(h[0]+h[2]*u,h[1]+h[3]*0.485,h[2]*0.044,h[3]*0.060,P.cheek,0.24); blot(h[0]+h[2]*(u+0.05),h[1]+h[3]*0.50,h[2]*0.018,h[3]*0.040,P.shade,0.26); blot(h[0]+h[2]*u,h[1]+h[3]*0.455,h[2]*0.022,h[3]*0.026,P.lite,0.20); line([[h[0]+h[2]*(0.70+0.035*k),h[1]+h[3]*0.10],[h[0]+h[2]*u,h[1]+h[3]*0.44]],2.4,P.lite,0.09); }
    for(const v of [0.700,0.835]){ X.fillStyle=rgba(P.cheek,0.22); X.fillRect(h[0],h[1]+h[3]*(v-0.028),h[2],h[3]*0.056); X.fillStyle=rgba(P.shade,0.24); X.fillRect(h[0]+h[2]*0.5,h[1]+h[3]*(v-0.008),h[2]*0.5,1); X.fillRect(h[0]+h[2]*0.5,h[1]+h[3]*(v+0.010),h[2]*0.5,1); }
    X.fillStyle=rgba(P.cheek,0.26); X.fillRect(h[0],h[1]+h[3]*0.93,h[2],h[3]*0.07); });
  rect(R.nail,rgb([0.90,0.64,0.61]));

  /* ---- THE HAIR: dense straight strands in locks of uneven width, some lighter, some darker (no gaps); u once round the head's hair, v from the root to the end ---- */
  clip(R.hair,()=>{ const h=R.hair, n=LITE?2100:3000, nb=[13,31,71].map(m=>{ const a=[]; for(let k=0;k<=m;k++) a.push(r()); return a; }), tone=u=>{ let t=0; for(let k=0;k<3;k++){ const a=nb[k], q=u*(a.length-1), i=Math.min(a.length-2,q|0), w=q-i, e=w*w*(3-2*w); t+=[0.40,0.36,0.24][k]*lerp(a[i],a[i+1],e); } return clamp((t-0.5)*1.7+0.5,0,1); };
    X.fillStyle=rgb(mix3(P.hairC,P.hairLo,0.20)); X.fillRect(h[0],h[1],h[2],h[3]);
    for(let i=0;i<n;i++){ const u=r(), q=0.45*r()+0.55*tone(u), col=q>0.60?mix3(P.hairC,P.hairHi,clamp((q-0.60)*2.5,0,1)):q>0.34?P.hairC:mix3(P.hairC,P.hairLo,clamp((0.34-q)*2.4,0,0.85)), x=h[0]+u*h[2], wob=r()*6, y0=r()<0.72?-1:r()*0.6*h[3], y1=r()<0.72?h[3]+8:y0+(0.25+0.5*r())*h[3]; X.strokeStyle=rgba(col,0.26+0.40*r()); X.lineWidth=0.6+r()*1.2; X.beginPath(); X.moveTo(x,h[1]+y0); for(let y=y0+16;y<=y1;y+=16) X.lineTo(x+Math.sin(y*0.021+wob)*1.4,h[1]+y); X.stroke(); }
    /* single hairs over them, some only part of the way */
    for(let i=0;i<(LITE?1000:1600);i++){ const x=h[0]+r()*h[2], dk=r()<0.50, y0=r()<0.4?0:r()*0.7, y1=r()<0.5?1:y0+0.15+r()*0.5, wob=r()*6; X.strokeStyle=dk?rgba(P.hairLo,0.18+0.30*r(),0.95):rgba(P.hairHi,0.22+0.36*r(),1.03); X.lineWidth=0.45+r()*0.45; X.beginPath(); X.moveTo(x,h[1]+y0*h[3]); for(let y=h[1]+y0*h[3]+14;y<=h[1]+Math.min(1.05,y1)*h[3];y+=14) X.lineTo(x+Math.sin(y*0.026+wob)*1.2,y); X.stroke(); }
    let g=X.createLinearGradient(0,h[1],0,h[1]+h[3]); g.addColorStop(0,rgba(P.hairLo,0.40)); g.addColorStop(0.09,rgba(P.hairLo,0.24)); g.addColorStop(0.24,rgba(P.hairLo,0)); g.addColorStop(0.55,rgba(P.hairHi,0)); g.addColorStop(1,rgba(P.hairHi,0.24)); X.fillStyle=g; X.fillRect(h[0],h[1],h[2],h[3]);
    /* the parting: the skin of the head shows through the roots */
    g=X.createLinearGradient(0,h[1]+3,0,h[1]+9); g.addColorStop(0,rgba(P.skin,0.70)); g.addColorStop(0.45,rgba(P.skin,0.36)); g.addColorStop(1,rgba(P.skin,0)); X.fillStyle=g; X.fillRect(h[0],h[1],h[2],10); for(let i=0;i<260;i++){ const x=h[0]+r()*h[2]; X.strokeStyle=rgba(r()<0.5?P.hairLo:P.hairC,0.35+0.3*r()); X.lineWidth=0.6+0.5*r(); X.beginPath(); X.moveTo(x,h[1]+3+r()*3); X.lineTo(x+(r()-0.5)*2,h[1]+16); X.stroke(); }
    /* the edges along the face: single strands with skin between them */
    X.globalCompositeOperation="destination-out"; X.fillStyle="#000"; for(let i=0;i<76;i++){ const rt=i&1, d=3+r()*r()*11, x=rt?h[0]+h[2]-d:h[0]+d, y=h[1]+(0.02+0.92*r())*h[3], l=10+r()*30, w=0.5+0.9*r()*(1.2-d/14); X.beginPath(); X.moveTo(x,y); X.quadraticCurveTo(x+w,y+l*0.5,x+(r()-0.5)*1.4,y+l); X.quadraticCurveTo(x-w,y+l*0.5,x,y); X.closePath(); X.fill(); } X.globalCompositeOperation="source-over";
    /* the ends: strands of different length, clear gaps between them that close upward */
    X.globalCompositeOperation="destination-out"; X.fillStyle="#000"; for(let i=0;i<190;i++){ const x=h[0]+r()*h[2], b=h[1]+h[3], w=0.8+r()*1.8, l=4+r()*r()*(20+22*tone((x-h[0])/h[2])); X.beginPath(); X.moveTo(x-w,b+1); X.quadraticCurveTo(x-w*0.35,b-l*0.5,x+(r()-0.5)*2,b-l); X.quadraticCurveTo(x+w*0.35,b-l*0.5,x+w,b+1); X.closePath(); X.fill(); } X.globalCompositeOperation="source-over"; });
  /* the loose strands: six little bunches of hairs, see-through between them and thinning at both ends; the last two are finer: the hairs along the face, of every length */
  X.clearRect(R.cardS[0],R.cardS[1],R.cardS[2],R.cardS[3]);
  for(let c=0;c<8;c++){ const h=R.cardS, cw=h[2]/8, x0=h[0]+c*cw, fine=c>5; clip([x0,h[1],cw,h[3]],()=>{ const m=5+((r()*4)|0), cs=[]; for(let k=0;k<m;k++) cs.push(0.14+0.72*(k+r()*0.8)/m);
      for(let i=0;i<(fine?(LITE?40:56):(LITE?46:64));i++){ const cc=cs[(r()*m)|0], u=fine?0.06+0.88*r():clamp(cc+(r()-0.5)*0.16,0.05,0.95), e=Math.abs(u-0.5)*2, x=x0+u*cw, ya=h[1]+h[3]*(fine?0.01+0.26*r()*r():0.02+0.20*r()*r()), yb=h[1]+h[3]*(fine?0.55+0.44*r():1-0.05*r()-0.30*e*r()), q=r(), col=q<0.34?mix3(P.hairC,P.hairHi,0.75):q<0.84?P.hairC:mix3(P.hairC,P.hairLo,0.5); X.strokeStyle=rgba(col,(0.62+0.38*r())*(1-0.40*e*e)); X.lineWidth=fine?0.9+r()*1.3:1.3+r()*1.8; X.beginPath(); X.moveTo(x,ya); X.quadraticCurveTo(x+(r()-0.5)*(fine?9:5),(ya+yb)/2,x+(r()-0.5)*(fine?14:7)+(0.5-u)*cw*(fine?0.10:0.35),yb); X.stroke(); } }); }

  /* ---- THE T-SHIRT: white, tight: soft drawn folds: from the bust to the armpits, down to the waist, small ones where the waist bends; the seams at the sides, the hem's double stitch ---- */
  const C=P.shirt, sh=[0.68,0.685,0.73], shW=[0.76,0.73,0.73], shD=[0.50,0.50,0.56];
  clip(R.shirt,()=>{ const s=R.shirt; rect(s,rgb(C)); const sOf=th=>{ let lo=-1, hi=1; for(let k=0;k<22;k++){ const m=(lo+hi)/2; if(PI*m*(0.58+0.42*m*m)<th) lo=m; else hi=m; } return (lo+hi)/2; };
    const U=(th,y)=>[s[0]+(sOf(th)+1)/2*s[2], s[1]+(1-clamp((y-HEMY)/(1.215-HEMY),0,1.9)/2)*s[3]];
    for(const sd of [-1,1]){ /* the side seam */ const a=U(sd*96*D2R,HEMY), b=U(sd*93*D2R,1.05), c=U(sd*92*D2R,1.21); line([a,b,c],1.0,sh,0.55); }
    /* the shade where something lies on her or hangs close: the cord, the lock of hair, the forearm and the cards, the upper arm */
    { const onS=p=>{ const th=Math.atan2(p[0],p[2]+0.006), t=p[1]<=1.215?(p[1]-HEMY)/(1.215-HEMY):1+Math.atan2(p[1]-1.215,Math.hypot(p[0],p[2]+0.006))/(84*D2R); return [s[0]+3+(sOf(th)+1)/2*(s[2]-6), s[1]+3+(1-clamp(t,0,2)/2)*(s[3]-6)]; };
      for(const W of o.strap||[]){ const L=W.map(onS), n=L.length; for(const [w,a,dy] of [[21,0.10,2.5],[17,0.15,1.6],[14,0.22,0.8]]) for(let k=0;k+1<n;k++){ const fr=W[k][1]<1.20?0.55:1; if(W[k][1]<1.12||Math.abs(L[k][0]-L[k+1][0])>40) continue; X.lineCap="butt"; X.strokeStyle=rgba(sh,a*fr); X.lineWidth=w; X.beginPath(); X.moveTo(L[k][0],L[k][1]+dy); X.lineTo(L[k+1][0],L[k+1][1]+dy); X.stroke(); } }
      for(const W of o.lock||[]){ if(W.length<2) continue; const L=W.map(onS); for(const [w,a] of [[46,0.050],[34,0.065],[24,0.080]]) { X.lineCap="round"; X.lineJoin="round"; X.strokeStyle=rgba(shD,a); X.lineWidth=w; X.beginPath(); L.forEach((q,k)=>k?X.lineTo(q[0],q[1]):X.moveTo(q[0],q[1])); X.stroke(); } }
      const soft=(a0,y0,a1,y1,w,al)=>{ const p=U(a0*D2R,y0), q=U(a1*D2R,y1); for(let k=0;k<4;k++) line([p,q],w*(1-0.2*k),shD,al*0.3); };
      soft(-104,1.010,-16,1.004,20,0.30); soft(-18,1.002,16,1.010,16,0.18); for(const sd of [-1,1]) soft(sd*100,1.200,sd*104,1.075,26,0.24); }
    /* between the bust and the waist: the cloth hangs free, a little shade */
    { const a=U(0,1.105); blot(a[0],a[1],s[2]*0.115,s[3]*0.075,shW,0.30); }
    for(const y of [HEMY+0.0090,HEMY+0.0122]){ const a=U(-PI,y), b=U(PI,y); X.strokeStyle=rgba(sh,0.42); X.lineWidth=0.7; X.setLineDash([3,1.4]); X.beginPath(); X.moveTo(a[0],a[1]); X.lineTo(b[0],b[1]); X.stroke(); X.setLineDash([]); }
    noise(s,0.012,1,[0.4,0.4,0.45]); });
  clip(R.rib,()=>{ const s=R.rib; rect(s,rgb(C,0.985)); for(let x=s[0];x<s[0]+s[2];x+=2){ X.fillStyle=rgba(sh,0.10); X.fillRect(x,s[1],1,s[3]); } X.fillStyle=rgba(sh,0.70); X.fillRect(s[0],s[1],s[2],2.4); X.fillStyle=rgba(sh,0.35); X.fillRect(s[0],s[1]+s[3]*0.72,s[2],s[3]*0.28); });
  clip(R.sleeve,()=>{ const s=R.sleeve; rect(s,rgb(C)); 
    /* the seam where it is sewn to the shirt: a line, tiny puckers */
    { const v=0.215; for(const [w,a,c] of [[8,0.10,sh],[4.5,0.16,sh],[2.0,0.26,sh],[0.9,0.34,shD]]){ X.strokeStyle=rgba(c,a); X.lineWidth=w; X.beginPath(); X.moveTo(s[0],s[1]+s[3]*v); X.lineTo(s[0]+s[2],s[1]+s[3]*v); X.stroke(); } X.strokeStyle="rgba(255,255,255,0.45)"; X.lineWidth=1.8; X.beginPath(); X.moveTo(s[0],s[1]+s[3]*v+2.4); X.lineTo(s[0]+s[2],s[1]+s[3]*v+2.4); X.stroke(); for(let i=0;i<46;i++){ const x=s[0]+s[2]*r(), l=3+r()*6; X.strokeStyle=rgba(sh,0.20+0.25*r()); X.lineWidth=0.8+0.6*r(); X.beginPath(); X.moveTo(x,s[1]+s[3]*v+1); X.lineTo(x+(r()-0.5)*4,s[1]+s[3]*v+1+l); X.stroke(); } }
    for(const v of [0.885,0.915]){ X.strokeStyle=rgba(sh,0.50); X.lineWidth=0.7; X.setLineDash([3,1.4]); X.beginPath(); X.moveTo(s[0],s[1]+s[3]*v); X.lineTo(s[0]+s[2],s[1]+s[3]*v); X.stroke(); X.setLineDash([]); } X.fillStyle=rgba(sh,0.35); X.fillRect(s[0],s[1]+s[3]*0.975,s[2],s[3]*0.025); noise(s,0.012,1,[0.4,0.4,0.45]); });

  /* ---- THE YOGA PANTS: black with the soft shine of tight jersey: lighter along the front of the thigh, over the knee and the calf, a flat seam outside, small folds at the hip, the knee and the ankle ---- */
  clip(R.pants,()=>{ const p=R.pants, c=P.pants, hi=[0.340,0.345,0.385], dk=[0.085,0.085,0.10]; rect(p,rgb(c)); noise(p,0.030,1,[0.35,0.36,0.40]);
    /* the seat (degrees round the hips: 0 in front, 180 behind; the height): a high waistband whose seam dips a little behind, a seam down the back, one that runs from the hip in a curve round under each side, one down the outside; light on what is round, shade in the hollows */
    X.save(); X.beginPath(); X.rect(p[0],p[1],p[2]*0.5,p[3]); X.clip(); { const SX=g=>p[0]+3+(g+180)/360*0.5*(p[2]-6), SY=y=>p[1]+3+(YBAND-y)/(YBAND-0.786)*(p[3]-6), yB=g=>0.944-0.016*gs(Math.abs(g),180,30), seam=(pts,a)=>{ const L=[]; for(let k=0;k<=24;k++){ const x=k/24*(pts.length-1), i=Math.min(pts.length-2,x|0), u=x-i, p0=pts[Math.max(0,i-1)], p1=pts[i], p2=pts[i+1], p3=pts[Math.min(pts.length-1,i+2)], cr=z=>0.5*(2*p1[z]+(p2[z]-p0[z])*u+(2*p0[z]-5*p1[z]+4*p2[z]-p3[z])*u*u+(3*p1[z]-p0[z]-3*p2[z]+p3[z])*u*u*u); L.push([SX(cr(0)),SY(cr(1))]); } line(L,3.4,dk,a*0.35); line(L.map(q=>[q[0],q[1]+1.8]),1.1,hi,a*0.60); line(L,1.3,[0.02,0.02,0.03],a); };
      for(const sd of [-1,1]){ blot(SX(sd*150),SY(0.884),19,60,hi,0.75); blot(SX(sd*146),SY(0.898),11,30,[0.46,0.47,0.52],0.42); blot(SX(sd*100),SY(0.880),14,60,hi,0.26); blot(SX(sd*38),SY(0.886),16,56,hi,0.40);
        for(const [w,a] of [[24,0.16],[15,0.20],[8,0.22]]){ line([[SX(sd*180),SY(0.922)],[SX(sd*180),SY(0.790)]],w*0.62,dk,a); line([[SX(sd*176),SY(0.808)],[SX(sd*152),SY(0.806)],[SX(sd*126),SY(0.813)]],w*0.62,dk,a); } for(const [y,a] of [[0.868,0.30],[0.848,0.22]]) line([[SX(sd*64),SY(y)],[SX(sd*42),SY(y-0.020)],[SX(sd*20),SY(y-0.052)]],2.4,dk,a); }
      X.fillStyle=rgba([0.30,0.305,0.335],0.40); X.beginPath(); X.moveTo(SX(-180),SY(YBAND+0.01)); for(let g=-180;g<=180;g+=6) X.lineTo(SX(g),SY(yB(g))); X.lineTo(SX(180),SY(YBAND+0.01)); X.fill();
      { const L=[]; for(let g=-184;g<=184;g+=8) L.push([SX(g),SY(yB(g))]); line(L.map(q=>[q[0],q[1]+3]),5,dk,0.30); line(L.map(q=>[q[0],q[1]+1.8]),1.1,hi,0.65); line(L,1.5,[0.02,0.02,0.03],0.95); }
      for(const sd of [-1,1]){ seam([[sd*180,0.926],[sd*180,0.870],[sd*180,0.795]],0.75); seam([[sd*103,0.940],[sd*107,0.905],[sd*114,0.866],[sd*127,0.832],[sd*147,0.810],[sd*184,0.803]],0.85); seam([[sd*90,0.944],[sd*89,0.870],[sd*86,0.780]],0.80); } } X.restore();
    for(const lx of [0.5,0.75]){ const x0=p[0]+p[2]*lx, w=p[2]*0.25, fx=v=>x0+w*(((v%1)+1)%1), at=(v,y,rx,ry,a)=>{ for(const q of [-1,0,1]) blot(x0+w*(v+q),p[1]+p[3]*y,w*rx,p[3]*ry,hi,a); };
      X.save(); X.beginPath(); X.rect(x0,p[1],w,p[3]); X.clip(); at(0.0,0.30,0.17,0.20,0.46); at(0.0,0.505,0.13,0.060,0.45); at(0.0,0.72,0.10,0.20,0.24); at(0.5,0.68,0.17,0.13,0.34); at(0.25,0.30,0.10,0.20,0.22); at(0.75,0.30,0.10,0.20,0.22);
      for(const y of [0.465,0.485,0.540,0.955,0.970,0.985]) for(const q of [0,1]) line([[x0+w*(q?0.30:0.70),p[1]+p[3]*y],[x0+w*0.5,p[1]+p[3]*(y+0.012)]],2.2,hi,0.22); { const u=v=>x0+3*(lx===0.5?1:-1)*0+w*(lx===0.5?lerp(0.738,0.752,sst(0,0.5,v)):lerp(0.262,0.248,sst(0,0.5,v))), L=[]; for(let k=0;k<=20;k++) L.push([u(k/20),p[1]+p[3]*k/20]); line(L,3.0,dk,0.35); line(L.map(q=>[q[0]+(lx===0.5?1.7:-1.7),q[1]]),1.0,hi,0.55); line(L,1.2,[0.02,0.02,0.03],0.80); } X.restore(); void fx; } });
  /* ---- the ankle boots: brown leather, a dark sole and heel, a gusset at the side ---- */
  clip(R.boot,()=>{ const b=R.boot; rect(b,rgb(P.boot)); noise(b,0.07,1); for(let i=0;i<24;i++) blot(b[0]+r()*b[2],b[1]+b[3]*(0.2+0.6*r()),4+r()*9,2+r()*5,r()<0.5?[0.62,0.44,0.30]:[0.22,0.13,0.08],0.22); X.fillStyle="#17120e"; X.fillRect(b[0],b[1]+b[3]*0.87,b[2],b[3]*0.13); X.fillStyle="rgba(0,0,0,0.40)"; X.fillRect(b[0],b[1]+b[3]*0.845,b[2],1.6); for(const u of [0.27,0.73]){ X.fillStyle="rgba(20,14,10,0.75)"; X.fillRect(b[0]+b[2]*(u-0.035),b[1],b[2]*0.07,b[3]*0.42); } });

  /* ---- the strap and the pass (no words on it: she may be her own mirror image) ---- */
  clip(R.strap,()=>{ const s=R.strap; rect(s,rgb(P.strap)); for(let x=s[0];x<s[0]+s[2];x+=2){ X.fillStyle=rgba(P.strap,0.5,(x>>1)&1?1.25:0.8); X.fillRect(x,s[1],1,s[3]); } X.fillStyle="rgba(235,235,240,0.75)"; X.fillRect(s[0],s[1]+s[3]*0.44,s[2],s[3]*0.12); X.fillStyle=rgba(P.strap,0.7,0.6); X.fillRect(s[0],s[1],s[2],2); X.fillRect(s[0],s[1]+s[3]-2,s[2],2); });
  clip(R.pass,()=>{ const p=R.pass; rect(p,"#eef0f2"); X.fillStyle=rgb(P.strap); X.fillRect(p[0],p[1],p[2],30); X.fillStyle="#e9b52c"; X.fillRect(p[0],p[1]+30,p[2],5); const px=p[0]+40, py=p[1]+42; X.fillStyle="#b9c6d6"; X.fillRect(px,py,48,46); X.fillStyle=rgb(P.hairC); X.beginPath(); X.ellipse(px+24,py+22,15,18,0,0,TAU); X.fill(); X.fillStyle=rgb(S); X.beginPath(); X.ellipse(px+24,py+23,9.5,12,0,0,TAU); X.fill(); X.fillStyle="#f6f6f6"; X.fillRect(px+8,py+38,32,8);
    X.fillStyle="#3c4452"; X.fillRect(p[0]+26,p[1]+96,76,6); X.fillStyle="#8b93a0"; X.fillRect(p[0]+38,p[1]+107,52,4); X.fillStyle="rgba(255,255,255,0.85)"; X.fillRect(p[0]+34,p[1]+10,60,9); X.strokeStyle="rgba(0,0,0,0.30)"; X.lineWidth=2; X.strokeRect(p[0]+1,p[1]+1,p[2]-2,p[3]-2); });
  /* ---- the microphone: the grille and the flag (white with a blue band) ---- */
  clip(R.mic,()=>{ const m=R.mic; rect(m,"#4a4c50"); X.strokeStyle="rgba(12,12,14,0.85)"; X.lineWidth=1; for(let k=0;k<64;k+=3){ X.beginPath(); X.moveTo(m[0]+k,m[1]); X.lineTo(m[0]+k,m[1]+m[3]); X.stroke(); X.beginPath(); X.moveTo(m[0],m[1]+k); X.lineTo(m[0]+64,m[1]+k); X.stroke(); } X.fillStyle="rgba(200,205,212,0.55)"; X.fillRect(m[0],m[1]+m[3]*0.46,64,m[3]*0.08);
    X.fillStyle=rgb(P.flag); X.fillRect(m[0]+64,m[1],64,m[3]); X.fillStyle=rgb(P.strap); X.fillRect(m[0]+64,m[1]+m[3]*0.30,64,m[3]*0.40); X.fillStyle="#e9b52c"; X.fillRect(m[0]+64,m[1]+m[3]*0.70,64,m[3]*0.08); X.fillStyle="#ffffff"; X.beginPath(); X.arc(m[0]+96,m[1]+m[3]*0.50,8,0,TAU); X.fill(); });
  /* ---- the cue cards: faint lines and a few notes ---- */
  clip(R.cards,()=>{ const c=R.cards; rect(c,"#f4f2ec"); X.strokeStyle="rgba(120,150,200,0.24)"; X.lineWidth=0.7; for(let y=c[1]+10;y<c[1]+c[3];y+=8){ X.beginPath(); X.moveTo(c[0],y); X.lineTo(c[0]+c[2],y); X.stroke(); } X.strokeStyle="rgba(35,40,70,0.65)"; X.lineWidth=1.1; for(let k=0;k<9;k++){ const y=c[1]+15+k*8, w=20+r()*32; X.beginPath(); X.moveTo(c[0]+5,y); for(let x=5;x<w;x+=2.5) X.lineTo(c[0]+x,y-2+r()*3); X.stroke(); }
    /* (where the fingers lie on them) */ for(const L of o.cardSh||[]) for(const [w,a] of [[9,0.10],[7,0.12],[5,0.16]]) line(L.slice(0,-3).map(q=>[c[0]+3+q[0]*(c[2]-6)-0.5,c[1]+3+q[1]*(c[3]-6)]),w,[0.40,0.36,0.37],a); });
}
/* the canvas as plain numbers; round the see-through hairs the colour goes on (a clear pixel is black on a canvas and would darken every strand's edge from afar) */
function atlasData(X,P){ const im=X.getImageData(0,0,AT,AT), d=im.data, fill=(rc,c)=>{ for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++){ const i=(y*AT+x)*4, a=d[i+3]/255; if(a>=0.98) continue; const k=Math.min(1,a*1.6); d[i]=c[0]*255*(1-k)+d[i]*k; d[i+1]=c[1]*255*(1-k)+d[i+1]*k; d[i+2]=c[2]*255*(1-k)+d[i+2]*k; } };
  fill(RC.cardS,mix3(P.hairC,P.hairHi,0.35)); fill([RC.hair[0],RC.hair[1]+RC.hair[3]-44,RC.hair[2],44],P.hairC); fill(RC.lash,[0.16,0.10,0.075]); return d; }
/* the picture's fourth number is free where nothing is see-through: on the skin it says where it shines (1 = matt): the forehead, the nose, the cheekbones, the chin, the collar bones, the shins of the arms; everywhere a little unevenly (pores) */
function skinShine(d,P,headXY){ const rs=rng(hash("shine|"+P.seed)), g=new Float32Array(AT*AT), spot=(cx,cy,rx,ry,a)=>{ const x0=Math.max(0,Math.floor(cx-rx)), x1=Math.min(AT-1,Math.ceil(cx+rx)), y0=Math.max(0,Math.floor(cy-ry)), y1=Math.min(AT-1,Math.ceil(cy+ry)); for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const u=(x-cx)/rx, v=(y-cy)/ry, q=1-u*u-v*v; if(q>0) g[y*AT+x]+=a*q*q; } };
  const on=(a,y,rx,ry,al)=>{ const p=headXY(a,y), e=0.004, q=headXY(a+(a>0?-e:e),y), s=headXY(a,y-e), kx=clamp(Math.hypot(q[0]-p[0],q[1]-p[1])/e,600,3200), ky=clamp(Math.hypot(s[0]-p[0],s[1]-p[1])/e,600,3200); spot(p[0],p[1],rx*kx*1.6,ry*ky*1.6,al); };
  on(0,0.050,0.030,0.014,0.55); on(0,0.006,0.0050,0.0180,0.55); on(0,-0.0175,0.0070,0.0065,0.75); on(0,-0.0820,0.0100,0.0070,0.40); for(const sd of [-1,1]){ on(sd*0.0430,0.0010,0.0150,0.0075,0.62); on(sd*0.0330,0.0225,0.0130,0.0050,0.45); on(sd*0.0125,-0.0235,0.0040,0.0050,0.35); }
  { const c=RC.chest; for(const sd of [-1,1]) spot(c[0]+c[2]*(0.5+sd*0.16),c[1]+c[3]*0.42,c[2]*0.14,c[3]*0.10,0.40); const a=RC.arm; for(const u of [0.0,1.0]) spot(a[0]+a[2]*u,a[1]+a[3]*0.24,30,70,0.30); spot(a[0]+a[2]*0.45,a[1]+a[3]*0.75,26,60,0.30); const h=RC.hand; spot(h[0]+h[2]*0.75,h[1]+h[3]*0.46,60,14,0.35); }
  for(const rc of [RC.head,RC.skin,RC.chest,RC.arm,RC.hand]) for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++){ const k=y*AT+x; d[k*4+3]=Math.round(255*clamp(1-g[k]*0.95-0.10*rs(),0.05,1)); }
  return d; }
/* THE RELIEF OF THE CLOTH. A fold is a ridge with a soft side and a steep one and a hollow beside it; all of them together are heights, kept in the picture's fourth number (0.5 = flat, 12 mm from 0 to 1). The shader bends the light with them; here the hollows only grow a little darker.
   A fold: its way (three points), how wide and how high (metres), and whether it starts strong at its first point and fades (pulled cloth: from the armpit, from under the bust) or swells and fades (pressed cloth: at the waist) */
function clothRelief(d,P){ const rs=rng(hash("folds|"+P.seed));
  const field=(rc,MX,MY,folds,per,ext)=>{ const W=rc[2], H=rc[3], h=new Float32Array(W*H), N=14;
    /* the soft unevenness of cloth on a body */ for(const [cell,amp] of [[0.047,0.00055],[0.020,0.00022]]){ const nx=per?Math.max(1,Math.round(per/cell)):0, g={}, gv=(i,j)=>{ const k=(nx?((i%nx)+nx)%nx:i)+":"+j; return k in g?g[k]:(g[k]=rs()*2-1); }; const cx=nx?per/nx:cell; for(let y=0;y<H;y++){ const b=MY[y]/cell+50, j=Math.floor(b), v=b-j, vv=v*v*(3-2*v); for(let x=0;x<W;x++){ const a=MX[x]/cx+50*(nx||1), i=Math.floor(a), u=a-i, uu=u*u*(3-2*u); h[y*W+x]+=amp*lerp(lerp(gv(i,j),gv(i+1,j),uu),lerp(gv(i,j+1),gv(i+1,j+1),uu),vv); } } }
    for(const [pts,w,A,pull] of folds) for(const sh of per?[-per,0,per]:[0]){ const a=pts[0], m=pts[1], b=pts[2], c=[2*m[0]-(a[0]+b[0])/2,2*m[1]-(a[1]+b[1])/2], L=[], wb=(rs()-0.5)*0.7*w, wq=1.5+rs()*1.5, wp=rs()*TAU; for(let k=0;k<=N;k++){ const t=k/N, q=1-t; L.push([sh+q*q*a[0]+2*q*t*c[0]+t*t*b[0],q*q*a[1]+2*q*t*c[1]+t*t*b[1]+wb*Math.sin(wp+t*wq*TAU)]); }
      let x0=9,x1=-9,y0=9,y1=-9; for(const p of L){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); } const mg=w*2.8; x0-=mg; x1+=mg; y0-=mg; y1+=mg;
      for(let y=0;y<H;y++){ if(MY[y]<y0||MY[y]>y1) continue; for(let x=0;x<W;x++){ if(MX[x]<x0||MX[x]>x1) continue; let bd=1e9, bt=0, bs=1; for(let k=0;k<N;k++){ const p=L[k], ex=L[k+1][0]-p[0], ey=L[k+1][1]-p[1], l2=ex*ex+ey*ey||1e-12, rx=MX[x]-p[0], ry=MY[y]-p[1], u=clamp((rx*ex+ry*ey)/l2,0,1), dx=rx-ex*u, dy=ry-ey*u, dd=dx*dx+dy*dy; if(dd<bd){ bd=dd; bt=(k+u)/N; bs=(ex*ry-ey*rx)*(ex>=0?1:-1); } }
          const e=pull===1?sst(0,per>0.5?0.42:0.12,bt)*(1-sst(per>0.5?0.42:0.30,1,bt)):pull===2?sst(0,0.42,bt)*(1-sst(0.50,1,bt)):Math.pow(Math.sin(PI*bt),1.1), ww=w*(pull===1?0.75+0.9*bt:pull===2?1.25-0.45*bt:0.8+0.35*Math.sin(PI*bt)), q=(bs>=0?1:-1)*Math.sqrt(bd)/ww; h[y*W+x]+=A*e*((q>0?Math.exp(-q*q):Math.exp(-q*q*(pull===2?1.9:3.6)))-(pull===2?0.40:0.52)*Math.exp(-(q+1.05)*(q+1.05)*2.8)); } } }
    if(ext) ext(h,W,H);
    /* the hollows: lower than what is round them */ const R=5, bl=new Float32Array(W*H), t=new Float32Array(W*H), n=2*R+1; for(let y=0;y<H;y++){ let s=0; const at=x=>h[y*W+(per?((x%W)+W)%W:clamp(x,0,W-1))]; for(let x=-R;x<=R;x++) s+=at(x); for(let x=0;x<W;x++){ t[y*W+x]=s/n; s+=at(x+R+1)-at(x-R); } } for(let x=0;x<W;x++){ let s=0; const at=y=>t[clamp(y,0,H-1)*W+x]; for(let y=-R;y<=R;y++) s+=at(y); for(let y=0;y<H;y++){ bl[y*W+x]=s/n; s+=at(y+R+1)-at(y-R); } }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=((rc[1]+y)*AT+rc[0]+x)*4, k=y*W+x, v=(bl[k]-h[k])/0.0011, lo=clamp(v,0,1), hi=clamp(-v,0,1); d[i]=clamp(d[i]*(1-0.20*lo+0.030*hi),0,255); d[i+1]=clamp(d[i+1]*(1-0.20*lo+0.030*hi),0,255); d[i+2]=clamp(d[i+2]*(1-0.17*lo+0.025*hi),0,255); d[i+3]=Math.round(255*clamp(0.5+h[k]/0.012,0,1)); } };
  const jt=(L,sd)=>L.map(p=>[(p[0]*sd+(rs()-0.5)*3)*D2R*0.14,p[1]+(rs()-0.5)*0.006]);
  { const s=RC.shirt, MX=new Float32Array(s[2]), MY=new Float32Array(s[3]), fo=[]; for(let x=0;x<s[2];x++){ const m=clamp((x+0.5-3)/(s[2]-6),0,1)*2-1; MX[x]=PI*m*(0.58+0.42*m*m)*0.14; } for(let y=0;y<s[3];y++) MY[y]=HEMY+(1-clamp((y+0.5-3)/(s[3]-6),0,1))*2*(1.215-HEMY);
    for(const sd of [-1,1]){ const add=(L,w,A,p)=>fo.push([jt(L,sd),w*(0.9+0.2*rs()),A*(0.8+0.4*rs()),p]);
      /* from the armpit over the side of the bust */ add([[84,1.300],[68,1.276],[50,1.268]],0.0095,0.0026,1); add([[90,1.274],[75,1.250],[58,1.243]],0.0090,0.0030,1); add([[93,1.250],[81,1.226],[68,1.216]],0.0085,0.0026,1); add([[95,1.226],[87,1.203],[77,1.188]],0.0080,0.0020,1);
      /* from under the bust to the side and the waist: the cloth hangs in long soft folds */ add([[52,1.156],[66,1.106],[92,1.066]],0.0130,0.0024,2); add([[30,1.146],[42,1.088],[70,1.036]],0.0150,0.0023,2); add([[10,1.128],[17,1.076],[34,1.020]],0.0150,0.0013,2); add([[74,1.160],[86,1.126],[108,1.098]],0.0105,0.0017,2);
      /* pressed together at the waist */ add([[64,1.060],[90,1.049],[116,1.060]],0.0085,0.0021,0); add([[70,1.034],[94,1.027],[114,1.034]],0.0080,0.0016,0); add([[82,1.084],[100,1.079],[122,1.088]],0.0075,0.0012,0); add([[46,1.010],[72,1.004],[100,1.011]],0.0075,0.0010,0);
      /* the back: over the loins and round the shoulder blade */ if(sd>0){ add([[112,1.052],[150,1.034],[196,1.046]],0.0105,0.0018,0); add([[140,1.080],[178,1.066],[222,1.076]],0.0100,0.0013,0); add([[128,1.022],[152,1.012],[176,1.018]],0.0085,0.0010,0); } else { add([[118,1.066],[140,1.056],[166,1.062]],0.0095,0.0014,0); add([[108,1.024],[140,1.010],[178,1.022]],0.0095,0.0013,0); } add([[112,1.252],[132,1.216],[160,1.190]],0.0110,0.0020,1); add([[114,1.226],[134,1.180],[158,1.150]],0.0110,0.0017,1); }
    /* drawn a little tight across the front */ fo.push([jt([[-26,1.194],[-2,1.200],[24,1.193]],1),0.0070,0.0006,0]); fo.push([jt([[-24,1.166],[1,1.171],[26,1.164]],1),0.0075,0.0006,0]);
    for(let i=0;i<16;i++){ const th=(rs()*2-1)*165, y=HEMY+0.018+rs()*0.09, w=9+rs()*13; fo.push([jt([[th-w,y+(rs()-0.5)*0.010],[th,y],[th+w,y+(rs()-0.5)*0.010]],1),0.0045+rs()*0.003,0.0006+rs()*0.0006,0]); }
    field(s,MX,MY,fo,TAU*0.14,(h,W,H)=>{ for(let y=0;y<H;y++){ const q=MY[y]-(HEMY+0.0140), k=0.00045*(1-sst(-0.0012,0.0012,q))-0.0004*gs(MY[y],HEMY+0.0106,0.0012); for(let x=0;x<W;x++) h[y*W+x]+=k; } }); }
  { const s=RC.sleeve, UX=0.295, VY=SLV+0.045, MX=new Float32Array(s[2]), MY=new Float32Array(s[3]), fo=[]; for(let x=0;x<s[2];x++) MX[x]=(x+0.5-3)/(s[2]-6)*UX; for(let y=0;y<s[3];y++) MY[y]=-(y+0.5-3)/(s[3]-6)*VY;
    const add=(L,w,A,p)=>fo.push([L.map(q=>[q[0]*UX+(rs()-0.5)*0.004,-q[1]*VY+(rs()-0.5)*0.003]),w,A,p]);
    /* (u 0 = the front of the arm, 0.25 its outside, 0.75 the armpit; v from the shoulder's seam to the hem): out of the armpit round both sides, over the cap */
    add([[0.78,0.50],[0.90,0.41],[1.06,0.30]],0.0095,0.0021,1); add([[0.79,0.62],[0.95,0.58],[1.12,0.49]],0.0085,0.0024,1); add([[0.81,0.76],[0.95,0.74],[1.08,0.75]],0.0075,0.0014,1); add([[0.72,0.53],[0.60,0.44],[0.46,0.32]],0.0095,0.0020,1); add([[0.71,0.66],[0.56,0.62],[0.42,0.54]],0.0085,0.0021,1); add([[0.70,0.78],[0.60,0.80],[0.48,0.78]],0.0075,0.0012,1);
    add([[0.98,0.27],[1.10,0.37],[1.18,0.55]],0.0100,0.0015,0); add([[0.14,0.60],[0.25,0.68],[0.37,0.66]],0.0090,0.0016,0); add([[0.20,0.79],[0.31,0.83],[0.43,0.79]],0.0075,0.0012,0); add([[0.90,0.86],[1.02,0.84],[1.14,0.87]],0.0075,0.0013,0);
    for(let i=0;i<34;i++){ const u=(i+rs()*0.8)/34, l=0.07+rs()*0.07; add([[u,0.225],[u+(rs()-0.5)*0.02,0.225+l*0.5],[u+(rs()-0.5)*0.04,0.225+l]],0.0026+rs()*0.0016,0.0002+rs()*0.0003,1); }
    field(s,MX,MY,fo,UX,(h,W,H)=>{ for(let y=0;y<H;y++){ const v=-MY[y]/VY, k=-0.0007*gs((v-0.215)*VY,0,0.0020)+0.0004*gs((v-0.250)*VY,0,0.0034)+0.0004*sst(0.86,0.875,v)-0.0004*gs((v-0.900)*VY,0,0.0012); for(let x=0;x<W;x++) h[y*W+x]+=k; } }); }
  for(const rc of [RC.rib,RC.pants]) for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++) d[(y*AT+x)*4+3]=128;
  return d; }

/* ---------------- how she stands and moves (nothing is allocated in a frame) ---------------- */
function createPose(THREE,self,bones,hf,P,shadow){
  const V=()=>new THREE.Vector3(), Qn=()=>new THREE.Quaternion(), V3=a=>new THREE.Vector3(a[0],a[1],a[2]);
  const N=bones.length, rest=BONES.map(b=>V3(b[2])), off=BONES.map(b=>{ const p=b[2], q=b[1]>=0?BONES[b[1]][2]:[0,0,0]; return new THREE.Vector3(p[0]-q[0],p[1]-q[1],p[2]-q[2]); });
  const Qw=[], Pw=[]; for(let i=0;i<N;i++){ Qw.push(Qn()); Pw.push(V()); }
  const A={ cam:V(), camOk:false }, r=rng(hash("pose|"+P.seed));
  const BY=0.86;   /* she stands half turned to the lens (which is on her left, -z, as she is built) */
  const S={ t:0, pt:-1, init:false, side:-1, leg:1, legT:7+r()*6, legS:1, bT:1.5+r()*2, bD:0, look:0, lookT:5+r()*5, was:false, sx:0, sy:0, sacT:0.5, nodT:3, nod:0, nodA:0, nodN:0, tilt:0, tiltT:2, tiltG:0, mic:0, micV:0, brow:0, smile:0.3, ask:0, talk:0, lvl:0, oo:0,
    beatG:0, beatE:0, beatT:0, br:0, bk:0, bk0:0, stp:-1, k1:0, flip:0, gx:0.66, gy:1.60, gz:0.02, ex:0.66, ey:1.66, ez:0.02, hy:0.4, hyv:0, hp:0.05, hpv:0, cy:BY-0.1, lk:0, ep:0, h:new Float32Array(12) };
  const tv=[]; for(let i=0;i<14;i++) tv.push(V());
  const inv=new THREE.Matrix4(), e3=new THREE.Euler(), X1=new THREE.Vector3(1,0,0), YU=new THREE.Vector3(0,1,0), qi=Qn();
  /* a turn: about the upright axis, then a lean to her right, then the nose up */
  const eul=(q,yaw,roll,pitch)=>{ e3.set(roll,yaw,pitch,"YXZ"); return q.setFromEuler(e3); };
  /* a rotation from a frame (dir, ref) at rest to a frame (dir2, ref2) */
  const mA=new THREE.Matrix4(), mB=new THREE.Matrix4(), bx=V(), by=V(), bz=V();
  function basis(m,d,r0){ bx.copy(d).normalize(); by.copy(r0).addScaledVector(bx,-r0.dot(bx)); if(by.lengthSq()<1e-8) by.set(0,1,0).addScaledVector(bx,-bx.y); by.normalize(); bz.crossVectors(bx,by); m.makeBasis(bx,by,bz); return m; }
  function frameQ(out,d0,r0,d1,r1){ basis(mA,d0,r0); basis(mB,d1,r1); mA.transpose(); mB.multiply(mA); return out.setFromRotationMatrix(mB); }
  /* set a bone from its rotation in her own space (parents first); shift: its place moved in the parent's frame */
  function put(i,q){ const p=BONES[i][1]; Qw[i].copy(q); if(p<0){ Pw[i].copy(bones[i].position); bones[i].quaternion.copy(q); return; } qi.copy(Qw[p]).invert(); bones[i].quaternion.copy(qi).multiply(q); Pw[i].copy(bones[i].position).applyQuaternion(Qw[p]).add(Pw[p]); }
  function shift(i,x,y,z){ const o=off[i]; bones[i].position.set(o.x+x,o.y+y,o.z+z); put(i,Qw[BONES[i][1]]); }
  /* the elbow (or knee) of two bones of lengths a, b from s to the target t, bending toward the pole */
  const d8=V(), d9=V();
  function twoBone(s,t,a,b,pole,outE){ const d=d8.subVectors(t,s), L=clamp(d.length(),Math.abs(a-b)+1e-3,a+b-1e-3); d.normalize(); const ca=clamp((a*a+L*L-b*b)/(2*a*L),-1,1), sa=Math.sqrt(1-ca*ca); const pv=d9.copy(pole).addScaledVector(d,-pole.dot(d)); if(pv.lengthSq()<1e-8) pv.set(0,-1,0); pv.normalize(); outE.copy(s).addScaledVector(d,a*ca).addScaledVector(pv,a*sa); return L; }
  const qa=Qn(), qb=Qn(), qc=Qn(), qd=Qn(), qh=Qn();
  const restDir=(i,j)=>new THREE.Vector3().subVectors(rest[j],rest[i]).normalize();
  const UA=[restDir(B.armL,B.foreL),restDir(B.armR,B.foreR)], FA=[restDir(B.foreL,B.handL),restDir(B.foreR,B.handR)], TH=[restDir(B.thighL,B.shinL),restDir(B.thighR,B.shinR)], SH=[restDir(B.shinL,B.footL),restDir(B.shinR,B.footR)];
  const LUA=rest[B.foreL].distanceTo(rest[B.armL]), LFA=rest[B.handL].distanceTo(rest[B.foreL]), LTH=rest[B.shinL].distanceTo(rest[B.thighL]), LSH=rest[B.footL].distanceTo(rest[B.shinL]);
  /* the hands' frames at rest (l along, t to the thumb) */
  const HL=[V3(hf[-1].l),V3(hf[1].l)], HT=[V3(hf[-1].t),V3(hf[1].t)];
  const mic=hf.mic, micGrip=V3(hf[1].H(mic.gc[0],mic.gc[1],mic.gc[2])).sub(rest[B.handR]), micHead=V3(hf[1].H(mic.head[0],mic.head[1],mic.head[2])).sub(rest[B.handR]);
  const micAx=new THREE.Vector3().subVectors(micHead,micGrip).normalize(), micLen=micHead.distanceTo(micGrip);
  const FY=BY-0.10, feet=[[0.034,-0.080],[-0.016,0.076]].map(f=>new THREE.Vector3(f[0]*Math.cos(FY)+f[1]*Math.sin(FY),0,f[1]*Math.cos(FY)-f[0]*Math.sin(FY)));
  const noise=(t,a)=>Math.sin(t*0.37+a)*0.5+Math.sin(t*0.61+a*2.1)*0.3+Math.sin(t*1.13+a*0.7)*0.2;
  const spring=(i,goal,K,D,dt,lim)=>{ const h=S.h; h[i+1]+=(K*(goal-h[i])-D*h[i+1])*dt; h[i]=clamp(h[i]+h[i+1]*dt,-lim,lim); return h[i]; };
  /* a soft way to a goal: it starts gently, ends gently and never swings over (place and speed side by side) */
  const G2=new Float32Array(16), glide=(i,goal,w,dt)=>{ const x=G2[i]-goal, n=G2[i+1]+w*x, e=Math.exp(-w*dt); G2[i]=goal+(x+n*dt)*e; G2[i+1]=(G2[i+1]-w*n*dt)*e; return G2[i]; };
  const wrapPi=x=>x>PI?x-TAU:x<-PI?x+TAU:x;
  A.step=function(root,dt,t,st){
    dt=clamp(dt||0,0,0.1); if(t<S.pt-0.25){ S.init=false; } S.pt=t; S.t+=dt; const T=S.t, first=!S.init;
    /* what is said now (smoothed) */
    const ask=clamp(+st.ask||0,0,1), talk=clamp(+st.talk||0,0,1), lv=clamp(+st.level||0,0,1);
    S.ask+=(ask-S.ask)*Math.min(1,dt*5); S.talk+=(talk-S.talk)*Math.min(1,dt*5); S.lvl+=((ask>0.5?lv:0)-S.lvl)*Math.min(1,dt*(lv>S.lvl?24:13)); const speak=S.lvl;
    /* the lens: which side of her it is on, where it is; she is mirrored when it stands on her right */
    root.updateMatrixWorld(); inv.copy(root.matrixWorld).invert(); const camL=tv[1]; let see=false; if(A.camOk){ camL.copy(A.cam).applyMatrix4(inv); see=camL.length()<12; }
    if(first||!S.sideOk){ if(st.lens){ S.side=st.lens<0?-1:1; S.sideOk=true; } else if(see&&Math.abs(camL.z)>0.3){ S.side=camL.z<0?-1:1; S.sideOk=true; } }
    const mz=S.side<0?1:-1; self.scale.z=mz; if(see) camL.z*=mz; else camL.set(-0.35,1.5,-2.0);
    const mo=tv[0]; if(st.mouth&&st.mouth.length===3){ mo.set(st.mouth[0],st.mouth[1],st.mouth[2]).applyMatrix4(inv); mo.z*=mz; } else mo.set(0.66,1.60,0.02); if(!isFinite(mo.x)||mo.length()>4) mo.set(0.66,1.60,0.02);
    if(first){ S.gx=mo.x; S.gy=mo.y; S.gz=mo.z; S.ask=ask; S.talk=talk; S.mic=clamp(+st.go||0,0,1); S.micV=0; S.look=0; S.lookT=T+2.5+r()*4; S.was=ask>0.5; S.legS=S.leg; S.h.fill(0); G2.fill(0); G2[0]=S.leg; G2[10]=S.mic; }
    { const k=Math.min(1,dt*6); S.gx+=(mo.x-S.gx)*k; S.gy+=(mo.y-S.gy)*k; S.gz+=(mo.z-S.gz)*k; }
    /* HER PLACE: while he is bent over, out of breath, she waits half a step back; when he straightens up she steps in, one boot after the other */
    const want=clamp(0.575-Math.hypot(mo.x,mo.z),0,0.36); if(first) G2[12]=clamp(1.50-S.gy,0,0.16); const low=glide(12,clamp(1.50-S.gy,0,0.16),3.0,dt);
    if(first){ S.bk=S.bk0=want>0.09?want:0; S.stp=-1; if(S.bk0>0){ S.leg=S.legS=G2[0]=-1; S.legT=T+12; } } else if(S.stp<0&&S.bk0>0&&want<0.45*S.bk0){ S.stp=0; S.flip=0; S.k1=S.leg>0?0:1; S.legT=T+9; }
    if(S.stp>=0){ S.stp+=dt/1.10; if(S.stp>0.42&&!S.flip){ S.flip=1; S.leg=-S.leg; S.legT=T+9+r()*10; } if(S.stp>=1){ S.bk=S.bk0=0; S.stp=-1; } else S.bk=S.bk0*(1-sst(0.04,0.96,S.stp)); }
    const bk=S.bk, stp=S.stp, stride=stp>0?Math.sin(PI*stp):0;
    const goT=clamp(+st.go||0,0,1); S.mic=glide(10,goT,6.6,dt); S.micV=G2[11]; const u=sst(0,1,clamp(S.mic,0,1));

    /* WHERE SHE LOOKS: at him; into the lens as she begins a question and now and then; for a moment at her cards while he talks */
    if(ask>0.5&&!S.was&&r()<0.70){ S.look=1; S.lookT=T+1.3+r()*0.9; S.bT=Math.min(S.bT,T+0.10); } S.was=ask>0.5;
    if(T>S.lookT){ if(S.look!==0){ S.look=0; S.lookT=T+6+r()*8; S.bT=Math.min(S.bT,T+0.12); } else if(ask>0.5||r()<0.55){ S.look=1; S.lookT=T+1.0+r()*0.8; } else { S.look=2; S.lookT=T+0.55+r()*0.5; } }
    if(T>S.sacT){ S.sx=(r()-0.5)*0.040; S.sy=(r()-0.5)*0.024; S.sacT=T+0.5+r()*1.7; }
    const look=S.look, gaze=tv[2]; if(look===1) gaze.copy(camL); else if(look===2) gaze.set(0.30-bk,1.03,-0.17); else gaze.set(S.gx+S.sx*0.4,S.gy+0.078+S.sy,S.gz+S.sx);
    S.lk=glide(2,look===1?1:0,6.5,dt);
    { const k=first?1:Math.min(1,dt*20); S.ex+=(gaze.x-S.ex)*k; S.ey+=(gaze.y-S.ey)*k; S.ez+=(gaze.z-S.ez)*k; }

    /* THE WEIGHT: on one leg, now and then on the other; the standing hip goes out and up, the shoulders tilt the other way */
    if(T>S.legT){ S.leg=-S.leg; S.legT=T+9+r()*12; } const wl=S.legS=glide(0,S.leg,stp>=0?7.5:3.1,dt);   /* +1 = on her right leg */
    const br=S.br=Math.sin(T*TAU/4.2), hy0=BY+0.035*noise(T,4)-0.03*wl;
    { const lat=0.026*wl+0.004*noise(T,2), fw=0.004*noise(T,1)-0.004; bones[B.hips].position.set(rest[B.hips].x+fw*Math.cos(hy0)+lat*Math.sin(hy0)-bk, rest[B.hips].y-0.004-0.004*Math.abs(wl)+0.0012*br-0.024*stride*stride, rest[B.hips].z+lat*Math.cos(hy0)-fw*Math.sin(hy0)); }
    eul(qa,hy0,-0.075*wl+0.008*noise(T,3),-0.045+0.008*noise(T,5)); put(B.hips,qa); Pw[B.hips].copy(bones[B.hips].position);
    /* the spine and the chest: back over the hips; breathing; turned toward him a little as the microphone goes out, toward the lens when she looks into it */
    const cy=hy0-0.10-0.20*u+0.10*S.lk+0.015*noise(T,7); S.cy=cy;
    eul(qa,lerp(hy0,cy,0.45),0.010*wl,0.010+0.004*br-0.22*low); put(B.spine,qa);
    eul(qa,cy,0.038*wl+0.010*noise(T,6)+0.016+0.036*u,-0.006+0.009*br-0.040*u-0.45*low-0.030*stride); put(B.chest,qa);

    /* the nods and the tilt while he talks; small moves of the head with her own words */
    if(S.talk>0.5&&S.ask<0.3){ if(T>S.nodT){ S.nod=0.001; S.nodA=0.078+0.060*r(); S.nodT=T+2.2+r()*4.5; S.nodN=r()<0.45?1:0; } } else if(T>S.nodT) S.nodT=T+1.5+r()*2;
    if(S.nod>0){ S.nod+=dt/0.52; if(S.nod>=1){ if(S.nodN>0){ S.nodN=0; S.nod=0.001; S.nodA*=0.7; } else S.nod=0; } } const nodP=S.nod>0?S.nodA*Math.sin(S.nod*PI):0;
    if(T>S.tiltT){ S.tiltG=(S.talk>0.5?1:0.7)*(r()-0.34)*0.26; S.tiltT=T+3+r()*5; } S.tilt=glide(4,S.tiltG,2.8,dt);
    /* THE HEAD: between him and the lens (the eyes do the rest); a soft spring, the eyes are there first */
    const hp=tv[3].copy(rest[B.head]).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]); hp.y+=0.035;
    { const dx=gaze.x-hp.x, dy=gaze.y-hp.y, dz=gaze.z-hp.z; let az=Math.atan2(-dz,dx), el=Math.atan2(dy,Math.hypot(dx,dz)); if(look===1) az=az-0.15; else if(look===2){ az=az+0.05; el*=0.55; } else az=az+0.35-0.07*S.ask;
      az=clamp(az,cy-0.90,cy+0.80); el=clamp(el,-0.45,0.42); const W=look===1||S.lk>0.3?7.2:6.4; if(first){ S.hy=az; S.hp=el; S.hyv=S.hpv=0; }
      S.hyv+=(W*W*wrapPi(az-S.hy)-2*W*S.hyv)*dt; S.hy+=S.hyv*dt; S.hpv+=(W*W*(el*0.62-S.hp)-2*W*S.hpv)*dt; S.hp+=S.hpv*dt; }
    const hY=S.hy+0.022*noise(T,8)+0.020*speak*Math.sin(T*3.1), hP=S.hp-nodP+0.016*noise(T,9)-0.030*speak*Math.sin(T*4.3+1)-0.015, hR=S.tilt+0.022*noise(T,10)+0.020-0.06*S.lk;
    eul(qh,hY,hR,hP); qa.slerpQuaternions(Qw[B.chest],qh,0.42); put(B.neck,qa); put(B.head,qh);
    /* THE FACE: the jaw with her voice, the smile, the brows */
    const sm=look===1?1:S.ask>0.5?0.56:0.44+0.36*sst(0.45,0.9,noise(T,13)); S.smile+=(sm-S.smile)*Math.min(1,dt*3.4); S.oo+=((0.5+0.5*Math.sin(T*8.7+Math.sin(T*3.3)*2))*speak-S.oo)*Math.min(1,dt*14);
    eul(qb,0,0,-(0.001+0.024*sst(0.58,0.95,S.smile)+0.092*speak)); qa.multiplyQuaternions(Qw[B.head],qb); put(B.jaw,qa);
    { const s=S.smile, out=0.0050*s-0.0042*S.oo, up=0.0046*s-0.0010*speak, bk=-0.0032*s+0.0016*S.oo; shift(B.smL,bk,up,-out); shift(B.smR,bk,up,out); shift(B.ckL,0.0012*s,0.0050*s,-0.0014*s); shift(B.ckR,0.0012*s,0.0050*s,0.0014*s); shift(B.lipU,-0.0004*s,0.0026*sst(0.50,1,s)+0.0014*speak,0); }
    S.brow+=((S.ask>0.5?0.0010+0.0026*speak:S.talk>0.5?0.0006:0)+0.0010*S.lk-S.brow)*Math.min(1,dt*6); shift(B.brow,0,S.brow,0);
    /* the eyes: straight at the target */
    const hinv=qc.copy(Qw[B.head]).invert();
    for(let k=0;k<2;k++){ const ei=k?B.eyeR:B.eyeL, ep=tv[5].copy(off[ei]).applyQuaternion(Qw[B.head]).add(Pw[B.head]), dl=tv[6].set(S.ex,S.ey,S.ez).sub(ep).applyQuaternion(hinv); const ey=clamp(Math.atan2(-dl.z,dl.x),-0.52,0.52), e2=clamp(Math.atan2(dl.y,Math.hypot(dl.x,dl.z)),-0.45,0.35); eul(qb,ey,0,e2); qa.multiplyQuaternions(Qw[B.head],qb); put(ei,qa); S.ep=e2; }
    /* the blink: every 3 to 6 s (and with a big turn of the eyes), the upper lid follows the eye down */
    if(T>S.bT){ S.bD=0.0001; S.bT=T+3+r()*3; if(r()<0.14) S.bT=T+0.34; } let bl=0; if(S.bD>0){ S.bD+=dt; const q=S.bD; bl=q<0.075?q/0.075:q<0.115?1:q<0.25?1-(q-0.115)/0.135:0; if(q>=0.25) S.bD=0; }
    { const lidA=-(bl*0.80)+Math.min(0,S.ep)*0.70+Math.max(0,S.ep)*0.30-0.035*S.smile-0.02; eul(qb,0,0,lidA); qa.multiplyQuaternions(Qw[B.head],qb); put(B.lidL,qa); put(B.lidR,qa); }
    /* the hair on her back and the lock in front follow a turn of the head late, and sway; the pass hangs down */
    { const rel=hY-cy, yv=S.hyv; const ky=spring(0,-0.10*rel-0.018*yv,46,5.2,dt,0.22), kr=spring(2,0.014*Math.sin(T*0.7)+0.10*hR,40,5.0,dt,0.16), fr=spring(4,0.016*Math.sin(T*0.83+1)+0.012*yv,52,5.4,dt,0.16), fp=spring(6,0.016+0.010*Math.sin(T*0.61+2)-0.05*nodP,52,5.4,dt,0.12);
      eul(qb,ky,kr,0); qa.multiplyQuaternions(Qw[B.chest],qb); put(B.hairK,qa); eul(qb,0,fr,Math.max(0.006,fp)); qa.multiplyQuaternions(Qw[B.chest],qb); put(B.hairF,qa);
      const ps=spring(8,0.020*Math.sin(T*0.9),30,3.0,dt,0.3), pp=spring(10,0.030+0.012*br-0.05*S.micV*0.2,30,3.2,dt,0.3); eul(qa,cy,ps,Math.max(0,pp)); put(B.pass,qa); }

    /* THE MICROPHONE: from her chin to his mouth and back, one smooth arc */
    const myMouth=tv[5].set(H0[0]+0.093,H0[1]-0.052,0).sub(rest[B.head]).applyQuaternion(Qw[B.head]).add(Pw[B.head]), hisMouth=tv[6].set(S.gx,S.gy,S.gz);
    const shR=tv[7].copy(rest[B.armR]).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]);
    /* at her mouth: a hand's breadth in front and below, leaning back to it; at his: under his chin, almost upright, leaning to him */
    const pA=tv[3].set(0.062,-0.064,0.030).applyQuaternion(Qw[B.head]).add(myMouth), aA=tv[4].set(-0.46,0.88,-0.10).applyQuaternion(Qw[B.head]);
    const dh=tv[8].set(hisMouth.x-shR.x,0,hisMouth.z-shR.z).normalize(), pB=tv[9].copy(hisMouth).addScaledVector(dh,-0.100); pB.y-=0.078;
    const aB=tv[10].copy(dh).multiplyScalar(0.52); aB.y=0.854;
    const head=tv[0].copy(pA).lerp(pB,u); head.y-=0.030*Math.sin(PI*u); head.y+=0.004*Math.sin(T*1.9)*(1-0.5*u)+0.009*u*noise(T*1.5,15); head.x+=0.006*u*noise(T*1.2,16); const aim=tv[1].copy(aA).lerp(aB,u).normalize(), grip=tv[2].copy(head).addScaledVector(aim,-micLen);
    /* the hand: the microphone's axis through the fist, the knuckles away from the elbow */
    const el0=tv[11].set(0.004,1.045,0.215).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]); el0.lerp(tv[12].copy(shR).lerp(grip,0.5),0.55*u); const fwd=tv[12].copy(grip).sub(el0);
    frameQ(qc,micAx,HL[1],aim,fwd); const wrist=tv[3].copy(micGrip).applyQuaternion(qc).negate().add(grip);
    { const dw=tv[4].subVectors(wrist,shR), L=dw.length(), Lm=LUA+LFA-0.012; if(L>Lm) wrist.copy(shR).addScaledVector(dw,Lm/L); }
    armIK(1,wrist,qc,tv[8].set(-0.30,-1,0.62-0.25*u).applyQuaternion(Qw[B.chest]),u);
    /* the left hand: the cards at the waist; small beats with her words */
    if(speak>0.50&&T>S.beatT){ S.beatG=0.55+0.65*r(); S.beatE=T+0.18+0.16*r(); S.beatT=T+0.8+r()*1.7; }
    { const bt=glide(8,T<S.beatE?S.beatG:0,10.5,dt), gl=glide(6,look===2?1:0,5.5,dt), w2=tv[8].set(0.205+0.008*speak+0.004*noise(T,11)+0.034*bt,1.040+0.004*speak*Math.sin(T*3.7)+0.003*br+0.030*gl+0.062*bt,-0.088-0.036*bt).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]);
      const l2=tv[9].set(0.60+0.10*bt,0.30+0.42*bt,0.70-0.16*bt).applyQuaternion(Qw[B.chest]), t2=tv[10].set(-0.22,0.95,-0.24).applyQuaternion(Qw[B.chest]); frameQ(qd,HL[0],HT[0],l2,t2); armIK(0,w2,qd,tv[4].set(-0.55,-1,-0.42).applyQuaternion(Qw[B.chest]),0); }
    /* THE LEGS: the boots stay where they stand; the free knee gives */
    for(let k=0;k<2;k++){ const hi=k?B.thighR:B.thighL, ki=k?B.shinR:B.shinL, fi=k?B.footR:B.footL, fa=clamp(k?-wl:wl,0,1);
      let ox=-S.bk0, up=0, tip=0; if(stp>=0){ const one=k===S.k1, s=clamp((stp-(one?0.03:0.50))/0.45,0,1), hr=one?sst(0,0.5,s)*(1-sst(0.5,1,s)):sst(0.24,0.50,stp)*(1-sst(0.35,0.85,s)); ox*=1-sst(0,1,s); up=0.045*Math.sin(PI*s)+0.040*hr; tip=0.14*Math.sin(PI*clamp((s-0.55)/0.45,0,1))-0.40*hr; }
      const hpw=tv[3].copy(off[hi]).applyQuaternion(Qw[B.hips]).add(Pw[B.hips]), an=tv[4].copy(feet[k]); an.x+=ox; an.y=0.078+0.016*fa+up; an.x+=0.022*fa*Math.cos(FY); an.z-=0.022*fa*Math.sin(FY);
      const kp=tv[5].set(1,0,k?0.16:-0.16).applyAxisAngle(YU,FY), kn=tv[6]; twoBone(hpw,an,LTH,LSH,kp,kn); frameQ(qa,TH[k],X1,tv[7].subVectors(kn,hpw),kp); put(hi,qa); frameQ(qa,SH[k],X1,tv[7].subVectors(an,kn),kp); put(ki,qa); eul(qa,FY,0,-0.11*fa+tip); put(fi,qa); }
    if(shadow){ shadow.rotation.y=FY; shadow.position.x=0.03-bk; }
    S.init=true; };
  /* an arm: the collar bone, the elbow by two bones, then the forearm turns with the hand */
  const eW=V(), vA=V(), vB=V(), vC=V(), th=V(), sp=V();
  function armIK(k,wrist,qHand,pole,ext){ const ai=k?B.armR:B.armL, fi=k?B.foreR:B.foreL, hi=k?B.handR:B.handL, ci=k?B.clavR:B.clavL, sg=k?1:-1;
    eul(qb,sg*(0.03+0.08*ext),(k?-0.055-0.095*ext:0.015)-sg*0.012*S.br,0.01*ext); qa.multiplyQuaternions(Qw[B.chest],qb); put(ci,qa);
    sp.copy(off[ai]).applyQuaternion(Qw[ci]).add(Pw[ci]); twoBone(sp,wrist,LUA,LFA,pole,eW);
    vA.subVectors(eW,sp); vB.subVectors(wrist,eW); vC.copy(vB).addScaledVector(vA,-vB.dot(vA)/Math.max(1e-6,vA.lengthSq())); if(vC.lengthSq()<1e-7) vC.copy(pole).multiplyScalar(-1); vC.normalize();
    frameQ(qa,UA[k],X1,vA,vC); put(ai,qa); th.copy(HT[k]).applyQuaternion(qHand); th.lerp(vC,0.35); frameQ(qb,FA[k],HT[k],vB,th); put(fi,qb); put(hi,qHand); }
  return A; }
