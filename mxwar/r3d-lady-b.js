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
  hair:[512,0,128,224], cardA:[640,0,384,224], cardW:[256,832,256,192], cardS:[512,896,512,128], cardF:[896,512,128,128],
  strap:[768,224,256,16], dark:[768,240,64,16], white:[832,240,64,16], eye:[512,256,128,128], teeth:[640,256,128,48], mouth:[640,304,64,16], skin:[640,320,128,64], pass:[768,256,128,128], mic:[896,256,128,64], boot:[896,320,128,64],
  chest:[512,384,256,256], arm:[768,384,128,256], cards:[896,384,128,128], shirt:[0,512,512,288], pants:[512,640,512,256], sleeve:[0,800,256,96], rib:[256,800,256,32], hand:[0,896,256,128] };
/* (a margin inside each rect: the small pictures of the far view would mix in the neighbour's colour) */
const UV=(r,s,t)=>{ const g=Math.max(0.5,Math.min(3,r[2]*0.03,r[3]*0.03)); return [(r[0]+g+clamp(s,0,1)*(r[2]-2*g))/AT, 1-(r[1]+g+clamp(t,0,1)*(r[3]-2*g))/AT]; };

/* ---------------- who she is: measures and colours (sRGB) ---------------- */
function personOf(kind,seed){
  const r=rng(hash("lady-b|"+kind+"|"+seed));
  return { kind:kind||"reporter", seed:seed|0, r:r,
    skin:[0.820,0.640,0.545], cheek:[0.850,0.570,0.510], shade:[0.60,0.40,0.32], lite:[0.95,0.82,0.72],
    lip:[0.790,0.505,0.475], brow:[0.425,0.332,0.243],   /* (a light rose of her own lips and a little colour in the cheeks, no pink paint: a reporter at a race, not a doll) */
    iris:[0.205,0.385,0.600], irisIn:[0.470,0.660,0.820],

    hairC:[0.765,0.618,0.432], hairHi:[0.945,0.842,0.668], hairLo:[0.482,0.352,0.228],   /* (a honey blonde, not platinum: her hair, her skin and the white shirt are not one pale blob from the far lens) */

    shirt:[0.880,0.880,0.890], pants:[0.255,0.258,0.285], boot:[0.41,0.27,0.175], strap:[0.10,0.22,0.50], flag:[0.92,0.92,0.94] }; }

/* ---------------- the skeleton: joints in model space (x forward, y up, z her right); she is built with the arms half way to where she holds them: the right one half raised, both elbows bent ---------------- */
const H0=[0.0,1.527,0.0];   /* the middle between the ear canals: the head's design origin */
/* the eye: how far from the middle, how high, how far forward its centre is, its radius */
const EYE={ a:0.0322, y:0.0122, f:0.0600, R:0.0159 };
const BONES=[ // name, parent, joint
  ["root",-1,[0,0,0]], ["hips",0,[0,0.930,0]], ["spine",1,[-0.010,1.035,0]], ["chest",2,[-0.016,1.165,0]], ["neck",3,[-0.032,1.375,0]], ["head",4,[-0.012,1.497,0]],
  ["jaw",5,[0.010,1.515,0]], ["eyeL",5,[EYE.f,H0[1]+EYE.y,-EYE.a]], ["eyeR",5,[EYE.f,H0[1]+EYE.y,EYE.a]], ["lidL",5,[EYE.f,H0[1]+EYE.y,-EYE.a]], ["lidR",5,[EYE.f,H0[1]+EYE.y,EYE.a]], ["brow",5,[0.075,1.559,0]],
  ["clavL",3,[0.004,1.349,-0.018]], ["armL",12,[-0.010,1.305,-0.155]], ["foreL",13,[0.0046,1.0312,-0.2132]], ["handL",14,[0.1689,0.8669,-0.1784]],
  ["clavR",3,[0.004,1.349,0.018]], ["armR",16,[-0.010,1.305,0.155]], ["foreR",17,[0.1750,1.0995,0.1998]], ["handR",18,[0.4093,1.0873,0.1880]],
  ["thighL",1,[0.0,0.872,-0.086]], ["shinL",20,[0.006,0.468,-0.0715]], ["footL",21,[-0.006,0.078,-0.069]],
  ["thighR",1,[0.0,0.872,0.086]], ["shinR",23,[0.006,0.468,0.0715]], ["footR",24,[-0.006,0.078,0.069]],
  ["smL",5,[0.080,1.4775,-0.0255]], ["smR",5,[0.080,1.4775,0.0255]], ["ckL",5,[0.068,1.515,-0.037]], ["ckR",5,[0.068,1.515,0.037]], ["lipU",5,[0.095,1.482,0]],
  ["pass",3,[0.150,1.165,0]],
  ["hairF",3,[0.030,1.352,0.090]], ["hairK",3,[-0.095,1.362,0]], ["hairL",3,[0.030,1.352,-0.090]] ];
const B={}; BONES.forEach((b,i)=>{ B[b[0]]=i; });

/* ---------------- the head (design frame round H0: x = her right, y up, z forward) ---------------- */
/* the opening of the eye between the lid margins, in the eye's front view: mm on a sphere of ERS mm round the eye's centre (X outward, Y up). s 0 = the inner corner, 1 = the outer one, which sits 3 to 4 mm higher;
   the upper lid covers the top of the iris by a good millimetre, the lower lid just touches its bottom */
const ERS=17.6, EM={ x0:-16.0, x1:16.5, y0:-2.2, y1:1.7, up:5.6, dn:5.9 };   /* (about 11 mm open in the middle, 28 mm wide: a real eye, not a doll's) */
function bumpOf(s,ex,pw){ if(s<=0) return 3*s; if(s>=1) return 3*(1-s); return Math.pow(Math.sin(PI*Math.pow(s,ex)),pw); }
function lidY(s,up){ const y0=lerp(EM.y0,EM.y1,s); return up?y0+EM.up*bumpOf(s,0.86,0.72):y0-EM.dn*bumpOf(s,1.16,0.94); }
/* where a point (eye-local metres: x outward, y up, z forward) lies along the opening (s) and how high (mm of the front view) */
function eyeS(xl,yl,zl){ const r=Math.sqrt(xl*xl+yl*yl+zl*zl)||1e-9; return [(xl/r*ERS-EM.x0)/(EM.x1-EM.x0), yl/r*ERS]; }
/* the line of the mouth: its corners a little up (she is friendly at rest) */
const MW=0.0250, MY=-0.0505, mouthY=a=>{ const q=Math.min(1.10,Math.abs(a)/MW); return MY+0.0019*q*q; };
const sOfThP=th=>{ let lo=-1, hi=1; for(let k=0;k<26;k++){ const m=(lo+hi)/2; if(PI*m*(0.40+0.60*m*m)<th) lo=m; else hi=m; } return (lo+hi)/2; };
/* the face as a loft: height over the ear canal, half width, the middle's depth (without the nose and the lips), back, roundness, the depth where it is widest */
const FACE=[ [-0.106,0.0330,0.0740,-0.030,2.00,-0.004], [-0.097,0.0380,0.0842,-0.030,2.02,-0.004], [-0.088,0.0420,0.0900,-0.030,2.04,-0.004], [-0.078,0.0462,0.0914,-0.030,2.06,-0.004], [-0.068,0.0494,0.0894,-0.030,2.06,-0.002], [-0.058,0.0520,0.0893,-0.030,2.08,0.001],
  [-0.048,0.0546,0.0893,-0.030,2.12,0.005], [-0.036,0.0576,0.0880,-0.030,2.20,0.008], [-0.024,0.0615,0.0860,-0.030,2.34,0.009], [-0.012,0.0642,0.0850,-0.030,2.46,0.008], [0.000,0.0650,0.0846,-0.030,2.50,0.004], [0.014,0.0650,0.0850,-0.030,2.55,-0.002],
  [0.028,0.0654,0.0888,-0.030,2.65,-0.004], [0.042,0.0656,0.0902,-0.030,2.68,-0.004], [0.060,0.0645,0.0880,-0.030,2.68,-0.004], [0.080,0.0590,0.0766,-0.030,2.65,-0.004], [0.100,0.0480,0.0525,-0.030,2.50,-0.004], [0.112,0.0330,0.0300,-0.030,2.20,-0.004] ];
/* the sheet over the loft that gives the face its own shape (the cheekbone, the cheek, the jaw, the chin): how far out the skin lies, in tenths of a millimetre; rows: heights from -108 mm up in steps of 12, columns: angles from the middle of the face round to the ear in steps of 10 degrees (a smooth B-spline through all of them) */
const SHEET=[ [39,30,33,30,25,22,18,17,14,16], [-154,-120,-133,-120,-101,-89,-73,-67,-56,-66], [22,-49,-49,-32,-25,-17,-16,-14,-9,-17], [29,27,-43,-52,-46,-36,-27,-22,-15,-20], [3,15,-12,-19,-15,-16,-13,-14,-8,-17],
  [-2,13,-2,-10,-6,-3,-2,-6,-11,5], [-1,9,19,2,5,7,-1,0,-4,6], [-6,5,17,17,11,5,-12,-36,-42,-33], [-22,-5,25,70,49,26,1,-22,-35,-34], [-21,-39,21,47,43,20,-12,-43,-51,-71],
  [-33,-111,-74,-19,-17,-32,-36,-46,-43,-40], [86,-111,26,28,7,-17,-26,-36,-30,-50], [-12,27,1,12,7,-31,-25,-31,-25,-47], [6,-14,-11,6,25,48,48,21,28,-2], [-2,4,3,-1,-6,-12,-12,-5,-7,1] ];
function sheet(az,y){ const v=(y+0.108)/0.012, j=Math.floor(v), u=az/(10*D2R), i=Math.floor(u), n=SHEET.length; if(j<-2||j>n||i>10) return 0; const p=u-i, q=v-j, p1=1-p, q1=1-q;
  const a0=p1*p1*p1, a1=(3*p-6)*p*p+4, a3=p*p*p, a2=6-a0-a1-a3, b0=q1*q1*q1, b1=(3*q-6)*q*q+4, b3=q*q*q, b2=6-b0-b1-b3; let s=0;
  for(let r=0;r<4;r++){ const R=SHEET[j-1+r]; if(!R) continue; s+=(r===0?b0:r===1?b1:r===2?b2:b3)*(a0*(R[i?i-1:1]||0)+a1*(R[i]||0)+a2*(R[i+1]||0)+a3*(R[i+2]||0)); } return s*2.7778e-6; }   /* (/36, tenths of a millimetre) */
/* the neck (head frame), the same shape for the head and the trunk */
const neckD=(x,y,f)=>smin(smax(smin(smin(sdC(x/1.105,y,f, 0,-0.055,-0.0225, 0,-0.190,-0.036, 0.0436,0.0490), sdC(x,y,f, 0,-0.0790,-0.0020, 0,-0.186,-0.0120, 0.0320,0.0350), 0.020), sdE(x,y,f, 0,-0.1080,0.0205, 0.0095,0.0135,0.0085), 0.012), -sdE(x,y,f, 0,-0.1440,0.0400, 0.0260,0.0180,0.0120), 0.014), Math.min(sdC(x,y,f, 0.0490,-0.0350,-0.0190, 0.0352,-0.110,0.0022, 0.0050,0.0064),sdC(x,y,f, 0.0352,-0.110,0.0022, 0.0135,-0.176,0.0190, 0.0064,0.0056)), 0.016);   // (the small bump of the voice box and the hollow below it; the two cords from behind the ears to the breast bone: they stand out when she turns her head)
/* the head without its features: the loft with its sheet, the jaw's lower edge from the ear down to the chin, the skull */
/* the jaw's lower edge seen from the side: from the chin back to the corner below the ear, then steeply up to the ear's lobe */
const headFL=loft(FACE), jawY=f=>smax(-0.0552-0.4650*f,-0.0434-2.4300*f,0.0110), skullD=(x,y,f)=>sdE(x,y,f, 0,0.034,-0.010, 0.0700,0.0905,0.0865);
const headBase=(x,y,f,free)=>{ let d=headFL(x,y,f); if(f>-0.03&&y<0.072) d-=sheet(Math.atan2(x,f),y); d=smax(d, y-0.106, 0.020); if(!free) d=smax(d, smax((-0.0552-0.4650*f-y)*0.9068,(-0.0434-2.4300*f-y)*0.3805,0.0070), 0.0120); return smin(d, skullD(x,y,f), 0.022); };
/* the head as one distance; plain: without the line of the mouth (for the walk down the front) */
function headSDF(plain){
  const ea=EYE.a, ey=EYE.y, ef=EYE.f, Re=EYE.R;
  return function(a,y,f){ const x=a<0?-a:a; let d=headBase(x,y,f);
    if(f>0.035){
      d=smax(d, -sdE(x,y,f, 0.0335,0.016,0.1013, 0.0278,0.01,0.0273), 0.012);            // the eye's socket
      d=smax(d, -sdE(x,y,f, 0.0178,0.0109,0.0983, 0.0059,0.0050,0.0213), 0.0090);            // its inner corner beside the root of the nose
      d=smin(d, sdS(x,y,f, ea,ey,ef, Re+0.0011), 0.0040);                       // the lids round the eyeball
      if(x<0.034&&y<0.045&&y>-0.048){
        let n=sdC(x,y,f, 0,0.01369,0.08110, 0,-0.01367,0.09891, 0.00557,0.0034);            // the nose: its bridge
        n=smin(n, sdC(x,y,f, 0.00646,0.00257,0.07027, 0.0054,-0.01971,0.0876, 0.00459,0.00885), 0.014);   // its body
        n=smin(n, sdE(x,y,f, 0,-0.01871,0.09976, 0.00578,0.0046,0.00627), 0.00529);            // its tip
        n=smin(n, sdC(x,y,f, 0,-0.0235,0.09677, 0,-0.02599,0.09303, 0.00396,0.00387), 0.008);  // the bar between the nostrils
        n=smin(n, sdE(x,y,f, 0.01243,-0.02373,0.08371, 0.003,0.00618,0.00871), 0.006);          // its wings
        d=smin(d, n, lerp(0.004,0.0105,sst(-0.0200,-0.0040,y))); }                 // (soft at the bridge, a crease round the wings)
      if(y<-0.028&&y>-0.075){ const f2=f+15.14*x*x, q=Math.min(1.10,x/MW), y2=y-0.0019*q*q, yu=y2-0.0006*gs(x,0.0056,0.0040)+0.0006*gs(x,0,0.0030);     // (the lips lie round the arch of the teeth, their corners a little up; the upper one with a bow)
        d=smin(d, sdE(x,y,f2, 0,-0.03652,0.08918, 0.0195,0.00817,0.00618), 0.00546);            // above the lip
        d=smin(d, sdE(x,yu,f2, 0,-0.04608,0.0898, 0.01869,0.0048,0.00866), 0.00717);           // the upper lip
        d=smin(d, sdE(x,y2,f2, 0,-0.05656,0.08841, 0.01483,0.0051,0.00832), 0.00996);          // the lower lip
        if(!plain&&x<0.0310) d=smax(d, -sdE(x,y2,f2, 0,MY,0.0995, 0.0228,0.0006,0.0140), 0.0016); } }           // the line of the mouth
    d=smin(d, sdC(x/1.25,y,f, 0,-0.0652,0.0530, 0,-0.0575,0.0060, 0.0155,0.0195), 0.014);         // the soft floor between the two sides of the jaw
    d=smin(d, neckD(x,y,f), lerp(0.016,0.011,sst(-0.030,0.010,f)));                // the neck
    return d; }; }

/* ---------------- the trunk (frame: x across, y up from the ground, z forward) ---------------- */
const HEMY=0.983, YBAND=1.004, SLV=0.104;   /* the hem of the shirt; the top of the pants under it (their waistband ends 4 cm below the hem); the length of the sleeve */
const TRUNK=[ [0.80,0.1550,0.0810,-0.0900,2.20,-0.006], [0.84,0.1625,0.0870,-0.0965,2.25,-0.006], [0.88,0.1625,0.0915,-0.0985,2.30,-0.006], [0.92,0.1585,0.0935,-0.0970,2.30,-0.005], [0.96,0.1465,0.0930,-0.0930,2.30,-0.003], [1.00,0.1335,0.0915,-0.0890,2.30,0.000],
  [1.04,0.1290,0.0920,-0.0884,2.30,0.000], [1.08,0.1290,0.0920,-0.0915,2.30,-0.002], [1.12,0.1360,0.0950,-0.1000,2.20,-0.004], [1.16,0.1405,0.0945,-0.1065,2.10,-0.008], [1.20,0.1430,0.0905,-0.1105,2.05,-0.012], [1.24,0.1435,0.0815,-0.1110,2.05,-0.016],
  [1.28,0.1410,0.0650,-0.1055,2.05,-0.020], [1.31,0.1330,0.0490,-0.0965,2.05,-0.022], [1.335,0.1130,0.0320,-0.0850,2.05,-0.026] ];
const TL=loft(TRUNK);
/* a leg as a loft (height, half width, front, back, roundness, the depth where it is widest) round a line that comes in a little toward the foot */
const LEG=[ [0.060,0.0335,0.0285,-0.0435,2.05,-0.008], [0.100,0.0342,0.0290,-0.0448,2.05,-0.008], [0.135,0.0346,0.0298,-0.0462,2.05,-0.009], [0.170,0.0362,0.0312,-0.0492,2.05,-0.010], [0.210,0.0402,0.0334,-0.0552,2.05,-0.011], [0.250,0.0452,0.0360,-0.0618,2.05,-0.012], [0.300,0.0510,0.0402,-0.0688,2.05,-0.013],
  [0.345,0.0534,0.0446,-0.0708,2.05,-0.012], [0.385,0.0526,0.0492,-0.0662,2.05,-0.008], [0.420,0.0518,0.0546,-0.0590,2.10,-0.002], [0.450,0.0530,0.0612,-0.0535,2.15,0.004], [0.475,0.0546,0.0650,-0.0510,2.20,0.007], [0.500,0.0558,0.0668,-0.0518,2.15,0.008], [0.530,0.0584,0.0692,-0.0548,2.10,0.008], [0.580,0.0650,0.0745,-0.0610,2.10,0.006],
  [0.640,0.0726,0.0802,-0.0690,2.10,0.004], [0.700,0.0780,0.0840,-0.0752,2.10,0.002], [0.760,0.0818,0.0852,-0.0812,2.10,0.000], [0.800,0.0830,0.0840,-0.0850,2.10,-0.002], [0.840,0.0826,0.0790,-0.0855,2.10,-0.004], [0.880,0.0780,0.0690,-0.0780,2.10,-0.005], [0.910,0.0685,0.0545,-0.0635,2.10,-0.005] ];
const LEGX=curve([[0.060,0.0690],[0.170,0.0697],[0.345,0.0712],[0.470,0.0716],[0.600,0.0762],[0.700,0.0795],[0.800,0.0852],[0.880,0.0862],[0.910,0.0862]],1), LGL=loft(LEG);
/* the leg and the seat of one side (x may be negative: the inner side) */
const sideD=(x,y,f)=>{ let d=smax(LGL(Math.abs(x-LEGX(y)),y,f), y-0.905, 0.030); if(y>0.70) d=smin(d, sdE(x,y,f, 0.0680,0.866,-0.0560, 0.0725,0.0790,0.0730), 0.030); return d; };   /* (the seat of a slim, sporty woman: hips about 91 cm round; they were 96) */
const hipD=(x,y,f)=>{ let d=smax(TL(x,y,f), 0.850-y, 0.040); d=smin(d, sdE(x,y,f, 0,0.872,-0.006, 0.141,0.090,0.090), 0.026); d=smin(d, sideD(x,y,f), 0.026); d=smin(d, sdE(x,y,f, 0.0570,0.930,-0.0450, 0.0690,0.0600,0.0500), 0.026);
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
      const I=sdE(x,y,f, 0.0420,1.2160,0.0640, 0.0390,0.0460,0.0430);                               // the inner side of the bust
      /* (2026-12-28: the bust of a slim, sporty woman of 1.65 m and 52 kg, about 85 cm round over 71 under it; it was 94 over 72, a full cup, and one branch had doubled even that) */
      if(cloth){ d=smin(d, I, 0.030); d=smin(d, sdE(x,y,f, 0.0700,1.1830,0.0690, 0.0600,0.0590,0.0570), 0.034); d=smin(d, sdE(x,y,f, 0.0620,1.228,0.0560, 0.0550,0.0560,0.0420), 0.034); d=smin(d, sdE(x,y,f, 0,1.192,0.0680, 0.0640,0.0440,0.0500), 0.040); d=smin(d, sdE(x,y,f, 0.0450,1.140,0.0640, 0.0760,0.0440,0.0420), 0.040); }
      else { d=smin(d, I, 0.014); d=smin(d, sdE(x,y,f, 0.0690,1.1830,0.0690, 0.0610,0.0590,0.0570), 0.022); d=smin(d, sdE(x,y,f, 0.0610,1.228,0.0560, 0.0560,0.0560,0.0420), 0.020); } }
    /* the bare collar bones inside the neckline: a round knob on each side of the pit, from it the bone runs out and up in a soft S; below it the skin slopes evenly down to the chest */
    if(!cloth&&y>1.27&&y<1.40&&x<0.12){ const h=1.340-y, w=sst(0.066,0.044,x); if(w>0) d=smin(d,smax((f-(lerp(0.035,0.031,x/0.05)+h*(0.62+7*x)-2.2*h*Math.abs(h)))*0.80+0.006*(1-w),y-1.342,0.008),0.008);
      d=smin(d,Math.min(sdC(x,y,f, 0.0145,1.3445,0.0300, 0.0400,1.3505,0.0262, 0.0064,0.0053),sdC(x,y,f, 0.0400,1.3505,0.0262, 0.0800,1.3600,0.0085, 0.0053,0.0050)),0.010); d=smax(smin(d,sdS(x,y,f, 0.0150,1.3445,0.0300, 0.0085),0.010),-sdE(x,y,f, 0,1.3535,0.0470, 0.0125,0.0130,0.0120),0.010); }
    return cloth?d-0.0022:d; }; }

/* ---------------- painting helpers ---------------- */
function rgb(c,k){ k=k==null?1:k; return "rgb("+Math.round(clamp(c[0]*k,0,1)*255)+","+Math.round(clamp(c[1]*k,0,1)*255)+","+Math.round(clamp(c[2]*k,0,1)*255)+")"; }
function rgba(c,a,k){ k=k==null?1:k; return "rgba("+Math.round(clamp(c[0]*k,0,1)*255)+","+Math.round(clamp(c[1]*k,0,1)*255)+","+Math.round(clamp(c[2]*k,0,1)*255)+","+a+")"; }
function mix3(a,b,t){ return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]; }

/* ======================================================================================================================== */
/* the ear in its own plane (metres): its outline as a radius for each angle: 0 = back, 90 = up, 180 = front (at the cheek), 270 = the lobe; earUV: a place on it -> its place in the texture (the right edge of that rect stays plain skin) */
const EAR_R=[0.0168,0.0226,0.0276,0.0270,0.0204,0.0142,0.0118,0.0126,0.0168,0.0236,0.0216,0.0174], earR=t=>{ const x=((t/TAU)%1+1)%1*12, i=x|0, u=x-i, g=k=>EAR_R[(k+12)%12], a=g(i-1), b=g(i), c=g(i+1), d=g(i+2); return 0.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u); };
const earUV=(w,v)=>[0.02+0.90*clamp((0.0310-v)/0.0600,0,1),0.02+0.96*clamp((w+0.0165)/0.0420,0,1)];
/* how high the ear stands out of its plane at a place (metres; w to the back, v up): the rolled rim, the groove inside it, the inner fold with its two arms, the bowl, the root of the rim that runs into it, the flap in front of the hole and the bump across from it, the soft lobe */
const EAR_F=[[-1.6,-13.4],[5.0,-10.4],[7.9,-3.4],[7.0,4.2],[3.8,9.6],[-5.5,13.0]], EAR_G=[[3.8,9.6],[2.6,18.6]], EAR_C=[[-12.0,5.2],[-6.0,1.8],[-1.0,0.9]];
function earH(w,v){ const W=w*1000, V=v*1000, t=Math.atan2(V,W), d=t/D2R, e=earR(t)*1000-Math.sqrt(W*W+V*V), hx=sst(-74,-40,d)*(1-sst(140,170,d)), g2=(cx,cy,rx,ry)=>{ const x=(W-cx)/rx, y=(V-cy)/ry; return Math.exp(-x*x-y*y); };
  const seg=L=>{ let m=99; for(let i=0;i+1<L.length;i++){ const p=L[i], q=L[i+1], ux=q[0]-p[0], uy=q[1]-p[1], k=clamp(((W-p[0])*ux+(V-p[1])*uy)/(ux*ux+uy*uy),0,1); m=Math.min(m,Math.hypot(W-p[0]-ux*k,V-p[1]-uy*k)); } return m; }, c=1-((W+3.4)/9.6)*((W+3.4)/9.6)-((V+1.6)/11.6)*((V+1.6)/11.6);
  return 0.001*(4.6*hx*gs(e,1.9,2.3)-2.0*gs(e,0,1.0)-1.2*hx*gs(e,6.4,2.2)+Math.max(3.9*gs(seg(EAR_F),0,2.7),2.8*gs(seg(EAR_G),0,3.2))-7.4*sst(0,0.72,c)+3.4*gs(seg(EAR_C),0,1.9)+5.2*g2(-10.6,-5.6,2.7,4.4)+2.4*g2(-0.4,-13.6,3.4,2.4)+2.2*g2(1.0,-18.6,8.0,5.2)); }
async function buildLady(o){
  o=o||{}; const LITE=!!o.lite, P=personOf(o.kind||"reporter",o.seed||7), INW=typeof document==="undefined";
  const now=()=>typeof performance!=="undefined"?performance.now():Date.now(), PH=[]; let tPh=now(), work=0;
  const step=async n=>{ const t=now(); PH.push(n+" "+Math.round(t-tPh)); work+=t-tPh; if(!INW) await pause(); tPh=now(); };   /* (a pause between the parts: the picture keeps running while she is built) */
  const G=new Geo(), HG=new Geo();   /* the body, the hair */
  const HF=headSDF(), HP=headSDF(true), SK0=trunkSDF(0), SH0=trunkSDF(1), Y0=H0[1];
  const M=(a,y,f)=>[f,y,a];                                  /* body design frame -> model */
  const HM=(a,y,f)=>[H0[0]+f,Y0+y,H0[2]+a];                  /* head design frame -> model */
  const J=i=>BONES[i][2], pt=(F,i)=>[F.P[i*3],F.P[i*3+1],F.P[i*3+2]];
  const SK={ skin:[0.58,0,1], lip:[0.50,0,0.85], wet:[0.22,0,0.6], inside:[1,0,0.3], rim:[0.70,0,0.85], sclera:[0.46,0,0.35], cornea:[0.62,0,0], cloth:[0.86,0,0], yoga:[0.84,0,0], leather:[0.52,0,0], metal:[0.38,0.75,0], plastic:[0.30,0,0], gloss:[0.12,0,0], nail:[0.24,0,0.4], teeth:[0.36,0,0.3], hair:[0.5,0,0], paper:[0.5,0,0] };
  const W1=b=>[[b,1]], ONE=[1,1,1], g3=[0,0,0], g4=[0,0,0];

  /* ===== THE HEAD ===== */
  const HO=[0,0.006,0.004];
  const EL0=84*D2R, EL1=-56*D2R, hv=el=>(EL0-el)/(EL0-EL1)*0.80;     /* the head's texture: u round the head, v down from the crown */
  const thOf=s=>PI*s*(0.40+0.60*s*s);
  const hUVs=(a,y,f)=>{ const dx=a-HO[0], dy=y-HO[1], dz=f-HO[2]; return [(sOfThP(Math.atan2(dx,dz))+1)/2, hv(Math.atan2(dy,Math.hypot(dx,dz)))]; };
  /* where the hair begins: the elevation (seen from HO) at each azimuth */
  const HLT=[[0,48],[26,45],[42,39.3],[56,30.3],[68,19.5],[78,11],[88,7.5],[100,5],[118,-3],[135,-20],[150,-30],[181,-35]];
  const hairline=th=>{ const d=Math.abs(th)/D2R; let k=0; while(k<HLT.length-2&&d>HLT[k+1][0]) k++; return lerp(HLT[k][1],HLT[k+1][1],clamp((d-HLT[k][0])/(HLT[k+1][0]-HLT[k][0]),0,1))*D2R; };
  /* the weights: the jaw (below the line of the mouth, sharp at the lips and soft in the cheeks), the brows, the upper lids, the corners of the mouth, the cheeks (down to the line from the wing of the nose past the corner of the mouth: there the fold of a smile forms), the upper lip, the neck and the chest */
  function lidW(a,y,f,side){ const xl=(a-side*EYE.a)*side, yl=y-EYE.y, zl=f-EYE.f, r=Math.sqrt(xl*xl+yl*yl+zl*zl); if(r>0.025||zl<-0.006) return 0; const sy=eyeS(xl,yl,zl), s=sy[0], Y=sy[1]; if(s<-0.02||s>1.03) return 0;
    const t=clamp(s,0,1), yu=lidY(t,true), yd=lidY(t,false); if(Y<(yu+yd)/2-0.05) return 0; return (1-sst(0.8,6.5,Y-yu))*clamp((yu-yd)*KE*1.03/(Math.max(0,yu)*KE*0.258+Math.max(0.006,zl)*0.671),0,1); }   /* (as high as the eye is open there: the closing lid lands on the lower lid everywhere, the corners stay) */
  function headW(a,y,f,lip){ const x=Math.abs(a), ym=mouthY(a), w=0.0003+0.016*sst(0.022,0.044,x), wn=sst(-0.092,-0.150,y), wc=sst(-0.142,-0.185,y), front=sst(0.045,0.07,f);
    let wj=lip===1?0:lip===-1?1:sst(ym+w*0.3,ym-w,y); if(lip&&x>MW*0.86) wj=lerp(wj,0.2,sst(MW*0.86,MW,x)); wj*=(1-wn)*sst(-0.020,0.028,f)*(1-sst(-0.098,-0.122,y)*0.6);
    const sd=a<0?0:1, yc=MY+0.0019, wsm=(1-wn)*front*0.92*gs(x,0.0260,x<0.0260?0.0145:0.0165)*gs(y,yc,y>yc?0.0125:0.0098), wck=(1-wn)*front*0.86*gs(x,0.0375,0.0200)*gs(y,-0.0140,y<-0.0140?0.0200:0.0180)*sst(-0.0030,0.0085,(x-0.0175)*0.832+(y+0.0235)*0.555)*(1-0.4*wsm), wlu=(lip===-1||(lip!==1&&y<ym))?0:(1-wn)*front*0.85*gs(x,0,0.0150)*gs(y,MY+0.0055,0.0064);
    const lL=lidW(a,y,f,-1), lR=lidW(a,y,f,1), wb=(1-wn)*gs(x,0.032,0.024)*gs(y,0.034,0.012)*front*(1-lL-lR), k=Math.max(0,1-wsm-wck-wlu-wb-lL-lR), rest=Math.max(0,1-wj);
    return [[B.head,k*rest*(1-wn)],[B.neck,k*rest*wn*(1-wc)],[B.chest,k*rest*wn*wc],[B.jaw,k*wj],[B.brow,wb],[B.lidL,lL],[B.lidR,lR],[sd?B.smR:B.smL,wsm],[sd?B.ckR:B.ckL,wck],[B.lipU,wlu]]; }
  /* the trunk's weights (the skin of the chest and the shirt over it move as one) */
  const torsoW=(a,y)=>{ const x=Math.abs(a), sh=sst(0.100,0.170,x)*sst(1.19,1.29,y), ar=0, cl=sh*0.45+sst(0.045,0.12,x)*sst(1.28,1.35,y)*0.42*(1-sh), wh=1-sst(0.92,1.04,y), wch=sst(1.07,1.18,y), wsp=(1-wh)*(1-wch), rest=Math.max(0,1-ar-cl);
    return [[B.hips,wh*rest],[B.spine,wsp*rest],[B.chest,wch*rest],[a<0?B.armL:B.armR,ar],[a<0?B.clavL:B.clavR,cl]]; };
  /* the red of the lips, in the front view */
  const lipTop=a=>{ const u=Math.min(1,Math.abs(a)/0.0246); return mouthY(a)+0.0086*(1-0.17*gs(u,0,0.13)+0.02*gs(u,0.21,0.13))*Math.pow(Math.max(0,1-u*u),1.12); }, lipBot=a=>{ const u=Math.min(1,Math.abs(a)/0.0242); return mouthY(a)-0.0098*Math.pow(Math.max(0,1-Math.pow(u,2.1)),1.02); };
  const lipIn=(a,y)=>Math.abs(a)<MW&&y>lipBot(a)&&y<lipTop(a), skinOf=(a,y,f)=>f>0.075&&lipIn(a,y)?SK.lip:SK.skin;

  /* ---- THE FACE: one skin from ear to ear, from the hairline down round the edge of the jaw. Its rows run along the margins of the lids and the line of the mouth and then follow the edge of the jaw; its columns pass through the corners of the eyes and the mouth and fan out to the ears, where there are fewer rows. One half is worked out, the other is its mirror image ---- */
  const KE=0.982e-3, eIn=EYE.a+EM.x0*KE, eOut=EYE.a+EM.x1*KE, fz=(a,y)=>-0.06+hitOut(HF,a,y,-0.06,0,0,1,0.26), hairEl=(a,y,f)=>Math.atan2(y-HO[1],Math.hypot(a,f-HO[2]))-hairline(Math.atan2(a,f-HO[2]));
  /* a walk along the outline of a shape in a plane, from (r, h) on, in steps of ds */
  const walk=(D,r,h,tr,th,n,ds)=>{ const out=[], e=0.0006; for(let k=0;k<n;k++){ let d=D(r,h), gr=(D(r+e,h)-d)/e, gh=(D(r,h+e)-d)/e, g2=gr*gr+gh*gh||1; r-=gr*d/g2; h-=gh*d/g2; d=D(r,h); r-=gr*d/g2; h-=gh*d/g2; out.push([r,h]); const l=Math.sqrt(g2); let a=gh/l, b=-gr/l; if(a*tr+b*th<0){ a=-a; b=-b; } tr=a; th=b; r+=a*ds; h+=b*ds; } return out; };
  const rim=[];   /* the free edge of this skin: from the right ear down, along under the jaw, up to the left ear: [place, vertex, which way the outline goes on there] */
  { const sg=(a,b,n)=>{ const r=[]; for(let k=1;k<=n;k++) r.push(lerp(a,b,k/n)); return r; };
    /* the columns of one half: places across in the front view, then a fan of directions [degrees, depth it starts from] */
    const cH=[0].concat(LITE?[0.0034,0.0068,0.0104,0.0140,eIn,0.0190,0.0219,MW]:[0.0020,0.0040,0.0062,0.0085,0.0108,0.0130,0.0150,eIn].concat(sg(eIn,MW,5)),LITE?[0.0291,0.0332,0.0373,0.0414,0.0456,eOut]:sg(MW,0.0466,9).concat([eOut])), FAN=LITE?[[17,0.016],[38,0.015],[60,0.012],[80,0.004],[94,-0.010]]:[[10,0.016],[21,0.016],[33,0.015],[46,0.014],[60,0.012],[74,0.007],[86,0],[94,-0.010]];
    const iM=cH.indexOf(MW), iE=cH.length-1, HC=iE+FAN.length, iN=LITE?7:11, RW=[];
    /* the rows: [kind, value, the last column it reaches]: y = a height; u/l = so many mm above the upper / below the lower lid's margin; U/L = the margin's inner edge (on the eyeball); m = a height from the line of the mouth; c = inside the mouth; t = along the chin and round the jaw */
    const R=(k,c,l)=>l.forEach(v=>RW.push(Array.isArray(v)?[k,v[0],v[1]]:[k,v,c]));
    R("y",HC,LITE?[0.0860,0.0745,0.0635,0.0525,0.0425,0.0352,0.0298]:[0.0870,0.0785,0.0700,0.0615,0.0535,0.0465,0.0408,0.0362,0.0326,0.0296]);
    R("u",HC,LITE?[6.6,[3.8,iE+1],1.5,0]:[7.4,[5.8,iE+1],4.4,[3.0,iE+1],1.7,[0.7,iE],0]); R("U",iE,[0]); R("L",iE,[0]); R("l",iE,LITE?[0,1.1,[3.4,HC],6.4]:[0,0.6,1.5,[2.8,HC],4.4,6.2,[8.0,HC]]);
    if(LITE) R("y",iE,[[-0.0045,HC],-0.0085,[-0.0122,HC],[-0.0154,iN],-0.0182,[-0.0208,iN],[-0.0232,HC],[-0.0255,iN],-0.0278,[-0.0304,iN],[-0.0335,HC],-0.0372]);
    else R("y",iE,[-0.0030,[-0.0055,HC],-0.0080,[-0.0104,iN],[-0.0126,HC],[-0.0146,iN],-0.0164,[-0.0181,iN],[-0.0197,HC],[-0.0212,iN],-0.0227,[-0.0241,iN],[-0.0254,iE],[-0.0266,iN],[-0.0279,HC],[-0.0294,iN],-0.0310,[-0.0328,iN],[-0.0347,HC],-0.0368]);
    R("m",iE,LITE?[[0.0098,HC],[0.0073,iM+1],0.0046,[0.0020,iM],[0.0002,HC]]:[[0.0098,HC],0.0084,[0.0070,iM+2],0.0056,[0.0042,iM+2],0.0028,[0.0013,iM],[0.0002,HC]]); R("c",iM,[1,2,-2,-1]); R("m",iE,LITE?[[-0.0002,iM],-0.0030,-0.0067,[-0.0104,HC]]:[[-0.0002,iM],[-0.0013,iM],-0.0028,[-0.0046,iM+2],-0.0066,[-0.0086,iM+2],[-0.0106,HC]]);
    const nT=LITE?4:7; for(let k=1;k<=nT;k++) RW.push(["t",[0,k/(nT+0.15)],k%2===nT%2?HC:iE]); (LITE?[-4,0,4.5,10,17,25]:[-5,-2.5,0,2.5,5.5,9,13.5,19,26]).forEach(v=>RW.push(["t",[1,v*1e-3],HC]));
    /* below the mouth each column turns into a plane that stands square on the edge of the jaw: the edge seen from above: [the way along it from the chin, across, forward, the direction it looks to] */
    const JE=[[0,0,0.0845,0],[5,0.0049,0.0828,13],[9.6,0.0090,0.0803,24],[16.2,0.0145,0.0764,35],[22.9,0.0195,0.0720,43],[29.3,0.0240,0.0675,49],[36.8,0.0285,0.0615,55],[43.7,0.0318,0.0555,60],[51.8,0.0352,0.0480,64],[60.1,0.0387,0.0405,66],[68.5,0.0421,0.0330,68],[76.7,0.0453,0.0255,71],[84.6,0.0475,0.0180,75],[94.2,0.0496,0.0090,82],[103,0.0533,0.0010,87],[118,0.0600,-0.0080,92]], jx=curve(JE,1), jz=curve(JE,2), ja=curve(JE,3), DC=0.045;
    const NY=RW.length, half=[], ds=LITE?0.0022:0.0015, nW=LITE?52:74;
    for(let c=0;c<=HC;c++){ const X=c>iE?eOut:cH[c], fa=c>iE?FAN[c-iE-1]:null, pU=fa?fa[0]*D2R:0, zU=fa?fa[1]:-0.06, tU=fa?0.11:0.26, sU=Math.sin(pU), cU=Math.cos(pU), s=clamp((((X-EYE.a)/KE)-EM.x0)/(EM.x1-EM.x0),0,1), open=X>eIn+1e-6&&X<eOut-1e-6;
      const u=(c-iM)/(HC-iM), way=c<=iM?X*860:21.5+96.5*(0.62*u+0.38*u*u), pL=ja(way)*D2R, xL=jx(way)-DC*Math.sin(pL), zL=jz(way)-DC*Math.cos(pL), hE0=jawY(jz(way))+0.0050, g=sst(0,0.55,u), hA=c<=iM?-0.0600:lerp(-0.0600,-0.0060,g), hB=Math.min(hA-0.012,hE0+0.003);
      const t1=hitOut(HF,X,hA,zU,sU,0,cU,tU), xU=X+sU*(t1-DC), zV=zU+cU*(t1-DC), at=h=>{ const w=sst(hA,hB,h), p=lerp(pU,pL,w); return [lerp(xU,xL,w),lerp(zV,zL,w),Math.sin(p),Math.cos(p)]; };
      const hit=y=>{ if(y>=hA){ const t=hitOut(HF,X,y,zU,sU,0,cU,tU); return [X+sU*t,y,zU+cU*t,t-t1+DC]; } const q=at(y), t=hitOut(HF,q[0],y,q[1],q[2],0,q[3],0.095); return [q[0]+q[2]*t,y,q[1]+q[3]*t,t]; };
      /* the outline of this column down over the jaw, and where the jaw's edge is on it (close to the plane under the jaw) */
      const yM=mouthY(X)+RW[NY-1-(LITE?10:16)][1], h1=c<=iM?yM:Math.min(hA,-0.0200), pos=(r,h)=>{ const q=at(h); return [q[0]+q[2]*r,h,q[1]+q[3]*r]; }, L=walk((r,h)=>{ const q=at(h); return HF(q[0]+q[2]*r,h,q[1]+q[3]*r); },hit(h1)[3],h1,0,-1,nW,ds); let kE=1; for(let k=2;k<L.length-2;k++) if(L[k][1]<jawY(pos(L[k][0],L[k][1])[2])+0.0050){ kE=k; break; }
      half.push({X,s,open,hit,pos,P:[],L,kE,yM,c}); }
    /* (the edge runs smoothly from column to column) */
    for(let it=0;it<2;it++){ const q=half.map(o=>o.L[Math.min(o.L.length-1,Math.round(o.kE))][1]); half.forEach((o,c)=>{ const a=q[Math.max(0,c-1)], b=q[c], d=q[Math.min(HC,c+1)], h=(a+2*b+d)/4; let k=Math.min(o.L.length-3,Math.round(o.kE)); const kM=k+3; while(k>1&&o.L[k][1]<h) k--; while(k<o.L.length-2&&o.L[k+1][1]>h&&k<kM) k++; o.kE=k+clamp((o.L[k][1]-h)/((o.L[k][1]-o.L[k+1][1])||1e-9),0,1); }); }
    const atL=(L,x)=>{ const i=clamp(x|0,0,L.length-2), u=clamp(x-i,0,1); return [lerp(L[i][0],L[i+1][0],u),lerp(L[i][1],L[i+1][1],u)]; };
    for(const o of half){ const {X,s,open,hit,pos,P,L,kE,yM}=o, hE=atL(L,kE)[1], yS=smax(yM,hE+0.0095,0.004), y0=RW.findIndex(r=>r[0]==="y"&&r[1]<0), yT=RW[y0][1], fit=y=>y>yT?y:yT+(y-yT)*(yS-yT)/(yM-yT); let kS=0; while(kS<L.length-2&&L[kS][1]>yS) kS++; if(kS>0) kS-=clamp((yS-L[kS][1])/((L[kS-1][1]-L[kS][1])||1e-9),0,1);
      for(let j=0;j<NY;j++){ const rk=RW[j][0], rv=RW[j][1]; let p;
        if(rk==="y") p=hit(fit(rv)); else if(rk==="u") p=hit(EYE.y+(rv+lerp(lidY(s,true),4.2,sst(1.6,8.0,rv)))*KE); else if(rk==="l") p=hit(EYE.y+(-rv+lerp(lidY(s,false),-3.6,sst(1.6,8.0,rv)))*KE);
        else if(rk==="m"){ const u=Math.min(1,X/MW), near=Math.abs(rv)<0.0003, y1=fit(mouthY(X)+(near?-rv*1.4*(1-u*u):rv)); p=hit(y1);   /* (closed, the lips press on each other a little) */ if(Math.abs(rv)<0.0026&&u<1){ const z=-0.06+hitOut(HP,X,y1,-0.06,0,0,1,0.26); p[4]=z; p[2]=z-(near?0.0022*Math.sqrt(1-u*u):0); } }
        else if(rk==="U"||rk==="L"){ const up=rk==="U", y1=EYE.y+(lidY(s,up)+(open?(up?-0.35:0.40):0))*KE; p=hit(y1); if(open){ const q=[X-EYE.a,y1-EYE.y,p[2]-EYE.f], l=(EYE.R-0.0012)/Math.hypot(q[0],q[1],q[2]); p=[EYE.a+q[0]*l,EYE.y+q[1]*l,EYE.f+q[2]*l]; } }
        else if(rk==="c"){ const u=Math.min(1,X/MW), dp=Math.sqrt(1-u*u), lv=Math.abs(rv), sg2=rv<0?-1:1, y1=mouthY(X), f1=-0.06+hitOut(HP,X,y1,-0.06,0,0,1,0.26); p=[X*(1-0.10*dp*(lv-1)),y1+sg2*dp*(lv===1?0.0034:0.0090),f1-dp*(lv===1?0.0066:0.0190),0,f1]; }
        else { const k1=Math.max(kS+1e-3,kE-(LITE?4:5)*1e-3/ds), q=atL(L,rv[0]===0?lerp(kS,k1,rv[1]):rv[1]<0?Math.max(k1,kE+rv[1]/ds):kE+rv[1]/ds); p=pos(q[0],q[1]); }
        P.push(p); }
      const e=kE+RW[NY-1][1][1]/ds, a=atL(L,e-1), b=atL(L,Math.min(L.length-1,e)); o.dir=[b[0]-a[0],b[1]-a[1]]; }
    const id=new Int32Array((2*HC+1)*NY).fill(-1), same=(p,q)=>dist3(p,q)<1e-6;
    const vF=(sd,c,j)=>{ const slot=(HC+sd*c)*NY+j; if(id[slot]>=0) return id[slot]; const q=half[c].P[j], a=sd*q[0], y=q[1], f=q[2], rk=RW[j][0], rv=RW[j][1], X=half[c].X, uv=hUVs(a,y,q[4]||f), n=[0,0,0]; let col=ONE, sk=skinOf(a,y,f), tag=1, lip=0;
      if(rk==="U"||rk==="L"){ const e=[a-sd*EYE.a,y-EYE.y,f-EYE.f], l=Math.hypot(e[0],e[1],e[2])||1, up=rk==="U"?-1:1; n[0]=e[0]/l*0.5; n[1]=e[1]/l*0.5+up*0.75; n[2]=e[2]/l*0.5; { const so=half[c].s, w1=sst(0.84,0.91,so)*sst(1.02,0.95,so), w2=sst(0.96,1,so); col=rk==="U"?mix3(mix3([0.44,0.31,0.30],[0.82,0.76,0.80],w1),[0.55,0.40,0.38],w2):mix3(mix3([1.00,0.86,0.84],[0.94,0.90,0.94],w1),[0.55,0.40,0.38],w2); } sk=SK.wet; tag=18; }
      else if(rk==="c"){ const d=Math.abs(rv)===1; n[1]=rv>0?-1:1; n[2]=0.3; col=d?mix3([0.44,0.22,0.21],[0.175,0.088,0.082],sst(0.30,0.80,X/MW)):[0.13,0.05,0.048]; sk=SK.inside; tag=18; lip=X>=MW*0.999?0:rv>0?1:-1; }
      else { const lm=rk==="m"&&X<MW*0.985&&Math.abs(rv)<0.0003; grad(lm?HP:HF,a,y,lm?q[4]:f,n,(LITE?0.0013:0.0008)+0.0024*Math.max(sst(0.034,0.052,X),sst(-0.064,-0.080,y))+0.0100*sst(0.040,0.058,y)); if(rk==="m"&&X<MW*0.999) lip=rv>0?1:-1; if(lm){ n[1]+=(rv>0?-1.1:1.1)*Math.sqrt(1-(X/MW)*(X/MW)); const l=Math.hypot(n[0],n[1],n[2]); n[0]/=l; n[1]/=l; n[2]/=l; col=[0.72,0.60,0.60]; sk=SK.rim; } }
      return id[slot]=G.v(HM(a,y,f),[n[2],n[1],n[0]],UV(RC.head,uv[0],uv[1]),col,headW(a,y,f,lip),sk,null,tag); };
    const i0=G.I.length, both=[], tri=(a,b,c)=>{ const p=pt(G,a), q=pt(G,b), r=pt(G,c); if(dist3(p,q)<2e-6||dist3(q,r)<2e-6||dist3(p,r)<2e-6) return; G.tri(a,b,c); }, far=half.map(o=>o.P.map(p=>hairEl(p[0],p[1],p[2])>0.17));
    for(let c=0;c<HC;c++){ const K0=[], K1=[]; for(let j=0;j<NY;j++){ if(RW[j][2]>=c) K0.push(j); if(RW[j][2]>=c+1) K1.push(j); } const A=half[c], O=half[c+1], xm=(A.X+O.X)/2;
      for(let k=0;k+1<K1.length;k++){ const ja=K1[k], jb=K1[k+1], In=K0.filter(j=>j>=ja&&j<=jb).filter((j,q,l)=>l.length<3||q===0||(q===l.length-1&&!same(A.P[j],A.P[l[0]]))||(q<l.length-1&&!same(A.P[j],A.P[l[q-1]]))); if(far[c+1][ja]&&far[c+1][jb]&&In.every(j=>far[c][j])) continue; if(same(O.P[ja],O.P[jb])&&In.every(j=>same(A.P[j],A.P[ja]))) continue;
        for(const sd of [1,-1]){
          if(RW[ja][0]==="U"&&RW[jb][0]==="L"&&xm>eIn&&xm<eOut){ /* (the opening of the eye: the eyeball shows; only the corners are closed, with their pink) */ if(Math.abs(A.X-eIn)<1e-6) G.tri(vF(sd,c,ja),vF(sd,c+1,ja),vF(sd,c+1,jb)); if(Math.abs(O.X-eOut)<1e-6) G.tri(vF(sd,c+1,ja),vF(sd,c,ja),vF(sd,c,jb)); continue; }
          const q0=G.I.length, wall=(RW[ja][0]==="c"||RW[jb][0]==="c")&&c<iM&&c>=iM-(LITE?3:4);
          if(In.length===2){ const v00=vF(sd,c,ja), v10=vF(sd,c+1,ja), v01=vF(sd,c,jb), v11=vF(sd,c+1,jb); if(dist3(A.P[ja],O.P[jb])<dist3(A.P[jb],O.P[ja])){ tri(v00,v01,v11); tri(v00,v11,v10); } else { tri(v00,v01,v10); tri(v10,v01,v11); } }
          else { const m=In.length>>1; for(let q=0;q+1<In.length;q++) tri(vF(sd,c,In[q]),vF(sd,c,In[q+1]),vF(sd,c+1,q<m?ja:jb)); tri(vF(sd,c+1,ja),vF(sd,c+1,jb),vF(sd,c,In[m])); }
          if(wall) for(let q=q0;q<G.I.length;q+=3) both.push(q); } } }
    G.orient(i0); for(const q of both) G.tri(G.I[q],G.I[q+2],G.I[q+1]);   /* (the walls inside the mouth beside its corners are seen from both sides) */
    for(let q=0;q<id.length;q++) if(id[q]>=0&&RW[q%NY][0]==="c"){ const v=id[q]*3; G.N[v]=0.87; G.N[v+1]*=0.5; G.N[v+2]=0; }   /* (their light: as if they faced the opening, so that no lamp shines on them edge-on) */
    { const put=(sd,c,j)=>{ const q=half[c].P[j]; rim.push([[sd*q[0],q[1],q[2]],vF(sd,c,j),half[c].dir]); }, J=[]; for(let j=0;j<NY;j++) if(RW[j][2]>=HC&&!far[HC][j]) J.push(j); for(const j of J) put(1,HC,j); for(let c=HC-1;c>=0;c--) put(1,c,NY-1); for(let c=1;c<=HC;c++) put(-1,c,NY-1); for(let q=J.length-2;q>=0;q--) put(-1,HC,J[q]); } }
  await step("face");

  /* ---- BEHIND THE EARS, THE NECK AND THE CHEST: rings round the neck, from the edge of the face's skin (behind: from the hairline) down over the collar bones to the neckline of the shirt (its edge lies under the neck band) ---- */
  const SKN=(a,y,f)=>{ const h=y-Y0, d=SK0(a,y,f); if(y<1.29) return d; return smin(h<-0.112?neckD(a<0?-a:a,h,f):HP(a,h,f), d, 0.0002+0.030*sst(1.412,1.372,y)); };
  /* the neckline: the hole of the shirt seen from above, a radius for each azimuth round the neck's axis (0, -0.030): in front it follows a straight V (seen from the front) from the breast bone up to the slope of the shoulder, behind it runs round the neck
     (2026-12-28, the owner: a modest neckline that ends at the collar bones: the V's point lies 3 cm under the pit of the neck (it lay 14 cm under it, between the breasts), its sides end 7 cm from the middle) */
  const SHN=(a,y,f)=>Math.min(SH0(a,y,f),SKN(a,y,f)-0.0022), topY=(F,a,f)=>1.185+hitOut(F,a,1.185,f,0,1,0,0.240), VB=1.326, VW=0.0700, YS=topY(SHN,VW,-0.030), NKT=[];
  for(let k=0;k<=20;k++){ const a=VW*k/20, y=VB+(YS-VB)*Math.pow(k/20,1.12); let lo=-0.030, hi=0.160; for(let i=0;i<16;i++){ const m=(lo+hi)/2; if(topY(SHN,a,m)>y) lo=m; else hi=m; } const f=k===20?-0.030:(lo+hi)/2; NKT.push([Math.atan2(a,f+0.030),Math.hypot(a,f+0.030)]); }
  const neckR=th=>{ const t=Math.abs(th), e=NKT[20]; if(t>=e[0]) return lerp(e[1],0.0620,sst(e[0],165*D2R,t))-0.0085*sst(132*D2R,181*D2R,t); let k=0; while(k<19&&NKT[k+1][0]<t) k++; return lerp(NKT[k][1],NKT[k+1][1],clamp((t-NKT[k][0])/((NKT[k+1][0]-NKT[k][0])||1e-6),0,1)); };
  const bandAt=(C,eR,eY)=>{ const n=C.length, S=[0]; for(let k=1;k<n;k++) S.push(S[k-1]+Math.hypot(C[k][0]-C[k-1][0],C[k][1]-C[k-1][1])); let bd=9, sE=S[n-1]; for(let k=0;k+1<n;k++){ const dx=C[k+1][0]-C[k][0], dy=C[k+1][1]-C[k][1], l2=dx*dx+dy*dy||1e-12, u=clamp(((eR-C[k][0])*dx+(eY-C[k][1])*dy)/l2,0,1), d=Math.hypot(C[k][0]+dx*u-eR,C[k][1]+dy*u-eY); if(d<bd){ bd=d; sE=S[k]+u*(S[k+1]-S[k]); } } const pos=s=>{ let k=0; while(k<n-2&&S[k+1]<s) k++; return k+clamp((s-S[k])/((S[k+1]-S[k])||1e-9),0,1); }; return [pos(sE-0.0080),S.map(s=>0.0036*sst(sE-0.0070,sE+0.0010,s)),pos(sE+0.0165)]; };
  const inHole=(a,y,f)=>y>1.190&&Math.hypot(a,f+0.030)<neckR(Math.atan2(a,f+0.030)), neckPt=th=>{ const R=neckR(th), a=Math.sin(th)*R, f=-0.030+Math.cos(th)*R; return [a,topY(SKN,a,f),f]; };
  const chestE=[], chestX=[], chestY=[], NA=LITE?40:64, ths=[]; for(let i=0;i<=NA;i++) ths.push(thOf(i/NA*2-1));
  { const N1=LITE?7:11, N2=LITE?8:10, YN=-0.128, st=2, hN=NA/2, EL2=-35*D2R, els=(LITE?[10,-1,-11,-20,-28,-35]:[11,3,-5,-12,-19,-25,-30,-35]).map(d=>d*D2R), NR=els.length, HS=(a,h,f)=>SKN(a,h+Y0,f), ax=h=>lerp(HO[2],-0.030,sst(-0.040,-0.112,h));
    /* (the edge of the face's skin under the jaw, as azimuth, radius and height round the neck's axis) */
    const low=rim.filter(e=>e[0][0]>=-1e-9&&e[0][1]<-0.045).map(e=>[Math.atan2(e[0][0],e[0][2]-ax(e[0][1])),Math.hypot(e[0][0],e[0][2]-ax(e[0][1])),e[0][1],e[2]]).sort((p,q)=>p[0]-q[0]), thE=low[low.length-1][0]; let iB=0; while(iB+st<hN&&ths[iB+st]<-(thE+0.12)) iB+=st;
    const nHead=NR+N1, nR=nHead+N2-1, rows=[]; for(let r=0;r<=nR;r++) rows.push(new Array(NA+1).fill(null)); const cV=[]; for(let k=0;k<=N1;k++) cV.push([]); const put=(r,i,p)=>{ rows[r][i]=p; rows[r][NA-i]=[-p[0],p[1],p[2]]; };
    for(let i=0;i<=hN;i++){ const th=ths[i], at=-th; let p, i1=0, L, dr=0, dh=-1;
      if(i<=iB){ for(let r=0;r<NR;r++){ const ce=Math.cos(els[r]), dx=Math.sin(th)*ce, dy=Math.sin(els[r]), dz=Math.cos(th)*ce, t=hitOut(HP,HO[0],HO[1],HO[2],dx,dy,dz,0.19); p=[HO[0]+dx*t,HO[1]+dy*t,HO[2]+dz*t]; put(r,i,p); } p=[Math.hypot(p[0],p[2]-ax(p[1])),p[1]]; }
      else { let k=0; while(k<low.length-2&&low[k+1][0]<at) k++; const u=clamp((at-low[k][0])/((low[k+1][0]-low[k][0])||1e-9),0,1); p=[lerp(low[k][1],low[k+1][1],u),lerp(low[k][2],low[k+1][2],u)]; dr=lerp(low[k][3][0],low[k+1][3][0],u); dh=lerp(low[k][3][1],low[k+1][3][1],u); i1=1.8; }
      const sn=Math.sin(th), cs=Math.cos(th); L=[]; { const W=walk((r,h)=>HS(sn*r,h,ax(h)+cs*r),p[0],p[1],dr,dh,150,0.003), eR=neckR(th), eY=topY(SHN,sn*eR,-0.030+cs*eR)-Y0; for(const q of W){ L.push(q); if(q[1]<-0.150&&(q[0]>eR+0.022||q[1]<eY-0.030)) break; } }
      let iN=0, iE=0; const eR=neckR(th), eY=topY(SHN,sn*eR,-0.030+cs*eR)-Y0, under=(r,h)=>r>eR+0.016||(h<eY-0.022&&h<-0.150); for(let k=1;k<L.length;k++){ if(!iN&&L[k][1]<YN) iN=k-1+(YN-L[k-1][1])/((L[k][1]-L[k-1][1])||1e-9); if(iN&&!iE&&under(L[k][0],L[k][1])) iE=k-0.5; } if(!iN) iN=L.length*0.5; if(!iE) iE=L.length-1.5;
      const A=i<=iB?along(L,0,iN,N1,2.0).slice(1):along(L,i1,iN,N1-1,2.0), C1=along(L,iN,iE,N2,1.2), CY=LITE?[-0.1450,-0.1640,-0.1785,-0.1885]:[-0.1420,-0.1540,-0.1650,-0.1745,-0.1815,-0.1895], mk=q=>[sn*q[0],q[1],ax(q[1])+cs*q[0]], aside=sst(52*D2R,82*D2R,Math.abs(th)), e0=i<=iB?EL2:null; let v0=hv(EL2);
      A.forEach((q,k)=>{ const P0=mk(q); put(NR+k,i,P0); const e2=Math.atan2(P0[1]-HO[1],Math.hypot(P0[0],P0[2]-HO[2])); if(k===0&&i>iB) v0=Math.min(0.84,hv(e2)); const v=e0!=null&&e2>-50*D2R?hv(e2):lerp(v0,0.982,(k+(i<=iB?1:0))/(N1-(i<=iB?0:1))); cV[k][i]=cV[k][NA-i]=Math.max(v,k?cV[k-1][i]:0); });
      /* (in front the first rows follow the collar bone: the hollow over it, its upper face, its lower edge; at the sides they are spread evenly, and the skin lies deeper under the neck band: it comes up when she lifts her head) */
      { const at=y=>{ let k=Math.floor(iN); while(k<L.length-2&&L[k+1][1]>y+up(L[k+1][0])) k++; const z=y+up(L[k][0]); return k+clamp((L[k][1]-z)/((L[k][1]-L[k+1][1])||1e-9),0,1); }, up=r=>0.225*clamp(Math.abs(sn)*r-0.0145,0,0.0655), n4=CY.length, id=[iN]; for(let k=1;k<=N2;k++) id.push(k<=n4?Math.min(at(CY[k-1]),lerp(iN,iE,0.62*Math.pow(k/n4,1.1))):lerp(id[n4],iE,Math.pow((k-n4)/(N2-n4),1.1))); for(let k=1;k<N2;k++) id[k]=lerp(id[k],lerp(iN,iE,Math.pow(k/N2,1.2)),aside); id.forEach((q,k)=>{ const j=Math.min(L.length-2,Math.floor(q)), u=q-j; C1[k]=[lerp(L[j][0],L[j+1][0],u),lerp(L[j][1],L[j+1][1],u)]; }); }
      const under1=bandAt(C1,eR,eY); { chestE[i]=chestE[NA-i]=0.9*under1[0]/N2; chestX[i]=chestX[NA-i]=under1[2]; if(i===hN) for(let k=0;k<N2;k++) chestY.push([0.9*(k+1)/N2,C1[k+1][1]+Y0]); }   /* (for the painter: where the neck band lies on the skin; the heights down the middle) */
      C1.slice(1).forEach((q,k)=>{ const P0=mk(q); const dp=under1[1][k+1]*(1+1.8*aside); if(dp>0){ grad(HS,P0[0],P0[1],P0[2],g3); P0[0]-=g3[0]*dp; P0[1]-=g3[1]*dp; P0[2]-=g3[2]*dp; } put(nHead+k,i,P0); }); }
    const i0=G.I.length, idR=rows.map(()=>new Int32Array(NA+1).fill(-1)), chestW=(a,y,e)=>{ const wn=(1-sst(1.390,1.352,y))*sst(0,0.55,e); return [[B.neck,wn]].concat(torsoW(a,y).map(e=>[e[0],e[1]*(1-wn)])); };
    /* the shade her jaw throws on the throat (deepest right under it), and the light on the bare chest, which looks up at the lamps */
    const tone=(r,i,p,ch)=>{ const t=Math.abs(ths[i]), k=r<NR?1:1-0.40*Math.exp(-Math.max(0,rows[NR][i][1]-p[1])/0.022)*(1-sst(92*D2R,122*D2R,t)), l=ch?sst(-0.132,-0.205,p[1]):0, d=r<NR?0:sst(0,0.020,rows[NR][i][1]-p[1]), g=r<NR?0:gs(p[1],-0.126,0.014)*sst(64*D2R,86*D2R,t)*(1-sst(135*D2R,160*D2R,t)); /* (g: under the hair, where the neck turns into the shoulder, the shade stays a warm one) */ return [k*(1+0.13*l)*(1+0.20*g),k*(1+0.125*l)*lerp(0.985,1,k)*(1+0.15*g),k*(1-0.035*d)*(1+0.045*l)*lerp(0.90,1,k)*(1+0.09*g)]; };
    const vR=(r,i,neckEnd)=>{ if(!neckEnd&&idR[r][i]>=0) return idR[r][i]; const p=rows[r][i], ch=r>=nHead||neckEnd, k=r-NR; grad(r>=NR?HS:HP,p[0],p[1],p[2],g3,r<NR?(LITE?0.0037:0.0032):lerp(0.0034,0.0046,sst(N1*0.35,N1+1,k))+(ch&&!neckEnd?0.0100*Math.max(sst(2.2,3.6,(r-nHead)*8/N2),sst(1.0,2.0,(r-nHead)*8/N2)*sst(24*D2R,36*D2R,Math.abs(ths[i]))):0));   /* (below the collar bones and in the hollow at their outer ends the light runs softly) */ if(r>nHead-4&&r<nR){ const w=r>nHead+1?0.5:0.5*sst(1.0,1.3,Math.abs(ths[i])); if(w>0){ const s=g3.slice(); for(const j of [r-1,r+1]){ const z=rows[j][i]; grad(HS,z[0],z[1],z[2],g3,0.0080); for(let c=0;c<3;c++) s[c]+=w*g3[c]; } const z=Math.hypot(s[0],s[1],s[2])||1; for(let c=0;c<3;c++) g3[c]=s[c]/z; } }   /* (and so it does where the neck turns into the shoulder) */ const h=hUVs(p[0],p[1],p[2]), uB=lerp(h[0],i/NA,Math.max(sst(2.0,2.8,Math.abs(ths[i])),sst(0.35*N1,0.8*N1,k)));
      const v=G.v(HM(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],ch?UV(RC.chest,i/NA,neckEnd?0.035:r===nR?1:0.9*(r-nHead+1)/N2):UV(RC.head,uB,k<0?hv(els[r]):cV[k][i]),tone(r,i,p,ch),ch&&!neckEnd?chestW(p[0],p[1]+Y0,(nR-r)/N2):headW(p[0],p[1],p[2]),SK.skin,null,ch?6:1); if(!neckEnd) idR[r][i]=v; return v; };
    /* (behind the ears; then the neck, whose last ring has twice the places: the chest's first ring lies on it, with the chest's own place in the texture) */
    const bare=(r,i)=>r<NR-1&&[i,i+st].every(q=>els[r+1]>hairline(ths[q])+0.17), last=nHead-1;
    for(let r=0;r<NR;r++) for(let i=0;i<NA;i+=st){ if((i>=iB&&i<NA-iB)||bare(r,i)) continue; G.quad(vR(r,i),vR(r+1,i),vR(r+1,i+st),vR(r,i+st)); }
    const fine=i=>{ const t=Math.abs(ths[i+1]); return t>0.36&&t<1.86; };   /* (where the cords run the neck has twice the columns) */
    for(let r=NR;r<last;r++) for(let i=0;i<NA;i+=st){ if(r>NR&&fine(i)) for(let q=i;q<i+st;q++) G.quad(vR(r,q),vR(r+1,q),vR(r+1,q+1),vR(r,q+1)); else if(r<last-1&&!fine(i)) G.quad(vR(r,i),vR(r+1,i),vR(r+1,i+st),vR(r,i+st)); else if(r<last-1){ G.tri(vR(r,i),vR(r+1,i),vR(r+1,i+1)); G.tri(vR(r,i),vR(r+1,i+1),vR(r,i+st)); G.tri(vR(r,i+st),vR(r+1,i+1),vR(r+1,i+2)); } else { G.tri(vR(r,i),vR(last,i),vR(last,i+1)); G.tri(vR(r,i),vR(last,i+1),vR(r,i+st)); G.tri(vR(r,i+st),vR(last,i+1),vR(last,i+2)); } }
    chestE.pos=ths.map((t,i)=>{ const o=[]; for(let r=last;r<=nR;r++) o.push([0.9*(r-last)/N2,rows[r][i][0],rows[r][i][1]+Y0]); return o; });   /* (for the painter: which place across and which height each row has) */
    const seam=rows[last].map((p,i)=>vR(last,i,true)); for(let r=last;r<nR;r++) for(let i=0;i<NA;i++){ if(r>=nHead&&r-nHead+0.9>Math.max(chestX[i],chestX[i+1])) continue;   /* (the skin that lies wholly under the neck band is not built) */ const top=r===last?[seam[i],seam[i+1]]:[vR(r,i),vR(r,i+1)]; G.quad(top[0],vR(r+1,i),vR(r+1,i+1),top[1]); }
    /* the edge of the face's skin is laced to the first ring of the neck and to the skin behind the ears: the lacing with the smallest sum of squared stitches (a table over both edges) */
    { const E=[], iR=NA-iB; let r0=0; while(r0<NR-1&&bare(r0,NA-iB)) r0++; for(let r=r0;r<=NR;r++) E.push([r,iR]); for(let i=iR-st;i>iB;i-=st) E.push([NR,i]); for(let r=NR;r>=r0;r--) E.push([r,iB]); const B1=E.map(e=>vR(e[0],e[1])), A1=rim.map(e=>e[1]), n=A1.length-1, m=B1.length-1, P1=A1.map(i=>pt(G,i)), Q1=B1.map(i=>pt(G,i));
      const w=(x,y)=>{ const p=P1[x], q=Q1[y], dx=p[0]-q[0], dy=p[1]-q[1], dz=p[2]-q[2]; return dx*dx+dy*dy+dz*dz; }, T=new Float64Array((n+1)*(m+1)); for(let x=0;x<=n;x++) for(let y=0;y<=m;y++){ const k=x*(m+1)+y; T[k]=w(x,y)+(x||y?Math.min(x?T[k-m-1]:1e9,y?T[k-1]:1e9):0); }
      let i=n, j=m; while(i>0||j>0){ const k=i*(m+1)+j; if(j===0||(i>0&&T[k-m-1]<=T[k-1])){ G.tri(A1[i-1],B1[j],A1[i]); i--; } else { G.tri(A1[i],B1[j-1],B1[j]); j--; } } }
    G.orient(i0); }
  await step("skull");

  /* ===== THE EYES: the front of the eyeball; the iris is a low dome across it (the pupil is painted a hair toward the lens, so that from the side it stays inside the blue), the lids are the face's own; the pink of the inner corner, the lashes ===== */
  for(const side of [-1,1]){ const c=HM(side*EYE.a,EYE.y,EYE.f), bone=side<0?B.eyeL:B.eyeR, Re=EYE.R, NU=LITE?12:16, i0=G.I.length, ids=[], TI=0.405, TH=LITE?[0,0.22,TI,0.66,1.0,1.40,1.75]:[0,0.11,0.22,0.33,TI,0.52,0.66,0.86,1.10,1.40,1.75], NV=TH.length-1;
    /* forward is +x (model) */
    for(let j=0;j<=NV;j++){ const th=TH[j], id=[]; for(let i=0;i<=NU;i++){ const ph=i/NU*TAU, dx=Math.cos(th), sy=Math.sin(th)*Math.cos(ph), sz=Math.sin(th)*Math.sin(ph), q=Math.sin(th)/Math.sin(TI);
        const p=[c[0]+(th<TI?Re*Math.cos(TI)+0.0021*(1-q*q):dx*Re),c[1]+sy*Re,c[2]+sz*Re], uv=dx>0?UV(RC.eye,0.5+sz*0.49,0.5-sy*0.49):UV(RC.eye,0.02,0.5); id.push(G.v(p,[dx,sy,sz],uv,ONE,W1(bone),th<0.40?SK.cornea:SK.sclera,null,2)); } ids.push(id); }
    for(let j=0;j<NV;j++) for(let i=0;i<NU;i++) if(j) G.quad(ids[j][i],ids[j+1][i],ids[j+1][i+1],ids[j][i+1]); else G.tri(ids[0][i],ids[1][i],ids[1][i+1]);
    if(!LITE){ const NC=8, NR=4, q0=[side*(EYE.a-0.0126),EYE.y-0.0002,EYE.f+0.0062], cd=[]; for(let j=0;j<=NR;j++){ const th=j/NR*1.7, id=[]; for(let i=0;i<=NC;i++){ const ph=i/NC*TAU, n=[Math.sin(th)*Math.cos(ph),Math.sin(th)*Math.sin(ph),Math.cos(th)]; id.push(G.v(HM(q0[0]+n[0]*0.0040,q0[1]+n[1]*0.0050,q0[2]+n[2]*0.0036),[n[2],n[1],n[0]],UV(RC.skin,0.97,0.5),[0.80,0.55,0.55],W1(B.head),SK.wet,null,18)); } cd.push(id); }
      for(let j=0;j<NR;j++) for(let i=0;i<NC;i++) if(j) G.quad(cd[j][i],cd[j+1][i],cd[j+1][i+1],cd[j][i+1]); else G.tri(cd[0][i],cd[1][i],cd[1][i+1]); }
    G.orient(i0);
    /* the upper lashes: one narrow band of painted hairs along the margin, forward and then curling up, longer towards the outer corner, where it sweeps outward (single hairs are thinner than a point of the picture and break up into dots); the lower ones are painted */
    { const nL=LITE?(side<0?9:7):(side<0?18:12), len0=side<0?0.0068:0.0052, ids=[], i0=HG.I.length, OUTW=[]; for(let k=0;k<=nL;k++){ const s=lerp(0.10,1.0,k/nL), a=side*(EYE.a+lerp(EM.x0,EM.x1,s)*KE), y=EYE.y+(lidY(s,true)+0.22)*KE, f=fz(a,y)+0.0002; grad(HF,a,y,f,g3); const h=Math.hypot(g3[0],g3[2])||1, fx=g3[0]/h, ff=g3[2]/h, len=len0*lerp(0.42,1,sst(0.10,0.66,s))*lerp(1,0.50,sst(0.80,1.0,s)), ox=side*(side<0?0.34:0.20)*(s-0.36)*len;
        const wl=lidW(a,y,f,side), w=[[side<0?B.lidL:B.lidR,wl],[B.head,1-wl]], p1=[a+fx*0.52*len+ox*0.40,y+0.06*len,f+ff*0.52*len], p2=[p1[0]+fx*0.26*len+ox*0.70,p1[1]+0.44*len,p1[2]+ff*0.26*len], n=[ff*0.75,0.62,fx*0.75], tg=[p2[2]-f,p2[1]-y,p2[0]-a], u=(side<0?1-0:1)*s, id=[];
        [[a,y,f],p1,p2].forEach((p,j)=>id.push(HG.v(HM(p[0],p[1],p[2]),n,UV(RC.lash,clamp((u-0.10)/0.90,0.004,0.996),[0.985,0.46,0.02][j]),ONE,w,SK.hair,tg))); ids.push(id); }
      for(let k=0;k<nL;k++) for(let j=0;j<2;j++) HG.quad(ids[k][j],ids[k+1][j],ids[k+1][j+1],ids[k][j+1]); } }

  /* ===== THE TEETH: a row behind each lip (seen when the lips part and when she smiles) ===== */
  for(const lo of [false,true]){ const N=LITE?8:14, i0=G.I.length, ids=[], hs=lo?[MY-0.0029,MY-0.0103]:[MY+0.0085,MY-0.0033]; for(let k=0;k<=N;k++){ const ph=lerp(-1.25,1.25,k/N), a=0.0200*Math.sin(ph), f=(lo?0.0856:0.0886)-0.0220*(1-Math.cos(ph)), dk=lerp(1,0.20,sst(0.14,0.92,Math.abs(ph)/1.25)), id=[];   /* (the arch goes back into the dark of the cheeks; the edge of the upper row follows the lower lip) */
      for(const h of hs) id.push(G.v(HM(a,h+(lo?0.0012:0.0026)*(1-Math.cos(ph)),f),[Math.cos(ph),0,Math.sin(ph)],UV(RC.teeth,k/N,h===hs[0]?0.04:0.96),(lo?[0.42,0.375,0.345]:[0.735,0.695,0.648]).map((c,q)=>c*Math.pow(dk,1+0.12*q)),W1(lo?B.jaw:B.head),SK.teeth,null,4)); ids.push(id); }
    for(let k=0;k<N;k++) G.quad(ids[k][0],ids[k+1][0],ids[k+1][1],ids[k][1]); G.orient(i0); }

  /* ===== THE EAR on the lens's side (the hair is behind it; the other ear lies under the hair): its front grows out of the cheek, its rear edge stands off the head; the finer folds and their shade are painted ===== */
  { const side=-1, NO=LITE?24:32, QS=LITE?[1,0.945,0.86,0.75,0.61,0.45,0.25,0.02]:[1,0.975,0.94,0.89,0.835,0.775,0.71,0.64,0.57,0.49,0.39,0.27,0.14,0.02], NRr=QS.length-1, i0=G.I.length, ids=[], Cy=0.0016, Cf=-0.0056, upE=[0.978,-0.208], bkE=[-0.208,-0.978], wF=-0.0118;
    const place=(w,v)=>[Cy+upE[0]*v+bkE[0]*w,Cf+upE[1]*v+bkE[1]*w], skull=(w,v)=>{ const p=place(w,v); return hitOut(HF,0,p[0],p[1],1,0,0,0.10); }, out=(w,v,q)=>{ const o=Math.max(0,w-wF), base=skull(Math.min(w,wF+0.004),v)-0.0012+o*0.44+0.0024*sst(0,0.005,o); return Math.max(base+earH(w,v),q<0.8?skull(w,v)+0.0006:0); }, plain=UV(RC.skin,0.97,0.5);
    /* (more places round the lobe and the top, few along the cheek) */
    const ts=spread(-PI,PI,NO,t=>(Math.abs(t)>2.55?0.50:1)*(1+0.45*gs(t,-1.5,0.55)+0.25*gs(t,1.35,0.6)));
    for(let k=0;k<=NO;k++){ const t=ts[k], R0=earR(t), id=[]; for(let j=0;j<=NRr;j++){ const q=QS[j], w=R0*q*Math.cos(t), v=R0*q*Math.sin(t), p=place(w,v), dk=sst(0.0005,-0.0070,earH(w,v)), e=earUV(w,v);
        id.push(G.v(HM(side*out(w,v,q),p[0],p[1]),[0,0,side],UV(RC.skin,e[0],e[1]),[lerp(1,0.86,dk),lerp(0.98,0.74,dk),lerp(0.96,0.71,dk)],W1(B.head),SK.skin,null,5)); } ids.push(id); }
    for(let k=0;k<NO;k++) for(let j=0;j<NRr;j++) G.quad(ids[k][j],ids[k+1][j],ids[k+1][j+1],ids[k][j+1]);
    G.orient(i0); G.smooth(ids[0][0],i0);
    /* its back: from the rim down to the skull */
    { const i1=G.I.length, bk=[]; for(let k=0;k<=NO;k++){ const t=ts[k], R0=earR(t)*0.86, w=R0*Math.cos(t), v=R0*Math.sin(t), p=place(w,v), hx=skull(w,v)-0.002, p0=pt(G,ids[k][0]), n=[-Math.cos(t),Math.sin(t),side*0.2]; bk.push([G.v(p0,n,plain,[0.97,0.88,0.86],W1(B.head),SK.skin,null,5),G.v(HM(side*hx,p[0],p[1]),n,plain,[0.76,0.58,0.53],W1(B.head),SK.skin,null,5)]); }
      for(let k=0;k<NO;k++) G.quad(bk[k][0],bk[k][1],bk[k+1][1],bk[k+1][0]); G.orient(i1); } }
  await step("eyes-ears");

  const cardSh=[], cloth=[0,0]; let clothD=SH0;   /* (which triangles are the shirt; the shirt with the arms in it as one shape) */
  /* how far out along n, from p, the finished cloth lies (at most h either way; -1: nowhere) */
  const onCloth=(p,n,h)=>{ const I=G.I, P=G.P, o=[p[0]-n[0]*h,p[1]-n[1]*h,p[2]-n[2]*h]; let best=-1; for(let k=cloth[0];k<cloth[1];k+=3){ const a=I[k]*3, b=I[k+1]*3, c=I[k+2]*3, dy=P[a+1]-p[1]; if(dy>0.08||dy<-0.08) continue; const e1=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]], e2=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]], q=cross3(n,e2), dt=dot3(e1,q); if(dt>-1e-12&&dt<1e-12) continue;
      const t0=[o[0]-P[a],o[1]-P[a+1],o[2]-P[a+2]], u=dot3(t0,q)/dt; if(u<0||u>1) continue; const r=cross3(t0,e1), v=dot3(n,r)/dt; if(v<0||u+v>1) continue; const t=dot3(e2,r)/dt; if(t>best&&t<2*h) best=t; } return best<0?-1:best-h; };
  /* ===== THE T-SHIRT: a tight one, a V at the neck; columns round the body, each from the hem up to the exact edge of the V ===== */
  const BEND=(y,f)=>(0.014*sst(1.300,1.240,y)+0.012*sst(1.262,1.225,y))*sst(-0.010,-0.045,f);   /* (low down on the back the seam of the sleeve bends out to the arm) */
  /* (the shirt goes a little with the arm that lifts the microphone: the hem on that side rides up, the cloth under the arm is drawn after it, the V a little across) */
  const SW=(a,y)=>{ const W=torsoW(a,y); if(a<-0.04) return W; const kh=0.044*sst(-0.01,0.115,a)*(1-sst(1.030,1.105,y)), ka=0.050*sst(0.060,0.125,a)*sst(1.105,1.165,y)*(1-sst(1.215,1.270,y)), kc=0.24*sst(-0.03,0.05,a)*sst(1.19,1.24,y)*(1-sst(1.290,1.340,y))*(1-sst(0.06,0.10,a)), q=1-kh-ka-kc; return W.map(e=>[e[0],e[1]*q+(e[0]===B.clavR?kc:0)]).concat([[B.handR,kh],[B.armR,ka]]).filter(e=>e[1]>1e-4); };
  { const NT=LITE?36:54, tth=[]; for(let i=0;i<=NT;i++){ const s=i/NT*2-1; tth.push(PI*s*(0.58+0.42*s*s)); }
    const YH=HEMY, YT=1.215, hem=YH;
    const UA1=[J(B.armL),J(B.armR)], UA2=[J(B.foreL),J(B.foreR)], SHA=(a,y,f)=>{ const d=SH0(a,y,f); if(y<1.14||(a<0?-a:a)<0.07) return d; const u=UA1[a<0?0:1], w=UA2[a<0?0:1]; return smin(d, sdC(a,y,f, u[2],u[1],u[0], w[2],w[1],w[0], 0.0458,0.0385), 0.028); }; clothD=SHA;   /* (the shoulder with the arm in it: for the light on the seam of the sleeve) */
    /* its smooth shape: over the chest as tight as SH0; under the bust it does not follow her, it hangs from there to the waist. The folds of the laid cloth (foldLong: the long ones) move the net itself, the small ones are relief */
    const SC=(a,y,f)=>{ const d=SH0(a,y,f); return y<1.19?smin(d,sdE(a<0?-a:a,y,f, 0.034,1.086,0.060, 0.074,0.066,0.049),0.040):d; }, UPR=(a,y,f)=>{ const k=a<0?0:1, u=UA1[k], w=UA2[k]; return sdC(a,y,f, u[2],u[1],u[0], w[2],w[1],w[0], 0.0445,0.0385); };
    const SEAM=(a,y,f)=>((a<0?-a:a)-0.128)*0.9777-(y-1.222)*0.21-BEND(y,f);   /* (how far behind the seam of the sleeve; low down on the back the seam bends out to the arm) */
    /* the hem lies a little uneven: soft waves and a few small bunches where it has ridden up over the waistband (azimuth, up, how wide) */
    const HB=[[-0.70,0.0068,0.24],[-1.52,0.0030,0.17],[0.40,0.0040,0.21],[2.34,0.0042,0.20]], hemUp=(th,k)=>{ let q=k?0:0.0026*Math.sin(2*th+3.4)-0.0010-0.0036*gs(th,1.25,0.55); for(const b of HB) q+=b[1]*(k||1)*gs(th,b[0],b[2]); return q; };
    const at=(th,t)=>{ if(t<=1){ const y=lerp(YH,YT,t), f0=-0.006, dx=Math.sin(th), dz=Math.cos(th), h=hitOut(SC,0,y,f0,dx,0,dz,0.21); return [dx*h,y,f0+dz*h]; } const e=(t-1)*84*D2R, ce=Math.cos(e), dx=Math.sin(th)*ce, dz=Math.cos(th)*ce, dy=Math.sin(e), h=hitOut(SC,0,YT,-0.006,dx,dy,dz,0.23); return [dx*h,YT+dy*h,-0.006+dz*h]; };
    const over=p=>inHole(p[0],p[1],p[2])?1:-1;
    const rowsLow=spread(0,1,LITE?12:19,t=>{ const y=lerp(YH,YT,t); return 1+1.1*gs(y,1.155,0.055)+0.4*gs(y,HEMY+0.01,0.02); }), NUp=LITE?9:15, ids=[], tE=[]; for(let j=0;j<=rowsLow.length-1+NUp;j++) ids.push([]);
    const i0=G.I.length, edge=[], net=ids.map(()=>[]);
    for(let i=0;i<=NT;i++){ const th=tth[i]; if(i===NT){ tE.push(tE[0]); }
      else { let lo=1, hi=1.98; if(over(at(th,1.0))>0){ lo=0.8; hi=1.0; } for(let k=0;k<15;k++){ const m=(lo+hi)/2; if(over(at(th,m))<0) lo=m; else hi=m; } tE.push((lo+hi)/2); }
      const ts=rowsLow.map(t=>t*Math.min(1,tE[i]-0.02)); for(let k=1;k<=NUp;k++) ts.push(lerp(Math.min(1,tE[i]-0.02),tE[i],Math.pow(k/NUp,0.9)));
      { const sv=t=>{ const p=at(th,t); return SEAM(p[0],p[1],p[2])+0.0012; }; let u=sv(ts[rowsLow.length]); for(let j=rowsLow.length;j+3<ts.length;j++){ const w=sv(ts[j+1]); if(u>0&&w<=0){ let lo=ts[j], hi=ts[j+1]; for(let k=0;k<8;k++){ const m=(lo+hi)/2; if(sv(m)>0) lo=m; else hi=m; } ts[ts[j+1]-hi<hi-ts[j]?j+1:j]=hi; break; } u=w; } }   /* (one row lies right on the seam of the sleeve: the shirt keeps its shape up to there and dives under it behind) */
      ts.forEach((t,j)=>{ const p=at(th,t), n=[0,0,0]; grad(SC,p[0],p[1],p[2],g4); grad(SHA,p[0],p[1],p[2],g3); { const k=sst(0.10,0.75,dot3(g3,g4)); for(let q=0;q<3;q++) n[q]=lerp(g4[q],g3[q],k); const l=Math.hypot(n[0],n[1],n[2])||1; n[0]/=l; n[1]/=l; n[2]/=l; }   /* (inside the arm the arm's own outside points the wrong way) */
        const e=ts.length-1-j, sk=0.0080*sst(0.002,0.012,SEAM(p[0],p[1],p[2]))*sst(1.224,1.242,p[1]+0.022*sst(-0.010,-0.045,p[2])), hl=foldLong(i<NT?i/NT:0,1-t/2)*Math.min(1,e/3)*sst(0.002,0.034,UPR(p[0],p[1],p[2]))*sst(-0.02,0.10,t), h=hl-sk, wH=1-sst(0,0.17,t), o=h+(wH>0?wH*hemUp(th,0.55):0)+(j?0:0.0021+0.0013*Math.sin(3*th+0.8)); const q=[p[0]+n[0]*o,p[1]+n[1]*o+(wH>0?wH*hemUp(th,0):0),p[2]+n[2]*o]; net[j].push([p,n,q,t,sk,[q[0]-n[0]*hl,q[1]-n[1]*hl,q[2]-n[2]*hl]]); if(j===ts.length-1) edge.push([p,n.slice()]); }); }
    { const nm=(k,j,i)=>{ const iA=i?i-1:NT-1, iB=i<NT?i+1:1, a=net[j][iA][k], b=net[j][iB][k], c=net[Math.max(0,j-1)][i][k], e=net[Math.min(net.length-1,j+1)][i][k]; return nrm3(cross3(sub3(e,c),sub3(b,a))); };
      for(let i=0;i<=NT;i++) for(let j=0;j<net.length;j++){ const [p,n,q,t]=net[j][i], a=nm(0,j,i), b=nm(5,j,i) /* (the light of the long folds comes from the relief: this net is too coarse for it) */, s=dot3(a,n)<0?-1:1, m=nrm3([n[0]+s*(b[0]-a[0]),n[1]+s*(b[1]-a[1]),n[2]+s*(b[2]-a[2])]); const lr=q[0]>0?gs(q[0],0.094,0.034)*gs(q[1],1.342,0.038):0, lf=1+0.9*gs(Math.abs(q[0]),0.074,0.034)*gs(q[1],1.300,0.052)*sst(-0.01,0.03,q[2])+0.45*lr+0.68*gs(q[0],-0.116,0.028)*gs(q[1],1.290,0.052)*sst(-0.04,0.01,q[2])+0.26*gs(q[0],0.130,0.026)*gs(q[1],1.312,0.050)*sst(-0.05,0,q[2]); ids[j].push(G.v(M(q[0],q[1],q[2]),[m[2],m[1],m[0]],UV(RC.shirt,i/NT,1-t/2),[lf,lf*(1-0.012*lr),lf*(0.99-0.100*lr)],SW(p[0],p[1]),SK.cloth,null,7)); } }   /* (lf: under the locks and beside the cord the white cloth throws light back into its own shade) */
    for(let r=0;r+1<ids.length;r++) for(let i=0;i<NT;i++){ const a=ids[r][i], b=ids[r+1][i], c=ids[r+1][i+1], d=ids[r][i+1]; if(net[r][i][0][1]>1.30&&net[r+1][i][4]+net[r][i+1][4]<net[r][i][4]+net[r+1][i+1][4]-1e-6) G.quad(b,c,d,a); else G.quad(a,b,c,d); }   /* (on the shoulder each is split along the seam of the sleeve, not across it) */
    /* the neck band: a rib 1.3 cm wide lying on the skin inside the edge, its own thickness turned in */
    { const BS=(a,y,f)=>SHN(a,y,f)+0.0022, bands=[[0,0.0010],[0.0032,0.0017],[0.0078,0.0017],[0.0098,0.0005],[0.0084,-0.0024]], bid=bands.map(()=>[]), bq=bands.map(()=>[]); for(let i=0;i<=NT;i++){ const e0=edge[i][0], n=edge[i][1], eA=edge[(i+NT-1)%NT][0], eB=edge[(i+1)%NT][0], tg=nrm3(sub3(eB,eA)), dA=nrm3(sub3(e0,eA)), dB=nrm3(sub3(eB,e0)), mi=Math.min(1.9,2/Math.max(0.2,Math.hypot(dA[0]+dB[0],dA[1]+dB[1],dA[2]+dB[2]))); let inw=nrm3(cross3(n,tg)); /* (mi: at the point of the V the two sides meet in a corner) */ const c=[0,1.40,-0.03]; if(dot3(inw,[c[0]-e0[0],(c[1]-e0[1])*0.5,c[2]-e0[2]])<0) inw=[-inw[0],-inw[1],-inw[2]];
        bands.forEach((b,k)=>{ const q=[e0[0]+inw[0]*b[0]*mi,e0[1]+inw[1]*b[0]*mi,e0[2]+inw[2]*b[0]*mi]; { const at=Math.abs(Math.atan2(e0[0],e0[2]+0.030)); snap(BS,q,0.0022+b[1]-(k===4?0.0055*sst(12*D2R,30*D2R,at)+0.0035*sst(50*D2R,80*D2R,at):0)); }   /* (its inner edge reaches down to the skin, which lies deeper there) */ if(k===0) for(let z=0;z<3;z++) q[z]=e0[z]-inw[z]*0.0036-n[z]*0.0009; /* (it begins under the edge of the shirt: no pinholes along the seam) */ const nn=k<3?n:nrm3([n[0]*0.3+inw[0],n[1]*0.3+inw[1],n[2]*0.3+inw[2]]); bq[k].push([q,nn]); }); }
      bands.forEach((b,k)=>{ const L=bq[k]; if(k) for(let it=0;it<3;it++){ const c=L.map(e=>e[0].slice()); for(let i=0;i<NT;i++){ if(i*2===NT) continue; const u=c[(i+NT-1)%NT], w=c[(i+1)%NT], q=L[i][0]; for(let z=0;z<3;z++) q[z]=c[i][z]*0.5+(u[z]+w[z])*0.25; if(k<4&&BS(q[0],q[1],q[2])<0.0022+b[1]) snap(BS,q,0.0022+b[1]); } L[NT][0]=L[0][0].slice(); }
        L.forEach(([q,nn],i)=>{ const w=sst(1.300,1.345,q[1])*(q[0]>0?1:0.4), c=k<4?[1+0.05*w,1,1-0.09*w]:[0.78,0.71,0.63]; bid[k].push(G.v(M(q[0],q[1],q[2]),[nn[2],nn[1],nn[0]],UV(RC.rib,i/NT*0.999,0.14+0.72*(k?b[0]:-0.0036)/0.0105),c,SW(q[0],q[1]),SK.cloth,null,8)); }); });   /* (beside the neck the band takes the warm light of the skin) */
      for(let k=0;k+1<bands.length;k++) for(let i=0;i<NT;i++) G.quad(bid[k][i],bid[k+1][i],bid[k+1][i+1],bid[k][i+1]); }
    /* the hem's lower edge: a thin line of shade that turns in under it */
    { const inr=[]; for(let i=0;i<=NT;i++){ const q=pt(G,ids[0][i]); inr.push(G.v([q[0]*0.985,q[1]-0.0046,q[2]*0.985],[q[0]*4,-0.55,q[2]*4],UV(RC.shirt,i/NT,1),[0.13,0.115,0.105],SW(q[2],q[1]),SK.cloth,null,8)); } for(let i=0;i<NT;i++) G.quad(ids[0][i],inr[i],inr[i+1],ids[0][i+1]); }
    G.cull(i0,G.I.length,(a,y,f)=>UPR(a,y,f)<(LITE||a<0?-0.0055:-0.0100)||(y>1.232-0.022*sst(-0.010,-0.045,f)&&SEAM(a,y,f)>0.006));   /* (under the sleeve, behind its seam: nothing) */
    G.orient(i0); cloth[0]=i0; cloth[1]=G.I.length; void hem;
    /* the pull: folds that only show while she holds the microphone out. Each corner hangs a little on that arm (w) and comes up out of the cloth; when the arm is folded up all lie under it (fitted for both stances). An end: across, up, how far out. A place: across, up; how far the fold falls off above and below; how high its crest, its w; where the arm has carried this place by then (right, up, forward); how dark the valley below it is, how wide that fades, its w */
    { const i1=G.I.length, SF=[1,0.99,0.975], onNet=(u,t,A)=>{ const x=u*NT, i=Math.min(NT-1,x|0), C=[i,i+1].map(c=>{ let j=0; while(j<net.length-2&&net[j+1][c][3]<t) j++; const k=clamp((t-net[j][c][3])/((net[j+1][c][3]-net[j][c][3])||1e-9),0,1), a=ids[j][c]*3, b=ids[j+1][c]*3; return [2,1,0].map(e=>lerp(A[a+e],A[b+e],k)); }); return [0,1,2].map(e=>lerp(C[0][e],C[1][e],x-i)); },
        onAt=(a,y)=>{ const t=(y-YH)/(YT-YH); let lo=0.12, hi=0.62; for(let k=0;k<12;k++){ const m=(lo+hi)/2; if(onNet(m,t,G.P)[0]<a) lo=m; else hi=m; } return [onNet(lo,t,G.P),nrm3(onNet(lo,t,G.N)),UV(RC.shirt,lo,1-t/2)]; };   /* (a place on the net itself, with its light) */
      for(const F of [[[-0.002,1.093,0.0011],[-0.029,1.085,0.014,0.007,0.0038,0.04,0.188,0.047,0.126,0.74,0.008,0.03],[-0.055,1.074,0.018,0.009,0.0051,0.08,0.196,0.040,0.142,0.56,0.014,0.04],[-0.077,1.063,0.018,0.009,0.0045,0.10,0.199,0.032,0.159,0.54,0.014,0.04],[-0.091,1.056,0.013,0.007,0.0028,0.09,0.199,0.025,0.170,0.74,0.009,0.05],[-0.101,1.052,0.0003]],
        [[-0.020,1.128,0.0007],[-0.047,1.116,0.016,0.008,0.0041,0.08,0.170,0.054,0.133,0.70,0.010,0.04],[-0.070,1.104,0.018,0.009,0.0048,0.11,0.182,0.043,0.146,0.54,0.015,0.04],[-0.086,1.095,0.013,0.007,0.0025,0.09,0.188,0.034,0.156,0.78,0.009,0.06],[-0.096,1.091,0.0004]]]){
        const V3=F.map((q,k)=>{ const a=F[Math.max(0,k-1)], b=F[Math.min(F.length-1,k+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1]), ua=(b[1]-a[1])/l, uy=-(b[0]-a[0])/l, sg=uy<0?-1:1, U=[ua*sg,uy*sg], put=(d,out,tl,c,w,D)=>{ const [p,n,uv]=onAt(q[0]+U[0]*d,q[1]+U[1]*d), m=nrm3([n[0]+U[0]*tl,n[1]+U[1]*tl,n[2]]), z=[0,1,2].map(e=>p[e]+n[e]*out-(w?w*D[e]:0)); return G.v(M(z[0],z[1],z[2]),[m[2],m[1],m[0]],uv,c,w?SW(p[0],p[1]).map(e=>[e[0],e[1]*(1-w)]).concat([[B.armR,w]]):SW(p[0],p[1]),SK.cloth,null,7); };
          const D=(q[6]?q:k?a:b).slice(6,9); if(!q[6]){ const v=put(0,q[2],0,SF,0.03,D); return [v,v,v,v]; } return [put(q[2],-0.0022,0,SF,0),put(0,q[4],-0.04,q[9]<0.6?[1.12,1.095,1.03]:[1.06,1.04,0.99],q[5],D),put(-q[3],0.0021,-0.12,[q[9],q[9]*0.95,q[9]*0.88],q[11],D),put(-q[3]-q[10],0.0019,0,SF,0.035,D)]; });
        for(let k=0;k+1<V3.length;k++) for(let e=0;e<3;e++){ const a=V3[k][e], b=V3[k][e+1], c=V3[k+1][e+1], d=V3[k+1][e]; if(a!==b) G.tri(a,b,c); if(c!==d) G.tri(a,c,d); } }
      G.orient(i1); } }
  await step("shirt");

  /* ===== THE ARMS: bare, one skin from under the short sleeve to the finger tips (real cross sections along the bones); THE HANDS, the microphone, the cards ===== */
  const handFrames={};
  for(const side of [-1,1]){ const sh=J(side<0?B.armL:B.armR), el=J(side<0?B.foreL:B.foreR), wr=J(side<0?B.handL:B.handR), bU=side<0?B.armL:B.armR, bF=side<0?B.foreL:B.foreR, bH=side<0?B.handL:B.handR, bC=side<0?B.clavL:B.clavR;
    const L1=dist3(sh,el), L2=dist3(el,wr), Ltot=L1+L2;
    const at=s=>{ if(s<=L1){ const u=s/L1; return [lerp(sh[0],el[0],u),lerp(sh[1],el[1],u),lerp(sh[2],el[2],u)]; } const u=(s-L1)/L2; return [lerp(el[0],wr[0],u),lerp(el[1],wr[1],u),lerp(el[2],wr[2],u)]; };
    const tan=s=>{ const a=at(Math.max(-0.03,s-0.030)), b=at(Math.min(Ltot,s+0.030)); return nrm3(sub3(b,a)); };
    /* how thick the arm is where the sleeve lies on it: the half width across, front-back, and how far the middle moves to the front */
    const AR=[[-0.035,0.0360,0.0385,0],[0.000,0.0435,0.0460,0],[0.040,0.0445,0.0465,0.0010],[0.090,0.0415,0.0445,0.0020],[0.140,0.0402,0.0432,0.0025],[0.200,0.0378,0.0400,0.0020]];
    const a1=curve(AR,1), a2=curve(AR,2), a3=curve(AR,3);
    const frame=s=>{ const c=at(Math.max(0,s)), t=tan(s), fw=nrm3([-t[1],t[0],0]) /* (the front of the arm: where the elbow bends to) */, cr=cross3(t,fw), sd=[-side*cr[0],-side*cr[1],-side*cr[2]]; return {c:s<0?[c[0]+t[0]*s,c[1]+t[1]*s,c[2]+t[2]*s]:c,t:t,fw:fw,sd:sd}; };
    /* THE SLEEVE: set into the shirt along one plane that stands on the edge of the shoulder; from there its rings open like a fan round a line in the armpit (Pv) down to the arm: long over the shoulder, short below. It lies on the smooth union of the shirt and the arm: hardly any filling on the shoulder, more in the armpit, where the cloth spans */
    { const NAr=LITE?16:26, i0=G.I.length, ids=[], AX=[sh[2],sh[1],sh[0]], ad=nrm3([el[2]-sh[2],el[1]-sh[1],el[0]-sh[0]]), Pv=[side*0.1280,1.2220,-0.0050], N0=[side*0.9777,-0.2100,0], dt=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
      const armR=(s,dv)=>{ const Fm=frame(s), dm=[dv[2],dv[1],dv[0]], ca=dot3(dm,Fm.fw), sa=dot3(dm,Fm.sd), cz=dot3(dm,Fm.t)/0.0445, q1=ca/a2(s), q0=sa/a1(s); return 1/Math.sqrt(q1*q1+q0*q0+cz*cz||1e-9)+a3(s)*ca; };   /* (how thick the arm in it is, that way; round at its top end) */
      const ARM=(a,y,f)=>{ const p=[a-AX[0],y-AX[1],f-AX[2]], s=Math.max(0,dt(p,ad)), q=[p[0]-ad[0]*s,p[1]-ad[1]*s,p[2]-ad[2]*s], l=Math.hypot(q[0],q[1],q[2])||1e-9; return l-armR(s,[q[0]/l,q[1]/l,q[2]/l])-lerp(0.0022,0.0040,sst(0.050,SLV,s)); };
      const rg=[[-0.06,-0.0052,0.03],[0,0.0009,0.10]]; for(const x of (LITE?[0.13,0.25,0.35,0.45,0.56,0.75,1]:[0.07,0.14,0.21,0.29,0.38,0.48,0.60,0.78,1])) rg.push([x,0,0.10+0.77*x]); rg.push([SLV,1,1]); const s0=dt([Pv[0]-AX[0],Pv[1]-AX[1],Pv[2]-AX[2]],N0)/dt(ad,N0);
      rg.forEach((R1,ri)=>{ const last=R1[1]===1, x=last?1:clamp(R1[0],0,1), t=last?ad:nrm3([lerp(N0[0],ad[0],x),lerp(N0[1],ad[1],x),lerp(N0[2],ad[2],x)]), s1=last?SLV:lerp(s0,0.078,x)-(ri?0:side<0?0.007:0.014), c=[AX[0]+ad[0]*s1,AX[1]+ad[1]*s1,AX[2]+ad[2]*s1], fw=nrm3([-t[0]*t[2],-t[1]*t[2],1-t[2]*t[2]]), sd=cross3(fw,t), id=[];
        const e=[Pv[0]-c[0],Pv[1]-c[1],Pv[2]-c[2]], dn=Math.hypot(e[0],e[1],e[2]), eu=[e[0]/dn,e[1]/dn,e[2]/dn], kf=sst(0,0.30,x), U1=(a,y,f)=>smin(SH0(a,y,f),ARM(a,y,f),0.0004+kf*(0.0080+(side<0?0.0050:0.0200)*sst(0.004,0.034,dt([a-AX[0],y-AX[1],f-AX[2]],eu))));
        for(let i=0;i<=NAr;i++){ const an=i/NAr*TAU, ca=Math.cos(an), sa=Math.sin(an)*side, dv=[fw[0]*ca+sd[0]*sa,fw[1]*ca+sd[1]*sa,fw[2]*ca+sd[2]*sa], F=ri<2?SH0:U1, down=dt(dv,eu), lim=ri<2?(down>0.05?Math.min(0.105,dn/down):0.105):hitIn(ARM,c[0],c[1],c[2],dv[0],dv[1],dv[2],0.090)+lerp(0.030,0.0030,sst(0,0.6,x)), r=hitIn(F,c[0],c[1],c[2],dv[0],dv[1],dv[2],lim);
          /* (it hangs loose behind the arm, below the raised one it sags; its hem is not a ruler line) */
          const lo=ri<2?0:sst(0.28,1,x)*(side<0?0.0066*sst(-0.05,0.85,-dv[2])+0.0015*Math.sin(2*an+0.6)+0.0010*Math.sin(3*an+2.1):0.0095*gs(an/TAU,0.60,0.14)+0.0013*Math.sin(3*an+1.0)), dn1=last?0.0022*Math.sin(2*an+1.1)+0.0013*Math.sin(3*an+0.3):0;
          const p=[c[0]+dv[0]*(r+lo)+ad[0]*dn1,c[1]+dv[1]*(r+lo)+ad[1]*dn1,c[2]+dv[2]*(r+lo)+ad[2]*dn1]; { const k=BEND(p[1],p[2])*(1-sst(0.05,0.45,x)); if(k>1e-5){ const d0=Math.min(0,F(p[0],p[1],p[2])); for(let z=0;z<3;z++) p[z]+=N0[z]*k; if(F(p[0],p[1],p[2])>d0) snap(F,p,d0); } }   /* (low down on the back the seam bends out to the arm) */
          grad(ri<2?clothD:F,p[0],p[1],p[2],g3); { const k=sst(0.05,0.60,dt(g3,dv)); for(let z=0;z<3;z++) g3[z]=lerp(dv[z],g3[z],k); const l=Math.hypot(g3[0],g3[1],g3[2])||1; g3[0]/=l; g3[1]/=l; g3[2]/=l; }
          let h=ri<2?R1[1]:0.0004; if(ri&&ri<6){ const d=onCloth(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],0.010); if(d>-0.5) h=Math.max(h,d+(ri<2?0.0012:0.0008)); } if(ri===1||ri===2) h-=0.0065*sst(0.68,0.80,down)*sst(0.05,0.30,-dv[2]) /* (low on the back the seam dives into the shirt in time: all rings end there in one line) */; for(let z=0;z<3;z++) p[z]+=g3[z]*h;
          const lf=(1+(side<0?0.25*sst(-0.15,0.60,down):1.45*sst(-0.34,0.42,down))*(ri?1:0.5))*(ri<2?1-0.24*sst(-0.85,0.05,down):1), wf=sst(0.05,0.60,dv[2]);   /* (its lower side gets the light her shirt and her arm throw back, the raised one's front their warmth; along the seam it sinks into the shirt) */
          const sp=last?SLV:s1+0.018*(1-x), wa=sst(-0.020,0.055,sp-0.012*(1-x))*(1-0.8*sst(0.30,0.70,down)*sst(0.10,0.55,-dv[2])*(1-sst(0.25,0.75,x))) /* (low on the back it stays with the shirt) */, tw=SW(p[0],p[1]).map(e=>[e[0],e[1]*(1-wa)]); tw.push([bU,wa]); const mg=[]; for(const e of tw){ const m=mg.find(x=>x[0]===e[0]); if(m) m[1]+=e[1]; else mg.push([e[0],e[1]]); }
          id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.sleeve,i/NAr,R1[2]),side<0?[lf,lf,lf]:[lf,lf*(1.002-0.010*(lf-1)-0.008*wf),lf*(1.005-0.042*(lf-1)-0.060*wf)],mg,SK.cloth,null,10)); } ids.push(id); });
      for(let k=0;k+1<ids.length;k++) for(let i=0;i<NAr;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]); const i1=G.I.length;
      { const lr=ids[ids.length-1], Fm=frame(SLV), rim=[], inr=[]; for(let i=0;i<=NAr;i++){ const q=pt(G,lr[i]), v=nrm3(sub3(q,Fm.c)), ra=armR(SLV-0.010,[v[2],v[1],v[0]])-0.0012; rim.push(G.v(q,Fm.t,UV(RC.sleeve,i/NAr,1),[0.60,0.57,0.53],W1(bU),SK.cloth,null,8)); inr.push(G.v([Fm.c[0]+v[0]*ra-Fm.t[0]*0.016,Fm.c[1]+v[1]*ra-Fm.t[1]*0.016,Fm.c[2]+v[2]*ra-Fm.t[2]*0.016],Fm.t,UV(RC.sleeve,i/NAr,1),[0.27,0.235,0.21],W1(bU),SK.cloth,null,8)); } for(let i=0;i<NAr;i++) G.quad(rim[i],inr[i],inr[i+1],rim[i+1]); }
      G.orient(i1); { let up=0; for(let k=i0;k<i1;k+=3){ const A=pt(G,G.I[k]), U=sub3(pt(G,G.I[k+1]),A), W=sub3(pt(G,G.I[k+2]),A), n=cross3(U,W), v=G.I[k]*3; up+=n[0]*G.N[v]+n[1]*G.N[v+1]+n[2]*G.N[v+2]; } if(up<0) for(let k=i0;k<i1;k+=3){ const w=G.I[k+1]; G.I[k+1]=G.I[k+2]; G.I[k+2]=w; } }   /* (the sleeve as a whole faces out: in the armpit its rings lie too close for single triangles to know) */
      G.cull(i0,G.I.length,(a,y,f)=>SH0(a,y,f)<(side<0?-0.0080:-0.0030)&&(side<0||(a-AX[0])*ad[0]+(y-AX[1])*ad[1]+(f-AX[2])*ad[2]<-0.004)); }   /* (the arm that lifts the microphone shows more of its sleeve) */
    /* THE HAND's own frame at the wrist: l along the hand, t to the thumb, p out of the palm */
    const Fw=frame(Ltot), lv=Fw.t, tv=Fw.fw, pv=Fw.sd;
    const H=(l,t,p)=>[wr[0]+lv[0]*l+tv[0]*t+pv[0]*p, wr[1]+lv[1]*l+tv[1]*t+pv[1]*p, wr[2]+lv[2]*l+tv[2]*t+pv[2]*p];
    const Hd=(l,t,p)=>[lv[0]*l+tv[0]*t+pv[0]*p, lv[1]*l+tv[1]*t+pv[1]*p, lv[2]*l+tv[2]*t+pv[2]*p];
    handFrames[side]={l:lv,t:tv,p:pv,w:wr,H:H};
    const grip=side>0;   /* the hand next to the rider holds the microphone, the other the cards */
    const i0=G.I.length, v0=G.n, tint=(v,k,q)=>{ G.C[v*3]*=k; G.C[v*3+1]*=k*lerp(1,0.86,q); G.C[v*3+2]*=k*lerp(1,0.80,q); };
    /* two rings of any number of points, laced together (ta, tb: where each point lies round the ring, rising) */
    const lace=(A,ta,B,tb)=>{ let i=0, j=0; while(i+1<A.length||j+1<B.length){ if(j+1>=B.length||(i+1<A.length&&ta[i+1]<=tb[j+1])){ G.tri(A[i],B[j],A[i+1]); i++; } else { G.tri(A[i],B[j],B[j+1]); j++; } } };
    /* THE ARM: how far its skin lies from the bones (mm) to the front (the elbow bends to there; the thumb's side at the wrist), to the palm's side, to the back, to the outer side: the round of the biceps with the soft flesh below it, the forearm, thickest on the thumb's side just under the elbow, the flat wrist */
    const AS=[[0.070,45.4,42.0,43.4,42.2],[0.106,46.4,42.6,44.6,42.8],[0.148,45.4,39.8,45.2,40.6],[0.186,42.6,37.0,42.4,38.6],[0.230,39.6,35.6,36.8,37.0],[0.345,40.0,34.8,31.6,34.8],[0.382,37.2,32.0,29.9,31.2],[0.420,31.8,27.2,28.0,26.2],[0.455,27.2,22.4,26.0,21.6],[0.486,26.2,19.4,25.6,19.4],[0.502,26.8,19.0,25.8,19.0],[0.516,27.5,19.0,25.8,19.0]], sF=curve(AS,1), sP=curve(AS,2), sB=curve(AS,3), sO=curve(AS,4);
    /* THE ELBOW is shaped bent, as she always holds it, and then taken back to the resting pose (so it looks right when the bones bend it): seen from the side its front, its middle and its back, each on the upper arm's bone (0) or the forearm's (1): how far along it from the joint, how far to the front; the half widths to the palm's side and outward; how much of each goes with the forearm.
       The row in the middle runs from the fold in the crook to the point of the elbow (which belongs to the forearm); the flesh on both sides of the fold bulges out */
    const [BB,TW,PL]=grip?[96,14,8]:[88,-4,1], cb=Math.cos(BB*D2R), sb=Math.sin(BB*D2R), h2=BB*D2R/2, EL=[[-4,-62,[0,72,39.4],[0,56,1.5],[0,40,-36.8],35.6,37.0,0,0,0],[-2,-35,[0,54,39.4],[0,32,1.0],[0,13,-33.8],35.2,36.6,0,0.04,0.10],[-1,-14,[0,46,37.0],[0,20,0],[1,-36.8,-10.5],32.0,34.4,0,0.16,0.88],[0,0,[2,39/Math.cos(h2)-8.5,0],[0,9,0.5],[1,-35.2,-24.0],30.5,33.4,0.5,0.44,1],[1,14,[1,46,37.4],[1,12,2.0],[1,-24,-31.4],33.8,35.6,1,0.80,1],[2,35,[1,55,39.8],[1,32,3.6],[1,10,-32.0],36.2,37.0,1,0.96,1],[4,62,[1,74,40.2],[1,57,4.6],[1,40,-32.2],35.6,35.8,1,1,1]];
    const xy=q=>q[0]===2?[q[1]*Math.cos(h2),q[1]*Math.sin(h2)]:q[0]?[q[1]*sb+q[2]*cb,-q[1]*cb+q[2]*sb]:[q[2],q[1]], EC=(()=>{ const R=EL.map(e=>[e[0],e[1]].concat(xy(e[2]),xy(e[3]),xy(e[4]),e.slice(5))), c=LITE?[]:R[0].slice(1).map((_,k)=>curve(R,k+1)); return g=>{ const r=R.find(e=>e[0]===g); return r?r.slice(1):c.map(f=>f(g)); }; })();
    const Fu=frame(0.15), Ff=frame(L1+0.12), cp=Math.cos(PL*D2R), sp=Math.sin(PL*D2R), fU=[0,1,2].map(m=>Fu.fw[m]*cp+Fu.sd[m]*sp), dU=[0,1,2].map(m=>Fu.sd[m]*cp-Fu.fw[m]*sp), bF3=[0,1,2].map(m=>fU[m]*sb+Fu.t[m]*cb), about=(v,k,a)=>{ const c=Math.cos(a), s=Math.sin(a), x=cross3(k,v), d=dot3(k,v)*(1-c); return [0,1,2].map(m=>v[m]*c+x[m]*s+k[m]*d); };
    const ax0=nrm3(cross3(Ff.t,bF3)), an0=Math.acos(clamp(dot3(Ff.t,bF3),-1,1)), RT=[[1,0,0],[0,1,0],[0,0,1]].map(e=>about(about(e,ax0,an0),bF3,TW*D2R)), bent=v=>[0,1,2].map(m=>RT[0][m]*v[0]+RT[1][m]*v[1]+RT[2][m]*v[2]);   /* (from the resting pose into the bend) */
    const unbend=(v,w)=>{ const [R0,R1,R2]=RT, q=1-w, a=R0[0]*w+q, b=R0[1]*w, c=R0[2]*w, d=R1[0]*w, e=R1[1]*w+q, f=R1[2]*w, g=R2[0]*w, h=R2[1]*w, i=R2[2]*w+q, A=e*i-f*h, B=f*g-d*i, C=d*h-e*g, D=a*A+b*B+c*C, [x,y,z]=v; return [(A*x+B*y+C*z)/D,((h*c-i*b)*x+(i*a-g*c)*y+(g*b-h*a)*z)/D,((b*f-c*e)*x+(c*d-a*f)*y+(a*e-b*d)*z)/D]; };   /* (back again, for a point that goes with the forearm by the share w) */
    const fF=[0,1,2].map(m=>fU[m]*cb-Fu.t[m]*sb), tw0=(()=>{ const q=unbend(fF,1); return Math.atan2(dot3(q,Ff.sd),dot3(q,Ff.fw)); })();
    const NR=LITE?12:18, um=[], rA=[], bE=[]; for(let i=0;i<=NR;i++) um.push(i/NR);
    /* one point of the arm's skin: its shade under the hem and in the crook, the card arm (right in the light) a little deeper */
    const av=(p,n,u,s,w,cr)=>{ const wH=0.5*sst(Ltot-0.032,Ltot+0.004,s), k=lerp(0.55,1,sst(SLV-0.002,SLV+0.018,s)), v=G.v(p,n,UV(RC.arm,u,(s-SLV+0.03)/(Ltot-SLV+0.03)),[k,k*lerp(0.93,1,k),k*lerp(0.90,1,k)],[[bU,1-w],[bF,w*(1-wH)],[bH,w*wH]],SK.skin,null,11); tint(v,1-cr,cr*1.6); if(grip&&w<0.35) tint(v,1+sst(SLV-0.03,SLV+0.03,s)*(1-w/0.35)*(0.62*gs(u,0.235,0.085)-0.46*gs(u,0.44,0.13)),0) /* (the light that reaches it was worked out with the arm hanging down: raised, its inner side is freer and its under side darker) */; if(!grip){ const q=sst(L1+0.004,L1+0.075,s); tint(v,1-0.06*q,0.26*q); } return v; };
    const straight=s=>{ const Fm=frame(s), id=[], X=[], low=s>L1; for(let i=0;i<=NR;i++){ const u=i/NR, an=u*TAU, ca=Math.cos(an), sa=Math.sin(an), r1=(ca>0?sF(s):sB(s))*0.001, r0=(sa>0?sP(s):sO(s))*0.001, wb=1+(0.0040*gs(u,0.565,0.075)*gs(s,Ltot-0.021,0.0115)-0.0012*gs(u,0.80,0.055)*gs(s,L1+0.062,0.040))/Math.hypot(r1*ca,r0*sa) /* (the round bone of the wrist on the little finger's side; a shallow valley between the two muscles of the forearm) */, q1=r1*ca*wb, q0=r0*sa*wb;
        const p=[0,1,2].map(m=>Fm.c[m]+Fm.fw[m]*q1+Fm.sd[m]*q0), n=nrm3([0,1,2].map(m=>Fm.fw[m]*ca/r1+Fm.sd[m]*sa/r0)), v=av(p,n,u,s,low?1:0,(grip&&s<L1?0.25:0.13)*gs(s,L1,0.085)*sst(0.10,0.9,ca)); id.push(v); X.push(low?bent(sub3(p,el)).map((x,m)=>x+el[m]):p); } rA.push(id); bE.push([X]); };
    const elbow=g=>{ const e=EC(g), s=L1+e[0]*0.001, id=[], X=[], W=[], ph=-tw0*sst(0.4,5.2,g); for(let i=0;i<=NR;i++){ const u=i/NR, a0=u*TAU, an=a0+ph, ca=Math.cos(an), sa=Math.sin(an), f=ca>0?ca:0, b=ca<0?-ca:0, nr=gs(g,0.1,1.9), bk=Math.pow(b,1+1.05*nr) /* (the skin drops away on both sides of the point) */, x=(e[3]+(e[1]-e[3])*f+(e[5]-e[3])*bk)*0.001, y=(e[4]+(e[2]-e[4])*f+(e[6]-e[4])*bk)*0.001, z=(sa>0?e[7]+2.2*gs(ca,-0.40,0.30)*gs(g,-0.4,1.0):e[8])*(1-0.30*nr*b*b)*sa*0.001;
        const d=[0,1,2].map(m=>fU[m]*x-Fu.t[m]*y+dU[m]*z), w=clamp(e[10]+(e[9]-e[10])*f*f+(e[11]-e[10])*b*b,0,1), q=unbend(d,w), cr=0.50*gs(g,0,0.85)*sst(-0.35,0.95,ca)+(grip&&s<L1?0.25:0.13)*gs(s,L1,0.085)*sst(0.10,0.9,ca); id.push(av([q[0]+el[0],q[1]+el[1],q[2]+el[2]],nrm3(unbend([0,1,2].map(m=>fU[m]*(x-e[3]*0.001)-Fu.t[m]*(y-e[4]*0.001)+dU[m]*z),w)),u,s,w,cr)); X.push([d[0]+el[0],d[1]+el[1],d[2]+el[2]]); W.push(w); } rA.push(id); bE.push([X,W]); };
    for(const s of (LITE?[0.074,0.122,0.170]:[0.074,0.100,0.130,0.160,0.190])) straight(s); for(const g of (LITE?[-4,-2,-1,0,1,2,4]:[-4,-2.6,-1.6,-0.8,0,0.8,1.6,2.6,4])) elbow(g); for(const s of (LITE?[0.382,0.422,0.460,0.4865,0.5015]:[0.368,0.392,0.420,0.448,0.472,0.489,0.502])) straight(s);
    const iA=G.I.length; for(let k=0;k+1<rA.length;k++) for(let i=0;i<NR;i++) G.quad(rA[k][i],rA[k+1][i],rA[k+1][i+1],rA[k][i+1]); const cut=[iA,G.I.length];
    /* THE HAND's joints (mm in its frame), worked out so that the fingers lie side by side and their pads press on what they hold: of each finger the knuckle, the middle joint, the end joint, the tip and the turn of the plane it bends in; of the thumb the root, the knuckle, the joint, the tip and the way across its nail */
    const FJ=grip?[[79.7,23.2,-0.4,107.2,8.3,21.1,96.2,14.2,40.6,80.8,22.6,49.2,28.5],[82.7,5.6,-0.3,96.5,-2.9,37.4,75.7,9.9,46.9,59.0,20.2,40.9,31.6],[78.9,-9.5,1.6,81.9,-11.6,39.6,62.8,2.1,48.0,49.8,11.5,35.9,35.8],[72.2,-22.1,6.3,70.9,-20.9,37.4,58.7,-10.3,47.1,46.5,0.4,41.4,41.2]]
      :[[79.8,23,0.6,117.5,27.6,1.7,138.9,30.3,10.2,155.7,32.3,19.9,-7],[83,7,0.2,123.9,8.4,-1.3,146.4,9.2,12.1,160.6,9.7,26.8,-2],[80,-8.8,1,118.1,-8.8,-2.3,138.3,-8.8,12.4,149.7,-8.8,28.8,0],[73.4,-23,3,104.4,-25.7,-1.2,118.2,-26.9,11.5,124.9,-27.5,27.5,5]];
    const TJ=grip?[19.5,22.5,9.0,55.2,34.9,32.5,69.3,28.8,56.8,83.7,10.6,61.8]:[19.5,22.5,9.0,51.0,48.5,25.5,79.5,49.8,27.6,101.4,43.2,24.6], TA=grip?[-0.783,-0.532,0.321]:[-0.20,-0.97,0.10], ZF=[1,1.02,0.96,0.86];
    const P3=(q,k)=>[q[k*3]*0.001,q[k*3+1]*0.001,q[k*3+2]*0.001], JF=FJ.map(q=>[[0.006,q[1]*0.00055,-0.004],P3(q,0),P3(q,1),P3(q,2),P3(q,3)]), JT=[0,1,2,3].map(k=>P3(TJ,k)), AF=FJ.map(q=>[Math.sin(q[12]*D2R),Math.cos(q[12]*D2R),0]);
    /* the handle (how thick it is along its way) and the bow of the cards (their top leans away from her eyes, the thumb pushes their middle out, two corners curl back): the skin gives way where it presses on them */
    const gc=[0.0640,0.0,0.0272], MT=0.733, ms=Math.sin(MT), mc=Math.cos(MT), rh=s=>0.01255+0.016*s, pq=(l,t)=>(l-0.100)*0.866-(t-0.035)*0.5, pc=(l,t)=>0.0164+0.045*(l-0.075)-0.10*(t-0.020)+pq(l,t)*pq(l,t)/0.52;
    const touch=(p,id)=>{ if(grip){ const a=p[0]-gc[0], s=a*ms+p[1]*mc, x=a*mc-p[1]*ms, z=p[2]-gc[2], r=Math.hypot(x,z), R=rh(s)+(id===-2?(LITE?0.0024:0.0008):id<0?0.0003:-0.0005); if(s<0.046&&r<R){ const q=R/(r||1e-9); p[0]=gc[0]+mc*x*q+ms*s; p[1]=mc*s-ms*x*q; p[2]=gc[2]+z*q; } } else if(p[0]>0.0615&&p[1]>-0.0440){ const c=pc(p[0],p[1]); if(id===4) p[2]=Math.max(p[2],c+0.0036); else p[2]=Math.min(p[2],c-0.0002); } return p; };
    /* a ring of skin round a bone: e = [bone, how far along it (0: at the joint, half way between both bones, the skin fuller), half width, to the back, to the pad, -, how far round the bend it looks] in mm */
    const bone=(Q,k)=>nrm3(sub3(Q[k+1],Q[k])), ring=(Q,ax,e,z,S)=>{ const k=e[0], dk=bone(Q,k), at0=e[1]===0&&k>0, d0=at0?bone(Q,k-1):dk, th=Math.acos(clamp(dot3(d0,dk),-1,1)), t=Math.tan(0.5*th), turn=q=>{ const d=nrm3([0,1,2].map(m=>d0[m]*Math.sin((1-q)*th+1e-4)+dk[m]*Math.sin(q*th+1e-4))), o=dot3(ax,d), a=nrm3([0,1,2].map(m=>ax[m]-d[m]*o)); return [d,a,cross3(a,d)]; };
      const F=turn(e[6]==null?0.5:e[6]), I=turn(0.5), c=[0,1,2].map(m=>lerp(Q[k][m],Q[k+1][m],e[1])), w=e[2]*z*0.001, hb=e[3]*z*0.001*(1+0.16*t), hp=e[4]*z*0.001*(1+0.30*t);
      return S.map(s=>{ const [d,a,up]=s[1]>0?F:I, x=s[0]*w, y=s[1]*(s[1]>0?hb:hp); return {p:[0,1,2].map(m=>c[m]+a[m]*x+up[m]*y),n:nrm3([0,1,2].map(m=>a[m]*s[0]+up[m]*s[1]+(e[1]>0.95?d[m]:0)))}; }); };
    /* what the hand is made of between the wrist and the knuckles: the four bones of its back, the pads before the fingers, the ball of the little finger, the ball of the thumb, the skin between thumb and first finger */
    const TM=u=>[0,1,2].map(m=>lerp(JT[0][m],JT[1][m],u)), HF=(l,t,p)=>{ let d=9; for(let i=0;i<4;i++){ const b=JF[i][1]; d=smin(d,sdC(l,t,p,0.004,b[1]*0.60,-0.0068,b[0],b[1],b[2],0.0112,0.0103),0.008); d=smin(d,sdC(l,t,p,0.030,b[1]*0.80,0.0042,b[0]-0.008,b[1],b[2]+0.0040,0.0092,0.0100),0.008); }
      d=smin(d,sdC(l,t,p,0.012,-0.0130,0.0068,0.052,-0.0225,0.0066,0.0116,0.0092),0.010); const a=JT[0], b=JT[1], c=TM(0.42), e=TM(0.82), g=JF[0][1]; d=smin(d,sdC(l,t,p,a[0],a[1]-0.0030,a[2],b[0],b[1],b[2],0.0100,0.0094),0.012); d=smin(d,sdS(l,t,p,c[0],c[1]-0.0050,c[2]-0.0010,0.0136),0.012); if(!grip) d=smin(d,sdC(l,t,p,0.030,0.0265,0.0070,0.060,0.0270,0.0035,0.0120,0.0095),0.012); return smin(d,grip?sdC(l,t,p,e[0],e[1],e[2],g[0]-0.010,g[1]+0.002,g[2]+0.002,0.0060,0.0070):sdC(l,t,p,e[0]-0.002,e[1],e[2],0.0575,0.0290,0.0040,0.0075,0.0065),0.010); };
    /* a finger's section (the first point under the pad, then over the thumb's side to the back): where two fingers touch they share their side points, so the skin is one from finger to finger */
    const nb=LITE?1:3, NF=2*nb+4, NC=8*nb+10, k0=(nb+1)/2, ip=(nb-1)/2, SH=LITE?[[0,-1],[1,-0.42],[1,0.42],[0,1],[-1,0.42],[-1,-0.42]]:[[0,-1],[0.62,-0.86],[1,-0.38],[1,0.38],[0.62,0.86],[0,1],[-0.62,0.86],[-1,0.38],[-1,-0.38],[-0.62,-0.86]];
    const share=R=>{ for(let i=0;i<3;i++) for(const [a,b] of [[ip+3+nb,ip+2],[ip+4+nb,ip+1]]){ const u=R[i][a], v=R[i+1][b]; for(let m=0;m<3;m++) u.p[m]=v.p[m]=(u.p[m]+v.p[m])/2; }
      const o=[R[0][ip+1]]; for(let i=0;i<4;i++){ for(let j=0;j<nb;j++) o.push(R[i][(ip-j+NF)%NF]); o.push(R[i][ip+4+nb]); } o.push(R[3][ip+3+nb]); for(let i=3;i>=0;i--){ for(let j=nb-1;j>=0;j--) o.push(R[i][ip+3+j]); o.push(R[i][ip+2]); } return o; };
    const UC=[0]; for(let i=0;i<4;i++){ for(let j=0;j<nb;j++) UC.push((1+2*i+(j-ip)/(ip+1))/18); UC.push((2+2*i)/18); } UC.push(0.5); for(let i=0;i<4;i++){ for(let j=0;j<nb;j++) UC.push((10+2*i+(j-ip)/(ip+1))/18); UC.push((11+2*i)/18); } UC.push(1);   /* (where each line down the hand lies in its picture) */
    const v1=G.n, LP=[], PT=[], PR=[RC.hand[0],RC.hand[1],256,64], FR=[RC.hand[0],RC.hand[1]+64,128,64], TR=[RC.hand[0]+128,RC.hand[1]+64,128,64], hv=(e,uv,id,k)=>{ const p=e.p, wh=0.5+0.5*sst(-0.004,0.046,p[0]); LP.push(p); PT.push([id,k]); return G.v(H(p[0],p[1],p[2]),Hd(e.n[0],e.n[1],e.n[2]),uv,ONE,[[bH,wh],[bF,1-wh]],SK.skin,null,11); };
    /* the palm and the back: rings from the wrist to the knuckles and on to where the fingers part */
    const SK1=SH.map(q=>Math.abs(q[0])===1?[q[0],q[1]>0?0.76:-0.84]:[q[0]*0.9,q[1]>0?Math.sqrt(q[1]):q[1]]), kn=[0,1,2,3].map(i=>ring(JF[i],AF[i],[1,0,8.9,grip?10.9:10.5,13.4],i===3?0.95:1,SK1.map(q=>(i===0&&q[0]===1)||(i===3&&q[0]===-1)?[q[0]*(grip&&i===3?0.98:1.08),q[1]*0.55]:q))), web=[0,1,2,3].map(i=>ring(JF[i],AF[i],[1,0.42,8.1,7.9,8.4],ZF[i],SH)), K=share(kn.map(o=>o.map(z=>{ touch(z.p,-1); return z; }))), W=share(web.map(o=>o.map(z=>{ touch(z.p,-1); return z; }))), rP=[], R0=[]; for(let c=0;c<NC;c++){ const an=(c+0.5)/NC*TAU, ca=Math.cos(an), sa=Math.sin(an); R0.push({p:[0.004,(ca>0?0.0276:0.0258)*ca,0.0190*sa],n:nrm3([0,ca/0.0262,sa/0.0190])}); }
    rP.push([0,R0]); for(const q of (LITE?[0.26,0.50,0.75]:[0.14,0.28,0.43,0.59,0.76,0.90])){ const o=[]; for(let c=0;c<NC;c++){ const a=R0[c].p, b=K[c].p, hc=NC/2, ed=c===0||c===hc-1||c===hc||c===NC-1, l=lerp(a[0],b[0],q), t=lerp(a[1],b[1],q)-(c>=k0&&c<hc?0.0105*Math.pow(Math.max(0,1-(c-k0)/(2.6*(nb+1))),1.2)*Math.pow(4*q*(1-q),0.7):0) /* (the ball of the thumb pushes the lines of the palm aside) */, p=lerp(a[2],b[2],q), t0=t*(ed?0.55:0.80), d=nrm3([0,t-t0,p-0.001*q]); let r=0.040; for(let k=0,h=1;k<24&&Math.abs(h)>1e-4;k++){ h=HF(l,t0+d[1]*r,0.001*q+d[2]*r); r=Math.max(0.002,r-h); } o.push({p:touch([l,t0+d[1]*r,0.001*q+d[2]*r],-2),n:d}); } rP.push([q*0.8,o]); } rP.push([0.80,K],[1,W]);
    const row=(o,f)=>{ const id=[]; for(let c=0;c<=NC;c++) id.push(hv(o[c%NC],f(c),-1,0)); return id; }, iP=rP.map(e=>row(e[1],c=>UV(PR,UC[c],e[0]))), hr=LITE?3:5;
    lace(rA[rA.length-1],um,row(R0,c=>UV(RC.arm,(c+0.5)/NC,1)),Array.from({length:NC+1},(_,c)=>(c+0.5)/NC)); cut.push(G.I.length);
    for(let k=0;k+1<iP.length;k++) for(let c=0;c<NC;c++) if(k>=hr||(c>=k0&&c<NC-1-k0)) G.quad(iP[k][c],iP[k+1][c],iP[k+1][c+1],iP[k][c+1]);
    /* the tube of a finger: its rings, its rounded tip; vm: where a bone's share lies in its picture, ys: where each point lies round it (the fingers of the fist, seen from all sides, have two points more on their back) */
    const SF=LITE&&grip?[[0,-1],[1,-0.42],[1,0.36],[0.66,0.80],[0,1],[-0.66,0.80],[-1,0.36],[-1,-0.42]]:SH, YF=n=>n===6?[0,1/6,1/3,0.5,2/3,5/6,1]:n===8?[0,1/6,0.322,0.412,0.5,0.588,0.678,5/6,1]:Array.from({length:n+1},(_,j)=>j/n), YT=n=>Array.from({length:n+1},(_,j)=>j/n);
    const tube5=(R,rc,vm,id,ys)=>{ let q=null, yq=null; R.forEach(([e,o],k)=>{ const y=ys(o.length), a=o.concat([o[0]]).map((z,j)=>hv(z,UV(rc,vm(e),y[j]),id,e[0]+e[1])); if(q&&q.length!==a.length) lace(q,yq,a,y); else if(q) for(let j=0;j<o.length;j++) { const A=[q[j],a[j],a[j+1],q[j+1]], f=(x,y)=>dist3(LP[A[x]-v1],LP[A[y]-v1])<1e-6; if(!f(0,1)) G.tri(A[0],A[1],f(2,3)?A[3]:A[2]); if(!f(2,3)) G.tri(A[0],A[2],A[3]); } q=a; yq=y; }); for(let j=1;j+1<q.length-1;j++) G.tri(q[0],q[j+1],q[j]); };
    /* (thicker at the joints, slimmer between them, a round tip) */
    const F5=[[1,0.60,7.8,7.4,7.9,0],[1,0.78,7.7,7.4,7.6,grip?0:1]].concat(grip?[[2,0,8.5,8.7,6.8,1,0.15],[2,0,8.5,8.7,6.8,1,0.85]]:[[2,0,8.5,8.7,6.8,1]],[[2,0.24,7.6,7.2,7.2,0],[2,0.50,7.2,6.6,7.4,grip?0:1],[3,0,7.5,7.0,6.2,1],[3,0.28,7.0,6.1,6.6,0],[3,0.55,6.8,5.5,6.9,1],[3,0.74,6.2,4.8,6.2,0],[3,0.88,5.1,3.6,4.9,1],[3,1,2.2,1.3,1.8,1]].map(e=>grip?[e[0],e[1],e[2]+0.25].concat(e.slice(3)):e)), vF=e=>e[0]===1?0.325*(e[1]-0.42)/0.58:e[0]===2?0.325+0.37*e[1]:0.695+0.305*e[1];
    for(let i=0;i<4;i++) cut.push(G.I.length), tube5([[[1,0.42],web[i]]].concat(F5.filter(e=>e[5]||!LITE).map(e=>[e,ring(JF[i],AF[i],e,ZF[i],SF).map(z=>{ touch(z.p,i); return z; })])),FR,vF,i,YF);
    /* the thumb: it grows out of the hand's side: the edge of the place left open there, a ring over its ball, then its own rings */
    { const NT=LITE?8:10, ST=[], lp=[], ME=2*k0+1; for(let i=0;i<NT;i++) ST.push([Math.sin(i/NT*TAU),-Math.cos(i/NT*TAU)]);
      const put=(r,c,t)=>lp.push([rP[r][1][(c+NC)%NC],(t+1)%1]); for(let j=0;j<=ME;j++) put(0,k0-j,lerp(0.375,0.625,j/ME)); for(let r=1;r<hr;r++) put(r,-1-k0,lerp(0.625,0.875,r/hr)); for(let j=0;j<=ME;j++) put(hr,j-1-k0,lerp(0.875,1.125,j/ME)); for(let r=hr-1;r>0;r--) put(r,k0,lerp(0.375,0.125,r/hr)); lp.sort((a,b)=>a[1]-b[1]);
      const Lp=t=>{ const n=lp.length; let j=0; while(j<n&&lp[j][1]<=t) j++; const a=lp[(j-1+n)%n], b=lp[j%n], ta=a[1]-(j===0?1:0), tb=b[1]+(j===n?1:0), u=(t-ta)/((tb-ta)||1); return [0,1,2].map(m=>lerp(a[0].p[m],b[0].p[m],u)); };
      const T5=[[1,0,9.3,8.6,9.4,1],[1,0.28,8.7,7.8,8.6,0],[1,0.55,8.4,7.3,8.2,1],[2,0,8.7,7.7,7.4,1,grip?0.18:0.5],[2,0,8.7,7.7,7.4,grip?1:0,0.82],[2,0.20,8.5,7.0,7.6,0],[2,0.48,8.3,6.2,8.0,1],[2,0.70,7.6,5.5,7.3,0],[2,0.87,6.2,4.1,5.6,1],[2,1,2.7,1.5,2.1,1]].filter(e=>e[5]||!LITE).map(e=>[e,ring(JT,TA,e,1,ST).map(z=>{ if(e[0]>1||e[1]>0.2) touch(z.p,4); return z; })]), M0=T5[0][1], vT=e=>e[0]===0?0.42*e[1]:e[0]===1?0.42+0.30*e[1]:0.72+0.28*e[1];
      const ball=[0.34,0.68].map(u=>[[0,u],M0.map((z,i)=>{ const L=Lp(i/NT), c=TM(0.25+0.6*u), m0=[0,1,2].map(m=>lerp(L[m],z.p[m],u)+(m===1?0.006*(1-u)*sst(0.04,0.16,i/NT)*sst(0.46,0.32,i/NT):0)), w0=sst(0.92,0.10,Math.cos(i/NT*TAU)), x=m0.map((v,m)=>c[m]+(v-c[m])*(grip?1.35:lerp(1.0,1.35,w0))), w=grip?w0:1; snap(HF,x); for(let m=0;m<3;m++) x[m]=lerp(m0[m],x[m],w); return {p:x,n:nrm3(sub3(x,c))}; })]);   /* (over the ball the skin lies on the flesh; toward the first finger it is a free fold) */
      const e0=lp.concat([[lp[0][0],lp[0][1]+1]]), A=e0.map(e=>hv(e[0],UV(TR,0,Math.min(1,e[1])),-2,e[1])), n0=G.n; cut.push(G.I.length); tube5(ball.concat(T5),TR,vT,4,YT); cut.push(G.I.length); lace(A,e0.map(e=>e[1]),Array.from({length:NT+1},(_,i)=>n0+i),Array.from({length:NT+1},(_,i)=>i/NT)); }
    /* (each piece is woven in one direction: all its triangles turn the way most of them should; over the point of the elbow the skin lies folded in the resting pose, between the fingers it is steep) */
    const AI=G.I.slice(iA); cut.push(G.I.length); G.orient(i0); for(let c=0;c+1<cut.length;c++){ let n=0; for(let k=cut[c];k<cut[c+1];k+=3) n+=G.I[k+1]===AI[k+1-iA]?1:-1; for(let k=cut[c];k<cut[c+1];k+=3){ G.I[k+1]=AI[k-iA+(n>0?1:2)]; G.I[k+2]=AI[k-iA+(n>0?2:1)]; } } G.smooth(v0,i0);
    /* (which way the elbow's skin looks is worked out in the bend and taken back like its points) */
    for(let k=1;k+1<rA.length;k++) if(bE[k][1]){ const X=bE[k][0], c=[0,0,0]; for(let i=0;i<NR;i++) for(let m=0;m<3;m++) c[m]+=X[i][m]/NR; for(let i=0;i<=NR;i++){ let n=cross3(sub3(bE[k+1][0][i],bE[k-1][0][i]),sub3(X[(i+1)%NR],X[(i+NR-1)%NR])); if(dot3(n,sub3(X[i],c))<0) n=[-n[0],-n[1],-n[2]]; n=nrm3(unbend(n,bE[k][1][i])); const v=rA[k][i]*3; G.N[v]=n[0]; G.N[v+1]=n[1]; G.N[v+2]=n[2]; } }
    /* the shade the parts of the hand lay on each other (the skin's own look into its neighbourhood: 4 and 15 mm out), a little redder where it is dark: between the fingers, under the thumb, along what she holds */
    { const cp=[]; for(let i=0;i<4;i++) for(let k=1;k<4;k++){ const r=[0,8.0,7.3,6.7][k]*ZF[i]*0.001, r2=[0,7.6,6.9,5.4][k]*ZF[i]*0.001; cp.push([JF[i][k],JF[i][k+1],r,r2,i,k]); } cp.push([JT[1],JT[2],0.0090,0.0082,4,1],[JT[2],JT[3],0.0080,0.0062,4,2]); for(const c of cp){ for(let m=0;m<3;m++) c.push((c[0][m]+c[1][m])/2); c.push(Math.pow(dist3(c[0],c[1])/2+c[2]+0.020,2)); }   /* (their middles and how far away they still count) */
      const near=(x,y,z,id,k,c)=>{ let d=0.02; for(const c of cp) if(c[4]!==id&&!(id<0&&c[5]===1)&&(x-c[6])*(x-c[6])+(y-c[7])*(y-c[7])+(z-c[8])*(z-c[8])<c[9]) d=Math.min(d,sdC(x,y,z,c[0][0],c[0][1],c[0][2],c[1][0],c[1][1],c[1][2],c[2],c[3])); if((id===4?k>=1.2:id>=0&&k>=1.9)&&x<0.118&&c<0.5) d=Math.min(d,HF(x,y,z)); if(grip){ const a=x-gc[0], s=a*ms+y*mc; if(s>-0.093) d=Math.min(d,Math.hypot(a*mc-y*ms,z-gc[2])-rh(s)); } else if(x>0.0615&&y>-0.0440) d=Math.min(d,Math.abs(z-pc(x,y)-(id===4?0.0034:0))); return d; };
      for(let v=v1;v<G.n;v++){ const p=LP[v-v1], n=[G.N[v*3],G.N[v*3+1],G.N[v*3+2]], a=dot3(n,lv), b=dot3(n,tv), c=dot3(n,pv), [i2,k]=PT[v-v1], id=i2>=0&&i2<4&&k<1.45?-1:i2; let o=0; if(id>=0||c>-0.55) for(const [h,w] of [[0.015,0.44],[0.004,0.56]]){ const q=1-near(p[0]+a*h,p[1]+b*h,p[2]+c*h,id,k,c)/h; if(q>0) o+=w*Math.min(1,q); else if(grip||p[0]>0.080&&p[1]>-0.005) break; } if(!grip&&id>=0&&id<4&&k<1.9) o=Math.min(o,0.55);   /* (nothing within 15 mm: nothing nearer either) */ if(grip&&(id<0||id===4&&k<1||id===0&&k<1.9)) o=Math.max(o,0.85*gs(Math.hypot(p[0]-0.070,p[1]-0.026,p[2]-0.017),0,0.022)*sst(-0.010,0.003,p[2]),0.95*gs(Math.hypot(p[0]-0.068,p[1]-0.034,p[2]-0.004),0,0.020)*sst(-0.014,-0.002,p[2]),id===-2?0.80*Math.max(sst(0.80,0.88,k),sst(0.10,0.04,k)):id===4?1.2*gs(Math.hypot(p[0]-0.064,p[1]-0.030,p[2]-0.008),0,0.014)*sst(0.055,0.061,p[0]):0); /* (deep in the fist) */ tint(v,(grip?1:0.94)*(1-0.72*sst(0.05,0.95,o)),grip?0.9*o:Math.max(0.26,0.9*o)); }
      for(let v=v0;v<G.n;v++){ G.C[v*3]*=0.93; G.C[v*3+1]*=0.875; G.C[v*3+2]*=0.85; } }   /* (they lie more in the light than the face: a little deeper, so that both look the same; the arm with the cards, right in it, a little more) */
    if(grip){ /* THE MICROPHONE across the fist: a slim handle, the flag, the round grille; its grip point is the stage's "hand" */
      const Mp=(x,s,z)=>H(gc[0]+mc*x+ms*s,gc[1]-ms*x+mc*s,gc[2]+z), Mn=(x,s,z)=>Hd(mc*x+ms*s,-ms*x+mc*s,z), k0=G.I.length, NRm=LITE?9:18, DK=[0.20,0.20,0.21], SL=i=>{ const k=0.019+0.095*Math.pow(Math.max(0,Math.cos(3*(i/NRm*TAU-0.35))),3); return [k,k,k*1.08]; };   /* (satin black metal: three soft lights along it) */
      const tube=rows=>{ let p=null; for(const [tt,rr] of rows){ const id=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU, ca=Math.cos(an), sa=Math.sin(an); id.push(G.v(Mp(ca*rr,tt,sa*rr),Mn(ca,0,sa),UV(RC.white,0.5,0.5),SL(i),W1(bH),SK.plastic,null,12)); } if(p) for(let i=0;i<NRm;i++) G.quad(p[i],id[i],id[i+1],p[i+1]); p=id; } return p; };
      tube([[-0.093,0.0095],[-0.090,rh(-0.090)],[0.045,rh(0.045)]]); tube([[0.045,rh(0.045)],[0.058,0.0172]]); tube([[0.099,0.0178],[0.110,0.0200]]);
      { const bc=G.v(Mp(0,-0.094,0),Mn(0,-1,0),UV(RC.dark,0.5,0.5),DK,W1(bH),SK.plastic,null,12), rg=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU; rg.push(G.v(Mp(Math.cos(an)*0.0095,-0.093,Math.sin(an)*0.0095),Mn(0,-1,0),UV(RC.dark,0.5,0.5),DK,W1(bH),SK.plastic,null,12)); } for(let i=0;i<NRm;i++) G.tri(rg[i+1],bc,rg[i]); }
      /* its flag: a square sleeve with softened edges, the same picture on all four sides */
      { const HWf=0.0262, CHf=0.0050, T0f=0.0570, T1f=0.1000, fa=[]; for(let f=0;f<4;f++){ const an=f*PI/2, c=Math.round(Math.cos(an)), d=Math.round(Math.sin(an)), id=[]; for(const e of [-1,1]) for(const tt of [T0f,T1f]) id.push(G.v(Mp(c*HWf-d*(HWf-CHf)*e,tt,d*HWf+c*(HWf-CHf)*e),Mn(c,0,d),UV(RC.mic,e<0?0.54:0.96,tt===T0f?0.02:0.98),ONE,W1(bH),SK.plastic,null,12)); G.quad(id[0],id[2],id[3],id[1]); fa.push(id); }
        for(let f=0;f<4;f++){ const A1=fa[f], B1=fa[(f+1)%4]; G.quad(A1[2],B1[0],B1[1],A1[3]); }
        for(const e of [0,1]){ const tt=e?T1f:T0f, c0=G.v(Mp(0,tt,0),Mn(0,e?1:-1,0),UV(RC.white,0.5,0.5),[0.80,0.80,0.82],W1(bH),SK.plastic,null,12), L=[]; for(let f=0;f<4;f++) for(const w of [0,2]) L.push(G.v(pt(G,fa[f][w+e]),Mn(0,e?1:-1,0),UV(RC.white,0.5,0.5),[0.80,0.80,0.82],W1(bH),SK.plastic,null,12)); for(let i=0;i<8;i++) G.tri(L[i],c0,L[(i+1)%8]); } }
      const gcz=0.1285, RG=0.0250, NG=LITE?6:12, gid=[];
      for(let j=0;j<=NG;j++){ const th=j/NG*PI, id=[]; for(let i=0;i<=NRm;i++){ const an=i/NRm*TAU, sy=Math.cos(th), sr=Math.sin(th); id.push(G.v(Mp(Math.cos(an)*sr*RG,gcz+sy*RG*1.05,Math.sin(an)*sr*RG),Mn(Math.cos(an)*sr,sy,Math.sin(an)*sr),UV(RC.mic,0.03+0.44*i/NRm,0.05+0.9*j/NG),ONE,W1(bH),SK.cloth,null,12)); } gid.push(id); }
      for(let j=0;j<NG;j++) for(let i=0;i<NRm;i++){ if(j>0) G.tri(gid[j][i],gid[j+1][i],gid[j][i+1]); if(j<NG-1) G.tri(gid[j][i+1],gid[j+1][i],gid[j+1][i+1]); }
      G.orient(k0); handFrames.mic={gc:gc,head:[gc[0]+ms*gcz,gc[1]+mc*gcz,gc[2]]};
    } else { /* THE CUE CARDS: three, unevenly fanned, bowed as one sheet, between the fingers on their back and the thumb on the side she reads (only the last one shows that side; their thin edges are too fine for the simple picture) */
      const k0=G.I.length, NS=LITE?4:7, MS=LITE?2:4, CL=0.1155, CT=0.0300, BL=0.0550, BT=0.0700, X0=[0.103,0.032], FA=[[-0.120,0,0],[-0.040,-0.0030,0.0035],[-0.172,0.0030,-0.0020]];
      const spot=(l,t,c)=>{ const [a,dl,dt]=FA[c], co=Math.cos(a), si=Math.sin(a), x=l-X0[0], y=t-X0[1]; return [X0[0]+x*co-y*si+dl,X0[1]+x*si+y*co+dt]; }, own=(l,t)=>{ const [a,dl,dt]=FA[0], co=Math.cos(a), si=Math.sin(a), x=l-X0[0]-dl, y=t-X0[1]-dt; return [X0[0]+x*co+y*si,X0[1]-x*si+y*co]; };
      for(let c=0;c<3;c++){ const cv=(u,w,fr,n)=>{ const q=spot(CL+(2*u-1)*BL,CT+(2*w-1)*BT,c), e=pq(q[0],q[1])/0.26, m=nrm3([-(0.045+0.866*e)*fr,(0.10+0.5*e)*fr,fr]); return G.v(H(q[0],q[1],pc(q[0],q[1])+0.0002+0.0012*c+(fr>0?0.0008:0)),n?Hd(n[0],n[1],0):Hd(m[0],m[1],m[2]),n?UV(RC.white,0.5,0.5):UV(RC.cards,w,fr>0?1-u/3:u/1.5),n?[0.86,0.86,0.86]:ONE,W1(bH),SK.paper,null,13); };
        for(const fr of (c<2?[-1]:[-1,1])){ const id=[]; for(let i=0;i<=NS;i++) for(let j=0;j<=MS;j++) id.push(cv(i/NS,j/MS,fr)); for(let i=0;i<NS;i++) for(let j=0;j<MS;j++){ const a=i*(MS+1)+j; G.quad(id[a],id[a+MS+1],id[a+MS+2],id[a+1]); } }
        if(!LITE){ for(const w of [0,1]){ let p=null; for(let i=0;i<=NS;i++){ const n=[0,w?1:-1], id=[cv(i/NS,w,-1,n),cv(i/NS,w,1,n)]; if(p) G.quad(p[0],id[0],id[1],p[1]); p=id; } } for(const u of [0,1]){ let p=null; for(let j=0;j<=MS;j++){ const n=[u?1:-1,0], id=[cv(u,j/MS,-1,n),cv(u,j/MS,1,n)]; if(p) G.quad(p[0],id[0],id[1],p[1]); p=id; } } } }
      G.orient(k0); /* (where the bones of each finger lie over the first card and how high: the painter lays their shade there) */ for(let i=0;i<4;i++) cardSh.push([1,2,3,4].map(k=>{ const j=JF[i][k], q=own(j[0],j[1]); return [(q[1]-CT+BT)/(2*BT),(q[0]-CL+BL)/(3*BL),(pc(j[0],j[1])-j[2])*1000]; })); } }
  await step("arms");

  /* ===== THE PASS on its cord: over the shoulders under the hair, down to a card that hangs free in front ===== */
  const strapPts=[];
  { const TS=(a,y,f)=>Math.min(SH0(a,y,f),SKN(a,y,f)), i0=G.I.length, PB=1.128, PF=0.1310;   /* (the card hangs plumb a little in front of the bust: 12.9 cm in front of her middle since the bust is a slim woman's) */
    for(const side of [-1,1]){ /* its way: round the neck on the shirt, a finger's breadth outside the neckline, then down over the bust to the clip; even steps */
      const nk=[180,157,134,111,90,71,53].map(g=>{ const th=g*D2R, R=neckR(th)+0.0105-0.0042*gs(g,180,13); return [Math.sin(th)*R,topY(SH0,Math.sin(th)*R,-0.030+Math.cos(th)*R),-0.030+Math.cos(th)*R]; }), way=nk.concat([[0.0575,1.300,0.060],[0.0420,1.255,0.096],[0.0240,1.205,0.125],[0.0090,1.165,PF],[0.0020,PB+0.006,PF]]).map(p=>[p[0]*side,p[1],p[2]]), N=LITE?26:36, fine=[], ps=[], ids=[], cum=[0];
      for(let i=0;i+1<way.length;i++) for(let q=0;q<6;q++){ const u=q/6, a=i?way[i-1]:[-way[1][0],way[1][1],way[1][2]], b=way[i], c=way[i+1], d=way[Math.min(way.length-1,i+2)], p=[0,1,2].map(z=>0.5*(2*b[z]+(c[z]-a[z])*u+(2*a[z]-5*b[z]+4*c[z]-d[z])*u*u+(3*b[z]-a[z]-3*c[z]+d[z])*u*u*u)), free=p[1]<1.200;
        for(let z=0;z<4;z++){ const g=TS(p[0],p[1],p[2])-0.0024; if(g<0||(!free&&g>0.0002)){ grad(TS,p[0],p[1],p[2],g3); p[0]-=g3[0]*g; p[1]-=g3[1]*g; p[2]-=g3[2]*g; } } fine.push(p); } fine.push(way[way.length-1]);
      for(let i=1;i<fine.length;i++) cum.push(cum[i-1]+dist3(fine[i],fine[i-1])); { let j=0; for(let k=0;k<=2*N;k++){ const tg=cum[cum.length-1]*k/(2*N); while(j<cum.length-2&&cum[j+1]<tg) j++; const u=clamp((tg-cum[j])/((cum[j+1]-cum[j])||1e-9),0,1); ps.push([0,1,2].map(z=>lerp(fine[j][z],fine[j+1][z],u))); } }
      strapPts.push(ps.map(p=>p.slice()));
      /* (lifted off the cloth as it is made: flat pieces; looked at twice as often as the cord has rows) */
      const fr=ps.map((p,k)=>{ const t=k?nrm3(sub3(ps[Math.min(2*N,k+1)],ps[k-1])):[side,0,0]; grad(TS,p[0],p[1],p[2],g3); const n=p[1]<1.185?[0,0,1]:nrm3(g3), sd=nrm3(cross3(t,n)); let up=0; if(p[1]>1.185){ for(const e of [-1,0,1]) up=Math.max(up,onCloth(M(p[0]+sd[0]*0.006*e,p[1]+sd[1]*0.006*e,p[2]+sd[2]*0.006*e),[n[2],n[1],n[0]],0.012)); } return [n,sd,up]; });
      for(let k=0;k<=N;k++){ const p=ps[2*k], [n,sd]=fr[2*k], up=Math.max(fr[Math.max(0,2*k-1)][2],fr[2*k][2],fr[Math.min(2*N,2*k+1)][2])+(p[1]>1.185?0.0014:0), w=0.0060, wp=sst(1.23,1.16,p[1]), nM=[n[2],n[1],n[0]], id=[];
        for(const e of [-1,1]) id.push(G.v(M(p[0]+sd[0]*w*e+n[0]*up,p[1]+sd[1]*w*e+n[1]*up,p[2]+sd[2]*w*e+n[2]*up),nM,UV(RC.strap,k/N,0.5+0.45*e),ONE,torsoW(p[0],p[1]).map(q=>[q[0],q[1]*(1-wp)]).concat([[B.pass,wp]]),SK.cloth,null,20)); ids.push(id); }
      for(let k=0;k<N;k++) G.quad(ids[k][0],ids[k+1][0],ids[k+1][1],ids[k][1]); }
    const cw=0.0330, ch=0.092, base=G.n; for(const fr of [1,-1]) for(const e of [[-cw,PB],[-cw,PB-ch],[cw,PB-ch],[cw,PB]]) G.v(M(e[0],e[1],PF+0.0004+fr*0.0009),[fr,0,0],UV(RC.pass,e[0]>0?1:0,(PB-e[1])/ch),ONE,W1(B.pass),SK.plastic,null,20);
    G.quad(base,base+1,base+2,base+3); G.quad(base+4,base+7,base+6,base+5);
    const cl=G.n; for(const e of [[-0.006,PB+0.012],[-0.006,PB-0.004],[0.006,PB-0.004],[0.006,PB+0.012]]) G.v(M(e[0],e[1],PF+0.0026),[1,0,0],UV(RC.white,0.5,0.5),[0.40,0.40,0.42],W1(B.pass),SK.metal,null,20); G.quad(cl,cl+1,cl+2,cl+3);
    G.orient(i0); }

  /* ===== THE YOGA PANTS: the seat and two legs, one skin: the seat's last ring and a bridge from front to back between the legs are the first ring of each leg; THE ANKLE BOOTS ===== */
  const YSEAT=0.792, NPS=LITE?30:46; let seatEnd=null;
  /* (how much a point of the pants goes with its thigh: between the legs the cloth spans from one to the other, further down each leg has its own) */
  const thW=(x,y)=>{ const s0=sst(0.93,0.79,y)*sst(0.004,0.070,Math.abs(x))*0.80; return lerp(s0,1,sst(YSEAT,0.732,y)); };
  { const ys=spread(YBAND,YSEAT,LITE?11:17,y=>1+0.9*gs(y,0.80,0.03)+0.5*gs(y,0.87,0.04)), NP=NPS, i0=G.I.length, ids=[]; for(const y of ys){ const id=[]; for(let i=0;i<=NP;i++){ const th=-PI+TAU*i/NP, dx=i%(NP/2)?Math.sin(th):0, dz=Math.cos(th), t=hitOut(pantsD,0,y,-0.006,dx,0,dz,0.21), p=[dx*t,y,-0.006+dz*t], ins=0.0052*sst(HEMY-0.010,HEMY+0.006,y); grad(pantsD,p[0],p[1],p[2],g3); p[0]-=g3[0]*ins; p[2]-=g3[2]*ins;
        const wt=thW(p[0],y), wu=sst(0.915,0.940,y); id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.pants,i/NP*0.5,(YBAND-y)/(YBAND-0.786)),ONE,[[B.hips,(1-wt)*(1-wu)],[p[0]<0?B.thighL:B.thighR,wt*(1-wu)]].concat(wu>0?torsoW(p[0],y).map(e=>[e[0],e[1]*wu]):[]),SK.yoga,null,14)); } ids.push(id); }
    for(let r=0;r+1<ids.length;r++) for(let i=0;i<NP;i++) G.quad(ids[r][i],ids[r+1][i],ids[r+1][i+1],ids[r][i+1]); G.orient(i0); seatEnd=ids[ids.length-1]; }
  /* (two edges laced together, the smallest sum of squared stitches) */
  const laceUp=(A1,B1)=>{ const n=A1.length-1, m=B1.length-1, P1=A1.map(i=>pt(G,i)), Q1=B1.map(i=>pt(G,i)), w=(x,y)=>dist3(P1[x],Q1[y])**2, T=new Float64Array((n+1)*(m+1)); for(let x=0;x<=n;x++) for(let y=0;y<=m;y++){ const k=x*(m+1)+y; T[k]=w(x,y)+(x||y?Math.min(x?T[k-m-1]:1e9,y?T[k-1]:1e9):0); }
    let i=n, j=m; while(i>0||j>0){ const k=i*(m+1)+j; if(j===0||(i>0&&T[k-m-1]<=T[k-1])){ G.tri(A1[i-1],B1[j],A1[i]); i--; } else { G.tri(A1[i],B1[j-1],B1[j]); j--; } } };
  let bootMap=null;
  for(const side of [-1,1]){ const bT=side<0?B.thighL:B.thighR, bS=side<0?B.shinL:B.shinR, bFt=side<0?B.footL:B.footR, an=J(bFt);
    const LF=(a,y,f)=>{ const x=a*side; return Math.max(sideD(x,y,f)-0.0010,0.0010-x); }, NL=LITE?10:20, ys=spread(0.768,0.166,LITE?10:20,y=>1+0.8*gs(y,0.47,0.06)+0.5*gs(y,0.34,0.08)+0.6*gs(y,0.75,0.04)).concat([0.147,0.128]), i0=G.I.length, ids=[], czz=y=>lerp(-0.008,0.004,sst(0.20,0.50,y));
    ys.forEach((y,r)=>{ const c=[LEGX(y)*side,czz(y)], id=[], wS=sst(0.530,0.415,y); for(let i=0;i<=NL;i++){ const th=i/NL*TAU, dx=Math.sin(th), dz=Math.cos(th), t=hitOut(LF,c[0],y,c[1],dx,0,dz,0.17)-(y<0.130?0.0085:y<0.150?0.0050:0), p=[c[0]+dx*t,y,c[1]+dz*t]; grad(LF,p[0],p[1],p[2],g3);
        const h0=1-thW(p[0],y); id.push(G.v(M(p[0],p[1],p[2]),[g3[2],g3[1],g3[0]],UV(RC.pants,0.5+(side<0?0:0.25)+0.25*i/NL,(0.84-y)/0.75),ONE,[[bT,(1-wS)*(1-h0)],[bS,wS],[B.hips,(1-wS)*h0]],SK.yoga,null,15)); } ids.push(id); });
    for(let k=0;k+1<ids.length;k++) for(let i=0;i<NL;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
    { /* the first ring: half of the seat's last one and the bridge */ const F=NPS/2, half=[], br=[], pf=pt(G,seatEnd[F]), pb=pt(G,seatEnd[0]), NBr=LITE?3:5; for(let i=0;i<=F;i++) half.push(seatEnd[side<0?F-i:F+i]); for(let k=1;k<NBr;k++){ const u=k/NBr; br.push([0,YSEAT-0.0035*Math.sin(PI*u),lerp(pf[0],pb[0],u)]); }
      const uvL=(x,y,z)=>{ let t=Math.atan2(x-LEGX(y)*side,z-czz(y))/TAU; if(t<0) t+=1; return t; }, own=(v,end)=>{ const q=v*3, p=pt(G,v), id=G.v([G.P[q],G.P[q+1],G.P[q+2]],[G.N[q],G.N[q+1],G.N[q+2]],UV(RC.pants,0.5+(side<0?0:0.25)+0.25*(end!=null?end:uvL(p[2],p[1],p[0])),(0.84-p[1])/0.75),ONE,[[B.hips,1-thW(p[2],p[1])],[bT,thW(p[2],p[1])]],SK.yoga,null,15); return id; };
      const bv=br.map(p=>G.v(M(p[0],p[1],p[2]),[0,-1,0],UV(RC.pants,0.5+(side<0?0:0.25)+0.25*uvL(p[0]-0.002*side,p[1],p[2]),(0.84-p[1])/0.75),ONE,[[B.hips,1]],SK.yoga,null,15));
      /* (in the order of the angle round the leg, beginning at the front of the thigh like its other rings) */
      const R1=half.map(v=>{ const p=pt(G,v); return [uvL(p[2],p[1],p[0]),v,true]; }).concat(br.map((p,k)=>[uvL(p[0]-0.002*side,p[1],p[2]),bv[k],false])).sort((p,q)=>p[0]-q[0]); if(1-R1[R1.length-1][0]<R1[0][0]) R1.unshift(R1.pop());
      const R0=R1.map((e,i)=>e[2]?own(e[1],i?null:0):e[1]); R0.push(own(R1[0][1],1)); laceUp(R0,ids[0]); }
    G.orient(i0);
    /* THE ANKLE BOOT: a sole, a low heel, the foot, a short shaft, melted into one; rings round a line that comes down the ankle and bends forward to the toe */
    const yaw=side*7*D2R, cy=Math.cos(yaw), sy=Math.sin(yaw), BF=(a,y,f)=>{ /* its frame: x across, y up, z toward the toe */ let d=sdE(a,y,f, 0,0.0095,0.078, 0.0425,0.0165,0.0780); d=smin(d, sdE(a,y,f, 0,0.012,-0.026, 0.0315,0.0190,0.0400), 0.016);
        d=smin(d, sdE(a,y,f, 0,0.029,0.072, 0.0375,0.0270,0.0820), 0.014); d=smin(d, sdC(a,y,f, 0,0.060,0.018, 0,0.029,0.110, 0.0330,0.0250), 0.018); d=smin(d, sdE(a,y,f, 0,0.044,-0.030, 0.0310,0.0440,0.0360), 0.016); d=smin(d, sdE(a,y,f, 0,0.066,0.016, 0.0320,0.0420,0.0440), 0.020); d=smin(d, sdC(a/0.93,y,f, 0,0.070,-0.0075, 0,0.160,-0.0085, 0.0410,0.0432), 0.020); return smax(smax(d,y-0.146,0.004),0.0005-y,0.004); };
    const toM=(a,y,f)=>[an[0]+0.004+f*cy-a*sy,y,an[2]+f*sy+a*cy], NBa=LITE?9:16, BR=(LITE?[[-0.0085,0.1435,0],[-0.0075,0.106,5],[-0.003,0.074,26],[0.003,0.058,52],[0.018,0.046,76],[0.060,0.035,87],[0.100,0.028,89],[0.130,0.023,90],[0.147,0.020,90]]:[[-0.0085,0.1438,0],[-0.0082,0.124,1],[-0.0074,0.105,4],[-0.006,0.089,12],[-0.003,0.074,26],[0.001,0.063,42],[0.007,0.054,57],[0.018,0.047,72],[0.038,0.040,83],[0.064,0.035,87],[0.090,0.030,88],[0.114,0.026,90],[0.134,0.022,90],[0.146,0.020,90],[0.1525,0.019,90]]), j0=G.I.length, bids=[], bgr=[], bSl=[0]; for(let k=1;k<BR.length;k++) bSl.push(bSl[k-1]+Math.hypot(BR[k][0]-BR[k-1][0],BR[k][1]-BR[k-1][1])); const bLen=bSl[bSl.length-1]+0.020;
    for(let kb=0;kb<BR.length;kb++){ const R1=BR[kb], A1=R1[2]*D2R, n1=[-Math.cos(A1),-Math.sin(A1)], id=[], gr=[]; bgr.push(gr); for(let i=0;i<=NBa;i++){ const th=i/NBa*TAU, ca=Math.cos(th), sa=Math.sin(th), d=[sa,n1[1]*ca,n1[0]*ca], q=hitIn(BF,0,R1[1],R1[0],d[0],d[1],d[2],0.12), p=[d[0]*q,R1[1]+d[1]*q,R1[0]+d[2]*q]; grad(BF,p[0],p[1],p[2],g3); gr.push([Math.abs(p[0]),p[1],p[2]]);
        const ws=sst(0.070,0.120,p[1])*0.80; id.push(G.v(toM(p[0],p[1],p[2]),[g3[2]*cy-g3[0]*sy,g3[1],g3[2]*sy+g3[0]*cy],UV(RC.boot,bSl[kb]/bLen,th<=PI?th/PI:2-th/PI),ONE,[[bFt,1-ws],[bS,ws]],p[1]<0.014?SK.cloth:SK.leather,null,16)); } bids.push(id); }
    for(let k=0;k+1<bids.length;k++) for(let i=0;i<NBa;i++) G.quad(bids[k][i],bids[k+1][i],bids[k+1][i+1],bids[k][i+1]);
    { const lr=bids[bids.length-1], z1=hitIn(BF,0,0.018,0.140,0,0,1,0.05), tp=G.v(toM(0,0.018,0.140+z1),[cy,0,sy],UV(RC.boot,1,0.5),ONE,W1(bFt),SK.leather,null,16); bootMap={g:bgr,s:bSl.map(x=>x/bLen),n:NBa,tip:[0,0.018,0.140+z1]}; for(let i=0;i<NBa;i++) G.tri(lr[i],tp,lr[i+1]); }
    G.orient(j0); }
  await step("legs");

  /* ===== THE EAR PIECE: a small bud in the ear on the lens's side, a clear tube over it, behind it and down into the shirt ===== */
  { const pts=[[-0.0748,-0.0004,0.0002],[-0.0772,0.0105,-0.0026],[-0.0772,0.0236,-0.0098],[-0.0730,0.0256,-0.0195],[-0.0690,0.0120,-0.0290],[-0.0640,-0.0120,-0.0350],[-0.0570,-0.0400,-0.0480],[-0.0480,-0.0700,-0.0600]], NR=LITE?3:5, i0=G.I.length, ids=[], NK=(a,y,f)=>HF(a,y,f), clear=[0.46,0.300,0.235];
    pts.forEach((q,k)=>{ if(k>4){ const d=NK(q[0],q[1],q[2])-0.0014; grad(NK,q[0],q[1],q[2],g3); q[0]-=g3[0]*d; q[1]-=g3[1]*d; q[2]-=g3[2]*d; } });
    if(LITE) pts.length=5;   /* (on a TV stick the tube ends behind the ear: down the neck it is half a picture point wide and reads as a stray line) */
    for(let k=0;k<pts.length;k++){ const e=pts[k], t=nrm3(sub3(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)])), d1=t[1], u=nrm3([-t[0]*d1,1-t[1]*d1,-t[2]*d1]), v=cross3(t,u), r=0.0008, wn=sst(-0.09,-0.15,e[1]), id=[];
      for(let i=0;i<=NR;i++){ const an=i/NR*TAU, ca=Math.cos(an), sa=Math.sin(an), n=[u[0]*ca+v[0]*sa,u[1]*ca+v[1]*sa,u[2]*ca+v[2]*sa]; id.push(G.v(HM(e[0]+n[0]*r,e[1]+n[1]*r,e[2]+n[2]*r),[n[2],n[1],n[0]],UV(RC.white,0.5,0.5),clear,[[B.head,1-wn],[B.neck,wn*0.4],[B.chest,wn*0.6]],SK.paper,null,17)); } ids.push(id); }
    for(let k=0;k+1<ids.length;k++) for(let i=0;i<NR;i++) G.quad(ids[k][i],ids[k+1][i],ids[k+1][i+1],ids[k][i+1]);
    { const NB=LITE?7:12, c=[-0.0746,-0.0040,0.0002], r0=[], r1=[]; for(let i=0;i<=NB;i++){ const an=i/NB*TAU, ca=Math.cos(an), sa=Math.sin(an); r0.push(G.v(HM(c[0]+0.0026,c[1]+ca*0.0050,c[2]+sa*0.0044),[sa*0.95,ca*0.95,-0.30],UV(RC.white,0.5,0.5),[0.25,0.140,0.105],W1(B.head),SK.paper,null,17)); r1.push(G.v(HM(c[0]-0.0002,c[1]+ca*0.0032,c[2]+sa*0.0028),[sa*0.62,ca*0.62,-0.78],UV(RC.white,0.5,0.5),[0.37,0.225,0.170],W1(B.head),SK.paper,null,17)); }
      const cp=G.v(HM(c[0]-0.0013,c[1],c[2]),[0,0,-1],UV(RC.white,0.5,0.5),[0.41,0.255,0.195],W1(B.head),SK.paper,null,17); for(let i=0;i<NB;i++){ G.quad(r0[i],r1[i],r1[i+1],r0[i+1]); G.tri(r1[i],cp,r1[i+1]); } }
    G.orient(i0); }
  await step("bits");

  /* ===== THE HAIR: long, straight, light blonde, freshly blow-dried, parted on her right. Four sheets hang from the parting and the hairline (her left: over the shoulder to the front, and down the back; her right: the same), each given by a few
     guide strands (mm in the head's frame: across, up, forward; 14 places from the root to the end); beside each other they are one surface, they part from each other on the shoulder. In each of them hangs a closed body of hair (every strand of it painted); over it lies a
     loose shell of see-through locks, over that narrow light ones; two inner sheets hang from behind the ears down to the shoulders and close what the front and the back leave open; fine short hairs lead from the skin into it, a soft fuzz stands round its outline. ===== */
  const hairBody=[0,0], lockPts=[];
  { const rh=rng(hash("hair3|"+P.seed)), MV=39, SG=[1,1,-1,-1,1,-1];
    const GD=[
     /* her left, forward: from the forehead over the temple and the top of the ear, behind it, over the shoulder, down over the side of the chest; the last guide starts at the parting */
     [[-40,74.5,66.2, -56,63,58, -68.5,47,43.5, -78,32.5,23, -94,18.5,-3, -96,0,-25, -95,-42,-26, -90,-92,-3, -84,-140,28, -79,-190,63, -73,-246,107, -66,-304,158, -57,-352,175, -43,-402,172],
      [-22,81,72.8, -39,84,71, -65,72,54, -84.5,53,26, -97.5,31,-6, -104,5,-30, -106,-42,-40, -103,-92,-20, -97,-140,14, -91,-190,52, -86,-245,101, -82,-304,159, -75,-357,177, -60,-414,174],
      [0,83.6,73.9, -15,96.5,74.5, -48,100,60, -81,82,24, -99.5,50,-12, -108.5,12,-41, -113,-42,-54, -112.5,-92,-40, -108,-140,-6, -103,-188,37, -99,-244,91, -97,-303,154, -90,-361,173, -76,-424,169],
      [14,82.2,73.5, 4,101.5,73, -28,117,53, -68,106,15, -96.5,67,-26, -110,15,-54, -117,-42,-68, -118.5,-93,-59, -119,-144,-23, -119,-181,24, -117,-241,72, -116,-302,139, -109,-362,158, -95,-430,152],
      [26,80.3,71.4, 16.5,103,67, -11,127.5,42, -55,122,0, -92,79,-42, -108,13,-67, -117,-42,-77, -121,-94,-64, -122,-141,-36, -131,-170,9, -136,-232,58, -133,-302,115, -123,-362,131, -106,-430,125]],
     /* her left, back: from the parting over the crown and down behind the shoulder */
     [[26,80.3,71.4, 16.5,103,67, -11,127.5,42, -55,122,0, -92,79,-42, -108,13,-67, -117,-42,-78, -121,-94,-71, -119,-145,-61, -115,-184,-86, -108,-240,-101, -98,-302,-103, -91,-362,-99, -83,-416,-95],
      [24.5,119.5,5, 10,131,2, -18,137.5,-13, -60,120,-51, -86,73,-81, -96,13,-99, -100,-43,-104, -98,-94,-107, -93,-140,-109, -87,-190,-116, -81,-245,-123, -77,-303,-123, -72,-362,-119, -67,-424,-112],
      [19,130,-35, 4,134,-51, -15,120,-78, -39,90,-101, -54,52,-117, -60,2,-121, -60,-49,-118, -58,-96,-117, -55,-142,-120, -52,-192,-128, -49,-246,-135, -47,-304,-136, -45,-364,-133, -42,-434,-125],
      [9,129.5,-45, 3,125.5,-67, 0,102.5,-92, 0,70,-112, 0,33,-121, 0,-8,-122, 0,-52,-118, 0,-97,-117, 0,-143,-121, 0,-193,-129, 0,-247,-136, 0,-305,-138, 0,-365,-135, 0,-440,-127]],
     /* her right, forward: from the parting in an arch over the temple, down beside the cheek and over the shoulder to the chest */
     [[28.5,79.8,71.2, 41,75.5,66.5, 52,67,60, 62,53,52, 71,26,49, 76,-14,48, 78,-55,48, 80,-98,50, 78,-141,58, 71,-190,80, 61,-246,111, 52,-304,159, 44,-352,176, 33,-400,173],
      [28,106,36, 39,119,36, 60,110,33, 80,82,29, 90,40,27, 94,-6,27, 95,-52,28, 95,-97,30, 93,-140,38, 88,-190,61, 82,-245,98, 77,-304,159, 70,-357,177, 57,-413,174],
      [24.5,119.5,5, 35,129,3, 58,120,-2, 82,89,-8, 96,43,-12, 102,-5,-13, 104,-52,-11, 105,-97,-4, 104,-139,12, 101,-187,42, 98,-243,90, 96,-303,153, 89,-361,172, 76,-423,169],
      [17,124,-12, 31,131.5,-17, 55,122,-25, 79,90,-33, 94,42,-37, 102,-6,-38, 106,-52,-36, 110,-97,-26, 113,-143,1, 115,-182,30, 115,-240,75, 115,-302,138, 108,-362,157, 95,-430,151],
      [10,130,-36, 24,133,-44, 47,121,-57, 73,86,-68, 90,38,-74, 101,-8,-74, 108,-52,-74, 115,-96,-62, 119,-141,-35, 130,-169,9, 136,-232,56, 135,-302,108, 127,-362,125, 110,-432,120]],
     /* her right, back */
     [[10,130,-36, 24,133,-44, 47,121,-57, 73,86,-68, 90,38,-74, 101,-8,-74, 108,-52,-75, 115,-96,-69, 117,-145,-59, 111,-184,-86, 104,-240,-101, 96,-302,-104, 89,-362,-100, 82,-416,-96],
      [8.5,130,-41, 19,130,-60, 35,112,-82, 55,80,-100, 67,40,-110, 72,-6,-113, 73,-52,-112, 70,-97,-112, 67,-142,-116, 63,-192,-125, 58,-246,-132, 55,-304,-133, 52,-363,-130, 48,-428,-122],
      [9,129.5,-45, 3,125.5,-67, 0,102.5,-92, 0,70,-112, 0,33,-121, 0,-8,-122, 0,-52,-118, 0,-97,-117, 0,-143,-121, 0,-193,-129, 0,-247,-136, 0,-305,-138, 0,-365,-135, 0,-440,-127]],
     /* the inner hair on her left: from the scalp behind the ear down to the top of the shoulder (front, middle, back) */
     [[-68,18,-20, -76,-14,-15, -83,-56,-12, -89,-98,-13, -94,-131,-8, -99,-159,0],
      [-64,14,-56, -78,-18,-62, -89,-58,-64, -95,-98,-60, -100,-128,-54, -105,-156,-49],
      [-55,14,-76, -73,-18,-86, -88,-58,-90, -94,-98,-88, -98,-134,-87, -102,-164,-91]],
     /* the same on her right */
     [[64,14,-42, 78,-18,-40, 89,-58,-24, 96,-98,-2, 104,-142,16, 112,-200,34],
      [55,14,-76, 73,-18,-86, 88,-58,-90, 95,-98,-88, 98,-134,-87, 102,-164,-91]]];
    /* everything the hair lies on, in the head's frame; out of it, with room */
    const BD=(a,y,f)=>{ const w=y+Y0; let d=HF(a,y,f); if(w<1.43) d=Math.min(d,SH0(a,w,f)-0.0010); return d; };
    const out=(p,o)=>{ for(let z=0;z<5;z++){ const d=BD(p[0],p[1],p[2])-o; if(d>=0) break; grad(BD,p[0],p[1],p[2],g3); p[0]-=g3[0]*d; p[1]-=g3[1]*d*(p[1]<-0.10?0.5:1); p[2]-=g3[2]*d; } return p; };
    /* on the shoulder the rear edge of a front fall comes down onto the cloth */
    const lie=(s,x,v)=>s&1||s>3?0:sst(0.76,1,x)*sst(0.54,0.60,v)*(1-sst(0.74,0.82,v));
    const cr=(a,b,c,d,u)=>0.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u);
    const SEG=LITE?[18,14,16,12,6,6]:[27,22,25,19,9,9];
    /* a place on a sheet: x across (0..1, a little beyond it at the edges), v along */
    const on=(S,x,v)=>{ const q=x*S.NX, c=clamp(Math.floor(q),0,S.NX-1), u=clamp(q-c,-4,5), w=clamp(v,0,1)*MV, k=Math.min(MV-1,w|0), t=w-k, L=A=>[0,1,2].map(a=>lerp(lerp(A[c][k][a],A[c][k+1][a],t),lerp(A[c+1][k][a],A[c+1][k+1][a],t),u)); return [L(S.Q),nrm3(L(S.N)),nrm3(L(S.T))]; };
    /* a sheet as a fine grid: [across][along], its outside, its direction, and how much it bends along its way (the rows of the ribbons stand closer where it bends) */
    const sheets=GD.map((G,s)=>{ const n=G.length-1, NX=n*4, L=G[0].length/3-1, Q=[], at=(g,l,a)=>G[clamp(g,0,n)][clamp(l,0,L)*3+a]/1000;
      for(let c=0;c<=NX;c++){ const i=Math.min(n-1,c>>2), u=c/4-i, C=[]; for(let k=0;k<=MV;k++){ const w=k/MV*L, j=Math.min(L-1,w|0), t=w-j, p=[0,0,0]; for(let a=0;a<3;a++){ const row=l=>cr(at(i-1,l,a),at(i,l,a),at(i+1,l,a),at(i+2,l,a),u); p[a]=cr(row(j-1),row(j),row(j+1),row(j+2),t); } C.push(p); } Q.push(C); }
      const room=(c,k)=>s>3?lerp(0.004,-0.012,sst(0.78,1,k/MV)):0.0010+0.0105*sst(0.02,0.24,k/MV)*(s&1?1:lerp(0.12,1,Math.max(sst(0.02,0.30,c/NX),sst(0.24,0.34,k/MV))))*(1-(s?0.38:0.54)*lie(s,c/NX,k/MV));
      Q.forEach((C,c)=>C.forEach((p,k)=>out(p,room(c,k))));
      for(let it=0;it<2;it++){ const O=Q.map(C=>C.map(p=>p.slice())); for(let c=0;c<=NX;c++) for(let k=2;k<MV;k++) for(let a=0;a<3;a++) Q[c][k][a]=O[c][k][a]*0.40+(O[c][k-1][a]+O[c][k+1][a])*0.18+(O[Math.max(0,c-1)][k][a]+O[Math.min(NX,c+1)][k][a])*0.12; Q.forEach((C,c)=>C.forEach((p,k)=>{ if(k>1) out(p,room(c,k)); })); }
      const N=Q.map((C,c)=>C.map((p,k)=>{ const a=Q[Math.max(0,c-1)][k], b=Q[Math.min(NX,c+1)][k], q=C[Math.max(0,k-1)], r=C[Math.min(MV,k+1)], m=nrm3(cross3(sub3(b,a),sub3(r,q))); return [m[0]*SG[s],m[1]*SG[s],m[2]*SG[s]]; })), T=Q.map(C=>C.map((p,k)=>nrm3(sub3(C[Math.min(MV,k+1)],C[Math.max(0,k-1)]))));
      const E=[0]; for(let k=1;k<=MV;k++){ let b=0; for(const C of T) b+=Math.acos(clamp(dot3(C[k-1],C[k]),-1,1)); const v=k/MV; E.push(E[k-1]+(b/T.length+0.028)*(s>3?1:s&1?1+0.75*sst(0.38,0.46,v)*(1-sst(0.76,0.86,v)):1+0.40*sst(0.36,0.42,v)*(1-sst(0.64,0.70,v))-0.34*sst(0.80,0.86,v))); }   // (a front fall needs them most where it swings over the shoulder, a back fall where the head turns on the neck)
      /* the rows of all that hangs in this sheet (closer where it bends; the same for all: no ribbon cuts through its neighbour) and how wide the sheet is there */
      const nr=SEG[s], R=[0]; let k=0; for(let j=1;j<nr;j++){ const t=E[MV]*j/nr; while(k<MV-1&&E[k+1]<t) k++; R.push((k+clamp((t-E[k])/(E[k+1]-E[k]),0,1))/MV); } R.push(1);
      const S={s:s,NX:NX,Q:Q,N:N,T:T,R:R}; S.W=R.map(v=>{ let w=0, a=on(S,0,v)[0]; for(let i=1;i<=8;i++){ const b=on(S,i/8,v)[0]; w+=dist3(a,b); a=b; } return w; }); return S; });
    await step("hair-ways");
    /* the weights: the head above, the neck between (nothing folds when she turns), the shoulders below, a spring for each hanging part */
    const SPR=[B.hairL,B.hairK,B.hairF,B.hairK,B.hairK,B.hairK], hw=(p,s)=>{ const wH=sst(-0.105,-0.015,p[1]), wC=sst(-0.070,-0.165-(s<4&&s&1?0.095*sst(0.122,0.102,Math.abs(p[0])):0),p[1]), sp=s>3?0:sst(-0.12,-0.26,p[1])*0.80; return [[B.head,wH],[B.neck,Math.max(0,1-wH-wC)],[B.chest,wC*(1-sp)],[SPR[s],wC*sp]]; };
    const toM=p=>HM(p[0],p[1],p[2]), toMn=n=>[n[2],n[1],n[0]], grey=k=>[k,k,k], warm=(t,k)=>{ const d=Math.max(0,0.97-t); return [t*k,t*k*(1-0.25*d),t*k*(1-0.65*d)]; };   // (a darker lock is a warmer one)
    /* the crown is calm: there all locks have one tone and lie flat; each goes its own way only from the ears down */
    const own=v=>sst(0.16,0.44,v);
    /* (a front fall is round: its two edges turn out of the light; the edge of the fall on her back lies behind the arm: it takes the light that comes round it) */
    const lum=(s,x,v)=>s>3?1:s===1?1+0.10*(1-sst(0.10,0.80,x))*sst(0.42,0.66,v):s?(1-0.07*sst(0.52,0.72,v))*(1-0.06*sst(0.30,0.46,v)*(1-sst(-0.05,0.18,x))):(1-0.07*sst(0.52,0.72,v))*(1-sst(0.28,0.44,v)*Math.max(0.10*(1-sst(-0.06,0.17,x)),0.08*(1-sst(-0.06,0.20,1-x))));
    /* the body of the hair: closed, a little inside the sheet; it is what is seen between the loose locks, and it throws the shade on her face, her neck and the shirt. Left and right one picture each: the strands run on from sheet to sheet */
    const NC=LITE?[8,8,7,4,3,2]:[12,11,10,6,4,3], DU=s=>s<2?1/(NC[0]+NC[1]):1/((NC[2]+NC[3])*1.25), U0=[0,NC[0]*DU(0),0,NC[2]*DU(2),0.30,0.55];
    /* how deep the middle of a flat lock 36 mm wide lies under the round of the sheet */
    const dip=(S,x,v)=>{ let k=0; while(k<S.R.length-2&&S.R[k+1]<v) k++; const d=0.018/Math.max(0.03,S.W[k]), a=on(S,x-d,v)[0], b=on(S,x+d,v)[0], c=on(S,x,v), m=c[0], n=c[1]; return clamp((m[0]-(a[0]+b[0])*0.5)*n[0]+(m[1]-(a[1]+b[1])*0.5)*n[1]+(m[2]-(a[2]+b[2])*0.5)*n[2],0,0.0035); };
    const thin=[];   // (the last stretch of the falls is half see-through: it is drawn after the solid part and throws no shade)
    hairBody[0]=HG.I.length;
    sheets.forEach((S,s)=>{ const nc=NC[s], inn=s>3, i0=HG.I.length, id=[], vs=S.R.map(v=>Math.max(0.008,v)), nr=vs.length-1, du=DU(s), tl=[]; for(let c=0;c<=nc;c++) tl.push((rh()-0.5)*(s&1?0.22:0.34));
      for(let c=0;c<=nc;c++){ const ve=inn?1:0.86+0.13*rh(), wa=rh()*TAU, C=[]; for(let j=0;j<=nr;j++){ const v=inn||vs[j]<0.60?vs[j]:0.60+(vs[j]-0.60)*(ve-0.60)/0.40, ov=0.045*(1-sst(0.50,0.60,v)), ed=!inn&&(c===nc||(c===0&&(s&1)))?0.0014:0, x=lerp(inn?0:s&1?-ov:0.02,inn?1:s&1?1.04:1+ov,c/nc)+((c&&c<nc&&!inn)?0.16/nc*Math.sin(v*5+wa)*sst(0.05,0.3,v):0), e=on(S,x,v), h=inn?0:0.0003+ed+0.0009*sst(0.01,0.12,v)+0.0014*sst(0.34,0.52,v)+lerp(s===1?0.9:1.6,1.1,own(v))*sst(0.02,0.14,v)*dip(S,x,v), p=out([e[0][0]-e[1][0]*h,e[0][1]-e[1][1]*h,e[0][2]-e[1][2]*h],inn?lerp(0.003,-0.012,sst(0.78,1,v)):0.0010+0.0045*sst(0.3,0.6,v)*(1-0.55*lie(s,x,v))), t=tl[c]*own(v), a=nrm3(cross3(e[2],e[1])), n=nrm3([e[1][0]+a[0]*t,e[1][1]+a[1]*t,e[1][2]+a[2]*t]);
          const u=U0[s]+c*du; C.push(HG.v(toM(p),toMn(n),UV(RC.cardA,s===0||s===1||s===4?u:1-u,inn?lerp(0.20,0.64,vs[j]):vs[j]),grey(inn?lerp(1.08,0.86,sst(0.30,0.72,v)):lerp(0.96,s&1?0.92+0.04*Math.sin(v*4+wa*2):0.87+0.07*Math.sin(v*4+wa*2),own(v))*lerp(1,1.12,sst(0.66,0.86,vs[j]))*lerp(s||c>1?0.84:lerp(0.93,1.10-0.08*c,sst(0.05,0.14,v)),1,sst(0,0.20,v))*lum(s,x,v)),hw(p,s),SK.hair,toMn(e[2]))); } id.push(C); }
      for(let c=0;c<nc;c++) for(let j=0;j<nr;j++){ const f=[id[c][j],id[c][j+1],id[c+1][j+1],id[c+1][j]]; if(!inn&&vs[j]>0.80) thin.push(f); else HG.quad(...f); } HG.orient(i0); });
    /* the parting: a narrow strip of scalp with the first roots on it; it ends on the crown */
    { const W=[[28.5,79.8,71.2],[28.3,95,56],[28,106,36],[24.5,119.5,5],[21.5,121,-10],[17,121,-24]].map(p=>p.map(x=>x/1000)), i0=HG.I.length, id=[]; W.forEach((p,k)=>{ const C=[]; for(let q=-1;q<=1;q++){ const o=[p[0]+q*0.0085,p[1],p[2]]; snap(HF,o,0.0010); grad(HF,o[0],o[1],o[2],g3); C.push(HG.v(toM(o),toMn(g3),UV([RC.cardF[0],RC.cardF[1],RC.cardF[2],48],k/(W.length-1),0.5+q*0.42),grey(0.95),[[B.head,1]],SK.hair,[0,0,1.2])); } id.push(C); });
      for(let k=0;k+1<id.length;k++) for(let q=0;q<2;q++) HG.quad(id[k][q],id[k][q+1],id[k+1][q+1],id[k+1][q]); HG.orient(i0); }
    hairBody[1]=HG.I.length; thin.forEach(f=>HG.quad(...f)); HG.orient(hairBody[1]);
    await step("hair-body");
    /* the front edge: short fine hairs grow out of the skin before the line and lie back under the first locks (from the parting over the forehead and the temple to the ear) */
    { const S=sheets[0], i0=HG.I.length, id=[], W=[]; let sg=0; for(let k=0;k<=6;k++) W.push([on(S,1-k/6,0)[0],on(S,1-k/6,0.022)[0]]); for(let k=1;k<=5;k++) W.push([on(S,0,k*0.046)[0],on(S,0.05,k*0.046+0.01)[0]]);
      W.forEach((w,k)=>{ const p=w[0], t=nrm3(sub3(W[Math.min(W.length-1,k+2)][0],W[Math.max(0,k-2)][0])); grad(HF,p[0],p[1],p[2],g3); const n=g3.slice(), o=nrm3(cross3(n,t)); sg=sg||(dot3(o,sub3(w[1],p))>0?-1:1);   // (the skin is on the same side all along the line)
        const a=[0,1,2].map(i=>p[i]+o[i]*sg*0.0075), b=w[1].slice(); snap(HF,a,0.0006); snap(HF,b,0.0008); const u=k/(W.length-1), rc=[RC.cardF[0],RC.cardF[1]+48,128,32]; id.push([HG.v(toM(a),toMn(n),UV(rc,u,1),grey(0.93),[[B.head,1]],SK.hair,toMn([t[0]*1.15,t[1]*1.15,t[2]*1.15])),HG.v(toM(b),toMn(n),UV(rc,u,0),grey(0.80),[[B.head,1]],SK.hair,toMn([t[0]*1.15,t[1]*1.15,t[2]*1.15]))]); });
      for(let k=0;k+1<id.length;k++) HG.quad(id[k][0],id[k][1],id[k+1][1],id[k+1][0]); HG.orient(i0); }
    /* a loose lock: x0 its place across the sheet (sl: how much further back it is rooted), from v0 to v1 along it; rc its picture; it lies h over the sheet, one edge a little higher (ti); tn: how the whole lock is turned to the light, tu: how round it is.
       A fin (o.fin) stands up from the sheet instead: the fuzz of the outline. o.b: which lock lies over which: so many mm nearer to the eye it is drawn (the length of its direction carries it to the shader), so none is cut by the one below */
    const rib=(S,x0,v0,v1,W,rc,o)=>{ const tl=1+(o.b||3)*0.1, fr=S.s?0:1-sst(0.05,0.30,x0), b=HG.n, i0=HG.I.length, vs=[v0].concat(S.R.filter(v=>v>v0+0.012&&v<v1-0.012),[v1]), sg=vs.length-1; let k=0; vs.forEach((v,j)=>{ while(k<S.R.length-2&&S.R[k+1]<v) k++; const va=S.R[k], vb=S.R[k+1], z=clamp((v-va)/(vb-va),0,1), wd=lerp(S.W[k],S.W[k+1],z), u=(v-v0)/(v1-v0), xAt=t=>x0+o.sl*(1-sst(0.02,0.42,t))+o.dr*Math.sin(t*o.fr+o.ph)*sst(0.10,0.50,t);
        const e=on(S,clamp(xAt(v),0,1),v), n=e[1], t=e[2], sd=nrm3(cross3(t,n)), w=W*lerp(o.wr,1,sst(0.10,0.44,v))*lerp(1,o.we,sst(0.62,1,u)), h=o.h*lerp(0.12,1,own(v))*sst(0,0.14,v), ti=o.ti*own(v), en=own(v), c0=warm(lerp(0.96,o.tone,en),lerp(o.root*(1+0.08*fr*(1-sst(0,0.14,v))),1,Math.max(sst(0,0.21,v),fr*0.9*sst(0.05,0.14,v)))*(1+0.20*fr*sst(0.05,0.14,v)*(1-sst(0.05,0.28,v)))*lerp(1,S.s&1?1.05:1.11,sst(0.66,0.90,v))*lum(S.s,xAt(v),v));
        /* (between two rows it lies on the straight piece from row to row, like the rest; on the shoulder it stays inside the edge of its fall) */ const at=x0=>{ let r, x=S.s<4&&v>0.55&&v<0.84&&!o.fin?(S.s&1?Math.max(x0,-0.012):Math.min(x0,1.012)):x0; if(z<=0.001||z>=0.999) r=on(S,x,v)[0]; else { const p=on(S,x,va)[0], q=on(S,x,vb)[0]; r=[lerp(p[0],q[0],z),lerp(p[1],q[1],z),lerp(p[2],q[2],z)]; } return x<0&&!S.s?out(r,0.0008+0.0100*sst(0.02,0.24,v)*lerp(0.12,1,sst(0.24,0.34,v))):x<-0.04||x>1.04?out(r,0.0085*sst(0.1,0.4,v)+0.001):r; };
        const X0=xAt(v), dw=w*0.5/Math.max(0.02,wd), PA=o.fin?null:at(X0-dw), PB=o.fin?null:at(X0+dw), PM=o.fin?null:at(X0), sag=o.fin?0:clamp((PM[0]-(PA[0]+PB[0])*0.5)*n[0]+(PM[1]-(PA[1]+PB[1])*0.5)*n[1]+(PM[2]-(PA[2]+PB[2])*0.5)*n[2],0,0.004)*0.75;
        for(const q of [-1,1]){ let p, m=n; if(o.fin){ p=at(xAt(v)); const H=q<0?-0.0105:W*lerp(0.45,1,Math.sin(PI*clamp(u*0.94+0.03,0,1))), l=q<0?0:o.fin*H; p=[p[0]+n[0]*(o.h+H)+sd[0]*l,p[1]+n[1]*(o.h+H)+sd[1]*l,p[2]+n[2]*(o.h+H)+sd[2]*l]; }
          else { p=q<0?PA:PB; const g=h-ti*q-sag; p=[p[0]+n[0]*g,p[1]+n[1]*g,p[2]+n[2]*g]; const r=on(S,xAt(v)+0.04,v)[0], c=on(S,xAt(v)-0.04,v)[0], ax=nrm3(sub3(r,c)), a=(o.tn+o.tu*q)*en, cs=Math.cos(a), sn=Math.sin(a); m=nrm3([n[0]*cs+ax[0]*sn,n[1]*cs+ax[1]*sn,n[2]*cs+ax[2]*sn]); }
          HG.v(toM(p),toMn(m),o.fin?UV(rc,q<0?0.05:0.90,lerp(0.06,0.95,u)):UH(rc,o.flip*q*0.5+0.5,u),c0,hw(p,S.s),SK.hair,toMn([t[0]*tl,t[1]*tl,t[2]*tl])); } });
      for(let j=0;j<sg;j++){ const a=b+j*2; HG.quad(a,a+2,a+3,a+1); } HG.orient(i0); };
    const UH=(rc,u,v)=>UV(rc,0.5+(u-0.5)*0.93,lerp(rc[3]>130?0.030:0.050,0.985,v));
    const wide=k=>k<2?[RC.hair[0]+64*k,RC.hair[1],64,RC.hair[3]]:[RC.cardW[0]+64*(k-2),RC.cardW[1],64,RC.cardW[3]], slim=k=>[RC.cardS[0]+64*k,RC.cardS[1],64,RC.cardS[3]];
    /* (what lies over its neighbour also lies higher, and the first lock of a back fall lies under the last one of the front fall: no lock comes through the one above it) */
    /* the ends: no two alike; beside the face the hair is a little shorter, longest in the middle of a fall */
    const ends=(s,x)=>clamp((s&1?0.93:0.96-0.10*(1-sst(0,0.42,x))-0.04*sst(0.75,1.02,x))+0.17*(rh()-0.62),0.74,0.975);
    const N1=LITE?[7,5,7,3]:[13,10,12,6], N2=LITE?[9,5,7,2]:[14,9,11,4];
    for(let s=0;s<4;s++) for(let i=0;i<N1[s];i++){ const S=sheets[s], x=(i+0.5+(rh()-0.5)*0.5)/N1[s]; rib(S,s===1&&i===N1[1]-1?1:lerp(-0.02,1.03,x),rh()*0.012,ends(s,x),0.034+0.010*rh(),wide((i*5+s*2)%6),{b:s&1&&!i?1.2:3+0.7*(i*2%5),sl:s?0:0.10*rh()*(1-x),dr:0.066*(rh()-0.45),fr:3+3*rh(),ph:rh()*TAU,h:0.0006+(s&1?0.0010:0.0022)*(0.2*(i*2%5)+0.2*rh()),ti:(rh()-0.4)*0.0020,wr:s===1&&i===2?0.75:0.60,we:0.62,tone:0.84+0.21*rh(),root:0.92,tn:(rh()-0.5)*(s&1?0.40:0.70),tu:0.16+0.16*rh(),flip:rh()<0.5?-1:1}); }
    for(let s=0;s<4;s++) for(let i=0;i<N2[s];i++){ const S=sheets[s], x=(i+0.5+(rh()-0.5)*0.9)/N2[s], late=rh()<0.45; rib(S,lerp(-0.03,1.04,x),late?0.10+0.22*rh():0.004+rh()*0.02,ends(s,x),0.016+0.010*rh(),slim(late?4+(i&1):(i*3+s)%4),{b:6.4+0.6*(i*3%7),late:late,sl:s?0.06*rh():0.05+0.20*rh()*(1-x),dr:(late?0.20:0.12)*(rh()-0.5),fr:3+3*rh(),ph:rh()*TAU,h:0.0010+(s&1?0.0012:0.0024)*(0.14*(i*3%7)+0.16*rh()),ti:(rh()-0.5)*0.0016,wr:0.75,we:0.55,tone:0.90+0.18*rh(),root:0.92,tn:(rh()-0.5)*(s&1?0.35:0.60),tu:0.14,flip:rh()<0.5?-1:1}); }
    /* locks that leave the fall and go their own way: the outline of a fall is no straight line */
    [[0,1.10,-0.20,0.90,0.022],[0,-0.10,0.18,0.90,0.016],[2,-0.06,0.10,0.92,0.018],[2,1.08,-0.14,0.90,0.020],[1,-0.10,0.14,0.86,0.020]].slice(0,LITE?4:5).forEach((g,i)=>rib(sheets[g[0]],g[1],0.03+0.05*rh(),g[3],g[4],i&1?slim(i%6):wide((i*3+1)%6),{b:2.4,sl:g[2],dr:i===1?0.045:0.05*(rh()-0.5),fr:3+3*rh(),ph:rh()*TAU,h:i?0.0022:0.0008,ti:0,wr:0.8,we:0.6,tone:0.94+0.10*rh(),root:0.85,tn:0,tu:0.25,flip:1}));
    /* the fuzz of the outline: fins on the crown, down the back of the head and at the sides */
    (LITE?[[0,[0.45,0.86]],[1,[0.12,0.46,0.84]],[2,[0.35]]]:[[0,[0.30,0.55,0.86]],[1,[0.10,0.28,0.46,0.64,0.86]],[2,[0.25,0.55]]]).forEach(g=>g[1].forEach((x,i)=>rib(sheets[g[0]],x,0.02+0.05*rh(),Math.min(0.40+0.20*rh(),g[0]===1&&x<0.2?0.38:1),0.0100+0.0040*rh(),slim(6+i%2),{b:1,fin:(rh()-0.5)*0.8,sl:0.05*rh(),dr:0.05*(rh()-0.5),fr:4+3*rh(),ph:rh()*TAU,h:-0.0008,ti:0,wr:1,we:1,tone:0.95,root:0.90,tn:0,tu:0,flip:1})));
    /* where the hair parts on her shoulder a few strands swing over from one side to the other: no cut edge */
    [[0,0.95,0.07,0.36,0.90,0.020],[1,0.02,-0.09,0.40,0.95,0.016],[1,0.06,-0.08,0.34,0.90,0.020]].forEach((g,i)=>rib(sheets[g[0]],g[1],g[3],g[4],g[5],slim(4+(i&1)),{b:9,sl:0,dr:g[2],fr:6.2,ph:PI/2-0.62*6.2,h:0.0030,ti:0,wr:0.9,we:0.6,tone:0.98,root:1,tn:0,tu:0.2,flip:1}));
    /* the inner hair has its locks too, their tips lie on the shoulder */
    [[4,0.36],[4,0.72],[5,0.60]].forEach((g,i)=>rib(sheets[g[0]],g[1],0.10,0.98,0.034,wide(i*2+1),{b:2,sl:0,dr:0.10*(rh()-0.5),fr:3,ph:rh()*TAU,h:0.0015,ti:0,wr:1,we:0.9,tone:0.96,root:1,tn:(rh()-0.5)*0.5,tu:0.2,flip:1}));
    /* where the front falls and the inner hair lie on the shirt (the painter puts their shade there) */
    for(const s of [4,5]) lockPts.push([0,0.2,0.4,0.6,0.8,1].map(x=>{ const p=on(sheets[s],x,0.98)[0]; return [p[0],p[1]+Y0-0.006,p[2]]; }));
    for(const s of [0,2]) for(const x of [0.10,0.36,0.62,0.88]){ const L=[]; for(let k=0;k<=16;k++){ const p=on(sheets[s],x,lerp(0.55,0.97,k/16))[0]; if(p[1]+Y0<1.35) L.push([p[0],p[1]+Y0,p[2]]); } lockPts.push(L); } }
  await step("hair");

  G.weld();

  /* ===== THE SHADE OF THE HOLLOWS, baked once: the shapes as one distance, sampled out along each normal ===== */
  { const TRK=(a,y,f)=>{ let d=y<1.45?SH0(a,y,f):9; if(y<1.0) d=Math.min(d,pantsD(a,y,f)); if(y>1.33) d=Math.min(d,HF(a,y-Y0,f)); return d; }, SKH=(a,y,f)=>Math.min(y>1.33?HF(a,y-Y0,f):9,y<1.46?SKN(a,y,f):9);
    const stp=[0.006,0.012,0.022,0.036,0.055], Pp=G.P, Nn=G.N, Cc=G.C, use={1:SKH,6:SKH,5:SKH,7:TRK,10:(a,y,f)=>clothD(a,y,f),14:TRK,15:TRK}, amt={1:0.34,6:0.28,5:0.40,7:0.42,10:0.42,14:0.5,15:0.5};
    for(let i=0;i<G.n;i++){ const t=G.tag[i], F=use[t]; if(!F) continue; const f=Pp[i*3], y=Pp[i*3+1], a=Pp[i*3+2], nf=Nn[i*3], ny=Nn[i*3+1], na=Nn[i*3+2], base=Math.min(0,F(a,y,f)); let occ=0, ws=0;
      for(let k=0;k<stp.length;k++){ const h=stp[k], d=F(a+na*h,y+ny*h,f+nf*h)-base, w=1/(1<<k); occ+=w*clamp((h-d)/h,0,1); ws+=w; }
      let ao=clamp(1-amt[t]*occ/ws,0.22,1); if(t===7||t===10) ao/=1-0.62*(1-ao);   /* (white cloth lights its own hollows) */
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
      const sk=new Uint8Array(m); if(F.tag) for(let v=0;v<F.n;v++) if((F.tag[v]===1&&F.P[v*3+1]<1.435)||F.tag[v]===6) sk[id[v]]=1;   /* (the neck and the chest under the hair: smoothed much further, or they look blotchy) */
      const N1=LITE?2:4, N2=LITE?5:10; for(let it=0;it<N2;it++){ const S=new Float32Array(m*4), T=new Float32Array(m); for(let k=0;k<F.I.length;k+=3) for(let q=0;q<3;q++){ const a=id[F.I[k+q]], b=id[F.I[k+(q+1)%3]]; for(let i=0;i<4;i++){ S[a*4+i]+=A[b*4+i]; S[b*4+i]+=A[a*4+i]; } T[a]++; T[b]++; } for(let e=0;e<m;e++) if(T[e]&&(it<N1||sk[e])) for(let i=0;i<4;i++) A[e*4+i]=A[e*4+i]*0.5+S[e*4+i]/T[e]*0.5; }
      for(let v=0;v<F.n;v++) for(let i=0;i<4;i++) O[v*4+i]=A[id[v]*4+i]; return O; };
    G.V=fit(G,vis[0]); HG.V=fit(HG,vis[1]);
    /* (light goes on from thing to thing: a white shirt, light hair and skin fill each other's shade; it never goes as deep as over something dark) */
    for(let v=0;v<G.n;v++){ const t=G.tag[v], y=G.P[v*3+1], k=t===6?0.44:t===2?0.34:t===1?0.19+0.23*sst(1.475,1.425,y)+0.34*Math.exp(-Math.pow((Math.abs(G.P[v*3+2])-0.021)/0.017,2)-Math.pow((y-Y0-0.013)/0.016,2)):t===5?0.30:t===7||t===8||t===10?0.46:t===20?0.40:t===11?0.12:0; if(k>0){ for(let i=0;i<3;i++) G.V[v*4+i]*=1-k; G.V[v*4+3]+=(1-G.V[v*4+3])*k; } } }
  await step("light");

  /* ===== THE ATLAS, drawn by code ===== */
  const cv=(typeof document!=="undefined")?document.createElement("canvas"):new OffscreenCanvas(AT,AT); cv.width=AT; cv.height=AT; const X=cv.getContext("2d",{willReadFrequently:true});
  paintAtlas(X,P,{headUV:(a,y,f)=>{ const u=hUVs(a,y,f), q=UV(RC.head,u[0],u[1]); return [q[0]*AT,(1-q[1])*AT]; }, hairline:hairline, HO:HO, HF:HF, lipTop:lipTop, lipBot:lipBot, KE:KE, LITE:LITE, strap:strapPts, lock:lockPts, chestE:chestE, chestY:chestY, cardSh:cardSh, boot:bootMap});
  const px=atlasData(X,P); skinShine(px,P,(a,y)=>{ const f=-0.06+hitOut(HF,a,y,-0.06,0,0,1,0.26), u=hUVs(a,y,f), q=UV(RC.head,u[0],u[1]); return [q[0]*AT,(1-q[1])*AT]; }); clothRelief(px,P); cv.width=1; cv.height=1;
  await step("atlas");
  const pack=g=>({P:new Float32Array(g.P),N:new Float32Array(g.N),U:new Float32Array(g.U),C:new Float32Array(g.C),SI:new Uint16Array(g.SI),SW:new Float32Array(g.SW),S:new Float32Array(g.S),T:new Float32Array(g.T),V:g.V,I:g.n>65535?new Uint32Array(g.I):new Uint16Array(g.I),n:g.n});
  const hf={mic:handFrames.mic}; for(const sd of [-1,1]){ const f=handFrames[sd]; hf[sd]={l:f.l,t:f.t,p:f.p,w:f.w}; }
  /* twenty places of the face, for the iris (p5): which way each looks and what light reaches it */
  const FP=new Float32Array(140); [[0,0.055],[-0.030,0.048],[0.030,0.048],[-0.040,-0.012],[0.040,-0.012],[-0.056,-0.002],[0.056,-0.002],[-0.012,-0.008],[0.012,-0.008],[0,-0.076],[-0.048,-0.045],[0.048,-0.045],[-0.024,-0.036],[0.024,-0.036],[-0.068,-0.014,0.018],[0.068,-0.014,0.018],[-0.067,0.022,0.030],[0.067,0.022,0.030],[-0.056,-0.050,0.022],[0.056,-0.050,0.022]].forEach((q,k)=>{ let bi=0, bd=1e9; for(let v=0;v<G.n;v++){ if(G.tag[v]!==1) continue; const f=G.P[v*3]-H0[0]; if(q.length<3&&(f<0.02||G.N[v*3]<0.1)) continue; const d=Math.hypot(G.P[v*3+2]-q[0],G.P[v*3+1]-H0[1]-q[1],q.length>2?f-q[2]:0); if(d<bd){ bd=d; bi=v; } } for(let i=0;i<3;i++) FP[k*7+i]=G.N[bi*3+i]; for(let i=0;i<4;i++) FP[k*7+3+i]=G.V[bi*4+i]; });
  const cnt={}; { const I=G.I; for(let k=0;k<I.length;k+=3){ const t=G.tag[I[k]]; cnt[t]=(cnt[t]||0)+1; } cnt.hair=HG.I.length/3; }
  return {G:pack(G),HG:pack(HG),px:px,hf:hf,FP:FP,lite:LITE,kind:o.kind||"reporter",seed:o.seed||7,parts:PH.join(", "),count:cnt,work:Math.round(work)};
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
  const LU={crew:{value:new THREE.Vector4(0,1,0,0)},gain:{value:1},cut:{value:0.06}}, bodyM=skinMaterial(THREE,tex,LITE,LU), hairM=hairMaterial(THREE,tex,LITE,P,LU), softM=LITE?null:hairMaterial(THREE,tex,LITE,P,LU,true), crew=crewLamp(THREE,LU,root,LITE,D.FP,bones[B.head]);
  const body=new THREE.SkinnedMesh(mkGeo(G,false),bodyM), hair=new THREE.SkinnedMesh(mkGeo(HG,true),hairM), soft=softM?new THREE.SkinnedMesh(hair.geometry,softM):null;   /* (soft: strong devices draw without multisampling, there the fine edges of the hair are blended in a second draw of the same hair) */
  for(const m of soft?[body,hair,soft]:[body,hair]){ m.frustumCulled=false; self.add(m); m.bind(skel,new THREE.Matrix4()); m.castShadow=!LITE&&m!==soft; }
  if(soft){ soft.name="mx-lady-hair-soft"; soft.renderOrder=2; }   /* (her own shade is worked out already: the shadow map would lay blots on her neck) */
  body.name="mx-lady-body"; hair.name="mx-lady-hair"; hair.renderOrder=1;
  body.renderOrder=0.6;   /* (after the shadows on the ground, as the riders are: a shadow never lies over her boots) */
  /* the soft shadow under her (a painted blob on the ground, no light needed) */
  const sc=(typeof document!=="undefined")?document.createElement("canvas"):new OffscreenCanvas(128,128); sc.width=128; sc.height=128; { const s=sc.getContext("2d"); s.clearRect(0,0,128,128);
    const blob=(x,y,rx,ry,a)=>{ s.save(); s.translate(x,y); s.scale(rx,ry); const g=s.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,"rgba(0,0,0,"+a+")"); g.addColorStop(0.5,"rgba(0,0,0,"+(a*0.5)+")"); g.addColorStop(1,"rgba(0,0,0,0)"); s.fillStyle=g; s.beginPath(); s.arc(0,0,1,0,TAU); s.fill(); s.restore(); };
    blob(64,64,62,58,0.42); for(const y of [42,86]){ blob(66,y,33,17,0.50); blob(66,y,28,11,0.55); blob(66,y,25,8,0.60); } }
  const stex=new THREE.CanvasTexture(sc); stex.colorSpace=THREE.SRGBColorSpace;
  const shM=new THREE.MeshBasicMaterial({map:stex,color:0xffffff,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,opacity:LITE?0.9:0.6});
  const shG=new THREE.PlaneGeometry(0.56,0.52); shG.rotateX(-PI/2); const shadow=new THREE.Mesh(shG,shM); shadow.position.set(0.03,0.004,0); shadow.renderOrder=0; shadow.name="mx-lady-shadow"; self.add(shadow);
  /* the stage's microphone point: the grip */
  const hand=new THREE.Object3D(); hand.name="mx-lady-hand"; { const f=handFrames[1], g=handFrames.mic.gc, w=f.H(g[0],g[1],g[2]), wr=J(B.handR); hand.position.set(w[0]-wr[0],w[1]-wr[1],w[2]-wr[2]); bones[B.handR].add(hand); }

  /* ===== THE PERSON: how she stands and moves ===== */
  const A=createPose(THREE,self,bones,handFrames,P,shadow);
  /* where her body is, for the shadow mesh the riders share (r3d-shade.js guests): hips, neck, the middle of the head, knee, ankle, knee, ankle, elbow, hand, elbow, hand, in the world, as she was drawn last */
  const skullMid=new THREE.Object3D(); skullMid.position.set(0.004,0.055,0); bones[B.head].add(skullMid);
  const JNT=[bones[B.hips],bones[B.neck],skullMid,bones[B.shinL],bones[B.footL],bones[B.shinR],bones[B.footR],bones[B.foreL],bones[B.handL],bones[B.foreR],bones[B.handR]];
  function joints(out){ const r=root.matrixWorld.elements; if(!root.parent||Math.abs(r[12]-root.position.x)+Math.abs(r[14]-root.position.z)>0.6) return false; for(let k=0;k<11;k++){ const e=JNT[k].matrixWorld.elements; out[k*3]=e[12]; out[k*3+1]=e[13]; out[k*3+2]=e[14]; } return Math.abs(out[0]-r[12])<1.2; }
  /* the lens: where the camera stood when she was last drawn (she looks into it now and then) */
  let gl0=null, ms0=true;
  body.onBeforeRender=function(r,s,cam){ A.cam.setFromMatrixPosition(cam.matrixWorld); A.camOk=true; crew(r,s,cam);
    if(LITE){ const t=r.getRenderTarget(); if(gl0!==r){ gl0=r; try{ ms0=!!r.getContext().getContextAttributes().antialias; } catch(e){ ms0=true; } } LU.cut.value=(t?t.samples>0:ms0)?0.06:0.45; } };   /* (cut: with several samples a pixel the soft edges are shared out over them; without, the hair is cut where it covers half a pixel) */
  const info={ name:"Victoria Myers", tris:(G.I.length+HG.I.length)/3+2, calls:LITE?3:4, verts:G.n+HG.n, ms:Math.round(now0()-T0), work:D.work, parts:D.parts, count:D.count, how:how, texMB:+((AT*AT*4*1.33+128*128*4*1.33)/1048576).toFixed(1) };
  root.userData.info=info;
  const L={ root:root, hand:hand, ownMic:true, info:info, body:body, hairMesh:hair, bones:bones, pose:A, light:LU, joints:joints,
    update:function(dt,t,st){ shadow.visible=!(st&&st.shade); try{ A.step(root,dt,t,st||{}); }catch(e){ if(!L._warned){ L._warned=1; try{ console.warn("lady-b",e); }catch(x){} } } },
    dispose:function(){ if(root.parent) root.parent.remove(root); body.geometry.dispose(); hair.geometry.dispose(); bodyM.dispose(); hairM.dispose(); if(softM) softM.dispose(); tex.dispose(); stex.dispose(); shM.dispose(); shG.dispose(); skel.dispose&&skel.dispose(); } };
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
   mxSeen: how much of the light from the side d reaches this point (worked out when she was built). How strong each is on her: d the lamps, f the camera's lamp, a the sky, r the light banks behind and above her (a bright edge on hair and shoulders), b the brown light that comes
   up from the dirt: the game's film makes a small step in the light a big one, a face needs small steps. mxCrew: the TV crew's own lamp (its side, its strength), mxGain: the lens's iris; crewLamp below works both out */
/* the iris: how much light her face should get in the middle (fill) and at least on its dark side (low, as a share of the lit one), how strong the crew's lamp may be, and where the iris aims */
const IRIS={fill:1.00,low:0.48,lamp:0.90,goal:1.26};   /* (low 0.48: the shade side of her face keeps a shape, as under a TV crew's soft lamp; at 0.62 she looked flat and pasted on) */
const LAMP={d:"0.500",f:"0.028",a:"0.330",r:"0.240",b:"0.100"};   /* (r: the bright edge on her hair and shoulders that sets her off the background) */
const LIT_V=[`#include <common>
attribute vec4 aVis; varying vec4 vVis;`,`#include <skinnormal_vertex>
	vec3 mxV = aVis.xyz;
	#ifdef USE_SKINNING
	mxV = ( skinMatrix * vec4( mxV, 0.0 ) ).xyz;
	#endif
	vVis = vec4( ( modelViewMatrix * vec4( mxV, 0.0 ) ).xyz, aVis.w );`];
const LIT_F=`uniform vec4 mxCrew; uniform float mxGain; varying vec4 vVis;
	float mxSeen( const in vec3 d ) { return smoothstep( 0.06, 0.94, vVis.w + dot( vVis.xyz, d ) ); }
	vec3 mxWhite( const in vec3 c, const in float k ) { return mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), k ); }`;
const MAPS_F="#include <lights_fragment_maps>\n\t#if defined( USE_ENVMAP ) && defined( STANDARD )\n\tiblIrradiance = vec3( 0.0 );\n\t#endif", IRIS_F="outgoingLight *= mxGain;\n\t#include <opaque_fragment>";
/* THE CREW'S LAMP AND THE IRIS: the same sums as in the shader, for twenty places of her face as it is turned now: what arrives there from the place's lamps and sky. Too little on the side the lens sees, or one side much darker than the other (the sun stands behind or beside her):
   the crew's lamp beside the camera makes up for it; too much: the iris closes. So her face is well lit from every side, in a stadium as in a field, on a Fire TV as on a strong computer. Worked out when she is drawn, nothing is allocated */
function crewLamp(THREE,LU,root,lite,FP,head){ const lum=c=>0.3*c.r+0.6*c.g+0.1*c.b, V=()=>new THREE.Vector3(), a=V(), b=V(), bw=V(), fx=V(), v=V(), hv=V(), d=V(), bk=V(), NP=FP.length/7, E=new Float64Array(NP), C=new Float64Array(NP), W=new Float64Array(NP), Q=new Float64Array(NP*7), DD=new Float64Array(24), DE=new Float64Array(8);
  const see=(o,x,y,z)=>{ const t=clamp((Q[o+6]+Q[o+3]*x+Q[o+4]*y+Q[o+5]*z-0.06)/0.88,0,1); return t*t*(3-2*t); }; let list=null, of=null, g0=0, w0=0, lx=9, lz=9;
  return function(r,scene,cam){ if(of!==scene){ of=scene; list=[]; scene.traverse(o=>{ if(o.isDirectionalLight||o.isHemisphereLight||o.isAmbientLight) list.push(o); }); }
    const m=root.matrixWorld.elements, h=head.matrixWorld.elements, ex=r.toneMappingExposure||1; fx.set(m[0],0,m[2]).normalize(); v.setFromMatrixPosition(cam.matrixWorld); hv.set(v.x-h[12],v.y-h[13]-0.03,v.z-h[14]); v.x-=m[12]; v.z-=m[14]; v.y=0; if(v.lengthSq()<1e-6||hv.lengthSq()<1e-6) return; v.normalize(); hv.normalize();
    let sum=0, sk=0, gr=0, nd=0; for(let i=0;i<list.length;i++){ const o=list[i]; if(!o.visible||!(o.intensity>0)) continue; const e=lum(o.color)*o.intensity; if(o.isHemisphereLight){ sk+=e; gr+=lum(o.groundColor)*o.intensity; continue; } if(o.isAmbientLight){ sk+=e; gr+=e; continue; }
      if(nd<8){ d.setFromMatrixPosition(o.matrixWorld).sub(a.setFromMatrixPosition(o.target.matrixWorld)).normalize(); DD[nd*3]=d.x; DD[nd*3+1]=d.y; DD[nd*3+2]=d.z; DE[nd++]=e; sum+=e; } }
    bk.set(-0.80*hv.x,1-0.80*hv.y,-0.80*hv.z).normalize(); bw.copy(v).multiplyScalar(0.75).addScaledVector(fx,0.50); bw.y=0.55; bw.normalize();
    let sw=0, mean=0, hot=0, dark=1e9, cm=0, cd=0, ch=0; for(let i=0;i<NP;i++){ const o=i*7; for(let k=0;k<2;k++){ const p=o+k*3, x=FP[p], y=FP[p+1], z=FP[p+2]; Q[p]=h[0]*x+h[4]*y+h[8]*z; Q[p+1]=h[1]*x+h[5]*y+h[9]*z; Q[p+2]=h[2]*x+h[6]*y+h[10]*z; } Q[o+6]=FP[o+6];
      const x=Q[o], y=Q[o+1], z=Q[o+2], fr=Math.max(0,x*hv.x+y*hv.y+z*hv.z), ul=1/Math.sqrt(x*x+(y+0.6)*(y+0.6)+z*z); let e=(gr+(sk-gr)*(0.5+0.5*y))*+LAMP.a*(0.42+0.58*see(o,x*ul,(y+0.6)*ul,z*ul))+sum*(+LAMP.f*(0.45+0.55*fr)*(0.35+0.65*see(o,hv.x,hv.y,hv.z))+ +LAMP.r*Math.max(0,x*bk.x+y*bk.y+z*bk.z)*see(o,bk.x,bk.y,bk.z)+ +LAMP.b*clamp(0.30-0.70*y,0,1));
      for(let k=0;k<nd;k++){ const q=x*DD[k*3]+y*DD[k*3+1]+z*DD[k*3+2]; if(q>-0.42){ const w=Math.min(1,(q+0.42)/1.42), t=4*w*(1-w); e+= +LAMP.d*DE[k]*w*(1-0.14*t*t)*see(o,DD[k*3],DD[k*3+1],DD[k*3+2]); } }
      E[i]=e*ex; W[i]=fr>0.15?fr:0; C[i]=clamp((x*bw.x+y*bw.y+z*bw.z+0.30)/1.30,0,1)*see(o,bw.x,bw.y,bw.z); sw+=W[i]; }
    if(!(sw>0)) return; for(let i=0;i<NP;i++){ const w=W[i]/sw; mean+=w*E[i]; hot+=w*E[i]*E[i]; cm+=w*C[i]; } hot/=Math.max(mean,1e-6); let wd=0; for(let i=0;i<NP;i++) if(W[i]>0){ const w=W[i]/sw/Math.pow(Math.max(E[i],0.02),2); wd+=w; if(wd>0){ cd+=w*C[i]; } ch+=W[i]/sw*E[i]/Math.max(mean,1e-6)*C[i]; } dark=0; for(let i=0;i<NP;i++) if(W[i]>0) dark+=W[i]/sw/Math.pow(Math.max(E[i],0.02),2)/wd*E[i]; cd/=wd;
    const l1=(IRIS.fill-mean)/Math.max(cm,0.05), l2=cd-IRIS.low*ch>0.05?(IRIS.low*hot-dark)/(cd-IRIS.low*ch):0; let lamp=clamp(Math.max(l1,l2),0,IRIS.lamp); const M=mean+lamp*cm, T=hot+lamp*ch; let g=clamp(IRIS.goal/Math.max(0.5*M+0.5*T,1e-3),0.35,1.25);
    if(g0>0&&v.x*lx+v.z*lz>0.9985){ g=g0+(g-g0)*0.08; lamp=w0+(lamp-w0)*0.08; } g0=g; w0=lamp; lx=v.x; lz=v.z;   /* (slowly within a picture, at once with a cut) */
    LU.gain.value=g; b.copy(bw).transformDirection(cam.matrixWorldInverse); LU.crew.value.set(b.x,b.y,b.z,lamp/ex); }; }
/* the sky's light and the camera's lamp, after the lamps are done */
const litEnd=(shine,K)=>`#include <lights_fragment_begin>
	{ vec3 mxN = geometryNormal, mxE = geometryViewDir, mxUp = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; float mxSky = 0.42 + 0.58 * mxSeen( normalize( mxN + 0.6 * mxUp ) );
	irradiance = mxWhite( irradiance, ${shine?'mix( 0.80, 0.3, step( 0.01, vSurf.z ) )':'0.90'} ) * ${K.a} * mxSky${shine?'':' * vec3( 1.07, 1.0, 0.92 )'};${shine?' if( vSurf.z < 0.01 ) irradiance *= mix( vec3( 1.10, 1.0, 0.89 ), vec3( 1.0 ), mxSky );':''}
	#if ( NUM_DIR_LIGHTS > 0 )
	vec3 mxSum = vec3( 0.0 ); for( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) mxSum += directionalLights[ i ].color;
	float mxFr = saturate( dot( mxN, mxE ) );
	vec3 mxWs = mxWhite( mxSum, 0.6 ), mxBk = normalize( mxUp - 0.80 * mxE ); float mxBn = saturate( dot( mxN, mxBk ) ) * mxSeen( mxBk ), mxDn = saturate( 0.30 - 0.70 * dot( mxN, mxUp ) );
	irradiance += mxWs * ( ${K.f} * ( 0.45 + 0.55 * mxFr ) * ( 0.35 + 0.65 * mxSeen( mxE ) ) + ${K.r} * mxBn ) + mxWs * vec3( 1.16, 0.96, 0.76 ) * ( ${K.b} * mxDn );
	irradiance += vec3( 1.02, 1.0, 0.95 ) * ( mxCrew.w * saturate( ( dot( mxN, mxCrew.xyz ) + 0.30 ) / 1.30 ) * mxSeen( mxCrew.xyz ) );${shine?`
	vec3 mxL = normalize( mxE + 0.42 * mxUp );
	reflectedLight.directSpecular += mxWs * ( ${K.f} * 0.75 * saturate( dot( mxN, mxL ) ) * ( 0.35 + 0.65 * mxSeen( mxL ) ) * BRDF_GGX( mxL, mxE, mxN, material ) + ${K.r} * mxBn * BRDF_GGX( mxBk, mxE, mxN, material ) );`:""}
	#endif
	}`;
/* the body: one physically based material; each vertex says how rough it is, whether it is metal and how much it is skin (the light wraps round skin and warms in its shade) */
const SKIN_DIRECT=K=>`
	vec3 mxC = mxWhite( directLight.color, 0.4 + 0.20 * vSurf.z ) * ( ${K.d} * mxSeen( directLight.direction ) );
	float dotNLr = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( dotNLr );
	vec3 irradiance = dotNL * mxC * 1.5;
	float mxW = vSurf.z * 0.42;
	vec3 mxIrr = dotNL * mxC;
	if( mxW > 0.0 ) { float wd = saturate( ( dotNLr + mxW ) / ( 1.0 + mxW ) ); float tm = saturate( wd * ( 1.0 - wd ) * 4.0 ); mxIrr = mxC * wd * mix( vec3( 1.0 ), vec3( 1.0, 0.62, 0.50 ), tm * tm * vSurf.z * 0.50 ); }`;
function patchDirect(chunk,body){ const a="\tfloat dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;"; if(chunk.indexOf(a)<0) return null; return chunk.replace(a,body); }
function litVertex(vs){ return vs.replace("#include <common>",LIT_V[0]).replace("#include <skinnormal_vertex>",LIT_V[1]); }
/* skin only: the white shirt throws light up under the chin, the lips and the nose; the blood keeps the shade warm */
const SKIN_BOUNCE=`
	{ irradiance *= mix( vec3( 1.0 ), vec3( 1.10, 1.035, 0.955 ), vSurf.z );
	#if ( NUM_DIR_LIGHTS > 0 )
	vec3 mxS = vec3( 0.0 ); for( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) mxS += directionalLights[ i ].color;
	float mxDn = saturate( 0.25 - dot( geometryNormal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) / 1.25;
	irradiance += mxWhite( mxS, 0.55 ) * 0.060 * mxDn * vSurf.z * vec3( 1.08, 0.92, 0.80 );
	#endif
	}`;
function skinMaterial(THREE,tex,lite,LU){ const K=LAMP;
  const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,metalness:0,envMapIntensity:0.15});
  m.polygonOffset=true; m.polygonOffsetFactor=1; m.polygonOffsetUnits=0;   /* (triangles seen edge-on step back a little: none of them shines through from behind at a single point) */
  m.onBeforeCompile=sh=>{ sh.uniforms.mxCrew=LU.crew; sh.uniforms.mxGain=LU.gain;
    sh.vertexShader=litVertex(sh.vertexShader).replace("attribute vec4 aVis;","attribute vec3 aSurf;\nvarying vec3 vSurf;\nattribute vec4 aVis;").replace("#include <begin_vertex>","#include <begin_vertex>\nvSurf = aSurf;");
    let pd=patchDirect(THREE.ShaderChunk.lights_physical_pars_fragment,SKIN_DIRECT(K));
    if(pd) pd=pd.replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );","reflectedLight.directDiffuse += mxIrr * BRDF_Lambert( material.diffuseColor );");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vSurf;\n"+LIT_F).replace("#include <roughnessmap_fragment>","float roughnessFactor = vSurf.x * mix( 0.52, 1.0, vSurf.z > 0.01 ? sampledDiffuseColor.a : 1.0 );   // (the picture's fourth number: on skin where it shines, on cloth the height of its folds)")
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
	{ vec2 mxU = dFdx( vMapUv ), mxW = dFdy( vMapUv ); vec3 mxSx = dFdx( - vViewPosition ), mxSy = dFdy( - vViewPosition );
	vec2 mxDh = ( vec2( texture2D( map, vMapUv + mxU ).a, texture2D( map, vMapUv + mxW ).a ) - sampledDiffuseColor.a ) * 0.012 * step( vSurf.z, 0.01 );
	vec3 mxR1 = cross( mxSy, normal ), mxR2 = cross( normal, mxSx ); float mxDe = dot( mxSx, mxR1 );
	normal = normalize( abs( mxDe ) * normal - sign( mxDe ) * ( mxDh.x * mxR1 + mxDh.y * mxR2 ) + normal * 1e-12 ); }`).replace("#include <metalnessmap_fragment>","float metalnessFactor = vSurf.y;").replace("#include <lights_fragment_begin>",litEnd(true,K)+SKIN_BOUNCE).replace("#include <lights_fragment_maps>",MAPS_F).replace("#include <opaque_fragment>",IRIS_F);
    if(pd) sh.fragmentShader=sh.fragmentShader.replace("#include <lights_physical_pars_fragment>",pd);
  };
  m.customProgramCacheKey=()=>"mx-lady-b9-skin"+(lite?"-lo":"");
  return m; }
/* the hair: strands (see-through at their edges), their own sheen along the strand (two bands: a white one and a coloured one further down) and the light that comes through them from behind */
function hairMaterial(THREE,tex,lite,P,LU,soft){ const K=LAMP;
  const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:0.62,metalness:0,side:THREE.DoubleSide,alphaTest:0.34,envMapIntensity:0.15});
  m.alphaToCoverage=lite; if(soft){ m.transparent=true; m.depthWrite=false; } m.polygonOffset=true; m.polygonOffsetFactor=1; m.polygonOffsetUnits=0;
  const hc=P.hairHi, hi=P.hairLo.map((x,i)=>Math.pow(lerp(x,P.hairC[i],0.80),2.2).toFixed(3)).join(", ");
  m.onBeforeCompile=sh=>{ sh.uniforms.mxCrew=LU.crew; sh.uniforms.mxGain=LU.gain; sh.uniforms.mxCut=LU.cut;
    sh.vertexShader=litVertex(sh.vertexShader).replace("attribute vec4 aVis;","attribute vec3 aTan;\nvarying vec3 vTanV;\nattribute vec4 aVis;").replace("vVis = vec4(","vec3 mxT = aTan;\n\t#ifdef USE_SKINNING\n\tmxT = ( skinMatrix * vec4( aTan, 0.0 ) ).xyz;\n\t#endif\n\tvTanV = normalize( ( modelViewMatrix * vec4( mxT, 0.0 ) ).xyz );\n\tvVis = vec4(")
      /* the loose locks are drawn a few mm nearer to the eye than they lie (the length of their direction says how many): the closed hair below never cuts through them, and they lie over each other like tiles; where a fall is seen from its inside the order is turned round */
      .replace("#include <project_vertex>","#include <project_vertex>\n\t{ float mxB = min( length( aTan ) - 1.0, 1.0 ); if( mxB > 0.02 ) { float mxD = length( mvPosition.xyz ); mxB *= clamp( -9.0 * dot( normalize( transformedNormal ), mvPosition.xyz ) / mxD, -1.0, 1.0 ); gl_Position = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - mxB * 0.01 / mxD ), 1.0 ); } }");
    let lp=THREE.ShaderChunk.lights_physical_pars_fragment;
    const a="\treflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );";
    if(lp.indexOf(a)>=0) lp=lp.replace(a,`\tvec3 mxTt = normalize( vTanV ); vec3 mxH = normalize( directLight.direction + geometryViewDir );
	float mxT1 = dot( mxTt, normalize( mxH + geometryNormal * ( 0.22 + mxJit ) ) ), mxT2 = dot( mxTt, normalize( mxH - geometryNormal * ( 0.18 - mxJit ) ) );
	float mxS1 = pow( sqrt( max( 0.0, 1.0 - mxT1 * mxT1 ) ), 90.0 ), mxS2 = pow( sqrt( max( 0.0, 1.0 - mxT2 * mxT2 ) ), 24.0 );
	float mxWr = saturate( ( dot( geometryNormal, directLight.direction ) + 0.45 ) / 1.45 );
	reflectedLight.directSpecular += mxC * mxWr * ( 0.050 * mxS1 + 0.090 * mxS2 * vec3( ${hc[0].toFixed(3)}, ${hc[1].toFixed(3)}, ${hc[2].toFixed(3)} ) );
	reflectedLight.directDiffuse += mxC * pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 6.0 ) * 0.25 * material.diffuseColor;`);
    const pd=patchDirect(lp,"\tvec3 mxC = mxWhite( directLight.color, 0.4 ) * ( "+K.d+" * mxSeen( directLight.direction ) );\n\tfloat dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.52 ) / 1.52 );\n\tvec3 irradiance = dotNL * mxC * 0.62;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vTanV; uniform float mxCut;\nfloat mxJit = 0.0, mxIn = 0.0;   // (each strand tips the light its own way; mxIn: the inside of a fall)\n"+LIT_F.replace("return smoothstep(","float mxLo = 0.46 + 0.12 * mxIn; return mxLo + ( 1.0 - mxLo ) * smoothstep(")).replace("#include <map_fragment>",THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )","texture2D( map, vMapUv, 0.4 )")+"\n\tmxJit = ( sampledDiffuseColor.g - 0.42 ) * 0.26;   // (read a little softer: hairs finer than a pixel do not break up into beads)\n\t{ vec2 mxDx = dFdx( vMapUv ) * "+AT.toFixed(1)+", mxDy = dFdy( vMapUv ) * "+AT.toFixed(1)+"; diffuseColor.a *= 1.0 + 0.30 * clamp( 0.5 * log2( max( dot( mxDx, mxDx ), dot( mxDy, mxDy ) ) ), 0.0, 3.0 ); }").replace("#include <lights_fragment_begin>",litEnd(false,K)).replace("#include <lights_fragment_maps>",MAPS_F).replace("#include <opaque_fragment>",IRIS_F).replace("#include <lights_physical_pars_fragment>",pd||lp)
      /* the edges are soft: how much of a pixel the hairs cover goes to the several samples of the pixel (three.js alone would cut them hard) */
      .replace("#include <alphatest_fragment>","bool mxFz = vMapUv.x > 0.875 && vMapUv.y < 0.125;   // (the fuzz of the outline: it is there only where the hair turns away from the eye, and fades where it is itself seen edge-on)\n\tvec3 mxVd = normalize( vViewPosition );\n\tfloat mxEd = abs( dot( normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ), mxVd ) );\n\tif( mxFz ) diffuseColor.a *= ( 1.0 - smoothstep( 0.28, 0.55, abs( dot( normalize( vNormal ), mxVd ) ) ) ) * smoothstep( 0.10, 0.45, mxEd );\n\telse if( vMapUv.y < 0.1875 || ( vMapUv.y > 0.7825 && vMapUv.x < 0.625 ) ) diffuseColor.a *= smoothstep( 0.05, 0.24, mxEd );   // (a loose lock seen edge-on is no wire: it goes)\n\tbool mxLs = vMapUv.x > 0.5 && vMapUv.x < 0.75 && vMapUv.y > 0.7505 && vMapUv.y < 0.7815;   // (the lashes)\n\tif( ! gl_FrontFacing && ! mxFz && ! mxLs ) mxIn = 1.0 - smoothstep( 0.78, 0.95, vVis.w );   // (seen from behind: up on the crown it is hair like all the rest, in the falls it is their quiet inside)\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, vec3( "+hi+" ), 0.42 * mxIn ) * ( 1.0 + 0.02 * mxIn );\n\tfloat mxA = mxFz ? saturate( ( diffuseColor.a - 0.06 ) / 0.80 ) : saturate( ( diffuseColor.a - 0.14 ) / 0.46 );\n\t"+(lite?"if( mxA < mxCut ) discard;":soft?"if( mxA < 0.03 || mxA >= 0.80 ) discard;":"if( mxA < 0.80 ) discard;")+"\n\tdiffuseColor.a = mxA;").replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n\tif( ! gl_FrontFacing && dot( normal, mxVd ) < 1.0 - mxIn ) normal = - normal;   // (a lock that turns over is no dark hole: it takes the light of the hair round it)\n\tif( mxFz ) normal = normalize( normal * 0.6 + mxVd );").replace("#include <opaque_fragment>","{ float mxQ = dot( outgoingLight, vec3( 0.3, 0.6, 0.1 ) ) / max( 0.04, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), mxO = max( 0.0, mxQ - 0.42 ); outgoingLight *= ( mxQ - mxO + mxO / ( 1.0 + 2.2 * mxO ) ) / max( mxQ, 1e-4 ); }   // (light hair in full sun: its brightness runs out softly, the strands keep their drawing)\n\tgl_FragColor = vec4( outgoingLight, diffuseColor.a );");
  };
  m.customProgramCacheKey=()=>"mx-lady-h22-hair"+(lite?"-lo":soft?"-soft":"");
  return m; }

/* ---------------- the atlas: every colour she wears, drawn by code ---------------- */
function paintAtlas(X,P,o){
  const r=rng(hash("paint|"+P.seed)), R=RC, LITE=o.LITE;
  X.fillStyle="#808080"; X.fillRect(0,0,AT,AT);
  const rect=(rc,c)=>{ X.fillStyle=c; X.fillRect(rc[0],rc[1],rc[2],rc[3]); };
  /* the grain of skin and cloth: each pixel (or block of size) a little toward black or white (or col), by a seeded hash */
  const noise=(rc,amp,size,col,rn)=>{ const x0=rc[0]|0, y0=rc[1]|0, w=rc[2]|0, h=rc[3]|0, Dd=X.getImageData(x0,y0,w,h), d=Dd.data, sz=Math.max(1,Math.round(size)), seed=((rn||r)()*4294967296)>>>0, tc=col?[col[0]*255,col[1]*255,col[2]*255]:null;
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
  /* the teeth: a natural white, a little warmer to the sides, each softly rounded, no two quite alike, only a breath of a line between them, the gum's shade above */
  { const t=R.teeth, rt=rng(hash("teeth|"+P.seed)); let g=X.createLinearGradient(0,t[1],0,t[1]+t[3]); g.addColorStop(0,"#bf938a"); g.addColorStop(0.13,"#ddcfc4"); g.addColorStop(0.45,"#efe8de"); g.addColorStop(0.86,"#ece6dd"); g.addColorStop(1,"#d3cac1"); X.fillStyle=g; X.fillRect(t[0],t[1],t[2],t[3]); const E=[0]; for(let k=1;k<=5;k++) E.push(E[k-1]+[19.6,15.2,16.6,13.0,12.0][k-1]); const kx=62/E[4], cx=t[0]+t[2]*0.5, bt=t[1]+t[3];
    for(let k=0;k<4;k++) for(const sd of [-1,1]){ const x0=cx+sd*E[k]*kx, x1=cx+sd*E[k+1]*kx, m=(x0+x1)/2; blot(m,t[1]+t[3]*0.50,Math.abs(x1-x0)*0.50,t[3]*0.42,k===2?[0.945,0.905,0.845]:[0.970,0.950,0.915],0.16+0.12*rt()); if(k===1){ X.fillStyle="rgba(104,58,50,0.55)"; X.fillRect(Math.min(x0,x1),bt-1.6,Math.abs(x1-x0),2); }; }
    for(let k=0;k<4;k++) for(const sd of k?[-1,1]:[1]){ const x=cx+sd*E[k]*kx, al=0.125+0.030*k, h=t[3]*(0.070+0.035*rt()+(k>0?0.015:0)); for(const [w,q] of [[4.6,0.35],[1.8,0.60]]){ X.fillStyle="rgba(128,98,86,"+(al*q)+")"; X.fillRect(x-w/2,t[1]+4,w,t[3]-4); } X.fillStyle="rgba(120,74,64,0.34)"; X.beginPath(); X.moveTo(x-2.4,bt+1); X.quadraticCurveTo(x-0.3,bt-h*0.5,x,bt-h); X.quadraticCurveTo(x+0.3,bt-h*0.5,x+2.4,bt+1); X.closePath(); X.fill(); }
    g=X.createLinearGradient(t[0],0,t[0]+t[2],0); for(const [q,al] of [[0,0.90],[0.12,0.62],[0.25,0.24],[0.40,0],[0.60,0],[0.75,0.24],[0.88,0.62],[1,0.90]]) g.addColorStop(q,"rgba(96,58,49,"+al+")"); X.fillStyle=g; X.fillRect(t[0],t[1],t[2],t[3]); }

  /* ---- THE HEAD: skin, a TV make-up (soft contour, light and blush), the eyes' lines, the brows, the lips, the hair over the scalp ---- */
  const S=P.skin, KE=o.KE, rf=rng(hash("face|"+P.seed));   /* (the face has its own row of chances) */
  clip(R.head,()=>{
    const hd=R.head; rect(hd,rgb(S));
    const HL=headSDF(true), sf=(a,y)=>-0.06+hitOut(HL,a,y,-0.06,0,0,1,0.26), U=(a,y)=>o.headUV(a,y,sf(a,y));
    /* a soft spot on the face: its place and its size in metres (seen from the front) */
    const bm=(a,y,rx,ry,c,al,rot)=>{ const e=0.003, p=U(a,y), q=U(a+(a>0?-e:e),y), s=U(a,y-e), kx=clamp(Math.hypot(q[0]-p[0],q[1]-p[1])/e,600,3200), ky=clamp(Math.hypot(s[0]-p[0],s[1]-p[1])/e,600,3200); blot(p[0],p[1],rx*kx,ry*ky,c,al,rot); };
    /* a soft band through places of the face: round spots of w mm close together, fading out at both ends */
    const soft=(L,w,c,al)=>{ const n=(L.length-1)*3; for(let k=0;k<=n;k++){ const x=Math.min(L.length-1.001,k/n*(L.length-1)), i=x|0, u=x-i, p=U(lerp(L[i][0],L[i+1][0],u),lerp(L[i][1],L[i+1][1],u)); blot(p[0],p[1],w*2.0,w*1.8,c,al*0.80*Math.sin(PI*(0.14+0.72*k/n))); } };
    /* what colour skin has where: the forehead a little golden, the cheeks, the nose and the chin rosier, cooler below the eyes, along the jaw and on the neck */
    const tone=[[0.835,0.555,0.475],[0.905,0.745,0.620],[0.850,0.600,0.545],[0.775,0.640,0.560]]; for(let i=0;i<130;i++) blot(hd[0]+rf()*hd[2],hd[1]+rf()*hd[3],6+rf()*24,6+rf()*24,tone[(rf()*4)|0],0.05+rf()*0.055);
    bm(0,0.0520,0.0480,0.0240,[0.880,0.710,0.580],0.40); bm(0,0.0480,0.0260,0.0130,P.lite,0.10); bm(0,-0.0185,0.0125,0.0085,P.cheek,0.50); bm(0,0.0030,0.0028,0.0140,P.lite,0.08); bm(0,-0.0150,0.0030,0.0030,P.lite,0.10); for(const sd of [-1,1]) bm(sd*0.0088,-0.0150,0.0030,0.0062,[0.690,0.470,0.390],0.15,sd*0.12);
    bm(0,-0.0800,0.0150,0.0095,P.cheek,0.34); bm(0,-0.0790,0.0090,0.0050,P.lite,0.08); bm(0,-0.0650,0.0150,0.0044,[0.660,0.430,0.350],0.30); bm(0,-0.0638,0.0095,0.0024,[0.600,0.370,0.300],0.18); bm(0,-0.0355,0.0021,0.0050,P.shade,0.12);
    for(const sd of [-1,1]){
      bm(sd*0.0590,0.0330,0.0110,0.0200,[0.745,0.545,0.450],0.24); bm(sd*0.0400,-0.0700,0.0220,0.0130,[0.745,0.560,0.475],0.32,sd*0.6); bm(sd*0.0610,-0.0480,0.0100,0.0190,[0.690,0.475,0.385],0.24,sd*0.35);
      /* the make-up: blush high on the cheekbone, rising to the ear, a soft contour under it, light along its top */
      bm(sd*0.0540,-0.0125,0.0250,0.0140,P.cheek,0.35,sd*-0.42); bm(sd*0.0420,-0.0160,0.0190,0.0140,P.cheek,0.27); bm(sd*0.0545,-0.0310,0.0250,0.0108,[0.660,0.440,0.355],0.29,sd*-0.53); bm(sd*0.0530,-0.0005,0.0195,0.0088,P.lite,0.27,sd*-0.42);
      /* under the eye: cooler and a little darker, then light where the cheek begins */
      bm(sd*0.0305,-0.0010,0.0140,0.0048,[0.690,0.505,0.490],0.34,sd*0.10); soft([[sd*0.0180,-0.0030],[sd*0.0186,-0.0100],[sd*0.0190,-0.0170],[sd*0.0196,-0.0240],[sd*0.0206,-0.0330]],7.5,[0.965,0.740,0.600],0.34); bm(sd*0.0330,-0.0090,0.0150,0.0060,P.lite,0.06,sd*0.10);
      soft([[sd*0.0185,-0.0250],[sd*0.0232,-0.0330],[sd*0.0268,-0.0410]],4.4,P.shade,0.050); bm(sd*0.0262,-0.0484,0.0036,0.0046,P.shade,0.13); bm(sd*0.0042,-0.0350,0.0014,0.0050,P.lite,0.11);
      /* the wing of the nose: warmer, the crease behind it */
      bm(sd*0.0130,-0.0210,0.0052,0.0060,P.cheek,0.34); soft([[sd*0.0150,-0.0140],[sd*0.0172,-0.0185],[sd*0.0175,-0.0235],[sd*0.0152,-0.0280]],1.9,[0.64,0.405,0.335],0.13); }
    /* the fold between the jaw and the neck: the light the shirt throws up there */
    for(const sd of [-1,1]){ const J=[[0.0195,0.0720],[0.0285,0.0615],[0.0352,0.0480],[0.0421,0.0330],[0.0475,0.0180],[0.0510,0.0060]]; for(let k=0;k<=15;k++){ const x=Math.min(4.999,k/3), i=x|0, u=x-i, a=lerp(J[i][0],J[i+1][0],u), z=lerp(J[i][1],J[i+1][1],u), l=Math.hypot(a,z-0.010)||1, p=o.headUV(sd*(a-a/l*0.0070),jawY(z)-0.0010,z-(z-0.010)/l*0.0070); blot(p[0],p[1],13,8,[0.960,0.735,0.605],0.22*Math.sin(PI*(0.10+0.80*k/15))); } }
    /* the soft shade the jaw throws on the neck, from the throat to below the ear (places on this picture) */
    for(const sd of [-1,1]){ const J=[[256,457],[215,452],[180,445],[150,441],[120,437],[100,433],[85,426],[73,413],[64,400]], n=J.length-1; for(let k=0;k<=24;k++){ const x=Math.min(n-0.001,k/24*n), i=x|0, u=x-i; blot(hd[0]+256+sd*(256-lerp(J[i][0],J[i+1][0],u))*hd[2]/512,hd[1]+lerp(J[i][1],J[i+1][1],u)*hd[3]/512,27,18,[0.640,0.440,0.360],0.080*lerp(1,0.30,sst(0.30,0.72,k/24))*sst(1.06,0.80,k/24)); } }
    /* the nostrils: on the underside of the nose, slim, from beside the tip outward and back almost to the wings */
    for(const sd of [-1,1]){ const h0=hitIn(o.HF,0.0072,-0.0200,0.0966,0,-1,0,0.0110), at=(q,t)=>{ const u=Math.cos(t)*0.0043*q, w=Math.sin(t)*0.0021*q*(1-0.30*Math.cos(t)), a=0.0072-0.50*u+0.87*w, z=0.0966+0.87*u+0.50*w, h=clamp(hitIn(o.HF,a,-0.0200,z,0,-1,0,0.0110),h0-0.0020,h0+0.0009); return o.headUV(sd*a,-0.0200-h,z); };
      for(const [q,al] of [[1.24,0.06],[1.04,0.10],[0.84,0.13],[0.64,0.16],[0.44,0.16]]){ X.fillStyle=rgba([0.33,0.150,0.120],al); X.beginPath(); for(let k=0;k<=20;k++){ const p=at(q,k/20*TAU); if(k) X.lineTo(p[0],p[1]); else X.moveTo(p[0],p[1]); } X.closePath(); X.fill(); } }
    /* blood under the skin: small uneven spots, redder and paler, over the cheeks, the nose and the chin; fainter elsewhere */
    for(let i=0;i<210;i++){ const a=(rf()+rf()-1)*0.066, y=0.050-0.135*rf(), q=U(a,y), z=Math.max(gs(Math.abs(a),0.041,0.020)*gs(y,-0.014,0.022),gs(a,0,0.013)*gs(y,-0.016,0.013),gs(a,0,0.018)*gs(y,-0.079,0.012)), red=rf()<0.58; blot(q[0],q[1],2.6+4.6*rf(),2.2+3.8*rf(),red?[0.800,0.470,0.400]:[0.955,0.775,0.670],(0.030+0.055*rf())*(0.45+0.95*z)); }
    /* a few pale freckles over the nose and the cheeks */
    for(let i=0;i<80;i++){ const a=(rf()+rf()-1)*0.056, y=-0.0040-0.020*rf()+0.010*rf(), q=U(a,y); X.fillStyle="rgba(158,98,72,"+(0.05+0.13*rf())+")"; X.beginPath(); X.arc(q[0],q[1],0.40+0.45*rf(),0,TAU); X.fill(); }
    noise(hd,0.018,1.0,null,rf); noise(hd,0.010,3.0,null,rf);
    /* down the neck all this runs out: the skin of the chest, a texture of its own, goes on there without a line */
    { const y0=hd[1]+hd[3]*0.885, g=X.createLinearGradient(0,y0,0,hd[1]+hd[3]*0.978); g.addColorStop(0,rgba(S,0)); g.addColorStop(1,rgba(S,1)); X.fillStyle=g; X.fillRect(hd[0],y0,hd[2],hd[1]+hd[3]-y0); }
    /* round the eyes: a soft brown in the fold of the lid, more of it outside, light on the lid and under the arch of the brow; a fine line along the lashes that runs out softly */
    for(const sd of [-1,1]){ const E=(s,mm,up)=>{ const Xm=lerp(EM.x0,EM.x1,s); return U(sd*(EYE.a+Xm*KE),EYE.y+(lidY(clamp(s,0,1),up)+mm)*KE); }, row=(s0,s1,f,up)=>{ const L=[]; for(let k=0;k<=20;k++){ const s=lerp(s0,s1,k/20); L.push(E(s,f(s),up)); } return L; }, fold=s=>2.9+1.6*Math.sin(PI*clamp(s,0,1)), dk=[0.165,0.105,0.082];
      { const p=row(0,1,s=>0,true).concat(row(1,0,s=>0,false)); X.fillStyle=rgb([0.80,0.640,0.610]); X.beginPath(); p.forEach((q,i)=>i?X.lineTo(q[0],q[1]):X.moveTo(q[0],q[1])); X.closePath(); X.fill(); }
      { const veil=(n,s0,s1,mm,c,al,ry)=>{ for(let k=0;k<=n;k++){ const s=lerp(s0,s1,k/n), p=E(s,mm(s),true); blot(p[0],p[1],8.5,ry||3.7,c,al*sst(s0-0.03,s0+0.30,s)*sst(s1+0.03,s1-0.24,s)); } };
        for(let h=0;h<4;h++){ veil(12,-0.06,1.12,s=>fold(s)+0.4+h*1.5,[0.54,0.365,0.300],0.135*(1-h/4.6)); veil(8,0.42,1.20,s=>0.7+h*1.5,[0.43,0.280,0.230],0.105*(1-h/4.6)); } veil(8,0.45,1.10,s=>-0.9,[0.50,0.330,0.280],0.10,2.6); veil(14,0.02,1.04,s=>0.7,[0.36,0.235,0.190],0.09,1.4); }
      for(const [s0,s1,w,al] of [[0.02,1.05,2.8,0.06],[0.10,1.00,2.4,0.09],[0.20,0.92,2.0,0.09],[0.05,1.03,1.2,0.10],[0.13,0.97,1.2,0.14],[0.24,0.88,1.1,0.14]]) line(row(s0,s1,fold,true),w,[0.42,0.265,0.215],al);
      { const p=E(0.45,1.7,true); blot(p[0],p[1],12,3.2,P.lite,0.28); } bm(sd*(EYE.a-0.0172),EYE.y-0.0032,0.0034,0.0032,P.lite,0.09); bm(sd*0.0450,0.0262,0.0095,0.0026,P.lite,0.20,sd*-0.10);
      { const L=row(0.07,1.0,s=>0.30,true), n=L.length-1; for(let k=0;k<n;k++){ const u=k/n; line([L[k],L[k+1]],lerp(2.2,4.0,u),dk,0.13*sst(0,0.3,u)); line([L[k],L[k+1]],lerp(0.9,1.8,sst(0,0.70,u)),dk,lerp(0.40,0.66,sst(0,0.4,u))*lerp(1,0.55,sst(0.82,1,u))); } const e=E(1.0,0.25,true); line([L[n-1],e],1.1,dk,0.20); }
      line(row(0.36,1.0,s=>-0.55,false),1.5,[0.40,0.250,0.205],0.26); line(row(0.64,1.02,s=>-0.6,false),1.6,[0.32,0.200,0.165],0.22);
      for(let k=0;k<17;k++){ const s=lerp(0.24,0.98,(k+0.3*rf())/16.5), l=(1.2+1.3*s)*(0.75+0.5*rf()), p=E(s,-0.4,false), q=E(s+0.030*(s-0.3)+0.014*(rf()-0.5),-0.4-l,false); X.strokeStyle=rgba(dk,0.19); X.lineWidth=0.55; X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(q[0],q[1]); X.stroke(); } }
    /* the brows: a soft shade first, then many short hairs that stand up a little at the inner end, where they are few and fine, and lie along the gentle arch */
    for(const sd of [-1,1]){ const by=u=>0.0296+0.0044*sst(-0.15,0.68,u)-0.0050*sst(0.60,1.08,u), ba=u=>sd*lerp(0.0150,0.0535,u), th=u=>lerp(0.0046,0.0039,sst(0.25,0.68,u))*lerp(1,0.26,sst(0.58,1,u)), full=u=>sst(-0.10,0.36,u)*(1-0.42*sst(0.62,1,u));
      for(const [w,al] of [[1.55,0.10],[1.12,0.19],[0.72,0.23]]) for(let k=0;k<18;k++){ const u=(k+0.5)/18; line([U(ba(k/18),by(k/18)),U(ba((k+1)/18),by((k+1)/18))],th(u)*w*1850,P.brow,al*full(u)); }
      for(let i=0;i<(LITE?430:700);i++){ const u=Math.pow(rf(),0.90); if(rf()>full(u)) continue; const a=ba(u), y=by(u)+(rf()+rf()-1)*0.60*th(u), p=U(a,y), up=lerp(0.80,-0.42,sst(0.0,0.80,u))+(rf()-0.5)*0.42, l=(0.0021+0.0019*rf())*lerp(0.80,0.85,u), q=U(a+sd*Math.cos(up)*l,y+Math.sin(up)*l); X.strokeStyle=rgba(mix3(P.brow,rf()<0.55?[0.31,0.240,0.175]:P.hairC,0.60*rf()),(0.16+0.30*rf())*lerp(0.7,1,sst(0,0.3,u))); X.lineWidth=0.45+0.50*rf(); X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(q[0],q[1]); X.stroke(); } }
    /* the lips: a soft rose that melts into the skin at its edge and runs out at the corners; the upper one in shade, light on the fullness of the lower one, a soft light on the skin over the bow */
    { const N=36, top=[], bot=[], mid=[]; for(let k=0;k<=N;k++){ const a=lerp(-0.0244,0.0244,k/N); top.push(U(a,o.lipTop(a))); bot.push(U(a,o.lipBot(a))); mid.push(U(a,mouthY(a))); }
      soft([[-0.0105,o.lipTop(0.0105)+0.0018],[-0.0052,o.lipTop(0.0052)+0.0018],[0,o.lipTop(0)+0.0020],[0.0052,o.lipTop(0.0052)+0.0018],[0.0105,o.lipTop(0.0105)+0.0018]],2.0,P.lite,0.22); soft([[-0.0120,o.lipBot(0.0120)-0.0020],[0,o.lipBot(0)-0.0022],[0.0120,o.lipBot(0.0120)-0.0020]],3.0,P.shade,0.07);
      const path=(u,d)=>{ X.beginPath(); u.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1])); for(let k=N;k>=0;k--) X.lineTo(d[k][0],d[k][1]); X.closePath(); };
      path(top,bot); X.lineJoin="round"; for(const [w,al] of [[5.0,0.10],[3.4,0.20],[1.8,0.34]]){ X.strokeStyle=rgba(P.lip,al); X.lineWidth=w; X.stroke(); } X.fillStyle=rgba(P.lip,0.90); X.fill();
      X.save(); path(top,mid); X.clip(); { const p=U(0,o.lipTop(0)), q=U(0,MY), g=X.createLinearGradient(0,p[1]-2,0,q[1]+3); g.addColorStop(0,"rgba(180,92,98,0.04)"); g.addColorStop(1,"rgba(150,64,70,0.36)"); X.fillStyle=g; X.fillRect(p[0]-90,p[1]-8,180,60); } bm(-0.0050,-0.0452,0.0050,0.0014,[0.95,0.70,0.665],0.20); bm(0.0050,-0.0452,0.0050,0.0014,[0.95,0.70,0.665],0.20); X.restore();
      X.save(); path(top,bot); X.clip(); bm(0,-0.0556,0.0135,0.0036,[0.970,0.700,0.660],0.52); bm(-0.0015,-0.0550,0.0062,0.0017,[0.995,0.850,0.820],0.42); bm(0,-0.0602,0.0150,0.0022,[0.66,0.340,0.330],0.26); for(const sd of [-1,1]){ bm(sd*0.0215,-0.0492,0.0085,0.0080,[0.64,0.345,0.335],0.28); bm(sd*0.0248,-0.0487,0.0034,0.0040,S,0.40); }
      for(let i=0;i<54;i++){ const lo=rf()<0.6, a=(rf()+rf()-1)*0.0205, y0=mouthY(a), y1=lo?o.lipBot(a):o.lipTop(a), t0=0.12+0.34*rf(), t1=t0+0.22+0.36*rf(), a2=a*(1+0.05*rf())+(rf()-0.5)*0.0006, p=U(a,lerp(y0,y1,t0)), q=U(a2,lerp(y0,y1,Math.min(0.96,t1))); X.strokeStyle=rf()<0.72?"rgba(150,72,72,"+(0.015+0.034*rf())+")":"rgba(250,196,186,"+(0.02+0.05*rf())+")"; X.lineWidth=0.6+0.5*rf(); X.beginPath(); X.moveTo(p[0],p[1]); X.quadraticCurveTo((p[0]+q[0])/2+(rf()-0.5)*1.2,(p[1]+q[1])/2,q[0],q[1]); X.stroke(); } X.restore();
      line(mid.slice(4,N-3),2.4,[0.46,0.19,0.185],0.20); line(mid.slice(3,N-2),1.0,[0.40,0.17,0.160],0.16); line(mid.slice(5,N-4),1.0,[0.34,0.12,0.115],0.18); line(mid.slice(8,N-7),1.0,[0.34,0.12,0.115],0.20); }
    /* the hair over the scalp: its colour above the hairline, strokes running back; the line itself is soft and uneven */
    { const ys=hd[1], h=hd[3], uvOf=(th,el)=>[hd[0]+((sOfThP(th)+1)/2)*hd[2], ys+((84*D2R-el)/(140*D2R))*0.80*h];
      X.save(); X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+0.6*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); }
      X.lineTo(hd[0]+hd[2],ys); X.lineTo(hd[0],ys); X.closePath(); X.fillStyle=rgb(mix3(P.hairC,P.hairLo,0.30)); X.fill(); X.restore();
      for(let i=0;i<(LITE?1000:1700);i++){ const th=-PI+TAU*r(), el=o.hairline(th)+r()*70*D2R, p=uvOf(th,el); X.strokeStyle=rgba(r()<0.55?P.hairC:r()<0.6?P.hairHi:P.hairLo,0.25+0.35*r()); X.lineWidth=0.6+r()*0.8; X.beginPath(); X.moveTo(p[0],p[1]); X.lineTo(p[0]+(r()-0.5)*3,p[1]-4-r()*8); X.stroke(); }
      /* under the first locks lies their own shade: nothing light shows between their roots */
      for(const [d0,w0,al] of [[4.0,6,0.08],[6.0,8,0.12],[8.4,12,0.18]]){ X.strokeStyle=rgba(P.hairLo,al); X.lineWidth=w0; X.lineJoin="round"; X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+d0*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); } X.stroke(); }
      /* the edge melts into the skin: a soft veil first, then fine hairs that grow out of the skin in front of the line and lie back over it, few far out, many close to it */
      for(const [d0,w0,al] of [[0.4,5,0.30],[-0.6,7,0.20],[-1.8,9,0.13],[-3.2,11,0.085],[-4.8,13,0.05]]){ X.strokeStyle=rgba(mix3(P.hairC,P.hairLo,0.42),al); X.lineWidth=w0; X.lineJoin="round"; X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+d0*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); } X.stroke(); }
      for(const [d0,w0,al] of [[-1.5,10,0.10],[-3.5,14,0.085],[-6.0,18,0.065],[-9.0,22,0.045]]){ X.strokeStyle=rgba([0.660,0.475,0.370],al); X.lineWidth=w0; X.lineJoin="round"; X.beginPath(); for(let i=0;i<=160;i++){ const th=-PI+TAU*i/160, p=uvOf(th,o.hairline(th)+d0*D2R); if(i===0) X.moveTo(p[0],p[1]); else X.lineTo(p[0],p[1]); } X.stroke(); }
      for(let i=0;i<2600;i++){ const th=-PI+TAU*r(), at=Math.abs(th)/D2R, sg=th<0?-1:1, d0=5.6*Math.pow(r(),1.7), back=sst(14,46,at), l=(3.5+6*r())*(1-0.05*d0), dth=sg*l*lerp(0.35+0.5*r(),0.90+0.2*r(),back)*D2R, del=l*lerp(0.95,-0.10+0.35*r(),back)*D2R, e0=o.hairline(th)-d0*D2R, p=uvOf(th,e0), m=uvOf(th+dth*0.45,e0+del*0.62), q=uvOf(th+dth,e0+del); if(Math.abs(p[0]-q[0])>60) continue; X.strokeStyle=rgba(r()<0.6?mix3(P.hairC,P.hairLo,0.45*r()):mix3(P.hairC,S,0.30),(0.30+0.34*r())*(1-0.10*d0)); X.lineWidth=0.45+0.45*r(); X.beginPath(); X.moveTo(p[0],p[1]); X.quadraticCurveTo(m[0],m[1],q[0],q[1]); X.stroke(); } }
  });
  /* ---- the eye: the white (never pure: warm, greyer and rosier towards the corners, the upper lid's shade on it), the blue iris (fibres, lighter low down where the light falls through it, a dark soft rim), a wide pupil (it is evening), one small light ---- */
  clip(R.eye,()=>{ const e=R.eye, cx=e[0]+64, cy=e[1]+64; X.fillStyle="#cdc0b4"; X.fillRect(e[0],e[1],e[2],e[3]);
    let g=X.createRadialGradient(cx,cy,28,cx,cy,60); g.addColorStop(0,"rgba(132,92,80,0)"); g.addColorStop(0.36,"rgba(146,104,90,0.26)"); g.addColorStop(0.72,"rgba(140,88,76,0.62)"); g.addColorStop(1,"rgba(120,66,60,0.85)"); X.fillStyle=g; X.fillRect(e[0],e[1],e[2],e[3]);
    for(let i=0;i<8;i++){ const side=i&1?-1:1, an=(side<0?PI:0)+(rf()-0.5)*0.8, r0=40+rf()*9; X.strokeStyle="rgba(176,80,78,"+(0.05+0.07*rf())+")"; X.lineWidth=0.6; X.beginPath(); X.moveTo(cx+Math.cos(an)*62,cy+Math.sin(an)*62); X.quadraticCurveTo(cx+Math.cos(an+0.15)*(r0+10),cy+Math.sin(an+0.15)*(r0+10),cx+Math.cos(an+0.08)*r0,cy+Math.sin(an+0.08)*r0); X.stroke(); }
    /* the iris: 11.8 mm across, as a real one; a dark soft rim, a clear blue ring, a middling pupil: from two metres away these are one or two points of the picture each, so each is drawn plainly */
    const ir=22.2; g=X.createRadialGradient(cx,cy,ir-3.4,cx,cy,ir+2.0); g.addColorStop(0,"rgba(18,30,52,0.95)"); g.addColorStop(0.55,"rgba(24,38,62,0.62)"); g.addColorStop(1,"rgba(70,80,98,0)"); X.fillStyle=g; X.beginPath(); X.arc(cx,cy,ir+2.0,0,TAU); X.fill();
    g=X.createRadialGradient(cx,cy,7,cx,cy,ir); g.addColorStop(0,rgb(P.irisIn,0.78)); g.addColorStop(0.36,rgb(P.irisIn,1.0)); g.addColorStop(0.66,rgb(mix3(P.iris,P.irisIn,0.62),1.0)); g.addColorStop(0.86,rgb(P.iris,0.86)); g.addColorStop(1,rgb(P.iris,0.42)); X.fillStyle=g; X.beginPath(); X.arc(cx,cy,ir-0.8,0,TAU); X.fill();
    for(let i=0;i<230;i++){ const an=rf()*TAU, a0=9+rf()*3, a1=Math.min(ir-2.2,a0+4+rf()*11); X.strokeStyle=rf()<0.5?rgba(P.iris,0.24,0.74):rgba(P.irisIn,0.34,1.10); X.lineWidth=0.5+rf()*0.6; X.beginPath(); X.moveTo(cx+Math.cos(an)*a0,cy+Math.sin(an)*a0); X.lineTo(cx+Math.cos(an+0.05)*a1,cy+Math.sin(an+0.05)*a1); X.stroke(); }
    X.save(); X.beginPath(); X.arc(cx,cy,ir-2.4,0,TAU); X.clip(); blot(cx+1,cy+14,17,9,[0.70,0.88,1.0],0.45); X.restore();
    const px=cx-1.8; g=X.createRadialGradient(px,cy,6.0,px,cy,8.6); g.addColorStop(0,"rgba(9,10,14,1)"); g.addColorStop(0.55,"rgba(9,10,14,0.90)"); g.addColorStop(1,"rgba(9,10,14,0)"); X.fillStyle=g; X.beginPath(); X.arc(px,cy,8.6,0,TAU); X.fill();
    /* the shade of the upper lid and its lashes over the top of the ball, a little of the lower lid's below */
    g=X.createLinearGradient(0,cy-30,0,cy-1); g.addColorStop(0,"rgba(46,27,25,0.80)"); g.addColorStop(0.36,"rgba(46,27,25,0.42)"); g.addColorStop(0.70,"rgba(46,27,25,0.12)"); g.addColorStop(1,"rgba(46,27,25,0)"); X.fillStyle=g; X.fillRect(e[0],e[1],e[2],63); g=X.createLinearGradient(0,cy+18,0,cy+31); g.addColorStop(0,"rgba(120,70,62,0)"); g.addColorStop(1,"rgba(120,70,62,0.36)"); X.fillStyle=g; X.fillRect(e[0],cy+18,e[2],46);
    /* the light: the lens stands on her left */
    blot(cx-7.6,cy-8.4,5.4,5.0,[1,1,1],0.60); X.fillStyle="rgba(255,255,255,0.97)"; X.beginPath(); X.ellipse(cx-7.6,cy-8.4,3.1,2.7,0.3,0,TAU); X.fill(); });
  /* ---- the upper lashes: one band along the lid (root at the bottom of the picture): dark and closed at the root, then single hairs that lean outward in small groups and thin out ---- */
  X.clearRect(R.lash[0],R.lash[1],R.lash[2],R.lash[3]); clip(R.lash,()=>{ const q=R.lash, rl=rng(hash("lash|"+P.seed)), y0=q[1]+q[3]; let g=X.createLinearGradient(0,y0-q[3]*0.44,0,y0); g.addColorStop(0,"rgba(60,40,31,0)"); g.addColorStop(0.50,"rgba(66,45,35,0.42)"); g.addColorStop(0.84,"rgba(60,40,32,0.94)"); g.addColorStop(1,"rgba(60,40,32,1)"); X.fillStyle=g; X.fillRect(q[0],q[1],q[2],q[3]);
    X.fillStyle="rgb(56,37,29)"; for(let k=0;k<74;k++){ const u=(k+0.5+0.6*(rl()-0.5))/74, x=q[0]+u*q[2], gr=Math.sin(k*2.1)*2.2, h=q[3]*lerp(0.50,0.97,sst(0,0.55,u))*(0.80+0.20*rl()), ln=lerp(-2,11,u)+gr; X.beginPath(); X.moveTo(x-1.25,y0); X.quadraticCurveTo(x-0.9+ln*0.25,y0-h*0.55,x+ln,y0-h); X.quadraticCurveTo(x+0.9+ln*0.25,y0-h*0.55,x+1.25,y0); X.fill(); } });

  /* ---- skin: the ear, the neck and chest, the arms, the hands, the nails ---- */
  const skinBase=(rc,n,rn)=>{ const r1=rn||r; rect(rc,rgb(S)); for(let i=0;i<n;i++) blot(rc[0]+r1()*rc[2],rc[1]+r1()*rc[3],8+r1()*24,8+r1()*24,r1()<0.5?[0.80,0.57,0.49]:[0.91,0.75,0.65],0.03+r1()*0.035); };
  /* (the ear: seen on its own plane; the right edge stays plain skin) its hollows are shaded from its own relief: each place against the mean height round it; a rosy rim and lobe, the soft dark of the hole behind the flap */
  clip(R.skin,()=>{ const c=R.skin, w0=Math.round(c[2]*0.94), h0=c[3], H=new Float32Array(w0*h0), sp=(w,v,rx,ry,cl,al)=>{ const e=earUV(w,v); blot(c[0]+e[0]*c[2],c[1]+e[1]*c[3],ry*c[2]*15,rx*c[3]*22.9,cl,al); };
    skinBase(c,10,rf); X.fillStyle=rgba(P.cheek,0.13); X.fillRect(c[0],c[1],c[2],c[3]); sp(0.001,-0.0195,0.0095,0.0085,P.cheek,0.30); sp(0.004,0.0210,0.0110,0.0070,P.cheek,0.24); sp(0.016,0.004,0.0050,0.0130,P.cheek,0.16);
    for(let y=0;y<h0;y++) for(let x=0;x<w0;x++){ const v=0.0310-((x+0.5)/c[2]-0.02)/0.90*0.0600, w=((y+0.5)/c[3]-0.02)/0.96*0.0420-0.0165; H[y*w0+x]=1000*earH(w,v)*sst(1.12,0.98,Math.hypot(w,v)/earR(Math.atan2(v,w))); }
    const Dd=X.getImageData(c[0],c[1],w0,h0), d=Dd.data; for(let y=0;y<h0;y++) for(let x=0;x<w0;x++){ let m=0, n=0; for(let j=-5;j<=5;j+=1) for(let i=-6;i<=6;i+=2){ const yy=y+j, xx=x+i; if(yy<0||yy>=h0||xx<0||xx>=w0) continue; m+=H[yy*w0+xx]; n++; } const q=m/n-H[y*w0+x], k=clamp(q*0.19,0,0.52), l=clamp(-q*0.10,0,0.24), z=(y*w0+x)*4; for(let u=0;u<3;u++){ const sh=[0.50,0.27,0.215][u]*255; d[z+u]+=(sh-d[z+u])*k; d[z+u]+=([0.95,0.80,0.70][u]*255-d[z+u])*l; } } X.putImageData(Dd,c[0],c[1]);
    sp(-0.0040,-0.0030,0.0062,0.0082,[0.44,0.215,0.175],0.42); sp(-0.0066,-0.0058,0.0030,0.0042,[0.20,0.080,0.065],0.62);
    noise(c,0.016,1.0,null,rf); });
  clip(R.chest,()=>{ const c=R.chest; skinBase(c,40); blot(c[0]+c[2]*0.5,c[1]+c[3]*0.50,c[2]*0.22,c[3]*0.30,[0.90,0.60,0.52],0.10);
    /* the shade the neck band lays on the skin (where it lies: worked out for every column), darker under the cloth */
    const E=o.chestE||[1,1], Y=o.chestY||[[0,1.4],[1,1.2]], n=E.length-1, px=u=>c[0]+3+u*(c[2]-6), py=v=>c[1]+3+v*(c[3]-6), vOf=y=>{ let k=0; while(k<Y.length-2&&Y[k+1][1]>y) k++; return lerp(Y[k][0],Y[k+1][0],clamp((Y[k][1]-y)/((Y[k][1]-Y[k+1][1])||1e-6),0,1)); };
    X.lineJoin="round"; X.fillStyle=rgba(P.shade,0.55); X.beginPath(); X.moveTo(px(0),py(1.1)); for(let i=0;i<=n;i++) X.lineTo(px(i/n),py(E[i])+3); X.lineTo(px(1),py(1.1)); X.fill(); for(const [w,a] of [[26,0.07],[17,0.09],[10,0.12],[5,0.14]]){ X.strokeStyle=rgba(P.shade,a); X.lineWidth=w; X.beginPath(); for(let i=0;i<=n;i++) X.lineTo(px(i/n),py(E[i])+2); X.stroke(); }
    /* (the collar bones: light along their crest, a soft shade in the hollow above and right below them and in the pit between; a fine crease round the neck; over the breast bone the skin is a little warmer) */
    const glow=(L,w,c,al)=>{ const S=[0]; for(let k=1;k<L.length;k++) S.push(S[k-1]+Math.hypot(L[k][0]-L[k-1][0],L[k][1]-L[k-1][1])); const T=S[S.length-1]||0, n=Math.max(3,Math.ceil(T/(w*0.24))); if(L.length>1) for(let k=0,j=0;k<=n;k++){ const s=k/n*T; while(j<L.length-2&&S[j+1]<s) j++; const u=clamp((s-S[j])/((S[j+1]-S[j])||1e-6),0,1); blot(lerp(L[j][0],L[j+1][0],u),lerp(L[j][1],L[j+1][1],u),w*0.72,w*0.72,c,al*0.36*Math.sqrt(Math.sin(PI*(0.03+0.94*k/n)))); } }, bone=a=>1.3470+0.225*clamp(a-0.0145,0,0.0655), run=(o,a0,a1,sd,h0)=>{ const L=[]; (E.pos||[]).forEach((Q,i)=>{ for(let k=0;k+1<Q.length;k++){ const p=Q[k], q=Q[k+1], h=a=>(h0||bone)(sd*a)+o, d=p[2]-h(p[1]), e=q[2]-h(q[1]); if(d>0&&e<=0){ const w=d/(d-e), a=sd*lerp(p[1],q[1],w); if(a>=a0&&a<=a1) L.push([px(i/n),py(lerp(p[0],q[0],w))]); break; } } }); return L; };
    blot(px(0.5),py(vOf(1.334)),24,20,[0.87,0.55,0.46],0.10); for(const [rx,ry,al] of [[13,17,0.13],[8,11,0.15]]) blot(px(0.5),py(vOf(1.3540)),rx,ry,P.shade,al);
    for(const [w,al,a0,a1] of [[9,0.06,-0.034,0.036],[4,0.06,-0.026,0.030]]) glow(run(0,a0,a1,1,a=>1.3895+1.2*a*a),w,P.shade,al);
    for(const sd of [-1,1]){ glow(run(0.0180,0.020,0.076,sd),25,P.shade,0.20); glow(run(-0.0100,0.014,0.068,sd),15,P.shade,0.12);
      glow(run(0.0012,0.008,0.076,sd),13,P.lite,0.23); }
    /* (no line between the breasts and no light on them: the neckline ends at the collar bones) */ });
  clip(R.arm,()=>{ const a=R.arm, q=rng(hash("arms|"+P.seed)), sv=s=>(s-SLV+0.03)/(0.5150-SLV+0.03), E=sv(0.2735), C=sv(0.2801), at=(u,v,rx,ry,c,al,rot)=>{ for(const w of [-1,0,1]) if(Math.abs((u+w-0.5)*a[2])<a[2]/2+Math.max(rx,ry)) blot(a[0]+a[2]*(u+w),a[1]+a[3]*v,rx,ry,c,al,rot); }, ln=(L,w,c,al)=>{ for(const e of [-1,0,1]) for(const [k,m] of [[2.2,0.40],[1,0.60]]) line(L.map(p=>[a[0]+a[2]*(p[0]+e),a[1]+a[3]*p[1]]),w*k,c,al*m); }, dab=(u,v,rx,ry,c,al,rot)=>{ X.fillStyle=rgba(c,al); for(const w of [-1,0,1]) if(Math.abs((u+w-0.5)*a[2])<a[2]/2+Math.max(rx,ry)){ X.beginPath(); X.ellipse(a[0]+a[2]*(u+w),a[1]+a[3]*v,rx,ry,rot||0,0,TAU); X.fill(); } }; skinBase(a,44);
    /* (u 0 = its front, a quarter = the inner side, half = its back, three quarters = the outer side; v down the arm) the outer side has seen the sun, the inner one is pale and cooler, the under side rosy */
    at(0.27,0.70,30,92,[0.895,0.715,0.630],0.36); at(0.26,0.20,28,60,[0.885,0.700,0.610],0.28); at(0.78,0.62,30,100,[0.765,0.570,0.465],0.34); at(0.74,0.16,26,52,[0.780,0.590,0.485],0.26); at(0.52,0.66,22,70,[0.835,0.595,0.515],0.18);
    /* the skin's own marbling: wide faint clouds, warm and cool, and very many small dabs; no single one is a stain */
    const tn=[[0.880,0.575,0.500],[0.905,0.735,0.585],[0.700,0.580,0.535],[0.945,0.800,0.710],[0.775,0.520,0.430]]; for(let i=0;i<20;i++) at(q(),q(),10+q()*13,13+q()*19,tn[i%5],0.08+q()*0.09); for(let g=0;g<10;g++){ X.fillStyle=rgba(tn[g%5],0.062+0.044*((g/5)|0)); X.beginPath(); for(let i=0;i<40;i++){ const x=a[0]+a[2]*q(), y=a[1]+a[3]*q(), rx=0.9+q()*2.8, r=q()*3; X.moveTo(x+rx*Math.cos(r),y+rx*Math.sin(r)); X.ellipse(x,y,rx,1.1+q()*4.0,r,0,TAU); } X.fill(); }
    /* the shape once more in tone: light along the biceps and along the muscle of the forearm, soft valleys beside them */
    at(0.02,0.20,13,44,P.lite,0.20); at(0.955,0.60,9,40,P.lite,0.20,0.10); at(0.835,0.60,5,38,P.shade,0.13,0.08); at(0.235,0.24,5,48,P.shade,0.12); at(0.765,0.24,5,46,P.shade,0.11); at(0.42,0.62,6,50,P.shade,0.09);
    /* the elbow: rosy, a little darker and drier round the bone, paler where the bone presses, small uneven folds */
    at(0.50,E,25,18,P.cheek,0.44); at(0.50,E+0.004,14,11,[0.715,0.465,0.400],0.34); at(0.50,E-0.004,5,4.5,P.lite,0.26); for(let i=0;i<6;i++){ const v=E-0.034+i*0.013, w=0.030+0.034*q(), j=(q()-0.5)*0.05, b=0.004+0.004*q(); ln([[0.50-w+j,v-b],[0.50-w*0.3+j,v+b*0.5],[0.50+w*0.4+j,v+b*0.3],[0.50+w+j,v-b*0.6]],1.3,[0.610,0.385,0.325],0.13+0.07*q()); }
    /* the crook: the fold itself, a soft red shade round it and two short fine lines beside it */
    at(0.0,C,24,9,[0.670,0.425,0.350],0.34); ln([[-0.215,C+0.010],[-0.11,C-0.001],[0,C-0.003],[0.11,C-0.001],[0.215,C+0.010]],1.3,[0.520,0.305,0.245],0.30); ln([[-0.17,C+0.030],[-0.05,C+0.019],[0.09,C+0.022]],1.1,[0.560,0.340,0.275],0.15); ln([[-0.06,C-0.020],[0.05,C-0.017],[0.16,C-0.026]],1.1,[0.560,0.340,0.275],0.13);
    /* fine fair hairs on the outer side of the forearm, freckles of every size where the sun gets, two small moles */
    for(let g=0;g<4;g++){ X.strokeStyle=rgba([0.965,0.845,0.700],0.085+0.025*g); X.lineWidth=0.62+0.10*(g&1); X.lineCap="round"; X.beginPath(); for(let i=0;i<42;i++){ const x=a[0]+a[2]*(0.55+0.42*q()), y=a[1]+a[3]*(0.49+0.44*q()), l=a[3]*(0.014+0.016*q()), d=a[2]*(0.010+0.030*q())*(q()<0.2?-1:1); X.moveTo(x,y); X.lineTo(x-d*0.4,y+l*0.5); X.lineTo(x-d,y+l); } X.stroke(); }
    for(let i=0;i<78;i++){ const u=q()<0.80?0.52+0.44*q():q(), v=0.10+0.86*q(), z=0.40+1.05*q()*q(); dab(u,v,z*1.15,z*(0.70+0.7*q()),[0.690+0.06*q(),0.480,0.375],0.08+0.20*q(),q()*3); } for(const [u,v,z,al] of [[0.812,0.655,0.95,0.50],[0.118,0.250,0.75,0.40]]){ dab(u,v,z*1.6,z*1.4,[0.560,0.360,0.280],0.26); dab(u,v,z,z*0.9,[0.420,0.255,0.190],al); }
    /* the wrist: on the inner side two cords, a blue shimmer of veins under the pale skin */
    for(const u of [0.215,0.272]) for(let i=0;i<5;i++){ at(u+0.010*(4-i)/4,0.80+0.05*i,2.4,9,P.lite,0.06+0.035*i); at(u+0.026+0.010*(4-i)/4,0.80+0.05*i,2.2,9,P.shade,0.04+0.025*i); } for(const [L,al] of [[[[0.12,0.62],[0.175,0.74],[0.150,0.85],[0.170,1.0]],0.13],[[[0.400,0.56],[0.340,0.70],[0.365,0.82],[0.325,1.0]],0.12],[[[0.24,0.66],[0.262,0.78],[0.240,0.88]],0.08],[[[0.70,0.60],[0.735,0.74],[0.705,0.88],[0.74,1.0]],0.07]]) L.slice(1).forEach((p,i)=>{ const M=[L[i],p].map(p=>[a[0]+a[2]*p[0],a[1]+a[3]*p[1]]); for(const w of [6.0,3.6,2.0]) line(M,w,[0.575,0.570,0.590],al*0.42*(i?0.75+0.4*q():0.45)); });
    /* (the soft shade of the sleeve's edge on the skin) */ { const y0=a[1]+a[3]*sv(SLV-0.003), y1=a[1]+a[3]*sv(SLV+0.012), g=X.createLinearGradient(0,y0,0,y1); g.addColorStop(0,rgba([0.500,0.315,0.250],0.42)); g.addColorStop(0.4,rgba([0.520,0.330,0.262],0.20)); g.addColorStop(1,rgba([0.560,0.360,0.285],0)); X.fillStyle=g; X.fillRect(a[0],y0,a[2],y1-y0); }
    /* (to the hand's own picture without a step) */ { const g=X.createLinearGradient(0,a[1]+a[3]*0.94,0,a[1]+a[3]*0.995); g.addColorStop(0,rgba(S,0)); g.addColorStop(1,rgba(S,0.85)); X.fillStyle=g; X.fillRect(a[0],a[1]+a[3]*0.94,a[2],a[3]*0.06); }
    /* the lines where the wrist bends, and the round bone on the little finger's side */ ln([[0.10,sv(0.5035)],[0.19,sv(0.5060)],[0.28,sv(0.5052)],[0.37,sv(0.5075)]],1.3,[0.620,0.410,0.345],0.17); ln([[0.14,sv(0.5115)],[0.26,sv(0.5130)],[0.40,sv(0.5120)]],1.2,[0.620,0.410,0.345],0.13); at(0.590,sv(0.5020),10,7,P.shade,0.30); at(0.572,sv(0.4935),6.5,5.5,P.lite,0.55); at(0.572,sv(0.4940),4,3.5,P.cheek,0.16); });
  clip(R.hand,()=>{ const h=R.hand, q=rng(hash("hands|"+P.seed)); skinBase(h,34); const dab=(x,y,rx,ry,c,al,rot)=>{ X.fillStyle=rgba(c,al); X.beginPath(); X.ellipse(x,y,rx,ry,rot,0,TAU); X.fill(); };
    /* above: the hand as one band round it (u: the thumb's side, the palm, the little finger's side, the back) from the wrist (v 0) to the knuckles (0.8) and the roots of the fingers; below on the left a finger, on the right the thumb: from the root to the tip, the pad at both edges, the back with the nail in the middle */
    const pU=u=>h[0]+1.9+u*252.2, pV=v=>h[1]+1.9+v*60.2, b2=(u,v,rx,ry,c,al,rot)=>{ for(const e of [-1,0,1]) if(Math.abs((u+e-0.5)*252)<128+rx) blot(pU(u+e),pV(v),rx,ry,c,al,rot); }, tn=[[0.885,0.590,0.515],[0.905,0.745,0.610],[0.750,0.610,0.550],[0.930,0.775,0.680]];
    X.save(); X.beginPath(); X.rect(h[0],h[1],256,64); X.clip(); b2(0.25,0.45,70,40,[0.905,0.695,0.615],0.42); b2(0.78,0.40,66,44,[0.775,0.580,0.480],0.30); for(let i=0;i<18;i++) b2(q(),q(),7+q()*12,5+q()*7,tn[(q()*4)|0],0.08+q()*0.09); const dabs=(n,x0,y0,w,h1,a1,a2,b1,b2)=>{ for(let g=0;g<8;g++){ X.fillStyle=rgba(tn[g&3],g<4?0.080:0.125); X.beginPath(); for(let i=0;i<n/8;i++){ const x=x0+q()*w, y=y0+q()*h1, rx=a1+q()*a2, r=q()*3; X.moveTo(x+rx*Math.cos(r),y+rx*Math.sin(r)); X.ellipse(x,y,rx,b1+q()*b2,r,0,TAU); } X.fill(); } }; dabs(152,h[0],h[1],256,64,1.2,3.2,0.8,1.8); b2(0.10,0.34,22,18,P.cheek,0.20); b2(0.40,0.34,18,18,P.cheek,0.14);
    for(let k=0;k<4;k++){ const u=(10+2*k)/18; /* the little finger's knuckle first: rosy, the skin paler where the bone presses, two or three short lines over it, no two alike */ b2(u,0.79,11,9,P.cheek,0.30); b2(u-0.004,0.750,7,5,P.lite,0.26); if(k<3) b2(u+0.0555,0.80,5,8,[0.620,0.420,0.350],0.20); for(let i=0;i<3;i++){ const v=0.735+0.045*i+0.012*q(), w=0.010+0.010*q(), j=(q()-0.5)*0.014; line([[pU(u-w+j),pV(v-0.012)],[pU(u+j),pV(v+0.008)],[pU(u+w+j),pV(v-0.006)]],1.0,[0.660,0.440,0.370],0.06+0.07*q()); }
      /* the cord from the wrist to it: a soft ridge, light on the thumb's side, a faint valley on the other */ const L=[[pU(0.700+0.030*k),pV(0.10)],[pU(lerp(0.700+0.030*k,u,0.55)),pV(0.45)],[pU(u),pV(0.73)]]; for(const [w,al] of [[7,0.040],[4,0.045]]){ line(L.slice(1).map(p=>[p[0]+1.5,p[1]]),w,P.lite,al); line(L.map(p=>[p[0]+1.5,p[1]]),w,P.lite,al*0.6); line(L.slice(1).map(p=>[p[0]-4,p[1]]),w,P.shade,al*0.5); } }
    /* two or three veins, soft ridges under the skin rather than lines: a cool shade with a light beside it, stronger here and weaker there */
    for(const [L,al] of [[[[0.606,0.72],[0.632,0.58],[0.664,0.47],[0.684,0.33],[0.704,0.06]],0.58],[[[0.842,0.68],[0.815,0.55],[0.808,0.42],[0.782,0.28],[0.755,0.04]],0.46],[[[0.728,0.68],[0.712,0.57],[0.684,0.42]],0.34]]) for(let i=0;i+1<L.length;i++){ const s=L.slice(i,i+2), m=0.55+0.45*q(); for(const [w,k] of [[6.5,0.055],[4.0,0.065],[2.4,0.050]]) line(s.map(p=>[pU(p[0]),pV(p[1])]),w,[0.560,0.525,0.530],al*k*m); line(s.map(p=>[pU(p[0])+3.2,pV(p[1])-0.6]),2.6,P.lite,al*0.10*m); }
    for(let i=0;i<22;i++){ const z=0.45+0.8*q()*q(); dab(pU(0.54+0.42*q()),pV(0.08+0.66*q()),z*1.2,z*0.8,[0.660,0.445,0.350],0.10+0.20*q(),0); }
    /* the lines of the palm */ for(const L of [[[0.045,0.62],[0.115,0.52],[0.162,0.32],[0.170,0.21]],[[0.10,0.66],[0.22,0.60],[0.38,0.50]],[[0.16,0.80],[0.28,0.72],[0.42,0.70]]]) for(const [w,al] of [[2.6,0.12],[1.2,0.20]]) line(L.map(p=>[pU(p[0]),pV(p[1])]),w,[0.660,0.400,0.330],al);
    { const g=X.createLinearGradient(0,h[1]+1,0,h[1]+9); g.addColorStop(0,rgba(S,0.85)); g.addColorStop(1,rgba(S,0)); X.fillStyle=g; X.fillRect(h[0],h[1],256,9); } for(const u of [0.889,0.95,1.0,1.056]) for(const v of [0.04,0.30,0.52]) b2(u,v,20,v<0.5?19:13,S,0.92); X.restore();
    for(const T of [0,1]){ const x0=h[0]+128*T, y0=h[1]+64, fx=x=>x0+1.9+x*124.2, fy=y=>y0+1.9+y*60.2, J=T?[0.42,0.72]:[0.325,0.695], N=T?[0.800,0.962,0.120]:[0.803,0.958,0.114]; X.save(); X.beginPath(); X.rect(x0,y0,128,64); X.clip();
      /* the pads rosy and paler, the back a little brown; rosy joints and tip */
      for(const y of [0,1]) for(const x of [0.12,0.36,0.60,0.84]) blot(fx(x),fy(y),24,15,[0.900,0.660,0.585],0.36); for(const x of [0.10,0.30,0.52,0.72]) blot(fx(x),fy(0.5),22,14,[0.795,0.600,0.500],0.18); dabs(80,x0,y0,128,64,1.0,2.8,0.8,2.1); blot(fx(0.97),fy(0),16,16,P.cheek,0.34); blot(fx(0.97),fy(1),16,16,P.cheek,0.34); blot(fx(0.99),fy(0.5),7,22,P.cheek,0.30);
      if(T){ const g=X.createLinearGradient(x0,0,x0+20,0); g.addColorStop(0,rgba(S,0.85)); g.addColorStop(1,rgba(S,0)); X.fillStyle=g; X.fillRect(x0,y0,20,64); }
      /* the skin over the joints: rosy, a pale button of bone, a few short lines of different length and bend (a finger laid the other way round shows other ones) */
      for(const [x,w,a,n] of [[J[0],9,0.46,4],[J[1],7,0.32,2]]){ blot(fx(x),fy(0.5),w,16,P.cheek,a*0.85); blot(fx(x-0.008),fy(0.485),w*0.55,7,P.lite,0.24); for(let i=0;i<n;i++){ const d=(i-(n-1)/2)*(n>2?0.021:0.024)+0.006*(q()-0.5), c=0.5+0.07*(q()-0.5), m=0.045+0.080*q(), b=-d*(0.35*q()-0.05); for(const [lw,k] of [[2.2,0.40],[0.9,0.60]]) line([[fx(x+d+b),fy(c-m)],[fx(x+d),fy(c-m*0.4)],[fx(x+d*0.9),fy(c+m*0.3)],[fx(x+d+b*0.7),fy(c+m)]],lw,[0.610,0.395,0.335],(0.09+0.12*q())*k*(T&&n>2?0.7:1)*1.2); }
        for(const e of [[0,0.20],[0.80,1]]) line([[fx(x),fy(e[0])],[fx(x),fy(e[1])]],1.6,[0.620,0.350,0.285],0.42); }
      /* the nail: bare, a little paler and pinker than the skin (no polish: a reporter at a race), round at its root, in its bed: a thin shade round it, the fold of skin before it a little lighter (its light comes from the shine, so every finger has another one) */
      { const [n0,n1,hw]=N, m=(fx(n0)+fx(n1))/2, ym=fy(0.5), way=g=>{ const a=fx(n0)-g, b=fx(n1)+g*0.6, y1=fy(0.5-hw)-g, y2=fy(0.5+hw)+g, r1=(y2-y1)*0.46, r2=(y2-y1)*0.34; X.beginPath(); X.moveTo(a+r1,y1); X.lineTo(b-r2,y1+0.6); X.quadraticCurveTo(b,y1+1,b,(y1+y2)/2); X.quadraticCurveTo(b,y2-1,b-r2,y2-0.6); X.lineTo(a+r1,y2); X.quadraticCurveTo(a,y2,a,(y1+y2)/2); X.quadraticCurveTo(a,y1,a+r1,y1); }, fill=(g,c,al)=>{ way(g); X.fillStyle=rgba(c,al); X.fill(); };
        blot(fx(n0)-3.5,ym,4,8,P.lite,0.30); fill(2.4,[0.620,0.390,0.330],0.14); fill(1.1,[0.540,0.300,0.260],0.36); fill(0,[0.845,0.640,0.590],1); X.save(); way(0); X.clip(); blot(m+1,ym,11,7.5,[0.905,0.735,0.690],0.55); for(const e of [-1,1]) blot(m,fy(0.5+e*hw),12,2.6,[0.700,0.480,0.445],0.42); blot(fx(n0),ym,2.6,7,[0.720,0.500,0.460],0.35); blot(fx(n1),ym,1.8,8,[0.930,0.700,0.680],0.40); X.restore(); }
      X.restore(); } });

  /* ---- THE HAIR (its own dice). Every picture of it is a field of single strands: they leave the root side by side, gather in bunches on their way and run together to points at the end; light and dark go by bunch and by hair, never in even stripes; v runs from the root to the end ---- */
  { const q=rng(hash("hairpaint|"+P.seed)), tint=t=>t<0?mix3(P.hairC,P.hairLo,Math.min(1.10,-t)):mix3(P.hairC,P.hairHi,Math.min(1,t));
    for(const rc of [R.hair,R.cardA,R.cardW,R.cardS,R.cardF]) X.clearRect(rc[0],rc[1],rc[2],rc[3]);
    const hair=(fx,y0,h,v0,v1,col,al,lw)=>{ X.strokeStyle=rgba(col,al); X.lineWidth=lw; X.beginPath(); for(let j=0;j<=8;j++){ const v=lerp(v0,v1,j/8); if(j) X.lineTo(fx(v),y0+v*h); else X.moveTo(fx(v),y0+v*h); } X.stroke(); };
    /* one strand of a lock: a thin blade that runs out into a point (o1: it also begins in one) */
    const blade=(fx,y0,h,v0,v1,col,al,lw,o1)=>{ const L=[]; X.fillStyle=rgba(col,al); X.beginPath(); for(let j=0;j<=8;j++){ const u=j/8, v=lerp(v0,v1,u), x=fx(v), y=y0+v*h, g=lw*0.5*Math.min(1,0.12+(1-u)*2.3)*(o1?Math.min(1,0.15+u*4):1); L.push(x+g,y); if(j) X.lineTo(x-g,y); else X.moveTo(x-g,y); } for(let j=8;j>=0;j--) X.lineTo(L[j*2],L[j*2+1]); X.closePath(); X.fill(); };
    /* o: n strands, bw the width of a bunch (the whole picture is 2 wide), pull how much they gather, ec how much of the bunches end early, rd how round the lock is (its middle lighter than its sides), hw half the width that is filled, ne how narrow its end is, t its tone, calm how quiet its upper part is, dk dark at the root, cb light and dark by bunch, cj by hair, bg a closed ground */
    const field=(rc,o)=>{ const x0=rc[0], y0=rc[1], w=rc[2], h=rc[3], BN=[], rd=(o.rd||0)*(0.15+0.95*q()), cm=0.8*(q()-0.5); for(let s=-1.05;s<1.05;){ const d=o.bw*(0.30+2.3*q()*q()), c=s+d*0.5; BN.push([c,q()-0.5,0.45+0.55*q(),(q()-0.5)*o.bw*0.55,2+3*q(),q()*TAU,1-(o.ec||0)*Math.pow(q(),1.6)-(o.bg?0:0.07*c*c)]); s+=d; }
      const near=s=>{ let b=BN[0]; for(const k of BN) if(Math.abs(k[0]-s)<Math.abs(b[0]-s)) b=k; return b; }, mid=x0+w/2, hw=v=>w*o.hw*lerp(0.86,1,sst(0,0.2,v))*lerp(1,o.ne,sst(0.55,1,v)), hb=v=>o.bg?w*0.5:hw(v);
      clip(rc,()=>{ X.lineCap="round"; if(o.bg){ X.fillStyle=rgb(o.bg); X.fillRect(x0,y0,w,h*0.90); for(let i=0;i<o.n0;i++){ const x=x0+q()*w, a=2*(q()-0.5), f=1+2*q(), p=q()*TAU, v0=q()<0.4?q()*0.6:0; blade(v=>x+a*Math.sin(v*f+p),y0,h,v0,Math.min(0.94,v0+0.45+0.6*q()),tint(-0.44+0.56*q()),0.50+0.35*q(),1.2+1.6*q(),true); }
          X.globalCompositeOperation="destination-out"; X.fillStyle="#000"; for(let i=0;i<430;i++){ const x=x0+q()*w, g=0.5+1.1*q()*q()+0.3*q(), b=y0+h*0.95, l=h*(0.02+0.27*q()); X.beginPath(); X.moveTo(x-g,b+1); X.quadraticCurveTo(x-g*0.7,b-l*0.6,x,b-l); X.quadraticCurveTo(x+g*0.7,b-l*0.6,x+g,b+1); X.closePath(); X.fill(); } X.globalCompositeOperation="source-over"; }
        /* the ground of a loose lock: its inside is closed down to where the bunches part (what lies between its strands is darker hair, not a hole) */
        if(o.gr) for(let i=0;i<o.gr;i++){ const c=1.36*(i+q())/o.gr-0.68, a=0.10*(q()-0.5), f=2+3*q(), p=q()*TAU; blade(v=>mid+hb(v)*(c+a*Math.sin(v*f+p)),y0,h,0.02+0.07*q(),0.56+0.30*q(),tint(-0.34+0.30*q()),1,w*1.36*o.hw*2.4/o.gr*(0.7+0.6*q()),true); }
        for(let i=0;i<o.n;i++){ const c=o.bg?q()*2.1-1.05:clamp((q()+q()+q())/1.45-1.034,-1,1), b=near(c), lay=i/o.n, wa=(q()-0.5)*o.wob, wf=2+4*q(), wp=q()*TAU, pt=q()<o.part, v0=pt?q()*0.55:q()*q()*0.035, v1=pt?Math.min(b[6],v0+0.25+0.5*q()):b[6]*(1-o.r1*q()*q()), t=o.t+b[1]*o.cb+(q()-0.5)*o.cj+(lay-0.55)*o.cl+rd*(0.30-(c-cm)*(c-cm));
          blade(v=>mid+hb(v)*(c+(b[0]-c)*Math.min(0.94,o.pull*b[2]*sst(o.pv,1,v)+0.46*sst(b[6]-0.26,b[6],v))+b[3]*Math.sin(v*b[4]+b[5])*sst(0.05,0.4,v)+wa*Math.sin(v*wf+wp)*(1-0.7*sst(0.7,1,v))),y0,h,v0,v1,tint(Math.max(pt?o.tl*0.55:o.tl,t)),o.al*(0.65+0.35*q()),o.lw*(0.6+0.8*q()),pt); }
        /* single hairs between and beyond the points */
        for(let i=0;i<o.n*0.16;i++){ const c=1.8*(q()-0.5), wa=(q()-0.5)*0.16, wf=2+3*q(), wp=q()*TAU, v0=0.35+0.35*q(), v1=0.80+0.18*q(); blade(v=>mid+hb(v)*(c+wa*Math.sin(v*wf+wp)),y0,h,v0,v1,tint(o.t+0.10+0.5*(q()-0.4)),0.55+0.30*q(),1.1+0.7*q(),true); }
        X.globalCompositeOperation="destination-out"; X.fillStyle="#000";
        if(!o.bg) for(let i=0;i<70;i++){ const x=x0+q()*w, g=0.4+1.1*q(), l=h*o.r0*(0.5+2.6*q()*q()); X.beginPath(); X.moveTo(x-g,y0-1); X.quadraticCurveTo(x-g*0.6,y0+l*0.6,x,y0+l); X.quadraticCurveTo(x+g*0.6,y0+l*0.6,x+g,y0-1); X.closePath(); X.fill(); }   /* (a loose lock begins hair by hair as well) */
        { const e=o.bg?0.034:o.r0, g=X.createLinearGradient(0,y0,0,y0+h*e); g.addColorStop(0,"rgba(0,0,0,1)"); g.addColorStop(0.30,"rgba(0,0,0,0.6)"); g.addColorStop(1,"rgba(0,0,0,0)"); X.fillStyle=g; X.fillRect(x0,y0,w,h*e); }   /* (it grows out of the skin: no edge at the root) */
        { const l=0.30, g=X.createLinearGradient(0,y0+h*(1-l),0,y0+h); g.addColorStop(0,"rgba(0,0,0,0)"); g.addColorStop(0.5,"rgba(0,0,0,0.10)"); g.addColorStop(1,"rgba(0,0,0,0.46)"); X.fillStyle=g; X.fillRect(x0,y0+h*(1-l),w,h*l); }
        { const l=0.018, g=X.createLinearGradient(0,y0+h*(1-l),0,y0+h); g.addColorStop(0,"rgba(0,0,0,0)"); g.addColorStop(0.75,"rgba(0,0,0,0.9)"); g.addColorStop(1,"rgba(0,0,0,1)"); X.fillStyle=g; X.fillRect(x0,y0+h*(1-l),w,h*l); }
        /* the crown is calm: up there the strands are close to one tone; the roots a little darker, the ends a little lighter */
        X.globalCompositeOperation="source-atop"; if(o.calm){ const g=X.createLinearGradient(0,y0,0,y0+h), m=mix3(P.hairC,P.hairLo,0.12); g.addColorStop(0,rgba(m,o.calm)); g.addColorStop(0.24,rgba(m,o.calm)); g.addColorStop(0.46,rgba(m,0)); X.fillStyle=g; X.fillRect(x0,y0,w,h); }
        const g=X.createLinearGradient(0,y0,0,y0+h); if(o.dk){ g.addColorStop(0,rgba(P.hairLo,0.40)); g.addColorStop(0.07,rgba(P.hairLo,0.26)); g.addColorStop(0.16,rgba(P.hairLo,0.10)); g.addColorStop(0.28,rgba(P.hairLo,0)); } g.addColorStop(0.50,rgba(P.hairHi,0)); g.addColorStop(1,rgba(P.hairHi,0.42)); X.fillStyle=g; X.fillRect(x0,y0,w,h); X.globalCompositeOperation="source-over"; }); };
    field(R.cardA,{n:640,n0:420,bw:0.085,pull:0.42,pv:0.35,hw:0.5,ne:1,t:-0.06,tl:-0.36,cb:0.26,cj:0.36,cl:0.18,al:0.88,lw:1.8,wob:0.020,part:0.32,ec:0.10,r1:0.10,calm:0.62,dk:1,bg:mix3(P.hairLo,P.hairC,0.52)});
    const loose=[]; for(let k=0;k<2;k++) loose.push([R.hair[0]+64*k,R.hair[1],64,R.hair[3]]); for(let k=0;k<4;k++) loose.push([R.cardW[0]+64*k,R.cardW[1],64,R.cardW[3]]);
    for(const rc of loose) field(rc,{n:120,bw:0.30,pull:0.52,pv:0.22,hw:0.425,ne:0.92,t:0.04,tl:-0.46,cb:0.56,cj:0.46,cl:0.22,al:0.95,lw:1.80,wob:0.10,part:0.24,ec:0.24,r1:0.26,rd:0.40,r0:0.045,calm:0.84,dk:1,gr:26});
    for(let k=0;k<6;k++) field([R.cardS[0]+64*k,R.cardS[1],64,R.cardS[3]],{n:60,bw:0.40,pull:0.48,pv:0.22,hw:0.41,ne:0.90,t:0.12,tl:-0.32,cb:0.30,cj:0.38,cl:0.20,al:0.95,lw:2.1,wob:0.12,part:k<4?0.22:0.45,ec:0.20,r1:0.28,rd:0.25,r0:k<4?0.11:0.20,calm:k<4?0.78:0.70,dk:k<4,gr:16});
    /* the fuzz: the left third of the picture are strands like all the others (that part stands inside the fall); out of them rise fine hairs at a slant and end in the open, no two alike, none of them long */
    for(let k=6;k<8;k++){ const rc=[R.cardS[0]+64*k,R.cardS[1],64,R.cardS[3]]; clip(rc,()=>{ X.lineCap="round"; X.fillStyle=rgb(mix3(P.hairLo,P.hairC,0.85)); X.fillRect(rc[0],rc[1]+3,14,rc[3]-6);
      for(let i=0;i<70;i++){ const x=25*Math.sqrt(q()), v0=0.02+0.75*q(), a=2.5*(q()-0.5); blade(v=>rc[0]+x+a*Math.sin(v*5+i),rc[1],rc[3],v0,Math.min(0.98,v0+0.15+0.5*q()),tint(-0.30+0.80*q()),0.8,1.5+1.5*q(),true); }
      for(let i=0;i<110;i++){ const far=i<82?0:0.1+0.9*q(), v0=0.02+0.80*q(), l=far?0.07+0.12*q():0.05+0.08*q(), H=far?12+24*far*far:4+10*q(), e=0.24+0.20*q(), c=tint(0.05+0.5*q()), al=far?0.74:0.60, x=v=>rc[0]+15+H*Math.sin(PI*e*clamp((v-v0)/l,0,1)); for(let z=0;z<3;z++) hair(x,rc[1],rc[3],v0+l*z/3,Math.min(0.97,v0+l*(z+1)/3+0.004),c,al*(1-0.26*z),(far?2.1-0.45*z:1.5-0.35*z)*(0.8+0.4*q())); }
      X.globalCompositeOperation="destination-out"; for(const [a,b] of [[0,0.16],[1,0.84]]){ const g=X.createLinearGradient(0,rc[1]+rc[3]*a,0,rc[1]+rc[3]*b); g.addColorStop(0,"rgba(0,0,0,1)"); g.addColorStop(0.35,"rgba(0,0,0,0.7)"); g.addColorStop(1,"rgba(0,0,0,0)"); X.fillStyle=g; X.fillRect(rc[0],rc[1]+rc[3]*Math.min(a,b),rc[2],rc[3]*0.16); } X.globalCompositeOperation="source-over"; }); }   /* (it begins and ends softly) */
    /* the parting: a thin soft line of skin, fine roots leave it on both sides and lie back (128 along it, 48 across) */
    clip([R.cardF[0],R.cardF[1],R.cardF[2],48],()=>{ const x0=R.cardF[0], y0=R.cardF[1]; X.fillStyle=rgb(mix3(P.hairLo,P.hairC,0.55)); X.fillRect(x0,y0,128,48); for(const [w,a] of [[7,0.16],[4,0.26],[2.2,0.36]]){ X.strokeStyle=rgba(mix3(P.skin,P.hairLo,0.30),a); X.lineWidth=w; X.beginPath(); X.moveTo(x0,y0+24); for(let x=8;x<=128;x+=8) X.lineTo(x0+x,y0+24+0.8*Math.sin(x*0.09)); X.stroke(); }
      for(let i=0;i<620;i++){ const x=x0-12+q()*140, s=q()<0.5?-1:1, a=q()*q()*3.5, l=8+16*q(); X.strokeStyle=rgba(tint(-1.0+1.15*q()),0.22+0.30*q()); X.lineWidth=0.5+0.4*q(); X.beginPath(); X.moveTo(x,y0+24+s*a); X.lineTo(x+4+6*q(),y0+24+s*(a+l)); X.stroke(); }
      X.globalCompositeOperation="destination-out"; for(let i=0;i<48;i++){ const y=y0+i, l=7+9*q(), g=X.createLinearGradient(x0,0,x0+l,0); g.addColorStop(0,"rgba(0,0,0,1)"); g.addColorStop(0.45,"rgba(0,0,0,0.9)"); g.addColorStop(1,"rgba(0,0,0,0)"); X.fillStyle=g; X.fillRect(x0,y,l,1); } X.globalCompositeOperation="source-over"; });   /* (its front end runs out into the skin) */
    /* the front edge: fine hairs out of the skin (below) back under the locks (above); steep over the forehead, lying down towards the ear (to the right) */
    clip([R.cardF[0],R.cardF[1]+48,128,32],()=>{ const x0=R.cardF[0], y0=R.cardF[1]+48; for(let i=0;i<440;i++){ const u=(i+2*q())/440*1.08-0.04, far=Math.pow(q(),1.9), dx=lerp(5,24,sst(0.25,0.75,u))*(0.7+0.6*q()), yb=y0+8+22*far, x=x0+u*128; X.strokeStyle=rgba(mix3(P.hairC,P.hairLo,0.05+0.62*q()),(0.72-0.48*far)*(0.6+0.4*q())); X.lineWidth=0.7+0.6*q(); X.beginPath(); X.moveTo(x,yb); X.quadraticCurveTo(x+dx*0.35,yb-(yb-y0)*0.55,x+dx,y0-2); X.stroke(); } }); }

  /* ---- THE T-SHIRT: white, tight: soft drawn folds: from the bust to the armpits, down to the waist, small ones where the waist bends; the seams at the sides, the hem's double stitch ---- */
  const C=[P.shirt[0]*0.985,P.shirt[1]*1.008,P.shirt[2]*1.004], sh=[0.705,0.690,0.655], shW=[0.775,0.765,0.735], shD=[0.545,0.530,0.495], wm=[C[0]*1.035,C[1]*0.995,C[2]*0.880];   /* (its shade: neutral to warm, never blue; the lamps bring red from the ground, the film a little blue; wm: a warm wash for places that only the sky lights) */
  clip(R.shirt,()=>{ const s=R.shirt; rect(s,rgb(C)); const sOf=th=>{ let lo=-1, hi=1; for(let k=0;k<22;k++){ const m=(lo+hi)/2; if(PI*m*(0.58+0.42*m*m)<th) lo=m; else hi=m; } return (lo+hi)/2; };
    const U=(th,y)=>[s[0]+(sOf(th)+1)/2*s[2], s[1]+(1-clamp((y-HEMY)/(1.215-HEMY),0,1.9)/2)*s[3]];
    for(const sd of [-1,1]){ /* the side seam */ const a=U(sd*96*D2R,HEMY), b=U(sd*93*D2R,1.05), c=U(sd*92*D2R,1.21); line([a,b,c],1.0,sh,0.55); }
    /* the shade where something lies on her or hangs close: the cord, the lock of hair, the forearm and the cards, the upper arm */
    { const onS=p=>{ const th=Math.atan2(p[0],p[2]+0.006), t=p[1]<=1.215?(p[1]-HEMY)/(1.215-HEMY):1+Math.atan2(p[1]-1.215,Math.hypot(p[0],p[2]+0.006))/(84*D2R); return [s[0]+3+(sOf(th)+1)/2*(s[2]-6), s[1]+3+(1-clamp(t,0,2)/2)*(s[3]-6)]; };
      for(const W of o.strap||[]){ const L=W.map(onS), n=L.length; for(const [w,a,dy] of [[22,0.07,3.2],[16,0.12,2.2],[12.5,0.22,1.4],[10,0.30,0.9]]) for(let k=0;k+1<n;k++){ const fr=W[k][1]<1.20?0.55:1; if(W[k][1]<1.12||Math.abs(L[k][0]-L[k+1][0])>40) continue; X.lineCap="butt"; X.strokeStyle=rgba(shD,a*fr); X.lineWidth=w; X.beginPath(); X.moveTo(L[k][0],L[k][1]+dy); X.lineTo(L[k+1][0],L[k+1][1]+dy); X.stroke(); } }
      for(const W of o.lock||[]){ if(W.length<2) continue; const L=W.map(onS); { const U1=W.filter(p=>p[1]>1.205).map(onS); if(U1.length>1) for(const [w,a] of [[74,0.09],[56,0.11],[38,0.12]]) line(U1,w,wm,a); } for(const [w,a] of [[38,0.018],[28,0.024],[19,0.030]]) { X.lineCap="round"; X.lineJoin="round"; X.strokeStyle=rgba([0.560,0.520,0.450],a); X.lineWidth=w; X.beginPath(); L.forEach((q,k)=>k?X.lineTo(q[0],q[1]):X.moveTo(q[0],q[1])); X.stroke(); } }
      for(const [w,a] of [[56,0.12],[40,0.16],[26,0.18]]){ line([onS([-0.074,1.352,-0.004]),onS([-0.094,1.320,0.004]),onS([-0.112,1.284,0.010])],w,wm,a); line([onS([-0.140,1.218,0.030]),onS([-0.140,1.186,0.018])],w*0.55,wm,a); }   /* (between the lock and her left sleeve; beside its hem) */
      const soft=(a0,y0,a1,y1,w,al)=>{ const p=U(a0*D2R,y0), q=U(a1*D2R,y1); for(let k=0;k<4;k++) line([p,q],w*(1-0.2*k),shD,al*0.3); };
      soft(-104,1.010,-16,1.004,20,0.30); soft(-18,1.002,16,1.010,16,0.18); for(const sd of [-1,1]) soft(sd*100,1.200,sd*104,1.075,26,0.24); }
    /* over the waistband the cloth looks up at the sky: her arm's warm light on it */
    for(const [w,a] of [[50,0.16],[38,0.20],[26,0.24]]) line([U(-44*D2R,1.014),U(30*D2R,1.014)],w,wm,a);
    /* between the bust and the waist: the cloth hangs free, a little shade */
    { const a=U(0,1.105); blot(a[0],a[1],s[2]*0.115,s[3]*0.075,shW,0.30); }
    for(const [y,w,a] of [[HEMY+0.0095,0.8,0.34],[HEMY+0.0125,0.8,0.30],[HEMY+0.0140,2.6,0.13],[HEMY+0.0004,2.8,0.30]]){ const p=U(-PI,y); X.strokeStyle=rgba(sh,a); X.lineWidth=w; X.beginPath(); for(let k=0;k<=96;k++){ const u=k/96, z=p[1]+0.35*Math.sin(u*TAU*5+2)+0.25*Math.sin(u*TAU*13); k?X.lineTo(s[0]+u*s[2],z):X.moveTo(s[0],z); } X.stroke(); }
    noise(s,0.012,1,[0.44,0.42,0.39]); });
  clip(R.rib,()=>{ const s=R.rib; rect(s,rgb(C,0.985)); for(let x=0;x<s[2];x+=2){ X.fillStyle=rgba(wm,0.55*sst(0.10,0.28,Math.abs((x+1)/s[2]-0.5))); X.fillRect(s[0]+x,s[1],2,s[3]); } for(let x=s[0];x<s[0]+s[2];x+=2){ X.fillStyle=rgba(sh,0.030); X.fillRect(x,s[1],1,s[3]); }
    /* (the seam it is sewn on with, its soft shade, the row of stitches; its rounded edge; the sewn point of the V) */
    for(const [y,h,a] of [[0,6.2,0.46],[6.2,1.8,0.15],[9.6,0.9,0.12]]){ X.fillStyle=rgba(sh,a); X.fillRect(s[0],s[1]+y,s[2],h); } for(let k=0;k<6;k++){ X.fillStyle=rgba(sh,0.045); X.fillRect(s[0],s[1]+s[3]*(0.64+0.036*k),s[2],s[3]*(0.36-0.036*k)); } X.fillStyle=rgba(sh,0.34); X.fillRect(s[0]+s[2]/2-0.4,s[1],0.8,s[3]); });
  clip(R.sleeve,()=>{ const s=R.sleeve, xu=u=>s[0]+3+u*(s[2]-6), yv=v=>s[1]+3+(s[3]-6)*v; rect(s,rgb(C)); for(let x=0;x<s[2];x+=2){ const u=(x+1)/s[2]; X.fillStyle=rgba(wm,0.12+0.30*gs(Math.min(u,1-u),0,0.17)+0.14*gs(u,0.75,0.13)); X.fillRect(s[0]+x,s[1],2,s[3]); }
    /* the seam where it is sewn to the shirt: hardly seen on top of the shoulder, deeper towards the armpit, with a few uneven puckers; the hem's flat double stitch, not quite straight */
    X.lineCap="butt"; for(let x=0;x<s[2];x+=4){ const u=(x+2)/s[2], k=0.30+0.70*sst(0.10,0.24,Math.abs(u-0.25)), y=yv(0.100)+0.7*Math.sin(u*31)+0.5*Math.sin(u*73+1); for(const [w,a] of [[6,0.06],[3,0.12],[1.3,0.22]]){ X.strokeStyle=rgba(sh,a*k); X.lineWidth=w; X.beginPath(); X.moveTo(s[0]+x,y); X.lineTo(s[0]+x+4.4,y); X.stroke(); } }
    X.lineCap="round"; for(let i=0;i<46;i++){ const x=s[0]+s[2]*r(), l=2.5+r()*5, a=0.10+0.14*r(), w=0.9+0.7*r(), b=(r()-0.5)*3; if(i%4) continue; const k=0.35+0.65*sst(0.08,0.22,Math.abs((x-s[0])/s[2]-0.25)); for(const [q,e] of [[3.2,0.35],[1.7,0.45]]){ X.strokeStyle=rgba(sh,a*k*e); X.lineWidth=w*q; X.beginPath(); X.moveTo(x,yv(0.115)); X.quadraticCurveTo(x+b*0.6,yv(0.115)+l,x+b*2.2,yv(0.115)+l*1.9); X.stroke(); } }
    for(const [v,w,a] of [[0.930,0.7,0.20],[0.946,0.7,0.20],[0.938,3.4,0.07]]){ X.strokeStyle=rgba(sh,a); X.lineWidth=w; X.beginPath(); for(let k=0;k<=64;k++){ const u=k/64, y=yv(v)+0.35*Math.sin(u*TAU*3+1)+0.25*Math.sin(u*TAU*7); k?X.lineTo(s[0]+u*s[2],y):X.moveTo(s[0]+u*s[2],y); } X.stroke(); } X.fillStyle=rgba(sh,0.22); X.fillRect(s[0],s[1]+s[3]*0.975,s[2],s[3]*0.025); noise(s,0.012,1,[0.44,0.42,0.39]); });

  /* ---- THE YOGA PANTS: black with the soft shine of tight jersey: lighter along the front of the thigh, over the knee and the calf, a flat seam outside, small folds at the hip, the knee and the ankle ---- */
  clip(R.pants,()=>{ const p=R.pants, c=P.pants, hi=[0.340,0.345,0.385], dk=[0.085,0.085,0.10]; rect(p,rgb(c)); noise(p,0.030,1,[0.35,0.36,0.40]);
    /* the seat (degrees round the hips: 0 in front, 180 behind; the height): a high waistband whose seam dips a little behind, a seam down the back, one down the outside; a soft light on what is round */
    X.save(); X.beginPath(); X.rect(p[0],p[1],p[2]*0.5,p[3]); X.clip(); { const SX=g=>p[0]+3+(g+180)/360*0.5*(p[2]-6), SY=y=>p[1]+3+(YBAND-y)/(YBAND-0.786)*(p[3]-6), yB=g=>0.944-0.016*gs(Math.abs(g),180,30), seam=(pts,a)=>{ const L=[]; for(let k=0;k<=24;k++){ const x=k/24*(pts.length-1), i=Math.min(pts.length-2,x|0), u=x-i, p0=pts[Math.max(0,i-1)], p1=pts[i], p2=pts[i+1], p3=pts[Math.min(pts.length-1,i+2)], cr=z=>0.5*(2*p1[z]+(p2[z]-p0[z])*u+(2*p0[z]-5*p1[z]+4*p2[z]-p3[z])*u*u+(3*p1[z]-p0[z]-3*p2[z]+p3[z])*u*u*u); L.push([SX(cr(0)),SY(cr(1))]); } line(L,3.4,dk,a*0.35); line(L.map(q=>[q[0],q[1]+1.8]),1.1,hi,a*0.60); line(L,1.3,[0.02,0.02,0.03],a); };
      /* (2026-12-28: plain black leggings: the seat no longer carries a shine of its own, a deep cleft and a curved seam under each side; only the soft light of the jersey) */
      for(const sd of [-1,1]){ blot(SX(sd*150),SY(0.884),19,60,hi,0.26); blot(SX(sd*100),SY(0.880),14,60,hi,0.24); blot(SX(sd*38),SY(0.886),16,56,hi,0.40);
        for(const [w,a] of [[24,0.07],[15,0.08],[8,0.08]]){ line([[SX(sd*180),SY(0.922)],[SX(sd*180),SY(0.800)]],w*0.50,dk,a); line([[SX(sd*176),SY(0.808)],[SX(sd*152),SY(0.806)],[SX(sd*126),SY(0.813)]],w*0.62,dk,a*0.6); } }
      X.fillStyle=rgba([0.30,0.305,0.335],0.40); X.beginPath(); X.moveTo(SX(-180),SY(YBAND+0.01)); for(let g=-180;g<=180;g+=6) X.lineTo(SX(g),SY(yB(g))); X.lineTo(SX(180),SY(YBAND+0.01)); X.fill();
      { const L=[]; for(let g=-184;g<=184;g+=8) L.push([SX(g),SY(yB(g))]); line(L.map(q=>[q[0],q[1]+3]),5,dk,0.30); line(L.map(q=>[q[0],q[1]+1.8]),1.1,hi,0.65); line(L,1.5,[0.02,0.02,0.03],0.95); }
      for(const sd of [-1,1]){ seam([[sd*180,0.926],[sd*180,0.870],[sd*180,0.795]],0.55); seam([[sd*90,0.944],[sd*89,0.870],[sd*86,0.780]],0.80); } } X.restore();
    for(const lx of [0.5,0.75]){ const x0=p[0]+p[2]*lx, w=p[2]*0.25, fx=v=>x0+w*(((v%1)+1)%1), at=(v,y,rx,ry,a)=>{ for(const q of [-1,0,1]) blot(x0+w*(v+q),p[1]+p[3]*y,w*rx,p[3]*ry,hi,a); };
      X.save(); X.beginPath(); X.rect(x0,p[1],w,p[3]); X.clip(); at(0.0,0.30,0.17,0.20,0.46); at(0.0,0.505,0.13,0.060,0.45); at(0.0,0.72,0.10,0.20,0.24); at(0.5,0.68,0.17,0.13,0.34); at(0.25,0.30,0.10,0.20,0.22); at(0.75,0.30,0.10,0.20,0.22);
      { const u=v=>p[0]+3+(lx+0.25*(lx===0.5?0.752-0.006*Math.exp(-v*9):0.248+0.006*Math.exp(-v*9)))*(p[2]-6), L=[]; for(let k=0;k<=20;k++) L.push([u(k/20),p[1]+p[3]*k/20]); line(L,3.0,dk,0.35); for(let k=0;k<20;k++) line([L[k],L[k+1]].map(q=>[q[0]+(lx===0.5?1.7:-1.7),q[1]]),1.0,hi,0.55*sst(0.02,0.22,(k+0.5)/20)); line(L,1.2,[0.02,0.02,0.03],0.80); } X.restore(); void fx; } });
  /* ---- the ankle boots: brown leather, a dark sole and heel, a gusset at the side ---- */
  /* the boots, painted by the place on the boot (across, up, toward the toe): along the picture runs the way from the shaft over the instep to the toe, down it the way from the heel and the sole round to the top */
  if(o.boot) clip(R.boot,()=>{ const b=R.boot, m=o.boot, S=m.s, W=[0,0,0]; for(let x=0;x<b[2];x++){ const u=clamp((x+0.5-1.92)/(b[2]-3.84),0,1); let k=0; while(k<S.length-1&&S[k+1]<u) k++; const last=k>=S.length-1, t=last?clamp((u-S[k])/(1-S[k]),0,1):(u-S[k])/(S[k+1]-S[k]);
    for(let y=0;y<b[3];y++){ const q=clamp((y+0.5-1.92)/(b[3]-3.84),0,1)*m.n/2, i0=Math.min(Math.floor(q),m.n-1), v=q-i0; for(let i=0;i<3;i++){ const e=lerp(m.g[k][i0][i],m.g[k][i0+1][i],v), g=last?m.tip[i]:lerp(m.g[k+1][i0][i],m.g[k+1][i0+1][i],v); W[i]=lerp(e,g,t); }
      const a=W[0], h=W[1], f=W[2]; let c=mix3(P.boot,[0.30,0.185,0.115],0.55*sst(0.105,0.150,f)+0.50*sst(-0.030,-0.052,f)+0.30*sst(0.055,0.030,h)*sst(0.03,0.09,f)); c=mix3(c,[0.52,0.355,0.235],0.42*gs(f,0.040,0.030)*sst(0.040,0.062,h)+0.30*gs(f,0.112,0.020)*sst(0.034,0.050,h));
      let d=1; for(const [f0,w,dk,sl] of [[0.0640,0.0030,0.17,0.34],[0.0790,0.0036,0.22,0.12]]){ const e=f-f0+sl*a-0.004*Math.sin(a*210+f0*90), q=sst(0.020,0.042,h)*sst(0.036,0.018,a*0.8); d*=1-dk*Math.exp(-e*e/(w*w))*q; d*=1+0.10*Math.exp(-Math.pow((e-0.0052)/(w*1.3),2))*q; }
      for(const [h0,w,dk] of [[0.0830,0.0036,0.20],[0.0985,0.0034,0.11]]){ const e=h-h0-0.30*(f-0.02)-0.10*a; d*=1-dk*Math.exp(-e*e/(w*w))*sst(0.006,0.026,f); }
      c=[c[0]*d,c[1]*d,c[2]*d];
      const gw=lerp(0.0085,0.0185,sst(0.056,0.120,h)), ge=Math.abs(f+0.0075)-gw; if(a>0.012&&h>0.054){ const inn=1-sst(-0.0010,0.0012,ge); c=mix3(c,[0.105,0.085,0.075],inn*sst(0.054,0.060,h)*(0.90+0.10*((y>>1)&1))); c=mix3(c,[0.20,0.12,0.075],0.7*Math.exp(-Math.pow((ge-0.0028)/0.0016,2))); }
      if(a<0.0085&&f<-0.020&&h>0.108) c=mix3(c,[0.13,0.10,0.085],0.9);
      c=mix3(c,[0.17,0.105,0.07],0.75*sst(0.1385,0.1420,h));
      const so=f<0.010?0.0215:0.0120; c=mix3(c,[c[0]*0.42,c[1]*0.40,c[2]*0.38],0.85*Math.exp(-Math.pow((h-so-0.0062)/0.0030,2)));   /* the shade over the edge of the sole */
      c=mix3(c,[0.47,0.345,0.235],0.80*sst(so+0.0048,so+0.0028,h)); c=mix3(c,f<0.010?[0.135,0.092,0.068]:[0.088,0.076,0.068],sst(so+0.0014,so-0.0010,h)); c=mix3(c,[0.050,0.044,0.040],sst(0.0060,0.0030,h));
      X.fillStyle=rgb(c); X.fillRect(b[0]+x,b[1]+y,1,1); } } });

  /* ---- the strap and the pass (no words on it: she may be her own mirror image) ---- */
  clip(R.strap,()=>{ const s=R.strap; rect(s,rgb(P.strap)); for(let x=s[0];x<s[0]+s[2];x+=2){ X.fillStyle=rgba(P.strap,0.5,(x>>1)&1?1.25:0.8); X.fillRect(x,s[1],1,s[3]); } X.fillStyle="rgba(150,164,205,0.30)"; X.fillRect(s[0],s[1]+s[3]*0.36,s[2],s[3]*0.28); X.fillStyle=rgba(P.strap,0.7,0.6); X.fillRect(s[0],s[1],s[2],2); X.fillRect(s[0],s[1]+s[3]-2,s[2],2); });
  clip(R.pass,()=>{ const p=R.pass; rect(p,"#eef0f2"); X.fillStyle=rgb(P.strap); X.fillRect(p[0],p[1],p[2],30); X.fillStyle="#e9b52c"; X.fillRect(p[0],p[1]+30,p[2],5); const px=p[0]+40, py=p[1]+42; X.fillStyle="#b9c6d6"; X.fillRect(px,py,48,46); X.fillStyle=rgb(P.hairC); X.beginPath(); X.ellipse(px+24,py+22,15,18,0,0,TAU); X.fill(); X.fillStyle=rgb(S); X.beginPath(); X.ellipse(px+24,py+23,9.5,12,0,0,TAU); X.fill(); X.fillStyle="#f6f6f6"; X.fillRect(px+8,py+38,32,8);
    X.fillStyle="#3c4452"; X.fillRect(p[0]+26,p[1]+96,76,6); X.fillStyle="#8b93a0"; X.fillRect(p[0]+38,p[1]+107,52,4); X.fillStyle="rgba(255,255,255,0.85)"; X.fillRect(p[0]+34,p[1]+10,60,9); X.strokeStyle="rgba(0,0,0,0.30)"; X.lineWidth=2; X.strokeRect(p[0]+1,p[1]+1,p[2]-2,p[3]-2); });
  /* ---- the microphone: the grille and the flag (white with a blue band) ---- */
  clip(R.mic,()=>{ const m=R.mic; rect(m,"#4a4c50"); X.strokeStyle="rgba(12,12,14,0.85)"; X.lineWidth=1; for(let k=0;k<64;k+=3){ X.beginPath(); X.moveTo(m[0]+k,m[1]); X.lineTo(m[0]+k,m[1]+m[3]); X.stroke(); X.beginPath(); X.moveTo(m[0],m[1]+k); X.lineTo(m[0]+64,m[1]+k); X.stroke(); } X.fillStyle="rgba(200,205,212,0.55)"; X.fillRect(m[0],m[1]+m[3]*0.46,64,m[3]*0.08);
    X.fillStyle=rgb(P.flag); X.fillRect(m[0]+64,m[1],64,m[3]); X.fillStyle=rgb(P.strap); X.fillRect(m[0]+64,m[1]+m[3]*0.30,64,m[3]*0.40); X.fillStyle="#e9b52c"; X.fillRect(m[0]+64,m[1]+m[3]*0.70,64,m[3]*0.08); X.fillStyle="#ffffff"; X.beginPath(); X.arc(m[0]+96,m[1]+m[3]*0.50,8,0,TAU); X.fill(); });
  /* ---- the cue cards: above the side the lens sees, printed like the flag of her microphone (blue, a thin white border, a white ring, no words); below the side she reads: off-white, a few handwritten lines ---- */
  clip(R.cards,()=>{ const c=R.cards, hh=c[3]*0.6667, cx=c[0]+3+0.70*(c[2]-6), cy=c[1]+hh/2, ky=(hh/0.110)/((c[2]-6)/0.140); rect(c,"#f6f5f1"); const g=X.createLinearGradient(c[0],0,c[0]+c[2],0); g.addColorStop(0,rgb(mix3(P.strap,[0.03,0.07,0.20],0.40))); g.addColorStop(0.55,rgb(P.strap)); g.addColorStop(1,rgb(mix3(P.strap,[0.22,0.40,0.78],0.22))); X.fillStyle=g; X.fillRect(cx-19,c[1]+5.6,38,hh-9.4);
    { const pr=rng(hash("print|"+P.seed)); for(let k=0;k<5;k++){ const y=c[1]+11+k*(hh-20)/4.4, x1=cx-27-pr()*22*(k===4?1.8:1); line([[c[0]+10,y],[x1,y]],2.2,[0.45,0.47,0.52],0.55); } }   /* (white cards with the programme's band and ring across them and a few printed lines: a dark card filled with a white ring read as a phone in her hand) */
    X.save(); X.translate(cx,cy+0.7); X.scale(1,ky); for(const [w,a] of [[4.4,0.35],[3.2,0.60],[2.1,1]]){ X.strokeStyle=rgba([0.97,0.97,0.96],a); X.lineWidth=w; X.beginPath(); X.arc(0,0,11.4,0,TAU); X.stroke(); } X.restore();
    /* (the fingers' shade on them, a little below each: tight and dark where a finger presses, wide and faint where it stands off; hardly any on the white border) */ for(const [bx,by,bw,bh,f] of [[c[0],c[1],c[2],hh-1,0.30],[c[0]+6.4,c[1]+5.6,c[2]-12.8,hh-9.4,0.85]]){ X.save(); X.beginPath(); X.rect(bx,by,bw,bh); X.clip(); for(const L of (o.cardSh||[])) for(let i=0;i<3;i++){ const z=Math.max(0,(L[i][2]+L[i+1][2])/2-5.5), n=1-sst(0,17,z), P2=[L[i],L[i+1]].map(e=>[c[0]+3+e[0]*(c[2]-6)-0.9-0.30*z,c[1]+3+e[1]*(c[3]-6)]); for(const [w,a] of [[2*(6.2+0.24*z),0.06+0.18*n],[2*(7.4+0.45*z),0.03+0.08*n],[2*(9.4+0.65*z),0.02+0.03*n]]) line(P2,w,[0.015,0.025,0.07],a*f); } X.restore(); }
    const q=rng(hash("notes|"+P.seed)); X.fillStyle="#f3efe5"; X.fillRect(c[0],c[1]+hh,c[2],c[3]-hh); for(let k=0;k<8;k++){ const x=c[0]+c[2]-17-k*12.5, y0=c[1]+c[3]-7; line([[x-3.4,y0+3],[x-3.4,c[1]+hh+5]],0.7,[0.55,0.66,0.82],0.40); let y=y0; const end=c[1]+hh+(k===0?17:6+q()*13); while(y>end){ const n=2+((q()*4)|0), W=[]; for(let i=0;i<=n*2;i++) W.push([x-1.0+(i&1?-1:0.9)*(0.6+0.9*q()),y-i*(0.75+0.3*q())]); line(W,0.8,[0.16,0.20,0.40],0.72); for(let i=0;i<n;i++) if(q()<0.32){ const z=y-0.5-i*1.7; line([[x,z],[x-(q()<0.7?3.6:-2.4),z-0.9]],0.7,[0.16,0.20,0.40],0.55); } y-=n*1.75+2.2; } if(k===0) line([[x+3.4,y0],[x+3.4,y0-16]],0.9,[0.16,0.20,0.40],0.7); } });
}
/* the canvas as plain numbers; round the see-through hairs the colour goes on (a clear pixel is black on a canvas and would darken every strand's edge from afar) */
function atlasData(X,P){ const im=X.getImageData(0,0,AT,AT), d=im.data, fill=(rc,c)=>{ for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++){ const i=(y*AT+x)*4, a=d[i+3]/255; if(a>=0.98) continue; const k=Math.min(1,a*1.6); d[i]=c[0]*255*(1-k)+d[i]*k; d[i+1]=c[1]*255*(1-k)+d[i+1]*k; d[i+2]=c[2]*255*(1-k)+d[i+2]*k; } };
  for(const rc of [RC.hair,RC.cardA,RC.cardW,RC.cardS,[RC.cardF[0],RC.cardF[1]+48,128,80]]) fill(rc,mix3(P.hairC,P.hairHi,0.10)); fill(RC.lash,[0.225,0.150,0.115]); return d; }
/* the picture's fourth number is free where nothing is see-through: on the skin it says where it shines (1 = matt): the forehead, the nose, the cheekbones, the chin, the collar bones, the shins of the arms; everywhere a little unevenly (pores) */
function skinShine(d,P,headXY){ const rs=rng(hash("shine|"+P.seed)), g=new Float32Array(AT*AT), spot=(cx,cy,rx,ry,a)=>{ const x0=Math.max(0,Math.floor(cx-rx)), x1=Math.min(AT-1,Math.ceil(cx+rx)), y0=Math.max(0,Math.floor(cy-ry)), y1=Math.min(AT-1,Math.ceil(cy+ry)); for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const u=(x-cx)/rx, v=(y-cy)/ry, q=1-u*u-v*v; if(q>0) g[y*AT+x]+=a*q*q; } };
  const on=(a,y,rx,ry,al)=>{ const p=headXY(a,y), e=0.004, q=headXY(a+(a>0?-e:e),y), s=headXY(a,y-e), kx=clamp(Math.hypot(q[0]-p[0],q[1]-p[1])/e,600,3200), ky=clamp(Math.hypot(s[0]-p[0],s[1]-p[1])/e,600,3200); spot(p[0],p[1],rx*kx*1.6,ry*ky*1.6,al); };
  on(0,0.049,0.030,0.014,0.26); on(0,0.004,0.0042,0.0170,0.28); on(0,-0.0160,0.0058,0.0052,0.32); on(0,-0.0800,0.0110,0.0070,0.22); on(0,-0.0395,0.0090,0.0036,0.09); for(const sd of [-1,1]){ on(sd*0.0530,-0.0030,0.0250,0.0115,0.17); on(sd*0.0330,0.0225,0.0130,0.0050,0.20); on(sd*0.0135,-0.0210,0.0040,0.0050,0.16); }
  { const c=RC.chest; for(const sd of [-1,1]) spot(c[0]+c[2]*(0.5+sd*0.16),c[1]+c[3]*0.46,c[2]*0.17,c[3]*0.15,0.20); const a=RC.arm, qs=rng(hash("armshine|"+P.seed)); for(const u of [0.0,1.0]) spot(a[0]+a[2]*u,a[1]+a[3]*0.22,20,58,0.24); spot(a[0]+a[2]*0.80,a[1]+a[3]*0.66,19,66,0.24); spot(a[0]+a[2]*0.27,a[1]+a[3]*0.72,20,56,0.10); for(let i=0;i<70;i++) spot(a[0]+a[2]*(0.60+0.38*qs()),a[1]+a[3]*(0.44+0.52*qs()),2+3.5*qs(),3+6*qs(),(qs()<0.55?0.12:-0.10)*qs()); spot(a[0]+a[2]*0.5,a[1]+a[3]*0.455,8,7,0.30); spot(a[0]+a[2]*0.595,a[1]+a[3]*0.955,5,5,0.35);
    const h=RC.hand; for(let k=0;k<4;k++) spot(h[0]+1.9+252.2*(10+2*k)/18,h[1]+1.9+60.2*0.75,9,8,0.42); spot(h[0]+h[2]*0.75,h[1]+30,46,20,0.22); for(const [x,y,n0,n1,hw] of [[0,64,0.803,0.958,0.114],[128,64,0.800,0.962,0.120]]){ const X0=h[0]+x+1.9, Y0=h[1]+y+1.9; for(const j of [0.33,0.70]) spot(X0+124.2*j,Y0+30,9,13,0.26); spot(X0+124.2*0.5,Y0+30,60,9,0.14); spot(X0+124.2*(n0+n1)/2,Y0+30.1,124.2*(n1-n0)*0.64,60.2*hw*1.42,2.6); } }
  /* (skin never shines in one piece: pores, fine down, a little powder) */
  const NB=64, bn=new Float32Array(NB*NB); for(let i=0;i<NB*NB;i++) bn[i]=rs(); const br=(x,y,c)=>{ const u=x/c, v=y/c, i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j, q=(m,n)=>bn[((n&63)<<6)|(m&63)]; return lerp(lerp(q(i,j),q(i+1,j),a),lerp(q(i,j+1),q(i+1,j+1),a),b); };
  for(const rc of [RC.head,RC.skin,RC.chest,RC.arm,RC.hand]) for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++){ const k=y*AT+x, u=0.55+0.55*br(x,y,5.3)+0.35*br(x+17,y+9,2.3); d[k*4+3]=Math.round(255*clamp(1-g[k]*0.95*u-0.05*br(x+5,y+31,7.1)-0.08*rs(),0.05,1)); }
  return d; }
/* THE FOLDS OF THE SHIRT. A fold is a line where the cloth breaks and a soft roll of cloth that lies over it on one side: at the line the light changes at once, away from it softly. Each: its way (three places: azimuth in degrees and height on the shirt; on the sleeve the part of the way round and down), how wide the roll is and how high (mm), on which side it lies (1: on the left as one walks along the way), how dark the line is (for a round fold: the valley beside it).
   HANG: round folds without a line, they move the net itself; PULL: pulled cloth, it starts at the armpit and runs out over the bust; PRESS: pressed cloth, it swells and fades; SLP, SLH: the same on the sleeves */
const HANG=[[-38,1.122, -52,1.076, -64,1.026, 19,3.4],[-12,1.112, -19,1.066, -33,1.012, 18,3.0],[13,1.108, 10,1.062, 2,1.008, 17,2.6],[44,1.115, 52,1.070, 58,1.018, 19,3.0],[-150,1.150, -146,1.085, -150,1.020, 24,3.0],[146,1.150, 150,1.085, 143,1.020, 24,3.0]];
const PULL=[[-78,1.225, -56,1.207, -31,1.176, 10.5,4.3,1,0.95],[-79,1.207, -62,1.183, -45,1.155, 7.5,2.3,1,0.65],[-83,1.186, -65,1.146, -46,1.108, 12,3.5,1,0.85],[-75,1.236, -63,1.266, -50,1.306, 9.5,2.5,1,0.55],
 [74,1.248, 50,1.225, 20,1.188, 10.5,4.4,-1,0.95],[76,1.226, 55,1.196, 32,1.166, 7.5,2.4,-1,0.65],[81,1.203, 54,1.146, 12,1.086, 12.5,3.8,-1,0.85],[66,1.312, 49,1.293, 34,1.262, 9,2.4,-1,0.55],
 [-110,1.232, -138,1.198, -166,1.204, 11,2.4,-1,0.55],[110,1.236, 136,1.194, 162,1.190, 11,2.4,1,0.55],[-116,1.150, -142,1.120, -170,1.126, 11,2.0,-1,0.45],[114,1.160, 140,1.130, 166,1.132, 11,2.0,1,0.45]];
const PRESS=[[-92,1.130, -63,1.106, -32,1.112, 11,2.2,1,0.55],[-90,1.098, -60,1.083, -28,1.076, 9,2.8,1,0.75],[-114,1.076, -84,1.060, -50,1.058, 10.5,2.6,1,0.62],[-108,1.050, -70,1.030, -28,1.032, 11.5,2.3,1,0.55],[-52,1.064, -28,1.052, 0,1.056, 10.5,1.4,1,0.32],
 [84,1.062, 52,1.054, 28,1.070, 8.5,2.6,-1,0.65],[72,1.038, 42,1.028, 14,1.040, 8,2.2,-1,0.60],[88,1.100, 60,1.090, 36,1.104, 10,2.0,-1,0.45],[-124,1.072, -150,1.054, -174,1.062, 9,2.6,-1,0.60],[120,1.076, 146,1.058, 173,1.066, 9,2.6,1,0.60],[-134,1.036, -154,1.022, -175,1.030, 8,2.2,-1,0.55],[128,1.040, 150,1.026, 174,1.034, 8,2.2,1,0.55]];
const SLH=[[0.330,0.40, 0.345,0.72, 0.330,1.03, 9,1.6,1,0.35],[0.150,0.52, 0.140,0.78, 0.165,1.03, 11,1.5,-1,0.34],[0.455,0.20, 0.395,0.56, 0.420,1.03, 13,3.2,1,0.65],[0.05,0.66, 0.075,0.84, 0.06,1.03, 10,1.6]];
const SLP=[[0.248,0.06, 0.256,0.50, 0.222,1.03, 12.5,3.2,1,0.62],[-0.05,0.46, 0.06,0.31, 0.18,0.14, 8.5,2.7,1,0.70],[-0.06,0.62, 0.08,0.50, 0.25,0.44, 9.5,2.9,1,0.72],[-0.05,0.82, 0.06,0.71, 0.20,0.655, 9.5,2.2,1,0.55],[0.73,0.14, 0.80,0.50, 0.84,0.99, 9.5,2.7,1,0.65],[0.75,0.13, 0.86,0.36, 0.93,0.82, 9.5,2.7,1,0.65],[0.78,0.12, 0.90,0.22, 1.02,0.37, 8.5,2.4,1,0.60],[0.69,0.16, 0.70,0.55, 0.72,0.99, 8.5,2.0,1,0.50],[0.60,0.16, 0.48,0.30, 0.33,0.36, 10,3.0,-1,0.70],[0.62,0.40, 0.49,0.50, 0.36,0.52, 8.5,2.2,-1,0.55],[0.62,0.70, 0.50,0.74, 0.38,0.72, 9,2.0,-1,0.45]];
const foldWay=(f,kx,ky)=>{ const x=[f[0]*kx,f[2]*kx,f[4]*kx], y=[f[1]*ky,f[3]*ky,f[5]*ky], cx=2*x[1]-(x[0]+x[2])/2, cy=2*y[1]-(y[0]+y[2])/2, L=[], N=12; for(let k=0;k<=N;k++){ const t=k/N, q=1-t; L.push(q*q*x[0]+2*q*t*cx+t*t*x[2],q*q*y[0]+2*q*t*cy+t*t*y[2]); } return L; };
/* from a place to the nearest place of a way: how far (on the left of it +), and which part of the way that is */
const foldNear=(L,x,y,o)=>{ let bd=1e9; for(let k=0;k+3<L.length;k+=2){ const ex=L[k+2]-L[k], ey=L[k+3]-L[k+1], rx=x-L[k], ry=y-L[k+1], u=clamp((rx*ex+ry*ey)/(ex*ex+ey*ey||1e-12),0,1), dx=rx-ex*u, dy=ry-ey*u, dd=dx*dx+dy*dy; if(dd<bd){ bd=dd; o[1]=(k/2+u)/(L.length/2-1); o[0]=ex*ry-ey*rx>=0?1:-1; } } o[0]*=Math.sqrt(bd); return o; };
const foldLong=(()=>{ const W=HANG.map(f=>foldWay(f,D2R*0.14,1)), o=[0,0]; return (u,v)=>{ const s=2*u-1, x=PI*s*(0.58+0.42*s*s)*0.14, y=HEMY+(1-v)*2*(1.215-HEMY); let h=0; HANG.forEach((f,i)=>{ foldNear(W[i],x,y,o); h+=f[7]*0.001*sst(0,0.35,o[1])*(1-sst(0.70,1,o[1])*0.7)*gs(o[0],0,f[6]*0.001); }); return h; }; })();
/* THE RELIEF OF THE CLOTH. A fold is a ridge with a soft side and a steep one and a hollow beside it; all of them together are heights, kept in the picture's fourth number (0.5 = flat, 12 mm from 0 to 1). The shader bends the light with them; here the hollows only grow a little darker.
   A fold: its way (three points), how wide and how high (metres), and whether it starts strong at its first point and fades (pulled cloth: from the armpit, from under the bust) or swells and fades (pressed cloth: at the waist) */
function clothRelief(d,P){ const rs=rng(hash("folds|"+P.seed));
  const field=(rc,MX,MY,folds,per,ext,calm)=>{ const W=rc[2], H=rc[3], h=new Float32Array(W*H), N=14;
    /* the soft unevenness of cloth on a body */ for(const [cell,amp] of [[0.047,0.00055],[0.020,0.00022]]){ const nx=per?Math.max(1,Math.round(per/cell)):0, g={}, gv=(i,j)=>{ const k=(nx?((i%nx)+nx)%nx:i)+":"+j; return k in g?g[k]:(g[k]=rs()*2-1); }; const cx=nx?per/nx:cell; for(let y=0;y<H;y++){ const b=MY[y]/cell+50, j=Math.floor(b), v=b-j, vv=v*v*(3-2*v); for(let x=0;x<W;x++){ const a=MX[x]/cx+50*(nx||1), i=Math.floor(a), u=a-i, uu=u*u*(3-2*u); h[y*W+x]+=(calm||1)*amp*lerp(lerp(gv(i,j),gv(i+1,j),uu),lerp(gv(i,j+1),gv(i+1,j+1),uu),vv); } } }
    for(const [pts,w,A,pull] of folds) for(const sh of per?[-per,0,per]:[0]){ const a=pts[0], m=pts[1], b=pts[2], c=[2*m[0]-(a[0]+b[0])/2,2*m[1]-(a[1]+b[1])/2], L=[], wb=(rs()-0.5)*0.7*w, wq=1.5+rs()*1.5, wp=rs()*TAU; for(let k=0;k<=N;k++){ const t=k/N, q=1-t; L.push([sh+q*q*a[0]+2*q*t*c[0]+t*t*b[0],q*q*a[1]+2*q*t*c[1]+t*t*b[1]+wb*Math.sin(wp+t*wq*TAU)]); }
      let x0=9,x1=-9,y0=9,y1=-9; for(const p of L){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); } const mg=w*2.8; x0-=mg; x1+=mg; y0-=mg; y1+=mg;
      for(let y=0;y<H;y++){ if(MY[y]<y0||MY[y]>y1) continue; for(let x=0;x<W;x++){ if(MX[x]<x0||MX[x]>x1) continue; let bd=1e9, bt=0, bs=1; for(let k=0;k<N;k++){ const p=L[k], ex=L[k+1][0]-p[0], ey=L[k+1][1]-p[1], l2=ex*ex+ey*ey||1e-12, rx=MX[x]-p[0], ry=MY[y]-p[1], u=clamp((rx*ex+ry*ey)/l2,0,1), dx=rx-ex*u, dy=ry-ey*u, dd=dx*dx+dy*dy; if(dd<bd){ bd=dd; bt=(k+u)/N; bs=(ex*ry-ey*rx)*(ex>=0?1:-1); } }
          const e=pull===1?sst(0,per>0.5?0.42:0.12,bt)*(1-sst(per>0.5?0.42:0.30,1,bt)):pull===2?sst(0,0.42,bt)*(1-sst(0.50,1,bt)):Math.pow(Math.sin(PI*bt),1.1), ww=w*(pull===1?0.75+0.9*bt:pull===2?1.25-0.45*bt:0.8+0.35*Math.sin(PI*bt)), q=(bs>=0?1:-1)*Math.sqrt(bd)/ww; h[y*W+x]+=A*e*((q>0?Math.exp(-q*q):Math.exp(-q*q*(pull===2?1.9:3.6)))-(pull===2?0.40:0.52)*Math.exp(-(q+1.05)*(q+1.05)*2.8)); } } }
    if(ext) ext(h,W,H);
    /* the hollows: lower than what is round them */ const R=5, bl=new Float32Array(W*H), t=new Float32Array(W*H), n=2*R+1; for(let y=0;y<H;y++){ let s=0; const at=x=>h[y*W+(per?((x%W)+W)%W:clamp(x,0,W-1))]; for(let x=-R;x<=R;x++) s+=at(x); for(let x=0;x<W;x++){ t[y*W+x]=s/n; s+=at(x+R+1)-at(x-R); } } for(let x=0;x<W;x++){ let s=0; const at=y=>t[clamp(y,0,H-1)*W+x]; for(let y=-R;y<=R;y++) s+=at(y); for(let y=0;y<H;y++){ bl[y*W+x]=s/n; s+=at(y+R+1)-at(y-R); } }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=((rc[1]+y)*AT+rc[0]+x)*4, k=y*W+x, v=(bl[k]-h[k])/0.0011, lo=clamp(v,0,1), hi=clamp(-v,0,1); d[i]=clamp(d[i]*(1-0.20*lo+0.030*hi),0,255); d[i+1]=clamp(d[i+1]*(1-0.20*lo+0.030*hi),0,255); d[i+2]=clamp(d[i+2]*(1-0.17*lo+0.025*hi),0,255); d[i+3]=Math.round(255*clamp(0.5+h[k]/0.012,0,1)); } };
  /* the shirt and its sleeves: the folds, the soft unevenness of cotton, the seams. The line of each fold gets its shade here too, and what looks down a little; white cotton over brown ground: the shade is warm and light, because the cloth throws light back into itself */
  const rq=rng(hash("cotton|"+P.seed));
  const pleat=(h,c,W,H,X,Y,list,kx,ky,e0,e1,per,round)=>{ const o=[0,0]; list.forEach((f,i)=>{ const L=foldWay(f,kx,ky), w=f[6]*0.001, A=f[7]*0.001, S=f[8]||1, K=f[9]||0, m=w*2.9; for(const sh of per?[-per,0,per]:[0]){ let x0=9,x1=-9,y0=9,y1=-9; for(let k=0;k<L.length;k+=2){ x0=Math.min(x0,L[k]+sh); x1=Math.max(x1,L[k]+sh); y0=Math.min(y0,L[k+1]); y1=Math.max(y1,L[k+1]); }
      for(let y=0;y<H;y++){ if(Y[y]<y0-m||Y[y]>y1+m) continue; for(let x=0;x<W;x++){ if(X[x]<x0-m||X[x]>x1+m) continue; foldNear(L,X[x]-sh,Y[y],o); const t=o[1], e=sst(0,e0,t)*(1-sst(e1,1,t))*(1+0.20*Math.sin(t*9+i*2.4)); if(e<=0) continue; const k=y*W+x; if(round){ h[k]+=A*e*gs(o[0],0,w); if(K) c[k]=1-(1-c[k])*(1-K*e*gs(o[0],-S*w*1.25,w*0.75)); continue; }
        const q=S*(o[0]+0.0012*Math.sin(t*11+i*1.7))/(w*(0.62+0.38*e)); if(q>0) h[k]+=A*e*q*Math.exp((1-q*q)/2); c[k]=1-(1-c[k])*(1-clamp(K*e*(q>0?Math.exp(-q/0.50):Math.exp(q/0.30)),0,1)); } } } }); };
  const box=(h,W,H,R,per)=>{ const t=new Float32Array(W*H), b=new Float32Array(W*H), n=2*R+1; for(let y=0;y<H;y++){ let s=0; const at=x=>h[y*W+(per?((x%W)+W)%W:clamp(x,0,W-1))]; for(let x=-R;x<=R;x++) s+=at(x); for(let x=0;x<W;x++){ t[y*W+x]=s/n; s+=at(x+R+1)-at(x-R); } } for(let x=0;x<W;x++){ let s=0; for(let y=-R;y<=R;y++) s+=t[clamp(y,0,H-1)*W+x]; for(let y=0;y<H;y++){ b[y*W+x]=s/n; s+=t[clamp(y+R+1,0,H-1)*W+x]-t[clamp(y-R,0,H-1)*W+x]; } } return b; };
  const cotton=(rc,h,c,mx,my,KS,T)=>{ const W=rc[2], H=rc[3], g=(i,j)=>{ const t=Math.imul(i*374761393+j*668265263,1274126177); return ((t^t>>>15)>>>0)/4294967296*2-1; };
    for(const [cell,amp] of [[0.034,0.00040],[0.017,0.00020],[0.0085,0.00008]]) for(let y=0;y<H;y++){ const b=my(y)/cell+99, j=Math.floor(b), v=b-j, vv=v*v*(3-2*v); for(let x=0;x<W;x++){ const a=mx(x)/cell+99, i=Math.floor(a), u=a-i, uu=u*u*(3-2*u); h[y*W+x]+=amp*lerp(lerp(g(i,j),g(i+1,j),uu),lerp(g(i,j+1),g(i+1,j+1),uu),vv); } }
    /* (no steps along a slanting line: a little softened) */ { const t=new Float32Array(h); for(let y=1;y+1<H;y++) for(let x=1;x+1<W;x++){ const k=y*W+x; h[k]=t[k]*0.40+(t[k-1]+t[k+1]+t[k-W]+t[k+W])*0.11+(t[k-W-1]+t[k-W+1]+t[k+W-1]+t[k+W+1])*0.04; } }
    const b1=box(h,W,H,4,1), sat=(v,w)=>v>0?v/(w+v):0; for(let y=0;y<H;y++){ const y0=Math.max(0,y-1)*W, y1=Math.min(H-1,y+1)*W, dy=Math.abs(my(Math.max(0,y-1))-my(Math.min(H-1,y+1)))||1; for(let x=0;x<W;x++){ const i=((rc[1]+y)*AT+rc[0]+x)*4, k=y*W+x, q=h[k]*Math.min(1,x/3,y/T,(W-1-x)/3,(H-1-y)/3) /* (flat at the rim: no step to the next picture; on the sleeve it grows out of the seam, where the arm presses the cloth together) */, dn=clamp((h[y0+x]-h[y1+x])/dy,0,0.8), lo=1-(1-0.60*c[k])*Math.exp(-0.9*dn-0.30*sat(b1[k]-q,0.0016)); d[i]=clamp(d[i]*(1-KS*lo),0,255); d[i+1]=clamp(d[i+1]*(1-KS*1.06*lo),0,255); d[i+2]=clamp(d[i+2]*(1-KS*1.16*lo),0,255); d[i+3]=Math.round(255*clamp(0.5+q/0.012+(rq()-0.5)/255,0,1)); } } };
  { const s=RC.shirt, W=s[2], H=s[3], h=new Float32Array(W*H), c=new Float32Array(W*H), mX=x=>{ const m=clamp((x+0.5-3)/(W-6),0,1)*2-1; return PI*m*(0.58+0.42*m*m)*0.14; }, mY=y=>HEMY+(1-clamp((y+0.5-3)/(H-6),0,1))*2*(1.215-HEMY), X=Float32Array.from({length:W},(e,x)=>mX(x)), Y=Float32Array.from({length:H},(e,y)=>mY(y));
    pleat(h,c,W,H,X,Y,HANG,D2R*0.14,1,0.35,0.70,0,1); pleat(h,c,W,H,X,Y,PULL,D2R*0.14,1,0.10,0.40); pleat(h,c,W,H,X,Y,PRESS,D2R*0.14,1,0.35,0.55);
    /* the hem: two layers sewn down */ for(let y=0;y<H;y++){ const q=Y[y]-(HEMY+0.0140), k=-0.00045*sst(-0.0012,0.0012,q)-0.0004*gs(Y[y],HEMY+0.0106,0.0012); for(let x=0;x<W;x++) h[y*W+x]+=k; }
    cotton(s,h,c,mX,mY,0.34,3); }
  /* the sleeve (u 0 = the front of the arm, 0.25 its outside, 0.75 the armpit; v 0.10 the seam at the shoulder, 1 the hem): folds out of the armpit round both sides, small puckers along the seam, the hem sewn down */
  { const s=RC.sleeve, W=s[2], H=s[3], h=new Float32Array(W*H), c=new Float32Array(W*H), mX=x=>(x-2.5)/(W-6)*0.295, mY=y=>-(y-2.5)/(H-6)*0.170, X=Float32Array.from({length:W},(e,x)=>mX(x)), Y=Float32Array.from({length:H},(e,y)=>mY(y));
    pleat(h,c,W,H,X,Y,SLP,0.295,-0.170,0.14,0.62,0.295); pleat(h,c,W,H,X,Y,SLH,0.295,-0.170,0.40,0.95,0.295,1);
    for(let y=0;y<H;y++){ const v=-Y[y]/0.170, k=0.00040*sst(0.922,0.938,v)-0.00040-0.0003*gs(v,0.946,0.012)-0.0003*gs(v,0.100,0.030), p=0.00022*gs(v,0.170,0.045); for(let x=0;x<W;x++){ const u=X[x]/0.295*TAU; h[y*W+x]+=k+p*Math.sin(u*13+2.6*Math.sin(u*3)+1.9*Math.sin(u*7)); } }
    /* (from the front to the armpit the hanging arm pushes the cloth together at the seam: there the folds begin a little further out) */ for(let y=0;y<H;y++){ const k=1-sst(0.22,0.50,-Y[y]/0.170); for(let x=0;x<W;x++){ let u=X[x]/0.295-0.99; u-=Math.round(u); h[y*W+x]*=1-k*(1-sst(0.13,0.24,Math.abs(u))); } }
    cotton(s,h,c,mX,mY,0.41,H*0.24); }
  for(let i=0;i<3321;i++) rs();   /* (so the folds of the pants stay as they were) */
  /* the pants: smooth, tight cloth; soft creases where the leg meets the hip, under the seat, behind the knee, over the boot */
  { const p=RC.pants, sq=[p[0],p[1],p[2]/2,p[3]], MX=new Float32Array(sq[2]), MY=new Float32Array(sq[3]), fo=[], RH=0.153, g=q=>q*D2R*RH; for(let x=0;x<sq[2];x++) MX[x]=((x+0.5-3)/(0.5*(p[2]-6))*TAU-PI)*RH; for(let y=0;y<sq[3];y++) MY[y]=YBAND-(y+0.5-3)/(p[3]-6)*(YBAND-0.786);
    for(const sd of [-1,1]){ const add=(L,w,A,k)=>fo.push([L.map(q=>[g(q[0]*sd+(rs()-0.5)*4),q[1]+(rs()-0.5)*0.005]),w*(0.9+0.2*rs()),A*(0.8+0.4*rs()),k]);
      add([[74,0.876],[46,0.850],[17,0.803]],0.0105,0.0014,0); add([[60,0.846],[42,0.826],[20,0.796]],0.0080,0.0010,0); add([[88,0.902],[64,0.892],[42,0.876]],0.0090,0.0006,0);
      add([[176,0.812],[152,0.801],[124,0.812]],0.0090,-0.0013,0); add([[166,0.800],[146,0.793],[126,0.800]],0.0060,0.0008,0); add([[112,0.846],[128,0.826],[146,0.816]],0.0075,0.0006,0); }
    field(sq,MX,MY,fo,TAU*RH,null,0.16);
    for(const k of [0,1]){ const lq=[p[0]+p[2]/2+k*p[2]/4,p[1],p[2]/4,p[3]], UL=0.40, LX=new Float32Array(lq[2]), LY=new Float32Array(lq[3]), f2=[], sd=k?1:-1, add=(L,w,A)=>f2.push([L.map(q=>[(sd>0?q[0]:1-q[0])*UL+(rs()-0.5)*0.006,q[1]+(rs()-0.5)*0.006]),w,A*(0.8+0.4*rs()),0]); for(let x=0;x<lq[2];x++) LX[x]=(x+0.5)/lq[2]*UL; for(let y=0;y<lq[3];y++) LY[y]=0.84-(y+0.5-3)/(p[3]-6)*0.75;
      /* (0 = in front, 0.25 = her outside, 0.5 = behind) */
      add([[0.34,0.482],[0.50,0.474],[0.67,0.484]],0.0065,0.0013); add([[0.38,0.462],[0.52,0.457],[0.70,0.466]],0.0055,0.0011); add([[0.32,0.446],[0.46,0.440],[0.60,0.447]],0.0055,0.0008); add([[0.86,0.500],[1.00,0.494],[1.12,0.502]],0.0070,0.0005);
      for(let i=0;i<9;i++){ const u=rs(), y=0.150+0.052*Math.pow(rs(),1.4), w=0.10+0.12*rs(); add([[u-w,y+0.004],[u,y],[u+w,y+0.003]],0.0042+0.0014*rs(),0.0009+0.0005*rs()); }
      add([[0.78,0.772],[0.90,0.744],[1.04,0.730]],0.0100,0.0008); add([[0.72,0.760],[0.60,0.744],[0.46,0.740]],0.0100,0.0008);
      field(lq,LX,LY,f2,UL,null,0.16); } }
  for(const rc of [RC.rib]) for(let y=rc[1];y<rc[1]+rc[3];y++) for(let x=rc[0];x<rc[0]+rc[2];x++) d[(y*AT+x)*4+3]=128;
  return d; }

/* ---------------- how she stands and moves (nothing is allocated in a frame) ---------------- */
function createPose(THREE,self,bones,hf,P,shadow){
  const V=()=>new THREE.Vector3(), Qn=()=>new THREE.Quaternion(), V3=a=>new THREE.Vector3(a[0],a[1],a[2]);
  const N=bones.length, rest=BONES.map(b=>V3(b[2])), off=BONES.map(b=>{ const p=b[2], q=b[1]>=0?BONES[b[1]][2]:[0,0,0]; return new THREE.Vector3(p[0]-q[0],p[1]-q[1],p[2]-q[2]); });
  const Qw=[], Pw=[]; for(let i=0;i<N;i++){ Qw.push(Qn()); Pw.push(V()); }
  const A={ cam:V(), camOk:false }, r=rng(hash("pose|"+P.seed));
  const BK0=0.075;   /* (so far behind her mark she stands: her arm reaches out to him, it does not fold up between them) */
  const BY=0.86;   /* she stands half turned to the lens (which is on her left, -z, as she is built) */
  const S={ t:0, pt:-1, init:false, side:-1, leg:1, legT:7+r()*6, legS:1, bT:1.5+r()*2, bD:0, bl:0, look:0, lookT:5+r()*5, was:false, sx:0, sy:0, sacT:0.5, nodT:3, nod:0, nodA:0, nodN:0, tilt:0, tiltT:2, tiltG:0, mic:0, micV:0, brow:0, smile:0.3, ask:0, talk:0, lvl:0, oo:0,
    beatG:0, beatE:0, beatT:0, br:0, bk:0, bk0:0, stp:-1, k1:0, flip:0, gx:0.66, gy:1.60, gz:0.02, ex:0.66, ey:1.66, ez:0.02, hy:0.4, hyv:0, hp:0.05, hpv:0, cy:BY-0.1, lk:0, ep:0, cl:0, clT:0, his:0, h:new Float32Array(12) };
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
  A.micAt=o=>o.copy(micHead).applyMatrix4(bones[B.handR].matrixWorld);   /* (the ball of the microphone in the world, as last drawn: for the test bench) */
  const FY=BY-0.10, feet=[[0.026,-0.098],[-0.012,0.094]].map(f=>new THREE.Vector3(f[0]*Math.cos(FY)+f[1]*Math.sin(FY),0,f[1]*Math.cos(FY)-f[0]*Math.sin(FY)));
  const noise=(t,a)=>Math.sin(t*0.37+a)*0.5+Math.sin(t*0.61+a*2.1)*0.3+Math.sin(t*1.13+a*0.7)*0.2;
  const spring=(i,goal,K,D,dt,lim)=>{ const h=S.h; h[i+1]+=(K*(goal-h[i])-D*h[i+1])*dt; h[i]=clamp(h[i]+h[i+1]*dt,-lim,lim); return h[i]; };
  /* a soft way to a goal: it starts gently, ends gently and never swings over (place and speed side by side) */
  const G2=new Float32Array(16), glide=(i,goal,w,dt)=>{ const x=G2[i]-goal, n=G2[i+1]+w*x, e=Math.exp(-w*dt); G2[i]=goal+(x+n*dt)*e; G2[i+1]=(G2[i+1]-w*n*dt)*e; return G2[i]; };
  const wrapPi=x=>x>PI?x-TAU:x<-PI?x+TAU:x;
  A.step=function(root,dt,t,st){
    dt=clamp(dt||0,0,0.1); if(t<S.pt-0.25){ S.init=false; } S.pt=t; S.t+=dt; const T=S.t, first=!S.init;
    /* what is said now (smoothed) */
    const ask=clamp(+st.ask||0,0,1), talk=clamp(+st.talk||0,0,1), lv=clamp(+st.level||0,0,1);
    S.ask+=(ask-S.ask)*Math.min(1,dt*5); S.talk+=(talk-S.talk)*Math.min(1,dt*5); S.lvl+=(lv-S.lvl)*Math.min(1,dt*(lv>S.lvl?24:13)); const speak=S.lvl;   /* (the level is her own voice only (the stage sends none while he talks): her lips open with its first sound, not when her asking has blended in a fifth of a second later) */
    /* the lens: which side of her it is on, where it is; she is mirrored when it stands on her right */
    root.updateMatrixWorld(); inv.copy(root.matrixWorld).invert(); const camL=tv[1]; let see=false; if(A.camOk){ camL.copy(A.cam).applyMatrix4(inv); see=camL.length()<12; }
    if(first||!S.sideOk){ if(st.lens){ S.side=st.lens<0?-1:1; S.sideOk=true; } else if(see&&Math.abs(camL.z)>0.3){ S.side=camL.z<0?-1:1; S.sideOk=true; } }
    const mz=S.side<0?1:-1; self.scale.z=mz; if(see) camL.z*=mz; else camL.set(-0.35,1.5,-2.0);
    const mo=tv[0]; if(st.mouth&&st.mouth.length===3){ mo.set(st.mouth[0],st.mouth[1],st.mouth[2]).applyMatrix4(inv); mo.z*=mz; } else mo.set(0.66,1.60,0.02); if(!isFinite(mo.x)||mo.length()>4) mo.set(0.66,1.60,0.02);
    if(first){ S.gx=mo.x; S.gy=mo.y; S.gz=mo.z; S.ask=ask; S.talk=talk; S.mic=clamp(+st.go||0,0,1); S.micV=0; S.look=0; S.lookT=T+2.5+r()*4; S.was=ask>0.5; S.legS=S.leg; S.h.fill(0); G2.fill(0); G2[0]=S.leg; G2[10]=S.mic; S.cl=ask>0.5?0:1; S.clT=T+2+r()*3; G2[14]=S.cl; }
    { const k=Math.min(1,dt*6); S.gx+=(mo.x-S.gx)*k; S.gy+=(mo.y-S.gy)*k; S.gz+=(mo.z-S.gz)*k; }
    if(st.mic&&st.mic.length===3){ const q=tv[13].set(st.mic[0],st.mic[1],st.mic[2]).applyMatrix4(inv); q.z*=mz; if(first||S.mx==null){ S.mx=q.x; S.my=q.y; S.mz=q.z; } const k=Math.min(1,dt*18); S.mx+=(q.x-S.mx)*k; S.my+=(q.y-S.my)*k; S.mz+=(q.z-S.mz)*k; } else S.mx=null;   /* (where the stage wants the microphone's ball: r3d-hand.js micSpot, in front of his drawn chin bar) */
    /* HER PLACE: while he is bent over, out of breath, she waits half a step back; when he straightens up she steps in, one boot after the other */
    const want=clamp(0.575-Math.hypot(mo.x,mo.z),0,0.36); if(first) G2[12]=clamp(1.50-S.gy,0,0.16); const low=glide(12,clamp(1.50-S.gy,0,0.16),3.0,dt);
    if(first){ S.bk=S.bk0=want>0.09?want:0; S.stp=-1; if(S.bk0>0){ S.leg=S.legS=G2[0]=-1; S.legT=T+12; } } else if(S.stp<0&&S.bk0>0&&want<0.45*S.bk0){ S.stp=0; S.flip=0; S.k1=S.leg>0?0:1; S.legT=T+9; }
    if(S.stp>=0){ S.stp+=dt/1.10; if(S.stp>0.42&&!S.flip){ S.flip=1; S.leg=-S.leg; S.legT=T+9+r()*10; } if(S.stp>=1){ S.bk=S.bk0=0; S.stp=-1; } else S.bk=S.bk0*(1-sst(0.04,0.96,S.stp)); }
    const bk=S.bk+BK0, stp=S.stp, stride=stp>0?Math.sin(PI*stp):0;
    const goT=clamp(+st.go||0,0,1); S.mic=glide(10,goT,6.6,dt); S.micV=G2[11]; const u=sst(0,1,clamp(S.mic,0,1));

    /* WHERE SHE LOOKS: at him, while she asks and while he answers (the owner: "she looks at the rider"); for a moment at her cards now and then; into the lens only now and then in a pause, when nobody speaks */
    if(first) S.nq=0; if(ask>0.5&&!S.was){ S.nq++; if(S.look===1){ S.look=0; S.lookT=T+4+r()*5; S.bT=Math.min(S.bT,T+0.10); } } S.was=ask>0.5; if(talk<0.5) S.his=T; else if(S.look===1&&T-S.his<4) S.lookT=Math.min(S.lookT,T+0.10);
    if(T>S.lookT){ if(S.look!==0){ S.look=0; S.lookT=T+7+r()*9; S.bT=Math.min(S.bT,T+0.12); } else if(talk>0.5&&T-S.his<4) S.lookT=S.his+4+r()*4; else if(ask<0.5&&talk<0.5&&r()<0.10){ S.look=1; S.lookT=T+0.8+r()*0.6; } else { S.look=2; S.lookT=T+0.55+r()*0.5; } }
    if(T>S.sacT){ S.sx=(r()-0.5)*0.040; S.sy=(r()-0.5)*0.024; S.sacT=T+0.5+r()*1.7; }
    const look=S.look, gaze=tv[2]; if(look===1) gaze.copy(camL); else if(look===2) gaze.set(0.30-bk,1.03,-0.17); else gaze.set(S.gx+S.sx*0.4,S.gy+0.078+0.30*low+S.sy,S.gz+S.sx);
    S.lk=glide(2,look===1?1:0,6.5,dt);
    { const k=first?1:Math.min(1,dt*20); S.ex+=(gaze.x-S.ex)*k; S.ey+=(gaze.y-S.ey)*k; S.ez+=(gaze.z-S.ez)*k; }

    /* THE WEIGHT: on one leg, now and then on the other; the standing hip goes out and up, the shoulders tilt the other way */
    if(T>S.legT){ S.leg=-S.leg; S.legT=T+9+r()*12; } const wl=S.legS=glide(0,S.leg,stp>=0?7.5:3.1,dt);   /* +1 = on her right leg */
    const br=S.br=Math.sin(T*TAU/4.2), hy0=BY+0.035*noise(T,4)-0.03*wl;
    eul(qa,hy0,-0.042*wl+0.006*noise(T,3),-0.030+0.006*noise(T,5));
    { const lat=0.020*wl+0.004*noise(T,2), fw=0.004*noise(T,1)+0.014, hb=bones[B.hips].position.set(rest[B.hips].x+fw*Math.cos(hy0)+lat*Math.sin(hy0)-bk, 0, rest[B.hips].z+lat*Math.cos(hy0)-fw*Math.sin(hy0));
      /* as high as the standing leg, almost straight, carries her: the free knee gives by what is left */
      let y0=9; for(let k=0;k<2;k++){ const f=feet[k], o=tv[3].copy(off[k?B.thighR:B.thighL]).applyQuaternion(qa), st0=clamp(k?-wl:wl,0,1), ax=f.x+0.050*st0*Math.cos(FY)-bk, az=f.z-0.050*st0*Math.sin(FY), dx=hb.x+o.x-ax, dz=hb.z+o.z-az, D=(LTH+LSH)*0.9991; const y=0.078+Math.sqrt(Math.max(0.3,D*D-dx*dx-dz*dz))-o.y; y0=y0>8?y:y0-0.004*Math.log(1+Math.exp((y0-y)/0.004)); }
      hb.y=y0+0.0008*br-0.024*stride*stride; }
    put(B.hips,qa); Pw[B.hips].copy(bones[B.hips].position);
    /* the spine and the chest: back over the hips; breathing; turned toward him a little as the microphone goes out, toward the lens when she looks into it */
    const cy=hy0-0.10-0.20*u+0.10*S.lk+0.015*noise(T,7); S.cy=cy;
    eul(qa,lerp(hy0,cy,0.45),0.014*wl,0.012+0.004*br-0.22*low-0.012*u); put(B.spine,qa);
    eul(qa,cy,0.040*wl+0.010*noise(T,6)+0.018+0.036*u,-0.010+0.009*br-0.058*u-0.45*low-0.030*stride); put(B.chest,qa);

    /* the nods and the tilt while he talks; small moves of the head with her own words */
    if(S.talk>0.5&&S.ask<0.3){ if(T>S.nodT){ S.nod=0.001; S.nodA=0.078+0.060*r(); S.nodT=T+2.2+r()*4.5; S.nodN=r()<0.45?1:0; } } else if(T>S.nodT) S.nodT=T+1.5+r()*2;
    if(S.nod>0){ S.nod+=dt/0.52; if(S.nod>=1){ if(S.nodN>0){ S.nodN=0; S.nod=0.001; S.nodA*=0.7; } else S.nod=0; } } const nodP=S.nod>0?S.nodA*Math.sin(S.nod*PI):0;
    if(T>S.tiltT){ S.tiltG=S.talk>0.5?(r()<0.72?1:-0.7)*(0.055+0.080*r()):0.7*(r()-0.34)*0.26; S.tiltT=T+3+r()*5; } S.tilt=glide(4,S.tiltG,2.8,dt);
    /* THE HEAD: between him and the lens (the eyes do the rest); a soft spring, the eyes are there first */
    const hp=tv[3].copy(rest[B.head]).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]); hp.y+=0.035;
    { const dx=gaze.x-hp.x, dy=gaze.y-hp.y, dz=gaze.z-hp.z; let az=Math.atan2(-dz,dx), el=Math.atan2(dy,Math.hypot(dx,dz)); if(look===1) az=az-0.15; else if(look===2){ az=az+0.05; el*=0.55; } else az=az+0.35-0.07*S.ask;
      az=clamp(az,cy-0.90,cy+0.80); el=clamp(el,-0.45,0.42); const W=look===1||S.lk>0.3?7.2:6.4; if(first){ S.hy=az; S.hp=el; S.hyv=S.hpv=0; }
      S.hyv+=(W*W*wrapPi(az-S.hy)-2*W*S.hyv)*dt; S.hy+=S.hyv*dt; S.hpv+=(W*W*(el*(0.62+1.0*low)-S.hp)-2*W*S.hpv)*dt; S.hp+=S.hpv*dt; }
    const hY=S.hy+0.022*noise(T,8)+0.020*speak*Math.sin(T*3.1), hP=S.hp-nodP+0.016*noise(T,9)-0.030*speak*Math.sin(T*4.3+1)-0.015, hR=S.tilt+0.022*noise(T,10)+0.020-0.06*S.lk;
    eul(qh,hY,hR,hP); qa.slerpQuaternions(Qw[B.chest],qh,0.42); put(B.neck,qa); put(B.head,qh);
    /* THE FACE: the jaw with her voice; the smile, which comes and goes while she listens and lives in the whole face: the corners go out and back, the cheeks rise and turn up to the light, the lids close in a little; the brows */
    const sad=/^(fall|dnf|l_lost|passed|crash|hurt)/.test(st.key||"")?0.55:1, sm=(look===1?0.80:S.ask>0.5?0.40+0.14*noise(T*1.3,13):0.30+0.30*sst(-0.05,0.75,noise(T,13))+(S.nod>0?0.10:0))*sad;   /* (a friendly face, not one fixed grin: she smiles more when he laughs off a good day, less when he talks about a fall) */ S.smile+=(sm-S.smile)*Math.min(1,dt*(sm>S.smile?3.6:2.0)); S.oo+=((0.5+0.5*Math.sin(T*8.7+Math.sin(T*3.3)*2))*speak-S.oo)*Math.min(1,dt*14);
    eul(qb,0,0,-(0.001+0.018*sst(0.84,0.99,S.smile)+0.013*S.talk*sst(0.05,0.70,noise(T*0.8,17))+0.092*speak)); qa.multiplyQuaternions(Qw[B.head],qb); put(B.jaw,qa);
    { const s=S.smile, out=0.0058*s-0.0046*S.oo, up=0.0072*s*(1-0.28*s)-0.0012*speak, bk=-0.0048*s+0.0018*S.oo; shift(B.lipU,-0.0010*s,0.0020*sst(0.72,1,s)+0.0014*speak,0);
      for(let k=0;k<2;k++){ const sg=k?1:-1, m=k?B.smR:B.smL, h=k?B.ckR:B.ckL, w=k?0.86:1.08, c=(s+0.24*speak)*(k?0.92:1.04); shift(m,bk*w,up*w,sg*out*w); eul(qb,-sg*0.35*s*w,0,-0.46*s*w); qa.multiplyQuaternions(Qw[B.head],qb); put(m,qa); shift(h,0.0052*c,0.0074*c,sg*0.0021*c); eul(qb,sg*0.07*c,0,0.30*c); qa.multiplyQuaternions(Qw[B.head],qb); put(h,qa); } }
    S.brow+=((S.ask>0.5?0.0004+0.0030*speak*sst(-0.35,0.65,noise(T*2.1,15)):S.talk>0.5?0.0006+0.0022*sst(-0.05,0.70,noise(T*1.2,15)):0)+0.0010*S.lk+0.014*low-S.brow)*Math.min(1,dt*6); shift(B.brow,0,S.brow,0); eul(qb,-0.018-0.6*S.brow,0,0); qa.multiplyQuaternions(Qw[B.head],qb); put(B.brow,qa);
    /* the eyes: at the target (at him: a hair toward the lens, so that their blue is seen from the side) */
    const hinv=qc.copy(Qw[B.head]).invert();
    for(let k=0;k<2;k++){ const ei=k?B.eyeR:B.eyeL; bones[ei].position.x=off[ei].x-0.0018*S.bl; const ep=tv[5].copy(off[ei]).applyQuaternion(Qw[B.head]).add(Pw[B.head]), dl=tv[6].set(S.ex,S.ey,S.ez).sub(ep).applyQuaternion(hinv); const ey=clamp(Math.atan2(-dl.z,dl.x)+(look===0?0.15:0),-0.52,0.54), e2=clamp(Math.atan2(dl.y,Math.hypot(dl.x,dl.z)),-0.45,0.35); eul(qb,ey,0,e2); qa.multiplyQuaternions(Qw[B.head],qb); put(ei,qa); S.ep=e2; }
    /* the blink: every 3 to 6 s (and with a big turn of the eyes), the upper lid follows the eye down */
    if(T>S.bT){ S.bD=0.0001; S.bT=T+3+r()*3; if(r()<0.14) S.bT=T+0.34; } let bl=0; if(S.bD>0){ S.bD+=dt; const q=S.bD; bl=q<0.075?q/0.075:q<0.115?1:q<0.25?1-(q-0.115)/0.135:0; if(q>=0.25) S.bD=0; } S.bl=bl;   /* (a closing lid presses the ball back a little: the dome of the iris stays under it) */
    { const lo=Math.min(0,S.ep)*(0.70-1.1*low)+Math.max(0,S.ep)*0.58-0.018*S.smile-0.040*sst(0.70,1,S.smile), lidA=lo+(-0.735-lo)*bl; eul(qb,0,0,lidA); qa.multiplyQuaternions(Qw[B.head],qb); bones[B.lidL].position.x=off[B.lidL].x+0.0024*bl; bones[B.lidR].position.x=off[B.lidR].x+0.0024*bl; put(B.lidL,qa); put(B.lidR,qa); }
    /* the hair on her back and the lock in front follow a turn of the head late, and sway; the pass hangs down */
    { const rel=hY-cy, yv=S.hyv; const ky=spring(0,0.075*rel-0.010*yv,46,5.2,dt,0.22), kr=spring(2,0.014*Math.sin(T*0.7)+0.10*hR,40,5.0,dt,0.16), fr=spring(4,0.016*Math.sin(T*0.83+1)+0.045*rel+0.006*yv,52,5.4,dt,0.16), fp=spring(6,0.016+0.010*Math.sin(T*0.61+2)-0.05*nodP,52,5.4,dt,0.12);
      eul(qb,ky,kr,0); qa.multiplyQuaternions(Qw[B.chest],qb); put(B.hairK,qa); eul(qb,0,fr,Math.max(0.006,fp)); qa.multiplyQuaternions(Qw[B.chest],qb); put(B.hairF,qa); eul(qb,0,fr*0.8+0.002,Math.max(0.006,fp*0.9)); qa.multiplyQuaternions(Qw[B.chest],qb); put(B.hairL,qa);
      const ps=spring(8,0.020*Math.sin(T*0.9),30,3.0,dt,0.3), pp=spring(10,0.030+0.012*br-0.05*S.micV*0.2,30,3.2,dt,0.3); eul(qa,cy,ps,Math.max(0,pp)); put(B.pass,qa); }

    /* THE MICROPHONE: from her chin to his mouth and back, one smooth arc */
    const myMouth=tv[5].set(H0[0]+0.093,H0[1]-0.052,0).sub(rest[B.head]).applyQuaternion(Qw[B.head]).add(Pw[B.head]), hisMouth=tv[6].set(S.gx,S.gy,S.gz);
    const shR=tv[7].copy(rest[B.armR]).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]);
    /* at her mouth: a hand's breadth in front and below, leaning back to it; at his: under his chin, almost upright, leaning to him */
    const pA=tv[3].set(0.062,-0.064,0.030).applyQuaternion(Qw[B.head]).add(myMouth), aA=tv[4].set(-0.46,0.88,-0.10).applyQuaternion(Qw[B.head]);
    const dh=tv[8].set(hisMouth.x-shR.x,0,hisMouth.z-shR.z).normalize(), pB=tv[9].copy(hisMouth).addScaledVector(dh,-0.175); pB.y-=0.105; if(S.mx!=null) pB.set(S.mx,S.my,S.mz);   /* (a short forearm's length off his chin bar and below it, as a reporter holds it: her elbow stays bent, she does not fend him off at arm's length) */
    const aB=tv[10].copy(dh).multiplyScalar(0.42); aB.y=0.908;
    const head=tv[0].copy(pA).lerp(pB,u); head.y-=0.030*Math.sin(PI*u); head.y+=0.004*Math.sin(T*1.9)*(1-0.5*u)+0.009*u*noise(T*1.5,15); head.x+=0.006*u*noise(T*1.2,16); const aim=tv[1].copy(aA).lerp(aB,u).normalize(), grip=tv[2].copy(head).addScaledVector(aim,-micLen);
    /* the hand: the microphone's axis through the fist, the knuckles away from the elbow */
    const el0=tv[11].set(0.004,1.045,0.215).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]); el0.lerp(tv[12].copy(shR).lerp(grip,0.5),0.55*u); const fwd=tv[12].copy(grip).sub(el0);
    frameQ(qc,micAx,HL[1],aim,fwd); const wrist=tv[3].copy(micGrip).applyQuaternion(qc).negate().add(grip);
    { const dw=tv[4].subVectors(wrist,shR), L=dw.length(), Lm=LUA+LFA-0.012; if(L>Lm) wrist.copy(shR).addScaledVector(dw,Lm/L); }
    armIK(1,wrist,qc,tv[8].set(-0.30-0.25*u,-1,0.44-0.22*u).applyQuaternion(Qw[B.chest]),u);
    /* the left hand: the cards at the waist while she asks, small beats with her words; lowered and easy while he talks, up again when she looks at them */
    if(S.ask>0.5||look===2) { S.cl=0; S.clT=T+0.9+r()*1.6; } else if(T>S.clT){ S.cl=S.cl>0.5?(r()<0.35?0:1):(S.talk>0.5||r()<0.5?1:0); S.clT=T+7+r()*8; } const lo=glide(14,S.cl,2.9,dt);
    if(speak>0.50&&T>S.beatT){ S.beatG=0.55+0.65*r(); S.beatE=T+0.18+0.16*r(); S.beatT=T+0.8+r()*1.7; }
    { const bt=glide(8,T<S.beatE?S.beatG:0,9.2,dt), gl=glide(6,look===2?1:0,5.5,dt), w2=tv[8].set(lerp(0.222,0.176,lo)+0.008*speak+0.004*noise(T,11)+0.034*bt+0.020*Math.sin(PI*lo),lerp(1.022,0.898,lo)+0.004*speak*Math.sin(T*3.7)+0.003*br+0.040*gl+0.070*bt,lerp(-0.104,-0.186,lo)-0.036*bt).sub(rest[B.chest]).applyQuaternion(Qw[B.chest]).add(Pw[B.chest]);
      const l2=tv[9].set(lerp(0.66,0.80,lo)+0.10*bt,lerp(0.24,-0.44,lo)+0.42*bt,lerp(0.66,0.40,lo)-0.16*bt).applyQuaternion(Qw[B.chest]), t2=tv[10].set(lerp(-0.22,0.24,lo),0.95,lerp(-0.24,-0.30,lo)).applyQuaternion(Qw[B.chest]); frameQ(qd,HL[0],HT[0],l2,t2); armIK(0,w2,qd,tv[4].set(lerp(-0.72,-0.95,lo),-1,lerp(-0.62,-0.55,lo)).applyQuaternion(Qw[B.chest]),0); }
    /* THE LEGS: the boots stay where they stand; the free knee gives */
    for(let k=0;k<2;k++){ const hi=k?B.thighR:B.thighL, ki=k?B.shinR:B.shinL, fi=k?B.footR:B.footL, fa=clamp(k?-wl:wl,0,1);
      let ox=-S.bk0, up=0, tip=0; if(stp>=0){ const one=k===S.k1, s=clamp((stp-(one?0.03:0.50))/0.45,0,1), hr=one?sst(0,0.5,s)*(1-sst(0.5,1,s)):sst(0.24,0.50,stp)*(1-sst(0.35,0.85,s)); ox*=1-sst(0,1,s); up=0.045*Math.sin(PI*s)+0.040*hr; tip=0.14*Math.sin(PI*clamp((s-0.55)/0.45,0,1))-0.40*hr; }
      const hpw=tv[3].copy(off[hi]).applyQuaternion(Qw[B.hips]).add(Pw[B.hips]), an=tv[4].copy(feet[k]); an.x+=ox-BK0; an.y=0.078+0.004*fa+up; an.x+=0.050*fa*Math.cos(FY); an.z-=0.050*fa*Math.sin(FY);
      const kp=tv[5].set(1,0,(k?1:-1)*(0.14-0.09*fa)).applyAxisAngle(YU,FY), kn=tv[6]; twoBone(hpw,an,LTH,LSH,kp,kn); frameQ(qa,TH[k],X1,tv[7].subVectors(kn,hpw),kp); put(hi,qa); frameQ(qa,SH[k],X1,tv[7].subVectors(an,kn),kp); put(ki,qa); eul(qa,FY,0,-0.02*fa+tip); put(fi,qa); }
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
