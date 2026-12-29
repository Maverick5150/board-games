/* MOTOCROSS WAR 3D - WHAT STANDS BESIDE THE TRACK AND MOVES (brief 93, the CEO 2026-12-23: "Everything must move including the colored bumpers along the track").
   THE COLOURED BUMPERS (padded foam blocks, about 18 kg; bales of hay before 1996) stand along the EDGES of the lanes, as on a real Supercross floor: up the sides of the jumps, on the lip of a berm, down the start
   straight. A block that is touched by a wheel, a boot, a sliding bike, a tumbling rider or another block is a small rigid body: it is pushed, slides, spins, tips over, squashes a little and springs back, and
   stays where it ended for the rest of the race. The rider never gives way: his drawn path is the model's.
   - THE GROUND: Y(x, z) = the dirt as drawn (Course.ground, the shoulders, the start strip, the floor), kept in a grid that is filled where somebody asks. IN(x, z) = how deep inside a lane a place is (m).
   - THE SOLVER: fixed steps of 1/60 s; a box on its eight corners and the middles of its long edges against the ground (impulses, friction), three balls along its length against bikes, bodies and the other blocks. A block at rest costs nothing; at
     most CAP awake (8 on the Fire TV, 24 above). No Math.random, no clock of the machine: the same frames give the same blocks.
   - NEVER ON THE RACING LINE: inside a lane (deeper than KEEP) the dirt pushes a rolling block back out, so none comes to rest where they ride.
   - THE MEMORY: every awake block's place, 15 times a second for the last 9 s: an instant replay shows the blocks as they were (at(t); live()).
   - THE BRIDGE for the crash code (CONTRACT-8): hit(x, z, vx, vz, mass, radius) -> 0..1, near(x, z, r, out) -> n. No call allocates anything.
   Only the awake blocks' rows of the instance buffer go up to the GPU. ES module (three.js r160). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,sstep,vnoise,rngf,canvas} from "./r3d-util.js";
import {groundU,stadU,ROUGH_SOIL} from "./r3d-dirt-light.js";   /* (the lit tiers: a block stands in the ground's own light) */
import {CRISP_GLSL} from "./r3d-crisp.js";   /* (crystal clear surfaces: mxStripe, the zip's teeth on the blocks without sparkle) */
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar;
const CO=()=>MXG.Course;
const G=9.81, H=1/60, PI=Math.PI;

/* ---------------- the wind (brief 93): one clock, the gusts of the riders who go by near the lens, the knocks a fence has taken. Banners, flags, rope, tape and fence cloth read them in their vertex shaders ---------------- */
export const WIND={uT:{value:0},uG:{value:[0,1,2].map(()=>new THREE.Vector4(0,0,0,0))},uK:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,0,0,9))}};
let wK=0;
/* something ran into a fence at (x, z): it shakes there for a second and a half */
export function windKnock(x,z,amp){ const v=WIND.uK.value[wK]; wK=(wK+1)%4; v.set(x,z,clamp(amp,0,1.4),0); }
const wD=[0,0,0];
export function windFrame(dt,tw,cam,RST){ WIND.uT.value=tw%600; const K=WIND.uK.value, Q3=WIND.uG.value; for(let i=0;i<4;i++) K[i].w=Math.min(9,K[i].w+Math.max(0,dt)); wD[0]=wD[1]=wD[2]=1e9; let n=0; const cx=cam.position.x, cz=cam.position.z;
  if(RST) for(let i=0;i<RST.length;i++){ const s=RST[i]; if(!s||s.visible===false||s.crash||s.v<5) continue; const dx=s.x-cx, dz=s.z-cz, d=dx*dx+dz*dz; let k=d<wD[0]?0:d<wD[1]?1:d<wD[2]?2:3; if(k>2) continue; for(let q=2;q>k;q--){ wD[q]=wD[q-1]; Q3[q].copy(Q3[q-1]); } wD[k]=d; Q3[k].set(s.x,s.z,Math.min(1.3,s.v/15),0); n++; }
  for(let q=Math.min(3,n);q<3;q++) Q3[q].z=0; }
export const GLSL_WIND="uniform float uT; uniform vec4 uG[3]; uniform vec4 uK[4]; float gustAt(vec2 p){ float g=0.0; for(int i=0;i<3;i++){ vec2 d=p-uG[i].xy; g+=uG[i].z*exp(-dot(d,d)*0.045); } return min(g,1.5); } float knockAt(vec2 p){ float k=0.0; for(int i=0;i<4;i++){ vec2 d=p-uK[i].xy; k+=uK[i].z*exp(-dot(d,d)*0.12-uK[i].w*2.3)*cos(uK[i].w*17.0); } return k; }\n";

/* ---------------- NOTHING IN FRONT OF THE RIDERS (number 6's rule, r3d-cams.js way()): does a thing r m wide to either side, its foot at y0, its top at y1, stand between the lens e and the riders' way through the shot
   (way: n points of a rider's hip; what hides less than an axle, 0.72 m under it, may stay)? Asked once at a cut, for the people (r3d-crew.js), the feather flags (r3d-world.js) and the blocks; nothing is allocated ---------------- */
export function inTheWay(e,way,x,z,r,y0,y1){ const dx=x-e.x, dz=z-e.z, d=Math.sqrt(dx*dx+dz*dz); if(!way||!way.n||d<0.3) return false; const ux=dx/d, uz=dz/d, w=r/d, P=way.P; let pa=0, ps=0, px=0, py=0, pz=0;
  for(let i=0;i<way.n;i++){ const X=P[i*3]-e.x, Y=P[i*3+1], Z=P[i*3+2]-e.z, a=X*ux+Z*uz, s=a>0.5?(Z*ux-X*uz)/a:9; let A=-1, H=0; if(Math.abs(s)<w){ A=a; H=Y; }
    else if(i&&a>0.5&&pa>0.5&&(s>0)!==(ps>0)&&(X-px)*(X-px)+(Z-pz)*(Z-pz)<256){ const u=ps/(ps-s); A=pa+(a-pa)*u; H=py+(Y-py)*u; }   /* (he rides across that line between two points) */
    if(A>d+0.9){ const q=d/A, lo=e.y+(H-0.72-e.y)*q, hi=e.y+(H+0.95-e.y)*q; if(y1>lo&&y0<hi) return true; } pa=a; ps=s; px=X; py=Y; pz=Z; }
  return false; }

/* ---------------- the ground beside the track, as drawn ---------------- */
/* (number 30 B) A STADIUM LANE'S SIDE: a jump is cut by a machine: a steep side with a crumbled foot, not a round shoulder; a flat lane runs out gently as before. eh = how high the lane's edge stands over the shoulder's outer end (m) ->
   [how far out the cut ends, how far out the foot ends (m), how much of the height the cut takes] (r3d-track.js draws it, exact() below stands things on it) */
export function shoulderOf(eh){ const k=sstep(0.35,0.8,eh); return [0.91+(0.08+eh*0.42-0.91)*k,2.21+(0.3+eh*0.95-2.21)*k,0.37+0.25*k]; }
export function groundOf(C,floor,cell){
  const Co=CO(), cs=cell||0.5, B=5, hash=new Map(), key=(i,j)=>(i+4096)*8192+(j+4096), out=C.kind!=="stadium", dip=out?0.55:0.3, st=Math.max(1,Math.round(1/C.ds)), o={};
  const put=(x,z,v)=>{ const k=key(Math.floor(x/B),Math.floor(z/B)); let a=hash.get(k); if(!a) hash.set(k,a=[]); a.push(v); };
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; const grow=(x,z)=>{ if(x<x0) x0=x; if(x>x1) x1=x; if(z<z0) z0=z; if(z>z1) z1=z; };
  for(let i=0;i<C.N;i+=st){ put(C.x[i],C.z[i],i); grow(C.x[i],C.z[i]); }
  if(C.S&&C.S.n) for(let i=0;i<C.S.n;i+=st){ put(C.S.x[i],C.S.z[i],-1-i); grow(C.S.x[i],C.S.z[i]); }
  const m=14; x0-=m; z0-=m; x1+=m; z1+=m; const nx=Math.ceil((x1-x0)/cs)+2, nz=Math.ceil((z1-z0)/cs)+2, tw=(nx>>4)+1, TL=new Array(tw*((nz>>4)+1)).fill(null);   /* (tiles of 16 x 16 places, made where somebody asks: [height, depth] each) */
  const near=[], lastS=[]; const R={y:0,in:0};
  /* every lane that passes within reach of (x, z): its surface there (the highest is what is seen), and the deepest "inside" */
  function exact(x,z){
    let y=floor(x,z), inn=-99; near.length=0; const ci=Math.floor(x/B), cj=Math.floor(z/B), rc=out?3:2;
    for(let a=-rc;a<=rc;a++) for(let b=-rc;b<=rc;b++){ const L=hash.get(key(ci+a,cj+b)); if(L) for(let q=0;q<L.length;q++) near.push(L[q]); }
    near.sort((p,q)=>p-q);
    /* runs of neighbouring samples = one pass of the track; its nearest sample stands for it */
    let bi=null, bd=1e9, prev=null;
    const take=()=>{ if(bi==null) return; if(bi<0){ const i=-1-bi, S=C.S, dx=x-S.x[i], dz=z-S.z[i], la=-dx*Math.sin(S.th[i])+dz*Math.cos(S.th[i]), al=dx*Math.cos(S.th[i])+dz*Math.sin(S.th[i]), a=Math.abs(la), hw=S.hw[i]; if(Math.abs(al)<1.6){ if(a<hw+1.5){ const g=(S.y[i]||0)+(a<=hw?0.02:0.02-(0.08+(S.y0?S.y[i]-S.y0[i]:0))*(a-hw)/1.5); if(g>y) y=g; } if(hw-a>inn) inn=hw-a; } }
      else { const i=bi, dx=x-C.x[i], dz=z-C.z[i], cth=Math.cos(C.th[i]), sth=Math.sin(C.th[i]), la=-dx*sth+dz*cth, al=(dx*cth+dz*sth)/Math.max(0.35,1-C.k[i]*la), a=Math.abs(la), hw=C.hw[i], s=i*C.ds+clamp(al,-1.5,1.5);
        if(Math.abs(al)<3&&a<hw+(out?9:2.9)){ let g; if(a<=hw) g=Co.ground(C,s,la); else { const edge=Co.ground(C,s,la<0?-hw:hw), f=Co.frame(C,s,o); const lo=(f.y||0)+(C.tilt?Math.min(0,C.tilt[i]*la):0)-dip; if(out) g=edge+(lo-edge)*sstep(0,1,(a-hw)/2.2); else { const h=shoulderOf(edge-lo), d=a-hw; g=edge+(lo-edge)*(d<h[0]?h[2]*d/h[0]:d<h[1]?h[2]+(1-h[2])*(d-h[0])/(h[1]-h[0]):1); } } if(g>y) y=g; if(hw-a>inn) inn=hw-a; } }
      bi=null; bd=1e9; };
    for(let q=0;q<near.length;q++){ const v=near[q]; if(prev!=null&&Math.abs(v-prev)>st*4+1) take(); prev=v; const X=v<0?C.S.x[-1-v]:C.x[v], Z=v<0?C.S.z[-1-v]:C.z[v], d=(X-x)*(X-x)+(Z-z)*(Z-z); if(d<bd){ bd=d; bi=v; } }
    take(); R.y=y; R.in=inn; return R; }
  let nT=null, nK=0; function node(i,j){ const t=(j>>4)*tw+(i>>4); let A=TL[t]; if(!A) A=TL[t]=new Float32Array(512).fill(NaN); const k=((j&15)*16+(i&15))*2; if(A[k]!==A[k]){ const r=exact(x0+i*cs,z0+j*cs); A[k]=r.y; A[k+1]=r.in; } nT=A; nK=k; }
  const O={x0,z0,nx,nz,cs,exact,y:0,gx:0,gz:0,in:0,ix:0,iz:0};
  /* the ground at (x, z): O.y, its slope O.gx / O.gz; the lane's depth O.in and its slope */
  O.at=function(x,z){ let u=(x-x0)/cs, v=(z-z0)/cs; if(u<0) u=0; else if(u>nx-1.01) u=nx-1.01; if(v<0) v=0; else if(v>nz-1.01) v=nz-1.01; const i=u|0, j=v|0, fu=u-i, fv=v-j; node(i,j); const ya=nT[nK], ia=nT[nK+1]; node(i+1,j); const yb=nT[nK], ib=nT[nK+1]; node(i,j+1); const yc=nT[nK], ic=nT[nK+1]; node(i+1,j+1); const yd=nT[nK], id=nT[nK+1]; O.y=(ya*(1-fu)+yb*fu)*(1-fv)+(yc*(1-fu)+yd*fu)*fv; O.gx=((yb-ya)*(1-fv)+(yd-yc)*fv)/cs; O.gz=((yc-ya)*(1-fu)+(yd-yb)*fu)/cs;
    O.in=(ia*(1-fu)+ib*fu)*(1-fv)+(ic*(1-fu)+id*fu)*fv; O.ix=((ib-ia)*(1-fv)+(id-ic)*fv)/cs; O.iz=((ic-ia)*(1-fu)+(id-ib)*fu)/cs; return O; };
  return O; }

/* ---------------- where they stand ----------------
   Both edges of every lane, the inner face FACE m inside the dirt's edge (a rider's wheels stay 0.4 m inside it, his boots and pegs reach 0.3 m out: who uses the whole lane clips one), one row where two lanes share a
   narrow strip (it changes from one lane's edge to the other's every 14 m), up the sides of the jumps, on the lip of a berm, two or three at the inside of a turn, both sides of the start straight */
export function placeBlocks(C,look,q,Y,size){
  const Co=CO(), o={}, o2={}, L=C.L, F=C.layout&&C.layout.floor, cand=[], out=[], FACE=q.blockFace!=null?q.blockFace:0.50, HX=size[0]/2, HZ=size[2]/2, step=size[0]+(q.lo?0.95:0.72), st=Math.max(1,Math.round(1/C.ds)), rnd=rngf(7919+Math.round(L*10));
  /* how far (x, z) is from the nearest edge of any OTHER piece of dirt (its own piece within skip m of s does not count) */
  const other=(x,z,s,skip)=>{ let b=1e9; for(let i=0;i<C.N;i+=st){ if(s>=0){ let d=Math.abs(i*C.ds-s); d=Math.min(d,L-d); if(d<skip) continue; } const dx=C.x[i]-x, dz=C.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.hw[i]; if(d<b) b=d; }
    if(C.S&&C.S.n&&s>=0) for(let i=0;i<C.S.n;i+=st){ const dx=C.S.x[i]-x, dz=C.S.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.S.hw[i]; if(d<b) b=d; } return b; };
  let nWay=0; const onWay=(x,z)=>{ if(!C.exit||C.exit.near(x,z)>=2.35) return false; nWay++; return true; };   /* (number 13: the way out is free; C.exit: r3d-exitgate.js) */
  const inHall=(x,z)=>!F||x>F[0]+0.4&&x<F[1]-0.4&&z>F[2]+0.4&&z<F[3]-0.4, lifted=(x,z)=>{ if(!C.deck) return false; for(const w of C.deck) for(let s=w[0]-3;s<=w[1]+3;s+=2){ const f=Co.frame(C,s,o2), dx=f.x-x, dz=f.z-z; if(dx*dx+dz*dz<(f.hw+3)*(f.hw+3)) return true; } return false; };
  for(const sd of [-1,1]) for(let s=1.6;s<L-1.6;s+=step){
    const f=Co.frame(C,s,o), k=f.k, turn=Math.abs(k)>1/30, inside=turn&&(k>0?1:-1)===sd, R=1/Math.max(1e-4,Math.abs(k)); let lat=f.hw-FACE+HZ, pr=1;
    const sl=(Co.ground(C,s+0.6,sd*(f.hw-0.1))-Co.ground(C,s-0.6,sd*(f.hw-0.1)))/1.2; if(Math.abs(sl)>0.40) continue;   /* (a face too steep for a block to lie on) */
    if(inside){ if(R-f.hw<0.8||((s/step|0)%2)) continue; lat=f.hw+0.18; pr=2; } else if(turn){ lat=f.hw-FACE*0.8+HZ; const seg=Math.floor(s/26); if(((seg*2654435761)>>>0)%100<30) continue; }
    if(f.tag==="whoops") lat=f.hw+0.12+HZ;   /* (beside the whoops they lie level on the shoulder) */
    const x=f.x-Math.sin(f.th)*lat*sd, z=f.z+Math.cos(f.th)*lat*sd; if(!inHall(x,z)||lifted(x,z)) continue; if(other(x,z,s,16)<HZ+0.10||onWay(x,z)) continue;
    { const dx=-Math.sin(f.th)*sd, dz=Math.cos(f.th)*sd, h0=Y.exact(x,z).y, hi=Y.exact(x-dx*1.2,z-dz*1.2).y, ho=Y.exact(x+dx*1.2,z+dz*1.2).y, hc=Y.exact(f.x,f.z).y; if(h0>hi+0.16&&h0>ho+0.16||h0-hc>0.5||h0-Math.min(hi,ho)>0.42) continue; }   /* (trackside 1: never on a crest or high up a berm: a block lies flat on the ground at the track's edge) */
    cand.push({x,z,th:f.th,s,sd,pr,seg:Math.floor(s/14),tag:f.tag,turn}); }
  if(C.S&&C.S.n) for(const sd of [-1,1]) for(let d=(C.gateAt||2)+7;d<C.Ls-5;d+=step){ const f=Co.startFrame(C,d,o), lat=f.hw-0.12+HZ, x=f.x-Math.sin(f.th)*lat*sd, z=f.z+Math.cos(f.th)*lat*sd; if(!inHall(x,z)||lifted(x,z)||other(x,z,-1,0)<HZ+0.10||onWay(x,z)) continue; let near=1e9; for(let i=0;i<C.S.n;i+=st){ const dd=i*C.S.ds-d; if(Math.abs(dd)<14) continue; const dx=C.S.x[i]-x, dz=C.S.z[i]-z; near=Math.min(near,Math.sqrt(dx*dx+dz*dz)-C.S.hw[i]); } if(near<HZ+0.1||C.S.y0&&f.y-C.S.y0[Math.min(C.S.n-1,Math.round(d/C.S.ds))]>0.15) continue; cand.push({x,z,th:f.th,s:-1-d,sd,pr:0,seg:0,tag:"start",turn:false}); }
  /* first the start, then every other stretch of 14 m, then the rest: two lanes side by side share one row */
  const pass=c=>c.pr===0?0:c.pr===2?1:c.seg%2?3:2; cand.forEach((c,i)=>{ c.i=i; c.p=pass(c); }); cand.sort((a,b)=>a.p-b.p||a.i-b.i);
  for(const c of cand){ let ok=true; for(const b of out){ const dx=c.x-b.x, dz=c.z-b.z; if(dx*dx+dz*dz>12) continue; const cs=Math.cos(b.th), sn=Math.sin(b.th), u=Math.abs(dx*cs+dz*sn), v=Math.abs(-dx*sn+dz*cs); if(u<size[0]+0.12&&v<size[2]+0.12||u<1.1&&v<2.5&&!(b.s<0)!==!(c.s<0)||u<1.1&&v<2.5&&b.s>=0&&c.s>=0){ ok=false; break; } } if(ok) out.push(c); }
  const cap=Math.max(70,(q.blockMax||(q.lo?136:q.rank>=2?330:250))-nWay);   /* (tuff 15: about half as many as before: short chains, not a fence all round) */
   if(out.length>cap){ /* too many for this screen: whole stretches of the plain straights go first */ const keep=out.map((c,i)=>({c,i,w:(c.pr===0?5:c.pr===2?4:0)+(c.tag==="rhythm"?2.5:c.tag==="jump"||c.tag==="bigjump"?2.3:c.tag==="whoops"?2.3:c.turn?2.8:1.9)+(((c.seg*7+c.sd+3)*2654435761)>>>0)%1000/1000})); keep.sort((a,b)=>b.w-a.w); out.length=0; keep.slice(0,cap).forEach(k=>out.push(k.c)); }
  out.sort((a,b)=>(a.sd-b.sd)||(a.s-b.s));
  return lay(out,Y,size,rnd,q.lo?0:1); }
/* the pose of each on the ground: along the lane, leaning with the dirt under its four feet, sunk a little, set by hand (a few degrees and centimetres off) */
function lay(out,Y,size,rnd,loose){   /* (loose: the lit tiers: a row set down by hand and nudged by a race: up to 6 degrees, one in four up to 14, a hand's width out of line) */
  const HX=size[0]/2, HZ=size[2]/2, X=new THREE.Vector3(), N=new THREE.Vector3(), Z=new THREE.Vector3(), M=new THREE.Matrix4();
  for(const c of out){ const jy=(rnd()-0.5)*0.09+(rnd()<0.12?(rnd()-0.5)*0.25:0)+(loose?(rnd()-0.5)*0.21+(rnd()<0.25?(rnd()-0.5)*0.5:0):0), jl=(rnd()-0.5)*(loose?0.26:0.12); c.x+=-Math.sin(c.th)*jl; c.z+=Math.cos(c.th)*jl; const th=c.th+jy, cs=Math.cos(th), sn=Math.sin(th), hx=HX*0.8, hz=HZ*0.8, y=(u,v)=>Y.exact(c.x+cs*u-sn*v,c.z+sn*u+cs*v).y;
    const a=y(hx,hz), b=y(hx,-hz), d=y(-hx,hz), e=y(-hx,-hz), m=y(0,0), m1=y(hx,0), m2=y(-hx,0), K=0.12, sx=clamp((a+b-d-e)/(4*hx),-K,K), sz=clamp((a-b+d-e)/(4*hz),-K,K); X.set(cs,sx,sn).normalize(); Z.set(-sn,sz,cs); N.crossVectors(Z,X).normalize(); Z.crossVectors(X,N).normalize(); M.makeBasis(X,N,Z); c.q=new THREE.Quaternion().setFromRotationMatrix(M);
    /* (tuff 15: a block lies ON the highest place under it and is sunk 4 to 8 cm into it: never hanging by a corner, never tilted in the air) */
    c.y=Math.max(a,b,d,e,m,m1,m2)+N.y*size[1]/2-(0.04+0.04*rnd()); }
  return out; }

/* outdoors: bales of hay in short rows, the outside of a turn where it lets go, its inside, the foot of a jump's landing on both sides (pure, as above) */
export function placeBales(C,look,q,Y,size){
  const Co=CO(), o={}, L=C.L, out=[], rnd=rngf(6151+Math.round(L)), step=size[0]+0.10, cap=q.lo?44:90, spots=[]; let s0=-1, km=0, sm=0;
  for(let s=0;s<L;s+=2){ const k=Co.frame(C,s,o).k; if(Math.abs(k)>1/34){ if(s0<0){ s0=s; km=0; } if(Math.abs(k)>Math.abs(km)){ km=k; sm=s; } } else if(s0>=0){ if(s-s0>9) spots.push([s-7,km>0?-1:1,4,Math.abs(km)],[sm-1,km>0?1:-1,2,Math.abs(km)*0.6]); s0=-1; } }
  for(const f of C.feats) if(f.k==="jump"||f.k==="step") spots.push([f.to+1,1,3,0.05+(f.big?0.03:0)],[f.to+1,-1,3,0.05]);
  spots.sort((a,b)=>b[3]-a[3]); for(const [s1,sd,n,w] of spots){ if(out.length+n>cap) break; for(let j=0;j<n;j++){ const s=Co.wrap(C,s1+j*step), f=Co.frame(C,s,o), in2=w>0.05&&n===2, lat=sd*(f.hw-(in2?0.30:n===4?1.05:0.80)+size[2]/2), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat, g=Y.exact(x,z); if(g.in>1.1||s<4||s>L-4||C.exit&&C.exit.near(x,z)<2.9) continue; const sl=(Co.ground(C,s+0.6,sd*(f.hw-0.1))-Co.ground(C,s-0.6,sd*(f.hw-0.1)))/1.2; if(Math.abs(sl)>0.5) continue; if(C.S&&C.S.n){ let near=1e9; for(let i=0;i<C.S.n;i+=2){ const dx=C.S.x[i]-x, dz=C.S.z[i]-z; near=Math.min(near,Math.sqrt(dx*dx+dz*dz)-C.S.hw[i]); } if(near<0.8) continue; }
      if(out.some(b=>(b.x-x)*(b.x-x)+(b.z-z)*(b.z-z)<1.5)) continue; out.push({x,z,th:f.th,s,sd,tag:f.tag,turn:Math.abs(f.k)>1/34}); } }
  return lay(out,Y,size,rnd); }

/* ---------------- what a block looks like ---------------- */
/* (number 30 B) THE COVERS: foam blocks 1.5 m long in printed vinyl covers, two colours that go together at every venue. One small sheet of prints (512 x 128: eight cells of 256 x 32 would be too low to read; four of 256 x 64): R = the
   second colour's mask, G = white, B = black; the shader paints them on both long sides and a band over the top */
/* (the covers of a real floor are worn, dusty and dark: of ten blocks five black or dark green, three dusty brown, one dull red, one dull yellow; the printed band is a little lighter or darker, never a bright print) */
const PALA=["#20170d","#2f2725","#1f2b22","#2f2725","#1f2b22","#5a443c","#5a443c","#5a443c","#8c2f2a","#a88a35"], PALB=["#3b3226","#4a4038","#35453a","#1f1b1a","#2d3a30","#2e2420","#7a6258","#2e2420","#2a1514","#2a2218"], PALT=[0,1,5,2,8,3,6,4,9,7];
let COVERT=null; function coverTex(){ if(COVERT) return COVERT; const c=canvas(1024,512), x=c.getContext("2d"), W=[["MOTOCROSS",0],["HOLESHOT",1],["SEND IT",2],["BIG AIR",3],["WIDE OPEN",4],["ROOST",5],["TRIPLE",6],["GRIPPED",7]]; x.fillStyle="#000"; x.fillRect(0,0,1024,512); x.scale(2,2); if("filter" in x) x.filter="blur(0.5px)";
  W.forEach(([w,k0])=>{ const k=k0%4, X=(k0%2)*256, Y=(k0>>1)*64; x.save(); x.beginPath(); x.rect(X,Y,256,64); x.clip(); x.translate(X,Y); x.fillStyle="#f00"; if(k===0){ x.fillRect(0,0,34,64); x.fillRect(222,0,34,64); } else if(k===1){ for(let q=-1;q<3;q++){ x.beginPath(); x.moveTo(q*18+4,64); x.lineTo(q*18+30,0); x.lineTo(q*18+40,0); x.lineTo(q*18+14,64); x.fill(); x.beginPath(); x.moveTo(256-(q*18+4),64); x.lineTo(256-(q*18+30),0); x.lineTo(256-(q*18+40),0); x.lineTo(256-(q*18+14),64); x.fill(); } } else if(k===2){ x.fillRect(0,46,256,9); x.fillRect(0,8,256,5); } else { x.beginPath(); x.moveTo(0,0); x.lineTo(60,0); x.lineTo(24,64); x.lineTo(0,64); x.fill(); x.beginPath(); x.moveTo(256,64); x.lineTo(196,64); x.lineTo(232,0); x.lineTo(256,0); x.fill(); }
    x.font="italic 900 34px Arial, Helvetica, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; const m=Math.min(1,(k===0?176:150)/x.measureText(w).width); x.translate(128,k===2?30:33); x.scale(m,1); x.fillStyle="#0f0"; x.fillText(w,0,0); x.restore(); });
  const d=x.getImageData(0,0,1024,512).data, t=new THREE.DataTexture(new Uint8Array(d.buffer),1024,512,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=2; t.needsUpdate=true; return COVERT=t; }
/* a slab along x, its middle at the origin, its upper edges rounded, soiled toward the foot; the TV's: six sides (20 triangles), above: eight (28) */
function blockGeo(L,h,W,c,lo,bale){
  /* (trackside number 1) a soft foam brick in a vinyl cover: the corners are well rounded, the ends are rounded in too (the cover is a bag, not a box), the normals run smooth over all of it so
     the light rolls round the edges; four rings of eight points (the TV: six): 60 triangles (44). The faces are bulged and creased by the shader (r3d-props.js, FS_BK). */
  const t=bale?0.01:0.022, cc=bale?0.035:c*(lo?1.0:0.9), P=lo&&!bale?[[-W/2+cc*0.5,0],[W/2-cc*0.5,0],[W/2-t,h-cc*1.5],[W/2-t-cc*1.7,h],[-W/2+t+cc*1.7,h],[-W/2+t,h-cc*1.5]]:bale?[[-W/2+cc,0],[W/2-cc,0],[W/2,cc],[W/2-t,h-cc],[W/2-cc*1.2,h],[-W/2+cc*1.2,h],[-W/2+t,h-cc],[-W/2,cc]]:[[-W/2+cc*1.5,0],[W/2-cc*1.5,0],[W/2,cc*1.2],[W/2-t,h-cc*1.2],[W/2-t-cc*1.4,h],[-W/2+t+cc*1.4,h],[-W/2+t,h-cc*1.2],[-W/2,cc*1.2]], n=P.length, pos=[], nor=[], col=[], idx=[], dust=lin("#6e543e");
  const e=Math.min(0.09,L*0.08), RX=[-L/2,-L/2+e,L/2-e,L/2], SC=bale?[0.95,1,1,0.95]:[0.80,1,1,0.80], SG=[-1,0,0,1], TL=bale?[0.3,0,0,0.3]:[0.78,0,0,0.78];
  const edgeN=k=>{ const a=P[k], b=P[(k+1)%n], dz=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dz,dy)||1; return [dy/l,-dz/l]; };
  const shade=(y,x,z)=>{ const tt=clamp(1-y/(h*0.55),0,1), grime=0.5+0.5*vnoise(x*7+z*3,y*5), k=tt*tt*0.55*grime; return [1+(dust[0]-1)*k,1+(dust[1]-1)*k,1+(dust[2]-1)*k]; };
  const ring=(i,x,sc)=>{ for(let k=0;k<n;k++){ const n0=edgeN((k-1+n)%n), n1=edgeN(k); let nz=n0[0]+n1[0], ny=n0[1]+n1[1]; const l=Math.hypot(nz,ny)||1; nz/=l; ny/=l; const tl=TL[i], sg=SG[i], z=(P[k][0])*sc, y=h/2+(P[k][1]-h/2)*sc; let nx=sg*tl, m=Math.hypot(nx,ny,nz); pos.push(x,y-h/2,z); nor.push(nx/m,ny/m,nz/m); const q=shade(P[k][1],x,P[k][0]); col.push(q[0],q[1],q[2]); } };
  for(let i=0;i<4;i++) ring(i,RX[i],SC[i]);
  for(let i=0;i<3;i++) for(let k=0;k<n;k++){ const a=i*n+k, b=i*n+(k+1)%n, c2=(i+1)*n+k, d=(i+1)*n+(k+1)%n; idx.push(a,c2,b,b,c2,d); }
  for(let e2=0;e2<2;e2++){ const i=e2?3:0, base=pos.length/3; for(let k=0;k<n;k++){ const o=(i*n+k)*3; pos.push(pos[o],pos[o+1],pos[o+2]); nor.push(e2?1:-1,0,0); col.push(col[o],col[o+1],col[o+2]); } for(let k=1;k<n-1;k++){ if(e2) idx.push(base,base+k+1,base+k); else idx.push(base,base+k,base+k+1); } }
  /* (tuff 15) crumbs of dirt at the foot: little three-sided clods, 2 to 6 cm, round the footprint, half in the ground (the TV: 10, above: 16) */
  if(!bale){ const NCR=lo?10:16, hs=k=>{ const v=Math.sin(k*127.1+311.7)*43758.5453; return v-Math.floor(v); }; for(let k=0;k<NCR;k++){ const side=k%4, u=hs(k+1), r=0.022+0.04*hs(k+9)*hs(k+9)+0.01, ang=hs(k+17)*6.283, cx=side<2?(u-0.5)*(L+0.1):(side===2?-1:1)*(L/2+0.02+hs(k+5)*0.04), cz=side<2?(side?1:-1)*(W/2*0.9+0.01+hs(k+3)*0.06):(hs(k+21)-0.5)*W*0.8, y0=-h/2+0.012, base=pos.length/3, A=[[cx+Math.cos(ang)*r,y0,cz+Math.sin(ang)*r],[cx+Math.cos(ang+2.1)*r,y0,cz+Math.sin(ang+2.1)*r],[cx+Math.cos(ang+4.2)*r,y0,cz+Math.sin(ang+4.2)*r]], T=[cx+(hs(k+31)-0.5)*r*0.5,y0+r*(0.9+hs(k+41)*0.7),cz+(hs(k+51)-0.5)*r*0.5];
      for(let f=0;f<3;f++){ const a=A[f], b=A[(f+1)%3], ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=T[0]-a[0], vy=T[1]-a[1], vz=T[2]-a[2]; let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l; let fl=0; if(nx*(cx-a[0])+ny*(y0+r*0.3-a[1])+nz*(cz-a[2])>0){ nx=-nx; ny=-ny; nz=-nz; fl=1; }
        [a,b,T].forEach(v=>{ pos.push(v[0],v[1],v[2]); nor.push(nx,ny,nz); col.push(-1,-1,-1); });   /* (round 12: a crumb is soil, not a scrap of the cover: the shader paints it #3a2a1c, FS_CRUMB) */ const o=base+f*3; if(fl) idx.push(o,o+2,o+1); else idx.push(o,o+1,o+2); } } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); return g; }
function baleGeo(size){ const g=new THREE.BoxGeometry(size[0],size[1],size[2]), n=g.attributes.position.count, c=new Float32Array(n*3).fill(1); g.setAttribute("color",new THREE.BufferAttribute(c,3)); return g; }
/* padded plastic that has been in a race: dirt splotches, a dusty foot, a crust of roost on top, rubbed edges (a pattern on the block itself: it goes with the block when it is knocked over; aBk = the block's own seed and its extra dirt) */
const FS_BK="float bkS=0.0; { int pi=int(floor(vBc.x+0.5)); vec3 cA=uPA[pi], cB=uPB[pi], pc=cA; bool side=abs(vBn.z)>0.35&&abs(vBn.x)<0.5; if(side){ vec2 q=vec2((vBn.z>0.0?vBx:-vBx)/uBL.x+0.5,clamp((vBh-0.05)/(uBL.y*0.82),0.01,0.99)); vec4 p=texture2D(uCover,vec2((vBc.y+q.x*0.98+0.01)*0.5,(vBc.z+1.0-q.y)*0.25)); pc=mix(cA,cB,p.r); pc=mix(pc,mix(vec3(0.26),vec3(0.03),step(0.2,dot(cA,vec3(0.3,0.59,0.11)))),p.g); } else if(abs(vBn.x)>=0.5){ float bar=step(abs(vBh-0.225),0.075); pc=mix(cA,cB,bar); pc=mix(pc,mix(vec3(0.26),vec3(0.03),step(0.2,dot(cA,vec3(0.3,0.59,0.11)))),step(abs(vBh-0.225),0.012)*bar+step(abs(vBz),0.05)*step(0.15,vBh)*step(vBh,0.30)*0.0); } else pc=mix(cA,cB,step(abs(abs(vBx)-uBL.x*0.31),0.055));   float seam=smoothstep(0.016,0.004,abs(abs(vBx)-uBL.x*0.465)); pc*=1.0-0.32*seam; float ctr=abs(vBn.y)>0.6?1.0:0.0; float tz=smoothstep(0.012,0.003,abs(vBx+uBL.x*0.40)); pc=mix(pc,vec3(0.05,0.05,0.055)*(0.8+0.5*mxStripe(vBz*180.0,0.5)),tz*ctr*step(abs(vBz),0.16));   float cp=(fract(vBk.z*7.31)-0.5)*0.7, cr=step(0.45,fract(vBk.z*3.7))*smoothstep(0.035,0.0,abs(vBx-cp+0.18*(vBh-0.22)+0.015*sin(vBh*40.0))); pc*=1.0-0.34*cr*(side?1.0:0.5); pc+=0.07*smoothstep(0.03,0.0,abs(vBx-cp+0.18*(vBh-0.22)-0.04))*cr; diffuseColor.rgb*=pc; } { float n=0.6*bkN(vBk*vec3(6.0,10.0,9.0))+0.4*bkN(vBk*vec3(21.0,31.0,27.0)); float fine=0.5*bkN(vBk*vec3(83.0,91.0,79.0))+0.5*bkN(vBk*vec3(31.0,29.0,37.0)); float low=1.0-smoothstep(0.0,0.2,vBh+0.12*(n-0.5)); float splash=smoothstep(0.58,0.82,bkN(vBk*vec3(5.0,17.0,5.0)+vec3(0.0,vBh*9.0,0.0)))*(1.0-smoothstep(0.05,0.34,vBh)); float dirt=clamp(low*(0.5+0.5*n)+splash*0.55+vBd*0.2*n,0.0,0.88); float tp=smoothstep(0.30,0.44,vBh)*clamp(vBn.y,0.0,1.0); float dust=tp*clamp(0.07+0.45*vBd*(0.4+n)+0.3*smoothstep(0.55,0.85,bkN(vBk*vec3(9.0,5.0,9.0))),0.0,0.7); vec3 soil=vec3(0.20,0.135,0.085)*(0.78+0.44*fine); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(0.3,0.59,0.11))),0.06); diffuseColor.rgb=mix(diffuseColor.rgb,soil,dirt); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.30,0.22,0.15)*(0.88+0.24*fine),dust*(0.75+0.25*fine)); float scuff=smoothstep(0.80,0.93,bkN(vBk*vec3(3.0,40.0,34.0)))*0.4; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*0.6,scuff); float rub=smoothstep(0.78,0.95,fine)*(1.0-abs(vBn.z)*0.7)*0.35*(1.0-dirt); diffuseColor.rgb*=1.0+rub*1.1; bkS=clamp(1.0-dirt*1.3-dust,0.0,1.0); }";
const FS_CRUMB=" if(vColor.r<0.0){ diffuseColor.rgb=vec3(0.0423,0.0232,0.0116)*(0.8+0.4*bkN(vBk*23.0)); bkS=0.0; }";
const FS_BKN="{ vec3 bp=vBk*vec3(9.0,7.0,9.0); normal=normalize(normal+0.10*vec3(bkN(bp)-0.5,bkN(bp+vec3(7.0,3.0,1.0))-0.5,bkN(bp+vec3(2.0,9.0,5.0))-0.5)+0.04*vec3(bkN(vBk*37.0)-0.5,bkN(vBk*37.0+5.0)-0.5,0.0)); }";
const FS_BALE="{ float s=bkN(vBk*vec3(5.0,70.0,60.0)), t=bkN(vBk*vec3(60.0,9.0,14.0)), w=smoothstep(0.022,0.012,abs(abs(vBx)-0.26)); diffuseColor.rgb*=0.50+0.85*s*0.7+0.4*t; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.3,0.24,0.12)*(0.6+0.7*t),0.35*smoothstep(0.55,0.9,bkN(vBk*vec3(7.0,7.0,7.0)))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.16,0.10,0.05),clamp((1.0-smoothstep(0.02,0.2,vBh))*0.5+0.25*vBd*t,0.0,0.8)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.10,0.05,0.02),w*0.8); } float endf=step(0.5,abs(vBn.x)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.66,0.52,0.24)*(0.45+0.9*bkN(vBk*vec3(95.0,95.0,95.0)+vBx*20.0)),endf*0.75); diffuseColor.rgb*=1.0+0.35*(bkN(vBk*vec3(140.0,36.0,36.0))-0.5);";
/* THE LIT TIERS' BLOCK (the PS5 look, 2026-12-28: "small dark rectangular foam blocks, scuffed, dirty, in loose rows; not the big cream and yellow barrels"). 1.2 x 0.6 x 0.6 m, flat faces, every edge rounded by
   3 cm only: each face keeps its own normal, a narrow strip between two faces carries the turn of the light (so 60 triangles look like a sewn box, not like a barrel); its middle sags by a centimetre or two. */
function foamGeo(L,h,W){
  const r=0.032, y0=-h/2, y1=h/2, zz=W/2, P=[[y0,-(zz-r),0,-1],[y0,zz-r,0,-1],[y0+r,zz,1,0],[y1-r,zz,1,0],[y1,zz-r,0,1],[y1,-(zz-r),0,1],[y1-r,-zz,-1,0],[y0+r,-zz,-1,0]], pos=[], nor=[], col=[], idx=[], X=[-(L/2-r),0,L/2-r];
  for(let i=0;i<3;i++) for(let k=0;k<8;k++){ const p=P[k], m=i===1?1:0; pos.push(X[i],p[0]-(m&&p[3]===1?0.016:0),p[1]*(m&&p[2]?1.02:1)); nor.push(0,p[3],p[2]); col.push(1,1,1); }
  for(let i=0;i<2;i++) for(let k=0;k<8;k++){ const a=i*8+k, b=i*8+(k+1)%8, c=a+8, d=b+8; idx.push(a,c,b,b,c,d); }
  for(let e=0;e<2;e++){ const s=e?1:-1, ring=e?16:0, b0=pos.length/3, C4=[[y0+r,-(zz-r)],[y0+r,zz-r],[y1-r,zz-r],[y1-r,-(zz-r)]]; C4.forEach(c=>{ pos.push(s*L/2,c[0],c[1]); nor.push(s,0,0); col.push(1,1,1); });
    const tri=(a,b,c)=>e?idx.push(a,b,c):idx.push(a,c,b); tri(b0,b0+2,b0+1); tri(b0,b0+3,b0+2);
    for(let q=0;q<4;q++){ const c=b0+q, n=b0+(q+1)%4, u=ring+(q*2+7)%8, v=ring+(q*2)%8, w=ring+(q*2+1)%8; tri(c,v,u); tri(c,w,v); tri(c,n,w); } }
  const NCR=18, hs=k=>{ const v=Math.sin(k*127.1+311.7)*43758.5453; return v-Math.floor(v); };   /* crumbs of dirt at the foot */
  for(let k=0;k<NCR;k++){ const side=k%4, u=hs(k+1), rr=0.020+0.050*hs(k+9)*hs(k+9), ang=hs(k+17)*6.283, cx=side<2?(u-0.5)*(L+0.16):(side===2?-1:1)*(L/2+0.01+hs(k+5)*0.07), cz=side<2?(side?1:-1)*(W/2+hs(k+3)*0.08):(hs(k+21)-0.5)*W*0.9, yb=y0+0.035, base=pos.length/3, A=[0,2.1,4.2].map(q=>[cx+Math.cos(ang+q)*rr,yb,cz+Math.sin(ang+q)*rr]), T=[cx+(hs(k+31)-0.5)*rr*0.5,yb+rr*(0.8+hs(k+41)*0.6),cz+(hs(k+51)-0.5)*rr*0.5];
    for(let f=0;f<3;f++){ const a=A[f], b=A[(f+1)%3], ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=T[0]-a[0], vy=T[1]-a[1], vz=T[2]-a[2]; let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l; let fl=0; if(nx*(cx-a[0])+ny*(yb+rr*0.3-a[1])+nz*(cz-a[2])>0){ nx=-nx; ny=-ny; nz=-nz; fl=1; }
      [a,b,T].forEach(v=>{ pos.push(v[0],v[1],v[2]); nor.push(nx,ny,nz); col.push(-1,-1,-1); }); const o=base+f*3; if(fl) idx.push(o,o+2,o+1); else idx.push(o,o+1,o+2); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); return g; }
/* the covers: worn vinyl in dark, dull colours. [colour, how bright against the ground it stands on (1 = the dry soil)]; a short row is mostly of one colour. */
const HCOV=[["#5a2220",0.62],["#3c2a21",0.50],["#1d1c1e",0.30],["#24382b",0.42],["#5a2220",0.68],["#222c44",0.42],["#7a2a22",0.66],["#6a5630",0.58]], HROW=[0,2,1,0,3,2,4,5,1,6,2,0,1,3,2,4,0,2,5,1,0,2,7,1];
/* the cover's paint, seams, scuffs, the race's dirt; aBc = colour, print (cell x, cell y; +10 = no words on this one) */
const FS_HB=`float bkS=0.0; { int pi=int(floor(vBc.x+0.5)); vec3 an=abs(vBn); bool side=an.z>0.5, end=an.x>0.5, top=vBn.y>0.5; float gG=uSoB.w*uGk.x, H=uBL.y;
  float n1=bkN(vBk*vec3(5.0,7.0,6.0)), n2=bkN(vBk*vec3(19.0,27.0,21.0)), n3=bkN(vBk*vec3(71.0,83.0,77.0)), n4=bkN(vBk*vec3(173.0,191.0,181.0));
  float ex=uBL.x*0.5-abs(vBx), ez=uBL.z*0.5-abs(vBz), ey=min(vBh,H-vBh), e1=side?min(ex,ey):end?min(ez,ey):min(ex,ez);
  vec3 cov=uHA[pi]*gG*uHB.x;
  if(side){ vec2 q=vec2((vBn.z>0.0?vBx:-vBx)/uBL.x+0.5,(vBh-H*0.27)/(H*0.52)); if(vBc.z<5.0&&q.y>0.0&&q.y<1.0){ vec4 p=texture2D(uCover,vec2((vBc.y+q.x*0.98+0.01)*0.5,(vBc.z+1.0-clamp(q.y,0.02,0.98))*0.25)); float worn=smoothstep(0.30,0.62,n2*0.6+n3*0.4); cov=mix(cov,cov*0.55,p.r*0.8); cov=mix(cov,vec3(1.45,1.36,1.24)*gG,p.g*(0.30+0.62*worn)); } }
  cov*=1.0-0.45*smoothstep(0.011,0.003,abs(e1-0.050));
  if(end){ float zp=smoothstep(0.012,0.004,abs(vBz)); cov=mix(cov,cov*0.45,zp*step(0.05,ey)); }
  float fold=smoothstep(0.62,0.9,bkN(vec3(vBk.x*9.0+vBh*5.0,vBk.z*3.0,vBk.y*4.0)));
  cov*=0.80+0.30*n2+0.16*n4-0.22*fold;
  float scr=smoothstep(0.80,0.92,bkN(vBk*vec3(4.0,71.0,63.0)))*0.55; cov*=1.0-scr;
  float rub=smoothstep(0.045,0.010,e1)*smoothstep(0.38,0.66,n2*0.7+n3*0.3); cov=mix(cov,vec3(0.95,0.90,0.84)*gG,rub*0.45*uHB.z);
  float foot=1.0-smoothstep(0.03,0.15+0.34*n1,vBh+0.12*(n2-0.5)), spl=smoothstep(0.57,0.72,n1*0.5+n2*0.5)*(1.0-smoothstep(0.30,0.66,vBh)*0.8), spk=smoothstep(0.66,0.78,n3)*(0.30+0.9*vBd);
  float dirt=clamp((foot*(0.55+0.6*n2)+spl*0.75+spk*0.7)*uHB.y,0.0,0.96), dust=(top?0.22:0.14)*(0.35+n1)*(0.6+0.9*vBd)*uHB.y;
  vec3 soil=mix(uSoA.rgb,uSoB.rgb,0.25+0.75*n3)*uGk.x*(0.62+0.72*n4);
  cov=mix(cov,uSoB.rgb*uGk.x*(0.85+0.3*n4),clamp(dust,0.0,0.6)); cov=mix(cov,soil,dirt);
  cov*=mix(0.50,1.0,smoothstep(-0.02,0.13,vBh));
  diffuseColor.rgb=cov; bkS=clamp(1.0-dirt*1.3-dust,0.0,1.0);
  if(vColor.r<0.0){ diffuseColor.rgb=mix(uSoA.rgb,uSoB.rgb,n2)*uGk.x*(0.55+0.7*n4); bkS=0.0; } }`;
const FS_HBN="{ vec3 bp=vBk*vec3(7.0,9.0,7.0); normal=normalize(normal+0.20*vec3(bkN(bp)-0.5,bkN(bp+vec3(7.0,3.0,1.0))-0.5,bkN(bp+vec3(2.0,9.0,5.0))-0.5)+0.10*vec3(bkN(vBk*41.0)-0.5,bkN(vBk*41.0+5.0)-0.5,0.0)); }";
function blockMat(hi,bales,pair,size,look){
  const mat=hi?new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:bales?0.95:0.62,metalness:0}):new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true}), hh=bales?0.25:hi?size[1]/2:0.275, UC={uCover:{value:null},uPA:{value:PALA.map(h=>new THREE.Color(h))},uPB:{value:PALB.map(h=>new THREE.Color(h))},uBL:{value:new THREE.Vector2(1.2,0.45)}};
  if(!bales) UC.uCover.value=coverTex();
  const HB=hi&&!bales, BO=bales&&String(look&&look.around||"").indexOf("stadium")!==0;   /* (BO: bales out on a field. 2026-12-29: their cut ends and tops shone like lamps in the sun, three to four times as bright as the grass) */ if(HB){ const S=look&&look.soilRGB||[[0.095,0.055,0.028],[0.195,0.119,0.074]], lum=c=>0.3*c[0]+0.59*c[1]+0.11*c[2], Lg=lum(S[0]); UC.uBL.value=new THREE.Vector3(size[0],size[1],size[2]); const wetB=Math.min(1,((look&&look.mood&&look.mood.wet)||0)/0.9); UC.uHB={value:new THREE.Vector4((look&&look.trk?0.66-0.16*wetB:1.15-0.40*wetB),0.85-0.25*wetB,0.40-0.18*wetB,0)}; UC.uGk=look&&look.trk?groundU(look):stadU(look);
    UC.uSoA={value:new THREE.Vector4(S[0][0]*0.75,S[0][1]*0.75,S[0][2]*0.75,1)}; UC.uSoB={value:new THREE.Vector4(S[0][0]*1.25,S[0][1]*1.25,S[0][2]*1.25,Lg)}; UC.uHA={value:HCOV.map(([h,k])=>{ const c=lin(h), l=lum(c)||1; return new THREE.Color(c[0]/l*k,c[1]/l*k,c[2]/l*k); })}; mat.userData.mx=UC; mat.envMapIntensity=look&&look.trk?0.15:0.5; }
  const OB=HB&&!!(look&&look.trk);   /* (OB: outdoors a cover is matt and answers a low sun as the soil does: its lit side stood three times as bright as the ground, a pale pink row) */
  mat.onBeforeCompile=sh=>{ if(!bales) Object.assign(sh.uniforms,UC);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec3 aBc; varying vec3 vBc; varying vec3 vBn; attribute vec4 aBk; varying vec3 vBk; varying float vBh; varying float vBd; varying float vBx; varying float vBz;").replace("#include <begin_vertex>","#include <begin_vertex>\nvBc=aBc; vBn=normal; vBk=position+aBk.xyz; vBh=position.y+"+hh.toFixed(2)+"; vBd=aBk.w; vBx=position.x; vBz=position.z;\n{ vec3 vc=(viewMatrix*vec4(instanceMatrix[3].xyz,1.0)).xyz; transformed*=smoothstep(3.0,4.6,length(vc)); }");   /* (nothing stands in the lens: a block right in front of it, under 2.6 m, is not drawn) */
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+CRISP_GLSL+"\nuniform sampler2D uCover; "+(HB?"uniform vec3 uHA[8]; uniform vec4 uHB; uniform vec4 uSoA; uniform vec4 uSoB; uniform vec2 uGk; uniform vec3 uBL;":"uniform vec3 uPA[10]; uniform vec3 uPB[10]; uniform vec2 uBL;")+" varying vec3 vBc; varying vec3 vBn; varying vec3 vBk; varying float vBh; varying float vBd; varying float vBx; varying float vBz; float bkH(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float bkN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(bkH(i),bkH(i+vec3(1,0,0)),f.x),mix(bkH(i+vec3(0,1,0)),bkH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bkH(i+vec3(0,0,1)),bkH(i+vec3(1,0,1)),f.x),mix(bkH(i+vec3(0,1,1)),bkH(i+vec3(1,1,1)),f.x),f.y),f.z); }")
      .replace("#include <color_fragment>","#include <color_fragment>\n"+(bales?FS_BALE.replace("vec3(0.66,0.52,0.24)",BO?(hi?"vec3(0.215,0.170,0.080)":"vec3(0.33,0.26,0.12)"):hi?"vec3(0.33,0.26,0.12)":"vec3(0.66,0.52,0.24)"):HB?FS_HB:FS_BK+FS_CRUMB)).replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n"+(bales?"":HB?FS_HBN:FS_BKN)).replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=clamp("+(bales?"roughnessFactor+0.08*bkN(vBk*13.0)":(OB?"0.74+0.20*(1.0-bkS)+0.06*bkN(vBk*13.0)":"0.36+0.5*(1.0-bkS)+0.1*bkN(vBk*13.0)"))+",0.0,1.0);"); if(OB) sh.fragmentShader=sh.fragmentShader.replace("#include <aomap_fragment>",ROUGH_SOIL+"#include <aomap_fragment>\nreflectedLight.directSpecular*=0.35;"); };
  mat.customProgramCacheKey=()=>bales?"mx-bale31"+(BO?"o":"")+(hi?"h":""):HB?OB?"mx-foam2o":"mx-foam2":"mx-tuff33"; return mat; }

/* ---------------- the blocks: drawn, pushed, remembered ---------------- */
const TINT=["#ffffff"], TINTB=["#a58a50","#8d7742","#b39a5c","#7a6a42","#9c8450"];
export function createBlocks(C,look,q,opt){
  opt=opt||{}; const bales=opt.bales!=null?opt.bales:!!look.bales, size=bales?[1.05,0.46,0.5]:q.lo?[1.2,0.45,0.45]:[1.2,0.6,0.6], fl=opt.floor||(()=>-0.16), Y=groundOf(C,fl,opt.cell), list=opt.list?opt.list(C,look,q,Y,size):placeBlocks(C,look,q,Y,size), N=list.length;
  const HX=size[0]/2, HY=size[1]/2, HZ=size[2]/2, RB=bales?0.22:q.lo?0.2:0.27, BU=[-(HX-RB),0,HX-RB], MU=bales?0.95:0.6, REST=bales?0.05:0.24, MASS=bales?24:18, KEEP=0.42;
  const iIx=12/(size[1]*size[1]+size[2]*size[2]), iIy=12/(size[0]*size[0]+size[2]*size[2]), iIz=12/(size[0]*size[0]+size[1]*size[1]);   /* (for a mass of one: every impulse here is a change of speed) */
  const hi=!q.lo, SOFT=q.lo?8:24, HARD=q.lo?14:36, geo=bales?blockGeo(size[0],size[1],size[2],0.09,false,true):hi?foamGeo(size[0],size[1],size[2]):blockGeo(size[0],size[1],size[2],0.085,true), mat=blockMat(hi,bales,[...String(C.id||"")].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7),size,look), mesh=new THREE.InstancedMesh(geo,mat,Math.max(1,N)); mesh.name="mx-blocks";
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const BKD=new Float32Array(Math.max(1,N)), IM=mesh.instanceMatrix, ma=IM.array, bk=new Float32Array(Math.max(1,N)*4), aB=new THREE.InstancedBufferAttribute(bk,4); geo.setAttribute("aBk",aB);
  { const cl=new THREE.Color(), t=bales?TINTB:TINT, bc=new Float32Array(Math.max(1,N)*3); geo.setAttribute("aBc",new THREE.InstancedBufferAttribute(bc,3)); for(let i=0;i<N;i++){ const h7=((i*2654435761)>>>8)%97, w=(i*7+(i>>3)+(h7>>5))%8; bc[i*3]=PALT[(h7+i*3+(i>>2))%10]; bc[i*3+1]=w%2; bc[i*3+2]=w>>1; if(hi&&!bales){ const c=list[i], row=((Math.floor((c.s<0?-c.s+900:c.s)/11)*7+(c.sd>0?3:0)+5)*2654435761>>>9)%HROW.length; bc[i*3]=HROW[h7%10<7?row:(row+1+h7%5)%HROW.length]; if((h7*7+i)%10>=3) bc[i*3+2]+=10; } cl.set(t[i%t.length]); if(hi&&bales){ const g=0.3*cl.r+0.59*cl.g+0.11*cl.b; const kb=C.kind==="stadium"?1:0.62; cl.setRGB((cl.r*0.78+g*0.22)*0.50*kb,(cl.g*0.78+g*0.22)*0.49*kb,(cl.b*0.78+g*0.22)*0.52*kb); }   /* (the PS5 look: straw that has lain on a track: it shone cream beside the dark soil) */ mesh.setColorAt(i,cl); const c=list[i]; bk[i*4]=c.x*0.37; bk[i*4+1]=c.z*0.53; bk[i*4+2]=c.x+c.z; BKD[i]=bk[i*4+3]=bales?0.15+0.4*((h7*37)%100)/100:0.08+0.5*((h7*53)%100)/100; } if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true; }
  /* the state: home pose HP (x y z, quaternion), now P / Q / V / W, asleep or awake */
  const HP=new Float32Array(N*7), P=new Float32Array(N*3), Q=new Float32Array(N*4), V=new Float32Array(N*3), W=new Float32Array(N*3), RM=new Float32Array(N*9), AWK=new Uint8Array(N), MOVED=new Uint8Array(N), CALM=new Float32Array(N), AGE=new Float32Array(N), NC=new Uint8Array(N), SQ=new Float32Array(N*2), SA=new Uint8Array(N), HITT=new Float32Array(N).fill(-9), HITO=new Int16Array(N).fill(-1), LAST=new Float32Array(N).fill(-1e9);
  const AW=new Int16Array(HARD+2); let nAw=0;
  for(let i=0;i<N;i++){ const c=list[i]; HP[i*7]=c.x; HP[i*7+1]=c.y; HP[i*7+2]=c.z; HP[i*7+3]=c.q.x; HP[i*7+4]=c.q.y; HP[i*7+5]=c.q.z; HP[i*7+6]=c.q.w; }
  /* who is where: 2.5 m cells, a chain of blocks in each */
  const CS=2.5, gx0=Y.x0, gz0=Y.z0, gnx=Math.ceil(Y.nx*Y.cs/CS)+1, gnz=Math.ceil(Y.nz*Y.cs/CS)+1, HEAD=new Int16Array(gnx*gnz).fill(-1), NEXT=new Int16Array(N).fill(-1), CELL=new Int32Array(N).fill(-1);
  const cellOf=(x,z)=>{ const i=((x-gx0)/CS)|0, j=((z-gz0)/CS)|0; return i<0||j<0||i>=gnx||j>=gnz?-1:j*gnx+i; };
  function unlink(b){ const c=CELL[b]; if(c<0) return; let k=HEAD[c]; if(k===b) HEAD[c]=NEXT[b]; else { while(k>=0&&NEXT[k]!==b) k=NEXT[k]; if(k>=0) NEXT[k]=NEXT[b]; } CELL[b]=-1; NEXT[b]=-1; }
  function link(b){ const c=cellOf(P[b*3],P[b*3+2]); if(c===CELL[b]) return; unlink(b); if(c<0) return; CELL[b]=c; NEXT[b]=HEAD[c]; HEAD[c]=b; }
  const QN=new Int16Array(24); let nQ=0;
  function query(x,z,r){ nQ=0; const i0=Math.max(0,((x-r-gx0)/CS)|0), i1=Math.min(gnx-1,((x+r-gx0)/CS)|0), j0=Math.max(0,((z-r-gz0)/CS)|0), j1=Math.min(gnz-1,((z+r-gz0)/CS)|0), R2=(r+HX)*(r+HX); for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) for(let b=HEAD[j*gnx+i];b>=0;b=NEXT[b]){ const dx=P[b*3]-x, dz=P[b*3+2]-z; if(dx*dx+dz*dz<R2&&nQ<24) QN[nQ++]=b; } return nQ; }

  /* ---------- drawing ---------- */
  function rot(b){ const o=b*4, x=Q[o], y=Q[o+1], z=Q[o+2], w=Q[o+3], r=b*9; RM[r]=1-2*(y*y+z*z); RM[r+1]=2*(x*y-w*z); RM[r+2]=2*(x*z+w*y); RM[r+3]=2*(x*y+w*z); RM[r+4]=1-2*(x*x+z*z); RM[r+5]=2*(y*z-w*x); RM[r+6]=2*(x*z-w*y); RM[r+7]=2*(y*z+w*x); RM[r+8]=1-2*(x*x+y*y); }
  const HID=new Uint8Array(N); let atT=0;   /* the blocks left out of this shot */
  function write(b,px,py,pz,qx,qy,qz,qw,ax,sq){ const o=b*16, f=HID[b]===1?0:sq>0?1+0.32*sq:1-(-sq)*0.2, g=HID[b]===1?0:1-sq, sx=ax===0?g:f, sy=ax===1?g:f, sz=ax===2?g:f;
    ma[o]=(1-2*(qy*qy+qz*qz))*sx; ma[o+1]=2*(qx*qy+qw*qz)*sx; ma[o+2]=2*(qx*qz-qw*qy)*sx; ma[o+4]=2*(qx*qy-qw*qz)*sy; ma[o+5]=(1-2*(qx*qx+qz*qz))*sy; ma[o+6]=2*(qy*qz+qw*qx)*sy; ma[o+8]=2*(qx*qz+qw*qy)*sz; ma[o+9]=2*(qy*qz-qw*qx)*sz; ma[o+10]=(1-2*(qx*qx+qy*qy))*sz;
    ma[o+3]=ma[o+7]=ma[o+11]=0; ma[o+12]=px; ma[o+13]=py; ma[o+14]=pz; ma[o+15]=1; }
  const up=b=>{ IM.addUpdateRange(b*16,16); IM.needsUpdate=true; };
  function draw(b){ const p=b*3, o=b*4; write(b,P[p],P[p+1],P[p+2],Q[o],Q[o+1],Q[o+2],Q[o+3],SA[b],SQ[b*2]); up(b); }

  /* ---------- the memory (the instant replay): t, block, place, turn, squash ---------- */
  const MF=11, MN=q.lo?1300:5200, ME=new Float32Array(MN*MF); let mHead=0, mCnt=0, mT=-1e9; const HZ_=q.lo?15:30;
  function rec(b,T){ const o=mHead*MF, p=b*3, r=b*4; ME[o]=T; ME[o+1]=b; ME[o+2]=P[p]; ME[o+3]=P[p+1]; ME[o+4]=P[p+2]; ME[o+5]=Q[r]; ME[o+6]=Q[r+1]; ME[o+7]=Q[r+2]; ME[o+8]=Q[r+3]; ME[o+9]=SQ[b*2]; ME[o+10]=SA[b]; mHead=(mHead+1)%MN; if(mCnt<MN) mCnt++; LAST[b]=T; }
  const RA=new Int32Array(N).fill(-1), RB_=new Int32Array(N).fill(-1); let shown=false;
  /* the picture of race time t: every block that has moved since stands where it was */
  function at(t){ if(!N) return; atT=t; for(let b=0;b<N;b++){ RA[b]=-1; RB_[b]=-1; } for(let k=0;k<mCnt;k++){ const i=(mHead-mCnt+k+MN)%MN, o=i*MF, b=ME[o+1]|0; if(ME[o]<=t) RA[b]=i; else if(RB_[b]<0) RB_[b]=i; }
    for(let b=0;b<N;b++){ let i=RA[b], j=RB_[b]; if(i<0&&j<0) continue; if(i<0) i=j; if(j<0) j=i; const a=i*MF, c=j*MF, dt=ME[c]-ME[a], u=dt>1e-6&&dt<0.5?clamp((t-ME[a])/dt,0,1):0; let s=ME[a+5]*ME[c+5]+ME[a+6]*ME[c+6]+ME[a+7]*ME[c+7]+ME[a+8]*ME[c+8]<0?-1:1, m=k=>ME[a+k]+(ME[c+k]-ME[a+k])*u;
      let x=ME[a+5]*(1-u)+s*ME[c+5]*u, y=ME[a+6]*(1-u)+s*ME[c+6]*u, z=ME[a+7]*(1-u)+s*ME[c+7]*u, w=ME[a+8]*(1-u)+s*ME[c+8]*u; const l=1/Math.sqrt(x*x+y*y+z*z+w*w||1); write(b,m(2),m(3),m(4),x*l,y*l,z*l,w*l,ME[a+10]|0,m(9)); up(b); }
    shown=true; }
  function live(){ if(!shown) return; shown=false; for(let b=0;b<N;b++) if(LAST[b]>-1e8) draw(b); }
  /* number 6's rule: at a cut, a block between the lens e and the riders' way through the shot, or right before a lens that stands still (3.9 m: nearer than that the shader makes it small), is left out until the next one
     (it is still there for whoever runs into it); -> how many */
  function clear(e,way){ let n=0, ch=false, far=0; const W=way&&way.n?way.P:null; if(W) for(let i=0;i<way.n;i++){ const dx=W[i*3]-e.x, dz=W[i*3+2]-e.z, d=dx*dx+dz*dz; if(d>far) far=d; }
    for(let b=0;b<N;b++){ const p=b*3, dx=P[p]-e.x, dz=P[p+2]-e.z, h=W!==null&&(dx*dx+dz*dz<15.2||dx*dx+dz*dz<far&&inTheWay(e,way,P[p],P[p+2],0.62,P[p+1]-HY,P[p+1]+HY))?1:0; n+=h; if(h!==HID[b]){ HID[b]=h; ch=true; draw(b); } } if(ch&&shown) at(atT); ST.hid=n; return n; }

  /* ---------- the solver ---------- */
  let simT=0, clock=0, acc=0; const ST={hits:0,falls:0,chain:0,brush:0,awakeMax:0,steps:0,over:0,ms:0,n:0,msMax:0}, LOG=[]; let onHit=null, logOn=false;
  function wake(b){ if(AWK[b]) return true; if(nAw>=HARD) return false; rec(b,clock); AWK[b]=1; MOVED[b]=1; CALM[b]=0; AGE[b]=0; NC[b]=0; AW[nAw++]=b; rot(b); const p=b*3; V[p]=V[p+1]=V[p+2]=W[p]=W[p+1]=W[p+2]=0; if(nAw>ST.awakeMax) ST.awakeMax=nAw; return true; }
  /* speed change j (a mass of one) at the arm r (from the block's middle) */
  function imp(b,rx,ry,rz,jx,jy,jz){ const p=b*3, r=b*9; V[p]+=jx; V[p+1]+=jy; V[p+2]+=jz; const tx=ry*jz-rz*jy, ty=rz*jx-rx*jz, tz=rx*jy-ry*jx, a=(RM[r]*tx+RM[r+3]*ty+RM[r+6]*tz)*iIx, c=(RM[r+1]*tx+RM[r+4]*ty+RM[r+7]*tz)*iIy, d=(RM[r+2]*tx+RM[r+5]*ty+RM[r+8]*tz)*iIz; W[p]+=RM[r]*a+RM[r+1]*c+RM[r+2]*d; W[p+1]+=RM[r+3]*a+RM[r+4]*c+RM[r+5]*d; W[p+2]+=RM[r+6]*a+RM[r+7]*c+RM[r+8]*d; }
  /* 1 / the block's give at the arm r along n */
  function giveAt(b,rx,ry,rz,nx,ny,nz){ const r=b*9, tx=ry*nz-rz*ny, ty=rz*nx-rx*nz, tz=rx*ny-ry*nx, a=RM[r]*tx+RM[r+3]*ty+RM[r+6]*tz, c=RM[r+1]*tx+RM[r+4]*ty+RM[r+7]*tz, d=RM[r+2]*tx+RM[r+5]*ty+RM[r+8]*tz; return 1+a*a*iIx+c*c*iIy+d*d*iIz; }
  function squash(b,nx,ny,nz,j){ const r=b*9, a=Math.abs(RM[r]*nx+RM[r+3]*ny+RM[r+6]*nz), c=Math.abs(RM[r+1]*nx+RM[r+4]*ny+RM[r+7]*nz), d=Math.abs(RM[r+2]*nx+RM[r+5]*ny+RM[r+8]*nz), k=a>c&&a>d?0:c>d?1:2; if(SA[b]!==k&&Math.abs(SQ[b*2])>0.05) return; SA[b]=k; SQ[b*2+1]=Math.max(SQ[b*2+1],Math.min(bales?2.5:9,j*(k===0?0.75:1.35))); }
  /* a bike or a body (a rectangle: middle x z, heading c s, half length hl, half width hw, from y0 up to y1, speed vx vz) against block b. kind: 0 riding, 1 a bike on the ground, 2 a man. Returns 1 when they touch */
  function strike(b,x,z,c,s,hl,hw,y0,y1,vx,vz,kind,who,out){
    const p=b*3, r=b*9; let touched=0, gap=9;
    if(!AWK[b]) rot(b);
    for(let q2=0;q2<3;q2++){ const u=BU[q2], cx=P[p]+RM[r]*u, cy=P[p+1]+RM[r+3]*u, cz=P[p+2]+RM[r+6]*u; if(cy-RB*0.9>y1||cy+RB*0.75<y0) continue;
      const dx=cx-x, dz=cz-z, lx=dx*c+dz*s, lz=-dx*s+dz*c, qx=clamp(lx,-hl,hl), qz=clamp(lz,-hw,hw); let ex=lx-qx, ez=lz-qz, d=Math.sqrt(ex*ex+ez*ez), nx2, nz2, pen;
      if(d>1e-4){ pen=RB-d; if(-pen<gap) gap=-pen; if(pen<=0) continue; nx2=ex/d; nz2=ez/d; } else { /* right inside it: out over the nearer side, away from the middle of the lane */ const sg=out!==0?out:lz<0?-1:1; nx2=0; nz2=sg; pen=RB+hw-sg*lz; }
      if(kind===2&&y1-y0<0.7){ /* (a man lying down) */ }
      if(!wake(b)) return 0; touched=1; rot(b); const nx=nx2*c-nz2*s, nz=nx2*s+nz2*c, ny=kind===0?0.16:0.10, l=1/Math.sqrt(1+ny*ny), NX=nx*l, NY=ny*l, NZ=nz*l;
      const ax=cx-nx*RB-P[p], ay=clamp(Math.min(cy,y0+0.34),P[p+1]-HY*0.7,P[p+1]+HY*0.8)-P[p+1], az=cz-nz*RB-P[p+2];
      const rvx=V[p]+W[p+1]*az-W[p+2]*ay-vx, rvy=V[p+1]+W[p+2]*ax-W[p]*az, rvz=V[p+2]+W[p]*ay-W[p+1]*ax-vz, vn=rvx*NX+rvy*NY+rvz*NZ;
      if(vn<0){ const K=giveAt(b,ax,ay,az,NX,NY,NZ), e=kind===2?0.12:0.22, share=kind===2?0.72:0.86, j=-vn*(1+e)*share/K; imp(b,ax,ay,az,NX*j,NY*j,NZ*j);
        /* the tyre and the boot drag it along a little */ const tx=rvx-vn*NX, tz=rvz-vn*NZ, tl=Math.sqrt(tx*tx+tz*tz); if(tl>0.05){ const jt=Math.min(tl*0.5,0.30*j)/tl; imp(b,ax,ay,az,-tx*jt,0,-tz*jt); }
        const f=-vn; if(f>0.8){ squash(b,NX,NY,NZ,f*0.55); bk[b*4+3]=Math.min(1,bk[b*4+3]+0.12); }
        if(f>0.6&&(HITO[b]!==who||clock-HITT[b]>0.7)){ HITT[b]=clock; HITO[b]=who; if(kind===0) ST.hits++; else ST.falls++; if(logOn&&LOG.length<4000) LOG.push([+clock.toFixed(2),b,who,kind,+f.toFixed(1)]); if(onHit) onHit(cx-nx*RB,P[p+1],cz-nz*RB,NX,NZ,f,kind,bales,vx,vz); } }
      /* never inside one another */ const mv=Math.min(pen,0.30); P[p]+=nx*mv; P[p+2]+=nz*mv; CALM[b]=0; const sp=V[p]*V[p]+V[p+1]*V[p+1]+V[p+2]*V[p+2]; if(sp>81){ const m=9/Math.sqrt(sp); V[p]*=m; V[p+1]*=m; V[p+2]*=m; } if(V[p+1]>3.4) V[p+1]=3.4; }
    /* brushed at speed: it rocks */
    if(!touched&&kind===0&&gap<0.16&&!AWK[b]&&nAw<SOFT*0.6&&clock-HITT[b]>3){ const sp=Math.sqrt(vx*vx+vz*vz); if(sp>8&&wake(b)){ HITT[b]=clock; HITO[b]=who; ST.brush++; const sg=(P[p]-x)*-s+(P[p+2]-z)*c<0?-1:1, k=0.10*sp*(1-gap/0.16)*sg; W[p]+=c*k; W[p+2]+=s*k; V[p+1]+=0.25; } }
    return touched; }
  /* ground contacts of one block: arm, normal, depth, the speed they must leave with, the impulse so far */
  const CT=new Float64Array(12*12);
  function ground(b){
    const p=b*3, r=b*9; let n=0; const px=P[p], py=P[p+1], pz=P[p+2];
    for(let k=0;k<12;k++){ const u=k>7?0:k&1?HX:-HX, v=(k>7?k&1:k&2)?HY:-HY, w=(k>7?k&2:k&4)?HZ:-HZ, rx=RM[r]*u+RM[r+1]*v+RM[r+2]*w, ry=RM[r+3]*u+RM[r+4]*v+RM[r+5]*w, rz=RM[r+6]*u+RM[r+7]*v+RM[r+8]*w, g=Y.at(px+rx,pz+rz), d=g.y-(py+ry); if(d<-0.012) continue;
      const l=1/Math.sqrt(1+Math.min(4,g.gx*g.gx+g.gz*g.gz)), sc=Math.min(1,2/Math.max(1e-6,Math.sqrt(g.gx*g.gx+g.gz*g.gz))), nx=-g.gx*sc*l, nz=-g.gz*sc*l, o=n*12, vx=V[p]+W[p+1]*rz-W[p+2]*ry, vy=V[p+1]+W[p+2]*rx-W[p]*rz, vz=V[p+2]+W[p]*ry-W[p+1]*rx, vn=vx*nx+vy*l+vz*nz;
      CT[o]=rx; CT[o+1]=ry; CT[o+2]=rz; CT[o+3]=nx; CT[o+4]=l; CT[o+5]=nz; CT[o+6]=d; CT[o+7]=(vn<-1.2?-REST*vn:0)+Math.min(1.6,Math.max(0,d-0.012)*9); CT[o+8]=0; CT[o+9]=1/giveAt(b,rx,ry,rz,nx,l,nz); if(vn<-2.2) squash(b,nx,l,nz,-vn*0.28); n++; }
    for(let it=0;it<5;it++) for(let k=0;k<n;k++){ const o=k*12, rx=CT[o], ry=CT[o+1], rz=CT[o+2], nx=CT[o+3], ny=CT[o+4], nz=CT[o+5]; let vx=V[p]+W[p+1]*rz-W[p+2]*ry, vy=V[p+1]+W[p+2]*rx-W[p]*rz, vz=V[p+2]+W[p]*ry-W[p+1]*rx, vn=vx*nx+vy*ny+vz*nz, j=(CT[o+7]-vn)*CT[o+9], t=CT[o+8]+j; if(t<0){ j=-CT[o+8]; t=0; } CT[o+8]=t; if(j) imp(b,rx,ry,rz,nx*j,ny*j,nz*j);
      vx=V[p]+W[p+1]*rz-W[p+2]*ry; vy=V[p+1]+W[p+2]*rx-W[p]*rz; vz=V[p+2]+W[p]*ry-W[p+1]*rx; vn=vx*nx+vy*ny+vz*nz; const tx=vx-vn*nx, ty=vy-vn*ny, tz=vz-vn*nz, tl=Math.sqrt(tx*tx+ty*ty+tz*tz); if(tl>1e-4&&t>0){ const jt=Math.min(tl*CT[o+9]*0.9,MU*t*0.36)/tl; imp(b,rx,ry,rz,-tx*jt,-ty*jt,-tz*jt); } }
    let deep=0; for(let k=0;k<n;k++) if(CT[k*12+6]>deep) deep=CT[k*12+6]; if(deep>0.03) P[p+1]+=(deep-0.02)*0.35; return n; }
  /* block against block: three balls each */
  function pair(a,b){ const p=a*3, q3=b*3, r=a*9, s=b*9; const ddx=P[q3]-P[p], ddz=P[q3+2]-P[p+2]; if(ddx*ddx+ddz*ddz>1.9) return; if(!AWK[b]) rot(b); let bd=1e9, bi=0, bj=0; for(let i=0;i<3;i++) for(let j=0;j<3;j++){ const x=P[q3]+RM[s]*BU[j]-P[p]-RM[r]*BU[i], y=P[q3+1]+RM[s+3]*BU[j]-P[p+1]-RM[r+3]*BU[i], z=P[q3+2]+RM[s+6]*BU[j]-P[p+2]-RM[r+6]*BU[i], d=x*x+y*y+z*z; if(d<bd){ bd=d; bi=i; bj=j; } }
    const D=2*RB-0.015; if(bd>=D*D) return; const d=Math.sqrt(bd)||1e-3, ax=RM[r]*BU[bi], ay=RM[r+3]*BU[bi], az=RM[r+6]*BU[bi], cx=RM[s]*BU[bj], cy=RM[s+3]*BU[bj], cz=RM[s+6]*BU[bj], nx=(P[q3]+cx-P[p]-ax)/d, ny=(P[q3+1]+cy-P[p+1]-ay)/d, nz=(P[q3+2]+cz-P[p+2]-az)/d, pen=D-d;
    const a0=ax+nx*RB, a1=ay+ny*RB, a2=az+nz*RB, b0=cx-nx*RB, b1=cy-ny*RB, b2=cz-nz*RB, va=(V[p]+W[p+1]*a2-W[p+2]*a1)*nx+(V[p+1]+W[p+2]*a0-W[p]*a2)*ny+(V[p+2]+W[p]*a1-W[p+1]*a0)*nz, vb=AWK[b]?(V[q3]+W[q3+1]*b2-W[q3+2]*b1)*nx+(V[q3+1]+W[q3+2]*b0-W[q3]*b2)*ny+(V[q3+2]+W[q3]*b1-W[q3+1]*b0)*nz:0, vn=vb-va;
    if(!AWK[b]&&vn<-0.55&&nAw<SOFT+4&&wake(b)){ ST.chain++; HITT[b]=clock; HITO[b]=-2; }
    if(AWK[b]){ if(vn<0){ const j=-vn*1.15/(giveAt(a,a0,a1,a2,nx,ny,nz)+giveAt(b,b0,b1,b2,nx,ny,nz)); imp(a,a0,a1,a2,-nx*j,-ny*j,-nz*j); imp(b,b0,b1,b2,nx*j,ny*j,nz*j); if(-vn>1.5){ squash(b,nx,ny,nz,-vn*0.4); squash(a,nx,ny,nz,-vn*0.3); } } const m=pen*0.45; P[p]-=nx*m; P[p+2]-=nz*m; P[q3]+=nx*m; P[q3+2]+=nz*m; if(ny>0.5){ P[q3+1]+=ny*m; } else if(ny<-0.5) P[p+1]-=ny*m; }
    else { if(vn<0){ const j=-vn*1.05/giveAt(a,a0,a1,a2,nx,ny,nz); imp(a,a0,a1,a2,-nx*j,-ny*j,-nz*j); } P[p]-=nx*pen*0.7; P[p+2]-=nz*pen*0.7; if(ny<-0.5) P[p+1]-=ny*pen*0.7; } }
  function stepOne(b){
    const p=b*3, o=b*4; rot(b); V[p+1]-=G*H; NC[b]=ground(b);
    /* never on the racing line: deeper than KEEP inside a lane the ground carries it back toward the edge it came from */
    { const g=Y.at(P[p],P[p+2]); if(g.in>KEEP){ const l=Math.sqrt(g.ix*g.ix+g.iz*g.iz); if(l>0.05){ const ux=-g.ix/l, uz=-g.iz/l, vo=V[p]*ux+V[p+2]*uz, want=Math.min(2.2,0.5+(g.in-KEEP)*3.0); if(vo<want){ const a=Math.min(want-vo,22*H); V[p]+=ux*a; V[p+2]+=uz*a; } CALM[b]=0; } } }
    if(NC[b]===0){ const m=1-0.25*H; V[p]*=m; V[p+2]*=m; } { const m=Math.exp(-(NC[b]?2.6:0.7)*H); W[p]*=m; W[p+1]*=m; W[p+2]*=m; }
    { const w2=W[p]*W[p]+W[p+1]*W[p+1]+W[p+2]*W[p+2]; if(w2>324){ const m=18/Math.sqrt(w2); W[p]*=m; W[p+1]*=m; W[p+2]*=m; } }
    P[p]+=V[p]*H; P[p+1]+=V[p+1]*H; P[p+2]+=V[p+2]*H;
    { const x=Q[o], y=Q[o+1], z=Q[o+2], w=Q[o+3], h=H*0.5, a=W[p], c=W[p+1], d=W[p+2]; let qx=x+h*(a*w+c*z-d*y), qy=y+h*(c*w+d*x-a*z), qz=z+h*(d*w+a*y-c*x), qw=w-h*(a*x+c*y+d*z); const l=1/Math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw); Q[o]=qx*l; Q[o+1]=qy*l; Q[o+2]=qz*l; Q[o+3]=qw*l; }
    { const k=b*2, x=SQ[k], v=SQ[k+1]; let v2=v+(-1700*x-26*v)*H; let x2=x+v2*H; if(x2>0.34){ x2=0.34; v2=Math.min(0,v2); } else if(x2<-0.12){ x2=-0.12; v2=Math.max(0,v2); } SQ[k]=x2; SQ[k+1]=v2; }
    AGE[b]+=H; const e=V[p]*V[p]+V[p+1]*V[p+1]+V[p+2]*V[p+2], w2=W[p]*W[p]+W[p+1]*W[p+1]+W[p+2]*W[p+2], lazy=nAw>SOFT?3:1; if(NC[b]>=3&&e<0.03*lazy&&w2<0.12*lazy) CALM[b]+=H*lazy; else CALM[b]=Math.max(0,CALM[b]-H); }
  function rest(k){ const b=AW[k]; AWK[b]=0; SQ[b*2]=SQ[b*2+1]=0; const p=b*3; V[p]=V[p+1]=V[p+2]=W[p]=W[p+1]=W[p+2]=0; AW[k]=AW[--nAw]; link(b); if(!shown) draw(b); rec(b,clock); }

  /* ---------- the pushers of a frame: riding bikes, fallen bikes, fallen men ---------- */
  const PF=16, PM=96, PU=new Float64Array(PM*PF), PC=new Int16Array(PM*10), PN=new Uint8Array(PM); let nP=0; const PRV=new Float64Array(64*7).fill(NaN);
  function pusher(x0,z0,x1,z1,c,s,hl,hw,y0,y1,kind,who,dt,out){ if(nP>=PM) return; const mx=(x0+x1)/2, mz=(z0+z1)/2, r=hl+0.5+Math.hypot(x1-x0,z1-z0)/2; if(!query(mx,mz,r)) return; const o=nP*PF; let n=0; for(let k=0;k<nQ&&n<10;k++) PC[nP*10+n++]=QN[k]; PN[nP]=n; PU[o]=x0; PU[o+1]=z0; PU[o+2]=x1; PU[o+3]=z1; PU[o+4]=c; PU[o+5]=s; PU[o+6]=hl; PU[o+7]=hw; PU[o+8]=y0; PU[o+9]=y1; PU[o+10]=(x1-x0)/dt; PU[o+11]=(z1-z0)/dt; PU[o+12]=kind; PU[o+13]=who; PU[o+14]=out; nP++; }
  function frame(dt,T,RST){
    if(!N||!(dt>0)) return; const t0=opt.prof?performance.now():0; clock=T; nP=0; const dt1=Math.min(dt,0.25), far=Math.max(2.5,Math.min(dt,0.15)*45);   /* (further than that in one frame: he was placed, not ridden. After a pause of the picture of about 0.3 s and more nothing is swept: a straight line over so long a way cuts the corners and mows down whole rows) */
    if(RST) for(let i=0;i<RST.length&&i<64;i++){ const st=RST[i], o=i*7; if(!st||st.visible===false){ PRV[o]=NaN; continue; } const cr=st.crash, x=st.x, z=st.z, px=PRV[o], pz=PRV[o+1], was=PRV[o+2];
      const ok=px===px&&Math.abs(x-px)+Math.abs(z-pz)<far+(cr?1:0)&&was===(cr?1:0), c=Math.cos(st.th), s=Math.sin(st.th);
      /* a riding bike: its wheels and cases; leaning, at a block's height, it reaches further in on that side: the peg and the boot, the knee, in a hard lean the end of the bars (0.27 m upright, 0.75 at 35 degrees, 1.0 at 50) */
      let bx=x, bz=z, C1=c, S1=s, w1=0.40, top=0.62; if(cr&&cr.ux!=null){ /* a fallen one: from its wheels a metre toward where its bars lie, turned as it is drawn */ const l=Math.sqrt(cr.fx*cr.fx+cr.fz*cr.fz), u=Math.min(1,Math.sqrt(cr.ux*cr.ux+cr.uz*cr.uz)); if(l>0.3){ C1=cr.fx/l; S1=cr.fz/l; } bx=x+cr.ux*0.52; bz=z+cr.uz*0.52; w1=0.30+0.27*u; top=1.0-0.4*u; }
      if(ok&&!st.gate){ if(!cr){ pusher(px,pz,x,z,c,s,1.0,0.27,st.y,st.y+0.95,0,i,dt,st.lat>0?1:-1); const sl=Math.sin(st.lean||0), al=Math.abs(sl); if(al>0.24&&!st.air){ const E=0.27+1.05*(al-0.1), q=(sl>0?0.5:-0.5)*(0.2+E), ox=c*0.12-s*q, oz=s*0.12+c*q; pusher(px+ox,pz+oz,x+ox,z+oz,c,s,0.5,(E-0.2)/2,st.y-0.05,st.y+0.6,0,i,dt,st.lat>0?1:-1); } }
        else { pusher(px,pz,bx,bz,C1,S1,0.92,w1,st.y-0.1,st.y+top,1,i,dt,0); const hx=PRV[o+3], hz=PRV[o+4]; if(hx===hx&&Math.abs(cr.hx-hx)+Math.abs(cr.hz-hz)<far){ const vx=cr.hx-hx, vz=cr.hz-hz, l=Math.hypot(vx,vz), up=cr.hy-st.y>0.8; if(l>0.02){ PRV[o+5]=vx/l; PRV[o+6]=vz/l; } else if(PRV[o+5]!==PRV[o+5]){ PRV[o+5]=c; PRV[o+6]=s; } pusher(hx,hz,cr.hx,cr.hz,PRV[o+5],PRV[o+6],up?0.10:0.72,up?0.16:0.22,cr.hy-(up?0.95:0.35),cr.hy+0.4,2,64+i,dt,0); } } } else if(!cr) PRV[o+5]=NaN;
      PRV[o]=bx; PRV[o+1]=bz; PRV[o+2]=cr?1:0; PRV[o+3]=cr?cr.hx:NaN; PRV[o+4]=cr?cr.hz:NaN; }
    if(!nP&&!nAw) { acc=0; return; }
    acc+=dt1; let n=Math.floor(acc/H+1e-6); acc-=n*H; ST.steps+=n;
    for(let k=1;k<=n;k++){ simT+=H; const u=k/n;
      for(let j=0;j<nP;j++){ const o=j*PF, x=PU[o]+(PU[o+2]-PU[o])*u, z=PU[o+1]+(PU[o+3]-PU[o+1])*u; for(let q2=0;q2<PN[j];q2++) strike(PC[j*10+q2],x,z,PU[o+4],PU[o+5],PU[o+6],PU[o+7],PU[o+8],PU[o+9],PU[o+10],PU[o+11],PU[o+12],PU[o+13],PU[o+14]); }
      for(let a=0;a<nAw;a++) stepOne(AW[a]);
      for(let a=0;a<nAw;a++){ const b=AW[a], p=b*3; link(b); query(P[p],P[p+2],1.0); const m=nQ; for(let q2=0;q2<m;q2++) QS[q2]=QN[q2]; for(let q2=0;q2<m;q2++){ const c=QS[q2]; if(c===b||(AWK[c]&&c<b)) continue; pair(b,c); } } }
    if(!shown&&T-mT>=1/(HZ_+0.5)||T<mT){ mT=T; for(let a=0;a<nAw;a++) rec(AW[a],T); }
    for(let a=nAw-1;a>=0;a--){ const b=AW[a]; if(CALM[b]>0.3||AGE[b]>14&&NC[b]>=2) rest(a); else if(!shown) draw(b); }
    if(opt.prof){ const m=performance.now()-t0; (ST.a=ST.a||[]).push(m); ST.ms+=m; ST.n++; if(m>ST.msMax) ST.msMax=m; } }
  const QS=new Int16Array(24);
  /* ---------- everything back where it belongs: a new race ---------- */
  function reset(){ HID.fill(0); nAw=0; acc=0; mCnt=0; mHead=0; mT=-1e9; shown=false; clock=0; PRV.fill(NaN); HEAD.fill(-1); ST.hits=ST.falls=ST.chain=ST.brush=ST.awakeMax=ST.steps=ST.over=ST.ms=ST.n=ST.msMax=0; ST.a=null; LOG.length=0;
    for(let b=0;b<N;b++){ const h=b*7, p=b*3, o=b*4; CELL[b]=-1; NEXT[b]=-1; P[p]=HP[h]; P[p+1]=HP[h+1]; P[p+2]=HP[h+2]; Q[o]=HP[h+3]; Q[o+1]=HP[h+4]; Q[o+2]=HP[h+5]; Q[o+3]=HP[h+6]; V[p]=V[p+1]=V[p+2]=W[p]=W[p+1]=W[p+2]=0; AWK[b]=MOVED[b]=0; SQ[b*2]=SQ[b*2+1]=0; HITT[b]=-9; HITO[b]=-1; LAST[b]=-1e9; bk[b*4+3]=BKD[b]; link(b); write(b,P[p],P[p+1],P[p+2],Q[o],Q[o+1],Q[o+2],Q[o+3],0,0); }
    IM.clearUpdateRanges(); IM.needsUpdate=true; aB.needsUpdate=true; }
  reset();
  /* ---------- the bridge (CONTRACT-8) ---------- */
  /* something of `mass` kg and `radius` m strikes at (x, z) with the speed (vx, vz): the nearest block it touches is pushed; -> the share of the speed the block took (0: there is nothing) */
  function hit(x,z,vx,vz,mass,radius){ const sp=Math.sqrt(vx*vx+vz*vz); if(!N||sp<0.05||!query(x,z,(radius||0.3)+0.3)) return 0; let best=-1, bd=1e9, bx=0, bz=0; for(let k=0;k<nQ;k++){ const b=QN[k], p=b*3, r=b*9; if(!AWK[b]) rot(b); for(let i=0;i<3;i++){ const cx=P[p]+RM[r]*BU[i], cz=P[p+2]+RM[r+6]*BU[i], d=(cx-x)*(cx-x)+(cz-z)*(cz-z); if(d<bd){ bd=d; best=b; bx=cx; bz=cz; } } }
    const d=Math.sqrt(bd), R=(radius||0.3)+RB; if(best<0||d>R) return 0; let nx=(bx-x)/(d||1), nz=(bz-z)/(d||1); if(d<1e-3){ nx=vx/sp; nz=vz/sp; } const vn=vx*nx+vz*nz; if(vn<=0.05||!wake(best)) return 0; const b=best, p=b*3; rot(b); const ax=bx-nx*RB-P[p], az=bz-nz*RB-P[p+2], M=mass||80, sh=M/(M+MASS), rel=vn-(V[p]*nx+V[p+2]*nz); if(rel<=0) return 0;
    const j=rel*(1+0.15)*sh/giveAt(b,ax,0.04,az,nx,0.1,nz); imp(b,ax,0.04,az,nx*j,0.1*j,nz*j); squash(b,nx,0,nz,rel*0.5); CALM[b]=0; if(clock-HITT[b]>0.7){ HITT[b]=clock; HITO[b]=-3; ST.falls++; if(onHit) onHit(bx,P[p+1],bz,nx,nz,rel,2,bales,vx,vz); } return clamp((1.15*MASS/(M+MASS))*vn/sp,0,1); }
  /* the blocks within r m of (x, z), at most 4 (and at most out.length), the nearest first: out[k] = {x, z, hx, hz, th, h, y}: middle, half sizes, heading, height, the height of its foot */
  function near(x,z,r,out){ if(!N) return 0; query(x,z,r); let n=0; const m=Math.min(4,out.length); for(let g=0;g<m;g++){ let best=-1, bd=(r+HX)*(r+HX); for(let k=0;k<nQ;k++){ const b=QN[k]; if(b<0) continue; const dx=P[b*3]-x, dz=P[b*3+2]-z, d=dx*dx+dz*dz; if(d<bd){ bd=d; best=k; } } if(best<0) break; const b=QN[best], o=out[n++], p=b*3, q4=b*9; QN[best]=-1; if(!AWK[b]) rot(b);
      o.x=P[p]; o.z=P[p+2]; const upY=Math.abs(RM[q4+4]), upX=Math.abs(RM[q4+3]); o.th=upX>0.7?Math.atan2(RM[q4+7],RM[q4+1]):Math.atan2(RM[q4+6],RM[q4]); if(upX>0.7){ o.hx=HY; o.hz=HZ; o.h=size[0]; } else { o.hx=HX; o.hz=upY>0.7?HZ:HY; o.h=upY>0.7?size[1]:size[2]; } o.y=P[p+1]-o.h/2; } return n; }
  /* (2026-12-27) SOMEBODY PUTS IT BACK: stray(x, z, r) -> the nearest block asleep away from where it was set within r of (x, z), or -1; putBack(b) sets it on its place again */
  function stray(x,z,r){ let best=-1, bd=r*r; for(let b=0;b<N;b++){ if(AWK[b]||!MOVED[b]||HID[b]===1) continue; const dx=P[b*3]-x, dz=P[b*3+2]-z, d=dx*dx+dz*dz; if(d<bd){ bd=d; best=b; } } return best; }
  function putBack(b){ if(b<0||b>=N||AWK[b]) return false; const h=b*7, p=b*3, o=b*4; unlink(b); P[p]=HP[h]; P[p+1]=HP[h+1]; P[p+2]=HP[h+2]; Q[o]=HP[h+3]; Q[o+1]=HP[h+4]; Q[o+2]=HP[h+5]; Q[o+3]=HP[h+6]; V[p]=V[p+1]=V[p+2]=W[p]=W[p+1]=W[p+2]=0; MOVED[b]=0; SQ[b*2]=SQ[b*2+1]=0; link(b); rot(b); write(b,P[p],P[p+1],P[p+2],Q[o],Q[o+1],Q[o+2],Q[o+3],0,0); IM.clearUpdateRanges(); IM.needsUpdate=true; return true; }
  return {mesh,n:N,list,size,ground:Y,frame,reset,clear,hit,near,at,live,stray,putBack,set onHit(f){ onHit=f; },get onHit(){ return onHit; },
    stats:()=>({n:N,awake:nAw,awakeMax:ST.awakeMax,hits:ST.hits,falls:ST.falls,chain:ST.chain,brush:ST.brush,hid:ST.hid||0,moved:MOVED.reduce((a,b)=>a+b,0),ms:ST.a?+ST.a.slice().sort((a,b)=>a-b)[ST.a.length>>1].toFixed(4):0,ms99:ST.a?+ST.a.slice().sort((a,b)=>a-b)[Math.floor(ST.a.length*0.99)].toFixed(4):0,msMax:+ST.msMax.toFixed(3),frames:ST.n,memKB:Math.round(ME.byteLength/1024)}),
    log:on=>{ if(on!=null) logOn=!!on; return LOG; }, prof:on=>{ opt.prof=!!on; },
    /* tests: every block's place; a number that is the same when all of them are */
    pose:b=>({x:P[b*3],y:P[b*3+1],z:P[b*3+2],q:[Q[b*4],Q[b*4+1],Q[b*4+2],Q[b*4+3]],awake:!!AWK[b],moved:!!MOVED[b],hid:HID[b]===1,home:[HP[b*7],HP[b*7+1],HP[b*7+2]],up:1-2*(Q[b*4]*Q[b*4]+Q[b*4+2]*Q[b*4+2])}),
    hash:()=>{ let h=2166136261>>>0; for(let i=0;i<N*3;i++){ h^=Math.round(P[i]*1000); h=Math.imul(h,16777619)>>>0; } for(let i=0;i<N*4;i++){ h^=Math.round(Q[i]*1000); h=Math.imul(h,16777619)>>>0; } return h; },
    dispose:()=>{ geo.dispose(); mat.dispose(); }}; }
